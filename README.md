# Kibble

Three small games in one app: **Fetch** (a daily five-letter word game, the front page), **2048** and **Sudoku**. A switch at the top moves between them.

Plain HTML, CSS and JavaScript. There's no build step and nothing to install.

## The games

- **Fetch** (`/`): guess the hidden five-letter word in six tries. One word a day for everyone, plus Practice and Past days, stats and streaks, share grid, hard mode and a high-contrast option. This was Five Letters, at wordle.adrianlam.com.
- **2048** (`/2048/`): slide tiles, merge matching numbers and reach 2048. Was 2048.adrianlam.com (repo `2048`).
- **Sudoku** (`/sudoku/`): easy, medium and hard boards, with the game saved as you go. Was sudoku.adrianlam.com (repo `sudoku`).

The whole app installs to the home screen as one app and works offline.

## Run it locally

```bash
npm start   # same as: python3 -m http.server 8000 --directory public
```

Then open http://localhost:8000. To run it the way Cloudflare does, use `npx wrangler dev`.

## Files

| Path | What it is |
| --- | --- |
| `public/index.html`, `css/`, `js/` | Fetch |
| `public/2048/` | 2048 (`assets/<version>/`: rules in `game.js`, page code in `app.js`) |
| `public/sudoku/` | Sudoku (`assets/<version>/`: boards in `boards.js`, page code in `app.js`) |
| `public/common/kibble.*` | The shared Kibble header (brand and game switch), the move from the old addresses, and service worker registration |
| `public/shared/` | Site bar (hidden on phones), `?` keyboard shortcuts dialog, theme toggle and colours shared by all of Adrian's mini-apps. Copied from [mini-apps-shared](https://github.com/adriankylam/mini-apps-shared); don't edit here |
| `public/sw.js` | Offline cache for all three games |
| `public/_headers` | Cache rules: versioned files are kept for a year, pages and `sw.js` are always rechecked |
| `wrangler.jsonc` | Cloudflare Worker with static assets, serving `public/` as it is |
| `tests/` | Unit tests (2048 rules) |

## Deploying

The site is the Cloudflare Worker `kibble` (static assets only, no Worker script), built by Workers Builds from `main`. Workers Builds doesn't build other branches, so check a change with `npx wrangler deploy --dry-run`.

## Saved games and the old addresses

Saved data stays under the keys each game always used, so nothing clashes: `fiveletters:*` (Fetch), `2048:game` and `2048:best`, `sudoku`, and `mini:theme` for the theme.

Browsers keep saved data per address, so moving to a new domain would lose stats. While wordle.*, 2048.* and sudoku.adrianlam.com are attached to this same Worker, `common/kibble.*.js` on those addresses packs the keys above into the URL fragment (never sent to a server) and goes to the same game on kibble.adrianlam.com, which copies in any key it doesn't already have. After a few months, the old addresses can become plain 301 redirects.

## Updating files

CSS, JS, icons and the manifest have a version in their name or path, like `app.v3.js` or `assets/1.1.0/`. When you change one, give it the next version, update the references in the pages, `sw.js` and `_headers`, and bump `VERSION` in `sw.js`.

Fetch: Daily #1 is 1 January 2026 (`EPOCH` in `public/js/app.v3.js`). Answers come from `ANSWERS` in order; once the list runs out, each later pass uses a new seeded shuffle, so every player still gets the same word.

## Tests on every push

`.github/workflows/test.yml` runs `npm test`, then `.github/smoke.mjs` on all three pages in headless Chrome (desktop and phone, light and dark), failing on any console error. `.github/smoke-extra.mjs` adds the Kibble checks: the header and switch on each page, and the move from each old address (saved games carried over, existing data never overwritten). To run it locally: `npm install --no-save playwright-core`, then `node .github/smoke.mjs public .github/smoke-extra.mjs ,2048/,sudoku/` (set `CHROME_PATH` if Chrome isn't in the usual place).

## Licence

Fetch: see `LICENSE`. 2048 and Sudoku keep the licences from their own repos, in `licenses/`.
