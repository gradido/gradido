import m from 'mithril'
import { BASE_PATH } from '@/browser/basePath'

/**
 * An icon: the SVG text of an `~icons/<set>/<name>` import, with attributes of its own
 * (`class`, `aria-label`, …). The values are written by the caller, never typed by a member.
 * With an `aria-label` it is a picture of that name; without, it is hidden from a screen
 * reader: what stands beside it says the same.
 */
export function icon(svg: string, attributes: Record<string, string> = {}) {
  const named = 'aria-label' in attributes ? { role: 'img' } : { 'aria-hidden': 'true' }
  const written = Object.entries({ ...named, ...attributes }).map(
    // a text of a language file may hold a quote or an ampersand
    ([name, value]) => `${name}="${value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}" `,
  )
  // a function: in a text, `replace` would read a `$` of a value as a pattern
  return m.trust(svg.replace('<svg ', () => `<svg ${written.join('')}`))
}

/** The pencil of the first tab of "Schöpfen" and of the support, the one to write in. */
export function writeIcon() {
  return m('img.svg-icon', { src: `${BASE_PATH}/img/svg/write.svg`, height: 20, alt: '' })
}
