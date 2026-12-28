export enum RIGHTS {
  // Inalienable
  LOGIN = 'LOGIN',
  COMMUNITIES = 'COMMUNITIES',
  CREATE_USER = 'CREATE_USER',
  SEND_RESET_PASSWORD_EMAIL = 'SEND_RESET_PASSWORD_EMAIL',
  SET_PASSWORD = 'SET_PASSWORD',
  QUERY_TRANSACTION_LINK = 'QUERY_TRANSACTION_LINK',
  QUERY_OPT_IN = 'QUERY_OPT_IN',
  PROJECT_BRANDING_BANNER = 'PROJECT_BRANDING_BANNER',
  // Both arrive from a mail link, so nobody is logged in; the code is what authorises.
  CONFIRM_EMAIL_CHANGE = 'CONFIRM_EMAIL_CHANGE',
  REVOKE_EMAIL_CHANGE = 'REVOKE_EMAIL_CHANGE',
  // Assisted registration (EM-013): the guest's confirm-only link arrives from a mail
  // before anybody can be logged in — the confirmation code authorises.
  CONFIRM_EMAIL = 'CONFIRM_EMAIL',
  // User
  CHECK_USERNAME = 'CHECK_USERNAME',
  VERIFY_LOGIN = 'VERIFY_LOGIN',
  BALANCE = 'BALANCE',
  LIST_GDT_ENTRIES = 'LIST_GDT_ENTRIES',
  UNSUBSCRIBE_NEWSLETTER = 'UNSUBSCRIBE_NEWSLETTER',
  SUBSCRIBE_NEWSLETTER = 'SUBSCRIBE_NEWSLETTER',
  TRANSACTION_LIST = 'TRANSACTION_LIST',
  SEND_COINS = 'SEND_COINS',
  LOGOUT = 'LOGOUT',
  UPDATE_USER_INFOS = 'UPDATE_USER_INFOS',
  CREATE_TRANSACTION_LINK = 'CREATE_TRANSACTION_LINK',
  DELETE_TRANSACTION_LINK = 'DELETE_TRANSACTION_LINK',
  REDEEM_TRANSACTION_LINK = 'REDEEM_TRANSACTION_LINK',
  DISBURSE_TRANSACTION_LINK = 'DISBURSE_TRANSACTION_LINK',
  LIST_TRANSACTION_LINKS = 'LIST_TRANSACTION_LINKS',
  GDT_BALANCE = 'GDT_BALANCE',
  CREATE_CONTRIBUTION = 'CREATE_CONTRIBUTION',
  DELETE_CONTRIBUTION = 'DELETE_CONTRIBUTION',
  LIST_CONTRIBUTIONS = 'LIST_CONTRIBUTIONS',
  LIST_ALL_CONTRIBUTIONS = 'LIST_ALL_CONTRIBUTIONS',
  UPDATE_CONTRIBUTION = 'UPDATE_CONTRIBUTION',
  LIST_CONTRIBUTION_LINKS = 'LIST_CONTRIBUTION_LINKS',
  COMMUNITY_STATISTICS = 'COMMUNITY_STATISTICS',
  SEARCH_ADMIN_USERS = 'SEARCH_ADMIN_USERS',
  CREATE_CONTRIBUTION_MESSAGE = 'CREATE_CONTRIBUTION_MESSAGE',
  LIST_ALL_CONTRIBUTION_MESSAGES = 'LIST_ALL_CONTRIBUTION_MESSAGES',
  OPEN_CREATIONS = 'OPEN_CREATIONS',
  USER = 'USER',
  GMS_USER_PLAYGROUND = 'GMS_USER_PLAYGROUND',
  CREATE_MATCHING_ENTRY = 'CREATE_MATCHING_ENTRY',
  UPDATE_MATCHING_ENTRY = 'UPDATE_MATCHING_ENTRY',
  DELETE_MATCHING_ENTRY = 'DELETE_MATCHING_ENTRY',
  LIST_MATCHING_ENTRY = 'LIST_MATCHING_ENTRY',
  HUMHUB_AUTO_LOGIN = 'HUMHUB_AUTO_LOGIN',
  PROJECT_BRANDING_VIEW = 'PROJECT_BRANDING_VIEW',
  LIST_HUMHUB_SPACES = 'LIST_HUMHUB_SPACES',
  VIEW_OWN_USER_CONTACT = 'VIEW_OWN_USER_CONTACT',
  LIST_CREATION_GROUPS = 'LIST_CREATION_GROUPS',
  MANAGE_OWN_CREATION_GROUPS = 'MANAGE_OWN_CREATION_GROUPS',
  MANAGE_OWN_THANK_YOU_CARD = 'MANAGE_OWN_THANK_YOU_CARD',
  RECEIVE_THANK_YOU_CARD_PAYMENT = 'RECEIVE_THANK_YOU_CARD_PAYMENT',
  MANAGE_OWN_EMAIL = 'MANAGE_OWN_EMAIL',
  // The picture of a thank-you greeting that carries a photo: its small rendition, for the
  // member who made the link and for the member who accepted it -- by the link's id, and the
  // link's own row says who the two are (TransactionLinkResolver.thankYouGreetingPicture).
  // Adding a picture is not behind it: that is CREATE_TRANSACTION_LINK's.
  THANK_YOU_GREETING_PICTURE = 'THANK_YOU_GREETING_PICTURE',
  // The photo a member sent with a transfer, for the two the booking is between -- by the id
  // of the caller's OWN booking row, and that row says so
  // (TransactionResolver.transactionPicture). Adding a picture is not behind it: that is
  // SEND_COINS's.
  TRANSACTION_PICTURE = 'TRANSACTION_PICTURE',
  // Answering a transfer with an emoji (setTransactionReaction): the recipient's, by the id of
  // their own RECEIVE row -- and that row says so. Acts outward, as a chat message does: the
  // sender sees it, and the first reaction to a transfer mails them (W1), unless they muted
  // the conversation; another emoji and a reaction taken back stay silent. Reading a reaction
  // is not behind it: it comes with the booking list.
  REACT_TO_TRANSACTION = 'REACT_TO_TRANSACTION',
  // Moderator
  SEARCH_USERS = 'SEARCH_USERS',
  ADMIN_CREATE_CONTRIBUTION = 'ADMIN_CREATE_CONTRIBUTION',
  ADMIN_UPDATE_CONTRIBUTION = 'ADMIN_UPDATE_CONTRIBUTION',
  ADMIN_DELETE_CONTRIBUTION = 'ADMIN_DELETE_CONTRIBUTION',
  ADMIN_LIST_CONTRIBUTIONS = 'ADMIN_LIST_CONTRIBUTIONS',
  CONFIRM_CONTRIBUTION = 'CONFIRM_CONTRIBUTION',
  SEND_ACTIVATION_EMAIL = 'SEND_ACTIVATION_EMAIL',
  LIST_TRANSACTION_LINKS_ADMIN = 'LIST_TRANSACTION_LINKS_ADMIN',
  CREATE_CONTRIBUTION_LINK = 'CREATE_CONTRIBUTION_LINK',
  DELETE_CONTRIBUTION_LINK = 'DELETE_CONTRIBUTION_LINK',
  UPDATE_CONTRIBUTION_LINK = 'UPDATE_CONTRIBUTION_LINK',
  ADMIN_CREATE_CONTRIBUTION_MESSAGE = 'ADMIN_CREATE_CONTRIBUTION_MESSAGE',
  MODERATOR_UPDATE_CONTRIBUTION_MEMO = 'MODERATOR_UPDATE_CONTRIBUTION_MEMO',
  DENY_CONTRIBUTION = 'DENY_CONTRIBUTION',
  ADMIN_OPEN_CREATIONS = 'ADMIN_OPEN_CREATIONS',
  // The figures of the admin's start page (communityFigures). Moderation only: they are sums,
  // but over windows the caller chooses to the millisecond, so two calls minutes apart tell
  // whether one observed person signed in, deleted their account or had a first creation sent
  // to review. ⛔ Not in USER_RIGHTS; communityStatistics (totals only) stays there.
  COMMUNITY_FIGURES = 'COMMUNITY_FIGURES',
  ADMIN_LIST_ALL_CONTRIBUTION_MESSAGES = 'ADMIN_LIST_ALL_CONTRIBUTION_MESSAGES',
  VIEW_USER_CONTACT = 'VIEW_USER_CONTACT',
  MANAGE_USER_CREATION_GROUPS = 'MANAGE_USER_CREATION_GROUPS',
  VIEW_USER_SALUTATION = 'VIEW_USER_SALUTATION',
  // Reading a member's real first and last name off the shared User type. Moderation
  // only, plus the member themselves -- the owner exception is spelled out in the field
  // resolver, not modelled as a second right (NU-019). ⛔ Never add this to USER_RIGHTS:
  // a guard whose key everybody holds guards nothing, which is exactly what happened to
  // VIEW_USER_CONTACT next door until it left USER_RIGHTS on 11.09.2026.
  VIEW_USER_REAL_NAME = 'VIEW_USER_REAL_NAME',
  // Which address the GDT server knows a member by, and whether a change is pending - the
  // support needs it to merge addresses on the GDT server by hand.
  VIEW_USER_EMAIL_STATUS = 'VIEW_USER_EMAIL_STATUS',
  // The moderation's remark on a member (Bernd, 28.10.2026, UserRemarkResolver): reading it and
  // writing it, one right for both -- every moderator reads and writes the same remark. ⛔ Never in
  // USER_RIGHTS: the member it is about must not read it, in the wallet or anywhere else.
  MANAGE_USER_REMARKS = 'MANAGE_USER_REMARKS',
  // "Meine Gruppen" (MG1, UserCreationGroupResolver): reading and saving the creation groups the
  // caller handles themself. Every call reaches the caller's own role row and nothing else -- no
  // operation takes a member.
  HANDLED_CREATION_GROUPS = 'HANDLED_CREATION_GROUPS',
  // The contact list and the hearts on it -- one right, because every call reaches the
  // caller's own bookings, conversations and favourites, nothing else.
  MANAGE_OWN_CONTACTS = 'MANAGE_OWN_CONTACTS',
  // Asking the support (SUA-001, SupportTicketResolver): filing a request, reading one's own
  // requests and their threads, writing in them and closing them. Every call reaches the caller's
  // own requests and nothing else -- no operation takes a member. On neither restriction list
  // (SUA-016): a project account comes back to creating only through the support, and an account
  // whose address is not confirmed may ask why the mail does not arrive.
  USE_SUPPORT_TICKETS = 'USE_SUPPORT_TICKETS',
  // The moderation's side of the support (SUA-005, SupportTicketModerationResolver): the list of the
  // requests and their threads, the internal notes in them. Every call reaches what the caller's
  // creation groups cover and no other request (describeModeratorCreationGroups), and never the
  // caller's own request: there they are the member. In ADMIN_RIGHTS, and for a moderator or
  // KI-moderator only with the tick "may handle support requests" (K6, SUA-025, roleOfHolder).
  // ⛔ Never in a member's set -- the member must not read the notes on their request.
  MANAGE_SUPPORT_TICKETS = 'MANAGE_SUPPORT_TICKETS',
  // Whether the members of this community file support requests in the wallet (K5, SUA-019): the
  // switch on the admin's support page. ⛔ Administrator list only, and not COMMUNITY_UPDATE --
  // that one the DLT connector holds as well.
  SET_SUPPORT_TICKETS_ACTIVE = 'SET_SUPPORT_TICKETS_ACTIVE',
  // The tick "may handle support requests" on a moderator (K6, SUA-025): setting it, and reading it
  // in the member search. ⛔ Administrator list only: the tick gives a member a right, as a role does.
  SET_SUPPORT_DUTY = 'SET_SUPPORT_DUTY',
  // The chat (E-023): reading the messages of a conversation the caller is a member of, and
  // writing two marks on the caller's own member row in it -- the read pointer and the mute
  // mark (E-024). It reaches no conversation the caller is not in -- ChatResolver finds the
  // conversation by the pair of the caller and the other member, ChatGroupResolver a group by
  // the caller's own member row in it (P5). Leaving a group, which takes out that row and no
  // other, is under this key as well.
  READ_OWN_CHAT = 'READ_OWN_CHAT',
  // Writing a chat message to ONE other member, here or in another community. It acts
  // outward -- the counterpart of SEND_COINS, which guards the form "send an e-mail" -- and so
  // it is on RESTRICTED_WHILE_UNCONFIRMED as well.
  SEND_CHAT_MESSAGE = 'SEND_CHAT_MESSAGE',
  // Opening a chat group and running it (P5): taking members in -- each gets a mail --, taking
  // them out, naming moderators, renaming. What a member may do in a given group, their role
  // there decides (ChatGroup.logic.ts); this key only says that the account may do it at all.
  // Leaving a group is not behind it: that is READ_OWN_CHAT's, like the mute mark.
  MANAGE_CHAT_GROUPS = 'MANAGE_CHAT_GROUPS',
  // The first creation (ES-002..ES-011): reading one's own state, saving one's own
  // entries, skipping the window. Every call reaches the caller's own process only; the
  // confirmation in the SIGNER's name happens inside the interaction, not behind this key.
  FIRST_CREATION = 'FIRST_CREATION',
  // "Show it to your friends" (ZE-005): who brought the caller here, and who arrived over
  // them last. Reading only, and only about the caller - the query takes no argument.
  SHOW_FRIENDS = 'SHOW_FRIENDS',
  // The guarantor code (E-017): a fresh signed code for the caller's own card, so that a guest
  // who scans it may choose a password at once. It vouches for somebody - see
  // RESTRICTED_WHILE_UNCONFIRMED.
  GUARANTOR_CODE = 'GUARANTOR_CODE',
  // ES-021, the project account. Both act on the caller's OWN account only: declaring it a
  // project account (switches creation off, at once) and asking for the creation right
  // back (a mail to the support — it switches nothing; an administrator does that).
  DECLARE_PROJECT_ACCOUNT = 'DECLARE_PROJECT_ACCOUNT',
  REQUEST_CREATION_RIGHT = 'REQUEST_CREATION_RIGHT',
  // "Meine Gruppen" (MG3): the two numbers at "Admin" in the wallet's menu
  // (ModerationWaitingResolver). Every wallet asks for them with the chat's beat, and whoever
  // moderates nothing gets null without a count: what may be counted, the role's own rights
  // decide (ADMIN_LIST_CONTRIBUTIONS, MANAGE_SUPPORT_TICKETS), not this key.
  MODERATION_WAITING = 'MODERATION_WAITING',
  // "Angemeldet bleiben" (Bernd 04.12.2026): the long-lived sign-in of the device the member signs
  // in on (LiteSession.ts). Not on LITE_RIGHTS: only a sign-in with the password starts one.
  START_LITE_SESSION = 'START_LITE_SESSION',
  // Setting or removing one's own picture (setUserAvatar, removeUserAvatar). A right of its own,
  // apart from UPDATE_USER_INFOS, so that the long-lived sign-in can leave it to the password
  // (Bernd 05.12.2026): whoever holds the device must not give the member another face.
  MANAGE_OWN_AVATAR = 'MANAGE_OWN_AVATAR',
  // Moderator AI
  AI_SEND_MESSAGE = 'AI_SEND_MESSAGE',
  SET_USER_SALUTATION = 'SET_USER_SALUTATION',
  // Admin
  SET_USER_ROLE = 'SET_USER_ROLE',
  DELETE_USER = 'DELETE_USER',
  UNDELETE_USER = 'UNDELETE_USER',
  COMMUNITY_UPDATE = 'COMMUNITY_UPDATE',
  COMMUNITY_WITH_API_KEYS = 'COMMUNITY_WITH_API_KEYS',
  PROJECT_BRANDING_MUTATE = 'PROJECT_BRANDING_MUTATE',
  AI_SETTINGS = 'AI_SETTINGS',
  MANAGE_CREATION_GROUPS = 'MANAGE_CREATION_GROUPS',
  SET_MODERATOR_CREATION_GROUP_SCOPE = 'SET_MODERATOR_CREATION_GROUP_SCOPE',
  // Correcting a typo in an address that was NEVER confirmed (the member cannot reach the
  // account to do it themselves). Writes on somebody else's contact row - admin only.
  ADMIN_REPLACE_UNCONFIRMED_EMAIL = 'ADMIN_REPLACE_UNCONFIRMED_EMAIL',
  // ES-014: the function-test area. Reopening one's OWN first-creation window on an
  // account that has long since created — a tool, not a setting, and admin only because
  // the run that follows books real Gradido out of the caller's own monthly quota.
  FUNCTION_TESTS = 'FUNCTION_TESTS',
  // ES-021: switching another account's creation right on or off. Writes on somebody
  // else's row, so admin only — and its own right, so it can be withdrawn on its own.
  SET_CREATION_ALLOWED = 'SET_CREATION_ALLOWED',
  // V3 video calls: the list of the Jitsi servers the chat's video calls take a room from,
  // with the tick "in the random choice" and the checks' findings. The whole community's calls
  // are sent to these servers of third parties -- an administrator's decision, like AI_SETTINGS.
  MANAGE_CHAT_VIDEO_SERVERS = 'MANAGE_CHAT_VIDEO_SERVERS',
  // The matching map as a member of this community sees it (MemberMatchingResolver): their entries
  // and the key the GMS answers them with. Reading only, and every call leaves an event. ⛔
  // Administrator list only: the member is not asked. The support looks with the member's leave
  // instead, by MANAGE_SUPPORT_TICKETS (supportOpenMemberMatching).
  VIEW_MEMBER_MATCHING = 'VIEW_MEMBER_MATCHING',
}

export const rightsSet = new Set<string>(Object.values(RIGHTS) as string[])
