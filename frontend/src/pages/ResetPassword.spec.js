// import { mount, RouterLinkStub } from '@vue/test-utils'
// import ResetPassword from './ResetPassword'
// import flushPromises from 'flush-promises'
//
// import { toastErrorSpy } from '@test/testSetup'
//
// // validation is tested in src/components/UserSettings/UserPassword.spec.js
//
// const localVue = global.localVue
//
// const apolloMutationMock = jest.fn()
// const apolloQueryMock = jest.fn().mockResolvedValue()
//
// const routerPushMock = jest.fn()
//
// const stubs = {
//   RouterLink: RouterLinkStub,
// }
//
// const mocks = {
//   $i18n: {
//     locale: 'en',
//   },
//   $t: jest.fn((t) => t),
//   $route: {
//     params: {
//       optin: '123',
//     },
//     path: {
//       mock: 'checkEmail',
//       includes: jest.fn((t) => t === mocks.$route.path.mock),
//     },
//   },
//   $router: {
//     push: routerPushMock,
//   },
//   $loading: {
//     show: jest.fn(() => {
//       return { hide: jest.fn() }
//     }),
//   },
//   $apollo: {
//     mutate: apolloMutationMock,
//     query: apolloQueryMock,
//   },
// }
//
// describe('ResetPassword', () => {
//   let wrapper
//
//   const Wrapper = () => {
//     return mount(ResetPassword, { localVue, mocks, stubs })
//   }
//
//   describe('mount', () => {
//     beforeEach(() => {
//       jest.clearAllMocks()
//       wrapper = Wrapper()
//     })
//
//     describe('no valid optin', () => {
//       beforeEach(() => {
//         jest.clearAllMocks()
//         apolloQueryMock.mockRejectedValue({ message: 'Your time is up!' })
//         wrapper = Wrapper()
//       })
//
//       it('toasts an error when no valid optin is given', () => {
//         expect(toastErrorSpy).toHaveBeenCalledWith('Your time is up!')
//       })
//
//       it('redirects to /forgot-password/resetPassword', () => {
//         expect(routerPushMock).toBeCalledWith('/forgot-password/resetPassword')
//       })
//     })
//
//     describe('valid optin', () => {
//       it('renders the Reset Password form when authenticated', () => {
//         expect(wrapper.find('div.resetpwd-form').exists()).toBeTruthy()
//       })
//
//       describe('reset password form', () => {
//         it('has a register form', async () => {
//           expect(wrapper.find('form').exists()).toBeTruthy()
//         })
//
//         it('has 2 password input fields', async () => {
//           expect(wrapper.findAll('input[type="password"]').length).toBe(2)
//         })
//
//         it('toggles the first input field to text when eye icon is clicked', async () => {
//           await wrapper.findAll('button').at(0).trigger('click')
//           await wrapper.vm.$nextTick()
//           expect(wrapper.findAll('input').at(0).attributes('type')).toBe('text')
//         })
//
//         it('toggles the second input field to text when eye icon is clicked', async () => {
//           wrapper.findAll('button').at(1).trigger('click')
//           await wrapper.vm.$nextTick()
//           expect(wrapper.findAll('input').at(1).attributes('type')).toBe('text')
//         })
//       })
//
//       describe('submit form', () => {
//         beforeEach(async () => {
//           await wrapper.findAll('input').at(0).setValue('Aa123456_')
//           await wrapper.findAll('input').at(1).setValue('Aa123456_')
//           await flushPromises()
//         })
//
//         describe('server response with error code > 10min', () => {
//           beforeEach(async () => {
//             jest.clearAllMocks()
//             apolloMutationMock.mockRejectedValue({
//               message: '...email was sent more than 23 hours and 10 minutes ago',
//             })
//             await wrapper.find('form').trigger('submit')
//             await flushPromises()
//           })
//
//           it('shows error title, subtitle, login button', () => {
//             expect(wrapper.vm.showPageMessage).toBe(true)
//             expect(wrapper.find('.test-message-headline').text()).toBe('message.errorTitle')
//             expect(wrapper.find('.test-message-subtitle').text()).toBe(
//               '...email was sent more than 23 hours and 10 minutes ago',
//             )
//             expect(wrapper.find('.test-message-button').text()).toBe('settings.password.reset')
//           })
//
//           it('button link directs to "/forgot-password/resetPassword"', () => {
//             expect(wrapper.find('.test-message-button').attributes('href')).toBe(
//               '/forgot-password/resetPassword',
//             )
//           })
//
//           it('toasts an error message', () => {
//             expect(toastErrorSpy).toHaveBeenCalledWith(
//               '...email was sent more than 23 hours and 10 minutes ago',
//             )
//           })
//
//           it.skip('click redirects to "/forgot-password/resetPassword"', () => {
//             // wrapper.find('.test-message-button').trigger('click')
//             // await flushPromises()
//             // await wrapper.vm.$nextTick()
//             // expect(routerPushMock).toHaveBeenCalledWith('/forgot-password/resetPassword')
//           })
//         })
//
//         describe('server response with error', () => {
//           beforeEach(async () => {
//             jest.clearAllMocks()
//             apolloMutationMock.mockRejectedValueOnce({ message: 'Error' })
//             await wrapper.find('form').trigger('submit')
//             await flushPromises()
//           })
//
//           it('shows error title, subtitle, login button', () => {
//             expect(wrapper.vm.showPageMessage).toBe(true)
//             expect(wrapper.find('.test-message-headline').text()).toBe('message.errorTitle')
//             expect(wrapper.find('.test-message-subtitle').text()).toBe('Error')
//             expect(wrapper.find('.test-message-button').text()).toBe('settings.password.reset')
//           })
//
//           it('button link directs to "/forgot-password/resetPassword"', () => {
//             expect(wrapper.find('.test-message-button').attributes('href')).toBe(
//               '/forgot-password/resetPassword',
//             )
//           })
//
//           it('toasts an error message', () => {
//             expect(toastErrorSpy).toHaveBeenCalledWith('Error')
//           })
//
//           it.skip('click redirects to "/forgot-password/resetPassword"', () => {
//             // expect(routerPushMock).toHaveBeenCalledWith('/forgot-password/resetPassword')
//           })
//         })
//
//         describe('server response with success on /checkEmail', () => {
//           beforeEach(async () => {
//             jest.clearAllMocks()
//             mocks.$route.path.mock = 'checkEmail'
//             apolloMutationMock.mockResolvedValue({
//               data: {
//                 resetPassword: 'success',
//               },
//             })
//             await wrapper.findAll('input').at(0).setValue('Aa123456_')
//             await wrapper.findAll('input').at(1).setValue('Aa123456_')
//             await wrapper.find('form').trigger('submit')
//             await flushPromises()
//           })
//
//           it('calls the API', () => {
//             expect(apolloMutationMock).toBeCalledWith(
//               expect.objectContaining({
//                 variables: {
//                   code: '123',
//                   password: 'Aa123456_',
//                 },
//               }),
//             )
//           })
//
//           it('shows message title, subtitle, login button', () => {
//             expect(wrapper.vm.showPageMessage).toBe(true)
//             expect(wrapper.find('.test-message-headline').text()).toBe('message.title')
//             expect(wrapper.find('.test-message-subtitle').text()).toBe('message.checkEmail')
//             expect(wrapper.find('.test-message-button').text()).toBe('login')
//           })
//
//           it('button link directs to "/login"', () => {
//             expect(wrapper.find('.test-message-button').attributes('href')).toBe('/login')
//           })
//
//           it.skip('click redirects to "/login"', () => {
//             // expect(routerPushMock).toHaveBeenCalledWith('/login')
//           })
//         })
//
//         describe('server response with success on /reset-password', () => {
//           beforeEach(async () => {
//             mocks.$route.path.mock = 'reset-password'
//             wrapper = Wrapper()
//             apolloMutationMock.mockResolvedValue({
//               data: {
//                 resetPassword: 'success',
//               },
//             })
//             await wrapper.findAll('input').at(0).setValue('Aa123456_')
//             await wrapper.findAll('input').at(1).setValue('Aa123456_')
//             await wrapper.find('form').trigger('submit')
//             await flushPromises()
//           })
//
//           it('shows message title, subtitle, login button', () => {
//             expect(wrapper.vm.showPageMessage).toBe(true)
//             expect(wrapper.find('.test-message-headline').text()).toBe('message.title')
//             expect(wrapper.find('.test-message-subtitle').text()).toBe('message.reset')
//             expect(wrapper.find('.test-message-button').text()).toBe('login')
//           })
//
//           it('button link directs to "/login"', () => {
//             expect(wrapper.find('.test-message-button').attributes('href')).toBe('/login')
//           })
//
//           it.skip('click redirects to "/login"', () => {
//             // expect(routerPushMock).toHaveBeenCalledWith('/login')
//           })
//         })
//       })
//     })
//   })
// })

