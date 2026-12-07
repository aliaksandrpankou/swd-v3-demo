"use strict";
/* ============ utils ============ */
const $ = (q, r = document) => r.querySelector(q);
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (n, d) => n == null || Number.isNaN(n) ? "–" : (d == null ? String(n) : Number(n).toFixed(d)).replace(".", ",");
const clone = (o) => JSON.parse(JSON.stringify(o));
const todayISO = () => new Date().toISOString().slice(0, 10);
const plDate = (iso) => iso ? iso.split("-").reverse().join(".") : "–";
const slugify = (s) => s.replace(/ł/g, "l").replace(/Ł/g, "L").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32);
/** Accepts every minus sign people type (- − – — ‐ ‑) and a decimal comma. */
function parseNum(raw) {
  const s = String(raw ?? "").trim().replace(/[−–—‐‑﹣－]/g, "-").replace(",", ".").replace(/\s+/g, "");
  if (s === "") return { empty: true };
  if (!/^-?\d+(\.\d+)?$/.test(s)) return { bad: true };
  return { v: Number(s) };
}
function decimalsOf(step) { const s = String(step); return s.includes(".") ? s.split(".")[1].length : 0; }
/** Validation message for a number field, phrased as "how to fix it". */
function numError(f, raw) {
  const p = parseNum(raw);
  if (p.empty) return f.required === false ? "" : "To pole jest wymagane.";
  const range = `Wpisz liczbę od ${fmt(f.min)} do ${fmt(f.max)}.`;
  if (p.bad) return `Niepoprawny format. ${range}`;
  const step = f.step || 1;
  if (p.v < f.min || p.v > f.max) return range;
  if (Math.abs(p.v / step - Math.round(p.v / step)) > 1e-9) return `${range} Dozwolone wartości co ${fmt(step)}${step === 0.5 ? " (np. 23,5)" : step === 0.1 ? " (np. 8,5)" : ""}.`;
  return "";
}
/* ============ data ============ */
const D = window.__DATA__;
const B36 = D.b36, TABLES = D.tables, CASES = D.cases;
const idOfCaseKey = (k) => "t" + k.split(".")[0];
const LEVELS = [[1, 2, "niski"], [3, 4, "poniżej przeciętnej"], [5, 6, "przeciętny"], [7, 8, "powyżej przeciętnej"], [9, 10, "wysoki"]];
const levelOf = (v) => (LEVELS.find(([a, b]) => v >= a && v <= b) || [0, 0, "–"])[2];
/* metric frames ("Ramka") as in the client's specifications */
const FRAMES = {
  b36: [
    { title: "Osoba badana", fields: ["birthDate", "sex", "residence"] },
    { title: "Rodzina", fields: ["fatherEducation", "motherEducation"] },
    { title: "Wcześniejsze badania", fields: ["priorExam", "priorExamDate", "diagnosis", "diagnosisOther"] },
    { title: "Badanie", fields: ["examiner", "examinationDate"], age: true },
  ],
  dkcp: [
    { title: "Osoba badana", fields: ["firstName", "birthDate", "sex"] },
    { title: "Miejsce zamieszkania", fields: ["residence"] },
    { title: "Rodzina", fields: ["fatherEducation", "motherEducation"] },
    { title: "Badanie", fields: ["examiner", "examinationDate"], age: true },
  ],
};
function dkcpDef() {
  const p = clone(D.pdj);
  return { slug: "dkcp", name: "Diagnoza kompetencji czytania i pisania (DKCP)", ageGroups: p.ageGroups, metric: p.metric,
    form: { steps: p.form.steps.map((s) => ({ ...s, title: "Pomiar jakościowy" })) }, steps: [], indicators: [], resultsTable: [] };
}
const DKCP_EXCLUSIVE = { C: "1", G: "1" }; // spec: option 1 excludes 2–5 and back
/* ============ app state (in memory; a prototype) ============ */
function mkVersion(n, status, def, date) { return { n, status, def: clone(def), date, logic: n === 1 ? "v1 · 05.12.2026" : "v" + n }; }
const TOOLS = {
  b36: { key: "b36", slug: "b3-6", short: "B3/6", full: B36.name, prefix: "B36", digits: 9, age: "3;0–6;11", time: "ok. 90 min", status: "Aktywne",
    desc: "Bateria do diagnozy rozwoju psychomotorycznego dzieci w wieku od 3 do 6 lat. Przygotuj zeszyt odpowiedzi i arkusz wyników: wyniki surowe wpisujesz po zakończeniu badania.",
    versions: [mkVersion(1, "Aktywna", B36, "05.12.2026")] },
  dkcp: { key: "dkcp", slug: "dkcp", short: "DKCP", full: "Diagnoza kompetencji czytania i pisania u uczniów szkół podstawowych. Pomiar jakościowy", prefix: "PDJ", digits: 9, age: "7;0–15;11", time: "ok. 45 min", status: "Aktywne",
    desc: "Pomiar jakościowy umiejętności czytania i pisania. Wynik ma postać opisu słownego.",
    versions: [mkVersion(1, "Aktywna", dkcpDef(), "04.12.2026")] },
};
const ORDER = ["dkcp", "b36"];
const activeVersion = (t) => t.versions.find((v) => v.status === "Aktywna");
const draftVersion = (t) => t.versions.find((v) => v.status === "Szkic");
/* access codes: a small invented store */
let codeSeq = 712004;
const CODES = [];
function makeCode(tool, test) { codeSeq += 7919; const t = TOOLS[tool]; return t.prefix + String(codeSeq * 13 % 10 ** t.digits).padStart(t.digits, "0") + (test ? "" : ""); }
function seedCodes() {
  const batches = [{ tool: "b36", n: 40, batch: "B-2026-12-05/1", test: false }, { tool: "b36", n: 10, batch: "T-2026-12-07/1", test: true }, { tool: "dkcp", n: 30, batch: "D-2026-12-04/1", test: false }, { tool: "dkcp", n: 5, batch: "T-2026-12-07/2", test: true }];
  for (const b of batches) for (let i = 0; i < b.n; i++) CODES.push({ code: makeCode(b.tool), tool: b.tool, batch: b.batch, test: b.test, used: null });
}
seedCodes();
const EXAMS = []; // completed examinations (seeded from the reference cases, invented data)
const BATCHES = [{ id: "B-2026-12-05/1", tool: "b36", n: 40, date: "05.12.2026", test: false }, { id: "D-2026-12-04/1", tool: "dkcp", n: 30, date: "04.12.2026", test: false }, { id: "T-2026-12-07/1", tool: "b36", n: 10, date: "07.12.2026", test: true }, { id: "T-2026-12-07/2", tool: "dkcp", n: 5, date: "07.12.2026", test: true }];
const S = { mode: "portal", route: "#/", exam: null, ui: { pinned: false, peek: false } };
try { S.ui.pinned = localStorage.getItem("swd_pin") === "1"; } catch (e) {}
/* ============ toast + dialogs ============ */
let toastT;
function toast(html, ms = 3200) { const t = $("#toast"); t.innerHTML = html; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), ms); }
function dialog({ title, body, actions, wide }) {
  const host = $("#modal");
  host.innerHTML = `<div class="ov" role="presentation"><div class="dlg ${wide ? "wide" : ""}" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh"><h3 id="dlg-t">${title}</h3></div><div class="db">${body || ""}</div><div class="df">${(actions || []).map((a, i) => `<button class="btn ${a.pri ? "pri" : ""}" data-a="${i}">${a.label}</button>`).join("")}</div></div></div>`;
  host.querySelectorAll("[data-a]").forEach((b) => b.onclick = () => { const a = actions[+b.dataset.a]; if (a.keep) { a.fn && a.fn(); return; } closeDlg(); a.fn && a.fn(); });
  host.querySelector(".ov").onclick = (e) => { if (e.target.classList.contains("ov")) closeDlg(); };
  setTimeout(() => { const f = host.querySelector(".df .btn.pri") || host.querySelector(".df .btn"); f && f.focus(); }, 20);
}
function closeDlg() { $("#modal").innerHTML = ""; }
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("#modal").innerHTML) closeDlg(); });
/* ============ prototype bar ============ */
function pbar() {
  const inExam = S.mode === "portal" && S.exam && S.exam.step < S.exam.steps.length - 1;
  const ex = inExam ? (S.exam.tool === "b36" ? CASES.map((c) => `<option value="${c.id}">${c.id} · wiek ${c.expected.age}</option>`).join("") : `<option value="pdj-02">przykład DKCP (pdj-02)</option>`) : "";
  $("#pbar").innerHTML = `<b>Prototyp SWD v3</b><span class="pill">07.12.2026 · dane przykładowe</span>
   <span class="seg"><button class="${S.mode === "portal" ? "on" : ""}" onclick="go('#/')">Portal diagnosty</button><button class="${S.mode === "admin" ? "on" : ""}" onclick="go('#/admin')">Panel administratora</button></span>
   ${inExam ? `<span>Wypełnij przykładem: <select id="exSel"><option value="">— wybierz —</option>${ex}</select></span>` : ""}
   <span class="sp"></span><span style="color:#888">Obliczenia B3/6: prawdziwe tabele norm klienta · 10/10 przypadków zgodnych</span>`;
  const s = $("#exSel"); if (s) s.onchange = () => { if (s.value) fillExample(s.value); };
}
/* ============ router ============ */
function go(h) { if (location.hash === h) render(); else location.hash = h; }
window.addEventListener("hashchange", render);
function render() {
  const h = location.hash || "#/";
  S.route = h; S.mode = h.startsWith("#/admin") ? "admin" : "portal";
  pbar();
  const root = $("#root");
  if (S.mode === "admin") renderAdmin(root, h); else renderPortal(root, h);
}
