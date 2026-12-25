const { test, expect, describe } = require('bun:test');
const { E, isValidSolution } = require('./helpers.js');

const PER_LEVEL = Number(process.env.PER_LEVEL || 8);

for (const level of [1, 2, 3, 4, 5]) {
  describe(E.LEVELS[level].name, () => {
    test(`${PER_LEVEL} puzzles: unique, logically solvable, correctly rated`, () => {
      for (let n = 1; n <= PER_LEVEL; n++) {
        const p = E.generate(level, n * 7919);
        const puzzle = E.parse(p.puzzle);
        const solution = E.parse(p.solution);
        expect(isValidSolution(solution)).toBe(true);
        expect(puzzle.every((v, i) => !v || v === solution[i])).toBe(true);
        // 180-degree symmetric givens
        expect(puzzle.every((v, i) => !v === !puzzle[255 - i])).toBe(true);

        const proof = E.solve(puzzle, { limit: 2 });
        expect(proof.aborted).toBe(false);
        expect(proof.count).toBe(1);
        expect(Array.from(proof.solution)).toEqual(Array.from(solution));

        const rating = E.rate(puzzle);
        expect(rating.solved).toBe(true);
        expect(rating.level).toBe(level);
        // the level is necessary, not just sufficient
        if (level > 1) expect(E.rate(puzzle, level - 1).solved).toBe(false);
      }
    }, 120000);
  });
}

test('the same level and number give the same puzzle', () => {
  expect(E.generate(3, 42).puzzle).toBe(E.generate(3, 42).puzzle);
  expect(E.generate(3, 43).puzzle).not.toBe(E.generate(3, 42).puzzle);
});

test('puzzle numbers are stable across releases', () => {
  // Fails if a change to the engine would silently renumber everyone's puzzles.
  expect(Bun.hash([1, 2, 3, 4, 5].map((l) => E.generate(l, 1).puzzle).join('')).toString()).toMatchSnapshot();
});

test('rating reports unsolvable-by-logic instead of guessing', () => {
  const rating = E.rate(new Uint8Array(256));
  expect(rating.solved).toBe(false);
});

test('progress is reported up to 1', () => {
  const seen = [];
  E.generate(2, 5, (p) => seen.push(p.fraction));
  expect(seen.length).toBeGreaterThan(50);
  expect(Math.max(...seen)).toBe(1);
});

test('the engine survives being rebuilt from its source text (as the worker does)', () => {
  const createEngine = require('../js/engine.js');
  const rebuilt = new Function(createEngine.toString() + '\nreturn createEngine();')();
  expect(rebuilt.generate(4, 9).puzzle).toBe(E.generate(4, 9).puzzle);
});
