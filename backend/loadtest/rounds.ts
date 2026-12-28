// AI-GENERATED — not an architecture reference
// What the load tests share: their options and accounts, one GraphQL request, and rounds of
// concurrent requests with their report.
import { AppDatabase, dbSelectSignInEmails } from 'database'
import { GradidoUnit } from 'shared'
import { CONFIG } from '@/config'

export function option(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`)
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback
}

/**
 * The GraphQL address of the backend, once it answers: turbo starts it at the same moment as the
 * load test (`with` in turbo.json).
 */
export async function backendUrl(): Promise<string> {
  const url = `http://localhost:${CONFIG.BACKEND_PORT}/graphql`
  const end = Date.now() + 60_000
  while (Date.now() < end) {
    try {
      await fetch(url)
      return url
    } catch {
      await Bun.sleep(500)
    }
  }
  throw new Error(`no backend at ${url} after 60 seconds`)
}

/** The members of the seeded database who can sign in, see dbSelectSignInEmails. */
export async function signInEmails(balanceOver?: GradidoUnit): Promise<string[]> {
  const database = AppDatabase.getInstance()
  try {
    await database.init()
    const emails = await dbSelectSignInEmails(balanceOver)
    if (emails.length < 2) {
      throw new Error('too few members can sign in, seed the database with: turbo seed:s')
    }
    return emails
  } finally {
    await database.destroy()
  }
}

export interface GraphqlAnswer {
  data?: Record<string, unknown>
  /** the first error's message, or the HTTP status */
  failure: string | null
  /** a token the backend handed out with the answer (login, renewal) */
  token: string | null
}

export async function graphql(
  url: string,
  query: string,
  variables: Record<string, unknown>,
  token?: string,
): Promise<GraphqlAnswer> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
  })
  const body = (await response.json()) as {
    data?: Record<string, unknown>
    errors?: { message: string }[]
  }
  return {
    data: body.data,
    failure: body.errors?.length
      ? body.errors[0].message
      : response.ok
        ? null
        : `HTTP ${response.status}`,
    token: response.headers.get('token'),
  }
}

export interface Round {
  concurrency: number
  seconds: number
  ok: number
  /** failures the backend gives under load on purpose ("Server is full") */
  refused: number
  failed: number
  latencies: number[]
  firstFailure?: string
}

/**
 * `concurrency` workers repeat `request` for `seconds`. A request returns its failure, or null.
 * The worker's number lets a test give each worker its own accounts.
 */
export async function round(
  concurrency: number,
  seconds: number,
  request: (worker: number) => Promise<string | null>,
  refusal: string,
): Promise<Round> {
  const result: Round = { concurrency, seconds, ok: 0, refused: 0, failed: 0, latencies: [] }
  const roundStarted = performance.now()
  const end = Date.now() + seconds * 1000
  async function worker(number: number) {
    while (Date.now() < end) {
      const started = performance.now()
      let failure: string | null
      try {
        failure = await request(number)
      } catch (error) {
        failure = String(error)
      }
      result.latencies.push(performance.now() - started)
      if (failure === null) {
        result.ok++
      } else if (failure.includes(refusal)) {
        result.refused++
      } else {
        result.failed++
        result.firstFailure ??= failure
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, (_, number) => worker(number)))
  // the requests still running at the end count, and so does the time they took
  result.seconds = (performance.now() - roundStarted) / 1000
  return result
}

export function concurrencyLevels(): number[] {
  return option('concurrency', '1,4,8,16,32').split(',').map(Number)
}

function percentile(sorted: number[], share: number): number {
  return sorted.length === 0
    ? 0
    : sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]
}

export function report(rounds: Round[], perSecond: string): void {
  // biome-ignore lint/suspicious/noConsole: the report is the output of this script
  console.table(
    rounds.map((r) => {
      const sorted = [...r.latencies].sort((a, b) => a - b)
      return {
        concurrency: r.concurrency,
        [perSecond]: (r.ok / r.seconds).toFixed(1),
        refused: r.refused,
        failed: r.failed,
        'p50 ms': Math.round(percentile(sorted, 0.5)),
        'p95 ms': Math.round(percentile(sorted, 0.95)),
        'p99 ms': Math.round(percentile(sorted, 0.99)),
      }
    }),
  )
  for (const r of rounds) {
    if (r.firstFailure) {
      // biome-ignore lint/suspicious/noConsole: the report is the output of this script
      console.log(`concurrency ${r.concurrency}, first failure: ${r.firstFailure}`)
    }
  }
}
