// AI-GENERATED — not an architecture reference
#include "projectBranding/ProjectBrandingQueries.h"

#ifdef HAVE_TRILOGY

namespace gradido::projectBranding {

    namespace {
        const db::Statement LOGO_URL("SELECT logo_url FROM project_brandings WHERE alias = ? LIMIT 1");
    }

    LogoUrl logoUrl(db::Connection& connection, const std::string& alias)
    {
        LogoUrl answer;
        trilogy_binary_value_t bind;
        db::bindString(bind, alias.data(), alias.size());
        connection.execute(LOGO_URL, &bind);
        db::Row row;
        if (connection.next(row)) {
            answer.found = true;
            answer.isNull = row[0].is_null;
            if (!answer.isNull) {
                answer.url.assign(static_cast<const char*>(row[0].as.str.data), row[0].as.str.len);
            }
            connection.finish();
        }
        return answer;
    }

} // namespace gradido::projectBranding

#endif // HAVE_TRILOGY
