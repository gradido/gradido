// AI-GENERATED — not an architecture reference
import { fullName, Uuid } from 'shared'
import { AccountState } from '../../enum'
import { RoleNames } from '../../enum/RoleNames'
import { UserInsert } from '../../schemas'
import { SeedUserRef } from '../factory/user'
import { UserInterface } from '../users/UserInterface'
import {
  ACCOUNT_STATES,
  ACTIVATION_DELAY_MS,
  ACTIVE_SHARE,
  ACTIVITY_SPREAD,
  ADMIN_COUNT,
  LANGUAGES,
  LINK_CREATOR_SHARE,
  MODERATOR_COUNT,
  SENDER_SHARE,
  STAYER_YEARS,
  TRIER_MONTHS,
  TRIER_SHARE,
} from './profile'
import { SeedRandom } from './random'

const ACTIVATED_SHARE =
  ACCOUNT_STATES.find(([state]) => state === 'ACTIVATED')![1] /
  ACCOUNT_STATES.reduce((sum, [, weight]) => sum + weight, 0)

const FIRST_NAMES = [
  'Anna',
  'Ben',
  'Clara',
  'David',
  'Emma',
  'Felix',
  'Greta',
  'Hannes',
  'Ida',
  'Jonas',
  'Karla',
  'Lukas',
  'Mia',
  'Noah',
  'Olga',
  'Paul',
  'Rosa',
  'Samuel',
  'Tara',
  'Uwe',
  'Vera',
  'Wim',
  'Yara',
  'Zoe',
  'Amir',
  'Leila',
  'Mateo',
  'Sofia',
  'Kenji',
  'Aiko',
  'Femi',
  'Nia',
]
const LAST_NAMES = [
  'Bauer',
  'Becker',
  'Fischer',
  'Hoffmann',
  'Koch',
  'Krause',
  'Lange',
  'Meyer',
  'Neumann',
  'Richter',
  'Schmidt',
  'Schulz',
  'Wagner',
  'Weber',
  'Wolf',
  'Yilmaz',
  'Kowalski',
  'Rossi',
  'Garcia',
  'Nguyen',
  'Okafor',
  'Silva',
  'Tanaka',
  'Novak',
]
const WORDS = [
  'Garten',
  'Gemeinschaft',
  'Hilfe',
  'Nachbarschaft',
  'Kinder',
  'Essen',
  'gekocht',
  'gepflanzt',
  'repariert',
  'Fahrrad',
  'Workshop',
  'Musik',
  'Tanz',
  'Treffen',
  'Stunden',
  'Pflege',
  'Unterricht',
  'Sprache',
  'Wald',
  'aufgeräumt',
  'Kompost',
  'Bienen',
  'Brot',
  'gebacken',
  'Umzug',
  'geholfen',
  'Beratung',
  'Übersetzung',
  'Website',
  'Flyer',
  'gestaltet',
  'Danke',
  'für',
  'die',
  'und',
  'mit',
  'im',
  'am',
  'beim',
  'unser',
  'Projekt',
  'Woche',
  'Monat',
  'heute',
  'gestern',
  'zusammen',
]

/** A member of seed size S: the reference the rows need, and how active they are. */
export interface ScaledMember extends SeedUserRef {
  createdAt: Date
  /** Until when they create and send: triers stop soon, the others stay for years. */
  activeUntil: Date
  accountState: AccountState
  /** The member who vouches for a PARTLY_ACTIVATED_GUARANTOR one. */
  referrerId?: number
  /** Weights with mean 1 among those who do it at all; 0 for whoever never does. */
  creationWeight: number
  sendWeight: number
  linkWeight: number
  /** How likely others pay them, chat with them, mark them. */
  popularity: number
}

function activeUntil(random: SeedRandom, createdAt: Date): Date {
  const year = 365.25 * 24 * 3_600_000
  const duration = random.chance(TRIER_SHARE)
    ? random.next() * (TRIER_MONTHS / 12) * year
    : -Math.log(1 - random.next()) * STAYER_YEARS * year
  return new Date(createdAt.getTime() + duration)
}

/** Words to fill a memo or a message, between minLength and maxLength characters. */
export function seedText(random: SeedRandom, minLength: number, maxLength: number): string {
  const length = random.int(minLength, maxLength)
  let text = random.pick(WORDS)
  while (text.length < length) {
    text += ` ${random.pick(WORDS)}`
  }
  return text.slice(0, maxLength)
}

/**
 * The members from `offset` on, `count` of them, as UserInterface for buildSeedUserRows and as
 * ScaledMember for the rows that follow. Ids count from firstId + offset in registration order:
 * the founders (admins, then moderators) at the start, the others spread evenly up to `now`.
 */
