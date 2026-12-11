import { useState, type ReactNode } from "react"
import { ArrowDownIcon, ArrowUpIcon, CaretDownIcon, EnvelopeSimpleIcon, FilePdfIcon, InfoIcon, SignOutIcon } from "@phosphor-icons/react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { confirm } from "@/components/confirm"
import { AREAS } from "@/lib/content"
import { isEmail } from "@/lib/email"
import { fmt, go, plDate } from "@/lib/model"
import { SYSTEM_TEXTS } from "@/domain/examination"
import { splitAtResultsTable, type ResultsRow, type TextReport } from "@/domain/report"
import type { B36View, Interval } from "@/lib/b36"
import type { DkcpOutcome } from "@/lib/dkcp"
import { X } from "./exam"
import { cn } from "cn"

const TEXTS = SYSTEM_TEXTS.report

/* eslint-disable @typescript-eslint/no-explicit-any */
export type ResultInput = { tool: string; def?: any; metric: any; age: { text: string; months: number }; codeRec: { code: string }; result?: any; ansNum?: any; ans?: any; example: string | null; skipObs?: boolean }

/* ---------------- B3/6: indicators as the report names them ---------------- */

const LETTERS = "abcdefghijklmnopqrstuvwxyz"
/** Scales a–m in the pattern's order (area by area), then the areas P, M, ES, KE. */
const SCALES = AREAS.flatMap((a) => a.scales.map((key) => ({ key, area: a })))

type Indicator = { key: string; label: string; tag: string; row?: ResultsRow; v?: number; ci?: Interval; color: string; group: string }

/** One indicator: its name and table row from the report (`report.resultsTable`), its STEN and intervals from the calculation. */
function indicator(r: B36View, key: string, tag: string, color: string, group: string): Indicator {
  const i = r.rows.findIndex((d) => d.indicator === key)
  const row = r.report.resultsTable?.[i]
  const active = !r.inactive.has(key) && typeof r.values[key] === "number"
  return { key, tag, label: row?.label ?? r.rows[i]?.label ?? key, row, color, group, v: active ? r.values[key] : undefined, ci: active ? r.intervals["pu_" + key] : undefined }
}
const scalesOf = (r: B36View) => SCALES.map((s, i) => indicator(r, s.key, LETTERS[i], s.area.color, s.area.key))
const areasOf = (r: B36View) => AREAS.map((a) => indicator(r, a.key, a.short, a.color, a.key))

/* ---------------- STEN chart ---------------- */

type Band = { readonly from: number; readonly to: number; readonly label: string }
const BAND_FILL = ["transparent", "var(--muted)", "color-mix(in oklch, var(--primary) 10%, transparent)", "var(--muted)", "transparent"]

/** Breaks a label into lines of at most `max` characters, at spaces and after hyphens. */
function wrap(text: string, max: number): string[] {
  const words = text.replace(/-/g, "-\u0001").split(/ |\u0001/), lines: string[] = []
  let cur = ""
  for (const w of words) {
    const joined = cur && !cur.endsWith("-") ? `${cur} ${w}` : cur + w
    if (joined.length > max && cur) { lines.push(cur); cur = w } else cur = joined
  }
  return [...lines, cur]
}

/**
 * STEN profile as in the client's pattern: STEN point with its value, 90% box, 95% whiskers, level bands
 * (5–6 strongest). Points of one area are joined; an inactive scale is a dash and is never joined.
 * `areas` given: scale names stand rotated above the grid (a., b., …) and the areas P/M/ES/KE run below it.
 */
