# Crank It Games

Quick browser games built on real, sourced data. Each game is a static site (plain HTML and JavaScript, no build step) in `games/<name>/game/`, with the scripts that build its data in `games/<name>/data-tools/`.

| Folder | What it is |
|---|---|
| `games/home/` | The landing page |
| `games/yearth/` | Yearth: five games built on World Bank statistics, flags and history |
| `games/bullpit/` | Bullpit: games built on company and market data (SEC EDGAR) |
| `games/popularsearch/` | Popularity Contest: games built on Google Trends search interest |
| `games/haystack/` | Haystack: find the secret country in 8 yes or no questions. Reuses Yearth's country data (`/yearth/data.js`), so it has no data of its own |
| `games/dashboard/` | Dashboard page |
| `games/site/` | Site-wide pages and scripts copied to the site root: `/privacy/`, `/terms/` (terms of use), `/credits/` (data sources and licences) and `home.js` (the "Back to Crank it!" bar on every page but the home page, which asks before quitting a game in progress) |
| `archive/` | Shelved games kept for later, not published (Versed). See `archive/README.md` for how to relaunch one |
| `games/shared/` | The shared end screen, rules screen and ad slot (`ads.js`). Edit them here, then run `sh games/shared/sync.sh` to copy them into every game. |

Each game folder's `OVERVIEW.md` describes it in more detail.

## Daily puzzles, streaks and sharing

Each game has one daily puzzle at `#daily` (for example `/yearth/#daily`): Yearth's Data Rewind, Stock Jock's Ghost Chart, Popularity Contest's Search Off and Haystack's Find the Needle. The list is `ARCADE.DAILY` in `games/shared/daily.js`.

