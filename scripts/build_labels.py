#!/usr/bin/env python3
"""Pull official label sections from DailyMed via openFDA for important drugs.

Input : data/egyptian-drugs.csv (names grouped by therapeutic section)
Output: data/labels.json.b64  (gzip+base64 JSON) and data/labels-meta.json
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
    "adverse_reactions": "side",
    "drug_interactions": "inter",
}
MAXLEN = 3000
