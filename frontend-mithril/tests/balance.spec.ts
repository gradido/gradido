// AI-GENERATED — not an architecture reference
// The balance over the pages where a member checks it: the GDD and GDT accounts, and on the
// overview the community with its members.
import type { Page, TestInfo } from '@playwright/test'
import { expect, Failure, settled, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { text } from './fixtures/texts'
import { enterWallet, WALLET } from './fixtures/wallet'

const cards = (page: Page) => page.locator('.px-lg-3 > .col-12 > .d-lg-flex')

// The cards alone. On the desk the old wallet has a column beside them that comes with later
// pages (step 11): their row gets one width in both.
const cardsPicture = async (page: Page, info: TestInfo, name: string) => {
  if (!info.project.name.endsWith('-phone')) {
    await cards(page).evaluate((row: HTMLElement) => {
      row.style.width = '700px'
    })
  }
  // where the pointer was last, a link is underlined
  await page.mouse.move(0, 0)
  await sameElementPicture(cards(page), info, name)
}

test('shows the balance over the pages where a member checks it', async ({
  page,
  graphql,
}, info) => {
  await enterWallet(page, graphql, 'overview')
  await expect(page.getByTestId('community-member-count')).toContainText('5')
  await cardsPicture(page, info, 'balance-overview')
  for (const address of ['send', 'transactions', 'gdt']) {
    await page.goto(address)
    await expect(cards(page)).toContainText('100,00')
    await cardsPicture(page, info, `balance-${address}`)
  }
})

test('shows no balance over the other pages', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'contributions/contribute')
  await expect(page.locator('.wallet-amount')).toHaveCount(0)
})

// a second answer, overtaking the first, would leave the session with the value clicked before
test('switches an amount once at a time, and stays on its page', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet sends both clicks')
  let release: (() => void) | undefined
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  graphql.answer({
    updateUserInfos: async () => {
      await held
      return true
    },
  })
  await enterWallet(page, graphql, 'transactions')
  // the GDT card is a link to its page: twice within one frame, before the redraw that locks
  await page
    .getByTestId('toggle-hide-amount-gdt')
    .evaluate((button: HTMLElement) => [button.click(), button.click()])
  await expect.poll(() => graphql.sentFor('updateUserInfos').length).toBe(1)
  release?.()
  await expect(page.getByTestId('toggle-hide-amount-gdt')).toHaveAttribute('aria-pressed', 'true')
  await settled(page)
  expect(graphql.sentFor('updateUserInfos')).toHaveLength(1)
  await expect(page).toHaveURL(/\/transactions$/)
})

test('hides an amount, for the next visit too, and shows it again', async ({
  page,
  graphql,
}, info) => {
  graphql.answer({ updateUserInfos: true })
  await enterWallet(page, graphql, 'transactions')
  await page.getByTestId('toggle-hide-amount-gdd').click()
  await expect(page.getByTestId('toggle-hide-amount-gdd')).toHaveAttribute('aria-pressed', 'true')
  expect(graphql.sentFor('updateUserInfos')[0].variables).toMatchObject({ hideAmountGDD: true })
  await expect(cards(page)).toContainText(text('asterisks'))
  await cardsPicture(page, info, 'balance-gdd-hidden')

  await page.reload()
  await expect(page.getByTestId('toggle-hide-amount-gdd')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('toggle-hide-amount-gdd').click()
  await expect(page.getByTestId('toggle-hide-amount-gdd')).toHaveAttribute('aria-pressed', 'false')
  expect(graphql.sentFor('updateUserInfos')[1].variables).toMatchObject({ hideAmountGDD: false })

  await page.getByTestId('toggle-hide-amount-gdt').click()
  await expect(page.getByTestId('toggle-hide-amount-gdt')).toHaveAttribute('aria-pressed', 'true')
  expect(graphql.sentFor('updateUserInfos')[2].variables).toMatchObject({ hideAmountGDT: true })
})

// the new wallet keeps the amount hidden where the server could not save it: privacy first
test('says so where the amount could not be hidden', async ({ page, graphql }, info) => {
  graphql.answer({ updateUserInfos: new Failure('no database') })
  await enterWallet(page, graphql, 'transactions')
  await page.getByTestId('toggle-hide-amount-gdd').click()
  await expect(page.locator('.gdd-toaster-body')).toContainText('no database')
  await expect(page.getByTestId('toggle-hide-amount-gdd')).toHaveAttribute(
    'aria-pressed',
    info.project.name.startsWith('old') ? 'false' : 'true',
  )
})

// The old wallet's pages ask for their own lists, the balance with them: counted in the new one.
// It asks on the card's first draw, and on a redraw only where the last answer is older than a
// minute (RESOURCE_VOLATILE_AGE_MS).
test('asks for the balance anew where a member opens a page a minute later', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old pages ask the list themselves')
  await page.clock.install()
  await enterWallet(page, graphql, 'overview')
  const asked = () => graphql.sentFor('balance').length
  // the card's first draw has asked: a busy runner may land before it does
  await expect.poll(asked).toBeGreaterThan(0)
  const before = asked()
  // a link inside the wallet: no page loaded anew
  await cards(page).locator('a[href="/transactions"]').click()
  await expect(page).toHaveURL(/\/transactions$/)
  await settled(page)
  expect(asked()).toBe(before)
  await page.clock.fastForward(61_000)
  await cards(page).locator('a[href="/gdt"]').click()
  await expect(page).toHaveURL(/\/gdt$/)
  await expect.poll(asked).toBe(before + 1)
  await settled(page)
  expect(asked()).toBe(before + 1)
})

