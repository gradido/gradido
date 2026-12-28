// AI-GENERATED — not an architecture reference
#include "transaction/TransactionQueries.h"

#ifdef HAVE_TRILOGY

#include "arnm/arena.h"

#include <new>
#include <string>

namespace gradido::transaction {

    namespace {
        using db::Error;

        // TransactionRepository.selectTransactionViews, with its rules (it says why); 2 and 3 are
        // TransactionTypeId.SEND and RECEIVE
        const std::string SELECT_VIEWS =
            "SELECT t.id, t.type_id, t.amount_gdd4, t.balance_gdd4, t.balance_date, previous.balance_gdd4,"
            " t.decay_gdd4, t.decay_start, TIMESTAMPDIFF(SECOND, t.decay_start, t.balance_date), t.memo,"
            " u.community_uuid, u.gradido_id, u.alias,"
            " CASE WHEN u.`foreign` THEN fa.avatar_updated_at"
            "  WHEN u.avatar_visible_to_members AND u.deleted_at IS NULL THEN ua.updated_at END,"
            " u.first_name, u.last_name,"
            " t.transaction_link_id,"
            " t.thank_you_card_id IS NOT NULL, c.label, g.id, g.motif, g.line, p.id, p.motif,"
            " COALESCE(received_reaction.emoji, sent_reaction.emoji),"
            " t.type_id = 3 AND u.`foreign` IS FALSE, u.`foreign`"
            " FROM (SELECT id FROM transactions WHERE ";
        const std::string JOINS =
            " ORDER BY balance_date DESC, id DESC LIMIT ? OFFSET ?) page"
            " JOIN transactions t ON t.id = page.id"
            " LEFT JOIN transactions previous ON t.previous = previous.id"
            " LEFT JOIN users u ON t.linked_user_id = u.id AND t.type_id IN (2, 3)"
            " LEFT JOIN foreign_member_avatar_dates fa ON u.`foreign` = 1"
            "  AND u.community_uuid = fa.community_uuid AND u.gradido_id = fa.gradido_id"
            " LEFT JOIN user_avatars ua ON u.`foreign` = 0 AND ua.user_id = t.linked_user_id"
            " LEFT JOIN thank_you_cards c ON t.type_id = 2 AND c.id = t.thank_you_card_id"
            " LEFT JOIN transaction_links l ON t.transaction_link_id = l.id AND l.userId = CASE"
            "  WHEN t.type_id = 2 THEN t.user_id WHEN t.type_id = 3 AND u.`foreign` IS FALSE THEN t.linked_user_id END"
            " LEFT JOIN thank_you_greetings g ON l.code = g.transaction_link_code"
            " LEFT JOIN transaction_pictures p ON t.type_id IN (2, 3) AND t.transaction_link_id IS NULL"
            "  AND t.transaction_picture_id = p.id"
            " LEFT JOIN transactions linked ON t.linked_transaction_id = linked.id"
            " LEFT JOIN transaction_reactions received_reaction ON u.`foreign` IS FALSE AND t.type_id = 3"
            "  AND received_reaction.transaction_id = t.id"
            " LEFT JOIN transaction_reactions sent_reaction ON u.`foreign` IS FALSE AND t.type_id = 2"
            "  AND linked.linked_transaction_id = t.id AND sent_reaction.transaction_id = linked.id"
            " ORDER BY t.balance_date DESC, t.id DESC";
        const std::string LIST_SQL = SELECT_VIEWS + "user_id = ?" + JOINS;
        const std::string LIST_FILTERED_SQL = SELECT_VIEWS
            + "user_id = ? AND type_id IN (2, 3) AND linked_user_gradido_id = ? AND linked_user_community_uuid = ?" + JOINS;
        const db::Statement LIST(LIST_SQL.c_str());
        const db::Statement LIST_FILTERED(LIST_FILTERED_SQL.c_str());
        constexpr size_t COLUMN_COUNT = 27;
        static_assert(COLUMN_COUNT <= db::MAX_COLUMNS, "raise db::MAX_COLUMNS");

        // elements per bucket of the page's rows, 2^4
        constexpr uint8_t BUCKET_LOG2 = 4;

        grdd_unit amountOf(const trilogy_binary_value_t& value, const char* column, uint32_t id)
        {
            int64_t amount = 0;
            if (value.is_null || !db::integerOf(value, amount)) {
                throw Error(std::string("transactions: unexpected ") + column + " on " + std::to_string(id));
            }
            return amount;
        }

        void readSeconds(const trilogy_binary_value_t& value, std::optional<int64_t>& out)
        {
            int64_t seconds = 0;
            if (value.is_null) {
                out.reset();
            } else if (db::integerOf(value, seconds)) {
                out = seconds;
            } else {
                throw Error("transactions: unexpected decay duration");
            }
        }

