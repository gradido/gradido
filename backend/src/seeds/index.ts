import {
  AppDatabase,
  buildContributionLinkRow,
  buildSeedCreationRows,
  buildSeedTransactionLinkRows,
  buildSeedUserRows,
  DrizzleTransaction,
  dbInsertContributionLinks,
  dbInsertHomeCommunity,
  dbInsertTransactionLinks,
  dbTruncateAllRowsExceptMigrations,
  drizzleDb,
  insertSeedCreationRows,
  insertSeedUserRows,
  newSeedBookingState,
  SEED_BATCH_SIZE,
  SeedBookingState,
  SeedUserRef,
  seedScaled,
  sortCreationsByBalanceDate,
  UserInterface,
} from 'database'
import { internet, name } from 'faker/locale/en'
import { getLogger } from 'log4js'
import {
  AppContext,
  additionalAliasVariants,
  aliasCandidates,
  findFirstFreeAlias,
  Uuid,
} from 'shared'
import { MonotonicTimer } from 'shared-native'
import { CONFIG } from '@/config'
import { initLogging } from '@/server/logger'
import { buildHomeCommunity } from './community'
import { contributionLinks } from './contributionLink/index'
import { creations } from './creation/index'
import { hashSeedUserPasswords } from './factory/user'
import { transactionLinks } from './transactionLink/index'
import { users } from './users/index'

const RANDOM_USER_COUNT = 100
// `--size=s` adds seed size S (database/src/seeds/scaled) on top: 100 000 members, ten years, 2 GB.
// SEED_DLT=true writes its dlt_transactions as well.
const SIZE_S = process.argv.includes('--size=s')
const WITH_DLT = process.env.SEED_DLT === 'true'
// SEED_MEMBERS=20000 makes a smaller S, for a server with less room; the rest scales with it.
const SCALED_MEMBERS = SIZE_S ? scaledMembers(process.env.SEED_MEMBERS) : undefined

// Checked when the module loads: before the database is emptied.
function scaledMembers(value: string | undefined): number | undefined {
  if (value === undefined) {
    return undefined
  }
  const count = Number(value)
  if (!Number.isSafeInteger(count) || count < 1) {
    throw new Error(`SEED_MEMBERS must be a whole number above 0, not "${value}"`)
  }
  return count
}
const MODERATOR_EMAIL = 'peter@lustig.de'
const SEED_HASH_MAX_WAIT_MS = 24 * 60 * 60 * 1000
const logger = getLogger('seed')

// The first free name of the ladder registration climbs (RegisterUserRole.getFreeAlias): the
// candidates as they are, then numbered, then the gradido id. Lowercased into `taken`, because
// the column compares case-insensitively.
function seedAlias(
  firstName: string,
  lastName: string,
  email: string,
  gradidoId: Uuid,
  taken: Set<string>,
): string {
  const candidates = aliasCandidates({ firstName, lastName, email })
  const alias =
    findFirstFreeAlias([...taken], candidates) ??
    findFirstFreeAlias([...taken], additionalAliasVariants(candidates)) ??
    gradidoId.toString().slice(0, 18)
  taken.add(alias.toLowerCase())
  return alias
}

// the standard users first, then the random ones - made only when their batch comes
function seedUser(index: number, taken: Set<string>, emails: Set<string>): UserInterface {
  if (index < users.length) {
    return users[index]
  }
  const firstName = name.firstName()
  const lastName = name.lastName()
  // faker's pool of addresses is small: two random members can draw the same one, which the
  // unique key refuses. Lowercased, because the column compares case-insensitively.
  let email = internet.email()
  while (emails.has(email.toLowerCase())) {
    email = internet.email()
  }
  emails.add(email.toLowerCase())
  // Drawn here, not in the factory: the ladder's last rung is built from it.
  const gradidoId = Uuid.v4()
  return {
    alias: seedAlias(firstName, lastName, email, gradidoId, taken),
    gradidoId,
    firstName,
    lastName,
    email,
    language: Math.random() < 0.5 ? 'en' : 'de',
  }
}

/**
 * Writes the users batch by batch and keeps of them only what the later rows refer to: the
 * members whose address a creation or a transaction link names, and the moderator.
 */
async function seedUsers(
  tx: DrizzleTransaction,
  communityUuid: Uuid,
): Promise<Map<string, SeedUserRef>> {
  const referencedEmails = new Set([
    MODERATOR_EMAIL,
    ...creations.map((creation) => creation.email),
    ...transactionLinks.map((transactionLink) => transactionLink.email),
  ])
  // This run's own record of the names handed out, the standard users' included, so no two collide.
  const taken = new Set(users.map((user) => user.alias.toLowerCase()))
  const emails = new Set(users.flatMap((user) => (user.email ? [user.email.toLowerCase()] : [])))
  const refsByEmail = new Map<string, SeedUserRef>()
  const total = users.length + RANDOM_USER_COUNT
  for (let offset = 0; offset < total; offset += SEED_BATCH_SIZE) {
    const batch: UserInterface[] = []
    for (let index = offset; index < Math.min(offset + SEED_BATCH_SIZE, total); index++) {
      batch.push(seedUser(index, taken, emails))
    }
    const rows = buildSeedUserRows(batch, offset + 1, communityUuid, referencedEmails)
    await hashSeedUserPasswords(rows)
    await insertSeedUserRows(rows, tx)
    for (const [email, ref] of rows.refsByEmail) {
      refsByEmail.set(email, ref)
    }
  }
  return refsByEmail
}

