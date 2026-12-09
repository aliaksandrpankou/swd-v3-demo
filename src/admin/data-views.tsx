// Read-only views of a tool version's real data in the builder: the calculation chain and norm tables
// ("Logika i normy"), the report dictionary ("Słownik opisów"), the report template and recommendation
// rules ("Wynik i raport"). Everything is read from the version's definition, tables and dictionary.
import { useState, type ReactNode } from "react"
import { ArrowRightIcon, DownloadSimpleIcon, MagnifyingGlassIcon } from "@phosphor-icons/react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sel } from "@/components/sel"
import { DICTIONARY_HEADER } from "@/domain/report"
import { fmt } from "@/lib/model"
import type { ToolData } from "@/lib/tool-data"
import { dl, th } from "./Admin"
import { cn } from "cn"

/* eslint-disable @typescript-eslint/no-explicit-any */

/* ---------- CSV ---------- */
const cell = (v: unknown) => { const s = v == null ? "" : typeof v === "number" ? String(v).replace(".", ",") : String(v); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
/** A CSV for Excel with Polish settings: `;` between columns, decimal comma, UTF-8 with BOM. */
export const csv = (rows: unknown[][]) => "﻿" + rows.map((r) => r.map(cell).join(";")).join("\n")

/* ---------- labels ---------- */
const indicatorLabel = (def: any, key: string): string => def.calculation?.indicators?.find((i: any) => i.key === key)?.label ?? key
const groupText = (def: any, id: string) => { const g = def.ageGroups?.find((x: any) => x.id === id); return g ? `${g.from}–${g.to}` : id }
const plural = (n: number, one: string, few: string, many: string) => `${n} ${n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many}`

/* ---------- calculation chain ---------- */
const STEP_KINDS: Record<string, [string, string]> = {
  sum: ["Wyniki surowe", "suma pól formularza"],
  weightedSum: ["Suma ważona", "pola × wagi"],
  normLookup: ["Normy", "tabela norm → STEN"],
  composite: ["Sumy wskaźników", "skale i obszary: suma STEN"],
  stenLevel: ["Poziom", "STEN → opis poziomu"],
  confidenceInterval: ["Przedziały ufności", "90% i 95%"],
  rangePhrase: ["Przedział → fraza", "wynik → tekst z tabeli"],
}
const stepInputs = (s: any): string => {
  if (s.fields) return s.fields.join(" + ")
  if (s.terms) return s.terms.map((t: any) => `${fmt(t.weight)}×${t.field}`).join(" + ")
  if (s.inputs) return s.inputs.map((i: any) => (i.weight === 1 ? i.indicator : `${fmt(i.weight)}×${i.indicator}`)).join(" + ")
  return [s.input, s.table && `tabela ${s.table}`].filter(Boolean).join(" · ")
}

/** The steps of `definition.calculation.steps`, grouped by kind in the order the calculation meets them. */
export function CalcChain({ def }: { def: any }) {
  const steps: any[] = def.calculation?.steps ?? []
  const groups: { kind: string; steps: any[] }[] = []
  for (const s of steps) { const g = groups.find((x) => x.kind === s.kind); if (g) g.steps.push(s); else groups.push({ kind: s.kind, steps: [s] }) }
  if (!groups.length) return <p className="text-xs text-muted-foreground">Ta wersja nie ma jeszcze kroków obliczeń.</p>
  return (
    <>
      <div className="flex flex-wrap items-stretch gap-2">
        {groups.map((g, i) => {
          const [title, sub] = STEP_KINDS[g.kind] ?? [g.kind, ""], tables = new Set(g.steps.map((s) => s.table).filter(Boolean))
          return (
            <div key={g.kind} className="contents">
              <div className="min-w-36 flex-1 border border-t-[3px] bg-background px-3 py-2.5" style={{ borderTopColor: `var(--chart-${(i % 5) + 1})` }}>
                <b className="text-xs">{title}</b>
                <div className="text-[11px] text-muted-foreground">{sub}</div>
                <div className="mt-1 text-[11px]">{plural(g.steps.length, "krok", "kroki", "kroków")}{tables.size > 0 && ` · ${plural(tables.size, "tabela", "tabele", "tabel")}`}</div>
                <div className="truncate font-mono text-[10.5px] text-muted-foreground" title={g.steps.map((s) => s.output).join(", ")}>{g.steps.slice(0, 3).map((s) => s.output).join(", ")}{g.steps.length > 3 && ", …"}</div>
              </div>
              {i < groups.length - 1 && <ArrowRightIcon className="self-center text-muted-foreground" />}
            </div>
          )
        })}
      </div>
      <details className="group mt-3 text-xs">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Wszystkie kroki ({steps.length})</summary>
        <div className="mt-2 max-h-96 overflow-auto ring-1 ring-border">
          <Table><TableHeader className="sticky top-0 bg-background"><TableRow><TableHead className={cn(th, "w-10")}>Nr</TableHead><TableHead className={th}>Wynik</TableHead><TableHead className={th}>Rodzaj</TableHead><TableHead className={th}>Dane wejściowe</TableHead></TableRow></TableHeader>
            <TableBody>{steps.map((s, i) => (
              <TableRow key={s.output}><TableCell className="text-muted-foreground">{i + 1}</TableCell>
                <TableCell className="whitespace-normal"><span className="font-mono">{s.output}</span><span className="block text-[11px] text-muted-foreground">{indicatorLabel(def, s.output)}</span></TableCell>
                <TableCell>{STEP_KINDS[s.kind]?.[0] ?? s.kind}</TableCell>
                <TableCell className="font-mono text-[11px] whitespace-normal">{stepInputs(s)}</TableCell></TableRow>
            ))}</TableBody></Table>
        </div>
      </details>
    </>
  )
}

/* ---------- tables ---------- */
type TableInfo = { key: string; kind: "norm" | "interval" | "phrase"; label: string; groups: string[]; rows: number }
const KIND_LABEL = { norm: "Normy", interval: "Przedziały ufności", phrase: "Frazy" } as const
const normGroup = (r: any) => Object.values(r.key ?? {}).join(" · ")
const unique = (xs: string[]) => [...new Set(xs)]

/** The tables of `tables.norm` / `tables.interval` / `tables.phrase`, with their groups and rows. */
export function tablesOf(def: any, data: ToolData): TableInfo[] {
  const t: any = data.tables, steps: any[] = def.calculation?.steps ?? []
  const usedBy = (key: string) => steps.find((s) => s.table === key)
  const norm = Object.entries(t.norm ?? {}).map(([key, v]: any) => {
    const s = usedBy(key)
    return { key, kind: "norm" as const, label: s ? indicatorLabel(def, s.output) : "", groups: unique(v.rows.map(normGroup)), rows: v.rows.length }
  })
  const interval = Object.entries(t.interval ?? {}).map(([key, v]: any) => ({ key, kind: "interval" as const, label: `${plural(unique(v.rows.map((r: any) => r.scale)).length, "skala", "skale", "skal")}: szerokość 90% i 95%`, groups: unique(v.rows.map((r: any) => r.ageGroup)), rows: v.rows.length }))
  const phrase = Object.entries(t.phrase ?? {}).map(([key, v]: any) => { const s = usedBy(key); return { key, kind: "phrase" as const, label: s ? `${s.input} → ${indicatorLabel(def, s.output)}` : "", groups: [], rows: v.ranges.length } })
  return [...norm, ...interval, ...phrase]
}

function tableCsv(t: any, info: TableInfo): string {
  if (info.kind === "phrase") return csv([["od", "do", "fraza"], ...t.ranges.map((r: any) => [r.from, r.to, r.phrase])])
  if (info.kind === "interval") return csv([["skala", "grupa", "90", "95"], ...t.rows.map((r: any) => [r.scale, r.ageGroup, r.widths["90"], r.widths["95"]])])
  const cols = unique(t.rows.flatMap((r: any) => Object.keys(r.values)))
  return csv([[...t.keyColumns, "wynik", ...cols], ...t.rows.map((r: any) => [...t.keyColumns.map((k: string) => r.key[k]), r.score, ...cols.map((c) => r.values[c])])])
}
const rawTable = (data: ToolData, info: TableInfo): any => (data.tables as any)[info.kind][info.key]

const SHOWN = 20
/** The list of tables, then the first rows of the chosen table and group. */
export function NormTables({ def, data, version }: { def: any; data: ToolData; version: number }) {
  const list = tablesOf(def, data)
  const [sel, setSel] = useState<string | null>(null), [grp, setGrp] = useState<string | null>(null)
  if (!list.length) return <p className="text-xs text-muted-foreground">Ta wersja nie ma tabel.</p>
  const info = list.find((x) => x.key === sel) ?? list[0], g = info.groups.includes(grp ?? "") ? grp! : info.groups[0]
  const t = rawTable(data, info)
  const counts = (["norm", "interval", "phrase"] as const).map((k) => [k, list.filter((x) => x.kind === k).length] as const).filter(([, n]) => n)
  let head: string[] = [], rows: ReactNode[][] = [], total = 0
  if (info.kind === "norm") {
    const cols = unique(t.rows.flatMap((r: any) => Object.keys(r.values))), all = t.rows.filter((r: any) => normGroup(r) === g)
    head = ["Wynik surowy", ...cols.map((c) => c.toUpperCase())]; total = all.length
    rows = all.slice(0, SHOWN).map((r: any) => [fmt(r.score), ...cols.map((c) => fmt(r.values[c]))])
  } else if (info.kind === "interval") {
    const all = t.rows.filter((r: any) => r.ageGroup === g)
    head = ["Skala", "90%", "95%"]; total = all.length
    rows = all.slice(0, SHOWN).map((r: any) => [r.scale, fmt(r.widths["90"]), fmt(r.widths["95"])])
  } else {
    head = ["Od", "Do", "Fraza"]; total = t.ranges.length
    rows = t.ranges.slice(0, SHOWN).map((r: any) => [fmt(r.from), fmt(r.to), r.phrase])
  }
  const groupItems = info.groups.map((x) => [x, def.ageGroups?.some((a: any) => a.id === x) ? `wiek ${groupText(def, x)}` : x] as [string, string])
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div>
        <p className="mb-2 flex flex-wrap gap-1 text-xs">{counts.map(([k, n]) => <Badge key={k} variant="secondary">{KIND_LABEL[k]}: {n}</Badge>)}</p>
        <div className="max-h-[28rem] overflow-auto ring-1 ring-border">
          <Table><TableHeader className="sticky top-0 bg-background"><TableRow><TableHead className={th}>Tabela</TableHead><TableHead className={th}>Zastosowanie</TableHead><TableHead className={cn(th, "text-right")}>Grupy</TableHead><TableHead className={cn(th, "text-right")}>Wiersze</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>{list.map((x) => (
              <TableRow key={x.key} data-state={x === info ? "selected" : undefined} onClick={() => { setSel(x.key); setGrp(null) }} className={cn("cursor-pointer", x === info && "bg-primary/5 shadow-[inset_3px_0_0_var(--primary)]")}>
                <TableCell className="font-semibold">{x.key}<span className="block text-[10.5px] font-normal text-muted-foreground">{KIND_LABEL[x.kind]}</span></TableCell>
                <TableCell className="max-w-48 text-[11px] whitespace-normal text-muted-foreground">{x.label}</TableCell>
                <TableCell className="text-right">{x.groups.length || "–"}</TableCell><TableCell className="text-right">{x.rows}</TableCell>
                <TableCell className="text-right"><Button size="icon-xs" variant="ghost" aria-label={`Pobierz ${x.key} (CSV)`} onClick={(e) => { e.stopPropagation(); dl(`${x.key}-v${version}.csv`, tableCsv(rawTable(data, x), x), "text/csv") }}><DownloadSimpleIcon /></Button></TableCell>
              </TableRow>
            ))}</TableBody></Table>
        </div>
      </div>
      <div className="min-w-0">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <b className="text-sm">{info.key}</b>
          {groupItems.length > 0 && <Sel label="Grupa" className="h-7 w-44" value={g} items={groupItems} onChange={setGrp} />}
          <span className="flex-1" />
          <Button size="sm" variant="outline" onClick={() => dl(`${info.key}-v${version}.csv`, tableCsv(t, info), "text/csv")}><DownloadSimpleIcon data-icon="inline-start" />CSV</Button>
        </div>
        <div className="overflow-x-auto ring-1 ring-border">
          <Table><TableHeader><TableRow>{head.map((h, i) => <TableHead key={h} className={cn(th, i > 0 && info.kind !== "phrase" && "text-right", info.kind === "phrase" && i < 2 && "w-14 text-right")}>{h}</TableHead>)}</TableRow></TableHeader>
            <TableBody>{rows.map((r, i) => <TableRow key={i}>{r.map((c, j) => <TableCell key={j} className={cn("font-mono", info.kind === "phrase" ? (j < 2 ? "text-right" : "font-sans whitespace-normal") : j > 0 || info.kind === "norm" ? "text-right" : "font-sans whitespace-normal")}>{c}</TableCell>)}</TableRow>)}</TableBody></Table>
        </div>
        <p className="mt-1.5 text-[11px] text-muted-foreground">{total > SHOWN ? `Pierwsze ${SHOWN} z ${total} wierszy` : `${plural(total, "wiersz", "wiersze", "wierszy")}`}{info.groups.length > 0 && ` · grupa ${groupItems.find(([x]) => x === g)?.[1] ?? g}`}. Cała tabela: CSV.</p>
      </div>
    </div>
  )
}

