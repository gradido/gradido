// AI-GENERATED — not an architecture reference
#include "JwtSigner.h"
#include "AddonData.h"
#include "napiUtils.h"

#include "arnm/arena.h"
#include "arnm/converter.h"
#include "magic_enum/magic_enum.hpp"

#include <sodium.h>

#include <cstring>
#include <optional>
#include <string>

namespace gradido {

    namespace {
        // jwtPayloadSchema as far as it concerns the native side; iss and aud are checked as url
        // by authContextSchema, where they come from
        bool readPayload(Napi::Env env, Napi::Value value, const char* where, arnm* arena, jwt::Payload& out)
        {
            out = jwt::Payload{};
            if (!value.IsObject()) {
                throwTypeError(env, where, "Expected payload to be an object");
                return false;
            }
            Napi::Object payload = value.As<Napi::Object>();
            arnm_memory_block sub{};
            if (!readUtf8(env, payload.Get("iss"), where, "payload.iss", arena, JwtSigner::MAX_CLAIM_LENGTH, out.iss)
                || !readUtf8(env, payload.Get("aud"), where, "payload.aud", arena, JwtSigner::MAX_CLAIM_LENGTH, out.aud)
                || !readUtf8(env, payload.Get("sub"), where, "payload.sub", arena, JwtSigner::MAX_CLAIM_LENGTH, sub)) {
                if (!env.IsExceptionPending()) {
                    throwTypeError(env, where, "Expected payload.iss, payload.aud and payload.sub to be at most " + std::to_string(JwtSigner::MAX_CLAIM_LENGTH) + " bytes");
                }
                return false;
            }
            if (out.iss.size == 0 || out.aud.size == 0) {
                throwTypeError(env, where, "Expected payload.iss and payload.aud not to be empty");
                return false;
            }
            if (sub.size == jwt::DLT_CONNECTOR_SUBJECT_LENGTH && memcmp(sub.data, jwt::DLT_CONNECTOR_SUBJECT, sub.size) == 0) {
                out.subIsDltConnector = true;
            } else if (!Uuid::fromString(reinterpret_cast<const char*>(sub.data), sub.size, out.sub) || !out.sub.isV4()) {
                throwTypeError(env, where, "Expected payload.sub to be a uuid v4 or 'dlt-connector'");
                return false;
            }
            int64_t seconds = 0;
            if (!readSeconds(env, payload.Get("exp"), where, "payload.exp", true, seconds)) {
                return false;
            }
            out.exp = static_cast<uint64_t>(seconds);
            Napi::Value iat = payload.Get("iat");
            if (!iat.IsUndefined()) {
                if (!readSeconds(env, iat, where, "payload.iat", true, seconds)) {
                    return false;
                }
                out.hasIat = true;
                out.iat = static_cast<uint64_t>(seconds);
            }
            Napi::Value jti = payload.Get("jti");
            if (!jti.IsUndefined()) {
                out.hasJti = true;
                out.jtiIsNull = jti.IsNull();
                if (!out.jtiIsNull) {
                    arnm_memory_block jtiString{};
                    if (!readUtf8(env, jti, where, "payload.jti", arena, ARNM_UUID_STRING_LENGTH, jtiString)
                        || !Uuid::fromString(reinterpret_cast<const char*>(jtiString.data), jtiString.size, out.jti)
                        || !out.jti.isV4()) {
                        if (!env.IsExceptionPending()) {
                            throwTypeError(env, where, "Expected payload.jti to be a uuid v4, null or undefined");
                        }
                        return false;
                    }
                }
            }
            return true;
        }
    } // namespace

    Napi::Object JwtSigner::Init(Napi::Env env, Napi::Object exports)
    {
        Napi::Function func = DefineClass(env, "JwtSigner", {
            InstanceMethod("createJwtToken", &JwtSigner::CreateJwtToken),
        });
        // AuthContext checks the signer it is handed with it
        env.GetInstanceData<AddonData>()->jwtSigner = Napi::Persistent(func);
        exports.Set("JwtSigner", func);
        return exports;
    }

