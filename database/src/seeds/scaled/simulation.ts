// AI-GENERATED — not an architecture reference
import {
  CHAT_REACTION_EMOJI_ROWS,
  CODE_VALID_DAYS_DURATION,
  Duration,
  GradidoUnit,
  TransactionTypeId,
} from 'shared'
import { ContributionStatus, ContributionType, DltTransactionType } from '../../enum'
import { EventType } from '../../enum/EventType'
import {
  ContributionMessageInsert,
  ContributionsInsert,
  EventInsert,
  TransactionInsert,
  TransactionLinksInsert,
} from '../../schemas/drizzle.schema'
import { SeedBookingState } from '../factory/creation'
import { bookingRow } from '../factory/transaction'
import { transactionLinkCode } from '../factory/transactionLink'
import { CreationGroupChoice } from './creationGroups'
import { PopularityPicker, ScaledMember, seedText } from './members'
import {
  ADMIN_CONTRIBUTION_SHARE,
  CONTRIBUTION_LATE_DAYS,
  CONTRIBUTION_OUTCOMES,
  CONTRIBUTION_UPDATES_BY_MEMBER,
  CONTRIBUTION_UPDATES_BY_MODERATOR,
  CREATION_AMOUNTS,
  CREATIONS_PER_YEAR,
  INFO_UPDATES_PER_CONTRIBUTION,
  LINK_AMOUNTS,
  LINK_CONTRIBUTION_SHARE,
  LINK_DELETED_SHARE,
  LINK_REDEEMED_SHARE,
  LINKS_PER_YEAR,
  LOGINS_PER_CONTRIBUTION,
  LOGOUTS_PER_CONTRIBUTION,
  MESSAGE_KINDS,
  MESSAGES_PER_CONTRIBUTION,
  MONTHLY_CREATION_LIMIT,
  OPEN_CONTRIBUTION_DAYS,
  REACTION_SHARE,
  SEND_AMOUNTS,
  SENDS_PER_YEAR,
} from './profile'
import { SeedRandom } from './random'
import { ScaledRowSink } from './sink'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const LINK_VALID = Duration.days(CODE_VALID_DAYS_DURATION)
const REACTION_EMOJIS = CHAT_REACTION_EMOJI_ROWS.flat()

/** GDD created per member and month of the contribution date, key member id * MONTH_KEYS + month. */
type CreationSums = Map<number, number>
const MONTH_KEYS = 100_000

function monthIndex(date: Date): number {
  return date.getUTCFullYear() * 12 + date.getUTCMonth()
}

/** A contribution may be for the month before last at the earliest; older sums are not needed. */
function forgetOldMonths(creationSums: CreationSums, current: number): void {
  for (const key of creationSums.keys()) {
    if (key % MONTH_KEYS < current - 2) {
      creationSums.delete(key)
    }
  }
}

/** A contribution whose row is written once its outcome is booked. */
interface OpenContribution {
  row: ContributionsInsert & { id: number }
  member: ScaledMember
  moderator: ScaledMember
  messages: ContributionMessageInsert[]
}

/** A transaction link whose row is written once it is redeemed, or not. */
interface OpenLink {
  row: TransactionLinksInsert & { id: number }
  member: ScaledMember
  amount: GradidoUnit
}

type Action =
  | { kind: 'contribution'; at: Date; member: ScaledMember }
  | { kind: 'confirm'; at: Date; contribution: OpenContribution }
  | { kind: 'send'; at: Date; member: ScaledMember }
  | { kind: 'link'; at: Date; member: ScaledMember }
  | { kind: 'redeem'; at: Date; link: OpenLink }

export interface SimulationContext {
  random: SeedRandom
  members: ScaledMember[]
  moderators: ScaledMember[]
  picker: PopularityPicker
  creationGroups: CreationGroupChoice
  booking: SeedBookingState
  ids: { contribution: number; transactionLink: number }
  contributionLinkCount: number
  now: Date
  dlt: boolean
  sink: ScaledRowSink
}

