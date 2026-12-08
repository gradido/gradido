import { LITE_TOKEN_KEY } from '@frontend/utils/liteToken'
import m from 'mithril'
import { Uuidv4, uuidv4Schema } from 'shared/browser'
import * as v from 'valibot'
import { isAdminShareOrigin } from '@/browser/admin'
import { logoutSchema, startLiteSessionSchema, updateUserInfosSchema } from '@/data/Account.schema'
import { Member, memberSchema, verifyLoginSchema } from '@/data/Member.schema'
import { updateLanguage } from '@/graphql/account'
import { request } from '@/graphql/client'
import { logout as logoutDocument, startLiteSession, verifyLogin } from '@/graphql/member'
import { setLocale } from '@/i18n'
import { DeviceStore, DeviceStoreBasicType } from '../store/DeviceStore'
import { ownPathSchema } from './Path.schema'

/** Where the wallet keeps its state in localStorage; the key of the old wallet. */
const STATE_KEY = 'gradido-frontend'

/**
 * Where the token is kept, for the wallet and the admin interface together. On a deployment
 * they share one origin and so one localStorage: a renewal in one app renews both, a logout in
 * one ends both. The admin and the old wallet read the same key, and a test in each holds it.
 */
const AUTH_TOKEN_KEY = 'auth-token'

/**
 * The device's long-lived sign-in ("Angemeldet bleiben"), in the old wallet's key and form
 * (@frontend/utils/liteToken.js): the token, and the gradidoID of the member it is of, lowercased.
 * Taken where the session of the hour has run out; it reaches the harmless part of the wallet
 * only (backend LITE_RIGHTS). Not in `auth-token`, which the admin interface takes its session
 * from: it reads this key only once its own session is over (admin/src/utils/liteToken.ts).
 */
const liteTokenSchema = v.fallback(
  v.nullable(v.object({ token: v.pipe(v.string(), v.nonEmpty()), member: v.string() })),
  null,
)

const sessionStateSchema = v.fallback(
  v.object({
    member: v.fallback(v.nullable(memberSchema), null),
    language: v.fallback(v.nullable(v.string()), null),
    // A language chosen while nobody was signed in: the next sign-in keeps it, and saves it
    // to the account, instead of taking the account's.
    preLoginLanguage: v.fallback(v.nullable(v.string()), null),
  }),
  { member: null, language: null, preLoginLanguage: null },
)

// What the wallet reads out of the token's middle part; `exp` and `iat` in seconds.
const tokenPayloadSchema = v.object({
  sub: uuidv4Schema,
  exp: v.number(),
  iat: v.optional(v.number()),
})

/**
 * What is kept there: the token, and in `at` when this device received it, by this device's
 * clock (ms since the epoch). The session's end is counted from there with the token's lifetime
 * (`exp - iat`). Not from `iat` or `exp` themselves, which are the server's clock: a device
 * whose clock is hours off would read every session as over, or as still running.
 *
 * `at` would better be called `receivedAt`. The name stays as long as the admin and the old
 * wallet read this entry: each takes it only with a number in `at`.
 * `at` is to be set exactly at the place where the token arrives from the server.
 * `tokenMemberId` and `endsAt` are read out of the token here, so an invalid token in
 * localStorage is null.
 */
export const authTokenSchema = v.fallback(
  v.nullable(
    v.pipe(
      v.object({
        token: v.pipe(v.string(), v.nonEmpty()),
        at: v.pipe(v.number(), v.finite()),
      }),
      v.transform((input) => {
        /**
         * `tokenMemberId`: the gradidoID of the member `token` was issued to (its `sub`),
         * lowercased -- read, not verified: the server verifies every request.
         * `endsAt`: when the session ends by this device's clock (ms since the epoch), the
         * token's lifetime counted from `at`. A token without `iat` keeps its `exp`.
         * A token whose middle part is not base64 of JSON, or lacks one of the two, is no
         * token at all: null, the wallet starts signed out.
         */
        try {
          const payload = input.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
          const { sub, exp, iat } = v.parse(tokenPayloadSchema, JSON.parse(atob(payload)))
          return {
            ...input,
            tokenMemberId: sub,
            endsAt: iat === undefined ? exp * 1000 : input.at + (exp - iat) * 1000,
          }
        } catch {
          return null
        }
      }),
    ),
  ),
  null,
)

export type AuthToken = v.InferOutput<typeof authTokenSchema>

export class AuthTokenStore extends DeviceStore<typeof authTokenSchema> {
  /**
   * The gradidoID of the member whose token lay in localStorage when this tab last looked, or
   * undefined where none lay there. Tells a renewal for the same member from somebody new signing
   * in: another tab's token is in localStorage already when this tab hears of it.
   */
  #lastSeenMemberId?: Uuidv4

