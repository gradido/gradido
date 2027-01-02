// AI-GENERATED — not an architecture reference
#include "db/Connection.h"

#ifdef HAVE_TRILOGY

#include <atomic>
#include <cerrno>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>

#include <poll.h>

#include "arnm/hash.h"

namespace gradido::db {

    namespace {
        uint32_t nextStatementId()
        {
            // in a function, not at namespace scope: statements of other files are made during
            // static initialization, in an order nobody chooses
            // atomic: a statement may also be made later, on any thread
            static std::atomic<uint32_t> next = 0;
            const uint32_t id = next++;
            if (id >= MAX_STATEMENTS) {
                std::fprintf(stderr, "[db] more than %u statements: raise MAX_STATEMENTS\n", MAX_STATEMENTS);
                std::abort();
            }
            return id;
        }

        timeval toTimeval(uint32_t ms)
        {
            return { static_cast<time_t>(ms / 1000), static_cast<suseconds_t>(ms % 1000 * 1000) };
        }

        // Trilogy's own wait (socket.c, _cb_wait) polls without a timeout and ignores the ones in
        // the options: a server that stops answering would hold the worker thread for good
        int waitWithDeadline(trilogy_sock_t* sock, trilogy_wait_t wait)
        {
            pollfd pfd = { trilogy_sock_fd(sock), 0, 0 };
            const timeval* timeout = &sock->opts.read_timeout;
            switch (wait) {
            case TRILOGY_WAIT_HANDSHAKE:
            case TRILOGY_WAIT_READ: pfd.events = POLLIN; break;
            case TRILOGY_WAIT_CONNECT: pfd.events = POLLOUT; timeout = &sock->opts.connect_timeout; break;
            case TRILOGY_WAIT_WRITE: pfd.events = POLLOUT; timeout = &sock->opts.write_timeout; break;
            default: return TRILOGY_ERR;
            }
            using Clock = std::chrono::steady_clock;
            const auto deadline = Clock::now() + std::chrono::seconds(timeout->tv_sec)
                + std::chrono::microseconds(timeout->tv_usec);
            while (true) {
                const auto left = std::chrono::ceil<std::chrono::milliseconds>(deadline - Clock::now()).count();
                const int rc = poll(&pfd, 1, left > 0 ? static_cast<int>(left) : 0);
                if (rc > 0) {
                    return TRILOGY_OK;
                }
                if (rc == 0) {
                    return TRILOGY_TIMEOUT;
                }
                if (errno != EINTR) {
                    return TRILOGY_SYSERR;
                }
            }
        }

        // days since 1970-01-01 of a civil date (Howard Hinnant's days_from_civil)
        int64_t daysFromCivil(int64_t y, unsigned m, unsigned d)
        {
            y -= m <= 2;
            const int64_t era = (y >= 0 ? y : y - 399) / 400;
            const unsigned yoe = static_cast<unsigned>(y - era * 400);
            const unsigned doy = (153 * (m > 2 ? m - 3 : m + 9) + 2) / 5 + d - 1;
            const unsigned doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
            return era * 146097 + static_cast<int64_t>(doe) - 719468;
        }
    }

    Statement::Statement(const char* sql_)
        : sql(sql_), length(std::strlen(sql_)), id(nextStatementId())
    {
    }

    Connection::~Connection() { close(); }

    std::string Connection::describe(const char* what, int rc) const
    {
        std::string message = std::string(what) + ": " + trilogy_error(rc);
        if (rc == TRILOGY_ERR && mConn.error_message) {
            message += std::string(" ") + std::string(mConn.error_message, mConn.error_message_len);
        } else if (rc == TRILOGY_SYSERR) {
            message += std::string(" ") + std::strerror(errno);
        }
        return message;
    }

    void Connection::fail(const char* what, int rc)
    {
        throw Error(describe(what, rc));
    }

