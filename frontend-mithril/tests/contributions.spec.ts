// AI-GENERATED — not an architecture reference
// "Schöpfen": the form of a contribution, the member's own contributions with their threads, and
// the community's.
import type { Locator, Page } from '@playwright/test'
import { closeFileHint, openFileHint } from './fixtures/fileHint'
import { expect, Failure, settled, test } from './fixtures/graphql'
import {
  CHOSEN_PICTURE,
  FACE,
  KEPT_FACE,
  pastePicture,
  SENT_PICTURE,
  sameElementPicture,
} from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const MONA = {
  userAlias: 'mona',
  userAvatarColorIndex: 3,
  userId: 7,
  userGradidoID: '3c4d5e6f-7081-4a92-8b3c-4d5e6f708192',
  userCommunityUuid: 'f1e2d3c4-b5a6-4978-8695-a4b3c2d1e0f9',
  userAvatarUpdatedAt: null,
}
const BIBI_AUTHOR = { ...MONA, userAlias: 'bibi', userAvatarColorIndex: null, userId: 1 }
// named: the old wallet's cache keeps a message by its type and id, and hands one without a type
// out empty
const message = (id: number, words: string, more = {}) => ({
  __typename: 'ContributionMessage',
  id,
  message: words,
  createdAt: '2026-11-21T09:30:00.000Z',
  updatedAt: null,
  type: 'DIALOG',
  image: null,
  ...MONA,
  ...more,
})
const picture = (last: number) => ({
  __typename: 'ChatMessageImage',
  imageUuid: `51000000-0000-4000-8000-00000000000${last}`,
  width: 640,
  height: 480,
})
const FILE = 'https://www.swisstransfer.com/d/7f3a9c2e-5b1d-4e8a-9c3f-2d6b8a1e4f70'
const GARDEN = { tag: 'garten', name: 'Gemeinschaftsgarten' }
const CHOIR = { tag: 'chor', name: 'Chor' }
const contribution = (id: number, more = {}) => ({
  id,
  amount: '40',
  memo: 'Beete im Gemeinschaftsgarten gejätet',
  creationGroups: [GARDEN],
  contributionDate: '2026-11-20T00:00:00.000Z',
  contributionStatus: 'PENDING',
  messagesCount: 0,
  messages: [],
  updatedBy: null,
  moderatorId: null,
  createdAt: '2026-11-21T09:30:00.000Z',
  image: null,
  fileLink: null,
  ...more,
})
const list = (contributions: ReturnType<typeof contribution>[], count = contributions.length) => ({
  listContributions: { contributionCount: count, contributionList: contributions },
})

// what the page asks besides the frame: last month with 600 GDD open, this month with 1000
const PAGE = {
  openCreations: [
    { year: 2026, month: 8, amount: '1000' },
    { year: 2026, month: 9, amount: '600' },
    { year: 2026, month: 10, amount: '1000' },
  ],
  creationGroups: [{ id: 1, ...GARDEN }],
  suggestedCreationGroup: null,
  myContributionCreationGroups: [{ id: 1, ...GARDEN }],
  communityCreationGroups: [{ id: 1, ...GARDEN }],
  ...list([]),
  listAllContributions: { contributionCount: 0, windowMonths: 3, contributionList: [] },
}

type Graphql = Parameters<Parameters<typeof test>[2]>[0]['graphql']

const page_ = (page: Page) => page.locator('.contributions-page')
// on a phone the header with the wallet's address lies over the page: the port differs
const address = (page: Page) => page.getByTestId('gradido-address-host')
const field = (page: Page, name: string) => page_(page).locator(`[name="${name}"]`)
const submit = (page: Page) => page_(page).getByTestId('button-submit')
const row = (page: Page, id: number) => page.locator(`#contributionListItem-${id}`)
const groupField = (page: Page) => page_(page).locator('#contribution-creation-group-group')

test.beforeEach(({ page }) => page.clock.install({ time: new Date('2026-11-27T10:00:00Z') }))

