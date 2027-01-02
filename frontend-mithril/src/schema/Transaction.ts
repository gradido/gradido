import { dateSchema, decimalStringSchema, TransactionTypeId } from 'shared/browser'
import * as v from 'valibot'

/** An amount as the server sends it -- a decimal as text, to lose no digit on the way -- as a number. */
export const gddSchema = v.pipe(decimalStringSchema, v.transform(Number))

const decaySchema = v.object({
  decay: gddSchema,
  start: v.optional(dateSchema),
  end: v.optional(dateSchema),
})

const bookingPictureSchema = v.object({
  motif: v.optional(v.string()),
  hasPicture: v.optional(v.boolean()),
})
export type BookingPicture = v.InferOutput<typeof bookingPictureSchema>

/** A booking of the member's list, as the page shows it. */
export const bookingSchema = v.object({
  id: v.number(),
  typeId: v.picklist([
    TransactionTypeId.CREATION,
    TransactionTypeId.SEND,
    TransactionTypeId.RECEIVE,
  ]),
  amount: gddSchema,
  balance: gddSchema,
  previousBalance: v.optional(gddSchema, '0'),
  balanceDate: dateSchema,
  decay: decaySchema,
  memo: v.string(),
  // a creation's is the community, by its name
  linkedUser: v.object({
    communityUuid: v.string(),
    communityName: v.optional(v.string()),
    gradidoID: v.string(),
    alias: v.string(),
    avatarColorIndex: v.number(),
    avatarUpdatedAt: v.optional(dateSchema),
  }),
  linkId: v.optional(v.number()),
  viaThankYouCard: v.optional(v.boolean()),
  thankYouCardLabel: v.optional(v.string()),
  // the picture of the greeting the booking was made from, or of the transfer: a motif or a photo
  greeting: v.optional(bookingPictureSchema),
  picture: v.optional(bookingPictureSchema),
})
export type Booking = v.InferOutput<typeof bookingSchema>

/** A page of the booking list (`GET /api/transactions`). */
export const bookingListSchema = v.object({
  count: v.number(),
  // links not redeemed, expired ones included: what the list of links pages against
  linkCount: v.number(),
  // links that can still be redeemed
  openLinkCount: v.number(),
  // the decay from the newest booking up to now, on the whole account's first page
  decayToNow: v.optional(v.object({ ...decaySchema.entries, balance: gddSchema })),
  // what the open links hold back, on the whole account's first page where links are open
  openLinksAmount: v.optional(gddSchema),
  transactions: v.array(bookingSchema),
})
export type BookingList = v.InferOutput<typeof bookingListSchema>

/** A page of the member's own links not redeemed, expired ones included (`listTransactionLinks`). */
/** The greeting a link carries: a motif or a photo, its first line, for whom. */
export const greetingSchema = v.object({
  motif: v.nullable(v.string()),
  line: v.nullable(v.string()),
  recipientName: v.nullable(v.string()),
  hasPicture: v.boolean(),
})
export type Greeting = v.InferOutput<typeof greetingSchema>

/** Both renditions of a greeting's photo as base64, the large one null where none is filed. */
export const greetingRenditionsSchema = v.object({
  small: v.nullable(v.string()),
  large: v.nullable(v.string()),
})

/** A link the member just made, with what it is handed on. */
export const createdLinkSchema = v.pipe(
  v.object({
    createTransactionLink: v.object({
      id: v.number(),
      amount: gddSchema,
      memo: v.string(),
      link: v.string(),
      validUntil: dateSchema,
      greeting: v.nullable(greetingSchema),
    }),
  }),
  v.transform(({ createTransactionLink }) => createTransactionLink),
)
export type CreatedLink = v.InferOutput<typeof createdLinkSchema>

export const transactionLinkListSchema = v.pipe(
  v.object({
    listTransactionLinks: v.object({
      links: v.array(
        v.object({
          id: v.number(),
          amount: gddSchema,
          // the amount and what it would lose to the decay until it runs out: held back from the balance
          holdAvailableAmount: gddSchema,
          memo: v.string(),
          link: v.string(),
          validUntil: dateSchema,
          greeting: v.nullable(greetingSchema),
        }),
      ),
    }),
  }),
  v.transform(({ listTransactionLinks }) => listTransactionLinks.links),
)
export type TransactionLink = v.InferOutput<typeof transactionLinkListSchema>[number]

/** A page of the GDT entries; `count` 0 where the GDT server holds none for the member. */
export const gdtListSchema = v.object({
  listGDTEntries: v.object({
    count: v.number(),
    gdtEntries: v.array(
      v.object({
        id: v.number(),
        amount: v.number(),
        date: dateSchema,
        comment: v.string(),
        gdtEntryType: v.picklist([
          'FORM',
          'CVS',
          'ELOPAGE',
          'ELOPAGE_PUBLISHER',
          'DIGISTORE',
          'CVS2',
          'GLOBAL_MODIFICATOR',
        ]),
        factor: v.number(),
        gdt: v.number(),
      }),
    ),
  }),
})
export type GdtList = v.InferOutput<typeof gdtListSchema>
export type GdtEntry = GdtList['listGDTEntries']['gdtEntries'][number]
