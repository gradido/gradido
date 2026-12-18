// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include <napi.h>

namespace gradido {

    /** src/creationGroup/CreationGroupsQueries over a NativeDatabase, for database's NativeCreationGroupsRepository. */
    class NativeCreationGroupsQueries : public Napi::ObjectWrap<NativeCreationGroupsQueries> {
    public:
        static Napi::Object Init(Napi::Env env, Napi::Object exports);
        NativeCreationGroupsQueries(const Napi::CallbackInfo& info);

    private:
        Napi::Value NewestCreationGroupIdForUser(const Napi::CallbackInfo& info);

        Napi::ObjectReference mDatabase;
    };

} // namespace gradido

#endif // HAVE_TRILOGY
