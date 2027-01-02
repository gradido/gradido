// AI-GENERATED — not an architecture reference
import { readFileSync } from 'node:fs'
import { test as base, expect, type Page } from '@playwright/test'
import {
  buildSchema,
  execute,
  type GraphQLFieldResolver,
  Kind,
  type OperationDefinitionNode,
  parse,
  validate,
  valueFromASTUntyped,
} from 'graphql'

type Variables = Record<string, unknown>

/** A root field the server answers with an error instead of data, with its code where given. */
export class Failure {
  constructor(
    public readonly message: string,
    public readonly code?: string,
  ) {}
}

// A document the server's schema no longer takes is refused whole, before anything runs: HTTP 400,
// no data (verified against the running server, useAppOutdated.ts).
const VALIDATION_FAILED = 'GRAPHQL_VALIDATION_FAILED'

/**
 * The answer to one root field: the value itself, or built from the variables sent -- also a
 * promise of it, for a test that holds the answer back.
 */
export type Answer = unknown | ((variables: Variables) => unknown)

/**
 * The variables as the server reads them: those the operation declares, a missing one with its
 * default. Apollo sends the defaults along and undeclared variables too, a plain client does not;
 * to the server both are the same request, and so they are to the comparison.
 */
const asTheServerReads = (operation: OperationDefinitionNode | undefined, sent: Variables) =>
  Object.fromEntries(
    (operation?.variableDefinitions ?? []).flatMap(({ variable, defaultValue }) => {
      const name = variable.name.value
      if (name in sent && sent[name] !== undefined) {
        return [[name, sent[name]]]
      }
      return defaultValue ? [[name, valueFromASTUntyped(defaultValue)]] : []
    }),
  )

// The server's schema as the backend writes it: every request the app sends and every answer a
// test makes up is held against it, so that a mock cannot promise what the server does not have.
const SCHEMA = buildSchema(
  readFileSync(new URL('../../../backend/schema.graphql', import.meta.url), 'utf8'),
)

// A field the app asks for and the answer leaves out is a mistake of the test, not a null.
const fieldOfTheAnswer: GraphQLFieldResolver<Record<string, unknown>, unknown> = (
  source,
  _args,
  _context,
  { path, parentType, fieldName },
) => {
  if (!(path.key in source)) {
    throw new Error(`the answer has no ${parentType.name}.${fieldName}`)
  }
  return source[path.key]
}

/**
 * What the server's schema says against a request and the answers made up for it: its own
 * validation of the document and the variables, and the answers run through the schema as the
 * server would send them -- a missing field, a null where none may be, an unknown enum value.
 * Root fields without data (failures, unanswered ones) are not its business.
 */
const schemaObjections = async (
  document: ReturnType<typeof parse>,
  variables: Variables,
  data: Record<string, unknown>,
) => {
  const invalid = validate(SCHEMA, document)
  if (invalid.length > 0) {
    return invalid.map(({ message }) => `request: ${message}`)
  }
  const { errors = [] } = await execute({
    schema: SCHEMA,
    document,
    rootValue: data,
    variableValues: variables,
    fieldResolver: fieldOfTheAnswer,
  })
  return errors
    .filter(({ path }) => !path || String(path[0]) in data)
    .map(({ path, message }) => `${path ? path.join('.') : 'variables'}: ${message}`)
}

/** A GraphQL field a REST route is answered from: recorded under `field`, answered by `answeredBy`. */
type RestField = { field: string; answeredBy?: string; variables?: Variables }

// the page and the filter of a list of contributions, as the GraphQL field takes them
function contributionsVariables(query: URLSearchParams): Variables {
  return {
    pagination: {
      currentPage: Number(query.get('currentPage')),
      pageSize: Number(query.get('pageSize')),
      order: 'DESC',
    },
    filter: {
      query: query.get('query'),
      creationGroup: query.get('creationGroup'),
      creationGroupId: query.has('creationGroupId') ? Number(query.get('creationGroupId')) : null,
    },
  }
}

type ContributionList = { contributionCount: number; contributionList: unknown[] }
type TransactionList = {
  balance: { balance: string; count: number; linkCount: number; openLinkCount: number }
  transactions: { id: number; typeId: string; amount: string; balance: string; decay: object }[]
}

