// AI-GENERATED — not an architecture reference
import {
  dbFindUserByGradidoId,
  dbFindUserById,
  dbInsertEvent,
  dbSelectMatchingEntriesByUserId,
  dbSelectVisibleMatchingOwner,
  EventType,
  getHomeCommunityDrizzle,
  UserSelect,
} from 'database'
import { Uuid } from 'shared'
import { Arg, Authorized, Ctx, Int, Mutation, Resolver } from 'type-graphql'
import { RIGHTS } from '@/auth/RIGHTS'
import { SUPPORT_TICKET_NOT_READ } from '@/data/SupportTicket.logic'
import { MemberMatching } from '@/graphql/model/MemberMatching'
import { MemberMatchingEntry } from '@/graphql/model/MemberMatchingEntry'
import { Context, getUser } from '@/server/context'
import { LogError } from '@/server/LogError'
import { authenticateGmsUserPlayground } from './util/authenticateGmsUserPlayground'
import { countSupportTicketRead } from './util/countSupportTicket'
import { isFindableOnMap } from './util/findableOnMap'
import { fromDatabase } from './util/fromDatabase'
import { describeModeratorCreationGroups } from './util/moderatorCreationGroupScope'

/**
 * One answer for everybody whose map cannot be opened: unknown, deleted, a member of another
 * community, not on the map -- and, for the support, without the member's leave. The admin words
 * it in the reader's language.
 */
export const MEMBER_MATCHING_NOT_AVAILABLE = 'MEMBER_MATCHING_NOT_AVAILABLE'

/**
 * The matching of this member for somebody else to look at. Every call leaves an event -- who
 * looked at whose matching, and when --, written before the key is handed out, so that no key goes
 * out without it.
 *
 * ⛔ Of this community only: the members of another one are that community's to look after.
 */
const openMatching = async (
  member: UserSelect | null,
  lookingUserId: number,
): Promise<MemberMatching> => {
  const { communityUuid, gmsApiKey } = await getHomeCommunityDrizzle()
  if (
    !member ||
    member.foreign ||
    !member.communityUuid.equals(communityUuid) ||
    !isFindableOnMap(member)
  ) {
    throw new LogError(MEMBER_MATCHING_NOT_AVAILABLE)
  }
  if (!gmsApiKey) {
    throw new LogError('openMatching missing HomeCommunity GmsApiKey')
  }
  await dbInsertEvent({
    type: EventType.ADMIN_USER_MATCHING_VIEW,
    affectedUserId: member.id,
    actingUserId: lookingUserId,
  })
  const [access, entries] = await Promise.all([
    authenticateGmsUserPlayground(gmsApiKey, { gradidoID: member.gradidoId }),
    dbSelectMatchingEntriesByUserId(member.id),
  ])
  return {
    gradidoID: member.gradidoId,
    alias: member.alias,
    access,
    entries: entries.map((entry) => new MemberMatchingEntry(entry)),
  }
}

/**
 * The matching of a member, to look at on the wallet's map: the member's entries, and the key the
 * GMS answers their map with. That key opens the reading routes of the GMS and no other.
 * Mutations, because every call leaves an event (openMatching).
 */
@Resolver()
export class MemberMatchingResolver {
  /** Of any member of this community, for an administrator: the member is not asked. */
  @Authorized([RIGHTS.VIEW_MEMBER_MATCHING])
  @Mutation(() => MemberMatching)
  async adminOpenMemberMatching(
    @Arg('gradidoID', () => String) gradidoID: string,
    @Ctx() context: Context,
  ): Promise<MemberMatching> {
    const gradidoId = Uuid.fromString(gradidoID)
    const { communityUuid } = await getHomeCommunityDrizzle()
    const found = gradidoId ? await dbFindUserByGradidoId(gradidoId, communityUuid) : null
    return openMatching(found?.success ? found.value : null, getUser(context).id)
  }

  /**
   * Of the member who filed this support request and ticked "the support may look at my matching",
   * for whoever handles the request: within their groups, never their own, and as long as the
   * request is not closed.
   */
  @Authorized([RIGHTS.MANAGE_SUPPORT_TICKETS])
  @Mutation(() => MemberMatching)
  async supportOpenMemberMatching(
    @Arg('supportTicketId', () => Int) supportTicketId: number,
    @Ctx() context: Context,
  ): Promise<MemberMatching> {
    countSupportTicketRead(context)
    const moderator = getUser(context)
    const member = await fromDatabase(SUPPORT_TICKET_NOT_READ, async () => {
      const ownerId = await dbSelectVisibleMatchingOwner({
        id: supportTicketId,
        scope: describeModeratorCreationGroups(moderator.role),
        moderatorId: moderator.id,
      })
      return ownerId === null ? null : dbFindUserById(ownerId)
    })
    return openMatching(member, moderator.id)
  }
}
