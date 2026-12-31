import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { useQuery } from '@vue/apollo-composable'
import { contributionImage, suggestedCreationGroup } from '@/graphql/contributions.graphql'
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

const { mockQuery, mockBeginWith } = vi.hoisted(() => ({
  mockQuery: vi.fn(),
  mockBeginWith: vi.fn(),
}))
vi.mock('@vue/apollo-composable', () => ({
  useApolloClient: () => ({ resolveClient: () => ({ query: mockQuery }) }),
  useQuery: vi.fn(() => ({ result: { value: undefined }, loading: { value: false } })),
}))
// what is attached has a spec of its own (useAttachments); here it matters what it begins with
vi.mock('@/composables/useAttachments', async (original) => {
  const { useAttachments } = await original()
  return { useAttachments: () => ({ ...useAttachments(), beginWith: mockBeginWith }) }
})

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

  // The words of a contribution stand in the community's list: a picture and a link to files go
  // beside them.
  describe('what is attached', () => {
    const LINK = 'https://www.swisstransfer.com/d/7f3a9c2e'
    const PICTURE = { source: { image: {}, width: 800, height: 600 }, edit: {} }
    const component = () => wrapper.findComponent({ name: 'MessageAttachments' })
    const attached = () => component().props('attachments')
    const hint = () => wrapper.find('[data-test="contribution-attachment-hint"]')
    const mountForm = (modelValue = {}, attachTo = undefined) =>
      mount(ContributionForm, {
        attachTo,
        props: {
          ...defaultProps,
          modelValue: {
            ...defaultProps.modelValue,
            contributionDate: thisMonth.toISOString(),
            ...modelValue,
          },
        },
        global: { mocks: { $i18n: { locale: 'de' } }, stubs: { BModal: true } },
      })

    beforeEach(() => {
      mockBeginWith.mockClear()
      wrapper = mountForm()
    })

    it.each([
      ['a picture', () => (attached().picture.value = PICTURE)],
      ['the field for a link', () => (attached().fileLinkShown.value = true)],
    ])('is said to be for the member and the moderation alone, with %s', async (_, attach) => {
      expect(hint().exists()).toBe(false)
      attach()
      await wrapper.vm.$nextTick()
      expect(hint().text()).toBe('fileTransfer.fieldHint')
    })

    it('is handed up beside the contribution, not in its words', async () => {
      attached().fileLink.value = LINK
      wrapper.vm.submit()
      const [contribution, input] = wrapper.emitted('upsert-contribution')[0]
      expect(contribution).toMatchObject({ memo: 'Test memo' })
      expect(contribution).not.toHaveProperty('fileLink')
      expect(await input()).toEqual({ fileLink: LINK, image: undefined })
    })

    it('goes with "Abbrechen"', async () => {
      attached().fileLink.value = LINK
      await wrapper.find('[data-test="button-cancel"]').trigger('click')
      expect(attached().fileLink.value).toBe('')
      expect(wrapper.emitted('abort')).toHaveLength(1)
    })

    it('goes with "Abbrechen", and so does all that was typed', async () => {
      wrapper = mountForm(
        { contributionDate: undefined, memo: '', hours: '', amount: '0' },
        document.body,
      )
      const today = thisMonth.toISOString().slice(0, 10)
      await wrapper.find('[name="contributionDate"]').setValue(today)
      await wrapper.find('[name="memo"]').setValue('Beete gegossen')
      await wrapper.find('[name="hours"]').setValue('5')
      expect(wrapper.vm.disabled).toBe(false)
      const cancel = wrapper.find('[data-test="button-cancel"]')
      cancel.element.focus()
      await cancel.trigger('click')
      expect(wrapper.vm.form).toMatchObject({ memo: '', hours: '', amount: '0' })
      expect(wrapper.vm.form.contributionDate).toBeUndefined()
      expect(wrapper.vm.disabled).toBe(true)
      const values = ['contributionDate', 'memo', 'hours', 'amount'].map(
        (name) => wrapper.find(`[name="${name}"]`).element.value,
      )
      expect(values).toEqual(['', '', '', '0'])
      // the keyboard stays where it is
      expect(document.activeElement).toBe(cancel.element)
      wrapper.unmount()
    })

    it('locks the button while it may not go, and stays as it is while the form is sent', async () => {
      expect(wrapper.vm.disabled).toBe(false)
      attached().opening.value = true
      expect(wrapper.vm.disabled).toBe(true)
      attached().opening.value = false
      attached().fileLink.value = 'meine Datei'
      expect(wrapper.vm.disabled).toBe(true)
      attached().fileLink.value = LINK
      expect(wrapper.vm.disabled).toBe(false)

      wrapper.vm.submit()
      await wrapper.vm.$nextTick()
      expect(component().props('held')).toBe(true)
    })

    it('begins with what a contribution to change has, and with nothing for a new one', async () => {
      expect(mockBeginWith).not.toHaveBeenCalled()
      const image = { imageUuid: 'picture-1', width: 800, height: 600 }
      wrapper = mountForm({ id: 7, fileLink: LINK, image })
      const [has, load] = mockBeginWith.mock.calls[0]
      expect(has).toMatchObject({ fileLink: LINK, image })
      mockQuery.mockResolvedValue({ data: { contributionImage: 'c3RvcmVk' } })
      expect(await load('picture-1')).toBe('c3RvcmVk')
      expect(mockQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          query: contributionImage,
          variables: { imageUuid: 'picture-1' },
        }),
      )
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
