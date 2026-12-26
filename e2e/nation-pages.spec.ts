import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('https://*.tile.openstreetmap.org/**', (route) => route.abort())
})

test('statistics, elections and map follow the searched municipality', async ({ page }) => {
  await page.goto('/vaasa-aluekartta/?view=statistics&lang=en')
  const picker = page.getByRole('combobox', { name: 'Municipality' })
  await picker.fill('Helsinki')
  await picker.press('Enter')
  await expect(page).toHaveURL(/city=091/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Helsinki in figures')

  // The chosen town is remembered by the other pages.
  await page.getByRole('link', { name: 'Elections' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('How Helsinki votes')

  await page.getByRole('link', { name: 'Map', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Map of Helsinki')
  await expect(page.locator('.leaflet-container path').first()).toBeVisible()
})

test('a party page shows the municipality it was opened from', async ({ page }) => {
  await page.goto('/vaasa-aluekartta/?party=KOK&city=091&lang=en')
  await expect(page.getByRole('heading', { name: 'Support in Helsinki' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'By voting district, 2023' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Back to/ })).toHaveCount(0)

  await page.getByRole('link', { name: 'All of Finland' }).click()
  await expect(
    page.getByRole('heading', { name: 'Where support is strongest, 2023' }),
  ).toBeVisible()
})

test('a mistyped city name is suggested and every place kind is named', async ({ page }) => {
  await page.goto('/vaasa-aluekartta/?view=map&lang=en')
  const picker = page.getByRole('combobox', { name: 'Municipality' })
  await picker.click()
  await picker.pressSequentially('tuku')
  await page.getByRole('option', { name: 'Turku' }).click()
  await expect(page).toHaveURL(/city=853/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Map of Turku')

  await page.locator('.poi-control summary').click()
  const names = await page.locator('.poi-control__category').allTextContents()
  expect(names.length).toBeGreaterThan(15)
  expect(names.filter((name) => !name.replace(/[\d\s,]/g, ''))).toEqual([])
  const libraries = page.getByRole('button', { name: /^Libraries/ })
  await libraries.click()
  await expect(libraries).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.poi-list')).toContainText('Accessible place list')
})

test('every town has the same pages, Vaasa with its districts too', async ({ page }) => {
  await page.goto('/vaasa-aluekartta/?view=statistics&city=905&lang=en')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vaasa in figures')
  await expect(page.getByRole('heading', { name: 'Population development' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Compare the areas of Vaasa' })).toBeVisible()

  await page.goto('/vaasa-aluekartta/?view=elections&city=091&lang=en')
  await page.locator('.nation-controls select').first().selectOption('municipal')
  await expect(page.locator('.nation-controls select').nth(1)).toHaveValue('2025')
  await expect(page.getByRole('heading', { name: 'Over the years' })).toBeVisible()
  await page.getByText('All years as a table').click()
  await expect(page.locator('.election-table-wrap thead')).toContainText('2025')

  await page.goto('/vaasa-aluekartta/?view=map&city=091&lang=en')
  await expect(page.getByRole('group', { name: 'Divide the city by' })).toHaveCount(0)
})

test('the whole country can be mapped, counted and compared', async ({ page }) => {
  await page.goto('/vaasa-aluekartta/?view=map&city=853&lang=en')
  await page.getByRole('link', { name: 'All of Finland' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Map of Finland')
  await expect(page.locator('.share-bars li')).toHaveCount(20)
  await page.getByRole('combobox', { name: 'Show areas as' }).selectOption('postal')
  await expect(page.locator('.share-bars li').first()).toContainText(/\d{5}/)

  await page.getByRole('link', { name: 'Statistics' }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Finland in figures')
  await expect(page.getByRole('heading', { name: 'Postal code areas compared' })).toBeVisible()

  await page.getByRole('link', { name: 'Elections' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('How Finland votes')
  await expect(page.locator('.map-legend li').first()).toContainText('municipalities')
})

test('a video of an address can be started and cancelled', async ({ page }) => {
  await page.goto(
    '/vaasa-aluekartta/?view=address&addressLat=63.0957&addressLon=21.6158&addressLabel=Kauppapuistikko%2010&lang=en',
  )
  await page.getByRole('button', { name: 'Video', exact: true }).click()
  await page.getByRole('button', { name: 'Make the video' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Making the video' })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('button', { name: 'Make the video' })).toBeVisible()
})

test('a party page maps the country and the voting districts of a town', async ({ page }) => {
  await page.goto('/vaasa-aluekartta/?party=KOK&lang=en')
  await expect(page.getByRole('heading', { name: 'Support by municipality, 2023' })).toBeVisible()
  await page.goto('/vaasa-aluekartta/?party=KOK&city=091&lang=en')
  await expect(page.getByRole('heading', { name: 'Support on the map, 2023' })).toBeVisible()
  await expect(page.getByText('Each dot is a voting district')).toBeVisible()
})

test('the address page saves from a dialog and has no search box', async ({ page }) => {
  await page.goto(
    '/vaasa-aluekartta/?view=address&addressLat=63.0957&addressLon=21.6158&addressLabel=Kauppapuistikko%2010&lang=en',
  )
  const save = page.getByRole('button', { name: 'Save', exact: true })
  await save.click()
  await expect(page.getByRole('searchbox')).toHaveCount(0)
  await page.getByRole('dialog').getByRole('button', { name: 'Save address' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toBeVisible()
})

test('the address page says what buying and renting cost', async ({ page }) => {
  await page.goto(
    '/vaasa-aluekartta/?view=address&addressLat=63.0957&addressLon=21.6158&addressLabel=Kauppapuistikko%2010&lang=en',
  )
  await expect(page.getByRole('heading', { name: 'Buying and renting' })).toBeVisible()
  await page.locator('#prices').getByRole('button', { name: 'About this section' }).click()
  await expect(page.getByText(/Old homes sold in postal code 65100/)).toBeVisible()
  await expect(page.getByText(/New non-subsidised leases in Vaasa/)).toBeVisible()
})

test('the address page shows how the building is heated', async ({ page }) => {
  await page.route('https://paikkatiedot.ymparisto.fi/**', (route) => {
    const list = 'http://uri.suomi.fi/codelist/rytj/x/code/'
    const properties = route.request().url().includes('open_address')
      ? { building_key: 'a' }
      : { main_purpose: `${list}06`, heating_energy_source: `${list}01`, apartment_count: 20 }
    return route.fulfill({ json: { features: [{ properties }] } })
  })
  await page.goto(
    '/vaasa-aluekartta/?view=address&addressLat=63.0957&addressLon=21.6158&addressLabel=Kauppapuistikko%2010&lang=en',
  )
  await expect(page.getByRole('heading', { name: 'About this address' })).toBeVisible()
  await expect(page.getByText(/Heating energy: District heating/)).toBeVisible()
  await expect(page.getByText('Block of flats.', { exact: false })).toBeVisible()
})

test('the chosen way of moving is kept for the next address', async ({ page }) => {
  const address = (lat: string) =>
    `/vaasa-aluekartta/?view=address&addressLat=${lat}&addressLon=21.6158&addressLabel=Kauppapuistikko%2010&lang=en`
  await page.goto(address('63.0957'))
  await page.getByRole('radio', { name: 'By bicycle' }).check()
  await page.goto(address('63.0970'))
  await expect(page.getByRole('radio', { name: 'By bicycle' })).toBeChecked()
})

test('an address can be put on the comparison list from its page', async ({ page }) => {
  await page.goto(
    '/vaasa-aluekartta/?view=address&addressLat=63.0957&addressLon=21.6158&addressLabel=Kauppapuistikko%2010&lang=en',
  )
  await page.getByRole('button', { name: 'Add to comparison' }).click()
  await page.getByRole('status').getByRole('link', { name: 'Open' }).click()
  await expect(page.getByRole('checkbox', { name: 'Kauppapuistikko 10' })).toBeChecked()
})

test('the home calculator estimates and remembers the size', async ({ page }) => {
  await page.goto(
    '/vaasa-aluekartta/?view=address&addressLat=63.0957&addressLon=21.6158&addressLabel=Kauppapuistikko%2010&lang=en',
  )
  await page.getByRole('button', { name: 'Buying: calculator' }).click()
  await page.getByLabel('Size, m²').fill('65')
  await expect(page.getByRole('dialog').getByText('Own money needed, at least')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Renting: calculator' }).click()
  await expect(page.getByLabel('Size, m²')).toHaveValue('65')
})

test('an address without a number leads back to the filled search, and can be copied', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto(
    '/vaasa-aluekartta/?view=address&addressLat=63.0957&addressLon=21.6158&addressLabel=Kauppapuistikko&lang=en',
  )
  await page.getByRole('button', { name: 'Copy the address' }).click()
  await expect(page.getByText('Copied')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Kauppapuistikko')
  await page.getByRole('link', { name: 'Edit the address in the search' }).click()
  await expect(page.getByRole('searchbox')).toHaveValue('Kauppapuistikko, Vaasa')
})

test('coordinates list the addresses around them', async ({ page }) => {
  await page.route('https://paikkatiedot.ymparisto.fi/**', (route) => {
    const at = (address_fin: string, lat: number) => ({
      geometry: { coordinates: [23.829131, lat] },
      properties: { address_fin, postal_code: '33530', postal_office_fin: 'TAMPERE' },
    })
    return route.fulfill({
      json: { features: [at('Uudenkylänkuja 1', 61.4951), at('Keltinkatu 4', 61.4955)] },
    })
  })
  await page.goto('/vaasa-aluekartta/?lang=en')
  await page.getByRole('searchbox').fill('61.495047, 23.829131')
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('link', { name: 'Uudenkylänkuja 1, 33530, Tampere' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Uudenkylänkuja 1')
})

test('a folded box stays folded on the next address and extra buildings can be shown', async ({
  page,
}) => {
  await page.route('https://paikkatiedot.ymparisto.fi/**', (route) => {
    const properties = route.request().url().includes('open_address')
      ? [{ building_key: 'a' }]
      : [1, 2, 3, 4, 5].map((count) => ({ apartment_count: count }))
    return route.fulfill({ json: { features: properties.map((item) => ({ properties: item })) } })
  })
  const address = (number: number) =>
    `/vaasa-aluekartta/?view=address&addressLat=63.0957&addressLon=21.6158&addressLabel=Kauppapuistikko%20${number}&lang=en`
  await page.goto(address(10))
  await page.getByRole('button', { name: 'And 2 more.' }).click()
  await expect(page.locator('#building li')).toHaveCount(5)
  await page.getByRole('button', { name: 'Buying and renting' }).click()
  await page.goto(address(12))
  await expect(page.getByRole('button', { name: 'Buying and renting' })).toHaveAttribute(
    'aria-expanded',
    'false',
  )
  await expect(page.getByRole('button', { name: 'Buying: calculator' })).toBeHidden()
})

test('new businesses of the postal code are listed, the house number first', async ({ page }) => {
  await page.route('https://avoindata.prh.fi/**', (route) => {
    const company = (name: string, buildingNumber: string) => ({
      businessId: { value: name },
      registrationDate: '2026-05-01',
      names: [{ name, type: '1' }],
      mainBusinessLine: { type: '56110' },
      addresses: [{ type: 1, street: 'Kauppapuistikko', buildingNumber, postCode: '65100' }],
    })
    return route.fulfill({
      json: {
        totalResults: 2,
        companies: [company('Elsewhere Oy', '2'), company('Here Oy', '10')],
      },
    })
  })
  await page.goto(
    '/vaasa-aluekartta/?view=address&addressLat=63.0957&addressLon=21.6158&addressLabel=Kauppapuistikko%2010&lang=en',
  )
  await expect(page.getByRole('heading', { name: 'Registered at this house number' })).toBeVisible()
  await expect(page.locator('#companies .company-list li').first()).toContainText('Here Oy')
  await page.getByRole('button', { name: /Accommodation and food/ }).click()
  await expect(page.getByRole('heading', { name: 'Accommodation and food' })).toBeVisible()
  await expect(page.locator('#companies .company-list li')).toHaveCount(2)
  await expect(page.getByRole('link', { name: 'Kauppapuistikko 2', exact: true })).toHaveAttribute(
    'href',
    /q=Kauppapuistikko\+2%2C\+Vaasa&town=905&go=1/,
  )
})

test('a company address opens its own page from the building register', async ({ page }) => {
  await page.route('https://paikkatiedot.ymparisto.fi/**', (route) =>
    route.fulfill({
      json: {
        features: [
          {
            geometry: { coordinates: [21.6158, 63.0957] },
            properties: {
              address_fin: 'Kauppapuistikko 2',
              postal_code: '65100',
              postal_office_fin: 'VAASA',
            },
          },
        ],
      },
    }),
  )
  await page.goto('/vaasa-aluekartta/?q=Kauppapuistikko+2%2C+Vaasa&town=905&go=1&lang=en')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Kauppapuistikko 2')
})

test('the device location and a spot on the map are searched', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 61.495047, longitude: 23.829131 })
  await page.route('https://paikkatiedot.ymparisto.fi/**', (route) => {
    const at = (address_fin: string) => ({
      geometry: { coordinates: [23.829131, 61.495047] },
      properties: { address_fin, postal_code: '33530', postal_office_fin: 'TAMPERE' },
    })
    return route.fulfill({ json: { features: [at('Keltinkatu 4'), at('Uudenkylänkuja 1')] } })
  })
  await page.goto('/vaasa-aluekartta/?lang=en')
  await page.getByRole('button', { name: 'My location' }).click()
  await expect(page.getByRole('link', { name: /Keltinkatu 4/ })).toBeVisible()

  await page.getByRole('button', { name: 'Pick on the map' }).click()
  const here = page.getByRole('button', { name: 'Search this spot' })
  await expect(here).toBeDisabled()
  for (let step = 0; step < 9; step += 1) {
    await page.getByRole('button', { name: 'Zoom in' }).click()
    await page.waitForTimeout(350)
  }
  await here.click()
  await expect(page.getByRole('dialog')).toBeHidden()
})
