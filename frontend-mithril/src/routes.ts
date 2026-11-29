import CONFIG from '@frontend/config'
import m from 'mithril'
import * as v from 'valibot'
import { AuthLayout } from '@/components/layout/auth/AuthLayout'
import { DashboardLayout } from '@/components/layout/dashboard/DashboardLayout'
import { verifyLoginSchema } from '@/data/Member.schema'
import { ownPathSchema } from '@/data/Path.schema'
import { request } from '@/graphql/client'
import { verifyLogin } from '@/graphql/member'
import { t } from '@/i18n'
import { ConfirmEmail } from '@/pages/ConfirmEmail'
import { ContributionsInfo } from '@/pages/ContributionsInfo'
import { EmailChange } from '@/pages/EmailChange'
import { MatchingInfo } from '@/pages/MatchingInfo'
import { NotFound } from '@/pages/NotFound'
import { PublicProfile } from '@/pages/PublicProfile'
import { SupportInfo } from '@/pages/SupportInfo'
import { authToken, authTokenSchema, isLoggedIn, logout, session } from '@/store/Session'
import { signInAs } from '@/store/signIn'
import { isAdminShareOrigin } from './browser/admin'
import { toastError } from './components/ui/Toasts'
import { queryOptInSchema } from './data/Account.schema'
import { queryOptIn } from './graphql/account'
import { ForgotPassword } from './pages/ForgotPassword'
import { Login, LoginAttrs } from './pages/Login'
import { Register } from './pages/Register'
import { RegisterCommunity } from './pages/RegisterCommunity'
import { ResetPassword, ResetPasswordAttrs } from './pages/ResetPassword'

const notPortedYet = {
  view: () => m('main', `Gradido ${CONFIG.APP_VERSION} (Mithril)`),
}

const loginResolver: m.RouteResolver<LoginAttrs> = {
  render: (vnode) => m(AuthLayout, m(Login, vnode.attrs)),
  onmatch: async ({ code, project }) => {
    if (isLoggedIn()) {
      if (code && !project) {
        m.route.set('/redeem/:code', { code })
      } else {
        m.route.set('/overview')
      }
    }
  },
}

const resetPasswordResolver: m.RouteResolver<ResetPasswordAttrs> = {
  render: (vnode) => m(AuthLayout, m(ResetPassword, vnode.attrs)),
  onmatch: async ({ optin }) => {
    const validOptInCode = await request(queryOptIn, { optIn: optin }, queryOptInSchema)
    if (!validOptInCode.success) {
      toastError(validOptInCode.error.message)
      m.route.set('/forgot-password')
    }
  },
}

function redirect(address: string) {
  m.route.set(address, null, { replace: true })
}

function authGuard() {
  if (!isLoggedIn()) {
    redirect('/login')
  }
}

type TabAttrs = {
  tab: string
}

const contributionsResolver: m.RouteResolver<TabAttrs> = {
  onmatch: () => {
    authGuard()
    // A project account does not create.
    if (!session.state.member?.creationAllowed) {
      m.route.set('/overview')
    }
  },
  render: ({ attrs: { tab } }) =>
    m(
      DashboardLayout,
      {
        title: t('pageTitle.contributions'),
        aside: m(ContributionsInfo, { tab }),
        asideOnPhone: true,
      },
      m(notPortedYet),
    ),
}

const supportResolver: m.RouteResolver<TabAttrs> = {
  onmatch: authGuard,
  render: ({ attrs: { tab } }) =>
    m(
      DashboardLayout,
      { title: t('pageTitle.support'), aside: m(SupportInfo, { tab }) },
      m(notPortedYet),
    ),
}

const settingsResolver: m.RouteResolver = {
  onmatch: authGuard,
  render: () =>
    m(DashboardLayout, { title: t('pageTitle.settings'), settingsMenu: true }, m(notPortedYet)),
}

