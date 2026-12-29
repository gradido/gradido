// AI-GENERATED — not an architecture reference
import { flushPromises, mount } from '@vue/test-utils'
import { BAvatar, BCol, BCollapse, BRow } from 'bootstrap-vue-next'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { VariantIcon } from '@/components/VariantIcon'
import CONFIG from '@/config'
import { supportTicketImage } from '@/graphql/supportTickets.graphql'
import { SupportTicketListItem } from './SupportTicketListItem'

const mockQuery = vi.fn()
const mockMutate = vi.fn()
const mockToastSuccess = vi.fn()
const mockToastError = vi.fn()
const mockFetchMemberAvatars = vi.fn()
// the switch as the store holds it (K5): null -- not known yet --, true or false
const mockStore = { supportTicketsActive: null, gmsAllowed: false, userLocation: null }

vi.mock('@vue/apollo-composable', () => ({
  useApolloClient: () => ({ client: { query: mockQuery } }),
  useMutation: () => ({ mutate: mockMutate }),
}))
vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key, values) => (values ? `${key} ${JSON.stringify(values)}` : key),
    d: () => '14.11.2026',
  }),
}))
vi.mock('@/composables/useToast', () => ({
  useAppToast: () => ({ toastSuccess: mockToastSuccess, toastError: mockToastError }),
}))
const mockPictureInput = vi.hoisted(() => vi.fn())
const mockRememberChatImage = vi.hoisted(() => vi.fn())
vi.mock('@/utils/messagePicture', async (original) => ({
  ...(await original()),
  pictureInput: mockPictureInput,
}))
vi.mock('@/composables/useChatImages', async (original) => ({
  ...(await original()),
  rememberChatImage: mockRememberChatImage,
}))
vi.mock('@/store/useWalletStore', () => ({ useWalletStore: () => mockStore }))
vi.mock('@/composables/useMemberAvatars', () => ({
  fetchMemberAvatars: (...args) => mockFetchMemberAvatars(...args),
}))
// The thread's own pieces have their specs; here it matters what the row hands them.
vi.mock('@/components/ContributionMessages/ContributionMessagesList', () => ({
  ContributionMessagesList: {
    name: 'ContributionMessagesList',
    props: [
      'messages',
      'status',
      'contributionId',
      'replyStates',
      'send',
      'maxLength',
      'pictureQuery',
    ],
    emits: ['close-messages-list', 'add-contribution-message'],
    template: '<div class="thread" />',
  },
}))

const TICKET = {
  id: 12,
  text: 'Wie schöpfe ich?',
  status: 'OPEN',
  createdAt: '2026-11-14T08:00:00.000Z',
  creationGroupTag: 'garden',
  creationGroupName: 'Garten',
  matchingVisible: false,
  image: null,
}
const IMAGE = { imageUuid: '50000000-0000-4000-8000-000000000001', width: 640, height: 480 }
const MODERATION = {
  id: 7,
  message: 'Unter „Schöpfen“.',
  userGradidoID: 'peter-id',
  userCommunityUuid: 'community-id',
  userAvatarUpdatedAt: '2026-11-01T00:00:00.000Z',
}

const mountRow = (props = {}) =>
  mount(SupportTicketListItem, {
    props: { ...TICKET, ...props },
    global: { components: { BAvatar, BCol, BCollapse, BRow } },
  })

const thread = (wrapper) => wrapper.findComponent({ name: 'ContributionMessagesList' })
const signOf = (wrapper) => ({
  variant: wrapper.findComponent(BAvatar).props('variant'),
  icon: wrapper.findComponent(VariantIcon).props('icon'),
})
const answering = (messages) => ({ data: { listSupportTicketMessages: messages } })

