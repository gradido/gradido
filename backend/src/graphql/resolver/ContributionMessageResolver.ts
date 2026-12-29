import { ContributionMessageArgs } from '@arg/ContributionMessageArgs'
import { Paginated } from '@arg/Paginated'
import { Order } from '@enum/Order'
import { ChatImageInput } from '@input/ChatImageInput'
import { ChatMessageImage } from '@model/ChatMessageImage'
import { ContributionMessage, ContributionMessageListResult } from '@model/ContributionMessage'
import {
  AppDatabase,
  Contribution as DbContribution,
  ContributionMessage as DbContributionMessage,
  dbInsertEvent,
  dbSelectContributionImage,
  dbSelectContributionImageOfOwner,
  dbSelectContributionUserId,
  EventType,
} from 'database'
import { Arg, Args, Authorized, Ctx, Int, Mutation, Query, Resolver } from 'type-graphql'
import { EntityManager } from 'typeorm'
import { RIGHTS } from '@/auth/RIGHTS'
import { UpdateUnconfirmedContributionContext } from '@/interactions/updateUnconfirmedContribution/UpdateUnconfirmedContribution.context'
import { Context, getClientTimezoneOffset, getRole, getUser, getUserLegacy } from '@/server/context'
import { LogError } from '@/server/LogError'

import { addModeratorMessageAs } from './util/addModeratorMessageAs'
import { attachContributionAttachments } from './util/attachContributionAttachments'
import { attachMessageAvatarDates } from './util/attachMessageAvatarDates'
import { findContributionMessages } from './util/findContributionMessages'
import { fromDatabase } from './util/fromDatabase'
import { pictureAnswer, receivedPicture } from './util/messagePicture'
import {
  assertContributionInModeratorScope,
  isContributionInModeratorScope,
} from './util/moderatorCreationGroupScope'
import { storeContributionPicture } from './util/storeContributionPicture'

const db = AppDatabase.getInstance()

