#pragma once

#include <napi.h>

namespace gradido::mysql {
#ifdef HAVE_TRILOGY
    constexpr bool AVAILABLE = true;
#else
    // Windows: Trilogy's socket layer is POSIX only, the caller takes its TypeScript path
    constexpr bool AVAILABLE = false;
#endif
    // mysqlServerVersion(options): string, see index.d.ts
    Napi::Value ServerVersion(const Napi::CallbackInfo& info);
}
