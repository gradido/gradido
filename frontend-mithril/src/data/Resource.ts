import { balanceResultSchema, projectBrandingBannerResultSchema, type Result } from 'shared/browser'
import type { Waitable } from '@/components/ui/Placeholder'
import { RESOURCE_RELOAD_MIN_AGE_MS } from '@/data/const'
import { SessionStateType, session } from '@/data/Session'
import { request } from '@/graphql/client'
import { firstCreationStatus } from '@/graphql/firstCreation'
import { thankYouCard as thankYouCardDocument } from '@/graphql/thankYouCard'
import { restClient, restRequest } from '@/rest/client'
import { accountSettingsSchema } from '@/schema/Account'
import { firstCreationStatusSchema } from '@/schema/FirstCreation'
import { reachableCommunitiesSchema } from '@/schema/Send'
import { thankYouCardSchema } from '@/schema/ThankYouCard'

/**
 * A fact more than one place reads (ARCHITECTURE.md, "A shared fact"): the last answer `ask`
 * gives -- a GraphQL `request` or a `restRequest` --, valid for `maxAge` milliseconds after it was
 * asked for, whatever happens in between. Asked with other variables, it is another fact: the
 * answer to the last ones is gone.
 *
 * A fact that is none of the long-lived sign-in's business (`updatableInLiteMode: false`, the
 * server refuses it: backend LITE_RIGHTS) is not asked for while only that holds; once the hour's
 * token is back it is asked anew, what was kept is from before.
 *
 * `TVariables`: what a question is asked with, handed to `ask` as it is (a page, a filter); none
 * where the fact is one only.
 */
export class Resource<T, TVariables = void> implements Waitable<T> {
  /** Why the last question failed, until one succeeds. */
  error?: Error
  #errorRequestsInARow: number = 0
  #value?: T
  #pendingRequest?: Promise<T | undefined>
  // the last question, its variables also as text: other variables, another question
  #asked?: { variables: TVariables; json?: string }
  // when the last question was answered, also with an error: a struggling server is not to be
  // asked again too soon
  #answeredAt: number | null = null

  readonly #maxAge: number
  readonly #updatableInLiteMode: boolean

  constructor(
    private readonly ask: (variables: TVariables) => Promise<Result<T>>,
    { maxAge = 10 * 60_000, updatableInLiteMode = true } = {},
  ) {
    this.#maxAge = Math.max(maxAge, RESOURCE_RELOAD_MIN_AGE_MS)
    this.#updatableInLiteMode = updatableInLiteMode
  }

  get value() {
    return this.#value
  }

  /** Whether a question is on its way. */
  isLoading() {
    return this.#pendingRequest !== undefined
  }

  /** Whether the last question failed. */
  hasErrors() {
    return this.error !== undefined
  }

  /** Whether a question was answered, also with an error; a question asked again keeps it. */
  wasAnswered() {
    return this.#answeredAt !== null
  }

