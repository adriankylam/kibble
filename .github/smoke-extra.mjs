// Kibble checks on top of .github/smoke.mjs. Called once per page, size and theme.
//   - every page shows the Kibble header with the right game marked;
//   - the switch links go to the other games;
//   - (once) moving from an old address carries saved games over, keeps the
//     Fetch hash route, and never overwrites data already on the new address.
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const NAMES = { '': 'Fetch', '2048/': '2048', 'sudoku/': 'Sudoku' };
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

  if (name !== 'desktop' || colorScheme !== 'light') return;
  const next = pagePath === '' ? '2048' : 'Fetch';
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
