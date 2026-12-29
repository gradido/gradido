// AI-GENERATED — not an architecture reference

import type { Page } from '@playwright/test'
import de from '../src/locales/de.json' with { type: 'json' }
import { resumedChat } from './fixtures/aiChat'
import {
  contributionList,
  groups,
  listedContribution,
  threadAnswers,
  threadMessage,
} from './fixtures/contributions'
import { FILE } from './fixtures/fileLinks'
import { expect, Failure, settled, test } from './fixtures/graphql'
import { picture, SERVED_PICTURE } from './fixtures/pictures'
import { moderator, signedInAnswers, signIn } from './fixtures/signIn'

type Variables = Record<string, unknown>
type Sent = { sentFor: (field: string) => { variables: Variables }[] }

const OPEN = ['IN_PROGRESS', 'PENDING']
const KEPT = 'gradido-admin-last-search'

// What the page asks for. Without an order the server sorts DESC as well: the old admin leaves
// it out from the second request on, so it is compared as the server reads it.
function question(
  statusFilter: string[],
  // the page opens on "Meine Gruppen" for whoever sees every group, as the moderator here (MG1)
  {
    query = '',
    hideResubmission = true,
    creationGroup = '*handled',
    creationGroupId = 0,
    currentPage = 1,
    onlyResubmission = false,
  } = {},
) {
  return {
    filter: {
      statusFilter,
      query,
      hideResubmission,
      creationGroup,
      // a single group: sent only where one is chosen
      ...(creationGroupId ? { creationGroupId } : {}),
      // asked for only by the start page's line of the resubmissions
      ...(onlyResubmission ? { onlyResubmission } : {}),
    },
    paginated: { currentPage, pageSize: 25, order: 'DESC' },
  }
}
const listQuestions = (graphql: Sent) =>
  graphql.sentFor('adminListContributions').map(({ variables }) => {
    const paginated = variables.paginated as Variables | undefined
    return paginated ? { ...variables, paginated: { order: 'DESC', ...paginated } } : variables
  })

const contributions = [
  listedContribution(1),
  listedContribution(2, 2, {
    contributionStatus: 'IN_PROGRESS',
    lastMessageType: 'DIALOG',
    lastMessageByModerator: true,
    creationGroups: [{ id: 1, tag: 'garten', name: 'Garten' }],
    moderatorId: 9,
    moderatorUserName: 'Mod Erator',
    updatedBy: 9,
    updatedByUserName: 'Up Dater',
  }),
  listedContribution(3, 3, { lastMessageType: 'HISTORY', lastMessageByModerator: false }),
]
const own = listedContribution(4, 4, {
  user: { ...listedContribution(4).user, gradidoID: moderator.gradidoID },
})

test.beforeEach(async ({ graphql }) => {
  graphql.answer({
    ...signedInAnswers(),
    ...resumedChat,
    adminListContributions: contributionList([...contributions, own], 60),
    creationGroups: groups,
    // the old admin's menu asks for these, and shows nothing of them
    adminOpenCreations: [],
  })
})

const rows = (page: Page) => page.locator('.open-creations-table > table > tbody > tr')
const row = (page: Page, index: number) => rows(page).nth(index)
const tab = (page: Page, name: string) => page.getByRole('tab', { name })
// the number at "Offen", and the one at "Schöpfung" in the menu
const openNumber = (page: Page) => page.locator('.tab-badge')
const menuBadge = (page: Page) =>
  page.locator('nav.navbar').getByRole('link', { name: de.creation }).locator('.badge')
const groupFilter = (page: Page) => page.getByTestId('creation-group-filter')
const dialog = (page: Page) => page.getByRole('dialog')
const kept = (page: Page) => page.evaluate((key) => localStorage.getItem(key), KEPT)
const keep = (page: Page, value: object) =>
  page.addInitScript(
    ([key, kept]) => localStorage.setItem(key, kept),
    [KEPT, JSON.stringify({ [moderator.gradidoID]: value })],
  )
const open = async (page: Page) => {
  await signIn(page, '/creation-confirm')
  await expect(rows(page)).toHaveCount(4)
}

test('lists the open contributions, asking once', async ({ page, graphql }) => {
  await open(page)

  // the page's name, the menu's word
  await expect(page.getByRole('heading', { name: de.creation, exact: true })).toBeVisible()
  expect(listQuestions(graphql)).toEqual([question(OPEN)])
  expect(graphql.sentFor('creationGroups')).toHaveLength(1)
  await expect(page.locator('.open-creations-table thead th')).toHaveText([
    de.delete,
    de.deny,
    '',
    de.name,
    de.creation,
    de.text,
    `${de.created} ${de.createdAt}`,
    de.crea.column,
    de.details,
    de.save,
  ])
  // the count of the whole list, on the tab and -- the list being theirs -- in the menu; the tab's
  // calm beside the menu's red, which counts what waits for the moderator (Bernd, 26.11.2026)
  await expect(openNumber(page)).toHaveText('60')
  await expect(menuBadge(page)).toHaveText('60')
  await expect(openNumber(page)).toHaveClass(/bg-body-secondary/)
  await expect(openNumber(page)).not.toHaveClass(/text-bg-danger/)
  await expect(row(page, 0).locator('td').nth(3)).toHaveText(/First1 Last1\s+member1/)
  await expect(row(page, 0).locator('td').nth(4)).toContainText('100 GDD')
  await expect(row(page, 0).getByTestId('member-avatar')).toHaveText('ME')
  // when it was created, and small below it when it was entered -- also for a screen reader
  await expect(row(page, 0).locator('td').nth(6)).toHaveText(/^\S*2026 \S*2026$/)
  await expect(
    page.getByRole('columnheader', { name: `${de.created} ${de.createdAt}`, exact: true }),
  ).toBeVisible()
  await expect(page.locator('.pagination .page-item:not(.disabled)')).toHaveText([
    '1',
    '2',
    '3',
    '›',
    '»',
  ])
})

test.describe('in a browser of another language', () => {
  test.use({ locale: 'en-US' })

  test('writes the dates in the language of the admin', async ({ page }) => {
    await open(page)

    await expect(row(page, 0).locator('td').nth(6)).toHaveText('1.10.2026 5.10.2026')
    await expect(row(page, 0).locator('td').nth(6).locator('.small')).toHaveText('5.10.2026')
  })
})

