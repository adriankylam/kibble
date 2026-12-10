/* Kibble's own mahjong tile faces, drawn as SVG symbols (viewBox 60 x 80).
 * MahjongTiles.defs() returns one hidden <svg> holding a <symbol id="mj-N">
 * for each face 0..41 (see mahjong.js for the numbering); tiles show a face
 * with <svg><use href="#mj-N"/></svg>. Colours come from CSS variables so the
 * dark theme can soften them. */
(function (root) {
  'use strict';

  var BLUE = 'var(--mj-blue)', GREEN = 'var(--mj-green)', RED = 'var(--mj-red)', INK = 'var(--mj-ink)', GOLD = 'var(--mj-gold)';

  function circle(x, y, r, c) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.62).toFixed(1) + '" fill="none" stroke="var(--mj-face)" stroke-width="' + (r * 0.18).toFixed(1) + '"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.24).toFixed(1) + '" fill="var(--mj-face)"/>';
  }

  /* Dots: n round pips. */
  var DOTS = [
    [[30, 40, 17, BLUE]],
    [[30, 22, 10, GREEN], [30, 58, 10, BLUE]],
    [[15, 18, 9, BLUE], [30, 40, 9, RED], [45, 62, 9, GREEN]],
    [[17, 24, 10, BLUE], [43, 24, 10, GREEN], [17, 56, 10, GREEN], [43, 56, 10, BLUE]],
    [[16, 18, 9, BLUE], [44, 18, 9, GREEN], [30, 40, 9, RED], [16, 62, 9, GREEN], [44, 62, 9, BLUE]],
    [[18, 17, 9, GREEN], [42, 17, 9, GREEN], [18, 40, 9, RED], [42, 40, 9, RED], [18, 63, 9, RED], [42, 63, 9, RED]],
    [[12, 12, 7, GREEN], [30, 20, 7, GREEN], [48, 28, 7, GREEN], [18, 50, 8, RED], [42, 50, 8, RED], [18, 68, 8, RED], [42, 68, 8, RED]],
    [[18, 11, 8, BLUE], [42, 11, 8, BLUE], [18, 30.5, 8, BLUE], [42, 30.5, 8, BLUE], [18, 49.5, 8, BLUE], [42, 49.5, 8, BLUE], [18, 69, 8, BLUE], [42, 69, 8, BLUE]],
    [[13, 16, 8, BLUE], [30, 16, 8, BLUE], [47, 16, 8, BLUE], [13, 40, 8, RED], [30, 40, 8, RED], [47, 40, 8, RED], [13, 64, 8, GREEN], [30, 64, 8, GREEN], [47, 64, 8, GREEN]],
  ];
  function dots(n) { return DOTS[n - 1].map(function (d) { return circle(d[0], d[1], d[2], d[3]); }).join(''); }

  /* Bamboo: n canes, with a sprouting shoot for 1. */
  function cane(x, y, h, c) {
    var w = 7, top = y - h / 2;
    return '<rect x="' + (x - w / 2) + '" y="' + top + '" width="' + w + '" height="' + h + '" rx="3.5" fill="' + c + '"/>' +
      '<path d="M' + (x - w / 2 - 1) + ' ' + y + 'h' + (w + 2) + '" stroke="var(--mj-face)" stroke-width="1.6"/>' +
      '<path d="M' + x + ' ' + (top + 3) + 'v' + (h / 2 - 5) + 'M' + x + ' ' + (y + 2) + 'v' + (h / 2 - 5) + '" stroke="var(--mj-face)" stroke-width="1.2" opacity=".55"/>';
  }
  var CANES = [
    null,
    [[30, 21, 26, GREEN], [30, 59, 26, GREEN]],
    [[30, 21, 26, GREEN], [18, 59, 26, GREEN], [42, 59, 26, GREEN]],
    [[19, 21, 26, GREEN], [41, 21, 26, BLUE], [19, 59, 26, BLUE], [41, 59, 26, GREEN]],
    [[17, 21, 26, GREEN], [43, 21, 26, BLUE], [30, 40, 22, RED], [17, 59, 26, BLUE], [43, 59, 26, GREEN]],
    [[15, 21, 26, GREEN], [30, 21, 26, GREEN], [45, 21, 26, GREEN], [15, 59, 26, BLUE], [30, 59, 26, BLUE], [45, 59, 26, BLUE]],
    [[30, 14, 18, RED], [15, 40, 20, GREEN], [30, 40, 20, GREEN], [45, 40, 20, GREEN], [15, 65, 20, BLUE], [30, 65, 20, BLUE], [45, 65, 20, BLUE]],
    [[12, 21, 26, GREEN], [24, 21, 26, GREEN], [36, 21, 26, GREEN], [48, 21, 26, GREEN], [12, 59, 26, BLUE], [24, 59, 26, BLUE], [36, 59, 26, BLUE], [48, 59, 26, BLUE]],
    [[15, 15, 21, GREEN], [30, 15, 21, RED], [45, 15, 21, BLUE], [15, 40, 21, GREEN], [30, 40, 21, RED], [45, 40, 21, BLUE], [15, 65, 21, GREEN], [30, 65, 21, RED], [45, 65, 21, BLUE]],
  ];
  function bamboo(n) {
    if (n === 1) {
      return cane(30, 48, 44, GREEN) +
        '<path d="M30 30c-6-10-16-12-22-10 4 8 12 12 22 10z" fill="' + GREEN + '" opacity=".85"/>' +
        '<path d="M30 22c5-9 14-12 21-11-3 8-11 12-21 11z" fill="' + GREEN + '"/>' +
        '<circle cx="30" cy="12" r="4" fill="' + RED + '"/>';
    }
    return CANES[n - 1].map(function (c) { return cane(c[0], c[1], c[2], c[3]); }).join('');
  }

  /* Numbers: a large numeral over a small seal. */
  function number(n) {
    return '<text x="30" y="47" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-size="46" font-weight="800" fill="' + RED + '">' + n + '</text>' +
      '<rect x="17" y="56" width="26" height="14" rx="3" fill="none" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M22 63h16M30 59v8" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>';
  }

  /* Winds: the letter, with an arrow pointing that way. */
  var ARROWS = ['M44 15l8 5-8 5z', 'M25 22l5 8 5-8z', 'M16 15l-8 5 8 5z', 'M25 25l5-8 5 8z'];
  function wind(k) {
    var letter = 'ESWN'[k];
    return '<circle cx="30" cy="20" r="10" fill="none" stroke="' + INK + '" stroke-width="1.6" opacity=".45"/>' +
      '<path d="' + ARROWS[k] + '" fill="' + RED + '"/>' +
      '<text x="30" y="68" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-size="38" font-weight="800" fill="' + INK + '">' + letter + '</text>';
  }

  /* Dragons: red flame, green fan, white frame. */
  function dragon(k) {
    if (k === 0) {
      return '<path d="M30 12c4 10 16 16 16 32a16 16 0 0 1-32 0c0-8 4-12 8-16 0 6 2 9 5 10-1-10 1-18 3-26z" fill="' + RED + '"/>' +
        '<path d="M30 40c3 5 8 8 8 14a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 4 3 5 0-4 0-7 1-11z" fill="var(--mj-face)"/>';
    }
    if (k === 1) {
      return '<path d="M30 66L9 28a24 24 0 0 1 42 0z" fill="' + GREEN + '"/>' +
        '<path d="M30 64L20 22M30 64V18M30 64l10-42" stroke="var(--mj-face)" stroke-width="2"/>' +
        '<circle cx="30" cy="66" r="4" fill="' + GREEN + '"/>';
    }
    return '<rect x="10" y="12" width="40" height="56" rx="4" fill="none" stroke="' + BLUE + '" stroke-width="4"/>' +
      '<rect x="17" y="19" width="26" height="42" rx="2" fill="none" stroke="' + BLUE + '" stroke-width="2"/>';
  }

  /* Flowers and seasons: a little picture and a corner number 1-4. */
  function corner(n, c) {
    return '<text x="51" y="15" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-size="12" font-weight="800" fill="' + c + '">' + n + '</text>';
  }
  function petals(cx, cy, n, r, d, c) {
    var s = '';
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2 - Math.PI / 2;
      s += '<circle cx="' + (cx + Math.cos(a) * d).toFixed(1) + '" cy="' + (cy + Math.sin(a) * d).toFixed(1) + '" r="' + r + '" fill="' + c + '"/>';
    }
    return s;
  }
  var STEM = '<path d="M30 46v24" stroke="' + GREEN + '" stroke-width="3" stroke-linecap="round"/><path d="M30 62c-8 0-12-5-13-9 7 0 11 3 13 9zM30 58c7 0 11-4 12-8-7 0-10 3-12 8z" fill="' + GREEN + '"/>';
  function flower(k) {
    var pic;
    if (k === 0) pic = STEM + petals(30, 32, 5, 7, 8, 'var(--mj-pink)') + '<circle cx="30" cy="32" r="4" fill="' + GOLD + '"/>';
    else if (k === 1) pic = STEM + '<path d="M18 22l6 6 6-9 6 9 6-6v12a12 12 0 0 1-24 0z" fill="' + RED + '"/>';
    else if (k === 2) pic = STEM + petals(30, 32, 10, 4.2, 9.5, 'var(--mj-petal)') + '<circle cx="30" cy="32" r="5.5" fill="' + GOLD + '"/>';
    else pic = '<path d="M30 18c6 6 6 16 0 24-6-8-6-18 0-24zM14 30c8 0 14 5 16 12-8 0-14-4-16-12zM46 30c-8 0-14 5-16 12 8 0 14-4 16-12z" fill="var(--mj-purple)"/>' +
      '<path d="M12 50c6 6 30 6 36 0" stroke="' + BLUE + '" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M16 60c5 4 23 4 28 0" stroke="' + BLUE + '" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".6"/>';
    return pic + corner(k + 1, RED);
  }
  function season(k) {
    var pic;
    if (k === 0) pic = '<path d="M30 68V40" stroke="' + GREEN + '" stroke-width="3.4" stroke-linecap="round"/><path d="M30 44c-14 0-18-10-18-18 12 0 18 8 18 18zM30 40c12-2 16-12 16-20-12 2-16 10-16 20z" fill="' + GREEN + '"/><path d="M16 70h28" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" opacity=".5"/>';
    else if (k === 1) {
      pic = '<circle cx="30" cy="42" r="12" fill="' + GOLD + '"/>';
      for (var i = 0; i < 8; i++) {
        var a = i / 8 * Math.PI * 2;
        pic += '<path d="M' + (30 + Math.cos(a) * 16).toFixed(1) + ' ' + (42 + Math.sin(a) * 16).toFixed(1) + 'L' + (30 + Math.cos(a) * 22).toFixed(1) + ' ' + (42 + Math.sin(a) * 22).toFixed(1) + '" stroke="' + GOLD + '" stroke-width="3.4" stroke-linecap="round"/>';
      }
    } else if (k === 2) pic = '<path d="M30 16c10 6 16 16 14 28-2 10-8 16-14 18-6-2-12-8-14-18-2-12 4-22 14-28z" fill="var(--mj-orange)"/><path d="M30 70V24M30 36l-7-5M30 36l7-5M30 48l-9-6M30 48l9-6" stroke="var(--mj-face)" stroke-width="2" stroke-linecap="round"/>';
    else {
      pic = '<g stroke="' + BLUE + '" stroke-width="3" stroke-linecap="round">';
      for (var j = 0; j < 3; j++) {
        var r = 'rotate(' + (j * 60) + ' 30 42)';
        pic += '<path transform="' + r + '" d="M30 22v40M30 28l-5-5M30 28l5-5M30 56l-5 5M30 56l5 5"/>';
      }
      pic += '</g>';
    }
    return pic + corner(k + 1, BLUE);
  }

  function face(f) {
    if (f < 9) return dots(f + 1);
    if (f < 18) return bamboo(f - 8);
    if (f < 27) return number(f - 17);
    if (f < 31) return wind(f - 27);
    if (f < 34) return dragon(f - 31);
    if (f < 38) return flower(f - 34);
    return season(f - 38);
  }

  function defs() {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>';
    for (var f = 0; f < 42; f++) s += '<symbol id="mj-' + f + '" viewBox="0 0 60 80">' + face(f) + '</symbol>';
    return s + '</defs></svg>';
  }

  root.MahjongTiles = { face: face, defs: defs };
})(typeof self !== 'undefined' ? self : this);
