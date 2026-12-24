import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import SiteFooter from '@/components/SiteFooter.vue'
import { version } from '../../package.json'

describe('SiteFooter', () => {
  it('shows the package version and links to its release', () => {
    const link = mount(SiteFooter).get('a')
    expect(link.text()).toContain(version)
    expect(link.attributes('href')).toMatch(new RegExp(`/releases/tag/v${version}$`))
  })
})
