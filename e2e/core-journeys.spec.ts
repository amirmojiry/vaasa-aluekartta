import { expect, test, type Page } from '@playwright/test'

const majorBoundary = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        slug: 'keskusta',
        name: 'Keskusta',
        name_fi: 'Keskusta',
        name_en: 'City centre',
        ref: '01',
        level: 'suuralue',
        admin_level: 9,
        osm_relation_id: 11930886,
        outer_way_ids: [],
        source: 'Playwright fixture',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [21.6, 63.08],
            [21.64, 63.08],
            [21.64, 63.11],
            [21.6, 63.11],
            [21.6, 63.08],
          ],
        ],
      },
    },
  ],
}

const minorBoundary = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        name: 'Keskusta 1',
        name_fi: 'Keskusta 1',
        name_en: 'City centre 1',
        ref: '011',
        level: 'pienalue',
        admin_level: 10,
        osm_relation_id: 11930883,
        outer_way_ids: [],
        source: 'Playwright fixture',
        parent_slug: 'keskusta',
        parent_name: 'Keskusta',
        parent_name_fi: 'Keskusta',
        parent_name_en: 'City centre',
        parent_ref: '01',
        parent_osm_relation_id: 11930886,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [21.61, 63.09],
            [21.63, 63.09],
            [21.63, 63.1],
            [21.61, 63.1],
            [21.61, 63.09],
          ],
        ],
      },
    },
  ],
}

const postalBoundary = {
  type: 'FeatureCollection',
  metadata: {
    source_url: 'https://geo.stat.fi/',
    release_year: 2026,
    statistics_year: 2024,
  },
  features: [
    {
      type: 'Feature',
      id: '65100',
      properties: {
        code: '65100',
        name_fi: 'Vaasa Keskusta',
        name_sv: 'Vasa centrum',
        municipality: '905',
        statistics_year: 2024,
        population: 1000,
        employed: 500,
        unemployed: 50,
        students: 100,
        average_income: 32000,
        employed_share: 50,
        unemployed_share: 5,
        student_share: 10,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [21.6, 63.08],
            [21.64, 63.08],
            [21.64, 63.11],
            [21.6, 63.11],
            [21.6, 63.08],
          ],
        ],
      },
    },
  ],
}

async function mockMapData(page: Page): Promise<void> {
  await page.route('**/data/vaasa-suuralueet.geojson', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(majorBoundary),
    }),
  )
  await page.route('**/data/vaasa-pienalueet.geojson', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(minorBoundary),
    }),
  )
  await page.route('**/data/paavo-postal-areas.geojson', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(postalBoundary),
    }),
  )
  await page.route(/https:\/\/[abc]\.tile\.openstreetmap\.org\/.*/, (route) => route.abort())
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, (route) => route.abort())
}

test.beforeEach(async ({ page }) => {
  await mockMapData(page)
})

