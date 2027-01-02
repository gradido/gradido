import CONFIG from '@frontend/config'
import m from 'mithril'
import { projectAliasSchema } from 'shared/browser'
import * as v from 'valibot'
import { BASE_PATH } from '@/browser/basePath'
import { AuthLayout } from '@/components/layout/auth/AuthLayout'
import { DashboardLayout } from '@/components/layout/dashboard/DashboardLayout'
import { authWay } from '@/data/AuthWayAttrs'
import { projectBranding } from '@/data/Resource'
import { SessionStateType, session } from '@/data/Session'
import { t } from '@/i18n'
import { Calculator } from '@/pages/Calculator'
import { ConfirmEmail } from '@/pages/ConfirmEmail'
import { Contributions } from '@/pages/Contributions'
import { ContributionsInfo } from '@/pages/ContributionsInfo'
import { EmailChange } from '@/pages/EmailChange'
import { Gdt } from '@/pages/Gdt'
import { MatchingInfo } from '@/pages/MatchingInfo'
import { MyGradidoCard } from '@/pages/MyGradidoCard'
import { MyThankYouCard } from '@/pages/MyThankYouCard'
import { NotFound } from '@/pages/NotFound'
import { PublicProfile } from '@/pages/PublicProfile'
import { Redeem } from '@/pages/Redeem'
import { Scanner } from '@/pages/Scanner'
import { Send, type SendAttrs } from '@/pages/Send'
import { Support } from '@/pages/Support'
import { SupportInfo } from '@/pages/SupportInfo'
import { Account } from '@/pages/settings/Account'
import { Appearance } from '@/pages/settings/Appearance'
import { Communities } from '@/pages/settings/Communities'
import { FunctionTests } from '@/pages/settings/FunctionTests'
import { GradidoCard } from '@/pages/settings/GradidoCard'
import { Notifications } from '@/pages/settings/Notifications'
import { SettingsList } from '@/pages/settings/SettingsList'
import { ThankYouCard } from '@/pages/settings/ThankYouCard'
import { Visibility } from '@/pages/settings/Visibility'
import { ThankYouCardPayment } from '@/pages/ThankYouCardPayment'
import { ThankYouGreeting } from '@/pages/ThankYouGreeting'
import { counterpartyAddressSchema, Transactions } from '@/pages/Transactions'
import { restClient, restRequest } from '@/rest/client'
import { authWayAttrsSchema, optInSchema } from '@/schema'
import { passwordConfirmation } from '@/store/passwordConfirmation'
import { redirectPath } from '@/store/TabStore'
import { toastError } from './components/ui/Toasts'
import { FORGOT_PASSWORD_LINK } from './data/const'
import { ForgotPassword } from './pages/ForgotPassword'
import { Login, LoginAttrs } from './pages/Login'
import { Register, RegisterAttrs } from './pages/Register'
import { RegisterCommunity } from './pages/RegisterCommunity'
import { ResetPassword, ResetPasswordAttrs } from './pages/ResetPassword'

// keyed: another recipient in the address is another form
const sendRoute: m.RouteResolver<SendAttrs> = {
  onmatch: authGuard,
  render: ({ attrs }) =>
    m(
      DashboardLayout,
      { title: t('pageTitle.send') },
      m(Send, { ...attrs, key: `${attrs.communityIdentifier}/${attrs.userIdentifier}` }),
    ),
}

const notPortedYet = {
  view: () => m('main', `Gradido ${CONFIG.APP_VERSION} (Mithril)`),
}

const loginResolver: m.RouteResolver<LoginAttrs> = {
  render: (vnode) => m(AuthLayout, m(Login, vnode.attrs)),
  onmatch: async ({ code, codeCommunityUuid, project }) => {
    if (session.getSessionStateType() !== SessionStateType.None) {
      // a code no link has is none (authWay)
      const toRedeem = authWay('/redeem', { code, codeCommunityUuid })
      if (toRedeem.params.code && !project) {
        m.route.set(toRedeem.href, toRedeem.params)
      } else {
        m.route.set('/overview')
      }
    } else {
      await projectBanner({ project })
    }
  },
}

