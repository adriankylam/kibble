// Kibble checks on top of .github/smoke.mjs. Called once per page, size and theme.
//   - every page shows the Kibble header with the same game switch, the right
//     game marked, and ?solo hides it;
//   - the switch links go to the other games;
//   - each new game can be played: Mines opens an area, a Nonogram can be
//     solved, Letters takes a word;
//   - (once) moving from an old address carries saved games over, keeps the
//     Fetch hash route, and never overwrites data already on the new address.
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const GAMES = [['', 'Fetch'], ['letters/', 'Letters'], ['sudoku/', 'Sudoku'], ['nonograms/', 'Nonograms'], ['minesweeper/', 'Mines'], ['solitaire/', 'Solitaire'], ['2048/', '2048']];
const NAMES = Object.fromEntries(GAMES);
const SWITCH = GAMES.map(([path, label]) => `/${path} ${label}`).join(' | ');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.ico': 'image/x-icon', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const root = resolve(process.argv[2] || 'public');
let movedChecked = false;

// Serves public/ for any https host, so old and new addresses can be faked.
async function serveFolder(route) {
  const url = new URL(route.request().url());
  let file = join(root, decodeURIComponent(url.pathname));
  if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, 'index.html');
  try { await route.fulfill({ status: 200, contentType: TYPES[extname(file)] || 'application/octet-stream', body: await readFile(file) }); }
  catch { await route.fulfill({ status: 404, body: 'not found' }); }
}

