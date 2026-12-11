import { useEffect, useState, type ReactNode } from "react"
import {
  ArrowArcLeftIcon, ArrowLeftIcon, CheckCircleIcon, ClipboardTextIcon, ClockCounterClockwiseIcon, DesktopIcon, DeviceMobileIcon, DotsSixVerticalIcon,
  DownloadSimpleIcon, EyeIcon, FileArrowUpIcon, InfoIcon, ListChecksIcon, PencilSimpleIcon, PlayIcon, PlusIcon, RocketLaunchIcon, SidebarSimpleIcon,
  TrashIcon, WarningCircleIcon, WarningIcon, ArchiveIcon, BookOpenTextIcon,
} from "@phosphor-icons/react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Kbd } from "@/components/ui/kbd"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { confirm } from "@/components/confirm"
import { Sel } from "@/components/sel"
import { MSG } from "@/lib/content"
import { caseResult } from "@/lib/b36"
import { SLUG_OF, type ToolData } from "@/lib/tool-data"
import { caseMeta, runCaseRows, type CasesRun } from "@/lib/case-runs"
import type { ReferenceCase } from "@/domain/cases"
import { peekToolData, useToolData } from "@/lib/use-tool-data"
import { EXAMS, FRAMES, TOOLS, activeVersion, bump, defOf, draftVersion, fmt, logEv, mkVersion, numError, nowHM, parseNum, plDate, slugify, todayISO, useStore, type Tool, type Version } from "@/lib/model"
import { ScalesChart } from "@/portal/Result"
import { MetricField, Hint, Err } from "@/portal/fields"
import { visible } from "@/portal/exam"
import { DkcpRows, ObsRows, ScoreRows } from "@/portal/rows"
import { answerStepsOf } from "@/domain/tool-definition"
import { CalcChain, DictionaryTable, NormTables, RecommendationRules, ReportTemplate, groupRange } from "./data-views"
import { th, testTool, dl } from "./Admin"
import { cn } from "cn"

/* eslint-disable @typescript-eslint/no-explicit-any */
export const BS = { key: "", node: "st:1", focus: 0, tab: "props", tree: true, right: true, dev: "desk", group: "g60-65", casesRun: null as any, cmpRun: null as any, ver: null as number | null, hist: [] as string[] }
const TYPES: Record<string, [string, string]> = { number: ["Liczba", "wynik, zakres, krok"], singleChoice: ["Jednokrotny wybór", "przyciski radiowe"], multiChoice: ["Wielokrotny wybór", "pola wyboru"], select: ["Lista rozwijana", "lista"], text: ["Krótki tekst", "odpowiedź tekstowa"], date: ["Data", "np. data badania"] }
const FORMATS: [string, string][] = [["1", "Liczby całkowite"], ["0.1", "1 miejsce po przecinku"], ["0.5", "Tylko ,0 lub ,5"]]
const ST: Record<string, string> = { Aktywna: "aktywna", Szkic: "szkic", Archiwalna: "archiwalna" }
const T = () => TOOLS[BS.key]
function editV(): Version { const t = T(); if (BS.ver) { const v = t.versions.find((x) => x.n === BS.ver); if (v) return v; BS.ver = null } return draftVersion(t) || activeVersion(t)! }
const ro = () => editV().status !== "Szkic"
/** The definition of the version shown: a draft's own copy (edited in place, so its preview, test examination
 *  and cases see each change), the synced published one, or a prototype-made tool's `def`. */
const D = (): any => defOf(T(), editV())
const stepFields = (def: any, node: string): any[] | null => node === "met" ? def.metric.fields : /^st:(\d+)$/.test(node) ? def.form.steps[+node.slice(3)]?.fields ?? null : null
function snap() { BS.hist.push(JSON.stringify(D())); if (BS.hist.length > 60) BS.hist.shift() }
/** Restores the definition in place: an examination started on the draft holds the same object. */
function undo() { if (!BS.hist.length) return toast("Brak zmian do cofnięcia."); const d = D(); for (const k of Object.keys(d)) delete d[k]; Object.assign(d, JSON.parse(BS.hist.pop()!)); bump(); toast("Cofnięto zmianę.") }
const calcSteps = (def: any): any[] => def.calculation?.steps ?? []
/** Form fields the calculation reads (`sum` fields, `weightedSum` terms). */
const calcIds = (def: any) => { const s = new Set<string>(); for (const x of calcSteps(def)) { (x.fields || []).forEach((f: string) => s.add(f)); (x.terms || []).forEach((t: any) => s.add(t.field)) } return s }
type Issue = { l: "e" | "w"; m: string; node: string; fi: number | null; where: string }
function issues(): Issue[] {
  const def = D(), out: Issue[] = [], all = [...def.metric.fields, ...def.form.steps.flatMap((s: any) => s.fields)], cnt: Record<string, number> = {}
  all.forEach((f: any) => (cnt[f.id] = (cnt[f.id] || 0) + 1))
  const where = (f: any): [string, number] => { if (def.metric.fields.includes(f)) return ["met", def.metric.fields.indexOf(f)]; const si = def.form.steps.findIndex((s: any) => s.fields.includes(f)); return ["st:" + si, def.form.steps[si].fields.indexOf(f)] }
  for (const f of all) {
    const [node, fi] = where(f), w = (l: "e" | "w", m: string) => out.push({ l, m, node, fi, where: f.label || f.id })
    if (!String(f.label || "").trim()) w("e", "Pole bez etykiety")
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(f.id)) w("e", `ID „${f.id}” może zawierać tylko litery, cyfry i _`)
    else if (cnt[f.id] > 1) w("e", `Zduplikowane ID „${f.id}”`)
    if (f.kind === "number") { if (f.min == null || Number.isNaN(f.min) || f.max == null || Number.isNaN(f.max)) w("e", "Uzupełnij zakres min–max"); else if (f.min > f.max) w("e", `Min (${fmt(f.min)}) większe niż max (${fmt(f.max)})`) }
    if (["singleChoice", "multiChoice", "select"].includes(f.kind) && (!f.options || f.options.filter((o: any) => o.label.trim()).length < 2)) w("e", "Pole wyboru wymaga co najmniej 2 odpowiedzi")
  }
  const used = calcIds(def), formIds = new Set(def.form.steps.flatMap((s: any) => s.fields.map((f: any) => f.id)))
  if (calcSteps(def).length) {
    for (const id of used) if (!formIds.has(id)) out.push({ l: "e", m: `Obliczenia używają pola „${id}”, którego nie ma w formularzu`, node: "logic", fi: null, where: "Logika i normy" })
    for (const s of def.form.steps) for (const f of s.fields) if (f.kind === "number" && !used.has(f.id)) { const [node, fi] = where(f); out.push({ l: "w", m: `Pole „${f.id}” nie jest używane w obliczeniach`, node, fi, where: f.label }) }
  }
  return out
}
/** The data a version runs on: its own copy (a draft) or the synced published version. */
function dataOf(v: Version): ToolData | null { return v.data ?? peekToolData(SLUG_OF[T().key]) }
const casesOf = (): readonly ReferenceCase[] => dataOf(editV())?.cases ?? []
/** The reference cases of a version, through the app's domain/cases (src/lib/case-runs.ts). */
const runOf = (v: Version): CasesRun | null => { const d = dataOf(v); return d ? runCaseRows(d, todayISO()) : null }
function RunBadge({ run }: { run: CasesRun | null }) {
  if (!run) return <span className="text-muted-foreground">dane testu się wczytują…</span>
  return <b className={run.passed ? "text-success" : "text-destructive"}>{run.ok}/{run.total} zgodnych</b>
}

