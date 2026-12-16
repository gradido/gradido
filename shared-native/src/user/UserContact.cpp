#include "user/UserContact.h"

#ifdef HAVE_TRILOGY

namespace gradido::user {

    const char* const UserContact::COLUMNS =
        "c.id, c.type, c.user_id, c.email, c.email_verification_code, c.change_veto_code, c.email_opt_in_type_id,"
        " c.email_resend_count, c.email_checked, c.gms_publish_email, c.country_code, c.phone, c.gms_publish_phone,"
        " c.created_at, c.updated_at, c.deleted_at";

    void UserContact::read(const trilogy_binary_value_t* v, arnm* arena)
    {
        size_t i = 0;
        db::read(v[i++], id);
        db::read(v[i++], type, arena);
        db::read(v[i++], userId);
        db::read(v[i++], email, arena);
        db::read(v[i++], emailVerificationCode);
        db::read(v[i++], changeVetoCode);
        db::read(v[i++], emailOptInTypeId);
        db::read(v[i++], emailResendCount);
        db::read(v[i++], emailChecked);
        db::read(v[i++], gmsPublishEmail);
        db::read(v[i++], countryCode, arena);
        db::read(v[i++], phone, arena);
        db::read(v[i++], gmsPublishPhone);
        db::readMillis(v[i++], createdAt);
        db::readMillis(v[i++], updatedAt);
        db::readMillis(v[i++], deletedAt);
        if (i != COLUMN_COUNT) {
            throw db::Error("user_contacts: read() and COLUMN_COUNT disagree");
        }
    }

} // namespace gradido::user

#endif // HAVE_TRILOGY
