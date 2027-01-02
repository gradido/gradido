// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include "db/ArenaPool.h"
#include "db/Connection.h"

#include <cstddef>
#include <cstdint>
#include <optional>

/** The reads of database's NativeCommunityRepository. */
namespace gradido::community {

    /** What is shown of a community (CommunityView in database), and when it was last verified. */
    struct Community {
        // the next row of the list, nullptr after the last
        Community* next = nullptr;
        uint32_t id = 0;
        bool foreign = false;
        std::optional<arnm_memory_block> name;
        std::optional<arnm_memory_block> description;
        arnm_memory_block url = {};
        std::optional<int64_t> creationDate;
        Uuid communityUuid;
        std::optional<int64_t> authenticatedAt;
        std::optional<arnm_memory_block> hieroTopicId;
        std::optional<int64_t> verifiedAt;

        static constexpr size_t COLUMN_COUNT = 10;
        // from the COLUMN_COUNT values of a row, the text into @p arena; throws db::Error
        void read(const trilogy_binary_value_t* values, arnm* arena);
    };

    /**
     * Communities in the order they were read. How many come is not known before: each row lies
     * with its text in an arena, and a full arena is followed by one of twice its size, so a list
     * of any length takes few of them. All go back with the list.
     */
    class CommunityList {
    public:
        CommunityList() = default;
        CommunityList(const CommunityList&) = delete;
        CommunityList& operator=(const CommunityList&) = delete;

        uint32_t size() const { return mSize; }
        const Community* first() const { return mFirst; }

        void clear();
        void add(const trilogy_binary_value_t* values);

    private:
        // the largest grade of the shared pool; the larger ones come from the host
        static constexpr uint32_t FIRST_ARENA_BYTES = 16384;
        // doubled each time: 1 GiB in all
        static constexpr uint32_t ARENAS = 16;

        db::ArenaLease mArenas[ARENAS];
        uint32_t mArenaCount = 0;
        // the last one taken, the one rows go into while it has room
        arnm* mArena = nullptr;
        Community* mFirst = nullptr;
        Community* mLast = nullptr;
        uint32_t mSize = 0;
    };

    /**
     * The statement of reachableForeign with @p authenticationTimeoutMs written into it. Made once
     * per value and kept until the process ends: every connection holds it prepared.
     */
    const db::Statement& reachableForeignStatement(uint32_t authenticationTimeoutMs);

    /**
     * The foreign communities through the handshake that answered their community infos correctly
     * within the timeout of @p statement (reachableForeignStatement), by name. Throws db::Error.
     */
    void reachableForeign(db::Connection& connection, const db::Statement& statement, CommunityList& out);

} // namespace gradido::community

#endif // HAVE_TRILOGY
