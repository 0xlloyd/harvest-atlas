# Harvest Atlas

When fruit and vegetables are grown locally, by country and region, with a source for every season.

- **111 kinds of produce**, named in British, American and Australian English and in French.
- **Peak, available and storage months.** "Apples: peak September–October, from storage until March."
- **Regions, not just countries.** Florida isn't Maine. A region's own calendar overrides its country's; anything it doesn't cover falls back to the country.
- **Every entry is sourced**, with a confidence level: `high` when independent sources agree, `medium` for one good source, `low` otherwise.
- **Open:** data under CC BY 4.0, code under MIT.

67 countries so far. Depth varies a lot: some have fifty crops, some only four. More are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md) and the [known gaps](docs/known-gaps.md).

- **Europe:** Austria, Belgium, Bulgaria, Croatia, Cyprus, Czechia, Denmark, Estonia, Finland, France, Germany, Greece, Hungary, Ireland, Italy, Latvia, Lithuania, Luxembourg, Malta, Netherlands, Poland, Portugal, Romania, Russia, Slovakia, Spain, Sweden, Switzerland, United Kingdom
- **Asia:** Bangladesh, Cambodia, China, Georgia, India, Indonesia, Iran, Israel, Japan, Laos, Malaysia, Pakistan, Philippines, Saudi Arabia, South Korea, Sri Lanka, Taiwan, Thailand, Türkiye, Uzbekistan, Vietnam
- **Africa:** Egypt, Ghana, Kenya, Morocco, Nigeria, South Africa, Uganda
- **North America:** Canada (Ontario only), Mexico, United States
- **South America:** Argentina, Brazil, Chile, Colombia, Peru
- **Oceania:** Australia, New Zealand

## Use the data

```sh
npm install harvest-atlas
```

```ts
import { inSeason, seasonOf, nameOf, findProduce } from 'harvest-atlas';

inSeason('GB', 6); // [{ produce: { id: 'asparagus', … }, level: 'peak', confidence: 'high', region: 'GB', … }, …]
seasonOf('courgette', 'US-CA'); // { peak: [...], available: [...], sources: [...], region: 'US-CA' }
nameOf('courgette', 'en-US'); // 'zucchini'
findProduce('capsicum'); // [{ id: 'pepper', … }]
```

The raw bundle is at `harvest-atlas/data.json`, and the source files are plain JSON in [`data/`](data), described by the JSON Schemas in [`schema/`](schema).

## See the world

[`packages/harvest-atlas-world`](packages/harvest-atlas-world) is an animated globe over the same data. Play the year and watch crops come and go, land in a region to see what is growing there, or follow one crop around the world.

```sh
pnpm install && pnpm build
pnpm --filter harvest-atlas-world dev
```

`pnpm build` writes it to one self-contained file, `packages/harvest-atlas-world/dist/index.html`, which works on any static host and makes no network calls.

## Ask an agent

`harvest-atlas-mcp` is a [Model Context Protocol](https://modelcontextprotocol.io) server, so Claude, ChatGPT and other agents can answer "what's in season here?" from this data. It runs on your machine, stores nothing, and makes no network calls.

```json
{
  "mcpServers": {
    "harvest-atlas": { "command": "npx", "args": ["-y", "harvest-atlas-mcp"] }
  }
}
```

| Tool             | What it does                                                             |
| ---------------- | ------------------------------------------------------------------------ |
| `in_season`      | What's in season in a region this month (or any month), peak first       |
| `produce_season` | One fruit or vegetable's months in a region, with confidence and sources |
| `search_produce` | Find produce by any name: "eggplant", "aubergine", "fraises"             |
| `list_regions`   | Region codes, and which have their own data                              |
| `find_producers` | Farms, markets and farm shops in a region                                |

## The data

```
data/
  produce.json            ids, categories and names by locale
  regions.json            ISO 3166 countries and subdivisions
  sources/<CC>.json       every source we cite, with its licence
  seasons/<CC>.json       a country's calendar
  seasons/<CC>/<code>.json  a region's own calendar, where its sources differ
  producers/…             local producers and markets (opt-in, see docs/producers.md)
```

A season entry:

```json
{
  "produce": "apple",
  "peak": [9, 10],
  "available": [8, 11],
  "storage": [12, 1, 2, 3],
  "sources": ["ie-bordbia-best-in-season", "ie-epa-stopfoodwaste-calendar"],
  "confidence": "high"
}
```

Seasons describe local growing only. Imports don't count, and greenhouse crops are noted where a source says so. Seasons vary with the weather and the farm; treat months as a guide.

## Licence

Code: MIT. Data: CC BY 4.0, and producer listings ODbL. Details in [DATA-LICENSE.md](DATA-LICENSE.md).

Harvest Atlas started as the season data behind [Chocolate](https://chocol.app), a recipe app for couples.
