# Yearth data tools

Rebuilds `game/data.js` for every country (195: the UN members plus Palestine and Kosovo) from free, keyless APIs. The game stays a static site: this script runs once and writes a file; nothing calls an API while people play.

```
node fetch-events.mjs --by-languages       # Era Stack events -> events.json (run first, ~10 min)
node fetch-data.mjs                         # writes out/data.js; the live game is not touched
node fetch-data.mjs --out ../game/data.js   # replaces the live data
node fetch-data.mjs --year 2024             # pin the snapshot year (default: latest year with 85% coverage)
```

Needs Node 18+. No install, no API keys. Behind a corporate proxy, run it with `NODE_USE_ENV_PROXY=1`.

| File | What it is |
|---|---|
| `fetch-data.mjs` | The builder. World Bank Indicators API for every number (1960 to now), the open mledoze/countries list (on GitHub) for names and languages, Wikidata for driving side. |
| `fetch-events.mjs` | Era Stack events from Wikidata: wars, revolutions, treaties, disasters, Olympics and World Cups hosted, landmark openings, plus UN/EU/NATO/euro milestones. Keeps an event only if its Wikipedia article exists in 12+ languages (`--by-languages`), or has 50,000+ English Wikipedia views a year (default; Wikimedia rate-limits this heavily on shared networks). Clues are written from templates and Wikidata's short descriptions, with years stripped. Writes `events.json` and `events-review.tsv` (every clue with its source article, for checking). |
| `extra-stats.mjs` | The 15 extra Data Duel stats (World Bank, ILOSTAT, FAOSTAT, Eurostat, Wikipedia tables). Called by `fetch-data.mjs`; needs the `unzip` command for the FAOSTAT bulk file. Definitions and formats are in `static-extra.js`. |
| `curated.json` | Hand-written content the APIs don't supply well: names and facts for the original 36, independence facts, Era Stack events, look-alike flags, hand-picked Rewind rounds, extra countries (Palestine, Kosovo). Edit this, not data.js. `EVENT_DROP` removes a generated clue (`"ISO:clue title"`); `EVENT_SKIP` gives a country no generated events (Israel and Palestine for now, to avoid a one-sided selection). |
| `static-head.js`, `static-overlap.js` | Helper code copied verbatim into data.js. |

Data Rewind gets the hand-picked rounds plus one automatic round per country over 1 million people. Countries with a missing stat still appear; each game skips that stat for them. The script stops with an error if fewer than 150 countries match, which usually means an API changed.

Licenses: World Bank data CC BY 4.0; mledoze/countries ODbL 1.0; Wikidata CC0. REST Countries is not used: since late 2026 it needs an account and API key. Keep the attribution lines in the generated file's header.

## Jet Lap map (`jetlap-map.mjs`)

Writes `game/jetlap-map.js`: one SVG path per country (the 195 above plus Vatican City) in a Natural Earth projection, each continent's view box, and the border-to-border distance between every pair of countries (0 km for neighbours), for Jet Lap's flight bonus. Unlike the other tools it needs a few npm modules, installed without touching package.json:

```
npm i --no-save world-atlas@2 topojson-client@3 topojson-simplify@3 d3-geo@3 i18n-iso-countries@7
node games/yearth/data-tools/jetlap-map.mjs
```

Borders: Natural Earth 1:50m (public domain) via world-atlas (ISC). Somaliland is drawn as part of Somalia and Northern Cyprus as part of Cyprus; Tuvalu, too small for the 1:50m data, is a point. Other land (Greenland, Western Sahara, overseas territories) is drawn grey and is not in the game.
