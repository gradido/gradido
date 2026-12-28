// AI-GENERATED — not an architecture reference
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest'
import { effectScope } from 'vue'
import { ChatThread } from './ChatThread'
import { ChatComposeBar } from './ChatComposeBar'
import { useChatWindowSize } from '@/composables/useChatWindowSize'
import { chatDraftFor, chatGroupDraftKey, forgetChatDrafts } from '@/utils/chatDraft'
import { holdChatText, takeHeldChatText } from '@/utils/chatReturn'
import { noteChatVideoJoined } from '@/utils/chatVideoJoined'
import {
  chatImage,
  chatImageViewState,
  closeChatImageView,
  forgetAllChatImages,
} from '@/composables/useChatImages'
import { ChatImageView } from './ChatImageView'
import {
  chatMessagesWithMemberQuery,
  editChatMessage,
  markChatConversationRead,
  markChatTransfersSeen,
  newChatMessagesSince,
  sendChatMessage,
  setChatMessageReaction,
} from '@/graphql/chat.graphql'
import { setTransactionReaction, transactionsQuery } from '@/graphql/transactions.graphql'
import { onTransactionReaction, reactToTransaction } from '@/composables/useTransactionReactions'
import { onChatMessageSent } from '@/composables/useChatSent'

/**
 * The chat's beat as the thread sees it: whoever listens -- for the messages that arrived, and for
 * the ones whose text was changed (E-060) --, and "ask now". A test hands messages to the
 * listeners the way the beat does -- all conversations at once, one array per answer.
 */
const beat = vi.hoisted(() => ({
  listeners: new Set(),
  editedListeners: new Set(),
  reactedListeners: new Set(),
  // Who wants to know how far whom has read (Chat E-093): `{ ref, listener }`.
  readWatchers: new Set(),
  pollNow: vi.fn(async () => {}),
}))
vi.mock('@/composables/useChatUpdates', () => ({
  onChatMessages: (listener) => {
    beat.listeners.add(listener)
    return () => beat.listeners.delete(listener)
  },
  onChatMessagesEdited: (listener) => {
    beat.editedListeners.add(listener)
    return () => beat.editedListeners.delete(listener)
  },
  onChatMessagesReacted: (listener) => {
    beat.reactedListeners.add(listener)
    return () => beat.reactedListeners.delete(listener)
  },
  pollChatNow: (...args) => beat.pollNow(...args),
  watchChatRead: (ref, listener) => {
    const watcher = { ref, listener }
    beat.readWatchers.add(watcher)
    return () => beat.readWatchers.delete(watcher)
  },
}))
/** An answer of the beat about how far the member watched has read. */
const beatReads = async (upTo) => {
  for (const watcher of [...beat.readWatchers]) watcher.listener(upTo)
  await flushPromises()
}
const beatBrings = async (...chatMessages) => {
  for (const listener of [...beat.listeners]) listener(chatMessages)
  await flushPromises()
}
const beatChanges = async (...edited) => {
  for (const listener of [...beat.editedListeners]) listener(edited)
  await flushPromises()
}
const beatReacts = async (...reacted) => {
  for (const listener of [...beat.reactedListeners]) listener(reacted)
  await flushPromises()
}

/**
 * Whether a message is a video invitation word for word (utils/chatVideoInvite): null here, as
 * for every ordinary message, unless a test says what it reads. The reading itself has its own
 * spec, with the wallet's real words in ten languages -- this file's `t` answers with the keys.
 */
const videoInviteRead = vi.hoisted(() => vi.fn(() => null))
vi.mock('@/utils/chatVideoInvite', async (original) => ({
  ...(await original()),
  readChatVideoInvite: (...args) => videoInviteRead(...args),
}))

// The member signed in, whose key the way back after a restart is noted under (utils/chatReturn).
// And their switch for the transfers in the conversations (Einstellungen › Nachrichten), which a
// test sets and the afterEach puts back to "not known".
const storeState = vi.hoisted(() => ({ gradidoID: 'me-id', username: 'Bernd' }))
// The search's reading limit (E-057), small enough for a test to reach: the thread's is a thousand.
vi.mock('@/utils/chatSearch', async (original) => ({
  ...(await original()),
  CHAT_SEARCH_MAX_MESSAGES: 6,
}))

// The line the thread shows where a quoted message could not be reached.
const toasts = vi.hoisted(() => ({ success: [], error: [] }))
vi.mock('@/composables/useToast', () => ({
  useAppToast: () => ({
    toastSuccess: (message) => toasts.success.push(message),
    toastError: (message) => toasts.error.push(message),
  }),
}))

vi.mock('@/store/useWalletStore', () => ({ useWalletStore: () => storeState }))

// The face beside somebody else's message in a group (P5) can open large (useAvatarZoom), and its
// words come from the app's i18n instance.
vi.mock('@/i18n', () => ({
  default: { global: { t: (key, values) => (values ? `${key} ${JSON.stringify(values)}` : key) } },
}))

vi.mock('vue-i18n', () => ({
  // The bubble's sentence with a name in it (I18nText) takes this off the module, now that the
  // bubble is no template; no test here reads that sentence.
  I18nT: { name: 'I18nT', render: () => null },
  useI18n: () => ({
    t: (key, values) => (values ? `${key} ${JSON.stringify(values)}` : key),
    d: (date, format) => `${format}(${date.toISOString()})`,
    n: (value, format) => `${format}(${value})`,
    locale: { value: 'de' },
  }),
}))

/**
 * The server as useQuery shows it, one per mounted thread.
 *
 * ⛔ The stand-in does what the original does BESIDES answering (skill null-q3). Apollo's
 * `fetchMore` asks with the merged variables, hands the answer to `updateQuery` and WRITES the
 * merged page into `result` -- the thread reads the page from there, not from what the call
 * returns. And vue-apollo sets `loading` for a `fetchMore` and never clears it where the
 * fetch fails; the stand-in does the same, so the thread's claim not to rely on `loading` is
 * put to the test.
 */
let server
// Like the original `mutate`, it answers with a promise -- the thread lets a failure go
// through `.catch`, which needs one to hang on. The options (the session clock) are handed on
// only where there are any.
const markRead = vi.fn(async () => ({ data: { markChatConversationRead: true } }))

/**
 * What the server answers to `sendChatMessage`: a test sets the copy it comes back with, or
 * makes it throw. Called with the variables, so a test can say what was asked.
 */
const serverSends = vi.fn()

/**
 * What the server answers to `editChatMessage` (E-060): a test sets the copy it comes back with,
 * or makes it throw. Called with the variables and the options, so a test can say what was asked
 * and how.
 */
const serverChanges = vi.fn()

/**
 * What the server answers to `setChatMessageReaction` (Bernd, 11.10.2026): a test sets the
 * message it comes back with, or makes it throw. Called with the variables and the options.
 */
const serverReacts = vi.fn()

/**
 * The cache as `update` sees it, as far as the thread uses it.
 *
 * ⛔ The stand-in does what Apollo's cache does besides answering (skill null-q3): it writes
 * what the function returns into the answer of the query it names -- and only where query AND
 * variables are the ones the thread asked with, as the real cache keys its entries by them. A
 * function that returns nothing writes nothing.
 */
const cache = {
  updateQuery: ({ query, variables }, change) => {
    if (query !== chatMessagesWithMemberQuery) return null
    if (JSON.stringify(variables) !== JSON.stringify(server.variables)) return null
    const next = change(server.result.value)
    if (next) server.result.value = next
    return next ?? null
  },
}

vi.mock('@vue/apollo-composable', async () => {
  const { ref } = await import('vue')
  return {
    useQuery: (document, variables, options) => {
      const result = ref(undefined)
      const loading = ref(true)
      const error = ref(null)
      const fetchMore = vi.fn(async ({ variables: more, updateQuery }) => {
        loading.value = true
        // A test that needs the page to be on its way holds it here until it lets go.
        if (server.gate) await server.gate
        const answer = server.olderPages.shift()
        if (answer instanceof Error) throw answer
        result.value = updateQuery(result.value, {
          fetchMoreResult: { chatMessagesWithMember: answer },
          variables: { ...variables, ...more },
        })
        loading.value = false
        return { data: { chatMessagesWithMember: answer } }
      })
      const refetch = vi.fn(async () => {
        error.value = null
        loading.value = true
        loading.value = false
        return { data: result.value }
      })
      server = { document, variables, options, result, loading, error, fetchMore, refetch }
      server.olderPages = []
      return { result, loading, error, fetchMore, refetch }
    },
    /**
     * `mutate`, `loading` and `error`, as the original has them. The send mutation hands its
     * answer to `update` with the cache above before it settles, as Apollo does; it throws where
     * the server answered with an error, as vue-apollo does without an error handler.
     */
    useMutation: (document) => {
      const loading = ref(false)
      const error = ref(null)
      // A change of one's own (E-060): the answer and nothing else -- asked with `no-cache`, the
      // original writes nothing by itself, and the thread puts the copy into the page.
      if (document === editChatMessage) {
        return {
          loading,
          error,
          mutate: async (variables, options) => ({
            data: { editChatMessage: await serverChanges(variables, options) },
          }),
        }
      }
      // A reaction of one's own: the answer and nothing else, as for a change -- asked with
      // `no-cache`, and the thread puts the reactions into the page.
      if (document === setChatMessageReaction) {
        return {
          loading,
          error,
          mutate: async (variables, options) => ({
            data: { setChatMessageReaction: await serverReacts(variables, options) },
          }),
        }
      }
      if (document !== sendChatMessage) {
        return {
          loading,
          error,
          mutate: (variables, options) =>
            options ? markRead(document, variables, options) : markRead(document, variables),
        }
      }
      const mutate = async (variables, options = {}) => {
        loading.value = true
        error.value = null
        try {
          const data = { sendChatMessage: await serverSends(variables) }
          options.update?.(cache, { data })
          return { data }
        } catch (failure) {
          error.value = failure
          throw failure
        } finally {
          loading.value = false
        }
      }
      return { loading, error, mutate }
    },
    // The same cache as `update` gets: an arrival goes into the thread the way one's own copy
    // does. And the booking list narrowed to the person, which the transfers are asked from --
    // that question alone: a picture's (useChatImages) finds no server here, as before.
    useApolloClient: () => ({
      client: {
        cache,
        query: (options) =>
          options.query === transactionsQuery
            ? bookingsAsked(options)
            : Promise.reject(new Error('no server for this question')),
        // The reaction to a transfer (Bernd, 11.10.2026) goes by the client itself
        // (reactToTransaction): what the server answers, a test says.
        mutate: (options) => bookingReacts(options),
      },
    }),
  }
})

/**
 * How often a thread began and stopped listening for reactions to transfers set elsewhere: the
 * module's own function, counted on its way through.
 */
const transferListening = vi.hoisted(() => ({ begun: 0, stopped: 0 }))
vi.mock('@/composables/useTransactionReactions', async (original) => {
  const real = await original()
  return {
    ...real,
    onTransactionReaction: (listener) => {
      transferListening.begun += 1
      const stop = real.onTransactionReaction(listener)
      return () => {
        transferListening.stopped += 1
        stop()
      }
    },
  }
})

/**
 * What the server answers to `setTransactionReaction`: by default the emoji it was sent, as the
 * real one does. Called with what the client was asked.
 */
const bookingReacts = vi.fn()
const bookingReactsAsAsked = () =>
  bookingReacts.mockImplementation(async ({ variables }) => ({
    data: { setTransactionReaction: variables.emoji },
  }))
bookingReactsAsAsked()

const LENA = { communityUuid: 'home-uuid', gradidoID: 'lena-id' }

/**
 * The booking list narrowed to the person (useChatTransfers): newest first, and `count` the
 * number of bookings shared with them, as the server answers. Without a test's own answer: none.
 */
const bookingsPage = (rows, count = rows.length) => ({
  data: { transactionList: { balance: { count }, transactions: rows } },
})
const bookingsAsked = vi.fn()
const noBookings = () => bookingsAsked.mockImplementation(async () => bookingsPage([]))
noBookings()

/** A transfer between the member and Lena, at the given moment: `n` its id. */
const booking = (n, { at, sent = false } = {}) => ({
  id: n,
  typeId: sent ? 'SEND' : 'RECEIVE',
  amount: sent ? '-10' : '10',
  balance: '100',
  previousBalance: '90',
  balanceDate: at,
  memo: `memo ${n}`,
  linkedUser: { ...LENA, communityName: 'Home', alias: 'Lena', avatarColorIndex: 1 },
  decay: null,
  linkId: null,
})

/** A message as the server sends it; `n` is its id, and its minute on the given day. */
const message = (n, { day = '2026-09-22', mine = n % 2 === 0 } = {}) => ({
  id: n,
  messageUuid: `uuid-${n}`,
  conversationId: 3,
  sender: mine ? { communityUuid: 'home-uuid', gradidoID: 'me-id' } : LENA,
  mine,
  subject: null,
  body: `message ${n}`,
  createdAt: `${day}T10:${String(n % 60).padStart(2, '0')}:00.000Z`,
  deliveryState: mine ? 'DELIVERED' : null,
  notify: mine ? 'NONE' : null,
  // No mail asked for, so nothing became of one (E-034); null on the other side's anyway.
  mailState: null,
})

const page = (ids, { hasMore = false, day, mutedByMe = false, countsInMenu } = {}) => ({
  hasMore,
  mutedByMe,
  countsInMenu,
  messages: ids.map((n) => message(n, { day })),
})

/**
 * One's own copy, as `sendChatMessage` answers: the highest id on this server. `mailState` as the
 * server fills it (E-034): MAILED, MUTED, or null where no mail was asked for.
 */
const ownCopy = (
  n,
  body,
  { deliveryState = 'DELIVERED', notify = 'NONE', mailState = null } = {},
) => ({
  ...message(n, { day: '2026-09-24', mine: true }),
  body,
  deliveryState,
  notify,
  mailState,
})

/**
 * A browser's layout, as far as the thread's scrolling needs one: every bubble 40 px high in
 * a box 200 px high, and `scrollTop` held within what can be scrolled. jsdom lays nothing out,
 * so without this every scroll height would be 0 and every position the same.
 *
 * Two switches for what the probe measured in a real browser: `hidden` is the window not
 * shown yet (`display: none`, so everything 0 high), `extra` a line the content gains late
 * (a font that arrives after the page). And `row`, how high a bubble is: another height in a
 * window of another width (E-077).
 */
const ROW = 40
const BOX = 200
const layout = { hidden: false, extra: 0, row: ROW }
const scrollTops = new WeakMap()
const isThreadBox = (element) => element.classList?.contains('chat-thread-scroll')

/**
 * ResizeObserver, which jsdom does not have: it notes what it is asked to watch, and a test
 * says when sizes changed -- the moment a browser would call back.
 */
const watchers = new Set()
class ResizeObserverStandIn {
  constructor(callback) {
    this.callback = callback
    this.watched = []
    watchers.add(this)
  }

  observe(element) {
    this.watched.push(element)
  }

  disconnect() {
    watchers.delete(this)
  }
}
const sizesChanged = () => {
  for (const watcher of watchers) watcher.callback([])
}

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStandIn)
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
    configurable: true,
    get() {
      if (!isThreadBox(this) || layout.hidden) return 0
      const bubbles = this.querySelectorAll('[data-test="chat-bubble"]').length
      return Math.max(BOX, bubbles * layout.row + layout.extra)
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get() {
      return isThreadBox(this) && !layout.hidden ? BOX : 0
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'scrollTop', {
    configurable: true,
    get() {
      return scrollTops.get(this) ?? 0
    },
    set(value) {
      const most = Math.max(0, this.scrollHeight - this.clientHeight)
      scrollTops.set(this, Math.min(Math.max(0, value), most))
    },
  })
})

afterAll(() => {
  vi.unstubAllGlobals()
  delete HTMLElement.prototype.scrollHeight
  delete HTMLElement.prototype.clientHeight
  delete HTMLElement.prototype.scrollTop
})

// What a test leaves in the field waits for the next bar of that conversation (utils/chatDraft) --
// in the wallet, and here for the next test: in memory, and its words on the device. Every test
// begins with none.
afterEach(() => {
  forgetChatDrafts()
  for (const key of Object.keys(window.localStorage)) {
    if (key.startsWith('chat-drafts:')) window.localStorage.removeItem(key)
  }
})

