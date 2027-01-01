// AI-GENERATED — not an architecture reference

import { afterAll, beforeEach, describe, expect, it } from 'bun:test'
import { avatarPaletteEntry } from '../data/AvatarColor.logic'
import { type ChequeData, chequeFileName, drawCheque, wrapText } from './thankYouCheque'

// There is no canvas in the test environment. `wrapText` only needs measureText,
// mocked here with a fixed character width so the line breaks are predictable.
function ctxWithCharWidth(width: number) {
  return { measureText: (text: string) => ({ width: text.length * width }) }
}

describe('chequeFileName', () => {
  it('takes the occasion and puts the amount first', () => {
    expect(chequeFileName('Gradido-Café Berlin', '20')).toBe('20 GDD - Gradido-Café Berlin.png')
  })

  it('keeps hyphens so that "Dank-Scheck" stays "Dank-Scheck"', () => {
    expect(chequeFileName('Dank-Scheck Nr. 012', '5')).toBe('5 GDD - Dank-Scheck Nr. 012.png')
  })

  it('replaces characters Windows forbids in file names', () => {
    const name = chequeFileName('Café um 12:00 / Saal <A> "groß" | Nr?*', '20')
    expect(name).not.toMatch(/[<>:"/\\|?*]/)
    expect(name.endsWith('.png')).toBe(true)
  })

  it('truncates long names at a word boundary, not mid-word', () => {
    const occasion = 'Vortrag Nürtingen, Donnerstag 16. August, Stadthalle Süd, Eingang West'
    const name = chequeFileName(occasion, '20')
    const core = name.replace(/^20 GDD - /, '').replace(/\.png$/, '')
    expect(core.length).toBeLessThanOrEqual(50)
    expect(core).not.toMatch(/\s$/)
    // whole words only, no dangling fragment at the end
    expect(occasion).toContain(core)
  })

  it('never ends on a dot or a space — Windows rejects such names', () => {
    expect(chequeFileName('Bis später...', '3')).toBe('3 GDD - Bis später.png')
    expect(chequeFileName('Danke   ', '3')).toBe('3 GDD - Danke.png')
  })

  it('falls back to a fixed name when the occasion is empty', () => {
    expect(chequeFileName('', '10')).toBe('10 GDD - Gradido-Scheck.png')
    expect(chequeFileName(null, '10')).toBe('10 GDD - Gradido-Scheck.png')
  })

  it('avoids the names Windows reserves', () => {
    expect(chequeFileName('nul', '1')).toBe('1 GDD - Gradido-Scheck.png')
    expect(chequeFileName('COM1', '1')).toBe('1 GDD - Gradido-Scheck.png')
  })

  it('leaves out the amount when none is given', () => {
    expect(chequeFileName('Gradido-Café', null)).toBe('Gradido-Café.png')
  })
})

describe('wrapText', () => {
  const ctx = ctxWithCharWidth(10)

  it('returns no line for empty text', () => {
    expect(wrapText(ctx, '', 100)).toEqual([])
    expect(wrapText(ctx, null, 100)).toEqual([])
  })

  it('keeps short text on one line', () => {
    expect(wrapText(ctx, 'kurz', 100)).toEqual(['kurz'])
  })

  it('breaks at word boundaries', () => {
    expect(wrapText(ctx, 'eins zwei drei', 100)).toEqual(['eins zwei', 'drei'])
  })

  it('truncates after the allowed number of lines and adds an ellipsis', () => {
    const lines = wrapText(ctx, 'eins zwei drei vier fünf sechs sieben', 100, 2)
    expect(lines).toHaveLength(2)
    expect(lines[1].endsWith('…')).toBe(true)
  })

  it('does not truncate when the text fits anyway', () => {
    const lines = wrapText(ctx, 'eins zwei', 100, 2)
    expect(lines).toEqual(['eins zwei'])
    expect(lines.join('')).not.toContain('…')
  })

  it('keeps a single overlong word instead of losing it', () => {
    expect(wrapText(ctx, 'Donaudampfschifffahrtsgesellschaft', 50)).toEqual([
      'Donaudampfschifffahrtsgesellschaft',
    ])
  })
})

// There is no canvas in the test environment, so one is recorded instead of drawn. Every
// call keeps the fill colour that was set when it happened -- otherwise a test could only
// see that something was painted, not what.
type Call = { name: string; args: unknown[]; fillStyle: unknown; font: unknown }

function recordingContext() {
  const calls: Call[] = []
  const ctx: Record<string, unknown> = {
    fillStyle: '',
    strokeStyle: '',
    font: '',
    lineWidth: 0,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    measureText: (text: unknown) => ({ width: String(text).length * 10 }),
  }
  const record =
    (name: string) =>
    (...args: unknown[]) => {
      calls.push({ name, args, fillStyle: ctx.fillStyle, font: ctx.font })
    }
  for (const name of [
    'fillRect',
    'fillText',
    'drawImage',
    'beginPath',
    'arc',
    'rect',
    'fill',
    'clip',
    'save',
    'restore',
    'strokeRect',
  ]) {
    ctx[name] = record(name)
  }
  return { ctx, calls }
}

// made once the test's document is there
function cheque(): ChequeData {
  return {
    qrCanvas: Object.assign(document.createElement('canvas'), { width: 360 }),
    kind: 'thankYou',
    // The shape the wallet really sends since Option B: the community up top, the circle
    // lettered from the alias while its colour hashes from the real initials (AS-010).
    name: 'KI Playground',
    initials: 'BE',
    colorSeed: 'BH',
    headline: 'bernd sends you 20 Gradido.',
    memo: 'Thank you for the evening',
    hintLine: 'Scan the QR code!',
    validLine: 'Valid until 26.08.2026.',
    host: 'ki-playground.gradido.net',
    alias: 'bernd',
  }
}

describe('drawCheque', () => {
  let recorded: ReturnType<typeof recordingContext>

  // No browser here: a document whose only canvas is the recording one, and pictures that
  // are there as soon as they are asked for.
  beforeEach(() => {
    recorded = recordingContext()
    Object.assign(globalThis, {
      document: {
        createElement: () => ({
          width: 0,
          height: 0,
          getContext: () => recorded.ctx,
          toDataURL: () => 'data:image/png;base64,cheque',
        }),
      },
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
  })

  afterAll(() => {
    Reflect.deleteProperty(globalThis, 'document')
    Reflect.deleteProperty(globalThis, 'Image')
  })

  function texts() {
    return recorded.calls.filter((c) => c.name === 'fillText').map((c) => c.args[0])
  }

  // The address moved out of the header, because in its durable form it is half again as
  // long and would crowd it.
  it('keeps the header to the community and drops the address from it', async () => {
    await drawCheque(cheque())

    expect(texts()).toContain('KI Playground')
    expect(texts()).not.toContain('ki-playground.gradido.net/u/bernd')
  })

  // In three weights, exactly as the card prints it: the part somebody has to read off the
  // paper and type is the part that stands out.
  it('prints the address at the bottom, the user name in bold', async () => {
    await drawCheque(cheque())

    const drawn = texts()
    expect(drawn).toContain('ki-playground.gradido.net')
    expect(drawn).toContain('/u/')
    expect(drawn).not.toContain('www.gradido.net')

    const alias = recorded.calls.find((c) => c.name === 'fillText' && c.args[0] === 'bernd')
    expect(alias?.font).toContain('700')
    const host = recorded.calls.find(
      (c) => c.name === 'fillText' && c.args[0] === 'ki-playground.gradido.net',
    )
    expect(host?.font).toContain('400')
  })

  // A starting bonus has no member behind it, so there is no personal address to print.
  it('keeps the web address on a cheque without a sender', async () => {
    await drawCheque({
      ...cheque(),
      kind: 'startingBonus',
      community: 'KI Playground',
      alias: null,
    })

    expect(texts()).toContain('www.gradido.net')
  })

  it('letters the disc from the alias and colours it from the initials seed', async () => {
    await drawCheque(cheque())

    const letters = recorded.calls.find((c) => c.name === 'fillText' && c.args[0] === 'BE')
    expect(letters?.fillStyle).toBe(avatarPaletteEntry('BH').text)
    const disc = recorded.calls.find((c) => c.name === 'fill')
    expect(disc?.fillStyle).toBe(avatarPaletteEntry('BH').bg)
    // ...and demonstrably not the colour the letters alone would hash to, or the
    // assertion above could pass by coincidence (AS-010).
    expect(avatarPaletteEntry('BE').bg).not.toBe(avatarPaletteEntry('BH').bg)
    expect(disc?.fillStyle).not.toBe(avatarPaletteEntry('BE').bg)
  })

  // Callers that never learned the split -- the admin's starting bonus passes none --
  // keep colouring from what the circle shows.
  it('falls back to colouring from the shown initials without a seed', async () => {
    await drawCheque({ ...cheque(), colorSeed: undefined })

    const disc = recorded.calls.find((c) => c.name === 'fill')
    expect(disc?.fillStyle).toBe(avatarPaletteEntry('BE').bg)
  })

  // Asserting "some clip happened" would prove nothing: the watermark is clipped too, with
  // a rect. What has to hold is that the PICTURE is clipped to a circle -- arc, then clip,
  // then the drawing, in that order and next to each other.
  it('draws the picture instead of the initials, clipped to a circle', async () => {
    await drawCheque({ ...cheque(), portrait: 'data:image/jpeg;base64,portrait' })

    expect(texts()).not.toContain('BE')
    const arc = recorded.calls.findIndex((c) => c.name === 'arc')
    expect(arc).toBeGreaterThan(-1)
    expect(recorded.calls[arc + 1].name).toBe('clip')
    expect(recorded.calls[arc + 2].name).toBe('drawImage')
  })
})
