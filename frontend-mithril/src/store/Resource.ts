import {
  balanceResultSchema,
  gdtBalanceResultSchema,
  projectBrandingBannerResultSchema,
  type Result,
} from 'shared/browser'
import { firstCreationStatusSchema } from '@/data/FirstCreation.schema'
import { session } from '@/data/Session'
import { thankYouCardSettingsSchema, thankYouCardsSchema } from '@/data/ThankYouCard.schema'
import { request } from '@/graphql/client'
import { firstCreationStatus } from '@/graphql/firstCreation'
import { thankYouCardSettings, thankYouCards } from '@/graphql/thankYouCard'
import { rest, restRequest } from '@/rest/client'

/**
 * A fact more than one place reads (ARCHITECTURE.md, "A shared fact"): the last answer `ask`
 * gives -- a GraphQL `request` or a `restRequest` --, valid for `maxAge` milliseconds after it was
 * asked for, whatever happens in between. Asked with other variables, it is another fact: the
 * answer to the last ones is gone.
 *
 * A fact that is none of the long-lived sign-in's business (`updatableInLiteMode: false`, the
 * server refuses it: backend LITE_RIGHTS) is not asked for while only that holds; once the hour's
 * token is back it is asked anew, what was kept is from before.
 */
export class Resource<T> {
  /** Why the last question failed, until one succeeds. */
  error?: Error
  #value?: T
  #pendingRequest?: Promise<void>
  // the variables of the last question, and as JSON
  #variables: Record<string, unknown> = {}
  #asked = '{}'
  // when the last question was asked; 0 where none was, or it failed
  #askedAt = 0
  // a question came while only the long-lived sign-in held: asked once the hour's token is back
  #withheld = false
  private readonly maxAge: number
  private readonly updatableInLiteMode: boolean

  constructor(
    private readonly ask: (variables: Record<string, unknown>) => Promise<Result<T>>,
    { maxAge = 10 * 60_000, updatableInLiteMode = true } = {},
  ) {
    this.maxAge = maxAge
    this.updatableInLiteMode = updatableInLiteMode
    if (!updatableInLiteMode) {
      // the hour's token back on the page open (a sign-in, another tab): what was withheld now
      session.onTokenChange(() => {
        if (this.#withheld && session.isTokenValid()) {
          this.ensureLoaded(0, this.#variables)
        }
      })
    }
  }

  get value() {
    return this.#value
  }

  /** Whether a question is on its way. */
  get loading() {
    return this.#pendingRequest !== undefined
  }

  /** Whether the last question failed, and none is on its way. */
  get failed() {
    return this.error !== undefined && !this.loading
  }

  /** Asks the last question again, with its variables. */
  retry() {
    return this.ensureLoaded(0, this.#variables)
  }

  /**
   * Asks unless the last question is younger than `maxAge` milliseconds: `ensureLoaded()` where an
   * answer of some minutes ago will do, `ensureLoaded(0)` where it must be the current one. Under
   * 100 ms, the time an answer takes, a question counts as current. `value` stays until the answer
   * replaces it. With other `variables` than the last question it asks at once, and `value` is
   * none until the answer: it was the answer to another question.
   */
  // TODO: flip parameters
  ensureLoaded(maxAge = this.maxAge, variables: Record<string, unknown> = {}) {
    const asked = JSON.stringify(variables)
    if (asked !== this.#asked) {
      this.#variables = variables
      this.#asked = asked
      this.#value = undefined
      this.error = undefined
      this.#askedAt = 0
    }
    if (!this.updatableInLiteMode && !session.isTokenValid()) {
      this.#withheld = true
      return this.#pendingRequest ?? Promise.resolve()
    }
    if (this.#withheld) {
      this.#withheld = false
      this.#askedAt = 0
    }
    if (this.#askedAt && Date.now() - this.#askedAt < Math.max(maxAge, 100)) {
      return this.#pendingRequest ?? Promise.resolve()
    }
    this.#askedAt = Date.now()
    const pendingRequest: Promise<void> = this.ask(variables).then(
      (answer) => {
        // a later question was asked: the newest wins
        if (this.#pendingRequest !== pendingRequest) {
          return
        }
        this.#pendingRequest = undefined
        if (answer.success) {
          this.#value = answer.value
          this.error = undefined
        } else {
          this.error = answer.error
          // a failed question is no answer: the next reader asks again
          this.#askedAt = 0
        }
      },
      (thrown) => {
        // `ask` threw: no answer either, and the reader is to see it
        if (this.#pendingRequest === pendingRequest) {
          this.#pendingRequest = undefined
          this.#askedAt = 0
        }
        throw thrown
      },
    )
    this.#pendingRequest = pendingRequest
    return pendingRequest
  }
}

/** The member's balance in GDD (todo.md, step 4). */
export const balance = new Resource(() =>
  restRequest(() => rest.api.balance.get(), balanceResultSchema),
)

/** The member's GDT sum: only over the pages that show the GDT account. */
export const gdtBalance = new Resource(
  () => restRequest(() => rest.api['gdt-balance'].get(), gdtBalanceResultSchema),
  { updatableInLiteMode: false },
)

/** The thank-you card's limits and the cards: read by the settings menu and the card's page. */
export const cardSettings = new Resource((variables) =>
  request(thankYouCardSettings, variables, thankYouCardSettingsSchema),
)
export const cards = new Resource((variables) =>
  request(thankYouCards, variables, thankYouCardsSchema),
)

/** Where the member stands with the first creation: read by its window and the settings menu. */
// TODO: move into member
export const firstCreation = new Resource((variables) =>
  request(firstCreationStatus, variables, firstCreationStatusSchema),
)

/**
 * The banner of the project a sign-in or a registration is for: the frame around the page asks
 * for it, and the page sends the project's name along once the server knew it. A name the
 * server does not know is no project.
 *
 * The server answers 404 for a project without a banner and for a name it does not know, as
 * GraphQL answered null for both: no banner, the project's name goes along all the same.
 */
export const projectBranding = new Resource(({ project }) =>
  restRequest(async () => {
    const answer = await rest.api['project-branding-banner']({ alias: String(project) }).get()
    return answer.status === 404 ? { data: { logoUrl: null }, error: null, status: 200 } : answer
  }, projectBrandingBannerResultSchema),
)