test.describe('the form', () => {
  test('stands for itself until it is loaded, and asks again where it could not be', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet shows nothing meanwhile')
    const held = Promise.withResolvers<unknown>()
    // by the tab: a page is entered only once every answer is here
    await enterWallet(page, graphql, 'contributions/own-contributions', {
      ...PAGE,
      suggestedCreationGroup: () => held.promise,
    })
    await page_(page).locator('a[href$="/contributions/contribute"]').click()
    await expect(page_(page).locator('.tab-content [aria-busy="true"]')).toBeVisible()
    await expect(field(page, 'memo')).toHaveCount(0)
    held.resolve(new Failure('kaputt'))
    await expect(page_(page)).toContainText(text('wait.failed'))
    graphql.answer({ suggestedCreationGroup: { id: 1, ...GARDEN } })
    // past the wait after a failure (Resource.getMinAgeMs), or the click asks nothing
    await page.clock.fastForward(1000)
    await page_(page)
      .getByRole('button', { name: text('wait.retry') })
      .click()
    await expect(groupField(page).locator('.themed-select-toggle')).toContainText(GARDEN.name)
    await expect(field(page, 'memo')).toBeVisible()
  })

  test('shows what is open in both months, and asks for a contribution', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'contributions/contribute', PAGE)
    await expect(submit(page)).toBeDisabled()
    // no hours, nothing they are worth; the two stand side by side, on a phone as well
    await expect(field(page, 'amount')).toHaveValue('0')
    const [hours, amount] = await Promise.all([
      field(page, 'hours').boundingBox(),
      field(page, 'amount').boundingBox(),
    ])
    expect(amount?.y).toBe(hours?.y)
    expect(amount?.width).toBe(hours?.width)
    await sameElementPicture(page_(page), info, 'contribution-form', [address(page)])
  })

  test('has the group beside the date, and below it on a phone', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'contributions/contribute', PAGE)
    const [date, group] = await Promise.all([
      field(page, 'contributionDate').boundingBox(),
      groupField(page).locator('.themed-select-toggle').boundingBox(),
    ])
    expect(group?.width).toBe(date?.width)
    expect(group?.height).toBe(date?.height)
    if (info.project.name.endsWith('phone')) {
      expect(group?.x).toBe(date?.x)
      expect(group?.y).toBeGreaterThan((date?.y ?? 0) + (date?.height ?? 0))
    } else {
      expect(group?.y).toBe(date?.y)
      expect(group?.x).toBeGreaterThan((date?.x ?? 0) + (date?.width ?? 0))
    }
  })

  test('shows the whole name of a group, however long', async ({ page, graphql }) => {
    const name = 'Freiwillige Feuerwehr und Nachbarschaftshilfe Künzelsau'
    await enterWallet(page, graphql, 'contributions/contribute', {
      ...PAGE,
      creationGroups: [{ id: 1, tag: 'feuerwehr', name }],
    })
    const toggle = groupField(page).locator('.themed-select-toggle')
    const entry = groupField(page).locator('.dropdown-item', { hasText: name })
    // whether the words stay inside their box, on every side
    const holdsItsWords = (element: Locator) =>
      element.evaluate((box) => {
        const words = document.createRange()
        words.selectNodeContents(box)
        const [inner, outer] = [words.getBoundingClientRect(), box.getBoundingClientRect()]
        return (
          inner.left >= outer.left &&
          inner.right <= outer.right &&
          inner.top >= outer.top &&
          inner.bottom <= outer.bottom
        )
      })
    await toggle.click()
    await expect(entry).toBeVisible()
    expect(await holdsItsWords(entry)).toBe(true)
    await entry.click()
    await expect(toggle).toHaveText(name)
    expect(await holdsItsWords(toggle)).toBe(true)
  })

  test('lets no group be chosen, and nothing be sent, before the suggestion is here', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('new'), 'the new form is drawn with its groups')
    const held = Promise.withResolvers<unknown>()
    // by the tab: a page is entered only once every answer is here
    await enterWallet(page, graphql, 'contributions/own-contributions', {
      ...PAGE,
      suggestedCreationGroup: () => held.promise,
      createContribution: { id: 12 },
    })
    await page_(page).locator('a[href$="/contributions/contribute"]').click()
    const toggle = groupField(page).locator('.themed-select-toggle')
    await field(page, 'contributionDate').fill('2026-11-20')
    await field(page, 'memo').fill('Beete im Gemeinschaftsgarten gejätet')
    await field(page, 'hours').fill('2')
    await expect(field(page, 'amount')).toHaveValue('40.00')
    await expect(toggle).toBeDisabled()
    await expect(submit(page)).toBeDisabled()
    held.resolve({ id: 1, ...GARDEN })
    await expect(toggle).toContainText(GARDEN.name)
    const none = text('contribution.creationGroup.none')
    await toggle.click()
    await groupField(page).locator('.dropdown-item', { hasText: none }).click()
    await expect(toggle).toContainText(none)
    await submit(page).click()
    await expect(page_(page).getByTestId('success-message')).toBeVisible()
    const [sent] = graphql.sentFor('createContribution')
    expect(sent.variables).toHaveProperty('creationGroupIds', [])
  })

  test('lets the groups scroll in a low window, none of them out of sight', async ({
    page,
    graphql,
  }) => {
    const many = Array.from({ length: 14 }, (_, at) => ({
      id: at + 1,
      tag: `gruppe${at + 1}`,
      name: `Gruppe ${at + 1}`,
    }))
    await enterWallet(page, graphql, 'contributions/contribute', { ...PAGE, creationGroups: many })
    const toggle = groupField(page).locator('.themed-select-toggle')
    const menu = groupField(page).locator('.dropdown-menu.show')
    // how far the menu stands out of the window or of the form, which cuts it off
    const outOfSight = () =>
      menu.evaluate((element) => {
        const { top, bottom } = element.getBoundingClientRect()
        const form = element.closest('form')?.getBoundingClientRect()
        return Math.round(
          Math.max(
            -top,
            bottom - window.innerHeight,
            (form?.top ?? 0) - top,
            bottom - (form?.bottom ?? 0),
            0,
          ),
        )
      })
    const scrolls = () => menu.evaluate((element) => element.scrollHeight > element.clientHeight)
    await toggle.click()
    await expect(menu).toBeVisible()
    // low while the menu is open: the developer tools below the page
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 400 })
    for (const block of ['end', 'start'] as const) {
      await toggle.evaluate(
        (element, to) => element.scrollIntoView({ block: to, behavior: 'instant' }),
        block,
      )
      await expect.poll(outOfSight).toBeLessThanOrEqual(1)
      expect(await scrolls()).toBe(true)
    }
    await menu.locator('.dropdown-item', { hasText: 'Gruppe 14' }).click()
    await expect(toggle).toHaveText('Gruppe 14')
  })

  test('reckons the amount from the hours, and files the contribution in its group', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'contributions/contribute', {
      ...PAGE,
      suggestedCreationGroup: { id: 1, ...GARDEN },
      createContribution: { id: 12 },
    })
    await field(page, 'contributionDate').fill('2026-11-20')
    await field(page, 'memo').fill('Beete im Gemeinschaftsgarten gejätet')
    await field(page, 'hours').fill('2,5')
    await expect(field(page, 'amount')).toHaveValue('50.00')
    await submit(page).click()
    await expect(page_(page).getByTestId('success-message')).toContainText(
      text('contribution.submitted'),
    )
    expect(graphql.sentFor('createContribution').map((sent) => sent.variables)).toEqual([
      {
        amount: '50.00',
        memo: 'Beete im Gemeinschaftsgarten gejätet',
        contributionDate: '2026-11-20',
        creationGroupIds: [1],
        fileLink: null,
      },
    ])
    await sameElementPicture(page_(page), info, 'contribution-submitted', [address(page)])
    // the open hours as they are now: asked again
    expect(graphql.sentFor('openCreations').length).toBeGreaterThan(1)
    await page_(page).getByTestId('success-message-button').click()
    await expect(field(page, 'memo')).toHaveValue('')
  })

  test('opens the menu of the chat behind the paperclip beside the words', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'contributions/contribute', PAGE)
    const clip = page_(page).getByTestId('chat-compose-attach')
    const menu = page_(page).getByTestId('chat-compose-menu')
    await expect(menu).toBeHidden()
    await clip.click()
    await expect(menu).toBeVisible()
    await expect(menu).toContainText(text('chatThread.attachImageHint'))
    await expect(menu).toContainText(text('chatThread.attachFileHint'))
    // a phone has its camera besides
    await expect(menu.getByText(text('chatThread.attachCamera'))).toHaveCount(
      info.project.name.endsWith('-phone') ? 1 : 0,
    )
    await expect(menu.locator('input').first()).toBeFocused()
    await sameElementPicture(page_(page), info, 'contribution-attach-menu', [address(page)])
    // the entry opens the device's own picker, and the menu has done its work
    const chooser = page.waitForEvent('filechooser')
    await menu.getByText(text('chatThread.attachImage'), { exact: true }).click()
    await (await chooser).setFiles(CHOSEN_PICTURE)
    await expect(page_(page).getByTestId('chat-compose-attached').locator('canvas')).toBeVisible()
    await expect(menu).toBeHidden()

    // pasted from the menu, which has done its work then as well
    await clip.click()
    await expect(menu.locator('input').first()).toBeFocused()
    await pastePicture(menu.locator('input').first())
    await expect(menu).toBeHidden()
    await expect(clip).toBeFocused()

    await clip.click()
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await expect(clip).toBeFocused()
    await clip.click()
    // the words lie under the menu on a phone
    await field(page, 'hours').click()
    await expect(menu).toBeHidden()
    await expect(field(page, 'hours')).toBeFocused()
  })

  // The old wallet's dialog noted what had the focus only frames after it showed: on a slow device
  // the dialog itself, and closed, it gave the focus to nothing.
  test('gives the focus back to the paperclip after the hint, on a slow device', async ({
    page,
    graphql,
  }) => {
    await enterWallet(page, graphql, 'contributions/contribute', PAGE)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })
    await openFileHint(page_(page))
    await closeFileHint(page, page_(page))
  })

  test('takes a link to a file beside the words, and files it with them', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'contributions/contribute', {
      ...PAGE,
      createContribution: { id: 12 },
    })
    await field(page, 'contributionDate').fill('2026-11-20')
    await field(page, 'memo').fill('Beete im Gemeinschaftsgarten gejätet')
    await field(page, 'hours').fill('2')
    await expect(field(page, 'fileLink')).toHaveCount(0)
    await openFileHint(page_(page))
    const hint = page.getByTestId('chat-compose-file-hint')
    await expect(hint).toContainText(text('fileTransfer.stepField'))
    await expect(hint.getByTestId('chat-compose-file-open')).toHaveAttribute(
      'href',
      'https://www.swisstransfer.com/',
    )
    await sameElementPicture(hint.locator('.modal-body'), info, 'file-hint')
    await closeFileHint(page, page_(page))
    await expect(hint).toBeHidden()
    await field(page, 'fileLink').fill('meine Datei')
    await field(page, 'fileLink').blur()
    await expect(page_(page)).toContainText(text('form.validation.fileLink'))
    await expect(submit(page)).toBeDisabled()
    await sameElementPicture(page_(page), info, 'contribution-form-file', [address(page)])
    await field(page, 'fileLink').fill(` ${FILE} `)
    await submit(page).click()
    await expect(page_(page).getByTestId('success-message')).toBeVisible()
    // in one with the contribution, not in its words: those the whole community reads
    expect(graphql.sentFor('createContribution').map((sent) => sent.variables)).toEqual([
      expect.objectContaining({ memo: 'Beete im Gemeinschaftsgarten gejätet', fileLink: FILE }),
    ])
    expect(graphql.sentFor('createContributionMessage')).toHaveLength(0)
    // a new form begins without it
    await page_(page).getByTestId('success-message-button').click()
    await expect(field(page, 'memo')).toHaveValue('')
    await expect(field(page, 'fileLink')).toHaveCount(0)
  })

  test('takes a picture beside the words, chosen or pasted, and files it with them', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'contributions/contribute', {
      ...PAGE,
      createContribution: { id: 12 },
    })
    const attached = page_(page).getByTestId('chat-compose-attached')
    const hint = page_(page).getByTestId('contribution-attachment-hint')
    await field(page, 'contributionDate').fill('2026-11-20')
    await field(page, 'memo').fill('Beete im Gemeinschaftsgarten gejätet')
    await field(page, 'hours').fill('2')
    await expect(hint).toHaveCount(0)
    await page_(page).getByTestId('chat-compose-picker').setInputFiles(CHOSEN_PICTURE)
    await expect(attached.locator('canvas')).toBeVisible()
    await expect(hint).toHaveText(text('fileTransfer.fieldHint'))
    await sameElementPicture(hint, info, 'contribution-attachment-hint')
    await attached.getByTestId('chat-compose-attached-remove').click()
    await expect(attached).toHaveCount(0)
    await expect(hint).toHaveCount(0)

    await pastePicture(field(page, 'memo'))
    await expect(attached.locator('canvas')).toBeVisible()
    await submit(page).click()
    await expect(page_(page).getByTestId('success-message')).toBeVisible()
    expect(graphql.sentFor('createContribution').map((sent) => sent.variables)).toEqual([
      expect.objectContaining({ fileLink: null, image: SENT_PICTURE }),
    ])
    expect(graphql.sentFor('createContributionMessage')).toHaveLength(0)
    // a new form begins without it
    await page_(page).getByTestId('success-message-button').click()
    await expect(field(page, 'memo')).toHaveValue('')
    await expect(attached).toHaveCount(0)
  })

  test('says so where its picture is refused, and keeps the picture and the link', async ({
    page,
    graphql,
  }) => {
    await enterWallet(page, graphql, 'contributions/contribute', {
      ...PAGE,
      createContribution: new Failure('CHAT_IMAGE_NOT_ACCEPTED: SIZE'),
    })
    await field(page, 'contributionDate').fill('2026-11-20')
    await field(page, 'memo').fill('Beete im Gemeinschaftsgarten gejätet')
    await field(page, 'hours').fill('2')
    await page_(page).getByTestId('chat-compose-picker').setInputFiles(CHOSEN_PICTURE)
    await openFileHint(page_(page))
    await closeFileHint(page, page_(page))
    await field(page, 'fileLink').fill(FILE)
    await submit(page).click()
    await expect(page.getByText(text('chatThread.imageNotAccepted'))).toBeVisible()
    await expect(page_(page).getByTestId('chat-compose-attached')).toBeVisible()
    await expect(field(page, 'fileLink')).toHaveValue(FILE)
  })

  test('sends the amount of the hours that stand, also where a new date lets them pass', async ({
    page,
    graphql,
  }) => {
    await enterWallet(page, graphql, 'contributions/contribute', {
      ...PAGE,
      createContribution: { id: 12 },
    })
    // October has 30 hours open: 50 do not pass there
    await field(page, 'contributionDate').fill('2026-10-15')
    await field(page, 'memo').fill('Beete im Gemeinschaftsgarten gejätet')
    await field(page, 'hours').fill('50')
    await expect(submit(page)).toBeDisabled()
    // November has 50: the same hours pass, untouched
    await field(page, 'contributionDate').fill('2026-11-20')
    await expect(field(page, 'amount')).toHaveValue('1000.00')
    await submit(page).click()
    await expect(page_(page).getByTestId('success-message')).toBeVisible()
    expect(graphql.sentFor('createContribution').map((sent) => sent.variables.amount)).toEqual([
      '1000.00',
    ])
  })

  test('takes no date before last month, no hours past what is open, no memo of four letters', async ({
    page,
    graphql,
  }) => {
    await enterWallet(page, graphql, 'contributions/contribute', PAGE)
    await field(page, 'contributionDate').fill('2026-09-30')
    await field(page, 'memo').fill('Beete')
    await field(page, 'hours').fill('2')
    await expect(submit(page)).toBeDisabled()
    await field(page, 'contributionDate').fill('2026-10-15')
    await expect(submit(page)).toBeEnabled()
    // where no hours can be read they are worth nothing
    await field(page, 'hours').fill('zwei')
    await expect(field(page, 'amount')).toHaveValue('0')
    await expect(submit(page)).toBeDisabled()
    // 600 GDD open last month: 30 hours. Past them the amount still says what the hours are worth.
    await field(page, 'hours').fill('30.5')
    await expect(submit(page)).toBeDisabled()
    await expect(field(page, 'amount')).toHaveValue('610.00')
    await field(page, 'hours').fill('30')
    await field(page, 'memo').fill('Beet')
    await expect(submit(page)).toBeDisabled()
  })

  test('says so where both months are used up', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'contributions/contribute', {
      ...PAGE,
      openCreations: PAGE.openCreations.map((month) => ({ ...month, amount: '0' })),
    })
    await expect(page_(page).getByTestId('contribution-message')).toHaveText(
      text('contribution.noOpenCreation.allMonth'),
    )
  })

  test('keeps the words where the contribution is refused', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'contributions/contribute', {
      ...PAGE,
      createContribution: new Failure('Der Server sagt nein'),
    })
    await field(page, 'contributionDate').fill('2026-11-20')
    await field(page, 'memo').fill('Beete im Gemeinschaftsgarten gejätet')
    await field(page, 'hours').fill('2')
    await submit(page).click()
    await expect(page.getByText('Der Server sagt nein')).toBeVisible()
    await expect(submit(page)).toBeEnabled()
  })
})

