// AI-GENERATED — not an architecture reference
import type { Page } from '@playwright/test'
import de from '../src/locales/de.json' with { type: 'json' }
import { expect, Failure, test } from './fixtures/graphql'
import { signedInAnswers, signIn } from './fixtures/signIn'

type Variables = Record<string, unknown>
const words = de.creationGroupsAdmin

const group = (id: number, more: Record<string, unknown> = {}) => ({
  id,
  tag: `tag${id}`,
  name: `Group ${id}`,
  ...more,
})
const GROUPS = [group(1), group(2, { name: null }), group(3)]

test.beforeEach(async ({ graphql }) => {
  graphql.answer({ ...signedInAnswers(), creationGroups: GROUPS })
})

const rows = (page: Page) => page.locator('.creation-group-list > li')
const row = (page: Page, index: number) => rows(page).nth(index)
const field = (page: Page, label: string) => page.getByRole('textbox', { name: label, exact: true })
const addButton = (page: Page) => page.getByRole('button', { name: words.add, exact: true })
const asked = (graphql: { sentFor: (field: string) => { variables: Variables }[] }, name: string) =>
  graphql.sentFor(name).map((sent) => sent.variables)
const open = async (page: Page) => {
  await signIn(page, '/creation-groups')
  await expect(rows(page)).toHaveCount(3)
}

test('lists the groups, each with its tag and the one button', async ({ page }) => {
  await open(page)

  await expect(page.locator('.h2')).toHaveText(words.title)
  // by label, not as the server sends them: "#tag2" before "Group 1"
  // a group without a name shows a dash for it
  await expect(row(page, 0)).toHaveText(`—#tag2${words.edit}`)
  await expect(row(page, 1)).toHaveText(`Group 1#tag1${words.edit}`)
  await expect(row(page, 2)).toHaveText(`Group 3#tag3${words.edit}`)
})

// Bernd, 24.12.2026: a long name squeezed the buttons of its row, and their words broke.
for (const width of [1280, 768, 360, 320]) {
  test(`keeps the button of a row on one line beside a long name, ${width}px wide`, async ({
    page,
    graphql,
  }) => {
    const name = 'Menschlich Wirtschaften Potsdam und Umgebung mit einem wirklich langen Namen'
    graphql.answer({
      creationGroups: [group(1, { name: 'A' }), group(2, { name, tag: 'MW-Potsdam-und-Umgebung' })],
    })
    await page.setViewportSize({ width, height: 800 })
    await signIn(page, '/creation-groups')
    await expect(rows(page)).toHaveCount(2)

    const box = async (index: number) => {
      const found = await row(page, index).getByRole('button', { name: words.edit }).boundingBox()
      if (!found) {
        throw new Error(`row ${index} has no button`)
      }
      return found
    }
    const [short, long] = [await box(0), await box(1)]
    // as wide and as high as beside a short name, at the same edge
    expect(long.width).toBeCloseTo(short.width, 0)
    expect(long.height).toBeCloseTo(short.height, 0)
    expect(long.x).toBeCloseTo(short.x, 0)
    // in the row of its name, not below it
    const nameBox = await row(page, 1).getByText(name).boundingBox()
    expect(nameBox && nameBox.x + nameBox.width).toBeLessThanOrEqual(long.x)
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(over).toBe(0)
  })
}

test('says so where there is no group yet', async ({ page, graphql }) => {
  graphql.answer({ creationGroups: [] })
  await signIn(page, '/creation-groups')

  await expect(page.getByText(words.empty)).toBeVisible()
})

test('says where the groups could not be read', async ({ page, graphql }) => {
  graphql.answer({ creationGroups: new Failure('no database') })
  await signIn(page, '/creation-groups')

  await expect(page.getByRole('alert')).toContainText('no database')
})

