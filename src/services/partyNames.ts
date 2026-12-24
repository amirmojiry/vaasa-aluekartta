import { ref } from 'vue'

import type { ElectionStatisticsDatabase } from '@/domain/elections'
import { useI18n } from '@/i18n'
import { fetchElectionStatisticsDatabase } from './electionStatistics'

/** Localised party names; parties without one keep their code and get no page. */
export function usePartyNames() {
  const { language, buildUrl } = useI18n()
  const parties = ref<ElectionStatisticsDatabase['parties']>({})
  fetchElectionStatisticsDatabase()
    .then((database) => (parties.value = database.parties))
    .catch(() => {
      // Codes are still readable.
    })
  return {
    name: (code: string) => parties.value[code]?.[language.value] ?? code,
    page: (code: string, city: string | null) =>
      parties.value[code] ? buildUrl({ party: code, city }) : undefined,
  }
}
