import { START_LOCATION } from 'vue-router'
import { verifyLogin } from '../graphql/queries'
import { clearApolloCache } from '../plugins/apolloCache'
import { useEntryDraft } from '../composables/useEntryDraft'
import { mayFind } from '../utils/matchingPosition'
import { holdChatText, takeChatReturn } from '../utils/chatReturn'
import {
  eventMatchingEntryDraft,
  eventMatchingEntryToKeep,
  readEventMatchingLink,
} from '../utils/eventMatchingLink'
import { safeWalletPath } from '../utils/safeWalletPath'
import { takeHandedOverToken } from '../utils/authToken'
import { readLiteToken } from '../utils/liteToken'
import { confirmPassword } from '../composables/usePasswordConfirmation'
import CONFIG from '../config'

/**
 * Whether the session of the hour still runs: a token, and more than five seconds before it
 * ends. `tokenTime` is when the session ends by this device's clock, in seconds (`setToken` in
 * useWalletStore.js). It alone reaches everything; the long-lived sign-in does not
 * (apolloProvider.js, usePasswordConfirmation).
 */
export const hourRuns = (state) =>
  Boolean(state.token) && Boolean(state.tokenTime) && state.tokenTime * 1000 - Date.now() > 5000

/**
 * Whether the member is signed in: the session of the hour runs, or the device keeps them
 * signed in ("Angemeldet bleiben", utils/liteToken.js). Whatever asks whether somebody is
 * signed in asks this: the guards, the redeem page (pages/TransactionLink.tsx), the language
 * switch before it saves a language to the account (LanguageSwitch2.tsx).
 */
export const sessionRuns = (state) => hourRuns(state) || Boolean(readLiteToken(state.gradidoID))

/** Whether a route is the overview, however its address was written (the record decides). */
const isOverview = (to) => to.matched[to.matched.length - 1]?.path === '/overview'

/**
 * The conversation with `partner` in the contact window, the way the mail's reply opens it (P4c)
 * -- or a group's window, the way the group's mails open it (`?group=`, P5).
 */
const conversationWith = (partner) => ({
  path: '/contacts',
  query: partner.groupUuid
    ? { group: partner.groupUuid }
    : partner.communityUuid
      ? { with: partner.gradidoID, community: partner.communityUuid }
      : { with: partner.gradidoID },
})

