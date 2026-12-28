// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import { tagFromName } from './CreationGroup.logic'

describe('tagFromName', () => {
  it('keeps letters with their accents and digits, lowercased', () => {
    expect(tagFromName('Größe Ålesund 42')).toBe('größe-ålesund-42')
  })

  it('makes one hyphen of a run of spaces and hyphens, none at the ends', () => {
    expect(tagFromName('  - Garden  -  Club -  ')).toBe('garden-club')
  })

  it('drops everything else', () => {
    expect(tagFromName('Fire & Rescue!')).toBe('fire-rescue')
  })
})
