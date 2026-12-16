// AI-GENERATED — not an architecture reference

import { fullName } from 'core'
import { dbInsertEvent, EventType } from 'database'
import { Elysia } from 'elysia'
import { getLogger } from 'log4js'
import * as v from 'valibot'
import { encode } from '@/auth/JWT'
import { RIGHTS } from '@/auth/RIGHTS'
import { CONFIG } from '@/config'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import {
  checkLoginCredentials,
  EMAIL_NOT_CONFIRMED,
  LoginRefusal,
  NO_PASSWORD_YET,
  NO_USER,
} from '@/data/LoginCredentials.logic'
import { UserResolver } from '@/graphql/resolver/UserResolver'
import { createUserSchema } from '@/interactions/registerUser'
import { registerUser } from '@/interactions/registerUser/registerUser.context'
import { html } from '@/server/html'
import {
  csrfHolds,
  csrfTokenOf,
  endSession,
  LITE_WALLET_LOGIN_PATH,
  LITE_WALLET_PATH,
  liteWalletAuth,
  startSession,
} from './liteWalletAuth'
import {
  forgotPasswordFormSchema,
  loginFormSchema,
  logoutFormSchema,
  registerFormSchema,
  setPasswordFormSchema,
} from './liteWalletForms.schema'
import { languageOf, liteWalletPage, liteWalletText } from './liteWalletPage'

const REGISTER_PATH = `${LITE_WALLET_PATH}/register`
const FORGOT_PASSWORD_PATH = `${LITE_WALLET_PATH}/forgot-password`

const REFUSAL_TEXT: Record<LoginRefusal, string> = {
  [NO_USER]: 'noUser',
  [EMAIL_NOT_CONFIRMED]: 'emailNotConfirmed',
  [NO_PASSWORD_YET]: 'noPasswordYet',
}

// What setPassword throws (UserResolver), and what the lite wallet says to it. Anything else is
// a failure of the server and goes on as one.
const PASSWORD_REFUSALS: [string, string][] = [
  ['Please enter a valid password', 'passwordRules'],
  ['Could not login with emailVerificationCode', 'linkInvalid'],
  ['Email was sent more than', 'linkInvalid'],
]

// A Response, not a string: Elysia's Node adapter sends a string as text/plain, whatever was set.
// No cache keeps a page with a form token or a member's name.
const htmlAnswer = (document: string): Response =>
  new Response(document, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  })