/* ---------- dictionary ---------- */
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l")

/** The report dictionary: key, text for a girl and for a boy; search across keys and texts. Read only. */
export function DictionaryTable({ data, version }: { data: ToolData; version: number }) {
  const [q, setQ] = useState("")
  const entries = Object.entries(data.dictionary), nq = norm(q.trim())
  const shown = nq ? entries.filter(([k, v]) => norm(k).includes(nq) || norm(v.female).includes(nq) || norm(v.male).includes(nq)) : entries
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-sm"><MagnifyingGlassIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" /><Input type="search" aria-label="Szukaj w słowniku" placeholder="Szukaj po kluczu lub tekście" value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" /></div>
        <span className="text-xs text-muted-foreground" aria-live="polite">{nq ? `${shown.length} z ${entries.length} wpisów` : plural(entries.length, "wpis", "wpisy", "wpisów")}</span>
        <span className="flex-1" />
        <Button size="sm" variant="outline" disabled={!entries.length} onClick={() => dl(`slownik-${data.slug}-v${version}.csv`, csv([[...DICTIONARY_HEADER], ...entries.map(([k, v]) => [k, v.female, v.male])]), "text/csv")}><DownloadSimpleIcon data-icon="inline-start" />Pobierz CSV</Button>
      </div>
      <div className="max-h-[70vh] overflow-auto ring-1 ring-border">
        <Table className="table-fixed"><TableHeader className="sticky top-0 z-10 bg-background"><TableRow><TableHead className={cn(th, "w-[30%]")}>Klucz</TableHead><TableHead className={th}>Dziewczynka</TableHead><TableHead className={th}>Chłopiec</TableHead></TableRow></TableHeader>
          <TableBody>
            {shown.map(([k, v]) => (
              <TableRow key={k} className="[&>td]:align-top">
                <TableCell className="font-mono text-[11px] break-words whitespace-normal">{k}</TableCell>
                {v.female === v.male
                  ? <TableCell colSpan={2} className="whitespace-pre-line">{v.female || <span className="text-muted-foreground">(pusty)</span>}<Badge variant="outline" className="ml-2 align-middle text-muted-foreground">wspólny</Badge></TableCell>
                  : <><TableCell className="whitespace-pre-line">{v.female || <span className="text-muted-foreground">(pusty)</span>}</TableCell><TableCell className="whitespace-pre-line">{v.male || <span className="text-muted-foreground">(pusty)</span>}</TableCell></>}
              </TableRow>
            ))}
            {!shown.length && <TableRow><TableCell colSpan={3} className="py-8 text-center text-muted-foreground">{entries.length ? "Nic nie znaleziono." : "Ta wersja nie ma słownika."}</TableCell></TableRow>}
          </TableBody></Table>
      </div>
    </>
  )
}