// A day is sent and kept as text or as its midnight in UTC: west of UTC, read in local time, the
// 1st of a month would fall into the month before.
test('keeps a new contribution as typed while the member looks at another tab', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet loses what was typed')
  await enterWallet(page, graphql, 'contributions/contribute', PAGE)
  await field(page, 'contributionDate').fill('2026-11-20')
  await field(page, 'memo').fill('Beete im Gemeinschaftsgarten gejätet')
  await field(page, 'hours').fill('2,5')
  const attached = page_(page).getByTestId('chat-compose-attached')
  await page_(page).getByTestId('chat-compose-picker').setInputFiles(CHOSEN_PICTURE)
  await expect(attached.locator('canvas')).toBeVisible()
  await openFileHint(page_(page))
  await closeFileHint(page, page_(page))
  await field(page, 'fileLink').fill(FILE)
  await page_(page).locator('a[href$="/contributions/all-contributions"]').click()
  await expect(page_(page).getByTestId('community-window')).toBeVisible()
  await page_(page).locator('a[href$="/contributions/contribute"]').click()
  await expect(field(page, 'contributionDate')).toHaveValue('2026-11-20')
  await expect(field(page, 'memo')).toHaveValue('Beete im Gemeinschaftsgarten gejätet')
  await expect(field(page, 'hours')).toHaveValue('2,5')
  await expect(field(page, 'amount')).toHaveValue('50.00')
  await expect(attached.locator('canvas')).toBeVisible()
  await expect(field(page, 'fileLink')).toHaveValue(FILE)
  await expect(submit(page)).toBeEnabled()
})

test.describe('west of UTC', () => {
  test.use({ timezoneId: 'America/New_York' })

  test('names the bounds of the date by their own days', async ({ page, graphql }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet names the day before')
    await enterWallet(page, graphql, 'contributions/contribute', PAGE)
    await field(page, 'contributionDate').fill('2026-09-30')
    await field(page, 'memo').click()
    await expect(page_(page).locator('#contributionDate-feedback')).toHaveText(
      text('form.validation.contributionDate.min', { min: '1.10.2026' }),
    )
    await field(page, 'contributionDate').fill('2026-11-28')
    await field(page, 'memo').click()
    await expect(page_(page).locator('#contributionDate-feedback')).toHaveText(
      text('form.validation.contributionDate.max', { max: '27.11.2026' }),
    )
  })

  test('is empty after "Abbrechen", and sends nothing of what was typed before', async ({
    page,
    graphql,
  }) => {
    await enterWallet(page, graphql, 'contributions/contribute', {
      ...PAGE,
      createContribution: { id: 12 },
    })
    await field(page, 'contributionDate').fill('2026-11-20')
    await field(page, 'memo').fill('Beete im Gemeinschaftsgarten gejätet')
    await field(page, 'hours').fill('5')
    await expect(submit(page)).toBeEnabled()
    // the pointer over the button shows what is missing
    await submit(page).hover()
    await page_(page).getByTestId('button-cancel').click()
    for (const [name, empty] of [
      ['contributionDate', ''],
      ['memo', ''],
      ['hours', ''],
      ['amount', '0'],
    ]) {
      await expect(field(page, name)).toHaveValue(empty)
    }
    await expect(submit(page)).toBeDisabled()
    // begun anew: nothing is red before it was left
    await expect(page_(page).locator('.is-invalid')).toHaveCount(0)

    await field(page, 'contributionDate').fill('2026-11-21')
    await field(page, 'memo').fill('Beete gegossen')
    await expect(submit(page)).toBeDisabled()
    await field(page, 'hours').fill('1')
    await submit(page).click()
    await expect(page_(page).getByTestId('success-message')).toBeVisible()
    expect(graphql.sentFor('createContribution').map((sent) => sent.variables)).toEqual([
      expect.objectContaining({
        contributionDate: '2026-11-21',
        memo: 'Beete gegossen',
        amount: '20.00',
      }),
    ])
  })

  test('counts the 1st of a month to its month, for a new contribution and for a change', async ({
    page,
    graphql,
  }, info) => {
    test.skip(
      info.project.name.startsWith('old'),
      'the old wallet takes a change of the 1st for the month before',
    )
    await enterWallet(page, graphql, 'contributions/own-contributions', {
      ...PAGE,
      ...list([contribution(3, { contributionDate: '2026-11-01T00:00:00.000Z' })]),
    })
    // a change: the 40 GDD of the contribution count again in November, 1040 GDD, 52 hours
    await row(page, 3).locator('.test-edit-contribution').click()
    await expect(field(page, 'contributionDate')).toHaveValue('2026-11-01')
    await field(page, 'hours').fill('52.5')
    await expect(submit(page)).toBeDisabled()
    await field(page, 'hours').fill('52')
    await expect(submit(page)).toBeEnabled()
    await page_(page).getByTestId('button-cancel').click()
    // a new one: November has 1000 GDD open, 50 hours, October only 30
    await page.goto('contributions/contribute')
    await field(page, 'contributionDate').fill('2026-11-01')
    await field(page, 'memo').fill('Beete gejätet')
    await field(page, 'hours').fill('50')
    await expect(submit(page)).toBeEnabled()
  })
})

