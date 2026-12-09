/* Simple password gate for the static prototype: keeps casual visitors out, not real security
   (the site is static; anyone determined can read the files). Only the SHA-256 hash is stored here. */
import { useState, type ReactNode } from "react"
import { LockKeyIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

const HASH = "6f8876295c16fe2ee647d2b19bdf9367f898cbfc455e3c7169ff8584bc267258"
const KEY = "swd-v3-gate"
async function sha256(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("")
}
function isOpen() { try { return localStorage.getItem(KEY) === HASH } catch { return false } }

export function Gate({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(isOpen)
  const [pw, setPw] = useState("")
  const [err, setErr] = useState("")
  const [busy, setBusy] = useState(false)
  if (open) return <>{children}</>
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true)
    const ok = (await sha256(pw.trim())) === HASH
    setBusy(false)
    if (!ok) { setErr("Nieprawidłowe hasło."); return }
    try { localStorage.setItem(KEY, HASH) } catch { /* private mode: ask again next time */ }
    setOpen(true)
  }
  return (
    <div className="grid min-h-dvh place-items-center bg-page p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <div className="mb-2 grid size-10 place-items-center bg-primary/10 text-primary"><LockKeyIcon className="size-5" /></div>
          <CardTitle className="text-base font-bold">Prototyp SWD v3</CardTitle>
          <CardDescription>Pracownia Testów Psychologicznych i Pedagogicznych. Dostęp chroniony hasłem.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <Field data-invalid={!!err || undefined}>
              <FieldLabel htmlFor="gate-pw" className="text-[13px]">Hasło</FieldLabel>
              <Input id="gate-pw" type="password" autoFocus autoComplete="current-password" value={pw} aria-invalid={!!err || undefined} onChange={(e) => { setPw(e.target.value); setErr("") }} className="h-9 text-sm md:text-sm" />
              <FieldError>{err}</FieldError>
            </Field>
            <Button type="submit" size="lg" className="h-9 text-[13px]" disabled={!pw || busy}>Wejdź</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
export function lockAgain() { try { localStorage.removeItem(KEY) } catch { /* ignore */ } location.reload() }
