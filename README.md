# Kibble

Small games in one app, with a switch at the top to move between them. Live at **[kibble.adrianlam.com](https://kibble.adrianlam.com)**.

- **Fetch** (`/`): guess the day's five-letter word in six tries, plus Practice and Past days, stats, streaks, a share grid, hard mode and high contrast. Was Five Letters.
- **Letters** (`/letters/`): make words from seven letters on a wheel, always using the middle one. A daily wheel plus practice wheels; ranks from Pup to Top dog.
- **Sudoku** (`/sudoku/`): easy, medium and hard boards, saved as you go.
- **Nonograms** (`/nonograms/`): over 220 picture puzzles in themed chapters that show in colour once solved, a hard daily grid (15×15 on weekdays, 20×20 at weekends) and random grids up to 25×25. Every grid can be solved by logic alone. Settings for mistakes (off, shown, or 3 lives), auto-cross, per-number greying, highlights, fill colour and left-handed tools; a Progress screen with a calendar of past dailies; a guided tutorial at `#learn`; up to 3 stars per picture (no hints, no mistakes), a Gallery of solved pictures that replays each reveal, 17 achievements; random grids of any size from 5 to 30 a side (`#random/12x8`); and a puzzle maker (`#make`) that checks a drawing has one answer, can start from a photo, and shares puzzles as links (`#x/<code>`, the puzzle is in the link; nothing is uploaded).
- **Mines** (`/minesweeper/`): minesweeper in three sizes, with a *No guessing* mode (on by default).
- **Solitaire** (`/solitaire/`): Klondike, Spider and FreeCell, with undo, hints and stats for each.
- **Mahjong** (`/mahjong/`): mahjong solitaire with 39 layouts in five groups (Classic, Kibble, Animals, Shapes, Places) plus a random layout maker you can share by link. Easy, Standard and Expert modes; deals that can always be cleared, or fully random ones; a daily challenge with seven challenge types, streaks, a calendar and best scores; a short tutorial; three tile sets, tile colours, board colours and patterns; zen mode, pause, pinch zoom, keyboard play, sounds and music, and stats for every layout.
- **2048** (`/2048/`): slide and merge tiles to reach 2048.

Add `?solo` to any game's address to show just the game, with no header (for example `/nonograms/?solo`). The whole app installs to the home screen as one app and works offline.

## Run it locally

Plain HTML, CSS and JavaScript, with no build step and nothing to install.

```sh
npm start          # python3 -m http.server 8000 --directory public
npx wrangler dev   # or run it the way Cloudflare does
```

Then open http://localhost:8000.

| Path | What it is |
| --- | --- |
| `public/index.html`, `css/`, `js/` | Fetch |
| `public/<game>/` | Each other game, with its rules in their own file (for example `mines.js`, `cards.js`, `nonogram.js`) and the page code in `app.js` |
| `public/common/` | The Kibble header and game switch, the shared game title row (`game-head.*.css`), `?solo` and service worker registration |
| `public/shared/` | The shared mini-apps template (see below). Don't edit here |
| `public/sw.js`, `public/_headers` | Offline cache, and cache rules (versioned files for a year, pages always rechecked) |
| `tools/` | Builders for the Nonogram chapters and pools and the Letters word lists (see `tools/README.md`) |
| `tests/` | Unit tests for the game rules |

New games use the shared title row in `public/common/game-head.*.css`: title and icons (help, stats, settings) on the first row, mode and *New game* on the second.

**Changing a file.** CSS, JS, icons and the manifest have a version in their name or path (`app.v3.js`, `assets/1.1.0/`). Give a changed file the next version, update its references in the pages, `sw.js` and `_headers`, and bump `VERSION` in `sw.js`.

**Saved games** stay under the keys each game always used: `fiveletters:*` (Fetch), `2048:*`, `sudoku`, `letters:*`, `nonograms:*` (stars, achievements and made puzzles in `nonograms:stars`, `nonograms:awards` and `nonograms:made`), `mines:*`, `solitaire:*`, `mahjong:*`, and `mini:theme` for the theme.

## Tests

```sh
npm test
npm install --no-save playwright-core
node .github/smoke.mjs public .github/smoke-extra.mjs ,letters/,sudoku/,nonograms/,minesweeper/,solitaire/,mahjong/,2048/
```

The smoke test opens every game in headless Chrome (desktop and phone, light and dark) and fails on any console error; `smoke-extra.mjs` checks the header, `?solo`, and plays a quick round of Mines, Nonograms, Letters, Solitaire and Mahjong by touch. Set `CHROME_PATH` if Chrome isn't in the usual place. GitHub Actions runs both on every push (`.github/workflows/test.yml`).

## Deploy

The Cloudflare Worker `kibble` (static assets only, `wrangler.jsonc`), deployed by Workers Builds on every push to `main`; a merge is live in a minute or two. There is no workers.dev address and no preview URLs. Workers Builds doesn't build other branches, so check a branch with `npx wrangler deploy --dry-run`.

## Shared look

The site bar, `?` shortcuts dialog, theme toggle and colours come from Adrian's shared mini-apps template ([mini-apps-shared](https://github.com/adriankylam/mini-apps-shared), private). `public/shared/` is a copy made by its `sync.sh`, with the template version in the file names. From template 1.2.0 the stylesheet and the app switcher load live from [adrianlam.com](https://github.com/adriankylam/adrianlam.com) and only the script is copied. The icons in `public/icons/` are the adrianlam.com dog with Kibble's badge, made by the template's icon generator. Apps carry no GitHub links; credits go in the `?` dialog.

## Credits and licence

Fetch and the new games are MIT (`LICENSE`). 2048 and Sudoku keep the licences from their original repos, in `licenses/`, along with the SCOWL word list notice for Letters. The video game Nonogram chapters are our own art; the open source games that inspired them are credited in `licenses/nonogram-games.txt` (the Block world pictures are CC BY-SA 3.0). Mahjong's tile faces and layouts are our own; the game was inspired by [Mah](https://github.com/ffalt/mah) (MIT), with nothing copied.
