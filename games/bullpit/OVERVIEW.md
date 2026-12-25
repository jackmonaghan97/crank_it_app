# Bullpit: overview

**What it is:** "Yearth 2.0" for Wall Street people. A browser arcade of three quick games about the 100 biggest Nasdaq-listed companies, built only on free public SEC data. Tagline: "Six months of Nasdaq in four quick trades". Each game is about 3 minutes and ends with a score, personal best and "Copy my result" share text.

## The four games

| Game | Colour | How it plays | Data window | Scoring |
|---|---|---|---|---|
| **Bullpit Duel** | red | Data Duel with company cards (6-month move, market cap, revenue, profit margin, revenue growth, worst drop; lower wins for worst drop), 4 of the 6 shown each round. You pick the stat every round; the computer never picks. Before every reveal you choose "No bet" or "Bet double". **Stock Jock's daily puzzle** (`#daily`) since 19 Dec 2026: the same 16 cards for everyone that day (`BP.duelDaily`), every round winnable on at least one stat. | Last 6 months + latest annual report | 8 rounds; no bet +100 / 0, bet double +200 / −100, floor 0 |
| **Pair Trade** | green | Two companies (same sector half the time); go long one, short the other, $10,000 a side. Reveal shows both 6-month charts. | Last 6 months | Book = total P&L in dollars; best possible book shown |
| **Ghost Chart** | blue | Two unlabelled lines, A and B, on one chart: what $1,000 in each of two companies became over the same one to five years, with a dollar axis and numbered market-event lines. The player gets both names and taps the one that drew line A. Was the daily puzzle until 19 Dec 2026. | Up to 5 years | 5 charts; 100 per right call, combo up to ×2 |