    JwtSigner::JwtSigner(const Napi::CallbackInfo& info)
        : Napi::ObjectWrap<JwtSigner>(info)
    {
        arnm_init_arena_borrow(&mArena, mScratch, SCRATCH_SIZE);
        Napi::Env env = info.Env();
        if (info.Length() != 2 || !info[0].IsString() || !info[1].IsString()) {
            throwTypeError(env, "JwtSigner", "Expected two arguments: secret (string), type (AuthSigningType: 'HS256' or 'HS512')");
            return;
        }
        // the names of jwt::Algorithm are the values of AuthSigningType, matched exactly
        constexpr size_t MAX_TYPE_LENGTH = 16;
        arnm_memory_block typeName{};
        std::optional<jwt::Algorithm> algorithm;
        if (readUtf8(env, info[1], "JwtSigner", "type", &mArena, MAX_TYPE_LENGTH, typeName)) {
            algorithm = magic_enum::enum_cast<jwt::Algorithm>(
                std::string_view(reinterpret_cast<const char*>(typeName.data), typeName.size)
            );
        }
        if (env.IsExceptionPending()) {
            arnm_reset(&mArena);
            return;
        }
        if (!algorithm) {
            const std::string shown = typeName.data
                ? "'" + std::string(reinterpret_cast<const char*>(typeName.data), typeName.size) + "'"
                : "longer than " + std::to_string(MAX_TYPE_LENGTH) + " bytes";
            arnm_reset(&mArena);
            Napi::Error::New(env, "[JwtSigner] AuthSigningType " + shown + " not implemented yet").ThrowAsJavaScriptException();
            return;
        }
        arnm_reset(&mArena);
        arnm_memory_block secret{};
        if (!readUtf8(env, info[0], "JwtSigner", "secret", &mArena, SCRATCH_SIZE - 8, secret)) {
            if (!env.IsExceptionPending()) {
                throwTypeError(env, "JwtSigner", "Expected secret to be shorter than the scratch memory");
            }
            arnm_reset(&mArena);
            return;
        }
        // an empty key signs tokens anyone can forge
        if (secret.size == 0) {
            throwTypeError(env, "JwtSigner", "Expected secret not to be empty");
            arnm_reset(&mArena);
            return;
        }
        mJwt.init(secret.data, secret.size, *algorithm);
        sodium_memzero(secret.data, secret.size);
        arnm_reset(&mArena);
    }

    JwtSigner::~JwtSigner()
    {
        sodium_memzero(mScratch, SCRATCH_SIZE);
    }

    JwtSigner* JwtSigner::FromValue(Napi::Env env, Napi::Value value)
    {
        if (!value.IsObject() || !value.As<Napi::Object>().InstanceOf(env.GetInstanceData<AddonData>()->jwtSigner.Value())) {
            return nullptr;
        }
        return Unwrap(value.As<Napi::Object>());
    }

    Napi::Value JwtSigner::create(Napi::Env env, const char* where, const jwt::Payload& payload)
    {
        const char* token = nullptr;
        uint32_t tokenLength = 0;
        arnm_result result = mJwt.create(payload, &mArena, &token, &tokenLength);
        if (result != ARNM_SUCCESS) {
            Napi::Error::New(env, std::string("[") + where + "] creating the token failed: " + arnm_result_to_string(result)).ThrowAsJavaScriptException();
            return Napi::Value();
        }
        return Napi::String::New(env, token, tokenLength);
    }

    Napi::Value JwtSigner::CreateJwtToken(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "JwtSigner.createJwtToken";
        Napi::Env env = info.Env();
        arnm_reset(&mArena);
        if (info.Length() != 1) {
            throwTypeError(env, where, "Expected one argument: payload ({ iss, sub, aud, exp, iat?, jti? })");
            return env.Null();
        }
        jwt::Payload payload;
        if (!readPayload(env, info[0], where, &mArena, payload)) {
            return env.Null();
        }
        Napi::Value token = create(env, where, payload);
        return token.IsEmpty() ? env.Null() : token;
    }

} // namespace gradido
