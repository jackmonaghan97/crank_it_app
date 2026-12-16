# Archive: shelved games

Games here are kept in the repo but are **not on the public site**. `build.mjs` only publishes `games/`, so nothing in `archive/` is deployed, and `games/shared/sync.sh` does not touch it.

## Versed (shelved December 2026)

Taken off the site until it is reworked. Its old URL `/versed/` redirects to the home page (302, see `games/site/_redirects`).

### To relaunch

1. Move it back: `git mv archive/versed games/versed`
2. In `build.mjs`, add `versed: 'versed'` to `GAMES` and `QB3XRCuR5QD4FB1eJuFGYn: '/versed/'` to `LINKS`.
3. Delete the two `/versed` lines from `games/site/_redirects`.
4. Home page (`games/home/index.html`): add back the `VERSED_MARK` constant, the Versed entry in `GAMES`, `<option>Versed</option>` in the feedback form, `'Quiz Duel':'quizduel','Descent':'descent'` in `MODE_IDS`, and update the hero line's game count. The exact lines are in the commit that shelved it (`git log -- archive/versed`, then `git show` that commit).
5. In `games/shared/endscreen.js`, add Versed back to `A.SITE` (so other games' "Keep playing" suggests it), then run `sh games/shared/sync.sh`.
6. Add `/versed/` back to the paths in the main `README.md`, then `node build.mjs` and check there are no warnings.

## Haystack (shelved December 2026)

Taken off the site for now. Its old URL `/haystack/` redirects to the home page (302, see `games/site/_redirects`). Its text for the "About Haystack" section was removed from `guides.json`; get it back from the commit that shelved it.

### To relaunch

1. Move it back: `git mv archive/haystack games/haystack`
2. In `build.mjs`, add `haystack: 'haystack'` to `GAMES` and `'/haystack/'` to `PAGES`.
3. Delete the two `/haystack` lines from `games/site/_redirects`.
4. Put back its entries in `site-names.json`, `guides.json`, `tools/daily-check/check.mjs` and `tools/mobile-check/check.js`.
5. Home page (`games/home/index.html`): add back the `HAY_MARK` constant, the Haystack entry in `GAMES`, `<option>Haystack</option>` in the feedback form, `'Find the Needle':'needle'` in `MODE_IDS`, and update the hero line's game count. Add its sections back to `games/site/about/` and `games/site/credits/`.
6. In `games/shared/`: add Haystack back to `A.DAILY` (`daily.js`), `A.SITE` (`endscreen.js`), and `A.GAME_COUNT` and the Beat the machine and Explorer badge texts (`rewards.js`). Then run `sh games/shared/sync.sh`.
7. Add Haystack back to the main `README.md`, then `node build.mjs` and check there are no warnings.

The exact lines are in the commit that shelved it (`git log -- archive/haystack`, then `git show` that commit).
