# Wordle

A daily five-letter word game. Guess the hidden word in six tries. Green means the right letter in the right spot, yellow means the letter is in the word somewhere else, and grey means it isn't in the word.

Plain HTML, CSS and JavaScript. There's no build step and nothing to install.

## Features

- **Daily word:** one word a day for everyone. The next word arrives at local midnight, even if the page is left open.
- **Stats:** games played, win rate, current and best streak, and how many guesses each win took. A streak ends if you miss a day.
- **Share:** copies an emoji grid of your game, or opens the share sheet on phones.
- **Practice:** as many random words as you like. These don't count toward your stats.
- **Past days:** a calendar of every earlier daily word, marked solved, missed or started.
- **Hard mode:** every hint you find must be used in later guesses.
- **Themes:** light, dark or follow your device (from the bar at the top or in settings), plus a high-contrast option with orange and blue tiles.
- **Installable:** add it to your home screen, and it works offline.

## Run it locally

Any static file server pointed at `public/` works. For example:

```bash
npm start   # same as: python3 -m http.server 8000 --directory public
```

Then open http://localhost:8000. To run it the way Cloudflare does, use `npx wrangler pages dev`. Opening `index.html` straight from disk won't work, because browsers block JavaScript modules on `file://`.

## Files

| File | What it does |
| --- | --- |
| `public/index.html` | Page layout and dialogs |
| `public/css/style.v3.css` | All styles, including the dark and high-contrast tile colours |
| `public/js/app.v2.js` | Game logic, stats, the calendar and settings |
| `public/shared/` | Site bar (hidden on phones), `?` keyboard shortcuts dialog, theme toggle and colours shared by all of Adrian's mini-apps. Copied from [mini-apps-shared](https://github.com/adriankylam/mini-apps-shared); don't edit here |
| `public/js/words.v1.js` | Answer words in play order, and the other accepted guesses |
| `public/sw.js` | Offline cache |
| `public/_headers` | Cache rules on Cloudflare: versioned files are kept for a year, the page and `sw.js` are always rechecked |
| `wrangler.jsonc` | Cloudflare Pages config, which publishes `public/` as it is |

## Deploying

The site is the Cloudflare Pages project `wordle`, connected to this repo. Every push to `main` deploys. `wrangler.jsonc` tells Pages to publish `public/`. The build command `npm run build` only copies `public/` to `build/`, for setups that still publish `build/`.

Daily #1 is 1 January 2026 (`EPOCH` in `public/js/app.v2.js`). Answers come from `ANSWERS` in order. Once the list runs out, each later pass uses a new seeded shuffle, so every player still gets the same word.

## Updating files

CSS, JS, icons and the manifest have a version number in their name, like `app.v1.js`. When you change one, rename it to the next version (`app.v2.js`), update the references to it in `index.html`, `sw.js` and `_headers`, and bump `VERSION` in `sw.js`. That way browsers and Cloudflare never serve a stale copy.

The theme is kept under `mini:theme` (shared with the other mini-apps' code). Settings, stats and saved games are kept in `localStorage` under keys that start with `fiveletters:`, so they don't clash with other games on the same domain.

## Tests on every push

`.github/workflows/test.yml` runs on every push: the app's own tests, if it has any, then `.github/smoke.mjs`, which opens the page in headless Chrome at desktop and phone sizes, in light and dark, and fails on any console error. To run it locally: `npm install --no-save playwright-core` and `node .github/smoke.mjs <static folder>` (set `CHROME_PATH` if Chrome isn't in the usual place).
