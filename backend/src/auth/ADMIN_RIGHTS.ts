import { RIGHTS } from './RIGHTS'

export const ADMIN_RIGHTS = [
  // Starting-balance links hand out newly created Gradido, so only administrators may set
  // them up. Reading the list stays with everyone (LIST_CONTRIBUTION_LINKS in USER_RIGHTS):
  // a moderator can look a link up and pass it on, they just cannot change or remove it.
  RIGHTS.CREATE_CONTRIBUTION_LINK,
  RIGHTS.UPDATE_CONTRIBUTION_LINK,
  RIGHTS.DELETE_CONTRIBUTION_LINK,
  RIGHTS.SET_USER_ROLE,
  RIGHTS.DELETE_USER,
  RIGHTS.UNDELETE_USER,
  RIGHTS.COMMUNITY_UPDATE,
  RIGHTS.COMMUNITY_WITH_API_KEYS,
  RIGHTS.PROJECT_BRANDING_MUTATE,
  RIGHTS.AI_SETTINGS,
  RIGHTS.MANAGE_CREATION_GROUPS,
  RIGHTS.SET_MODERATOR_CREATION_GROUP_SCOPE,
  RIGHTS.ADMIN_REPLACE_UNCONFIRMED_EMAIL,
  RIGHTS.FUNCTION_TESTS,
  RIGHTS.SET_CREATION_ALLOWED,
  RIGHTS.MANAGE_CHAT_VIDEO_SERVERS,
  // the switch of the support requests (K5): a moderator reads it, an administrator sets it
  RIGHTS.SET_SUPPORT_TICKETS_ACTIVE,
  // The support requests (SUA-005): an administrator handles them always, a moderator with the
  // tick on their role row (K6, SUA-025, roleOfHolder in ROLES.ts).
  RIGHTS.MANAGE_SUPPORT_TICKETS,
  // and the tick itself (K6): an administrator sets it, and only they read it in the member search
  RIGHTS.SET_SUPPORT_DUTY,
  // a member's matching map, to look at: a moderator does not hold it, tick or not
  RIGHTS.VIEW_MEMBER_MATCHING,
]