    void Connection::open(const std::shared_ptr<const Config>& config)
    {
        trilogy_sockopt_t options;
        std::memset(&options, 0, sizeof(options));
        options.hostname = const_cast<char*>(config->host.c_str());
        options.port = config->port;
        options.username = const_cast<char*>(config->user.c_str());
        options.password = const_cast<char*>(config->password.c_str());
        options.password_len = config->password.size();
        options.database = const_cast<char*>(config->database.c_str());
        // as the TypeORM connection of AppDatabase
        options.encoding = TRILOGY_CHARSET_UTF8MB4_UNICODE_CI;
        options.connect_timeout = options.read_timeout = options.write_timeout = toTimeval(config->timeoutMs);

        trilogy_init(&mConn);
        // trilogy_connect, with our wait put in before the socket first waits
        trilogy_sock_t* sock = trilogy_sock_new(&options);
        int rc = TRILOGY_ERR;
        if (sock) {
            sock->wait_cb = waitWithDeadline;
            rc = trilogy_sock_resolve(sock);
            if (rc == TRILOGY_OK) {
                rc = trilogy_connect_sock(&mConn, sock);
            }
            // from the handshake on the connection owns the socket, and trilogy_free closes it
            if (rc != TRILOGY_OK && mConn.socket != sock) {
                trilogy_sock_close(sock);
            }
        }
        if (rc != TRILOGY_OK) {
            // the message first: it reads the server's error out of mConn, which trilogy_free frees.
            // Not held after: the next call opens a new connection
            const std::string message = describe("connect", rc);
            trilogy_free(&mConn);
            throw Error(message);
        }
        mOpen = true;
        mConfig = config;
        std::memset(mPrepared, 0, sizeof(mPrepared));
    }

    void Connection::close()
    {
        if (mOpen) {
            trilogy_free(&mConn);
            mOpen = false;
        }
        mConfig.reset();
    }

    void Connection::run(const char* sql)
    {
        uint64_t columns = 0;
        const int rc = trilogy_query(&mConn, sql, std::strlen(sql), &columns);
        if (rc != TRILOGY_OK) {
            fail(sql, rc);
        }
    }

    void Connection::execute(const Statement& statement, const trilogy_binary_value_t* binds)
    {
        trilogy_stmt_t& stmt = mStatements[statement.id];
        int rc = TRILOGY_OK;
        if (!mPrepared[statement.id]) {
            rc = trilogy_stmt_prepare(&mConn, statement.sql, statement.length, &stmt);
            // the server describes the parameters and columns; nothing here needs them
            for (uint32_t i = 0; rc == TRILOGY_OK && i < stmt.parameter_count + stmt.column_count; ++i) {
                trilogy_column_packet_t definition;
                rc = trilogy_read_full_column(&mConn, &definition);
            }
            if (rc != TRILOGY_OK) {
                fail(statement.sql, rc);
            }
            mPrepared[statement.id] = true;
        }
        uint64_t columnCount = 0;
        rc = trilogy_stmt_execute(&mConn, &stmt, 0, const_cast<trilogy_binary_value_t*>(binds), &columnCount);
        if (rc == TRILOGY_OK && columnCount > MAX_COLUMNS) {
            rc = TRILOGY_PROTOCOL_VIOLATION;
        }
        for (uint64_t i = 0; rc == TRILOGY_OK && i < columnCount; ++i) {
            rc = trilogy_read_full_column(&mConn, &mColumns[i]);
        }
        if (rc != TRILOGY_OK) {
            fail(statement.sql, rc);
        }
        mCurrent = statement.id;
    }

    bool Connection::next(Row& row)
    {
        // Trilogy sets is_unsigned for an unsigned column and never clears it: a signed column
        // would keep what the row held before, or the stack's garbage
        std::memset(row, 0, sizeof(trilogy_binary_value_t) * mStatements[mCurrent].column_count);
        const int rc = trilogy_stmt_read_full_row(&mConn, &mStatements[mCurrent], mColumns, row);
        if (rc == TRILOGY_EOF) {
            return false;
        }
        if (rc != TRILOGY_OK) {
            fail(mStatements[mCurrent].column_count ? "fetch" : "execute", rc);
        }
        return true;
    }

    void Connection::finish()
    {
        Row rest;
        while (next(rest)) {
        }
    }

    void withConnection(const std::shared_ptr<const Config>& config, Work& work)
    {
        // closed when the thread ends; libuv's threads live as long as the process
        thread_local Connection connection;
        if (connection.mConfig != config) {
            // another NativeDatabase than the last call's: its connection does not serve this one
            connection.close();
        }
        const bool held = connection.mOpen;
        if (!held) {
            connection.open(config);
        }
        try {
            work.run(connection);
            return;
        } catch (...) {
            connection.close();
            if (!held) {
                throw;
            }
        }
        connection.open(config);
        try {
            work.run(connection);
        } catch (...) {
            connection.close();
            throw;
        }
    }

