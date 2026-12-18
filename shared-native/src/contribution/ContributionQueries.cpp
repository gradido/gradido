// AI-GENERATED — not an architecture reference
#include "contribution/ContributionQueries.h"

#ifdef HAVE_TRILOGY

namespace gradido::contribution {

    namespace {
        // added up here and not by GROUP BY: for the few rows of one member its temporary table
        // costs the server more than sending them
        const db::Statement CREATIONS(
            "SELECT contribution_date, amount_gdd4 FROM contributions"
            " WHERE user_id = ? AND contribution_date >= ? AND contribution_date < ? + INTERVAL 3 MONTH"
            " AND deleted_at IS NULL AND denied_at IS NULL AND (? OR confirmed_at IS NOT NULL)");

        int monthOf(const trilogy_binary_value_t& date) { return date.as.date.year * 12 + date.as.date.month; }
    }

    OpenCreations openCreationSums(db::Connection& connection, uint32_t userId, int64_t startMs, int64_t max, bool includePending)
    {
        OpenCreations open = { max, max, max };
        trilogy_binary_value_t binds[4];
        db::bindInteger(binds[0], userId);
        db::bindMillis(binds[1], startMs);
        binds[2] = binds[1];
        db::bindInteger(binds[3], includePending ? 1 : 0);
        connection.execute(CREATIONS, binds);
        db::Row row;
        while (connection.next(row)) {
            // the WHERE leaves only these
            const int monthIndex = monthOf(row[0]) - monthOf(binds[1]);
            if (row[0].is_null || monthIndex < 0 || monthIndex >= int(open.size())) {
                throw db::Error("contributions: unexpected month");
            }
            // amount_gdd4 is nullable: left out, as SUM does
            if (row[1].is_null) {
                continue;
            }
            int64_t amount = 0;
            if (!db::integerOf(row[1], amount)) {
                throw db::Error("contributions: unexpected amount");
            }
            open[static_cast<size_t>(monthIndex)] -= amount;
        }
        return open;
    }

} // namespace gradido::contribution

#endif // HAVE_TRILOGY
