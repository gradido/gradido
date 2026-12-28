// AI-GENERATED — not an architecture reference
#include "NativeTransactionQueries.h"

#ifdef HAVE_TRILOGY

#include "NativeDatabase.h"
#include "napiUtils.h"
#include "transaction/TransactionQueries.h"

#include <cstring>

namespace gradido {

    namespace {
        using transaction::TransactionView;

        Napi::Value text(Napi::Env env, const arnm_memory_block& block)
        {
            return Napi::String::New(env, block.size ? reinterpret_cast<const char*>(block.data) : "", block.size);
        }

        Napi::Value text(Napi::Env env, const std::optional<arnm_memory_block>& block)
        {
            return block ? text(env, *block) : env.Null();
        }

        Napi::Value date(Napi::Env env, const std::optional<int64_t>& ms)
        {
            return ms ? Napi::Value(Napi::Date::New(env, static_cast<double>(*ms))) : env.Null();
        }

        // the 16 bytes; the repository in database wraps them in its Uuid
        Napi::Value uuid(Napi::Env env, const Uuid& value)
        {
            return Napi::Buffer<uint8_t>::Copy(env, value.data(), ARNM_UUID_BINARY_SIZE);
        }

        // keyed as TransactionRepository's select, the amounts as GradidoUnit's bigint
        Napi::Object toJs(Napi::Env env, const TransactionView& view)
        {
            Napi::Object o = Napi::Object::New(env);
            o.Set("id", Napi::Number::New(env, view.id));
            o.Set("typeId", Napi::Number::New(env, view.typeId));
            o.Set("amount", Napi::BigInt::New(env, view.amount));
            o.Set("balance", Napi::BigInt::New(env, view.balance));
            o.Set("balanceDate", Napi::Date::New(env, static_cast<double>(view.balanceDate)));
            o.Set("previousBalance", view.previousBalance ? Napi::Value(Napi::BigInt::New(env, *view.previousBalance)) : env.Null());
            Napi::Object decay = Napi::Object::New(env);
            decay.Set("decay", Napi::BigInt::New(env, view.decay));
            decay.Set("start", date(env, view.decayStart));
            decay.Set("end", Napi::Date::New(env, static_cast<double>(view.balanceDate)));
            decay.Set("duration", view.decayDuration ? Napi::Value(Napi::Number::New(env, static_cast<double>(*view.decayDuration))) : env.Null());
            o.Set("decay", decay);
            o.Set("memo", text(env, view.memo));
            if (view.hasLinkedUser) {
                Napi::Object user = Napi::Object::New(env);
                user.Set("communityUuid", uuid(env, view.communityUuid));
                user.Set("gradidoID", uuid(env, view.gradidoId));
                user.Set("alias", text(env, view.alias));
                user.Set("foreign", Napi::Boolean::New(env, view.foreign));
                user.Set("avatarUpdatedAt", date(env, view.avatarUpdatedAt));
                user.Set("firstName", text(env, view.firstName));
                user.Set("lastName", text(env, view.lastName));
                o.Set("linkedUser", user);
            } else {
                o.Set("linkedUser", env.Null());
            }
            o.Set("linkId", view.linkId ? Napi::Value(Napi::Number::New(env, *view.linkId)) : env.Null());
            o.Set("viaThankYouCard", Napi::Boolean::New(env, view.viaThankYouCard));
            o.Set("thankYouCardLabel", text(env, view.thankYouCardLabel));
            if (view.hasGreeting) {
                Napi::Object greeting = Napi::Object::New(env);
                greeting.Set("motif", text(env, view.greetingMotif));
                greeting.Set("line", text(env, view.greetingLine));
                greeting.Set("hasPicture", Napi::Boolean::New(env, !view.greetingMotif));
                o.Set("greeting", greeting);
            } else {
                o.Set("greeting", env.Null());
            }
            if (view.hasPicture) {
                Napi::Object picture = Napi::Object::New(env);
                picture.Set("motif", text(env, view.pictureMotif));
                picture.Set("hasPicture", Napi::Boolean::New(env, !view.pictureMotif));
                o.Set("picture", picture);
            } else {
                o.Set("picture", env.Null());
            }
            o.Set("reaction", text(env, view.reaction));
            o.Set("canReact", Napi::Boolean::New(env, view.canReact));
            return o;
        }

        class TransactionsForViewDescRead : public DatabaseRead {
        public:
            TransactionsForViewDescRead(Napi::Env env, NativeDatabase& database, const char* where, uint32_t userId,
                uint32_t limit, uint32_t offset, const transaction::Counterparty* counterparty)
                : DatabaseRead(env, database, where), mUserId(userId), mLimit(limit), mOffset(offset),
                  mFiltered(counterparty != nullptr)
            {
                if (counterparty) {
                    mCounterparty = *counterparty;
                }
            }

