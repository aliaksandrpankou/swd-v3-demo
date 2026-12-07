/* ================= ADMIN ================= */
const B = { key: null, node: "st:1", focus: 0, tab: "props", tree: true, right: true, issues: false, dev: "desk", group: "g60-65", hist: [], casesRun: null, cmpRun: null };
const KT = { tab: "kody", q: "", tool: "", st: "", page: 0 };
const TYPES = { number: ["Liczba", "wynik, zakres, krok"], singleChoice: ["Jednokrotny wybór", "przyciski radiowe"], multiChoice: ["Wielokrotny wybór", "pola wyboru"], select: ["Lista rozwijana", "lista"], text: ["Krótki tekst", "odpowiedź tekstowa"], date: ["Data", "np. data badania"] };
const FORMATS = [[1, "Liczby całkowite"], [0.1, "1 miejsce po przecinku (0–9)"], [0.5, "Tylko ,0 lub ,5"]];
/* ---------- seed examinations from the reference cases (invented data) ---------- */
(function seedExams() {
  CASES.forEach((c, i) => {
    const code = CODES.find((x) => x.tool === "b36" && !x.test && !x.used);
    const a = ageOf(c.input.birthDate, c.input.examDate), ans = {};
    for (const [k, v] of Object.entries(c.input.raw)) if (v != null) ans[idOfCaseKey(k)] = v;
    const r = calculate(B36, TABLES, ans, a.months);
    const d = new Date(); d.setDate(d.getDate() - (i * 3 + 1)); const date = d.toISOString().slice(0, 10);
    code.used = { date, exam: "E" + (100 + i) };
    EXAMS.push({ id: "E" + (100 + i), tool: "b36", ver: 1, code: code.code, test: false, date, age: a.text, months: a.months, sex: c.input.sex === "Kobieta" ? "female" : "male", metric: { birthDate: c.input.birthDate, examinationDate: c.input.examDate, sex: c.input.sex === "Kobieta" ? "female" : "male", examiner: "Jan Testowy" }, raw: ans, result: r, example: c.id });
  });
  const pc = CODES.find((x) => x.tool === "dkcp" && !x.test && !x.used); const d = new Date(); d.setDate(d.getDate() - 2);
  pc.used = { date: d.toISOString().slice(0, 10), exam: "E200" };
  EXAMS.push({ id: "E200", tool: "dkcp", ver: 1, code: pc.code, test: false, date: pc.used.date, age: "10;2", months: 122, sex: "female", metric: { firstName: "Ola", birthDate: "2016-03-14", examinationDate: pc.used.date, sex: "female", examiner: "A. Nowak" }, ans: D.pdjCase.input.answers, result: null, example: "pdj-02" });
})();
/* ---------- shell ---------- */
function railHTML(active) {
  const it = [["#/admin", "▦", "Narzędzia", "t"], ["#/admin/kody", "⌗", "Kody i badania", "k"], ["#/", "◉", "Podgląd portalu", "p"]];
  return `<nav class="rail ${S.ui.pinned ? "pin" : ""}" id="rail" aria-label="Menu panelu"><div class="railin"><a class="lg" onclick="pin()" title="Menu (Ctrl+\\)"><span class="i">☰</span><span class="tx">SWD · Administrator</span></a>
   ${it.map(([h, i, l, k]) => `<a href="${h}" class="${active === k ? "on" : ""}" title="${l}"><span class="i">${i}</span><span class="tx">${l}</span></a>`).join("")}
   <span class="sp"></span><a onclick="pin()"><span class="i">${S.ui.pinned ? "⇤" : "⇥"}</span><span class="tx">${S.ui.pinned ? "Zwiń menu" : "Przypnij menu"}</span></a><a title="admin@pracowniatestow.pl"><span class="i">AD</span><span class="tx">admin@pracowniatestow.pl</span></a><a onclick="toast('Wylogowano (prototyp).')"><span class="i">⏻</span><span class="tx">Wyloguj</span></a></div></nav>`;
}
function pin() { S.ui.pinned = !S.ui.pinned; try { localStorage.setItem("swd_pin", S.ui.pinned ? "1" : "0"); } catch (e) {} render(); }
function wireRail() {
  const r = $("#rail"); if (!r) return; let t;
  r.onmouseenter = () => { clearTimeout(t); t = setTimeout(() => r.classList.add("peek"), 160); };
  r.onmouseleave = () => { clearTimeout(t); r.classList.remove("peek"); };
}
document.addEventListener("keydown", (e) => {
  if (S.mode !== "admin") return;
  const tag = (e.target.tagName || "").toLowerCase(), inF = ["input", "textarea", "select"].includes(tag);
  if ((e.ctrlKey || e.metaKey) && e.key === "\\") { e.preventDefault(); pin(); }
  if (!B.key || inF) return;
  if (e.key === "[") { B.tree = !B.tree; render(); }
  if (e.key === "]") { B.right = !B.right; render(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); }
});
function renderAdmin(root, h) {
  const m = h.match(/^#\/admin\/t\/(\w+)/);
  let main, act = "t";
  if (m && TOOLS[m[1]]) { if (B.key !== m[1]) { B.key = m[1]; B.node = m[1] === "b36" ? "st:1" : "st:0"; B.focus = 0; B.casesRun = null; B.hist = []; } main = builderHTML(); }
  else if (h.startsWith("#/admin/kody")) { act = "k"; B.key = null; main = `<div class="amain">${kodyHTML()}</div>`; }
  else { B.key = null; main = `<div class="amain">${toolsHTML()}</div>`; }
  root.innerHTML = `<div class="admin">${railHTML(act)}${main}</div>`;
  wireRail();
  if (B.key) wireBuilder(); else if (act === "k") wireKody(); else wireTools();
}
/* ---------- tools list ---------- */
const TF = { q: "", st: "Wszystkie" };
function toolStats(k) {
  const ex = EXAMS.filter((e) => e.tool === k && !e.test), d30 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  return { n30: ex.filter((e) => e.date >= d30).length, all: ex.length, free: CODES.filter((c) => c.tool === k && !c.used && !c.test).length };
}
function toolsHTML() {
  const list = ORDER.map((k) => TOOLS[k]).filter((t) => (TF.st === "Wszystkie" || (TF.st === "Szkice" ? draftVersion(t) || t.status === "Szkic" : t.status === TF.st)) && (t.short + " " + t.full).toLowerCase().includes(TF.q.toLowerCase()));
  return `<div class="apage"><div class="ahead"><div class="grow"><div class="eyebrow">Narzędzia</div><h1>Narzędzia diagnostyczne</h1><div class="small muted">Kolejność kart = kolejność w portalu diagnosty. Przeciągnij kartę, aby ją zmienić.</div></div><button class="btn pri" onclick="newTool()">＋ Nowe narzędzie</button></div>
   <div class="row" style="margin-bottom:14px"><input class="input" style="max-width:320px" placeholder="Szukaj narzędzia" value="${esc(TF.q)}" id="tq"><span class="seg2">${["Wszystkie", "Aktywne", "Szkice", "Prace techniczne"].map((s) => `<button class="${TF.st === s ? "on" : ""}" data-st="${s}">${s}</button>`).join("")}</span></div>
   <div class="tgrid">${list.map((t) => { const s = toolStats(t.key), a = activeVersion(t), dr = draftVersion(t), i = ORDER.indexOf(t.key) + 1;
     return `<div class="tc" draggable="true" data-k="${t.key}"><div class="top"><span class="hdl" title="Przeciągnij">⋮⋮</span><span class="xs muted">${String(i).padStart(2, "0")}</span>
       <span class="badge ${t.status === "Aktywne" ? "" : "dash"}"><span class="dot"></span>${t.status}</span><span class="sp"></span>${a ? `<span class="badge solid">v${a.n} aktywna</span>` : ""}${dr ? `<span class="badge dash">v${dr.n} szkic</span>` : ""}</div>
       <div class="bd"><span class="badge solid">${esc(t.prefix)}</span><h3>${esc(t.short)}</h3><div class="small muted">${esc(t.full)}</div></div>
       <div class="stats"><div><b>${s.n30}</b><span class="xs muted">badań / 30 dni</span></div><div><b>${s.all}</b><span class="xs muted">badań łącznie</span></div><div><b>${s.free}</b><span class="xs muted">wolnych kodów</span></div></div>
       <div class="ft"><a class="btn pri sm" href="#/admin/t/${t.key}">✎ Edytuj</a><button class="btn sm" onclick="testTool('${t.key}')">▷ Testuj</button><a class="btn sm" href="#/admin/kody" onclick="KT.tool='${t.key}'">⌗ Kody i badania</a></div></div>`; }).join("")}</div></div>`;
}
function wireTools() {
  const q = $("#tq"); if (q) q.oninput = () => { TF.q = q.value; render(); const n = $("#tq"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  document.querySelectorAll("[data-st]").forEach((b) => b.onclick = () => { TF.st = b.dataset.st; render(); });
  let drag = null;
  document.querySelectorAll(".tc").forEach((c) => {
    c.ondragstart = () => { drag = c.dataset.k; c.classList.add("drag"); };
    c.ondragend = () => c.classList.remove("drag");
    c.ondragover = (e) => { e.preventDefault(); c.classList.add("over"); };
    c.ondragleave = () => c.classList.remove("over");
    c.ondrop = (e) => { e.preventDefault(); const to = c.dataset.k; if (drag && drag !== to) { ORDER.splice(ORDER.indexOf(drag), 1); ORDER.splice(ORDER.indexOf(to), 0, drag); toast("Zmieniono kolejność. Portal pokazuje narzędzia w tej kolejności."); } render(); };
  });
}
function newTool() {
  dialog({ title: "Nowe narzędzie", wide: false, body: `<div class="field"><label class="label" for="nt-s">Skrót (wyświetlany na karcie)</label><input id="nt-s" class="input" placeholder="np. SB6/18"></div>
    <div class="field"><label class="label" for="nt-f">Pełna nazwa</label><input id="nt-f" class="input"></div>
    <div class="row"><div class="field grow"><label class="label" for="nt-p">Prefiks kodów</label><input id="nt-p" class="input mono" placeholder="np. SB6"></div><div class="field grow"><label class="label" for="nt-a">Wiek (lata;mies.)</label><input id="nt-a" class="input mono" placeholder="6;0–18;11"></div></div>
    <p class="small muted">Narzędzie powstaje jako szkic v1 i nie jest widoczne w portalu do pierwszej publikacji.</p>`,
    actions: [{ label: "Anuluj" }, { label: "Utwórz szkic", pri: true, fn: () => {
      const s = $("#nt-s")?.value || "Nowe narzędzie"; } }] });
  const btn = document.querySelector('.df .btn.pri'); btn.onclick = () => {
    const s = $("#nt-s").value.trim(), f = $("#nt-f").value.trim(), p = $("#nt-p").value.trim().toUpperCase(), a = $("#nt-a").value.trim();
    if (!s || !p) { toast("Uzupełnij skrót i prefiks kodów."); return; }
    const k = slugify(s) || "nowe";
    const def = { slug: k, name: f || s, ageGroups: [{ id: "all", from: (a.split(/[–-]/)[0] || "0;0").trim(), to: (a.split(/[–-]/)[1] || "99;11").trim() }], metric: { fields: [{ id: "birthDate", kind: "date", label: "Data urodzenia", required: true }, { id: "examinationDate", kind: "date", label: "Data badania", required: true }] }, form: { steps: [{ id: "krok1", title: "Wyniki surowe", fields: [] }] }, steps: [], indicators: [], resultsTable: [] };
    TOOLS[k] = { key: k, slug: k, short: s, full: f || s, prefix: p, digits: 9, age: a || "–", time: "–", status: "Szkic", desc: "", versions: [mkVersion(1, "Szkic", def, plDate(todayISO()))] };
    FRAMES[k] = [{ title: "Osoba badana", fields: ["birthDate"] }, { title: "Badanie", fields: ["examinationDate"], age: true }];
    ORDER.push(k); closeDlg(); go("#/admin/t/" + k); toast("Utworzono szkic v1. Dodaj pola: wklej listę z arkusza lub z Excela.");
  };
}
function testTool(k) {
  const t = TOOLS[k], v = draftVersion(t) || activeVersion(t);
  if (!v) return toast("Brak wersji do przetestowania.");
  dialog({ title: `Testuj ${esc(t.short)} v${v.n}${v.status === "Szkic" ? " (szkic)" : ""}`, body: `<p>Badanie przebiega dokładnie jak u diagnosty, z kodem testowym. Wynik zostaje oznaczony jako <b>testowy</b> i nie trafia do eksportu dla statystyków.</p>`,
    actions: [{ label: "Anuluj" }, { label: "Rozpocznij test", pri: true, fn: () => {
      S.exam = { tool: k, ver: v.n, def: v.def, steps: STEPS[k] || ["Dane metryczne i kod", "Wyniki", "Wynik"], step: 0, metric: {}, code: (CODES.find((c) => c.tool === k && c.test && !c.used) || {}).code || "", obs: {}, raw: {}, ans: {}, errs: {}, showErr: false, example: null, test: true };
      location.hash = "#/t/" + k + "/badanie"; } }] });
}
/* ---------- builder ---------- */
function T() { return TOOLS[B.key]; }
function editV() { const t = T(); return draftVersion(t) || activeVersion(t); }
const ro = () => editV().status !== "Szkic";
function stepFields(def, node) { if (node === "met") return def.metric.fields; const m = /^st:(\d+)$/.exec(node); return m ? def.form.steps[+m[1]].fields : null; }
function snap() { B.hist.push(JSON.stringify(editV().def)); if (B.hist.length > 60) B.hist.shift(); }
function undo() { if (!B.hist.length) return toast("Brak zmian do cofnięcia."); editV().def = JSON.parse(B.hist.pop()); render(); toast("Cofnięto zmianę."); }
function calcFieldIds(def) { const s = new Set(); (def.steps || []).forEach((x) => (x.fields || []).forEach((f) => s.add(f))); return s; }
function issues() {
  const def = editV().def, out = [], all = [...def.metric.fields, ...def.form.steps.flatMap((s) => s.fields)], cnt = {};
  all.forEach((f) => cnt[f.id] = (cnt[f.id] || 0) + 1);
  const where = (f) => { if (def.metric.fields.includes(f)) return ["met", def.metric.fields.indexOf(f)]; const si = def.form.steps.findIndex((s) => s.fields.includes(f)); return ["st:" + si, def.form.steps[si].fields.indexOf(f)]; };
  for (const f of all) {
    const [node, fi] = where(f), w = (l, m) => out.push({ l, m, node, fi, where: f.label || f.id });
    if (!String(f.label || "").trim()) w("e", "Pole bez etykiety");
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(f.id)) w("e", `ID „${f.id}” może zawierać tylko litery, cyfry i _`);
    else if (cnt[f.id] > 1) w("e", `Zduplikowane ID „${f.id}”`);
    if (f.kind === "number") { if (f.min == null || Number.isNaN(f.min) || f.max == null || Number.isNaN(f.max)) w("e", "Uzupełnij zakres min–max"); else if (f.min > f.max) w("e", `Min (${fmt(f.min)}) większe niż max (${fmt(f.max)})`); }
    if (["singleChoice", "multiChoice", "select"].includes(f.kind) && (!f.options || f.options.filter((o) => o.label.trim()).length < 2)) w("e", "Pole wyboru wymaga co najmniej 2 odpowiedzi");
  }
  const used = calcFieldIds(def), formIds = new Set(def.form.steps.flatMap((s) => s.fields.map((f) => f.id)));
  if ((def.steps || []).length) {
    for (const id of used) if (!formIds.has(id)) out.push({ l: "e", m: `Obliczenia używają pola „${id}”, którego nie ma w formularzu`, node: "logic", fi: null, where: "Logika i normy" });
    for (const s of def.form.steps) for (const f of s.fields) if (f.kind === "number" && !used.has(f.id)) { const [node, fi] = where(f); out.push({ l: "w", m: `Pole „${f.id}” nie jest używane w obliczeniach`, node, fi, where: f.label }); }
  }
  return out;
}
function screens(def) { const k = B.key; return [{ node: "met", n: 1, title: "Dane metryczne i kod" }, ...def.form.steps.map((s, i) => ({ node: "st:" + i, n: i + 2, title: s.title, count: s.fields.length }))]; }
function builderHTML() {
  const t = T(), v = editV(), a = activeVersion(t), list = issues(), e = list.filter((x) => x.l === "e").length, w = list.length - e;
  const pill = e ? `<span class="ico e">!</span>${e} ${e === 1 ? "błąd" : e < 5 ? "błędy" : "błędów"}${w ? ` · ${w} uw.` : ""}` : w ? `<span class="ico w">?</span>${w} ${w === 1 ? "uwaga" : "uwagi"}` : `<span class="ico ok">✓</span>Gotowe do publikacji`;
  return `<div class="bld"><header class="bh" style="position:relative"><a class="btn ghost sm" href="#/admin" title="Narzędzia">←</a><span class="ttl">${esc(t.short)}</span>
    <span class="badge ${v.status === "Szkic" ? "dash" : "solid"}">v${v.n} · ${v.status === "Szkic" ? "szkic" : "aktywna"}</span>${a && a !== v ? `<span class="badge" title="Tę wersję widzą teraz diagności">Na żywo: v${a.n}</span>` : ""}
    <span class="sp"></span>${v.status === "Szkic" ? `<span class="xs muted">✓ Zapisano ${new Date().toLocaleTimeString("pl-PL").slice(0, 5)}</span>` : ""}
    <button class="btn sm" id="isBtn">${pill}</button><span class="seg2"><button class="${B.tree ? "on" : ""}" onclick="B.tree=!B.tree;render()" title="[">Struktura</button><button class="${B.right && B.tab === "props" ? "on" : ""}" onclick="B.right=true;B.tab='props';render()">Właściwości</button><button class="${B.right && B.tab === "preview" ? "on" : ""}" onclick="B.right=true;B.tab='preview';render()" title="]">Podgląd</button></span>
    <button class="btn sm" onclick="testTool('${t.key}')">▷ Testuj</button>${v.status === "Szkic" ? `<button class="btn pri sm" ${e ? 'disabled title="Najpierw popraw błędy"' : ""} onclick="publish()">Opublikuj v${v.n}</button>` : `<button class="btn pri sm" onclick="newDraft()">＋ Nowa wersja (szkic)</button>`}
    ${B.issues ? issuesPop(list) : ""}</header>
   <div class="bcols"><aside class="tree ${B.tree ? "" : "hide"}" aria-label="Struktura narzędzia">${treeHTML(list)}</aside><main class="canvas">${ro() ? `<div class="note" style="margin:14px 18px 0">Wersja v${v.n} jest aktywna i tylko do odczytu. Zmiany wprowadza się w nowej wersji (szkicu); diagności pracują na v${v.n}, dopóki nie opublikujesz nowej.</div>` : ""}<div class="cv">${canvasHTML(list)}</div></main>
   <aside class="right ${B.right ? "" : "hide"} ${B.tab === "preview" ? "wide" : ""}"><div class="rtabs"><button class="${B.tab === "props" ? "on" : ""}" onclick="B.tab='props';render()">Właściwości</button><button class="${B.tab === "preview" ? "on" : ""}" onclick="B.tab='preview';render()">Podgląd na żywo</button><span class="sp"></span><button onclick="B.right=false;render()" title="Zwiń (])">›</button></div><div class="rp">${B.tab === "props" ? inspector(list) : previewHTML()}</div></aside></div></div>`;
}
function issuesPop(list) {
  if (!list.length) return `<div class="issues"><div class="it">✓ Brak problemów.</div></div>`;
  return `<div class="issues">${list.map((x, i) => `<div class="it" data-iss="${i}"><span class="ico ${x.l}">${x.l === "e" ? "!" : "?"}</span><div><div>${esc(x.m)}</div><div class="muted xs">${esc(x.where)}</div></div></div>`).join("")}</div>`;
}
function treeHTML(list) {
  const def = editV().def, bad = (n) => list.some((x) => x.node === n && x.l === "e") ? `<span class="ico e">!</span>` : list.some((x) => x.node === n) ? `<span class="ico w">?</span>` : "";
  const n = (id, lb, ct, cls = "") => `<div class="tn ${cls} ${B.node === id ? "on" : ""}" data-node="${id}" tabindex="0"><span class="lb">${lb}</span>${bad(id)}${ct != null ? `<span class="ct">${ct}</span>` : ""}</div>`;
  return `<div class="th">Start</div>${n("info", "Informacje wstępne")}
   <div class="th">Ekrany badania ${ro() ? "" : `<button class="btn ghost sm" onclick="addStep()" title="Dodaj ekran">＋ Ekran</button>`}</div>
   ${screens(def).map((s) => n(s.node, `<span class="kn">Ekran ${s.n}</span> ${esc(s.title)}`, s.node === "met" ? def.metric.fields.length : s.count)).join("")}
   ${n("viz", `<span class="kn">Ekran ${def.form.steps.length + 2}</span> Wynik i raport`)}
   <div class="th">Wynik</div>${n("logic", "Logika i normy")}${n("cases", "Przypadki testowe", B.key === "b36" ? CASES.length : 0)}${n("msg", "Komunikaty walidacji")}
   <div class="th">Publikacja</div>${n("ver", "Wersje, status i kody")}
   <div class="xs muted" style="padding:16px 14px">Skróty: <span class="kbd">[</span> <span class="kbd">]</span> panele · <span class="kbd">Ctrl</span>+<span class="kbd">\\</span> menu · <span class="kbd">Ctrl</span>+<span class="kbd">Z</span> cofnij</div>`;
}
function canvasHTML(list) {
  const def = editV().def, fs = stepFields(def, B.node);
  if (fs) return sectionView(def, fs, list);
  return ({ info: infoView, viz: vizView, logic: logicView, cases: casesView, msg: msgView, ver: verView }[B.node] || infoView)(def);
}
function ageChips(f, def) {
  if (!f.activeWhen) return `<span class="chip">wszystkie</span>`;
  const g = def.ageGroups, ids = f.activeWhen.ageGroup, first = g.find((x) => x.id === ids[0]), last = g.find((x) => x.id === ids[ids.length - 1]);
  return `<span class="chip">${first.from}–${last.to}</span>`;
}
function sectionView(def, fs, list) {
  const isMet = B.node === "met", si = isMet ? null : +B.node.slice(3), st = isMet ? null : def.form.steps[si], dis = ro() ? "disabled" : "";
  const title = isMet ? "Dane metryczne i kod" : st.title;
  const rows = fs.map((f, fi) => {
    const er = list.filter((x) => x.node === B.node && x.fi === fi), bad = er.some((x) => x.l === "e"), isN = f.kind === "number";
    return `<tr data-fi="${fi}" class="${B.focus === fi ? "focus" : ""} ${bad ? "bad" : ""}" draggable="${!ro()}">
     <td style="white-space:nowrap;width:44px"><span class="hdl" style="cursor:grab;color:var(--muted-fg)">⋮⋮</span> <span class="xs muted">${fi + 1}</span></td>
     <td><input class="cell" data-c="label" value="${esc(f.label)}" ${dis} aria-label="Etykieta"><input class="cell id mono" data-c="id" value="${esc(f.id)}" ${dis} aria-label="ID pola"></td>
     <td style="width:150px"><select class="cell" data-c="kind" ${dis} aria-label="Typ">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${f.kind === k ? "selected" : ""}>${v[0]}</option>`).join("")}</select></td>
     ${isN ? `<td style="width:70px"><input class="cell n" data-c="min" value="${fmt(f.min)}" ${dis} aria-label="Min"></td><td style="width:70px"><input class="cell n" data-c="max" value="${fmt(f.max)}" ${dis} aria-label="Max"></td>
       <td style="width:150px"><select class="cell" data-c="step" ${dis} aria-label="Format">${FORMATS.map(([s, l]) => `<option value="${s}" ${(f.step || 1) === s ? "selected" : ""}>${l}</option>`).join("")}</select></td>`
       : `<td colspan="3" class="xs muted">${f.options ? f.options.map((o) => esc(o.label)).join(" · ") : f.kind === "date" ? "data" : "tekst"}</td>`}
     <td style="width:96px">${def.ageGroups.length > 1 ? ageChips(f, def) : `<span class="chip">wszystkie</span>`}</td>
     <td style="width:44px;text-align:center"><input type="checkbox" data-c="required" ${f.required !== false ? "checked" : ""} ${dis} aria-label="Wymagane"></td>
     <td style="width:110px"><select class="cell" data-c="doNotStore" ${dis} aria-label="Zapis"><option value="0" ${!f.doNotStore ? "selected" : ""}>w bazie</option><option value="1" ${f.doNotStore ? "selected" : ""}>tylko raport</option></select></td>
     <td style="width:46px;white-space:nowrap">${er.length ? `<span class="ico ${bad ? "e" : "w"}" title="${esc(er.map((x) => x.m).join("\n"))}">${bad ? "!" : "?"}</span>` : ""}${ro() ? "" : `<button class="btn ghost sm" data-del="${fi}" title="Usuń pole">🗑</button>`}</td></tr>`;
  }).join("");
  return `<div class="card"><div class="cardh"><div class="grow"><div class="eyebrow">Ekran ${isMet ? 1 : si + 2} · ${isMet ? "przed kodem dostępu" : st.skippable ? "można pominąć" : "obowiązkowy"}</div>
     ${ro() ? `<h2 style="font-size:17px">${esc(title)}</h2>` : `<input class="cell" style="font-size:17px;font-weight:700;max-width:620px" value="${esc(title)}" id="stTitle" ${isMet ? "disabled" : ""}>`}</div>
     ${ro() ? "" : `<button class="btn sm" onclick="openPaste()">⎘ Wklej listę / z Excela</button><button class="btn sm" onclick="addField()">＋ Pole</button>`}</div>
   ${isMet ? `<div style="padding:0 18px 10px" class="small muted">Ramki: ${FRAMES[B.key].map((f, i) => `<span class="chip">${i + 1}. ${esc(f.title)}</span>`).join("")}<span class="chip">${FRAMES[B.key].length + 1}. Kod dostępu</span> · wiek liczony z daty urodzenia i daty badania</div>` : ""}
   ${!isMet && !ro() ? `<div style="padding:0 18px 12px" class="row small"><label class="opt"><input type="checkbox" id="stSkip" ${st.skippable ? "checked" : ""}><span>Diagnosta może pominąć ten ekran</span></label><label class="opt"><input type="checkbox" checked disabled><span>Potwierdzenie przed przejściem dalej („Nie będzie możliwości powrotu”)</span></label></div>` : ""}
   <div class="tw" style="border-top:1px solid var(--border)"><table class="g"><thead><tr><th></th><th>Etykieta · ID pola (kolumna w bazie)</th><th>Typ</th><th>Min</th><th>Max</th><th>Format</th><th>Wiek</th><th>Wym.</th><th>Zapis</th><th></th></tr></thead><tbody>${rows || `<tr><td colspan="10" style="padding:30px;text-align:center"><b>Ekran nie ma jeszcze pól</b><div class="small muted" style="margin:6px 0 12px">Dodaj pola pojedynczo albo wklej całą listę z arkusza lub z Excela.</div><button class="btn pri sm" onclick="openPaste()">⎘ Wklej listę</button></td></tr>`}</tbody></table></div>
   ${ro() ? "" : `<div class="row" style="padding:10px 12px"><button class="btn sm" onclick="addField()">＋ Pole</button><button class="btn sm" onclick="openPaste()">⎘ Wklej listę</button><span class="xs muted">Enter w ostatnim wierszu dodaje pole · przeciągnij ⋮⋮, aby zmienić kolejność</span></div>`}</div>`;
}
function inspector(list) {
  const def = editV().def, fs = stepFields(def, B.node);
  if (!fs) return `<div class="ins muted small">Wybierz ekran w strukturze, a potem pole w tabeli.</div>`;
  const f = fs[B.focus]; if (!f) return `<div class="ins muted small">Ekran nie ma pól.</div>`;
  const dis = ro() ? "disabled" : "", used = calcFieldIds(def).has(f.id), isN = f.kind === "number", isC = ["singleChoice", "multiChoice", "select"].includes(f.kind);
  const er = list.filter((x) => x.node === B.node && x.fi === B.focus);
  let h = `<div class="ins"><div class="eyebrow">Pole ${B.focus + 1}</div><div style="font-weight:700;font-size:15px;margin:2px 0 10px">${esc(f.label || "(bez nazwy)")}</div>${er.map((x) => `<div class="err"><span class="ico ${x.l}">${x.l === "e" ? "!" : "?"}</span>${esc(x.m)}</div>`).join("")}
   <h4>Typ odpowiedzi</h4><div class="types">${Object.entries(TYPES).map(([k, v]) => `<button data-type="${k}" class="${f.kind === k ? "on" : ""}" ${dis}><b>${v[0]}</b>${v[1]}</button>`).join("")}</div>
   <h4>Identyfikacja</h4><label class="label" for="i-label">Etykieta dla diagnosty</label><input class="input" id="i-label" data-i="label" value="${esc(f.label)}" ${dis}>
   <label class="label" for="i-id" style="margin-top:10px">ID pola (nazwa kolumny w bazie i eksporcie)</label><input class="input mono" id="i-id" data-i="id" value="${esc(f.id)}" ${dis}>
   <div class="hint">${(def.steps || []).length ? (used ? "✓ używane w obliczeniach" : "? nieużywane w obliczeniach") : ""}${ro() ? "" : " · zmiana ID w nowej wersji = nowa kolumna w eksporcie, stare dane zostają"}</div>`;
  if (isN) h += `<h4>Zakres i format liczby</h4><div class="row"><div class="grow"><label class="label" for="i-min">Min</label><input class="input mono" id="i-min" data-i="min" value="${fmt(f.min)}" ${dis}></div><div class="grow"><label class="label" for="i-max">Max</label><input class="input mono" id="i-max" data-i="max" value="${fmt(f.max)}" ${dis}></div></div>
     <label class="label" for="i-step" style="margin-top:10px">Format</label><select class="select" id="i-step" data-i="step" ${dis}>${FORMATS.map(([s, l]) => `<option value="${s}" ${(f.step || 1) === s ? "selected" : ""}>${l}</option>`).join("")}</select>
     <div class="hint">Wartości ujemne są dozwolone, gdy min &lt; 0. Każdy znak minus (-, −, –) i przecinek dziesiętny są akceptowane.</div>`;
  if (isC) h += `<h4>Odpowiedzi</h4>${(f.options || []).map((o, k) => `<div class="row" style="margin-bottom:5px"><span class="xs muted" style="width:16px">${f.kind === "multiChoice" ? "☐" : "◯"}</span><input class="input grow" data-opt="${k}" value="${esc(o.label)}" ${dis}>${ro() ? "" : `<button class="btn ghost sm" data-optdel="${k}" title="Usuń">✕</button>`}</div>`).join("")}${ro() ? "" : `<button class="btn sm" id="optAdd">＋ Dodaj odpowiedź</button>`}
     <label class="label" style="margin-top:12px">Układ odpowiedzi</label><div class="choice inline"><label class="opt"><input type="radio" name="lay" data-lay="col" ${f.layout !== "row" ? "checked" : ""} ${dis}><span>pod sobą</span></label><label class="opt"><input type="radio" name="lay" data-lay="row" ${f.layout === "row" ? "checked" : ""} ${dis}><span>obok siebie</span></label></div>
     ${f.kind === "multiChoice" ? `<label class="opt" style="margin-top:8px"><input type="checkbox" ${f.options.some((o) => o.excludesOthers) ? "checked" : ""} disabled><span>Odpowiedź „brak danych” blokuje pozostałe</span></label><label class="opt"><input type="checkbox" ${f.options.some((o) => o.value === "other") ? "checked" : ""} disabled><span>„Inne” otwiera pole tekstowe</span></label>` : ""}`;
  h += `<h4>Widoczność i zapis</h4><label class="opt"><input type="checkbox" data-i="required" ${f.required !== false ? "checked" : ""} ${dis}><span>Pole wymagane</span></label>
   ${def.ageGroups.length > 1 && !B.node.startsWith("met") ? `<label class="label" style="margin-top:8px">Dotyczy grup wiekowych</label><div class="row">${["wszystkie", "3;0–4;11", "5;0–6;11"].map((g) => `<button class="btn sm ${ageSel(f) === g ? "pri" : ""}" data-age="${g}" ${dis}>${g}</button>`).join("")}</div>` : ""}
   ${f.showWhen ? `<div class="hint">Pokazywane, gdy „${esc(f.showWhen.field)}” = „${esc(f.showWhen.equals)}”.</div>` : ""}
   <label class="label" style="margin-top:10px" for="i-dns">Zapis danych</label><select class="select" id="i-dns" data-i="doNotStore" ${dis}><option value="0" ${!f.doNotStore ? "selected" : ""}>Zapisywane w bazie (eksport)</option><option value="1" ${f.doNotStore ? "selected" : ""}>Tylko do wydruku raportu (RODO)</option></select>
   <h4>Podpowiedź i komunikat</h4><label class="label" for="i-hint">Podpowiedź pod polem (opcjonalnie)</label><input class="input" id="i-hint" data-i="hint" value="${esc(f.hint || "")}" placeholder="np. Wpisz liczbę punktów z arkusza" ${dis}>
   ${isN ? `<div class="label" style="margin-top:10px">Komunikat przy błędzie</div><div class="err" style="border:1px dashed var(--input);padding:6px 8px"><span>!</span>${esc(numError({ ...f, required: true }, String(f.max + 1000)))}</div>` : ""}</div>`;
  return h;
}
function ageSel(f) { if (!f.activeWhen) return "wszystkie"; return f.activeWhen.ageGroup.includes("g36-38") ? "3;0–4;11" : "5;0–6;11"; }
function previewHTML() {
  const def = editV().def, fs = stepFields(def, B.node);
  const isB = B.key === "b36";
  let body = "";
  if (B.node === "met") body = `<h3 style="margin:0 0 10px">Dane metryczne</h3>` + (FRAMES[B.key] || []).map((fr, i) => `<section class="frame"><h3><span class="no">Ramka ${i + 1}</span>${fr.title}</h3><div class="fgrid">${fr.fields.map((id) => def.metric.fields.find((x) => x.id === id)).filter(Boolean).map((f) => `<div class="${def.metric.fields.indexOf(f) === B.focus ? "hl" : ""}">${fieldHTML(f, {}, {}, "pv")}</div>`).join("")}</div></section>`).join("");
  else if (fs) {
    const si = +B.node.slice(3), st = def.form.steps[si];
    const act = isB ? fs.filter((f) => activeField(f, B.group)) : fs;
    body = `<h3 style="margin:0 0 6px">${esc(st.title)}</h3>`;
    if (fs.every((f) => f.kind === "number")) body += `<table class="scores"><thead><tr><th>Nr</th><th>Test</th><th class="num">Wynik surowy</th><th>Zakres</th></tr></thead><tbody>${act.map((f) => `<tr class="${fs.indexOf(f) === B.focus ? "hl" : ""}"><td class="n">${esc(f.label.split(".")[0])}</td><td class="l">${esc(f.label.replace(/^[\w]+\.\s*/, ""))}<div class="err" id="pve-${f.id}"></div></td><td class="num"><input data-pv="${f.id}" inputmode="decimal"></td><td class="r">${fmt(f.min)}–${fmt(f.max)}${f.step !== 1 ? " · co " + fmt(f.step) : ""}</td></tr>`).join("")}</tbody></table>`;
    else body += `<table class="obs">${act.map((f) => `<tr class="${fs.indexOf(f) === B.focus ? "hl" : ""}"><td>${esc(f.label)}</td><td>${f.kind === "number" ? `<input class="input mono" style="max-width:120px" data-pv="${f.id}"><div class="err" id="pve-${f.id}"></div>` : `<div class="choice ${f.layout === "col" ? "" : "inline"}">${(f.options || []).map((o) => `<label class="opt"><input type="${f.kind === "multiChoice" ? "checkbox" : "radio"}" name="pv-${f.id}"><span>${esc(o.label)}</span></label>`).join("")}</div>`}</td></tr>`).join("")}</table>`;
  } else body = `<p class="muted small">Podgląd pokazuje wybrany ekran badania. Wybierz ekran w strukturze.</p>`;
  return `<div class="pvbar"><span class="seg2"><button class="${B.dev === "desk" ? "on" : ""}" data-dev="desk">Desktop</button><button class="${B.dev === "mob" ? "on" : ""}" data-dev="mob">Telefon 375 px</button></span>
   ${isB ? `<select class="select" style="width:auto;height:30px" id="pvGroup" aria-label="Grupa wiekowa">${B36.ageGroups.map((g) => `<option value="${g.id}" ${B.group === g.id ? "selected" : ""}>wiek ${g.from}–${g.to}</option>`).join("")}</select>` : ""}<span class="xs muted">wpisz wartość, aby sprawdzić walidację</span></div>
   <div class="pvstage"><div class="pvf ${B.dev === "mob" ? "mob" : ""}">${body}</div></div>`;
}
function infoView(def) {
  const t = T(), dis = ro() ? "disabled" : "";
  return `<div class="card"><div class="cardh"><div><div class="eyebrow">Karta w portalu i ekran startowy</div><h2 style="font-size:17px">Informacje wstępne</h2></div></div><div style="padding:0 18px 18px;display:grid;grid-template-columns:1fr 1fr;gap:12px 18px">
   <div><label class="label">Skrót</label><input class="input" value="${esc(t.short)}" ${dis}></div><div><label class="label">Prefiks kodów</label><input class="input mono" value="${esc(t.prefix)}" ${dis}></div>
   <div style="grid-column:1/-1"><label class="label">Pełna nazwa</label><input class="input" value="${esc(t.full)}" ${dis}></div>
   <div style="grid-column:1/-1"><label class="label">Opis dla diagnosty (może zawierać linki)</label><textarea class="input" ${dis}>${esc(t.desc)}</textarea></div>
   <div><label class="label">Wiek</label><input class="input mono" value="${esc(t.age)}" ${dis}></div><div><label class="label">Czas badania</label><input class="input" value="${esc(t.time)}" ${dis}></div>
   <div><label class="label">Baner (logo, nazwa, autorzy)</label>${t.key === "b36" ? `<img src="${window.__BANNER__}" alt="" style="width:100%;border:1px solid var(--border)">` : `<button class="btn sm" ${dis}>Wgraj baner (PNG/SVG)</button>`}</div></div></div>`;
}
function logicView(def) {
  if (!(def.steps || []).length) return `<div class="card"><div class="cardh"><div><div class="eyebrow">Wynik</div><h2 style="font-size:17px">Logika i normy</h2><div class="small muted">${B.key === "dkcp" ? "DKCP nie liczy STEN: raport powstaje ze słownika i Tabeli B (wynik B → klasa)." : "Brak logiki. Wgraj plik logiki i tabele norm."}</div></div><span class="sp"></span><button class="btn sm">⇩ Pobierz plik logiki</button><button class="btn sm" ${ro() ? "disabled" : ""}>⇧ Wgraj nową wersję</button></div>
     <div style="padding:0 18px 16px"><table class="t"><thead><tr><th>Plik</th><th>Zawartość</th><th></th></tr></thead><tbody><tr><td class="mono">tabela-B.xlsx</td><td>B 0–150 → 19 przedziałów → fraza o klasie</td><td><button class="btn sm">⇩ Pobierz</button></td></tr><tr><td class="mono">slownik-DKCP.xlsx</td><td>teksty A–W, wersje: dziewczynka / chłopiec</td><td><button class="btn sm">⇩ Pobierz</button></td></tr></tbody></table></div></div>`;
  const tabs = Object.entries(TABLES.norm);
  const kinds = { T: "Normy testów (Ws → STEN)", Z: "Normy skal (suma STEN → STEN)", O: "Normy obszarów (suma STEN → STEN)" };
  return `<div class="card"><div class="cardh"><div class="grow"><div class="eyebrow">Wynik</div><h2 style="font-size:17px">Logika i normy</h2><div class="small muted">Logika to dane (opis kroków obliczeń + tabele norm Pracowni). Bez edytora formuł — plik można pobrać, poprawić u siebie i wgrać jako nową wersję.</div></div>
    <button class="btn sm" onclick="dl('logika-b36-v${editV().n}.json', JSON.stringify({ageGroups:editV().def.ageGroups,steps:editV().def.steps,indicators:editV().def.indicators},null,2))">⇩ Pobierz plik logiki</button><label class="btn sm ${ro() ? "" : ""}" ${ro() ? 'style="opacity:.45"' : ""}>⇧ Wgraj nową wersję<input type="file" accept=".json,.xlsx" hidden ${ro() ? "disabled" : ""} onchange="toast('Wgrano nową wersję logiki (prototyp). Uruchom porównanie wyników.')"></label></div>
   <div style="padding:0 18px 16px"><div class="flow"><div class="box"><b>Wyniki surowe</b><div class="small muted">25 testów, 10 grup wiekowych</div></div><span class="arr">→</span><div class="box"><b>STEN testów</b><div class="small muted">N_T · T1–T24, T7a/T7b</div></div><span class="arr">→</span><div class="box"><b>Skale</b><div class="small muted">sumy STEN → N_Z (Z1–Z10) · 13 skal</div></div><span class="arr">→</span><div class="box"><b>Obszary</b><div class="small muted">sumy → N_O (O1, O3, O4) · 4 obszary</div></div><span class="arr">→</span><div class="box"><b>Przedziały ufności</b><div class="small muted">N_PU · 90% i 95%</div></div></div></div></div>
   <div class="card"><div class="cardh"><h3 style="font-size:14px">Wersje logiki</h3><span class="sp"></span><button class="btn sm" id="cmpBtn">Porównaj wyniki: v${activeVersion(T()).n} ↔ v${editV().n}</button></div>
    <div class="tw"><table class="t"><thead><tr><th>Wersja</th><th>Wgrano</th><th>Status</th><th></th></tr></thead><tbody>${T().versions.map((v) => `<tr><td class="mono">logika v${v.n}</td><td>${v.date}</td><td>${v.status}</td><td><button class="btn sm" onclick="dl('logika-b36-v${v.n}.json','{}')">⇩ Pobierz</button></td></tr>`).join("")}</tbody></table></div>
    ${B.cmpRun ? `<div style="padding:12px 18px" class="small"><b>Porównanie na ${CASES.length} przypadkach testowych:</b> ${B.cmpRun.same}/${CASES.length} identycznych wyników${B.cmpRun.diff.length ? " · różnice: " + B.cmpRun.diff.map(esc).join(", ") : ""}.</div>` : ""}</div>
   <div class="card"><div class="cardh"><h3 style="font-size:14px">Tabele norm Pracowni</h3></div><div class="tw"><table class="t"><thead><tr><th>Tabela</th><th>Rodzaj</th><th class="num">Grup wiekowych</th><th></th></tr></thead><tbody>${tabs.map(([k, v]) => `<tr><td class="mono">${k}</td><td>${kinds[k[0]] || ""}</td><td class="num">${Object.keys(v.g).length}</td><td><button class="btn sm" data-dlt="${k}">⇩ Pobierz</button></td></tr>`).join("")}<tr><td class="mono">N_PU</td><td>Przedziały ufności 90% / 95%</td><td class="num">10</td><td><button class="btn sm" data-dlt="N_PU">⇩ Pobierz</button></td></tr></tbody></table></div></div>`;
}
function runCases(def) {
  return CASES.map((c) => {
    const a = ageOf(c.input.birthDate, c.input.examDate), ans = {};
    for (const [k, v] of Object.entries(c.input.raw)) if (v != null) ans[idOfCaseKey(k)] = v;
    const r = calculate(def, TABLES, ans, a.months); if (!r.ok) return { c, ok: false, diffs: [r.error] };
    const map = { Poznawczy: "area_poz", Motoryczny: "area_mot", "Emocjonalno-społeczny": "area_es", "Kompetencje edukacyjne": "area_ke" }, diffs = [];
    for (const [k, v] of Object.entries(c.expected.areas)) { const got = r.inactive.has(map[k]) ? null : r.values[map[k]]; if (got !== v) diffs.push(`${k}: ${got} ≠ ${v}`); }
    for (const [k, v] of Object.entries(c.expected.tests)) { const key = "sten_" + idOfCaseKey(k), got = r.inactive.has(key) ? null : r.values[key]; if (got !== v) diffs.push(`${k}: ${got} ≠ ${v}`); }
    return { c, r, a, ok: !diffs.length, diffs };
  });
}
function casesView(def) {
  if (B.key !== "b36") return `<div class="card"><div class="cardh"><div><h2 style="font-size:17px">Przypadki testowe</h2><div class="small muted">Dla DKCP przypadki to „odpowiedzi A–W → oczekiwany tekst raportu” (8 przypadków z kalkulatora Pracowni).</div></div></div></div>`;
  const res = B.casesRun;
  return `<div class="card"><div class="cardh"><div class="grow"><div class="eyebrow">Kontrola jakości</div><h2 style="font-size:17px">Przypadki testowe</h2><div class="small muted">Wypełnione arkusze z wynikami policzonymi przez Pracownię (kalkulator B3/6 v.07). Uruchamiane przed każdą publikacją.</div></div><button class="btn sm">⇧ Wgraj przypadki (JSON / Excel)</button><button class="btn pri sm" id="runCases">▷ Uruchom wszystkie</button></div>
   <div class="tw"><table class="t"><thead><tr><th>Przypadek</th><th>Wiek</th><th>Grupa norm</th><th>Oczekiwane obszary (P · M · ES · KE)</th><th>Wynik</th></tr></thead><tbody>${CASES.map((c, i) => { const x = res && res[i]; const e = c.expected.areas;
     return `<tr><td class="mono">${c.id}</td><td class="mono">${c.expected.age}</td><td class="mono">${x && x.r ? x.r.group.from + "–" + x.r.group.to : "–"}</td><td class="mono">${[e["Poznawczy"], e["Motoryczny"], e["Emocjonalno-społeczny"], e["Kompetencje edukacyjne"]].map((v) => v ?? "–").join(" · ")}</td><td>${!x ? '<span class="muted">—</span>' : x.ok ? '<span class="ico ok">✓</span> zgodny' : `<span class="ico e">!</span> ${esc(x.diffs.slice(0, 2).join("; "))}`}</td></tr>`; }).join("")}</tbody></table></div>
   ${res ? `<div style="padding:12px 18px" class="small"><b>${res.filter((x) => x.ok).length}/${res.length} zgodnych</b> · obliczone silnikiem na tabelach norm klienta · ${new Date().toLocaleTimeString("pl-PL").slice(0, 5)}</div>` : ""}</div>`;
}
function vizView(def) {
  const isB = B.key === "b36", dis = ro() ? "disabled" : "";
  let pv = "";
  if (isB) { const c = CASES[6], a = ageOf(c.input.birthDate, c.input.examDate), ans = {}; for (const [k, v] of Object.entries(c.input.raw)) if (v != null) ans[idOfCaseKey(k)] = v; const r = calculate(def, TABLES, ans, a.months);
    if (r.ok) pv = `<div class="chartbox" style="font-family:var(--sans)">${chartSVG(AREAS.flatMap((ar) => ar.scales.map((k) => item(r, k, rowOf(k).label, ar.key))), { colW: 62, groups: AREAS.map((ar) => ({ label: ar.label, n: ar.scales.length })) })}</div><div class="xs muted" style="margin-top:6px">Podgląd na danych przykładu b36-07.</div>`; }
  return `<div class="card"><div class="cardh"><div class="grow"><div class="eyebrow">Ekran wyniku · PDF · e-mail</div><h2 style="font-size:17px">Wynik i raport</h2><div class="small muted">Gotowe szablony (bez edytora wykresów). Ten sam raport na ekranie, w PDF i w e-mailu.</div></div></div>
   <div style="padding:0 18px 16px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px">
   <div><div class="label">Elementy raportu</div>${["Baner narzędzia", "Komunikat w ramce (odpowiedzialność diagnosty)", "Podsumowanie metryczki: Osoba badana (pole do wpisania ręcznie), data urodzenia, data badania, wiek, płeć, kod", ...(isB ? ["Profil obszarów (STEN + przedziały ufności 90% i 95%)", "Profil skal pogrupowany według obszarów", "Tabela wyników z oznaczeniem mocnych i słabszych stron", "Wyniki testów (Ws → STEN)"] : ["Tabela B: wynik B → poziom klasy"]), "Opis wyników ze słownika (wersje: dziewczynka / chłopiec)", ...(isB ? ["Zalecenia"] : [])].map((x) => `<label class="opt"><input type="checkbox" checked ${dis}><span>${x}</span></label>`).join("")}</div>
   <div><div class="label">Zasady</div><div class="small" style="line-height:1.7">Skale nieprzeprowadzane w danym wieku: „–”, na wykresie bez łączenia linii.<br>Poziomy STEN: 1–2 niski · 3–4 poniżej przeciętnej · 5–6 przeciętny · 7–8 powyżej przeciętnej · 9–10 wysoki.<br>Mocna strona: STEN ≥ 7 · słabsza strona: STEN ≤ 3 <span class="muted">(do potwierdzenia przez Pracownię)</span>.<br>PDF: <span class="mono">raport_{kod}.pdf</span> · nadawca e-mail: <span class="mono">wyniki@pracowniatestow.pl</span></div></div></div>
   ${pv ? `<div style="padding:0 18px 18px">${pv}</div>` : ""}</div>`;
}
function msgView() {
  const dis = ro() ? "disabled" : "";
  const m = [["Formularz niekompletny", MSG.form], ["Błędny lub zużyty kod", MSG.code], ["Wiek poza zakresem", MSG.age], ["Potwierdzenie przed przejściem dalej", MSG.confirm], ["Nie wszystkie pozycje", MSG.partial], ["Wyniki poza zakresem", MSG.scores], ["Pod polem liczbowym (szablon)", "Wpisz liczbę od {min} do {max}. Dozwolone wartości co {krok}."]];
  return `<div class="card"><div class="cardh"><div><div class="eyebrow">Walidacja</div><h2 style="font-size:17px">Komunikaty walidacji</h2><div class="small muted">Teksty ze specyfikacji Pracowni. Komunikat pod polem pojawia się po wyjściu z pola i mówi, jak poprawić wartość.</div></div></div>
   <div style="padding:0 18px 18px;display:grid;grid-template-columns:1fr 1fr;gap:12px 18px">${m.map(([l, v]) => `<div><label class="label">${l}</label><textarea class="input" style="min-height:64px" ${dis}>${esc(v)}</textarea></div>`).join("")}</div></div>`;
}
function verView() {
  const t = T();
  return `<div class="card"><div class="cardh"><div class="grow"><div class="eyebrow">Publikacja</div><h2 style="font-size:17px">Wersje, status i kody</h2><div class="small muted">Aktywna jest zawsze jedna wersja. Nowa wersja powstaje jako kopia aktywnej i jest szkicem, niewidocznym dla diagnostów, do czasu publikacji.</div></div>${draftVersion(t) ? "" : `<button class="btn pri sm" onclick="newDraft()">＋ Nowa wersja (szkic) z v${activeVersion(t)?.n}</button>`}</div>
   <div class="tw"><table class="t"><thead><tr><th>Wersja</th><th>Status</th><th>Data</th><th class="num">Badania</th><th>Wyniki</th></tr></thead><tbody>${t.versions.slice().reverse().map((v) => `<tr><td class="mono"><b>v${v.n}</b></td><td><span class="badge ${v.status === "Aktywna" ? "solid" : v.status === "Szkic" ? "dash" : ""}">${v.status}</span></td><td>${v.date}</td><td class="num">${EXAMS.filter((e) => e.tool === t.key && e.ver === v.n).length}</td><td class="small muted">${v.status === "Szkic" ? "tylko badania testowe" : "przypięte do v" + v.n}</td></tr>`).join("")}</tbody></table></div>
   <div style="padding:16px 18px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px">
    <div><label class="label" for="vs">Status narzędzia w portalu</label><select class="select" id="vs">${["Aktywne", "Prace techniczne", "Szkic"].map((s) => `<option ${t.status === s ? "selected" : ""}>${s}</option>`).join("")}</select><div class="hint">„Prace techniczne”: karta widoczna, badania wstrzymane.</div></div>
    <div><label class="label" for="vp">Prefiks kodów</label><input class="input mono" id="vp" value="${esc(t.prefix)}"><div class="hint">np. DG10, SB5, B36</div></div>
    <div><label class="label" for="vd">Liczba cyfr w kodzie</label><select class="select" id="vd">${[9, 10, 11, 12].map((d) => `<option ${t.digits === d ? "selected" : ""}>${d}</option>`).join("")}</select><div class="hint">Pojemność: ${(10 ** t.digits).toLocaleString("pl-PL")} kodów</div></div></div></div>`;
}
function newDraft() {
  const t = T(), a = activeVersion(t); if (draftVersion(t)) return;
  t.versions.push(mkVersion(Math.max(...t.versions.map((v) => v.n)) + 1, "Szkic", a.def, plDate(todayISO())));
  B.hist = []; render(); toast(`Utworzono szkic v${draftVersion(t).n} (kopia v${a.n}). Diagności nadal pracują na v${a.n}.`);
}
function diffSummary(a, b) {
  const ids = (d) => new Map([...d.metric.fields, ...d.form.steps.flatMap((s) => s.fields)].map((f) => [f.id, f]));
  const A = ids(a), Bm = ids(b), add = [...Bm.keys()].filter((k) => !A.has(k)), del = [...A.keys()].filter((k) => !Bm.has(k));
  const ch = [...Bm.keys()].filter((k) => A.has(k) && JSON.stringify(A.get(k)) !== JSON.stringify(Bm.get(k)));
  return { add, del, ch };
}
function publish() {
  const t = T(), d = draftVersion(t), a = activeVersion(t), s = a ? diffSummary(a.def, d.def) : { add: [], del: [], ch: [] };
  const run = t.key === "b36" ? runCases(d.def) : null, ok = run ? run.filter((x) => x.ok).length : null;
  dialog({ title: `Opublikować v${d.n}?`, wide: true, body: `<table class="t"><tbody>
    <tr><td>Zmiany względem v${a ? a.n : "–"}</td><td>${s.add.length} nowych pól${s.add.length ? ` (<span class="mono">${s.add.map(esc).join(", ")}</span>)` : ""} · ${s.del.length} usuniętych${s.del.length ? ` (<span class="mono">${s.del.map(esc).join(", ")}</span>)` : ""} · ${s.ch.length} zmienionych</td></tr>
    <tr><td>Przypadki testowe</td><td>${run ? `<b>${ok}/${run.length} zgodnych</b>${ok < run.length ? " — publikacja wymaga sprawdzenia różnic" : ""}` : "brak przypadków dla tego narzędzia"}</td></tr>
    <tr><td>Diagności</td><td>Nowe badania od razu na v${d.n}. Badania rozpoczęte na v${a ? a.n : "–"} kończą się na v${a ? a.n : "–"}.</td></tr>
    <tr><td>Dane i eksport</td><td>Wyniki historyczne pozostają przypięte do v${a ? a.n : "–"}. Nowe lub zmienione ID pola = nowa kolumna w eksporcie; stare kolumny i dane zostają.</td></tr></tbody></table>`,
    actions: [{ label: "Anuluj" }, { label: `Opublikuj v${d.n}`, pri: true, fn: () => { if (a) a.status = "Archiwalna"; d.status = "Aktywna"; d.date = plDate(todayISO()); if (t.status === "Szkic") t.status = "Aktywne"; render(); toast(`Opublikowano v${d.n}. Diagności widzą nową wersję.`); } }] });
}
function addStep() { if (ro()) return; snap(); const def = editV().def; def.form.steps.push({ id: "krok" + (def.form.steps.length + 1), title: "Nowy ekran", skippable: false, fields: [] }); B.node = "st:" + (def.form.steps.length - 1); B.focus = 0; render(); }
function addField(at) {
  if (ro()) return; const fs = stepFields(editV().def, B.node); if (!fs) return; snap();
  const i = at ?? fs.length; let id = "pole_" + (fs.length + 1); while (fs.some((f) => f.id === id)) id += "_";
  fs.splice(i, 0, { id, kind: "number", label: "", required: true, min: 0, max: 10, step: 1 }); B.focus = i; render();
  setTimeout(() => { const el = document.querySelector(`tr[data-fi="${i}"] [data-c="label"]`); el && el.focus(); }, 20);
}
function parseLines(txt) {
  return txt.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    let label, min = null, max = null, step = 1;
    if (l.includes("\t")) { const c = l.split("\t"); label = c[0]; min = c[1] !== undefined && c[1] !== "" ? parseNum(c[1]).v : null; max = c[2] !== undefined && c[2] !== "" ? parseNum(c[2]).v : null; if (c[3]) step = parseNum(c[3]).v || 1; }
    else {
      const sm = l.match(/\/\s*(\d+(?:[.,]\d+)?)/); if (sm) step = parseNum(sm[1]).v;
      const rm = l.match(/(-?\d+(?:[.,]\d+)?)\s*[-–]\s*(-?\d+(?:[.,]\d+)?)/); if (rm) { min = parseNum(rm[1]).v; max = parseNum(rm[2]).v; }
      label = l.split(/\s*\((?=pole|dopuszcz|\d)/)[0].replace(/\s*\/\s*\d+([.,]\d+)?/, "").replace(/(-?\d+(?:[.,]\d+)?)\s*[-–]\s*(-?\d+(?:[.,]\d+)?)\s*$/, "").trim();
    }
    label = label.replace(/\s*[–-]\s*pole tekstowe.*$/i, "");
    return { label, min, max, step, ok: !!label && min != null && max != null };
  });
}
const PASTE = "Rysowanie (pole tekstowe - dopuszczalny zakres 0-20)\nŻabki – wprost 0-20\nSzybkie nazywanie 0,1-14 /0,1\nTrudna figura – kopia 0-32 /0,5\nKlocki\t0\t14";
function openPaste() {
  dialog({ title: "Wklej listę pól", wide: true, body: `<p class="small muted" style="margin-top:0">Jedna linia = jedno pole. Rozpoznaję tekst ze specyfikacji („… dopuszczalny zakres 0-4”), <span class="mono">Nazwa 0-4</span>, krok <span class="mono">/0,5</span> lub <span class="mono">/0,1</span>, wartości ujemne i kolumny skopiowane z Excela (nazwa ⇥ min ⇥ max).</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><textarea class="input mono" id="pta" style="min-height:220px;font-size:12px">${PASTE}</textarea><div id="ppv" style="max-height:240px;overflow:auto;border:1px solid var(--border)"></div></div>`,
    actions: [{ label: "Anuluj" }, { label: "Dodaj rozpoznane pola", pri: true, fn: () => {
      const rows = parseLines($("#pta")?.value || ""); } }] });
  const prev = () => { const rows = parseLines($("#pta").value); $("#ppv").innerHTML = `<table class="t"><thead><tr><th></th><th>Etykieta</th><th>Zakres</th><th>Format</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.ok ? "✓" : '<span class="ico e">!</span>'}</td><td>${esc(r.label)}</td><td class="mono">${r.min == null ? "<b>brak</b>" : fmt(r.min) + "–" + fmt(r.max)}</td><td class="mono">${fmt(r.step)}</td></tr>`).join("")}</tbody></table>`; };
  $("#pta").oninput = prev; prev();
  document.querySelector(".df .btn.pri").onclick = () => {
    const rows = parseLines($("#pta").value), fs = stepFields(editV().def, B.node); if (!fs) return closeDlg(); snap();
    const used = new Set(fs.map((f) => f.id));
    rows.forEach((p) => { let id = slugify(p.label) || "pole", b = id, k = 2; while (used.has(id)) id = b + "_" + k++; used.add(id); fs.push({ id, kind: "number", label: p.label, required: true, min: p.min ?? 0, max: p.ok ? p.max : NaN, step: p.step || 1 }); });
    closeDlg(); B.focus = fs.length - rows.length; render(); toast(`Dodano ${rows.length} pól. Sprawdź pola oznaczone !`);
  };
}
function dl(name, text) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name; a.click(); }
function wireBuilder() {
  const def = editV().def, fs = stepFields(def, B.node);
  document.querySelectorAll("[data-node]").forEach((n) => { n.onclick = () => { B.node = n.dataset.node; B.focus = 0; B.issues = false; render(); }; n.onkeydown = (e) => { if (e.key === "Enter") n.click(); }; });
  const ib = $("#isBtn"); if (ib) ib.onclick = (e) => { e.stopPropagation(); B.issues = !B.issues; render(); };
  document.querySelectorAll("[data-iss]").forEach((x) => x.onclick = () => { const it = issues()[+x.dataset.iss]; B.issues = false; B.node = it.node; if (it.fi != null) { B.focus = it.fi; B.tab = "props"; B.right = true; } render(); });
  document.querySelectorAll("tr[data-fi]").forEach((tr) => {
    const fi = +tr.dataset.fi;
    tr.addEventListener("click", (e) => { if (B.focus !== fi && !e.target.closest("button")) { B.focus = fi; const k = document.activeElement?.dataset?.c; render(); if (k) { const el = document.querySelector(`tr[data-fi="${fi}"] [data-c="${k}"]`); el && el.focus(); } } });
    tr.ondragstart = (e) => { e.dataTransfer.setData("text/plain", String(fi)); };
    tr.ondragover = (e) => e.preventDefault();
    tr.ondrop = (e) => { e.preventDefault(); const from = +e.dataTransfer.getData("text/plain"); if (from === fi || ro()) return; snap(); const [m] = fs.splice(from, 1); fs.splice(fi, 0, m); B.focus = fi; render(); };
  });
  document.querySelectorAll("[data-c]").forEach((el) => {
    const fi = +el.closest("tr").dataset.fi, f = fs[fi], c = el.dataset.c;
    const commit = () => {
      snap();
      if (c === "required") f.required = el.checked;
      else if (c === "doNotStore") f.doNotStore = el.value === "1";
      else if (c === "kind") setKind(f, el.value);
      else if (c === "min" || c === "max") { const p = parseNum(el.value); f[c] = p.v ?? NaN; }
      else if (c === "step") f.step = Number(el.value);
      else if (c === "id") f.id = el.value.trim();
      else f[c] = el.value;
      B.focus = fi; render();
    };
    el.addEventListener("change", commit);
    if (c === "label") el.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); if (fi === fs.length - 1) addField(fs.length); else { B.focus = fi + 1; render(); document.querySelector(`tr[data-fi="${fi + 1}"] [data-c="label"]`)?.focus(); } } });
  });
  document.querySelectorAll("[data-del]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); snap(); const [f] = fs.splice(+b.dataset.del, 1); B.focus = Math.max(0, Math.min(B.focus, fs.length - 1)); render(); toast(`Usunięto pole „${esc(f.label || f.id)}”. <button onclick="undo()">Cofnij</button>`, 6000); });
  const stT = $("#stTitle"); if (stT) stT.onchange = () => { snap(); def.form.steps[+B.node.slice(3)].title = stT.value; render(); };
  const stS = $("#stSkip"); if (stS) stS.onchange = () => { snap(); def.form.steps[+B.node.slice(3)].skippable = stS.checked; render(); };
  // inspector
  const f = fs && fs[B.focus];
  document.querySelectorAll("[data-type]").forEach((b) => b.onclick = () => { snap(); setKind(f, b.dataset.type); render(); });
  document.querySelectorAll("[data-i]").forEach((el) => el.addEventListener("change", () => {
    snap(); const k = el.dataset.i;
    if (k === "required") f.required = el.checked; else if (k === "doNotStore") f.doNotStore = el.value === "1"; else if (k === "step") f.step = Number(el.value);
    else if (k === "min" || k === "max") f[k] = parseNum(el.value).v ?? NaN; else f[k] = el.value; render();
  }));
  document.querySelectorAll("[data-opt]").forEach((el) => el.onchange = () => { snap(); f.options[+el.dataset.opt].label = el.value; render(); });
  document.querySelectorAll("[data-optdel]").forEach((b) => b.onclick = () => { snap(); f.options.splice(+b.dataset.optdel, 1); render(); });
  const oa = $("#optAdd"); if (oa) oa.onclick = () => { snap(); f.options.push({ value: String(f.options.length + 1), label: "Odpowiedź " + (f.options.length + 1) }); render(); };
  document.querySelectorAll("[data-lay]").forEach((el) => el.onchange = () => { snap(); f.layout = el.dataset.lay; render(); });
  document.querySelectorAll("[data-age]").forEach((b) => b.onclick = () => { snap(); const g = b.dataset.age; const ids = B36.ageGroups.map((x) => x.id); if (g === "wszystkie") delete f.activeWhen; else f.activeWhen = { ageGroup: g.startsWith("3") ? ids.slice(0, 6) : ids.slice(6) }; render(); });
  // preview
  document.querySelectorAll("[data-dev]").forEach((b) => b.onclick = () => { B.dev = b.dataset.dev; render(); });
  const pg = $("#pvGroup"); if (pg) pg.onchange = () => { B.group = pg.value; render(); };
  document.querySelectorAll("[data-pv]").forEach((el) => el.onblur = () => { const ff = fs.find((x) => x.id === el.dataset.pv); const m = numError(ff, el.value); $("#pve-" + ff.id).innerHTML = m ? "<span>!</span>" + esc(m) : ""; });
  // logic / cases
  const rc = $("#runCases"); if (rc) rc.onclick = () => { B.casesRun = runCases(editV().def); render(); toast(`${B.casesRun.filter((x) => x.ok).length}/${B.casesRun.length} przypadków zgodnych.`); };
  const cb = $("#cmpBtn"); if (cb) cb.onclick = () => { const a = runCases(activeVersion(T()).def), b = runCases(editV().def); const diff = []; a.forEach((x, i) => { if (JSON.stringify(x.r && x.r.values) !== JSON.stringify(b[i].r && b[i].r.values)) diff.push(x.c.id); }); B.cmpRun = { same: CASES.length - diff.length, diff }; render(); };
  document.querySelectorAll("[data-dlt]").forEach((b) => b.onclick = () => dl(b.dataset.dlt + ".json", JSON.stringify(b.dataset.dlt === "N_PU" ? TABLES.pu : TABLES.norm[b.dataset.dlt], null, 1)));
  const vs = $("#vs"); if (vs) vs.onchange = () => { T().status = vs.value; render(); toast(`Status: ${vs.value}.`); };
  const vp = $("#vp"); if (vp) vp.onchange = () => { T().prefix = vp.value.trim().toUpperCase(); render(); };
  const vd = $("#vd"); if (vd) vd.onchange = () => { T().digits = +vd.value; render(); };
}
function setKind(f, k) {
  f.kind = k;
  if (k === "number") { f.min ??= 0; f.max ??= 10; f.step ??= 1; delete f.options; }
  else if (["singleChoice", "multiChoice", "select"].includes(k)) { if (!f.options || !f.options.length) f.options = [{ value: "1", label: "Odpowiedź 1" }, { value: "2", label: "Odpowiedź 2" }]; delete f.min; delete f.max; delete f.step; }
  else { delete f.options; delete f.min; delete f.max; delete f.step; }
}
document.addEventListener("click", (e) => { if (B.issues && !e.target.closest(".issues") && !e.target.closest("#isBtn")) { B.issues = false; render(); } });
/* ---------- codes & examinations (one place, feedback 07.12) ---------- */
function kodyHTML() {
  const q = KT.q.trim().toUpperCase();
  const hit = q.length >= 4 ? CODES.find((c) => c.code === q) : null;
  const tabs = `<div class="tabs" role="tablist">${[["kody", "Kody"], ["badania", "Badania"], ["eksport", "Eksport wyników"]].map(([k, l]) => `<button role="tab" aria-selected="${KT.tab === k}" class="${KT.tab === k ? "on" : ""}" data-kt="${k}">${l}</button>`).join("")}</div>`;
  const toolSel = `<select class="select" style="width:auto" id="ktTool"><option value="">Wszystkie narzędzia</option>${ORDER.map((k) => `<option value="${k}" ${KT.tool === k ? "selected" : ""}>${esc(TOOLS[k].short)}</option>`).join("")}</select>`;
  let body = "";
  if (KT.tab === "kody") {
    const list = CODES.filter((c) => (!KT.tool || c.tool === KT.tool) && (!KT.st || (KT.st === "wolne" ? !c.used && !c.test : KT.st === "uzyte" ? c.used : c.test)) && (!q || c.code.includes(q)));
    body = `<div class="row" style="margin-bottom:12px">${toolSel}<span class="seg2">${[["", "Wszystkie"], ["wolne", "Wolne"], ["uzyte", "Użyte"], ["testowe", "Testowe"]].map(([k, l]) => `<button class="${KT.st === k ? "on" : ""}" data-kst="${k}">${l}</button>`).join("")}</span><span class="sp"></span><button class="btn" id="csv">⇩ Eksportuj listę (CSV)</button><button class="btn pri" id="gen">＋ Generuj kody</button></div>
     <div class="card"><div class="tw"><table class="t"><thead><tr><th>Kod</th><th>Narzędzie</th><th>Partia</th><th>Status</th><th>Użyty</th><th></th></tr></thead><tbody>${list.slice(0, 40).map((c) => `<tr><td class="mono">${c.code}</td><td>${esc(TOOLS[c.tool].short)}</td><td class="mono xs">${c.batch}</td><td>${c.used ? '<span class="badge solid">użyty</span>' : '<span class="badge">wolny</span>'} ${c.test ? '<span class="badge dash">testowy</span>' : ""}</td><td class="mono">${c.used ? plDate(c.used.date) : "–"}</td><td>${c.used && c.used.exam ? `<button class="btn sm" data-open="${c.used.exam}">Otwórz wynik</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="6" class="muted">Brak kodów dla wybranych filtrów.</td></tr>`}</tbody></table></div><div class="small muted" style="padding:10px 12px">${list.length} kodów${list.length > 40 ? " · pokazano 40" : ""}</div></div>
     <div class="card" style="margin-top:14px"><div class="cardh"><h3 style="font-size:14px">Partie</h3></div><div class="tw"><table class="t"><thead><tr><th>Partia</th><th>Narzędzie</th><th class="num">Liczba kodów</th><th>Data</th><th></th></tr></thead><tbody>${BATCHES.map((b) => `<tr><td class="mono">${b.id}${b.test ? ' <span class="badge dash">testowe</span>' : ""}</td><td>${esc(TOOLS[b.tool].short)}</td><td class="num">${b.n.toLocaleString("pl-PL")}</td><td>${b.date}</td><td><button class="btn sm" data-batch="${b.id}">⇩ CSV</button></td></tr>`).join("")}</tbody></table></div></div>`;
  } else if (KT.tab === "badania") {
    const list = EXAMS.filter((e) => (!KT.tool || e.tool === KT.tool) && (!q || e.code.includes(q)));
    body = `<div class="row" style="margin-bottom:12px">${toolSel}</div><div class="card"><div class="tw"><table class="t"><thead><tr><th>Data</th><th>Narzędzie</th><th>Wersja</th><th>Kod</th><th>Wiek</th><th>Płeć</th><th></th></tr></thead><tbody>${list.map((e) => `<tr><td class="mono">${plDate(e.date)}</td><td>${esc(TOOLS[e.tool].short)} ${e.test ? '<span class="badge dash">testowe</span>' : ""}</td><td class="mono">v${e.ver}</td><td class="mono">${e.code}</td><td class="mono">${e.age}</td><td>${{ female: "K", male: "M" }[e.sex] || "–"}</td><td><button class="btn sm" data-open="${e.id}">Otwórz wynik</button></td></tr>`).join("")}</tbody></table></div></div>`;
  } else {
    body = `<div class="card"><div class="cardh"><div><h3 style="font-size:14px">Eksport wyników do analizy</h3><div class="small muted">Jedna linia = jedno badanie, jedna kolumna = jedno pole lub wynik. Szczegóły kolumn uzgodnimy ze statystykami.</div></div></div>
     <div style="padding:0 18px 18px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px">
      <div><div class="label">Narzędzia</div>${ORDER.map((k) => `<label class="opt"><input type="checkbox" data-ext="${k}" checked><span>${esc(TOOLS[k].short)}</span></label>`).join("")}</div>
      <div><label class="label" for="exFrom">Okres</label><div class="row"><input type="date" class="input" id="exFrom" style="width:auto" value="${new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10)}"><span>–</span><input type="date" class="input" id="exTo" style="width:auto" value="${todayISO()}"></div></div>
      <div><div class="label">Opcje</div><label class="opt"><input type="checkbox" id="exTest"><span>Dołącz badania testowe</span></label><label class="opt"><input type="checkbox" checked disabled><span>Wyniki surowe + STEN + skale + obszary</span></label><label class="opt"><input type="checkbox" checked disabled><span>Numer wersji narzędzia</span></label></div></div>
     <div class="row" style="padding:0 18px 18px"><button class="btn pri" id="doExport">⇩ Eksportuj CSV</button><span class="small muted">${EXAMS.filter((e) => !e.test).length} badań w wybranym okresie</span></div></div>`;
  }
  return `<div class="apage"><div class="ahead"><div class="grow"><div class="eyebrow">Kody i badania</div><h1>Kody dostępu i badania</h1><div class="small muted">Sprawdź kod (np. gdy dzwoni diagnosta), wygeneruj nową partię, otwórz wynik, wyeksportuj dane.</div></div></div>
   <div class="card" style="padding:14px 16px;margin-bottom:14px"><label class="label" for="kq">Szukaj kodu</label><div class="row"><input id="kq" class="input mono" style="max-width:360px;text-transform:uppercase" placeholder="np. ${CODES[0].code}" value="${esc(KT.q)}" autocomplete="off"><span class="small muted">we wszystkich narzędziach</span></div>
    ${hit ? `<div class="note" style="margin-bottom:0"><b class="mono">${hit.code}</b> · ${esc(TOOLS[hit.tool].short)} · partia <span class="mono">${hit.batch}</span> · ${hit.used ? `<b>użyty ${plDate(hit.used.date)}</b> <button class="btn sm" data-open="${hit.used.exam}">Otwórz wynik</button>` : "<b>wolny</b> — nie został jeszcze użyty"}${hit.test ? ' · <span class="badge dash">testowy</span>' : ""}</div>` : q.length >= 6 ? `<div class="err" style="margin-top:8px"><span>!</span>Nie znaleziono kodu ${esc(q)}.</div>` : ""}</div>
   ${tabs}${body}</div>`;
}
function wireKody() {
  const kq = $("#kq"); if (kq) kq.oninput = () => { KT.q = kq.value; render(); const n = $("#kq"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  document.querySelectorAll("[data-kt]").forEach((b) => b.onclick = () => { KT.tab = b.dataset.kt; render(); });
  document.querySelectorAll("[data-kst]").forEach((b) => b.onclick = () => { KT.st = b.dataset.kst; render(); });
  const ts = $("#ktTool"); if (ts) ts.onchange = () => { KT.tool = ts.value; render(); };
  document.querySelectorAll("[data-open]").forEach((b) => b.onclick = () => openExam(b.dataset.open));
  document.querySelectorAll("[data-batch]").forEach((b) => b.onclick = () => { const id = b.dataset.batch; dl(id.replace(/\//g, "-") + ".csv", "kod;narzedzie;partia;testowy\n" + CODES.filter((c) => c.batch === id).map((c) => `${c.code};${TOOLS[c.tool].short};${c.batch};${c.test ? "tak" : "nie"}`).join("\n")); });
  const csv = $("#csv"); if (csv) csv.onclick = () => dl("kody.csv", "kod;narzedzie;partia;status;uzyty\n" + CODES.map((c) => `${c.code};${TOOLS[c.tool].short};${c.batch};${c.used ? "użyty" : "wolny"};${c.used ? c.used.date : ""}`).join("\n"));
  const gen = $("#gen"); if (gen) gen.onclick = genDialog;
  const ex = $("#doExport"); if (ex) ex.onclick = exportCsv;
}
function genDialog() {
  dialog({ title: "Generuj kody dostępu", body: `<div class="field"><label class="label" for="g-t">Narzędzie</label><select id="g-t" class="select">${ORDER.map((k) => `<option value="${k}" ${KT.tool === k ? "selected" : ""}>${esc(TOOLS[k].short)} — prefiks ${TOOLS[k].prefix}, ${TOOLS[k].digits} cyfr</option>`).join("")}</select></div>
    <div class="field"><label class="label" for="g-n">Liczba kodów</label><input id="g-n" class="input mono" inputmode="numeric" value="25000"><div class="hint">Od 1 do 4 000 000 w jednej partii. Duże partie generują się w tle; możesz zamknąć to okno.</div></div>
    <label class="opt"><input type="checkbox" id="g-test"><span>Kody testowe (badania oznaczone i pomijane w eksporcie)</span></label>
    <div id="g-prog" style="margin-top:14px;display:none"><div class="progress"><i id="g-bar"></i></div><div class="small mono" id="g-txt" style="margin-top:6px"></div></div>`,
    actions: [{ label: "Zamknij" }, { label: "Generuj", pri: true, keep: true, fn: () => {
      const k = $("#g-t").value, n = parseInt(String($("#g-n").value).replace(/\s/g, ""), 10), test = $("#g-test").checked;
      if (!(n >= 1 && n <= 4000000)) return toast("Podaj liczbę od 1 do 4 000 000.");
      const id = (test ? "T" : "P") + "-" + todayISO() + "/" + (BATCHES.length + 1); $("#g-prog").style.display = "block";
      const btn = document.querySelector(".df .btn.pri"); btn.disabled = true; let done = 0; const stepN = Math.max(5000, Math.ceil(n / 25));
      const tick = setInterval(() => { done = Math.min(n, done + stepN); $("#g-bar").style.width = (done / n * 100) + "%"; $("#g-txt").textContent = `${done.toLocaleString("pl-PL")} / ${n.toLocaleString("pl-PL")} kodów (unikalność sprawdza baza danych)`;
        if (done >= n) { clearInterval(tick); BATCHES.unshift({ id, tool: k, n, date: plDate(todayISO()), test }); for (let i = 0; i < Math.min(n, 30); i++) CODES.unshift({ code: makeCode(k), tool: k, batch: id, test, used: null });
          btn.disabled = false; btn.textContent = "⇩ Pobierz CSV"; btn.onclick = () => { dl(id.replace(/\//g, "-") + ".csv", "kod\n" + CODES.filter((c) => c.batch === id).map((c) => c.code).join("\n")); closeDlg(); render(); toast(`Partia ${id}: ${n.toLocaleString("pl-PL")} kodów. W prototypie plik zawiera 30 przykładowych kodów.`); }; } }, 120);
    } }] });
}
function openExam(id) {
  const e = EXAMS.find((x) => x.id === id); if (!e) return toast("Nie znaleziono badania.");
  const t = TOOLS[e.tool], E = { tool: e.tool, metric: e.metric, age: { text: e.age, months: e.months }, codeRec: { code: e.code }, result: e.result, ansNum: e.raw, ans: e.ans, example: e.example, skipObs: false };
  const html = e.tool === "b36" ? b36Result(E) : dkcpResult(E);
  dialog({ title: `Wynik badania · ${esc(t.short)} v${e.ver} · ${e.code}${e.test ? " · testowe" : ""}`, wide: true, body: `<div style="font-family:var(--sans)">${html.replace(/<div class="resact[\s\S]*<\/div><\/article>$/, "</article>")}</div>`, actions: [{ label: "Zamknij", pri: true }] });
}
function exportCsv() {
  const tools = [...document.querySelectorAll("[data-ext]:checked")].map((x) => x.dataset.ext), from = $("#exFrom").value, to = $("#exTo").value, test = $("#exTest").checked;
  const rows = EXAMS.filter((e) => tools.includes(e.tool) && e.date >= from && e.date <= to && (test || !e.test));
  const tests = B36.form.steps[1].fields.map((f) => f.id), scales = AREAS.flatMap((a) => a.scales), areas = AREAS.map((a) => a.key);
  const head = ["badanie", "narzedzie", "wersja", "kod", "testowe", "data", "wiek", "wiek_mies", "plec", ...tests.map((x) => "ws_" + x), ...tests.map((x) => "sten_" + x), ...scales.map((x) => "sten_" + x), ...areas.map((x) => "sten_" + x)];
  const val = (r, k) => r && r.ok && !r.inactive.has(k) ? r.values[k] : "";
  const lines = rows.map((e) => [e.id, TOOLS[e.tool].short, e.ver, e.code, e.test ? 1 : 0, e.date, e.age, e.months, e.sex, ...tests.map((x) => e.raw && e.raw[x] != null ? String(e.raw[x]).replace(".", ",") : ""), ...tests.map((x) => val(e.result, "sten_" + x)), ...scales.map((x) => val(e.result, x)), ...areas.map((x) => val(e.result, x))].join(";"));
  dl("eksport-wynikow.csv", "﻿" + head.join(";") + "\n" + lines.join("\n")); toast(`Wyeksportowano ${rows.length} badań.`);
}
