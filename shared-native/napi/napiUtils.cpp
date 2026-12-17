#include "napiUtils.h"
#include "gradido_blockchain_core/data/timestamp.h"

#include "arnm/result.h"

#include <napi.h>

#include <cmath>

Napi::Value GrddTimestampToDate(const Napi::CallbackInfo& info, const grdd_timestamp* timestamp)
{
    double seconds = static_cast<double>(timestamp->seconds);
    double nanos = static_cast<double>(timestamp->nanos);
    return Napi::Date::New(info.Env(), seconds * 1000.0 + nanos / 1000000.0);
}

bool getInt64FromObject(const Napi::CallbackInfo& info, Napi::Object obj, const char* name, int64_t& out, bool required/* = true */) {
    if (!obj.Has(name)) return !required;
    auto env = info.Env();
    auto val = obj.Get(name);
    if (!val.IsBigInt()) {
        Napi::TypeError::New(env, std::string(name) + " must be a bigint").ThrowAsJavaScriptException();
        return false;
    }
    bool lossless;
    out = val.As<Napi::BigInt>().Int64Value(&lossless);
    if (!lossless) {
        Napi::Error::New(env, std::string(name) + " is too large").ThrowAsJavaScriptException();
        return false;
    }
    return true;
};

bool getInt32FromObject(const Napi::CallbackInfo& info, Napi::Object obj, const char* name, int32_t& out, bool required/* = true */)
{
  if (!obj.Has(name)) return !required;
  auto env = info.Env();
  auto val = obj.Get(name);
  if (!val.IsNumber() && !val.IsBigInt()) {
      Napi::TypeError::New(env, std::string(name) + " must be a bigint or number").ThrowAsJavaScriptException();
      return false;
  }
  if (val.IsNumber()) {
    out = val.As<Napi::Number>();
  } else {
    bool lossless;
    int64_t value = val.As<Napi::BigInt>().Int64Value(&lossless);
    if (!lossless || value != static_cast<int64_t>(static_cast<int32_t>(value))) {
        Napi::Error::New(env, std::string(name) + " is too large").ThrowAsJavaScriptException();
        return false;
    }
    out = static_cast<int32_t>(value);
  }
  return true;
}

bool readBytes(Napi::Env env, Napi::Value value, const char* where, const char* name, size_t size, Napi::Buffer<uint8_t>& out)
{
    if (!value.IsBuffer()) {
        Napi::TypeError::New(env, std::string("[") + where + "] Expected " + name + " to be a Uint8Array").ThrowAsJavaScriptException();
        return false;
    }
    out = value.As<Napi::Buffer<uint8_t>>();
    if (out.Length() != size) {
        Napi::TypeError::New(
            env,
            std::string("[") + where + "] Expected " + name + " to be " + std::to_string(size)
            + " bytes, got " + std::to_string(out.Length())
        ).ThrowAsJavaScriptException();
        return false;
    }
    return true;
}

bool readPositiveUint32(Napi::Env env, Napi::Value value, const char* where, const char* name, uint32_t& out)
{
    const double number = value.IsNumber() ? value.As<Napi::Number>().DoubleValue() : 0;
    if (!(number >= 1 && number <= UINT32_MAX) || number != static_cast<uint32_t>(number)) {
        throwTypeError(env, where, std::string("Expected ") + name + " to be a positive integer");
        return false;
    }
    out = static_cast<uint32_t>(number);
    return true;
}

bool readMillis(Napi::Env env, Napi::Value value, const char* where, const char* name, int64_t& out)
{
    if (!value.IsNumber()) {
        throwTypeError(env, where, std::string("Expected ") + name + " to be a number");
        return false;
    }
    out = value.As<Napi::Number>().Int64Value();
    return true;
}

Napi::Object successResult(Napi::Env env, Napi::Value value)
{
    Napi::Object result = successResult(env);
    result.Set("value", value);
    return result;
}

Napi::Object successResult(Napi::Env env)
{
    Napi::Object result = Napi::Object::New(env);
    result.Set("success", Napi::Boolean::New(env, true));
    return result;
}

Napi::Object failureResult(Napi::Env env, Napi::Object error)
{
    Napi::Object result = Napi::Object::New(env);
    result.Set("success", Napi::Boolean::New(env, false));
    result.Set("error", error);
    return result;
}

Napi::Object failureResult(Napi::Env env, const char* name, const std::string& message)
{
    Napi::Object error = Napi::Error::New(env, message).Value();
    error.Set("name", Napi::String::New(env, name));
    return failureResult(env, error);
}

void throwTypeError(Napi::Env env, const char* where, const std::string& message)
{
    Napi::TypeError::New(env, std::string("[") + where + "] " + message).ThrowAsJavaScriptException();
}

bool readUtf8(Napi::Env env, Napi::Value value, const char* where, const char* name, arnm* arena, size_t maxLength, arnm_memory_block& out)
{
    if (!value.IsString()) {
        throwTypeError(env, where, std::string("Expected ") + name + " to be a string");
        return false;
    }
    size_t length = 0;
    napi_get_value_string_utf8(env, value, nullptr, 0, &length);
    if (length > maxLength) {
        return false;
    }
    uint8_t* buffer = nullptr;
    if (arnm_alloc(&buffer, static_cast<uint32_t>(length + 1), arena) != ARNM_SUCCESS) {
        Napi::Error::New(env, std::string("[") + where + "] out of scratch memory for " + name).ThrowAsJavaScriptException();
        return false;
    }
    napi_get_value_string_utf8(env, value, reinterpret_cast<char*>(buffer), length + 1, &length);
    out.data = buffer;
    out.size = static_cast<uint32_t>(length);
    return true;
}

bool readSeconds(Napi::Env env, Napi::Value value, const char* where, const char* name, bool positive, int64_t& out)
{
    constexpr double MAX_SAFE_INTEGER = 9007199254740991.0;
    double number = value.IsNumber() ? value.As<Napi::Number>().DoubleValue() : NAN;
    if (!std::isfinite(number) || number != std::floor(number) || number > MAX_SAFE_INTEGER
        || number < 0 || (positive && number == 0)) {
        throwTypeError(env, where, std::string("Expected ") + name + (positive ? " to be a positive integer" : " to be a non-negative integer"));
        return false;
    }
    out = static_cast<int64_t>(number);
    return true;
}
