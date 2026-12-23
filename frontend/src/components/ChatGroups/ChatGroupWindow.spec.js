// AI-GENERATED — not an architecture reference
import { flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { ChatGroupWindow } from './ChatGroupWindow'
import {
  chatGroupMembersQuery,
  setChatGroupCountsInMenu,
  setChatGroupMuted,
} from '@/graphql/chatGroups.graphql'
import { userNoteQuery } from '@/graphql/userNotes.graphql'
import { SMALL_FACE_SIZE } from '@/constants'
import { CHAT_VIDEO_JOIN, CHAT_VIDEO_JOINED } from '@/utils/chatVideoApp'

vi.mock('@/i18n', () => ({
  default: { global: { t: (key, values) => (values ? `${key} ${JSON.stringify(values)}` : key) } },
}))
vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key, values) =>
      typeof values === 'number'
        ? `${key}:${values}`
        : values
          ? `${key} ${JSON.stringify(values)}`
          : key,
    d: (date, format) => `${format}(${date.toISOString()})`,
  }),
  // The bubble's sentence with a name in it (I18nText) takes this off the module, now that the
  // thread is imported and not found by name.
  I18nT: { name: 'I18nT', render: () => null },
}))

const storeState = vi.hoisted(() => ({ gradidoID: 'me-id', communityUuid: 'home-uuid' }))
vi.mock('@/store/useWalletStore', () => ({ useWalletStore: () => storeState }))

/** Where the window leads: the send form with a member chosen under a call (W2). */
const routerPush = vi.hoisted(() => vi.fn())
vi.mock('vue-router', () => ({ useRouter: () => ({ push: routerPush }) }))
// The way back the window hands to the send form (E-043; useSendReturn has a spec of its own).
const sendReturn = vi.hoisted(() => ({
  put: vi.fn((handover) => ({ ...handover })),
  drop: vi.fn(),
}))
vi.mock('@/composables/useSendReturn', () => ({
  useSendReturn: () => sendReturn,
  clearSendReturn: vi.fn(),
}))

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@/composables/useToast', () => ({
  useAppToast: () => ({ toastSuccess, toastError }),
}))

/** What the server answers to the bell: a test sets it; called with the document and variables. */
const saved = vi.hoisted(() => vi.fn())
/** The members' question (chatGroupMembersQuery): a test sets the answer. */
const asked = vi.hoisted(() => vi.fn())
/**
 * The video call's questions (ChatVideoCall, E-053) as the window calls them, and what the thread
 * answers to an invitation (`deliver`): the questions' own spec is about how they ask.
 */
const video = vi.hoisted(() => ({
  ask: vi.fn(),
  askJoin: vi.fn(),
  letGo: vi.fn(),
  duplicate: vi.fn(),
  delivers: vi.fn(),
  // E-060: an invitation of one's own handed to the question to be changed (`edit`), and what the
  // thread answers to the change (`edits`).
  edit: vi.fn(),
  edits: vi.fn(),
  // E-043 C: which invitation the thread finds for a clicked video link (`invitationInRoom`).
  rooms: vi.fn(),
}))
/**
 * The question for the member's own note on the group (useChatWindowNote), apart from the members'
 * question; unanswered, there is none. And what the server answers when it is saved.
 */
const noteAsked = vi.hoisted(() => vi.fn(async () => ({ data: { userNote: null } })))
const noteSaved = vi.hoisted(() => vi.fn(async () => ({ data: { setUserNote: true } })))
vi.mock('@vue/apollo-composable', () => ({
  useMutation: (document) => ({ mutate: (variables) => saved(document, variables) }),
  useApolloClient: () => ({
    client: {
      query: (options) => (options.query === userNoteQuery ? noteAsked(options) : asked(options)),
      mutate: (options) => noteSaved(options),
    },
  }),
}))

const pollChatNow = vi.hoisted(() => vi.fn())
vi.mock('@/composables/useChatUpdates', async (importOriginal) => ({
  ...(await importOriginal()),
  pollChatNow,
}))

const facesAsked = vi.hoisted(() => vi.fn())
vi.mock('@/composables/useMemberAvatars', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMemberAvatars: (...args) => facesAsked(...args),
}))

const GROUP = {
  groupUuid: 'cafe-uuid',
  conversationId: 41,
  title: 'Gradido-Café Berlin',
  communityName: 'KI Playground',
  createdBy: { communityUuid: 'home-uuid', gradidoID: 'anna-id', alias: 'Anna-Sonne' },
  createdAt: '2026-09-27T10:00:00.000Z',
  role: 'OWNER',
  joinedAt: '2026-09-27T10:00:00.000Z',
  mutedByMe: false,
  countsInMenu: true,
  memberCount: 5,
  unreadMessages: 0,
  lastMessageAt: null,
}

const member = (gradidoID, alias, role) => ({
  user: {
    communityUuid: 'home-uuid',
    communityName: 'KI Playground',
    gradidoID,
    alias,
    avatarColorIndex: 1,
    avatarUpdatedAt: null,
  },
  role,
  joinedAt: '2026-09-27T10:00:00.000Z',
})
const MEMBERS = [
  member('anna-id', 'Anna-Sonne', 'OWNER'),
  member('me-id', 'Bernd', 'MODERATOR'),
  member('carla-id', 'Carla-Sonne', 'MEMBER'),
  member('emma-id', 'Oma-Emma', 'MEMBER'),
  member('kons-id', 'Konstantin', 'MEMBER'),
]

/** The thread's steps between hits, as the window's arrows ask for them (E-057). */
const searchSteps = []