test('keeps the balance it showed where asking anew fails', async ({ page, graphql }, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old pages ask the list themselves')
  await page.clock.install()
  await enterWallet(page, graphql, 'overview')
  await expect(cards(page)).toContainText('100,00')
  const before = graphql.sentFor('balance').length
  graphql.answer({ balance: new Failure('no network') })
  await page.clock.fastForward(61_000)
  await cards(page).locator('a[href="/transactions"]').click()
  await expect.poll(() => graphql.sentFor('balance').length).toBe(before + 1)
  await settled(page)
  const gdd = cards(page)
    .locator('.wallet-amount')
    .filter({ has: page.locator('[data-test="toggle-hide-amount-gdd"]') })
  await expect(gdd).toContainText('100,00')
  await expect(gdd).not.toContainText(text('wait.failed'))
})

test('hides the amount on the card that leads to the transactions, without going there', async ({
  page,
  graphql,
}) => {
  graphql.answer({ updateUserInfos: true })
  await enterWallet(page, graphql, 'overview')
  await page.getByTestId('toggle-hide-amount-gdd').click()
  await expect(page.getByTestId('toggle-hide-amount-gdd')).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(/\/overview$/)
})

// the old wallet reads the balance off the booking list, the new one asks for it alone
const withGdt = (balanceGDT: number | null) => ({
  balance: { ...WALLET.balance, balanceGDT },
  transactionList: {
    ...WALLET.transactionList,
    balance: { ...WALLET.transactionList.balance, balanceGDT },
  },
})

test('says where the GDT server could not be asked, and shows no GDT as 0', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'transactions', withGdt(null))
  const gdt = page.locator('.gdt-amount')
  await expect(gdt).toContainText(text('gdt.not-reachable'))
  await expect(page.locator('.gdd-amount')).toContainText('100,00')

  // the transactions ask anew
  graphql.answer(withGdt(0))
  await page.reload()
  await expect(gdt).toContainText('0,00 GDT')
  await expect(gdt).not.toContainText(text('gdt.not-reachable'))
})

test('says where the balance could not be asked for, and asks again', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the wait is shown one way in the new wallet')
  await page.clock.install()
  await enterWallet(page, graphql, 'overview', { balance: new Failure('no network') })
  await expect(cards(page).getByText(text('wait.failed')).first()).toBeVisible()
  graphql.answer({ balance: WALLET.balance })
  // a server that just failed is not asked again at once (Resource.getMinAgeMs)
  await page.clock.fastForward(1_000)
  await cards(page)
    .getByRole('button', { name: text('wait.retry') })
    .first()
    .click()
  await expect(cards(page)).toContainText('100,00')
  // the card leads to the transactions; asking again does not
  await expect(page).toHaveURL(/\/overview$/)
})