  constructor() {
    super(AUTH_TOKEN_KEY, authTokenSchema, DeviceStoreBasicType.Object)
    this.#lastSeenMemberId = this.state?.tokenMemberId
    this.subscribe(() => {
      const tokenMemberId = this.state?.tokenMemberId
      // Another tab signed somebody else in, signed out, or localStorage was cleared: loaded
      // anew, a page for members asks for the sign-in (routes.ts, `authGuard`) and goes on there
      // after it.
      if (this.#lastSeenMemberId !== undefined && tokenMemberId !== this.#lastSeenMemberId) {
        location.reload()
      }
      this.#lastSeenMemberId = tokenMemberId
    })
  }

  set(value: AuthToken) {
    // A sign-out here loads the wallet anew by itself (Session.revoke).
    if (
      value &&
      this.#lastSeenMemberId !== undefined &&
      value.tokenMemberId !== this.#lastSeenMemberId
    ) {
      // reload page, this means all js state/memory will be cleared and started freshly over
      location.reload()
    }
    this.#lastSeenMemberId = value?.tokenMemberId
    super.set(value)
  }
}

export class Session extends DeviceStore<typeof sessionStateSchema> {
  #authToken: AuthTokenStore
  #liteToken = new DeviceStore(LITE_TOKEN_KEY, liteTokenSchema, DeviceStoreBasicType.Object)
  readonly #tokenListeners = new Set<() => void>()
  constructor() {
    super(STATE_KEY, sessionStateSchema, DeviceStoreBasicType.Object)
    this.#authToken = new AuthTokenStore()
    this.#authToken.subscribe(() => this.#tokenChanged())
    // A member kept without their token: the admin interface signed out, or signed somebody
    // else in (it shares the token, not the member). The member goes, the token stays. The page
    // opened stays as well: a page for members asks the server whose the token is, or for the
    // sign-in (routes.ts, `authGuard`), and the address of a mail or a profile is not lost.
    const kept = this.state
    if (kept.member && kept.member.gradidoID !== this.#authToken.state?.tokenMemberId) {
      this.set({ ...kept, member: null })
    }
  }

