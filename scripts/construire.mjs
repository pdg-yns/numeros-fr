// Construit les données de numeros-fr à partir des fichiers ouverts de l'Arcep (data.gouv.fr).
// Pensé pour tourner seul chaque jour (GitHub Actions) :
// 1. lit sur data.gouv.fr la date et la taille de chaque fichier source ;
// 2. si rien n'a changé depuis la dernière construction : écrit « inchangé » et s'arrête ;
// 3. sinon télécharge, contrôle chaque ligne et réécrit data/*.json et src/data/*.js.
//    Une erreur laisse les fichiers précédents en place (code 1).
// La sortie ne dépend que des sources : deux constructions sur les mêmes fichiers donnent les mêmes octets.
// Usage : node scripts/construire.mjs [--forcer] [--cache <dossier>]
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as R from './regles.mjs';

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FORCER = process.argv.includes('--forcer');
const iCache = process.argv.indexOf('--cache');
const CACHE = iCache > 0 ? resolve(process.argv[iCache + 1]) : null; // relire des CSV déjà téléchargés (développement)
const AGENT = 'numeros-fr (+https://github.com/pdg-yns/numeros-fr; one read per update)';
const FAMILLES = ['01', '02', '03', '04', '05', '06', '07', '08', '09'];

const SOURCES = [
  { id: 'MAJNUM', jeu: 'ressources-en-numerotation-telephonique', motif: /\/MAJNUM\.csv$/i },
  { id: 'MAJNFB', jeu: 'ressources-en-numerotation-telephonique', motif: /\/MAJNFB\.csv$/i },
  { id: 'GELNUM', jeu: 'ressources-en-numerotation-telephonique', motif: /\/GELNUM\.csv$/i },
  { id: 'identifiants', jeu: 'identifiants-de-communications-electroniques', motif: /\/identifiants_CE\.csv$/i },
];

// Identifiants publics des catégories (anglais, stables) ; les libellés restent ceux du plan, en français.
const ID = {
  polyvalent: 'fixed', verifie: 'automated', interet: 'public-interest', plateforme: 'platform',
  'fixe-etendu': 'fixed-m2m', mobile: 'mobile', 'mobile-etendu': 'mobile-m2m',
  gratuit: 'freephone', banalise: 'standard-rate', 'majore-081': 'premium-081', 'majore-082': 'premium-082',
  'majore-089': 'premium-089', 'majore-0895': 'premium-0895', donnees: 'data-services',
  'internet-0860': 'dialup-0860', 'internet-0868': 'dialup-0868', technique: 'technical', fiction: 'fiction',
  reserve: 'reserved', 'non-prevu': 'unassigned',
  urgence: 'emergency', 'reserve-urgence': 'emergency-reserved', 'interet-court': 'public-interest-short',
  harmonise: 'eu-116', nfb: 'line-service', 'court-gratuit': 'short-free', generaliste: 'short',
  assistance: 'operator-assistance', renseignements: 'directory-118', transporteur: 'carrier-prefix',
  'court-inconnu': 'short-unknown',
};
const GROUPE = { mobile: 'mobile', fixe: 'fixed', auto: 'automated', gratuit: 'free', surtaxe: 'premium', technique: 'technical', hors: 'unknown' };
const AFFICHAGE = { non: 'forbidden', demarchage: 'not-for-telemarketing', rappel: 'callback' };
// Indicatif international de chaque territoire (le numéro garde ses 9 chiffres après le 0).
const INDICATIF = { M: '33', N: '33', GP: '590', GF: '594', MQ: '596', RE: '262', YT: '262', OI: '262' };

/* ---------- Outils ---------- */

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const cle = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const dateIso = (texte) => { // « 02/07/1997 » → « 1997-07-02 »
  const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(texte ?? '');
  if (!m || +m[2] < 1 || +m[2] > 12 || +m[1] < 1 || +m[1] > 31 || +m[3] < 1900) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
};
const dateEntier = (iso) => Number(iso.replaceAll('-', '')); // 1997-07-02 → 19970702 (compact dans les blocs)