function StenChart({ title, items, bands, colW, areas, className }: { title: string; items: Indicator[]; bands: readonly Band[]; colW: number; areas?: typeof AREAS; className?: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const rotated = !!areas
  const L = 40, R = 136, top = rotated ? 168 : 14, H = 250, bottom = rotated ? 34 : 64
  const W = L + items.length * colW + R, X1 = W - R, HT = top + H + bottom
  const y = (v: number) => top + (10.5 - v) * (H / 10)
  const cx = (i: number) => L + i * colW + colW / 2
  let start = 0
  return (
    <svg viewBox={`0 0 ${W} ${HT}`} role="img" aria-label={title} className={cn("block h-auto w-full font-sans print:min-w-0", className)} style={{ maxWidth: W }}>
      {bands.map((b, i) => (
        <g key={b.label}>
          <rect x={L} y={y(b.to + 0.5)} width={X1 - L} height={y(b.from - 0.5) - y(b.to + 0.5)} fill={BAND_FILL[i] ?? "transparent"} />
          <text x={X1 + 10} y={y((b.from + b.to) / 2) + 4} fontSize={11.5} fill="var(--muted-foreground)" fontWeight={i === 2 ? 700 : 400}>{b.label}</text>
        </g>
      ))}
      <rect x={L} y={top} width={X1 - L} height={H} fill="none" stroke="var(--border)" />
      {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
        <g key={v}><line x1={L} x2={X1} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth={0.6} /><text x={L - 9} y={y(v) + 4} textAnchor="end" fontSize={11.5} fill="var(--muted-foreground)">{v}</text></g>
      ))}
      <text x={12} y={top + H / 2} transform={`rotate(-90 12 ${top + H / 2})`} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--muted-foreground)">STEN</text>
      {areas?.map((a) => {
        const n = items.filter((it) => it.group === a.key).length, x0 = L + start * colW, x1 = x0 + n * colW, first = start === 0
        start += n
        return (
          <g key={a.key}>
            <rect x={x0} y={top + H} width={x1 - x0} height={bottom - 6} fill={`color-mix(in oklch, ${a.color} 14%, transparent)`} />
            <text x={(x0 + x1) / 2} y={top + H + 19} textAnchor="middle" fontSize={12.5} fontWeight={700} fill={a.color}><title>{items.find((it) => it.key === a.key)?.label ?? a.short}</title>{a.short}</text>
            {!first && <line x1={x0} x2={x0} y1={top - 150} y2={top + H + bottom - 6} stroke="var(--input)" strokeDasharray="3 3" />}
          </g>
        )
      })}
      {items.map((it, i) => {
        const prev = items[i - 1]
        return prev && prev.v != null && it.v != null && prev.group === it.group
          ? <line key={"l" + i} x1={cx(i - 1)} y1={y(prev.v)} x2={cx(i)} y2={y(it.v)} stroke={it.color} strokeWidth={2} strokeOpacity={hover == null ? 0.9 : 0.25} />
          : null
      })}
      {items.map((it, i) => {
        const x = cx(i), c95 = it.ci?.[95], c90 = it.ci?.[90], dim = hover != null && hover !== i
        const name = rotated ? `${it.tag}. ${it.label}` : it.label
        const lines = rotated ? wrap(name, 24).slice(0, 3) : wrap(name, Math.floor((colW - 8) / 6.4)).slice(0, 3)
        const tip = it.v == null ? `${it.label}: nie dotyczy wieku` : `${it.label}: STEN ${it.v}${it.row ? ` (${it.row.level}); ${it.row.interval}` : ""}`
        return (
          <g key={it.key} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} style={{ opacity: dim ? 0.3 : 1, transition: "opacity .15s" }}>
            <title>{tip}</title>
            <rect x={x - colW / 2} y={0} width={colW} height={HT} fill="transparent" />
            {it.v == null ? <text x={x} y={y(5.5) + 5} textAnchor="middle" fontSize={14} fill="var(--muted-foreground)">–</text> : (
              <>
                {c95 && (() => { const a = Math.max(0.5, c95[0]), b = Math.min(10.5, c95[1]); return <><line x1={x} x2={x} y1={y(b)} y2={y(a)} stroke={it.color} /><line x1={x - 7} x2={x + 7} y1={y(b)} y2={y(b)} stroke={it.color} /><line x1={x - 7} x2={x + 7} y1={y(a)} y2={y(a)} stroke={it.color} /></> })()}
                {c90 && (() => { const a = Math.max(0.5, c90[0]), b = Math.min(10.5, c90[1]); return <rect x={x - 8} y={y(b)} width={16} height={y(a) - y(b)} fill="var(--background)" stroke={it.color} strokeWidth={1.4} /> })()}
                <rect x={x - 5} y={y(it.v) - 5} width={10} height={10} fill={it.color} />
                <text x={x + 11} y={y(it.v) - 6} fontSize={12} fontWeight={700} fill="var(--foreground)">{it.v}</text>
              </>
            )}
            {rotated
              ? lines.map((ln, j) => { const lx = x + (j - (lines.length - 1) / 2) * 13 + 4, ly = top - 8; return <text key={j} x={lx} y={ly} transform={`rotate(-90 ${lx} ${ly})`} fontSize={11.5} fill={hover === i ? it.color : "var(--foreground)"} fontWeight={hover === i ? 700 : 400}>{ln}</text> })
              : <>
                  <text x={x} y={top + H + 18} textAnchor="middle" fontSize={12.5} fontWeight={700} fill={it.color}>{it.tag}</text>
                  {lines.map((ln, j) => <text key={j} x={x} y={top + H + 33 + j * 13} textAnchor="middle" fontSize={11.5} fill={hover === i ? it.color : "var(--foreground)"} fontWeight={hover === i ? 700 : 400}>{ln}</text>)}
                </>}
          </g>
        )
      })}
    </svg>
  )
}

