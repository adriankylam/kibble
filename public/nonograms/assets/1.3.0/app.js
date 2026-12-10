// Nonograms page: puzzle list, board drawing, input, undo, saving and stats.
// Rules and the solver are in nonogram.js; the picture pack is in puzzles.js.
(function () {
  'use strict';

  var PROGRESS = 'nonograms:progress', SOLVED = 'nonograms:solved', DAILY = 'nonograms:daily', PREFS = 'nonograms:prefs';
  var EPOCH = new Date(2026, 0, 1); // Daily #1, same start as Fetch
  var $ = function (s) { return document.querySelector(s); };
  var listEl = $('#list'), playEl = $('#play'), chapterEl = $('#chapter'), boardEl = $('#board'), timerEl = $('#timer');

  var store = (function () {
    try { localStorage.setItem('nonograms:test', '1'); localStorage.removeItem('nonograms:test'); return localStorage; }
    catch (e) { return null; }
  })();
  function read(key, fallback) {
    if (!store) return fallback;
    try { var v = JSON.parse(store.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function write(key, value) { if (store) try { store.setItem(key, JSON.stringify(value)); } catch (e) { /* full */ } }

  var progress = read(PROGRESS, {}), solvedTimes = read(SOLVED, {}), daily = read(DAILY, {}), prefs = read(PREFS, {});

  // Chapters: the first hand-drawn pack, the colour chapters from
  // chapters.js, then the big pictures from big.js. Every puzzle becomes
  // { id, name, rows ('#'/'.'), colors (a colour per cell, or one colour) }.
  var BIG = typeof NonogramBig !== 'undefined' ? NonogramBig : { pictures: [], pools: {} };
  var COLOR_CHAPTERS = typeof NonogramChapters !== 'undefined' ? NonogramChapters : [];
  var KEY = '123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  // One colour for each single-colour picture, shown once it's solved.
  var MONO = {
    's-heart': '#e04b3c', 's-paw': '#9a6334', 's-bell': '#d9a521', 's-tree': '#45a84f', 's-smile': '#e0a321', 's-note': '#8d5bd1',
    's-arrow': '#3b7dd8', 's-house': '#c4651d', 'm-pup': '#9a6334', 'm-fish': '#f39a2b', 'm-ghost': '#8d5bd1', 'm-sail': '#3b7dd8',
    'm-mushroom': '#e04b3c', 'm-apple': '#e04b3c', 'm-star': '#d9a521', 'm-coffee': '#5b3a1e', 'm-tree': '#2a6e3a', 'm-umbrella': '#f28cb1',
    'm-rocket': '#3b7dd8', 'm-cat': '#5a6069', 'l-cactus': '#45a84f', 'l-bowl': '#c4651d', 'l-lighthouse': '#a8322a', 'l-owl': '#9a6334',
    'l-teapot': '#3b7dd8', 'l-whale': '#24427a', 'x-dog': '#5a6069', 'x-teacup': '#e04b3c', 'x-butterfly': '#8d5bd1', 'x-anchor': '#24427a',
    'x-crown': '#d9a521', 'x-snail': '#c4651d', 'x-penguin': '#2b2d31', 'x-cat': '#5a6069', 'x-key': '#d9a521', 'x-guitar': '#9a6334',
    'x-elephant': '#5a6069', 'x-castle': '#8d5bd1', 'x-tortoise': '#2a6e3a', 'x-ship': '#5b3a1e', 'x-balloon': '#e04b3c', 'x-rabbit': '#9a6334',
    'x-lighthouse': '#a8322a', 'x-bicycle': '#3b7dd8',
  };
  var CHAPTERS = [];
  CHAPTERS.push({ id: 'warmup', name: 'Warm-up', blurb: 'Small grids to learn the ropes', puzzles: NonogramPack[0].puzzles.concat(NonogramPack[1].puzzles) });
  COLOR_CHAPTERS.forEach(function (ch) {
    CHAPTERS.push({ id: ch.id, name: ch.name, blurb: ch.blurb, credit: ch.credit, puzzles: ch.puzzles.map(function (p) {
      var colors = [];
      p.art.forEach(function (row) { for (var i = 0; i < row.length; i++) colors.push(row[i] === '.' ? null : p.palette[KEY.indexOf(row[i])]); });
      return { id: p.id, name: p.name, level: p.level, rows: p.art.map(function (r) { return r.replace(/[^.]/g, '#'); }), colors: colors };
    }) });
  });
  CHAPTERS.push({ id: 'large', name: 'Bigger and bolder', blurb: '15×15 up to 30×30', puzzles: NonogramPack[2].puzzles.concat(BIG.pictures) });
  var PACK = [], byId = {}, chapterOf = {};
  CHAPTERS.forEach(function (ch) {
    ch.puzzles = ch.puzzles.map(function (p) {
      var pz = Object.assign({ chapter: ch.id }, p);
      if (!pz.colors) pz.colors = MONO[pz.id] || null;
      PACK.push(pz); byId[pz.id] = pz;
      return pz;
    });
    chapterOf[ch.id] = ch;
  });

  /* ---------- Days and generated puzzles ---------- */

  function dayNumber(d) {
    var a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()), b = Date.UTC(EPOCH.getFullYear(), EPOCH.getMonth(), EPOCH.getDate());
    return Math.floor((a - b) / 864e5) + 1;
  }
  function isoDate(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  // Hard grids (15×15 and up) come from pools that tools/build-nonograms.mjs
  // checked: one answer, reachable by logic, but only with lookahead.
  function unpack(b64, size) {
    var bin = atob(b64), rows = [];
    for (var r = 0; r < size; r++) {
      var s = '';
      for (var c = 0; c < size; c++) { var i = r * size + c; s += bin.charCodeAt(i >> 3) & (128 >> (i & 7)) ? '#' : '.'; }
      rows.push(s);
    }
    return rows;
  }
  function pool(size) { return BIG.pools[size] || []; }
  var LEVEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };

  // Weekdays get a hard 15×15, weekends a hard 20×20.
  function dailyPuzzle(d) {
    var n = dayNumber(d), size = d.getDay() === 0 || d.getDay() === 6 ? 20 : 15, list = pool(size), pz;
    pz = { id: 'd-' + isoDate(d), name: 'Daily #' + n, daily: n, date: isoDate(d) };
    if (list.length) {
      var e = list[(n * 37) % list.length];
      pz.rows = unpack(e.g, size); pz.level = e.d;
    } else pz.rows = Nonogram.generate(size, size, Nonogram.seeded(n * 2654435761));
    return pz;
  }
  // 5×5 and 10×10 are made on the spot (line logic is enough); bigger sizes
  // pick from the hard pools. The seed is the pool position plus one.
  function randomPuzzle(size, seed) {
    var pz = { id: 'r-' + size + '-' + seed, name: size + '×' + size + ' random', random: size, seed: seed }, list = pool(size);
    if (size >= 15 && list.length) {
      var e = list[(seed - 1) % list.length];
      pz.rows = unpack(e.g, size); pz.level = e.d;
    } else { pz.rows = Nonogram.generate(size, size, Nonogram.seeded(seed)); pz.level = size <= 5 ? 'easy' : 'medium'; }
    return pz;
  }
  function newSeed(size) {
    var list = pool(size);
    return size >= 15 && list.length ? Math.floor(Math.random() * list.length) + 1 : Math.floor(Math.random() * 2147483647) + 1;
  }

  /* ---------- State of the open puzzle ---------- */

  var cur = null; // { pz, w, h, sol, cl, grid, undo, redo, elapsed, startedAt, done, bad, mistakes, hints }
  var tool = 1, cursor = 0, tick = 0, cells = [], rowClueEls = [], colClueEls = [];

  function open(pz) {
    var p = Nonogram.parse(pz.rows), saved = progress[pz.id], grid;
    grid = saved && saved.g && saved.g.length === p.w * p.h ? saved.g.split('').map(Number) : new Array(p.w * p.h).fill(0);
    cur = {
      pz: pz, w: p.w, h: p.h, sol: p.cells, cl: Nonogram.clues(p), grid: grid,
      undo: [], redo: [], elapsed: saved ? saved.t || 0 : 0, startedAt: 0,
      done: !!solvedTimes[pz.id] && grid.join('').replace(/2/g, '0') === p.cells.join(''),
      bad: {}, mistakes: saved ? saved.m || 0 : 0, hints: saved ? saved.h || 0 : 0,
    };
    if (saved && saved.b) saved.b.forEach(function (i) { cur.bad[i] = 1; });
    cursor = 0;
    var t = $('#toast'); if (t) t.classList.remove('show');
    listEl.hidden = true; chapterEl.hidden = true; playEl.hidden = false;
    var back = pz.chapter ? '#c/' + pz.chapter : '#';
    $('#play-back').setAttribute('href', back); $('#solved-back').setAttribute('href', back);
    $('#play-back-label').textContent = pz.chapter ? chapterOf[pz.chapter].name : 'Puzzles';
    $('#solved-back').textContent = pz.chapter ? 'Back to ' + chapterOf[pz.chapter].name : 'All puzzles';
    build(); render();
    if (!cur.done) startClock();
    showSolved(cur.done);
    scrollTo(0, 0);
    boardEl.focus({ preventScroll: true });
  }

  function close() {
    if (cur) { stopClock(); saveProgress(); }
    cur = null;
    playEl.hidden = true; chapterEl.hidden = true; listEl.hidden = false;
    renderList();
  }

  function openChapter(ch) {
    if (cur) { stopClock(); saveProgress(); }
    cur = null;
    playEl.hidden = true; listEl.hidden = true; chapterEl.hidden = false;
    var done = 0, html = '';
    ch.puzzles.forEach(function (p, k) {
      var s = solvedTimes[p.id], pr = progress[p.id], w = p.rows[0].length, h = p.rows.length;
      if (s) done++;
      var inner = s ? thumb(p.rows, null, true, p) : pr && /1/.test(pr.g) ? thumb(p.rows, pr.g, false) : '<span class="q">' + (k + 1) + '</span>';
      var label = s ? p.name + ', solved in ' + fmt(s) : ch.name + ' ' + (k + 1) + ', ' + w + ' by ' + h + (pr ? ', in progress' : '');
      html += '<a class="tile' + (s ? ' is-done' : pr ? ' is-started' : '') + '" href="#p/' + p.id + '" aria-label="' + label + '">' +
        '<span class="thumb">' + inner + '</span><span class="name">' + (s ? p.name : w + '×' + h) + '</span>' +
        (s ? '<span class="time">' + fmt(s) + '</span>' : '') + '</a>';
    });
    $('#chapter-title').textContent = ch.name;
    $('#chapter-blurb').textContent = ch.blurb;
    $('#chapter-credit').textContent = ch.credit ? 'Our own pictures, inspired by ' + ch.credit + '.' : '';
    $('#chapter-credit').hidden = !ch.credit;
    $('#chapter-count').textContent = done + ' / ' + ch.puzzles.length;
    $('#chapter-bar').style.width = Math.round(done / ch.puzzles.length * 100) + '%';
    $('#chapter-tiles').innerHTML = html;
    scrollTo(0, 0);
  }

  function saveProgress() {
    if (!cur) return;
    if (cur.startedAt) { cur.elapsed += Date.now() - cur.startedAt; cur.startedAt = cur.done ? 0 : Date.now(); }
    var g = cur.grid.join('');
    if (/^0*$/.test(g) && !cur.elapsed) delete progress[cur.pz.id];
    else {
      var entry = { g: g, t: cur.elapsed }, bad = Object.keys(cur.bad).map(Number);
      if (cur.mistakes) entry.m = cur.mistakes;
      if (cur.hints) entry.h = cur.hints;
      if (bad.length) entry.b = bad;
      progress[cur.pz.id] = entry;
    }
    write(PROGRESS, progress);
  }

  function fmt(ms) {
    var s = Math.floor(ms / 1000), m = Math.floor(s / 60), h = Math.floor(m / 60);
    return (h ? h + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0');
  }
  function elapsed() { return cur.elapsed + (cur.startedAt ? Date.now() - cur.startedAt : 0); }
  function startClock() {
    if (!cur || cur.startedAt || cur.done) return;
    cur.startedAt = Date.now();
    clearInterval(tick);
    tick = setInterval(function () { timerEl.textContent = fmt(elapsed()); }, 500);
  }
  function stopClock() {
    if (cur && cur.startedAt) { cur.elapsed += Date.now() - cur.startedAt; cur.startedAt = 0; }
    clearInterval(tick);
  }

  /* ---------- Board ---------- */

  // The board fits the screen at zoom 1. Big boards on phones would get tiny
  // cells, so they start at a finger-sized minimum and scroll, with the clues
  // pinned to the top and left edges. Zoom (+/−) is saved per board size.
  var COARSE = matchMedia('(pointer: coarse)').matches;
  function wrapHeight() { return Math.max(300, innerHeight - (innerWidth <= 640 ? 200 : 250)); }
  function cellSize() {
    var maxRow = Math.max.apply(null, cur.cl.rows.map(function (c) { return Math.max(1, c.length); }));
    var maxCol = Math.max.apply(null, cur.cl.cols.map(function (c) { return Math.max(1, c.length); }));
    var availW = Math.min(innerWidth - 36, 736), availH = wrapHeight();
    var fit = Math.floor(Math.min((availW - 8) / (cur.w + maxRow * 0.62), (availH - 8) / (cur.h + maxCol * 0.62)));
    fit = Math.max(COARSE ? 17 : 12, Math.min(38, fit));
    var zoom = (prefs.zoom || {})[cur.w] || 1;
    return { cell: Math.max(10, Math.min(60, Math.round(fit * zoom))), maxRow: maxRow, maxCol: maxCol };
  }
  function zoomBy(f) {
    var z = prefs.zoom || (prefs.zoom = {}), now = z[cur.w] || 1, next = Math.max(0.5, Math.min(3, now * f));
    if (Math.abs(next - 1) < 0.05) next = 1;
    if (next === now) return;
    var wrap = boardEl.parentNode, cx = (wrap.scrollLeft + wrap.clientWidth / 2) / wrap.scrollWidth, cy = (wrap.scrollTop + wrap.clientHeight / 2) / wrap.scrollHeight;
    if (next === 1) delete z[cur.w]; else z[cur.w] = +next.toFixed(3);
    write(PREFS, prefs);
    build(); render();
    wrap.scrollLeft = cx * wrap.scrollWidth - wrap.clientWidth / 2;
    wrap.scrollTop = cy * wrap.scrollHeight - wrap.clientHeight / 2;
  }

  function build() {
    var s = cellSize();
    boardEl.style.setProperty('--cell', s.cell + 'px');
    boardEl.parentNode.style.maxHeight = wrapHeight() + 'px';
    boardEl.style.setProperty('--w', cur.w);
    boardEl.style.setProperty('--h', cur.h);
    boardEl.style.setProperty('--row-clues', s.maxRow);
    boardEl.style.setProperty('--col-clues', s.maxCol);
    boardEl.textContent = '';
    cells = []; rowClueEls = []; colClueEls = [];

    var corner = document.createElement('div');
    corner.className = 'corner';
    corner.setAttribute('aria-hidden', 'true');
    boardEl.appendChild(corner);

    var colsEl = document.createElement('div');
    colsEl.className = 'col-clues';
    colsEl.setAttribute('aria-hidden', 'true');
    cur.cl.cols.forEach(function (clue, c) {
      var el = document.createElement('div');
      el.className = 'clue col' + (c % 5 === 4 && c < cur.w - 1 ? ' edge' : '');
      el.innerHTML = (clue.length ? clue : [0]).map(function (n) { return '<span>' + n + '</span>'; }).join('');
      colsEl.appendChild(el); colClueEls.push(el);
    });
    boardEl.appendChild(colsEl);

    var rowsEl = document.createElement('div');
    rowsEl.className = 'row-clues';
    rowsEl.setAttribute('aria-hidden', 'true');
    cur.cl.rows.forEach(function (clue, r) {
      var el = document.createElement('div');
      el.className = 'clue row' + (r % 5 === 4 && r < cur.h - 1 ? ' edge' : '');
      el.innerHTML = (clue.length ? clue : [0]).map(function (n) { return '<span>' + n + '</span>'; }).join('');
      rowsEl.appendChild(el); rowClueEls.push(el);
    });
    boardEl.appendChild(rowsEl);

    var grid = document.createElement('div');
    grid.className = 'cells';
    for (var r = 0; r < cur.h; r++) {
      var rowEl = document.createElement('div');
      rowEl.className = 'grow'; rowEl.setAttribute('role', 'row');
      for (var c = 0; c < cur.w; c++) {
        var el = document.createElement('div'), i = r * cur.w + c;
        el.className = 'cell';
        el.id = 'g' + i;
        el.dataset.i = i;
        el.setAttribute('role', 'gridcell');
        if (c % 5 === 4 && c < cur.w - 1) el.classList.add('vr');
        if (r % 5 === 4 && r < cur.h - 1) el.classList.add('hr');
        rowEl.appendChild(el); cells.push(el);
      }
      grid.appendChild(rowEl);
    }
    boardEl.appendChild(grid);
    $('#play-title').textContent = title();
  }

  function subline() {
    var bits = [cur.w + '×' + cur.h];
    if (cur.pz.level) bits.push(LEVEL[cur.pz.level]);
    if (cur.mistakes) bits.push(cur.mistakes + ' mistake' + (cur.mistakes > 1 ? 's' : ''));
    if (cur.hints) bits.push(cur.hints + ' hint' + (cur.hints > 1 ? 's' : ''));
    return bits.join(' · ');
  }

  function title() {
    var pz = cur.pz;
    if (pz.daily) return pz.name;
    if (pz.random) return pz.name;
    var ch = chapterOf[pz.chapter], n = ch.puzzles.indexOf(pz) + 1;
    return cur.done ? pz.name : ch.name + ' ' + n;
  }

  function render() {
    var g = cur.grid, w = cur.w, h = cur.h, r, c;
    for (var i = 0; i < cells.length; i++) {
      var cls = 'cell' + (g[i] === 1 ? ' on' : g[i] === 2 ? ' x' : '') + (g[i] && cur.bad[i] ? ' bad' : '');
      if ((i % w) % 5 === 4 && i % w < w - 1) cls += ' vr';
      if (((i / w) | 0) % 5 === 4 && ((i / w) | 0) < h - 1) cls += ' hr';
      if (i === cursor && !cur.done) cls += ' cursor';
      if (cells[i].className !== cls && !cells[i].classList.contains('flash')) cells[i].className = cls;
      cells[i].setAttribute('aria-label', 'Row ' + ((i / w | 0) + 1) + ', column ' + (i % w + 1) + ': ' + (g[i] === 1 ? 'filled' : g[i] === 2 ? 'crossed' : 'empty'));
    }
    for (r = 0; r < h; r++) rowClueEls[r].classList.toggle('done', Nonogram.lineDone(Nonogram.row(g, w, r), cur.cl.rows[r]));
    for (c = 0; c < w; c++) colClueEls[c].classList.toggle('done', Nonogram.lineDone(Nonogram.col(g, w, h, c), cur.cl.cols[c]));
    var cr = cursor / w | 0, cc = cursor % w;
    rowClueEls.forEach(function (el, k) { el.classList.toggle('hot', k === cr); });
    colClueEls.forEach(function (el, k) { el.classList.toggle('hot', k === cc); });
    boardEl.setAttribute('aria-activedescendant', 'g' + cursor);
    boardEl.classList.toggle('done', cur.done);
    paint();
    timerEl.textContent = fmt(elapsed());
    $('#play-sub').textContent = subline();
    $('#undo').disabled = !cur.undo.length || cur.done;
    $('#redo').disabled = !cur.redo.length || cur.done;
    document.querySelectorAll('[data-tool]').forEach(function (b) { b.setAttribute('aria-checked', String(+b.dataset.tool === tool)); });
  }

  // A solved picture shows in its colours.
  function colorOf(pz, i) { return !pz.colors ? null : typeof pz.colors === 'string' ? pz.colors : pz.colors[i]; }
  function paint() {
    for (var i = 0; i < cells.length; i++) {
      var c = cur.done && cur.sol[i] ? colorOf(cur.pz, i) : null;
      if (c) cells[i].style.setProperty('--c', c); else cells[i].style.removeProperty('--c');
    }
  }

  /* ---------- Changes, undo and winning ---------- */

  // With "show mistakes straight away" on, a wrong fill becomes a red cross
  // (and a wrong cross a red fill), and the mistake is counted.
  function wrong(i, v) { return (v === 1 && !cur.sol[i]) || (v === 2 && cur.sol[i]); }
  function apply(changes) {
    if (!changes.length || cur.done) return;
    if (prefs.assist) changes.forEach(function (ch) {
      if (wrong(ch[0], ch[2])) { ch[2] = ch[2] === 1 ? 2 : 1; cur.bad[ch[0]] = 1; cur.mistakes++; }
    });
    var hit = prefs.assist && changes.some(function (ch) { return cur.bad[ch[0]] && ch[1] === 0; });
    changes.forEach(function (ch) { cur.grid[ch[0]] = ch[2]; });
    if (hit) { toast('Mistake'); if (navigator.vibrate) navigator.vibrate(40); }
    cur.undo.push(changes); cur.redo = [];
    if (cur.undo.length > 500) cur.undo.shift();
    startClock();
    afterChange();
  }
  function afterChange() {
    var filled = cur.grid.map(function (v) { return v === 1 ? 1 : 0; }).join('');
    if (filled === cur.sol.join('')) win();
    render(); saveProgress();
  }
  function undo() {
    var ch = cur.undo.pop(); if (!ch || cur.done) return;
    for (var k = ch.length - 1; k >= 0; k--) cur.grid[ch[k][0]] = ch[k][1];
    cur.redo.push(ch); afterChange();
  }
  function redo() {
    var ch = cur.redo.pop(); if (!ch || cur.done) return;
    ch.forEach(function (x) { cur.grid[x[0]] = x[2]; });
    cur.undo.push(ch); afterChange();
  }

  function win() {
    stopClock();
    cur.done = true;
    for (var i = 0; i < cur.grid.length; i++) if (cur.grid[i] === 2) cur.grid[i] = 0;
    cur.bad = {};
    var best = solvedTimes[cur.pz.id];
    if (!best || cur.elapsed < best) solvedTimes[cur.pz.id] = cur.elapsed;
    write(SOLVED, solvedTimes);
    if (cur.pz.daily) {
      var last = daily.last;
      if (last !== cur.pz.daily) {
        var today = dayNumber(new Date());
        if (cur.pz.daily === today) {
          daily.streak = last === today - 1 ? (daily.streak || 0) + 1 : 1;
          daily.best = Math.max(daily.best || 0, daily.streak);
          daily.last = today;
        }
        daily.count = (daily.count || 0) + 1;
        write(DAILY, daily);
      }
    }
    if (navigator.vibrate) navigator.vibrate([15, 30, 15]);
    // Reveal: cells pop in a sweep from the top-left.
    boardEl.classList.add('reveal');
    cells.forEach(function (el, k) { el.style.setProperty('--d', ((k / cur.w | 0) + (k % cur.w)) * 18 + 'ms'); });
    setTimeout(function () { boardEl.classList.remove('reveal'); }, 1400);
    $('#play-title').textContent = title();
    showSolved(true);
    announce('Solved' + (cur.pz.daily || cur.pz.random ? '' : ': ' + cur.pz.name) + ', in ' + fmt(cur.elapsed));
  }

  function showSolved(on) {
    $('#solved').hidden = !on;
    $('#tools').hidden = on;
    $('#hint').hidden = on;
    if (!on) return;
    var pz = cur.pz, t = solvedTimes[pz.id];
    $('#solved-title').textContent = pz.daily ? 'Daily #' + pz.daily + ' solved' : pz.random ? 'Solved' : pz.name;
    var sub = 'Time ' + fmt(cur.elapsed || t || 0);
    if (cur.mistakes) sub += ' · ' + cur.mistakes + ' mistake' + (cur.mistakes > 1 ? 's' : '');
    if (cur.hints) sub += ' · ' + cur.hints + ' hint' + (cur.hints > 1 ? 's' : '');
    if (t && cur.elapsed > t) sub += ' · best ' + fmt(t);
    if (pz.daily && daily.streak && daily.last === dayNumber(new Date())) sub += ' · ' + daily.streak + '-day streak';
    $('#solved-sub').textContent = sub;
    var next = nextPuzzle();
    $('#next').textContent = pz.random ? 'Another one' : next ? 'Next picture' : 'All chapters';
  }
  // Next unsolved picture in the same chapter, then in the chapters after it.
  function nextPuzzle() {
    if (cur.pz.random || cur.pz.daily) return null;
    var list = chapterOf[cur.pz.chapter].puzzles, start = list.indexOf(cur.pz), k;
    for (k = start + 1; k < list.length; k++) if (!solvedTimes[list[k].id]) return list[k];
    for (k = 0; k < start; k++) if (!solvedTimes[list[k].id]) return list[k];
    var at = PACK.indexOf(cur.pz);
    for (k = at + 1; k < PACK.length; k++) if (!solvedTimes[PACK[k].id]) return PACK[k];
    return null;
  }

  function check() {
    var wrong = [];
    for (var i = 0; i < cur.grid.length; i++) {
      if ((cur.grid[i] === 1 && !cur.sol[i]) || (cur.grid[i] === 2 && cur.sol[i])) wrong.push(i);
    }
    wrong.forEach(function (i) {
      cells[i].classList.add('flash');
      setTimeout(function () { cells[i].classList.remove('flash'); render(); }, 1600);
    });
    var msg = wrong.length ? wrong.length + ' mistake' + (wrong.length > 1 ? 's' : '') + ' (marked in red)' : 'No mistakes so far';
    toast(msg);
    announce(msg);
  }

  // Hint: point out a wrong cell if there is one; otherwise find a cell that
  // one row or column settles from what's already marked, and mark it.
  function hint() {
    if (!cur || cur.done) return;
    var i, w = cur.w, h = cur.h;
    for (i = 0; i < cur.grid.length; i++) if (cur.grid[i] && wrong(i, cur.grid[i])) {
      cursor = i; render();
      cells[i].classList.add('flash');
      (function (k) { setTimeout(function () { cells[k].classList.remove('flash'); render(); }, 1600); })(i);
      toast('This cell is wrong'); announce('Row ' + ((i / w | 0) + 1) + ', column ' + (i % w + 1) + ' is wrong');
      return;
    }
    var know = cur.grid.map(function (v) { return v === 1 ? 1 : v === 2 ? 0 : -1; });
    var found = null, k, r, c, line, res;
    for (r = 0; r < h && !found; r++) {
      line = know.slice(r * w, r * w + w); res = Nonogram.solveLine(line, cur.cl.rows[r]);
      if (res) for (k = 0; k < w; k++) if (line[k] === -1 && res[k] !== -1) { found = { i: r * w + k, v: res[k], el: rowClueEls[r], what: 'Row ' + (r + 1) }; break; }
    }
    for (c = 0; c < w && !found; c++) {
      line = []; for (r = 0; r < h; r++) line.push(know[r * w + c]);
      res = Nonogram.solveLine(line, cur.cl.cols[c]);
      if (res) for (k = 0; k < h; k++) if (line[k] === -1 && res[k] !== -1) { found = { i: k * w + c, v: res[k], el: colClueEls[c], what: 'Column ' + (c + 1) }; break; }
    }
    if (!found) { // Needs lookahead: reveal a filled cell next to what's known.
      var options = [];
      for (i = 0; i < know.length; i++) if (know[i] === -1 && cur.sol[i]) options.push(i);
      if (!options.length) return;
      i = options[Math.floor(Math.random() * options.length)];
      found = { i: i, v: 1, el: null, what: 'No single line settles a cell now, so here is one' };
    }
    cur.hints++;
    cursor = found.i;
    var was = prefs.assist; prefs.assist = false; // a hint is never a mistake
    apply([[found.i, cur.grid[found.i], found.v ? 1 : 2]]);
    prefs.assist = was;
    if (found.el) { found.el.classList.add('tip'); setTimeout(function () { found.el.classList.remove('tip'); }, 2200); }
    var msg = found.el ? found.what + ' settles this cell' : found.what;
    toast(msg); announce(msg + ': ' + (found.v ? 'filled' : 'empty'));
    var el = cells[found.i]; if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  var toastTimer = 0;
  function toast(text) {
    var el = $('#toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
    el.textContent = text; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1800);
  }
  function announce(t) { $('#announce').textContent = t; }

  /* ---------- Pointer input: tap, drag in a straight line ---------- */

  var stroke = null; // { start, paint, target, axis, last, changes:{i:[i,old,new]} }
  function cellAt(x, y) {
    var el = document.elementFromPoint(x, y);
    el = el && el.closest && el.closest('.cell');
    return el && boardEl.contains(el) ? +el.dataset.i : -1;
  }
  function paintCell(i) {
    if (i < 0 || stroke.changes[i] || stroke.stopped) return;
    var v = cur.grid[i], next;
    if (stroke.paint === 0) { if (v !== stroke.target) return; next = 0; }  // erasing only clears that kind
    else { if (v !== 0) return; next = stroke.paint; }                      // painting only fills empties
    stroke.changes[i] = [i, v, next];
    cur.grid[i] = next;
    if (prefs.assist && next && wrong(i, next)) stroke.stopped = true; // stop at a mistake
  }
  function paintTo(i) {
    if (i < 0) return;
    var w = cur.w, sr = stroke.start / w | 0, sc = stroke.start % w, r = i / w | 0, c = i % w;
    if (!stroke.axis && i !== stroke.start) stroke.axis = Math.abs(r - sr) > Math.abs(c - sc) ? 'v' : 'h';
    if (stroke.axis === 'h') r = sr; else if (stroke.axis === 'v') c = sc;
    var a, k;
    // Walk out from the starting cell so a mistake stops the stroke where it is.
    if (stroke.axis === 'h') { a = c < sc ? -1 : 1; for (k = sc; k !== c + a; k += a) paintCell(sr * w + k); }
    else if (stroke.axis === 'v') { a = r < sr ? -1 : 1; for (k = sr; k !== r + a; k += a) paintCell(k * w + sc); }
    cursor = r * w + c;
    render();
  }
  boardEl.addEventListener('pointerdown', function (e) {
    if (!cur || cur.done) return;
    var i = cellAt(e.clientX, e.clientY);
    if (i < 0 || (e.button !== 0 && e.button !== 2)) return;
    e.preventDefault();
    var target = e.button === 2 || e.ctrlKey ? 2 : tool;
    stroke = { start: i, target: target, paint: cur.grid[i] === target ? 0 : target, axis: null, changes: {} };
    boardEl.setPointerCapture(e.pointerId);
    paintCell(i);
    cursor = i;
    render();
  });
  boardEl.addEventListener('pointermove', function (e) {
    if (stroke) paintTo(cellAt(e.clientX, e.clientY));
  });
  function endStroke() {
    if (!stroke) return;
    var list = Object.keys(stroke.changes).map(function (k) { return stroke.changes[k]; });
    // The cells already hold their new values; restore and apply as one undo step.
    list.forEach(function (ch) { cur.grid[ch[0]] = ch[1]; });
    stroke = null;
    apply(list);
    render();
  }
  boardEl.addEventListener('pointerup', endStroke);
  boardEl.addEventListener('pointercancel', endStroke);
  boardEl.addEventListener('lostpointercapture', endStroke);
  boardEl.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---------- Keyboard ---------- */

  boardEl.addEventListener('keydown', function (e) {
    if (!cur || e.altKey || e.metaKey || e.ctrlKey) return;
    var w = cur.w, r = cursor / w | 0, c = cursor % w, k = e.key;
    var moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (moves[k]) {
      r = (r + moves[k][0] + cur.h) % cur.h; c = (c + moves[k][1] + w) % w;
      cursor = r * w + c;
      render();
    } else if (k === ' ' || k === 'Enter') setCell(cursor, cur.grid[cursor] === 1 ? 0 : 1);
    else if (k === 'x' || k === 'X') setCell(cursor, cur.grid[cursor] === 2 ? 0 : 2);
    else if (k === 'Backspace' || k === 'Delete') setCell(cursor, 0);
    else return;
    e.preventDefault();
  });
  function setCell(i, v) { if (cur.grid[i] !== v) apply([[i, cur.grid[i], v]]); }

  document.addEventListener('keydown', function (e) {
    if (!cur || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    var k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (k === 'z' && !e.shiftKey) undo();
    else if (k === 'y' || (k === 'z' && e.shiftKey)) redo();
    else if (!mod && k === 'c' && !cur.done) check();
    else if (!mod && k === 'h' && !cur.done) hint();
    else if (!mod && (k === '+' || k === '=')) zoomBy(1.25);
    else if (!mod && (k === '-' || k === '_')) zoomBy(0.8);
    else if (k === 'escape') { location.hash = cur.pz.chapter ? 'c/' + cur.pz.chapter : ''; }
    else return;
    e.preventDefault();
  });

  /* ---------- Buttons ---------- */

  document.querySelectorAll('[data-tool]').forEach(function (b) {
    b.addEventListener('click', function () { tool = +b.dataset.tool; prefs.tool = tool; write(PREFS, prefs); render(); });
  });
  $('#undo').addEventListener('click', undo);
  $('#redo').addEventListener('click', redo);
  $('#check').addEventListener('click', check);
  $('#hint-btn').addEventListener('click', hint);
  $('#zoom-in').addEventListener('click', function () { zoomBy(1.25); });
  $('#zoom-out').addEventListener('click', function () { zoomBy(0.8); });
  $('#assist').checked = !!prefs.assist;
  $('#assist').addEventListener('change', function () { prefs.assist = this.checked; write(PREFS, prefs); });
  $('#restart').addEventListener('click', function () {
    var ch = [];
    cur.grid.forEach(function (v, i) { if (v) ch.push([i, v, 0]); });
    if (ch.length) { var was = prefs.assist; prefs.assist = false; apply(ch); prefs.assist = was; toast('Cleared. Undo brings it back.'); }
  });
  $('#next').addEventListener('click', function () {
    if (cur.pz.random) { location.hash = 'random/' + cur.pz.random; route(true); return; }
    var n = nextPuzzle();
    location.hash = n ? 'p/' + n.id : '';
  });
  if (prefs.tool === 2) tool = 2;
  if (matchMedia('(pointer: coarse)').matches) {
    $('#hint').textContent = 'Drag to fill several cells at once. Switch to Cross to mark cells you know are empty. On a zoomed-in board, drag the numbers to scroll.';
  }

  /* ---------- Puzzle list ---------- */

  function thumb(rows, grid, solved, pz) {
    var h = rows.length, w = rows[0].length, rects = '';
    for (var r = 0; r < h; r++) for (var c = 0; c < w; c++) {
      var on = solved ? rows[r][c] === '#' : grid && grid[r * w + c] === '1';
      if (!on) continue;
      var col = solved && pz ? colorOf(pz, r * w + c) : null;
      rects += '<rect x="' + c + '" y="' + r + '" width="1.04" height="1.04"' + (col ? ' fill="' + col + '"' : '') + '/>';
    }
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" class="' + (solved ? 'solved' : 'partial') + '">' + rects + '</svg>';
  }

  function renderList() {
    var today = new Date(), d = dailyPuzzle(today), dSolved = solvedTimes[d.id], dProg = progress[d.id];
    $('#daily-sub').textContent = d.name + ' · ' + d.rows.length + '×' + d.rows.length + (d.level ? ' · ' + LEVEL[d.level] : '') + (dSolved ? ' · solved in ' + fmt(dSolved) : dProg ? ' · in progress' : '');
    $('#daily-thumb').innerHTML = dSolved ? thumb(d.rows, null, true) : dProg ? thumb(d.rows, dProg.g, false) : '<span class="q">' + d.rows.length + '</span>';
    var streak = daily.last >= dayNumber(today) - 1 ? daily.streak || 0 : 0;
    $('#daily-badge').textContent = streak > 1 ? streak + '-day streak' : dSolved ? 'Done' : 'New';
    $('#daily-card').classList.toggle('is-done', !!dSolved);

    var html = '', solvedCount = 0;
    CHAPTERS.forEach(function (ch) {
      var done = ch.puzzles.filter(function (p) { return solvedTimes[p.id]; }).length;
      solvedCount += done;
      // A mosaic of the first few pictures: solved ones in colour.
      var mosaic = ch.puzzles.slice(0, 6).map(function (p) {
        return '<span class="m' + (solvedTimes[p.id] ? ' on' : '') + '">' + (solvedTimes[p.id] ? thumb(p.rows, null, true, p) : '') + '</span>';
      }).join('');
      html += '<a class="chapter-card' + (done === ch.puzzles.length ? ' is-done' : '') + '" href="#c/' + ch.id + '">' +
        '<span class="mosaic">' + mosaic + '</span>' +
        '<span class="cc-text"><b>' + ch.name + '</b><small>' + ch.blurb + '</small></span>' +
        '<span class="cc-count">' + done + ' / ' + ch.puzzles.length + '</span>' +
        '<span class="progress"><span style="width:' + Math.round(done / ch.puzzles.length * 100) + '%"></span></span></a>';
    });
    $('#chapters').innerHTML = html;
    $('#list-stats').textContent = solvedCount + ' of ' + PACK.length + ' pictures solved' + (daily.count ? ' · ' + daily.count + ' daily puzzle' + (daily.count > 1 ? 's' : '') : '') + (daily.best > 1 ? ' · best streak ' + daily.best + ' days' : '');
  }

  /* ---------- Routing: #p/<id>, #daily, #daily/<yyyy-mm-dd>, #random/<size> ---------- */

  function route(fresh) {
    var h = decodeURIComponent(location.hash.slice(1)), m;
    if (cur) { stopClock(); saveProgress(); }
    if ((m = /^p\/(.+)$/.exec(h)) && byId[m[1]]) return open(byId[m[1]]);
    if ((m = /^c\/(.+)$/.exec(h)) && chapterOf[m[1]]) return openChapter(chapterOf[m[1]]);
    if (h === 'daily') return open(dailyPuzzle(new Date()));
    if ((m = /^daily\/(\d{4})-(\d{2})-(\d{2})$/.exec(h))) {
      var d = new Date(+m[1], +m[2] - 1, +m[3]);
      if (d <= new Date() && dayNumber(d) >= 1) return open(dailyPuzzle(d));
    }
    if ((m = /^random\/(5|10|15|20|25)$/.exec(h))) {
      var size = +m[1], last = prefs['random' + size];
      // Keep the unfinished random grid; make a new one once it's solved (or on "Another one").
      if (fresh === true || !last || solvedTimes['r-' + size + '-' + last]) {
        if (last) { delete progress['r-' + size + '-' + last]; delete solvedTimes['r-' + size + '-' + last]; }
        last = prefs['random' + size] = newSeed(size);
        write(PREFS, prefs); write(SOLVED, solvedTimes); write(PROGRESS, progress);
      }
      return open(randomPuzzle(size, last));
    }
    if (h) history.replaceState(null, '', location.pathname + location.search);
    close();
  }
  addEventListener('hashchange', function () { route(false); });

  var resizeTimer = 0;
  addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (cur) { build(); render(); } }, 150);
  });
  document.addEventListener('visibilitychange', function () {
    if (!cur) return;
    if (document.hidden) { stopClock(); saveProgress(); } else startClock();
  });
  addEventListener('pagehide', function () { if (cur) saveProgress(); });

  route(false);

  // For tests in the browser console.
  window.__nonograms = {
    get current() { return cur; },
    solveAllButOne: function () { // fills every solution cell but the last
      var last = cur.sol.lastIndexOf(1), ch = [];
      cur.sol.forEach(function (v, i) { if (v && i !== last && cur.grid[i] !== 1) ch.push([i, cur.grid[i], 1]); });
      apply(ch); return last;
    },
    dailyPuzzle: dailyPuzzle,
    chapters: CHAPTERS,
    randomPuzzle: randomPuzzle,
    hint: hint,
    zoomBy: zoomBy,
  };
})();
