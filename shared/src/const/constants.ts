export * from './frontendReadable'

export const LOG4JS_BASE_CATEGORY_NAME = 'shared'

// gradido transaction logic constants
// for transaction links
export const CODE_VALID_DAYS_DURATION = 14

// for contributions
// 1'000 gdd = 10'000'000 gdd cent
export const MAX_CREATION_AMOUNT = 10000000n

// input validation
export const CONTRIBUTIONLINK_NAME_MAX_CHARS = 100
export const CONTRIBUTIONLINK_NAME_MIN_CHARS = 5
// memo travels with a transaction: it is stored in a varchar(512) column and is
// re-validated by the dlt-connector, so these bounds must not be widened here.
export const MEMO_MAX_CHARS = 512
export const MEMO_MIN_CHARS = 5
// the subject of a transaction's mail
export const SUBJECT_MIN_CHARS = 5
export const SUBJECT_MAX_CHARS = 100
// the least amount a member can type: one hundredth, the finest an amount is written in
export const AMOUNT_MIN = 0.01
// a person-to-person message carries no amount and is stored in no varchar column,
// so it can be roomier than a memo. A short reply like "Yes" has to pass as well.
//
// 5000 characters (it was 2000 until 12.10.2026): some 700 words, three pages. What bounds it
// is not the column -- `chat_messages.body` is a `text` of 65,535 bytes, and the heaviest 5000
// characters MaxLength lets through are 35,000 -- but the request a message travels in, with
// its picture beside it: 100 KB, within this community and on the way to another one. The
// sums stand at CHAT_IMAGE_MAX_BYTES below; chatImageBudget.test.ts and
// commandRequestBytes.test.ts (core) hold them. Whoever raises this again reads both first:
// at some 5,500 characters the first of them no longer holds.
export const MESSAGE_MAX_CHARS = 5000
export const MESSAGE_MIN_CHARS = 1
// a message or a note in the thread of a contribution: what its varchar column takes
export const CONTRIBUTION_MESSAGE_MAX_CHARS = 2000
// a support request (SUA-015, SUA-020): its words are those of a message -- MESSAGE_MAX_CHARS
// bounds them, for the reason given there -- and at least a few of them. A member files at most
// so many requests in 24 hours, and the thread of a request holds at most so many messages of the
// dialog, and as many internal notes of the moderation besides: each kind counts on its own, so
// that a note reaches the member in no number. The wallet (frontend/src/validationSchemas.js) and
// the admin (admin/src/data/SupportTicket.logic.ts) take them from here.
export const SUPPORT_TICKET_TEXT_MIN_CHARS = 5
export const SUPPORT_TICKETS_PER_DAY_MAX = 10
export const SUPPORT_TICKET_MESSAGES_MAX = 100
// matching: what a member writes about themselves, and the long form of a single
// entry. Both are `text` columns, so the database bound is 65535 BYTES — under
// utf8mb4 an emoji costs four of them, and hitting that bound surfaces as a raw
// driver error. These caps keep the failure a validation message instead, and they
// also cap what is forwarded to the GMS.
export const ABOUT_ME_MAX_CHARS = 2000
export const MATCHING_ENTRY_DETAILS_MAX_CHARS = 2000
// The one sentence of an entry: the length of its column (`matching_entries.summary`,
// varchar(160)), and of the field the wallet's form takes it in.
export const MATCHING_ENTRY_SUMMARY_MAX_CHARS = 160
// The name of the language model that wrote a message to a contribution: the length of its
// column (`contribution_messages.ai_model`, varchar(64)). Model ids run some 25 characters today.
export const AI_MODEL_MAX_CHARS = 64
// A community's own rules for Crea's support letters (crea_support_rules): some ten pages. They go
// with every question of the support's chat and are paid for with it, and they travel to the
// server in one request, which takes 100 KB.
export const CREA_SUPPORT_RULES_MAX_CHARS = 30_000