test('marks each row by its state and tells what waits in it', async ({ page }) => {
  await open(page)

  await expect(rows(page)).toHaveClass(new Array(4).fill('table-primary'))
  const details = page.locator('.open-creations-table td:nth-child(9)')
  await expect(details.locator('button[aria-expanded="false"]')).toHaveCount(3)
  await expect(details.nth(0).locator('button')).toHaveAttribute('title', de.details)
  await expect(details.nth(1).locator('button')).toHaveAttribute(
    'title',
    `${de.details} – ${de.contribution.detailsState.question}`,
  )
  await expect(details.nth(2).locator('button')).toHaveAttribute(
    'title',
    `${de.details} – ${de.contribution.detailsState.changed}`,
  )
  await expect(details.nth(2).locator('svg')).toHaveClass('details-signal')
  // who changed it and who entered it, below the text
  await expect(row(page, 1).locator('td').nth(5).locator('small')).toHaveText(
    'Text von Up Dater bearbeitet. | Erstellt von Mod Erator.',
  )
  await expect(row(page, 1).locator('.group-select .dropdown-toggle')).toHaveText('Garten')
})

test('shows the link of a contribution as a card under its text, and signs its picture until the row is opened', async ({
  page,
  graphql,
}) => {
  const attached = { image: picture(1), fileLink: FILE }
  graphql.answer({
    adminListContributions: contributionList([
      listedContribution(1, 1, {
        ...attached,
        memo: '**Beete** gejätet\nund gegossen',
        moderatorId: 9,
        moderatorUserName: 'Mod Erator',
      }),
      listedContribution(4, 4, { ...attached, user: own.user, image: picture(2) }),
    ]),
    adminContributionImage: SERVED_PICTURE,
    contactRefs: [],
    ...threadAnswers([threadMessage(1)]),
  })
  await signIn(page, '/creation-confirm')
  const asked = () =>
    graphql.sentFor('adminContributionImage').map(({ variables }) => variables.imageUuid)
  const words = row(page, 0).getByTestId('listed-words')
  await expect(words).toHaveText(/^Beete gejätet\s+und gegossen/)
  await expect(words.locator('strong')).toHaveText('Beete')
  // whole in the row, however long: it is decided from there
  await expect(words).toHaveCSS('-webkit-line-clamp', 'none')
  await expect(words.getByTestId('file-card')).toHaveAttribute('href', FILE)
  await expect(row(page, 0).getByTestId('listed-picture-sign')).toHaveText(de.picture.word)
  await expect(row(page, 0).getByTestId('message-picture')).toHaveCount(0)
  // the moderator's own does not open: its picture stands in the row; a folded one asks for none
  const ownPicture = row(page, 1).getByTestId('message-picture')
  await ownPicture.scrollIntoViewIfNeeded()
  await expect(ownPicture.locator('img')).toHaveAttribute('src', /^data:image\/jpeg/)
  await expect(row(page, 1).getByTestId('listed-picture-sign')).toHaveCount(0)
  expect(asked()).toEqual([picture(2).imageUuid])

  await row(page, 0)
    .getByRole('button', { name: /^Details/ })
    .click()
  await expect(row(page, 0).getByTestId('listed-picture-sign')).toHaveCount(0)
  await row(page, 0).getByTestId('message-picture').click()
  await expect(
    dialog(page)
      .filter({ hasText: de.picture.of.replace('{name}', 'member1') })
      .getByTestId('message-picture-large'),
  ).toBeVisible()
  expect(asked()).toEqual([picture(2).imageUuid, picture(1).imageUuid])
})

test('shows the picture the member put in place of the one before, as the list comes anew', async ({
  page,
  graphql,
}) => {
  const withPicture = (id: number) =>
    contributionList([listedContribution(4, 4, { user: own.user, image: picture(id) })])
  graphql.answer({
    adminListContributions: withPicture(1),
    adminContributionImage: SERVED_PICTURE,
    contactRefs: [],
  })
  await signIn(page, '/creation-confirm')
  const asked = () =>
    graphql.sentFor('adminContributionImage').map(({ variables }) => variables.imageUuid)
  await expect.poll(asked).toEqual([picture(1).imageUuid])

  graphql.answer({ adminListContributions: withPicture(2) })
  await page.locator('.test-input-criteria').fill('Memo')
  await expect.poll(asked).toEqual([picture(1).imageUuid, picture(2).imageUuid])
})

test("offers no decision on the moderator's own contribution", async ({ page }) => {
  await open(page)

  for (const name of [de.delete, de.deny, de.crea.column, de.details, de.save]) {
    await expect(row(page, 3).getByTitle(name, { exact: true })).toHaveCount(0)
  }
  await expect(row(page, 3).getByTitle(de.filter.byEmail)).toBeVisible()
  await expect(row(page, 3).locator('.group-select')).toBeVisible()
})

test('shows the other states on their tabs, each from its first page', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    adminListContributions: (variables: Variables) => {
      const { statusFilter } = variables.filter as { statusFilter: string[] }
      // "all" shows a confirmed one
      const status = statusFilter.length > 2 ? 'CONFIRMED' : statusFilter[0]
      return contributionList(
        [
          listedContribution(5, 5, {
            contributionStatus: status,
            closedAt: '2026-10-20T09:00:00.000Z',
            closedBy: 9,
            closedByUserName: 'Mod Erator',
            creationGroups: [{ id: 2, tag: 'kueche', name: null }],
          }),
        ],
        60,
      )
    },
  })
  await signIn(page, '/creation-confirm')
  await expect(rows(page)).toHaveCount(1)
  await page.locator('.pagination').getByText('2', { exact: true }).click()
  await expect.poll(() => listQuestions(graphql).length).toBe(2)

  await tab(page, de.contributions.confirms).click()
  await expect(page.locator('#hide-resubmission')).toHaveCount(0)
  await expect(rows(page)).toHaveClass(['table-success'])
  // an administrator may test Crea on closed contributions too
  await expect(row(page, 0).getByTitle(de.crea.column)).toHaveCount(1)
  await expect(page.locator('.open-creations-table thead th')).toHaveText([
    '',
    de.name,
    de.creation,
    de.text,
    `${de.created} ${de.createdAt}`,
    de.crea.column,
    de.details,
  ])
  await expect(row(page, 0).locator('td').nth(4)).toHaveText('1.10.2026 5.10.2026')
  // a closed contribution names its group, and who closed it when
  await expect(row(page, 0).locator('.group-select')).toHaveCount(0)
  await expect(row(page, 0).locator('td').nth(3)).toContainText('#kueche')
  await expect(row(page, 0).locator('td').nth(3).locator('small')).toHaveText(
    'Bestätigt von Mod Erator am 20.10.2026.',
  )
  await tab(page, de.contributions.denied).click()
  await expect(rows(page)).toHaveClass(['table-warning'])
  await tab(page, de.contributions.deleted).click()
  await expect(rows(page)).toHaveClass(['table-danger'])
  await tab(page, de.contributions.all).click()
  await expect(page.locator('.open-creations-table thead th').first()).toHaveText(de.status)
  // but on "all" only on the open ones
  await expect(row(page, 0).getByRole('button', { name: de.details })).toBeVisible()
  await expect(row(page, 0).getByTitle(de.crea.column)).toHaveCount(0)

  await expect.poll(() => listQuestions(graphql).length).toBe(6)
  expect(listQuestions(graphql).slice(2)).toEqual([
    question(['CONFIRMED'], { hideResubmission: false }),
    question(['DENIED'], { hideResubmission: false }),
    question(['DELETED'], { hideResubmission: false }),
    question([...OPEN, 'CONFIRMED', 'DENIED', 'DELETED'], { hideResubmission: false }),
  ])
  // the badge counts the open ones only
  await expect(openNumber(page)).toHaveText('60')
  expect(JSON.parse((await kept(page)) ?? '{}')[moderator.gradidoID]).toEqual({
    '/creation-confirm#tab': 4,
  })
})