// The edge of a day, where the device's date and the date in UTC differ: "today" and "this month"
// are the device's, the bounds of the date field as well.
const EDGES = [
  {
    where: 'east of UTC, just after midnight on the 1st',
    timezoneId: 'Europe/Berlin',
    // 00:30 on 1 December in Berlin, still 30 November in UTC
    now: '2026-11-30T23:30:00Z',
    lastMonth: { year: 2026, month: 10, first: '2026-11-01', last: '2026-11-30' },
    thisMonth: { year: 2026, month: 11, today: '2026-12-01' },
  },
  {
    where: 'far east of UTC, a day ahead of it',
    timezoneId: 'Pacific/Kiritimati',
    // 02:00 on 1 December at UTC+14, noon of 30 November in UTC
    now: '2026-11-30T12:00:00Z',
    lastMonth: { year: 2026, month: 10, first: '2026-11-01', last: '2026-11-30' },
    thisMonth: { year: 2026, month: 11, today: '2026-12-01' },
  },
  {
    where: 'west of UTC, on the evening of the last day',
    timezoneId: 'America/Los_Angeles',
    // 20:00 on 30 November in Los Angeles, already 1 December in UTC
    now: '2026-12-01T04:00:00Z',
    lastMonth: { year: 2026, month: 9, first: '2026-10-01', last: '2026-10-31' },
    thisMonth: { year: 2026, month: 10, today: '2026-11-30' },
  },
]

for (const edge of EDGES) {
  test.describe(`at the edge of a day, ${edge.where}`, () => {
    test.use({ timezoneId: edge.timezoneId })

    test("takes today and this month by the device's date", async ({ page, graphql }, info) => {
      test.skip(
        info.project.name.startsWith('old'),
        'the old wallet puts no bounds on the date field, and reckons them in UTC',
      )
      await page.clock.setSystemTime(new Date(edge.now))
      // last month 600 GDD open, 30 hours; this month 1000, 50 hours
      await enterWallet(page, graphql, 'contributions/contribute', {
        ...PAGE,
        openCreations: [
          { year: edge.lastMonth.year, month: edge.lastMonth.month, amount: '600' },
          { year: edge.thisMonth.year, month: edge.thisMonth.month, amount: '1000' },
        ],
      })
      const date = field(page, 'contributionDate')
      await expect(date).toHaveAttribute('min', edge.lastMonth.first)
      await expect(date).toHaveAttribute('max', edge.thisMonth.today)
      await field(page, 'memo').fill('Beete gejätet')
      await date.fill(edge.thisMonth.today)
      await field(page, 'hours').fill('50')
      await expect(submit(page)).toBeEnabled()
      await date.fill(edge.lastMonth.last)
      await expect(submit(page)).toBeDisabled()
      await field(page, 'hours').fill('30')
      await expect(submit(page)).toBeEnabled()
    })
  })
}

