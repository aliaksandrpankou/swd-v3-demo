import { useState, type ReactNode } from "react"
import { ArrowRightIcon, CaretRightIcon, CheckIcon, ClockIcon, InfoIcon, LockKeyIcon, MagnifyingGlassIcon, ShieldWarningIcon, WarningIcon } from "@phosphor-icons/react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { confirm } from "@/components/confirm"
import { DISC, MSG } from "@/lib/content"
import { FRAMES, ORDER, TOOLS, activeVersion, bump, fmt, go, type Tool } from "@/lib/model"
import { MetricField, Err, Hint } from "./fields"
import { X, acceptCode, advance, checkMetric, computeB36, computeDkcp, currentAge, startExam, visible, type ExamState } from "./exam"
import { ageRangeText, b36Steps, checkStep, inactiveTests, numberError } from "@/lib/b36"
import { checkDkcpStep, dkcpNumberError, dkcpStep, optionDisabled, toggle } from "@/lib/dkcp"
import { SLUG_OF } from "@/lib/tool-data"
import { useToolData } from "@/lib/use-tool-data"
import type { AnswerItem } from "@/domain/tool-definition"
import { ageGroupFor } from "@/domain/age"
import { B36Result, DkcpResult } from "./Result"
import { cn } from "cn"

/* eslint-disable @typescript-eslint/no-explicit-any */
const BANNER = "./b36-banner.png"
export function PortalShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto bg-page print:overflow-visible print:bg-background" id="portal-scroll">
      <div id="scroll-top" />
      <header className="border-b bg-background print:hidden">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-5 py-3.5">
          <a href="#/" className="flex items-center gap-2 text-foreground no-underline">
            <span className="text-[22px] leading-none font-extrabold tracking-tight">// ptpip</span>
            <span className="text-[7px] leading-tight font-semibold tracking-wider uppercase text-muted-foreground">Pracownia testów<br />psychologicznych<br />i pedagogicznych</span>
          </a>
          <Separator orientation="vertical" className="h-6" />
          <span className="text-xs text-muted-foreground">System Wsparcia Diagnosty</span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 pt-7 pb-20 text-sm print:max-w-none print:p-0">{children}</main>
    </div>
  )
}

function Banner({ t }: { t: Tool }) {
  return t.key === "b36"
    ? <img src={BANNER} alt={t.full} className="mb-4 block h-auto w-full bg-background ring-1 ring-foreground/5 print:mb-3 print:ring-0" />
    : <div role="img" aria-label={t.full} className="mb-4 border border-dashed bg-background p-6 text-center print:mb-3 print:border-0 print:border-b-2 print:border-solid print:border-primary print:p-0 print:pb-2"><b className="print:text-[13pt]">{t.full}</b><div className="text-xs text-muted-foreground print:hidden">baner narzędzia (plik od Pracowni)</div></div>
}
function Disclaimer() {
  return (
    <div className="mb-5 flex gap-3 break-inside-avoid border border-destructive/25 print:mb-4 print:text-[9pt] border-l-[3px] border-l-destructive bg-background px-4 py-3 text-[13px] leading-relaxed text-foreground/80">
      <ShieldWarningIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
      <span>{DISC}</span>
    </div>
  )
}
function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warning" | "destructive" }) {
  const c = { info: "border-primary/25 border-l-primary bg-primary/5 [&>svg]:text-primary", warning: "border-warning/30 border-l-warning bg-warning/5 [&>svg]:text-warning", destructive: "border-destructive/30 border-l-destructive bg-destructive/5 text-destructive [&>svg]:text-destructive" }[tone]
  const Icon = tone === "info" ? InfoIcon : WarningIcon
  return <div role={tone === "destructive" ? "alert" : undefined} className={cn("flex gap-3 border border-l-[3px] px-4 py-3 text-[13px] leading-relaxed animate-in fade-in-0", c)}><Icon weight="fill" className="mt-0.5 size-4 shrink-0" /><div>{children}</div></div>
}

