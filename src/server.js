// API HTTP de numeros-fr, sans dépendance (module node:http).
// Lancer : npx github:pdg-yns/numeros-fr serve   (ou docker, voir le README)
// Vie privée : aucun numéro n'est écrit dans un journal, ni gardé en mémoire après la réponse.
import { createServer as httpServer } from 'node:http';
import { lookup, filters, FILTER_FORMATS, meta, categories, territories } from './operators.js';

const VERSION = '1.1.0';
const MAX_CORPS = 100 * 1024; // 100 Ko
const MAX_LOT = 1000;
const TYPES = { json: 'application/json; charset=utf-8', csv: 'text/csv; charset=utf-8' };

function repondre(res, statut, corps, { type = TYPES.json, cache = 'no-store' } = {}) {
  const texte = type === TYPES.json ? JSON.stringify(corps) : corps;
  res.writeHead(statut, {
    'Content-Type': type,
    'Content-Length': Buffer.byteLength(texte),
    'Cache-Control': cache,
    'Access-Control-Allow-Origin': '*',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  res.end(res.req.method === 'HEAD' ? undefined : texte);
}
const erreur = (res, statut, message) => repondre(res, statut, { error: message });

function lireCorps(req) {
  return new Promise((ok, ko) => {
    let taille = 0;
    const morceaux = [];
    req.on('data', (m) => {
      taille += m.length;
      // Trop gros : on cesse de garder les octets (le reste est lu et jeté, dans la limite de requestTimeout).
      if (taille > MAX_CORPS) { req.removeAllListeners('data'); req.resume(); ko(Object.assign(new Error('Corps trop gros (100 Ko au plus).'), { statut: 413 })); return; }
      morceaux.push(m);
    });
    req.on('end', () => ok(Buffer.concat(morceaux).toString('utf8')));
    req.on('error', ko);
  });
}

const AIDE = () => ({
  name: 'numeros-fr',
  version: VERSION,
  description: 'Comprendre un numéro de téléphone français d’après le plan de numérotation de l’Arcep.',
  dataDate: meta.dataDate,
  endpoints: {
    'GET /v1/lookup/{numéro}': 'analyse un numéro (exemple : /v1/lookup/0163001234)',
    'POST /v1/lookup': 'corps JSON { "number": "…" } ou { "numbers": ["…", …] } (1000 au plus)',
    'GET /v1/filters/{format}': `tranches d’appels automatisés ; formats : ${FILTER_FORMATS.join(', ')} ; option ?territories=M`,
    'GET /v1/meta': 'sources et date des données',
    'GET /v1/categories': 'catégories du plan',
  },
  privacy: 'Aucun numéro n’est enregistré.',
  source: 'https://github.com/pdg-yns/numeros-fr',
});

async function traiter(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const chemin = url.pathname.replace(/\/+$/, '') || '/';
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    });
    return res.end();
  }
  const lecture = req.method === 'GET' || req.method === 'HEAD';

  if (chemin === '/' && lecture) return repondre(res, 200, AIDE(), { cache: 'public, max-age=3600' });
  if (chemin === '/health' && lecture) return repondre(res, 200, { ok: true, dataDate: meta.dataDate });
  if (chemin === '/v1/meta' && lecture) return repondre(res, 200, meta, { cache: 'public, max-age=3600' });
  if (chemin === '/v1/categories' && lecture) return repondre(res, 200, { categories, territories }, { cache: 'public, max-age=3600' });

  const f = /^\/v1\/filters\/([a-z0-9]+)$/.exec(chemin);
  if (f && lecture) {
    if (!FILTER_FORMATS.includes(f[1])) return erreur(res, 404, `Format inconnu. Formats : ${FILTER_FORMATS.join(', ')}.`);
    const t = url.searchParams.get('territories');
    const texte = filters(f[1], t ? { territories: t.split(',').map((x) => x.trim().toUpperCase()) } : {});
    const type = f[1] === 'json' ? TYPES.json : TYPES[f[1]] ?? 'text/plain; charset=utf-8';
    return repondre(res, 200, f[1] === 'json' ? JSON.parse(texte) : texte + '\n', { type, cache: 'public, max-age=3600' });
  }

  const l = /^\/v1\/lookup(?:\/(.*))?$/.exec(chemin);
  if (l && lecture) {
    let numero;
    try { numero = l[1] !== undefined ? decodeURIComponent(l[1]) : url.searchParams.get('number'); } catch { return erreur(res, 400, 'Numéro mal encodé dans l’adresse.'); }
    if (!numero) return erreur(res, 400, 'Donnez un numéro : /v1/lookup/0163001234');
    return repondre(res, 200, lookup(numero));
  }
  if (chemin === '/v1/lookup' && req.method === 'POST') {
    let corps;
    try {
      corps = JSON.parse(await lireCorps(req));
    } catch (e) {
      return erreur(res, e.statut ?? 400, e.statut ? e.message : 'Corps JSON illisible.');
    }
    if (Array.isArray(corps?.numbers)) {
      if (corps.numbers.length > MAX_LOT) return erreur(res, 413, `${MAX_LOT} numéros au plus par requête.`);
      return repondre(res, 200, { results: corps.numbers.map((n) => lookup(String(n ?? ''))) });
    }
    if (corps?.number === undefined) return erreur(res, 400, 'Corps attendu : { "number": "…" } ou { "numbers": ["…"] }.');
    return repondre(res, 200, lookup(String(corps.number)));
  }

  if (['/', '/health', '/v1/meta', '/v1/categories', '/v1/lookup'].includes(chemin) || f || l) return erreur(res, 405, 'Méthode non prise en charge.');
  return erreur(res, 404, 'Adresse inconnue. La liste des adresses est sur /.');
}

/** Crée le serveur HTTP (sans le démarrer). */
export function createServer() {
  const serveur = httpServer((req, res) => {
    traiter(req, res).catch(() => { if (!res.headersSent) erreur(res, 500, 'Erreur interne.'); else res.destroy(); });
  });
  serveur.headersTimeout = 10_000;
  serveur.requestTimeout = 15_000;
  serveur.keepAliveTimeout = 5_000;
  return serveur;
}

/** Démarre l'API. Par défaut sur 127.0.0.1:8080 (seulement cette machine) ; host '0.0.0.0' pour l'ouvrir au réseau. */
export function serve({ port = Number(process.env.PORT) || 8080, host = process.env.HOST || '127.0.0.1' } = {}) {
  const serveur = createServer();
  return new Promise((ok, ko) => {
    serveur.once('error', ko);
    serveur.listen(port, host, () => ok(serveur));
  });
}