/** The scales chart (a–m by area) of a B3/6 result; also the admin's preview. */
export function ScalesChart({ r }: { r: B36View }) {
  return <StenChart title="Zdolności / umiejętności" items={scalesOf(r)} bands={r.bands} colW={52} areas={AREAS} className="min-w-[620px]" />
}

/* ---------------- report profile: the client's printed layout ---------------- */

/** A cell of a row under or above the chart: `span` columns wide. */
type Cell = { span: number; text: string }
const BAND_GREY = ["transparent", "color-mix(in oklch, var(--foreground) 11%, transparent)", "color-mix(in oklch, var(--foreground) 28%, transparent)", "color-mix(in oklch, var(--foreground) 11%, transparent)", "transparent"]

/**
 * One STEN chart as in the client's printed report: rotated column titles above the grid, the 1–10 scale on both
 * sides, grey level bands (5–6 darkest), a grey 90% box with thin 95% whiskers and a black dot for the STEN,
 * dots joined inside one area. Rows of cells (`top`, `bottom`) share the column widths. Monochrome: theme tokens only.
 */
function ProfileChart({ title, label, items, bands, top, bottom, pad, colW = 40 }: {
  title: string; label: string; items: Indicator[]; bands: readonly Band[]; top?: string[]; bottom?: { cells: Cell[] }; pad?: boolean; colW?: number
}) {
  const LW = 34, RW = 28, ROW = 20, HH = 150, H = 280
  const hasTop = !!top || pad, hy = hasTop ? ROW : 0, py = hy + HH
  const n = items.length, X1 = LW + n * colW, W = X1 + RW, HT = py + H + (bottom ? ROW : 0) + 1
  const y = (v: number) => py + (10.5 - v) * (H / 10)
  const cx = (i: number) => LW + i * colW + colW / 2
  const ink = "var(--foreground)"
  const rotated = (lines: string[], x: number, bold = false) => lines.map((ln, j) => {
    const lx = x + (j - (lines.length - 1) / 2) * 12.5 + 4, ly = py - 7
    return <text key={j} x={lx} y={ly} transform={`rotate(-90 ${lx} ${ly})`} fontSize={10.5} fontWeight={bold ? 700 : 400} fill={ink}>{ln}</text>
  })
  const row = (yy: number, cells: { x: number; w: number; text: string }[]) => cells.map((c, i) => (
    <g key={i}><rect x={c.x} y={yy} width={c.w} height={ROW} fill="var(--background)" stroke={ink} strokeWidth={0.8} /><text x={c.x + c.w / 2} y={yy + 14} textAnchor="middle" fontSize={11} fontWeight={600} fill={ink}>{c.text}</text></g>
  ))
  let at = 0
  const bottomCells = bottom?.cells.map((c) => { const x = LW + at * colW; at += c.span; return { x, w: c.span * colW, text: c.text } })
  return (
    <svg viewBox={`0 0 ${W} ${HT}`} role="img" aria-label={title} className="block h-auto print:min-w-0" style={{ flex: `${W} ${W} ${W}px`, minWidth: W, maxWidth: W * 1.4 }}>
      {top && row(0, [{ x: 0, w: LW, text: "sten" }, ...top.map((t, i) => ({ x: LW + i * colW, w: colW, text: t }))])}
      <rect x={0} y={hy} width={X1} height={HH + H} fill="none" stroke={ink} strokeWidth={0.8} />
      {bands.map((b, i) => <rect key={b.label} x={LW} y={y(b.to + 0.5)} width={X1 - LW} height={y(b.from - 0.5) - y(b.to + 0.5)} fill={BAND_GREY[i] ?? "transparent"} />)}
      <line x1={0} x2={X1} y1={py} y2={py} stroke={ink} strokeWidth={0.8} />
      {Array.from({ length: n + 1 }, (_, i) => {
        const edge = i === 0 || i === n || items[i - 1].group !== items[i].group
        return <line key={i} x1={LW + i * colW} x2={LW + i * colW} y1={hy} y2={py + H} stroke={ink} strokeWidth={edge ? 0.9 : 0.5} strokeOpacity={edge ? 1 : 0.45} />
      })}
      {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
        <g key={v}>
          <text x={LW - 8} y={y(v) + 4} textAnchor="end" fontSize={11.5} fontWeight={700} fill={ink}>{v}</text>
          <text x={X1 + 11} y={y(v) + 4} fontSize={11.5} fontWeight={700} fill={ink}>{v}</text>
        </g>
      ))}
      <text x={LW / 2 + 4} y={py - 7} transform={`rotate(-90 ${LW / 2 + 4} ${py - 7})`} fontSize={10.5} fontWeight={700} fill={ink}>{label}</text>
      {items.map((it, i) => {
        const prev = items[i - 1]
        return prev && prev.v != null && it.v != null && prev.group === it.group
          ? <line key={"l" + i} x1={cx(i - 1)} y1={y(prev.v)} x2={cx(i)} y2={y(it.v)} stroke={ink} strokeWidth={1} />
          : null
      })}
      {items.map((it, i) => {
        const x = cx(i), c95 = it.ci?.[95], c90 = it.ci?.[90]
        const lines = wrap(`${it.key.startsWith("area_") ? "" : it.tag + ". "}${it.label}`, 24).slice(0, 3)
        const tip = it.v == null ? `${it.label}: nie dotyczy wieku` : `${it.label}: STEN ${it.v}${it.row ? ` (${it.row.level}); ${it.row.interval}` : ""}`
        return (
          <g key={it.key}>
            <title>{tip}</title>
            {rotated(lines, x)}
            {it.v != null && (
              <>
                {c95 && <line x1={x} x2={x} y1={y(Math.min(10.5, c95[1]))} y2={y(Math.max(0.5, c95[0]))} stroke={ink} strokeWidth={0.7} />}
                {c90 && <rect x={x - 7} y={y(Math.min(10.5, c90[1]))} width={14} height={y(Math.max(0.5, c90[0])) - y(Math.min(10.5, c90[1]))} fill="var(--muted-foreground)" fillOpacity={0.55} />}
                <circle cx={x} cy={y(it.v)} r={3.6} fill={ink} />
              </>
            )}
          </g>
        )
      })}
      {bottom && bottomCells && row(py + H, [{ x: 0, w: LW, text: "sten" }, ...bottomCells])}
    </svg>
  )
}

