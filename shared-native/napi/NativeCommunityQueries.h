// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include <napi.h>

#include "db/Connection.h"

namespace gradido {

    /** src/community/CommunityQueries over a NativeDatabase, for database's NativeCommunityRepository. */
    class NativeCommunityQueries : public Napi::ObjectWrap<NativeCommunityQueries> {
    public:
        static Napi::Object Init(Napi::Env env, Napi::Object exports);
        NativeCommunityQueries(const Napi::CallbackInfo& info);

    private:
        Napi::Value ReachableForeign(const Napi::CallbackInfo& info);

        Napi::ObjectReference mDatabase;
        // in static storage, so it outlives a read under way
        const db::Statement* mReachableForeign = nullptr;
    };

} // namespace gradido

#endif // HAVE_TRILOGY
