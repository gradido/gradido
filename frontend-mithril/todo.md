# The wallet in Mithril: what is left to do

The old wallet (`frontend/`, Vue) stays deployed until step 20. Each numbered step is one pull
request of **at most 250 changed files**, so that CodeRabbit still reviews it. A step that grows
past the limit is cut again, never merged with its neighbour.

Numbers below were counted on 2026-11-19 (`frontend/src`: 78,600 lines of code in about 420
files, 16,500 lines of styles, 149,300 lines in 438 spec files). They are there to size the
steps, not to be kept up to date.

## What is already here

- The workspace: Vite, TypeScript, Biome, `bun test`, Turbo, the CI workflow
  (`.github/workflows/test_frontend_mithril.yml`).
- `@frontend` → `frontend/src`, `frontend/public` served as it is, settings from `frontend/.env`.
  The styles are the wallet's own (rule 6): the global ones in `src/styles/`, copies of the
  old wallet's Sass, which Vite compiles (`vite.config.ts`, the `sass` plugin).
- `index.html`: a copy of the old one, held equal by `src/indexHtml.drift.test.ts`.
- Playwright against both wallets, on a desk and on a phone (`old`, `old-phone`, `new`,
  `new-phone`), the backend answered from `backend/schema.graphql` (`tests/fixtures/graphql.ts`),
  and `samePicture` (`tests/fixtures/picture.ts`): the old wallet takes a picture, the new one is
  held to it.
- The base (step 2) and the sign-in pages (step 3). `/overview`, `/send/…` and `/redeem/…`
  are rows that only name the build, until their steps.

## Rules for every step

How the new wallet is cut — folders, the way to the server, the four kinds of state, forms,
the end of a session — is in `ARCHITECTURE.md`, corrected with steps 2 and 3.

1. **Specs first, against the old wallet.** Write the Playwright specs of the step, with
   `samePicture` at every state worth a picture (desk and phone come for free through the
   projects; for a dark picture the spec sets `localStorage['gradido-theme-mode']` itself). They pass on `old`.
   Then port, then add the files to `PORTED_TO_MITHRIL`. The old mount tests
   (`@vue/test-utils`, 241 files, 110,000 lines) are the list of behaviour to cover; they are
   not translated.
2. **Not 1:1.** Before porting a file, sort it: vanishes with Mithril / pure logic / needs a new
   shape. The tables below say what was found. Target: at least the admin's 30 % less code.
3. **Schemas, not single checks.** One valibot schema per answer of the backend and per form
   (`src/data/*.schema.ts`), parsed once where the data enters. The same for everything read
   from `localStorage`, the address bar and a QR code. No `typeof` chains, no `?? null` lists.
   Take schemas and bounds from `shared/browser` where they exist (`emailSchema`,
   `passwordSchema`, `aliasSchema`, `uuidv4Schema`): the entry of `shared` a browser can load.
   Never from `shared` itself, which reaches Node.
4. **Logic beside the view.** Pure logic on a thing in `src/data/*.logic.ts`, what wraps the
   browser in `src/browser/`, each with a `*.test.ts`. The 105
   pure-logic specs of the old wallet (23,000 lines) move to `bun test` with the code they test,
   in the step that takes the code; 21 of them need their `vi.mock` replaced.
5. **Compact.** As `ARCHITECTURE.md` says under "How the code is written": no function for
   one line used once, no layer that only passes on, no component for plain Bootstrap markup
   (`div.row`, `button.btn`), nothing for later, comments only for the why. The pull request
   names the lines it replaces and the lines it adds. The pages are one bundle,
   imported by `routes.ts`; fetched apart only what is large and needed by few: the
   languages, and maplibre with the map (step 8).
6. **The picture stays** — but for the wait, which is shown one way everywhere
   (`ARCHITECTURE.md`, "Waiting"); take `samePicture` once the content is there. Emit the
   classes the styles are written for (list under step 2). The styles are the new wallet's
   own, not shared: a step copies the style files its components need next to them, as
   `.css` (a `*.module.scss` of the old wallet is CSS: with lightningcss as Vite's transformer
   no Sass runs for it, in either wallet). It leaves out the rules the new markup does not
   need, and puts right what it finds wrong — in the old wallet too, while that runs, so that
   `samePicture` still compares like with like. The specs hold the two pictures equal, not a
   file both read.
7. **A change to the old wallet's behaviour during the rewrite** goes into `frontend/`, and into
   `frontend-mithril/` where the page is ported (`AGENTS.md`). **An improvement the Mithril
   wallet makes on its own is not ported back** — a wait shown, a failure that no longer strands
   the member, an address checked by its schema: the old wallet goes at the switch. Its spec skips
   `old` with what the old wallet does instead (`'the old wallet stays at the sign-in'`), so the
   skip names the difference, and a review asking to backport it or drop the skip is answered
   with this rule.
8. **No `m.redraw()` on trust.** Mithril draws anew by itself after an event handler it
   attached, after the promise such a handler returns is fulfilled, and after `m.request`
   (unless `background`). Every `m.redraw()` is held by a Playwright spec that fails without
   it; one no spec needs goes. Still to check, with the first page that draws each:
   `Modal.ts`, `Dropdown.ts`, `BusyButton.ts`, `Form.ts` (after a throw), `Toasts.ts` (two), `DeviceStore.ts`,
   `Theme.ts`, `browser/viewport.ts`, `browser/newVersion.ts`, `graphql/client.ts`.
9. **A building block no page draws yet** has its spec in `tests/blocks/`: `blocks.ts` mounts
   it on a page of its own, built beside the wallet (`/blocks/?form`), and the spec runs
   against the Mithril wallet only (`form.spec.ts`).
10. **What a browser may do in its own way** has its spec in `tests/browsers/`, where it touches
    what the wallet is for (an amount typed with a comma, for sending and creating). Those run
    in Chromium, Firefox and WebKit (`--project=browsers-chromium --project=browsers-firefox
    --project=browsers-webkit`), each in every language the wallet has. Few specs: everything
    else runs in Chromium only.

