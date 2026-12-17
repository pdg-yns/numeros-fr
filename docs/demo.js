// Démo de numeros-fr. Le numéro est analysé ici, dans le navigateur : rien n'est envoyé.
// En ligne, la bibliothèque vient du CDN jsDelivr (la même ligne que dans la doc) ; en local, du dossier src/.
const LOCAL = ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname);
const BASE = LOCAL ? '../src/' : 'https://cdn.jsdelivr.net/gh/pdg-yns/numeros-fr@main/src/';
const BRUT = 'https://raw.githubusercontent.com/pdg-yns/numeros-fr/main/data/filters/';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...enfants) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...enfants.filter((x) => x !== null && x !== undefined && x !== false));
  return e;
};
const dateFr = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const nombre = (n) => n.toLocaleString('fr-FR');

let lib;
try {
  lib = await import(`${BASE}operators.js`);
} catch (e) {
  $('#resultat').textContent = 'La bibliothèque n’a pas pu se charger. Rechargez la page ou vérifiez la connexion.';
  throw e;
}
const { lookup, filters, categories, meta } = lib;

/* ---------- Fiche du numéro ---------- */

function ligne(titre, ...valeur) {
  if (!valeur.length || valeur.every((v) => !v)) return [];
  return [el('dt', { textContent: titre }), el('dd', {}, ...valeur)];
}

function afficher(r) {
  const zone = $('#resultat');
  if (r.status === 'empty') { zone.replaceChildren(); return; }
  const parties = [];
  const titre = r.label ?? (r.status === 'incomplete' ? 'Numéro incomplet' : r.message);
  parties.push(el('p', { className: 'fiche-titre', textContent: titre }));
  if (r.label && r.detail) parties.push(el('p', { className: 'fiche-sous', textContent: r.detail }));
  if (r.label && r.message) parties.push(el('p', { className: 'fiche-sous', textContent: r.message }));
  if (r.status === 'incomplete') {
    const manque = r.expectedLength && r.number ? r.expectedLength - r.number.length : 0;
    const peut = [...new Set(r.possible.map((c) => categories[c]?.label).filter(Boolean))];
    const phrases = [];
    if (r.message) phrases.push(r.message);
    else if (manque > 0) phrases.push(`Encore ${manque} chiffre${manque > 1 ? 's' : ''}.`);
    if (!r.label && peut.length) phrases.push(`Peut devenir : ${peut.join(', ').toLowerCase()}.`);
    if (phrases.length) parties.push(el('p', { className: 'fiche-sous', textContent: phrases.join(' ') }));
  }
  if (r.note) parties.push(el('p', { className: 'fiche-sous', textContent: r.note }));
  if (r.automated) {
    parties.push(el('p', { className: 'alerte', textContent: 'Tranche réservée aux appels et messages automatisés. Ce n’est pas une preuve d’arnaque : c’est là que ces appels doivent passer.' }));
  }
  if (r.text) parties.push(el('p', { className: 'texte-plan', textContent: r.text }));

  const plan = meta.sources.find((s) => /plan national/i.test(s.name));
  const lignes = [
    ...ligne('Numéro', r.number && el('span', { className: 'chiffres', textContent: r.formatted })),
    ...ligne('International', r.e164 && el('span', { className: 'chiffres', textContent: r.e164 })),
    ...ligne('Territoire', r.territory?.name),
    ...ligne('Zone d’origine', r.zone),
    ...ligne('Service', r.service),
    ...ligne('Prix', r.price),
    ...ligne('Plan de l’Arcep', r.section && plan && el('a', { href: plan.url, textContent: `§ ${r.section}` })),
  ];
  if (r.block) {
    const taille = r.block.size > 1 ? `${nombre(r.block.size)} numéros` : 'numéro seul';
    lignes.push(...ligne('Bloc', el('span', { className: 'chiffres', textContent: r.block.prefix }), ` (${taille}), attribué le ${dateFr(r.block.date)}`));
    lignes.push(...ligne('Attribué à', `${r.block.operator.name ?? 'nom absent des fichiers'} (code ${r.block.operator.code})`,
      r.kind === 'long' ? el('span', { className: 'fiche-sous', textContent: '. Le numéro a pu changer d’opérateur depuis (portabilité).' }) : null));
  } else if (r.kind === 'long' && r.status === 'complete' && r.valid) {
    lignes.push(...ligne('Bloc', 'aucun bloc attribué à ce jour'));
  }
  if (r.frozen) lignes.push(...ligne('Bloc gelé', `${r.frozen.type}, demandes d’attribution ouvertes le ${dateFr(r.frozen.opens)}`));
  if (lignes.length) parties.push(el('dl', { className: 'fiche' }, ...lignes));

  const json = el('pre', { textContent: JSON.stringify(r, null, 2), tabIndex: 0 });
  parties.push(el('details', {}, el('summary', { textContent: 'Réponse complète en JSON' }), json));
  zone.replaceChildren(...parties);
}

