// AI-GENERATED — not an architecture reference

/**
 * The colour of a member's avatar circle where it shows initials instead of a picture: in the
 * wallet, in the admin, on the printed card and the cheque, and as the index the server sends
 * for members whose real names the browser no longer receives (NU-017).
 *
 * ⛔ Do not fix or improve the hash, the seed, or the palette: a circle colour is printed on
 * cards members hand out and cannot take back (AS-010).
 */

export const AVATAR_COLOR_PALETTE = [
  { bg: '#4A5568', text: '#FFFFFF' }, // Slate Blue
  { bg: '#2C7A7B', text: '#FFFFFF' }, // Teal
  { bg: '#805AD5', text: '#FFFFFF' }, // Purple
  { bg: '#DD6B20', text: '#FFFFFF' }, // Orange
  { bg: '#3182CE', text: '#FFFFFF' }, // Blue
  { bg: '#38A169', text: '#FFFFFF' }, // Green
  { bg: '#E53E3E', text: '#FFFFFF' }, // Red
  { bg: '#6B46C1', text: '#FFFFFF' }, // Indigo
  { bg: '#2B6CB0', text: '#FFFFFF' }, // Dark Blue
  { bg: '#9C4221', text: '#FFFFFF' }, // Brown
]

// charCodeAt gives UTF-16 code units and << coerces to 32-bit integers, in the browser as on
// the server, so the two cannot disagree
const stringToIndex = (str: string): number => {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
  }
  return Math.abs(hash % AVATAR_COLOR_PALETTE.length)
}

/**
 * The palette entry a seed maps to. The seed is the initials where they exist and the name
 * otherwise -- the order the wallet has always used.
 */
export const avatarPaletteEntry = (seed: unknown): { bg: string; text: string } =>
  AVATAR_COLOR_PALETTE[stringToIndex(String(seed ?? ''))]

/**
 * The palette index for a member's circle, from the same seed the wallet has always
 * hashed: first character of first and last name, RAW. The case sensitivity is part of
 * the promise — "bh" and "BH" are different colours, and the uppercasing a member sees
 * on screen is CSS, which never reaches the hash (see avatarLettering).
 *
 * Exempt from Result on purpose: any input, including null and empty names, produces a
 * valid index — there is no failure to model.
 */
export const avatarColorIndex = (firstName?: string | null, lastName?: string | null): number =>
  stringToIndex(`${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`)