/**
 * The years of S, month by month: every member's creations, sends and transaction links, booked
 * in the order of time - a booking builds on the member's last one, and decay does not run
 * backwards. What falls into a later month (a confirmation, a redemption) waits for it.
 */
export async function simulateBookings(context: SimulationContext, start: Date): Promise<void> {
  const queue = new ActionQueue()
  const creationSums: CreationSums = new Map()
  let registered = 0
  for (let month = 0; ; month++) {
    const from = addMonths(start, month)
    if (from >= context.now) {
      break
    }
    const to = new Date(Math.min(addMonths(start, month + 1).getTime(), context.now.getTime()))
    while (registered < context.members.length && context.members[registered].createdAt < to) {
      registered++
    }
    for (const action of plannedActions(context, registered, from, to)) {
      queue.push(action)
    }
    forgetOldMonths(creationSums, monthIndex(from))
    for (let action = queue.peek(); action && action.at < to; action = queue.peek()) {
      queue.pop()
      const next = await perform(context, action, registered, creationSums)
      if (next) {
        queue.push(next)
      }
    }
  }
  // a follow-up is never dated after now, so the queue is empty here
}

function plannedActions(
  context: SimulationContext,
  registered: number,
  from: Date,
  to: Date,
): Action[] {
  const { random, members } = context
  const actions: Action[] = []
  const monthLength = to.getTime() - from.getTime()
  for (let index = 0; index < registered; index++) {
    const member = members[index]
    if (member.creationWeight === 0 && member.sendWeight === 0 && member.linkWeight === 0) {
      continue
    }
    const begin = member.createdAt > from ? member.createdAt : from
    const end = member.activeUntil < to ? member.activeUntil : to
    if (end <= begin) {
      continue
    }
    const share = (end.getTime() - begin.getTime()) / monthLength
    const plan = (kind: 'contribution' | 'send' | 'link', perYear: number, weight: number) => {
      for (let n = random.count((perYear / 12) * weight * share); n > 0; n--) {
        actions.push({ kind, at: random.dateBetween(begin, end), member })
      }
    }
    plan('contribution', CREATIONS_PER_YEAR, member.creationWeight)
    plan('send', SENDS_PER_YEAR, member.sendWeight)
    plan('link', LINKS_PER_YEAR, member.linkWeight)
  }
  return actions
}

function perform(
  context: SimulationContext,
  action: Action,
  registered: number,
  creationSums: CreationSums,
): Promise<Action | null> {
  switch (action.kind) {
    case 'contribution':
      return fileContribution(context, action.member, action.at, creationSums)
    case 'confirm':
      return confirmContribution(context, action.contribution, action.at)
    case 'send':
      return send(context, action.member, action.at, registered)
    case 'link':
      return createLink(context, action.member, action.at)
    case 'redeem':
      return redeemLink(context, action.link, action.at, registered)
  }
}