const champ = $('#numero');
champ.addEventListener('input', () => afficher(lookup(champ.value)));
for (const b of document.querySelectorAll('.exemples button')) {
  b.addEventListener('click', () => { champ.value = b.dataset.n; afficher(lookup(champ.value)); champ.focus(); });
}
if (location.hash === '#apercu') champ.value = '01 63 00 12 34'; // image du README
if (champ.value) afficher(lookup(champ.value));

/* ---------- Filtres ---------- */

const EXT = { csv: 'csv', json: 'json' };
let format = 'list';
function majFiltres() {
  $('#liste').textContent = filters(format, $('#metropole').checked ? { territories: ['M'] } : {});
  $('#liste').classList.toggle('enrouler', format === 'regex');
  const url = `${BRUT}automated-${format}.${EXT[format] ?? 'txt'}`;
  Object.assign($('#lien-brut'), { href: url, textContent: url });
}
const radios = [...document.querySelectorAll('.formats [role=radio]')];
function choisir(b) {
  for (const x of radios) { x.setAttribute('aria-checked', String(x === b)); x.tabIndex = x === b ? 0 : -1; }
  format = b.dataset.format;
  majFiltres();
}
radios.forEach((b) => b.addEventListener('click', () => choisir(b)));
fleches(radios, choisir);
choisir(radios[0]);
$('#metropole').addEventListener('change', majFiltres);

/* ---------- Onglets ---------- */

const onglets = [...document.querySelectorAll('[role=tab]')];
function ouvrir(o) {
  for (const x of onglets) {
    const actif = x === o;
    x.setAttribute('aria-selected', String(actif));
    x.tabIndex = actif ? 0 : -1;
    document.getElementById(x.getAttribute('aria-controls')).hidden = !actif;
  }
}
onglets.forEach((o) => o.addEventListener('click', () => ouvrir(o)));
fleches(onglets, ouvrir);

// Flèches gauche/droite dans un groupe (boutons radio, onglets).
function fleches(liste, action) {
  liste.forEach((b, i) => b.addEventListener('keydown', (e) => {
    const pas = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!pas) return;
    e.preventDefault();
    const suivant = liste[(i + pas + liste.length) % liste.length];
    action(suivant);
    suivant.focus();
  }));
}

/* ---------- Copier ---------- */

for (const b of document.querySelectorAll('.copier')) {
  b.addEventListener('click', async () => {
    const texte = document.getElementById(b.dataset.cible).textContent;
    try {
      await navigator.clipboard.writeText(texte);
      b.textContent = 'Copié';
    } catch {
      const plage = document.createRange();
      plage.selectNodeContents(document.getElementById(b.dataset.cible));
      getSelection().removeAllRanges();
      getSelection().addRange(plage);
      b.textContent = 'Sélectionné';
    }
    setTimeout(() => { b.textContent = 'Copier'; }, 1600);
  });
}

/* ---------- Sources ---------- */

$('#date-donnees').textContent = `Fichiers de l’Arcep du ${dateFr(meta.dataDate)} : ${nombre(meta.counts.blocks)} blocs de numéros, ${nombre(meta.counts.operators)} opérateurs.`;
$('#liste-sources').replaceChildren(...meta.sources.map((s) => el('li', {}, el('a', { href: s.url, textContent: s.name }), ` (${s.licence})`)));