/* ---------------- home ---------------- */
export function PortalHome() {
  const [q, setQ] = useState("")
  const list = ORDER.map((k) => TOOLS[k]).filter((t) => activeVersion(t) && t.status !== "Szkic" && (t.short + " " + t.full).toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="grid gap-8 md:grid-cols-[1fr_1.15fr] animate-in fade-in-0">
      <div>
        <div className="mb-3 h-1 w-12 bg-primary" />
        <h1 className="mb-2 text-3xl font-bold tracking-tight">System Wsparcia Diagnosty</h1>
        <p className="mb-5 text-muted-foreground">Narzędzia online wspierające proces diagnozy i interpretacji wyników.</p>
        <Notice>
          <b className="text-foreground">Kody są jednorazowe.</b> Po zaakceptowaniu kodu nie wracaj w przeglądarce do poprzedniej strony — kod i wprowadzone wyniki zostaną utracone i potrzebny będzie nowy kod.
        </Notice>
      </div>
      <div className="flex flex-col gap-2.5">
        <div className="relative">
          <MagnifyingGlassIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Szukaj narzędzia" placeholder="Szukaj narzędzia" value={q} onChange={(e) => setQ(e.target.value)} className="h-9 bg-background pl-8 text-sm md:text-sm" />
        </div>
        {list.map((t) => t.status === "Prace techniczne" ? (
          <div key={t.key} className="flex items-center gap-3 border border-dashed bg-background/60 px-4 py-3.5 text-muted-foreground">
            <ClockIcon className="size-5" /><div className="flex-1"><div className="font-bold">{t.short}</div><div className="text-xs">Przerwa techniczna — wkrótce wracamy</div></div>
          </div>
        ) : (
          <a key={t.key} href={`#/t/${t.key}`} className="group flex items-center gap-4 bg-background px-4 py-3.5 text-foreground no-underline ring-1 ring-foreground/10 transition-all hover:-translate-y-px hover:shadow-md hover:ring-primary/40">
            <span className="grid size-10 shrink-0 place-items-center bg-primary/10 font-mono text-[11px] font-bold text-primary">{t.prefix}</span>
            <div className="min-w-0 flex-1">
              <div className="font-bold">{t.short}</div>
              <div className="truncate text-xs text-muted-foreground">{t.full}</div>
              <div className="mt-1 flex gap-2"><Badge variant="secondary">wiek {t.age}</Badge><Badge variant="outline" className="text-muted-foreground">{t.time}</Badge></div>
            </div>
            <CaretRightIcon className="size-4 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </a>
        ))}
        {!list.length && <p className="text-muted-foreground">Brak narzędzi dla „{q}”.</p>}
      </div>
    </div>
  )
}

/* ---------------- tool intro ---------------- */
export function ToolIntro({ k }: { k: string }) {
  const t = TOOLS[k]
  const { data } = useToolData(SLUG_OF[k] ?? "b3-6") // the tool's data start loading while the diagnostician reads the intro
  if (!t) return <p>Nie znaleziono narzędzia.</p>
  return (
    <div className="mx-auto max-w-3xl animate-in fade-in-0">
      <Banner t={t} /><Disclaimer />
      <h1 className="mb-1 border-t-[3px] border-primary pt-3 text-2xl font-bold tracking-tight">{t.full}</h1>
      <p className="mt-3 mb-5 text-muted-foreground">{t.desc}</p>
      <div className="mb-6 grid grid-cols-3 gap-px bg-border ring-1 ring-border">
        {[["Wiek", t.age], ["Czas badania", t.time], ["Wersja", "v" + activeVersion(t)!.n]].map(([a, b]) => (
          <div key={a} className="bg-background px-4 py-3"><div className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{a}</div><div className="font-mono font-semibold">{b}</div></div>
        ))}
      </div>
      <Notice tone="warning">Kod jest jednorazowy. Po jego zaakceptowaniu nie wracaj w przeglądarce do poprzedniej strony — wprowadzone dane zostaną utracone.</Notice>
      <Button size="lg" className="mt-6 h-10 px-5 text-sm" onClick={() => { if (data) startExam(k, { data }); go(`#/t/${k}/badanie`) }}>Rozpocznij badanie <ArrowRightIcon data-icon="inline-end" /></Button>
    </div>
  )
}

