// AI-GENERATED — not an architecture reference
import {
  dbFindUserByGradidoId,
  dbInsertEvent,
  dbSelectMatchingEntriesByUserId,
  EventType,
  getHomeCommunityDrizzle,
} from 'database'
import { Uuid } from 'shared'
import { Arg, Authorized, Ctx, Mutation, Resolver } from 'type-graphql'
import { RIGHTS } from '@/auth/RIGHTS'
import { MatchingEntry } from '@/graphql/model/MatchingEntry'
import { MemberMatching } from '@/graphql/model/MemberMatching'
import { Context, getUser } from '@/server/context'
import { LogError } from '@/server/LogError'
import { authenticateGmsUserPlayground } from './util/authenticateGmsUserPlayground'
import { isFindableOnMap } from './util/findableOnMap'

/**
 * One answer for everybody whose map cannot be opened: unknown, deleted, a member of another
 * community, not on the map. The admin words it in the reader's language.
 */
export const MEMBER_MATCHING_NOT_AVAILABLE = 'MEMBER_MATCHING_NOT_AVAILABLE'

@Resolver()
export class MemberMatchingResolver {
  /**
   * The matching of a member of this community, for an administrator to look at on the wallet's
   * map: the member's entries, and the key the GMS answers their map with. That key opens the
   * reading routes of the GMS and no other.
   *
   * ⛔ Of this community only: the members of another one are that community's to look after.
   *
   * A mutation, because every call leaves an event -- who looked at whose matching, and when. It is
   * written before the key is handed out, so that no key goes out without it.
   */
  @Authorized([RIGHTS.VIEW_MEMBER_MATCHING])
  @Mutation(() => MemberMatching)
  async adminOpenMemberMatching(
    @Arg('gradidoID', () => String) gradidoID: string,
    @Ctx() context: Context,
  ): Promise<MemberMatching> {
    const administrator = getUser(context)
    const homeCommunity = await getHomeCommunityDrizzle()
    const gradidoId = Uuid.fromString(gradidoID)
    const found =
      gradidoId && homeCommunity.communityUuid
        ? await dbFindUserByGradidoId(gradidoId, homeCommunity.communityUuid)
        : null
    if (!found?.success || found.value.foreign || !isFindableOnMap(found.value)) {
      throw new LogError(MEMBER_MATCHING_NOT_AVAILABLE)
    }
    if (!homeCommunity.gmsApiKey) {
      throw new LogError('adminOpenMemberMatching missing HomeCommunity GmsApiKey')
    }
    const member = found.value
    await dbInsertEvent({
      type: EventType.ADMIN_USER_MATCHING_VIEW,
      affectedUserId: member.id,
      actingUserId: administrator.id,
    })
    const [access, entries] = await Promise.all([
      authenticateGmsUserPlayground(homeCommunity.gmsApiKey, { gradidoID: member.gradidoId }),
      dbSelectMatchingEntriesByUserId(member.id),
    ])
    return {
      alias: member.alias,
      access,
      entries: entries.map((entry) => new MatchingEntry(entry)),
    }
  }
}
