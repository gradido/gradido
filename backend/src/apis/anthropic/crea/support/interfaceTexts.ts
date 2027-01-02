// AI-GENERATED — not an architecture reference
// The wallet's own German texts, bundled when the backend is built: what Crea says about a menu or
// a button is what stands there in the release the server runs. The one import from `frontend` --
// a copy kept here would be the text of an older release. backend/turbo.json names the file as an
// input of the build.
import de from '../../../../../../frontend/src/locales/de.json'

interface Texts {
  [key: string]: string | Texts
}

// What a member reads only when something went wrong, or a screen reader alone: it says nothing
// about where to find a function.
const LEFT_OUT = /functionTests|validation|aria|error|refused/i

/** One line per text: where it stands in the interface, and what the member reads there. */
export function interfaceLines(texts: Texts, path = ''): string[] {
  return Object.entries(texts).flatMap(([key, text]) => {
    const place = path + key
    if (typeof text !== 'string') {
      return interfaceLines(text, `${place}.`)
    }
    return LEFT_OUT.test(place) ? [] : [`${place}: ${text}`]
  })
}

export const INTERFACE_TEXTS = interfaceLines(de).join('\n')
