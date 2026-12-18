# Contribuer

Les signalements et propositions sont bienvenus dans les [tickets](https://github.com/pdg-yns/numeros-fr/issues).

## Tester

```sh
npm test                             # JavaScript, API, et comparaison avec Python
python -m unittest discover -s tests # Python
```

Le comportement attendu est décrit dans `tests/cases.json`, partagé par JavaScript et Python. Une correction se fait dans `src/index.js` **et** dans `python/numeros_fr/__init__.py` : le test de parité refuse toute différence.

## Données

`node scripts/construire.mjs` relit les fichiers de l’Arcep sur data.gouv.fr et réécrit `data/` et `src/data/` (rien si les fichiers n’ont pas changé, `--forcer` pour reconstruire). Ne jamais modifier ces fichiers à la main. Les règles du plan sont dans `scripts/regles.mjs`, avec le paragraphe du plan de l’Arcep pour chacune.

## Publier une version

1. Mettre le même numéro de version dans `package.json`, `pyproject.toml` et `python/numeros_fr/__init__.py`.
2. Publier une version (Release) sur GitHub : `.github/workflows/publier.yml` envoie le paquet sur npm et PyPI.

Une seule fois, déclarer la publication de confiance : sur PyPI (dépôt `pdg-yns/numeros-fr`, workflow `publier.yml`, environnement `pypi`) et sur npm (même dépôt et workflow). npm ne permet de la déclarer qu'une fois le paquet créé : la toute première version y a été publiée à la main (`npm publish --access public`). Une version déjà en ligne est sautée par le workflow.
