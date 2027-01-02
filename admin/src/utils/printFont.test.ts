// AI-GENERATED — not an architecture reference

import { afterAll, afterEach, describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { drawCheque } from 'shared/browser'
import { declarePrintFont } from './printFont'

const here = dirname(fileURLToPath(import.meta.url))
const read = (relativePath: string) => readFileSync(resolve(here, relativePath), 'utf8')

const STYLE = 'print-font-open-sans'

type Load = (font: string, text: string) => Promise<unknown>

// No browser here: a document of the test's own, with as much of one as the file asks for -- the
// styles in its head, and `fonts`, which each test hangs in as it needs it.
const styles: { id: string; textContent: string }[] = []
const canvas: { current?: object } = {}
const page: { fonts?: { load: Load } } & Record<string, unknown> = {
  getElementById: (id: string) => styles.find((style) => style.id === id) ?? null,
  createElement: (tag: string) => (tag === 'canvas' ? canvas.current : { id: '', textContent: '' }),
  head: { appendChild: (style: (typeof styles)[number]) => styles.push(style) },
}
Object.assign(globalThis, { document: page })
// taken out again: a library asked later (sass) takes a `document` for a browser
afterAll(() => {
  Reflect.deleteProperty(globalThis, 'document')
})
const declared = () => styles.filter((style) => style.id === STYLE)
const withFonts = (load: Load) => {
  page.fonts = { load }
}

afterEach(() => {
  delete page.fonts
  styles.length = 0
})

// The admin draws the starting-bonus cheque in Open Sans and fetches the font from the
// wallet's root. Its pages do not know the family, so it declares it itself -- with a copy
// of the wallet's declaration, because the two applications share no code. A copy that
// drifts would point at files that are not there, or draw the cheque from other faces than
// the wallet draws its own.
describe('the declaration of Open Sans', () => {
  it('is byte-identical to the wallet copy', () => {
    expect(read('../assets/fonts/open-sans/open-sans.css')).toBe(
      read('../../../frontend/src/assets/fonts/open-sans/open-sans.css'),
    )
  })
})

describe('declarePrintFont', () => {
  it('declares what the wallet declares, with the addresses of the wallet root', () => {
    declarePrintFont()

    const { textContent } = declared()[0]
    expect(textContent).toBe(read('../assets/fonts/open-sans/open-sans.css'))
    expect(textContent).toContain("url('/fonts/open-sans/open-sans-latin.woff2')")
    expect(textContent).not.toContain('/admin/')
  })

  // Two declarations of one family in a page fetch every file twice.
  it('declares it once, however many cheques are drawn', () => {
    declarePrintFont()
    declarePrintFont()

    expect(declared()).toHaveLength(1)
  })
})

// ⛔ For a family that is not declared, load() answers with an empty list and no error: the
// cheque would be drawn in the fallback and nobody would notice. So the declaration has to be
// in the page when the cheque asks for the font with its own words, before the first word is
// measured.
describe('the starting-bonus cheque', () => {
  it('is measured only after the family is declared and the font was asked for', async () => {
    const order: { step: string; declared?: boolean; text?: string }[] = []
    withFonts(async (_font, text) => {
      order.push({ step: 'load', declared: declared().length > 0, text })
      return []
    })

    const ctx = new Proxy<Record<string | symbol, unknown>>(
      {},
      {
        get: (target, key) => {
          if (key === 'measureText') {
            return (text: string) => {
              order.push({ step: 'measureText' })
              return { width: String(text).length * 10 }
            }
          }
          if (key === 'fillText') {
            return () => order.push({ step: 'fillText' })
          }
          return key in target ? target[key] : () => undefined
        },
        set: (target, key, value) => {
          target[key] = value
          return true
        },
      },
    )
    canvas.current = {
      width: 0,
      height: 0,
      getContext: () => ctx,
      toDataURL: () => 'data:image/png;base64,cheque',
    }
    // a picture that is there as soon as it is asked for
    Object.assign(globalThis, {
      Image: class {
        width = 500
        height = 147
        onload?: () => void
        #src = ''

        set src(value: string) {
          this.#src = value
          queueMicrotask(() => this.onload?.())
        }

        get src() {
          return this.#src
        }
      },
    })

    declarePrintFont()
    await expect(
      drawCheque({
        qrCanvas: { width: 296, height: 296 } as HTMLCanvasElement,
        kind: 'startingBonus',
        community: 'Сообщество Градидо',
        headline: 'Startguthaben 100 Gradido',
        memo: 'Willkommen bei uns',
        hintLine: 'QR-Code scannen!',
        validLine: '',
      }),
    ).resolves.toBe('data:image/png;base64,cheque')

    expect(order.slice(0, 3).map(({ step }) => step)).toEqual(['load', 'load', 'load'])
    expect(order.slice(0, 3).every(({ declared }) => declared)).toBe(true)
    expect(order[0].text).toContain('Сообщество Градидо')
    expect(order[0].text).toContain('www.gradido.net')
    expect(order.slice(3).some(({ step }) => step === 'measureText')).toBe(true)
  })
})