export default async function (page, { name, colorScheme, pagePath, fail }) {
  const current = await page.locator('.kb-switch a[aria-current="page"]').textContent().catch(() => null);
  if (current !== NAMES[pagePath]) fail(`switch marks "${current}", expected "${NAMES[pagePath]}"`);
  if (!(await page.locator('.kb-head .kb-brand').isVisible())) fail('Kibble brand is not visible');
  const shown = await page.locator('.kb-switch').evaluate((el) => getComputedStyle(el).display);
  if (!/flex/.test(shown)) fail(`Kibble header is unstyled (${shown})`);
  const links = await page.locator('.kb-switch a').evaluateAll((as) => as.map((a) => `${a.getAttribute('href')} ${a.textContent}`).join(' | '));
  if (links !== SWITCH) fail(`game switch differs from the others: ${links}`);

  if (colorScheme === 'dark') {
    // ?solo: just the game.
    await page.goto(page.url().replace(/[?#].*$/, '') + '?solo', { waitUntil: 'networkidle' });
    if (await page.locator('.kb-head').isVisible() || await page.locator('.mini-bar').isVisible()) fail('?solo still shows the header');
  }
  if (name === 'phone' && colorScheme === 'light') await playGame(page, pagePath, fail);

  if (name !== 'desktop' || colorScheme !== 'light') return;
  const next = pagePath === '' ? 'Letters' : 'Fetch';
  await page.locator('.kb-switch a', { hasText: next }).click();
  await page.waitForLoadState('networkidle');
  if ((await page.locator('.kb-switch a[aria-current="page"]').textContent()) !== next) fail(`switch link to ${next} did not open it`);

  if (movedChecked) return;
  movedChecked = true;
  const ctx = await page.context().browser().newContext({ serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/(wordle|2048|sudoku|kibble)\.adrianlam\.com\//, serveFolder);
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));

  // Saved games on the old Fetch and 2048 addresses.
  await p.goto('https://wordle.adrianlam.com/__blank__');
  await p.evaluate(() => {
    localStorage.setItem('fiveletters:stats', '{"played":42,"streak":7}');
    localStorage.setItem('fiveletters:settings', '{"hard":true}');
    localStorage.setItem('mini:theme', 'dark');
    localStorage.setItem('unrelated', 'x');
  });
  await p.goto('https://2048.adrianlam.com/__blank__');
  await p.evaluate(() => localStorage.setItem('2048:best', '8192'));
  // Something already saved on the new address must survive.
  await p.goto('https://kibble.adrianlam.com/__blank__');
  await p.evaluate(() => localStorage.setItem('fiveletters:settings', '{"hard":false}'));

  await p.goto('https://wordle.adrianlam.com/#practice');
  await p.waitForURL('https://kibble.adrianlam.com/**');
  await p.waitForLoadState('networkidle');
  const got = await p.evaluate(() => ({ url: location.href, stats: localStorage.getItem('fiveletters:stats'),
    settings: localStorage.getItem('fiveletters:settings'), theme: localStorage.getItem('mini:theme'),
    unrelated: localStorage.getItem('unrelated'), dataTheme: document.documentElement.dataset.theme }));
  if (got.url !== 'https://kibble.adrianlam.com/#practice') fail(`move from wordle.* ended at ${got.url}`);
  if (got.stats !== '{"played":42,"streak":7}') fail(`Fetch stats not carried over: ${got.stats}`);
  if (got.settings !== '{"hard":false}') fail(`existing data was overwritten: ${got.settings}`);
  if (got.theme !== 'dark' || got.dataTheme !== 'dark') fail(`theme not carried over: ${got.theme}/${got.dataTheme}`);
  if (got.unrelated !== null) fail('a key outside the games was copied');

  await p.goto('https://2048.adrianlam.com/');
  await p.waitForURL('https://kibble.adrianlam.com/2048/**');
  await p.waitForLoadState('networkidle');
  const best = await p.evaluate(() => [location.href, localStorage.getItem('2048:best'), document.getElementById('best').textContent]);
  if (best[0] !== 'https://kibble.adrianlam.com/2048/') fail(`move from 2048.* ended at ${best[0]}`);
  if (best[1] !== '8192' || best[2] !== '8192') fail(`2048 best score not carried over: ${best[1]} / shown ${best[2]}`);

  await p.goto('https://sudoku.adrianlam.com/');
  await p.waitForURL('https://kibble.adrianlam.com/sudoku/');
  for (const e of errors) fail(`move test: ${e}`);
  await ctx.close();
}

// A quick real game on each new page, with touch (phone size).
async function playGame(page, pagePath, fail) {
  if (pagePath === 'minesweeper/') {
    await page.locator('#c40').tap();
    const st = await page.evaluate(() => { const b = window.__mines.board; return { status: b.status, open: b.open.filter(Boolean).length }; });
    if (st.status !== 'playing' || st.open < 2) fail(`first tap in Mines should open an area (${JSON.stringify(st)})`);
  }
  if (pagePath === 'nonograms/') {
    await page.locator('.tile', { hasText: '#1' }).first().tap();
    await page.waitForSelector('#play:not([hidden])');
    const last = await page.evaluate(() => window.__nonograms.solveAllButOne());
    await page.locator('#g' + last).tap();
    if (await page.locator('#solved').isHidden()) fail('a solved nonogram did not show as solved');
    if (!(await page.locator('#solved-title').textContent()).includes('heart')) fail('the first picture should be a heart');
    // A zoomed-in 30×30 picture on a phone scrolls, with the column numbers pinned on top.
    await page.evaluate(() => { location.hash = 'p/x-bicycle'; });
    await page.waitForFunction(() => window.__nonograms.current && window.__nonograms.current.w === 30);
    const pinned = await page.evaluate(() => {
      window.__nonograms.zoomBy(2);
      const wrap = document.querySelector('#board-wrap'), cols = document.querySelector('.col-clues');
      const before = cols.getBoundingClientRect().top;
      wrap.scrollTop = 200;
      return { scrolls: wrap.scrollHeight > wrap.clientHeight, moved: Math.abs(cols.getBoundingClientRect().top - before) };
    });
    if (!pinned.scrolls || pinned.moved > 1) fail(`big board should scroll with pinned clues (${JSON.stringify(pinned)})`);
    const hinted = await page.evaluate(() => { window.__nonograms.hint(); return window.__nonograms.current.grid.some((v) => v); });
    if (!hinted) fail('a hint should mark a cell');
  }
  if (pagePath === 'solitaire/') {
    // Deal a known Klondike game, tap the stock, then tap a card that can move.
    await page.evaluate(() => window.__solitaire.deal('klondike', 12345));
    await page.locator('.card[data-at="stock"]').last().tap();
    if ((await page.evaluate(() => window.__solitaire.state.waste.length)) !== 1) fail('tapping the stock should turn a card over');
    const m = await page.evaluate(() => { const s = window.__solitaire; return s.S.moves(s.state).find((x) => x.from[0] === 't' || x.from === 'waste'); });
    if (m) {
      const before = await page.evaluate(() => window.__solitaire.state.moves);
      await page.locator(`.card[data-at="${m.from}"][data-i="${m.idx}"]`).tap();
      if ((await page.evaluate(() => window.__solitaire.state.moves)) <= before) fail('tapping a movable card should move it');
    }
    for (const g of ['spider', 'freecell']) {
      await page.evaluate((g) => { location.hash = g; }, g);
      await page.waitForFunction((g) => window.__solitaire.state.game === g, g);
      if ((await page.locator('.card').count()) !== (g === 'spider' ? 104 : 52)) fail(`${g} should show every card`);
    }
  }
  if (pagePath === 'letters/') {
    await page.keyboard.press('Escape'); // first-visit help
    const seed = await page.evaluate(() => window.__letters.wheel.seed);
    for (const ch of seed) await page.locator('#wheel .tile:not(.used)', { hasText: new RegExp('^' + ch.toUpperCase() + '$') }).first().tap();
    await page.locator('#btn-enter').tap();
    const found = await page.evaluate(() => window.__letters.found);
    if (!found.includes(seed)) fail(`tapping the full-wheel word ${seed} did not count it`);
  }
}