const TYPE_IDS: Record<string, number> = { CREATION: 1, SEND: 2, RECEIVE: 3 }

// as JSON leaves out what is undefined: a REST answer has no null where GraphQL has one
function withoutNull(value: unknown) {
  return JSON.parse(JSON.stringify(value, (_key, field) => (field === null ? undefined : field)))
}

/**
 * The backend's REST routes the Mithril wallet asks (shared/src/api), each answered from the
 * answers of the GraphQL fields the old wallet asks for the same: one answer serves both wallets.
 * Each field is recorded on its own, with the variables it would have had. `body` builds the
 * route's answer from the fields' answers, by field; `null` is a 404.
 */
const REST_ROUTES: {
  path: RegExp
  fields: (match: RegExpMatchArray, query: URLSearchParams, body: Variables) => RestField[]
  body: (values: Record<string, unknown>) => unknown
  // the status a Failure answers with, its message the text: 500 where the route refuses nothing
  refusal?: number
}[] = [
  {
    path: /\/api\/login$/,
    fields: (_match, _query, body) => [{ field: 'login', variables: body }],
    body: ({ login }) => login,
    refusal: 400,
  },
  {
    path: /\/api\/verify-login$/,
    fields: () => [{ field: 'verifyLogin' }],
    // the address is a field of its own there
    body: ({ verifyLogin }) => {
      const member = verifyLogin as { emailContact: { email: string } | null }
      return { ...member, email: member.emailContact?.email }
    },
    refusal: 401,
  },
  {
    path: /\/api\/logout$/,
    fields: (_match, _query, body) => [{ field: 'logout', variables: body }],
    body: () => ({ signedOut: true }),
    refusal: 401,
  },
  {
    path: /\/api\/opt-in\/([^/]+)$/,
    fields: (match) => [
      { field: 'queryOptIn', variables: { optIn: decodeURIComponent(match[1]) } },
    ],
    body: () => ({ valid: true }),
    refusal: 404,
  },
  {
    path: /\/api\/balance$/,
    fields: () => [{ field: 'balance' }],
    body: ({ balance }) => ({ balance: (balance as { balance: string }).balance }),
  },
  {
    path: /\/api\/gdt-balance$/,
    fields: () => [{ field: 'gdtBalance', answeredBy: 'balance' }],
    body: ({ gdtBalance }) => ({
      balanceGDT: (gdtBalance as { balanceGDT: number | null }).balanceGDT,
    }),
  },
  {
    path: /\/api\/project-branding-banner\/([^/]+)$/,
    fields: (match) => [
      { field: 'projectBrandingBanner', variables: { project: decodeURIComponent(match[1]) } },
    ],
    body: ({ projectBrandingBanner }) =>
      projectBrandingBanner === null ? null : { logoUrl: projectBrandingBanner },
  },
  {
    path: /\/api\/contributions\/own$/,
    fields: (_match, query) => [
      ...(query.get('withGroups') === 'true' ? [{ field: 'myContributionCreationGroups' }] : []),
      { field: 'listContributions', variables: contributionsVariables(query) },
    ],
    body: ({ listContributions, myContributionCreationGroups }) => {
      const list = listContributions as ContributionList
      return {
        count: list.contributionCount,
        contributions: list.contributionList,
        groups: myContributionCreationGroups,
      }
    },
  },
  {
    path: /\/api\/contributions\/community$/,
    fields: (_match, query) => [
      ...(query.get('withGroups') === 'true' ? [{ field: 'communityCreationGroups' }] : []),
      { field: 'listAllContributions', variables: contributionsVariables(query) },
    ],
    body: ({ listAllContributions, communityCreationGroups }) => {
      const list = listAllContributions as ContributionList & { windowMonths: number }
      return {
        count: list.contributionCount,
        windowMonths: list.windowMonths,
        contributions: list.contributionList,
        groups: communityCreationGroups,
      }
    },
  },
  {
    path: /\/api\/contributions\/in-progress-count$/,
    fields: () => [{ field: 'countContributionsInProgress' }],
    body: ({ countContributionsInProgress }) => ({ count: countContributionsInProgress }),
  },
  {
    path: /\/api\/open-creations$/,
    fields: () => [{ field: 'openCreations' }],
    body: ({ openCreations }) => openCreations,
  },
  {
    path: /\/api\/contribution-form$/,
    fields: () => [
      { field: 'openCreations' },
      { field: 'creationGroups' },
      { field: 'suggestedCreationGroup' },
    ],
    body: (values) => values,
  },
  {
    path: /\/api\/creation-group-choice$/,
    fields: () => [{ field: 'creationGroups' }, { field: 'suggestedCreationGroup' }],
    body: (values) => values,
  },
  {
    path: /\/api\/reachable-communities$/,
    fields: () => [{ field: 'reachableCommunities' }],
    body: ({ reachableCommunities }) => reachableCommunities,
  },
  {
    path: /\/api\/community-statistics$/,
    fields: () => [{ field: 'communityStatistics' }],
    body: ({ communityStatistics }) => communityStatistics,
  },
  {
    path: /\/api\/community-facts$/,
    fields: () => [
      { field: 'creationGroups' },
      {
        field: 'searchAdminUsers',
        variables: { pageSize: 100, currentPage: 1, order: 'ASC' },
      },
    ],
    body: ({ creationGroups, searchAdminUsers }) => ({
      creationGroups,
      staff: (searchAdminUsers as { userList: unknown[] }).userList,
    }),
  },
  {
    path: /\/api\/account-settings$/,
    // the address is in no answer of its own: `verifyLogin` as the old wallet asks it
    fields: () => [
      { field: 'verifyLogin' },
      { field: 'pendingEmailChange' },
      { field: 'aliasStatus' },
    ],
    body: ({ verifyLogin, pendingEmailChange, aliasStatus }) => ({
      email: (verifyLogin as { emailContact: { email: string } }).emailContact.email,
      pendingEmailChange,
      aliasStatus,
    }),
  },
  {
    path: /\/api\/transactions$/,
    // the variables the old wallet's query has: `counterparty` the member it is narrowed to
    fields: (_match, query) => [
      {
        field: 'transactionList',
        variables: {
          currentPage: Number(query.get('currentPage')),
          pageSize: Number(query.get('pageSize')),
          counterparty: query.has('counterpartyGradidoId')
            ? {
                gradidoID: query.get('counterpartyGradidoId'),
                communityUuid: query.get('counterpartyCommunityUuid'),
              }
            : null,
        },
      },
    ],
    // the virtual rows of the GraphQL list are fields of their own; the wire leaves out what is null
    body: ({ transactionList }) => {
      const { balance, transactions } = transactionList as TransactionList
      const decay = transactions.find(({ typeId }) => typeId === 'DECAY')
      const links = transactions.find(({ typeId }) => typeId === 'LINK_SUMMARY')
      return withoutNull({
        balance: balance.balance,
        count: balance.count,
        linkCount: balance.linkCount,
        openLinkCount: balance.openLinkCount,
        decayToNow: decay && { ...decay.decay, duration: undefined, balance: decay.balance },
        openLinksAmount: links?.amount,
        // the route names a kind by its number (TransactionTypeId)
        transactions: transactions
          .filter(({ id }) => id > 0)
          .map((row) => ({ ...row, typeId: TYPE_IDS[row.typeId] })),
      })
    },
  },
  {
    path: /\/api\/support-tickets$/,
    fields: (_match, query) => [
      {
        field: 'listSupportTickets',
        variables: {
          currentPage: Number(query.get('currentPage')),
          pageSize: Number(query.get('pageSize')),
        },
      },
    ],
    body: ({ listSupportTickets }) => listSupportTickets,
  },
  {
    path: /\/api\/support-tickets\/(\d+)\/messages$/,
    fields: (match) => [
      { field: 'listSupportTicketMessages', variables: { supportTicketId: Number(match[1]) } },
    ],
    body: ({ listSupportTicketMessages }) => listSupportTicketMessages,
  },
  {
    // the old wallet changes it with `updateUserInfos` and starts the sign-in with its own question
    path: /\/api\/password$/,
    fields: (_match, _query, { password, passwordNew, keepSignedIn }) => [
      { field: 'updateUserInfos', variables: { password, passwordNew } },
      ...(keepSignedIn ? [{ field: 'startLiteSession' }] : []),
    ],
    body: ({ startLiteSession }) => ({ liteToken: startLiteSession ?? null }),
    refusal: 400,
  },
  {
    // the old wallet sets a PIN with the limits, and the limits alone with a question of their own
    path: /\/api\/thank-you-card\/settings$/,
    fields: (_match, _query, body) => [
      { field: body.pin ? 'setThankYouCardSettings' : 'setThankYouCardLimits', variables: body },
    ],
    body: ({ setThankYouCardSettings, setThankYouCardLimits }) => {
      const { maxPerPayment, maxPerDay } = (setThankYouCardSettings ?? setThankYouCardLimits) as {
        maxPerPayment: string
        maxPerDay: string
      }
      return { maxPerPayment, maxPerDay }
    },
    refusal: 400,
  },
]