## Decisions to take in step 2

- **What the admin has and the wallet needs is copied: decided.** Nothing is imported from
  `admin/`, and the admin is left as it is until the wallet is done. The admin was written
  with less review than the wallet gets, so a copy is not taken as a model: it is read,
  shortened and put right like any file that is ported, with its test. Afterwards the two are
  brought together, and where they differ the wallet's file wins. Copied in 2a:
  the admin's `utils/authToken.ts`, as far as the session uses it, which became part of
  `store/Session.ts` (the hand-over to the admin came with step 4: `browser/adminWayBack.ts`), and
  `store/appOutdated.ts`. Copied in 2b: `Modal`, `ConfirmModal`, `Dropdown`, `Tabs`,
  `Pagination`, `Toasts`, `AppOutdatedBar`, `icon`, `i18n.ts`, `theme.ts`, `viewport.ts`
  (`ThemedSelect` is the wallet's own). To copy with their steps: `MemberAvatar`,
  `MemberAvatarZoom`, `RelativeTime.logic`. Not needed: `Tooltip`.
- **Styles of bootstrap-vue-next: done.** The old wallet loads `bootstrap-vue-next.css`. The
  Mithril wallet carries the rules whose classes it emits: the avatar's in
  `styles/gradido-template.scss`, the pager's in `components/ui/Pagination.css`.
- **Icons.** About 135 icons of six sets (bi 63, mdi 65, ion 2, tabler 2, fa 1, humbleicons 1)
  through `unplugin-icons` with `compiler: 'raw'`, as in the admin. Install the six
  `@iconify-json/*` sets, not `@iconify/json`.

## The steps

Files are an estimate of what the pull request touches: new Mithril files, their tests and the
Playwright specs. `old` is what the step replaces (code files / lines).

### Before any page

**1. Dead code out of the old wallet** — done.
Checked again and found alive, so still there: `graphql/enums.js` (`GdtEntryType`, read by the
transaction rows), `favoritesLoaded`, `forgetSheet` and `forgetViewport` (the specs reset and
read state through them; they go with the specs in step 21), `@morev/vue-transitions` (its
components are unused, but its style sheet sets `.fade-enter-active`, the name
bootstrap-vue-next's own transitions use: it goes with bootstrap-vue-next in step 22), `$filters`
in `main.js` (`useFilters.ts` hands them to the TSX components).

**2. The base** (about 70 files), in two pull requests
No page yet; everything a page needs.

*2a, done:* `request` (`graphql/client.ts`), the session
(`store/Session.ts`, `data/Member.schema.ts`), `Resource`, the device values (`store/DeviceStore.ts`), `repeatWhileVisible`. Left
out on purpose, each to come with its first caller: the fields of the old store that are not the
member (`redirectPath`, `project`, `preLoginLanguage`, …), the per-member key of a device value,
the merged GraphQL documents, why a session ended (the hand-over to the sign-in page).

*2b:* everything below that is not named under 2a.
- `graphqlRequest` (the admin's, plus what the wallet's Apollo link does): `renewSession: false`
  as an option of its own (not the admin's `background`), a renewed token dropped when the
  member changed meanwhile, `403.13` → sign out and `/login`, `GRAPHQL_VALIDATION_FAILED` →
  outdated. No cache: `possibleTypes`, the merge policies and the 18 field-set specs in
  `graphql/` go with it; the schema check of the fixture replaces them.
- Done: `Resource`, the device values, and `Form` and `Field` (`components/`) as
  `ARCHITECTURE.md` describes them. The markup of `Field` is the one read off the old
  wallet's sign-in form; its picture is held with that page (step 3). To come with their first
  form: the textarea, the password field with its eye, a sentence the server says about a
  field (the user name is taken), and the texts of vee-validate's dictionary.
- Done: `Placeholder` (line, block, row, row with picture) and `BusyButton`, the locked button with its
  spinner: the one way a wait is shown, a deliberate change from the old wallet
  (`ARCHITECTURE.md`, "Waiting"). Looked at in the browser in both themes. Done with the
  balance (step 4): a placeholder handed its `resource` says where the question failed (a short
  message and "try again", `Resource.retry`). To come with the first page
  whose wait is worth a picture: the pictures of the wait, checked in and run for `new` and
  `new-phone` only, with a sibling of `samePicture` for that.
- Done for the member, the language, `redirectPath` and the theme (`store/Theme.ts`); every
  other field comes with its first caller.
  The store as one object with plain fields (`session` in `Session.ts`, a `DeviceStore`): the 37 fields of `useWalletStore.js` behind
  one valibot schema for the `login` / `verifyLogin` user (replaces 25 `?? null` and about 35
  one-line setters). `tokenTime`, `darkMode` are derived; `transactionToHighlightId` is not
  persisted. The keys stay: `gradido-frontend`, `auth-token`, `gradido-theme-mode`. Signing out
  reloads the page instead of calling 20 `forget*` functions.
- Done: `MemberStore` (`store/MemberStore.ts`) for "a value per member in `localStorage`, read
  through a schema" (written by hand in 10 composables and 9 utils): `forSignedInMember()`
  hands out the `DeviceStore` under `<name>:<gradidoID>`, and what three of them carry behind
  the ID are further parts of the key, each after a colon as today, so each stored format
  stays readable. `HandOver` (`store/HandOver.ts`) for what
  one page leaves for the next (`useEntryDraft`, `useLinkDraft`, `usePassOnDraft`,
  `useSendReturn`): taken once, optionally only for a while. Without their check of the
  owner: a sign-out loads the page anew, and memory does not outlive that. Each value and
  each hand-over is declared with its first caller.
- Done: `i18n.ts` (`t`, `d`, `n`, `setLocale`, `LANGUAGES`), a copy of the admin's put right —
  English is bundled and stands in for a missing key, any other language is fetched when it is
  asked for, and the wallet is drawn only once it is there (the old wallet bundles all ten),
  with the number and date formats once (ten copies today, 440 lines) and one language list.
  The plural forms follow vue-i18n's rule and the Russian one of `utils/pluralRules.js`.
  One difference to the picture: the Dutch `long` date loses its weekday, which only the Dutch
  copy of the formats had. To come with its first caller: a text with a slot for markup in the
  middle (`<i18n-t>` / `I18nText` today, 29 places).
- Done: `m.redraw()` in the one `storage` listener of `store/DeviceStore.ts`: a change from
  another tab happens outside of Mithril. To be seen in the browser with the first page that
  draws a store (a tab on the sign-in page while another tab signs in).
- Done: `components/ui/Toasts.ts` (`toastSuccess`, `toastError`, `toastInfo`), mounted by
  `main.ts` beside the pages, in the markup bootstrap-vue-next drew: its box and colours were
  measured against the old wallet's. Not taken over: the fade of 150 ms as a toast comes and
  goes. `toastErrorAfterReload` hands a toast to the page loaded next, for a session that
  ends: a revoked certificate, and a token of the server the wallet cannot read while a session
  runs (at a sign-in, `request` fails and the page says so). Held by `tests/auth.spec.ts` ("says at the
  sign-in why a session ended").
- Done: the notice of `browser/requireStorage.ts` (the browser refuses localStorage) through
  `i18n`, in all ten languages (`error.no-storage`). The language is the browser's: the
  member's own lies in the storage that is refused. The check throws at once, so that nothing
  after it loads, and the notice appears when its language is fetched.
- Done, the frame of routes and guards (`routes.js`, `guards.js`, 890 lines): `routes.ts` is
  one table (address, page, `requiresAuth`), which `router.ts` turns into Mithril's resolvers, and
  `data/Guard.logic.ts` decides as one pure function `whereTo`, with the cases of
  `guards.test.js` (1,330 lines) as its tests. In it: the start with a running session,
  `requiresAuth` (an expired sign-in is put away, the address kept in `session.redirectPath`
  for after the sign-in), `creationAllowed`. `sessionRuns` reads the end of the session off the
  token (`endsAt` in `authTokenSchema`), which replaces `tokenTime`. Each of the other steps
  comes with the first page it guards, in its place in the order: `/authenticate` and the
  redeem code of a start on `/login/:code` (step 3), the event-matching link, `requiresFindable`,
  the conversation to come back to (the chat). So do the rows of the table, the flags the
  layout reads (step 4), the rows that only lead on (`/` → `/login`) and the scroll to an
  anchor. An address is matched as Mithril does it: exact in case, and without a slash at its
  end, where vue-router took both.
- Not ported: the publisher id. Elopage is gone and its code is being removed (#4309); this is
  that issue's first step for the new wallet. `?pid=` in an address is ignored, the store has no
  field for it, and since #4309 the server neither takes nor answers it (`users.publisher_id` is
  dropped, migration 0179).
- `repeatWhileVisible(ms, fn)` (`browser/timer.ts`): the one helper for what runs on a clock — it pauses while the tab is hidden
  and stops with the component or store that started it. For the chat's beat (with its
  back-off), the new-version check, the session's countdown, the e-mail confirmation, and the
  lists of contributions and support requests.
- The lists of contributions and support requests refresh on that clock, every
  `AUTO_POLL_INTERVAL_SECONDS`: the server's dial for its load, 0 (the default) for never. The
  config already works it out, and falls back to the older `AUTO_POLL_INTERVAL` in
  milliseconds, which the inspector keeps (it asks twice a second). New: the clock pauses
  while the tab is hidden, and asks at once when the tab is seen again. The chat keeps its own
  beat of 15 s. Step 23 ends the wallet's reading of the older variable.
- With the layout (step 4): the balance as the global `Resource` `balance` (`data/Resource.ts`),
  asked at `GET /api/balance`, which reads it in the native part and is cheap. While the member
  is active (the page draws anew) and the tab is seen, the card asks again at most once per
  `RESOURCE_VOLATILE_AGE_MS` (a minute). Global, unlike the GDT amount (a resource of
  `AboveContentRow`): **every action that changes the balance calls `balance.ensureLoaded(undefined, 0)`
  once it succeeded** -- sending, creating and redeeming a link, deleting a link, a creation
  confirmed while the page is open (the first-creation window) -- so the member sees their own
  booking at once, not a minute later. The number of members is not asked with it. The counter
  of answers in `DashboardLayout`, by which the first-creation window tells a new balance from
  an old one, goes: the window refreshes and waits for that answer.
- Done: GraphQL documents that ask nearly the same are one each, with one schema: the four lists of creation
  groups (`graphql/creationGroups.ts`), `openCreations` for `openCreations` and
  `openCreationsAmounts`. They are `.ts` files with `gql`: typed, and a test can import them.
  `graphql/documents.test.ts` holds each against `backend/schema.graphql`, and against its
  valibot schema: every field the schema reads is asked for. A new document gets its row
  there. To come with the booking list (step 4): `transactionsQuery` and
  `transactionsUserCountQuery` as one, which carries the balance and not the number of members. The old wallet's documents stay untouched until it
  goes. The server is not changed.
- `jwt-decode` and `uuid` are not installed: the token is read as `AuthTokenStore` in `store/Session.ts` already reads it,
  a gradido ID is checked by `uuidv4Schema` of `shared/browser`.
- Done: the clipboard (`browser/copyAndShare.ts`). `copyText(text, copied)` copies through
  `clipboard-polyfill` and says so in a toast, also where it could not; `takesPicture()` and
  `copyPicture(png)` use the browser's own clipboard. The polyfill is called, not installed
  over `navigator.clipboard` (`overwrite-globals`): the browser's own stays as it is, so there
  is no order of two imports to hold with a test. A test holds instead that no other file
  reaches for `navigator.clipboard`: only `copyText` copies on a page without TLS.
- Done, the first half of the test for the texts (`texts.test.ts`), in place of the ESLint
  plugin that goes with ESLint (step 22): every key a `t('…')` in `src` names exists in
  `en.json`, and keys are written as literals so that it can read them. The second half —
  every key of `en.json` is named somewhere — stays with the old wallet's ESLint rule until
  step 22: 112 keys are put together at run time there (`pageTitle.${…}`, the first-creation
  catalog), and the rule's list of exceptions would have to be kept twice. A key only the
  Mithril wallet reads is named in that list (`frontend/.eslintrc.js`) until then.
- Done: the theme (`store/Theme.ts`: a `DeviceStore` on `gradido-theme-mode` that marks
  `body` and names the colour of the installed app's bar; seen in the browser for the switch,
  another tab and the system's preference), the viewport (`browser/viewport.ts`, `isPhone()`)
  and the icons (`unplugin-icons` with the `raw` compiler and `components/ui/icon.ts`, as in the
  admin; the sets the old wallet draws from).
- Done: `browser/newVersion.ts` (`reloadOnStaleChunk`, `watchForNewVersion`) and
  `components/layout/AppOutdatedBar.ts`, mounted by `main.ts` above the pages. The check runs on
  `repeatWhileVisible`: every quarter of an hour while the tab is seen, and when it is seen
  again. Not taken over: `pageshow` and every change of page as further triggers, which were
  for iOS before 13. The build files are read off the page's text, not its DOM, so that the
  test needs no DOM.
- Done, the building blocks more than one page needs (`components/`): `Modal` (for `BModal`,
  22 files, and `AppModal`), `ConfirmModal`, `Dropdown`, `ThemedSelect`, `Tabs`, `Pagination`,
  `Collapse` (slides by CSS, without Bootstrap's JS), beside `Field`, `Toasts`, `Placeholder`, `BusyButton`.
  Each draws the markup bootstrap-vue-next drew in the old wallet, read off a browser for the
  attributes the wallet passes; the drawn `Pagination` is held to it by a spec (`tests/blocks/pagination.spec.ts`, 123 cases). They were
  tried in a browser (keys, focus, Escape, a click beside); the picture of each is held with
  the first page that draws it. One difference: roles, names and keys follow the WAI-ARIA
  patterns, not bootstrap-vue-next (ARCHITECTURE.md, Components; `tests/blocks/keyboard.spec.ts`). A dropdown opens
  upwards where the window has more room there and the menu does not fit below, and is never
  higher than that room, as bootstrap-vue-next's did through floating-ui.
  To come with the page that needs them, because one page does or the markup is the page's:
  `Carousel` and `Popover` (one use each, the sign-in layout, step 3); the password field
  with its eye and its list of rules, the textarea, the user name field (step 3 and the
  settings) in place of `InputPassword`, `InputPasswordConfirmation`, `InputUsername`,
  `AccountFields`; one result block for `Message`, `SuccessMessage`,
  `TransactionResultSendError`, `SendEmailResultError`, `RecipientNotFound`; the markup of
  `ClipboardCopy`, `GradidoAddressCopy`, `ChatVideoLinkCopy` around `copyText`; `MemberAvatar`
  and its zoom with the pictures (step 4). Not needed: `Tooltip`, the wallet has none.
- Done: the rules of `validationSchemas.js` and `validation-rules.js` in valibot
  (`data/Form.schema.ts`), with the bounds from `shared/browser`: amount (one rule, also for
  the hours of a contribution, with their own sentences), memo, message, support request,
  subject, e-mail, a new password. The e-mail's sentence, which the old wallet took from
  vee-validate's dictionary, is a key of the wallet now (`form.validation.email`, the
  dictionary's words in all ten languages). To come with their form: the recipient (with the
  Gradido address, the send page), the user name (its `min` and `max` sentences, and the
  rule that asks the server), the date and the memo of a contribution, "the two passwords
  are the same" (a rule of the form, not of a field).
  `ContributionForm`'s hours keep their rule as it is: a number of at most two decimals, from
  0.01 to the hours left, with a comma taken as a point.
- Classes the styles rely on, to be emitted as they are: `.gdd-toaster`, `.gdd-toaster-title`,
  `.gdd-toaster-body` (the rules for `.b-toast-{success,danger,warning}` in
  `gradido-template.scss` match nothing bootstrap-vue-next 0.26 draws, and go with it),
  `.b-avatar`, `.b-avatar-custom`, `.b-pagination-pills`, `.bv-d-sm-down-none`, and Bootstrap's
  own modal, tab, dropdown, carousel, popover and navbar structure.

### Pages

Order follows what imports what. Chat is opened from many places: until step 15, a page that
opens a contact window calls an opener that does nothing in the new wallet, and its spec for
that click stays on `old` only.

| # | Step | Old (files / lines) | Files in the PR | Notes |
| --- | --- | --- | --- | --- |
| 3 | **Done.** Sign-in pages and their layout: `AuthLayout`, `Auth/*`, Login, Register, RegisterCommunity, ForgotPassword, ResetPassword, ConfirmEmail, EmailChange, PublicProfile, NotFound | 16 / 3,260 | ~60 | Left for the step that needs each: the event-matching entry (5) and `/project-matching` with their pages, the layout's `hideGreeting` flag with the first page that sets it, the pages behind `/overview` (14), `/send/…` (13) and `/redeem/…` (12). Not taken over: the carousel's swipe and its pause under the pointer. `/authenticate` without a token leads to the sign-in (old: an empty page). "Back" on the not-found page goes by a count of the pages opened (`openedBefore`), until `navigation.canGoBack` is in the browsers members use. |
| 4 | **Done.** The shell: `DashboardLayout`, templates, `Menu/*`, `MobileSidebar`, `Breadcrumb`, footer, `ContentHeader`, `RightSide` (without the contact panels), `SessionLogoutTimeout`, `EmailConfirmation*`, `AdminWayBackBar` | 28 / 4,600 | ~90 | The pages behind the menu are rows that only name the build (`notPortedYet`), each drawn in its layout by its row of `routes.ts`, as the inspector's rows do: the layout takes heading, column and the room it gives up as attributes, the column's words for creating, support and matching are components of `pages/` (`ContributionsInfo` and the others). The stand-ins of the overview and the bookings ask for the balance anew when they open; the pages take that over. Left for the step that needs each: the bookings or contacts beside a page (`LastTransactions`, `PanelSwitch`, `useRightSidePref`, `rightSideDefault`, `rightSideMobile`) with the overview (14); the window that asks for the e-mail confirmation after the 24 hours with the first-login windows (5); the marks of the menu and of the phone's opener with the beat (15); what a click on the face in the navbar does (10); `contentAtHeading` with the calculator (7); the settings menu on the settings page of a phone (9). The pictures are of the frame's parts (`sameElementPicture`), until the pages are ported. The drawer's scroll lock fixes `body` on every device (the old wallet only stopped touch moves on iOS): to be checked on an iPhone. The e-mail strip has no clock of its own: the session's countdown draws the frame every second. |
| 5 | **Done.** First steps: `FirstCreation`, `AliasFirstChoice`, `EventMatchingHomeInvitation`, `useFirstLoginWindow`, `EmailConfirmationReminder` | 5 / 1,900 | ~35 | The windows are in `components/firstLogin/`, drawn by `FirstLoginWindows` in the frame, the first due and only it; what the member writes `FirstCreationDraft` (`data/FirstCreation.logic.ts`), kept for the tab until it is sent. Whether each is due comes with the sign-in (`aliasSettled`, `eventMatchingArrival`, `firstCreationEligible` of `User`, own view only), not as queries of their own; one closed without an answer waits until the next sign-in, at most until the next day (`firstLoginClosed` and `closedFirstLoginWindows` of the session, shared by the tabs); none stands over the settings and the support (`support` of the order), the ways out of the address's window; after the invitation onto the map the first creation waits for the next sign-in (`mapInvitationShown`). The window after the 24 hours reads the strip's deadline (`confirmationDeadline`). Left for the step that needs each: the conversation an address opens, before every window (`contact` of the order), with the conversations (15); the hold of the name and the first creation behind a thank-you (`holdAccountWindowsForThisSession`) with the page of a link (12); the invitation's words from the registration through an event link of this session (`eventLinkUnderway`) with the event's landing page (19), until then only the sign-in's; the support link of the address window hidden where the community has no tickets (`supportTicketsActive`) with the beat (15). |
| 6 | **Done.** Contributions, support, information: three pages, `Contributions/`, `ContributionMessages/`, `Support/` | 19 / 2,960 | ~70 | The two pages draw their tabs with `SegmentedNav` (`components/layout/dashboard/`), which the switch of the send page (13) and the bar of the matching page (19) take as well, the information is the third tab of the support (`pages/Information.ts`). A contribution's and a request's thread are one (`components/thread/`); a row of either shares sign, group line and the keys of its actions (`ContributionRow`). The lists are view state: `request` in the component, the poll's question in the background (`AUTO_POLL_INTERVAL`); what happened to a row here (deleted, answered) holds until the list says something new of it. The group of a new contribution and of a request: `CreationGroupChoice`. The day and the hours of the form follow the device's clock, checked at every draw (old: a check every minute). The actions of a contribution's row are buttons to the keys as well, as a request's are. Left for the step that needs each: the authors' pictures and their zoom in a thread (10), letters until then; the community's switch for new requests (`supportTicketsActive`: the form's "off" words, the column's `support.info.informationOff`, the support link of the address window), the marks of the menu, `pollChatNow` after a change, and `/support` leading to "my requests" while one waits for an answer, with the beat (15). |
| 6a | **Done.** The wallet's read-only questions as REST GET routes (`shared/src/api`): the own and the community's contributions, `in-progress-count`, `open-creations`, `contribution-form`, `creation-group-choice`, `community-facts`, the member's requests and the messages of one | — | ~30 (backend, `shared/src/api`, wallet, the fixture's `REST_ROUTES`) | A GET renews no token (`apiRoutes`), so a page that is only read and polled keeps no session alive; the member's own action (a POST) still does. Without "Angemeldet bleiben" a member who only reads gets the session's warning after `JWT_EXPIRES_IN` (10 minutes): decided as wanted. `authGuard` refuses a right of `RESTRICTED_FOR_PROJECT_ACCOUNT` to a member who may not create, and a right of `RESTRICTED_WHILE_UNCONFIRMED` to one whose address is not confirmed in time (`creationAllowed`, `emailChecked` and `createdAt` of `authUserByGradidoId`, one statement, also in `shared-native`). The resolvers stay for the old wallet and the admin: route and resolver call the same function (`ownContributionsPage`, `communityContributionsPage`, `creationGroupsOfOwnList`, `creationGroupsOfCommunityList`, `supportTicketMessagesOf`), and `walletReads.database.test.ts` holds each route's answer against the GraphQL one. The answers' schemas write what JSON writes (`jsonTextSchema`: a Date, a GradidoUnit, a Uuid as their text); the wallet's take their entries and turn dates and amounts as before. The own and the community's list answer in one form (`count`, `contributions`, `groups`), `ContributionList` asks either the same way. The fixture answers a route from the GraphQL fields the old wallet asks, each recorded on its own: the specs are the same for both wallets. |
| 6b | **Done.** The group of a contribution changed by the member, in both wallets (decided with Bernd): whoever may change a contribution may change its group, or take it away | — | ~20 (backend, `shared`, both wallets, admin, specs) | `updateContribution` stores `creationGroupIds` (`UnconfirmedContributionUserRole`, `replaceContributionCreationGroups` in the transaction of the change): not sent, the groups stay (`ContributionArgs` has no default any more); `[]` takes them away; the same groups sent are no change. A change's record (`HISTORY`) holds the groups before it as a fourth part, `#tag` each, empty for none (`setHistoryType`); `messageParts` reads it as a `groups` part, and both wallets and the admin draw it below the amount; the old wallet's `ParseMessage` draws `messageParts` now instead of its own reading. The forms of a change start with the contribution's group (by its tag) and send the group only where another is chosen, so a second one a moderator gave it stays: Mithril asks `contribution-form` for a change too; the old wallet's `useCreationGroupChoice` takes `initialTag`. |
| 7 | **Done.** Scanner and calculator: `Scanner`, `Calculator`, `MyGradidoCard` (from step 9, the first page with `OwnCodeView`), `useQrScanner`, `useCalculator*`, `qrDetector` | 18 / 3,700 | ~35 | The head of a tool that has the phone's screen to itself is one (`ToolHead`), its arrow goes by `backOrOverview` (`browser/back.ts`), as the not-found page. The arithmetic is `data/Calculator.logic.ts`; the two sums follow the share and the purchasing power at once (old: with the next "="). The parked amount (`store/calculator.ts`, the old wallet's key and form) holds what the calculator showed, so there is no second store for it. The camera (`browser/QrCamera.ts`) opens with the first look at the picture, and is let go in `onremove` or after 30 seconds out of sight. A code typed by hand is a `Form`: locked until it fits. Left for the step that needs each: `FigureQrCode` with the link of a transaction (11 to 13), the slots of `OwnCodeView` (`above`, `showHead`) with `ShowFriends` (14); the thank-you card's payment (12) reads `freshParkedAmount()` and its `fiat` and `currency`, and removes the entry once it is paid: that starts the calculator anew. To be checked on an iPhone: the camera's picture, the fetched detector and the tones. |
| 8 | **Done.** Map core, in `src/map/`: `HomeMap` (old: `UserLocationMap`), `HomeMarker`, `AddressSearch` (`GeoSearchField`), `searchAddresses` (`geoSearch*`), `maplibre` (`mapEngine`), `mapStyle`, `TileCache` (`mapTiles`) | 16 / 1,800 | 28 | Only the matching draws a map; no page does before step 19, so `tests/map.spec.ts` opens the old wallet's home tab and, for this one, `/blocks/?map`: step 19 (a) moves its `openMap` to the tab, hands `HomeMap` the home and its `onchange`, and drops the block. maplibre is fetched with the first map (`map/maplibre.ts`, a `Resource`) and spoken to directly, without the old seam and its Leaflet numbers: a zoom is one less than Leaflet's, also than the one in a stored view of the old big map. The search is a lens beside the map, not a control in it; it knows the GMS from the config (`GMS_DASHBOARD_URL`), so the query `gmsDashboardUrl` goes with the old wallet. Left for step 19 (b), which alone needs it: `placeName` and `reverseGeocode`, the looks `dunkel` and `hell`, the rings, the circle and its veil, and the search field without a lens (`MatchList`). |
| 9 | **Done.** Settings: `settings/*`, `UserSettings/*`, and the window for the password (`PasswordConfirmation`, from step 13, the settings being the first that need it) | 24 / 3,300 (+3,200 utils) | ~80 | The pages are in `pages/settings/`; `/settings` (`SettingsList`) is the list on a phone and the account on the desk. `settingsGuard` asks for the password where only the device's long-lived sign-in holds, `request` where the server says `403.14`, and puts the question again after it; `toAdmin` asks for it as well. The account's page asks for the address, its pending change and the names left in one question, `GET /api/account-settings`. Canvas code (`gradidoCard.js`, `thankYouCard.js`) stays the old wallet's and draws its pictures from where the wallet lies (`BASE_URL`). A switch is back where the server has it after a failure, and the choice between person and project stays at what the account is (old: both stand at the wish). The user name is chosen in one field (`AliasField`), here and at the first login. The fields of the name and of the card's limits look as every field does. What a field says under it keeps its place: nothing on the account's page moves as a sentence or a button comes and goes. Left for the step that needs each: where the matching shows the member's home (`UserGMSLocationFormat`, `UserLocationMap`, 19). |
| 10 | **Done.** Faces: `AvatarZoom`, `AvatarCropper`, the faces of `useMemberAvatars` and the read side of `useKeptPictures` (`store/pictures.ts`) | 6 / 2,000 | ~40 | A circle asks for its face as it is drawn (`faceOf`): the faces one draw misses go in one question to each community, in the background, each date once a page, also where it failed. They lie on the device per member (`gradido-avatars:<gradidoID>`, 200, the oldest go) and go with the sign-out; a list without a date takes a face away. The pictures the member keeps of others are a `Resource`, asked for once a page and again after a failure (`getMinAgeMs`); letters until they are here, then the kept picture before the member's own. The faces of a thread open large (`AvatarZoom`, drawn once by the layout; old: small only). The cropper is a window of the face in the navbar; "Übernehmen" waits for the server (old: closed at once). The parts of the chat's pictures go with their first page: `ThankYouGreetingPhoto` and `memoryPictures` (the opened booking, 12), `ChatReactionChoice` (15), `ChatImageEditor` and `ChatImageView` (the thank-you picture, 12), `EmojiPicker` (13), `useChatImages` (15); `pictures.ts` takes the chat's pictures then, a cache of its own beside the faces'. |
| 11 | **Done (11a, 11b).** Transactions: the list, `/transactions` and `/gdt` (`pages/Transactions.ts`, `pages/Gdt.ts`, `components/transactions/`) | 22 / 3,030 | ~15 | The time passed is said in the unit of Intl (`timePassed` in `i18n.ts`, the unit from `largestTimeUnit` of `shared`, which the admin's "vor 2 Tagen" takes too), in all ten languages (old: `date-fns`, five, "etwa 1 Monat"; now "1 Monat"): no dependency, nothing to fetch before the page is drawn. The five `DecayInformations/` are one component with variants. The page number is view state, as in the old wallet; another member (`?with=&community=`) goes into the list's question and begins at page 1. `Resource` takes the type of its variables from `ask`, so a REST query is checked as the route types it. The list asks `GET /api/transactions`; its query reads the ids as text (`transactionListParameterWireSchema`): a client types a query by the schema's output. Moved to the step that brings their ground: the open links (11b); the picture of a greeting or transfer in the opened row (`ThankYouGreetingPhoto`, `memoryPictures`, motifs, 12); the newest bookings beside a page and their switch (`LastTransactions`, `PanelSwitch`, `useRightSidePref`, the highlight of a booking opened from there) and "Dank weitergeben" (`ThanksNudge`, 14); the reaction (`ChatReactionChoice`), `markTransferSeen` and the contact window behind the name (15); the heart (`FavoriteHeart`, 18). The pictures compare the rows as wide as the old list beside its contacts, without the heart. |
| 11b | **Done.** The open links: `TransactionLinkSummary`, `CollapseLinksList`, `TransactionLinks/TransactionLink` (withdraw, copy), the summary row of the list | 4 / ~600 | ~10 | `LinkSummaryRow` and `TransactionLinkRow` in `components/transactions/`. The row is drawn from what the booking list answers (`linkCount`, `openLinkCount`, `openLinksAmount`); the links are asked for as it opens, a `Resource` a page, each page in its own `Placeholder`, so "load more" appends a page and a failed one offers to ask again; after the long-lived sign-in `request` asks for the password first (backend LITE_RIGHTS). The menu of an open link: copy, share (the device's sheet, else the text is copied, `browser/copyAndShare.ts`), by e-mail (the text only, `data/TransactionLink.logic.ts`), the QR code; every link can be deleted, after a question whose button says so (old: "Ok"), and then the links and the booking list are asked for anew. Moved to the step that brings their ground: a greeting's mark with its motif or photo in the row, its sheet to print or save, the cheque, the picture of a greeting beside the mail (12); "Duplizieren", which opens the send form with the link's fields (13). |
| 12 | **Done.** Redeem and thanks: `/redeem/:code` (`pages/Redeem.ts`, `data/Redeem.logic.ts`, `components/redeem/`), the thank-you card (`pages/MyThankYouCard.ts`, `/dk/:code` in `pages/ThankYouCardPayment.ts`), writing a greeting (`pages/ThankYouGreeting.ts`, `components/greeting/`), a greeting's mark and menu in the link row, the picture in an opened booking | 14 / 4,340 | ~80 | `thankYouCheque`, `avatarColor`, `qrCode` are one copy in `shared/browser`. The old canvas and picture code (`chatImage*`, `thankYouPicture`, `thankYouGreetingSheet`) is taken through `@frontend`; its own imports are relative for that. The image editor cuts to the card only: the shapes come with the chat (16), and so does `ChatImageView` (`thread/MessagePicture.ts` has the large view). The photos of greetings and transfers are one `Resource` each (`store/pictures.ts`), asked for once in sight. "Duplizieren" came here from 13: `data/linkDraft.ts` hands the link to the greeting page; a plain link's draft waits for the send page (13). The back arrow of the greeting page goes back or to the overview; the old one to `/show-friends` (14). The guest's community choice on the redeem page moved to 13. |
| 13 | **Done.** Send: `/send`, `/send/:community`, `/send/:community/:user` (`pages/Send.ts`, `components/send/`), `CommunitySwitch` (also the guest's question where the account is on the redeem page, with `CROSS_TX_REDEEM_LINK_ACTIVE`, `components/redeem/RedeemHaveAccount.ts`), `EmojiPicker` (`components/ui/`), the draft of a duplicated plain link | 12 / 2,750 | ~45 | The steps are page state (form, check, sent, not found, link made, made for a mail); what was typed stays in the page, so "Zurück" from the check finds it. One valibot schema per tab (`components/send/SendForm.ts`), the recipient read by `recipientFieldSchema` (`schema/Send.ts`). The communities are one `Resource` of `GET /api/reachable-communities`, public as the GraphQL query (the redeem page asks it of a guest), asked for once and handed to the form (old: read from Apollo's cache). The two check views are one `SendCheck`, the results and refusals one `SendResult`, the letter's refusals a table (`sendEmailRefusal`, `data/Send.logic.ts`). "Dank per E-Mail schicken" ends in the greeting's `GreetingDone`, which also takes a plain link and the address the mail goes to. The emoji code (`emojiChoice`, `emojiGridKeys`, `insertAtCaret`) is taken through `@frontend`. `data/linkDraft.ts` has `takeLink` beside `takeGreeting`. The Playwright build switches `CROSS_TX_REDEEM_LINK_ACTIVE` on, as every part a server can switch off. Moved to the step that brings their ground: passing a thank-you on (`passOnOf`, `usePassOnDraft`, 14) and the way back into a conversation, group or map window (`useSendReturn`, 15); until then "Zurück" goes back or to the overview. |
| 14 | Overview: `Overview`, `ShowFriends`, `Overview/*`, `ThanksNudge` (also in an opened booking), the contact panels of the right side, the newest bookings beside a page (`LastTransactions`, `PanelSwitch`, `useRightSidePref`, the highlight of a booking opened from there) | 8 / 1,940 | ~45 | The way onto the device as an app as the last tile (old: `HomeScreenTile` in `components/Auth/HomeScreenHint.tsx`): frame, type and gold button of the tiles beside it, closed with the same entry as under the sign-in form (`homeScreenHintClosed`). Last, because the browser's offer may come after the tiles are drawn. |
| 15 | Chat, reading: `ContactWindow`, `ChatThread`, `ChatBubble`, message text, file card, search, note, unread, `useChatUpdates`, `useChatWindow*`, `chatMarkdown`, `useChatImages`, a booking's reaction (`ChatReactionChoice`) and `markTransferSeen` | ~25 / 8,500 | ~110 | The thread lives in Apollo's cache today (five `cache.updateQuery`) but nothing else reads it: an array in the component, patched by the pure functions that exist. The beat: 15 s, backing off to 120 s. The openers of steps 4–14 become real, and so do the marks of the menu the beat brings (unread, "Support", "Schöpfen", the two at "Admin"), which step 4 draws without numbers; their specs join `PORTED_TO_MITHRIL`. The support's column says `support.info.informationOff` where the community switched new requests off (`supportTicketsActive`), which the beat brings. The page "Schöpfen" (`pages/Contributions.ts`) reads the contributions with a question back from the beat (`countContributionsInProgress`, a field of its question, as in the old `useChatUpdates`) and loses its own question when it opens; not from the sign-in, as the number changes with the moderation, not with the member. |
| 16 | Chat, writing: `ChatComposeBar`, `ChatForwardDialog`, `ChatMessageMenu`, `ChatTransferCoin`, drafts, file links, `useFieldOutOfSight` | ~12 / 3,500 | ~60 | Android keyboard and `visualViewport`: test on a device, Playwright does not show it. |
| 17 | Chat, video: `ChatVideoCall`, `ChatVideoApp*`, `utils/chatVideo*` | ~10 / 2,900 | ~45 | The six `provide` / `inject` become plain arguments. |
| 18 | Contacts and groups: `Contacts`, `Contacts/*`, `ChatGroups/*`, the heart of a favourite (`FavoriteHeart`, also in a booking) | 11 / 3,200 | ~55 | `ContactWindow` and `ChatGroupWindow` share size, note and video: one window base. One avatar row for `ContactRow`, `ChatGroupRow`, `ContactTiles`, `ContactsStrip`, `ContactsPanel`. |
| 19 | Matching: (a) `Matching`, `EventMatchingBuilder`, `EventMatchingLanding`, `useMatches` (670 of its 890 lines are pure → `Matching.logic.ts`); (b) `MatchingMap`, `MatchList`, `MatchProfile`, `MatchQuery`, `MatchCluster` | 10 / 7,200 | (a) ~60, (b) ~60 | Two pull requests. The map writes ticks into the list the page reads, through Apollo's cache: one store for both. |

### The switch

**20. Deploy the Mithril wallet** (about 15 files)
`deployment/bare_metal/start.sh`, the nginx templates (`root …/frontend-mithril/build/`),
`deployment/hetzner_cloud/install.sh`, `frontend/Dockerfile` and the compose files, the
`e2e-tests`. `PORTED_TO_MITHRIL` holds every spec. The old wallet's stored state is flat
(`gradidoID` beside `language`), the new one's holds `member`: read the old shape once at the
start, or the switch signs every member out. Before it: a run through the whole wallet on a
real phone (keyboard, camera, installed app, a deploy while a tab is open), and the sizes of the
bundle compared with the old build.

**21. Remove the Vue wallet's specs** — three pull requests of at most 250 files
(a) `components/**` specs (216), (b) `pages`, `composables`, `layouts`, `routes`, `store`,
`plugins` (about 115), (c) `utils`, `graphql`, `locales`, the specs at the top of `src`, `test/`,
`vitest.config.js` (about 110). With (a): the old wallet's jobs leave the CI, and the `old`
projects leave `playwright.config.ts` — from here `samePicture` compares with pictures checked
in. Specs that read styles or the manifest as text and still say something
(`noForeignHosts`, `webAppManifest`, `openSans`, `themeBoot`, the dark-mode and edge specs) are
rewritten as `bun test` files against the new paths before their old file goes; the
`*.drift.spec.js` that are left hold Vue's field names and modal props, or a copy that is gone
by then: they go without a successor.

**22. Remove the Vue wallet's code** — two pull requests
(a) `components/**/*.tsx` (about 190), (b) pages, layouts, composables, store, routes, plugins,
the Vue-only utils, `main.js`, `App.tsx`, `i18n.js`, the Vue, Apollo, vee-validate, yup,
bootstrap-vue-next, ESLint and Prettier dependencies and their config files (about 150).
What `frontend-mithril` imports through `@frontend` stays.
With ESLint goes its rule for texts nobody reads: `texts.test.ts` gets its second half (every
key of `en.json` is named in `src`, with the keys put together at run time listed by prefix).

**23. One folder** — moves only: a moved file keeps its content, but for the import paths and
the build configuration the move itself changes, in the same pull request. Each of them leaves
both the build and the specs passing.
(The styles have moved with their steps, rule 6.) (a) `locales`,
`graphql`, `config` (as ESM TypeScript, without `vite-plugin-commonjs`), the remaining utils,
`public` (about 200); with the last of them the `@frontend` alias goes, once nothing imports
through it, and the old wallet's `index.html` together with `src/indexHtml.drift.test.ts`,
which has nothing left to compare. (b)
`frontend-mithril` → `frontend`. **This rename is larger than 250 files** and cannot be cut
without breaking the build in between: review it with `git diff -M --stat` (renames only), not
with CodeRabbit. Then the workflow becomes `test_frontend.yml`, with its `_skipped` companion,
and the paths other packages read change with it: the admin's specs that read the wallet's
files, `shared/src/const/frontendReadable.ts`, the path filters in `test_backend.yml` and
`test_admin_interface.yml`, `walletAssets.ts`, the root `AGENTS.md`.

## After the switch, not before

- `gradido.css` is 318 kB (47 kB gzipped) of Sass compiled: all of Bootstrap plus the template.
  The build cuts it to 74 kB (16 kB gzipped) with PurgeCSS. Compile only the Bootstrap parts in
  use, and the build gets faster too. A change of the picture's source, so not during the port.
- The placeholder build is already 115 kB of JavaScript (27 kB gzipped), nearly all of it the
  config parsed once more in the browser (`config-schema`, valibot): hand the browser the parsed
  values instead.
- Hashed class names of the CSS modules: 776 `:global(...)` in 121 files say the scope is mostly
  unused. Plain classes would make the files smaller.
