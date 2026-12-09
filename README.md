# Five Letters

A daily five-letter word game. Guess the hidden word in six tries. Green means the right letter in the right spot, yellow means the letter is in the word somewhere else, and grey means it isn't in the word.

Plain HTML, CSS and JavaScript. There's no build step and nothing to install.

## Features

- **Daily word:** one word a day for everyone. The next word arrives at local midnight, even if the page is left open.
- **Stats:** games played, win rate, current and best streak, and how many guesses each win took. A streak ends if you miss a day.
- **Share:** copies an emoji grid of your game, or opens the share sheet on phones.
- **Practice:** as many random words as you like. These don't count toward your stats.
- **Past days:** a calendar of every earlier daily word, marked solved, missed or started.
- **Hard mode:** every hint you find must be used in later guesses.
- **Themes:** light, dark or follow your device, plus a high-contrast option with orange and blue tiles.
- **Installable:** add it to your home screen, and it works offline.

## Run it locally

Any static file server works. For example:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` straight from disk won't work, because browsers block JavaScript modules on `file://`.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page layout and dialogs |
| `css/style.v1.css` | All styles, including the light, dark and high-contrast themes |
| `js/app.v1.js` | Game logic, stats, the calendar and settings |
| `js/words.v1.js` | Answer words in play order, and the other accepted guesses |
| `sw.js` | Offline cache |

Daily #1 is 1 January 2026 (`EPOCH` in `js/app.v1.js`). Answers come from `ANSWERS` in order. Once the list runs out, each later pass uses a new seeded shuffle, so every player still gets the same word.

## Updating files

CSS, JS, icons and the manifest have a version number in their name, like `app.v1.js`. When you change one, rename it to the next version (`app.v2.js`), update the references to it in `index.html` and `sw.js`, and bump `VERSION` in `sw.js`. That way browsers and GitHub Pages never serve a stale copy.

Settings, stats and saved games are kept in `localStorage` under keys that start with `fiveletters:`, so they don't clash with other games on the same domain.