/* ---------- report template and recommendations ---------- */
export function ReportTemplate({ def }: { def: any }) {
  const r = def.report ?? {}, texts: any[] = r.texts ?? []
  const pre = (t: string) => <pre className="max-h-80 overflow-auto bg-muted/40 p-3 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap ring-1 ring-border">{t}</pre>
  if (!r.template) return <p className="text-xs text-muted-foreground">Ta wersja nie ma szablonu raportu.</p>
  return (
    <div className="grid gap-4">
      <div className="grid gap-1.5">
        <span className="text-xs font-semibold">{r.templateFemale ? "Szablon: chłopiec" : "Szablon"}{r.bySex && <span className="font-normal text-muted-foreground"> · teksty ze słownika w wersji dla płci osoby badanej</span>}</span>
        {pre(r.template)}
      </div>
      {r.templateFemale && <div className="grid gap-1.5"><span className="text-xs font-semibold">Szablon: dziewczynka</span>{pre(r.templateFemale)}</div>}
      <p className="text-[11px] text-muted-foreground"><code>&lt;id&gt;</code> wstawia tekst ze słownika (z kropką: zdanie), <code>{"{?A}…{/A}"}</code> — fragment tylko, gdy odpowiedź A jest podana.</p>
      {texts.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Teksty szablonu ({texts.length})</summary>
          <div className="mt-2 max-h-80 overflow-auto ring-1 ring-border">
            <Table><TableHeader className="sticky top-0 bg-background"><TableRow><TableHead className={th}>W szablonie</TableHead><TableHead className={th}>Tekst ze słownika</TableHead><TableHead className={th}>Wiek</TableHead></TableRow></TableHeader>
              <TableBody>{texts.map((x) => (
                <TableRow key={x.id} className="align-top"><TableCell className="font-mono">&lt;{x.id}&gt;</TableCell>
                  <TableCell className="whitespace-normal">{x.key ? <><span className="font-mono">{x.key}</span> <span className="text-muted-foreground">(stały)</span></> : <><span className="font-mono">{x.keyPrefix}/1…10</span> <span className="text-muted-foreground">wg STEN: {indicatorLabel(def, x.indicator)}</span></>}</TableCell>
                  <TableCell className="whitespace-nowrap">{x.activeWhen ? groupRange(def, x.activeWhen.ageGroup) : "wszystkie"}</TableCell></TableRow>
              ))}</TableBody></Table>
          </div>
        </details>
      )}
    </div>
  )
}
export const groupRange = (def: any, ids: string[]) => { const gs = (def.ageGroups ?? []).filter((g: any) => ids.includes(g.id)); return gs.length ? `${gs[0].from}–${gs[gs.length - 1].to}` : ids.join(", ") }

