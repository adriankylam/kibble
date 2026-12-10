# Kibble

Small games in one app, with a switch at the top to move between them: **Fetch** (a daily five-letter word game, the front page), **Letters**, **Sudoku**, **Nonograms**, **Mines**, **Solitaire**, **Mahjong** and **2048**. Add `?solo` to any game's address to show just the game, with no header (for example `/nonograms/?solo`).

Plain HTML, CSS and JavaScript. There's no build step and nothing to install.

## The games

- **Fetch** (`/`): guess the hidden five-letter word in six tries. One word a day for everyone, plus Practice and Past days, stats and streaks, share grid, hard mode and a high-contrast option. This was Five Letters, at wordle.adrianlam.com.
- **Letters** (`/letters/`): make words from seven letters on a wheel, always using the middle one. A new wheel every day, plus practice wheels. Ranks go from Pup to Top dog. Word lists come from SCOWL (see `tools/README.md`).
- **Nonograms** (`/nonograms/`): picture logic puzzles in themed chapters (Dog park, Snack time, In the garden, Under the sea, Around the house, On the move, Night sky, Into the wild, Play time, six video game chapters inspired by open source games (Transport tycoon, Build a civilisation, Demon blaster, Block world, Robot wars) and a Theme park, plus a warm-up and a chapter of big grids up to 30×30): over 220 pictures that show in colour once solved. Also a hard daily grid (15×15 on weekdays, 20×20 at weekends) and random grids up to 25×25. Every grid has one solution reachable by logic, with no guessing. Big boards zoom and keep their numbers pinned on screen; there are hints and an optional "show mistakes straight away" mode.
- **Solitaire** (`/solitaire/`): card solitaire in three games, Klondike (turn 1 or 3), Spider (1, 2 or 4 suits) and FreeCell. Tap a card to send it to its best spot or drag it where you want; undo, hints, a Finish button once the rest plays itself, safe cards moved up automatically (optional), and wins, streaks and best times for each game.
- **Mahjong** (`/mahjong/`): mahjong solitaire. Take matching pairs of free tiles (nothing on top, and open on the left or right) until the board is clear. Eight layouts from a quick 72-tile Pup to the traditional 144-tile Turtle (plus Pyramid, Bone, Paw, Doghouse, Fort and Stairs). Every deal is built backwards from an empty board, so it can always be cleared; if you get stuck, Shuffle re-deals the tiles that are left so they can still be cleared. Undo, hints, zoom for phones, an option to shade tiles that can't move, and wins and best times for each layout. The tile faces are our own drawings. The idea and features came from [Mah](https://github.com/ffalt/mah) (MIT), which runs at mahjong.adrianlam.com; no code, layouts or tile art were copied.
- **Mines** (`/minesweeper/`): minesweeper in three sizes. The first click always opens an area, and with *No guessing* (on by default) every board can be cleared by logic alone. Long-press or Flag mode flags on touch screens.
- **2048** (`/2048/`): slide tiles, merge matching numbers and reach 2048. Was 2048.adrianlam.com (repo `2048`).
- **Sudoku** (`/sudoku/`): easy, medium and hard boards, with the game saved as you go. Was sudoku.adrianlam.com (repo `sudoku`).

The whole app installs to the home screen as one app and works offline.

## Game layout

Every game starts with the same head (`common/game-head.*.css`, lined up with the Kibble header): the game's name with a one-line subtitle on the left, and icon buttons on the right in the order How to play, Statistics, Settings (only the ones a game has). Below that, the mode or difficulty switch sits on the left and **New game** on the right; a view inside a game (a Nonograms chapter or puzzle) puts its back link where the switch would go. Timers, counters, undo and hints stay with the board. New games should use the same markup; see the comment at the top of the CSS file.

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
| `public/nonograms/` | Nonograms (`nonogram.js` rules and solvers, `puzzles.js` hand-drawn pack, `chapters.js` colour pictures from `tools/build-chapters.mjs`, `big.js` big pictures and hard grid pools from `tools/build-nonograms.mjs`, `app.js` page) |
| `public/solitaire/` | Solitaire (`cards.js` rules for all three games, `app.js` table, taps and drags) |
| `public/mahjong/` | Mahjong (`mahjong.js` rules, layouts and the deal builder, `tiles.js` tile faces as SVG symbols, `app.js` page) |
| `public/minesweeper/` | Mines (`mines.js` rules and no-guess solver, `app.js` page) |
| `public/common/kibble.*` | The shared Kibble header (brand and game switch), `?solo` and service worker registration |
| `public/common/game-head.*.css` | The title and options block every game uses, so they sit in the same place in each game (see below) |
| `public/shared/` | Site bar (hidden on phones), `?` keyboard shortcuts dialog, theme toggle and colours shared by all of Adrian's mini-apps. Copied from [mini-apps-shared](https://github.com/adriankylam/mini-apps-shared); don't edit here |
| `public/sw.js` | Offline cache for every game |
| `public/_headers` | Cache rules: versioned files are kept for a year, pages and `sw.js` are always rechecked |
| `wrangler.jsonc` | Cloudflare Worker with static assets, serving `public/` as it is |
| `tests/` | Unit tests (2048, Mines, Nonograms, Letters, Solitaire, Mahjong) |
| `tools/` | Nonogram checker and builder (`build-nonograms.mjs`, drawings in `tools/pictures/`), and the Letters word list builder |

## Deploying

The site is the Cloudflare Worker `kibble` (static assets only, no Worker script), built by Workers Builds from `main`. Workers Builds doesn't build other branches, so check a change with `npx wrangler deploy --dry-run`.

## Saved games

Saved data stays under the keys each game always used, so nothing clashes: `fiveletters:*` (Fetch), `2048:game` and `2048:best`, `sudoku`, and `mini:theme` for the theme. The newer games use `letters:*`, `nonograms:*`, `mines:*`, `solitaire:*` and `mahjong:*`.

## Updating files

CSS, JS, icons and the manifest have a version in their name or path, like `app.v3.js` or `assets/1.1.0/`. When you change one, give it the next version, update the references in the pages, `sw.js` and `_headers`, and bump `VERSION` in `sw.js`.

Fetch: Daily #1 is 1 January 2026 (`EPOCH` in `public/js/app.v3.js`). Answers come from `ANSWERS` in order; once the list runs out, each later pass uses a new seeded shuffle, so every player still gets the same word.

## Tests on every push

`.github/workflows/test.yml` runs `npm test`, then `.github/smoke.mjs` on every game's page in headless Chrome (desktop and phone, light and dark), failing on any console error. `.github/smoke-extra.mjs` adds the Kibble checks: the same header and switch on each page, `?solo`, a quick game of Mines, Nonograms, Letters, Solitaire and Mahjong by touch. To run it locally: `npm install --no-save playwright-core`, then `node .github/smoke.mjs public .github/smoke-extra.mjs ,letters/,sudoku/,nonograms/,minesweeper/,solitaire/,mahjong/,2048/` (set `CHROME_PATH` if Chrome isn't in the usual place).

## Licence

Fetch and the new games: see `LICENSE`. 2048 and Sudoku keep the licences from their own repos, and the SCOWL word list notice is there too, all in `licenses/`. The video game Nonogram chapters are our own art; the games that inspired them are credited in `licenses/nonogram-games.txt` (the Block world pictures are CC BY-SA 3.0).