test('loads from the GitHub Pages base path and preserves boundary level in browser history', async ({
  page,
}) => {
  await page.goto('/vaasa-aluekartta/?lang=en')
  await page.getByRole('navigation').getByRole('link', { name: 'Map', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Statistical areas' })).toBeVisible()

  const minorButton = page.getByRole('button', { name: /Minor areas/ })
  await minorButton.click()
  await expect(minorButton).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(/level=pienalue/)

  await page.goBack()
  await expect(page.getByRole('button', { name: /Major areas/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  const postalButton = page.getByRole('button', { name: /Postal code areas/ })
  await postalButton.click()
  await expect(postalButton).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(/level=postal/)

  const postalSelector = page.getByLabel('Select postal code area')
  await expect(postalSelector).toBeVisible()
  await postalSelector.selectOption('65100')
  await page.locator('.postal-map-selector').getByRole('button', { name: 'Open' }).click()
  await expect(page).toHaveURL(/postal=65100/)
})

test('opens a page about a searched address', async ({ page }) => {
  await page.route('https://nominatim.openstreetmap.org/search**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ display_name: 'Test address, Vaasa', lat: '63.095', lon: '21.620' }]),
    }),
  )

  await page.goto('/vaasa-aluekartta/?lang=en')
  await page.getByRole('searchbox', { name: 'Search address' }).fill('Test address')
  await page.getByRole('button', { name: 'Search' }).click()

  await expect(page).toHaveURL(/view=address/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Test address, Vaasa')
  await expect(page.getByRole('heading', { name: 'What stands out here' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Daily life' })).toBeVisible()

  const areas = page.getByRole('navigation', { name: 'This address belongs to' })
  await expect(areas.getByRole('link', { name: /Major area/ })).toHaveAttribute(
    'href',
    /area=keskusta/,
  )
  await expect(areas.getByRole('link', { name: /Postal code/ })).toHaveAttribute(
    'href',
    /postal=65100/,
  )
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true)

  await areas.getByRole('link', { name: /Minor area/ }).click()
  await expect(page).toHaveURL(/pienalue=11930883/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('City centre 1')
})

test('suggests the building when the exact address is unknown', async ({ page }) => {
  await page.route('https://nominatim.openstreetmap.org/search**', (route) => {
    const query = new URL(route.request().url()).searchParams.get('q')
    const found = { display_name: '3, Test street, Vaasa', lat: '63.095', lon: '21.620' }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(
        query === 'Test street 3' ? [{ ...found, address: { house_number: '3' } }] : [],
      ),
    })
  })

  await page.goto('/vaasa-aluekartta/?lang=en')
  await page.getByRole('searchbox', { name: 'Search address' }).fill('Test street 3 B')
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('link', { name: '3, Test street, Vaasa' }).click()
  await expect(page).toHaveURL(/view=address/)
})

test('describes a Tampere address with postal code and city-wide figures', async ({ page }) => {
  await page.route('https://nominatim.openstreetmap.org/search**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          display_name: '5, Hämeenkatu, Tampere',
          lat: '61.4978',
          lon: '23.7610',
          address: { house_number: '5' },
        },
      ]),
    }),
  )

  await page.goto('/vaasa-aluekartta/?lang=en')
  await page.getByRole('searchbox', { name: 'Search address' }).fill('Hämeenkatu 5, Tampere')
  await page.getByRole('button', { name: 'Search' }).click()

  await expect(page).toHaveURL(/view=address/)
  await expect(page.getByRole('heading', { name: /Who lives in this postal code/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Mother tongue/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Daily life' })).toBeVisible()
  await page.locator('#residents').getByRole('button', { name: 'About this section' }).click()
  await expect(page.getByText(/Ranked among \d+ Tampere postal codes/)).toBeVisible()
  await expect(page.getByText(/in Finland$/).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: /How this voting district voted/ })).toBeVisible()
})

test('suggests an address for a misspelled street', async ({ page }) => {
  await page.route('https://nominatim.openstreetmap.org/search**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  )
  await page.route('https://photon.komoot.io/api/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        features: [
          {
            geometry: { coordinates: [21.62, 63.095] },
            properties: { street: 'Teststreet', housenumber: '3', city: 'Vaasa' },
          },
        ],
      }),
    }),
  )

  await page.goto('/vaasa-aluekartta/?lang=en')
  await page.getByRole('searchbox', { name: 'Search address' }).fill('Testsreet 3 B')
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('link', { name: 'Teststreet 3, Vaasa' }).click()
  await expect(page).toHaveURL(/view=address/)
})

test('saves addresses under custom names and compares them', async ({ page }) => {
  const open = async (lat: string, label: string, name: string) => {
    await page.goto(
      `/vaasa-aluekartta/?view=address&addressLat=${lat}&addressLon=21.62&addressLabel=${label}&lang=en`,
    )
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await page.getByLabel('Name for this address').fill(name)
    await page.getByRole('button', { name: 'Save address' }).click()
    await expect(page.getByText('Saved in this browser.')).toBeVisible()
  }
  await open('63.095', 'First', 'Home option')
  await open('63.097', 'Second', 'Near work')

  await page
    .getByRole('link', { name: /Saved addresses and comparison/ })
    .first()
    .click()
  await page.getByRole('checkbox', { name: 'Home option' }).check()
  await page.getByRole('checkbox', { name: 'Near work' }).check()
  await page.getByRole('link', { name: 'Compare 2 addresses' }).click()

  await expect(page.getByRole('heading', { name: 'Daily life' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Home option/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Near work/ })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true)
  await expect(page.getByRole('heading', { name: 'Buying and renting' })).toBeVisible()
  await expect(page.getByText(/about €.* a month for 50 m²/).first()).toBeVisible()
})

test('restores a shared major-area URL', async ({ page }) => {
  await page.goto('/vaasa-aluekartta/?area=keskusta&lang=en')
  await expect(page).toHaveURL(/area=keskusta/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('City centre')
})

test('keeps the primary journey usable at a mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const fits = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)

  await page.goto('/vaasa-aluekartta/?lang=en')
  const search = await page.getByRole('button', { name: 'Search' }).boundingBox()
  expect(search?.height ?? 0).toBeGreaterThanOrEqual(44)
  expect(await fits()).toBe(true)

  await page.getByRole('navigation').getByRole('link', { name: 'Map', exact: true }).click()
  const minorButton = page.getByRole('button', { name: /Minor areas/ })
  const minor = await minorButton.boundingBox()
  expect(minor?.height ?? 0).toBeGreaterThanOrEqual(44)
  expect(await fits()).toBe(true)
  await minorButton.click()
  await expect(page).toHaveURL(/level=pienalue/)
})
