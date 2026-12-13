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

} // namespace gradido::db
