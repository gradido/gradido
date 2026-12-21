// AI-GENERATED — not an architecture reference
// Load test of the bookings: how many transfers a second the backend books. Every booking takes
// the one Redis mutex TRANSACTIONS_LOCK (TransactionResolver.executeTransaction), whatever the
// accounts, so the number should stop growing with the concurrency early on.
//
// It books real transfers: run it on a seeded test database only. The senders are signed in
// once, before the rounds, and pay each other in a ring (1 GDD each), so the money stays
// among them. How to run it: backend/README.md, "Load test".
import { GradidoUnit } from 'shared'
import { LOGIN } from './login'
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

// a sender's balance in transfers, enough for all rounds
const SENDER_BALANCE_TRANSFERS = 100n
// Each signs in before the rounds, at a password derivation each: all of size S take minutes.
const SENDER_COUNT = 64

const SEND = `mutation ($community: String!, $recipient: String!, $amount: GradidoUnit!, $memo: String!) {
  sendCoins(recipientCommunityIdentifier: $community, recipientIdentifier: $recipient, amount: $amount, memo: $memo)
}`

interface Sender {
  token: string
  gradidoId: string
  communityUuid: string
}

async function signIn(url: string, emails: string[], password: string): Promise<Sender[]> {
  const senders: Sender[] = []
  for (const email of emails) {
    const answer = await graphql(url, LOGIN, { email, password })
    const user = answer.data?.login as { gradidoID: string; communityUuid: string } | undefined
    if (answer.failure || !answer.token || !user) {
      throw new Error(`${email} cannot sign in: ${answer.failure ?? 'no token'}`)
    }
    senders.push({
      token: answer.token,
      gradidoId: user.gradidoID,
      communityUuid: user.communityUuid,
    })
  }
  return senders
}

async function main() {
  const url = await backendUrl()
  const amount = option('amount', '1')
  const amountUnit = GradidoUnit.fromString(amount)
  if (!amountUnit.isPositive()) {
    throw new Error(`--amount must be above 0, not ${amount}`)
  }
  const balance = GradidoUnit.fromGradidoCent(amountUnit.gddCent * SENDER_BALANCE_TRANSFERS)
  const emails = (await signInEmails(balance)).slice(0, SENDER_COUNT)
  const senders = await signIn(url, emails, option('password', 'Aa12345_'))
  const seconds = Number(option('seconds', '20'))
  let next = 0
  const rounds: Round[] = []
  for (const concurrency of concurrencyLevels()) {
    rounds.push(
      await round(
        concurrency,
        seconds,
        async () => {
          const index = next++ % senders.length
          const sender = senders[index]
          const recipient = senders[(index + 1) % senders.length]
          const answer = await graphql(
            url,
            SEND,
            {
              community: recipient.communityUuid,
              recipient: recipient.gradidoId,
              amount,
              memo: 'load test transfer',
            },
            sender.token,
          )
          // the backend renews the token with its answers; the rounds outlast the first one
          sender.token = answer.token ?? sender.token
          return answer.failure
        },
        // a refusal the backend gives on purpose under load; the lock has none
        'Server is full',
      ),
    )
  }
  report(rounds, 'transfers/s')
}

main().catch((error) => {
  // biome-ignore lint/suspicious/noConsole: no logger in this script
  console.error(error)
  process.exitCode = 1
})
