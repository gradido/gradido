// AI-GENERATED — not an architecture reference
#include "AuthContext.h"
#include "AddonData.h"
#include "napiUtils.h"

#include "arnm/converter.h"
#include "magic_enum/magic_enum.hpp"

#include <cstring>
#include <cmath>
#include <string>

namespace gradido {

    namespace {
        // what the subject is as string: 'dlt-connector' or the lowercase uuid
        Napi::String subjectString(Napi::Env env, const jwt::Payload& payload)
        {
            if (payload.subIsDltConnector) {
                return Napi::String::New(env, jwt::DLT_CONNECTOR_SUBJECT, jwt::DLT_CONNECTOR_SUBJECT_LENGTH);
            }
            char text[ARNM_UUID_STRING_LENGTH + 1];
            payload.sub.toString(text);
            return Napi::String::New(env, text, ARNM_UUID_STRING_LENGTH);
        }

        // A url into a buffer of the object. Characters JSON would have to escape are refused: a
        // url from the config has none, and without them the json of a token stays as long as
        // its strings, which is what the scratch memory of the signer is sized for.
        bool readUrl(Napi::Env env, Napi::Value value, const char* name, char* buffer, uint32_t& length)
        {
            if (!value.IsString()) {
                throwTypeError(env, "AuthContext", std::string("Expected options.") + name + " to be a string");
                return false;
            }
            size_t size = 0;
            napi_get_value_string_utf8(env, value, nullptr, 0, &size);
            if (size == 0 || size > AuthContext::MAX_URL_LENGTH) {
                throwTypeError(env, "AuthContext", std::string("Expected options.") + name + " to be between 1 and " + std::to_string(AuthContext::MAX_URL_LENGTH) + " bytes");
                return false;
            }
            napi_get_value_string_utf8(env, value, buffer, AuthContext::MAX_URL_LENGTH + 1, &size);
            for (size_t i = 0; i < size; ++i) {
                const unsigned char c = static_cast<unsigned char>(buffer[i]);
                if (c < 0x20 || c == '"' || c == '\\') {
                    throwTypeError(env, "AuthContext", std::string("Expected options.") + name + " without quotes, backslashes and control characters");
                    return false;
                }
            }
            length = static_cast<uint32_t>(size);
            return true;
        }
    } // namespace

    Napi::Object AuthContext::Init(Napi::Env env, Napi::Object exports)
    {
        Napi::Function func = DefineClass(env, "AuthContext", {
            InstanceAccessor("issuer", &AuthContext::GetIssuer, nullptr),
            InstanceAccessor("audience", &AuthContext::GetAudience, nullptr),
            InstanceAccessor("durationSeconds", &AuthContext::GetDurationSeconds, nullptr),
            InstanceAccessor("signer", &AuthContext::GetSigner, nullptr),
            InstanceMethod("createUserToken", &AuthContext::CreateUserToken),
            InstanceMethod("verifyUserToken", &AuthContext::VerifyUserToken),
            InstanceMethod("renewUserToken", &AuthContext::RenewUserToken),
        });
        env.GetInstanceData<AddonData>()->dateNow = Napi::Persistent(
            env.Global().Get("Date").As<Napi::Object>().Get("now").As<Napi::Function>()
        );
        exports.Set("AuthContext", func);
        exports.Set("JWT_LEEWAY_SECONDS", Napi::Number::New(env, static_cast<double>(jwt::JWT_LEEWAY_SECONDS)));
        return exports;
    }

    AuthContext::AuthContext(const Napi::CallbackInfo& info)
        : Napi::ObjectWrap<AuthContext>(info)
    {
        Napi::Env env = info.Env();
        if (info.Length() != 1 || !info[0].IsObject()) {
            throwTypeError(env, "AuthContext", "Expected one argument: options ({ issuer, audience, durationSeconds, signer })");
            return;
        }
        Napi::Object options = info[0].As<Napi::Object>();
        Napi::Value signer = options.Get("signer");
        mSigner = JwtSigner::FromValue(env, signer);
        if (!mSigner) {
            throwTypeError(env, "AuthContext", "Expected options.signer to be a JwtSigner");
            return;
        }
        if (!readUrl(env, options.Get("issuer"), "issuer", mIssuer, mIssuerLength)
            || !readUrl(env, options.Get("audience"), "audience", mAudience, mAudienceLength)
            || !readSeconds(env, options.Get("durationSeconds"), "AuthContext", "options.durationSeconds", true, mDurationSeconds)) {
            mSigner = nullptr;
            return;
        }
        // keeps the signer alive as long as this context
        mSignerObject = Napi::Persistent(signer.As<Napi::Object>());
    }

    Napi::Value AuthContext::GetIssuer(const Napi::CallbackInfo& info)
    {
        return Napi::String::New(info.Env(), mIssuer, mIssuerLength);
    }

    Napi::Value AuthContext::GetAudience(const Napi::CallbackInfo& info)
    {
        return Napi::String::New(info.Env(), mAudience, mAudienceLength);
    }

    Napi::Value AuthContext::GetDurationSeconds(const Napi::CallbackInfo& info)
    {
        return Napi::Number::New(info.Env(), static_cast<double>(mDurationSeconds));
    }

    Napi::Value AuthContext::GetSigner(const Napi::CallbackInfo&)
    {
        return mSignerObject.Value();
    }

