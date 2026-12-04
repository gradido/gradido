// AI-GENERATED — not an architecture reference
import { flushPromises, mount } from '@vue/test-utils'
import { required } from '@vee-validate/rules'
import { defineRule } from 'vee-validate'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, reactive } from 'vue'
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
// the member signed in, reactive as the store is: a test may sign somebody else in
const signedIn = vi.hoisted(() => ({ store: null }))
vi.mock('@/store/useWalletStore', () => ({
  useWalletStore: () => signedIn.store,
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
    signedIn.store = reactive({
      email: 'anna@example.org',
      project: null,
      gradidoID: 'aaaa-anna',
      communityUuid: 'home',
    })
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
    expect(asked.options).toEqual({ context: { anonymous: true, confirmsPassword: true } })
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

  // The member sent a password, closed the window before the answer came, and another question
  // opened a new one: the late answer is no answer to that one.
  describe('where the window was closed before the answer came, and another one opened', () => {
    const sentThenClosed = async (late) => {
      let release
      mutate.mockReturnValue(new Promise((resolve, reject) => (release = { resolve, reject })))
      await wrapper.find('#password-input-field').setValue('Aa12345_')
      await flushPromises()
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(mutate).toHaveBeenCalledTimes(1)
      settlePasswordWindow(false)
      const next = confirmPassword()
      await nextTick()
      late(release)
      await flushPromises()
      // wrapped: an async function hands on a promise it returns, and waits for it
      return { next }
    }

    it('does not confirm the new window', async () => {
      const { next } = await sentThenClosed((release) => release.resolve({ data: { login: {} } }))
      expect(passwordWindowOpen.value).toBe(true)
      settlePasswordWindow(false)
      await expect(next).resolves.toBe(false)
    })

    it('lets the new window send its password while the old one is still under way', async () => {
      await sentThenClosed(() => undefined)
      await wrapper.find('#password-input-field').setValue('Aa12345_')
      await flushPromises()
      const send = wrapper
        .findAll('button')
        .find((button) => button.attributes('type') === 'submit')
      expect(send.attributes('disabled')).toBeUndefined()
    })

    it('says nothing of a wrong password in the new window', async () => {
      await sentThenClosed((release) => release.reject(new Error('No user with this credentials')))
      expect(passwordWindowOpen.value).toBe(true)
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    })
  })

  // the member signed out in another tab, and somebody else signed in: the window asked the
  // first one, and the next one's password must not let that question go
  it('closes unanswered where somebody else signed in meanwhile', async () => {
    signedIn.store.gradidoID = 'bbbb-ben'
    signedIn.store.email = 'ben@example.org'
    await nextTick()
    await expect(answer).resolves.toBe(false)
    expect(passwordWindowOpen.value).toBe(false)
  })

  it('is not in the page while closed', async () => {
    settlePasswordWindow(false)
    await nextTick()
    expect(wrapper.find('#password-input-field').exists()).toBe(false)
  })
})