/**
 * A link of a project draws every page of the way in with the project's banner in the greeting's
 * place: asked before the page is drawn, so that the greeting does not show first. A project the
 * server does not know draws the greeting.
 */
async function projectBanner({ project }: { project?: unknown }) {
  // a project's name, not what else Mithril reads a query as (`?project[]=` an array)
  const alias = v.safeParse(projectAliasSchema, project)
  if (alias.success) {
    await projectBranding.ensureLoaded({ project: alias.output })
  }
}

const registerResolver: m.RouteResolver<RegisterAttrs> = {
  onmatch: async (attrs) => {
    // refuses a guarantor code beside a project or a link (authWayAttrsSchema): Mithril leads on
    // to the start
    v.parse(authWayAttrsSchema, attrs)
    await projectBanner(attrs)
  },
  render: (vnode) => m(AuthLayout, m(Register, vnode.attrs)),
}

async function validateOptInCode(attrs: ResetPasswordAttrs) {
  // both asked at once; a code of no use leads on without waiting for the banner
  // Mithril shows the page before while this asks, and draws no overtaken answer -- but this
  // would lead away from a page opened meanwhile (the way back, a link of the page before)
  const asked = location.href
  const banner = projectBanner(attrs)
  const validOptInCode = await restRequest(
    (headers) => restClient.api['opt-in']({ code: attrs.optin }).get({ headers }),
    optInSchema,
  )
  if (!validOptInCode.success) {
    if (location.href === asked) {
      toastError(validOptInCode.error.message)
      m.route.set(FORGOT_PASSWORD_LINK)
    }
    return
  }
  await banner
}

// The short address's query and hash go along: a page for members asks for the sign-in at the
// address led to, and goes on there after it, with all of it.
function redirect(address: string) {
  m.route.set(address + location.search + location.hash, null, { replace: true })
}

async function authGuard() {
  // Mithril shows the page before while the server is asked: a page opened from it meanwhile
  // (a link of the page before, the way back) is not to be led away from
  const asked = location.href
  // a token without its member here (the admin interface shares it): the server names them
  if (
    session.getSessionStateType() === SessionStateType.None &&
    !(await session.signInWithKeptToken())
  ) {
    if (location.href !== asked) {
      return
    }
    // The sign-in goes on to the page asked for, with query and hash. From the address, not
    // Mithril's `requestedPath`: that is decoded, and a space is no part of a path.
    redirectPath.set(location.pathname.slice(BASE_PATH.length) + location.search + location.hash)
    // cleanup and redirect to login
    await session.logout()
    await new Promise(() => {
      // Never resolved: the wallet loads anew at the sign-in, and the page for members is never
      // drawn. Resolved, Mithril would draw it once in between, asking the server as nobody.
    })
  }
}

type TabAttrs = {
  tab: string
  /** the page of the tab's list, from 1 */
  page?: string
}

const contributionsResolver: m.RouteResolver<TabAttrs> = {
  onmatch: async () => {
    await authGuard()
    // A project account does not create.
    if (session.state.member?.creationAllowed === false) {
      m.route.set('/overview')
    }
  },
  render: ({ attrs: { tab, page } }) =>
    m(
      DashboardLayout,
      {
        title: t('pageTitle.contributions'),
        aside: m(ContributionsInfo, { tab }),
        asideOnPhone: true,
      },
      m(Contributions, { tab, page }),
    ),
}

const supportResolver: m.RouteResolver<TabAttrs> = {
  onmatch: authGuard,
  render: ({ attrs: { tab, page } }) =>
    m(
      DashboardLayout,
      { title: t('pageTitle.support'), aside: m(SupportInfo, { tab }) },
      m(Support, { tab, page }),
    ),
}

