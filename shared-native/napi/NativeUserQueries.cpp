// AI-GENERATED — not an architecture reference
#include "NativeUserQueries.h"

#ifdef HAVE_TRILOGY

#include "NativeDatabase.h"
#include "napiUtils.h"
#include "user/UserQueries.h"
#include "userObjects.h"

#include "arnm/converter.h"

#include <cstring>
#include <string>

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

        class BalanceAtRead : public DatabaseRead {
        public:
            BalanceAtRead(Napi::Env env, NativeDatabase& database, const char* where, uint32_t userId, int64_t timeMs)
                : DatabaseRead(env, database, where), mUserId(userId), mTimeMs(timeMs)
            {
            }

        private:
            void read(db::Connection& connection) override { mBalance = user::balanceAt(connection, mUserId, mTimeMs); }

            Napi::Value answer(Napi::Env env) override
            {
                Napi::Object answer = Napi::Object::New(env);
                answer.Set("balance", Napi::BigInt::New(env, mBalance.balance));
                answer.Set("linkCount", Napi::Number::New(env, mBalance.linkCount));
                return answer;
            }

            uint32_t mUserId;
            int64_t mTimeMs;
            user::Balance mBalance;
        };

        class RoleByGradidoIdRead : public DatabaseRead {
        public:
            RoleByGradidoIdRead(Napi::Env env, NativeDatabase& database, const char* where, std::string gradidoId)
                : DatabaseRead(env, database, where), mGradidoId(std::move(gradidoId))
            {
            }

        private:
            void read(db::Connection& connection) override { mMember = user::roleByGradidoId(connection, mGradidoId); }

            Napi::Value answer(Napi::Env env) override
            {
                if (!mMember.found) {
                    return env.Null();
                }
                Napi::Object answer = Napi::Object::New(env);
                answer.Set("id", Napi::Number::New(env, mMember.id));
                answer.Set("role", mMember.hasRole ? Napi::String::New(env, mMember.role) : env.Null());
                answer.Set("supportDuty", Napi::Boolean::New(env, mMember.supportDuty));
                return answer;
            }

            std::string mGradidoId;
            user::MemberRole mMember;
        };

        class FullUserByGradidoIdRead : public DatabaseRead {
        public:
            // @p gradidoId: ARNM_UUID_STRING_LENGTH characters
            FullUserByGradidoIdRead(Napi::Env env, NativeDatabase& database, const char* where, const char* gradidoId)
                : DatabaseRead(env, database, where)
            {
                std::memcpy(mGradidoId, gradidoId, ARNM_UUID_STRING_LENGTH);
            }

        private:
            void read(db::Connection& connection) override
            {
                user::fullUserByGradidoId(connection, mGradidoId, ARNM_UUID_STRING_LENGTH, mUser);
            }

            Napi::Value answer(Napi::Env env) override
            {
                if (!mUser.found) {
                    return env.Null();
                }
                Napi::Object answer = toJs(env, mUser.user);
                answer.Set("emailContact", toJs(env, mUser.emailContact));
                answer.Set("role", mUser.role ? Napi::Value(toJs(env, *mUser.role)) : env.Null());
                return answer;
            }

            char mGradidoId[ARNM_UUID_STRING_LENGTH];
            user::FullUser mUser;
        };
        // the 1 KiB grade of the read arenas (NativeDatabase.cpp); one byte more takes the 2 KiB one
        static_assert(sizeof(FullUserByGradidoIdRead) + DatabaseRead::ARENA_HEADER <= 1024,
            "FullUserByGradidoIdRead outgrew the 1 KiB arena grade");
    }

    Napi::Object NativeUserQueries::Init(Napi::Env env, Napi::Object exports)
    {
        exports.Set("NativeUserQueries", DefineClass(env, "NativeUserQueries", {
            InstanceMethod("balanceAt", &NativeUserQueries::BalanceAt),
            InstanceMethod("roleByGradidoId", &NativeUserQueries::RoleByGradidoId),
            InstanceMethod("fullUserByGradidoId", &NativeUserQueries::FullUserByGradidoId),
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

    Napi::Value NativeUserQueries::BalanceAt(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "NativeUserQueries.balanceAt";
        Napi::Env env = info.Env();
        const int64_t userId = info[0].IsNumber() ? info[0].As<Napi::Number>().Int64Value() : 0;
        if (userId < 1 || userId > UINT32_MAX) {
            throwTypeError(env, where, "Expected userId to be a positive integer");
            return env.Undefined();
        }
        int64_t timeMs = 0;
        if (!readMillis(env, info[1], where, timeMs)) {
            return env.Undefined();
        }
        return (new BalanceAtRead(env, *NativeDatabase::Unwrap(mDatabase.Value()), where, static_cast<uint32_t>(userId), timeMs))->start();
    }

    Napi::Value NativeUserQueries::RoleByGradidoId(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "NativeUserQueries.roleByGradidoId";
        Napi::Env env = info.Env();
        if (!info[0].IsString()) {
            throwTypeError(env, where, "Expected gradidoId to be a string");
            return env.Undefined();
        }
        return (new RoleByGradidoIdRead(env, *NativeDatabase::Unwrap(mDatabase.Value()), where, info[0].As<Napi::String>().Utf8Value()))->start();
    }

    Napi::Value NativeUserQueries::FullUserByGradidoId(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "NativeUserQueries.fullUserByGradidoId";
        Napi::Env env = info.Env();
        if (!info[0].IsString()) {
            throwTypeError(env, where, "Expected gradidoId to be a string");
            return env.Undefined();
        }
        // a gradido id is 36 characters: nothing else can match one, so that is answered without asking
        size_t length = 0;
        napi_get_value_string_utf8(env, info[0], nullptr, 0, &length);
        if (length != ARNM_UUID_STRING_LENGTH) {
            Napi::Promise::Deferred none = Napi::Promise::Deferred::New(env);
            none.Resolve(env.Null());
            return none.Promise();
        }
        char gradidoId[ARNM_UUID_STRING_LENGTH + 1];
        napi_get_value_string_utf8(env, info[0], gradidoId, sizeof(gradidoId), &length);
        return (new FullUserByGradidoIdRead(env, *NativeDatabase::Unwrap(mDatabase.Value()), where, gradidoId))->start();
    }

} // namespace gradido

#endif // HAVE_TRILOGY
