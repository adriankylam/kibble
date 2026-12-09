// Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../public/nonograms/assets/1.0.0/nonogram.js');
const pack = require('../public/nonograms/assets/1.0.0/puzzles.js');

test('clues are the runs of filled cells', () => {
  const p = N.parse(['##.#.', '.....', '#####']);
  assert.deepEqual(N.clues(p).rows, [[2, 1], [], [5]]);
  assert.deepEqual(N.clues(p).cols, [[1, 1], [1, 1], [1], [1, 1], [1]]);
});

test('the line solver finds the cells every arrangement agrees on', () => {
  // A 4 in 6 cells: the middle two are certain.
  assert.deepEqual(N.solveLine([-1, -1, -1, -1, -1, -1], [4]), [-1, -1, 1, 1, -1, -1]);
  // 3 1 in 5 cells: fully determined.
  assert.deepEqual(N.solveLine([-1, -1, -1, -1, -1], [3, 1]), [1, 1, 1, 0, 1]);
  // Blank line.
  assert.deepEqual(N.solveLine([-1, -1, -1], []), [0, 0, 0]);
  // Contradiction.
  assert.equal(N.solveLine([1, 1, 1], [2]), null);
});

test('a line in play matches its clue, with crosses counting as empty', () => {
  assert.equal(N.lineDone([1, 1, 2, 1, 0], [2, 1]), true);
  assert.equal(N.lineDone([1, 1, 1, 0, 0], [2, 1]), false);
});

test('every picture in the pack has one solution, reachable without guessing', () => {
  const ids = new Set();
  for (const g of pack) for (const pz of g.puzzles) {
    assert.ok(!ids.has(pz.id), `duplicate id ${pz.id}`);
    ids.add(pz.id);
    assert.ok(pz.rows.every((r) => /^[#.]+$/.test(r)), `${pz.id} has stray characters`);
    const p = N.parse(pz.rows);
    const res = N.countSolutions(p.w, p.h, N.clues(p));
    assert.equal(res.count, 1, `${pz.id} has ${res.count} solutions`);
    assert.ok(res.lineOnly, `${pz.id} needs a guess`);
  }
});

test('random puzzles are repeatable, unique and need no guessing', () => {
  for (const size of [5, 10, 15]) for (let seed = 1; seed <= 15; seed++) {
    const rows = N.generate(size, size, N.seeded(seed * 2654435761));
    assert.ok(rows, `size ${size} seed ${seed}`);
    assert.deepEqual(rows, N.generate(size, size, N.seeded(seed * 2654435761)));
    const p = N.parse(rows);
    const res = N.countSolutions(p.w, p.h, N.clues(p));
    assert.equal(res.count, 1);
    assert.ok(res.lineOnly);
  }
});

test('a solved grid is recognised from the clues', () => {
  const p = N.parse(['.#.', '###', '.#.']);
  assert.equal(N.solved([0, 1, 2, 1, 1, 1, 2, 1, 0], 3, 3, N.clues(p)), true);
  assert.equal(N.solved([0, 1, 0, 1, 1, 1, 0, 0, 0], 3, 3, N.clues(p)), false);
});