async function lireJson(chemin) {
  try { return JSON.parse(await readFile(chemin, 'utf8')); } catch { return null; }
}
async function ecrireAtomique(chemin, contenu) {
  await mkdir(dirname(chemin), { recursive: true });
  await writeFile(chemin + '.tmp', contenu);
  await rename(chemin + '.tmp', chemin);
}
async function telecharger(url, { texte = false } = {}) {
  for (let essai = 1; ; essai++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': AGENT }, redirect: 'follow', signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`HTTP ${r.status} pour ${url}`);
      return texte ? await r.text() : new Uint8Array(await r.arrayBuffer());
    } catch (e) {
      if (essai >= 3) throw e;
      await pause(5000 * essai);
    }
  }
}

// CSV « ; » de l'Arcep, en windows-1252 (ou UTF-8 s'il change un jour). Gère les champs entre guillemets.
function lireCsv(octets) {
  let texte;
  try { texte = new TextDecoder('utf-8', { fatal: true }).decode(octets); } catch { texte = new TextDecoder('windows-1252').decode(octets); }
  texte = texte.replace(/^﻿/, '');
  const lignes = [];
  let champ = '', ligne = [], guillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (guillemets) {
      if (c === '"' && texte[i + 1] === '"') { champ += '"'; i++; } else if (c === '"') guillemets = false; else champ += c;
    } else if (c === '"') guillemets = true;
    else if (c === ';') { ligne.push(champ); champ = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texte[i + 1] === '\n') i++;
      ligne.push(champ); champ = '';
      if (ligne.some((x) => x !== '')) lignes.push(ligne);
      ligne = [];
    } else champ += c;
  }
  if (champ !== '' || ligne.length) { ligne.push(champ); if (ligne.some((x) => x !== '')) lignes.push(ligne); }
  const [entete, ...corps] = lignes;
  const cles = entete.map(cle);
  return corps.map((l) => Object.fromEntries(cles.map((k, i) => [k, (l[i] ?? '').trim()])));
}

/* ---------- Sources ---------- */

async function ressources(jeu) {
  const d = await telecharger(`https://www.data.gouv.fr/api/1/datasets/${jeu}/`, { texte: true }).then(JSON.parse);
  return {
    page: d.page, licence: d.license,
    ressources: d.resources.map((r) => ({ url: r.url, maj: (r.last_modified ?? d.last_modified ?? '').slice(0, 10), taille: r.filesize ?? null })),
  };
}

async function decisionsArcep() {
  try {
    const html = await telecharger(R.PAGE_ARCEP, { texte: true });
    const ids = [...new Set([...html.matchAll(/tx_gsavis\/(\d{2}-\d{4}(?:-[A-Z]+)?)\.pdf/g)].map((m) => m[1]))].sort();
    return ids.length ? ids : null;
  } catch (e) {
    console.warn(`! Page de l’Arcep non lue (${e.message}) : surveillance des règles sautée cette fois.`);
    return null;
  }
}

/* ---------- Lecture ---------- */

const territoireCode = (texte) => R.TERRITOIRES_MAJNUM[cle(texte)] ?? texte;

function lireBlocs(lignes) {
  const blocs = []; const ecartees = {}; const vus = new Set();
  const ecarter = (raison) => { ecartees[raison] = (ecartees[raison] ?? 0) + 1; };
  for (const r of lignes) {
    const p = r.ezabpqm, d = r.tranchedebut, f = r.tranchefin, op = r.mnemo, date = dateIso(r.dateattribution);
    // Des tableurs ont parfois réécrit les tranches en notation scientifique : ligne écartée, jamais devinée.
    if (/\d[.,]\d|e\+?\d/i.test(`${p};${d};${f}`)) { ecarter('notation scientifique'); continue; }
    if (!/^\d{2,8}$/.test(p)) { ecarter('préfixe illisible'); continue; }
    if (!/^\d+$/.test(d) || !/^\d+$/.test(f) || d.length !== f.length || !d.startsWith(p) || !f.startsWith(p)
      || !/^0*$/.test(d.slice(p.length)) || !/^9*$/.test(f.slice(p.length))) { ecarter('tranche incohérente'); continue; }
    const long = p.startsWith('0');
    if (long && ![10, 13, 14].includes(d.length)) { ecarter('longueur inattendue'); continue; }
    if (!long && (d.length < 2 || d.length > 6)) { ecarter('numéro court illisible'); continue; }
    if (!op) { ecarter('opérateur absent'); continue; }
    if (!date) { ecarter('date illisible'); continue; }
    if (vus.has(p)) { ecarter('doublon'); continue; }
    vus.add(p);
    blocs.push({ p, op, date, terr: territoireCode(r.territoire), longueur: d.length, long });
  }
  return { blocs, ecartees, total: lignes.length };
}

