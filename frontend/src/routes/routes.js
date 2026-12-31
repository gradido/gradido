import { NotFoundPage } from '@/pages/NotFoundPage'
import CONFIG from '@/config'
import { supportTicketsInProgress } from '@/composables/useSupportTicketsMenu'
import { useWalletStore } from '@/store/useWalletStore'

// The new matching ships dark. Without MATCHING_ACTIVE its routes are never
// registered at all, so /matching falls through to the catch-all and shows "not
// found" instead of opening a page the instance does not offer. Hiding only the
// menu entry would leave the pages reachable by typing the address.
// Order matters in here: /matching/karte has to stay ahead of /matching/:tab,
// or the map would be swallowed as a fourth tab.
const matchingRoutes = CONFIG.MATCHING_ACTIVE
  ? [
      {
        path: '/matching',
        component: () => import('@/pages/Matching').then((page) => page.Matching),
        meta: {
          requiresAuth: true,
          pageTitle: 'matching',
        },
        redirect: () => {
          return { path: '/matching/entries' }
        },
      },
      {
        // Ahead of /matching/:tab so the map is a place of its own rather than a
        // fourth tab: it is where you go looking, and it wants the whole canvas.
        path: '/matching/karte',
        component: () => import('@/pages/MatchingMap').then((page) => page.MatchingMap),
        meta: {
          requiresAuth: true,
          pageTitle: 'matching',
          // This route brings its own head, so the layout drops the navbar, the page
          // heading and the content header. On a phone it drops everything and the
          // map takes the screen; on desktop the menu stays and the logo moves under
          // it, because the navbar it used to live in is gone.
          bareChrome: true,
          // ⛔ And NO right-hand column, which is the line this whole record was missing.
          // `/matching/:tab` next door carries `rightSide: 'matching'`; the map does not,
          // and until 27.08.2026 there was no way to say so: the panel was looked up by the
          // first path segment, and both routes are `matching`. So the page that exists to
          // give the map the whole canvas handed a quarter of it to the matching panel on
          // every desktop screen. Two neighbouring routes that must differ is exactly what a
          // section-keyed table cannot express -- and why this now lives on the record.
          rightSide: null,
          // ⭐ Both answers or neither: a position set AND permission to be found. The
          // guard that enforces it reads this flag rather than comparing the address,
          // for the reason written three lines up -- a per-route fact belongs on the
          // route record. It is also the only form that holds: vue-router matches this
          // record non-strictly and case-insensitively, so `/matching/karte/` and
          // `/Matching/Karte` arrive here with `to.path` unchanged and would walk
          // straight past a string comparison. `meta` comes from the matched record, so
          // every spelling that reaches this page carries it.
          requiresFindable: true,
        },
      },
      {
        // The matching of another member of this community, for an administrator to look at: the
        // map, laid out as its own route above. It asks nothing of the one who looks -- they need
        // not be findable themselves --, and who may open it the server decides.
        // By the number of a support request it is the one of whoever filed it, with their leave.
        path: '/matching/member/:gradidoID',
        alias: '/matching/support/:supportTicketId',
        component: () => import('@/pages/MemberMatching').then((page) => page.MemberMatching),
        meta: {
          requiresAuth: true,
          pageTitle: 'matching',
          bareChrome: true,
          rightSide: null,
        },
      },
      {
        path: '/matching/:tab',
        component: () => import('@/pages/Matching').then((page) => page.Matching),
        meta: {
          requiresAuth: true,
          pageTitle: 'matching',
          rightSide: 'matching',
        },
      },
    ]
  : []

