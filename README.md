# Sedecim · 16×16 Sudoku

A sixteen-by-sixteen sudoku (4×4 boxes, symbols 1–9 and A–G) that runs straight from disk. No server, no build step, no dependencies.

**Play online: https://yeonsoojkim-cpu.github.io/sedecim-sudoku/** · English and 한국어 (the 한 / EN button, or add `?lang=ko` to the link).

Works on phones, tablets and computers, upright or sideways.

**To play offline: double-click `index.html`.** Any current Chrome, Edge, Firefox or Safari will do. It was tested in a Chromium browser.

![Desktop, dark theme](docs/desktop-dark.png)

## Difficulty

A level is set by the hardest technique the puzzle *requires*, not by its number of clues. A puzzle of a given level cannot be finished with only the techniques of the levels below it, and it never needs guessing.

| Level  | Needs                         | Clues (of 256) |
|--------|-------------------------------|----------------|
| Easy   | Naked and hidden singles      | 142            |
| Medium | Locked candidates             | about 96–112   |
| Hard   | Naked/hidden pairs or triples | about 92–112   |
| Expert | Quads, X-Wing or Swordfish    | about 94–110   |
| Master | XY-Wing, XYZ-Wing or Jellyfish (mostly the wings; Jellyfish is rare) | about 94–112 |

Every puzzle has exactly one solution. The generator only removes clues while the logical solver can still finish the grid, then an exhaustive search independently confirms there is no second solution.

A level plus a puzzle number always gives the same puzzle. Enter the number under **New game**, or open `index.html#hard-2026`.

## Daily puzzle and streaks

The **★ Daily** button opens one puzzle per calendar date. There is no server: the date picks the level and puzzle number, so everyone whose device shows the same date gets the same grid.

| Mon | Tue | Wed | Thu | Fri | Sat | Sun |
|---|---|---|---|---|---|---|
| Easy | Medium | Medium | Hard | Hard | Expert | Master |

- A day counts when you solve its puzzle on that date or the next, so a game that runs past midnight is not lost. The current streak ends today or yesterday; the best streak is your longest ever.
- The daily is saved separately from your other game, so neither replaces the other. Starting a new daily discards an unfinished daily from the day before.
- **Share** copies (or, on a phone, sends) the date, level, time, hint count and streak. It never includes any of the grid.
- Streaks live in this browser only (`localStorage`). Clearing site data or switching devices resets them, and they follow the device clock.

A link ending in `#daily` opens today's puzzle.

![Daily puzzle](docs/daily.png)

## Controls

| Action | Keyboard | Mouse / touch |
|---|---|---|
| Move | Arrow keys | Click or tap a cell |
| Enter a symbol | 1–9, A–G | Keypad |
| Pencil mark | Shift + symbol, or N for notes mode | Notes, then keypad |
| Erase | Delete, Backspace, 0 | Erase |
| Undo / redo | Ctrl+Z / Ctrl+Y | Undo / Redo |
| Hint / pause | H / P | Hint / ❚❚ |

- **Hint** names the technique, explains it and highlights the cells involved. Where a placement depends on eliminations, it walks through them one step at a time.
- **Auto notes** fills in every candidate. Placing a symbol removes that mark from its row, column and box.
- **Check** marks wrong entries. Clashes are highlighted as you type.
- **Rapid entry**: pick a symbol first, then tap cell after cell (also in notes mode).
- Pencil marks are one size, each symbol in its own fixed slot in the cell. On a phone they are small: select a cell to read them under the board, or use **Zoom in**.
- The game saves itself in the browser and pauses when you switch tabs.

## Development

```
index.html      page
css/style.css   layout and themes
js/engine.js    solver, logical rater, hints, generator
js/game.js      moves, notes, undo, saving
js/daily.js     daily puzzle and streak rules
js/i18n.js      English and Korean text
js/ui.js        rendering, input, worker, timer
tests/          bun tests
tools/bench.js  generation timing
```

The scripts are plain `<script>` files because browsers block ES modules on `file://`. The generator runs in a Web Worker built from a Blob of the engine's own source, for the same reason; `createEngine` in `js/engine.js` therefore has to stay self-contained. If a browser refuses the worker, generation runs on the page instead, with a brief pause.

Tests and timing need [Bun](https://bun.sh):

```
bun test
bun tools/bench.js 200
PER_LEVEL=100 bun test tests/generator.test.js   # longer soak (bash)
```

Tests snapshot the first puzzle of each level and one daily puzzle. If you change the generator or the weekday levels on purpose, existing puzzle numbers and dailies will give different puzzles; update with `bun test -u`.