describe('ChatThread', () => {
  let wrapper

  const mountThread = (member = LENA, options = {}) => {
    wrapper = mount(ChatThread, {
      props: { member, alias: 'Lena' },
      global: {
        stubs: {
          IMdiChatOutline: true,
          IMdiEmailOutline: true,
          IMdiSend: true,
          // The compose bar's paperclip and its hint (Paket D); the hint has its own spec.
          IMdiPaperclip: true,
          IMdiCellphone: true,
          IMdiOpenInNew: true,
          // The menu at a message and the bar while a message is changed (E-059, E-060).
          IMdiDotsHorizontal: true,
          IMdiPencilOutline: true,
          IMdiShareOutline: true,
          IMdiContentCopy: true,
          IMdiCheck: true,
          IMdiClose: true,
          // "Antworten" in the menu, the strip over the bar and the quotation over an answer.
          IMdiReplyOutline: true,
          IMdiImageOutline: true,
          BModal: true,
        },
      },
      ...options,
    })
    return wrapper
  }

  /** The first page lands, as the network delivers it: after the thread is on screen. */
  const arrive = async (answer) => {
    server.result.value = { chatMessagesWithMember: answer }
    server.loading.value = false
    await flushPromises()
  }

  const bubbleTexts = () =>
    wrapper.findAll('[data-test="chat-bubble"] .chat-message-text').map((b) => b.text())
  const log = () => wrapper.find('[data-test="chat-thread-log"]')
  const older = () => wrapper.find('[data-test="chat-thread-older"]')

  afterEach(() => {
    wrapper?.unmount()
    markRead.mockClear()
    bookingsAsked.mockReset()
    noBookings()
    delete storeState.transfersInChat
    serverSends.mockReset()
    serverChanges.mockReset()
    serverReacts.mockReset()
    delete storeState.communityUuid
    toasts.success.length = 0
    toasts.error.length = 0
    videoInviteRead.mockReset()
    videoInviteRead.mockImplementation(() => null)
    beat.pollNow.mockClear()
    layout.hidden = false
    layout.extra = 0
    layout.row = ROW
    delete document.hidden
  })

  /** The page out of sight (a tab in the background) or back, as the browser says it. */
  const pageHidden = (value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value })
    document.dispatchEvent(new Event('visibilitychange'))
  }

  const bar = () => wrapper.findComponent(ChatComposeBar)
  const field = () => wrapper.find('[data-test="chat-compose-field"]')

  /** Types into the bar and presses its button, as a member does. */
  const write = async (text, { tick = false } = {}) => {
    await field().setValue(text)
    if (tick) await wrapper.find('[data-test="chat-compose-email"]').setValue(true)
    await wrapper.find('[data-test="chat-compose-send"]').trigger('click')
    await flushPromises()
  }

  /**
   * The transfers between the two (Bernd, 28.09.2026: "bei einer Gradido-Transaktion ebenfalls
   * eine Nachricht im Chat-Faden"): the booking list narrowed to this person, in the thread where
   * they fall in time -- bubbles of their own, the mail's words bold over the memo. Nothing the
   * chat counts goes by them: not the read pointer, not the older page, not whether the
   * conversation exists.
   */
  describe('the transfers between the two', () => {
    /** What the thread shows, in its order: a transfer as `T`, a message as its text. */
    const shown = () =>
      wrapper
        .findAll('[data-test="chat-bubble"]')
        .map((row) =>
          row.classes().includes('chat-bubble-transfer')
            ? 'T'
            : row.find('.chat-message-text').text(),
        )

    it('asks the booking list narrowed to this person, newest first, past the cache', () => {
      mountThread()
      expect(bookingsAsked).toHaveBeenCalledWith({
        query: transactionsQuery,
        variables: { currentPage: 1, pageSize: 25, order: 'DESC', counterparty: LENA },
        fetchPolicy: 'no-cache',
      })
    })

    it('puts each transfer where it falls in time, on the side of whoever sent it', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([
          booking(8, { at: '2026-09-22T10:04:30.000Z', sent: true }),
          booking(7, { at: '2026-09-22T10:01:30.000Z' }),
        ]),
      )
      mountThread()
      await arrive(page([1, 2, 3, 4, 5]))

      expect(shown()).toEqual([
        'message 1',
        'T',
        'message 2',
        'message 3',
        'message 4',
        'T',
        'message 5',
      ])
      const [received, sent] = wrapper.findAll('.chat-bubble-transfer')
      expect(received.classes()).toContain('chat-bubble-theirs')
      expect(received.find('[data-test="chat-bubble-subject"]').text()).toBe(
        'chatThread.transferReceived {"name":"Lena","amount":"decimal(10)"}',
      )
      expect(received.find('.memo-text').text()).toBe('memo 7')
      expect(sent.classes()).toContain('chat-bubble-mine')
      expect(sent.find('[data-test="chat-bubble-subject"]').text()).toBe(
        'chatThread.transferSent {"name":"Lena","amount":"decimal(10)"}',
      )
    })

    /**
     * A greeting with a photo in the place of a motif: the bubble asks for the photo by the id of
     * the link the booking was made from, and names whose photo it is -- the sender of the
     * booking: the other person on their side, oneself on one's own.
     */
    it('hands a greeting’s bubble the id of its link, and who sent it', async () => {
      const LINE = 'Einfach so — weil es Dich gibt.'
      const greeting = { motif: null, line: LINE, hasPicture: true }
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([
          { ...booking(8, { at: '2026-09-22T10:04:30.000Z', sent: true }), linkId: 4712, greeting },
          { ...booking(7, { at: '2026-09-22T10:01:30.000Z' }), linkId: 4711, greeting },
        ]),
      )
      mountThread()
      await arrive(page([1, 2, 3, 4, 5]))

      const [received, sent] = wrapper
        .findAllComponents({ name: 'ChatBubble' })
        .filter((bubble) => bubble.props('message').transfer)
        .map((bubble) => bubble.props('message'))
      expect(received).toMatchObject({ mine: false, linkId: 4711, greetingSender: 'Lena' })
      expect(sent).toMatchObject({ mine: true, linkId: 4712, greetingSender: 'Bernd' })
    })

    /**
     * ZE-016: a transfer the sender added a picture to brings the picture to its bubble, and the
     * id of the booking -- what a photo is asked for by. ⛔ Not the id of a link: a booking and a
     * link are two ranges of numbers.
     */
    it('hands the picture of a transfer and the booking’s id on to its bubble, and whose photo it is', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([
          {
            ...booking(8, { at: '2026-09-22T10:04:30.000Z', sent: true }),
            picture: { motif: null, hasPicture: true },
          },
          {
            ...booking(7, { at: '2026-09-22T10:01:30.000Z' }),
            picture: { motif: 'giving-hands', hasPicture: false },
          },
          { ...booking(6, { at: '2026-09-22T10:00:30.000Z' }), picture: null },
        ]),
      )
      mountThread()
      await arrive(page([1, 2, 3, 4, 5]))

      const [plain, withMotif, withPhoto] = wrapper
        .findAllComponents({ name: 'ChatBubble' })
        .filter((bubble) => bubble.props('message').transfer)
        .map((bubble) => bubble.props('message'))
      expect(plain).toMatchObject({ picture: null, transactionId: 6 })
      expect(withMotif).toMatchObject({
        mine: false,
        picture: { motif: 'giving-hands', hasPicture: false },
        transactionId: 7,
        linkId: null,
        greeting: null,
        greetingSender: 'Lena',
      })
      expect(withPhoto).toMatchObject({
        mine: true,
        picture: { motif: null, hasPicture: true },
        transactionId: 8,
        linkId: null,
        greetingSender: 'Bernd',
      })
    })

    // ZE-019: the booking of an accepted thank-you greeting brings its greeting to its bubble --
    // the motif, the line in handwriting, the words under it. A transfer without one stays as it was.
    it('hands the greeting of a booking on to its bubble, and none to a plain transfer', async () => {
      const LINE = 'Einfach so — weil es Dich gibt.'
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([
          {
            ...booking(8, { at: '2026-09-22T10:04:30.000Z', sent: true }),
            memo: `${LINE}\nLiebe Lena, danke!`,
            greeting: { motif: 'morning-light', line: LINE },
          },
          { ...booking(7, { at: '2026-09-22T10:01:30.000Z' }), greeting: null },
        ]),
      )
      mountThread()
      await arrive(page([1, 2, 3, 4, 5]))

      const [plain, greeted] = wrapper.findAll('.chat-bubble-transfer')
      expect(plain.classes()).not.toContain('chat-bubble-greeting')
      expect(plain.find('[data-test="chat-bubble-greeting-motif"]').exists()).toBe(false)
      expect(plain.find('[data-test="chat-bubble-greeting-line"]').exists()).toBe(false)
      expect(plain.find('.memo-text').text()).toBe('memo 7')

      expect(greeted.classes()).toEqual(
        expect.arrayContaining(['chat-bubble-greeting', 'chat-bubble-mine']),
      )
      expect(greeted.find('[data-test="chat-bubble-greeting-motif"]').attributes('src')).toBe(
        '/img/thank-you-greeting/morning-light.svg',
      )
      expect(greeted.find('[data-test="chat-bubble-greeting-line"]').text()).toBe(LINE)
      expect(greeted.find('.memo-text').text()).toBe('Liebe Lena, danke!')
      // The head is the transfer's own, as before.
      expect(greeted.find('[data-test="chat-bubble-subject"]').text()).toBe(
        'chatThread.transferSent {"name":"Lena","amount":"decimal(10)"}',
      )
    })

    it('leaves out what is no transfer between the two, and a booking it holds already', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([
          { ...booking(9, { at: '2026-09-22T10:09:00.000Z' }), typeId: 'DECAY', linkedUser: null },
          booking(7, { at: '2026-09-22T10:01:30.000Z' }),
        ]),
      )
      mountThread()
      await arrive(page([1, 2]))

      expect(shown()).toEqual(['message 1', 'T', 'message 2'])
    })

    it('shows a pair with transfers and no message yet as a thread; the next message is still the first', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(7, { at: '2026-09-22T10:01:30.000Z' })]),
      )
      mountThread()
      await arrive(page([]))

      expect(wrapper.find('[data-test="chat-thread-empty"]').exists()).toBe(false)
      expect(shown()).toEqual(['T'])
      expect(bar().props('first')).toBe(true)
      expect(wrapper.emitted('chatConversation').at(-1)[0]).toEqual({
        exists: false,
        mutedByMe: false,
        countsInMenu: true,
      })
    })

    it('says the thread is empty only once the transfers have answered', async () => {
      let answer
      bookingsAsked.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
      mountThread()
      await arrive(page([]))
      expect(wrapper.find('[data-test="chat-thread-empty"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="chat-thread-loading"]').exists()).toBe(true)

      answer(bookingsPage([]))
      await flushPromises()
      expect(wrapper.find('[data-test="chat-thread-empty"]').exists()).toBe(true)
    })

    // The pointer goes by the messages; the transfers the thread shows are marked seen apart
    // (Chat E-086) -- up to the newest one received, by its booking.
    it('moves the read pointer by the messages alone, and marks the transfers it shows seen apart', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(99, { at: '2026-09-22T10:09:00.000Z' })]),
      )
      mountThread()
      await arrive(page([1, 2, 3]))

      expect(markRead).toHaveBeenCalledTimes(2)
      expect(markRead).toHaveBeenCalledWith(markChatConversationRead, {
        ref: LENA,
        upToMessageId: 3,
      })
      expect(markRead).toHaveBeenCalledWith(markChatTransfersSeen, {
        ref: LENA,
        upToTransactionId: 99,
      })
    })

    /** What the thread said seen of the transfers, in order. */
    const transfersSeen = () =>
      markRead.mock.calls
        .filter(([document]) => document === markChatTransfersSeen)
        .map(([, variables]) => variables.upToTransactionId)

    it('marks the newest transfer she received of those it shows, and asks the beat at once', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([
          booking(99, { at: '2026-09-22T10:09:00.000Z' }),
          booking(98, { at: '2026-09-22T10:02:30.000Z', sent: true }),
          booking(97, { at: '2026-09-22T10:01:30.000Z' }),
        ]),
      )
      mountThread()
      await arrive(page([1, 2, 3]))

      expect(transfersSeen()).toEqual([99])
      expect(beat.pollNow).toHaveBeenCalled()
    })

    it('marks none where she received none', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(98, { at: '2026-09-22T10:02:30.000Z', sent: true })]),
      )
      mountThread()
      await arrive(page([1, 2, 3]))

      expect(transfersSeen()).toEqual([])
    })

    // Beyond the horizon a transfer is not shown: it stays unread.
    it('marks none that the horizon keeps back', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(8, { at: '2026-09-22T10:00:30.000Z' })]),
      )
      mountThread()
      await arrive(page([4, 5], { hasMore: true }))

      expect(shown()).toEqual(['message 4', 'message 5'])
      expect(transfersSeen()).toEqual([])
    })

    // The transfers can be there before the messages: the box shows "loading" then, not them.
    it('marks none while the messages are on their way, and those it shows once they are there', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(99, { at: '2026-09-22T10:09:00.000Z' })]),
      )
      mountThread()
      await flushPromises()
      expect(log().exists()).toBe(false)
      expect(transfersSeen()).toEqual([])

      await arrive(page([1, 2, 3]))

      expect(transfersSeen()).toEqual([99])
    })

    it('marks none where the messages cannot be loaded', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(99, { at: '2026-09-22T10:09:00.000Z' })]),
      )
      mountThread()
      server.error.value = new Error('Network error')
      server.loading.value = false
      await flushPromises()

      expect(wrapper.find('[data-test="chat-thread-error"]').exists()).toBe(true)
      expect(transfersSeen()).toEqual([])
    })

    // A thread in a tab in the background shows nothing to anybody, as with the messages.
    it('waits with the transfers while the page is out of sight, and marks them when it is back', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(99, { at: '2026-09-22T10:09:00.000Z' })]),
      )
      pageHidden(true)
      mountThread()
      await arrive(page([1, 2, 3]))
      expect(transfersSeen()).toEqual([])

      pageHidden(false)
      await flushPromises()

      expect(markRead).toHaveBeenCalledWith(
        markChatTransfersSeen,
        { ref: LENA, upToTransactionId: 99 },
        { context: { renewSession: false } },
      )
    })

    // A message from before the oldest transfer asked for would stand beside transfers that are
    // not there yet -- so it waits for them.
    it('holds back what is older than the oldest transfer while older ones wait, and brings them', async () => {
      bookingsAsked.mockImplementationOnce(async () =>
        bookingsPage([booking(8, { at: '2026-09-22T10:04:30.000Z' })], 26),
      )
      mountThread()
      await arrive(page([1, 2, 3, 4, 5]))
      expect(shown()).toEqual(['T', 'message 5'])
      expect(older().exists()).toBe(true)

      bookingsAsked.mockImplementationOnce(async () =>
        bookingsPage([booking(7, { at: '2026-09-22T10:01:30.000Z' })], 26),
      )
      await older().trigger('click')
      await flushPromises()

      expect(bookingsAsked).toHaveBeenLastCalledWith(
        expect.objectContaining({ variables: expect.objectContaining({ currentPage: 2 }) }),
      )
      expect(server.fetchMore).not.toHaveBeenCalled()
      expect(shown()).toEqual([
        'message 1',
        'T',
        'message 2',
        'message 3',
        'message 4',
        'T',
        'message 5',
      ])
      expect(older().exists()).toBe(false)
    })

    it('asks for older messages where they are what the thread stops at', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(7, { at: '2026-09-22T10:01:30.000Z' })]),
      )
      mountThread()
      await arrive(page([4, 5], { hasMore: true }))
      expect(shown()).toEqual(['message 4', 'message 5'])

      server.olderPages.push(page([1, 2, 3]))
      await older().trigger('click')
      await flushPromises()

      expect(server.fetchMore).toHaveBeenCalledTimes(1)
      expect(bookingsAsked).toHaveBeenCalledTimes(1)
      expect(shown()).toEqual([
        'message 1',
        'T',
        'message 2',
        'message 3',
        'message 4',
        'message 5',
      ])
    })

    it('says so where older transfers did not come', async () => {
      bookingsAsked.mockImplementationOnce(async () =>
        bookingsPage([booking(8, { at: '2026-09-22T10:04:30.000Z' })], 26),
      )
      mountThread()
      await arrive(page([1, 2, 3, 4, 5]))
      bookingsAsked.mockImplementationOnce(async () => {
        throw new Error('Network error')
      })

      await older().trigger('click')
      await flushPromises()

      expect(wrapper.find('[data-test="chat-thread-older-failed"]').exists()).toBe(true)
      expect(shown()).toEqual(['T', 'message 5'])
    })

    // Einstellungen › Nachrichten: switched off, the conversation keeps to its messages.
    it('asks nothing, and shows the messages alone, where the member switched transfers off', async () => {
      storeState.transfersInChat = false
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(7, { at: '2026-09-22T10:01:30.000Z' })]),
      )
      mountThread()
      await arrive(page([1, 2]))

      expect(bookingsAsked).not.toHaveBeenCalled()
      expect(shown()).toEqual(['message 1', 'message 2'])
    })

    it('shows an empty conversation at once where transfers are switched off', async () => {
      storeState.transfersInChat = false
      mountThread()
      await arrive(page([]))
      expect(wrapper.find('[data-test="chat-thread-empty"]').exists()).toBe(true)
    })

    it('shows the messages alone where the transfers could not be asked', async () => {
      bookingsAsked.mockImplementation(async () => {
        throw new Error('Network error')
      })
      mountThread()
      await arrive(page([1, 2]))

      expect(shown()).toEqual(['message 1', 'message 2'])
      expect(older().exists()).toBe(false)
    })
  })

  /**
   * iOS starts the wallet over while the member is in another app -- SwissTransfer's, Jitsi's --
   * and a start goes to the overview (Bernd, 27.09.2026: "not in the dialog thread any more"). So
   * the thread notes whom it is with as the page goes out of sight, and lets the note go as the
   * page comes back or the thread closes (utils/chatReturn); the start opens it again.
   */
  describe('the way back into it after a restart', () => {
    const note = () => window.localStorage.getItem('chat-return:me-id')
    afterEach(() => {
      window.localStorage.removeItem('chat-return:me-id')
      takeHeldChatText({ gradidoID: '' })
    })

    it('notes whom it is with as the page goes out of sight, and not before', () => {
      mountThread()
      expect(note()).toBeNull()

      pageHidden(true)
      expect(JSON.parse(note())).toEqual({
        gradidoID: 'lena-id',
        communityUuid: 'home-uuid',
        at: expect.any(Number),
      })
    })

    it('lets the note go as the page comes back into sight', () => {
      mountThread()
      pageHidden(true)
      pageHidden(false)
      expect(note()).toBeNull()
    })

    it('lets the note go as the thread closes', () => {
      mountThread()
      pageHidden(true)
      wrapper.unmount()
      wrapper = null
      expect(note()).toBeNull()
    })

    /**
     * ⭐ And the words in the field not sent yet (Bernd, 27.09.2026: "I write a text and then want
     * to attach a file -- the text would be gone"). Only while the page is out of sight: they go
     * with the note when it comes back.
     */
    it('notes the words in the field not sent yet with it', async () => {
      mountThread()
      await arrive(page([1, 2]))
      await field().setValue('Hier ist die Datei:')
      pageHidden(true)
      expect(JSON.parse(note()).text).toBe('Hier ist die Datei:')

      pageHidden(false)
      expect(note()).toBeNull()
    })

    // After the start that opened this conversation again (routes/guards.js), in memory.
    it('brings back the words a start held for it, into the field', async () => {
      holdChatText({ gradidoID: 'lena-id', text: 'Hier ist die Datei:' })
      mountThread()
      await arrive(page([1, 2]))

      expect(field().element.value).toBe('Hier ist die Datei:')
    })

    /**
     * ⛔ Taken only when the bar can show them. A first page that fails shows no bar; the words
     * wait, and the next opening of the window brings them (coderabbit, PR #3999).
     */
    it('keeps the held words while the first page fails, for the next opening', async () => {
      holdChatText({ gradidoID: 'lena-id', text: 'Hier ist die Datei:' })
      mountThread()
      server.error.value = new Error('Network error')
      server.loading.value = false
      await flushPromises()
      expect(wrapper.find('[data-test="chat-thread-error"]').exists()).toBe(true)
      wrapper.unmount()

      mountThread()
      await arrive(page([1, 2]))
      expect(field().element.value).toBe('Hier ist die Datei:')
    })

    // Words for a first message: the conversation holds nothing yet, and the bar is there.
    it('brings them back into a conversation that holds nothing yet', async () => {
      holdChatText({ gradidoID: 'lena-id', text: 'Hallo Lena!' })
      mountThread()
      await arrive(page([]))
      expect(field().element.value).toBe('Hallo Lena!')
    })

    it('leaves the field empty where the words were held for somebody else', async () => {
      holdChatText({ gradidoID: 'anna-id', text: 'Hier ist die Datei:' })
      mountThread()
      await arrive(page([1, 2]))

      expect(field().element.value).toBe('')
    })
  })

  /**
   * What is written and not sent waits for the next opening of the window (Bernd, 11.10.2026,
   * after a tester's report: beside the window, to Matching and back -- gone). The bar reads and
   * writes (ChatComposeBar.draft.spec.js); the thread says which conversation this is.
   */
  describe('what was written and not sent', () => {
    const closeWindow = () => {
      wrapper.unmount()
      wrapper = null
    }
    const openWindow = async (member = LENA, options = {}, answer = page([1, 2])) => {
      mountThread(member, options)
      await arrive(answer)
    }
    afterEach(() => {
      storeState.gradidoID = 'me-id'
      takeHeldChatText({ gradidoID: '' })
    })

    it('stands in the field again when the window is opened again', async () => {
      await openWindow()
      await field().setValue('Bis Samstag um zehn?')
      closeWindow()

      await openWindow()

      expect(field().element.value).toBe('Bis Samstag um zehn?')
    })

    it('waits for the conversation it was written in, and no other', async () => {
      await openWindow()
      await field().setValue('für Lena')
      closeWindow()

      await openWindow({ communityUuid: 'home-uuid', gradidoID: 'anna-id' })
      expect(field().element.value).toBe('')
      closeWindow()

      // The same id in another community is another person.
      await openWindow({ communityUuid: 'other-uuid', gradidoID: 'lena-id' })
      expect(field().element.value).toBe('')
    })

    /**
     * One person, one draft, however the window names them: a member off a booking row comes
     * without a community, which is this one, and an id may be written in any case
     * (chatMemberKey).
     */
    it('is the draft of the person, whichever way the pair is written', async () => {
      storeState.communityUuid = 'home-uuid'
      await openWindow()
      await field().setValue('Bis Samstag')
      closeWindow()

      await openWindow({ gradidoID: 'LENA-ID' })

      expect(field().element.value).toBe('Bis Samstag')
    })

    it('is kept under the key the window gives the thread, where it gives one', async () => {
      await openWindow(LENA, {
        props: { member: LENA, alias: 'Lena', memberKey: 'the-window-key' },
      })
      await field().setValue('Bis Samstag')

      expect(chatDraftFor(() => 'me-id', 'the-window-key').read().text).toBe('Bis Samstag')
    })

    it('is not handed to another member signed in on this browser', async () => {
      await openWindow()
      await field().setValue('Bis Samstag')
      closeWindow()

      storeState.gradidoID = 'somebody-else'
      await openWindow()

      expect(field().element.value).toBe('')
    })

    it('is gone once it was sent', async () => {
      serverSends.mockResolvedValue(ownCopy(99, 'Bis Samstag'))
      await openWindow()
      await field().setValue('Bis Samstag')
      await wrapper.find('[data-test="chat-compose-send"]').trigger('click')
      await flushPromises()
      closeWindow()

      await openWindow()

      expect(field().element.value).toBe('')
    })

    it('still waits where the message did not go through', async () => {
      serverSends.mockRejectedValue(new Error('Network error'))
      await openWindow()
      await field().setValue('Bis Samstag')
      await wrapper.find('[data-test="chat-compose-send"]').trigger('click')
      await flushPromises()
      closeWindow()

      await openWindow()

      expect(field().element.value).toBe('Bis Samstag')
    })

    // The greeting is the window's (E-055); what the member wrote is theirs, and wins.
    it('takes the place of the greeting a window hands in', async () => {
      const greeted = { props: { member: LENA, alias: 'Lena', greeting: 'Hallo Lena' } }
      await openWindow(LENA, greeted, page([]))
      await field().setValue('Hallo Lena, wir kennen uns vom Markt!')
      closeWindow()

      await openWindow(LENA, greeted, page([]))

      expect(field().element.value).toBe('Hallo Lena, wir kennen uns vom Markt!')
    })

    it('is not made of a greeting nobody touched', async () => {
      await openWindow(
        LENA,
        { props: { member: LENA, alias: 'Lena', greeting: 'Hallo Lena' } },
        page([]),
      )
      closeWindow()

      // The two have written since: the window hands in no greeting, and none waits.
      await openWindow()

      expect(field().element.value).toBe('')
    })

    /**
     * The words a start brought back (utils/chatReturn) are the member's own: they stay when the
     * window closes over them untouched, as anything typed does.
     */
    it('keeps the words a start brought back, where the window closes over them untouched', async () => {
      holdChatText({ gradidoID: 'lena-id', text: 'Hier ist die Datei:' })
      await openWindow()
      expect(field().element.value).toBe('Hier ist die Datei:')
      closeWindow()

      await openWindow()

      expect(field().element.value).toBe('Hier ist die Datei:')
    })
  })

  /**
   * E-055 (Bernd, 30.09.2026): opened from a group, a first word is one tap on the arrow -- the
   * window hands in "Hallo …", and the thread puts it into the field where the two have never
   * written. In the window's first form only the text: no paperclip until there is a conversation.
   */
  describe('the greeting from a group', () => {
    const greeted = (extra = {}) =>
      mountThread(LENA, {
        props: { member: LENA, alias: 'Lena', greeting: 'Hallo Lena', ...extra },
      })

    it('puts it into the field where the two have never written', async () => {
      greeted()
      await arrive(page([]))
      expect(field().element.value).toBe('Hallo Lena')
    })

    it('leaves the field empty where they have written', async () => {
      greeted()
      await arrive(page([1, 2]))
      expect(field().element.value).toBe('')
    })

    // What a start held is the member's own words: they win.
    it('gives way to the words a start held', async () => {
      holdChatText({ gradidoID: 'lena-id', text: 'Hier ist die Datei:' })
      greeted()
      await arrive(page([]))
      expect(field().element.value).toBe('Hier ist die Datei:')
    })

    it('goes out as the first message with one press of the arrow', async () => {
      serverSends.mockResolvedValue(ownCopy(99, 'Hallo Lena'))
      greeted()
      await arrive(page([]))

      await wrapper.find('[data-test="chat-compose-send"]').trigger('click')
      await flushPromises()

      expect(serverSends).toHaveBeenCalledWith(
        expect.objectContaining({
          ref: { gradidoID: 'lena-id', communityUuid: 'home-uuid' },
          body: 'Hallo Lena',
        }),
      )
      // A first message from the contact window is no hello from the map: no origin with it.
      expect(serverSends.mock.calls[0][0]).not.toHaveProperty('origin')
    })

    it('offers only the text in the first form, and the paperclip with the conversation', async () => {
      greeted({ textOnly: true })
      await arrive(page([]))
      expect(wrapper.find('[data-test="chat-compose-attach"]').exists()).toBe(false)
      expect(field().exists()).toBe(true)

      await wrapper.setProps({ textOnly: false })
      expect(wrapper.find('[data-test="chat-compose-attach"]').exists()).toBe(true)
      // The same bar: the words stay in their field.
      expect(field().element.value).toBe('Hallo Lena')
    })
  })

  /**
   * E-057 (Bernd, 30.09.2026): the window's search field hands its words in (`search`); the thread
   * loads its older pages for them, marks the hits, stands on the newest, and says what it found.
   */
  // E-058: "Duplizieren" under a video invitation -- handed on to the window, which asks the question.
  it('hands a duplicated invitation on to the window', async () => {
    mountThread()
    await arrive(page([1]))
    const invitation = {
      url: 'u',
      room: 'https://meet.example.org/r',
      topic: 'T',
      start: null,
      end: null,
    }
    await wrapper.findComponent({ name: 'ChatBubble' }).vm.$emit('duplicateVideo', invitation)
    expect(wrapper.emitted('duplicateVideo')).toEqual([[invitation]])
  })

  // E-059: the message to be forwarded, handed on to the window -- the page asks where to.
  it('hands a message to be forwarded on to the window', async () => {
    mountThread()
    await arrive(page([1]))
    const message = { id: 1, messageUuid: 'uuid-1', body: 'Flohmarkt' }
    await wrapper.findComponent({ name: 'ChatBubble' }).vm.$emit('forward', message)
    expect(wrapper.emitted('forwardMessage')).toEqual([[message]])
  })

  describe('the search', () => {
    const withBodies = (entries, { hasMore = false } = {}) => ({
      hasMore,
      mutedByMe: false,
      messages: entries.map(([n, body]) => ({ ...message(n), body })),
    })
    const searched = async (search, first, older = []) => {
      mountThread(LENA, { props: { member: LENA, alias: 'Lena', search: '' } })
      server.olderPages.push(...older)
      await arrive(first)
      await wrapper.setProps({ search })
      for (let round = 0; round < 5; round += 1) await flushPromises()
    }
    const found = () => wrapper.emitted('search').at(-1)[0]
    const bubbleOf = (key) => wrapper.find(`[data-test="chat-bubble"][data-key="${key}"]`)
    const marks = () => wrapper.findAll('mark.chat-search-mark').map((m) => m.text())

    it('marks the hits and stands on the newest', async () => {
      await searched(
        'bank',
        withBodies([
          [1, 'Die Bank'],
          [2, 'Hallo'],
          [3, 'Bank am Weg'],
        ]),
      )

      expect(found()).toEqual({ searching: true, count: 2, current: 2, busy: false, capped: false })
      expect(marks()).toEqual(['Bank', 'Bank'])
      expect(bubbleOf(3).classes()).toContain('is-search-current')
      expect(bubbleOf(1).classes()).not.toContain('is-search-current')
    })

    it('loads the older pages for it, and searches them too', async () => {
      await searched(
        'bank',
        withBodies(
          [
            [5, 'x'],
            [6, 'Bank'],
          ],
          { hasMore: true },
        ),
        [
          withBodies([
            [1, 'Bank alt'],
            [2, 'y'],
          ]),
        ],
      )

      expect(server.fetchMore).toHaveBeenCalledTimes(1)
      expect(found()).toMatchObject({ count: 2, current: 2, busy: false })
      expect(bubbleOf(1).find('mark').text()).toBe('Bank')
    })

    it("steps with the window's arrows", async () => {
      await searched(
        'bank',
        withBodies([
          [1, 'Bank'],
          [2, 'x'],
          [3, 'Bank'],
        ]),
      )
      wrapper.vm.searchStep(-1)
      await flushPromises()
      expect(found()).toMatchObject({ current: 1 })
      expect(bubbleOf(1).classes()).toContain('is-search-current')
      wrapper.vm.searchStep(1)
      await flushPromises()
      expect(bubbleOf(3).classes()).toContain('is-search-current')
    })

    // The member pressed "load older" a moment before: the search waits for that page and goes
    // on from there, asking for nothing twice.
    it('waits for a page already on its way', async () => {
      mountThread(LENA, { props: { member: LENA, alias: 'Lena', search: '' } })
      server.olderPages.push(
        withBodies(
          [
            [3, 'Bank mitte'],
            [4, 'y'],
          ],
          { hasMore: true },
        ),
        withBodies([
          [1, 'Bank alt'],
          [2, 'x'],
        ]),
      )
      await arrive(
        withBodies(
          [
            [5, 'x'],
            [6, 'Bank'],
          ],
          { hasMore: true },
        ),
      )
      let release
      server.gate = new Promise((resolve) => (release = resolve))
      await wrapper.find('[data-test="chat-thread-older"]').trigger('click')
      await wrapper.setProps({ search: 'bank' })
      await flushPromises()
      expect(server.fetchMore).toHaveBeenCalledTimes(1)

      server.gate = null
      release()
      for (let round = 0; round < 5; round += 1) await flushPromises()
      expect(server.fetchMore).toHaveBeenCalledTimes(2)
      expect(found()).toMatchObject({ count: 3, current: 3, busy: false })
    })

    // coderabbit (#4025): the limit counts the transfers with the messages -- a pair with few
    // messages and many transfers is bounded too.
    it('counts the transfers towards the limit', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage(
          [41, 42, 43, 44].map((n) => booking(n, { at: `2026-09-22T09:0${n - 40}:00.000Z` })),
          100,
        ),
      )
      await searched(
        'bank',
        withBodies(
          [
            [5, 'Bank'],
            [6, 'x'],
          ],
          { hasMore: true },
        ),
        [
          withBodies([
            [1, 'Bank alt'],
            [2, 'y'],
          ]),
        ],
      )
      expect(server.fetchMore).not.toHaveBeenCalled()
      expect(found()).toMatchObject({ count: 1, capped: true, busy: false })
    })

    it("searches the transfers' memos too", async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(40, { at: '2026-09-22T10:30:00.000Z' })]),
      )
      await searched(
        'memo 40',
        withBodies([
          [1, 'Hallo'],
          [2, 'Tschüss'],
        ]),
      )
      expect(found()).toMatchObject({ count: 1, current: 1 })
      expect(bubbleOf('transfer-40').find('.memo-text mark').text()).toBe('memo 40')
    })

    // ZE-019: the line and the words of a greeting are one memo to the search. A hit in either
    // counts the booking once and is marked where it stands; the count is the bubbles with marks.
    describe('in the booking of a thank-you greeting', () => {
      const LINE = 'Einfach so — weil es Dich gibt.'
      const greetingBooking = () =>
        bookingsAsked.mockImplementation(async () =>
          bookingsPage([
            {
              ...booking(40, { at: '2026-09-22T10:30:00.000Z' }),
              memo: `${LINE}\nDie Bank steht wieder, weil Du geholfen hast.`,
              greeting: { motif: 'giving-hands', line: LINE },
            },
          ]),
        )
      const withMarks = () =>
        wrapper
          .findAll('[data-test="chat-bubble"]')
          .filter((row) => row.find('mark.chat-search-mark').exists())

      it('finds it by a word of its line, and marks the word there', async () => {
        greetingBooking()
        await searched('dich', withBodies([[1, 'Hallo']]))

        expect(found()).toMatchObject({ count: 1, current: 1 })
        const greeted = bubbleOf('transfer-40')
        expect(
          greeted.findAll('[data-test="chat-bubble-greeting-line"] mark').map((m) => m.text()),
        ).toEqual(['Dich'])
        expect(greeted.findAll('.memo-text mark')).toEqual([])
        expect(greeted.classes()).toContain('is-search-current')
      })

      it('finds it by a word of its words, and marks the word there', async () => {
        greetingBooking()
        await searched('bank', withBodies([[1, 'Die Bank am Waldrand']]))

        expect(found()).toMatchObject({ count: 2 })
        expect(bubbleOf('transfer-40').find('.memo-text mark').text()).toBe('Bank')
        expect(
          bubbleOf('transfer-40').findAll('[data-test="chat-bubble-greeting-line"] mark'),
        ).toEqual([])
        expect(withMarks()).toHaveLength(found().count)
      })

      it('counts it once where the needle stands in the line and in the words', async () => {
        greetingBooking()
        await searched('weil', withBodies([[1, 'Hallo']]))

        expect(found()).toMatchObject({ count: 1, current: 1 })
        expect(
          bubbleOf('transfer-40')
            .findAll('mark.chat-search-mark')
            .map((m) => m.text()),
        ).toEqual(['weil', 'weil'])
        expect(withMarks()).toHaveLength(found().count)
      })

      // The motif's name is no text of the booking: it is not searched, and nothing is counted.
      it('does not find it by the name of its motif', async () => {
        greetingBooking()
        await searched('giving-hands', withBodies([[1, 'Hallo']]))

        expect(found()).toMatchObject({ count: 0 })
        expect(withMarks()).toEqual([])
      })
    })

    it('lets the marks go when the search closes', async () => {
      await searched('bank', withBodies([[1, 'Die Bank']]))
      await wrapper.setProps({ search: '' })
      await flushPromises()
      expect(marks()).toEqual([])
      expect(bubbleOf(1).classes()).not.toContain('is-search-current')
      expect(found()).toMatchObject({ searching: false, count: 0 })
    })
  })

  describe('the question it asks', () => {
    // KF-004: the person is named by the pair; the page is the server's own default of 50.
    it('asks for the thread by the pair, fifty at a time', () => {
      mountThread()

      expect(server.document).toBe(chatMessagesWithMemberQuery)
      expect(server.variables).toEqual({
        ref: { gradidoID: 'lena-id', communityUuid: 'home-uuid' },
        limit: 50,
      })
    })

    // A member off a booking row may come without a community; the server reads null as its
    // own, so null is sent rather than nothing.
    it('sends a null community where the member carries none', () => {
      mountThread({ gradidoID: 'lena-id' })
      expect(server.variables.ref).toEqual({ gradidoID: 'lena-id', communityUuid: null })
    })

    it('asks the server fresh, not the cache', () => {
      mountThread()
      expect(server.options).toEqual({ fetchPolicy: 'network-only' })
    })
  })

  describe('before, without and instead of a thread', () => {
    it('shows only its empty box while the first page is on its way', () => {
      mountThread()

      expect(wrapper.find('[data-test="chat-thread-loading"]').exists()).toBe(true)
      expect(log().exists()).toBe(false)
      expect(wrapper.find('[data-test="chat-thread-empty"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="chat-thread-error"]').exists()).toBe(false)
      // Nothing to answer yet.
      expect(bar().exists()).toBe(false)
    })

    // Mockup view 2: nothing written yet between the two.
    it('says so quietly when nothing has been written yet', async () => {
      mountThread()
      await arrive(page([]))

      expect(wrapper.find('[data-test="chat-thread-empty"]').text()).toBe('chatThread.empty')
      expect(log().exists()).toBe(false)
    })

    it('says so quietly when the thread cannot be loaded', async () => {
      mountThread()
      server.error.value = new Error('Network error')
      server.loading.value = false
      await flushPromises()

      expect(wrapper.find('[data-test="chat-thread-error"]').text()).toBe('chatThread.notReachable')
      expect(log().exists()).toBe(false)
    })
  })

  describe('the thread', () => {
    // E-018: the order in which they arrived on this server -- nothing is sorted.
    it('lists the messages in the order they came, the oldest first', async () => {
      mountThread()
      await arrive(page([1, 2, 3, 4]))

      expect(bubbleTexts()).toEqual(['message 1', 'message 2', 'message 3', 'message 4'])
    })

    it('puts the date over every day it reaches into, the first one included', async () => {
      mountThread()
      await arrive({
        hasMore: false,
        messages: [
          message(1, { day: '2026-09-22' }),
          message(2, { day: '2026-09-22' }),
          message(3, { day: '2026-09-23' }),
        ],
      })

      const days = wrapper.findAll('[data-test="chat-thread-day"]')
      expect(days.map((day) => day.text())).toEqual([
        'short(2026-09-22T10:01:00.000Z)',
        'short(2026-09-23T10:03:00.000Z)',
      ])
      expect(days[0].find('time').attributes('datetime')).toBe('2026-09-22')
      // Each day holds its own messages, in a list of its own.
      const lists = wrapper.findAll('.chat-thread-list')
      expect(lists.map((list) => list.findAll('[data-test="chat-bubble"]').length)).toEqual([2, 1])
    })

    /**
     * A region named after the person, focusable so a keyboard can scroll it.
     *
     * ⛔ And NOT a live one. The only thing ever added to it in this step is an older page, at
     * the reader's own request -- a live region would read up to fifty chat messages aloud
     * after one press (coderabbit, #3970).
     */
    it('is a named region that a keyboard can reach, and reads nothing aloud', async () => {
      mountThread()
      await arrive(page([1, 2]))

      expect(log().attributes('role')).toBe('region')
      expect(log().attributes('aria-live')).toBeUndefined()
      expect(log().attributes('aria-label')).toBe('chatThread.label {"name":"Lena"}')
      expect(log().attributes('tabindex')).toBe('0')
    })

    it('opens at the newest message, at the bottom', async () => {
      mountThread()
      await arrive(page([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))

      const box = log().element
      expect(box.scrollHeight).toBe(400)
      expect(box.scrollTop).toBe(box.scrollHeight - box.clientHeight)
    })

    /**
     * ⛔ Measured in the probe: the page can land while the window is not shown yet
     * (`display: none`, zero high). The scroll to the bottom then does nothing, and the thread
     * opened at its OLDEST message in two runs of four. It follows the bottom once the box has
     * a size.
     */
    it('still opens at the newest when the window is shown after the page landed', async () => {
      layout.hidden = true
      mountThread()
      await arrive(page([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))
      expect(log().element.scrollTop).toBe(0)

      layout.hidden = false
      sizesChanged()

      const box = log().element
      expect(box.scrollTop).toBe(200)
      expect(box.scrollTop).toBe(box.scrollHeight - box.clientHeight)
    })

    // A font that arrives after the page makes the content taller by a line; the bottom stays.
    it('stays at the newest when the content grows late', async () => {
      mountThread()
      await arrive(page([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))
      layout.extra = 20
      sizesChanged()

      expect(log().element.scrollTop).toBe(220)
    })

    /**
     * ⛔ The browser reports the thread's own scroll a frame late -- measured in the probe,
     * after a font had made the content 20 px taller. Read against the new height, that report
     * looked like the reader scrolling away, and the thread stopped following on its own doing.
     */
    it('is not put off by the late report of its own scroll', async () => {
      mountThread()
      await arrive(page([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))
      layout.extra = 20
      await log().trigger('scroll')
      sizesChanged()

      expect(log().element.scrollTop).toBe(220)
    })

    // …but not once the reader has gone elsewhere: a late change does not pull them down.
    it('does not pull the reader back down once they scrolled up', async () => {
      mountThread()
      await arrive(page([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))
      const box = log().element
      box.scrollTop = 40
      await log().trigger('scroll')
      layout.extra = 20
      sizesChanged()

      expect(box.scrollTop).toBe(40)
    })

    /**
     * E-077: the window around the thread is made large, or small again (the switch beside the
     * magnifier, useChatWindowSize). The lines reflow -- here every bubble is half as high in the
     * large window --, and what stood at the top edge of the box stays there.
     *
     * A browser's rectangles for it, on top of the layout above: the box's top edge at 0, the
     * bubbles under one another from the top of what the box holds, each `layout.row` high.
     */
    describe('while the window is made large or small again', () => {
      let scope
      let size
      let rectangles

      const numbered = (from, to) => Array.from({ length: to - from + 1 }, (unused, i) => from + i)
      const rectangle = (top, height) => ({
        top,
        height,
        bottom: top + height,
        left: 0,
        right: 0,
        width: 0,
        x: 0,
        y: top,
      })

      beforeEach(() => {
        scope = effectScope()
        size = scope.run(() => useChatWindowSize())
        rectangles = vi
          .spyOn(Element.prototype, 'getBoundingClientRect')
          .mockImplementation(function laidOut() {
            if (isThreadBox(this)) return rectangle(0, BOX)
            const box = this.closest('.chat-thread-scroll')
            if (!box || !this.matches('[data-key]')) return rectangle(0, 0)
            const index = [...box.querySelectorAll('[data-key]')].indexOf(this)
            return rectangle(index * layout.row - box.scrollTop, layout.row)
          })
      })

      afterEach(() => {
        // The size is one for every chat window of the page (module state): back to the usual
        // one, and nothing of it left on the device.
        if (size.large.value) size.toggleLarge()
        scope.stop()
        rectangles.mockRestore()
        window.localStorage.removeItem('chat-window-large:me-id')
      })

      /** The switch is pressed: the window changes, and with it the height of every bubble. */
      const turnWindow = async (row) => {
        size.toggleLarge()
        layout.row = row
        await flushPromises()
      }

      it('keeps what stood at the top edge of the box there', async () => {
        mountThread()
        await arrive(page(numbered(1, 30)))
        const box = log().element
        // 30 bubbles of 40 px. The reader went up: the edge stands half-way into the 13th.
        box.scrollTop = 500
        await log().trigger('scroll')

        await turnWindow(20)
        // Half as high now: the 13th begins at 240, and half-way into it is 250. Left alone the
        // box would stand at its 500 -- in the 26th.
        expect(box.scrollTop).toBe(250)

        await turnWindow(ROW)
        expect(box.scrollTop).toBe(500)
      })

      /**
       * While the thread follows its newest message the bottom is the place, and the box's own
       * observer keeps it. The window's change itself moves nothing: the stand-in box stays at
       * its number until the observer is told -- a place taken from the top edge here would
       * have moved it already.
       */
      it('leaves the bottom to the observer while the thread follows its newest message', async () => {
        mountThread()
        await arrive(page(numbered(1, 30)))
        const box = log().element
        expect(box.scrollTop).toBe(1000)

        await turnWindow(20)
        expect(box.scrollTop).toBe(1000)

        sizesChanged()
        expect(box.scrollHeight).toBe(600)
        expect(box.scrollTop).toBe(400)
      })

      /**
       * ⛔ The distance from the bottom is corrected for a page that IS on its way, and for that
       * one only. Taken wherever a place was put back, the next message to arrive would have
       * been read as that page landing, and the box moved by the message's height -- away from
       * what the reader was at.
       */
      it('takes no message that arrives later for an older page landing', async () => {
        mountThread()
        await arrive(page(numbered(1, 30)))
        const box = log().element
        box.scrollTop = 500
        await log().trigger('scroll')
        await turnWindow(20)
        expect(box.scrollTop).toBe(250)

        await arrive(page(numbered(1, 31)))
        expect(box.scrollTop).toBe(250)
      })

      /**
       * An older page on its way keeps the reader's place by its distance from the bottom -- and
       * that distance is another one in a window of another width. Kept as it was, the page
       * would land with the reader at the top of the NEW messages.
       */
      it('keeps the place for an older page that lands after the window changed', async () => {
        mountThread()
        await arrive(page(numbered(11, 40), { hasMore: true }))
        const box = log().element
        box.scrollTop = 0 // scrolled all the way up, to the button
        let land
        server.gate = new Promise((resolve) => {
          land = resolve
        })
        server.olderPages.push(page(numbered(1, 10)))
        await older().trigger('click')

        await turnWindow(20)
        land()
        await flushPromises()

        // 40 bubbles of 20 px now, 800 px; the first of the old page (message 11) starts at 200.
        expect(box.scrollHeight).toBe(800)
        expect(box.scrollTop).toBe(200)
      })

      /**
       * ⛔ Near the thread's end the large window holds everything below the place: its box stops
       * at the bottom, and from there the thread follows its newest message. The way back ended at
       * the thread's END -- under the last lines of the long message whose first line the window
       * was made large for (the second reader, 12.10.2026). The place is held, and put back.
       */
      describe('a place the other window cannot put at its top edge', () => {
        /** The edge half-way into the 23rd of 30 bubbles, and the window made large. */
        const enlargedNearTheEnd = async () => {
          mountThread()
          await arrive(page(numbered(1, 30)))
          const box = log().element
          box.scrollTop = 900
          await log().trigger('scroll')

          await turnWindow(20)
          // Half-way into the 23rd is 450 now, and 600 px of thread end at 400 in a box of 200.
          expect(box.scrollTop).toBe(400)
          await log().trigger('scroll')
          sizesChanged()
          return box
        }

        it('is put back on the way back, and the thread does not go to its end', async () => {
          const box = await enlargedNearTheEnd()
          expect(box.scrollTop).toBe(400)

          await turnWindow(ROW)
          expect(box.scrollTop).toBe(900)
          // The observer runs before the scroll is reported: it has to leave the box there.
          sizesChanged()
          expect(box.scrollTop).toBe(900)
          await log().trigger('scroll')
          sizesChanged()
          expect(box.scrollTop).toBe(900)
        })

        /**
         * The box ended at the thread's end: the thread follows its newest message from there,
         * at once -- a message that arrives before the browser has reported the scroll is gone
         * down to as well.
         */
        it("leaves the thread following its newest message, where the box came to the thread's end", async () => {
          mountThread()
          await arrive(page(numbered(1, 30)))
          const box = log().element
          box.scrollTop = 900
          await log().trigger('scroll')
          await turnWindow(20)
          expect(box.scrollTop).toBe(400)

          await arrive(page(numbered(1, 31)))
          expect(box.scrollTop).toBe(420)
        })

        // The reader scrolled in the large window: where they are now is the place.
        it('is let go once the reader has moved', async () => {
          const box = await enlargedNearTheEnd()
          box.scrollTop = 300
          await log().trigger('scroll')

          await turnWindow(ROW)
          // The 16th bubble stood at the edge: 15 bubbles of 40 px above it now.
          expect(box.scrollTop).toBe(600)
        })

        // A new message came and the thread went down to it: the bottom is the place again.
        it('is let go once the thread went down to a new message', async () => {
          const box = await enlargedNearTheEnd()
          await arrive(page(numbered(1, 31)))
          expect(box.scrollTop).toBe(420)

          await turnWindow(ROW)
          expect(box.scrollTop).toBe(420)
          sizesChanged()
          expect(box.scrollTop).toBe(1040)
        })
      })

      /**
       * ⛔ The hit the search stands on (E-057) stays in the box. The search puts it in the middle,
       * the place kept is the top edge, and in the narrower window what lies between the two is
       * longer: the marked message stood below the fold, the bar still counting it as the one
       * shown. (jsdom knows no height of an item: "the middle" is its top edge at half the box.)
       */
      describe('the hit the search stands on', () => {
        const searchedThread = async () => {
          mountThread(LENA, { props: { member: LENA, alias: 'Lena', search: '' } })
          await arrive({
            hasMore: false,
            mutedByMe: false,
            messages: numbered(1, 30).map((n) => ({
              ...message(n),
              body: n === 21 ? 'Die Bank am Waldrand' : 'Hallo',
            })),
          })
          return log().element
        }
        const search = async () => {
          await wrapper.setProps({ search: 'bank' })
          for (let round = 0; round < 5; round += 1) await flushPromises()
          await log().trigger('scroll')
        }

        it('is shown again where the window made small put it below the fold', async () => {
          const box = await searchedThread()
          await turnWindow(20)
          sizesChanged()
          await search()
          // The 21st bubble begins at 400: its top edge at half the box.
          expect(box.scrollTop).toBe(300)

          await turnWindow(ROW)
          // The 16th stood at the top edge, and is there again at 600 -- with the hit at 800,
          // just under the box. Shown as the search shows it: 800 less half the box.
          expect(box.scrollTop).toBe(700)
        })

        it('leaves the place alone where the hit still stands in the box', async () => {
          const box = await searchedThread()
          await search()
          // The 21st begins at 800: the box at 700, half-way into the 18th.
          expect(box.scrollTop).toBe(700)

          await turnWindow(20)
          // Half-way into the 18th is 350, and the hit stands 50 px under the edge. Shown anew
          // it would have been put at half the box: 300.
          expect(box.scrollTop).toBe(350)
        })

        // The reader went elsewhere in the thread: that is their place, and the hit is not fetched.
        it('leaves a reader who scrolled away from the hit where they are', async () => {
          const box = await searchedThread()
          await search()
          box.scrollTop = 100
          await log().trigger('scroll')

          await turnWindow(20)
          // Half-way into the 3rd bubble is 50; the hit, at 400, is as far out of the box as before.
          expect(box.scrollTop).toBe(50)
        })
      })

      /**
       * The bar's field is as high as its text needs -- at the width it has. Written when the
       * text changes only, the height stayed the other window's: two lines shown of five, the
       * caret out of sight. A browser's measures for it: the field has a box, and its words are
       * 88 px high.
       */
      it("has the bar's field take its height for the width it has now", async () => {
        mountThread()
        await arrive(page(numbered(1, 3)))
        const words = field().element
        Object.defineProperty(words, 'scrollHeight', { configurable: true, value: 88 })
        vi.spyOn(words, 'getClientRects').mockReturnValue([{}])
        expect(words.style.height).toBe('')

        await turnWindow(20)
        expect(words.style.height).toBe('88px')
      })

      // No thread on screen (still loading, or empty): nothing to keep, and nothing breaks.
      it('does nothing where there is no thread on screen', async () => {
        mountThread()
        await turnWindow(20)
        expect(log().exists()).toBe(false)
        await arrive(page([]))
        await turnWindow(ROW)
        expect(wrapper.find('[data-test="chat-thread-empty"]').exists()).toBe(true)
      })
    })

    it('watches the box and what it holds, and stops watching when the thread goes', async () => {
      mountThread()
      await arrive(page([1, 2]))

      expect(watchers.size).toBe(1)
      const [watcher] = watchers
      expect(watcher.watched).toEqual([log().element, wrapper.find('.chat-thread-content').element])
      wrapper.unmount()
      wrapper = null
      expect(watchers.size).toBe(0)
    })
  })

  describe('the read pointer', () => {
    // E-017: the marker is the row number, the highest one the first page brought.
    it('moves it once, to the highest id on screen', async () => {
      mountThread()
      await arrive(page([4, 5, 9]))

      expect(markRead).toHaveBeenCalledTimes(1)
      expect(markRead).toHaveBeenCalledWith(markChatConversationRead, {
        ref: { gradidoID: 'lena-id', communityUuid: 'home-uuid' },
        upToMessageId: 9,
      })
    })

    it('leaves it alone where there is nothing to have read', async () => {
      mountThread()
      await arrive(page([]))
      expect(markRead).not.toHaveBeenCalled()
    })

    // An older page lies below the pointer anyway; moving it again would be a second call
    // for nothing.
    it('does not move it again for an older page', async () => {
      mountThread()
      await arrive(page([11, 12], { hasMore: true }))
      server.olderPages.push(page([9, 10]))
      await older().trigger('click')
      await flushPromises()

      expect(bubbleTexts()).toEqual(['message 9', 'message 10', 'message 11', 'message 12'])
      expect(markRead).toHaveBeenCalledTimes(1)
      expect(markRead.mock.calls[0][1].upToMessageId).toBe(12)
    })

    // A marking that fails leaves the messages unread until the next opening -- nothing the
    // member waits on, and nothing that may escape as an unhandled rejection.
    it('lets a failed marking go without a word', async () => {
      markRead.mockRejectedValueOnce(new Error('nope'))
      mountThread()
      await arrive(page([1, 2]))

      expect(markRead).toHaveBeenCalledTimes(1)
      expect(log().exists()).toBe(true)
      // …and asks the beat nothing: the mark in the menu has nothing new to say.
      expect(beat.pollNow).not.toHaveBeenCalled()
    })

    // The mark in the menu is right within a second, not only with the next beat.
    it('asks the beat at once once the server has the pointer', async () => {
      mountThread()
      await arrive(page([4, 5, 9]))

      expect(beat.pollNow).toHaveBeenCalledTimes(1)
      expect(markRead.mock.invocationCallOrder[0]).toBeLessThan(
        beat.pollNow.mock.invocationCallOrder[0],
      )
    })

    /**
     * E-017: the pointer is the highest id SHOWN. A thread that opens in a tab in the background
     * (a link out of a mail, opened behind the mail) shows nothing to anybody yet -- the pointer
     * waits until the page is in sight, and then it is no doing of the member's: quiet.
     */
    it('waits for the page to come into sight before it moves the pointer', async () => {
      pageHidden(true)
      mountThread()
      await arrive(page([4, 5, 9]))
      expect(markRead).not.toHaveBeenCalled()

      pageHidden(false)
      await flushPromises()

      expect(markRead).toHaveBeenCalledTimes(1)
      expect(markRead).toHaveBeenCalledWith(
        markChatConversationRead,
        { ref: { gradidoID: 'lena-id', communityUuid: 'home-uuid' }, upToMessageId: 9 },
        { context: { renewSession: false } },
      )
      // Once: coming back into sight a second time finds nothing waiting.
      pageHidden(true)
      pageHidden(false)
      await flushPromises()
      expect(markRead).toHaveBeenCalledTimes(1)
    })
  })

  /**
   * The ticks behind one's own messages (Chat E-093): how far the other member has read comes with
   * the first page and is raised by the beat; the thread says per message which tick it carries.
   */
  describe('the two ticks', () => {
    const receipts = () =>
      Object.fromEntries(
        wrapper
          .findAllComponents({ name: 'ChatBubble' })
          .map((bubble) => [
            bubble.props('message').key ?? bubble.props('message').id,
            bubble.props('receipt'),
          ]),
      )
    const withRead = (ids, partnerReadUpTo) => ({ ...page(ids), partnerReadUpTo })

    it("ticks one's own messages up to how far the other one read as read, above it as delivered, and theirs not", async () => {
      mountThread()
      await arrive(withRead([1, 2, 3, 4, 5, 6], 4))

      expect(receipts()).toEqual({
        1: null,
        2: 'read',
        3: null,
        4: 'read',
        5: null,
        6: 'delivered',
      })
    })

    it('ticks no transfer: it has no message id', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(70, { at: '2026-09-22T10:03:30.000Z', sent: true })]),
      )
      mountThread()
      await arrive(withRead([2, 4], 100))

      expect(receipts()).toEqual({ 2: 'read', 'transfer-70': null, 4: 'read' })
    })

    it('ticks nothing and watches nobody where the page says the server cannot know', async () => {
      mountThread()
      await arrive(withRead([1, 2], null))

      expect(receipts()).toEqual({ 1: null, 2: null })
      expect(beat.readWatchers.size).toBe(0)
    })

    it('watches the member of the thread and takes what the beat says', async () => {
      mountThread()
      await arrive(withRead([2, 4, 6], 2))
      expect([...beat.readWatchers].map((watcher) => watcher.ref)).toEqual([
        { gradidoID: LENA.gradidoID, communityUuid: LENA.communityUuid },
      ])

      await beatReads(4)
      expect(receipts()).toEqual({ 2: 'read', 4: 'read', 6: 'delivered' })

      // And an answer that says nothing for the member changes nothing.
      await beatReads(6)
      await beatReads(null)
      expect(receipts()).toEqual({ 2: 'read', 4: 'read', 6: 'read' })
    })

    it('stops watching when the thread goes', async () => {
      mountThread()
      await arrive(withRead([2], 0))
      expect(beat.readWatchers.size).toBe(1)

      wrapper.unmount()
      wrapper = null

      expect(beat.readWatchers.size).toBe(0)
    })

    it('ticks the first message of an empty thread as delivered the moment it is there', async () => {
      serverSends.mockResolvedValue(ownCopy(12, 'Hallo Lena'))
      mountThread()
      await arrive(withRead([], 0))

      await write('Hallo Lena')

      expect(receipts()).toEqual({ 12: 'delivered' })
    })

    // ⛔ Every writer of the page keeps its field: a page the cache holds without a field its
    // document asks reads as incomplete, and the thread would stand empty.
    describe('the page in the cache keeps how far the other one read', () => {
      const held = () => server.result.value.chatMessagesWithMember.partnerReadUpTo

      beforeEach(async () => {
        mountThread()
        await arrive({ ...withRead([9, 10], 10), hasMore: true })
        expect(held()).toBe(10)
      })

      it('with an arrival', async () => {
        await beatBrings(message(11))
        expect(server.result.value.chatMessagesWithMember.messages).toHaveLength(3)
        expect(held()).toBe(10)
      })

      it('with an older page', async () => {
        server.olderPages.push(page([7, 8]))
        await older().trigger('click')
        await flushPromises()
        expect(server.result.value.chatMessagesWithMember.messages).toHaveLength(4)
        expect(held()).toBe(10)
      })

      it('with a changed text', async () => {
        await beatChanges({ ...message(10), body: 'changed', editedAt: '2026-09-22T11:00:00.000Z' })
        expect(server.result.value.chatMessagesWithMember.messages[1].body).toBe('changed')
        expect(held()).toBe(10)
      })

      it('with a reaction', async () => {
        await beatReacts({
          ...message(9),
          reactions: [{ emoji: '👍', count: 1, mine: false }],
          reactedAt: '2026-09-22T11:00:00.000Z',
        })
        expect(server.result.value.chatMessagesWithMember.messages[0].reactions).toHaveLength(1)
        expect(held()).toBe(10)
      })

      it("with one's own copy", async () => {
        serverSends.mockResolvedValue(ownCopy(12, 'Bis gleich'))
        await write('Bis gleich')
        expect(server.result.value.chatMessagesWithMember.messages).toHaveLength(3)
        expect(held()).toBe(10)
      })
    })
  })

  /**
   * P4: the other side's messages arrive at the bottom by themselves -- the chat's beat hands
   * over everything new, for all conversations at once, and the thread takes its own.
   */
  describe('messages that arrive by themselves', () => {
    const status = () => wrapper.find('[data-test="chat-thread-sent"]')

    it('hangs a message of its conversation under the thread and goes down to it', async () => {
      mountThread()
      await arrive(page([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))

      await beatBrings(message(11))

      expect(bubbleTexts().at(-1)).toBe('message 11')
      expect(bubbleTexts()).toHaveLength(11)
      const box = log().element
      expect(box.scrollTop).toBe(box.scrollHeight - box.clientHeight)
      // Into the page on screen, without asking the server again.
      expect(server.result.value.chatMessagesWithMember.messages.at(-1).id).toBe(11)
      expect(server.fetchMore).not.toHaveBeenCalled()
      expect(server.refetch).not.toHaveBeenCalled()
    })

    it('does not pull the reader down who scrolled up', async () => {
      mountThread()
      await arrive(page([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))
      const box = log().element
      box.scrollTop = 40
      await log().trigger('scroll')

      await beatBrings(message(11))

      expect(bubbleTexts().at(-1)).toBe('message 11')
      expect(box.scrollTop).toBe(40)
    })

    it('leaves the messages of other conversations alone', async () => {
      mountThread()
      await arrive(page([1, 2, 3]))
      markRead.mockClear()

      await beatBrings({ ...message(11), conversationId: 4 })

      expect(bubbleTexts()).toEqual(['message 1', 'message 2', 'message 3'])
      expect(markRead).not.toHaveBeenCalled()
      expect(status().text()).toBe('')
    })

    // The beat brings one's own copy once more after sending, and the known limit of the
    // marker can bring any message twice.
    it('does not hang in a message it holds already', async () => {
      serverSends.mockResolvedValue(ownCopy(12, 'Bis gleich'))
      mountThread()
      await arrive(page([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]))
      await write('Bis gleich')
      expect(bubbleTexts()).toHaveLength(12)

      await beatBrings(message(11), ownCopy(12, 'Bis gleich'))

      expect(bubbleTexts()).toHaveLength(12)
      expect(server.result.value.chatMessagesWithMember.messages.map((m) => m.id)).toEqual([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
      ])
    })

    // E-018: the order in which they came to this server is the order of their ids -- a message
    // stored while one's own was on its way stands before it, not after.
    it('puts every message in the order of its id', async () => {
      serverSends.mockResolvedValue(ownCopy(20, 'Meine'))
      mountThread()
      await arrive(page([1, 3, 5]))
      await write('Meine')

      await beatBrings(message(19))

      expect(bubbleTexts().slice(-2)).toEqual(['message 19', 'Meine'])
    })

    /**
     * ⛔ Not below the oldest message on screen while there are older pages: hung in, it would
     * stand in front of a gap that "load older" could never fill -- it asks for what lies below
     * the smallest id. It is there when the older pages are loaded.
     */
    it('leaves what belongs to an older page to that page', async () => {
      mountThread()
      await arrive(page([11, 13], { hasMore: true }))

      await beatBrings(message(5), message(15))

      expect(bubbleTexts()).toEqual(['message 11', 'message 13', 'message 15'])
    })

    /**
     * E-017: the pointer is the highest id shown. The window is open (the thread exists only
     * while it is) and the page in sight: the pointer moves to the newest arrival, quietly --
     * the member did nothing -- and the beat is asked at once, so the mark in the menu is right.
     */
    it('moves the read pointer to the newest arrival, quietly, and asks the beat at once', async () => {
      mountThread()
      await arrive(page([1, 3]))
      markRead.mockClear()
      beat.pollNow.mockClear()

      await beatBrings(message(5), message(7))

      expect(markRead).toHaveBeenCalledTimes(1)
      expect(markRead).toHaveBeenCalledWith(
        markChatConversationRead,
        { ref: { gradidoID: 'lena-id', communityUuid: 'home-uuid' }, upToMessageId: 7 },
        { context: { renewSession: false } },
      )
      expect(beat.pollNow).toHaveBeenCalledTimes(1)
    })

    it('does not move the pointer while the page is out of sight, and does once it is back', async () => {
      mountThread()
      await arrive(page([1, 3]))
      markRead.mockClear()
      pageHidden(true)

      await beatBrings(message(5))

      // Shown in the thread -- but to nobody yet.
      expect(bubbleTexts().at(-1)).toBe('message 5')
      expect(markRead).not.toHaveBeenCalled()

      pageHidden(false)
      await flushPromises()
      expect(markRead).toHaveBeenCalledTimes(1)
      expect(markRead.mock.calls[0][1].upToMessageId).toBe(5)
    })

    it("says nothing and moves nothing for one's own copies that arrive", async () => {
      mountThread()
      await arrive(page([1, 3]))
      markRead.mockClear()

      await beatBrings(message(4, { mine: true }))

      expect(bubbleTexts().at(-1)).toBe('message 4')
      expect(markRead).not.toHaveBeenCalled()
      expect(status().text()).toBe('')
    })

    /**
     * One's own message written on another device comes by the beat, and says what became of
     * its mail as the page does (E-034) -- the beat's document asks for `mailState` too.
     */
    it("shows what became of the mail on one's own copy that arrives", async () => {
      mountThread()
      await arrive(page([1, 3]))

      await beatBrings({ ...message(4, { mine: true }), notify: 'EMAIL', mailState: 'MUTED' })

      const last = wrapper.findAll('[data-test="chat-bubble"]').at(-1)
      expect(last.find('[data-test="chat-bubble-not-mailed"]').text()).toBe(
        'chatThread.notMailedMuted {"name":"Lena"}',
      )
      expect(last.find('[data-test="chat-bubble-mailed"]').exists()).toBe(false)
    })

    /**
     * ⛔ The status line, not a live log: whoever cannot see the bubble hears "new message from
     * Lena", once, and a press on "load older" still reads nothing aloud (LOG-031).
     */
    it('says "new message from" in the status line, and the region stays a quiet one', async () => {
      mountThread()
      await arrive(page([1, 3]))

      await beatBrings(message(5))

      expect(status().attributes('role')).toBe('status')
      expect(status().text()).toBe('chatThread.arrived {"name":"Lena"}')
      expect(log().attributes('role')).toBe('region')
      expect(log().attributes('aria-live')).toBeUndefined()
    })

    it('says it again for the next message from the same person', async () => {
      mountThread()
      await arrive(page([1, 3]))
      await beatBrings(message(5))
      const seen = []
      const watcher = new MutationObserver(() => seen.push(status().text()))
      watcher.observe(status().element, { childList: true, characterData: true, subtree: true })

      await beatBrings(message(7))
      watcher.disconnect()

      // Emptied first, then said: the same words twice would change nothing in the page.
      expect(seen).toContain('')
      expect(status().text()).toBe('chatThread.arrived {"name":"Lena"}')
    })

    // The first message makes the conversation: the sentence gives way to the box, and the
    // window hears of it (the bell appears).
    it("turns an empty thread into a thread with the other side's first message", async () => {
      mountThread()
      await arrive(page([]))

      await beatBrings(message(1))

      expect(bubbleTexts()).toEqual(['message 1'])
      expect(bar().props('first')).toBe(false)
      expect(wrapper.emitted('chatConversation').at(-1)).toEqual([
        { exists: true, mutedByMe: false, countsInMenu: true },
      ])
    })

    /**
     * In an empty thread there is no conversation id to go by: the first message is known by
     * the pair of its writer, written as the window keys the thread -- a member off a booking
     * row names no community, and the sender does.
     */
    it('knows that first message by the pair the window keys the thread with', async () => {
      const member = { gradidoID: 'lena-id' }
      mountThread(member, { props: { member, alias: 'Lena', memberKey: 'home-uuid/lena-id' } })
      await arrive(page([]))

      await beatBrings({
        ...message(1),
        sender: { communityUuid: 'HOME-UUID', gradidoID: 'Lena-ID' },
      })

      expect(bubbleTexts()).toEqual(['message 1'])
    })

    it('takes no first message from somebody else', async () => {
      mountThread()
      await arrive(page([]))

      await beatBrings({
        ...message(1),
        sender: { communityUuid: 'home-uuid', gradidoID: 'tom-id' },
      })

      expect(bubbleTexts()).toEqual([])
      expect(wrapper.find('[data-test="chat-thread-empty"]').exists()).toBe(true)
    })

    /**
     * ⛔ Falle 1 of the groups (P5): the same writer, but in a group. Its conversation is the
     * group's, and an empty thread that took it for theirs would show the group's messages as the
     * conversation of two.
     */
    it('takes no first message the same person wrote in a group', async () => {
      mountThread()
      await arrive(page([]))

      await beatBrings({ ...message(1), conversationId: 41, groupUuid: 'group-uuid' })

      expect(bubbleTexts()).toEqual([])
      expect(wrapper.find('[data-test="chat-thread-empty"]').exists()).toBe(true)
    })

    // Gegenprobe, in one answer: the group's message first, their own to the member behind it.
    it('takes their first message to the member past one they wrote in a group', async () => {
      mountThread()
      await arrive(page([]))

      await beatBrings(
        { ...message(1), conversationId: 41, groupUuid: 'group-uuid' },
        message(3, { mine: false }),
      )

      expect(bubbleTexts()).toEqual(['message 3'])
    })

    it('keeps what arrives before the first page, and hangs it in once the page is there', async () => {
      mountThread()
      await beatBrings(message(11))

      await arrive(page([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))

      expect(bubbleTexts().at(-1)).toBe('message 11')
      expect(bubbleTexts()).toHaveLength(11)
    })

    /**
     * ⛔ Not while an older page is on its way: its landing puts the reader's place back, and a
     * message hung in between would take that place for its own -- the reader would be thrown
     * by the height of the older page. It waits, and comes after.
     */
    it('waits for an older page on its way, and the reader keeps their place', async () => {
      mountThread()
      await arrive(page([6, 7, 8, 9, 10, 11, 12, 13, 14, 15], { hasMore: true }))
      const box = log().element
      box.scrollTop = 0
      server.olderPages.push(page([1, 2, 3, 4, 5], { hasMore: true }))
      let letGo
      server.gate = new Promise((resolve) => {
        letGo = resolve
      })

      await older().trigger('click')
      await beatBrings(message(17))
      expect(bubbleTexts()).toHaveLength(10)

      server.gate = null
      letGo()
      await flushPromises()

      // As in 'keeps the reader where they were': 200 px down, where message 6 starts.
      expect(box.scrollTop).toBe(200)
      expect(bubbleTexts()).toHaveLength(16)
      expect(bubbleTexts().at(-1)).toBe('message 17')
    })

    it('takes nothing where the thread could not be loaded', async () => {
      mountThread()
      server.error.value = new Error('Network error')
      server.loading.value = false
      await flushPromises()

      await beatBrings(message(11))

      expect(wrapper.find('[data-test="chat-thread-error"]').exists()).toBe(true)
      expect(markRead).not.toHaveBeenCalled()
    })

    it('stops listening when it goes', async () => {
      mountThread()
      expect(beat.listeners.size).toBe(1)

      wrapper.unmount()
      wrapper = null

      expect(beat.listeners.size).toBe(0)
    })
  })

  describe('older messages', () => {
    it('offers them only while there are more', async () => {
      mountThread()
      await arrive(page([1, 2]))
      expect(older().exists()).toBe(false)
      wrapper.unmount()

      mountThread()
      await arrive(page([3, 4], { hasMore: true }))
      expect(older().text()).toBe('chatThread.loadOlder')
      expect(older().attributes('type')).toBe('button')
    })

    it('asks for the page before the smallest id on screen and puts it in front', async () => {
      mountThread()
      await arrive(page([11, 12, 13], { hasMore: true }))
      server.olderPages.push(page([8, 9, 10], { hasMore: true }))
      await older().trigger('click')
      await flushPromises()

      expect(server.fetchMore).toHaveBeenCalledTimes(1)
      expect(server.fetchMore.mock.calls[0][0].variables).toEqual({ before: 11 })
      expect(bubbleTexts()).toEqual([
        'message 8',
        'message 9',
        'message 10',
        'message 11',
        'message 12',
        'message 13',
      ])
      // The next press asks before the NEW smallest id.
      server.olderPages.push(page([7]))
      await older().trigger('click')
      await flushPromises()
      expect(server.fetchMore.mock.calls[1][0].variables).toEqual({ before: 8 })
      // …and the last page says there is no more, so the offer goes.
      expect(older().exists()).toBe(false)
    })

    /**
     * ⛔ The reader's place stays where it was: what was at the top of the box before is at
     * the top after, with the older messages above it. Without the correction the box would
     * stay at 0 -- showing the oldest of the new page, not what the reader was looking at.
     */
    it('keeps the reader where they were when older messages come in', async () => {
      mountThread()
      await arrive(page([6, 7, 8, 9, 10, 11, 12, 13, 14, 15], { hasMore: true }))
      const box = log().element
      box.scrollTop = 0 // scrolled all the way up, to the button
      server.olderPages.push(page([1, 2, 3, 4, 5], { hasMore: true }))

      await older().trigger('click')
      await flushPromises()

      // 15 bubbles now, 600 px; the first of the old page (message 6) starts at 200.
      expect(box.scrollHeight).toBe(600)
      expect(box.scrollTop).toBe(200)
    })

    /**
     * ⚠️ A failed page leaves the thread standing -- while vue-apollo's `loading` stays true,
     * as it does after a failed `fetchMore`. The offer stays, to be pressed again.
     */
    it('keeps the thread and says so when an older page cannot be loaded', async () => {
      mountThread()
      await arrive(page([5, 6], { hasMore: true }))
      server.olderPages.push(new Error('Network error'))

      await older().trigger('click')
      await flushPromises()

      expect(server.loading.value).toBe(true)
      expect(bubbleTexts()).toEqual(['message 5', 'message 6'])
      const failed = wrapper.find('[data-test="chat-thread-older-failed"]')
      expect(failed.text()).toBe('chatThread.notReachable')
      // Said aloud on its own: the region around it announces nothing.
      expect(failed.attributes('role')).toBe('alert')
      expect(older().attributes('aria-disabled')).toBe('false')
    })

    // A second press while a page is on its way asks nothing more.
    it('turns a second press away while a page is on its way', async () => {
      mountThread()
      await arrive(page([5, 6], { hasMore: true }))
      server.olderPages.push(page([3, 4], { hasMore: true }))
      let letGo
      server.gate = new Promise((resolve) => {
        letGo = resolve
      })

      await older().trigger('click')
      expect(older().attributes('aria-disabled')).toBe('true')
      await older().trigger('click')
      letGo()
      await flushPromises()

      expect(server.fetchMore).toHaveBeenCalledTimes(1)
      expect(older().attributes('aria-disabled')).toBe('false')
    })

    // The button goes once the first message is in. A keyboard that pressed it would be
    // nowhere; the focus goes to the thread instead.
    it('hands the focus to the thread when the last older page is in', async () => {
      mountThread(LENA, { attachTo: document.body })
      await arrive(page([5, 6], { hasMore: true }))
      server.olderPages.push(page([3, 4]))
      older().element.focus()
      expect(document.activeElement).toBe(older().element)

      await older().trigger('click')
      await flushPromises()

      expect(older().exists()).toBe(false)
      expect(document.activeElement).toBe(log().element)
    })
  })

  /**
   * P7: a picture of the thread, large -- over the contact window, as a dialog of its own. Who sent
   * it as the thread names them ("Du" for one's own), the dialog's name with one's own name, when
   * it arrived, its caption, and the button that opened it.
   */
  describe('a picture, large', () => {
    const withPicture = (n, { mine = false, body = `message ${n}` } = {}) => ({
      ...message(n, { mine }),
      body,
      images: [{ imageUuid: `image-${n}`, width: 800, height: 600 }],
    })

    afterEach(() => {
      closeChatImageView()
      forgetAllChatImages()
    })

    it('has the large view, and opens it with the picture tapped', async () => {
      mountThread()
      await arrive({
        hasMore: false,
        mutedByMe: false,
        messages: [withPicture(1, { body: 'Der Stand' })],
      })
      expect(wrapper.findComponent(ChatImageView).exists()).toBe(true)

      const tapped = wrapper.find('[data-test="chat-bubble-image"]')
      await tapped.trigger('click')

      expect(chatImageViewState.value).toEqual({
        imageUuid: 'image-1',
        width: 800,
        height: 600,
        who: 'Lena',
        name: 'Lena',
        at: message(1).createdAt,
        caption: 'Der Stand',
        opener: tapped.element,
      })
    })

    // One's own: "Du" over it, one's own name in the dialog's name ("Bild von Bernd").
    it('names one’s own picture as one’s own', async () => {
      mountThread()
      await arrive({
        hasMore: false,
        mutedByMe: false,
        messages: [withPicture(2, { mine: true, body: '' })],
      })

      await wrapper.find('[data-test="chat-bubble-image"]').trigger('click')

      expect(chatImageViewState.value).toMatchObject({
        who: 'chatThread.you',
        name: 'Bernd',
        caption: '',
      })
    })
  })

  /**
   * The member's first message in a conversation the other one began (Bernd, 09.10.2026, E-066):
   * the bar's box "also by e-mail" begins ticked for it. The thread says when that is so --
   * between two, with the whole conversation in sight and no message of the member's own in it.
   */
  describe("the member's first message in a conversation the other one began", () => {
    const box = () => wrapper.find('[data-test="chat-compose-email"]')
    const TO_LENA = { gradidoID: 'lena-id', communityUuid: 'home-uuid' }

    it("ticks the box where the thread holds only the other one's messages", async () => {
      mountThread()
      await arrive(page([1, 3]))

      expect(bar().props('firstOwn')).toBe(true)
      expect(bar().props('first')).toBe(false)
      expect(box().element.checked).toBe(true)
    })

    it('sends that message with the wish for a mail, and the next one without', async () => {
      serverSends
        .mockResolvedValueOnce(
          ownCopy(4, 'Hallo zurück!', { notify: 'EMAIL', mailState: 'MAILED' }),
        )
        .mockResolvedValueOnce(ownCopy(6, 'Und noch etwas'))
      mountThread()
      await arrive(page([1, 3]))

      await write('Hallo zurück!')
      expect(serverSends).toHaveBeenLastCalledWith({
        ref: TO_LENA,
        body: 'Hallo zurück!',
        notify: 'EMAIL',
      })
      // The thread holds a message of the member's own now: the box is empty as it always was.
      expect(bar().props('firstOwn')).toBe(false)
      expect(box().element.checked).toBe(false)

      await write('Und noch etwas')
      expect(serverSends).toHaveBeenLastCalledWith({
        ref: TO_LENA,
        body: 'Und noch etwas',
        notify: 'NONE',
      })
    })

    it('sends it without a mail where the member unticks the box', async () => {
      serverSends.mockResolvedValue(ownCopy(4, 'Hallo zurück!'))
      mountThread()
      await arrive(page([1, 3]))

      await box().setValue(false)
      await write('Hallo zurück!')
      expect(serverSends).toHaveBeenLastCalledWith({
        ref: TO_LENA,
        body: 'Hallo zurück!',
        notify: 'NONE',
      })
    })

    it('leaves the box empty where the member has written before', async () => {
      mountThread()
      await arrive(page([1, 2, 3]))

      expect(bar().props('firstOwn')).toBe(false)
      expect(box().element.checked).toBe(false)
    })

    // With older pages not in sight nobody can say that none of them holds a message of the
    // member's own.
    it('leaves it empty where older pages are still unread', async () => {
      mountThread()
      await arrive(page([1, 3], { hasMore: true }))

      expect(bar().props('firstOwn')).toBe(false)
      expect(box().element.checked).toBe(false)
    })

    // Before the first message of two there is no box: that message goes by mail in any case.
    it('is not the first message of a conversation, which needs no box', async () => {
      mountThread()
      await arrive(page([]))

      expect(bar().props('first')).toBe(true)
      expect(bar().props('firstOwn')).toBe(false)
      expect(box().exists()).toBe(false)
    })

    // The other person's first message arrives in an open window that held none.
    it("ticks the box when the other one's first message arrives in the open window", async () => {
      mountThread()
      await arrive(page([]))
      expect(box().exists()).toBe(false)

      await beatBrings(message(1))

      expect(bar().props('firstOwn')).toBe(true)
      expect(box().element.checked).toBe(true)
    })

    // A message of the member's own, written on another device, comes by the beat.
    it("unticks it when a message of the member's own arrives from elsewhere", async () => {
      mountThread()
      await arrive(page([1, 3]))
      expect(box().element.checked).toBe(true)

      await beatBrings(message(4, { mine: true }))

      expect(bar().props('firstOwn')).toBe(false)
      expect(box().element.checked).toBe(false)
    })

    /**
     * A message of the member's own that came back "not delivered" is stored here and reached
     * nobody (E-019): the next one is still the first the other one gets. A hello from the map
     * that did not get across the border is such a message -- written once more in the
     * conversation, it would otherwise go without the mail the first one was to bring.
     */
    const withOwn = (ids, n, deliveryState) => {
      const answer = page(ids)
      answer.messages = answer.messages.map((each) =>
        each.id === n ? { ...each, mine: true, deliveryState } : each,
      )
      return answer
    }

    it("ticks the box where the member's only message was not delivered", async () => {
      mountThread()
      await arrive(withOwn([2], 2, 'FAILED'))

      expect(bar().props('first')).toBe(false)
      expect(bar().props('firstOwn')).toBe(true)
      expect(box().element.checked).toBe(true)
    })

    it('ticks it as well where the other one wrote and the answer was not delivered', async () => {
      mountThread()
      await arrive(withOwn([1, 2, 3], 2, 'FAILED'))

      expect(bar().props('firstOwn')).toBe(true)
      expect(box().element.checked).toBe(true)
    })

    it.each([['DELIVERED'], ['PENDING'], [null]])(
      "leaves it empty where a message of the member's own stands as %s",
      async (deliveryState) => {
        mountThread()
        await arrive(withOwn([1, 2, 3], 2, deliveryState))

        expect(bar().props('firstOwn')).toBe(false)
        expect(box().element.checked).toBe(false)
      },
    )

    it('leaves it empty where one of two messages of the member arrived', async () => {
      mountThread()
      const answer = withOwn([1, 2, 3, 4], 2, 'FAILED')
      await arrive(answer)

      // Message 4 is the member's too, and delivered.
      expect(bar().props('firstOwn')).toBe(false)
      expect(box().element.checked).toBe(false)
    })

    it('sends the next message with the wish for a mail after one that was not delivered', async () => {
      serverSends.mockResolvedValue(
        ownCopy(4, 'Hallo, noch einmal', { notify: 'EMAIL', mailState: 'MAILED' }),
      )
      mountThread()
      await arrive(withOwn([2], 2, 'FAILED'))

      await write('Hallo, noch einmal')

      expect(serverSends).toHaveBeenLastCalledWith({
        ref: TO_LENA,
        body: 'Hallo, noch einmal',
        notify: 'EMAIL',
      })
      expect(bar().props('firstOwn')).toBe(false)
      expect(box().element.checked).toBe(false)
    })

    // The box is about chat messages: a transfer the member sent is no message of theirs.
    it('does not count the transfers between the two', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(7, { at: '2026-09-22T10:02:30.000Z', sent: true })]),
      )
      mountThread()
      await arrive(page([1, 3]))

      expect(wrapper.findAll('[data-test="chat-bubble"]')).toHaveLength(3)
      expect(bar().props('firstOwn')).toBe(true)
      expect(box().element.checked).toBe(true)
    })

    it('stays out of it where the thread could not be loaded, and while it loads', async () => {
      mountThread()
      expect(bar().exists()).toBe(false)
      server.error.value = new Error('Network error')
      server.loading.value = false
      await flushPromises()
      expect(bar().exists()).toBe(false)
    })
  })

  /**
   * Three short answers over the field (Bernd, 09.10.2026, E-069): in a conversation the other
   * one began, for as long as the member has neither written nor sent anything in it. The thread
   * says when; the bar shows and sends them.
   */
  describe('the three short answers', () => {
    const row = () => wrapper.find('[data-test="chat-compose-hello-back"]')
    const answer = (which) => wrapper.find(`[data-test="chat-compose-hello-back-${which}"]`)
    const box = () => wrapper.find('[data-test="chat-compose-email"]')
    const TO_LENA = { gradidoID: 'lena-id', communityUuid: 'home-uuid' }
    const AT = '2026-09-22T10:02:30.000Z'
    /** An answer that is still on its way, until the test lets it come. */
    const onItsWay = () => {
      let come
      const promise = new Promise((resolve) => {
        come = resolve
      })
      return { promise, come }
    }

    it("stand where the thread holds only the other one's messages", async () => {
      mountThread()
      await arrive(page([1, 3]))

      expect(bar().props('helloBack')).toBe(true)
      expect(row().exists()).toBe(true)
      expect(row().findAll('button')).toHaveLength(3)
    })

    it('send their words with one tap, by mail as the ticked box asks, and are gone', async () => {
      serverSends.mockResolvedValue(
        ownCopy(4, 'chatHello.backHello', { notify: 'EMAIL', mailState: 'MAILED' }),
      )
      mountThread()
      await arrive(page([1, 3]))
      expect(box().element.checked).toBe(true)

      await answer('hello').trigger('click')
      await flushPromises()

      expect(serverSends).toHaveBeenCalledTimes(1)
      expect(serverSends).toHaveBeenCalledWith({
        ref: TO_LENA,
        body: 'chatHello.backHello',
        notify: 'EMAIL',
      })
      // The member's own message stands in the thread now.
      expect(wrapper.findAll('[data-test="chat-bubble"]')).toHaveLength(3)
      expect(bar().props('helloBack')).toBe(false)
      expect(row().exists()).toBe(false)
      expect(box().element.checked).toBe(false)
    })

    it('leave what the member typed in the field', async () => {
      serverSends.mockResolvedValue(ownCopy(4, 'chatHello.backMore'))
      mountThread()
      await arrive(page([1, 3]))
      await field().setValue('Ich tippe gerade')

      await answer('more').trigger('click')
      await flushPromises()

      expect(serverSends).toHaveBeenCalledWith({
        ref: TO_LENA,
        body: 'chatHello.backMore',
        notify: 'EMAIL',
      })
      expect(field().element.value).toBe('Ich tippe gerade')
    })

    it('stay, and keep the box, where the answer did not go through', async () => {
      serverSends.mockRejectedValue(new Error('CHAT_MESSAGE_NOT_SENT: NOT_STORED'))
      mountThread()
      await arrive(page([1, 3]))

      await answer('call').trigger('click')
      await flushPromises()

      expect(row().exists()).toBe(true)
      expect(box().element.checked).toBe(true)
      expect(wrapper.find('[data-test="chat-compose-failed"]').exists()).toBe(true)
    })

    it('send one message for two quick taps', async () => {
      const going = onItsWay()
      serverSends.mockReturnValue(going.promise)
      mountThread()
      await arrive(page([1, 3]))

      await answer('hello').trigger('click')
      await answer('more').trigger('click')
      expect(serverSends).toHaveBeenCalledTimes(1)

      going.come(ownCopy(4, 'chatHello.backHello'))
      await flushPromises()
      expect(serverSends).toHaveBeenCalledTimes(1)
    })

    it('do not stand where the member has written before', async () => {
      mountThread()
      await arrive(page([1, 2, 3]))

      expect(bar().props('helloBack')).toBe(false)
      expect(row().exists()).toBe(false)
    })

    it('do not stand where older pages are still unread', async () => {
      mountThread()
      await arrive(page([1, 3], { hasMore: true }))

      expect(bar().props('helloBack')).toBe(false)
    })

    it('do not stand before the first message of a conversation', async () => {
      mountThread()
      await arrive(page([]))

      expect(bar().props('first')).toBe(true)
      expect(bar().props('helloBack')).toBe(false)
      expect(row().exists()).toBe(false)
    })

    // "Sent" is a transfer: who sent Gradido to the other one has been in touch already.
    it('do not stand where the member sent the other one a transfer', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(7, { at: AT, sent: true })]),
      )
      mountThread()
      await arrive(page([1, 3]))

      // The box is about chat messages and stays ticked (E-066); the answers are not offered.
      expect(bar().props('firstOwn')).toBe(true)
      expect(bar().props('helloBack')).toBe(false)
      expect(row().exists()).toBe(false)
    })

    it('stand where only the other one sent a transfer', async () => {
      bookingsAsked.mockImplementation(async () => bookingsPage([booking(7, { at: AT })]))
      mountThread()
      await arrive(page([1, 3]))

      expect(bar().props('helloBack')).toBe(true)
    })

    // With older transfers not read nobody can say that none of them is the member's own.
    it('do not stand where older transfers are still unread', async () => {
      bookingsAsked.mockImplementation(async () => bookingsPage([booking(7, { at: AT })], 80))
      mountThread()
      await arrive(page([1, 3]))

      expect(bar().props('helloBack')).toBe(false)
    })

    // The transfers come by their own question: until it has answered, the answers wait --
    // they would stand for a moment over a transfer of the member's own on its way in.
    it('wait for the transfers to answer', async () => {
      const transfersComing = onItsWay()
      bookingsAsked.mockImplementation(() => transfersComing.promise)
      mountThread()
      await arrive(page([1, 3]))

      expect(bar().props('firstOwn')).toBe(true)
      expect(bar().props('helloBack')).toBe(false)

      transfersComing.come(bookingsPage([]))
      await flushPromises()
      expect(bar().props('helloBack')).toBe(true)
    })

    it('stand as well where the transfers could not be read: the thread says nothing of them', async () => {
      bookingsAsked.mockImplementation(async () => {
        throw new Error('Network error')
      })
      mountThread()
      await arrive(page([1, 3]))

      expect(bar().props('helloBack')).toBe(true)
    })

    it("come when the other one's first message arrives in the open window", async () => {
      mountThread()
      await arrive(page([]))
      expect(row().exists()).toBe(false)

      await beatBrings(message(1))

      expect(bar().props('helloBack')).toBe(true)
      expect(row().exists()).toBe(true)
    })

    it("go when a message of the member's own arrives from elsewhere", async () => {
      mountThread()
      await arrive(page([1, 3]))
      expect(row().exists()).toBe(true)

      await beatBrings(message(4, { mine: true }))

      expect(row().exists()).toBe(false)
    })
  })

  describe('the compose bar', () => {
    // Under a thread and under a thread that has nothing yet -- and there it is the first
    // message, which goes by mail in any case (E-024).
    it('stands under a thread, and under an empty one as the first message', async () => {
      mountThread()
      await arrive(page([1, 2]))
      expect(bar().exists()).toBe(true)
      expect(bar().props('first')).toBe(false)
      expect(bar().props('name')).toBe('Lena')
      wrapper.unmount()

      mountThread()
      await arrive(page([]))
      expect(bar().exists()).toBe(true)
      expect(bar().props('first')).toBe(true)
    })

    // Where the thread could not be loaded there is nothing to answer, and nothing to know
    // about whether this would be the first message.
    it('does not stand where the thread could not be loaded', async () => {
      mountThread()
      server.error.value = new Error('Network error')
      server.loading.value = false
      await flushPromises()

      expect(bar().exists()).toBe(false)
    })
  })

  describe('writing', () => {
    // KF-004: the person by the pair, as the thread asks; the text and the wish as the bar
    // hands them over.
    it('sends by the pair, with the text and the wish', async () => {
      serverSends.mockResolvedValue(ownCopy(99, 'Hallo Lena'))
      mountThread()
      await arrive(page([1, 2]))

      await write('Hallo Lena', { tick: true })

      expect(serverSends).toHaveBeenCalledWith({
        ref: { gradidoID: 'lena-id', communityUuid: 'home-uuid' },
        body: 'Hallo Lena',
        notify: 'EMAIL',
      })
      // Only the map profile's hello says where it was written (useChatHello): not the thread.
      expect(serverSends.mock.calls[0][0]).not.toHaveProperty('origin')
    })

    /**
     * P7: the picture the bar hands over goes as `$image`, and a message without one carries no
     * `image` at all.
     */
    it('sends the picture the bar hands over, and no picture where there is none', async () => {
      const PICTURE = { data: 'SlBFRw==', width: 800, height: 600 }
      serverSends.mockResolvedValue(ownCopy(99, ''))
      mountThread()
      await arrive(page([1, 2]))

      bar().vm.$emit('send', { body: '', notify: 'NONE', image: PICTURE })
      await flushPromises()

      expect(serverSends).toHaveBeenCalledWith({
        ref: { gradidoID: 'lena-id', communityUuid: 'home-uuid' },
        body: '',
        notify: 'NONE',
        image: PICTURE,
      })

      serverSends.mockClear()
      serverSends.mockResolvedValue(ownCopy(100, 'Hallo'))
      bar().vm.$emit('send', { body: 'Hallo', notify: 'NONE', image: null })
      await flushPromises()
      expect(serverSends.mock.calls[0][0]).not.toHaveProperty('image')
    })

    /**
     * Two refusals of a message with a picture have words of their own in the bar: the picture
     * was not taken (P7a), or the text is too long to go with it to another community (P7b).
     * Every other failure is "not sent" as before -- and a message that goes through leaves no
     * reason behind.
     */
    it('tells the bar why a message with a picture was refused', async () => {
      const PICTURE = { data: 'SlBFRw==', width: 800, height: 600 }
      mountThread()
      await arrive(page([1, 2]))
      const refusedWith = async (failure) => {
        serverSends.mockRejectedValueOnce(failure)
        bar().vm.$emit('send', { body: 'Unser Stand', notify: 'NONE', image: PICTURE })
        await flushPromises()
        return [bar().props('failed'), bar().props('failedReason')]
      }

      expect(await refusedWith(new Error('CHAT_IMAGE_NOT_ACCEPTED: TOO_LARGE'))).toEqual([
        true,
        'IMAGE_NOT_ACCEPTED',
      ])
      expect(wrapper.find('[data-test="chat-compose-failed"]').text()).toBe(
        'chatThread.imageNotAccepted',
      )
      expect(
        await refusedWith(new Error('CHAT_MESSAGE_NOT_SENT: TOO_LARGE_ACROSS_BORDER')),
      ).toEqual([true, 'TOO_LARGE_ACROSS_BORDER'])
      expect(wrapper.find('[data-test="chat-compose-failed"]').text()).toBe(
        'chatThread.imageTooLargeAcrossBorder',
      )
      expect(await refusedWith(new Error('CHAT_MESSAGE_NOT_SENT: NOT_STORED'))).toEqual([true, ''])
      expect(wrapper.find('[data-test="chat-compose-failed"]').text()).toBe('chatThread.notSent')

      await refusedWith(new Error('CHAT_IMAGE_NOT_ACCEPTED: NOT_JPEG'))
      serverSends.mockResolvedValueOnce(ownCopy(99, 'Unser Stand'))
      bar().vm.$emit('send', { body: 'Unser Stand', notify: 'NONE', image: PICTURE })
      await flushPromises()
      expect([bar().props('failed'), bar().props('failedReason')]).toEqual([false, ''])
    })

    /**
     * One's own picture, just sent, from the JPEG made here (useChatImages): its bubble shows it
     * without asking the server for what went out a moment ago. (The client of this spec has no
     * `query` -- a question for it would fail, and the bubble would stay empty.)
     */
    it('shows one’s own picture from the JPEG just sent, without asking for it', async () => {
      URL.createObjectURL = vi.fn(() => 'blob:own-picture')
      URL.revokeObjectURL = vi.fn()
      try {
        serverSends.mockResolvedValue({
          ...ownCopy(99, ''),
          images: [{ imageUuid: 'own-image', width: 800, height: 600 }],
        })
        mountThread()
        await arrive(page([1, 2]))

        bar().vm.$emit('send', {
          body: '',
          notify: 'NONE',
          image: { data: btoa('JPEG'), width: 800, height: 600 },
        })
        await flushPromises()

        expect(chatImage('own-image')).toEqual({ state: 'ready', src: 'blob:own-picture' })
        const last = wrapper.findAll('[data-test="chat-bubble"]').at(-1)
        expect(last.find('[data-test="chat-bubble-image-picture"]').attributes('src')).toBe(
          'blob:own-picture',
        )
      } finally {
        forgetAllChatImages()
        delete URL.createObjectURL
        delete URL.revokeObjectURL
      }
    })

    // Gegenprobe: a copy that came back without a picture keeps nothing -- and a message sent
    // without one keeps nothing either.
    it('keeps no picture where the copy names none', async () => {
      URL.createObjectURL = vi.fn(() => 'blob:own-picture')
      try {
        serverSends.mockResolvedValue({ ...ownCopy(99, 'Hallo'), images: [] })
        mountThread()
        await arrive(page([1, 2]))

        bar().vm.$emit('send', {
          body: 'Hallo',
          notify: 'NONE',
          image: { data: btoa('JPEG'), width: 800, height: 600 },
        })
        await flushPromises()

        expect(URL.createObjectURL).not.toHaveBeenCalled()
      } finally {
        forgetAllChatImages()
        delete URL.createObjectURL
      }
    })

    it('sends a null community where the member carries none', async () => {
      serverSends.mockResolvedValue(ownCopy(99, 'Hallo'))
      mountThread({ gradidoID: 'lena-id' })
      await arrive(page([1, 2]))

      await write('Hallo')

      expect(serverSends.mock.calls[0][0].ref).toEqual({
        gradidoID: 'lena-id',
        communityUuid: null,
      })
    })

    /**
     * The answer is one's own copy, and it goes under the thread without asking the server
     * again: the page on screen gets it at the bottom -- the highest id, the order of arrival
     * (E-018) -- and the thread goes down to it.
     */
    it('hangs the own copy under the thread and goes down to it', async () => {
      serverSends.mockResolvedValue(ownCopy(99, 'Bis Samstag!'))
      mountThread()
      await arrive(page([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))
      const box = log().element
      box.scrollTop = 0
      await log().trigger('scroll') // the reader had scrolled up

      await write('Bis Samstag!')

      expect(bubbleTexts().at(-1)).toBe('Bis Samstag!')
      expect(bubbleTexts()).toHaveLength(11)
      expect(server.result.value.chatMessagesWithMember.messages.at(-1).id).toBe(99)
      expect(box.scrollTop).toBe(box.scrollHeight - box.clientHeight)
      // Nothing asked a second time.
      expect(server.fetchMore).not.toHaveBeenCalled()
      expect(server.refetch).not.toHaveBeenCalled()
    })

    // The first message makes the conversation: the sentence gives way to the box.
    it('turns an empty thread into a thread with the first message', async () => {
      serverSends.mockResolvedValue(ownCopy(99, 'Hallo Lena', { notify: 'EMAIL' }))
      mountThread()
      await arrive(page([]))

      await write('Hallo Lena')

      expect(log().exists()).toBe(true)
      expect(bubbleTexts()).toEqual(['Hallo Lena'])
      expect(bar().props('first')).toBe(false)
      expect(wrapper.find('[data-test="chat-compose-email"]').exists()).toBe(true)
    })

    /**
     * ⛔ A delivery that failed across the border is no error (E-019): the copy comes back
     * FAILED and is a bubble with its word; the bar lets go of its text as for any message
     * that went out.
     */
    it('shows a copy that came back not delivered as a bubble with its word', async () => {
      serverSends.mockResolvedValue(ownCopy(99, 'Kommt sie an?', { deliveryState: 'FAILED' }))
      mountThread()
      await arrive(page([1, 2]))

      await write('Kommt sie an?')

      const last = wrapper.findAll('[data-test="chat-bubble"]').at(-1)
      expect(last.find('[data-test="chat-bubble-state"]').text()).toBe('chatThread.failed')
      expect(wrapper.find('[data-test="chat-compose-failed"]').exists()).toBe(false)
      expect(field().element.value).toBe('')
    })

    // Only an error from the server is an error: the text stays, a line says so, and the
    // thread gets nothing.
    it('keeps the text and adds nothing where the server says no', async () => {
      serverSends.mockRejectedValue(new Error('CHAT_MESSAGE_NOT_SENT: NOT_STORED'))
      mountThread()
      await arrive(page([1, 2]))

      await write('Geht nicht durch')

      expect(bubbleTexts()).toEqual(['message 1', 'message 2'])
      expect(field().element.value).toBe('Geht nicht durch')
      expect(wrapper.find('[data-test="chat-compose-failed"]').attributes('role')).toBe('alert')
      expect(wrapper.find('[data-test="chat-thread-sent"]').text()).toBe('')
    })

    // A second message waits for the first: the bar hears it is on its way.
    it('tells the bar while a message is on its way', async () => {
      let letGo
      serverSends.mockImplementation(
        () =>
          new Promise((resolve) => {
            letGo = () => resolve(ownCopy(99, 'Eins'))
          }),
      )
      mountThread()
      await arrive(page([1, 2]))

      await field().setValue('Eins')
      await wrapper.find('[data-test="chat-compose-send"]').trigger('click')
      expect(bar().props('sending')).toBe(true)
      letGo()
      await flushPromises()

      expect(bar().props('sending')).toBe(false)
      expect(serverSends).toHaveBeenCalledTimes(1)
    })

    /**
     * ⛔ The thread's own guard, not only the bar's: the bar asks nothing while a message is on
     * its way (`canSend`), and that hides this line from every press. Asked twice all the same --
     * as the bar's event -- the thread sends once.
     */
    it('sends one message at a time, however often it is asked', async () => {
      let letGo
      serverSends.mockImplementation(
        () =>
          new Promise((resolve) => {
            letGo = () => resolve(ownCopy(99, 'Eins'))
          }),
      )
      mountThread()
      await arrive(page([1, 2]))

      bar().vm.$emit('send', { body: 'Eins', notify: 'NONE' })
      bar().vm.$emit('send', { body: 'Zwei', notify: 'NONE' })
      await flushPromises()
      letGo()
      await flushPromises()

      expect(serverSends).toHaveBeenCalledTimes(1)
      expect(serverSends.mock.calls[0][0].body).toBe('Eins')
    })

    /**
     * "Sent", for the ear: a status that is always in the page, so the word is announced when
     * it is put in. Where the copy came back not delivered it says what the bubble says.
     */
    it('says "sent" for a screen reader, and "not delivered" where it was not', async () => {
      serverSends.mockResolvedValueOnce(ownCopy(99, 'Eins'))
      serverSends.mockResolvedValueOnce(ownCopy(100, 'Zwei', { deliveryState: 'FAILED' }))
      mountThread()
      await arrive(page([1, 2]))
      const status = wrapper.find('[data-test="chat-thread-sent"]')
      expect(status.attributes('role')).toBe('status')
      expect(status.text()).toBe('')

      await write('Eins')
      expect(status.text()).toBe('chatThread.sent')

      await write('Zwei')
      expect(status.text()).toBe('chatThread.failed')
    })

    /**
     * E-034: where a mail was asked for and the recipient's mute held it back, "sent" and then
     * the line the bubble shows, with the name. A mail that went out is just "sent" -- the
     * envelope says the rest.
     */
    it('says "sent" and why no mail went out, where the recipient muted the conversation', async () => {
      serverSends.mockResolvedValueOnce(
        ownCopy(99, 'Eins', { notify: 'EMAIL', mailState: 'MUTED' }),
      )
      serverSends.mockResolvedValueOnce(
        ownCopy(100, 'Zwei', { notify: 'EMAIL', mailState: 'MAILED' }),
      )
      mountThread()
      await arrive(page([1, 2]))
      const status = wrapper.find('[data-test="chat-thread-sent"]')

      await write('Eins', { tick: true })
      expect(status.text()).toBe(
        `chatThread.sentWithNote ${JSON.stringify({ note: 'chatThread.notMailedMuted {"name":"Lena"}' })}`,
      )

      await write('Zwei', { tick: true })
      expect(status.text()).toBe('chatThread.sent')
    })

    // The copy the answer brings is drawn as it came: its bubble says what became of the mail.
    it('shows on the own copy what became of its mail, as the server said it', async () => {
      serverSends.mockResolvedValueOnce(
        ownCopy(99, 'Eins', { notify: 'EMAIL', mailState: 'MUTED' }),
      )
      serverSends.mockResolvedValueOnce(
        ownCopy(100, 'Zwei', { notify: 'EMAIL', mailState: 'MAILED' }),
      )
      mountThread()
      await arrive(page([1, 2]))
      const bubble = (n) => wrapper.findAll('[data-test="chat-bubble"]').at(n)

      await write('Eins', { tick: true })
      expect(bubble(-1).find('[data-test="chat-bubble-not-mailed"]').exists()).toBe(true)
      expect(bubble(-1).find('[data-test="chat-bubble-mailed"]').exists()).toBe(false)

      await write('Zwei', { tick: true })
      expect(bubble(-1).find('[data-test="chat-bubble-mailed"]').exists()).toBe(true)
      expect(bubble(-1).find('[data-test="chat-bubble-not-mailed"]').exists()).toBe(false)
    })

    // ⛔ One's own messages never count as unread: sending moves no pointer -- not from an
    // empty thread, not from a thread whose pointer was moved on opening.
    it("does not move the read pointer for one's own message", async () => {
      serverSends.mockResolvedValue(ownCopy(99, 'Hallo'))
      mountThread()
      await arrive(page([]))
      await write('Hallo')
      expect(markRead).not.toHaveBeenCalled()
      wrapper.unmount()

      serverSends.mockResolvedValue(ownCopy(99, 'Hallo'))
      mountThread()
      await arrive(page([4, 5]))
      await write('Hallo')
      expect(markRead).toHaveBeenCalledTimes(1)
      expect(markRead.mock.calls[0][1].upToMessageId).toBe(5)
    })
  })

  /**
   * W3b (F E-046): a message the member sent to the person is said to whoever listens -- the
   * tile "Dein Dank ist da." on the overview, under a window over it (useChatSent). Only what
   * the server took, and the person by the pair the thread holds.
   */
  describe('what the overview hears of a message sent', () => {
    const heard = []
    let stopListening = () => {}
    beforeEach(() => {
      heard.length = 0
      stopListening = onChatMessageSent((person) => heard.push(person))
    })
    afterEach(() => stopListening())

    it('says to whoever listens that the person was written to, by the pair', async () => {
      serverSends.mockResolvedValue(ownCopy(99, 'Danke Dir!'))
      mountThread()
      await arrive(page([1, 2]))

      await write('Danke Dir!')

      expect(heard).toEqual([{ gradidoID: 'lena-id', communityUuid: 'home-uuid' }])
    })

    // Stored on the server, and so an answer to a thank-you of hers as the server counts it.
    it('says it of a copy that came back not delivered as well', async () => {
      serverSends.mockResolvedValue(ownCopy(99, 'Kommt sie an?', { deliveryState: 'FAILED' }))
      mountThread()
      await arrive(page([1, 2]))

      await write('Kommt sie an?')

      expect(heard).toEqual([{ gradidoID: 'lena-id', communityUuid: 'home-uuid' }])
    })

    it('says nothing where the server said no', async () => {
      serverSends.mockRejectedValue(new Error('CHAT_MESSAGE_NOT_SENT: NOT_STORED'))
      mountThread()
      await arrive(page([1, 2]))

      await write('Geht nicht durch')

      expect(heard).toEqual([])
    })

    // It is said while the thread settles the message: a listener that fails must not turn a
    // message the server took into one the bar keeps -- a second press would send it twice.
    it('takes a message the server took for sent, whatever a listener does', async () => {
      const stopFailing = onChatMessageSent(() => {
        throw new Error('a listener’s own fault')
      })
      try {
        serverSends.mockResolvedValue(ownCopy(99, 'Danke Dir!'))
        mountThread()
        await arrive(page([1, 2]))

        await write('Danke Dir!')

        expect(bar().props('failed')).toBe(false)
        expect(field().element.value).toBe('')
        expect(heard).toEqual([{ gradidoID: 'lena-id', communityUuid: 'home-uuid' }])
      } finally {
        stopFailing()
      }
    })

    // A message on its way is no answer yet.
    it('says nothing while the message is on its way, and then once', async () => {
      let land = () => {}
      serverSends.mockImplementation(
        () =>
          new Promise((resolve) => {
            land = resolve
          }),
      )
      mountThread()
      await arrive(page([1, 2]))

      await write('Gleich da')
      expect(heard).toEqual([])

      land(ownCopy(99, 'Gleich da'))
      await flushPromises()
      expect(heard).toEqual([{ gradidoID: 'lena-id', communityUuid: 'home-uuid' }])
    })

    // A device can change hands while a message is on its way -- signing out reloads nothing --,
    // and the next member's tile would lose a thank-you from the same person.
    it('says nothing where another member signed in while the message was on its way', async () => {
      let land = () => {}
      serverSends.mockImplementation(
        () =>
          new Promise((resolve) => {
            land = resolve
          }),
      )
      mountThread()
      await arrive(page([1, 2]))

      await write('Gleich da')
      storeState.gradidoID = 'next-id'
      try {
        land(ownCopy(99, 'Gleich da'))
        await flushPromises()
        expect(heard).toEqual([])
      } finally {
        storeState.gradidoID = 'me-id'
      }
    })

    // The window's invitation to a call goes the same way out; a person without a community is
    // named so, as the thread holds them (a missing community is this one).
    it('says it of the window’s invitation too, for a person named without a community', async () => {
      serverSends.mockResolvedValue(ownCopy(99, 'Videoanruf'))
      mountThread({ gradidoID: 'lena-id' })
      await arrive(page([1, 2]))

      await wrapper.vm.deliver({ body: 'Videoanruf', notify: 'NONE' })
      await flushPromises()

      expect(heard).toEqual([{ gradidoID: 'lena-id', communityUuid: null }])
    })
  })

  /**
   * The window's way into the thread (V2): the invitation to a video call goes out as the bar's
   * messages do -- `deliver`, exposed -- and says whether it reached the person.
   */
  describe('a message the window sends (deliver)', () => {
    const INVITATION = '📹 Videoanruf … https://meet.ffmuc.net/k7m2x9q4t8wz'
    const deliver = (message = { body: INVITATION, notify: 'NONE' }) => wrapper.vm.deliver(message)

    it('sends by the pair, hangs the copy under the thread, says "sent" -- and answers true', async () => {
      serverSends.mockResolvedValue(ownCopy(99, INVITATION))
      mountThread()
      await arrive(page([1, 2]))

      const reached = await deliver({ body: INVITATION, notify: 'EMAIL' })
      await flushPromises()

      expect(reached).toBe(true)
      expect(serverSends).toHaveBeenCalledWith({
        ref: { gradidoID: 'lena-id', communityUuid: 'home-uuid' },
        body: INVITATION,
        notify: 'EMAIL',
      })
      expect(bubbleTexts().at(-1)).toBe(INVITATION)
      expect(wrapper.find('[data-test="chat-thread-sent"]').text()).toBe('chatThread.sent')
    })

    // The invitation is words and a link: it carries no picture, whatever it is handed.
    it('sends no picture with an invitation', async () => {
      serverSends.mockResolvedValue(ownCopy(99, INVITATION))
      mountThread()
      await arrive(page([1, 2]))

      await deliver({
        body: INVITATION,
        notify: 'NONE',
        image: { data: 'SlBFRw==', width: 800, height: 600 },
      })

      expect(serverSends.mock.calls[0][0]).not.toHaveProperty('image')
    })

    // The first message makes the conversation, whoever sends it: the window hears of it.
    it('turns an empty thread into a conversation, as a message of the bar does', async () => {
      serverSends.mockResolvedValue(ownCopy(99, INVITATION, { notify: 'EMAIL' }))
      mountThread()
      await arrive(page([]))

      await deliver({ body: INVITATION, notify: 'EMAIL' })
      await flushPromises()

      expect(wrapper.emitted('chatConversation').at(-1)).toEqual([
        { exists: true, mutedByMe: false, countsInMenu: true },
      ])
    })

    it('answers false and adds nothing where the server says no', async () => {
      serverSends.mockRejectedValue(new Error('CHAT_MESSAGE_NOT_SENT: NO_WAY_TO_DELIVER'))
      mountThread()
      await arrive(page([1, 2]))

      const reached = await deliver()
      await flushPromises()

      expect(reached).toBe(false)
      expect(bubbleTexts()).toEqual(['message 1', 'message 2'])
      expect(wrapper.find('[data-test="chat-thread-sent"]').text()).toBe('')
    })

    /**
     * ⛔ A copy that came back FAILED is stored and shown with its word (E-019) -- but nobody on
     * the other side has the room, so the window must not open it: false.
     */
    it('answers false where the copy came back not delivered, and shows it with its word', async () => {
      serverSends.mockResolvedValue(ownCopy(99, INVITATION, { deliveryState: 'FAILED' }))
      mountThread()
      await arrive(page([1, 2]))

      const reached = await deliver()
      await flushPromises()

      expect(reached).toBe(false)
      const last = wrapper.findAll('[data-test="chat-bubble"]').at(-1)
      expect(last.find('[data-test="chat-bubble-state"]').text()).toBe('chatThread.failed')
    })

    // PENDING is what a copy says where the answer came back but could not be written down.
    it('answers true where the copy says it is on its way', async () => {
      serverSends.mockResolvedValue(ownCopy(99, INVITATION, { deliveryState: 'PENDING' }))
      mountThread()
      await arrive(page([1, 2]))

      expect(await deliver()).toBe(true)
    })

    // The bar's line is about the bar's text: an invitation that did not go out leaves it alone.
    it('says nothing under the bar where it did not go out', async () => {
      serverSends.mockRejectedValue(new Error('CHAT_MESSAGE_NOT_SENT: NOT_STORED'))
      mountThread()
      await arrive(page([1, 2]))
      await field().setValue('Mein Entwurf')

      await deliver()
      await flushPromises()

      expect(wrapper.find('[data-test="chat-compose-failed"]').exists()).toBe(false)
      expect(field().element.value).toBe('Mein Entwurf')
    })

    // It goes the bar's way, and the bar waits for it as for its own -- and keeps its own text.
    it('holds the bar while it is on its way, and leaves the text in it alone', async () => {
      let letGo
      serverSends.mockImplementation(
        () =>
          new Promise((resolve) => {
            letGo = () => resolve(ownCopy(99, INVITATION))
          }),
      )
      mountThread()
      await arrive(page([1, 2]))
      await field().setValue('Mein Entwurf')

      const reached = deliver()
      await flushPromises()
      expect(bar().props('sending')).toBe(true)

      letGo()
      expect(await reached).toBe(true)
      await flushPromises()

      expect(bar().props('sending')).toBe(false)
      expect(field().element.value).toBe('Mein Entwurf')
    })

    /**
     * ⛔ A message of the bar across the border takes its seconds, and a call may be started
     * meanwhile: nothing of either is turned away, and the bar waits until both are through.
     * What happened to its OWN message decides what it does with its text -- not the
     * invitation's outcome, and not the moment the first of the two came back.
     */
    it('lets a message of the bar and an invitation be on their way together', async () => {
      const answers = []
      serverSends.mockImplementation(
        () =>
          new Promise((resolve, reject) => {
            answers.push({ resolve, reject })
          }),
      )
      mountThread()
      await arrive(page([1, 2]))

      await field().setValue('Eins')
      await wrapper.find('[data-test="chat-compose-send"]').trigger('click')
      const reached = deliver()
      await flushPromises()
      expect(serverSends).toHaveBeenCalledTimes(2)

      // The bar's message fails first; the invitation is still on its way.
      answers[0].reject(new Error('CHAT_MESSAGE_NOT_SENT: NOT_STORED'))
      await flushPromises()
      expect(bar().props('sending')).toBe(true)
      expect(field().element.value).toBe('Eins')

      answers[1].resolve(ownCopy(99, INVITATION))
      expect(await reached).toBe(true)
      await flushPromises()

      expect(bar().props('sending')).toBe(false)
      expect(field().element.value).toBe('Eins')
      expect(wrapper.find('[data-test="chat-compose-failed"]').exists()).toBe(true)
    })

    it("empties the bar once both are through, where the bar's own message went out", async () => {
      const answers = []
      serverSends.mockImplementation(
        () =>
          new Promise((resolve) => {
            answers.push(resolve)
          }),
      )
      mountThread()
      await arrive(page([1, 2]))

      await field().setValue('Eins')
      await wrapper.find('[data-test="chat-compose-send"]').trigger('click')
      const reached = deliver()
      await flushPromises()

      answers[0](ownCopy(99, 'Eins'))
      await flushPromises()
      // Still waiting for the invitation: the text stays until the bar hears it is through.
      expect(field().element.value).toBe('Eins')

      answers[1](ownCopy(100, INVITATION))
      await reached
      await flushPromises()

      expect(field().element.value).toBe('')
      expect(wrapper.find('[data-test="chat-compose-failed"]').exists()).toBe(false)
      expect(bubbleTexts().slice(-2)).toEqual(['Eins', INVITATION])
    })
  })

  /**
   * E-060 (Bernd, 01.10.2026): a message of one's own can be changed -- its text stands in the bar
   * to be changed (B1), without a time limit (B2), and the earlier text is not kept (B3). A message
   * changed, by whoever, shows its new text with the next beat, and says "bearbeitet" beside the
   * time.
   */
  describe('a message that was changed (E-060)', () => {
    const status = () => wrapper.find('[data-test="chat-thread-sent"]')
    const held = () => server.result.value.chatMessagesWithMember.messages
    const rows = () => wrapper.findAll('[data-test="chat-bubble"]')
    /** Which bubbles say "bearbeitet", in the thread's order. */
    const marks = () => rows().map((row) => row.find('[data-test="chat-bubble-edited"]').exists())
    /** Which bubbles are ringed as the one being changed. */
    const ringed = () => rows().map((row) => row.classes().includes('is-editing'))

    const CHANGED_AT = '2026-09-22T11:00:00.000Z'
    /** Message `n` as it stands after its writer gave it another text. */
    const changed = (n, body, { at = CHANGED_AT, ...rest } = {}) => ({
      ...message(n, rest),
      body,
      editedAt: at,
    })

    describe('by whoever, as the beat brings it', () => {
      it('puts the new text in the place of the message it holds, and says "bearbeitet"', async () => {
        mountThread()
        await arrive(page([1, 2, 3]))

        await beatChanges(changed(1, 'Samstag ab 11 Uhr'))

        expect(bubbleTexts()).toEqual(['Samstag ab 11 Uhr', 'message 2', 'message 3'])
        expect(marks()).toEqual([true, false, false])
        // In the page on screen, in the place it had -- and nothing asked of the server for it.
        expect(held().map((m) => m.id)).toEqual([1, 2, 3])
        expect(held()[0].editedAt).toBe(CHANGED_AT)
        expect(server.fetchMore).not.toHaveBeenCalled()
        expect(server.refetch).not.toHaveBeenCalled()
      })

      /**
       * For the ear, once: the thread is no live region. The same change comes again with the next
       * beats for some seconds (the server goes back a little each time) -- no news then, and
       * nothing written.
       */
      it('says once that the other one changed a message', async () => {
        mountThread()
        await arrive(page([1, 2, 3]))

        await beatChanges(changed(1, 'Samstag ab 11 Uhr'))
        expect(status().text()).toBe('chatThread.editedBy {"name":"Lena"}')

        // Something else is said meanwhile, and the same change comes once more.
        await beatBrings(message(5))
        expect(status().text()).toBe('chatThread.arrived {"name":"Lena"}')
        const before = server.result.value
        await beatChanges(changed(1, 'Samstag ab 11 Uhr'))

        expect(status().text()).toBe('chatThread.arrived {"name":"Lena"}')
        expect(server.result.value).toBe(before)
      })

      // One's own change made on another device: the new text, and no word about it.
      it('takes a change of one’s own made elsewhere, and says nothing', async () => {
        mountThread()
        await arrive(page([1, 2, 3]))

        await beatChanges(changed(2, 'Vom Handy aus geändert'))

        expect(bubbleTexts()).toEqual(['message 1', 'Vom Handy aus geändert', 'message 3'])
        expect(marks()).toEqual([false, true, false])
        expect(status().text()).toBe('')
      })

      // The beat brings the changes of ALL conversations, and of pages not loaded.
      it('passes over a message it does not hold', async () => {
        mountThread()
        await arrive(page([11, 12], { hasMore: true }))
        const before = server.result.value

        await beatChanges({ ...changed(77, 'Anderswo'), conversationId: 4 }, changed(5, 'Älter'))

        expect(server.result.value).toBe(before)
        expect(bubbleTexts()).toEqual(['message 11', 'message 12'])
        expect(status().text()).toBe('')
      })

      /**
       * ⛔ Two answers can pass each other on their way: the beat read the message before a change
       * and comes in after the answer that brought the change. The text never goes back.
       */
      it('never puts an earlier text back', async () => {
        mountThread()
        const first = page([1, 2])
        first.messages[0] = changed(1, 'Zweite Fassung', { at: '2026-09-22T11:05:00.000Z' })
        await arrive(first)
        const before = server.result.value

        await beatChanges(changed(1, 'Erste Fassung', { at: '2026-09-22T11:00:00.000Z' }))

        expect(bubbleTexts()).toEqual(['Zweite Fassung', 'message 2'])
        expect(server.result.value).toBe(before)
        expect(status().text()).toBe('')
      })

      // The page may have left the server before the change: the change waits for it.
      it('holds a change that came while the first page was on its way', async () => {
        mountThread()

        await beatChanges(changed(1, 'Samstag ab 11 Uhr'))
        await arrive(page([1, 2]))

        expect(bubbleTexts()).toEqual(['Samstag ab 11 Uhr', 'message 2'])
        expect(marks()).toEqual([true, false])
      })

      /**
       * ⛔ The reader's place is put back by the next change of the thread after "load older"
       * (see ChatThread). A text changed in between would be that change: the place would be put
       * back before the page is there, and the page would then throw the reader to its top.
       */
      it('holds a change while an older page is on its way, and keeps the reader’s place', async () => {
        mountThread()
        await arrive(page([6, 7, 8, 9, 10, 11, 12, 13, 14, 15], { hasMore: true }))
        const box = log().element
        box.scrollTop = 0
        server.olderPages.push(page([1, 2, 3, 4, 5], { hasMore: true }))
        let letGo
        server.gate = new Promise((resolve) => {
          letGo = resolve
        })
        await older().trigger('click')

        await beatChanges(changed(7, 'Samstag ab 11 Uhr'))
        expect(bubbleTexts()).not.toContain('Samstag ab 11 Uhr')

        letGo()
        await flushPromises()

        // As without the change: 15 bubbles, and what was at the top is at the top.
        expect(box.scrollHeight).toBe(600)
        expect(box.scrollTop).toBe(200)
        expect(bubbleTexts()).toContain('Samstag ab 11 Uhr')
        expect(bubbleTexts()).toHaveLength(15)
      })

      it('takes the change it held when the older page could not be loaded', async () => {
        mountThread()
        await arrive(page([6, 7, 8], { hasMore: true }))
        server.olderPages.push(new Error('Network error'))
        let letGo
        server.gate = new Promise((resolve) => {
          letGo = resolve
        })
        await older().trigger('click')
        await beatChanges(changed(7, 'Samstag ab 11 Uhr'))

        letGo()
        await flushPromises()

        expect(bubbleTexts()).toEqual(['message 6', 'Samstag ab 11 Uhr', 'message 8'])
      })

      // A change is no arrival: nothing new was shown, and no dot goes with it.
      it('moves neither the read pointer nor the mark in the menu', async () => {
        mountThread()
        await arrive(page([1, 2, 3]))
        markRead.mockClear()
        beat.pollNow.mockClear()

        await beatChanges(changed(3, 'Samstag ab 11 Uhr'))

        expect(markRead).not.toHaveBeenCalled()
        expect(beat.pollNow).not.toHaveBeenCalled()
      })

      it('does not pull the reader down who scrolled up', async () => {
        mountThread()
        await arrive(page([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))
        const box = log().element
        box.scrollTop = 40
        await log().trigger('scroll')

        await beatChanges(changed(9, 'Samstag ab 11 Uhr'))

        expect(bubbleTexts()).toContain('Samstag ab 11 Uhr')
        expect(box.scrollTop).toBe(40)
      })

      // No page to put it into: the next opening asks the server, and gets the text as it stands.
      it('takes nothing while the thread could not be loaded', async () => {
        mountThread()
        server.error.value = new Error('Network error')
        server.loading.value = false
        await flushPromises()

        await beatChanges(changed(1, 'Samstag ab 11 Uhr'))

        expect(wrapper.find('[data-test="chat-thread-error"]').exists()).toBe(true)
        expect(status().text()).toBe('')
      })

      it('stops listening when it is gone', async () => {
        mountThread()
        await arrive(page([1, 2]))
        expect(beat.editedListeners.size).toBe(1)

        wrapper.unmount()

        expect(beat.editedListeners.size).toBe(0)
      })
    })

    describe('by oneself, in the bar', () => {
      /** "Bearbeiten" in the menu at message `n`, as a member presses it. */
      const pressEdit = async (n) => {
        const row = rows().find((bubble) => bubble.attributes('data-key') === String(n))
        await row.find('[data-test="chat-bubble-more"]').trigger('click')
        await flushPromises()
        await row.find('[data-test="chat-message-edit"]').trigger('click')
        await flushPromises()
      }
      const strip = () => wrapper.find('[data-test="chat-compose-editing"]')
      const problemLine = () => wrapper.find('[data-test="chat-compose-edit-problem"]')
      /** The tick beside the field, as a member presses it. */
      const save = async () => {
        await wrapper.find('[data-test="chat-compose-send"]').trigger('click')
        await flushPromises()
      }

      it('offers "Bearbeiten" at one’s own messages only', async () => {
        mountThread()
        await arrive(page([1, 2]))

        await rows()[0].find('[data-test="chat-bubble-more"]').trigger('click')
        await flushPromises()
        expect(rows()[0].find('[data-test="chat-message-edit"]').exists()).toBe(false)

        await rows()[1].find('[data-test="chat-bubble-more"]').trigger('click')
        await flushPromises()
        expect(rows()[1].find('[data-test="chat-message-edit"]').exists()).toBe(true)
      })

      it('takes the text of the message into the bar and rings the message', async () => {
        mountThread()
        await arrive(page([1, 2, 3]))

        await pressEdit(2)

        expect(bar().props('editing')).toEqual({
          messageUuid: 'uuid-2',
          body: 'message 2',
          hasImage: false,
        })
        expect(strip().exists()).toBe(true)
        expect(field().element.value).toBe('message 2')
        expect(ringed()).toEqual([false, true, false])
        // Asked whether it is a video invitation, in the member's language -- by the menu for its
        // line, and by the thread at the press: it is none.
        expect(videoInviteRead).toHaveBeenLastCalledWith(
          expect.objectContaining({ locale: 'de' }),
          'message 2',
        )
        expect(wrapper.emitted('editVideo')).toBeUndefined()
      })

      // A picture's words are its caption (E-044): the bar is told, and lets them be emptied.
      it('tells the bar where the message carries a picture', async () => {
        mountThread()
        const first = page([1, 2])
        first.messages[1] = {
          ...first.messages[1],
          images: [{ imageUuid: 'image-2', width: 800, height: 600 }],
        }
        await arrive(first)

        await pressEdit(2)

        expect(bar().props('editing').hasImage).toBe(true)
      })

      /**
       * ⛔ As `$body`, by the message's uuid, and `no-cache`: the thread puts the answer into the
       * page itself, by the way every change goes -- Apollo's own write would come at a moment the
       * thread cannot choose (see `change`).
       */
      it('saves the new text: asks the server, puts the answer in its place, says so', async () => {
        serverChanges.mockResolvedValue(changed(2, 'Samstag ab 11 Uhr'))
        mountThread()
        await arrive(page([1, 2, 3]))
        await pressEdit(2)

        await field().setValue('  Samstag ab 11 Uhr ')
        await save()

        expect(serverChanges).toHaveBeenCalledTimes(1)
        expect(serverChanges).toHaveBeenCalledWith(
          { messageUuid: 'uuid-2', body: 'Samstag ab 11 Uhr' },
          { fetchPolicy: 'no-cache' },
        )
        // A change is no new message: nothing was sent.
        expect(serverSends).not.toHaveBeenCalled()
        expect(bubbleTexts()).toEqual(['message 1', 'Samstag ab 11 Uhr', 'message 3'])
        expect(marks()).toEqual([false, true, false])
        expect(held().map((m) => m.id)).toEqual([1, 2, 3])
        expect(status().text()).toBe('chatThread.editSaved')
        // The bar is the bar again.
        expect(bar().props('editing')).toBeNull()
        expect(strip().exists()).toBe(false)
        expect(field().element.value).toBe('')
        expect(ringed()).toEqual([false, false, false])
        expect(problemLine().exists()).toBe(false)
      })

      // The text in the field is never lost but by sending it.
      it('gives back what stood in the field, after saving and after letting go', async () => {
        serverChanges.mockResolvedValue(changed(2, 'Samstag ab 11 Uhr'))
        mountThread()
        await arrive(page([1, 2, 3]))
        await field().setValue('Ein angefangener Satz')

        await pressEdit(2)
        expect(field().element.value).toBe('message 2')
        await wrapper.find('[data-test="chat-compose-edit-cancel"]').trigger('click')
        await flushPromises()

        expect(bar().props('editing')).toBeNull()
        expect(field().element.value).toBe('Ein angefangener Satz')
        expect(ringed()).toEqual([false, false, false])
        expect(serverChanges).not.toHaveBeenCalled()

        await pressEdit(2)
        await field().setValue('Samstag ab 11 Uhr')
        await save()

        expect(bubbleTexts()[1]).toBe('Samstag ab 11 Uhr')
        expect(field().element.value).toBe('Ein angefangener Satz')
      })

      it('asks the server nothing for the same words', async () => {
        mountThread()
        await arrive(page([1, 2, 3]))
        await pressEdit(2)

        await field().setValue(' message 2 ')
        await save()

        expect(serverChanges).not.toHaveBeenCalled()
        expect(bar().props('editing')).toBeNull()
        expect(marks()).toEqual([false, false, false])
        expect(status().text()).toBe('')
      })

      /**
       * A change that did not go through: the new text stays in the field, the line under it says
       * why, and the message is as it was -- on both sides (B5: across the border a change counts
       * only once the other server has taken it).
       */
      it.each([
        [
          'the other community’s server did not take it',
          new Error('CHAT_MESSAGE_NOT_EDITED: NOT_CONFIRMED'),
          'NOT_CONFIRMED',
          'chatThread.editNotConfirmed {"name":"Lena"}',
        ],
        [
          'there is no way to the other community',
          new Error('CHAT_MESSAGE_NOT_EDITED: NO_WAY_TO_DELIVER'),
          'NOT_CONFIRMED',
          'chatThread.editNotConfirmed {"name":"Lena"}',
        ],
        [
          'the message is still on its way there',
          new Error('CHAT_MESSAGE_NOT_EDITED: PENDING'),
          'PENDING',
          'chatThread.editPending',
        ],
        [
          'the server refused it otherwise',
          new Error('CHAT_MESSAGE_NOT_EDITED: NOT_STORED'),
          'OTHER',
          'chatThread.editNotSaved',
        ],
        [
          'the server cannot be reached',
          new Error('Network error'),
          'OTHER',
          'chatThread.editNotSaved',
        ],
      ])('keeps the new text and says why where %s', async (_, failure, problem, words) => {
        serverChanges.mockRejectedValue(failure)
        mountThread()
        await arrive(page([1, 2, 3]))
        await pressEdit(2)

        await field().setValue('Samstag ab 11 Uhr')
        await save()

        expect(bar().props('editProblem')).toBe(problem)
        expect(problemLine().text()).toBe(words)
        expect(problemLine().attributes('role')).toBe('alert')
        expect(field().element.value).toBe('Samstag ab 11 Uhr')
        expect(bar().props('editing')).not.toBeNull()
        expect(ringed()).toEqual([false, true, false])
        expect(bubbleTexts()).toEqual(['message 1', 'message 2', 'message 3'])
        expect(marks()).toEqual([false, false, false])
        expect(status().text()).toBe('')
        // Not the line of a message that was not sent.
        expect(wrapper.find('[data-test="chat-compose-failed"]').exists()).toBe(false)
      })

      // An answer without a copy is no change: nothing to put in the old one's place.
      it('takes an answer without a copy for a change that did not go through', async () => {
        serverChanges.mockResolvedValue(null)
        mountThread()
        await arrive(page([1, 2, 3]))
        await pressEdit(2)

        await field().setValue('Samstag ab 11 Uhr')
        await save()

        expect(problemLine().text()).toBe('chatThread.editNotSaved')
        expect(bubbleTexts()).toEqual(['message 1', 'message 2', 'message 3'])
      })

      it('goes through at the second press, and the line goes', async () => {
        serverChanges
          .mockRejectedValueOnce(new Error('Network error'))
          .mockResolvedValueOnce(changed(2, 'Samstag ab 11 Uhr'))
        mountThread()
        await arrive(page([1, 2, 3]))
        await pressEdit(2)
        await field().setValue('Samstag ab 11 Uhr')
        await save()
        expect(problemLine().exists()).toBe(true)

        await save()

        expect(serverChanges).toHaveBeenCalledTimes(2)
        expect(problemLine().exists()).toBe(false)
        expect(bubbleTexts()[1]).toBe('Samstag ab 11 Uhr')
        expect(bar().props('editing')).toBeNull()
      })

      // Let go after a failure, the line goes with the changing -- and is not there the next time.
      it('lets the line go with the changing', async () => {
        serverChanges.mockRejectedValue(new Error('Network error'))
        mountThread()
        await arrive(page([1, 2, 3]))
        await pressEdit(2)
        await field().setValue('Samstag ab 11 Uhr')
        await save()

        await wrapper.find('[data-test="chat-compose-edit-cancel"]').trigger('click')
        await flushPromises()
        expect(problemLine().exists()).toBe(false)
        expect(bar().props('editProblem')).toBe('')

        await pressEdit(2)
        expect(problemLine().exists()).toBe(false)
        expect(field().element.value).toBe('message 2')
      })

      /**
       * ⚠️ Both in one step, as for a message being sent: the bar puts back what stood in it only
       * for a change that went through, and it reads "no longer on its way" and "no longer being
       * changed" together.
       */
      it('lets the bar wait while the change is on its way, and turns a second press away', async () => {
        let answer
        serverChanges.mockImplementation(
          () =>
            new Promise((resolve) => {
              answer = resolve
            }),
        )
        mountThread()
        await arrive(page([1, 2, 3]))
        await pressEdit(2)
        await field().setValue('Samstag ab 11 Uhr')

        await save()
        expect(bar().props('sending')).toBe(true)
        expect(bar().props('editing')).not.toBeNull()
        await save()
        expect(serverChanges).toHaveBeenCalledTimes(1)

        answer(changed(2, 'Samstag ab 11 Uhr'))
        await flushPromises()

        expect(bar().props('sending')).toBe(false)
        expect(bar().props('editing')).toBeNull()
        expect(bubbleTexts()[1]).toBe('Samstag ab 11 Uhr')
      })

      // What was typed since stays: the text in the field is never lost but by sending it. And
      // the keyboard goes back into the field -- the press took it to the menu.
      it('keeps what was typed when "Bearbeiten" is pressed once more at the same message', async () => {
        mountThread(LENA, { attachTo: document.body })
        await arrive(page([1, 2, 3, 4]))
        await pressEdit(2)
        await field().setValue('Halb geändert')
        field().element.blur()
        expect(document.activeElement).not.toBe(field().element)

        await pressEdit(2)

        expect(field().element.value).toBe('Halb geändert')
        expect(ringed()).toEqual([false, true, false, false])
        expect(document.activeElement).toBe(field().element)
      })

      // The line of a change that did not go through belongs to that message.
      it('begins another message without the last one’s problem', async () => {
        serverChanges.mockRejectedValue(new Error('Network error'))
        mountThread()
        await arrive(page([1, 2, 3, 4]))
        await pressEdit(2)
        await field().setValue('Samstag ab 11 Uhr')
        await save()
        expect(problemLine().exists()).toBe(true)

        await pressEdit(4)

        expect(problemLine().exists()).toBe(false)
        expect(bar().props('editProblem')).toBe('')
        expect(field().element.value).toBe('message 4')
      })

      /**
       * The thread's own bar waits while a change is on its way; the thread turns a second one
       * away itself all the same, wherever it comes from -- two changes of one message side by
       * side could land in either order.
       */
      it('turns a second save away itself while one is on its way', async () => {
        let answer
        serverChanges.mockImplementation(
          () =>
            new Promise((resolve) => {
              answer = resolve
            }),
        )
        mountThread()
        await arrive(page([1, 2, 3]))
        await pressEdit(2)

        bar().vm.$emit('saveEdit', { messageUuid: 'uuid-2', body: 'Erste Fassung' })
        await flushPromises()
        bar().vm.$emit('saveEdit', { messageUuid: 'uuid-2', body: 'Zweite Fassung' })
        await flushPromises()

        expect(serverChanges).toHaveBeenCalledTimes(1)
        expect(serverChanges.mock.calls[0][0].body).toBe('Erste Fassung')
        answer(changed(2, 'Erste Fassung'))
        await flushPromises()
        expect(bubbleTexts()[1]).toBe('Erste Fassung')
      })

      /**
       * ⛔ A change across the border takes its seconds, and the menus at the other messages and
       * the ✕ stay in reach meanwhile (coderabbit, PR #4034). The answer speaks to the bar only
       * while the bar still holds the message it is about: it ended the changing of whatever
       * message the bar held, over what had been typed for it, and put its line under that one.
       */
      describe('while the change is on its way', () => {
        const letGo = async () => {
          await wrapper.find('[data-test="chat-compose-edit-cancel"]').trigger('click')
          await flushPromises()
        }
        /** Message 2 with another text, saved, and the answer still out: how to give it. */
        const saveOut = async (ids = [1, 2, 3, 4]) => {
          const out = {}
          serverChanges.mockImplementation(
            () =>
              new Promise((resolve, reject) => {
                out.answer = resolve
                out.refuse = reject
              }),
          )
          mountThread()
          await arrive(page(ids))
          await field().setValue('Ein angefangener Satz')
          await pressEdit(2)
          await field().setValue('Samstag ab 11 Uhr')
          await save()
          return out
        }

        // Taken at once, the bar would be the other message's when the answer comes: a change that
        // did not go through would have no place to say so, and its text would be gone.
        it('lets another message wait for the answer, and takes it up once the change went through', async () => {
          const out = await saveOut()

          await pressEdit(4)

          expect(bar().props('editing').messageUuid).toBe('uuid-2')
          expect(field().element.value).toBe('Samstag ab 11 Uhr')
          expect(ringed()).toEqual([false, true, false, false])
          expect(bar().props('sending')).toBe(true)

          out.answer(changed(2, 'Samstag ab 11 Uhr'))
          await flushPromises()

          expect(bubbleTexts()[1]).toBe('Samstag ab 11 Uhr')
          expect(status().text()).toBe('chatThread.editSaved')
          // Straight from the one to the other: its text, its ring, and nothing of the first one.
          expect(bar().props('editing')).toEqual({
            messageUuid: 'uuid-4',
            body: 'message 4',
            hasImage: false,
          })
          expect(field().element.value).toBe('message 4')
          expect(ringed()).toEqual([false, false, false, true])
          expect(bar().props('sending')).toBe(false)
          expect(problemLine().exists()).toBe(false)
          // What stood in the bar before either goes on waiting.
          await letGo()
          expect(field().element.value).toBe('Ein angefangener Satz')
        })

        it('keeps the message whose change did not go through, with its text and why, and not the one that waited', async () => {
          const out = await saveOut()
          await pressEdit(4)

          out.refuse(new Error('CHAT_MESSAGE_NOT_EDITED: NOT_CONFIRMED'))
          await flushPromises()

          expect(bar().props('editing').messageUuid).toBe('uuid-2')
          expect(field().element.value).toBe('Samstag ab 11 Uhr')
          expect(bar().props('editProblem')).toBe('NOT_CONFIRMED')
          expect(problemLine().exists()).toBe(true)
          expect(ringed()).toEqual([false, true, false, false])
          expect(bar().props('sending')).toBe(false)

          // The wish for the other one went with that answer: the next press that goes through
          // ends the changing.
          serverChanges.mockResolvedValue(changed(2, 'Samstag ab 11 Uhr'))
          await save()
          expect(bar().props('editing')).toBeNull()
          expect(field().element.value).toBe('Ein angefangener Satz')
        })

        // Of several presses the last one counts -- and the message as it stands when it is taken
        // up, not as it stood at the press: here changed on another device meanwhile.
        it('takes up the message pressed last, as the page holds it by then', async () => {
          const out = await saveOut([1, 2, 3, 4, 5, 6])
          await pressEdit(4)
          await pressEdit(6)
          await beatChanges(changed(6, 'Nebenan geändert', { at: '2026-09-22T11:05:00.000Z' }))

          out.answer(changed(2, 'Samstag ab 11 Uhr'))
          await flushPromises()

          expect(bar().props('editing')).toEqual({
            messageUuid: 'uuid-6',
            body: 'Nebenan geändert',
            hasImage: false,
          })
          expect(field().element.value).toBe('Nebenan geändert')
          expect(ringed()).toEqual([false, false, false, false, false, true])
        })

        // The answer is in: nothing waits for it any more.
        it('takes the next message at once after a change that went through', async () => {
          const out = await saveOut()
          out.answer(changed(2, 'Samstag ab 11 Uhr'))
          await flushPromises()
          expect(bar().props('editing')).toBeNull()

          await pressEdit(4)

          expect(bar().props('editing').messageUuid).toBe('uuid-4')
          expect(field().element.value).toBe('message 4')
        })

        // "Bearbeiten" once more at the message whose change is out is no wish for afterwards.
        it('lets nothing wait for a press at the message itself', async () => {
          const out = await saveOut()

          await pressEdit(2)
          out.answer(changed(2, 'Samstag ab 11 Uhr'))
          await flushPromises()

          expect(bar().props('editing')).toBeNull()
          expect(field().element.value).toBe('Ein angefangener Satz')
        })

        it('lets the wish for another message go with the changing', async () => {
          const out = await saveOut()
          await pressEdit(4)

          await letGo()
          expect(bar().props('editing')).toBeNull()
          out.answer(changed(2, 'Samstag ab 11 Uhr'))
          await flushPromises()

          // The change itself went through all the same; the bar stays the bar.
          expect(bubbleTexts()[1]).toBe('Samstag ab 11 Uhr')
          expect(bar().props('editing')).toBeNull()
          expect(field().element.value).toBe('Ein angefangener Satz')
          expect(ringed()).toEqual([false, false, false, false])
        })

        // The sequence of the finding: let go, another message taken up, words typed for it.
        it('does not end the changing of a message taken up after letting go', async () => {
          const out = await saveOut()
          await letGo()

          // The bar is free: the other message is taken at once.
          await pressEdit(4)
          expect(bar().props('editing').messageUuid).toBe('uuid-4')
          await field().setValue('Für die vierte getippt')
          out.answer(changed(2, 'Samstag ab 11 Uhr'))
          await flushPromises()

          expect(bubbleTexts()[1]).toBe('Samstag ab 11 Uhr')
          expect(bar().props('editing').messageUuid).toBe('uuid-4')
          expect(field().element.value).toBe('Für die vierte getippt')
          expect(ringed()).toEqual([false, false, false, true])
        })

        it('does not put the line of a change that did not go through under another message', async () => {
          const out = await saveOut()
          await letGo()
          await pressEdit(4)

          out.refuse(new Error('Network error'))
          await flushPromises()

          expect(bar().props('editing').messageUuid).toBe('uuid-4')
          expect(bar().props('editProblem')).toBe('')
          expect(problemLine().exists()).toBe(false)
          expect(field().element.value).toBe('message 4')
        })

        // The same message taken up again is another changing of it: by what the bar holds, not
        // by which message it is.
        it('leaves the message itself alone as well, taken up again after letting go', async () => {
          const out = await saveOut()
          await letGo()

          await pressEdit(2)
          await field().setValue('Doch lieber Sonntag')
          out.answer(changed(2, 'Samstag ab 11 Uhr'))
          await flushPromises()

          expect(bubbleTexts()[1]).toBe('Samstag ab 11 Uhr')
          expect(bar().props('editing').messageUuid).toBe('uuid-2')
          expect(field().element.value).toBe('Doch lieber Sonntag')
          expect(problemLine().exists()).toBe(false)
        })
      })

      // From one message straight to another: the other's text, and what waited goes on waiting.
      it('goes from one message straight to another', async () => {
        mountThread()
        await arrive(page([1, 2, 3, 4]))
        await field().setValue('Ein angefangener Satz')
        await pressEdit(2)
        await field().setValue('Halb geändert')

        await pressEdit(4)

        expect(field().element.value).toBe('message 4')
        expect(ringed()).toEqual([false, false, false, true])
        expect(bar().props('editing').messageUuid).toBe('uuid-4')

        await wrapper.find('[data-test="chat-compose-edit-cancel"]').trigger('click')
        await flushPromises()
        expect(field().element.value).toBe('Ein angefangener Satz')
      })

      /**
       * ⛔ With an older page on its way, one's own change waits as the beat's do: put into the
       * page at once, it would be the change of the thread that the reader's place is put back by.
       */
      it('keeps the reader’s place where the answer comes while an older page is on its way', async () => {
        serverChanges.mockResolvedValue(changed(8, 'Samstag ab 11 Uhr'))
        mountThread()
        await arrive(page([6, 7, 8, 9, 10, 11, 12, 13, 14, 15], { hasMore: true }))
        await pressEdit(8)
        await field().setValue('Samstag ab 11 Uhr')
        const box = log().element
        box.scrollTop = 0
        server.olderPages.push(page([1, 2, 3, 4, 5], { hasMore: true }))
        let letGo
        server.gate = new Promise((resolve) => {
          letGo = resolve
        })
        await older().trigger('click')

        await save()
        expect(serverChanges).toHaveBeenCalledTimes(1)
        expect(bar().props('editing')).toBeNull()
        expect(bubbleTexts()).not.toContain('Samstag ab 11 Uhr')

        letGo()
        await flushPromises()

        expect(box.scrollHeight).toBe(600)
        expect(box.scrollTop).toBe(200)
        expect(bubbleTexts()).toContain('Samstag ab 11 Uhr')
      })

      // The way back after a restart (utils/chatReturn) notes the words that WAIT, not the message's.
      it('notes the words that wait, not the message being changed, for the way back', async () => {
        mountThread()
        await arrive(page([1, 2, 3]))
        await field().setValue('Ein angefangener Satz')
        await pressEdit(2)
        await field().setValue('Halb geändert')

        expect(bar().vm.$.exposed.draft()).toBe('Ein angefangener Satz')
      })
    })

    /**
     * A video invitation of one's own (Bernd, 01.10.2026: "Wichtig ist, dass wir dabei auch zum
     * Beispiel einen Termin für eine Videokonferenz bearbeiten können"): not its text in the bar,
     * but its topic and its time in the window's question -- the thread hands it over, and
     * changes it for the window (`edit`).
     */
    describe('a video invitation of one’s own', () => {
      const INVITATION = {
        room: 'https://meet.ffmuc.net/k7m2x9q4t8wz',
        topic: 'Projektbesprechung',
        when: null,
        operator: 'Freifunk München',
        revision: null,
      }
      const edit = (changedMessage) => wrapper.vm.edit(changedMessage)

      it('hands the message and what it says to the window, and leaves the bar alone', async () => {
        videoInviteRead.mockReturnValue(INVITATION)
        mountThread()
        await arrive(page([1, 2, 3]))

        const row = rows()[1]
        await row.find('[data-test="chat-bubble-more"]').trigger('click')
        await flushPromises()
        await row.find('[data-test="chat-message-edit"]').trigger('click')
        await flushPromises()

        expect(wrapper.emitted('editVideo')).toHaveLength(1)
        const [{ message: handed, invitation }] = wrapper.emitted('editVideo')[0]
        expect(handed.messageUuid).toBe('uuid-2')
        expect(invitation).toBe(INVITATION)
        expect(bar().props('editing')).toBeNull()
        expect(ringed()).toEqual([false, false, false])
        expect(field().element.value).toBe('')
      })

      it('changes it for the window: the new words in the old one’s place, and "" for done', async () => {
        serverChanges.mockResolvedValue(changed(2, '📅 Videoanruf am Montag …'))
        mountThread()
        await arrive(page([1, 2, 3]))

        const problem = await edit({ messageUuid: 'uuid-2', body: '📅 Videoanruf am Montag …' })
        await flushPromises()

        expect(problem).toBe('')
        expect(serverChanges).toHaveBeenCalledWith(
          { messageUuid: 'uuid-2', body: '📅 Videoanruf am Montag …' },
          { fetchPolicy: 'no-cache' },
        )
        expect(bubbleTexts()).toEqual(['message 1', '📅 Videoanruf am Montag …', 'message 3'])
        expect(marks()).toEqual([false, true, false])
        expect(bar().props('editing')).toBeNull()
      })

      it.each([
        [new Error('CHAT_MESSAGE_NOT_EDITED: NOT_CONFIRMED'), 'NOT_CONFIRMED'],
        [new Error('CHAT_MESSAGE_NOT_EDITED: PENDING'), 'PENDING'],
        [new Error('Network error'), 'OTHER'],
      ])('answers what the problem was, and changes nothing (%s)', async (failure, problem) => {
        serverChanges.mockRejectedValue(failure)
        mountThread()
        await arrive(page([1, 2, 3]))

        expect(await edit({ messageUuid: 'uuid-2', body: 'Neu' })).toBe(problem)

        expect(bubbleTexts()).toEqual(['message 1', 'message 2', 'message 3'])
        // The dialog says it; the bar has no change of its own to say anything about.
        expect(bar().props('editProblem')).toBe('')
      })

      it('lets the bar wait while the window’s change is on its way', async () => {
        let answer
        serverChanges.mockImplementation(
          () =>
            new Promise((resolve) => {
              answer = resolve
            }),
        )
        mountThread()
        await arrive(page([1, 2, 3]))

        const done = edit({ messageUuid: 'uuid-2', body: 'Neu' })
        await flushPromises()
        expect(bar().props('sending')).toBe(true)

        answer(changed(2, 'Neu'))
        await done
        await flushPromises()
        expect(bar().props('sending')).toBe(false)
      })
    })
  })

  /**
   * An answer to one particular message (Bernd, 09.10.2026): "Antworten" in the menu at a message
   * puts it over the bar, the next message goes out with its uuid, and the thread shows the
   * answered message as a quotation over the answer -- a press on it goes there, through older
   * pages where it has to.
   */
  describe('an answer to a message', () => {
    const status = () => wrapper.find('[data-test="chat-thread-sent"]')
    const rows = () => wrapper.findAll('[data-test="chat-bubble"]')
    const rowOf = (n) => rows().find((bubble) => bubble.attributes('data-key') === String(n))
    const strip = () => wrapper.find('[data-test="chat-compose-replying"]')
    const editStrip = () => wrapper.find('[data-test="chat-compose-editing"]')
    /** Which bubbles are ringed as the one the bar answers. */
    const answered = () => rows().map((row) => row.classes().includes('is-answered'))
    /** Which bubbles are ringed as the one a quotation led to. */
    const shown = () => rows().map((row) => row.classes().includes('is-shown'))
    const quoteOf = (n) => rowOf(n).find('[data-test="chat-bubble-quote"]')
    const quoteTextOf = (n) => rowOf(n).find('[data-test="chat-bubble-quote-text"]').text()

    /** An entry of the menu at message `n`, as a member presses it. */
    const press = async (n, entry) => {
      const row = rowOf(n)
      await row.find('[data-test="chat-bubble-more"]').trigger('click')
      await flushPromises()
      await row.find(`[data-test="chat-message-${entry}"]`).trigger('click')
      await flushPromises()
    }
    const pressReply = (n) => press(n, 'reply')

    /** A promise a test settles when it wants: the server's answer still out till then. */
    const deferred = () => {
      const settle = {}
      const promise = new Promise((resolve, reject) => Object.assign(settle, { resolve, reject }))
      return { promise, ...settle }
    }

    /** Message `n`, answering message `to` -- quoted as the server sends it with the answer. */
    const answer = (n, to, { excerpt = `message ${to}`, mine = to % 2 === 0, ...rest } = {}) => ({
      ...message(n),
      replyTo: {
        id: to,
        // In the other case than the page holds it: the server compares without regard to case.
        messageUuid: `UUID-${to}`,
        mine,
        excerpt,
        hasImage: false,
        senderUser: null,
        ...rest,
      },
    })
    const pageWith = (messages, { hasMore = false } = {}) => ({
      hasMore,
      mutedByMe: false,
      messages,
    })

    describe('written in the bar', () => {
      it('offers "Antworten" at every message, one’s own and the other one’s', async () => {
        mountThread()
        await arrive(page([1, 2]))

        for (const n of [1, 2]) {
          await rowOf(n).find('[data-test="chat-bubble-more"]').trigger('click')
          await flushPromises()
          expect(rowOf(n).find('[data-test="chat-message-reply"]').exists()).toBe(true)
        }
      })

      it('puts the message over the bar, rings it, and takes the keyboard into the field', async () => {
        mountThread(LENA, { attachTo: document.body })
        await arrive(page([1, 2, 3]))
        expect(strip().exists()).toBe(false)

        await pressReply(1)

        expect(strip().text()).toContain('chatThread.replyingTo {"name":"Lena"}')
        expect(strip().text()).toContain('message 1')
        expect(answered()).toEqual([true, false, false])
        expect(document.activeElement).toBe(field().element)
        // Nothing went out, and nothing was asked of the server for it.
        expect(serverSends).not.toHaveBeenCalled()
      })

      it('says "Deine Nachricht" where the message answered is one’s own', async () => {
        mountThread()
        await arrive(page([1, 2, 3]))

        await pressReply(2)

        expect(strip().text()).toContain('chatThread.replyingToOwn')
        expect(answered()).toEqual([false, true, false])
      })

      // The words answered stand on one line in the strip, whatever lines the message had.
      it('puts the words answered on one line', async () => {
        mountThread()
        const first = page([1, 2])
        first.messages[0] = { ...first.messages[0], body: 'Erste Zeile\n\n  zweite   Zeile ' }
        await arrive(first)

        await pressReply(1)

        expect(wrapper.find('[data-test="chat-compose-replying-text"]').text()).toBe(
          'Erste Zeile zweite Zeile',
        )
      })

      it('sends the next message with the uuid of the message it answers, and lets go of it', async () => {
        serverSends.mockResolvedValue({
          ...ownCopy(99, 'Ja, gern!'),
          ...answer(99, 1),
          body: 'Ja, gern!',
          mine: true,
        })
        mountThread()
        await arrive(page([1, 2, 3]))
        await pressReply(1)

        await write('Ja, gern!')

        expect(serverSends).toHaveBeenCalledWith({
          ref: { gradidoID: 'lena-id', communityUuid: 'home-uuid' },
          body: 'Ja, gern!',
          notify: 'NONE',
          replyTo: 'uuid-1',
        })
        expect(strip().exists()).toBe(false)
        expect(answered()).toEqual([false, false, false, false])
        // The copy hangs under the thread with its quotation.
        expect(quoteOf(99).exists()).toBe(true)
        expect(quoteTextOf(99)).toBe('message 1')
      })

      // Gegenprobe: a message that answers none carries no `replyTo` at all.
      it('sends every other message without a word about it', async () => {
        serverSends.mockResolvedValue(ownCopy(99, 'Hallo'))
        mountThread()
        await arrive(page([1, 2]))

        await write('Hallo')

        expect(serverSends.mock.calls[0][0]).not.toHaveProperty('replyTo')
      })

      // Only the message after "Antworten" answers: the one after it is an ordinary one again.
      it('answers with one message, not with every one after it', async () => {
        serverSends.mockResolvedValue(ownCopy(99, 'Ja'))
        mountThread()
        await arrive(page([1, 2]))
        await pressReply(1)
        await write('Ja')
        serverSends.mockClear()
        serverSends.mockResolvedValue(ownCopy(100, 'Und noch etwas'))

        await write('Und noch etwas')

        expect(serverSends.mock.calls[0][0]).not.toHaveProperty('replyTo')
      })

      it('lets go of the answer with the ✕, and the next message answers none', async () => {
        serverSends.mockResolvedValue(ownCopy(99, 'Hallo'))
        mountThread()
        await arrive(page([1, 2]))
        await pressReply(1)

        await wrapper.find('[data-test="chat-compose-reply-cancel"]').trigger('click')
        await flushPromises()

        expect(strip().exists()).toBe(false)
        expect(answered()).toEqual([false, false])
        await write('Hallo')
        expect(serverSends.mock.calls[0][0]).not.toHaveProperty('replyTo')
      })

      // "Antworten" at another message: that one is answered now.
      it('answers the message "Antworten" was pressed at last', async () => {
        serverSends.mockResolvedValue(ownCopy(99, 'Ja'))
        mountThread()
        await arrive(page([1, 2, 3]))
        await pressReply(1)

        await pressReply(3)

        expect(answered()).toEqual([false, false, true])
        await write('Ja')
        expect(serverSends.mock.calls[0][0].replyTo).toBe('uuid-3')
      })

      // A message that did not go through keeps what it answers, as the bar keeps its words.
      it('keeps the answer where the message did not go through', async () => {
        serverSends.mockRejectedValue(new Error('Network error'))
        mountThread()
        await arrive(page([1, 2]))
        await pressReply(1)

        await write('Ja, gern!')

        expect(strip().exists()).toBe(true)
        expect(answered()).toEqual([true, false])
        expect(field().element.value).toBe('Ja, gern!')
        // The second try goes out with it again.
        serverSends.mockReset()
        serverSends.mockResolvedValue(ownCopy(99, 'Ja, gern!'))
        await wrapper.find('[data-test="chat-compose-send"]').trigger('click')
        await flushPromises()
        expect(serverSends.mock.calls[0][0].replyTo).toBe('uuid-1')
        expect(strip().exists()).toBe(false)
      })

      /**
       * ⛔ What the member does while the message is on its way is not that message's to end
       * (skill null-bn): the answer that went out ends only the answer it went out with.
       */
      describe('while the message is on its way', () => {
        const sendAnswerTo = async (n) => {
          const out = deferred()
          serverSends.mockReturnValue(out.promise)
          await pressReply(n)
          await write('Ja')
          return out
        }

        it('keeps another message taken up meanwhile, for the next message', async () => {
          mountThread()
          await arrive(page([1, 2, 3]))
          const out = await sendAnswerTo(1)

          await pressReply(3)
          out.resolve(ownCopy(99, 'Ja'))
          await flushPromises()

          expect(strip().exists()).toBe(true)
          expect(strip().text()).toContain('message 3')
          expect(answered()).toEqual([false, false, true, false])
          expect(serverSends.mock.calls[0][0].replyTo).toBe('uuid-1')
        })

        // Let go and taken up anew -- the same message: a new answer, which the old one does not end.
        it('keeps the same message taken up anew meanwhile', async () => {
          mountThread()
          await arrive(page([1, 2, 3]))
          const out = await sendAnswerTo(1)

          await wrapper.find('[data-test="chat-compose-reply-cancel"]').trigger('click')
          await pressReply(1)
          out.resolve(ownCopy(99, 'Ja'))
          await flushPromises()

          expect(strip().exists()).toBe(true)
          expect(answered()).toEqual([true, false, false, false])
        })

        it('stays let go where the member let go meanwhile', async () => {
          mountThread()
          await arrive(page([1, 2, 3]))
          const out = await sendAnswerTo(1)

          await wrapper.find('[data-test="chat-compose-reply-cancel"]').trigger('click')
          out.resolve(ownCopy(99, 'Ja'))
          await flushPromises()

          expect(strip().exists()).toBe(false)
        })
      })

      /**
       * One thing at a time in the bar -- and beside a message being changed the answer is the one
       * that waits, with the words typed for it.
       */
      describe('beside a message being changed', () => {
        const saveStrip = async () => {
          await wrapper.find('[data-test="chat-compose-send"]').trigger('click')
          await flushPromises()
        }

        /**
         * ⛔ Not let go: the words typed for the answer come back when the changing is over, and
         * without the answer they would go out as a message that answers none, with nothing to
         * say so.
         */
        it('keeps the answer under "Bearbeiten", and shows it again with its words afterwards', async () => {
          serverSends.mockResolvedValue(ownCopy(99, 'ja gern'))
          mountThread()
          await arrive(page([1, 2, 3]))
          await pressReply(1)
          await field().setValue('ja gern')

          await press(2, 'edit')

          // One strip, one ring: the message being changed.
          expect(strip().exists()).toBe(false)
          expect(editStrip().exists()).toBe(true)
          expect(answered()).toEqual([false, false, false])
          expect(field().element.value).toBe('message 2')

          await wrapper.find('[data-test="chat-compose-edit-cancel"]').trigger('click')
          await flushPromises()

          expect(strip().text()).toContain('message 1')
          expect(answered()).toEqual([true, false, false])
          expect(field().element.value).toBe('ja gern')
          await saveStrip()
          expect(serverSends.mock.calls[0][0]).toMatchObject({ body: 'ja gern', replyTo: 'uuid-1' })
        })

        it('shows the answer again after a change that was saved', async () => {
          serverChanges.mockResolvedValue({
            ...message(2),
            body: 'neu',
            editedAt: '2026-09-22T11:00:00.000Z',
          })
          mountThread()
          await arrive(page([1, 2, 3]))
          await pressReply(1)
          await press(2, 'edit')
          await field().setValue('neu')

          await saveStrip()

          expect(editStrip().exists()).toBe(false)
          expect(strip().text()).toContain('message 1')
          expect(serverSends).not.toHaveBeenCalled()
        })

        it('lets go of the changing for "Antworten", and gives the bar back its words', async () => {
          mountThread()
          await arrive(page([1, 2, 3]))
          await field().setValue('angefangen')
          await press(2, 'edit')
          expect(field().element.value).toBe('message 2')

          await pressReply(1)

          expect(editStrip().exists()).toBe(false)
          expect(strip().exists()).toBe(true)
          expect(field().element.value).toBe('angefangen')
          expect(serverChanges).not.toHaveBeenCalled()
        })

        /**
         * ⛔ While the change is on its way it is not let go: one that did not go through keeps its
         * strip, its text and the reason -- the answer waits under it.
         */
        it('does not let go of a change that is on its way: a refused one keeps its text and says why', async () => {
          const out = deferred()
          serverChanges.mockReturnValue(out.promise)
          mountThread()
          await arrive(page([1, 2, 3]))
          await press(2, 'edit')
          await field().setValue('geändert')
          await saveStrip()

          await pressReply(1)
          out.reject(new Error('CHAT_MESSAGE_NOT_EDITED: NOT_CONFIRMED'))
          await flushPromises()

          expect(editStrip().exists()).toBe(true)
          expect(field().element.value).toBe('geändert')
          expect(wrapper.find('[data-test="chat-compose-edit-problem"]').exists()).toBe(true)
          expect(strip().exists()).toBe(false)
          // The answer waited: it stands once the changing is let go.
          await wrapper.find('[data-test="chat-compose-edit-cancel"]').trigger('click')
          await flushPromises()
          expect(strip().text()).toContain('message 1')
        })

        it('takes up the answer once a change on its way went through', async () => {
          const out = deferred()
          serverChanges.mockReturnValue(out.promise)
          mountThread()
          await arrive(page([1, 2, 3]))
          await press(2, 'edit')
          await field().setValue('geändert')
          await saveStrip()

          await pressReply(1)
          out.resolve({ ...message(2), body: 'geändert', editedAt: '2026-09-22T11:00:00.000Z' })
          await flushPromises()

          expect(editStrip().exists()).toBe(false)
          expect(strip().text()).toContain('message 1')
          expect(bubbleTexts()).toContain('geändert')
        })
      })
    })

    describe('quoted over the answer', () => {
      it('shows no quotation over a message that answers none', async () => {
        mountThread()
        await arrive(page([1, 2]))

        expect(wrapper.find('[data-test="chat-bubble-quote"]').exists()).toBe(false)
      })

      it('names who wrote the quoted message: the other one, or "Du"', async () => {
        mountThread()
        await arrive(pageWith([message(1), message(2), answer(3, 1), answer(4, 2)]))

        expect(rowOf(3).find('[data-test="chat-bubble-quote-name"]').text()).toBe('Lena')
        expect(rowOf(4).find('[data-test="chat-bubble-quote-name"]').text()).toBe('chatThread.you')
        // For the ear, before the name: these are not the message's own words.
        expect(quoteOf(3).find('.visually-hidden').text()).toBe('chatThread.quoteLead')
        expect(quoteOf(3).attributes('type')).toBe('button')
      })

      /**
       * From the message in the thread where the thread holds it -- found by its uuid whatever
       * the case --, so a change that came since the page did is in the quotation.
       */
      it('quotes the message as the thread holds it, also after it was changed', async () => {
        mountThread()
        await arrive(pageWith([message(1), message(2), answer(3, 1, { excerpt: 'as it was' })]))
        expect(quoteTextOf(3)).toBe('message 1')

        await beatChanges({
          ...message(1),
          body: 'Doch erst um elf',
          editedAt: '2026-09-22T11:00:00.000Z',
        })

        expect(quoteTextOf(3)).toBe('Doch erst um elf')
      })

      // The quoted message is on an older page: what the server sent with the answer stands.
      it('quotes what the server sent where the thread does not hold the message', async () => {
        mountThread()
        await arrive(
          pageWith([message(11), answer(12, 5, { excerpt: 'Vor   langer\nZeit' })], {
            hasMore: true,
          }),
        )

        expect(quoteTextOf(12)).toBe('Vor langer Zeit')
      })

      it('names a quoted picture, with its caption or with the word for one', async () => {
        mountThread()
        const picture = {
          ...message(1),
          body: '',
          images: [{ imageUuid: 'i', width: 4, height: 3 }],
        }
        await arrive(
          pageWith([
            picture,
            answer(3, 1),
            answer(4, 7, { excerpt: 'Unser Garten', hasImage: true }),
          ]),
        )

        // Held by the thread: read from the message itself.
        expect(quoteTextOf(3)).toBe('chatThread.imageReady')
        expect(quoteOf(3).find('.chat-bubble-quote-icon').exists()).toBe(true)
        // Not held: as the server says.
        expect(quoteTextOf(4)).toBe('Unser Garten')
        expect(quoteOf(4).find('.chat-bubble-quote-icon').exists()).toBe(true)
        // Gegenprobe: no sign beside words alone.
        wrapper.unmount()
        mountThread()
        await arrive(pageWith([message(1), answer(3, 1)]))
        expect(quoteOf(3).find('.chat-bubble-quote-icon').exists()).toBe(false)
      })

      // A press on the quotation is the quotation's: the message's menu stays shut.
      it('does not open the menu of the answer', async () => {
        mountThread()
        await arrive(pageWith([message(1), message(2), answer(3, 1)]))

        await quoteOf(3).trigger('click')
        await flushPromises()

        expect(wrapper.find('[data-test="chat-message-menu"]').exists()).toBe(false)
      })
    })

    describe('a press on the quotation', () => {
      it('goes to the quoted message where the thread holds it, and rings it', async () => {
        mountThread()
        await arrive(pageWith([message(1), message(2), answer(3, 1)], { hasMore: true }))

        await quoteOf(3).trigger('click')
        await flushPromises()

        expect(shown()).toEqual([true, false, false])
        expect(status().text()).toBe('chatThread.quoteShown')
        // On screen already: no page was asked for, and nothing is said to be missing.
        expect(server.fetchMore).not.toHaveBeenCalled()
        expect(toasts.error).toEqual([])
      })

      it('takes the ring off again after a moment', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        try {
          mountThread()
          await arrive(pageWith([message(1), message(2), answer(3, 1)]))
          await quoteOf(3).trigger('click')
          await flushPromises()
          expect(shown()).toEqual([true, false, false])

          // Not at once: just under the two seconds it still stands.
          vi.advanceTimersByTime(1999)
          await flushPromises()
          expect(shown()).toEqual([true, false, false])
          vi.advanceTimersByTime(1)
          await flushPromises()

          expect(shown()).toEqual([false, false, false])
        } finally {
          vi.useRealTimers()
        }
      })

      /**
       * The quoted message is on an older page: the pages before the one on screen are asked for,
       * one after the other, until it is there.
       */
      it('asks for older pages until the quoted message is there', async () => {
        mountThread()
        await arrive(pageWith([message(11), answer(12, 5)], { hasMore: true }))
        server.olderPages.push(
          page([8, 9, 10], { hasMore: true }),
          page([5, 6, 7], { hasMore: true }),
        )

        await quoteOf(12).trigger('click')
        await flushPromises()

        expect(server.fetchMore.mock.calls.map(([asked]) => asked.variables)).toEqual([
          { before: 11 },
          { before: 8 },
        ])
        expect(rows().map((row) => row.attributes('data-key'))).toEqual([
          '5',
          '6',
          '7',
          '8',
          '9',
          '10',
          '11',
          '12',
        ])
        expect(shown()).toEqual([true, false, false, false, false, false, false, false])
        expect(toasts.error).toEqual([])
        // No page more than it took.
        expect(server.fetchMore).toHaveBeenCalledTimes(2)
      })

      /**
       * ⛔ One's own message sent while the page is on its way is one more message at the OTHER
       * end: not the older page. Taken for it, the next round would ask for the same page again
       * and the thread would hold its messages twice.
       */
      it('does not take a message sent meanwhile for the older page', async () => {
        serverSends.mockResolvedValue(ownCopy(99, 'Zwischendurch'))
        mountThread()
        await arrive(pageWith([message(11), answer(12, 5)], { hasMore: true }))
        const gate = deferred()
        const older = page([5, 6, 7, 8, 9, 10])
        // As Apollo's `fetchMore` does it, measured in the probe (see the thread): the call
        // returns BEFORE the merged page is written.
        server.fetchMore.mockImplementationOnce(async ({ updateQuery }) => {
          await gate.promise
          setTimeout(() => {
            server.result.value = updateQuery(server.result.value, {
              fetchMoreResult: { chatMessagesWithMember: older },
            })
          }, 0)
          return { data: { chatMessagesWithMember: older } }
        })

        await quoteOf(12).trigger('click')
        await flushPromises()
        await write('Zwischendurch')
        gate.resolve()
        await new Promise((resolve) => setTimeout(resolve, 20))
        await flushPromises()

        expect(server.fetchMore).toHaveBeenCalledTimes(1)
        const keys = rows().map((row) => row.attributes('data-key'))
        expect(keys).toEqual(['5', '6', '7', '8', '9', '10', '11', '12', '99'])
        expect(rowOf(5).classes()).toContain('is-shown')
      })

      /**
       * ⛔ Between two members a message from before the oldest transfer the thread has waits
       * until the older transfers are in: held by the page, and not drawn. A press on its
       * quotation asks for those transfers -- and says nothing of a message shown before it is
       * (coderabbit, PR #4111).
       */
      it('brings the older transfers a held message waits behind, and rings it once it is drawn', async () => {
        bookingsAsked.mockImplementationOnce(async () =>
          bookingsPage([booking(8, { at: '2026-09-22T10:04:30.000Z' })], 26),
        )
        mountThread()
        await arrive(pageWith([message(1), message(2), { ...answer(5, 1), body: 'message 5' }]))
        // Held, and behind the horizon: no bubble for message 1.
        expect(rowOf(1)).toBeUndefined()
        expect(quoteOf(5).exists()).toBe(true)
        bookingsAsked.mockImplementationOnce(async () =>
          bookingsPage([booking(7, { at: '2026-09-22T10:00:30.000Z' })], 26),
        )

        await quoteOf(5).trigger('click')
        await flushPromises()

        expect(bookingsAsked).toHaveBeenLastCalledWith(
          expect.objectContaining({ variables: expect.objectContaining({ currentPage: 2 }) }),
        )
        expect(server.fetchMore).not.toHaveBeenCalled()
        expect(rowOf(1).classes()).toContain('is-shown')
        expect(status().text()).toBe('chatThread.quoteShown')
        expect(toasts.error).toEqual([])
      })

      // Where the older transfers do not come, the message is not drawn: said so, not "shown".
      it('says so where a held message stays behind transfers that did not come', async () => {
        bookingsAsked.mockImplementationOnce(async () =>
          bookingsPage([booking(8, { at: '2026-09-22T10:04:30.000Z' })], 26),
        )
        mountThread()
        await arrive(pageWith([message(1), message(2), { ...answer(5, 1), body: 'message 5' }]))
        bookingsAsked.mockImplementationOnce(async () => {
          throw new Error('Network error')
        })

        await quoteOf(5).trigger('click')
        await flushPromises()

        expect(toasts.error).toEqual(['chatThread.quoteNotShown'])
        expect(status().text()).toBe('')
        expect(rows().filter((row) => row.classes().includes('is-shown'))).toHaveLength(0)
      })

      it('says so where the quoted message is on no page', async () => {
        mountThread()
        await arrive(pageWith([message(11), answer(12, 5)], { hasMore: true }))
        // The last page there is, and the message is not on it.
        server.olderPages.push(page([6, 7, 8]))

        await quoteOf(12).trigger('click')
        await flushPromises()

        expect(toasts.error).toEqual(['chatThread.quoteNotShown'])
        expect(shown()).not.toContain(true)
        expect(status().text()).toBe('')
        expect(server.fetchMore).toHaveBeenCalledTimes(1)
      })

      it('says so where an older page did not come, and asks for no further one', async () => {
        mountThread()
        await arrive(pageWith([message(11), answer(12, 5)], { hasMore: true }))
        server.olderPages.push(new Error('Network error'), page([5, 6, 7]))

        await quoteOf(12).trigger('click')
        await flushPromises()

        expect(toasts.error).toEqual(['chatThread.quoteNotShown'])
        expect(server.fetchMore).toHaveBeenCalledTimes(1)
        expect(shown()).not.toContain(true)
      })

      /**
       * The ids are the order: a message that should be on the page on screen and is not there
       * is on no older page either. Nothing is asked for.
       */
      it('asks for no page where the quoted message would lie on the page on screen', async () => {
        mountThread()
        await arrive(pageWith([message(11), message(13), answer(14, 12)], { hasMore: true }))

        await quoteOf(14).trigger('click')
        await flushPromises()

        expect(server.fetchMore).not.toHaveBeenCalled()
        expect(toasts.error).toEqual(['chatThread.quoteNotShown'])
      })

      // And none where there are no older pages at all.
      it('asks for no page where there is none', async () => {
        mountThread()
        await arrive(pageWith([message(11), answer(12, 5)]))

        await quoteOf(12).trigger('click')
        await flushPromises()

        expect(server.fetchMore).not.toHaveBeenCalled()
        expect(toasts.error).toEqual(['chatThread.quoteNotShown'])
      })

      /**
       * ⛔ One search at a time, and its end only for the press it belongs to: a second quotation
       * pressed while a page is on its way takes over, and the first gives way once its page is
       * in -- no second ring, no line about a message not found.
       */
      it('gives way to a quotation pressed while its page is on its way', async () => {
        mountThread()
        await arrive(pageWith([message(11), answer(12, 5), answer(13, 11)], { hasMore: true }))
        const gate = deferred()
        server.gate = gate.promise
        // The page the first press waits for does not hold its message, and is the last.
        server.olderPages.push(page([8, 9, 10]))

        await quoteOf(12).trigger('click')
        await flushPromises()
        await quoteOf(13).trigger('click')
        await flushPromises()
        expect(rowOf(11).classes()).toContain('is-shown')

        gate.resolve()
        await flushPromises()

        expect(toasts.error).toEqual([])
        expect(rows().filter((row) => row.classes().includes('is-shown'))).toHaveLength(1)
        expect(rowOf(11).classes()).toContain('is-shown')
        expect(server.fetchMore).toHaveBeenCalledTimes(1)
      })

      // The window closed while the page was on its way: nothing is said, nothing thrown.
      it('does nothing for a thread that is gone', async () => {
        mountThread()
        await arrive(pageWith([message(11), answer(12, 5)], { hasMore: true }))
        const gate = deferred()
        server.gate = gate.promise
        server.olderPages.push(page([6, 7, 8]))
        await quoteOf(12).trigger('click')
        await flushPromises()

        wrapper.unmount()
        gate.resolve()
        await flushPromises()

        expect(toasts.error).toEqual([])
      })
    })
  })

  describe('what it tells the window', () => {
    // E-017: one question on opening answers the thread and the bell.
    it('says whether there is a conversation and whether it is muted, once the page is in', async () => {
      mountThread()
      expect(wrapper.emitted('chatConversation')).toBeUndefined()

      await arrive(page([1, 2], { mutedByMe: true }))

      expect(wrapper.emitted('chatConversation')).toEqual([
        [{ exists: true, mutedByMe: true, countsInMenu: true }],
      ])
    })

    it('says whether it counts in the menu', async () => {
      mountThread()
      await arrive(page([1, 2], { countsInMenu: false }))
      expect(wrapper.emitted('chatConversation')).toEqual([
        [{ exists: true, mutedByMe: false, countsInMenu: false }],
      ])
    })

    it('says there is none where nothing has been written, or the thread is out of reach', async () => {
      mountThread()
      await arrive(page([]))
      expect(wrapper.emitted('chatConversation')).toEqual([
        [{ exists: false, mutedByMe: false, countsInMenu: true }],
      ])
      wrapper.unmount()

      mountThread()
      server.error.value = new Error('Network error')
      server.loading.value = false
      await flushPromises()
      expect(wrapper.emitted('chatConversation')).toEqual([
        [{ exists: false, mutedByMe: false, countsInMenu: true }],
      ])
    })

    // The first message makes it exist -- and from then on the bell has something to mute.
    it('says so once the first message has made the conversation', async () => {
      serverSends.mockResolvedValue(ownCopy(99, 'Hallo'))
      mountThread()
      await arrive(page([]))

      await write('Hallo')

      expect(wrapper.emitted('chatConversation')).toEqual([
        [{ exists: false, mutedByMe: false, countsInMenu: true }],
        [{ exists: true, mutedByMe: false, countsInMenu: true }],
      ])
    })

    /**
     * ⛔ And nothing more after a message into a thread that exists: the window keeps the
     * bell itself once it knows, and the opening's `mutedByMe` told again after every message
     * would undo a bell the member has just switched.
     */
    it('does not repeat itself after a message into a thread that exists', async () => {
      serverSends.mockResolvedValue(ownCopy(99, 'Hallo'))
      mountThread()
      await arrive(page([1, 2]))

      await write('Hallo')

      expect(wrapper.emitted('chatConversation')).toHaveLength(1)
    })
  })

  /**
   * ⛔ The stand-ins above answer whatever is asked, so no test here could see a field missing
   * from the document (skill null-d). These two read the documents themselves: what the thread
   * reads off the page must be asked for, and the answer to a message sent must have the very
   * fields a message of the thread has -- it is hung into the same list and drawn by the same
   * bubble.
   */
  describe('the questions it sends', () => {
    const top = (document) =>
      document.definitions.find((definition) => definition.kind === 'OperationDefinition')
        .selectionSet.selections[0]
    // The fragment every document of a message spreads (`chatMessageFields`), as the loader
    // hands it over with each of them: spread out, so the shapes compared are the fields.
    const fragments = new Map(
      chatMessagesWithMemberQuery.definitions
        .filter((definition) => definition.kind === 'FragmentDefinition')
        .map((definition) => [definition.name.value, definition]),
    )
    const shape = (selectionSet) =>
      selectionSet.selections
        .map((field) => {
          if (field.kind === 'FragmentSpread') {
            return shape(fragments.get(field.name.value).selectionSet)
          }
          return field.selectionSet
            ? `${field.name.value}{${shape(field.selectionSet)}}`
            : field.name.value
        })
        .join(' ')

    /**
     * `$image`, nullable, of the input the server takes.
     */
    it('sends the picture as $image, of the input type the server takes', () => {
      const operation = sendChatMessage.definitions.find(
        (definition) => definition.kind === 'OperationDefinition',
      )
      const variable = operation.variableDefinitions.find(
        (definition) => definition.variable.name.value === 'image',
      )
      expect(variable.type.kind).toBe('NamedType')
      expect(variable.type.name.value).toBe('ChatImageInput')
      const argument = top(sendChatMessage).arguments.find((arg) => arg.name.value === 'image')
      expect(argument.value.kind).toBe('Variable')
      expect(argument.value.name.value).toBe('image')
    })

    // P7: every message names its picture -- what to fetch it by and its size, never the bytes.
    it('asks for the picture of a message by name and size, not for the picture', () => {
      expect(shape(messagesOf(chatMessagesWithMemberQuery).selectionSet)).toContain(
        'images{imageUuid width height}',
      )
    })

    it('asks the page for what the thread and the bell read', () => {
      const fields = top(chatMessagesWithMemberQuery).selectionSet.selections.map(
        (field) => field.name.value,
      )
      expect(fields).toEqual(
        expect.arrayContaining(['hasMore', 'mutedByMe', 'countsInMenu', 'messages']),
      )
    })

    const messagesOf = (document) =>
      top(document).selectionSet.selections.find((field) => field.name.value === 'messages')

    it('asks the answer to a message for the fields of a message of the thread', () => {
      const messages = messagesOf(chatMessagesWithMemberQuery)
      expect(shape(top(sendChatMessage).selectionSet)).toBe(shape(messages.selectionSet))
      // Gegenprobe: the shape is not empty on either side.
      expect(shape(messages.selectionSet)).toContain('deliveryState')
    })

    /**
     * ⛔ What became of the mail (E-034) is asked in all three: the page, the answer to a message
     * sent, and the beat's messages. An arrival is hung into the same list as the page's messages
     * (`takeWaitingArrivals`), so a field the beat did not ask for would be missing from a message
     * in the thread -- one's own copy from a second device would lose its envelope.
     */
    it('asks all three for what became of the mail, in the one shape of a message', () => {
      const thread = shape(messagesOf(chatMessagesWithMemberQuery).selectionSet)
      expect(thread.split(' ')).toContain('mailState')
      expect(shape(top(sendChatMessage).selectionSet)).toBe(thread)
      expect(shape(messagesOf(newChatMessagesSince).selectionSet)).toBe(thread)
    })
  })

  const code = (file) =>
    readFileSync(join(dirname(fileURLToPath(import.meta.url)), file), 'utf8')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '')

  /**
   * ⛔ No fixed height: P2b's `height: min(45vh, 30rem)` left a thread of one message at the
   * bottom of an empty box (E-031). The thread is as high as its messages, up to a cap, and
   * loading is a small box of its own. Only the stylesheet can say so -- jsdom lays nothing out.
   */
  it('is as high as its messages, up to a cap, and loads in a small box', () => {
    // The style module: every rule stands under the root's class, `.chat-thread :global(…)`.
    const style = code('ChatThread.module.scss')
    const rule = (selector) =>
      style.match(new RegExp(`\\n\\.chat-thread :global\\(${selector}\\)\\s*\\{([^}]*)\\}`))?.[1] ??
      ''

    expect(rule('\\.chat-thread-box')).not.toMatch(/(^|[^-])height:/)
    expect(rule('\\.chat-thread-scroll')).toMatch(/max-height:\s*min\(45dvh,\s*30rem\)/)
    expect(rule('\\.chat-thread-loading')).toMatch(/height:\s*4rem/)
  })

  /**
   * ⛔ Every opening asks the server (`network-only`). Every spec replaces Apollo, so only the
   * source can say the option is there -- read with the comments taken out, because the
   * comment beside it names the same words and would keep this green after a deletion.
   */
  it('asks fresh on every opening -- network-only, in the code and not only in a comment', () => {
    const source = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), 'ChatThread.tsx'),
      'utf8',
    )
    const code = source
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '')

    expect(code.match(/fetchPolicy:\s*'network-only'/g)).toHaveLength(1)
    // Gegenprobe on the stripping: the words stand in a comment as well, and are fewer once
    // the comments are gone.
    expect(source.match(/network-only/g).length).toBeGreaterThan(code.match(/network-only/g).length)
  })
})

