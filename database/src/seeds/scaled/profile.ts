// AI-GENERATED — not an architecture reference
// The shape of seed size S. Every ratio is taken from production (counts and distributions only,
// read on 2026-12-18 with database/src/seeds/production-stats.sql): 6 040 members, 525 of them
// active in the last 12 months. S keeps those ratios per active member and scales the members.

/** Members of S; they register evenly over the years, so the community grows linearly. */
export const MEMBER_COUNT = 100_000
export const YEARS = 10
/**
 * Share of the members who ever create or send. Of them, the triers stop after up to
 * TRIER_MONTHS (production: 41 % of those who ever created did it once or twice), the others
 * stay STAYER_YEARS on average. Together about a fifth of the members is active in the last
 * year (production: 525 of 6 040), and S reaches a million bookings.
 */
export const ACTIVE_SHARE = 0.65
export const TRIER_SHARE = 0.35
export const TRIER_MONTHS = 3
export const STAYER_YEARS = 5
/** The first members, there from the start: they confirm the creations of the others. */
export const MODERATOR_COUNT = 300
export const ADMIN_COUNT = 3

/**
 * Members who can sign in (password SEED_USER_PASSWORD): the founders and every LOGIN_EVERY-th.
 * A derivation costs about 200 ms, so a password for all 100 000 would take over half an hour.
 */
export const LOGIN_EVERY = 50
/**
 * Per active member and year: 3 545 confirmed creations and 556 sends by 525 active members.
 * Creations are drawn more often than the 6.8 production confirms: the monthly limit drops
 * about a quarter of the drawn ones of the busiest members (measured on a run of S).
 */
export const CREATIONS_PER_YEAR = 9
export const SENDS_PER_YEAR = 1.06
/** 0.74 transaction links per send. */
export const LINKS_PER_YEAR = 0.78
/** Of the active members, the share that ever sends, and that ever creates a link. */
export const SENDER_SHARE = 0.45
export const LINK_CREATOR_SHARE = 0.35
/** How unevenly the activity is spread over the members (sigma of a log-normal weight). */
export const ACTIVITY_SPREAD = 1.1

/** A member's creations of one month together, in GDD (MAX_CREATION_AMOUNT). */
export const MONTHLY_CREATION_LIMIT = 1000
/** Contributions filed in the last days stay open, so the moderation lists have work. */
export const OPEN_CONTRIBUTION_DAYS = 7

/** [from GDD, to GDD, weight] */
export type AmountTable = readonly (readonly [number, number, number])[]
export const CREATION_AMOUNTS: AmountTable = [
  [1, 10, 0.8],
  [10, 50, 21.9],
  [50, 100, 17.5],
  [100, 500, 26.6],
  [500, 1000, 6.0],
  [1000, 1000, 27.2],
]
export const SEND_AMOUNTS: AmountTable = [
  [0.1, 1, 0.5],
  [1, 10, 5.0],
  [10, 50, 31.6],
  [50, 100, 22.0],
  [100, 500, 32.4],
  [500, 1000, 4.8],
  [1000, 2000, 3.7],
]
export const LINK_AMOUNTS: AmountTable = [
  [1, 10, 3.0],
  [10, 50, 33.5],
  [50, 100, 27.2],
  [100, 500, 31.8],
  [500, 1000, 2.9],
  [1000, 2000, 1.5],
]

/** What becomes of a contribution that is not open any more. */
export const CONTRIBUTION_OUTCOMES = [
  ['CONFIRMED', 95.6],
  ['DELETED', 2.5],
  ['DENIED', 0.15],
] as const
/** Contributions a moderator filed for the member, and contributions over a contribution link. */
export const ADMIN_CONTRIBUTION_SHARE = 0.138
export const LINK_CONTRIBUTION_SHARE = 0.024
/**
 * Creation groups, how many a creating member has on their list, and how many of those a
 * contribution goes to. GROUP_SIZE_SPREAD: how unevenly the members are spread over the groups.
 * shortcut: assumed, production-stats.sql counts them but the numbers were not read yet; take the
 * production ratios once they are.
 */
