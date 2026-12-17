// numeros-fr : comprendre un numéro de téléphone français d'après le plan de numérotation de l'Arcep.
// Sans dépendance, sans réseau : tout est calculé ici, le numéro ne quitte jamais l'appareil.
// Ce module ne charge que les règles du plan (≈ 10 Ko compressés en tout). Pour savoir à quel opérateur un bloc
// a été attribué, importer « numeros-fr/operators » (même API, avec les blocs de l'Arcep).
import PLAN from './data/plan.js';
import META from './data/meta.js';

/** Sources, date des fichiers de l'Arcep et comptes. */
export const meta = META;
/** Catégories du plan : libellé, groupe, prix, paragraphe du plan… */
export const categories = PLAN.categories;
/** Territoires : code court → nom. */
export const territories = PLAN.territories;

const RULES = new Map(PLAN.rules.map(([p, c, t]) => [p, { category: c, territory: t ?? null }]));
const EXTENDED = new Set(['mobile-m2m', 'fixed-m2m']);
// Catégories qui ne désignent pas un numéro d'abonné joignable.
const NOT_A_NUMBER = new Set(['technical', 'fiction', 'reserved', 'unassigned', 'emergency-reserved', 'carrier-prefix', 'short-unknown']);
const DOM_CODES = ['590', '594', '596', '262'];
const KNOWN_CODES = ['33', '508', ...DOM_CODES];

/* ---------- Lecture de la saisie ---------- */

// Ramène une saisie (« 01 62 12 34 56 », « +33 1 62… », « 0033… », « (0)1… ») à des chiffres au format national.
function read(input) {
  let s = String(input ?? '').normalize('NFKC').trim();
  if (!s) return { state: 'empty', message: 'Aucun numéro.' };
  s = s.replace(/[\s.\-/  ]/g, '').replace(/^(\+|00)33\(0\)/, '$133').replace(/[()]/g, '');
  if (/[^\d+]/.test(s) || s.lastIndexOf('+') > 0) {
    return { state: 'invalid', message: 'Seuls les chiffres sont acceptés, avec le + du début, des espaces, des points, des tirets ou des parenthèses.' };
  }
  let note = null;
  if (s.startsWith('00')) s = '+' + s.slice(2);
  if (s.startsWith('+')) {
    const r = s.slice(1);
    if (r.length < 3 && KNOWN_CODES.some((c) => c.startsWith(r) && c !== r)) {
      return { state: 'incomplete', message: 'Indicatif incomplet : +33, puis le numéro sans son 0.' };
    }
    if (r.startsWith('33')) {
      const rest = r.slice(2);
      if (!rest) return { state: 'incomplete', message: 'Il manque le numéro après +33.' };
      s = rest.startsWith('0') ? rest : '0' + rest;
      note = 'Lu comme un numéro français : +33 remplace le 0.';
    } else if (DOM_CODES.includes(r.slice(0, 3))) {
      const rest = r.slice(3);
      if (!rest) return { state: 'incomplete', message: 'Il manque le numéro après l’indicatif.' };
      s = '0' + rest;
      note = `Indicatif +${r.slice(0, 3)} (outre-mer) : lu au format national.`;
    } else if (r.startsWith('508')) {
      return { state: 'foreign', message: 'Saint-Pierre-et-Miquelon : donnez le numéro au format national, à 10 chiffres commençant par 0.' };
    } else {
      return { state: 'foreign', message: 'Indicatif étranger : seul le plan de numérotation français est couvert.' };
    }
  } else if (/^33\d{9}$/.test(s)) {
    s = '0' + s.slice(2);
    note = 'Onze chiffres commençant par 33 : lu comme +33.';
  }
  return { state: 'ok', digits: s, note };
}

/* ---------- Règles ---------- */

function ruleFor(n) {
  for (let l = Math.min(n.length, 6); l >= 2; l--) {
    const r = RULES.get(n.slice(0, l));
    if (r) return { ...r, prefix: n.slice(0, l) };
  }
  return null;
}
// Catégories encore possibles pour un début de numéro (« 08 » peut être gratuit, surtaxé…).
function possibleAfter(n, current) {
  const set = new Set();
  for (const [p, { category }] of RULES) if (p.length > n.length && p.startsWith(n) && category !== current) set.add(category);
  return [...set].sort();
}

