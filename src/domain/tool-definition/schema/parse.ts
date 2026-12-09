import { toolDefinitionSchema, type CalculationStep, type FieldDefinition, type ToolDefinition } from "./schema";

export interface DefinitionError {
  /** Path to the field, for example `calculation.steps[3].table`. Empty for the whole document. */
  path: string;
  message: string;
}

export type ParseResult = { ok: true; definition: ToolDefinition } | { ok: false; errors: DefinitionError[] };

export function formatPath(segments: readonly PropertyKey[]): string {
  let out = "";
  for (const segment of segments) {
    if (typeof segment === "number") out += `[${segment}]`;
    else out += out === "" ? String(segment) : `.${String(segment)}`;
  }
  return out;
}

const FORBIDDEN_KEYS = new Set(["formula", "expression", "expr", "script", "code", "eval", "function", "fn"]);

/** Formulas as strings and executable code are not part of the description. */
function forbiddenKeyErrors(value: unknown, path: (string | number)[], errors: DefinitionError[]): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => forbiddenKeyErrors(item, [...path, index], errors));
  } else if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key.toLowerCase())) {
        errors.push({ path: formatPath([...path, key]), message: "Formulas and executable code are not allowed in a tool definition." });
      } else {
        forbiddenKeyErrors(item, [...path, key], errors);
      }
    }
  }
}

function stepInputs(step: CalculationStep): { fields: string[]; indicators: string[]; table?: string } {
  switch (step.kind) {
    case "sum":
      return { fields: step.fields, indicators: [] };
    case "weightedSum":
      return { fields: step.terms.map((t) => t.field), indicators: [] };
    case "composite":
      return { fields: [], indicators: step.inputs.map((i) => i.indicator) };
    case "normLookup":
    case "confidenceInterval":
    case "rangePhrase":
      return { fields: [], indicators: [step.input], table: step.table };
    case "stenLevel":
      return { fields: [], indicators: [step.input] };
  }
}

function checkBands(bands: { from: number; to: number }[], path: string, errors: DefinitionError[]): void {
  const sorted = bands.map((band, index) => ({ ...band, index })).sort((a, b) => a.from - b.from || a.to - b.to);
  for (const band of sorted) {
    if (band.from > band.to || band.from < 1 || band.to > 10) {
      errors.push({ path: `${path}[${band.index}]`, message: "A band must lie within 1-10 and have from <= to." });
    }
  }
  let expected = 1;
  for (const band of sorted) {
    if (band.from > band.to) continue;
    if (band.from > expected) {
      errors.push({ path, message: `Bands leave a gap: STEN ${expected}-${band.from - 1} is not covered.` });
    } else if (band.from < expected) {
      errors.push({ path: `${path}[${band.index}]`, message: `Bands overlap at STEN ${band.from}-${Math.min(expected - 1, band.to)}.` });
    }
    expected = Math.max(expected, band.to + 1);
  }
  if (expected <= 10) errors.push({ path, message: `Bands leave a gap: STEN ${expected}-10 is not covered.` });
}

function duplicates<T>(items: readonly T[], keyOf: (item: T) => string): number[] {
  const seen = new Set<string>();
  const out: number[] = [];
  items.forEach((item, index) => {
    const key = keyOf(item);
    if (seen.has(key)) out.push(index);
    seen.add(key);
  });
  return out;
}

function monthsOf(age: string): number {
  const [years, months] = age.split(";").map(Number);
  return (years ?? 0) * 12 + (months ?? 0);
}

/** Both bounds are inclusive, in whole months: groups must neither share a month nor leave one uncovered. */
function ageGroupRangeErrors(groups: ToolDefinition["ageGroups"], add: (path: string, message: string) => void): void {
  const sorted = groups
    .map((g, index) => ({ index, from: monthsOf(g.from), to: monthsOf(g.to) }))
    .filter((g) => g.from <= g.to)
    .sort((a, b) => a.from - b.from || a.to - b.to);
  let covered: number | undefined;
  for (const g of sorted) {
    if (covered !== undefined) {
      if (g.from <= covered) add(`ageGroups[${g.index}]`, "The group shares months with another age group.");
      else if (g.from > covered + 1) add(`ageGroups[${g.index}]`, "There is a gap in months between this group and the previous one.");
    }
    covered = Math.max(covered ?? g.to, g.to);
  }
}

function checkActiveWhen(
  activeWhen: { ageGroup: string[] } | undefined,
  path: string,
  ageGroupIds: Set<string>,
  add: (path: string, message: string) => void,
): void {
  const ids = activeWhen?.ageGroup ?? [];
  ids.forEach((id, i) => {
    if (!ageGroupIds.has(id)) add(path, `Unknown age group "${id}".`);
    else if (ids.indexOf(id) !== i) add(`${path}[${i}]`, `Age group "${id}" is listed more than once.`);
  });
}

