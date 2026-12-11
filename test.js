// Self-check for the pure helpers: node test.js
const assert = require('assert');
const U = require('./js/util.js');

// Wheel: pointer at top (-PI/2), unrotated 4-slice wheel -> slice 3 spans [3PI/2, 2PI) which contains -PI/2.
assert.strictEqual(U.segmentAt(0, 4, -Math.PI / 2), 3);
assert.strictEqual(U.segmentAt(Math.PI / 2 + 0.01, 4, -Math.PI / 2), 1);
for (let k = 0; k < 1000; k++) { const s = U.segmentAt(Math.random() * 100 - 50, 7, -Math.PI / 2); assert(s >= 0 && s < 7); }

// Maze: every cell reachable from the start through open walls.
for (let k = 0; k < 50; k++) {
  const N = 11, open = U.maze(N, N), seen = new Set([0]), q = [0];
  const D = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]];
  while (q.length) { const c = q.pop(); for (const [dx, dy, b] of D) if (open[c] & b) { const n = c + dy * N + dx; if (!seen.has(n)) { seen.add(n); q.push(n); } } }
  assert.strictEqual(seen.size, N * N);
}

// Slide puzzle: scrambled, and solvable (3x3: even inversion count).
for (let k = 0; k < 200; k++) {
  const t = U.slideScramble(3, 160);
  assert(!U.isSolved(t));
  const v = t.filter(Boolean); let inv = 0;
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (v[i] > v[j]) inv++;
  assert.strictEqual(inv % 2, 0);
}
assert(U.isSolved([1, 2, 3, 4, 5, 6, 7, 8, 0]));

// Riddle answers.
assert(U.answerMatches("It's a towel!", ['towel']));
assert(U.answerMatches('Footsteps', ['footsteps', 'steps']));
assert(U.answerMatches('the letter M', ['m']));
assert(U.answerMatches('all of them', ['all']));
assert(U.answerMatches('a candles', ['candle']));
assert(!U.answerMatches('', ['towel']));
assert(!U.answerMatches('blanket', ['towel']));
// Mask lookup: MSB-first hex rows.
const m = { w: 8, h: 2, rows: ['80', '01'] };
assert(U.maskHit(m, 0.01, 0.1)); assert(!U.maskHit(m, 0.2, 0.1)); assert(U.maskHit(m, 0.99, 0.9)); assert(!U.maskHit(m, 1.2, 0.5));
// The real girl mask: solid in the middle of her body, empty in the corners.
const fs = require('fs'); eval(fs.readFileSync('./js/girl-mask.js', 'utf8').replace('const GIRL_MASK', 'global.GIRL_MASK'));
assert(U.maskHit(GIRL_MASK, 0.5, 0.55)); assert(!U.maskHit(GIRL_MASK, 0.02, 0.98));

// List text: one per line, repeats kept.
assert.deepStrictEqual(U.lines('Safe\n\n  Safe \nError Tracker\n'), ['Safe', 'Safe', 'Error Tracker']);
// Word scramble: same letters, never the original word.
for (let k = 0; k < 500; k++) { const w = 'CARNIVAL', s = U.scrambleWord(w); assert.notStrictEqual(s, w); assert.strictEqual([...s].sort().join(''), [...w].sort().join('')); }
// Gender guess: known names, endings, overrides, and unsure.
const G = n => U.guessGender(n).g;
assert.strictEqual(G('Ana'), 'f'); assert.strictEqual(G('Ben'), 'm'); assert.strictEqual(G('Luca'), 'f'); // ending rule
assert.strictEqual(G('Rodrigo'), 'm'); assert.strictEqual(G('Charlotte'), 'f'); assert.strictEqual(G('Kristine'), 'f'); assert.strictEqual(G('Xyz'), '');
assert.strictEqual(G('Sam'), 'm'); assert.deepStrictEqual(U.guessGender('Sam (girl)'), { name: 'Sam', g: 'f' });
assert.deepStrictEqual(U.guessGender('Kai (boy)'), { name: 'Kai', g: 'm' }); assert.strictEqual(G('Error Tracker'), '');
// Groups: everyone placed once, sizes differ by at most one.
{ // best of 5 stops at 3, picks the winning side's most-hit outcome
  const t = U.bestOf5(['Safe', 'Lucky']);
  assert.strictEqual(t.add('Error'), false); t.add('Safe'); t.add('Error'); t.add('Safe');
  assert.strictEqual(t.add('Bug'), true);
  assert.deepStrictEqual(t.result(), { name: 'Error', safe: false, won: 3, of: 5 });
  const u = U.bestOf5(['Safe']); u.add('Safe'); u.add('Safe'); assert.strictEqual(u.add('Safe'), true);
  assert.strictEqual(u.result().safe, true);
  const v = U.bestOf5(['Safe']); v.add('Safe'); v.add('Error'); // ran out of targets at 1-1: latest hit decides
  assert.strictEqual(v.result().name, 'Error');
}
const gr = U.makeGroups(['a', 'b', 'c', 'd', 'e', 'f', 'g'], 3), sizes = gr.map(g => g.length);
assert.deepStrictEqual(gr.flat().sort(), ['a', 'b', 'c', 'd', 'e', 'f', 'g']); assert(Math.max(...sizes) - Math.min(...sizes) <= 1);
console.log('all checks passed');
