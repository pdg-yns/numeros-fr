"""Ligne de commande : python -m numeros_fr 01 63 00 12 34"""

import json
import sys

from . import FILTER_FORMATS, filters, lookup, meta


def main(argv=None) -> int:
    # Console Windows redirigée (cp1252) : un caractère absent ne doit pas faire planter la commande.
    for flux in (sys.stdout, sys.stderr):
        if hasattr(flux, "reconfigure"):
            flux.reconfigure(errors="replace")
    args = list(sys.argv[1:] if argv is None else argv)
    rest = [a for a in args if not a.startswith("--")]
    if not rest or "--help" in args or "-h" in args:
        print(f"""numeros-fr : comprendre un numéro de téléphone français (plan de l'Arcep)

  numeros-fr <numéro>                 type, territoire, bloc attribué, prix…
  numeros-fr <numéro> --json          la même chose en JSON
  numeros-fr filters <format>         tranches des appels automatisés, prêtes à coller
                                      formats : {", ".join(FILTER_FORMATS)}
  numeros-fr filters <format> --metropole   métropole seulement

Données de l'Arcep du {meta["dataDate"]}. Le numéro n'est envoyé nulle part.""")
        return 0 if rest else 1
    if rest[0] in ("filters", "filtres"):
        try:
            print(filters(rest[1] if len(rest) > 1 else "list", ["M"] if "--metropole" in args else None))
        except ValueError as e:
            print(e, file=sys.stderr)
            return 1
        return 0
    r = lookup(" ".join(rest))
    if "--json" in args:
        print(json.dumps(r, ensure_ascii=False, indent=2))
        return 0 if r["valid"] else 2

    def ligne(titre, valeur):
        if valeur:
            print(f"{titre:<14}{valeur}")

    print(r["formatted"] or r["input"])
    for cle in ("message", "note"):
        if r[cle]:
            print(r[cle])
    if r["label"]:
        print(r["label"] + (f" ({r['detail']})" if r["detail"] else ""))
    if r["automated"]:
        print("→ Tranche réservée aux appels et messages automatisés (plan, § 2.3.7). Ce n’est pas une preuve d’arnaque.")
    if r["status"] == "incomplete" and r["expectedLength"]:
        ligne("État", f"incomplet ({len(r['number'])} chiffres sur {r['expectedLength']})")
    if not r["label"] and r["possible"]:
        ligne("Possible", ", ".join(r["possible"]))
    ligne("Service", r["service"])
    ligne("Territoire", r["territory"] and r["territory"]["name"])
    ligne("Zone d’origine", r["zone"])
    ligne("Prix", r["price"])
    ligne("International", r["e164"])
    b = r.get("block")
    if b:
        taille = f"{b['size']:,}".replace(",", " ")
        ligne("Bloc", f"{b['prefix']} ({taille} numéro{'s' if b['size'] > 1 else ''}), attribué le {b['date']}")
        ligne("Attribué à", f"{b['operator']['name'] or 'nom absent'} (code {b['operator']['code']})")
        if r["kind"] == "long":
            print("Avec la portabilité, le numéro a pu partir chez un autre opérateur.")
    if r.get("frozen"):
        f = r["frozen"]
        ligne("Bloc gelé", f"{f['prefix']} : {f['type']}, demandes ouvertes le {f['opens']}")
    print(f"Arcep, fichiers du {meta['dataDate']}")
    return 0 if r["valid"] else 2


if __name__ == "__main__":
    sys.exit(main())
