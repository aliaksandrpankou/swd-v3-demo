# SWD v3 — prototyp

Klikalny prototyp Systemu Wsparcia Diagnosty (Pracownia Testów Psychologicznych i Pedagogicznych): portal diagnosty (B3/6, DKCP) i panel administratora. Dane przykładowe, bez backendu — stan żyje w pamięci przeglądarki.

- Stos jak w aplikacji: React 19, Tailwind 4, shadcn/ui (styl `base-lyra`, Base UI, ikony Phosphor) — komponenty skopiowane 1:1 z `pracownia/components/ui`.
- Obliczenia B3/6 na prawdziwych tabelach norm klienta: 10/10 przypadków testowych zgodnych.
- Dostęp chroniony prostym hasłem (tylko przed przypadkowymi osobami — to nie jest zabezpieczenie danych).

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm run build      # -> dist/
npm run test       # przypadki testowe B3/6 10/10, DKCP 8/8
npm run e2e        # test dymny Playwright na dist/ (najpierw build; hasło: E2E_PASSWORD)
```

Publikacja: push do `master` → GitHub Actions buduje i publikuje na GitHub Pages
(jednorazowo: Settings → Pages → Source: „GitHub Actions”).