test.describe('the own contributions', () => {
  const OWN = 'contributions/own-contributions'

  test('show number, date, group, words and amount, and what may still be done', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, OWN, {
      ...PAGE,
      ...list([
        contribution(3),
        contribution(2, { contributionStatus: 'CONFIRMED', creationGroups: [], amount: '20' }),
        contribution(1, { contributionStatus: 'DENIED', updatedBy: 7 }),
      ]),
    })
    await expect(row(page, 3).getByTestId('contribution-number')).toHaveText(
      text('contribution.number', { number: 3 }),
    )
    await expect(row(page, 2)).toContainText(text('contribution.creationGroup.none'))
    await expect(row(page, 3).locator('.test-edit-contribution')).toBeVisible()
    await expect(row(page, 2).locator('.test-edit-contribution')).toHaveCount(0)
    await expect(row(page, 1)).toContainText(text('moderatorChangedMemo'))
    await sameElementPicture(page_(page), info, 'contributions-own', [address(page)])
  })

  test('say so where they could not be read, and are asked again', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet shows no list')
    await enterWallet(page, graphql, OWN, { ...PAGE, listContributions: new Failure('kaputt') })
    await expect(page_(page)).toContainText(text('wait.failed'))
    graphql.answer(list([contribution(3)]))
    // past the wait after a failure (Resource.getMinAgeMs), or the click asks nothing
    await page.clock.fastForward(1000)
    await page_(page)
      .getByRole('button', { name: text('wait.retry') })
      .click()
    await expect(row(page, 3)).toBeVisible()
  })

  test('say so where there are none', async ({ page, graphql }) => {
    await enterWallet(page, graphql, OWN, PAGE)
    await expect(page_(page).locator('.page-text')).toHaveText(
      text('contribution.noContributions.myContributions'),
    )
  })

  test('open one in the form, and lead back to it once it is changed', async ({
    page,
    graphql,
  }) => {
    await enterWallet(page, graphql, OWN, {
      ...PAGE,
      ...list([contribution(3)]),
      updateContribution: { id: 3 },
    })
    await row(page, 3).locator('.test-edit-contribution').click()
    await expect(page).toHaveURL(/\/contributions\/contribute$/)
    await expect(field(page, 'memo')).toHaveValue('Beete im Gemeinschaftsgarten gejätet')
    await expect(field(page, 'hours')).toHaveValue('2.00')
    await expect(field(page, 'contributionDate')).toHaveValue('2026-11-20')
    await expect(groupField(page).locator('.themed-select-toggle')).toContainText(GARDEN.name)
    await field(page, 'memo').fill('Beete im Gemeinschaftsgarten gejätet und gegossen')
    await expect(submit(page)).toHaveText(text('form.change'))
    await submit(page).click()
    await expect(page.getByText(text('contribution.updated'))).toBeVisible()
    await expect(page).toHaveURL(/\/contributions\/own-contributions\/1#contributionListItem-3$/)
    expect(graphql.sentFor('updateContribution').map((sent) => sent.variables)).toEqual([
      {
        contributionId: 3,
        // the hours untouched: the amount as it came
        amount: '40',
        memo: 'Beete im Gemeinschaftsgarten gejätet und gegossen',
        contributionDate: '2026-11-20',
        // its group and its picture untouched: not sent, they stay
        fileLink: null,
      },
    ])
  })

  // one with a picture and a link to a file, opened in the form
  const ATTACHED = contribution(3, { image: picture(1), fileLink: FILE })
  async function openAttached(page: Page, graphql: Graphql, more = {}) {
    await enterWallet(page, graphql, OWN, {
      ...PAGE,
      ...list([ATTACHED]),
      contributionImage: FACE,
      updateContribution: { id: 3 },
      ...more,
    })
    await row(page, 3).locator('.test-edit-contribution').click()
    await expect(submit(page)).toHaveText(text('form.change'))
    await expect(field(page, 'fileLink')).toHaveValue(FILE)
  }
  // sends the change, and hands out what was sent
  async function change(page: Page, graphql: Graphql) {
    await submit(page).click()
    await expect(page.getByText(text('contribution.updated'))).toBeVisible()
    const [sent, ...more] = graphql.sentFor('updateContribution')
    expect(more).toHaveLength(0)
    return sent.variables
  }

  test('show in the form what is attached to one, and leave it as it is', async ({
    page,
    graphql,
  }) => {
    await openAttached(page, graphql)
    await expect(page_(page).getByTestId('chat-compose-attached').locator('canvas')).toBeVisible()
    await expect(page_(page).getByTestId('contribution-attachment-hint')).toBeVisible()
    await field(page, 'memo').fill('Beete im Gemeinschaftsgarten gejätet und gegossen')
    const sent = await change(page, graphql)
    expect(sent).toHaveProperty('fileLink', FILE)
    expect(sent).not.toHaveProperty('image')
  })

  test('take the picture and the link of one away', async ({ page, graphql }) => {
    await openAttached(page, graphql)
    const attached = page_(page).getByTestId('chat-compose-attached')
    await attached.getByTestId('chat-compose-attached-remove').click()
    await expect(attached).toHaveCount(0)
    await field(page, 'fileLink').fill('')
    // emptied, the field still stands: another link can go in
    await settled(page)
    await expect(field(page, 'fileLink')).toBeVisible()
    expect(await change(page, graphql)).toMatchObject({ fileLink: null, image: null })
  })

  test('put another picture and another link in the place of those of one', async ({
    page,
    graphql,
  }) => {
    await openAttached(page, graphql)
    const attached = page_(page).getByTestId('chat-compose-attached')
    await expect(attached.locator('canvas')).toBeVisible()
    await page_(page).getByTestId('chat-compose-picker').setInputFiles(CHOSEN_PICTURE)
    await field(page, 'fileLink').fill(`${FILE}1`)
    expect(await change(page, graphql)).toMatchObject({
      fileLink: `${FILE}1`,
      image: SENT_PICTURE,
    })
  })

  test('open the menu behind the paperclip also while the picture of one is loading', async ({
    page,
    graphql,
  }) => {
    const held = Promise.withResolvers<unknown>()
    // the row has it, the form asks anew
    let asked = 0
    await openAttached(page, graphql, {
      contributionImage: () => (asked++ ? held.promise : FACE),
    })
    await expect(page_(page).getByTestId('chat-compose-attached')).toContainText(
      text('chatThread.imagePreparing'),
    )
    await openFileHint(page_(page))
    await expect(page.getByTestId('chat-compose-file-hint')).toBeVisible()
    held.resolve(FACE)
  })

  test('say so where the picture of one cannot be loaded, and leave it as it is', async ({
    page,
    graphql,
  }) => {
    await openAttached(page, graphql, { contributionImage: new Failure('kaputt') })
    await expect(page_(page).getByTestId('attach-picture-problem')).toHaveText(
      text('chatThread.imageMissing'),
    )
    await field(page, 'memo').fill('Beete im Gemeinschaftsgarten gejätet und gegossen')
    const sent = await change(page, graphql)
    expect(sent).toHaveProperty('fileLink', FILE)
    expect(sent).not.toHaveProperty('image')
  })

  // the old wallet has the groups in its cache then, before the form of the change is drawn
  test('open one with its group, also after the form of a new one', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'contributions/contribute', {
      ...PAGE,
      ...list([contribution(3)]),
      updateContribution: { id: 3 },
    })
    await expect(groupField(page).locator('.themed-select-toggle')).toContainText(
      text('contribution.creationGroup.none'),
    )
    await page_(page).locator('a[href$="/contributions/own-contributions"]').click()
    await row(page, 3).locator('.test-edit-contribution').click()
    await expect(submit(page)).toHaveText(text('form.change'))
    await expect(groupField(page).locator('.themed-select-toggle')).toContainText(GARDEN.name)
    await field(page, 'memo').fill('Beete im Gemeinschaftsgarten gejätet und gegossen')
    await submit(page).click()
    await expect(page.getByText(text('contribution.updated'))).toBeVisible()
    const [sent] = graphql.sentFor('updateContribution')
    expect(sent.variables).not.toHaveProperty('creationGroupIds')
  })

  test('take the group of one away, also one made since the first form', async ({
    page,
    graphql,
  }) => {
    await enterWallet(page, graphql, 'contributions/contribute', {
      ...PAGE,
      creationGroups: [{ id: 2, ...CHOIR }],
      ...list([contribution(3)]),
      updateContribution: { id: 3 },
    })
    const toggle = groupField(page).locator('.themed-select-toggle')
    await toggle.click()
    await expect(groupField(page).locator('.dropdown-item')).toHaveCount(2)
    graphql.answer({
      creationGroups: [
        { id: 1, ...GARDEN },
        { id: 2, ...CHOIR },
      ],
    })
    await page_(page).locator('a[href$="/contributions/own-contributions"]').click()
    await row(page, 3).locator('.test-edit-contribution').click()
    await expect(submit(page)).toHaveText(text('form.change'))
    await expect(toggle).toContainText(GARDEN.name)
    const none = text('contribution.creationGroup.none')
    await toggle.click()
    await groupField(page).locator('.dropdown-item', { hasText: none }).click()
    await expect(toggle).toContainText(none)
    await submit(page).click()
    await expect(page.getByText(text('contribution.updated'))).toBeVisible()
    const [sent] = graphql.sentFor('updateContribution')
    expect(sent.variables).toHaveProperty('creationGroupIds', [])
  })

  test('let no group be chosen before the one it is in is known', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('new'), 'the new form is drawn with its groups')
    await enterWallet(page, graphql, 'contributions/contribute', {
      ...PAGE,
      creationGroups: [{ id: 2, ...CHOIR }],
      ...list([contribution(3)]),
    })
    const toggle = groupField(page).locator('.themed-select-toggle')
    await toggle.click()
    await expect(groupField(page).locator('.dropdown-item')).toHaveCount(2)
    const held = Promise.withResolvers<unknown>()
    graphql.answer({ creationGroups: () => held.promise })
    await page_(page).locator('a[href$="/contributions/own-contributions"]').click()
    await row(page, 3).locator('.test-edit-contribution').click()
    await expect(submit(page)).toHaveText(text('form.change'))
    await expect(toggle).toBeDisabled()
    held.resolve([
      { id: 1, ...GARDEN },
      { id: 2, ...CHOIR },
    ])
    await expect(toggle).toContainText(GARDEN.name)
    await expect(toggle).toBeEnabled()
  })

  for (const [what, choice, creationGroupIds] of [
    ['move one to another group', CHOIR.name, [2]],
    ['take the group of one away', text('contribution.creationGroup.none'), []],
  ] as const) {
    test(what, async ({ page, graphql }) => {
      await enterWallet(page, graphql, OWN, {
        ...PAGE,
        creationGroups: [
          { id: 1, ...GARDEN },
          { id: 2, ...CHOIR },
        ],
        ...list([contribution(3)]),
        updateContribution: { id: 3 },
      })
      await row(page, 3).locator('.test-edit-contribution').click()
      await expect(groupField(page).locator('.themed-select-toggle')).toContainText(GARDEN.name)
      await groupField(page).locator('.themed-select-toggle').click()
      await groupField(page).locator('.dropdown-item', { hasText: choice }).click()
      await expect(groupField(page).locator('.themed-select-toggle')).toContainText(choice)
      await submit(page).click()
      await expect(page.getByText(text('contribution.updated'))).toBeVisible()
      expect(graphql.sentFor('updateContribution').map((sent) => sent.variables)).toEqual([
        {
          contributionId: 3,
          amount: '40',
          memo: 'Beete im Gemeinschaftsgarten gejätet',
          contributionDate: '2026-11-20',
          creationGroupIds,
          fileLink: null,
        },
      ])
    })
  }

  test('keep the change open, as typed, while the member looks at another tab', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet loses what was typed')
    await enterWallet(page, graphql, OWN, { ...PAGE, ...list([contribution(3)]) })
    await row(page, 3).locator('.test-edit-contribution').click()
    await field(page, 'memo').fill('Beete im Gemeinschaftsgarten gejätet und gegossen')
    await field(page, 'hours').fill('3')
    await page_(page).locator('a[href$="/contributions/own-contributions"]').click()
    await expect(row(page, 3)).toBeVisible()
    await page_(page).locator('a[href$="/contributions/contribute"]').click()
    // the change, not a new contribution: on purpose, to look something up on the way
    await expect(submit(page)).toHaveText(text('form.change'))
    await expect(field(page, 'memo')).toHaveValue(
      'Beete im Gemeinschaftsgarten gejätet und gegossen',
    )
    await expect(field(page, 'hours')).toHaveValue('3')
    await expect(field(page, 'amount')).toHaveValue('60.00')
  })

  test('delete one once the member says so', async ({ page, graphql }) => {
    await enterWallet(page, graphql, OWN, {
      ...PAGE,
      ...list([contribution(3)]),
      deleteContribution: true,
    })
    page.once('dialog', (dialog) => dialog.dismiss())
    await row(page, 3).locator('.test-delete-contribution').click()
    await settled(page)
    expect(graphql.sentFor('deleteContribution')).toHaveLength(0)
    // however soon after the last answer: the list read before the delete is not the current one
    await page.clock.setFixedTime(new Date('2026-11-27T10:00:00Z'))
    const asked = graphql.sentFor('listContributions').length
    page.once('dialog', (dialog) => dialog.accept())
    await row(page, 3).locator('.test-delete-contribution').click()
    await expect(row(page, 3)).toContainText(text('contribution.deleted'))
    await expect.poll(() => graphql.sentFor('listContributions').length).toBeGreaterThan(asked)
    expect(graphql.sentFor('deleteContribution').map((sent) => sent.variables)).toEqual([{ id: 3 }])
  })

  test('open the thread, where the moderation asked back, and take the answer', async ({
    page,
    graphql,
  }, info) => {
    const asked = contribution(3, {
      contributionStatus: 'IN_PROGRESS',
      messagesCount: 2,
      messages: [
        message(1, 'Welche **Beete** waren es?\nSchau mal auf https://gradido.net/'),
        message(2, 'Die am Zaun.', BIBI_AUTHOR),
      ],
    })
    await enterWallet(
      page,
      graphql,
      OWN,
      {
        ...PAGE,
        ...list([asked]),
        createContributionMessage: message(3, 'Und die am Weg.', BIBI_AUTHOR),
      },
      bibi({ alias: 'bibi' }),
    )
    await expect(row(page, 3)).toContainText(text('contribution.alert.answerQuestion'))
    await row(page, 3).getByText(text('answerNow')).click()
    const thread = row(page, 3).locator('.contribution-messages-list')
    await expect(thread.getByTestId('moderator')).toHaveText(text('community.moderator'))
    await expect(thread.locator('strong')).toHaveText('Beete')
    await expect(thread.locator('a[href="https://gradido.net/"]')).toBeVisible()
    await sameElementPicture(row(page, 3), info, 'contribution-thread', [address(page)])
    await thread.locator('textarea').fill('Und die am Weg.')
    await thread.getByRole('button', { name: text('form.reply') }).click()
    await expect(thread).toContainText('Und die am Weg.')
    expect(graphql.sentFor('createContributionMessage').map((sent) => sent.variables)).toEqual([
      { contributionId: 3, message: 'Und die am Weg.', image: null },
    ])
    // the question is answered: no reply field before the moderation writes again
    await expect(row(page, 3)).not.toContainText(text('contribution.alert.answerQuestion'))
  })

  test('name the arrow of a thread, and say whether it is open', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet names the arrow nowhere')
    const asked = contribution(3, { messagesCount: 1, messages: [message(1, 'Welche Beete?')] })
    await enterWallet(page, graphql, OWN, { ...PAGE, ...list([asked]) })
    // by its place: the paperclip beside the reply says whether its menu is open as well
    const arrow = row(page, 3).locator('[aria-expanded]').first()
    await expect(arrow).toHaveRole('button')
    await expect(arrow).toHaveAccessibleName(text('Chat'))
    await expect(arrow).toHaveAttribute('aria-expanded', 'false')
    await arrow.click()
    await expect(row(page, 3).locator('.contribution-messages-list')).toBeVisible()
    await expect(arrow).toHaveAttribute('aria-expanded', 'true')
  })

  test('show what was changed, and who changed it', async ({ page, graphql }) => {
    const changed = contribution(3, {
      messagesCount: 3,
      messages: [
        message(
          1,
          'Thu Nov 19 2026 00:00:00 GMT+0000 (Coordinated Universal Time)\n---\nBeete gejätet\n---\n20',
          { type: 'HISTORY' },
        ),
        // since the group may change too, a record holds the groups it had, none too
        message(
          2,
          'Thu Nov 19 2026 00:00:00 GMT+0000 (Coordinated Universal Time)\n---\nBeete gejätet\n---\n20\n---\n#chor',
          { type: 'HISTORY' },
        ),
        message(
          3,
          'Thu Nov 19 2026 00:00:00 GMT+0000 (Coordinated Universal Time)\n---\nBeete gejätet\n---\n20\n---\n',
          { type: 'HISTORY' },
        ),
      ],
    })
    await enterWallet(page, graphql, OWN, { ...PAGE, ...list([changed]) }, bibi({ alias: 'bibi' }))
    await row(page, 3).getByText(text('Chat'), { exact: true }).click()
    const thread = row(page, 3).locator('.contribution-messages-list')
    await expect(thread.getByTestId('moderator-name')).toHaveText(
      new Array(3).fill(`${text('community.moderator')} ${text('contribution.isEdited')}`),
    )
    await expect(thread).toContainText(text('contribution.oldContribution'))
    await expect(thread).toContainText('Beete gejätet')
    const records = thread.getByTestId('message')
    await expect(records).toHaveCount(3)
    await expect(records.nth(0)).not.toContainText(text('contribution.creationGroup.none'))
    await expect(records.nth(1)).toContainText('#chor')
    await expect(records.nth(2)).toContainText(text('contribution.creationGroup.none'))
  })

  test('show what is attached to one under its words, and the picture large', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(
      page,
      graphql,
      OWN,
      { ...PAGE, ...list([ATTACHED]), contributionImage: FACE },
      bibi({ alias: 'bibi' }),
    )
    await expect(row(page, 3)).toContainText(ATTACHED.memo)
    await expect(row(page, 3).getByTestId('chat-file-card')).toHaveAttribute('href', FILE)
    const shown = row(page, 3).getByTestId('chat-bubble-image-picture')
    await shown.scrollIntoViewIfNeeded()
    await expect(shown).toHaveAttribute('src', /^(blob|data):/)
    // on a phone as well: no picture widens the page
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    // at the desk they stand under the amount, on a phone above it; they reach as far as it does
    const boxOf = async (part: Locator) => {
      const box = await part.boundingBox()
      if (!box) {
        throw new Error('not in the page')
      }
      return { ...box, right: box.x + box.width, bottom: box.y + box.height }
    }
    const [amount, image, card] = await Promise.all([
      boxOf(row(page, 3).getByText('+ 40,00 GDD')),
      boxOf(shown),
      boxOf(row(page, 3).getByTestId('chat-file-card')),
    ])
    expect(Math.abs(card.right - amount.right)).toBeLessThan(1)
    if (info.project.name.endsWith('-phone')) {
      expect(amount.y).toBeGreaterThanOrEqual(image.bottom)
    } else {
      expect(image.y).toBeGreaterThanOrEqual(amount.bottom)
    }
    await sameElementPicture(row(page, 3), info, 'contribution-attached', [address(page)])
    await row(page, 3).getByTestId('chat-bubble-image').click()
    const view = page.getByTestId('chat-image-view')
    await expect(view).toContainText(text('chatThread.you'))
    // filed on the 21st, for the 20th
    await expect(view).toContainText('21.11.2026, 10:30')
    await expect(view.getByTestId('chat-image-view-picture')).toBeVisible()
    expect(graphql.sentFor('contributionImage').map((sent) => sent.variables)).toEqual([
      { imageUuid: picture(1).imageUuid },
    ])
  })

  test('show the picture as it is after a change', async ({ page, graphql }) => {
    await openAttached(page, graphql)
    await page_(page).getByTestId('chat-compose-picker').setInputFiles(CHOSEN_PICTURE)
    graphql.answer({
      updateContribution: () => {
        graphql.answer({
          ...list([contribution(3, { image: picture(2), fileLink: FILE })]),
          contributionImage: KEPT_FACE,
        })
        return { id: 3 }
      },
    })
    await change(page, graphql)
    await expect(row(page, 3).getByTestId('chat-bubble-image')).toBeVisible()
    await expect(row(page, 3).getByTestId('chat-file-card')).toHaveAttribute('href', FILE)
    await expect
      .poll(() => graphql.sentFor('contributionImage').at(-1)?.variables)
      .toEqual({ imageUuid: picture(2).imageUuid })
  })

  // changed on another device, say: the list stands, and is read again
  test('show another picture where the list brings one in its place', async ({ page, graphql }) => {
    await enterWallet(page, graphql, OWN, {
      ...PAGE,
      ...list([ATTACHED]),
      contributionImage: FACE,
    })
    const shown = row(page, 3).getByTestId('chat-bubble-image-picture')
    await shown.scrollIntoViewIfNeeded()
    await expect(shown).toHaveAttribute('src', /^(blob|data):/)
    graphql.answer(list([contribution(3, { image: picture(2) })]))
    await page_(page).locator('.contribution-filter-search').fill('Beete')
    await expect(row(page, 3).getByTestId('chat-file-card')).toHaveCount(0)
    await expect
      .poll(() => graphql.sentFor('contributionImage').at(-1)?.variables)
      .toEqual({ imageUuid: picture(2).imageUuid })
  })

  test('show a link to files in the thread as a card, and take one with a reply', async ({
    page,
    graphql,
  }, info) => {
    const asked = contribution(3, {
      messagesCount: 2,
      messages: [message(1, `Hier ist die Liste: ${FILE}\nSchau sie Dir an.`), message(2, FILE)],
    })
    await enterWallet(page, graphql, OWN, {
      ...PAGE,
      ...list([asked]),
      createContributionMessage: message(3, `Ausgefüllt.\n${FILE}`, BIBI_AUTHOR),
    })
    await row(page, 3).getByText(text('Chat'), { exact: true }).click()
    const cards = row(page, 3).getByTestId('chat-file-card')
    await expect(cards).toHaveCount(2)
    await expect(cards.first()).toHaveAttribute('href', FILE)
    await expect(cards.first()).toContainText(
      text('chatThread.fileCard', { service: 'SwissTransfer' }),
    )
    await sameElementPicture(row(page, 3), info, 'contribution-thread-file', [address(page)])
    const link = row(page, 3).locator('[name="fileLink"]')
    const answer = row(page, 3).getByRole('button', { name: text('form.reply') })
    await expect(link).toHaveCount(0)
    await openFileHint(row(page, 3))
    await expect(page.getByTestId('chat-compose-file-hint')).toContainText(
      text('fileTransfer.stepField'),
    )
    await closeFileHint(page, row(page, 3))
    await row(page, 3).locator('textarea').fill('Ausgefüllt.')
    await link.fill('meine Datei')
    await link.blur()
    await expect(row(page, 3)).toContainText(text('form.validation.fileLink'))
    await expect(answer).toBeDisabled()
    await link.fill(` ${FILE} `)
    await sameElementPicture(row(page, 3), info, 'contribution-reply-file', [address(page)])
    await answer.click()
    await expect(cards).toHaveCount(3)
    await expect(link).toHaveCount(0)
    expect(graphql.sentFor('createContributionMessage').map((sent) => sent.variables)).toEqual([
      { contributionId: 3, message: `Ausgefüllt.\n${FILE}`, image: null },
    ])
  })

  test('lead from the label of a link to its own field, where two threads were opened', async ({
    page,
    graphql,
  }) => {
    const thread = { messagesCount: 1, messages: [message(1, 'Welche Beete?')] }
    await enterWallet(page, graphql, OWN, {
      ...PAGE,
      ...list([contribution(3, thread), contribution(2, thread)]),
    })
    for (const id of [3, 2]) {
      await row(page, id).getByText(text('Chat'), { exact: true }).click()
      await openFileHint(row(page, id))
      await closeFileHint(page, row(page, id))
    }
    await row(page, 2).getByText(text('fileTransfer.field'), { exact: true }).click()
    await expect(row(page, 2).locator('[name="fileLink"]')).toBeFocused()
  })

  test('take a reply that is a link and no words, and none too long with its link', async ({
    page,
    graphql,
  }) => {
    const asked = contribution(3, {
      contributionStatus: 'IN_PROGRESS',
      messagesCount: 1,
      messages: [message(1, 'Welche Beete waren es?')],
    })
    await enterWallet(page, graphql, OWN, {
      ...PAGE,
      ...list([asked]),
      createContributionMessage: message(2, FILE, BIBI_AUTHOR),
    })
    await row(page, 3).getByText(text('answerNow')).click()
    const answer = row(page, 3).getByRole('button', { name: text('form.reply') })
    const words = row(page, 3).locator('textarea')
    // the 2000 characters the server keeps: the words alone fit, not with the link under them
    await words.fill('a'.repeat(2000))
    await expect(answer).toBeEnabled()
    await openFileHint(row(page, 3))
    await closeFileHint(page, row(page, 3))
    await row(page, 3).locator('[name="fileLink"]').fill(FILE)
    await expect(answer).toBeDisabled()
    await words.fill('a'.repeat(2000 - FILE.length - 1))
    await expect(answer).toBeEnabled()
    await words.fill('')
    // the button sends, not Enter after the link
    await row(page, 3).locator('[name="fileLink"]').press('Enter')
    await answer.click()
    await expect(row(page, 3).getByTestId('chat-file-card')).toHaveAttribute('href', FILE)
    expect(graphql.sentFor('createContributionMessage').map((sent) => sent.variables)).toEqual([
      { contributionId: 3, message: FILE, image: null },
    ])
  })

  test('show the pictures of the thread, and one large', async ({ page, graphql }, info) => {
    const asked = contribution(3, {
      messagesCount: 2,
      messages: [
        message(1, 'Sah es **so** aus?', { image: picture(1) }),
        message(2, '', { ...BIBI_AUTHOR, image: picture(2) }),
      ],
    })
    await enterWallet(
      page,
      graphql,
      OWN,
      { ...PAGE, ...list([asked]), contributionImage: FACE },
      bibi({ alias: 'bibi' }),
    )
    await row(page, 3).getByText(text('Chat'), { exact: true }).click()
    const shown = row(page, 3).getByTestId('chat-bubble-image-picture')
    await expect(shown).toHaveCount(2)
    for (const one of await shown.all()) {
      await one.scrollIntoViewIfNeeded()
      await expect(one).toHaveAttribute('src', /^(blob|data):/)
    }
    // no words, no empty line for them
    await expect(row(page, 3).getByTestId('message')).toHaveCount(1)
    // on a phone as well: no picture widens the page
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    await sameElementPicture(row(page, 3), info, 'contribution-thread-pictures', [address(page)])

    await row(page, 3).getByTestId('chat-bubble-image').first().click()
    const view = page.getByRole('dialog', {
      name: text('chatThread.imageViewTitle', { name: 'mona' }),
    })
    await expect(view.getByTestId('chat-image-view-picture')).toBeVisible()
    await expect(view.locator('strong')).toHaveText('so')
    // open: from here on Escape is its own
    await expect(view.getByTestId('chat-image-view-close')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(view).toBeHidden()
    // each once; two in sight at a time are asked for at a time
    expect(
      graphql
        .sentFor('contributionImage')
        .map((sent) => sent.variables.imageUuid)
        .sort(),
    ).toEqual([1, 2].map((last) => picture(last).imageUuid))
  })

  test('take a reply that is a picture and no words, and say where one is refused', async ({
    page,
    graphql,
  }) => {
    const asked = contribution(3, {
      contributionStatus: 'IN_PROGRESS',
      messagesCount: 1,
      messages: [message(1, 'Welche Beete waren es?')],
    })
    await enterWallet(
      page,
      graphql,
      OWN,
      {
        ...PAGE,
        ...list([asked]),
        createContributionMessage: new Failure('CHAT_IMAGE_NOT_ACCEPTED: SIZE'),
        contributionImage: FACE,
      },
      bibi({ alias: 'bibi' }),
    )
    await row(page, 3).getByText(text('answerNow')).click()
    const answer = row(page, 3).getByRole('button', { name: text('form.reply') })
    const attached = row(page, 3).getByTestId('chat-compose-attached')
    await expect(answer).toBeDisabled()
    // no more words than the server keeps
    await expect(row(page, 3).locator('textarea')).toHaveAttribute('maxlength', '2000')
    await row(page, 3).getByTestId('chat-compose-picker').setInputFiles(CHOSEN_PICTURE)
    await answer.click()
    // apart, so that a failure says which: nothing sent, or another word than this one
    await expect.poll(() => graphql.sentFor('createContributionMessage').length).toBe(1)
    await expect(page.locator('.toast')).toContainText(text('chatThread.imageNotAccepted'))
    await expect(attached).toBeVisible()

    graphql.answer({
      createContributionMessage: message(2, '', { ...BIBI_AUTHOR, image: picture(2) }),
    })
    await answer.click()
    await expect(row(page, 3).getByTestId('chat-bubble-image')).toBeVisible()
    await expect(attached).toHaveCount(0)
    expect(graphql.sentFor('createContributionMessage').map((sent) => sent.variables)).toEqual(
      new Array(2).fill({ contributionId: 3, message: '', image: SENT_PICTURE }),
    )
  })

  test('lead to sending to the moderator who wrote', async ({ page, graphql }) => {
    const asked = contribution(3, {
      contributionStatus: 'IN_PROGRESS',
      messagesCount: 1,
      messages: [message(1, 'Welche Beete waren es?')],
    })
    await enterWallet(
      page,
      graphql,
      OWN,
      // the send page asks who the recipient is
      { ...PAGE, ...list([asked]), user: { alias: 'mona', gradidoID: MONA.userGradidoID } },
      bibi({ alias: 'bibi' }),
    )
    await row(page, 3).getByText(text('answerNow')).click()
    await row(page, 3).getByTestId('moderator-send').click()
    await expect(page).toHaveURL(
      new RegExp(`/send/${MONA.userCommunityUuid}/${MONA.userGradidoID}$`),
    )
  })

  // the date of mona's picture, as a list brings it
  const PICTURED = { userAvatarUpdatedAt: '2026-11-01T08:00:00.000Z' }
  const MONA_REF = { gradidoID: MONA.userGradidoID, communityUuid: MONA.userCommunityUuid }
  const MONA_FACE = { ...MONA_REF, avatar: FACE, avatarUpdatedAt: PICTURED.userAvatarUpdatedAt }
  const pictured = contribution(3, {
    messagesCount: 2,
    messages: [message(1, 'Welche Beete?', PICTURED), message(2, 'Und wann?', PICTURED)],
  })
  const faces = (page: Page) => row(page, 3).locator('.is-moderator .app-avatar img')

  test('show the face the moderator shows, asked for once', async ({ page, graphql }, info) => {
    await enterWallet(
      page,
      graphql,
      OWN,
      { ...PAGE, ...list([pictured]), memberAvatars: [MONA_FACE] },
      bibi({ alias: 'bibi' }),
    )
    await row(page, 3).getByText(text('Chat'), { exact: true }).click()
    await expect(faces(page)).toHaveCount(2)
    for (const face of await faces(page).all()) {
      await expect(face).toHaveAttribute('src', `data:image/jpeg;base64,${FACE}`)
    }
    await sameElementPicture(row(page, 3), info, 'contribution-thread-faces', [address(page)])
    expect(graphql.sentFor('memberAvatars').map((sent) => sent.variables)).toEqual([
      { refs: [MONA_REF] },
    ])
  })

  test("show the face the member keeps of the moderator, not the moderator's own", async ({
    page,
    graphql,
  }) => {
    await enterWallet(
      page,
      graphql,
      OWN,
      {
        ...PAGE,
        ...list([pictured]),
        memberAvatars: [MONA_FACE],
        keptPicturePairs: [MONA_REF],
        keptPictures: [{ ...MONA_REF, picture: KEPT_FACE }],
      },
      bibi({ alias: 'bibi' }),
    )
    await row(page, 3).getByText(text('Chat'), { exact: true }).click()
    await expect(faces(page).first()).toHaveAttribute('src', `data:image/jpeg;base64,${KEPT_FACE}`)
  })

  test("show the moderator's face large on a click", async ({ page, graphql }, info) => {
    test.skip(
      info.project.name.startsWith('old'),
      'the old wallet shows the faces of a thread small only',
    )
    await enterWallet(
      page,
      graphql,
      OWN,
      { ...PAGE, ...list([pictured]), memberAvatars: [MONA_FACE], memberAvatarFull: KEPT_FACE },
      bibi({ alias: 'bibi' }),
    )
    await row(page, 3).getByText(text('Chat'), { exact: true }).click()
    await row(page, 3)
      .getByRole('button', { name: text('avatar.zoom-open', { name: 'mona' }) })
      .first()
      .click()
    const zoom = page.getByRole('dialog', { name: text('avatar.zoom-picture', { name: 'mona' }) })
    await expect(zoom.getByTestId('member-avatar-zoom-full')).toHaveAttribute(
      'src',
      `data:image/jpeg;base64,${KEPT_FACE}`,
    )
    expect(graphql.sentFor('memberAvatarFull').map((sent) => sent.variables)).toEqual([
      { ref: MONA_REF },
    ])
    await page.keyboard.press('Escape')
    await expect(zoom).toBeHidden()
  })

  test('are searched and filtered, from the first page on', async ({ page, graphql }) => {
    await enterWallet(page, graphql, `${OWN}/2`, { ...PAGE, ...list([contribution(3)], 30) })
    await page_(page).locator('.contribution-filter-search').fill('Beete')
    await expect(page).toHaveURL(/\/contributions\/own-contributions\/1$/)
    await expect
      .poll(() => graphql.sentFor('listContributions').at(-1)?.variables)
      .toMatchObject({
        pagination: { currentPage: 1, pageSize: 25, order: 'DESC' },
        filter: { query: 'Beete', creationGroup: null, creationGroupId: null },
      })
  })

  test('are turned page by page', async ({ page, graphql }) => {
    await enterWallet(page, graphql, OWN, { ...PAGE, ...list([contribution(3)], 30) })
    await page_(page).getByRole('menuitem', { name: '2' }).click()
    await expect(page).toHaveURL(/\/contributions\/own-contributions\/2$/)
    await expect
      .poll(() => graphql.sentFor('listContributions').at(-1)?.variables.pagination)
      .toEqual({ currentPage: 2, pageSize: 25, order: 'DESC' })
  })
})

