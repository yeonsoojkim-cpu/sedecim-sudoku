const E = require('../js/engine.js')();

/* A fixed solved grid (cyclic pattern), independent of the generator. */
const PATTERN = Array.from({ length: 256 }, (_, i) => {
  const r = i >> 4;
  const c = i & 15;
  return ((4 * (r % 4) + Math.floor(r / 4) + c) % 16) + 1;
});

function isValidSolution(values) {
  return E.UNITS.every((unit) => new Set(unit.map((i) => values[i])).size === 16 && unit.every((i) => values[i] >= 1 && values[i] <= 16));
}

module.exports = { E, PATTERN, isValidSolution };
