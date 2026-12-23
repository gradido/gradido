// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include <napi.h>

namespace gradido {

    /** src/transaction/TransactionQueries over a NativeDatabase, for database's NativeTransactionRepository. */
    class NativeTransactionQueries : public Napi::ObjectWrap<NativeTransactionQueries> {
    public:
        static Napi::Object Init(Napi::Env env, Napi::Object exports);
        NativeTransactionQueries(const Napi::CallbackInfo& info);

    private:
        Napi::Value TransactionsForViewDesc(const Napi::CallbackInfo& info);
        Napi::Value TransactionsForViewDescFiltered(const Napi::CallbackInfo& info);

        Napi::ObjectReference mDatabase;
    };

} // namespace gradido

#endif // HAVE_TRILOGY