        private:
            void read(db::Connection& connection) override
            {
                transaction::transactionsForViewDesc(connection, mUserId, mLimit, mOffset, mFiltered ? &mCounterparty : nullptr, mPage);
            }

            Napi::Value answer(Napi::Env env) override
            {
                Napi::Array rows = Napi::Array::New(env, mPage.size());
                for (uint32_t i = 0; i < mPage.size(); ++i) {
                    rows.Set(i, toJs(env, mPage[i]));
                }
                return rows;
            }

            uint32_t mUserId;
            uint32_t mLimit;
            uint32_t mOffset;
            bool mFiltered;
            transaction::Counterparty mCounterparty;
            transaction::TransactionPage mPage;
        };
        // the 4 KiB grade of the read arenas (NativeDatabase.cpp), the largest
        static_assert(sizeof(TransactionsForViewDescRead) + DatabaseRead::ARENA_HEADER <= 4096,
            "TransactionsForViewDescRead outgrew the 4 KiB arena grade");

        // userId, limit and offset as both lists take them; false with a TypeError pending
        bool readPage(Napi::Env env, const Napi::CallbackInfo& info, const char* where, uint32_t& userId, uint32_t& limit, uint32_t& offset)
        {
            if (!readPositiveUint32(env, info[0], where, "userId", userId) || !readPositiveUint32(env, info[1], where, "limit", limit)) {
                return false;
            }
            const double value = info[2].IsNumber() ? info[2].As<Napi::Number>().DoubleValue() : -1;
            if (!(value >= 0 && value <= UINT32_MAX) || value != static_cast<uint32_t>(value)) {
                throwTypeError(env, where, "Expected offset to be an integer from 0 to 4294967295");
                return false;
            }
            offset = static_cast<uint32_t>(value);
            return true;
        }

        bool readUuid(Napi::Env env, Napi::Value value, const char* where, const char* name, Uuid& out)
        {
            Napi::Buffer<uint8_t> bytes;
            if (!readBytes(env, value, where, name, ARNM_UUID_BINARY_SIZE, bytes)) {
                return false;
            }
            std::memcpy(out.data(), bytes.Data(), ARNM_UUID_BINARY_SIZE);
            return true;
        }
    }

    Napi::Object NativeTransactionQueries::Init(Napi::Env env, Napi::Object exports)
    {
        exports.Set("NativeTransactionQueries", DefineClass(env, "NativeTransactionQueries", {
            InstanceMethod("transactionsForViewDesc", &NativeTransactionQueries::TransactionsForViewDesc),
            InstanceMethod("transactionsForViewDescFiltered", &NativeTransactionQueries::TransactionsForViewDescFiltered),
        }));
        return exports;
    }

    NativeTransactionQueries::NativeTransactionQueries(const Napi::CallbackInfo& info)
        : Napi::ObjectWrap<NativeTransactionQueries>(info)
    {
        if (NativeDatabase::From(info.Env(), info[0], "NativeTransactionQueries")) {
            mDatabase = Napi::Persistent(info[0].As<Napi::Object>());
        }
    }

    Napi::Value NativeTransactionQueries::TransactionsForViewDesc(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "NativeTransactionQueries.transactionsForViewDesc";
        Napi::Env env = info.Env();
        uint32_t userId = 0, limit = 0, offset = 0;
        if (!readPage(env, info, where, userId, limit, offset)) {
            return env.Undefined();
        }
        return (new TransactionsForViewDescRead(env, *NativeDatabase::Unwrap(mDatabase.Value()), where, userId, limit, offset, nullptr))
            ->start();
    }

    Napi::Value NativeTransactionQueries::TransactionsForViewDescFiltered(const Napi::CallbackInfo& info)
    {
        constexpr const char* where = "NativeTransactionQueries.transactionsForViewDescFiltered";
        Napi::Env env = info.Env();
        uint32_t userId = 0, limit = 0, offset = 0;
        transaction::Counterparty counterparty;
        if (!readPage(env, info, where, userId, limit, offset)
            || !readUuid(env, info[3], where, "counterpartyGradidoId", counterparty.gradidoId)
            || !readUuid(env, info[4], where, "counterpartyCommunityUuid", counterparty.communityUuid)) {
            return env.Undefined();
        }
        return (new TransactionsForViewDescRead(env, *NativeDatabase::Unwrap(mDatabase.Value()), where, userId, limit, offset, &counterparty))
            ->start();
    }

} // namespace gradido

#endif // HAVE_TRILOGY
