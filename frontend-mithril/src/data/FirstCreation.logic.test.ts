// AI-GENERATED — not an architecture reference

import { describe, expect, it } from 'bun:test'
import { FIRST_CREATION_MAX_ENTRIES } from 'shared/browser'
import { FIRST_CREATION_CATEGORIES, FirstCreationDraft } from './FirstCreation.logic'

const OPENING = 'Ich habe einem kranken Menschen geholfen, indem ich '
const draft = () => new FirstCreationDraft(() => OPENING)
const [sick] = FIRST_CREATION_CATEGORIES

describe('FirstCreationDraft', () => {
  it('opens a box with the beginning of the sentence, which counts as nothing written', () => {
    const written = draft()
    const entry = written.open('helpedSickPerson')
    expect(entry?.text).toBe(OPENING)
    expect(written.count).toBe(0)
    expect(written.canSave).toBe(false)
    // one backspace at its end keeps it nothing
    entry!.text = OPENING.trimEnd()
    expect(written.count).toBe(0)
  })

  it('asks for a few more words where the member wrote one or two, and lets three pass', () => {
    const written = draft()
    const entry = written.open('helpedSickPerson')!
    entry.text = `${OPENING}ihr vorgelesen`
    expect(written.isTooShort(entry)).toBe(true)
    expect(written.canSave).toBe(false)
    entry.text = `${OPENING}ihr jeden Tag vorgelesen habe `
    expect(written.isTooShort(entry)).toBe(false)
    expect(written.payload).toEqual([
      { catalogKey: 'helpedSickPerson', text: `${OPENING}ihr jeden Tag vorgelesen habe` },
    ])
  })

  it('counts the whole sentence where the member replaced the beginning', () => {
    const written = draft()
    const entry = written.open('helpedSickPerson')!
    entry.text = 'Ich habe meinem Bruder Tabletten gekauft'
    expect(written.ownWords(entry)).toBe(6)
  })

  it('goes back to the blank box of a beginning rather than opening a second', () => {
    const written = draft()
    const first = written.open('helpedSickPerson')
    expect(written.open('helpedSickPerson')).toBe(first)
    first!.text = `${OPENING}ihr Essen gebracht habe`
    expect(written.open('helpedSickPerson')).not.toBe(first)
    expect(written.entries).toHaveLength(2)
  })

  it('leaves a blank box out of what is sent, and lets it hold nothing back', () => {
    const written = draft()
    written.open('helpedSickPerson')!.text = `${OPENING}ihr Essen gebracht habe`
    written.open('helpedOldPerson')
    expect(written.count).toBe(1)
    expect(written.canSave).toBe(true)
    expect(written.payload).toHaveLength(1)
  })

  it('sends a tick without words, and takes one tick for the other', () => {
    const written = draft()
    written.toggleCheck('retiree')
    written.toggleCheck('child')
    expect(written.checks).toEqual(['child'])
    expect(written.payload).toEqual([{ catalogKey: 'child', text: null }])
    written.toggleCheck('child')
    expect(written.checks).toEqual([])
  })

  it('opens nothing past the maximum, counting the blank boxes, and still swaps the ticks', () => {
    const written = draft()
    written.toggleCheck('retiree')
    const stems = FIRST_CREATION_CATEGORIES.flatMap((category) => category.stems)
    for (const stem of stems.slice(0, FIRST_CREATION_MAX_ENTRIES)) {
      written.open(stem)
    }
    expect(written.entries).toHaveLength(FIRST_CREATION_MAX_ENTRIES - 1)
    expect(written.full).toBe(true)
    // a blank one already open is gone to all the same
    expect(written.open(stems[0])).toBe(written.entries[0])
    written.toggleCheck('child')
    expect(written.checks).toEqual(['child'])
  })

  it('counts an opening in the language of then as none of the words, after a change', () => {
    const before = draft()
    before.open('helpedSickPerson')
    const english = new FirstCreationDraft(() => 'I helped a sick person by ', before.kept)
    expect(english.count).toBe(0)
    expect(english.canSave).toBe(false)
    // the blank box is the one to go back to, not a second one
    expect(english.open('helpedSickPerson')?.id).toBe(0)
  })

  it('takes up what was written before, and numbers new boxes after its own', () => {
    const before = draft()
    before.toggleCheck('retiree')
    before.open('helpedSickPerson')!.text = `${OPENING}ihr Essen gebracht habe`
    before.open('helpedOldPerson')
    const again = new FirstCreationDraft(() => OPENING, before.kept)
    expect(again.kept).toEqual(before.kept)
    expect(again.count).toBe(2)
    const added = again.open('accompaniedHardTime')
    expect(added?.id).toBe(2)
    // the boxes are its own: typing into them leaves the kept ones alone
    again.entries[0].text = 'anders'
    expect(before.entries[0].text).toBe(`${OPENING}ihr Essen gebracht habe`)
  })

  it('shows the first beginnings of a folded category, and every one with a box', () => {
    const written = draft()
    expect(written.visibleStems(sick, false)).toEqual(sick.stems.slice(0, 3))
    written.open('accompaniedHardTime')
    expect(written.visibleStems(sick, false)).toEqual(sick.stems)
    written.remove(written.entries[0].id)
    expect(written.visibleStems(sick, true)).toEqual(sick.stems)
  })
})
