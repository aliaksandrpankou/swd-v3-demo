import type { ReactNode } from "react"
import { InfoIcon, WarningCircleIcon, CheckCircleIcon } from "@phosphor-icons/react"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { fmt, todayISO } from "@/lib/model"
import { cn } from "cn"

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Unobtrusive hint: muted, turns primary while the user works in that field. */
export function Hint({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <FieldDescription className={cn("flex items-start gap-1.5 text-muted-foreground/80 transition-colors group-focus-within/field:text-primary", className)}>
      <InfoIcon className="mt-px size-3.5 shrink-0" />
      <span>{children}</span>
    </FieldDescription>
  )
}
export function Err({ children }: { children?: ReactNode }) {
  if (!children) return null
  return (
    <FieldError className="flex items-start gap-1.5 font-medium animate-in fade-in-0 slide-in-from-top-1">
      <WarningCircleIcon weight="fill" className="mt-px size-3.5 shrink-0" />
      <span>{children}</span>
    </FieldError>
  )
}
export function Ok({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center gap-1 text-success"><CheckCircleIcon weight="fill" className="size-3.5" />{children}</span>
}

export const INLINE_MAX = 3
export function ChoiceGroup({ f, value, onChange, inline, id, invalid, disabledValues = [] }: { f: any; value: any; onChange: (v: any) => void; inline?: boolean; id: string; invalid?: boolean; disabledValues?: string[] }) {
  const multi = f.kind === "multiChoice"
  const row = inline ?? (f.layout ? f.layout === "row" : f.options.length <= INLINE_MAX && f.options.every((o: any) => o.label.length <= 16))
  const optCls = "cursor-pointer gap-2.5 rounded-none px-2 py-1.5 -ml-2 text-sm font-normal leading-snug text-foreground/75 transition-colors hover:bg-muted hover:text-foreground has-data-checked:font-semibold has-data-checked:text-foreground has-disabled:cursor-not-allowed has-disabled:text-muted-foreground/60"
  if (!multi)
    return (
      <RadioGroup aria-labelledby={id} value={value ?? ""} onValueChange={(v) => onChange(v)} aria-invalid={invalid || undefined} className={cn(row ? "flex flex-wrap gap-x-4 gap-y-0.5" : "grid gap-0.5")}>
        {f.options.map((o: any) => (
          <Label key={o.value} className={optCls}>
            <RadioGroupItem value={o.value} aria-invalid={invalid || undefined} />
            {o.label}
          </Label>
        ))}
      </RadioGroup>
    )
  const arr: string[] = value || []
  return (
    <div role="group" aria-labelledby={id} className={cn(row ? "flex flex-wrap gap-x-4 gap-y-0.5" : "grid gap-0.5")}>
      {f.options.map((o: any) => (
        <Label key={o.value} className={optCls}>
          <Checkbox checked={arr.includes(o.value)} disabled={disabledValues.includes(o.value)} onCheckedChange={(c) => onChange(c ? [...arr, o.value] : arr.filter((x) => x !== o.value))} />
          {o.label}
        </Label>
      ))}
    </div>
  )
}

/** One metric field, as in the client specification. */
export function MetricField({ f, vals, err, onChange }: { f: any; vals: Record<string, any>; err?: string; onChange: (id: string, v: any) => void }) {
  const id = "m-" + f.id, req = f.required !== false, v = vals[f.id]
  let ctl: ReactNode
  if (f.kind === "date") ctl = <Input type="date" id={id} className="h-9 max-w-52 text-sm md:text-sm" max={todayISO()} value={v || ""} aria-invalid={!!err || undefined} onChange={(e) => onChange(f.id, e.target.value)} />
  else if (f.kind === "text") ctl = <Input id={id} className="h-9 max-w-md text-sm md:text-sm" value={v || ""} aria-invalid={!!err || undefined} onChange={(e) => onChange(f.id, e.target.value)} />
  else if (f.kind === "number") ctl = <Input id={id} inputMode="decimal" className="h-9 max-w-40 text-right font-mono text-sm md:text-sm" value={v ?? ""} aria-invalid={!!err || undefined} onChange={(e) => onChange(f.id, e.target.value)} />
  else {
    const excl = f.kind === "multiChoice" ? f.options.find((o: any) => o.excludesOthers && (v || []).includes(o.value)) : null
    ctl = (
      <ChoiceGroup f={f} id={id + "-l"} value={v} invalid={!!err}
        disabledValues={excl ? f.options.filter((o: any) => o.value !== excl.value).map((o: any) => o.value) : []}
        onChange={(nv) => {
          if (f.kind === "multiChoice") { const ex = f.options.find((o: any) => o.excludesOthers && nv.includes(o.value) && !(v || []).includes(o.value)); onChange(f.id, ex ? [ex.value] : nv) }
          else onChange(f.id, nv)
        }} />
    )
  }
  return (
    <Field data-invalid={!!err || undefined} className={cn("gap-1.5", f.kind === "multiChoice" && f.options.length > 5 && "col-span-full")}>
      <FieldLabel id={id + "-l"} htmlFor={["date", "text", "number"].includes(f.kind) ? id : undefined} className="text-sm font-semibold text-foreground">
        {f.label}
        {req && <span className="text-destructive/70" aria-hidden>*</span>}
      </FieldLabel>
      {ctl}
      {f.kind === "number" && <Hint>{fmt(f.min)}–{fmt(f.max)}</Hint>}
      {f.doNotStore ? <Hint>Tylko do wydruku raportu — nie jest zapisywane w systemie.</Hint> : f.hint ? <Hint>{f.hint}</Hint> : null}
      <Err>{err}</Err>
    </Field>
  )
}