test("searches from the first page, by text or by a member's address", async ({
  page,
  graphql,
}) => {
  await open(page)
  await page.locator('.pagination').getByText('2', { exact: true }).click()
  await expect.poll(() => listQuestions(graphql).length).toBe(2)

  await page.locator('.test-input-criteria').fill('garden')
  await expect.poll(() => listQuestions(graphql).length).toBe(3)
  await row(page, 1).getByTitle(de.filter.byEmail).click()
  await expect(page.locator('.test-input-criteria')).toHaveValue('member2@example.org')

  expect(listQuestions(graphql)).toEqual([
    question(OPEN),
    question(OPEN, { currentPage: 2 }),
    question(OPEN, { query: 'garden' }),
    question(OPEN, { query: 'member2@example.org' }),
  ])
  expect(JSON.parse((await kept(page)) ?? '{}')[moderator.gradidoID]).toEqual({
    '/creation-confirm': 'member2@example.org',
  })
})

test('shows what waits for a resubmission once the box is unticked', async ({ page, graphql }) => {
  await open(page)
  await expect(page.locator('label[for="hide-resubmission"]')).toHaveText(de.hide_resubmission)

  await page.locator('#hide-resubmission').uncheck()

  await expect
    .poll(() => listQuestions(graphql))
    .toEqual([question(OPEN), question(OPEN, { hideResubmission: false })])
})

test('opens on the search and tab kept, and counts the open ones apart', async ({
  page,
  graphql,
}) => {
  await keep(page, { '/creation-confirm': 'member1', '/creation-confirm#tab': 0 })
  graphql.answer({
    adminListContributions: (variables: Variables) =>
      variables.paginated
        ? contributionList([listedContribution(1)], 1)
        : { contributionCount: 42 },
  })
  await signIn(page, '/creation-confirm')

  await expect(rows(page)).toHaveCount(1)
  await expect(page.locator('.test-input-criteria')).toHaveValue('member1')
  // the tab counts what the search finds, the menu "Meine Gruppen" (MG1)
  await expect(openNumber(page)).toHaveText('1')
  await expect(menuBadge(page)).toHaveText('42')
  expect(listQuestions(graphql)).toEqual(
    expect.arrayContaining([
      { filter: { statusFilter: OPEN, hideResubmission: true, creationGroup: '*handled' } },
      question(OPEN, { query: 'member1' }),
    ]),
  )
  expect(listQuestions(graphql)).toHaveLength(2)
})

test('gives a kept search that finds nothing up for the whole list', async ({ page, graphql }) => {
  await keep(page, { '/creation-confirm': 'gone', '/creation-confirm#tab': 1 })
  graphql.answer({
    adminListContributions: (variables: Variables) =>
      !variables.paginated
        ? { contributionCount: 7 }
        : (variables.filter as Variables).query === 'gone'
          ? contributionList([], 0)
          : contributionList([listedContribution(1, 1, { contributionStatus: 'CONFIRMED' })], 1),
  })
  await signIn(page, '/creation-confirm')

  await expect(rows(page)).toHaveCount(1)
  await expect(page.locator('.test-input-criteria')).toHaveValue('')
  await expect(tab(page, de.contributions.confirms)).toHaveAttribute('aria-selected', 'true')
  const listed = listQuestions(graphql).filter((sent) => sent.paginated)
  expect(listed).toEqual([
    question(['CONFIRMED'], { query: 'gone', hideResubmission: false }),
    question(['CONFIRMED'], { hideResubmission: false }),
  ])
})

// MG5: the page asks "Meine Gruppen" before it knows that the creations are switched off, which finds
// nothing, whatever the search: the list asked then says whether a kept search gives way -- whichever
// of the two answers comes first
test('loses no kept search where the creations turn out switched off after the list (MG5)', async ({
  page,
  graphql,
}) => {
  await keep(page, { '/creation-confirm': 'member1', '/creation-confirm#tab': 0 })
  const held: ((answer: unknown) => void)[] = []
  graphql.answer({
    handledCreationGroups: () => new Promise((resolve) => held.push(resolve)),
    adminListContributions: (variables: Variables) =>
      !variables.paginated || (variables.filter as Variables).creationGroup === '*handled'
        ? contributionList([], 0)
        : contributionList([listedContribution(1)], 1),
  })
  const listed = page.waitForResponse((response) =>
    Boolean(response.request().postData()?.includes('paginated')),
  )
  await signIn(page, '/creation-confirm')
  await (await listed).finished()
  await expect.poll(() => held.length).toBe(1)
  held[0]({ groupIds: [], untagged: false, off: true })

  await expect(rows(page)).toHaveCount(1)
  await expect(page.locator('.test-input-criteria')).toHaveValue('member1')
  expect(listQuestions(graphql).filter((sent) => sent.paginated)).toEqual([
    question(OPEN, { query: 'member1' }),
    question(OPEN, { query: 'member1', creationGroup: '' }),
  ])
})

test('gives a kept search up where the creations turn out switched off before the list (MG5)', async ({
  page,
  graphql,
}) => {
  await keep(page, { '/creation-confirm': 'gone', '/creation-confirm#tab': 0 })
  graphql.answer({
    handledCreationGroups: { groupIds: [], untagged: false, off: true },
    adminListContributions: (variables: Variables) => {
      if (!variables.paginated) {
        return contributionList([], 0)
      }
      const { creationGroup, query } = variables.filter as Variables
      // the first list never answers here: the choice overtakes it
      return creationGroup === '*handled'
        ? new Promise(() => undefined)
        : query === 'gone'
          ? contributionList([], 0)
          : contributionList([listedContribution(1)], 1)
    },
  })
  await signIn(page, '/creation-confirm')

  await expect(rows(page)).toHaveCount(1)
  await expect(page.locator('.test-input-criteria')).toHaveValue('')
  expect(listQuestions(graphql).filter((sent) => sent.paginated)).toEqual([
    question(OPEN, { query: 'gone' }),
    question(OPEN, { query: 'gone', creationGroup: '' }),
    question(OPEN, { creationGroup: '' }),
  ])
})

