import { useState } from "react"
import {
  ArrowSquareOutIcon, BarcodeIcon, DotsSixVerticalIcon, DownloadSimpleIcon, FlaskIcon, FolderOpenIcon, MagnifyingGlassIcon, PencilSimpleIcon,
  PlayIcon, PlusIcon, SignOutIcon, SquaresFourIcon, WarningIcon, CheckCircleIcon,
} from "@phosphor-icons/react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger,
} from "@/components/ui/sidebar"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Sel } from "@/components/sel"
import { AREAS } from "@/lib/content"
import { BATCHES, CODES, EXAMS, FRAMES, ORDER, TOOLS, activeVersion, bump, draftVersion, go, makeCode, mkVersion, plDate, slugify, todayISO } from "@/lib/model"
import { B36Result, DkcpResult } from "@/portal/Result"
import { startExam } from "@/portal/exam"
import { SLUG_OF, type ToolData } from "@/lib/tool-data"
import { onToolData, peekToolData, preloadToolData } from "@/lib/use-tool-data"
import { Builder, BS } from "./Builder"
import { cn } from "cn"

/* eslint-disable @typescript-eslint/no-explicit-any */
export const th = "text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
export function dl(name: string, text: string, type = "application/json") { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click() }
export function testTool(k: string) {
  const t = TOOLS[k], v = draftVersion(t) || activeVersion(t)
  if (!v) return toast.error("Brak wersji do przetestowania.")
  // The examination runs on the version's data: a draft's own copy (its changed fields apply at once), else the
  // published data once they are loaded, so the test flag is kept.
  const start = (data: ToolData) => { startExam(k, { ver: v.n, test: true, data }); location.hash = "#/t/" + k + "/badanie" }
  if (v.data) start(v.data)
  else { preloadToolData(SLUG_OF[k]); onToolData(SLUG_OF[k], start) }
  toast.info(`Test ${t.short} v${v.n}${v.status === "Szkic" ? " (szkic)" : ""}`, { description: "Badanie z kodem testowym — nie trafia do eksportu dla statystyków." })
}

