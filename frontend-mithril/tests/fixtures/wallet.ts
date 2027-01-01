// AI-GENERATED — not an architecture reference
import type { Page } from '@playwright/test'
import { settled, type test } from './graphql'
import { bibi, signIn } from './session'

type Graphql = Parameters<Parameters<typeof test>[2]>[0]['graphql']

/**
 * What the old wallet asks as soon as a member is signed in, and the pages the specs of the
 * frame open: answered so that nothing but the frame is to be seen of it -- no window of the
 * first logins, no mark in the menu, an empty list where a page has one. The Mithril wallet
 * asks only what its frame draws.
 */
export const WALLET = {
  transactionList: {
    // named: the old wallet reads the balance through a fragment, which Apollo's cache matches
    // by the type the server names
    balance: {
      __typename: 'Balance',
      balance: '100',
      balanceGDT: 12.5,
      count: 0,
      linkCount: 0,
      openLinkCount: 0,
    },
    transactions: [],
  },
  thanksArrivals: [],
  // the Mithril wallet's: the balance alone
  balance: { __typename: 'Balance', balance: '100', balanceGDT: 12.5 },
  communityStatistics: { totalUsers: 5 },
  keptPicturePairs: [],
  keptPictures: [],
  favoriteList: [],
  newChatMessagesSince: {
    latestId: 0,
    unreadConversations: 0,
    unreadUncounted: 0,
    messages: [],
    hasMore: false,
    edited: [],
    editedCursor: '',
    reacted: [],
    reactedCursor: '',
    unreadTransfers: 0,
    latestUnreadTransferId: null,
    readUpTo: [],
  },
  supportTicketsMenu: { active: true, inProgress: 0, unfinished: 0 },
  countContributionsInProgress: 0,
  moderationWaiting: { creations: null, supportTickets: null },
  firstCreationStatus: {
    state: 'DONE',
    eligible: false,
    message: null,
    entries: [],
    skippedBefore: false,
    referrerAlias: null,
    functionTestsEnabled: false,
    testRunsLeft: null,
    isFirstCreationSigner: null,
  },
  eventMatchingArrival: null,
  aliasStatus: { changesLeft: 0, nextChangeAt: null, ownAliases: ['bibi'], aliasSettled: true },
  mapMemberCount: 0,
  // the overview
  showFriends: { referrerAlias: null, latestArrival: null },
  authenticateHumhubAutoLogin: '',
  // the contacts beside the transactions
  contactList: { contacts: [], count: 0 },
  // sending
  reachableCommunities: [],
  // the GDT list
  listGDTEntries: { status: 'ok', count: 0, gdtEntries: [], gdtSum: 0, timeUsed: 0 },
  // the information
  listContributionLinks: { links: [], count: 0 },
  searchAdminUsers: { userCount: 0, userList: [] },
  // the settings; the old wallet checks the user name its field holds
  thankYouCardSettings: null,
  checkUsername: true,
  thankYouCards: [],
  pendingEmailChange: null,
  // creating, the support and matching
  openCreations: [],
  creationGroups: [],
  suggestedCreationGroup: null,
  listMatchingEntries: [],
  // the matching asks who is signed in once more
  verifyLogin: bibi(),
  userLocation: { userLocation: null, communityLocation: null },
}

/** Signs `who` in and opens `address` (`overview` where the sign-in leads to). */
// a field of an answer that is an object, not a function or a Failure
const fieldOf = (answer: unknown, field: string) =>
  answer && typeof answer === 'object' && field in answer
    ? (answer as Record<string, unknown>)[field]
    : undefined

/**
 * What the old wallet asks for apart after the sign-in, the Mithril wallet reads off the
 * sign-in itself: taken from the same answers, so that a spec names each case once.
 */
const firstLoginWindowsOf = (answers: Record<string, unknown>) => ({
  aliasSettled: fieldOf(answers.aliasStatus, 'aliasSettled') !== false,
  eventMatchingArrival:
    typeof answers.eventMatchingArrival === 'string' ? answers.eventMatchingArrival : null,
  firstCreationEligible: fieldOf(answers.firstCreationStatus, 'eligible') === true,
})

export async function enterWallet(
  page: Page,
  graphql: Graphql,
  address: string,
  more: Record<string, unknown> = {},
  who = bibi(),
) {
  const answers: Record<string, unknown> = { ...WALLET, ...more }
  graphql.answer(answers)
  await page.goto('login')
  await signIn(page, graphql, { ...who, ...firstLoginWindowsOf(answers) })
  await page.waitForURL(/\/overview$/)
  if (address !== 'overview') {
    await page.goto(address)
  }
  // the frame is there once the page is drawn, and the page has asked for what it shows
  await page.getByTestId('navbar-item-username').first().waitFor({ state: 'attached' })
  await settled(page)
}
