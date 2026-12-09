/* Prototype bar: outside the product (switch portal/admin, fill examples, lock). */
import { LockSimpleIcon } from "@phosphor-icons/react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Button } from "@/components/ui/button"
import { go, todayISO } from "@/lib/model"
import { caseMeta } from "@/lib/case-runs"
import { X, fillExample } from "@/portal/exam"
import { lockAgain } from "./Gate"
import { AppearanceButton } from "./Appearance"

/** Which version is on screen: push day (Warsaw) and commit (vite.config.ts). */
const STAMP = `${__BUILD__.date} · ${__BUILD__.sha}`

const TG = "border-white/20 bg-transparent px-2.5 text-xs text-white/70 hover:bg-white/10 hover:text-white data-pressed:bg-white data-pressed:text-[oklch(0.2_0.03_262)]"
export function Bar({ admin }: { admin: boolean }) {
  const E = X.exam
  const inExam = !admin && !!E && location.hash.includes("/badanie") && E.step < E.steps.length - 1
  const items = inExam ? E!.data.cases.map((c) => ({ value: c.id, label: `${c.id} · ${caseMeta(E!.data, c, todayISO()).meta}` })) : []
  return (
    <div className="flex h-10 shrink-0 print:hidden items-center gap-3 overflow-hidden bg-[oklch(0.2_0.03_262)] px-3.5 font-mono text-xs whitespace-nowrap text-white max-sm:gap-2 max-sm:px-2">
      <b className="max-sm:hidden">Prototyp SWD v3</b>
      <span className="border border-dashed border-white/25 px-2 py-0.5 text-white/60 max-md:hidden" title={`Wersja prototypu: ${STAMP} · dane przykładowe`}>{STAMP} · dane przykładowe</span>
      <ToggleGroup value={[admin ? "admin" : "portal"]} onValueChange={(v) => { const x = v[0]; if (x) go(x === "admin" ? "#/admin" : "#/") }} variant="outline" size="sm">
        <ToggleGroupItem value="portal" className={TG} aria-label="Portal diagnosty">Portal<span className="max-sm:hidden"> diagnosty</span></ToggleGroupItem>
        <ToggleGroupItem value="admin" className={TG} aria-label="Panel administratora"><span className="max-sm:hidden">Panel administratora</span><span className="sm:hidden">Admin</span></ToggleGroupItem>
      </ToggleGroup>
      {inExam && (
        <span className="flex min-w-0 items-center gap-2 sm:shrink-0">
          <span className="text-white/70 max-lg:hidden">Wypełnij przykładem:</span>
          <Select items={items} value={E!.example ?? null} onValueChange={(v) => { if (v) fillExample(v as string) }}>
            <SelectTrigger size="sm" className="min-w-44 border-white/25 max-sm:w-36 max-sm:min-w-0 font-mono text-white hover:bg-white/10 [&_svg]:text-white/60" aria-label="Wypełnij przykładem"><SelectValue placeholder="— wybierz —" /></SelectTrigger>
            <SelectContent>{items.map((i) => <SelectItem key={i.value} value={i.value} className="font-mono">{i.label}</SelectItem>)}</SelectContent>
          </Select>
        </span>
      )}
      <span className="min-w-0 flex-1" />
      <span className="truncate text-white/50 max-xl:hidden">Dane i obliczenia z aplikacji · B3/6 10/10 · DKCP 8/8 przypadków zgodnych</span>
      <AppearanceButton className="text-white/70 hover:bg-white/10 hover:text-white" />
      <Button variant="ghost" size="icon-sm" className="text-white/70 hover:bg-white/10 hover:text-white" title="Zablokuj prototyp" aria-label="Zablokuj prototyp" onClick={lockAgain}><LockSimpleIcon /></Button>
    </div>
  )
}
