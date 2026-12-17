// AI-GENERATED — not an architecture reference
#include "creationGroup/CreationGroupsQueries.h"

#ifdef HAVE_TRILOGY

namespace gradido::creationGroup {

    namespace {
        // sorted by tag in the subquery, for the one row found: in the outer ORDER BY the tag would
        // make the server read and sort all of the member's contributions
        const db::Statement NEWEST_CREATION_GROUP(
            "SELECT (SELECT g.id FROM contribution_creation_groups cg JOIN creation_groups g ON g.id = cg.creation_group_id"
            " WHERE cg.contribution_id = c.id ORDER BY g.tag LIMIT 1)"
            " FROM contributions c LEFT JOIN contribution_creation_groups l ON l.contribution_id = c.id"
            " WHERE c.user_id = ? AND (c.creation_groups_set_at IS NOT NULL OR l.id IS NOT NULL)"
            " ORDER BY c.created_at DESC, c.id DESC LIMIT 1");
    }

    NewestCreationGroup newestCreationGroupIdForUser(db::Connection& connection, uint32_t userId)
    {
        NewestCreationGroup answer;
        trilogy_binary_value_t bind;
        db::bindInteger(bind, userId);
        connection.execute(NEWEST_CREATION_GROUP, &bind);
        db::Row row;
        if (connection.next(row)) {
            answer.found = true;
            if (!row[0].is_null) {
                db::read(row[0], answer.id);
            }
            connection.finish();
        }
        return answer;
    }

} // namespace gradido::creationGroup

#endif // HAVE_TRILOGY
