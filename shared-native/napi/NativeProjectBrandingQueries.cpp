// AI-GENERATED — not an architecture reference
#include "NativeProjectBrandingQueries.h"

#ifdef HAVE_TRILOGY

#include "NativeDatabase.h"
#include "napiUtils.h"
#include "projectBranding/ProjectBrandingQueries.h"

#include <string>

namespace gradido {

    namespace {
        class LogoUrlRead : public DatabaseRead {
        public:
            LogoUrlRead(Napi::Env env, NativeDatabase& database, const char* where, std::string alias)
                : DatabaseRead(env, database, where), mAlias(std::move(alias))
            {
            }

        private:
            void read(db::Connection& connection) override { mLogo = projectBranding::logoUrl(connection, mAlias); }

            Napi::Value answer(Napi::Env env) override
            {
                if (!mLogo.found) {
                    return env.Undefined();
                }
                return mLogo.isNull ? env.Null() : Napi::String::New(env, mLogo.url);
            }

            std::string mAlias;
            projectBranding::LogoUrl mLogo;
        };
    }

    Napi::Object NativeProjectBrandingQueries::Init(Napi::Env env, Napi::Object exports)
    {
        exports.Set("NativeProjectBrandingQueries", DefineClass(env, "NativeProjectBrandingQueries", {
            InstanceMethod("logoUrl", &NativeProjectBrandingQueries::LogoUrl),
        }));
        return exports;
    }

    NativeProjectBrandingQueries::NativeProjectBrandingQueries(const Napi::CallbackInfo& info)
        : Napi::ObjectWrap<NativeProjectBrandingQueries>(info)
    {
        if (NativeDatabase::From(info.Env(), info[0], "NativeProjectBrandingQueries")) {
            mDatabase = Napi::Persistent(info[0].As<Napi::Object>());
        }
    }

    Napi::Value NativeProjectBrandingQueries::LogoUrl(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "NativeProjectBrandingQueries.logoUrl";
        Napi::Env env = info.Env();
        if (!info[0].IsString()) {
            throwTypeError(env, where, "Expected alias to be a string");
            return env.Undefined();
        }
        return (new LogoUrlRead(env, *NativeDatabase::Unwrap(mDatabase.Value()), where, info[0].As<Napi::String>().Utf8Value()))->start();
    }

} // namespace gradido

#endif // HAVE_TRILOGY
