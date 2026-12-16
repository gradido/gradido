// AI-GENERATED — not an architecture reference
#pragma once

#include "arnm/graded_arena_pool.h"
#include "arnm/memory.h"

#include <cstdint>
#include <mutex>

namespace gradido::db {

    /**
     * arnm_graded_arena_pool behind alloc() and free(), with each grade keeping some arenas in
     * stock, so a caller rarely asks the host, and what a rush took beyond the stock goes back.
     *
     * arnm's pool has no locks by design (one pool per thread). @p threadSafe adds a mutex for a
     * pool whose arenas are taken on one thread and given back on another; without it, a pool
     * belongs to one thread.
     */
    class ArenaPool {
    public:
        // @p grades powers of two, ascending; alloc() answers nullptr past the largest
        ArenaPool(const uint32_t* grades, uint16_t gradeCount, uint32_t sparePerGrade, bool threadSafe);
        ~ArenaPool();

        /**
         * The arenas the native queries copy a row's text into, 256 B to 16 KiB: taken on a libuv
         * worker, given back on the JavaScript thread once the answer is built, so thread safe;
         * two uncontended locks per query, against a round trip to the server.
         */
        static ArenaPool& instance();

        ArenaPool(const ArenaPool&) = delete;
        ArenaPool& operator=(const ArenaPool&) = delete;

        // an empty arena of at least @p bytes, or nullptr where no grade holds them
        arnm* alloc(uint32_t bytes);
        // back to its grade; @p arena from alloc()
        void free(arnm* arena);

    private:
        std::mutex mMutex;
        arnm_graded_arena_pool mPool = {};
        bool mReady = false;
        bool mThreadSafe;
    };

#ifdef HAVE_TRILOGY
    // throws db::Error, which only exists with the database driver
    /**
     * One arena held for as long as the owner needs it: from the shared pool, or, past its largest
     * grade, from the host at exactly the size asked. Given back on take() and on destruction.
     */
    class ArenaLease {
    public:
        ArenaLease() = default;
        ~ArenaLease() { giveBack(); }
        ArenaLease(const ArenaLease&) = delete;
        ArenaLease& operator=(const ArenaLease&) = delete;

        // gives back what is held, then an empty arena for @p bytes; nullptr for 0. Throws Error.
        arnm* take(uint32_t bytes);
        void giveBack();

    private:
        arnm* mArena = nullptr;
        bool mFromPool = false;
        // the host's arena, where the pool had no grade for the size
        arnm mOwn = {};
    };
#endif // HAVE_TRILOGY

} // namespace gradido::db
