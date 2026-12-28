// AI-GENERATED — not an architecture reference

import { useApolloClient, useMutation, useQuery } from '@vue/apollo-composable'
import {
  computed,
  defineComponent,
  nextTick,
  onBeforeUnmount,
  type PropType,
  type Ref,
  ref,
  shallowRef,
  toRaw,
  toRef,
  watch,
} from 'vue'
import { useI18n } from 'vue-i18n'
import { ChatBubble, type ChatBubbleMessage } from '@/components/Chat/ChatBubble'
import { ChatComposeBar } from '@/components/Chat/ChatComposeBar'
import { ChatImageView } from '@/components/Chat/ChatImageView'
import type { ContactUser } from '@/components/Contacts/contactDisplay'
import { openChatImageView, rememberChatImage } from '@/composables/useChatImages'
import { noteChatMessageSent } from '@/composables/useChatSent'
import { useChatThreadSearch } from '@/composables/useChatThreadSearch'
import { useChatTransfers } from '@/composables/useChatTransfers'
import {
  onChatMessages,
  onChatMessagesEdited,
  onChatMessagesReacted,
  pollChatNow,
  watchChatRead,
} from '@/composables/useChatUpdates'
import { useChatWindowSize } from '@/composables/useChatWindowSize'
import { fetchMemberAvatars, memberAvatarProps } from '@/composables/useMemberAvatars'
import { useOwnTransfers } from '@/composables/useOwnTransfers'
import { useThanksNudges } from '@/composables/useThanksNudges'
import { useAppToast } from '@/composables/useToast'
import {
  isTransactionReactionUnderway,
  onTransactionReaction,
  reactToTransaction,
  transferReactions,
} from '@/composables/useTransactionReactions'
import {
  chatMessagesWithMemberQuery,
  editChatMessage,
  markChatConversationRead,
  markChatTransfersSeen,
  sendChatMessage,
  setChatMessageReaction,
} from '@/graphql/chat.graphql'
import {
  chatGroupMessagesQuery,
  markChatGroupRead,
  sendChatGroupMessage,
} from '@/graphql/chatGroups.graphql'
import { useWalletStore } from '@/store/useWalletStore'
import { chatDraftFor, chatGroupDraftKey } from '@/utils/chatDraft'
import { chatEditProblem, withChatMessagesEdited } from '@/utils/chatEdit'
import { managesChatGroup } from '@/utils/chatGroupRoles'
import { chatImageRefusal } from '@/utils/chatImage'
import { chatMemberKey } from '@/utils/chatMemberKey'
import { CHAT_NOTIFY_EMAIL } from '@/utils/chatNotify'
import {
  chatReactionToSend,
  offersChatReactions,
  withChatMessagesReacted,
} from '@/utils/chatReactions'
import { chatReadingPlace, chatReadingPlaceOffset } from '@/utils/chatReadingPlace'
import { dropChatReturnNote, noteChatReturn, takeHeldChatText } from '@/utils/chatReturn'
import { chatVideoInvitation } from '@/utils/chatVideoCalendar'
import { readChatVideoInvite } from '@/utils/chatVideoInvite'
import { chatVideoRoomOf, videoJoinedAt } from '@/utils/chatVideoJoined'
import { memberAlias } from '@/utils/gradidoAddress'
import { callNudgeStart, callNudgeState, membersToThank } from '@/utils/thanksNudge'
import IMdiChatOutline from '~icons/mdi/chat-outline'
import classes from './ChatThread.module.scss'

/** How many messages a page holds -- the server's own default, written out. */
const PAGE_SIZE = 50

/** The other person by the pair (KF-004), as the server is asked by it. */
type MemberRef = { gradidoID: string; communityUuid: string | null }

/** A member as a message, a group or its window names one: the pair, and the alias where known. */
type ThreadUser = {
  gradidoID?: string | null
  communityUuid?: string | null
  alias?: string | null
}

/** One of them who can be named in the send form: the pair complete. */
type NamedUser = ThreadUser & { gradidoID: string; communityUuid: string }

/** The group a thread is the thread of, as `chatGroupsQuery` delivers it -- what is read here. */
type ThreadGroup = {
  groupUuid: string
  conversationId: number
  title?: string | null
  role?: string | null
  memberCount: number
  createdBy?: ThreadUser | null
}

type ChatImage = { imageUuid: string; width: number; height: number }

/**
 * A message as the server's page holds it (chat.graphql): what its bubble reads off it
 * (ChatBubbleMessage), and what the thread itself reads beside that.
 */
type ChatMessage = ChatBubbleMessage & {
  id: number
  messageUuid: string
  conversationId: number
  groupUuid?: string | null
  mine: boolean
  createdAt: string
  body: string
  replyTo?: (NonNullable<ChatBubbleMessage['replyTo']> & { messageUuid: string }) | null
  // A transfer's own (`transferBubble`), which a message has none of.
  key?: undefined
  transfer?: undefined
  transactionId?: undefined
}

/** A booking between the two as useChatTransfers holds it -- the fields the thread itself reads. */
type Booking = {
  id: number
  typeId: string
  amount: string | number
  balanceDate: string
  memo: string
  greeting?: ChatBubbleMessage['greeting']
  linkId?: number | null
  picture?: ChatBubbleMessage['picture']
  canReact?: boolean | null
}

/** A transfer as a bubble (`transferBubble`). */
type TransferBubble = {
  key: string
  transfer: true
  mine: boolean
  createdAt: string
  subject: string
  body: string
  greeting: ChatBubbleMessage['greeting']
  linkId: number | null
  greetingSender: string
  picture: ChatBubbleMessage['picture']
  transactionId: number
  reactions: ChatBubbleMessage['reactions']
  canReact: boolean
  // A message's own, which a transfer has none of.
  id?: undefined
  messageUuid?: undefined
  sender?: undefined
  senderUser?: undefined
  images?: undefined
  replyTo?: undefined
}

/** What stands in the thread: a message, or a transfer between the two. */
type ThreadItem = ChatMessage | TransferBubble

/** A page of the thread, and the query's answer it stands in under the query's name (`THREAD.page`). */
type ThreadPage = {
  messages: ChatMessage[]
  hasMore: boolean
  mutedByMe?: boolean | null
  countsInMenu?: boolean | null
  partnerReadUpTo?: number | null
}
type ThreadData = Record<string, ThreadPage>

/** What the bar sends: the words, the wish about mail, and a picture where one goes along. */
type Outgoing = { body: string; notify: string; image?: { data?: unknown } | null }

/** A change of a message's words. */
type Change = { messageUuid: string; body: string }

/** The message the bar's next message answers, as the bar shows it (`replying`). */
type Reply = {
  id: number
  messageUuid: string
  mine: boolean
  name: string
  text: string
  hasImage: boolean
}

/** What became of a message sent (`post`). */
type Posted = { own: ChatMessage | null; refusal: string | null }

/** The reader's place (utils/chatReadingPlace). */
type ReadingPlace = NonNullable<ReturnType<typeof chatReadingPlace>>

/** What the thread asks of its bar (ChatComposeBar, exposed). */
type ComposeBarHandle = { draft: () => string; fit: () => void; focus: () => void }

/** What the thread hands its window (`expose`, at the end of `setup`). */
export type ChatThreadHandle = {
  deliver: (message: { body: string; notify: string }) => Promise<boolean>
  edit: (changed: Change) => Promise<string>
  searchStep: (by: number) => void
  invitationInRoom: (roomUrl: string, messageUuid: string) => string | null
}