/* ---------------- examination ---------------- */
function Stepper({ E }: { E: ExamState }) {
  return (
    <nav aria-label="Etapy badania" className="my-5 grid print:hidden auto-cols-fr grid-flow-col gap-1.5">
      {E.steps.map((s, i) => {
        const st = i < E.step ? "done" : i === E.step ? "cur" : "todo"
        return (
          <div key={s} aria-current={st === "cur" ? "step" : undefined} className={cn("flex min-w-0 items-center gap-2 border-t-[3px] pt-2 text-xs transition-colors", st === "done" && "border-success text-foreground/70", st === "cur" && "border-primary font-semibold text-foreground", st === "todo" && "border-border text-muted-foreground/70")}>
            <span className={cn("grid size-5.5 shrink-0 place-items-center rounded-full border text-[11px] font-bold", st === "done" && "border-success bg-success text-success-foreground", st === "cur" && "border-primary bg-primary text-primary-foreground ring-4 ring-primary/10", st === "todo" && "bg-background")}>{st === "done" ? <CheckIcon weight="bold" className="size-3" /> : i + 1}</span>
            <span className={cn("truncate", st !== "cur" && "max-sm:hidden")}>{s}</span>
          </div>
        )
      })}
    </nav>
  )
}
export function ExamView({ k }: { k: string }) {
  const { data, error, retry } = useToolData(SLUG_OF[k] ?? "b3-6")
  if (!data) return <DataLoading error={error} retry={retry} />
  if (!X.exam || X.exam.tool !== k || X.exam.data !== data) startExam(k, { data, quiet: true })
  const E = X.exam!, t = TOOLS[E.tool], last = E.step === E.steps.length - 1
  let inner: ReactNode
  if (E.step === 0) inner = <MetricStep E={E} />
  else if (E.tool === "b36" && E.step === 1) inner = <ObsStep E={E} />
  else if (E.tool === "b36" && E.step === 2) inner = <ScoresStep E={E} />
  else if (E.tool === "dkcp" && E.step === 1) inner = <DkcpStep E={E} />
  else inner = E.tool === "b36" ? <B36Result E={E as any} /> : <DkcpResult E={E as any} />
  return (
    <div className={cn("mx-auto print:max-w-none", last ? "max-w-5xl" : "max-w-3xl")}>
      <Banner t={t} /><Disclaimer />
      <div className="border-t-[3px] border-primary pt-3 print:hidden">
        <h1 className="text-2xl font-bold tracking-tight">{t.full}</h1>
        <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">Wersja badania: v{E.ver}{E.test && <Badge className="bg-chart-3/10 text-chart-3">badanie testowe</Badge>}</div>
      </div>
      <Stepper E={E} />
      <div key={E.step} className="animate-in fade-in-0 slide-in-from-bottom-1">{inner}</div>
    </div>
  )
}
function DataLoading({ error, retry }: { error: string | null; retry: () => void }) {
  return (
    <div className="mx-auto max-w-3xl py-16 text-center text-muted-foreground" aria-live="polite">
      {error ? <Notice tone="destructive">Nie udało się wczytać danych narzędzia: {error} <Button variant="link" size="sm" onClick={retry}>Spróbuj ponownie</Button></Notice> : <span className="animate-pulse">Wczytywanie narzędzia…</span>}
    </div>
  )
}
function Progress({ done, total, label }: { done: number; total: number; label: string }) {
  const full = done >= total
  return (
    <div className={cn("flex items-center gap-2.5 text-xs", full ? "font-semibold text-success" : "text-muted-foreground")}>
      <div className="relative h-1.5 w-28 overflow-hidden bg-border"><div className={cn("absolute inset-y-0 left-0 transition-all", full ? "bg-success" : "bg-primary")} style={{ width: `${Math.round((done / Math.max(total, 1)) * 100)}%` }} /></div>
      {label} {done} z {total}
    </div>
  )
}
function Actions({ children, left }: { children: ReactNode; left?: ReactNode }) {
  return <div className="sticky bottom-0 z-10 -mx-5 mt-5 flex flex-wrap items-center justify-end gap-2 border-t bg-page/90 px-5 py-3 backdrop-blur max-sm:[&>button]:flex-1"><div className="mr-auto">{left}</div>{children}</div>
}
function NextBtn({ onClick, children = "Dalej" }: { onClick: () => void; children?: ReactNode }) {
  return <Button size="lg" className="h-10 px-5 text-sm" onClick={onClick}>{children} <ArrowRightIcon data-icon="inline-end" /></Button>
}
const lead = "mb-4 max-w-2xl text-[13.5px] leading-relaxed text-muted-foreground [&_b]:text-foreground"

