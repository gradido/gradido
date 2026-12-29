// AI-GENERATED — not an architecture reference
import { ChatImageInput } from '@input/ChatImageInput'
import { ChatMessageImage } from '@model/ChatMessageImage'
import { SupportTicket, SupportTicketList } from '@model/SupportTicket'
import { SupportTicketMessage } from '@model/SupportTicketMessage'
import { SupportTicketsMenu } from '@model/SupportTicketsMenu'
import { databaseErrorCode } from 'core'
import {
  DrizzleTransaction,
  dbCountSupportTicketsOfUserSince,
  dbCountUnfinishedSupportTicketsOfUser,
  dbFindMemberAvatarTimestamps,
  dbInsertEvent,
  dbInsertSupportTicket,
  dbInsertSupportTicketImage,
  dbIsSupportTicketsActive,
  dbLockUserRowDrizzle,
  dbSelectSupportTicketDialogOfOwner,
  dbSelectSupportTicketImageOfOwner,
  dbSelectSupportTicketsOfUser,
  dbUpdateSupportTicketMatchingVisible,
  dbUpdateSupportTicketOfOwner,
  drizzleDb,
  EventType,
  findCreationGroupById,
  SupportTicketDialogMessage,
  SupportTicketMessageType,
  SupportTicketStatus,
} from 'database'
import { getLogger } from 'log4js'
import { avatarColorIndex, SUPPORT_TICKETS_PER_DAY_MAX, supportTicketsPageSchema } from 'shared'
import { Arg, Authorized, Ctx, Int, Mutation, Query, Resolver } from 'type-graphql'
import * as v from 'valibot'
import { RIGHTS } from '@/auth/RIGHTS'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import {
  MEMBER_CLOSES_FROM,
  SUPPORT_TICKET_INVALID,
  SUPPORT_TICKET_NOT_FOUND,
  SUPPORT_TICKET_NOT_READ,
  SUPPORT_TICKET_NOT_STORED,
  SUPPORT_TICKET_UNKNOWN_GROUP,
  SUPPORT_TICKETS_OFF,
  SUPPORT_TICKETS_PER_DAY_REACHED,
  supportTicketGroupName,
  supportTicketsWindowStart,
} from '@/data/SupportTicket.logic'
import {
  supportTicketCaptionSchema,
  supportTicketMessageSchema,
  supportTicketTextSchema,
} from '@/data/SupportTicket.schema'
import { memberWriter } from '@/interactions/writeSupportTicketMessage/Member.role'
import { writeSupportTicketMessage } from '@/interactions/writeSupportTicketMessage/WriteSupportTicketMessage.context'
import { Context, getUser, getUserLegacy } from '@/server/context'
import { LogError } from '@/server/LogError'
import { countSupportTicketRead, countSupportTicketWrite } from './util/countSupportTicket'
import { fromDatabase } from './util/fromDatabase'
import { type MessagePicture, pictureAnswer, receivedPicture } from './util/messagePicture'
import {
  mailModeratorsOfSupportTicket,
  readSupportTicketMailRecipients,
} from './util/supportTicketModeratorsMail'

