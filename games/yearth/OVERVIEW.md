# Yearth: overview

**What it is:** a browser arcade of five short geography and statistics games, all built on real data (mostly World Bank World Development Indicators). Tagline on the landing page: "Five quick games, all made of real numbers". Each game is about 3 minutes and ends with a score, a personal best and a "Copy my result" share text.

## The five games

| Game | Colour | How it plays | Scoring |
|---|---|---|---|
| **Data Rewind** | blue | See one country's six stats for a hidden year, slide a dial to guess the year. Has a **Daily puzzle** (same set for everyone that day, seeded by date) and Practice mode. Share text uses 🟩🟨🟧🟥 squares. | 5 rounds; 1,000 for exact year, minus 40 per year off, plus 100-pt bonus question |
| **Era Stack** | teal | Four historical events from one country, shuffled; tap them oldest to newest. | 5 countries; 250 per card in place, plus bonus question |
| **Data Duel** | red | Top Trumps-style card battle against the computer with country cards; pick the stat that wins (lower wins for infant deaths). You pick the stat every round; the computer never picks. | 8 rounds, 125 per win |
| **Bullseye** | yellow | Set a range on a slider for a real number (life expectancy, area, population, income…). Narrower correct range scores more, a miss scores 0. | 5 rounds |
| **Impostor** | purple | Four facts about a country (numbers, flag, language, driving side, independence); one is generated fake. Find it. | 5 rounds |

Most games add a **bonus question** after a round (driving side, official language, independence, which country is bigger, or pick the flag), worth +100.

## Tech stack

- Plain static site: **HTML + CSS + vanilla JavaScript**. No framework, no build step, no package.json, no server.
- `index.html`: layout, all CSS, shared helpers (`SC.*`: routing by URL hash, scoring end screen, bonus question, seeded RNG, localStorage best scores) and the landing page.
- `data.js`: all data baked in as JS objects, fetched from the World Bank API on 2 Dec 2026 (database last updated 11 Nov 2026).
  - 36 countries with a 2024 snapshot (population, life expectancy, fertility, infant mortality, GDP per capita, internet use, land area). The year is one setting (`SC.SNAP_YEAR`) that all question text and source lines now read from.
  - 32 Data Rewind rounds (country + year, 1962 to 2024; the guess slider runs 1960 to 2024), events for 11 countries (Era Stack), facts per country (driving side, language, independence), flags as Unicode emoji.
- `games/*.js`: one file per game, each registers `SC.G.<id>`.
- External dependency only: Google Fonts (Sora, Inter, Noto Color Emoji for consistent flags).
- Persistence: best scores and the day's Daily Rewind result in the browser's localStorage. No accounts, no backend.

## How to run

Open `game/index.html` in a browser, or serve the `game/` folder with any static server (for example `npx serve game` or `python3 -m http.server` inside it). Nothing to install or build. It can be hosted as-is on GitHub Pages, Netlify, Cloudflare Pages, etc.

## Current state

- **Playable and fairly polished.** All five games are wired up; all JS files pass a syntax check. Responsive layout, dark mode, keyboard focus styles, reduced-motion support, sources cited in the footer and on each answer.
- **Monetisation is placeholder only:** two 160×600 "Ad space" skyscraper rails (folding to a 728×90 / 320×50 banner on small screens) are dashed boxes, no ad network wired in.
- **Content set is still small:** 36 countries, 32 Rewind rounds, 11 countries with history events.
- No tests, no git history, no analytics, no deployment config, no README.
- Data is a frozen snapshot; `data-tools/fetch-data.mjs` regenerates it for all countries.

## Likely next steps

Pick a host and domain, add a README and git repo, expand countries/rounds (especially for the daily puzzle), decide on ads vs. other revenue, and grow the history events (Era Stack).

## Change log

**2 Dec 2026, update from Claude Code session**
- Data refreshed from 2022 to 2024 figures for all 36 countries; question text, sources and area labels now follow one year setting instead of hard-coded years.
- Data Rewind: 17 new rounds (15 → 32), year range extended to 2024, and the daily puzzle now rolls over at the player's local midnight instead of UTC.
- Fact fixes: Norway's independence now 1905 from Sweden (was 1814 from Denmark), Morocco's now 1956 (was 1944).
- Bug fixes: Bullseye log-scale ranges now snap to the rounded number shown, so what you see is what's scored; Era Stack fallback picks a random set of events rather than always the first four.
- Accessibility: flags in Impostor get a screen-reader label.
- Removed the unused `SC.SERIES` data.
- Files now use Windows (CRLF) line endings.

**2 Dec 2026, all-countries data tools**
- New `data-tools/` folder (outside `game/`): `fetch-data.mjs` rebuilds data.js for 195 countries from the World Bank and REST Countries APIs; hand-written content lives in `curated.json`. Not yet run against the live APIs, so the live data.js is unchanged (still 36 countries).
- Bullseye now only asks about countries whose value fits the slider's range, and never repeats a country in one game (needed for tiny countries; no change with the current 36).

**2 Dec 2026, end screens**
- Every game now finishes on the shared platform end screen (`game/shared/endscreen.js`, canonical copy in `games/shared/`, copy over with `sh games/shared/sync.sh`). Data Duel is a win/lose game ("Congratulations!" or "Try again"); the other four show the personal best and celebrate a new best. `SC.end` passes `mode: 'match'` and `result` for win/lose games.
- Data Duel: the computer's face-down card now says which continent it is from. Continents live in `game/continents.js` (ISO3 to continent for all ~200 countries, not in data.js, so data rebuilds keep it).