const transactionsResolver: m.RouteResolver = {
  onmatch: authGuard,
  render: ({ attrs }) =>
    m(
      DashboardLayout,
      { title: t('pageTitle.transactions') },
      m(Transactions, { counterparty: v.parse(counterpartyAddressSchema, attrs) }),
    ),
}

/**
 * The settings take the session of the hour: the device's long-lived sign-in is asked for the
 * password first. Without it the wallet stays where it was.
 */
async function settingsGuard() {
  const asked = location.href
  const shown = m.route.get() as string | undefined
  await authGuard()
  if (
    session.getSessionStateType() === SessionStateType.Lite &&
    !(await passwordConfirmation.ask()) &&
    location.href === asked
  ) {
    m.route.set(shown ?? '/overview', null, { replace: true })
  }
}

export const routes: m.RouteDefs = {
  '/': { onmatch: () => redirect('/login') },
  '/login': loginResolver,
  '/login/:code': loginResolver,
  '/register': registerResolver,
  '/register/:code': registerResolver,
  '/register-community': {
    onmatch: projectBanner,
    render: () => m(AuthLayout, m(RegisterCommunity)),
  },
  '/forgot-password': {
    onmatch: projectBanner,
    render: () => m(AuthLayout, m(ForgotPassword)),
  },
  '/forgot-password/:comingFrom': {
    onmatch: projectBanner,
    render: (vnode) => m(AuthLayout, m(ForgotPassword, vnode.attrs)),
  },
  '/reset-password/:optin': {
    // the row says which page it is, not the query: `?checkEmailRoute=` would make it another
    render: (vnode) => m(AuthLayout, m(ResetPassword, { ...vnode.attrs, checkEmailRoute: false })),
    onmatch: validateOptInCode,
  },
  '/reset-password/:optin/:code': {
    // the row says which page it is, not the query: `?checkEmailRoute=` would make it another
    render: (vnode) => m(AuthLayout, m(ResetPassword, { ...vnode.attrs, checkEmailRoute: false })),
    onmatch: validateOptInCode,
  },
  '/checkEmail/:optin': {
    render: (vnode) => m(AuthLayout, m(ResetPassword, { ...vnode.attrs, checkEmailRoute: true })),
    onmatch: validateOptInCode,
  },
  '/checkEmail/:optin/:code': {
    render: (vnode) => m(AuthLayout, m(ResetPassword, { ...vnode.attrs, checkEmailRoute: true })),
    onmatch: validateOptInCode,
  },
  '/email-change/revoke/:changeCode': {
    onmatch: projectBanner,
    render: ({ attrs: { changeCode } }) =>
      m(AuthLayout, m(EmailChange, { changeCode, revoking: true })),
  },
  '/email-change/:changeCode': {
    onmatch: projectBanner,
    render: ({ attrs: { changeCode } }) =>
      m(AuthLayout, m(EmailChange, { changeCode, revoking: false })),
  },
  '/confirm-email/:confirmationCode': {
    onmatch: projectBanner,
    render: (vnode) => m(AuthLayout, m(ConfirmEmail, vnode.attrs)),
  },
  '/u/:identifier': {
    onmatch: projectBanner,
    render: (vnode) => m(AuthLayout, m(PublicProfile, vnode.attrs)),
  },
  '/authenticate': {
    onmatch: async (vnode) => await session.loginFromAdmin(vnode),
  },
  '/overview': {
    onmatch: authGuard,
    render: () =>
      m(DashboardLayout, {
        title: t('pageTitle.overview', { name: session.state.member?.firstName ?? '' }),
      }),
  },
  '/send': sendRoute,
  '/send/:communityIdentifier': sendRoute,
  '/send/:communityIdentifier/:userIdentifier': sendRoute,
  '/transactions': transactionsResolver,
  '/gdt': {
    onmatch: authGuard,
    render: () => m(DashboardLayout, { title: t('pageTitle.gdt') }, m(Gdt)),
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
        // TODO: change because karte is a german word
        '/matching/karte': {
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
    render: () =>
      m(DashboardLayout, { title: t('pageTitle.thank-you-greeting') }, m(ThankYouGreeting)),
  },
  // the tools held out to somebody else: on a phone the page needs the whole width
  '/calculator': {
    onmatch: authGuard,
    render: () => m(DashboardLayout, { bare: 'phone', atHeading: true }, m(Calculator)),
  },
  '/scan': {
    onmatch: authGuard,
    render: () => m(DashboardLayout, { title: t('pageTitle.scanner'), bare: 'phone' }, m(Scanner)),
  },
  '/my-gradido-card': {
    onmatch: authGuard,
    render: () =>
      m(
        DashboardLayout,
        { title: t('pageTitle.my-gradido-card'), bare: 'phone' },
        m(MyGradidoCard),
      ),
  },
  '/my-thank-you-card': {
    onmatch: authGuard,
    render: () =>
      m(
        DashboardLayout,
        { title: t('pageTitle.my-thank-you-card'), bare: 'phone' },
        m(MyThankYouCard),
      ),
  },
  // no heading: the step below it says what the page is, on the device it is used on
  '/dk/:code': {
    onmatch: authGuard,
    // keyed: another card is another payment, not this one's state under its address
    render: ({ attrs: { code } }) =>
      m(DashboardLayout, m(ThankYouCardPayment, { code, key: code })),
  },
  '/settings': {
    onmatch: settingsGuard,
    render: () =>
      m(DashboardLayout, { title: t('pageTitle.settings'), settingsMenu: true }, m(SettingsList)),
  },
  '/settings/account': {
    onmatch: settingsGuard,
    render: () =>
      m(DashboardLayout, { title: t('pageTitle.settings'), settingsMenu: true }, m(Account)),
  },
  '/settings/appearance': {
    onmatch: settingsGuard,
    render: () =>
      m(DashboardLayout, { title: t('pageTitle.settings'), settingsMenu: true }, m(Appearance)),
  },
  '/settings/gradido-card': {
    onmatch: settingsGuard,
    render: () =>
      m(DashboardLayout, { title: t('pageTitle.settings'), settingsMenu: true }, m(GradidoCard)),
  },
  '/settings/thank-you-card': {
    onmatch: settingsGuard,
    render: ({ attrs: { block } }) =>
      m(
        DashboardLayout,
        { title: t('pageTitle.settings'), settingsMenu: true },
        m(ThankYouCard, { block }),
      ),
  },
  '/settings/visibility': {
    onmatch: settingsGuard,
    render: () =>
      m(DashboardLayout, { title: t('pageTitle.settings'), settingsMenu: true }, m(Visibility)),
  },
  '/settings/notifications': {
    onmatch: settingsGuard,
    render: () =>
      m(DashboardLayout, { title: t('pageTitle.settings'), settingsMenu: true }, m(Notifications)),
  },
  '/settings/function-tests': {
    onmatch: settingsGuard,
    render: () =>
      m(DashboardLayout, { title: t('pageTitle.settings'), settingsMenu: true }, m(FunctionTests)),
  },
  ...(CONFIG.HUMHUB_ACTIVE
    ? {
        '/settings/communities': {
          onmatch: settingsGuard,
          render: () =>
            m(
              DashboardLayout,
              { title: t('pageTitle.settings'), settingsMenu: true },
              m(Communities),
            ),
        },
      }
    : {}),
  // the one address of the settings that works in every community: the news link to it
  // TODO: check if still needed
  '/settings/extern': {
    onmatch: () => redirect(CONFIG.HUMHUB_ACTIVE ? '/settings/communities' : '/settings'),
  },
  '/redeem/:code': {
    onmatch: projectBanner,
    // keyed as the card's page: another link is another page
    render: ({ attrs }) =>
      m(AuthLayout, { hideGreeting: true }, m(Redeem, { ...attrs, key: attrs.code })),
  },
  '/:path...': {
    onmatch: projectBanner,
    render: () => m(AuthLayout, m(NotFound)),
  },
}
