import * as v from 'valibot'
import { calculationSchema } from '@/data/Calculator.logic'
import { DeviceStoreBasicType } from './DeviceStore'
import { MemberStore } from './MemberStore'

/** How a till is set up. Each value falls back on its own: one unusable takes no other along. */
export const calculatorPrefsSchema = v.object({
  /** of a sum, what is thanked in Gradido */
  percent: v.fallback(v.pipe(v.number(), v.minValue(0), v.maxValue(100)), 100),
  /** what one Gradido buys, in `currency` */
  factor: v.fallback(v.pipe(v.number(), v.gtValue(0)), 1),
  currency: v.fallback(v.pipe(v.string(), v.nonEmpty()), '€'),
  showDankBar: v.fallback(v.boolean(), true),
  sound: v.fallback(v.boolean(), true),
})

/** In the old wallet's key and form. */
export const calculatorPrefs = new MemberStore(
  'calculator-prefs',
  v.fallback(calculatorPrefsSchema, v.parse(calculatorPrefsSchema, {})),
  DeviceStoreBasicType.Object,
)

/**
 * The amount a thank-you card is to pay next, in the old wallet's key and form: on the device, as
 * the phone's own camera opens the card's page in another tab. The payment takes it (removes it).
 */
export const parkedAmount = new MemberStore(
  'calculator-parked-amount',
  v.fallback(
    v.nullable(
      v.object({
        amount: v.number(),
        /** when it was parked, in ms */
        at: v.number(),
        /** what is left to pay otherwise, in `currency`; neither where all is thanked */
        fiat: v.optional(v.number()),
        currency: v.optional(v.string()),
        /** what the calculator showed, for the way back */
        calculation: v.optional(calculationSchema),
      }),
    ),
    null,
  ),
  DeviceStoreBasicType.Object,
  // the sale at a till ends with who runs it
  { removeOnLogout: true },
)

// time for the way through the phone's camera, and still the same sale
const PARKED_FOR_MS = 10 * 60 * 1000

/** The parked amount as long as it counts. */
export function freshParkedAmount() {
  const parked = parkedAmount.forSignedInMember().state
  const age = parked ? Date.now() - parked.at : Number.NaN
  // one from the future: the clock was put back
  return parked && age >= 0 && age <= PARKED_FOR_MS ? parked : undefined
}

/**
 * The memo a till's card payments go out with: learned at the payment, where it is needed, by this
 * device for this member -- whoever takes card payments does it at the same till every day.
 */
export const thankYouCardMemo = new MemberStore(
  'thank-you-card-memo',
  v.fallback(v.string(), ''),
  DeviceStoreBasicType.String,
)
