// @ts-nocheck
/** @deprecated Replaced by the app's domain code (src/domain, src/lib/tool-data.ts). Delete once T02/T03 stop using it. */
/* B3/6 calculation engine — same semantics as domain/scoring/calculate.ts (verified 10/10 on the client reference cases). */
// SWD prototype engine: runs the B3/6 tool definition (calculation steps) on the client's norm tables.
// Same semantics as domain/scoring/calculate.ts, written small for the static prototype.
export function ageOf(birth, exam) {
  const b = new Date(birth + "T00:00:00"), e = new Date(exam + "T00:00:00");
  if (isNaN(b) || isNaN(e) || e < b) return null;
  let m = (e.getFullYear() - b.getFullYear()) * 12 + (e.getMonth() - b.getMonth());
  if (e.getDate() < b.getDate()) m -= 1;
  return { months: m, y: Math.floor(m / 12), m: m % 12, text: Math.floor(m / 12) + ";" + (m % 12) };
}
export function parseYM(s) { const [y, m] = s.split(";").map(Number); return y * 12 + m; }
export function ageGroupFor(def, months) {
  return def.ageGroups.find((g) => months >= parseYM(g.from) && months <= parseYM(g.to)) || null;
}
export function activeField(f, gid) { return !f.activeWhen || f.activeWhen.ageGroup.includes(gid); }
function lookupNorm(tables, name, gid, score) {
  const t = tables.norm[name]; if (!t) throw new Error("Brak tabeli " + name);
  const rows = t.g[gid]; if (!rows) throw new Error("Brak grupy " + gid + " w " + name);
  for (const [a, b, v] of rows) if (score >= a - 1e-9 && score <= b + 1e-9) return v;
  throw new Error(name + ": brak wiersza dla wyniku " + score);
}
export function calculate(def, tables, answers, months): any {
  const g = ageGroupFor(def, months); if (!g) return { ok: false, error: "Wiek poza zakresem narzędzia" };
  const gid = g.id;
  const fields = def.form.steps.flatMap((s) => s.fields);
  const inactiveFields = new Set(fields.filter((f) => !activeField(f, gid)).map((f) => f.id));
  const values = {}, levels = {}, intervals = {}, inactive = new Set();
  for (const i of def.indicators) if (i.activeWhen && !i.activeWhen.ageGroup.includes(gid)) inactive.add(i.key);
  const byOut = new Map(def.steps.map((s) => [s.output, s]));
  const deps = (s) => s.kind === "sum" ? [] : s.kind === "composite" ? s.inputs.map((x) => x.indicator) : [s.input];
  const done = new Set();
  const run = (s) => {
    if (inactive.has(s.output) || (s.kind !== "composite" && deps(s).some((d) => inactive.has(d)))) { inactive.add(s.output); return; }
    switch (s.kind) {
      case "sum": {
        const act = s.fields.filter((f) => !inactiveFields.has(f));
        if (!act.length) { inactive.add(s.output); return; }
        values[s.output] = act.reduce((a, f) => a + (typeof answers[f] === "number" ? answers[f] : s.emptyAs ?? 0), 0); return;
      }
      case "composite": {
        const ins = s.inputs.filter((x) => !inactive.has(x.indicator));
        if (!ins.length || (!s.skipInactive && ins.length < s.inputs.length)) { inactive.add(s.output); return; }
        values[s.output] = ins.reduce((a, x) => a + values[x.indicator] * (x.weight ?? 1), 0); return;
      }
      case "normLookup": values[s.output] = lookupNorm(tables, s.table, gid, values[s.input]); return;
      case "stenLevel": { const v = values[s.input]; const b = s.bands.find((b) => v >= b.from && v <= b.to); levels[s.output] = b ? b.label : "–"; return; }
      case "confidenceInterval": {
        const w = (tables.pu[s.scale] || {})[gid]; if (!w) { intervals[s.output] = null; return; }
        const v = values[s.input];
        intervals[s.output] = { 90: [v - w[0], v + w[0]], 95: [v - w[1], v + w[1]] }; return;
      }
    }
  };
  const resolve = (out) => {
    if (done.has(out)) return; const s = byOut.get(out); if (!s) { if (inactive.has(out)) return; throw new Error("Nieznany wskaźnik " + out); }
    deps(s).forEach(resolve); run(s); done.add(out);
  };
  try { def.steps.forEach((s) => resolve(s.output)); } catch (e) { return { ok: false, error: e.message }; }
  return { ok: true, group: g, values, levels, intervals, inactive, inactiveFields };
}