test('filters by group from the first page', async ({ page, graphql }) => {
  await open(page)
  await page.locator('.pagination').getByText('3', { exact: true }).click()
  await expect.poll(() => listQuestions(graphql).length).toBe(2)

  await groupFilter(page).locator('.dropdown-toggle').click()
  await expect(groupFilter(page).locator('.dropdown-item')).toHaveText([
    de.creationGroupFilter.all,
    de.creationGroupFilter.grouped,
    de.creationGroupFilter.untagged,
    '#kueche',
    'Garten',
    // below a divider, a way and no choice (MG1)
    de.creationGroupFilter.chooseMine,
  ])
  await groupFilter(page).locator('.dropdown-item', { hasText: 'Garten' }).click()

  await expect
    .poll(() => listQuestions(graphql).at(-1))
    .toEqual(question(OPEN, { creationGroup: '', creationGroupId: 1 }))
  await expect(groupFilter(page).locator('.dropdown-toggle')).toHaveText('Garten')
})

// "Meine Gruppen" (MG1): the first row, the fixed ones, then only the groups ticked
// MG5: the creations switched off, as the support page (support.spec.ts): everything from the start
test('opens on everything, without "Meine Gruppen", where the creations are switched off (MG5)', async ({
  page,
  graphql,
}) => {
  graphql.answer({ handledCreationGroups: { groupIds: [2], untagged: false, off: true } })
  await open(page)
  await expect
    .poll(() =>
      listQuestions(graphql).map((question) => (question.filter as Variables).creationGroup),
    )
    .toEqual(['*handled', ''])
  await expect(groupFilter(page).locator('.dropdown-toggle')).toHaveText(de.creationGroupFilter.all)
  await groupFilter(page).locator('.dropdown-toggle').click()
  await expect(groupFilter(page).locator('.dropdown-item')).toHaveText([
    de.creationGroupFilter.all,
    de.creationGroupFilter.grouped,
    de.creationGroupFilter.untagged,
    '#kueche',
    'Garten',
    de.creationGroupFilter.editMine,
  ])
})

test('opens on "Meine Gruppen" for whoever chose, and offers their groups alone', async ({
  page,
  graphql,
}) => {
  graphql.answer({ handledCreationGroups: { groupIds: [2], untagged: false, off: false } })
  await open(page)

  expect(listQuestions(graphql)).toEqual([question(OPEN, { creationGroup: '*handled' })])
  await expect(groupFilter(page).locator('.dropdown-toggle')).toHaveText(
    de.creationGroupFilter.mine,
  )
  await groupFilter(page).locator('.dropdown-toggle').click()
  await expect(groupFilter(page).locator('.dropdown-item')).toHaveText([
    de.creationGroupFilter.mine,
    de.creationGroupFilter.all,
    de.creationGroupFilter.grouped,
    de.creationGroupFilter.untagged,
    '#kueche',
    de.creationGroupFilter.editMine,
  ])
  await groupFilter(page).locator('.dropdown-item', { hasText: de.creationGroupFilter.all }).click()
  await expect
    .poll(() => listQuestions(graphql).at(-1))
    .toEqual(question(OPEN, { creationGroup: '' }))
})

test('leads from the filter to "Meine Gruppen", and leaves the filter as it is', async ({
  page,
  graphql,
}) => {
  await open(page)
  await groupFilter(page).locator('.dropdown-toggle').click()
  await groupFilter(page).getByTestId('creation-group-filter-mine').click()

  await expect(page).toHaveURL(/\/admin\/my-groups$/)
  await expect(page.getByRole('heading', { name: de.myGroups.title })).toBeVisible()
  // no other list was asked for: the line is a way, not a choice
  expect(listQuestions(graphql)).toEqual([question(OPEN)])
})

// The number at "Schöpfung" counts one thing (MG1): the open ones in "Meine Gruppen", the
// resubmissions hidden -- what the start page counts --, whatever list the page shows. The number at
// "Offen" counts the list (Bernd, 26.11.2026): here 2 in "Garten", 3 with its resubmissions.
function counted(variables: Variables) {
  const filter = variables.filter as Variables
  const shown = filter.hideResubmission === false
  return filter.creationGroupId === 1 ? (shown ? 3 : 2) : shown ? 75 : 60
}
const countedList = (variables: Variables) =>
  variables.paginated
    ? contributionList([...contributions, own], counted(variables))
    : { contributionCount: counted(variables) }
test('keeps the number at "Schöpfung" while the tab counts what a group and the resubmissions leave', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminListContributions: countedList })
  await open(page)
  await expect(menuBadge(page)).toHaveText('60')
  await expect(openNumber(page)).toHaveText('60')

  await groupFilter(page).locator('.dropdown-toggle').click()
  await groupFilter(page).locator('.dropdown-item', { hasText: 'Garten' }).click()
  await expect(openNumber(page)).toHaveText('2')
  await page.locator('#hide-resubmission').uncheck()
  await expect(openNumber(page)).toHaveText('3')

  await expect(menuBadge(page)).toHaveText('60')
  await settled(page)
  // nothing else counted: the list answers the number at its tab, the badges keep theirs
  expect(listQuestions(graphql).filter((sent) => !sent.paginated)).toEqual([])
})

test('counts both numbers anew after a decision on another list, in two questions', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminListContributions: countedList, confirmContribution: true })
  await open(page)
  await groupFilter(page).locator('.dropdown-toggle').click()
  await groupFilter(page).locator('.dropdown-item', { hasText: 'Garten' }).click()
  await expect.poll(() => listQuestions(graphql).length).toBe(2)

  graphql.answer({
    adminListContributions: (variables: Variables) =>
      variables.paginated
        ? countedList(variables)
        : {
            contributionCount: (variables.filter as Variables).creationGroupId === 1 ? 1 : 59,
          },
  })
  await row(page, 0).getByRole('button', { name: de.save, exact: true }).click()
  await dialog(page).getByRole('button', { name: de.overlay.confirm.yes }).click()

  await expect(menuBadge(page)).toHaveText('59')
  await expect(openNumber(page)).toHaveText('1')
  const counts = listQuestions(graphql).filter((sent) => !sent.paginated)
  expect(counts).toEqual(
    expect.arrayContaining([
      { filter: { statusFilter: OPEN, hideResubmission: true, creationGroup: '*handled' } },
      {
        filter: {
          statusFilter: OPEN,
          query: '',
          hideResubmission: true,
          creationGroup: '',
          creationGroupId: 1,
        },
      },
    ]),
  )
  expect(counts).toHaveLength(2)
})

