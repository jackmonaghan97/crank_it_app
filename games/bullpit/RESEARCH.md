# Bullpit: data sources and concept (research, 2 Dec 2026)

Working name for "Yearth 2.0": a quiz arcade about the last 6 months of Nasdaq stocks, aimed at Wall Street people. Company names and tickers used only as plain text facts. No logos.

## Data sources checked

| Source | Cost / key | Limits | Public display in a free game? | Covers |
|---|---|---|---|---|
| **SEC EDGAR APIs** (data.sec.gov: submissions, companyfacts) | Free, no key, needs a User-Agent header | 10 req/s | **Yes.** US government data, free to reuse | Sector (SIC code), shares outstanding, revenue, net income, ticker + exchange list |
| **SEC MIDAS "Metrics by Individual Security"** | Free download, no key | Quarterly ZIPs, latest 2026 Q3 | **Yes.** SEC publication | Daily trade volume per ticker, market-cap / volatility / price decile ranks |
| **SEC Fails-to-Deliver files** | Free download, no key | Twice a month | **Probably yes** (SEC publication), but the prices originate from market data, so low risk rather than zero | Previous-day closing price per ticker, only on days the stock has fails (most big names, most days; coverage to be checked) |
| Alpha Vantage (free key) | Free key, ~25 calls/day | | **No.** Personal, non-commercial; no display to others | Prices, overview, sector |
| Massive (ex-Polygon) | Free/individual tiers | | **No.** Showing data to anyone else needs a Business plan | Prices, aggregates |
| Financial Modeling Prep | Free key, 250 calls/day | | **No.** Public display needs a Data Display and Licensing Agreement, even for free apps | Prices, market cap, sector |
| Twelve Data | Free key | | **No.** Internal use; free tier not for commercial use; display needs an add-on | Prices |
| Tiingo | Free account | Hourly/daily caps | **No** by default (internal and personal use). Offers a flat-rate redistribution license by email, worth asking | Prices (EOD), fundamentals |
| Nasdaq Trader symbol directory | Free file | | **No.** Reuse needs Nasdaq's written consent | Nasdaq listings |
| FRED NASDAQCOM index | Free key | | Copyright Nasdaq; avoid | Composite index level |

Sources: alphavantage.co/terms_of_service; massive.com knowledge base "which plan do I need to show Massive data in my app"; financialmodelingprep.com "Can you use FMP data in a public app"; twelvedata.com/terms; tiingo.com/documentation; nasdaqtrader.com copyright page; sec.gov/os/accessing-edgar-data; sec.gov MIDAS "Metrics by Individual Security"; sec.gov fails-to-deliver data page.

## Recommendation

Chosen (2 Dec 2026). Build on SEC data only: EDGAR for sector, shares outstanding, revenue and profit; MIDAS for volume and volatility; Fails-to-Deliver closing prices for 6-month price moves and approximate market cap (price x shares outstanding). Snapshot into a static data.js like Yearth. In parallel, email Tiingo for a free or cheap display license before public launch, which would replace the Fails-to-Deliver prices with clean daily closes.

## Concept

**Bullpit**: "Six months of Nasdaq in four quick trades." Same arcade shape as Yearth: ~3 minute games, score, personal best, daily puzzle, share text.

1. **Bullpit Duel** (core, Data Duel mechanic). Company cards with: 6-month % move, market cap, avg daily volume, revenue, profit margin, volatility rank. Pick the stat that beats the computer's card. Wall Street twist: before the reveal you size your position (1x, 2x, 3x), so confidence is rewarded and overconfidence costs you.
2. **Pair Trade**. Two companies: go long one, short the other. Score is the real 6-month spread between them.
3. **Ghost Chart**. An unlabelled 6-month price line; pick which of four companies it belongs to (sector and size hints unlock for fewer points).
4. **Bad Print** (Impostor style). Four stats about a company, one is fake. Find the bad print.

_Call the Date dropped on 2 Dec 2026 (Jack: too specific, players would fail)._
