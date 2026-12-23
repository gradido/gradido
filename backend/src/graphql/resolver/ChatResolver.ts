// AI-GENERATED — not an architecture reference

import { ChatMessagesWithMemberArgs } from '@arg/ChatMessagesWithMemberArgs'
import { ChatVideoRoomArgs } from '@arg/ChatVideoRoomArgs'
import { MarkChatConversationReadArgs } from '@arg/MarkChatConversationReadArgs'
import { MarkChatTransfersSeenArgs } from '@arg/MarkChatTransfersSeenArgs'
import { MarkTransferSeenArgs } from '@arg/MarkTransferSeenArgs'
import { NewChatMessagesSinceArgs } from '@arg/NewChatMessagesSinceArgs'
import { SendChatMessageArgs } from '@arg/SendChatMessageArgs'
import { SetChatConversationCountsInMenuArgs } from '@arg/SetChatConversationCountsInMenuArgs'
import { SetChatConversationMutedArgs } from '@arg/SetChatConversationMutedArgs'
import { ChatMessageOrigin } from '@enum/ChatMessageOrigin'
import { MemberAvatarRefInput, memberRefOf } from '@input/MemberAvatarRefInput'
import { ChatMessage } from '@model/ChatMessage'
import { ChatMessagePage } from '@model/ChatMessagePage'
import { ChatUpdate } from '@model/ChatUpdate'
import { ChatVideoRoom } from '@model/ChatVideoRoom'
import { ChatVideoServerChoice } from '@model/ChatVideoServerChoice'
import { chatMessageNotify } from 'core'
import {
  ChatConversationSelect,
  ChatMemberRef,
  ChatMessageSelect,
  dbFindAuthenticatedForeignCommunityByIdentifier,
  dbFindDirectChatConversation,
  dbInsertEvent,
  dbMarkReceivedTransferSeen,
  dbMarkReceivedTransfersSeen,
  dbSelectChatConversationMembers,
  dbSelectChatMessageImageForMember,
  dbSelectChatMessagesEditedAfter,
  dbSelectChatMessagesPage,
  dbSelectChatMessagesReactedAfter,
  dbSelectChatMessagesSince,
  dbSelectChatUnreadSummary,
  dbSelectDirectChatPartnersLastRead,
  dbSelectDirectChatPartnersUnreadOrUncounted,
  dbUpdateChatConversationMemberCountsInMenu,
  dbUpdateChatConversationMemberLastRead,
  dbUpdateChatConversationMemberMuted,
  EventType,
  findUserByUuids,
} from 'database'
import { getLogger } from 'log4js'
import { uuidv4Schema } from 'shared'
import { Arg, Args, Authorized, Ctx, Int, Mutation, Query, Resolver } from 'type-graphql'
import * as v from 'valibot'
import { chatVideoServerPool } from '@/apis/jitsi/chatVideoServerPool'
import { RIGHTS } from '@/auth/RIGHTS'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import {
  CHAT_EDITS_SETTLE_MS,
  CHAT_IMAGES_MAX_PER_REQUEST,
  CHAT_MESSAGE_PAGES_MAX_PER_REQUEST,
  CHAT_MESSAGES_PAGE_DEFAULT,
  CHAT_UPDATE_MESSAGES_DEFAULT,
  CHAT_UPDATES_MAX_PER_REQUEST,
  chatEditsCursor,
  chatEditsPosition,
  isSameChatMember,
  nextChatEditsPosition,
  partnerReadUpTo,
} from '@/data/ChatConversation.logic'
import { personsWithOnlyTransfersUnread, unreadTransfersSummary } from '@/data/ChatTransfers.logic'
import {
  CHAT_VIDEO_ROOMS_MAX_PER_REQUEST,
  ChatVideoServer,
  chatVideoRoomName,
} from '@/data/ChatVideoServer.logic'
import { Context, getUser, getUserLegacy } from '@/server/context'
import { LogError } from '@/server/LogError'
import {
  deliverChatMessageAcrossBorder,
  deliverChatMessageLocally,
} from './util/chatMessageDelivery'
import { chatMessagesOf } from './util/chatMessagesOf'
import { checkedReplyTo } from './util/chatReply'
import { acceptedPicture, callerOf } from './util/chatRequest'
import { isHomeCommunity, resolveCommunityUuid } from './util/communities'
import { unreadTransfersOfUser } from './util/unreadTransfers'

