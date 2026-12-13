#pragma once

#ifdef HAVE_TRILOGY

#include "db/Connection.h"

#include <cstddef>
#include <cstdint>
#include <optional>

namespace gradido::user {

    /** A row of `user_roles`, field for field as database's drizzle schema has it (userRolesTable). */
    struct UserRole {
        uint32_t id = 0;
        uint32_t userId = 0;
        arnm_memory_block role = {};
        std::optional<arnm_memory_block> visibleCreationGroups;
        bool supportDuty = false;
        std::optional<arnm_memory_block> handledCreationGroups;
        std::optional<arnm_memory_block> handledSupportGroups;
        int64_t createdAt = 0;
        std::optional<int64_t> updatedAt;

        // the columns read() takes, in its order, for a statement that names the table `r`
        static const char* const COLUMNS;
        static constexpr size_t COLUMN_COUNT = 9;
        // from @p values, COLUMN_COUNT of them in the order of COLUMNS, the text into @p arena;
        // throws db::Error
        void read(const trilogy_binary_value_t* values, arnm* arena);
    };

} // namespace gradido::user

#endif // HAVE_TRILOGY
