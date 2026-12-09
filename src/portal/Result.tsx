import { useState, type ReactNode } from "react"
import { ArrowDownIcon, ArrowUpIcon, CaretDownIcon, EnvelopeSimpleIcon, FilePdfIcon, InfoIcon, SignOutIcon } from "@phosphor-icons/react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { confirm } from "@/components/confirm"
import { AREAS } from "@/lib/content"
import { fmt, go, levelOf, plDate } from "@/lib/model"
import { splitAtResultsTable, type TextReport } from "@/domain/report"
import type { B36View } from "@/lib/b36"
import type { DkcpOutcome } from "@/lib/dkcp"
import { X } from "./exam"
import { cn } from "cn"

/* eslint-disable @typescript-eslint/no-explicit-any */
export type ResultInput = { tool: string; metric: any; age: { text: string; months: number }; codeRec: { code: string }; result?: any; ansNum?: any; ans?: any; example: string | null; skipObs?: boolean }
const rowOf = (r: B36View, k: string) => r.rows.find((x) => x.indicator === k)
const labelOf = (r: B36View, k: string) => rowOf(r, k)?.label ?? k
type Item = { label: string; v?: number; ci?: any; group: string; color: string; inactive?: boolean }
function item(r: B36View, k: string, label: string, group: string, color: string): Item {
  if (r.inactive.has(k)) return { label, inactive: true, group, color }
  return { label, v: r.values[k], ci: r.intervals["pu_" + k], group, color }
}

