#pragma once

#ifdef HAVE_TRILOGY

#include <napi.h>

#include "user/User.h"
#include "user/UserContact.h"
#include "user/UserRole.h"

/** The model classes of src/user as JavaScript objects: keyed and typed as database's drizzle schema reads them. */
namespace gradido {

    Napi::Object toJs(Napi::Env env, const user::User& user);
    Napi::Object toJs(Napi::Env env, const user::UserContact& contact);
    Napi::Object toJs(Napi::Env env, const user::UserRole& role);

} // namespace gradido

#endif // HAVE_TRILOGY