const createLogger = () => getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.ChatResolver`)

/**
 * The direct conversation of the caller with the member `ref` names, or null -- also for
 * `ref` naming the caller, who has no conversation with themselves.
 *
 * ⛔ Found by the PAIR of the two -- what `direct_pair_key` holds, and what
 * dbFindDirectChatConversation looks up -- never by the other member alone: a conversation
 * between two other people has another key, so it is not found for somebody asking about one
 * of them.
 */
const directChatConversationWith = async (
  caller: ChatMemberRef,
  ref: MemberAvatarRefInput,
): Promise<ChatConversationSelect | null> => {
  const { communityUuid, gradidoID } = memberRefOf(ref)
  const other = { communityUuid: await resolveCommunityUuid(communityUuid), gradidoId: gradidoID }
  if (isSameChatMember(caller, other)) {
    return null
  }
  return dbFindDirectChatConversation(caller, other)
}

/** A fresh room on `server`; the log gets the host, never the room name. */
const roomOn = ({ baseUrl, host, operator, prefix }: ChatVideoServer): ChatVideoRoom => {
  createLogger().trace(`chat video room handed out on ${host}`)
  return new ChatVideoRoom(`${baseUrl}${chatVideoRoomName(prefix)}`, host, operator)
}

/**
 * A hello from the map, for the community figures: the first message of a conversation, sent
 * from the map profile. The sender's account number, the recipient's where they are a member
 * here (none across the border), and the time -- never the text. Written once the message is
 * filed: the row is the message, the event only its trace. A trace that cannot be written is
 * logged, never turned into an answer that says the message was not sent -- it was, and mailed
 * (Bernd, 18.10.2026; the rule the first creation's events follow).
 */
const insertHelloFromMapEvent = async (
  senderId: number,
  recipientId: number | null,
): Promise<void> => {
  try {
    await dbInsertEvent({
      type: EventType.CHAT_HELLO_SEND,
      affectedUserId: senderId,
      actingUserId: senderId,
      involvedUserId: recipientId,
    })
  } catch (error) {
    createLogger().error(`chat hello event not written: user_id=${senderId}`, error)
  }
}

/**
 * The chat: the thread with one contact and the caller's marks in it -- the read pointer and
 * the mute mark (P2a, P3a) --, writing to that contact (P3a), what is new across all the
 * caller's conversations (P4a) and what was changed in them (E-060), and a video room to send
 * (V1), on a server the member may choose (V5). The form "send an e-mail" still writes through
 * sendEmail, into the same conversation (P1).
 *
 * What this resolver writes to the log carries no subject, no text, no room name and no picture:
 * a refused page, update or room budget with its count, a refused message with its reason, a
 * refused picture with its reason and its numbers, a failed delivery with the other side's
 * answer, and the host a room was handed out on.
 */
@Resolver()
export class ChatResolver {
  /**
   * The messages the caller and one other member wrote each other, a page at a time, oldest
   * first (E-018). The other member is named by their pair, as the contact window knows them
   * (KF-004). No conversation, or the caller asking about themselves: an empty page.
   *
   * With it how far the other member has read (Chat E-093): their pointer, 0 where there is none
   * yet -- also on an empty page, where the first message will show one tick -- and null for a
   * member of another community (partnerReadUpTo).
   */
  @Authorized([RIGHTS.READ_OWN_CHAT])
  @Query(() => ChatMessagePage)
  async chatMessagesWithMember(
    @Args() { ref, before, limit }: ChatMessagesWithMemberArgs,
    @Ctx() context: Context,
  ): Promise<ChatMessagePage> {
    // ⛔ Counted in the HTTP request's budget before anything is looked up: a document may
    // repeat this field under any number of aliases, and `limit` caps one page, not how many
    // (RequestBudget in server/context.ts).
    context.requestBudget.chatMessagePagesServed += 1
    const served = context.requestBudget.chatMessagePagesServed
    if (served > CHAT_MESSAGE_PAGES_MAX_PER_REQUEST) {
      throw new LogError('Too many chat pages requested at once', served)
    }
    const caller = callerOf(context)
    // A community left empty is the caller's: a member signs in on their own community's server.
    const { communityUuid, gradidoID } = memberRefOf(ref)
    const partner = { communityUuid: communityUuid ?? caller.communityUuid, gradidoId: gradidoID }
    const conversation = await directChatConversationWith(caller, ref)
    if (!conversation) {
      return new ChatMessagePage([], false, false, partnerReadUpTo(caller, partner, undefined))
    }
    const page = await dbSelectChatMessagesPage(conversation.id, {
      before: before ?? undefined,
      limit: limit ?? CHAT_MESSAGES_PAGE_DEFAULT,
    })
    // Both rows in one statement, each read for its own: the caller's mark from the caller's row --
    // whether the OTHER member muted the conversation is nobody's business but theirs (E-024) --
    // and how far the other member has read from theirs (E-093).
    const members = await dbSelectChatConversationMembers(conversation.id)
    const mine = members.find((member) => isSameChatMember(member, caller))
    const theirs = members.find((member) => !isSameChatMember(member, caller))
    return new ChatMessagePage(
      await chatMessagesOf(page.messages, caller),
      page.hasMore,
      Boolean(mine?.mutedAt),
      partnerReadUpTo(caller, partner, theirs?.lastReadMessageId),
      mine?.countsInMenu,
    )
  }

  /**
   * What is new in the chat for the caller since `afterId` -- the one query the wallet asks on
   * its beat (E-017): the new messages of all the caller's conversations, oldest first and the
   * caller's own among them, the id to go on from, and in how many conversations something
   * waits unread, for the mark in the menu.
   *
   * Without `afterId` the caller stands nowhere yet: the answer says where they stand and hands
   * out no messages -- the threads come with the contact window, as before.
   *
   * ⛔ First where the caller stands, then what is new: one read after the other, not side by
   * side. Without messages `latestId` is the highest id the first read saw, and the wallet goes on
   * from there. Side by side, the first read could see a message that arrived after the second
   * one had looked, and the wallet would move past it without ever getting it. One after the
   * other, the second read starts later and sees what the first one saw.
   *
   * ⚠️ What `latestId` does not promise: that nothing with a lower id comes later. InnoDB hands
   * out the id when a row is inserted and shows the row when it is committed, and two messages
   * written at the same moment can be committed in the other order. A call that runs in between
   * hands out the higher one; the lower one lies below the cursor from then on and this query
   * never hands it out. It is in the thread all the same (chatMessagesWithMember) and shows the
   * next time the thread loads. Accepted as a known limit (#3977): measured, 1 message in 6,000
   * with ten writers at once and a reader asking without pause -- the wallet asks every few
   * seconds. Should groups (P5) make writing at the same moment common, `latestId` can be held
   * back over messages younger than a minute. The wallet is to drop what comes twice by its id
   * (P4b); then it needs no change for that.
   *
   * With `editedCursor` (E-060): the messages whose text was changed since the place it names, so
   * that an open thread shows the new text without loading again -- and `editedCursor` in the
   * answer, where the next call goes on from. Without it the answer only says that place, as it
   * says `latestId` without `afterId`; the two cursors go each their own way.
   *
   * ⛔ The changes are asked for by the database's clock, and with room to spare -- not by a
   * number that counts up, which would have the gap described above. The clock is read with the
   * first read (`summary.now`), before the changes are looked for, and the answer hands on a
   * moment CHAT_EDITS_SETTLE_MS before it: a change stamped earlier and committed a moment after
   * this beat read comes with the next one. So does every change of those seconds once more; the
   * wallet takes a message that comes again as it is. Over the cap, the next call goes on exactly
   * after the last message handed out (nextChatEditsPosition). ⚠️ What that leaves open: a change
   * that takes longer than those seconds to be committed, and a thread the wallet loaded more
   * than those seconds before its first answer here. Either shows when the thread loads again.
   *
   * With `reactedCursor` (migration 0158): the messages whose reactions were changed since the
   * place it names, and `reactedCursor` in the answer -- the same way by the other clock
   * (`reacted_at`), with the same room to spare and the same going on over the cap. A cursor of
   * its own: a wallet from before the reactions sends none and is handed none.
   *
   * With `readBy` (Chat E-093): how far each member named there has read in their conversation of
   * two with the caller, in `readUpTo`, in the order they were named -- read in one statement for
   * all of them, each conversation found by the pair of the caller and that member
   * (dbSelectDirectChatPartnersLastRead), so no pair the caller is not part of is ever read. A
   * community left empty is the caller's, without a read of its own: a member signs in on their own
   * community's server. A member of another community gets null (partnerReadUpTo). Without
   * `readBy` -- a wallet from before the ticks sends none -- `readUpTo` is empty and nothing is
   * read.
   */
  @Authorized([RIGHTS.READ_OWN_CHAT])
  @Query(() => ChatUpdate)
  async newChatMessagesSince(
    @Args() { afterId, limit, editedCursor, reactedCursor, readBy }: NewChatMessagesSinceArgs,
    @Ctx() context: Context,
  ): Promise<ChatUpdate> {
    // ⛔ Counted in the HTTP request's budget before anything is looked up, as the pages are: a
    // document may repeat this field under any number of aliases (RequestBudget).
    context.requestBudget.chatUpdatesServed += 1
    const served = context.requestBudget.chatUpdatesServed
    if (served > CHAT_UPDATES_MAX_PER_REQUEST) {
      throw new LogError('Too many chat updates requested at once', served)
    }
    const caller = callerOf(context)
    // The transfers the caller received and has not seen count as unread too (Chat E-086): a
    // person once, whether a message of theirs waits as well -- the conversations are asked for
    // their persons only where a transfer waits at all.
    const [summary, transfers] = await Promise.all([
      dbSelectChatUnreadSummary(caller),
      unreadTransfersOfUser(getUser(context)),
    ])
    const transfersOnly =
      transfers.size === 0
        ? 0
        : personsWithOnlyTransfersUnread(
            transfers,
            await dbSelectDirectChatPartnersUnreadOrUncounted(caller),
          )
    const unreadTransfers = unreadTransfersSummary(transfers)
    const settled = new Date(summary.now.getTime() - CHAT_EDITS_SETTLE_MS)
    const cap = limit ?? CHAT_UPDATE_MESSAGES_DEFAULT
    const nothing: { messages: ChatMessageSelect[]; hasMore: boolean } = {
      messages: [],
      hasMore: false,
    }
    const news =
      afterId === null || afterId === undefined
        ? nothing
        : await dbSelectChatMessagesSince(caller, { afterId, limit: cap })
    const changes =
      editedCursor === null || editedCursor === undefined
        ? nothing
        : await dbSelectChatMessagesEditedAfter(caller, {
            after: chatEditsPosition(editedCursor),
            limit: cap,
          })
    const reactions =
      reactedCursor === null || reactedCursor === undefined
        ? nothing
        : await dbSelectChatMessagesReactedAfter(caller, {
            after: chatEditsPosition(reactedCursor),
            limit: cap,
          })
    const partners = (readBy ?? []).map((ref) => {
      const { communityUuid, gradidoID } = memberRefOf(ref)
      return { communityUuid: communityUuid ?? caller.communityUuid, gradidoId: gradidoID }
    })
    const read = await dbSelectDirectChatPartnersLastRead(caller, partners)
    const last = news.messages[news.messages.length - 1]
    const lastChanged = changes.messages[changes.messages.length - 1]
    const lastReacted = reactions.messages[reactions.messages.length - 1]
    return new ChatUpdate(
      // The last one handed out -- under hasMore not the highest there is, so that the next call
      // goes on right after it.
      last ? last.id : summary.latestId,
      summary.unreadConversations + transfersOnly,
      summary.unreadUncounted,
      await chatMessagesOf(news.messages, caller),
      news.hasMore,
      await chatMessagesOf(changes.messages, caller),
      chatEditsCursor(
        nextChatEditsPosition(
          settled,
          changes.hasMore && lastChanged?.editedAt
            ? { editedAt: lastChanged.editedAt, id: lastChanged.id }
            : null,
        ),
      ),
      await chatMessagesOf(reactions.messages, caller),
      // A place in the order of the other clock: the moment is the reactions', in the field the
      // place of a changed text has it in.
      chatEditsCursor(
        nextChatEditsPosition(
          settled,
          reactions.hasMore && lastReacted?.reactedAt
            ? { editedAt: lastReacted.reactedAt, id: lastReacted.id }
            : null,
        ),
      ),
      unreadTransfers.count,
      unreadTransfers.latestId,
      partners.map((partner) =>
        partnerReadUpTo(
          caller,
          partner,
          read.find((entry) => isSameChatMember(entry.partner, partner))?.lastReadMessageId,
        ),
      ),
    )
  }

  /**
   * Moves the caller's read pointer in the conversation with `ref` up to `upToMessageId`,
   * never down. False where there is no such conversation, or the caller is not in it;
   * nothing is written then.
   */
  @Authorized([RIGHTS.READ_OWN_CHAT])
  @Mutation(() => Boolean)
  async markChatConversationRead(
    @Args() { ref, upToMessageId }: MarkChatConversationReadArgs,
    @Ctx() context: Context,
  ): Promise<boolean> {
    const caller = callerOf(context)
    const conversation = await directChatConversationWith(caller, ref)
    if (!conversation) {
      return false
    }
    const result = await dbUpdateChatConversationMemberLastRead(
      conversation.id,
      caller,
      upToMessageId,
    )
    return result.success
  }

  /**
   * Marks the transfers the caller received from `ref` as seen, up to the booking
   * `upToTransactionId` (Chat E-086): their conversation showed them -- the thread hands the
   * newest transfer it showed, and the older ones stood above it. Answers how many were seen just
   * now; 0 is no failure -- seen before, or nothing of that person's to see. Only the caller's own
   * RECEIVE bookings from that person are taken, whatever id is handed.
   */
  @Authorized([RIGHTS.READ_OWN_CHAT])
  @Mutation(() => Int)
  async markChatTransfersSeen(
    @Args() { ref, upToTransactionId }: MarkChatTransfersSeenArgs,
    @Ctx() context: Context,
  ): Promise<number> {
    const user = getUser(context)
    const { communityUuid, gradidoID } = memberRefOf(ref)
    const partner = {
      communityUuid: await resolveCommunityUuid(communityUuid),
      gradidoId: gradidoID,
    }
    return dbMarkReceivedTransfersSeen(user.id, partner, upToTransactionId)
  }

  /**
   * Marks one transfer the caller received as seen: they opened it in the booking list (Chat
   * E-086, Bernd: "nur wenn die Transaktion geöffnet wurde") -- that one, an older one of the same
   * person stays unread. False where the id is no RECEIVE booking of the caller's.
   */
  @Authorized([RIGHTS.READ_OWN_CHAT])
  @Mutation(() => Boolean)
  async markTransferSeen(
    @Args() { transactionId }: MarkTransferSeenArgs,
    @Ctx() context: Context,
  ): Promise<boolean> {
    return dbMarkReceivedTransferSeen(getUser(context).id, transactionId)
  }

  /**
   * Writes a message to one member (P3a) and hands back the sender's own copy, as the sender
   * reads it. For a member of this community the copy is the one row both of them read; for a
   * member of another community it goes out over the peer api, and the copy says how that went.
   *
   * A message may carry a picture (P7), checked before anything else happens -- the way the
   * avatar is checked -- and refused as CHAT_IMAGE_NOT_ACCEPTED with the reason, nothing filed.
   * To a member of another community the picture travels with the message, and the recipient's
   * server checks and files it the same way (P7b). Where the request would be larger than the
   * other server takes, the message is refused, TOO_LARGE_ACROSS_BORDER, before anything is filed
   * or sent (a backstop, see deliverChatMessageAcrossBorder).
   *
   * Whether it goes out as a mail as well: the first message between the two always does
   * (E-024, decided here against this server's own table, before anything is filed); after it,
   * what the sender asked for -- unless the recipient muted the conversation. The copy carries
   * the wish and what became of it (E-034, `mailState`): MAILED, or MUTED where the recipient's
   * quiet held the mail back.
   *
   * ⛔ The row IS the message. What could not be filed was not sent, and no mail goes out for
   * it -- unlike the form "send an e-mail", where the mail is the message and the row an extra.
   *
   * A delivery to another community that failed is not sent: CHAT_MESSAGE_NOT_SENT: NOT_DELIVERED.
   * The copy stays FAILED (E-019: written first, then delivered) -- what a retry starts from
   * (#4409). No way to deliver at all -- no community authenticated through the handshake, no
   * uuid to name the recipient by -- files nothing. No silent true (D V03, section 1).
   *
   * `replyTo`: the message of their conversation this one answers (checkedReplyTo); anything
   * else is refused, CHAT_MESSAGE_NOT_SENT: UNKNOWN_REPLY, before anything is filed. The copy
   * carries the quotation (`replyTo`). ⚠️ To a member of another community the request does not
   * carry it yet: the sender's copy quotes, the other server files an ordinary message.
   *
   * `origin` MAP: sent from the map profile's "say hello". Where the message is the first of the
   * two, it is noted as an event as well (CHAT_HELLO_SEND, the community figures), once it is
   * filed -- on both ways. A later message, or one without `origin`, writes none; neither does
   * one that could not be filed. An event that cannot be written is logged; the message stays sent.
   */
  @Authorized([RIGHTS.SEND_CHAT_MESSAGE])
  @Mutation(() => ChatMessage)
  async sendChatMessage(
    @Args() { ref, body, notify: requested, image, replyTo, origin }: SendChatMessageArgs,
    @Ctx() context: Context,
  ): Promise<ChatMessage> {
    const images = image ? [await acceptedPicture(image, context)] : []
    const senderUser = getUserLegacy(context)
    const caller = callerOf(context)
    const { communityUuid, gradidoID } = memberRefOf(ref)
    const other = { communityUuid: await resolveCommunityUuid(communityUuid), gradidoId: gradidoID }
    if (isSameChatMember(caller, other)) {
      throw new LogError('CHAT_MESSAGE_NOT_SENT: TO_ONESELF')
    }
    const conversation = await dbFindDirectChatConversation(caller, other)
    const notify = chatMessageNotify(requested, conversation !== null)
    const replyToMessageUuid = await checkedReplyTo(replyTo, caller, conversation?.id ?? null)
    // No conversation yet: the first message of the two, as for the mail above (E-024). A later
    // one finds the conversation -- so does the retry after an attempt that could not be filed,
    // as filing opens the conversation before the message. Two first messages sent at the same
    // moment, from two devices, both count.
    const helloFromMap = origin === ChatMessageOrigin.MAP && conversation === null

    if (await isHomeCommunity(other.communityUuid)) {
      const recipientUser = await findUserByUuids(other.communityUuid, other.gradidoId)
      if (!recipientUser) {
        throw new LogError('CHAT_MESSAGE_NOT_SENT: UNKNOWN_RECIPIENT', other.gradidoId)
      }
      const stored = await deliverChatMessageLocally({
        senderUser,
        recipientUser,
        subject: null,
        body,
        notify,
        requireStored: true,
        letter: false,
        images,
        replyToMessageUuid,
      })
      if (!stored) {
        throw new LogError('CHAT_MESSAGE_NOT_SENT: NOT_STORED')
      }
      if (helloFromMap) {
        await insertHelloFromMapEvent(senderUser.id, recipientUser.id)
      }
      const [copy] = await chatMessagesOf([stored], caller)
      return copy
    }

    const receiverCom = await dbFindAuthenticatedForeignCommunityByIdentifier(other.communityUuid)
    if (!receiverCom || !other.gradidoId.isV4()) {
      throw new LogError('CHAT_MESSAGE_NOT_SENT: NO_WAY_TO_DELIVER', other.communityUuid)
    }
    const { stored, error } = await deliverChatMessageAcrossBorder({
      senderUser,
      receiverCom,
      recipientGradidoId: other.gradidoId,
      subject: null,
      body,
      notify,
      requireStored: true,
      letter: false,
      images,
      replyToMessageUuid,
    })
    if (error !== null) {
      createLogger().warn(`chat message not delivered (${error})`)
      throw new LogError('CHAT_MESSAGE_NOT_SENT: NOT_DELIVERED')
    }
    if (!stored) {
      throw new LogError('CHAT_MESSAGE_NOT_SENT: NOT_STORED')
    }
    if (helloFromMap) {
      // The recipient is a member of another community: the row names nobody for them.
      await insertHelloFromMapEvent(senderUser.id, null)
    }
    const [copy] = await chatMessagesOf([stored], caller)
    return copy
  }

  /**
   * A picture of a chat message (P7), as base64: for a member of the conversation of its
   * message, while the message is not marked deleted (dbSelectChatMessageImageForMember). Null
   * for everything else -- no such picture, somebody who is not in the conversation, a deleted
   * message, something that is no uuid --, with nothing that tells these apart.
   *
   * The way the avatar's picture comes (memberAvatarFull; E-041, point 5): GraphQL, base64, one
   * picture per call. An address of its own with a cache header belongs to Gradido 2.
   *
   * Nothing of the picture is written to the log; the request log leaves the answer out
   * (plugins.ts).
   */
  @Authorized([RIGHTS.READ_OWN_CHAT])
  @Query(() => String, { nullable: true })
  async chatMessageImage(
    @Arg('imageUuid', () => String) imageUuid: string,
    @Ctx() context: Context,
  ): Promise<string | null> {
    // ⛔ Counted in the HTTP request's budget before anything is read: a document may repeat this
    // field under any number of aliases, up to 35 KB a picture (RequestBudget).
    context.requestBudget.chatImagesServed += 1
    const served = context.requestBudget.chatImagesServed
    if (served > CHAT_IMAGES_MAX_PER_REQUEST) {
      throw new LogError('Too many chat pictures requested at once', served)
    }
    const parsed = v.safeParse(uuidv4Schema, imageUuid)
    if (!parsed.success) {
      return null
    }
    const found = await dbSelectChatMessageImageForMember(parsed.output, callerOf(context))
    return found.success ? found.value.toString('base64') : null
  }

  /**
   * Mutes the conversation with `ref` for the caller, or lifts it (E-024): while it is muted, no
   * mail about a chat message in it reaches the caller, whatever the other member asks for. A
   * letter from the form "send an e-mail" still does -- the quiet is about chat messages
   * (E-034). The caller's own mark and nobody else's. The other member learns of it only where
   * it held back a mail they asked for: their copy says MUTED (E-034).
   *
   * False where there is no conversation yet, and nothing is written: before the first message
   * there is nothing to mute -- and the first message goes out as a mail anyway.
   */
  @Authorized([RIGHTS.READ_OWN_CHAT])
  @Mutation(() => Boolean)
  async setChatConversationMuted(
    @Args() { ref, muted }: SetChatConversationMutedArgs,
    @Ctx() context: Context,
  ): Promise<boolean> {
    const caller = callerOf(context)
    const conversation = await directChatConversationWith(caller, ref)
    if (!conversation) {
      return false
    }
    const result = await dbUpdateChatConversationMemberMuted(
      conversation.id,
      caller,
      muted ? new Date() : null,
    )
    return result.success
  }

  /**
   * Whether what waits unread in the conversation with `ref` counts in the caller's number at
   * "Chat" -- in the menu, on the app's icon, at their face in the admin --, their transfers
   * included. The dot at the person stays either way. The caller's own choice, beside the mute
   * mark, which is about the mails; the other member never learns of it. False where there is no
   * conversation yet, and nothing is written.
   */
  @Authorized([RIGHTS.READ_OWN_CHAT])
  @Mutation(() => Boolean)
  async setChatConversationCountsInMenu(
    @Args() { ref, countsInMenu }: SetChatConversationCountsInMenuArgs,
    @Ctx() context: Context,
  ): Promise<boolean> {
    const caller = callerOf(context)
    const conversation = await directChatConversationWith(caller, ref)
    if (!conversation) {
      return false
    }
    return (await dbUpdateChatConversationMemberCountsInMenu(conversation.id, caller, countsInMenu))
      .success
  }

  /**
   * A fresh video room for a call (V1): on one of the servers that passed the last check,
   * each of them equally likely, named with the server's prefix and 12 random characters. The
   * check runs in the process every ten minutes (chatVideoServerPool), never in this request.
   * The room is stored nowhere and names nobody: the wallet sends the address as an ordinary chat
   * message (V2), and the room is open to whoever has it. What is written is THAT a room was
   * handed out (CHAT_VIDEO_ROOM_CREATE, for the community figures): the member's account number
   * and the time, never the room's name -- and nothing where no room was handed out.
   *
   * Behind SEND_CHAT_MESSAGE, because the room is asked for to be sent: an account that may not
   * write may not start a call either (RESTRICTED_WHILE_UNCONFIRMED).
   *
   * No server passed the last check, or the first check after a start is not through yet:
   * CHAT_VIDEO_NO_SERVER. The log gets the host, never the room name -- whoever knows it can
   * join the call.
   *
   * With `serverId` (V5): on the server the member chose -- one of chatVideoServerChoices -- and
   * on no other. Where that one is no longer to be had (switched off, not answering since the
   * choice was shown, gone from the list): CHAT_VIDEO_SERVER_UNAVAILABLE, and the wallet says so.
   */
  @Authorized([RIGHTS.SEND_CHAT_MESSAGE])
  @Query(() => ChatVideoRoom)
  async chatVideoRoom(
    @Args() { serverId }: ChatVideoRoomArgs,
    @Ctx() context: Context,
  ): Promise<ChatVideoRoom> {
    // ⛔ Counted in the HTTP request's budget, as the pages are: a document may repeat this field
    // under any number of aliases (RequestBudget).
    context.requestBudget.chatVideoRoomsServed += 1
    const served = context.requestBudget.chatVideoRoomsServed
    if (served > CHAT_VIDEO_ROOMS_MAX_PER_REQUEST) {
      throw new LogError('Too many chat video rooms requested at once', served)
    }
    let server: ChatVideoServer
    if (serverId != null) {
      const wanted = chatVideoServerPool.pickServer(serverId)
      if (!wanted) {
        throw new LogError('CHAT_VIDEO_SERVER_UNAVAILABLE', serverId)
      }
      server = wanted.server
    } else {
      const chosen = chatVideoServerPool.pick()
      if (!chosen) {
        throw new LogError('CHAT_VIDEO_NO_SERVER')
      }
      server = chosen.server
    }
    const user = getUser(context)
    await dbInsertEvent({
      type: EventType.CHAT_VIDEO_ROOM_CREATE,
      affectedUserId: user.id,
      actingUserId: user.id,
    })
    return roomOn(server)
  }

  /**
   * The servers a member may choose for a call (V5): those chatVideoRoom hands rooms out on
   * right now -- ticked in the admin page's list and passed the last check --, in the list's
   * order. Empty where there is none, as before the first check is through. Asked afresh
   * whenever the choice is shown: a check every ten minutes may take a server out or bring it
   * back.
   *
   * Behind SEND_CHAT_MESSAGE, as the room is: the choice is for a call to be started.
   */
  @Authorized([RIGHTS.SEND_CHAT_MESSAGE])
  @Query(() => [ChatVideoServerChoice])
  chatVideoServerChoices(): ChatVideoServerChoice[] {
    return chatVideoServerPool
      .choices()
      .map(({ id, server }) => new ChatVideoServerChoice(id, server.host, server.operator))
  }
}
