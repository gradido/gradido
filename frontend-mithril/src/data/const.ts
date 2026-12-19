export const FORGOT_PASSWORD_LINK = '/forgot-password/reset-password'

// how long before the session's end the member is asked
export const WARNING_SECONDS = 75
// how long the token must still be valid for a request
export const FULL_AUTH_TOKEN_VALID_BUFFER_MS = 5000

export const RESOURCE_RELOAD_MIN_AGE_MS = 100
// TODO: move into config
export const RESOURCE_VOLATILE_AGE_MS = 1000 * 60
export const LOADING_SPINNER_THRESHOLD_MS = 100

// the amount parked for a thank-you card (store/calculator.ts): `<name>:<gradidoID>`, as the old
// wallet. Here for Session, which removes it at the sign-out and is what that store is made with.
export const PARKED_AMOUNT_NAME = 'calculator-parked-amount'
