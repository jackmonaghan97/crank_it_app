# Phone layout check

Checks every page and mini-game at three phone sizes (360x800, 375x667, 390x844). For each game it opens the rules screen, starts the game, taps randomly until the end screen, and reports:

- `PAGE` / `OVERFLOW`: something is wider than the screen (sideways scrolling)
- `SMALLTAP`: a button or link smaller than 36px, hard to tap with a thumb
- `TINYTEXT`: text under 12px
- `JS`: script errors
- `NOTE: did not reach end screen`: the random taps could not finish that game (Curve Match and Data Rewind sometimes need more than random taps; not a layout problem)

Screenshots of each screen at 390px wide go in the output folder.

```
node build.mjs
(cd dist && python3 -m http.server 8123) &
node tools/mobile-check/check.js mobile-check-out
```

Needs Node with Playwright and Chromium installed (`npm i -D playwright && npx playwright install chromium`). Optional arguments: output folder, sizes (`360x800,390x844`), pages (`home,yearth`). Set `BASE` to check another address, such as the live site.
