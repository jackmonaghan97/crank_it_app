# Crank It Games

Quick browser games built on real, sourced data. Each game is a static site (plain HTML and JavaScript, no build step) in `games/<name>/game/`, with the scripts that build its data in `games/<name>/data-tools/`.

| Folder | What it is |
|---|---|
| `games/home/` | The landing page |
| `games/yearth/` | Yearth: five games built on World Bank statistics, flags and history |
| `games/bullpit/` | Bullpit: games built on company and market data (SEC EDGAR) |
| `games/popularsearch/` | Popular Search: games built on Google Trends search interest |
| `games/versed/` | Versed: quiz games built on a verified question bank |
| `games/dashboard/` | Dashboard page |
| `games/shared/` | The shared end screen and rules screen. Edit them here, then run `sh games/shared/sync.sh` to copy them into every game. |

Each game folder's `OVERVIEW.md` describes it in more detail.

## Run locally

```
cd games/yearth/game
python -m http.server 8000
```

Then open http://localhost:8000.

## Deploy (Cloudflare)

Pushing to `main` deploys the site. Cloudflare runs `npx wrangler deploy`, which runs `node build.mjs` and then uploads `dist/` (see `wrangler.jsonc`). The build:

- puts the home page at `/` and each game at `/yearth/`, `/bullpit/`, `/search/` and `/versed/`
- rewrites links to the games' claude.ai artifact versions to those paths. Add new games to `GAMES` and `LINKS` in `build.mjs`
- leaves out the internal dashboard and the `data-tools` folders

To check a build locally: `node build.mjs`, then `cd dist` and `python -m http.server 8000`.
