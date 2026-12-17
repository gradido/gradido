// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include "db/Connection.h"

#include <array>
#include <cstdint>

/** The reads of database's NativeContributionRepository. */
namespace gradido::contribution {

    // one amount per month, oldest first
    using OpenCreations = std::array<int64_t, 3>;

    /**
     * ContributionRepository.openCreationSumPerUser for one member: @p max less their
     * contributions, per month from @p startMs on, the first day of the oldest, in gdd units.
     * Denied and deleted ones do not count, pending ones only with @p includePending.
     */
    OpenCreations openCreationSums(db::Connection& connection, uint32_t userId, int64_t startMs, int64_t max, bool includePending);

} // namespace gradido::contribution

#endif // HAVE_TRILOGY
