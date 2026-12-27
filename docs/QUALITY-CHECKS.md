# Quality checks for crankit-game.com

This is the full list of checks, in plain English: what each one looks at, why, where it lives, and what it costs.
Use it to decide what to switch on, or as the brief if you ever want someone (or Claude) to change the checks.

## What costs what

| Check | Runs | Uses your Claude plan? | Cost |
|---|---|---|---|
| 1-5 below (lint, build, GDPR scan, whole-site check, browsers) | Automatically on every pull request, on GitHub | **No** | Free: GitHub doesn't charge for Actions on public repositories |
| 6. Weekly live site check | Mondays 07:00 UTC, on GitHub | **No** | Free, same as above |
| 7. AI review of each pull request | Only once you add a Claude key secret | **Yes** | Off now. Uses plan usage (or ~$0.20-$1 per review with an API key) |
| 8. Weekly Claude review | Mondays 08:33 Copenhagen, in this project | **Yes** | **Paused.** Turn back on by asking Claude in the project |

## 1. Code quality (lint)

- **What:** ESLint reads every script and every `<script>` block in the pages and looks for real mistakes: names that don't exist, typos, unused variables, unreachable code, duplicate keys. It does not judge style.
- **Why:** catches a broken game before anyone plays it.
- **Where:** `eslint.config.mjs`. Run with `npm run lint`.

## 2. Build

- **What:** builds the site exactly as Cloudflare does (`node build.mjs`), including the daily puzzle check (no puzzle repeats too soon).
- **Why:** if the build fails, the deploy would fail.

## 3. GDPR scan of the built site

- **What:**
  - No analytics, tracking pixels or ad networks other than Google AdSense anywhere (Google Analytics, Tag Manager, Facebook, Hotjar, Clarity, Plausible, Mixpanel, Google Fonts and more).
  - Every outside website a page loads from is on an allow-list, and the privacy policy names it. Today the list is only Google AdSense.
  - The privacy policy and terms have the owner and contact email filled in, and the privacy page has the Cookie settings link.
- **Why:** you can't add a new third party without the check forcing the privacy policy to be updated too.
- **Where:** `tools/quality/gdpr-scan.mjs` (the allow-list is at the top).

## 4. Whole-site check

Runs on the entire site every time, whatever the change touched.

- **Links and files:** every internal link, script, image and font on every page exists; links to a `#section` land on a real section; every page can be reached from the home page; every page is in the sitemap; redirects go to real pages.
- **Game names:** the names in `site-names.json` must appear in each game's page title, link-preview title, guide, home page card, About page, Credits page, daily puzzle, end screens and feedback form. Retired names (Search Party, Bullpit, Popular Search, Versed) must not appear anywhere.
- **Consistency:** each daily puzzle's title matches the mini-game it opens; each game's copy of the shared files matches the original.
- **To rename a game:** change the name in `site-names.json`, add the old name to `retired`, and the check lists every place still to change.
- **Where:** `tools/quality/site-check.mjs` and `site-names.json`.

## 5. Browsers and devices

- **What:** opens every page, starts every mini-game and daily puzzle and plays a few turns, in desktop Chrome, Edge, Firefox and Safari, on an iPad, an iPhone and an Android phone. Fails on:
  - script errors or files that fail to load
  - sideways scrolling
  - readable text squeezed into a strip narrower than 180px
  - a game guide that isn't under the game at full width
- **Mouse effects:** the home page spotlight follows the mouse on desktop, and is off on touch devices and with reduced motion.
- **GDPR in a real browser:** before any consent choice, no cookies, nothing stored that looks like a visitor ID, and no outside requests except Google's AdSense loader and consent message.
- **Where:** `tests/` and `playwright.config.mjs`. Run with `npm test`.

## 6. Weekly live site check

- **What:** checks 1-5 against the live crankit-game.com every Monday. If anything fails, it opens a GitHub issue.
- **Where:** `.github/workflows/weekly-live-check.yml`. Delete that file to stop it.

## 7. AI review of each pull request (off)

- **What:** Claude reads each pull request against the whole site and comments on knock-on effects the checks can't see. Examples: an old name left in a sentence, a guide that no longer matches the rules, or privacy text that no longer matches what the site does.
- **Turn on:** run `claude setup-token`, then add the result as the repository secret `CLAUDE_CODE_OAUTH_TOKEN` (Settings > Secrets and variables > Actions). Delete the secret to turn it off again.
- **Where:** `.github/workflows/ai-review.yml` (the full review instructions are in that file).

## 8. Weekly Claude review (paused)

- **What:** every Monday, Claude reads the live check's result and the week's merged pull requests, checks them against the three project rules (GDPR, code quality, every device), and posts a short report in the project.
- **Turn on:** ask Claude in the project to resume the "Weekly site quality review" scheduled task.

## Ideas for more checks later

- External links (sources on the credits page) still work.
- Page titles under 60 characters and descriptions under 155 (what Google shows).
- Accessibility: buttons have labels, enough colour contrast (for example with axe-core).
- Page speed budget: pages stay under a set size.