  /*
   * @return auth token
   */
  get token() {
    return this.#authToken.state?.token
  }
  updateToken(token: string): boolean {
    const parsedAuthToken = v.parse(authTokenSchema, { token, at: Date.now() })
    if (!parsedAuthToken) {
      return false
    }
    this.#authToken.set(parsedAuthToken)
    this.#tokenChanged()
    return true
  }
  /**
   * Calls `listener` where this tab or another one took a new token: a sign-in, a renewal. For
   * the life of the tab, as `subscribe`.
   */
  onTokenChange(listener: () => void) {
    this.#tokenListeners.add(listener)
  }
  #tokenChanged() {
    this.#tokenListeners.forEach((listener) => listener())
  }
  secondsLeft() {
    return Math.max(0, Math.floor(((this.#authToken.state?.endsAt ?? 0) - Date.now()) / 1000))
  }
  /**
   * Takes the member the server named as signed in, in the language to show. A language chosen
   * before is saved to the account, unless another one was chosen while the texts came: that one
   * is saved by the choice itself, signed in by then, and an older save after it would undo it.
   */
  async login(member: Member) {
    // read as the answer came, before the sign-in takes it: a choice made meanwhile counts
    const kept = this.state
    const { preLoginLanguage } = kept
    const language = preLoginLanguage ?? member.language
    this.set({ ...kept, member, language, preLoginLanguage: null })
    const shown = await setLocale(language)
    if (shown && preLoginLanguage && preLoginLanguage !== member.language) {
      // not said where it fails: the language shown is the chosen one all the same
      await request(updateLanguage, { locale: preLoginLanguage }, updateUserInfosSchema)
    }
  }

  /**
   * "Angemeldet bleiben" as ticked at the sign-in: the server's long-lived sign-in of this device
   * kept for the member just signed in, else the one kept before let go. Where the server gives
   * none, the member is signed in for the hour all the same.
   */
  async keepSignedIn(wanted: boolean) {
    const memberId = this.#authToken.state?.tokenMemberId
    const answer = wanted ? await request(startLiteSession, {}, startLiteSessionSchema) : undefined
    this.#liteToken.set(
      answer?.success && memberId
        ? { token: answer.value.startLiteSession, member: memberId }
        : null,
    )
  }

  /**
   * The way in for a member the admin interface hands over (`/authenticate`). Where the two
   * share an origin they share the token, which is there already; from another origin it
   * comes in the address (`?token=`). The server says whose it is, and the way goes on to the
   * page of the wallet `?redirect=` names, else to the overview. Where it takes the token for
   * none, the way goes on to that page all the same: one for members asks for the sign-in and
   * goes on there after it, as any link into the wallet does.
   */
  async loginFromAdmin({ token }: { token?: string }) {
    // Without a token as well: the page's own guard asks for the sign-in.
    // From the address itself, not Mithril's `redirect`: Mithril decodes a query twice, and the
    // page to go on to has a query of its own (`%2520` came back as a space, no own path).
    // TODO: Use Mithril route
    const redirectParseResult = v.safeParse(
      ownPathSchema,
      new URLSearchParams(location.search).get('redirect'),
    )
    const redirect = redirectParseResult.success ? redirectParseResult.output : '/overview'
    // A token handed over that cannot be read: the one kept on this device is nobody the admin
    // meant, so it is put away rather than asked about. The page asked for still opens, and
    // one for members asks for the sign-in and goes on there after it.
    if (!isAdminShareOrigin && token && !this.updateToken(token)) {
      this.revoke(redirect)
      return
    }
    // Else the page asked for decides: one for members asks for the sign-in (routes.ts,
    // `authGuard`) and goes on there after it.
    await this.signInWithKeptToken()

    m.route.set(redirect, null, {
      replace: true,
    })
  }

  /**
   * Signs in the member the kept token is of, as the server names them: a token without its
   * member here -- the admin interface shares the token, not the member; `/authenticate`. Says
   * whether somebody is signed in after it.
   */
  async signInWithKeptToken() {
    if (this.validToken()) {
      const answer = await request(verifyLogin, {}, verifyLoginSchema)
      // Only with a token of that member still kept: another tab (the admin's as well) may have
      // put another one meanwhile, which `request` then did not replace. The answer's own
      // renewal is of the same member.
      if (
        answer.success &&
        answer.value.verifyLogin.gradidoID === this.#authToken.state?.tokenMemberId
      ) {
        await this.login(answer.value.verifyLogin)
      }
    }
    return this.isLoggedIn()
  }

  /**
   * Ends the session, and loads the wallet anew at `leaveTo`: nothing of it stays in memory. A
   * language chosen while nobody was signed in stays for the next sign-in, also where a token
   * nobody signed in with is put away; after a sign-in there is none.
   * Send logout request to backend, for logout event
   */
  async logout() {
    const asking = this.holder()
    // Signs out: the server first, then the wallet is loaded anew at the sign-in, whatever it said.
    if (this.isLoggedIn()) {
      // a revoked certificate is the sign-out's to end, at `leaveTo`, not the client's
      // the device's long-lived sign-in ends with it, at the server as well
      await request(logoutDocument, { liteToken: this.#liteFor() }, logoutSchema, {
        signingOut: true,
      })
    }
    // somebody else signed in meanwhile, in another tab: their session stays (and this tab
    // reloads for it, AuthTokenStore)
    if (asking.sameMember()) {
      this.revoke()
    }
  }

  revoke(leaveTo = '/login') {
    this.set(v.parse(sessionStateSchema, { ...this.state, member: null }))
    this.#authToken.set(null)
    this.#liteToken.set(null)
    location.assign(leaveTo)
  }

  /**
   * The session as it is held now. After an await, its checks say whether it still is: by the
   * same member (an answer for them, a sign-out), or by the same token (what the server said of
   * that one; a renewal meanwhile is another).
   * The same member is the one signed in here and the one the kept token names: another tab that
   * signs somebody in writes the token first and the member after it, and a renewal keeps both.
   * Taken as the question is sent, checked against localStorage after it: the other tab's
   * writing is there before this tab hears of it (the storage event comes later).
   */
  holder() {
    const memberId = this.state.member?.gradidoID
    const kept = this.#authToken.state
    const tokenMemberId = kept?.tokenMemberId
    const token = kept?.token
    return {
      memberId,
      sameMember: () =>
        this.state.member?.gradidoID === memberId &&
        this.#authToken.state?.tokenMemberId === tokenMemberId,
      sameToken: () => this.token === token,
    }
  }

  /**
   * Whether a session runs: a token, and more than five seconds before it ends -- one that ends
   * within them would be over before the first answer --, or the device keeps its member signed in.
   */
  isLoggedIn() {
    // each read once: every read parses localStorage anew
    const token = this.#authToken.state
    return (
      this.#isTokenMember(this.state.member, token) &&
      (this.isTokenValid(token) || this.#liteFor(token) !== undefined)
    )
  }
  /** Whether the device keeps the member signed in beyond the hour ("Angemeldet bleiben"). */
  keepsSignedIn() {
    return this.#liteFor() !== undefined
  }
  /** The device's long-lived token for the member the kept token is of, or undefined. */
  liteToken() {
    return this.#liteFor()
  }
  // the long-lived token kept for the member the kept token is of, who may have run out
  #liteFor(token = this.#authToken.state) {
    const lite = this.#liteToken.state
    return lite && lite.member === token?.tokenMemberId ? lite.token : undefined
  }
  // the member signed in here is the one the kept token is of: another one is somebody the
  // admin interface (it shares the token) does not speak for
  #isTokenMember(member: Member | null, token: AuthToken) {
    return member !== null && member.gradidoID === token?.tokenMemberId
  }
  isTokenValid(token = this.#authToken.state) {
    return (token?.endsAt ?? 0) - Date.now() > 5000
  }
  /**
   * The token to send a question with: the one kept, while it is valid; after it the device's
   * long-lived one, where it keeps the member signed in.
   */
  validToken() {
    const kept = this.#authToken.state
    return this.isTokenValid(kept) ? kept?.token : this.#liteFor(kept)
  }

  isModerator(): boolean {
    const { member } = this.state
    return this.#isTokenMember(member, this.#authToken.state) && member?.role != null
  }
}

// export const authToken = new AuthTokenStore()
export const session = new Session()
