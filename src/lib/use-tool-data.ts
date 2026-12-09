// The published tool versions in React: loaded once (dynamic import, see tool-data.ts), then read synchronously.
import { useEffect, useSyncExternalStore } from "react"
import { loadToolData, type ToolData, type ToolSlug } from "@/lib/tool-data"

const ready = new Map<ToolSlug, ToolData>()
const failed = new Map<ToolSlug, string>()
const pending = new Set<ToolSlug>()
const listeners = new Map<ToolSlug, ((data: ToolData) => void)[]>()
const subs = new Set<() => void>()
let version = 0
const emit = () => { version++; subs.forEach((f) => f()) }

/** The loaded data, or null while loading (or after a failure). */
export const peekToolData = (slug: ToolSlug): ToolData | null => ready.get(slug) ?? null

/** Runs once when the data are loaded (at once when they already are). */
export function onToolData(slug: ToolSlug, fn: (data: ToolData) => void) {
  const data = ready.get(slug)
  if (data) fn(data)
  else listeners.set(slug, [...(listeners.get(slug) ?? []), fn])
}

export function preloadToolData(slug: ToolSlug) {
  if (ready.has(slug) || pending.has(slug)) return
  pending.add(slug); failed.delete(slug)
  loadToolData(slug).then(
    (data) => { ready.set(slug, data); for (const fn of listeners.get(slug) ?? []) fn(data); listeners.delete(slug) },
    (error: unknown) => { failed.set(slug, error instanceof Error ? error.message : String(error)) },
  ).finally(() => { pending.delete(slug); emit() })
}

export function useToolData(slug: ToolSlug): { data: ToolData | null; error: string | null; retry: () => void } {
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => version)
  useEffect(() => { preloadToolData(slug) }, [slug])
  return { data: ready.get(slug) ?? null, error: failed.get(slug) ?? null, retry: () => preloadToolData(slug) }
}
