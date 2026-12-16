#include "user/UserRole.h"

#ifdef HAVE_TRILOGY

namespace gradido::user {

    const char* const UserRole::COLUMNS =
        "r.id, r.user_id, r.role, r.visible_creation_groups, r.support_duty, r.handled_creation_groups,"
        " r.handled_support_groups, r.created_at, r.updated_at";

    void UserRole::read(const trilogy_binary_value_t* v, arnm* arena)
    {
        size_t i = 0;
        db::read(v[i++], id);
        db::read(v[i++], userId);
        db::read(v[i++], role, arena);
        db::read(v[i++], visibleCreationGroups, arena);
        db::read(v[i++], supportDuty);
        db::read(v[i++], handledCreationGroups, arena);
        db::read(v[i++], handledSupportGroups, arena);
        db::readMillis(v[i++], createdAt);
        db::readMillis(v[i++], updatedAt);
        if (i != COLUMN_COUNT) {
            throw db::Error("user_roles: read() and COLUMN_COUNT disagree");
        }
    }

} // namespace gradido::user

#endif // HAVE_TRILOGY
