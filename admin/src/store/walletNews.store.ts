// AI-GENERATED — not an architecture reference

import m from 'mithril'
import * as v from 'valibot'
import { supportIsTheirs } from '@/data/Moderator.logic'
import { NO_WALLET_NEWS, type WalletNews, walletNewsOf } from '@/data/WalletNews.logic'
import { walletNewsSchema } from '@/data/WalletNews.schema'
import { graphqlRequest, REVOKED } from '@/graphql/client'
import { moderatorWalletNews } from '@/graphql/moderatorWalletNews.graphql'
import { APP_BADGE_HIDDEN_INTERVAL_MS, appBadgeShown, showAppBadge } from '@/utils/appBadge'
import { readLiteToken } from '@/utils/liteToken'
import { adminStore } from './admin.store'
import { answerOpenCreations, followingOpenCreations } from './openCreations.store'
import { answerOpenSupportTickets, followingOpenSupportTickets } from './openSupportTickets.store'

/**
 * What waits for the moderator, asked by the bar: in their own wallet, for the number at their face
 * (Bernd, 16.11.2026), and what is open in their own groups, for the numbers at "Schöpfung" and
 * "Support" -- which so follow what arrives without a page change (Bernd, 08.12.2026). Asked every
 * fifteen seconds while the admin is in sight, at once when it comes back into sight -- the beat of
 * the wallet's chat. A page change asks nothing of its own: on a page the moderator works through
 * (open, read, confirm) the address does not change for a long time.
 *
 * In the window of the installed app the numbers of the bar stand on the app's icon, added up, as
 * those of the wallet's menu do (utils/appBadge). There the bar goes on asking once a minute while
 * the window is behind others or minimised: the icon tells whoever works in another program that
 * something arrived. In a tab it rests out of sight.
 *
 * ⛔ The questions are the admin's, not the moderator's (`background`): they keep the session's
 * clock where the moderator left it, so a session without a click of their own still ends. Then
 * the answer is the ended session, and the moderator's next click finds its end (graphql/client).
 * Where the device keeps the moderator signed in ("Angemeldet bleiben", utils/liteToken) the bar
 * goes on with that sign-in, for these numbers only, until a new session comes into auth-token
 * (Bernd, 08.12.2026: the icon is to tell of what arrives also after the hour). Where it does not,
 * or that sign-in ends too, the beat stops -- the number leaves the icon, the numbers in the bar
 * keep their last state. A sign-out in another window of the origin signs this admin out without
 * leaving the page (authToken.ts): with the token gone the number at the face and the one on the
 * icon go at once, an answer still on its way sets nothing, and the beat stops before it would ask
 * without one.
 *
 * One state for the admin, here in the module and not in adminStore: that one is kept in
 * localStorage, and these numbers are the moderator's of this moment.
 */
export const WALLET_NEWS_INTERVAL_MS = 15000

let news: WalletNews = NO_WALLET_NEWS
let running = false
let timer: ReturnType<typeof setTimeout> | undefined
// which start a question belongs to: an answer that lands after a stop is dropped
let generation = 0
// the start whose question is on its way, if any: never two of one start at once
let asking: number | null = null
// the session the server answered as over: the bar asks with the long-lived sign-in while
// auth-token holds it, and with the next one that comes in -- a sign-in, another window's renewal
let ended: string | null = null

// what the server answers where the session is over: ended or revoked, and without a token or
// for an account that is gone
const SESSION_OVER = [REVOKED, '401 Unauthorized']

/** The wallet's three marks together, while somebody is signed in; 0 before the first answer. */
export const walletNewsCount = () =>
  adminStore.token ? news.chat + news.support + news.contributions : 0

/**
 * The number on the app's icon: what the bar shows as numbers, added up -- at the face, at
 * "Schöpfung", and at "Support" where the support is theirs (K6) -- while the bar asks; none once
 * it stopped.
 */
