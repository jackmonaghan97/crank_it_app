# Yearth data tools

Rebuilds `game/data.js` for every country (195: the UN members plus Palestine and Kosovo) from free, keyless APIs. The game stays a static site: this script runs once and writes a file; nothing calls an API while people play.

```
node fetch-data.mjs                         # writes out/data.js; the live game is not touched
node fetch-data.mjs --out ../game/data.js   # replaces the live data
node fetch-data.mjs --year 2024             # pin the snapshot year (default: latest year with 85% coverage)
```

Needs Node 18+. No install, no API keys. Behind a corporate proxy, run it with `NODE_USE_ENV_PROXY=1`.

| File | What it is |
|---|---|
| `fetch-data.mjs` | The builder. World Bank Indicators API for every number (1960 to now), the open mledoze/countries list (on GitHub) for names and languages, Wikidata for driving side. |
| `curated.json` | Hand-written content the APIs don't supply well: names and facts for the original 36, independence facts, Era Stack events, look-alike flags, hand-picked Rewind rounds, extra countries (Palestine, Kosovo). Edit this, not data.js. |
| `static-head.js`, `static-overlap.js` | Helper code copied verbatim into data.js. |

Data Rewind gets the hand-picked rounds plus one automatic round per country over 1 million people. Countries with a missing stat still appear; each game skips that stat for them. The script stops with an error if fewer than 150 countries match, which usually means an API changed.

Licenses: World Bank data CC BY 4.0; mledoze/countries ODbL 1.0; Wikidata CC0. REST Countries is not used: since late 2026 it needs an account and API key. Keep the attribution lines in the generated file's header.
