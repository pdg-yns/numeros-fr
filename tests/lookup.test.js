import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as core from '../src/index.js';
import * as full from '../src/operators.js';

const CASES = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));

// Compare seulement les champs attendus ; « territory » s'écrit avec son code.
function check(r, expect, input) {
  for (const [k, v] of Object.entries(expect)) {
    const got = k === 'territory' ? (r.territory?.code ?? null) : r[k];
    assert.deepEqual(got, v, `${JSON.stringify(input)} → ${k}`);
  }
}

test('cas de référence (numeros-fr/operators)', () => {
  for (const { input, expect } of CASES) check(full.lookup(input), expect, input);
});

test('le module léger donne le même résultat, sans les blocs', () => {
  for (const { input } of CASES) {
    const a = core.lookup(input);
    const b = full.lookup(input);
    assert.equal(a.category, b.category, input);
    assert.equal(a.automated, b.automated, input);
    assert.ok(!('block' in a), 'pas de bloc dans le module léger');
  }
});

test('raccourcis', () => {
  assert.equal(core.isAutomated('+33 1 63 00 12 34'), true);
  assert.equal(core.isAutomated('07 56 33 12 34'), false);
  assert.equal(core.format('0756331234'), '07 56 33 12 34');
  assert.equal(core.toE164('07 56 33 12 34'), '+33756331234');
  assert.equal(core.toE164('07 56'), null);
});

test('blocs attribués', () => {
  const r = full.lookup('06 12 34 56 78');
  assert.ok(r.block, 'un bloc en 0612 existe');
  assert.match(r.block.prefix, /^0612/);
  assert.match(r.block.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(r.block.operator.code);
  assert.equal(full.lookup('abc').block, null);
  assert.ok(full.operators.length > 100);
});

test('filtres', () => {
  const metro = core.filters('list', { territories: ['M'] }).split('\n');
  assert.deepEqual(metro, ['0162', '0163', '0270', '0271', '0377', '0378', '0424', '0425', '0568', '0569', '0948', '0949']);
  const re = new RegExp(core.filters('regex'));
  for (const n of ['0163001234', '+33163001234', '0033948221234', '0947512345', '+590947512345']) assert.ok(re.test(n), n);
  for (const n of ['0612345678', '016300123', '+33612345678', '01630012345']) assert.ok(!re.test(n), n);
  // Chaque tranche des filtres est bien reconnue comme automatisée par lookup().
  for (const p of core.automatedPrefixes()) assert.ok(core.isAutomated(p.prefix.padEnd(10, '0')), p.prefix);
  assert.match(core.filters('asterisk'), /^_0162XXXXXX$/m);
  assert.equal(JSON.parse(core.filters('json')).length, core.automatedPrefixes().length);
  assert.throws(() => core.filters('nope'));
});

test('métadonnées', () => {
  assert.match(core.meta.dataDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(core.meta.sources.length >= 2);
});
