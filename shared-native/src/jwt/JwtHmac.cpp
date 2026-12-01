// AI-GENERATED — not an architecture reference
#include "JwtHmac.h"

#include "arnm/converter.h"
#include "arnm/duration.h"
#include "arnm/json_reader.h"
#include "arnm/json_writer.h"

#include <cstdarg>
#include <cstdio>
#include <cstring>

namespace gradido::jwt {

    namespace {
        constexpr int BASE64_VARIANT = sodium_base64_VARIANT_URLSAFE_NO_PADDING;

        // base64url of {"alg":"HS256","typ":"JWT"} and {"alg":"HS512","typ":"JWT"}, the exact bytes
        // a header is compared against (shared-native/tests/jwtSigner.test.js checks them)
        constexpr char HS256_HEADER[] = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9";
        constexpr char HS512_HEADER[] = "eyJhbGciOiJIUzUxMiIsInR5cCI6IkpXVCJ9";

        // the payload fields, in the order arnm_json_read_object reports them in found
        enum PayloadField : uint32_t { ISS, SUB, AUD, EXP, IAT, JTI, FIELD_COUNT };
        constexpr uint64_t REQUIRED_FIELDS = (1u << ISS) | (1u << SUB) | (1u << AUD) | (1u << EXP);

        // without terminator
        size_t base64Length(size_t binarySize)
        {
            return sodium_base64_ENCODED_LEN(binarySize, BASE64_VARIANT) - 1;
        }

        // writes base64url and returns the position after it (no terminator kept)
        char* writeBase64(char* out, const uint8_t* data, size_t size)
        {
            size_t length = base64Length(size);
            sodium_bin2base64(out, length + 1, data, size, BASE64_VARIANT);
            return out + length;
        }

        VerifyError fail(VerifyError error, char* message, size_t messageSize, const char* format, ...)
            __attribute__((format(printf, 4, 5)));

        VerifyError fail(VerifyError error, char* message, size_t messageSize, const char* format, ...)
        {
            va_list args;
            va_start(args, format);
            vsnprintf(message, messageSize, format, args);
            va_end(args);
            return error;
        }

        void durationString(char* buffer, size_t size, int64_t seconds)
        {
            arnm_duration_string(buffer, size, static_cast<arnm_duration>(seconds) * 1000000000LL, 2);
        }
    } // namespace

    const char* verifyErrorName(VerifyError error)
    {
        switch (error) {
            case VerifyError::INVALID_SIGNATURE: return "INVALID_SIGNATURE";
            case VerifyError::INVALID_JWT_TOKEN: return "INVALID_JWT_TOKEN";
            case VerifyError::EXPIRED_JWT_TOKEN: return "EXPIRED_JWT_TOKEN";
            case VerifyError::UNEXPECTED_FORMAT: return "UNEXPECTED_FORMAT";
            case VerifyError::FOREIGN_ISSUER_OR_AUDIENCE: return "FOREIGN_ISSUER_OR_AUDIENCE";
            case VerifyError::NONE: break;
        }
        return "NONE";
    }

    bool isUuidV4(const uint8_t uuid[16])
    {
        return (uuid[6] >> 4) == 4 && (uuid[8] & 0xC0) == 0x80;
    }

    bool parseUuidV4(uint8_t out[16], const char* text, size_t length)
    {
        if (length != ARNM_UUID_STRING_LENGTH) {
            return false;
        }
        // arnm_uuid_from_string wants a terminated string, a json string view has none
        char terminated[ARNM_UUID_STRING_LENGTH + 1];
        memcpy(terminated, text, ARNM_UUID_STRING_LENGTH);
        terminated[ARNM_UUID_STRING_LENGTH] = '\0';
        uint8_t uuid[ARNM_UUID_BINARY_SIZE];
        if (arnm_uuid_from_string(uuid, terminated) != ARNM_SUCCESS || !isUuidV4(uuid)) {
            return false;
        }
        memcpy(out, uuid, ARNM_UUID_BINARY_SIZE);
        return true;
    }

    JwtHmac::JwtHmac()
        : mAlgorithm(Algorithm::HS256), mKeyedState{}, mHeaderBase64(HS256_HEADER), mHeaderBase64Length(sizeof(HS256_HEADER) - 1)
    {
    }

    JwtHmac::~JwtHmac()
    {
        sodium_memzero(&mKeyedState, sizeof(mKeyedState));
    }

    void JwtHmac::init(const uint8_t* secret, size_t secretSize, Algorithm algorithm)
    {
        mAlgorithm = algorithm;
        if (algorithm == Algorithm::HS256) {
            crypto_auth_hmacsha256_init(&mKeyedState.hs256, secret, secretSize);
            mHeaderBase64 = HS256_HEADER;
            mHeaderBase64Length = sizeof(HS256_HEADER) - 1;
        } else {
            crypto_auth_hmacsha512_init(&mKeyedState.hs512, secret, secretSize);
            mHeaderBase64 = HS512_HEADER;
            mHeaderBase64Length = sizeof(HS512_HEADER) - 1;
        }
    }

