import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { ValidatedInput } from '@/components/Inputs/ValidatedInput'
import * as yup from 'yup'
import { BFormInvalidFeedback, BFormInput, BFormTextarea, BFormGroup } from 'bootstrap-vue-next'
import { LabeledInput } from '@/components/Inputs/LabeledInput'
import { supportTicketText } from '@/validationSchemas'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key) => key,
    n: (n) => String(n),
  }),
}))

describe('ValidatedInput', () => {
  let wrapper
  const createWrapper = (props = {}) =>
    mount(ValidatedInput, {
      props: {
        label: 'Test Label',
        modelValue: '',
        name: 'testInput',
        rules: yup.string().required().min(3).default(''),
        ...props,
      },
      global: {
        mocks: {
          $t: (key) => key,
          $i18n: {
            locale: 'en',
          },
          $n: (n) => String(n),
        },
        components: {
          BFormInvalidFeedback,
          BFormInput,
          BFormTextarea,
          BFormGroup,
          LabeledInput,
        },
      },
    })

  beforeEach(() => {
    wrapper = createWrapper()
  })

  // The support form's field, with the real rules: a rule that ValidatedInput cannot read draws
  // no field at all, and the form's spec, which mocks this component, would not see it.
  it('draws the field of a support request, and holds it to its words', async () => {
    const field = createWrapper({ rules: supportTicketText, textarea: 'true' })
    expect(field.find('textarea').exists()).toBe(true)
    await field.setProps({ modelValue: '🌸🌸🌸' })
    expect(field.find('textarea').classes()).not.toContain('is-valid')
    await field.setProps({ modelValue: '🌸🌸🌸🌸🌸' })
    expect(field.find('textarea').classes()).toContain('is-valid')
  })

  // Green says that what was entered is right: an optional field left empty holds nothing.
  it('leaves an empty field that may be empty neutral, also after it was left', async () => {
    const field = createWrapper({ rules: yup.string() })
    const input = field.find('input')
    expect(input.classes()).not.toContain('is-valid')
    await input.trigger('blur')
    expect(input.classes()).not.toContain('is-valid')
    expect(input.classes()).not.toContain('is-invalid')
    await field.setProps({ modelValue: 'x' })
    expect(input.classes()).toContain('is-valid')
  })

  it('renders the label and input', () => {
    expect(wrapper.text()).toContain('Test Label')
    const input = wrapper.find('input')
    expect(input.exists()).toBe(true)
  })

  it('starts with neutral validation state', () => {
    const input = wrapper.find('input')
    expect(input.classes()).not.toContain('is-valid')
    expect(input.classes()).not.toContain('is-invalid')
  })

  it('shows green border when value is valid before blur', async () => {
    await wrapper.setProps({ modelValue: 'validInput' })
    await wrapper.vm.$nextTick()
    const input = wrapper.find('input')
    expect(input.classes()).toContain('is-valid')
    expect(input.classes()).not.toContain('is-invalid')
  })

  it('does not show red border before blur even if invalid', async () => {
    await wrapper.setProps({ modelValue: 'a' })
    const input = wrapper.find('input')
    expect(input.classes()).not.toContain('is-invalid')
  })

  it('shows red border and error message after blur when input is invalid', async () => {
    await wrapper.setProps({ modelValue: 'a' })
    const input = wrapper.find('input')
    await input.trigger('blur')
    await wrapper.vm.$nextTick()
    expect(input.classes()).toContain('is-invalid')
    expect(wrapper.text()).toContain('this must be at least 3 characters')
  })

  // Bootstrap shows the message by itself only right behind the field.
  it('shows the message also where something stands around the field', async () => {
    wrapper = createWrapper({
      modelValue: 'a',
      around: (field) => h('div', { class: 'around' }, [h('button'), field]),
    })
    const input = wrapper.find('.around > input')
    const message = wrapper.find('.invalid-feedback')
    expect(wrapper.find('.around').element.contains(message.element)).toBe(false)
    expect(message.classes()).not.toContain('d-block')
    await input.trigger('blur')
    expect(message.classes()).toContain('d-block')
  })

  it('emits update:modelValue on input', async () => {
    const input = wrapper.find('input')
    await input.setValue('hello')
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted()['update:modelValue']).toBeTruthy()
    const [value, name] = wrapper.emitted()['update:modelValue'][0]
    expect(value).toBe('hello')
    expect(name).toBe('testInput')
  })

  // ValidatedInput has no say in the height of a textarea, it only hands the
  // attributes it was given down to LabeledInput. A caller that asks for a taller
  // field has to arrive at the textarea, or the field silently stays as it was.
  describe('textarea height', () => {
    it('stays at the previous fixed height when the caller asks for nothing', () => {
      wrapper = createWrapper({ textarea: 'true' })
      const textarea = wrapper.findComponent(BFormTextarea)
      expect(textarea.props('rows')).toBe(4)
      expect(textarea.props('maxRows')).toBe(4)
    })

    it('passes a larger maximum through to the textarea so the field can grow', () => {
      wrapper = createWrapper({ textarea: 'true', maxRows: 14 })
      const textarea = wrapper.findComponent(BFormTextarea)
      expect(textarea.props('rows')).toBe(4)
      expect(textarea.props('maxRows')).toBe(14)
    })
  })
})
