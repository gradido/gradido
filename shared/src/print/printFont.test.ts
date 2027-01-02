// AI-GENERATED — not an architecture reference

import { afterAll, afterEach, describe, expect, it, mock } from 'bun:test'
import { printFontReady } from './printFont'

type Load = (font: string, text: string) => Promise<unknown>

// No browser here: a document of the test's own, with `fonts` hung in as each test needs it.
const page: { fonts?: { load: Load } } = {}
Object.assign(globalThis, { document: page })
afterAll(() => {
  Reflect.deleteProperty(globalThis, 'document')
})
afterEach(() => {
  delete page.fonts
})

describe('printFontReady', () => {
  // ⛔ The text decides which subsets of the font are fetched.
  it('asks for the three weights with every text', async () => {
    const load = mock<Load>(async () => [])
    page.fonts = { load }

    await printFontReady(['Сообщество', null, '', 'www.gradido.net'])

    expect(load.mock.calls.map(([font]) => font)).toEqual([
      '400 16px "Open Sans"',
      '600 16px "Open Sans"',
      '700 16px "Open Sans"',
    ])
    for (const [, text] of load.mock.calls) {
      expect(text).toBe('Сообщество www.gradido.net')
    }
  })

  it('still asks when no text is left', async () => {
    const load = mock<Load>(async () => [])
    page.fonts = { load }

    await printFontReady([null, ''])

    expect(load.mock.calls.map(([, text]) => text)).toEqual([' ', ' ', ' '])
  })

  // ⛔ One weight failing must not end the wait for the others. `Promise.all` gives up at the
  // first rejection; the drawer would then measure while another weight is still on its way,
  // and the first drawing would again differ from the next.
  it('still waits for the other weights when one cannot be loaded', async () => {
    const { promise: slow, resolve: arrive } = Promise.withResolvers<unknown>()
    page.fonts = {
      load: (font) => (font.startsWith('400') ? slow : Promise.reject(new Error('NetworkError'))),
    }

    let ready = false
    const waiting = printFontReady(['Startguthaben']).then(() => {
      ready = true
    })
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(ready).toBe(false)

    arrive([])
    await expect(waiting).resolves.toBeUndefined()
    expect(ready).toBe(true)
  })

  // A missing file makes load() reject. A piece in the fallback is better than no piece.
  it('does not fail when the font cannot be loaded', async () => {
    const load = mock<Load>(() => Promise.reject(new Error('NetworkError')))
    page.fonts = { load }

    await expect(printFontReady(['Startguthaben'])).resolves.toBeUndefined()
    expect(load).toHaveBeenCalled()
  })

  it('does not fail when load() itself throws', async () => {
    page.fonts = {
      load: () => {
        throw new Error('SyntaxError')
      },
    }

    await expect(printFontReady(['Startguthaben'])).resolves.toBeUndefined()
  })

  it('does not fail where there is no document.fonts at all', async () => {
    await expect(printFontReady(['Startguthaben'])).resolves.toBeUndefined()
  })
})
