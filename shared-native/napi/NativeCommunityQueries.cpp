// AI-GENERATED — not an architecture reference
#include "NativeCommunityQueries.h"

#ifdef HAVE_TRILOGY

#include "NativeDatabase.h"
#include "napiUtils.h"
#include "userObjects.h"

#include "community/CommunityQueries.h"

namespace gradido {

    namespace {
        class ReachableForeignRead : public DatabaseRead {
        public:
            ReachableForeignRead(Napi::Env env, NativeDatabase& database, const db::Statement& statement)
                : DatabaseRead(env, database, "NativeCommunityQueries.reachableForeign"), mStatement(statement)
            {
            }

        private:
            void read(db::Connection& connection) override
            {
                community::reachableForeign(connection, mStatement, mCommunities);
            }

            Napi::Value answer(Napi::Env env) override
            {
                Napi::Array rows = Napi::Array::New(env, mCommunities.size());
                uint32_t i = 0;
                for (const community::Community* c = mCommunities.first(); c; c = c->next) {
                    Napi::HandleScope scope(env);
                    rows.Set(i++, toJs(env, *c));
                }
                return rows;
            }

            const db::Statement& mStatement;
            community::CommunityList mCommunities;
        };
    }

    Napi::Object NativeCommunityQueries::Init(Napi::Env env, Napi::Object exports)
    {
        exports.Set("NativeCommunityQueries", DefineClass(env, "NativeCommunityQueries", {
            InstanceMethod("reachableForeign", &NativeCommunityQueries::ReachableForeign),
        }));
        return exports;
    }

    NativeCommunityQueries::NativeCommunityQueries(const Napi::CallbackInfo& info)
        : Napi::ObjectWrap<NativeCommunityQueries>(info)
    {
        constexpr const char* where = "NativeCommunityQueries";
        uint32_t authenticationTimeoutMs = 0;
        if (NativeDatabase::From(info.Env(), info[0], where)
            && readPositiveUint32(info.Env(), info[1], where, "authenticationTimeoutMs", authenticationTimeoutMs)) {
            mDatabase = Napi::Persistent(info[0].As<Napi::Object>());
            mReachableForeign = &community::reachableForeignStatement(authenticationTimeoutMs);
        }
    }

    Napi::Value NativeCommunityQueries::ReachableForeign(const Napi::CallbackInfo& info)
    {
        return (new ReachableForeignRead(info.Env(), *NativeDatabase::Unwrap(mDatabase.Value()), *mReachableForeign))->start();
    }

} // namespace gradido

#endif // HAVE_TRILOGY
