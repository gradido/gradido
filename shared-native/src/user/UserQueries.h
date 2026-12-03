// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include "db/Connection.h"

#include "gradido_blockchain_core/data/unit.h"

#include <string>

/** The reads of database's NativeUserRepository; the same figures as UserRepository's. */
namespace gradido::user {

    struct Balance {
        grdd_unit balance = 0;
        // the open links held back from the balance
        uint32_t linkCount = 0;
    };

    /**
     * UserRepository.currentBalance: the last booking decayed up to @p nowMs, less what the
     * member's open links hold back, to the cent, and how many links that are. 0 and 0 without a
     * booking.
     */
    Balance currentBalance(db::Connection& connection, uint32_t userId, int64_t nowMs);

    struct MemberRole {
        bool found = false;
        uint32_t id = 0;
        bool hasRole = false;
        std::string role;
        bool supportDuty = false;
    };

    /** UserRepository.roleByGradidoId: the member of this community with the gradido id and their role row. */
    MemberRole roleByGradidoId(db::Connection& connection, const std::string& gradidoId);

} // namespace gradido::user

#endif // HAVE_TRILOGY