// Beside another tab the number at "Offen" stays as the open tab counted it, and follows the search
// and the group in a count of its own (Bernd, 26.11.2026).
test('keeps the number at "Offen" beside another tab, and counts it there with the search', async ({
  page,
  graphql,
}) => {
  // the confirmed list counts 3: a number taken from it would show
  const confirmed = (variables: Variables) =>
    ((variables.filter as Variables).statusFilter as string[]).includes('CONFIRMED')
  graphql.answer({
    adminListContributions: (variables: Variables) =>
      variables.paginated
        ? contributionList([...contributions, own], confirmed(variables) ? 3 : 60)
        : { contributionCount: (variables.filter as Variables).query === 'garden' ? 4 : 99 },
  })
  await open(page)
  await tab(page, de.contributions.confirms).click()
  await expect.poll(() => listQuestions(graphql).length).toBe(2)
  await expect(openNumber(page)).toHaveText('60')

  await page.locator('.test-input-criteria').fill('garden')
  await expect(openNumber(page)).toHaveText('4')
  await expect(menuBadge(page)).toHaveText('60')
  // the tab changed without a count: the one count is the search's
  expect(listQuestions(graphql).filter((sent) => !sent.paginated)).toEqual([
    {
      filter: {
        statusFilter: OPEN,
        query: 'garden',
        hideResubmission: true,
        creationGroup: '*handled',
      },
    },
  ])
})

// Beside another tab an earlier count, answered late, does not put back its number: the question
// last asked decides.
test('keeps the number of the search last typed, also where an earlier count answers late', async ({
  page,
  graphql,
}) => {
  const held: ((answer: unknown) => void)[] = []
  graphql.answer({
    adminListContributions: (variables: Variables) => {
      const filter = variables.filter as Variables
      if (variables.paginated) {
        return contributionList([...contributions, own], 60)
      }
      if (filter.query === 'gar') {
        return new Promise((resolve) => held.push(resolve))
      }
      return { contributionCount: filter.query === 'garden' ? 4 : 99 }
    },
  })
  await open(page)
  await tab(page, de.contributions.confirms).click()
  await expect.poll(() => listQuestions(graphql).length).toBe(2)
  await page.locator('.test-input-criteria').fill('gar')
  await expect.poll(() => held.length).toBe(1)
  await page.locator('.test-input-criteria').fill('garden')
  await expect(openNumber(page)).toHaveText('4')

  held[0]({ contributionCount: 17 })
  await settled(page)
  await expect(openNumber(page)).toHaveText('4')
})

// Opened on another tab without a search, the number at "Offen" is the badges' count: one question
// sets both (MG1).
test('counts the open ones once where the page opens on another tab without a search', async ({
  page,
  graphql,
}) => {
  await keep(page, { '/creation-confirm#tab': 1 })
  graphql.answer({
    adminListContributions: (variables: Variables) =>
      variables.paginated
        ? contributionList([listedContribution(1, 1, { contributionStatus: 'CONFIRMED' })], 1)
        : { contributionCount: 42 },
  })
  await signIn(page, '/creation-confirm')
  await expect(rows(page)).toHaveCount(1)

  await expect(openNumber(page)).toHaveText('42')
  await expect(menuBadge(page)).toHaveText('42')
  expect(listQuestions(graphql).filter((sent) => !sent.paginated)).toEqual([
    {
      filter: { statusFilter: OPEN, query: '', hideResubmission: true, creationGroup: '*handled' },
    },
  ])
})

// "" is on offer with a choice only (MG1): picked while the page still knew a choice that was
// cleared on another device, the filter names the same list by the row that now means everything.
test('names the whole list where the choice was cleared elsewhere as it was picked', async ({
  page,
  graphql,
}) => {
  // the start page keeps a choice ...
  graphql.answer({
    handledCreationGroups: { groupIds: [1], untagged: false, off: false },
    waitingForModeration: { contributionCount: 0 },
    waitingForMember: { contributionCount: 0 },
    allOpen: { contributionCount: 0 },
    everythingOpen: { contributionCount: 0 },
    adminCountOpenSupportTickets: {
      forModeration: 0,
      forMember: 0,
      onResubmission: 0,
      elsewhere: 0,
      elsewhereOnResubmission: 0,
      off: false,
    },
  })
  await signIn(page, '')
  await expect
    .poll(
      async () =>
        JSON.parse((await page.evaluate(() => localStorage.getItem('gradido-admin'))) ?? '{}')
          .handledCreationGroups?.groupIds,
    )
    .toEqual([1])
  // ... which another device clears before the creation page asks for it
  const held: ((answer: unknown) => void)[] = []
  graphql.answer({
    creationGroups: () => new Promise((resolve) => held.push(resolve)),
    handledCreationGroups: { groupIds: [], untagged: false, off: false },
  })
  await page.locator('nav.navbar').getByRole('link', { name: de.creation }).click()
  await expect(rows(page)).toHaveCount(4)
  await groupFilter(page).locator('.dropdown-toggle').click()
  await groupFilter(page).locator('.dropdown-item', { hasText: de.creationGroupFilter.all }).click()
  await expect
    .poll(() => listQuestions(graphql).at(-1))
    .toEqual(question(OPEN, { creationGroup: '' }))

  await expect.poll(() => held.length).toBe(1)
  held[0](groups)
  // the answer read: the groups stand in the filter
  await expect(groupFilter(page).locator('.dropdown-item', { hasText: 'Garten' })).toHaveCount(1)

  await expect(groupFilter(page).locator('.dropdown-toggle')).toHaveText(de.creationGroupFilter.all)
  // the same list, not asked for again
  expect(listQuestions(graphql).filter((sent) => sent.paginated)).toHaveLength(2)
})

// The badges' list sets them from its answer also where a search went out meanwhile: the
// question's mark decides, not the page's own (MG1). The number at "Offen" is the search's by then.
test('sets the number at "Schöpfung" from the first list, also once a search is typed', async ({
  page,
  graphql,
}) => {
  const held: ((answer: unknown) => void)[] = []
  graphql.answer({
    adminListContributions: (variables: Variables) => {
      const filter = variables.filter as Variables
      if (variables.paginated && filter.query === '' && held.length === 0) {
        return new Promise((resolve) => held.push(resolve))
      }
      // the search finds one contribution the first list does not hold
      return contributionList([listedContribution(7)], 1)
    },
  })
  await signIn(page, '/creation-confirm')
  await expect.poll(() => held.length).toBe(1)
  await page.locator('.test-input-criteria').fill('garden')
  await expect.poll(() => listQuestions(graphql).length).toBe(2)
  await expect(rows(page)).toHaveCount(1)

  held[0](contributionList([...contributions, own], 42))

  await expect(menuBadge(page)).toHaveText('42')
  // the late answer set the badges only: the rows and the number at "Offen" stay the search's
  await expect(openNumber(page)).toHaveText('1')
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page).first()).toContainText('First7')
  await expect(page.locator('.test-input-criteria')).toHaveValue('garden')
})