// matching, the keying of an entry: a language model turns the one sentence a member
// wrote into the words their entry can be found under, plus seven fields saying what
// it is about. Those words go on to the GMS and into a vocabulary every community
// shares, so these bounds are the second set that has to agree across the two
// repositories - same names, same values, in the GMS's own `shared` package.
//
// The split of duties behind them: here the model's answer is cleaned, so anything
// over a bound is dropped and logged against the entry it came from. The GMS refuses
// it outright, because it is the last place before a table every community reads.
//
// A key word is one German word - a compound and its parts, an activity, a person -
// so 64 characters is far past any real one (the longest anyone writes down is around
// 40). What this catches is not a long word but a model that answered with a sentence.
export const KEY_WORD_MAX_CHARS = 64
// Measured over 735 entries the model coins 5,8 key words per entry, so this is
// roughly eleven times what one really carries - enough to bound a runaway answer
// without ever touching a real one.
export const MAX_KEY_WORDS_PER_ENTRY = 64
// subject, activity, category, area, actor, sought actor - all asked for as one word.
export const KEY_FIELD_MAX_CHARS = 64
// Traits - condition, level, material, professional or private, who it is for - may be
// short phrases rather than single words, so only their number and length are bounded.
export const MAX_KEY_TRAITS_PER_ENTRY = 16
export const KEY_TRAIT_MAX_CHARS = 64
// Which version of the keying instruction produced an entry's fields. Stored against
// the entry so that improving the instruction reaches the entries written before it,
// instead of only the ones written after.
export const INSTRUCTION_VERSION_MAX_CHARS = 32
// How many words one call may report to the GMS vocabulary. A whole batch's worth is
// collected and then sent in chunks of this size, so it is a chunk size rather than a
// ceiling on what a batch may coin.
export const MAX_REPORTED_KEY_WORDS = 500
// How many vocabulary words one call may fetch from the GMS.
export const MATCHING_VOCABULARY_PAGE_MAX = 5000

// avatar: the profile picture a member sets for their own account. One upload produces
// two JPEGs, and both travel in the same mutation — so these two limits share one
// budget rather than each having their own.
//
// The budget is the request body limit: express's default 100 KB (createServer.ts calls
// json() with no argument). Base64 grows bytes by about 37%, so the two images together
// must stay under roughly 73 KB for the request to fit with its query text around it.
// 60 + 10 comes to 70 KB, arriving as about 96 KB of string.
//
// Keeping our own limits below what express accepts is the point: a member who is over
// budget has to get "Avatar image too large" from us, not a bare 413 from the framework
// that says nothing about which picture or by how much.
//
// Both are backstops for a client that did not do its own step-down, not values anyone
// should reach — the browser targets ~55 KB and ~8 KB respectively.
export const AVATAR_FULL_MAX_BYTES = 60 * 1024
export const AVATAR_SMALL_MAX_BYTES = 10 * 1024
// The sides the wallet draws the two squares at (AVATAR_FULL_SIZE and AVATAR_SMALL_SIZE there),
// and the most the server takes: it decodes both renditions and encodes them again
// (reencodeJpegImage in core), so the pixels are what a picture costs it, not the bytes. A
// picture may be smaller, and need not be square; it may not be larger on either side.
//
// The byte limits above hold for what is stored as well. Measured 05.10.2026 with
// rust-image-ffi 0.2.1 on 150,000 generated pictures per rendition, encoded the way the wallet
// does: every small one fitted again at the quality it came in with, and of the 143,163 full
// ones that fitted on the way in, one did not fit again and seven lost one quality step.
export const AVATAR_FULL_MAX_SIDE = 512
export const AVATAR_SMALL_MAX_SIDE = 128
// A JPEG begins with these two bytes and ends with these two. Checking both ends is still
// not format validation -- only a decoder could say whether the pixels in between are a
// picture -- but it is what can be had without one, and it is the check that costs nothing:
// asked first, before a picture a member sends is decoded and encoded again, and the only one
// for a picture that arrives from another community.
//
// Checking the end as well as the start matters more than it looks. `FFD8` alone accepts
// a three-byte payload, so the column would take arbitrary data from anyone who prefixes
// it correctly. A file that also ends in `FFD9` has at least been through something that
// produces JPEG structure.
export const JPEG_MAGIC_BYTES = [0xff, 0xd8]
export const JPEG_END_BYTES = [0xff, 0xd9]

