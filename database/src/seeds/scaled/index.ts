// AI-GENERATED — not an architecture reference
import { PasswordEncryptionType, Uuid } from 'shared'
import { drizzleDb } from '../../AppDatabase'
import { AccountState, DltTransactionType } from '../../enum'
import { EventType } from '../../enum/EventType'
import { dbInsertUsers } from '../../queries/user'
import { createCommunity } from '../community'
import { SEED_BATCH_SIZE } from '../factory/batchSize'
import { SeedBookingState } from '../factory/creation'
import { buildSeedUserRows, insertSeedUserRows, SeedUserRows } from '../factory/user'
import { seedChat, seedFavorites } from './chat'
import { CreationGroupChoice, seedCreationGroups } from './creationGroups'
import { buildForeignMembers, buildScaledMembers, PopularityPicker, ScaledMember } from './members'
import {
  ACTIVATION_DELAY_MS,
  ADMIN_COUNT,
  FOREIGN_MEMBER_SHARE,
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
 * contribution messages, creation groups, events and a year of chat, in the ratios production shows per active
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
  const foreignMembers = await seedForeignMembers(members.length, random, start, now)
  options.log(`S: ${members.length} members and ${foreignMembers} foreign ones written`)
  // random numbers of their own: the rest of S stays as it was without groups
  const creationGroups = new CreationGroupChoice(new SeedRandom(options.seed + 1), members)
  const userCreationGroups = await seedCreationGroups(creationGroups)
  const context: SimulationContext = {
    random,
    members,
    moderators: members.slice(ADMIN_COUNT, ADMIN_COUNT + MODERATOR_COUNT),
    picker: new PopularityPicker(members),
    creationGroups,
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
  return {
    users: members.length,
    foreignUsers: foreignMembers,
    userCreationGroups,
    ...scaledRowCounts(context.sink),
  }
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
      // whoever a guarantor vouches for holds a password, that is what sets them apart
      const signIn =
        offset + index < founders ||
        (offset + index) % LOGIN_EVERY === 0 ||
        user.accountState === AccountState.PARTLY_ACTIVATED_GUARANTOR
      if (!signIn && user.passwordEncryptionType === PasswordEncryptionType.GRADIDO_ID) {
        user.passwordEncryptionType = PasswordEncryptionType.NO_PASSWORD
      }
      return signIn && user.passwordEncryptionType === PasswordEncryptionType.GRADIDO_ID
    })
    await options.hashPasswords({ ...rows, users: signIns })
    await drizzleDb().transaction((tx) => insertSeedUserRows(rows, tx))
    members.push(...batch.members)
  }
  return members
}

/** One other community and its members. After the local ones, whose ids are counted. */
async function seedForeignMembers(
  localMemberCount: number,
  random: SeedRandom,
  start: Date,
  now: Date,
): Promise<number> {
  const { communityUuid } = await createCommunity(true, {
    name: 'Seed Nachbar-Community',
    // .invalid: nobody answers there, whatever a local server tries
    url: 'http://nachbar.invalid/api',
  })
  const count = Math.ceil(localMemberCount * FOREIGN_MEMBER_SHARE)
  const rows = buildForeignMembers(random, count, communityUuid, start, now)
  for (let offset = 0; offset < count; offset += SEED_BATCH_SIZE) {
    await dbInsertUsers(rows.slice(offset, offset + SEED_BATCH_SIZE))
  }
  return count
}

async function registrationEvents(context: SimulationContext, member: ScaledMember): Promise<void> {
  if (member.referrerId) {
    const guarantor = { id: member.referrerId }
    await event(context, EventType.USER_REGISTER_GUARANTOR, member.createdAt, member, guarantor, {})
    return
  }
  await event(context, EventType.USER_REGISTER, member.createdAt, member, member, {})
  if (member.accountState === AccountState.REGISTERED) {
    return
  }
  const confirmed = new Date(member.createdAt.getTime() + ACTIVATION_DELAY_MS)
  await event(context, EventType.EMAIL_CONFIRMATION, confirmed, member, member, {})
  await event(context, EventType.USER_ACTIVATE_ACCOUNT, confirmed, member, member, {})
  await dlt(context, DltTransactionType.REGISTER_ADDRESS, confirmed, { userId: member.id })
}