/** The scales (a–m by area) with the STEN row above and the area sums below, and the areas chart beside it. */
function ReportProfile({ r }: { r: B36View }) {
  const scales = scalesOf(r), areas = areasOf(r)
  const num = (key: string) => (r.inactive.has(key) || typeof r.values[key] !== "number" ? undefined : r.values[key])
  const sumOf = (a: (typeof AREAS)[number]) => num("sum_" + a.short) ?? (a.scales.length === 1 ? num(a.scales[0]) : undefined)
  return (
    <div className="flex w-max min-w-full items-start gap-6 print:w-full print:gap-4">
      <ProfileChart title="Zdolności / umiejętności" label="Zdolności / umiejętności" items={scales} bands={r.bands}
        top={scales.map((s) => (s.v == null ? "–" : String(s.v)))}
        bottom={{ cells: AREAS.map((a) => ({ span: a.scales.length, text: `${a.short}: ${fmtOr(sumOf(a))}` })) }} />
      <ProfileChart title="Obszary" label="Obszary" items={areas} bands={r.bands} pad colW={40}
        bottom={{ cells: areas.map((a) => ({ span: 1, text: fmtOr(a.v) })) }} />
    </div>
  )
}
const fmtOr = (v?: number) => (v == null ? "–" : fmt(v))

