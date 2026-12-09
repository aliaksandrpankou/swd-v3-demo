# CLAUDE.md — SWD v3 prototype

Clickable prototype of SWD 2.0/v3 for the client (Pracownia Testów Psychologicznych i Pedagogicznych, Gdańsk).
It is shown to the client for feedback; the real app lives in `C:\dev\pracownia` (Next.js), requirements in `C:\kb\pracownia`.

## Rules
- Talk to the user in Russian, short and plain. UI texts are Polish. Code and comments English.
- UI = Tailwind 4 + shadcn/ui exactly as in the app: style `base-lyra`, Base UI primitives (not Radix), Phosphor icons.
  `src/components/ui/*` are copied 1:1 from `pracownia/components/ui` — do not edit them; compose them in feature code.
  Need a new primitive: copy it from the pracownia repo (or `npx shadcn@latest add <name>` there, then copy).
- Colours only through theme tokens in `src/index.css` (`--primary`, `--chart-1..5`, `--success`, `--warning`, `--info`, `--page`).
  No hard-coded hex colours in components. Hints are muted and turn `primary` on focus; never yellow hint boxes.
- No real persons' data. Examples are the client's reference cases with invented people.
- Norm tables and scoring (`src/data/tools/*.json` and `src/domain/**`, both synced from the app) must give 10/10 on the B3/6 cases
  (admin → B3/6 → Przypadki testowe → Uruchom wszystkie). Never change norm values to make something pass.
- No AI attribution in commits.

## Structure
- `src/App.tsx` — hash router (`#/`, `#/t/<tool>`, `#/t/<tool>/badanie`, `#/admin`, `#/admin/t/<tool>`, `#/admin/kody`), password gate.
- `src/lib/model.ts` — in-memory store (tools, versions, codes, examinations), formatting/validation (`parseNum`, `numError`).
- `src/lib/content.ts` — texts from the client specification.
- `src/portal/*` — diagnostician flow and result (charts, table, description).
- `src/admin/*` — tools list, builder (structure, field table, inspector, live preview, logic and tables, dictionary, report template, cases, versions with restore), codes and examinations. The builder reads the real definition (`defOf` in `model.ts`); a draft edits its own copy of the data.
- `src/proto/*` — prototype-only bar and password gate (`Gate.tsx` stores only a SHA-256 hash).

## Commands
`npm run dev` · `npm run typecheck` · `npm run build` (output `dist/`, base `./`, works under any Pages sub-path).
Before saying a change is done: typecheck + build pass, and walk the changed screen in the browser (1440 px and 375 px), check the console.

## Feedback already applied (workshop 07.12)
Per-tool stats instead of global widgets; drag reorder; status filters; test codes marked "testowy"; codes up to 4 000 000 with prefix + digits;
new version = draft, one active, archived versions can be viewed and restored; codes and examinations in one place with search across tools;
numbers incl. negatives, any minus sign, comma; error under the field with the valid range; light radio lists; screens named "Ekran";
results with candle charts (90/95), strong/weak marks, description, PDF/e-mail; logic file download/upload/compare.
