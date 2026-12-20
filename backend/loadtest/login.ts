// AI-GENERATED — not an architecture reference
// Load test of the login: how many logins a second the backend answers before the password
// hashing threads are full. Each login costs one argon2id derivation, so the threads, not the
// database, set the limit. How to run it: backend/README.md, "Load test".
import {
  backendUrl,
  concurrencyLevels,
  graphql,
  option,
  Round,
  report,
  round,
  signInEmails,
} from './rounds'

export const LOGIN = `mutation ($email: String!, $password: String!) {
  login(email: $email, password: $password) { gradidoID communityUuid }
}`
// what encryptPassword throws when the hashing queue refuses a derivation
const FULL = 'Server is full'

async function main() {
  const url = await backendUrl()
  const emails = await signInEmails()
  const password = option('password', 'Aa12345_')
  const seconds = Number(option('seconds', '20'))
  let next = 0
  const rounds: Round[] = []
  for (const concurrency of concurrencyLevels()) {
    rounds.push(
      await round(
        concurrency,
        seconds,
        async () =>
          (await graphql(url, LOGIN, { email: emails[next++ % emails.length], password })).failure,
        FULL,
      ),
    )
  }
  report(rounds, 'logins/s')
}

if (import.meta.main) {
  main().catch((error) => {
    // biome-ignore lint/suspicious/noConsole: no logger in this script
    console.error(error)
    process.exitCode = 1
  })
}