export const routes: m.RouteDefs = {
  '/': { onmatch: () => redirect('/login') },
  '/login': loginResolver,
  '/login/:code': loginResolver,
  '/register': {
    render: (vnode) => m(AuthLayout, m(Register, vnode.attrs)),
  },
  '/register/:code': {
    render: (vnode) => m(AuthLayout, m(Register, vnode.attrs)),
  },
  '/register-community': {
    render: () => m(AuthLayout, m(RegisterCommunity)),
  },
  '/forgot-password': {
    render: () => m(AuthLayout, m(ForgotPassword)),
  },
  '/reset-password/:optin': resetPasswordResolver,
  '/reset-password/:optin/:code': resetPasswordResolver,
  '/checkEmail/:optin': resetPasswordResolver,
  '/checkEmail/:optin/:code': resetPasswordResolver,
  '/email-change/revoke/:changeCode': {
    render: ({ attrs: { changeCode } }) =>
      m(AuthLayout, m(EmailChange, { changeCode, revoking: true })),
  },
  '/email-change/:changeCode': {
    render: ({ attrs: { changeCode } }) =>
      m(AuthLayout, m(EmailChange, { changeCode, revoking: false })),
  },
  '/confirm-email/:confirmationCode': {
    render: (vnode) => m(AuthLayout, m(ConfirmEmail, vnode.attrs)),
  },
  '/u/:identifier': {
    render: () => m(AuthLayout, m(PublicProfile)),
  },
  '/authenticate': {
    onmatch: authenticate,
  },
  '/overview': {
    onmatch: authGuard,
    render: () =>
      m(DashboardLayout, {
        title: t('pageTitle.overview', { name: session.state.member?.firstName ?? '' }),
      }),
  },
  '/send': {
    onmatch: authGuard,
    render: () => m(DashboardLayout, { title: t('pageTitle.send') }, m(notPortedYet)),
  },
  '/send/:communityIdentifier': {
    onmatch: authGuard,
    render: () => m(DashboardLayout, { title: t('pageTitle.send') }, m(notPortedYet)),
  },
  '/send/:communityIdentifier/:userIdentifier': {
    onmatch: authGuard,
    render: () => m(DashboardLayout, { title: t('pageTitle.send') }, m(notPortedYet)),
  },
  '/transactions': {
    onmatch: authGuard,
    render: () => m(DashboardLayout, { title: t('pageTitle.transactions') }, m(notPortedYet)),
  },
  '/gdt': {
    onmatch: authGuard,
    render: () => m(DashboardLayout, { title: t('pageTitle.gdt') }, m(notPortedYet)),
  },
  '/contributions': {
    onmatch: () => redirect('/contributions/contribute'),
  },
  '/contributions/:tab': contributionsResolver,
  '/contributions/:tab/:page': contributionsResolver,
  // shortcut: "my requests" where a request waits for an answer, and the information without
  // support requests, come with the chat's beat that knows both (todo.md, step 15)
  '/support': {
    onmatch: () => redirect('/support/write'),
  },
  '/support/:tab': supportResolver,
  '/support/:tab/:page': supportResolver,
  '/information': { onmatch: () => redirect('/support/information') }, // redirect legacy route
  ...(CONFIG.MATCHING_ACTIVE
    ? {
        '/matching': { onmatch: () => redirect('/matching/entries') },
        // before `/matching/:tab`: the map takes the whole window
        //
        '/matching/map': {
          // change karte to map because karte is a german word
          onmatch: authGuard,
          render: () =>
            m(DashboardLayout, { title: t('pageTitle.matching'), bare: true }, m(notPortedYet)),
        },
        '/matching/:tab': {
          onmatch: authGuard,
          render: ({ attrs: { tab } }) =>
            m(
              DashboardLayout,
              {
                title: t('pageTitle.matching'),
                aside: m(MatchingInfo, { tab }),
                asideOnPhone: true,
              },
              m(notPortedYet),
            ),
        },
      }
    : {}),
  '/contacts': {
    onmatch: authGuard,
    render: () => m(DashboardLayout, { title: t('pageTitle.contacts') }, m(notPortedYet)),
  },
  '/show-friends': {
    onmatch: authGuard,
    render: () => m(DashboardLayout, { title: t('pageTitle.show-friends') }, m(notPortedYet)),
  },
  '/thank-you-greeting': {
    onmatch: authGuard,
    render: () => m(DashboardLayout, { title: t('pageTitle.thank-you-greeting') }, m(notPortedYet)),
  },
  // the tools held out to somebody else: on a phone the page needs the whole width
  '/calculator': {
    onmatch: authGuard,
    render: () => m(DashboardLayout, { bare: 'phone' }, m(notPortedYet)),
  },
  '/scan': {
    onmatch: authGuard,
    render: () =>
      m(DashboardLayout, { title: t('pageTitle.scanner'), bare: 'phone' }, m(notPortedYet)),
  },
  '/my-gradido-card': {
    onmatch: authGuard,
    render: () =>
      m(DashboardLayout, { title: t('pageTitle.my-gradido-card'), bare: 'phone' }, m(notPortedYet)),
  },
  '/my-thank-you-card': {
    onmatch: authGuard,
    render: () =>
      m(
        DashboardLayout,
        { title: t('pageTitle.my-thank-you-card'), bare: 'phone' },
        m(notPortedYet),
      ),
  },
  '/settings': settingsResolver,
  '/settings/account': settingsResolver,
  '/settings/appearance': settingsResolver,
  '/settings/gradido-card': settingsResolver,
  '/settings/thank-you-card': settingsResolver,
  '/settings/visibility': settingsResolver,
  '/settings/notifications': settingsResolver,
  '/settings/function-tests': settingsResolver,
  ...(CONFIG.HUMHUB_ACTIVE ? { '/settings/communities': settingsResolver } : {}),
  // the one address of the settings that works in every community: the news link to it
  // TODO: check if still needed
  '/settings/extern': {
    onmatch: () => redirect(CONFIG.HUMHUB_ACTIVE ? '/settings/communities' : '/settings'),
  },
  '/redeem/:code': {
    render: () => m(AuthLayout, m(notPortedYet)),
  },
  '/:path...': {
    render: () => m(AuthLayout, m(NotFound)),
  },
}

