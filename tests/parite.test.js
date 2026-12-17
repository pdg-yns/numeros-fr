// JavaScript et Python doivent donner exactement les mêmes réponses, sur des milliers de numéros.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lookup, filters, FILTER_FORMATS } from '../src/operators.js';
import PLAN from '../src/data/plan.js';

const RACINE = fileURLToPath(new URL('..', import.meta.url));

function entrees() {
  const out = new Set(['', ' ', '+', '+3', '+33', '0', '00', '0033', '+33 (0)6 12 34 56 78', 'abc', '06-12-34', '+1 202 555 0100', '+508 41 23 45']);
  for (const [p] of PLAN.rules) {
    out.add(p);
    out.add(p.padEnd(10, '7'));
    out.add(p.padEnd(13, '1'));
    out.add(p.padEnd(14, '2'));
    out.add('+33' + p.slice(1).padEnd(9, '3'));
  }
  for (let z = 1; z <= 9; z++) for (let a = 0; a <= 9; a++) for (const s of ['00000000', '12345678', '98765432']) out.add(`0${z}${a}${s}`);
  for (let n = 10; n < 4000; n += 7) out.add(String(n));
  for (const n of ['112', '15', '17', '18', '114', '115', '116000', '116111', '118218', '118712', '3179', '33700', '3900', '1013']) out.add(n);
  return [...out];
}

test('JavaScript et Python donnent les mêmes résultats', (t) => {
  const liste = entrees();
  const code = `import json,sys; sys.path.insert(0, 'python'); from numeros_fr import lookup, filters, FILTER_FORMATS
e = json.load(sys.stdin)
print(json.dumps({"lookup": [lookup(x) for x in e], "filters": {f: filters(f) for f in FILTER_FORMATS}}, ensure_ascii=False))`;
  let res = null;
  for (const py of ['python3', 'python']) {
    res = spawnSync(py, ['-c', code], { cwd: RACINE, input: JSON.stringify(liste), encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    if (!res.error && res.status === 0) break;
  }
  if (res.error || res.status !== 0) {
    if (process.env.CI) assert.fail(`Python indisponible : ${res.error?.message ?? res.stderr}`);
    t.skip('Python indisponible');
    return;
  }
  const py = JSON.parse(res.stdout);
  liste.forEach((x, i) => assert.deepEqual(py.lookup[i], JSON.parse(JSON.stringify(lookup(x))), `entrée ${JSON.stringify(x)}`));
  for (const f of FILTER_FORMATS) assert.equal(py.filters[f], filters(f), `filtre ${f}`);
  assert.ok(liste.length > 1000);
});
