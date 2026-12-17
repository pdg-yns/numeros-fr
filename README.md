# numeros-fr

Comprendre un numéro de téléphone français en une ligne de code : mobile, fixe, surtaxé, tranche d’appels automatisés, territoire, prix, opérateur à qui le bloc a été attribué. D’après les fichiers officiels de l’Arcep. Sans dépendance, sans réseau : le numéro ne quitte jamais votre machine.

**[Essayer la démo](https://pdg-yns.github.io/numeros-fr/)**

<p align="center"><a href="https://pdg-yns.github.io/numeros-fr/"><img src="docs/apercu.png" width="620" alt="La démo : le numéro 01 63 00 12 34 est reconnu comme un numéro des appels automatisés, en France métropolitaine, § 2.3.7 du plan de l’Arcep."></a></p>

- **JavaScript** (Node, Deno, Bun, navigateur), **Python**, **ligne de commande**, **API HTTP** à héberger soi-même (une commande ou Docker), ou les **fichiers JSON bruts** pour tout autre langage.
- Les mêmes réponses partout : un test compare JavaScript et Python sur plus de mille numéros.
- **Listes prêtes à coller** des tranches d’appels automatisés : préfixes, joker, expression régulière, Asterisk, CSV, JSON.
- **À jour tout seul** : chaque matin, une automatisation relit les fichiers de l’Arcep sur data.gouv.fr et publie ce qui a changé.
- Léger : environ 10 Ko compressés pour les règles du plan, 90 Ko de plus avec les opérateurs des blocs.

## Démarrage rapide

### JavaScript

```sh
npm install github:pdg-yns/numeros-fr
```

```js
import { lookup, isAutomated, format, toE164 } from 'numeros-fr';

lookup('01 63 00 12 34').label;    // 'Numéro des appels automatisés'
isAutomated('+33 9 48 22 12 34');  // true
format('0756331234');              // '07 56 33 12 34'
toE164('07 56 33 12 34');          // '+33756331234'

// Avec le bloc attribué par l’Arcep (opérateur, date)
import { lookup as lookupBloc } from 'numeros-fr/operators';
lookupBloc('06 12 34 56 78').block.operator.name;
```

Les types TypeScript sont inclus.

### Navigateur, sans installation

```html
<script type="module">
  import { lookup } from 'https://cdn.jsdelivr.net/gh/pdg-yns/numeros-fr@main/src/index.js';
  console.log(lookup('07 56 33 12 34').label); // 'Numéro mobile'
</script>
```

### Python (3.8 et plus)

```sh
pip install git+https://github.com/pdg-yns/numeros-fr
```

```python
from numeros_fr import lookup, is_automated, filters

lookup("08 99 12 34 56")["price"]   # prix maximal d’un 089
is_automated("+33 9 48 22 12 34")   # True
lookup("06 12 34 56 78", operators=False)  # sans charger les blocs
```

### Terminal

```sh
npx github:pdg-yns/numeros-fr 01 63 00 12 34
npx github:pdg-yns/numeros-fr 3179 --json
npx github:pdg-yns/numeros-fr filters regex --metropole
```

Après `pip install`, la même commande existe en Python : `numeros-fr 3179` ou `python -m numeros_fr 3179`.

```
01 63 00 12 34
Numéro des appels automatisés (numéro « polyvalent vérifié »)
→ Tranche réservée aux appels et messages automatisés (plan, § 2.3.7). Ce n’est pas une preuve d’arnaque.
Territoire    France métropolitaine
International +33163001234
Arcep, fichiers du 2026-12-11
```

Code de sortie : 0 si le numéro est valide, 2 sinon. Pratique dans un script.

### API HTTP (PHP, Java, Go, tableur, outil sans code…)

Une commande lance l’API sur votre machine ou votre serveur, sans rien installer d’autre que Node 18 :

```sh
npx github:pdg-yns/numeros-fr serve              # http://127.0.0.1:8080
npx github:pdg-yns/numeros-fr serve --port 3000 --host 0.0.0.0
```

Ou avec Docker, image prête à l’emploi :

```sh
docker run -p 8080:8080 ghcr.io/pdg-yns/numeros-fr
```

```sh
curl http://127.0.0.1:8080/v1/lookup/0163001234
curl -X POST http://127.0.0.1:8080/v1/lookup -H 'Content-Type: application/json' \
     -d '{"numbers": ["01 63 00 12 34", "3179"]}'
```

| Adresse | Réponse |
|---|---|
| `GET /v1/lookup/{numéro}` | la fiche du numéro (même JSON que `lookup()`, avec le bloc) ; aussi `?number=` |
| `POST /v1/lookup` | corps `{"number": "…"}`, ou `{"numbers": […]}` pour 1000 numéros au plus |
| `GET /v1/filters/{format}` | tranches d’appels automatisés ; `?territories=M` pour la métropole |
| `GET /v1/meta`, `GET /v1/categories` | sources, date des données, catégories du plan |
| `GET /health` | état du service |

Aucun numéro n’est écrit dans un journal ni gardé après la réponse. Par défaut l’API n’écoute que sur la machine elle-même (`127.0.0.1`) ; `--host 0.0.0.0` l’ouvre au réseau (c’est le réglage de l’image Docker). Les réponses portent `Access-Control-Allow-Origin: *` pour être appelées depuis une page web. En JavaScript, `import { serve } from 'numeros-fr/server'` démarre la même API dans votre propre programme.

## Ce que renvoie `lookup()`

```js
lookup('+33 1 63 00 12 34')
{
  valid: true,
  status: 'complete',          // 'incomplete', 'too-long', 'invalid', 'foreign', 'empty'
  number: '0163001234',
  e164: '+33163001234',
  formatted: '01 63 00 12 34',
  kind: 'long',                // ou 'short' (3179, 112, 118 218…)
  category: 'automated',       // identifiant stable, voir le tableau plus bas
  group: 'automated',          // mobile, fixed, automated, free, premium, technical, unknown
  label: 'Numéro des appels automatisés',
  automated: true,
  territory: { code: 'M', name: 'France métropolitaine' },
  zone: null,                  // zone d’origine d’un fixe de métropole (01 à 05)
  price: null,                 // prix d’un numéro spécial (08, 118…)
  section: '2.3.7',            // paragraphe du plan de l’Arcep
  text: 'Le plan permet aux systèmes automatisés d’appels…',
  possible: [],                // catégories encore possibles si le numéro est incomplet
  // … et avec numeros-fr/operators :
  block: null,                 // { prefix, size, operator: { code, name }, date, territory }
  frozen: null                 // bloc gelé par l’Arcep : { prefix, type, opens }
}
```

La saisie peut contenir des espaces, des points, des tirets, `+33`, `0033`, `+33 (0)` ou un indicatif d’outre-mer (`+590`, `+594`, `+596`, `+262`). Un numéro tapé à moitié donne déjà sa catégorie : pratique pour un champ de formulaire.

## Repérer les appels automatisés

Le plan de l’Arcep réserve des tranches aux systèmes automatisés d’appels et de messages (§ 2.3.7). `filters()` les donne prêtes à coller. Chaque liste existe aussi en fichier, à une adresse fixe qui suit les mises à jour :

| Format | Exemple | Fichier |
|---|---|---|
| `list` | `0162` | [automated-list.txt](data/filters/automated-list.txt) |
| `wildcard` | `0162*` | [automated-wildcard.txt](data/filters/automated-wildcard.txt) |
| `regex` | `^(?:(?:(?:\+\|00)33\|0)(?:162\|163…)\d{6}…)$` | [automated-regex.txt](data/filters/automated-regex.txt) |
| `e164` | `+33162` | [automated-e164.txt](data/filters/automated-e164.txt) |
| `asterisk` | `_0162XXXXXX` | [automated-asterisk.txt](data/filters/automated-asterisk.txt) |
| `csv` | `0162;+33162;M;France métropolitaine` | [automated-csv.csv](data/filters/automated-csv.csv) |
| `json` | `[{ "prefix": "0162", … }]` | [automated-json.json](data/filters/automated-json.json) |

Adresse brute : `https://raw.githubusercontent.com/pdg-yns/numeros-fr/main/data/filters/automated-regex.txt`

Une tranche d’appels automatisés **n’est pas une preuve d’arnaque** : c’est là que ces appels doivent passer. En cas de démarchage abusif, Service-public explique [que faire](https://www.service-public.gouv.fr/particuliers/vosdroits/F33267), et le 33700 reçoit les signalements.

## Catégories

<details>
<summary>Les 32 catégories du plan (identifiant, libellé, groupe)</summary>

| Identifiant | Libellé | Groupe |
|---|---|---|
| `fixed` | Numéro fixe (numéro « polyvalent » dans le plan de l’Arcep) | fixed |
| `automated` | Numéro des appels automatisés (numéro « polyvalent vérifié ») | automated |
| `public-interest` | Numéro d’intérêt général | fixed |
| `platform` | Numéro de plateforme technique | fixed |
| `fixed-m2m` | Numéro fixe à 13 ou 14 chiffres | fixed |
| `mobile` | Numéro mobile | mobile |
| `mobile-m2m` | Mobile à 13 ou 14 chiffres (objets connectés (M2M)) | mobile |
| `freephone` | Numéro spécial gratuit | free |
| `standard-rate` | Numéro spécial au prix d’un appel normal | free |
| `premium-081` | Numéro spécial surtaxé (081) | premium |
| `premium-082` | Numéro spécial surtaxé (082) | premium |
| `premium-089` | Numéro spécial surtaxé (089) | premium |
| `premium-0895` | Numéro spécial surtaxé (0895) | premium |
| `data-services` | Numéro de services de données (0836) | premium |
| `dialup-0860` | Accès à internet par ligne téléphonique (0860) | premium |
| `dialup-0868` | Accès à internet par ligne téléphonique (0868) | premium |
| `technical` | Numéro technique | technical |
| `fiction` | Numéro réservé aux œuvres audiovisuelles | technical |
| `reserved` | Tranche en réserve | technical |
| `unassigned` | Hors du plan | unknown |
| `emergency` | Numéro d’urgence | free |
| `emergency-reserved` | Réserve pour de futurs numéros d’urgence | technical |
| `public-interest-short` | Numéro court d’intérêt général | free |
| `eu-116` | Numéro européen à valeur sociale (116) | free |
| `line-service` | Numéro court de service lié à la ligne | free |
| `short-free` | Numéro court gratuit (30PQ ou 31PQ) | free |
| `short` | Numéro court (32PQ, 34PQ, 36PQ ou 39PQ) | premium |
| `operator-assistance` | Numéro court d’assistance opérateur (10YT) | premium |
| `directory-118` | Renseignements téléphoniques (118) | premium |
| `carrier-prefix` | Préfixe de choix du transporteur (16XY) | technical |
| `short-unknown` | Numéro court hors du plan | unknown |
| `spam-report` | Service de signalement des spams (33700) | free |

</details>

## Données

Tout vient des jeux ouverts de l’Arcep sur data.gouv.fr :

- [Ressources en numérotation téléphonique](https://www.data.gouv.fr/datasets/ressources-en-numerotation-telephonique) : blocs attribués (MAJNUM), numéros courts (MAJNFB), blocs gelés (GELNUM) ;
- [Identifiants de communications électroniques](https://www.data.gouv.fr/datasets/identifiants-de-communications-electroniques) : nom de chaque code opérateur (seulement le nom et le code, rien d’autre).

Les règles du plan (catégories, territoires, prix) sont relues dans le [plan national de numérotation](https://www.arcep.fr/uploads/tx_gsavis/25-2215.pdf) en vigueur depuis le 1er janvier 2026. `node scripts/construire.mjs` relit les fichiers de l’Arcep, contrôle chaque ligne et réécrit `data/` et `src/data/`. Si les fichiers n’ont pas changé, rien n’est réécrit.

Une automatisation GitHub lance ce script chaque matin. Si les fichiers de l’Arcep ont changé, les nouvelles données sont testées puis enregistrées dans le dépôt, et l’image Docker est reconstruite. Si une nouvelle décision de l’Arcep paraît, un ticket est ouvert pour relire les règles du plan.

| Fichier | Contenu |
|---|---|
| [`data/plan.json`](data/plan.json) | règles du plan (préfixe → catégorie, territoire), catégories, territoires, numéros courts |
| [`data/blocks.json`](data/blocks.json) | blocs attribués, par famille (01 à 09) : `[suffixe, n° d’opérateur, AAAAMMJJ, n° de territoire, longueur si différente de 10]` |
| [`data/automated.json`](data/automated.json) | tranches d’appels automatisés |
| [`data/meta.json`](data/meta.json) | sources, licences, date des fichiers, comptes |

Les fichiers sont aussi servis par jsDelivr, par exemple `https://cdn.jsdelivr.net/gh/pdg-yns/numeros-fr@main/data/plan.json`.

## Limites

- **Ce n’est pas un annuaire.** numeros-fr dit à quoi sert une tranche de numéros, jamais à qui appartient un numéro.
- **L’opérateur affiché est celui à qui l’Arcep a attribué le bloc.** Avec la portabilité, un numéro a pu partir chez un autre opérateur depuis.
- Les opérateurs apparaissent sous le nom que leur donne l’Arcep, sans classement.
- Seul le plan français est couvert (métropole et outre-mer). Saint-Pierre-et-Miquelon se lit au format national.

## Tests

```sh
npm test                             # JavaScript, plus la comparaison avec Python
python -m unittest discover -s tests # Python
```

## In English

numeros-fr decodes French phone numbers from the official Arcep numbering plan and open data: type (mobile, landline, premium, automated-call ranges…), territory, price, and the operator the number block was assigned to. Zero dependencies, works offline, same API in JavaScript and Python, plus a CLI and raw JSON files. The `filters()` function outputs the ranges reserved for automated calls in formats ready for call blockers (prefix list, wildcard, regex, Asterisk dialplan, CSV, JSON). Labels are in French; field names and category ids are in English. The data refreshes itself every morning from data.gouv.fr. A self-hosted HTTP API is one command away: `docker run -p 8080:8080 ghcr.io/pdg-yns/numeros-fr`.

## Licence

Code sous licence [MIT](LICENSE). Données de l’Arcep sous [Licence Ouverte](https://www.etalab.gouv.fr/licence-ouverte-open-licence/). Polices de la démo sous licence SIL Open Font License ([docs/polices/OFL.txt](docs/polices/OFL.txt)).

Fait par [Yanis Pedregal](https://yanis-portfolio.com).
