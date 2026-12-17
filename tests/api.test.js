import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../src/server.js';

let serveur, base;
before(async () => {
  serveur = createServer();
  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${serveur.address().port}`;
});
after(() => new Promise((ok) => serveur.close(ok)));

const json = async (chemin, init) => {
  const r = await fetch(base + chemin, init);
  return { statut: r.status, entetes: r.headers, corps: await r.json() };
};

test('aide et santé', async () => {
  const { statut, corps } = await json('/');
  assert.equal(statut, 200);
  assert.ok(corps.endpoints['GET /v1/lookup/{numéro}']);
  assert.equal((await json('/health')).corps.ok, true);
});

test('GET /v1/lookup : chemin et paramètre', async () => {
  const a = await json('/v1/lookup/01%2063%2000%2012%2034');
  assert.equal(a.statut, 200);
  assert.equal(a.corps.category, 'automated');
  assert.equal(a.entetes.get('access-control-allow-origin'), '*');
  assert.equal(a.entetes.get('cache-control'), 'no-store');
  const b = await json('/v1/lookup?number=%2B33612345678');
  assert.equal(b.corps.number, '0612345678');
  assert.ok(b.corps.block, 'avec le bloc attribué');
  assert.equal((await json('/v1/lookup')).statut, 400);
});

test('POST /v1/lookup : un numéro ou un lot', async () => {
  const post = (corps) => json('/v1/lookup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corps });
  assert.equal((await post('{"number":"3179"}')).corps.category, 'line-service');
  const lot = await post(JSON.stringify({ numbers: ['0163001234', '3179', 'abc'] }));
  assert.deepEqual(lot.corps.results.map((r) => r.category ?? r.status), ['automated', 'line-service', 'invalid']);
  assert.equal((await post('{x')).statut, 400);
  assert.equal((await post('{}')).statut, 400);
  assert.equal((await post(JSON.stringify({ numbers: Array(1001).fill('0') }))).statut, 413);
  assert.equal((await post('"' + 'a'.repeat(200 * 1024) + '"')).statut, 413);
});

test('GET /v1/filters', async () => {
  const r = await fetch(`${base}/v1/filters/wildcard?territories=M`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /^text\/plain/);
  assert.equal((await r.text()).trim().split('\n')[0], '0162*');
  assert.ok(Array.isArray((await json('/v1/filters/json')).corps));
  assert.equal((await json('/v1/filters/nope')).statut, 404);
});

test('erreurs', async () => {
  assert.equal((await json('/v1/rien')).statut, 404);
  assert.equal((await fetch(`${base}/v1/lookup/1`, { method: 'DELETE' })).status, 405);
  assert.equal((await fetch(`${base}/v1/lookup`, { method: 'OPTIONS' })).status, 204);
});
