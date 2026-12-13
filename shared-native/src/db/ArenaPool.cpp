// AI-GENERATED — not an architecture reference
#include "db/ArenaPool.h"

namespace gradido::db {

    // TODO: update arnm arnm_graded_arena_pool_init constructor to allow different spares per grade
    ArenaPool::ArenaPool(const uint32_t* grades, uint16_t gradeCount, uint32_t sparePerGrade, bool threadSafe)
        : mReady(arnm_graded_arena_pool_init(&mPool, grades, gradeCount, sparePerGrade) == ARNM_SUCCESS),
          mThreadSafe(threadSafe)
    {
    }

    ArenaPool::~ArenaPool()
    {
        if (mReady) {
            // refuses while an arena is still out at exit; the process gives everything back then
            (void)arnm_graded_arena_pool_release(&mPool);
        }
    }

    arnm* ArenaPool::alloc(uint32_t bytes)
    {
        if (!mReady) {
            return nullptr;
        }
        std::unique_lock<std::mutex> lock(mMutex, std::defer_lock);
        if (mThreadSafe) {
            lock.lock();
        }
        arnm* arena = nullptr;
        return arnm_graded_arena_pool_alloc(&mPool, bytes, &arena) == ARNM_SUCCESS ? arena : nullptr;
    }

    void ArenaPool::free(arnm* arena)
    {
        std::unique_lock<std::mutex> lock(mMutex, std::defer_lock);
        if (mThreadSafe) {
            lock.lock();
        }
        (void)arnm_graded_arena_pool_free(&mPool, arena);
    }

} // namespace gradido::db