/* ---------------- version actions ---------------- */
function viewVer(n: number | null) { const t = T(); BS.ver = n; BS.node = t.key === "b36" ? "st:1" : "st:0"; BS.focus = 0; BS.hist = []; bump() }
function newDraft() {
  const t = T(), a = activeVersion(t)!; if (draftVersion(t)) return
  const data = dataOf(a)
  if (SLUG_OF[t.key] && !data) return toast("Dane narzędzia się wczytują — spróbuj za chwilę.")
  t.versions.push({ ...mkVersion(Math.max(...t.versions.map((v) => v.n)) + 1, "Szkic", a.def, plDate(todayISO())), ...(data ? { data: structuredClone(data) } : {}) })
  BS.ver = null; BS.hist = []; bump(); toast.success(`Utworzono szkic v${draftVersion(t)!.n}`, { description: `Kopia v${a.n}. Diagności nadal pracują na v${a.n}.` })
}
function diffSummary(a: any, b: any) {
  const ids = (d: any) => new Map<string, any>([...d.metric.fields, ...d.form.steps.flatMap((s: any) => s.fields)].map((f: any) => [f.id, f]))
  const A = ids(a), Bm = ids(b)
  return { add: [...Bm.keys()].filter((k) => !A.has(k)), del: [...A.keys()].filter((k) => !Bm.has(k)), ch: [...Bm.keys()].filter((k) => A.has(k) && JSON.stringify(A.get(k)) !== JSON.stringify(Bm.get(k))) }
}
function KV({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return <div className="mt-1 grid grid-cols-[150px_1fr] border-t text-left text-xs">{rows.map(([a, b], i) => <div key={i} className="contents [&>div]:border-b [&>div]:py-2"><div className="pr-3 text-muted-foreground">{a}</div><div className="text-foreground">{b}</div></div>)}</div>
}
function publish() {
  const t = T(), d = draftVersion(t)!, a = activeVersion(t), s = a ? diffSummary(defOf(t, a), defOf(t, d)) : { add: [], del: [], ch: [] }
  const run = runOf(d), blocked = !run?.passed
  confirm({ wide: true, icon: <RocketLaunchIcon />, title: `Opublikować v${d.n}?`, ok: `Opublikuj v${d.n}`, okDisabled: blocked, body: <>{blocked && run && <p className="mb-2 flex items-center gap-1.5 text-left text-destructive"><WarningCircleIcon weight="fill" />Nie wszystkie przypadki testowe są zgodne: publikacja jest zablokowana. Sprawdź „Przypadki testowe”.</p>}<KV rows={[
    [`Zmiany względem v${a?.n ?? "–"}`, <>{s.add.length} nowych pól{s.add.length ? <span className="font-mono"> ({s.add.join(", ")})</span> : ""} · {s.del.length} usuniętych · {s.ch.length} zmienionych</>],
    ["Przypadki testowe", <RunBadge run={run} />],
    ["Diagności", `Nowe badania od razu na v${d.n}. Badania rozpoczęte na v${a?.n ?? "–"} kończą się na v${a?.n ?? "–"}.`],
    ["Dane i eksport", `Wyniki historyczne pozostają przypięte do v${a?.n ?? "–"}. Nowe lub zmienione ID pola = nowa kolumna w eksporcie; stare kolumny i dane zostają.`],
    ["Powrót", `v${a?.n ?? "–"} będzie archiwalna i można ją przywrócić jednym kliknięciem.`],
  ]} /></>, onOk: () => { if (a) a.status = "Archiwalna"; d.status = "Aktywna"; d.date = plDate(todayISO()); if (t.status === "Szkic") t.status = "Aktywne"; logEv(t, `Opublikowano v${d.n}${a ? ` (v${a.n} → archiwalna)` : ""}`); BS.ver = null; bump(); toast.success(`Opublikowano v${d.n}`, { description: "Diagności widzą nową wersję." }) } })
}
function RestoreBody({ n, onWhy }: { n: number; onWhy: (s: string) => void }) {
  const t = T(), a = activeVersion(t)!, d = draftVersion(t), v = t.versions.find((x) => x.n === n)!
  const run = runOf(v)
  return (
    <>
      <KV rows={[
        ["Diagności", `Od razu pracują na v${n}. Badania rozpoczęte na v${a.n} kończą się na v${a.n}.`],
        [`Wersja v${a.n}`, "Nie zostaje usunięta — staje się archiwalna. Można ją przejrzeć i przywrócić z powrotem."],
        ["Wyniki", `Badania wykonane na v${a.n} zostają przypięte do v${a.n} (bez przeliczania). Eksport pokazuje numer wersji przy każdym badaniu.`],
        ...(d ? [[`Szkic v${d.n}`, "Zostaje bez zmian — możesz w nim poprawić błąd i opublikować ponownie."] as [string, string]] : []),
        [`Przypadki testowe v${n}`, <RunBadge run={run} />],
      ]} />
      <Field className="mt-3 text-left"><FieldLabel htmlFor="rs-why">Powód (zapisywany w historii)</FieldLabel><Input id="rs-why" placeholder={`np. błąd w normach v${a.n}`} onChange={(e) => onWhy(e.target.value)} /></Field>
    </>
  )
}
function restoreVer(n: number) {
  const t = T(), a = activeVersion(t)!, v = t.versions.find((x) => x.n === n)!; let why = ""
  confirm({ wide: true, tone: "warning", icon: <ClockCounterClockwiseIcon />, title: `Przywrócić v${n} do pracy?`, ok: `Przywróć v${n}`, body: <RestoreBody n={n} onWhy={(s) => (why = s)} />,
    onOk: () => { a.status = "Archiwalna"; v.status = "Aktywna"; logEv(t, `Przywrócono v${n} do pracy (v${a.n} → archiwalna)${why.trim() ? ": " + why.trim() : ""}`); BS.ver = null; BS.node = "ver"; bump(); toast.success(`v${n} jest znowu aktywna`, { description: `Diagności widzą v${n}; v${a.n} jest w archiwum.` }) } })
}

/* ---------------- builder shell ---------------- */
export function Builder({ k }: { k: string }) {
  useStore(); useToolData(SLUG_OF[k])
  if (BS.key !== k) { BS.key = k; BS.node = k === "b36" ? "st:1" : "st:0"; BS.focus = 0; BS.casesRun = null; BS.cmpRun = null; BS.hist = []; BS.ver = null }
  const [, re] = useState(0); const rerender = () => re((x) => x + 1)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName?.toLowerCase(), inF = ["input", "textarea", "select"].includes(tag) || (e.target as HTMLElement).isContentEditable
      if (inF) return
      if (e.key === "[") { BS.tree = !BS.tree; rerender() }
      if (e.key === "]") { BS.right = !BS.right; rerender() }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo() }
    }
    window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on)
  }, [])
  if (!D()) return <div className="grid flex-1 place-items-center text-sm text-muted-foreground" aria-live="polite"><span className="animate-pulse">Wczytywanie danych narzędzia…</span></div>
  const t = T(), v = editV(), a = activeVersion(t), list = issues(), e = list.filter((x) => x.l === "e").length, w = list.length - e
  const arch = v.status === "Archiwalna"
  return (
    <>
    <NarrowScreen t={t} />
    <div className="flex min-h-0 flex-1 flex-col bg-background max-md:hidden">
      <header className={cn("flex h-12 shrink-0 items-center gap-2 border-b px-2", arch && "bg-muted/50")}>
        <SidebarTrigger />
        <Button variant="ghost" size="icon-sm" nativeButton={false} render={<a href="#/admin" />} aria-label="Narzędzia"><ArrowLeftIcon /></Button>
        <b className="truncate text-sm">{t.short}</b>
        <Sel label="Wersja" className={cn("h-7 w-40", v.status === "Szkic" && "border-dashed", arch && "text-muted-foreground")} value={String(v.n)} items={t.versions.slice().reverse().map((x) => [String(x.n), `v${x.n} · ${ST[x.status]}`])} onChange={(n) => viewVer(+n)} />
        {a && a !== v && <Tooltip><TooltipTrigger render={<Badge className="bg-success/10 text-success" />}><span className="size-1.5 animate-pulse rounded-full bg-success" />Na żywo: v{a.n}</TooltipTrigger><TooltipContent>Tę wersję widzą teraz diagności</TooltipContent></Tooltip>}
        <span className="flex-1" />
        {v.status === "Szkic" && <span className="flex items-center gap-1 text-[11px] text-muted-foreground max-lg:hidden"><CheckCircleIcon className="text-success" />Zapisano {nowHM()}</span>}
        {v.status === "Szkic" && <IssuesButton list={list} e={e} w={w} />}
        <ToggleGroup multiple value={[BS.tree && "tree", BS.right && "right"].filter(Boolean) as string[]} onValueChange={(vals) => { BS.tree = vals.includes("tree"); BS.right = vals.includes("right"); rerender() }} variant="outline" size="sm" className="max-md:hidden">
          <Tooltip><TooltipTrigger render={<ToggleGroupItem value="tree" aria-label="Struktura" />}><SidebarSimpleIcon /></TooltipTrigger><TooltipContent>Struktura <Kbd>[</Kbd></TooltipContent></Tooltip>
          <Tooltip><TooltipTrigger render={<ToggleGroupItem value="right" aria-label="Panel boczny" />}><SidebarSimpleIcon className="-scale-x-100" /></TooltipTrigger><TooltipContent>Właściwości i podgląd <Kbd>]</Kbd></TooltipContent></Tooltip>
        </ToggleGroup>
        <Button variant="outline" size="sm" onClick={() => testTool(t.key)}><PlayIcon data-icon="inline-start" />Testuj</Button>
        {v.status === "Szkic" ? <Button size="sm" disabled={e > 0} onClick={publish}><RocketLaunchIcon data-icon="inline-start" />Opublikuj v{v.n}</Button>
          : arch ? <Button size="sm" className="bg-warning text-warning-foreground hover:bg-warning/85" onClick={() => restoreVer(v.n)}><ClockCounterClockwiseIcon data-icon="inline-start" />Przywróć v{v.n} do pracy</Button>
          : draftVersion(t) ? <Button size="sm" variant="secondary" onClick={() => viewVer(draftVersion(t)!.n)}><PencilSimpleIcon data-icon="inline-start" />Otwórz szkic v{draftVersion(t)!.n}</Button>
          : <Button size="sm" onClick={newDraft}><PlusIcon data-icon="inline-start" />Nowa wersja (szkic)</Button>}
      </header>
      <div className="flex min-h-0 flex-1">
        {BS.tree && <Tree list={list} />}
        <main className="min-w-0 flex-1 overflow-auto bg-page">
          {arch ? (
            <div className="mx-4 mt-4 flex flex-wrap items-center gap-3 border border-l-[3px] border-l-muted-foreground bg-background px-4 py-2.5 text-xs text-muted-foreground animate-in fade-in-0">
              <ArchiveIcon className="size-4" /><span className="flex-1"><b className="text-foreground">Podgląd wersji archiwalnej v{v.n}</b> (tylko do odczytu). Diagności pracują teraz na v{a?.n}. Jeśli nowa wersja ma błąd, przywróć v{v.n} do pracy — v{a?.n} nie zostanie usunięta.</span>
              <Button size="xs" variant="outline" onClick={() => restoreVer(v.n)}><ClockCounterClockwiseIcon data-icon="inline-start" />Przywróć v{v.n}</Button>
            </div>
          ) : ro() && (
            <div className="mx-4 mt-4 flex items-center gap-3 border border-l-[3px] border-l-primary bg-primary/5 px-4 py-2.5 text-xs text-muted-foreground">
              <InfoIcon className="size-4 text-primary" /><span className="flex-1">Wersja v{v.n} jest aktywna i tylko do odczytu. Zmiany wprowadza się w nowej wersji (szkicu).</span>
              {!draftVersion(t) && <Button size="xs" onClick={newDraft}><PlusIcon data-icon="inline-start" />Nowa wersja</Button>}
            </div>
          )}
          <div key={BS.node + v.n} className={cn("max-w-6xl p-4 pb-24 animate-in fade-in-0 [&_[data-slot=table]]:text-[13px]", ro() && "[&_input:disabled]:opacity-80")}><Canvas list={list} /></div>
        </main>
        {/* properties and live preview belong to a screen with fields; logic, dictionary, cases and versions get the full width */}
        {BS.right && stepFields(D(), BS.node) && <RightPanel rerender={rerender} />}
      </div>
    </div>
    </>
  )
}
/** Below 768 px the builder's three panes do not fit: a clear message instead of a broken layout. */
function NarrowScreen({ t }: { t: Tool }) {
  return (
    <div className="flex flex-1 flex-col bg-page md:hidden">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b bg-background px-2">
        <SidebarTrigger />
        <Button variant="ghost" size="icon-sm" nativeButton={false} render={<a href="#/admin" />} aria-label="Narzędzia"><ArrowLeftIcon /></Button>
        <b className="truncate text-sm">{t.short}</b>
      </header>
      <Empty className="m-4 flex-none border bg-background">
        <EmptyHeader>
          <EmptyMedia variant="icon"><DesktopIcon /></EmptyMedia>
          <EmptyTitle>Edycja narzędzia wymaga szerszego ekranu</EmptyTitle>
          <EmptyDescription>Konstruktor ma strukturę, tabelę pól i podgląd obok siebie. Otwórz go na komputerze lub tablecie (co najmniej 768 px szerokości). Na telefonie możesz przetestować badanie.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row flex-wrap justify-center gap-2">
          <Button variant="outline" nativeButton={false} render={<a href="#/admin" />}><ArrowLeftIcon data-icon="inline-start" />Lista narzędzi</Button>
          <Button onClick={() => testTool(t.key)}><PlayIcon data-icon="inline-start" />Testuj {t.short}</Button>
        </EmptyContent>
      </Empty>
    </div>
  )
}
function IssuesButton({ list, e, w }: { list: Issue[]; e: number; w: number }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" size="sm" className={cn(e ? "border-destructive/40 text-destructive" : w ? "border-warning/40 text-warning" : "border-success/40 text-success")} />}>
        {e ? <WarningCircleIcon weight="fill" data-icon="inline-start" /> : w ? <WarningIcon weight="fill" data-icon="inline-start" /> : <CheckCircleIcon weight="fill" data-icon="inline-start" />}
        {e ? `${e} ${e === 1 ? "błąd" : e < 5 ? "błędy" : "błędów"}${w ? ` · ${w} uw.` : ""}` : w ? `${w} ${w === 1 ? "uwaga" : "uwagi"}` : "Gotowe do publikacji"}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[26rem] p-0 font-admin">
        <ScrollArea className="max-h-[60vh]">
          {!list.length && <p className="flex items-center gap-2 p-3 text-success"><CheckCircleIcon weight="fill" />Brak problemów — można publikować.</p>}
          {list.map((x, i) => (
            <button key={i} className="flex w-full gap-2.5 border-b px-3 py-2 text-left text-[11.5px] hover:bg-muted" onClick={() => { BS.node = x.node; if (x.fi != null) { BS.focus = x.fi; BS.tab = "props"; BS.right = true } setOpen(false); bump() }}>
              {x.l === "e" ? <WarningCircleIcon weight="fill" className="mt-px size-4 shrink-0 text-destructive" /> : <WarningIcon weight="fill" className="mt-px size-4 shrink-0 text-warning" />}
              <span><span className="block text-foreground">{x.m}</span><span className="text-muted-foreground">{x.where}</span></span>
            </button>
          ))}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}