function lireGeles(lignes) {
  const geles = [];
  for (const r of lignes) {
    const col = Object.keys(r).find((k) => k.startsWith('ouverturedesdemandes'));
    const date = col ? dateIso(r[col]) : null;
    if (!/^num/i.test(r.type) || !/^\d{2,8}$/.test(r.ezabpqm) || !date) continue; // blocs de numéros seulement
    geles.push({ p: r.ezabpqm, type: r.type, date });
  }
  return geles;
}

/* ---------- Construction ---------- */

function plan(urgences, nfb) {
  const categories = {};
  for (const [fr, c] of Object.entries(R.CATEGORIES)) {
    categories[ID[fr]] = {
      label: c.nom,
      detail: c.sous ?? null,
      group: GROUPE[c.groupe],
      section: c.par ?? null,
      price: c.tarif ?? null,
      text: c.texte ?? null,
      display: AFFICHAGE[c.affichage] ?? 'allowed',
    };
  }
  categories['spam-report'] = {
    label: 'Service de signalement des spams (33700)', detail: null, group: 'free', section: null,
    price: 'Gratuit.', text: R.COURTS_CONNUS[33700].texte, display: 'forbidden',
  };
  return {
    version: 1,
    territories: R.TERRITOIRES,
    callingCodes: INDICATIF,
    zones: R.ZONES,
    groups: Object.fromEntries(R.GROUPES.map(([id, nom]) => [GROUPE[id], nom])),
    categories,
    rules: R.REGLES.map(([p, c, t]) => (t ? [p, ID[c], t] : [p, ID[c]])),
    short: {
      emergency: urgences,
      lineServices: Object.fromEntries(nfb.map((n) => [n, R.NFB[n] ?? null])),
      known: { 33700: 'spam-report' },
      ranges: R.PLAGES_COURTES.map(([de, a, lg, c]) => [de, a, lg, ID[c]]),
    },
  };
}

function blocsCompacts(blocs, geles, noms) {
  const longs = blocs.filter((b) => b.long).sort((x, y) => x.p.localeCompare(y.p));
  const codes = [...new Set(blocs.map((b) => b.op))].sort();
  const iOp = new Map(codes.map((c, i) => [c, i]));
  const territoires = [...new Set(blocs.map((b) => b.terr))].sort();
  const iTerr = new Map(territoires.map((t, i) => [t, i]));
  const types = [...new Set(geles.map((g) => g.type))].sort();
  const iType = new Map(types.map((t, i) => [t, i]));
  const familles = Object.fromEntries(FAMILLES.map((f) => [f, []]));
  for (const b of longs) {
    const l = [b.p.slice(2), iOp.get(b.op), dateEntier(b.date), iTerr.get(b.terr)];
    if (b.longueur !== 10) l.push(b.longueur);
    familles[b.p.slice(0, 2)]?.push(l);
  }
  const gelesFamilles = Object.fromEntries(FAMILLES.map((f) => [f, []]));
  const gelesCourts = [];
  for (const g of [...geles].sort((x, y) => x.p.localeCompare(y.p))) {
    const l = [g.p, iType.get(g.type), dateEntier(g.date)];
    if (g.p.startsWith('0')) gelesFamilles[g.p.slice(0, 2)]?.push([g.p.slice(2), l[1], l[2]]);
    else gelesCourts.push(l);
  }
  const courts = blocs.filter((b) => !b.long).sort((x, y) => x.p.localeCompare(y.p))
    .map((b) => [b.p, iOp.get(b.op), dateEntier(b.date), iTerr.get(b.terr)]);
  return {
    version: 1,
    format: 'blocks[family] = [suffix, operator index, YYYYMMDD, territory index, length if not 10]',
    operators: codes.map((c) => [c, noms.get(c) ?? null]),
    territories: territoires,
    frozenTypes: types,
    blocks: familles,
    frozen: gelesFamilles,
    short: { blocks: courts, frozen: gelesCourts },
  };
}

