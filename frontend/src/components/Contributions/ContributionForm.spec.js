import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { useQuery } from '@vue/apollo-composable'
import { suggestedCreationGroup } from '@/graphql/contributions.graphql'
import { ContributionForm } from './ContributionForm'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key) => key,
    d: (date) => date,
    locale: { value: 'en' },
  }),
}))

vi.mock('vee-validate', () => ({
  useForm: vi.fn(() => ({
    values: {},
    meta: { value: { valid: true } },
    resetForm: vi.fn(),
    defineField: vi.fn(() => []),
    setFieldValue: vi.fn(),
  })),
  useField: vi.fn(() => ({
    meta: { value: { valid: true } },
  })),
}))

vi.mock('@vue/apollo-composable', () => ({
  useQuery: vi.fn(() => ({ result: { value: undefined }, loading: { value: false } })),
}))

const global = {
  stubs: ['BForm', 'BFormInput', 'BFormGroup', 'BFormSelect', 'BRow', 'BCol', 'BButton'],
}

describe('ContributionForm', () => {
  let wrapper

  const defaultProps = {
    modelValue: {
      contributionDate: '2024-09-12',
      memo: 'Test memo',
      hours: 2,
      amount: 40,
    },
    maxGddLastMonth: 100,
    maxGddThisMonth: 200,
  }

  const createWrapperWithDate = (date) => {
    return mount(ContributionForm, {
      props: {
        ...defaultProps,
        modelValue: {
          ...defaultProps.modelValue,
          contributionDate: date.toISOString(),
        },
      },
      global,
    })
  }
  const thisMonth = new Date()
  const lastMonth = new Date()
  lastMonth.setMonth(lastMonth.getMonth() - 1, 1)

  beforeEach(() => {
    wrapper = mount(ContributionForm, {
      props: defaultProps,
      global,
    })
  })

  it('renders the form correctly', () => {
    expect(wrapper.find('.contribution-form').exists()).toBe(true)
  })

  // The words of a contribution stand in the community's list: a link to a file has a field of its
  // own, and goes to the thread (ContributionCreate).
  describe('the link to a file', () => {
    const LINK = 'https://www.swisstransfer.com/d/7f3a9c2e'
    const field = () => wrapper.find('input[name="fileLink"]')
    const openHint = () => wrapper.findComponent({ name: 'AttachFile' }).vm.$emit('hint')

    it('has its field once the hint to SwissTransfer was opened, and says who reads it', async () => {
      wrapper = mount(ContributionForm, {
        props: defaultProps,
        global: { mocks: { $i18n: { locale: 'de' } }, stubs: { BModal: true } },
      })
      expect(field().exists()).toBe(false)

      openHint()
      await wrapper.vm.$nextTick()

      expect(field().exists()).toBe(true)
      expect(wrapper.find('[data-test="contribution-attachment-hint"]').text()).toBe(
        'fileTransfer.fieldHint',
      )
    })

    it('is handed up beside the words, not in them', () => {
      wrapper.vm.updateField(LINK, 'fileLink')
      wrapper.vm.submit()

      expect(wrapper.emitted('upsert-contribution')[0][0]).toMatchObject({
        memo: 'Test memo',
        fileLink: LINK,
      })
    })

    it.each([
      ['no link', undefined, false],
      ['an emptied field', '', false],
      ['nothing but space', '  ', false],
      ['a link, with space around it', ` ${LINK} `, false],
      ['words', 'meine Datei', true],
      ['an address without https', 'http://example.org/x', true],
      ['two links', `${LINK} ${LINK}`, true],
    ])('locks the button only for what is no link: %s', (_, link, locked) => {
      wrapper = createWrapperWithDate(thisMonth)
      wrapper.vm.updateField(link, 'fileLink')
      expect(wrapper.vm.disabled).toBe(locked)
    })

    it('is not asked for where a contribution is changed', () => {
      wrapper = mount(ContributionForm, {
        props: { ...defaultProps, modelValue: { ...defaultProps.modelValue, id: 7 } },
        global,
      })
      expect(wrapper.findComponent({ name: 'MessageAttachments' }).exists()).toBe(false)
    })
  })

  describe('a picture', () => {
    const PICTURE = { source: { image: {}, width: 800, height: 600 }, edit: {} }
    const attachments = () => wrapper.findComponent({ name: 'MessageAttachments' })
    const hint = () => wrapper.find('[data-test="contribution-attachment-hint"]')
    const clear = vi.fn()

    beforeEach(() => {
      clear.mockClear()
      wrapper = mount(ContributionForm, {
        props: {
          ...defaultProps,
          modelValue: { ...defaultProps.modelValue, contributionDate: thisMonth.toISOString() },
        },
        global: {
          mocks: { $i18n: { locale: 'de' } },
          stubs: {
            BModal: true,
            MessageAttachments: {
              name: 'MessageAttachments',
              props: ['picture', 'held', 'lastStep'],
              emits: ['update:picture', 'update:opening', 'hint'],
              methods: { clear },
              template: '<div />',
            },
          },
        },
      })
    })

    it('is handed up beside the contribution, and the form says who sees it', async () => {
      expect(hint().exists()).toBe(false)
      await attachments().vm.$emit('update:picture', PICTURE)
      expect(hint().text()).toBe('fileTransfer.fieldHint')

      wrapper.vm.submit()
      const [contribution, picture] = wrapper.emitted('upsert-contribution')[0]
      expect(contribution).not.toHaveProperty('picture')
      expect(picture).toEqual(PICTURE)
    })

    it('goes with "Abbrechen"', async () => {
      await wrapper.find('[data-test="button-cancel"]').trigger('click')
      expect(clear).toHaveBeenCalledTimes(1)
      expect(wrapper.emitted('abort')).toHaveLength(1)
    })

    it('locks the button while it is opened, and stays as it is while the form is sent', async () => {
      expect(wrapper.vm.disabled).toBe(false)
      await attachments().vm.$emit('update:opening', true)
      expect(wrapper.vm.disabled).toBe(true)
      await attachments().vm.$emit('update:opening', false)
      expect(wrapper.vm.disabled).toBe(false)

      wrapper.vm.submit()
      await wrapper.vm.$nextTick()
      expect(attachments().props('held')).toBe(true)
    })
  })

  describe('compute isThisMonth', () => {
    it.each([
      [thisMonth, true, 'should return true for current month'],
      [lastMonth, false, 'should return false for last month'],
      [
        new Date(new Date().setFullYear(new Date().getFullYear() + 1)),
        false,
        'should return false for next year',
      ],
    ])('%s => %s (%s)', (date, expected, desc) => {
      const wrapper = createWrapperWithDate(date)
      expect(wrapper.vm.isThisMonth).toBe(expected)
    })
  })

  describe('noOpenCreations return correct translation key', () => {
    it('if both max gdd are > 0', () => {
      expect(wrapper.vm.noOpenCreation).toBeUndefined()
    })
    describe('if form.date is in last month', () => {
      beforeEach(() => {
        wrapper = createWrapperWithDate(lastMonth)
      })
      it('if max gdd for this month is 0', async () => {
        await wrapper.setProps({
          maxGddThisMonth: 0,
        })
        expect(wrapper.vm.noOpenCreation).toBeUndefined()
      })
      it('if max gdd last month is 0', async () => {
        await wrapper.setProps({
          maxGddLastMonth: 0,
        })
        expect(wrapper.vm.noOpenCreation).toBe('contribution.noOpenCreation.lastMonth')
      })
    })
    describe('if form.date is in this month', () => {
      beforeEach(() => {
        wrapper = createWrapperWithDate(thisMonth)
      })
      it('if max gdd for last month is 0', async () => {
        await wrapper.setProps({
          maxGddLastMonth: 0,
        })
        expect(wrapper.vm.noOpenCreation).toBeUndefined()
      })
      it('if max gdd this month is 0', async () => {
        await wrapper.setProps({
          maxGddThisMonth: 0,
        })
        expect(wrapper.vm.noOpenCreation).toBe('contribution.noOpenCreation.thisMonth')
      })
    })
    it('if max gdd is 0 for both months', async () => {
      await wrapper.setProps({
        maxGddThisMonth: 0,
        maxGddLastMonth: 0,
      })
      expect(wrapper.vm.noOpenCreation).toBe('contribution.noOpenCreation.allMonth')
    })
  })

  it('computes disabled correctly', async () => {
    expect(wrapper.vm.disabled).toBe(true)

    wrapper = createWrapperWithDate(thisMonth)

    wrapper.vm.form.amount = 100

    expect(wrapper.vm.disabled).toBe(false)
  })

  // A failed submission used to leave the button locked: nothing set `submitted` back.
  it('frees the button again when the parent says the submission failed', () => {
    wrapper = createWrapperWithDate(thisMonth)
    wrapper.vm.form.amount = 100

    wrapper.vm.submit()
    expect(wrapper.vm.disabled).toBe(true)

    wrapper.vm.reset()
    expect(wrapper.vm.disabled).toBe(false)
  })

  it('updates amount when hours change', async () => {
    wrapper = mount(ContributionForm, {
      props: defaultProps,
      global: {
        stubs: ['BForm', 'BFormInput', 'BRow', 'BCol', 'BButton'],
      },
    })

    await wrapper.vm.$nextTick()

    // Simulate changing hours
    wrapper.vm.updateField(3, 'hours')

    expect(wrapper.vm.form.amount).toBe('60.00')
  })

  it.each([
    ['an emptied field', ''],
    ['words', 'zwei'],
    ['none at all', '0'],
  ])('is worth nothing where there are no hours: %s', (_, hours) => {
    wrapper.vm.updateField('2,5', 'hours')
    expect(wrapper.vm.form.amount).toBe('50.00')
    wrapper.vm.updateField(hours, 'hours')
    expect(wrapper.vm.form.amount).toBe('0')
  })

  it('emits upsert-contribution event on submit for existing contribution', async () => {
    const existingContribution = {
      ...defaultProps.modelValue,
      id: '123',
    }

    wrapper = mount(ContributionForm, {
      props: {
        ...defaultProps,
        modelValue: existingContribution,
      },
      global: {
        stubs: ['BForm', 'BFormInput', 'BRow', 'BCol', 'BButton'],
      },
    })

    await wrapper.vm.$nextTick()

    wrapper.vm.submit()

    expect(wrapper.emitted('upsert-contribution')).toBeTruthy()
    expect(wrapper.emitted('upsert-contribution')[0][0]).toEqual(
      expect.objectContaining({
        id: '123',
      }),
    )
  })

  it('emits upsert-contribution event on submit for new contribution', async () => {
    wrapper.vm.submit()

    expect(wrapper.emitted('upsert-contribution')).toBeTruthy()
  })

  // The group field is pre-filled with what the member last said themselves — derived in
  // the backend from their own history, so there is no stored "main group" to go stale.
  describe('group pre-fill', () => {
    const withSuggestion = (id) => {
      vi.mocked(useQuery).mockImplementation((query) => {
        if (query === suggestedCreationGroup) {
          return {
            result: ref(id ? { suggestedCreationGroup: { id, tag: 'feuerwehr', name: null } } : {}),
            loading: ref(false),
          }
        }
        return { result: ref(undefined), loading: ref(false) }
      })
    }

    const mountWith = (modelValue = {}) =>
      mount(ContributionForm, {
        props: { ...defaultProps, modelValue: { ...defaultProps.modelValue, ...modelValue } },
        global,
      })

    it('pre-fills the suggested group', () => {
      withSuggestion(1)
      expect(mountWith().vm.selectedCreationGroup).toBe(1)
    })

    it('asks the server for the suggestion instead of trusting the cache', () => {
      // Submitting swaps this form out for the success screen, so coming back mounts a
      // fresh one. With the default cache-first policy that fresh form is handed the
      // answer from BEFORE the submission — which is what put the old group back after
      // someone had just switched to "no group". Only the policy can be asserted here;
      // a component test has no Apollo cache to go stale.
      withSuggestion(1)
      mountWith()
      expect(useQuery).toHaveBeenCalledWith(
        suggestedCreationGroup,
        expect.anything(),
        expect.objectContaining({ fetchPolicy: 'no-cache' }),
      )
    })

    it('leaves the field empty when there is nothing to suggest', () => {
      // Also the deliberate "no group" case: the backend answers with nothing, and the
      // field must not fall back to some earlier group.
      withSuggestion(null)
      expect(mountWith().vm.selectedCreationGroup).toBe(null)
    })

    it('does not overwrite a group that is already chosen', () => {
      withSuggestion(1)
      expect(mountWith({ creationGroupIds: [2] }).vm.selectedCreationGroup).toBe(2)
    })

    it('does not pre-fill when an existing contribution is edited', () => {
      // Editing must not silently move a contribution into another group.
      withSuggestion(1)
      expect(mountWith({ id: '123' }).vm.selectedCreationGroup).toBe(null)
    })
  })
})
