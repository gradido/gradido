import { LITE_TOKEN_KEY } from '@frontend/utils/liteToken'
import { nonEmptyStringSchema } from 'config-schema/schema'
import m from 'mithril'
import { isLiteToken, logoutResultSchema, Uuidv4String, uuidv4StringSchema } from 'shared/browser'
import * as v from 'valibot'
import { isAdminShareOrigin } from '@/browser/admin'
import { BASE_PATH } from '@/browser/basePath'
import { toastError, toastErrorAfterReload, toastSuccess } from '@/components/ui/Toasts'
import { updateUserInfos } from '@/graphql/account'
import { request } from '@/graphql/client'
import { Language, setLocale, t } from '@/i18n'
import { restClient, restRequest } from '@/rest/client'
import { TokenRefused } from '@/rest/TokenRefused'
import { booleanAnswer } from '@/schema/Answer'
import { BackendMember, Member, memberSchema } from '@/schema/Member'
import { ownPathSchema } from '../schema/Path'
import { DeviceStore, DeviceStoreBasicType } from '../store/DeviceStore'
import { FULL_AUTH_TOKEN_VALID_BUFFER_MS } from './const'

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
 * from: it reads this key once its own session is over, and ends it when the moderator signs out
 * there (admin/src/utils/liteToken.ts).
 */
// TODO: one name for the member of both tokens: `member` here, `tokenMemberId` in AuthToken
const liteTokenSchema = v.fallback(
  v.nullable(v.object({ token: nonEmptyStringSchema, member: uuidv4StringSchema })),
  null,
)
export type LiteToken = v.InferOutput<typeof liteTokenSchema>

/** The windows a member can close without an answer: they wait for the next start. */
export const CLOSABLE_FIRST_LOGIN_WINDOWS = ['alias', 'firstCreation'] as const

export type ClosableFirstLoginWindow = (typeof CLOSABLE_FIRST_LOGIN_WINDOWS)[number]

const sessionStateSchema = v.fallback(
  v.object({
    member: v.fallback(v.nullable(memberSchema), null),
    language: v.fallback(v.nullable(v.string()), null),
    // A language chosen while nobody was signed in: the next sign-in keeps it, and saves it
    // to the account, instead of taking the account's.
    preLoginLanguage: v.fallback(v.nullable(v.string()), null),
    // The windows of the first logins the member closed without an answer, and the day: closed
    // until the next sign-in, at most until the next day. `on` is the day (`Date.toDateString`). Here, not in
    // the tab: a tab opened next to it is the same sign-in.
    firstLoginClosed: v.fallback(
      v.nullable(
        v.object({ on: v.string(), windows: v.array(v.picklist(CLOSABLE_FIRST_LOGIN_WINDOWS)) }),
      ),
      null,
    ),
    // The invitation onto the map had the screen since the sign-in: the first creation waits
    // for the next one.
    mapInvitationShown: v.fallback(v.boolean(), false),
  }),
  {
    member: null,
    language: null,
    preLoginLanguage: null,
    firstLoginClosed: null,
    mapInvitationShown: false,
  },
)

export type SessionState = v.InferOutput<typeof sessionStateSchema>

export enum SessionStateType {
  Full,
  Lite,
  None,
}