/**
 * Reactions to messages (Bernd, 11.10.2026): an emoji pressed in a message's menu goes to the
 * server as the member's reaction -- or as its taking back --, and the reactions of the answer,
 * and of the beat's messages, go into the page.
 */
describe('ChatThread, the reactions to messages', () => {
  let wrapper

  const THUMB = '👍'
  const HEART = '❤️'
  const ELSEWHERE = { communityUuid: 'other-uuid', gradidoID: 'lena-id' }

  const mountThread = (member = LENA) => {
    wrapper = mount(ChatThread, {
      props: { member, alias: 'Lena' },
      global: { stubs: { BModal: true } },
    })
    return wrapper
  }
  const arrive = async (answer) => {
    server.result.value = { chatMessagesWithMember: answer }
    server.loading.value = false
    await flushPromises()
  }
  const bubbleOf = (n) =>
    wrapper
      .findAllComponents({ name: 'ChatBubble' })
      .find((bubble) => bubble.props('message').id === n)
  const held = (n) => server.result.value.chatMessagesWithMember.messages.find((m) => m.id === n)
  /** The message as the server answers it once its reactions changed. */
  const reacted = (n, reactions, reactedAt = '2026-10-11T06:30:00.000Z', extra = {}) => ({
    ...message(n),
    reactions,
    reactedAt,
    ...extra,
  })
  const status = () => wrapper.find('[data-test="chat-thread-sent"]')

  afterEach(() => {
    wrapper?.unmount()
    markRead.mockClear()
    serverReacts.mockReset()
    delete storeState.communityUuid
    toasts.success.length = 0
    toasts.error.length = 0
    beat.pollNow.mockClear()
  })

  describe('where they are offered', () => {
    it('with a person of this community, and where no community is named', async () => {
      storeState.communityUuid = 'home-uuid'
      mountThread(LENA)
      await arrive(page([1, 2]))
      expect(bubbleOf(1).props('canReact')).toBe(true)
      wrapper.unmount()

      mountThread({ communityUuid: null, gradidoID: 'lena-id' })
      await arrive(page([1, 2]))
      expect(bubbleOf(1).props('canReact')).toBe(true)
      wrapper.unmount()

      // Written in another case, it is the same community.
      mountThread({ communityUuid: 'HOME-UUID', gradidoID: 'lena-id' })
      await arrive(page([1, 2]))
      expect(bubbleOf(2).props('canReact')).toBe(true)
    })

    // ⛔ Their server holds a copy of every message, and a reaction has no way there yet.
    it('not with a person of another community -- and nothing is sent for a press that came all the same', async () => {
      storeState.communityUuid = 'home-uuid'
      mountThread(ELSEWHERE)
      await arrive(page([1, 2]))

      expect(bubbleOf(1).props('canReact')).toBe(false)
      await bubbleOf(1).vm.$emit('react', { message: message(1), emoji: THUMB })
      await flushPromises()
      expect(serverReacts).not.toHaveBeenCalled()
    })
  })

  describe('a press on an emoji', () => {
    it('sends the reaction by the message’s uuid, past the cache, and takes the answer’s reactions into the page', async () => {
      mountThread()
      await arrive(page([1, 2]))
      serverReacts.mockResolvedValue(reacted(1, [{ emoji: THUMB, count: 1, mine: true }]))

      await bubbleOf(1).vm.$emit('react', { message: held(1), emoji: THUMB })
      await flushPromises()

      expect(serverReacts.mock.calls).toEqual([
        [{ messageUuid: 'uuid-1', emoji: THUMB }, { fetchPolicy: 'no-cache' }],
      ])
      expect(held(1).reactions).toEqual([{ emoji: THUMB, count: 1, mine: true }])
      expect(held(1).reactedAt).toBe('2026-10-11T06:30:00.000Z')
      expect(bubbleOf(1).props('message').reactions).toEqual([
        { emoji: THUMB, count: 1, mine: true },
      ])
      // The other message is left as it was.
      expect(held(2).reactions).toBeUndefined()
      expect(status().text()).toBe(`chatThread.reacted ${JSON.stringify({ emoji: THUMB })}`)
    })

    // ⛔ The same emoji again takes it back: read off the message as the PAGE holds it now.
    it('takes the reaction back where the emoji is the member’s own already', async () => {
      mountThread()
      await arrive(page([1, 2]))
      serverReacts.mockResolvedValueOnce(reacted(1, [{ emoji: THUMB, count: 1, mine: true }]))
      // The bubble hands up the message it was drawn from -- a moment older than the page.
      const asDrawn = held(1)
      await bubbleOf(1).vm.$emit('react', { message: asDrawn, emoji: THUMB })
      await flushPromises()

      serverReacts.mockResolvedValueOnce(reacted(1, [], '2026-10-11T06:31:00.000Z'))
      await bubbleOf(1).vm.$emit('react', { message: asDrawn, emoji: THUMB })
      await flushPromises()

      expect(serverReacts.mock.calls.map(([variables]) => variables)).toEqual([
        { messageUuid: 'uuid-1', emoji: THUMB },
        { messageUuid: 'uuid-1', emoji: null },
      ])
      expect(held(1).reactions).toEqual([])
      expect(status().text()).toBe('chatThread.reactionTakenBack')
    })

    it('sends another emoji as it is: the server puts it in the place of the one before', async () => {
      mountThread()
      await arrive({
        ...page([1, 2]),
        messages: [reacted(1, [{ emoji: THUMB, count: 1, mine: true }]), message(2)],
      })
      serverReacts.mockResolvedValue(
        reacted(1, [{ emoji: HEART, count: 1, mine: true }], '2026-10-11T06:32:00.000Z'),
      )

      await bubbleOf(1).vm.$emit('react', { message: held(1), emoji: HEART })
      await flushPromises()

      expect(serverReacts.mock.calls[0][0]).toEqual({ messageUuid: 'uuid-1', emoji: HEART })
      expect(held(1).reactions).toEqual([{ emoji: HEART, count: 1, mine: true }])
    })

    // ⛔ One at a time for a message: a second press is read off a state about to change.
    it('passes over a second press at the same message while the first is on its way', async () => {
      mountThread()
      await arrive(page([1, 2]))
      // Every question stays on its way until the test answers it, by its message.
      const answers = new Map()
      serverReacts.mockImplementation(
        ({ messageUuid }) => new Promise((resolve) => answers.set(messageUuid, resolve)),
      )

      await bubbleOf(1).vm.$emit('react', { message: held(1), emoji: THUMB })
      await bubbleOf(1).vm.$emit('react', { message: held(1), emoji: THUMB })
      // Another message is its own matter.
      await bubbleOf(2).vm.$emit('react', { message: held(2), emoji: HEART })
      await flushPromises()
      expect(serverReacts.mock.calls.map(([variables]) => variables.messageUuid)).toEqual([
        'uuid-1',
        'uuid-2',
      ])

      answers.get('uuid-1')(reacted(1, [{ emoji: THUMB, count: 1, mine: true }]))
      await flushPromises()
      // And once it is in, the next press counts again.
      serverReacts.mockResolvedValue(reacted(1, [], '2026-10-11T06:31:00.000Z'))
      await bubbleOf(1).vm.$emit('react', { message: held(1), emoji: THUMB })
      await flushPromises()
      expect(serverReacts).toHaveBeenCalledTimes(3)
      expect(serverReacts.mock.calls[2][0]).toEqual({ messageUuid: 'uuid-1', emoji: null })
    })

    /**
     * ⛔ No press is dropped without a sign (S5 of the second reading, 11.10.2026): while a
     * reaction to a message is on its way, the thread says so to that message's bubble, whose
     * menu then takes no press on an emoji -- and to no other bubble.
     */
    it('tells the message’s bubble that a reaction is on its way, until the answer is in', async () => {
      mountThread()
      await arrive(page([1, 2]))
      let answer
      serverReacts.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
      expect(bubbleOf(1).props('reactionUnderway')).toBe(false)

      await bubbleOf(1).vm.$emit('react', { message: held(1), emoji: THUMB })
      await flushPromises()

      expect(bubbleOf(1).props('reactionUnderway')).toBe(true)
      expect(bubbleOf(2).props('reactionUnderway')).toBe(false)

      answer(reacted(1, [{ emoji: THUMB, count: 1, mine: true }]))
      await flushPromises()

      expect(bubbleOf(1).props('reactionUnderway')).toBe(false)
    })

    it('tells it no longer once the reaction was refused', async () => {
      mountThread()
      await arrive(page([1, 2]))
      let refuse
      serverReacts.mockImplementation(() => new Promise((_resolve, reject) => (refuse = reject)))

      await bubbleOf(1).vm.$emit('react', { message: held(1), emoji: THUMB })
      await flushPromises()
      expect(bubbleOf(1).props('reactionUnderway')).toBe(true)

      refuse(new Error('CHAT_REACTION_NOT_SET: NOT_STORED'))
      await flushPromises()

      expect(bubbleOf(1).props('reactionUnderway')).toBe(false)
      expect(toasts.error).toEqual(['chatThread.reactionFailed'])
    })

    // A window closed while the answer was on its way: what failed is still said -- the reaction
    // the member pressed is not there --, and nothing breaks where nobody is left to listen.
    it('still says that a reaction was not saved when the thread is gone by then', async () => {
      mountThread()
      await arrive(page([1, 2]))
      let refuse
      serverReacts.mockImplementation(() => new Promise((_resolve, reject) => (refuse = reject)))
      await bubbleOf(1).vm.$emit('react', { message: held(1), emoji: THUMB })
      await flushPromises()

      wrapper.unmount()
      refuse(new Error('Network error'))
      await flushPromises()

      expect(toasts.error).toEqual(['chatThread.reactionFailed'])
      wrapper = null
    })

    it('says so where the reaction was not saved, changes nothing, and lets the next press through', async () => {
      mountThread()
      await arrive(page([1, 2]))
      serverReacts.mockRejectedValueOnce(new Error('CHAT_REACTION_NOT_SET: NOT_STORED'))

      await bubbleOf(1).vm.$emit('react', { message: held(1), emoji: THUMB })
      await flushPromises()

      expect(toasts.error).toEqual(['chatThread.reactionFailed'])
      expect(held(1).reactions).toBeUndefined()
      expect(status().text()).toBe('')

      // An answer without a message is a failure as well.
      serverReacts.mockResolvedValueOnce(null)
      await bubbleOf(1).vm.$emit('react', { message: held(1), emoji: THUMB })
      await flushPromises()
      expect(toasts.error).toEqual(['chatThread.reactionFailed', 'chatThread.reactionFailed'])
      expect(serverReacts).toHaveBeenCalledTimes(2)
    })

    it('sends nothing for a message the server has not filed', async () => {
      mountThread()
      await arrive(page([1, 2]))

      await bubbleOf(1).vm.$emit('react', {
        message: { ...message(1), messageUuid: null },
        emoji: THUMB,
      })
      await flushPromises()

      expect(serverReacts).not.toHaveBeenCalled()
    })
  })

  describe('what the beat brings', () => {
    it('takes the reactions of a message it holds, and leaves its words alone', async () => {
      mountThread()
      await arrive(page([1, 2]))

      // The beat's copy carries an older text: reactions go by a clock of their own.
      await beatReacts(
        reacted(2, [{ emoji: HEART, count: 2, mine: false }], '2026-10-11T06:30:00.000Z', {
          body: 'an earlier text',
        }),
        reacted(99, [{ emoji: THUMB, count: 1, mine: false }]),
      )

      expect(held(2).reactions).toEqual([{ emoji: HEART, count: 2, mine: false }])
      expect(held(2).body).toBe('message 2')
      expect(bubbleOf(2).props('message').reactions).toEqual([
        { emoji: HEART, count: 2, mine: false },
      ])
      // A message this thread does not hold is passed over, and nothing is announced.
      expect(server.result.value.chatMessagesWithMember.messages.map((m) => m.id)).toEqual([1, 2])
      expect(status().text()).toBe('')
    })

    // ⛔ Two answers can pass each other: the beat read the message before the member's own
    // reaction and comes in after that reaction's answer.
    it('never puts an earlier state over a later one', async () => {
      mountThread()
      await arrive(page([1, 2]))
      serverReacts.mockResolvedValue(
        reacted(1, [{ emoji: THUMB, count: 1, mine: true }], '2026-10-11T06:30:05.000Z'),
      )
      await bubbleOf(1).vm.$emit('react', { message: held(1), emoji: THUMB })
      await flushPromises()

      await beatReacts(reacted(1, [], '2026-10-11T06:30:01.000Z'))
      expect(held(1).reactions).toEqual([{ emoji: THUMB, count: 1, mine: true }])

      // A later one is taken.
      await beatReacts(
        reacted(
          1,
          [
            { emoji: THUMB, count: 1, mine: true },
            { emoji: HEART, count: 1, mine: false },
          ],
          '2026-10-11T06:30:09.000Z',
        ),
      )
      expect(held(1).reactions).toHaveLength(2)
    })

    it('writes nothing where the beat brings the state the page holds already', async () => {
      mountThread()
      await arrive(page([1, 2]))
      await beatReacts(reacted(1, [{ emoji: THUMB, count: 1, mine: false }]))
      const before = server.result.value

      await beatReacts(reacted(1, [{ emoji: THUMB, count: 1, mine: false }]))

      expect(server.result.value).toBe(before)
    })

    // The page may have left the server before the reaction: what comes meanwhile waits for it.
    it('holds what comes while the first page is on its way, and takes it when the page is in', async () => {
      mountThread()
      await beatReacts(reacted(2, [{ emoji: HEART, count: 1, mine: false }]))
      // A second beat before the page is in: what the first one brought is not forgotten for it.
      await beatReacts(reacted(1, [{ emoji: THUMB, count: 2, mine: true }]))

      await arrive(page([1, 2]))

      expect(held(2).reactions).toEqual([{ emoji: HEART, count: 1, mine: false }])
      expect(held(1).reactions).toEqual([{ emoji: THUMB, count: 2, mine: true }])
    })

    /**
     * ⛔ Not while an older page is on its way, as for a changed text: the reader's place is put
     * back by the next change of the thread after "load older", and reactions written in between
     * would be that change -- the page would then throw the reader to its top.
     */
    it('holds what comes while an older page is on its way, and keeps the reader’s place', async () => {
      mountThread()
      await arrive(page([6, 7, 8, 9, 10, 11, 12, 13, 14, 15], { hasMore: true }))
      const box = wrapper.find('[data-test="chat-thread-log"]').element
      box.scrollTop = 0
      server.olderPages.push(page([1, 2, 3, 4, 5], { hasMore: true }))
      let letGo
      server.gate = new Promise((resolve) => {
        letGo = resolve
      })
      await wrapper.find('[data-test="chat-thread-older"]').trigger('click')

      await beatReacts(reacted(7, [{ emoji: THUMB, count: 1, mine: false }]))
      expect(held(7).reactions ?? []).toEqual([])

      letGo()
      await flushPromises()

      // As without the reaction: 15 bubbles, and what was at the top is at the top.
      expect(box.scrollHeight).toBe(600)
      expect(box.scrollTop).toBe(200)
      expect(held(7).reactions).toEqual([{ emoji: THUMB, count: 1, mine: false }])
    })

    it('keeps a later state of the reactions where a changed text comes with an earlier one', async () => {
      mountThread()
      await arrive(page([1, 2]))
      await beatReacts(
        reacted(2, [{ emoji: HEART, count: 1, mine: false }], '2026-10-11T06:30:09.000Z'),
      )

      // The change of the text left the server before the reaction.
      await beatChanges({
        ...message(2),
        body: 'message 2, changed',
        editedAt: '2026-10-11T06:30:08.000Z',
        reactions: [],
        reactedAt: null,
      })

      expect(held(2).body).toBe('message 2, changed')
      expect(held(2).reactions).toEqual([{ emoji: HEART, count: 1, mine: false }])
      expect(held(2).reactedAt).toBe('2026-10-11T06:30:09.000Z')
    })

    it('listens while it is there, and no longer once it is gone', async () => {
      const before = beat.reactedListeners.size
      mountThread()
      await arrive(page([1, 2]))
      expect(beat.reactedListeners.size).toBe(before + 1)

      wrapper.unmount()
      expect(beat.reactedListeners.size).toBe(before)
    })
  })
})

