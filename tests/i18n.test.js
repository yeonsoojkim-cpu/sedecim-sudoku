const { test, expect } = require('bun:test');
const fs = require('fs');
const path = require('path');
const I = require('../js/i18n.js');
const E = require('../js/engine.js')();

test('both languages have the same keys and placeholders', () => {
  expect(Object.keys(I.TEXT.ko).sort()).toEqual(Object.keys(I.TEXT.en).sort());
  const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const key in I.TEXT.en) expect(key + holes(I.TEXT.ko[key])).toBe(key + holes(I.TEXT.en[key]));
});

test('every key the page asks for exists', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const keys = [...read('index.html').matchAll(/data-i18n(?:-\w+)?="(\w+)"/g), ...read('js/ui.js').matchAll(/\bt\('(\w+)'/g)];
  expect(keys.length).toBeGreaterThan(50);
  for (const [, key] of keys) expect(I.TEXT.en[key]).toBeDefined();
  // keys chosen by a condition, as in t(done ? 'a' : 'b')
  for (const [, call] of read('js/ui.js').matchAll(/\bt\(([^()]*(?:\([^()]*\))?[^()]*\?[^()]*)\)/g)) {
    for (const [, key] of call.matchAll(/[?:] '(\w+)'/g)) expect([key, typeof I.TEXT.en[key]]).toEqual([key, 'string']);
  }
});

test('levels, techniques and hint sentences are all in Korean', () => {
  expect(Object.keys(I.TECHNIQUES_KO).sort()).toEqual(Object.keys(E.TECHNIQUES).sort());
  for (const level of E.LEVELS.slice(1)) expect(I.LEVELS_KO[level.key]).toBeDefined();
  const seen = new Set();
  for (let level = 1; level <= 5; level++) {
    for (let number = 1; number <= 3; number++) {
      const s = E.stateFrom(E.parse(E.generate(level, number).puzzle));
      for (let step; s.left && (step = E.nextStep(s, 5)); E.applyStep(s, step)) {
        const text = I.describeKo(E, step);
        expect(text).toMatch(/[가-힣]/);
        expect(text).not.toMatch(/undefined|NaN/);
        seen.add(step.tech);
      }
    }
  }
  expect(seen.size).toBeGreaterThan(8);
});