All games use the same universe: the 100 current Nasdaq-100 members (list from Jack's `nasdaq100_sec` data, Dec 2026), including foreign filers. Market caps are calculated from SEC data, not Nasdaq's.

## Data

All from the SEC, free, no key, public US government data:
- **Company list:** `company_tickers_exchange.json` (Nasdaq filter).
- **Shares outstanding:** XBRL frames API (`dei:EntityCommonStockSharesOutstanding`, fallback diluted weighted-average shares for multi-class companies like Alphabet and Meta).
- **Revenue, net income:** companyfacts API (10-K full-year figures).
- **Sector (SIC), HQ, incorporation, fiscal year end, former names:** submissions API.
- **Prices:** previous-day closing prices in the SEC's twice-monthly Fails-to-Deliver files. Averaged into 27 weekly points, 15 May to 13 Nov 2026, adjusted for forward stock splits (CrowdStrike 4:1, KLA 8:1, Monster 2:1 detected).

Build: `python3 data-tools/build_data.py WORKDIR game/data.js --universe data-tools/universe/constituents.csv --raw <nasdaq100_sec>/data/raw`. WORKDIR needs `tickers.json`, `ftd/*.txt` (unzipped cnsfails files), `shares_CY2025Q4I..CY2026Q3I.json` and `wad_CY2026Q2/Q3.json` from the frames API; companyfacts and submissions are downloaded and cached by the script. Needs network access to www.sec.gov and data.sec.gov.

### Known data limits
- Fails-to-deliver only lists a stock on days it had failed trades, so some days are missing. 95 of 100 have 6-month prices; Vertex, Autodesk and Alnylam (too few prices) and SpaceX and Honeywell Aerospace (listed too recently, no annual report yet) only appear in Bad Print.
- Foreign filers (ASML, Arm, PDD, Coca-Cola Europacific, Ferrovial, Thomson Reuters, Nebius) use 20-F/40-F figures. Euro and yuan figures are converted at approximate 2025 average rates (EUR 1.13, CNY 7.19 per USD). PDD market cap uses 4 ordinary shares per ADS.
- Market cap = latest shares outstanding × latest SEC price. QA check against Nasdaq's own figures (not shown in the game): all within ±25% except Alphabet (Nasdaq counts both share classes) and SpaceX (multi-class; its market cap is left out).
- Moderna's +421% is confirmed: its SEC-derived market cap ($94B) matches Nasdaq's ($101B), so the August jump is real.

### Nightly refresh
A scheduled task runs every night at midnight Central: `data-tools/refresh.py` downloads fresh SEC files (ticker list, the latest 14 fails-to-deliver price files, share-count frames, each company's facts and profile), rebuilds `game/data.js` with a rolling 26-week window ending at the newest SEC price date, checks it (at least 95 companies, 85 with prices) and only then replaces the file and republishes the game. Results are logged in `data-tools/refresh-log.md`. Filings and share counts can change any night; prices move forward only when the SEC posts a new price file (twice a month, about two weeks behind). The member list (`data-tools/universe/constituents.csv`) is fixed; update it when the index changes (mainly each December).

## Tech
Same as Yearth: static HTML + CSS + vanilla JS, no build. `index.html` holds layout, CSS, shared helpers (`BP.*`: routing, scoring end screen, chart drawer, formats) and the landing page; `data.js` holds `BP.META` and `BP.CO`; `games/*.js` register `BP.G.<id>`. Google Fonts only external dependency. Best scores in localStorage. Ad rails are placeholders.

## Licensing notes
No logos. Company names and tickers used only as text facts, with a non-affiliation and "not investment advice" note in the footer. Commercial stock APIs (Alpha Vantage, Massive/Polygon, FMP, Twelve Data, Tiingo) don't allow public display on free plans; see RESEARCH.md.

## Change log
**2 Dec 2026:** first playable prototype, four games, data through 13 Nov 2026.

**2 Dec 2026, later:** universe switched to the actual Nasdaq-100 list from Jack's data. Added 16 companies (ASML, Arm, PDD, SpaceX, CoreWeave, Axon, DexCom and others), removed 16 that aren't in the index (mostly financials like CME, Robinhood, Interactive Brokers). Foreign filers' 20-F figures now supported.

**2 Dec 2026, evening:** nightly SEC refresh at midnight Central added; the 6-month window now rolls forward automatically.

**2 Dec 2026, end screens:** every game now finishes on the shared platform end screen (`game/shared/endscreen.js`, canonical copy in `games/shared/`, copy over with `sh games/shared/sync.sh`). Bullpit Duel is a win/lose game (more rounds won than the computer = "Congratulations!", otherwise "Try again"); the other three show the personal best and celebrate a new best. `BP.end` passes `mode: 'match'` and `result` for win/lose games.

**2 Dec 2026, night:** longer history and a livelier Bad Print, from Jack's requests.
- Prices: 5 years of weekly, split-adjusted prices (`pl`, grid `BP.META.lgrid`, 261 weeks). Fails-to-deliver files are cached in `data-tools/history/ftd/`, filtered to our 100 companies, so the nightly job only downloads new ones. Prices are matched by CUSIP issuer code so a reused ticker (SpaceX's SPCX was an ETF before) doesn't pull in the wrong history.
- Ghost Chart: up to 5-year chart with a dollar price axis, numbered pins for the stock's biggest four-week rise and fall and its highest point (tied to an 8-K results release, 10-K, executive change, deal or acquisition filed that window when there is one), and lettered lines for market-wide events (`BP.MACRO` in index.html).
- Pair Trade: each game mixes one 6-month hold with 1, 2, 3 and 5-year holds; long holds show market-event lines too.
- Bad Print: card-style facts with stamps, streak bonus (+50 per catch in a row), cheers, "also good to know", relatable facts (CEO, famous products, biggest business, HQ, old names, CEO pay from the proxy's pay-versus-performance table). CEO/product/business facts are hand-written in `data-tools/curated/companies.json` as of mid-2026 and should be reviewed before launch (CEO left blank for PayPal, Workday and Honeywell Aerospace where a recent change was uncertain). A player never sees the same company twice in one day (localStorage `bp_badprint_seen`).


**8 Dec 2026:** from Jack's feedback that both were too hard.
- Ghost Chart redesigned as a two-stock match: lines A and B (value of $1,000 in each, same period, dollar axis), pick which of the two named companies drew line A. The period (1, 2, 3 or 5 years) is the one that pulls the two lines furthest apart in the daily, random with at least a 25-point gap in free play.
- Bad Print removed from the game, the home page, guides, rules, about and terms pages. Old `#badprint` links open the Stock Jock start page. The code is in git history (games/bullpit/game/games/badprint.js before this change).

**9 Dec 2026:** from Jack's requests.
- Home board blurb is now "Prove you know the stock market" (was "Read the stock market").
- Ghost Chart free play has one "Famous collapse" chart per game: a company that went bust or was seized since 2007 against a company that came through the same years, e.g. Lehman Brothers vs Goldman Sachs, Blockbuster vs Netflix, SVB vs Bank of America. 15 cases in `data-tools/curated/fallen.json` (dates and one-line stories checked against news reports of the filings); prices from the same SEC fails-to-deliver files (older quarterly files for 2007 to mid-2009, which carry prices from April 2007), matched by CUSIP, with WeWork's 2023 1-for-40 reverse split adjusted. `data-tools/build_fallen.py` builds `game/fallen.js` from the filtered rows kept in `data-tools/history/fallen-prices.txt`; it checks each case has prices for at least 80% of weeks and really fell by more than half. The window is up to two years before the collapse (Borders three years, 2008 cases from April 2007) plus three weeks after; the last point is the last closing price. Market-event lines are left off these charts, since the SVB line would name the company. The daily puzzle is unchanged. Toys R Us was left out: it had no listed shares when it went bankrupt in 2017.

**19 Dec 2026:** from Jack's requests.
- Stock Duel replaces Ghost Chart as the daily puzzle: Ghost Chart was close to a coin flip for players who don't follow these companies, while Stock Duel has a bet and a beatable opponent. The daily deals 16 of the 94 companies with every stat (ticker order, `ARCADE.deal`), swaps computer cards so every round has a winning stat, and lists yesterday's best winning stat per round. The streak carries over; a half-played Ghost Chart daily from before the switch starts fresh.

**25 Dec 2026:** from Jack's request.
- Stock Duel's bet is two choices in words instead of 1x, 2x or 3x, like Yearth's Data Duel. "No bet": win 100, lose nothing. "Bet double": win 200, lose 100. Max is the full-combo 200 × 8; a personal best above it is cleared the next time Stock Duel opens. Each saved round now stores its result, since a lost round with no bet scores 0 like a tie.
- Each round shows 4 of the 6 stats (`offer` in `games/duel.js`), the same four for everyone in the daily, with at least one that wins.
- Free play now swaps computer cards too, so every round can be won.
- Players see the computer as "Opponent" here, in Data Duel, on the end screen and on the badge (was "Beat the machine").
