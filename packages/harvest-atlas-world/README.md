# Harvest Atlas world

An animated globe of what is in season, region by region and month by month. Private to this workspace; it is a page, not a library.

| File                    | What it does                                                               |
| ----------------------- | -------------------------------------------------------------------------- |
| `src/season.ts`         | What to show where and when. Pure functions over `harvest-atlas`, tested   |
| `src/globe.ts`          | The canvas globe: camera, land, sun, weather and the crops that grow on it |
| `src/art.ts`            | A drawing for every crop in the atlas                                      |
| `src/main.ts`           | The page: panel, month picker, links                                       |
| `src/geo.json`          | Generated map outlines and planting spots                                  |
| `scripts/build-geo.mjs` | Regenerates `geo.json`                                                     |

## When the data changes

- **A new crop** needs a drawing in `src/art.ts`. A test fails until it has one.
- **A new country** needs a continent in `src/season.ts`. A test fails until it has one.
- **A new region with a calendar** needs an outline. A test fails until it has one. Download `ne_110m_admin_0_countries`, `ne_50m_admin_0_map_units`, `ne_50m_admin_1_states_provinces` and `ne_10m_admin_0_map_subunits` from [Natural Earth](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson), save them as `.json` in one folder, and run `node scripts/build-geo.mjs <folder>`.
- **Changed months** need nothing.

Every country the atlas knows can be zoomed into. One without a calendar stays pale. Where plants or names would overlap, the ones listed first in `src/main.ts` show and the rest appear as you zoom in.

## What is data and what is decoration

Crop counts, months, confidence and sources come from the atlas. Land colour, snow, weather and where in a region a crop stands are illustration: a carrot in Cornwall does not mean carrots grow only there.

Links: `#us-ca` opens a region and `#crop-fig` follows a crop.

Map outlines are from Natural Earth (public domain). Fonts are Bagel Fat One and Figtree (SIL Open Font License).