async function fileContribution(
  context: SimulationContext,
  member: ScaledMember,
  createdAt: Date,
  creationSums: CreationSums,
): Promise<Action | null> {
  const { random, now } = context
  const date = contributionDate(random, member, createdAt)
  // the limit holds per month the contributions are for, as the server checks it
  const key = member.id * MONTH_KEYS + monthIndex(date)
  const left = MONTHLY_CREATION_LIMIT - (creationSums.get(key) ?? 0)
  if (left < 1) {
    return null
  }
  const amount = Math.min(random.amount(CREATION_AMOUNTS), left)
  creationSums.set(key, MONTHLY_CREATION_LIMIT - left + amount)
  const moderator = random.pick(context.moderators)
  const byModerator = random.chance(ADMIN_CONTRIBUTION_SHARE)
  const overLink = !byModerator && random.chance(LINK_CONTRIBUTION_SHARE)
  const row: ContributionsInsert & { id: number } = {
    id: context.ids.contribution++,
    userId: member.id,
    createdAt,
    contributionDate: date,
    memo: seedText(random, 20, 200),
    amount: GradidoUnit.fromNumber(amount),
    type: byModerator
      ? ContributionType.ADMIN
      : overLink
        ? ContributionType.LINK
        : ContributionType.USER,
    status: ContributionStatus.PENDING,
    moderatorId: byModerator ? moderator.id : null,
    // as the server stamps a contribution it is given groups for, also none
    creationGroupsSetAt: overLink ? null : createdAt,
    contributionLinkId:
      overLink && context.contributionLinkCount > 0
        ? random.int(1, context.contributionLinkCount)
        : null,
  }
  const contribution: OpenContribution = { row, member, moderator, messages: [] }
  const amountUnit = row.amount as GradidoUnit
  await event(
    context,
    byModerator ? EventType.ADMIN_CONTRIBUTION_CREATE : EventType.CONTRIBUTION_CREATE,
    createdAt,
    member,
    byModerator ? moderator : member,
    { involvedContributionId: row.id, amountGdd4: amountUnit },
  )
  await memberSessionEvents(context, member, createdAt)

  const messageCount = random.weighted(MESSAGES_PER_CONTRIBUTION)
  for (let n = 0; n < messageCount; n++) {
    const [type, isModerator, written] = random.weighted(
      MESSAGE_KINDS.map((kind) => [kind, kind[3]] as const),
    )
    const at = new Date(createdAt.getTime() + (n + 1) * random.int(1, 12) * HOUR)
    const author = isModerator ? moderator : member
    contribution.messages.push({
      contributionId: row.id,
      userId: author.id,
      message: seedText(random, 50, 600),
      createdAt: at,
      type,
      isModerator,
      aiModel: written ? 'claude-sonnet-5-5' : null,
    })
    await event(
      context,
      isModerator
        ? EventType.ADMIN_CONTRIBUTION_MESSAGE_CREATE
        : EventType.CONTRIBUTION_MESSAGE_CREATE,
      at,
      member,
      author,
      { involvedContributionId: row.id },
    )
  }
  if (random.chance(CONTRIBUTION_UPDATES_BY_MEMBER)) {
    await event(context, EventType.CONTRIBUTION_UPDATE, createdAt, member, member, {
      involvedContributionId: row.id,
      amountGdd4: amountUnit,
    })
  }

  if (now.getTime() - createdAt.getTime() < OPEN_CONTRIBUTION_DAYS * DAY) {
    await writeContribution(context, contribution)
    return null
  }
  const decided = new Date(
    createdAt.getTime() + (contribution.messages.length * 12 + random.int(1, 48)) * HOUR,
  )
  const decidedAt = decided < now ? decided : now
  const outcome = random.weighted(CONTRIBUTION_OUTCOMES)
  if (outcome === 'CONFIRMED') {
    return { kind: 'confirm', at: decidedAt, contribution }
  }
  if (outcome === 'DELETED') {
    row.status = ContributionStatus.DELETED
    row.deletedAt = decidedAt
    row.deletedBy = member.id
    await event(context, EventType.CONTRIBUTION_DELETE, decidedAt, member, member, {
      involvedContributionId: row.id,
      amountGdd4: amountUnit,
    })
  } else {
    row.status = ContributionStatus.DENIED
    row.deniedAt = decidedAt
    row.deniedBy = moderator.id
    await event(context, EventType.ADMIN_CONTRIBUTION_DENY, decidedAt, member, moderator, {
      involvedContributionId: row.id,
      amountGdd4: amountUnit,
    })
  }
  await writeContribution(context, contribution)
  return null
}

/** Up to CONTRIBUTION_LATE_DAYS before it is filed, not before the month before last. */
function contributionDate(random: SeedRandom, member: ScaledMember, createdAt: Date): Date {
  const earliest = Math.max(
    createdAt.getTime() - CONTRIBUTION_LATE_DAYS * DAY,
    Date.UTC(createdAt.getUTCFullYear(), createdAt.getUTCMonth() - 2, 1),
    member.createdAt.getTime(),
  )
  return new Date(earliest + random.next() * (createdAt.getTime() - earliest))
}

