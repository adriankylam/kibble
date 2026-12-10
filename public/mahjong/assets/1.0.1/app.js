// Mahjong page: draws the board, handles taps, undo, hints, shuffles, zoom,
// saving and stats. Rules and layouts live in mahjong.js, tile faces in
// tiles.js.
(function () {
  'use strict';

  var M = Mahjong;
  var PREFS = 'mahjong:prefs', STATS = 'mahjong:stats', GAME = 'mahjong:game:';
  var ZOOMS = [1, 1.5, 2];
  var $ = function (q) { return document.querySelector(q); };
  var board = $('#board'), felt = $('#felt');

  var store = (function () {
    try { localStorage.setItem('mahjong:test', '1'); localStorage.removeItem('mahjong:test'); return localStorage; }
    catch (e) { return null; }
  })();
  function read(k, d) { if (!store) return d; try { var v = JSON.parse(store.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { if (store) try { store.setItem(k, JSON.stringify(v)); } catch (e) { /* full */ } }

  var prefs = Object.assign({ layout: 'turtle', dim: true, zoom: 0 }, read(PREFS, {}));
  var stats = read(STATS, {});

  var st = null, pos = null, history = [], elapsed = 0, startedAt = 0, tick = 0, done = false, counted = false;
  var els = [], sel = -1;

  document.body.insertAdjacentHTML('afterbegin', MahjongTiles.defs());
  M.LAYOUTS.forEach(function (L) {
    var o = document.createElement('option');
    o.value = L.id; o.textContent = L.name + ' · ' + M.positions(L.id).length;
    $('#layout').appendChild(o);
  });

  /* ---------- Games, saving, stats ---------- */

  function statFor(id) { return stats[id] || (stats[id] = { played: 0, won: 0, streak: 0, best: 0 }); }

  function newGame(id, seed) {
    if (st && !done && counted) { statFor(st.layout).streak = 0; write(STATS, stats); } // giving up ends the streak
    id = M.layout(id || prefs.layout).id;
    st = M.deal(id, seed || Math.floor(Math.random() * 1e9) + 1);
    history = []; elapsed = 0; startedAt = 0; done = false; counted = false; sel = -1;
    stopClock();
    prefs.layout = id; write(PREFS, prefs);
    buildBoard(); layout(true); status(); save();
    $('#won').hidden = true;
  }
  function save() {
    if (!st) return;
    write(GAME + st.layout, { st: st, history: history.slice(-200), elapsed: currentTime(), done: done, counted: counted });
  }
  function load(id) {
    var g = read(GAME + id, null);
    if (!g || !g.st || g.st.layout !== id || !g.st.faces || g.st.faces.length !== M.positions(id).length) return false;
    st = g.st; history = g.history || []; elapsed = g.elapsed || 0; startedAt = 0; done = !!g.done; counted = !!g.counted; sel = -1;
    prefs.layout = id; write(PREFS, prefs);
    buildBoard(); layout(true); status();
    $('#won').hidden = !done;
    if (done) showWon(false);
    return true;
  }
  function switchLayout(id) {
    id = M.layout(id).id;
    if (st) { stopClock(); save(); }
    if (!load(id)) newGame(id);
    $('#layout').value = id;
    if (location.hash.slice(1) !== id) window.history.replaceState(null, '', location.pathname + location.search + '#' + id);
  }

  /* ---------- Clock ---------- */

  function currentTime() { return elapsed + (startedAt ? Date.now() - startedAt : 0); }
  function startClock() {
    if (startedAt || done) return;
    startedAt = Date.now();
    clearInterval(tick);
    tick = setInterval(function () { $('#time').textContent = fmt(currentTime()); }, 500);
  }
  function stopClock() { if (startedAt) { elapsed += Date.now() - startedAt; startedAt = 0; } clearInterval(tick); }
  function fmt(ms) { var s = Math.floor(ms / 1000), m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); }

  function status() {
    var open = done ? 0 : M.pairs(st).length;
    $('#pairs').textContent = open;
    $('#left').textContent = M.left(st);
    $('#time').textContent = fmt(currentTime());
    $('#undo').disabled = !history.length || done;
    $('#shuffle').disabled = done || M.left(st) < 4;
    var stuck = !done && open === 0;
    $('#stuck').hidden = !stuck;
    $('#shuffle').classList.toggle('nudge', stuck);
    var s = statFor(st.layout);
    $('#record').textContent = M.layout(st.layout).name.replace(/ \(.*\)$/, '') + ' · ' + pos.length + ' tiles' +
      (s.played ? ' · ' + s.won + ' of ' + s.played + ' cleared' + (s.best ? ' · best ' + fmt(s.best) : '') : '');
    var pr = st.gone.map(function (g) { return !g; });
    for (var i = 0; i < els.length; i++) {
      els[i].classList.toggle('gone', st.gone[i]);
      els[i].classList.toggle('blocked', !st.gone[i] && !M.isFree(pos, i, pr));
      els[i].classList.toggle('sel', i === sel);
    }
  }

  /* ---------- Board ---------- */

  function buildBoard() {
    pos = M.positions(st.layout);
    board.textContent = '';
    els = pos.map(function (p, i) {
      var el = document.createElement('div');
      el.className = 'tile';
      el.dataset.i = i;
      el.style.zIndex = i + 1;
      board.appendChild(el);
      return el;
    });
    paintFaces();
  }
  function paintFaces() {
    els.forEach(function (el, i) {
      el.innerHTML = '<svg aria-hidden="true"><use href="#mj-' + st.faces[i] + '"/></svg>';
      el.setAttribute('aria-label', M.faceName(st.faces[i]));
    });
  }

  // Tile size: the whole board fits the felt's width and the screen height,
  // times the zoom.
  function layout(instant) {
    var cols = 0, rows = 0, levels = 0;
    pos.forEach(function (p) { cols = Math.max(cols, p.x + 2); rows = Math.max(rows, p.y + 2); levels = Math.max(levels, p.z); });
    var cs = getComputedStyle(felt);
    var W = felt.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var top = felt.getBoundingClientRect().top + window.scrollY;
    var H = Math.max(260, innerHeight - top - 70);
    var depth = 0.24; // level step, in half-tiles
    var u = Math.min(W / (cols + depth * (levels + 1)), H / (rows * 1.3 + depth * (levels + 1)), 36);
    u *= ZOOMS[prefs.zoom] || 1;
    var d = Math.max(2, u * depth);
    board.style.setProperty('--tw', (2 * u - 1).toFixed(1) + 'px');
    board.style.setProperty('--th', (2.6 * u - 1).toFixed(1) + 'px');
    board.style.setProperty('--d', Math.max(2, d * 0.8).toFixed(1) + 'px');
    board.style.width = Math.ceil(cols * u + d * (levels + 1)) + 'px';
    board.style.height = Math.ceil(rows * 1.3 * u + d * (levels + 1)) + 'px';
    felt.classList.toggle('zoomed', prefs.zoom > 0);
    $('#zoom-label').textContent = prefs.zoom ? ZOOMS[prefs.zoom] + '×' : 'Zoom';
    if (instant) board.classList.add('instant');
    pos.forEach(function (p, i) {
      var x = p.x * u + (levels - p.z) * d, y = p.y * 1.3 * u + (levels - p.z) * d;
      els[i].style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    });
    if (instant) { void board.offsetWidth; board.classList.remove('instant'); }
  }

  /* ---------- Playing ---------- */

  function began() {
    startClock();
    if (!counted) { counted = true; statFor(st.layout).played++; write(STATS, stats); }
  }

  function tap(i) {
    if (done || st.gone[i]) return;
    clearHint();
    if (!M.free(st, i)) { shake(els[i]); return; }
    if (sel === i) { sel = -1; status(); return; }
    if (sel >= 0 && M.canPair(st, sel, i)) {
      history.push({ p: [sel, i] });
      began();
      M.remove(st, sel, i);
      sel = -1;
      after();
      return;
    }
    sel = i;
    status();
  }
  function after() {
    status(); save();
    if (M.won(st)) win();
  }
  function undo() {
    if (!history.length || done) return;
    var h = history.pop();
    if (h.p) { st.gone[h.p[0]] = false; st.gone[h.p[1]] = false; st.moves--; }
    if (h.f) { st.faces = h.f; st.shuffles = Math.max(0, st.shuffles - 1); paintFaces(); }
    sel = -1; clearHint();
    status(); save();
  }
  function shuffle() {
    if (done || M.left(st) < 4) return;
    var before = st.faces.slice();
    if (!M.reshuffle(st, Math.floor(Math.random() * 1e9) + 1)) { toast('These tiles can\'t be shuffled. Undo a few moves instead.'); return; }
    history.push({ f: before });
    began();
    sel = -1; clearHint();
    paintFaces(); status(); save();
    board.classList.add('instant');
    els.forEach(function (el) { if (!el.classList.contains('gone')) { el.style.opacity = '0'; } });
    void board.offsetWidth; board.classList.remove('instant');
    els.forEach(function (el) { el.style.opacity = ''; });
  }

  function win() {
    stopClock();
    done = true; sel = -1;
    var s = statFor(st.layout), t = currentTime();
    s.won++; s.streak++;
    if (!s.best || t < s.best) s.best = t;
    write(STATS, stats);
    save(); status();
    board.classList.add('cheer');
    setTimeout(function () { board.classList.remove('cheer'); }, 1400);
    if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
    showWon(true);
  }
  function showWon(fresh) {
    var s = statFor(st.layout), t = currentTime();
    $('#won-title').textContent = M.layout(st.layout).name.replace(/ \(.*\)$/, '') + ' cleared!';
    $('#won-sub').textContent = fmt(t) +
      (st.shuffles ? ' · ' + st.shuffles + (st.shuffles === 1 ? ' shuffle' : ' shuffles') : ' · no shuffles') +
      (s.best && s.best < t ? ' · best ' + fmt(s.best) : fresh && s.best === t && s.won > 1 ? ' · new best' : '') +
      (s.streak > 1 ? ' · ' + s.streak + ' in a row' : '');
    $('#won').hidden = false;
  }

  var hintTimer = 0;
  function hint() {
    if (done) return;
    clearHint();
    var list = M.pairs(st);
    if (!list.length) { toast('No pairs left. Shuffle or undo.'); return; }
    // Prefer a pair with the picked tile in it.
    var m = list.filter(function (x) { return x.a === sel || x.b === sel; })[0] || list[0];
    els[m.a].classList.add('tip'); els[m.b].classList.add('tip');
    hintTimer = setTimeout(clearHint, 1600);
  }
  function clearHint() { clearTimeout(hintTimer); els.forEach(function (el) { el.classList.remove('tip'); }); }

  function shake(el) { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); }
  var toastTimer = 0;
  function toast(text) {
    var el = $('#toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = text; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function zoom(step) {
    var z = Math.max(0, Math.min(ZOOMS.length - 1, prefs.zoom + step));
    if (step === 0) z = (prefs.zoom + 1) % ZOOMS.length;
    if (z === prefs.zoom) return;
    var ratio = function (at, size, view) { return size > view ? at / (size - view) : 0.5; };
    var fx = ratio(felt.scrollLeft, felt.scrollWidth, felt.clientWidth), fy = ratio(felt.scrollTop, felt.scrollHeight, felt.clientHeight);
    prefs.zoom = z; write(PREFS, prefs);
    layout(true);
    // Keep the same part of the board in view.
    felt.scrollLeft = fx * (felt.scrollWidth - felt.clientWidth);
    felt.scrollTop = fy * (felt.scrollHeight - felt.clientHeight);
  }

  /* ---------- Controls ---------- */

  // pointerup, not click, so a scroll on a zoomed board doesn't pick a tile.
  var down = null;
  board.addEventListener('pointerdown', function (e) { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  board.addEventListener('pointerup', function (e) {
    if (!down || down.id !== e.pointerId || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) { down = null; return; }
    down = null;
    var el = e.target.closest('.tile');
    if (el) tap(+el.dataset.i);
  });
  board.addEventListener('pointercancel', function () { down = null; });

  $('#layout').addEventListener('change', function () { switchLayout(this.value); this.blur(); });
  $('#new').addEventListener('click', function () { newGame(st.layout); });
  $('#again').addEventListener('click', function () { newGame(st.layout); });
  $('#undo').addEventListener('click', undo);
  $('#stuck-undo').addEventListener('click', undo);
  $('#hint').addEventListener('click', hint);
  $('#shuffle').addEventListener('click', shuffle);
  $('#stuck-shuffle').addEventListener('click', shuffle);
  $('#zoom').addEventListener('click', function () { zoom(0); });
  $('#restart').addEventListener('click', function () {
    if (!history.length || done) return;
    var seed = st.seed;
    st = M.deal(st.layout, seed);
    history = []; sel = -1;
    paintFaces(); status(); save();
    toast('Back to the start of this board.');
  });
  $('#dim').checked = prefs.dim;
  board.classList.toggle('dim', prefs.dim);
  $('#dim').addEventListener('change', function () { prefs.dim = this.checked; write(PREFS, prefs); board.classList.toggle('dim', prefs.dim); });

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
    if (e.target.closest && e.target.closest('input, select, textarea')) return;
    var k = e.key.toLowerCase();
    if (k === 'z' || k === 'u') undo();
    else if (k === 'h') hint();
    else if (k === 's') shuffle();
    else if (k === 'n') newGame(st.layout);
    else if (k === 'l') { var ids = M.LAYOUTS.map(function (L) { return L.id; }); switchLayout(ids[(ids.indexOf(st.layout) + 1) % ids.length]); }
    else if (k === '+' || k === '=') zoom(1);
    else if (k === '-') zoom(-1);
    else if (k === 'escape' && sel >= 0) { sel = -1; status(); }
    else return;
    e.preventDefault();
  });

  var rz = 0;
  addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (st) layout(true); }, 120); });
  document.addEventListener('visibilitychange', function () {
    if (!st) return;
    if (document.hidden) { stopClock(); save(); } else if (counted && !done) startClock();
  });
  addEventListener('pagehide', function () { if (st) { stopClock(); save(); } });
  addEventListener('hashchange', function () { var id = location.hash.slice(1); if (id && M.layout(id).id === id && id !== st.layout) switchLayout(id); });

  var first = location.hash.slice(1);
  switchLayout(first && M.layout(first).id === first ? first : prefs.layout);

  // For tests.
  window.__mahjong = {
    get state() { return st; },
    deal: function (id, seed) { newGame(id, seed); },
    tap: tap, undo: undo, shuffle: shuffle, hint: hint, M: M,
  };
})();
