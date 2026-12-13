#pragma once

#ifdef HAVE_TRILOGY

#include "db/Connection.h"

#include <cstddef>
#include <cstdint>
#include <optional>

namespace gradido::user {

    /** A row of `users`, field for field as database's drizzle schema has it (usersTable). */
    struct User {
        uint32_t id = 0;
        bool foreign = false;
        Uuid gradidoId;
        Uuid communityUuid;
        arnm_memory_block alias = {};
        std::optional<uint32_t> emailId;
        std::optional<arnm_memory_block> firstName;
        std::optional<arnm_memory_block> lastName;
        uint32_t gmsPublishName = 0;
        uint32_t humhubPublishName = 0;
        std::optional<int64_t> deletedAt;
        std::optional<uint64_t> password;
        uint32_t passwordEncryptionType = 0;
        int64_t createdAt = 0;
        arnm_memory_block language = {};
        std::optional<uint32_t> referrerId;
        std::optional<uint32_t> contributionLinkId;
        std::optional<bool> hideAmountGdd;
        std::optional<bool> hideAmountGdt;
        bool gmsAllowed = false;
        std::optional<db::Point> location;
        uint32_t gmsPublishLocation = 0;
        std::optional<arnm_memory_block> aboutMe;
        bool avatarVisibleToMembers = false;
        bool creationAllowed = false;
        std::optional<arnm_memory_block> firstCreationStatus;
        bool transfersInChat = false;
        bool gmsRegistered = false;
        std::optional<int64_t> gmsRegisteredAt;
        bool humhubAllowed = false;
        arnm_memory_block accountState = {};
        std::optional<arnm_memory_block> gender;
        std::optional<arnm_memory_block> salutation;
        std::optional<arnm_memory_block> creaSignature;

        // the columns read() takes, in its order, for a statement that names the table `u`
        static const char* const COLUMNS;
        static constexpr size_t COLUMN_COUNT = 34;
        // from @p values, COLUMN_COUNT of them in the order of COLUMNS, the text into @p arena;
        // throws db::Error
        void read(const trilogy_binary_value_t* values, arnm* arena);
    };

} // namespace gradido::user

#endif // HAVE_TRILOGY
