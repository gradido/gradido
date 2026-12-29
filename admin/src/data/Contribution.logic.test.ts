// AI-GENERATED — not an architecture reference
import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { setLocale } from '@/i18n'
import {
  creationGroupFilterArguments,
  creationGroupFilterOptions,
  detailsState,
  groupFilterOptions,
  memoComment,
  offersBulkResubmission,
  rowTone,
} from './Contribution.logic'
import type { ListedContribution } from './Contribution.schema'
import type { HandledCreationGroups } from './CreationGroup.schema'

beforeEach(() => setLocale('de'))
afterEach(() => setLocale('en'))

const contribution = (more: Partial<ListedContribution> = {}): ListedContribution => ({
  id: 1,
  userId: 1,
  user: null,
  amount: '100',
  memo: 'memo',
  image: null,
  fileLink: null,
  creationGroups: [],
  contributionDate: '2026-10-01T00:00:00.000Z',
  createdAt: '2026-10-05T09:00:00.000Z',
  closedAt: null,
  closedBy: null,
  closedByUserName: null,
  updatedBy: null,
  updatedByUserName: null,
  moderatorId: null,
  moderatorUserName: null,
  contributionStatus: 'PENDING',
  messagesCount: 0,
  lastMessageType: null,
  lastMessageByModerator: null,
  colleagueNoteOnQuestion: null,
  resubmissionAt: null,
  ...more,
})

describe('rowTone', () => {
  it('colours open, confirmed, denied and deleted apart', () => {
    expect(
      ['PENDING', 'IN_PROGRESS', 'CONFIRMED', 'DENIED', 'DELETED'].map((contributionStatus) =>
        rowTone(contribution({ contributionStatus })),
      ),
    ).toEqual(['table-primary', 'table-primary', 'table-success', 'table-warning', 'table-danger'])
  })
})

describe('detailsState', () => {
  it("tells a question from a colleague's note on it", () => {
    expect(detailsState(contribution({ contributionStatus: 'IN_PROGRESS' }))).toBe('question')
    expect(
      detailsState(
        contribution({ contributionStatus: 'IN_PROGRESS', colleagueNoteOnQuestion: true }),
      ),
    ).toBe('note')
  })

  it("tells the member's answer from their change, where they had the last word", () => {
    const memberLast = { lastMessageByModerator: false }
    expect(detailsState(contribution({ ...memberLast, lastMessageType: 'DIALOG' }))).toBe('answer')
    expect(detailsState(contribution({ ...memberLast, lastMessageType: 'HISTORY' }))).toBe(
      'changed',
    )
    expect(
      detailsState(
        contribution({ ...memberLast, lastMessageType: 'DIALOG', contributionStatus: 'CONFIRMED' }),
      ),
    ).toBe('conversation')
  })

  it('says nothing without a conversation', () => {
    expect(detailsState(contribution())).toBeNull()
    expect(
      detailsState(contribution({ lastMessageType: 'DIALOG', lastMessageByModerator: true })),
    ).toBe('conversation')
  })
})

