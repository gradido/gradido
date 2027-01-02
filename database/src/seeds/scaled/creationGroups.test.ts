import { describe, expect, it } from 'bun:test'
import { CreationGroupChoice } from './creationGroups'
import { ScaledMember } from './members'
import { CREATION_GROUP_COUNT } from './profile'
import { SeedRandom } from './random'

const members = Array.from(
  { length: 2000 },
  (_, index) => ({ id: index + 1, creationWeight: index % 2 }) as ScaledMember,
)

describe('CreationGroupChoice', () => {
  const choice = new CreationGroupChoice(new SeedRandom(1), members)
  const rows = choice.memberRows()

  it('lists a group once per member, and none for whoever never creates', () => {
    expect(rows.length).toBeGreaterThan(0)
    expect(new Set(rows.map((row) => `${row.userId}:${row.creationGroupId}`)).size).toBe(
      rows.length,
    )
    for (const { userId, creationGroupId } of rows) {
      expect(userId % 2).toBe(0)
      expect(creationGroupId).toBeGreaterThanOrEqual(1)
      expect(creationGroupId).toBeLessThanOrEqual(CREATION_GROUP_COUNT)
    }
  })

  it('takes the groups of a contribution from the list of its member', () => {
    for (const { id } of members) {
      const own = rows.filter((row) => row.userId === id).map((row) => row.creationGroupId)
      const chosen = choice.forContribution(id)
      expect(own.slice(0, chosen.length)).toEqual(chosen)
    }
  })
})