export function buildScaledMembers(
  random: SeedRandom,
  offset: number,
  count: number,
  total: number,
  firstId: number,
  communityUuid: Uuid,
  start: Date,
  now: Date,
): { users: UserInterface[]; members: ScaledMember[] } {
  const users: UserInterface[] = []
  const members: ScaledMember[] = []
  const founders = ADMIN_COUNT + MODERATOR_COUNT
  const span = now.getTime() - start.getTime()
  // the first member is an admin, so somebody can vouch from the start
  let guarantor = { id: firstId, activatedAt: start.getTime() }
  for (let index = offset; index < offset + count; index++) {
    const id = firstId + index
    const firstName = random.pick(FIRST_NAMES)
    const lastName = random.pick(LAST_NAMES)
    const founder = index < founders
    const createdAt = founder
      ? new Date(start.getTime() + index * 60_000)
      : new Date(start.getTime() + (span * (index + random.next())) / total)
    const accountState = founder
      ? AccountState.ACTIVATED
      : (random.weighted(ACCOUNT_STATES) as AccountState)
    const activated = accountState === AccountState.ACTIVATED
    // ACTIVE_SHARE of all members, drawn among the activated ones
    const active = !founder && activated && random.chance(ACTIVE_SHARE / ACTIVATED_SHARE)
    const vouchedFor = accountState === AccountState.PARTLY_ACTIVATED_GUARANTOR
    // only an activated member vouches; the admin where the last one is not activated yet
    const guarantorId = guarantor.activatedAt <= createdAt.getTime() ? guarantor.id : firstId
    const referrerId = vouchedFor ? guarantorId : undefined
    if (activated) {
      guarantor = { id, activatedAt: createdAt.getTime() + ACTIVATION_DELAY_MS }
    }
    const gradidoId = Uuid.v4()
    users.push({
      // unique through the id; the standard users' aliases carry no number after a hyphen
      alias: `${firstName.toLowerCase()}-${id}`,
      gradidoId,
      email: `${firstName}.${lastName}.${id}@seed.gradido.net`.toLowerCase(),
      firstName,
      lastName,
      createdAt,
      emailChecked: accountState !== AccountState.REGISTERED && !vouchedFor,
      password: vouchedFor,
      referrerId,
      language: random.weighted(LANGUAGES),
      accountState,
      deletedAt:
        accountState === AccountState.DELETED ? random.dateBetween(createdAt, now) : undefined,
      role: index < ADMIN_COUNT ? RoleNames.ADMIN : founder ? RoleNames.MODERATOR : undefined,
    })
    members.push({
      id,
      gradidoId,
      communityUuid,
      name: fullName(firstName, lastName),
      createdAt,
      activeUntil: activeUntil(random, createdAt),
      accountState,
      referrerId,
      creationWeight: active ? random.heavyTail(ACTIVITY_SPREAD) : 0,
      sendWeight:
        active && random.chance(SENDER_SHARE)
          ? random.heavyTail(ACTIVITY_SPREAD) / SENDER_SHARE
          : 0,
      linkWeight:
        active && random.chance(LINK_CREATOR_SHARE)
          ? random.heavyTail(ACTIVITY_SPREAD) / LINK_CREATOR_SHARE
          : 0,
      popularity: activated ? random.heavyTail(1.5) : 0,
    })
  }
  return { users, members }
}

/** `count` members of another community, as a server knows them: without name and address. */
export function buildForeignMembers(
  random: SeedRandom,
  count: number,
  communityUuid: Uuid,
  start: Date,
  now: Date,
): UserInsert[] {
  return Array.from({ length: count }, (_, index) => ({
    foreign: true,
    accountState: AccountState.FOREIGN,
    communityUuid,
    gradidoId: Uuid.v4(),
    alias: `${random.pick(FIRST_NAMES).toLowerCase()}-${index + 1}`,
    createdAt: random.dateBetween(start, now),
  }))
}

/**
 * Draws members by popularity among the first `registered` ones: those registered by then, as
 * the ids follow the registration.
 */
export class PopularityPicker {
  private readonly cumulative: Float64Array

  constructor(private readonly members: ScaledMember[]) {
    this.cumulative = new Float64Array(members.length)
    let sum = 0
    members.forEach((member, index) => {
      sum += member.popularity
      this.cumulative[index] = sum
    })
  }

  /** A member other than `except`, or null when nobody among the first `registered` is drawn. */
  pick(random: SeedRandom, registered: number, except?: ScaledMember): ScaledMember | null {
    if (registered === 0) {
      return null
    }
    const total = this.cumulative[registered - 1]
    for (let attempt = 0; attempt < 5 && total > 0; attempt++) {
      const target = random.next() * total
      let low = 0
      let high = registered - 1
      while (low < high) {
        const middle = (low + high) >> 1
        if (this.cumulative[middle] > target) {
          high = middle
        } else {
          low = middle + 1
        }
      }
      const member = this.members[low]
      if (member !== except) {
        return member
      }
    }
    return null
  }
}