async function confirmContribution(
  context: SimulationContext,
  contribution: OpenContribution,
  at: Date,
): Promise<null> {
  const { row, member, moderator } = contribution
  const amount = row.amount as GradidoUnit
  const booking = book(
    context,
    amount,
    row.memo,
    member,
    moderator,
    TransactionTypeId.CREATION,
    at,
    row.contributionDate as Date,
  )
  await context.sink.transactions.add(booking)
  row.status = ContributionStatus.CONFIRMED
  row.confirmedAt = at
  row.confirmedBy = moderator.id
  row.transactionId = booking.id
  if (context.random.chance(CONTRIBUTION_UPDATES_BY_MODERATOR)) {
    row.updatedAt = at
    row.updatedBy = moderator.id
    await event(context, EventType.ADMIN_CONTRIBUTION_UPDATE, at, member, moderator, {
      involvedContributionId: row.id,
      amountGdd4: amount,
    })
  }
  await event(context, EventType.ADMIN_CONTRIBUTION_CONFIRM, at, member, moderator, {
    involvedContributionId: row.id,
    involvedTransactionId: booking.id,
    amountGdd4: amount,
  })
  await dlt(context, DltTransactionType.CREATION, at, { transactionId: booking.id })
  await writeContribution(context, contribution)
  return null
}

async function writeContribution(context: SimulationContext, contribution: OpenContribution) {
  const { row } = contribution
  await context.sink.contributions.add(row)
  for (const creationGroupId of context.creationGroups.forContribution(row.userId)) {
    await context.sink.contributionCreationGroups.add({
      contributionId: row.id,
      creationGroupId,
      createdAt: row.createdAt,
    })
  }
  for (const message of contribution.messages) {
    await context.sink.contributionMessages.add(message)
  }
}

async function send(
  context: SimulationContext,
  member: ScaledMember,
  at: Date,
  registered: number,
): Promise<null> {
  const recipient = context.picker.pick(
    context.random,
    registeredBy(context, at, registered),
    member,
  )
  const amount = affordable(context, member, at, context.random.amount(SEND_AMOUNTS))
  if (!recipient || !amount) {
    return null
  }
  await transfer(context, member, recipient, amount, at, null)
  await event(
    context,
    EventType.USER_LOGIN,
    notBefore(new Date(at.getTime() - 60_000), member),
    member,
    member,
    {},
  )
  return null
}

async function createLink(
  context: SimulationContext,
  member: ScaledMember,
  createdAt: Date,
): Promise<Action | null> {
  const { random, now } = context
  const wanted = GradidoUnit.fromNumber(random.amount(LINK_AMOUNTS))
  const hold = wanted.requiredBeforeDecay(LINK_VALID)
  if (available(context, member, createdAt).comparedTo(hold) < 0n) {
    return null
  }
  const validUntil = LINK_VALID.addToDate(createdAt)
  const link: OpenLink = {
    row: {
      id: context.ids.transactionLink++,
      userId: member.id,
      amount: wanted,
      holdAvailableAmount: hold,
      memo: seedText(random, 10, 120),
      code: transactionLinkCode(createdAt),
      createdAt,
      validUntil,
    },
    member,
    amount: wanted,
  }
  await event(context, EventType.TRANSACTION_LINK_CREATE, createdAt, member, member, {
    involvedTransactionLinkId: link.row.id,
    amountGdd4: wanted,
  })
  await dlt(context, DltTransactionType.DEFERRED_TRANSFER, createdAt, {
    transactionLinkId: link.row.id,
  })
  const end = validUntil < now ? validUntil : now
  const outcome = random.next()
  if (outcome < LINK_REDEEMED_SHARE) {
    return { kind: 'redeem', at: random.dateBetween(createdAt, end), link }
  }
  if (outcome < LINK_REDEEMED_SHARE + LINK_DELETED_SHARE) {
    const deletedAt = random.dateBetween(createdAt, end)
    link.row.deletedAt = deletedAt
    await event(context, EventType.TRANSACTION_LINK_DELETE, deletedAt, member, member, {
      involvedTransactionLinkId: link.row.id,
      amountGdd4: wanted,
    })
    await dlt(context, DltTransactionType.DELETE_DEFERRED_TRANSFER, deletedAt, {
      transactionLinkId: link.row.id,
    })
  }
  await context.sink.transactionLinks.add(link.row)
  return null
}

