// AI-GENERATED — not an architecture reference
#include "NativeDatabase.h"

#ifdef HAVE_TRILOGY

#include "AddonData.h"
#include "napiUtils.h"

#include <string>

namespace gradido {

    namespace {
        class ReadWorker : public Napi::AsyncWorker {
        public:
            ReadWorker(Napi::Env env, std::shared_ptr<const db::Config> config, const char* where,
                std::function<void(db::Connection&)> work, std::function<Napi::Value(Napi::Env)> answer)
                : Napi::AsyncWorker(env), mDeferred(Napi::Promise::Deferred::New(env)), mConfig(std::move(config)),
                  mWhere(where), mWork(std::move(work)), mAnswer(std::move(answer))
            {
            }

            Napi::Promise promise() const { return mDeferred.Promise(); }

            void Execute() override
            {
                try {
                    db::withConnection(mConfig, mWork);
                } catch (const std::exception& e) {
                    SetError(std::string("[") + mWhere + "] " + e.what());
                }
            }

            void OnOK() override { mDeferred.Resolve(mAnswer(Env())); }
            void OnError(const Napi::Error& error) override { mDeferred.Reject(error.Value()); }

        private:
            Napi::Promise::Deferred mDeferred;
            std::shared_ptr<const db::Config> mConfig;
            const char* mWhere;
            std::function<void(db::Connection&)> mWork;
            std::function<Napi::Value(Napi::Env)> mAnswer;
        };

        constexpr const char* WHERE = "NativeDatabase";
        // host, user, password, database: MariaDB's own limits are lower
        constexpr size_t MAX_TEXT_LENGTH = 255;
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

    Napi::Value NativeDatabase::read(Napi::Env env, const char* where, std::function<void(db::Connection&)> work, std::function<Napi::Value(Napi::Env)> answer)
    {
        if (!mConfig) {
            auto deferred = Napi::Promise::Deferred::New(env);
            deferred.Reject(Napi::Error::New(env, std::string("[") + where + "] the NativeDatabase is closed").Value());
            return deferred.Promise();
        }
        auto* worker = new ReadWorker(env, mConfig, where, std::move(work), std::move(answer));
        Napi::Promise promise = worker->promise();
        worker->Queue();
        return promise;
    }

    Napi::Value NativeDatabase::ServerVersion(const Napi::CallbackInfo& info)
    {
        static const db::Statement VERSION("SELECT VERSION()");
        auto version = std::make_shared<std::string>();
        return read(info.Env(), "NativeDatabase.serverVersion",
            [version](db::Connection& connection) {
                connection.execute(VERSION, nullptr);
                db::Row row;
                if (!connection.next(row)) {
                    throw db::Error("SELECT VERSION() answered no row");
                }
                version->assign(static_cast<const char*>(row[0].as.str.data), row[0].as.str.len);
                connection.finish();
            },
            [version](Napi::Env env) { return Napi::String::New(env, *version); });
    }

    // The worker threads' connections are dropped at their next call for another database, or by
    // the server after wait_timeout: a thread's connection can only be closed on that thread.
    void NativeDatabase::Close(const Napi::CallbackInfo&)
    {
        mConfig.reset();
    }

} // namespace gradido

#endif // HAVE_TRILOGY
