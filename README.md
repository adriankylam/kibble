# Kibble

Small games in one app, with a switch at the top to move between them: **Fetch** (a daily five-letter word game, the front page), **Letters**, **Sudoku**, **Nonograms**, **Mines**, **Solitaire** and **2048**. Add `?solo` to any game's address to show just the game, with no header (for example `/nonograms/?solo`).

Plain HTML, CSS and JavaScript. There's no build step and nothing to install.

## The games

- **Fetch** (`/`): guess the hidden five-letter word in six tries. One word a day for everyone, plus Practice and Past days, stats and streaks, share grid, hard mode and a high-contrast option. This was Five Letters, at wordle.adrianlam.com.
- **Letters** (`/letters/`): make words from seven letters on a wheel, always using the middle one. A new wheel every day, plus practice wheels. Ranks go from Pup to Top dog. Word lists come from SCOWL (see `tools/README.md`).
- **Nonograms** (`/nonograms/`): picture logic puzzles. 44 pictures from 5×5 up to 30×30, a hard daily grid (15×15 on weekdays, 20×20 at weekends) and random grids up to 25×25. Every grid has one solution reachable by logic, with no guessing; the hard ones need lookahead (trying a cell both ways). Big boards zoom and keep their numbers pinned on screen; there are hints and an optional "show mistakes straight away" mode.
- **Solitaire** (`/solitaire/`): card solitaire in three games, Klondike (turn 1 or 3), Spider (1, 2 or 4 suits) and FreeCell. Tap a card to send it to its best spot or drag it where you want; undo, hints, a Finish button once the rest plays itself, safe cards moved up automatically (optional), and wins, streaks and best times for each game.
- **Mines** (`/minesweeper/`): minesweeper in three sizes. The first click always opens an area, and with *No guessing* (on by default) every board can be cleared by logic alone. Long-press or Flag mode flags on touch screens.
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
| `public/letters/` | Letters (`letters.js` rules, `words.js` generated word lists and wheels, `app.js` page) |
| `public/nonograms/` | Nonograms (`nonogram.js` rules and solvers, `puzzles.js` hand-drawn pack, `big.js` big pictures and hard grid pools from `tools/build-nonograms.mjs`, `app.js` page) |
| `public/solitaire/` | Solitaire (`cards.js` rules for all three games, `app.js` table, taps and drags) |
| `public/minesweeper/` | Mines (`mines.js` rules and no-guess solver, `app.js` page) |
| `public/common/kibble.*` | The shared Kibble header (brand and game switch), `?solo`, the move from the old addresses, and service worker registration |
| `public/shared/` | Site bar (hidden on phones), `?` keyboard shortcuts dialog, theme toggle and colours shared by all of Adrian's mini-apps. Copied from [mini-apps-shared](https://github.com/adriankylam/mini-apps-shared); don't edit here |
| `public/sw.js` | Offline cache for all three games |
| `public/_headers` | Cache rules: versioned files are kept for a year, pages and `sw.js` are always rechecked |
| `wrangler.jsonc` | Cloudflare Worker with static assets, serving `public/` as it is |
| `tests/` | Unit tests (2048, Mines, Nonograms, Letters, Solitaire) |
| `tools/` | Nonogram checker and builder (`build-nonograms.mjs`, drawings in `tools/pictures/`), and the Letters word list builder |

## Deploying

The site is the Cloudflare Worker `kibble` (static assets only, no Worker script), built by Workers Builds from `main`. Workers Builds doesn't build other branches, so check a change with `npx wrangler deploy --dry-run`.

## Saved games and the old addresses

Saved data stays under the keys each game always used, so nothing clashes: `fiveletters:*` (Fetch), `2048:game` and `2048:best`, `sudoku`, and `mini:theme` for the theme. The newer games use `letters:*`, `nonograms:*`, `mines:*` and `solitaire:*`.

Browsers keep saved data per address, so moving to a new domain would lose stats. While wordle.*, 2048.* and sudoku.adrianlam.com are attached to this same Worker, `common/kibble.*.js` on those addresses packs the keys above into the URL fragment (never sent to a server) and goes to the same game on kibble.adrianlam.com, which copies in any key it doesn't already have. After a few months, the old addresses can become plain 301 redirects.

## Updating files

CSS, JS, icons and the manifest have a version in their name or path, like `app.v3.js` or `assets/1.1.0/`. When you change one, give it the next version, update the references in the pages, `sw.js` and `_headers`, and bump `VERSION` in `sw.js`.

Fetch: Daily #1 is 1 January 2026 (`EPOCH` in `public/js/app.v3.js`). Answers come from `ANSWERS` in order; once the list runs out, each later pass uses a new seeded shuffle, so every player still gets the same word.

## Tests on every push

`.github/workflows/test.yml` runs `npm test`, then `.github/smoke.mjs` on every game's page in headless Chrome (desktop and phone, light and dark), failing on any console error. `.github/smoke-extra.mjs` adds the Kibble checks: the same header and switch on each page, `?solo`, a quick game of Mines, Nonograms, Letters and Solitaire by touch, and the move from each old address (saved games carried over, existing data never overwritten). To run it locally: `npm install --no-save playwright-core`, then `node .github/smoke.mjs public .github/smoke-extra.mjs ,letters/,sudoku/,nonograms/,minesweeper/,solitaire/,2048/` (set `CHROME_PATH` if Chrome isn't in the usual place).

## Licence

Fetch and the new games: see `LICENSE`. 2048 and Sudoku keep the licences from their own repos, and the SCOWL word list notice is there too, all in `licenses/`.
