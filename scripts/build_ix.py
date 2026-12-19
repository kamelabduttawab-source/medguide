#!/usr/bin/env python3
"""Build the full drug-interaction database from DDInter 2.0 open data.

Source: DDInter 2.0 (https://ddinter2.scbdd.com), CC BY-NC-SA 4.0.
Downloads the eight ATC-split CSVs, merges and de-duplicates them, maps drug
names to integer ids and writes a compact gzipped+base64 payload to
data/ix.json.b64 plus a plain-text licence note.
"""
import base64
import gzip
import json
import os
import sys
import urllib.request

BASE = "https://ddinter2.scbdd.com/static/media/download/ddinter_downloads_code_{}.csv"
CODES = ["A", "B", "D", "H", "L", "P", "R", "V"]
LEVEL = {"minor": 0, "moderate": 1, "major": 2, "unknown": 3}
OUT = "data/ix.json.b64"
META = "data/ix-meta.json"


def fetch(code):
    url = BASE.format(code)
    req = urllib.request.Request(url, headers={"User-Agent": "medguide-build/1.0"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read().decode("utf-8", "replace")


def main():
    pairs = {}
    names = {}
    next_id = 0

    def drug_id(name):
        nonlocal next_id
        key = name.strip()
        if not key:
            return None
        low = key.lower()
        if low not in names:
            names[low] = [next_id, key]
            next_id += 1
        return names[low][0]

    for code in CODES:
        try:
            text = fetch(code)
        except Exception as exc:
            print("download failed for %s: %s" % (code, exc), file=sys.stderr)
            continue
        lines = text.splitlines()
        if not lines:
            continue
        head = [h.strip().lower() for h in lines[0].split(",")]
        try:
            ia = head.index("drug_a")
            ib = head.index("drug_b")
            il = head.index("level")
        except ValueError:
            print("unexpected header in %s: %s" % (code, lines[0]), file=sys.stderr)
            continue
        kept = 0
        for line in lines[1:]:
            parts = line.split(",")
            if len(parts) <= max(ia, ib, il):
                continue
            a = drug_id(parts[ia])
            b = drug_id(parts[ib])
            lvl = LEVEL.get(parts[il].strip().lower(), 3)
            if a is None or b is None or a == b:
                continue
            key = (a, b) if a < b else (b, a)
            old = pairs.get(key)
            if old is None or lvl > old:
                pairs[key] = lvl
            kept += 1
        print("%s: %d rows" % (code, kept))

    if not pairs:
        print("no interaction data downloaded", file=sys.stderr)
        sys.exit(1)

    ordered = sorted(pairs.items())
    body = ";".join("%d,%d,%d" % (k[0], k[1], v) for k, v in ordered)
    payload = {
        "v": "ddinter2",
        "src": "DDInter 2.0",
        "lic": "CC BY-NC-SA 4.0",
        "n": len(ordered),
        "drugs": [names[k][1] for k in sorted(names, key=lambda x: names[x][0])],
        "ix": body,
    }
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    blob = base64.b64encode(gzip.compress(raw, 9)).decode("ascii")
    os.makedirs("data", exist_ok=True)
    with open(OUT, "w", encoding="ascii") as f:
        f.write(blob)
    with open(META, "w", encoding="utf-8") as f:
        json.dump(
            {
                "source": "DDInter 2.0",
                "url": "https://ddinter2.scbdd.com",
                "licence": "CC BY-NC-SA 4.0 (non-commercial, attribution required)",
                "drugs": len(names),
                "interactions": len(ordered),
                "bytes": len(blob),
            },
            f,
            ensure_ascii=False,
            indent=2,
        )
    print("drugs=%d pairs=%d b64=%d bytes" % (len(names), len(ordered), len(blob)))


if __name__ == "__main__":
    main()
