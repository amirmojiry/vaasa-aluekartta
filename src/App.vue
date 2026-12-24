<script setup lang="ts">
import AddressPage from '@/components/address/AddressPage.vue'
import ComparePage from '@/components/address/ComparePage.vue'
import SavedAddressesPage from '@/components/address/SavedAddressesPage.vue'
import MetricAnalysisPage from '@/components/analysis/MetricAnalysisPage.vue'
import PartyAnalysisPage from '@/components/analysis/PartyAnalysisPage.vue'
import AreaDetail from '@/components/areas/AreaDetail.vue'
import CityStatistics from '@/components/areas/CityStatistics.vue'
import CityStatisticsSummary from '@/components/areas/CityStatisticsSummary.vue'
import ElectionHistory from '@/components/areas/ElectionHistory.vue'
import PienalueDetail from '@/components/areas/PienalueDetail.vue'
import AddressSearch from '@/components/map/AddressSearch.vue'
import SiteHeader, { type SiteSection } from '@/components/SiteHeader.vue'
import SiteFooter from '@/components/SiteFooter.vue'
import VaasaMap from '@/components/map/VaasaMap.vue'
import AreaPostalLinks from '@/components/postal/AreaPostalLinks.vue'
import PostalCodeDetail from '@/components/postal/PostalCodeDetail.vue'
import { AREA_BY_SLUG } from '@/config/areas'
import { useI18n } from '@/i18n'
import { isAnalysisMetric } from '@/services/analysisMetrics'

const searchParams = new URLSearchParams(window.location.search)
const partyCode = searchParams.get('party')?.trim().toUpperCase() || null
const metricParam = searchParams.get('metric')
const analysisMetric = isAnalysisMetric(metricParam) ? metricParam : null
const postalParam = searchParams.get('postal')
const postalCode = postalParam && /^\d{5}$/.test(postalParam) ? postalParam : null
const areaSlug = searchParams.get('area')
const selectedArea = areaSlug ? (AREA_BY_SLUG.get(areaSlug) ?? null) : null
const pienalueParam = searchParams.get('pienalue')
const pienalueRelationId =
  pienalueParam && /^\d+$/.test(pienalueParam) ? Number(pienalueParam) : null
const view = searchParams.get('view')
// Links shared before the map had its own page carry only the boundary level.
const showMap = view === 'map' || (!view && searchParams.has('level'))
const isDetail = Boolean(
  partyCode || analysisMetric || postalCode || pienalueRelationId || selectedArea,
)
function currentSection(): SiteSection | undefined {
  if (view === 'saved' || view === 'compare') return 'saved'
  if (view === 'address' || isDetail) return undefined
  if (showMap) return 'map'
  return view === 'statistics' || view === 'elections' ? view : 'home'
}
const { t } = useI18n()
</script>

<template>
  <SiteHeader :current="currentSection()" />

  <AddressPage v-if="view === 'address'" />
  <SavedAddressesPage v-else-if="view === 'saved'" />
  <ComparePage v-else-if="view === 'compare'" />
  <PartyAnalysisPage v-else-if="partyCode" :party-code="partyCode" />
  <MetricAnalysisPage v-else-if="analysisMetric" :metric="analysisMetric" />
  <PostalCodeDetail v-else-if="postalCode" :code="postalCode" />
  <template v-else-if="pienalueRelationId">
    <PienalueDetail :relation-id="pienalueRelationId" />
    <AreaPostalLinks :pienalue-relation-id="pienalueRelationId" />
  </template>
  <template v-else-if="selectedArea">
    <AreaDetail :area="selectedArea" />
    <AreaPostalLinks :area-slug="selectedArea.slug" />
  </template>

  <main v-else-if="showMap" class="home-map-section" :aria-label="t('statisticalAreas')">
    <VaasaMap />
  </main>
  <main v-else-if="view === 'statistics'" class="home-map-section" :aria-label="t('navStatistics')">
    <h1 class="visually-hidden">{{ t('navStatistics') }}</h1>
    <CityStatisticsSummary />
    <CityStatistics />
  </main>
  <main v-else-if="view === 'elections'" class="home-map-section" :aria-label="t('navElections')">
    <h1 class="visually-hidden">{{ t('navElections') }}</h1>
    <ElectionHistory city />
  </main>
  <main v-else class="home-hero">
    <h1>{{ t('homeTitle') }}</h1>
    <p>{{ t('homeLead') }}</p>
    <AddressSearch />
  </main>

  <SiteFooter />
</template>
