// AI-GENERATED — not an architecture reference
#include "NativeProjectBrandingQueries.h"

#ifdef HAVE_TRILOGY

#include "NativeDatabase.h"
#include "napiUtils.h"
#include "projectBranding/ProjectBrandingQueries.h"

#include <memory>

namespace gradido {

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
        const std::string alias = info[0].As<Napi::String>().Utf8Value();
        auto logo = std::make_shared<projectBranding::LogoUrl>();
        return NativeDatabase::Unwrap(mDatabase.Value())->read(env, where,
            [=](db::Connection& connection) { *logo = projectBranding::logoUrl(connection, alias); },
            [=](Napi::Env env) -> Napi::Value {
                if (!logo->found) {
                    return env.Undefined();
                }
                return logo->isNull ? env.Null() : Napi::String::New(env, logo->url);
            });
    }

} // namespace gradido

#endif // HAVE_TRILOGY
