#include "user/User.h"

#ifdef HAVE_TRILOGY

namespace gradido::user {

    const char* const User::COLUMNS =
        "u.id, u.`foreign`, u.gradido_id, u.community_uuid, u.alias, u.email_id, u.first_name, u.last_name,"
        " u.gms_publish_name, u.humhub_publish_name, u.deleted_at, u.password, u.password_encryption_type,"
        " u.created_at, u.language, u.referrer_id, u.contribution_link_id, u.hideAmountGDD, u.hideAmountGDT,"
        " u.gms_allowed, ST_AsBinary(u.location), u.gms_publish_location, u.about_me, u.avatar_visible_to_members,"
        " u.creation_allowed, u.first_creation_status, u.transfers_in_chat, u.gms_registered, u.gms_registered_at,"
        " u.humhub_allowed, u.account_state, u.gender, u.salutation, u.crea_signature";

    void User::read(const trilogy_binary_value_t* v, arnm* arena)
    {
        size_t i = 0;
        db::read(v[i++], id);
        db::read(v[i++], foreign);
        db::read(v[i++], gradidoId);
        db::read(v[i++], communityUuid);
        db::read(v[i++], alias, arena);
        db::read(v[i++], emailId);
        db::read(v[i++], firstName, arena);
        db::read(v[i++], lastName, arena);
        db::read(v[i++], gmsPublishName);
        db::read(v[i++], humhubPublishName);
        db::readMillis(v[i++], deletedAt);
        db::read(v[i++], password);
        db::read(v[i++], passwordEncryptionType);
        db::readMillis(v[i++], createdAt);
        db::read(v[i++], language, arena);
        db::read(v[i++], referrerId);
        db::read(v[i++], contributionLinkId);
        db::read(v[i++], hideAmountGdd);
        db::read(v[i++], hideAmountGdt);
        db::read(v[i++], gmsAllowed);
        db::read(v[i++], location);
        db::read(v[i++], gmsPublishLocation);
        db::read(v[i++], aboutMe, arena);
        db::read(v[i++], avatarVisibleToMembers);
        db::read(v[i++], creationAllowed);
        db::read(v[i++], firstCreationStatus, arena);
        db::read(v[i++], transfersInChat);
        db::read(v[i++], gmsRegistered);
        db::readMillis(v[i++], gmsRegisteredAt);
        db::read(v[i++], humhubAllowed);
        db::read(v[i++], accountState, arena);
        db::read(v[i++], gender, arena);
        db::read(v[i++], salutation, arena);
        db::read(v[i++], creaSignature, arena);
        if (i != COLUMN_COUNT) {
            throw db::Error("users: read() and COLUMN_COUNT disagree");
        }
    }

} // namespace gradido::user

#endif // HAVE_TRILOGY
