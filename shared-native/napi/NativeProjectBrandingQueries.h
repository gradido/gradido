// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include <napi.h>

namespace gradido {

    /** src/projectBranding/ProjectBrandingQueries over a NativeDatabase, for database's NativeProjectBrandingRepository. */
    class NativeProjectBrandingQueries : public Napi::ObjectWrap<NativeProjectBrandingQueries> {
    public:
        static Napi::Object Init(Napi::Env env, Napi::Object exports);
        NativeProjectBrandingQueries(const Napi::CallbackInfo& info);

    private:
        Napi::Value LogoUrl(const Napi::CallbackInfo& info);

        Napi::ObjectReference mDatabase;
    };

} // namespace gradido

#endif // HAVE_TRILOGY
