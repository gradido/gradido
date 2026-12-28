#include "user/UserQueries.h"

#ifdef HAVE_TRILOGY


namespace gradido::user {


    namespace {
        using db::Error;

        // dbFindAuthUserByGradidoId
        const db::Statement AUTH_USER(
            "SELECT u.id, r.role, r.support_duty, u.creation_allowed, c.email_checked, u.created_at FROM users u"
            " JOIN user_contacts c ON c.id = u.email_id"
            " LEFT JOIN user_roles r ON r.user_id = u.id"
            " WHERE u.gradido_id = ? AND u.`foreign` = 0 AND u.deleted_at IS NULL LIMIT 1");
        // dbCountUsers
        const db::Statement COUNT_USERS("SELECT COUNT(*) FROM users WHERE `foreign` = 0 AND (? OR deleted_at IS NULL)");
        // dbSelectLastBalanceAndOpenLinkHolds: one statement, so booking and links see the same
        // committed state; the booking (kind 0) first. Every ? after the first user id is the time.
        const db::Statement LAST_BALANCE_AND_OPEN_LINK_HOLDS(
            "(SELECT 0 AS kind, id, balance_gdd4, amount_gdd4, balance_date FROM transactions"
            " WHERE user_id = ? AND balance_date <= ? ORDER BY balance_date DESC, id DESC LIMIT 1)"
            " UNION ALL"
            " (SELECT 1, id, hold_available_amount_gdd4, amount_gdd4, createdAt FROM transaction_links"
            " WHERE userId = ? AND (redeemedAt IS NULL OR redeemedAt > ?) AND (deletedAt IS NULL OR deletedAt > ?)"
            " AND validUntil > ? AND createdAt <= ?)"
            " ORDER BY kind");

        // dbFindFullUserByGradidoId. The model classes are in other files: their COLUMNS are constant
        // initialized, so they are there before this is built
        const std::string FULL_USER_SQL = std::string("SELECT ") + User::COLUMNS + ", " + UserContact::COLUMNS
            + ", " + UserRole::COLUMNS
            + " FROM users u"
              " JOIN user_contacts c ON c.id = u.email_id"
              " LEFT JOIN user_roles r ON r.user_id = u.id"
              " WHERE u.gradido_id = ? AND u.`foreign` = 0 AND u.deleted_at IS NULL AND c.deleted_at IS NULL"
              " LIMIT 1";
        const db::Statement FULL_USER(FULL_USER_SQL.c_str());
        static_assert(User::COLUMN_COUNT + UserContact::COLUMN_COUNT + UserRole::COLUMN_COUNT <= db::MAX_COLUMNS,
            "raise db::MAX_COLUMNS");

        /**
         * GradidoUnit.effectiveDecayDuration: whole seconds from @p fromMs to @p toMs, counted in
         * milliseconds first and floored after, and nothing before the decay start.
         */
        grdd_duration_seconds decaySeconds(int64_t fromMs, int64_t toMs, const char* what, int64_t id)
        {
            if (toMs < fromMs) {
                throw Error(std::string(what) + " " + std::to_string(id) + " lies after the time asked for");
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

    Balance balanceAt(db::Connection& connection, uint32_t userId, int64_t timeMs)
    {
        trilogy_binary_value_t user, time;
        db::bindInteger(user, userId);
        db::bindMillis(time, timeMs);
        trilogy_binary_value_t binds[7] = { user, time, user, time, time, time, time };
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
        answer.lastTransaction = true;
        db::integerOf(row[1], lastId);
        // TODO: remove after make balance column not null in db
        if (row[2].is_null || !db::integerOf(row[2], total)) {
            throw Error("transaction " + std::to_string(lastId) + " has no balance");
        }
        total = decayed(total, decaySeconds(db::toMillis(row[4]), timeMs, "transaction", lastId), "transaction", lastId);
        while (connection.next(row)) {
            int64_t linkId = 0, hold = 0, amount = 0;
            db::integerOf(row[1], linkId);
            if (row[3].is_null || row[2].is_null || !db::integerOf(row[2], hold) || !db::integerOf(row[3], amount)) {
                throw Error("NULL amount and/or holdAvailableAmount on transaction_links: " + std::to_string(linkId));
            }
            answer.linkHold += decayed(hold, decaySeconds(db::toMillis(row[4]), timeMs, "transaction link", linkId), "transaction link", linkId);
            answer.linkAmount += amount;
            ++answer.linkCount;
        }

        if (!grdd_unit_round_to_precision(&answer.balance, total - answer.linkHold, 2)) {
            throw Error("rounding the balance failed");
        }
        return answer;
    }

    AuthUser authUserByGradidoId(db::Connection& connection, const Uuid& gradidoId)
    {
        AuthUser member;
        trilogy_binary_value_t bind;
        db::bindBytes(bind, gradidoId.data(), ARNM_UUID_BINARY_SIZE);
        connection.execute(AUTH_USER, &bind);
        db::Row row;
        if (!connection.next(row)) {
            return member;
        }
        int64_t id = 0, supportDuty = 0, creationAllowed = 0;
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
        if (!db::integerOf(row[3], creationAllowed)) {
            throw Error("users: unexpected creation_allowed");
        }
        member.creationAllowed = creationAllowed != 0;
        db::read(row[4], member.emailChecked);
        db::readMillis(row[5], member.createdAtMs);
        connection.finish();
        return member;
    }

    uint32_t countUsers(db::Connection& connection, bool withDeleted)
    {
        trilogy_binary_value_t bind;
        db::bindInteger(bind, withDeleted ? 1 : 0);
        connection.execute(COUNT_USERS, &bind);
        db::Row row;
        int64_t users = 0;
        if (!connection.next(row) || !db::integerOf(row[0], users) || users < 0 || users > UINT32_MAX) {
            throw Error("users: unexpected count");
        }
        connection.finish();
        return static_cast<uint32_t>(users);
    }

    void fullUserByGradidoId(db::Connection& connection, const Uuid& gradidoId, FullUser& out)
    {
        trilogy_binary_value_t bind;
        db::bindBytes(bind, gradidoId.data(), ARNM_UUID_BINARY_SIZE);
        connection.execute(FULL_USER, &bind);
        db::Row row;
        out.found = connection.next(row);
        if (!out.found) {
            return;
        }
        constexpr size_t COUNT = User::COLUMN_COUNT + UserContact::COLUMN_COUNT + UserRole::COLUMN_COUNT;
        arnm* arena = out.mText.take(db::textBytes(row, COUNT));
        const trilogy_binary_value_t* values = row;
        out.user.read(values, arena);
        values += User::COLUMN_COUNT;
        out.emailContact.read(values, arena);
        values += UserContact::COLUMN_COUNT;
        // user_roles.id is NOT NULL: NULL only where the left join found no row
        if (values[0].is_null) {
            out.role.reset();
        } else {
            out.role.emplace().read(values, arena);
        }
        connection.finish();
    }

} // namespace gradido::user

#endif // HAVE_TRILOGY