/**
 * The reaction to a transfer (Bernd, 11.10.2026): the emoji its recipient answered it with
 * stands at the booking's bubble, for both of the two, and the recipient sets it there -- by the
 * booking list's rule, not by the chat's: the server says with the booking whether the member
 * may, and the reaction goes by the id of their own booking.
 */
describe('ChatThread, the reaction to a transfer', () => {
  let wrapper

  const THUMB = '👍'
  const HEART = '❤️'
  const AT = '2026-09-22T10:01:30.000Z'
  const LATER = '2026-09-22T10:04:30.000Z'
  /** What the member received from Lena, and may react to; and what they sent her. */
  const received = (n, extra = {}) => ({
    ...booking(n, { at: AT }),
    reaction: null,
    canReact: true,
    ...extra,
  })
  const sent = (n, extra = {}) => ({
    ...booking(n, { at: LATER, sent: true }),
    reaction: null,
    canReact: false,
    ...extra,
  })

  const mountThread = (member = LENA) => {
    wrapper = mount(ChatThread, {
      props: { member, alias: 'Lena' },
      global: { stubs: { BModal: true } },
    })
    return wrapper
  }
  const arriveWith = async (...bookings) => {
    bookingsAsked.mockImplementation(async () => bookingsPage(bookings))
    mountThread()
    server.result.value = { chatMessagesWithMember: page([1, 2, 3, 4, 5]) }
    server.loading.value = false
    await flushPromises()
  }
  const bubbleOf = (transactionId) =>
    wrapper
      .findAllComponents({ name: 'ChatBubble' })
      .find((bubble) => bubble.props('message').transactionId === transactionId)
  const drawn = (transactionId) => bubbleOf(transactionId).props('message')
  const press = async (transactionId, emoji) => {
    await bubbleOf(transactionId).vm.$emit('react', { message: drawn(transactionId), emoji })
    await flushPromises()
  }
  const status = () => wrapper.find('[data-test="chat-thread-sent"]')

  afterEach(() => {
    wrapper?.unmount()
    markRead.mockClear()
    bookingsAsked.mockReset()
    noBookings()
    bookingReacts.mockReset()
    bookingReactsAsAsked()
    serverReacts.mockReset()
    delete storeState.communityUuid
    toasts.success.length = 0
    toasts.error.length = 0
    beat.pollNow.mockClear()
  })

  describe('at the bubble', () => {
    it('hands the booking’s reaction on in the shape a message’s have: the recipient’s own, the sender’s the other person’s', async () => {
      await arriveWith(sent(8, { reaction: HEART }), received(7, { reaction: THUMB }))

      expect(drawn(7).reactions).toEqual([{ emoji: THUMB, count: 1, mine: true }])
      expect(drawn(8).reactions).toEqual([{ emoji: HEART, count: 1, mine: false }])
    })

    it('hands on none for a transfer nobody reacted to, and for a server that says nothing of it', async () => {
      const { reaction: _reaction, canReact: _canReact, ...older } = received(9)
      await arriveWith(sent(8), received(7), { ...older, balanceDate: '2026-09-22T10:00:10.000Z' })

      expect(drawn(7).reactions).toEqual([])
      expect(drawn(8).reactions).toEqual([])
      expect(drawn(9).reactions).toEqual([])
      expect(drawn(9).canReact).toBe(false)
    })

    // ⛔ The server's word, as it came with the booking -- and nothing but a plain yes.
    it('says the member may react where the booking says so, and nowhere else', async () => {
      await arriveWith(sent(8), received(7), {
        ...received(6, { canReact: 'yes' }),
        balanceDate: '2026-09-22T10:00:10.000Z',
      })

      expect(drawn(7).canReact).toBe(true)
      expect(drawn(8).canReact).toBe(false)
      expect(drawn(6).canReact).toBe(false)
    })

    // Not the thread's word about its messages: with a person of another community no message
    // gets a reaction, and the booking says of itself what goes.
    it('does not go by what the thread offers for its messages', async () => {
      storeState.communityUuid = 'home-uuid'
      bookingsAsked.mockImplementation(async () => bookingsPage([received(7)]))
      mountThread({ communityUuid: 'other-uuid', gradidoID: 'lena-id' })
      server.result.value = { chatMessagesWithMember: page([1, 2]) }
      server.loading.value = false
      await flushPromises()

      const message = wrapper
        .findAllComponents({ name: 'ChatBubble' })
        .find((bubble) => bubble.props('message').id === 1)
      expect(message.props('canReact')).toBe(false)
      expect(drawn(7).canReact).toBe(true)
    })
  })

  describe('a press on an emoji', () => {
    it('sends the reaction by the id of the booking, past the cache -- and not as a reaction to a message', async () => {
      await arriveWith(sent(8), received(7))

      await press(7, THUMB)

      expect(bookingReacts.mock.calls).toEqual([
        [
          {
            mutation: setTransactionReaction,
            variables: { transactionId: 7, emoji: THUMB },
            fetchPolicy: 'no-cache',
          },
        ],
      ])
      expect(serverReacts).not.toHaveBeenCalled()
    })

    it('shows it at the bubble, and says so in the thread', async () => {
      await arriveWith(sent(8), received(7))

      await press(7, THUMB)

      expect(drawn(7).reactions).toEqual([{ emoji: THUMB, count: 1, mine: true }])
      // The other transfer is left as it was.
      expect(drawn(8).reactions).toEqual([])
      expect(status().text()).toBe(`chatThread.reacted ${JSON.stringify({ emoji: THUMB })}`)
      expect(toasts.error).toEqual([])
    })

    // ⛔ Read off the booking as the conversation holds it NOW: the bubble's message may be a
    // moment older.
    it('takes the reaction back where the emoji is the booking’s already', async () => {
      await arriveWith(received(7))
      const asDrawn = drawn(7)
      await press(7, THUMB)

      await bubbleOf(7).vm.$emit('react', { message: asDrawn, emoji: THUMB })
      await flushPromises()

      expect(bookingReacts.mock.calls.map(([asked]) => asked.variables)).toEqual([
        { transactionId: 7, emoji: THUMB },
        { transactionId: 7, emoji: null },
      ])
      expect(drawn(7).reactions).toEqual([])
      expect(status().text()).toBe('chatThread.reactionTakenBack')
    })

    it('sends another emoji as it is, and shows that one', async () => {
      await arriveWith(received(7, { reaction: THUMB }))

      await press(7, HEART)

      expect(bookingReacts.mock.calls[0][0].variables).toEqual({ transactionId: 7, emoji: HEART })
      expect(drawn(7).reactions).toEqual([{ emoji: HEART, count: 1, mine: true }])
    })

    // The server's word counts, not what was pressed.
    it('shows and says what the server answered', async () => {
      await arriveWith(received(7))
      bookingReacts.mockImplementation(async () => ({ data: { setTransactionReaction: HEART } }))

      await press(7, THUMB)

      expect(drawn(7).reactions).toEqual([{ emoji: HEART, count: 1, mine: true }])
      expect(status().text()).toBe(`chatThread.reacted ${JSON.stringify({ emoji: HEART })}`)
    })

    // ⛔ Only the recipient reacts: a press that came all the same sends nothing.
    it('sends nothing for a transfer the member sent', async () => {
      await arriveWith(sent(8, { reaction: HEART }), received(7))

      await press(8, HEART)

      expect(bookingReacts).not.toHaveBeenCalled()
      expect(drawn(8).reactions).toEqual([{ emoji: HEART, count: 1, mine: false }])
      expect(status().text()).toBe('')
      expect(toasts.error).toEqual([])
    })

    it('sends nothing for a transfer the conversation does not hold', async () => {
      await arriveWith(received(7))

      await bubbleOf(7).vm.$emit('react', {
        message: { ...drawn(7), transactionId: 999 },
        emoji: THUMB,
      })
      await flushPromises()

      expect(bookingReacts).not.toHaveBeenCalled()
    })

    describe('while the reaction is on its way', () => {
      const waiting = () => {
        const answers = []
        bookingReacts.mockImplementation(
          () => new Promise((resolve, reject) => answers.push({ resolve, reject })),
        )
        return answers
      }

      it('says so to the bubble of that transfer, and to no other', async () => {
        await arriveWith(sent(8), received(7), {
          ...received(6),
          balanceDate: '2026-09-22T10:00:10.000Z',
        })
        const answers = waiting()

        await press(7, THUMB)
        expect(bubbleOf(7).props('reactionUnderway')).toBe(true)
        expect(bubbleOf(6).props('reactionUnderway')).toBe(false)
        expect(bubbleOf(8).props('reactionUnderway')).toBe(false)
        // Nothing is shown before the server has answered.
        expect(drawn(7).reactions).toEqual([])

        answers[0].resolve({ data: { setTransactionReaction: THUMB } })
        await flushPromises()
        expect(bubbleOf(7).props('reactionUnderway')).toBe(false)
        expect(drawn(7).reactions).toEqual([{ emoji: THUMB, count: 1, mine: true }])
      })

      // ⛔ A second press would be read off a state that is about to change.
      it('passes over a second press at the same transfer, and takes one at another', async () => {
        await arriveWith(received(7), {
          ...received(6),
          balanceDate: '2026-09-22T10:00:10.000Z',
        })
        const answers = waiting()

        await press(7, THUMB)
        await press(7, THUMB)
        await press(6, HEART)

        expect(bookingReacts.mock.calls.map(([asked]) => asked.variables)).toEqual([
          { transactionId: 7, emoji: THUMB },
          { transactionId: 6, emoji: HEART },
        ])
        answers[0].resolve({ data: { setTransactionReaction: THUMB } })
        answers[1].resolve({ data: { setTransactionReaction: HEART } })
        await flushPromises()
        expect(drawn(7).reactions).toEqual([{ emoji: THUMB, count: 1, mine: true }])
        expect(drawn(6).reactions).toEqual([{ emoji: HEART, count: 1, mine: true }])
      })

      // A message's own way is another matter: by its uuid, with a state of its own.
      it('does not hold a message’s reaction back, nor a message’s a transfer’s', async () => {
        await arriveWith(received(7))
        const answers = waiting()
        serverReacts.mockImplementation(() => new Promise(() => {}))
        const message = wrapper
          .findAllComponents({ name: 'ChatBubble' })
          .find((bubble) => bubble.props('message').id === 1)

        await message.vm.$emit('react', { message: message.props('message'), emoji: THUMB })
        await press(7, THUMB)

        expect(serverReacts).toHaveBeenCalledTimes(1)
        expect(bookingReacts).toHaveBeenCalledTimes(1)
        expect(message.props('reactionUnderway')).toBe(true)
        expect(bubbleOf(7).props('reactionUnderway')).toBe(true)

        // Which bookings are on their way is held for the whole wallet: the answer lets go.
        answers[0].resolve({ data: { setTransactionReaction: THUMB } })
        await flushPromises()
        expect(bubbleOf(7).props('reactionUnderway')).toBe(false)
        expect(message.props('reactionUnderway')).toBe(true)
      })

      // A window closed while the answer was on its way: the reaction is set all the same, and
      // whoever else holds the booking -- the list under the window -- is told.
      it('tells whoever else holds the booking when the thread is gone by then, and calls nothing a failure', async () => {
        await arriveWith(received(7))
        const answers = waiting()
        const heard = []
        const stop = onTransactionReaction((said) => heard.push(said))

        await press(7, THUMB)
        wrapper.unmount()
        wrapper = null
        answers[0].resolve({ data: { setTransactionReaction: THUMB } })
        await flushPromises()

        expect(heard).toEqual([{ transactionId: 7, reaction: THUMB }])
        expect(toasts.error).toEqual([])
        stop()
      })

      // What failed is still said -- the reaction the member pressed is not there.
      it('still says that the reaction was not saved when the thread is gone by then', async () => {
        await arriveWith(received(7))
        const answers = waiting()

        await press(7, THUMB)
        wrapper.unmount()
        wrapper = null
        answers[0].reject(new Error('Network error'))
        await flushPromises()

        expect(toasts.error).toEqual(['chatThread.reactionFailed'])
      })
    })

    /**
     * ⛔ Not while an older page is on its way, as for a reaction to a message: the reader's
     * place is put back by the next change of the thread after "load older", and a transfer's
     * reaction written in between would be that change -- the page would then land with nobody
     * keeping the place (second reading, 11.10.2026).
     */
    describe('while an older page is on its way', () => {
      const WITHIN = '2026-09-22T10:08:30.000Z'
      /** Ten messages with older ones behind them, a transfer among them, the reader at the top. */
      const withOlderPageOnItsWay = async (olderAnswer) => {
        bookingsAsked.mockImplementation(async () =>
          bookingsPage([{ ...received(7), balanceDate: WITHIN }]),
        )
        mountThread()
        server.result.value = {
          chatMessagesWithMember: page([6, 7, 8, 9, 10, 11, 12, 13, 14, 15], { hasMore: true }),
        }
        server.loading.value = false
        await flushPromises()
        const box = wrapper.find('[data-test="chat-thread-log"]').element
        box.scrollTop = 0
        server.olderPages.push(olderAnswer)
        let letGo
        server.gate = new Promise((resolve) => {
          letGo = resolve
        })
        await wrapper.find('[data-test="chat-thread-older"]').trigger('click')
        return { box, letGo }
      }

      it('holds the reaction, and the reader keeps their place when the page lands', async () => {
        const { box, letGo } = await withOlderPageOnItsWay(page([1, 2, 3, 4, 5], { hasMore: true }))
        // Eleven bubbles: ten messages and the transfer.
        expect(box.scrollHeight).toBe(440)

        await press(7, THUMB)
        // The server was asked and has answered; the bubble waits for the page.
        expect(bookingReacts).toHaveBeenCalledTimes(1)
        expect(bubbleOf(7).props('reactionUnderway')).toBe(false)
        expect(drawn(7).reactions).toEqual([])

        letGo()
        await flushPromises()

        // As without the reaction: sixteen bubbles, and what was at the top is at the top.
        expect(box.scrollHeight).toBe(640)
        expect(box.scrollTop).toBe(200)
        expect(drawn(7).reactions).toEqual([{ emoji: THUMB, count: 1, mine: true }])
      })

      it('holds a reaction set elsewhere the same way', async () => {
        const { box, letGo } = await withOlderPageOnItsWay(page([1, 2, 3, 4, 5], { hasMore: true }))

        await reactToTransaction(
          { mutate: vi.fn(async () => ({ data: { setTransactionReaction: HEART } })) },
          received(7),
          HEART,
        )
        await flushPromises()
        expect(drawn(7).reactions).toEqual([])

        letGo()
        await flushPromises()

        expect(box.scrollTop).toBe(200)
        expect(drawn(7).reactions).toEqual([{ emoji: HEART, count: 1, mine: true }])
      })

      // In the order they came: set, then taken back, is none.
      it('takes what it held in the order it came', async () => {
        const { letGo } = await withOlderPageOnItsWay(page([1, 2, 3, 4, 5], { hasMore: true }))

        await press(7, THUMB)
        await reactToTransaction(
          { mutate: vi.fn(async () => ({ data: { setTransactionReaction: null } })) },
          received(7, { reaction: THUMB }),
          THUMB,
        )
        letGo()
        await flushPromises()

        expect(drawn(7).reactions).toEqual([])
      })

      it('takes the reaction it held when the older page could not be loaded', async () => {
        const { letGo } = await withOlderPageOnItsWay(new Error('Network error'))

        await press(7, THUMB)
        expect(drawn(7).reactions).toEqual([])

        letGo()
        await flushPromises()

        expect(wrapper.find('[data-test="chat-thread-older-failed"]').exists()).toBe(true)
        expect(drawn(7).reactions).toEqual([{ emoji: THUMB, count: 1, mine: true }])
      })
    })

    describe('where the server refuses', () => {
      it('says so, and the transfer keeps what it had', async () => {
        await arriveWith(received(7, { reaction: HEART }))
        bookingReacts.mockImplementation(async () => {
          throw new Error('TRANSACTION_REACTION_NOT_SET: UNKNOWN_TRANSFER')
        })

        await press(7, THUMB)

        expect(toasts.error).toEqual(['chatThread.reactionFailed'])
        expect(drawn(7).reactions).toEqual([{ emoji: HEART, count: 1, mine: true }])
        expect(status().text()).toBe('')
        expect(bubbleOf(7).props('reactionUnderway')).toBe(false)
      })

      it('takes the next press', async () => {
        await arriveWith(received(7))
        bookingReacts.mockImplementationOnce(async () => {
          throw new Error('Network error')
        })
        await press(7, THUMB)

        await press(7, THUMB)

        expect(drawn(7).reactions).toEqual([{ emoji: THUMB, count: 1, mine: true }])
      })
    })
  })

  describe('a reaction set elsewhere', () => {
    const elsewhere = (emoji) => ({
      mutate: vi.fn(async () => ({ data: { setTransactionReaction: emoji } })),
    })

    // In the booking list this window stands over.
    it('is shown at the bubble of that booking, and said by nobody here', async () => {
      await arriveWith(sent(8), received(7))

      await reactToTransaction(elsewhere(HEART), received(7), HEART)
      await flushPromises()

      expect(drawn(7).reactions).toEqual([{ emoji: HEART, count: 1, mine: true }])
      expect(drawn(8).reactions).toEqual([])
      expect(status().text()).toBe('')
    })

    it('is taken off the bubble when it was taken back', async () => {
      await arriveWith(received(7, { reaction: HEART }))

      await reactToTransaction(elsewhere(null), received(7, { reaction: HEART }), HEART)
      await flushPromises()

      expect(drawn(7).reactions).toEqual([])
    })

    it('is passed over for a booking the conversation does not hold', async () => {
      await arriveWith(received(7))
      const before = drawn(7)

      await reactToTransaction(elsewhere(HEART), received(99), HEART)
      await flushPromises()

      expect(drawn(7)).toEqual(before)
    })

    it('is listened for while the thread is there, and no longer once it is gone', async () => {
      transferListening.begun = 0
      transferListening.stopped = 0
      await arriveWith(received(7))
      expect(transferListening).toEqual({ begun: 1, stopped: 0 })

      wrapper.unmount()
      wrapper = null

      expect(transferListening).toEqual({ begun: 1, stopped: 1 })
    })
  })
})