    size_t JwtHmac::signatureSize() const
    {
        return mAlgorithm == Algorithm::HS256 ? crypto_auth_hmacsha256_BYTES : crypto_auth_hmacsha512_BYTES;
    }

    void JwtHmac::sign(uint8_t* signature, const uint8_t* message, size_t messageSize) const
    {
        // the keyed state is copied, not keyed again: the key's two block hashes are already in it
        if (mAlgorithm == Algorithm::HS256) {
            crypto_auth_hmacsha256_state state = mKeyedState.hs256;
            crypto_auth_hmacsha256_update(&state, message, messageSize);
            crypto_auth_hmacsha256_final(&state, signature);
            sodium_memzero(&state, sizeof(state));
        } else {
            crypto_auth_hmacsha512_state state = mKeyedState.hs512;
            crypto_auth_hmacsha512_update(&state, message, messageSize);
            crypto_auth_hmacsha512_final(&state, signature);
            sodium_memzero(&state, sizeof(state));
        }
    }

    arnm_result JwtHmac::create(const Payload& payload, arnm* arena, const char** token, uint32_t* tokenLength) const
    {
        // the payload as json, keys in the order of jwtPayloadSchema
        arnm_json_writer writer;
        arnm_result result = arnm_json_writer_init(&writer, arena, ARNM_JSON_WRITE_DEFAULT, nullptr);
        if (result != ARNM_SUCCESS) {
            return result;
        }
        result = arnm_json_writer_begin_object(&writer);
        if (result != ARNM_SUCCESS) {
            arnm_json_writer_release(&writer);
            return result;
        }
        // iss and aud are the caller's strings: escaped. sub and jti are written by arnm itself.
        arnm_json_writer_add_string_flags(
            &writer, ARNM_JSON_WRITER_KEY("iss"),
            reinterpret_cast<const char*>(payload.iss.data), payload.iss.size, ARNM_JSON_WRITER_STRING_ESCAPE
        );
        if (payload.subIsDltConnector) {
            arnm_json_writer_add_string(&writer, ARNM_JSON_WRITER_KEY("sub"), DLT_CONNECTOR_SUBJECT, DLT_CONNECTOR_SUBJECT_LENGTH);
        } else {
            arnm_json_writer_add_uuid(&writer, ARNM_JSON_WRITER_KEY("sub"), payload.sub);
        }
        arnm_json_writer_add_string_flags(
            &writer, ARNM_JSON_WRITER_KEY("aud"),
            reinterpret_cast<const char*>(payload.aud.data), payload.aud.size, ARNM_JSON_WRITER_STRING_ESCAPE
        );
        arnm_json_writer_add_uint64(&writer, ARNM_JSON_WRITER_KEY("exp"), payload.exp);
        if (payload.hasIat) {
            arnm_json_writer_add_uint64(&writer, ARNM_JSON_WRITER_KEY("iat"), payload.iat);
        }
        if (payload.hasJti) {
            if (payload.jtiIsNull) {
                arnm_json_writer_add_null(&writer, ARNM_JSON_WRITER_KEY("jti"));
            } else {
                arnm_json_writer_add_uuid(&writer, ARNM_JSON_WRITER_KEY("jti"), payload.jti);
            }
        }
        arnm_memory_block json{};
        uint32_t jsonLength = 0;
        result = arnm_json_writer_write(&writer, arena, &json, &jsonLength);
        arnm_json_writer_release(&writer);
        if (result != ARNM_SUCCESS && result != ARNM_WARNING_ARENA_MEMORY_NOT_RECLAIMED) {
            return result;
        }

        // header.payload.signature
        const size_t sigSize = signatureSize();
        const size_t length = mHeaderBase64Length + 1 + base64Length(jsonLength) + 1 + base64Length(sigSize);
        if (length >= ARNM_MAX_ALLOC_SIZE) {
            return ARNM_ERROR_ARITHMETIC_OVERFLOW;
        }
        uint8_t* buffer = nullptr;
        result = arnm_alloc(&buffer, static_cast<uint32_t>(length + 1), arena);
        if (result != ARNM_SUCCESS) {
            return result;
        }
        char* out = reinterpret_cast<char*>(buffer);
        memcpy(out, mHeaderBase64, mHeaderBase64Length);
        char* cursor = out + mHeaderBase64Length;
        *cursor++ = '.';
        cursor = writeBase64(cursor, json.data, jsonLength);

        uint8_t signature[MAX_SIGNATURE_SIZE];
        sign(signature, buffer, static_cast<size_t>(cursor - out));
        *cursor++ = '.';
        cursor = writeBase64(cursor, signature, sigSize);
        *cursor = '\0';

        *token = out;
        *tokenLength = static_cast<uint32_t>(length);
        return ARNM_SUCCESS;
    }