// chat: a picture in a chat message (P7). One size for every picture, within this community and
// across its border (E-046). To a member of another community the picture travels as base64 in
// the request that carries its message (peer-api chatMessage), and the federation service takes
// FEDERATION_REQUEST_MAX_BYTES at most. Sealing adds 41 bytes to the JSON, whatever its length
// (SEAL_OVERHEAD_BYTES in core), so what fits within this community, below, fits across its
// border as well. The sending server still measures the finished request and refuses it before
// anything is filed (sealedRequestFits in core): a backstop, should one of the limits grow.
//
// Within this community the picture travels as base64 in the same mutation as the text, under
// express's 100 KB as well (backend/src/server/createServer.ts), as the two avatar renditions do,
// and every text fits beside it: 35 KB arrive as 47,788 characters of base64, the text is at
// most 45,000 bytes (chatImageBudget.test.ts says which characters and holds the sum), the
// query around them some 1.5 KB.
//
// A backstop, as the avatar's limits are: the wallet encodes the picture under 32 KB (an area of
// 800 x 600). That target belongs to the wallet, as AVATAR_*_TARGET_BYTES do.
export const CHAT_IMAGE_MAX_BYTES = 35 * 1024
// The bounds on width and height. They are asked twice: of the size the sender gives, before
// any work is done, and by the decoder of the picture itself, when the server encodes it again
// (acceptAndReencodeChatMessageImage in core). The wallet's pictures have the area of 800 x 600
// whatever their format: a long screenshot comes to about 393 x 1220, a panorama to 924 x 520.
export const CHAT_IMAGE_MAX_SIDE = 4096
// The area of 800 x 600 (480,000 pixels), rounded up: a picture scaled to that area in the
// wallet may come out a little over it (924 x 520 = 480,480).
export const CHAT_IMAGE_MAX_PIXELS = 500_000

// thank-you greeting: the picture of a greeting that carries a photo of the member's own (ZE-019),
// in two renditions. The small one is a chat picture in every bound -- CHAT_IMAGE_MAX_BYTES,
// CHAT_IMAGE_MAX_SIDE, CHAT_IMAGE_MAX_PIXELS --: it is what the booking of an accepted greeting
// shows in the conversation of the two.
//
// The large one serves the page the link opens as, where the picture stands some 1000 pixels wide
// on a phone's and on a computer's screen alike. It comes in a request of its own, after the link:
// the two together do not fit express's 100 KB (backend/src/server/createServer.ts), and one of
// 72 KB arrives as 98,304 characters of base64 with some hundred bytes of query around it
// (thankYouPictureBudget.test.ts holds the sum).
//
// A backstop, as the chat picture's limit is: the wallet encodes it under 68 KB, at 1080 x 750
// at most (810,000 pixels). Each side is bounded by CHAT_IMAGE_MAX_SIDE, as a chat picture's.
export const THANK_YOU_PICTURE_LARGE_MAX_BYTES = 72 * 1024
export const THANK_YOU_PICTURE_LARGE_MAX_PIXELS = 850_000
// What is stored of either rendition is not what came in: the picture is served to whoever holds
// the link's code, so the server decodes it and encodes the pixels again (reencodeJpegImage in
// core), within the same bounds. Its encoder writes a picture at the quality it came in with to
// the size it came in with (measured 04.10.2026 with rust-image-ffi 0.2.0 on pictures encoded
// the way the wallet does), so what the wallet sends under its target fits its bound again.

// alias: how often a member may pick a name, and over what stretch. Four a year is
// not a tidiness rule -- it is the brake against somebody cycling through near-misses
// of a popular name to catch payments meant for its owner. The confirmation dialog
// guards against typos; this guards against hoarding, and the two must not be confused.
//
// What is counted is picks, not renames: a name the system handed out costs nothing
// until the member adopts it, and coming back to a name they already own is free,
// because no name enters their possession. So four is more generous than it reads.
export const ALIAS_QUOTA_PER_WINDOW = 4
export const ALIAS_QUOTA_WINDOW_MS = 365 * 24 * 60 * 60 * 1000