/** What the app asked for: one entry per root field, in the order sent. */
export type SentRequest = { field: string; variables: Variables }

/**
 * Answers every GraphQL request of the app from `answers`, keyed by root field (or its alias). A field without
 * an answer gets a GraphQL error and lands in `unanswered`; the `graphql` fixture fails the test
 * on it, so a request nobody expected cannot pass unnoticed.
 */
const mockGraphql = async (page: Page) => {
  const answers: Record<string, Answer> = {}
  const sent: SentRequest[] = []
  const unanswered: string[] = []
  // root fields a spec let go: answered with an error, but not reported
  const letGo = new Set<string>()
  const objections: string[] = []
  // what the server sends with every answer to a member signed in: the token, renewed
  let token: string | undefined

  await page.route('**/graphql', async (route) => {
    const { query, variables: sentVariables = {} } = route.request().postDataJSON()
    const document = parse(query)
    const operation = document.definitions.find(
      (definition): definition is OperationDefinitionNode =>
        definition.kind === Kind.OPERATION_DEFINITION,
    )
    // a root field asked for twice under aliases is answered and recorded by its alias
    const fields = (operation?.selectionSet.selections ?? []).flatMap((selection) =>
      selection.kind === Kind.FIELD ? [(selection.alias ?? selection.name).value] : [],
    )
    const variables = asTheServerReads(operation, sentVariables)
    const data: Record<string, unknown> = {}
    const errors: { message: string; path: string[]; extensions?: { code: string } }[] = []
    for (const field of fields) {
      sent.push({ field, variables })
      if (!(field in answers)) {
        if (!letGo.has(field)) {
          unanswered.push(field)
        }
        errors.push({ message: `not mocked: ${field}`, path: [field] })
        continue
      }
      const answer = answers[field]
      const value = typeof answer === 'function' ? await answer(variables) : answer
      if (value instanceof Failure) {
        errors.push({
          message: value.message,
          path: [field],
          ...(value.code ? { extensions: { code: value.code } } : {}),
        })
      } else {
        data[field] = value
      }
    }
    objections.push(...(await schemaObjections(document, sentVariables, data)))
    if (errors.some(({ extensions }) => extensions?.code === VALIDATION_FAILED)) {
      await route.fulfill({ status: 400, json: { errors } })
    } else {
      // as the server: a token only for a sign-in or a question asked with one
      const renews = Boolean(route.request().headers().authorization) || fields.includes('login')
      await route.fulfill({
        json: errors.length > 0 ? { data, errors } : { data },
        headers: token && renews ? { token, 'access-control-expose-headers': 'token' } : undefined,
      })
    }
  })

  await page.route(
    (url) => REST_ROUTES.some(({ path }) => path.test(url.pathname)),
    async (route) => {
      const { pathname, searchParams } = new URL(route.request().url())
      const rest = REST_ROUTES.find(({ path }) => path.test(pathname))
      const match = rest && pathname.match(rest.path)
      if (!rest || !match) {
        return route.fallback()
      }
      const fields = rest.fields(match, searchParams, route.request().postDataJSON() ?? {})
      for (const { field, variables = {} } of fields) {
        sent.push({ field, variables })
      }
      const values: Record<string, unknown> = {}
      for (const { field, answeredBy = field, variables = {} } of fields) {
        if (!(answeredBy in answers)) {
          if (!letGo.has(field)) {
            unanswered.push(field)
          }
          return route.fulfill({ status: 500, body: `not mocked: ${answeredBy}` })
        }
        const answer = answers[answeredBy]
        const value = typeof answer === 'function' ? await answer(variables) : answer
        if (value instanceof Failure) {
          return route.fulfill({ status: rest.refusal ?? 500, body: value.message })
        }
        values[field] = value
      }
      // as the server: a token only for a sign-in or a POST asked with one
      const renews =
        route.request().method() === 'POST' &&
        (Boolean(route.request().headers().authorization) || 'login' in values)
      const body = rest.body(values)
      return body === null
        ? route.fulfill({ status: 404, body: 'Not Found' })
        : route.fulfill({
            json: body,
            headers:
              token && renews ? { token, 'access-control-expose-headers': 'token' } : undefined,
          })
    },
  )

  return {
    /** Sets the answers for the root fields named, on top of those set before. */
    answer: (more: Record<string, Answer>) => Object.assign(answers, more),
    /**
     * From here on every answer to a sign-in or to a question asked with a token carries `renewed`
     * in its `token` header, as the server's do.
     */
    renewToken: (renewed: string) => {
      token = renewed
    },
    /** From here on these root fields are not reported where they have no answer. */
    letGo: (fields: string[]) => {
      for (const field of fields) {
        letGo.add(field)
      }
    },
    /** The requests sent so far. */
    sent: () => [...sent],
    /** The requests sent so far for `field`. */
    sentFor: (field: string) => sent.filter((request) => request.field === field),
    unanswered,
    objections,
  }
}

