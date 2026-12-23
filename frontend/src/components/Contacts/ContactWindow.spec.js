// AI-GENERATED — not an architecture reference
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { ContactWindow } from './ContactWindow'
import {
  chatVideoRoom,
  chatVideoServerChoices,
  setChatConversationCountsInMenu,
} from '@/graphql/chat.graphql'
import { userNoteQuery } from '@/graphql/userNotes.graphql'
import {
  forgetKeptPictures,
  setKeptPicture,
  startKeptPictures,
} from '@/composables/useKeptPictures'
import { withChatVideoTopic } from '@/utils/chatVideoTopic'
import { CHAT_VIDEO_JOIN, CHAT_VIDEO_JOINED } from '@/utils/chatVideoApp'

const pushSpy = vi.fn()

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: pushSpy }),
  // Imported by the window; the stub in `mountWindow` takes its place by name.
  RouterLink: { name: 'RouterLink', props: ['to'], template: '<a><slot /></a>' },
}))
// The way back the window hands to the send form (E-043; useSendReturn has a spec of its own):
// what is put, and what is taken back.
const sendReturn = vi.hoisted(() => ({
  put: vi.fn((handover) => ({ ...handover })),
  drop: vi.fn(),
}))
vi.mock('@/composables/useSendReturn', () => ({
  useSendReturn: () => sendReturn,
  clearSendReturn: vi.fn(),
}))
/**
 * The one word the window fills in by itself, the video call's default topic (V4a), as a word:
 * it goes into the room's address, and a test reads it there. A test may change it for a
 * language of its own. Every other text shows its key and its values.
 */
const words = vi.hoisted(() => ({ 'chatThread.videoTopicDefault': 'Videoanruf' }))
vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key, values) =>
      typeof values === 'number'
        ? `${key}:${values}`
        : values
          ? `${key} ${JSON.stringify(values)}`
          : (words[key] ?? key),
    d: (date, format) => `${format}(${date.toISOString()})`,
    // The language the day and the time zone of a planned call are written in (V5b).
    locale: { value: 'de' },
  }),
  // The bubble's sentence with a name in it (I18nText) takes this off the module, now that the
  // bubble is a .tsx file: no `<i18n-t>` is resolved by name any more.
  I18nT: { name: 'I18nT', render: () => null },
}))
vi.mock('@/i18n', () => ({
  default: { global: { t: (key) => key } },
}))
// The faces a test gives a person, by gradido id: what the circle shows, and the person's own
// picture (AS-023, the sign at the circle). Letters everywhere else.
const faces = vi.hoisted(() => ({ shown: {}, own: {} }))
vi.mock('@/composables/useMemberAvatars', () => ({
  memberAvatarProps: (user) => ({
    initials: (user?.alias ?? '').slice(0, 2).toUpperCase(),
    ...(faces.shown[user?.gradidoID] ? { src: faces.shown[user.gradidoID] } : {}),
  }),
  memberOwnAvatarSource: (user) => faces.own[user?.gradidoID] ?? '',
}))
// The instance's switches. Without `MATCHING_ACTIVE`, as an instance without the find map has
// it; the tests of the pin switch it on.
const config = vi.hoisted(() => ({ COMMUNITY_URL: 'https://gradido.test' }))
vi.mock('@/config', () => ({ default: config }))
// The signed-in member's community, which a member without one is read as (LOG-036). In
// capitals, as a server may write it: the thread's key is in lower case either way.
// And the member signed in on this device, whose tick the box "Start in the Jitsi app" keeps (V4b).
// Neither findable nor with a home on the map; the tests of the pin give them both.
const storeState = vi.hoisted(() => ({ communityUuid: 'HOME-UUID', gradidoID: 'me-id' }))
vi.mock('@/store/useWalletStore', () => ({
  useWalletStore: () => storeState,
}))

/**
 * The GMS's profile route (useMatches), which the pin asks whether somebody stands on the find
 * map: a test answers, holds the answer back, or refuses. ⚠️ Only the route is replaced -- the
 * window's own composable (useContactOnMap) and the rule for a usable point are the real ones.
 */
const mapProfile = vi.hoisted(() => vi.fn())
vi.mock('@/composables/useMatches', async (importOriginal) => ({
  ...(await importOriginal()),
  useMatches: () => ({ profile: mapProfile }),
}))

/** What the server answers to `setChatConversationMuted`; a test decides, or makes it throw. */
const serverMutes = vi.fn()
/** The same for `setChatConversationCountsInMenu`. */
const serverCounts = vi.fn()
const refreshContactsPanel = vi.hoisted(() => vi.fn())
vi.mock('@/composables/useContactsPanel', () => ({ refreshContactsPanel }))
const pollChatNow = vi.hoisted(() => vi.fn())
vi.mock('@/composables/useChatUpdates', async (importOriginal) => ({
  ...(await importOriginal()),
  pollChatNow,
}))
/**
 * What the server answers to the video room query (`client.query`): a test decides, or makes it
 * throw. Called with the whole options, so a test can say how it was asked.
 */
const serverRooms = vi.fn()
/**
 * What the server answers to the question which servers there are to choose from (V5,
 * `client.query` as well): a test decides; unanswered, the choice is "at random" only.
 */
const serverChoices = vi.fn()
/**
 * What the server answers to the question for the member's own note on the person (`client.query`
 * as well, useChatWindowNote): a test decides; unanswered, there is none. And what it answers when
 * the note is saved (`client.mutate`).
 */
const serverNote = vi.hoisted(() => vi.fn())
const serverNoteSaves = vi.hoisted(() => vi.fn())
vi.mock('@vue/apollo-composable', () => ({
  useMutation: (document) => ({
    mutate: (variables) =>
      document === setChatConversationCountsInMenu
        ? serverCounts(variables)
        : serverMutes(variables),
  }),
  useApolloClient: () => ({
    client: {
      query: (options) =>
        options.query === userNoteQuery
          ? serverNote(options)
          : options.query === chatVideoServerChoices
            ? serverChoices(options)
            : serverRooms(options),
      mutate: (options) => serverNoteSaves(options),
    },
  }),
}))

/**
 * What the thread's `deliver` answers for the video invitation (ChatThread, exposed): true where
 * it reached the person. Its own spec is about how; here a test decides.
 */
const threadDelivers = vi.fn()
/**
 * What the thread's `edit` answers for a changed video invitation (ChatThread, exposed, E-060):
 * '' where the change went through, else what the problem was. Here a test decides.
 */
const threadEdits = vi.fn()
/**
 * Which invitation the thread finds for a clicked video link (ChatThread, exposed
 * `invitationInRoom`, E-043 C): its uuid, or null. Here a test decides.
 */
const threadRooms = vi.fn(() => null)

const toastSuccess = vi.fn()
const toastError = vi.fn()
vi.mock('@/composables/useToast', () => ({
  useAppToast: () => ({ toastSuccess, toastError }),
}))

const CONTACT = {
  user: {
    communityUuid: 'home-uuid',
    communityName: 'Gradido-Akademie',
    gradidoID: 'carla-id',
    alias: 'Carla-Sonne',
    avatarColorIndex: 2,
  },
  firstAt: '2026-07-04T10:00:00.000Z',
  lastAt: '2026-09-01T18:42:00.000Z',
  bookings: 12,
  favorite: true,
  homeCommunity: true,
}

const STRANGER = {
  ...CONTACT,
  user: {
    ...CONTACT.user,
    communityUuid: 'provence-uuid',
    communityName: 'Gradido Provence',
    gradidoID: 'sarah-id',
    alias: 'Sarah',
  },
  homeCommunity: false,
}

/** The group a window is opened over (E-055), by its uuid, as the contacts page hands it. */
const GROUP = 'cafe-group-uuid'

/**
 * Every thread the window made, in order -- one entry per MOUNT, so a test can tell a thread
 * that was kept from one that was made anew.
 */
let threadsMade = []

/** The thread's steps between hits, as the window's arrows ask for them (E-057). */
let searchSteps = []

