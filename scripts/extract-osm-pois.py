"""Pull the tagged places inside some bounding boxes out of an OpenStreetMap extract.

Usage: python3 extract-osm-pois.py finland.osm.pbf boxes.json output.json
boxes.json is {name: [minLon, minLat, maxLon, maxLat]}; the output is
{name: [element, ...]} with elements shaped like Overpass "out center" results.
Needs `pip install osmium`. Which tags matter is decided by scripts/lib/osm-pois.mjs.
"""

import json
import sys

import osmium

KEYS = ('tourism', 'shop', 'amenity', 'healthcare', 'railway', 'aeroway',
        'highway', 'public_transport', 'leisure')


class Places(osmium.SimpleHandler):
    def __init__(self, boxes):
        super().__init__()
        self.boxes = boxes
        self.found = {name: [] for name in boxes}

    def add(self, kind, identifier, tags, lon, lat):
        for name, (west, south, east, north) in self.boxes.items():
            if west <= lon <= east and south <= lat <= north:
                self.found[name].append(
                    {'type': kind, 'id': identifier, 'lon': round(lon, 7),
                     'lat': round(lat, 7), 'tags': {tag.k: tag.v for tag in tags}})

    def centre(self, kind, identifier, tags, nodes):
        points = [(node.lon, node.lat) for node in nodes if node.location.valid()]
        if points:
            lons, lats = zip(*points)
            self.add(kind, identifier, tags,
                     (min(lons) + max(lons)) / 2, (min(lats) + max(lats)) / 2)

    @staticmethod
    def relevant(tags):
        # Of the roads and paths only bus stops are places; the rest would swamp the output.
        return any(key in tags and (key != 'highway' or tags[key] == 'bus_stop') for key in KEYS)

    def node(self, node):
        if self.relevant(node.tags):
            self.add('node', node.id, node.tags, node.location.lon, node.location.lat)

    def way(self, way):
        if self.relevant(way.tags):
            self.centre('way', way.id, way.tags, way.nodes)

    def area(self, area):
        # Closed ways arrive in way() already; only multipolygon relations are new here.
        if not area.from_way() and self.relevant(area.tags):
            self.centre('relation', area.orig_id(), area.tags,
                        [node for ring in area.outer_rings() for node in ring])


def main():
    source, boxes, output = sys.argv[1:4]
    with open(boxes, encoding='utf-8') as file:
        handler = Places(json.load(file))
    # Filtering in C++ keeps the tens of millions of untagged nodes out of Python.
    handler.apply_file(source, locations=True, filters=[osmium.filter.KeyFilter(*KEYS)])
    with open(output, 'w', encoding='utf-8') as file:
        json.dump(handler.found, file, ensure_ascii=False)


if __name__ == '__main__':
    main()
