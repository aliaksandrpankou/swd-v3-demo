/* Thin helper over the shadcn Select (Base UI): items as [value, label] pairs. */
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "cn"

export function Sel({ value, onChange, items, className, size = "sm", disabled, label, placeholder }: {
  value: string; onChange: (v: string) => void; items: [string, string][]; className?: string; size?: "sm" | "default"; disabled?: boolean; label: string; placeholder?: string
}) {
  const its = items.map(([v, l]) => ({ value: v, label: l }))
  return (
    <Select items={its} value={value} onValueChange={(v) => v != null && onChange(String(v))} disabled={disabled}>
      <SelectTrigger size={size} aria-label={label} className={cn("w-full", className)}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>{its.map((i) => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
    </Select>
  )
}