/* step 1: metric + code */
function MetricStep({ E }: { E: ExamState }) {
  const byId = Object.fromEntries(E.def.metric.fields.map((f: any) => [f.id, f]))
  const { age, group } = currentAge(E)
  const set = (id: string, v: any) => { E.metric[id] = v; if (E.showErr) { delete E.errs[id]; if (id === "birthDate" || id === "examinationDate") delete E.errs.age }; bump() }
  const range = ageRangeText(E.def)
  const tool = TOOLS[E.tool]
  const frames = FRAMES[E.tool] || [{ title: "Osoba badana", fields: E.def.metric.fields.map((f: any) => f.id), age: true }]
  const frameDone = (fr: any) => fr.fields.map((id: string) => byId[id]).filter((f: any) => f && visible(f, E.metric) && f.required !== false).every((f: any) => { const v = E.metric[f.id]; return v != null && v !== "" && !(Array.isArray(v) && !v.length) })
  const doneCount = frames.filter(frameDone).length + (E.code.trim() ? 1 : 0)
  const onNext = () => {
    const { errs, age: a, c } = checkMetric(E); E.errs = errs; E.showErr = true
    if (Object.keys(errs).length) { bump(); setTimeout(() => (document.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus(), 30); return }
    acceptCode(E, c!, { months: a!.months, text: a!.text }); advance()
  }
  return (
    <>
      <p className={lead}><b>Dane metryczne.</b> Pola oznaczone <span className="text-destructive/70">*</span> są wymagane. Dane pozwalające zidentyfikować osobę badaną służą tylko do wydruku raportu.</p>
      {E.showErr && Object.keys(E.errs).length > 0 && <div className="mb-4"><Notice tone="destructive"><b>Błędnie uzupełniony formularz!</b> Nie wszystkie pola zostały prawidłowo uzupełnione. Prosimy uzupełnić brakujące dane lub poprawić ewentualne błędy.</Notice></div>}
      <div className="flex flex-col gap-3.5">
        {frames.map((fr, i) => {
          const ok = frameDone(fr), bad = E.showErr && (fr.fields.some((id) => E.errs[id]) || (!!fr.age && !!E.errs.age))
          return (
            <Card key={fr.title} className={cn("gap-3 transition-shadow focus-within:ring-2 focus-within:ring-primary/30", bad && "ring-destructive/30")}>
              <CardHeader className="flex items-center gap-2">
                <span className={cn("bg-muted px-1.5 font-mono text-[11px] font-semibold text-muted-foreground", ok && "bg-success/10 text-success")}>Ramka {i + 1}</span>
                <CardTitle className="text-sm font-bold">{fr.title}</CardTitle>
                {ok && <CheckIcon weight="bold" className="ml-auto size-4 text-success" aria-label="uzupełnione" />}
              </CardHeader>
              <CardContent>
                <div className="grid gap-x-7 gap-y-5 sm:grid-cols-2">
                  {fr.fields.map((id) => byId[id]).filter((f) => f && visible(f, E.metric)).map((f) => <MetricField key={f.id} f={f} vals={E.metric} err={E.errs[f.id]} onChange={set} />)}
                </div>
                {fr.age && (
                  <div aria-live="polite" className={cn("mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1 border px-4 py-2.5 text-[13px]", age ? (group ? "border-primary/25 bg-primary/5" : "border-destructive/30 bg-destructive/5") : "border-dashed bg-muted/40")}>
                    <span className="text-muted-foreground">Wiek w dniu badania:</span>
                    <b className={cn("font-mono text-xl", age ? (group ? "text-primary" : "text-destructive") : "text-muted-foreground/50")}>{age ? age.text : "–"}</b>
                    <span className="text-xs text-muted-foreground/80">lata;ukończone miesiące · liczony automatycznie</span>
                    {age && !group && <span className="w-full text-xs font-semibold text-destructive">UWAGA: wiek osoby badanej jest poza zakresem wiekowym narzędzia ({range})!</span>}
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
        <Card className={cn("gap-3 ring-primary/25 focus-within:ring-2 focus-within:ring-primary/40", E.errs.code && "ring-destructive/40")}>
          <CardHeader className="flex items-center gap-2">
            <span className="bg-primary/10 px-1.5 font-mono text-[11px] font-semibold text-primary">Ramka {frames.length + 1}</span>
            <CardTitle className="flex items-center gap-1.5 text-sm font-bold"><LockKeyIcon className="size-4 text-primary" /> Kod dostępu</CardTitle>
          </CardHeader>
          <CardContent>
            <Field data-invalid={!!E.errs.code || undefined} className="gap-1.5">
              <FieldLabel htmlFor="code" className="text-sm font-semibold text-foreground">Jednorazowy kod<span className="text-destructive/70">*</span></FieldLabel>
              <Input id="code" autoComplete="off" placeholder={tool.prefix + "0".repeat(tool.digits)} value={E.code} aria-invalid={!!E.errs.code || undefined}
                onChange={(e) => { E.code = e.target.value.toUpperCase(); if (E.showErr) delete E.errs.code; bump() }}
                className="h-10 max-w-72 font-mono text-base tracking-wider md:text-base" />
              <Hint>Kod zaczyna się od {tool.prefix} i ma {tool.digits} cyfr. Po akceptacji kod zostaje zużyty.</Hint>
              <Err>{E.errs.code}</Err>
            </Field>
          </CardContent>
        </Card>
      </div>
      <Actions left={<Progress done={doneCount} total={frames.length + 1} label="Ramki:" />}>
        <Button variant="outline" size="lg" className="h-10 text-sm" onClick={() => go(`#/t/${E.tool}`)}>Anuluj</Button>
        <NextBtn onClick={onNext} />
      </Actions>
    </>
  )
}

/* step 2 (B3/6): behaviour during the examination — the "observations" step of the definition */
function currentGroup(E: ExamState) { const g = ageGroupFor(E.accepted!.demographics.age, E.def.ageGroups as { id: string; from: string; to: string }[]); return g.ok ? g.group : E.def.ageGroups[0] }
function stepsOf(E: ExamState) { return b36Steps(E.def, currentGroup(E).id) }
const choiceLabel = (item: AnswerItem, v: string) => (item.kind !== "number" && item.optionLabels?.[v]) || v
function ObsStep({ E }: { E: ExamState }) {
  const st = stepsOf(E).find((s) => s.id === "observations")!
  const items = st.items.filter((i) => i.kind === "single")
  const filled = items.filter((f) => E.obs[f.id]).length
  const miss = E.showErr ? items.filter((f) => !E.obs[f.id]).map((f) => f.id) : []
  const onNext = () => {
    const r = checkStep(st, E.obs)
    if (r.status === "empty") return confirm({ title: st.emptyMessage ?? MSG.empty, icon: <InfoIcon />, cancel: "Chcę sprawdzić dane", ok: "Rozumiem, idź dalej", onOk: () => { E.obs = {}; E.skipObs = true; advance() } })
    if (r.status === "incomplete") {
      E.showErr = true; bump()
      return confirm({ title: MSG.partial, icon: <WarningIcon />, tone: "warning", body: <>Brakuje: <b className="text-foreground">{items.filter((f) => r.missing.includes(f.id)).map((f) => f.label).join(", ")}</b>. Uzupełnij wszystkie pozycje albo kliknij „Pomiń”.</>, cancel: "Chcę sprawdzić dane" })
    }
    if (r.status !== "ok") return
    confirm({ title: MSG.confirm, icon: <ShieldWarningIcon />, cancel: "Chcę sprawdzić dane", ok: "Rozumiem, idź dalej", onOk: () => { E.skipObs = false; advance() } })
  }
  return (
    <>
      <p className={lead}><b>{st.title}.</b> Zaznacz, jak funkcjonowała osoba badana podczas sesji diagnostycznej. Odpowiednie opisy pojawią się w generowanym opisie wyników. Po uzupełnieniu wszystkich pozycji kliknij „Dalej”. Jeśli nie chcesz, aby System Wsparcia Diagnosty stworzył opisy zachowania osoby badanej podczas badania, kliknij „Pomiń”.</p>
      <Card className="gap-0 py-0">
        {items.map((f, i) => {
          const set = !!E.obs[f.id], bad = miss.includes(f.id)
          return (
            <div key={f.id} data-missing={bad || undefined} className={cn("grid gap-x-4 gap-y-1 px-4 py-2.5 transition-colors sm:grid-cols-[190px_1fr]", i && "border-t", bad && "bg-destructive/5 shadow-[inset_3px_0_0_var(--destructive)]", !bad && "hover:bg-muted/40")}>
              <div id={"o-" + f.id} className={cn("flex items-center gap-1.5 pt-1.5 text-[13px] font-semibold", set ? "text-foreground" : "text-foreground/70")}>
                {set ? <CheckIcon weight="bold" className="size-3.5 text-success" /> : <span className="size-3.5" />}{f.label}
              </div>
              <RadioGroup aria-labelledby={"o-" + f.id} value={E.obs[f.id] ?? ""} onValueChange={(v) => { E.obs[f.id] = v as string; bump() }} className="flex flex-wrap gap-x-3 gap-y-0">
                {f.kind === "single" && f.options.map((o) => (
                  <Label key={o} className="cursor-pointer gap-2 px-2 py-1.5 text-[13px] font-normal whitespace-nowrap text-foreground/70 transition-colors hover:bg-muted hover:text-foreground has-data-checked:bg-primary/5 has-data-checked:font-semibold has-data-checked:text-primary">
                    <RadioGroupItem value={o} />{choiceLabel(f, o)}
                  </Label>
                ))}
              </RadioGroup>
            </div>
          )
        })}
      </Card>
      <Actions left={<Progress done={filled} total={items.length} label="Uzupełniono" />}>
        <Button variant="outline" size="lg" className="h-10 text-sm" onClick={() => confirm({ title: st.skipMessage ?? MSG.skip, icon: <InfoIcon />, cancel: "Chcę wprowadzić dane", ok: "Rozumiem, idź dalej", onOk: () => { E.obs = {}; E.skipObs = true; advance() } })}>Pomiń</Button>
        <NextBtn onClick={onNext} />
      </Actions>
    </>
  )
}

/* step 3 (B3/6): raw scores — the "tests" step of the definition, only the fields active for the age group */
function ScoresStep({ E }: { E: ExamState }) {
  const st = stepsOf(E).find((s) => s.id === "tests")!
  const g = currentGroup(E), off = inactiveTests(E.def, g.id)
  const filled = st.items.filter((f) => String(E.raw[f.id] ?? "").trim() !== "" && !numberError(f, E.raw[f.id])).length
  const nErr = Object.values(E.errs).filter(Boolean).length
  const focusFirst = () => setTimeout(() => (document.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus(), 30)
  const onNext = () => {
    const r = checkStep(st, E.raw)
    E.showErr = true
    E.errs = {}
    if (r.status === "empty" || r.status === "incomplete" || r.status === "out-of-range") {
      for (const f of st.items) { const m = numberError(f, E.raw[f.id], true); if (m) E.errs[f.id] = m }
      bump(); focusFirst(); return
    }
    if (r.status !== "ok") { bump(); return }
    confirm({ title: MSG.confirm, icon: <ShieldWarningIcon />, cancel: "Chcę sprawdzić dane", ok: "Rozumiem, idź dalej", onOk: () => { computeB36(E); advance() } })
  }
  const anyRange = Object.values(E.errs).some((m) => m && m !== "To pole jest wymagane.")
  return (
    <>
      <p className={lead}><b>Wyniki surowe testów.</b> Wpisz wyniki surowe (Ws) z arkusza odpowiedzi. Wiek <b className="font-mono">{E.age!.text}</b> — grupa norm <b className="font-mono">{g.from}–{g.to}</b>.</p>
      {off.length > 0 && <div className="mb-4"><Notice>Testy nieprzeprowadzane w tym wieku są ukryte: <b>{off.map((f) => f.label.split(".")[0]).join(", ")}</b>.</Notice></div>}
      {E.showErr && nErr > 0 && <div className="mb-4"><Notice tone="destructive">{anyRange ? MSG.scores : MSG.form} Popraw pola: {nErr}.</Notice></div>}
      <Card className="gap-0 py-0">
        <Table className="text-[13px]">
          <TableHeader><TableRow className="bg-muted/50 hover:bg-muted/50">
            <TableHead className="w-12 text-[11px] tracking-wide text-muted-foreground uppercase">Nr</TableHead>
            <TableHead className="text-[11px] tracking-wide text-muted-foreground uppercase">Test</TableHead>
            <TableHead className="text-right text-[11px] tracking-wide text-muted-foreground uppercase">Wynik surowy</TableHead>
            <TableHead className="text-[11px] tracking-wide text-muted-foreground uppercase max-sm:hidden">Zakres</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {st.items.map((f) => {
              if (f.kind !== "number") return null
              const label = f.label ?? f.id, n = label.split(".")[0], err = E.errs[f.id], v = E.raw[f.id] ?? "", ok = String(v).trim() !== "" && !numberError(f, v)
              return (
                <TableRow key={f.id} className="group/row align-top focus-within:bg-primary/5 hover:bg-muted/30">
                  <TableCell className={cn("pt-3.5 font-mono text-xs font-semibold", ok ? "text-success" : "text-muted-foreground/60")}>{n}</TableCell>
                  <TableCell className="pt-3.5 whitespace-normal">
                    <label htmlFor={"r-" + f.id}>{label.replace(/^\w+\.\s*/, "")}</label>
                    {err && <div id={"re-" + f.id}><Err>{err}</Err></div>}
                  </TableCell>
                  <TableCell className="text-right">
                    <Input id={"r-" + f.id} inputMode="decimal" autoComplete="off" value={v} aria-invalid={!!err || undefined} aria-describedby={err ? "re-" + f.id : undefined}
                      onChange={(e) => { E.raw[f.id] = e.target.value; bump() }}
                      onBlur={(e) => { const m = numberError(f, e.target.value); if (m) E.errs[f.id] = m; else delete E.errs[f.id]; bump() }}
                      className="ml-auto h-9 w-28 bg-background text-right font-mono text-sm md:text-sm" />
                  </TableCell>
                  <TableCell className="pt-3.5 font-mono text-xs text-muted-foreground/70 transition-colors group-focus-within/row:text-primary max-sm:hidden">{fmt(f.min)}–{fmt(f.max)}{(f.step ?? 1) !== 1 ? " · co " + fmt(f.step) : ""}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Card>
      <p className="mt-2.5 flex items-center gap-1.5 text-xs text-muted-foreground/80"><InfoIcon className="size-3.5" />Liczby dziesiętne wpisuj z przecinkiem lub kropką. Znak minus może być dowolny (-, −, –).</p>
      <Actions left={<Progress done={filled} total={st.items.length} label="Wpisano" />}><NextBtn onClick={onNext} /></Actions>
    </>
  )
}

/* step 2 (DKCP): answers A–W — the one form step of the definition; the rules (optional A and J, B 0–150,
   option 1 of C and G excludes the others) come from the definition through the domain */
const optCls = "cursor-pointer gap-2 px-2 py-1.5 font-mono text-[13px] font-normal text-foreground/70 hover:bg-muted has-data-checked:bg-primary/5 has-data-checked:font-semibold has-data-checked:text-primary has-disabled:cursor-not-allowed has-disabled:opacity-40"
function DkcpStep({ E }: { E: ExamState }) {
  const st = dkcpStep(E.data, E.accepted!.demographics)
  const req = st.items.filter((i) => i.required)
  const isSet = (i: AnswerItem) => { const v = E.ans[i.id]; return i.kind === "number" ? String(v ?? "").trim() !== "" && !dkcpNumberError(i, v) : Array.isArray(v) ? v.length > 0 : !!v }
  const filled = req.filter(isSet).length
  const missing = new Set(E.showErr ? req.filter((i) => !isSet(i) && !E.errs[i.id]).map((i) => i.id) : [])
  const focusFirst = () => setTimeout(() => (document.querySelector('[data-missing="true"] input, [aria-invalid="true"]') as HTMLElement | null)?.focus(), 30)
  const onNext = () => {
    const r = checkDkcpStep(st, E.ans)
    E.errs = {}
    for (const i of st.items) { const m = dkcpNumberError(i, E.ans[i.id]); if (m) E.errs[i.id] = m }
    if (r.status === "empty") { E.showErr = false; bump(); return confirm({ title: MSG.empty, icon: <InfoIcon />, cancel: "Chcę sprawdzić dane" }) }
    if (r.status === "incomplete") { E.showErr = true; bump(); focusFirst(); return confirm({ title: MSG.partial, icon: <WarningIcon />, tone: "warning", body: <>Brakuje: <b className="text-foreground">{r.missing.join(", ")}</b>.</>, cancel: "Chcę sprawdzić dane" }) }
    E.showErr = true
    if (r.status !== "ok") { bump(); focusFirst(); return }
    confirm({ title: MSG.confirm, icon: <ShieldWarningIcon />, cancel: "Chcę sprawdzić dane", ok: "Rozumiem, idź dalej", onOk: () => { computeDkcp(E); advance() } })
  }
  const rangeErr = Object.keys(E.errs).length > 0
  return (
    <>
      <p className={lead}><b>{st.title}.</b> Zaznacz odpowiedzi zgodnie z arkuszem. Pozycje {req.length < st.items.length ? st.items.filter((i) => !i.required).map((i) => i.id).join(" i ") : "–"} są nieobowiązkowe. W pozycjach wielokrotnego wyboru odpowiedź 1 może wykluczać pozostałe — wtedy są wyszarzone.</p>
      {E.showErr && rangeErr && <div className="mb-4"><Notice tone="destructive">{MSG.scores}</Notice></div>}
      {E.showErr && !rangeErr && missing.size > 0 && <div className="mb-4"><Notice tone="destructive">{MSG.partial}</Notice></div>}
      <Card className="gap-0 py-0">
        {st.items.map((f, i) => {
          const err = E.errs[f.id], v = E.ans[f.id], miss = missing.has(f.id)
          let ctl: ReactNode
          if (f.kind === "number") ctl = (
            <div className="flex items-center gap-2">
              <Input inputMode="numeric" autoComplete="off" aria-label={f.label ?? f.id} value={v ?? ""} aria-invalid={!!err || undefined} aria-describedby={err ? "de-" + f.id : undefined}
                onChange={(e) => { E.ans[f.id] = e.target.value; if (E.errs[f.id] && !dkcpNumberError(f, e.target.value)) delete E.errs[f.id]; bump() }}
                onBlur={(e) => { const m = dkcpNumberError(f, e.target.value); if (m) E.errs[f.id] = m; else delete E.errs[f.id]; bump() }}
                className="h-9 w-28 bg-background text-right font-mono text-sm md:text-sm" />
              <span className="font-mono text-xs text-muted-foreground">{fmt(f.min)}–{fmt(f.max)}</span>
            </div>
          )
          else if (f.kind === "multi") {
            const arr: string[] = v || []
            ctl = <div role="group" aria-labelledby={"d-" + f.id} className="flex flex-wrap gap-x-1 gap-y-0">{f.options.map((o) => (
              <Label key={o} className={optCls}>
                <Checkbox checked={arr.includes(o)} disabled={optionDisabled(f, arr, o)} onCheckedChange={(c) => { E.ans[f.id] = toggle(f, arr, o, !!c); bump() }} />{choiceLabel(f, o)}
              </Label>
            ))}</div>
          } else ctl = (
            <RadioGroup aria-labelledby={"d-" + f.id} value={v ?? ""} onValueChange={(nv) => { E.ans[f.id] = nv; bump() }} className="flex flex-wrap gap-x-1 gap-y-0">
              {f.options.map((o) => <Label key={o} className={optCls}><RadioGroupItem value={o} />{choiceLabel(f, o)}</Label>)}
            </RadioGroup>
          )
          return (
            <div key={f.id} data-missing={miss || undefined} className={cn("grid grid-cols-[52px_1fr] gap-3 px-4 py-2", i && "border-t", (err || miss) && "bg-destructive/5 shadow-[inset_3px_0_0_var(--destructive)]")}>
              <div id={"d-" + f.id} className="pt-1.5 font-mono text-sm font-bold text-primary">{f.label ?? f.id}{!f.required && <span className="ml-0.5 text-[10px] font-normal text-muted-foreground">opc.</span>}</div>
              <div>{ctl}{err && <div id={"de-" + f.id}><Err>{err}</Err></div>}</div>
            </div>
          )
        })}
      </Card>
      <Actions left={<Progress done={filled} total={req.length} label="Uzupełniono" />}><NextBtn onClick={onNext} /></Actions>
    </>
  )
}
export { Notice }
