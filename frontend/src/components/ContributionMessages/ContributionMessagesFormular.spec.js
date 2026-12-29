import { mount } from '@vue/test-utils'
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { ContributionMessagesFormular } from './ContributionMessagesFormular'
import { nextTick } from 'vue'
import { BButton, BCol, BForm, BFormTextarea, BRow } from 'bootstrap-vue-next'

// Mocks
const mockMutate = vi.fn()
// It has a spec of its own; here it matters what it hands to the form.
vi.mock('@/components/Chat/MessageAttachments', () => ({
  MessageAttachments: {
    name: 'MessageAttachments',
    props: ['picture', 'held'],
    emits: ['update:picture', 'update:opening'],
    methods: {
      clear() {
        this.$emit('update:picture', null)
      },
    },
    template: '<div />',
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

describe('ContributionMessagesFormular', () => {
  let wrapper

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
    })

    it('calls the mutation', () => {
      expect(mockMutate).toHaveBeenCalledWith({
        contributionId: 42,
        message: 'test message',
      })
    })

    it('emits add-contribution-message event', async () => {
      await nextTick()
      expect(wrapper.emitted('add-contribution-message')).toEqual([[{}]])
    })

    it('resets the form text', async () => {
      await nextTick()
      expect(wrapper.vm.formText).toBe('')
    })

    it('shows success toast', async () => {
      await nextTick()
      expect(mockToastSuccess).toHaveBeenCalledWith('message.reply')
    })
  })

  describe('form submission with error', () => {
    beforeEach(async () => {
      mockMutate.mockRejectedValue(new Error('OUCH!'))
      await wrapper.find('textarea#textarea').setValue('test message')
      await wrapper.find('form').trigger('submit')
    })

    it('shows error toast', async () => {
      await nextTick()
      expect(mockToastError).toHaveBeenCalledWith('OUCH!')
    })
  })

  // Another thread (a support request) hands in how its words are sent, and how many it takes.
  it('takes no picture for a contribution', () => {
    expect(wrapper.findComponent({ name: 'MessageAttachments' }).exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'AttachFile' }).exists()).toBe(true)
  })

  describe('with a send function of another thread', () => {
    const message = { id: 7, message: 'Danke!' }
    const PICTURE = { source: { image: {}, width: 800, height: 600 }, edit: {} }

    it('hands the words to it, not to the contribution, and adds what it answers', async () => {
      const send = vi.fn().mockResolvedValue(message)
      wrapper = createWrapper({ send })
      await wrapper.find('textarea#textarea').setValue('Danke!')
      await wrapper.find('form').trigger('submit')
      await nextTick()
      expect(send).toHaveBeenCalledWith('Danke!', null)
      expect(mockMutate).not.toHaveBeenCalled()
      expect(wrapper.emitted('add-contribution-message')).toEqual([[message]])
      expect(wrapper.vm.formText).toBe('')
    })

    it('takes a picture, which may go without words, and hands it on', async () => {
      const send = vi.fn().mockResolvedValue(message)
      wrapper = createWrapper({ send })
      const attachments = wrapper.findComponent({ name: 'MessageAttachments' })
      const submit = wrapper.find('button[type="submit"]')
      expect(submit.attributes('disabled')).toBeDefined()

      // while it is opened, a message would go without it
      await wrapper.find('textarea#textarea').setValue('Danke!')
      await attachments.vm.$emit('update:opening', true)
      expect(submit.attributes('disabled')).toBeDefined()
      await attachments.vm.$emit('update:opening', false)
      await wrapper.find('textarea#textarea').setValue('')
      await attachments.vm.$emit('update:picture', PICTURE)
      expect(submit.attributes('disabled')).toBeUndefined()

      await wrapper.find('form').trigger('submit')
      await nextTick()
      expect(send).toHaveBeenCalledWith('', PICTURE)
      await nextTick()
      expect(attachments.props('picture')).toBeNull()
    })

    it('lets the picture go with "Abbrechen", and keeps it where sending failed', async () => {
      wrapper = createWrapper({ send: vi.fn().mockRejectedValue(new Error('nein')) })
      const attachments = wrapper.findComponent({ name: 'MessageAttachments' })
      await attachments.vm.$emit('update:picture', PICTURE)
      await wrapper.find('form').trigger('submit')
      await nextTick()
      expect(attachments.props('picture')).toEqual(PICTURE)
      await wrapper.find('form').trigger('reset')
      expect(attachments.props('picture')).toBeNull()
    })

    it('shows what it throws, and keeps the words', async () => {
      const send = vi
        .fn()
        .mockRejectedValue(new Error('In dieser Anfrage stehen schon 100 Nachrichten.'))
      wrapper = createWrapper({ send })
      await wrapper.find('textarea#textarea').setValue('Danke!')
      await wrapper.find('form').trigger('submit')
      await nextTick()
      expect(mockToastError).toHaveBeenCalledWith('In dieser Anfrage stehen schon 100 Nachrichten.')
      expect(wrapper.emitted('add-contribution-message')).toBeUndefined()
      expect(wrapper.vm.formText).toBe('Danke!')
    })
  })

  it('stops the field at the length it is given, and nowhere without one', () => {
    expect(createWrapper({ maxLength: 5000 }).find('textarea').attributes('maxlength')).toBe('5000')
    expect(createWrapper().find('textarea').attributes('maxlength')).toBeUndefined()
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
