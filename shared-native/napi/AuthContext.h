// AI-GENERATED — not an architecture reference
#pragma once

#include <napi.h>

#include "JwtSigner.h"

namespace gradido {

    /**
     * What a server needs to create and verify its own user tokens of one purpose: issuer,
     * audience, lifetime and the JwtSigner. Built once at startup (authContextSchema in
     * shared/src/jwt/jwt.schema.ts checks the urls first); see index.d.ts for the API as
     * JavaScript sees it.
     *
     * Issuer and audience are kept as utf8 in the object itself, the time is read from the
     * system clock and the leeway is jwt::JWT_LEEWAY_SECONDS, so a call takes only the token
     * or the subject across the Node-API boundary. Signing and verifying work in the signer's
     * arena.
     */
    class AuthContext : public Napi::ObjectWrap<AuthContext> {
    public:
        static Napi::Object Init(Napi::Env env, Napi::Object exports);

        AuthContext(const Napi::CallbackInfo& info);

        // bytes of issuer and audience, as urlSchema (shared) allows them
        static constexpr size_t MAX_URL_LENGTH = 255;

    private:
        Napi::Value GetIssuer(const Napi::CallbackInfo& info);
        Napi::Value GetAudience(const Napi::CallbackInfo& info);
        Napi::Value GetDurationSeconds(const Napi::CallbackInfo& info);
        Napi::Value GetSigner(const Napi::CallbackInfo& info);

        Napi::Value CreateUserToken(const Napi::CallbackInfo& info);
        Napi::Value VerifyUserToken(const Napi::CallbackInfo& info);
        Napi::Value RenewUserToken(const Napi::CallbackInfo& info);

        // the optional last argument nowSeconds, for tests, or the system clock
        bool readNow(const Napi::CallbackInfo& info, size_t index, const char* where, int64_t& nowSeconds);
        // reads the token at info[0] and verifies it; on false a value to return is in result
        bool verify(const Napi::CallbackInfo& info, const char* where, int64_t nowSeconds, jwt::Payload& payload, Napi::Value& result);
        arnm_memory_block issuer() { return {reinterpret_cast<uint8_t*>(mIssuer), mIssuerLength}; }
        arnm_memory_block audience() { return {reinterpret_cast<uint8_t*>(mAudience), mAudienceLength}; }

        Napi::ObjectReference mSignerObject;
        JwtSigner* mSigner = nullptr;
        int64_t mDurationSeconds = 0;
        uint32_t mIssuerLength = 0;
        uint32_t mAudienceLength = 0;
        // one more for the terminator napi_get_value_string_utf8 writes
        char mIssuer[MAX_URL_LENGTH + 1];
        char mAudience[MAX_URL_LENGTH + 1];
    };

} // namespace gradido
