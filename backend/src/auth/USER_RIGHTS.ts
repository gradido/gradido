import { RIGHTS } from './RIGHTS'

export const USER_RIGHTS = [
  RIGHTS.CHECK_USERNAME,
  RIGHTS.VERIFY_LOGIN,
  RIGHTS.BALANCE,
  RIGHTS.LIST_GDT_ENTRIES,
  RIGHTS.UNSUBSCRIBE_NEWSLETTER,
  RIGHTS.SUBSCRIBE_NEWSLETTER,
  RIGHTS.TRANSACTION_LIST,
  RIGHTS.SEND_COINS,
  RIGHTS.LOGOUT,
  RIGHTS.UPDATE_USER_INFOS,
  RIGHTS.CREATE_TRANSACTION_LINK,
  RIGHTS.DELETE_TRANSACTION_LINK,
  RIGHTS.REDEEM_TRANSACTION_LINK,
  RIGHTS.DISBURSE_TRANSACTION_LINK,
  RIGHTS.LIST_TRANSACTION_LINKS,
  RIGHTS.GDT_BALANCE,
  RIGHTS.CREATE_CONTRIBUTION,
  RIGHTS.DELETE_CONTRIBUTION,
  RIGHTS.LIST_CONTRIBUTIONS,
  RIGHTS.LIST_ALL_CONTRIBUTIONS,
  RIGHTS.UPDATE_CONTRIBUTION,
  RIGHTS.SEARCH_ADMIN_USERS,
  RIGHTS.LIST_CONTRIBUTION_LINKS,
  RIGHTS.COMMUNITY_STATISTICS,
  RIGHTS.CREATE_CONTRIBUTION_MESSAGE,
  RIGHTS.LIST_ALL_CONTRIBUTION_MESSAGES,
  RIGHTS.USE_SUPPORT_TICKETS,
  RIGHTS.OPEN_CREATIONS,
  RIGHTS.USER,
  RIGHTS.GMS_USER_PLAYGROUND,
  // Every member gets these four with the resolver. What they reach is their own
  // entries and nothing else: each call filters on the caller's user id.
  RIGHTS.CREATE_MATCHING_ENTRY,
  RIGHTS.UPDATE_MATCHING_ENTRY,
  RIGHTS.DELETE_MATCHING_ENTRY,
  RIGHTS.LIST_MATCHING_ENTRY,
  RIGHTS.HUMHUB_AUTO_LOGIN,
  RIGHTS.PROJECT_BRANDING_VIEW,
  RIGHTS.LIST_HUMHUB_SPACES,
  // The member's OWN address (the wallet reads it through verifyLogin). Somebody else's
  // is VIEW_USER_CONTACT, which is moderation only: it stood here until 11.09.2026 and let
  // every member read the address of anybody they could reach through a User - a
  // counterparty, a contact, the creator of a link.
  RIGHTS.VIEW_OWN_USER_CONTACT,
  RIGHTS.LIST_CREATION_GROUPS,
  RIGHTS.MANAGE_OWN_CREATION_GROUPS,
  // One right for the whole of "paying with a printed card", because every call it
  // guards reaches the caller's own settings and the caller's own cards, nothing else.
  // ⚠️ Taking a payment is NOT behind this right: there the RECIPIENT is the one who is
  // logged in, and the card is authorised by its code plus its PIN.
  RIGHTS.MANAGE_OWN_THANK_YOU_CARD,
  // Taking a card payment is a separate right from managing one's own card, because it
  // is the other side of the counter: here the caller is the RECIPIENT, and what
  // authorises the payment is the card's code plus its PIN, not this right. Separate so
  // that it can be taken away on its own.
  RIGHTS.RECEIVE_THANK_YOU_CARD_PAYMENT,
  // Asking for a new address, cancelling that request and seeing whether one is pending -
  // one right, because every call reaches the caller's own contact rows and nothing else.
  RIGHTS.MANAGE_OWN_EMAIL,
  // Seeing the picture of a greeting one made or accepted. Not on any RESTRICTED_* list: an
  // unconfirmed account and a project account are shown what they were sent like anybody else.
  RIGHTS.THANK_YOU_GREETING_PICTURE,
  // Seeing the photo of a transfer one sent or received, through one's own booking row. Not on
  // any RESTRICTED_* list, like the picture of a greeting.
  RIGHTS.TRANSACTION_PICTURE,
  // A reaction to a transfer one received. On RESTRICTED_WHILE_UNCONFIRMED, like a reaction to
  // a chat message (SEND_CHAT_MESSAGE): the sender sees it.
  RIGHTS.REACT_TO_TRANSACTION,
  // The contact list is a view on the caller's own bookings and conversations, the hearts
  // are the caller's own rows; there is nothing here that reaches anybody else's data.
  RIGHTS.MANAGE_OWN_CONTACTS,
  // Reading what was written to the caller, marking it read and muting a conversation. Not on
  // any RESTRICTED_* list: an unconfirmed account and a project account read what they were
  // sent like anybody else, and may ask for quiet; the two things written are marks on the
  // caller's own member row, the read pointer and the mute mark.
  RIGHTS.READ_OWN_CHAT,
  // Writing a chat message. On RESTRICTED_WHILE_UNCONFIRMED, like SEND_COINS for the form
  // "send an e-mail": it acts outward. Not on RESTRICTED_FOR_PROJECT_ACCOUNT -- a project
  // account does not create (ES-021), and it writes like anybody else.
  RIGHTS.SEND_CHAT_MESSAGE,
  // Opening and running a chat group (P5). On RESTRICTED_WHILE_UNCONFIRMED: taking somebody in
  // sends them a mail. Not on RESTRICTED_FOR_PROJECT_ACCOUNT, as writing is not.
  RIGHTS.MANAGE_CHAT_GROUPS,
  // The first creation: status, submit and skip all act on the caller's own process. Also
  // on RESTRICTED_WHILE_UNCONFIRMED: inside the 24-hour window (EM-013) it is open, after
  // it the whole window closes with the other value-creating rights.
  RIGHTS.FIRST_CREATION,
  // Reading one's own referral trace. Not on any RESTRICTED_* list: it writes nothing and
  // reaches nobody else's data, so there is nothing an unconfirmed or a project account
  // could do with it that anybody else could not.
  RIGHTS.SHOW_FRIENDS,
  // The guarantor code: minted in the caller's own name only, the query takes no argument.
  RIGHTS.GUARANTOR_CODE,
  // ES-021: both reach the caller's own account and nothing else. Neither is on
  // RESTRICTED_FOR_PROJECT_ACCOUNT — the way back (a request to the support) has to stay
  // open to the very account that is locked out of creating.
  RIGHTS.DECLARE_PROJECT_ACCOUNT,
  RIGHTS.REQUEST_CREATION_RIGHT,
  // Every wallet asks it with the chat's beat; whoever moderates nothing gets null. On no
  // RESTRICTED_* list: refused, it would write a 401 into the log at every beat of the account.
  RIGHTS.MODERATION_WAITING,
  RIGHTS.START_LITE_SESSION,
  // One's own picture: the caller's own row and nothing else. Not on any RESTRICTED_* list, as
  // UPDATE_USER_INFOS, which carried it until 05.12.2026, is not.
  RIGHTS.MANAGE_OWN_AVATAR,
]
