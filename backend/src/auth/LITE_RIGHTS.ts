// AI-GENERATED — not an architecture reference
import { RIGHTS } from './RIGHTS'

/**
 * What a device may do on its long-lived sign-in ("Angemeldet bleiben", Bernd 04.12.2026): the
 * harmless part of the wallet -- reading, chatting, matching, the circles, the support, creating.
 * What moves Gradido, shows GDT, changes how the account is reached or signed into, or belongs to
 * the moderation asks for the password first: the wallet confirms it and goes on with a session of
 * the usual kind (isAuthorized throws PASSWORD_CONFIRMATION_REQUIRED for a right left off here).
 *
 * ⛔ An ALLOW-list, unlike RESTRICTED_WHILE_UNCONFIRMED and RESTRICTED_FOR_PROJECT_ACCOUNT: the
 * device holder here need not be the member. A right forgotten here costs a password prompt; a
 * right forgotten on a deny-list would hand a stranger with the device whatever came next. A new
 * right is therefore refused on this sign-in until it is written down here.
 *
 * Left off on purpose, of the member's own rights: SEND_COINS, CREATE_TRANSACTION_LINK and
 * DELETE_TRANSACTION_LINK (a link holds Gradido), LIST_TRANSACTION_LINKS (the list carries every
 * open link with its code: whoever reads it redeems the Gradido), MANAGE_OWN_THANK_YOU_CARD (a
 * card pays), GDT_BALANCE and LIST_GDT_ENTRIES, MANAGE_OWN_EMAIL, GUARANTOR_CODE,
 * DECLARE_PROJECT_ACCOUNT, START_LITE_SESSION, MANAGE_OWN_AVATAR (another face could deceive the
 * member's contacts, Bernd 05.12.2026). The password itself is changed through UPDATE_USER_INFOS,
 * which asks for the old one; its resolver refuses it on this sign-in all the same
 * (`context.liteSession`). The wallet asks for the password before any page of its settings as
 * well (routes/guards.js), the rest of UPDATE_USER_INFOS stays here for what lies outside them:
 * the eye over the balance, the language switch, the visibility saved with a matching entry.
 * Receiving stays: a link, a link of another community, a card payment all bring Gradido to the
 * member.
 *
 * The moderation's numbers at "Admin" are no right of their own: MODERATION_WAITING counts by the
 * role of the member, not by this list (ModerationWaitingResolver).
 */
export const LITE_RIGHTS = new Set<RIGHTS>([
  RIGHTS.VERIFY_LOGIN,
  RIGHTS.LOGOUT,
  RIGHTS.USER,
  RIGHTS.CHECK_USERNAME,
  RIGHTS.UPDATE_USER_INFOS,
  RIGHTS.VIEW_OWN_USER_CONTACT,
  RIGHTS.SUBSCRIBE_NEWSLETTER,
  RIGHTS.UNSUBSCRIBE_NEWSLETTER,
  RIGHTS.COMMUNITY_STATISTICS,
  RIGHTS.PROJECT_BRANDING_VIEW,
  RIGHTS.SEARCH_ADMIN_USERS,
  RIGHTS.MODERATION_WAITING,
  // the account
  RIGHTS.BALANCE,
  RIGHTS.TRANSACTION_LIST,
  RIGHTS.TRANSACTION_PICTURE,
  RIGHTS.THANK_YOU_GREETING_PICTURE,
  RIGHTS.REACT_TO_TRANSACTION,
  RIGHTS.REDEEM_TRANSACTION_LINK,
  RIGHTS.DISBURSE_TRANSACTION_LINK,
  RIGHTS.RECEIVE_THANK_YOU_CARD_PAYMENT,
  RIGHTS.SHOW_FRIENDS,
  // creating
  RIGHTS.CREATE_CONTRIBUTION,
  RIGHTS.UPDATE_CONTRIBUTION,
  RIGHTS.DELETE_CONTRIBUTION,
  RIGHTS.LIST_CONTRIBUTIONS,
  RIGHTS.LIST_ALL_CONTRIBUTIONS,
  RIGHTS.LIST_CONTRIBUTION_LINKS,
  RIGHTS.CREATE_CONTRIBUTION_MESSAGE,
  RIGHTS.LIST_ALL_CONTRIBUTION_MESSAGES,
  RIGHTS.OPEN_CREATIONS,
  RIGHTS.FIRST_CREATION,
  RIGHTS.REQUEST_CREATION_RIGHT,
  RIGHTS.LIST_CREATION_GROUPS,
  RIGHTS.MANAGE_OWN_CREATION_GROUPS,
  // contacts, chat, support
  RIGHTS.MANAGE_OWN_CONTACTS,
  RIGHTS.READ_OWN_CHAT,
  RIGHTS.SEND_CHAT_MESSAGE,
  RIGHTS.MANAGE_CHAT_GROUPS,
  RIGHTS.USE_SUPPORT_TICKETS,
  // matching and the circles
  RIGHTS.CREATE_MATCHING_ENTRY,
  RIGHTS.UPDATE_MATCHING_ENTRY,
  RIGHTS.DELETE_MATCHING_ENTRY,
  RIGHTS.LIST_MATCHING_ENTRY,
  RIGHTS.GMS_USER_PLAYGROUND,
  RIGHTS.HUMHUB_AUTO_LOGIN,
  RIGHTS.LIST_HUMHUB_SPACES,
])
