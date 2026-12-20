import { communityNameSchema } from 'config-schema'
import * as v from 'valibot'
import { Duration } from '../data'
import { TransactionTypeId } from '../enum'
import {
  dateSchema,
  dateStringSchema,
  positiveIntegerSchema,
  uint32Schema,
  uuidv4Schema,
  uuidv4StringSchema,
} from './base.schema'
import { gddAmountSchema, gddAmountStringSchema } from './node.schema'
import { memoSchemaWithMessages } from './transaction.schema'
import { aliasSchema } from './user.schema'

export const durationSchema = v.pipe(
  v.union([v.instance(Duration), v.bigint()]),
  v.transform((value) => {
    if (value instanceof Duration) {
      return value
    }
    return new Duration(value)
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

export const userViewSchema = v.object({
  communityUuid: uuidv4Schema,
  // communityName: communityNameSchema,
  gradidoID: uuidv4Schema,
  alias: aliasSchema,
  // avatarColorIndex: v.number(),
  avatarUpdatedAt: v.undefinedable(dateSchema),
})

export const userViewWireSchema = v.object({
  ...userViewSchema.entries,
  communityUuid: uuidv4StringSchema,
  gradidoID: uuidv4StringSchema,
  avatarUpdatedAt: v.undefinedable(dateStringSchema),
})

export const decayViewSchema = v.object({
  decay: gddAmountSchema,
  start: v.undefinedable(dateSchema),
  end: v.undefinedable(dateSchema),
  duration: v.undefinedable(durationSchema),
})

export const decayViewWireSchema = v.object({
  decay: gddAmountStringSchema,
  start: v.undefinedable(dateStringSchema),
  end: v.undefinedable(dateStringSchema),
  duration: v.undefinedable(durationWireSchema),
})

export const greetingViewSchema = v.object({
  motif: v.undefinedable(v.string()), // TODO: add motif schema
  line: v.undefinedable(v.string()), // TODO: add greeting line schema
  hasPicture: v.undefinedable(v.boolean()),
})

// TODO: combine with greeting
export const pictureViewSchema = v.object({
  motif: v.undefinedable(v.string()), // TODO: add motif schema
  hasPicture: v.undefinedable(v.boolean()),
})

export const transactionViewSchema = v.object({
  id: uint32Schema,
  typeId: positiveIntegerSchema, // TODO: replace with transactionTypeId Schema
  amount: gddAmountSchema,
  balance: gddAmountSchema,
  balanceDate: dateSchema,
  previousBalance: gddAmountSchema,
  decay: decayViewSchema,
  memo: memoSchemaWithMessages(),
  linkedUser: userViewSchema,
  // TODO: remove, replace with not db id
  linkId: v.undefinedable(uint32Schema),
  viaThankYouCard: v.undefinedable(v.boolean()), // TODO: remove and compare thankYouCardLabel with undefined instead
  // TODO: use thank you card label schema
  thankYouCardLabel: v.undefinedable(v.string()), // send row, owners used thank you card name
  greeting: v.undefinedable(greetingViewSchema),
  picture: v.undefinedable(pictureViewSchema),
  reaction: v.undefinedable(v.string()), // TODO: add reaction schema,
  canReact: v.undefinedable(v.boolean()),
  answered: v.undefinedable(v.boolean()),
})

export type TransactionView = v.InferOutput<typeof transactionViewSchema>

export const transactionViewWireSchema = v.object({
  ...transactionViewSchema.entries,
  amount: gddAmountStringSchema,
  balance: gddAmountStringSchema,
  balanceDate: dateStringSchema,
  previousBalance: gddAmountStringSchema,
  decay: decayViewWireSchema,
  linkedUser: userViewWireSchema,
})
