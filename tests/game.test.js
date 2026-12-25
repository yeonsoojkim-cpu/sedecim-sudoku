const { test, expect, describe, beforeEach } = require('bun:test');
const { E } = require('./helpers.js');
const { createGame, loadGame } = require('../js/game.js');

const data = E.generate(3, 1);
let game;
let empty;
beforeEach(() => {
  game = createGame(E, data);
  empty = [...game.values.keys()].filter((i) => !game.values[i]);
});

test('givens cannot be changed', () => {
  const given = game.puzzle.findIndex((v) => v);
  expect(game.setValue(given, 1)).toBe(false);
  expect(game.erase(given)).toBe(false);
  expect(game.toggleNote(given, 1)).toBe(false);
});

test('placing a symbol removes that pencil mark from peers, and undo restores it', () => {
  const i = empty[0];
  const peer = E.PEERS[i].find((p) => !game.values[p]);
  const v = game.solution[i];
  game.toggleNote(peer, v);
  game.setValue(i, v);
  expect(game.notes[peer]).toBe(0);
  expect(game.undo()).toBe(i);
  expect(game.values[i]).toBe(0);
  expect(game.notes[peer]).toBe(1 << (v - 1));
  game.redo();
  expect(game.values[i]).toBe(v);
  expect(game.notes[peer]).toBe(0);
});

test('entering the same symbol twice clears it, and a new move drops redo', () => {
  const i = empty[0];
  game.setValue(i, 3);
  game.setValue(i, 3);
  expect(game.values[i]).toBe(0);
  game.undo();
  game.setValue(empty[1], 4);
  expect(game.redo()).toBeNull();
});

test('auto notes always include the right answer', () => {
  game.autoNotes();
  for (const i of empty) expect(game.notes[i] & (1 << (game.solution[i] - 1))).toBeTruthy();
  game.clearNotes();
  expect(game.notes.every((n) => !n)).toBe(true);
});

test('conflicts and mistakes are reported', () => {
  const i = empty[0];
  const clash = E.PEERS[i].find((p) => game.values[p]);
  game.setValue(i, game.values[clash]);
  expect([...game.conflicts()]).toEqual(expect.arrayContaining([i, clash]));
  expect(game.mistakes()).toEqual([i]);
});

test('filling every cell correctly wins and freezes the game', () => {
  for (const i of empty) game.setValue(i, game.solution[i]);
  expect(game.done).toBe(true);
  expect(game.conflicts().size).toBe(0);
  expect(game.undo()).toBeNull();
  expect(game.erase(empty[0])).toBe(false);
});

describe('saving', () => {
  test('round trips through JSON with history', () => {
    game.setValue(empty[0], 2);
    game.toggleNote(empty[1], 5);
    game.elapsed = 73.4;
    const back = loadGame(E, JSON.parse(JSON.stringify(game.serialize())));
    expect(back.values).toEqual(game.values);
    expect(back.notes).toEqual(game.notes);
    expect(back.elapsed).toBe(73);
    back.undo();
    expect(back.notes[empty[1]]).toBe(0);
  });

  test('rejects broken or tampered saves', () => {
    const good = game.serialize();
    const given = game.puzzle.findIndex((v) => v);
    expect(loadGame(E, null)).toBeNull();
    expect(loadGame(E, {})).toBeNull();
    expect(loadGame(E, { ...good, values: '.'.repeat(256) })).toBeNull();
    expect(loadGame(E, { ...good, notes: [] })).toBeNull();
    expect(loadGame(E, { ...good, puzzle: good.puzzle.slice(1) })).toBeNull();
    expect(loadGame(E, good).puzzle[given]).toBeGreaterThan(0);
  });
});
