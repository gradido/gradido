import { readFileSync } from 'node:fs'
import { keepSignedIn } from '@test/keptSignedIn'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { UserPassword } from './UserPassword'
import { nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import { walletStore } from '@test/walletStore'
import { useWalletStore } from '@/store/useWalletStore'
import { BButton, BCard, BCol, BForm, BRow } from 'bootstrap-vue-next'
import { useForm } from 'vee-validate'

vi.mock('vee-validate', () => {
  const useForm = vi.fn()
  const useField = vi.fn()
  return { useForm, useField }
})

vi.mock('@/components/Inputs/InputPassword', () => ({
  InputPassword: {
    name: 'InputPassword',
    template:
      '<input type="password" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
    props: ['modelValue', 'rules', 'label', 'name', 'placeholder'],
  },
}))

vi.mock('@/components/Inputs/InputPasswordConfirmation', () => ({
  InputPasswordConfirmation: {
    name: 'InputPasswordConfirmation',
    template: `
      <div>
        <div class="mb-2">
          <input-password
            id="new-password-input-field"
            :model-value="modelValue.newPassword"
            @update:model-value="updatePassword"
            :placeholder="register ? 'Password' : 'New Password'"
          />
        </div>
        <div class="mb-2">
          <input-password
            id="repeat-new-password-input-field"
            :model-value="modelValue.newPasswordRepeat"
            @update:model-value="updatePasswordRepeat"
            :placeholder="register ? 'Repeat Password' : 'Repeat New Password'"
          />
        </div>
        <div class="invalid-feedback">
          <span v-for="(message, index) in validationMessages" :key="index">{{ message }}</span>
        </div>
      </div>
    `,
    props: ['modelValue', 'register'],
    emits: ['update:modelValue'],
    setup(props, { emit }) {
      const updatePassword = (value) => {
        emit('update:modelValue', { ...props.modelValue, newPassword: value })
      }
      const updatePasswordRepeat = (value) => {
        emit('update:modelValue', { ...props.modelValue, newPasswordRepeat: value })
      }
      return { updatePassword, updatePasswordRepeat }
    },
    data() {
      return {
        validationMessages: [
          'validations.messages.required',
          'site.signup.lowercase',
          'site.signup.uppercase',
          'site.signup.one_number',
          'site.signup.minimum',
          'site.signup.special-char',
        ],
      }
    },
  },
}))

const i18n = createI18n({
  legacy: false,
  locale: 'en',
  messages: {
    en: {
      'settings.password.change-password': 'Change Password',
      'message.reset': 'Password changed successfully',
    },
  },
})

const toastErrorMock = vi.fn()
const toastSuccessMock = vi.fn()
vi.mock('@/composables/useToast', () => ({
  useAppToast: () => ({
    toastError: toastErrorMock,
    toastSuccess: toastSuccessMock,
  }),
}))

const mutateMock = vi.fn()
vi.mock('@vue/apollo-composable', () => ({
  useMutation: () => ({
    mutate: mutateMock,
  }),
}))

describe('UserPassword', () => {
  let wrapper
  let store
  let formValues
  let setFieldValue
  let handleSubmit
  let resetForm

  const createWalletStore = () => walletStore()

  const mountComponent = () => {
    store = createWalletStore()
    return mount(UserPassword, {
      global: {
        components: {
          BCard,
          BRow,
          BCol,
          BButton,
          BForm,
        },
        plugins: [i18n, store],
        // The two icons are imported (`~icons/…`) and carry the icon's own name.
        stubs: {
          BiPencil: true,
          BiXCircle: true,
        },
      },
    })
  }

  beforeEach(() => {
    formValues = {
      password: '',
      newPassword: '',
      newPasswordRepeat: '',
    }
    setFieldValue = vi.fn((field, value) => {
      formValues[field] = value
    })
    handleSubmit = vi.fn((callback) => () => callback(formValues))
    resetForm = vi.fn()

    vi.mocked(useForm).mockReturnValue({
      handleSubmit,
      values: formValues,
      setFieldValue,
      resetForm,
    })
    wrapper = mountComponent()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('renders the component', () => {
    expect(wrapper.find('#change_pwd').exists()).toBe(true)
  })

  it('has a change password button', () => {
    expect(wrapper.find('.change-password-form-opener').exists()).toBe(true)
  })

  it('has a change password button with text "Change Password"', () => {
    expect(wrapper.find('.change-password-form-opener').text()).toContain('Change Password')
  })

  it('has a change password button with a pencil icon', () => {
    expect(wrapper.find('.change-password-form-opener bi-pencil-stub').exists()).toBe(true)
  })

  describe('change password form', () => {
    beforeEach(async () => {
      await wrapper.find('.change-password-form-opener').trigger('click')
    })

    it('has a change password form', () => {
      expect(wrapper.find('form').exists()).toBe(true)
    })

    it('has a cancel button', () => {
      expect(wrapper.find('.change-password-form-opener bi-x-circle-stub').exists()).toBe(true)
    })

    it('closes the form when cancel button is clicked', async () => {
      await wrapper.find('.change-password-form-opener').trigger('click')
      expect(wrapper.find('form').exists()).toBe(false)
    })

    it('has three input fields', () => {
      expect(wrapper.findAll('input[type="password"]')).toHaveLength(1)
      expect(wrapper.findAll('input-password')).toHaveLength(2)
    })

    it('has a submit button', () => {
      expect(wrapper.find('button[type="submit"]').exists()).toBe(true)
    })

    describe('validation', () => {
      it('displays all password requirements', () => {
        const feedbackArray = wrapper.find('.invalid-feedback').findAll('span')
        expect(feedbackArray).toHaveLength(6)
        expect(feedbackArray[0].text()).toBe('validations.messages.required')
        expect(feedbackArray[1].text()).toBe('site.signup.lowercase')
        expect(feedbackArray[2].text()).toBe('site.signup.uppercase')
        expect(feedbackArray[3].text()).toBe('site.signup.one_number')
        expect(feedbackArray[4].text()).toBe('site.signup.minimum')
        expect(feedbackArray[5].text()).toBe('site.signup.special-char')
      })
    })

    describe('submit', () => {
      it('calls the mutation and shows success message on valid submission', async () => {
        mutateMock.mockResolvedValue({
          data: {
            updateUserData: {
              validValues: 1,
            },
          },
        })

        setFieldValue('password', 'oldPassword')
        setFieldValue('newPassword', 'NewPassword123!')
        setFieldValue('newPasswordRepeat', 'NewPassword123!')

        await wrapper.find('form').trigger('submit')
        await nextTick()

        expect(mutateMock).toHaveBeenCalledWith(
          expect.objectContaining({
            password: 'oldPassword',
            passwordNew: 'NewPassword123!',
          }),
        )
        expect(toastSuccessMock).toHaveBeenCalledWith('Password changed successfully')
      })

      it('shows error message on failed submission', async () => {
        mutateMock.mockRejectedValue(new Error('Update failed'))

        setFieldValue('password', 'oldPassword')
        setFieldValue('newPassword', 'NewPassword123!')
        setFieldValue('newPasswordRepeat', 'NewPassword123!')

        await wrapper.find('form').trigger('submit')
        await nextTick()

        expect(toastErrorMock).toHaveBeenCalledWith('Update failed')
      })

      // A new password ends every long-lived sign-in of the member at the server, this
      // device's as well: "Angemeldet bleiben" holds on where it was ticked
      describe('on a device that keeps the member signed in', () => {
        const ANNA = '0b2f6e11-2c3d-4e5f-8a9b-0c1d2e3f4a5b'
        const keptLite = () => JSON.parse(window.localStorage.getItem('gradido-lite-token'))
        const change = async () => {
          setFieldValue('password', 'oldPassword')
          setFieldValue('newPassword', 'NewPassword123!')
          setFieldValue('newPasswordRepeat', 'NewPassword123!')
          await wrapper.find('form').trigger('submit')
          await flushPromises()
        }

        beforeEach(() => {
          useWalletStore(store).gradidoID = ANNA
          mutateMock
            .mockResolvedValueOnce({ data: { updateUserInfos: true } })
            .mockResolvedValueOnce({ data: { startLiteSession: 'lite_new' } })
        })
        afterEach(() => window.localStorage.clear())

        it('keeps them signed in anew', async () => {
          keepSignedIn(ANNA, 'lite_old')
          await change()
          expect(mutateMock).toHaveBeenCalledTimes(2)
          expect(keptLite()).toEqual({ token: 'lite_new', member: ANNA })
        })

        it('starts none where the device kept nobody signed in', async () => {
          await change()
          expect(mutateMock).toHaveBeenCalledTimes(1)
          expect(keptLite()).toBeNull()
        })

        // signed out while the server answered, and somebody else signed in on this device:
        // the answer was asked for with the first member's session, and stays theirs
        it('keeps nothing for the member who signed in meanwhile, and takes nothing from them', async () => {
          const BEN = '1c3a7f22-3d4e-4f60-9bac-1d2e3f4a5b6c'
          keepSignedIn(ANNA, 'lite_old')
          mutateMock.mockReset()
          mutateMock
            .mockResolvedValueOnce({ data: { updateUserInfos: true } })
            .mockImplementationOnce(async () => {
              useWalletStore(store).gradidoID = BEN
              keepSignedIn(BEN, 'lite_ben')
              return { data: { startLiteSession: 'lite_anna_new' } }
            })
          await change()
          expect(mutateMock).toHaveBeenCalledTimes(2)
          expect(keptLite()).toEqual({ token: 'lite_ben', member: BEN })
        })

        // signed out while the server answered, and signed in again without the box: the member
        // declined the long-lived sign-in, and the late answer does not bring it back
        it('keeps nothing where the member signed in again without "Angemeldet bleiben"', async () => {
          keepSignedIn(ANNA, 'lite_old')
          mutateMock.mockReset()
          mutateMock
            .mockResolvedValueOnce({ data: { updateUserInfos: true } })
            .mockImplementationOnce(async () => {
              window.localStorage.removeItem('gradido-lite-token')
              return { data: { startLiteSession: 'lite_anna_new' } }
            })
          await change()
          expect(mutateMock).toHaveBeenCalledTimes(2)
          expect(keptLite()).toBeNull()
        })
      })
    })
  })

  /**
   * `.btn` gives the opener a surface and a shadow, so it needs the button's own padding on
   * both sides. A `padding-left: 0` once stood here and put the words against the left edge
   * (Bernd, 08.10.2026). jsdom lays nothing out: read off the source, comments stripped.
   */
  it('leaves the opener its padding on the left', () => {
    const source = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), 'UserPassword.module.scss'),
      'utf8',
    )
    const style = source.replace(/\/\*[\s\S]*?\*\//g, '')
    // The rule stands under the root's class now: `.change-pwd :global(.…-opener) {`.
    const opener = style.match(/\.change-password-form-opener\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? ''

    expect(opener).toMatch(/display:\s*flex/)
    expect(opener).not.toMatch(/padding/)
  })
})
