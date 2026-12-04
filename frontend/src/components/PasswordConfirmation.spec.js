// AI-GENERATED — not an architecture reference
import { flushPromises, mount } from '@vue/test-utils'
import { required } from '@vee-validate/rules'
import { defineRule } from 'vee-validate'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import {
  confirmPassword,
  passwordWindowOpen,
  settlePasswordWindow,
} from '@/composables/usePasswordConfirmation'
import { login } from '@/graphql/mutations'
import { PasswordConfirmation } from './PasswordConfirmation'

defineRule('required', required)

const mutate = vi.fn()
const asked = vi.hoisted(() => ({ document: null, options: null }))
vi.mock('@vue/apollo-composable', () => ({
  useMutation: (document, options) => {
    asked.document = document
    asked.options = options
    return { mutate }
  },
}))
vi.mock('@/store/useWalletStore', () => ({
  useWalletStore: () => ({ email: 'anna@example.org', project: null }),
}))
// The window as its content: shown while open, as BModal does with `lazy`.
vi.mock('bootstrap-vue-next', async (importOriginal) => ({
  ...(await importOriginal()),
  BModal: {
    name: 'BModal',
    props: ['modelValue'],
    template: '<div v-if="modelValue" class="modal-stub"><slot /></div>',
  },
}))

describe('PasswordConfirmation', () => {
  let wrapper
  let answer

  const typeAndConfirm = async (password) => {
    await wrapper.find('#password-input-field').setValue(password)
    await flushPromises()
    await wrapper.find('form').trigger('submit')
    await flushPromises()
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    wrapper = mount(PasswordConfirmation, {
      global: { plugins: [createI18n({ legacy: false, locale: 'en', messages: { en: {} } })] },
    })
    answer = confirmPassword()
    await nextTick()
  })

  afterEach(() => {
    if (passwordWindowOpen.value) settlePasswordWindow(false)
    wrapper.unmount()
  })

  it('signs in again as nobody, with the address of the member and the password typed', async () => {
    mutate.mockResolvedValue({ data: { login: {} } })
    await typeAndConfirm('Aa12345_')

    expect(asked.document).toBe(login)
    expect(asked.options).toEqual({ context: { anonymous: true } })
    expect(mutate).toHaveBeenCalledWith({
      email: 'anna@example.org',
      password: 'Aa12345_',
      project: null,
    })
    await expect(answer).resolves.toBe(true)
    expect(passwordWindowOpen.value).toBe(false)
  })

  it('says so and stays open where the password is wrong', async () => {
    mutate.mockRejectedValue(new Error('No user with this credentials'))
    await typeAndConfirm('wrong')

    expect(wrapper.find('[role="alert"]').text()).toBe('lite.wrong-password')
    expect(passwordWindowOpen.value).toBe(true)
  })

  it('answers no where the member cancels', async () => {
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'form.cancel')
      .trigger('click')

    await expect(answer).resolves.toBe(false)
    expect(mutate).not.toHaveBeenCalled()
  })

  it('is not in the page while closed', async () => {
    settlePasswordWindow(false)
    await nextTick()
    expect(wrapper.find('#password-input-field').exists()).toBe(false)
  })
})