/**
 * The tests table of the client's report: one column per test, grouped by scale; rows w.s. (raw), w.p. (the
 * test's STEN), suma (of the scale's group). A lone test's w.p. runs over the suma row. "–" = not applicable.
 */
function TestsGrid({ r }: { r: B36View }) {
  const label = new Map(r.tests.map((t) => [t.id, t.label]))
  const num = (key: string) => (r.inactive.has(key) || typeof r.values[key] !== "number" ? undefined : r.values[key])
  const cols = r.testGroups.flatMap((g) => g.tests)
  const cell = "border border-foreground/70 px-0.5 py-1 text-center align-middle print:py-0.5"
  return (
    <table className="w-full table-fixed border-collapse text-[11px] print:text-[7.5pt]">
      <thead>
        <tr>
          <th className={cn(cell, "w-9 font-semibold")}><span className="block [writing-mode:vertical-rl] rotate-180 whitespace-nowrap py-1">Testy / wskaźniki</span></th>
          {cols.map((id) => <th key={id} className={cn(cell, "font-semibold")}><span className="block [writing-mode:vertical-rl] rotate-180 whitespace-nowrap py-1 text-left">{label.get(id) ?? id}</span></th>)}
        </tr>
      </thead>
      <tbody className="font-mono">
        <tr><th scope="row" className={cn(cell, "font-sans font-semibold")}>w.s.</th>{cols.map((id) => <td key={id} className={cell}>{fmtOr(num("ws_" + id))}</td>)}</tr>
        <tr>
          <th scope="row" className={cn(cell, "font-sans font-semibold")}>w.p.</th>
          {r.testGroups.flatMap((g) => g.tests.map((id) => <td key={id} rowSpan={g.sum ? 1 : 2} className={cn(cell, "font-bold")}>{fmtOr(num("sten_" + id))}</td>))}
        </tr>
        <tr>
          <th scope="row" className={cn(cell, "font-sans font-semibold")}>suma:</th>
          {r.testGroups.filter((g) => g.sum).map((g) => <td key={g.sum} colSpan={g.tests.length} className={cn(cell, "font-bold")}>{fmtOr(num(g.sum!))}</td>)}
        </tr>
      </tbody>
    </table>
  )
}
/** A frame that scrolls sideways on a narrow screen and shows everything on paper. */
function Scroll({ label, children }: { label: string; children: ReactNode }) {
  return <div className="mb-4 overflow-x-auto bg-background print:mb-3 print:overflow-visible break-inside-avoid" tabIndex={0} role="group" aria-label={`${label} (przewiń w bok)`}>{children}</div>
}

/* ---------------- shared blocks ---------------- */

