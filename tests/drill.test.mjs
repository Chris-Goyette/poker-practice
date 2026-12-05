// Run from the project folder:   node --test
// Uses only Node's built-in test runner; nothing to install.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { GEN } from '../docs/js/generators.js';
import { breakdown, toStacks, chipTotal, MAX_STACK } from '../docs/js/chips.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = join(ROOT, 'docs');
const RUNS = 3000;
const POSITIONS = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];

/** What the drawn chips add up to, exactly as table.js would draw them. */
const drawn = amount => chipTotal(toStacks(breakdown(amount)));

test('breakdown: chips always add up to the amount, stacks never over 20', () => {
  for (let a = 1; a <= 2000; a++){
    const stacks = toStacks(breakdown(a));
    assert.equal(chipTotal(stacks), a, `amount ${a}`);
    for (const s of stacks) assert.ok(s.n >= 1 && s.n <= MAX_STACK, `amount ${a}: stack of ${s.n}`);
  }
});

test('every generator gives a whole, positive answer with steps and a tip', () => {
  for (const [kind, gen] of Object.entries(GEN)){
    for (let i = 0; i < RUNS; i++){
      const q = gen();
      assert.equal(q.kind, kind);
      assert.ok(Number.isInteger(q.answer) && q.answer > 0, `${kind}: answer ${q.answer}`);
      assert.ok(q.answer < 100000, `${kind}: answer ${q.answer} would not fit the 5-digit keypad`);
      assert.ok(q.steps.length && q.tip && q.q);
      for (const l of q.lines) assert.ok(typeof l.t === 'string' && typeof l.ta === 'string');
    }
  }
});

test('Pot: the chips on the table add up to the answer', () => {
  for (let i = 0; i < RUNS; i++){
    const q = GEN.pot();
    const t = q.table;
    const total = Object.values(t.bets).reduce((a, b) => a + drawn(b), 0) + (t.pot ? drawn(t.pot) : 0);
    assert.equal(total, q.answer, JSON.stringify(t));
  }
});

test('Pot: text without amounts never gives a dollar figure away (stakes line aside)', () => {
  for (let i = 0; i < RUNS; i++){
    const q = GEN.pot();
    for (const l of q.lines.slice(1)) assert.ok(!/\$/.test(l.t), l.t);
  }
});

test('Call: villain chips minus your chips is the answer', () => {
  for (let i = 0; i < RUNS; i++){
    const q = GEN.call();
    const t = q.table;
    assert.ok(t.hero && t.villain && t.hero !== t.villain);
    assert.equal(drawn(t.bets[t.villain]) - drawn(t.bets[t.hero]), q.answer, JSON.stringify(t));
    assert.equal(t.bottom, t.hero, 'you are always drawn at the bottom');
    for (const l of q.lines) if (l.s || /You/.test(l.t)) assert.ok(!/\$\d+ (posted|on)|to \$/.test(l.t), l.t);
  }
});

test('table scenes only use real 6-max seats, and folded players are not in the action', () => {
  for (let i = 0; i < RUNS; i++){
    for (const q of [GEN.pot(), GEN.call()]){
      const t = q.table;
      assert.ok(POSITIONS.includes(t.bottom));
      for (const p of [...Object.keys(t.bets), ...t.folded]) assert.ok(POSITIONS.includes(p), p);
      assert.ok(!t.folded.includes(t.hero));
      assert.ok(!t.folded.includes(t.villain));
    }
  }
});

/* ---------- Offline (service worker) checks ---------- */

const sw = readFileSync(join(DOCS, 'sw.js'), 'utf8');
const app = readFileSync(join(DOCS, 'js', 'app.js'), 'utf8');

test('sw.js and app.js carry the same VERSION', () => {
  const v1 = sw.match(/const VERSION = '([^']+)'/)[1];
  const v2 = app.match(/export const VERSION = '([^']+)'/)[1];
  assert.equal(v1, v2, 'bump VERSION in both docs/sw.js and docs/js/app.js');
});

test('every app file is in the service worker list, and every listed file exists', () => {
  const listed = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  const walk = dir => readdirSync(dir).flatMap(n => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [relative(DOCS, p).replaceAll('\\', '/')];
  });
  // License text and the worker itself don't need saving for offline use.
  const files = walk(DOCS).filter(f => f !== 'sw.js' && !f.endsWith('.txt'));
  for (const f of files) assert.ok(listed.includes(f), `${f} is missing from FILES in sw.js`);
  for (const f of listed) if (f !== './') assert.ok(files.includes(f), `${f} is listed in sw.js but does not exist`);
});

/* ---------- Table layout ---------- */

import { layoutTable, overlaps, CHIP_SIZES } from '../docs/js/table.js';
import { TABLE_STACK } from '../docs/js/chips.js';

test('table: no pile touches another pile, a seat, the dealer button or the edge', () => {
  let small = 0, tables = 0;
  for (let i = 0; i < RUNS; i++){
    for (const q of [GEN.pot(), GEN.call()]){
      for (const amt of [false, true]){
        const L = layoutTable(q.table, amt);
        tables++;
        if (L.r < CHIP_SIZES[0]) small++;
        assert.deepEqual(overlaps(L), [], JSON.stringify(q.table));
      }
    }
  }
  // Crowded tables may use smaller chips, but it should stay rare.
  assert.ok(small / tables < 0.05, `${small} of ${tables} tables needed smaller chips`);
});

test('table: stacks are cut in 5s and still add up', () => {
  for (let a = 1; a <= 600; a++){
    const stacks = toStacks(breakdown(a), TABLE_STACK);
    assert.equal(chipTotal(stacks), a);
    for (const s of stacks) assert.ok(s.n <= TABLE_STACK);
  }
});
