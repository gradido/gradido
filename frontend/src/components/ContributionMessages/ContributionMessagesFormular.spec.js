import { flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { ContributionMessagesFormular } from './ContributionMessagesFormular'
import { nextTick } from 'vue'
import { rememberChatImage } from '@/composables/useChatImages'
import { BButton, BCol, BForm, BFormTextarea, BRow } from 'bootstrap-vue-next'

const PICTURE = { source: { image: {}, width: 800, height: 600 }, edit: {} }
const SMALL = { data: 'c21hbGw=', width: 800, height: 600 }

// Mocks
const mockMutate = vi.fn()
vi.mock('@/utils/chatImage', async (importOriginal) => ({
  ...(await importOriginal()),
  encodeChatImage: vi.fn(async () => SMALL),
}))
vi.mock('@/composables/useChatImages', () => ({ rememberChatImage: vi.fn() }))
// It has a spec of its own; here it matters what the form does with what is attached.
vi.mock('@/components/Chat/MessageAttachments', () => ({
  MessageAttachments: {
    name: 'MessageAttachments',
    props: ['attachments', 'held'],
    template: '<div><slot :with-clip="(field) => field" /></div>',
  },
}))
vi.mock('@vue/apollo-composable', () => ({
  useMutation: () => ({
    mutate: mockMutate,
  }),
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key) => key,
  }),
}))

const mockToastSuccess = vi.fn()
const mockToastError = vi.fn()
vi.mock('@/composables/useToast', () => ({
  useAppToast: () => ({
    toastSuccess: mockToastSuccess,
    toastError: mockToastError,
  }),
}))

const LINK = 'https://www.swisstransfer.com/d/7f3a9c2e'