function Sec({ children, extra, first }: { children: ReactNode; extra?: ReactNode; first?: boolean }) {
  return <h3 className={cn("mb-3 flex items-baseline gap-2.5 text-base font-bold break-after-avoid print:text-[12pt]", first ? "mt-0" : "mt-8 print:mt-5")}><span className="h-4 w-1 self-center bg-primary" />{children}{extra && <span className="text-xs font-normal text-muted-foreground">{extra}</span>}</h3>
}
const BLANK = <span data-blank-field className="block h-5 border-b border-dotted border-muted-foreground print:border-foreground" />
function Cells({ cells, className }: { cells: { label: string; value: ReactNode; wide?: boolean }[]; className: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-px border-t-[3px] border-primary bg-border ring-1 ring-border break-inside-avoid", className)}>
      {cells.map((c) => (
        <div key={c.label} className={cn("bg-background px-3 py-2.5 text-[13px] print:py-1.5 print:text-[10.5pt]", c.wide && "col-span-2")}>
          <div className="text-[10.5px] font-semibold tracking-wide text-muted-foreground uppercase print:text-[7.5pt]">{c.label}</div>
          {c.value}
        </div>
      ))}
    </div>
  )
}
function sexLabel(E: ResultInput): string {
  const option = E.def?.metric?.fields?.find((f: any) => f.id === "sex")?.options?.find((o: any) => o.value === E.metric.sex)
  return option?.label ?? ({ female: "Kobieta", male: "Mężczyzna" } as Record<string, string>)[E.metric.sex] ?? "–"
}
/** Podsumowanie metryczki as the client's report prints it: plain "label: value" pairs in two columns; the name is a blank line to fill in. */
function Summary({ E }: { E: ResultInput }) {
  const pairs: [string, ReactNode][] = [
    ["Osoba badana", BLANK],
    ["Data urodzenia", plDate(E.metric.birthDate)],
    ["Data badania", plDate(E.metric.examinationDate)],
    ["Wiek", <span className="font-mono">{E.age.text}</span>],
    ["Płeć", sexLabel(E)],
    ["Kod badania", <span className="font-mono">{E.codeRec.code}</span>],
  ]
  return (
    <dl className="grid gap-x-10 gap-y-1 text-[13.5px] break-inside-avoid sm:grid-flow-col sm:grid-rows-3 print:grid-flow-col print:grid-rows-3 print:text-[11pt]">
      {pairs.map(([label, value]) => (
        <div key={label} className="flex items-baseline gap-3"><dt className="w-32 shrink-0 text-muted-foreground print:w-28 print:text-foreground">{label}:</dt><dd className="min-w-0 flex-1 break-words">{value}</dd></div>
      ))}
    </dl>
  )
}
function Mark({ v }: { v?: number }) {
  if (v == null) return null
  if (v >= 7) return <Badge className="bg-success/10 text-success"><ArrowUpIcon weight="bold" />mocna strona</Badge>
  if (v <= 3) return <Badge className="bg-warning/10 text-warning"><ArrowDownIcon weight="bold" />słabsza strona</Badge>
  return null
}

/* ---------------- B3/6 tables ---------------- */

/** Tabela wyników: rows, names and formats of the report (`report.resultsTable`); scales a–m, then the areas. */
function ResultTable({ r }: { r: B36View }) {
  const t = TEXTS.resultsTable, th = "text-[11px] tracking-wide text-muted-foreground uppercase print:text-[7.5pt]"
  const part = (title: string, list: Indicator[], area: boolean) => [
    <TableRow key={title} className="hover:bg-transparent"><TableCell colSpan={6} className="bg-muted/50 py-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase print:text-[7.5pt]">{title}</TableCell></TableRow>,
    ...list.map((it) => {
      const row = it.row, off = it.v == null
      return (
        <TableRow key={it.key} className={cn("break-inside-avoid", off && "text-muted-foreground/70")}>
          <TableCell className="whitespace-normal">
            <span className="inline-flex items-baseline gap-2">
              {area ? <b className="w-5 shrink-0" style={{ color: it.color }}>{it.tag}</b> : <span className="w-5 shrink-0 font-mono text-muted-foreground">{it.tag}.</span>}
              <span className={cn(area && "font-semibold")}>{it.label}</span>
            </span>
          </TableCell>
          <TableCell className="text-right font-mono text-muted-foreground">{row?.ws ?? "–"}</TableCell>
          <TableCell className="text-right font-mono font-bold">{row?.sten ?? "–"}</TableCell>
          <TableCell className={cn(!off && it.v! <= 3 && "text-warning", !off && it.v! >= 7 && "text-success")}>{off ? "nie dotyczy wieku" : row?.level}</TableCell>
          <TableCell className="font-mono text-muted-foreground print:leading-tight">{(row?.interval ?? "–").split("; ").map((x) => <span key={x} className="block whitespace-nowrap">{x}</span>)}</TableCell>
          <TableCell><Mark v={it.v} /></TableCell>
        </TableRow>
      )
    }),
  ]
  return (
    <Card className="gap-0 overflow-x-auto py-0 print:overflow-visible print:shadow-none">
      <Table className="text-[13px] print:text-[9pt] print:[&_td]:py-0.5 print:[&_th]:h-7">
        <TableHeader><TableRow className="hover:bg-transparent"><TableHead className={th}>{t.indicator}</TableHead><TableHead className={cn(th, "text-right")}>{t.ws}</TableHead><TableHead className={cn(th, "text-right")}>{t.sten}</TableHead><TableHead className={th}>{t.level}</TableHead><TableHead className={th}>{t.interval}</TableHead><TableHead><span className="sr-only">Mocne i słabsze strony</span></TableHead></TableRow></TableHeader>
        <TableBody className="break-inside-avoid">{part("Zdolności / umiejętności", scalesOf(r), false)}</TableBody>
        <TableBody className="break-inside-avoid border-t">{part("Obszary", areasOf(r), true)}</TableBody>
      </Table>
    </Card>
  )
}
/* ---------------- export and e-mail ---------------- */

