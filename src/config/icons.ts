/** One icon set (Lucide, ISC) with one meaning per icon across the site. */
import {
  Baby,
  BedDouble,
  BookOpen,
  Bookmark,
  Briefcase,
  Building2,
  Bus,
  ChartColumn,
  CircleUser,
  Coffee,
  Euro,
  GraduationCap,
  Globe,
  Dumbbell,
  House,
  Landmark,
  Languages,
  Library,
  Map,
  Pill,
  Plane,
  KeyRound,
  Ruler,
  School,
  Search,
  ShoppingCart,
  Sparkles,
  Stethoscope,
  Store,
  TrainFront,
  Trees,
  User,
  UserSearch,
  Users,
  Vote,
  Tag,
} from '@lucide/vue'

import type { InsightMetric } from '@/addressI18n'
import type { PlaceKind } from '@/services/addressInsights'

export const PLACE_ICONS: Record<PlaceKind | 'centre', typeof Bus> = {
  grocery: ShoppingCart,
  bus: Bus,
  daycare: Baby,
  school: School,
  pharmacy: Pill,
  health: Stethoscope,
  park: Trees,
  sports: Dumbbell,
  library: Library,
  cafe: Coffee,
  train: TrainFront,
  airport: Plane,
  centre: Landmark,
}

export const METRIC_ICONS: Record<InsightMetric, typeof Bus> = {
  income: Euro,
  students: GraduationCap,
  unemployed: UserSearch,
  employed: Briefcase,
  population: Users,
  mean_age: CircleUser,
  children_share: Baby,
  seniors_share: User,
  single_household_share: User,
  family_household_share: Users,
  rented_share: KeyRound,
  flat_share: Building2,
  dwelling_size: Ruler,
  'language-finnish': Languages,
  'language-swedish': Languages,
  'language-other': Globe,
}

/** For the municipality figures shown as pictograms. */
export const FIGURE_ICONS: Record<string, typeof Bus> = {
  children_share: Baby,
  working_age_share: User,
  seniors_share: User,
  swedish_share: User,
  foreign_citizen_share: Globe,
  detached_share: House,
  rented_share: KeyRound,
  secondary_education_share: BookOpen,
  tertiary_education_share: GraduationCap,
  employment_rate: Briefcase,
  unemployment_rate: UserSearch,
  pensioner_share: BedDouble,
}

export const SECTION_ICONS = {
  companies: Briefcase,
  building: Building2,
  prices: Tag,
  highlights: Sparkles,
  daily: Store,
  residents: Users,
  homes: House,
  languages: Languages,
  elections: Vote,
  map: Map,
} as const

export const NAV_ICONS = {
  home: Search,
  map: Map,
  statistics: ChartColumn,
  elections: Vote,
  saved: Bookmark,
} as const
