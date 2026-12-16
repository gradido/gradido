// AI-GENERATED — not an architecture reference
#include "NativeDatabase.h"

#ifdef HAVE_TRILOGY

#include "AddonData.h"
#include "napiUtils.h"

#include "db/ArenaPool.h"

#include <cstddef>
#include <cstring>
#include <new>
#include <string>

namespace gradido {

    namespace {
        constexpr const char* WHERE = "NativeDatabase";
        // host, user, password, database: MariaDB's own limits are lower
        constexpr size_t MAX_TEXT_LENGTH = 255;

        // The arenas reads live in: 256 B for the small ones, 1 KiB for a full user, up to 4 KiB.
        // One pool per JavaScript thread (worker_threads have their own), without a lock.
        constexpr uint32_t READ_GRADES[] = {256, 1024, 2048, 4096};
        // reads waiting for libuv's 4 threads and for their answer; a rush takes more and gives back
        constexpr uint32_t READ_SPARE_PER_GRADE = 6;
        thread_local db::ArenaPool tReadArenas(READ_GRADES, sizeof(READ_GRADES) / sizeof(READ_GRADES[0]), READ_SPARE_PER_GRADE, false);

        // in front of a read: the arena it lives in, nullptr where it came from the host
        constexpr size_t READ_HEADER = DatabaseRead::ARENA_HEADER;
        static_assert(READ_HEADER == sizeof(arnm*), "the header holds the arena's address");
        static_assert(alignof(std::max_align_t) >= READ_HEADER, "the read behind the header stays aligned");
    }

    void* DatabaseRead::operator new(size_t size)
    {
        arnm* arena = tReadArenas.alloc(static_cast<uint32_t>(READ_HEADER + size));
        uint8_t* block = nullptr;
        if (arena) {
            if (arnm_alloc(&block, static_cast<uint32_t>(READ_HEADER + size), arena) != ARNM_SUCCESS) {
                tReadArenas.free(arena);
                throw std::bad_alloc();
            }
        } else {
            // past the largest grade
            block = static_cast<uint8_t*>(::operator new(READ_HEADER + size));
        }
        std::memcpy(block, &arena, READ_HEADER);
        return block + READ_HEADER;
    }

    void DatabaseRead::operator delete(void* memory)
    {
        uint8_t* block = static_cast<uint8_t*>(memory) - READ_HEADER;
        arnm* arena = nullptr;
        std::memcpy(&arena, block, READ_HEADER);
        if (arena) {
            tReadArenas.free(arena);
        } else {
            ::operator delete(block);
        }
    }

    Napi::Object NativeDatabase::Init(Napi::Env env, Napi::Object exports)
    {
        Napi::Function func = DefineClass(env, "NativeDatabase", {
            InstanceMethod("serverVersion", &NativeDatabase::ServerVersion),
            InstanceMethod("close", &NativeDatabase::Close),
        });
        env.GetInstanceData<AddonData>()->nativeDatabase = Napi::Persistent(func);
        exports.Set("NativeDatabase", func);
        return exports;
    }

