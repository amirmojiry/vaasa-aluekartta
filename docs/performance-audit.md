# Performance audit

Baseline generated 2026-12-25 from a production build after refreshing the local OSM boundary snapshots. Budgets are conservative regression guards, not claims about network transfer size after HTTP compression.

| Measure           | Current build |     Budget |
| ----------------- | ------------: | ---------: |
| JavaScript        |     495.2 KiB |  800.0 KiB |
| CSS               |      63.0 KiB |  250.0 KiB |
| Largest data file |      2.45 MiB |   5.00 MiB |
| All data files    |     58.86 MiB | 100.00 MiB |
| Full dist         |     59.62 MiB | 105.00 MiB |

Largest data file: `dist/data/municipalities/091-pois.geojson`.

The audit is run in CI and during GitHub Pages deployment via `npm run performance:check`. The deployment run is the authoritative map-data check because it regenerates current boundary snapshots before building.
