// AI-GENERATED — not an architecture reference
import { PasswordEncryptionType, Uuid } from 'shared'
import { drizzleDb } from '../../AppDatabase'
import { AccountState, DltTransactionType } from '../../enum'
import { EventType } from '../../enum/EventType'
import { SEED_BATCH_SIZE } from '../factory/batchSize'
import { SeedBookingState } from '../factory/creation'
import { buildSeedUserRows, insertSeedUserRows, SeedUserRows } from '../factory/user'
import { seedChat, seedFavorites } from './chat'
import { buildScaledMembers, PopularityPicker, ScaledMember } from './members'
import {
  ADMIN_COUNT,
  HASHES_AT_ONCE,
  LOGIN_EVERY,
  MEMBER_COUNT,
  MODERATOR_COUNT,
  YEARS,
} from './profile'
import { SeedRandom } from './random'
import { addMonths, dlt, event, SimulationContext, simulateBookings } from './simulation'
import { flushScaledRowSink, newScaledRowSink, scaledRowCounts } from './sink'

export interface ScaledSeedOptions {
  communityUuid: Uuid
  /** Where the ids of the rows already written end: S comes on top of the standard seed. */
  firstUserId: number
  booking: SeedBookingState
  firstContributionId: number
  firstTransactionLinkId: number
  /** The contribution links of the standard seed, ids 1 to this. */
  contributionLinkCount: number
  /** Sets the password of the members who have one, as the standard seed does. */
  hashPasswords: (rows: SeedUserRows) => Promise<void>
  /** Writes dlt_transactions too. */
  dlt: boolean
  seed: number
  /** MEMBER_COUNT unless given; everything else scales with it. */
  memberCount?: number
  log: (message: string) => void
}

/**
 * Seed size S: 100 000 members over ten years, with creations, transfers, transaction links,
 * contribution messages, events and a year of chat, in the ratios production shows per active
 * member (profile.ts). About 8 million rows, 2 GB.
 */
export async function seedScaled(options: ScaledSeedOptions): Promise<Record<string, number>> {
  const random = new SeedRandom(options.seed)
  const now = new Date()
  const start = addMonths(now, -12 * YEARS)
  const members = await seedScaledMembers(
    options,
    options.memberCount ?? MEMBER_COUNT,
    random,
    start,
    now,
  )
  options.log(`S: ${members.length} members written`)
  const context: SimulationContext = {
    random,
    members,
    moderators: members.slice(ADMIN_COUNT, ADMIN_COUNT + MODERATOR_COUNT),
    picker: new PopularityPicker(members),
    booking: options.booking,
    ids: {
      contribution: options.firstContributionId,
      transactionLink: options.firstTransactionLinkId,
    },
    contributionLinkCount: options.contributionLinkCount,
    now,
    dlt: options.dlt,
    sink: newScaledRowSink(),
  }
  for (const member of members) {
    await registrationEvents(context, member)
  }
  await simulateBookings(context, start)
  options.log('S: bookings written')
  await seedChat(context)
  await seedFavorites(context)
  await flushScaledRowSink(context.sink)
  return { users: members.length, ...scaledRowCounts(context.sink) }
}

async function seedScaledMembers(
  options: ScaledSeedOptions,
  memberCount: number,
  random: SeedRandom,
  start: Date,
  now: Date,
): Promise<ScaledMember[]> {
  const members: ScaledMember[] = []
  const founders = ADMIN_COUNT + MODERATOR_COUNT
  for (let offset = 0; offset < memberCount; offset += SEED_BATCH_SIZE) {
    const count = Math.min(SEED_BATCH_SIZE, memberCount - offset)
    const batch = buildScaledMembers(
      random,
      offset,
      count,
      memberCount,
      options.firstUserId,
      options.communityUuid,
      start,
      now,
    )
    const rows = buildSeedUserRows(
      batch.users,
      options.firstUserId + offset,
      options.communityUuid,
      new Set(),
    )
    const signIns = rows.users.filter((user, index) => {
      const signIn = offset + index < founders || (offset + index) % LOGIN_EVERY === 0
      if (!signIn && user.passwordEncryptionType === PasswordEncryptionType.GRADIDO_ID) {
        user.passwordEncryptionType = PasswordEncryptionType.NO_PASSWORD
      }
      return signIn && user.passwordEncryptionType === PasswordEncryptionType.GRADIDO_ID
    })
    for (let from = 0; from < signIns.length; from += HASHES_AT_ONCE) {
      await options.hashPasswords({ ...rows, users: signIns.slice(from, from + HASHES_AT_ONCE) })
    }
    await drizzleDb().transaction((tx) => insertSeedUserRows(rows, tx))
    members.push(...batch.members)
  }
  return members
}

async function registrationEvents(context: SimulationContext, member: ScaledMember): Promise<void> {
  await event(context, EventType.USER_REGISTER, member.createdAt, member, member, {})
  if (member.accountState === AccountState.REGISTERED) {
    return
  }
  const confirmed = new Date(member.createdAt.getTime() + 600_000)
  await event(context, EventType.EMAIL_CONFIRMATION, confirmed, member, member, {})
  await event(context, EventType.USER_ACTIVATE_ACCOUNT, confirmed, member, member, {})
  await dlt(context, DltTransactionType.REGISTER_ADDRESS, confirmed, { userId: member.id })
}