// What the wallet reads out of the token's middle part; `exp` and `iat` in seconds.
const tokenPayloadSchema = v.object({
  sub: uuidv4StringSchema,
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
        token: nonEmptyStringSchema,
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

export type AuthTokenState = v.InferOutput<typeof authTokenSchema>

export class AuthToken extends DeviceStore<typeof authTokenSchema> {
  /**
   * The gradidoID of the member whose token lay in localStorage when this tab last looked, or
   * undefined where none lay there. Tells a renewal for the same member from somebody new signing
   * in: another tab's token is in localStorage already when this tab hears of it.
   */
  #lastSeenMemberId?: Uuidv4String

  constructor() {
    super(AUTH_TOKEN_KEY, authTokenSchema, DeviceStoreBasicType.Object)
    // ⛔ TODO: remove an expired token from localStorage again, once the Vue wallet is deleted
    // and the admin no longer reads it. Until then it stays: both count the lite token only
    // while `auth-token` names the same member, expired or not, and take a missing one for a
    // sign-out (frontend/src/utils/liteToken.js, admin/src/utils/liteToken.ts). `validToken`
    // keeps it from being used.
    const currentState = this.state
    if (currentState && currentState.endsAt > Date.now()) {
      this.#lastSeenMemberId = currentState.tokenMemberId
    }
  }

  set(value: AuthTokenState) {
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
  /** `untilExpiry`: valid up to its end, without the time a question needs to arrive. */
  validToken({ untilExpiry = false } = {}) {
    const t = this.state
    return AuthToken.getValidMsLeft(t) > (untilExpiry ? 0 : FULL_AUTH_TOKEN_VALID_BUFFER_MS)
      ? t
      : null
  }
  get validMsLeft() {
    return AuthToken.getValidMsLeft(this.state)
  }
  get validSecondsLeft() {
    return Math.max(0, Math.ceil(this.validMsLeft / 1000))
  }
  static getValidMsLeft(token: AuthTokenState) {
    return token ? token.endsAt - Date.now() : 0
  }
}

export class Session extends DeviceStore<typeof sessionStateSchema> {
  #authTokenTimeoutTimer: Timer | undefined // calls m.redraw once the auth token has become invalid
  #authToken: AuthToken
  #liteToken = new DeviceStore(LITE_TOKEN_KEY, liteTokenSchema, DeviceStoreBasicType.Object)
  #memberId: Uuidv4String | undefined
  readonly #namesRemovedOnLogout = new Set<string>()

  constructor() {
    super(STATE_KEY, sessionStateSchema, DeviceStoreBasicType.Object)
    this.#authToken = new AuthToken()
    this.#updateTimer()
    // A member kept without their token: the admin interface signed out, or signed somebody
    // else in (it shares the token, not the member). The member goes, the token stays. The page
    // opened stays as well: a page for members asks the server whose the token is, or for the
    // sign-in (routes.ts, `authGuard`), and the address of a mail or a profile is not lost.
    const kept = this.state
    if (kept.member && !this.member) {
      this.set({ ...kept, member: null })
    }
    this.#memberId = this.state.member?.gradidoID
    this.subscribe(() => {
      // login, logout or user change in another tab
      if (this.#memberId !== this.state.member?.gradidoID) {
        location.reload()
      }
    })
    // a sign-out in the admin interface: it shares `auth-token`, not this state, and removes the
    // token when it signs out (an expired one is kept, see AuthToken)
    this.#authToken.subscribe(() => {
      if (this.#memberId && !this.#authToken.state) {
        location.reload()
      }
    })
  }

  /*
   * @return auth token if it is still valid and enough time left for a backend call, else return null
   */
  get authToken(): AuthTokenState | null {
    const token = this.#authToken.validToken()
    return this.#isTokenMember(token) ? token : null
  }
  getAuthTokenValidSeconds() {
    return this.#authToken.validSecondsLeft
  }

  get authTokenLite(): LiteToken | null {
    const liteToken = this.#liteToken.state
    return this.#isTokenMember(liteToken) ? liteToken : null
  }

  get member(): Member | null {
    return this.getMember()
  }

  /**
   * `untilExpiry`: also in the token's last seconds, where no question goes out with it any more,
   * but an answer to one asked before them still belongs to this member.
   */
  getMember({ untilExpiry = false } = {}): Member | null {
    const member = this.state.member
    const validToken = this.#authToken.validToken({ untilExpiry }) || this.#liteToken.state
    return this.#isTokenMember(validToken, member) ? member : null
  }

  /** Takes what the server now holds of the member signed in, as the answer to a change says it. */
  updateMember(changes: Partial<Member>) {
    const kept = this.state
    if (kept.member) {
      this.set({ ...kept, member: { ...kept.member, ...changes } })
    }
  }

  /**
   * Saves what the member changed of themselves, and takes it here once the server has. Says
   * whether it did; why it did not is told.
   */
  async saveMember(changes: Partial<Member>) {
    const answer = await request(updateUserInfos, changes, booleanAnswer('updateUserInfos'))
    if (answer.success) {
      this.updateMember(changes)
    } else {
      toastError(answer.error.message)
    }
    return answer.success
  }

  /**
   * The windows of the first logins closed until the next start: the next sign-in, or the next
   * day for a member who stays signed in for weeks.
   */
  get closedFirstLoginWindows(): ClosableFirstLoginWindow[] {
    const closed = this.state.firstLoginClosed
    return closed?.on === new Date().toDateString() ? closed.windows : []
  }

  /** A window of the first logins the member closed without an answer: until the next start. */
  closeFirstLoginWindow(name: ClosableFirstLoginWindow) {
    const windows = this.closedFirstLoginWindows
    this.set({
      ...this.state,
      firstLoginClosed: {
        on: new Date().toDateString(),
        windows: [...new Set([...windows, name])],
      },
    })
  }

  setMapInvitationShown() {
    this.set({ ...this.state, mapInvitationShown: true })
  }

  /**
   * The token to send a question with: the one kept, while it is valid; after it the device's
   * long-lived one, where it keeps the member signed in.
   */
  validToken(): string | null | undefined {
    const validToken = this.#authToken.validToken() || this.#liteToken.state
    return this.#isTokenMember(validToken) ? validToken?.token : null
  }

  /** Whether `token` is still the one kept, however fresh it is. */
  isKeptToken(token: string) {
    return token === this.#authToken.state?.token || token === this.#liteToken.state?.token
  }

  isModerator(): boolean {
    return this.member?.role != null
  }

  updateToken(token: string, askingMemberId?: Uuidv4String | null): boolean {
    if (askingMemberId && askingMemberId !== this.getMember({ untilExpiry: true })?.gradidoID) {
      return false
    }
    if (isLiteToken(token)) {
      this.#liteToken.set(
        v.parse(liteTokenSchema, {
          token,
          member: this.getMember({ untilExpiry: true })?.gradidoID,
        }),
      )
    } else {
      const parsedAuthToken = v.parse(authTokenSchema, { token, at: Date.now() })
      if (!parsedAuthToken) {
        toastErrorAfterReload(t('error.session-renewal-failed'))
        // not `logout`: its question to the server would come back with a token as unreadable,
        // and end the session once more
        // revoke calls location.assign: the page is loaded anew (the lines below still run until then)
        this.revoke()
      }

      this.#authToken.set(parsedAuthToken)
      this.#updateTimer()
    }
    return true
  }

  async updateLanguage(language: Language) {
    const kept = session.state
    const signedIn =
      Session.deriveSessionStateType(this.#authToken, kept.member) === SessionStateType.Full
    session.set({
      ...kept,
      language,
      preLoginLanguage: signedIn ? kept.preLoginLanguage : language,
    })
    if (signedIn) {
      const saved = await request(
        updateUserInfos,
        { locale: language },
        booleanAnswer('updateUserInfos'),
      )
      if (saved.success) {
        toastSuccess(t('settings.language.success'))
      } else {
        toastError(t('settings.language.error'))
      }
    }
  }

  /**
   * Takes the member the server named as signed in, in the language to show. A language chosen
   * before is saved to the account, unless another one was chosen while the texts came: that one
   * is saved by the choice itself, signed in by then, and an older save after it would undo it.
   */
  async login(member: BackendMember) {
    // read as the answer came, before the sign-in takes it: a choice made meanwhile counts
    const storedMember = this.state
    const { preLoginLanguage } = storedMember
    const language = preLoginLanguage ?? member.language
    this.set(
      v.parse(sessionStateSchema, {
        ...storedMember,
        member,
        language,
        preLoginLanguage: null,
        firstLoginClosed: null,
        mapInvitationShown: false,
      }),
    )
    // before the waits below: a sign-out or another sign-in in another tab meanwhile reloads this
    // one (the subscription in the constructor), and comes after this lite token, not before it
    this.#memberId = member.gradidoID
    /**
     * stores a new lite token in localStorage; an existing one is not overwritten where this route
     * gives none (for example from the admin)
     */
    if (member.liteToken) {
      this.#liteToken.set(
        v.parse(liteTokenSchema, { token: member.liteToken, member: member.gradidoID }),
      )
    }
    const shown = await setLocale(language)
    if (shown && preLoginLanguage && preLoginLanguage !== member.language) {
      // not said where it fails: the language shown is the chosen one all the same
      await request(updateUserInfos, { locale: preLoginLanguage }, booleanAnswer('updateUserInfos'))
    }
  }

  /**
   * A new password ends every long-lived sign-in of the member, this device's as well: a device
   * that kept them signed in keeps them anew with `token`, the one the change answered with. Only
   * while the one it replaces is still kept: signed out meanwhile, and in again, the answer would
   * keep a sign-in nobody asked for.
   */
  replaceLiteToken(replaced: string, token: string | null) {
    if (this.authTokenLite?.token === replaced) {
      this.#liteToken.set(
        v.parse(liteTokenSchema, token && { token, member: this.state.member?.gradidoID }),
      )
    }
  }

  #updateTimer() {
    if (this.#authTokenTimeoutTimer) {
      clearTimeout(this.#authTokenTimeoutTimer)
      this.#authTokenTimeoutTimer = undefined
    }
    const msLeft = this.#authToken.validMsLeft
    if (msLeft > FULL_AUTH_TOKEN_VALID_BUFFER_MS) {
      const the = this
      this.#authTokenTimeoutTimer = setTimeout(() => {
        the.#authTokenTimeoutTimer = undefined
        // the auth token is still valid: another tab may have renewed it
        if (the.authToken) {
          the.#updateTimer()
          return
        }
        if (!the.authTokenLite) {
          // no lite session, so logout on timeout of auth token
          the.logout()
        } else {
          // a lite session exists: only redraw, and let every component handle the change of the
          // session state type itself
          m.redraw()
        }
        session.#updateTimer()
      }, msLeft)
    }
  }

  // the member signed in here is the one the kept token is of: another one is somebody the
  // admin interface (it shares the token) does not speak for
  #isTokenMember(token: AuthTokenState | LiteToken, member: Member | null = this.state.member) {
    const tokenMemberId = token && 'member' in token ? token.member : token?.tokenMemberId
    return member !== null && member.gradidoID === tokenMemberId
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
    // A token handed over that cannot be read ends the session with `updateToken`, the
    // sign-in page is loaded.
    if (!isAdminShareOrigin && token) {
      this.updateToken(token)
    }

    await this.signInWithKeptToken()

    m.route.set(redirect, null, {
      replace: true,
    })
  }

  /**
   * Signs in the member the kept token is of, as the server names them: a token without its
   * member here -- the admin interface shares the token, not the member; `/authenticate`; a
   * member kept by a wallet before a change of `memberSchema`, which no longer reads it. With the
   * token of the hour, else with the device's long-lived one (`VERIFY_LOGIN` is in the backend's
   * LITE_RIGHTS). A token the server refuses is put away, and the other one asked with. Says
   * whether somebody is signed in after it.
   */
  async signInWithKeptToken(): Promise<boolean> {
    const hour = this.#authToken.validToken()
    const kept = hour
      ? { token: hour.token, memberOf: () => this.#authToken.state?.tokenMemberId }
      : this.#liteToken.state && {
          token: this.#liteToken.state.token,
          memberOf: () => this.#liteToken.state?.member,
        }
    if (kept) {
      // with the kept token itself: `validToken()` names none without its member here
      const answer = await restRequest(
        (headers) => restClient.api['verify-login'].post(undefined, { headers }),
        memberSchema,
        { token: kept.token },
      )
      // Only with a token of that member still kept: another tab (the admin's as well) may have
      // put another one meanwhile, which `restRequest` then did not replace. The answer's own
      // renewal is of the same member.
      if (answer.success && answer.value.gradidoID === kept.memberOf()) {
        await this.login(answer.value)
      } else if (!answer.success && answer.error instanceof TokenRefused) {
        for (const store of [this.#authToken, this.#liteToken]) {
          if (store.state?.token === kept.token) {
            store.set(null)
          }
        }
        // else it would sign out at the end of the token put away, from a page for anybody too
        this.#updateTimer()
        return this.signInWithKeptToken()
      }
    }
    return this.getSessionStateType() !== SessionStateType.None
  }

  /**
   * Ends the session, and loads the wallet anew at `leaveTo`: nothing of it stays in memory. A
   * language chosen while nobody was signed in stays for the next sign-in, also where a token
   * nobody signed in with is put away; after a sign-in there is none.
   * Send logout request to backend, for logout event
   */
  async logout() {
    const askingMemberId = this.getMember({ untilExpiry: true })?.gradidoID
    // Signs out: the server first, then the wallet is loaded anew at the sign-in, whatever it said.
    const token = this.validToken()
    if (token) {
      // the device's long-lived sign-in ends with it, at the server as well
      await restRequest(
        (headers) =>
          restClient.api.logout.post({ liteToken: this.authTokenLite?.token }, { headers }),
        logoutResultSchema,
        // `token`: a token refused is the sign-out's to end, not the client's. `background`: no
        // successor is taken for a session that ends
        { token, background: true },
      )
    }
    // somebody else signed in meanwhile, in another tab: their session stays (and this tab
    // reloads for it, AuthTokenStore)
    const currentMemberId = this.getMember({ untilExpiry: true })?.gradidoID
    if (currentMemberId === askingMemberId) {
      this.#removeMemberValues()
      // Not those of somebody the admin interface signed in before: it shares the tokens, not the
      // member. Where no member is kept, a token nobody signed in with is put away.
      const { member } = this.state
      for (const store of [this.#authToken, this.#liteToken]) {
        if (!member || this.#isTokenMember(store.state, member)) {
          store.set(null)
        }
      }
      this.#memberId = undefined
      location.assign(`${BASE_PATH}/login`)
    }
  }

  revoke(token = session.validToken(), leaveTo = `${BASE_PATH}/login`) {
    this.#removeMemberValues()
    this.set(v.parse(sessionStateSchema, { ...this.state, member: null }))
    this.#memberId = undefined
    if (token === this.#authToken.state?.token) {
      this.#authToken.set(null)
    } else if (token === this.#liteToken.state?.token) {
      this.#liteToken.set(null)
    }
    location.assign(leaveTo)
  }

  /** What a `MemberStore` of this name keeps for a member goes when they sign out. */
  removeOnLogout(name: string) {
    this.#namesRemovedOnLogout.add(name)
  }

  // by the member of the state, not `getMember()`: that one is nobody once the token has expired
  #removeMemberValues() {
    const { member } = this.state
    if (!member) {
      return
    }
    // all keys first: removing one moves the others up
    const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index))
    for (const key of keys) {
      if (!key) {
        continue
      }
      // as `MemberStore` builds it: `<name>:<gradidoID>`, key parts may follow
      const [name, gradidoID] = key.split(':') ?? []
      if (gradidoID === member.gradidoID && this.#namesRemovedOnLogout.has(name)) {
        localStorage.removeItem(key)
      }
    }
  }

  getSessionStateType(): SessionStateType {
    return Session.deriveSessionStateType(this.#authToken, this.state.member, this.#liteToken.state)
  }

  static deriveSessionStateType(
    token?: AuthToken | null,
    member?: Member | null,
    liteAuthToken?: LiteToken | null,
  ): SessionStateType {
    if (member != null) {
      if (token?.validToken() && member.gradidoID === token.state?.tokenMemberId) {
        return SessionStateType.Full
      } else if (liteAuthToken != null && member.gradidoID === liteAuthToken.member) {
        return SessionStateType.Lite
      }
    }
    return SessionStateType.None
  }
}

// export const authToken = new AuthTokenStore()
export const session = new Session()
