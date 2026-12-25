const { test, expect, describe } = require('bun:test');
const { E, PATTERN, isValidSolution } = require('./helpers.js');

describe('puzzle strings', () => {
  test('round trip', () => {
    const s = E.format(PATTERN);
    expect(s).toHaveLength(256);
    expect(Array.from(E.parse(s))).toEqual(PATTERN);
  });
  test('rejects bad input', () => {
    expect(() => E.parse('123')).toThrow();
    expect(() => E.parse('H' + '.'.repeat(255))).toThrow();
  });
});

describe('exhaustive solver', () => {
  test('pattern grid is a valid solution', () => {
    expect(isValidSolution(PATTERN)).toBe(true);
  });

  test('fills holes and reports exactly one solution', () => {
    const puzzle = PATTERN.slice();
    for (let i = 0; i < 256; i += 3) puzzle[i] = 0;
    const r = E.solve(puzzle);
    expect(r.count).toBe(1);
    expect(r.aborted).toBe(false);
    expect(Array.from(r.solution)).toEqual(PATTERN);
  });

  test('finds a second solution when two symbols can swap', () => {
    // Blank every copy of symbols 1 and 2: swapping them gives another grid.
    const puzzle = PATTERN.map((v) => (v <= 2 ? 0 : v));
    expect(E.solve(puzzle, { limit: 2 }).count).toBe(2);
  });

  test('empty grid has many solutions', () => {
    expect(E.solve(new Uint8Array(256), { limit: 2 }).count).toBe(2);
  });

  test('contradictions have none', () => {
    const clash = new Uint8Array(256);
    clash[0] = 5;
    clash[1] = 5;
    expect(E.solve(clash).count).toBe(0);

    // R1C1 has no candidate left: its row holds 2..16 and its column holds 1.
    const stuck = new Uint8Array(256);
    for (let c = 1; c < 16; c++) stuck[c] = c + 1;
    stuck[5 * 16] = 1;
    expect(E.solve(stuck).count).toBe(0);
  });

  test('random solutions are valid, seeded and distinct', () => {
    const a = E.randomSolution(E.rngFrom('a'));
    expect(isValidSolution(a)).toBe(true);
    expect(Array.from(E.randomSolution(E.rngFrom('a')))).toEqual(Array.from(a));
    expect(Array.from(E.randomSolution(E.rngFrom('b')))).not.toEqual(Array.from(a));
  });
});
