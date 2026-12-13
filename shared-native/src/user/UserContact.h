#pragma once

#ifdef HAVE_TRILOGY

#include "db/Connection.h"

#include <cstddef>
#include <cstdint>
#include <optional>

namespace gradido::user {

    /** A row of `user_contacts`, field for field as database's drizzle schema has it (userContactsTable). */
    struct UserContact {
        uint32_t id = 0;
        arnm_memory_block type = {};
        uint32_t userId = 0;
        arnm_memory_block email = {};
        std::optional<uint64_t> emailVerificationCode;
        std::optional<uint64_t> changeVetoCode;
        uint32_t emailOptInTypeId = 0;
        uint32_t emailResendCount = 0;
        bool emailChecked = false;
        bool gmsPublishEmail = false;
        std::optional<arnm_memory_block> countryCode;
        std::optional<arnm_memory_block> phone;
        uint32_t gmsPublishPhone = 0;
        int64_t createdAt = 0;
        std::optional<int64_t> updatedAt;
        std::optional<int64_t> deletedAt;

        // the columns read() takes, in its order, for a statement that names the table `c`
        static const char* const COLUMNS;
        static constexpr size_t COLUMN_COUNT = 16;
        // from @p values, COLUMN_COUNT of them in the order of COLUMNS, the text into @p arena;
        // throws db::Error
        void read(const trilogy_binary_value_t* values, arnm* arena);
    };

} // namespace gradido::user

#endif // HAVE_TRILOGY
