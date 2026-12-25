/** A rough price or rent for a home the reader describes, from the area's average per square metre. */
import type { HomeKind, HousingFigures } from './housing'

export const HOMES = ['flat', 'terraced'] as const
export type Home = (typeof HOMES)[number]
/** 0 is a studio; 2 stands for two or more, as the statistics group them. */
export const BEDROOMS = [0, 1, 2] as const
export type Bedrooms = (typeof BEDROOMS)[number]

export const MIN_SIZE = 10
export const MAX_SIZE = 300

/**
 * Rules that apply to the purchase or lease, not to the area. Checked 2026-12-25:
 * loan cap raised to 95 % for all buyers on 2026-07-01 (FIN-FSA, reviewed quarterly);
 * transfer tax 1.5 % on housing company shares; deposit at most three months' rent.
 */
export const RULES = {
  checked: '2026-12-25',
  maxLoanShare: 0.95,
  transferTax: 0.015,
  maxDepositMonths: 3,
  loanUrl: 'https://www.finanssivalvonta.fi/en/',
  taxUrl: 'https://www.vero.fi/en/individuals/property/transfer-tax/',
  depositUrl: 'https://infofinland.fi/en/housing/rental-home/tenancy-agreement',
} as const

export interface HomeChoice {
  home: Home
  bedrooms: Bedrooms
  size: number
}

export const validSize = (size: number) =>
  Number.isFinite(size) && size >= MIN_SIZE && size <= MAX_SIZE

const BY_ROOMS: Record<Bedrooms, HomeKind> = { 0: 'one', 1: 'two', 2: 'three' }

/** The kinds of home with a published sale price here. */
export function homesForSale(sales: NonNullable<HousingFigures['sales']>): Home[] {
  return HOMES.filter((home) =>
    sales.rows.some((row) =>
      home === 'terraced'
        ? row.kind === 'terraced'
        : ['one', 'two', 'three', 'blocks'].includes(row.kind),
    ),
  )
}

/**
 * The published average that matches. A postal code splits flats by rooms; a whole town
 * does not, so there all its flats answer. Null where nothing matching is published.
 */
export function saleAverage(sales: NonNullable<HousingFigures['sales']>, choice: HomeChoice) {
  const kind: HomeKind =
    choice.home === 'terraced'
      ? 'terraced'
      : sales.scope === 'municipality'
        ? 'blocks'
        : BY_ROOMS[choice.bedrooms]
  return sales.rows.find((row) => row.kind === kind) ?? null
}

/** Rents are published by number of rooms, not by kind of house. */
export function rentAverage(rents: NonNullable<HousingFigures['rents']>, bedrooms: Bedrooms) {
  return rents.rows.find((row) => row.kind === BY_ROOMS[bedrooms]) ?? null
}

export function purchaseCosts(price: number) {
  const deposit = price * (1 - RULES.maxLoanShare)
  const tax = price * RULES.transferTax
  return { deposit, tax, cash: deposit + tax }
}

const STORAGE_KEY = 'vaasa-aluekartta:home-choice'
const DEFAULT: HomeChoice = { home: 'flat', bedrooms: 1, size: 50 }

export function loadChoice(): HomeChoice {
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? '{}',
    ) as Partial<HomeChoice>
    return {
      home: HOMES.find((home) => home === stored.home) ?? DEFAULT.home,
      bedrooms: BEDROOMS.find((count) => count === stored.bedrooms) ?? DEFAULT.bedrooms,
      size: typeof stored.size === 'number' && validSize(stored.size) ? stored.size : DEFAULT.size,
    }
  } catch {
    return { ...DEFAULT }
  }
}

export function storeChoice(choice: HomeChoice): void {
  if (!validSize(choice.size)) return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(choice))
  } catch {
    // The choice then lasts only for this page.
  }
}
