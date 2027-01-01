/*
 * Daily puzzle and streak rules. No DOM and no storage in here.
 *
 * A "day" is the player's local calendar date written as YYYY-MM-DD. The puzzle
 * for a date is an ordinary (level, number) puzzle, so everyone with the same
 * date gets the same grid without a server.
 *
 * Streak rules:
 *  - A day counts when its daily puzzle is solved on that date or the next one
 *    (so a game running past midnight is not lost).
 *  - The current streak is the run of counted days ending today or yesterday.
 *  - The best streak is the longest run ever. Only the first solve of a day is kept.
 */
(function (root) {
  'use strict';

  /* Monday is gentle, the week builds up to Sunday. Index 0 is Sunday. */
  const WEEKDAY_LEVEL = [5, 1, 2, 2, 3, 3, 4];
  const DAY_MS = 86400000;
  const pad = (n) => String(n).padStart(2, '0');

  function dateKey(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }
  /* Calendar arithmetic is done in UTC so that daylight saving cannot skip a day. */
  function dayNumber(key) {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(key);
    if (!m) return NaN;
    const ms = Date.UTC(+m[1], m[2] - 1, +m[3]);
    return new Date(ms).toISOString().slice(0, 10) === key ? ms / DAY_MS : NaN;
  }
  const addDays = (key, n) => new Date((dayNumber(key) + n) * DAY_MS).toISOString().slice(0, 10);

  /* Which puzzle belongs to a date. Changing this changes past and future dailies. */
  function spec(key) {
    const weekday = new Date(dayNumber(key) * DAY_MS).getUTCDay();
    return { level: WEEKDAY_LEVEL[weekday], number: Number(key.replace(/-/g, '')) };
  }

  const countsOn = (key, today) => {
    const late = dayNumber(today) - dayNumber(key);
    return late === 0 || late === 1;
  };

  /* Accepts whatever was in storage and returns a well-formed record. */
  function sanitize(raw) {
    const days = {};
    if (raw && typeof raw.days === 'object' && raw.days) {
      for (const key of Object.keys(raw.days)) {
        const entry = raw.days[key];
        if (Number.isNaN(dayNumber(key)) || !entry) continue;
        days[key] = { time: Math.max(0, Number(entry.time) || 0), hints: Math.max(0, Number(entry.hints) || 0) };
      }
    }
    return { version: 1, days };
  }

  /* Returns { stats, counted }. `today` is the date on which the solve happened. */
  function record(stats, key, today, result) {
    const next = sanitize(stats);
    if (!countsOn(key, today)) return { stats: next, counted: false };
    if (!next.days[key]) next.days[key] = { time: Math.round(result.time), hints: result.hints };
    return { stats: next, counted: true };
  }

  function summary(stats, today) {
    const days = sanitize(stats).days;
    const solved = Object.keys(days).sort();
    let best = 0;
    let run = 0;
    let previous = NaN;
    for (const key of solved) {
      const n = dayNumber(key);
      run = n === previous + 1 ? run + 1 : 1;
      best = Math.max(best, run);
      previous = n;
    }
    let current = 0;
    let key = days[today] ? today : addDays(today, -1);
    while (days[key]) {
      current++;
      key = addDays(key, -1);
    }
    return { current, best, total: solved.length, today: days[today] || null };
  }

  const api = { dateKey, dayNumber, addDays, spec, countsOn, sanitize, record, summary };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SedecimDaily = api;
})(this);
