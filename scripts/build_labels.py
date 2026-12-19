#!/usr/bin/env python3
"""Pull official label sections from DailyMed via openFDA for the top drugs.

Input : data/egyptian-drugs.csv (names ranked by how many Egyptian products use them)
Output: data/labels.json.b64  (gzip+base64 JSON) and data/labels-meta.json

Only the label's own text is stored, section by section, with the effective
date and set id so the app can show "source: DailyMed, updated <date>".
Nothing is generated or rewritten.
"""
import base64
import collections
import csv
import gzip
import json
import os
import re
import time
import urllib.parse
import urllib.request

API = "https://api.fda.gov/drug/label.json"
FIELDS = {
    "dosage_and_administration": "dose",
    "dosage_forms_and_strengths": "forms",
    "use_in_specific_populations": "pop",
    "geriatric_use": "ger",
    "pediatric_use": "ped",
    "pregnancy": "preg",
    "nursing_mothers": "lac",
    "boxed_warning": "box",
    "contraindications": "ci",
    "warnings_and_cautions": "warn",
}
MAXLEN = 3000


def query_any(term):
    for field in ("openfda.generic_name", "openfda.substance_name"):
        try:
            params = {"search": '%s:"%s"' % (field, term), "limit": 1}
            url = API + "?" + urllib.parse.urlencode(params)
            req = urllib.request.Request(url, headers={"User-Agent": "medguide-build/1.0"})
            with urllib.request.urlopen(req, timeout=60) as r:
                data = json.loads(r.read().decode("utf-8"))
            if data.get("results"):
                return data["results"][0]
        except urllib.error.HTTPError as e:
            if e.code == 404:
                continue
            raise
    return None


def clean(text):
    text = " ".join(str(text).split())
    return text[:MAXLEN]


def top_names(limit=1000):
    """Rank single-ingredient names by how many Egyptian products carry them."""
    cnt = collections.Counter()
    with open("data/egyptian-drugs.csv", encoding="utf-8", errors="replace") as f:
        for row in csv.DictReader(f):
            sci = (row.get("scientific_name") or "").strip()
            if not sci or "+" in sci:
                continue
            if not re.match(r"^[A-Za-z][A-Za-z0-9 ()\-\./,]*$", sci):
                continue
            if len(sci) < 3 or len(sci) > 48:
                continue
            cnt[sci.upper()] += 1
    out = []
    for key, _c in cnt.most_common(limit):
        out.append(key if "(" in key else key.title())
    return out


def main():
    names = top_names(1000)
    print("names=%d" % len(names), flush=True)
    out = {}
    missing = []
    for i, name in enumerate(names):
        base = name.split("(")[0].strip().lower()
        alias = ""
        if "(" in name and name.endswith(")"):
            alias = name[name.index("(") + 1:-1].strip().lower()
        rec = query_any(base) or (query_any(alias) if alias else None)
        if not rec:
            missing.append(name)
            continue
        entry = {}
        for src, key in FIELDS.items():
            v = rec.get(src)
            if v:
                entry[key] = clean(v[0] if isinstance(v, list) else v)
        ef = rec.get("effective_time")
        if ef and len(ef) >= 8:
            entry["t"] = "%s-%s-%s" % (ef[0:4], ef[4:6], ef[6:8])
        sid = rec.get("set_id")
        if sid:
            entry["sid"] = sid
        gn = (rec.get("openfda") or {}).get("generic_name")
        if gn:
            entry["gn"] = gn[0]
        if entry:
            out[name] = entry
        time.sleep(0.25)
        if i % 100 == 0:
            print("  %d/%d" % (i, len(names)), flush=True)

    payload = {"v": 1, "src": "DailyMed (openFDA)", "n": len(out), "map": out}
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    blob = base64.b64encode(gzip.compress(raw, 9)).decode("ascii")
    os.makedirs("data", exist_ok=True)
    with open("data/labels.json.b64", "w", encoding="ascii") as f:
        f.write(blob)
    with open("data/labels-meta.json", "w", encoding="utf-8") as f:
        json.dump(
            {
                "source": "DailyMed (openFDA drug label API)",
                "wanted": len(names),
                "found": len(out),
                "missing": len(missing),
                "bytes": len(blob),
                "missing_sample": missing[:40],
            },
            f,
            ensure_ascii=False,
            indent=2,
        )
    print("found=%d missing=%d b64=%d" % (len(out), len(missing), len(blob)))


if __name__ == "__main__":
    main()
