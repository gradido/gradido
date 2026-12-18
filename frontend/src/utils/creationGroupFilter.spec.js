// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'vitest'
import { creationGroupFilter } from './creationGroupFilter'

describe('creationGroupFilter', () => {
  it('sends a token as creationGroup and a group as its id', () => {
    expect(creationGroupFilter('*untagged')).toEqual({
      creationGroup: '*untagged',
      creationGroupId: null,
    })
    expect(creationGroupFilter(7)).toEqual({ creationGroup: null, creationGroupId: 7 })
    expect(creationGroupFilter(null)).toEqual({ creationGroup: null, creationGroupId: null })
  })
})