function automatises(p) {
  return p.rules.filter(([, c]) => c === 'automated').map(([prefixe, , t]) => ({
    prefix: prefixe,
    e164: `+${INDICATIF[t]}${prefixe.slice(1)}`,
    territory: t,
    territoryName: R.TERRITOIRES[t],
  })).sort((a, b) => a.territory.localeCompare(b.territory) || a.prefix.localeCompare(b.prefix));
}

async function main() {
  const meta = await lireJson(resolve(RACINE, 'data/meta.json'));
  const jeux = new Map();
  for (const s of SOURCES) if (!jeux.has(s.jeu)) jeux.set(s.jeu, await ressources(s.jeu));
  const fichiers = {};
  for (const s of SOURCES) {
    const res = jeux.get(s.jeu).ressources.find((x) => s.motif.test(x.url));
    if (!res) throw new Error(`${s.id} introuvable dans le jeu ${s.jeu} sur data.gouv.fr.`);
    fichiers[s.id] = res;
  }
  const decisions = await decisionsArcep();
  const nouvelles = decisions ? decisions.filter((d) => !R.DECISIONS_LUES.includes(d)) : (meta?.rules?.newDecisions ?? []);

  const empreinteSources = JSON.stringify(Object.entries(fichiers).map(([id, f]) => [id, f.url, f.maj, f.taille]));
  const sortiesLa = ['data/plan.json', 'data/blocks.json', 'src/data/plan.js', 'src/data/blocks.js'].every((f) => existsSync(resolve(RACINE, f)));
  if (!FORCER && sortiesLa && meta?.fingerprint === empreinteSources && JSON.stringify(meta?.rules?.newDecisions ?? []) === JSON.stringify(nouvelles)) {
    console.log(`inchangé (fichiers de l’Arcep du ${fichiers.MAJNUM.maj})`);
    return;
  }

  const lire = async (id) => {
    if (CACHE) return lireCsv(await readFile(resolve(CACHE, `${id}.csv`)));
    await pause(1500); // politesse entre deux fichiers
    return lireCsv(await telecharger(fichiers[id].url));
  };
  const { blocs, ecartees, total } = lireBlocs(await lire('MAJNUM'));
  const nfbLignes = await lire('MAJNFB');
  const urgences = nfbLignes.filter((r) => r.mnemo === 'URG' && /^\d{2,6}$/.test(r.ezabpqm)).map((r) => r.ezabpqm).sort();
  const nfb = nfbLignes.filter((r) => r.mnemo === 'NFB' && /^\d{2,6}$/.test(r.ezabpqm)).map((r) => r.ezabpqm).sort();
  const geles = lireGeles(await lire('GELNUM'));
  const noms = new Map();
  for (const r of await lire('identifiants')) if (r.codeoperateur && r.identiteoperateur) noms.set(r.codeoperateur, r.identiteoperateur);

  // Contrôles avant toute écriture : en cas de doute, les fichiers précédents restent.
  const longs = blocs.filter((b) => b.long);
  const nbEcartees = Object.values(ecartees).reduce((a, b) => a + b, 0);
  const codes = [...new Set(blocs.map((b) => b.op))];
  const problemes = [];
  if (longs.length < 10000) problemes.push(`seulement ${longs.length} blocs de numéros longs`);
  for (const f of FAMILLES) if (longs.filter((b) => b.p.startsWith(f)).length < 50) problemes.push(`famille ${f} presque vide`);
  if (nbEcartees > total * 0.01) problemes.push(`${nbEcartees} lignes écartées sur ${total}`);
  if (codes.filter((c) => !noms.has(c)).length > codes.length * 0.1) problemes.push('trop de codes opérateur sans nom');
  if (!urgences.includes('112')) problemes.push('liste des urgences illisible');
  if (problemes.length) throw new Error('Contrôle des données en échec : ' + problemes.join(' ; ') + '. Fichiers précédents gardés.');

  const p = plan(urgences, nfb);
  const b = blocsCompacts(blocs, geles, noms);
  const a = automatises(p);
  const licence = (jeu) => ({ 'fr-lo': 'Licence Ouverte / Open Licence', 'lov2': 'Licence Ouverte / Open Licence version 2.0' }[jeu.licence] ?? jeu.licence);
  const jeuNum = jeux.get('ressources-en-numerotation-telephonique');
  const jeuId = jeux.get('identifiants-de-communications-electroniques');
  const nouvelleMeta = {
    dataDate: fichiers.MAJNUM.maj,
    sources: [
      { name: 'Arcep, Ressources en numérotation téléphonique (MAJNUM, MAJNFB, GELNUM)', url: jeuNum.page, licence: licence(jeuNum), date: fichiers.MAJNUM.maj },
      { name: 'Arcep, Identifiants de communications électroniques (noms des opérateurs)', url: jeuId.page, licence: licence(jeuId), date: fichiers.identifiants.maj },
      ...Object.values(R.SOURCES_TEXTES).map((s) => ({ name: s.nom, url: s.url, licence: s.licence, date: s.date })),
    ],
    counts: { blocks: longs.length, shortBlocks: b.short.blocks.length, operators: codes.length, frozen: geles.length, rowsRead: total, rowsSkipped: nbEcartees },
    rules: { reviewed: '2026-12-15', plan: R.SOURCES_TEXTES.plan.nom, newDecisions: nouvelles },
    fingerprint: empreinteSources,
  };

  const json = (o) => JSON.stringify(o) + '\n';
  const module = (nom, o) => `// Fichier généré par scripts/construire.mjs : ne pas modifier à la main.\n// ${nom}\nexport default ${JSON.stringify(o)};\n`;
  await ecrireAtomique(resolve(RACINE, 'data/plan.json'), json(p));
  await ecrireAtomique(resolve(RACINE, 'data/blocks.json'), json(b));
  await ecrireAtomique(resolve(RACINE, 'data/automated.json'), JSON.stringify(a, null, 2) + '\n');
  await ecrireAtomique(resolve(RACINE, 'src/data/plan.js'), module('Plan national de numérotation (règles, catégories, territoires).', p));
  await ecrireAtomique(resolve(RACINE, 'src/data/blocks.js'), module(`Blocs attribués par l’Arcep (fichiers du ${fichiers.MAJNUM.maj}).`, b));
  await ecrireAtomique(resolve(RACINE, 'src/data/meta.js'), module('Sources et dates des données.', nouvelleMeta));
  await ecrireAtomique(resolve(RACINE, 'data/meta.json'), JSON.stringify(nouvelleMeta, null, 2) + '\n');

  // Listes prêtes à l'emploi pour les bloqueurs d'appels : une URL brute suffit à les importer.
  const { filters, FILTER_FORMATS } = await import('../src/index.js');
  const EXT = { csv: 'csv', json: 'json' };
  for (const f of FILTER_FORMATS) await ecrireAtomique(resolve(RACINE, `data/filters/automated-${f}.${EXT[f] ?? 'txt'}`), filters(f) + '\n');

  if (nbEcartees) console.warn(`! ${nbEcartees} ligne(s) écartée(s) : ${JSON.stringify(ecartees)}`);
  if (nouvelles.length) console.warn(`! Décision(s) de l’Arcep publiée(s) après la relecture des règles : ${nouvelles.join(', ')}. Relire scripts/regles.mjs.`);
  console.log(`✓ ${longs.length} blocs, ${b.short.blocks.length} numéros courts, ${codes.length} opérateurs, ${geles.length} blocs gelés (fichiers du ${fichiers.MAJNUM.maj})`);
}

main().catch((e) => {
  console.error(`✗ ${e.message}`);
  process.exitCode = 1;
});
