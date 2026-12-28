// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include <napi.h>

namespace gradido {

    /** src/user/UserQueries over a NativeDatabase, for database's NativeUserRepository. */
    class NativeUserQueries : public Napi::ObjectWrap<NativeUserQueries> {
    public:
        static Napi::Object Init(Napi::Env env, Napi::Object exports);
        NativeUserQueries(const Napi::CallbackInfo& info);

    private:
        Napi::Value BalanceAt(const Napi::CallbackInfo& info);
        Napi::Value AuthUserByGradidoId(const Napi::CallbackInfo& info);
        Napi::Value FullUserByGradidoId(const Napi::CallbackInfo& info);
        Napi::Value CountUsers(const Napi::CallbackInfo& info);

        Napi::ObjectReference mDatabase;
    };

} // namespace gradido

#endif // HAVE_TRILOGY
