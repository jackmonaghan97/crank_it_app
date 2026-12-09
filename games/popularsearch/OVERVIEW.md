# Popular Search: overview

**What it is:** the fourth Crank game. Two quick games about what the world searched for, month by month since January 2004, using Google Trends exports. Artifact: https://claude.ai/artifact/RZFVWV39smCg4kxL6N71n3

## The two games

| Game | Colour | How it plays | Scoring |
|---|---|---|---|
| **Search Off** | tomato | Two terms; vote for the one searched more over the whole window. The reveal draws both monthly lines on one chart (shared 0-100 scale), with each term's peak month. 8 rounds, levels 1→3 (easy = big gap, hard = close). | 100 per right call, max 800 |
| **Curve Match** | blue | Four unlabelled curves from one export, all on the same 0-100 y-axis (100 = busiest month of any of the four), year/month x-axis and a hover readout; tap a term, then the curve it drew. From a five-term export each round draws four terms and rescales them so the busiest of the four is 100. Flat no-data terms (and ChatGPT) are never drawn; an export needs four usable terms. | 50 per match, 5 rounds, max 1,000 |

Both finish on the shared end screen (`game/shared/endscreen.js`, mode `score`, localStorage keys `ps_best_versus`, `ps_best_curves`).

## Data
- Source: Google Trends "Interest over time" CSVs, Worldwide, 2004 - present, downloaded by hand by Jack. Raw files in `data-tools/trends-raw/`.
- Google allows reusing Trends data with the citation "Data source: Google Trends (https://www.google.com/trends)" (support.google.com/trends/answer/4365538). That citation is in the footer and under each chart. Automated pulling (pytrends or the site's hidden endpoints) breaks Google's terms, so it isn't used. Google's name appears only in the citation and a non-affiliation note, not in the branding.
- Each export is a group whose terms share one 0-100 scale, so head-to-head pairs come only from terms in the same export (a four-term export = 6 pairs). `<1` counts as 0.5. The current, partial month is dropped.
- Build: `python3 -I data-tools/merge_trends.py data-tools/trends-raw/ data-tools/trends-all.csv game/data.js`. Duplicate exports are skipped. Both Trends download layouts work: the older `multiTimeline.csv` and the newer `time_series_Worldwide_<from>_<to>.csv` (region read from the file name). `trends-all.csv` is the combined long-format CSV (group, term, month, interest).
- `data-tools/term-edits.json`: display-name fixes (e.g. "Tour de France", which the automatic capitalisation would make "Tour De France") and terms dropped from every group because they're near flat on their export's scale (peak under 5), which makes dull rounds. Dropping a column doesn't change the other terms' numbers.
- Link lists for downloads: `trends-export-links.md` (batch 1) and `trends-export-links-batch2.md` (24 four-way matchups).
- `build_data.py` + `terms.json` are an unused Wikipedia-pageviews alternative (needs wikimedia.org network access).

### Term definitions
- `game/defs.js` (`PS.DEFS`) gives every term a one-line definition, shown under the term on the Search Off buttons, the Curve Match term chips and matched curve cards, and the home page example. It says which sense is meant ("Cows" = the farm animal, "Queen" = the band). Hand-written, kept under about 50 characters for phones. Add one whenever a new export brings a new term.
- "Grinder" was exported as typed; its definition says it means Grindr, the dating app, though Trends counts every search for the word.

### Known data quirks
- "ChatGPT" as a search term reads near zero until 2025 in these exports, so it's left out of Curve Match (still used in Search Off, where the numbers are what Trends shows).
- Trends data is sampled; re-downloading the same comparison can shift values by a point or two.

## Change log
**8 Dec 2026:** 24 new exports (Jack's batch 49 to 73, most with five terms; 61 and 62 were the same file). 19 near-flat terms dropped (e.g. Paris Marathon, Las Posadas, Monsoon Rains, 6/7). Curve Match now takes four terms from five-term exports. Now 70 exports, 215 terms, 295 pairs, 36 Curve Match sets (was 16).
**6 Dec 2026:** new export Nelson Mandela / Amy Winehouse / Paris / Met Gala (the first in the newer `time_series_` layout), with definitions. Now 46 exports, 121 terms, 131 pairs.
**6 Dec 2026:** one-line definitions under every search term in both games.
**2 Dec 2026:** first prototype. By end of day: 44 exports, 114 terms, 119 head-to-head pairs, Jan 2004 to Nov 2026.
