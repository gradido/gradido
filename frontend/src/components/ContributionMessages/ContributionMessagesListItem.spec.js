import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mount } from '@vue/test-utils'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { contributionMessageImage } from '@/graphql/contributions.graphql'
import { supportTicketImage } from '@/graphql/supportTickets.graphql'
import { ContributionMessagesListItem } from './ContributionMessagesListItem'
import { AppAvatar } from '@/components/AppAvatar'
import { Message as message } from '../Message/Message'
import { defineComponent, nextTick } from 'vue'
import { BCol, BRow } from 'bootstrap-vue-next'
import { forgetAllMemberAvatars, rememberMemberAvatars } from '@/composables/useMemberAvatars'
import { avatarZoomState, closeAvatarZoom } from '@/composables/useAvatarZoom'
import { LIST_AVATAR_SIZE } from '@/constants'
import { walletStore } from '@test/walletStore'

export default defineComponent({
  computed: {
    message() {
      return message
    },
  },
})

// Mocks
const mockT = vi.fn((key) => key)
const mockD = vi.fn((date) => `Formatted: ${date}`)

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: mockT,
    d: mockD,
  }),
}))

// ⚠️ The zoom composable builds its labels through `i18n.global.t`, because a composable is
// not a setup scope. This file replaces the whole `vue-i18n` module, so `@/i18n` would find
// no `createI18n` to call -- mocked here rather than widened above, the same way the booking
// column's spec does it.
vi.mock('@/i18n', () => ({
  default: { global: { t: (key, values) => (values ? `${key} ${JSON.stringify(values)}` : key) } },
}))

const mockPush = vi.fn()

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal()),
  useRouter: () => ({ push: mockPush }),
}))

vi.mock('vue-avatar', () => ({
  default: {
    name: 'Avatar',
    template: '<div class="avatar-mock"></div>',
  },
}))

vi.mock('@/components/ContributionMessages/MessagePicture', () => ({
  MessagePicture: {
    name: 'MessagePicture',
    template: '<button />',
    props: ['image', 'query', 'who', 'name', 'at', 'caption'],
  },
}))

vi.mock('@/components/ContributionMessages/ParseMessage', () => ({
  ParseMessage: {
    name: 'ParseMessage',
    template: '<div class="parse-message-mock">{{ message }}</div>',
    props: ['message'],
  },
}))

