// AI-GENERATED — not an architecture reference
#include "user/UserQueries.h"

#include <algorithm>

#ifdef HAVE_TRILOGY

namespace gradido::user {

    namespace {
        using db::Error;

        // dbFindUserRoleByGradidoId
        const db::Statement USER_ROLE(
            "SELECT u.id, r.role, r.support_duty FROM users u"
            " LEFT JOIN user_roles r ON r.user_id = u.id"
            " WHERE u.gradido_id = ? AND u.`foreign` = 0 AND u.deleted_at IS NULL LIMIT 1");
        // dbSelectLastBalanceAndOpenLinkHolds: one statement, so booking and links see the same
        // committed state; the booking (kind 0) first
        const db::Statement LAST_BALANCE_AND_OPEN_LINK_HOLDS(
            "(SELECT 0 AS kind, id, balance_gdd4, amount_gdd4, balance_date FROM transactions"
            " WHERE user_id = ? ORDER BY balance_date DESC, id DESC LIMIT 1)"
            " UNION ALL"
            " (SELECT 1, id, hold_available_amount_gdd4, amount_gdd4, createdAt FROM transaction_links"
            " WHERE userId = ? AND redeemedAt IS NULL AND deletedAt IS NULL AND validUntil > ? AND createdAt <= ?)"
            " ORDER BY kind");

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

    Balance currentBalance(db::Connection& connection, uint32_t userId, int64_t nowMs)
    {
        trilogy_binary_value_t binds[4];
        db::bindInteger(binds[0], userId);
        binds[1] = binds[0];
        db::bindMillis(binds[2], nowMs);
        binds[3] = binds[2];
        connection.execute(LAST_BALANCE_AND_OPEN_LINK_HOLDS, binds);
        db::Row row;
        int64_t kind = 0, lastId = 0, total = 0;
        Balance answer;
        if (!connection.next(row)) {
            return answer;
        }
        // no booking: 0, whatever links there are
        if (!db::integerOf(row[0], kind) || kind != 0) {
            connection.finish();
            return answer;
        }
        db::integerOf(row[1], lastId);
        // TODO: remove after make balance column not null in db
        if (row[2].is_null || !db::integerOf(row[2], total)) {
            throw Error("transaction " + std::to_string(lastId) + " has no balance");
        }
        // a booking written after nowMs was taken (by a request at the same moment) is the newest
        // state: counted undecayed, not decayed backwards
        const int64_t bookedMs = db::toMillis(row[4]);
        const int64_t endMs = std::max(nowMs, bookedMs);
        total = decayed(total, decaySeconds(bookedMs, endMs, "transaction", lastId), "transaction", lastId);
        while (connection.next(row)) {
            int64_t linkId = 0, hold = 0;
            db::integerOf(row[1], linkId);
            if (row[3].is_null || row[2].is_null || !db::integerOf(row[2], hold)) {
                throw Error("NULL amount and/or holdAvailableAmount on transaction_links: " + std::to_string(linkId));
            }
            total -= decayed(hold, decaySeconds(db::toMillis(row[4]), endMs, "transaction link", linkId), "transaction link", linkId);
            ++answer.linkCount;
        }

        if (!grdd_unit_round_to_precision(&answer.balance, total, 2)) {
            throw Error("rounding the balance failed");
        }
        return answer;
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