describe('memoComment', () => {
  it('names who closed, changed and entered it, in that order', () => {
    expect(
      memoComment(
        contribution({
          contributionStatus: 'DENIED',
          closedBy: 2,
          closedByUserName: 'Ann',
          updatedBy: 3,
          updatedByUserName: 'Bo',
          moderatorId: 4,
          moderatorUserName: 'Cy',
        }),
      ),
    ).toBe('Abgelehnt von Ann. | Text von Bo bearbeitet. | Erstellt von Cy.')
    expect(memoComment(contribution({ moderatorId: 4, moderatorUserName: 'Cy' }))).toBe(
      'Erstellt von Cy.',
    )
    expect(memoComment(contribution())).toBe('')
  })

  it('names when it was closed, with the name and without', () => {
    // noon UTC: the same day in every time zone from UTC-11 to UTC+11, as `d` writes the host's
    const closed = { closedAt: '2026-10-20T12:00:00.000Z', closedBy: 2, closedByUserName: 'Ann' }
    expect(memoComment(contribution({ contributionStatus: 'CONFIRMED', ...closed }))).toBe(
      'Bestätigt von Ann am 20.10.2026.',
    )
    expect(memoComment(contribution({ contributionStatus: 'DENIED', ...closed }))).toBe(
      'Abgelehnt von Ann am 20.10.2026.',
    )
    expect(memoComment(contribution({ contributionStatus: 'DELETED', ...closed }))).toBe(
      'Gelöscht von Ann am 20.10.2026.',
    )
    // a link closes its contribution without a name
    expect(
      memoComment(
        contribution({
          contributionStatus: 'CONFIRMED',
          closedAt: closed.closedAt,
          moderatorId: 4,
          moderatorUserName: 'Cy',
        }),
      ),
    ).toBe('Bestätigt am 20.10.2026. | Erstellt von Cy.')
    expect(
      memoComment(contribution({ contributionStatus: 'DELETED', closedAt: closed.closedAt })),
    ).toBe('Gelöscht am 20.10.2026.')
    // a closer whose name is not known: the date alone, no gap where the name would be
    expect(
      memoComment(
        contribution({ contributionStatus: 'DENIED', ...closed, closedByUserName: null }),
      ),
    ).toBe('Abgelehnt am 20.10.2026.')
    // a name without a date, as before
    expect(
      memoComment(contribution({ contributionStatus: 'CONFIRMED', ...closed, closedAt: null })),
    ).toBe('Bestätigt von Ann.')
    // an open one names no closing, even with a date
    expect(memoComment(contribution({ closedAt: closed.closedAt }))).toBe('')
  })
})

describe('offersBulkResubmission', () => {
  const two = [contribution({ id: 1 }), contribution({ id: 2 })]
  const date = { resubmissionAt: 'then', unchanged: false }

  it('offers a resubmission for the open contributions of the one member on the list', () => {
    expect(offersBulkResubmission(two, date)).toBe(true)
    expect(offersBulkResubmission(two, { resubmissionAt: null, unchanged: false })).toBe(true)
    expect(offersBulkResubmission(two, { resubmissionAt: 'then', unchanged: true })).toBe(true)
  })

  it('offers nothing with nothing to spread, others on the list, or one open contribution', () => {
    expect(offersBulkResubmission(two, { resubmissionAt: null, unchanged: true })).toBe(false)
    expect(offersBulkResubmission([...two, contribution({ id: 3, userId: 2 })], date)).toBe(false)
    expect(
      offersBulkResubmission([two[0], contribution({ id: 2, contributionStatus: 'DENIED' })], date),
    ).toBe(false)
  })
})

describe('groupFilterOptions', () => {
  const groups = [
    { id: 1, tag: 'garten', name: 'Garten' },
    { id: 2, tag: 'kueche', name: null },
  ]

  it('offers whoever sees every group everything, and each group', () => {
    const all = { seesAllCreationGroups: true, visibleCreationGroups: [], seesUntagged: false }
    expect(groupFilterOptions(all, groups).map((option) => option.value)).toEqual([
      '',
      '*grouped',
      '*untagged',
      '1',
      '2',
    ])
  })

  it('offers a scoped moderator their groups, and the ungrouped where the scope covers them', () => {
    const scoped = { seesAllCreationGroups: false, visibleCreationGroups: ['kueche'] }
    expect(groupFilterOptions({ ...scoped, seesUntagged: false }, groups)).toEqual([
      { value: '*grouped', text: '(alle Gruppen)' },
      { value: '2', text: '#kueche' },
    ])
    expect(
      groupFilterOptions({ ...scoped, seesUntagged: true }, groups).map((option) => option.value),
    ).toEqual(['*grouped', '*untagged', '2'])
  })

  it('offers a moderator scoped to no group the ungrouped alone', () => {
    expect(
      groupFilterOptions(
        { seesAllCreationGroups: false, visibleCreationGroups: [], seesUntagged: true },
        groups,
      ).map((option) => option.value),
    ).toEqual(['*untagged'])
  })
})

