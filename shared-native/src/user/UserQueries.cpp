// AI-GENERATED — not an architecture reference
#include "user/UserQueries.h"

#ifdef HAVE_TRILOGY

namespace gradido::user {

    namespace {
        using db::Error;

        // dbFindUserRoleByGradidoId
        const db::Statement USER_ROLE(
            "SELECT u.id, r.role, r.support_duty FROM users u"
            " LEFT JOIN user_roles r ON r.user_id = u.id"
            " WHERE u.gradido_id = ? AND u.`foreign` = 0 AND u.deleted_at IS NULL LIMIT 1");
        // dbFindLastTransactionBalance
        const db::Statement LAST_BALANCE(
            "SELECT id, balance_gdd4, balance_date FROM transactions"
            " WHERE user_id = ? ORDER BY balance_date DESC, id DESC LIMIT 1");
        // transactionLinksPendingFromUserOrderByIdASCDrizzle, all at once: the rows are summed
        // while they arrive, so there is nothing to page for
        const db::Statement PENDING_LINKS(
            "SELECT id, amount_gdd4, hold_available_amount_gdd4, createdAt FROM transaction_links"
            " WHERE userId = ? AND redeemedBy IS NULL AND deletedAt IS NULL"
            " AND validUntil > ? AND createdAt <= ?");

        /**
         * GradidoUnit.effectiveDecayDuration: whole seconds from @p fromMs to @p toMs, counted in
         * milliseconds first and floored after, and nothing before the decay start.
         */
        grdd_duration_seconds decaySeconds(int64_t fromMs, int64_t toMs, const char* what, int64_t id)
        {
            if (toMs < fromMs) {
                throw Error(std::string(what) + " " + std::to_string(id) + " lies after now");
            }
            const int64_t startMs = static_cast<int64_t>(grdd_unit_decay_start_time()) * 1000;
            return startMs > toMs ? 0 : (toMs - (startMs < fromMs ? fromMs : startMs)) / 1000;
        }

        grdd_unit decayed(grdd_unit value, grdd_duration_seconds seconds, const char* what, int64_t id)
        {
            const grdd_unit result = seconds == 0 ? value : grdd_unit_calculate_decay(value, seconds);
            if (result == INT64_MAX) {
                throw Error(std::string("decay overflow on ") + what + " " + std::to_string(id));
            }
            return result;
        }
    }

    grdd_unit currentBalance(db::Connection& connection, uint32_t userId, int64_t nowMs)
    {
        trilogy_binary_value_t binds[3];
        db::Row row;
        db::bindInteger(binds[0], userId);
        connection.execute(LAST_BALANCE, binds);
        if (!connection.next(row)) {
            return 0;
        }
        int64_t lastId = 0, total = 0;
        db::integerOf(row[0], lastId);
        // TODO: remove after make balance column not null in db
        if (row[1].is_null || !db::integerOf(row[1], total)) {
            throw Error("transaction " + std::to_string(lastId) + " has no balance");
        }
        total = decayed(total, decaySeconds(db::toMillis(row[2]), nowMs, "transaction", lastId), "transaction", lastId);
        connection.finish();

        db::bindMillis(binds[1], nowMs);
        binds[2] = binds[1];
        connection.execute(PENDING_LINKS, binds);
        grdd_unit held = 0;
        while (connection.next(row)) {
            int64_t linkId = 0, hold = 0;
            db::integerOf(row[0], linkId);
            if (row[1].is_null || row[2].is_null || !db::integerOf(row[2], hold)) {
                throw Error("NULL amount and/or holdAvailableAmount on transaction_links: " + std::to_string(linkId));
            }
            held += decayed(hold, decaySeconds(db::toMillis(row[3]), nowMs, "transaction link", linkId), "transaction link", linkId);
        }

        grdd_unit rounded = 0;
        if (!grdd_unit_round_to_precision(&rounded, total - held, 2)) {
            throw Error("rounding the balance failed");
        }
        return rounded;
    }

    MemberRole roleByGradidoId(db::Connection& connection, const std::string& gradidoId)
    {
        MemberRole member;
        trilogy_binary_value_t bind;
        db::bindString(bind, gradidoId.data(), gradidoId.size());
        connection.execute(USER_ROLE, &bind);
        db::Row row;
        if (!connection.next(row)) {
            return member;
        }
        int64_t id = 0, supportDuty = 0;
        if (!db::integerOf(row[0], id) || id <= 0 || id > UINT32_MAX) {
            throw Error("users: unexpected id");
        }
        member.found = true;
        member.id = static_cast<uint32_t>(id);
        member.hasRole = !row[1].is_null;
        if (member.hasRole) {
            member.role.assign(static_cast<const char*>(row[1].as.str.data), row[1].as.str.len);
        }
        member.supportDuty = !row[2].is_null && db::integerOf(row[2], supportDuty) && supportDuty != 0;
        connection.finish();
        return member;
    }

} // namespace gradido::user

#endif // HAVE_TRILOGY