test.describe('the community', () => {
  test('shows nothing of what is attached', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'contributions/all-contributions', {
      ...PAGE,
      listAllContributions: {
        contributionCount: 1,
        windowMonths: 3,
        contributionList: [contribution(5, { image: picture(1), fileLink: FILE })],
      },
    })
    await expect(row(page, 5)).toContainText('Beete im Gemeinschaftsgarten gejätet')
    await settled(page)
    await expect(row(page, 5).getByTestId('chat-file-card')).toHaveCount(0)
    await expect(row(page, 5).getByTestId('chat-bubble-image')).toHaveCount(0)
  })

  test('shows what was done, by number and never by name, in the months it covers', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'contributions/all-contributions', {
      ...PAGE,
      listAllContributions: {
        contributionCount: 2,
        windowMonths: 3,
        contributionList: [
          contribution(5, { contributionStatus: 'CONFIRMED' }),
          contribution(4, { contributionStatus: 'DENIED', creationGroups: [] }),
        ],
      },
    })
    await expect(page_(page).getByTestId('community-window')).toHaveText(
      text('contribution.communityWindow', { months: 3 }),
    )
    await expect(row(page, 4)).toContainText(text('contribution.alert.denied'))
    await sameElementPicture(page_(page), info, 'contributions-community', [address(page)])
  })
})