// Project matching ("Projekt-Matching"; in the code it keeps its first name, event matching,
// which reaches into the database and the API): the page on which a host builds the link that
// puts their project into the accounts of its people as a first matching entry. Public, because
// a host needs no account for it, and in the layout of the sign-in pages, whose footer links to
// it. Its first address leads on to this one, for whoever kept it in a bookmark or a mail, and
// so does the German spelling, which is what the page's German name makes people type.
//
// Registered only with MATCHING_ACTIVE, for the reason given above: the link it builds ends
// in a matching entry, so on an instance without matching the page would build links that
// lead nowhere. The footer link hangs on the same flag (AuthFooter.tsx).
//
// And the entrance of such a link, `community-host/project?interest=…`: it offers whoever opens
// it one entry for the matching. Public for the same reason as the Gradido address -- it
// arrives out of a mail or off a slide, in a browser that is mostly not signed in. What the
// link says is read by a guard (routes/guards.js, by the name of this record): with a session
// running it leads on to the member's entries and this page is never shown. ⛔ The path and
// the names of its parameters are a promise (utils/eventMatchingLink): a link that stands in a
// mail has to work for good. So `/event`, the address the first links went out with, stays this
// same page beside the new one, with its name and its meta, and is never taken away.
//
// queryStaysBehind: the query of that address is what the link offers, in somebody else's
// words. The links of the bar above the page -- "register", "sign in" -- hand a page's query on
// to the next (useAuthLinks); from there they must not. Whatever else stands in such an
// address, a `referrer` or a `guarantor`, is not the link's to say either.
const eventMatchingRoutes = CONFIG.MATCHING_ACTIVE
  ? [
      {
        path: '/project-matching',
        component: () =>
          import('@/pages/EventMatchingBuilder').then((page) => page.EventMatchingBuilder),
      },
      {
        path: '/event-matching',
        redirect: '/project-matching',
      },
      {
        path: '/projekt-matching',
        redirect: '/project-matching',
      },
      {
        name: 'EventMatchingLanding',
        path: '/project',
        alias: '/event',
        component: () =>
          import('@/pages/EventMatchingLanding').then((page) => page.EventMatchingLanding),
        meta: { queryStaysBehind: true },
      },
    ]
  : []

const settingsRoutes = [
  {
    path: '/settings',
    component: () => import('@/pages/settings/Index').then((page) => page.SettingsIndex),
    meta: { requiresAuth: true, settingsChrome: true, pageTitle: 'settings' },
  },
  {
    path: '/settings/account',
    component: () => import('@/pages/settings/Account').then((page) => page.Account),
    meta: { requiresAuth: true, settingsChrome: true, pageTitle: 'settings' },
  },
  {
    path: '/settings/appearance',
    component: () => import('@/pages/settings/Appearance').then((page) => page.Appearance),
    meta: { requiresAuth: true, settingsChrome: true, pageTitle: 'settings' },
  },
  {
    path: '/settings/gradido-card',
    component: () => import('@/pages/settings/GradidoCard').then((page) => page.GradidoCard),
    meta: { requiresAuth: true, settingsChrome: true, pageTitle: 'settings' },
  },
  {
    path: '/settings/thank-you-card',
    component: () => import('@/pages/settings/ThankYouCard').then((page) => page.ThankYouCard),
    meta: { requiresAuth: true, settingsChrome: true, pageTitle: 'settings' },
  },
  {
    path: '/settings/visibility',
    component: () => import('@/pages/settings/Visibility').then((page) => page.Visibility),
    meta: { requiresAuth: true, settingsChrome: true, pageTitle: 'settings' },
  },
  {
    path: '/settings/notifications',
    component: () => import('@/pages/settings/Notifications').then((page) => page.Notifications),
    meta: { requiresAuth: true, settingsChrome: true, pageTitle: 'settings' },
  },
  // ES-014, the function-test area. ⚠️ Registered unconditionally, unlike the circles below
  // it, and the difference is not a slip: GMS_ACTIVE is baked into the bundle at build time
  // and can be read while this list is being built, whereas whether this server offers
  // function tests is an answer from the server (firstCreationStatus.functionTestsEnabled)
  // that arrives long afterwards. So the page itself is what turns anybody else away, and
  // the mutation behind it holds against a bare API call whatever the wallet shows.
  {
    path: '/settings/function-tests',
    component: () => import('@/pages/settings/FunctionTests').then((page) => page.FunctionTests),
    meta: { requiresAuth: true, settingsChrome: true, pageTitle: 'settings' },
  },
  // The circles exist only where HumHub is switched on -- otherwise the page would stand empty
  // and still be reachable by typing the address. Same reason the matching routes above are
  // not registered without their flag. (The old GMS member search shared this area until it
  // was taken out; its settings are the matching's now.)
  ...(CONFIG.HUMHUB_ACTIVE
    ? [
        {
          path: '/settings/communities',
          component: () => import('@/pages/settings/Communities').then((page) => page.Communities),
          meta: { requiresAuth: true, settingsChrome: true, pageTitle: 'settings' },
        },
      ]
    : []),
  // The old address, and the only settings address that resolves in EVERY configuration --
  // which is why the news entries point here rather than at the area itself. Where HumHub is
  // not switched on the circles area is not registered at all, so a redirect straight to it
  // would land on "not found"; before this rebuild the same link opened the settings.
  {
    path: '/settings/extern',
    redirect: () => ({
      path: CONFIG.HUMHUB_ACTIVE ? '/settings/communities' : '/settings',
    }),
  },
]

