// AI-GENERATED — not an architecture reference
import { THANK_YOU_GREETING_PICTURE_PATH } from 'shared/browser'
import { BACKEND_ORIGIN } from '@/rest/client'

/**
 * The photo of an open link's greeting, as an address an <img> shows; null where none comes: the
 * link is not open any more, the answer is no picture, the line. The caller revokes the address.
 *
 * Fetched, not named in an <img>: in development the server is another origin than the wallet,
 * and its `Cross-Origin-Resource-Policy` turns an <img> away while it answers a fetch.
 */
export async function greetingPicture(code: string): Promise<string | null> {
  try {
    const response = await fetch(
      `${BACKEND_ORIGIN}${THANK_YOU_GREETING_PICTURE_PATH}/${encodeURIComponent(code)}`,
      { cache: 'no-store', credentials: 'omit' },
    )
    const blob = response.ok ? await response.blob() : null
    return blob?.type === 'image/jpeg' ? URL.createObjectURL(blob) : null
  } catch {
    return null
  }
}
