/** Which OpenStreetMap elements become places on the site, shared by both snapshot scripts. */

function categoryFor(tags) {
  if (tags.shop === 'supermarket') return 'supermarkets'
  if (tags.amenity === 'police') return 'police'
  if (tags.amenity === 'library') return 'libraries'
  if (['university', 'college'].includes(tags.amenity)) return 'universities'
  if (tags.amenity === 'school') return 'schools'
  if (['kindergarten', 'childcare'].includes(tags.amenity)) return 'daycare'
  if (['station', 'halt'].includes(tags.railway)) return 'train-stations'
  if (tags.aeroway === 'aerodrome') return 'airports'
  if (
    tags.highway === 'bus_stop' ||
    tags.amenity === 'bus_station' ||
    (tags.public_transport === 'platform' && tags.bus === 'yes')
  ) {
    return 'bus-stops'
  }
  if (tags.amenity === 'restaurant') return 'restaurants'
  if (tags.amenity === 'cafe') return 'cafes'
  if (['park', 'playground'].includes(tags.leisure)) return 'parks-playgrounds'
  if (
    ['sports_centre', 'fitness_centre', 'stadium', 'swimming_pool', 'pitch'].includes(tags.leisure)
  ) {
    return 'sports'
  }
  if (
    ['convenience', 'mall', 'department_store'].includes(tags.shop) ||
    tags.amenity === 'marketplace'
  ) {
    return 'shopping'
  }
  if (['bank', 'atm'].includes(tags.amenity)) return 'banking'
  if (['post_office', 'parcel_locker'].includes(tags.amenity)) return 'post-services'
  if (['fuel', 'charging_station'].includes(tags.amenity)) return 'fuel-charging'
  if (
    ['hospital', 'clinic', 'doctors', 'pharmacy'].includes(tags.amenity) ||
    ['hospital', 'clinic', 'doctor', 'pharmacy'].includes(tags.healthcare)
  ) {
    return 'healthcare'
  }
  if (
    ['attraction', 'museum', 'gallery', 'viewpoint', 'zoo', 'aquarium', 'theme_park'].includes(
      tags.tourism,
    )
  ) {
    return 'attractions'
  }
  return null
}

function fallbackName(tags) {
  if (tags.amenity === 'atm') return 'Pankkiautomaatti'
  if (tags.amenity === 'bank') return 'Pankki'
  if (tags.amenity === 'post_office') return 'Posti'
  if (tags.amenity === 'parcel_locker') return 'Pakettiautomaatti'
  if (tags.amenity === 'fuel') return 'Huoltoasema'
  if (tags.amenity === 'charging_station') return 'Sähköauton latausasema'
  return undefined
}

function coordinatesFor(element) {
  if (Number.isFinite(element.lon) && Number.isFinite(element.lat)) {
    return [element.lon, element.lat]
  }
  if (Number.isFinite(element.center?.lon) && Number.isFinite(element.center?.lat)) {
    return [element.center.lon, element.center.lat]
  }
  return null
}

function pointInRing([longitude, latitude], ring) {
  let inside = false
  for (
    let index = 0, previous = ring.length - 1;
    index < ring.length;
    previous = index, index += 1
  ) {
    const [currentLongitude, currentLatitude] = ring[index]
    const [previousLongitude, previousLatitude] = ring[previous]
    const intersects =
      currentLatitude > latitude !== previousLatitude > latitude &&
      longitude <
        ((previousLongitude - currentLongitude) * (latitude - currentLatitude)) /
          (previousLatitude - currentLatitude) +
          currentLongitude
    if (intersects) inside = !inside
  }
  return inside
}

export function pointInGeometry(coordinates, geometry) {
  if (geometry?.type === 'Polygon') {
    const [outer, ...holes] = geometry.coordinates ?? []
    return Boolean(
      outer &&
      pointInRing(coordinates, outer) &&
      !holes.some((ring) => pointInRing(coordinates, ring)),
    )
  }
  if (geometry?.type === 'MultiPolygon') {
    return (geometry.coordinates ?? []).some(([outer, ...holes]) =>
      Boolean(
        outer &&
        pointInRing(coordinates, outer) &&
        !holes.some((ring) => pointInRing(coordinates, ring)),
      ),
    )
  }
  return false
}

function addressFor(tags) {
  const street = tags['addr:street']
  const number = tags['addr:housenumber']
  const city = tags['addr:city']
  const streetAddress = [street, number].filter(Boolean).join(' ')
  return [streetAddress, city].filter(Boolean).join(', ') || undefined
}

export function featureFor(element, isInside) {
  const tags = element.tags ?? {}
  const category = categoryFor(tags)
  const coordinates = coordinatesFor(element)
  const name = tags.name || tags.brand || tags.operator || fallbackName(tags)
  if (!category || !coordinates || !name || !isInside(coordinates)) return null

  const properties = {
    id: `${element.type}/${element.id}`,
    category,
    name,
    osmType: element.type,
    osmId: element.id,
  }
  const names = {
    fi: tags['name:fi'],
    sv: tags['name:sv'],
    en: tags['name:en'],
  }
  if (Object.values(names).some(Boolean)) properties.names = names

  const website = tags.website || tags['contact:website']
  if (website) properties.website = website
  if (tags.opening_hours) properties.openingHours = tags.opening_hours
  if (tags.operator) properties.operator = tags.operator
  const address = addressFor(tags)
  if (address) properties.address = address

  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates },
    properties,
  }
}

export function sortFeatures(features) {
  return features.sort((left, right) => {
    const categoryOrder = left.properties.category.localeCompare(right.properties.category)
    if (categoryOrder !== 0) return categoryOrder
    const nameOrder = left.properties.name.localeCompare(right.properties.name, 'fi')
    if (nameOrder !== 0) return nameOrder
    return left.properties.id.localeCompare(right.properties.id)
  })
}
