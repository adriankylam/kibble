/* Kibble 1.1.0: bits shared by the games (Fetch, Letters, Sudoku, Nonograms, Mines, 2048).
 * Loaded as a classic script in each page's <head>, before the game's own
 * scripts, so a move from an old address finishes before a game reads storage.
 *
 * Moving from the old addresses. Each game used to live on its own subdomain,
 * and browsers keep saved games per address, so stats would be lost in the
 * move. While the old subdomains point at this same Worker:
 *   1. On an old subdomain, this script gathers the games' saved data
 *      (only the keys listed in KEYS), puts it in the URL fragment, and goes
 *      to the same game on HOME. A fragment is never sent to any server.
 *   2. On HOME, it copies that data into storage, skipping any key that is
 *      already there (so a stale link can never overwrite newer progress),
 *      then removes the fragment from the address bar.
 * Once the old subdomains are switched to plain 301 redirects, step 1 stops
 * running and this is harmless.
 *
 * ?solo on any game's URL hides the site bar and the Kibble header (adds
 * .kb-solo to <html> before first paint), for linking to just one game.
 *
 * It also scrolls the game switch so the current game shows on narrow
 * screens, and registers the offline service worker. No network requests of
 * its own. */
(function () {
  'use strict';
  var HOME = 'https://kibble.adrianlam.com';
  var OLD = { 'wordle.adrianlam.com': '/', '2048.adrianlam.com': '/2048/', 'sudoku.adrianlam.com': '/sudoku/' };
  var KEYS = /^(fiveletters:[a-z]+|2048:(game|best)|sudoku|mini:theme)$/;
  var TAG = '#kibble-import=';

  function store() { try { return window.localStorage; } catch (e) { return null; } }
  function b64encode(text) {
    var bytes = new TextEncoder().encode(text), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64decode(text) {
    var bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  var oldPath = OLD[location.hostname];
  if (oldPath) {
    var s = store(), data = {}, any = false;
    if (s) for (var i = 0; i < s.length; i++) {
      var k = s.key(i);
      if (KEYS.test(k)) { data[k] = s.getItem(k); any = true; }
    }
    var target = HOME + oldPath + (any ? TAG + b64encode(JSON.stringify({ hash: location.hash, data: data })) : location.hash);
    document.documentElement.hidden = true;
    // Drop the old address's service worker so it can't serve stale pages there.
    var done = false, go = function () { if (!done) { done = true; location.replace(target); } };
    if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
      navigator.serviceWorker.getRegistrations()
        .then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); })
        .then(go, go);
      setTimeout(go, 800);
    } else go();
    return;
  }

  if (location.hash.indexOf(TAG) === 0) {
    var hash = '';
    try {
      var payload = JSON.parse(b64decode(location.hash.slice(TAG.length)));
      var st = store();
      if (st && payload && typeof payload.data === 'object') {
        Object.keys(payload.data).forEach(function (key) {
          var v = payload.data[key];
          if (KEYS.test(key) && typeof v === 'string' && st.getItem(key) === null) st.setItem(key, v);
        });
      }
      if (typeof payload.hash === 'string' && /^#[\w-]*$/.test(payload.hash)) hash = payload.hash;
    } catch (e) { /* a broken link just imports nothing */ }
    history.replaceState(null, '', location.pathname + location.search + hash);
  }

  if (/[?&]solo(=|&|$)/.test(location.search)) document.documentElement.classList.add('kb-solo');

  document.addEventListener('DOMContentLoaded', function () {
    var sw = document.querySelector('.kb-switch'), cur = sw && sw.querySelector('[aria-current="page"]');
    if (cur && sw.scrollWidth > sw.clientWidth) sw.scrollLeft = cur.offsetLeft - sw.offsetLeft - (sw.clientWidth - cur.offsetWidth) / 2;
  });

  var secure = location.protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].indexOf(location.hostname) >= 0;
  if (secure && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(function () { /* offline use just isn't available */ });
  }
})();
