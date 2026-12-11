// The rows of the answer screens, shared by the portal (src/portal/Portal.tsx) and the builder's live
// preview (src/admin/Builder.tsx), so the preview shows exactly what the diagnostician gets.
import type { ReactNode } from "react"
import { CheckIcon } from "@phosphor-icons/react"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { AnswerItem } from "@/domain/tool-definition"
import { numberError } from "@/lib/b36"
import { dkcpNumberError, optionDisabled, toggle } from "@/lib/dkcp"
import { fmt } from "@/lib/model"
import { Err } from "./fields"
import { cn } from "cn"

/* eslint-disable @typescript-eslint/no-explicit-any */
export const choiceLabel = (item: AnswerItem, v: string) => (item.kind !== "number" && item.optionLabels?.[v]) || v
const HL = "bg-primary/5 shadow-[inset_3px_0_0_var(--primary)]"

/** B3/6 "Zachowanie osoby badanej": one row per behaviour scale, options in a line. */
export function ObsRows({ items, values, onChange, missing = [], highlight }: {
  items: readonly AnswerItem[]; values: Record<string, string>; onChange: (id: string, v: string) => void; missing?: readonly string[]; highlight?: string
}) {
  return (
    <Card className="gap-0 py-0">
      {items.map((f, i) => {
        if (f.kind !== "single") return null
        const set = !!values[f.id], bad = missing.includes(f.id)
        return (
          <div key={f.id} data-missing={bad || undefined} className={cn("grid gap-x-4 gap-y-1 px-4 py-2.5 transition-colors sm:grid-cols-[190px_1fr]", i && "border-t", bad && "bg-destructive/5 shadow-[inset_3px_0_0_var(--destructive)]", !bad && "hover:bg-muted/40", f.id === highlight && HL)}>
            <div id={"o-" + f.id} className={cn("flex items-center gap-1.5 pt-1.5 text-[13px] font-semibold", set ? "text-foreground" : "text-foreground/70")}>
              {set ? <CheckIcon weight="bold" className="size-3.5 text-success" /> : <span className="size-3.5" />}{f.label}
            </div>
            <RadioGroup aria-labelledby={"o-" + f.id} value={values[f.id] ?? ""} onValueChange={(v) => onChange(f.id, v as string)} className="flex flex-wrap gap-x-3 gap-y-0">
              {f.options.map((o) => (
                <Label key={o} className="cursor-pointer gap-2 px-2 py-1.5 text-[13px] font-normal whitespace-nowrap text-foreground/70 transition-colors hover:bg-muted hover:text-foreground has-data-checked:bg-primary/5 has-data-checked:font-semibold has-data-checked:text-primary">
                  <RadioGroupItem value={o} />{choiceLabel(f, o)}
                </Label>
              ))}
            </RadioGroup>
          </div>
        )
      })}
    </Card>
  )
}

