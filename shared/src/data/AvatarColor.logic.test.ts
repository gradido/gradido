// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import { AVATAR_COLOR_PALETTE, avatarColorIndex, avatarPaletteEntry } from './AvatarColor.logic'

// Pinned on purpose: a change to the palette or to the hash would repaint every circle,
// printed ones included, so it has to fail here first.
describe('avatarColorIndex', () => {
  // the three pairs avatarPaletteEntry pins below as colours
  it('keeps the indexes the wallet has always computed', () => {
    expect(avatarColorIndex('Bernd', 'Hueckstaedt')).toBe(8)
    expect(avatarColorIndex('Anna', 'Aal')).toBe(0)
    expect(avatarColorIndex('Maria', 'Kaiser')).toBe(2)
  })

  // Raw case, as the wallet hashes it: the uppercasing a member sees is CSS.
  it('is case-sensitive like the wallet hash', () => {
    expect(avatarColorIndex('bernd', 'hueckstaedt')).toBe(2)
    expect(avatarColorIndex('bernd', 'hueckstaedt')).not.toBe(
      avatarColorIndex('Bernd', 'Hueckstaedt'),
    )
  })

  it('answers for absent and partial names, like the wallet does for foreign rows', () => {
    expect(avatarColorIndex(null, null)).toBe(0)
    expect(avatarColorIndex('', '')).toBe(0)
    expect(avatarColorIndex(undefined, undefined)).toBe(0)
    expect(avatarColorIndex('Bernd', null)).toBe(6)
    expect(avatarColorIndex(null, 'Hueckstaedt')).toBe(2)
  })

  it('handles non-ASCII first characters as UTF-16 code units', () => {
    expect(avatarColorIndex('Özil', 'Xaver')).toBe(2)
    expect(avatarColorIndex('ätna', 'ölberg')).toBe(4)
  })

  it('always lands inside the ten-entry palette', () => {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÄÖÜäöüß0123456789'
    for (const first of alphabet) {
      for (const last of alphabet) {
        const index = avatarColorIndex(first, last)
        expect(index).toBeGreaterThanOrEqual(0)
        expect(index).toBeLessThan(10)
        expect(Number.isInteger(index)).toBe(true)
      }
    }
  })
})

describe('avatarPaletteEntry', () => {
  it('gives the same seed the same colour every time', () => {
    expect(avatarPaletteEntry('BH')).toEqual(avatarPaletteEntry('BH'))
  })

  it('keeps the colours it has handed out so far', () => {
    expect(avatarPaletteEntry('BH').bg).toBe('#2B6CB0')
    expect(avatarPaletteEntry('AA').bg).toBe('#4A5568')
    expect(avatarPaletteEntry('MK').bg).toBe('#805AD5')
  })

  it('lands where avatarColorIndex does for the same initials', () => {
    expect(avatarPaletteEntry('BH')).toBe(
      AVATAR_COLOR_PALETTE[avatarColorIndex('Bernd', 'Hueckstaedt')],
    )
  })

  it('always answers, even without a seed', () => {
    expect(AVATAR_COLOR_PALETTE).toContainEqual(avatarPaletteEntry(''))
    expect(AVATAR_COLOR_PALETTE).toContainEqual(avatarPaletteEntry(null))
    expect(AVATAR_COLOR_PALETTE).toContainEqual(avatarPaletteEntry(undefined))
  })

  it('offers white text on every background', () => {
    for (const entry of AVATAR_COLOR_PALETTE) {
      expect(entry.bg).toMatch(/^#[0-9A-F]{6}$/i)
      expect(entry.text).toBe('#FFFFFF')
    }
  })
})
