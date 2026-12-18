// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import { creationGroupTagKey } from './CreationGroup.logic'

describe('creationGroupTagKey', () => {
  it('folds the case', () => {
    expect(creationGroupTagKey('Feuerwehr')).toBe(creationGroupTagKey('feuerwehr'))
  })

  it('keeps the accents apart', () => {
    expect(creationGroupTagKey('Bär')).not.toBe(creationGroupTagKey('Bar'))
    expect(creationGroupTagKey('año')).not.toBe(creationGroupTagKey('ano'))
  })

  it('gives a decomposed and a composed letter the same key', () => {
    const decomposed = 'Bär'.normalize('NFD')
    const composed = 'Bär'.normalize('NFC')
    expect(decomposed).not.toBe(composed)
    expect(creationGroupTagKey(decomposed)).toBe(creationGroupTagKey(composed))
  })
})
