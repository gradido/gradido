// AI-GENERATED — not an architecture reference
#pragma once

#ifdef HAVE_TRILOGY

#include "db/Connection.h"

#include <string>

/** The reads of database's NativeProjectBrandingRepository. */
namespace gradido::projectBranding {

    struct LogoUrl {
        bool found = false;
        bool isNull = false;
        std::string url;
    };

    /** dbGetProjectLogoURL: the logo url of the project with @p alias, null where it has none. */
    LogoUrl logoUrl(db::Connection& connection, const std::string& alias);

} // namespace gradido::projectBranding

#endif // HAVE_TRILOGY
