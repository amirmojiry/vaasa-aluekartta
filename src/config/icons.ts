/** One icon set (Lucide, ISC) with one meaning per icon across the site. */
import {
  Baby,
  Bookmark,
  Bus,
  ChartColumn,
  Coffee,
  Dumbbell,
  House,
  Landmark,
  Languages,
  Library,
  Map,
  Pill,
  Plane,
  School,
  Search,
  ShoppingCart,
  Sparkles,
  Stethoscope,
  Store,
  TrainFront,
  Trees,
  Users,
  Vote,
} from '@lucide/vue'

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

export const SECTION_ICONS = {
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
