// AI-GENERATED — not an architecture reference
#include "NativeCreationGroupsQueries.h"

#ifdef HAVE_TRILOGY

#include "NativeDatabase.h"
#include "napiUtils.h"
#include "creationGroup/CreationGroupsQueries.h"

namespace gradido {

    namespace {
        class NewestCreationGroupIdForUserRead : public DatabaseRead {
        public:
            NewestCreationGroupIdForUserRead(Napi::Env env, NativeDatabase& database, const char* where, uint32_t userId)
                : DatabaseRead(env, database, where), mUserId(userId)
            {
            }

        private:
            void read(db::Connection& connection) override
            {
                mGroup = creationGroup::newestCreationGroupIdForUser(connection, mUserId);
            }

            Napi::Value answer(Napi::Env env) override
            {
                if (!mGroup.found) {
                    return env.Undefined();
                }
                return mGroup.id ? Napi::Number::New(env, mGroup.id) : env.Null();
            }

            uint32_t mUserId;
            creationGroup::NewestCreationGroup mGroup;
        };
    }

    Napi::Object NativeCreationGroupsQueries::Init(Napi::Env env, Napi::Object exports)
    {
        exports.Set("NativeCreationGroupsQueries", DefineClass(env, "NativeCreationGroupsQueries", {
            InstanceMethod("newestCreationGroupIdForUser", &NativeCreationGroupsQueries::NewestCreationGroupIdForUser),
        }));
        return exports;
    }

    NativeCreationGroupsQueries::NativeCreationGroupsQueries(const Napi::CallbackInfo& info)
        : Napi::ObjectWrap<NativeCreationGroupsQueries>(info)
    {
        if (NativeDatabase::From(info.Env(), info[0], "NativeCreationGroupsQueries")) {
            mDatabase = Napi::Persistent(info[0].As<Napi::Object>());
        }
    }

    Napi::Value NativeCreationGroupsQueries::NewestCreationGroupIdForUser(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "NativeCreationGroupsQueries.newestCreationGroupIdForUser";
        Napi::Env env = info.Env();
        uint32_t userId = 0;
        if (!readPositiveUint32(env, info[0], where, "userId", userId)) {
            return env.Undefined();
        }
        return (new NewestCreationGroupIdForUserRead(env, *NativeDatabase::Unwrap(mDatabase.Value()), where, userId))->start();
    }

} // namespace gradido

#endif // HAVE_TRILOGY
