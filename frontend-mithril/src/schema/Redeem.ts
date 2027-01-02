// AI-GENERATED — not an architecture reference
import { dateSchema } from 'shared/browser'
import * as v from 'valibot'
import { gddSchema, greetingSchema } from './Transaction'

const memberLinkEntries = {
  amount: gddSchema,
  memo: v.string(),
  createdAt: dateSchema,
  validUntil: dateSchema,
  redeemedAt: v.nullable(dateSchema),
  deletedAt: v.nullable(dateSchema),
  senderUser: v.object({ gradidoID: v.string(), alias: v.string() }),
  greeting: v.nullable(greetingSchema),
  // the small picture of a sender who shows their face, in base64
  senderAvatar: v.nullable(v.string()),
}

/** What a code in the address is: a member's link, of this community or another, or a contribution link. */
export const redeemLinkSchema = v.pipe(
  v.object({
    queryTransactionLink: v.variant('__typename', [
      v.object({ __typename: v.literal('TransactionLink'), ...memberLinkEntries }),
      v.object({
        __typename: v.literal('ForeignTransactionLink'),
        ...memberLinkEntries,
        senderCommunity: v.object({ uuid: v.string() }),
        // it brings its photo along, in base64
        picture: v.nullable(v.string()),
      }),
      v.object({ __typename: v.literal('ContributionLink'), amount: gddSchema, memo: v.string() }),
    ]),
  }),
  v.transform(({ queryTransactionLink }) => queryTransactionLink),
)
export type RedeemLink = v.InferOutput<typeof redeemLinkSchema>
export type MemberLink = Exclude<RedeemLink, { __typename: 'ContributionLink' }>