import { mount } from '@vue/test-utils'
import { describe, beforeEach, it, expect, vi } from 'vitest'
import { ResetPassword } from './ResetPassword'
import { walletStore } from '@test/walletStore'
import { createRouter, createWebHistory } from 'vue-router'
import { BButton, BCol, BForm, BRow } from 'bootstrap-vue-next'
import flushPromises from 'flush-promises'

// The store sets the language of the app's i18n; that one is built with the real vue-i18n.
vi.mock('@/i18n', () => ({ default: { global: { locale: { value: 'de' } } } }))

const mockToastError = vi.fn()
vi.mock('@/composables/useToast', () => ({
  useAppToast: vi.fn(() => ({
    toastError: mockToastError,
  })),
}))

const mockSetPassword = vi.fn()
const mockQueryOptIn = vi.fn()
vi.mock('@vue/apollo-composable', () => ({
  useMutation: vi.fn(() => ({
    mutate: mockSetPassword,
  })),
  useLazyQuery: vi.fn(() => ({
    load: mockQueryOptIn,
  })),
}))

const t = (key) => key
vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t,
  }),
}))

const router = createRouter({
  history: createWebHistory(),
  routes: [
    // ⛔ These have to be the shapes the real table has. `/forgot-password/resetPassword`
    // stood here and was nobody's route - a private table that invents its targets can never
    // notice a link pointing at one that does not exist, which is how the discarded
    // `comingFrom` parameter survived.
    { path: '/login/:code?', name: 'Login' },
    { path: '/forgot-password', name: 'ForgotPassword' },
    { path: '/forgot-password/:comingFrom', name: 'ForgotPasswordComingFrom' },
    { path: '/reset-password/:optin', name: 'ResetPassword' },
    { path: '/checkEmail/:optin/:code?', name: 'CheckEmail' },
  ],
})