function Tree({ list }: { list: Issue[] }) {
  const def = D()
  const mark = (n: string) => list.some((x) => x.node === n && x.l === "e") ? <WarningCircleIcon weight="fill" className="size-3.5 text-destructive" /> : list.some((x) => x.node === n) ? <WarningIcon weight="fill" className="size-3.5 text-warning" /> : null
  const node = (id: string, label: ReactNode, ct?: number | null, kn?: string) => (
    <button key={id} onClick={() => { BS.node = id; BS.focus = 0; bump() }} className={cn("group flex w-full min-w-0 items-center gap-2 px-3 py-1.5 text-left text-xs text-foreground/75 transition-colors hover:bg-muted hover:text-foreground", BS.node === id && "bg-primary/10 font-semibold text-primary shadow-[inset_3px_0_0_var(--primary)] hover:bg-primary/10 hover:text-primary")}>
      {kn && <span className={cn("shrink-0 text-[10px] text-muted-foreground", BS.node === id && "text-primary/70")}>{kn}</span>}
      <span className="line-clamp-2 min-w-0 flex-1 leading-snug">{label}</span>{mark(id)}
      {ct != null && <span className={cn("bg-muted px-1.5 text-[10px] text-muted-foreground", BS.node === id && "bg-background text-primary")}>{ct}</span>}
    </button>
  )
  const H = ({ children, action }: { children: ReactNode; action?: ReactNode }) => <div className="flex items-center justify-between px-3 pt-4 pb-1 text-[10px] font-semibold tracking-widest text-muted-foreground/70 uppercase">{children}{action}</div>
  return (
    <aside className="w-60 shrink-0 overflow-auto border-r bg-background max-md:hidden" aria-label="Struktura narzędzia">
      <H>Start</H>{node("info", "Informacje wstępne")}
      <H action={!ro() && <Button variant="ghost" size="xs" onClick={addStep}><PlusIcon />Ekran</Button>}>Ekrany badania</H>
      {node("met", "Dane metryczne i kod", def.metric.fields.length, "Ekran 1")}
      {def.form.steps.map((s: any, i: number) => node("st:" + i, s.title, s.fields.length, `Ekran ${i + 2}`))}
      {node("viz", "Wynik i raport", null, `Ekran ${def.form.steps.length + 2}`)}
      <H>Wynik</H>{node("logic", "Logika i normy")}{node("dict", "Słownik opisów", Object.keys(dataOf(editV())?.dictionary ?? {}).length || null)}{node("cases", "Przypadki testowe", casesOf().length)}{node("msg", "Komunikaty walidacji")}
      <H>Publikacja</H>{node("ver", "Wersje, status i kody", T().versions.length)}
      <p className="px-3 py-5 text-[10.5px] leading-relaxed text-muted-foreground/70">Skróty: <Kbd>[</Kbd> <Kbd>]</Kbd> panele · <Kbd>Ctrl</Kbd>+<Kbd>Z</Kbd> cofnij · <Kbd>Ctrl</Kbd>+<Kbd>B</Kbd> menu</p>
    </aside>
  )
}
function addStep() { if (ro()) return; snap(); const def = D(); def.form.steps.push({ id: "krok" + (def.form.steps.length + 1), title: "Nowy ekran", skippable: false, fields: [] }); BS.node = "st:" + (def.form.steps.length - 1); BS.focus = 0; bump() }
function addField(at?: number) {
  if (ro()) return; const fs = stepFields(D(), BS.node); if (!fs) return; snap()
  const i = at ?? fs.length; let id = "pole_" + (fs.length + 1); while (fs.some((f) => f.id === id)) id += "_"
  fs.splice(i, 0, { id, kind: "number", label: "", required: true, min: 0, max: 10, step: 1 }); BS.focus = i; bump()
  setTimeout(() => (document.querySelector(`[data-fi="${i}"] [data-c="label"]`) as HTMLInputElement | null)?.focus(), 30)
}
function setKind(f: any, k: string) {
  f.kind = k
  if (k === "number") { f.min ??= 0; f.max ??= 10; f.step ??= 1; delete f.options }
  else if (["singleChoice", "multiChoice", "select"].includes(k)) { if (!f.options?.length) f.options = [{ value: "1", label: "Odpowiedź 1" }, { value: "2", label: "Odpowiedź 2" }]; delete f.min; delete f.max; delete f.step }
  else { delete f.options; delete f.min; delete f.max; delete f.step }
}
function Canvas({ list }: { list: Issue[] }) {
  const def = D(), fs = stepFields(def, BS.node)
  if (fs) return <SectionView def={def} fs={fs} list={list} />
  const V = ({ info: InfoView, viz: VizView, logic: LogicView, dict: DictView, cases: CasesView, msg: MsgView, ver: VerView } as Record<string, (p: { def: any }) => ReactNode>)[BS.node] || InfoView
  return <V def={def} />
}

