#!/usr/bin/env python3
"""Pull official label sections from DailyMed via openFDA for important drugs."""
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
    "indications_and_usage": "use",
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
    "adverse_reactions": "side",
    "drug_interactions": "inter",
}
FOOD_WORDS = ("food", "meal", "empty stomach", "fasting", "with water", "before breakfast")
HEAD_RE = re.compile(r"^\d+(?:\.\d+)*\s+[A-Z][A-Z ,&()/.\-]{4,}\s+")
BOILER = ("the following", "because clinical trials", "adverse reactions", "in clinical trials",
          "the most common", "the safety", "section", "see boxed warning")
SYNONYMS = {
    "salbutamol": "albuterol", "cefalexin": "cephalexin", "cefradine": "cephradine",
    "paracetamol": "acetaminophen", "acetylsalicylic acid": "aspirin", "frusemide": "furosemide",
    "ciclosporin": "cyclosporine", "adrenaline": "epinephrine", "noradrenaline": "norepinephrine",
    "pethidine": "meperidine", "rifampicin": "rifampin", "phenobarbitone": "phenobarbital",
    "amoxycillin": "amoxicillin", "co-trimoxazole": "sulfamethoxazole", "glibenclamide": "glyburide",
    "indometacin": "indomethacin", "hyoscine": "scopolamine", "oestradiol": "estradiol",
    "norethisterone": "norethindrone", "hydroxycarbamide": "hydroxyurea", "mesalazine": "mesalamine",
    "suxamethonium": "succinylcholine", "beclometasone": "beclomethasone",
    "chlorphenamine": "chlorpheniramine", "lignocaine": "lidocaine", "benzylpenicillin": "penicillin g",
    "phenoxymethylpenicillin": "penicillin v", "sodium valproate": "valproic acid",
    "valproate": "valproic acid", "ethinylestradiol": "ethinyl estradiol",
    "glyceryl trinitrate": "nitroglycerin", "chlortalidone": "chlorthalidone",
    "colestyramine": "cholestyramine", "aluminium hydroxide": "aluminum hydroxide",
    "povidone- iodine": "povidone-iodine", "povidone iodine": "povidone-iodine",
}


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
    return " ".join(str(text).split())[:3000]


def strip_head(text):
    return HEAD_RE.sub("", text.strip(), count=1).strip()


def sentences(text):
    return [p.strip() for p in re.split(r"(?<=[.!?])\s+", text.strip()) if p.strip()]


def short_dose(text):
    if not text:
        return ""
    text = strip_head(text)
    out = ""
    for sent in sentences(text):
        if len(out) + len(sent) > 240 and out:
            break
        out = (out + " " + sent).strip()
        if len(out) >= 120:
            break
    return out[:300]


def food_note(text):
    if not text:
        return ""
    for sent in sentences(text):
        if any(w in sent.lower() for w in FOOD_WORDS):
            return sent[:240]
    return ""


def strengths(text):
    if not text:
        return ""
    seen, out = set(), []
    for m in re.finditer(r"\d+(?:\.\d+)?\s?(?:mg|mcg|g|ml|%)", text, re.I):
        raw = " ".join(m.group(0).split()).upper()
        raw = re.sub(r"(\d)([A-Z%])", r"\1 \2", raw)
        key = raw.replace(" ", "")
        if key not in seen:
            seen.add(key)
            out.append(raw)
        if len(out) >= 12:
            break
    return ", ".join(out)


def top_uses(text):
    if not text:
        return ""
    body = strip_head(text)[:600]
    parts = [x.strip(" .:-") for x in body.split(";")]
    if len(parts) < 2:
        parts = sentences(body)
    out = []
    for x in parts:
        x = x.strip(" .:-")
        if len(x) < 4:
            continue
        if len(x) > 70:
            x = x[:70].rsplit(" ", 1)[0]
        out.append(x)
        if len(out) >= 4:
            break
    return "; ".join(out)


def short_side(text):
    if not text:
        return ""
    body = strip_head(text)
    buf, count = "", 0
    for sent in sentences(body):
        if count == 0 and sent.lower().startswith(BOILER):
            continue
        buf = (buf + " " + sent).strip()
        count += 1
        if len(buf) >= 120 or count >= 3:
            break
    return (buf or body)[:300]