const store = walletStore()

const mockSetFieldValue = vi.fn()
const mockHandleSubmit = vi.fn()
vi.mock('vee-validate', () => ({
  useForm: vi.fn(() => ({
    handleSubmit: mockHandleSubmit,
    meta: { value: { valid: false } },
    values: { value: {} },
    setFieldValue: mockSetFieldValue,
  })),
  useField: vi.fn(() => ({
    value: '',
    errorMessage: { value: '' },
    handleBlur: vi.fn(),
    meta: { valid: false },
  })),
}))

describe('ResetPassword', () => {
  let wrapper

  const createWrapper = (route = '/checkEmail/123') => {
    router.push(route)
    return mount(ResetPassword, {
      global: {
        plugins: [store, router],
        stubs: {
          BForm,
          BRow,
          BCol,
          BButton,
          InputPasswordConfirmation: true,
          Message: true,
        },
        mocks: {
          $t: t, // Add this line to mock $t in the component context
        },
      },
    })
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('mount', () => {
    describe('no valid optin', () => {
      beforeEach(async () => {
        mockQueryOptIn.mockRejectedValue(new Error('Your time is up!'))
        wrapper = createWrapper()
        await router.isReady()
        await wrapper.vm.$nextTick()
      })

      it('toasts an error when no valid optin is given', () => {
        expect(mockToastError).toHaveBeenCalledWith('Your time is up!')
      })

      it('sends them to the forgot-password page, carrying the reason', () => {
        expect(router.currentRoute.value.path).toBe('/forgot-password/reset-password')
        expect(router.currentRoute.value.params.comingFrom).toBe('reset-password')
      })
    })

    describe('valid optin', () => {
      beforeEach(async () => {
        mockQueryOptIn.mockResolvedValue({})
        wrapper = createWrapper()
        await router.isReady()
        await wrapper.vm.$nextTick()
      })

      it('renders the Reset Password form when authenticated', () => {
        expect(wrapper.find('div.resetpwd-form').exists()).toBeTruthy()
      })

      it('has a register form', () => {
        expect(wrapper.find('form').exists()).toBeTruthy()
      })

      it('has InputPasswordConfirmation component', () => {
        expect(wrapper.findComponent({ name: 'InputPasswordConfirmation' }).exists()).toBeTruthy()
      })

      it('has a submit button', () => {
        const button = wrapper.find('button[type="submit"]')
        expect(button.exists()).toBeTruthy()
      })
    })
  })

  describe('form submission', () => {
    beforeEach(async () => {
      mockQueryOptIn.mockResolvedValue({})
      wrapper = createWrapper()
      await router.isReady()
      await wrapper.vm.$nextTick()
    })

    it('handles server error response', async () => {
      mockSetPassword.mockRejectedValue(
        new Error('...email was sent more than 23 hours and 10 minutes ago'),
      )

      expect(wrapper.find('form').exists()).toBe(true)

      await wrapper.find('form').trigger('submit')
      await wrapper.vm.$nextTick()

      const message = wrapper.findComponent({ name: 'Message' })
      expect(message.props('headline')).toBe('message.errorTitle')
      expect(message.props('subtitle')).toBe(
        '...email was sent more than 23 hours and 10 minutes ago',
      )
      expect(message.props('buttonText')).toBe('settings.password.reset')
      expect(message.props('linkTo')).toMatchObject({
        name: 'ForgotPasswordComingFrom',
        params: { comingFrom: 'reset-password' },
      })
      expect(mockToastError).toHaveBeenCalledWith(
        '...email was sent more than 23 hours and 10 minutes ago',
      )
    })

    it('handles success response on /checkEmail', async () => {
      mockSetPassword.mockResolvedValue({ data: { resetPassword: 'success' } })

      expect(wrapper.find('form').exists()).toBe(true)

      await wrapper.find('form').trigger('submit')
      await wrapper.vm.$nextTick()

      const message = wrapper.findComponent({ name: 'Message' })
      expect(message.props('headline')).toBe('message.title')
      expect(message.props('subtitle')).toBe('message.checkEmail')
      expect(message.props('buttonText')).toBe('login')
      expect(message.props('linkTo')).toMatchObject({ name: 'Login' })
    })

    it('handles success response on /reset-password', async () => {
      wrapper = createWrapper('/reset-password/123')
      await router.isReady()
      await wrapper.vm.$nextTick()

      mockSetPassword.mockResolvedValue({ data: { resetPassword: 'success' } })

      expect(wrapper.find('form').exists()).toBe(true)

      await wrapper.find('form').trigger('submit')
      await wrapper.vm.$nextTick()

      const message = wrapper.findComponent({ name: 'Message' })
      expect(message.props('headline')).toBe('message.title')
      expect(message.props('subtitle')).toBe('message.checkEmail')
      expect(message.props('buttonText')).toBe('login')
      expect(message.props('linkTo')).toMatchObject({ name: 'Login' })
    })
  })

  /**
   * ⛔ Do NOT "simplify" the login link on this page to a plain `{ name: 'Login' }`.
   *
   * Somebody who registers over a transaction link or a contribution link gets a confirmation
   * mail whose link the backend builds as `/checkEmail/<optin>/<redeemCode>`
   * (`RegisterUserFromTransactionLink.role.ts`). The second parameter is the redeem code, and
   * this page is the only thing standing between that mail and the login page: the login
   * button has to hand the code on to `/login/:code?`, where `Login.vue` redeems it right
   * after signing in. Drop it here and the new member lands on the overview with the link
   * they registered for never redeemed - which is exactly what happened when these links
   * were replaced by `{ name: 'Login' }` as a supposed twin of the PR #3798 collision.
   *
   * These ask the router where the button really leads rather than comparing the link
   * object, so they hold however the link is built.
   */
  describe('the redeem code of a registration over a transaction link', () => {
    const loginButtonTargetAfterSettingPasswordOn = async (path) => {
      mockQueryOptIn.mockResolvedValue({})
      mockSetPassword.mockResolvedValue({ data: { setPassword: true } })
      // The page reads the route once, while it is set up - so be there before it mounts.
      await router.push(path)
      wrapper = createWrapper(path)
      await flushPromises()

      await wrapper.find('form').trigger('submit')
      await flushPromises()

      const message = wrapper.findComponent({ name: 'Message' })
      expect(message.props('buttonText')).toBe('login')
      return router.resolve(message.props('linkTo'))
    }

    it('hands a transaction link code on to the login page', async () => {
      const target = await loginButtonTargetAfterSettingPasswordOn('/checkEmail/123/abcdef0123')

      expect(target.name).toBe('Login')
      expect(target.params.code).toBe('abcdef0123')
      expect(target.fullPath).toBe('/login/abcdef0123')
    })

    it('hands a contribution link code on to the login page', async () => {
      const target = await loginButtonTargetAfterSettingPasswordOn('/checkEmail/123/CL-abcdef')

      expect(target.fullPath).toBe('/login/CL-abcdef')
    })

    it('leads to the plain login page after a registration without a code', async () => {
      const target = await loginButtonTargetAfterSettingPasswordOn('/checkEmail/123')

      expect(target.fullPath).toBe('/login')
    })

    it('leads to the plain login page after a password reset', async () => {
      const target = await loginButtonTargetAfterSettingPasswordOn('/reset-password/123')

      expect(target.fullPath).toBe('/login')
    })

    // What rode along in the query (the guarantor code, a project) goes on as well.
    it('keeps the query on the way to the login page', async () => {
      const target = await loginButtonTargetAfterSettingPasswordOn(
        '/checkEmail/123/abcdef0123?project=demo',
      )

      expect(target.fullPath).toBe('/login/abcdef0123?project=demo')
    })

    // the mail names the community of another community's link in the query (backend,
    // RegisterUserFromTransactionLinkRole)
    it('hands the community of the link on to the login page, from the query', async () => {
      const fromQuery = await loginButtonTargetAfterSettingPasswordOn(
        '/checkEmail/123/abcdef0123?codeCommunityUuid=f1e2d3c4-b5a6-4978-8695-a4b3c2d1e0f9',
      )
      expect(fromQuery.fullPath).toBe(
        '/login/abcdef0123?codeCommunityUuid=f1e2d3c4-b5a6-4978-8695-a4b3c2d1e0f9',
      )
    })
  })

  describe('password input and form handling', () => {
    beforeEach(async () => {
      mockQueryOptIn.mockResolvedValue({})
      wrapper = createWrapper()
      await router.isReady()
      await wrapper.vm.$nextTick()
    })

    it('renders InputPasswordConfirmation component', () => {
      expect(wrapper.findComponent({ name: 'InputPasswordConfirmation' }).exists()).toBe(true)
    })

    it('disables submit button when form is invalid', async () => {
      // wrapper.vm.formMeta.valid = false
      await wrapper.vm.$nextTick()

      const submitButton = wrapper.find('button[type="submit"]')
      expect(submitButton.attributes('disabled')).toBeDefined()
    })

    // it('enables submit button when form is valid', async () => {
    //   wrapper.vm.setFieldValue('newPassword', 'Aa123456_')
    //   wrapper.vm.setFieldValue('newPasswordRepeat', 'Aa123456_')
    //
    //   await flushPromises()
    //
    //   console.log(wrapper.vm.formValues)
    //
    //   await wrapper.vm.$nextTick()
    //   const submitButton = wrapper.find('button[type="submit"]')
    //   expect(submitButton.attributes('disabled')).toBeUndefined()
    // })

    it('calls onSubmit method when form is submitted', async () => {
      await wrapper.find('form').trigger('submit')
      expect(mockSetPassword).toHaveBeenCalled()
    })
  })
})
