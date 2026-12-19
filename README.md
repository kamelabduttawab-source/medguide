# MedGuide

Offline-first medical reference app for the medical sector (pharmacy first, then nursing, medicine, dentistry).
Plain web app (PWA) — works offline, installs to the phone home screen, no build step needed.

## MVP (v0.1) — Pharmacy: Drugs

- Common drugs, embedded offline (`data/drugs.json`)
- Search by generic name and brand names
- Category browser (analgesics, antibiotics, cardiovascular, diabetes, GI, ...)
- Drug page: generic name, common brand names, category, simple use, simple warnings, external link (DailyMed search)
- Drug interaction check for two drugs (`data/interactions.json`, curated pairs, with severity and source)
- English + Arabic UI (RTL), light/dark
- Disclaimer screen on first launch

## Run locally

```
python3 -m http.server 8080
# open http://localhost:8080
```

(Needs a local server, not file://, because the data is loaded with fetch.)

## Deploy (GitHub Pages)

1. Repo Settings → Pages → Source: Deploy from a branch → main / (root)
2. Open `https://<user>.github.io/medguide/`
3. On Android: Chrome menu → Add to Home screen / Install app

## Make an APK

Use [PWABuilder](https://www.pwabuilder.com/) on the GitHub Pages URL → Android → download the package.
Or wrap with Capacitor (`npx cap init` + `npx cap add android`, then build in Android Studio).

## Data & sources

- Drug info is simplified for lay readers and for study only.
- External links go to DailyMed (US National Library of Medicine) label search.
- Interaction pairs are a curated seed list based on standard interaction references (Lexicomp-style severity model: contraindicated / major / moderate / minor). They are **not** a complete clinical interaction database.
- This app is **not** a substitute for a doctor or pharmacist.

## Structure

```
index.html             app shell
css/styles.css         styles (light/dark)
js/app.js              logic: search, categories, drug page, interaction check, i18n
data/drugs.json        drugs (human-readable source)
data/drugs.json.b64    same data, gzip+base64 for the app to load
data/interactions.json interaction pairs
manifest.webmanifest   PWA manifest
sw.js                  service worker (offline cache)
icons/                 app icons
docs/ROADMAP.md        next phases
```