/**
 * The way in for a member the admin interface hands over (`/authenticate`). Where the two
 * share an origin they share the token, which is there already; from another origin it
 * comes in the address (`?token=`). The server says whose it is, and the way goes on to the
 * page of the wallet `?redirect=` names, else to the overview. Where it takes the token for
 * none, the way goes on to that page all the same: one for members asks for the sign-in and
 * goes on there after it, as any link into the wallet does.
 */
export async function authenticate({ token, redirect }: { token?: string; redirect?: string }) {
  if (!isAdminShareOrigin && token) {
    authToken.set(v.parse(authTokenSchema, { token, at: Date.now() }))
  }
  const redirectParseResult = v.safeParse(ownPathSchema, redirect)
  const redirectPage = redirectParseResult.success ? redirectParseResult.output : null

  if (authToken.state) {
    const userIdBefore = authToken.state.tokenMemberId
    const verifyLoginResult = await request(verifyLogin, {}, verifyLoginSchema)
    // Another tab may have signed somebody in or out meanwhile: the answer is then of a token
    // that is gone, and neither signs in nor out. By member, not by token: a renewal of the
    // same member's token keeps the answer.
    // The way goes on all the same, and the guard decides by the session that is there now.
    const userId = authToken.state?.tokenMemberId
    if (
      verifyLoginResult?.success
        ? userId !== verifyLoginResult.value.verifyLogin.gradidoID
        : userId !== userIdBefore
    ) {
      m.route.set(redirectPage ?? '/overview', null, { replace: true })
      return
    }
    if (verifyLoginResult.success) {
      await signInAs(verifyLoginResult.value.verifyLogin)
      m.route.set(redirectPage ?? '/overview', null, { replace: true })
    } else {
      // A token the server does not take is none. The sign-out loads the wallet anew, at the
      // page named: one for members asks for the sign-in there and goes on to it after.
      logout(redirectPage ?? '/login')
    }
  } else {
    m.route.set(redirectPage ?? '/login', null, { replace: true })
  }
}
