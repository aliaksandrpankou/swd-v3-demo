/* One AlertDialog for the whole prototype, opened with confirm({...}). */
import { useSyncExternalStore, type ReactNode } from "react"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogMedia, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { cn } from "cn"

type Opts = { title: ReactNode; body?: ReactNode; cancel?: string; ok?: string; onOk?: () => void | boolean; icon?: ReactNode; tone?: "default" | "warning" | "destructive"; wide?: boolean; okDisabled?: boolean }
let cur: Opts | null = null
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
export function confirm(o: Opts) { cur = o; emit() }
export function closeConfirm() { cur = null; emit() }

export function ConfirmHost() {
  const o = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => cur)
  return (
    <AlertDialog open={!!o} onOpenChange={(v) => { if (!v) closeConfirm() }}>
      {o && (
        <AlertDialogContent className={cn(o.wide && "data-[size=default]:max-w-2xl data-[size=default]:sm:max-w-2xl")}>
          <AlertDialogHeader>
            {o.icon && (
              <AlertDialogMedia className={cn(o.tone === "warning" && "bg-warning/10 text-warning", o.tone === "destructive" && "bg-destructive/10 text-destructive", (!o.tone || o.tone === "default") && "bg-primary/10 text-primary")}>
                {o.icon}
              </AlertDialogMedia>
            )}
            <AlertDialogTitle className="text-sm leading-snug">{o.title}</AlertDialogTitle>
            {o.body && <AlertDialogDescription render={<div />} className="text-xs/relaxed">{o.body}</AlertDialogDescription>}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{o.cancel ?? "Anuluj"}</AlertDialogCancel>
            {o.ok && <AlertDialogAction disabled={o.okDisabled} onClick={() => { const keep = o.onOk?.(); if (keep !== true) closeConfirm() }}>{o.ok}</AlertDialogAction>}
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  )
}
