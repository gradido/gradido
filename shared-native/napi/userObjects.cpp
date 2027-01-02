#include "userObjects.h"

#ifdef HAVE_TRILOGY

namespace gradido {

    namespace {
        Napi::Value js(Napi::Env env, uint32_t value) { return Napi::Number::New(env, value); }
        Napi::Value js(Napi::Env env, bool value) { return Napi::Boolean::New(env, value); }
        Napi::Value js(Napi::Env env, uint64_t value) { return Napi::BigInt::New(env, value); }

        Napi::Value js(Napi::Env env, const arnm_memory_block& text)
        {
            return Napi::String::New(env, text.size ? reinterpret_cast<const char*>(text.data) : "", text.size);
        }

        // a POINT as drizzle's customGeometry answers it: GeoJSON
        Napi::Value js(Napi::Env env, const db::Point& point)
        {
            Napi::Array coordinates = Napi::Array::New(env, 2);
            coordinates.Set(uint32_t(0), Napi::Number::New(env, point.x));
            coordinates.Set(uint32_t(1), Napi::Number::New(env, point.y));
            Napi::Object geometry = Napi::Object::New(env);
            geometry.Set("type", "Point");
            geometry.Set("coordinates", coordinates);
            return geometry;
        }

        // the 16 bytes; the repository in database wraps them in its Uuid
        Napi::Value js(Napi::Env env, const Uuid& uuid)
        {
            return Napi::Buffer<uint8_t>::Copy(env, uuid.data(), ARNM_UUID_BINARY_SIZE);
        }

        Napi::Value date(Napi::Env env, int64_t ms) { return Napi::Date::New(env, static_cast<double>(ms)); }

        Napi::Value date(Napi::Env env, const std::optional<int64_t>& ms)
        {
            return ms ? date(env, *ms) : env.Null();
        }

        template <class T>
        Napi::Value js(Napi::Env env, const std::optional<T>& value)
        {
            return value ? js(env, *value) : env.Null();
        }
    }

    Napi::Object toJs(Napi::Env env, const user::User& u)
    {
        Napi::Object o = Napi::Object::New(env);
        o.Set("id", js(env, u.id));
        o.Set("foreign", js(env, u.foreign));
        o.Set("gradidoId", js(env, u.gradidoId));
        o.Set("communityUuid", js(env, u.communityUuid));
        o.Set("alias", js(env, u.alias));
        o.Set("emailId", js(env, u.emailId));
        o.Set("firstName", js(env, u.firstName));
        o.Set("lastName", js(env, u.lastName));
        o.Set("gmsPublishName", js(env, u.gmsPublishName));
        o.Set("humhubPublishName", js(env, u.humhubPublishName));
        o.Set("deletedAt", date(env, u.deletedAt));
        o.Set("password", js(env, u.password));
        o.Set("passwordEncryptionType", js(env, u.passwordEncryptionType));
        o.Set("createdAt", date(env, u.createdAt));
        o.Set("language", js(env, u.language));
        o.Set("referrerId", js(env, u.referrerId));
        o.Set("contributionLinkId", js(env, u.contributionLinkId));
        o.Set("hideAmountGdd", js(env, u.hideAmountGdd));
        o.Set("hideAmountGdt", js(env, u.hideAmountGdt));
        o.Set("gmsAllowed", js(env, u.gmsAllowed));
        o.Set("location", js(env, u.location));
        o.Set("gmsPublishLocation", js(env, u.gmsPublishLocation));
        o.Set("aboutMe", js(env, u.aboutMe));
        o.Set("avatarVisibleToMembers", js(env, u.avatarVisibleToMembers));
        o.Set("creationAllowed", js(env, u.creationAllowed));
        o.Set("firstCreationStatus", js(env, u.firstCreationStatus));
        o.Set("transfersInChat", js(env, u.transfersInChat));
        o.Set("gmsRegistered", js(env, u.gmsRegistered));
        o.Set("gmsRegisteredAt", date(env, u.gmsRegisteredAt));
        o.Set("humhubAllowed", js(env, u.humhubAllowed));
        o.Set("accountState", js(env, u.accountState));
        o.Set("gender", js(env, u.gender));
        o.Set("salutation", js(env, u.salutation));
        o.Set("creaSignature", js(env, u.creaSignature));
        return o;
    }

    Napi::Object toJs(Napi::Env env, const user::UserContact& c)
    {
        Napi::Object o = Napi::Object::New(env);
        o.Set("id", js(env, c.id));
        o.Set("type", js(env, c.type));
        o.Set("userId", js(env, c.userId));
        o.Set("email", js(env, c.email));
        o.Set("emailVerificationCode", js(env, c.emailVerificationCode));
        o.Set("changeVetoCode", js(env, c.changeVetoCode));
        o.Set("emailOptInTypeId", js(env, c.emailOptInTypeId));
        o.Set("emailResendCount", js(env, c.emailResendCount));
        o.Set("emailChecked", js(env, c.emailChecked));
        o.Set("gmsPublishEmail", js(env, c.gmsPublishEmail));
        o.Set("countryCode", js(env, c.countryCode));
        o.Set("phone", js(env, c.phone));
        o.Set("gmsPublishPhone", js(env, c.gmsPublishPhone));
        o.Set("createdAt", date(env, c.createdAt));
        o.Set("updatedAt", date(env, c.updatedAt));
        o.Set("deletedAt", date(env, c.deletedAt));
        return o;
    }

    Napi::Object toJs(Napi::Env env, const user::UserRole& r)
    {
        Napi::Object o = Napi::Object::New(env);
        o.Set("id", js(env, r.id));
        o.Set("userId", js(env, r.userId));
        o.Set("role", js(env, r.role));
        o.Set("visibleCreationGroups", js(env, r.visibleCreationGroups));
        o.Set("supportDuty", js(env, r.supportDuty));
        o.Set("handledCreationGroups", js(env, r.handledCreationGroups));
        o.Set("handledSupportGroups", js(env, r.handledSupportGroups));
        o.Set("createdAt", date(env, r.createdAt));
        o.Set("updatedAt", date(env, r.updatedAt));
        return o;
    }

    Napi::Object toJs(Napi::Env env, const community::Community& c)
    {
        Napi::Object o = Napi::Object::New(env);
        o.Set("id", js(env, c.id));
        o.Set("foreign", js(env, c.foreign));
        o.Set("name", js(env, c.name));
        o.Set("description", js(env, c.description));
        o.Set("url", js(env, c.url));
        o.Set("creationDate", date(env, c.creationDate));
        o.Set("communityUuid", js(env, c.communityUuid));
        o.Set("authenticatedAt", date(env, c.authenticatedAt));
        o.Set("hieroTopicId", js(env, c.hieroTopicId));
        o.Set("verifiedAt", date(env, c.verifiedAt));
        return o;
    }

} // namespace gradido

#endif // HAVE_TRILOGY
