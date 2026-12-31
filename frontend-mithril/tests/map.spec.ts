// AI-GENERATED — not an architecture reference
import type { Page, TestInfo } from '@playwright/test'
import { partOfTiles } from '../test/tiles'
import { expect, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { enterWallet } from './fixtures/wallet'

// The map a member sets their home on. The old wallet draws it on the matching's home tab; the
// Mithril wallet has no page with it before step 19, which moves `openMap` to that tab.

const HOME = { lat: 49.28, lng: 9.69 }
const PRAGUE = {
  name: 'Prag',
  number: null,
  postcode: null,
  city: 'Prag',
  lat: 50.0875,
  lon: 14.4213,
}
const OLD_TOWN = { ...PRAGUE, name: 'Altstadt', postcode: '116 65', lat: 50.0843, lon: 14.4178 }

type Graphql = Parameters<Parameters<typeof test>[2]>[0]['graphql']

const isOld = (info: TestInfo) => info.project.name.startsWith('old')

/** What the address search was asked, one entry per question; `answer` is what it finds. */
async function serveSearch(
  page: Page,
  answer: (query: string) => unknown = () => [OLD_TOWN, PRAGUE],
) {
  const asked: URLSearchParams[] = []
  await page.route('**/gms/geo/search?*', async (route) => {
    const { searchParams } = new URL(route.request().url())
    asked.push(searchParams)
    await route.fulfill({ json: await answer(searchParams.get('query') ?? '') })
  })
  return asked
}

async function openMap(page: Page, info: TestInfo, graphql: Graphql) {
  await page.route('**/tiles/**', (route) => {
    const { range } = route.request().headers()
    // fonts and sprites: none, the one tile names nothing
    return route.fulfill(range ? partOfTiles(range) : { status: 404 })
  })
  if (isOld(info)) {
    const gmsDashboardUrl = new URL('/dashboard/', info.project.use.baseURL).href
    const userLocation = { latitude: HOME.lat, longitude: HOME.lng }
    await enterWallet(page, graphql, 'matching/position', {
      gmsDashboardUrl,
      userLocation: { userLocation, communityLocation: null },
    })
  } else {
    await page.goto('blocks/?map')
  }
  // the map alone, as wide in both: what lies around it on the old page is none of its
  await page.addStyleTag({
    content: `body * { visibility: hidden }
      :has(> .map-container) * { visibility: visible }
      [data-test="position-control"]:has(.map-container) {
        position: fixed; inset: 0 auto auto 0; width: 340px; z-index: 9999;
        margin: 0 !important; padding: 0 !important; border-radius: 0 !important;
      }`,
  })
  await expect(house(page)).toBeVisible()
}

const map = (page: Page) => page.locator('.map-container')
const house = (page: Page) => page.locator('.own-home')
const lens = (page: Page) => page.getByRole('button', { name: 'Nach einem Standort suchen' })
const field = (page: Page) => page.getByRole('combobox', { name: 'Nach einem Standort suchen' })

/** Where the tip of the house stands, measured from the middle of the map. */
async function houseFromMiddle(page: Page) {
  const [around, drawn] = [await map(page).boundingBox(), await house(page).boundingBox()]
  if (!around || !drawn) {
    throw new Error('the map is not drawn')
  }
  return {
    x: Math.round(drawn.x + 17 - around.x - around.width / 2),
    y: Math.round(drawn.y + 32 - around.y - around.height / 2),
  }
}

/** The middle of the map: the search is asked for places near it. */
async function middleOf(page: Page, asked: URLSearchParams[]) {
  await expect.poll(() => houseFromMiddle(page)).toEqual({ x: 0, y: 0 })
  if (!(await field(page).isVisible())) {
    await lens(page).click()
  }
  const before = asked.length
  await field(page).fill(`Prag ${before}`)
  await expect.poll(() => asked.length).toBe(before + 1)
  await field(page).press('Escape')
  const [last] = asked.slice(-1)
  return { lat: Number(last.get('latitude')), lng: Number(last.get('longitude')) }
}

/** Drags the house `by` pixels to the right. */
async function dragHouse(page: Page, by: number) {
  const box = await house(page).boundingBox()
  if (!box) {
    throw new Error('the house is not drawn')
  }
  await page.mouse.move(box.x + 17, box.y + 17)
  await page.mouse.down()
  await page.mouse.move(box.x + 17 + by, box.y + 17, { steps: 8 })
  await page.mouse.up()
}

// degrees of longitude one pixel is wide at MapLibre's `zoom`, whose world is 512 px at zoom 0
const degreesPerPixel = (zoom: number) => 360 / (512 * 2 ** zoom)

test('shows the home in the middle of the map', async ({ page, graphql }, info) => {
  await openMap(page, info, graphql)
  expect(await houseFromMiddle(page)).toEqual({ x: 0, y: 0 })
  // the water of the one tile, which the worker reads: nothing else is this blue
  await expect
    .poll(async () => {
      const png = await map(page).screenshot()
      return page.evaluate(async (base64) => {
        const image = new Image()
        image.src = `data:image/png;base64,${base64}`
        await image.decode()
        const context = new OffscreenCanvas(image.width, image.height).getContext('2d')
        context?.drawImage(image, 0, 0)
        return [...(context?.getImageData(image.width / 2, 20, 1, 1).data ?? [])]
      }, png.toString('base64'))
    })
    .toEqual([128, 222, 234, 255])
  // the credit is always open: no round "i" that folds it away
  await expect(page.getByText('© OpenStreetMap-Mitwirkende')).toBeVisible()
  await expect(page.locator('.maplibregl-ctrl-attrib-button')).toBeHidden()
  await sameElementPicture(map(page), info, 'map')
})

test('a click on the map sets the home there', async ({ page, graphql }, info) => {
  const asked = await serveSearch(page)
  await openMap(page, info, graphql)
  const box = await map(page).boundingBox()
  await map(page).click({ position: { x: (box?.width ?? 0) / 2 + 80, y: (box?.height ?? 0) / 2 } })
  const middle = await middleOf(page, asked)
  expect(middle.lng).toBeCloseTo(HOME.lng + 80 * degreesPerPixel(12), 3)
  expect(middle.lat).toBeCloseTo(HOME.lat, 3)
})

test('the home is where the house is dragged to', async ({ page, graphql }, info) => {
  const asked = await serveSearch(page)
  await openMap(page, info, graphql)
  await dragHouse(page, 60)
  const middle = await middleOf(page, asked)
  expect(middle.lng).toBeCloseTo(HOME.lng + 60 * degreesPerPixel(12), 3)
})

test('finds a place by its name and moves the house there', async ({ page, graphql }, info) => {
  const asked = await serveSearch(page)
  await openMap(page, info, graphql)
  await expect(field(page)).toBeHidden()
  await lens(page).click()
  await expect(field(page)).toBeFocused()

  // nothing before the third letter
  await field(page).pressSequentially('Pr')
  await expect(page.getByRole('option')).toHaveCount(0)
  await field(page).pressSequentially('ag')
  await expect(page.getByRole('option')).toHaveText(['Altstadt, 116 65 Prag', 'Prag'])
  expect(asked.map((question) => question.get('query'))).toEqual(['Prag'])
  expect(Object.fromEntries(asked[0])).toMatchObject({ prefix: 'true', language: 'de' })
  // off the lens: under the pointer the old one lets the map through
  await page.mouse.move(300, 250)
  await sameElementPicture(map(page), info, 'map-search')

  // the first place is marked; the arrows go round
  const options = page.getByRole('option')
  await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true')
  await field(page).press('ArrowUp')
  await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(field(page)).toHaveAttribute(
    'aria-activedescendant',
    (await options.nth(1).getAttribute('id')) ?? '',
  )
  await field(page).press('ArrowDown')
  await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true')
  await field(page).press('ArrowDown')
  await field(page).press('Enter')
  await expect(field(page)).toBeHidden()

  const middle = await middleOf(page, asked)
  expect(middle.lat).toBeCloseTo(PRAGUE.lat, 3)
  expect(middle.lng).toBeCloseTo(PRAGUE.lon, 3)
  // closer than before: 80 pixels are a quarter as far
  const box = await map(page).boundingBox()
  await map(page).click({ position: { x: (box?.width ?? 0) / 2 + 80, y: (box?.height ?? 0) / 2 } })
  const beside = await middleOf(page, asked)
  expect(beside.lng).toBeCloseTo(PRAGUE.lon + 80 * degreesPerPixel(14), 3)
})

test('a place is picked with the pointer', async ({ page, graphql }, info) => {
  const asked = await serveSearch(page)
  await openMap(page, info, graphql)
  await lens(page).click()
  await field(page).fill('Prag')
  await page.getByRole('option', { name: 'Altstadt' }).click()
  await expect(field(page)).toBeHidden()
  const middle = await middleOf(page, asked)
  expect(middle.lat).toBeCloseTo(OLD_TOWN.lat, 3)
})

test('shows the places for the words typed last', async ({ page, graphql }, info) => {
  let answerFirst: ((places: unknown) => void) | undefined
  const first = new Promise((resolve) => {
    answerFirst = resolve
  })
  const asked = await serveSearch(page, (query) => (query === 'Alts' ? first : [PRAGUE]))
  await openMap(page, info, graphql)
  await lens(page).click()
  await field(page).fill('Alts')
  await expect.poll(() => asked.length).toBe(1)
  await field(page).fill('Prag')
  const late = page.waitForResponse((response) => response.url().includes('query=Alts'))
  answerFirst?.([OLD_TOWN])
  await (await late).finished()
  await expect(page.getByRole('option')).toHaveText(['Prag'])
  // once what the late answer would change is drawn
  await page.evaluate(
    () => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))),
  )
  await expect(page.getByRole('option')).toHaveText(['Prag'])
})

