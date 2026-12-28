// AI-GENERATED — not an architecture reference
#include "NativeContributionQueries.h"

#ifdef HAVE_TRILOGY

#include "NativeDatabase.h"
#include "napiUtils.h"
#include "contribution/ContributionQueries.h"

namespace gradido {

    namespace {
        class OpenCreationSumsRead : public DatabaseRead {
        public:
            OpenCreationSumsRead(Napi::Env env, NativeDatabase& database, const char* where, uint32_t userId, int64_t startMs,
                int64_t max, bool includePending)
                : DatabaseRead(env, database, where), mUserId(userId), mStartMs(startMs), mMax(max), mIncludePending(includePending)
            {
            }

        private:
            void read(db::Connection& connection) override
            {
                mOpen = contribution::openCreationSums(connection, mUserId, mStartMs, mMax, mIncludePending);
            }

            Napi::Value answer(Napi::Env env) override
            {
                Napi::Array answer = Napi::Array::New(env, mOpen.size());
                for (uint32_t i = 0; i < mOpen.size(); ++i) {
                    answer.Set(i, Napi::BigInt::New(env, mOpen[i]));
                }
                return answer;
            }

            uint32_t mUserId;
            int64_t mStartMs;
            int64_t mMax;
            bool mIncludePending;
            contribution::OpenCreations mOpen = {};
        };
    }

    Napi::Object NativeContributionQueries::Init(Napi::Env env, Napi::Object exports)
    {
        exports.Set("NativeContributionQueries", DefineClass(env, "NativeContributionQueries", {
            InstanceMethod("openCreationSums", &NativeContributionQueries::OpenCreationSums),
        }));
        return exports;
    }

    NativeContributionQueries::NativeContributionQueries(const Napi::CallbackInfo& info)
        : Napi::ObjectWrap<NativeContributionQueries>(info)
    {
        if (NativeDatabase::From(info.Env(), info[0], "NativeContributionQueries")) {
            mDatabase = Napi::Persistent(info[0].As<Napi::Object>());
        }
    }

    Napi::Value NativeContributionQueries::OpenCreationSums(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "NativeContributionQueries.openCreationSums";
        Napi::Env env = info.Env();
        uint32_t userId = 0;
        if (!readPositiveUint32(env, info[0], where, "userId", userId)) {
            return env.Undefined();
        }
        int64_t startMs = 0;
        if (!readMillis(env, info[1], where, "startMs", startMs)) {
            return env.Undefined();
        }
        bool lossless = false;
        const int64_t max = info[2].IsBigInt() ? info[2].As<Napi::BigInt>().Int64Value(&lossless) : 0;
        if (!lossless) {
            throwTypeError(env, where, "Expected max to be a bigint of 64 bit");
            return env.Undefined();
        }
        if (!info[3].IsBoolean()) {
            throwTypeError(env, where, "Expected includePending to be a boolean");
            return env.Undefined();
        }
        return (new OpenCreationSumsRead(env, *NativeDatabase::Unwrap(mDatabase.Value()), where, userId, startMs, max,
            info[3].As<Napi::Boolean>().Value()))->start();
    }

} // namespace gradido

#endif // HAVE_TRILOGY