/* ---------------- section table ---------------- */
function SectionView({ def, fs, list }: { def: any; fs: any[]; list: Issue[] }) {
  const isMet = BS.node === "met", si = isMet ? -1 : +BS.node.slice(3), st = isMet ? null : def.form.steps[si], dis = ro()
  // With the live preview open the table is narrow: Min / Max / Format / Zapis stay in "Właściwości".
  const wide = !(BS.right && BS.tab === "preview")
  const [paste, setPaste] = useState(false), [drag, setDrag] = useState<number | null>(null)
  const commit = (f: any, c: string, val: any) => {
    snap()
    if (c === "required") f.required = val; else if (c === "doNotStore") f.doNotStore = val === "1"; else if (c === "kind") setKind(f, val)
    else if (c === "min" || c === "max") f[c] = parseNum(val).v ?? NaN; else if (c === "step") f.step = Number(val); else if (c === "id") f.id = String(val).trim(); else f[c] = val
    bump()
  }
  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="border-b pb-3">
        <div className="text-[10.5px] font-semibold tracking-widest text-primary uppercase">Ekran {isMet ? 1 : si + 2} · {isMet ? "przed kodem dostępu" : st.skippable ? "można pominąć" : "obowiązkowy"}</div>
        {dis || isMet ? <CardTitle className="text-base font-bold">{isMet ? "Dane metryczne i kod" : st.title}</CardTitle>
          : <Input aria-label="Nazwa ekranu" defaultValue={st.title} key={st.title} onBlur={(e) => { if (e.target.value !== st.title) { snap(); st.title = e.target.value; bump() } }} className="h-8 max-w-xl border-transparent px-1 text-base font-bold hover:border-input" />}
        {!dis && <CardAction className="flex gap-1.5"><Button variant="outline" size="sm" onClick={() => setPaste(true)}><ClipboardTextIcon data-icon="inline-start" />Wklej listę / z Excela</Button><Button size="sm" onClick={() => addField()}><PlusIcon data-icon="inline-start" />Pole</Button></CardAction>}
        {isMet && <CardDescription className="flex flex-wrap gap-1 pt-1">Ramki: {(FRAMES[BS.key] || []).map((f, i) => <Badge key={i} variant="secondary">{i + 1}. {f.title}</Badge>)}<Badge className="bg-primary/10 text-primary">{(FRAMES[BS.key] || []).length + 1}. Kod dostępu</Badge><span className="text-muted-foreground">· wiek liczony z daty urodzenia i daty badania</span></CardDescription>}
        {!isMet && !dis && (
          <div className="flex flex-wrap gap-5 pt-2 text-xs">
            <Label className="gap-2 font-normal"><Switch size="sm" checked={!!st.skippable} onCheckedChange={(c) => { snap(); st.skippable = c; bump() }} />Diagnosta może pominąć ten ekran</Label>
            <Label className="gap-2 font-normal text-muted-foreground"><Switch size="sm" checked disabled />Potwierdzenie przed przejściem dalej</Label>
          </div>
        )}
      </CardHeader>
      <div className="overflow-x-auto">
        <Table className={wide ? "min-w-[880px]" : "min-w-[520px]"}>
          <TableHeader><TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead className="w-12" /><TableHead className={th}>Etykieta · ID pola (kolumna w bazie)</TableHead><TableHead className={cn(th, "w-40")}>Typ</TableHead>
            {wide && <><TableHead className={cn(th, "w-16 text-right")}>Min</TableHead><TableHead className={cn(th, "w-16 text-right")}>Max</TableHead><TableHead className={cn(th, "w-40")}>Format</TableHead></>}
            <TableHead className={cn(th, "w-24")}>Wiek</TableHead><TableHead className={cn(th, "w-12 text-center")}>Wym.</TableHead>{wide && <TableHead className={cn(th, "w-32")}>Zapis</TableHead>}<TableHead className="w-16" />
          </TableRow></TableHeader>
          <TableBody>
            {fs.map((f, fi) => {
              const er = list.filter((x) => x.node === BS.node && x.fi === fi), bad = er.some((x) => x.l === "e"), isN = f.kind === "number", foc = BS.focus === fi
              const cell = "h-7 border-transparent bg-transparent px-1.5 hover:border-input focus-visible:bg-background disabled:opacity-100 disabled:bg-transparent"
              return (
                <TableRow key={fi + ":" + f.id} data-fi={fi} draggable={!dis} onDragStart={() => setDrag(fi)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (drag == null || drag === fi || dis) return; snap(); const [m] = fs.splice(drag, 1); fs.splice(fi, 0, m); BS.focus = fi; setDrag(null); bump() }}
                  onClick={() => { if (BS.focus !== fi) { BS.focus = fi; bump() } }}
                  className={cn("group/r cursor-default", foc && "bg-primary/5 shadow-[inset_3px_0_0_var(--primary)] hover:bg-primary/5", bad && "shadow-[inset_3px_0_0_var(--destructive)]", drag === fi && "opacity-40")}>
                  <TableCell className="text-[11px] text-muted-foreground"><span className="flex items-center gap-1"><DotsSixVerticalIcon className={cn("size-4 cursor-grab opacity-30 group-hover/r:opacity-100", dis && "invisible")} />{fi + 1}</span></TableCell>
                  <TableCell className="py-1 whitespace-normal [&>input]:block">
                    <Input data-c="label" aria-label="Etykieta" defaultValue={f.label} key={"l" + f.label} disabled={dis} className={cn(cell, "text-xs font-medium")} onBlur={(e) => e.target.value !== f.label && commit(f, "label", e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.target as HTMLInputElement).blur(); if (fi === fs.length - 1) addField(fs.length); else { BS.focus = fi + 1; bump(); setTimeout(() => (document.querySelector(`[data-fi="${fi + 1}"] [data-c="label"]`) as HTMLInputElement | null)?.focus(), 20) } } }} />
                    <Input aria-label="ID pola" defaultValue={f.id} key={"i" + f.id} disabled={dis} className={cn(cell, "h-5 text-[10.5px] text-muted-foreground")} onBlur={(e) => e.target.value !== f.id && commit(f, "id", e.target.value)} />
                    {(f.showWhen || (!wide && f.doNotStore)) && <span className="flex flex-wrap gap-1 px-1.5 pt-0.5">
                      {f.showWhen && <Badge variant="outline" className="text-muted-foreground">gdy {f.showWhen.field} = {f.showWhen.equals}</Badge>}
                      {!wide && f.doNotStore && <Badge variant="outline" className="text-muted-foreground">tylko raport</Badge>}
                    </span>}
                  </TableCell>
                  <TableCell><Sel label="Typ" className={cn("h-7", dis && "border-transparent")} disabled={dis} value={f.kind} items={Object.entries(TYPES).map(([k, v]) => [k, v[0]])} onChange={(v) => commit(f, "kind", v)} /></TableCell>
                  {!wide ? null : isN ? <>
                    <TableCell><Input aria-label="Min" defaultValue={fmt(f.min)} key={"mn" + f.min} disabled={dis} className={cn(cell, "w-14 text-right")} onBlur={(e) => e.target.value !== fmt(f.min) && commit(f, "min", e.target.value)} /></TableCell>
                    <TableCell><Input aria-label="Max" defaultValue={fmt(f.max)} key={"mx" + f.max} disabled={dis} className={cn(cell, "w-14 text-right")} onBlur={(e) => e.target.value !== fmt(f.max) && commit(f, "max", e.target.value)} /></TableCell>
                    <TableCell><Sel label="Format" className={cn("h-7", dis && "border-transparent")} disabled={dis} value={String(f.step || 1)} items={formats(f)} onChange={(v) => commit(f, "step", v)} /></TableCell>
                  </> : <TableCell colSpan={3} className="max-w-0 truncate text-[11px] text-muted-foreground">{f.options ? f.options.map((o: any) => o.label).join(" · ") : f.kind === "date" ? "data" : "tekst"}</TableCell>}
                  <TableCell>{f.activeWhen ? <Badge className="bg-chart-3/10 text-chart-3">{ageSel(def, f)}</Badge> : <Badge variant="outline" className="text-muted-foreground">wszystkie</Badge>}</TableCell>
                  <TableCell className="text-center"><Checkbox aria-label="Wymagane" checked={f.required !== false} disabled={dis} onCheckedChange={(c) => commit(f, "required", !!c)} /></TableCell>
                  {wide && <TableCell><Sel label="Zapis" className={cn("h-7", dis && "border-transparent")} disabled={dis} value={f.doNotStore ? "1" : "0"} items={[["0", "w bazie"], ["1", "tylko raport"]]} onChange={(v) => commit(f, "doNotStore", v)} /></TableCell>}
                  <TableCell className="text-right">
                    <span className="flex items-center justify-end gap-1">
                      {er.length > 0 && <Tooltip><TooltipTrigger render={<span />}>{bad ? <WarningCircleIcon weight="fill" className="size-4 text-destructive" /> : <WarningIcon weight="fill" className="size-4 text-warning" />}</TooltipTrigger><TooltipContent>{er.map((x) => x.m).join(" · ")}</TooltipContent></Tooltip>}
                      {!dis && <Button variant="ghost" size="icon-xs" aria-label="Usuń pole" className="opacity-0 group-hover/r:opacity-100 hover:text-destructive" onClick={(e) => { e.stopPropagation(); snap(); const [x] = fs.splice(fi, 1); BS.focus = Math.max(0, Math.min(BS.focus, fs.length - 1)); bump(); toast(`Usunięto pole „${x.label || x.id}”`, { action: { label: "Cofnij", onClick: undo } }) }}><TrashIcon /></Button>}
                    </span>
                  </TableCell>
                </TableRow>
              )
            })}
            {!fs.length && <TableRow><TableCell colSpan={wide ? 10 : 6} className="py-10 text-center"><b className="text-sm">Ekran nie ma jeszcze pól</b><p className="mb-3 text-muted-foreground">Dodaj pola pojedynczo albo wklej całą listę z arkusza lub z Excela.</p><Button size="sm" onClick={() => setPaste(true)}><ClipboardTextIcon data-icon="inline-start" />Wklej listę</Button></TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      {!dis && <div className="flex flex-wrap items-center gap-2 border-t px-3 py-2"><Button variant="ghost" size="sm" onClick={() => addField()}><PlusIcon data-icon="inline-start" />Pole</Button><Button variant="ghost" size="sm" onClick={() => setPaste(true)}><ClipboardTextIcon data-icon="inline-start" />Wklej listę</Button><span className="text-[11px] text-muted-foreground/70"><Kbd>Enter</Kbd> w ostatnim wierszu dodaje pole · przeciągnij <DotsSixVerticalIcon className="inline size-3" />, aby zmienić kolejność</span></div>}
      <PasteDialog open={paste} onOpenChange={setPaste} fs={fs} />
    </Card>
  )
}
const ageSel = (def: any, f: any) => !f.activeWhen ? "wszystkie" : groupRange(def, f.activeWhen.ageGroup)
/** The age-group sets the definition's fields use (B3/6: 3;0–4;11 and 5;0–6;11), by their from–to text. */
function ageSets(def: any): Map<string, string[]> {
  const out = new Map<string, string[]>()
  for (const f of [...def.metric.fields, ...def.form.steps.flatMap((s: any) => s.fields)]) if (f.activeWhen) out.set(groupRange(def, f.activeWhen.ageGroup), f.activeWhen.ageGroup)
  return out
}
/** The number formats offered, with the field's own step when it is another one. */
const formats = (f: any): [string, string][] => FORMATS.some(([v]) => +v === (f.step || 1)) ? FORMATS : [...FORMATS, [String(f.step), `Co ${fmt(f.step)}`]]
function parseLines(txt: string) {
  return txt.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    let label: string, min: number | null = null, max: number | null = null, step = 1
    if (l.includes("\t")) { const c = l.split("\t"); label = c[0]; min = c[1] ? parseNum(c[1]).v ?? null : null; max = c[2] ? parseNum(c[2]).v ?? null : null; if (c[3]) step = parseNum(c[3]).v || 1 }
    else {
      const sm = l.match(/\/\s*(\d+(?:[.,]\d+)?)/); if (sm) step = parseNum(sm[1]).v!
      const rm = l.match(/(-?\d+(?:[.,]\d+)?)\s*[-–]\s*(-?\d+(?:[.,]\d+)?)/); if (rm) { min = parseNum(rm[1]).v!; max = parseNum(rm[2]).v! }
      label = l.split(/\s*\((?=pole|dopuszcz|\d)/)[0].replace(/\s*\/\s*\d+([.,]\d+)?/, "").replace(/(-?\d+(?:[.,]\d+)?)\s*[-–]\s*(-?\d+(?:[.,]\d+)?)\s*$/, "").trim()
    }
    label = label.replace(/\s*[–-]\s*pole tekstowe.*$/i, "")
    return { label, min, max, step, ok: !!label && min != null && max != null }
  })
}
const PASTE = "Rysowanie (pole tekstowe - dopuszczalny zakres 0-20)\nŻabki – wprost 0-20\nSzybkie nazywanie 0,1-14 /0,1\nTrudna figura – kopia 0-32 /0,5\nKlocki\t0\t14"
function PasteDialog({ open, onOpenChange, fs }: { open: boolean; onOpenChange: (v: boolean) => void; fs: any[] }) {
  const [txt, setTxt] = useState(PASTE), rows = parseLines(txt)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="font-admin sm:max-w-3xl">
        <DialogHeader><DialogTitle>Wklej listę pól</DialogTitle><DialogDescription>Jedna linia = jedno pole. Rozpoznaję tekst ze specyfikacji („… dopuszczalny zakres 0-4”), <code>Nazwa 0-4</code>, krok <code>/0,5</code> lub <code>/0,1</code>, wartości ujemne i kolumny z Excela (nazwa ⇥ min ⇥ max).</DialogDescription></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Textarea value={txt} onChange={(e) => setTxt(e.target.value)} className="min-h-56 font-mono text-xs" aria-label="Lista pól" />
          <div className="max-h-60 overflow-auto ring-1 ring-border"><Table><TableHeader><TableRow><TableHead /><TableHead className={th}>Etykieta</TableHead><TableHead className={th}>Zakres</TableHead><TableHead className={th}>Krok</TableHead></TableRow></TableHeader>
            <TableBody>{rows.map((r, i) => <TableRow key={i} className={cn(!r.ok && "bg-destructive/5")}><TableCell>{r.ok ? <CheckCircleIcon weight="fill" className="text-success" /> : <WarningCircleIcon weight="fill" className="text-destructive" />}</TableCell><TableCell className="whitespace-normal">{r.label}</TableCell><TableCell>{r.min == null ? <b className="text-destructive">brak</b> : `${fmt(r.min)}–${fmt(r.max)}`}</TableCell><TableCell>{fmt(r.step)}</TableCell></TableRow>)}</TableBody></Table></div>
        </div>
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Anuluj</Button><Button onClick={() => {
          snap(); const used = new Set(fs.map((f) => f.id))
          rows.forEach((p) => { let id = slugify(p.label) || "pole"; const b = id; let k = 2; while (used.has(id)) id = b + "_" + k++; used.add(id); fs.push({ id, kind: "number", label: p.label, required: true, min: p.min ?? 0, max: p.ok ? p.max : NaN, step: p.step || 1 }) })
          BS.focus = fs.length - rows.length; onOpenChange(false); bump(); toast.success(`Dodano ${rows.length} pól`, { description: rows.some((r) => !r.ok) ? "Sprawdź pola oznaczone na czerwono." : undefined })
        }}>Dodaj {rows.length} pól</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ---------------- right panel: inspector / live preview ---------------- */
function RightPanel({ rerender }: { rerender: () => void }) {
  return (
    <aside className={cn("flex min-w-0 shrink-0 flex-col border-l bg-background max-md:hidden", BS.tab === "preview" ? "w-[min(42%,560px)]" : "w-[360px]")}>
      <Tabs value={BS.tab} onValueChange={(v) => { BS.tab = v as string; rerender() }} className="gap-0">
        <TabsList variant="line" className="h-11 w-full justify-start border-b px-2"><TabsTrigger value="props" className="flex-none px-3"><ListChecksIcon />Właściwości</TabsTrigger><TabsTrigger value="preview" className="flex-none px-3"><EyeIcon />Podgląd na żywo</TabsTrigger></TabsList>
      </Tabs>
      <div className="min-h-0 flex-1 overflow-auto">{BS.tab === "props" ? <Inspector /> : <Preview rerender={rerender} />}</div>
    </aside>
  )
}
function H4({ children }: { children: ReactNode }) { return <h4 className="mt-5 mb-2 flex items-center gap-2 text-[10px] font-semibold tracking-widest text-muted-foreground/80 uppercase first:mt-0 after:h-px after:flex-1 after:bg-border">{children}</h4> }
function Inspector() {
  const def = D(), fs = stepFields(def, BS.node)
  if (!fs) return <p className="p-4 text-xs text-muted-foreground">Wybierz ekran w strukturze, a potem pole w tabeli.</p>
  const f = fs[BS.focus]; if (!f) return <p className="p-4 text-xs text-muted-foreground">Ekran nie ma pól.</p>
  const dis = ro(), used = calcIds(def).has(f.id), isN = f.kind === "number", isC = ["singleChoice", "multiChoice", "select"].includes(f.kind)
  const er = issues().filter((x) => x.node === BS.node && x.fi === BS.focus)
  const set = (k: string, v: any) => { snap(); if (k === "min" || k === "max") f[k] = parseNum(v).v ?? NaN; else if (k === "step") f.step = Number(v); else if (k === "doNotStore") f.doNotStore = v === "1"; else f[k] = v; bump() }
  return (
    <div key={BS.node + BS.focus + f.id} className="p-4 pb-12 text-xs animate-in fade-in-0">
      <div className="text-[10px] font-semibold tracking-widest text-primary uppercase">Pole {BS.focus + 1} z {fs.length}</div>
      <div className="mt-0.5 mb-3 text-sm font-bold">{f.label || "(bez nazwy)"}</div>
      {er.map((x, i) => <div key={i} className={cn("mb-2 flex items-start gap-2 border-l-[3px] px-2.5 py-1.5", x.l === "e" ? "border-destructive bg-destructive/5 text-destructive" : "border-warning bg-warning/5 text-warning")}>{x.l === "e" ? <WarningCircleIcon weight="fill" className="mt-px shrink-0" /> : <WarningIcon weight="fill" className="mt-px shrink-0" />}{x.m}</div>)}
      <H4>Typ odpowiedzi</H4>
      <div className="grid grid-cols-3 gap-1.5">
        {Object.entries(TYPES).map(([k, [a, b]]) => (
          <button key={k} disabled={dis} onClick={() => { snap(); setKind(f, k); bump() }} className={cn("border p-2 text-left text-[10.5px] leading-tight text-muted-foreground transition-colors enabled:hover:border-primary/40 enabled:hover:bg-primary/5 disabled:cursor-default", f.kind === k ? "border-primary bg-primary/10 text-primary ring-1 ring-primary" : dis && "opacity-50")}>
            <b className={cn("block text-[11.5px] text-foreground", f.kind === k && "text-primary")}>{a}</b>{b}
          </button>
        ))}
      </div>
      <H4>Identyfikacja</H4>
      <Field className="gap-1.5"><FieldLabel htmlFor="i-label">Etykieta dla diagnosty</FieldLabel><Input id="i-label" defaultValue={f.label} disabled={dis} onBlur={(e) => e.target.value !== f.label && set("label", e.target.value)} /></Field>
      <Field className="mt-3 gap-1.5"><FieldLabel htmlFor="i-id">ID pola (kolumna w bazie i eksporcie)</FieldLabel><Input id="i-id" defaultValue={f.id} disabled={dis} className="font-mono" onBlur={(e) => e.target.value !== f.id && set("id", e.target.value.trim())} />
        {calcSteps(def).length > 0 && <FieldDescription className={cn("flex items-center gap-1", used ? "text-success" : "text-warning")}>{used ? <CheckCircleIcon weight="fill" /> : <WarningIcon weight="fill" />}{used ? "używane w obliczeniach" : "nieużywane w obliczeniach"}</FieldDescription>}
        {!dis && <Hint>Zmiana ID w nowej wersji = nowa kolumna w eksporcie, stare dane zostają.</Hint>}
      </Field>
      {isN && <>
        <H4>Zakres i format liczby</H4>
        <div className="grid grid-cols-2 gap-2">
          <Field className="gap-1.5"><FieldLabel htmlFor="i-min">Min</FieldLabel><Input id="i-min" defaultValue={fmt(f.min)} disabled={dis} className="font-mono" onBlur={(e) => set("min", e.target.value)} /></Field>
          <Field className="gap-1.5"><FieldLabel htmlFor="i-max">Max</FieldLabel><Input id="i-max" defaultValue={fmt(f.max)} disabled={dis} className="font-mono" onBlur={(e) => set("max", e.target.value)} /></Field>
        </div>
        <Field className="mt-3 gap-1.5"><FieldLabel>Format</FieldLabel><Sel label="Format" disabled={dis} size="default" value={String(f.step || 1)} items={formats(f)} onChange={(v) => set("step", v)} />
          <Hint>Wartości ujemne są dozwolone, gdy min &lt; 0. Każdy znak minus (-, −, –) i przecinek dziesiętny są akceptowane.</Hint></Field>
      </>}
      {isC && <>
        <H4>Odpowiedzi</H4>
        <div className="grid gap-1.5">{(f.options || []).map((o: any, k: number) => (
          <div key={k + o.label} className="flex items-center gap-1.5"><span className={cn("size-3.5 shrink-0 border border-input", f.kind !== "multiChoice" && "rounded-full")} /><Input defaultValue={o.label} disabled={dis} aria-label={`Odpowiedź ${k + 1}`} onBlur={(e) => { if (e.target.value !== o.label) { snap(); o.label = e.target.value; bump() } }} />
            {!dis && <Button variant="ghost" size="icon-xs" aria-label="Usuń odpowiedź" onClick={() => { snap(); f.options.splice(k, 1); bump() }}><TrashIcon /></Button>}</div>
        ))}</div>
        {!dis && <Button variant="outline" size="sm" className="mt-2" onClick={() => { snap(); f.options.push({ value: String(f.options.length + 1), label: "Odpowiedź " + (f.options.length + 1) }); bump() }}><PlusIcon data-icon="inline-start" />Dodaj odpowiedź</Button>}
        <Field className="mt-3 gap-1.5"><FieldLabel>Układ odpowiedzi</FieldLabel>
          <RadioGroup value={f.layout === "row" ? "row" : "col"} disabled={dis} onValueChange={(v) => set("layout", v)} className="flex gap-4">
            <Label className="gap-2 font-normal"><RadioGroupItem value="col" />pod sobą</Label><Label className="gap-2 font-normal"><RadioGroupItem value="row" />obok siebie</Label>
          </RadioGroup></Field>
        {f.kind === "multiChoice" && <div className="mt-3 grid gap-2 text-muted-foreground"><Label className="gap-2 font-normal"><Switch size="sm" checked={f.options.some((o: any) => o.excludesOthers)} disabled />„Brak danych” blokuje pozostałe</Label><Label className="gap-2 font-normal"><Switch size="sm" checked={f.options.some((o: any) => o.value === "other")} disabled />„Inne” otwiera pole tekstowe</Label></div>}
      </>}
      <H4>Widoczność i zapis</H4>
      <Label className="gap-2 font-normal"><Switch size="sm" checked={f.required !== false} disabled={dis} onCheckedChange={(c) => set("required", c)} />Pole wymagane</Label>
      {ageSets(def).size > 0 && BS.node !== "met" && <Field className="mt-3 gap-1.5"><FieldLabel>Dotyczy grup wiekowych</FieldLabel>
        <ToggleGroup value={[ageSel(def, f)]} onValueChange={(v) => { const g = v[0], ids = ageSets(def).get(g); if (!g || dis) return; snap(); if (!ids) delete f.activeWhen; else f.activeWhen = { ageGroup: [...ids] }; bump() }} variant="outline" size="sm" disabled={dis}>
          {["wszystkie", ...ageSets(def).keys()].map((g) => <ToggleGroupItem key={g} value={g} className="px-2 data-pressed:bg-chart-3/10 data-pressed:text-chart-3">{g}</ToggleGroupItem>)}
        </ToggleGroup></Field>}
      {f.showWhen && <p className="mt-2 text-muted-foreground">Pokazywane, gdy „{def.metric.fields.find((x: any) => x.id === f.showWhen.field)?.label ?? f.showWhen.field}” = „{def.metric.fields.find((x: any) => x.id === f.showWhen.field)?.options?.find((o: any) => o.value === f.showWhen.equals)?.label ?? f.showWhen.equals}”.</p>}
      <Field className="mt-3 gap-1.5"><FieldLabel>Zapis danych</FieldLabel><Sel label="Zapis" size="default" disabled={dis} value={f.doNotStore ? "1" : "0"} items={[["0", "Zapisywane w bazie (eksport)"], ["1", "Tylko do wydruku raportu (RODO)"]]} onChange={(v) => set("doNotStore", v)} /></Field>
      <H4>Podpowiedź i komunikat</H4>
      <Field className="gap-1.5"><FieldLabel htmlFor="i-hint">Podpowiedź pod polem (opcjonalnie)</FieldLabel><Input id="i-hint" defaultValue={f.hint || ""} disabled={dis} placeholder="np. Wpisz liczbę punktów z arkusza" onBlur={(e) => e.target.value !== (f.hint || "") && set("hint", e.target.value)} /></Field>
      {isN && <div className="mt-3"><div className="mb-1 text-[11px] text-muted-foreground">Komunikat przy błędzie (podgląd)</div><div className="border border-dashed px-2 py-1"><Err>{numError({ ...f, required: true }, String(f.max + 1000))}</Err></div></div>}
    </div>
  )
}
function Preview({ rerender }: { rerender: () => void }) {
  const def = D(), fs = stepFields(def, BS.node), groups: any[] = def.ageGroups
  const group = groups.some((g) => g.id === BS.group) ? BS.group : groups[0].id
  const [vals, setVals] = useState<Record<string, any>>({}), [errs, setErrs] = useState<Record<string, string>>({})
  const set = (id: string, v: any) => setVals((x) => ({ ...x, [id]: v })), onError = (id: string, m: string) => setErrs((x) => ({ ...x, [id]: m }))
  const hl = fs?.[BS.focus]?.id
  let body: ReactNode
  if (BS.node === "met") body = <>
    <h3 className="mb-3 text-sm font-bold">Dane metryczne</h3>
    {(FRAMES[BS.key] || []).map((fr, i) => <Card key={i} className="mb-3 gap-3"><CardHeader className="flex items-center gap-2"><span className="bg-muted px-1.5 font-mono text-[11px] text-muted-foreground">Ramka {i + 1}</span><CardTitle className="text-sm font-bold">{fr.title}</CardTitle></CardHeader>
      <CardContent className="grid gap-4">{fr.fields.map((id) => def.metric.fields.find((x: any) => x.id === id)).filter((f: any) => f && visible(f, vals)).map((f: any) => <div key={f.id} className={cn(f.id === hl && "-mx-2 bg-primary/5 px-2 py-1 shadow-[inset_3px_0_0_var(--primary)]")}><MetricField f={f} vals={vals} onChange={set} /></div>)}</CardContent></Card>)}
  </>
  else if (fs) {
    // The screen as the portal builds it for the chosen age group (domain answerStepsOf), drawn by the portal's rows.
    const st = def.form.steps[+BS.node.slice(3)], items = answerStepsOf(def, group).find((x) => x.id === st.id)?.items ?? []
    const off = fs.filter((f) => f.activeWhen && !f.activeWhen.ageGroup.includes(group)), notShown = fs.filter((f) => !["number", "singleChoice", "multiChoice"].includes(f.kind))
    body = <>
      <h3 className="mb-2 text-sm font-bold">{st.title}</h3>
      {off.length > 0 && <p className="mb-2 text-[11px] text-muted-foreground">Ukryte w tej grupie wiekowej: {off.map((f) => f.label.split(".")[0]).join(", ")}</p>}
      {!items.length ? <p className="text-xs text-muted-foreground">Ten ekran nie ma pól w tej grupie wiekowej.</p>
        : BS.key !== "dkcp" && items.every((x) => x.kind === "single") ? <ObsRows items={items} values={vals} onChange={set} highlight={hl} />
        : BS.key !== "dkcp" && items.every((x) => x.kind === "number") ? <ScoreRows items={items} values={vals} errs={errs} onChange={set} onError={onError} highlight={hl} />
        : <DkcpRows items={items} values={vals} errs={errs} missing={new Set()} onChange={set} onError={onError} highlight={hl} />}
      {notShown.length > 0 && <p className="mt-2 text-[11px] text-muted-foreground">Pola tekstowe i daty należą do danych metrycznych (Ekran 1): {notShown.map((f) => f.label || f.id).join(", ")}</p>}
    </>
  } else body = <p className="text-xs text-muted-foreground">Podgląd pokazuje wybrany ekran badania. Wybierz ekran w strukturze.</p>
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b bg-muted/30 px-3 py-2">
        <ToggleGroup value={[BS.dev]} onValueChange={(v) => { if (v[0]) { BS.dev = v[0]; rerender() } }} variant="outline" size="sm" className="bg-background">
          <ToggleGroupItem value="desk" aria-label="Desktop"><DesktopIcon /></ToggleGroupItem><ToggleGroupItem value="mob" aria-label="Telefon 375 px"><DeviceMobileIcon /></ToggleGroupItem>
        </ToggleGroup>
        {groups.length > 1 && <Sel label="Grupa wiekowa" className="h-7 w-44 bg-background" value={group} items={groups.map((g: any) => [g.id, `wiek ${g.from}–${g.to}`])} onChange={(v) => { BS.group = v; rerender() }} />}
        <span className="flex items-center gap-1 text-[10.5px] text-muted-foreground"><InfoIcon />wpisz wartość, aby sprawdzić walidację</span>
      </div>
      <div className="flex justify-center bg-page p-4">
        <div className={cn("w-full bg-background p-4 font-sans ring-1 ring-border", BS.dev === "mob" && "w-[375px] border-8 border-foreground/85 p-3")}>{body}</div>
      </div>
    </>
  )
}

