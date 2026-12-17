"""numeros-fr : comprendre un numéro de téléphone français d'après le plan de numérotation de l'Arcep.

Sans dépendance, sans réseau : tout est calculé localement, le numéro ne quitte jamais la machine.
Même API et mêmes résultats que le paquet JavaScript (les deux lisent les mêmes fichiers de données).

    >>> from numeros_fr import lookup, is_automated, filters
    >>> lookup("01 63 00 12 34")["category"]
    'automated'
"""

from __future__ import annotations

import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

__version__ = "1.0.0"
__all__ = [
    "lookup", "is_automated", "format_number", "to_e164", "filters", "automated_prefixes",
    "FILTER_FORMATS", "meta", "categories", "territories", "operators",
]


def _data_dir() -> Path:
    here = Path(__file__).resolve().parent
    for candidate in (here / "data", here.parent.parent / "data"):  # paquet installé, ou dépôt cloné
        if (candidate / "plan.json").exists():
            return candidate
    raise FileNotFoundError("numeros-fr : fichiers de données introuvables (plan.json).")


@lru_cache(maxsize=None)
def _load(name: str) -> dict:
    return json.loads((_data_dir() / name).read_text(encoding="utf-8"))


_PLAN = _load("plan.json")
meta: dict = _load("meta.json")
categories: dict = _PLAN["categories"]
territories: dict = _PLAN["territories"]

_RULES = {rule[0]: {"category": rule[1], "territory": rule[2] if len(rule) > 2 else None} for rule in _PLAN["rules"]}
_EXTENDED = {"mobile-m2m", "fixed-m2m"}
_NOT_A_NUMBER = {"technical", "fiction", "reserved", "unassigned", "emergency-reserved", "carrier-prefix", "short-unknown"}
_DOM_CODES = ["590", "594", "596", "262"]
_KNOWN_CODES = ["33", "508", *_DOM_CODES]
_SEPARATORS = re.compile(r"[\s.\-/  ]")


def _read(value) -> dict:
    s = unicodedata.normalize("NFKC", "" if value is None else str(value)).strip()
    if not s:
        return {"state": "empty", "message": "Aucun numéro."}
    s = _SEPARATORS.sub("", s)
    s = re.sub(r"^(\+|00)33\(0\)", r"\g<1>33", s)
    s = s.replace("(", "").replace(")", "")
    if re.search(r"[^\d+]", s) or s.rfind("+") > 0:
        return {"state": "invalid", "message": "Seuls les chiffres sont acceptés, avec le + du début, des espaces, des points, des tirets ou des parenthèses."}
    note = None
    if s.startswith("00"):
        s = "+" + s[2:]
    if s.startswith("+"):
        r = s[1:]
        if len(r) < 3 and any(c.startswith(r) and c != r for c in _KNOWN_CODES):
            return {"state": "incomplete", "message": "Indicatif incomplet : +33, puis le numéro sans son 0."}
        if r.startswith("33"):
            rest = r[2:]
            if not rest:
                return {"state": "incomplete", "message": "Il manque le numéro après +33."}
            s = rest if rest.startswith("0") else "0" + rest
            note = "Lu comme un numéro français : +33 remplace le 0."
        elif r[:3] in _DOM_CODES:
            rest = r[3:]
            if not rest:
                return {"state": "incomplete", "message": "Il manque le numéro après l’indicatif."}
            s = "0" + rest
            note = f"Indicatif +{r[:3]} (outre-mer) : lu au format national."
        elif r.startswith("508"):
            return {"state": "foreign", "message": "Saint-Pierre-et-Miquelon : donnez le numéro au format national, à 10 chiffres commençant par 0."}
        else:
            return {"state": "foreign", "message": "Indicatif étranger : seul le plan de numérotation français est couvert."}
    elif re.fullmatch(r"33\d{9}", s):
        s = "0" + s[2:]
        note = "Onze chiffres commençant par 33 : lu comme +33."
    return {"state": "ok", "digits": s, "note": note}


def _rule_for(n: str):
    for length in range(min(len(n), 6), 1, -1):
        rule = _RULES.get(n[:length])
        if rule:
            return {**rule, "prefix": n[:length]}
    return None


def _possible_after(n: str, current) -> list:
    found = {rule["category"] for p, rule in _RULES.items() if len(p) > len(n) and p.startswith(n) and rule["category"] != current}
    return sorted(found)


def _group(n: str) -> str:
    if n[0] != "0":
        return f"{n[:3]} {n[3:]}" if len(n) == 6 else n
    return " ".join(n[i:i + 2] for i in range(0, len(n), 2))


def _base(value) -> dict:
    return {
        "input": "" if value is None else str(value), "valid": False, "status": None, "message": None, "note": None,
        "number": None, "e164": None, "formatted": None, "kind": None, "expectedLength": None,
        "category": None, "group": None, "label": None, "detail": None, "automated": False,
        "territory": None, "zone": None, "price": None, "display": None, "section": None, "text": None, "service": None,
        "possible": [],
    }


