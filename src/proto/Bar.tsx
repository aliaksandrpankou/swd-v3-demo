/* Prototype bar: outside the product (switch portal/admin, fill examples, lock). */
import { LockSimpleIcon } from "@phosphor-icons/react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Button } from "@/components/ui/button"
import { go } from "@/lib/model"
import { X, fillExample } from "@/portal/exam"
import { lockAgain } from "./Gate"

const TG = "border-white/20 bg-transparent px-2.5 text-xs text-white/70 hover:bg-white/10 hover:text-white data-pressed:bg-white data-pressed:text-[oklch(0.2_0.03_262)]"
export function Bar({ admin }: { admin: boolean }) {
  const E = X.exam
  const inExam = !admin && !!E && location.hash.includes("/badanie") && E.step < E.steps.length - 1
  const sex = (c: { input: Record<string, unknown> }) => (c.input.sex === "Kobieta" ? "K" : "M")
  const items = (E?.data?.cases ?? []).map((c) => ({ value: c.id, label: E!.tool === "dkcp"
    ? `${c.id} · ${sex(c)} · B ${String((c.input.answers as Record<string, unknown> | undefined)?.B ?? "")}`
    : `${c.id} · wiek ${String(c.expected.age ?? "")} · ${sex(c)}` }))
  return (
    <div className="flex h-10 shrink-0 print:hidden items-center gap-3 overflow-hidden bg-[oklch(0.2_0.03_262)] px-3.5 font-mono text-xs whitespace-nowrap text-white">
      <b>Prototyp SWD v3</b>
      <span className="border border-dashed border-white/25 px-2 py-0.5 text-white/60 max-md:hidden">07.12.2026 · dane przykładowe</span>
      <ToggleGroup value={[admin ? "admin" : "portal"]} onValueChange={(v) => { const x = v[0]; if (x) go(x === "admin" ? "#/admin" : "#/") }} variant="outline" size="sm">
        <ToggleGroupItem value="portal" className={TG}>Portal diagnosty</ToggleGroupItem>
        <ToggleGroupItem value="admin" className={TG}>Panel administratora</ToggleGroupItem>
      </ToggleGroup>
      {inExam && (
        <span className="flex items-center gap-2">
          <span className="text-white/70 max-lg:hidden">Wypełnij przykładem:</span>
          <Select items={items} value={E!.example ?? null} onValueChange={(v) => { if (v) fillExample(v as string) }}>
            <SelectTrigger size="sm" className="min-w-44 border-white/25 font-mono text-white hover:bg-white/10 [&_svg]:text-white/60" aria-label="Wypełnij przykładem"><SelectValue placeholder="— wybierz —" /></SelectTrigger>
            <SelectContent>{items.map((i) => <SelectItem key={i.value} value={i.value} className="font-mono">{i.label}</SelectItem>)}</SelectContent>
          </Select>
        </span>
      )}
      <span className="min-w-0 flex-1" />
      <span className="truncate text-white/50 max-xl:hidden">Dane i obliczenia z aplikacji · B3/6 10/10 · DKCP 8/8 przypadków zgodnych</span>
      <Button variant="ghost" size="icon-sm" className="text-white/70 hover:bg-white/10 hover:text-white" title="Zablokuj prototyp" aria-label="Zablokuj prototyp" onClick={lockAgain}><LockSimpleIcon /></Button>
    </div>
  )
}