/** Redeemed by whoever the link reached; it runs out instead if its creator has spent the hold. */
async function redeemLink(
  context: SimulationContext,
  link: OpenLink,
  at: Date,
  registered: number,
): Promise<null> {
  const recipient = context.picker.pick(
    context.random,
    registeredBy(context, at, registered),
    link.member,
  )
  if (recipient && available(context, link.member, at).comparedTo(link.amount) >= 0n) {
    const sent = await transfer(context, link.member, recipient, link.amount, at, link.row.id)
    link.row.redeemedAt = at
    link.row.redeemedBy = recipient.id
    await event(context, EventType.TRANSACTION_LINK_REDEEM, at, recipient, recipient, {
      involvedUserId: link.member.id,
      involvedTransactionLinkId: link.row.id,
      involvedTransactionId: sent.id,
      amountGdd4: link.amount,
    })
  }
  await context.sink.transactionLinks.add(link.row)
  return null
}

/** The amount, cut down to 90 % of what the member has then; null below 1 GDD. */
function affordable(context: SimulationContext, member: ScaledMember, at: Date, amount: number) {
  const have = available(context, member, at).toNumber()
  const possible = Math.floor(Math.min(amount, have * 0.9) * 100) / 100
  return possible >= 1 ? GradidoUnit.fromNumber(possible) : null
}

function available(context: SimulationContext, member: ScaledMember, at: Date): GradidoUnit {
  const last = context.booking.lastBookings.get(member.id)
  return last ? last.balance.calculateDecay(last.balanceDate, at).balance : new GradidoUnit(0n)
}

/** One row on the member's account, built on their last booking. */
function book(
  context: SimulationContext,
  amount: GradidoUnit,
  memo: string,
  member: ScaledMember,
  linked: ScaledMember,
  type: TransactionTypeId,
  at: Date,
  creationDate?: Date,
): TransactionInsert & { id: number } {
  const id = context.booking.nextTransactionId++
  const row = {
    ...bookingRow(
      amount,
      memo,
      member,
      linked,
      type,
      at,
      context.booking.lastBookings.get(member.id) ?? null,
      creationDate,
    ),
    id,
  }
  context.booking.lastBookings.set(member.id, {
    id,
    balance: row.balance,
    balanceDate: at,
  })
  return row
}

/** The SEND and the RECEIVE row of a transfer, naming each other. Returns the SEND row. */
async function transfer(
  context: SimulationContext,
  sender: ScaledMember,
  recipient: ScaledMember,
  amount: GradidoUnit,
  at: Date,
  transactionLinkId: number | null,
): Promise<TransactionInsert & { id: number }> {
  const memo = seedText(context.random, 10, 200)
  const sent = book(context, amount.negated(), memo, sender, recipient, TransactionTypeId.SEND, at)
  const received = book(context, amount, memo, recipient, sender, TransactionTypeId.RECEIVE, at)
  sent.linkedTransactionId = received.id
  received.linkedTransactionId = sent.id
  sent.transactionLinkId = transactionLinkId
  received.transactionLinkId = transactionLinkId
  await context.sink.transactions.add(sent)
  await context.sink.transactions.add(received)
  await react(context, received.id, at)
  await event(context, EventType.TRANSACTION_SEND, at, sender, sender, {
    involvedUserId: recipient.id,
    involvedTransactionId: sent.id,
    amountGdd4: amount,
  })
  await event(context, EventType.TRANSACTION_RECEIVE, at, recipient, sender, {
    involvedUserId: sender.id,
    involvedTransactionId: received.id,
    amountGdd4: amount,
  })
  await dlt(
    context,
    transactionLinkId ? DltTransactionType.REDEEM_DEFERRED_TRANSFER : DltTransactionType.TRANSFER,
    at,
    { transactionId: sent.id, transactionLinkId },
  )
  return sent
}