// password hashing: a login is admitted to the hashing threads only while what waits there
// already would be served within this time -- queued jobs times the measured duration of one
// derivation, spread over the threads. Over it the login is refused at once with "try again
// later", instead of piling up logins the server cannot serve (HashingPool in shared-native).
export const PASSWORD_HASH_MAX_EXPECTED_WAIT_MS = 3500

// authentication
// A foreign community counts as reachable for this long after it last answered its community
// infos correctly. The dht-node asks a peer at most once per its SUCCESSTIME (2 minutes), each
// time the peer connects; 10 minutes leave room for a few rounds that went wrong.
export const FEDERATION_AUTHENTICATION_TIMEOUT_MS = 60 * 1000 * 10
// a request to another community, until its whole answer is read: without it, a community that
// accepts the connection and never answers holds the dht-node's check of it for the 300 s of
// fetch's own limit, and one that does not accept it for the 10 s of the connect timeout
export const FEDERATION_REQUEST_TIMEOUT_MS = 5000
export const FEDERATION_REQUEST_TIMEOUT_S = 5
// The largest request body the federation service takes (its Elysia server refuses a longer one
// with 413), and what a community sending to another measures a sealed chat message against.
export const FEDERATION_REQUEST_MAX_BYTES = 100 * 1024
export const GRADIDO_REALM = 'gradido'

// communication with frontend
export const DEFAULT_PAGINATION_PAGE_SIZE = 25

/** What an hour of work for the community is worth: 1 hour = 20 GDD. */
export const GDD_PER_HOUR = 20

/**
 * The grace period of an assisted registration (EM-013): an account whose address was
 * never confirmed keeps full access for this long after it was created, and is then
 * narrowed down until the guest confirms (see the backend's RESTRICTED_WHILE_UNCONFIRMED).
 *
 * A constant, not a setting (rule E-020) — and deliberately gentle to get wrong: past
 * the deadline nothing is deleted and nothing expires, the account only waits.
 */
export const CONFIRMATION_GRACE_PERIOD_HOURS = 24

/** More entries than this and the smallest share drops under 10 GDD; the window stops at 10. */
export const FIRST_CREATION_MAX_ENTRIES = 10

export const THANK_YOU_CARD_LABEL_MAX_CHARS = 64
export const FRONTEND_CONTRIBUTIONS_ITEM_ANCHOR_PREFIX = 'contributionListItem-'
export const FRONTEND_LOGIN_ROUTE = 'login'

// Mirrors the users.salutation column (varchar 255, migration 0105); the admin field
// carries the same limit, so an over-long value is stopped before it gets here.
export const SALUTATION_MAX_LENGTH = 255

// available languages
export const AVAILABLE_LOCALS = [
  'en',
  'de',
  'es',
  'fr',
  'nl',
  'it',
  'tr',
  'ru',
  'pt',
  'el',
] as const
// TODO: decide if we use en as default
export const DEFAULT_LANGUAGE = 'de'

// 10 minutes default cache timeout, it is for auto correcting, when cache invalidation don't work properly in any cases,
// the cached data set will be updated after 10 minutes
export const DEFAULT_CACHE_TIMEOUT_MS = 10 * 60 * 1000

/*
 * The passworth hashing options which where used in production since start
 */
export const DEFAULT_PASSWORD_HASHING = {
  opsLimit: 10,
  memLimit: 33554432,
}

/**
 * ⛔ For tests only: argon2id's minimums and a single thread, so a test suite does not spend
 * its time on 32 MiB derivations. A hash derived with it matches no production hash, and
 * must never be written anywhere a production login reads.
 */
export const MINIMAL_PASSWORD_HASHING = {
  opsLimit: 1,
  memLimit: 8192,
  threadCount: 1,
}