    bool AuthContext::readNow(Napi::Env env, const char* where, int64_t& nowSeconds)
    {
        Napi::Value milliseconds = env.GetInstanceData<AddonData>()->dateNow.Call({});
        if (env.IsExceptionPending()) {
            return false;
        }
        double value = milliseconds.IsNumber() ? milliseconds.As<Napi::Number>().DoubleValue() : NAN;
        if (!std::isfinite(value) || value < 0) {
            Napi::Error::New(env, std::string("[") + where + "] Date.now() gave no time").ThrowAsJavaScriptException();
            return false;
        }
        nowSeconds = static_cast<int64_t>(std::floor(value / 1000.0));
        return true;
    }

    Napi::Value AuthContext::CreateUserToken(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "AuthContext.createUserToken";
        Napi::Env env = info.Env();
        if (info.Length() != 1) {
            throwTypeError(env, where, "Expected one argument: the subject, a gradido id (uuid v4) or 'dlt-connector'");
            return env.Null();
        }
        int64_t nowSeconds = 0;
        if (!readNow(env, where, nowSeconds)) {
            return env.Null();
        }
        arnm* arena = mSigner->arena();
        arnm_reset(arena);
        arnm_memory_block subject{};
        if (!readUtf8(env, info[0], where, "subject", arena, ARNM_UUID_STRING_LENGTH, subject)) {
            if (!env.IsExceptionPending()) {
                throwTypeError(env, where, "Expected the subject to be a uuid v4 or 'dlt-connector'");
            }
            return env.Null();
        }
        jwt::Payload payload{};
        if (subject.size == jwt::DLT_CONNECTOR_SUBJECT_LENGTH && memcmp(subject.data, jwt::DLT_CONNECTOR_SUBJECT, subject.size) == 0) {
            payload.subIsDltConnector = true;
        } else if (!Uuid::fromString(reinterpret_cast<const char*>(subject.data), subject.size, payload.sub) || !payload.sub.isV4()) {
            throwTypeError(env, where, "Expected the subject to be a uuid v4 or 'dlt-connector'");
            return env.Null();
        }
        payload.iss = issuer();
        payload.aud = audience();
        payload.hasIat = true;
        payload.iat = static_cast<uint64_t>(nowSeconds);
        payload.exp = static_cast<uint64_t>(nowSeconds + mDurationSeconds);
        Napi::Value token = mSigner->create(env, where, payload);
        return token.IsEmpty() ? env.Null() : token;
    }

    bool AuthContext::verify(const Napi::CallbackInfo& info, const char* where, int64_t nowSeconds, jwt::Payload& payload, Napi::Value& result)
    {
        Napi::Env env = info.Env();
        result = env.Null();
        arnm* arena = mSigner->arena();
        arnm_reset(arena);
        arnm_memory_block token{};
        if (!readUtf8(env, info[0], where, "token", arena, JwtSigner::MAX_TOKEN_LENGTH, token)) {
            if (!env.IsExceptionPending()) {
                result = failureResult(env, magic_enum::enum_name(jwt::VerifyError::INVALID_JWT_TOKEN).data(), "token longer than " + std::to_string(JwtSigner::MAX_TOKEN_LENGTH) + " bytes");
            }
            return false;
        }
        // room for the foreign issuer or audience message, which names four urls
        char message[4 * MAX_URL_LENGTH + 256];
        jwt::VerifyError error = mSigner->hmac().verify(
            reinterpret_cast<const char*>(token.data), token.size, issuer(), audience(),
            nowSeconds, jwt::JWT_LEEWAY_SECONDS, arena, payload, message, sizeof(message)
        );
        if (error != jwt::VerifyError::NONE) {
            // enum_name is null-terminated
            result = failureResult(env, magic_enum::enum_name(error).data(), message);
            return false;
        }
        return true;
    }

    Napi::Value AuthContext::VerifyUserToken(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "AuthContext.verifyUserToken";
        Napi::Env env = info.Env();
        if (info.Length() != 1) {
            throwTypeError(info.Env(), where, "Expected one argument: the token");
            return info.Env().Null();
        }
        int64_t nowSeconds = 0;
        if (!readNow(env, where, nowSeconds)) {
            return env.Null();
        }
        jwt::Payload payload;
        Napi::Value result;
        if (!verify(info, where, nowSeconds, payload, result)) {
            return result;
        }
        return successResult(info.Env(), subjectString(info.Env(), payload));
    }

    Napi::Value AuthContext::RenewUserToken(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "AuthContext.renewUserToken";
        Napi::Env env = info.Env();
        if (info.Length() != 1) {
            throwTypeError(env, where, "Expected one argument: the token");
            return env.Null();
        }
        int64_t nowSeconds = 0;
        if (!readNow(env, where, nowSeconds)) {
            return env.Null();
        }
        jwt::Payload payload;
        Napi::Value result;
        if (!verify(info, where, nowSeconds, payload, result)) {
            return result;
        }
        Napi::Object value = Napi::Object::New(env);
        value.Set("subject", subjectString(env, payload));

        // the same user, issued now; a jti names one token and is not carried over
        payload.iss = issuer();
        payload.aud = audience();
        payload.hasIat = true;
        payload.iat = static_cast<uint64_t>(nowSeconds);
        payload.exp = static_cast<uint64_t>(nowSeconds + mDurationSeconds);
        payload.hasJti = false;
        Napi::Value token = mSigner->create(env, where, payload);
        if (token.IsEmpty()) {
            return env.Null();
        }
        value.Set("token", token);
        return successResult(env, value);
    }

} // namespace gradido