test('leads to the own contributions where the moderation asked back', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'contributions/contribute', {
    ...PAGE,
    countContributionsInProgress: 1,
  })
  await expect(page).toHaveURL(/\/contributions\/own-contributions$/)
  await expect(page.getByText(text('contribution.alert.answerQuestionToast'))).toBeVisible()
})

// the answer held back until the spec lets it go; the pages changed within the wallet, as a link
// of its menu would
async function slowQuestionBack(page: Page, graphql: Parameters<typeof enterWallet>[1]) {
  await enterWallet(page, graphql, 'support/write', PAGE)
  let count: ((questions: number) => void) | undefined
  graphql.answer({
    countContributionsInProgress: () =>
      new Promise<number>((resolve) => {
        count = resolve
      }),
  })
  const goTo = (path: string) =>
    page.evaluate((to) => {
      history.pushState(null, '', to)
      dispatchEvent(new PopStateEvent('popstate'))
    }, path)
  await goTo('/contributions/contribute')
  await expect.poll(() => graphql.sentFor('countContributionsInProgress').length).toBeGreaterThan(0)
  return {
    goTo,
    // the old wallet answers the count from its cache: then nothing is held
    answer: (questions: number) => count?.(questions),
  }
}

test('leads there from another tab of the page, where the question back is counted late', async ({
  page,
  graphql,
}) => {
  const { goTo, answer } = await slowQuestionBack(page, graphql)
  await goTo('/contributions/all-contributions')
  await expect(page_(page).getByTestId('community-window')).toBeVisible()
  answer(1)
  await expect(page).toHaveURL(/\/contributions\/own-contributions$/)
  await expect(page.getByText(text('contribution.alert.answerQuestionToast'))).toBeVisible()
})

test('leaves the member where they went, where they left the page before the answer', async ({
  page,
  graphql,
}) => {
  const { goTo, answer } = await slowQuestionBack(page, graphql)
  await goTo('/support/write')
  await expect(page.locator('.support-form')).toBeVisible()
  answer(1)
  // the route and the toast it would set off
  await settled(page)
  expect(new URL(page.url()).pathname).toMatch(/\/support\/write$/)
  await expect(page.getByText(text('contribution.alert.answerQuestionToast'))).toHaveCount(0)
})

test('leads an unknown tab to the form', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'contributions/whatever', PAGE)
  await expect(page).toHaveURL(/\/contributions\/contribute$/)
})
