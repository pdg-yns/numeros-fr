// numeros-fr/operators : même API que « numeros-fr », plus le bloc attribué par l'Arcep
// (opérateur, date d'attribution) et les blocs gelés. Charge environ 560 Ko de données (≈ 90 Ko compressés).
import BLOCKS from './data/blocks.js';
import PLAN from './data/plan.js';
import { lookup as lookupPlan } from './index.js';

export * from './index.js';

const families = new Map();
const iso = (n) => { const s = String(n); return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`; };
const operator = (i) => { const [code, name] = BLOCKS.operators[i]; return { code, name }; };

function family(f) {
  if (!families.has(f)) {
    const blocks = new Map();
    for (const [suffix, op, date, terr, length] of BLOCKS.blocks[f] ?? []) {
      blocks.set(f + suffix, { prefix: f + suffix, operator: operator(op), date: iso(date), territory: BLOCKS.territories[terr], length: length ?? 10 });
    }
    const frozen = new Map();
    for (const [suffix, type, opens] of BLOCKS.frozen[f] ?? []) frozen.set(f + suffix, { prefix: f + suffix, type: BLOCKS.frozenTypes[type], opens: iso(opens) });
    families.set(f, { blocks, frozen });
  }
  return families.get(f);
}
function containing(table, n) {
  for (let l = Math.min(n.length, 8); l >= 2; l--) {
    const b = table.get(n.slice(0, l));
    if (b) return b;
  }
  return null;
}

/** Liste des opérateurs présents dans les fichiers de l'Arcep : [{ code, name }], par ordre de code. */
export const operators = BLOCKS.operators.map(([code, name]) => ({ code, name }));

/**
 * Comme lookup() de « numeros-fr », avec en plus :
 * block : { prefix, size, operator: { code, name }, date, territory } ou null ;
 * frozen : { prefix, type, opens } si le bloc est gelé par l'Arcep, sinon null.
 * L'opérateur du bloc n'est pas forcément l'opérateur actuel : un numéro peut avoir été porté ailleurs.
 */
export function lookup(input) {
  const r = lookupPlan(input);
  r.block = null;
  r.frozen = null;
  if (!r.number) return r;
  const n = r.number;
  if (r.kind === 'long') {
    const fam = family(n.slice(0, 2));
    const b = containing(fam.blocks, n);
    if (b) {
      r.block = { prefix: b.prefix, size: 10 ** (b.length - b.prefix.length), operator: b.operator, date: b.date, territory: b.territory };
      // Le bloc fait foi pour la longueur (13 ou 14 chiffres pour certains blocs). Pour le territoire, la règle du plan
      // reste plus précise : l'Arcep note « OI » (océan Indien) des blocs que le plan range à La Réunion.
      if (b.length !== r.expectedLength) {
        r.expectedLength = b.length;
        r.status = n.length < b.length ? 'incomplete' : n.length > b.length ? 'too-long' : 'complete';
        r.message = r.status === 'too-long' ? `Trop long : ${n.length} chiffres au lieu de ${b.length}.` : null;
      }
      const cc = r.territory && PLAN.callingCodes[r.territory.code];
      r.e164 = r.status === 'complete' && cc ? `+${cc}${n.slice(1)}` : null;
      r.valid = r.status === 'complete' && r.territory !== null;
    } else {
      r.frozen = containing(fam.frozen, n);
    }
  } else {
    const b = BLOCKS.short.blocks.find((x) => x[0] === n);
    if (b) r.block = { prefix: n, size: 1, operator: operator(b[1]), date: iso(b[2]), territory: BLOCKS.territories[b[3]] };
    else {
      const g = BLOCKS.short.frozen.find((x) => x[0] === n);
      if (g) r.frozen = { prefix: n, type: BLOCKS.frozenTypes[g[1]], opens: iso(g[2]) };
    }
  }
  return r;
}
