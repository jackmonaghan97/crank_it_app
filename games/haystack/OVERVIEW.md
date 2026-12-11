# Haystack: overview

**What it is:** a geography deduction game. The computer secretly picks a country; the player has 8 turns to find it.
Each turn is either a yes or no question ("Fewer than 10 million people?", "Is it in Africa?", "Do they drive on the
left?") or a guess. A wrong guess rules that country out and uses the turn. After 8 turns there is one last guess.
Lives at `/haystack/`.

## One mini-game: Find the Needle (`#needle`, daily at `#daily`)

- **Pool:** the 177 countries in Yearth's data with every figure the questions use (countries missing income,
  internet or infant-death figures are left out, so every answer is a real yes or no). The landing page and the
  "countries left" counter read the size from the data.
- **Questions (42):** continent (6), population (6 thresholds), area (4), income per person (4), life expectancy (4),
  babies per woman (4), internet use (4), infant deaths (4), official language (English, French, Spanish, Arabic,
  Portuguese) and driving side. All figures are the World Bank 2024 snapshot (`SC.SNAP_YEAR`). Each question can be
  asked once. A perfect player isolates any country in 7 or 8 questions; a few pairs (Estonia and Latvia, for one)
  can't be split by any question, which is what guesses are for.
- **Scoring:** 1,000 for finding it plus 100 for every turn left, so 1,700 at most (a lucky first guess). 0 for a
  loss. Win/lose end screen (`mode: 'match'`); a win earns the "Beat the machine" badge.
- **Daily puzzle:** id `haystack` in `games/shared/daily.js`. The secret is dealt with `ARCADE.deal` (one a day, each
  country back only after the rest of the pool, about every 6 months). Progress is saved after every turn. Share grid:
  🟨 question, 🟥 wrong guess, 🟩 found it, ⬜ turn not needed.
- **Shortlist:** players can open the list of countries still possible; the guess screen lists only those, with search.

## Data

No data of its own. The page loads `/yearth/data.js` (figures, languages, driving side, flags) and
`/yearth/continents.js` from the Yearth folder, so a Yearth data refresh updates Haystack too (and re-deals its
daily puzzles from that day, like any data change). `tools/daily-check/check.mjs` loads the same files.

## Files

- `game/index.html`: page, CSS, landing, router, helpers (`HS.*`)
- `game/games/needle.js`: the game, question list (`HS.CATS`), daily deal (`HS.needleDaily`)
- `game/rules.js`: How to play text (also used by the build's game guide); guide text in `guides.json`
- `game/shared/`: copies of `games/shared/` (run `sh games/shared/sync.sh`)