    NativeDatabase::NativeDatabase(const Napi::CallbackInfo& info)
        : Napi::ObjectWrap<NativeDatabase>(info)
    {
        Napi::Env env = info.Env();
        if (!info[0].IsObject()) {
            throwTypeError(env, WHERE, "Expected options to be an object");
            return;
        }
        Napi::Object options = info[0].As<Napi::Object>();
        auto config = std::make_shared<db::Config>();
        const std::pair<const char*, std::string*> fields[] = {
            { "host", &config->host }, { "user", &config->user }, { "password", &config->password }, { "database", &config->database },
        };
        for (auto [key, out] : fields) {
            Napi::Value value = options.Get(key);
            if (!value.IsString()) {
                throwTypeError(env, WHERE, std::string("Expected options.") + key + " to be a string");
                return;
            }
            *out = value.As<Napi::String>().Utf8Value();
            if (out->size() > MAX_TEXT_LENGTH) {
                throwTypeError(env, WHERE, std::string("options.") + key + " is longer than 255 bytes");
                return;
            }
        }
        Napi::Value port = options.Get("port");
        const int32_t portNumber = port.IsNumber() ? port.As<Napi::Number>().Int32Value() : 0;
        if (portNumber < 1 || portNumber > 65535) {
            throwTypeError(env, WHERE, "Expected options.port to be a number from 1 to 65535");
            return;
        }
        config->port = static_cast<uint16_t>(portNumber);
        Napi::Value timeout = options.Get("timeoutMs");
        if (!timeout.IsUndefined()) {
            const double ms = timeout.IsNumber() ? timeout.As<Napi::Number>().DoubleValue() : 0;
            if (!(ms >= 1 && ms <= 600000) || ms != static_cast<uint32_t>(ms)) {
                throwTypeError(env, WHERE, "Expected options.timeoutMs to be an integer from 1 to 600000");
                return;
            }
            config->timeoutMs = static_cast<uint32_t>(ms);
        }
        mConfig = std::move(config);
    }

    NativeDatabase* NativeDatabase::From(Napi::Env env, Napi::Value value, const char* where)
    {
        if (!value.IsObject() || !value.As<Napi::Object>().InstanceOf(env.GetInstanceData<AddonData>()->nativeDatabase.Value())) {
            throwTypeError(env, where, "Expected a NativeDatabase");
            return nullptr;
        }
        return Unwrap(value.As<Napi::Object>());
    }

    DatabaseRead::DatabaseRead(Napi::Env env, NativeDatabase& database, const char* where)
        : Napi::AsyncWorker(env), mDeferred(Napi::Promise::Deferred::New(env)), mConfig(database.mConfig), mWhere(where)
    {
    }

    Napi::Promise DatabaseRead::start()
    {
        Napi::Promise promise = mDeferred.Promise();
        if (!mConfig) {
            mDeferred.Reject(Napi::Error::New(Env(), std::string("[") + mWhere + "] the NativeDatabase is closed").Value());
            // never queued, so nothing else deletes it
            delete this;
            return promise;
        }
        Queue();
        return promise;
    }

    void DatabaseRead::Execute()
    {
        try {
            db::withConnection(mConfig, *this);
        } catch (const std::exception& e) {
            SetError(std::string("[") + mWhere + "] " + e.what());
        }
    }

    void DatabaseRead::OnOK() { mDeferred.Resolve(answer(Env())); }
    void DatabaseRead::OnError(const Napi::Error& error) { mDeferred.Reject(error.Value()); }

    namespace {
        class ServerVersionRead : public DatabaseRead {
        public:
            ServerVersionRead(Napi::Env env, NativeDatabase& database)
                : DatabaseRead(env, database, "NativeDatabase.serverVersion")
            {
            }

        private:
            void read(db::Connection& connection) override
            {
                static const db::Statement VERSION("SELECT VERSION()");
                connection.execute(VERSION, nullptr);
                db::Row row;
                if (!connection.next(row)) {
                    throw db::Error("SELECT VERSION() answered no row");
                }
                mVersion.assign(static_cast<const char*>(row[0].as.str.data), row[0].as.str.len);
                connection.finish();
            }

            Napi::Value answer(Napi::Env env) override { return Napi::String::New(env, mVersion); }

            std::string mVersion;
        };
    }

    Napi::Value NativeDatabase::ServerVersion(const Napi::CallbackInfo& info)
    {
        return (new ServerVersionRead(info.Env(), *this))->start();
    }

    // The worker threads' connections are dropped at their next call for another database, or by
    // the server after wait_timeout: a thread's connection can only be closed on that thread.
    void NativeDatabase::Close(const Napi::CallbackInfo&)
    {
        mConfig.reset();
    }

} // namespace gradido

#endif // HAVE_TRILOGY
