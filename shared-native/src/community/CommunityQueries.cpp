// AI-GENERATED — not an architecture reference
#include "community/CommunityQueries.h"

#ifdef HAVE_TRILOGY

#include <new>
#include <type_traits>

namespace gradido::community {

    namespace {
        // the columns in the order Community::read takes them
        const db::Statement REACHABLE_FOREIGN(
            "SELECT id, `foreign`, name, description, url, creation_date, community_uuid, authenticated_at,"
            " hiero_topic_id, verified_at"
            " FROM communities WHERE `foreign` = 1 AND authenticated_at IS NOT NULL AND verified_at >= ?"
            " ORDER BY name");

        static_assert(std::is_trivially_destructible_v<Community>, "the arena goes without destroying its rows");
    }

    void Community::read(const trilogy_binary_value_t* v, arnm* arena)
    {
        size_t i = 0;
        db::read(v[i++], id);
        db::read(v[i++], foreign);
        db::read(v[i++], name, arena);
        db::read(v[i++], description, arena);
        db::read(v[i++], url, arena);
        db::readMillis(v[i++], creationDate);
        db::read(v[i++], communityUuid);
        db::readMillis(v[i++], authenticatedAt);
        db::read(v[i++], hieroTopicId, arena);
        db::readMillis(v[i++], verifiedAt);
        if (i != COLUMN_COUNT) {
            throw db::Error("communities: read() and COLUMN_COUNT disagree");
        }
    }

    void CommunityList::clear()
    {
        while (mArenaCount > 0) {
            mArenas[--mArenaCount].giveBack();
        }
        mArena = nullptr;
        mFirst = mLast = nullptr;
        mSize = 0;
    }

    void CommunityList::add(const trilogy_binary_value_t* values)
    {
        // the row's text is at most 64 KiB (MySQL's row size), so it fits one of the next arenas
        const uint32_t bytes = ARNM_ALIGN8(sizeof(Community)) + db::textBytes(values, Community::COLUMN_COUNT);
        while (!mArena || arnm_arena_remaining(mArena) < bytes) {
            if (mArenaCount == ARENAS) {
                throw db::Error("communities: the list outgrew its arenas");
            }
            mArena = mArenas[mArenaCount].take(FIRST_ARENA_BYTES << mArenaCount);
            ++mArenaCount;
        }
        uint8_t* slot = nullptr;
        if (arnm_alloc(&slot, sizeof(Community), mArena) != ARNM_SUCCESS) {
            throw db::Error("communities: no room for a row");
        }
        Community* community = new (slot) Community();
        community->read(values, mArena);
        (mLast ? mLast->next : mFirst) = community;
        mLast = community;
        ++mSize;
    }

    void reachableForeign(db::Connection& connection, int64_t verifiedSinceMs, CommunityList& out)
    {
        // withConnection may run a read a second time
        out.clear();
        trilogy_binary_value_t bind;
        db::bindMillis(bind, verifiedSinceMs);
        connection.execute(REACHABLE_FOREIGN, &bind);
        db::Row row;
        while (connection.next(row)) {
            out.add(row);
        }
    }

} // namespace gradido::community

#endif // HAVE_TRILOGY
