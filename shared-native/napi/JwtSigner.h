// AI-GENERATED — not an architecture reference
#pragma once

#include <napi.h>

#include "jwt/JwtHmac.h"

#include "arnm/memory.h"

namespace gradido {

    /**
     * Creates HMAC signed JWTs with one secret and one signing type; see index.d.ts for the API
     * as JavaScript sees it. Built once per purpose and handed to an AuthContext, which verifies
     * and renews tokens with it.
     *
     * Every call works in an arena over the scratch memory inside the object, reset at its
     * start: nothing is allocated past the Node-API boundary. Calls are synchronous and an
     * object belongs to the one JavaScript thread that made it, so one arena is enough.
     */
    class JwtSigner : public Napi::ObjectWrap<JwtSigner> {
    public:
        static Napi::Object Init(Napi::Env env, Napi::Object exports);

        JwtSigner(const Napi::CallbackInfo& info);
        ~JwtSigner();

        // A longer token is refused unread. The longest an AuthContext creates, with issuer and
        // audience of MAX_CLAIM_LENGTH bytes (HS512), is 978 bytes.
        static constexpr size_t MAX_TOKEN_LENGTH = 2048;
        // Measured peaks: 1-2 KB for real urls, 5.7 KB for renewUserToken with urls of 255 bytes
        // (HS512), 5.9 KB for createJwtToken with claims of 255 bytes that all need escaping;
        // tests/jwtSigner.test.js checks both at MAX_CLAIM_LENGTH.
        // The payload is parsed only after the signature passed, so only own tokens reach the
        // parser, which takes about 8 bytes per byte of json; one that does not fit is refused
        // as INVALID_JWT_TOKEN.
        static constexpr uint32_t SCRATCH_SIZE = 8 * 1024;
        // bytes of iss, aud and sub that createJwtToken takes: a url of 255 bytes (urlSchema in
        // shared) and room for a path appended to it, such as the GMS audience "/hook/gms/"
        static constexpr size_t MAX_CLAIM_LENGTH = 255 + 16;

        // the JwtSigner behind a JavaScript value, or null for anything else
        static JwtSigner* FromValue(Napi::Env env, Napi::Value value);

        // for AuthContext, which signs and verifies with it: the HMAC, and the arena every call
        // resets at its start and works in
        const jwt::JwtHmac& hmac() const { return mJwt; }
        arnm* arena() { return &mArena; }
        // the token, created in the arena, as JavaScript string; throws on failure and returns
        // an empty value
        Napi::Value create(Napi::Env env, const char* where, const jwt::Payload& payload);

    private:
        Napi::Value CreateJwtToken(const Napi::CallbackInfo& info);

        jwt::JwtHmac mJwt;
        arnm mArena;
        alignas(8) uint8_t mScratch[SCRATCH_SIZE];
    };

} // namespace gradido
