// Browser UI: rendering, input, and saving. The rules live in game.js.
(function () {
  "use strict";

  const SAVE_KEY = "2048:game";
  const BEST_KEY = "2048:best";
  const SLIDE_MS = 120;

  const board = document.getElementById("board");
  const tileLayer = document.getElementById("tiles");
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const bumpEl = document.getElementById("bump");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const continueBtn = document.getElementById("continue");
  const announcer = document.getElementById("announcer");

  const storage = (() => {
    try {
      const s = window.localStorage;
      s.setItem("2048:test", "1");
      s.removeItem("2048:test");
      return s;
    } catch (e) {
      return null; // Private mode or storage disabled: play without saving.
    }
  })();

  let state = load() || Game.newGame();
  let best = Math.max(readBest(), state.score);
  const elements = new Map(); // tile id -> element

  // --- Storage ---

  function load() {
    if (!storage) return null;
    try {
      return Game.validate(JSON.parse(storage.getItem(SAVE_KEY)));
    } catch (e) {
      return null;
    }
  }

  function readBest() {
    const value = storage ? Number(storage.getItem(BEST_KEY)) : 0;
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  function save() {
    if (!storage) return;
    storage.setItem(SAVE_KEY, JSON.stringify(state));
    storage.setItem(BEST_KEY, String(best));
  }

  // --- Rendering ---

  function place(el, tile) {
    el.style.setProperty("--r", tile.r);
    el.style.setProperty("--c", tile.c);
  }

  function createTile(tile, animate) {
    const el = document.createElement("div");
    el.className = "tile";
    el.textContent = tile.value;
    el.dataset.value = tile.value > Game.WIN_VALUE ? "super" : tile.value;
    el.dataset.digits = String(tile.value).length;
    if (animate && tile.merged) el.classList.add("merged");
    if (animate && tile.isNew) el.classList.add("new");
    place(el, tile);
    tileLayer.appendChild(el);
    return el;
  }

  function render(removed, animate) {
    // Tiles that merged away slide into their target, then disappear.
    for (const tile of removed) {
      const el = elements.get(tile.id);
      if (!el) continue;
      elements.delete(tile.id);
      el.style.zIndex = 0;
      place(el, tile);
      setTimeout(() => el.remove(), SLIDE_MS);
    }

    for (const tile of state.tiles) {
      const el = elements.get(tile.id);
      if (el) place(el, tile);
      else elements.set(tile.id, createTile(tile, animate));
    }

    scoreEl.textContent = state.score;
    bestEl.textContent = best;
    board.setAttribute("aria-label", describeBoard());
    renderOverlay();
  }

  var lastStatus = null; // var: render() can run before this line

  function renderOverlay() {
    const s = Game.status(state);
    // Count a win or a loss when it happens, not when a finished game is reopened.
    if (lastStatus !== null && s !== lastStatus && s !== "playing" && window.MiniStats) {
      window.MiniStats.event(s === "won" ? "game_won" : "game_lost", "2048");
    }
    lastStatus = s;
    overlay.hidden = s === "playing";
    if (s === "won") {
      overlayTitle.textContent = "You made 2048!";
      continueBtn.hidden = state.over; // Nothing to continue if no moves remain.
      announcer.textContent = "You made 2048! Final score " + state.score;
    } else if (s === "over") {
      overlayTitle.textContent = "No more moves";
      continueBtn.hidden = true;
      announcer.textContent = "Game over. Final score " + state.score;
    }
  }

  function describeBoard() {
    const rows = [];
    for (let r = 0; r < state.size; r++) {
      const row = [];
      for (let c = 0; c < state.size; c++) {
        const tile = state.tiles.find((t) => t.r === r && t.c === c);
        row.push(tile ? tile.value : "empty");
      }
      rows.push(row.join(", "));
    }
    return "Game board. " + rows.join("; ");
  }

  function showBump(gained) {
    if (!gained) return;
    bumpEl.textContent = "+" + gained;
    bumpEl.classList.remove("show");
    void bumpEl.offsetWidth; // Restart the animation.
    bumpEl.classList.add("show");
  }

  // --- Actions ---

  function move(direction) {
    const result = Game.move(state, direction);
    if (!result.moved) return;
    state = result.state;
    best = Math.max(best, state.score);
    save();
    render(result.removed, true);
    showBump(result.gained);
  }

  function restart() {
    for (const el of elements.values()) el.remove();
    elements.clear();
    state = Game.newGame();
    save();
    render([], true);
    announcer.textContent = "New game";
  }

  function keepGoing() {
    state = Game.keepPlaying(state);
    save();
    renderOverlay();
    board.focus();
  }

  // --- Input ---

  const KEYS = {
    ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  };
  // Physical key positions, so WASD works on any keyboard layout.
  const CODES = { KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right" };

  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.closest && event.target.closest("button, a")) {
      if (!KEYS[event.key]) return; // Let Enter/Space activate buttons.
    }
    const direction = KEYS[event.key] || CODES[event.code];
    if (!direction) return;
    event.preventDefault();
    move(direction);
  });

  // Swipe with a finger, pen, or mouse drag on the board.
  let start = null;
  board.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.target.closest("button")) return;
    start = { x: event.clientX, y: event.clientY };
  });
  board.addEventListener("pointerup", (event) => {
    if (!start || !event.isPrimary) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    start = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
    else move(dy > 0 ? "down" : "up");
  });
  board.addEventListener("pointercancel", () => { start = null; });

  document.getElementById("new-game").addEventListener("click", restart);
  document.getElementById("retry").addEventListener("click", restart);
  continueBtn.addEventListener("click", keepGoing);

  render([], false);
})();

// The shared Options panel (common/options.*.js): a popover under the gear on
// desktop, a bottom sheet on phones.
if (window.KibbleOptions) window.KibbleOptions.create({
  game: '2048', name: '2048', prefsKey: '2048:prefs', defaults: {}, sections: [],
  data: { prefixes: ['2048'], stats: ['2048:best'], statsLabel: 'Reset best score', statsHint: 'Set your best score back to 0.', statsConfirm: 'Reset your best 2048 score?' }
});
