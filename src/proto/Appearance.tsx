/* Prototype-only appearance switch (feedback 09.12): colour theme and font, to compare with the client's
   black-and-white site. Stored in localStorage and applied as data attributes on <html>; the palettes
   themselves are CSS variable sets in src/index.css. */
import { useState } from "react"
import { GearSixIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"

const PALETTES = [
  { value: "mono", label: "Czarno-biała", hint: "Domyślna. Tylko czerń i odcienie szarości, jak strona Pracowni. Czerwony zostaje tylko dla błędów." },
  { value: "blue", label: "Czerń + niebieski", hint: "Czarno-biała z jednym kolorem akcentu: niebieskim." },
  { value: "color", label: "Kolorowa", hint: "Niebieski akcent i osobny kolor dla każdego obszaru na wykresach." },
] as const
const FONTS = [
  { value: "helvetica", label: "Helvetica Neue", hint: "Krój ze strony Pracowni (Helvetica Neue, Helvetica, Arial), także w panelu administratora; kody zostają o stałej szerokości.", family: '"Helvetica Neue", Helvetica, Arial, sans-serif' },
  { value: "opensans", label: "Open Sans", hint: "Domyślny. Open Sans w portalu, krój o stałej szerokości w panelu administratora.", family: '"Open Sans", sans-serif' },
] as const
type Pref = { palette: string; font: string }
const KEY = "swd-v3-look-2" // new key: the default changed to black-and-white (feedback 11.12), old choices reset
const DEFAULT: Pref = { palette: "mono", font: "opensans" }

function load(): Pref { try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) || "{}") } } catch { return DEFAULT } }
function apply(p: Pref) { const d = document.documentElement.dataset; d.palette = p.palette; d.font = p.font }
apply(load()) // before the first paint of the app (module is imported by main.tsx)

const opt = "flex cursor-pointer items-start gap-2.5 px-2 py-2 hover:bg-muted/60 has-[[data-checked]]:bg-muted"
export function AppearanceButton({ className }: { className?: string }) {
  const [p, setP] = useState(load)
  const set = (x: Partial<Pref>) => { const n = { ...p, ...x }; setP(n); apply(n); try { localStorage.setItem(KEY, JSON.stringify(n)) } catch { /* private mode */ } }
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="ghost" size="icon-sm" className={className} title="Wygląd (prototyp)" aria-label="Wygląd" />}><GearSixIcon /></SheetTrigger>
      <SheetContent side="right" className="w-80 max-w-[90vw] gap-0">
        <SheetHeader className="border-b">
          <SheetTitle>Wygląd</SheetTitle>
          <SheetDescription>Tylko w prototypie: porównanie wersji kolorystycznych i kroju pisma. Wybór zapamiętuje ta przeglądarka.</SheetDescription>
        </SheetHeader>
        <div className="grid gap-5 overflow-y-auto p-4">
          <section className="grid gap-2">
            <h3 id="look-palette" className="text-xs font-semibold">Kolorystyka</h3>
            <RadioGroup aria-labelledby="look-palette" value={p.palette} onValueChange={(v) => set({ palette: v as string })} className="grid gap-1">
              {PALETTES.map((o) => (
                <Label key={o.value} className={opt}>
                  <RadioGroupItem value={o.value} className="mt-0.5" />
                  <span className="grid min-w-0 flex-1 gap-1">
                    <span className="flex items-center justify-between gap-2 font-medium">{o.label}
                      {/* preview: the palette's own tokens, scoped by the data attribute */}
                      <span data-palette={o.value} className="flex shrink-0 gap-0.5" aria-hidden>
                        {["bg-primary", "bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-success", "bg-warning"].map((c) => <span key={c} className={`size-3 ${c}`} />)}
                      </span>
                    </span>
                    <span className="font-normal text-muted-foreground">{o.hint}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          </section>
          <Separator />
          <section className="grid gap-2">
            <h3 id="look-font" className="text-xs font-semibold">Krój pisma</h3>
            <RadioGroup aria-labelledby="look-font" value={p.font} onValueChange={(v) => set({ font: v as string })} className="grid gap-1">
              {FONTS.map((o) => (
                <Label key={o.value} className={opt}>
                  <RadioGroupItem value={o.value} className="mt-0.5" />
                  <span className="grid min-w-0 flex-1 gap-1">
                    <span className="text-sm font-medium" style={{ fontFamily: o.family }}>{o.label} — Diagnoza 123</span>
                    <span className="font-normal text-muted-foreground">{o.hint}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          </section>
          <Separator />
          <Button variant="outline" size="sm" className="justify-self-start" onClick={() => set(DEFAULT)}>Przywróć domyślny wygląd</Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