function referenceErrors(def: ToolDefinition): DefinitionError[] {
  const errors: DefinitionError[] = [];
  const add = (path: string, message: string) => errors.push({ path, message });

  const ageGroupIds = new Set(def.ageGroups.map((g) => g.id));
  duplicates(def.ageGroups, (g) => g.id).forEach((i) => add(`ageGroups[${i}].id`, "Duplicate age group id."));
  def.ageGroups.forEach((g, i) => {
    if (monthsOf(g.from) > monthsOf(g.to)) add(`ageGroups[${i}]`, "The group starts after it ends.");
  });

  ageGroupRangeErrors(def.ageGroups, add);

  const fields: { field: FieldDefinition; path: string }[] = [
    ...def.metric.fields.map((field, i) => ({ field, path: `metric.fields[${i}]` })),
    ...def.form.steps.flatMap((s, si) => s.fields.map((field, i) => ({ field, path: `form.steps[${si}].fields[${i}]` }))),
  ];
  duplicates(def.form.steps, (s) => s.id).forEach((i) => add(`form.steps[${i}].id`, `Duplicate form step id "${def.form.steps[i].id}".`));
  const fieldIds = new Set<string>();
  const fieldKinds = new Map<string, FieldDefinition["kind"]>();
  for (const { field, path } of fields) {
    if (fieldIds.has(field.id)) {
      add(`${path}.id`, `Duplicate field id "${field.id}".`);
      fieldKinds.delete(field.id); // the type of an ambiguous id is not checked again
    } else {
      fieldKinds.set(field.id, field.kind);
    }
    fieldIds.add(field.id);
    if (field.kind === "number" && field.min > field.max) add(`${path}.min`, "min is greater than max.");
    if (field.kind === "singleChoice" || field.kind === "multiChoice") {
      duplicates(field.options, (o) => o.value).forEach((i) =>
        add(`${path}.options[${i}].value`, `Duplicate option value "${field.options[i].value}".`),
      );
    }
    checkActiveWhen(field.activeWhen, `${path}.activeWhen.ageGroup`, ageGroupIds, add);
  }
  for (const { field, path } of fields) {
    const condition = field.showWhen;
    if (!condition) continue;
    const source = def.metric.fields.find((f) => f.id === condition.field);
    if (!source) add(`${path}.showWhen.field`, `Unknown metric field "${condition.field}".`);
    else if (source.id === field.id) add(`${path}.showWhen.field`, "A field cannot depend on itself.");
    else if (source.kind !== "singleChoice" && source.kind !== "multiChoice") add(`${path}.showWhen.field`, "showWhen needs a choice field.");
    else if (!source.options.some((o) => o.value === condition.equals)) add(`${path}.showWhen.equals`, `"${condition.equals}" is not an option of "${source.id}".`);
  }

  const indicatorKeys = new Set<string>();
  def.calculation.indicators.forEach((ind, i) => {
    if (indicatorKeys.has(ind.key)) add(`calculation.indicators[${i}].key`, `Duplicate indicator key "${ind.key}".`);
    indicatorKeys.add(ind.key);
    checkActiveWhen(ind.activeWhen, `calculation.indicators[${i}].activeWhen.ageGroup`, ageGroupIds, add);
  });

  const tables = new Map(def.calculation.tables.map((t) => [t.key, t.kind]));
  duplicates(def.calculation.tables, (t) => t.key).forEach((i) => add(`calculation.tables[${i}].key`, "Duplicate table key."));
  const expectedTableKind = { normLookup: "norm", confidenceInterval: "interval", rangePhrase: "phrase" } as const;

  const produced = new Set<string>();
  const dependsOn = new Map<string, string[]>();
  def.calculation.steps.forEach((step, i) => {
    const base = `calculation.steps[${i}]`;
    if (!indicatorKeys.has(step.output)) add(`${base}.output`, `Unknown indicator "${step.output}".`);
    else if (produced.has(step.output)) add(`${base}.output`, `Indicator "${step.output}" is produced by more than one step.`);
    produced.add(step.output);

    const inputs = stepInputs(step);
    const fieldPath = (j: number) => (step.kind === "sum" ? `${base}.fields[${j}]` : `${base}.terms[${j}].field`);
    inputs.fields.forEach((id, j) => {
      if (!fieldIds.has(id)) add(fieldPath(j), `Unknown field "${id}".`);
      else if (fieldKinds.has(id) && fieldKinds.get(id) !== "number") {
        add(fieldPath(j), `Field "${id}" is of type ${fieldKinds.get(id)}; ${step.kind} needs a number field.`);
      }
    });
    inputs.indicators.forEach((id, j) => {
      const path = step.kind === "composite" ? `${base}.inputs[${j}].indicator` : `${base}.input`;
      if (!indicatorKeys.has(id)) add(path, `Unknown indicator "${id}".`);
    });
    if (inputs.table !== undefined) {
      const kind = tables.get(inputs.table);
      const wanted = expectedTableKind[step.kind as keyof typeof expectedTableKind];
      if (kind === undefined) add(`${base}.table`, `Unknown table "${inputs.table}".`);
      else if (kind !== wanted) add(`${base}.table`, `Table "${inputs.table}" is a ${kind} table; ${step.kind} needs a ${wanted} table.`);
    }
    if (step.kind === "normLookup") {
      step.keyedBy.forEach((key, j) => {
        if (key === "ageGroup") return;
        if (!def.metric.fields.some((f) => f.id === key)) {
          add(`${base}.keyedBy[${j}]`, `keyedBy "${key}" needs a metric field with id "${key}".`);
        }
      });
      duplicates(step.keyedBy, (k) => k).forEach((j) => add(`${base}.keyedBy[${j}]`, `Duplicate keyedBy "${step.keyedBy[j]}".`));
    }
    if (step.kind === "stenLevel" && step.bands) checkBands(step.bands, `${base}.bands`, errors);

    dependsOn.set(step.output, [...(dependsOn.get(step.output) ?? []), ...inputs.indicators]);
  });

  for (const key of indicatorKeys) {
    if (!produced.has(key)) add("calculation.indicators", `Indicator "${key}" is not produced by any step.`);
  }

  def.report.resultsTable.rows.forEach((row, i) => {
    for (const column of ["indicator", "ws", "level", "interval"] as const) {
      const key = row[column];
      if (key !== undefined && !indicatorKeys.has(key)) add(`report.resultsTable.rows[${i}].${column}`, `Unknown indicator "${key}".`);
    }
  });

  const textIds = new Set<string>();
  def.report.texts.forEach((text, i) => {
    const path = `report.texts[${i}]`;
    if (textIds.has(text.id)) add(`${path}.id`, `Duplicate report text id "${text.id}".`);
    else if (fieldIds.has(text.id) || indicatorKeys.has(text.id)) add(`${path}.id`, `Report text id "${text.id}" is also a field or indicator.`);
    textIds.add(text.id);
    if ("indicator" in text) {
      if (!indicatorKeys.has(text.indicator)) add(`${path}.indicator`, `Unknown indicator "${text.indicator}".`);
      checkActiveWhen(text.activeWhen, `${path}.activeWhen.ageGroup`, ageGroupIds, add);
    }
  });
  (def.report.recommendations?.byIndicator ?? []).forEach((entry, i) => {
    const path = `report.recommendations.byIndicator[${i}]`;
    if (!indicatorKeys.has(entry.indicator)) add(`${path}.indicator`, `Unknown indicator "${entry.indicator}".`);
    checkActiveWhen(entry.activeWhen, `${path}.activeWhen.ageGroup`, ageGroupIds, add);
  });

  (def.report.header ?? []).forEach((row, i) =>
    row.forEach((cell, j) => {
      if (cell.field !== undefined && cell.field !== "age" && !def.metric.fields.some((f) => f.id === cell.field)) {
        add(`report.header[${i}][${j}].field`, `Unknown metric field "${cell.field}" (use a metric field id or "age").`);
      }
    }),
  );

  const cycle = findCycle(dependsOn);
  if (cycle) {
    const stepIndex = def.calculation.steps.findIndex((s) => s.output === cycle[0]);
    add(`calculation.steps[${stepIndex}]`, `Indicators depend on each other in a cycle: ${cycle.join(" -> ")}.`);
  }
  return errors;
}

