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
            ReachableForeignRead(Napi::Env env, NativeDatabase& database, const char* where, int64_t verifiedSinceMs)
                : DatabaseRead(env, database, where), mVerifiedSinceMs(verifiedSinceMs)
            {
            }

        private:
            void read(db::Connection& connection) override
            {
                community::reachableForeign(connection, mVerifiedSinceMs, mCommunities);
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

            int64_t mVerifiedSinceMs;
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
        if (NativeDatabase::From(info.Env(), info[0], "NativeCommunityQueries")) {
            mDatabase = Napi::Persistent(info[0].As<Napi::Object>());
        }
    }

    Napi::Value NativeCommunityQueries::ReachableForeign(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "NativeCommunityQueries.reachableForeign";
        Napi::Env env = info.Env();
        int64_t verifiedSinceMs = 0;
        if (!readMillis(env, info[0], where, "verifiedSinceMs", verifiedSinceMs)) {
            return env.Undefined();
        }
        return (new ReachableForeignRead(env, *NativeDatabase::Unwrap(mDatabase.Value()), where, verifiedSinceMs))->start();
    }

} // namespace gradido

#endif // HAVE_TRILOGY
