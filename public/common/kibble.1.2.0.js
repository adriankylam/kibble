/* Kibble 1.2.0: bits shared by the games (Fetch, Letters, Sudoku, Nonograms,
 * Mines, Solitaire, 2048). Loaded as a classic script in each page's <head>.
 *
 * ?solo on any game's URL hides the site bar and the Kibble header (adds
 * .kb-solo to <html> before first paint), for linking to just one game.
 *
 * It also scrolls the game switch so the current game shows on narrow
 * screens, and registers the offline service worker. No network requests of
 * its own. */
(function () {
  'use strict';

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
