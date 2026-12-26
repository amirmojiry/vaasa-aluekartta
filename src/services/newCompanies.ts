/** Companies lately registered in a postal code, asked live from PRH open data (CC BY 4.0). */

const COMPANIES = 'https://avoindata.prh.fi/opendata-ytj-api/v3/companies'
export const COMPANY_SOURCE = 'https://avoindata.prh.fi/'
export const companyPage = (businessId: string) =>
  `https://tietopalvelu.ytj.fi/yritys/${encodeURIComponent(businessId)}`

const PAGE_SIZE = 100
const MOST_PAGES = 10
const AT_A_TIME = 3
/** Housing companies and mutual property companies own buildings; they are not businesses. */
const PROPERTY_FORMS = ['2', '10']

export const GROUPS = [
  ['farming', 1, 3],
  ['mining', 5, 9],
  ['manufacturing', 10, 33],
  ['energy', 35, 39],
  ['construction', 41, 43],
  ['trade', 46, 47],
  ['transport', 49, 53],
  ['food', 55, 56],
  ['media', 58, 60],
  ['tech', 61, 63],
  ['finance', 64, 66],
  ['property', 68, 68],
  ['professional', 69, 75],
  ['support', 77, 82],
  ['public', 84, 84],
  ['education', 85, 85],
  ['health', 86, 88],
  ['culture', 90, 93],
  ['services', 94, 96],
] as const
export type Group = (typeof GROUPS)[number][0] | 'unknown'

export interface Company {
  id: string
  name: string
  registered: string
  group: Group
  /** The register's own words for the line of business: Finnish, Swedish, English. */
  line: { fi: string; en: string }
  street: string
  number: string
  website: string
}

interface Described {
  type?: string
  descriptions?: Array<{ languageCode: string; description: string }>
}
export interface CompanyRecord {
  businessId: { value: string }
  registrationDate?: string
  endDate?: string
  names?: Array<{ name: string; type: string; endDate?: string }>
  mainBusinessLine?: Described
  companyForms?: Array<Described & { endDate?: string }>
  addresses?: Array<{ type: number; street?: string; buildingNumber?: string; postCode?: string }>
  website?: { url?: string }
}

export function industryGroup(code: string | undefined): Group {
  const division = Number(code?.slice(0, 2))
  return GROUPS.find(([, from, to]) => division >= from && division <= to)?.[0] ?? 'unknown'
}

/**
 * Newest first. Flat numbers and «care of» names are left behind: a registered address is often
 * somebody's home.
 */
export function companies(records: CompanyRecord[], postalCode: string): Company[] {
  return records
    .flatMap((record) => {
      const form = record.companyForms?.find((item) => !item.endDate)?.type
      const name = record.names?.find((item) => item.type === '1' && !item.endDate)?.name
      if (record.endDate || !name || (form && PROPERTY_FORMS.includes(form))) return []
      const address = record.addresses
        ?.filter((item) => item.postCode === postalCode && item.street)
        .sort((a, b) => a.type - b.type)[0]
      const words = (language: string) =>
        record.mainBusinessLine?.descriptions?.find((item) => item.languageCode === language)
          ?.description ?? ''
      const website = record.website?.url ?? ''
      return [
        {
          id: record.businessId.value,
          name,
          registered: record.registrationDate ?? '',
          group: industryGroup(record.mainBusinessLine?.type),
          line: { fi: words('1'), en: words('3') },
          street: address?.street ?? '',
          number: address?.buildingNumber ?? '',
          website: /^https?:\/\//i.test(website) ? website : website ? `https://${website}` : '',
        },
      ]
    })
    .sort((a, b) => b.registered.localeCompare(a.registered))
}

export function sameNumber(company: Company, street: string, number: number): boolean {
  return (
    company.number === String(number) &&
    company.street.toLocaleLowerCase('fi') === street.toLocaleLowerCase('fi')
  )
}

export async function fetchNewCompanies(
  postalCode: string,
  since: string,
): Promise<{ companies: Company[]; partial: boolean }> {
  const page = async (number: number) => {
    const query = new URLSearchParams({
      postCode: postalCode,
      registrationDateStart: since,
      page: String(number),
    })
    const response = await fetch(`${COMPANIES}?${query}`)
    if (!response.ok) throw new Error(`PRH returned HTTP ${response.status}`)
    return (await response.json()) as { totalResults: number; companies: CompanyRecord[] }
  }
  // The answers come in no order of date, so every page is needed to know the newest.
  const first = await page(1)
  const pages = Math.ceil(first.totalResults / PAGE_SIZE)
  const records = [...first.companies]
  for (let next = 2; next <= Math.min(pages, MOST_PAGES); next += AT_A_TIME) {
    const batch = Array.from({ length: AT_A_TIME }, (_, index) => next + index).filter(
      (number) => number <= Math.min(pages, MOST_PAGES),
    )
    for (const found of await Promise.all(batch.map(page))) records.push(...found.companies)
  }
  return { companies: companies(records, postalCode), partial: pages > MOST_PAGES }
}
