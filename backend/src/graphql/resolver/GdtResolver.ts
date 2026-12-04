import { Paginated } from '@arg/Paginated'
import { Order } from '@enum/Order'
import { GdtEntry } from '@model/GdtEntry'
import { GdtEntryList } from '@model/GdtEntryList'
import { User as DbUser, dbFindOldestUserContact } from 'database'
import { getLogger } from 'log4js'
import { Args, Authorized, Ctx, Float, Query, Resolver } from 'type-graphql'
import { apiGet, apiPost } from '@/apis/HttpRequest'
import { RIGHTS } from '@/auth/RIGHTS'
import { CONFIG } from '@/config'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { Context, getUser } from '@/server/context'
import { LogError } from '@/server/LogError'

const logger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.GdtResolver`)

/**
 * The GDT server knows a member by the address they FIRST had, and it answers per account:
 * an address that the administrator merged into an account returns the whole account. So
 * the oldest contact row is asked - not the current address (a member who changed it would
 * vanish from the GDT server's point of view), and not all of them (merged addresses would
 * count the same entries twice). Merging a new address into the account happens on the GDT
 * server, by hand, triggered by the support mail the change sends.
 */
const gdtEmail = async (user: DbUser): Promise<string> =>
  (await dbFindOldestUserContact(user.id))?.email ?? user.emailContact.email

@Resolver()
export class GdtResolver {
  @Authorized([RIGHTS.LIST_GDT_ENTRIES])
  @Query(() => GdtEntryList)
  async listGDTEntries(
    @Args()
    { currentPage = 1, pageSize = 5, order = Order.DESC }: Paginated,
    @Ctx() context: Context,
  ): Promise<GdtEntryList> {
    if (!CONFIG.GDT_ACTIVE) {
      return new GdtEntryList('disabled', 0, [], 0, 0)
    }
    const userEntity = getUser(context)

    try {
      const resultGDT = await apiGet(
        `${CONFIG.GDT_API_URL}/GdtEntries/listPerEmailApi/${await gdtEmail(userEntity)}/${currentPage}/${pageSize}/${order}`,
      )
      if (!resultGDT.success) {
        return new GdtEntryList()
      }
      const { state, count, gdtEntries, gdtSum, timeUsed } = resultGDT.data
      return new GdtEntryList(
        state,
        count,
        gdtEntries ? gdtEntries.map((data: any) => new GdtEntry(data)) : [],
        gdtSum,
        timeUsed,
      )
    } catch (err) {
      logger.error('GDT Server is not reachable', err)
      throw new LogError('GDT Server is not reachable')
    }
  }

  @Authorized([RIGHTS.GDT_BALANCE])
  @Query(() => Float, { nullable: true })
  async gdtBalance(@Ctx() context: Context): Promise<number | null> {
    // The balance and the list of bookings ask it as well: on the device's long-lived sign-in
    // (LITE_RIGHTS) the role holds no GDT_BALANCE, and no GDT is shown.
    if (!CONFIG.GDT_ACTIVE || context.role?.hasRight(RIGHTS.GDT_BALANCE) !== true) {
      return null
    }
    const user = getUser(context)
    try {
      const resultGDTSum = await apiPost(`${CONFIG.GDT_API_URL}/GdtEntries/sumPerEmailApi`, {
        email: await gdtEmail(user),
      })
      if (!resultGDTSum.success) {
        throw new LogError('Call not successful')
      }
      return Number(resultGDTSum.data.sum) || 0
    } catch (err) {
      logger.error('Could not query GDT Server', err)
      return null
    }
  }
}
