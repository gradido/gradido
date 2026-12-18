// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include "db/Connection.h"

#include <cstdint>

/** The reads of database's NativeCreationGroupsRepository. */
namespace gradido::creationGroup {

    struct NewestCreationGroup {
        bool found = false;
        // 0: the member choose "no group" in there last contribution
        uint32_t id = 0;
    };

    /**
     * CreationGroupsRepository.getNewestCreationGroupIdForUser: the group of the member's newest
     * contribution that made a statement about its group, not found where none did.
     */
    NewestCreationGroup newestCreationGroupIdForUser(db::Connection& connection, uint32_t userId);

} // namespace gradido::creationGroup

#endif // HAVE_TRILOGY
