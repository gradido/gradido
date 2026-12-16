// AI-GENERATED — not an architecture reference
#include "db/ArenaPool.h"

#include "db/Connection.h"

#include "arnm/arena.h"

namespace gradido::db {

    // TODO: update arnm arnm_graded_arena_pool_init constructor to allow different spares per grade
    namespace {
        // a usual member row needs well under 256 bytes; a row past 16 KiB (a long about_me, TEXT
        // holds 64 KiB) is rare and gets an arena of its own size from the host instead
        constexpr uint32_t TEXT_GRADES[] = {256, 1024, 4096, 16384};
        // arenas each grade keeps once they came back: libuv's 4 threads and a few answers waiting
        // for the JavaScript thread. A rush takes more from the host and gives them back after.
        constexpr uint32_t TEXT_SPARE_PER_GRADE = 6;
    }

    ArenaPool& ArenaPool::instance()
    {
        static ArenaPool pool(TEXT_GRADES, sizeof(TEXT_GRADES) / sizeof(TEXT_GRADES[0]), TEXT_SPARE_PER_GRADE, true);
        return pool;
    }

    ArenaPool::ArenaPool(const uint32_t* grades, uint16_t gradeCount, uint32_t sparePerGrade, bool threadSafe)
        : mReady(arnm_graded_arena_pool_init(&mPool, grades, gradeCount, sparePerGrade) == ARNM_SUCCESS),
          mThreadSafe(threadSafe)
    {
    }

    ArenaPool::~ArenaPool()
    {
        if (mReady) {
            // refuses while a lease is still out at exit; the process gives everything back then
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

#ifdef HAVE_TRILOGY
    arnm* ArenaLease::take(uint32_t bytes)
    {
        giveBack();
        if (bytes == 0) {
            return nullptr;
        }
        mArena = ArenaPool::instance().alloc(bytes);
        if (mArena) {
            mFromPool = true;
            return mArena;
        }
        if (arnm_init_arena(&mOwn, bytes) != ARNM_SUCCESS) {
            throw Error("no memory for the text of a row");
        }
        mArena = &mOwn;
        return mArena;
    }

    void ArenaLease::giveBack()
    {
        if (!mArena) {
            return;
        }
        if (mFromPool) {
            ArenaPool::instance().free(mArena);
        } else {
            arnm_release(mArena);
        }
        mArena = nullptr;
        mFromPool = false;
    }
#endif // HAVE_TRILOGY

} // namespace gradido::db
