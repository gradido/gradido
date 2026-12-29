// AI-GENERATED — not an architecture reference
import { useQuery } from '@vue/apollo-composable'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createContributionMessage } from '@/graphql/mutations.js'
import { encodeChatImage } from '@/utils/chatImage'
import { ContributionCreate } from './ContributionCreate'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key) => key, d: (date) => String(date) }),
}))

const { mockMutate, mockMessage, mockToastError, mockReset, mockRefetch } = vi.hoisted(() => ({
  mockMutate: vi.fn(),
  mockMessage: vi.fn(),
  mockToastError: vi.fn(),
  mockReset: vi.fn(),
  mockRefetch: vi.fn(),
}))
const SMALL = { data: 'c21hbGw=', width: 800, height: 600 }
vi.mock('@/utils/chatImage', async (importOriginal) => ({
  ...(await importOriginal()),
  encodeChatImage: vi.fn(async () => SMALL),
}))
vi.mock('@vue/apollo-composable', () => ({
  useQuery: vi.fn(),
  useMutation: (document) => ({
    mutate: document === createContributionMessage ? mockMessage : mockMutate,
  }),
}))

vi.mock('@/composables/useToast', () => ({
  useAppToast: () => ({ toastError: mockToastError, toastSuccess: vi.fn() }),
}))

// The form has its own spec; here only what it is told matters.
vi.mock('@/components/Contributions/ContributionForm', () => ({
  ContributionForm: {
    name: 'ContributionForm',
    props: ['modelValue', 'maxGddLastMonth', 'maxGddThisMonth'],
    template: '<form />',
    methods: { reset: mockReset },
  },
}))

const CONTRIBUTION = {
  contributionDate: '2026-11-03',
  memo: 'Gartenarbeit',
  hours: '2',
  amount: '40',
}

describe('ContributionCreate', () => {
  let wrapper

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useQuery).mockReturnValue({
      result: ref({ openCreations: [{ amount: '0' }, { amount: '700' }, { amount: '900' }] }),
      refetch: mockRefetch,
    })
    // The success screen (SuccessMessage.vue) still reads $t from the template.
    wrapper = mount(ContributionCreate, { global: { mocks: { $t: (key) => key } } })
  })

  const submit = (contribution = CONTRIBUTION, picture = null) =>
    wrapper
      .findComponent({ name: 'ContributionForm' })
      .vm.$emit('upsert-contribution', contribution, picture)

  it('hands the form the open amounts of both months', () => {
    const form = wrapper.findComponent({ name: 'ContributionForm' })
    expect(form.props('maxGddLastMonth')).toBe(700)
    expect(form.props('maxGddThisMonth')).toBe(900)
  })

  it('begins a new contribution with no hours, worth nothing', () => {
    const form = wrapper.findComponent({ name: 'ContributionForm' })
    expect(form.props('modelValue')).toMatchObject({ hours: '', amount: '0' })
  })

  it('swaps the form for the success screen once the contribution is accepted', async () => {
    mockMutate.mockResolvedValueOnce({})
    submit()
    await flushPromises()

    expect(mockMutate).toHaveBeenCalledWith(CONTRIBUTION)
    expect(mockRefetch).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-test="success-message"]').exists()).toBe(true)
    expect(mockReset).not.toHaveBeenCalled()
    expect(mockMessage).not.toHaveBeenCalled()
  })

  // Filed is filed: the form must not come back and send it a second time.
  it('shows the success screen also where the open hours cannot be read anew', async () => {
    mockMutate.mockResolvedValueOnce({})
    mockRefetch.mockRejectedValueOnce(new Error('offline'))
    submit()
    await flushPromises()

    expect(mockToastError).toHaveBeenCalledWith('offline')
    expect(wrapper.find('[data-test="success-message"]').exists()).toBe(true)
    expect(mockReset).not.toHaveBeenCalled()
  })

  // The words of a contribution stand in the community's list, the thread is the member's and the
  // moderation's: the link to a file goes there, as its first message.
  describe('with a link to a file', () => {
    const LINK = 'https://www.swisstransfer.com/d/7f3a9c2e'

    beforeEach(() => {
      mockMutate.mockResolvedValueOnce({ data: { createContribution: { id: 12 } } })
    })

    it('files the contribution without it, and sends it as the first message', async () => {
      mockMessage.mockResolvedValueOnce({})
      submit({ ...CONTRIBUTION, fileLink: ` ${LINK} ` })
      await flushPromises()

      expect(mockMutate).toHaveBeenCalledWith(CONTRIBUTION)
      expect(mockMessage).toHaveBeenCalledWith({ contributionId: 12, message: LINK, image: null })
      expect(mockToastError).not.toHaveBeenCalled()
      expect(wrapper.find('[data-test="success-message"]').exists()).toBe(true)
    })

    it('sends no message for a field left empty', async () => {
      submit({ ...CONTRIBUTION, fileLink: '  ' })
      await flushPromises()

      expect(mockMessage).not.toHaveBeenCalled()
      expect(wrapper.find('[data-test="success-message"]').exists()).toBe(true)
    })

    // The contribution is filed: the form must not come back and send it a second time.
    it('says so where the message fails, and does not offer the contribution again', async () => {
      mockMessage.mockRejectedValueOnce(new Error('offline'))
      submit({ ...CONTRIBUTION, fileLink: LINK })
      await flushPromises()

      expect(mockToastError).toHaveBeenCalledWith('fileTransfer.notAttached')
      expect(wrapper.find('[data-test="success-message"]').exists()).toBe(true)
      expect(mockReset).not.toHaveBeenCalled()
    })
  })

  describe('with a picture', () => {
    const PICTURE = { source: { image: {}, width: 800, height: 600 }, edit: {} }

    it('sends it as the first message, without words where there is no link', async () => {
      mockMutate.mockResolvedValueOnce({ data: { createContribution: { id: 12 } } })
      mockMessage.mockResolvedValueOnce({})
      submit(CONTRIBUTION, PICTURE)
      await flushPromises()

      expect(mockMutate).toHaveBeenCalledWith(CONTRIBUTION)
      expect(mockMessage).toHaveBeenCalledWith({ contributionId: 12, message: '', image: SMALL })
      expect(wrapper.find('[data-test="success-message"]').exists()).toBe(true)
    })

    it('files no contribution where it cannot be made small, and says why', async () => {
      encodeChatImage.mockRejectedValueOnce(
        Object.assign(new Error('too large'), { problem: 'NOT_SMALL_ENOUGH' }),
      )
      submit(CONTRIBUTION, PICTURE)
      await flushPromises()

      expect(mockMutate).not.toHaveBeenCalled()
      expect(mockToastError).toHaveBeenCalledWith('chatThread.imageTooBig')
      expect(mockReset).toHaveBeenCalledTimes(1)
    })
  })

  // The form locks its button on submit; a refused contribution has to unlock it for a second try.
  it('keeps the form and frees it again when the contribution is refused', async () => {
    mockMutate.mockRejectedValueOnce(new Error('refused'))
    submit()
    await flushPromises()

    expect(wrapper.findComponent({ name: 'ContributionForm' }).exists()).toBe(true)
    expect(mockReset).toHaveBeenCalledTimes(1)
  })
})