  getMinAgeMs() {
    // the wait after errors in a row: 2^(6+1) = 128 ms, 2^(6+2) = 256 ms and so on, at most maxAge
    return !this.hasErrors()
      ? RESOURCE_RELOAD_MIN_AGE_MS
      : Math.min(this.#maxAge, Math.pow(2, 6 + this.#errorRequestsInARow))
  }

  /** Asks the last question again, with its variables. */
  retry() {
    return this.#asked && this.ensureLoaded(this.#asked.variables, 0)
  }

  /**
   * Asks the last question now, also where it is still on its way: after a write, that one left
   * before it. Answers whether this question brought the value: not where it failed, nor where a
   * later one overtook it.
   */
  async askAnew() {
    if (!this.#asked) {
      return false
    }
    this.#pendingRequest = undefined
    this.#answeredAt = null
    const read = await this.ensureLoaded(this.#asked.variables, 0)
    return read !== undefined && !this.hasErrors()
  }

  /**
   * Asks unless the last answer is not older than `maxAge` milliseconds: `ensureLoaded()` where an
   * answer of some minutes ago will do, `ensureLoaded(variables, 0)` where it must be the current one. Up to
   * 100 ms, the time an answer takes, an answer counts as current. `value` stays until the answer
   * replaces it. With other `variables` than the last question it asks at once, and `value` is
   * none until the answer: it was the answer to another question.
   */
  ensureLoaded(variables: TVariables, maxAgeMs = this.#maxAge) {
    const json = JSON.stringify(variables)
    // TODO: Check if it is better to use a map and variablesJson as key instead of overwriting dataset with other input variables,
    // for example for pagination
    if (this.#asked && json !== this.#asked.json) {
      this.error = undefined
      this.#value = undefined
      this.#pendingRequest = undefined
      this.#answeredAt = null
    }
    this.#asked = { variables, json }

    if (
      this.#pendingRequest ||
      (!this.#updatableInLiteMode && session.getSessionStateType() !== SessionStateType.Full) ||
      (this.#answeredAt && Date.now() - this.#answeredAt <= Math.max(maxAgeMs, this.getMinAgeMs()))
    ) {
      return this.#pendingRequest ?? Promise.resolve()
    }
    this.error = undefined
    const pendingRequest: Promise<T | undefined> = this.ask(variables).then(
      (answer) => {
        // a later question was asked: the newest wins
        if (this.#pendingRequest !== pendingRequest) {
          return
        }
        this.#pendingRequest = undefined
        if (answer.success) {
          this.#value = answer.value
          this.error = undefined
          this.#errorRequestsInARow = 0
        } else {
          this.error = answer.error
          this.#errorRequestsInARow++
        }
        this.#answeredAt = Date.now()
        return this.#value
      },
      (thrown) => {
        // `ask` threw: no answer either, and the reader is to see it
        if (this.#pendingRequest === pendingRequest) {
          this.#pendingRequest = undefined
          this.#errorRequestsInARow++
          this.#answeredAt = Date.now()
        }
        throw thrown
      },
    )
    this.#pendingRequest = pendingRequest
    return pendingRequest
  }
}

// Global resources: every resource that is read by more than one component

/** The member's balance in GDD (todo.md, step 4). */
export const balance = new Resource(() =>
  restRequest((headers) => restClient.api.balance.get({ headers }), balanceResultSchema),
)

/**
 * The thank-you card's limits and the cards: read by the settings menu and the card's page. Asked
 * under the long-lived sign-in as well, where `request` asks for the password first: the card's
 * page is behind no settings guard.
 */
export const thankYouCard = new Resource(() =>
  request(thankYouCardDocument, {}, thankYouCardSchema),
)

/** What the account's page shows that is not the member's own: the address, the names left. */
export const accountSettings = new Resource(
  () =>
    restRequest(
      (headers) => restClient.api['account-settings'].get({ headers }),
      accountSettingsSchema,
    ),
  { updatableInLiteMode: false },
)

/** The communities Gradido can be sent to: the send form's and the redeem page's choice. */
export const communities = new Resource(
  () =>
    restRequest(
      (headers) => restClient.api['reachable-communities'].get({ headers }),
      reachableCommunitiesSchema,
    ),
  // a community that went away makes a transfer fail
  { maxAge: 60_000 },
)

/** Where the member stands with the first creation: read by its window and the settings menu. */
export const firstCreation = new Resource(() =>
  request(firstCreationStatus, {}, firstCreationStatusSchema),
)

/**
 * The banner of the project a sign-in or a registration is for: the frame around the page asks
 * for it, and the page sends the project's name along once the server knew it. A name the
 * server does not know is no project.
 *
 * The server answers 404 for a project without a banner and for a name it does not know, as
 * GraphQL answered null for both: no banner, the project's name goes along all the same.
 */
export const projectBranding = new Resource(({ project }: { project: string }) =>
  restRequest(async (headers) => {
    const answer = await restClient.api['project-branding-banner']({ alias: project }).get({
      headers,
    })
    return answer.status === 404 ? { data: { logoUrl: null }, error: null, status: 200 } : answer
  }, projectBrandingBannerResultSchema),
)