/**
 * W2 of the waves of gratitude (Bernd, 26.10.2026): half an hour after a video call the member
 * started, a quiet line under their invitation suggests thanking the other person for it -- "Danke
 * sagen" leads to the send form with them, "Nicht jetzt" lets it go for this call. The rule has its
 * own spec (utils/thanksNudge); here what the thread makes of it: which bubble, with which clock,
 * after which answer.
 *
 * The clock is a stand-in for `Date` and the thread's interval only: everything else that waits in
 * the thread waits as it does in the wallet.
 */
describe('ChatThread, the suggestion to thank after a video call', () => {
  let wrapper

  const MINUTE = 60 * 1000
  const DAY = 24 * 60 * MINUTE
  const BEGAN = '2026-10-26T15:00:00.000Z'
  const began = new Date(BEGAN).getTime()
  const BODY = '📹 Videoanruf: Videoanruf …'
  const CALL_NOW = {
    room: 'https://meet.example/k7m2x9q4t8wz',
    topic: 'Videoanruf',
    when: null,
    operator: 'Freifunk',
    revision: null,
  }
  const plannedFor = (start) => ({
    ...CALL_NOW,
    when: { start: new Date(start), end: new Date(start + 60 * MINUTE) },
  })

  /** The member's invitation, written when the call began -- or the other person's. */
  const invitation = ({ mine = true, n = 2 } = {}) => ({
    ...message(n, { mine }),
    body: BODY,
    createdAt: BEGAN,
  })
  const before = { ...message(1, { mine: false }), createdAt: '2026-10-26T14:00:00.000Z' }

  /**
   * Lena's invitation as her wallet wrote it, read by its link (E-043 C, Bernd 06.11.2026): the
   * room's address in Gradido's own form at its end. `n` its id (`uuid-<n>`).
   */
  const LINK = `${CALL_NOW.room}#config.subject=%22Videoanruf%22`
  const THEIR_BODY = `📹 Videoanruf: Videoanruf\nDer Raum liegt auf einem Jitsi-Server von Freifunk — ein Vorschlag, kein Dienst von Gradido: ${LINK}`
  const theirInvitation = ({ n = 3, body = THEIR_BODY, ...extra } = {}) => ({
    ...message(n, { mine: false }),
    body,
    createdAt: BEGAN,
    ...extra,
  })
  /** The member clicked the link of the invitation `uuid` here, `ms` after the call began. */
  const clickedAt = (ms, uuid = 'uuid-3') => noteChatVideoJoined('me-id', uuid, began + ms)

  /** The wallet reads the invitation as the member's own words; every other message as none. */
  const reads = (call) =>
    videoInviteRead.mockImplementation((i18n, text) => (text === BODY ? call : null))

  const mountAt = async (ms, { member = LENA, messages = [before, invitation()] } = {}) => {
    vi.setSystemTime(began + ms)
    wrapper = mount(ChatThread, {
      props: { member, alias: 'Lena' },
      global: { stubs: { BModal: true } },
    })
    server.result.value = { chatMessagesWithMember: { hasMore: false, mutedByMe: false, messages } }
    server.loading.value = false
    await flushPromises()
    return wrapper
  }

  /** The bubbles, in order, and whether the line stands under each. */
  const lines = () =>
    wrapper
      .findAll('[data-test="chat-bubble"]')
      .map((row) => row.find('[data-test="thanks-nudge"]').exists())
  /** The clock goes on by a minute, as the thread's own does. */
  const minutePasses = async () => {
    vi.advanceTimersByTime(MINUTE)
    await flushPromises()
  }
  const answered = () => window.localStorage.getItem('thanks-nudge:me-id:call:uuid-2')

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    reads(CALL_NOW)
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    vi.useRealTimers()
    videoInviteRead.mockReset()
    videoInviteRead.mockImplementation(() => null)
    bookingsAsked.mockReset()
    noBookings()
    markRead.mockClear()
    delete storeState.transfersInChat
    delete document.hidden
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith('thanks-nudge:') || key.startsWith('chat-video-joined:')) {
        window.localStorage.removeItem(key)
      }
    }
  })

  describe('when it stands', () => {
    // E-043 C narrows it: not under the other person's invitation the member did not go into.
    it('half an hour after the call began, under the member’s invitation -- not under Lena’s unclicked', async () => {
      await mountAt(29 * MINUTE, { messages: [before, invitation(), theirInvitation()] })
      expect(lines()).toEqual([false, false, false])

      await minutePasses()

      expect(lines()).toEqual([false, true, false])
      expect(wrapper.find('[data-test="thanks-nudge-question"]').text()).toBe(
        'thanksNudge.afterCall {"name":"Lena"}',
      )
    })

    it('for seven days after the call began, and then no more', async () => {
      await mountAt(7 * DAY - MINUTE)
      expect(lines()).toEqual([false, true])

      await minutePasses()
      expect(lines()).toEqual([false, true])

      await minutePasses()
      expect(lines()).toEqual([false, false])
    })

    // A conversation opened long after: no line comes up for a call more than a week ago.
    it('not where the thread is opened seven days and a minute after the call began', async () => {
      await mountAt(7 * DAY + MINUTE)

      expect(lines()).toEqual([false, false])
    })

    it('for a planned call, from half an hour after the time it names', async () => {
      const start = began + DAY
      reads(plannedFor(start))
      await mountAt(DAY + 29 * MINUTE)
      expect(lines()).toEqual([false, false])

      await minutePasses()

      expect(lines()).toEqual([false, true])
    })

    it('not for a planned call still to come, however long ago it was written', async () => {
      reads(plannedFor(began + DAY))

      await mountAt(2 * 60 * MINUTE)

      expect(lines()).toEqual([false, false])
    })

    // The member comes back from the call in another app or tab: the line is there at once, not
    // with the next minute.
    it('at once when the page comes back into sight', async () => {
      await mountAt(29 * MINUTE)
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      document.dispatchEvent(new Event('visibilitychange'))
      vi.setSystemTime(began + 31 * MINUTE)
      await flushPromises()
      expect(lines()).toEqual([false, false])

      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
      document.dispatchEvent(new Event('visibilitychange'))
      await flushPromises()

      expect(lines()).toEqual([false, true])
    })
  })

  describe('where it does not stand', () => {
    // E-043 C: the one invited is asked only where this wallet took them into the room -- the
    // link may have reached them another way, or another device. Nor for somebody else's click
    // on this device, nor for a click into another invitation's room.
    it('under the other person’s invitation the member did not go into from this wallet', async () => {
      noteChatVideoJoined('other-id', 'uuid-3', began)
      clickedAt(0, 'uuid-9')

      await mountAt(45 * MINUTE, { messages: [before, theirInvitation()] })

      expect(lines()).toEqual([false, false])
    })

    it('under an invitation the wallet does not read as the member’s own words', async () => {
      reads(null)

      await mountAt(45 * MINUTE)

      expect(lines()).toEqual([false, false])
    })

    // The window could not take the member to the send form with this person.
    it('in a conversation whose person the window cannot send to', async () => {
      await mountAt(45 * MINUTE, { member: { gradidoID: 'lena-id', communityUuid: null } })

      expect(lines()).toEqual([false, false])
      expect(vi.getTimerCount()).toBe(0)
    })
  })

  describe('a thank-you since', () => {
    it('ends it: a transfer to the person since the call began', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(9, { at: new Date(began + 10 * MINUTE).toISOString(), sent: true })]),
      )

      await mountAt(45 * MINUTE)

      // The message before, the invitation, and the transfer after it: no line anywhere.
      expect(lines()).toEqual([false, false, false])
    })

    it('does not end it: a transfer from before the call', async () => {
      bookingsAsked.mockImplementation(async () =>
        bookingsPage([booking(9, { at: '2026-10-26T13:00:00.000Z', sent: true })]),
      )

      await mountAt(45 * MINUTE)

      // The transfer, the message before, and the invitation with its line.
      expect(lines()).toEqual([false, false, true])
    })

    // A thank-you on its way into the thread is not known yet: no line stands for a moment over it.
    it('is waited for: no line before the transfers have answered', async () => {
      let answer
      bookingsAsked.mockImplementation(
        () =>
          new Promise((resolve) => {
            answer = resolve
          }),
      )
      await mountAt(45 * MINUTE)
      expect(lines()).toEqual([false, false])

      answer(bookingsPage([]))
      await flushPromises()

      expect(lines()).toEqual([false, true])
    })

    // A thank-you may be among what could not be read: the line stays away rather than guess
    // (coderabbit, #4210).
    it('is not guessed: no line where the transfers could not be read', async () => {
      bookingsAsked.mockImplementation(async () => {
        throw new Error('Network error')
      })

      await mountAt(45 * MINUTE)
      expect(lines()).toEqual([false, false])

      await minutePasses()
      expect(lines()).toEqual([false, false])
    })
  })

  describe('the answers', () => {
    const press = async (which) => {
      await wrapper.find(`[data-test="thanks-nudge-${which}"]`).trigger('click')
      await flushPromises()
    }

    it('"Nicht jetzt": the line goes, and does not come back for this call', async () => {
      await mountAt(45 * MINUTE)

      await press('no')

      expect(lines()).toEqual([false, false])
      expect(answered()).toBe('1')
      expect(wrapper.emitted('thank')).toBeUndefined()

      await minutePasses()
      expect(lines()).toEqual([false, false])

      // Nor when the conversation is opened again.
      wrapper.unmount()
      await mountAt(50 * MINUTE)
      expect(lines()).toEqual([false, false])
    })

    // E-043 B, with one person too (Bernd, 06.11.2026: "Ja, mitnehmen"): the thread holds the
    // transfers, so what is booked ends the line -- a send form left without sending leaves it.
    it('"Danke sagen": the window is told, and nothing is remembered -- the line stays', async () => {
      await mountAt(45 * MINUTE)

      await press('yes')

      expect(wrapper.emitted('thank')).toHaveLength(1)
      expect(answered()).toBeNull()
      expect(lines()).toEqual([false, true])

      // "Zurück" from the send form without sending: the conversation opened again, the line too.
      wrapper.unmount()
      await mountAt(50 * MINUTE)
      expect(lines()).toEqual([false, true])
    })

    // Where the member switched the transfers in the conversation off, the thread holds none: the
    // tap is all there is to go by, and without it the line would not end after a thank-you.
    it('"Danke sagen" with the transfers switched off: answered on this device, the line goes', async () => {
      storeState.transfersInChat = false
      await mountAt(45 * MINUTE)

      await press('yes')

      expect(wrapper.emitted('thank')).toHaveLength(1)
      expect(answered()).toBe('1')
      expect(lines()).toEqual([false, false])
      expect(bookingsAsked).not.toHaveBeenCalled()
    })
  })

  /**
   * E-043 C (Bernd, 05.11.2026): "dass auch jeder Gesprächsteilnehmer, der also aus dem Chat auf
   * einen Video-Link klickt, hinterher die Einladung bekommt, Dank zu senden." Lena invited, the
   * member clicked her link in this wallet: half an hour after that click the line stands under
   * her invitation, and "Danke sagen" thanks her.
   */
  describe('under the other person’s invitation the member went into', () => {
    const theirs = [before, theirInvitation()]
    const press = async (which) => {
      await wrapper.find(`[data-test="thanks-nudge-${which}"]`).trigger('click')
      await flushPromises()
    }
    const answeredTheirs = () => window.localStorage.getItem('thanks-nudge:me-id:call:uuid-3')

    it('half an hour after the click, asking to thank the one who invited', async () => {
      clickedAt(15 * MINUTE)

      await mountAt(45 * MINUTE, { messages: theirs })

      expect(lines()).toEqual([false, true])
      expect(wrapper.find('[data-test="thanks-nudge-question"]').text()).toBe(
        'thanksNudge.afterCall {"name":"Lena"}',
      )
    })

    // Not after the invitation was written: whoever came in later would have it at once.
    it('not half an hour after the invitation, where the click came later', async () => {
      clickedAt(25 * MINUTE)
      await mountAt(45 * MINUTE, { messages: theirs })
      expect(lines()).toEqual([false, false])

      vi.advanceTimersByTime(9 * MINUTE)
      await flushPromises()
      expect(lines()).toEqual([false, false])

      await minutePasses()
      expect(lines()).toEqual([false, true])
    })

    // The key is the member's own (one browser, several members).
    it('reads the click from the member’s own key on this device', async () => {
      window.localStorage.setItem(
        'chat-video-joined:me-id',
        JSON.stringify({ 'uuid-3': began + 5 * MINUTE }),
      )

      await mountAt(45 * MINUTE, { messages: theirs })

      expect(lines()).toEqual([false, true])
    })

    it('ends with a transfer to Lena since the click, not with one before it', async () => {
      const sent = (minutes) =>
        bookingsPage([
          booking(9, { at: new Date(began + minutes * MINUTE).toISOString(), sent: true }),
        ])
      clickedAt(15 * MINUTE)
      bookingsAsked.mockImplementation(async () => sent(10))
      await mountAt(45 * MINUTE, { messages: theirs })
      // The message before, the invitation with its line, and the transfer from before the click.
      expect(lines()).toEqual([false, true, false])

      wrapper.unmount()
      bookingsAsked.mockImplementation(async () => sent(20))
      await mountAt(45 * MINUTE, { messages: theirs })
      expect(lines()).toEqual([false, false, false])
    })

    it('"Danke sagen" opens the send form as under one’s own, and remembers nothing', async () => {
      clickedAt(15 * MINUTE)
      await mountAt(45 * MINUTE, { messages: theirs })

      await press('yes')

      expect(wrapper.emitted('thank')).toHaveLength(1)
      expect(wrapper.emitted('thank')[0]).toEqual([])
      expect(answeredTheirs()).toBeNull()
      expect(lines()).toEqual([false, true])
    })

    it('"Nicht jetzt" is remembered for this invitation', async () => {
      clickedAt(15 * MINUTE)
      await mountAt(45 * MINUTE, { messages: theirs })

      await press('no')

      expect(lines()).toEqual([false, false])
      expect(answeredTheirs()).toBe('1')
    })

    // W10: a forwarded copy's words -- and its call -- are somebody else's.
    it('not under a copy forwarded from another conversation, clicked or not', async () => {
      clickedAt(15 * MINUTE)

      await mountAt(45 * MINUTE, { messages: [before, theirInvitation({ forwarded: true })] })

      expect(lines()).toEqual([false, false])
    })

    // Bernd, 06.11.2026 ("Ja, am Link"): somebody else's invitation is read by its link, in
    // whatever language it was written -- the wallet's own reading is not asked for it.
    it('under an invitation written in another language', async () => {
      clickedAt(15 * MINUTE)
      const english = `📹 Video call: Video call\nThe room is on a Jitsi server run by Freifunk — a suggestion, not a Gradido service: ${LINK}`

      await mountAt(45 * MINUTE, { messages: [before, theirInvitation({ body: english })] })

      expect(lines()).toEqual([false, true])
      expect(videoInviteRead).not.toHaveBeenCalledWith(expect.anything(), english)
    })

    // Festlegung 3: a click a day ahead, to try the link, is no conversation -- the line counts
    // from the planned time, which the address carries.
    it('for a planned call clicked ahead, from half an hour after its time', async () => {
      const start = began + DAY
      const seconds = (ms) => Math.floor(ms / 1000)
      const planned = `${LINK}&gradido.start=${seconds(start)}&gradido.end=${seconds(start + 60 * MINUTE)}`
      clickedAt(10 * MINUTE)
      await mountAt(DAY + 29 * MINUTE, {
        messages: [before, theirInvitation({ body: `📹 Gartenrunde: ${planned}` })],
      })
      expect(lines()).toEqual([false, false])

      await minutePasses()

      expect(lines()).toEqual([false, true])
    })

    // The member clicks while the window is open: the line comes with the thread's clock, half an
    // hour on -- no clock of its own, no timer.
    it('half an hour after a click made while the window is open', async () => {
      await mountAt(45 * MINUTE, { messages: theirs })
      expect(lines()).toEqual([false, false])

      noteChatVideoJoined('me-id', wrapper.vm.invitationInRoom(LINK, 'uuid-3'), Date.now())
      await flushPromises()
      expect(lines()).toEqual([false, false])

      vi.advanceTimersByTime(29 * MINUTE)
      await flushPromises()
      expect(lines()).toEqual([false, false])

      await minutePasses()
      expect(lines()).toEqual([false, true])
      expect(vi.getTimerCount()).toBe(1)
    })

    // Falle 11: nothing changes for the one who invited -- a click of theirs moves nothing.
    it('leaves the line under one’s own invitation as it was', async () => {
      clickedAt(20 * MINUTE, 'uuid-2')

      await mountAt(30 * MINUTE)

      expect(lines()).toEqual([false, true])
    })
  })

  /**
   * The invitation a clicked link stands in (E-043 C, Bernd 06.11.2026: the device notes the
   * invitation that was clicked): the window asks the thread, with the link and the message the
   * bubble names, and notes the click by that uuid -- the room's address itself is kept nowhere.
   */
  describe('the invitation a clicked link stands in', () => {
    it('is the message clicked, where it is an invitation into the link’s room, in any case', async () => {
      await mountAt(45 * MINUTE, { messages: [before, invitation(), theirInvitation()] })

      expect(wrapper.vm.invitationInRoom(LINK, 'uuid-3')).toBe('uuid-3')
      expect(wrapper.vm.invitationInRoom(CALL_NOW.room.toUpperCase(), 'UUID-3')).toBe('uuid-3')
      // One's own invitation into the same room is one's own: the rule does not read its click.
      expect(wrapper.vm.invitationInRoom(LINK, 'uuid-2')).toBe('uuid-2')
    })

    // A call duplicated ahead for the next week keeps its room (E-058), and a link handed on
    // again does too: the click is the clicked one's, not the newest's (the second reader, F1/F2).
    it('is the message clicked, not a later one that carries the same room', async () => {
      await mountAt(45 * MINUTE, {
        messages: [before, theirInvitation({ n: 3 }), theirInvitation({ n: 5 })],
      })

      expect(wrapper.vm.invitationInRoom(LINK, 'uuid-3')).toBe('uuid-3')
      expect(wrapper.vm.invitationInRoom(LINK, 'uuid-5')).toBe('uuid-5')
    })

    it('is none for another room, a message that is no invitation, and nothing named', async () => {
      await mountAt(45 * MINUTE, { messages: [before, theirInvitation()] })

      expect(wrapper.vm.invitationInRoom('https://meet.example/another-room', 'uuid-3')).toBeNull()
      expect(wrapper.vm.invitationInRoom(LINK, 'uuid-1')).toBeNull()
      expect(wrapper.vm.invitationInRoom(LINK, 'uuid-99')).toBeNull()
      expect(wrapper.vm.invitationInRoom(LINK, undefined)).toBeNull()
      expect(wrapper.vm.invitationInRoom('', 'uuid-3')).toBeNull()
      expect(wrapper.vm.invitationInRoom(undefined, 'uuid-3')).toBeNull()
    })
  })

  // A quiet clock: it asks nobody anything, and it goes with the thread.
  it('keeps its clock while the thread is open, and stops it when the thread closes', async () => {
    await mountAt(45 * MINUTE)
    expect(vi.getTimerCount()).toBe(1)

    wrapper.unmount()
    wrapper = null

    expect(vi.getTimerCount()).toBe(0)
  })
})
