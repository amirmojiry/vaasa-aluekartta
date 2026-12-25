import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const data = JSON.parse(await readFile(resolve('public/data/housing.json'), 'utf8'))

assert(Object.keys(data.price.postal).length > 500, 'too few postal codes with prices')
assert(Object.keys(data.price.municipality).length > 150, 'too few municipalities with prices')
for (const areas of [data.price.postal, data.price.municipality])
  for (const [code, types] of Object.entries(areas))
    for (const [price] of Object.values(types))
      assert(price > 100 && price < 30_000, `implausible price in ${code}: ${price}`)
for (const [code, rooms] of Object.entries(data.rent.areas))
  for (const rent of Object.values(rooms))
    assert(rent > 3 && rent < 60, `implausible rent in ${code}: ${rent}`)
assert(data.rent.areas.SSS, 'the national rent is missing')
assert(Object.keys(data.rent.regionOf).length >= 308, 'municipalities without a region')

console.log('Housing snapshot validated')