declare global {
  interface Window {
    /** the app's requests it has not dealt with yet, its own fetch and m.request alike */
    openRequests: number
  }
}

/** Runs in the page before the app, and keeps `openRequests`. */
const countOpenRequests = () => {
  window.openRequests = 0
  // In a task of its own: after everything the app does with the answer at once. Not setTimeout,
  // which page.clock stops.
  const dealtWith = () => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => {
      window.openRequests--
      port1.close()
    }
    port2.postMessage(null)
  }
  const counted = <T>(answer: Promise<T>) => {
    window.openRequests++
    answer.then(dealtWith, dealtWith)
    return answer
  }
  window.fetch = new Proxy(window.fetch, {
    apply: (fetch, _self, request) => counted(Reflect.apply(fetch, window, request)),
  })
  for (const read of ['json', 'text'] as const) {
    const body = Response.prototype[read]
    Response.prototype[read] = function () {
      return counted(body.call(this))
    }
  }
  const { send } = XMLHttpRequest.prototype
  XMLHttpRequest.prototype.send = function (body) {
    window.openRequests++
    this.addEventListener('loadend', dealtWith)
    send.call(this, body)
  }
}

/**
 * Waits until the app has dealt with the answer to every request it sent, and has drawn. For what
 * must not happen because of an answer, or directly because of a click. It knows nothing of
 * timers: for what comes after a pause, move page.clock past the pause first. Nor of an import, as
 * of a language's texts: wait for what shows that it is done first. Not while an answer is held
 * back or page.clock is paused: it would wait for them.
 */
export const settled = (page: Page) =>
  page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame)
    do {
      while (window.openRequests > 0) {
        await frame()
      }
      // the app draws in the next one, and may ask for more
      await frame()
    } while (window.openRequests > 0)
  })

/**
 * Stops the clock page.clock.install() set going: from here on only runFor moves it, however long
 * the machine takes between two steps. For what is told apart by the seconds it comes after.
 */
export const holdClock = (page: Page) =>
  // pauseAt takes no time already past: asked again where the machine was slower than the half second
  expect(async () => page.clock.pauseAt(await page.evaluate(() => Date.now() + 500))).toPass()

export const test = base.extend<{ graphql: Awaited<ReturnType<typeof mockGraphql>> }>({
  page: async ({ page }, use) => {
    await page.addInitScript(countOpenRequests)
    await use(page)
  },
  graphql: async ({ page }, use) => {
    const graphql = await mockGraphql(page)
    await use(graphql)
    expect(graphql.unanswered, 'requests without a mocked answer').toEqual([])
    expect(graphql.objections, "what the server's schema does not take").toEqual([])
  },
})

export { expect }