/** The recipient's reaction to a transfer, within a week after it, hung on their RECEIVE row. */
async function react(context: SimulationContext, receivedId: number, at: Date): Promise<void> {
  const { random, now } = context
  if (!random.chance(REACTION_SHARE)) {
    return
  }
  const weekLater = new Date(at.getTime() + 7 * DAY)
  await context.sink.transactionReactions.add({
    transactionId: receivedId,
    emoji: random.pick(REACTION_EMOJIS),
    createdAt: random.dateBetween(at, weekLater < now ? weekLater : now),
  })
}

/**
 * Of the members registered by the end of the month (the first `registered`), how many are by
 * `at`: the members are in the order they registered.
 */
function registeredBy(context: SimulationContext, at: Date, registered: number): number {
  while (registered > 0 && context.members[registered - 1].createdAt > at) {
    registered--
  }
  return registered
}

function notBefore(date: Date, member: ScaledMember): Date {
  return date < member.createdAt ? member.createdAt : date
}

/** The logins, logouts and profile changes around a contribution: most of the events table. */
async function memberSessionEvents(context: SimulationContext, member: ScaledMember, at: Date) {
  const { random } = context
  const before = (minutes: number) => notBefore(new Date(at.getTime() - minutes * 60_000), member)
  for (let n = random.count(LOGINS_PER_CONTRIBUTION); n > 0; n--) {
    await event(context, EventType.USER_LOGIN, before(random.int(1, 600)), member, member, {})
  }
  for (let n = random.count(LOGOUTS_PER_CONTRIBUTION); n > 0; n--) {
    await event(context, EventType.USER_LOGOUT, new Date(at.getTime() + 60_000), member, member, {})
  }
  for (let n = random.count(INFO_UPDATES_PER_CONTRIBUTION); n > 0; n--) {
    await event(context, EventType.USER_INFO_UPDATE, before(random.int(1, 60)), member, member, {})
  }
}

export async function event(
  context: SimulationContext,
  type: EventType,
  createdAt: Date,
  affected: ScaledMember,
  acting: Pick<ScaledMember, 'id'>,
  involved: Partial<EventInsert>,
): Promise<void> {
  await context.sink.events.add({
    type,
    createdAt,
    affectedUserId: affected.id,
    actingUserId: acting.id,
    ...involved,
  })
}

/** The DLT's own row for a booking, only when the seed is asked for them. */
export async function dlt(
  context: SimulationContext,
  type: DltTransactionType,
  createdAt: Date,
  refs: { transactionId?: number; transactionLinkId?: number | null; userId?: number },
): Promise<void> {
  if (context.dlt) {
    await context.sink.dltTransactions.add({ typeId: type, createdAt, ...refs })
  }
}

export function addMonths(date: Date, months: number): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1))
}

/** The actions by time, earliest first (a binary heap). */
class ActionQueue {
  private readonly heap: Action[] = []

  peek(): Action | undefined {
    return this.heap[0]
  }

  push(action: Action): void {
    const heap = this.heap
    heap.push(action)
    let index = heap.length - 1
    while (index > 0) {
      const parent = (index - 1) >> 1
      if (heap[parent].at <= action.at) {
        break
      }
      heap[index] = heap[parent]
      index = parent
    }
    heap[index] = action
  }

  pop(): Action | undefined {
    const heap = this.heap
    const top = heap[0]
    const last = heap.pop()
    if (heap.length === 0 || !last) {
      return top
    }
    let index = 0
    for (;;) {
      const left = 2 * index + 1
      if (left >= heap.length) {
        break
      }
      const right = left + 1
      const child = right < heap.length && heap[right].at < heap[left].at ? right : left
      if (heap[child].at >= last.at) {
        break
      }
      heap[index] = heap[child]
      index = child
    }
    heap[index] = last
    return top
  }
}
