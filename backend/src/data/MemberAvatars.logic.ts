// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'

/**
 * How many FULL-size pictures one request may be served (AS-018).
 *
 * ⛔ Counted per HTTP REQUEST, not per field, and that is the whole point: `memberAvatarFull`
 * takes one member, so a limit inside the resolver would count to one however many times
 * the field appears. GraphQL aliasing makes that number unbounded — `a: memberAvatarFull(…)
 * b: memberAvatarFull(…) …` is one document — and at roughly 60 KB a picture, five hundred
 * of them is a thirty-megabyte answer to a single authenticated request. So the count lives
 * with the request (RequestBudget in backend/src/server/context.ts).
 *
 * Ten rather than one, because a member who opens several faces in a row on a flaky
 * connection may legitimately have a few in flight; and because a limit that the ordinary
 * use can reach gets raised by whoever hits it, without the reasoning being read again.
 */
export const MEMBER_AVATARS_FULL_MAX_PER_REQUEST = 10

/**
 * How many times one HTTP request may set the member's picture (setUserAvatar), over every alias
 * (RequestBudget): once. Both renditions are decoded and encoded
 * again, and a document could otherwise name them once in its variables and have that work
 * done hundreds of times. The wallet sets the picture once in a request.
 */
export const USER_AVATARS_ACCEPTED_MAX_PER_REQUEST = 1

/**
 * How many times one HTTP request may make memberAvatars ask another community.
 *
 * ⛔ Counted per HTTP REQUEST (RequestBudget in backend/src/server/context.ts), for the same
 * reason as MEMBER_AVATARS_FULL_MAX_PER_REQUEST: aliases repeat the field inside one document.
 * Asking another community is an outgoing request with an encrypted envelope, and the 100 KB
 * a request body may weigh (express.json's default) holds 702 aliases naming one member each,
 * or 2583 sharing one variable (measured). Without the cap one member's request would send
 * that many requests to the same community, whose rate limit would then refuse this server
 * for everybody.
 *
 * The wallet asks about one community per request (useMemberAvatars.js), so it needs one.
 * Ten leaves room for an older wallet that still mixes a few communities in one list.
 */
export const MEMBER_AVATARS_RELAYS_MAX_PER_REQUEST = 10

/**
 * How often the picture dates of other communities' members are asked again (AS-019,
 * refreshForeignMemberAvatarDates). This is how long a changed or withdrawn picture over there
 * takes, at most, to reach the lists here -- and, after a deploy, how long until the first run.
 *
 * ⛔ A constant, not an environment name: a new NAME=$NAME line in a .env.template breaks the
 * deploy hard (deployment/bare_metal/start.sh). Making it adjustable per server takes the
 * two-deploy route described there.
 */
export const FOREIGN_AVATAR_DATES_REFRESH_MS = 10 * 60 * 1000

/**
 * Which of the refs this community answers itself, and which belong to another community.
 *
 * A ref without a community uuid is read as this community, the one reading the API gives a
 * null (resolveCommunityUuid). Everything else is grouped by its community, and every group --
 * this community's as well -- names each member once, however many rows of a list named them.
 *
 * ★ Grouped by the PAIR's community, never by the id alone: `users` is unique on
 * (gradido_id, community_uuid), so the same id under two communities is two people and is
 * asked about twice, once in each group.
 */
export const splitMemberRefsByCommunity = (
  refs: readonly { gradidoID: Uuid; communityUuid?: Uuid | null }[],
  homeCommunityUuid: Uuid,
): { home: Uuid[]; foreign: [Uuid, Uuid[]][] } => {
  const home = new Map<string, Uuid>()
  const foreign = new Map<string, [Uuid, Map<string, Uuid>]>()
  for (const { gradidoID, communityUuid } of refs) {
    if (!communityUuid || communityUuid.equals(homeCommunityUuid)) {
      home.set(gradidoID.key, gradidoID)
      continue
    }
    const group = foreign.get(communityUuid.key) ?? [communityUuid, new Map<string, Uuid>()]
    group[1].set(gradidoID.key, gradidoID)
    foreign.set(communityUuid.key, group)
  }
  return {
    home: [...home.values()],
    foreign: [...foreign.values()].map(([communityUuid, ids]) => [
      communityUuid,
      [...ids.values()],
    ]),
  }
}
