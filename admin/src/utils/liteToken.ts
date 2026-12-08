// AI-GENERATED — not an architecture reference
import * as v from 'valibot'
import { readAuthToken, tokenSubject } from './authToken'

/**
 * The wallet's long-lived sign-in on this device ("Angemeldet bleiben", frontend/src/utils/
 * liteToken.js): the token it keeps beside the session of the hour, under a key of its own, with
 * the member it belongs to. It reaches the harmless part of the wallet only (backend LITE_RIGHTS),
 * nothing of the admin's.
 *
 * The admin reads it once its own session is over, for two things and nothing else (Bernd,
 * 08.12.2026): the bar's question for its numbers, which also stand on the app's icon
 * (walletNews.store), and where the moderator's next click leads -- into the wallet that goes on
 * with it, not to the sign-in (graphql/client.ts). It never writes it, and it signs nobody in or
 * out with it.
 *
 * ⛔ As in the wallet, it counts only for the member it belongs to, and only while the token kept
 * for both apps (`auth-token`) names that member too, run out or not: that token says who is
 * signed in on this device. The two apps share no code: the rule is written down in both, and the
 * key is held by a test in each.
 */
export const LITE_TOKEN_KEY = 'gradido-lite-token'

const keptSchema = v.object({ token: v.pipe(v.string(), v.nonEmpty()), member: v.string() })

/** The token kept for `member` (a gradidoID) while `auth-token` names them too, or null. */
export const readLiteToken = (member: string | null | undefined, win: Window = window) => {
  try {
    const kept = v.safeParse(
      keptSchema,
      JSON.parse(win.localStorage.getItem(LITE_TOKEN_KEY) ?? 'null'),
    )
    return kept.success &&
      kept.output.member === member?.toLowerCase() &&
      tokenSubject(readAuthToken(win)?.token) === kept.output.member
      ? kept.output.token
      : null
  } catch {
    // Private mode, or something that is no JSON.
    return null
  }
}
