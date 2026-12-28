#pragma once

#ifdef HAVE_TRILOGY

#include "db/Connection.h"
#include "db/ArenaPool.h"

#include "gradido_blockchain_core/data/unit.h"
#include "user/User.h"
#include "user/UserContact.h"
#include "user/UserRole.h"

#include <optional>
#include <string>

/** The reads of database's NativeUserRepository; the same figures as UserRepository's. */
namespace gradido::user {

    struct Balance {
        grdd_unit balance = 0;
        // the open links held back from the balance
        uint32_t linkCount = 0;
        // what they hold back, decayed to the time asked for, not rounded
        grdd_unit linkHold = 0;
        // their amounts
        grdd_unit linkAmount = 0;
        // whether the member has a booking up to the time asked for
        bool lastTransaction = false;
    };

    /**
     * UserRepository.balanceAt: the last booking up to @p timeMs decayed to @p timeMs, less what
     * the member's links open at @p timeMs hold back, to the cent, how many links that are, what
     * they hold back and their amounts.
     * 0, 0 and no lastTransaction without a booking by then.
     */
    Balance balanceAt(db::Connection& connection, uint32_t userId, int64_t timeMs);

    struct AuthUser {
        bool found = false;
        uint32_t id = 0;
        bool hasRole = false;
        std::string role;
        bool supportDuty = false;
        bool creationAllowed = false;
        bool emailChecked = false;
        int64_t createdAtMs = 0;
    };

    /**
     * UserRepository.authUserByGradidoId: the member of this community with the gradido id, their
     * role row, whether they may create, and whether their address is confirmed and since when they are.
     */
    AuthUser authUserByGradidoId(db::Connection& connection, const Uuid& gradidoId);

    /** UserRepository.countUsers: how many accounts this community has, its own, with @p withDeleted the deleted ones too. */
    uint32_t countUsers(db::Connection& connection, bool withDeleted);

    // ---------- the full profile ----------

    /**
     * The member with their address and role row. Their text lives in an arena leased from the
     * shared pool, sized to the row, and goes back with the FullUser.
     */
    class FullUser {
    public:
        bool found = false;
        User user;
        UserContact emailContact;
        // without a role row: none
        std::optional<UserRole> role;

    private:
        friend void fullUserByGradidoId(db::Connection&, const Uuid&, FullUser&);
        db::ArenaLease mText;
    };

    /**
     * UserRepository.findFullUserByGradidoId: the home member with the gradido id, not deleted,
     * with the address in force and the role row. `found` false where there is none.
     */
    void fullUserByGradidoId(db::Connection& connection, const Uuid& gradidoId, FullUser& out);

} // namespace gradido::user

#endif // HAVE_TRILOGY