test('a new list is marked from its first place on', async ({ page, graphql }, info) => {
  test.skip(isOld(info), 'the old search keeps the mark where it stood')
  let answerShorter: ((places: unknown) => void) | undefined
  const shorter = new Promise((resolve) => {
    answerShorter = resolve
  })
  const asked = await serveSearch(page, (query) =>
    query === 'Prag' ? [OLD_TOWN, PRAGUE] : shorter,
  )
  await openMap(page, info, graphql)
  await lens(page).click()
  await field(page).fill('Prag')
  await expect(page.getByRole('option')).toHaveCount(2)
  await field(page).pressSequentially('u')
  await expect.poll(() => asked.length).toBe(2)
  // marked in the list that still stands, while the next is on its way
  await field(page).press('ArrowUp')
  await expect(page.getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'true')
  answerShorter?.([PRAGUE])
  await expect(page.getByRole('option')).toHaveText(['Prag'])
  await expect(page.getByRole('option').nth(0)).toHaveAttribute('aria-selected', 'true')
  await field(page).press('Enter')
  await expect(field(page)).toBeHidden()
  const middle = await middleOf(page, asked)
  expect(middle.lat).toBeCloseTo(PRAGUE.lat, 3)
})

test('Escape closes the search, words and all', async ({ page, graphql }, info) => {
  await serveSearch(page)
  await openMap(page, info, graphql)
  await lens(page).click()
  await field(page).fill('Prag')
  await expect(page.getByRole('option')).toHaveCount(2)
  await field(page).press('Escape')
  await expect(field(page)).toBeHidden()
  await expect(lens(page)).toHaveAttribute('aria-expanded', 'false')
  if (!isOld(info)) {
    await expect(lens(page)).toBeFocused()
  }
  await lens(page).click()
  await expect(field(page)).toHaveValue('')
  await expect(page.getByRole('option')).toHaveCount(0)
})