const routes = [
  {
    path: '/authenticate',
  },
  {
    path: '/',
    redirect: (to) => {
      return { path: '/login' }
    },
  },
  {
    path: '/overview',
    component: () => import('@/pages/Overview').then((page) => page.Overview),
    meta: {
      requiresAuth: true,
      pageTitle: 'overview',
      // ⛔ A column with two positions, not a fixed panel (KF-009). Declared here rather
      // than in a table somewhere else, because only the route knows -- see the note over
      // `rightSidePanel` in DashboardLayout. A member showing somebody their QR code was
      // showing their last bookings with it; that is the reason the card and scanner pages
      // carry no column at all, and it belongs on the routes that do NOT carry this line as
      // much as on the three that do.
      rightSide: 'bookings-or-contacts',
      // What the switch stands on before anybody has touched it. Bookings here: this is the
      // page somebody opens to see where they stand, and the last bookings are that answer.
      // A member's own choice, remembered per device, wins over this (useRightSidePref).
      rightSideDefault: 'bookings',
      // The layout asks the server again for the balance and the newest bookings when a
      // member opens this page. Here rather than in a table inside the layout, for the
      // reason the note above gives: only the route knows, and a route added later carries
      // its own answer.
      refreshBalance: true,
    },
  },
  {
    // userIdentifier can be username, email or gradidoID
    // communityIdentifier can be community name or community UUID
    path: '/send/:communityIdentifier?/:userIdentifier?',
    component: () => import('@/pages/Send').then((page) => page.Send),
    name: 'Send',
    props: true,
    meta: {
      requiresAuth: true,
      pageTitle: 'send',
      rightSide: 'bookings-or-contacts',
      // Contacts by default here: this is the page where one is looking for a person, and
      // the column answers exactly that question (KF-009).
      rightSideDefault: 'contacts',
      // ⛔ Names the panel the PHONE carries here, and it is not the switch's answer: the
      // switch lives in the desktop column, so a choice made on a wide screen must not be
      // able to take the strip away from a narrow one (BAU-11, KF-009). A strip of
      // favourites over the send form is a shortcut into the field right beneath it; over
      // the overview or the booking list it would be a shortcut to nowhere, which is why
      // only this route says it.
      rightSideMobile: 'contacts',
      // ⛔ NO `refreshBalance`, and the reason is a measurement that contradicts the plan
      // this was built from (BAU-10c). The worry was that the column beside /send would
      // stand empty in the bookings position -- but the layout's query runs at MOUNT, so it
      // never is. What the line DID do was arm the layout's route watch on /send: every
      // navigation into the page -- including the contact window's send buttons over this
      // very column, which push /send/<community>/<member> -- cost a booking query whose
      // twelve rows nothing then drew.
    },
  },
  // {
  //   path: '/profile',
  //   component: () => import('@/pages/Profile'),
  //   meta: {
  //     requiresAuth: true,
  //   },
  // },
  {
    // A page of its own rather than a panel over whatever is open: at a till this is worked
    // with for minutes at a time, the keypad wants the whole width, and the back button then
    // does what somebody expects without any handling of ours.
    path: '/calculator',
    component: () => import('@/pages/Calculator').then((page) => page.Calculator),
    meta: {
      requiresAuth: true,
      // On a phone the page brings its own head (back arrow, gear), the wallet chrome goes
      // entirely and the keypad gets the screen -- the translucent navbar sat exactly over
      // the total otherwise. On the desk it is a page inside the wallet like the scanner
      // and the member's own codes (Bernd, 08.10.2026), with two differences:
      //
      // - No `pageTitle`, so the breadcrumb prints no heading. One sees that it is a
      //   calculator, and the keypad needs the height.
      // - `contentAtHeading`: the page starts where the heading would have stood, level
      //   with the four tools, instead of under the heading's row. With both, the whole
      //   calculator fits on the screen. See DashboardLayout.
      bareChrome: 'phone',
      contentAtHeading: true,
    },
  },
  {
    // The scanner is a tool of its own, not only the calculator's second half: it reads
    // every Gradido code — thank-you card, cheque, Gradido card — including those of
    // OTHER communities (federation; foreign ones go through a confirmation card).
    // A page rather than an overlay for the calculator's reasons: deep-linkable, and the
    // back button does what somebody expects without any handling of ours.
    path: '/scan',
    component: () => import('@/pages/Scanner').then((page) => page.Scanner),
    meta: {
      requiresAuth: true,
      pageTitle: 'scanner',
      // On a phone like the calculator: the page brings its own head (back arrow, title),
      // the wallet chrome goes entirely and the viewfinder gets the screen. On the desk it
      // is an ordinary page inside the wallet, like the member's own codes below.
      bareChrome: 'phone',
    },
  },
  {
    // The other half of the scanner: showing a code instead of reading one. Two routes
    // rather than one page with a switch, because the two are reached by two symbols --
    // and a symbol that leads to a chooser is not a shortcut any more.
    path: '/my-gradido-card',
    component: () => import('@/pages/MyGradidoCard').then((page) => page.MyGradidoCard),
    meta: {
      requiresAuth: true,
      pageTitle: 'my-gradido-card',
      // On a phone like the scanner: the page brings its own head, and the code needs the
      // width that the wallet chrome would otherwise take. Not on the desk -- there is room
      // for both, and a page without navbar, tools and heading looked as if it had left
      // the wallet (Bernd, 08.10.2026). See `bareChrome` in DashboardLayout.
      bareChrome: 'phone',
    },
  },
  {
    path: '/my-thank-you-card',
    component: () => import('@/pages/MyThankYouCard').then((page) => page.MyThankYouCard),
    meta: {
      requiresAuth: true,
      pageTitle: 'my-thank-you-card',
      bareChrome: 'phone',
    },
  },
  {
    name: 'Transactions',
    path: '/transactions',
    component: () => import('@/pages/Transactions').then((page) => page.Transactions),
    props: { gdt: false },
    meta: {
      requiresAuth: true,
      pageTitle: 'transactions',
      rightSide: 'bookings-or-contacts',
      // Contacts by default: the bookings are already the page here, and a second copy of
      // them beside it says nothing (KF-009).
      rightSideDefault: 'contacts',
      // The page fetches its own list (Transactions.vue); this only asks the layout to bring
      // the balance in the header up to date on arrival, the way the overview does.
      refreshBalance: true,
    },
  },
  {
    path: '/gdt',
    component: () => import('@/pages/Transactions').then((page) => page.Transactions),
    props: { gdt: true },
    meta: {
      requiresAuth: true,
      pageTitle: 'gdt',
    },
  },
  {
    // Everyone this member has exchanged Gradido or messages with, and the member's groups --
    // "contacts & chat" in the menu, beside matching (E-031); the conversations live in the window
    // a row opens. `?with=<gradidoID>[&community=<uuid>]` opens one from outside, `?group=<uuid>`
    // a group (pages/Contacts.tsx): the redirect keeps them. No right-hand column: the list is the
    // page.
    path: '/contacts',
    component: () => import('@/pages/Contacts').then((page) => page.Contacts),
    meta: {
      requiresAuth: true,
      pageTitle: 'contacts',
    },
    redirect: () => ({ path: '/contacts/all' }),
  },
  {
    // Everything, the people alone, the groups alone (Bernd, 31.12.2026).
    path: '/contacts/:tab(all|people|groups)',
    component: () => import('@/pages/Contacts').then((page) => page.Contacts),
    meta: {
      requiresAuth: true,
      pageTitle: 'contacts',
    },
  },
  {
    // Showing Gradido to somebody: one question, two doors. Reached from the overview tile and
    // on purpose from nowhere in the menu. No right-hand column, like the contacts: the first
    // door holds the member's own code, and a code handed across a table should not come with
    // the last bookings beside it.
    path: '/show-friends',
    component: () => import('@/pages/ShowFriends').then((page) => page.ShowFriends),
    meta: {
      requiresAuth: true,
      pageTitle: 'show-friends',
    },
  },
  {
    // Writing a thank-you greeting: a picture, the words, a last look, and then a link to
    // share. Its steps are `?step=` of this one route. Reached from the second door of
    // "show it to your friends" and from the link tab of the send form -- on purpose from
    // nowhere in the menu (ZE-017, F1). No right-hand column, like the page it comes from.
    // ⛔ Not under `/send/...`: that path reads what follows as a community.
    path: '/thank-you-greeting',
    component: () => import('@/pages/ThankYouGreeting').then((page) => page.ThankYouGreeting),
    meta: {
      requiresAuth: true,
      pageTitle: 'thank-you-greeting',
    },
  },
  {
    path: '/contributions',
    component: () => import('@/pages/Contributions').then((page) => page.Contributions),
    meta: {
      requiresAuth: true,
      pageTitle: 'contributions',
    },
    redirect: (to) => {
      return { path: '/contributions/contribute' }
    },
  },
  {
    path: '/contributions/:tab/:page?',
    component: () => import('@/pages/Contributions').then((page) => page.Contributions),
    meta: {
      requiresAuth: true,
      pageTitle: 'contributions',
      rightSide: 'contributions',
    },
  },
  ...matchingRoutes,
  // Support requests (SUA-001), in the menu in the place of "Information" since K5. "Support"
  // leads here, and the tab is chosen here: "Meine Anfragen" where a question back waits for the
  // member, or where new requests are switched off (SUA-024, 1 b); else "Schreiben".
  {
    path: '/support',
    component: () => import('@/pages/Support').then((page) => page.Support),
    meta: {
      requiresAuth: true,
      pageTitle: 'support',
    },
    redirect: () => ({
      path:
        supportTicketsInProgress.value > 0 || useWalletStore().supportTicketsActive === false
          ? '/support/my-requests'
          : '/support/write',
    }),
  },
  {
    path: '/support/:tab/:page?',
    component: () => import('@/pages/Support').then((page) => page.Support),
    meta: {
      requiresAuth: true,
      pageTitle: 'support',
      rightSide: 'support',
    },
  },
  // The page "Information" is the third tab of "Support" since K5: its old address leads there
  // while new requests are on -- not known reads as on --, and stays the page it was while they
  // are off, when the menu says "Information" again. No guard leads back from the tab.
  {
    path: '/information',
    component: () => import('@/pages/InfoStatistic').then((page) => page.InfoStatistic),
    meta: {
      requiresAuth: true,
      pageTitle: 'information',
    },
    beforeEnter: () =>
      useWalletStore().supportTicketsActive === false ? true : { path: '/support/information' },
  },
  // {
  //   path: '/storys',
  //   component: () => import('@/pages/TopStorys'),
  //   meta: {
  //     requiresAuth: true,
  //   },
  // },
  // {
  //   path: '/addresses',
  //   component: () => import('@/pages/Addresses'),
  //   meta: {
  //     requiresAuth: true,
  //   },
  // },
  // The settings are a room one enters and leaves, not one area beside the others: while
  // a settings route is open, `settingsChrome` makes the layout column carry the settings
  // menu instead of the main one, and the way back is the arrow at its top. Without that
  // arrow the main menu would have to stay -- two menu columns side by side.
  //
  // ⭐ Every one of them names `settings` as its pageTitle, so the breadcrumb writes
  // "Settings" above the section the page itself names. It was left out at first, to save a
  // heading's height on the phone -- and at the device that turned out to be the wrong trade:
  // without it the settings looked like any other page and one hardly noticed one was in
  // them. (Bernd, 22.08.2026, after using it.)
  ...settingsRoutes,
  {
    name: 'Login',
    path: '/login/:code?',
    component: () => import('@/pages/Login').then((page) => page.Login),
  },
  {
    name: 'Register',
    path: '/register/:code?',
    component: () => import('@/pages/Register').then((page) => page.Register),
  },
  {
    name: 'ForgotPassword',
    path: '/forgot-password',
    component: () => import('@/pages/ForgotPassword').then((page) => page.ForgotPassword),
  },
  {
    name: 'ForgotPasswordComingFrom',
    path: '/forgot-password/:comingFrom',
    component: () => import('@/pages/ForgotPassword').then((page) => page.ForgotPassword),
  },
  {
    path: '/register-community',
    component: () => import('@/pages/RegisterCommunity').then((page) => page.RegisterCommunity),
  },
  ...eventMatchingRoutes,
  // {
  //   path: '/select-community',
  //   component: () => import('@/pages/SelectCommunity'),
  // },
  {
    name: 'ResetPassword',
    path: '/reset-password/:optin',
    component: () => import('@/pages/ResetPassword').then((page) => page.ResetPassword),
  },
  {
    name: 'CheckEmail',
    // `codeCommunityUuid`: the community of a redeem code that is another community's link
    path: '/checkEmail/:optin/:code?/:codeCommunityUuid?',
    component: () => import('@/pages/ResetPassword').then((page) => page.ResetPassword),
  },
  // Both reached from a mail, mostly in a browser that is not signed in - so no auth.
  // The page asks for a click before it does anything: a link that acts on being opened
  // would be "clicked" by every mail scanner that prefetches links.
  {
    name: 'EmailChangeRevoke',
    path: '/email-change/revoke/:changeCode',
    component: () => import('@/pages/EmailChange').then((page) => page.EmailChange),
  },
  {
    name: 'EmailChangeConfirm',
    path: '/email-change/:changeCode',
    component: () => import('@/pages/EmailChange').then((page) => page.EmailChange),
  },
  // EM-013, the guest's confirm-only link. Own parameter name on purpose — never :code, which
  // /login/:code? reads as a redeem code (the collision that bit PR #3798).
  {
    name: 'ConfirmEmail',
    path: '/confirm-email/:confirmationCode',
    component: () => import('@/pages/ConfirmEmail').then((page) => page.ConfirmEmail),
  },
  // hideGreeting: the layout's "Welcome to the community ..." is left out here. Whoever opens
  // a redeem link came for what the link holds; on a phone the greeting took 114px above it,
  // and with them the thank-you starts on the first screen (ZE-020, F12). It hangs on the
  // route, so it holds for every kind of link that is redeemed here.
  {
    name: 'Redeem',
    path: '/redeem/:code',
    component: () => import('@/pages/TransactionLink').then((page) => page.TransactionLink),
    meta: { hideGreeting: true },
  },
  // The Gradido address, `community-host/u/alias`. Public on purpose: it is what a printed
  // card, an e-mail signature or a QR code points at, and most people who arrive here are not
  // logged in -- a phone camera opens the default browser, not the one the wallet was signed
  // into. It has to stay above the catch-all, which is what used to swallow it: every printed
  // QR code landed on "page not found".
  {
    name: 'PublicProfile',
    path: '/u/:alias',
    component: () => import('@/pages/PublicProfile').then((page) => page.PublicProfile),
  },
  // Where a scanned thank you card lands. Its own namespace rather than a query on the
  // Gradido address, because the card carries neither a name nor an address, only its
  // code -- which keeps the profile page out of this entirely.
  //
  // ⚠️ requiresAuth, and that IS the whole login handling: the person who scans is the
  // RECIPIENT and has an account, so the router guard sends them through the login and
  // back here on its own. Nothing below checks whether anybody is signed in.
  {
    name: 'ThankYouCardPayment',
    path: '/dk/:code',
    component: () => import('@/pages/ThankYouCardPayment').then((page) => page.ThankYouCardPayment),
    props: true,
    meta: {
      requiresAuth: true,
      // ⛔ NO pageTitle, and that is the whole point. "Gradido empfangen" stood above all
      // three steps of this page -- scanned, PIN, thanks -- and said nothing the step
      // below it did not already say, while costing a heading's height on the device this
      // page is only ever used on. The breadcrumb shows nothing without a key.
      // (Bernd, 22.08.2026)
    },
  },
  {
    path: '/:catchAll(.*)',
    name: 'NotFound',
    component: NotFoundPage,
  },
]

export default routes
