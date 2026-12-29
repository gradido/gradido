// AI-GENERATED — not an architecture reference
import { useQuery } from '@vue/apollo-composable'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { ContributionCreate } from './ContributionCreate'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key) => key, d: (date) => String(date) }),
}))

const { mockMutate, mockToastError, mockReset, mockRefetch } = vi.hoisted(() => ({
  mockMutate: vi.fn(),
  mockToastError: vi.fn(),
  mockReset: vi.fn(),
  mockRefetch: vi.fn(),
}))
vi.mock('@vue/apollo-composable', () => ({
  useQuery: vi.fn(),
  useMutation: () => ({ mutate: mockMutate }),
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

  const NOTHING = { fileLink: null, image: undefined }
  const submit = (attached = async () => NOTHING) =>
    wrapper
      .findComponent({ name: 'ContributionForm' })
      .vm.$emit('upsert-contribution', CONTRIBUTION, attached)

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

    expect(mockMutate).toHaveBeenCalledWith({ ...CONTRIBUTION, ...NOTHING })
    expect(mockRefetch).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-test="success-message"]').exists()).toBe(true)
    expect(mockReset).not.toHaveBeenCalled()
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

  it('files the link to files and the picture with the contribution, beside its words', async () => {
    const attached = {
      fileLink: 'https://www.swisstransfer.com/d/7f3a9c2e',
      image: { data: 'c21hbGw=', width: 800, height: 600 },
    }
    mockMutate.mockResolvedValueOnce({})
    submit(async () => attached)
    await flushPromises()

    expect(mockMutate.mock.calls).toEqual([[{ ...CONTRIBUTION, ...attached }]])
    expect(wrapper.find('[data-test="success-message"]').exists()).toBe(true)
  })

  it('files nothing where the picture cannot be made small, and says why', async () => {
    submit(async () => {
      throw Object.assign(new Error('too large'), { problem: 'NOT_SMALL_ENOUGH' })
    })
    await flushPromises()

    expect(mockMutate).not.toHaveBeenCalled()
    expect(mockToastError).toHaveBeenCalledWith('chatThread.imageTooBig')
    expect(mockReset).toHaveBeenCalledTimes(1)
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