SECTIONS = [
    ("anti-infective", ["ANTIBIOTIC", "PENICILLIN", "CEPHALOSPORIN", "MACROLIDE", "QUINOLONE",
                        "TETRACYCLINE", "AMINOGLYCOSIDE", "ANTIFUNGAL", "ANTI-VIRAL", "ANTIVIRAL",
                        "ANTIPROTOZOAL", "ANTI-PROTOZOAL", "ANTI-HELMINTIC", "ANTHELMINTIC",
                        "ANTIMYCOBACTERIAL", "TUBERCUL", "ANTIMALARIAL", "MALARIA", "ANTIPARASITIC",
                        "SULFONAMIDE", "ANTISEPTIC", "ANTI-INFECTIVE"]),
    ("cardiovascular", ["ANTI-HYPERTENSIVE", "ANTIHYPERTENSIVE", "ANTI-ARRHYTHMIC", "ANTIARRHYTHMIC",
                        "ANTI-ANGINAL", "ANTI-ISCHEMIC", "ANGIOTENSIN", "BETA BLOCKER", "CALCIUM CHANNEL",
                        "ACE INHIBITOR", "DIURETIC", "ANTICOAGULANT", "ANTIPLATELET", "THROMBO",
                        "ANTIHYPERLIPIDEMIC", "LIPID", "STATIN", "HAEMATINIC", "HEMATINIC", "HEMOSTATIC",
                        "ANTI-ANAEMIC", "ANTIANEMIC", "BLOOD", "CHOLESTEROL", "VASODILATOR", "CARDIAC"]),
    ("cns-pain", ["PSYCHIATRIC", "ANTI-EPILEPTIC", "ANTIEPILEPTIC", "ANTI-PARKINSON", "ANTIPARKINSON",
                  "ANTI-MIGRAINE", "ANTIMIGRAINE", "ANTIDEPRESSANT", "ANXIOLYTIC", "SEDATIVE", "HYPNOTIC",
                  "ANTIPSYCHOTIC", "NEURO", "ANALGESIC", "OPIOID", "ANAESTHETIC", "ANESTHETIC",
                  "MUSCLE RELAXANT", "ADHD", "NOOTROPIC", "ANTIVERTIGO"]),
    ("endocrine-metabolic", ["ANTI-DIABETIC", "ANTIDIABETIC", "INSULIN", "THYROID", "CORTICOSTEROID",
                             "GLUCOCORTICOID", "HORMONE", "OSTEOPOROSIS", "BONE", "CORTISONE",
                             "GROWTH HORMONE", "WEIGHT LOSS", "OBESITY"]),
    ("gastrointestinal", ["PEPTIC ULCER", "LAXATIVE", "ANTIEMETIC", "ANTIDIARRHEAL", "ANTIDIARRHOEAL",
                          "ANTISPASMODIC", "DIGESTIVE", "LIVER", "ANTACID", "GASTRO", "HEPAT",
                          "INFLAMMATORY BOWEL", "PROBIOTIC", "APPETITE"]),
    ("respiratory-allergy", ["BRONCHODILATOR", "COUGH", "COLD PRODUCTS", "ANTI-HISTAMINE", "ANTIHISTAMINE",
                             "ANTI-ALLERGIC", "ANTIALlERGIC", "NASAL", "RESPIRATORY", "LEUKOTRIENE",
                             "EXPECTORANT", "MUCOLYTIC"]),
    ("dermatology", ["ANTI-ACNE", "ANTIACNE", "PSORIASIS", "ECZEMA", "SCABICID", "ANTI-SCABIES",
                     "SKIN CARE.ANTI", "TOPICAL CORTICOID", "ANTIFUNGAL", "KERATOLYTIC", "VITILIGO"]),
    ("musculoskeletal", ["NSAID", "ANTI-RHEUMATIC", "ANTIRHEUMATIC", "GOUT", "RHEUMATOID",
                         "ANTI-INFLAMMATORY", "MASSAGE"]),
    ("urology-kidney", ["URINARY", "PROSTATE", "UROLOG", "KIDNEY", "NEPHRO", "ERECTILE",
                        "BENIGN PROSTATIC"]),
    ("eye-ent", ["EYE", "EAR", "OPHTHALM", "OTIC", "OTOLOG"]),
    ("oncology-immunology", ["ANTINEOPLASTIC", "IMMUNOSUPPRESSANT", "IMMUNOSUPPRESSIVE", "IMMUNOTHERAPY",
                             "IMMUNOGLOBULIN", "CYTOTOXIC", "VACCINE", "IMMUNE", "ALLERGEN"]),
    ("vitamins-minerals", ["MULTIVITAMIN", "MULTI-VITAMIN", "VITAMIN", "IRON SUPPLEMENT", "CALCIUM",
                           "MINERAL", "FOLIC", "ELECTROLYTE", "SUPPLEMENT"]),
    ("obstetrics-gynecology", ["VAGINAL", "CONTRACEPTIVE", "UTERINE", "MENSTRUAL", "UTERO", "TOCOLYTIC"]),
]
NON_DRUG = ["MILK", "FORMULA", "CANDY", "CHOCOLATE", "TEA ", "JUICE", "WATER", "HONEY", "SYRUP FOOD",
            "SOAP", "SHAMPOO", "CREAM BASE", "OIL ", "SALINE", "PLASMA SUB", "VACCINE", "SERUM"]
