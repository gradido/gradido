// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include <napi.h>

#include "db/Connection.h"

#include <functional>
#include <memory>

namespace gradido {

    /**
     * The settings of one MySQL/MariaDB database for the native repositories, see index.d.ts.
     * Holds no connection itself: each libuv worker thread keeps its own (src/db/Connection.h).
     */
    class NativeDatabase : public Napi::ObjectWrap<NativeDatabase> {
    public:
        static Napi::Object Init(Napi::Env env, Napi::Object exports);
        NativeDatabase(const Napi::CallbackInfo& info);

        // the NativeDatabase @p value is, or a TypeError
        static NativeDatabase* From(Napi::Env env, Napi::Value value, const char* where);

        /**
         * Runs @p work on libuv's thread pool with a connection to this database and answers a
         * promise of what @p answer then makes of it on the JavaScript thread. Rejects after
         * close(), and with the db::Error @p work threw, prefixed with @p where.
         */
        Napi::Value read(Napi::Env env, const char* where, std::function<void(db::Connection&)> work, std::function<Napi::Value(Napi::Env)> answer);

    private:
        Napi::Value ServerVersion(const Napi::CallbackInfo& info);
        void Close(const Napi::CallbackInfo& info);

        // null once closed
        std::shared_ptr<const db::Config> mConfig;
    };

} // namespace gradido

#endif // HAVE_TRILOGY
