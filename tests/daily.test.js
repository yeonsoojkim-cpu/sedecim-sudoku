const { test, expect, describe } = require('bun:test');
const D = require('../js/daily.js');
const E = require('../js/engine.js')();
const { createGame, loadGame } = require('../js/game.js');

const solve = (stats, date, on = date) => D.record(stats, date, on, { time: 100, hints: 0 });
const run = (...dates) => dates.reduce((stats, date) => solve(stats, date).stats, null);

describe('calendar', () => {
  test('uses the local calendar date', () => {
    expect(D.dateKey(new Date(2027, 0, 1, 0, 0, 1))).toBe('2027-01-01');
    expect(D.dateKey(new Date(2027, 0, 1, 23, 59, 59))).toBe('2027-01-01');
  });
  test('adding days crosses months, years, leap days and clock changes', () => {
    expect(D.addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(D.addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(D.addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(D.addDays('2027-03-14', 1)).toBe('2027-03-15'); // US daylight saving
  });
  test('rejects things that are not dates', () => {
    for (const bad of ['', 'x', '2027-1-1', '2027-02-30', '2027-13-01']) expect(D.dayNumber(bad)).toBeNaN();
  });
});

describe('the puzzle for a date', () => {
  test('is fixed by the date, with the level set by the weekday', () => {
    expect(D.spec('2027-01-01')).toEqual({ level: 3, number: 20270101 }); // Friday
    const week = [0, 1, 2, 3, 4, 5, 6].map((n) => D.spec(D.addDays('2027-01-04', n)).level); // from Monday
    expect(week).toEqual([1, 2, 2, 3, 3, 4, 5]);
  });

  test('two players get the same, uniquely solvable grid, and it is pinned', () => {
    const { level, number } = D.spec('2027-01-01');
    const puzzle = E.generate(level, number).puzzle;
    expect(require('../js/engine.js')().generate(level, number).puzzle).toBe(puzzle);
    expect(E.solve(E.parse(puzzle), { limit: 2 }).count).toBe(1);
    expect(Bun.hash(puzzle).toString()).toMatchSnapshot();
  });

  test('different dates give different grids', () => {
    const puzzles = ['2027-01-07', '2027-01-08'].map((d) => E.generate(D.spec(d).level, D.spec(d).number).puzzle);
    expect(puzzles[0]).not.toBe(puzzles[1]);
  });

  test('every weekday level can be built for a month of dates', () => {
    for (let n = 0; n < 31; n++) {
      const { level, number } = D.spec(D.addDays('2027-01-01', n));
      expect(E.generate(level, number).level).toBe(level);
    }
  }, 60000);
});

describe('streaks', () => {
  test('start at zero', () => {
    expect(D.summary(null, '2027-01-01')).toEqual({ current: 0, best: 0, total: 0, today: null });
  });

  test('consecutive days add up, across a year boundary', () => {
    const stats = run('2026-12-30', '2026-12-31', '2027-01-01');
    expect(D.summary(stats, '2027-01-01')).toMatchObject({ current: 3, best: 3, total: 3 });
  });

  test('stay alive the next day, and break after a missed one', () => {
    const stats = run('2027-01-01', '2027-01-02');
    expect(D.summary(stats, '2027-01-03').current).toBe(2);
    expect(D.summary(stats, '2027-01-04')).toMatchObject({ current: 0, best: 2 });
  });

  test('best survives a break', () => {
    const stats = run('2027-01-01', '2027-01-02', '2027-01-03', '2027-01-06');
    expect(D.summary(stats, '2027-01-06')).toMatchObject({ current: 1, best: 3, total: 4 });
  });

  test('a puzzle finished just after midnight still counts for its own date', () => {
    let stats = run('2027-01-01');
    const result = solve(stats, '2027-01-02', '2027-01-03');
    expect(result.counted).toBe(true);
    stats = solve(result.stats, '2027-01-03').stats;
    expect(D.summary(stats, '2027-01-03')).toMatchObject({ current: 3, best: 3 });
  });

  test('finishing two or more days late, or early, does not count', () => {
    for (const on of ['2027-01-03', '2026-12-31']) {
      const result = solve(null, '2027-01-01', on);
      expect(result.counted).toBe(false);
      expect(result.stats.days).toEqual({});
    }
  });

  test('only the first solve of a day is kept', () => {
    const first = D.record(null, '2027-01-01', '2027-01-01', { time: 500.4, hints: 3 }).stats;
    const again = D.record(first, '2027-01-01', '2027-01-01', { time: 20, hints: 0 }).stats;
    expect(again.days['2027-01-01']).toEqual({ time: 500, hints: 3 });
    expect(D.summary(again, '2027-01-01').total).toBe(1);
  });

  test('damaged storage is tolerated', () => {
    for (const raw of [null, 5, 'x', {}, { days: 7 }, { days: { nonsense: {}, '2027-01-01': null } }]) {
      expect(D.sanitize(raw)).toEqual({ version: 1, days: {} });
    }
  });
});

describe('saves', () => {
  const data = E.generate(1, 1);
  test('a daily game remembers its date', () => {
    const game = createGame(E, { ...data, daily: '2027-01-01' });
    expect(loadGame(E, JSON.parse(JSON.stringify(game.serialize()))).daily).toBe('2027-01-01');
  });
  test('saves from before the daily puzzle load unchanged', () => {
    const saved = JSON.parse(JSON.stringify(createGame(E, data).serialize()));
    expect('daily' in saved).toBe(false);
    expect(saved.version).toBe(1);
    expect(loadGame(E, saved).daily).toBeNull();
  });
});
