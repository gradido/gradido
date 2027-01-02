#pragma once

#ifdef HAVE_TRILOGY

#include <napi.h>

#include "community/CommunityQueries.h"
#include "user/User.h"
#include "user/UserContact.h"
#include "user/UserRole.h"

/** The rows of src/user and src/community as JavaScript objects: keyed and typed as database's drizzle schema reads them. */
namespace gradido {

    Napi::Object toJs(Napi::Env env, const user::User& user);
    Napi::Object toJs(Napi::Env env, const user::UserContact& contact);
    Napi::Object toJs(Napi::Env env, const user::UserRole& role);
    Napi::Object toJs(Napi::Env env, const community::Community& community);

} // namespace gradido

#endif // HAVE_TRILOGY
