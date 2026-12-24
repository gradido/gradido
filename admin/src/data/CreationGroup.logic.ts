// AI-GENERATED — not an architecture reference

/**
 * The tag a group's name suggests: every letter -- umlauts and other accents too -- and digit,
 * lowercased, spaces as one hyphen -- none at the ends --, the rest dropped. The server only refuses whitespace, so what
 * is left is a valid tag.
 */
export const tagFromName = (name: string) =>
  name
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}-]/gu, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
