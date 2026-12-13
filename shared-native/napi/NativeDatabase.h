// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include <napi.h>

#include "db/Connection.h"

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

    private:
        friend class DatabaseRead;
        Napi::Value ServerVersion(const Napi::CallbackInfo& info);
        void Close(const Napi::CallbackInfo& info);

        // null once closed
        std::shared_ptr<const db::Config> mConfig;
    };

    /**
     * One read of a NativeDatabase: a query derives from it, holds its arguments and its result as
     * members, and is the only allocation the read makes. read() runs on libuv's thread pool with
     * a connection to the database, answer() then on the JavaScript thread turns the result into
     * the promise's value. Rejects after close(), and with what read() threw, prefixed with where.
     */
    class DatabaseRead : public Napi::AsyncWorker, private db::Work {
    public:
        // queues the read and hands out its promise; the read deletes itself once answered
        Napi::Promise start();

        // A read is made and deleted on the JavaScript thread, so it lives in an arena from that
        // thread's own pool, without a lock; one past the pool's largest grade comes from the host.
        static void* operator new(size_t size);
        static void operator delete(void* memory);
        // what a read takes in its arena besides itself: the address of that arena
        static constexpr size_t ARENA_HEADER = sizeof(void*);

    protected:
        DatabaseRead(Napi::Env env, NativeDatabase& database, const char* where);

        // on a worker thread: no env, no JavaScript value
        virtual void read(db::Connection& connection) = 0;
        // on the JavaScript thread, after read() returned
        virtual Napi::Value answer(Napi::Env env) = 0;

    private:
        void Execute() override;
        void OnOK() override;
        void OnError(const Napi::Error& error) override;
        void run(db::Connection& connection) override { read(connection); }

        Napi::Promise::Deferred mDeferred;
        // a copy, so close() cannot take the settings from a read that is under way
        std::shared_ptr<const db::Config> mConfig;
        const char* mWhere;
    };

} // namespace gradido

#endif // HAVE_TRILOGY