test('offers a scoped moderator only the groups they look after', async ({ page, graphql }) => {
  const scoped = {
    ...moderator,
    role: 'MODERATOR',
    seesAllCreationGroups: false,
    visibleCreationGroups: ['kueche'],
    seesUntagged: false,
  }
  graphql.answer(signedInAnswers(scoped))
  await signIn(page, '/creation-confirm', scoped)
  await expect(rows(page)).toHaveCount(4)

  // the list opens on their groups, the badges count all they see, apart (MG1)
  await expect.poll(() => listQuestions(graphql).length).toBe(2)
  expect(listQuestions(graphql)).toEqual(
    expect.arrayContaining([
      question(OPEN, { creationGroup: '*grouped' }),
      { filter: { statusFilter: OPEN, hideResubmission: true, creationGroup: '*handled' } },
    ]),
  )
  await groupFilter(page).locator('.dropdown-toggle').click()
  await expect(groupFilter(page).locator('.dropdown-item')).toHaveText([
    de.creationGroupFilter.grouped,
    '#kueche',
  ])
  // a moderator without the right to ask Crea sees no column for it
  await expect(page.getByRole('columnheader', { name: de.crea.column })).toHaveCount(0)
})

// A moderator of groups who sees what is in no group as well begins on all they see: what the start
// page and the badges count for them, as on the support page (SUA-026; coderabbit on #4350).
test('opens a scoped moderator who also sees what is in no group on all they see', async ({
  page,
  graphql,
}) => {
  const scoped = {
    ...moderator,
    role: 'MODERATOR',
    seesAllCreationGroups: false,
    visibleCreationGroups: ['kueche'],
    seesUntagged: true,
  }
  graphql.answer(signedInAnswers(scoped))
  await signIn(page, '/creation-confirm', scoped)
  await expect(rows(page)).toHaveCount(4)

  // no group named: the server keeps to the scope
  await expect.poll(() => listQuestions(graphql).length).toBe(2)
  expect(listQuestions(graphql)).toEqual(
    expect.arrayContaining([question(OPEN, { creationGroup: '' })]),
  )
  // and it stays there once the groups and the choice have answered
  await expect(groupFilter(page).locator('.dropdown-toggle')).toHaveText(de.creationGroupFilter.all)
  await groupFilter(page).locator('.dropdown-toggle').click()
  await expect(groupFilter(page).locator('.dropdown-item')).toHaveText([
    de.creationGroupFilter.all,
    de.creationGroupFilter.grouped,
    de.creationGroupFilter.untagged,
    '#kueche',
  ])
})

// After a decision the badges are counted anew (MG1): the server's count, one fewer -- on their list
// in the question that counts the number at "Offen" too.
const afterOneDecision = (variables: Variables) =>
  variables.paginated ? contributionList([...contributions, own], 60) : { contributionCount: 59 }
const COUNTED_ANEW = {
  filter: { statusFilter: OPEN, query: '', hideResubmission: true, creationGroup: '*handled' },
}

for (const [decision, button, mutation, toast] of [
  ['confirm', de.save, 'confirmContribution', de.creation_form.toasted_created],
  ['deny', de.deny, 'denyContribution', de.creation_form.toasted_denied],
  ['delete', de.delete, 'adminDeleteContribution', de.creation_form.toasted_delete],
] as const) {
  test(`asks once more, then sends the decision ${decision}`, async ({ page, graphql }) => {
    graphql.answer({ [mutation]: true })
    await open(page)
    graphql.answer({ adminListContributions: afterOneDecision })

    await row(page, 0).getByRole('button', { name: button, exact: true }).click()
    await expect(dialog(page).locator('.modal-title')).toHaveText(de.overlay[decision].title)
    await expect(dialog(page).locator('.modal-body .row')).toHaveText([
      'Betrag100 GDD',
      'Schöpfung für MonatOktober 2026',
      'NachrichtMemo of contribution 1',
      'NameFirst1 Last1',
      'E-Mailmember1@example.org',
    ])
    await expect(dialog(page).locator('.modal-body p')).toHaveText([
      de.overlay[decision].text,
      de.overlay[decision].question,
    ])
    await dialog(page).getByRole('button', { name: de.overlay[decision].yes }).click()

    await expect(rows(page)).toHaveCount(3)
    await expect(dialog(page)).toHaveCount(0)
    await expect(page.getByRole('alert')).toContainText(toast)
    await expect(openNumber(page)).toHaveText('59')
    expect(graphql.sentFor(mutation).map((sent) => sent.variables)).toEqual([{ id: 1 }])
    // the list stays, the badges are counted anew (MG1)
    expect(listQuestions(graphql)).toEqual([question(OPEN), COUNTED_ANEW])
  })
}

test('keeps a contribution whose decision is refused', async ({ page, graphql }) => {
  graphql.answer({ confirmContribution: new Failure('Contribution already confirmed') })
  await open(page)

  await row(page, 1).getByRole('button', { name: de.save, exact: true }).click()
  await dialog(page).getByRole('button', { name: de.overlay.confirm.yes }).click()

  await expect(page.getByRole('alert')).toContainText('Contribution already confirmed')
  await expect(dialog(page)).toHaveCount(0)
  await expect(rows(page)).toHaveCount(4)
  await expect(openNumber(page)).toHaveText('60')
})

test('sends a decision once, however often it is pressed', async ({ page, graphql }) => {
  graphql.answer({ denyContribution: true })
  await open(page)
  graphql.answer({ adminListContributions: afterOneDecision })

  await row(page, 0).getByRole('button', { name: de.deny, exact: true }).click()
  await dialog(page).getByRole('button', { name: de.overlay.deny.yes }).dblclick()

  await expect(rows(page)).toHaveCount(3)
  expect(graphql.sentFor('denyContribution')).toHaveLength(1)
  await expect(openNumber(page)).toHaveText('59')
})

test('sends nothing where the decision is called off', async ({ page, graphql }) => {
  await open(page)

  await row(page, 0).getByRole('button', { name: de.delete, exact: true }).click()
  await dialog(page).getByRole('button', { name: de.overlay.cancel }).click()
  await expect(dialog(page)).toHaveCount(0)
  await row(page, 0).getByRole('button', { name: de.deny, exact: true }).click()
  await dialog(page).getByRole('button', { name: 'Close' }).click()
  await expect(dialog(page)).toHaveCount(0)

  expect(graphql.sentFor('adminDeleteContribution')).toEqual([])
  expect(graphql.sentFor('denyContribution')).toEqual([])
  await expect(rows(page)).toHaveCount(4)
})

