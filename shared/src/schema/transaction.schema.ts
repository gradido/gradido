import * as v from 'valibot'
import { MEMO_MAX_CHARS } from '../const/constants'

export const memoSchema = v.pipe(v.string(), v.maxLength(MEMO_MAX_CHARS))
export type Memo = v.InferOutput<typeof memoSchema>

/**
 * The code of a link to redeem, as an address carries it: a transaction link's 24 hex
 * characters (backend, `transactionLinkCode`), a contribution link's the same with `CL-` before.
 */
export const redeemCodeSchema = v.pipe(v.string(), v.regex(/^(CL-)?[0-9a-f]{24}$/))