describe('ContributionMessagesListItem', () => {
  let wrapper
  const createWrapper = (propsData, store = {}) => {
    return mount(ContributionMessagesListItem, {
      props: propsData,
      global: {
        mocks: {
          $t: mockT,
          $d: mockD,
        },
        plugins: [
          walletStore({
            firstName: 'Peter',
            lastName: 'Lustig',
            username: 'peterl',
            ...store,
          }),
        ],
        components: {
          BRow,
          BCol,
        },
      },
    })
  }

  describe('HISTORY message type', () => {
    beforeEach(() => {
      wrapper = createWrapper({
        message: {
          type: 'HISTORY',
          createdAt: '2022-08-29T12:23:27.000Z',
          message: 'This is a history message',
          userAlias: 'peterl',
          userAvatarColorIndex: 6,
        },
      })
    })

    it('renders the HISTORY message layout', () => {
      expect(wrapper.find('.contribution-messages-list-item > div > .mb-3.border').exists()).toBe(
        true,
      )
    })

    it('displays the formatted date', () => {
      expect(wrapper.find('small').text()).toContain('Formatted:')
    })

    it('renders ParseMessage component', () => {
      expect(wrapper.find('.parse-message-mock').exists()).toBe(true)
    })
  })

  // A support request's thread (K4, SUA-018): the line a handing on left, in the frame of a change
  describe('REASSIGNED message type', () => {
    const reassigned = (more = {}) =>
      createWrapper({
        message: {
          type: 'REASSIGNED',
          createdAt: '2026-11-14T15:00:00.000Z',
          message: 'Chor\nTanz',
          userAlias: 'moderator',
          userAvatarColorIndex: 4,
          ...more,
        },
      })

    beforeEach(() => {
      mockT.mockClear()
    })

    it('stands in the frame of a change, with its date and the face of who handed it on', () => {
      wrapper = reassigned()
      expect(wrapper.find('[data-test="reassigned"].border').exists()).toBe(true)
      expect(wrapper.find('small').text()).toContain('Formatted:')
      expect(wrapper.findComponent(AppAvatar).props('initials')).toBe('MO')
      expect(wrapper.find('.is-moderator').exists()).toBe(false)
      expect(wrapper.find('.parse-message-mock').exists()).toBe(false)
    })

    it('names who handed it on, and from which group to which', () => {
      wrapper = reassigned()
      expect(mockT).toHaveBeenCalledWith('support.reassignedBy', { name: 'moderator' })
      expect(mockT).toHaveBeenCalledWith('support.reassignedFromTo', { from: 'Chor', to: 'Tanz' })
      expect(wrapper.find('[data-test="reassigned-by"]').text()).toBe('support.reassignedBy')
      expect(wrapper.find('[data-test="reassigned-from-to"]').text()).toBe(
        'support.reassignedFromTo',
      )
    })

    it('says "(ohne Gruppe)" for an empty line', () => {
      wrapper = reassigned({ message: '\nTanz' })
      expect(mockT).toHaveBeenCalledWith('support.reassignedFromTo', {
        from: 'contribution.creationGroup.none',
        to: 'Tanz',
      })
    })

    it('says "the support" where no username came with it', () => {
      wrapper = reassigned({ userAlias: null })
      expect(wrapper.find('[data-test="reassigned-by"]').text()).toBe('support.reassigned')
    })

    it('shows the head alone where the words have another shape', () => {
      wrapper = reassigned({ message: 'Chor' })
      expect(wrapper.find('[data-test="reassigned-by"]').exists()).toBe(true)
      expect(wrapper.find('[data-test="reassigned-from-to"]').exists()).toBe(false)
    })
  })

  describe('Non-moderator message', () => {
    beforeEach(() => {
      wrapper = createWrapper({
        message: {
          type: 'DIALOG',
          createdAt: '2022-08-29T12:23:27.000Z',
          message: 'User message',
          userAlias: 'peterl',
          userAvatarColorIndex: 6,
        },
      })
    })

    it('renders the non-moderator layout', () => {
      expect(wrapper.find('.is-not-moderator').exists()).toBe(true)
    })

    it('displays the member own alias', () => {
      expect(wrapper.find('[data-test="username"]').text()).toBe('peterl')
    })

    it('displays the formatted date', () => {
      expect(wrapper.find('[data-test="date"]').text()).toContain('Formatted:')
    })

    it('renders ParseMessage component', () => {
      expect(wrapper.find('.parse-message-mock').exists()).toBe(true)
    })
  })

  describe('Moderator message', () => {
    beforeEach(() => {
      wrapper = createWrapper({
        message: {
          type: 'DIALOG',
          createdAt: '2022-08-29T12:23:27.000Z',
          message: 'Moderator message',
          userAlias: 'moderator',
          userAvatarColorIndex: 4,
        },
      })
    })

    it('renders the moderator layout', () => {
      expect(wrapper.find('.is-moderator').exists()).toBe(true)
    })

    it('displays the moderator alias (NU-020)', () => {
      expect(wrapper.find('[data-test="username"]').text()).toBe('moderator')
    })

    // AS-010/NU-017: the letters follow the alias next to them, the COLOUR arrives as
    // the finished digit the server hashed from the real initials -- the name itself no
    // longer travels on the message, and no circle changes colour.
    it('letters the circle from the alias and colours it from the server digit', () => {
      const avatar = wrapper.findComponent(AppAvatar)
      expect(avatar.props('initials')).toBe('MO')
      expect(avatar.props('colorIndex')).toBe(4)
    })

    it('displays the moderator label', () => {
      expect(wrapper.find('[data-test="moderator"]').text()).toBe('community.moderator')
    })

    it('displays the formatted date', () => {
      expect(wrapper.find('[data-test="date"]').text()).toContain('Formatted:')
    })

    it('renders ParseMessage component', () => {
      expect(wrapper.find('.parse-message-mock').exists()).toBe(true)
    })
  })
  /**
   * The faces in the dialogue (ES-028, Bernd 12.09.2026): the moderation with a face and
   * the member with their own makes this a conversation between two people rather than
   * between a member and an office.
   */
  describe('a picture with a message', () => {
    const image = { imageUuid: 'picture-1', width: 640, height: 480 }
    const sent = {
      id: 1,
      message: '',
      type: 'DIALOG',
      createdAt: '2026-12-29T08:00:00.000Z',
      userAlias: 'moni',
      userGradidoID: 'moni-id',
      userCommunityUuid: 'home',
      image,
    }
    const picture = (message, props = {}) =>
      createWrapper({ message, ...props }).findComponent({ name: 'MessagePicture' })

    it('stands under the words of the moderator, or alone where there are none', () => {
      expect(picture({ ...sent, message: 'So sieht es aus' }).props()).toMatchObject({
        image,
        who: 'moni',
        name: 'moni',
        caption: 'So sieht es aus',
      })
      wrapper = createWrapper({ message: sent })
      expect(wrapper.find('.parse-message-mock').exists()).toBe(false)
      expect(wrapper.findComponent({ name: 'MessagePicture' }).exists()).toBe(true)
    })

    it('is asked for as one of a contribution, and with its own query in another thread', () => {
      expect(picture(sent).props('query')).toEqual(contributionMessageImage)
      expect(picture(sent, { pictureQuery: supportTicketImage }).props('query')).toEqual(
        supportTicketImage,
      )
    })

    it('is "Du" where it is the member own, and none where there is none', () => {
      expect(picture({ ...sent, userAlias: 'peterl' }).props()).toMatchObject({
        who: 'chatThread.you',
        name: 'peterl',
      })
      expect(picture({ ...sent, message: 'Nur Worte', image: null }).exists()).toBe(false)
    })
  })

  describe('the faces in the thread', () => {
    const when = '2026-09-12T04:00:00.000Z'
    const moderatorMessage = {
      type: 'DIALOG',
      createdAt: '2026-09-12T04:10:00.000Z',
      message: 'Koenntest Du das noch genauer beschreiben?',
      userAlias: 'moderator',
      userAvatarColorIndex: 4,
      userGradidoID: 'g-moderator',
      userCommunityUuid: null,
      userAvatarUpdatedAt: when,
    }

    beforeEach(() => {
      forgetAllMemberAvatars()
    })

    // One size for every list of people in the wallet, this one included.
    it('draws every circle at the one size the wallet uses', () => {
      const own = createWrapper({ message: { ...moderatorMessage, userAlias: 'peterl' } })
      const moderation = createWrapper({ message: moderatorMessage })

      expect(own.findComponent(AppAvatar).props('size')).toBe(LIST_AVATAR_SIZE)
      expect(moderation.findComponent(AppAvatar).props('size')).toBe(LIST_AVATAR_SIZE)
    })

    /**
     * ⛔ The picture of the member's own side comes from the login store, not from the
     * member-avatar store: that one holds what OTHER members show, and a member who hides
     * their picture from everybody else still sees it here.
     */
    it('shows the member their own picture, and offers it at full size', () => {
      const wrapper = createWrapper(
        { message: { ...moderatorMessage, userAlias: 'peterl' } },
        { avatar: 'my-own-picture', gradidoID: 'g-peter' },
      )

      const avatar = wrapper.findComponent(AppAvatar)
      expect(avatar.props('src')).toBe('data:image/jpeg;base64,my-own-picture')
      expect(avatar.props('zoomable')).toBe(true)
    })

    // Without a picture the circle stays exactly what it was: letters, and nothing to open.
    it('leaves the member their letters while they have no picture', () => {
      const wrapper = createWrapper({ message: { ...moderatorMessage, userAlias: 'peterl' } })

      const avatar = wrapper.findComponent(AppAvatar)
      expect(avatar.props('src')).toBe('')
      expect(avatar.props('zoomable')).toBeFalsy()
    })

    /**
     * ⛔ The same wrapper throughout, painted first and given the picture second -- which is
     * the order the wallet actually meets: the page fetches the faces once and the store
     * hands them to the threads already on screen.
     */
    it('gives the moderation its face once the page has fetched it', async () => {
      const wrapper = createWrapper({ message: moderatorMessage })
      const avatar = () => wrapper.findComponent(AppAvatar)

      // The same row without a picture first, so what follows is demonstrably about the
      // picture and not about the row.
      expect(avatar().props('src')).toBe('')
      expect(avatar().props('zoomable')).toBeFalsy()

      rememberMemberAvatars([
        {
          gradidoID: 'g-moderator',
          communityUuid: null,
          avatar: 'the-face',
          avatarUpdatedAt: when,
        },
      ])
      await nextTick()

      expect(avatar().props('src')).toBe('data:image/jpeg;base64,the-face')
      expect(avatar().props('zoomable')).toBe(true)
      expect(avatar().props('zoomLabel')).toContain('moderator')
    })

    /**
     * ⛔ A history entry is written by whoever made the change. The name beside it has always
     * said which of the two it was; the circle showed the member's own either way, which
     * with real faces puts the member's portrait next to "the moderation edited this"
     * (found by the review of 12.09.2026).
     */
    it('gives a history entry the face of whoever made the change', async () => {
      rememberMemberAvatars([
        {
          gradidoID: 'g-moderator',
          communityUuid: null,
          avatar: 'the-face',
          avatarUpdatedAt: when,
        },
      ])

      const byModeration = createWrapper(
        { message: { ...moderatorMessage, type: 'HISTORY' } },
        { avatar: 'my-own-picture', gradidoID: 'g-peter' },
      )
      const byMember = createWrapper(
        { message: { ...moderatorMessage, type: 'HISTORY', userAlias: 'peterl' } },
        { avatar: 'my-own-picture', gradidoID: 'g-peter' },
      )
      await nextTick()

      expect(byModeration.find('[data-test="moderator-name"]').exists()).toBe(true)
      expect(byModeration.findComponent(AppAvatar).props('src')).toBe(
        'data:image/jpeg;base64,the-face',
      )
      // And the member's own change still carries the member's own face.
      expect(byMember.find('[data-test="username"]').exists()).toBe(true)
      expect(byMember.findComponent(AppAvatar).props('src')).toBe(
        'data:image/jpeg;base64,my-own-picture',
      )
    })

    /**
     * ⛔ BOTH halves of the pair. `users` is unique on (gradido_id, community_uuid), and a
     * missing uuid is read as IS NULL -- which matches nobody who registered normally, so
     * the full-size picture never arrives and the zoom stays on the small rendition. The
     * binding is opened for real here rather than asserted as a prop: what the uuid is
     * needed for happens inside `onZoom`.
     */
    it('opens the own picture by the whole pair that names a member', async () => {
      const wrapper = createWrapper(
        { message: { ...moderatorMessage, userAlias: 'peterl' } },
        { avatar: 'my-own-picture', gradidoID: 'g-peter', communityUuid: 'home-uuid' },
      )

      // `onZoom` is what the binding adds; on a component that is the listener for its
      // `zoom` event, so the way to open it is to let the circle raise that event.
      // The circle raises `zoom` with the rectangle it currently occupies; the overlay needs
      // it to grow out of the right place, and without it `openAvatarZoom` does nothing.
      wrapper
        .findComponent(AppAvatar)
        .vm.$emit('zoom', { top: 0, left: 0, width: LIST_AVATAR_SIZE, height: LIST_AVATAR_SIZE })
      await nextTick()

      expect(avatarZoomState.value.member).toMatchObject({
        gradidoID: 'g-peter',
        communityUuid: 'home-uuid',
      })
      closeAvatarZoom()
    })

    // A moderation that shows no picture looks exactly as it did before this.
    it('keeps the letters where the moderation shows no picture', () => {
      const wrapper = createWrapper({
        message: { ...moderatorMessage, userAvatarUpdatedAt: null, userGradidoID: 'g-moderator' },
      })

      const avatar = wrapper.findComponent(AppAvatar)
      expect(avatar.props('src')).toBe('')
      expect(avatar.props('initials')).toBe('MO')
      expect(avatar.props('colorIndex')).toBe(4)
      expect(avatar.props('zoomable')).toBeFalsy()
    })
  })

  /**
   * "Im Moderatoren-Chat soll direkt oben neben dem Moderator auch ein Button kommen: ‚Gradido
   * senden', also derselbe Button, der auch an anderen Stellen erscheint, der goldene Button. Der
   * soll dann führen zum Senderformular." (Bernd, 30.11.2026)
   */
  describe('"Gradido senden" beside the moderator', () => {
    const fromElfi = {
      id: 7,
      type: 'DIALOG',
      createdAt: '2026-11-30T09:00:00.000Z',
      message: 'Lieber Bernd, von Herzen danke',
      userAlias: 'Elfi',
      userAvatarColorIndex: 2,
      userGradidoID: 'g-elfi',
      userCommunityUuid: 'home-uuid',
      userAvatarUpdatedAt: null,
    }
    const button = (wrapper) => wrapper.find('[data-test="moderator-send"]')

    beforeEach(() => {
      mockPush.mockClear()
    })

    // Small and the words alone (Bernd, 30.11.2026, from the mockups: no coin).
    it('stands in the name line, after "Moderator", with the words alone', () => {
      const wrapper = createWrapper({ message: fromElfi })
      const label = wrapper.find('[data-test="moderator"]').element

      expect(button(wrapper).exists()).toBe(true)
      expect(wrapper.find('[data-test="username"]').element.closest('div')).toBe(
        button(wrapper).element.parentElement,
      )
      expect(
        label.compareDocumentPosition(button(wrapper).element) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      expect(button(wrapper).text()).toBe('contacts.sendGradido')
      expect(button(wrapper).attributes('type')).toBe('button')
      expect(button(wrapper).find('img').exists()).toBe(false)
    })

    it('opens the send form with the moderator named', async () => {
      const wrapper = createWrapper({ message: fromElfi })

      await button(wrapper).trigger('click')

      expect(mockPush).toHaveBeenCalledTimes(1)
      expect(mockPush).toHaveBeenCalledWith('/send/home-uuid/g-elfi')
    })

    // A thread can hold several moderators; on the button a screen reader hears whose it is.
    it("names the moderator to a screen reader on the button, by the name's own element", () => {
      const wrapper = createWrapper({ message: fromElfi })
      const id = button(wrapper).attributes('aria-describedby')

      expect(id).toBeTruthy()
      expect(wrapper.find('[data-test="username"]').attributes('id')).toBe(id)
      expect(wrapper.find('[data-test="username"]').text()).toBe('Elfi')
    })

    // Null only for a message whose author row is gone: no button that leads nowhere.
    it('leaves the button out where the message carries no pair', () => {
      for (const gone of [{ userGradidoID: null }, { userCommunityUuid: null }]) {
        const wrapper = createWrapper({ message: { ...fromElfi, ...gone } })
        expect(wrapper.find('[data-test="moderator"]').exists()).toBe(true)
        expect(button(wrapper).exists()).toBe(false)
      }
    })

    it("stands beside the moderation's words only", () => {
      expect(button(createWrapper({ message: fromElfi })).exists()).toBe(true)
      for (const message of [
        { ...fromElfi, userAlias: 'peterl' },
        { ...fromElfi, type: 'HISTORY' },
        { ...fromElfi, type: 'REASSIGNED' },
      ]) {
        expect(button(createWrapper({ message })).exists(), message.type).toBe(false)
      }
    })

    const here = dirname(fileURLToPath(import.meta.url))
    const styleOf = (file) =>
      readFileSync(join(here, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const body = (code, selector) =>
      code
        .match(new RegExp(`\\n${selector}\\s*\\{([^}]*)\\}`))?.[1]
        ?.replace(/\s+/g, ' ')
        .trim()

    /**
     * The gold of the chat's send button, read from there, as every gold button of the chat wears
     * it; white words at 12px, about as high as the name line; and the contact window's focus
     * ring. Comments stripped first, so the explanation beside a rule cannot stand in for it.
     */
    it("wears the chat's gold, small, with the contact window's focus ring, in the stylesheet", () => {
      const own = styleOf('ContributionMessagesListItem.module.scss')
      const send = body(own, '\\.moderator-send')
      const gold = styleOf('../Chat/ChatComposeBar.module.scss').match(
        /\n\.chat-compose-send\s*\{[^}]*\sbackground:\s*(#[0-9a-f]{6});/i,
      )?.[1]

      expect(gold, 'the send button lost its gold').toBeDefined()
      expect(send).toContain(`background: ${gold};`)
      expect(send).toContain('color: #fff;')
      expect(send).toContain('font-size: 12px;')
      expect(body(own, '\\.moderator-send:focus-visible')).toBe(
        body(styleOf('../Contacts/ContactWindow.module.scss'), '\\.send-btn:focus-visible'),
      )
    })

    // Where the name line has no room for it, the button goes under the name; and the date stands
    // half a line lower (Bernd, 30.11.2026), clear of the button there as well.
    it('lets the button go under the name, and keeps half a line before the date, in the stylesheet', () => {
      const head = body(styleOf('ContributionMessagesListItem.module.scss'), '\\.moderator-head')

      expect(head).toMatch(/display:\s*flex;/)
      expect(head).toMatch(/flex-wrap:\s*wrap;/)
      expect(head).toMatch(/margin-bottom:\s*0\.75rem;/)
    })
  })
})