// a question opened from the first row's "Löschen", once it has the keyboard
const askToDelete = async (page: Page) => {
  await open(page)
  const opener = row(page, 0).getByRole('button', { name: de.delete, exact: true })
  await opener.click()
  await expect(dialog(page)).toBeVisible()
  // the window takes the keyboard as it opens
  await expect.poll(() => keyboardInDialog(page)).toBe(true)
  return opener
}
const keyboardInDialog = (page: Page) =>
  page.evaluate(() => !!document.activeElement?.closest('.modal'))

test('keeps the keyboard in the question', async ({ page }) => {
  await askToDelete(page)

  // back from the window itself, then round and round inside: the ×, yes, cancel
  for (const key of ['Shift+Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key)
    expect(await keyboardInDialog(page), key).toBe(true)
  }
})

test('gives the keyboard back to the button that asked', async ({ page }) => {
  const opener = await askToDelete(page)

  await dialog(page).getByRole('button', { name: 'Close' }).click()

  await expect(dialog(page)).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('closes the question on Escape', async ({ page, graphql }) => {
  await open(page)

  await row(page, 0).getByRole('button', { name: de.deny, exact: true }).click()
  await expect(dialog(page)).toBeVisible()
  await page.keyboard.press('Escape')

  await expect(dialog(page)).toHaveCount(0)
  expect(graphql.sentFor('denyContribution')).toEqual([])
})

const pickGroup = async (page: Page, index: number, group: string) => {
  await row(page, index).locator('.group-select .dropdown-toggle').click()
  await row(page, index).locator('.group-select .dropdown-item', { hasText: group }).click()
}

test('moves a contribution to another group once asked', async ({ page, graphql }) => {
  graphql.answer({ assignContributionCreationGroups: true })
  await open(page)

  await pickGroup(page, 1, '#kueche')
  await expect(dialog(page).locator('.modal-title')).toHaveText(de.contribution.changeGroup)
  await expect(dialog(page).locator('.modal-body p').first()).toHaveText(
    'Diesen Beitrag von Garten nach #kueche verschieben?',
  )
  await dialog(page).getByRole('button', { name: de.contribution.changeGroupConfirm }).click()

  await expect(page.getByRole('alert')).toContainText(de.contribution.changeGroupDone)
  expect(graphql.sentFor('assignContributionCreationGroups').map((sent) => sent.variables)).toEqual(
    [{ contributionId: 2, creationGroupIds: [2] }],
  )
  // the list anew: whether the contribution is still in it is the server's to say
  await expect.poll(() => listQuestions(graphql)).toEqual([question(OPEN), question(OPEN)])
})

test('puts the group back where the move is called off or refused', async ({ page, graphql }) => {
  graphql.answer({ assignContributionCreationGroups: new Failure('Contribution is closed') })
  await open(page)
  const shown = row(page, 0).locator('.group-select .dropdown-toggle')

  await pickGroup(page, 0, 'Garten')
  await expect(shown).toHaveText('Garten')
  await dialog(page).getByRole('button', { name: de.overlay.cancel }).click()
  await expect(shown).toHaveText(de.contribution.noGroup)
  await settled(page)
  expect(graphql.sentFor('assignContributionCreationGroups')).toEqual([])

  await pickGroup(page, 0, 'Garten')
  await dialog(page).getByRole('button', { name: de.contribution.changeGroupConfirm }).click()
  await expect(page.getByRole('alert')).toContainText('Contribution is closed')
  await expect(shown).toHaveText(de.contribution.noGroup)
  expect(listQuestions(graphql)).toHaveLength(1)
})

test('copies a selected text without its hashtags', async ({ page }) => {
  await open(page)

  const copied = await page.evaluate(() => {
    const cell = document.createElement('p')
    cell.textContent = 'Garden work #garten today'
    document.querySelector('.creation-confirm')?.append(cell)
    getSelection()?.selectAllChildren(cell)
    const event = new ClipboardEvent('copy', {
      clipboardData: new DataTransfer(),
      bubbles: true,
      cancelable: true,
    })
    cell.dispatchEvent(event)
    return event.clipboardData?.getData('text/plain')
  })

  expect(copied).toBe('Garden work  today')
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 1200 } })

  test('shows each contribution as a card with its buttons', async ({ page }) => {
    await open(page)

    const card = row(page, 0)
    await expect(card.locator('td')).toHaveCount(3)
    await expect(card.locator('.phone-head')).toContainText('First1 Last1')
    await expect(card.locator('.phone-head')).toContainText('100 GDD')
    await expect(card.locator('td').nth(1)).toHaveText('Memo of contribution 1')
    // when it was entered, below when it was created
    await expect(card.locator('.phone-head div.text-body-secondary')).toHaveText(
      `${de.createdAt} 5.10.2026`,
    )
    await expect(card.locator('.phone-actions button')).toHaveCount(5)
    expect(
      await card
        .locator('.phone-actions button')
        .evaluateAll((buttons) => buttons.map((button) => button.getAttribute('title'))),
    ).toEqual([de.delete, de.deny, de.crea.column, de.details, de.contribution.confirm])
    // the moderator's own: no decision, and no details while it is open
    await expect(row(page, 3).locator('.phone-actions button')).toHaveCount(0)
  })

  test('names on a closed card when it was entered, and below its text who closed it when', async ({
    page,
    graphql,
  }) => {
    graphql.answer({
      adminListContributions: contributionList([
        listedContribution(5, 5, {
          contributionStatus: 'CONFIRMED',
          closedAt: '2026-10-20T09:00:00.000Z',
          closedBy: 9,
          closedByUserName: 'Mod Erator',
        }),
      ]),
    })
    await signIn(page, '/creation-confirm')
    await tab(page, de.contributions.confirms).click()

    await expect(row(page, 0).locator('.phone-head div.text-body-secondary')).toHaveText(
      `${de.createdAt} 5.10.2026`,
    )
    await expect(row(page, 0).locator('td').nth(1).locator('small')).toHaveText(
      'Bestätigt von Mod Erator am 20.10.2026.',
    )
  })

  test('offers no Crea on a card to a moderator without the right', async ({ page, graphql }) => {
    const plain = { ...moderator, role: 'MODERATOR' }
    graphql.answer(signedInAnswers(plain))
    await signIn(page, '/creation-confirm', plain)
    await expect(rows(page)).toHaveCount(4)

    await expect(row(page, 0).locator('.phone-actions button')).toHaveCount(4)
    await expect(row(page, 0).getByTitle(de.crea.column)).toHaveCount(0)
  })
})

