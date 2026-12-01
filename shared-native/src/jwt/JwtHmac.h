// AI-GENERATED — not an architecture reference
#pragma once

#include "arnm/memory.h"
#include "arnm/memory_block.h"
#include "arnm/result.h"

#include <sodium.h>

#include <cstddef>
#include <cstdint>

namespace gradido::jwt {

    // the TypeScript AuthSigningType (shared/src/enum/AuthSigningType.ts): its values are these
    enum class Algorithm : uint32_t {
        HS256 = 0,
        HS512 = 1,
    };

    // names as the TypeScript side reads them from error.name
    enum class VerifyError {
        NONE,
        INVALID_SIGNATURE,
        INVALID_JWT_TOKEN,
        EXPIRED_JWT_TOKEN,
        UNEXPECTED_FORMAT,
        FOREIGN_ISSUER_OR_AUDIENCE,
    };
    const char* verifyErrorName(VerifyError error);

    /**
     * Clock skew tolerance when verifying `iat` and `exp`: a token is still accepted up to this
     * many seconds after its `exp`, and issued up to this many seconds in the future.
     */
    constexpr int64_t JWT_LEEWAY_SECONDS = 3 * 60;

    constexpr char DLT_CONNECTOR_SUBJECT[] = "dlt-connector";
    constexpr size_t DLT_CONNECTOR_SUBJECT_LENGTH = sizeof(DLT_CONNECTOR_SUBJECT) - 1;

    /**
     * The claims of a token, see shared/src/jwt/jwt.schema.ts. Strings are views: on create
     * into the caller's memory, after verify into the arena the token was verified in.
     */
    struct Payload {
        arnm_memory_block iss;
        arnm_memory_block aud;
        // sub: the dlt-connector, or a user by uuid v4
        bool subIsDltConnector;
        uint8_t sub[16];
        uint64_t exp;
        bool hasIat;
        uint64_t iat;
        // jti: absent, null or a uuid v4
        bool hasJti;
        bool jtiIsNull;
        uint8_t jti[16];
    };

    // version 4 and the RFC 4122 variant, as the npm uuid package's validate() and version() check
    bool isUuidV4(const uint8_t uuid[16]);
    // a uuid v4 string of 36 characters, any case; out is written on success only
    bool parseUuidV4(uint8_t out[16], const char* text, size_t length);

    /**
     * HMAC signed JWTs, free of Node-API: one secret, one algorithm. The secret is kept only as
     * the HMAC state after keying (inner and outer hash state), so a signature costs a copy of
     * that state and the hash over the message; the key itself is not kept.
     *
     * All memory a call needs comes from the arena handed in; nothing here calls malloc.
     */
    class JwtHmac {
    public:
        static constexpr size_t MAX_SIGNATURE_SIZE = crypto_auth_hmacsha512_BYTES;

        JwtHmac();
        ~JwtHmac();
        JwtHmac(const JwtHmac&) = delete;
        JwtHmac& operator=(const JwtHmac&) = delete;

        void init(const uint8_t* secret, size_t secretSize, Algorithm algorithm);

        const char* headerBase64() const { return mHeaderBase64; }
        size_t headerBase64Length() const { return mHeaderBase64Length; }
        const char* algorithmName() const { return mAlgorithm == Algorithm::HS256 ? "HS256" : "HS512"; }
        size_t signatureSize() const;

        // signature: signatureSize() bytes
        void sign(uint8_t* signature, const uint8_t* message, size_t messageSize) const;

        /**
         * Writes `header.payload.signature`, NUL terminated, into memory from arena.
         * The payload is expected to be checked already (see the napi JwtSigner).
         */
        arnm_result create(const Payload& payload, arnm* arena, const char** token, uint32_t* tokenLength) const;

        /**
         * Checks segment count, header, signature, payload structure, iat, exp, issuer and
         * audience, in this order. Issuer and audience are compared byte for byte.
         * @param message receives the reason on failure, NUL terminated
         * @return VerifyError::NONE and the claims in out, or the first reason the token failed
         */
        VerifyError verify(
            const char* token,
            size_t tokenLength,
            const arnm_memory_block& issuer,
            const arnm_memory_block& audience,
            int64_t nowSeconds,
            int64_t leewaySeconds,
            arnm* arena,
            Payload& out,
            char* message,
            size_t messageSize
        ) const;

    private:
        Algorithm mAlgorithm;
        union {
            crypto_auth_hmacsha256_state hs256;
            crypto_auth_hmacsha512_state hs512;
        } mKeyedState;
        const char* mHeaderBase64;
        size_t mHeaderBase64Length;
    };

} // namespace gradido::jwt