/** Returns the indicator keys of one cycle (first key repeated at the end), or undefined. */
function findCycle(graph: Map<string, string[]>): string[] | undefined {
  const state = new Map<string, "visiting" | "done">();
  const stack: string[] = [];
  const visit = (node: string): string[] | undefined => {
    if (state.get(node) === "done") return undefined;
    if (state.get(node) === "visiting") return [...stack.slice(stack.indexOf(node)), node];
    state.set(node, "visiting");
    stack.push(node);
    for (const next of graph.get(node) ?? []) {
      const found = visit(next);
      if (found) return found;
    }
    stack.pop();
    state.set(node, "done");
    return undefined;
  };
  for (const node of graph.keys()) {
    const found = visit(node);
    if (found) return found;
  }
  return undefined;
}

/** Validates a tool definition document (an object, or JSON text). Never throws. */
export function parseToolDefinition(json: unknown): ParseResult {
  let value = json;
  if (typeof json === "string") {
    try {
      value = JSON.parse(json);
    } catch {
      return { ok: false, errors: [{ path: "", message: "The document is not valid JSON." }] };
    }
  }

  const forbidden: DefinitionError[] = [];
  forbiddenKeyErrors(value, [], forbidden);
  if (forbidden.length > 0) return { ok: false, errors: forbidden };

  const parsed = toolDefinitionSchema.safeParse(value);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((issue) => ({ path: formatPath(issue.path), message: issue.message })) };
  }
  const errors = referenceErrors(parsed.data);
  return errors.length > 0 ? { ok: false, errors } : { ok: true, definition: parsed.data };
}
