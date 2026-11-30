// AI-GENERATED — not an architecture reference
import * as v from 'valibot'

// TODO: check if it make sense to work with mithril decoded route and remove all raw route manipulation functions use
/**
 * A page of this site, as it came: for an address from outside that says where to go on (the
 * `?redirect=` of the hand-over, the `?admin=` of the admin's way back). Its query and hash stay.
 * - Exactly one slash at its start: an address with a protocol has none, and `//host` is
 *   another host to a browser.
 * - No backslash, which a browser reads as a slash (`/\host`).
 * - No space or control character, which a browser drops before it reads (`/<tab>/host`).
 */
export const ownPathSchema = v.pipe(
  v.string(),
  // a page with its query fits many times over
  v.maxLength(512),
  v.regex(/^\/(?![/\\])[^\\]*$/),
  v.check((path) => [...path].every((char) => char > ' ' && char !== '\u007f')),
)

export type OwnPathInput = v.InferInput<typeof ownPathSchema>
export type OwnPath = v.InferOutput<typeof ownPathSchema>
