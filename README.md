# SWD v3 — prototyp (07.12.2026)

Statyczny prototyp: portal diagnosty (B3/6, DKCP) i panel administratora. Dane przykładowe, bez backendu; stan żyje w pamięci przeglądarki i znika po odświeżeniu.

- `index.html` — punkt wejścia (routing po `#/…`).
- `js/data.js` — definicja B3/6, tabele norm, 10 przypadków testowych, DKCP.
- `js/engine.js` — obliczenia B3/6 (ta sama logika co w aplikacji; 10/10 przypadków zgodnych).
- `js/core.js`, `portal.js`, `results.js`, `admin.js` — interfejs.

GitHub Pages: wgraj zawartość folderu do repozytorium, Settings → Pages → branch `main`, folder `/ (root)`.
