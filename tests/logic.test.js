const { test, expect, describe } = require('bun:test');
const { E, PATTERN } = require('./helpers.js');

/* A state with no placements in which the true digit is always a candidate. */
function fuzzState(rng) {
  const solution = E.randomSolution(rng);
  const s = E.stateFrom(new Uint8Array(256));
  const extra = 0.05 + rng() * 0.3;
  const known = rng() * 0.5;
  for (let i = 0; i < 256; i++) {
    let mask = 1 << (solution[i] - 1);
    if (rng() >= known) for (let d = 0; d < 16; d++) if (rng() < extra) mask |= 1 << d;
    s.cand[i] = mask;
  }
  return { s, solution };
}

test('every technique is sound, and every one of them fires', () => {
  const rng = E.rngFrom('fuzz');
  const fired = {};
  for (let round = 0; round < 300; round++) {
    const { s, solution } = fuzzState(rng);
    const finders = [E.findSingle, ...E.ELIMINATORS.map((e) => e[1])];
    for (const find of finders) {
      const step = find(s);
      if (!step) continue;
      fired[step.tech] = (fired[step.tech] || 0) + 1;
      for (const [i, d] of step.places) expect([step.tech, d + 1]).toEqual([step.tech, solution[i]]);
      for (const [i, d] of step.elims) {
        expect([step.tech, i, d + 1 === solution[i]]).toEqual([step.tech, i, false]);
        expect(s.cand[i] & (1 << d)).toBeTruthy();
      }
      for (const [i, d] of step.premises) expect(s.cand[i] & (1 << d)).toBeFalsy();
      expect(E.describe(step).length).toBeGreaterThan(20);
    }
  }
  // naked singles lose to hidden singles here; they have their own test below
  expect(Object.keys(E.TECHNIQUES).filter((t) => !fired[t] && t !== 'naked-single')).toEqual([]);
}, 120000);

/* Hand-built positions: one per family, checking the exact eliminations. */
const blank = () => E.stateFrom(new Uint8Array(256));
const finder = (tech) => {
  return (s) => {
    for (const [, find] of E.ELIMINATORS) {
      const step = find(s);
      if (step && step.tech === tech) return step;
    }
    return null;
  };
};
const cell = (r, c) => r * 16 + c;
const drop = (s, i, d) => (s.cand[i] &= ~(1 << d));

describe('known patterns', () => {
  test('naked single', () => {
    const s = blank();
    s.cand[cell(3, 3)] = 1 << 9;
    const step = E.findSingle(s);
    expect(step.tech).toBe('naked-single');
    expect(step.places).toEqual([[cell(3, 3), 9]]);
  });

  test('pointing pair', () => {
    const s = blank();
    // In box 1, symbol 1 fits only in row 1.
    for (let r = 1; r < 4; r++) for (let c = 0; c < 4; c++) drop(s, cell(r, c), 0);
    const step = finder('pointing')(s);
    expect(step.elims).toHaveLength(12);
    expect(step.elims.every(([i, d]) => E.ROW[i] === 0 && E.COL[i] >= 4 && d === 0)).toBe(true);
  });

  test('naked pair', () => {
    const s = blank();
    s.cand[cell(0, 0)] = 0b11;
    s.cand[cell(0, 5)] = 0b11;
    const step = finder('naked-pair')(s);
    expect(step.elims).toHaveLength(28);
    expect(step.elims.every(([i, d]) => E.ROW[i] === 0 && d < 2)).toBe(true);
  });

  test('X-Wing', () => {
    const s = blank();
    for (const r of [2, 9]) for (let c = 0; c < 16; c++) if (c !== 1 && c !== 11) drop(s, cell(r, c), 6);
    const step = finder('x-wing')(s);
    expect(step.elims).toHaveLength(28);
    expect(step.elims.every(([i, d]) => [1, 11].includes(E.COL[i]) && ![2, 9].includes(E.ROW[i]) && d === 6)).toBe(true);
  });

  test('XY-Wing', () => {
    const s = blank();
    s.cand[cell(0, 0)] = 0b011; // pivot {1,2}
    s.cand[cell(0, 8)] = 0b101; // pincer {1,3}
    s.cand[cell(8, 0)] = 0b110; // pincer {2,3}
    const step = finder('xy-wing')(s);
    expect(step.elims).toEqual([[cell(8, 8), 2]]);
  });
});

describe('hints', () => {
  test('a finished or contradictory grid gives none', () => {
    expect(E.hintChain(PATTERN)).toBeNull();
  });

  test('following hints solves a Master puzzle, one correct symbol at a time', () => {
    const data = E.generate(5, 1);
    const values = E.parse(data.puzzle);
    const solution = E.parse(data.solution);
    const used = new Set();
    let guard = 0;
    while (values.some((v) => !v)) {
      const chain = E.hintChain(values);
      expect(chain).not.toBeNull();
      // Every step must be justified using only the steps shown before it.
      const state = E.stateFrom(values);
      for (const step of chain) {
        for (const [i, d] of step.premises) expect(state.cand[i] & (1 << d)).toBeFalsy();
        E.applyStep(state, step);
        used.add(step.tech);
      }
      const [i, d] = chain.at(-1).places[0];
      expect(d + 1).toBe(solution[i]);
      values[i] = d + 1;
      expect(++guard).toBeLessThanOrEqual(256);
    }
    expect([...used].some((t) => E.TECHNIQUES[t].level > 1)).toBe(true);
  }, 30000);
});
