import { mount } from '@vue/test-utils'

vi.mock('@/components/map/VaasaMap.vue', () => ({
  default: {
    template: '<section aria-label="Map preview">Map preview</section>',
  },
}))

vi.mock('@/components/areas/CityStatisticsSummary.vue', () => ({
  default: {
    template: '<section aria-label="City statistics summary">City statistics summary</section>',
  },
}))

vi.mock('@/components/areas/CityStatistics.vue', () => ({
  default: {
    template:
      '<section aria-label="City historical statistics">City historical statistics</section>',
  },
}))

vi.mock('@/components/areas/ElectionHistory.vue', () => ({
  default: {
    template: '<section aria-label="Election history">Election history</section>',
  },
}))

vi.mock('@/components/map/AddressSearch.vue', () => ({
  default: { template: '<section aria-label="Address search">Address search</section>' },
}))

async function mountAt(query: string) {
  window.history.replaceState(null, '', `/${query}`)
  vi.resetModules()
  const { default: Page } = await import('./App.vue')
  return mount(Page)
}

const has = (wrapper: Awaited<ReturnType<typeof mountAt>>, label: string) =>
  wrapper.find(`[aria-label="${label}"]`).exists()

describe('App', () => {
  it('keeps the home page to a heading, the search box and the menu', async () => {
    const wrapper = await mountAt('')

    expect(wrapper.get('h1').text()).toContain('Vaasa address')
    expect(wrapper.get('a[href*="lang=fi"]').text()).toContain('FI')
    expect(has(wrapper, 'Address search')).toBe(true)
    expect(has(wrapper, 'Map preview')).toBe(false)
    expect(has(wrapper, 'City statistics summary')).toBe(false)
    expect(has(wrapper, 'Election history')).toBe(false)
    for (const view of ['map', 'statistics', 'elections', 'saved'])
      expect(wrapper.find(`.site-menu a[href*="view=${view}"]`).exists()).toBe(true)
  })

  it.each([
    ['?view=map', 'Map preview'],
    ['?level=pienalue', 'Map preview'],
    ['?view=statistics', 'City historical statistics'],
    ['?view=elections', 'Election history'],
  ])('shows its own page for %s', async (query, label) => {
    const wrapper = await mountAt(query)

    expect(has(wrapper, label)).toBe(true)
    expect(has(wrapper, 'Address search')).toBe(false)
  })
})