test('tells the page where the home is put', async ({ page, graphql }, info) => {
  test.skip(isOld(info), 'the old page keeps it to itself until it is saved')
  await serveSearch(page)
  await openMap(page, info, graphql)
  await lens(page).click()
  await field(page).fill('Prag')
  await page.getByRole('option', { name: 'Altstadt' }).click()
  await expect(page.getByTestId('home')).toHaveText('{"lat":50.0843,"lng":14.4178}')

  await expect.poll(() => houseFromMiddle(page)).toEqual({ x: 0, y: 0 })
  await map(page).click({ position: { x: 250, y: 250 } })
  await expect(page.getByTestId('home')).not.toHaveText('{"lat":50.0843,"lng":14.4178}')

  await expect.poll(() => houseFromMiddle(page)).toEqual({ x: 0, y: 0 })
  const clicked = (await page.getByTestId('home').textContent()) ?? ''
  await dragHouse(page, 60)
  await expect(page.getByTestId('home')).not.toHaveText(clicked)
})

test('a map that could not be fetched is asked for again', async ({ page, graphql }, info) => {
  test.skip(isOld(info), 'the old wallet shows an empty box')
  await page.clock.install()
  let fail: (() => void) | undefined
  const failed = new Promise<void>((resolve) => {
    fail = resolve
  })
  await page.route('**/maplibre-*.js', async (route) => {
    await failed
    await route.abort()
  })
  await page.goto('blocks/?map')
  const waiting = page.locator('[aria-busy="true"]')
  await expect(waiting).toBeVisible()
  fail?.()
  const again = page.getByRole('button', { name: 'Nochmal versuchen' })
  await expect(again).toBeVisible()
  await expect(waiting).toHaveCount(0)
  await page.unroute('**/maplibre-*.js')
  // a question that failed is not repeated in the first 128 ms (Resource)
  await page.clock.runFor(200)
  await again.click()
  await expect(house(page)).toBeVisible()
  await expect(waiting).toHaveCount(0)
})

test('a device without WebGL 2 sets the home by its address', async ({ page, graphql }, info) => {
  test.skip(isOld(info), 'the old wallet shows an empty box')
  await serveSearch(page)
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('blocks/?map')
  await lens(page).click()
  await field(page).fill('Prag')
  await page.getByRole('option', { name: 'Altstadt' }).click()
  await expect(page.getByTestId('home')).toHaveText('{"lat":50.0843,"lng":14.4178}')
})