/** B3/6 "Wyniki surowe testów": number, label, raw score, range. The message under a field appears on leaving it. */
export function ScoreRows({ items, values, errs, onChange, onError, highlight, inactive }: {
  items: readonly AnswerItem[]; values: Record<string, string>; errs: Record<string, string>; inactive?: ReadonlySet<string>
  onChange: (id: string, v: string) => void; onError: (id: string, message: string) => void; highlight?: string
}) {
  const th = "text-[11px] tracking-wide text-muted-foreground uppercase"
  return (
    <Card className="gap-0 py-0">
      <Table className="text-[13px]">
        <TableHeader><TableRow className="bg-muted/50 hover:bg-muted/50">
          <TableHead className={cn(th, "w-12")}>Nr</TableHead>
          <TableHead className={th}>Test</TableHead>
          <TableHead className={cn(th, "text-right")}>Wynik surowy</TableHead>
          <TableHead className={cn(th, "max-sm:hidden")}>Zakres</TableHead>
        </TableRow></TableHeader>
        <TableBody>
          {items.map((f) => {
            if (f.kind !== "number") return null
            const label = f.label ?? f.id, n = label.split(".")[0]
            if (inactive?.has(f.id)) return (
              <TableRow key={f.id} className="align-top text-muted-foreground/60 hover:bg-transparent">
                <TableCell className="pt-3.5 font-mono text-xs font-semibold">{n}</TableCell>
                <TableCell className="pt-3.5 whitespace-normal"><label htmlFor={"r-" + f.id}>{label.replace(/^\w+\.\s*/, "")}</label> <span className="text-xs">– nie dotyczy tego wieku</span></TableCell>
                <TableCell className="text-right"><Input id={"r-" + f.id} disabled value="" placeholder="–" className="ml-auto h-9 w-28 bg-muted/50 text-right font-mono text-sm md:text-sm" /></TableCell>
                <TableCell className="pt-3.5 font-mono text-xs max-sm:hidden">{fmt(f.min)}–{fmt(f.max)}</TableCell>
              </TableRow>
            )
            const err = errs[f.id], v = values[f.id] ?? "", ok = String(v).trim() !== "" && !numberError(f, v)
            return (
              <TableRow key={f.id} className={cn("group/row align-top focus-within:bg-primary/5 hover:bg-muted/30", f.id === highlight && HL)}>
                <TableCell className={cn("pt-3.5 font-mono text-xs font-semibold", ok ? "text-success" : "text-muted-foreground/60")}>{n}</TableCell>
                <TableCell className="pt-3.5 whitespace-normal">
                  <label htmlFor={"r-" + f.id}>{label.replace(/^\w+\.\s*/, "")}</label>
                  {err && <div id={"re-" + f.id}><Err>{err}</Err></div>}
                </TableCell>
                <TableCell className="text-right">
                  <Input id={"r-" + f.id} inputMode="decimal" autoComplete="off" value={v} aria-invalid={!!err || undefined} aria-describedby={err ? "re-" + f.id : undefined}
                    onChange={(e) => onChange(f.id, e.target.value)}
                    onBlur={(e) => onError(f.id, numberError(f, e.target.value))}
                    className="ml-auto h-9 w-28 bg-background text-right font-mono text-sm md:text-sm" />
                </TableCell>
                <TableCell className="pt-3.5 font-mono text-xs text-muted-foreground/70 transition-colors group-focus-within/row:text-primary max-sm:hidden">{fmt(f.min)}–{fmt(f.max)}{(f.step ?? 1) !== 1 ? " · co " + fmt(f.step) : ""}</TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </Card>
  )
}

const optCls = "cursor-pointer gap-2 px-2 py-1.5 font-mono text-[13px] font-normal text-foreground/70 hover:bg-muted has-data-checked:bg-primary/5 has-data-checked:font-semibold has-data-checked:text-primary has-disabled:cursor-not-allowed has-disabled:opacity-40"

/** DKCP answers A–W: a letter, then its options; option 1 of a multiple choice can exclude the others. */
export function DkcpRows({ items, values, errs, missing, onChange, onError, highlight }: {
  items: readonly AnswerItem[]; values: Record<string, any>; errs: Record<string, string>; missing: ReadonlySet<string>
  onChange: (id: string, v: any) => void; onError: (id: string, message: string) => void; highlight?: string
}) {
  return (
    <Card className="gap-0 py-0">
      {items.map((f, i) => {
        const err = errs[f.id], v = values[f.id], miss = missing.has(f.id)
        let ctl: ReactNode
        if (f.kind === "number") ctl = (
          <div className="flex items-center gap-2">
            <Input inputMode="numeric" autoComplete="off" aria-label={f.label ?? f.id} value={v ?? ""} aria-invalid={!!err || undefined} aria-describedby={err ? "de-" + f.id : undefined}
              onChange={(e) => { onChange(f.id, e.target.value); if (err && !dkcpNumberError(f, e.target.value)) onError(f.id, "") }}
              onBlur={(e) => onError(f.id, dkcpNumberError(f, e.target.value))}
              className="h-9 w-28 bg-background text-right font-mono text-sm md:text-sm" />
            <span className="font-mono text-xs text-muted-foreground">{fmt(f.min)}–{fmt(f.max)}</span>
          </div>
        )
        else if (f.kind === "multi") {
          const arr: string[] = v || []
          ctl = <div role="group" aria-labelledby={"d-" + f.id} className="flex flex-wrap gap-x-1 gap-y-0">{f.options.map((o) => (
            <Label key={o} className={optCls}>
              <Checkbox checked={arr.includes(o)} disabled={optionDisabled(f, arr, o)} onCheckedChange={(c) => onChange(f.id, toggle(f, arr, o, !!c))} />{choiceLabel(f, o)}
            </Label>
          ))}</div>
        } else ctl = (
          <RadioGroup aria-labelledby={"d-" + f.id} value={v ?? ""} onValueChange={(nv) => onChange(f.id, nv)} className="flex flex-wrap gap-x-1 gap-y-0">
            {f.options.map((o) => <Label key={o} className={optCls}><RadioGroupItem value={o} />{choiceLabel(f, o)}</Label>)}
          </RadioGroup>
        )
        return (
          <div key={f.id} data-missing={miss || undefined} className={cn("grid grid-cols-[52px_1fr] gap-3 px-4 py-2", i && "border-t", (err || miss) && "bg-destructive/5 shadow-[inset_3px_0_0_var(--destructive)]", f.id === highlight && HL)}>
            <div id={"d-" + f.id} className="pt-1.5 font-mono text-sm font-bold text-primary">{f.label ?? f.id}{!f.required && <span className="ml-0.5 text-[10px] font-normal text-muted-foreground">opc.</span>}</div>
            <div>{ctl}{err && <div id={"de-" + f.id}><Err>{err}</Err></div>}</div>
          </div>
        )
      })}
    </Card>
  )
}