export const ChatThread = defineComponent({
  name: 'ChatThread',
  props: {
    /**
     * The other person, named by the pair (KF-004): `{ gradidoID, communityUuid }`. Null in a
     * group's thread, which is named by `group` instead.
     */
    member: { type: Object as PropType<ContactUser | null>, default: null },
    /**
     * The group this is the thread of (P5), as `chatGroupsQuery` delivers it: its uuid, the
     * conversation its messages carry, its name, the member's own part in it, how many are in it.
     * Null in the thread with one person. One of the two is given; the thread takes it once.
     */
    group: { type: Object as PropType<ThreadGroup | null>, default: null },
    /** Their name, for the thread's accessible name and the writer of their messages. */
    alias: { type: String, default: '' },
    /**
     * The pair as the window keys the thread (`chatMemberKey`: lower case, a missing community
     * written as this one's). It is how the thread knows this person's FIRST message when it
     * arrives in a thread that holds none yet -- there is no conversation id to go by then.
     * Without it the key is made from `member` as it stands.
     */
    memberKey: { type: String, default: '' },
    /**
     * "Hallo …" for the field where the two have no conversation yet (E-055): the contact window
     * hands it in when it was opened from a group. Empty otherwise.
     */
    greeting: { type: String, default: '' },
    /** Only the text, no paperclip: the contact window's first form (E-055). */
    textOnly: { type: Boolean, default: false },
    /**
     * What the window's search field holds (E-057); '' while the search is closed. The thread
     * searches itself for it (useChatThreadSearch) and says what it found (`search`).
     */
    search: { type: String, default: '' },
    /**
     * The group's members as its window holds them (chatGroupMembersQuery): whom the member may
     * thank after a video call of their own in the group (W2, Bernd 28.10.2026). Null in the thread
     * with one person; empty while the window has not had them yet.
     */
    groupMembers: { type: Array as PropType<{ user?: ThreadUser | null }[] | null>, default: null },
  },
  /**
   * `chatConversation`: what the thread knows about the conversation once its first page is in --
   * `{ exists, mutedByMe, countsInMenu }`, and again whenever either changes (the first message makes it
   * exist). The window draws its bell from it: one question on opening answers both the thread
   * and the bell (E-017), the window does not ask a second time.
   *
   * `openMember`: in a group, the writer whose name was tapped over their message (E-053).
   *
   * `search`: what the search found (E-057) -- `{ searching, count, current, busy, capped }`, for
   * the window's bar -- whenever any of it changes.
   *
   * `duplicateVideo`: "Duplizieren" under a video invitation (E-058) -- the invitation, for the
   * window's question before a call.
   *
   * `editVideo`: "Bearbeiten" at a video invitation of one's own (E-060) -- `{ message, invitation }`,
   * for the window's question, where its topic and its time are changed. The text of every other
   * message is changed here, in the bar.
   *
   * `thank`: "Danke sagen" under a video invitation of one's own (W2) -- for the window, which opens
   * the send form with this person named, the way its own button "Gradido senden" does. In a
   * group's thread the user of the member chosen comes with it, and the send form names them.
   * Nothing is remembered here (E-043 B): the member's own bookings tell whom they thanked -- but
   * in the thread of two with the transfers switched off, which holds none.
   */
  emits: [
    'chatConversation',
    'openMember',
    'search',
    'duplicateVideo',
    'forwardMessage',
    'editVideo',
    'thank',
  ],
  setup(props, { emit, slots, expose }) {
    const { t, d, n, locale } = useI18n()

    /**
     * The pair, taken ONCE. The thread is made when the window opens and gone when it closes
     * (the window is `lazy`), and ContactWindow gives it a new key for another person -- so it
     * never has to follow a member that changes under it. A `communityUuid` of null is this
     * community, as the server reads it.
     */
    /**
     * A group's thread (P5) or the thread with one person -- taken once, as the pair is: the group's
     * window gives the thread a new key for another group, as the contact window does for another
     * person.
     */
    const inGroup = props.group !== null
    const groupUuid = props.group?.groupUuid ?? null

    const memberRef: MemberRef | null =
      inGroup || !props.member
        ? null
        : {
            gradidoID: props.member.gradidoID,
            communityUuid: props.member.communityUuid ?? null,
          }

    /**
     * What the two kinds of thread are asked by, and the names their answers come under: a group by
     * its uuid (chatGroups.graphql), a person by the pair. Everything else -- pages, arrivals, one's
     * own copy, the read pointer -- goes the same way for both.
     */
    const THREAD = inGroup
      ? { query: chatGroupMessagesQuery, page: 'chatGroupMessages', copy: 'sendChatGroupMessage' }
      : {
          query: chatMessagesWithMemberQuery,
          page: 'chatMessagesWithMember',
          copy: 'sendChatMessage',
        }

    /**
     * ⛔ `network-only`: every opening asks the server. A window that showed the answer of the
     * last opening out of the cache would put a thread on screen that is missing whatever was
     * written since -- worse than a moment of an empty box. The answer is still written to the
     * cache, and that is what `fetchMore` merges older pages into; the cache is emptied at
     * logout, so nothing of it reaches the next member on this device.
     */
    const threadVariables = inGroup
      ? { groupUuid, limit: PAGE_SIZE }
      : { ref: memberRef, limit: PAGE_SIZE }
    const { result, error, fetchMore } = useQuery(THREAD.query, threadVariables, {
      fetchPolicy: 'network-only',
    })
    const { mutate: markRead } = useMutation(inGroup ? markChatGroupRead : markChatConversationRead)
    const { mutate: markTransfersSeen } = useMutation(markChatTransfersSeen)
    const { mutate: sendToServer } = useMutation(inGroup ? sendChatGroupMessage : sendChatMessage)
    const { mutate: changeOnServer } = useMutation(editChatMessage)
    const { mutate: reactOnServer } = useMutation(setChatMessageReaction)
    const { client: apolloClient } = useApolloClient()

    const page = computed(() => result.value?.[THREAD.page] ?? null)
    const messages = computed<ChatMessage[]>(() => page.value?.messages ?? [])
    const hasMore = computed(() => Boolean(page.value?.hasMore))

    /**
     * The transfers between the two (useChatTransfers), beside the messages and apart from them:
     * nothing the chat counts goes by them -- not the read pointer, not the page before the smallest
     * id, not whether the conversation exists. They only stand in the thread where they fall in
     * time, as bubbles of their own.
     */
    const store = useWalletStore()
    /**
     * Whether this thread holds the transfers between the two: the member's own switch (Einstellungen
     * › Nachrichten), on unless switched off -- null is a store from before the field. Never in a
     * group: a transfer is between two (E-050 F6). Taken once, as the thread takes its person.
     */
    const transfersInThread = !inGroup && store.transfersInChat !== false
    const {
      transfers: transfersHeld,
      settled: transfersSettled,
      failed: transfersFailed,
      hasMore: transfersHaveMore,
      loadOlderTransfers,
      takeReaction: takeTransferReaction,
      // The pair is null in a group's thread, where the transfers are switched off (`enabled`) and
      // nobody is asked for.
    } = useChatTransfers(apolloClient, memberRef as MemberRef, { enabled: transfersInThread })
    // useChatTransfers is JavaScript, and its list begins empty: its type says nothing of what it
    // holds.
    const transfers = transfersHeld as Ref<Booking[]>

    /** The group's name, where this is a group's thread (P5). */
    const groupTitle = computed(() => props.group?.title ?? '')

    /** The thread's name for the ear: whom it is with -- or which group it is. */
    const threadLabel = computed(() =>
      inGroup
        ? t('chatGroup.label', { name: groupTitle.value })
        : t('chatThread.label', { name: props.alias }),
    )

    /**
     * Whether the member opened the group: then everybody else in it had the mail "taken in" from
     * them, and the empty thread says so (the mockup). Anybody else reads only that nothing is written
     * yet -- they were taken in by somebody, or came later.
     */
    const openedByMe = computed(
      () =>
        inGroup &&
        Boolean(props.group?.createdBy?.gradidoID) &&
        // By the Gradido ID alone, as the group's window asks it: in P5 every member is of this
        // community (E-026).
        (props.group?.createdBy?.gradidoID ?? '').toLowerCase() ===
          String(store.gradidoID ?? '').toLowerCase(),
    )

    /** What an empty thread says. Two written-out keys each, for the i18n lint. */
    const emptyWords = computed(() => {
      if (!inGroup) {
        return t('chatThread.empty')
      }
      return openedByMe.value ? t('chatGroup.emptyOpened') : t('chatGroup.empty')
    })

    /**
     * Whether the bar offers the announcement (E-050 F5): the owner and the moderators -- and only
     * where anybody else is in the group to announce to. Read off the group as the window holds it, so
     * a part changed while the window is open counts at once.
     */
    const announceTo = computed(() =>
      inGroup && props.group ? Math.max(0, props.group.memberCount - 1) : 0,
    )
    const canAnnounce = computed(
      () => inGroup && managesChatGroup(props.group?.role) && announceTo.value > 0,
    )

    /**
     * ⚠️ Decided on the PAGE, not on `loading`. vue-apollo sets `loading` for a `fetchMore` too,
     * and never clears it where the fetch fails -- a thread built on `loading` would vanish
     * while older messages load, and stay gone after one failed to.
     */
    const state = computed(() => {
      if (page.value) {
        return messages.value.length ? 'thread' : 'empty'
      }
      if (error.value) {
        return 'error'
      }
      return 'loading'
    })

    /**
     * Whether the member's next message is their first in a conversation the other one began
     * (Bernd, 09.10.2026, E-066): the bar's box "also by e-mail" begins ticked for it. Between two
     * only, and only where every page of the conversation is read -- with older pages still unread
     * nobody can say that none of them holds a message of the member's own, and then the box stays
     * as it always was. The transfers between the two do not count: the box is about chat messages.
     *
     * A message of one's own that came back "not delivered" (E-019) does not count either: it is
     * stored here and reached nobody, so the next one is still the first the other one gets -- a
     * hello from the map that did not get across the border, written once more in the conversation,
     * would otherwise go without the mail the first one was to bring. "Not delivered yet" counts:
     * whether that one arrived is not known.
     */
    const firstOwn = computed(
      () =>
        !inGroup &&
        state.value === 'thread' &&
        !hasMore.value &&
        !messages.value.some((message) => message.mine && message.deliveryState !== 'FAILED'),
    )

    /**
     * Whether the three short answers stand over the field (Bernd, 09.10.2026, E-069): in a
     * conversation the other one began, for as long as the member has neither written nor sent
     * anything in it. Written: no message of their own that reached the other one (`firstOwn`).
     * Sent: no transfer of their own among the transfers between the two -- with all of them read,
     * and not before the first page of them has answered, or the answers would stand for a moment
     * over a transfer on its way into the thread.
     */
    const helloBack = computed(
      () =>
        firstOwn.value &&
        transfersSettled.value &&
        !transfersHaveMore.value &&
        !transfers.value.some((booking) => booking.typeId === 'SEND'),
    )

    const at = (iso: string) => new Date(iso).getTime()

    /**
     * A transfer as a bubble (Bernd, 28.09.2026): "formatiert wie eine E-Mail, nur etwas kürzer" --
     * the mail's own words bold over it ("Frank-Tisch hat Dir 10,00 Gradido gesendet"; for the one
     * who sent it "Du hast Bernd 10,00 Gradido gesendet"), the booking's memo under them. On the
     * side of whoever sent it, as a message is.
     */
    const transferBubble = (booking: Booking): TransferBubble => {
      const mine = booking.typeId === 'SEND'
      const amount = n(Math.abs(Number(booking.amount)), 'decimal')
      return {
        key: `transfer-${booking.id}`,
        transfer: true,
        mine,
        createdAt: booking.balanceDate,
        subject: mine
          ? t('chatThread.transferSent', { name: props.alias, amount })
          : t('chatThread.transferReceived', { name: props.alias, amount }),
        body: booking.memo,
        // The thank-you greeting the booking was made from, where it was (ZE-019): the bubble shows
        // its motif and sets its line in handwriting. Null for every other transfer.
        greeting: booking.greeting ?? null,
        // For a greeting that carries a photo in the place of a motif: the link the photo is asked
        // for by, and whose photo it is -- the sender of the booking, by the name the card showed.
        linkId: booking.linkId ?? null,
        greetingSender: mine ? memberAlias(store.username, store.gradidoID) : props.alias,
        // The picture the sender added to the transfer (ZE-016): a motif, or that it is a photo of
        // their own -- null for every other transfer, and for a booking made from a greeting.
        picture: booking.picture ?? null,
        // What that photo is asked for by: the id of the member's own row of the booking.
        // ⛔ Not `linkId` above -- a link and a booking are two ranges of numbers.
        transactionId: booking.id,
        // The emoji the recipient answered the transfer with (Bernd, 11.10.2026), in the shape the
        // reactions to a message have -- and whether the member may set one here: the server's
        // word, on their own row of a transfer from a member of this community.
        reactions: transferReactions(booking),
        canReact: booking.canReact === true,
      }
    }

    /**
     * How far back the thread can be shown without a gap: while either list has older pages, not
     * past the oldest thing it holds -- a message from before the oldest transfer asked for would
     * stand beside transfers that are not there yet. "Load older" moves it back.
     */
    const horizon = computed(() => {
      const limits: number[] = []
      if (hasMore.value && messages.value.length) {
        limits.push(at(messages.value[0].createdAt))
      }
      if (transfersHaveMore.value && transfers.value.length) {
        limits.push(at(transfers.value[0].balanceDate))
      }
      return limits.length ? Math.max(...limits) : -Infinity
    })

    /**
     * The messages in their own order (E-018) with the transfers between them, each before the first
     * message that came after it -- from the horizon on.
     */
    const timeline = computed(() => {
      const due = transfers.value.filter((booking) => at(booking.balanceDate) >= horizon.value)
      const shown: ThreadItem[] = []
      let next = 0
      for (const message of messages.value) {
        const when = at(message.createdAt)
        if (when < horizon.value) {
          continue
        }
        while (next < due.length && at(due[next].balanceDate) < when) {
          shown.push(transferBubble(due[next]))
          next += 1
        }
        shown.push(message)
      }
      while (next < due.length) {
        shown.push(transferBubble(due[next]))
        next += 1
      }
      return shown
    })

    /**
     * What the box shows. The chat's own state (`state`) goes by the messages -- whether the
     * conversation exists, whether the next message is the first -- and the box by all it holds: a
     * pair with transfers and no message yet has a thread to show. "Empty" waits for the transfers,
     * so the empty box does not stand for a moment over transfers on their way.
     */
    const view = computed(() => {
      if (state.value === 'error' || state.value === 'loading') {
        return state.value
      }
      if (timeline.value.length > 0) {
        return 'thread'
      }
      return transfersSettled.value ? 'empty' : 'loading'
    })

    /**
     * The newest transfer the member received that the thread shows, by its booking's id -- 0 while
     * none stands in it (Chat E-086). Only while the box shows the thread: the transfers can be there
     * before the messages, and with them a timeline the box does not draw while the messages are on
     * their way or could not be loaded. A transfer beyond the horizon is not shown and not counted.
     * The thread asks its transfers once (useChatTransfers): one that arrives later is seen with the
     * next opening.
     */
    const newestReceivedShown = computed(() =>
      view.value === 'thread'
        ? timeline.value.reduce(
            (newest, item) =>
              item.transfer && !item.mine ? Math.max(newest, item.transactionId) : newest,
            0,
          )
        : 0,
    )
    let transfersMarkedUpTo = 0
    watch(newestReceivedShown, (newest) => {
      if (inGroup || newest <= transfersMarkedUpTo) {
        return
      }
      transfersMarkedUpTo = newest
      markTransfersShown(newest)
    })

    /**
     * The suggestion to thank after a video call (W2 of the waves of gratitude, utils/thanksNudge):
     * under the member's own invitation, half an hour after the call began, "Möchtest Du Dich bei …
     * für das Gespräch bedanken?" with "Danke sagen" and "Nicht jetzt" -- where the window can take
     * the member to the send form with this person: the pair complete, as its button asks. And under
     * somebody else's invitation the member went into from this wallet (E-043 C, Bernd 05.11.2026),
     * half an hour after their own click (utils/chatVideoJoined): in a conversation of two the person
     * to thank is then the one who invited, the other person; in a group, the members as always.
     *
     * In a group's thread (Bernd, 28.10.2026): "Möchtest Du Dich für das Gespräch bedanken?" with
     * "Jemandem danken", which shows the members to choose from -- one tap on one takes the member
     * to the send form with them. Whom the member thanked since the call began is read off their own
     * bookings (E-043 B, Bernd 05.11.2026): that member is no longer among them, and once all are,
     * the line goes.
     *
     * In both kinds of conversation what was thanked is what was booked: the tap remembers nothing --
     * a thank-you begun and not sent leaves the line, and what was booked counts on every device
     * (with one person too since 06.11.2026, Bernd: "Ja, mitnehmen"). "Nicht jetzt" ends the line.
     * ⚠️ Only where the member switched the transfers in the conversation off does the thread of two
     * hold none: there "Danke sagen" is remembered on this device -- the line would never end after a
     * thank-you otherwise --, and a thank-you sent another way does not end it; "Nicht jetzt" does.
     */
    const thanksOffered = inGroup || Boolean(props.member?.gradidoID && props.member?.communityUuid)
    const { isSeen: thanksSeen, markSeen: markThanksSeen } = useThanksNudges()

    /** The member themselves among a group's members, as the members' dialog knows them. */
    const isMe = (user: ThreadUser | null | undefined) =>
      String(user?.gradidoID ?? '').toLowerCase() === String(store.gradidoID ?? '').toLowerCase()

    /**
     * Whom the member may thank in a group's thread: the members but themselves, in the order the
     * window holds them, each with name and face (ThanksNudge's `choices`) -- only who can be named in
     * the send form, as the contact window's button asks.
     */
    const thanksMembers = computed(() =>
      (props.groupMembers ?? [])
        .map((member) => member.user)
        .filter((user): user is NamedUser =>
          Boolean(user?.gradidoID && user.communityUuid && !isMe(user)),
        )
        .map((user) => ({
          key: chatMemberKey(user),
          label: memberAlias(user.alias, user.gradidoID),
          avatar: memberAvatarProps(user),
          user,
        })),
    )

    /**
     * The member's own transfers, in a group's thread only (useOwnTransfers): what tells whom they
     * thanked since a call began. ⛔ Whatever the switch for transfers in the conversation says
     * (`store.transfersInChat`): nothing of a transfer is shown here, a name is only left out -- and
     * with the switch off a thank-you would otherwise never end the line, now that the tap remembers
     * nothing. The thread of two keeps its own (useChatTransfers).
     */
    const ownTransfers = inGroup ? useOwnTransfers(apolloClient) : null

    /**
     * The time the line goes by: a quiet clock of the thread's own, once a minute while the thread is
     * open, so that the line comes while the member sits in the conversation -- without asking the
     * server anything; the chat's beat is left as it is. And at once when the page comes back into
     * sight: the member comes back from the call, in another app or another tab.
     */
    const THANKS_CLOCK_MS = 60 * 1000
    const now = ref(Date.now())
    if (thanksOffered) {
      const clock = setInterval(() => {
        now.value = Date.now()
      }, THANKS_CLOCK_MS)
      const backInSight = () => {
        if (!document.hidden) {
          now.value = Date.now()
        }
      }
      document.addEventListener('visibilitychange', backInSight)
      onBeforeUnmount(() => {
        clearInterval(clock)
        document.removeEventListener('visibilitychange', backInSight)
      })
    }

    /** Somebody else's video invitation read by its link: its room and, planned, its time. */
    const invitationByLink = (body: string) => {
      const call = chatVideoInvitation(body)
      if (!call) {
        return null
      }
      return {
        room: call.room,
        topic: call.topic,
        when: call.start ? { start: call.start, end: call.end } : null,
      }
    }

    /**
     * The video invitations in the thread a line after the call may stand under, by message id, each
     * with what it says. The member's own read as the window reads one to change it (`startEdit`):
     * word for word, in the member's language and time zone now -- an own invitation the wallet does
     * not read as its own words gets no line. Somebody else's by its link (Bernd, 06.11.2026): the
     * first address of Gradido's own form in the message (chatVideoInvitation, as "Duplizieren" under
     * it reads it, E-058), in whatever language and time zone it was written; the line under it waits
     * for the member's click (E-043 C). Apart from the clock, so that its minute does not read every
     * message again.
     */
    const invitations = computed(() => {
      const found = new Map()
      if (!thanksOffered) {
        return found
      }
      const i18n = { t, d, locale: locale.value }
      for (const message of messages.value) {
        const invitation = message.mine
          ? readChatVideoInvite(i18n, message.body)
          : invitationByLink(message.body)
        if (invitation) {
          found.set(message.id, { message, invitation })
        }
      }
      return found
    })

    /**
     * When the member went into the room of an invitation from this wallet (utils/chatVideoJoined):
     * the time of their first click, on this device and within the seven days -- or null. Read for
     * every invitation; the rule takes it only for somebody else's (callNudgeStart).
     */
    const joinedAt = (message: ChatMessage) =>
      videoJoinedAt(store.gradidoID, message.messageUuid, now.value)

    /**
     * The invitation a clicked video link stands in (E-043 C, Bernd 06.11.2026: the device notes the
     * invitation that was clicked): the message's uuid, where the thread reads that message as an
     * invitation into the room the link leads into -- for the window to note the member's click by
     * (utils/chatVideoJoined). null for a message that is no invitation, one into another room, and
     * one the thread does not hold. The very message, not another that carries the same room: a call
     * duplicated ahead for the next week keeps its room (E-058), and a link handed on again does too.
     * The room's address itself is kept nowhere.
     *
     * @param {string} roomUrl the link as it was clicked, with or without its addition
     * @param {string} messageUuid the message it stands in (ChatBubble)
     * @returns {string | null}
     */
    const invitationInRoom = (roomUrl: string, messageUuid: string): string | null => {
      const room = chatVideoRoomOf(roomUrl)
      const id = String(messageUuid ?? '').toLowerCase()
      if (!room || !id) {
        return null
      }
      for (const { message, invitation } of invitations.value.values()) {
        if (String(message.messageUuid ?? '').toLowerCase() !== id) {
          continue
        }
        return chatVideoRoomOf(invitation.room) === room ? message.messageUuid : null
      }
      return null
    }

    /**
     * In a group's thread, the beginning of the earliest call whose line is due by its time now
     * (callNudgeStart) -- one's own, or somebody else's the member went into from here -- null where
     * none is, and before the window has the members. The member's own transfers are asked back to it
     * once the first line is due (W7), and once for the opening of the window: not on opening for
     * nothing, not on the chat's beat. The minute clock above brings it where a call turns half an
     * hour old while the member reads -- for the one invited, half an hour after their click; "Zurück"
     * from the send form opens the window anew, and it asks anew.
     */
    const groupCallsDueSince = computed(() => {
      if (!inGroup || !thanksMembers.value.length) {
        return null
      }
      let earliest = null
      for (const { message, invitation } of invitations.value.values()) {
        const start = callNudgeStart({
          invitation,
          message,
          now: now.value,
          seen: thanksSeen('call', message.messageUuid),
          videoJoinedAt: joinedAt(message),
        })
        if (start !== null && (earliest === null || start < earliest)) {
          earliest = start
        }
      }
      return earliest
    })
    if (ownTransfers) {
      watch(
        groupCallsDueSince,
        (since) => {
          if (since !== null) {
            ownTransfers.ask(since)
          }
        },
        { immediate: true },
      )
    }

    /**
     * The messages the line stands under now, by id -- each with whom the member may still thank in
     * a group's thread (membersToThank: the bubble's choice), null in the thread of two. The
     * transfers count once they are known: with one person once their first page has answered, in a
     * group once every page of the member's own that was asked for is in. Before that, a thank-you
     * on its way is not known, and the line would stand for a moment over it. Nor where they failed:
     * an empty list is not "no thank-you since" (coderabbit, #4210).
     */
    const thanksDue = computed(() => {
      const due = new Map()
      // In a group there is nobody to choose before the window has the members.
      if (inGroup && !thanksMembers.value.length) {
        return due
      }
      let transfersKnown = null
      if (ownTransfers) {
        transfersKnown = ownTransfers.transfers.value
      } else if (transfersSettled.value && !transfersFailed.value) {
        transfersKnown = transfers.value
      }
      for (const { message, invitation } of invitations.value.values()) {
        const occasion = {
          invitation,
          message,
          now: now.value,
          seen: thanksSeen('call', message.messageUuid),
          videoJoinedAt: joinedAt(message),
        }
        const line = callNudgeState({
          ...occasion,
          transfers: transfersKnown,
          group: inGroup,
          members: thanksMembers.value,
          ownCommunityUuid: store.communityUuid,
        })
        if (line !== 'show') {
          continue
        }
        const choices = inGroup
          ? membersToThank({
              members: thanksMembers.value,
              transfers: transfersKnown,
              // 'show' only for a call that has a beginning (callNudgeState).
              start: callNudgeStart(occasion) as number,
              ownCommunityUuid: store.communityUuid,
            })
          : null
        due.set(message.id, choices)
      }
      return due
    })

    /**
     * "Danke sagen", or a member chosen in a group's thread: to the window, which opens the send form
     * -- with the member chosen, in a group. Nothing is remembered where the thread knows the
     * bookings (E-043 B): what the member then books ends the line, and a send form left without
     * sending leaves it standing. Only the thread of two with the transfers switched off holds none:
     * there the answer is remembered on this device, or the line would not end after a thank-you.
     */
    const thankAfterCall = (message: ChatMessage, user?: ThreadUser) => {
      if (!inGroup && !transfersInThread) {
        markThanksSeen('call', message.messageUuid)
      }
      if (user) {
        emit('thank', user)
      } else {
        emit('thank')
      }
    }

    /** "Nicht jetzt": answered -- the line goes and does not come back for this call. */
    const dismissThanks = (message: ChatMessage) => markThanksSeen('call', message.messageUuid)

    /** The local calendar day of a message: what the date line above a day names. */
    const dayKey = (date: Date) =>
      [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ].join('-')

    /**
     * The timeline, a day at a time. The messages are not sorted: they come in the order they
     * arrived on this server (E-018), an older page in front of the ones already there, and the
     * transfers stand between them by their time.
     */
    const days = computed(() => {
      const groups: { key: string; date: Date; messages: ThreadItem[] }[] = []
      for (const message of timeline.value) {
        const date = new Date(message.createdAt)
        const key = dayKey(date)
        const last = groups[groups.length - 1]
        if (last?.key === key) {
          last.messages.push(message)
        } else {
          groups.push({ key, date, messages: [message] })
        }
      }
      return groups
    })

    /**
     * In a group (P5): the messages that begin a run of the same writer within a day. The face and the
     * name stand over those, and the bubbles after them go without (ChatBubble) -- a date line begins
     * a new run. One's own messages end a run and begin none.
     */
    const runStarts = computed(() => {
      const starts = new Set()
      if (!inGroup) {
        return starts
      }
      for (const day of days.value) {
        let before = null
        for (const message of day.messages) {
          const writer = message.mine ? null : chatMemberKey(message.sender)
          if (writer && writer !== before) {
            starts.add(message.id)
          }
          before = writer
        }
      }
      return starts
    })

    /**
     * The faces of the writers in a group's thread (P5), asked the way the lists ask for theirs:
     * whoever's picture is not on this device yet, in one question; the bubbles draw them from the
     * store (memberAvatarProps). One's own messages carry no face.
     */
    if (inGroup) {
      watch(
        messages,
        (list) => {
          const writers = new Map()
          for (const message of list) {
            const writer = message.senderUser
            if (!message.mine && writer?.gradidoID) {
              writers.set(chatMemberKey(writer), writer)
            }
          }
          if (writers.size > 0) {
            fetchMemberAvatars(apolloClient, [...writers.values()])
          }
        },
        { immediate: true },
      )
    }

    /**
     * The highest id that was on screen while the page was out of sight -- read by nobody yet, so
     * the pointer waits for the page to come back into sight. 0 while nothing waits.
     */
    let unseenUpTo = 0

    /**
     * Moves the read pointer to the highest id on screen -- but only while the page is in sight
     * (E-017: the pointer is the highest id SHOWN, and a thread in a tab in the background shows
     * nothing to anybody). Otherwise it waits for the page to come back. The window is open, or
     * this thread would not exist: it is made when the window opens and gone when it closes.
     *
     * Once the server has it, the beat asks at once (`pollChatNow`), so the mark in the menu is
     * right within a second and not only with the next beat.
     *
     * `quiet`: the member did nothing to cause this one -- a message arrived, or the page came back
     * into sight -- so it leaves the session clock alone (`renewSession`, plugins/apolloProvider.js).
     *
     * A failure is let go: it leaves these messages counted as unread until the next opening, which
     * is nothing the member is waiting on.
     */
    const markShown = (upToMessageId: number, { quiet = false } = {}) => {
      if (document.hidden) {
        unseenUpTo = Math.max(unseenUpTo, upToMessageId)
        return
      }
      unseenUpTo = 0
      const options = quiet ? { context: { renewSession: false } } : undefined
      const pointer = inGroup ? { groupUuid, upToMessageId } : { ref: memberRef, upToMessageId }
      Promise.resolve(markRead(pointer, options))
        .then(() => pollChatNow())
        .catch(() => {
          // Let go, as said above: counted as unread until the next opening.
        })
    }

    /**
     * The newest received transfer that was on screen while the page was out of sight, as
     * `unseenUpTo` is for the messages: it is marked seen once the page is back. 0 while none waits.
     */
    let unseenTransfersUpTo = 0

    /**
     * Marks the transfers the member received from this person as seen, up to the newest one the
     * thread shows (Chat E-086, Bernd, 26.10.2026: a transfer counts as unread until it was seen) --
     * and the older ones with it, as the read pointer takes the older messages: also one beyond the
     * horizon, which the thread brings with "load older". Only while the page is in sight, as
     * `markShown`; the server
     * takes only the member's own RECEIVE bookings from this person. Then the beat asks at once, so
     * the dot and the mark in the menu go within a second. A failure is let go: the transfers stay
     * unread until the next opening.
     */
    const markTransfersShown = (upToTransactionId: number, { quiet = false } = {}) => {
      if (document.hidden) {
        unseenTransfersUpTo = Math.max(unseenTransfersUpTo, upToTransactionId)
        return
      }
      unseenTransfersUpTo = 0
      const options = quiet ? { context: { renewSession: false } } : undefined
      Promise.resolve(markTransfersSeen({ ref: memberRef, upToTransactionId }, options))
        .then(() => pollChatNow())
        .catch(() => {
          // Let go, as said above: counted as unread until the next opening.
        })
    }

    const onVisibility = () => {
      if (document.hidden) {
        return
      }
      if (unseenUpTo !== 0) {
        markShown(unseenUpTo, { quiet: true })
      }
      if (unseenTransfersUpTo !== 0) {
        markTransfersShown(unseenTransfersUpTo, { quiet: true })
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisibility))

    /**
     * The way back into this conversation, should iOS start the wallet over while the member is in
     * another app (utils/chatReturn): noted as the page goes out of sight, let go as it comes back
     * into sight or the thread closes -- whom it is with, and the words in the field not sent yet.
     * After such a start, the words come back into the field (`heldText`, handed over in memory).
     */
    const composeBar = ref<ComposeBarHandle | null>(null)
    /** Whom the way back leads to: the person by the pair, a group by its uuid. */
    // One of the two is given (see the props): a group has its uuid, a person the pair.
    const returnTo = (inGroup ? { groupUuid } : memberRef) as { groupUuid: string } | MemberRef
    const noteReturn = () => {
      if (document.hidden) {
        noteChatReturn(store.gradidoID, returnTo, composeBar.value?.draft() ?? '')
      } else {
        dropChatReturnNote(store.gradidoID)
      }
    }
    document.addEventListener('visibilitychange', noteReturn)
    onBeforeUnmount(() => {
      document.removeEventListener('visibilitychange', noteReturn)
      dropChatReturnNote(store.gradidoID)
    })

    /**
     * Whoever wrote a message that is not one's own: the other person in a thread of two; in a group
     * the writer the server named with the message -- their alias, or their id where they have none
     * (memberAlias), also for a member who has left the group since.
     */
    const writerOf = (message: ChatMessage) =>
      inGroup
        ? memberAlias(
            message.senderUser?.alias,
            message.senderUser?.gradidoID ?? message.sender?.gradidoID,
          )
        : props.alias

    /**
     * A picture large (ChatImageView): who sent it -- "Du" for one's own, the other person's name
     * otherwise -- and, for the dialog's name ("Bild von {name}"), one's own name where it is one's own
     * picture. When it arrived, its caption, and the button that opened it, for the focus to go back to.
     */
    const openImage = ({
      message,
      image,
      opener,
    }: {
      message: ChatMessage
      image: ChatImage
      opener: unknown
    }) => {
      const ownName = store.username || store.firstName || ''
      openChatImageView({
        imageUuid: image.imageUuid,
        width: image.width,
        height: image.height,
        who: message.mine ? t('chatThread.you') : writerOf(message),
        name: message.mine ? ownName : writerOf(message),
        at: message.createdAt,
        caption: message.body,
        opener,
      })
    }

    /**
     * What the member wrote in this conversation and did not send (Bernd, 11.10.2026): it waits while
     * the window is closed (utils/chatDraft), and the bar begins with it the next time. The thread
     * only says which conversation this is -- by the pair as the window keys it, a group by its
     * uuid --; the bar reads and writes.
     */
    const draft = chatDraftFor(
      () => store.gradidoID,
      inGroup
        ? chatGroupDraftKey(groupUuid)
        : props.memberKey || chatMemberKey(memberRef, store.communityUuid),
    )

    /**
     * The words a start held for this conversation, taken only when the bar can show them -- when
     * the first page is in. Before that they stay where the start put them: a first page that fails
     * shows no bar, and the next opening of the window takes them (coderabbit, PR #3999). A watcher
     * runs before the render it belongs to, so the bar is made with them.
     *
     * They go to the bar as the draft they are: the member's own words, which are kept on when the
     * window closes over them untouched -- not as words the window hands in, which are the window's.
     */
    let heldTaken = false
    watch(
      state,
      (now) => {
        if (heldTaken || (now !== 'thread' && now !== 'empty')) {
          return
        }
        heldTaken = true
        const words = takeHeldChatText(returnTo)
        if (words) {
          draft.keep({ text: words })
        }
      },
      { immediate: true },
    )

    /**
     * The words the window hands the bar: where the two have never written, the greeting it handed in
     * (E-055). The bar reads them once, when it is made, and begins with them unless a draft of the
     * member's waits; a thread with messages hands in none.
     */
    const openingText = computed(() => (state.value === 'empty' ? props.greeting : ''))

    /**
     * The read pointer on opening, to the highest id the first page brought (E-017: the marker is
     * the row number). Not for an empty thread -- there is nothing to have read -- not for an older
     * page, which holds only what lies below the pointer anyway, and not for one's own message:
     * one's own never count as unread. The server never moves it back. Messages that arrive later
     * move it themselves (`takeChatArrivals`).
     *
     * ⛔ Decided on the FIRST PAGE, not on the list: a message sent from here lands in the same
     * list, and a thread that opened empty would otherwise move the pointer to one's own message
     * the moment it is there.
     */
    let marked = false

    /**
     * How far the other member of a conversation of two has read it (Chat E-093, the two ticks): the
     * id of the message up to which, 0 where nothing yet -- null where it is not known: before the
     * first page, in a group, and with a member of another community, where the server cannot know.
     * The latest number is the one: the beat names the member only after the page landed, asks one
     * question at a time, and the server's pointer only grows.
     */
    const partnerReadUpTo = ref<number | null>(null)
    const takeReadUpTo = (upTo: unknown) => {
      if (typeof upTo === 'number') {
        partnerReadUpTo.value = upTo
      }
    }
    let stopReadWatch: (() => void) | null = null
    onBeforeUnmount(() => stopReadWatch?.())

    /**
     * The ticks behind the time of a message (E-093): 'read' up to where the other member has read,
     * 'delivered' above it -- on one's own messages, where it is known. None on a transfer: it has no
     * message id.
     */
    const receiptOf = (message: ThreadItem) => {
      if (!message.mine || message.transfer || partnerReadUpTo.value === null) {
        return null
      }
      return message.id <= partnerReadUpTo.value ? 'read' : 'delivered'
    }

    watch(page, (firstPage) => {
      if (marked || !firstPage) {
        return
      }
      marked = true
      if (firstPage.messages.length > 0) {
        markShown(Math.max(...firstPage.messages.map((message: ChatMessage) => message.id)))
      }
      // The ticks from the first page on, and from then on with every answer of the beat. Where the
      // server cannot know -- a group, a member of another community -- the page says null, and that
      // stays so for the life of the thread: nothing is watched.
      if (typeof firstPage.partnerReadUpTo === 'number') {
        partnerReadUpTo.value = firstPage.partnerReadUpTo
        stopReadWatch = watchChatRead(memberRef, takeReadUpTo)
      }
      // Whatever arrived while the page was on its way -- and whatever was changed.
      takeWaitingArrivals()
      takeWaitingEdits()
      takeWaitingReactions()
    })

    /**
     * What the thread knows about the conversation, told to the window (see `emit` above).
     *
     * ⚠️ The values watched one by one, not one object: the window keeps the bell's state
     * itself once it is known, and an object made anew on every page would tell it the opening's
     * `mutedByMe` again after every message sent -- undoing a bell the member has just switched.
     * The conversation exists where the thread has messages; the first one sent makes it so.
     */
    const chatConversationKnown = computed(() => state.value !== 'loading')
    const chatConversationExists = computed(() => state.value === 'thread')
    const mutedByMe = computed(() => Boolean(page.value?.mutedByMe))
    const countsInMenu = computed(() => page.value?.countsInMenu !== false)
    watch(
      [chatConversationKnown, chatConversationExists, mutedByMe, countsInMenu],
      ([known, exists, muted, counts]) => {
        if (known) {
          emit('chatConversation', { exists, mutedByMe: muted, countsInMenu: counts })
        }
      },
    )

    /** The scrolling box and what it holds, once the thread is on screen. */
    const scroller = ref<HTMLElement | null>(null)
    const content = ref<HTMLElement | null>(null)

    /**
     * Whether the thread follows its newest message: from the opening until the reader scrolls up,
     * or asks for older messages.
     *
     * ⛔ One scroll to the bottom when the page lands is NOT enough, measured in the probe. The
     * page can land before the window is shown -- the box is still `display: none`, zero high,
     * and the scroll does nothing; the thread then opened at its OLDEST message, in two runs of
     * four. And a font that arrives after the page makes the content taller by a line. So the
     * thread follows the bottom whenever its box or its content changes size (ResizeObserver),
     * for as long as the reader has not gone elsewhere.
     */
    let followNewest = true
    /** Where the thread itself last put the box, following the newest message. */
    let pinnedAt = 0

    const scrollToNewest = () => {
      const box = scroller.value
      if (!box) {
        return
      }
      box.scrollTop = box.scrollHeight
      pinnedAt = box.scrollTop
    }

    /**
     * ⚠️ "Gone elsewhere" means scrolled UP past where the thread put the box -- not merely "not
     * at the bottom". The browser reports the thread's own scroll a frame later, and a font that
     * arrived in between has made the content taller: measured against the new height the report
     * says 20 px short of the bottom, and the thread would have stopped following on its own
     * doing.
     */
    const noteWhereTheReaderIs = () => {
      const box = scroller.value
      if (!box) {
        return
      }
      const atBottom = box.scrollHeight - box.clientHeight - box.scrollTop < 2
      followNewest = atBottom || (followNewest && box.scrollTop >= pinnedAt - 1)
    }

    // The newest message is the one at the bottom, and that is where a thread opens.
    watch(
      view,
      (now, before) => {
        if (now === 'thread' && before !== 'thread') {
          scrollToNewest()
        }
      },
      { flush: 'post' },
    )

    let resizes: ResizeObserver | null = null
    watch(
      scroller,
      (box) => {
        resizes?.disconnect()
        resizes = null
        if (!box || typeof ResizeObserver === 'undefined') {
          return
        }
        resizes = new ResizeObserver(() => {
          if (followNewest) {
            scrollToNewest()
          }
        })
        resizes.observe(box)
        if (content.value) {
          resizes.observe(content.value)
        }
      },
      { flush: 'post' },
    )
    onBeforeUnmount(() => resizes?.disconnect())

    const loadingOlder = ref(false)
    const olderFailed = ref(false)

    /**
     * Where the reader stood while an older page is on its way: the distance from the bottom, and
     * whether the keyboard was on the button. Null when no page is on its way.
     */
    let placeFromBottom: number | null = null
    let focusWasOnOlder = false

    /**
     * ⚠️ The place is put back once the older messages are ON SCREEN -- after the render, in a
     * watcher -- and not after `await fetchMore()`. Measured in the probe: the call returns before
     * Apollo has written the merged page, so the box was still as high as before, the correction
     * came out as 0, and the reader was thrown to the top of the new page.
     *
     * What was on screen stays where it was, as far from the bottom as before, with the older
     * messages above it. The box sets `overflow-anchor: none` so the browser does not do the same
     * on its own -- browsers that anchor would move it a second time, and Safari would not move
     * it at all.
     */
    watch(
      timeline,
      () => {
        const box = scroller.value
        // One's own message, at the bottom: the thread goes down to it (the sender asked it to
        // follow, see `send`). Without this the new bubble would wait for the browser to report
        // a new size, which a test cannot see and a slow phone reports late.
        if (placeFromBottom === null) {
          if (followNewest) {
            scrollToNewest()
          }
          return
        }
        if (box) {
          box.scrollTop = box.scrollHeight - placeFromBottom
        }
        placeFromBottom = null
        // The button goes once the first message and the first transfer are in. Focus that stood
        // on it would fall out of the window; it goes to the thread instead, where the keyboard was.
        if (focusWasOnOlder && !hasMore.value && !transfersHaveMore.value) {
          box?.focus({ preventScroll: true })
        }
        focusWasOnOlder = false
        // What arrived while the older page was on its way, now that the reader's place is kept --
        // and what was changed meanwhile.
        takeWaitingArrivals()
        takeWaitingEdits()
        takeWaitingReactions()
        takeWaitingTransferReactions()
      },
      { flush: 'post' },
    )

    /** An older page in front of the one on screen. */
    const withOlderPage = (
      previous: ThreadData,
      { fetchMoreResult }: { fetchMoreResult?: ThreadData },
    ) => {
      const older = fetchMoreResult?.[THREAD.page]
      if (!older) {
        return previous
      }
      return {
        ...previous,
        [THREAD.page]: {
          ...previous[THREAD.page],
          hasMore: older.hasMore,
          messages: [...older.messages, ...previous[THREAD.page].messages],
        },
      }
    }

    /** The older page on its way, for a second caller to wait for (the search, E-057). */
    let olderInFlight: Promise<void> | null = null

    /**
     * The page before the smallest id on screen, and the older transfers -- from whichever list the
     * horizon stands at, both where it stands at both; the watcher above keeps the reader's place.
     *
     * True once a page was asked for and came back (or failed -- `olderFailed` says so); false where
     * there was none to ask. A call while a page is on its way waits for that one: the search asks
     * for pages while the member may press "load older" (useChatThreadSearch).
     */
    const loadOlder = async (event?: Event) => {
      if (loadingOlder.value) {
        await olderInFlight
        return true
      }
      const oldestMessage =
        hasMore.value && messages.value.length ? at(messages.value[0].createdAt) : -Infinity
      const oldestTransfer =
        transfersHaveMore.value && transfers.value.length
          ? at(transfers.value[0].balanceDate)
          : -Infinity
      const olderMessages =
        hasMore.value && messages.value.length > 0 && oldestMessage >= oldestTransfer
      const olderTransfers = transfersHaveMore.value && oldestTransfer >= oldestMessage
      if (!olderMessages && !olderTransfers) {
        return false
      }
      const box = scroller.value
      followNewest = false
      placeFromBottom = box ? box.scrollHeight - box.scrollTop : null
      focusWasOnOlder =
        Boolean(event?.currentTarget) && document.activeElement === event?.currentTarget
      loadingOlder.value = true
      olderFailed.value = false
      olderInFlight = (async () => {
        try {
          await Promise.all([
            olderMessages
              ? fetchMore({
                  variables: { before: Math.min(...messages.value.map((message) => message.id)) },
                  updateQuery: withOlderPage,
                })
              : null,
            olderTransfers ? loadOlderTransfers() : null,
          ])
        } catch {
          olderFailed.value = true
          placeFromBottom = null
          focusWasOnOlder = false
          takeWaitingArrivals()
          takeWaitingEdits()
          takeWaitingReactions()
          takeWaitingTransferReactions()
        } finally {
          loadingOlder.value = false
        }
      })()
      await olderInFlight
      return true
    }

    /**
     * The search (E-057, useChatThreadSearch): a hit is put in the middle of the box, and the thread
     * stops following its newest message -- the reader is where the hit is now, as after scrolling up.
     * Only the box moves, not the window around it.
     */
    const showItem = (key: string | number) => {
      const box = scroller.value
      const item = content.value?.querySelector<HTMLElement>(`[data-key="${key}"]`)
      if (!box || !item) {
        return
      }
      followNewest = false
      const offset = item.getBoundingClientRect().top - box.getBoundingClientRect().top
      box.scrollTop += offset - Math.max(0, (box.clientHeight - item.offsetHeight) / 2)
    }

    /** Moves once an older page is on screen: more messages, more transfers, or no more of either. */
    const searchProgress = computed(
      () =>
        `${messages.value.length}:${transfers.value.length}:${hasMore.value}:${transfersHaveMore.value}`,
    )

    const {
      currentKey,
      result: searchResult,
      step: searchStep,
    } = useChatThreadSearch({
      typed: toRef(props, 'search'),
      timeline,
      canLoadOlder: computed(() => hasMore.value || transfersHaveMore.value),
      loadedCount: computed(() => messages.value.length + transfers.value.length),
      olderFailed,
      progress: searchProgress,
      loadOlder: () => loadOlder(),
      show: showItem,
    })
    // useChatThreadSearch is JavaScript, and its key begins as null: an item's `data-key` once a hit
    // is shown.
    const searchKey = currentKey as Ref<string | number | null>
    watch(searchResult, (now) => emit('search', now))

    /**
     * The reader's place while the window around the thread is made large, or small again (E-077, the
     * switch between the magnifier and the cross): the lines reflow, and what stood at the top edge
     * of the box stays there (utils/chatReadingPlace). Nothing to keep while the thread follows its
     * newest message -- the bottom is the place then, and the box's own observer keeps it (above).
     *
     * ⚠️ Read in a `sync` watcher: the place has to be read BEFORE the window changes, and the window
     * is an ancestor -- it is patched before a `pre` watcher of this component runs. Put back once
     * the change is on screen (`post`).
     *
     * ⛔ A place the other window cannot put at its top edge is HELD, not lost. Near the thread's end
     * the large window holds everything below the place: its box stops at the bottom, the scroll that
     * follows reads "at the bottom", and from then on the thread follows its newest message. The way
     * back then ended at the thread's END -- under the last lines of the long message whose first
     * line the window was made large for (the second reader, 12.10.2026). So the place is kept
     * together with where the box came to stand, and it is the place put back at the next change,
     * for as long as the box still stands there: a reader who scrolled meanwhile, or a new message
     * the thread went down to, has made another place of it.
     *
     * ⛔ And the hit the search stands on (E-057) stays in the box. `showItem` puts it in the middle,
     * the place kept is the top edge, and in the narrower window what lies between the two is longer:
     * the marked message stood below the fold, the bar still counting it as the one shown.
     */
    const { large: windowLarge } = useChatWindowSize()
    let placeBeforeResize: ReadingPlace | null = null
    /** A place the box could not put at its top edge, and where the box stood instead. */
    let placeHeld: { place: ReadingPlace; scrollTop: number } | null = null
    let hitStoodInFull = false

    const itemOf = (key: string | number) =>
      content.value?.querySelector<HTMLElement>(`[data-key="${key}"]`) ?? null

    /** Whether an item stands in the box from its first line to its last. */
    const standsInFull = (box: HTMLElement, item: HTMLElement) => {
      const frame = box.getBoundingClientRect()
      const { top, bottom } = item.getBoundingClientRect()
      return top >= frame.top - 1 && bottom <= frame.bottom + 1
    }

    watch(
      windowLarge,
      () => {
        const box = scroller.value
        const held = placeHeld
        placeHeld = null
        placeBeforeResize = null
        hitStoodInFull = false
        if (!box || !content.value) {
          return
        }
        if (held && Math.abs(box.scrollTop - held.scrollTop) <= 1) {
          placeBeforeResize = held.place
        } else if (!followNewest) {
          placeBeforeResize = chatReadingPlace(box, content.value.querySelectorAll('[data-key]'))
        }
        const hit = searchKey.value === null ? null : itemOf(searchKey.value)
        hitStoodInFull = hit !== null && standsInFull(box, hit)
      },
      { flush: 'sync' },
    )

    watch(
      windowLarge,
      () => {
        const place = placeBeforeResize
        placeBeforeResize = null
        // First the bar: its field is as high as its text needs at the width it has now, and in the
        // large window that height is the thread's room.
        composeBar.value?.fit()
        const box = scroller.value
        if (!box) {
          return
        }
        const item = place && itemOf(place.key)
        if (item) {
          box.scrollTop += chatReadingPlaceOffset(box, item, place)
          // Short of the place: the box is at an end and cannot go further.
          if (Math.abs(chatReadingPlaceOffset(box, item, place)) > 1) {
            placeHeld = { place, scrollTop: box.scrollTop }
          }
          // What the scroll that follows would say, said now: the observer of the box runs before
          // that scroll is reported, and a thread still "following" from the window before would
          // be taken down to its newest message, away from the place just put back.
          followNewest = box.scrollHeight - box.clientHeight - box.scrollTop < 2
          // An older page on its way keeps the reader's place by its distance from the bottom
          // (above), and that distance is another one in a window of another width.
          if (placeFromBottom !== null) {
            placeFromBottom = box.scrollHeight - box.scrollTop
          }
        }
        const hit = hitStoodInFull && searchKey.value !== null ? itemOf(searchKey.value) : null
        if (hit && searchKey.value !== null && !standsInFull(box, hit)) {
          showItem(searchKey.value)
        }
      },
      { flush: 'post' },
    )

    /**
     * Arrivals the page can take: not twice (an id the thread holds already -- one's own copy comes
     * back with the next beat, and the known limit of the marker can bring one again), and not
     * below the oldest message on screen while there are older pages: those belong to a page not
     * loaded yet, and hung in here they would stand in front of a gap that "load older" could then
     * never fill (it asks for what lies below the smallest id).
     */
    const arrivalsFor = (thread: ThreadPage, chatMessages: ChatMessage[]) => {
      const held = new Set(thread.messages.map((message) => message.id))
      const oldest = thread.messages[0]?.id
      return chatMessages.filter(
        (message) =>
          !held.has(message.id) && !(thread.hasMore && oldest !== undefined && message.id < oldest),
      )
    }

    /**
     * The arrivals in the page on screen, in the order of their ids -- the order in which they came
     * to this server (E-018). The same way into the same list as one's own copy (`withOwnCopy`).
     */
    const withArrivals = (current: ThreadData | null | undefined, arrivals: ChatMessage[]) => {
      const thread = current?.[THREAD.page]
      if (!thread || arrivals.length === 0) {
        return undefined
      }
      return {
        ...current,
        [THREAD.page]: {
          ...thread,
          messages: [...thread.messages, ...arrivals].sort((a, b) => a.id - b.id),
        },
      }
    }

    /**
     * One's own copy into the page on screen, the way every arrival goes: by its id, and not twice
     * -- the beat brings the same copy again a moment later. Its id is nearly always the highest
     * on this server, it was stored a moment ago; a message of the other side that the beat brought
     * while this one was on its way can have been stored first, and then stands before it.
     */
    const withOwnCopy = (current: ThreadData | null | undefined, own: ChatMessage) => {
      const thread = current?.[THREAD.page]
      if (!thread) {
        return undefined
      }
      return withArrivals(current, arrivalsFor(thread, [own]))
    }

    /**
     * Which conversation the arrivals are to be looked for in. A group's is known from the start (P5):
     * the conversation its messages carry. The thread with a person takes the one the messages on
     * screen name, or -- in a thread that holds none yet -- the one this person's first message names,
     * known by the pair of its writer.
     *
     * ⛔ Not a message they wrote in a group (`groupUuid`, build plan P5 Falle 1): it has the same
     * writer, and an empty thread would take the group's conversation for theirs -- the group's
     * messages would then stand in the thread of two.
     *
     * ⚠️ One's own message written into an empty thread from another device names no recipient,
     * so it cannot be told from one to somebody else; it shows with the next opening.
     */
    const chatConversationFor = (chatMessages: ChatMessage[]) => {
      if (inGroup) {
        return props.group?.conversationId ?? null
      }
      return (
        messages.value[0]?.conversationId ??
        chatMessages.find(
          (message) =>
            !message.mine &&
            !message.groupUuid &&
            chatMemberKey(message.sender) === (props.memberKey || chatMemberKey(props.member)),
        )?.conversationId ??
        null
      )
    }

    /**
     * Messages handed on by the beat, held until the page can take them: while the first page is
     * on its way (it may or may not hold them) and while an older page is (its landing puts the
     * reader's place back, and a message added in between would take that place for its own).
     */
    let waitingArrivals: ChatMessage[] = []

    const takeWaitingArrivals = () => {
      if (!page.value || placeFromBottom !== null || waitingArrivals.length === 0) {
        return
      }
      const chatMessages = waitingArrivals
      waitingArrivals = []
      const chatConversationId = chatConversationFor(chatMessages)
      if (chatConversationId === null) {
        return
      }
      const ours = chatMessages.filter((message) => message.conversationId === chatConversationId)
      if (ours.length === 0) {
        return
      }

      let added: ChatMessage[] = []
      apolloClient.cache.updateQuery(
        { query: THREAD.query, variables: threadVariables },
        (current) => {
          if (!current?.[THREAD.page]) {
            return undefined
          }
          added = arrivalsFor(current[THREAD.page], ours)
          return withArrivals(current, added)
        },
      )
      // Only what the other side wrote is news: one's own copies arrive too, and say nothing. In a
      // group, who wrote the last of them.
      const theirs = added.filter((message) => !message.mine)
      if (theirs.length === 0) {
        return
      }
      announce(t('chatThread.arrived', { name: writerOf(theirs[theirs.length - 1]) }))
      markShown(Math.max(...added.map((message) => message.id)), { quiet: true })
    }

    /**
     * The beat's messages (useChatUpdates), all conversations at once; this thread takes its own.
     * Nothing while the thread could not be loaded -- there is no page to hang them into, and the
     * next opening asks anew.
     */
    const takeChatArrivals = (chatMessages: ChatMessage[]) => {
      if (state.value === 'error') {
        return
      }
      waitingArrivals.push(...chatMessages)
      takeWaitingArrivals()
    }
    const stopArrivals = onChatMessages(takeChatArrivals)
    onBeforeUnmount(stopArrivals)

    /**
     * The page on screen with the changed messages in the place of the ones it holds (E-060), and
     * which of them were in fact another message than the one held (withChatMessagesEdited). Nothing
     * to write where none was: the same change comes again with the next beats for some seconds.
     */
    const withChanges = (current: ThreadData | null | undefined, edited: ChatMessage[]) => {
      const thread = current?.[THREAD.page]
      if (!thread) {
        return { next: undefined, changed: [] }
      }
      const { messages, changed } = withChatMessagesEdited(thread.messages, edited) as {
        messages: ChatMessage[]
        changed: ChatMessage[]
      }
      return {
        next:
          changed.length > 0 ? { ...current, [THREAD.page]: { ...thread, messages } } : undefined,
        changed,
      }
    }

    /**
     * Changed messages -- the beat's, and one's own as the server answered them (`change`) -- held
     * until the page can take them: while the first page is on its way (it may have left the server
     * before the change, and the change would then be lost between the two), and while an older page
     * is (its landing puts the reader's place back by the next change of the thread, and a text
     * changed in between would take that place for its own -- as an arrival would).
     */
    let waitingEdits: ChatMessage[] = []

    /**
     * The changes into the page: each takes the place of the message the thread holds under its id --
     * of any conversation, since a message this thread does not hold is passed over, and so is a
     * state older than the one it holds (withChatMessagesEdited). Somebody else's change is said in
     * the status, once: "… hat eine Nachricht geändert".
     */
    const takeWaitingEdits = () => {
      if (!page.value || placeFromBottom !== null || waitingEdits.length === 0) {
        return
      }
      const edited = waitingEdits
      waitingEdits = []
      let changed: ChatMessage[] = []
      apolloClient.cache.updateQuery(
        { query: THREAD.query, variables: threadVariables },
        (current) => {
          const taken = withChanges(current, edited)
          changed = taken.changed
          return taken.next
        },
      )
      const theirs = changed.filter((message) => !message.mine)
      if (theirs.length === 0) {
        return
      }
      announce(t('chatThread.editedBy', { name: writerOf(theirs[theirs.length - 1]) }))
    }

    /**
     * The beat's changed messages (useChatUpdates), all conversations at once -- and one's own change,
     * as the server answered it. Nothing while the thread could not be loaded, as for an arrival.
     */
    const takeChatEdits = (edited: ChatMessage[]) => {
      if (state.value === 'error') {
        return
      }
      waitingEdits.push(...edited)
      takeWaitingEdits()
    }
    const stopEdits = onChatMessagesEdited(takeChatEdits)
    onBeforeUnmount(stopEdits)

    /**
     * Messages whose reactions changed -- the beat's, and the one the member just reacted to, as the
     * server answered it -- held until the page can take them, for the reasons a changed text waits
     * (`waitingEdits`).
     */
    let waitingReactions: ChatMessage[] = []

    /**
     * The reactions into the page: each message the thread holds takes the reactions of its state in
     * `reacted`, by its id -- of any conversation, since a message this thread does not hold is passed
     * over, and so is a state earlier than the one it holds (withChatMessagesReacted). Only the
     * reactions: the words stay as the page has them. Nothing is announced for somebody else's
     * reaction -- it is no news the way a message is, and makes nothing unread.
     */
    const takeWaitingReactions = () => {
      if (!page.value || placeFromBottom !== null || waitingReactions.length === 0) {
        return
      }
      const reacted = waitingReactions
      waitingReactions = []
      apolloClient.cache.updateQuery(
        { query: THREAD.query, variables: threadVariables },
        (current) => {
          const thread = current?.[THREAD.page]
          if (!thread) {
            return undefined
          }
          const { messages: taken, changed } = withChatMessagesReacted(thread.messages, reacted)
          return changed.length > 0
            ? { ...current, [THREAD.page]: { ...thread, messages: taken } }
            : undefined
        },
      )
    }

    /** The beat's messages with changed reactions (useChatUpdates) -- and one's own, as answered. */
    const takeChatReactions = (reacted: ChatMessage[]) => {
      if (state.value === 'error') {
        return
      }
      waitingReactions.push(...reacted)
      takeWaitingReactions()
    }
    const stopReactions = onChatMessagesReacted(takeChatReactions)
    onBeforeUnmount(stopReactions)

    /**
     * Whether the members of this conversation may react to its messages (Bernd, 11.10.2026): in a
     * group, and with a person of this community. Not with a person of another one -- their server
     * holds a copy of every message, a reaction has no way there yet, and what one side alone would
     * see is not offered (offersChatReactions; the server refuses it as well). Taken once, as the
     * pair is.
     */
    const reactionsOffered = inGroup || offersChatReactions(props.member, store.communityUuid)

    /**
     * The messages a reaction of the member's is on its way for, by their uuid -- held for the
     * drawing too: the emoji in such a message's menu take no press meanwhile, and show it.
     */
    const reactionsUnderway = ref(new Set<string>())

    /**
     * An emoji was pressed at a message: the member's reaction -- or, where it is their reaction
     * already, the taking back of it (chatReactionToSend, read off the message as the page holds it
     * NOW: the bubble's may be a moment older). The answer is the message as it stands then; its
     * reactions go into the page the way the beat's do.
     *
     * ⛔ One at a time for a message: a second press while the first is on its way would be read off
     * a state that is about to change -- a reaction set twice in place of set and taken back. The
     * menu takes none meanwhile (`reactionUnderway`: its emoji stand back), so that no press is
     * dropped without a sign; this is the same rule once more, for whatever reaches here all the same.
     *
     * ⛔ `no-cache`, and into the page by `takeChatReactions`, for the reason a changed text goes
     * that way (`change`): Apollo would write the answer into the cache the moment it comes, also
     * while an older page is on its way.
     */
    const reactTo = async ({ message, emoji }: { message: ThreadItem; emoji: string }) => {
      if (message?.transfer) {
        await reactToTransfer(message, emoji)
        return
      }
      const messageUuid = message?.messageUuid
      if (!reactionsOffered || !messageUuid || reactionsUnderway.value.has(messageUuid)) {
        return
      }
      const held = messages.value.find((one) => one.messageUuid === messageUuid) ?? message
      const wanted = chatReactionToSend(held, emoji)
      reactionsUnderway.value.add(messageUuid)
      try {
        const answer = await reactOnServer(
          { messageUuid, emoji: wanted },
          { fetchPolicy: 'no-cache' },
        )
        const own = answer?.data?.setChatMessageReaction
        if (!own) {
          throw new Error('setChatMessageReaction: no answer')
        }
        takeChatReactions([own])
        // Said in the thread, if it is still there: a window closed meanwhile has nobody listening.
        if (!threadGone) {
          announce(
            wanted === null
              ? t('chatThread.reactionTakenBack')
              : t('chatThread.reacted', { emoji }),
          )
        }
      } catch {
        // Nothing changed: the message keeps the reactions it had, and the member is told -- also
        // after the window was closed, since the reaction they pressed is not there.
        toastError(t('chatThread.reactionFailed'))
      } finally {
        reactionsUnderway.value.delete(messageUuid)
      }
    }

    /**
     * Reactions to transfers that were told while an older page is on its way, each as
     * `[transactionId, reaction]`, in the order they came.
     *
     * ⛔ Held as the reactions to messages are (`waitingReactions`), and for the same reason: the
     * reader's place is put back by the next change of the thread after "load older", and a
     * transfer's reaction written in between would be that change -- the older page would then land
     * with nobody keeping the place. Found by the second reading (11.10.2026).
     */
    let waitingTransferReactions: [number, unknown][] = []

    const takeWaitingTransferReactions = () => {
      if (placeFromBottom !== null || waitingTransferReactions.length === 0) {
        return
      }
      const told = waitingTransferReactions
      waitingTransferReactions = []
      for (const [transactionId, reaction] of told) {
        takeTransferReaction(transactionId, reaction)
      }
    }

    /**
     * A reaction to a transfer was set or taken back (Bernd, 11.10.2026) -- at its bubble here, or
     * in the booking list this window stands over: the booking the conversation holds gets it.
     */
    const stopTransferReactions = onTransactionReaction(
      ({ transactionId, reaction }: { transactionId: number; reaction: unknown }) => {
        waitingTransferReactions.push([transactionId, reaction])
        takeWaitingTransferReactions()
      },
    )
    onBeforeUnmount(stopTransferReactions)

    /**
     * An emoji was pressed at a transfer's bubble: the recipient's reaction to the transfer, or the
     * taking back of it -- read off the booking as the conversation holds it NOW. The rule is the
     * booking list's and not the conversation's (reactToTransaction): one at a time for a booking,
     * only where the server said the member may, and what was set is said to every place that
     * holds the booking -- this conversation among them.
     */
    const reactToTransfer = async (message: TransferBubble, emoji: string) => {
      const booking = transfers.value.find((one) => one.id === message.transactionId)
      if (!booking) {
        return
      }
      try {
        const done = await reactToTransaction(apolloClient, booking, emoji)
        // Said in the thread, if it is still there and something was sent.
        if (done && !threadGone) {
          announce(
            done.reaction === null
              ? t('chatThread.reactionTakenBack')
              : t('chatThread.reacted', { emoji: done.reaction }),
          )
        }
      } catch {
        // Nothing changed: the transfer keeps the reaction it had, and the member is told.
        toastError(t('chatThread.reactionFailed'))
      }
    }

    /**
     * How many messages are on their way. The bar's own and a video invitation the window sends
     * (`deliver`) can be out at the same time: a message across the border takes its seconds, and a
     * call may be started meanwhile.
     */
    const messagesUnderway = ref(0)
    /** While a message is on its way -- the bar's or the window's; the bar's button waits for it. */
    const sending = computed(() => messagesUnderway.value > 0)
    /** The bar's last message did not go through; the bar keeps its text and says so. */
    const sendFailed = ref(false)
    /**
     * Why, where the server refused it for its picture (chatImageRefusal): IMAGE_NOT_ACCEPTED or
     * TOO_LARGE_ACROSS_BORDER -- the bar has words of its own for these two. Empty otherwise.
     */
    const sendRefusal = ref('')
    /** What the status says to a screen reader: a message has gone, or one has arrived. */
    const sentNotice = ref('')

    /**
     * Puts a line into the status, emptied first: the same words twice in a row -- two messages
     * from the same person -- would otherwise change nothing in the page and be announced once.
     */
    const announce = async (text: string) => {
      sentNotice.value = ''
      await nextTick()
      sentNotice.value = text
    }

    /**
     * "Sent" -- or the same word the bubble shows where the copy came back not delivered (E-019):
     * whoever cannot see the bubble would otherwise hear "sent" over a message that did not arrive.
     * Where a mail was asked for and the recipient's mute held it back, "sent" and then the line the
     * bubble shows (E-034): the thread is no live region, so the status is the only place a screen
     * reader hears it at the moment it happens. The enum NAMES, as ChatBubble compares them.
     */
    const noticeFor = (own: ChatMessage | null) => {
      if (own?.deliveryState === 'FAILED') {
        return t('chatThread.failed')
      }
      if (own?.deliveryState === 'PENDING') {
        return t('chatThread.pending')
      }
      // Not in a group: the note names the one recipient whose mute held the mail back, and a group's
      // announcement has many -- its copy carries no mail state (P5a; coderabbit, #4013).
      if (!inGroup && own?.mailState === 'MUTED') {
        return t('chatThread.sentWithNote', {
          note: t('chatThread.notMailedMuted', { name: props.alias }),
        })
      }
      return t('chatThread.sent')
    }

    /**
     * Sends one message and hangs the answer -- one's own copy -- under the thread: the one way out
     * of here, for the bar's messages (`send`) and the window's video invitation (`deliver`). The
     * status says what became of it. Never throws: `{ own, refusal }` -- the server's copy, or null
     * where it gave none, and then what the refusal was about where it was about a picture.
     *
     * A picture (P7) goes as `$image`. Without one, no `image` at all, rather than a null nobody asked for. The same for `replyTo`,
     * the uuid of the message an answer quotes.
     *
     * ⛔ Into the query's own answer in the cache, not a list of its own and not by asking the
     * server again. Measured with Apollo 3.14 and vue-apollo 4.2 before building: a `network-only`
     * query takes a write to its cache entry without a second request, also after older pages
     * were put in front. So older pages and one's own messages stand in the one list the days are
     * made of, and the page can never hold a message twice or in two orders.
     *
     * ⚠️ It leaves the count of messages on their way to its callers: the bar's `sendFailed` has to
     * change in the same synchronous step as `sending` (see `send`).
     */
    /**
     * Where a message goes, and what the sender asked for about mail. In a group (P5) the bar's box is
     * the announcement (E-050 F5): EMAIL from the bar is `announce` -- by mail to every member but
     * the sender who has not muted the group. With a person it is the wish for this one message.
     */
    const sendTo = (notify: string) =>
      inGroup ? { groupUuid, announce: notify === CHAT_NOTIFY_EMAIL } : { ref: memberRef, notify }

    const post = async ({
      body,
      notify,
      image = null,
      replyTo = null,
    }: Outgoing & { replyTo?: string | null }): Promise<Posted> => {
      sentNotice.value = ''
      // Whoever writes wants to see what they wrote: back to the bottom, even from further up.
      followNewest = true
      // Who writes it: what the overview hears below is said for this member only.
      const writer = store.gradidoID
      try {
        const answer = await sendToServer(
          {
            ...sendTo(notify),
            body,
            ...(image ? { image } : {}),
            ...(replyTo ? { replyTo } : {}),
          },
          {
            update: (cache, { data }) => {
              const own = data?.[THREAD.copy]
              if (!own) {
                return
              }
              // One's own picture from the JPEG just sent (useChatImages): its bubble, drawn with the
              // copy below, shows it without asking the server for what went out from here. Before
              // the copy is written, so the bubble finds it when it is made.
              const filed = own.images?.[0]
              if (filed) {
                rememberChatImage(filed.imageUuid, image?.data)
              }
              cache.updateQuery({ query: THREAD.query, variables: threadVariables }, (current) =>
                withOwnCopy(current, own),
              )
            },
          },
        )
        const own = answer?.data?.[THREAD.copy] ?? null
        if (own) {
          sentNotice.value = noticeFor(own)
        }
        // A message to this person that the server took -- a copy that came back not delivered across
        // the border as well: it is stored, and the server counts it as an answer to a thank-you of
        // theirs (F E-046). The tile "Dein Dank ist da." under a window over the overview hears it
        // (useChatSent). Never a group's message: a group is no answer to one person. And only while
        // the member who wrote it is the one signed in: a device can change hands while a message is
        // on its way -- signing out reloads nothing --, and the next member's tile would lose a
        // thank-you from the same person.
        if (own && !inGroup && store.gradidoID === writer) {
          // useChatSent is JavaScript: the default it gives a missing community (null) is all its
          // type knows of the pair.
          noteChatMessageSent(memberRef as Parameters<typeof noteChatMessageSent>[0])
        }
        return { own, refusal: null }
      } catch (error) {
        return { own: null, refusal: chatImageRefusal(error) }
      }
    }

    /**
     * Sends what the bar asks for.
     *
     * ⚠️ `sending` is this thread's own, not the mutation's `loading`: vue-apollo clears `loading`
     * a tick before `mutate` settles, and the bar would read "no longer sending, not failed" in
     * that tick -- as a success, emptying the text of a message that did not go through. Here both
     * flags change together, in one synchronous step -- which is why this does not wait for
     * `deliver` and set `sendFailed` afterwards: the step between the two is exactly such a tick.
     *
     * A delivery that failed across the border is no error: the copy comes back FAILED and the
     * bubble says "not delivered" (E-019). Only an error from the server leaves the text in the
     * bar.
     *
     * `reply`: the message the bar's message answers, as the bar was handed it (`replying`) when the
     * button was pressed -- its uuid goes with the message.
     */
    const send = async ({ reply = null, ...message }: Outgoing & { reply?: Reply | null }) => {
      if (sending.value) {
        return
      }
      messagesUnderway.value += 1
      sendFailed.value = false
      let outcome: Posted = { own: null, refusal: null }
      try {
        outcome = await post({ ...message, replyTo: reply?.messageUuid ?? null })
      } finally {
        sendFailed.value = outcome.own === null
        sendRefusal.value = outcome.refusal ?? ''
        // ⛔ The answer went out: the bar lets go of the message it answered -- of THAT one, as the
        // press found it. The member may have let go of it while the message was on its way, or
        // taken up another, or this one anew: that is not this message's to end. A message that did
        // not go through keeps what it answers, as the bar keeps its words.
        if (outcome.own !== null && reply !== null && toRaw(replying.value) === toRaw(reply)) {
          replying.value = null
        }
        messagesUnderway.value -= 1
      }
    }

    /**
     * A message the window writes for the member: the invitation to a video call (V2). It goes the
     * bar's way -- into the thread, with the status -- and the bar waits for it as for its own. It
     * is not turned away while the bar's message is on its way: the two go out side by side.
     *
     * True where the invitation reached the person: the server gave the copy back, and it did not
     * come back FAILED. A delivery across the border that failed is stored and shown with its word
     * (E-019), but nobody on the other side has the room -- and the window does not open a room that
     * nobody else knows. PENDING is not turned into a failure: the server hands it back only where
     * the outcome of the delivery could not be written down (chatMessageDelivery.ts), so whether it
     * arrived is not known here, and the bubble says "not delivered yet" beside it.
     * The enum NAMES, as the bubble compares them.
     *
     * It carries no picture: the invitation is words and a link.
     *
     * @param {{ body: string, notify: 'EMAIL' | 'NONE' }} message
     * @returns {Promise<boolean>}
     */
    const deliver = async ({ body, notify }: { body: string; notify: string }) => {
      messagesUnderway.value += 1
      let own: ChatMessage | null = null
      try {
        own = (await post({ body, notify })).own
      } finally {
        messagesUnderway.value -= 1
      }
      return own !== null && own.deliveryState !== 'FAILED'
    }

    /**
     * The message of one's own whose text stands in the bar to be changed (Bernd, 01.10.2026, E-060
     * B1), or null. The bar gets what it needs of it -- the text, and whether a picture goes with it
     * (then the text is its caption and may be emptied) --, the bubble a ring.
     */
    const editing = ref<ChatMessage | null>(null)
    /** Why the last change did not go through (chatEditProblem), or ''. */
    const editProblem = ref('')
    /**
     * The bar's change whose answer is still out, while the bar still holds its message: null once
     * the answer is in, and once the member let go of the message (✕, Esc). `afterwards` is the id of
     * a message "Bearbeiten" was pressed at meanwhile, which waits for that answer (`startEdit`,
     * `saveEdit`). Nothing is drawn from it.
     */
    let changeUnderway: { afterwards: number | null } | null = null
    const editingForBar = computed(() =>
      editing.value
        ? {
            messageUuid: editing.value.messageUuid,
            body: editing.value.body ?? '',
            hasImage: (editing.value.images?.length ?? 0) > 0,
          }
        : null,
    )

    /**
     * "Bearbeiten" at a message of one's own. A video invitation -- word for word what the wallet
     * writes for one (readChatVideoInvite) -- goes to the window's question, where its topic and its
     * time are changed and its words written anew. Every other message is changed as the text it is,
     * here in the bar: also one that only carries a room's address among words of one's own, which
     * the question would write over.
     */
    const startEdit = (message: ChatMessage) => {
      const invitation = readChatVideoInvite({ t, d, locale: locale.value }, message.body)
      if (invitation) {
        emit('editVideo', { message, invitation })
        return
      }
      // "Bearbeiten" once more at the message that is being changed: what was typed since stays in
      // the field, and the keyboard goes back into it.
      if (editing.value?.id === message.id) {
        composeBar.value?.focus()
        return
      }
      // The change of the message in the bar is still on its way: this one waits for its answer
      // (`saveEdit`). Taken at once, the bar would be this message's when the answer comes, and a
      // change that did not go through would have no place to say so, its text gone with the bar.
      if (changeUnderway !== null) {
        changeUnderway.afterwards = message.id
        return
      }
      editProblem.value = ''
      editing.value = message
    }

    /**
     * The changing let go: the bar gets back what stood in it. An answer still out is no longer the
     * bar's (`saveEdit`), and no other message waits for it.
     */
    const stopEdit = () => {
      editing.value = null
      editProblem.value = ''
      changeUnderway = null
    }

    /**
     * Changes a message on the server and puts the answer -- one's own copy as it stands then -- in
     * the place of the one the page holds: the one way a change of one's own goes, for the bar
     * (`saveEdit`) and the window's video invitation (`edit`). Never throws: '' where it went
     * through, else what the problem was (chatEditProblem). The other members get the new text with
     * their beat.
     *
     * The text goes as `$body`.
     *
     * ⛔ `no-cache`, and the copy into the page by the way every change goes (`takeChatEdits`).
     * Apollo would write the answer into the cache by itself -- the message is known there by its id
     * -- at the moment it comes; with an older page on its way that is the next change of the thread,
     * which the reader's place is put back by, and the page that lands afterwards would throw the
     * reader to its top. So the thread writes it, when the page can take it.
     */
    const change = async ({ messageUuid, body }: Change): Promise<string> => {
      try {
        const answer = await changeOnServer({ messageUuid, body }, { fetchPolicy: 'no-cache' })
        const own = answer?.data?.editChatMessage
        if (!own) {
          return 'OTHER'
        }
        takeChatEdits([own])
        return ''
      } catch (error) {
        return chatEditProblem(error)
      }
    }

    /**
     * Saves what the bar asks for. The bar waits while the change is on its way (`sending`), and
     * both -- no longer on its way, and no longer being changed -- turn in one synchronous step, as
     * for a message being sent (see `send`): the bar puts back what stood in it only for a change
     * that went through, and keeps the new text in the field for one that did not.
     *
     * ⛔ The answer speaks to the bar only while the bar still holds the message it is about
     * (`changeUnderway`). The member can let go while it is out (✕, Esc) and take up a message -- this
     * one again, or another: that changing is not the answer's to end, and the line of a change that
     * did not go through is not that message's (coderabbit, PR #4034). A message "Bearbeiten" was
     * pressed at while the bar held this one has waited (`startEdit`): it is taken up once the change
     * went through, as the page holds it then, and not after one that did not -- the bar keeps that
     * one, with its text and the reason.
     */
    const saveEdit = async (changed: Change) => {
      if (sending.value) {
        return
      }
      const underway: { afterwards: number | null } = { afterwards: null }
      changeUnderway = underway
      messagesUnderway.value += 1
      editProblem.value = ''
      let problem = 'OTHER'
      try {
        problem = await change(changed)
      } finally {
        if (changeUnderway === underway) {
          changeUnderway = null
          editProblem.value = problem
          if (!problem) {
            editing.value =
              messages.value.find((message) => message.id === underway.afterwards) ?? null
          }
        }
        messagesUnderway.value -= 1
      }
      if (!problem) {
        announce(t('chatThread.editSaved'))
      }
    }

    /**
     * A change the window makes for the member: the new words of a video invitation (E-060). It goes
     * the bar's way -- into the page, with the bar waiting -- and answers '' or what the problem was.
     *
     * @param {{ messageUuid: string, body: string }} changed
     * @returns {Promise<string>}
     */
    const edit = async (changed: Change) => {
      messagesUnderway.value += 1
      try {
        return await change(changed)
      } finally {
        messagesUnderway.value -= 1
      }
    }

    /**
     * The message the bar's next message answers (Bernd, 09.10.2026), or null: what the bar shows of
     * it over its field -- whose it is, its words on one line, whether it carries a picture -- and its
     * uuid, which goes with the message (`send`). A new object with every "Antworten", and never
     * changed: `send` tells by it whether the bar still holds the answer a message went out with.
     */
    const replying = shallowRef<Reply | null>(null)

    /**
     * "Antworten" at a message: it stands over the bar until the next message goes, and the keyboard
     * goes into the field.
     *
     * Beside a message being changed there is one thing at a time in the bar, and the answer is the
     * one that waits: its strip stands again once the changing is over, with the words the bar held
     * (ChatComposeBar). "Bearbeiten" pressed while an answer is being written leaves the answer where
     * it is for the same reason -- the words typed for it come back with it. "Antworten" pressed
     * while a message is being changed lets go of the changing, as the ✕ does.
     *
     * ⛔ Not while that change is on its way to the server: let go then, a change that did not go
     * through would have no place to say so, its text gone with the bar (`saveEdit`). The answer is
     * taken up at once and waits under the strip -- which goes with a change that went through, and
     * stays, with the reason, for one that did not.
     */
    const startReply = async (message: ChatMessage) => {
      if (editing.value !== null && changeUnderway === null) {
        stopEdit()
      }
      const user = message.senderUser
      replying.value = {
        id: message.id,
        messageUuid: message.messageUuid,
        mine: Boolean(message.mine),
        // In a group the server names the writer; where it could not, their id stands in, as over
        // their message -- never the group's name.
        name: user
          ? memberAlias(user.alias, user.gradidoID)
          : inGroup
            ? memberAlias(null, message.sender?.gradidoID)
            : props.alias,
        text: (message.body ?? '').replace(/\s+/g, ' ').trim(),
        hasImage: (message.images?.length ?? 0) > 0,
      }
      await nextTick()
      composeBar.value?.focus()
    }

    /** The answer let go (✕, Esc): the next message answers none. */
    const stopReply = () => {
      replying.value = null
    }

    /**
     * The messages of the page by their uuid, the way the server compares one: without regard to
     * case. For the quotations: an answer quotes its message from here where the page holds it.
     */
    const messagesByUuid = computed(
      () => new Map(messages.value.map((message) => [message.messageUuid.toLowerCase(), message])),
    )

    /** The message this one answers as the page holds it, or null (ChatBubble, `quotedMessage`). */
    const quotedIn = (message: ThreadItem) =>
      message.replyTo
        ? (messagesByUuid.value.get(message.replyTo.messageUuid.toLowerCase()) ?? null)
        : null

    /** How many older pages a press on a quotation asks for at most: a thousand messages back. */
    const QUOTED_MAX_PAGES = 20
    /** How long one of them may take to come, and then to be on screen (useChatThreadSearch). */
    const QUOTED_PAGE_WAIT_MS = 15000
    const QUOTED_LAND_WAIT_MS = 2000
    /** How long the message a quotation led to stays ringed. */
    const SHOWN_MS = 2000

    const { toastError } = useAppToast()

    /** The id of the message a quotation led to, while it is ringed; null otherwise. */
    const shownKey = ref<number | null>(null)
    let shownTimer: ReturnType<typeof setTimeout> | undefined
    /** The quotation whose message is being looked for, while older pages are on their way for it. */
    let seeking: { id: number } | null = null
    let threadGone = false
    onBeforeUnmount(() => {
      threadGone = true
      seeking = null
      clearTimeout(shownTimer)
    })

    /**
     * What moves when an OLDER page is on screen: the oldest message is another one, there are more
     * transfers, or no more of either. ⛔ Not the number of messages: one's own message, sent while a
     * page is on its way, is one more at the other end -- taken for the page, the next round would
     * ask for the same page again, and the thread would hold its messages twice.
     */
    const olderProgress = computed(
      () =>
        `${messages.value[0]?.id}:${hasMore.value}:${transfers.value.length}:${transfersHaveMore.value}`,
    )

    /**
     * Whether the page asked for is on screen within `ms` (`olderProgress`). ⚠️ Watched from BEFORE
     * the page is asked for, as the search does it (useChatThreadSearch, `pageLanded`): `fetchMore`
     * returns before the merged page is written.
     */
    const olderPageLanded = (ms: number) => {
      const before = olderProgress.value
      let stop: (() => void) | null = null
      let timer: ReturnType<typeof setTimeout> | undefined
      let settle: ((landed: boolean) => void) | null = null
      const done = new Promise<boolean>((resolve) => {
        settle = resolve
      })
      const finish = (landed: boolean) => {
        stop?.()
        clearTimeout(timer)
        settle?.(landed)
      }
      stop = watch(olderProgress, (now) => {
        if (now !== before) {
          finish(true)
        }
      })
      return {
        done,
        arm: () => {
          if (olderProgress.value !== before) {
            finish(true)
          } else {
            timer = setTimeout(() => finish(false), ms)
          }
        },
        cancel: () => finish(false),
      }
    }

    /** `promise`, or false once `ms` have passed. */
    const withinMs = (promise: Promise<boolean>, ms: number) => {
      let timer: ReturnType<typeof setTimeout> | undefined
      const late = new Promise<false>((resolve) => {
        timer = setTimeout(() => resolve(false), ms)
      })
      return Promise.race([promise, late]).finally(() => clearTimeout(timer))
    }

    /**
     * A press on the quotation over an answer: the thread goes to the quoted message and rings it for
     * a moment. Where the message is on an older page, the pages before the one on screen are asked
     * for until it is there -- QUOTED_MAX_PAGES at most; where it does not come, a line says so and
     * the reader stays where they are. "There" is drawn in the thread, not only held by the page:
     * the older transfers are asked for as well where the message waits behind them.
     *
     * ⛔ One search at a time, and its answer only for the press it belongs to: a second quotation
     * pressed while pages are on their way takes over (`seeking`), and the first gives way once its
     * page is in -- as a needle typed on does in the search. Nothing is done for a thread that is
     * gone.
     */
    const showQuoted = async (quoted: { id: number } | null) => {
      if (!quoted) {
        return
      }
      const sought = { id: quoted.id }
      seeking = sought
      const held = () => messages.value.some((message) => message.id === quoted.id)
      // ⛔ Held is not yet on screen: between two members the thread shows nothing from before the
      // oldest transfer it has while older transfers wait (`horizon`), and a message held from
      // before it has no bubble to go to (coderabbit, PR #4111).
      const drawn = () => timeline.value.some((item) => !item.transfer && item.id === quoted.id)
      // Only while the quoted message lies before the oldest one on screen: the ids are the order
      // (E-018), so one that is not on a page it should be on is on none.
      const liesBefore = () => messages.value.length > 0 && quoted.id < messages.value[0].id
      // What an older page can still bring: the message itself -- or, where it is held and waits
      // behind the horizon, whatever the horizon stands at (`loadOlder` asks for that).
      const pagesCanBringIt = () =>
        held() ? hasMore.value || transfersHaveMore.value : hasMore.value && liesBefore()
      for (let pages = 0; !drawn() && pagesCanBringIt(); pages += 1) {
        if (pages >= QUOTED_MAX_PAGES) {
          break
        }
        const landed = olderPageLanded(QUOTED_LAND_WAIT_MS)
        const asked = await withinMs(loadOlder(), QUOTED_PAGE_WAIT_MS)
        if (threadGone || seeking !== sought) {
          landed.cancel()
          return
        }
        if (asked !== true || olderFailed.value) {
          landed.cancel()
          break
        }
        // A page that came and is not on screen in time: what is there is all there is to go by.
        landed.arm()
        const onScreen = await landed.done
        if (threadGone || seeking !== sought) {
          return
        }
        if (!onScreen) {
          break
        }
      }
      seeking = null
      if (!drawn()) {
        toastError(t('chatThread.quoteNotShown'))
        return
      }
      // After the render that put the older page in, and after the reader's place was put back.
      await nextTick()
      if (threadGone) {
        return
      }
      showItem(quoted.id)
      shownKey.value = quoted.id
      clearTimeout(shownTimer)
      shownTimer = setTimeout(() => {
        shownKey.value = null
      }, SHOWN_MS)
      announce(t('chatThread.quoteShown'))
    }

    /**
     * `deliver`: a message from outside the bar (the video call's invitation, see above).
     * `edit`: a change from outside the bar (a video invitation's topic and time, E-060).
     * `searchStep`: the window's ↑ and ↓ (E-057) -- -1 to the older hit, +1 to the newer.
     * `invitationInRoom`: whether a clicked video link stands in an invitation into its room (E-043 C,
     * see above), for the window to note the click by.
     */
    const handle: ChatThreadHandle = { deliver, edit, searchStep, invitationInRoom }
    expose(handle)

    /** One message, or one transfer between the two, as its bubble. */
    const bubble = (message: ThreadItem) => (
      <ChatBubble
        key={message.key ?? message.id}
        data-key={message.key ?? message.id}
        message={message}
        alias={inGroup ? groupTitle.value : props.alias}
        inGroup={inGroup}
        showWriter={runStarts.value.has(message.id)}
        searchCurrent={searchKey.value === (message.key ?? message.id)}
        editing={editing.value !== null && editing.value.id === message.id}
        answering={
          editing.value === null &&
          replying.value !== null &&
          replying.value.messageUuid === message.messageUuid
        }
        shown={shownKey.value !== null && shownKey.value === (message.key ?? message.id)}
        quotedMessage={quotedIn(message)}
        canReact={reactionsOffered}
        reactionUnderway={
          message.transfer
            ? isTransactionReactionUnderway(message.transactionId)
            : reactionsUnderway.value.has(message.messageUuid)
        }
        thanksAfterCall={!message.transfer && thanksDue.value.has(message.id)}
        thanksMembers={inGroup ? (thanksDue.value.get(message.id) ?? null) : null}
        receipt={receiptOf(message)}
        onOpenImage={openImage}
        onOpenMember={(member: unknown) => emit('openMember', member)}
        onDuplicateVideo={(invitation: unknown) => emit('duplicateVideo', invitation)}
        onForward={(forwarded: unknown) => emit('forwardMessage', forwarded)}
        onEdit={startEdit}
        onReply={startReply}
        onShowQuoted={showQuoted}
        onReact={reactTo}
        onThank={thankAfterCall}
        onDismiss={dismissThanks}
      />
    )

    /** What the box shows: that the thread could not be loaded, that it is empty, the thread, or that it loads. */
    const box = () => {
      if (view.value === 'error') {
        return (
          <p class='chat-thread-box chat-thread-quiet' data-test='chat-thread-error'>
            {t('chatThread.notReachable')}
          </p>
        )
      }
      if (view.value === 'empty') {
        return (
          <div class='chat-thread-box chat-thread-quiet' data-test='chat-thread-empty'>
            <IMdiChatOutline class='chat-thread-empty-icon' aria-hidden='true' />
            <p class='mb-0'>{emptyWords.value}</p>
          </div>
        )
      }
      if (view.value === 'thread') {
        /* ⛔ A named region, not a live one -- and it stays one now that the other side's
           messages arrive at the bottom by themselves (P4). `role="log"` announces whatever is
           added to it, and an older page, put in front at the reader's own request, is up to
           fifty chat messages read aloud after one press (coderabbit, #3970; LOG-031). What
           arrives by itself is said in one line by the status below instead: "new message from
           …", as one's own is "sent".

           Focusable, because it scrolls and a keyboard has to be able to scroll it -- and
           what can be focused needs a name, which is what the label is for. */
        return (
          <div
            ref={scroller}
            class='chat-thread-box chat-thread-scroll'
            role='region'
            aria-label={threadLabel.value}
            tabindex='0'
            data-test='chat-thread-log'
            onScroll={noteWhereTheReaderIs}
          >
            <div ref={content} class='chat-thread-content'>
              {hasMore.value || transfersHaveMore.value ? (
                <div class='chat-thread-older'>
                  {/* ⚠️ `aria-disabled`, not `disabled`: a focused button that is disabled loses its
                      focus in Chrome, and a keyboard that pressed it would be nowhere once the page
                      is in. The click handler turns a second press away instead. */}
                  <button
                    type='button'
                    class='chat-thread-older-button'
                    aria-disabled={loadingOlder.value ? 'true' : 'false'}
                    data-test='chat-thread-older'
                    onClick={loadOlder}
                  >
                    {t('chatThread.loadOlder')}
                  </button>
                  {/* `role="alert"`: the region around it announces nothing (see above), and a press
                      that brought nothing would pass in silence for whoever cannot see the line. */}
                  {olderFailed.value ? (
                    <p
                      class='chat-thread-older-failed'
                      role='alert'
                      data-test='chat-thread-older-failed'
                    >
                      {t('chatThread.notReachable')}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {/* A day, then its messages -- and the transfers between the two, where they fall in
                  time (Bernd, 28.09.2026). The date stands above the first message of every day the
                  thread reaches into, the first one included. */}
              {days.value.map((day) => (
                <section key={day.key} class='chat-thread-day-group'>
                  <h3 class='chat-thread-day' data-test='chat-thread-day'>
                    <time datetime={day.key}>{d(day.date, 'short')}</time>
                  </h3>
                  <ol class='chat-thread-list'>{day.messages.map(bubble)}</ol>
                </section>
              ))}
            </div>
          </div>
        )
      }
      /* Loading: a small box of its own height, so the line under it does not travel far
         when the page lands. */
      return <div class='chat-thread-box chat-thread-loading' data-test='chat-thread-loading' />
    }

    return () => (
      <div class={['chat-thread', classes['chat-thread']]} data-test='chat-thread'>
        {/* The conversation with one person, in the contact window where the placeholder stood
            (E-023), and the line to write to them under it (P3). Nothing here says anything
            about the other side -- no "read", no "online", no "the mail arrived" -- beyond what
            the server says about one's own message: whether it arrived there, and whether a mail
            about it went out or the recipient's mute held it back (E-019, E-034). The wallet adds
            nothing to it. */}
        {box()}

        {/* ⛔ One bar, standing through the change from "nothing written yet" to "a thread": the
            condition holds for both, so it is not made anew when the first message turns the
            one into the other, and the keyboard stays in its field. Not while loading and not
            where the thread could not be loaded -- there is nothing to answer yet. */}
        {/* In a group (P5) there is no first message to go by mail -- the mail "taken in" was the
            first word -- and the box is the announcement, the owner's and the moderators' only. */}
        {view.value === 'thread' || view.value === 'empty' ? (
          <ChatComposeBar
            ref={composeBar}
            name={inGroup ? groupTitle.value : props.alias}
            first={!inGroup && state.value === 'empty'}
            group={inGroup}
            canAnnounce={canAnnounce.value}
            announceTo={announceTo.value}
            sending={sending.value}
            failed={sendFailed.value}
            failedReason={sendRefusal.value}
            initialText={openingText.value}
            draft={draft}
            textOnly={props.textOnly}
            firstOwn={firstOwn.value}
            helloBack={helloBack.value}
            editing={editingForBar.value}
            editProblem={editProblem.value}
            replying={replying.value}
            onSend={send}
            onSaveEdit={saveEdit}
            onCancelEdit={stopEdit}
            onCancelReply={stopReply}
          />
        ) : null}

        {/* A picture of the thread, large (P7): a dialog of its own over the contact window. */}
        <ChatImageView />

        {/* For the ear only: "sent", or "new message from …" when one arrived by itself. Always in
            the page, so the words are announced when they are put in -- a live region that appears
            together with its text is not. */}
        <p class='visually-hidden' role='status' data-test='chat-thread-sent'>
          {sentNotice.value}
        </p>

        {/* What the window lays over the conversation and the line to write in (the member's own
            note, Bernd 27.10.2026): inside the thread's own box, which is positioned. */}
        {slots.cover?.()}
      </div>
    )
  },
})
