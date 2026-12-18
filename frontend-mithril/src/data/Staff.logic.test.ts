// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import { staffSections } from './Staff.logic'

const member = (alias: string, role: string, more = {}) => ({
  alias,
  role,
  visibleCreationGroups: [] as string[],
  seesAllCreationGroups: false,
  seesUntagged: false,
  ...more,
})
const GARDEN = { id: 1, tag: 'garten', name: 'Garten' }
const CHOIR = { id: 2, tag: 'chor', name: null }

describe('staffSections', () => {
  it('sorts the administrators by alias, whatever the case, and keeps them out of the groups', () => {
    const sections = staffSections(
      [member('zora', 'ADMIN'), member('Anna', 'ADMIN', { visibleCreationGroups: ['garten'] })],
      [GARDEN],
    )
    expect(sections.admins.map((admin) => admin.alias)).toEqual(['Anna', 'zora'])
    expect(sections.groups[0].moderators).toEqual([])
  })

  it('lists a moderator under each group they look after, with Crea or without, the groups by label', () => {
    const sections = staffSections(
      [
        member('mona', 'MODERATOR', { visibleCreationGroups: ['garten', 'chor'] }),
        member('kim', 'MODERATOR_AI', { visibleCreationGroups: ['chor'] }),
      ],
      [GARDEN, CHOIR],
    )
    expect(
      sections.groups.map(({ group, moderators }) => [
        group.tag,
        moderators.map((one) => one.alias),
      ]),
    ).toEqual([
      ['chor', ['kim', 'mona']],
      ['garten', ['mona']],
    ])
  })

  it('puts a moderator of every group under all groups, not under the ungrouped', () => {
    const sections = staffSections(
      [member('mona', 'MODERATOR', { seesAllCreationGroups: true, seesUntagged: true })],
      [GARDEN],
    )
    expect(sections.allGroups.map((one) => one.alias)).toEqual(['mona'])
    expect(sections.untagged).toEqual([])
  })

  it('puts a moderator of a group and of the ungrouped under both', () => {
    const sections = staffSections(
      [member('mona', 'MODERATOR', { visibleCreationGroups: ['garten'], seesUntagged: true })],
      [GARDEN],
    )
    expect(sections.groups[0].moderators.map((one) => one.alias)).toEqual(['mona'])
    expect(sections.untagged.map((one) => one.alias)).toEqual(['mona'])
  })
})