    // ---------- values ----------

    bool integerOf(const trilogy_binary_value_t& v, int64_t& out)
    {
        switch (v.type) {
        case TRILOGY_TYPE_TINY: out = v.is_unsigned ? v.as.uint8 : v.as.int8; return true;
        case TRILOGY_TYPE_SHORT: out = v.is_unsigned ? v.as.uint16 : v.as.int16; return true;
        case TRILOGY_TYPE_LONG: out = v.is_unsigned ? v.as.uint32 : v.as.int32; return true;
        case TRILOGY_TYPE_LONGLONG:
            if (v.is_unsigned && v.as.uint64 > INT64_MAX) return false;
            out = v.as.int64;
            return true;
        default: return false;
        }
    }

    void bindInteger(trilogy_binary_value_t& bind, uint32_t value)
    {
        std::memset(&bind, 0, sizeof(bind));
        bind.type = TRILOGY_TYPE_LONG;
        bind.is_unsigned = true;
        bind.as.uint32 = value;
    }

    void bindString(trilogy_binary_value_t& bind, const char* text, size_t length)
    {
        std::memset(&bind, 0, sizeof(bind));
        bind.type = TRILOGY_TYPE_VAR_STRING;
        bind.as.str.data = text;
        bind.as.str.len = length;
    }

    void bindBytes(trilogy_binary_value_t& bind, const uint8_t* bytes, size_t length)
    {
        std::memset(&bind, 0, sizeof(bind));
        bind.type = TRILOGY_TYPE_BLOB;
        bind.as.str.data = bytes;
        bind.as.str.len = length;
    }

    int64_t toMillis(const trilogy_binary_value_t& v)
    {
        const auto& d = v.as.date;
        return daysFromCivil(d.year, d.month, d.day) * 86400000
            + static_cast<int64_t>(d.datetime.hour) * 3600000
            + static_cast<int64_t>(d.datetime.minute) * 60000
            + static_cast<int64_t>(d.datetime.second) * 1000
            + static_cast<int64_t>(d.datetime.micro_seconds / 1000);
    }

    void bindMillis(trilogy_binary_value_t& bind, int64_t ms)
    {
        int64_t days = ms / 86400000;
        int64_t rest = ms % 86400000;
        if (rest < 0) {
            rest += 86400000;
            --days;
        }
        // civil_from_days
        days += 719468;
        const int64_t era = (days >= 0 ? days : days - 146096) / 146097;
        const unsigned doe = static_cast<unsigned>(days - era * 146097);
        const unsigned yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
        const unsigned doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        const unsigned mp = (5 * doy + 2) / 153;
        const unsigned d = doy - (153 * mp + 2) / 5 + 1;
        const unsigned m = mp < 10 ? mp + 3 : mp - 9;
        const int64_t y = static_cast<int64_t>(yoe) + era * 400 + (m <= 2);

        std::memset(&bind, 0, sizeof(bind));
        bind.type = TRILOGY_TYPE_DATETIME;
        bind.as.date.year = static_cast<uint16_t>(y);
        bind.as.date.month = static_cast<uint8_t>(m);
        bind.as.date.day = static_cast<uint8_t>(d);
        bind.as.date.datetime.hour = static_cast<uint8_t>(rest / 3600000);
        bind.as.date.datetime.minute = static_cast<uint8_t>(rest / 60000 % 60);
        bind.as.date.datetime.second = static_cast<uint8_t>(rest / 1000 % 60);
        bind.as.date.datetime.micro_seconds = static_cast<uint32_t>(rest % 1000) * 1000;
    }

    // ---------- reading a column into a field ----------

    namespace {
        void notNull(const trilogy_binary_value_t& value)
        {
            if (value.is_null) {
                throw Error("unexpected NULL in a column that has none");
            }
        }
    }

    void read(const trilogy_binary_value_t& value, uint32_t& out)
    {
        notNull(value);
        int64_t integer = 0;
        if (!integerOf(value, integer) || integer < 0 || integer > UINT32_MAX) {
            throw Error("unexpected value in an unsigned int column");
        }
        out = static_cast<uint32_t>(integer);
    }