export function RecommendationRules({ def }: { def: any }) {
  const rec = def.report?.recommendations
  if (!rec) return <p className="text-xs text-muted-foreground">Raport tego narzędzia nie ma zaleceń.</p>
  return (
    <div className="grid gap-3 text-xs leading-relaxed">
      <p>Nagłówek: <span className="font-mono">{rec.heading}</span>. Próg: STEN poniżej <b>{rec.threshold}</b> we wskaźnikach tabeli wyników.</p>
      <div>
        <b>1. Żaden wskaźnik nie jest poniżej progu</b> — po <b>{rec.perGroup}</b> zalecenia z każdej grupy ogólnej ({rec.selection === "perAccessCode" ? "wybór stały dla kodu dostępu" : "pierwsze z listy"}):
        <ul className="mt-1 ml-4 list-disc text-muted-foreground">{rec.general.map((g: string) => <li key={g} className="font-mono text-[11px]">{g}</li>)}</ul>
      </div>
      <div>
        <b>2. Wskaźniki poniżej progu</b> — każdy dodaje zalecenia <span className="font-mono">&lt;prefiks&gt;/&lt;STEN&gt;</span>, numerowane po kolei:
        <div className="mt-1 max-h-72 overflow-auto ring-1 ring-border">
          <Table><TableHeader className="sticky top-0 bg-background"><TableRow><TableHead className={th}>Wskaźnik</TableHead><TableHead className={th}>Klucze w słowniku</TableHead><TableHead className={th}>Wiek</TableHead></TableRow></TableHeader>
            <TableBody>{rec.byIndicator.map((x: any) => (
              <TableRow key={x.keyPrefix} className="align-top"><TableCell className="whitespace-normal">{indicatorLabel(def, x.indicator)}<span className="block font-mono text-[10.5px] text-muted-foreground">{x.indicator}</span></TableCell>
                <TableCell className="font-mono text-[11px] whitespace-normal">{x.keyPrefix}/…</TableCell><TableCell className="whitespace-nowrap">{x.activeWhen ? groupRange(def, x.activeWhen.ageGroup) : "wszystkie"}</TableCell></TableRow>
            ))}</TableBody></Table>
        </div>
      </div>
    </div>
  )
}
