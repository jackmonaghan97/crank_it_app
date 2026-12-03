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