- The puzzle is picked from the date, so everyone gets the same one on the same calendar date. It resets at each player's own midnight, like Wordle. Puzzle #1 was 3 Dec 2026.
- Rounds are dealt like a shuffled deck (`ARCADE.deal` in `games/shared/daily.js`): a round only comes back once the rest of its pool has been used, no round (and no Yearth country or Popularity Contest term) is used two days in a row, and a whole puzzle never repeats. How often a round comes back depends on the pool: Data Rewind has 31 rounds (about every 6 days), Ghost Chart 98 companies (about every 20 days), Search Off 125 matchups (about every 16 days), Find the Needle one secret country a day from 177 (each comes back about every 6 months).
- `node tools/daily-check/check.mjs` checks the next three years of puzzles for every game. The build runs it, so a deploy stops if a change breaks it.
- Changing a game's data (adding rounds, a data refresh) re-deals the puzzles from that day on, including today's for anyone halfway through it. Deploy data changes overnight if you can.
- If midnight passes while a daily is open, the next answer isn't saved; the page reloads with the new day's puzzle.
- One attempt a day: progress is saved after every answer (localStorage), so reloading carries on instead of restarting.
- Streaks ("🔥 5 days in a row"), today's result and the best streak are saved in the player's browser only.
- The end screen shows the emoji grid, the streak, a live countdown to the next puzzle, yesterday's answers with a fun fact, and "Share my result" (the phone's share sheet, or copy on a computer). Share text has no answers in it.
- The home page's game boards each show today's puzzle with a one-tap button (and a link to all of that game's mini-games underneath). On each game's landing page the daily's own mini-game card carries a "Daily #N" tag and opens today's puzzle, with a "Free play" link for the ordinary game (`ARCADE.dailyCab` in `games/shared/daily.js`); Haystack, with one mini-game, keeps a separate daily card. The game nav has a Daily entry, and other end screens point to today's daily until it's done.
- How to play shows on the first visit to each mini-game only (remembered in `arcade_rules_seen`); after that a "How to play" button at the top opens it any time.

## Rewards: combos, near misses, stars and badges

`games/shared/rewards.js` (synced into each game like the other shared files, and copied to `/rewards.js` for the home page) adds:

- **Answer feedback**: a green glow and floating points on a right answer, a short shake on a wrong one, an amber glow and a "So close!" line on a near miss. No sound or vibration. Nothing moves under reduced motion.
- **Combos** in every mini-game: each right answer in a row multiplies its points by ×1.25, ×1.5, ×1.75, up to ×2 at five. The score bar shows "🔥 3 in a row ×1.5". Each game's maximum (`ARCADE.comboMax`) includes a full combo, so scores are higher than before this change.
- **End screen**: the score counts up, and the finish earns 1 to 3 stars (30%, 55% and 80% of the maximum). The best stars per mini-game show on each game's cards and the home page.
- **Streaks**: milestones at 3, 7, 14, 30, 50, 100, 200 and 365 days. Every 7 days in a row earns a streak freeze (up to 2 banked) that covers one missed day.
- **Badges** (`ARCADE.BADGES`): unlocked with a callout during play and listed on the end screen. The home page's "Your trophy shelf" (`#badges`) shows the next three badges to earn, stars and streaks per game once something has been played, and every badge under "See all". It only fills in on the live site, where the home page and games share one browser storage.

## Run locally

```
cd games/yearth/game
python -m http.server 8000
```

Then open http://localhost:8000. Haystack loads Yearth's data from `/yearth/data.js`, so run it from a build instead (see Deploy below).

## Quality checks (every pull request)

GitHub runs these on every pull request (`.github/workflows/checks.yml`). Don't merge until **All checks passed** is green.

- **Code quality:** `npm run lint` (ESLint) looks for real mistakes in the scripts and in each page's `<script>` blocks: undefined names, typos, unused variables, unreachable code. Config in `eslint.config.mjs`.
- **Build:** `node build.mjs`, which also runs the daily puzzle check.
- **GDPR scan:** `node tools/quality/gdpr-scan.mjs` checks the built site for analytics and trackers, and fails if a page loads anything from an outside host that isn't on its allow-list. Adding a host there means naming it in the privacy policy too, and loading it only after consent.
- **Whole-site check:** `node tools/quality/site-check.mjs` checks the entire built site on every change, not just what changed: every internal link, script, image and font on every page points to something real, `#section` links land, every page is reachable from the home page and in the sitemap, and redirects go somewhere. It also checks that each game's name from `site-names.json` is used in its page title, link preview, guide, home card, About, Credits, daily puzzle, end screens and feedback form; that no retired name is left anywhere; that each daily puzzle's title matches the mini-game it opens; and that every game's copy of `games/shared/` is up to date. **To rename a game,** change it in `site-names.json`, add the old name to `retired`, and the check lists every place still to change.
- **AI review:** `.github/workflows/ai-review.yml` has Claude read each pull request in the context of the whole site and comment on knock-on effects the checks can't see (old names in sentences, guides that no longer match the rules, privacy text that no longer matches). It only comments. It needs a `CLAUDE_CODE_OAUTH_TOKEN` (your Claude subscription, from `claude setup-token`) or `ANTHROPIC_API_KEY` repository secret, and skips itself without one.
- **Browsers and devices:** `npm test` (Playwright) opens every page, starts every mini-game and daily puzzle and plays a few turns in desktop Chrome, Edge, Firefox and Safari (WebKit), on an iPad, an iPhone and an Android phone. It fails on script errors, missing files, sideways scrolling, text squeezed into a narrow column, or a game guide that isn't under the game at full width.
- **GDPR in the browser:** the same run checks that, before any consent choice, no page sets a cookie, stores anything that looks like a visitor ID, or contacts any outside host other than Google's AdSense loader and consent message (`PRE_CONSENT_HOSTS` in `tests/helpers.mjs`).

Run them yourself with `npm ci`, `npx playwright install`, then `npm run lint` and `npm test` (add `--project desktop-safari` for one browser). `npm run test:live` runs the browser checks against crankit-game.com.

A plain-English list of every check, what it costs and how to switch each on or off is in `docs/QUALITY-CHECKS.md`.

Every Monday at 07:00 UTC, `.github/workflows/weekly-live-check.yml` runs the same checks against the live site and opens a GitHub issue if anything fails. You can also start it by hand from the Actions tab.

## Deploy (Cloudflare)

Pushing to `main` deploys the site. Cloudflare runs `npx wrangler deploy`, which runs `node build.mjs` and then uploads `dist/` (see `wrangler.jsonc`). The build:

- puts the home page at `/` and each game at `/yearth/`, `/stock-jock/`, `/popularity-contest/` and `/haystack/`
- rewrites links to the games' claude.ai artifact versions to those paths. Add new games to `GAMES` and `LINKS` in `build.mjs`
- leaves out the internal dashboard, the `data-tools` folders and `archive/`

To check a build locally: `node build.mjs`, then `cd dist` and `python -m http.server 8000`.

## Ads (Google AdSense)

Ads are off until `site.config.json` has your AdSense publisher ID. Then the build adds the AdSense script to every page, writes `/ads.txt`, and shows a display ad in two places only: on the home page between the games list and About us, and on each game's end screen under "Keep playing". Nothing shows during play.

1. Put your publisher ID (`ca-pub-` and 16 digits) in `adsenseClient`. That alone lets AdSense verify the site.
2. Once the site is approved, create two display ad units in AdSense (Ads > By ad unit) and put their IDs in `adSlots.home` and `adSlots.end`.
3. The EU/UK/Swiss consent banner is AdSense's own: turn on Privacy & messaging > European regulations in AdSense. No code needed.

Local copies and the claude.ai artifact versions never load ads.

## Privacy (GDPR)

- Consent: AdSense's own consent message (Privacy & messaging > European regulations, set up in AdSense) asks EEA, UK and Swiss visitors before any ad cookies. `games/site/legal.js` adds "Privacy policy" and "Cookie settings" links to every page; Cookie settings reopens that message.
- Fonts are self-hosted in `games/site/fonts/`; the build swaps out Google Fonts links and fails if any page still loads them. To add a font, put its CSS and files there and add it to `FONTS` in `build.mjs`.
- The privacy policy is `games/site/privacy/index.html`. Its controller name and contact email come from `owner` and `contactEmail` in `site.config.json` `feedbackEmail` is where the home page feedback form sends (it falls back to `contactEmail`).

## Google search and link previews

Each page's `<title>` and `<meta name="description">` (in its own `index.html`) are what Google shows in results, and the `og:` tags are what WhatsApp, iMessage, X and others show when someone shares a link. Keep titles under about 60 characters and descriptions under about 155.

Put the live address in `siteUrl` in `site.config.json` (like `https://crankit-game.com`). The build then adds each page's canonical link and the share image (`games/site/share.png`, 1200x630), and writes `/sitemap.xml`. `/robots.txt` is always written. Add new public pages to `PAGES` in `build.mjs` so they go in the sitemap.

Each game page also gets a plain-HTML "About <game>" guide under the game (intro, how to play each mini-game, data sources, tips), so the page has real readable content before any script runs; Google AdSense rejects sites it sees as thin. The how-to-play steps come from each game's `rules.js`; the rest is in `guides.json`. The guide hides while a mini-game is open. `/about/` and `/contact/` live in `games/site/`. Once live, submit the sitemap in Google Search Console.

`games/site/googlecea050c845999dd8.html` is the Google Search Console ownership file (served at `/googlecea050c845999dd8.html`). Never delete or edit it, or Google stops treating the site as verified.

## Credits and terms

- `/credits/` (`games/site/credits/index.html`) lists every data source and font with its licence. When a game gets a new data source, add it there as well as on the game page.
- `/terms/` (`games/site/terms/index.html`) is the short terms of use. Like the privacy page, `{{OWNER}}` and `{{CONTACT}}` are filled in from `site.config.json` by the build.
- `legal.js` adds Terms of use, Credits, Privacy policy and Cookie settings links to every page.