@Resolver()
export class ContributionMessageResolver {
  @Authorized([RIGHTS.CREATE_CONTRIBUTION_MESSAGE])
  @Mutation(() => ContributionMessage)
  async createContributionMessage(
    @Args() contributionMessageArgs: ContributionMessageArgs,
    // beside the arguments and not among them: nothing that logs those gets a picture
    @Arg('image', () => ChatImageInput, { nullable: true, defaultValue: null })
    image: ChatImageInput | null,
    @Ctx() context: Context,
  ): Promise<ContributionMessage> {
    const { contributionId } = contributionMessageArgs
    const picture = await receivedPicture(image, context)
    const updateUnconfirmedContributionContext = new UpdateUnconfirmedContributionContext(
      contributionId,
      contributionMessageArgs,
      context,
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
    const user = getUser(context)

    await dbInsertEvent({
      type: EventType.CONTRIBUTION_MESSAGE_CREATE,
      affectedUserId: user.id,
      actingUserId: user.id,
      involvedContributionId: contributionId,
      involvedContributionMessageId: finalContributionMessage.id,
    })
    const message = new ContributionMessage(finalContributionMessage)
    message.image = picture && new ChatMessageImage(picture)
    return message
  }

  /**
   * A picture of one of the member's own contributions, as base64: of the contribution itself, or of
   * a message of its thread (dbSelectContributionImageOfOwner). Null for everything else alike --
   * also for the picture of an internal note.
   */
  @Authorized([RIGHTS.LIST_ALL_CONTRIBUTION_MESSAGES])
  @Query(() => String, { nullable: true })
  async contributionImage(
    @Arg('imageUuid', () => String) imageUuid: string,
    @Ctx() context: Context,
  ): Promise<string | null> {
    const user = getUser(context)
    return pictureAnswer(imageUuid, context, (uuid) =>
      fromDatabase('CONTRIBUTION_PICTURE_NOT_READ', () =>
        dbSelectContributionImageOfOwner(uuid, user.id),
      ),
    )
  }

  /**
   * A picture of a contribution in the moderator's scope, as base64: of the contribution itself, or
   * of a message or a note of its thread. Null for everything else alike.
   */
  @Authorized([RIGHTS.ADMIN_LIST_ALL_CONTRIBUTION_MESSAGES])
  @Query(() => String, { nullable: true })
  async adminContributionImage(
    @Arg('imageUuid', () => String) imageUuid: string,
    @Ctx() context: Context,
  ): Promise<string | null> {
    const { role } = getUser(context)
    return pictureAnswer(imageUuid, context, (uuid) =>
      fromDatabase('CONTRIBUTION_PICTURE_NOT_READ', async () => {
        const found = await dbSelectContributionImage(uuid)
        return found && (await isContributionInModeratorScope(found.contributionId, role))
          ? found.image
          : null
      }),
    )
  }

  /**
   * The thread of ONE of the member's own contributions.
   *
   * ⛔ The ownership check is the whole point of this being here. The query below filters by
   * the contribution id and nothing else, and the right is a member right -- so before this,
   * any signed-in member could read any contribution's dialogue by counting ids up from one:
   * what somebody wrote about their own doing, what the moderation asked back, and under
   * which alias. The internal MODERATOR notes were never part of it (see
   * findContributionMessages), and that stays as it is.
   *
   * ⚠️ ONE answer for "there is no such contribution" and "it is not yours". Telling those
   * apart would hand back whether a given id exists, which is the same enumeration by a
   * smaller door.
   */
  @Authorized([RIGHTS.LIST_ALL_CONTRIBUTION_MESSAGES])
  @Query(() => ContributionMessageListResult)
  async listContributionMessages(
    @Arg('contributionId', () => Int) contributionId: number,
    @Args()
    { currentPage = 1, pageSize = 5, order = Order.DESC }: Paginated,
    @Ctx() context: Context,
  ): Promise<ContributionMessageListResult> {
    const user = getUser(context)
    const ownerId = await dbSelectContributionUserId(contributionId)
    if (ownerId !== user.id) {
      throw new LogError('Can not list the messages of another user', contributionId, user.id)
    }

    const [contributionMessages, count] = await findContributionMessages({
      contributionId,
      pagination: { currentPage, pageSize, order },
    })

    const messages = contributionMessages.map((message) => new ContributionMessage(message))
    // The same field, filled the same way, wherever a list of messages is built -- so that
    // `userAvatarUpdatedAt` means one thing and never "the path you came by forgot it".
    await Promise.all([
      attachMessageAvatarDates(messages),
      attachContributionAttachments([{ id: contributionId, messages }]),
    ])

    return { count, messages }
  }

  @Authorized([RIGHTS.ADMIN_LIST_ALL_CONTRIBUTION_MESSAGES])
  @Query(() => ContributionMessageListResult)
  async adminListContributionMessages(
    @Arg('contributionId', () => Int) contributionId: number,
    @Args()
    { currentPage = 1, pageSize = 5, order = Order.DESC }: Paginated,
    @Ctx() context: Context,
  ): Promise<ContributionMessageListResult> {
    await assertContributionInModeratorScope(contributionId, getUser(context).role)
    const [contributionMessages, count] = await findContributionMessages({
      contributionId,
      pagination: { currentPage, pageSize, order },
      showModeratorType: true,
    })

    const messages = contributionMessages.map((message) => new ContributionMessage(message))
    await Promise.all([
      attachMessageAvatarDates(messages),
      attachContributionAttachments([{ id: contributionId, messages }]),
    ])

    return {
      count,
      messages,
    }
  }

  @Authorized([RIGHTS.ADMIN_CREATE_CONTRIBUTION_MESSAGE])
  @Mutation(() => ContributionMessage)
  async adminCreateContributionMessage(
    @Args() contributionMessageArgs: ContributionMessageArgs,
    @Arg('image', () => ChatImageInput, { nullable: true, defaultValue: null })
    image: ChatImageInput | null,
    @Ctx() context: Context,
  ): Promise<ContributionMessage> {
    await assertContributionInModeratorScope(
      contributionMessageArgs.contributionId,
      getUser(context).role,
    )
    const picture = await receivedPicture(image, context)
    const moderator = getUserLegacy(context)
    const moderatorRole = getRole(context)
    const contributionMessage = await addModeratorMessageAs(
      contributionMessageArgs,
      moderator,
      moderatorRole,
      getClientTimezoneOffset(context),
      { picture },
    )
    const message = new ContributionMessage(contributionMessage)
    message.image = picture && new ChatMessageImage(picture)
    return message
  }
}