test('starts over at the first page as the box is unticked', async ({ page, graphql }) => {
  await open(page)
  await page.locator('.pagination').getByText('3', { exact: true }).click()
  await expect.poll(() => listQuestions(graphql).length).toBe(2)

  await page.locator('#hide-resubmission').uncheck()

  await expect
    .poll(() => listQuestions(graphql).at(-1))
    .toEqual(question(OPEN, { hideResubmission: false }))
})

// The lines of the start page (Bernd, 01.12.2026): each opens the open tab on just what it counts,
// under a note with ✕, with its own choice -- the open tab, no search, the first group -- kept as
// the last one. Reached as a moderator reaches them: on the start page, by a click on the line.
test.describe('opened from a line of the start page', () => {
  // as many as each list holds: the line's, and beside it what the menu counts open
  const byLine = (variables: Variables) => {
    const filter = variables.filter as Variables
    const states = (filter.statusFilter as string[]).join()
    const count = filter.onlyResubmission
      ? 39
      : states === 'IN_PROGRESS'
        ? 2
        : states === 'PENDING'
          ? 28
          : states === OPEN.join()
            ? 30
            : 7
    return variables.paginated
      ? contributionList([listedContribution(1)], count)
      : { contributionCount: count }
  }
  const lists = (graphql: Sent) => listQuestions(graphql).filter((sent) => sent.paginated)
  const note = (page: Page) => page.getByTestId('waiting-note')
  const fromLine = async (page: Page, line: string) => {
    await signIn(page, '/')
    await page.getByTestId(line).getByRole('link').click()
  }

  test.beforeEach(({ graphql }) => {
    graphql.answer({
      adminListContributions: byLine,
      // the start page's counts, the same as the lists hold
      waitingForModeration: { contributionCount: 28 },
      waitingForMember: { contributionCount: 2 },
      allOpen: { contributionCount: 69 },
      everythingOpen: { contributionCount: 30 },
      adminCountOpenSupportTickets: {
        forModeration: 0,
        forMember: 0,
        onResubmission: 0,
        elsewhere: 0,
        elsewhereOnResubmission: 0,
        off: false,
      },
    })
  })

  test('lists just those of the line on the open tab, under its note, and forgets the address', async ({
    page,
    graphql,
  }) => {
    await keep(page, { '/creation-confirm': 'member1', '/creation-confirm#tab': 2 })
    await fromLine(page, 'waiting-for-member')

    await expect(note(page)).toHaveText(de.waitingNote.member)
    await expect(page).toHaveURL(/\/admin\/creation-confirm$/)
    await expect(tab(page, de.contributions.open)).toHaveAttribute('aria-selected', 'true')
    await expect(page.locator('.test-input-criteria')).toHaveValue('')
    await expect(rows(page)).toHaveCount(1)
    // the tab counts the line's list, the menu what is open (MG1)
    await expect(openNumber(page)).toHaveText('2')
    await expect(menuBadge(page)).toHaveText('30')
    expect(lists(graphql)).toEqual([question(['IN_PROGRESS'])])
    // the line's choice is the last one kept: no search, the first tab
    expect(JSON.parse((await kept(page)) ?? '{}')[moderator.gradidoID]).toEqual({})
  })

  test('shows all that is open again at its ×, from the first page', async ({ page, graphql }) => {
    await fromLine(page, 'waiting-for-moderation')
    await expect(note(page)).toHaveText(de.waitingNote.moderation)
    await expect(openNumber(page)).toHaveText('28')

    await page.getByRole('button', { name: de.waitingNote.clear }).click()

    await expect(note(page)).toHaveCount(0)
    await expect(openNumber(page)).toHaveText('30')
    expect(lists(graphql)).toEqual([question(['PENDING']), question(OPEN)])
  })

  test('lists the resubmissions alone, without the box that hides them', async ({
    page,
    graphql,
  }) => {
    await fromLine(page, 'on-resubmission')
    await expect(note(page)).toHaveText(de.waitingNote.resubmission)
    await expect(openNumber(page)).toHaveText('39')
    await expect(page.locator('#hide-resubmission')).toHaveCount(0)
    expect(lists(graphql)).toEqual([
      question(OPEN, { hideResubmission: false, onlyResubmission: true }),
    ])

    await page.getByRole('button', { name: de.waitingNote.clear }).click()

    // the open tab as it always opens: the box back, and ticked
    await expect(page.locator('#hide-resubmission')).toBeChecked()
    await expect(openNumber(page)).toHaveText('30')
  })

  test('ends on another tab, and counts the number at "Offen" without it', async ({
    page,
    graphql,
  }) => {
    await fromLine(page, 'waiting-for-member')
    await expect(openNumber(page)).toHaveText('2')

    await tab(page, de.contributions.confirms).click()

    await expect(note(page)).toHaveCount(0)
    await expect(openNumber(page)).toHaveText('30')
    await tab(page, de.contributions.open).click()
    await expect.poll(() => lists(graphql).at(-1)).toEqual(question(OPEN))
  })

  test('counts the number at "Offen" anew after a question back on a row of the line', async ({
    page,
    graphql,
  }) => {
    graphql.answer({
      ...threadAnswers([threadMessage(1)]),
      contactRefs: [],
      adminCreateContributionMessage: {
        id: 9,
        message: 'x',
        createdAt: '2026-10-06T09:00:00.000Z',
        updatedAt: null,
        type: 'DIALOG',
        userAlias: 'peter',
      },
    })
    await fromLine(page, 'waiting-for-moderation')
    await expect(openNumber(page)).toHaveText('28')
    const counted = () =>
      listQuestions(graphql).filter(
        (sent) =>
          !sent.paginated && (sent.filter as Variables).statusFilter?.toString() === 'PENDING',
      )
    await settled(page)
    expect(counted()).toEqual([])

    await row(page, 0)
      .getByRole('button', { name: /^Details/ })
      .click()
    const form = page.locator('.contribution-messages-formular')
    await form.locator('.tab-pane.active textarea').fill('a question')
    await page.getByTestId('submit-dialog').click()

    // the row stays where it is, now waiting for the member; the line's number is asked anew
    await expect(page.getByRole('alert')).toContainText(de.message.request)
    await expect.poll(() => counted()).toEqual([{ filter: question(['PENDING']).filter }])
    await expect(page.locator('.row-details-card')).toBeVisible()
    expect(lists(graphql)).toHaveLength(1)
  })

  test('opens as it always did on a line it does not know', async ({ page }) => {
    await keep(page, { '/creation-confirm': 'member1' })
    await signIn(page, '/')
    // signed in first: a page loaded before the sign-in is done has no session
    await expect(page.getByTestId('waiting-for-member')).toBeVisible()
    await page.goto('creation-confirm?waiting=everything')

    await expect(page.locator('.test-input-criteria')).toHaveValue('member1')
    await expect(rows(page)).toHaveCount(1)
    await expect(note(page)).toHaveCount(0)
  })
})