const addNavigationGuards = (router, store, apollo) => {
  // store token on authenticate
  //
  // ⭐ And go on to the page named in `redirect`, where there is one -- written for somebody who
  // arrives from outside with a sign-in that is running: the admin interface opens the wallet's
  // map in a window of its own that way, on the member whose pin was pressed
  // (`/authenticate?token=…&redirect=/matching/karte?with=…&community=…`). Without it, to the
  // overview as ever. Only an address inside this wallet is followed (safeWalletPath); anything
  // else ends on the overview too. The page named is entered like any other: every guard below
  // runs for it, so the map still asks for both of the member's own answers.
  //
  // ⛔ Handed to `next` as the string it is. vue-router reads a query only out of `query` when
  // it is given an object, so `next({ path: '/x?y=z' })` arrives without the query -- the map
  // would open on nobody.
  //
  // Where the token is not accepted -- the admin interface was left open past the end of its
  // session -- the page named is gone to all the same: it asks for the sign-in itself and
  // keeps the address for afterwards, like any link into the wallet that is opened without a
  // sign-in. Without a page named, this guard does what it did before.
  //
  // ⛔ The token comes out of localStorage where the admin interface shares this origin, and
  // out of the address only where it does not (utils/authToken.js): on a deployment, a link with
  // `?token=` signs nobody in.
  router.beforeEach(async (to, from, next) => {
    const token =
      to.path === '/authenticate'
        ? takeHandedOverToken(to.query.token, CONFIG.ADMIN_AUTH_URL)
        : null
    if (token) {
      const page = safeWalletPath(to.query.redirect)
      // Another account may have been signed in here without logging out. Queries that
      // take no variables share one cache key, so they would answer from that account's
      // cache until the network catches up.
      await clearApolloCache()
      store.setToken(token)
      await apollo
        .query({
          query: verifyLogin,
          fetchPolicy: 'network-only',
        })
        .then((result) => {
          // The picture and its visibility switch are part of the login action now -- both
          // answers carry them, so dispatching one is enough and the two commits that
          // used to stand here would only write the same values again.
          store.login(result.data.verifyLogin)
          // The address is not: no login answer selects it. This is what makes the
          // settings page tell the truth after an address change, because the store's copy
          // is only ever written where somebody holds a fresh answer from the server, and
          // this guard is the one place a member passes through regularly without signing
          // in again. Without it the page shows the address of the last sign-in until the
          // next one - a reload does not help, because the store is persisted.
          store.setEmail(result.data.verifyLogin.emailContact?.email ?? '')
          next(page ?? { path: '/overview' })
        })
        .catch(() => {
          store.logout()
          if (page) {
            next(page)
          } else {
            next()
          }
        })
    } else {
      next()
    }
  })

  // A wallet that starts while its session still runs does not ask for the sign-in again. On an
  // iPhone's home screen the wallet starts over whenever iOS wants its memory for another app --
  // SwissTransfer's for an upload, Jitsi's for a call -- and it came back on the sign-in form
  // with the session still running (Bernd, 26. and 27.09.2026). So a start on the sign-in page,
  // or on `/`, which leads there, goes on at once: with a redeem code to its link, as the sign-in
  // itself does (Login.vue), otherwise to the overview. Not to `redirectPath`: it is written for
  // somebody signed out, so with a session running it can only be left over from before.
  //
  // ⛔ Only when the wallet STARTS there (a new start, a reload, an address from outside). A way
  // into the sign-in page from inside the running wallet keeps the form, so signing in over an
  // open session stays possible -- after a registration on a phone where somebody is still
  // signed in, its "Sign in" leads to the form, and Login.vue clears the cache for exactly that.
  // And not with `?project=`: that page signs in FOR a project and hands the member over to it,
  // which going on would skip.
  //
  // ⭐ And back into the conversation (Bernd, 27.09.2026: "not in the dialog thread any more"):
  // where a thread was open as the wallet went out of sight and did not come back, the start on
  // the sign-in page, on `/` or on the overview -- where iOS starts the app from the home screen
  // -- opens that conversation again (utils/chatReturn). The note serves the one start after it,
  // whatever that start becomes, so it is taken first: without a running session the member signs
  // in anew, and a conversation from before is nowhere to come back to. The words not sent yet go
  // to that conversation's field in memory, and only where the start opens it -- never through
  // the address, which the browser keeps in its history.
  router.beforeEach((to, from, next) => {
    if (from !== START_LOCATION) return next()
    const back = takeChatReturn(store.gradidoID)
    if (to.query.project || !sessionRuns(store)) return next()
    if (to.name === 'Login' && to.params.code) {
      return next({ name: 'Redeem', params: { code: to.params.code }, query: to.query })
    }
    if (to.name !== 'Login' && !isOverview(to)) return next()
    if (back) {
      holdChatText(back)
      return next(conversationWith(back))
    }
    return to.name === 'Login' ? next({ path: '/overview' }) : next()
  })

  // ⭐ The link of project matching, `/project?interest=…` or `/event?…`, the address of the
  // first ones (utils/eventMatchingLink): a host hands it to the people of a project, and it
  // offers whoever opens it one entry for the matching -- "I love ‹interest›". What becomes of
  // it depends on who opens it:
  //
  // - No sentence in it: no event link. On to the sign-in page, without a word.
  // - A session runs: on to the member's entries at once, where the entry is made without a
  //   form (pages/Matching.vue takes it, once; KA-014) -- or nothing happens, where the member
  //   has it already.
  // - Nobody signed in: the store keeps the entry for an hour, and the page says what the link
  //   offers and leads on to the registration and the sign-in (pages/EventMatchingLanding.tsx).
  //   A sign-in on the sign-in page within that hour makes the entry the same way (Login.vue).
  //
  // A session that has run out counts as nobody, and is put away first, as before a page that
  // asks for a sign-in (below). Left in the store, the old token would be signed out by the
  // next such page -- the overview a bookmark opens -- and that sign-out takes what is kept
  // here with it: the member would sign in and find nothing of the link.
  //
  // ⛔ The entry is made only where the wallet STARTS on the link -- a tap on it in a mail, a QR
  // code, the address typed. A session can also come back to the link by the browser's back
  // button: whoever saw the page signed out, went on to the sign-in and signed in has it one
  // step behind the entries. That step must not offer the entry again, and it must not stay in
  // the way either: it is replaced by the entries, so
  // the step after it leads out. It stays a step within the document after a reload on the
  // entries, too: the browser hands it to the wallet and loads nothing (measured in the built
  // wallet, 13.10.2026). (A way to the link from inside the running wallet would be read as
  // coming back as well; there is none.)
  //
  // `force`, because that step back usually comes FROM the entries: vue-router drops a
  // navigation to the page it stands on as a duplicate, and the address bar would keep the
  // link while the entries are shown.
  //
  // Read off the route's name, not off the address: every spelling of it that reaches the
  // page carries the name.
  router.beforeEach(async (to, from, next) => {
    if (to.name !== 'EventMatchingLanding') return next()
    const entry = readEventMatchingLink(to.query)
    if (!entry) return next({ path: '/login' })
    if (!sessionRuns(store)) {
      if (store.token) {
        try {
          await store.logout()
        } catch {
          // The sign-in is gone already; what failed was housekeeping.
        }
      }
      store.setEventMatchingEntry(eventMatchingEntryToKeep(entry))
      // The link is the visitor's latest wish for after a sign-in. A page that waited there
      // from an earlier visit (`redirectPath`, written below for somebody signed out) is older
      // and goes; one asked for after this is younger, and the link's entry goes (Login.vue).
      store.setRedirectPath('/overview')
      return next()
    }
    if (from !== START_LOCATION) {
      return next({ path: '/matching/entries', replace: true, force: true })
    }
    useEntryDraft().put(eventMatchingEntryDraft(entry))
    return next({ path: '/matching/entries' })
  })

  // handle authentication
  //
  // ⭐ A sign-in that has run out is no sign-in (Bernd, 28.09.2026: the reply button of a mail
  // should lead into the conversation for every member). Only the token's presence used to be
  // asked here, so a wallet closed more than a session ago opened the page with the old token:
  // its first questions came back 403.13, and the logout behind them (apolloProvider.js) set
  // the way back to the overview -- after signing in, the member stood on the overview, and the
  // link they came with was gone. So the old sign-in is put away here first, as that logout
  // does, and the link waits at the form like that of anybody signed out. The logout comes
  // first because it sets the way back to the overview itself.
  router.beforeEach(async (to, from, next) => {
    if (to.meta.requiresAuth && !sessionRuns(store)) {
      // The logout takes the token in its first commit. What can fail after that is clearing up
      // -- storage refused in a private window, the cache -- and that must neither keep the
      // member from the form nor lose the link: both go on either way.
      if (store.token) {
        try {
          await store.logout()
        } catch {
          // The sign-in is gone already; what failed was housekeeping.
        }
      }
      // fullPath, not path: it carries the query and the hash, and both are what a link
      // out of an e-mail is made of. The receipt blocks a card with ?block=<id>, the
      // reply button opens the send form in e-mail mode with ?art=email, and the
      // contribution mails jump to one entry with #contributionListItem-<id>. Whoever
      // clicks such a link is almost always signed out, so this is the normal path for
      // them, not the edge case - with `path` every one of those wishes was dropped at
      // the login and the person landed on the right page with the wish gone.
      store.setRedirectPath(to.fullPath)
      next({ path: '/login' })
    } else {
      next()
    }
  })

  // "Angemeldet bleiben": after the hour every page of the settings asks for the password first
  // (Bernd, 05.12.2026: "insgesamt einheitlicher und übersichtlicher"). One rule instead of a
  // page that asks here and a line that stays empty there -- and name, visibility on the map and
  // the like are not for whoever holds the device. The password brings the session of the hour
  // back, so the settings stay open for that hour without another question. What lies outside
  // them stays on the long-lived sign-in: the eye over the balance, the language switch.
  //
  // Refused, the member stays where they were.
  //
  // ⛔ Except where the wallet STARTS on the page -- a reload, a bookmark, a link out of a mail
  // (the receipt's `?block=`), a start from the home screen: there it must not wait for the
  // answer. The wallet mounts only once its first navigation is done (main.js), and the window
  // with it (App.tsx), so a guard waiting here would wait forever on an empty page (coderabbit on
  // #4356). The start goes on to the overview at once; the window opens once the wallet stands,
  // and the page asked for follows the password, with its query. Refused, the overview stays.
  //
  // Read off the route record's flag, which every settings page carries (routes.js).
  router.beforeEach(async (to, from, next) => {
    if (!to.meta.settingsChrome || hourRuns(store) || !sessionRuns(store)) return next()
    if (from === START_LOCATION) {
      router.isReady().then(async () => {
        if (await confirmPassword()) {
          await router.push(to.fullPath)
        }
      })
      return next({ path: '/overview' })
    }
    if (await confirmPassword()) return next()
    return next(false)
  })

  // ES-021: a project account does not create, so the whole creation area is gone for it --
  // from the menu (Sidebar.tsx) and, here, from the address bar. The backend refuses the
  // calls behind that page either way (RESTRICTED_FOR_PROJECT_ACCOUNT); this only spares
  // the member a page of error toasts. `=== false`, not a falsy check: null is "not known",
  // and for not-known the answer is the one every existing account has.
  router.beforeEach((to, from, next) => {
    if (to.path.startsWith('/contributions') && store.creationAllowed === false) {
      next({ path: '/overview' })
    } else {
      next()
    }
  })

  // ⭐ The find map needs BOTH answers: a position is set AND it may travel to the GMS.
  // Without them there is nothing to draw and nothing to search from, so the address, a
  // bookmark and the back button all end where both answers are given. The page itself
  // used to be the only lock, and it asked the wrong question -- see mayFind.
  //
  // Read off the route record, not off the address: vue-router matches non-strictly and
  // case-insensitively while leaving `to.path` as it was typed, so `/matching/karte/` and
  // `/Matching/Karte` open the map and would slip past a string comparison. It covers the
  // list too -- the list is a LOOK of this same page (`pref.gms.map.mode`), not an address
  // of its own. /matching/position carries no flag, so it is never gated: it is where both
  // answers are given.
  router.beforeEach((to, from, next) => {
    if (to.meta.requiresFindable && !mayFind(store)) {
      next({ path: '/matching/position' })
    } else {
      next()
    }
  })
}

export default addNavigationGuards
