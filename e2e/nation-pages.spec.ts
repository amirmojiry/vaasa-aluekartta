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