const createLogger = (method: string) =>
  getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.liteWallet.${method}`)

/** A field with its label above it; without CSS the line break keeps it there. */
const field = (name: string, label: string, type: string, autocomplete: string, value = '') => [
  html`<p><label for="${name}">${label}</label><br>`,
  html`<input class="field" id="${name}" name="${name}" type="${type}" autocomplete="${autocomplete}" required value="${value}"></p>`,
]

/**
 * A form of the lite wallet: what went wrong above it, the token of the browser in it.
 * ⛔ `fields` is markup and goes in as it is.
 */
const form = (
  action: string,
  csrf: string,
  problem: string | undefined,
  fields: string[],
  button: string,
) => [
  ...(problem ? [html`<p class="error" role="alert">${problem}</p>`] : []),
  html`<form method="post" action="${action}">`,
  html`<input type="hidden" name="csrf" value="${csrf}">`,
  ...fields,
  html`<p><button type="submit">${button}</button></p>`,
  '</form>',
]

/** A page that says one thing, with the way on below it. */
const messagePage = (language: string, title: string, message: string, link?: [string, string]) =>
  htmlAnswer(
    liteWalletPage(language, title, [
      html`<h2>${title}</h2>`,
      html`<p>${message}</p>`,
      ...(link ? [html`<p><a href="${link[0]}">${link[1]}</a></p>`] : []),
    ]),
  )

function loginPage(language: string, csrf: string, problem?: string, email = ''): string {
  const t = liteWalletText(language)
  return liteWalletPage(language, t('signIn'), [
    ...form(
      LITE_WALLET_LOGIN_PATH,
      csrf,
      problem && t(problem),
      [
        ...field('email', t('email'), 'email', 'username', email),
        ...field('password', t('password'), 'password', 'current-password'),
      ],
      t('signIn'),
    ),
    html`<p class="links"><a href="${FORGOT_PASSWORD_PATH}">${t('forgotPassword')}</a></p>`,
    html`<p class="links">${t('noAccountYet', { communityName: CONFIG.COMMUNITY_NAME })} <a href="${REGISTER_PATH}">${t('signUp')}</a></p>`,
  ])
}

type Registration = { firstName: string; lastName: string; email: string }

function registerPage(
  language: string,
  csrf: string,
  problem?: string,
  { firstName, lastName, email }: Registration = { firstName: '', lastName: '', email: '' },
): string {
  const t = liteWalletText(language)
  return liteWalletPage(language, t('signUp'), [
    ...form(
      REGISTER_PATH,
      csrf,
      problem && t(problem),
      [
        ...field('firstName', t('firstName'), 'text', 'given-name', firstName),
        ...field('lastName', t('lastName'), 'text', 'family-name', lastName),
        ...field('email', t('email'), 'email', 'email', email),
        html`<p><label><input type="checkbox" name="agree" value="yes" required> ${t('agreeBefore')}<a href="${t('privacyUrl')}">${t('agreeLink')}</a>${t('agreeAfter')}</label></p>`,
      ],
      t('signUp'),
    ),
    html`<p class="links">${t('haveAccount', { communityName: CONFIG.COMMUNITY_NAME })} <a href="${LITE_WALLET_LOGIN_PATH}">${t('signIn')}</a></p>`,
  ])
}

function forgotPasswordPage(language: string, csrf: string, problem?: string, email = ''): string {
  const t = liteWalletText(language)
  return liteWalletPage(language, t('forgotPassword'), [
    html`<p>${t('forgotHeading')}</p>`,
    ...form(
      FORGOT_PASSWORD_PATH,
      csrf,
      problem && t(problem),
      field('email', t('email'), 'email', 'email', email),
      t('sendNow'),
    ),
    html`<p class="links"><a href="${LITE_WALLET_LOGIN_PATH}">${t('signIn')}</a></p>`,
  ])
}

function setPasswordPage(language: string, action: string, csrf: string, problem?: string): string {
  const t = liteWalletText(language)
  return liteWalletPage(language, t('newPassword'), [
    html`<p>${t('resetHeading')}</p>`,
    ...form(
      action,
      csrf,
      problem && t(problem),
      [
        ...field('password', t('newPassword'), 'password', 'new-password'),
        ...field('repeat', t('repeatPassword'), 'password', 'new-password'),
        html`<p>${t('passwordRules')}</p>`,
      ],
      t('save'),
    ),
    ...(problem === 'linkInvalid'
      ? [html`<p class="links"><a href="${FORGOT_PASSWORD_PATH}">${t('forgotPassword')}</a></p>`]
      : []),
  ])
}

/**
 * Setting the password with the code of a mail, at `<path>/<code>`: after the registration
 * (checkEmail) and after a forgotten password (reset-password). The mails of a registration or a
 * forgotten password made in the lite wallet lead here, the others to the wallet.
 */
const setPasswordRoutes = (path: string, doneText: string) =>
  new Elysia()
    .get(`/${path}/:code`, ({ request, params: { code }, cookie }) =>
      htmlAnswer(
        setPasswordPage(
          languageOf(request),
          `${LITE_WALLET_PATH}/${path}/${code}`,
          csrfTokenOf(cookie),
        ),
      ),
    )
    .post(`/${path}/:code`, async ({ request, params: { code }, body, cookie }) => {
      const language = languageOf(request)
      const t = liteWalletText(language)
      const action = `${LITE_WALLET_PATH}/${path}/${code}`
      const sent = v.safeParse(setPasswordFormSchema, body)
      if (!sent.success || !csrfHolds(cookie, sent.output.csrf)) {
        return htmlAnswer(setPasswordPage(language, action, csrfTokenOf(cookie), 'formExpired'))
      }
      if (sent.output.password !== sent.output.repeat) {
        return htmlAnswer(
          setPasswordPage(language, action, csrfTokenOf(cookie), 'passwordsDontMatch'),
        )
      }
      try {
        await new UserResolver().setPassword(code, sent.output.password)
      } catch (error) {
        const message = error instanceof Error ? error.message : ''
        const refusal = PASSWORD_REFUSALS.find(([said]) => message.startsWith(said))
        if (!refusal) {
          throw error
        }
        return htmlAnswer(setPasswordPage(language, action, csrfTokenOf(cookie), refusal[1]))
      }
      return messagePage(language, t('thanks'), t(doneText), [LITE_WALLET_LOGIN_PATH, t('signIn')])
    })

/**
 * The lite wallet: plain HTML forms for browsers that cannot run the wallet. The session is a
 * cookie (liteWalletAuth.ts); everything else it does, it does as the GraphQL API does.
 */
export const liteWalletRoutes = new Elysia({ prefix: LITE_WALLET_PATH })
  .use(liteWalletAuth)
  .get(
    '/',
    ({ member, cookie }) => {
      const t = liteWalletText(member.language)
      return htmlAnswer(
        liteWalletPage(
          member.language,
          t('signIn'),
          form(
            `${LITE_WALLET_PATH}/logout`,
            csrfTokenOf(cookie),
            undefined,
            [
              html`<p>${t('signedInAs', { name: fullName(member.firstName ?? '', member.lastName ?? '') })}</p>`,
            ],
            t('signOut'),
          ),
        ),
      )
    },
    { liteWalletRights: [RIGHTS.VERIFY_LOGIN] },
  )
  .get('/login', ({ request, cookie }) =>
    htmlAnswer(loginPage(languageOf(request), csrfTokenOf(cookie))),
  )
  .post('/login', async ({ request, body, cookie, set, status }) => {
    const language = languageOf(request)
    const sent = v.safeParse(loginFormSchema, body)
    if (!sent.success || !csrfHolds(cookie, sent.output.csrf)) {
      return htmlAnswer(loginPage(language, csrfTokenOf(cookie), 'formExpired'))
    }
    const { email, password } = sent.output
    const logger = createLogger('login')
    const credentials = await checkLoginCredentials(email, password, logger)
    if (!credentials.success) {
      return htmlAnswer(
        loginPage(language, csrfTokenOf(cookie), REFUSAL_TEXT[credentials.error], email),
      )
    }
    const member = credentials.value
    startSession(cookie, encode(member.gradidoId))
    await dbInsertEvent({
      type: EventType.USER_LOGIN,
      affectedUserId: member.id,
      actingUserId: member.id,
    })
    logger.info('successful Login')
    set.headers.location = LITE_WALLET_PATH
    return status(303)
  })
  .post(
    '/logout',
    async ({ member, body, cookie, set, status }) => {
      const sent = v.safeParse(logoutFormSchema, body)
      if (!sent.success || !csrfHolds(cookie, sent.output.csrf)) {
        set.headers.location = LITE_WALLET_PATH
        return status(303)
      }
      endSession(cookie)
      await dbInsertEvent({
        type: EventType.USER_LOGOUT,
        affectedUserId: member.id,
        actingUserId: member.id,
      })
      set.headers.location = LITE_WALLET_LOGIN_PATH
      return status(303)
    },
    { liteWalletRights: [RIGHTS.LOGOUT] },
  )
  .get('/register', ({ request, cookie }) =>
    htmlAnswer(registerPage(languageOf(request), csrfTokenOf(cookie))),
  )
  .post('/register', async ({ request, body, cookie }) => {
    const language = languageOf(request)
    const t = liteWalletText(language)
    const sent = v.safeParse(registerFormSchema, body)
    if (!sent.success || !csrfHolds(cookie, sent.output.csrf)) {
      return htmlAnswer(registerPage(language, csrfTokenOf(cookie), 'formExpired'))
    }
    if (sent.output.agree !== 'yes') {
      return htmlAnswer(registerPage(language, csrfTokenOf(cookie), 'agreeMissing', sent.output))
    }
    const input = v.safeParse(createUserSchema, { ...sent.output, language })
    if (!input.success) {
      return htmlAnswer(registerPage(language, csrfTokenOf(cookie), 'checkInput', sent.output))
    }
    // The same answer for a new and for a known address: the mail tells the two apart.
    await registerUser(
      input.output,
      createLogger('register'),
      `${CONFIG.COMMUNITY_URL}${LITE_WALLET_PATH}/checkEmail/`,
    )
    return messagePage(language, t('thanks'), t('registered'))
  })
  .get('/forgot-password', ({ request, cookie }) =>
    htmlAnswer(forgotPasswordPage(languageOf(request), csrfTokenOf(cookie))),
  )
  .post('/forgot-password', async ({ request, body, cookie }) => {
    const language = languageOf(request)
    const t = liteWalletText(language)
    const sent = v.safeParse(forgotPasswordFormSchema, body)
    if (!sent.success || !csrfHolds(cookie, sent.output.csrf)) {
      return htmlAnswer(forgotPasswordPage(language, csrfTokenOf(cookie), 'formExpired'))
    }
    try {
      await new UserResolver().forgotPassword(
        sent.output.email,
        `${CONFIG.COMMUNITY_URL}${LITE_WALLET_PATH}/reset-password/`,
      )
    } catch (error) {
      if (!(error instanceof Error && error.message.startsWith('Email already sent'))) {
        throw error
      }
      return htmlAnswer(
        forgotPasswordPage(language, csrfTokenOf(cookie), 'emailAlreadySent', sent.output.email),
      )
    }
    return messagePage(language, t('thanks'), t('emailSent'))
  })
  .use(setPasswordRoutes('checkEmail', 'verified'))
  .use(setPasswordRoutes('reset-password', 'passwordChanged'))
