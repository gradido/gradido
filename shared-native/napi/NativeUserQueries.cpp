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
        // a uuid as the Uuid of shared hands it in: its 16 bytes
        bool readUuid(Napi::Env env, Napi::Value value, const char* where, Uuid& out)
        {
            Napi::Buffer<uint8_t> bytes;
            if (!readBytes(env, value, where, "gradidoId", ARNM_UUID_BINARY_SIZE, bytes)) {
                return false;
            }
            std::memcpy(out.data(), bytes.Data(), ARNM_UUID_BINARY_SIZE);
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
                answer.Set("linkHold", Napi::BigInt::New(env, mBalance.linkHold));
                answer.Set("linkAmount", Napi::BigInt::New(env, mBalance.linkAmount));
                answer.Set("lastTransaction", Napi::Boolean::New(env, mBalance.lastTransaction));
                return answer;
            }

            uint32_t mUserId;
            int64_t mTimeMs;
            user::Balance mBalance;
        };

        class AuthUserByGradidoIdRead : public DatabaseRead {
        public:
            AuthUserByGradidoIdRead(Napi::Env env, NativeDatabase& database, const char* where, const Uuid& gradidoId)
                : DatabaseRead(env, database, where), mGradidoId(gradidoId)
            {
            }

        private:
            void read(db::Connection& connection) override { mMember = user::authUserByGradidoId(connection, mGradidoId); }

            Napi::Value answer(Napi::Env env) override
            {
                if (!mMember.found) {
                    return env.Null();
                }
                Napi::Object answer = Napi::Object::New(env);
                answer.Set("id", Napi::Number::New(env, mMember.id));
                answer.Set("role", mMember.hasRole ? Napi::String::New(env, mMember.role) : env.Null());
                answer.Set("supportDuty", Napi::Boolean::New(env, mMember.supportDuty));
                answer.Set("creationAllowed", Napi::Boolean::New(env, mMember.creationAllowed));
                answer.Set("emailChecked", Napi::Boolean::New(env, mMember.emailChecked));
                answer.Set("createdAt", Napi::Date::New(env, static_cast<double>(mMember.createdAtMs)));
                return answer;
            }

            Uuid mGradidoId;
            user::AuthUser mMember;
        };

        class CountUsersRead : public DatabaseRead {
        public:
            CountUsersRead(Napi::Env env, NativeDatabase& database, const char* where, bool withDeleted)
                : DatabaseRead(env, database, where), mWithDeleted(withDeleted)
            {
            }

        private:
            void read(db::Connection& connection) override { mUsers = user::countUsers(connection, mWithDeleted); }

            Napi::Value answer(Napi::Env env) override { return Napi::Number::New(env, mUsers); }

            bool mWithDeleted;
            uint32_t mUsers = 0;
        };

        class FullUserByGradidoIdRead : public DatabaseRead {
        public:
            FullUserByGradidoIdRead(Napi::Env env, NativeDatabase& database, const char* where, const Uuid& gradidoId)
                : DatabaseRead(env, database, where), mGradidoId(gradidoId)
            {
            }

        private:
            void read(db::Connection& connection) override
            {
                user::fullUserByGradidoId(connection, mGradidoId, mUser);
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

            Uuid mGradidoId;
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
            InstanceMethod("authUserByGradidoId", &NativeUserQueries::AuthUserByGradidoId),
            InstanceMethod("fullUserByGradidoId", &NativeUserQueries::FullUserByGradidoId),
            InstanceMethod("countUsers", &NativeUserQueries::CountUsers),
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
        uint32_t userId = 0;
        if (!readPositiveUint32(env, info[0], where, "userId", userId)) {
            return env.Undefined();
        }
        int64_t timeMs = 0;
        if (!readMillis(env, info[1], where, "timeMs", timeMs)) {
            return env.Undefined();
        }
        return (new BalanceAtRead(env, *NativeDatabase::Unwrap(mDatabase.Value()), where, userId, timeMs))->start();
    }

    Napi::Value NativeUserQueries::AuthUserByGradidoId(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "NativeUserQueries.authUserByGradidoId";
        Napi::Env env = info.Env();
        Uuid gradidoId;
        if (!readUuid(env, info[0], where, gradidoId)) {
            return env.Undefined();
        }
        return (new AuthUserByGradidoIdRead(env, *NativeDatabase::Unwrap(mDatabase.Value()), where, gradidoId))->start();
    }

    Napi::Value NativeUserQueries::FullUserByGradidoId(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "NativeUserQueries.fullUserByGradidoId";
        Napi::Env env = info.Env();
        Uuid gradidoId;
        if (!readUuid(env, info[0], where, gradidoId)) {
            return env.Undefined();
        }
        return (new FullUserByGradidoIdRead(env, *NativeDatabase::Unwrap(mDatabase.Value()), where, gradidoId))->start();
    }

    Napi::Value NativeUserQueries::CountUsers(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "NativeUserQueries.countUsers";
        Napi::Env env = info.Env();
        if (!info[0].IsBoolean()) {
            throwTypeError(env, where, "Expected withDeleted to be a boolean");
            return env.Undefined();
        }
        return (new CountUsersRead(env, *NativeDatabase::Unwrap(mDatabase.Value()), where, info[0].As<Napi::Boolean>().Value()))
            ->start();
    }

} // namespace gradido

#endif // HAVE_TRILOGY