export const appBadgeCount = () =>
  running && adminStore.token
    ? walletNewsCount() +
      adminStore.openCreations +
      (supportIsTheirs(adminStore.moderator) ? adminStore.openSupportTickets : 0)
    : 0

/** What the bar shows of the beat, in one string: a change of any of them is one. */
const shownNumbers = () =>
  `${walletNewsCount()}:${adminStore.openCreations}:${adminStore.openSupportTickets}`

const inSight = () => !document.hidden

const schedule = () => {
  clearTimeout(timer)
  timer = undefined
  if (!running) {
    return
  }
  if (inSight()) {
    timer = setTimeout(ask, WALLET_NEWS_INTERVAL_MS)
  } else if (appBadgeShown()) {
    timer = setTimeout(ask, APP_BADGE_HIDDEN_INTERVAL_MS)
  }
}

// the bar asks no more, and what it put on the icon goes
const end = () => {
  running = false
  showAppBadge(0)
}

const ask = async () => {
  clearTimeout(timer)
  if (!running || asking === generation || !(inSight() || appBadgeShown())) {
    return
  }
  const session = adminStore.token
  // after the session, the device's long-lived sign-in -- of this moderator, while auth-token
  // still names them (readLiteToken): a sign-out takes both
  const token =
    session && session !== ended ? session : readLiteToken(adminStore.moderator?.gradidoID)
  if (!token) {
    end()
    return
  }
  const mine = generation
  asking = mine
  // the pages' marks as the question goes out, taking none: a later question or save overtakes the
  // answer, and the answer -- which may hold no number -- overtakes none a page waits for
  const creationsAsked = followingOpenCreations()
  const supportAsked = followingOpenSupportTickets()
  const answer = await graphqlRequest(moderatorWalletNews, {}, { background: true, token })
  if (asking === mine) {
    asking = null
  }
  if (mine !== generation) {
    return
  }
  // signed out meanwhile, in another window: the answer is nobody's here any more -- its numbers
  // would write the admin's blob anew, for whoever signs in next on this device
  if (!adminStore.token) {
    end()
    return
  }
  if (!answer.success) {
    if (token === session && answer.error.messages.includes(REVOKED)) {
      // the session is over: asked again at once, with the long-lived sign-in where there is one
      ended = session
      ask()
      return
    }
    if (answer.error.messages.some((message) => SESSION_OVER.includes(message))) {
      // a new session came in while the question was on its way (another window): the answer was
      // the old sign-in's, and the new session is asked with at once
      if (adminStore.token !== session) {
        ask()
        return
      }
      end()
      return
    }
    schedule()
    return
  }
  const before = shownNumbers()
  const counted = v.parse(walletNewsSchema, answer.value)
  news = walletNewsOf(news, counted)
  // a number the server could not count, or that is not theirs, leaves the bar's as it is
  if (typeof counted.groupsOpen?.creations === 'number') {
    answerOpenCreations(creationsAsked, counted.groupsOpen.creations)
  }
  if (typeof counted.groupsOpen?.supportTickets === 'number') {
    answerOpenSupportTickets(supportAsked, counted.groupsOpen.supportTickets)
  }
  // on the icon also while the window is out of sight, where no redraw comes
  showAppBadge(appBadgeCount())
  if (shownNumbers() !== before) {
    m.redraw()
  }
  schedule()
}

const onVisibility = () => {
  if (inSight()) {
    ask()
  } else {
    schedule()
  }
}

/** Starts the beat for the moderator signed in (NavBar); a second start while it runs changes nothing. */
export const startWalletNews = () => {
  if (running) {
    return
  }
  running = true
  document.addEventListener('visibilitychange', onVisibility)
  ask()
}

/** Stops it and forgets the number: the bar is gone, and with it the moderator it was for. */
export const stopWalletNews = () => {
  generation += 1
  ended = null
  clearTimeout(timer)
  document.removeEventListener('visibilitychange', onVisibility)
  news = NO_WALLET_NEWS
  end()
}