def _describe(r: dict, category: str) -> None:
    c = categories.get(category)
    if not c:
        return
    r.update({
        "category": category, "group": c["group"], "label": c["label"], "detail": c["detail"], "price": c["price"],
        "display": c["display"], "section": c["section"], "text": c["text"], "automated": category == "automated",
    })


def _analyse_long(r: dict, n: str) -> None:
    rule = _rule_for(n)
    category = rule["category"] if rule else "unassigned"
    territory = (rule and rule["territory"]) or ("N" if n.startswith("08") else "M")
    expected = (14 if territory == "M" else 13) if category in _EXTENDED else 10
    r["kind"] = "long"
    r["status"] = "incomplete" if len(n) < expected else "too-long" if len(n) > expected else "complete"
    r["expectedLength"] = expected
    r["possible"] = _possible_after(n, category) if len(n) < 6 else []
    if category == "unassigned" and r["possible"] and r["status"] == "incomplete":
        return
    _describe(r, category)
    if category not in _NOT_A_NUMBER:
        r["territory"] = {"code": territory, "name": territories.get(territory, territory)}
    z = int(n[1]) if len(n) > 1 and n[1].isdigit() else -1
    if territory == "M" and category == "fixed" and 1 <= z <= 5:
        r["zone"] = _PLAN["zones"][str(z)]
    cc = _PLAN["callingCodes"].get(territory)
    if r["status"] == "complete" and cc and category not in _NOT_A_NUMBER:
        r["e164"] = f"+{cc}{n[1:]}"
    if r["status"] == "too-long":
        r["message"] = f"Trop long : {len(n)} chiffres au lieu de {expected}."


def _analyse_short(r: dict, n: str) -> None:
    S = _PLAN["short"]
    v = int(n)
    category = None
    if n in S["emergency"]:
        category = "emergency"
    elif n in S["known"]:
        category = S["known"][n]
    elif n in S["lineServices"]:
        category = "line-service"
    else:
        for start, end, length, cat in S["ranges"]:
            if len(n) == length and start <= v <= end:
                category = cat
                break
    more = set()
    for u in [*S["emergency"], *S["known"].keys(), *S["lineServices"].keys()]:
        if len(u) > len(n) and u.startswith(n):
            more.add("emergency" if u in S["emergency"] else S["known"].get(u, "line-service"))
    for start, end, length, cat in S["ranges"]:
        if length <= len(n):
            continue
        lo, hi = v * 10 ** (length - len(n)), (v + 1) * 10 ** (length - len(n)) - 1
        if lo <= end and hi >= start:
            more.add(cat)
    r["kind"] = "short"
    r["possible"] = sorted(more)
    if category:
        r["status"] = "complete"
        _describe(r, category)
        if category == "line-service":
            r["service"] = S["lineServices"][n]
        r["territory"] = {"code": "N", "name": territories["N"]}
    elif r["possible"]:
        r["status"] = "incomplete"
    else:
        r["status"] = "invalid"
        _describe(r, "short-unknown")
        r["message"] = "Le plan de numérotation de l’Arcep ne prévoit pas ce numéro court."


# ---------- Blocs attribués (chargés à la première demande) ----------

def _iso(n: int) -> str:
    s = str(n)
    return f"{s[:4]}-{s[4:6]}-{s[6:8]}"


@lru_cache(maxsize=None)
def _family(f: str) -> tuple:
    B = _load("blocks.json")
    blocks = {}
    for row in B["blocks"].get(f, []):
        suffix, op, date, terr = row[:4]
        code, name = B["operators"][op]
        blocks[f + suffix] = {"prefix": f + suffix, "operator": {"code": code, "name": name}, "date": _iso(date),
                              "territory": B["territories"][terr], "length": row[4] if len(row) > 4 else 10}
    frozen = {f + s: {"prefix": f + s, "type": B["frozenTypes"][t], "opens": _iso(d)} for s, t, d in B["frozen"].get(f, [])}
    return blocks, frozen


def _containing(table: dict, n: str):
    for length in range(min(len(n), 8), 1, -1):
        b = table.get(n[:length])
        if b:
            return b
    return None