/** STEN profile: STEN point + 90% box + 95% whiskers; skipped scales are gaps; area colours from --chart-1..4. */
export function StenChart({ items, colW = 70, groups, title }: { items: Item[]; colW?: number; groups?: { label: string; n: number; color: string }[]; title: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const L = 44, R = 128, T = groups ? 34 : 16, H = 270, B = groups ? 70 : 40, W = L + items.length * colW + R, X1 = W - R
  const y = (v: number) => T + (10.5 - v) * (H / 10)
  const bands: [number, number, string, string][] = [[1, 2, "niski", "var(--background)"], [3, 4, "poniżej przeciętnej", "var(--muted)"], [5, 6, "przeciętny", "color-mix(in oklch, var(--primary) 9%, transparent)"], [7, 8, "powyżej przeciętnej", "var(--muted)"], [9, 10, "wysoki", "var(--background)"]]
  const SH: Record<string, string> = { Motoryczny: "Motor.", "Emocjonalno-społeczny": "Emoc.-społ.", "Kompetencje edukacyjne": "Komp. eduk." }
  let gi = 0
  return (
    <svg viewBox={`0 0 ${W} ${T + H + B}`} role="img" aria-label={title} className="block h-auto w-full min-w-[620px] font-sans">
      {bands.map(([a, b, lab, fill]) => (
        <g key={lab}>
          <rect x={L} y={y(b + 0.5)} width={X1 - L} height={y(a - 0.5) - y(b + 0.5)} fill={fill} />
          <text x={X1 + 10} y={y((a + b) / 2) + 4} fontSize={10.5} fill="var(--muted-foreground)" fontWeight={a === 5 ? 600 : 400}>{lab}</text>
        </g>
      ))}
      <rect x={L} y={T} width={X1 - L} height={H} fill="none" stroke="var(--border)" />
      {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
        <g key={v}><line x1={L} x2={X1} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth={0.6} /><text x={L - 10} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--muted-foreground)">{v}</text></g>
      ))}
      <text x={12} y={T + H / 2} transform={`rotate(-90 12 ${T + H / 2})`} textAnchor="middle" fontSize={11} fill="var(--muted-foreground)">STEN</text>
      {groups?.map((g) => {
        const x0 = L + gi * colW, x1 = x0 + g.n * colW, first = gi === 0; gi += g.n
        const lab = g.label.length * 7 > x1 - x0 - 8 && SH[g.label] ? SH[g.label] : g.label
        return (
          <g key={g.label}>
            <text x={(x0 + x1) / 2} y={16} textAnchor="middle" fontSize={11} fontWeight={700} fill={g.color}><title>{g.label}</title>{lab}</text>
            <line x1={x0 + 4} x2={x1 - 4} y1={22} y2={22} stroke={g.color} strokeWidth={2} />
            {!first && <line x1={x0} x2={x0} y1={T - 4} y2={T + H + 8} stroke="var(--input)" strokeDasharray="3 3" />}
          </g>
        )
      })}
      {items.map((it, i) => {
        const prev = items[i - 1], cx = L + i * colW + colW / 2, px = cx - colW
        return prev && !prev.inactive && !it.inactive && prev.group === it.group
          ? <line key={"l" + i} x1={px} y1={y(prev.v!)} x2={cx} y2={y(it.v!)} stroke={it.color} strokeWidth={2} strokeOpacity={hover == null ? 0.9 : 0.25} />
          : null
      })}
      {items.map((it, i) => {
        const cx = L + i * colW + colW / 2
        const words = it.label.replace(/-/g, "-\u0001").split(/ |\u0001/), lines: string[] = []; let cur = ""
        const max = Math.max(8, Math.floor((colW - 6) / 6.2))
        for (const w of words) { const j = cur && !cur.endsWith("-") ? cur + " " + w : cur + w; if (j.length > max && cur) { lines.push(cur); cur = w } else cur = j }
        lines.push(cur)
        const dim = hover != null && hover !== i
        return (
          <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} style={{ opacity: dim ? 0.3 : 1, transition: "opacity .15s" }}>
            <rect x={cx - colW / 2} y={T} width={colW} height={H + B} fill="transparent" />
            {it.inactive ? <text x={cx} y={y(5.5) + 4} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)">–</text> : (() => {
              const c95 = it.ci?.[95], c90 = it.ci?.[90]
              return (
                <>
                  <title>{`${it.label}: STEN ${it.v} (${levelOf(it.v!)})${c90 ? `; PU 90%: ${fmt(c90[0], 1)}–${fmt(c90[1], 1)}; PU 95%: ${fmt(c95[0], 1)}–${fmt(c95[1], 1)}` : ""}`}</title>
                  {c95 && (() => { const a = Math.max(0.5, c95[0]), b = Math.min(10.5, c95[1]); return <><line x1={cx} x2={cx} y1={y(b)} y2={y(a)} stroke={it.color} /><line x1={cx - 7} x2={cx + 7} y1={y(b)} y2={y(b)} stroke={it.color} /><line x1={cx - 7} x2={cx + 7} y1={y(a)} y2={y(a)} stroke={it.color} /></> })()}
                  {c90 && (() => { const a = Math.max(0.5, c90[0]), b = Math.min(10.5, c90[1]); return <rect x={cx - 8} y={y(b)} width={16} height={y(a) - y(b)} fill="var(--background)" stroke={it.color} strokeWidth={1.4} /> })()}
                  <rect x={cx - 5} y={y(it.v!) - 5} width={10} height={10} fill={it.color} />
                  <text x={cx + 12} y={y(it.v!) - 7} fontSize={11} fontWeight={700} fill="var(--foreground)">{it.v}</text>
                </>
              )
            })()}
            {lines.slice(0, 4).map((ln, j) => <text key={j} x={cx} y={T + H + 18 + j * 13} textAnchor="middle" fontSize={10.5} fill={hover === i ? it.color : "var(--foreground)"} fontWeight={hover === i ? 700 : 400}>{ln}</text>)}
          </g>
        )
      })}
    </svg>
  )
}
function Legend() {
  return (
    <div className="mb-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5"><i className="size-2.5 bg-foreground" />STEN</span>
      <span className="inline-flex items-center gap-1.5"><i className="h-3.5 w-2.5 border border-foreground bg-background" />przedział ufności 90%</span>
      <span className="inline-flex items-center gap-1.5"><i className="h-3.5 w-px bg-foreground" />przedział ufności 95%</span>
      <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-3.5 bg-primary/10" />norma (STEN 5–6)</span>
      <span>– nie dotyczy wieku</span>
      <span className="ml-auto flex flex-wrap gap-3">{AREAS.map((a) => <span key={a.key} className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ background: a.color }} />{a.label}</span>)}</span>
    </div>
  )
}
function Sec({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return <h3 className="mt-8 mb-3 flex items-baseline gap-2.5 text-base font-bold"><span className="h-4 w-1 self-center bg-primary" />{children}{extra && <span className="text-xs font-normal text-muted-foreground">{extra}</span>}</h3>
}
function Summary({ E }: { E: ResultInput }) {
  const sex = ({ female: "kobieta", male: "mężczyzna" } as any)[E.metric.sex] || "–"
  const cells: [string, ReactNode][] = [["Osoba badana", E.metric.firstName || <span className="block h-5 border-b border-dotted border-muted-foreground" />], ["Data urodzenia", plDate(E.metric.birthDate)], ["Data badania", plDate(E.metric.examinationDate)], ["Wiek", <span className="font-mono font-semibold">{E.age.text}</span>], ["Płeć", sex], ["Badający", E.metric.examiner || "–"], ["Kod badania", <span className="font-mono">{E.codeRec.code}</span>]]
  return (
    <div className="grid grid-cols-2 gap-px border-t-[3px] border-primary bg-border ring-1 ring-border sm:grid-cols-4">
      {cells.map(([a, b]) => <div key={a} className="bg-background px-3 py-2.5 text-[13px]"><div className="text-[10.5px] font-semibold tracking-wide text-muted-foreground uppercase">{a}</div>{b}</div>)}
    </div>
  )
}
function Mark({ v }: { v: number }) {
  if (v >= 7) return <Badge className="bg-success/10 text-success"><ArrowUpIcon weight="bold" />mocna strona</Badge>
  if (v <= 3) return <Badge className="bg-warning/10 text-warning"><ArrowDownIcon weight="bold" />słabsza strona</Badge>
  return null
}
function ResultTable({ r }: { r: B36View }) {
  const th = "text-[11px] tracking-wide text-muted-foreground uppercase"
  const tr = (k: string, label: string, area: boolean, color: string) => {
    if (r.inactive.has(k)) return <TableRow key={k} className="text-muted-foreground/60"><TableCell className={cn(area ? "font-bold" : "pl-7")}>{label}</TableCell><TableCell className="text-right">–</TableCell><TableCell className="text-right">–</TableCell><TableCell>nie dotyczy</TableCell><TableCell /><TableCell /><TableCell /></TableRow>
    const row = rowOf(r, k), v = r.values[k], iv = r.intervals["pu_" + k], ws = row?.ws && !r.inactive.has(row.ws) ? r.values[row.ws] : null
    return (
      <TableRow key={k} className={cn(area && "bg-muted/40 font-bold hover:bg-muted/60")}>
        <TableCell className={cn("whitespace-normal", !area && "pl-7")}>{area && <i className="mr-2 inline-block size-2.5 rounded-full align-middle" style={{ background: color }} />}{label}</TableCell>
        <TableCell className="text-right font-mono text-muted-foreground">{ws == null ? "—" : fmt(ws)}</TableCell>
        <TableCell className="text-right font-mono text-sm font-bold">{v}</TableCell>
        <TableCell className={cn(v <= 3 && "text-warning", v >= 7 && "text-success")}>{levelOf(v)}</TableCell>
        <TableCell className="text-right font-mono text-muted-foreground">{iv?.[90] ? `${fmt(iv[90][0], 1)}–${fmt(iv[90][1], 1)}` : "–"}</TableCell>
        <TableCell className="text-right font-mono text-muted-foreground">{iv?.[95] ? `${fmt(iv[95][0], 1)}–${fmt(iv[95][1], 1)}` : "–"}</TableCell>
        <TableCell><Mark v={v} /></TableCell>
      </TableRow>
    )
  }
  return (
    <Card className="gap-0 overflow-x-auto py-0">
      <Table className="text-[13px]">
        <TableHeader><TableRow className="bg-muted/50 hover:bg-muted/50"><TableHead className={th}>Obszar / skala</TableHead><TableHead className={cn(th, "text-right")}>Suma STEN testów</TableHead><TableHead className={cn(th, "text-right")}>STEN</TableHead><TableHead className={th}>Poziom</TableHead><TableHead className={cn(th, "text-right")}>PU 90%</TableHead><TableHead className={cn(th, "text-right")}>PU 95%</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>{AREAS.map((a) => [tr(a.key, labelOf(r, a.key), true, a.color), ...a.scales.map((k) => tr(k, labelOf(r, k), false, a.color))])}</TableBody>
      </Table>
    </Card>
  )
}
function TestsTable({ E, r }: { E: ResultInput; r: B36View }) {
  return (
    <Table className="text-[13px]">
      <TableHeader><TableRow><TableHead className="text-[11px] text-muted-foreground uppercase">Test</TableHead><TableHead className="text-right text-[11px] text-muted-foreground uppercase">Wynik surowy</TableHead><TableHead className="text-right text-[11px] text-muted-foreground uppercase">STEN</TableHead><TableHead className="text-[11px] text-muted-foreground uppercase">Poziom</TableHead></TableRow></TableHeader>
      <TableBody>{r.tests.map((f) => {
        const k = "sten_" + f.id
        if (r.inactive.has(k)) return <TableRow key={f.id} className="text-muted-foreground/60"><TableCell>{f.label}</TableCell><TableCell className="text-right">–</TableCell><TableCell className="text-right">–</TableCell><TableCell>nie dotyczy wieku</TableCell></TableRow>
        return <TableRow key={f.id}><TableCell className="whitespace-normal">{f.label}</TableCell><TableCell className="text-right font-mono">{fmt(E.ansNum?.[f.id])}</TableCell><TableCell className="text-right font-mono font-bold">{r.values[k]}</TableCell><TableCell>{levelOf(r.values[k])}</TableCell></TableRow>
      })}</TableBody>
    </Table>
  )
}
function ResultActions({ E }: { E: ResultInput }) {
  const [mail, setMail] = useState("")
  return (
    <Card className="mt-8 gap-3 bg-muted/40 print:hidden">
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="lg" className="h-9 text-[13px]" onClick={() => window.print()}><FilePdfIcon data-icon="inline-start" />Eksportuj do PDF</Button>
          <span className="font-mono text-xs text-muted-foreground">raport_{E.codeRec.code}.pdf</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input type="email" aria-label="Adres e-mail do wysyłki raportu" placeholder="Adres e-mail, np. diagnosta@poradnia.pl" value={mail} onChange={(e) => setMail(e.target.value)} className="h-9 max-w-80 bg-background text-[13px] md:text-[13px]" />
          <Button variant="outline" size="lg" className="h-9 text-[13px]" onClick={() => {
            if (!/^\S+@\S+\.\S+$/.test(mail)) { toast.error("Wpisz poprawny adres e-mail."); return }
            confirm({ title: "Raport został wysłany na podany adres e-mail.", icon: <EnvelopeSimpleIcon />, body: "Jeśli nie odnajdujesz wiadomości w skrzynce odbiorczej, sprawdź folder SPAM.", cancel: "Zamknij", ok: "OK", onOk: () => undefined })
          }}><EnvelopeSimpleIcon data-icon="inline-start" />Wyślij raport e-mailem</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><InfoIcon className="size-3.5" />Raport nie jest przechowywany. Po zamknięciu strony nie będzie można do niego wrócić.</span>
          <Button size="lg" className="ml-auto h-9 text-[13px]" onClick={() => { X.exam = null; go("#/") }}><SignOutIcon data-icon="inline-start" />Zakończ</Button>
        </div>
      </CardContent>
    </Card>
  )
}
/** The report text as the app's domain builds it: the description, then the recommendations (heading + items). */
function Description({ paras, recs }: { paras: readonly string[]; recs: readonly string[] }) {
  const [heading, ...items] = recs
  return (
    <>
      <Sec>Opis wyników</Sec>
      <div className="border-l-[3px] border-primary/20 pl-4 text-[13.5px] leading-[1.75] text-foreground/85 [&>p]:mb-3 [&>p:first-child]:text-foreground">
        {paras.map((p, i) => <p key={i}>{p}</p>)}
      </div>
      {items.length > 0 && (<>
        <Sec>{heading.replace(/:$/, "")}</Sec>
        <ol className="grid gap-2">{items.map((x, i) => {
          const m = /^(\d+)\.\s+/.exec(x), bullet = x.startsWith("•")
          return <li key={i} className="flex gap-3 bg-muted/40 px-3 py-2.5 text-[13.5px] leading-relaxed ring-1 ring-border"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">{m ? m[1] : bullet ? "•" : i + 1}</span>{m ? x.slice(m[0].length) : bullet ? x.replace(/^•\s*/, "") : x}</li>
        })}</ol>
      </>)}
    </>
  )
}
export function B36Result({ E, compact }: { E: ResultInput; compact?: boolean }) {
  const r = E.result as B36View | { ok: false; error: string } | undefined
  if (!r || !r.ok) return <ResultError message={r?.error ?? "Brak wyniku badania."} />
  const d = splitAtResultsTable(r.report)
  return (
    <article className={cn("bg-background", !compact && "p-6 ring-1 ring-foreground/10 max-sm:p-3")}>
      {!compact && <h2 className="mb-4 text-center text-sm font-bold tracking-[0.12em] text-muted-foreground">SYSTEM WSPARCIA DIAGNOSTY</h2>}
      <Summary E={E} />
      <Sec extra={`grupa norm ${r.group.from}–${r.group.to}`}>Profil obszarów</Sec>
      <Legend />
      <div className="overflow-x-auto ring-1 ring-border"><StenChart title="Profil obszarów" colW={150} items={AREAS.map((a) => item(r, a.key, labelOf(r, a.key), "a", a.color))} /></div>
      <Sec>Profil skal</Sec>
      <div className="overflow-x-auto ring-1 ring-border"><StenChart title="Profil skal" colW={72} groups={AREAS.map((a) => ({ label: labelOf(r, a.key), n: a.scales.length, color: a.color }))} items={AREAS.flatMap((a) => a.scales.map((k) => item(r, k, labelOf(r, k), a.key, a.color)))} /></div>
      <Sec>Tabela wyników</Sec>
      <ResultTable r={r} />
      <Collapsible className="mt-3">
        <CollapsibleTrigger render={<Button variant="ghost" size="sm" className="group/c text-muted-foreground" />}><CaretDownIcon className="transition-transform group-data-panel-open/c:rotate-180" />Wyniki testów (Ws → STEN)</CollapsibleTrigger>
        <CollapsibleContent className="mt-2 ring-1 ring-border"><TestsTable E={E} r={r} /></CollapsibleContent>
      </Collapsible>
      <Description paras={d.before} recs={d.after} />
      {!compact && <ResultActions E={E} />}
    </article>
  )
}
function ResultError({ message }: { message: string }) {
  return <div role="alert" className="flex gap-3 border border-l-[3px] border-destructive/30 border-l-destructive bg-destructive/5 px-4 py-3 text-[13px] leading-relaxed text-destructive"><InfoIcon weight="fill" className="mt-0.5 size-4 shrink-0" /><div><b>Nie można wyświetlić wyniku.</b> {message}</div></div>
}
/** The header table of the report as the definition describes it (Imię | Diagnosta, Wiek, Data urodzenia | Data badania). */
function ReportHeader({ report, code }: { report: TextReport; code: string }) {
  const cells = [...report.header.flat(), { label: "Kod badania", value: code, blank: false }]
  return (
    <div className="grid grid-cols-2 gap-px border-t-[3px] border-primary bg-border ring-1 ring-border sm:grid-cols-3">
      {cells.map((c) => (
        <div key={c.label} className="bg-background px-3 py-2.5 text-[13px]">
          <div className="text-[10.5px] font-semibold tracking-wide text-muted-foreground uppercase">{c.label.replace(/:$/, "")}</div>
          {c.blank || !c.value ? <span className="block h-5 border-b border-dotted border-muted-foreground" /> : <span className={cn(c.label === "Kod badania" && "font-mono", /^Wiek/.test(c.label) && "font-mono font-semibold")}>{c.value}</span>}
        </div>
      ))}
    </div>
  )
}
export function DkcpResult({ E, compact }: { E: ResultInput; compact?: boolean }) {
  const r = E.result as DkcpOutcome | undefined
  if (!r || !r.ok) return <ResultError message={r?.error ?? "Brak wyniku badania."} />
  return (
    <article className={cn("bg-background", !compact && "p-6 ring-1 ring-foreground/10 max-sm:p-3")}>
      {!compact && <h2 className="mb-4 text-center text-sm font-bold tracking-[0.12em] text-muted-foreground">{r.report.heading}</h2>}
      <ReportHeader report={r.report} code={E.codeRec.code} />
      <Description paras={r.report.paragraphs} recs={[]} />
      {!compact && <ResultActions E={E} />}
    </article>
  )
}