        void readView(const trilogy_binary_value_t* v, TransactionView& view, arnm* arena)
        {
            db::read(v[0], view.id);
            db::read(v[1], view.typeId);
            view.amount = amountOf(v[2], "amount", view.id);
            view.balance = amountOf(v[3], "balance", view.id);
            db::readMillis(v[4], view.balanceDate);
            if (v[5].is_null) {
                view.previousBalance.reset();
            } else {
                view.previousBalance = amountOf(v[5], "previous balance", view.id);
            }
            view.decay = amountOf(v[6], "decay", view.id);
            db::readMillis(v[7], view.decayStart);
            readSeconds(v[8], view.decayDuration);
            db::read(v[9], view.memo, arena);
            view.hasLinkedUser = !v[10].is_null;
            if (view.hasLinkedUser) {
                db::read(v[10], view.communityUuid);
                db::read(v[11], view.gradidoId);
                db::read(v[12], view.alias, arena);
                db::read(v[26], view.foreign);
            }
            db::readMillis(v[13], view.avatarUpdatedAt);
            db::read(v[14], view.firstName, arena);
            db::read(v[15], view.lastName, arena);
            db::read(v[16], view.linkId);
            db::read(v[17], view.viaThankYouCard);
            db::read(v[18], view.thankYouCardLabel, arena);
            view.hasGreeting = !v[19].is_null;
            db::read(v[20], view.greetingMotif, arena);
            db::read(v[21], view.greetingLine, arena);
            view.hasPicture = !v[22].is_null;
            db::read(v[23], view.pictureMotif, arena);
            db::read(v[24], view.reaction, arena);
            db::read(v[25], view.canReact);
        }
    }

    void TransactionPage::reserve(uint32_t limit)
    {
        const uint32_t buckets = (limit + (1u << BUCKET_LOG2) - 1) >> BUCKET_LOG2;
        // the buckets and the index array pointing to them, each block rounded up to 8
        const uint64_t bytes = uint64_t(buckets) * ARNM_ALIGN8((sizeof(TransactionView) << BUCKET_LOG2))
            + sizeof(void*) * ((buckets + ARNM_BVEC_DEFAULT_INDEX_GROW_STEP_SIZE - 1) / ARNM_BVEC_DEFAULT_INDEX_GROW_STEP_SIZE * ARNM_BVEC_DEFAULT_INDEX_GROW_STEP_SIZE);
        if (bytes > ARNM_MAX_ALLOC_SIZE) {
            throw Error("transactions: page too large");
        }
        arnm* arena = mViewArena.take(static_cast<uint32_t>(bytes));
        if (arnm_bvec_init(&mViews, BUCKET_LOG2, 0, sizeof(TransactionView), arena) != ARNM_SUCCESS
            || arnm_bvec_reserve(&mViews, limit) != ARNM_SUCCESS) {
            throw Error("transactions: no room for the page");
        }
    }

    TransactionView& TransactionPage::add()
    {
        void* slot = nullptr;
        if (arnm_bvec_emplace(&mViews, &slot) != ARNM_SUCCESS) {
            throw Error("transactions: more rows than the page holds");
        }
        return *new (slot) TransactionView();
    }

    arnm* TransactionPage::textArena(uint32_t bytes)
    {
        // a row without text needs no arena
        if (bytes == 0 || (mTextArena && arnm_arena_remaining(mTextArena) >= bytes)) {
            return mTextArena;
        }
        if (mTextArenaCount == TEXT_ARENAS) {
            throw Error("transactions: the text of the page outgrew its arenas");
        }
        mTextArena = mTextArenas[mTextArenaCount++].take(bytes > TEXT_ARENA_BYTES ? bytes : TEXT_ARENA_BYTES);
        return mTextArena;
    }

    void transactionsForViewDesc(db::Connection& connection, uint32_t userId, uint32_t limit, uint32_t offset,
        const Counterparty* counterparty, TransactionPage& out)
    {
        trilogy_binary_value_t binds[5];
        size_t bound = 0;
        db::bindInteger(binds[bound++], userId);
        if (counterparty) {
            db::bindBytes(binds[bound++], counterparty->gradidoId.data(), ARNM_UUID_BINARY_SIZE);
            db::bindBytes(binds[bound++], counterparty->communityUuid.data(), ARNM_UUID_BINARY_SIZE);
        }
        db::bindInteger(binds[bound++], limit);
        db::bindInteger(binds[bound++], offset);
        out.reserve(limit);
        connection.execute(counterparty ? LIST_FILTERED : LIST, binds);
        db::Row row;
        while (connection.next(row)) {
            readView(row, out.add(), out.textArena(db::textBytes(row, COLUMN_COUNT)));
        }
    }

} // namespace gradido::transaction

#endif // HAVE_TRILOGY