/** RAMKA3: PDF through the browser's print (file name raport_<kod>), e-mail simulated with the spec's messages. */
function ResultActions({ E }: { E: ResultInput }) {
  const [mail, setMail] = useState(""), [error, setError] = useState("")
  const file = TEXTS.pdfFileName.replace("{code}", E.codeRec.code)
  const print = () => {
    const title = document.title
    document.title = file.replace(/\.pdf$/, "")
    window.addEventListener("afterprint", () => { document.title = title }, { once: true })
    window.print()
  }
  const send = () => {
    if (!isEmail(mail)) { setError(TEXTS.emailFailed); return }
    setError("")
    confirm({ title: TEXTS.emailSent, icon: <EnvelopeSimpleIcon />, cancel: "OK" })
  }
  return (
    <Card className="mt-8 gap-3 bg-muted/40 print:hidden">
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="lg" className="h-9 text-[13px]" onClick={print}><FilePdfIcon data-icon="inline-start" />{TEXTS.exportButton}</Button>
          <span className="font-mono text-xs text-muted-foreground">{file}</span>
        </div>
        <form noValidate className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); send() }}>
          <Field data-invalid={!!error || undefined} className="max-w-md gap-1.5">
            <FieldLabel htmlFor="report-email" className="text-[13px]">{TEXTS.emailLabel}</FieldLabel>
            <Input id="report-email" type="email" autoComplete="email" placeholder="np. diagnosta@poradnia.pl" aria-invalid={!!error || undefined} value={mail} onChange={(e) => { setMail(e.target.value); if (error) setError("") }} className="h-9 bg-background text-[13px] md:text-[13px]" />
            {error ? <FieldError>{error}</FieldError> : <FieldDescription className="text-xs">W prototypie wiadomość nie jest wysyłana.</FieldDescription>}
          </Field>
          <Button type="submit" variant="outline" size="lg" className="h-9 self-start text-[13px]"><EnvelopeSimpleIcon data-icon="inline-start" />{TEXTS.emailButton}</Button>
        </form>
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
      <div className="border-l-[3px] border-primary/20 pl-4 text-[13.5px] leading-[1.75] text-foreground/85 print:border-l-2 print:pl-3 print:text-[11pt] print:leading-normal print:text-foreground [&>p]:mb-3 [&>p]:break-inside-avoid [&>p:first-child]:text-foreground">
        {paras.map((p, i) => <p key={i}>{p}</p>)}
      </div>
      {items.length > 0 && (<>
        <Sec>{heading.replace(/:$/, "")}</Sec>
        <ol className="grid gap-2 print:gap-1.5">{items.map((x, i) => {
          const m = /^(\d+)\.\s+/.exec(x), bullet = x.startsWith("•")
          return <li key={i} className="flex gap-3 bg-muted/40 px-3 py-2.5 text-[13.5px] leading-relaxed ring-1 ring-border break-inside-avoid print:py-1.5 print:text-[11pt] print:leading-normal"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">{m ? m[1] : bullet ? "•" : i + 1}</span>{m ? x.slice(m[0].length) : bullet ? x.replace(/^•\s*/, "") : x}</li>
        })}</ol>
      </>)}
    </>
  )
}
const ARTICLE = "bg-background p-6 ring-1 ring-foreground/10 max-sm:p-3 print:p-0 print:ring-0"
function Heading({ children }: { children: ReactNode }) {
  return <h2 className="mb-4 text-center text-sm font-bold tracking-[0.12em] text-muted-foreground print:mb-3 print:text-[10pt] print:text-foreground">{children}</h2>
}