/** « 0162123456 » → « 01 62 12 34 56 » ; numéros courts de 6 chiffres : « 118 218 ». */
function group(n) {
  if (n[0] !== '0') return n.length === 6 ? `${n.slice(0, 3)} ${n.slice(3)}` : n;
  return n.match(/.{1,2}/g).join(' ');
}

function base(input) {
  return {
    input: String(input ?? ''), valid: false, status: null, message: null, note: null,
    number: null, e164: null, formatted: null, kind: null, expectedLength: null,
    category: null, group: null, label: null, detail: null, automated: false,
    territory: null, zone: null, price: null, display: null, section: null, text: null, service: null,
    possible: [],
  };
}

function describe(r, category) {
  const c = PLAN.categories[category];
  if (!c) return;
  Object.assign(r, {
    category, group: c.group, label: c.label, detail: c.detail, price: c.price,
    display: c.display, section: c.section, text: c.text, automated: category === 'automated',
  });
}

function analyseLong(r, n) {
  const rule = ruleFor(n);
  const category = rule ? rule.category : 'unassigned';
  const territory = rule?.territory ?? (n.startsWith('08') ? 'N' : 'M');
  const expected = EXTENDED.has(category) ? (territory === 'M' ? 14 : 13) : 10;
  r.kind = 'long';
  r.status = n.length < expected ? 'incomplete' : n.length > expected ? 'too-long' : 'complete';
  r.expectedLength = expected;
  r.possible = n.length < 6 ? possibleAfter(n, category) : [];
  // Début de numéro encore indécis (« 08 », « 070 »…) : pas de catégorie tant que les chiffres suivants manquent.
  if (category === 'unassigned' && r.possible.length && r.status === 'incomplete') return r;
  describe(r, category);
  if (!NOT_A_NUMBER.has(category)) r.territory = { code: territory, name: PLAN.territories[territory] ?? territory };
  const z = Number(n[1]);
  if (territory === 'M' && category === 'fixed' && z >= 1 && z <= 5) r.zone = PLAN.zones[z];
  const cc = PLAN.callingCodes[territory];
  if (r.status === 'complete' && cc && !NOT_A_NUMBER.has(category)) r.e164 = `+${cc}${n.slice(1)}`;
  if (r.status === 'too-long') r.message = `Trop long : ${n.length} chiffres au lieu de ${expected}.`;
  return r;
}

function analyseShort(r, n) {
  const S = PLAN.short;
  const v = Number(n);
  let category = null;
  if (S.emergency.includes(n)) category = 'emergency';
  else if (S.known[n]) category = S.known[n];
  else if (n in S.lineServices) category = 'line-service';
  else for (const [from, to, len, cat] of S.ranges) if (n.length === len && v >= from && v <= to) { category = cat; break; }
  // Numéros courts plus longs qui commencent par ces chiffres.
  const more = new Set();
  for (const u of [...S.emergency, ...Object.keys(S.known), ...Object.keys(S.lineServices)]) {
    if (u.length > n.length && u.startsWith(n)) more.add(S.emergency.includes(u) ? 'emergency' : S.known[u] ?? 'line-service');
  }
  for (const [from, to, len, cat] of S.ranges) {
    if (len <= n.length) continue;
    const lo = v * 10 ** (len - n.length), hi = (v + 1) * 10 ** (len - n.length) - 1;
    if (lo <= to && hi >= from) more.add(cat);
  }
  r.kind = 'short';
  r.possible = [...more].sort();
  if (category) {
    r.status = 'complete';
    describe(r, category);
    if (category === 'line-service') r.service = S.lineServices[n];
    r.territory = { code: 'N', name: PLAN.territories.N };
  } else if (r.possible.length) {
    r.status = 'incomplete';
  } else {
    r.status = 'invalid';
    describe(r, 'short-unknown');
    r.message = 'Le plan de numérotation de l’Arcep ne prévoit pas ce numéro court.';
  }
  return r;
}

