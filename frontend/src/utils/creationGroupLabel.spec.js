// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'vitest'
import { creationGroupLabels, sortedByCreationGroupLabel } from './creationGroupLabel'

const ZIRKUS = { id: 1, tag: 'a', name: 'Zirkus' }
const APPLES = { id: 2, tag: 'z', name: 'Äpfel' }
const CHOIR = { id: 3, tag: 'chor', name: null }
const BAKERY = { id: 4, tag: 'b', name: 'Bäckerei' }

describe('sortedByCreationGroupLabel', () => {
  it('sorts by the shown label in the language given, not by tag', () => {
    expect(sortedByCreationGroupLabel([ZIRKUS, BAKERY, APPLES, CHOIR], 'de')).toEqual([
      CHOIR,
      APPLES,
      BAKERY,
      ZIRKUS,
    ])
  })

  it('leaves the list it is given as it is', () => {
    const groups = [ZIRKUS, APPLES]
    sortedByCreationGroupLabel(groups, 'de')
    expect(groups).toEqual([ZIRKUS, APPLES])
  })
})

describe('creationGroupLabels', () => {
  it('names the groups in the order of their labels', () => {
    expect(creationGroupLabels([ZIRKUS, APPLES], 'de')).toBe('Äpfel, Zirkus')
  })

  it('is empty without groups', () => {
    expect(creationGroupLabels(undefined, 'de')).toBe('')
  })
})
