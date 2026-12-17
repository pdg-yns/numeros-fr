#!/usr/bin/env node
// Ligne de commande : npx github:pdg-yns/numeros-fr 01 62 12 34 56
import { lookup, filters, FILTER_FORMATS, meta } from '../src/operators.js';

const args = process.argv.slice(2);
const json = args.includes('--json');
const rest = args.filter((a) => !a.startsWith('--'));
const couleur = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code, s) => (couleur ? `\x1b[${code}m${s}\x1b[0m` : s);

const AIDE = `numeros-fr : comprendre un numéro de téléphone français (plan de l'Arcep)

  numeros-fr <numéro>                 type, territoire, bloc attribué, prix…
  numeros-fr <numéro> --json          la même chose en JSON
  numeros-fr filters <format>         tranches des appels automatisés, prêtes à coller
                                      formats : ${FILTER_FORMATS.join(', ')}
  numeros-fr filters <format> --metropole   métropole seulement
  numeros-fr serve [--port 8080] [--host 127.0.0.1]   API HTTP locale (JSON)

Données de l'Arcep du ${meta.dataDate}. Le numéro n'est envoyé nulle part.`;

if (rest[0] === 'serve') {
  const val = (nom) => { const i = args.indexOf(nom); return i > 0 ? args[i + 1] : undefined; };
  const { serve } = await import('../src/server.js');
  const port = Number(val('--port') ?? process.env.PORT ?? 8080);
  const host = val('--host') ?? process.env.HOST ?? '127.0.0.1';
  try {
    await serve({ port, host });
  } catch (e) {
    console.error(`API non démarrée : ${e.message}`);
    process.exit(1);
  }
  console.log(`API numeros-fr sur http://${host.includes(':') ? `[${host}]` : host}:${port}/  (Arcep, fichiers du ${meta.dataDate}). Aucun numéro n’est enregistré.`);
} else if (!rest.length || args.includes('--help') || args.includes('-h')) {
  console.log(AIDE);
  process.exit(rest.length ? 0 : 1);
} else {
  principal();
}

// Analyse d'un numéro ou liste de filtres.
function principal() {
  if (rest[0] === 'filters' || rest[0] === 'filtres') {
    try {
      console.log(filters(rest[1] ?? 'list', args.includes('--metropole') ? { territories: ['M'] } : {}));
    } catch (e) {
      console.error(e.message);
      process.exit(1);
    }
    process.exit(0);
  }

  const r = lookup(rest.join(' '));
  if (json) {
    console.log(JSON.stringify(r, null, 2));
    process.exit(r.valid ? 0 : 2);
  }

  const ligne = (titre, valeur) => { if (valeur) console.log(`${c(2, titre.padEnd(14))}${valeur}`); };
  console.log(c(1, r.formatted ?? r.input));
  if (r.message) console.log(c(33, r.message));
  if (r.note) console.log(c(2, r.note));
  if (r.label) console.log(c(36, r.label + (r.detail ? ` (${r.detail})` : '')));
  if (r.automated) console.log(c(33, '→ Tranche réservée aux appels et messages automatisés (plan, § 2.3.7). Ce n’est pas une preuve d’arnaque.'));
  if (r.status === 'incomplete') ligne('État', `incomplet${r.expectedLength ? ` (${r.number.length} chiffres sur ${r.expectedLength})` : ''}`);
  if (!r.label && r.possible.length) ligne('Possible', r.possible.join(', '));
  ligne('Service', r.service);
  ligne('Territoire', r.territory?.name);
  ligne('Zone d’origine', r.zone);
  ligne('Prix', r.price);
  ligne('International', r.e164);
  if (r.block) {
    ligne('Bloc', `${r.block.prefix} (${r.block.size.toLocaleString('fr-FR')} numéro${r.block.size > 1 ? 's' : ''}), attribué le ${r.block.date}`);
    ligne('Attribué à', `${r.block.operator.name ?? 'nom absent'} (code ${r.block.operator.code})`);
    if (r.kind === 'long') console.log(c(2, 'Avec la portabilité, le numéro a pu partir chez un autre opérateur.'));
  }
  if (r.frozen) ligne('Bloc gelé', `${r.frozen.prefix} : ${r.frozen.type}, demandes ouvertes le ${r.frozen.opens}`);
  console.log(c(2, `Arcep, fichiers du ${meta.dataDate}`));
  process.exit(r.valid ? 0 : 2);
}
