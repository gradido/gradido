#include "mysql.h"
#include "napiUtils.h"

#include "arnm/arena.h"

#include <cerrno>
#include <cstring>
#include <string>

#ifdef HAVE_TRILOGY
extern "C" {
#include <trilogy/blocking.h>
#include <trilogy/error.h>
}
#include <openssl/err.h>
#endif

namespace gradido::mysql {

#ifdef HAVE_TRILOGY
namespace {
    const char* const WHERE = "mysqlServerVersion";
    // host, user, password, database: MariaDB's own limits are lower
    constexpr size_t MAX_TEXT_LENGTH = 255;

    // An Error with code TRILOGY_* and what trilogy knows beside it: the server's message, errno,
    // or the TLS library's error.
    Napi::Error failure(Napi::Env env, const trilogy_conn_t& conn, int rc)
    {
        std::string message = std::string("[") + WHERE + "] " + trilogy_error(rc);
        if (rc == TRILOGY_ERR && conn.error_message) {
            message += ": " + std::string(conn.error_message, conn.error_message_len);
        } else if (rc == TRILOGY_SYSERR) {
            // on Windows a Winsock code, which strerror does not know: the number says it
            message += ": errno " + std::to_string(errno) + " " + std::strerror(errno);
        } else if (rc == TRILOGY_OPENSSL_ERR) {
            char text[256];
            ERR_error_string_n(ERR_get_error(), text, sizeof(text));
            message += std::string(": ") + text;
        }
        Napi::Error error = Napi::Error::New(env, message);
        error.Set("code", trilogy_error(rc));
        return error;
    }

    // trilogy_free in every path out, the throwing ones included
    struct Connection {
        trilogy_conn_t conn;
        Connection() { trilogy_init(&conn); }
        ~Connection() { trilogy_free(&conn); }
    };
}

Napi::Value ServerVersion(const Napi::CallbackInfo& info)
{
    Napi::Env env = info.Env();
    if (!info[0].IsObject()) {
        throwTypeError(env, WHERE, "Expected options to be an object");
        return env.Undefined();
    }
    Napi::Object options = info[0].As<Napi::Object>();

    // the four strings, NUL terminated, at most MAX_TEXT_LENGTH bytes each; arnm wants a multiple of 8
    alignas(8) uint8_t scratch[4 * ((MAX_TEXT_LENGTH + 1 + 7) / 8 * 8)];
    arnm arena;
    arnm_init_arena_borrow(&arena, scratch, sizeof(scratch));
    auto text = [&](const char* key, bool required, arnm_memory_block& out) {
        Napi::Value value = options.Get(key);
        if (!required && value.IsUndefined()) return true;
        const std::string name = std::string("options.") + key;
        if (readUtf8(env, value, WHERE, name.c_str(), &arena, MAX_TEXT_LENGTH, out)) return true;
        if (!env.IsExceptionPending()) {
            throwTypeError(env, WHERE, name + " is longer than " + std::to_string(MAX_TEXT_LENGTH) + " bytes");
        }
        return false;
    };
    arnm_memory_block host{}, user{}, password{}, database{};
    if (!text("host", true, host) || !text("user", true, user) || !text("password", false, password)
        || !text("database", false, database)) {
        return env.Undefined();
    }
    Napi::Value port = options.Get("port");
    const int32_t portNumber = port.IsNumber() ? port.As<Napi::Number>().Int32Value() : 0;
    if (portNumber < 1 || portNumber > 65535) {
        throwTypeError(env, WHERE, "Expected options.port to be a number from 1 to 65535");
        return env.Undefined();
    }

    trilogy_sockopt_t opts = {};
    opts.hostname = reinterpret_cast<char*>(host.data);
    opts.port = static_cast<uint16_t>(portNumber);
    opts.username = reinterpret_cast<char*>(user.data);
    opts.password = reinterpret_cast<char*>(password.data);
    opts.password_len = password.size;
    opts.database = database.data ? reinterpret_cast<char*>(database.data) : nullptr;
    // TLS on request, without verifying the certificate: enough to show the handshake works
    opts.ssl_mode = options.Get("tls").ToBoolean() ? TRILOGY_SSL_REQUIRED_NOVERIFY : TRILOGY_SSL_DISABLED;

    Connection connection;
    trilogy_conn_t& conn = connection.conn;
    int rc = trilogy_connect(&conn, &opts);
    if (rc != TRILOGY_OK) {
        throw failure(env, conn, rc);
    }

    static const char sql[] = "SELECT VERSION()";
    uint64_t columnCount = 0;
    rc = trilogy_query(&conn, sql, sizeof(sql) - 1, &columnCount);
    if (rc != TRILOGY_HAVE_RESULTS || columnCount != 1) {
        throw failure(env, conn, rc == TRILOGY_HAVE_RESULTS ? TRILOGY_PROTOCOL_VIOLATION : rc);
    }
    trilogy_column_t column;
    if ((rc = trilogy_read_full_column(&conn, &column)) != TRILOGY_OK) {
        throw failure(env, conn, rc);
    }
    trilogy_value_t value;
    if ((rc = trilogy_read_full_row(&conn, &value)) != TRILOGY_OK) {
        throw failure(env, conn, rc);
    }
    // the value points into trilogy's buffer, which the next read reuses
    std::string version(static_cast<const char*>(value.data), value.data_len);
    while ((rc = trilogy_read_full_row(&conn, &value)) == TRILOGY_OK) {
    }
    if (rc != TRILOGY_EOF) {
        throw failure(env, conn, rc);
    }
    trilogy_close(&conn);
    return Napi::String::New(env, version);
}

#else
Napi::Value ServerVersion(const Napi::CallbackInfo& info)
{
    throw Napi::Error::New(info.Env(), "[mysqlServerVersion] Not available: built without Trilogy on this platform");
}
#endif

}
