import json
import re
import sys
import unittest
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / "python"))

import numeros_fr as nf  # noqa: E402

CASES = json.loads((RACINE / "tests" / "cases.json").read_text(encoding="utf-8"))


class Cas(unittest.TestCase):
    def test_cas_de_reference(self):
        for case in CASES:
            r = nf.lookup(case["input"])
            for k, v in case["expect"].items():
                got = (r["territory"] or {}).get("code") if k == "territory" else r[k]
                self.assertEqual(got, v, f"{case['input']!r} → {k}")

    def test_raccourcis(self):
        self.assertTrue(nf.is_automated("+33 1 63 00 12 34"))
        self.assertFalse(nf.is_automated("07 56 33 12 34"))
        self.assertEqual(nf.format_number("0756331234"), "07 56 33 12 34")
        self.assertEqual(nf.to_e164("07 56 33 12 34"), "+33756331234")

    def test_sans_operateurs(self):
        self.assertNotIn("block", nf.lookup("0612345678", operators=False))

    def test_filtres(self):
        self.assertEqual(nf.filters("list", ["M"]).split("\n")[:2], ["0162", "0163"])
        regex = re.compile(nf.filters("regex"))
        self.assertTrue(regex.match("+33163001234"))
        self.assertFalse(regex.match("0612345678"))
        with self.assertRaises(ValueError):
            nf.filters("nope")


if __name__ == "__main__":
    unittest.main()