/* ---------------- other canvas views ---------------- */
function Section({ eyebrow, title, desc, action, children }: { eyebrow: string; title: string; desc?: ReactNode; action?: ReactNode; children?: ReactNode }) {
  return (
    <Card className="mb-4 gap-3">
      <CardHeader><div className="text-[10.5px] font-semibold tracking-widest text-primary uppercase">{eyebrow}</div><CardTitle className="text-base font-bold">{title}</CardTitle>{desc && <CardDescription>{desc}</CardDescription>}{action && <CardAction className="flex flex-wrap gap-1.5">{action}</CardAction>}</CardHeader>
      {children && <CardContent>{children}</CardContent>}
    </Card>
  )
}
function InfoView() {
  const t = T(), dis = ro()
  return (
    <Section eyebrow="Karta w portalu i ekran startowy" title="Informacje wstępne">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field className="gap-1.5"><FieldLabel>Skrót</FieldLabel><Input defaultValue={t.short} disabled={dis} /></Field>
        <Field className="gap-1.5"><FieldLabel>Prefiks kodów</FieldLabel><Input defaultValue={t.prefix} disabled={dis} className="font-mono" /></Field>
        <Field className="gap-1.5 sm:col-span-2"><FieldLabel>Pełna nazwa</FieldLabel><Input defaultValue={t.full} disabled={dis} /></Field>
        <Field className="gap-1.5 sm:col-span-2"><FieldLabel>Opis dla diagnosty (może zawierać linki)</FieldLabel><Textarea defaultValue={t.desc} disabled={dis} /></Field>
        <Field className="gap-1.5"><FieldLabel>Wiek</FieldLabel><Input defaultValue={t.age} disabled={dis} className="font-mono" /></Field>
        <Field className="gap-1.5"><FieldLabel>Czas badania</FieldLabel><Input defaultValue={t.time} disabled={dis} /></Field>
        <Field className="gap-1.5 sm:col-span-2"><FieldLabel>Baner (logo, nazwa, autorzy)</FieldLabel>{t.key === "b36" ? <img src="./b36-banner.png" alt="" className="w-full ring-1 ring-border" /> : <Button variant="outline" disabled={dis} className="w-fit"><FileArrowUpIcon data-icon="inline-start" />Wgraj baner (PNG/SVG)</Button>}</Field>
      </div>
    </Section>
  )
}
function LogicView({ def }: { def: any }) {
  const t = T(), v = editV(), data = dataOf(v), [, re] = useState(0)
  const file = (x: Version) => `logika-${SLUG_OF[t.key] ?? t.key}-v${x.n}.json`
  const logic = (x: Version) => JSON.stringify((defOf(t, x) as any)?.calculation ?? {}, null, 2)
  return (<>
    <Section eyebrow="Wynik" title="Logika i normy" desc="Logika to dane: kroki obliczeń z opisu narzędzia i tabele Pracowni. Bez edytora formuł — plik można pobrać, poprawić u siebie i wgrać jako nową wersję."
      action={<><Button variant="outline" size="sm" onClick={() => dl(file(v), logic(v))}><DownloadSimpleIcon data-icon="inline-start" />Pobierz plik logiki</Button><Button variant="outline" size="sm" disabled={ro()} onClick={() => toast.info("Wgrano nową wersję logiki (prototyp)", { description: "Uruchom porównanie wyników." })}><FileArrowUpIcon data-icon="inline-start" />Wgraj nową wersję</Button></>}>
      <CalcChain def={def} />
    </Section>
    <Section eyebrow="Dane Pracowni" title="Tabele" desc="Kliknij tabelę, aby zobaczyć jej pierwsze wiersze w wybranej grupie. Całą tabelę pobierzesz jako CSV (Excel).">
      {data ? <NormTables def={def} data={data} version={v.n} /> : <p className="text-xs text-muted-foreground">{SLUG_OF[t.key] ? "Dane narzędzia się wczytują…" : "Brak tabel. Wgraj plik logiki i tabele norm."}</p>}
    </Section>
    {data && activeVersion(t) && <Section eyebrow="Historia" title="Wersje logiki" action={<Button size="sm" variant="outline" onClick={() => { const da = dataOf(activeVersion(t)!), db = dataOf(editV()); if (!da || !db) return; const diff = da.cases.filter((c) => JSON.stringify(caseResult(da, c, todayISO())) !== JSON.stringify(caseResult(db, c, todayISO()))).map((c) => c.id); BS.cmpRun = { same: casesOf().length - diff.length, diff }; re((x) => x + 1) }}>Porównaj wyniki: v{activeVersion(t)!.n} ↔ v{v.n}</Button>}>
      <Table><TableHeader><TableRow><TableHead className={th}>Wersja</TableHead><TableHead className={th}>Wgrano</TableHead><TableHead className={th}>Status</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>{t.versions.map((x) => <TableRow key={x.n}><TableCell>logika v{x.n}</TableCell><TableCell>{x.date}</TableCell><TableCell><VerBadge s={x.status} /></TableCell><TableCell className="text-right"><Button size="xs" variant="outline" onClick={() => dl(file(x), logic(x))}><DownloadSimpleIcon />Pobierz</Button></TableCell></TableRow>)}</TableBody></Table>
      {BS.cmpRun && <p className={cn("mt-3 flex items-center gap-1.5 text-xs animate-in fade-in-0", BS.cmpRun.diff.length ? "text-warning" : "text-success")}>{BS.cmpRun.diff.length ? <WarningIcon weight="fill" /> : <CheckCircleIcon weight="fill" />}Porównanie na {casesOf().length} przypadkach: <b>{BS.cmpRun.same}/{casesOf().length} identycznych</b>{BS.cmpRun.diff.length > 0 && ` · różnice: ${BS.cmpRun.diff.join(", ")}`}</p>}
    </Section>}
  </>)
}
function DictView() {
  const v = editV(), data = dataOf(v)
  return (
    <Section eyebrow="Wynik" title="Słownik opisów" desc="Teksty raportu ze słownika Pracowni: klucz wybiera tekst, wersja zależy od płci osoby badanej. Tylko do odczytu — poprawiony słownik wgrywa się jako plik CSV w nowej wersji.">
      {data ? <DictionaryTable data={data} version={v.n} /> : <p className="text-xs text-muted-foreground"><BookOpenTextIcon className="mr-1 inline" />{SLUG_OF[T().key] ? "Dane narzędzia się wczytują…" : "To narzędzie nie ma jeszcze słownika."}</p>}
    </Section>
  )
}
function CasesView() {
  const [, re] = useState(0)
  const isB = BS.key === "b36", v = editV(), res: CasesRun | null = BS.casesRun?.ver === v ? BS.casesRun.run : null
  const run = () => { const r = runOf(v); if (!r) return; BS.casesRun = { ver: v, run: r }; re((x) => x + 1); (r.passed ? toast.success : toast.error)(`${r.ok}/${r.total} przypadków zgodnych`) }
  return (
    <Section eyebrow="Kontrola jakości" title="Przypadki testowe"
      desc={isB ? "Wypełnione arkusze z wynikami policzonymi przez Pracownię (kalkulator B3/6 v.07): STEN testów, skal i obszarów. Uruchamiane automatycznie przed każdą publikacją."
        : "Odpowiedzi A–W z kalkulatora Pracowni i oczekiwany tekst raportu: porównywany cały tekst. Uruchamiane automatycznie przed każdą publikacją."}
      action={<><Button variant="outline" size="sm"><FileArrowUpIcon data-icon="inline-start" />Wgraj przypadki</Button><Button size="sm" disabled={!dataOf(v)} onClick={run}><PlayIcon data-icon="inline-start" />Uruchom wszystkie</Button></>}>
      {res && <div className={cn("mb-3 flex flex-wrap items-center gap-3 border border-l-[3px] px-3 py-2 text-xs animate-in fade-in-0", res.passed ? "border-l-success bg-success/5" : "border-l-destructive bg-destructive/5")}>
        <div className="relative h-2 w-40 overflow-hidden bg-muted"><div className={cn("absolute inset-y-0 left-0", res.passed ? "bg-success" : "bg-destructive")} style={{ width: `${(res.ok / Math.max(1, res.total)) * 100}%` }} /></div>
        <b className={res.passed ? "text-success" : "text-destructive"}>{res.ok}/{res.total} zgodnych</b><span className="text-muted-foreground">v{v.n} · obliczone kodem aplikacji na tabelach {isB ? "norm" : "i słowniku"} tej wersji · {nowHM()}</span></div>}
      <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead className={th}>Przypadek</TableHead><TableHead className={th}>Wiek · płeć</TableHead>{isB && <><TableHead className={th}>Grupa norm</TableHead><TableHead className={th}>Oczekiwane obszary</TableHead></>}<TableHead className={th}>Wynik</TableHead></TableRow></TableHeader>
        <TableBody>{(res?.rows ?? runRowsIdle()).map((x) => (
          <TableRow key={x.id} className="align-top"><TableCell className="font-semibold">{x.id}</TableCell><TableCell className="whitespace-nowrap">{x.meta.replace(/^wiek /, "")}</TableCell>
            {isB && <><TableCell>{x.group ?? "–"}</TableCell>
              <TableCell><span className="flex gap-1">{x.areas.map((a, i) => <span key={a.label} title={`${a.label}: ${a.sten ?? "–"}`} className="inline-grid w-6 place-items-center text-[11px] font-bold text-white" style={{ background: a.sten == null ? "var(--muted-foreground)" : `var(--chart-${i + 1})`, opacity: a.sten == null ? 0.3 : 0.45 + (a.sten / 10) * 0.55 }}>{a.sten ?? "–"}</span>)}</span></TableCell></>}
            <TableCell className="whitespace-normal">{!res ? <span className="text-muted-foreground">—</span> : x.ok ? <Badge className="bg-success/10 text-success"><CheckCircleIcon weight="fill" />zgodny</Badge>
              : <div className="grid gap-1"><Badge variant="destructive"><WarningCircleIcon weight="fill" />{x.diffs.length} {x.diffs.length === 1 ? "różnica" : "różnic"}</Badge>
                <ul className="grid gap-0.5 text-[11px] text-destructive">{x.diffs.slice(0, 6).map((d, i) => <li key={i} className="break-words">{d}</li>)}{x.diffs.length > 6 && <li className="text-muted-foreground">… i {x.diffs.length - 6} więcej</li>}</ul></div>}</TableCell></TableRow>))}</TableBody></Table></div>
    </Section>
  )
}
/** The rows before a run: the cases of the version, without a status. */
function runRowsIdle() { const d = dataOf(editV()); return d ? d.cases.map((c) => ({ id: c.id, ...caseMeta(d, c, todayISO()), areas: Object.entries((c.expected.areas ?? {}) as Record<string, number | null>).map(([label, sten]) => ({ label, sten })), ok: false, diffs: [] })) : [] }
function VizView({ def }: { def: any }) {
  const isB = BS.key === "b36", dis = ro()
  const items = ["Baner narzędzia", "Komunikat w ramce (odpowiedzialność diagnosty)", "Podsumowanie metryczki: Osoba badana (pole do wpisania ręcznie), data urodzenia, data badania, wiek, płeć, kod", ...(isB ? ["Profil obszarów (STEN + przedziały ufności 90% i 95%)", "Profil skal pogrupowany według obszarów", "Tabela wyników z oznaczeniem mocnych i słabszych stron", "Tabela testów (w.s., w.p., suma)"] : ["Tabela B: wynik B → poziom klasy"]), "Opis wyników ze słownika (wersje: dziewczynka / chłopiec)", ...(isB ? ["Zalecenia"] : [])]
  let chart: ReactNode = null
  const data = isB ? peekToolData("b3-6") : null, c07 = data?.cases.find((c) => c.id === "b36-07")
  if (data && c07) { const r: any = caseResult(data, c07, todayISO())
    if (r.ok) chart = <div className="mt-4"><div className="overflow-x-auto ring-1 ring-border"><ScalesChart r={r} /></div><p className="mt-1.5 text-[11px] text-muted-foreground">Podgląd na danych przykładu b36-07. Kolory obszarów = <code>--chart-1..4</code> z motywu.</p></div> }
  return (<>
    <Section eyebrow="Ekran wyniku · PDF · e-mail" title="Wynik i raport" desc="Gotowe szablony (bez edytora wykresów). Ten sam raport na ekranie, w PDF i w e-mailu.">
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="grid gap-2"><span className="text-xs font-semibold">Elementy raportu</span>{items.map((x) => <Label key={x} className="items-start gap-2 font-normal leading-snug"><Checkbox defaultChecked disabled={dis} />{x}</Label>)}</div>
        <div className="text-xs leading-relaxed"><span className="font-semibold">Zasady</span>
          <ul className="mt-2 grid gap-1.5 text-muted-foreground">
            <li>Skale nieprzeprowadzane w danym wieku: „–”, na wykresie bez łączenia linii.</li>
            <li>Poziomy STEN: 1–2 niski · 3–4 poniżej przeciętnej · 5–6 przeciętny · 7–8 powyżej przeciętnej · 9–10 wysoki.</li>
            <li><Badge className="bg-success/10 text-success">mocna strona</Badge> STEN ≥ 7 · <Badge className="bg-warning/10 text-warning">słabsza strona</Badge> STEN ≤ 3 <i>(do potwierdzenia przez Pracownię)</i></li>
            <li>PDF: <code>raport_&#123;kod&#125;.pdf</code> · nadawca e-mail: <code>wyniki@pracowniatestow.pl</code></li>
          </ul></div>
      </div>
      {chart}
    </Section>
    <Section eyebrow="Raport" title="Szablon opisu" desc="Tekst raportu składany z szablonu i słownika opisów (jak w aplikacji). Pokazany tak, jak jest zapisany w wersji.">
      <ReportTemplate def={def} />
    </Section>
    <Section eyebrow="Raport" title="Zalecenia" desc="Reguły wyboru zaleceń po opisie wyników.">
      <RecommendationRules def={def} />
    </Section>
    </>
  )
}
function MsgView() {
  const dis = ro()
  const m: [string, string][] = [["Formularz niekompletny", MSG.form], ["Błędny lub zużyty kod", MSG.code], ["Wiek poza zakresem", MSG.age], ["Potwierdzenie przed przejściem dalej", MSG.confirm], ["Nie wszystkie pozycje", MSG.partial], ["Wyniki poza zakresem", MSG.scores], ["Pod polem liczbowym (szablon)", "Wpisz liczbę od {min} do {max}. Dozwolone wartości co {krok}."]]
  return (
    <Section eyebrow="Walidacja" title="Komunikaty walidacji" desc="Teksty ze specyfikacji Pracowni. Komunikat pod polem pojawia się po wyjściu z pola i mówi, jak poprawić wartość.">
      <div className="grid gap-4 sm:grid-cols-2">{m.map(([l, v]) => <Field key={l} className="gap-1.5"><FieldLabel>{l}</FieldLabel><Textarea defaultValue={v} disabled={dis} className="min-h-16" /></Field>)}</div>
    </Section>
  )
}
function VerBadge({ s }: { s: string }) {
  return s === "Aktywna" ? <Badge className="bg-success/10 text-success"><span className="size-1.5 rounded-full bg-success" />Aktywna</Badge> : s === "Szkic" ? <Badge variant="outline" className="border-dashed text-primary">Szkic</Badge> : <Badge variant="outline" className="text-muted-foreground"><ArchiveIcon />Archiwalna</Badge>
}
function VerView() {
  const t: Tool = T(), [, re] = useState(0)
  return (<>
    <Section eyebrow="Publikacja" title="Wersje, status i kody" desc="Aktywna jest zawsze jedna wersja. Nowa wersja powstaje jako kopia aktywnej i jest szkicem — niewidocznym dla diagnostów do czasu publikacji. Starszą wersję można przejrzeć i przywrócić do pracy."
      action={!draftVersion(t) && <Button size="sm" onClick={newDraft}><PlusIcon data-icon="inline-start" />Nowa wersja (szkic) z v{activeVersion(t)?.n}</Button>}>
      <Table><TableHeader><TableRow><TableHead className={th}>Wersja</TableHead><TableHead className={th}>Status</TableHead><TableHead className={th}>Data</TableHead><TableHead className={cn(th, "text-right")}>Badania</TableHead><TableHead className={th}>Wyniki</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>{t.versions.slice().reverse().map((v) => (
          <TableRow key={v.n} className={cn(v.status === "Archiwalna" && "text-muted-foreground", editV() === v && "bg-primary/5")}>
            <TableCell className="font-bold text-foreground">v{v.n}</TableCell><TableCell><VerBadge s={v.status} /></TableCell><TableCell>{v.date}</TableCell>
            <TableCell className="text-right">{EXAMS.filter((e) => e.tool === t.key && e.ver === v.n).length}</TableCell>
            <TableCell className="text-[11px]">{v.status === "Szkic" ? "tylko badania testowe" : "przypięte do v" + v.n}</TableCell>
            <TableCell className="space-x-1 text-right">
              <Button size="xs" variant="ghost" onClick={() => viewVer(v.n)}>{v.status === "Szkic" ? <><PencilSimpleIcon />Edytuj</> : <><EyeIcon />Podgląd</>}</Button>
              {v.status === "Archiwalna" && <Button size="xs" variant="outline" className="border-warning/40 text-warning hover:bg-warning/10 hover:text-warning" onClick={() => restoreVer(v.n)}><ArrowArcLeftIcon />Przywróć do pracy</Button>}
            </TableCell>
          </TableRow>
        ))}</TableBody></Table>
      {t.log.length > 0 && <>
        <Separator className="my-4" />
        <div className="mb-2 text-xs font-semibold">Historia publikacji</div>
        <ol className="grid gap-0 border-l pl-4">{t.log.map((l, i) => <li key={i} className="relative py-1.5 text-xs before:absolute before:top-3 before:-left-[21px] before:size-2 before:rounded-full before:bg-primary"><span className="mr-2 font-mono text-[11px] text-muted-foreground">{l.at}</span>{l.txt}<span className="ml-2 text-[11px] text-muted-foreground">{l.who}</span></li>)}</ol>
      </>}
    </Section>
    <Section eyebrow="Portal i kody" title="Status narzędzia">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field className="gap-1.5"><FieldLabel>Status w portalu</FieldLabel><Sel label="Status" size="default" value={t.status} items={[["Aktywne", "Aktywne"], ["Prace techniczne", "Prace techniczne"], ["Szkic", "Szkic"]]} onChange={(v) => { t.status = v; bump(); re((x) => x + 1); toast(`Status: ${v}`) }} /><Hint>„Prace techniczne”: karta widoczna, badania wstrzymane.</Hint></Field>
        <Field className="gap-1.5"><FieldLabel htmlFor="vp">Prefiks kodów</FieldLabel><Input id="vp" defaultValue={t.prefix} className="font-mono" onBlur={(e) => { t.prefix = e.target.value.trim().toUpperCase(); bump() }} /><Hint>np. DG10, SB5, B36</Hint></Field>
        <Field className="gap-1.5"><FieldLabel>Liczba cyfr w kodzie</FieldLabel><Sel label="Cyfry" size="default" value={String(t.digits)} items={[9, 10, 11, 12].map((d) => [String(d), String(d)])} onChange={(v) => { t.digits = +v; bump(); re((x) => x + 1) }} /><Hint>Pojemność: {(10 ** t.digits).toLocaleString("pl-PL")} kodów</Hint></Field>
      </div>
    </Section>
  </>)
}