def _add_blocks(r: dict) -> None:
    r["block"] = None
    r["frozen"] = None
    n = r["number"]
    if not n:
        return
    B = _load("blocks.json")
    if r["kind"] == "long":
        blocks, frozen = _family(n[:2])
        b = _containing(blocks, n)
        if not b:
            r["frozen"] = _containing(frozen, n)
            return
        r["block"] = {"prefix": b["prefix"], "size": 10 ** (b["length"] - len(b["prefix"])), "operator": b["operator"],
                      "date": b["date"], "territory": b["territory"]}
        if b["length"] != r["expectedLength"]:
            r["expectedLength"] = b["length"]
            r["status"] = "incomplete" if len(n) < b["length"] else "too-long" if len(n) > b["length"] else "complete"
            r["message"] = f"Trop long : {len(n)} chiffres au lieu de {b['length']}." if r["status"] == "too-long" else None
        cc = r["territory"] and _PLAN["callingCodes"].get(r["territory"]["code"])
        r["e164"] = f"+{cc}{n[1:]}" if r["status"] == "complete" and cc else None
        r["valid"] = r["status"] == "complete" and r["territory"] is not None
    else:
        row = next((x for x in B["short"]["blocks"] if x[0] == n), None)
        if row:
            code, name = B["operators"][row[1]]
            r["block"] = {"prefix": n, "size": 1, "operator": {"code": code, "name": name}, "date": _iso(row[2]),
                          "territory": B["territories"][row[3]]}
        else:
            g = next((x for x in B["short"]["frozen"] if x[0] == n), None)
            if g:
                r["frozen"] = {"prefix": n, "type": B["frozenTypes"][g[1]], "opens": _iso(g[2])}


def lookup(value, operators: bool = True) -> dict:
    """Analyse un numéro français (« 01 63 00 12 34 », « +33163001234 », « 3179 »…).

    Avec operators=True (par défaut), ajoute « block » (opérateur attributaire du bloc, date) et « frozen ».
    L'opérateur du bloc n'est pas forcément l'opérateur actuel : un numéro peut avoir été porté ailleurs.
    """
    r = _base(value)
    s = _read(value)
    r["note"] = s.get("note")
    if s["state"] != "ok":
        r["status"], r["message"] = s["state"], s["message"]
        if operators:
            r["block"], r["frozen"] = None, None
        return r
    n = s["digits"]
    r["number"] = n
    r["formatted"] = _group(n)
    (_analyse_long if n[0] == "0" else _analyse_short)(r, n)
    r["valid"] = r["status"] == "complete" and r["category"] not in _NOT_A_NUMBER
    if operators:
        _add_blocks(r)
    return r


def is_automated(value) -> bool:
    """Vrai si le numéro est dans une tranche réservée aux appels et messages automatisés (plan, § 2.3.7)."""
    return lookup(value, operators=False)["automated"]


def format_number(value):
    """Numéro au format national groupé (« 01 63 00 12 34 »), ou None s'il est illisible."""
    return lookup(value, operators=False)["formatted"]


def to_e164(value):
    """Numéro au format E.164 (« +33163001234 »), ou None s'il est incomplet ou hors du plan."""
    return lookup(value)["e164"]


# ---------- Filtres anti-démarchage ----------

FILTER_FORMATS = ["list", "e164", "wildcard", "regex", "asterisk", "csv", "json"]


def automated_prefixes(territories_only=None) -> list:
    """Tranches réservées aux appels automatisés : [{prefix, e164, territory, territoryName}]."""
    out = [
        {"prefix": p, "e164": f"+{_PLAN['callingCodes'][t]}{p[1:]}", "territory": t, "territoryName": territories[t]}
        for p, c, *rest in _PLAN["rules"] for t in rest[:1]
        if c == "automated" and (not territories_only or t in territories_only)
    ]
    return sorted(out, key=lambda p: (p["territory"] != "M", p["territory"], p["prefix"]))


def filters(fmt: str = "list", territories_only=None) -> str:
    """Liste prête à coller (format : list, e164, wildcard, regex, asterisk, csv, json)."""
    items = automated_prefixes(territories_only)
    rest = lambda p: 10 - len(p["prefix"])  # noqa: E731
    if fmt == "list":
        return "\n".join(p["prefix"] for p in items)
    if fmt == "e164":
        return "\n".join(p["e164"] for p in items)
    if fmt == "wildcard":
        return "\n".join(f"{p['prefix']}*" for p in items)
    if fmt == "asterisk":
        return "\n".join(line for p in items for line in (f"_{p['prefix']}{'X' * rest(p)}", f"_{p['e164']}{'X' * rest(p)}"))
    if fmt == "csv":
        return "\n".join(["prefix;e164;territory;territory_name", *(f"{p['prefix']};{p['e164']};{p['territory']};{p['territoryName']}" for p in items)])
    if fmt == "json":
        return json.dumps(items, ensure_ascii=False, indent=2)
    if fmt == "regex":
        groups: dict = {}
        for p in items:
            cc = p["e164"][1:len(p["e164"]) - len(p["prefix"]) + 1]
            groups.setdefault((cc, rest(p)), []).append(p["prefix"][1:])
        parts = [f"(?:(?:\\+|00){cc}|0)(?:{'|'.join(v)})\\d{{{n}}}" for (cc, n), v in groups.items()]
        return f"^(?:{'|'.join(parts)})$"
    raise ValueError(f"Format inconnu : {fmt}. Formats : {', '.join(FILTER_FORMATS)}.")


def operators() -> list:
    """Opérateurs présents dans les fichiers de l'Arcep : [{code, name}], par ordre de code."""
    return [{"code": c, "name": n} for c, n in _load("blocks.json")["operators"]]
