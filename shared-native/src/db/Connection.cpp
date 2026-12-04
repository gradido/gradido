// AI-GENERATED — not an architecture reference
#include "db/Connection.h"

#ifdef HAVE_TRILOGY

#include <cerrno>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>

#include <poll.h>

namespace gradido::db {

    namespace {
        uint32_t nextStatementId()
        {
            // in a function, not at namespace scope: statements of other files are made during
            // static initialization, in an order nobody chooses
            static uint32_t next = 0;
            if (next == MAX_STATEMENTS) {
                std::fprintf(stderr, "[db] more than %u statements: raise MAX_STATEMENTS\n", MAX_STATEMENTS);
                std::abort();
            }
            return next++;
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

    void withConnection(const std::shared_ptr<const Config>& config, const std::function<void(Connection&)>& work)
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
            work(connection);
            return;
        } catch (...) {
            connection.close();
            if (!held) {
                throw;
            }
        }
        connection.open(config);
        try {
            work(connection);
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

} // namespace gradido::db

#endif // HAVE_TRILOGY