const createLogger = () =>
  getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.SupportTicketResolver`)

/** A message of the thread as the member reads it; the date of the author's picture beside it. */
const messageOf = (
  row: SupportTicketDialogMessage,
  avatarUpdatedAt: Date | null,
): SupportTicketMessage => ({
  id: row.id,
  message: row.message,
  createdAt: row.createdAt,
  type: row.type,
  image: row.image,
  userAlias: row.authorAlias,
  userAvatarColorIndex:
    row.authorAlias === null ? null : avatarColorIndex(row.authorFirstName, row.authorLastName),
  userGradidoID: row.authorGradidoId ?? null,
  userCommunityUuid: row.authorCommunityUuid ?? null,
  userAvatarUpdatedAt: avatarUpdatedAt,
})

/**
 * The thread of one of the member's own requests, the oldest message first, with the dates of the
 * authors' pictures, in one query for the thread: the GraphQL query `listSupportTicketMessages`
 * and GET /api/support-tickets/:id/messages answer with it. None where the request is not theirs.
 */
export async function supportTicketMessagesOf(
  supportTicketId: number,
  memberId: number,
): Promise<SupportTicketMessage[]> {
  const dialog = await dbSelectSupportTicketDialogOfOwner(supportTicketId, memberId)
  const dates = await dbFindMemberAvatarTimestamps([...new Set(dialog.map((row) => row.authorId))])
  return dialog.map((row) => messageOf(row, dates.get(row.authorId) ?? null))
}

/**
 * When a member let the support look at their matching, and when they took it back. In the
 * transaction of the request: the tick is not set without its note.
 */
const matchingLeaveNoted = (userId: number, allowed: boolean, tx: DrizzleTransaction) =>
  dbInsertEvent(
    {
      type: allowed ? EventType.SUPPORT_MATCHING_ALLOW : EventType.SUPPORT_MATCHING_WITHDRAW,
      affectedUserId: userId,
      actingUserId: userId,
    },
    tx,
  )

/**
 * Files the request, unless the member filed SUPPORT_TICKETS_PER_DAY_MAX in the 24 hours before:
 * counted and filed in one transaction behind the member's row, so that two requests of one
 * moment count one after the other; its picture with it, where it brings one. Answers its number,
 * or null where the limit is reached.
 */
const ticketFiled = (
  userId: number,
  creationGroupId: number | null,
  text: string,
  createdAt: Date,
  matchingVisible: boolean,
  picture: MessagePicture | null,
): Promise<number | null> =>
  drizzleDb().transaction(async (tx: DrizzleTransaction) => {
    await dbLockUserRowDrizzle(userId, tx)
    const filed = await dbCountSupportTicketsOfUserSince(
      userId,
      supportTicketsWindowStart(createdAt),
      tx,
    )
    if (filed >= SUPPORT_TICKETS_PER_DAY_MAX) {
      return null
    }
    if (matchingVisible) {
      await matchingLeaveNoted(userId, true, tx)
    }
    const id = await dbInsertSupportTicket(
      { userId, creationGroupId, text, createdAt, matchingVisible },
      tx,
    )
    if (picture) {
      await dbInsertSupportTicketImage(
        { ...picture, supportTicketId: id, mimeType: 'image/jpeg' },
        tx,
      )
    }
    return id
  })

/**
 * The member's side of support requests (SUA-001): a member asks the support of their community
 * in the wallet, finds the request in their list, reads the thread, writes in it and closes it.
 * The moderation's side is SupportTicketModerationResolver.
 *
 * No operation takes a member: it is always the signed-in one, and every query has them in its
 * condition -- another member's request answers as a missing one does. The member reads the
 * DIALOG messages and the lines of a handing on (K4), no other kind, and never a row number of
 * anybody.
 *
 * Nothing of the words reaches the log: the request log writes no variables, the answer of a
 * request that read or wrote stays out of it (countSupportTicket.ts), and a database error is
 * logged by its code (fromDatabase). No event either, the rows are the trace -- but for the tick
 * "the support may look at my matching" (matchingLeaveNoted), which goes when the request closes.
 */
@Resolver()
export class SupportTicketResolver {
  /**
   * Files a request in the group of this tag, or in none; the words without their blanks. The
   * moderators who find it in their list hear of it by mail (K5), and the answer does not wait
   * for the mails. Refused, SUPPORT_TICKETS_OFF, where the community switched new requests off
   * (SUA-019) -- the one place that switch is checked: writing in a request, closing it and all
   * the moderation does run on.
   */
  @Authorized([RIGHTS.USE_SUPPORT_TICKETS])
  @Mutation(() => SupportTicket)
  async createSupportTicket(
    @Arg('text', () => String) text: string,
    @Arg('creationGroupId', () => Int, { nullable: true, defaultValue: null })
    creationGroupId: number | null,
    @Arg('matchingVisible', () => Boolean, { defaultValue: false })
    matchingVisible: boolean,
    @Arg('image', () => ChatImageInput, { nullable: true, defaultValue: null })
    image: ChatImageInput | null,
    @Ctx() context: Context,
  ): Promise<SupportTicket> {
    const member = getUser(context)
    countSupportTicketWrite(context)
    if (!(await fromDatabase(SUPPORT_TICKET_NOT_STORED, dbIsSupportTicketsActive))) {
      throw new LogError(SUPPORT_TICKETS_OFF)
    }
    const words = v.safeParse(supportTicketTextSchema, text)
    if (!words.success) {
      throw new LogError(SUPPORT_TICKET_INVALID)
    }
    const group =
      creationGroupId === null
        ? null
        : await fromDatabase(SUPPORT_TICKET_NOT_STORED, () =>
            findCreationGroupById(creationGroupId),
          )
    if (creationGroupId !== null && !group) {
      throw new LogError(SUPPORT_TICKET_UNKNOWN_GROUP)
    }
    const picture = await receivedPicture(image, context)
    // Who hears of it, read before it is filed (never throws): what follows the filing without
    // being waited for is the sending alone.
    const recipients = await readSupportTicketMailRecipients(group, [member.id])
    const createdAt = new Date()
    const id = await fromDatabase(SUPPORT_TICKET_NOT_STORED, () =>
      ticketFiled(member.id, group?.id ?? null, words.output, createdAt, matchingVisible, picture),
    )
    if (id === null) {
      throw new LogError(SUPPORT_TICKETS_PER_DAY_REACHED)
    }
    // biome-ignore lint/complexity/noVoid: the mails follow, the request does not wait for them
    void mailModeratorsOfSupportTicket({
      supportTicketId: id,
      recipients,
      actorAlias: member.alias || null,
      groupName: supportTicketGroupName(group),
      reassigned: false,
    })
    return {
      id,
      text: words.output,
      image: picture && new ChatMessageImage(picture),
      status: SupportTicketStatus.OPEN,
      creationGroupTag: group?.tag ?? null,
      creationGroupName: group?.name ?? null,
      createdAt,
      matchingVisible,
    }
  }

  /**
   * Lets the support look at the member's matching with one of their own requests, or takes that
   * back -- as long as the request is not closed; with its closing the leave is over.
   */
  @Authorized([RIGHTS.USE_SUPPORT_TICKETS])
  @Mutation(() => Boolean)
  async setSupportTicketMatchingVisible(
    @Arg('supportTicketId', () => Int) supportTicketId: number,
    @Arg('matchingVisible', () => Boolean) matchingVisible: boolean,
    @Ctx() context: Context,
  ): Promise<boolean> {
    const member = getUser(context)
    countSupportTicketWrite(context)
    const written = await fromDatabase(SUPPORT_TICKET_NOT_STORED, () =>
      drizzleDb().transaction(async (tx: DrizzleTransaction) => {
        const done = await dbUpdateSupportTicketMatchingVisible(
          { id: supportTicketId, userId: member.id },
          matchingVisible,
          tx,
        )
        if (done) {
          await matchingLeaveNoted(member.id, matchingVisible, tx)
        }
        return done
      }),
    )
    if (!written) {
      throw new LogError(SUPPORT_TICKET_NOT_FOUND, supportTicketId)
    }
    return matchingVisible
  }

  /**
   * What the wallet's menu needs (K5), asked with the chat's beat, and what the admin's support page
   * reads of the switch: whether new requests are switched on (SUA-019), and of the member's own
   * requests how many have a question back (the mark, SUA-017) and how many are not closed (with
   * the switch off, "Support" stays in the menu for them).
   *
   * ⛔ Nullable, and its whole body caught, the reading of the switch as well: it rides in the
   * document of the chat's beat, and any entry in `errors` makes the wallet throw the chat's
   * answer away too. Where anything fails it answers null and logs the code; for a signed-in
   * member it never throws. Not counted in the support's read budget, the named exception (see
   * SUPPORT_TICKET_READS_MAX_PER_REQUEST).
   */
  @Authorized([RIGHTS.USE_SUPPORT_TICKETS])
  @Query(() => SupportTicketsMenu, { nullable: true })
  async supportTicketsMenu(@Ctx() context: Context): Promise<SupportTicketsMenu | null> {
    try {
      const member = getUser(context)
      const [active, counts] = await Promise.all([
        dbIsSupportTicketsActive(),
        dbCountUnfinishedSupportTicketsOfUser(member.id),
      ])
      return { active, ...counts }
    } catch (error) {
      createLogger().error(`support tickets menu not read (${databaseErrorCode(error)})`)
      return null
    }
  }

  /** A page of the member's own requests, the newest first, without their threads. */
  @Authorized([RIGHTS.USE_SUPPORT_TICKETS])
  @Query(() => SupportTicketList)
  async listSupportTickets(
    @Arg('currentPage', () => Int) currentPage: number,
    @Arg('pageSize', () => Int) pageSize: number,
    @Ctx() context: Context,
  ): Promise<SupportTicketList> {
    const member = getUser(context)
    countSupportTicketRead(context)
    const page = v.safeParse(supportTicketsPageSchema, {
      currentPage,
      pageSize,
    })
    if (!page.success) {
      throw new LogError(SUPPORT_TICKET_INVALID)
    }
    return fromDatabase(SUPPORT_TICKET_NOT_READ, () =>
      dbSelectSupportTicketsOfUser(
        member.id,
        (page.output.currentPage - 1) * page.output.pageSize,
        page.output.pageSize,
      ),
    )
  }

  /**
   * The thread of one of the member's own requests, the oldest message first. Loaded when the
   * member opens it, not with the list: a thread may hold SUPPORT_TICKET_MESSAGES_MAX messages of
   * MESSAGE_MAX_CHARS each. The dates of the authors' pictures in one query for the thread.
   */
  @Authorized([RIGHTS.USE_SUPPORT_TICKETS])
  @Query(() => [SupportTicketMessage])
  async listSupportTicketMessages(
    @Arg('supportTicketId', () => Int) supportTicketId: number,
    @Ctx() context: Context,
  ): Promise<SupportTicketMessage[]> {
    const member = getUser(context)
    countSupportTicketRead(context)
    return fromDatabase(SUPPORT_TICKET_NOT_READ, () =>
      supportTicketMessagesOf(supportTicketId, member.id),
    )
  }

  /**
   * A picture of one of the member's own requests, as base64: of its words, or of a message of its
   * thread (dbSelectSupportTicketImageOfOwner). Null for everything else alike -- also for the
   * picture of an internal note.
   */
  @Authorized([RIGHTS.USE_SUPPORT_TICKETS])
  @Query(() => String, { nullable: true })
  async supportTicketImage(
    @Arg('imageUuid', () => String) imageUuid: string,
    @Ctx() context: Context,
  ): Promise<string | null> {
    const member = getUser(context)
    return pictureAnswer(imageUuid, context, (uuid) =>
      fromDatabase(SUPPORT_TICKET_NOT_READ, () =>
        dbSelectSupportTicketImageOfOwner(uuid, member.id),
      ),
    )
  }

  /**
   * Writes in the thread of one of the member's own requests -- an open one, one with a question
   * back, a closed one; afterwards it is open. With a picture the words may be left out. Answers
   * the message as the thread shows it.
   */
  @Authorized([RIGHTS.USE_SUPPORT_TICKETS])
  @Mutation(() => SupportTicketMessage)
  async createSupportTicketMessage(
    @Arg('supportTicketId', () => Int) supportTicketId: number,
    @Arg('message', () => String) message: string,
    @Arg('image', () => ChatImageInput, { nullable: true, defaultValue: null })
    image: ChatImageInput | null,
    @Ctx() context: Context,
  ): Promise<SupportTicketMessage> {
    const member = getUserLegacy(context)
    countSupportTicketWrite(context)
    const words = v.safeParse(
      image ? supportTicketCaptionSchema : supportTicketMessageSchema,
      message,
    )
    if (!words.success) {
      throw new LogError(SUPPORT_TICKET_INVALID)
    }
    const picture = await receivedPicture(image, context)
    const createdAt = new Date()
    const written = await fromDatabase(SUPPORT_TICKET_NOT_STORED, () =>
      writeSupportTicketMessage(
        memberWriter(member),
        supportTicketId,
        words.output,
        createdAt,
        picture,
      ),
    )
    if (!written.success) {
      throw new LogError(written.error.code, supportTicketId)
    }
    return messageOf(
      {
        id: written.value,
        message: words.output,
        createdAt,
        type: SupportTicketMessageType.DIALOG,
        image: picture && new ChatMessageImage(picture),
        authorId: member.id,
        authorAlias: member.alias,
        authorFirstName: member.firstName,
        authorLastName: member.lastName,
        authorGradidoId: member.gradidoID,
        authorCommunityUuid: member.communityUuid,
      },
      null,
    )
  }

  /**
   * Closes one of the member's own requests ("Erledigt, danke"), an open one or one with a
   * question back; a resubmission of the moderation goes with it (K4).
   */
  @Authorized([RIGHTS.USE_SUPPORT_TICKETS])
  @Mutation(() => Boolean)
  async closeSupportTicket(
    @Arg('supportTicketId', () => Int) supportTicketId: number,
    @Ctx() context: Context,
  ): Promise<boolean> {
    const member = getUser(context)
    countSupportTicketWrite(context)
    const closed = await fromDatabase(SUPPORT_TICKET_NOT_STORED, () =>
      dbUpdateSupportTicketOfOwner(
        {
          id: supportTicketId,
          userId: member.id,
          statusIn: MEMBER_CLOSES_FROM,
        },
        {
          status: SupportTicketStatus.CLOSED,
          closedAt: new Date(),
          closedBy: member.id,
          resubmissionAt: null,
        },
      ),
    )
    if (!closed) {
      throw new LogError(SUPPORT_TICKET_NOT_FOUND, supportTicketId)
    }
    return true
  }
}
