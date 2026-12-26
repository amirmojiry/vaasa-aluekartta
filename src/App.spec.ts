import { mount } from '@vue/test-utils'

vi.mock('@/components/nation/NationPage.vue', () => ({
  default: {
    props: ['view'],
    template: '<section :aria-label="`Page ${view}`">{{ view }}</section>',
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

    expect(wrapper.get('h1').text()).toContain('your address')
    expect(wrapper.get('a[href*="lang=fi"]').text()).toContain('FI')
    expect(has(wrapper, 'Address search')).toBe(true)
    for (const view of ['map', 'statistics', 'elections'])
      expect(has(wrapper, `Page ${view}`)).toBe(false)
    for (const view of ['map', 'statistics', 'elections', 'saved'])
      expect(wrapper.find(`.site-menu a[href*="view=${view}"]`).exists()).toBe(true)
  })

  it.each([
    ['?view=map', 'Page map'],
    ['?level=pienalue', 'Page map'],
    ['?view=statistics', 'Page statistics'],
    ['?view=elections', 'Page elections'],
  ])('shows its own page for %s', async (query, label) => {
    const wrapper = await mountAt(query)

    expect(has(wrapper, label)).toBe(true)
    expect(has(wrapper, 'Address search')).toBe(false)
  })
})