/* ---------------- results ---------------- */

/**
 * B3/6 result in the order of the client's report: metric summary, tests table, STEN row and the two charts,
 * description, recommendations, PDF/e-mail. The table with intervals and strong/weak marks stays on screen only.
 */
export function B36Result({ E, compact }: { E: ResultInput; compact?: boolean }) {
  const r = E.result as B36View | { ok: false; error: string } | undefined
  if (!r || !r.ok) return <ResultError message={r?.error ?? "Brak wyniku badania."} />
  const d = splitAtResultsTable(r.report)
  return (
    <article className={cn("bg-background", !compact && ARTICLE)}>
      {!compact && <Heading>{TEXTS.heading}</Heading>}
      <Sec first>Podsumowanie metryczki</Sec>
      <Summary E={E} />
      <div className="mt-5 print:mt-3">
        <Scroll label="Testy / wskaźniki"><div className="min-w-[760px] print:min-w-0"><TestsGrid r={r} /></div></Scroll>
        <Scroll label="Profil STEN"><ReportProfile r={r} /></Scroll>
      </div>
      <p className="-mt-2 mb-2 text-xs text-muted-foreground print:hidden">Grupa norm {r.group.from}–{r.group.to}. „–” – nie dotyczy wieku.</p>
      <Collapsible className="mt-3 print:hidden">
        <CollapsibleTrigger render={<Button variant="ghost" size="sm" className="group/c h-auto min-h-7 whitespace-normal py-1 text-left text-muted-foreground" />}><CaretDownIcon className="shrink-0 transition-transform group-data-panel-open/c:rotate-180" />{TEXTS.resultsTable.caption} (przedziały ufności, mocne i słabsze strony)</CollapsibleTrigger>
        <CollapsibleContent className="mt-2"><ResultTable r={r} /></CollapsibleContent>
      </Collapsible>
      <Description paras={d.before} recs={d.after} />
      {!compact && <ResultActions E={E} />}
    </article>
  )
}
function ResultError({ message }: { message: string }) {
  return <div role="alert" className="flex gap-3 border border-l-[3px] border-destructive/30 border-l-destructive bg-destructive/5 px-4 py-3 text-[13px] leading-relaxed text-destructive"><InfoIcon weight="fill" className="mt-0.5 size-4 shrink-0" /><div><b>Nie można wyświetlić wyniku.</b> {message}</div></div>
}
/** The header of the DKCP report as the definition describes it (Imię, Diagnosta, Wiek, dates), then sex and code. */
function ReportHeader({ report, E }: { report: TextReport; E: ResultInput }) {
  const fields = report.header.flat()
  return (
    <Cells className="sm:grid-cols-4" cells={[
      ...fields.map((c, i) => ({
        label: c.label.replace(/:$/, ""), wide: i === 0,
        value: c.blank || !c.value ? BLANK : <span className={cn("break-words", /^Wiek/.test(c.label) && "font-mono font-semibold")}>{c.value}</span>,
      })),
      { label: "Płeć", value: sexLabel(E) },
      { label: "Kod badania", value: <span className="font-mono">{E.codeRec.code}</span> },
    ]} />
  )
}
export function DkcpResult({ E, compact }: { E: ResultInput; compact?: boolean }) {
  const r = E.result as DkcpOutcome | undefined
  if (!r || !r.ok) return <ResultError message={r?.error ?? "Brak wyniku badania."} />
  return (
    <article className={cn("bg-background", !compact && ARTICLE)}>
      {!compact && <Heading>{r.report.heading}</Heading>}
      <Sec first>Podsumowanie metryczki</Sec>
      <ReportHeader report={r.report} E={E} />
      <Description paras={r.report.paragraphs} recs={[]} />
      {!compact && <ResultActions E={E} />}
    </article>
  )
}
