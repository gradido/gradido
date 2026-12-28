// AI-GENERATED — not an architecture reference
import { databaseErrorCode } from 'core'
import { dbCountOpenSupportTicketsInScope } from 'database'
import { getLogger } from 'log4js'
import { Authorized, Ctx, Query, Resolver } from 'type-graphql'
import { RIGHTS } from '@/auth/RIGHTS'
import { roleOfHolder } from '@/auth/ROLES'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { ModerationWaiting } from '@/graphql/model/ModerationWaiting'
import { Context, getUser } from '@/server/context'
import {
  countOpenContributions,
  describeModeratorCreationGroups,
  handledSupportGroupsOfRole,
} from './util/moderatorCreationGroupScope'

const createLogger = () =>
  getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.ModerationWaitingResolver`)

@Resolver()
export class ModerationWaitingResolver {
  /**
   * The two numbers at "Admin" in the wallet's menu ("Meine Gruppen", MG3): what is open in the
   * caller's own groups -- the contributions in those of the column "Schöpfung", the requests in
   * those of the column "Support" (MG2b) --, waiting for the moderation or for the member, without
   * what waits for a resubmission still to come: the numbers at "Schöpfung" and "Support" in the
   * admin's menu (Bernd's choice, 01.12.2026), counted with the start page's conditions -- its two
   * lines of contributions together (see countOpenContributions), and `forModeration` and
   * `forMember` of the very statement of adminCountOpenSupportTickets. Each only with the right
   * that reads it on the start page; whoever has neither gets null before anything is counted.
   *
   * ⛔ Nullable, and its whole body caught, as supportTicketsMenu: every wallet asks it with the
   * chat's beat. Not nullable, a failure would empty the whole answer, the chat's part with it; not
   * caught, it would write an error into the log at every beat (logPlugin). Where a count fails it
   * answers null and logs the code; for a signed-in member it never throws. Not in the support's
   * read budget: it carries two numbers and no words, and the cap of root fields bounds its aliases
   * (see SUPPORT_TICKET_READS_MAX_PER_REQUEST).
   */
  @Authorized([RIGHTS.MODERATION_WAITING])
  @Query(() => ModerationWaiting, { nullable: true })
  async moderationWaiting(@Ctx() context: Context): Promise<ModerationWaiting | null> {
    try {
      // By the member's own role (roleOfHolder), not by the request's: on the device's long-lived
      // sign-in (LITE_RIGHTS) the request's role holds none of the moderation's rights, and the two
      // numbers are to stand at "Admin" all the same -- numbers only, nothing to read or act on.
      const role = getUser(context).role
      const holderRole = roleOfHolder(role)
      const countsCreations = holderRole.hasRight(RIGHTS.ADMIN_LIST_CONTRIBUTIONS)
      const countsSupportTickets = holderRole.hasRight(RIGHTS.MANAGE_SUPPORT_TICKETS)
      if (!countsCreations && !countsSupportTickets) {
        return null
      }
      const [creations, supportTickets] = await Promise.all([
        countsCreations ? countOpenContributions(role) : null,
        countsSupportTickets
          ? dbCountOpenSupportTicketsInScope(
              describeModeratorCreationGroups(role),
              new Date(),
              handledSupportGroupsOfRole(role),
            ).then(({ forModeration, forMember }) => forModeration + forMember)
          : null,
      ])
      return { creations, supportTickets }
    } catch (error) {
      createLogger().error(`moderation waiting not counted (${databaseErrorCode(error)})`)
      return null
    }
  }
}
