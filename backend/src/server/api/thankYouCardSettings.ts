// AI-GENERATED — not an architecture reference
import {
  dbSelectThankYouCardSettings,
  dbUpdateThankYouCardLimits,
  dbUpsertThankYouCardSettings,
} from 'database'
import {
  GradidoUnit,
  ok,
  Result,
  ThankYouCardSettingsBody,
  ThankYouCardSettingsResult,
  wrong,
} from 'shared'
import { PinDerivation } from '@/data/PinDerivation.enum'
import { createThankYouCardPinSalt, isValidThankYouCardPin } from '@/data/ThankYouCard.logic'
import { deriveKeyedPinKey } from '@/password/PinEncryptor'

// what card payment is switched on with, where the member gives no limits of their own
const FIRST_LIMITS = {
  maxPerPayment: GradidoUnit.fromString('50'),
  maxPerDay: GradidoUnit.fromString('100'),
}

/**
 * POST /api/thank-you-card/settings: changes what is given, and nothing else -- a new PIN leaves
 * limits saved meanwhile alone. A PIN switches card payment on where it is off; limits alone are
 * refused there.
 *
 * shortcut: `setThankYouCardSettings` and `setThankYouCardLimits` (GraphQL, the old wallet) keep
 * their own copy, until they go with the old wallet or a PR of its own has them share this.
 */
export async function saveThankYouCardSettings(
  { id }: { id: number },
  { pin, ...given }: ThankYouCardSettingsBody,
): Promise<Result<ThankYouCardSettingsResult>> {
  const limits = {
    maxPerPayment: given.maxPerPayment ? GradidoUnit.fromString(given.maxPerPayment) : undefined,
    maxPerDay: given.maxPerDay ? GradidoUnit.fromString(given.maxPerDay) : undefined,
  }
  if (pin === undefined) {
    const written = await dbUpdateThankYouCardLimits(id, limits)
    if (!written.success) {
      return wrong(new Error('Card payment is not switched on'))
    }
  } else {
    // a rule of the security model: the wallet's check is a suggestion
    if (!isValidThankYouCardPin(pin)) {
      return wrong(new Error('Invalid thank you card pin'))
    }
    // a fresh salt on every PIN: an old one would tell whoever saw the stored value whether it changed
    const pinSalt = createThankYouCardPinSalt()
    const pinOnly = {
      pin: deriveKeyedPinKey(pinSalt, pin),
      pinSalt,
      pinDerivation: PinDerivation.KEYED_HASH,
    }
    await dbUpsertThankYouCardSettings(
      {
        userId: id,
        ...pinOnly,
        maxPerPayment: limits.maxPerPayment ?? FIRST_LIMITS.maxPerPayment,
        maxPerDay: limits.maxPerDay ?? FIRST_LIMITS.maxPerDay,
      },
      { ...pinOnly, ...limits },
    )
  }
  const settings = await dbSelectThankYouCardSettings(id)
  if (!settings.success) {
    throw new Error(`thank-you card settings of ${id} vanished right after they were written`)
  }
  return ok({
    maxPerPayment: settings.value.maxPerPayment.toString(),
    maxPerDay: settings.value.maxPerDay.toString(),
  })
}