async function seedCreations(
  tx: DrizzleTransaction,
  refsByEmail: Map<string, SeedUserRef>,
): Promise<SeedBookingState> {
  const moderator = refsByEmail.get(MODERATOR_EMAIL)
  if (!moderator) {
    throw new Error('Moderator user not found')
  }
  // the sort needs every creation, the rows are built and written batch by batch
  const datedCreations = sortCreationsByBalanceDate(creations)
  const state = newSeedBookingState()
  for (let offset = 0; offset < datedCreations.length; offset += SEED_BATCH_SIZE) {
    const batch = datedCreations.slice(offset, offset + SEED_BATCH_SIZE)
    await insertSeedCreationRows(buildSeedCreationRows(batch, refsByEmail, moderator, state), tx)
  }
  return state
}

async function seedTransactionLinks(
  tx: DrizzleTransaction,
  refsByEmail: Map<string, SeedUserRef>,
): Promise<void> {
  for (let offset = 0; offset < transactionLinks.length; offset += SEED_BATCH_SIZE) {
    const batch = transactionLinks
      .slice(offset, offset + SEED_BATCH_SIZE)
      .map((transactionLink) => ({
        ...transactionLink,
        createdAt: transactionLink.createdAt ?? new Date(new Date().getTime() + 1000),
      }))
    await dbInsertTransactionLinks(buildSeedTransactionLinkRows(batch, refsByEmail), tx)
  }
}

async function seedContributionLinks(tx: DrizzleTransaction): Promise<void> {
  for (let offset = 0; offset < contributionLinks.length; offset += SEED_BATCH_SIZE) {
    const batch = contributionLinks.slice(offset, offset + SEED_BATCH_SIZE)
    await dbInsertContributionLinks(batch.map(buildContributionLinkRow), tx)
  }
}

const run = async () => {
  const timeUsed = new MonotonicTimer()
  initLogging()
  const db = AppDatabase.getInstance()
  await db.init(false, false)
  // The rows below count their ids from 1. Before the transaction: TRUNCATE commits implicitly.
  await dbTruncateAllRowsExceptMigrations()
  logger.info('clean database successful...')
  AppContext.getInstance().initPasswordHashing({
    appSecret: CONFIG.LOGIN_APP_SECRET,
    serverKey: CONFIG.LOGIN_SERVER_KEY,
    // The seed is the only one waiting, and a refused derivation would end it: on a server with
    // one hashing thread, a batch of S waits minutes.
    passwordHashing: { maxExpectedWaitMs: SEED_HASH_MAX_WAIT_MS },
  })
  const homeCommunity = await buildHomeCommunity()

  // One transaction: a seed that fails half way leaves no half seeded database behind. The
  // password hashing runs inside it, batch by batch - hashing everything before would mean
  // holding every row at once.
  const booking = await drizzleDb().transaction(async (tx) => {
    await dbInsertHomeCommunity(homeCommunity, tx)
    const refsByEmail = await seedUsers(tx, homeCommunity.communityUuid)
    const state = await seedCreations(tx, refsByEmail)
    await seedTransactionLinks(tx, refsByEmail)
    await seedContributionLinks(tx)
    return state
  })
  logger.info(
    `seeded ${users.length + RANDOM_USER_COUNT} users, ${creations.length} creations, ` +
      `${transactionLinks.length} transaction links and ${contributionLinks.length} ` +
      `contribution links in ${timeUsed}`,
  )
  if (SIZE_S) {
    // The ids go on from the rows above: the database was emptied, so they count from 1.
    const counts = await seedScaled({
      communityUuid: homeCommunity.communityUuid,
      firstUserId: users.length + RANDOM_USER_COUNT + 1,
      booking,
      firstContributionId: creations.length + 1,
      firstTransactionLinkId: transactionLinks.length + 1,
      contributionLinkCount: contributionLinks.length,
      hashPasswords: hashSeedUserPasswords,
      dlt: WITH_DLT,
      seed: 1,
      memberCount: SCALED_MEMBERS,
      log: (message) => logger.info(message),
    })
    logger.info(`seeded size S in ${timeUsed}: ${JSON.stringify(counts)}`)
  }
}

async function main() {
  try {
    await run()
  } finally {
    await AppDatabase.getInstance().destroy()
  }
}

main().catch((err) => {
  // biome-ignore lint/suspicious/noConsole: no logger present
  console.error('error on seeding', err)
  process.exitCode = 1
})
