/*
 * Sedecim engine: 16x16 sudoku solver, logical rater and generator.
 *
 * Everything lives inside one self-contained factory function. The page loads this
 * file with a plain <script> tag, and builds its Web Worker from
 * `createEngine.toString()` (a Blob URL), because file:// pages may not load worker
 * scripts or ES modules from disk. So: nothing in here may refer to anything
 * outside the function body.
 */
function createEngine() {
  'use strict';

  const N = 16;
  const CELLS = 256;
  const ALL = 0xffff;
  const SYMBOLS = '123456789ABCDEFG';

  /* ---------- geometry ---------- */
  const ROW = new Uint8Array(CELLS);
  const COL = new Uint8Array(CELLS);
  const BOX = new Uint8Array(CELLS);
  const UNITS = []; // 0-15 rows, 16-31 columns, 32-47 boxes
  for (let u = 0; u < 48; u++) UNITS.push([]);
  for (let i = 0; i < CELLS; i++) {
    const r = i >> 4;
    const c = i & 15;
    const b = (r >> 2) * 4 + (c >> 2);
    ROW[i] = r;
    COL[i] = c;
    BOX[i] = b;
    UNITS[r].push(i);
    UNITS[16 + c].push(i);
    UNITS[32 + b].push(i);
  }
  const PEERS = [];
  const SEES = new Uint8Array(CELLS * CELLS);
  for (let i = 0; i < CELLS; i++) {
    const list = [];
    for (let j = 0; j < CELLS; j++) {
      if (i !== j && (ROW[i] === ROW[j] || COL[i] === COL[j] || BOX[i] === BOX[j])) {
        list.push(j);
        SEES[i * CELLS + j] = 1;
      }
    }
    PEERS.push(list);
  }

  const POP = new Uint8Array(65536);
  for (let i = 1; i < 65536; i++) POP[i] = POP[i >> 1] + (i & 1);
  const lowDigit = (m) => 31 - Math.clz32(m & -m);
  const digitsOf = (m) => {
    const out = [];
    while (m) {
      out.push(lowDigit(m));
      m &= m - 1;
    }
    return out;
  };

  /* ---------- puzzle strings ---------- */
  function parse(str) {
    if (typeof str !== 'string' || str.length !== CELLS) throw new Error('puzzle must be 256 characters');
    const out = new Uint8Array(CELLS); // 0 = empty, 1..16
    for (let i = 0; i < CELLS; i++) {
      const ch = str[i].toUpperCase();
      if (ch === '.' || ch === '0') continue;
      const d = SYMBOLS.indexOf(ch);
      if (d < 0) throw new Error('bad symbol ' + ch);
      out[i] = d + 1;
    }
    return out;
  }
  function format(values) {
    let s = '';
    for (let i = 0; i < CELLS; i++) s += values[i] ? SYMBOLS[values[i] - 1] : '.';
    return s;
  }

  /* ---------- seeded random ---------- */
  function rngFrom(text) {
    let h = 1779033703 ^ text.length;
    for (let i = 0; i < text.length; i++) {
      h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    let a = h >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }

  /* ---------- exhaustive solver (proves uniqueness) ---------- */
  function emptyState() {
    return { val: new Uint8Array(CELLS), cand: new Uint16Array(CELLS).fill(ALL), left: CELLS };
  }
  function cloneState(s) {
    return { val: s.val.slice(), cand: s.cand.slice(), left: s.left };
  }
  /* Place digit d (0..15) in cell i. Returns false on contradiction. */
  function assign(s, i, d) {
    const bit = 1 << d;
    if (!(s.cand[i] & bit)) return false;
    s.val[i] = d + 1;
    s.cand[i] = 0;
    s.left--;
    const peers = PEERS[i];
    for (let k = 0; k < peers.length; k++) {
      const p = peers[k];
      if (s.cand[p] & bit) {
        s.cand[p] &= ~bit;
        if (!s.cand[p]) return false;
      }
    }
    return true;
  }
  function stateFrom(values) {
    const s = emptyState();
    for (let i = 0; i < CELLS; i++) {
      if (values[i] && !assign(s, i, values[i] - 1)) return null;
    }
    return s;
  }
  /* Apply naked and hidden singles until nothing changes. False on contradiction. */
  function propagate(s) {
    let changed = true;
    while (changed && s.left) {
      changed = false;
      for (let i = 0; i < CELLS; i++) {
        const m = s.cand[i];
        if (m && !(m & (m - 1))) {
          if (!assign(s, i, lowDigit(m))) return false;
          changed = true;
        }
      }
      if (changed) continue;
      for (let u = 0; u < 48; u++) {
        const unit = UNITS[u];
        let once = 0;
        let twice = 0;
        let placed = 0;
        for (let k = 0; k < N; k++) {
          const i = unit[k];
          if (s.val[i]) placed |= 1 << (s.val[i] - 1);
          else {
            twice |= once & s.cand[i];
            once |= s.cand[i];
          }
        }
        if ((once | placed) !== ALL) return false;
        let single = once & ~twice;
        while (single) {
          const bit = single & -single;
          single ^= bit;
          let k = 0;
          while (k < N && !(s.cand[unit[k]] & bit)) k++;
          if (k === N || !assign(s, unit[k], lowDigit(bit))) return false;
          changed = true;
        }
      }
    }
    return true;
  }
  /*
   * Count solutions, stopping at `limit`. `rng` randomises the branch order.
   * `maxNodes` bounds the search; `aborted` is set if it was hit, in which case
   * the count is a lower bound only.
   */
  function search(start, limit, rng, maxNodes) {
    const result = { count: 0, solution: null, nodes: 0, aborted: false };
    (function rec(s) {
      if (++result.nodes > maxNodes) {
        result.aborted = true;
        return;
      }
      if (!propagate(s)) return;
      if (!s.left) {
        result.count++;
        if (!result.solution) result.solution = s.val.slice();
        return;
      }
      let best = -1;
      let bestN = 17;
      for (let i = 0; i < CELLS; i++) {
        if (s.val[i]) continue;
        const n = POP[s.cand[i]];
        if (n < bestN) {
          bestN = n;
          best = i;
          if (n === 2) break;
        }
      }
      const digits = digitsOf(s.cand[best]);
      if (rng) shuffle(digits, rng);
      for (let k = 0; k < digits.length; k++) {
        const next = k === digits.length - 1 ? s : cloneState(s);
        if (assign(next, best, digits[k])) rec(next);
        if (result.count >= limit || result.aborted) return;
      }
    })(start);
    return result;
  }
  function solve(values, options) {
    const opts = options || {};
    const s = stateFrom(values);
    if (!s) return { count: 0, solution: null, nodes: 0, aborted: false };
    return search(s, opts.limit || 2, opts.rng || null, opts.maxNodes || 5e6);
  }

  function randomSolution(rng) {
    for (;;) {
      const s = emptyState();
      const first = shuffle([...Array(N).keys()], rng);
      for (let c = 0; c < N; c++) assign(s, c, first[c]);
      const r = search(s, 1, rng, 3000); // restart rather than thrash
      if (r.count) return r.solution;
    }
  }

  /* ---------- logical (human) techniques ---------- */
  const LEVELS = [
    null,
    { id: 1, key: 'easy', name: 'Easy', needs: 'Naked and hidden singles' },
    { id: 2, key: 'medium', name: 'Medium', needs: 'Locked candidates' },
    { id: 3, key: 'hard', name: 'Hard', needs: 'Pairs and triples' },
    { id: 4, key: 'expert', name: 'Expert', needs: 'Quads, X-Wing, Swordfish' },
    { id: 5, key: 'master', name: 'Master', needs: 'Jellyfish, XY-Wing, XYZ-Wing' },
  ];

  const TECHNIQUES = {
    'hidden-single': { name: 'Hidden single', level: 1 },
    'naked-single': { name: 'Naked single', level: 1 },
    pointing: { name: 'Locked candidates (pointing)', level: 2 },
    claiming: { name: 'Locked candidates (claiming)', level: 2 },
    'naked-pair': { name: 'Naked pair', level: 3 },
    'hidden-pair': { name: 'Hidden pair', level: 3 },
    'naked-triple': { name: 'Naked triple', level: 3 },
    'hidden-triple': { name: 'Hidden triple', level: 3 },
    'x-wing': { name: 'X-Wing', level: 4 },
    'naked-quad': { name: 'Naked quad', level: 4 },
    'hidden-quad': { name: 'Hidden quad', level: 4 },
    swordfish: { name: 'Swordfish', level: 4 },
    jellyfish: { name: 'Jellyfish', level: 5 },
    'xy-wing': { name: 'XY-Wing', level: 5 },
    'xyz-wing': { name: 'XYZ-Wing', level: 5 },
  };

  /*
   * A step is { tech, cells, units, digits, places, elims, premises }.
   * places/elims are lists of [cell, digit]. `premises` lists the candidates that
   * must already be absent for the pattern to hold; hints use it to show only the
   * eliminations that actually lead to the next placement.
   */
  function findSingle(s) {
    // Hidden singles first (boxes, then rows and columns): easiest to spot by eye.
    for (let n = 0; n < 48; n++) {
      const u = (n + 32) % 48;
      const unit = UNITS[u];
      let once = 0;
      let twice = 0;
      for (let k = 0; k < N; k++) {
        const m = s.cand[unit[k]];
        twice |= once & m;
        once |= m;
      }
      const single = once & ~twice;
      if (single) {
        const d = lowDigit(single);
        const cell = unit.find((i) => s.cand[i] & (1 << d));
        const premises = [];
        for (const i of unit) if (i !== cell && !s.val[i]) premises.push([i, d]);
        return { tech: 'hidden-single', cells: [cell], units: [u], digits: [d], places: [[cell, d]], elims: [], premises };
      }
    }
    for (let i = 0; i < CELLS; i++) {
      const m = s.cand[i];
      if (m && !(m & (m - 1))) {
        const d = lowDigit(m);
        const premises = [];
        for (let x = 0; x < N; x++) if (x !== d) premises.push([i, x]);
        return { tech: 'naked-single', cells: [i], units: [], digits: [d], places: [[i, d]], elims: [], premises };
      }
    }
    return null;
  }

  function lockedCandidates(s, pointing) {
    const from = pointing ? [32, 48] : [0, 32];
    for (let u = from[0]; u < from[1]; u++) {
      for (let d = 0; d < N; d++) {
        const bit = 1 << d;
        let rows = 0;
        let cols = 0;
        let boxes = 0;
        const cells = [];
        for (const i of UNITS[u]) {
          if (s.cand[i] & bit) {
            cells.push(i);
            rows |= 1 << ROW[i];
            cols |= 1 << COL[i];
            boxes |= 1 << BOX[i];
          }
        }
        if (cells.length < 2 || cells.length > 4) continue;
        let target = -1;
        if (pointing) {
          if (POP[rows] === 1) target = lowDigit(rows);
          else if (POP[cols] === 1) target = 16 + lowDigit(cols);
        } else if (POP[boxes] === 1) target = 32 + lowDigit(boxes);
        if (target < 0) continue;
        const elims = [];
        for (const i of UNITS[target]) if (s.cand[i] & bit && !cells.includes(i)) elims.push([i, d]);
        if (!elims.length) continue;
        const premises = [];
        for (const i of UNITS[u]) if (!s.val[i] && !cells.includes(i)) premises.push([i, d]);
        return { tech: pointing ? 'pointing' : 'claiming', cells, units: [u, target], digits: [d], places: [], elims, premises };
      }
    }
    return null;
  }

  /* Visit every `size`-subset of items whose combined mask has at most `size` bits. */
  function eachSubset(masks, size, visit) {
    const pick = [];
    return (function rec(start, union) {
      if (pick.length === size) return visit(pick, union);
      for (let k = start; k <= masks.length - (size - pick.length); k++) {
        const next = union | masks[k];
        if (POP[next] > size) continue;
        pick.push(k);
        const found = rec(k + 1, next);
        pick.pop();
        if (found) return found;
      }
      return null;
    })(0, 0);
  }

  function nakedSubset(s, size) {
    const tech = [null, null, 'naked-pair', 'naked-triple', 'naked-quad'][size];
    for (let u = 0; u < 48; u++) {
      const open = [];
      const cells = [];
      const masks = [];
      for (const i of UNITS[u]) {
        if (s.val[i]) continue;
        open.push(i);
        if (POP[s.cand[i]] >= 2 && POP[s.cand[i]] <= size) {
          cells.push(i);
          masks.push(s.cand[i]);
        }
      }
      if (open.length <= size || cells.length < size) continue;
      const step = eachSubset(masks, size, (pick, union) => {
        const chosen = pick.map((k) => cells[k]);
        const elims = [];
        for (const i of open) {
          if (chosen.includes(i)) continue;
          for (const d of digitsOf(s.cand[i] & union)) elims.push([i, d]);
        }
        if (!elims.length) return null;
        const premises = [];
        for (const i of chosen) for (const d of digitsOf(ALL & ~union)) premises.push([i, d]);
        return { tech, cells: chosen, units: [u], digits: digitsOf(union), places: [], elims, premises };
      });
      if (step) return step;
    }
    return null;
  }

  function hiddenSubset(s, size) {
    const tech = [null, null, 'hidden-pair', 'hidden-triple', 'hidden-quad'][size];
    for (let u = 0; u < 48; u++) {
      const unit = UNITS[u];
      const digits = [];
      const masks = []; // positions (bit k = unit[k]) still open for each digit
      for (let d = 0; d < N; d++) {
        let pos = 0;
        for (let k = 0; k < N; k++) if (s.cand[unit[k]] & (1 << d)) pos |= 1 << k;
        if (POP[pos] >= 2 && POP[pos] <= size) {
          digits.push(d);
          masks.push(pos);
        }
      }
      if (digits.length < size) continue;
      const step = eachSubset(masks, size, (pick, union) => {
        const chosen = pick.map((k) => digits[k]);
        let keep = 0;
        for (const d of chosen) keep |= 1 << d;
        const cells = digitsOf(union).map((k) => unit[k]);
        const elims = [];
        for (const i of cells) for (const d of digitsOf(s.cand[i] & ~keep)) elims.push([i, d]);
        if (!elims.length) return null;
        const premises = [];
        for (const i of unit) {
          if (s.val[i] || cells.includes(i)) continue;
          for (const d of chosen) premises.push([i, d]);
        }
        return { tech, cells, units: [u], digits: chosen, places: [], elims, premises };
      });
      if (step) return step;
    }
    return null;
  }

  function fish(s, size) {
    const tech = [null, null, 'x-wing', 'swordfish', 'jellyfish'][size];
    for (let d = 0; d < N; d++) {
      const bit = 1 << d;
      for (let byRow = 1; byRow >= 0; byRow--) {
        const base = byRow ? 0 : 16;
        const cover = byRow ? 16 : 0;
        const lines = [];
        const masks = [];
        for (let a = 0; a < N; a++) {
          let pos = 0;
          for (let k = 0; k < N; k++) if (s.cand[UNITS[base + a][k]] & bit) pos |= 1 << k;
          if (POP[pos] >= 2 && POP[pos] <= size) {
            lines.push(a);
            masks.push(pos);
          }
        }
        if (lines.length < size) continue;
        const step = eachSubset(masks, size, (pick, union) => {
          const chosen = pick.map((k) => lines[k]);
          const covers = digitsOf(union);
          const elims = [];
          for (const c of covers) {
            for (let a = 0; a < N; a++) {
              const i = UNITS[cover + c][a];
              if (!chosen.includes(a) && s.cand[i] & bit) elims.push([i, d]);
            }
          }
          if (!elims.length) return null;
          const cells = [];
          const premises = [];
          for (const a of chosen) {
            for (let k = 0; k < N; k++) {
              const i = UNITS[base + a][k];
              if (s.cand[i] & bit) cells.push(i);
              else if (!s.val[i] && !(union & (1 << k))) premises.push([i, d]);
            }
          }
          const units = chosen.map((a) => base + a).concat(covers.map((c) => cover + c));
          return { tech, cells, units, digits: [d], places: [], elims, premises };
        });
        if (step) return step;
      }
    }
    return null;
  }

  function wing(s, withPivotDigit) {
    const pivotSize = withPivotDigit ? 3 : 2;
    for (let p = 0; p < CELLS; p++) {
      const pm = s.cand[p];
      if (POP[pm] !== pivotSize) continue;
      const pincers = PEERS[p].filter((i) => POP[s.cand[i]] === 2);
      for (let a = 0; a < pincers.length; a++) {
        const am = s.cand[pincers[a]];
        if (withPivotDigit ? am & ~pm : POP[am & pm] !== 1) continue;
        for (let b = a + 1; b < pincers.length; b++) {
          const bm = s.cand[pincers[b]];
          if (am === bm) continue;
          const z = am & bm;
          if (POP[z] !== 1) continue;
          if (withPivotDigit) {
            if (bm & ~pm || (am | bm) !== pm) continue;
          } else if (z & pm || POP[bm & pm] !== 1 || ((am | bm) & ~z) !== pm) continue;
          const d = lowDigit(z);
          const cells = [p, pincers[a], pincers[b]];
          const elims = [];
          for (const i of PEERS[pincers[a]]) {
            if (!(s.cand[i] & z) || cells.includes(i) || !SEES[pincers[b] * CELLS + i]) continue;
            if (withPivotDigit && !SEES[p * CELLS + i]) continue;
            elims.push([i, d]);
          }
          if (!elims.length) continue;
          const premises = [];
          for (const i of cells) for (let x = 0; x < N; x++) if (!(s.cand[i] & (1 << x))) premises.push([i, x]);
          return {
            tech: withPivotDigit ? 'xyz-wing' : 'xy-wing',
            cells,
            units: [],
            digits: digitsOf(pm | am | bm),
            places: [],
            elims,
            premises,
          };
        }
      }
    }
    return null;
  }

  /* Elimination techniques, cheapest first. */
  const ELIMINATORS = [
    [2, (s) => lockedCandidates(s, true)],
    [2, (s) => lockedCandidates(s, false)],
    [3, (s) => nakedSubset(s, 2)],
    [3, (s) => hiddenSubset(s, 2)],
    [3, (s) => nakedSubset(s, 3)],
    [3, (s) => hiddenSubset(s, 3)],
    [4, (s) => fish(s, 2)],
    [4, (s) => nakedSubset(s, 4)],
    [4, (s) => hiddenSubset(s, 4)],
    [4, (s) => fish(s, 3)],
    [5, (s) => wing(s, false)],
    [5, (s) => wing(s, true)],
    [5, (s) => fish(s, 4)],
  ];

  function findElimination(s, maxLevel) {
    for (const [level, finder] of ELIMINATORS) {
      if (level > maxLevel) break;
      const step = finder(s);
      if (step) return step;
    }
    return null;
  }
  function nextStep(s, maxLevel) {
    return findSingle(s) || findElimination(s, maxLevel || 5);
  }
  function applyStep(s, step) {
    for (const [i, d] of step.places) if (!assign(s, i, d)) return false;
    for (const [i, d] of step.elims) {
      s.cand[i] &= ~(1 << d);
      if (!s.cand[i]) return false;
    }
    return true;
  }

  /*
   * Solve using only logic up to `maxLevel`. Because every technique here only
   * removes candidates, and they are tried cheapest first, `level` is the lowest
   * level whose technique set can finish the puzzle.
   */
  function rate(values, maxLevel) {
    const max = maxLevel || 5;
    const s = stateFrom(values);
    const result = { solved: false, level: 1, counts: {}, solution: null };
    if (!s) return result;
    while (s.left) {
      if (!propagate(s)) return result;
      if (!s.left) break;
      const step = findElimination(s, max);
      if (!step) return result;
      result.counts[step.tech] = (result.counts[step.tech] || 0) + 1;
      result.level = Math.max(result.level, TECHNIQUES[step.tech].level);
      if (!applyStep(s, step)) return result;
    }
    result.solved = true;
    result.solution = s.val;
    return result;
  }

  /* ---------- hints ---------- */
  /*
   * From the player's (correct) values, find the next placement and the chain of
   * eliminations it depends on. Returns a list of steps ending in a placement, or
   * null if logic up to level 5 is stuck.
   */
  function hintChain(values) {
    const s = stateFrom(values);
    if (!s || !s.left) return null;
    const chain = [];
    for (;;) {
      const step = nextStep(s, 5);
      if (!step) return null;
      chain.push(step);
      if (step.places.length) break;
      if (!applyStep(s, step)) return null;
    }
    const last = chain[chain.length - 1];
    const needed = new Set(last.premises.map(([i, d]) => i * N + d));
    const keep = [last];
    for (let k = chain.length - 2; k >= 0; k--) {
      const step = chain[k];
      const useful = step.elims.filter(([i, d]) => needed.has(i * N + d));
      if (!useful.length) continue;
      keep.unshift(Object.assign({}, step, { useful }));
      for (const [i, d] of step.premises) needed.add(i * N + d);
    }
    return keep;
  }

  const cellName = (i) => 'R' + (ROW[i] + 1) + 'C' + (COL[i] + 1);
  const unitName = (u) => (u < 16 ? 'row ' + (u + 1) : u < 32 ? 'column ' + (u - 15) : 'box ' + (u - 31));
  const list = (items) =>
    items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  const symbols = (digits) => list(digits.map((d) => SYMBOLS[d]));

  function describe(step) {
    const cells = list(step.cells.map(cellName));
    const d = symbols(step.digits);
    const u = step.units;
    const sym = step.digits.map((x) => SYMBOLS[x]);
    const removed = step.elims.length + ' candidate' + (step.elims.length === 1 ? '' : 's');
    switch (step.tech) {
      case 'hidden-single':
        return `In ${unitName(u[0])}, ${d} has only one possible cell: ${cells}. So ${cells} must be ${d}.`;
      case 'naked-single':
        return `Every other symbol already appears in the row, column or box of ${cells} (or has been ruled out), so it can only be ${d}.`;
      case 'pointing':
      case 'claiming':
        return `In ${unitName(u[0])}, every place for ${d} also lies in ${unitName(u[1])}. One of them must be ${d}, so ${d} can be removed from the rest of ${unitName(u[1])} (${removed}).`;
      case 'naked-pair':
      case 'naked-triple':
      case 'naked-quad':
        return `In ${unitName(u[0])}, the cells ${cells} hold only ${d} between them. Those ${step.cells.length} symbols are used up there, so remove them from the other cells of ${unitName(u[0])} (${removed}).`;
      case 'hidden-pair':
      case 'hidden-triple':
      case 'hidden-quad':
        return `In ${unitName(u[0])}, the symbols ${d} can only go in ${cells}. Those cells are therefore reserved for them, so remove every other candidate from those cells (${removed}).`;
      case 'x-wing':
      case 'swordfish':
      case 'jellyfish': {
        const size = u.length / 2;
        const base = list(u.slice(0, size).map(unitName));
        const cover = list(u.slice(size).map(unitName));
        return `In ${base}, ${d} can only appear within ${cover}. These lines take up one ${d} in each of those, so ${d} can be removed from the rest of ${cover} (${removed}).`;
      }
      case 'xy-wing':
      case 'xyz-wing': {
        const [p, a, b] = step.cells;
        const z = step.elims[0][1];
        const who = step.tech === 'xyz-wing' ? 'the pivot or a pincer' : 'one of the two pincers';
        return `Pivot ${cellName(p)} with pincers ${cellName(a)} and ${cellName(b)} (symbols ${list(sym)}): whatever the pivot is, ${who} is ${SYMBOLS[z]}. So cells that see all of them cannot be ${SYMBOLS[z]} (${removed}).`;
      }
      default:
        return '';
    }
  }

  /* ---------- generator ---------- */
  const EASY_GIVENS = 142;

  /* Dig holes (180-degree symmetric) while logic up to `level` still solves it. */
  function dig(solution, level, rng, onStep) {
    const puzzle = solution.slice();
    const order = shuffle([...Array(CELLS / 2).keys()], rng);
    let givens = CELLS;
    for (let k = 0; k < order.length; k++) {
      if (level === 1 && givens <= EASY_GIVENS) break;
      const a = order[k];
      const b = CELLS - 1 - a;
      puzzle[a] = 0;
      puzzle[b] = 0;
      if (rate(puzzle, level).solved) givens -= 2;
      else {
        puzzle[a] = solution[a];
        puzzle[b] = solution[b];
      }
      if (onStep) onStep((k + 1) / order.length);
    }
    return puzzle;
  }

  /*
   * Deterministic for a given (level, number): the same pair always yields the
   * same puzzle. onProgress receives { attempt, fraction }.
   */
  function generate(level, number, onProgress, maxAttempts) {
    if (!LEVELS[level]) throw new Error('unknown level ' + level);
    const limit = maxAttempts || 2000;
    for (let attempt = 1; attempt <= limit; attempt++) {
      const rng = rngFrom('sedecim|' + level + '|' + number + '|' + attempt);
      const solution = randomSolution(rng);
      const report = onProgress ? (fraction) => onProgress({ attempt, fraction }) : null;
      const puzzle = dig(solution, level, rng, report);
      const rating = rate(puzzle, level);
      if (rating.level !== level) continue;
      const proof = solve(puzzle, { limit: 2 });
      if (proof.count !== 1 || proof.aborted) throw new Error('generator produced a non-unique puzzle');
      return {
        level,
        number,
        attempt,
        puzzle: format(puzzle),
        solution: format(solution),
        givens: puzzle.reduce((n, v) => n + (v ? 1 : 0), 0),
        counts: rating.counts,
      };
    }
    throw new Error('no puzzle of this level found');
  }

  return {
    N,
    CELLS,
    SYMBOLS,
    ROW,
    COL,
    BOX,
    UNITS,
    PEERS,
    LEVELS,
    TECHNIQUES,
    parse,
    format,
    rngFrom,
    solve,
    randomSolution,
    stateFrom,
    cloneState,
    ELIMINATORS,
    findSingle,
    nextStep,
    applyStep,
    rate,
    hintChain,
    describe,
    cellName,
    generate,
  };
}

if (typeof module !== 'undefined' && module.exports) module.exports = createEngine;
if (typeof window !== 'undefined') {
  window.createEngine = createEngine;
  window.Sedecim = createEngine();
}