describe('ChatGroupWindow', () => {
  let wrapper

  /**
   * The member's own note on the group (Bernd, 27.10.2026), as in the contact window: the button
   * comes with the answer, at the row's left end; a tap lays the note over the conversation.
   */
  describe('the note', () => {
    const noteButton = () => wrapper.find('[data-test="chat-group-window-note"]')

    it('asks for the note on the group by its uuid, and comes at the left end of the row', async () => {
      mountWindow()
      await flushPromises()
      expect(noteAsked).toHaveBeenCalledWith(
        expect.objectContaining({ variables: { about: { groupUuid: 'cafe-uuid' } } }),
      )
      const row = wrapper.find('.chat-group-window-top').element.children
      expect(row[0].getAttribute('data-test')).toBe('chat-group-window-note')
      expect(row[1].getAttribute('data-test')).toBe('chat-group-window-search')
    })

    it('lays the note over the conversation, and the search closes it', async () => {
      noteAsked.mockResolvedValueOnce({ data: { userNote: 'Jeden ersten Samstag' } })
      mountWindow()
      await flushPromises()
      expect(noteButton().find('mdi-note-text-stub').exists()).toBe(true)
      await noteButton().trigger('click')
      expect(wrapper.find('[data-test="thread"] [data-test="chat-note"]').exists()).toBe(true)
      expect(wrapper.find('[data-test="chat-note-field"]').element.value).toBe(
        'Jeden ersten Samstag',
      )
      await wrapper.find('[data-test="chat-group-window-search"]').trigger('click')
      expect(wrapper.find('[data-test="chat-note"]').exists()).toBe(false)
    })
  })

  const mountWindow = (group = {}) => {
    wrapper = mount(ChatGroupWindow, {
      props: { modelValue: true, group: { ...GROUP, ...group } },
      global: {
        mocks: { $t: (key) => key },
        stubs: {
          BModal: {
            name: 'BModal',
            props: {
              modelValue: Boolean,
              fullscreen: [String, Boolean],
              lazy: Boolean,
              noHeader: Boolean,
              noFooter: Boolean,
            },
            template: '<div data-test="modal"><slot /></div>',
          },
          BiX: true,
          MdiBellOutline: { template: '<i data-test="bell-on" />' },
          MdiBellOffOutline: { template: '<i data-test="bell-off" />' },
          // The thread has its own specs (ChatThread.group.spec.js); here: which group it gets.
          ChatThread: {
            name: 'ChatThread',
            props: { group: Object, search: String, groupMembers: Array },
            emits: [
              'openMember',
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
            methods: {
              deliver(message) {
                return video.delivers(message, this.group.groupUuid)
              },
              edit(changed) {
                return video.edits(changed, this.group.groupUuid)
              },
              invitationInRoom(roomUrl, messageUuid) {
                return video.rooms(roomUrl, messageUuid, this.group.groupUuid)
              },
              searchStep(direction) {
                searchSteps.push(direction)
              },
            },
            // The window lays the member's note over the thread through the slot `cover`.
            template:
              '<div data-test="thread" :data-group="group?.groupUuid" :data-search="search"><slot name="cover" /></div>',
          },
          MdiMagnify: true,
          MdiNoteText: true,
          MdiNoteTextOutline: true,
          MdiChevronUp: true,
          MdiChevronDown: true,
          // The switch for the window's size (ChatWindowSizeToggle); its own spec is about it.
          MdiArrowExpand: true,
          MdiArrowCollapse: true,
          // The dialog reads the server and has a spec of its own; here: what it was opened with.
          ChatForwardDialog: {
            name: 'ChatForwardDialog',
            props: { modelValue: Boolean, message: Object, writer: String },
            emits: ['update:modelValue'],
            template:
              '<div data-test="chat-forward" :data-open="String(modelValue)" :data-message="message?.messageUuid ?? \'\'" :data-writer="writer" />',
          },
          ChatVideoCall: {
            name: 'ChatVideoCall',
            // Typed, as the real ones: an untyped `group` written bare would come as "".
            props: {
              name: String,
              group: Boolean,
              first: Boolean,
              canMail: Boolean,
              deliver: Function,
              change: Function,
            },
            methods: {
              ask() {
                video.ask()
              },
              edit(invitation) {
                video.edit(invitation)
              },
              askJoin(roomUrl, messageUuid) {
                video.askJoin(roomUrl, messageUuid)
              },
              letGo() {
                video.letGo()
              },
              duplicate(invitation) {
                video.duplicate(invitation)
              },
            },
            template: '<div data-test="video-call" />',
          },
          // The members' dialog has its own spec; here: what it is handed, and what it says back.
          ChatGroupMembers: {
            name: 'ChatGroupMembers',
            props: ['modelValue', 'group', 'members', 'loaded', 'contacts'],
            emits: ['update:modelValue', 'changed', 'left', 'openMember'],
            template:
              '<div data-test="members-dialog" :data-open="String(modelValue)" :data-count="members.length" />',
          },
        },
      },
    })
    return wrapper
  }

  const find = (test) => wrapper.find(`[data-test="${test}"]`)

  /**
   * E-057 (Bernd, 30.09.2026): the magnifier by the cross opens the search bar; what is typed goes
   * to the group's thread, what it found comes back into the bar, and the arrows step in it.
   */
  // E-058: "Duplizieren" under an invitation in the group's thread -- the group's question again.
  it('asks the question for a duplicated invitation', async () => {
    mountWindow()
    const invitation = {
      room: 'https://meet.example.org/r',
      topic: 'Stammtisch',
      start: null,
      end: null,
    }
    await wrapper.findComponent({ name: 'ChatThread' }).vm.$emit('duplicateVideo', invitation)
    expect(video.duplicate).toHaveBeenCalledWith(invitation)
  })

  // E-059, and Bernd on 01.10.2026: the window asks where to forward itself, as the contact
  // window does -- wherever it is opened, nobody around it has to listen.
  describe('forwarding a message of its thread', () => {
    const dialog = () => wrapper.find('[data-test="chat-forward"]')
    const forward = (message) =>
      wrapper.findComponent({ name: 'ChatThread' }).vm.$emit('forwardMessage', message)

    it('asks where to in a dialog over itself, naming the writer as the thread does', async () => {
      mountWindow()
      expect(dialog().attributes('data-open')).toBe('false')

      await forward({
        id: 3,
        messageUuid: 'uuid-3',
        body: 'Flohmarkt',
        sender: { communityUuid: 'home-uuid', gradidoID: 'carla-id' },
        senderUser: { communityUuid: 'home-uuid', gradidoID: 'carla-id', alias: 'Carla-Sonne' },
      })

      expect(dialog().attributes()).toMatchObject({
        'data-open': 'true',
        'data-message': 'uuid-3',
        'data-writer': 'Carla-Sonne',
      })
      expect(wrapper.emitted('forwardMessage')).toBeUndefined()
    })

    it('names nobody where the message says nothing of its writer', async () => {
      mountWindow()
      await forward({ id: 4, messageUuid: 'uuid-4', body: 'Hallo', sender: null, senderUser: null })
      expect(dialog().attributes()).toMatchObject({ 'data-open': 'true', 'data-writer': '' })
    })

    it('closes the dialog when it says so', async () => {
      mountWindow()
      await forward({ id: 3, messageUuid: 'uuid-3', body: 'Flohmarkt', senderUser: null })
      await wrapper
        .findComponent({ name: 'ChatForwardDialog' })
        .vm.$emit('update:modelValue', false)
      expect(dialog().attributes('data-open')).toBe('false')
    })
  })

  describe('the search', () => {
    const magnifier = () => find('chat-group-window-search')
    const field = () => find('chat-search-field')

    it('opens with the magnifier and hands what is typed to the thread', async () => {
      mountWindow()
      expect(magnifier().attributes('aria-label')).toBe('chatSearch.open')
      expect(magnifier().attributes('aria-pressed')).toBe('false')
      expect(find('chat-search').exists()).toBe(false)

      await magnifier().trigger('click')
      expect(magnifier().attributes('aria-pressed')).toBe('true')
      await field().setValue('Kuchen')
      expect(find('thread').attributes('data-search')).toBe('Kuchen')
    })

    it('shows what the thread found, and steps through it with the arrows', async () => {
      mountWindow()
      await magnifier().trigger('click')
      await field().setValue('Kuchen')
      const found = { searching: true, count: 4, current: 4, busy: false, capped: false }
      await wrapper.findComponent({ name: 'ChatThread' }).vm.$emit('search', found)
      expect(find('chat-search-count').text()).toBe('chatSearch.count {"current":4,"count":4}')
      await find('chat-search-older').trigger('click')
      expect(searchSteps).toEqual([-1])
    })

    it('closes with the magnifier again, and the thread searches nothing', async () => {
      mountWindow()
      await magnifier().trigger('click')
      await field().setValue('Kuchen')
      await magnifier().trigger('click')
      expect(find('chat-search').exists()).toBe(false)
      expect(find('thread').attributes('data-search')).toBe('')
    })

    it('begins anew for another group', async () => {
      mountWindow()
      await magnifier().trigger('click')
      await field().setValue('Kuchen')
      await wrapper.setProps({ group: { ...GROUP, groupUuid: 'garden-uuid', title: 'Garten' } })
      expect(find('chat-search').exists()).toBe(false)
      expect(find('thread').attributes('data-search')).toBe('')
    })
  })
  const bell = () => find('chat-group-window-bell')

  beforeEach(() => {
    asked.mockImplementation(async () => ({ data: { chatGroupMembers: MEMBERS } }))
  })

  afterEach(() => {
    wrapper?.unmount()
    Object.values(video).forEach((spy) => spy.mockReset())
    asked.mockReset()
    facesAsked.mockClear()
    saved.mockReset()
    toastSuccess.mockClear()
    toastError.mockClear()
    // What a test left of the window's size (useChatWindowSize) is the next window's otherwise.
    localStorage.removeItem('chat-window-large:me-id')
  })

  /**
   * E-077 (Bernd, 12.10.2026): the switch beside the magnifier makes the window large and small
   * again, as in the contact window -- one switch for every chat window of the page.
   */
  describe('its size', () => {
    const size = () => find('chat-window-size')
    const dialogClass = () => wrapper.findComponent({ name: 'BModal' }).attributes('dialog-class')
    const inner = () => wrapper.find('.chat-group-window-inner')

    // Where it stands in the contact window, which has a reason for the order (its spec).
    it('has the switch at the top, between the magnifier and the cross', () => {
      mountWindow()
      const top = [...wrapper.find('.chat-group-window-top').element.children]
      expect(top.map((part) => part.getAttribute('data-test'))).toEqual([
        'chat-group-window-search',
        'chat-window-size',
        'chat-group-window-close',
      ])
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

    // Pressing it does not close the window, and asks the server nothing.
    it('leaves the window open, and asks nothing', async () => {
      mountWindow()
      await flushPromises()
      const askedBefore = asked.mock.calls.length
      await size().trigger('click')
      await flushPromises()
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(asked.mock.calls.length).toBe(askedBefore)
      expect(saved).not.toHaveBeenCalled()
    })
  })

  describe('the head', () => {
    it("shows the group's square, name and community", () => {
      mountWindow()
      expect(find('chat-group-window-name').text()).toBe('Gradido-Café Berlin')
      expect(find('chat-group-window-community').text()).toBe('KI Playground')
      const square = wrapper.find('.app-avatar')
      expect(square.classes()).toContain('app-avatar-rounded')
      expect(square.text()).toBe('GB')
      expect(square.attributes('style')).toContain('width: 64px')
    })

    it("says how many are in it and the member's own part", () => {
      mountWindow()
      expect(find('chat-group-window-count').text()).toBe(
        'chatGroup.memberCount:5 · chatGroup.youAreOwner',
      )
    })

    it('says since when, and who opened it', () => {
      mountWindow()
      expect(find('chat-group-window-meta').text()).toBe(
        'chatGroup.since {"date":"monthAndYear(2026-09-27T10:00:00.000Z)"} · chatGroup.openedBy {"name":"Anna-Sonne"}',
      )
    })

    // By the Gradido ID, without regard to case, as the server compares it.
    it('says the member opened it where they did', () => {
      mountWindow({ createdBy: { communityUuid: 'home-uuid', gradidoID: 'ME-ID', alias: 'Bernd' } })
      expect(find('chat-group-window-meta').text()).toBe(
        'chatGroup.since {"date":"monthAndYear(2026-09-27T10:00:00.000Z)"} · chatGroup.openedByYou',
      )
    })

    it('says nothing about the opener where the server knows none', () => {
      mountWindow({ createdBy: null })
      expect(find('chat-group-window-meta').text()).toBe(
        'chatGroup.since {"date":"monthAndYear(2026-09-27T10:00:00.000Z)"}',
      )
    })
  })

  describe('the members', () => {
    const dialog = () => wrapper.findComponent({ name: 'ChatGroupMembers' })

    it('asks for them when the window opens, past the cache, and for their faces', async () => {
      mountWindow()
      await flushPromises()
      expect(asked).toHaveBeenCalledWith({
        query: chatGroupMembersQuery,
        variables: { groupUuid: 'cafe-uuid' },
        fetchPolicy: 'network-only',
      })
      expect(facesAsked.mock.calls.at(-1)[1].map((user) => user.gradidoID)).toEqual(
        MEMBERS.map((entry) => entry.user.gradidoID),
      )
    })

    // Up to four faces in the button, the longest-standing first; the word is the button's name.
    it('shows up to four of them in the button', async () => {
      mountWindow()
      await flushPromises()
      const button = find('chat-group-window-members')
      expect(button.findAll('.app-avatar').map((face) => face.text())).toEqual([
        'AN',
        'BE',
        'CA',
        'OM',
      ])
      expect(button.text()).toContain('chatGroup.members')
      // The faces are the button's picture, small: none of them is a button of its own.
      expect(button.find('.app-avatar').attributes('style')).toContain(
        `width: ${SMALL_FACE_SIZE}px`,
      )
      expect(button.findAll('button')).toHaveLength(0)
    })

    it('opens the dialog with the group, its members and the contacts', async () => {
      wrapper = mount(ChatGroupWindow, {
        props: { modelValue: true, group: GROUP, contacts: [{ user: { gradidoID: 'x' } }] },
        global: {
          mocks: { $t: (key) => key },
          stubs: {
            BModal: { template: '<div><slot /></div>' },
            BiX: true,
            ChatThread: true,
            ChatGroupMembers: {
              name: 'ChatGroupMembers',
              props: ['modelValue', 'group', 'members', 'loaded', 'contacts'],
              template: '<div />',
            },
          },
        },
      })
      await flushPromises()
      expect(dialog().props('modelValue')).toBe(false)
      await find('chat-group-window-members').trigger('click')
      expect(dialog().props()).toMatchObject({
        modelValue: true,
        group: GROUP,
        loaded: true,
        contacts: [{ user: { gradidoID: 'x' } }],
      })
      expect(dialog().props('members')).toHaveLength(5)
    })

    it('asks for them again, and tells the page, when the dialog changed something', async () => {
      mountWindow()
      await flushPromises()
      asked.mockClear()
      await dialog().vm.$emit('changed')
      await flushPromises()
      expect(asked).toHaveBeenCalledTimes(1)
      expect(wrapper.emitted('changed')).toHaveLength(1)
    })

    it('closes, and tells the page, when the member left the group', async () => {
      mountWindow()
      await flushPromises()
      await dialog().vm.$emit('left')
      expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
      expect(wrapper.emitted('changed')).toHaveLength(1)
    })

    // Only the newest answer counts: a slow answer about the group before must not land.
    it('keeps the answer about the group on screen when two cross', async () => {
      const pending = []
      asked.mockImplementation(
        () =>
          new Promise((resolve) => {
            pending.push(resolve)
          }),
      )
      mountWindow()
      await wrapper.setProps({ group: { ...GROUP, groupUuid: 'garten-uuid' } })
      pending[1]({ data: { chatGroupMembers: MEMBERS.slice(0, 2) } })
      await flushPromises()
      pending[0]({ data: { chatGroupMembers: MEMBERS } })
      await flushPromises()
      expect(find('chat-group-window-members').findAll('.app-avatar')).toHaveLength(2)
    })

    // A list asked again for the same group (the page's reload) asks no members.
    it('does not ask again when the list only brings the same group anew', async () => {
      mountWindow()
      await flushPromises()
      asked.mockClear()
      await wrapper.setProps({ group: { ...GROUP, memberCount: 6 } })
      await flushPromises()
      expect(asked).not.toHaveBeenCalled()
    })
  })

  // E-053: a video call in the group, as with a person -- the camera beside the bell.
  describe('the video call', () => {
    const camera = () => find('chat-group-window-video')
    const call = () => wrapper.findComponent({ name: 'ChatVideoCall' })

    it('stands beside the bell, and asks the question', async () => {
      mountWindow()
      expect(camera().attributes('aria-label')).toBe(
        'chatGroup.videoCall {"name":"Gradido-Café Berlin"}',
      )
      const marks = wrapper
        .findAll('.chat-group-window-marks button')
        .map((b) => b.attributes('data-test'))
      expect(marks).toEqual(['chat-group-window-video', 'chat-group-window-bell'])
      await camera().trigger('click')
      expect(video.ask).toHaveBeenCalledTimes(1)
    })

    // Anybody may start one; by mail only the owner and the moderators (E-050 F5), and not alone.
    it.each([
      ['OWNER', 5, true],
      ['MODERATOR', 5, true],
      ['MEMBER', 5, false],
      ['OWNER', 1, false],
    ])('offers the mail to a %s among %i: %s', (role, memberCount, offered) => {
      mountWindow({ role, memberCount })
      expect(camera().exists()).toBe(true)
      expect(call().props()).toMatchObject({
        name: 'Gradido-Café Berlin',
        group: true,
        canMail: offered,
      })
      expect(call().props('first')).toBe(false)
    })

    it("sends the invitation through the group's thread", async () => {
      video.delivers.mockResolvedValue(true)
      mountWindow()
      const message = { body: 'Einladung', notify: 'EMAIL' }
      await expect(call().props('deliver')(message)).resolves.toBe(true)
      expect(video.delivers).toHaveBeenCalledWith(message, 'cafe-uuid')
    })

    /**
     * E-060: "Bearbeiten" at a video invitation of one's own in the group's thread -- the thread
     * hands the message and what it says to the window, the window to the question; and the
     * question changes the message through the group's thread.
     */
    it('hands an invitation to be changed to the question', async () => {
      mountWindow()
      const handed = {
        message: { messageUuid: 'uuid-7' },
        invitation: { room: 'https://meet.example.org/r', topic: 'Stammtisch', when: null },
      }

      await wrapper.findComponent({ name: 'ChatThread' }).vm.$emit('editVideo', handed)

      expect(video.edit).toHaveBeenCalledTimes(1)
      expect(video.edit).toHaveBeenCalledWith(handed)
    })

    it("changes the invitation through the group's thread, and hands back what it answered", async () => {
      mountWindow()
      const changed = { messageUuid: 'uuid-7', body: 'Einladung, neu' }

      video.edits.mockResolvedValue('')
      await expect(call().props('change')(changed)).resolves.toBe('')
      video.edits.mockResolvedValue('NOT_CONFIRMED')
      await expect(call().props('change')(changed)).resolves.toBe('NOT_CONFIRMED')

      expect(video.edits).toHaveBeenCalledWith(changed, 'cafe-uuid')
    })

    // A click on the link of an invitation in the group's thread (ChatMessageText).
    // With the message the link stands in, as the bubble hands it on (E-043 C): the question
    // keeps it for the note at "Anruf beitreten".
    it('asks before joining a call from a link in the thread', () => {
      mountWindow()
      wrapper.findComponent({ name: 'ChatThread' }).vm.join('https://meet.ffmuc.net/room', 'uuid-7')
      expect(video.askJoin).toHaveBeenCalledWith('https://meet.ffmuc.net/room', 'uuid-7')
    })

    // E-043 C: a link that took the member into the room -- on a phone the link itself, on a
    // computer "Anruf beitreten" (ChatVideoCall, which takes the same hand) -- is noted by the
    // invitation the group's thread finds for it, the room's address kept nowhere.
    describe('a link that took the member into the room', () => {
      const LINK = 'https://meet.ffmuc.net/room#config.subject=%22Videoanruf%22'
      const joined = () => JSON.parse(localStorage.getItem('chat-video-joined:me-id') ?? 'null')

      afterEach(() => {
        for (const key of Object.keys(localStorage)) {
          if (key.startsWith('chat-video-joined:')) localStorage.removeItem(key)
        }
      })

      it('is noted by the invitation the thread finds for it', () => {
        video.rooms.mockReturnValue('uuid-7')
        mountWindow()

        wrapper.findComponent({ name: 'ChatThread' }).vm.joined(LINK, 'uuid-7')

        expect(video.rooms).toHaveBeenCalledWith(LINK, 'uuid-7', 'cafe-uuid')
        expect(joined()).toEqual({ 'uuid-7': expect.any(Number) })
        expect(localStorage.getItem('chat-video-joined:me-id')).not.toContain('meet.ffmuc')
      })

      it('notes nothing where the thread finds no invitation for it', () => {
        video.rooms.mockReturnValue(null)
        mountWindow()

        wrapper.findComponent({ name: 'ChatThread' }).vm.joined(LINK, 'uuid-7')

        expect(joined()).toBeNull()
      })
    })

    it('lets a question go when the window comes to another group', async () => {
      mountWindow()
      await wrapper.setProps({ group: { ...GROUP, title: 'Neuer Name' } })
      expect(video.letGo).not.toHaveBeenCalled()
      await wrapper.setProps({ group: { ...GROUP, groupUuid: 'garden-uuid' } })
      expect(video.letGo).toHaveBeenCalledTimes(1)
    })
  })

  it('hands the thread its group', () => {
    mountWindow()
    expect(find('thread').attributes('data-group')).toBe('cafe-uuid')
  })

  /**
   * W2 in a group (Bernd, 28.10.2026): under a video call of the member's own, "Jemandem danken"
   * shows the members -- the window hands its members to the thread, and takes a member chosen
   * to the send form with them, the way the contact window's "Gradido senden" goes.
   */
  describe('the thanks after a video call', () => {
    const thread = () => wrapper.findComponent({ name: 'ChatThread' })

    beforeEach(() => {
      routerPush.mockReset()
      sendReturn.put.mockClear()
      sendReturn.drop.mockClear()
    })

    it('hands the thread the members it holds', async () => {
      mountWindow()
      expect(thread().props('groupMembers')).toEqual([])

      await flushPromises()

      expect(thread().props('groupMembers')).toEqual(MEMBERS)
    })

    it('takes a member chosen to the send form with them named, and closes', async () => {
      mountWindow()
      await flushPromises()

      await thread().vm.$emit('thank', MEMBERS[2].user)

      expect(routerPush).toHaveBeenCalledWith({
        path: '/send/home-uuid/carla-id',
        query: { art: 'send' },
      })
      expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    })

    // Nobody the send form could name: nothing happens, and the window stays.
    it('goes nowhere for a member without a community', async () => {
      mountWindow()
      await flushPromises()

      await thread().vm.$emit('thank', { ...MEMBERS[2].user, communityUuid: null })

      expect(routerPush).not.toHaveBeenCalled()
      expect(sendReturn.put).not.toHaveBeenCalled()
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    })

    /**
     * E-043: the form's "Zurück" leads back into this group, and from there the next member can be
     * thanked. The window hands its place over before it opens the form -- the address the group's
     * mails have -- and takes it back where the form is not reached.
     */
    it('hands the send form its way back into this group, before it opens it', async () => {
      mountWindow()
      await flushPromises()

      await thread().vm.$emit('thank', MEMBERS[2].user)
      await flushPromises()

      expect(sendReturn.put).toHaveBeenCalledTimes(1)
      expect(sendReturn.put).toHaveBeenCalledWith({
        to: '/send/home-uuid/carla-id',
        back: { path: '/contacts', query: { group: 'cafe-uuid' } },
      })
      expect(sendReturn.put.mock.invocationCallOrder[0]).toBeLessThan(
        routerPush.mock.invocationCallOrder[0],
      )
      expect(sendReturn.drop).not.toHaveBeenCalled()
    })

    it('takes the way back again where the form is not reached', async () => {
      routerPush.mockResolvedValueOnce({ type: 16 })
      mountWindow()
      await flushPromises()

      await thread().vm.$emit('thank', MEMBERS[2].user)
      await flushPromises()

      expect(sendReturn.drop).toHaveBeenCalledTimes(1)
      expect(sendReturn.drop).toHaveBeenCalledWith(sendReturn.put.mock.results[0].value)
    })
  })

  // E-053: a name tapped over a message or in the list of members -- the page knows who is a
  // contact and leads there; the window only hands the member on, and stays as it is.
  it('hands a member named in the thread or in the list on to the page', async () => {
    mountWindow()
    await flushPromises()
    const anna = { communityUuid: 'home-uuid', gradidoID: 'anna-id', alias: 'Anna-Sonne' }
    const carla = { communityUuid: 'home-uuid', gradidoID: 'carla-id', alias: 'Carla-Sonne' }
    const members = () => wrapper.findComponent({ name: 'ChatGroupMembers' })
    await wrapper.findComponent({ name: 'ChatThread' }).vm.$emit('openMember', anna)
    await find('chat-group-window-members').trigger('click')
    await members().vm.$emit('openMember', carla)
    // Over her message Anna carries no community name; the group names its own (E-055).
    expect(wrapper.emitted('openMember')).toEqual([
      [{ ...anna, communityName: 'KI Playground' }],
      [carla],
    ])
    expect(members().props('modelValue')).toBe(true)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  // Only the group's own community is the group's to name; a writer of another goes as they are,
  // and a name the writer carries stays theirs.
  it("names a writer's community only where it is the group's own", async () => {
    mountWindow()
    await flushPromises()
    const thread = () => wrapper.findComponent({ name: 'ChatThread' })
    const far = { communityUuid: 'far-uuid', gradidoID: 'far-id', alias: 'Fern' }
    const loud = {
      communityUuid: 'HOME-UUID',
      gradidoID: 'x-id',
      alias: 'X',
      communityName: 'Eigen',
    }
    const upper = { communityUuid: 'HOME-UUID', gradidoID: 'y-id', alias: 'Y' }
    await thread().vm.$emit('openMember', far)
    await thread().vm.$emit('openMember', loud)
    await thread().vm.$emit('openMember', upper)
    expect(wrapper.emitted('openMember')).toEqual([
      [far],
      [loud],
      [{ ...upper, communityName: 'KI Playground' }],
    ])
  })

  it('is a sheet on a phone, with no header and no footer, named after the group', () => {
    mountWindow()
    const modal = wrapper.findComponent({ name: 'BModal' })
    expect(modal.props()).toMatchObject({ fullscreen: 'sm', noHeader: true, noFooter: true })
    expect(modal.attributes('aria-label')).toBe('Gradido-Café Berlin')
  })

  it('closes with its cross', async () => {
    mountWindow()
    await find('chat-group-window-close').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  /** The choice behind the bell (Bernd, 23.12.2026): two boxes, each held at once. */
  describe('the bell', () => {
    const counts = () => find('chat-bell-counts')
    const byEmail = () => find('chat-bell-email')
    const openBell = async (group) => {
      mountWindow(group)
      await bell().trigger('click')
      await flushPromises()
    }
    const heldAnswers = () => {
      const answers = []
      saved.mockImplementation(() => new Promise((resolve) => answers.push(resolve)))
      return answers
    }

    it('opens the choice with the group as the list delivered it, and closes it', async () => {
      await openBell({ countsInMenu: false, mutedByMe: false })
      expect(find('chat-bell-choice').text()).toContain(
        'chatBell.heading {"name":"Gradido-Café Berlin"}',
      )
      expect(counts().element.checked).toBe(false)
      expect(byEmail().element.checked).toBe(true)
      expect(bell().attributes('aria-expanded')).toBe('true')
      expect(saved).not.toHaveBeenCalled()

      await bell().trigger('click')
      expect(find('chat-bell-choice').exists()).toBe(false)
      expect(bell().attributes('aria-expanded')).toBe('false')
    })

    it('is crossed while the group does not count, and not for the mails', async () => {
      await openBell({ mutedByMe: true })
      expect(byEmail().element.checked).toBe(false)
      expect(bell().find('[data-test="bell-on"]').exists()).toBe(true)
      await wrapper.setProps({ group: { ...GROUP, countsInMenu: false } })
      expect(bell().find('[data-test="bell-off"]').exists()).toBe(true)
      expect(bell().attributes('aria-label')).toContain('chatBell.uncounted')
    })

    it('takes the group out of the menu, asks for the new number, and tells the page', async () => {
      saved.mockResolvedValue({ data: { setChatGroupCountsInMenu: true } })
      await openBell()
      await counts().setValue(false)
      await flushPromises()
      expect(saved.mock.calls).toEqual([
        [setChatGroupCountsInMenu, { groupUuid: 'cafe-uuid', countsInMenu: false }],
      ])
      expect(bell().find('[data-test="bell-off"]').exists()).toBe(true)
      expect(byEmail().element.checked).toBe(true)
      expect(pollChatNow).toHaveBeenCalledTimes(1)
      expect(wrapper.emitted('changed')).toHaveLength(1)
    })

    it('mutes the announcements with the box off, and lifts it with the box on', async () => {
      saved.mockResolvedValue({ data: { setChatGroupMuted: true } })
      await openBell()
      await byEmail().setValue(false)
      await byEmail().setValue(true)
      await flushPromises()
      expect(saved.mock.calls).toEqual([
        [setChatGroupMuted, { groupUuid: 'cafe-uuid', muted: true }],
        [setChatGroupMuted, { groupUuid: 'cafe-uuid', muted: false }],
      ])
      expect(counts().element.checked).toBe(true)
    })

    it('goes back and says why where the server refuses', async () => {
      saved.mockRejectedValue(new Error('no connection'))
      await openBell()
      await counts().setValue(false)
      await flushPromises()
      expect(counts().element.checked).toBe(true)
      expect(toastError).toHaveBeenCalledWith('no connection')
    })

    it('goes back where the server changed nothing', async () => {
      saved.mockResolvedValue({ data: { setChatGroupMuted: false } })
      await openBell()
      await byEmail().setValue(false)
      await flushPromises()
      expect(byEmail().element.checked).toBe(true)
      expect(toastError).not.toHaveBeenCalled()
    })

    it('sends one after the other, in the order they were pressed', async () => {
      const answers = heldAnswers()
      await openBell()
      await counts().setValue(false)
      await byEmail().setValue(false)
      await flushPromises()
      expect(saved).toHaveBeenCalledTimes(1)
      answers[0]({ data: { setChatGroupCountsInMenu: true } })
      await flushPromises()
      expect(saved).toHaveBeenCalledTimes(2)
      expect(wrapper.emitted('changed')).toBeUndefined()
      answers[1]({ data: { setChatGroupMuted: true } })
      await flushPromises()
      expect(wrapper.emitted('changed')).toHaveLength(1)
    })

    // The list asked again while a change of the member's own is on its way must not put it back.
    it('keeps its own choice while a newer list comes in', async () => {
      const answers = heldAnswers()
      await openBell({ countsInMenu: false })
      await counts().setValue(true)
      await flushPromises()
      await wrapper.setProps({ group: { ...GROUP, countsInMenu: false, mutedByMe: true } })
      expect(counts().element.checked).toBe(true)
      answers[0]({ data: { setChatGroupCountsInMenu: true } })
      await flushPromises()
      // And a list that comes after it counts again.
      await wrapper.setProps({ group: { ...GROUP, countsInMenu: true, mutedByMe: true } })
      await wrapper.setProps({ group: { ...GROUP, countsInMenu: false, mutedByMe: true } })
      expect(counts().element.checked).toBe(false)
    })

    it("shows another group's own choices, also where the last one's answer is still out", async () => {
      const answers = heldAnswers()
      await openBell()
      await counts().setValue(false)
      await flushPromises()
      await wrapper.setProps({ group: { ...GROUP, groupUuid: 'other-uuid', countsInMenu: true } })
      answers[0]({ data: { setChatGroupCountsInMenu: true } })
      await flushPromises()
      expect(bell().find('[data-test="bell-on"]').exists()).toBe(true)
      expect(wrapper.emitted('changed')).toHaveLength(1)
    })

    // ⛔ The window closes on an Esc from anywhere inside it: this one must not get there.
    // ⛔ Else the press moves the focus to the dialog, and the choice is closed before the click:
    // always at the words beside a box, in Safari at the box itself.
    it('lets no press with the mouse move the focus, at the bell and all over the choice', async () => {
      await openBell()
      const moves = (element) =>
        element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
      const choice = find('chat-bell-choice').element
      const pressed = [bell().element, choice, ...choice.querySelectorAll('*')]
      expect(pressed.length).toBeGreaterThan(6)
      expect(pressed.filter(moves)).toEqual([])
      expect(moves(document.body)).toBe(true)
    })

    it('closes when the focus goes elsewhere', async () => {
      await openBell()
      document.body.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
      await flushPromises()
      expect(find('chat-bell-choice').exists()).toBe(false)
    })

    it('closes on Esc before the window hears it, and on a press elsewhere', async () => {
      await openBell()
      const heard = vi.fn()
      document.body.addEventListener('keydown', heard)
      const esc = () =>
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      esc()
      await flushPromises()
      expect(find('chat-bell-choice').exists()).toBe(false)
      expect(heard).not.toHaveBeenCalled()
      esc()
      expect(heard).toHaveBeenCalledTimes(1)
      document.body.removeEventListener('keydown', heard)

      await bell().trigger('click')
      expect(find('chat-bell-choice').exists()).toBe(true)
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      await flushPromises()
      expect(find('chat-bell-choice').exists()).toBe(false)
    })
  })

  /**
   * ⛔ The two windows look alike because their rules are the same, not because somebody kept them
   * so: the group window writes the contact window's rules under its own names, and this holds
   * each against its twin -- the declarations, whatever their order.
   */
  describe('the measure of the contact window', () => {
    /** The sheet (below `sm`), and the large window where the screen is high enough (E-077). */
    const SHEET = '(width <= 575.98px)'
    const LARGE = '(width >= 576px) and (height >= 704px)'

    /**
     * A window's rules, each under where it stands and its selector: a rule that holds at every
     * width under its selector alone, a rule inside a media query under the query's condition and
     * the selector.
     *
     * ⛔ By where they stand: a selector may stand in more than one place -- `-top`, `-head`, `-meta`
     * and the row have rules of their own and are named again on the sheet --, and one map for all
     * of them held only the last. Those four were held against the sheet's `flex-shrink: 0` and
     * never against their own rules. And the stylesheet is read from behind its opening tag: read
     * with it, the first rule's selector began with the tag's attributes and was held against
     * nothing.
     */
    const read = (file) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), file), 'utf8')
    const rulesOf = (file, block = 1) => {
      const text = read(file)
      // A style module is the block alone, and reaches a child's class with `:global(` where
      // the scoped block wrote `:deep(`.
      const code = (
        file.endsWith('.scss')
          ? text.replace(/:global\(/g, ':deep(')
          : text.split('<style')[block].replace(/^[^>]*>/, '')
      ).replace(/\/\*[\s\S]*?\*\//g, '')
      const rules = new Map()
      const take = (where, css) => {
        for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
          const declarations = body
            .split(';')
            .map((part) => part.trim().replace(/\s+/g, ' '))
            .filter(Boolean)
            .sort()
            .join('; ')
          for (const selector of selectors.split(',')) {
            rules.set(`${where} ${selector.trim()}`.trim(), declarations)
          }
        }
      }
      const MEDIA = /@media\s*([^{]+)\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/g
      for (const [, condition, inside] of code.matchAll(MEDIA)) take(condition.trim(), inside)
      take('', code.replace(MEDIA, ''))
      return rules
    }
    const group = rulesOf('ChatGroupWindow.module.scss')
    const contact = rulesOf('../Contacts/ContactWindow.module.scss')

    // The reader reads what it should: a rule of the first kind, one of each query, and the first
    // rule of the stylesheet under its own selector.
    it('reads the rules by where they stand', () => {
      expect(contact.get('.contact-window-top')).toContain('justify-content: flex-end')
      expect(contact.get(`${SHEET} .contact-window-top`)).toBe('flex-shrink: 0')
      expect(contact.get(`${LARGE} .is-large > .contact-window-top`)).toBe('flex-shrink: 0')
      expect([...contact.keys()].filter((key) => key.includes('lang='))).toEqual([])
    })

    const TWINS = [
      ['.chat-group-window-top', '.contact-window-top'],
      // The magnifier, and the bar it opens. The switch between the magnifier and the cross is
      // drawn as the contact window's magnifier is (ChatWindowSizeToggle's spec): held against
      // nothing, the group window's own could drift from the switch beside it.
      ['.chat-group-window-search-toggle', '.contact-window-search-toggle'],
      ['.chat-group-window-search-toggle:hover', '.contact-window-search-toggle:hover'],
      [
        '.chat-group-window-search-toggle:focus-visible',
        '.contact-window-search-toggle:focus-visible',
      ],
      ['.chat-group-window-search-toggle.is-on', '.contact-window-search-toggle.is-on'],
      ['.chat-group-window-search', '.contact-window-search'],
      ['.chat-group-window-close', '.contact-window-close'],
      ['.chat-group-window-close:hover', '.contact-window-close:hover'],
      ['.chat-group-window-close:focus-visible', '.contact-window-close:focus-visible'],
      ['.chat-group-window-head', '.contact-window-head'],
      ['.chat-group-window-who', '.contact-window-who'],
      ['.chat-group-window-community', '.contact-window-community'],
      ['.chat-group-window-meta', '.contact-window-meta'],
      ['.chat-group-window-marks', '.contact-window-marks'],
      ['.chat-group-window-mark', '.contact-window-mark'],
      ['.chat-group-window-mark:focus-visible', '.contact-window-mark:focus-visible'],
      ['.chat-group-window-bell-icon', '.contact-window-bell-icon'],
      ['.chat-group-window-video-icon', '.contact-window-video-icon'],
      ['.chat-group-window-bell.is-muted', '.contact-window-bell.is-muted'],
      ['.chat-group-window-row', '.contact-window-send'],
      // The sheet: one column over the whole height, in which only the thread gives way.
      [`${SHEET} .chat-group-window-inner`, `${SHEET} .contact-window-inner`],
      [`${SHEET} .chat-group-window-top`, `${SHEET} .contact-window-top`],
      [`${SHEET} .chat-group-window-head`, `${SHEET} .contact-window-head`],
      [`${SHEET} .chat-group-window-meta`, `${SHEET} .contact-window-meta`],
      [`${SHEET} .chat-group-window-row`, `${SHEET} .contact-window-send`],
      [`${SHEET} .chat-group-window-thread`, `${SHEET} .contact-window-thread`],
      [
        `${SHEET} .chat-group-window-thread :deep(.chat-thread-scroll)`,
        `${SHEET} .contact-window-thread :deep(.chat-thread-scroll)`,
      ],
      // The large window (E-077): the same column, as high as what it holds.
      [`${LARGE} .chat-group-window-inner.is-large`, `${LARGE} .contact-window-inner.is-large`],
      [`${LARGE} .is-large > .chat-group-window-top`, `${LARGE} .is-large > .contact-window-top`],
      [`${LARGE} .is-large > .chat-group-window-head`, `${LARGE} .is-large > .contact-window-head`],
      [`${LARGE} .is-large > .chat-group-window-meta`, `${LARGE} .is-large > .contact-window-meta`],
      [`${LARGE} .is-large > .chat-group-window-row`, `${LARGE} .is-large > .contact-window-send`],
      [
        `${LARGE} .is-large > .chat-group-window-thread`,
        `${LARGE} .is-large > .contact-window-thread`,
      ],
      [
        `${LARGE} .is-large > .chat-group-window-thread :deep(.chat-thread-scroll)`,
        `${LARGE} .is-large > .contact-window-thread :deep(.chat-thread-scroll)`,
      ],
    ]

    it.each(TWINS)('%s is %s', (ours, theirs) => {
      expect(contact.get(theirs), `${theirs} is gone from the contact window`).toBeTruthy()
      expect(group.get(ours)).toBe(contact.get(theirs))
    })

    /**
     * The sheet's body 0.75rem from the screen's sides, not a dialog's 1.5rem (Bernd, 15.11.2026:
     * 16 px; 16.11.2026: 12 px): on a phone the room goes to the conversation. The body is BModal's own element, out of reach of
     * the rules above: both windows' style modules name it with `:global(`. Each beside BModal's own class, and each
     * window hands BModal the class its rule names.
     */
    it("keeps the sheet's body 0.75rem from the screen's sides, as the contact window does", () => {
      expect(group.get(`${SHEET} :deep(.modal .modal-body.chat-group-window-body)`)).toBe(
        'padding-inline: 0.75rem',
      )
      expect(contact.get(`${SHEET} :deep(.modal .modal-body.contact-window-body)`)).toBe(
        'padding-inline: 0.75rem',
      )
      mountWindow()
      expect(wrapper.findComponent({ name: 'BModal' }).attributes('body-class')).toBe(
        'chat-group-window-body',
      )
      expect(read('../Contacts/ContactWindow.tsx')).toContain("body-class='contact-window-body'")
    })

    /**
     * The large window (E-077) is the sheet's column -- only that it is as high as what it holds
     * and no higher: no height of its own, and free to give way (`min-height: 0`) inside a body
     * that is a column itself (ChatWindowSizeToggle). Held here by what the rules say: the twins
     * above hold the two windows against each other, not against what they are for.
     */
    it("builds the large window as the sheet's column, without the sheet's height", () => {
      expect(contact.get(`${SHEET} .contact-window-inner`)).toBe(
        'display: flex; flex-direction: column; height: 100%',
      )
      expect(contact.get(`${LARGE} .contact-window-inner.is-large`)).toBe(
        'display: flex; flex-direction: column; min-height: 0',
      )
      for (const part of ['top', 'head', 'meta', 'send', 'thread']) {
        expect(contact.get(`${LARGE} .is-large > .contact-window-${part}`), part).toBe(
          contact.get(`${SHEET} .contact-window-${part}`),
        )
      }
      expect(contact.get(`${SHEET} .contact-window-thread`)).toBe('flex: 0 1 auto')
      // The thread without its cap, as on the sheet -- and with a floor the sheet does not have:
      // it is the one part that gives way, and below the floor the window's body scrolls instead
      // (search bar, an answer's strip, five lines and a picture left the thread nothing).
      expect(contact.get(`${SHEET} .contact-window-thread :deep(.chat-thread-scroll)`)).toBe(
        'max-height: none',
      )
      expect(
        contact.get(`${LARGE} .is-large > .contact-window-thread :deep(.chat-thread-scroll)`),
      ).toBe('max-height: none; min-height: 6rem')
    })

    // ⛔ One rule differs on purpose: a group's name wraps where a person's is cut -- it may run to
    // 100 characters and is nowhere else to be read in full --, in the same font.
    it("writes the name in the contact window's font, and wraps it", () => {
      const declarations = (rule) =>
        Object.fromEntries(
          rule.split('; ').map((part) => part.split(':').map((half) => half.trim())),
        )
      const ours = declarations(group.get('.chat-group-window-name'))
      const theirs = declarations(contact.get('.contact-window-name'))
      for (const name of ['font-weight', 'font-size', 'line-height', 'min-width']) {
        expect(ours[name], name).toBe(theirs[name])
      }
      expect(theirs['white-space']).toBe('nowrap')
      expect(ours['white-space']).toBeUndefined()
      expect(ours['text-overflow']).toBeUndefined()
      expect(ours['overflow-wrap']).toBe('anywhere')
    })
  })
})