// "Meine Gruppen" (MG1): the creation page's filter in its three forms
describe('creationGroupFilterOptions', () => {
  const groups = [
    { id: 1, tag: 'garten', name: 'Garten' },
    { id: 2, tag: 'kueche', name: null },
    { id: 3, tag: 'potsdam', name: 'Potsdam' },
  ]
  const all = { seesAllCreationGroups: true, visibleCreationGroups: [], seesUntagged: true }

  it('offers whoever chose "Meine Gruppen" first, the three fixed rows, and their groups alone', () => {
    expect(
      creationGroupFilterOptions(all, groups, { groupIds: [3, 2], untagged: true, off: false }),
    ).toEqual([
      { value: '*handled', text: 'Meine Gruppen' },
      { value: '', text: '(mit und ohne Gruppe)' },
      { value: '*grouped', text: '(alle Gruppen)' },
      { value: '*untagged', text: '(ohne Gruppe)' },
      { value: '2', text: '#kueche' },
      { value: '3', text: 'Potsdam' },
    ])
  })

  // the page opens on the first row, *handled, before the choice is known
  it('offers whoever chose nothing every group, everything standing for *handled', () => {
    expect(creationGroupFilterOptions(all, groups, null)).toEqual([
      { value: '*handled', text: '(mit und ohne Gruppe)' },
      { value: '*grouped', text: '(alle Gruppen)' },
      { value: '*untagged', text: '(ohne Gruppe)' },
      { value: '1', text: 'Garten' },
      { value: '2', text: '#kueche' },
      { value: '3', text: 'Potsdam' },
    ])
  })

  // MG5: the area switched off narrows no filter -- "everything" stands on "", never *handled, which
  // the server reads as nothing
  it('offers whoever switched it off every group, and "everything" as "", without "Meine Gruppen"', () => {
    expect(creationGroupFilterOptions(all, groups, null, true)).toEqual([
      { value: '', text: '(mit und ohne Gruppe)' },
      { value: '*grouped', text: '(alle Gruppen)' },
      { value: '*untagged', text: '(ohne Gruppe)' },
      { value: '1', text: 'Garten' },
      { value: '2', text: '#kueche' },
      { value: '3', text: 'Potsdam' },
    ])
  })

  // The four kinds of scope -- and a choice, kept in this browser from before a scope was assigned,
  // changes none of them: the scope is their list (MG1). Whoever sees groups and what is in no group
  // begins on everything they see, "", what the start page counts for them (01.12.2026, the
  // support's since SUA-026).
  it.each([
    ['groups and the contributions of none', ['kueche'], true, ['', '*grouped', '*untagged', '2']],
    ['groups alone', ['kueche'], false, ['*grouped', '2']],
    ['the contributions of no group alone', [], true, ['*untagged']],
    ['nothing', [], false, ['*untagged']],
  ])(
    'offers a moderator with a scope of %s their rows, a choice or none',
    (_kind, visible, untagged, list) => {
      const scoped = {
        seesAllCreationGroups: false,
        visibleCreationGroups: visible as string[],
        seesUntagged: untagged as boolean,
      }
      const values = (chosen: HandledCreationGroups | null) =>
        creationGroupFilterOptions(scoped, groups, chosen).map((option) => option.value)
      expect(values(null)).toEqual(list)
      expect(values({ groupIds: [1], untagged: false, off: false })).toEqual(list)
    },
  )

  it('names everything a scoped moderator sees in the words of the whole list', () => {
    const [first] = creationGroupFilterOptions(
      { seesAllCreationGroups: false, visibleCreationGroups: ['kueche'], seesUntagged: true },
      groups,
      null,
    )
    expect(first).toEqual({ value: '', text: '(mit und ohne Gruppe)' })
  })
})

describe('creationGroupFilterArguments', () => {
  it('sends a token as it is, and a single group by its id', () => {
    expect(creationGroupFilterArguments('')).toEqual({ creationGroup: '' })
    expect(creationGroupFilterArguments('*handled')).toEqual({ creationGroup: '*handled' })
    expect(creationGroupFilterArguments('2')).toEqual({ creationGroup: '', creationGroupId: 2 })
  })
})