COSMETIC_ONLY = ["SKIN CARE", "HAIR CARE", "SUN BLOCK", "SUNSCREEN", "SOAP", "MOISTUR", "WHITENING",
                 "MAKEUP", "COSMETIC", "PERFUME", "SHAMPOO", "NAIL", "DEODORANT", "LUBRICANT"]


def section_of(cls):
    up = cls.upper()
    for name, keys in SECTIONS:
        for k in keys:
            if k in up:
                return name
    return None


def select_names(limit=1000):
    sections = collections.defaultdict(collections.Counter)
    with open("data/egyptian-drugs.csv", encoding="utf-8", errors="replace") as f:
        for row in csv.DictReader(f):
            sci = (row.get("scientific_name") or "").strip()
            if not sci or "+" in sci:
                continue
            if not re.match(r"^[A-Za-z][A-Za-z0-9 ()\-.,/]*$", sci):
                continue
            if len(sci) < 3 or len(sci) > 48:
                continue
            if any(w in sci.upper() for w in NON_DRUG):
                continue
            cls = (row.get("drug_class") or "").upper()
            if any(c in cls for c in COSMETIC_ONLY) and not section_of(cls):
                continue
            sec = section_of(cls)
            if not sec:
                continue
            sections[sec][sci.upper()] += 1
    queues = {sec: [n for n, _c in cnt.most_common()] for sec, cnt in sections.items()}
    sec_order = sorted(queues, key=lambda c: -len(queues[c]))
    out, seen = [], set()
    i = 0
    while len(out) < limit and any(len(queues[c]) > i for c in sec_order):
        for c in sec_order:
            if i < len(queues[c]) and len(out) < limit:
                name = queues[c][i]
                if name not in seen:
                    seen.add(name)
                    out.append(name)
        i += 1
    print("sections=%d names=%d" % (len(sec_order), len(out)), flush=True)
    return out


def main():
    names = select_names(1000)
    print("names=%d" % len(names), flush=True)
    out = {}
    missing = []
    for i, name in enumerate(names):
        base = name.split("(")[0].strip().lower()
        alias = ""
        if "(" in name and name.endswith(")"):
            alias = name[name.index("(") + 1:-1].strip().lower()
        rec = query_any(base)
        if not rec and base in SYNONYMS:
            rec = query_any(SYNONYMS[base])
        if not rec and alias:
            rec = query_any(alias)
            if not rec and alias in SYNONYMS:
                rec = query_any(SYNONYMS[alias])
        if not rec:
            missing.append(name)
            continue
        entry = {}
        for src, key in FIELDS.items():
            v = rec.get(src)
            if v:
                entry[key] = clean(v[0] if isinstance(v, list) else v)
        if entry.get("dose"):
            sd = short_dose(entry["dose"])
            if sd:
                entry["dose_short"] = sd
            fn = food_note(entry["dose"]) or food_note(entry.get("pop", ""))
            if fn:
                entry["food"] = fn
        if entry.get("forms"):
            st = strengths(entry["forms"])
            if st:
                entry["str"] = st
        if entry.get("side"):
            entry["side_short"] = short_side(entry["side"])
        ef = rec.get("effective_time")
        if ef and len(ef) >= 8:
            entry["t"] = "%s-%s-%s" % (ef[0:4], ef[4:6], ef[6:8])
        sid = rec.get("set_id")
        if sid:
            entry["sid"] = sid
        of = rec.get("openfda") or {}
        ph = of.get("pharm_class_epc") or of.get("pharm_class_moa") or of.get("pharm_class_cs")
        if ph:
            entry["ph"] = " ".join(str(ph[0]).split())[:120]
        if entry.get("use"):
            tu = top_uses(entry["use"])
            if tu:
                entry["uses"] = tu
        gn = of.get("generic_name")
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
        json.dump({"source": "DailyMed (openFDA drug label API)", "wanted": len(names), "found": len(out),
                   "missing": len(missing), "bytes": len(blob), "missing_sample": missing[:40]},
                  f, ensure_ascii=False, indent=2)
    print("found=%d missing=%d b64=%d" % (len(out), len(missing), len(blob)))


if __name__ == "__main__":
    main()
