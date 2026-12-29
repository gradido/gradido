// AI-GENERATED — not an architecture reference
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { AttachFile } from './AttachFile'

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key) => key }) }))

describe('AttachFile', () => {
  const mountButton = (props = {}) =>
    mount(AttachFile, { props, global: { stubs: { BModal: true } } })
  const hint = (wrapper) => wrapper.findComponent({ name: 'ChatFileHint' })

  it('opens the hint to SwissTransfer, says so, and does not send the form it stands in', async () => {
    const wrapper = mountButton()
    const button = wrapper.find('[data-test="attach-file"]')
    expect(button.attributes('type')).toBe('button')
    expect(button.text()).toBe('fileTransfer.attach')
    expect(hint(wrapper).props('modelValue')).toBe(false)

    await button.trigger('click')

    expect(hint(wrapper).props('modelValue')).toBe(true)
    expect(wrapper.emitted('hint')).toHaveLength(1)
  })

  it('leads into the words of the field, or where it is told', () => {
    expect(hint(mountButton()).props('lastStep')).toBe('fileTransfer.stepText')
    expect(hint(mountButton({ lastStep: 'dorthin' })).props('lastStep')).toBe('dorthin')
  })
})
