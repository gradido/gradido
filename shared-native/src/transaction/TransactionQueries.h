// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include "db/ArenaPool.h"
#include "db/Connection.h"

#include "arnm/bucket_vector.h"
#include "gradido_blockchain_core/data/unit.h"

#include <cstdint>
#include <optional>

/** The reads of database's NativeTransactionRepository. */
namespace gradido::transaction {

    /** A row of TransactionRepository's booking list, field for field as its drizzle select reads it. */
    struct TransactionView {
        uint32_t id = 0;
        uint32_t typeId = 0;
        grdd_unit amount = 0;
        grdd_unit balance = 0;
        int64_t balanceDate = 0;
        std::optional<grdd_unit> previousBalance;
        grdd_unit decay = 0;
        std::optional<int64_t> decayStart;
        // whole seconds from decayStart to balanceDate
        std::optional<int64_t> decayDuration;
        arnm_memory_block memo = {};
        // false where the users join found no row: a creation
        bool hasLinkedUser = false;
        Uuid communityUuid;
        Uuid gradidoId;
        arnm_memory_block alias = {};
        bool foreign = false;
        std::optional<int64_t> avatarUpdatedAt;
        // for the colour of the circle; the schema in shared keeps them
        std::optional<arnm_memory_block> firstName;
        std::optional<arnm_memory_block> lastName;
        std::optional<uint32_t> linkId;
        bool viaThankYouCard = false;
        std::optional<arnm_memory_block> thankYouCardLabel;
        // without a motif, a greeting or a picture carries a photo
        bool hasGreeting = false;
        std::optional<arnm_memory_block> greetingMotif;
        std::optional<arnm_memory_block> greetingLine;
        bool hasPicture = false;
        std::optional<arnm_memory_block> pictureMotif;
        std::optional<arnm_memory_block> reaction;
        bool canReact = false;
    };

    struct Counterparty {
        Uuid gradidoId;
        Uuid communityUuid;
    };

    /**
     * One page of the list. The rows live in a bucket vector reserved up front in an arena of
     * their own, their text in arenas taken as the rows come; all are leased from the shared pool
     * and go back with the page.
     */
    class TransactionPage {
    public:
        TransactionPage() = default;
        TransactionPage(const TransactionPage&) = delete;
        TransactionPage& operator=(const TransactionPage&) = delete;

        uint32_t size() const { return arnm_bvec_size(&mViews); }
        const TransactionView& operator[](uint32_t index) const
        {
            return *static_cast<const TransactionView*>(arnm_bvec_get(&mViews, index));
        }

    private:
        friend void transactionsForViewDesc(db::Connection&, uint32_t, uint32_t, uint32_t, const Counterparty*, TransactionPage&);
        void reserve(uint32_t limit);
        TransactionView& add();
        // an arena with room for @p bytes of a row's text
        arnm* textArena(uint32_t bytes);

        // the pool's largest grade: a text arena from the host only for a row larger than it
        static constexpr uint32_t TEXT_ARENA_BYTES = 16384;
        // 32 of them hold 100 rows of the longest memo, greeting and label there can be
        static constexpr uint32_t TEXT_ARENAS = 32;

        arnm_bvec mViews = {};
        db::ArenaLease mViewArena;
        db::ArenaLease mTextArenas[TEXT_ARENAS];
        uint32_t mTextArenaCount = 0;
        // the last one taken, the one rows go into while it has room
        arnm* mTextArena = nullptr;
    };

    /**
     * TransactionRepository.transactionsForViewDesc: the member's bookings from @p offset on, at
     * most @p limit, the newest first; with @p counterparty only those with that member
     * (transactionsForViewDescFiltered). Throws db::Error.
     */
    void transactionsForViewDesc(db::Connection& connection, uint32_t userId, uint32_t limit, uint32_t offset,
        const Counterparty* counterparty, TransactionPage& out);

} // namespace gradido::transaction

#endif // HAVE_TRILOGY
