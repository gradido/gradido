// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include <cstdint>
#include <memory>
#include <optional>
#include <stdexcept>
#include <string>

#include "arnm/arena.h"
#include "arnm/converter.h"
#include "arnm/memory_block.h"
#include "uuid/Uuid.h"

extern "C" {
#include <trilogy/blocking.h>
#include <trilogy/error.h>
}

/**
 * MySQL/MariaDB over Trilogy for the native repositories: one connection per worker thread,
 * held from call to call, and the statements of every domain prepared on it the first time
 * they run there. A domain (src/user, src/projectBranding, ...) declares its statements and
 * reads through a Connection; it never opens or closes one.
 */
namespace gradido::db {

    struct Config {
        std::string host;
        uint16_t port = 3306;
        std::string user;
        std::string password;
        std::string database;
        // how long connecting, and each wait for the server to send or take bytes, may last
        uint32_t timeoutMs = 10000;
    };

    // What a call failed on: the server, the connection, or rows that make no sense
    struct Error : std::runtime_error {
        using std::runtime_error::runtime_error;
    };

    constexpr uint32_t MAX_STATEMENTS = 32;
    // the widest statement: user::fullUserByGradidoId's 59 columns (User, UserContact, UserRole)
    constexpr size_t MAX_COLUMNS = 64;
    using Row = trilogy_binary_value_t[MAX_COLUMNS];

    // A statement of a domain, in static storage: its id says where a connection keeps it prepared
    struct Statement {
        explicit Statement(const char* sql);
        const char* sql;
        size_t length;
        uint32_t id;
    };

    class Connection;

    // what withConnection() runs on a connection
    struct Work {
        virtual void run(Connection& connection) = 0;

    protected:
        ~Work() = default;
    };

    class Connection {
    public:
        ~Connection();

        // a statement without a result set: BEGIN, COMMIT
        void run(const char* sql);
        // prepares on first use, executes with @p binds (as many as the statement has ?)
        void execute(const Statement& statement, const trilogy_binary_value_t* binds);
        // the next row of the last execute into @p row, false after the last one. Strings point
        // into Trilogy's buffer, which the next call overwrites: copy them out first.
        bool next(Row& row);
        // reads the rows left over, so the connection is ready for the next statement
        void finish();

    private:
        friend void withConnection(const std::shared_ptr<const Config>&, Work&);
        void open(const std::shared_ptr<const Config>& config);
        void close();
        std::string describe(const char* what, int rc) const;
        [[noreturn]] void fail(const char* what, int rc);

        trilogy_conn_t mConn;
        bool mOpen = false;
        std::shared_ptr<const Config> mConfig;
        trilogy_stmt_t mStatements[MAX_STATEMENTS];
        bool mPrepared[MAX_STATEMENTS] = {};
        uint32_t mCurrent = 0;
        trilogy_column_packet_t mColumns[MAX_COLUMNS];
    };

    /**
     * Runs @p work on the calling thread's connection to @p config, opened if there is none.
     * A connection that failed is dropped. One held from an earlier call may just have been
     * closed by the server (wait_timeout), so then @p work runs once more on a new one: it has to
     * be safe to repeat, which a read is. Throws Error.
     */
    void withConnection(const std::shared_ptr<const Config>& config, Work& work);

    // ---------- values ----------

    // an integer column, whatever width the server sent; false for anything else
    bool integerOf(const trilogy_binary_value_t& value, int64_t& out);
    void bindInteger(trilogy_binary_value_t& bind, uint32_t value);
    void bindString(trilogy_binary_value_t& bind, const char* text, size_t length);
    // raw bytes, for a BINARY column such as a uuid
    void bindBytes(trilogy_binary_value_t& bind, const uint8_t* bytes, size_t length);
    // a DATETIME as Drizzle reads it: the wall clock taken for UTC, in milliseconds
    int64_t toMillis(const trilogy_binary_value_t& value);
    // the inverse, for binding a time the way Drizzle writes it
    void bindMillis(trilogy_binary_value_t& bind, int64_t ms);

    // ---------- reading a column into a field ----------
    // Each throws Error for NULL and for a value of a type that does not fit; the std::optional
    // forms take NULL as std::nullopt.

    // a POINT, from the column as ST_AsBinary hands it over
    struct Point {
        double x = 0;
        double y = 0;
    };

    void read(const trilogy_binary_value_t& value, uint32_t& out);
    void read(const trilogy_binary_value_t& value, uint64_t& out);
    void read(const trilogy_binary_value_t& value, bool& out);
    void read(const trilogy_binary_value_t& value, Point& out);
    // a DATETIME, in milliseconds as toMillis counts them
    void readMillis(const trilogy_binary_value_t& value, int64_t& out);
    // a uuid in its 36 character form
    void read(const trilogy_binary_value_t& value, Uuid& out);

    template <class T>
    void read(const trilogy_binary_value_t& value, std::optional<T>& out)
    {
        if (value.is_null) {
            out.reset();
        } else {
            read(value, out.emplace());
        }
    }
    void readMillis(const trilogy_binary_value_t& value, std::optional<int64_t>& out);

    // text, copied into @p arena: the row's own bytes are overwritten by the next call. An empty
    // text is a block without data
    void read(const trilogy_binary_value_t& value, arnm_memory_block& out, arnm* arena);
    void read(const trilogy_binary_value_t& value, std::optional<arnm_memory_block>& out, arnm* arena);
    // what the text of @p count values takes in an arena, at most: every column sent as bytes
    uint32_t textBytes(const trilogy_binary_value_t* values, size_t count);

} // namespace gradido::db

#endif // HAVE_TRILOGY