describe('ContactWindow', () => {
  let wrapper

  beforeEach(() => {
    serverNote.mockReset()
    serverNote.mockResolvedValue({ data: { userNote: null } })
    serverNoteSaves.mockReset()
    serverNoteSaves.mockResolvedValue({ data: { setUserNote: true } })
  })

  const mountWindow = (contact = CONTACT, extra = {}) => {
    wrapper = mount(ContactWindow, {
      props: { modelValue: true, contact, ...extra },
      global: {
        mocks: {
          $t: (key, values) => (values ? `${key} ${JSON.stringify(values)}` : key),
        },
        stubs: {
          // Shows what it holds while it is open, the footer under it -- the window itself is
          // always open here; the question before a video call opens and closes.
          BModal: {
            name: 'BModal',
            props: { modelValue: Boolean },
            emits: ['update:modelValue', 'shown'],
            template: '<div v-if="modelValue"><slot /><slot name="footer" /></div>',
          },
          // Renders its slot, says where it leads, and does what the real link's own click
          // handler does: it claims the event (preventDefault) exactly when the click would
          // navigate in this tab -- a plain click, not one with a modifier key. The window's
          // close-on-the-way rule reads that claim, so the stub has to make it.
          RouterLink: {
            props: ['to'],
            template:
              '<a :data-to="JSON.stringify(to)" @click="$event.metaKey || $event.preventDefault()"><slot /></a>',
          },
          MdiBellOutline: true,
          MdiBellOffOutline: true,
          MdiVideoOutline: true,
          MdiMapMarkerOutline: true,
          MdiCogOutline: true,
          MdiLinkVariant: true,
          MdiCheck: true,
          MdiServerOutline: true,
          MdiCalendarPlusOutline: true,
          MdiMagnify: true,
          MdiNoteText: true,
          MdiNoteTextOutline: true,
          IMdiChevronUp: true,
          IMdiChevronDown: true,
          // The switch for the window's size (ChatWindowSizeToggle); its own spec is about it.
          MdiArrowExpand: true,
          MdiArrowCollapse: true,
          // The thread reads the server; its own spec is about that. Here it only has to say
          // whom it was made for, count how often it was made, and take a video invitation
          // (`deliver`, which the real one exposes) for whom it was made. And it takes the
          // question before joining a call that the window provides, as the text of a message
          // does (ChatMessageText), so that a test can click an invitation's link through it.
          ChatThread: {
            name: 'ChatThread',
            props: {
              member: Object,
              alias: String,
              memberKey: String,
              greeting: String,
              textOnly: Boolean,
              search: String,
            },
            emits: [
              'chatConversation',
              'search',
              'duplicateVideo',
              'editVideo',
              'forwardMessage',
              'thank',
            ],
            inject: {
              join: { from: CHAT_VIDEO_JOIN, default: null },
              joined: { from: CHAT_VIDEO_JOINED, default: null },
            },
            mounted() {
              threadsMade.push(this.member.gradidoID)
            },
            methods: {
              deliver(message) {
                return threadDelivers(message, this.member.gradidoID)
              },
              edit(changed) {
                return threadEdits(changed, this.member.gradidoID)
              },
              invitationInRoom(roomUrl, messageUuid) {
                return threadRooms(roomUrl, messageUuid, this.member.gradidoID)
              },
              searchStep(direction) {
                searchSteps.push(direction)
              },
            },
            // The window lays the member's note over the thread through the slot `cover`.
            template:
              '<div data-test="chat-thread" :data-who="member.gradidoID" :data-community="String(member.communityUuid)" :data-alias="alias" :data-key="memberKey" :data-greeting="greeting" :data-text-only="String(textOnly)" :data-search="search"><slot name="cover" /></div>',
          },
          // The dialog reads the server and has a spec of its own; here it says what it was
          // opened with.
          ChatForwardDialog: {
            name: 'ChatForwardDialog',
            props: { modelValue: Boolean, message: Object, writer: String },
            emits: ['update:modelValue'],
            template:
              '<div data-test="chat-forward" :data-open="String(modelValue)" :data-message="message?.messageUuid ?? \'\'" :data-writer="writer" />',
          },
          AppAvatar: {
            props: ['initials'],
            template: '<i data-test="avatar" :data-initials="initials" />',
          },
          // The window of the member's own picture of this person; its own spec is about it.
          KeptPictureWindow: {
            name: 'KeptPictureWindow',
            props: { modelValue: Boolean, member: Object, name: String },
            template:
              '<i data-test="kept-picture-window" :data-open="String(modelValue)" :data-name="name" />',
          },
          FavoriteHeart: {
            props: { member: Object },
            template: '<i data-test="heart" :data-id="member.gradidoID" />',
          },
        },
      },
    })
    return wrapper
  }

  afterEach(() => {
    wrapper?.unmount()
    pushSpy.mockReset()
    sendReturn.put.mockClear()
    sendReturn.drop.mockClear()
    serverMutes.mockReset()
    serverRooms.mockReset()
    serverChoices.mockReset()
    threadDelivers.mockReset()
    threadEdits.mockReset()
    toastSuccess.mockClear()
    toastError.mockClear()
    threadsMade = []
    searchSteps = []
    mapProfile.mockReset()
    delete config.MATCHING_ACTIVE
    delete storeState.gmsAllowed
    delete storeState.userLocation
    // What a test left of the window's size (useChatWindowSize) is the next window's otherwise.
    localStorage.removeItem('chat-window-large:me-id')
    vi.restoreAllMocks()
  })

  /** What the thread tells the window once its first page is in (ChatThread, `chatConversation`). */
  const threadSays = async (conversation) => {
    wrapper.findComponent({ name: 'ChatThread' }).vm.$emit('chatConversation', conversation)
    await flushPromises()
  }
  const bell = () => wrapper.find('[data-test="contact-window-bell"]')
  const sendButton = () => wrapper.find('[data-test="contact-window-send"]')

  /**
   * E-077 (Bernd, 12.10.2026): a switch beside the magnifier makes the window large, for a longer
   * text, and small again. The dialog carries the measure (`chat-window-large`, with the switch),
   * the window's inside the column in which the thread gives way (`is-large`).
   */
  describe('its size', () => {
    const size = () => wrapper.find('[data-test="chat-window-size"]')
    const dialogClass = () => wrapper.findComponent({ name: 'BModal' }).attributes('dialog-class')
    const inner = () => wrapper.find('.contact-window-inner')

    const top = () =>
      [...wrapper.find('.contact-window-top').element.children].map((part) =>
        part.getAttribute('data-test'),
      )

    it('has the switch at the top, between the magnifier and the cross', () => {
      mountWindow()
      expect(top()).toEqual(['contact-window-search', 'chat-window-size', 'contact-window-close'])
    })

    it('is the usual window until the switch is pressed', () => {
      mountWindow()
      expect(dialogClass()).toBeUndefined()
      expect(inner().classes()).not.toContain('is-large')
    })

    it('stands large after a press, and as it was after the next', async () => {
      mountWindow()

      await size().trigger('click')
      expect(dialogClass()).toBe('chat-window-large')
      expect(inner().classes()).toContain('is-large')

      await size().trigger('click')
      expect(dialogClass()).toBeUndefined()
      expect(inner().classes()).not.toContain('is-large')
    })

    it('opens large where the member left it large', () => {
      localStorage.setItem('chat-window-large:me-id', '1')
      mountWindow()
      expect(dialogClass()).toBe('chat-window-large')
      expect(inner().classes()).toContain('is-large')
    })

    /**
     * The window's first form (E-055) has no magnifier: there is nothing to search yet. Its size
     * is the size of every chat window, so the switch is there.
     *
     * ⛔ And it stands where it will stand: the row hangs at its right end, and the magnifier
     * comes with the thread's first word. Before the switch it comes into free room; behind it,
     * it pushed the switch one place to the left and stood where the switch had been -- a press on
     * its way to the switch opened the search (the second reader, 12.10.2026).
     */
    it('has the switch in its first form too, where the magnifier will not move it', () => {
      mountWindow({ user: { ...CONTACT.user }, homeCommunity: true }, { firstContact: true })
      expect(top()).toEqual(['chat-window-size', 'contact-window-close'])
    })

    // Pressing it is no reason for the window to close, or for its thread to be made anew.
    it('leaves the window open and its thread standing', async () => {
      mountWindow()
      await size().trigger('click')
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(threadsMade).toEqual(['carla-id'])
    })
  })

  /**
   * The member's own note on the person (Bernd, 27.10.2026): a button at the row's left end,
   * beside the magnifier, that comes with the answer to the question for the note; a tap lays the
   * note over the conversation. Saving has its own spec (useChatWindowNote.spec.js).
   */
  describe('the note', () => {
    const noteButton = () => wrapper.find('[data-test="contact-window-note"]')
    const panel = () => wrapper.find('[data-test="chat-note"]')

    it('asks for the note on the person, by the pair the heart names', async () => {
      mountWindow()
      await flushPromises()
      expect(serverNote).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: { about: { member: { gradidoID: 'carla-id', communityUuid: 'home-uuid' } } },
        }),
      )
    })

    it('names a member without a community by this community', async () => {
      mountWindow({ user: { gradidoID: 'carla-id', alias: 'Carla-Sonne' } })
      await flushPromises()
      expect(serverNote).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: { about: { member: { gradidoID: 'carla-id', communityUuid: 'HOME-UUID' } } },
        }),
      )
    })

    // At the left end the button comes into free room: the magnifier, the switch and the cross
    // stay where they stood before it came.
    it('comes with the answer, at the left end of the row, beside the magnifier', async () => {
      let answer
      serverNote.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
      mountWindow()
      await flushPromises()
      expect(noteButton().exists()).toBe(false)
      answer({ data: { userNote: null } })
      await flushPromises()
      const row = wrapper.find('.contact-window-top').element.children
      expect(row[0].getAttribute('data-test')).toBe('contact-window-note')
      expect(row[1].getAttribute('data-test')).toBe('contact-window-search')
      expect(noteButton().attributes('aria-label')).toBe('chatNote.title')
      expect(noteButton().attributes('aria-pressed')).toBe('false')
    })

    // The shape says it, not a colour.
    it('is drawn filled where there is a note, as an outline where there is none', async () => {
      mountWindow()
      await flushPromises()
      expect(noteButton().find('mdi-note-text-outline-stub').exists()).toBe(true)
      wrapper.unmount()

      serverNote.mockResolvedValueOnce({ data: { userNote: 'Carla Sonnenschein' } })
      mountWindow()
      await flushPromises()
      expect(noteButton().find('mdi-note-text-stub').exists()).toBe(true)
      expect(noteButton().find('mdi-note-text-outline-stub').exists()).toBe(false)
    })

    it('is not there in the window`s first form, as the magnifier is not', async () => {
      mountWindow(CONTACT, { firstContact: true })
      await flushPromises()
      expect(noteButton().exists()).toBe(false)
      expect(wrapper.find('[data-test="contact-window-search"]').exists()).toBe(false)
    })

    it('lays the note over the conversation, with the words the server holds', async () => {
      serverNote.mockResolvedValueOnce({ data: { userNote: 'Carla Sonnenschein' } })
      mountWindow()
      await flushPromises()
      await noteButton().trigger('click')
      expect(noteButton().attributes('aria-pressed')).toBe('true')
      expect(wrapper.find('[data-test="chat-thread"] [data-test="chat-note"]').exists()).toBe(true)
      expect(wrapper.find('[data-test="chat-note-field"]').element.value).toBe('Carla Sonnenschein')
      expect(wrapper.find('[data-test="chat-note-field"]').attributes('placeholder')).toBe(
        'chatNote.placeholderMember {"name":"Carla-Sonne"}',
      )
    })

    it('closes with "Done"', async () => {
      mountWindow()
      await flushPromises()
      await noteButton().trigger('click')
      await wrapper.find('[data-test="chat-note-done"]').trigger('click')
      await flushPromises()
      expect(panel().exists()).toBe(false)
      expect(noteButton().attributes('aria-pressed')).toBe('false')
    })

    it('closes the search when it opens, and the search closes it', async () => {
      mountWindow()
      await flushPromises()
      const magnifier = () => wrapper.find('[data-test="contact-window-search"]')
      await magnifier().trigger('click')
      await noteButton().trigger('click')
      expect(wrapper.find('[data-test="chat-search"]').exists()).toBe(false)
      expect(panel().exists()).toBe(true)
      await magnifier().trigger('click')
      expect(panel().exists()).toBe(false)
      expect(wrapper.find('[data-test="chat-search"]').exists()).toBe(true)
    })
  })

  /**
   * E-057 (Bernd, 30.09.2026): the magnifier by the cross opens the search bar; what is typed goes
   * to the thread, what it found comes back into the bar, and ↑ and ↓ step in it. Esc closes the
   * search and leaves the window open; the next person begins unsearched.
   */
  describe('the search', () => {
    const magnifier = () => wrapper.find('[data-test="contact-window-search"]')
    const field = () => wrapper.find('[data-test="chat-search-field"]')
    const thread = () => wrapper.find('[data-test="chat-thread"]')

    it('opens with the magnifier by the cross, and hands what is typed to the thread', async () => {
      mountWindow()
      const top = wrapper.find('.contact-window-top')
      expect(top.find('[data-test="contact-window-search"]').exists()).toBe(true)
      expect(magnifier().attributes('aria-label')).toBe('chatSearch.open')
      expect(magnifier().attributes('aria-pressed')).toBe('false')

      await magnifier().trigger('click')
      expect(magnifier().attributes('aria-pressed')).toBe('true')
      await field().setValue('Bank')
      expect(thread().attributes('data-search')).toBe('Bank')
    })

    it('shows what the thread found, and steps through it', async () => {
      mountWindow()
      await magnifier().trigger('click')
      await field().setValue('Bank')
      await wrapper
        .findComponent({ name: 'ChatThread' })
        .vm.$emit('search', { searching: true, count: 3, current: 3, busy: false, capped: false })
      expect(wrapper.find('[data-test="chat-search-count"]').text()).toBe(
        'chatSearch.count {"current":3,"count":3}',
      )
      await wrapper.find('[data-test="chat-search-older"]').trigger('click')
      await field().trigger('keydown', { key: 'Enter' })
      expect(searchSteps).toEqual([-1, -1])
    })

    it('closes on Esc and leaves the window open', async () => {
      mountWindow()
      await magnifier().trigger('click')
      await field().setValue('Bank')
      await field().trigger('keydown', { key: 'Escape' })
      expect(wrapper.find('[data-test="chat-search"]').exists()).toBe(false)
      expect(thread().attributes('data-search')).toBe('')
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    })

    it('closes with the magnifier again', async () => {
      mountWindow()
      await magnifier().trigger('click')
      await magnifier().trigger('click')
      expect(wrapper.find('[data-test="chat-search"]').exists()).toBe(false)
      expect(magnifier().attributes('aria-pressed')).toBe('false')
    })

    // The field goes away with the bar: the keyboard goes back to the magnifier, not nowhere.
    it('gives the keyboard back to the magnifier when the search closes', async () => {
      mountWindow()
      await magnifier().trigger('click')
      const focused = vi.spyOn(magnifier().element, 'focus')
      await field().trigger('keydown', { key: 'Escape' })
      await flushPromises()
      expect(focused).toHaveBeenCalled()
    })

    it('begins unsearched for another person, and after closing', async () => {
      mountWindow()
      await magnifier().trigger('click')
      await field().setValue('Bank')
      await wrapper.setProps({ contact: STRANGER })
      expect(wrapper.find('[data-test="chat-search"]').exists()).toBe(false)
      expect(thread().attributes('data-search')).toBe('')

      await magnifier().trigger('click')
      await field().setValue('Bank')
      await wrapper.setProps({ modelValue: false })
      await wrapper.setProps({ modelValue: true })
      expect(wrapper.find('[data-test="chat-search"]').exists()).toBe(false)
    })

    // The first form (E-055) has nothing to search yet: the magnifier comes with the conversation.
    it('has no magnifier in the first form', async () => {
      mountWindow(
        { user: { ...CONTACT.user }, homeCommunity: true },
        { fromGroup: GROUP, firstContact: true },
      )
      expect(magnifier().exists()).toBe(false)
      await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
      expect(magnifier().exists()).toBe(true)
    })
  })

  /**
   * E-055 (Bernd, 30.09.2026): opened from a group, a first word is one tap on the arrow --
   * "Hallo …" in the field where the two have never written. For somebody who is no contact yet
   * the window's first form: the text and "Gradido senden" (Bernd, 16.11.2026, E-092), until the
   * first message makes them a contact.
   */
  describe("the window's first form, and the greeting", () => {
    // A member of a group as the page hands them over: the pair and the name, no figures.
    const MEMBER = { user: { ...CONTACT.user }, homeCommunity: true }
    const thread = () => wrapper.find('[data-test="chat-thread"]')
    const marks = () =>
      ['contact-window-map', 'contact-window-video', 'contact-window-bell', 'heart'].filter(
        (hook) => wrapper.find(`[data-test="${hook}"]`).exists(),
      )
    const marksBox = () => wrapper.find('[data-test="contact-window-marks"]')

    it('offers the text and "Gradido senden" to somebody who is no contact yet', async () => {
      mountWindow(MEMBER, { fromGroup: GROUP, firstContact: true })

      expect(wrapper.find('[data-test="contact-window-name"]').text()).toBe('Carla-Sonne')
      expect(wrapper.find('[data-test="contact-window-community"]').text()).toBe('Gradido-Akademie')
      // The line for the figures is there and empty: no figures can come before the first
      // message, and "Kontakt seit …" comes with it -- into a place held for it, over the button,
      // which does not move then (E-092).
      const meta = wrapper.find('[data-test="contact-window-meta"]')
      expect(meta.exists()).toBe(true)
      expect(meta.text()).toBe('')
      expect(meta.element.nextElementSibling?.classList.contains('contact-window-send')).toBe(true)
      // The button alone in its row: the box of the marks is there, and empty.
      expect(sendButton().text()).toBe('contacts.sendGradido')
      expect(marksBox().element.children).toHaveLength(0)
      expect(thread().attributes('data-text-only')).toBe('true')
      expect(thread().attributes('data-greeting')).toBe(
        'chatThread.firstContactGreeting {"name":"Carla-Sonne"}',
      )

      // The thread found no conversation: still the text and the button, and nothing to say --
      // the camera would come now in the whole window.
      await threadSays({ exists: false, mutedByMe: false, countsInMenu: true })
      expect(sendButton().exists()).toBe(true)
      expect(marks()).toEqual([])
      expect(marksBox().element.children).toHaveLength(0)
      expect(wrapper.emitted('contactMade')).toBeUndefined()
    })

    it('becomes the whole window with the first message, and says so once', async () => {
      mountWindow(MEMBER, { fromGroup: GROUP, firstContact: true })
      await threadSays({ exists: false, mutedByMe: false, countsInMenu: true })
      const button = sendButton().element
      const meta = wrapper.find('[data-test="contact-window-meta"]').element

      await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
      // The same button and the same line over it, where they stood: the marks come in beside it,
      // the figures into the line once the page has the contact's row.
      expect(sendButton().element).toBe(button)
      expect(wrapper.find('[data-test="contact-window-meta"]').element).toBe(meta)
      expect(marks()).toEqual(['contact-window-video', 'contact-window-bell', 'heart'])
      expect(thread().attributes('data-text-only')).toBe('false')
      expect(wrapper.emitted('contactMade')).toHaveLength(1)

      await threadSays({ exists: true, mutedByMe: true, countsInMenu: true })
      expect(wrapper.emitted('contactMade')).toHaveLength(1)
    })

    // The page's list was behind: the two have written already. The whole window at once, and the
    // page is told, so that it puts the server's row in.
    it('is the whole window at once where a conversation is there already', async () => {
      mountWindow(MEMBER, { fromGroup: GROUP, firstContact: true })
      await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })

      expect(sendButton().exists()).toBe(true)
      expect(wrapper.emitted('contactMade')).toHaveLength(1)
    })

    it('greets from a group a contact too, in the whole window', async () => {
      mountWindow(CONTACT, { fromGroup: GROUP })

      expect(sendButton().exists()).toBe(true)
      expect(thread().attributes('data-text-only')).toBe('false')
      expect(thread().attributes('data-greeting')).toBe(
        'chatThread.firstContactGreeting {"name":"Carla-Sonne"}',
      )
      await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
      expect(wrapper.emitted('contactMade')).toBeUndefined()
    })

    it('greets nobody opened from anywhere else', () => {
      mountWindow()

      expect(thread().attributes('data-greeting')).toBe('')
      expect(thread().attributes('data-text-only')).toBe('false')
    })
  })

  // AS-023: the member's own picture of this person, and the ways to it at the circle.
  describe("the member's own picture of this person", () => {
    const CARLA = CONTACT.user.gradidoID
    const keepCarla = async () => {
      startKeptPictures('me-id', 'home-uuid')
      await setKeptPicture({ mutate: () => Promise.resolve({ data: {} }) }, CONTACT.user, {
        small: 'MINE',
        full: 'MINE-FULL',
      })
    }
    const pictureWindow = () => wrapper.find('[data-test="kept-picture-window"]')

    afterEach(() => {
      faces.shown = {}
      faces.own = {}
      forgetKeptPictures()
    })

    it('opens the picture window from the circle itself where it shows letters', async () => {
      mountWindow()
      const letters = wrapper.find('[data-test="contact-window-letters"]')
      expect(letters.attributes('aria-label')).toBe('keptPicture.choose {"name":"Carla-Sonne"}')
      expect(pictureWindow().attributes('data-open')).toBe('false')

      await letters.trigger('click')

      expect(pictureWindow().attributes('data-open')).toBe('true')
      expect(pictureWindow().attributes('data-name')).toBe('Carla-Sonne')
      expect(wrapper.find('[data-test="contact-window-sign"]').exists()).toBe(false)
    })

    it('offers a pencil beside her face, for a picture of my own', async () => {
      faces.shown[CARLA] = 'data:image/jpeg;base64,HERS'
      faces.own[CARLA] = 'data:image/jpeg;base64,HERS'
      mountWindow()
      expect(wrapper.find('[data-test="contact-window-letters"]').exists()).toBe(false)
      const pencil = wrapper.find('[data-test="contact-window-picture"]')
      expect(pencil.attributes('aria-label')).toBe('keptPicture.choose {"name":"Carla-Sonne"}')

      await pencil.trigger('click')

      expect(pictureWindow().attributes('data-open')).toBe('true')
    })

    it('shows her own picture small at the circle where mine covers it', async () => {
      await keepCarla()
      faces.shown[CARLA] = 'data:image/jpeg;base64,MINE'
      faces.own[CARLA] = 'data:image/jpeg;base64,HERS'
      mountWindow()
      const sign = wrapper.find('[data-test="contact-window-sign"]')
      expect(sign.find('img').attributes('src')).toBe('data:image/jpeg;base64,HERS')
      expect(sign.attributes('aria-label')).toBe('keptPicture.both {"name":"Carla-Sonne"}')
      expect(wrapper.find('[data-test="contact-window-picture"]').exists()).toBe(false)

      await sign.trigger('click')

      expect(pictureWindow().attributes('data-open')).toBe('true')
    })

    it('offers to change my picture where she has none of her own', async () => {
      await keepCarla()
      faces.shown[CARLA] = 'data:image/jpeg;base64,MINE'
      mountWindow()

      expect(wrapper.find('[data-test="contact-window-sign"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="contact-window-picture"]').attributes('aria-label')).toBe(
        'keptPicture.change {"name":"Carla-Sonne"}',
      )
    })
  })

  it('names the person, their community and their face', () => {
    mountWindow()

    expect(wrapper.find('[data-test="contact-window-name"]').text()).toBe('Carla-Sonne')
    expect(wrapper.find('[data-test="contact-window-community"]').text()).toBe('Gradido-Akademie')
    expect(wrapper.find('[data-test="avatar"]').attributes('data-initials')).toBe('CA')
  })

  // The three numbers come from the same answer as the list: since when, how many, how
  // recently (KF-010).
  it('says since when, how often and how recently', () => {
    const meta = mountWindow().find('[data-test="contact-window-meta"]').text()

    expect(meta).toContain('contacts.since')
    expect(meta).toContain('monthAndYear(2026-07-04T10:00:00.000Z)')
    expect(meta).toContain('contacts.bookings:12')
    expect(meta).toContain('contacts.last')
  })

  /**
   * The two numbers are ONE link into the booking list narrowed to this person (Bernd,
   * 04.09.2026): the newest booking stands on top there, so "how many" and "when was the
   * last" open the same door. "Since when" leads nowhere and is not part of it.
   */
  it('leads from the two numbers into the bookings with this person', () => {
    mountWindow()
    const link = wrapper.find('[data-test="contact-window-bookings"]')

    expect(JSON.parse(link.attributes('data-to'))).toEqual({
      path: '/transactions',
      query: { with: 'carla-id', community: 'home-uuid' },
    })
    expect(link.text()).toContain('contacts.bookings:12')
    expect(link.text()).toContain('contacts.last')
    expect(link.text()).not.toContain('contacts.since')
  })

  it('names the community of a member from elsewhere in that link', () => {
    mountWindow(STRANGER)
    const link = wrapper.find('[data-test="contact-window-bookings"]')
    expect(JSON.parse(link.attributes('data-to')).query).toEqual({
      with: 'sarah-id',
      community: 'provence-uuid',
    })
  })

  // ⛔ Read off the RENDERED text, because that is where it went wrong: Vue deletes a
  // whitespace-only node with a newline between two elements rather than condensing it,
  // and the line read "…07/2026·12 Buchungen · zuletzt…" -- one dot glued, the next spaced.
  it('spaces every separator the same, on both sides', () => {
    const meta = mountWindow().find('[data-test="contact-window-meta"]').text()
    expect(meta).toMatch(/contacts\.since \S+ · contacts\.bookings:12 · contacts\.last/)
  })

  /**
   * The window opened from a BOOKING row (KF-010): that row names the member but knows
   * nothing about how many bookings there were in all, so it arrives as `{ user }` alone
   * and the figures follow from a lookup (useContactWindow.openMember).
   *
   * ⛔ Nothing guessed in the meantime. `new Date(undefined)` prints "Invalid Date" and a
   * plural rule handed no number throws -- so the line is empty until all three are there,
   * and the two buttons, the heart and the name are all fully usable while it is.
   */
  describe('opened on a member whose figures are not in yet', () => {
    const justTheMember = { user: CONTACT.user }

    it('says nothing rather than guessing, and offers no way into the bookings', () => {
      mountWindow(justTheMember)

      expect(wrapper.find('[data-test="contact-window-meta"]').text()).toBe('')
      expect(wrapper.find('[data-test="contact-window-bookings"]').exists()).toBe(false)
    })

    // ⚠️ The empty line KEEPS ITS PLACE. Letting it collapse moved both buttons up a line
    // and dropped them back down when the answer landed -- under a finger already on its
    // way to one of them.
    it('holds the line open so nothing under it moves when the figures land', () => {
      mountWindow(justTheMember)

      expect(wrapper.find('[data-test="contact-window-meta"]').exists()).toBe(true)
    })

    it('still names the member and still offers to send them Gradido', () => {
      mountWindow(justTheMember)

      expect(wrapper.find('[data-test="contact-window-name"]').text()).toBe('Carla-Sonne')
      expect(sendButton().exists()).toBe(true)
    })

    // The address hangs off `homeCommunity`, which a booking row does not carry either --
    // and an address invented for the wrong host is what that line exists to prevent.
    it('leaves the address away until the lookup says whose community it is', () => {
      mountWindow(justTheMember)

      expect(wrapper.find('[data-test="contact-window-address"]').exists()).toBe(false)
    })

    it('shows the whole line once the figures arrive', async () => {
      mountWindow(justTheMember)
      await wrapper.setProps({ contact: CONTACT })

      expect(wrapper.find('[data-test="contact-window-meta"]').text()).toMatch(
        /contacts\.since \S+ · contacts\.bookings:12 · contacts\.last/,
      )
      expect(wrapper.find('[data-test="contact-window-bookings"]').exists()).toBe(true)
    })

    // The thread needs the pair and nothing else, so it does not wait for the lookup that
    // brings the figures -- the member reads while the line above is still empty.
    it('already has the thread, before the figures are in', () => {
      mountWindow(justTheMember)
      const thread = wrapper.find('[data-test="chat-thread"]')

      expect(thread.exists()).toBe(true)
      expect(thread.attributes('data-who')).toBe('carla-id')
    })

    // ⛔ And it is the SAME thread afterwards: the figures landing is not a new person, and a
    // new thread would ask the server again and flash an empty box under a reading eye.
    it('keeps that thread when the figures land', async () => {
      mountWindow(justTheMember)
      await wrapper.setProps({ contact: CONTACT })

      expect(threadsMade).toEqual(['carla-id'])
    })

    /**
     * ⛔ Also where the row named the member WITHOUT a community and the lookup brings it
     * (LOG-036): null is this community, the server reads it so, and the key writes it so. It
     * made a new thread before -- asked the server again, and dropped a bell's answer on its way.
     */
    it('keeps the thread when the lookup fills in the community', async () => {
      mountWindow({ user: { ...CONTACT.user, communityUuid: null } })
      expect(wrapper.find('[data-test="chat-thread"]').attributes('data-key')).toBe(
        'home-uuid/carla-id',
      )

      await wrapper.setProps({ contact: CONTACT })

      expect(threadsMade).toEqual(['carla-id'])
      expect(wrapper.find('[data-test="chat-thread"]').attributes('data-key')).toBe(
        'home-uuid/carla-id',
      )
    })

    // …and an answer about the bell that was on its way still lands: it is the same person.
    it('still hears the bell answer that was on its way while the community came in', async () => {
      let fail
      serverCounts.mockImplementation(
        () =>
          new Promise((_resolve, reject) => {
            fail = reject
          }),
      )
      mountWindow({ user: { ...CONTACT.user, communityUuid: null } })
      await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
      await bell().trigger('click')
      await wrapper.find('[data-test="chat-bell-counts"]').setValue(false)
      await flushPromises()

      await wrapper.setProps({ contact: CONTACT })
      fail(new Error('Network error'))
      await flushPromises()
      expect(bell().classes()).not.toContain('is-muted')
      expect(toastError).toHaveBeenCalledWith('Network error')
    })
  })

  /**
   * The second source of the contact list (KF-012): somebody who came here over this member,
   * or who showed it to them. The window has the room the row does not, so where there are
   * both a count and an origin it says both.
   */
  describe('a contact off the referral trace', () => {
    const ARRIVED = { ...CONTACT, bookings: 0, origin: 'ARRIVAL' }

    it('says since when and how they met, and nothing about bookings', () => {
      mountWindow(ARRIVED)
      const meta = wrapper.find('[data-test="contact-window-meta"]').text()

      expect(meta).toContain('contacts.since')
      expect(wrapper.find('[data-test="contact-window-origin"]').text()).toBe(
        'contacts.origin.arrival',
      )
      expect(meta).not.toContain('contacts.bookings')
      expect(meta).not.toContain('contacts.last')
    })

    /**
     * ⛔ And no door onto an empty room. Narrowed to somebody with no bookings the list
     * behind this link has no rows -- the server says so in ContactResolver.test -- so the
     * link would open a page that says "nothing here" about a person one is looking at.
     */
    it('offers no way into a booking list that has nothing in it', () => {
      mountWindow(ARRIVED)
      expect(wrapper.find('[data-test="contact-window-bookings"]').exists()).toBe(false)
      // Gegenprobe: the same window WITH bookings does offer it, so the assertion above
      // measures the zero and not a link that has gone missing everywhere.
      wrapper.unmount()
      mountWindow({ ...CONTACT, origin: 'ARRIVAL' })
      expect(wrapper.find('[data-test="contact-window-bookings"]').exists()).toBe(true)
    })

    it('shows BOTH lines for somebody who is a counterparty and an arrival', () => {
      mountWindow({ ...CONTACT, origin: 'ARRIVAL' })
      const meta = wrapper.find('[data-test="contact-window-meta"]').text()

      expect(meta).toContain('contacts.since')
      expect(meta).toContain('contacts.bookings:12')
      expect(wrapper.find('[data-test="contact-window-origin"]').text()).toBe(
        'contacts.origin.arrival',
      )
    })

    it('says it the other way round for whoever showed this member Gradido', () => {
      mountWindow({ ...CONTACT, bookings: 0, origin: 'REFERRER' })
      expect(wrapper.find('[data-test="contact-window-origin"]').text()).toBe(
        'contacts.origin.referrer',
      )
    })

    // ⚠️ A server one version ahead could name an origin this wallet has no word for.
    it('draws no origin line for a value it does not know', () => {
      mountWindow({ ...CONTACT, bookings: 0, origin: 'SOMETHING_NEW' })
      expect(wrapper.find('[data-test="contact-window-origin"]').exists()).toBe(false)
    })
  })

  // E-059, and Bernd on 01.10.2026: outside the contacts page "Weiterleiten" did nothing -- only
  // that page listened for it. The window asks where to itself, whoever opened it.
  describe('forwarding a message of its thread', () => {
    const dialog = () => wrapper.find('[data-test="chat-forward"]')
    const message = { id: 3, messageUuid: 'uuid-3', body: 'Flohmarkt' }

    it('asks where to in a dialog over itself, naming its person as the writer', async () => {
      mountWindow()
      expect(dialog().attributes('data-open')).toBe('false')

      await wrapper.findComponent({ name: 'ChatThread' }).vm.$emit('forwardMessage', message)

      expect(dialog().attributes()).toMatchObject({
        'data-open': 'true',
        'data-message': 'uuid-3',
        'data-writer': wrapper.find('[data-test="chat-thread"]').attributes('data-alias'),
      })
      expect(dialog().attributes('data-writer')).not.toBe('')
    })

    it('hands nothing up: nobody around the window has to listen', async () => {
      mountWindow()
      await wrapper.findComponent({ name: 'ChatThread' }).vm.$emit('forwardMessage', message)
      expect(wrapper.emitted('forwardMessage')).toBeUndefined()
    })

    it('closes the dialog when it says so, and opens it again for another message', async () => {
      mountWindow()
      const thread = wrapper.findComponent({ name: 'ChatThread' })
      await thread.vm.$emit('forwardMessage', message)
      await wrapper
        .findComponent({ name: 'ChatForwardDialog' })
        .vm.$emit('update:modelValue', false)
      expect(dialog().attributes('data-open')).toBe('false')

      await thread.vm.$emit('forwardMessage', { ...message, messageUuid: 'uuid-4' })
      expect(dialog().attributes()).toMatchObject({ 'data-open': 'true', 'data-message': 'uuid-4' })
    })
  })

  /**
   * ⛔ The meta block must not COLLAPSE while the figures are on their way: it used to move
   * both buttons up a line and drop them back down under a finger already reaching for one.
   * The reservation lives in the stylesheet, which is the only place jsdom lets it be seen,
   * and nothing else holds it -- the empty-line test above passes with or without the rule.
   *
   * ⚠️ Comments stripped first. The rule is explained in prose right beside it, and a search
   * over the raw text would find its own explanation and survive the deletion.
   */
  it('reserves the height of the meta line in the stylesheet', () => {
    const source = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), 'ContactWindow.module.scss'),
      'utf8',
    )
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '')
    const meta = code.match(/\.contact-window-meta\s*\{[^}]*\}/)

    expect(meta, '.contact-window-meta no longer exists').not.toBeNull()
    expect(meta[0]).toMatch(/min-height:\s*[\d.]+em/)
    // Gegenprobe on the stripping itself: the phrase stands in comments as well as in rules,
    // so there are fewer of it once the comments are gone. (Counted against the raw text
    // rather than as "exactly one": the grips have a `min-height` of their own now.)
    expect(source.match(/min-height/g).length).toBeGreaterThan(code.match(/min-height/g).length)
  })

  it('closes on the way into the bookings, as it does for the send form', async () => {
    mountWindow()
    await wrapper.find('[data-test="contact-window-bookings"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  // A cmd-click opens the bookings in a NEW tab and leaves this one where it is -- so the
  // window stays too; closing it left the member with nothing to look at here.
  it('stays open when the click opens the bookings elsewhere', async () => {
    mountWindow()
    await wrapper.find('[data-test="contact-window-bookings"]').trigger('click', { metaKey: true })
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  // The button: the send form with the person already named, as the map's profile window opens it.
  it('sends Gradido to the send form, with the person already named', async () => {
    mountWindow()
    await sendButton().trigger('click')

    // ⛔ The mode is named although only this way is left. This window stands beside /send,
    // so a tap only changes the params and the query -- the form is patched, not rebuilt --
    // and without it a form already in e-mail mode would stay there.
    expect(pushSpy).toHaveBeenCalledWith({
      path: '/send/home-uuid/carla-id',
      query: { art: 'send' },
    })
  })

  it('sends a member of another community down the same road', async () => {
    mountWindow(STRANGER)
    await sendButton().trigger('click')

    expect(pushSpy).toHaveBeenCalledWith({
      path: '/send/provence-uuid/sarah-id',
      query: { art: 'send' },
    })
  })

  it('closes itself on the way out, so it is not standing open behind the form', async () => {
    mountWindow()
    await sendButton().trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  /**
   * W2: "Danke sagen" under a video call of the member's own, in the thread, leads where the
   * button does -- the send form with this person, the window closed. One way there: the thread
   * does not push a route of its own, which would leave this window standing over the form.
   */
  it('takes "Danke sagen" from the thread down the button’s road', async () => {
    mountWindow(STRANGER)

    await wrapper.findComponent({ name: 'ChatThread' }).vm.$emit('thank')
    await flushPromises()

    expect(pushSpy).toHaveBeenCalledTimes(1)
    expect(pushSpy).toHaveBeenCalledWith({
      path: '/send/provence-uuid/sarah-id',
      query: { art: 'send' },
    })
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  /**
   * E-043: the form's "Zurück" leads back into this conversation. The window hands its place over
   * before it opens the form -- the address a chat mail's reply button has -- and takes it back
   * where the form is not reached.
   */
  describe('the way back from the send form', () => {
    it('is handed over before the form is opened', async () => {
      mountWindow()
      await sendButton().trigger('click')
      await flushPromises()

      expect(sendReturn.put).toHaveBeenCalledTimes(1)
      expect(sendReturn.put).toHaveBeenCalledWith({
        to: '/send/home-uuid/carla-id',
        back: { path: '/contacts', query: { with: 'carla-id', community: 'home-uuid' } },
      })
      expect(sendReturn.put.mock.invocationCallOrder[0]).toBeLessThan(
        pushSpy.mock.invocationCallOrder[0],
      )
      expect(sendReturn.drop).not.toHaveBeenCalled()
    })

    it('names the conversation of a member of another community by their community', async () => {
      mountWindow(STRANGER)
      await wrapper.findComponent({ name: 'ChatThread' }).vm.$emit('thank')
      await flushPromises()

      expect(sendReturn.put).toHaveBeenCalledWith({
        to: '/send/provence-uuid/sarah-id',
        back: { path: '/contacts', query: { with: 'sarah-id', community: 'provence-uuid' } },
      })
    })

    /**
     * E-092 (Bernd, 16.11.2026): opened over a group, "Zurück" leads into the group -- for
     * somebody who is no contact yet, whom the conversation's address would not open, and for a
     * contact as well, as "Danke sagen" in the group does.
     */
    it('leads into the group from the window`s first form', async () => {
      mountWindow(
        { user: { ...CONTACT.user }, homeCommunity: true },
        { fromGroup: GROUP, firstContact: true },
      )
      await threadSays({ exists: false, mutedByMe: false, countsInMenu: true })
      await sendButton().trigger('click')
      await flushPromises()

      expect(sendReturn.put).toHaveBeenCalledWith({
        to: '/send/home-uuid/carla-id',
        back: { path: '/contacts', query: { group: GROUP } },
      })
      expect(pushSpy).toHaveBeenCalledWith({
        path: '/send/home-uuid/carla-id',
        query: { art: 'send' },
      })
      expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    })

    it('leads into the group from a contact opened over it, "Danke sagen" too', async () => {
      mountWindow(STRANGER, { fromGroup: GROUP })
      await wrapper.findComponent({ name: 'ChatThread' }).vm.$emit('thank')
      await flushPromises()

      expect(sendReturn.put).toHaveBeenCalledWith({
        to: '/send/provence-uuid/sarah-id',
        back: { path: '/contacts', query: { group: GROUP } },
      })
    })

    // The same person tapped twice beside /send: the router refuses the second navigation.
    it('is taken back where the form is not reached', async () => {
      pushSpy.mockResolvedValueOnce({ type: 16 })
      mountWindow()
      await sendButton().trigger('click')
      await flushPromises()

      expect(sendReturn.drop).toHaveBeenCalledTimes(1)
      expect(sendReturn.drop).toHaveBeenCalledWith(sendReturn.put.mock.results[0].value)
    })
  })

  /**
   * ⛔ No "send e-mail" in the window any more (E-031): the short mail is the compose bar's
   * box, the long one the send form's tab. The key is gone with the button -- read in the
   * source, comments stripped, so a leftover in a comment does not count and one in code does.
   */
  it('has no e-mail button and no word for one', () => {
    mountWindow()
    expect(wrapper.find('[data-test="contact-window-email"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="contact-window-send-ways"]').exists()).toBe(false)
    expect(styleOf('ContactWindow.tsx')).not.toContain('contacts.sendEmail')
  })

  /**
   * The name has its line to itself (Bernd, 26.09.2026): the marks that stood behind it took a
   * long name's room on a phone, and went down beside the send button.
   */
  it('gives the name its line to itself', async () => {
    mountWindow()
    await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
    const who = wrapper.find('.contact-window-who')

    expect(who.find('[data-test="contact-window-name"]').text()).toBe('Carla-Sonne')
    for (const mark of ['heart', 'contact-window-bell', 'contact-window-video']) {
      expect(who.find(`[data-test="${mark}"]`).exists(), mark).toBe(false)
    }
  })

  /**
   * Beside the send button, at the right end of its row, in Bernd's order (26.09.2026): the
   * camera, the bell, the heart. The heart at the very right, where it stands in every list --
   * the same component (E-030); the bell next to it, both marks of one's own on this person; the
   * camera next to the button, as it too is a way of getting in touch. The order of the DOM is
   * the order a keyboard reaches them in: the button first.
   */
  it('puts camera, bell and heart at the right of the send button, in this order', async () => {
    mountWindow()
    await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })

    const [button, marks] = wrapper.find('.contact-window-send').element.children
    expect(button.getAttribute('data-test')).toBe('contact-window-send')
    expect(marks.getAttribute('data-test')).toBe('contact-window-marks')
    expect([...marks.children].map((e) => e.getAttribute('data-test'))).toEqual([
      'contact-window-video',
      'contact-window-bell',
      'heart',
    ])
    expect(marks.lastElementChild.getAttribute('data-id')).toBe('carla-id')
  })

  // Before the first message there is no bell (E-024), and the heart stays at the right end.
  it('keeps the heart at the right end where there is no bell', async () => {
    mountWindow()
    await threadSays({ exists: false, mutedByMe: false, countsInMenu: true })

    const marks = wrapper.find('[data-test="contact-window-marks"]').element
    expect([...marks.children].map((e) => e.getAttribute('data-test'))).toEqual([
      'contact-window-video',
      'heart',
    ])
  })

  // Before the first message there is nothing to mute (E-024), and nothing is known before the
  // thread has said so.
  it('shows the bell only where there is a conversation', async () => {
    mountWindow()
    expect(bell().exists()).toBe(false)

    await threadSays({ exists: false, mutedByMe: false, countsInMenu: true })
    expect(bell().exists()).toBe(false)

    await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
    expect(bell().exists()).toBe(true)
  })

  // Another person is another conversation: nothing of the last one's bell stays up.
  it('forgets the bell of the person before', async () => {
    mountWindow()
    await threadSays({ exists: true, mutedByMe: true, countsInMenu: true })
    expect(bell().exists()).toBe(true)

    await wrapper.setProps({ contact: STRANGER })

    expect(bell().exists()).toBe(false)
  })

  /**
   * One way out, with its word (Bernd, 24.09.2026, at the device: the coin alone behind the
   * name was not taken for a button), under the figures and above the line where the thread
   * begins -- and no "Send e-mail" beside it. The marks share its row (26.09.2026), without a
   * word of their own.
   */
  it('offers one way out, with its word, under the figures and above the thread', async () => {
    mountWindow()
    await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
    const row = wrapper.find('.contact-window-send')
    const meta = wrapper.find('[data-test="contact-window-meta"]').element
    const thread = wrapper.find('[data-test="chat-thread"]').element

    expect(row.element.children).toHaveLength(2)
    expect(sendButton().text()).toBe('contacts.sendGradido')
    expect(row.text()).toBe('contacts.sendGradido')
    expect(meta.compareDocumentPosition(row.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    expect(row.element.compareDocumentPosition(thread) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    expect(wrapper.find('[data-test="contact-window-coin"]').exists()).toBe(false)
  })

  // The send form's own white coin, as on the map's button; the word says it, so the glyph is
  // hidden from a screen reader.
  it('shows the white coin of the send form on it', () => {
    mountWindow()
    const glyph = sendButton().find('img')

    expect(glyph.attributes('src')).toBe('/img/svg/gdd_coin_sw.svg')
    expect(glyph.attributes('alt')).toBe('')
    expect(glyph.attributes('aria-hidden')).toBe('true')
  })

  /**
   * The pin (Bernd, 09.10.2026): a contact one has in the chat can be found on the find map as
   * well. Beside the camera, there only for somebody who stands on the map, and only for a
   * member who may open the map themselves; a tap leads to the map, which marks the person.
   */
  describe('the pin: this person on the find map', () => {
    const pin = () => wrapper.find('[data-test="contact-window-map"]')
    const onTheMap = { position: { lat: 49.3, lng: 9.7 } }
    const notHeld = () =>
      Object.assign(new Error('community-user/profile: HTTP 404'), { status: 404 })

    /** An answer that is still on its way. */
    const held = () => {
      let settle
      let refuse
      const promise = new Promise((resolve, reject) => {
        settle = resolve
        refuse = reject
      })
      return { promise, resolve: settle, reject: refuse }
    }

    /** The member may open the map: the instance has one, they are findable, they have a home. */
    const mayOpenTheMap = () => {
      config.MATCHING_ACTIVE = true
      storeState.gmsAllowed = true
      storeState.userLocation = { latitude: 49.28, longitude: 9.69 }
    }

    /** The thread's first word: with it the camera and the bell are there. */
    const threadSpoke = () => threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
    const marksNow = () =>
      [...wrapper.find('[data-test="contact-window-marks"]').element.children].map((e) =>
        e.getAttribute('data-test'),
      )

    beforeEach(() => {
      mayOpenTheMap()
      mapProfile.mockResolvedValue(onTheMap)
    })

    it('asks the GMS about the pair when the window opens, and shows the pin with its answer', async () => {
      const answer = held()
      mapProfile.mockReturnValue(answer.promise)
      mountWindow()
      await threadSpoke()

      expect(mapProfile).toHaveBeenCalledTimes(1)
      expect(mapProfile).toHaveBeenCalledWith('carla-id', 'home-uuid')
      // Nothing is offered on a guess: no pin before the GMS has answered.
      expect(pin().exists()).toBe(false)

      answer.resolve(onTheMap)
      await flushPromises()
      expect(pin().exists()).toBe(true)
    })

    it('is a button that says whom the map will show', async () => {
      mountWindow()
      await threadSpoke()

      expect(pin().element.tagName).toBe('BUTTON')
      expect(pin().attributes('type')).toBe('button')
      expect(pin().attributes('aria-label')).toBe('contacts.showOnMap {"name":"Carla-Sonne"}')
      expect(pin().attributes('title')).toBe('contacts.showOnMap {"name":"Carla-Sonne"}')
      expect(pin().text()).toBe('')
    })

    it('stands at the left end, beside the camera', async () => {
      mountWindow()
      await threadSpoke()

      expect(marksNow()).toEqual([
        'contact-window-map',
        'contact-window-video',
        'contact-window-bell',
        'heart',
      ])
    })

    // ⛔ The marks hang at the right end of their row (held in the stylesheet test below), so a
    // mark that comes later pushes everything to its LEFT one place further left. The GMS's
    // answer comes after the thread's first word, or before it.
    describe('coming later than the other marks', () => {
      // After: the pin comes in at the left end, and the marks that stood there are the same
      // ones, in the same places counted from the right.
      it('comes in at the left end, so no mark that stands there moves', async () => {
        const answer = held()
        mapProfile.mockReturnValue(answer.promise)
        mountWindow()
        await threadSpoke()
        const before = marksNow()
        expect(before).toEqual(['contact-window-video', 'contact-window-bell', 'heart'])

        answer.resolve(onTheMap)
        await flushPromises()

        expect(marksNow().slice(-before.length)).toEqual(before)
        expect(marksNow()[0]).toBe('contact-window-map')
      })

      // Before: shown at once it would stand beside the heart, and the camera and the bell
      // would then push it two places to the left -- with the bell coming to stand where the pin
      // had been. So it waits for the thread.
      it('is held back until the thread has spoken, however early the GMS answers', async () => {
        mountWindow()
        await flushPromises()
        expect(mapProfile).toHaveBeenCalledTimes(1)
        expect(marksNow()).toEqual(['heart'])

        await threadSpoke()
        expect(marksNow()).toEqual([
          'contact-window-map',
          'contact-window-video',
          'contact-window-bell',
          'heart',
        ])
      })

      // Where there is no conversation yet the camera is there and the bell is not: the pin
      // still stands left of the camera.
      it('stands left of the camera where there is no bell', async () => {
        mountWindow()
        await threadSays({ exists: false, mutedByMe: false, countsInMenu: true })

        expect(marksNow()).toEqual(['contact-window-map', 'contact-window-video', 'heart'])
      })
    })

    it('leads to the map with the pair in its address, and closes the window on the way', async () => {
      mountWindow(STRANGER)
      await threadSpoke()
      await pin().trigger('click')

      expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
      expect(pushSpy).toHaveBeenCalledTimes(1)
      expect(pushSpy).toHaveBeenCalledWith({
        path: '/matching/karte',
        query: { with: 'sarah-id', community: 'provence-uuid' },
      })
    })

    it('shows no pin for somebody the GMS does not hold', async () => {
      mapProfile.mockRejectedValue(notHeld())
      mountWindow()
      await threadSpoke()

      expect(mapProfile).toHaveBeenCalledTimes(1)
      expect(pin().exists()).toBe(false)
    })

    it('shows no pin for somebody held without a usable point', async () => {
      mapProfile.mockResolvedValue({ position: { lat: undefined, lng: undefined } })
      mountWindow()
      await threadSpoke()

      expect(pin().exists()).toBe(false)
      // And the control: with a usable point the same window shows it.
      mapProfile.mockResolvedValue(onTheMap)
      await wrapper.setProps({ contact: STRANGER })
      await threadSpoke()
      expect(pin().exists()).toBe(true)
    })

    // The map's own door (`mayFind`): a position AND the permission to be found. Without both
    // the GMS is not asked at all -- the question would carry the id of the one who asks.
    it.each([
      ['an instance without the find map', () => delete config.MATCHING_ACTIVE],
      ['a member who is not findable', () => (storeState.gmsAllowed = false)],
      ['a member without a home on the map', () => (storeState.userLocation = null)],
    ])('neither asks nor shows a pin for %s', async (_, without) => {
      without()
      mountWindow()
      await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })

      expect(mapProfile).not.toHaveBeenCalled()
      expect(pin().exists()).toBe(false)
      // And the control: the other marks are there.
      expect(wrapper.find('[data-test="contact-window-video"]').exists()).toBe(true)
    })

    // Opened from a booking row the member comes without a community (useContactWindow.openMember):
    // the GMS is asked with this community's uuid, and the lookup that fills the community in a
    // moment later is the same person -- no second question, and the pin stays.
    it('asks with this community for a member who names none, once', async () => {
      mountWindow({ user: { gradidoID: 'carla-id', alias: 'Carla-Sonne' } })
      await threadSpoke()

      expect(mapProfile).toHaveBeenCalledTimes(1)
      expect(mapProfile).toHaveBeenCalledWith('carla-id', 'HOME-UUID')
      expect(pin().exists()).toBe(true)

      await wrapper.setProps({ contact: CONTACT })
      await flushPromises()
      expect(mapProfile).toHaveBeenCalledTimes(1)
      expect(pin().exists()).toBe(true)
    })

    it('lets the pin go with the person: another one is asked about anew', async () => {
      mountWindow()
      await threadSpoke()
      expect(pin().exists()).toBe(true)

      const answer = held()
      mapProfile.mockReturnValue(answer.promise)
      await wrapper.setProps({ contact: STRANGER })
      await threadSpoke()
      // Carla's pin does not stand under Sarah's name while the GMS is asked about Sarah.
      expect(pin().exists()).toBe(false)
      expect(mapProfile).toHaveBeenCalledTimes(2)
      expect(mapProfile).toHaveBeenLastCalledWith('sarah-id', 'provence-uuid')

      answer.reject(notHeld())
      await flushPromises()
      expect(pin().exists()).toBe(false)
    })

    it('does not show one person the answer about another', async () => {
      const aboutCarla = held()
      mapProfile.mockReturnValueOnce(aboutCarla.promise)
      mountWindow()
      await flushPromises()

      // Sarah is not on the map; the answer about Carla says she is, and comes late.
      mapProfile.mockRejectedValueOnce(notHeld())
      await wrapper.setProps({ contact: STRANGER })
      await threadSpoke()
      aboutCarla.resolve(onTheMap)
      await flushPromises()

      expect(pin().exists()).toBe(false)
      // And the control: the window would show a pin now, had the answer been Sarah's.
      expect(wrapper.find('[data-test="contact-window-video"]').exists()).toBe(true)
    })

    it('asks nobody while the window is closed, and anew when it opens again', async () => {
      mountWindow(CONTACT, { modelValue: false })
      await flushPromises()
      expect(mapProfile).not.toHaveBeenCalled()

      await wrapper.setProps({ modelValue: true })
      await threadSpoke()
      expect(mapProfile).toHaveBeenCalledTimes(1)
      expect(pin().exists()).toBe(true)

      // Closed: what was said about the person is let go, also an answer that is still to come.
      const late = held()
      mapProfile.mockReturnValue(late.promise)
      await wrapper.setProps({ modelValue: false })
      await wrapper.setProps({ modelValue: true })
      expect(mapProfile).toHaveBeenCalledTimes(2)
      expect(pin().exists()).toBe(false)
    })

    // The first form (E-055): somebody met in a group who is no contact yet gets a first word and
    // nothing else. The row the pin stands in comes with the first message -- and with it the
    // question.
    it('does not ask in the first form, and asks once the first message made a contact', async () => {
      mountWindow({ user: { ...CONTACT.user }, homeCommunity: true }, { firstContact: true })
      await threadSays({ exists: false, mutedByMe: false, countsInMenu: true })
      expect(mapProfile).not.toHaveBeenCalled()
      expect(pin().exists()).toBe(false)

      await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
      expect(mapProfile).toHaveBeenCalledTimes(1)
      expect(mapProfile).toHaveBeenCalledWith('carla-id', 'home-uuid')
      expect(pin().exists()).toBe(true)
    })
  })

  /** The same bell and choice as a group's (ChatBell; ChatGroupWindow.spec tries the rest). */
  describe('the bell', () => {
    const counts = () => wrapper.find('[data-test="chat-bell-counts"]')
    const byEmail = () => wrapper.find('[data-test="chat-bell-email"]')
    const openBell = async (said = {}) => {
      await threadSays({ exists: true, mutedByMe: false, countsInMenu: true, ...said })
      await bell().trigger('click')
      await flushPromises()
    }
    const held = (server) => {
      const answers = []
      server.mockImplementation(
        () => new Promise((resolve, reject) => answers.push({ resolve, reject })),
      )
      return answers
    }

    it('opens the choice about this person, as the thread delivered it', async () => {
      mountWindow()
      await openBell({ mutedByMe: true, countsInMenu: false })
      const choice = wrapper.find('[data-test="chat-bell-choice"]')
      expect(choice.text()).toContain('chatBell.heading {"name":"Carla-Sonne"}')
      expect(choice.text()).toContain('chatThread.messagesByEmail')
      expect(counts().element.checked).toBe(false)
      expect(byEmail().element.checked).toBe(false)
      expect(bell().classes()).toContain('is-muted')
      expect(bell().attributes('aria-label')).toContain('chatBell.uncounted')
    })

    it('is not crossed for the mails alone', async () => {
      mountWindow()
      await threadSays({ exists: true, mutedByMe: true, countsInMenu: true })
      expect(bell().classes()).not.toContain('is-muted')
      expect(bell().attributes('aria-label')).toBe('chatBell.heading {"name":"Carla-Sonne"}')
    })

    it('takes the person out of the number by the pair, and has number and lists asked again', async () => {
      const answers = held(serverCounts)
      mountWindow()
      await openBell()
      await counts().setValue(false)
      expect(bell().classes()).toContain('is-muted')
      expect(serverCounts).toHaveBeenCalledWith({
        ref: { gradidoID: 'carla-id', communityUuid: 'home-uuid' },
        countsInMenu: false,
      })
      expect(refreshContactsPanel).not.toHaveBeenCalled()

      answers[0].resolve({ data: { setChatConversationCountsInMenu: true } })
      await flushPromises()
      expect(pollChatNow).toHaveBeenCalledTimes(1)
      expect(refreshContactsPanel).toHaveBeenCalledTimes(1)
      expect(counts().element.checked).toBe(false)
      expect(serverMutes).not.toHaveBeenCalled()
    })

    // The window takes the person from the page anew (useContactWindow's lookup): the thread has not
    // spoken again, what it said before the change is no news.
    it('keeps what was saved when the same person is handed in anew', async () => {
      serverCounts.mockResolvedValue({ data: { setChatConversationCountsInMenu: true } })
      mountWindow()
      await openBell()
      await counts().setValue(false)
      await flushPromises()
      await wrapper.setProps({ contact: { ...CONTACT, user: { ...CONTACT.user } } })
      await flushPromises()
      expect(bell().classes()).toContain('is-muted')
    })

    it('mutes the mails with the other box, and lifts it', async () => {
      serverMutes.mockResolvedValue({ data: { setChatConversationMuted: true } })
      mountWindow({ ...CONTACT, user: { ...CONTACT.user, communityUuid: null } })
      await openBell()
      await byEmail().setValue(false)
      await byEmail().setValue(true)
      await flushPromises()
      const ref = { gradidoID: 'carla-id', communityUuid: null }
      expect(serverMutes.mock.calls).toEqual([[{ ref, muted: true }], [{ ref, muted: false }]])
      expect(serverCounts).not.toHaveBeenCalled()
      expect(bell().classes()).not.toContain('is-muted')
    })

    it('goes back and says so where the server fails', async () => {
      serverCounts.mockRejectedValue(new Error('Network error'))
      mountWindow()
      await openBell()
      await counts().setValue(false)
      await flushPromises()
      expect(counts().element.checked).toBe(true)
      expect(toastError).toHaveBeenCalledWith('Network error')
    })

    // Pressed twice while nothing gets through: back to what the server holds.
    it('ends at what the server holds where two changes in a row fail', async () => {
      serverCounts.mockRejectedValue(new Error('Network error'))
      mountWindow()
      await openBell()
      await counts().setValue(false)
      await counts().setValue(true)
      await flushPromises()
      expect(counts().element.checked).toBe(true)
    })

    /**
     * The window stays and the person in it changes -- also to the same id in another community
     * (KF-004): an answer about the person before changes nothing here and holds up nothing here
     * (coderabbit, PR #3974).
     */
    it.each([
      ['another person', () => STRANGER],
      [
        'the same id in another community',
        () => ({ ...CONTACT, user: { ...CONTACT.user, communityUuid: 'provence-uuid' } }),
      ],
    ])('is not touched by a late answer, now showing %s', async (_, next) => {
      const answers = held(serverCounts)
      mountWindow()
      await openBell()
      await counts().setValue(false)
      await flushPromises()

      await wrapper.setProps({ contact: next() })
      expect(bell().exists()).toBe(false)
      await openBell()
      expect(counts().element.checked).toBe(true)
      await counts().setValue(false)
      await flushPromises()
      expect(serverCounts).toHaveBeenCalledTimes(2)
      expect(serverCounts.mock.calls[1][0].ref.communityUuid).toBe('provence-uuid')

      answers[0].reject(new Error('Network error'))
      await flushPromises()
      expect(counts().element.checked).toBe(false)
      expect(toastError).not.toHaveBeenCalled()
    })

    // Else two saves for one row are on their way at once, and the older may arrive last.
    it('sends the next change only after the one still on its way, back at the same person', async () => {
      const answers = held(serverCounts)
      mountWindow()
      await openBell()
      await counts().setValue(false)
      await flushPromises()
      await wrapper.setProps({ contact: STRANGER })
      await wrapper.setProps({ contact: CONTACT })
      await openBell()
      expect(counts().element.checked).toBe(false)
      await counts().setValue(true)
      await flushPromises()
      expect(serverCounts).toHaveBeenCalledTimes(1)

      answers[0].resolve({ data: { setChatConversationCountsInMenu: true } })
      await flushPromises()
      expect(serverCounts.mock.calls.map(([sent]) => sent.countsInMenu)).toEqual([false, true])
      expect(counts().element.checked).toBe(true)
    })

    it('keeps a newer press where an older one with the same value fails', async () => {
      const answers = held(serverCounts)
      mountWindow()
      await openBell()
      await counts().setValue(false)
      await counts().setValue(true)
      await counts().setValue(false)
      await flushPromises()
      answers[0].reject(new Error('Network error'))
      await flushPromises()
      expect(counts().element.checked).toBe(false)
      for (const next of [1, 2]) {
        answers[next].resolve({ data: { setChatConversationCountsInMenu: true } })
        await flushPromises()
      }
      expect(counts().element.checked).toBe(false)
    })

    // A window that only closed is no other person: a refusal is still said.
    it('still says what went wrong when the window only closed', async () => {
      const answers = held(serverCounts)
      mountWindow()
      await openBell()
      await counts().setValue(false)
      await flushPromises()
      await wrapper.setProps({ contact: null })
      answers[0].reject(new Error('Network error'))
      await flushPromises()
      expect(toastError).toHaveBeenCalledWith('Network error')
    })
  })

  describe('the video call', () => {
    const camera = () => wrapper.find('[data-test="contact-window-video"]')
    const dialog = () => wrapper.find('[data-test="chat-video-dialog"]')
    const inDialog = (name) => wrapper.find(`[data-test="chat-video-${name}"]`)

    /** A room as the server hands it out (V1): address, host, and who runs the server. */
    const ROOM = {
      url: 'https://meet.ffmuc.net/k7m2x9q4t8wz',
      host: 'meet.ffmuc.net',
      operator: 'Freifunk München (Freie Netze München e. V.)',
    }
    /**
     * The room with the default topic added (V4a) -- the form tried on two servers (Notiz §12).
     * Every call carries a topic: this is the address the invitation, the room's window and the
     * link in the dialog get when the field is left as it is.
     */
    const ROOM_WITH_DEFAULT = 'https://meet.ffmuc.net/k7m2x9q4t8wz#config.subject=%22Videoanruf%22'
    const topicField = () => wrapper.find('[data-test="chat-video-topic"]')

    /**
     * The room's window as `window.open` hands it back: it can be sent to an address and
     * closed, and it says whether it still reaches back to the wallet (`opener`).
     */
    let room
    let opens
    const browserOpens = (answer) => {
      room = { opener: window, closed: false, location: { href: '' }, close: vi.fn() }
      opens = vi.spyOn(window, 'open').mockImplementation(() => (answer === null ? null : room))
    }

    /** The question open, for a person with or without a conversation so far. */
    const asked = async ({ exists = true } = {}) => {
      mountWindow()
      await threadSays({ exists, mutedByMe: false, countsInMenu: true })
      await camera().trigger('click')
    }

    /** "Start call", pressed and let run to its end. */
    const start = async () => {
      await inDialog('start').trigger('click')
      await flushPromises()
    }

    /** A promise the test lets go of when it wants: what is on its way stays on its way. */
    const held = () => {
      let release
      const promise = new Promise((resolve) => {
        release = resolve
      })
      return { promise, release }
    }

    // Unlike the bell: nothing is known before the thread has said so, and a call may be how a
    // conversation begins -- so the camera stands once the thread has spoken, with or without one.
    it('stands once the thread has said what it knows, with a conversation or without', async () => {
      mountWindow()
      expect(camera().exists()).toBe(false)

      await threadSays({ exists: false, mutedByMe: false, countsInMenu: true })
      expect(camera().exists()).toBe(true)
      expect(bell().exists()).toBe(false)

      await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
      expect(camera().exists()).toBe(true)
    })

    // coderabbit, #4015: the window closed while the invitation was on its way -- the call is let
    // go as a cancel lets it go: the empty window closes, and no room is entered afterwards.
    it('lets the call go when the window is gone while the invitation is on its way', async () => {
      browserOpens()
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      const delivery = held()
      threadDelivers.mockReturnValue(delivery.promise)
      await asked()
      await inDialog('start').trigger('click')
      await flushPromises()
      expect(threadDelivers).toHaveBeenCalledTimes(1)

      wrapper.unmount()
      expect(room.close).toHaveBeenCalled()

      delivery.release(true)
      await flushPromises()
      expect(room.location.href).toBe('')
    })

    it('is gone again for the next person, until their thread has spoken', async () => {
      mountWindow()
      await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
      expect(camera().exists()).toBe(true)

      await wrapper.setProps({ contact: STRANGER })
      expect(camera().exists()).toBe(false)

      await threadSays({ exists: false, mutedByMe: false, countsInMenu: true })
      expect(camera().exists()).toBe(true)
    })

    // One of the marks: the bell's round button, its size, its focus ring (the stylesheet test
    // below), and a name that says what a tap starts -- the glyph says nothing to a screen
    // reader.
    it('is a button a keyboard reaches, named by what it starts and with whom', async () => {
      mountWindow()
      await threadSays({ exists: false, mutedByMe: false, countsInMenu: true })

      expect(camera().element.tagName).toBe('BUTTON')
      expect(camera().attributes('type')).toBe('button')
      expect(camera().attributes('tabindex')).toBeUndefined()
      expect(camera().classes()).toContain('contact-window-mark')
      expect(camera().attributes('aria-label')).toBe('chatThread.videoCall {"name":"Carla-Sonne"}')
      expect(camera().attributes('title')).toBe('chatThread.videoCall {"name":"Carla-Sonne"}')
    })

    it('asks first, and names the dialog by its question', async () => {
      await asked()

      expect(dialog().exists()).toBe(true)
      expect(inDialog('title').text()).toBe('chatThread.videoAskTitle {"name":"Carla-Sonne"}')
      expect(dialog().attributes('aria-label')).toBe(
        'chatThread.videoAskTitle {"name":"Carla-Sonne"}',
      )
      expect(inDialog('cancel').text()).toBe('form.cancel')
      expect(inDialog('start').text()).toBe('chatThread.videoStart')
    })

    // E-024: the first message of a pair goes by mail in any case -- nothing to choose, and the
    // sentence says so. After it, the box, empty.
    it('says the first message goes by mail as well, and offers no box for it', async () => {
      await asked({ exists: false })

      expect(inDialog('body').text()).toBe('chatThread.videoAskFirst {"name":"Carla-Sonne"}')
      expect(inDialog('email').exists()).toBe(false)
    })

    it('offers the box after the first message, empty', async () => {
      await asked({ exists: true })

      expect(inDialog('body').text()).toBe('chatThread.videoAskBody {"name":"Carla-Sonne"}')
      expect(inDialog('email').element.checked).toBe(false)
      // The compose bar's words -- a group's question says "to everybody" instead (E-053).
      expect(inDialog('email').element.closest('label').textContent.trim()).toBe(
        'chatThread.alsoByEmail',
      )
    })

    it('empties the box again for the next question', async () => {
      await asked({ exists: true })
      await inDialog('email').setValue(true)
      await inDialog('cancel').trigger('click')

      await camera().trigger('click')
      expect(inDialog('email').element.checked).toBe(false)
    })

    // V4a: the topic, filled in with the default for every question -- so "Start call" stays the
    // one click it was -- and nothing of the last question kept.
    it('fills the topic in with the default, and again for every question', async () => {
      await asked()
      expect(topicField().element.value).toBe('Videoanruf')

      await topicField().setValue('Lesekreis')
      await inDialog('cancel').trigger('click')
      await camera().trigger('click')

      expect(topicField().element.value).toBe('Videoanruf')
    })

    // Between the title and the sentence: a named text field, forty characters at most (the
    // topic stands encoded in the link), and under it the hint about who can read it -- tied to
    // the field, so a screen reader says it with the field.
    it('offers a named field for the topic, with the hint tied to it', async () => {
      await asked()

      const field = topicField()
      const label = wrapper.find(`label[for="${field.attributes('id')}"]`)
      const hint = inDialog('topic-hint')
      expect(field.element.tagName).toBe('INPUT')
      expect(field.attributes('type')).toBe('text')
      expect(field.attributes('id')).toBeTruthy()
      expect(label.text()).toBe('chatThread.videoTopic')
      expect(hint.text()).toBe('chatThread.videoTopicHint')
      expect(hint.attributes('id')).toBeTruthy()
      expect(field.attributes('aria-describedby')).toBe(hint.attributes('id'))
      expect(field.attributes('autocomplete')).toBe('off')

      const order = [...dialog().element.querySelectorAll('[data-test]')].map((element) =>
        element.getAttribute('data-test'),
      )
      expect(order.indexOf('chat-video-title')).toBeLessThan(order.indexOf('chat-video-topic'))
      expect(order.indexOf('chat-video-topic-hint')).toBeLessThan(order.indexOf('chat-video-body'))
    })

    /**
     * ⛔ No focus of its own. The real dialog's focus trap focuses the first element Tab reaches
     * as it switches on -- measured in Chrome, the field had the focus for 70 ms of every opening,
     * enough for a phone's keyboard. So the field is out of the tab order until the dialog says it
     * is open (`shown`); a tap focuses it all the same, and afterwards Tab reaches it.
     */
    it('keeps the field out of the tab order until the question is open, for every question', async () => {
      const question = () =>
        wrapper
          .findAllComponents({ name: 'BModal' })
          .find((modal) => modal.attributes('data-test') === 'chat-video-dialog')
      await asked()
      expect(topicField().attributes('tabindex')).toBe('-1')

      question().vm.$emit('shown')
      await flushPromises()
      expect(topicField().attributes('tabindex')).toBeUndefined()

      await inDialog('cancel').trigger('click')
      await camera().trigger('click')
      expect(topicField().attributes('tabindex')).toBe('-1')
    })

    it('takes forty characters in the field', async () => {
      await asked()

      expect(topicField().attributes('maxlength')).toBe('40')
    })

    // Typing replaces the default: the field marks what it holds when it gets the focus.
    it('marks the topic when the field gets the focus', async () => {
      await asked()
      const field = topicField().element
      field.setSelectionRange(3, 3)

      await topicField().trigger('focus')

      expect(field.selectionStart).toBe(0)
      expect(field.selectionEnd).toBe('Videoanruf'.length)
    })

    it('lets the question go on cancel, and makes no room', async () => {
      browserOpens()
      await asked()

      await inDialog('cancel').trigger('click')

      expect(dialog().exists()).toBe(false)
      expect(opens).not.toHaveBeenCalled()
      expect(serverRooms).not.toHaveBeenCalled()
    })

    /**
     * ⛔ The room's window is opened IN THE CLICK, before anything is awaited: a browser lets a
     * page open a window only in answer to a tap. The press is dispatched by hand and nothing
     * is awaited before the window is asked about -- a window opened after the first `await`
     * would not have been opened yet here.
     */
    it('opens the window for the room in the click itself, and cuts it off from the wallet', async () => {
      browserOpens()
      serverRooms.mockReturnValue(held().promise)
      await asked()

      inDialog('start').element.click()

      expect(opens).toHaveBeenCalledTimes(1)
      expect(opens).toHaveBeenCalledWith('', '_blank')
      expect(room.opener).toBeNull()
      expect(room.location.href).toBe('')
    })

    // Every call is another room; one out of the cache would put two conversations into one.
    it('asks for the room past the cache', async () => {
      browserOpens()
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      threadDelivers.mockResolvedValue(true)
      await asked()

      await start()

      expect(serverRooms).toHaveBeenCalledTimes(1)
      expect(serverRooms).toHaveBeenCalledWith({ query: chatVideoRoom, fetchPolicy: 'no-cache' })
    })

    /**
     * The invitation: the words in the sender's language, who runs the server, the address
     * last -- through the thread of THIS person, with the wish the box stands for.
     */
    it('sends the invitation through the thread, naming who runs the server', async () => {
      browserOpens()
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      threadDelivers.mockResolvedValue(true)
      await asked({ exists: true })

      await start()

      expect(threadDelivers).toHaveBeenCalledTimes(1)
      expect(threadDelivers).toHaveBeenCalledWith(
        {
          body: `chatThread.videoInvite ${JSON.stringify({ operator: ROOM.operator, url: ROOM_WITH_DEFAULT })}`,
          notify: 'NONE',
        },
        'carla-id',
      )
    })

    // Where the list names nobody, the invitation names the server's host.
    it("names the server's host where nobody is named as running it", async () => {
      browserOpens()
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: { ...ROOM, operator: null } } })
      threadDelivers.mockResolvedValue(true)
      await asked()

      await start()

      expect(threadDelivers.mock.calls[0][0].body).toBe(
        `chatThread.videoInvite ${JSON.stringify({ operator: ROOM.host, url: ROOM_WITH_DEFAULT })}`,
      )
    })

    /**
     * A topic of one's own (V4a): the invitation names it in words, on a line of its own, and
     * the address carries it for Jitsi -- the SAME address in the invitation and in the room's
     * window, made once.
     */
    it('names a topic of its own in the invitation, and sends the room to the same address', async () => {
      const topic = 'Lesekreis „Momo“'
      const address = withChatVideoTopic(ROOM.url, topic)
      browserOpens()
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      threadDelivers.mockResolvedValue(true)
      await asked()
      await topicField().setValue(topic)

      await start()

      expect(address).not.toBe(ROOM_WITH_DEFAULT)
      expect(threadDelivers.mock.calls[0][0].body).toBe(
        `chatThread.videoInviteTopic ${JSON.stringify({ topic, operator: ROOM.operator, url: address })}`,
      )
      expect(room.location.href).toBe(address)
    })

    it('offers the same address as a link where the browser held the window back', async () => {
      const topic = 'Gespräch über Bäume'
      browserOpens(null)
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      threadDelivers.mockResolvedValue(true)
      await asked()
      await topicField().setValue(topic)

      await start()

      const address = withChatVideoTopic(ROOM.url, topic)
      expect(threadDelivers.mock.calls[0][0].body).toContain(JSON.stringify(address))
      expect(inDialog('open').attributes('href')).toBe(address)
    })

    // The address never goes without its addition (V4b will know an invitation by it): an
    // emptied field, or one of spaces only, is the default.
    it.each([
      ['emptied', ''],
      ['holding only spaces', '   '],
    ])('takes the default where the field is %s', async (_, typed) => {
      browserOpens()
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      threadDelivers.mockResolvedValue(true)
      await asked()
      await topicField().setValue(typed)

      await start()

      expect(threadDelivers.mock.calls[0][0].body).toBe(
        `chatThread.videoInvite ${JSON.stringify({ operator: ROOM.operator, url: ROOM_WITH_DEFAULT })}`,
      )
      expect(room.location.href).toBe(ROOM_WITH_DEFAULT)
    })

    it('trims the topic it sends', async () => {
      browserOpens()
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      threadDelivers.mockResolvedValue(true)
      await asked()
      await topicField().setValue('  Lesekreis  ')

      await start()

      expect(room.location.href).toBe(withChatVideoTopic(ROOM.url, 'Lesekreis'))
    })

    // What the field said at the press is the call's topic: typing while the room is on its way
    // changes nothing about the invitation that goes out.
    it('takes the topic as the field held it at the press', async () => {
      browserOpens()
      const offer = held()
      serverRooms.mockReturnValue(offer.promise)
      threadDelivers.mockResolvedValue(true)
      await asked()
      await topicField().setValue('Lesekreis')

      await inDialog('start').trigger('click')
      await topicField().setValue('Etwas anderes')
      offer.release({ data: { chatVideoRoom: ROOM } })
      await flushPromises()

      const address = withChatVideoTopic(ROOM.url, 'Lesekreis')
      expect(threadDelivers.mock.calls[0][0].body).toBe(
        `chatThread.videoInviteTopic ${JSON.stringify({ topic: 'Lesekreis', operator: ROOM.operator, url: address })}`,
      )
      expect(room.location.href).toBe(address)
    })

    // The default in the words of the moment -- in English "Video call": it fills the field, and
    // as the default it leaves the invitation reading as it always did.
    it('fills in the default, and knows it, in the words of the moment', async () => {
      browserOpens()
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      threadDelivers.mockResolvedValue(true)
      words['chatThread.videoTopicDefault'] = 'Video call'
      try {
        await asked()
        expect(topicField().element.value).toBe('Video call')
        await start()
      } finally {
        words['chatThread.videoTopicDefault'] = 'Videoanruf'
      }

      const address = withChatVideoTopic(ROOM.url, 'Video call')
      expect(address).toContain('#config.subject=%22Video%20call%22')
      expect(threadDelivers.mock.calls[0][0].body).toBe(
        `chatThread.videoInvite ${JSON.stringify({ operator: ROOM.operator, url: address })}`,
      )
    })

    // E-024: the first message of a pair asks for a mail, and after it the box decides.
    it('asks for a mail with the first message, and after it where the box is ticked', async () => {
      browserOpens()
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      threadDelivers.mockResolvedValue(true)

      await asked({ exists: false })
      await start()
      expect(threadDelivers.mock.calls.at(-1)[0].notify).toBe('EMAIL')
      wrapper.unmount()

      await asked({ exists: true })
      await inDialog('email').setValue(true)
      await start()
      expect(threadDelivers.mock.calls.at(-1)[0].notify).toBe('EMAIL')
    })

    /**
     * ⛔ The room is entered only once the invitation went out: a room nobody else knows is not
     * entered. Until then the window stays empty.
     */
    it('sends the window to the room only once the invitation went out, and closes the question', async () => {
      browserOpens()
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      const delivery = held()
      threadDelivers.mockReturnValue(delivery.promise)
      await asked()

      await inDialog('start').trigger('click')
      await flushPromises()
      expect(threadDelivers).toHaveBeenCalledTimes(1)
      expect(room.location.href).toBe('')
      expect(dialog().exists()).toBe(true)

      delivery.release(true)
      await flushPromises()

      expect(room.location.href).toBe(ROOM_WITH_DEFAULT)
      expect(room.close).not.toHaveBeenCalled()
      expect(dialog().exists()).toBe(false)
    })

    it('closes the window and says so where no video server can be had', async () => {
      browserOpens()
      serverRooms.mockRejectedValue(new Error('CHAT_VIDEO_NO_SERVER'))
      await asked()

      await start()

      expect(room.close).toHaveBeenCalledTimes(1)
      expect(room.location.href).toBe('')
      expect(threadDelivers).not.toHaveBeenCalled()
      expect(inDialog('problem').text()).toBe('chatThread.videoNoServer')
      expect(inDialog('problem').attributes('role')).toBe('alert')
      expect(dialog().exists()).toBe(true)
    })

    it('closes the window and says so where the room could not be had for another reason', async () => {
      browserOpens()
      serverRooms.mockRejectedValue(new Error('Network error'))
      await asked()

      await start()

      expect(room.close).toHaveBeenCalledTimes(1)
      expect(threadDelivers).not.toHaveBeenCalled()
      expect(inDialog('problem').text()).toBe('chatThread.videoNotSent')
    })

    // The thread says false where the server gave no copy back, and where the copy came back
    // FAILED -- nobody on the other side has the room then.
    it('closes the window and says so where the invitation did not go out', async () => {
      browserOpens()
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      threadDelivers.mockResolvedValue(false)
      await asked()

      await start()

      expect(room.close).toHaveBeenCalledTimes(1)
      expect(room.location.href).toBe('')
      expect(inDialog('problem').text()).toBe('chatThread.videoNotSent')
      expect(dialog().exists()).toBe(true)
    })

    it('can be started again after it did not come about', async () => {
      browserOpens()
      serverRooms.mockRejectedValueOnce(new Error('CHAT_VIDEO_NO_SERVER'))
      serverRooms.mockResolvedValueOnce({ data: { chatVideoRoom: ROOM } })
      threadDelivers.mockResolvedValue(true)
      await asked()
      await start()

      await start()

      expect(opens).toHaveBeenCalledTimes(2)
      expect(threadDelivers).toHaveBeenCalledTimes(1)
      expect(room.location.href).toBe(ROOM_WITH_DEFAULT)
    })

    /**
     * The browser held the window back (a popup blocker): the invitation still went out, and
     * the member opens the room from the dialog with a tap of their own. Nothing offers to start
     * the call a second time -- that would be a second room and a second message.
     */
    it('offers the room as a link where the browser held the window back', async () => {
      browserOpens(null)
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      threadDelivers.mockResolvedValue(true)
      await asked()

      await start()

      const link = inDialog('open')
      expect(dialog().exists()).toBe(true)
      expect(link.text()).toBe('chatThread.videoOpen')
      expect(link.attributes('href')).toBe(ROOM_WITH_DEFAULT)
      expect(link.attributes('target')).toBe('_blank')
      expect(link.attributes('rel')).toBe('noopener noreferrer')
      expect(inDialog('start').exists()).toBe(false)
      expect(inDialog('close').text()).toBe('form.close')
    })

    // The member shut the empty window while the invitation was on its way: it has nothing to
    // be sent to any more, and the dialog offers the room as it does for a blocked window.
    it('offers the room as a link where the empty window was shut meanwhile', async () => {
      browserOpens()
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      const delivery = held()
      threadDelivers.mockReturnValue(delivery.promise)
      await asked()
      await inDialog('start').trigger('click')
      await flushPromises()

      room.closed = true
      delivery.release(true)
      await flushPromises()

      expect(room.location.href).toBe('')
      expect(inDialog('open').attributes('href')).toBe(ROOM_WITH_DEFAULT)
      expect(dialog().exists()).toBe(true)
    })

    it('forgets the link once the dialog is closed', async () => {
      browserOpens(null)
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      threadDelivers.mockResolvedValue(true)
      await asked()
      await start()

      await inDialog('close').trigger('click')
      await camera().trigger('click')

      expect(inDialog('open').exists()).toBe(false)
      expect(inDialog('start').exists()).toBe(true)
    })

    // Nothing of it twice: while a call is being made the button waits, as the compose bar's
    // send button does -- aria-disabled, so a keyboard keeps its place, and a press turned away.
    it('waits while a call is being made, and takes no second press', async () => {
      browserOpens()
      const offer = held()
      serverRooms.mockReturnValue(offer.promise)
      threadDelivers.mockResolvedValue(true)
      await asked()

      await inDialog('start').trigger('click')
      expect(inDialog('start').attributes('aria-disabled')).toBe('true')
      await inDialog('start').trigger('click')

      offer.release({ data: { chatVideoRoom: ROOM } })
      await flushPromises()

      expect(opens).toHaveBeenCalledTimes(1)
      expect(serverRooms).toHaveBeenCalledTimes(1)
      expect(threadDelivers).toHaveBeenCalledTimes(1)
    })

    it('does not wait before it is pressed, nor after it did not come about', async () => {
      browserOpens()
      serverRooms.mockRejectedValue(new Error('CHAT_VIDEO_NO_SERVER'))
      await asked()
      expect(inDialog('start').attributes('aria-disabled')).toBe('false')

      await start()

      expect(inDialog('start').attributes('aria-disabled')).toBe('false')
    })

    // Let go while the room is on its way: the empty window closes, and nothing is sent.
    it('closes the empty window and sends nothing where the question is let go meanwhile', async () => {
      browserOpens()
      const offer = held()
      serverRooms.mockReturnValue(offer.promise)
      await asked()

      await inDialog('start').trigger('click')
      await inDialog('cancel').trigger('click')
      expect(room.close).toHaveBeenCalledTimes(1)

      offer.release({ data: { chatVideoRoom: ROOM } })
      await flushPromises()

      expect(threadDelivers).not.toHaveBeenCalled()
      expect(room.location.href).toBe('')
      expect(dialog().exists()).toBe(false)
    })

    // Let go on the way and asked again: the new question does not wait for the old call, and
    // the old call's late answer changes nothing.
    it('can be started anew after the question was let go on the way', async () => {
      browserOpens()
      const first = held()
      serverRooms.mockReturnValueOnce(first.promise)
      serverRooms.mockResolvedValueOnce({ data: { chatVideoRoom: ROOM } })
      threadDelivers.mockResolvedValue(true)
      await asked()
      await inDialog('start').trigger('click')
      await inDialog('cancel').trigger('click')

      await camera().trigger('click')
      expect(inDialog('start').attributes('aria-disabled')).toBe('false')
      await start()

      expect(opens).toHaveBeenCalledTimes(2)
      expect(threadDelivers).toHaveBeenCalledTimes(1)
      expect(room.location.href).toBe(ROOM_WITH_DEFAULT)

      first.release({ data: { chatVideoRoom: { ...ROOM, url: 'https://meet.ffmuc.net/late' } } })
      await flushPromises()
      expect(threadDelivers).toHaveBeenCalledTimes(1)
      expect(room.location.href).toBe(ROOM_WITH_DEFAULT)
    })

    // Another person is another conversation: a question about a call with the one before would
    // now read the new one's name.
    it('lets the question go when the window comes to another person', async () => {
      await asked()
      expect(dialog().exists()).toBe(true)

      await wrapper.setProps({ contact: STRANGER })

      expect(dialog().exists()).toBe(false)
    })

    /**
     * ⛔ The address is the call's secret: whoever has it can join. It goes into the message and
     * into the room's window -- into no log and nothing written to the browser's storage (the
     * store is written whole into localStorage). The store this window reads is a stand-in
     * without setters: a setter called would throw.
     */
    it('writes the address into no log and no storage, nor the topic that goes with it', async () => {
      const logs = ['log', 'info', 'warn', 'error', 'debug'].map((level) =>
        vi.spyOn(console, level),
      )
      const stores = [vi.spyOn(Storage.prototype, 'setItem')]
      browserOpens(null)
      serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
      threadDelivers.mockResolvedValue(true)
      await asked()
      await topicField().setValue('Lesekreis Momo')

      await start()

      expect(inDialog('open').attributes('href')).toBe(
        withChatVideoTopic(ROOM.url, 'Lesekreis Momo'),
      )
      const written = [...logs, ...stores].flatMap((spy) => spy.mock.calls.flat().map(String))
      expect(written.filter((line) => /k7m2x9q4t8wz|Momo/.test(line))).toEqual([])
    })

    /**
     * V4b: on a computer a box under "Start call" -- "Start in the Jitsi app" (Bernd, 26.09.2026):
     * ticked, the same call, and once the invitation went out the room is handed to the app. The
     * box keeps what it was left at, for the member on this device (chatVideoApp). Whether this
     * is a computer is the browser's to say: a stand-in for `matchMedia` that answers the one
     * question asked. jsdom has none -- the phone's answer, the state every test above runs in.
     */
    /**
     * V5 (Bernd, 27.09.2026): a gear at the left of the two buttons -- the server, and the room's
     * link for people outside the thread. "Zurück · Planen": the server chosen counts at once and
     * stays, per member on this device, as the box "Start in the Jitsi app" does.
     */
    describe('the gear', () => {
      const gear = () => inDialog('gear')
      const serverField = () => inDialog('server')
      const options = () => serverField().findAll('option')
      /** Where this device keeps the member's server: the store's member, `me-id`. */
      const KEY = 'chat-video-server:me-id'
      /** The servers the server names to choose from (chatVideoServerChoices), in its order. */
      const CHOICES = [
        { id: 1, host: 'meet.ffmuc.net', operator: 'Freifunk München (Freie Netze München e. V.)' },
        { id: 2, host: 'meet.systemli.org', operator: 'Systemli' },
        { id: 7, host: 'meet.example.org', operator: null },
      ]
      const SYSTEMLI = {
        url: 'https://meet.systemli.org/q2w3e4r5t6y7',
        host: 'meet.systemli.org',
        operator: 'Systemli',
      }
      const FFMUC = {
        url: 'https://meet.ffmuc.net/z9x8c7v6b5n4',
        host: 'meet.ffmuc.net',
        operator: CHOICES[0].operator,
      }

      /** The clipboard as the browser offers it; a test decides whether it refuses. */
      let clipboard
      beforeEach(() => {
        serverChoices.mockResolvedValue({ data: { chatVideoServerChoices: CHOICES } })
        clipboard = vi.fn().mockResolvedValue(undefined)
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: clipboard },
          configurable: true,
        })
      })

      afterEach(() => {
        delete navigator.clipboard
        localStorage.clear()
      })

      /** The question open, the list of servers in. */
      const askedWithChoices = async (options = {}) => {
        await asked(options)
        await flushPromises()
      }

      /** The gear's view open, and what it asked for in. */
      const inSettings = async () => {
        await gear().trigger('click')
        await flushPromises()
      }

      it('stands at the left of the two buttons: a button a keyboard reaches, named by what it opens', async () => {
        await askedWithChoices()

        const footer = [...dialog().element.querySelectorAll('button')].map((button) =>
          button.getAttribute('data-test'),
        )
        expect(footer.slice(0, 3)).toEqual([
          'chat-video-gear',
          'chat-video-cancel',
          'chat-video-start',
        ])
        expect(gear().attributes('type')).toBe('button')
        expect(gear().attributes('tabindex')).toBeUndefined()
        expect(gear().attributes('aria-label')).toBe('chatThread.videoSettings')
        expect(gear().attributes('title')).toBe('chatThread.videoSettings')
        expect(gear().attributes('aria-disabled')).toBe('false')
      })

      // Phones as well: the server and the link are no computer's business alone (the box is).
      it('stands on a phone as well', async () => {
        vi.stubGlobal('matchMedia', () => ({ matches: false }))
        await askedWithChoices()

        expect(gear().exists()).toBe(true)
        expect(wrapper.find('[data-test="chat-video-app-box"]').exists()).toBe(false)
        vi.unstubAllGlobals()
      })

      // A check every ten minutes may take a server out or bring it back.
      it('asks for the servers to choose from with every question, past the cache', async () => {
        await askedWithChoices()
        await inDialog('cancel').trigger('click')
        await camera().trigger('click')

        expect(serverChoices).toHaveBeenCalledTimes(2)
        expect(serverChoices).toHaveBeenCalledWith({
          query: chatVideoServerChoices,
          fetchPolicy: 'network-only',
        })
      })

      it('shows its view in the question\'s place: the title, the topic, the servers, and only "Back"', async () => {
        await askedWithChoices()
        await topicField().setValue('Lesekreis')

        await inSettings()

        expect(inDialog('settings-title').text()).toBe(
          'chatThread.videoSettingsTitle {"name":"Carla-Sonne"}',
        )
        expect(inDialog('settings-topic').text()).toBe(
          'chatThread.videoTopicLine {"topic":"Lesekreis"}',
        )
        expect(options().map((option) => option.text())).toEqual([
          'chatThread.videoServerRandom',
          'meet.ffmuc.net – Freifunk München (Freie Netze München e. V.)',
          'meet.systemli.org – Systemli',
          'meet.example.org',
        ])
        expect(wrapper.find(`label[for="${serverField().attributes('id')}"]`).text()).toBe(
          'chatThread.videoServer',
        )
        expect(inDialog('title').exists()).toBe(false)
        expect(topicField().exists()).toBe(false)
        expect(inDialog('start').exists()).toBe(false)
        expect(inDialog('cancel').exists()).toBe(false)
        expect(gear().exists()).toBe(false)
        expect(inDialog('back').text()).toBe('back')
      })

      it('names the default topic where the field was emptied', async () => {
        await askedWithChoices()
        await topicField().setValue('   ')

        await inSettings()

        expect(inDialog('settings-topic').text()).toBe(
          'chatThread.videoTopicLine {"topic":"Videoanruf"}',
        )
      })

      it('returns to the question on "Back", the topic as it was', async () => {
        await askedWithChoices()
        await topicField().setValue('Lesekreis')
        await inSettings()

        await inDialog('back').trigger('click')

        expect(inDialog('title').exists()).toBe(true)
        expect(topicField().element.value).toBe('Lesekreis')
        expect(inDialog('settings-title').exists()).toBe(false)
      })

      it('focuses the field as its view opens, and the gear again on "Back"', async () => {
        const focused = vi.spyOn(HTMLElement.prototype, 'focus')
        await askedWithChoices()

        await inSettings()
        expect(focused.mock.contexts.at(-1)).toBe(serverField().element)

        await inDialog('back').trigger('click')
        await flushPromises()
        expect(focused.mock.contexts.at(-1)).toBe(gear().element)
      })

      it('offers "at random" first, chosen where nothing is remembered', async () => {
        await askedWithChoices()
        await inSettings()

        expect(options()[0].element.selected).toBe(true)
      })

      it('remembers the server chosen at once, for this member on this device; "at random" forgets it', async () => {
        localStorage.setItem('chat-video-server:other-id', '1')
        await askedWithChoices()
        await inSettings()

        await options()[2].setSelected()
        expect(localStorage.getItem(KEY)).toBe('2')

        await options()[0].setSelected()
        expect(localStorage.getItem(KEY)).toBeNull()
        expect(localStorage.getItem('chat-video-server:other-id')).toBe('1')
      })

      it('names the server remembered in the question, and starts the call on it', async () => {
        localStorage.setItem(KEY, '2')
        browserOpens()
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
        threadDelivers.mockResolvedValue(true)
        await askedWithChoices()

        expect(inDialog('server-chosen').text()).toBe(
          'chatThread.videoServerChosen {"host":"meet.systemli.org"}',
        )
        await start()

        expect(serverRooms).toHaveBeenCalledTimes(1)
        expect(serverRooms).toHaveBeenCalledWith({
          query: chatVideoRoom,
          variables: { serverId: 2 },
          fetchPolicy: 'no-cache',
        })
        const address = withChatVideoTopic(SYSTEMLI.url, 'Videoanruf')
        expect(threadDelivers.mock.calls[0][0].body).toBe(
          `chatThread.videoInvite ${JSON.stringify({ operator: 'Systemli', url: address })}`,
        )
        expect(room.location.href).toBe(address)
      })

      it('shows the server remembered as chosen in its view', async () => {
        localStorage.setItem(KEY, '7')
        await askedWithChoices()
        await inSettings()

        expect(options()[3].element.selected).toBe(true)
      })

      // A server switched off or not answering since: the call goes at random, as before, and the
      // choice stays for when it is back.
      it('goes at random where the server remembered is not to be had, and keeps it remembered', async () => {
        localStorage.setItem(KEY, '5')
        browserOpens()
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
        threadDelivers.mockResolvedValue(true)
        await askedWithChoices()

        expect(inDialog('server-chosen').exists()).toBe(false)
        await start()

        expect(serverRooms).toHaveBeenCalledWith({ query: chatVideoRoom, fetchPolicy: 'no-cache' })
        expect(serverRooms.mock.calls[0][0]).not.toHaveProperty('variables')
        expect(localStorage.getItem(KEY)).toBe('5')
      })

      it('goes at random where the list could not be had', async () => {
        localStorage.setItem(KEY, '2')
        serverChoices.mockRejectedValue(new Error('Network error'))
        browserOpens()
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
        threadDelivers.mockResolvedValue(true)
        await askedWithChoices()

        await start()

        expect(serverRooms.mock.calls[0][0]).not.toHaveProperty('variables')
        expect(room.location.href).toBe(ROOM_WITH_DEFAULT)
      })

      // A press before the list is in still goes to the server remembered.
      it('waits for the list before a quick press decides the server', async () => {
        localStorage.setItem(KEY, '2')
        const list = held()
        serverChoices.mockReturnValue(list.promise)
        browserOpens()
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
        threadDelivers.mockResolvedValue(true)
        await asked()

        inDialog('start').element.click()
        await flushPromises()
        expect(serverRooms).not.toHaveBeenCalled()

        list.release({ data: { chatVideoServerChoices: CHOICES } })
        await flushPromises()
        expect(serverRooms.mock.calls[0][0].variables).toEqual({ serverId: 2 })
      })

      /**
       * ⛔ The room is asked for as the view opens, so that the clipboard is written in the click
       * itself: Safari does not count a write after a round trip as one in answer to a tap. The
       * press is dispatched by hand and nothing is awaited before the clipboard is looked at.
       */
      it('asks for the room as its view opens, and copies the whole link in the click', async () => {
        localStorage.setItem(KEY, '2')
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
        await askedWithChoices()
        await topicField().setValue('Lesekreis')

        await inSettings()
        expect(serverRooms).toHaveBeenCalledTimes(1)
        expect(serverRooms.mock.calls[0][0].variables).toEqual({ serverId: 2 })

        inDialog('copy').element.click()
        const link = withChatVideoTopic(SYSTEMLI.url, 'Lesekreis')
        expect(clipboard).toHaveBeenCalledWith(link)

        await flushPromises()
        expect(inDialog('copy').text()).toBe('chatThread.videoLinkCopied')
        expect(inDialog('link').text()).toBe(link)
        expect(serverRooms).toHaveBeenCalledTimes(1)
      })

      it('awaits the room where it is not in yet, and copies it then', async () => {
        const offer = held()
        serverRooms.mockReturnValue(offer.promise)
        await askedWithChoices()
        await inSettings()

        inDialog('copy').element.click()
        expect(clipboard).not.toHaveBeenCalled()

        offer.release({ data: { chatVideoRoom: ROOM } })
        await flushPromises()
        expect(clipboard).toHaveBeenCalledWith(ROOM_WITH_DEFAULT)
        expect(serverRooms).toHaveBeenCalledTimes(1)
      })

      // coderabbit, #4015: a press before the list is in waits for it -- else the link would name a
      // room at random, and the call started afterwards another one.
      it('waits for the list before it copies a link, so link and call share the room', async () => {
        localStorage.setItem(KEY, '2')
        const list = held()
        serverChoices.mockReturnValue(list.promise)
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
        await asked()
        await inSettings()

        inDialog('copy').element.click()
        await flushPromises()
        expect(serverRooms).not.toHaveBeenCalled()
        expect(clipboard).not.toHaveBeenCalled()

        list.release({ data: { chatVideoServerChoices: CHOICES } })
        await flushPromises()
        expect(serverRooms).toHaveBeenCalledTimes(1)
        expect(serverRooms.mock.calls[0][0].variables).toEqual({ serverId: 2 })
        expect(clipboard).toHaveBeenCalledWith(withChatVideoTopic(SYSTEMLI.url, 'Videoanruf'))
      })

      // The people the link went to and the person invited meet in the same room.
      it('sends the room it copied, when the call is started from this question', async () => {
        localStorage.setItem(KEY, '2')
        browserOpens()
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
        threadDelivers.mockResolvedValue(true)
        await askedWithChoices()
        await inSettings()
        await inDialog('copy').trigger('click')
        await flushPromises()
        await inDialog('back').trigger('click')

        await start()

        expect(serverRooms).toHaveBeenCalledTimes(1)
        expect(room.location.href).toBe(withChatVideoTopic(SYSTEMLI.url, 'Videoanruf'))
      })

      it('shows the link where the browser refuses the clipboard, and does not say it was copied', async () => {
        clipboard.mockRejectedValue(new Error('NotAllowedError'))
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
        await askedWithChoices()
        await inSettings()

        await inDialog('copy').trigger('click')
        await flushPromises()

        expect(inDialog('link').text()).toBe(ROOM_WITH_DEFAULT)
        expect(inDialog('copy').text()).toBe('chatThread.videoCopyLink')
      })

      it('shows the link where there is no clipboard at all', async () => {
        delete navigator.clipboard
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
        await askedWithChoices()
        await inSettings()

        await inDialog('copy').trigger('click')
        await flushPromises()

        expect(inDialog('link').text()).toBe(ROOM_WITH_DEFAULT)
        expect(inDialog('copy').text()).toBe('chatThread.videoCopyLink')
      })

      // Another server is another room: the link copied for the last one is not this one's.
      it('lets the link go when another server is chosen, and asks for a room on that one', async () => {
        localStorage.setItem(KEY, '2')
        browserOpens()
        serverRooms
          .mockResolvedValueOnce({ data: { chatVideoRoom: SYSTEMLI } })
          .mockResolvedValueOnce({ data: { chatVideoRoom: FFMUC } })
        threadDelivers.mockResolvedValue(true)
        await askedWithChoices()
        await inSettings()
        await inDialog('copy').trigger('click')
        await flushPromises()

        await options()[1].setSelected()
        await flushPromises()

        expect(inDialog('link').exists()).toBe(false)
        expect(inDialog('copy').text()).toBe('chatThread.videoCopyLink')
        expect(serverRooms.mock.calls[1][0].variables).toEqual({ serverId: 1 })
        await inDialog('back').trigger('click')
        await start()
        expect(serverRooms).toHaveBeenCalledTimes(2)
        expect(room.location.href).toBe(withChatVideoTopic(FFMUC.url, 'Videoanruf'))
      })

      // A copy still waiting for the last server's room would put that room on the clipboard while
      // the new server is shown -- and the call would go to another room (coderabbit, #3994).
      it('lets a copy on its way go when another server is chosen', async () => {
        localStorage.setItem(KEY, '2')
        const late = held()
        serverRooms
          .mockReturnValueOnce(late.promise)
          .mockResolvedValueOnce({ data: { chatVideoRoom: FFMUC } })
        await askedWithChoices()
        await inSettings()
        inDialog('copy').element.click()

        await options()[1].setSelected()
        late.release({ data: { chatVideoRoom: SYSTEMLI } })
        await flushPromises()

        expect(clipboard).not.toHaveBeenCalled()
        expect(inDialog('link').exists()).toBe(false)
        expect(inDialog('copy').text()).toBe('chatThread.videoCopyLink')

        await inDialog('copy').trigger('click')
        await flushPromises()
        expect(clipboard).toHaveBeenCalledWith(withChatVideoTopic(FFMUC.url, 'Videoanruf'))
      })

      it('says so where the chosen server is no longer to be had, at the start', async () => {
        localStorage.setItem(KEY, '2')
        browserOpens()
        serverRooms.mockRejectedValue(new Error('CHAT_VIDEO_SERVER_UNAVAILABLE'))
        await askedWithChoices()

        await start()

        expect(inDialog('problem').text()).toBe('chatThread.videoServerGone')
        expect(room.close).toHaveBeenCalledTimes(1)
        expect(threadDelivers).not.toHaveBeenCalled()
      })

      it('says so in its view where the chosen server is no longer to be had, and copies nothing', async () => {
        localStorage.setItem(KEY, '2')
        serverRooms.mockRejectedValue(new Error('CHAT_VIDEO_SERVER_UNAVAILABLE'))
        await askedWithChoices()
        await inSettings()

        await inDialog('copy').trigger('click')
        await flushPromises()

        expect(inDialog('settings-problem').text()).toBe('chatThread.videoServerGone')
        expect(clipboard).not.toHaveBeenCalled()
        expect(inDialog('link').exists()).toBe(false)
        // Asked anew at the press: a failed asking is not kept.
        expect(serverRooms).toHaveBeenCalledTimes(2)
      })

      it('says there is no server where none answers, at "Copy link"', async () => {
        serverRooms.mockRejectedValue(new Error('CHAT_VIDEO_NO_SERVER'))
        await askedWithChoices()
        await inSettings()

        await inDialog('copy').trigger('click')
        await flushPromises()

        expect(inDialog('settings-problem').text()).toBe('chatThread.videoNoServer')
      })

      it('lets the sentence go on "Back"', async () => {
        serverRooms.mockRejectedValue(new Error('CHAT_VIDEO_NO_SERVER'))
        await askedWithChoices()
        await inSettings()
        await inDialog('copy').trigger('click')
        await flushPromises()

        await inDialog('back').trigger('click')

        expect(inDialog('problem').exists()).toBe(false)
      })

      it('waits while a call is being made, as the start button does', async () => {
        browserOpens()
        serverRooms.mockReturnValue(held().promise)
        await askedWithChoices()
        await inDialog('start').trigger('click')

        expect(gear().attributes('aria-disabled')).toBe('true')
        await gear().trigger('click')
        expect(inDialog('settings-title').exists()).toBe(false)
      })

      it('lets the room go with the question: the next question asks for another', async () => {
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
        await askedWithChoices()
        await inSettings()
        await inDialog('back').trigger('click')
        await inDialog('cancel').trigger('click')

        await camera().trigger('click')
        await flushPromises()
        await inSettings()

        expect(serverRooms).toHaveBeenCalledTimes(2)
        expect(inDialog('link').exists()).toBe(false)
      })

      // Closed while its view is open -- Escape, or a tap beside the dialog: the next question
      // opens on the question.
      it('opens on the question, not on its view, the next time', async () => {
        const question = () =>
          wrapper
            .findAllComponents({ name: 'BModal' })
            .find((modal) => modal.attributes('data-test') === 'chat-video-dialog')
        await askedWithChoices()
        await inSettings()

        question().vm.$emit('update:modelValue', false)
        await flushPromises()
        await camera().trigger('click')

        expect(inDialog('title').exists()).toBe(true)
        expect(inDialog('settings-title').exists()).toBe(false)
      })

      // ⛔ The address is the call's secret: only the server's id is kept on the device.
      it('keeps the room out of every store: only the server chosen stays', async () => {
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
        await askedWithChoices()
        await inSettings()
        await options()[2].setSelected()
        await flushPromises()
        await inDialog('copy').trigger('click')
        await flushPromises()

        expect({ ...localStorage }).toEqual({ [KEY]: '2' })
        expect(JSON.stringify({ ...sessionStorage })).not.toContain('q2w3e4r5t6y7')
      })
    })

    /**
     * V5b (Bernd, 27.09.2026): "aus einem Pickup-Kalender ein Datum und eine Uhrzeit von bis" in
     * the gear's view, "Bei Planen werden dann die Sitzungsdaten in die Chat-Bubble eingetragen",
     * and the calendar file of the same call. The tests run in UTC (TZ=UTC): the fields' own time
     * is UTC here.
     */
    describe('planning a call', () => {
      const KEY = 'chat-video-server:me-id'
      const CHOICES = [
        { id: 1, host: 'meet.ffmuc.net', operator: 'Freifunk München (Freie Netze München e. V.)' },
        { id: 2, host: 'meet.systemli.org', operator: 'Systemli' },
      ]
      const SYSTEMLI = {
        url: 'https://meet.systemli.org/q2w3e4r5t6y7',
        host: 'meet.systemli.org',
        operator: 'Systemli',
      }
      const START = new Date('2026-09-30T15:00:00.000Z')
      const END = new Date('2026-09-30T16:00:00.000Z')
      /** The time of the call as the plan's words carry it: the day, and the key with the times. */
      const TIME = `chatThread.videoPlannedTime ${JSON.stringify({
        from: `time(${START.toISOString()})`,
        to: `time(${END.toISOString()})`,
        zone: 'UTC',
      })}`
      const DAY = 'Mittwoch, 30. September 2026'
      const field = (name) => inDialog(name)
      const gear = () => inDialog('gear')

      let clipboard
      beforeEach(() => {
        serverChoices.mockResolvedValue({ data: { chatVideoServerChoices: CHOICES } })
        clipboard = vi.fn().mockResolvedValue(undefined)
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: clipboard },
          configurable: true,
        })
        localStorage.setItem(KEY, '2')
      })

      afterEach(() => {
        delete navigator.clipboard
        localStorage.clear()
      })

      /** The gear's view open, the list of servers in. */
      const inSettings = async ({ exists = true } = {}) => {
        await asked({ exists })
        await flushPromises()
        await gear().trigger('click')
        await flushPromises()
      }

      /** The fields filled as a member fills them: the day, the start (the end follows), the end. */
      const when = async ({ day = '2026-09-30', from = '15:00', to } = {}) => {
        await field('day').setValue(day)
        await field('from').setValue(from)
        await field('from').trigger('change')
        if (to !== undefined) await field('to').setValue(to)
      }

      const plan = async () => {
        await field('plan').trigger('click')
        await flushPromises()
      }

      /**
       * E-060 (Bernd, 01.10.2026): "Bearbeiten" at a video invitation of one's own in the thread.
       * The thread hands the message and what it says to the window; the window opens the
       * question on it, and the question changes the message through the window's thread. What
       * the dialog does with it is ChatVideoCall.edit.spec.js's; here: that the window joins the
       * three together, with the real question.
       */
      describe('an invitation changed', () => {
        const INVITATION = {
          room: SYSTEMLI.url,
          topic: 'Lesekreis',
          when: { start: START, end: END },
          operator: SYSTEMLI.operator,
          revision: null,
        }
        const handedOver = async () => {
          mountWindow()
          await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
          await wrapper
            .findComponent({ name: 'ChatThread' })
            .vm.$emit('editVideo', { message: { messageUuid: 'uuid-7' }, invitation: INVITATION })
          await flushPromises()
        }

        it('opens the question on the invitation, to be saved and not planned', async () => {
          await handedOver()

          expect(dialog().exists()).toBe(true)
          expect(dialog().attributes('aria-label')).toBe('chatThread.videoEditTitle')
          expect(field('edit-topic').element.value).toBe('Lesekreis')
          expect(field('edit-save').exists()).toBe(true)
          expect(field('plan').exists()).toBe(false)
          // The invitation's own room: no list of servers and no room is asked for.
          expect(serverChoices).not.toHaveBeenCalled()
          expect(serverRooms).not.toHaveBeenCalled()
        })

        it('changes the message through its own thread, and closes', async () => {
          threadEdits.mockResolvedValue('')
          await handedOver()
          await field('edit-topic').setValue('Lesekreis „Momo“')

          await field('edit-save').trigger('click')
          await flushPromises()

          expect(threadEdits).toHaveBeenCalledTimes(1)
          const [changed, who] = threadEdits.mock.calls[0]
          expect(who).toBe('carla-id')
          expect(changed.messageUuid).toBe('uuid-7')
          // The invitation's words anew: the new topic, in the room it always had.
          expect(changed.body).toContain('chatThread.videoInvitePlannedTopic')
          expect(changed.body).toContain(JSON.stringify('Lesekreis „Momo“').slice(1, -1))
          expect(changed.body).toContain(`${SYSTEMLI.url}#config.subject=`)
          // Only the topic changed: no message follows.
          expect(threadDelivers).not.toHaveBeenCalled()
          expect(dialog().exists()).toBe(false)
        })

        it('says in the dialog where the thread could not change it', async () => {
          threadEdits.mockResolvedValue('NOT_CONFIRMED')
          await handedOver()
          await field('edit-topic').setValue('Anderes Thema')

          await field('edit-save').trigger('click')
          await flushPromises()

          expect(field('settings-problem').text()).toBe(
            'chatThread.editNotConfirmed {"name":"Carla-Sonne"}',
          )
          expect(dialog().exists()).toBe(true)
        })
      })

      /**
       * E-058 (Bernd, 30.09.2026): "Duplizieren" under an invitation in the thread -- the question
       * with its topic and its ROOM, the same link; a planned one on the gear's view, the same
       * weekday and time a week on. Another server chosen there is another room.
       */
      describe('a duplicated invitation', () => {
        const duplicated = async (invitation) => {
          mountWindow()
          await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
          await wrapper.findComponent({ name: 'ChatThread' }).vm.$emit('duplicateVideo', invitation)
          await flushPromises()
        }

        beforeEach(() => {
          vi.useFakeTimers({ toFake: ['Date'] })
          vi.setSystemTime(new Date('2026-09-30T12:00:00.000Z'))
        })
        afterEach(() => {
          vi.useRealTimers()
        })

        it("opens a planned one on the gear, its room's server chosen, a week on", async () => {
          threadDelivers.mockResolvedValue(true)
          await duplicated({ room: SYSTEMLI.url, topic: 'Lesekreis', start: START, end: END })

          expect(dialog().exists()).toBe(true)
          expect(field('day').element.value).toBe('2026-10-07')
          expect(field('from').element.value).toBe('15:00')
          expect(field('to').element.value).toBe('16:00')
          expect(field('server').element.value).toBe('2')

          await plan()
          expect(serverRooms).not.toHaveBeenCalled()
          const next = {
            start: new Date('2026-10-07T15:00:00.000Z'),
            end: new Date('2026-10-07T16:00:00.000Z'),
          }
          expect(threadDelivers.mock.calls[0][0].body).toContain(
            withChatVideoTopic(SYSTEMLI.url, 'Lesekreis', next),
          )
          expect(threadDelivers.mock.calls[0][0].body).toContain('Systemli')
        })

        it('opens a call now on the question with its topic, and starts it in the same room', async () => {
          browserOpens()
          threadDelivers.mockResolvedValue(true)
          await duplicated({ room: ROOM.url, topic: 'Stammtisch', start: null, end: null })

          expect(topicField().element.value).toBe('Stammtisch')
          expect(field('day').exists()).toBe(false)
          await start()
          expect(serverRooms).not.toHaveBeenCalled()
          const address = withChatVideoTopic(ROOM.url, 'Stammtisch')
          expect(threadDelivers.mock.calls[0][0].body).toContain(address)
          expect(room.location.href).toBe(address)
        })

        it('asks for another room where another server is chosen', async () => {
          serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
          await duplicated({ room: SYSTEMLI.url, topic: 'Lesekreis', start: START, end: END })
          expect(serverRooms).not.toHaveBeenCalled()
          await field('server').setValue('1')
          await flushPromises()
          expect(serverRooms).toHaveBeenCalledTimes(1)
        })

        // The room's server is not in the list (taken out since): the room stays, no server is
        // chosen, and the invitation names the host.
        it('keeps a room on a server the list does not have, and names its host', async () => {
          browserOpens()
          threadDelivers.mockResolvedValue(true)
          const elsewhere = 'https://meet.example.org/abc123def456'
          await duplicated({ room: elsewhere, topic: 'Stammtisch', start: null, end: null })
          await start()
          expect(serverRooms).not.toHaveBeenCalled()
          expect(threadDelivers.mock.calls[0][0].body).toContain('"operator":"meet.example.org"')
          expect(threadDelivers.mock.calls[0][0].body).toContain(
            withChatVideoTopic(elsewhere, 'Stammtisch'),
          )
        })

        it("leaves the member's own choice of server as it was", async () => {
          await duplicated({ room: ROOM.url, topic: 'Stammtisch', start: null, end: null })
          expect(localStorage.getItem(KEY)).toBe('2')
        })

        /**
         * The room is set once the list of servers is in -- for the question it was duplicated
         * into, while that is open (coderabbit, #4026). Another room on the member's own server,
         * to tell a room asked afresh from the invitation's.
         */
        describe('while the list is still on its way', () => {
          const FRESH = { ...SYSTEMLI, url: 'https://meet.systemli.org/n3w4r5o6o7m8' }
          const invitation = { room: SYSTEMLI.url, topic: 'Lesekreis', start: null, end: null }
          let list
          beforeEach(() => {
            list = held()
            serverChoices.mockReturnValueOnce(list.promise)
            serverRooms.mockResolvedValue({ data: { chatVideoRoom: FRESH } })
            threadDelivers.mockResolvedValue(true)
            browserOpens()
          })

          it('gives the room to a start pressed before the list is in', async () => {
            await duplicated(invitation)
            inDialog('start').element.click()
            await flushPromises()
            list.release({ data: { chatVideoServerChoices: CHOICES } })
            await flushPromises()

            expect(serverRooms).not.toHaveBeenCalled()
            const address = withChatVideoTopic(SYSTEMLI.url, 'Lesekreis')
            expect(threadDelivers.mock.calls[0][0].body).toContain(address)
            expect(room.location.href).toBe(address)
          })

          it('lets the room go with a question closed before the list came in', async () => {
            await duplicated(invitation)
            await inDialog('cancel').trigger('click')
            list.release({ data: { chatVideoServerChoices: CHOICES } })
            await flushPromises()

            await camera().trigger('click')
            await flushPromises()
            await start()
            expect(serverRooms.mock.calls[0][0].variables).toEqual({ serverId: 2 })
            expect(threadDelivers.mock.calls[0][0].body).toContain(FRESH.url)
            expect(threadDelivers.mock.calls[0][0].body).not.toContain(SYSTEMLI.url)
          })

          it('leaves a question asked meanwhile from the camera to its own room', async () => {
            await duplicated(invitation)
            await inDialog('cancel').trigger('click')
            await camera().trigger('click')
            await flushPromises()
            list.release({ data: { chatVideoServerChoices: CHOICES } })
            await flushPromises()

            await start()
            expect(serverRooms).toHaveBeenCalledTimes(1)
            expect(threadDelivers.mock.calls[0][0].body).toContain(FRESH.url)
            expect(threadDelivers.mock.calls[0][0].body).not.toContain(SYSTEMLI.url)
          })
        })
      })

      it('offers a day, a start and an end under the server, each named, empty', async () => {
        await inSettings()

        for (const [name, type, label] of [
          ['day', 'date', 'chatThread.videoDate'],
          ['from', 'time', 'chatThread.videoFrom'],
          ['to', 'time', 'chatThread.videoTo'],
        ]) {
          const input = field(name)
          expect(input.attributes('type'), name).toBe(type)
          expect(input.element.value, name).toBe('')
          expect(wrapper.find(`label[for="${input.attributes('id')}"]`).text()).toBe(label)
        }
        expect(field('from').attributes('step')).toBe('300')
        expect(field('day').attributes('min')).toMatch(/^\d{4}-\d{2}-\d{2}$/)
        const group = field('day').element.closest('[role="group"]')
        expect(
          group.querySelector(`#${group.getAttribute('aria-labelledby')}`).textContent.trim(),
        ).toBe('chatThread.videoWhen')
      })

      it('names the time zone the fields mean', async () => {
        await inSettings()

        expect(field('when-hint').text()).toBe('chatThread.videoWhenHint {"zone":"UTC"}')
      })

      it('empties the day and the times again for the next question', async () => {
        await inSettings()
        await when({ to: '17:00' })
        await field('back').trigger('click')
        await inDialog('cancel').trigger('click')

        await camera().trigger('click')
        await flushPromises()
        await gear().trigger('click')

        expect(field('day').element.value).toBe('')
        expect(field('from').element.value).toBe('')
        expect(field('to').element.value).toBe('')
      })

      it('puts the end an hour after the start, and keeps an end chosen by hand', async () => {
        await inSettings()

        await when({ from: '15:00' })
        expect(field('to').element.value).toBe('16:00')

        await field('to').setValue('17:30')
        await field('from').setValue('16:00')
        await field('from').trigger('change')
        expect(field('to').element.value).toBe('17:30')

        await field('from').setValue('18:00')
        await field('from').trigger('change')
        expect(field('to').element.value).toBe('19:00')

        await field('from').setValue('23:30')
        await field('from').trigger('change')
        expect(field('to').element.value).toBe('23:59')
      })

      it.each([
        ['no day', { day: '' }],
        ['the end before the start', { to: '14:00' }],
      ])('says what is missing where %s, and sends nothing', async (_, fields) => {
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
        threadDelivers.mockResolvedValue(true)
        await inSettings()
        await when(fields)
        serverRooms.mockClear()

        await plan()

        expect(field('settings-problem').text()).toBe('chatThread.videoPlanIncomplete')
        expect(serverRooms).not.toHaveBeenCalled()
        expect(threadDelivers).not.toHaveBeenCalled()
        expect(dialog().exists()).toBe(true)
      })

      it('sends the invitation with the day and the time, on the server chosen, opens no room, and closes', async () => {
        browserOpens()
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
        threadDelivers.mockResolvedValue(true)
        await inSettings()
        await when()

        await plan()

        const url = withChatVideoTopic(SYSTEMLI.url, 'Videoanruf', { start: START, end: END })
        expect(url).toContain('&gradido.start=1790780400&gradido.end=1790784000')
        expect(threadDelivers).toHaveBeenCalledTimes(1)
        expect(threadDelivers).toHaveBeenCalledWith(
          {
            body: `chatThread.videoInvitePlanned ${JSON.stringify({ date: DAY, time: TIME, operator: 'Systemli', url })}`,
            notify: 'NONE',
          },
          'carla-id',
        )
        expect(serverRooms).toHaveBeenCalledWith({
          query: chatVideoRoom,
          variables: { serverId: 2 },
          fetchPolicy: 'no-cache',
        })
        expect(opens).not.toHaveBeenCalled()
        expect(dialog().exists()).toBe(false)
      })

      it('names a topic of its own on a line of its own', async () => {
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
        threadDelivers.mockResolvedValue(true)
        await asked()
        await flushPromises()
        await topicField().setValue('Lesekreis')
        await gear().trigger('click')
        await flushPromises()
        await when()

        await plan()

        const url = withChatVideoTopic(SYSTEMLI.url, 'Lesekreis', { start: START, end: END })
        expect(threadDelivers.mock.calls[0][0].body).toBe(
          `chatThread.videoInvitePlannedTopic ${JSON.stringify({ topic: 'Lesekreis', date: DAY, time: TIME, operator: 'Systemli', url })}`,
        )
      })

      // The people the link went to and the person invited meet in one room.
      it('sends the room a copied link already went out for', async () => {
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
        threadDelivers.mockResolvedValue(true)
        await inSettings()
        await field('copy').trigger('click')
        await flushPromises()
        await when()

        await plan()

        expect(serverRooms).toHaveBeenCalledTimes(1)
        expect(threadDelivers.mock.calls[0][0].body).toContain(SYSTEMLI.url)
      })

      it('offers the question’s box, and sends by mail as well where it is ticked', async () => {
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
        threadDelivers.mockResolvedValue(true)
        await asked()
        await flushPromises()
        await inDialog('email').setValue(true)
        await gear().trigger('click')
        await flushPromises()

        expect(field('plan-body').text()).toBe('chatThread.videoPlanBody {"name":"Carla-Sonne"}')
        expect(field('plan-email').element.checked).toBe(true)
        await when()
        await plan()

        expect(threadDelivers.mock.calls[0][0].notify).toBe('EMAIL')
      })

      // E-024: the first message of a pair goes by mail in any case -- nothing to choose.
      it('says the first message goes by mail as well, and offers no box for it', async () => {
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
        threadDelivers.mockResolvedValue(true)
        await inSettings({ exists: false })

        expect(field('plan-body').text()).toBe('chatThread.videoPlanFirst {"name":"Carla-Sonne"}')
        expect(field('plan-email').exists()).toBe(false)
        await when()
        await plan()
        expect(threadDelivers.mock.calls[0][0].notify).toBe('EMAIL')
      })

      it('waits while the invitation is on its way: a second press, the server, the link and the file wait too', async () => {
        const saved = vi.fn()
        URL.createObjectURL = saved
        const delivery = held()
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
        threadDelivers.mockReturnValue(delivery.promise)
        await inSettings()
        await when()

        await plan()
        expect(field('plan').attributes('aria-disabled')).toBe('true')
        expect(field('server').element.disabled).toBe(true)
        await plan()
        await field('copy').trigger('click')
        await field('calendar').trigger('click')
        await flushPromises()

        expect(threadDelivers).toHaveBeenCalledTimes(1)
        expect(clipboard).not.toHaveBeenCalled()
        expect(saved).not.toHaveBeenCalled()
        delivery.release(true)
        await flushPromises()
        expect(dialog().exists()).toBe(false)
        delete URL.createObjectURL
      })

      // The member's own presses just before "Plan" are not let go by it: the same room either way.
      it('lets a copy pressed just before it finish, in the same room', async () => {
        const room = held()
        serverRooms.mockReturnValue(room.promise)
        threadDelivers.mockResolvedValue(true)
        await inSettings()
        await when()

        await field('copy').trigger('click')
        await plan()
        room.release({ data: { chatVideoRoom: SYSTEMLI } })
        await flushPromises()

        expect(serverRooms).toHaveBeenCalledTimes(1)
        expect(clipboard).toHaveBeenCalledWith(withChatVideoTopic(SYSTEMLI.url, 'Videoanruf'))
        expect(threadDelivers.mock.calls[0][0].body).toContain(SYSTEMLI.url)
        expect(dialog().exists()).toBe(false)
      })

      it('names the server’s address where it has no operator', async () => {
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: { ...SYSTEMLI, operator: null } } })
        threadDelivers.mockResolvedValue(true)
        await inSettings()
        await when()

        await plan()

        expect(threadDelivers.mock.calls[0][0].body).toContain('"operator":"meet.systemli.org"')
      })

      it('says so where the invitation did not go out, and stays', async () => {
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
        threadDelivers.mockResolvedValue(false)
        await inSettings()
        await when()

        await plan()

        expect(field('settings-problem').text()).toBe('chatThread.videoNotSent')
        expect(field('plan').attributes('aria-disabled')).toBe('false')
        expect(dialog().exists()).toBe(true)
      })

      it('says so where the chosen server is no longer to be had', async () => {
        serverRooms.mockRejectedValue(new Error('CHAT_VIDEO_SERVER_UNAVAILABLE'))
        threadDelivers.mockResolvedValue(true)
        await inSettings()
        await when()

        await plan()

        expect(field('settings-problem').text()).toBe('chatThread.videoServerGone')
        expect(threadDelivers).not.toHaveBeenCalled()
      })

      describe('the calendar file', () => {
        let blobs
        let saved
        beforeEach(() => {
          blobs = []
          URL.createObjectURL = (blob) => {
            blobs.push(blob)
            return 'blob:calendar'
          }
          URL.revokeObjectURL = vi.fn()
          saved = []
          vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
            saved.push(this.download)
          })
        })

        afterEach(() => {
          delete URL.createObjectURL
          delete URL.revokeObjectURL
        })

        const text = (blob) =>
          new Promise((resolve) => {
            const reader = new FileReader()
            reader.onload = () => resolve(reader.result)
            reader.readAsText(blob)
          })

        it('saves the planned call: its time, its title, the invitation as its note, the room -- and sends nothing', async () => {
          serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
          await inSettings()
          await when()

          await field('calendar').trigger('click')
          await flushPromises()

          expect(saved).toEqual(['Videoanruf-2026-09-30.ics'])
          const file = (await text(blobs[0])).replace(/\r\n /g, '')
          const url = withChatVideoTopic(SYSTEMLI.url, 'Videoanruf', { start: START, end: END })
          expect(file).toContain('DTSTART:20260930T150000Z\r\n')
          expect(file).toContain('DTEND:20260930T160000Z\r\n')
          expect(file).toContain('SUMMARY:Videoanruf – Carla-Sonne\r\n')
          expect(file).toContain(`URL:${url}\r\n`)
          expect(file).toContain('UID:q2w3e4r5t6y7-1790780400@gradido\r\n')
          expect(file).toContain('DESCRIPTION:chatThread.videoInvitePlanned')
          expect(threadDelivers).not.toHaveBeenCalled()
          expect(dialog().exists()).toBe(true)
        })

        // coderabbit, #4015: as "Copy link" -- the file names the room the call will take.
        it('waits for the list before it saves, so the file names the room of the call', async () => {
          const list = held()
          serverChoices.mockReturnValue(list.promise)
          serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
          await inSettings()
          await when()

          await field('calendar').trigger('click')
          await flushPromises()
          expect(serverRooms).not.toHaveBeenCalled()
          expect(saved).toEqual([])

          list.release({ data: { chatVideoServerChoices: CHOICES } })
          await flushPromises()
          expect(serverRooms).toHaveBeenCalledTimes(1)
          expect(serverRooms.mock.calls[0][0].variables).toEqual({ serverId: 2 })
          expect(saved).toEqual(['Videoanruf-2026-09-30.ics'])
        })

        it('says what is missing without a day, and saves nothing', async () => {
          await inSettings()

          await field('calendar').trigger('click')
          await flushPromises()

          expect(field('settings-problem').text()).toBe('chatThread.videoPlanIncomplete')
          expect(saved).toEqual([])
        })
      })

      // The suite's clock is UTC, which knows neither summer nor winter time: on a clock in Berlin
      // the fields mean Berlin's time, and the zone named is the one of the day chosen.
      describe('on a clock in Berlin', () => {
        beforeEach(() => {
          process.env.TZ = 'Europe/Berlin'
        })

        afterEach(() => {
          process.env.TZ = 'UTC'
        })

        it('names the zone of the day chosen: summer time in September, winter time in December', async () => {
          await inSettings()

          await when({ day: '2026-09-30' })
          expect(field('when-hint').text()).toBe('chatThread.videoWhenHint {"zone":"MESZ"}')
          await field('day').setValue('2026-12-02')
          expect(field('when-hint').text()).toBe('chatThread.videoWhenHint {"zone":"MEZ"}')
        })

        it('sends the time the fields show on that clock, its zone named', async () => {
          serverRooms.mockResolvedValue({ data: { chatVideoRoom: SYSTEMLI } })
          threadDelivers.mockResolvedValue(true)
          await inSettings()
          await when()

          await plan()

          const start = new Date('2026-09-30T13:00:00.000Z')
          const end = new Date('2026-09-30T14:00:00.000Z')
          const url = withChatVideoTopic(SYSTEMLI.url, 'Videoanruf', { start, end })
          expect(url).toContain('&gradido.start=1790773200&gradido.end=1790776800')
          const time = `chatThread.videoPlannedTime ${JSON.stringify({
            from: `time(${start.toISOString()})`,
            to: `time(${end.toISOString()})`,
            zone: 'MESZ',
          })}`
          expect(threadDelivers.mock.calls[0][0].body).toBe(
            `chatThread.videoInvitePlanned ${JSON.stringify({ date: DAY, time, operator: 'Systemli', url })}`,
          )
        })
      })

      it('gives the waiting look to "Plan" as well, in the stylesheet', () => {
        // The questions of a call stand in a component of their own since E-053.
        const code = readFileSync(
          join(dirname(fileURLToPath(import.meta.url)), '../Chat/ChatVideoCall.module.scss'),
          'utf8',
        ).replace(/\/\*[\s\S]*?\*\//g, '')
        expect(code).toMatch(/\.chat-video-plan\[aria-disabled='true'\]/)
        expect(code).toMatch(/\n\.chat-video-when\s*\{[^}]*grid-template-columns/)
        // On a phone the day takes a row of its own, and the two times share the next.
        expect(code).toMatch(
          /@media \(width <= 420px\)\s*\{[^@]*\.chat-video-when-day\s*\{[^}]*grid-column:\s*1 \/ -1/,
        )
      })
    })

    describe('the box "Start in the Jitsi app"', () => {
      const onAComputer = () => {
        vi.stubGlobal('matchMedia', (query) => ({
          matches: query === '(pointer: fine) and (hover: hover)',
        }))
      }
      const box = () => wrapper.find('[data-test="chat-video-app-box"]')
      const buttons = () =>
        dialog()
          .findAll('button')
          .map((b) => b.attributes('data-test'))
      const missed = () => wrapper.find('[data-test="chat-video-app-missed"]')
      /** The same room as the app's address (chatVideoApp), with the default topic. */
      const APP_ROOM = 'jitsi-meet://meet.ffmuc.net/k7m2x9q4t8wz#config.subject=%22Videoanruf%22'
      /** Where this device keeps the member's tick: the store's member, `me-id`. */
      const KEY = 'chat-video-in-app:me-id'

      /** The links the page followed -- the app's address goes by one (openInJitsiApp). */
      let followed
      beforeEach(() => {
        followed = []
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
          followed.push(this.href)
        })
        // The page has the focus when the member presses: a sign can come.
        vi.spyOn(document, 'hasFocus').mockReturnValue(true)
      })

      afterEach(() => {
        vi.unstubAllGlobals()
        vi.useRealTimers()
        localStorage.clear()
      })

      /** The question on a computer, the box ticked, and a call that will go through. */
      const tickedAndReady = async ({ exists = true } = {}) => {
        browserOpens()
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
        threadDelivers.mockResolvedValue(true)
        onAComputer()
        await asked({ exists })
        await box().setValue(true)
      }

      it('stands under "Start call" on a computer, empty, with no third button', async () => {
        onAComputer()
        await asked()

        // The gear at the left is no way of starting (V5).
        expect(buttons()).toEqual(['chat-video-gear', 'chat-video-cancel', 'chat-video-start'])
        expect(box().element.type).toBe('checkbox')
        expect(box().element.checked).toBe(false)
        const label = box().element.closest('label')
        expect(label.textContent.trim()).toBe('chatThread.videoStartInApp')
        expect(label.getAttribute('title')).toBe('chatThread.videoInAppHint')
        // After the start button, on a line of its own at the right.
        expect(
          inDialog('start').element.compareDocumentPosition(box().element) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy()
        expect(label.parentElement.classList).toContain('w-100')
        expect(label.parentElement.classList).toContain('justify-content-end')
      })

      // Phones and tablets: Jitsi's own page offers its app there.
      it('is not there on a phone', async () => {
        vi.stubGlobal('matchMedia', () => ({ matches: false }))
        localStorage.setItem(KEY, '1')
        await asked()

        expect(box().exists()).toBe(false)
        expect(buttons()).toEqual(['chat-video-gear', 'chat-video-cancel', 'chat-video-start'])
      })

      // A tick kept from a computer changes nothing where the box is not offered.
      it("goes the browser's way on a phone, whatever the device keeps", async () => {
        vi.stubGlobal('matchMedia', () => ({ matches: false }))
        localStorage.setItem(KEY, '1')
        browserOpens()
        serverRooms.mockResolvedValue({ data: { chatVideoRoom: ROOM } })
        threadDelivers.mockResolvedValue(true)
        await asked()

        await start()

        expect(opens).toHaveBeenCalledTimes(1)
        expect(room.location.href).toBe(ROOM_WITH_DEFAULT)
        expect(followed).toEqual([])
      })

      it('is ticked where the member left it ticked on this device', async () => {
        localStorage.setItem(KEY, '1')
        onAComputer()
        await asked()

        expect(box().element.checked).toBe(true)
      })

      // ⛔ The tick as it is now, at once -- not the state before the click.
      it("keeps the member's tick at once, and forgets it once the box is emptied", async () => {
        onAComputer()
        await asked()

        await box().setValue(true)
        expect(localStorage.getItem(KEY)).toBe('1')

        await box().setValue(false)
        expect(localStorage.getItem(KEY)).toBeNull()
      })

      it('is empty where only somebody else on this device left it ticked', async () => {
        localStorage.setItem('chat-video-in-app:somebody-else', '1')
        onAComputer()
        await asked()

        expect(box().element.checked).toBe(false)
      })

      /**
       * ⛔ No window: the room is opened in the app, not in a tab. Asked for past the cache, and
       * sent through the thread with the topic and the wish -- the invitation the browser's way
       * sends, word for word.
       */
      it("opens no window, and sends the invitation the browser's way sends", async () => {
        const topic = 'Lesekreis „Momo“'
        await tickedAndReady({ exists: true })
        await topicField().setValue(topic)
        await inDialog('email').setValue(true)

        await start()

        expect(opens).not.toHaveBeenCalled()
        expect(serverRooms).toHaveBeenCalledTimes(1)
        expect(serverRooms).toHaveBeenCalledWith({ query: chatVideoRoom, fetchPolicy: 'no-cache' })
        expect(threadDelivers).toHaveBeenCalledTimes(1)
        expect(threadDelivers).toHaveBeenCalledWith(
          {
            body: `chatThread.videoInviteTopic ${JSON.stringify({ topic, operator: ROOM.operator, url: withChatVideoTopic(ROOM.url, topic) })}`,
            notify: 'EMAIL',
          },
          'carla-id',
        )
        const inApp = threadDelivers.mock.calls[0]
        wrapper.unmount()

        await asked({ exists: true })
        await box().setValue(false)
        await topicField().setValue(topic)
        await inDialog('email').setValue(true)
        await start()
        expect(threadDelivers.mock.calls[1]).toEqual(inApp)
      })

      // The first message of a pair asks for a mail here too (E-024).
      it('asks for a mail with the first message', async () => {
        await tickedAndReady({ exists: false })

        await start()

        expect(threadDelivers.mock.calls[0][0].notify).toBe('EMAIL')
      })

      // ⛔ A room nobody else knows is not entered: the app gets it once the invitation is out.
      it('hands the room to the app once the invitation went out, and not before', async () => {
        await tickedAndReady()
        const delivery = held()
        threadDelivers.mockReturnValue(delivery.promise)

        await inDialog('start').trigger('click')
        await flushPromises()
        expect(followed).toEqual([])

        delivery.release(true)
        await flushPromises()
        expect(followed).toEqual([APP_ROOM])
      })

      it('hands it over with a topic of its own', async () => {
        await tickedAndReady()
        await topicField().setValue('Lesekreis „Momo“')

        await start()

        expect(followed).toEqual([
          'jitsi-meet://meet.ffmuc.net/k7m2x9q4t8wz#config.subject=%22Lesekreis%20%E2%80%9EMomo%5C%22%22',
        ])
      })

      it('waits until the app takes the focus from the page, and closes then', async () => {
        await tickedAndReady()

        await start()
        expect(dialog().exists()).toBe(true)
        expect(inDialog('start').attributes('aria-disabled')).toBe('true')

        window.dispatchEvent(new Event('blur'))
        await flushPromises()
        expect(dialog().exists()).toBe(false)
      })

      it('closes where the page is hidden behind the app', async () => {
        await tickedAndReady()
        await start()

        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
        document.dispatchEvent(new Event('visibilitychange'))
        await flushPromises()

        expect(dialog().exists()).toBe(false)
      })

      /**
       * No sign within three seconds -- the app did not open, or not so that the page could tell
       * (chatVideoApp): the question says so and offers the room in the browser and the app's
       * download page. Not a moment before the three seconds are up.
       */
      it('says so where no sign comes within three seconds, and offers the room in the browser', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        await tickedAndReady()
        await start()

        vi.advanceTimersByTime(2999)
        await flushPromises()
        expect(missed().exists()).toBe(false)
        expect(inDialog('start').attributes('aria-disabled')).toBe('true')

        vi.advanceTimersByTime(1)
        await flushPromises()
        expect(missed().exists()).toBe(true)
        expect(missed().find('[role="alert"]').text()).toBe('chatThread.videoAppMissed')
        const inBrowser = missed().find('[data-test="chat-video-app-missed-room"]')
        expect(inBrowser.attributes('href')).toBe(ROOM_WITH_DEFAULT)
        expect(inBrowser.attributes('target')).toBe('_blank')
        expect(inBrowser.attributes('rel')).toBe('noopener noreferrer')
        expect(missed().find('[data-test="chat-video-app-download"]').attributes('href')).toBe(
          'https://jitsi.org/downloads/',
        )
        expect(inDialog('open').exists()).toBe(false)
        expect(buttons()).toEqual(['chat-video-close'])
        expect(opens).not.toHaveBeenCalled()
      })

      // The window closed while the app's sign was awaited: nothing is left waiting behind it --
      // no timer, no listener (ChatVideoCall stops the watch as it goes).
      it('leaves nothing waiting for the sign once the window is gone', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        await tickedAndReady()
        await start()
        const waiting = vi.getTimerCount()
        const removed = vi.spyOn(window, 'removeEventListener')

        wrapper.unmount()

        expect(vi.getTimerCount()).toBe(waiting - 1)
        expect(removed).toHaveBeenCalledWith('blur', expect.any(Function))
      })

      // coderabbit, #4015: gone before the invitation went out -- no wait for the app starts after.
      it('starts no wait for the app when the window is gone before the invitation went out', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        await tickedAndReady()
        const delivery = held()
        threadDelivers.mockReturnValue(delivery.promise)
        await start()
        const waiting = vi.getTimerCount()
        const added = vi.spyOn(window, 'addEventListener')

        wrapper.unmount()
        delivery.release(true)
        await flushPromises()

        expect(vi.getTimerCount()).toBe(waiting)
        expect(added).not.toHaveBeenCalledWith('blur', expect.any(Function))
        expect(followed).toEqual([])
      })

      // Where the page has no focus when the room goes, no sign can come: as before, it closes.
      it('closes at once where the page has no focus to lose', async () => {
        await tickedAndReady()
        document.hasFocus.mockReturnValue(false)

        await start()

        expect(followed).toEqual([APP_ROOM])
        expect(dialog().exists()).toBe(false)
      })

      // Should the room unexpectedly be no address the app takes, the room in the browser.
      it('offers the room in the browser where the room is no address for the app', async () => {
        await tickedAndReady()
        serverRooms.mockResolvedValue({
          data: { chatVideoRoom: { ...ROOM, url: 'https://meet.ffmuc.net/' } },
        })

        await start()

        expect(followed).toEqual([])
        expect(missed().exists()).toBe(false)
        expect(inDialog('open').attributes('href')).toBe(
          'https://meet.ffmuc.net/#config.subject=%22Videoanruf%22',
        )
        expect(buttons()).toEqual(['chat-video-close'])
      })

      it.each([
        [
          'no video server can be had',
          () => serverRooms.mockRejectedValue(new Error('CHAT_VIDEO_NO_SERVER')),
          'chatThread.videoNoServer',
        ],
        [
          'the room could not be had',
          () => serverRooms.mockRejectedValue(new Error('Network error')),
          'chatThread.videoNotSent',
        ],
        [
          'the invitation did not go out',
          () => threadDelivers.mockResolvedValue(false),
          'chatThread.videoNotSent',
        ],
      ])(
        'says so where %s, with no window to close and nothing handed over',
        async (_, server, sentence) => {
          await tickedAndReady()
          server()

          await start()

          expect(opens).not.toHaveBeenCalled()
          expect(followed).toEqual([])
          expect(inDialog('problem').text()).toBe(sentence)
          expect(inDialog('problem').attributes('role')).toBe('alert')
          expect(buttons()).toEqual(['chat-video-gear', 'chat-video-cancel', 'chat-video-start'])
          expect(box().element.checked).toBe(true)
        },
      )

      // Nothing of it twice: not while the room is on its way, not while the app is awaited.
      it('takes no second press while the call is made or the app awaited', async () => {
        await tickedAndReady()
        const offer = held()
        serverRooms.mockReturnValue(offer.promise)

        await inDialog('start').trigger('click')
        await inDialog('start').trigger('click')
        offer.release({ data: { chatVideoRoom: ROOM } })
        await flushPromises()
        await inDialog('start').trigger('click')
        await flushPromises()

        expect(serverRooms).toHaveBeenCalledTimes(1)
        expect(threadDelivers).toHaveBeenCalledTimes(1)
        expect(followed).toEqual([APP_ROOM])
      })

      it('forgets the room and the sentence once the dialog is closed, and keeps the tick', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        await tickedAndReady()
        await start()
        vi.advanceTimersByTime(3000)
        await flushPromises()
        expect(missed().exists()).toBe(true)

        await inDialog('close').trigger('click')
        await camera().trigger('click')

        expect(missed().exists()).toBe(false)
        expect(inDialog('open').exists()).toBe(false)
        expect(buttons()).toEqual(['chat-video-gear', 'chat-video-cancel', 'chat-video-start'])
        expect(box().element.checked).toBe(true)
      })

      it('stops waiting for the app once the dialog is closed', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        await tickedAndReady()
        await start()

        await inDialog('cancel').trigger('click')
        vi.advanceTimersByTime(3000)
        await flushPromises()
        await camera().trigger('click')

        expect(missed().exists()).toBe(false)
        expect(buttons()).toEqual(['chat-video-gear', 'chat-video-cancel', 'chat-video-start'])
      })

      // The call's secret, the app's address as well; the storage holds the tick and no more.
      it('writes neither address into a log, and nothing but the tick into storage', async () => {
        const logs = ['log', 'info', 'warn', 'error', 'debug'].map((level) =>
          vi.spyOn(console, level),
        )
        const stores = vi.spyOn(Storage.prototype, 'setItem')
        await tickedAndReady()

        await start()

        expect(followed).toEqual([APP_ROOM])
        const written = logs.flatMap((spy) => spy.mock.calls.flat().map(String))
        expect(written.filter((line) => /k7m2x9q4t8wz/.test(line))).toEqual([])
        expect(stores.mock.calls).toEqual([[KEY, '1']])
      })
    })

    /**
     * V4b: a click on the link of a video invitation in the thread, on a computer, asks first
     * (ChatMessageText) -- through the question this window provides. The thread stand-in takes
     * what the window provides, as the text of a message does.
     */
    describe('the question before joining a call', () => {
      const joinDialog = () => wrapper.find('[data-test="chat-video-join-dialog"]')
      const inJoin = (name) => wrapper.find(`[data-test="chat-video-join${name}"]`)
      const box = () => joinDialog().find('[data-test="chat-video-app-box"]')
      const missed = () => joinDialog().find('[data-test="chat-video-app-missed"]')
      const joinButtons = () =>
        joinDialog()
          .findAll('button')
          .map((b) => b.attributes('data-test'))
      const APP_ROOM = 'jitsi-meet://meet.ffmuc.net/k7m2x9q4t8wz#config.subject=%22Videoanruf%22'
      const KEY = 'chat-video-in-app:me-id'

      let followed
      beforeEach(() => {
        followed = []
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
          followed.push(this.href)
        })
        vi.spyOn(document, 'hasFocus').mockReturnValue(true)
        vi.stubGlobal('matchMedia', (query) => ({
          matches: query === '(pointer: fine) and (hover: hover)',
        }))
      })

      afterEach(() => {
        vi.unstubAllGlobals()
        vi.useRealTimers()
        localStorage.clear()
        threadRooms.mockReset()
        threadRooms.mockImplementation(() => null)
      })

      /** The window open, and the thread handing it the link of an invitation. */
      const clicked = async (roomUrl = ROOM_WITH_DEFAULT) => {
        mountWindow()
        await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
        wrapper.findComponent({ name: 'ChatThread' }).vm.join(roomUrl, 'uuid-7')
        await flushPromises()
      }

      it('opens where the thread hands it the link of an invitation, cut short', async () => {
        await clicked()

        expect(joinDialog().exists()).toBe(true)
        const title = 'chatThread.videoJoinTitle {"name":"Carla-Sonne"}'
        expect(inJoin('-title').text()).toBe(title)
        expect(joinDialog().attributes('aria-label')).toBe(title)
        expect(joinButtons()).toEqual(['chat-video-join-cancel', 'chat-video-join'])
        expect(inJoin('').text()).toBe('chatThread.videoJoin')
        expect(box().element.checked).toBe(false)
        // No topic, no sentence, no mail: the question and its answers.
        expect(joinDialog().find('input[type="text"]').exists()).toBe(false)
        expect(joinDialog().findAll('input[type="checkbox"]')).toHaveLength(1)
        expect(dialog().exists()).toBe(false)
      })

      it('joins in a window of its own where the box is empty, in the click', async () => {
        const opens = vi.spyOn(window, 'open').mockImplementation(() => null)
        await clicked()

        await inJoin('').trigger('click')

        expect(opens).toHaveBeenCalledTimes(1)
        expect(opens).toHaveBeenCalledWith(ROOM_WITH_DEFAULT, '_blank', 'noopener,noreferrer')
        expect(followed).toEqual([])
        expect(joinDialog().exists()).toBe(false)
      })

      it('hands the room to the app where the box is ticked, and closes once the app has the focus', async () => {
        const opens = vi.spyOn(window, 'open')
        localStorage.setItem(KEY, '1')
        await clicked()
        expect(box().element.checked).toBe(true)

        await inJoin('').trigger('click')
        expect(followed).toEqual([APP_ROOM])
        expect(opens).not.toHaveBeenCalled()
        expect(joinDialog().exists()).toBe(true)
        expect(inJoin('').attributes('aria-disabled')).toBe('true')

        window.dispatchEvent(new Event('blur'))
        await flushPromises()
        expect(joinDialog().exists()).toBe(false)
      })

      it('says so where no sign comes within three seconds, with the room in the browser', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        localStorage.setItem(KEY, '1')
        await clicked()

        await inJoin('').trigger('click')
        vi.advanceTimersByTime(2999)
        await flushPromises()
        expect(missed().exists()).toBe(false)

        vi.advanceTimersByTime(1)
        await flushPromises()
        expect(missed().find('[role="alert"]').text()).toBe('chatThread.videoAppMissed')
        expect(missed().find('[data-test="chat-video-app-missed-room"]').attributes('href')).toBe(
          ROOM_WITH_DEFAULT,
        )
        expect(joinButtons()).toEqual(['chat-video-join-close'])

        await inJoin('-close').trigger('click')
        expect(joinDialog().exists()).toBe(false)
      })

      it('takes no second press while the app is awaited', async () => {
        localStorage.setItem(KEY, '1')
        await clicked()

        await inJoin('').trigger('click')
        await inJoin('').trigger('click')

        expect(followed).toEqual([APP_ROOM])
      })

      // One box in both questions, one memory.
      it('shares the box with the start: ticked in one, ticked in the other', async () => {
        await clicked()
        await box().setValue(true)
        expect(localStorage.getItem(KEY)).toBe('1')
        await inJoin('-cancel').trigger('click')

        await camera().trigger('click')

        expect(dialog().find('[data-test="chat-video-app-box"]').element.checked).toBe(true)
      })

      it('lets go of the room when cancelled, and asks anew for the next link', async () => {
        const opens = vi.spyOn(window, 'open').mockImplementation(() => null)
        await clicked()
        await inJoin('-cancel').trigger('click')
        expect(joinDialog().exists()).toBe(false)
        expect(opens).not.toHaveBeenCalled()

        const next = 'https://meet.ffmuc.net/p3r5t7v9x2z4#config.subject=%22Videoanruf%22'
        wrapper.findComponent({ name: 'ChatThread' }).vm.join(next)
        await flushPromises()
        await inJoin('').trigger('click')

        expect(opens).toHaveBeenCalledWith(next, '_blank', 'noopener,noreferrer')
      })

      it('leaves nothing waiting for the sign once the window is gone', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        localStorage.setItem(KEY, '1')
        await clicked()
        await inJoin('').trigger('click')
        const waiting = vi.getTimerCount()
        const removed = vi.spyOn(window, 'removeEventListener')

        wrapper.unmount()

        expect(vi.getTimerCount()).toBe(waiting - 1)
        expect(removed).toHaveBeenCalledWith('blur', expect.any(Function))
      })

      it('stops waiting for the app once it is closed', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        localStorage.setItem(KEY, '1')
        await clicked()
        await inJoin('').trigger('click')

        await inJoin('-cancel').trigger('click')
        vi.advanceTimersByTime(3000)
        await flushPromises()
        wrapper.findComponent({ name: 'ChatThread' }).vm.join(ROOM_WITH_DEFAULT)
        await flushPromises()

        expect(missed().exists()).toBe(false)
        expect(joinButtons()).toEqual(['chat-video-join-cancel', 'chat-video-join'])
      })

      /**
       * E-043 C: "Anruf beitreten" is the member going into the room from this wallet -- noted on
       * the device by the invitation the thread finds for the link, for the line after the call.
       * Not when the question opens: it may be cancelled.
       */
      describe('what joining notes for the line after the call', () => {
        const JOINED = 'chat-video-joined:me-id'
        const joined = () => JSON.parse(localStorage.getItem(JOINED) ?? 'null')

        beforeEach(() => {
          threadRooms.mockImplementation(() => 'uuid-7')
        })

        it('notes the invitation at "Anruf beitreten", not when the question opens', async () => {
          vi.spyOn(window, 'open').mockImplementation(() => null)
          await clicked()
          expect(joined()).toBeNull()

          await inJoin('').trigger('click')

          expect(threadRooms).toHaveBeenCalledWith(ROOM_WITH_DEFAULT, 'uuid-7', 'carla-id')
          expect(joined()).toEqual({ 'uuid-7': expect.any(Number) })
        })

        it('notes it on the app’s way too', async () => {
          localStorage.setItem(KEY, '1')
          await clicked()

          await inJoin('').trigger('click')

          expect(followed).toEqual([APP_ROOM])
          expect(joined()).toEqual({ 'uuid-7': expect.any(Number) })
        })

        it('notes nothing for a question cancelled', async () => {
          await clicked()

          await inJoin('-cancel').trigger('click')

          expect(joined()).toBeNull()
        })

        // On a phone, and with a key held, the link opens the room itself and tells the window
        // (ChatMessageText): the thread stand-in hands it on as the text of a message does.
        it('notes the invitation where the link opened the room itself', async () => {
          mountWindow()
          await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })

          wrapper.findComponent({ name: 'ChatThread' }).vm.joined(ROOM_WITH_DEFAULT, 'uuid-7')

          expect(threadRooms).toHaveBeenCalledWith(ROOM_WITH_DEFAULT, 'uuid-7', 'carla-id')
          expect(joined()).toEqual({ 'uuid-7': expect.any(Number) })
          expect(joinDialog().exists()).toBe(false)
        })

        it('notes nothing where the thread finds no invitation for the link', async () => {
          threadRooms.mockImplementation(() => null)
          mountWindow()
          await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })

          wrapper.findComponent({ name: 'ChatThread' }).vm.joined(ROOM_WITH_DEFAULT, 'uuid-7')

          expect(joined()).toBeNull()
        })
      })

      // The call's secret: in no log and no storage -- what joining notes is the invitation's
      // uuid and the time, nothing of the room (E-043 C, Bernd 06.11.2026).
      it('writes the room into no log and no storage', async () => {
        const logs = ['log', 'info', 'warn', 'error', 'debug'].map((level) =>
          vi.spyOn(console, level),
        )
        const stores = vi.spyOn(Storage.prototype, 'setItem')
        vi.spyOn(window, 'open').mockImplementation(() => null)
        threadRooms.mockImplementation(() => 'uuid-7')
        await clicked()

        await inJoin('').trigger('click')

        // Something was written -- the note -- and none of it is the room.
        expect(stores.mock.calls.map(([key]) => key)).toContain('chat-video-joined:me-id')
        const written = [...logs, stores].flatMap((spy) => spy.mock.calls.flat().map(String))
        expect(written.filter((line) => /k7m2x9q4t8wz|meet\.ffmuc/.test(line))).toEqual([])
      })
    })
  })

  // Real buttons that do not send a form, and none taken out of the tab order: a keyboard
  // reaches the bell and the way out.
  it('makes the bell and the send button buttons a keyboard reaches', async () => {
    mountWindow()
    await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
    for (const mark of [bell(), sendButton()]) {
      expect(mark.element.tagName).toBe('BUTTON')
      expect(mark.attributes('type')).toBe('button')
      expect(mark.attributes('tabindex')).toBeUndefined()
    }
  })

  const styleOf = (file) =>
    readFileSync(join(dirname(fileURLToPath(import.meta.url)), file), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/<!--[\s\S]*?-->/g, '')

  /**
   * ⛔ Plain buttons have no focus ring of their own, and nothing but the stylesheet can say
   * they have one -- jsdom draws no outlines. Comments stripped first, so the explanation
   * beside the rule cannot stand in for it.
   */
  it('gives the bell and the send button a visible focus ring, in the stylesheet', () => {
    const code = styleOf('ContactWindow.module.scss')
    const mark = code.match(/\.contact-window-mark:focus-visible\s*\{[^}]*\}/)
    const send = code.match(/\.send-btn:focus-visible\s*\{[^}]*\}/)

    expect(mark, 'the marks lost their focus rule').not.toBeNull()
    expect(mark[0]).toMatch(/outline:\s*2px solid/)
    expect(send, 'the send button lost its focus rule').not.toBeNull()
    expect(send[0]).toMatch(/outline:\s*2px solid/)
  })

  /**
   * The call's buttons wait -- `aria-disabled`, so a keyboard keeps its place -- and look it: "Start
   * call" while a call is being made, "Join call" while the Jitsi app is awaited (V4b). jsdom draws
   * nothing, so the stylesheet says it; comments stripped first.
   */
  it("gives the call's buttons their waiting look, in the stylesheet", () => {
    // A style module: no tag before its first rule.
    const style = styleOf('../Chat/ChatVideoCall.module.scss')
    const rules = [...style.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, selectors, body]) => ({
      selectors: selectors.split(',').map((selector) => selector.trim()),
      body,
    }))

    for (const button of ['start', 'join', 'gear']) {
      const waiting = rules.find((rule) =>
        rule.selectors.includes(`.chat-video-${button}[aria-disabled='true']`),
      )
      expect(waiting?.body, button).toMatch(/opacity:\s*0\.65/)
    }
  })

  /**
   * The gear (V5): at the left end of the footer, the other buttons pushed to the right, a hit
   * area as high as they are, and a focus ring of its own -- a plain button has none. jsdom lays
   * nothing out and draws no outlines, so the stylesheet says it; comments stripped first.
   */
  it('puts the gear at the left of the footer, as high as the buttons, with a focus ring, in the stylesheet', () => {
    const code = styleOf('../Chat/ChatVideoCall.module.scss')
    const rule = (selector) => code.match(new RegExp(`\\n${selector}\\s*\\{([^}]*)\\}`))?.[1] ?? ''

    const gear = rule('\\.chat-video-gear')
    expect(gear).toMatch(/margin-right:\s*auto/)
    expect(gear).toMatch(/width:\s*2\.875rem/)
    expect(gear).toMatch(/height:\s*2\.875rem/)
    expect(gear).toMatch(/background:\s*transparent/)
    expect(rule('\\.chat-video-gear:focus-visible')).toMatch(/outline:\s*2px solid/)
    expect(rule('\\.chat-video-link')).toMatch(/overflow-wrap:\s*anywhere/)
  })

  /**
   * ⛔ The marks at the right end of the send row, with the empty stretch before them, and never
   * squeezed: where the row is too narrow, the word gets smaller first (`is-tight`), and past
   * that the marks go to a line of their own rather than out of the window. A name too long for
   * its whole line still gives way. jsdom lays nothing out, so only the stylesheet can say it.
   */
  it('puts the marks at the right end and never squeezes them, in the stylesheet', () => {
    const code = styleOf('ContactWindow.module.scss')
    const rule = (selector) => code.match(new RegExp(`\\n${selector}\\s*\\{([^}]*)\\}`))?.[1] ?? ''

    expect(rule('\\.contact-window-marks')).toMatch(/margin-left:\s*auto/)
    expect(rule('\\.contact-window-marks')).toMatch(/flex:\s*0 0 auto/)
    expect(rule('\\.contact-window-marks')).toMatch(/gap:\s*0\.5rem/)
    expect(rule('\\.contact-window-mark')).toMatch(/flex:\s*0 0 auto/)
    expect(rule('\\.contact-window-send')).toMatch(/align-items:\s*center/)
    expect(rule('\\.contact-window-send')).toMatch(/flex-wrap:\s*wrap/)
    expect(rule('\\.contact-window-name')).toMatch(/min-width:\s*0/)
    expect(rule('\\.contact-window-name')).toMatch(/text-overflow:\s*ellipsis/)
  })

  /**
   * "Sollte bei sehr langen Sprachen der Button zu breit werden, würde ich in diesem Fall auf
   * eine kleinere Schrift umschalten" (Bernd, 26.09.2026) -- and, where at 320px that alone did
   * not do it (French, Dutch, Russian, Greek), set closer (Bernd, the same morning, "B"): a
   * smaller font, less room inside the button, the marks and the row's gap closer. Each in a rule
   * of its own; the map's rules stay as they are (held above), and each tight value is held
   * against the one it replaces -- the button's own measure in the window's own rule since it
   * was set smaller than the map's (29.09.2026). Above and below it keeps that measure.
   */
  it('sets the tight row closer than its own measure, in the stylesheet', () => {
    const code = styleOf('ContactWindow.module.scss')
    const body = (selector) => code.match(new RegExp(`\\n${selector}\\s*\\{([^}]*)\\}`))?.[1] ?? ''
    const px = (selector, property) =>
      Number(body(selector).match(new RegExp(`(?:^|;|\\s)${property}:\\s*([\\d.]+)(px|rem)?`))?.[1])
    const paddingX = (selector) =>
      Number(body(selector).match(/(?:^|;|\s)padding:\s*[\d.]+px\s+([\d.]+)px/)?.[1])
    const paddingY = (selector) =>
      Number(body(selector).match(/(?:^|;|\s)padding:\s*([\d.]+)px\s+[\d.]+px/)?.[1])
    const own = '\\.contact-window-send \\.send-btn'
    const tight = '\\.contact-window-send\\.is-tight \\.send-btn'

    expect(px(own, 'font-size'), 'the button lost its own size').toBe(14)
    expect(px(tight, 'font-size')).toBeLessThan(14)
    expect(paddingX(own)).toBe(14)
    expect(paddingX(tight)).toBeLessThan(14)
    expect(paddingY(own)).toBe(7)
    expect(paddingY(tight)).toBe(7)
    expect(px('\\.send-btn', 'gap')).toBe(8)
    expect(px(tight, 'gap')).toBeLessThan(8)
    expect(px('\\.contact-window-send', 'gap')).toBe(10)
    expect(px('\\.contact-window-send\\.is-tight', 'gap')).toBeLessThan(10)
    // 0.5rem between the marks, 8px at the root size; closer when tight.
    expect(body('\\.contact-window-marks')).toMatch(/gap:\s*0\.5rem/)
    expect(px('\\.contact-window-send\\.is-tight \\.contact-window-marks', 'gap')).toBeLessThan(8)
    // The third step (09.10.2026): no coin, and the marks closer than in the second. It is worn
    // together with `is-tight`, so its rule for the marks has to stand AFTER that one's -- two
    // rules of the same weight, and the later one counts.
    const tightMarks = '\\.contact-window-send\\.is-tight \\.contact-window-marks'
    const tighterMarks = '\\.contact-window-send\\.is-tighter \\.contact-window-marks'
    expect(body('\\.contact-window-send\\.is-tighter \\.send-coin')).toMatch(/display:\s*none/)
    expect(px(tighterMarks, 'gap')).toBeLessThan(px(tightMarks, 'gap'))
    expect(code.search(new RegExp(`\\n${tighterMarks}\\s*\\{`))).toBeGreaterThan(
      code.search(new RegExp(`\\n${tightMarks}\\s*\\{`)),
    )
  })

  /**
   * ⛔ The sheet (below `sm`, where BModal makes the window fullscreen): the window's inside
   * one column over the whole height; the thread as high as its content and no higher than what
   * is left, scrolling inside. Without these rules the sheet would scroll as a whole -- and
   * every spec would stay green. ⛔ Not `flex: 1`: a thread that takes what is left puts one
   * message at the bottom under a gap the height of the screen (Bernd, 24.09.2026).
   */
  it('makes the window one column over the whole screen on a phone, in the stylesheet', () => {
    const code = styleOf('ContactWindow.module.scss')
    const sheet = code.match(/@media \(width <= 575\.98px\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? ''

    expect(sheet, 'the sheet lost its rules').not.toBe('')
    expect(sheet).toMatch(
      /\.contact-window-inner\s*\{[^}]*flex-direction:\s*column[^}]*height:\s*100%/,
    )
    expect(sheet).toMatch(/\.contact-window-thread\s*\{[^}]*flex:\s*0 1 auto/)
    // Only the thread gives way: the blocks above it keep their height.
    expect(sheet).toMatch(
      /\.contact-window-top,\s*\.contact-window-head,\s*\.contact-window-meta,\s*\.contact-window-send\s*\{[^}]*flex-shrink:\s*0/,
    )
    expect(sheet).toMatch(/\.chat-thread-scroll\)\s*\{[^}]*max-height:\s*none/)
  })

  /**
   * The conversation stands where the placeholder "conversation history -- comes with the
   * chat" stood (E-023), made for the person the window shows: their pair, and their name
   * for what a screen reader hears.
   */
  it('shows the thread with this person, where the placeholder stood', () => {
    mountWindow()
    const thread = wrapper.find('[data-test="chat-thread"]')

    expect(thread.attributes('data-who')).toBe('carla-id')
    expect(thread.attributes('data-community')).toBe('home-uuid')
    expect(thread.attributes('data-alias')).toBe('Carla-Sonne')
    expect(wrapper.find('[data-test="contact-window-later"]').exists()).toBe(false)
  })

  /**
   * ⛔ A new person is a new thread. The thread takes its pair once, when it is made; if the
   * window were ever handed somebody else while it stands open, keeping the old thread
   * would show one person's messages under another's name.
   */
  it('makes a new thread for another person', async () => {
    mountWindow()
    await wrapper.setProps({ contact: STRANGER })

    expect(threadsMade).toEqual(['carla-id', 'sarah-id'])
    expect(wrapper.find('[data-test="chat-thread"]').attributes('data-who')).toBe('sarah-id')
    expect(wrapper.find('[data-test="chat-thread"]').attributes('data-key')).toBe(
      'provence-uuid/sarah-id',
    )
  })

  // The same id in another community is another person, and a community filled in is not.
  it('makes a new thread for the same id in another community', async () => {
    mountWindow({ user: { ...CONTACT.user, communityUuid: null } })
    await wrapper.setProps({
      contact: { ...CONTACT, user: { ...CONTACT.user, communityUuid: 'provence-uuid' } },
    })

    expect(threadsMade).toEqual(['carla-id', 'carla-id'])
  })

  /**
   * ⛔ `homeCommunity` from the SERVER decides, not a comparison made in the wallet. The
   * wallet knows its own community by a name out of its own configuration, while the name
   * on a contact was written from the backend's -- two variables in two deployments. The
   * server compares community uuids instead.
   */
  it('shows the address of a member of this community', () => {
    expect(mountWindow().find('[data-test="contact-window-address"]').text()).toBe(
      'gradido.test/u/Carla-Sonne',
    )
  })

  it('shows no address for a member of another community', () => {
    expect(mountWindow(STRANGER).find('[data-test="contact-window-address"]').exists()).toBe(false)
  })

  // Opened before a contact is chosen, or after the list emptied: nothing to draw, and
  // nothing that reaches into a null.
  it('draws nothing at all without a contact', () => {
    expect(mountWindow(null).find('[data-test="contact-window-name"]').exists()).toBe(false)
  })

  /**
   * ⛔ The window could always be closed by clicking beside it, and that is exactly the
   * problem: it is a thing one has to know. A cross is the control everybody looks for.
   * (Bernd, 04.09.2026.)
   *
   * ⚠️ The accessible name is measured too, not just the presence of a button. A bare ×
   * reaches a screen reader as "times" or as nothing at all, and this window has no header
   * to name it from.
   */
  /**
   * ⛔ The cross is out of the flow, so the name beside it lays out straight through the
   * space it sits in and a long alias ran under it. The comment beside the rule claimed
   * this reservation for a week while no rule made it -- so it is measured in the
   * STYLESHEET, which is the only place jsdom lets it be seen at all.
   */
  it('puts the cross on a line of its own, above the name', () => {
    mountWindow()
    const top = wrapper.find('.contact-window-top')
    const head = wrapper.find('.contact-window-head')

    expect(top.find('[data-test="contact-window-close"]').exists()).toBe(true)
    expect(head.find('[data-test="contact-window-close"]').exists()).toBe(false)
    // The line of the cross comes first, the head after it.
    expect(
      top.element.compareDocumentPosition(head.element) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    // In the flow, so the head needs no room kept free at its right -- jsdom lays nothing out,
    // so the stylesheet says it.
    const code = styleOf('ContactWindow.module.scss')
    const rule = (selector) => code.match(new RegExp(`\\n${selector}\\s*\\{([^}]*)\\}`))?.[1] ?? ''
    expect(rule('\\.contact-window-close')).not.toMatch(/position:\s*absolute/)
    expect(rule('\\.contact-window-head')).not.toMatch(/padding-right/)
  })

  /**
   * ⛔ "Im Prinzip genauso wie im Matching, nur … in diesem dunkleren Goldton" (Bernd,
   * 24.09.2026). The map's profile window (MatchProfile) and this one each carry the rules,
   * so the spec holds them against each other -- and the gold against the compose bar's send
   * button, so the window's two gold buttons cannot drift apart either. Flat again since
   * 29.09.2026 ("wieder das etwas dunklere Gold ohne Verlauf … so wie auch unten der Kreis bei
   * dem Absende-Button"), after two days in the gradient of the house's golden buttons.
   *
   * Until 09.10.2026 the gold was the one difference from the map's teal. Then the other way
   * round (Bernd, Chat E-070): "Der Button „Gradido senden“ sollte das gleiche Gold bekommen wie
   * im Chat" -- the map's profile wears it too, and the rules are the same in both, colour and all.
   */
  it("sends with the map profile's button, in the gold of the compose bar's send button", () => {
    const rule = (file, name) =>
      styleOf(file)
        .match(new RegExp(`\\n\\.${name}\\s*\\{([^}]*)\\}`))?.[1]
        ?.replace(/\s+/g, ' ')
        .trim()
    const gold = styleOf('../Chat/ChatComposeBar.module.scss').match(
      /\n\.chat-compose-send\s*\{[^}]*\sbackground:\s*(#[0-9a-f]{6});/i,
    )?.[1]

    expect(gold, 'the send button lost its gold').toBeDefined()
    for (const name of ['send-btn', 'send-gradido', 'send-coin']) {
      const there = rule('../Matching/MatchProfile.module.scss', name)
      expect(there, `MatchProfile lost .${name}`).toBeDefined()
      expect(rule('ContactWindow.module.scss', name), `.${name}`).toBe(there)
    }
    // The gold is the compose bar's, in both windows; the map's teal is gone from the button.
    expect(rule('ContactWindow.module.scss', 'send-btn')).toContain(`border: 1.5px solid ${gold};`)
    expect(rule('ContactWindow.module.scss', 'send-gradido')).toContain(`background: ${gold};`)
    expect(rule('../Matching/MatchProfile.module.scss', 'send-gradido')).not.toContain('#178d81')
  })

  /**
   * "Dabei ist „Gradido senden“ ja nur eine von vielen Optionen, wenn auch eine der wichtigsten"
   * (Bernd, 29.09.2026, "A"): in this window the button is set smaller than the map's -- a
   * smaller font, less room above and below, a smaller coin -- in the window's own rules, which
   * outweigh the three shared ones. (Since 09.10.2026 the map's profile sets it to the same
   * smaller measure in rules of its own, E-070; MatchProfile.spec holds those against these.)
   */
  it("sets the button smaller than the map's, in the stylesheet", () => {
    const code = styleOf('ContactWindow.module.scss')
    const body = (selector) => code.match(new RegExp(`\\n${selector}\\s*\\{([^}]*)\\}`))?.[1] ?? ''
    const own = body('\\.contact-window-send \\.send-btn')
    const coin = body('\\.contact-window-send \\.send-coin')

    expect(own).toMatch(/(?:^|;|\s)font-size:\s*14px;/)
    expect(own).toMatch(/(?:^|;|\s)padding:\s*7px 14px;/)
    expect(coin).toMatch(/(?:^|;|\s)width:\s*18px;/)
    expect(coin).toMatch(/(?:^|;|\s)height:\s*18px;/)
    // The larger measure of the three shared rules, which these outweigh.
    expect(body('\\.send-btn')).toMatch(/(?:^|;|\s)font-size:\s*15px;/)
    expect(body('\\.send-btn')).toMatch(/(?:^|;|\s)padding:\s*10px 14px;/)
    expect(body('\\.send-coin')).toMatch(/(?:^|;|\s)width:\s*20px;/)
  })

  // "Schmal" (Bernd, 24.09.2026): the button keeps the width of its word, so something can
  // stand beside it later -- a rule of its own, outside the map's rules held above.
  // And where even set closer the word is wider than the whole row (below 240px, measured), it
  // takes a second line instead of the button hanging out of the window (coderabbit, #3987) --
  // in the window's own rule; the map's rule keeps `nowrap` (held against MatchProfile above).
  it('keeps the button as wide as its word, and lets the word break only past the row, in the stylesheet', () => {
    const code = styleOf('ContactWindow.module.scss')
    const rule = code.match(/\n\.contact-window-send \.send-btn\s*\{([^}]*)\}/)?.[1]
    const map = code.match(/\n\.send-btn\s*\{([^}]*)\}/)?.[1]

    expect(rule, 'the button lost its own width').toBeDefined()
    expect(rule).toMatch(/flex:\s*0 1 auto/)
    expect(rule).toMatch(/min-width:\s*0/)
    expect(rule).toMatch(/white-space:\s*normal/)
    expect(rule).toMatch(/overflow-wrap:\s*anywhere/)
    expect(map).toMatch(/white-space:\s*nowrap/)
  })

  /**
   * The smaller font where the word leaves the marks no room beside it -- and only there (Bernd,
   * 26.09.2026). Measured, not decided by the language. jsdom lays nothing out and has no
   * ResizeObserver: the test lays the row out itself, says when sizes changed, and runs the
   * frames when it says so.
   */
  describe('the send row', () => {
    const observers = new Set()
    class ResizeObserverStandIn {
      constructor(callback) {
        this.callback = callback
        this.watched = []
        observers.add(this)
      }

      observe(element) {
        this.watched.push(element)
      }

      disconnect() {
        observers.delete(this)
      }
    }
    const sizesChanged = () => {
      for (const observer of observers) observer.callback([])
    }

    let frames = []
    let frameIds = 0
    const nextFrame = async () => {
      const due = frames
      frames = []
      for (const frame of due) frame.run()
      await flushPromises()
    }

    beforeEach(() => {
      vi.stubGlobal('ResizeObserver', ResizeObserverStandIn)
      vi.stubGlobal('requestAnimationFrame', (run) => {
        frameIds += 1
        frames.push({ id: frameIds, run })
        return frameIds
      })
      vi.stubGlobal('cancelAnimationFrame', (id) => {
        frames = frames.filter((frame) => frame.id !== id)
      })
    })

    afterEach(() => {
      vi.unstubAllGlobals()
      observers.clear()
      frames = []
    })

    /**
     * The row as a browser lays it out, in the widths measured in the wallet at 320px (de, three
     * marks): the row 272; the button 175.9 in its own measure and 145.2 set closer; the marks
     * 93.6 and 85.6; 10 between them in the row's own gap -- jsdom applies no stylesheet, so the
     * row carries that one inline. `row: 0` is a row not laid out yet (the dialog still hidden).
     */
    const layOut = ({
      row,
      button = 175.9,
      tightButton = 145.2,
      marks = 93.6,
      tightMarks = 85.6,
    }) => {
      const rowElement = wrapper.find('.contact-window-send').element
      // ⚠️ `is-tighter` is worn together with `is-tight`: a reading taken while the row still
      // wears it would be one of a row without its coin -- narrower than what the decision is
      // about. The stand-in answers such a reading with a width that always fits, so a row that
      // is not lifted out of the step before it is measured shows as one that never tightens.
      const isTighter = () => rowElement.classList.contains('is-tighter')
      const isTight = () => rowElement.classList.contains('is-tight')
      rowElement.style.columnGap = '10px'
      Object.defineProperty(rowElement, 'clientWidth', {
        configurable: true,
        get: () => Math.round(row),
      })
      rowElement.getBoundingClientRect = () => ({ width: row })
      rowElement.querySelector('.send-btn').getBoundingClientRect = () => ({
        width: isTighter() ? 1 : isTight() ? tightButton : button,
      })
      rowElement.querySelector('.contact-window-marks').getBoundingClientRect = () => ({
        width: isTighter() ? 1 : isTight() ? tightMarks : marks,
      })
    }
    const tight = () => wrapper.find('.contact-window-send').classes('is-tight')
    const tighter = () => wrapper.find('.contact-window-send').classes('is-tighter')

    const openWithMarks = async () => {
      mountWindow()
      await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
    }

    it('keeps the row in its own measure where the marks fit beside the button', async () => {
      await openWithMarks()
      layOut({ row: 312 })
      sizesChanged()
      await nextFrame()

      expect(tight()).toBe(false)
    })

    it('sets the row closer where the word leaves the marks no room', async () => {
      await openWithMarks()
      layOut({ row: 272 })
      sizesChanged()
      await nextFrame()

      expect(tight()).toBe(true)
    })

    // 175.9 + 10 + 93.6 = 279.5 does not fit into 270; set closer (145.2 + 10 + 85.6 = 240.8) it
    // would. Read in the measure the row has just then, it would go back, not fit, go close
    // again -- a frame each, as long as the window is open.
    it('decides on the row in its own measure, so it does not flip back', async () => {
      await openWithMarks()
      layOut({ row: 270 })
      sizesChanged()
      await nextFrame()
      expect(tight()).toBe(true)

      sizesChanged()
      await nextFrame()
      expect(tight()).toBe(true)
    })

    it('goes back to its own measure where the window grows', async () => {
      await openWithMarks()
      layOut({ row: 272 })
      sizesChanged()
      await nextFrame()
      expect(tight()).toBe(true)

      layOut({ row: 390 })
      sizesChanged()
      await nextFrame()
      expect(tight()).toBe(false)
    })

    /**
     * The third step (Bernd, 09.10.2026, "ohne Münze"): with the pin there are four marks, and
     * at 320px the languages of the long words do not fit even set closer. Measured in the
     * wallet, four marks: the row 272; French 199.3 in its own measure and 174 set closer; the
     * marks 129.6 and 117.6. German: 166 and 143.2.
     */
    describe('with four marks', () => {
      const french = { button: 199.3, tightButton: 174, marks: 129.6, tightMarks: 117.6 }
      const german = { button: 166, tightButton: 143.2, marks: 129.6, tightMarks: 117.6 }

      // 174 + 10 + 117.6 = 301.6 does not fit into 272.
      it('gives up the coin where even set closer the marks do not fit', async () => {
        await openWithMarks()
        layOut({ row: 272, ...french })
        sizesChanged()
        await nextFrame()

        expect(tight()).toBe(true)
        expect(tighter()).toBe(true)
      })

      // 143.2 + 10 + 117.6 = 270.8 fits into 272: closer is enough, and the coin stays.
      it('keeps the coin where set closer is enough', async () => {
        await openWithMarks()
        layOut({ row: 272, ...german })
        sizesChanged()
        await nextFrame()

        expect(tight()).toBe(true)
        expect(tighter()).toBe(false)
      })

      it('wears neither step where the row fits in its own measure', async () => {
        await openWithMarks()
        layOut({ row: 342, ...french })
        sizesChanged()
        await nextFrame()

        expect(tight()).toBe(false)
        expect(tighter()).toBe(false)
      })

      // Read while the row wears the step it would go back, not fit, and take it again -- a
      // frame each, as long as the window is open.
      it('decides on readings the row is lifted out of both steps for, so it does not flip', async () => {
        await openWithMarks()
        layOut({ row: 272, ...french })
        sizesChanged()
        await nextFrame()
        expect(tighter()).toBe(true)

        sizesChanged()
        await nextFrame()
        expect(tight()).toBe(true)
        expect(tighter()).toBe(true)
      })

      it('takes the coin back where the window grows', async () => {
        await openWithMarks()
        layOut({ row: 272, ...french })
        sizesChanged()
        await nextFrame()
        expect(tighter()).toBe(true)

        // 360px wide: the row 312 -- set closer fits (301.6), its own measure does not.
        layOut({ row: 312, ...french })
        sizesChanged()
        await nextFrame()
        expect(tight()).toBe(true)
        expect(tighter()).toBe(false)

        layOut({ row: 342, ...french })
        sizesChanged()
        await nextFrame()
        expect(tight()).toBe(false)
        expect(tighter()).toBe(false)
      })

      // The row is put back as it was found: what the page draws from is the two refs, and a
      // class left on by the reading would be a state nobody set.
      it('leaves the row wearing what it wore before the reading', async () => {
        await openWithMarks()
        layOut({ row: 342, ...french })
        const rowElement = wrapper.find('.contact-window-send').element
        sizesChanged()
        await nextFrame()

        // Without the style module's own spelling of the row's class, which is always worn.
        expect([...rowElement.classList].filter((name) => !name.startsWith('_'))).toEqual([
          'contact-window-send',
        ])
      })
    })

    // A row of no width is one not laid out yet: every word would "not fit" into it.
    it('decides nothing before the window is laid out', async () => {
      await openWithMarks()
      layOut({ row: 0 })
      sizesChanged()
      await nextFrame()

      expect(tight()).toBe(false)
    })

    // ⚠️ The row's height changes with the font, and a size changed from inside the observer's
    // callback is one the browser reports as a loop: the decision waits for the next frame.
    it('decides in the next frame, not in the callback', async () => {
      await openWithMarks()
      layOut({ row: 272 })
      sizesChanged()
      await flushPromises()
      expect(tight()).toBe(false)

      await nextFrame()
      expect(tight()).toBe(true)
    })

    it('watches the row and both its parts, and lets go when the window closes', async () => {
      await openWithMarks()
      const row = wrapper.find('.contact-window-send').element
      const [observer] = observers

      expect(observers.size).toBe(1)
      expect(observer.watched).toEqual([row, ...row.children])

      await wrapper.setProps({ modelValue: false })
      await flushPromises()
      expect(observers.size).toBe(0)
    })

    /**
     * E-092: in the window's first form the row holds the button and the marks' box, empty. The
     * box that is watched from the start is the one the marks come into with the first message --
     * so they are measured beside the button, and the row set closer where they do not fit.
     */
    it('watches the empty box of the first form, which the marks then come into', async () => {
      mountWindow(
        { user: { ...CONTACT.user }, homeCommunity: true },
        { fromGroup: GROUP, firstContact: true },
      )
      await threadSays({ exists: false, mutedByMe: false, countsInMenu: true })
      const row = wrapper.find('.contact-window-send').element
      const box = row.querySelector('.contact-window-marks')
      const [observer] = observers
      expect(box.children).toHaveLength(0)
      expect(observer.watched).toEqual([row, ...row.children])
      expect(observer.watched).toContain(box)

      await threadSays({ exists: true, mutedByMe: false, countsInMenu: true })
      expect(wrapper.find('.contact-window-marks').element).toBe(box)
      expect(box.children.length).toBeGreaterThan(0)
      layOut({ row: 272 })
      sizesChanged()
      await nextFrame()
      expect(tight()).toBe(true)
    })
  })

  it('closes from a cross that says what it is', async () => {
    mountWindow()
    const cross = wrapper.find('[data-test="contact-window-close"]')

    expect(cross.exists()).toBe(true)
    expect(cross.attributes('aria-label')).toBe('form.close')

    await cross.trigger('click')
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
  })
})