describe('SupportTicketListItem', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPictureInput.mockResolvedValue(null)
    mockQuery.mockResolvedValue(answering([MODERATION]))
    mockStore.supportTicketsActive = null
    mockStore.gmsAllowed = false
    mockStore.userLocation = null
  })

  it('shows the picture of the request, with a way to see it large', () => {
    const picture = (wrapper) => wrapper.findComponent({ name: 'MessagePicture' })
    expect(picture(mountRow()).exists()).toBe(false)
    expect(picture(mountRow({ image: IMAGE })).props()).toMatchObject({
      image: IMAGE,
      query: supportTicketImage,
      who: 'chatThread.you',
      at: TICKET.createdAt,
      caption: TICKET.text,
    })
  })

  describe('the tick "the support may look at my matching"', () => {
    const tick = (wrapper) => wrapper.find('[data-test="support-matching"]')
    const onTheMap = () => {
      CONFIG.MATCHING_ACTIVE = true
      mockStore.gmsAllowed = true
      mockStore.userLocation = { latitude: 49.28, longitude: 9.69 }
    }

    it.each([
      ['OPEN', true],
      ['IN_PROGRESS', true],
      ['CLOSED', false],
      ['DELETED', false],
    ])('stands at a request in state %s: %s', (status, stands) => {
      onTheMap()
      expect(tick(mountRow({ status })).exists()).toBe(stands)
    })

    // Whoever left the map since can still take it back.
    it('stands where it is ticked, also for a member who is not on the map', () => {
      expect(tick(mountRow()).exists()).toBe(false)
      expect(tick(mountRow({ matchingVisible: true })).element.checked).toBe(true)
    })

    it('tells the server, holds while it does, and has the list asked again', async () => {
      onTheMap()
      let done
      mockMutate.mockImplementation(() => new Promise((resolve) => (done = resolve)))
      const wrapper = mountRow()
      await tick(wrapper).setValue(true)

      expect(mockMutate).toHaveBeenCalledWith({ supportTicketId: 12, matchingVisible: true })
      expect(tick(wrapper).attributes('aria-disabled')).toBe('true')
      await tick(wrapper).trigger('click')
      expect(mockMutate).toHaveBeenCalledTimes(1)
      expect(tick(wrapper).element.checked).toBe(true)

      done({ data: { setSupportTicketMatchingVisible: true } })
      await flushPromises()
      expect(tick(wrapper).attributes('aria-disabled')).toBeUndefined()
      expect(tick(wrapper).element.checked).toBe(true)
      expect(wrapper.emitted('ticket-changed')).toHaveLength(1)
    })

    it('goes back where the server does not take it, and says so', async () => {
      mockMutate.mockRejectedValue(new Error('SUPPORT_TICKET_NOT_FOUND'))
      const wrapper = mountRow({ matchingVisible: true })
      await tick(wrapper).setValue(false)
      await flushPromises()

      expect(tick(wrapper).element.checked).toBe(true)
      expect(mockToastError).toHaveBeenCalledTimes(1)
    })

    it('stays as pressed last until the list was read after that, and shows the list then', async () => {
      onTheMap()
      mockMutate.mockResolvedValue({ data: {} })
      const wrapper = mountRow()
      await tick(wrapper).setValue(true)
      await flushPromises()
      await tick(wrapper).setValue(false)
      await flushPromises()
      const [[firstRead], [secondRead]] = wrapper.emitted('ticket-changed')

      // the list read after the first press alone
      await wrapper.setProps({ matchingVisible: true })
      firstRead()
      await wrapper.vm.$nextTick()
      expect(tick(wrapper).element.checked).toBe(false)

      // the list read after the second one has the last word: another device ticked it since
      secondRead()
      await wrapper.vm.$nextTick()
      expect(tick(wrapper).element.checked).toBe(true)
    })

    // The server ends the leave with the request; a message opens the request alone.
    it('is empty on a request that was closed and opened again', async () => {
      onTheMap()
      mockMutate.mockResolvedValue({ data: {} })
      const wrapper = mountRow()
      await tick(wrapper).setValue(true)
      await flushPromises()
      await wrapper.setProps({ status: 'CLOSED' })
      await wrapper.setProps({ status: 'OPEN' })

      expect(tick(wrapper).element.checked).toBe(false)
    })
  })

  it("shows a link to files in the request as the chat's card", () => {
    const file = 'https://www.swisstransfer.com/d/7f3a9c2e'
    const card = mountRow({ text: `Mein Bildschirm: ${file}` }).find('[data-test="chat-file-card"]')
    expect(card.attributes('href')).toBe(file)
  })

  it('heads the request with its number, its group and its words', () => {
    const text = mountRow().text()
    expect(text).toContain('support.number {"number":12}')
    expect(text).toContain('Garten')
    expect(text).toContain('Wie schöpfe ich?')
  })

  it('names a request without a group as such', () => {
    expect(mountRow({ creationGroupTag: null, creationGroupName: null }).text()).toContain(
      'contribution.creationGroup.none',
    )
  })

  it.each([
    ['OPEN', 'primary', 'bell-fill'],
    ['IN_PROGRESS', 'primary', 'question'],
    ['CLOSED', 'success', 'check'],
    ['DELETED', 'danger', 'trash'],
  ])('draws %s in %s with the sign %s', (status, variant, icon) => {
    expect(signOf(mountRow({ status }))).toEqual({ variant, icon })
  })

  it('asks for an answer, in red, where the moderators asked back', () => {
    const line = mountRow({ status: 'IN_PROGRESS' }).find('[data-test="support-answer-question"]')
    expect(line.classes()).toContain('text-danger')
    expect(line.text()).toContain('support.answerQuestion')
    expect(line.text()).toContain('answerNow')
    expect(mountRow().find('[data-test="support-answer-question"]').exists()).toBe(false)
  })

  it.each([
    ['OPEN', true, true],
    ['IN_PROGRESS', true, true],
    ['CLOSED', false, true],
    ['DELETED', false, false],
  ])('in %s offers "Erledigt, danke": %s, and the chat: %s', (status, done, chat) => {
    const wrapper = mountRow({ status })
    expect(wrapper.find('[data-test="support-ticket-done"]').exists()).toBe(done)
    expect(wrapper.find('[data-test="support-ticket-chat"]').exists()).toBe(chat)
  })

  describe('the thread', () => {
    it('is asked for when it is opened, and not before', async () => {
      const wrapper = mountRow()
      await flushPromises()
      expect(mockQuery).not.toHaveBeenCalled()
      await wrapper.setProps({ messagesVisible: true })
      await flushPromises()
      expect(mockQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: { supportTicketId: 12 },
          fetchPolicy: 'network-only',
          // a read after a reply must not share the answer of one still on its way
          context: { queryDeduplication: false },
        }),
      )
      expect(thread(wrapper).props('messages')).toEqual([MODERATION])
    })

    it('brings the faces of its authors along, once it is there', async () => {
      mountRow({ messagesVisible: true })
      await flushPromises()
      expect(mockFetchMemberAvatars).toHaveBeenCalledWith(expect.anything(), [
        {
          gradidoID: 'peter-id',
          communityUuid: 'community-id',
          avatarUpdatedAt: '2026-11-01T00:00:00.000Z',
        },
      ])
    })

    it('is asked for again where the list reports another state for the open request', async () => {
      const wrapper = mountRow({ messagesVisible: true })
      await flushPromises()
      await wrapper.setProps({ status: 'IN_PROGRESS' })
      await flushPromises()
      expect(mockQuery).toHaveBeenCalledTimes(2)
    })

    it('takes only the answer to the newest question', async () => {
      let first
      mockQuery
        .mockImplementationOnce(() => new Promise((resolve) => (first = resolve)))
        .mockResolvedValueOnce(answering([{ ...MODERATION, id: 8, message: 'newer' }]))
      const wrapper = mountRow({ messagesVisible: true })
      await wrapper.setProps({ status: 'IN_PROGRESS' })
      await flushPromises()
      first(answering([MODERATION]))
      await flushPromises()
      expect(
        thread(wrapper)
          .props('messages')
          .map((message) => message.id),
      ).toEqual([8])
    })

    it('takes a reply in an open request, one with a question back and a closed one', () => {
      expect(thread(mountRow()).props('replyStates')).toEqual(['OPEN', 'IN_PROGRESS', 'CLOSED'])
      expect(thread(mountRow()).props('maxLength')).toBe(5000)
    })

    it('sends the words of the member in this request', async () => {
      mockMutate.mockResolvedValue({ data: { createSupportTicketMessage: { id: 9 } } })
      await expect(thread(mountRow()).props('send')('Danke!')).resolves.toEqual({ id: 9 })
      expect(mockMutate).toHaveBeenCalledWith({
        supportTicketId: 12,
        message: 'Danke!',
        image: null,
      })
      expect(mockRememberChatImage).not.toHaveBeenCalled()
    })

    it('sends a picture with them, made small, and keeps it to show', async () => {
      const chosen = { source: {}, edit: {} }
      const image = { data: 'cGljdHVyZQ==', width: 640, height: 480 }
      mockPictureInput.mockResolvedValue(image)
      mockMutate.mockResolvedValue({
        data: { createSupportTicketMessage: { id: 9, image: IMAGE } },
      })
      await thread(mountRow()).props('send')('', chosen)
      expect(mockPictureInput).toHaveBeenCalledWith(chosen)
      expect(mockMutate).toHaveBeenCalledWith({ supportTicketId: 12, message: '', image })
      expect(mockRememberChatImage).toHaveBeenCalledWith(IMAGE.imageUuid, 'cGljdHVyZQ==')
    })

    it('words a picture that is not taken, and sends nothing where it does not become small', async () => {
      mockMutate.mockRejectedValue(new Error('CHAT_IMAGE_NOT_ACCEPTED: TOO_LARGE'))
      await expect(thread(mountRow()).props('send')('', {})).rejects.toThrow(
        'chatThread.imageNotAccepted',
      )
      mockMutate.mockClear()
      mockPictureInput.mockRejectedValue({ problem: 'NOT_SMALL_ENOUGH' })
      await expect(thread(mountRow()).props('send')('', {})).rejects.toThrow(
        'chatThread.imageTooBig',
      )
      expect(mockMutate).not.toHaveBeenCalled()
    })

    it('words a refusal of what the member wrote', async () => {
      mockMutate.mockRejectedValue(new Error('SUPPORT_TICKET_MESSAGES_REACHED'))
      await expect(thread(mountRow()).props('send')('Danke!')).rejects.toThrow(
        'support.messagesReached {"max":100}',
      )
    })

    // a full thread cannot ask for a new request where new ones are switched off (K5)
    it("names the support's address for a full thread while new requests are switched off", async () => {
      mockStore.supportTicketsActive = false
      mockMutate.mockRejectedValue(new Error('SUPPORT_TICKET_MESSAGES_REACHED'))
      await expect(thread(mountRow()).props('send')('Danke!')).rejects.toThrow(
        `support.messagesReachedOff ${JSON.stringify({ max: 100, mail: CONFIG.COMMUNITY_SUPPORT_MAIL })}`,
      )
    })

    it('asks the thread again after a reply, and keeps the history and the reply', async () => {
      let earlier
      const reply = { id: 9, message: 'Noch eine Frage' }
      mockQuery
        .mockImplementationOnce(() => new Promise((resolve) => (earlier = resolve)))
        .mockResolvedValueOnce(answering([MODERATION, reply]))
      const wrapper = mountRow({ messagesVisible: true })
      thread(wrapper).vm.$emit('add-contribution-message', reply)
      earlier(answering([MODERATION]))
      await flushPromises()
      expect(
        thread(wrapper)
          .props('messages')
          .map((message) => message.id),
      ).toEqual([7, 9])
    })

    it('drops the thread of a request deleted meanwhile, also what is still on its way', async () => {
      let late
      const wrapper = mountRow({ messagesVisible: true })
      await flushPromises()
      mockQuery.mockImplementationOnce(() => new Promise((resolve) => (late = resolve)))
      await wrapper.setProps({ status: 'IN_PROGRESS' })
      await wrapper.setProps({ status: 'DELETED' })
      late(answering([MODERATION]))
      await flushPromises()
      expect(wrapper.findComponent(BCollapse).props('modelValue')).toBe(false)
      expect(thread(wrapper).props('messages')).toEqual([])
    })

    it('opens the request again with the message the member wrote', async () => {
      const wrapper = mountRow({ status: 'CLOSED', messagesVisible: true })
      await flushPromises()
      mockQuery.mockResolvedValueOnce(
        answering([MODERATION, { id: 9, message: 'Noch eine Frage' }]),
      )
      thread(wrapper).vm.$emit('add-contribution-message', { id: 9, message: 'Noch eine Frage' })
      await flushPromises()
      expect(signOf(wrapper)).toEqual({ variant: 'primary', icon: 'bell-fill' })
      expect(
        thread(wrapper)
          .props('messages')
          .map((message) => message.id),
      ).toEqual([7, 9])
      expect(wrapper.emitted('ticket-changed')).toHaveLength(1)
    })
  })

  describe('from the keyboard', () => {
    it('offers its actions as buttons that a key can reach', () => {
      const wrapper = mountRow({ status: 'IN_PROGRESS' })
      for (const test of ['support-ticket-chat', 'support-answer-question']) {
        const action = wrapper.find(`[data-test="${test}"]`)
        expect(action.attributes('role')).toBe('button')
        expect(action.attributes('tabindex')).toBe('0')
      }
      // "Erledigt, danke" is a button of its own: a key reaches it, and Enter and the space bar
      // press it, without help
      expect(wrapper.find('[data-test="support-ticket-done"]').element.tagName).toBe('BUTTON')
    })

    it('opens the thread with Enter and with the space bar', async () => {
      const wrapper = mountRow()
      const chat = wrapper.find('[data-test="support-ticket-chat"]')
      await chat.trigger('keydown', { key: 'Enter' })
      await chat.trigger('keydown', { key: ' ' })
      expect(wrapper.emitted('toggle-messages-visible')).toHaveLength(2)
    })

    it('does nothing on another key', async () => {
      const wrapper = mountRow()
      await wrapper.find('[data-test="support-ticket-chat"]').trigger('keydown', { key: 'a' })
      await wrapper.find('[data-test="support-ticket-chat"]').trigger('keydown', { key: 'Tab' })
      expect(wrapper.emitted('toggle-messages-visible')).toBeUndefined()
    })
  })

  describe('"Erledigt, danke"', () => {
    // as a check with a word beneath it, it read as the request's state (SUA-030)
    it('wears the button of "Abschicken"', () => {
      const done = mountRow().find('[data-test="support-ticket-done"]')
      expect(done.element.tagName).toBe('BUTTON')
      expect(done.classes()).toContain('btn-gradido')
      expect(done.text()).toBe('support.done')
    })

    it('holds the button while it closes, and gives it back where it did not close', async () => {
      let refuse
      mockMutate.mockImplementation(() => new Promise((_resolve, reject) => (refuse = reject)))
      const wrapper = mountRow()
      const done = () => wrapper.find('[data-test="support-ticket-done"]')
      await done().trigger('click')
      expect(done().attributes('disabled')).toBeDefined()
      refuse(new Error('SUPPORT_TICKET_NOT_FOUND'))
      await flushPromises()
      expect(done().attributes('disabled')).toBeUndefined()
    })

    it('closes the request, says so and draws it green', async () => {
      mockMutate.mockResolvedValue({ data: { closeSupportTicket: true } })
      const wrapper = mountRow()
      await wrapper.find('[data-test="support-ticket-done"]').trigger('click')
      await flushPromises()
      expect(mockMutate).toHaveBeenCalledWith({ supportTicketId: 12 })
      expect(mockToastSuccess).toHaveBeenCalledWith('support.closed')
      expect(signOf(wrapper)).toEqual({ variant: 'success', icon: 'check' })
      expect(wrapper.emitted('ticket-changed')).toHaveLength(1)
    })

    it('says why it did not close, and has the list asked again', async () => {
      mockMutate.mockRejectedValue(new Error('SUPPORT_TICKET_NOT_FOUND'))
      const wrapper = mountRow()
      await wrapper.find('[data-test="support-ticket-done"]').trigger('click')
      await flushPromises()
      expect(mockToastError).toHaveBeenCalledWith('support.changed')
      expect(signOf(wrapper)).toEqual({ variant: 'primary', icon: 'bell-fill' })
      expect(wrapper.emitted('ticket-changed')).toHaveLength(1)
    })

    it('closes once, however often it is pressed while it closes', async () => {
      let done
      mockMutate.mockImplementation(() => new Promise((resolve) => (done = resolve)))
      const wrapper = mountRow()
      const button = wrapper.find('[data-test="support-ticket-done"]')
      await button.trigger('click')
      await button.trigger('click')
      done({ data: { closeSupportTicket: true } })
      await flushPromises()
      expect(mockMutate).toHaveBeenCalledTimes(1)
    })
  })
})
