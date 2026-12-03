// AI-GENERATED — not an architecture reference
#include "NativeUserQueries.h"

#ifdef HAVE_TRILOGY

#include "NativeDatabase.h"
#include "napiUtils.h"
#include "user/UserQueries.h"

#include <memory>

namespace gradido {

    namespace {
        // what JavaScript hands in as a time: Date.prototype.getTime()
        bool readMillis(Napi::Env env, Napi::Value value, const char* where, int64_t& out)
        {
            if (!value.IsNumber()) {
                throwTypeError(env, where, "Expected timeMs to be a number");
                return false;
            }
            out = value.As<Napi::Number>().Int64Value();
            return true;
        }
    }

    Napi::Object NativeUserQueries::Init(Napi::Env env, Napi::Object exports)
    {
        exports.Set("NativeUserQueries", DefineClass(env, "NativeUserQueries", {
            InstanceMethod("currentBalance", &NativeUserQueries::CurrentBalance),
            InstanceMethod("roleByGradidoId", &NativeUserQueries::RoleByGradidoId),
        }));
        return exports;
    }

    NativeUserQueries::NativeUserQueries(const Napi::CallbackInfo& info)
        : Napi::ObjectWrap<NativeUserQueries>(info)
    {
        if (NativeDatabase::From(info.Env(), info[0], "NativeUserQueries")) {
            mDatabase = Napi::Persistent(info[0].As<Napi::Object>());
        }
    }

    Napi::Value NativeUserQueries::CurrentBalance(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "NativeUserQueries.currentBalance";
        Napi::Env env = info.Env();
        const int64_t userId = info[0].IsNumber() ? info[0].As<Napi::Number>().Int64Value() : 0;
        if (userId < 1 || userId > UINT32_MAX) {
            throwTypeError(env, where, "Expected userId to be a positive integer");
            return env.Undefined();
        }
        int64_t nowMs = 0;
        if (!readMillis(env, info[1], where, nowMs)) {
            return env.Undefined();
        }
        auto balance = std::make_shared<user::Balance>();
        return NativeDatabase::Unwrap(mDatabase.Value())->read(env, where,
            [=](db::Connection& connection) { *balance = user::currentBalance(connection, static_cast<uint32_t>(userId), nowMs); },
            [=](Napi::Env env) -> Napi::Value {
                Napi::Object answer = Napi::Object::New(env);
                answer.Set("balance", Napi::BigInt::New(env, balance->balance));
                answer.Set("linkCount", Napi::Number::New(env, balance->linkCount));
                return answer;
            });
    }

    Napi::Value NativeUserQueries::RoleByGradidoId(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "NativeUserQueries.roleByGradidoId";
        Napi::Env env = info.Env();
        if (!info[0].IsString()) {
            throwTypeError(env, where, "Expected gradidoId to be a string");
            return env.Undefined();
        }
        const std::string gradidoId = info[0].As<Napi::String>().Utf8Value();
        auto member = std::make_shared<user::MemberRole>();
        return NativeDatabase::Unwrap(mDatabase.Value())->read(env, where,
            [=](db::Connection& connection) { *member = user::roleByGradidoId(connection, gradidoId); },
            [=](Napi::Env env) -> Napi::Value {
                if (!member->found) {
                    return env.Null();
                }
                Napi::Object answer = Napi::Object::New(env);
                answer.Set("id", Napi::Number::New(env, member->id));
                answer.Set("role", member->hasRole ? Napi::String::New(env, member->role) : env.Null());
                answer.Set("supportDuty", Napi::Boolean::New(env, member->supportDuty));
                return answer;
            });
    }

} // namespace gradido

#endif // HAVE_TRILOGY
