/* Game state: moves, pencil marks, undo/redo, save format. No DOM in here. */
(function (root) {
  'use strict';

  const HISTORY_LIMIT = 600;

  function createGame(E, data) {
    const puzzle = E.parse(data.puzzle);
    const solution = E.parse(data.solution);
    const game = {
      level: data.level,
      number: data.number,
      puzzle,
      solution,
      values: puzzle.slice(),
      notes: new Uint16Array(E.CELLS), // bit d = symbol d+1 pencilled in
      undoStack: [],
      redoStack: [],
      elapsed: 0,
      hints: 0,
      done: false,
      daily: data.daily || null, // date of the daily puzzle this is, if any
    };

    const isGiven = (i) => puzzle[i] !== 0;

    /* A move is a list of [cell, oldValue, oldNotes, newValue, newNotes]. */
    function commit(changes) {
      const move = [];
      for (const [i, value, notes] of changes) {
        if (game.values[i] === value && game.notes[i] === notes) continue;
        move.push([i, game.values[i], game.notes[i], value, notes]);
        game.values[i] = value;
        game.notes[i] = notes;
      }
      if (!move.length) return false;
      game.undoStack.push(move);
      if (game.undoStack.length > HISTORY_LIMIT) game.undoStack.shift();
      game.redoStack.length = 0;
      game.done = solved();
      return true;
    }

    /* Enter symbol v (1..16); entering the same symbol again clears the cell. */
    game.setValue = function (i, v) {
      if (game.done || isGiven(i)) return false;
      if (game.values[i] === v) return commit([[i, 0, game.notes[i]]]);
      const changes = [[i, v, 0]];
      const bit = 1 << (v - 1);
      for (const p of E.PEERS[i]) {
        if (game.notes[p] & bit) changes.push([p, game.values[p], game.notes[p] & ~bit]);
      }
      return commit(changes);
    };

    game.toggleNote = function (i, v) {
      if (game.done || isGiven(i) || game.values[i]) return false;
      return commit([[i, 0, game.notes[i] ^ (1 << (v - 1))]]);
    };

    game.erase = function (i) {
      if (game.done || isGiven(i)) return false;
      return commit([[i, 0, 0]]);
    };

    game.candidates = function (i) {
      if (game.values[i]) return 0;
      let mask = 0xffff;
      for (const p of E.PEERS[i]) if (game.values[p]) mask &= ~(1 << (game.values[p] - 1));
      return mask;
    };

    game.autoNotes = function () {
      if (game.done) return false;
      const changes = [];
      for (let i = 0; i < E.CELLS; i++) if (!game.values[i]) changes.push([i, 0, game.candidates(i)]);
      return commit(changes);
    };

    game.clearNotes = function () {
      if (game.done) return false;
      const changes = [];
      for (let i = 0; i < E.CELLS; i++) if (game.notes[i]) changes.push([i, game.values[i], 0]);
      return commit(changes);
    };

    function replay(from, to, valueAt, notesAt) {
      if (game.done || !from.length) return null;
      const move = from.pop();
      for (const change of move) {
        game.values[change[0]] = change[valueAt];
        game.notes[change[0]] = change[notesAt];
      }
      to.push(move);
      game.done = solved();
      return move[0][0];
    }
    /* Both return the cell the move was made in, or null. */
    game.undo = () => replay(game.undoStack, game.redoStack, 1, 2);
    game.redo = () => replay(game.redoStack, game.undoStack, 3, 4);

    /* Cells that clash with another cell holding the same symbol. */
    game.conflicts = function () {
      const bad = new Set();
      for (const unit of E.UNITS) {
        const seen = new Array(17).fill(-1);
        for (const i of unit) {
          const v = game.values[i];
          if (!v) continue;
          if (seen[v] >= 0) {
            bad.add(i);
            bad.add(seen[v]);
          } else seen[v] = i;
        }
      }
      return bad;
    };

    game.mistakes = function () {
      const out = [];
      for (let i = 0; i < E.CELLS; i++) if (game.values[i] && game.values[i] !== solution[i]) out.push(i);
      return out;
    };

    game.remaining = function () {
      const left = new Array(17).fill(16);
      for (let i = 0; i < E.CELLS; i++) if (game.values[i]) left[game.values[i]]--;
      return left;
    };

    function solved() {
      for (let i = 0; i < E.CELLS; i++) if (game.values[i] !== solution[i]) return false;
      return true;
    }

    game.serialize = function () {
      return {
        version: 1,
        level: game.level,
        number: game.number,
        puzzle: data.puzzle,
        solution: data.solution,
        values: E.format(game.values),
        notes: Array.from(game.notes),
        undo: game.undoStack,
        redo: game.redoStack,
        elapsed: Math.round(game.elapsed),
        hints: game.hints,
        ...(game.daily && { daily: game.daily }),
      };
    };

    return game;
  }

  /* Returns null for anything that is not a sound save of a real puzzle. */
  function loadGame(E, saved) {
    try {
      if (!saved || saved.version !== 1 || !E.LEVELS[saved.level]) return null;
      const game = createGame(E, saved);
      const values = E.parse(saved.values);
      for (let i = 0; i < E.CELLS; i++) {
        if (game.puzzle[i] && (values[i] !== game.puzzle[i] || game.solution[i] !== game.puzzle[i])) return null;
      }
      if (!Array.isArray(saved.notes) || saved.notes.length !== E.CELLS) return null;
      game.values.set(values);
      game.notes.set(saved.notes);
      game.undoStack = Array.isArray(saved.undo) ? saved.undo : [];
      game.redoStack = Array.isArray(saved.redo) ? saved.redo : [];
      game.elapsed = Number(saved.elapsed) || 0;
      game.hints = Number(saved.hints) || 0;
      game.done = game.values.every((v, i) => v === game.solution[i]);
      return game;
    } catch (err) {
      return null;
    }
  }

  const api = { createGame, loadGame };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SedecimGame = api;
})(this);
