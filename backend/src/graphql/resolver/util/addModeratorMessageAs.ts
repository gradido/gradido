// AI-GENERATED — not an architecture reference
import { ContributionMessageType } from '@enum/ContributionMessageType'
import { sendAddedContributionMessageEmail } from 'core'
import {
  AppDatabase,
  Contribution as DbContribution,
  ContributionMessage as DbContributionMessage,
  User as DbUser,
  dbFindUserWithContactById,
  dbInsertEvent,
  EventType,
  typeOrmUserToDbLoginUser,
} from 'database'
import { getLogger } from 'log4js'
import { EntityManager } from 'typeorm'

import { Role } from '@/auth/Role'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { ContributionMessageArgs } from '@/graphql/arg/ContributionMessageArgs'
import { UpdateUnconfirmedContributionContext } from '@/interactions/updateUnconfirmedContribution/UpdateUnconfirmedContribution.context'
import { Context, newRequestBudget } from '@/server/context'
import { LogError } from '@/server/LogError'

import { contributionFrontendLink } from './contributions'
import type { MessagePicture } from './messagePicture'
import { storeContributionPicture } from './storeContributionPicture'

const db = AppDatabase.getInstance()

// Same log4js category as the resolver this was lifted out of, so the same lines keep
// arriving under the same name.
const createLogger = () =>
  getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.ContributionMessageResolver`)

/**
 * Writes a moderator message onto a contribution in `signer`'s name: a DIALOG message
 * moves the contribution to IN_PROGRESS and mails the author, a MODERATOR message is an
 * internal note and mails nobody.
 *
 * The signer is a parameter, not something read off the GraphQL context, so a caller that
 * comments in somebody else's name can say whose name that is.
 * `adminCreateContributionMessage` passes the logged-in moderator and is the only caller
 * today.
 *
 * Whether the signer is allowed to reach this contribution at all is the caller's
 * question — `adminCreateContributionMessage` answers it with
 * assertContributionInModeratorScope before it calls here.
 */
export const addModeratorMessageAs = async (
  contributionMessageArgs: ContributionMessageArgs,
  signer: DbUser,
  signerRole: Role,
  clientTimezoneOffset: number,
  {
    answerable = true,
    picture = null,
  }: {
    /**
     * Whether the member will still be able to answer this on the thread. Only the caller
     * knows: this comment leaves the contribution open, but a caller that confirms straight
     * afterwards closes it before the mail is read. Default true — every moderator message
     * has always been answerable, and `adminCreateContributionMessage` still is.
     */
    answerable?: boolean
    /** the picture that goes with the message; the mail says that there is one */
    picture?: MessagePicture | null
  } = {},
): Promise<DbContributionMessage> => {
  const logger = createLogger()
  const { contributionId, messageType } = contributionMessageArgs
  logger.addContext('contribution', contributionMessageArgs.contributionId)
  // UpdateUnconfirmedContributionContext takes its actor from a GraphQL Context: it reads
  // `user` and `role` in UpdateUnconfirmedContribution.context.ts and the timezone offset
  // through getClientTimezoneOffset in AbstractUnconfirmedContribution.role.ts. Acting in
  // somebody's name therefore means handing it a Context that carries that somebody.
  const signerContext: Context = {
    token: null,
    setHeaders: [],
    user: typeOrmUserToDbLoginUser(signer),
    role: signerRole,
    clientTimezoneOffset,
    requestBudget: newRequestBudget(),
  }
  const updateUnconfirmedContributionContext = new UpdateUnconfirmedContributionContext(
    contributionId,
    contributionMessageArgs,
    signerContext,
  )
  let finalContribution: DbContribution | undefined
  let finalContributionMessage: DbContributionMessage | undefined

  try {
    await db
      .getDataSource()
      .transaction('REPEATABLE READ', async (transactionalEntityManager: EntityManager) => {
        const { contribution, contributionMessage, contributionChanged } =
          await updateUnconfirmedContributionContext.run(transactionalEntityManager)
        if (contributionChanged) {
          const { contributionStatus, resubmissionAt } = contribution
          await transactionalEntityManager.update(
            DbContribution,
            { id: contributionId },
            { contributionStatus, resubmissionAt },
          )
          logger.debug(
            'contribution changed, resubmission at: %s, status: %s',
            contribution.resubmissionAt,
            contribution.contributionStatus,
          )
        }
        if (contributionMessage) {
          await transactionalEntityManager.insert(DbContributionMessage, contributionMessage)
          if (picture) {
            await storeContributionPicture(
              picture,
              { contributionId, contributionMessageId: contributionMessage.id },
              transactionalEntityManager,
            )
          }
        }
        finalContribution = contribution
        finalContributionMessage = contributionMessage
      })
  } catch (e) {
    throw new LogError(`ContributionMessage was not sent successfully: ${e}`, e)
  }
  if (!finalContribution || !finalContributionMessage) {
    throw new LogError('ContributionMessage was not sent successfully')
  }

  if (messageType === ContributionMessageType.DIALOG) {
    // send email (never for moderator messages, nor to a deleted member: null here)
    const user = await dbFindUserWithContactById(finalContribution.userId)
    if (user?.emailContact) {
      await sendAddedContributionMessageEmail({
        firstName: user.firstName ?? '',
        lastName: user.lastName ?? '',
        email: user.emailContact.email,
        language: user.language,
        senderAlias: signer.alias,
        contributionMemo: finalContribution.memo,
        answerable,
        contributionFrontendLink: await contributionFrontendLink(
          finalContribution.id,
          finalContribution.createdAt,
        ),
        message: finalContributionMessage.message,
        hasImage: picture !== null,
      })
    }
  }

  await dbInsertEvent({
    type: EventType.ADMIN_CONTRIBUTION_MESSAGE_CREATE,
    affectedUserId: finalContribution.userId,
    actingUserId: signer.id,
    involvedContributionId: finalContribution.id,
    involvedContributionMessageId: finalContributionMessage.id,
  })
  return finalContributionMessage
}