    void read(const trilogy_binary_value_t& value, uint64_t& out)
    {
        notNull(value);
        int64_t integer = 0;
        // a word from 2^63 up is what integerOf refuses
        if (value.type == TRILOGY_TYPE_LONGLONG && value.is_unsigned) {
            out = value.as.uint64;
        } else if (integerOf(value, integer) && integer >= 0) {
            out = static_cast<uint64_t>(integer);
        } else {
            throw Error("unexpected value in an unsigned bigint column");
        }
    }

    void read(const trilogy_binary_value_t& value, bool& out)
    {
        notNull(value);
        int64_t integer = 0;
        if (!integerOf(value, integer)) {
            throw Error("unexpected value in a boolean column");
        }
        out = integer != 0;
    }

    void read(const trilogy_binary_value_t& value, arnm_memory_block& out, arnm* arena)
    {
        notNull(value);
        out = {};
        if (value.as.str.len == 0) {
            return;
        }
        if (arnm_clone(&out.data, static_cast<const uint8_t*>(value.as.str.data), static_cast<uint32_t>(value.as.str.len), arena)
            != ARNM_SUCCESS) {
            throw Error("text column larger than its arena");
        }
        out.size = static_cast<uint32_t>(value.as.str.len);
    }

    void read(const trilogy_binary_value_t& value, std::optional<arnm_memory_block>& out, arnm* arena)
    {
        if (value.is_null) {
            out.reset();
        } else {
            read(value, out.emplace(), arena);
        }
    }

    uint32_t textBytes(const trilogy_binary_value_t* values, size_t count)
    {
        uint64_t bytes = 0;
        for (size_t i = 0; i < count; ++i) {
            const trilogy_binary_value_t& value = values[i];
            switch (value.type) {
            // the types Trilogy hands over as bytes (trilogy_parse_stmt_row_packet)
            case TRILOGY_TYPE_DECIMAL: case TRILOGY_TYPE_NEWDECIMAL: case TRILOGY_TYPE_VARCHAR:
            case TRILOGY_TYPE_BIT: case TRILOGY_TYPE_ENUM: case TRILOGY_TYPE_SET: case TRILOGY_TYPE_TINY_BLOB:
            case TRILOGY_TYPE_MEDIUM_BLOB: case TRILOGY_TYPE_LONG_BLOB: case TRILOGY_TYPE_BLOB:
            case TRILOGY_TYPE_VAR_STRING: case TRILOGY_TYPE_STRING: case TRILOGY_TYPE_GEOMETRY: case TRILOGY_TYPE_JSON:
                if (!value.is_null) {
                    // what an arena reserves for a block
                    bytes += ARNM_ALIGN8(value.as.str.len);
                }
                break;
            default: break;
            }
        }
        if (bytes > ARNM_MAX_ALLOC_SIZE) {
            throw Error("row too large for an arena");
        }
        return static_cast<uint32_t>(bytes);
    }

    void read(const trilogy_binary_value_t& value, Point& out)
    {
        notNull(value);
        // ST_AsBinary's WKB of a POINT: byte order, type, x, y. MariaDB writes it little endian
        // (byte order 1), read as such on any host
        const uint8_t* wkb = static_cast<const uint8_t*>(value.as.str.data);
        if (value.as.str.len != 21 || wkb[0] != 1 || wkb[1] != 1 || wkb[2] != 0 || wkb[3] != 0 || wkb[4] != 0) {
            throw Error("geometry: the database answered with something other than a point");
        }
        const uint64_t x = arnm_hash_load_le64(wkb + 5);
        const uint64_t y = arnm_hash_load_le64(wkb + 13);
        std::memcpy(&out.x, &x, 8);
        std::memcpy(&out.y, &y, 8);
    }

    void read(const trilogy_binary_value_t& value, Uuid& out)
    {
        notNull(value);
        // a uuid column is a binary(16)
        if (value.as.str.len != ARNM_UUID_BINARY_SIZE) {
            throw Error("unexpected value in a uuid column");
        }
        std::memcpy(out.data(), value.as.str.data, ARNM_UUID_BINARY_SIZE);
    }

    void readMillis(const trilogy_binary_value_t& value, int64_t& out)
    {
        notNull(value);
        out = toMillis(value);
    }

    void readMillis(const trilogy_binary_value_t& value, std::optional<int64_t>& out)
    {
        if (value.is_null) {
            out.reset();
        } else {
            out = toMillis(value);
        }
    }

} // namespace gradido::db

#endif // HAVE_TRILOGY