/**
 * Analyse un numéro français.
 * @param {string} input « 01 62 12 34 56 », « +33162123456 », « 3179 »…
 * @returns {object} voir le README (valid, status, category, label, automated, territory, e164…)
 */
export function lookup(input) {
  const r = base(input);
  const s = read(input);
  r.note = s.note ?? null;
  if (s.state !== 'ok') { r.status = s.state; r.message = s.message; return r; }
  const n = s.digits;
  r.number = n;
  r.formatted = group(n);
  if (n[0] === '0') analyseLong(r, n); else analyseShort(r, n);
  r.valid = r.status === 'complete' && !NOT_A_NUMBER.has(r.category);
  return r;
}

/** Vrai si le numéro est dans une tranche réservée aux appels et messages automatisés (plan, § 2.3.7). */
export function isAutomated(input) {
  return lookup(input).automated;
}

/** Numéro au format national groupé (« 01 62 12 34 56 »), ou null s'il est illisible. */
export function format(input) {
  return lookup(input).formatted;
}

/** Numéro au format international E.164 (« +33162123456 »), ou null s'il est incomplet ou hors du plan. */
export function toE164(input) {
  return lookup(input).e164;
}

/* ---------- Filtres anti-démarchage ---------- */

/** Formats acceptés par filters(). */
export const FILTER_FORMATS = ['list', 'e164', 'wildcard', 'regex', 'asterisk', 'csv', 'json'];

/**
 * Tranches réservées aux appels automatisés.
 * @param {{territories?: string[]}} [options] par exemple { territories: ['M'] } pour la métropole seule
 */
export function automatedPrefixes({ territories: only } = {}) {
  return PLAN.rules
    .filter(([, c, t]) => c === 'automated' && (!only || only.includes(t)))
    .map(([prefix, , t]) => ({ prefix, e164: `+${PLAN.callingCodes[t]}${prefix.slice(1)}`, territory: t, territoryName: PLAN.territories[t] }))
    .sort((a, b) => (a.territory === 'M' ? -1 : 0) - (b.territory === 'M' ? -1 : 0) || a.territory.localeCompare(b.territory) || a.prefix.localeCompare(b.prefix));
}

/**
 * Liste prête à coller pour bloquer ou repérer les tranches d'appels automatisés.
 * @param {'list'|'e164'|'wildcard'|'regex'|'asterisk'|'csv'|'json'} [fmt]
 * @param {{territories?: string[]}} [options]
 * @returns {string}
 */
export function filters(fmt = 'list', options = {}) {
  const list = automatedPrefixes(options);
  const rest = (p) => 10 - p.prefix.length; // chiffres après le préfixe (numéros à 10 chiffres)
  switch (fmt) {
    case 'list': return list.map((p) => p.prefix).join('\n');
    case 'e164': return list.map((p) => p.e164).join('\n');
    case 'wildcard': return list.map((p) => `${p.prefix}*`).join('\n');
    case 'asterisk': return list.flatMap((p) => [`_${p.prefix}${'X'.repeat(rest(p))}`, `_${p.e164}${'X'.repeat(rest(p))}`]).join('\n');
    case 'csv': return ['prefix;e164;territory;territory_name', ...list.map((p) => `${p.prefix};${p.e164};${p.territory};${p.territoryName}`)].join('\n');
    case 'json': return JSON.stringify(list, null, 2);
    case 'regex': {
      // Un groupe par indicatif et par longueur : (+33|0033|0) puis la tranche, puis les chiffres restants.
      const groups = new Map();
      for (const p of list) {
        const cc = p.e164.slice(1, p.e164.length - p.prefix.length + 1);
        const k = `${cc}|${rest(p)}`;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(p.prefix.slice(1));
      }
      const parts = [...groups].map(([k, v]) => {
        const [cc, n] = k.split('|');
        return `(?:(?:\\+|00)${cc}|0)(?:${v.join('|')})\\d{${n}}`;
      });
      return `^(?:${parts.join('|')})$`;
    }
    default: throw new Error(`Format inconnu : ${fmt}. Formats : ${FILTER_FORMATS.join(', ')}.`);
  }
}