export const CREATION_GROUP_COUNT = 50
export const CREATION_GROUPS_PER_MEMBER = [
  [0, 50],
  [1, 35],
  [2, 10],
  [3, 5],
] as const
export const CREATION_GROUPS_PER_CONTRIBUTION = [
  [0, 10],
  [1, 80],
  [2, 10],
] as const
export const GROUP_SIZE_SPREAD = 1
/** Days a contribution is filed after the day it is for, at most (18 on average). */
export const CONTRIBUTION_LATE_DAYS = 36

/** Messages on one contribution: 0.25 per contribution. */
export const MESSAGES_PER_CONTRIBUTION = [
  [0, 87.3],
  [1, 6.6],
  [2, 3.1],
  [4, 2.7],
  [8, 0.4],
] as const
/** [type, written by a moderator, written by a language model, weight] */
export const MESSAGE_KINDS = [
  ['DIALOG', true, false, 52.0],
  ['DIALOG', false, false, 20.5],
  ['DIALOG', true, true, 2.0],
  ['HISTORY', false, false, 14.3],
  ['HISTORY', true, false, 6.5],
  ['MODERATOR', true, false, 4.7],
] as const

/**
 * Share of the received transfers the recipient reacts to, emoji drawn evenly from the wallet's.
 * shortcut: assumed, production-stats.sql counts transaction_reactions but S was not measured
 * against it yet; take the production ratio once it is read.
 */
export const REACTION_SHARE = 0.25

/** Transaction links: 42 % redeemed, 13 % deleted, the rest runs out (or is still open). */
export const LINK_REDEEMED_SHARE = 0.42
export const LINK_DELETED_SHARE = 0.132

/**
 * The local members.
 * shortcut: PARTLY_ACTIVATED_GUARANTOR is assumed, it fills up what the measured ones leave open;
 * take the production ratio once it is read.
 */
export const ACCOUNT_STATES = [
  ['REGISTERED', 11.7],
  ['ACTIVATED', 85.6],
  ['DELETED', 2.2],
  ['PARTLY_ACTIVATED_GUARANTOR', 0.5],
] as const
/** How long after the registration a member confirms their address and is activated. */
export const ACTIVATION_DELAY_MS = 600_000
/**
 * Members of another community, on top of the local ones and per local member.
 * shortcut: assumed, take the production ratio once it is read.
 */
export const FOREIGN_MEMBER_SHARE = 0.01
export const LANGUAGES = [
  ['de', 96.6],
  ['en', 2.8],
  ['fr', 0.3],
  ['nl', 0.13],
  ['es', 0.11],
] as const

/** Events besides the ones each action writes, per contribution (logins dominate the table). */
export const LOGINS_PER_CONTRIBUTION = 1.8
export const LOGOUTS_PER_CONTRIBUTION = 0.55
export const INFO_UPDATES_PER_CONTRIBUTION = 0.5
export const CONTRIBUTION_UPDATES_BY_MEMBER = 0.037
export const CONTRIBUTION_UPDATES_BY_MODERATOR = 0.1

/** The chat is new: S gives it one year, at today's rate (650 messages a month for 525). */
export const CHAT_MONTHS = 12
export const CONVERSATIONS_PER_ACTIVE = 1.8
export const GROUP_CONVERSATION_SHARE = 0.03
/** Messages per conversation over a year, mean ≈ 8.6. */
export const MESSAGES_PER_CONVERSATION = [
  [1, 1, 40],
  [2, 2, 15],
  [3, 5, 20],
  [6, 10, 10],
  [11, 20, 7],
  [21, 50, 5],
  [51, 100, 2],
  [101, 300, 1],
] as const

/** Members who mark others as favourites (95 hearts among 6 171 members). */
export const FAVORITE_GIVER_SHARE = 0.005
export const FAVORITES_PER_GIVER = 4
