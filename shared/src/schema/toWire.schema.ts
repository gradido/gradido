import * as v from 'valibot'
import { Duration } from '../data'
import { avatarColorIndex } from '../data/AvatarColor.logic'
import { transactionListParameterSchema } from './api.schema'
import {
  dateSchema,
  dateStringSchema,
  positiveIntegerSchema,
  uint32Schema,
  uuidSchema,
  uuidv4Schema,
} from './base.schema'
import { gddAmountSchema, gddAmountStringSchema } from './node.schema'
import { storedMemoSchema } from './transaction.schema'
import { aliasSchema } from './user.schema'

/** The database gives null for an empty field, the wire leaves it out: `schema`, with null read as undefined. */
function nullAsUndefined<TSchema extends v.GenericSchema>(schema: TSchema) {
  return v.pipe(
    v.nullish(schema),
    v.transform((value) => value ?? undefined),
  )
}

/** A uuid as text, from the Uuid the view hands out; any version: a creation's stand-in has the nil uuid. */
const uuidWireSchema = v.pipe(
  uuidSchema,
  v.transform((uuid) => uuid.toString()),
)

/**
 * The parameters of GET /api/transactions as the address carries them: the ids as text. A client
 * types a query by the schema's output, and a `Uuid` would travel as JSON, in quotes.
 */
export const transactionListParameterWireSchema = v.pipe(
  transactionListParameterSchema,
  v.transform(({ counterpartyGradidoId, counterpartyCommunityUuid, ...page }) => ({
    ...page,
    counterpartyGradidoId: counterpartyGradidoId && v.parse(uuidWireSchema, counterpartyGradidoId),
    counterpartyCommunityUuid:
      counterpartyCommunityUuid && v.parse(uuidWireSchema, counterpartyCommunityUuid),
  })),
)

export const durationSchema = v.pipe(
  v.union([positiveIntegerSchema, v.instance(Duration)]),
  v.transform<number | Duration, Duration>((value) => {
    if (value instanceof Duration) {
      return value
    }
    return Duration.seconds(value)
  }),
)

export const durationWireSchema = v.pipe(
  v.union([v.string(), v.instance(Duration)]),
  v.transform((value) => {
    if (value instanceof Duration) {
      return value.toString()
    }
    return value
  }),
)

/**
 * The counterparty of a booking. The real names come from the database for the colour of the
 * circle alone and stay here: other members get the finished digit (NU-017, NU-019).
 */
export const userViewSchema = v.pipe(
  v.object({
    communityUuid: uuidv4Schema,
    gradidoID: uuidv4Schema,
    alias: aliasSchema,
    avatarUpdatedAt: nullAsUndefined(dateSchema),
    // a member of another community, whose row the federation stored
    foreign: v.boolean(),
    firstName: v.nullable(v.string()),
    lastName: v.nullable(v.string()),
  }),
  v.transform(({ firstName, lastName, ...user }) => ({
    ...user,
    avatarColorIndex: avatarColorIndex(firstName, lastName),
  })),
)

export const userViewWireSchema = v.object({
  communityUuid: uuidWireSchema,
  gradidoID: uuidWireSchema,
  // a creation's stand-in carries the community's name, which is no alias
  alias: v.string(),
  avatarColorIndex: v.number(),
  avatarUpdatedAt: v.optional(dateStringSchema),
  // left out where the community is unknown or has no name
  communityName: v.optional(v.string()),
})

export const decayViewSchema = v.object({
  decay: gddAmountSchema,
  start: nullAsUndefined(dateSchema),
  end: nullAsUndefined(dateSchema),
  duration: nullAsUndefined(durationSchema),
})

export const decayViewWireSchema = v.object({
  decay: gddAmountStringSchema,
  start: v.optional(dateStringSchema),
  end: v.optional(dateStringSchema),
  duration: v.optional(durationWireSchema),
})

export const greetingViewSchema = v.object({
  motif: nullAsUndefined(v.string()), // TODO: add motif schema
  line: nullAsUndefined(v.string()), // TODO: add greeting line schema
  hasPicture: v.undefinedable(v.boolean()),
})

// TODO: combine with greeting
export const pictureViewSchema = v.object({
  motif: nullAsUndefined(v.string()), // TODO: add motif schema
  hasPicture: v.undefinedable(v.boolean()),
})

export const transactionViewSchema = v.object({
  id: uint32Schema,
  typeId: positiveIntegerSchema, // TODO: replace with transactionTypeId Schema
  amount: gddAmountSchema,
  balance: gddAmountSchema,
  balanceDate: dateSchema,
  previousBalance: nullAsUndefined(gddAmountSchema),
  decay: decayViewSchema,
  memo: storedMemoSchema,
  // null on a creation: the caller puts in the community's stand-in, the wire needs a user
  linkedUser: v.nullable(userViewSchema),
  // TODO: remove, replace with not db id
  linkId: nullAsUndefined(uint32Schema),
  viaThankYouCard: v.undefinedable(v.boolean()), // TODO: remove and compare thankYouCardLabel with undefined instead
  // TODO: use thank you card label schema
  thankYouCardLabel: nullAsUndefined(v.string()), // send row, owners used thank you card name
  greeting: nullAsUndefined(greetingViewSchema),
  picture: nullAsUndefined(pictureViewSchema),
  reaction: nullAsUndefined(v.string()), // TODO: add reaction schema,
  canReact: v.undefinedable(v.boolean()),
})

export type TransactionView = v.InferOutput<typeof transactionViewSchema>

export const transactionViewWireSchema = v.object({
  ...transactionViewSchema.entries,
  amount: gddAmountStringSchema,
  balance: gddAmountStringSchema,
  balanceDate: dateStringSchema,
  previousBalance: v.optional(gddAmountStringSchema),
  decay: decayViewWireSchema,
  linkedUser: userViewWireSchema,
})

/**
 * A page of the booking list, with the account beside it. `count` is the list's: narrowed to a
 * member, the bookings shared with them. The rest is the whole account's. On the first page of the
 * whole account: the decay from the last booking up to now, and the sum the open links hold back.
 */
export const transactionListResultSchema = v.object({
  balance: gddAmountStringSchema,
  count: v.number(),
  // links not redeemed, expired ones included: what the list of links pages against
  linkCount: v.number(),
  // links that can still be redeemed
  openLinkCount: v.number(),
  decayToNow: v.optional(
    v.object({
      ...decayViewWireSchema.entries,
      // after the decay, less what the open links hold back
      balance: gddAmountStringSchema,
    }),
  ),
  // 0 where links are open that hold nothing back any more
  openLinksAmount: v.optional(gddAmountStringSchema),
  transactions: v.array(transactionViewWireSchema),
})
export type TransactionListResult = v.InferOutput<typeof transactionListResultSchema>
