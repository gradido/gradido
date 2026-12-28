#pragma once

#include <napi.h>

#include "arnm/memory.h"
#include "arnm/memory_block.h"

#include <string>

struct grdd_timestamp;
Napi::Value GrddTimestampToDate(const Napi::CallbackInfo& info, const grdd_timestamp* timestamp);
// get int64 from bigint
bool getInt64FromObject(const Napi::CallbackInfo& info, Napi::Object obj, const char* name, int64_t& out, bool required = true);
// get int32 from number or bigint
bool getInt32FromObject(const Napi::CallbackInfo& info, Napi::Object obj, const char* name, int32_t& out, bool required = true);

// Checks that value is a Buffer (or Uint8Array) of exactly `size` bytes and on success points
// out at it, without copying. Otherwise throws a TypeError "[where] Expected name to be ..."
// and returns false. A missing argument, info[index] past the last one, is undefined and fails
// the check like any other non-buffer.
bool readBytes(Napi::Env env, Napi::Value value, const char* where, const char* name, size_t size, Napi::Buffer<uint8_t>& out);

// The Result / VoidResult shapes of index.d.ts: { success: true, value } or { success: true },
// { success: false, error } -- error either given, or built as an Error with that name and message
Napi::Object successResult(Napi::Env env, Napi::Value value);
Napi::Object successResult(Napi::Env env);
Napi::Object failureResult(Napi::Env env, Napi::Object error);
Napi::Object failureResult(Napi::Env env, const char* name, const std::string& message);

// TypeError "[where] message"
void throwTypeError(Napi::Env env, const char* where, const std::string& message);

// A JavaScript string as utf8 in arena memory, NUL terminated, without a copy on the C++ heap.
// False with a TypeError pending for a non-string and an Error for a full arena; false without
// an exception when it is longer than maxLength bytes, which the caller words.
bool readUtf8(Napi::Env env, Napi::Value value, const char* where, const char* name, arnm* arena, size_t maxLength, arnm_memory_block& out);

// An integer from 1 to UINT32_MAX, the range of an INT UNSIGNED id. Otherwise throws a TypeError
// and returns false.
bool readPositiveUint32(Napi::Env env, Napi::Value value, const char* where, const char* name, uint32_t& out);

// A time as Date.prototype.getTime() answers it. Otherwise throws a TypeError and returns false.
bool readMillis(Napi::Env env, Napi::Value value, const char* where, const char* name, int64_t& out);

// A whole number of seconds up to Number.MAX_SAFE_INTEGER, not negative (or, with positive,
// above zero). Otherwise throws a TypeError and returns false.
bool readSeconds(Napi::Env env, Napi::Value value, const char* where, const char* name, bool positive, int64_t& out);
