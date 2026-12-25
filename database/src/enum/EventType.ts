export enum EventType {
  // TODO CONTRIBUTION_CONFIRM = 'CONTRIBUTION_CONFIRM',
  ADMIN_CONTRIBUTION_CONFIRM = 'ADMIN_CONTRIBUTION_CONFIRM',
  ADMIN_CONTRIBUTION_CREATE = 'ADMIN_CONTRIBUTION_CREATE',
  ADMIN_CONTRIBUTION_DELETE = 'ADMIN_CONTRIBUTION_DELETE',
  ADMIN_CONTRIBUTION_DENY = 'ADMIN_CONTRIBUTION_DENY',
  ADMIN_CONTRIBUTION_UPDATE = 'ADMIN_CONTRIBUTION_UPDATE',
  ADMIN_CONTRIBUTION_LINK_CREATE = 'ADMIN_CONTRIBUTION_LINK_CREATE',
  ADMIN_CONTRIBUTION_LINK_DELETE = 'ADMIN_CONTRIBUTION_LINK_DELETE',
  ADMIN_CONTRIBUTION_LINK_UPDATE = 'ADMIN_CONTRIBUTION_LINK_UPDATE',
  ADMIN_CONTRIBUTION_MESSAGE_CREATE = 'ADMIN_CONTRIBUTION_MESSAGE_CREATE',
  ADMIN_USER_DELETE = 'ADMIN_USER_DELETE',
  ADMIN_USER_UNDELETE = 'ADMIN_USER_UNDELETE',
  ADMIN_USER_ROLE_SET = 'ADMIN_USER_ROLE_SET',
  // ES-021: an administrator switched an account's creation right on or off.
  ADMIN_USER_CREATION_ALLOWED_SET = 'ADMIN_USER_CREATION_ALLOWED_SET',
  // Support-Anfragen K6: an administrator set or took away a moderator's tick "may handle support
  // requests". Affected = the moderator, acting = the administrator.
  ADMIN_USER_SUPPORT_DUTY_SET = 'ADMIN_USER_SUPPORT_DUTY_SET',
  ADMIN_USER_SALUTATION_SET = 'ADMIN_USER_SALUTATION_SET',
  // An administrator opened a member's matching map to look at -- or a moderator of the support, with
  // the member's leave: written before the GMS is asked for the key, so one that never came leaves
  // an event as well, and none is given out without. Affected = the member, acting = who looks.
  ADMIN_USER_MATCHING_VIEW = 'ADMIN_USER_MATCHING_VIEW',
  // A member let the support look at their matching with a request, or took that back: when they
  // consented stays on record after the request is closed. Affected and acting = the member.
  SUPPORT_MATCHING_ALLOW = 'SUPPORT_MATCHING_ALLOW',
  SUPPORT_MATCHING_WITHDRAW = 'SUPPORT_MATCHING_WITHDRAW',
  // The community figures (the admin's start page): four moments no other table records. Account
  // numbers and time only, as every event here -- never a text, a code or a room name.
  // The first message of a conversation, sent from the map profile ("say hello"): affected and
  // acting = the sender, involved = the recipient where they are a member here (none across the
  // border).
  CHAT_HELLO_SEND = 'CHAT_HELLO_SEND',
  // A video room handed out -- for a call started, or ahead of one as the wallet's gear opens, and
  // anew for each server chosen there: a room, not a call. Affected and acting = the member.
  CHAT_VIDEO_ROOM_CREATE = 'CHAT_VIDEO_ROOM_CREATE',
  // A table code minted for the page "show it to your friends", which shows it or hands it to the
  // form of a guest without a phone: affected and acting = the member whose code it is.
  GUARANTOR_CODE_SHOW = 'GUARANTOR_CODE_SHOW',
  // An account registered over an event link: the registration noted the entry the link offered
  // (event_matching_entries), whose row is gone once the address is confirmed. Affected and
  // acting = the new account.
  EVENT_MATCHING_ENTRY_NOTE = 'EVENT_MATCHING_ENTRY_NOTE',
  CONTRIBUTION_CREATE = 'CONTRIBUTION_CREATE',
  CONTRIBUTION_DELETE = 'CONTRIBUTION_DELETE',
  CONTRIBUTION_UPDATE = 'CONTRIBUTION_UPDATE',
  CONTRIBUTION_MESSAGE_CREATE = 'CONTRIBUTION_MESSAGE_CREATE',
  CONTRIBUTION_LINK_REDEEM = 'CONTRIBUTION_LINK_REDEEM',
  EMAIL_ACCOUNT_MULTIREGISTRATION = 'EMAIL_ACCOUNT_MULTIREGISTRATION',
  EMAIL_ADMIN_CONFIRMATION = 'EMAIL_ADMIN_CONFIRMATION',
  EMAIL_CHANGE_CONFIRMED = 'EMAIL_CHANGE_CONFIRMED',
  EMAIL_CHANGE_REQUEST = 'EMAIL_CHANGE_REQUEST',
  EMAIL_CONFIRMATION = 'EMAIL_CONFIRMATION',
  EMAIL_FORGOT_PASSWORD = 'EMAIL_FORGOT_PASSWORD',
  // The first creation (ES-002..ES-019). SKIP is the only trace of a skipped window (the
  // state table holds no row for it); the other three are the outcomes of one process.
  FIRST_CREATION_SKIP = 'FIRST_CREATION_SKIP',
  FIRST_CREATION_DONE = 'FIRST_CREATION_DONE',
  FIRST_CREATION_REVIEW = 'FIRST_CREATION_REVIEW',
  FIRST_CREATION_UNBOOKED = 'FIRST_CREATION_UNBOOKED',
  FIRST_CREATION_TEST = 'FIRST_CREATION_TEST',
  // ES-021: the holder declared the account a project account (creation off), and the
  // holder asked for the creation right back. The second one is also the rate limit of
  // the support mail — one request per day, read from here.
  PROJECT_ACCOUNT_DECLARE = 'PROJECT_ACCOUNT_DECLARE',
  CREATION_RIGHT_REQUEST = 'CREATION_RIGHT_REQUEST',
  NEWSLETTER_SUBSCRIBE = 'NEWSLETTER_SUBSCRIBE',
  NEWSLETTER_UNSUBSCRIBE = 'NEWSLETTER_UNSUBSCRIBE',
  TRANSACTION_SEND = 'TRANSACTION_SEND',
  TRANSACTION_RECEIVE = 'TRANSACTION_RECEIVE',
  TRANSACTION_LINK_CREATE = 'TRANSACTION_LINK_CREATE',
  TRANSACTION_LINK_DELETE = 'TRANSACTION_LINK_DELETE',
  TRANSACTION_LINK_REDEEM = 'TRANSACTION_LINK_REDEEM',
  USER_ACTIVATE_ACCOUNT = 'ACTIVATE_ACCOUNT',
  USER_INFO_UPDATE = 'USER_INFO_UPDATE',
  USER_LOGIN = 'USER_LOGIN',
  USER_LOGOUT = 'USER_LOGOUT',
  USER_REGISTER = 'USER_REGISTER',
  USER_REGISTER_ASSISTED = 'USER_REGISTER_ASSISTED',
  USER_REGISTER_GUARANTOR = 'USER_REGISTER_GUARANTOR',
  USER_REGISTER_REDEEM = 'USER_REGISTER_REDEEM',
  // VISIT_GRADIDO = 'VISIT_GRADIDO',
  // VERIFY_REDEEM = 'VERIFY_REDEEM',
  // INACTIVE_ACCOUNT = 'INACTIVE_ACCOUNT',
  // CONFIRM_EMAIL = 'CONFIRM_EMAIL',
  // REGISTER_EMAIL_KLICKTIPP = 'REGISTER_EMAIL_KLICKTIPP',
  // REDEEM_LOGIN = 'REDEEM_LOGIN',
  // SEND_FORGOT_PASSWORD_EMAIL = 'SEND_FORGOT_PASSWORD_EMAIL',
  // PASSWORD_CHANGE = 'PASSWORD_CHANGE',
  // SEND_TRANSACTION_SEND_EMAIL = 'SEND_TRANSACTION_SEND_EMAIL',
  // SEND_TRANSACTION_RECEIVE_EMAIL = 'SEND_TRANSACTION_RECEIVE_EMAIL',
  // TRANSACTION_SEND_REDEEM = 'TRANSACTION_SEND_REDEEM',
  // TRANSACTION_REPEATE_REDEEM = 'TRANSACTION_REPEATE_REDEEM',
  // TRANSACTION_CREATION = 'TRANSACTION_CREATION',
  // TRANSACTION_RECEIVE_REDEEM = 'TRANSACTION_RECEIVE_REDEEM',
  // SEND_TRANSACTION_LINK_REDEEM_EMAIL = 'SEND_TRANSACTION_LINK_REDEEM_EMAIL',
  // SEND_ADDED_CONTRIBUTION_EMAIL = 'SEND_ADDED_CONTRIBUTION_EMAIL',
  // SEND_CONTRIBUTION_CONFIRM_EMAIL = 'SEND_CONTRIBUTION_CONFIRM_EMAIL',
  // CONTRIBUTION_LINK_ACTIVATE_REDEEM = 'CONTRIBUTION_LINK_ACTIVATE_REDEEM',
  // USER_CREATE_CONTRIBUTION_MESSAGE = 'USER_CREATE_CONTRIBUTION_MESSAGE',
  // ADMIN_CREATE_CONTRIBUTION_MESSAGE = 'ADMIN_CREATE_CONTRIBUTION_MESSAGE',
  // DELETE_USER = 'DELETE_USER',
  // UNDELETE_USER = 'UNDELETE_USER',
  // CHANGE_USER_ROLE = 'CHANGE_USER_ROLE',
}