export function AdminApp({ h }: { h: string }) {
  const m = h.match(/^#\/admin\/t\/(\w+)/)
  const act = h.startsWith("#/admin/kody") ? "k" : "t"
  const nav = [
    { k: "t", href: "#/admin", label: "Narzędzia", icon: <SquaresFourIcon /> },
    { k: "k", href: "#/admin/kody", label: "Kody i badania", icon: <BarcodeIcon /> },
  ]
  return (
    <SidebarProvider defaultOpen={false} className="min-h-0 flex-1 font-admin">
      <Sidebar collapsible="icon" className="top-10 h-[calc(100svh-2.5rem)]">
        <SidebarHeader>
          <SidebarMenu><SidebarMenuItem><SidebarMenuButton size="lg" tooltip="SWD · Administrator" render={<a href="#/admin" />}>
            <span className="grid size-8 shrink-0 place-items-center bg-primary text-[11px] font-bold text-primary-foreground">SWD</span>
            <span className="flex flex-col leading-tight"><b className="text-xs">SWD v3</b><span className="text-[10.5px] text-muted-foreground">Administrator</span></span>
          </SidebarMenuButton></SidebarMenuItem></SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Panel</SidebarGroupLabel>
            <SidebarGroupContent><SidebarMenu>
              {nav.map((n) => <SidebarMenuItem key={n.k}><SidebarMenuButton isActive={act === n.k} tooltip={n.label} render={<a href={n.href} />}>{n.icon}<span>{n.label}</span></SidebarMenuButton></SidebarMenuItem>)}
              <SidebarMenuItem><SidebarMenuButton tooltip="Podgląd portalu" render={<a href="#/" />}><ArrowSquareOutIcon /><span>Podgląd portalu</span></SidebarMenuButton></SidebarMenuItem>
            </SidebarMenu></SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem><SidebarMenuButton tooltip="admin@pracowniatestow.pl"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-chart-3/15 text-[9px] font-bold text-chart-3">AD</span><span className="truncate text-[11px]">admin@pracowniatestow.pl</span></SidebarMenuButton></SidebarMenuItem>
            <SidebarMenuItem><SidebarMenuButton tooltip="Wyloguj" onClick={() => toast("Wylogowano (prototyp).")}><SignOutIcon /><span>Wyloguj</span></SidebarMenuButton></SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-h-0 min-w-0 overflow-hidden bg-page">
        {m && TOOLS[m[1]] ? <Builder k={m[1]} /> : (
          <div className="min-h-0 flex-1 overflow-auto">
            <div className="flex h-12 items-center gap-2 border-b bg-background px-3"><SidebarTrigger /><span className="text-xs text-muted-foreground">{act === "k" ? "Kody i badania" : "Narzędzia"}</span></div>
            <div className="max-w-6xl p-6 pb-20 animate-in fade-in-0 max-sm:p-4 [&_[data-slot=table]]:text-[13px]">{act === "k" ? <CodesPage /> : <ToolsPage />}</div>
          </div>
        )}
      </SidebarInset>
    </SidebarProvider>
  )
}

/* ---------------- tools list ---------------- */
function toolStats(k: string) {
  const ex = EXAMS.filter((e) => e.tool === k && !e.test), d30 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)
  return { n30: ex.filter((e) => e.date >= d30).length, all: ex.length, free: CODES.filter((c) => c.tool === k && !c.used && !c.test).length }
}
function PageHead({ eyebrow, title, desc, action }: { eyebrow: string; title: string; desc: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end gap-3">
      <div className="min-w-64 flex-1"><div className="text-[10.5px] font-semibold tracking-widest text-primary uppercase">{eyebrow}</div><h1 className="mt-0.5 text-xl font-bold tracking-tight">{title}</h1><p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">{desc}</p></div>
      {action}
    </div>
  )
}
const ST_ACCENT: Record<string, string> = { Aktywne: "before:bg-success", "Prace techniczne": "before:bg-warning", Szkic: "before:bg-muted-foreground/40" }
function ToolsPage() {
  const [q, setQ] = useState(""), [st, setSt] = useState("Wszystkie"), [drag, setDrag] = useState<string | null>(null), [over, setOver] = useState<string | null>(null)
  const [openNew, setOpenNew] = useState(false)
  const list = ORDER.map((k) => TOOLS[k]).filter((t) => (st === "Wszystkie" || (st === "Szkice" ? draftVersion(t) || t.status === "Szkic" : t.status === st)) && (t.short + " " + t.full).toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <PageHead eyebrow="Narzędzia" title="Narzędzia diagnostyczne" desc="Kolejność kart = kolejność w portalu diagnosty. Przeciągnij kartę za uchwyt, aby ją zmienić." action={<Button onClick={() => setOpenNew(true)}><PlusIcon data-icon="inline-start" />Nowe narzędzie</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-72 max-sm:w-full"><MagnifyingGlassIcon className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" /><Input placeholder="Szukaj narzędzia" value={q} onChange={(e) => setQ(e.target.value)} className="bg-background pl-8" aria-label="Szukaj narzędzia" /></div>
        <div className="max-w-full overflow-x-auto"><ToggleGroup value={[st]} onValueChange={(v) => v[0] && setSt(v[0])} variant="outline" size="sm" className="bg-background">
          {["Wszystkie", "Aktywne", "Szkice", "Prace techniczne"].map((s) => <ToggleGroupItem key={s} value={s} className="px-3 data-pressed:bg-primary/10 data-pressed:text-primary">{s}</ToggleGroupItem>)}
        </ToggleGroup></div>
      </div>
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(330px,100%),1fr))]">
        {list.map((t) => {
          const s = toolStats(t.key), a = activeVersion(t), dr = draftVersion(t), i = ORDER.indexOf(t.key) + 1
          return (
            <Card key={t.key} draggable onDragStart={() => setDrag(t.key)} onDragEnd={() => { setDrag(null); setOver(null) }} onDragOver={(e) => { e.preventDefault(); setOver(t.key) }}
              onDrop={(e) => { e.preventDefault(); if (drag && drag !== t.key) { ORDER.splice(ORDER.indexOf(drag), 1); ORDER.splice(ORDER.indexOf(t.key), 0, drag); bump(); toast.success("Zmieniono kolejność", { description: "Portal pokazuje narzędzia w tej kolejności." }) } setOver(null) }}
              className={cn("relative gap-3 pb-0 transition-all before:absolute before:inset-x-0 before:top-0 before:h-[3px] hover:shadow-md", ST_ACCENT[t.status], drag === t.key && "opacity-40", over === t.key && drag !== t.key && "ring-2 ring-primary ring-offset-2")}>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <DotsSixVerticalIcon className="size-4 cursor-grab text-muted-foreground/50 hover:text-primary" aria-label="Przeciągnij" />
                  <span className="text-[11px] text-muted-foreground">{String(i).padStart(2, "0")}</span>
                  <Badge variant="outline" className={cn(t.status === "Aktywne" && "border-success/30 bg-success/10 text-success", t.status === "Prace techniczne" && "border-warning/30 bg-warning/10 text-warning")}><span className="size-1.5 rounded-full bg-current" />{t.status}</Badge>
                  <span className="flex-1" />
                  {a && <Badge className="bg-primary/10 text-primary">v{a.n} aktywna</Badge>}
                  {dr && <Badge variant="outline" className="border-dashed text-muted-foreground">v{dr.n} szkic</Badge>}
                </div>
                <div className="mt-2 flex items-center gap-2"><Badge variant="secondary" className="font-mono">{t.prefix}</Badge><CardTitle className="text-sm font-bold">{t.short}</CardTitle></div>
                <CardDescription className="line-clamp-2">{t.full}</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-3 border-y bg-muted/30 px-0">
                {[[s.n30, "badań / 30 dni"], [s.all, "badań łącznie"], [s.free, "wolnych kodów"]].map(([n, l], j) => (
                  <div key={j} className={cn("px-4 py-2.5", j < 2 && "border-r")}><b className={cn("block text-lg", j === 2 && (n as number) < 20 && "text-warning")}>{n}</b><span className="text-[11px] leading-tight text-muted-foreground">{l}</span></div>
                ))}
              </CardContent>
              <CardFooter className="flex-wrap gap-1.5 border-t-0 bg-transparent pt-0 pb-3">
                <Button size="sm" nativeButton={false} render={<a href={`#/admin/t/${t.key}`} />}><PencilSimpleIcon data-icon="inline-start" />Edytuj</Button>
                <Button size="sm" variant="outline" onClick={() => testTool(t.key)}><PlayIcon data-icon="inline-start" />Testuj</Button>
                <Button size="sm" variant="ghost" onClick={() => { CT.tool = t.key; go("#/admin/kody") }}><BarcodeIcon data-icon="inline-start" />Kody i badania</Button>
              </CardFooter>
            </Card>
          )
        })}
      </div>
      {!list.length && <Empty className="mt-6 border"><EmptyHeader><EmptyTitle>Brak narzędzi</EmptyTitle><EmptyDescription>Zmień filtr albo dodaj nowe narzędzie.</EmptyDescription></EmptyHeader></Empty>}
      <NewToolDialog open={openNew} onOpenChange={setOpenNew} />
    </>
  )
}
function NewToolDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [f, setF] = useState({ s: "", full: "", p: "", age: "" })
  const create = () => {
    if (!f.s.trim() || !f.p.trim()) { toast.error("Uzupełnij skrót i prefiks kodów."); return }
    const k = slugify(f.s) || "nowe", [from, to] = f.age.split(/[–-]/).map((x) => x.trim())
    const def = { slug: k, name: f.full || f.s, ageGroups: [{ id: "all", from: from || "0;0", to: to || "99;11" }], metric: { fields: [{ id: "birthDate", kind: "date", label: "Data urodzenia", required: true }, { id: "examinationDate", kind: "date", label: "Data badania", required: true }] }, form: { steps: [{ id: "krok1", title: "Wyniki surowe", skippable: false, fields: [] }] }, calculation: { tables: [], indicators: [], steps: [] }, report: { template: "", bySex: false, texts: [], resultsTable: { rows: [] } } }
    TOOLS[k] = { key: k, short: f.s, full: f.full || f.s, prefix: f.p.toUpperCase(), digits: 9, age: f.age || "–", time: "–", status: "Szkic", desc: "", versions: [mkVersion(1, "Szkic", def, plDate(todayISO()))], log: [] }
    FRAMES[k] = [{ title: "Osoba badana", fields: ["birthDate"] }, { title: "Badanie", fields: ["examinationDate"], age: true }]
    ORDER.push(k); onOpenChange(false); go("#/admin/t/" + k); toast.success("Utworzono szkic v1", { description: "Dodaj pola: wklej listę z arkusza lub z Excela." })
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="font-admin sm:max-w-md">
        <DialogHeader><DialogTitle>Nowe narzędzie</DialogTitle><DialogDescription>Narzędzie powstaje jako szkic v1 i nie jest widoczne w portalu do pierwszej publikacji.</DialogDescription></DialogHeader>
        <FieldGroup className="gap-3">
          <Field><FieldLabel htmlFor="nt-s">Skrót (na karcie)</FieldLabel><Input id="nt-s" placeholder="np. SB6/18" value={f.s} onChange={(e) => setF({ ...f, s: e.target.value })} /></Field>
          <Field><FieldLabel htmlFor="nt-f">Pełna nazwa</FieldLabel><Input id="nt-f" value={f.full} onChange={(e) => setF({ ...f, full: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field><FieldLabel htmlFor="nt-p">Prefiks kodów</FieldLabel><Input id="nt-p" placeholder="np. SB6" value={f.p} onChange={(e) => setF({ ...f, p: e.target.value })} /></Field>
            <Field><FieldLabel htmlFor="nt-a">Wiek (lata;mies.)</FieldLabel><Input id="nt-a" placeholder="6;0–18;11" value={f.age} onChange={(e) => setF({ ...f, age: e.target.value })} /></Field>
          </div>
        </FieldGroup>
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Anuluj</Button><Button onClick={create}>Utwórz szkic</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ---------------- codes & examinations (one place, feedback 07.12) ---------------- */
export const CT = { tool: "" as string, tab: "kody", st: "", q: "" }
function CodesPage() {
  useState(0)
  const [, setT] = useState(0); const re = () => setT((x) => x + 1)
  const [openExam, setOpenExam] = useState<string | null>(null), [gen, setGen] = useState(false)
  const q = CT.q.trim().toUpperCase(), hit = q.length >= 4 ? CODES.find((c) => c.code === q) : null
  const toolItems: [string, string][] = [["", "Wszystkie narzędzia"], ...ORDER.map((k) => [k, TOOLS[k].short] as [string, string])]
  const codes = CODES.filter((c) => (!CT.tool || c.tool === CT.tool) && (!CT.st || (CT.st === "wolne" ? !c.used && !c.test : CT.st === "uzyte" ? !!c.used : c.test)) && (!q || c.code.includes(q)))
  const exams = EXAMS.filter((e) => (!CT.tool || e.tool === CT.tool) && (!q || e.code.includes(q))).sort((a, b) => b.date.localeCompare(a.date))
  return (
    <>
      <PageHead eyebrow="Kody i badania" title="Kody dostępu i badania" desc="Sprawdź kod (np. gdy dzwoni diagnosta), wygeneruj nową partię, otwórz wynik, wyeksportuj dane." action={<Button onClick={() => setGen(true)}><PlusIcon data-icon="inline-start" />Generuj kody</Button>} />
      <Card className="mb-5 gap-2">
        <CardContent>
          <Label htmlFor="kq" className="mb-2 text-xs font-semibold">Szukaj kodu we wszystkich narzędziach</Label>
          <div className="relative max-w-md"><MagnifyingGlassIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" /><Input id="kq" autoComplete="off" placeholder={"np. " + CODES[0].code} value={CT.q} onChange={(e) => { CT.q = e.target.value; re() }} className="h-9 pl-8 text-sm tracking-wider uppercase" /></div>
          {hit && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-l-[3px] border-primary bg-primary/5 px-3 py-2 text-xs animate-in fade-in-0">
              <b className="font-mono text-sm">{hit.code}</b><span className="text-muted-foreground">· {TOOLS[hit.tool].short} · partia {hit.batch}</span>
              {hit.used ? <><Badge className="bg-muted text-foreground">użyty {plDate(hit.used.date)}</Badge><Button size="xs" variant="outline" onClick={() => setOpenExam(hit.used!.exam)}><FolderOpenIcon data-icon="inline-start" />Otwórz wynik</Button></> : <Badge className="bg-success/10 text-success">wolny — nie został jeszcze użyty</Badge>}
              {hit.test && <Badge className="bg-chart-3/10 text-chart-3">testowy</Badge>}
            </div>
          )}
          {!hit && q.length >= 6 && <p className="mt-2 flex items-center gap-1.5 text-xs text-destructive"><WarningIcon />Nie znaleziono kodu {q}.</p>}
        </CardContent>
      </Card>
      <Tabs value={CT.tab} onValueChange={(v) => { CT.tab = v as string; re() }}>
        <TabsList variant="line" className="mb-3">
          <TabsTrigger value="kody">Kody <Badge variant="secondary" className="ml-1">{codes.length}</Badge></TabsTrigger>
          <TabsTrigger value="badania">Badania <Badge variant="secondary" className="ml-1">{exams.length}</Badge></TabsTrigger>
          <TabsTrigger value="eksport">Eksport wyników</TabsTrigger>
        </TabsList>
        <TabsContent value="kody">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Sel label="Narzędzie" className="w-52 bg-background" value={CT.tool} items={toolItems} onChange={(v) => { CT.tool = v; re() }} />
            <ToggleGroup value={[CT.st]} onValueChange={(v) => { CT.st = v[0] ?? ""; re() }} variant="outline" size="sm" className="bg-background">
              {[["", "Wszystkie"], ["wolne", "Wolne"], ["uzyte", "Użyte"], ["testowe", "Testowe"]].map(([k, l]) => <ToggleGroupItem key={k || "all"} value={k} className="px-3 data-pressed:bg-primary/10 data-pressed:text-primary">{l}</ToggleGroupItem>)}
            </ToggleGroup>
            <span className="flex-1" />
            <Button variant="outline" size="sm" onClick={() => dl("kody.csv", "kod;narzedzie;partia;status;uzyty\n" + CODES.map((c) => `${c.code};${TOOLS[c.tool].short};${c.batch};${c.used ? "użyty" : "wolny"};${c.used ? c.used.date : ""}`).join("\n"), "text/csv")}><DownloadSimpleIcon data-icon="inline-start" />Eksportuj listę (CSV)</Button>
          </div>
          <Card className="gap-0 py-0">
            <Table>
              <TableHeader><TableRow className="bg-muted/40"><TableHead className={th}>Kod</TableHead><TableHead className={th}>Narzędzie</TableHead><TableHead className={th}>Partia</TableHead><TableHead className={th}>Status</TableHead><TableHead className={th}>Użyty</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>{codes.slice(0, 40).map((c) => (
                <TableRow key={c.code} className={cn(c.used && "text-muted-foreground")}>
                  <TableCell className="font-mono font-semibold text-foreground">{c.code}</TableCell><TableCell>{TOOLS[c.tool].short}</TableCell><TableCell className="text-[11px]">{c.batch}</TableCell>
                  <TableCell className="space-x-1">{c.used ? <Badge variant="secondary">użyty</Badge> : <Badge className="bg-success/10 text-success">wolny</Badge>}{c.test && <Badge className="bg-chart-3/10 text-chart-3">testowy</Badge>}</TableCell>
                  <TableCell>{c.used ? plDate(c.used.date) : "–"}</TableCell>
                  <TableCell className="text-right">{c.used?.exam && <Button size="xs" variant="ghost" onClick={() => setOpenExam(c.used!.exam)}><FolderOpenIcon data-icon="inline-start" />Otwórz wynik</Button>}</TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
            <div className="border-t px-3 py-2 text-[11px] text-muted-foreground">{codes.length} kodów{codes.length > 40 && " · pokazano 40"}</div>
          </Card>
          <h3 className="mt-6 mb-2 text-xs font-bold">Partie</h3>
          <Card className="gap-0 py-0"><Table>
            <TableHeader><TableRow className="bg-muted/40"><TableHead className={th}>Partia</TableHead><TableHead className={th}>Narzędzie</TableHead><TableHead className={cn(th, "text-right")}>Liczba kodów</TableHead><TableHead className={th}>Data</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>{BATCHES.map((b) => (
              <TableRow key={b.id}><TableCell>{b.id} {b.test && <Badge className="ml-1 bg-chart-3/10 text-chart-3">testowe</Badge>}</TableCell><TableCell>{TOOLS[b.tool].short}</TableCell><TableCell className="text-right">{b.n.toLocaleString("pl-PL")}</TableCell><TableCell>{b.date}</TableCell>
                <TableCell className="text-right"><Button size="xs" variant="outline" onClick={() => dl(b.id.replace(/\//g, "-") + ".csv", "kod;narzedzie;partia;testowy\n" + CODES.filter((c) => c.batch === b.id).map((c) => `${c.code};${TOOLS[c.tool].short};${c.batch};${c.test ? "tak" : "nie"}`).join("\n"), "text/csv")}><DownloadSimpleIcon data-icon="inline-start" />CSV</Button></TableCell></TableRow>
            ))}</TableBody>
          </Table></Card>
        </TabsContent>
        <TabsContent value="badania">
          <div className="mb-3"><Sel label="Narzędzie" className="w-52 bg-background" value={CT.tool} items={toolItems} onChange={(v) => { CT.tool = v; re() }} /></div>
          <Card className="gap-0 py-0"><Table>
            <TableHeader><TableRow className="bg-muted/40"><TableHead className={th}>Data</TableHead><TableHead className={th}>Narzędzie</TableHead><TableHead className={th}>Wersja</TableHead><TableHead className={th}>Kod</TableHead><TableHead className={th}>Wiek</TableHead><TableHead className={th}>Płeć</TableHead><TableHead className={th}>Obszary (P·M·ES·KE)</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>{exams.map((e) => (
              <TableRow key={e.id}>
                <TableCell>{plDate(e.date)}</TableCell><TableCell>{TOOLS[e.tool].short} {e.test && <Badge className="ml-1 bg-chart-3/10 text-chart-3">testowe</Badge>}</TableCell><TableCell><Badge variant="outline">v{e.ver}</Badge></TableCell>
                <TableCell className="font-mono">{e.code}</TableCell><TableCell>{e.age}</TableCell><TableCell>{({ female: "K", male: "M" } as any)[e.sex] || "–"}</TableCell>
                <TableCell>{e.tool === "b36" && e.result?.ok ? <span className="flex gap-1">{AREAS.map((a) => { const v = e.result.inactive.has(a.key) ? null : e.result.values[a.key]; return <span key={a.key} title={a.label} className="inline-grid w-6 place-items-center text-[11px] font-bold text-white" style={{ background: v == null ? "var(--muted-foreground)" : a.color, opacity: v == null ? 0.3 : 0.45 + (v / 10) * 0.55 }}>{v ?? "–"}</span> })}</span> : <span className="text-muted-foreground">opis słowny</span>}</TableCell>
                <TableCell className="text-right"><Button size="xs" variant="outline" onClick={() => setOpenExam(e.id)}><FolderOpenIcon data-icon="inline-start" />Otwórz wynik</Button></TableCell>
              </TableRow>
            ))}</TableBody>
          </Table></Card>
        </TabsContent>
        <TabsContent value="eksport"><ExportCard /></TabsContent>
      </Tabs>
      <ExamDialog id={openExam} onClose={() => setOpenExam(null)} />
      <GenerateDialog open={gen} onOpenChange={setGen} onDone={re} />
    </>
  )
}
function ExamDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const e = id ? EXAMS.find((x) => x.id === id) : null
  const E = e && { tool: e.tool, metric: e.metric, age: { text: e.age, months: e.months }, codeRec: { code: e.code }, result: e.result, ansNum: e.raw, ans: e.ans, example: e.example, skipObs: e.skipObs }
  return (
    <Dialog open={!!e} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-auto sm:max-w-5xl">
        {e && E && <>
          <DialogHeader><DialogTitle className="flex items-center gap-2">Wynik badania · {TOOLS[e.tool].short} <Badge variant="outline">v{e.ver}</Badge> <span className="font-mono text-muted-foreground">{e.code}</span>{e.test && <Badge className="bg-chart-3/10 text-chart-3">testowe</Badge>}</DialogTitle></DialogHeader>
          {e.tool === "b36" ? <B36Result E={E} compact /> : <DkcpResult E={E} compact />}
        </>}
      </DialogContent>
    </Dialog>
  )
}
function GenerateDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (v: boolean) => void; onDone: () => void }) {
  const [k, setK] = useState(CT.tool || "b36"), [n, setN] = useState("25000"), [test, setTest] = useState(false), [done, setDone] = useState<number | null>(null), [batch, setBatch] = useState("")
  const N = parseInt(n.replace(/\s/g, ""), 10)
  const run = () => {
    if (!(N >= 1 && N <= 4000000)) { toast.error("Podaj liczbę od 1 do 4 000 000."); return }
    const id = (test ? "T" : "P") + "-" + todayISO() + "/" + (BATCHES.length + 1); setBatch(id)
    let d = 0; const step = Math.max(5000, Math.ceil(N / 25)); setDone(0)
    const tick = setInterval(() => {
      d = Math.min(N, d + step); setDone(d)
      if (d >= N) { clearInterval(tick); BATCHES.unshift({ id, tool: k, n: N, date: plDate(todayISO()), test }); for (let i = 0; i < Math.min(N, 30); i++) CODES.unshift({ code: makeCode(k), tool: k, batch: id, test, used: null }); onDone(); toast.success(`Partia ${id}: ${N.toLocaleString("pl-PL")} kodów`) }
    }, 110)
  }
  const fin = done != null && done >= N
  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setDone(null) }}>
      <DialogContent className="font-admin sm:max-w-md">
        <DialogHeader><DialogTitle>Generuj kody dostępu</DialogTitle><DialogDescription>Od 1 do 4 000 000 w jednej partii. Duże partie generują się w tle — możesz zamknąć to okno.</DialogDescription></DialogHeader>
        <FieldGroup className="gap-3">
          <Field><FieldLabel>Narzędzie</FieldLabel><Sel label="Narzędzie" value={k} onChange={setK} size="default" items={ORDER.map((x) => [x, `${TOOLS[x].short} — prefiks ${TOOLS[x].prefix}, ${TOOLS[x].digits} cyfr`])} disabled={done != null} /></Field>
          <Field><FieldLabel htmlFor="g-n">Liczba kodów</FieldLabel><Input id="g-n" inputMode="numeric" value={n} onChange={(e) => setN(e.target.value)} disabled={done != null} /><FieldDescription>Unikalność kodów sprawdza baza danych.</FieldDescription></Field>
          <Label className="gap-2 font-normal"><Checkbox checked={test} onCheckedChange={(c) => setTest(!!c)} disabled={done != null} /><FlaskIcon className="text-chart-3" />Kody testowe (pomijane w eksporcie)</Label>
        </FieldGroup>
        {done != null && (
          <div className="animate-in fade-in-0">
            <div className="relative h-2 overflow-hidden bg-muted"><div className={cn("absolute inset-y-0 left-0 transition-all", fin ? "bg-success" : "bg-primary")} style={{ width: `${(done / N) * 100}%` }} /></div>
            <p className={cn("mt-1.5 flex items-center gap-1.5 text-[11px]", fin ? "text-success" : "text-muted-foreground")}>{fin && <CheckCircleIcon weight="fill" />}{done.toLocaleString("pl-PL")} / {N.toLocaleString("pl-PL")} kodów</p>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => { onOpenChange(false); setDone(null) }}>Zamknij</Button>
          {fin ? <Button onClick={() => { dl(batch.replace(/\//g, "-") + ".csv", "kod\n" + CODES.filter((c) => c.batch === batch).map((c) => c.code).join("\n"), "text/csv"); toast.info("W prototypie plik zawiera 30 przykładowych kodów.") }}><DownloadSimpleIcon data-icon="inline-start" />Pobierz CSV</Button>
            : <Button onClick={run} disabled={done != null}>Generuj</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
function ExportCard() {
  const [tools, setTools] = useState<string[]>([...ORDER]), [from, setFrom] = useState(new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10)), [to, setTo] = useState(todayISO()), [test, setTest] = useState(false)
  const rows = EXAMS.filter((e) => tools.includes(e.tool) && e.date >= from && e.date <= to && (test || !e.test))
  const run = () => {
    const tests = (peekToolData("b3-6")?.definition.form.steps.find((st) => st.id === "tests")?.fields ?? []).map((f) => f.id), scales = AREAS.flatMap((a) => a.scales), areas = AREAS.map((a) => a.key)
    const head = ["badanie", "narzedzie", "wersja", "kod", "testowe", "data", "wiek", "wiek_mies", "plec", ...tests.map((x: string) => "ws_" + x), ...tests.map((x: string) => "sten_" + x), ...scales.map((x) => "sten_" + x), ...areas.map((x) => "sten_" + x)]
    const val = (r: any, k: string) => (r && r.ok && r.inactive && !r.inactive.has(k) ? r.values[k] : "")
    const lines = rows.map((e) => [e.id, TOOLS[e.tool].short, e.ver, e.code, e.test ? 1 : 0, e.date, e.age, e.months, e.sex, ...tests.map((x: string) => (e.raw?.[x] != null ? String(e.raw[x]).replace(".", ",") : "")), ...tests.map((x: string) => val(e.result, "sten_" + x)), ...scales.map((x) => val(e.result, x)), ...areas.map((x) => val(e.result, x))].join(";"))
    dl("eksport-wynikow.csv", "﻿" + head.join(";") + "\n" + lines.join("\n"), "text/csv"); toast.success(`Wyeksportowano ${rows.length} badań`)
  }
  return (
    <Card>
      <CardHeader><CardTitle className="text-sm font-bold">Eksport wyników do analizy</CardTitle><CardDescription>Jedna linia = jedno badanie, jedna kolumna = jedno pole lub wynik. Szczegóły kolumn uzgodnimy ze statystykami.</CardDescription></CardHeader>
      <CardContent className="grid gap-5 sm:grid-cols-3">
        <div className="flex flex-col gap-2"><span className="text-xs font-semibold">Narzędzia</span>{ORDER.map((k) => <Label key={k} className="gap-2 font-normal"><Checkbox checked={tools.includes(k)} onCheckedChange={(c) => setTools(c ? [...tools, k] : tools.filter((x) => x !== k))} />{TOOLS[k].short}</Label>)}</div>
        <div className="flex flex-col gap-2"><span className="text-xs font-semibold">Okres</span><div className="flex items-center gap-1.5"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Od" /><span>–</span><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Do" /></div></div>
        <div className="flex flex-col gap-2"><span className="text-xs font-semibold">Opcje</span><Label className="gap-2 font-normal"><Checkbox checked={test} onCheckedChange={(c) => setTest(!!c)} />Dołącz badania testowe</Label><Label className="gap-2 font-normal text-muted-foreground"><Checkbox checked disabled />Ws + STEN + skale + obszary</Label><Label className="gap-2 font-normal text-muted-foreground"><Checkbox checked disabled />Numer wersji narzędzia</Label></div>
      </CardContent>
      <CardFooter className="gap-3"><Button onClick={run} disabled={!rows.length}><DownloadSimpleIcon data-icon="inline-start" />Eksportuj CSV</Button><span className="text-xs text-muted-foreground">{rows.length} badań w wybranym okresie</span></CardFooter>
    </Card>
  )
}
export { BS }
