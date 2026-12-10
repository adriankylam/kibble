// Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../public/mahjong/assets/1.0.0/mahjong.js');

test('layouts have an even number of tiles, no overlaps, and nothing floating', () => {
  for (const L of M.LAYOUTS) {
    const pos = M.positions(L.id);
    assert.equal(pos.length % 2, 0, `${L.id} has an odd number of tiles`);
    assert.ok(pos.length <= 144, `${L.id} needs more than one set`);
    for (const p of pos) {
      for (const q of pos) if (p !== q && p.z === q.z) assert.ok(Math.abs(p.x - q.x) >= 2 || Math.abs(p.y - q.y) >= 2, `${L.id}: tiles overlap`);
      if (p.z > 0) assert.ok(p.below.length > 0, `${L.id}: a tile floats`);
    }
  }
  assert.equal(M.positions('turtle').length, 144);
});

test('faces match by kind, and any flower or season matches its own group', () => {
  assert.ok(M.matches(4, 4));
  assert.ok(!M.matches(4, 5));
  assert.ok(M.matches(34, 37) && M.matches(38, 41));
  assert.ok(!M.matches(37, 38));
  assert.equal(M.faceName(0), '1 dots');
  assert.equal(M.faceName(27), 'East wind');
});

test('deals use a full set, repeat for a seed, and can always be cleared', () => {
  for (const L of M.LAYOUTS) {
    for (let seed = 1; seed <= 12; seed++) {
      const st = M.deal(L.id, seed, true);
      assert.deepEqual(M.deal(L.id, seed, true), st);
      const counts = {};
      st.faces.forEach((f) => { counts[M.group(f)] = (counts[M.group(f)] || 0) + 1; });
      assert.ok(Object.values(counts).every((n) => n % 2 === 0), 'every face comes in pairs');
      if (L.id === 'turtle') assert.ok(Object.values(counts).every((n) => n === 4) && Object.keys(counts).length === 36);
      assert.ok(replay(st, st.order), `${L.id} seed ${seed} could not be cleared`);
    }
  }
});

test('free tiles follow the rules: open on top, and open on the left or right', () => {
  const st = M.deal('pup', 5);
  const pos = M.positions('pup');
  const free = M.freeList(st);
  // Pup: 8 x 6 with a 6 x 4 level on top. Free at the start: the 4 top-row ends
  // of the upper level, plus the bottom level's row ends (12), = 20.
  assert.equal(free.length, 20);
  for (const i of free) assert.ok(pos[i].z === 1 ? pos[i].x === 2 || pos[i].x === 12 : true);
  const middle = pos.findIndex((p) => p.z === 0 && p.x === 6 && p.y === 0);
  assert.ok(!M.free(st, middle), 'a tile with neighbours on both sides is stuck');
});

test('taking pairs, getting stuck and shuffling', () => {
  const st = M.deal('turtle', 99);
  const m = M.pairs(st)[0];
  assert.ok(M.remove(st, m.a, m.b));
  assert.equal(M.left(st), 142);
  assert.ok(!M.remove(st, m.a, m.b), 'a pair can only go once');
  // Play greedily until stuck or done; a reshuffle always leaves a board that can be cleared.
  while (!M.won(st) && M.pairs(st).length) { const p = M.pairs(st).pop(); M.remove(st, p.a, p.b); }
  if (!M.won(st)) {
    const before = M.left(st);
    const order = M.reshuffle(st, 7);
    if (order) {
      assert.equal(M.left(st), before);
      assert.ok(replay(st, order), 'a shuffled board can be cleared');
    }
  }
});

// Takes the pairs off in the given order; true if every one was a legal move
// and the board ends up clear.
function replay(start, order) {
  const st = M.clone(start);
  for (const [a, b] of order) if (!M.remove(st, a, b)) return false;
  return M.won(st);
}
