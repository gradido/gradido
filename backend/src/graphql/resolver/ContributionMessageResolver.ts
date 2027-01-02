import { ContributionMessageArgs } from '@arg/ContributionMessageArgs'
import { Paginated } from '@arg/Paginated'
import { ContributionMessageType } from '@enum/ContributionMessageType'
import { Order } from '@enum/Order'
import { ChatImageInput } from '@input/ChatImageInput'
import { ChatMessageImage } from '@model/ChatMessageImage'
import { ContributionMessage, ContributionMessageListResult } from '@model/ContributionMessage'
import {
  DbContributionMessage,
  dbInsertContributionMessages,
  dbInsertEvent,
  dbSelectContributionImage,
  dbSelectContributionImageOfOwner,
  dbSelectContributionMessagesPage,
  dbSelectContributionUserId,
  dbUpdateContribution,
  drizzleDb,
  EventType,
} from 'database'
import { Arg, Args, Authorized, Ctx, Int, Mutation, Query, Resolver } from 'type-graphql'
import { RIGHTS } from '@/auth/RIGHTS'
import { UpdateUnconfirmedContributionContext } from '@/interactions/updateUnconfirmedContribution/UpdateUnconfirmedContribution.context'
import { Context, getClientTimezoneOffset, getRole, getUser } from '@/server/context'
import { LogError } from '@/server/LogError'

import { addModeratorMessageAs } from './util/addModeratorMessageAs'
import { attachContributionAttachments } from './util/attachContributionAttachments'
import { attachMessageAvatarDates } from './util/attachMessageAvatarDates'
import { fromDatabase } from './util/fromDatabase'
import { pictureAnswer, receivedPicture } from './util/messagePicture'
import {
  assertContributionInModeratorScope,
  isContributionInModeratorScope,
} from './util/moderatorCreationGroupScope'
import { storeContributionPicture } from './util/storeContributionPicture'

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
    const user = getUser(context)
    const picture = await receivedPicture(image, context)
    const updateUnconfirmedContributionContext = new UpdateUnconfirmedContributionContext(
      contributionId,
      contributionMessageArgs,
      context,
    )
    let finalContributionMessage: DbContributionMessage | undefined

    try {
      await drizzleDb().transaction(
        async (tx) => {
          const { contribution, contributionMessage, contributionChanged } =
            await updateUnconfirmedContributionContext.run(tx)

          if (contributionChanged) {
            const { status, resubmissionAt } = contribution
            await dbUpdateContribution(contributionId, { status, resubmissionAt }, tx)
          }
          if (contributionMessage) {
            const [id] = await fromDatabase('CONTRIBUTION_MESSAGE_NOT_STORED', () =>
              dbInsertContributionMessages([contributionMessage], tx),
            )
            if (picture) {
              await storeContributionPicture(
                picture,
                { contributionId, contributionMessageId: id },
                tx,
              )
            }
            finalContributionMessage = { ...contributionMessage, id, user }
          }
        },
        { isolationLevel: 'repeatable read' },
      )
    } catch (e) {
      throw new LogError(`ContributionMessage was not sent successfully: ${e}`, e)
    }
    if (!finalContributionMessage) {
      throw new LogError('ContributionMessage was not sent successfully')
    }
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
   * which alias. The internal MODERATOR notes were never part of it,
   * and that stays as it is.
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

    const [contributionMessages, count] = await dbSelectContributionMessagesPage(
      contributionId,
      [ContributionMessageType.DIALOG, ContributionMessageType.HISTORY],
      currentPage,
      pageSize,
      order,
    )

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
    const [contributionMessages, count] = await dbSelectContributionMessagesPage(
      contributionId,
      [
        ContributionMessageType.DIALOG,
        ContributionMessageType.HISTORY,
        ContributionMessageType.MODERATOR,
      ],
      currentPage,
      pageSize,
      order,
    )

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
    const moderator = getUser(context)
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