    VerifyError JwtHmac::verify(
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
    ) const
    {
        out = Payload{};
        message[0] = '\0';

        // three segments
        const char* end = token + tokenLength;
        const char* firstDot = static_cast<const char*>(memchr(token, '.', tokenLength));
        const char* secondDot = firstDot ? static_cast<const char*>(memchr(firstDot + 1, '.', end - firstDot - 1)) : nullptr;
        if (!secondDot || memchr(secondDot + 1, '.', end - secondDot - 1)) {
            return fail(VerifyError::INVALID_JWT_TOKEN, message, messageSize, "unexpected part count");
        }
        const char* header = token;
        const size_t headerLength = firstDot - token;
        const char* payload = firstDot + 1;
        const size_t payloadLength = secondDot - payload;
        const char* signatureBase64 = secondDot + 1;
        const size_t signatureBase64Length = end - signatureBase64;

        // header, as bytes: another key order or a missing typ does not pass
        if (headerLength != mHeaderBase64Length || memcmp(header, mHeaderBase64, headerLength) != 0) {
            char json[128];
            size_t jsonLength = 0;
            if (sodium_base642bin(reinterpret_cast<uint8_t*>(json), sizeof(json) - 1, header, headerLength,
                                  nullptr, &jsonLength, nullptr, BASE64_VARIANT) != 0) {
                jsonLength = 0;
            }
            json[jsonLength] = '\0';
            return fail(VerifyError::UNEXPECTED_FORMAT, message, messageSize, "Expected %s algo, get: %s", algorithmName(), json);
        }

        // signature over header.payload
        uint8_t signature[MAX_SIGNATURE_SIZE];
        size_t signatureLength = 0;
        uint8_t calculated[MAX_SIGNATURE_SIZE];
        const size_t sigSize = signatureSize();
        sign(calculated, reinterpret_cast<const uint8_t*>(token), secondDot - token);
        if (sodium_base642bin(signature, sizeof(signature), signatureBase64, signatureBase64Length,
                              nullptr, &signatureLength, nullptr, BASE64_VARIANT) != 0
            || signatureLength != sigSize
            || sodium_memcmp(signature, calculated, sigSize) != 0) {
            return fail(VerifyError::INVALID_SIGNATURE, message, messageSize, "calculated sign !== sign from input");
        }

        // payload: decoded straight into the buffer the json is parsed in place in
        const size_t jsonCapacity = payloadLength / 4 * 3 + 3 + ARNM_JSON_READER_INSITU_PADDING;
        uint8_t* json = nullptr;
        if (jsonCapacity >= ARNM_JSON_READER_MAX_INPUT_SIZE
            || arnm_alloc(&json, static_cast<uint32_t>(jsonCapacity), arena) != ARNM_SUCCESS) {
            return fail(VerifyError::INVALID_JWT_TOKEN, message, messageSize, "payload too large");
        }
        size_t jsonLength = 0;
        if (sodium_base642bin(json, jsonCapacity - ARNM_JSON_READER_INSITU_PADDING, payload, payloadLength,
                              nullptr, &jsonLength, nullptr, BASE64_VARIANT) != 0) {
            return fail(VerifyError::INVALID_JWT_TOKEN, message, messageSize, "payload is no base64url");
        }
        // carved from the arena and never released: the strings read from it are views into it,
        // and the caller's arnm_reset takes back all of it at once
        arnm_json_reader* reader = arnm_json_reader_create(arena);
        if (!reader) {
            return fail(VerifyError::INVALID_JWT_TOKEN, message, messageSize, "payload too large");
        }
        arnm_json_value* root = nullptr;
        if (arnm_json_reader_parse_insitu(reader, reinterpret_cast<char*>(json), static_cast<uint32_t>(jsonLength),
                                          static_cast<uint32_t>(jsonCapacity), false, &root) != ARNM_SUCCESS) {
            return fail(VerifyError::INVALID_JWT_TOKEN, message, messageSize, "Cannot parse jwt payload: %s at %u",
                        arnm_json_reader_error_message(reader), arnm_json_reader_error_position(reader));
        }

        // structure, after jwtPayloadSchema
        arnm_memory_block sub{};
        arnm_json_value* jti = nullptr;
        arnm_json_field fields[FIELD_COUNT] = {
            ARNM_JSON_FIELD_STRING("iss", &out.iss),
            ARNM_JSON_FIELD_STRING("sub", &sub),
            ARNM_JSON_FIELD_STRING("aud", &out.aud),
            ARNM_JSON_FIELD_UINT64("exp", &out.exp),
            ARNM_JSON_FIELD_UINT64("iat", &out.iat),
            ARNM_JSON_FIELD_VALUE("jti", &jti),
        };
        uint64_t found = 0;
        arnm_result readResult = arnm_json_read_object(root, fields, FIELD_COUNT, &found);
        if (readResult != ARNM_SUCCESS) {
            return fail(VerifyError::INVALID_JWT_TOKEN, message, messageSize, "Cannot parse jwt payload: %s", arnm_result_to_string(readResult));
        }
        if ((found & REQUIRED_FIELDS) != REQUIRED_FIELDS) {
            return fail(VerifyError::INVALID_JWT_TOKEN, message, messageSize, "Cannot parse jwt payload: iss, sub, aud and exp are required");
        }
        if (out.exp == 0) {
            return fail(VerifyError::INVALID_JWT_TOKEN, message, messageSize, "Cannot parse jwt payload: exp is no positive integer");
        }
        out.hasIat = (found & (1u << IAT)) != 0;
        if (out.hasIat && out.iat == 0) {
            return fail(VerifyError::INVALID_JWT_TOKEN, message, messageSize, "Cannot parse jwt payload: iat is no positive integer");
        }
        if (sub.size == DLT_CONNECTOR_SUBJECT_LENGTH && memcmp(sub.data, DLT_CONNECTOR_SUBJECT, DLT_CONNECTOR_SUBJECT_LENGTH) == 0) {
            out.subIsDltConnector = true;
        } else if (!parseUuidV4(out.sub, reinterpret_cast<const char*>(sub.data), sub.size)) {
            return fail(VerifyError::INVALID_JWT_TOKEN, message, messageSize, "Cannot parse jwt payload: sub is neither a uuid v4 nor 'dlt-connector'");
        }
        out.hasJti = (found & (1u << JTI)) != 0;
        if (out.hasJti) {
            out.jtiIsNull = arnm_json_read_is_null(jti);
            if (!out.jtiIsNull) {
                arnm_memory_block jtiBlock{out.jti, ARNM_UUID_BINARY_SIZE};
                arnm_json_field jtiField[1] = {ARNM_JSON_FIELD_UUID("jti", &jtiBlock)};
                if (arnm_json_read_object(root, jtiField, 1, nullptr) != ARNM_SUCCESS || !isUuidV4(out.jti)) {
                    return fail(VerifyError::INVALID_JWT_TOKEN, message, messageSize, "Cannot parse jwt payload: jti is no uuid v4");
                }
            }
        }

        // iat and exp, with leeway; a value past INT64_MAX / 2 is far in the future either way
        constexpr uint64_t FAR_FUTURE = static_cast<uint64_t>(INT64_MAX / 2);
        if (out.hasIat && (out.iat > FAR_FUTURE || static_cast<int64_t>(out.iat) > nowSeconds + leewaySeconds)) {
            char duration[32];
            durationString(duration, sizeof(duration), out.iat > FAR_FUTURE ? INT64_MAX / 1000000000LL : static_cast<int64_t>(out.iat) - nowSeconds);
            return fail(VerifyError::INVALID_JWT_TOKEN, message, messageSize, "issued in the future, in %s", duration);
        }
        if (out.exp <= FAR_FUTURE && nowSeconds > static_cast<int64_t>(out.exp) + leewaySeconds) {
            char duration[32];
            durationString(duration, sizeof(duration), nowSeconds - static_cast<int64_t>(out.exp));
            return fail(VerifyError::EXPIRED_JWT_TOKEN, message, messageSize, "expired since %s", duration);
        }

        // a correctly signed token with a foreign iss or aud means the secret is in use elsewhere
        // or a token is tried for a purpose it was not created for
        if (out.iss.size != issuer.size || memcmp(out.iss.data, issuer.data, issuer.size) != 0
            || out.aud.size != audience.size || memcmp(out.aud.data, audience.data, audience.size) != 0) {
            return fail(
                VerifyError::FOREIGN_ISSUER_OR_AUDIENCE, message, messageSize,
                "jwt token was created from/for another server: expected iss %.*s and aud %.*s, got iss %.*s and aud %.*s",
                static_cast<int>(issuer.size), reinterpret_cast<const char*>(issuer.data),
                static_cast<int>(audience.size), reinterpret_cast<const char*>(audience.data),
                static_cast<int>(out.iss.size), reinterpret_cast<const char*>(out.iss.data),
                static_cast<int>(out.aud.size), reinterpret_cast<const char*>(out.aud.data)
            );
        }
        return VerifyError::NONE;
    }

} // namespace gradido::jwt
