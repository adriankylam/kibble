'use strict';

const SAVE_KEY = 'sudoku';

// The 27 groups (rows, columns, boxes) that must each hold 1-9 once.
const UNITS = [];
for (let n = 0; n < 9; n++) {
  const row = [], col = [], box = [];
  for (let k = 0; k < 9; k++) {
    row.push(n * 9 + k);
    col.push(k * 9 + n);
    box.push((Math.floor(n / 3) * 3 + Math.floor(k / 3)) * 9 + (n % 3) * 3 + (k % 3));
  }
  UNITS.push(row, col, box);
}

const $ = (sel) => document.querySelector(sel);
const menu = $('#menu');
const gameView = $('#game');
const board = $('#board');
const timer = $('#timer');
const message = $('#message');
const continueButton = $('#continue');
const level = $('#level');

// { difficulty, givens: string of 81 digits, values: number[81] (0 = empty), seconds, solved }
let game = null;

const cells = [];
for (let i = 0; i < 81; i++) {
  const input = document.createElement('input');
  input.inputMode = 'numeric';
  input.autocomplete = 'off';
  input.setAttribute('aria-label', `Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}`);
  if (i % 9 === 2 || i % 9 === 5) input.classList.add('box-right');
  if (Math.floor(i / 9) === 2 || Math.floor(i / 9) === 5) input.classList.add('box-bottom');
  input.addEventListener('input', () => onInput(i));
  input.addEventListener('keydown', (e) => onKeyDown(e, i));
  input.addEventListener('focus', () => highlight(i));
  cells.push(input);
  board.appendChild(input);
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (saved && saved.givens.length === 81 && saved.values.length === 81) return saved;
  } catch (e) { /* missing or corrupt save: ignore it */ }
  return null;
}

function save() {
  if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game));
}

function hasSavedGame() {
  const saved = load();
  return saved !== null && !saved.solved;
}

function showMenu() {
  save();
  game = null;
  continueButton.hidden = !hasSavedGame();
  gameView.hidden = true;
  menu.hidden = false;
}

function startGame(state) {
  game = state;
  menu.hidden = true;
  gameView.hidden = false;
  render();
}

function newGame(difficulty) {
  if (hasSavedGame() && !confirm('Start a new game? Your saved game will be lost.')) return;
  const list = BOARDS[difficulty];
  const givens = list[Math.floor(Math.random() * list.length)];
  startGame({ difficulty, givens, values: [...givens].map(Number), seconds: 0, solved: false });
  save();
  cells[game.values.indexOf(0)].focus();
}

function conflicts() {
  const bad = new Set();
  for (const unit of UNITS) {
    const seen = new Map();
    for (const i of unit) {
      const v = game.values[i];
      if (!v) continue;
      if (seen.has(v)) bad.add(i).add(seen.get(v));
      else seen.set(v, i);
    }
  }
  return bad;
}

function render() {
  const bad = conflicts();
  cells.forEach((input, i) => {
    const given = game.givens[i] !== '0';
    input.value = game.values[i] || '';
    input.readOnly = given || game.solved;
    input.classList.toggle('given', given);
    input.classList.toggle('conflict', bad.has(i));
  });
    board.classList.toggle('solved', game.solved);
  level.textContent = game.difficulty || '';
  message.hidden = !game.solved;
  message.textContent = game.solved ? `Solved in ${formatTime(game.seconds)}!` : '';
  timer.textContent = formatTime(game.seconds);
  const focused = cells.indexOf(document.activeElement);
  highlight(focused);
}

// Shade the focused cell's row, column and box, and cells holding the same number.
function highlight(i) {
  const peers = new Set(UNITS.filter((unit) => unit.includes(i)).flat());
  const v = game.values[i];
  cells.forEach((input, k) => {
    input.classList.toggle('peer', peers.has(k));
    input.classList.toggle('same', v !== 0 && game.values[k] === v);
  });
}

function onInput(i) {
  const input = cells[i];
  if (input.readOnly) return;
  // Keep only the last digit typed, so typing over a cell replaces it.
  const digit = input.value.replace(/[^1-9]/g, '').slice(-1);
  game.values[i] = digit ? Number(digit) : 0;
  // Every board has one solution, so a full grid with no conflicts is solved.
  game.solved = !game.values.includes(0) && conflicts().size === 0;
  render();
  save();
}

function onKeyDown(e, i) {
  const moves = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 };
  if (e.key in moves) {
    e.preventDefault();
    const next = i + moves[e.key];
    if (next >= 0 && next < 81) cells[next].focus();
  } else if ((e.key === 'Backspace' || e.key === 'Delete') && !cells[i].readOnly) {
    e.preventDefault();
    cells[i].value = '';
    onInput(i);
  }
}

function formatTime(total) {
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}

// Count only while a game is open, unsolved and the tab is visible.
setInterval(() => {
  if (game && !game.solved && document.visibilityState === 'visible') {
    game.seconds++;
    timer.textContent = formatTime(game.seconds);
  }
}, 1000);

document.addEventListener('visibilitychange', save);
window.addEventListener('pagehide', save);

menu.addEventListener('click', (e) => {
  const difficulty = e.target.dataset.difficulty;
  if (difficulty) newGame(difficulty);
});
continueButton.addEventListener('click', () => startGame(load()));
$('#back').addEventListener('click', showMenu);

showMenu();
