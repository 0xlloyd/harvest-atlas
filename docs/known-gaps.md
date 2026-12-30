# Known gaps and judgement calls

What the research was unsure of. Each item is a good first issue.

## Licences to confirm before wide reuse

Most sources state no licence (`unknown`). The data takes only month ranges (facts), cross-checked across sources, but these are worth confirming or replacing with openly licensed sources:

- **FR:** ADEME Impact CO2. The month data lives in the MIT-licensed `incubateur-ademe/impactco2` repo, but the impactco2.fr legal notice allows only non-commercial reuse with credit. Ask ADEME, or rely on the MIT repo.
- **GB:** New Covent Garden Market calendar (the main UK source).
- **IE:** Bord Bia and the EPA Stop Food Waste calendar.
- **US:** the state agriculture department charts. USDA SNAP-Ed is public domain.
- **AU:** every source except the Tasmanian calendar, which is all-rights-reserved and used only for low-confidence entries.
- **EUFIC's European map** is proprietary. It is used only to check other sources (ids ending `peak-season-eufic`), and an entry was kept only where a separate source nearly agreed with it. No value comes from it alone.
- **CL and AR** rest on Trackberry, which is all rights reserved and partly its own estimates, so every entry is `low`. Replace them first.

## Precision

- **Many European countries** (AT, BG, CY, CZ, EE, FI, HR, HU, LT, LU, LV, MT, RO, SE, SK and others) lean on the European Commission's calendar, which works by climate zone and season, not by country and month. Expect the edges of a season to be a few weeks out.
- **Big countries with one national calendar** (AR, BR, CN, ID, IN, MX, RU, TR, ZA) hide large differences between their regions. They need regional files.
- **Canada** has only Ontario.

- **AU national** comes from season-level guides (summer = Dec–Feb, and so on), so it is accurate only to the season even where marked `high`. AU-WA lists many vegetables as peak all year.
- **US national** is a broad average from USDA SNAP-Ed and is all `low`. Prefer the state files.
- **GB-SCT, AU-VIC and AU-TAS** rest on one proprietary or old source each, so they are all `low`.
- **Peak months** exist only where a source marks them: GB, IE (Bord Bia's "in season" read as peak), FR-974, US-CA, US-WA and AU-WA.

## Mapping decisions

- `cabbage` merges savoy, spring green and winter white. `potato` merges new and maincrop. `apple` merges all varieties.
- FR: ADEME's "Céleri" is mapped to celeriac and "Courge" to butternut squash.
- US: muscadine is filed under `grape`, with a note.
- Storage months were inferred from "available after harvest" for some US states (VA, CA and NC apples; MI potatoes and onions). Each has a note.
- Greenhouse and polytunnel crops (tomato, pepper, aubergine, cucumber, some strawberries) are noted where the source implies them.

## Produce to add next

Suggested by the sources: mushroom, purple-sprouting-broccoli, marrow, pak-choi, mangetout, spring-greens, samphire, damson, cobnut, horseradish, salsify, lambs-lettuce, chestnut, walnut, hazelnut, mirabelle, collard-greens, muscadine, pecan, honeydew, peanut, custard-apple, tangelo, choko.

## Countries with only a few crops

A low count here means few sources, not a short harvest: Morocco (4), Uzbekistan (4), Sri Lanka (5), Uganda (5), Vietnam (5), Estonia (6), Israel (6), Latvia (6), Peru (6), Argentina (7), India (7), Malaysia (7), Bangladesh (8), Czechia (8), Thailand (8), Finland (9), Kenya (9), Laos (9), Mexico (9), Sweden (9), Chile (10), South Korea (10), Hungary (11), Saudi Arabia (11), Slovakia (11).

## Places with no calendar yet

Nothing is included yet for most of Africa, Central Asia, Central America and the Caribbean, much of the Middle East, Norway, Iceland, Ukraine, the western Balkans, Nepal, Myanmar, Venezuela, Ecuador, Bolivia, Paraguay, Uruguay and the Pacific islands. Some have calendars published only as pictures, which could not be read reliably. They are left out, not guessed.

US: 39 states. AU: NSW, QLD, SA, NT, ACT. FR: every mainland region (no regional calendars found). GB: England, Wales and Northern Ireland (the national file covers them).
