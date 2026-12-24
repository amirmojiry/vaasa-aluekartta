/** Housing, age and household figures from a Paavo feature, for people choosing where to live. */

const SENIOR_AGE_GROUPS = ['he_65_69', 'he_70_74', 'he_75_79', 'he_80_84', 'he_85_']
const CHILD_AGE_GROUPS = ['he_0_2', 'he_3_6', 'he_7_12']

// Paavo marks suppressed values with negative numbers.
function value(properties, key) {
  const raw = properties[key]
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? raw : null
}

function share(properties, partKeys, totalKey) {
  const total = value(properties, totalKey)
  const parts = partKeys.map((key) => value(properties, key))
  if (!total || parts.includes(null)) return null
  return (parts.reduce((sum, part) => sum + part, 0) / total) * 100
}

export function livingMetrics(properties) {
  return {
    mean_age: value(properties, 'he_kika') || null,
    children_share: share(properties, CHILD_AGE_GROUPS, 'he_vakiy'),
    seniors_share: share(properties, SENIOR_AGE_GROUPS, 'he_vakiy'),
    family_household_share: share(properties, ['te_laps'], 'te_taly'),
    single_household_share: share(properties, ['te_yks'], 'te_taly'),
    rented_share: share(properties, ['te_vuok_as'], 'te_taly'),
    dwelling_size: value(properties, 'ra_as_kpa') || null,
    flat_share: share(properties, ['ra_kt_as'], 'ra_asunn'),
  }
}