test.describe('a new group', () => {
  test('takes its tag from the name, until the tag is typed by hand', async ({ page }) => {
    await open(page)
    await expect(addButton(page)).toBeDisabled()

    await field(page, words.name).fill('  Freiwillige   Feuerwehr Mühlheim! ')
    await expect(field(page, words.tag)).toHaveValue('freiwillige-feuerwehr-mühlheim')
    await expect(addButton(page)).toBeEnabled()

    await field(page, words.tag).fill('ff')
    await field(page, words.name).fill('Feuerwehr')
    await expect(field(page, words.tag)).toHaveValue('ff')

    // spaces alone are no tag
    await field(page, words.tag).fill('   ')
    await expect(addButton(page)).toBeDisabled()
  })

  test('is added, and the list read anew', async ({ page, graphql }) => {
    graphql.answer({ addCreationGroup: group(4) })
    await open(page)

    await field(page, words.tag).fill(' ff ')
    await addButton(page).click()

    await expect(page.getByRole('alert')).toContainText(words.created)
    expect(asked(graphql, 'addCreationGroup')).toEqual([{ tag: 'ff', name: null }])
    await expect(field(page, words.tag)).toHaveValue('')
    expect(graphql.sentFor('creationGroups')).toHaveLength(2)

    // the form starts over: the name suggests the tag again
    await field(page, words.name).fill(' Garden ')
    await addButton(page).click()
    await expect.poll(() => asked(graphql, 'addCreationGroup').length).toBe(2)
    expect(asked(graphql, 'addCreationGroup')[1]).toEqual({ tag: 'garden', name: 'Garden' })
  })

  test('keeps what was typed where it could not be added', async ({ page, graphql }) => {
    graphql.answer({ addCreationGroup: new Failure('TAG_TAKEN') })
    await open(page)

    await field(page, words.name).fill('Garden')
    await addButton(page).click()

    await expect(page.getByRole('alert')).toContainText('TAG_TAKEN')
    await expect(field(page, words.name)).toHaveValue('Garden')
    await expect(field(page, words.tag)).toHaveValue('garden')
    expect(graphql.sentFor('creationGroups')).toHaveLength(1)
  })
})

test.describe('a group renamed', () => {
  test('is saved, and the list read anew', async ({ page, graphql }) => {
    graphql.answer({ editCreationGroup: group(1, { name: 'Fire' }) })
    await open(page)

    await row(page, 1).getByRole('button', { name: words.edit }).click()
    const [name, tag] = [
      row(page, 1).getByPlaceholder(words.name),
      row(page, 1).getByPlaceholder(words.tag),
    ]
    await expect(name).toHaveValue('Group 1')
    await expect(tag).toHaveValue('tag1')
    await name.fill(' ')
    await tag.fill(' fire ')
    await row(page, 1).getByRole('button', { name: words.save }).click()

    await expect(page.getByRole('alert')).toContainText(words.updated)
    expect(asked(graphql, 'editCreationGroup')).toEqual([{ id: 1, tag: 'fire', name: null }])
    await expect(row(page, 1).getByRole('button', { name: words.edit })).toBeVisible()
    expect(graphql.sentFor('creationGroups')).toHaveLength(2)
  })

  test('is one at a time, and goes back unchanged on cancel', async ({ page, graphql }) => {
    await open(page)

    await row(page, 1).getByRole('button', { name: words.edit }).click()
    await row(page, 0).getByRole('button', { name: words.edit }).click()
    await expect(page.getByPlaceholder(words.tag)).toHaveCount(1)
    await expect(row(page, 0).getByPlaceholder(words.tag)).toHaveValue('tag2')

    await row(page, 0).getByRole('button', { name: words.cancel }).click()
    await expect(page.getByPlaceholder(words.tag)).toHaveCount(0)
    expect(graphql.sentFor('editCreationGroup')).toEqual([])
  })

  test('stays open where it could not be saved', async ({ page, graphql }) => {
    graphql.answer({ editCreationGroup: new Failure('TAG_TAKEN') })
    await open(page)

    await row(page, 1).getByRole('button', { name: words.edit }).click()
    await row(page, 1).getByRole('button', { name: words.save }).click()

    await expect(page.getByRole('alert')).toContainText('TAG_TAKEN')
    await expect(row(page, 1).getByPlaceholder(words.tag)).toHaveValue('tag1')
  })
})
