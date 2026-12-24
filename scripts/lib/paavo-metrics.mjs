/** Field names and clean-up rules of Paavo features, shared by the snapshot scripts. */

function numberOrNull(value) {
  if (value === null || value === undefined || value === '' || value === '..' || value === '...') {
    return null
  }
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

function propertyNumber(properties, keys) {
  for (const key of keys) {
    const value = numberOrNull(properties[key])
    if (value !== null) return value
  }
  return null
}

export function postalCode(properties) {
  for (const value of [
    properties.postinumeroalue,
    properties.postinumero,
    properties.pno,
    properties.posti_alue,
  ]) {
    if (typeof value === 'string' && /^\d{5}$/.test(value)) return value
  }
  return null
}

export function normalizedMetrics(properties) {
  const population = propertyNumber(properties, ['he_vakiy', 'vaesto', 'population'])
  const employed = propertyNumber(properties, ['pt_tyoll', 'tyoll'])
  const unemployed = propertyNumber(properties, ['pt_tyott', 'tyot'])
  const students = propertyNumber(properties, ['pt_opisk', 'opisk'])
  // Paavo WFS: hr_tuy is residents aged 18+ total, hr_ktu is average income, and hr_mtu is median income.
  const averageIncome = propertyNumber(properties, ['hr_ktu', 'hr_tulot', 'tulot'])
  const share = (value) =>
    value === null || population === null || population <= 0 ? null : (value / population) * 100
  return {
    population,
    employed,
    unemployed,
    students,
    average_income: averageIncome,
    employed_share: share(employed),
    unemployed_share: share(unemployed),
    student_share: share(students),
  }
}