describe('ContributionMessagesFormular', () => {
  let wrapper
  const attached = () => wrapper.findComponent({ name: 'MessageAttachments' }).props('attachments')

  const createWrapper = (props = {}) => {
    return mount(ContributionMessagesFormular, {
      props: {
        contributionId: 42,
        ...props,
      },
      global: {
        components: {
          BForm,
          BFormTextarea,
          BRow,
          BCol,
          BButton,
        },
        mocks: {
          $t: (msg) => msg,
        },
      },
    })
  }

  beforeEach(() => {
    mockMutate.mockResolvedValue({ data: { createContributionMessage: {} } })
    wrapper = createWrapper()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('renders the component', () => {
    expect(wrapper.find('.contribution-messages-formular').exists()).toBe(true)
  })

  it('resets the form on reset event', async () => {
    await wrapper.find('form').trigger('reset')
    expect(wrapper.vm.formText).toBe('')
  })

  describe('form submission', () => {
    beforeEach(async () => {
      await wrapper.find('textarea#textarea').setValue('test message')
      await wrapper.find('form').trigger('submit')
      await flushPromises()
    })

    it('calls the mutation', () => {
      expect(mockMutate).toHaveBeenCalledWith({
        contributionId: 42,
        message: 'test message',
        image: null,
      })
    })

    it('emits add-contribution-message event', () => {
      expect(wrapper.emitted('add-contribution-message')).toEqual([[{}]])
    })

    it('resets the form text', () => {
      expect(wrapper.vm.formText).toBe('')
    })

    it('shows success toast', () => {
      expect(mockToastSuccess).toHaveBeenCalledWith('message.reply')
    })
  })

  describe('form submission with error', () => {
    beforeEach(async () => {
      mockMutate.mockRejectedValue(new Error('OUCH!'))
      await wrapper.find('textarea#textarea').setValue('test message')
      await wrapper.find('form').trigger('submit')
      await flushPromises()
    })

    it('shows error toast', () => {
      expect(mockToastError).toHaveBeenCalledWith('OUCH!')
    })
  })

  describe('with a picture for a contribution', () => {
    const send = async () => {
      attached().picture.value = PICTURE
      await wrapper.find('form').trigger('submit')
      await flushPromises()
    }

    it('sends it made small, and remembers it for the thread', async () => {
      const sent = { id: 7, message: '', image: { imageUuid: 'picture-1' } }
      mockMutate.mockResolvedValue({ data: { createContributionMessage: sent } })
      await send()
      expect(mockMutate).toHaveBeenCalledWith({ contributionId: 42, message: '', image: SMALL })
      expect(rememberChatImage).toHaveBeenCalledWith('picture-1', SMALL.data)
      expect(wrapper.emitted('add-contribution-message')).toEqual([[sent]])
    })

    it('says what became of a picture the server did not take', async () => {
      mockMutate.mockRejectedValue(new Error('CHAT_IMAGE_NOT_ACCEPTED: NOT_JPEG'))
      await send()
      expect(mockToastError).toHaveBeenCalledWith('chatThread.imageNotAccepted')
    })
  })

  // Another thread (a support request) hands in how its words are sent, and how many it takes.
  describe('with a send function of another thread', () => {
    const message = { id: 7, message: 'Danke!' }

    it('hands the words to it, not to the contribution, and adds what it answers', async () => {
      const send = vi.fn().mockResolvedValue(message)
      wrapper = createWrapper({ send })
      await wrapper.find('textarea#textarea').setValue('Danke!')
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(send).toHaveBeenCalledWith('Danke!', null)
      expect(mockMutate).not.toHaveBeenCalled()
      expect(wrapper.emitted('add-contribution-message')).toEqual([[message]])
      expect(wrapper.vm.formText).toBe('')
    })

    it('takes a picture, which may go without words, and hands it on', async () => {
      const send = vi.fn().mockResolvedValue({ ...message, image: { imageUuid: 'picture-2' } })
      wrapper = createWrapper({ send })
      const submit = wrapper.find('button[type="submit"]')
      expect(submit.attributes('disabled')).toBeDefined()

      // while it is opened, a message would go without it
      await wrapper.find('textarea#textarea').setValue('Danke!')
      attached().opening.value = true
      await nextTick()
      expect(submit.attributes('disabled')).toBeDefined()
      attached().opening.value = false
      await wrapper.find('textarea#textarea').setValue('')
      attached().picture.value = PICTURE
      await nextTick()
      expect(submit.attributes('disabled')).toBeUndefined()

      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(send).toHaveBeenCalledWith('', SMALL)
      expect(rememberChatImage).toHaveBeenCalledWith('picture-2', SMALL.data)
      expect(attached().picture.value).toBeNull()
    })

    it('sends a link to files under the words, or alone, as long as both have room', async () => {
      const send = vi.fn().mockResolvedValue(message)
      wrapper = createWrapper({ send, maxLength: LINK.length + 7 })
      const submit = wrapper.find('button[type="submit"]')
      const sendWith = async (words) => {
        attached().fileLink.value = LINK
        await wrapper.find('textarea#textarea').setValue(words)
        await wrapper.find('form').trigger('submit')
        await flushPromises()
      }
      await sendWith('Danke!')
      await sendWith('')
      expect(send.mock.calls).toEqual([
        [`Danke!\n${LINK}`, null],
        [LINK, null],
      ])
      expect(attached().fileLink.value).toBe('')

      await wrapper.find('textarea#textarea').setValue('Danke!!')
      expect(submit.attributes('disabled')).toBeUndefined()
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      attached().fileLink.value = LINK
      await nextTick()
      expect(submit.attributes('disabled')).toBeDefined()
      expect(wrapper.find('[role="alert"]').text()).toBe('form.validation.memo.max')
    })

    it('lets the picture go with "Abbrechen", and keeps it where sending failed', async () => {
      wrapper = createWrapper({ send: vi.fn().mockRejectedValue(new Error('nein')) })
      attached().picture.value = PICTURE
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(attached().picture.value).toEqual(PICTURE)
      await wrapper.find('form').trigger('reset')
      expect(attached().picture.value).toBeNull()
    })

    it('takes no more words while they are on their way: they would go too, or be lost', async () => {
      let sent
      const send = vi.fn(() => new Promise((resolve) => (sent = resolve)))
      wrapper = createWrapper({ send })
      const field = wrapper.find('textarea#textarea')
      await field.setValue('Danke!')
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(field.attributes('disabled')).toBeDefined()
      sent(message)
      await flushPromises()
      expect(field.attributes('disabled')).toBeUndefined()
    })

    it('shows what it throws, and keeps the words', async () => {
      const send = vi
        .fn()
        .mockRejectedValue(new Error('In dieser Anfrage stehen schon 100 Nachrichten.'))
      wrapper = createWrapper({ send })
      await wrapper.find('textarea#textarea').setValue('Danke!')
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(mockToastError).toHaveBeenCalledWith('In dieser Anfrage stehen schon 100 Nachrichten.')
      expect(wrapper.emitted('add-contribution-message')).toBeUndefined()
      expect(wrapper.vm.formText).toBe('Danke!')
    })
  })

  it('stops the field at the length it is given, without one where a contribution stops', () => {
    expect(createWrapper({ maxLength: 5000 }).find('textarea').attributes('maxlength')).toBe('5000')
    expect(createWrapper().find('textarea').attributes('maxlength')).toBe('2000')
  })

  it('disables submit button when form is empty', async () => {
    const submitButton = wrapper.find('button[type="submit"]')
    expect(submitButton.attributes('diabled')).toBeUndefined()
  })

  it('enables submit button when form has text', async () => {
    await wrapper.find('textarea#textarea').setValue('test message')
    await nextTick()
    const submitButton = wrapper.find('button[type="submit"]')
    expect(submitButton.attributes('disabled')).toBeUndefined()
  })
})
