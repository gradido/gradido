// AI-GENERATED — not an architecture reference
import { ContributionArgs } from '@arg/ContributionArgs'
import { ContributionStatus } from '@enum/ContributionStatus'
import { ContributionType } from '@enum/ContributionType'
import {
  contributionsRepro,
  dbInsertContributionCreationGroups,
  dbInsertContributions,
  dbInsertEvent,
  drizzleDb,
  EventType,
  UserSelect,
} from 'database'
import { getLogger } from 'log4js'

import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import type { UnconfirmedContributionRow } from '@/graphql/model/UnconfirmedContribution'

import { resolveContributionCreationGroups } from './contributionCreationGroups'
import { validateContribution } from './creations'
import { fromDatabase } from './fromDatabase'
import type { MessagePicture } from './messagePicture'
import { storeContributionPicture } from './storeContributionPicture'

// Same log4js category as the resolver this was lifted out of, so the same lines keep
// arriving under the same name.
const createLogger = () =>
  getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.ContributionResolver`)

/**
 * Files a USER contribution in `user`'s name.
 *
 * The author is a parameter, not something read off the GraphQL context, so a caller that
 * is not the logged-in person can file one too. `createContribution` passes the logged-in
 * user and is the only caller today.
 */
export async function createUserContribution(
  user: Pick<UserSelect, 'id'>,
  { amount, memo, contributionDate, creationGroupIds, fileLink }: ContributionArgs,
  clientTimezoneOffset: number,
  /** Part of the member's first creation (ES-002): the window files through here and marks its bundle. */
  firstCreation = false,
  picture: MessagePicture | null = null,
): Promise<UnconfirmedContributionRow> {
  const creations = await contributionsRepro().openCreationSums(user.id, clientTimezoneOffset)
  const logger = createLogger()
  logger.addContext('user', user.id)
  logger.trace('creations', creations)
  const contributionDateObj = new Date(contributionDate)
  validateContribution(creations, amount, contributionDateObj, clientTimezoneOffset)

  // Group functions: resolved before the row exists, so a lookup that fails leaves no
  // half-written contribution behind.
  const groups = await resolveContributionCreationGroups(creationGroupIds ?? [])

  const contribution = {
    userId: user.id,
    amount,
    createdAt: new Date(),
    contributionDate: contributionDateObj,
    memo,
    moderatorId: null,
    type: ContributionType.USER,
    status: ContributionStatus.PENDING,
    // Group functions: stamped on the row, the same way adminCreateContribution does it,
    // and for the same reason. A row on its way in has no links to replace and no stamp to
    // correct, so replaceContributionCreationGroups would spend a delete that can never match
    // plus an update on the row inserted one statement earlier. The stamp is written whether
    // or not a group was chosen -- that is what tells "deliberately no group" apart from
    // "never said anything".
    creationGroupsSetAt: new Date(),
    firstCreation,
    fileLink: fileLink ?? null,
  }

  logger.trace('contribution to save', { ...contribution, memo: `${memo.length} characters` })
  const id = await drizzleDb().transaction(async (tx) => {
    const contributionId = await fromDatabase('CONTRIBUTION_NOT_STORED', async () => {
      const [insertedId] = await dbInsertContributions([contribution], tx)
      await dbInsertContributionCreationGroups(
        insertedId,
        groups.map((group) => group.id),
        tx,
      )
      return insertedId
    })
    if (picture) {
      await storeContributionPicture(picture, { contributionId }, tx)
    }
    return contributionId
  })
  await dbInsertEvent({
    type: EventType.CONTRIBUTION_CREATE,
    affectedUserId: user.id,
    actingUserId: user.id,
    involvedContributionId: id,
    amountGdd4: amount,
  })

  return { ...contribution, id }
}
