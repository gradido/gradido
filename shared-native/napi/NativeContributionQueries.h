// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include <napi.h>

namespace gradido {

    /** src/contribution/ContributionQueries over a NativeDatabase, for database's NativeContributionRepository. */
    class NativeContributionQueries : public Napi::ObjectWrap<NativeContributionQueries> {
    public:
        static Napi::Object Init(Napi::Env env, Napi::Object exports);
        NativeContributionQueries(const Napi::CallbackInfo& info);

    private:
        Napi::Value OpenCreationSums(const Napi::CallbackInfo& info);

        Napi::ObjectReference mDatabase;
    };

} // namespace gradido

#endif // HAVE_TRILOGY
