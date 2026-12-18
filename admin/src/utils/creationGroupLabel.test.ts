import { describe, expect, it } from 'bun:test'
import {
  creationGroupLabel,
  creationGroupLabels,
  creationGroupOption,
  creationGroupsByLabel,
} from './creationGroupLabel'

// The admin writes a group as the wallet does, by its name alone (Bernd, 25.10.2026: the
// hashtags in the menus "können ersatzlos wegfallen"); the tag only where there is no name.
describe('creationGroupLabel', () => {
  it('writes a group by its name alone', () => {
    expect(creationGroupLabel({ tag: 'music', name: 'Musik' })).toBe('Musik')
  })

  // An old inline hashtag adopted into a group can have no name yet.
  it('falls back to the bare tag when there is no name', () => {
    expect(creationGroupLabel({ tag: 'sports', name: null })).toBe('#sports')
    expect(creationGroupLabel({ tag: 'sports', name: '' })).toBe('#sports')
  })
})

describe('creationGroupLabels', () => {
  it('lists several groups one after another, by label', () => {
    expect(
      creationGroupLabels([
        { tag: 'sports', name: null },
        { tag: 'music', name: 'Musik' },
      ]),
    ).toBe('#sports, Musik')
    expect(
      creationGroupLabels([
        { tag: 'music', name: 'Musik' },
        { tag: 'art', name: 'Kunst' },
      ]),
    ).toBe('Kunst, Musik')
  })

  it('survives an empty or missing list', () => {
    expect(creationGroupLabels([])).toBe('')
    expect(creationGroupLabels(null)).toBe('')
    expect(creationGroupLabels(undefined)).toBe('')
  })
})

describe('creationGroupsByLabel', () => {
  // by the label shown, not by the tag: "Kunst" (tag zz) before "Musik" (tag aa)
  it('sorts by the label, leaving the list it was given as it is', () => {
    const groups = [
      { id: 1, tag: 'aa', name: 'Musik' },
      { id: 2, tag: 'zz', name: 'Kunst' },
      { id: 3, tag: 'garden', name: null },
    ]
    expect(creationGroupsByLabel(groups).map(({ id }) => id)).toEqual([3, 2, 1])
    expect(groups.map(({ id }) => id)).toEqual([1, 2, 3])
  })
})

describe('creationGroupOption', () => {
  it('offers the id as the value and the name as the text', () => {
    const group = { id: 7, tag: 'music', name: 'Musik' }
    expect(creationGroupOption(group)).toEqual({
      value: '7',
      text: 'Musik',
    })
  })
})
