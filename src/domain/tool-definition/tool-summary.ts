// A tool as the diagnostician's portal shows it: the list card and the intro page. The full tool
// definition (steps, sections, questions) will live next to this type when the builder exists.

import type { AgeRange } from "../age";

export type ToolStatus = "draft" | "active" | "maintenance";

/** A version (wersja badania) of a tool, for example the full or the short one. */
export interface ToolVersion {
  readonly id: string;
  readonly name: string;
}

type ToolSummaryBase = {
  slug: string;
  /** Short name, for example `Stanford-Binet 5`. */
  name: string;
  /** Full name, for example `Skale Inteligencji Stanford-Binet, wydanie piąte`. */
  fullName: string;
  description: string;
  ageRange: AgeRange;
  /** Typical duration as display text, for example `ok. 45 min`. Absent when the description of the tool has none. */
  duration?: string;
  /** How many answer steps the examination has. */
  stepCount: number;
  /** What the diagnostician should have ready (Przygotuj). May be empty. */
  prepare: readonly string[];
  /** At least one. The first is preselected. */
  versions: readonly [ToolVersion, ...ToolVersion[]];
  /**
   * The slug of the stored tool definition, for a tool that is run by the engine (PDJ). Such a
   * tool's metric form, answer screen and report are built from the published version of its
   * definition, and it can be started only while one exists. Tools without it use the INC-002 seed form.
   */
  definitionId?: string;
};

export type ToolSummary =
  | (ToolSummaryBase & { status: "draft" | "active" })
  | (ToolSummaryBase & { status: "maintenance"; maintenanceNote: string });

/** A diagnostician sees active tools and tools under maintenance; drafts are hidden. */
export function isVisibleToDiagnostician(tool: ToolSummary): boolean {
  return tool.status !== "draft";
}

export function visibleToDiagnostician(tools: readonly ToolSummary[]): ToolSummary[] {
  return tools.filter(isVisibleToDiagnostician);
}

/**
 * The tool as diagnosticians see it once its readiness is known (INC-004 criterion 28): an active
 * tool whose report data are incomplete is shown as under maintenance, with the given note.
 */
export function withReadiness(tool: ToolSummary, ready: boolean, notReadyNote: string): ToolSummary {
  if (ready || tool.status !== "active") return tool;
  return { ...tool, status: "maintenance", maintenanceNote: notReadyNote };
}

/**
 * A tool run by the engine as diagnosticians see it: without a published version of its definition
 * it is shown as under maintenance with the note. A tool that is not run by the engine is unchanged.
 */
export function applyPublication(tool: ToolSummary, hasPublishedVersion: boolean, notReadyNote: string): ToolSummary {
  if (tool.definitionId === undefined) return tool;
  return withReadiness(tool, hasPublishedVersion, notReadyNote);
}

/** Only an active tool can be opened and an examination started with it. */
export function canStart(tool: ToolSummary): boolean {
  return tool.status === "active";
}

/** Whether the diagnostician has a version to choose. With one version there is no choice. */
export function hasVersionChoice(tool: Pick<ToolSummary, "versions">): boolean {
  return tool.versions.length > 1;
}

/**
 * The version an examination starts with: the requested one when the tool has it, otherwise the
 * first. An unknown or missing request (a typed or stale URL) falls back to the first version.
 */
export function preselectVersion(tool: Pick<ToolSummary, "versions">, requestedId?: string | null): ToolVersion {
  return tool.versions.find((version) => version.id === requestedId) ?? tool.versions[0];
}

/** Lower case, without Polish diacritics and surrounding whitespace. */
export function normalizeForSearch(text: string): string {
  return text
    .toLocaleLowerCase("pl")
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    // "ł" has no Unicode decomposition, so NFD alone leaves it in place.
    .replace(/ł/g, "l")
    .replace(/\s+/g, " ")
    .trim();
}

/** Whether a tool name matches what the diagnostician typed. An empty query matches everything. */
export function matchesSearch(name: string, query: string): boolean {
  const q = normalizeForSearch(query);
  return q === "" || normalizeForSearch(name).includes(q);
}
