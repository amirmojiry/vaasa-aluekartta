import { markRaw, type Component } from 'vue'
import { Bike, Bus, Car, Footprints } from '@lucide/vue'

import ScooterIcon from '@/components/ui/ScooterIcon.vue'
import type { TravelMode } from '@/services/travel'

export const TRAVEL_ICONS: Record<TravelMode, Component> = {
  walk: Footprints,
  bike: Bike,
  scooter: markRaw(ScooterIcon),
  transit: Bus,
  car: Car,
}
