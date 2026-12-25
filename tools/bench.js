/* Time puzzle generation per level: bun tools/bench.js [count] */
const E = require('../js/engine.js')();

const count = Number(process.argv[2] || 50);
console.log(`${count} puzzles per level, times in ms\n`);
console.log('level    median    p95    max   attempts(max)  givens');
for (let level = 1; level <= 5; level++) {
  const times = [];
  const givens = [];
  let attempts = 0;
  for (let n = 1; n <= count; n++) {
    const t = performance.now();
    const p = E.generate(level, n);
    times.push(performance.now() - t);
    givens.push(p.givens);
    attempts = Math.max(attempts, p.attempt);
  }
  times.sort((a, b) => a - b);
  const at = (q) => Math.round(times[Math.min(count - 1, Math.floor(q * count))]);
  console.log(
    E.LEVELS[level].name.padEnd(7),
    String(at(0.5)).padStart(7),
    String(at(0.95)).padStart(6),
    String(at(1)).padStart(6),
    String(attempts).padStart(10),
    `      ${Math.min(...givens)}-${Math.max(...givens)}`,
  );
}
