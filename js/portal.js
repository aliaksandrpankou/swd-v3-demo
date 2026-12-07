/* ================= PORTAL (diagnostician) ================= */
const STEPS = { b36: ["Dane metryczne i kod", "Zachowanie podczas badania", "Wyniki surowe", "Wynik"], dkcp: ["Dane metryczne i kod", "Pomiar jakościowy", "Wynik"] };
const DISC = "Zamieszczone w Systemie Wsparcia Diagnosty generatory opisów wyników mają charakter wyłącznie pomocniczy i stanowią materiał wyjściowy do dalszych analiz i opracowań. Pełna odpowiedzialność za opisy poszczególnych wyników oraz formułowane diagnozy spoczywa wyłącznie na diagnoście.";
const MSG = {
  form: "Błędnie uzupełniony formularz! Nie wszystkie pola zostały prawidłowo uzupełnione. Prosimy uzupełnić brakujące dane lub poprawić ewentualne błędy.",
  code: "Wprowadzono błędny lub zużyty kod!",
  age: "UWAGA: wiek osoby badanej jest poza zakresem wiekowym narzędzia!",
  confirm: "Upewnij się, czy wszystkie dane zostały wprowadzone prawidłowo. Nie będzie możliwości powrotu do tego ekranu.",
  partial: "Nie uzupełniono wszystkich pozycji. Sprawdź wprowadzone dane.",
  scores: "Wpisane wyniki znajdują się poza możliwym przedziałem wartości, sprawdź wprowadzone dane.",
};
const INLINE_MAX = 3; // up to 3 short options side by side, longer lists one under another (feedback 07.12)
function phead() {
  return `<header class="phead"><div class="in"><a href="#/" class="logo" style="text-decoration:none">// ptpip<small>Pracownia testów<br>psychologicznych<br>i pedagogicznych</small></a><span class="muted small" style="border-left:1px solid var(--border);padding-left:14px">System Wsparcia Diagnosty</span></div></header>`;
}
function renderPortal(root, h) {
  const m = h.match(/^#\/t\/(\w+)(\/badanie)?/);
  let body;
  if (!m) body = portalHome();
  else if (!m[2]) body = toolIntro(m[1]);
  else { if (!S.exam || S.exam.tool !== m[1]) startExam(m[1]); body = examView(); }
  root.innerHTML = `<div class="portal">${phead()}<main class="pmain">${body}</main></div>`;
  wirePortal();
}
function portalHome() {
  const list = ORDER.map((k) => TOOLS[k]).filter((t) => activeVersion(t) && t.status !== "Szkic");
  return `<div class="pgrid"><div class="hero"><h1>System Wsparcia Diagnosty</h1><p class="lead">Narzędzia online wspierające proces diagnozy i interpretacji wyników.</p>
   <div class="notice"><span aria-hidden="true">⚠</span><div>Kody Systemu Wsparcia Diagnosty są jednorazowe. Po wprowadzeniu i zaakceptowaniu kodu cofnięcie się do poprzedniej strony spowoduje bezpowrotną utratę zarówno kodu, jak i wprowadzonych wyników. W takiej sytuacji konieczne będzie użycie nowego jednorazowego kodu oraz ponowne wprowadzenie danych.</div></div></div>
   <div><label class="sr" for="q">Szukaj narzędzia</label><input id="q" class="input" placeholder="Szukaj narzędzia" style="margin-bottom:10px" oninput="document.querySelectorAll('.tcard').forEach(c=>c.hidden=!c.textContent.toLowerCase().includes(this.value.toLowerCase()))">
   ${list.map((t) => t.status === "Prace techniczne"
      ? `<div class="tcard" style="border-style:dashed;color:var(--muted-fg)"><div class="grow"><div class="nm">${esc(t.short)}</div><div class="small">Przerwa techniczna</div></div></div>`
      : `<a class="tcard" href="#/t/${t.key}"><div class="grow"><div class="nm">${esc(t.short)}</div><div class="small muted">${esc(t.full)}</div><div class="xs muted mono" style="margin-top:3px">Wiek ${t.age} · ${t.time}</div></div><span aria-hidden="true">→</span></a>`).join("")}</div></div>`;
}
function bannerHTML(t) {
  return t.key === "b36" ? `<img class="banner" src="${window.__BANNER__}" alt="${esc(t.full)}">` : `<div class="banner" style="border:1px dashed var(--input);padding:22px;text-align:center" role="img" aria-label="${esc(t.full)}"><b>${esc(t.full)}</b><div class="small muted">baner narzędzia (plik od Pracowni)</div></div>`;
}
function toolIntro(k) {
  const t = TOOLS[k]; if (!t) return `<p>Nie znaleziono narzędzia.</p>`;
  return `<div style="max-width:860px">${bannerHTML(t)}<div class="disc">${DISC}</div>
   <div class="toolhead"><h1>${esc(t.full)}</h1></div><p class="lead" style="margin-top:10px">${esc(t.desc)}</p>
   <div class="kv" style="font-family:var(--sans);font-size:13.5px;margin:14px 0 20px"><b>Wiek</b><span>${t.age}</span><b>Czas</b><span>${t.time}</span><b>Wersja</b><span>v${activeVersion(t).n}</span></div>
   <div class="notice" style="margin-bottom:18px"><span aria-hidden="true">⚠</span><div>Kod jest jednorazowy. Po jego zaakceptowaniu nie wracaj w przeglądarce do poprzedniej strony — wprowadzone dane zostaną utracone.</div></div>
   <button class="btn pri lg" onclick="startExam('${k}');go('#/t/${k}/badanie')">Rozpocznij badanie →</button></div>`;
}
function startExam(k) {
  const t = TOOLS[k], v = activeVersion(t);
  S.exam = { tool: k, ver: v.n, def: v.def, steps: STEPS[k], step: 0, metric: {}, code: "", obs: {}, raw: {}, ans: {}, errs: {}, showErr: false, example: null, test: false, result: null };
}
function exSteps(E) {
  return `<nav class="stepper" aria-label="Etapy badania">${E.steps.map((s, i) => `<div class="s ${i < E.step ? "done" : i === E.step ? "cur" : ""}" ${i === E.step ? 'aria-current="step"' : ""}><span class="n">${i < E.step ? "✓" : i + 1}</span><span>${s}</span></div>`).join("")}</nav>`;
}
function examView() {
  const E = S.exam, t = TOOLS[E.tool];
  const last = E.step === E.steps.length - 1;
  let inner;
  if (E.step === 0) inner = metricStep(E);
  else if (E.tool === "b36" && E.step === 1) inner = obsStep(E);
  else if (E.tool === "b36" && E.step === 2) inner = scoresStep(E);
  else if (E.tool === "dkcp" && E.step === 1) inner = dkcpStep(E);
  else inner = E.tool === "b36" ? b36Result(E) : dkcpResult(E);
  return `<div style="max-width:${last ? 1000 : 860}px;margin:0 auto">${bannerHTML(t)}<div class="disc">${DISC}</div>
   <div class="toolhead"><h1>${esc(t.full)}</h1><div class="small muted">Wersja badania: v${E.ver}${E.test ? ' · <span class="badge">badanie testowe</span>' : ""}</div></div>${exSteps(E)}${inner}</div>`;
}
/* ---------- fields ---------- */
const visible = (f, vals) => !f.showWhen || (Array.isArray(vals[f.showWhen.field]) ? vals[f.showWhen.field].includes(f.showWhen.equals) : vals[f.showWhen.field] === f.showWhen.equals);
function fieldHTML(f, vals, errs, ns, opts = {}) {
  const v = vals[f.id], err = errs[f.id] || "", id = ns + "-" + f.id, req = f.required !== false;
  const lab = `<span class="label" id="${id}-l">${esc(f.label)}${req ? ' <span class="req" aria-hidden="true">*</span>' : ""}</span>`;
  const note = f.doNotStore ? `<div class="hint">Tylko do wydruku raportu — nie jest zapisywane w systemie.</div>` : f.hint ? `<div class="hint">${esc(f.hint)}</div>` : "";
  let ctl = "";
  if (f.kind === "date") ctl = `<input type="date" class="input" style="max-width:220px" id="${id}" data-f="${f.id}" value="${esc(v || "")}" aria-labelledby="${id}-l" ${err ? 'aria-invalid="true"' : ""} max="${todayISO()}">`;
  else if (f.kind === "text") ctl = `<input class="input" style="max-width:420px" id="${id}" data-f="${f.id}" value="${esc(v || "")}" aria-labelledby="${id}-l" ${err ? 'aria-invalid="true"' : ""}>`;
  else if (f.kind === "number") ctl = `<input class="input mono" inputmode="decimal" style="max-width:160px;text-align:right" id="${id}" data-f="${f.id}" data-num="1" value="${esc(v ?? "")}" aria-labelledby="${id}-l" ${err ? 'aria-invalid="true"' : ""}><div class="hint mono">${fmt(f.min)}–${fmt(f.max)}${f.step && f.step !== 1 ? " · co " + fmt(f.step) : ""}</div>`;
  else {
    const multi = f.kind === "multiChoice", arr = multi ? (v || []) : v;
    const inline = opts.inline ?? (f.options.length <= INLINE_MAX && f.options.every((o) => o.label.length <= 14));
    const excl = f.options.find((o) => o.excludesOthers && multi && arr.includes(o.value));
    ctl = `<div class="choice ${inline ? "inline" : ""}" role="${multi ? "group" : "radiogroup"}" aria-labelledby="${id}-l">${f.options.map((o) => {
      const on = multi ? arr.includes(o.value) : arr === o.value;
      const dis = multi && excl && excl.value !== o.value;
      return `<label class="opt"><input type="${multi ? "checkbox" : "radio"}" name="${id}" data-f="${f.id}" value="${esc(o.value)}" ${on ? "checked" : ""} ${dis ? "disabled" : ""}><span>${esc(o.label)}</span></label>`;
    }).join("")}</div>`;
  }
  return `<div class="field" ${f.kind === "multiChoice" && f.options.length > 5 ? 'style="grid-column:1/-1"' : ""}>${lab}${ctl}${note}<div class="err" role="alert">${err ? "<span>!</span>" + esc(err) : ""}</div></div>`;
}
/* ---------- step 1: metric + code ---------- */
function metricStep(E) {
  const def = E.def, byId = Object.fromEntries(def.metric.fields.map((f) => [f.id, f]));
  const age = E.metric.birthDate && E.metric.examinationDate ? ageOf(E.metric.birthDate, E.metric.examinationDate) : null;
  const grp = age && (E.tool === "b36" ? ageGroupFor(B36, age.months) : ageGroupFor(def, age.months));
  const frames = FRAMES[E.tool].map((fr, i) => `<section class="frame" aria-labelledby="fr${i}"><h3 id="fr${i}"><span class="no">Ramka ${i + 1}</span>${fr.title}</h3><div class="fgrid">${fr.fields.map((id) => byId[id]).filter((f) => f && visible(f, E.metric)).map((f) => fieldHTML(f, E.metric, E.errs, "m")).join("")}</div>
     ${fr.age ? `<div class="agebox" aria-live="polite"><span>Wiek w dniu badania:</span><b>${age ? age.text : "–"}</b><span class="small muted">lata;ukończone miesiące · liczony od daty urodzenia do daty badania</span>${age && !grp ? `<div class="err" style="width:100%"><span>!</span>${MSG.age}</div>` : ""}</div>` : ""}</section>`).join("");
  const t = TOOLS[E.tool];
  return `<p class="lead"><b>Dane metryczne.</b> Pola oznaczone * są wymagane. Dane pozwalające zidentyfikować osobę badaną służą tylko do wydruku raportu.</p>
   ${E.showErr && Object.keys(E.errs).length ? `<div class="disc" role="alert" style="font-weight:600">${MSG.form}</div>` : ""}
   ${frames}
   <section class="frame"><h3><span class="no">Ramka ${FRAMES[E.tool].length + 1}</span>Kod dostępu</h3>
    <div class="field"><label class="label" for="code">Jednorazowy kod <span class="req">*</span></label><input id="code" class="input mono" style="max-width:300px;text-transform:uppercase" placeholder="${t.prefix}${"0".repeat(t.digits)}" value="${esc(E.code)}" autocomplete="off" ${E.errs.code ? 'aria-invalid="true"' : ""}>
    <div class="hint">Kod zaczyna się od ${t.prefix}. Po akceptacji kod zostaje zużyty.</div><div class="err" role="alert">${E.errs.code ? "<span>!</span>" + esc(E.errs.code) : ""}</div></div></section>
   <div class="actions"><button class="btn" onclick="go('#/t/${E.tool}')">Anuluj</button><button class="btn pri lg" id="next">Dalej →</button></div>`;
}
function checkMetric(E) {
  const errs = {};
  for (const f of E.def.metric.fields) {
    if (!visible(f, E.metric) || f.required === false) continue;
    const v = E.metric[f.id];
    if (v == null || v === "" || (Array.isArray(v) && !v.length)) errs[f.id] = "To pole jest wymagane.";
  }
  if (E.metric.examinationDate && E.metric.examinationDate > todayISO()) errs.examinationDate = "Data badania nie może być z przyszłości.";
  const age = E.metric.birthDate && E.metric.examinationDate ? ageOf(E.metric.birthDate, E.metric.examinationDate) : null;
  if (E.metric.birthDate && E.metric.examinationDate && !age) errs.birthDate = "Data urodzenia musi być wcześniejsza niż data badania.";
  const grp = age && ageGroupFor(E.tool === "b36" ? B36 : E.def, age.months);
  if (age && !grp) errs.birthDate = MSG.age;
  const c = CODES.find((x) => x.code === E.code.trim().toUpperCase());
  if (!E.code.trim()) errs.code = "Wpisz kod dostępu.";
  else if (!c || c.tool !== E.tool || c.used) errs.code = MSG.code;
  return { errs, age, grp, c };
}
/* ---------- B3/6 step 2: observations ---------- */
function obsStep(E) {
  const st = E.def.form.steps[0];
  const miss = E.showErr ? st.fields.filter((f) => !E.obs[f.id]).map((f) => f.id) : [];
  return `<p class="lead"><b>${esc(st.title)}.</b> Zaznacz, jak funkcjonowała osoba badana podczas sesji diagnostycznej. Odpowiednie opisy pojawią się w generowanym opisie wyników. Jeśli nie chcesz tworzyć tych opisów, kliknij „Pomiń”.</p>
   ${miss.length ? `<div class="disc" role="alert" style="font-weight:600">${MSG.partial}</div>` : ""}
   <table class="obs">${st.fields.map((f) => `<tr class="${miss.includes(f.id) ? "miss" : ""}"><td id="o-${f.id}">${esc(f.label)}</td><td><div class="choice inline" role="radiogroup" aria-labelledby="o-${f.id}">${f.options.map((o) => `<label class="opt"><input type="radio" name="o-${f.id}" data-o="${f.id}" value="${o.value}" ${E.obs[f.id] === o.value ? "checked" : ""}><span>${esc(o.label)}</span></label>`).join("")}</div></td></tr>`).join("")}</table>
   <div class="actions"><button class="btn" id="skip">Pomiń</button><button class="btn pri lg" id="next">Dalej →</button></div>`;
}
/* ---------- B3/6 step 3: raw scores ---------- */
function activeTests(E) {
  const age = ageOf(E.metric.birthDate, E.metric.examinationDate), g = ageGroupFor(B36, age.months);
  const all = E.def.form.steps[1].fields; return { act: all.filter((f) => activeField(f, g.id)), off: all.filter((f) => !activeField(f, g.id)), g, age };
}
function scoresStep(E) {
  const { act, off, g, age } = activeTests(E);
  const nErr = Object.values(E.errs).filter(Boolean).length;
  return `<p class="lead"><b>Wyniki surowe testów.</b> Wpisz wyniki surowe (Ws) z arkusza odpowiedzi. Wiek ${age.text} — grupa norm ${g.from}–${g.to}. ${off.length ? `Testy nieprzeprowadzane w tym wieku są ukryte (${off.map((f) => f.label.split(".")[0]).join(", ")}).` : ""}</p>
   ${E.showErr && nErr ? `<div class="disc" role="alert" style="font-weight:600">${MSG.scores} Popraw pola: ${nErr}.</div>` : ""}
   <div class="tw"><table class="scores"><thead><tr><th>Nr</th><th>Test</th><th class="num">Wynik surowy</th><th>Zakres</th></tr></thead><tbody>
   ${act.map((f) => { const n = f.label.split(".")[0], err = E.errs[f.id]; return `<tr><td class="n">${n}</td><td class="l"><label for="r-${f.id}">${esc(f.label.replace(/^[\w]+\.\s*/, ""))}</label><div class="err" id="re-${f.id}" role="alert">${err ? "<span>!</span>" + esc(err) : ""}</div></td>
     <td class="num"><input id="r-${f.id}" data-r="${f.id}" inputmode="decimal" value="${esc(E.raw[f.id] ?? "")}" ${err ? 'aria-invalid="true"' : ""} aria-describedby="re-${f.id}"></td><td class="r">${fmt(f.min)}–${fmt(f.max)}${f.step !== 1 ? " · co " + fmt(f.step) : ""}</td></tr>`; }).join("")}
   </tbody></table></div><p class="small muted" style="margin-top:10px">Liczby dziesiętne wpisuj z przecinkiem lub kropką. Znak minus może być dowolny (-, −, –).</p>
   <div class="actions"><button class="btn pri lg" id="next">Dalej →</button></div>`;
}
/* ---------- DKCP step 2 ---------- */
function dkcpStep(E) {
  const st = E.def.form.steps[0];
  return `<p class="lead"><b>Pomiar jakościowy.</b> Zaznacz odpowiedzi zgodnie z arkuszem. Pozycje A i J są nieobowiązkowe. W C i G odpowiedź 1 wyklucza pozostałe.</p>
   ${E.showErr && Object.keys(E.errs).length ? `<div class="disc" role="alert" style="font-weight:600">${MSG.partial}</div>` : ""}
   <table class="rows">${st.fields.map((f) => { const err = E.errs[f.id]; let c;
     if (f.kind === "number") c = `<input class="input mono" inputmode="numeric" style="max-width:120px;text-align:right" data-d="${f.id}" value="${esc(E.ans[f.id] ?? "")}" aria-label="${f.id}" ${err ? 'aria-invalid="true"' : ""}> <span class="small muted mono">${f.min}–${f.max}</span>`;
     else { const multi = f.kind === "multiChoice", v = E.ans[f.id] || (multi ? [] : ""), ex = DKCP_EXCLUSIVE[f.id];
       c = `<div class="choice inline" role="${multi ? "group" : "radiogroup"}" aria-label="${f.id}">${f.options.map((o) => { const on = multi ? v.includes(o.value) : v === o.value;
         const dis = multi && ex && v.length && ((v.includes(ex) && o.value !== ex) || (!v.includes(ex) && o.value === ex));
         return `<label class="opt"><input type="${multi ? "checkbox" : "radio"}" name="d-${f.id}" data-d="${f.id}" value="${o.value}" ${on ? "checked" : ""} ${dis ? "disabled" : ""}><span class="mono">${o.label}</span></label>`; }).join("")}</div>`; }
     return `<tr><td class="k">${f.id}${f.required === false ? "" : "*"}</td><td>${c}<div class="err" role="alert">${err ? "<span>!</span>" + esc(err) : ""}</div></td></tr>`; }).join("")}</table>
   <div class="actions"><button class="btn pri lg" id="next">Dalej →</button></div>`;
}
/* ---------- wiring ---------- */
function wirePortal() {
  const E = S.exam; if (!E || !location.hash.includes("/badanie")) return;
  document.querySelectorAll("[data-f]").forEach((el) => {
    const upd = () => {
      const id = el.dataset.f, f = E.def.metric.fields.find((x) => x.id === id);
      if (f.kind === "multiChoice") { const box = [...document.querySelectorAll(`[data-f="${id}"]:checked`)].map((x) => x.value); const ex = f.options.find((o) => o.excludesOthers && box.includes(o.value)); E.metric[id] = ex && el.value === ex.value && el.checked ? [ex.value] : box; }
      else E.metric[id] = el.value;
      if (E.showErr) delete E.errs[id];
      if (el.type !== "text" || id === "birthDate" || id === "examinationDate") render();
    };
    el.addEventListener(el.type === "text" ? "input" : "change", upd);
  });
  const code = $("#code"); if (code) code.oninput = () => { E.code = code.value; };
  document.querySelectorAll("[data-o]").forEach((el) => el.onchange = () => { E.obs[el.dataset.o] = el.value; if (E.showErr) render(); });
  document.querySelectorAll("[data-r]").forEach((el) => {
    el.oninput = () => { E.raw[el.dataset.r] = el.value; };
    el.onblur = () => { const f = B36.form.steps[1].fields.find((x) => x.id === el.dataset.r); const m = numError(f, el.value); E.errs[f.id] = m; const box = $("#re-" + f.id); box.innerHTML = m ? "<span>!</span>" + esc(m) : ""; el.setAttribute("aria-invalid", m ? "true" : "false"); };
  });
  document.querySelectorAll("[data-d]").forEach((el) => {
    const id = el.dataset.d, f = E.def.form.steps[0].fields.find((x) => x.id === id);
    el.addEventListener(f.kind === "number" ? "input" : "change", () => {
      if (f.kind === "multiChoice") { let v = [...document.querySelectorAll(`[data-d="${id}"]:checked`)].map((x) => x.value); const ex = DKCP_EXCLUSIVE[id]; if (ex && el.value === ex && el.checked) v = [ex]; E.ans[id] = v; render(); }
      else { E.ans[id] = el.value; if (f.kind !== "number") render(); }
    });
  });
  const next = $("#next"); if (next) next.onclick = onNext;
  const skip = $("#skip"); if (skip) skip.onclick = () => dialog({ title: E.def.form.steps[0].skipMessage, actions: [{ label: "Chcę wprowadzić dane" }, { label: "Rozumiem, idź dalej", pri: true, fn: () => { E.obs = {}; E.skipObs = true; advance(); } }] });
}
function advance() { const E = S.exam; E.step++; E.showErr = false; E.errs = {}; render(); window.scrollTo(0, 0); $(".portal") && ($(".portal").scrollTop = 0); }
function onNext() {
  const E = S.exam;
  if (E.step === 0) {
    const { errs, age, c } = checkMetric(E); E.errs = errs; E.showErr = true;
    if (Object.keys(errs).length) { render(); const first = document.querySelector('[aria-invalid="true"]'); first && first.focus(); return; }
    c.used = { date: todayISO(), exam: "E" + (EXAMS.length + 1) }; E.test = c.test; E.codeRec = c; E.age = age;
    toast(`Kod ${esc(c.code)} przyjęty.${c.test ? " Kod testowy — badanie zostanie oznaczone jako testowe." : ""}`);
    advance(); return;
  }
  if (E.tool === "b36" && E.step === 1) {
    const st = E.def.form.steps[0], filled = st.fields.filter((f) => E.obs[f.id]).length;
    if (filled === 0) return dialog({ title: st.emptyMessage, actions: [{ label: "Chcę sprawdzić dane" }, { label: "Rozumiem, idź dalej", pri: true, fn: () => { E.skipObs = true; advance(); } }] });
    if (filled < st.fields.length) { E.showErr = true; render(); return dialog({ title: MSG.partial, body: `<p>Brakuje: ${st.fields.filter((f) => !E.obs[f.id]).map((f) => esc(f.label)).join(", ")}. Te pozycje nie pojawią się w opisie.</p>`, actions: [{ label: "Chcę sprawdzić dane" }, { label: "Rozumiem, idź dalej", pri: true, fn: advance }] }); }
    return dialog({ title: MSG.confirm, actions: [{ label: "Chcę sprawdzić dane" }, { label: "Rozumiem, idź dalej", pri: true, fn: advance }] });
  }
  if (E.tool === "b36" && E.step === 2) {
    const { act } = activeTests(E); E.errs = {};
    for (const f of act) { const m = numError(f, E.raw[f.id]); if (m) E.errs[f.id] = m; }
    E.showErr = true;
    if (Object.keys(E.errs).length) { render(); const first = document.querySelector('[aria-invalid="true"]'); first && first.focus(); return; }
    return dialog({ title: MSG.confirm, actions: [{ label: "Chcę sprawdzić dane" }, { label: "Rozumiem, idź dalej", pri: true, fn: () => { computeB36(E); advance(); } }] });
  }
  if (E.tool === "dkcp" && E.step === 1) {
    E.errs = {};
    for (const f of E.def.form.steps[0].fields) { if (f.required === false) continue; const v = E.ans[f.id];
      if (f.kind === "number") { const m = numError(f, v); if (m) E.errs[f.id] = m; } else if (!v || (Array.isArray(v) && !v.length)) E.errs[f.id] = "Zaznacz odpowiedź."; }
    E.showErr = true;
    if (Object.keys(E.errs).length) { render(); return; }
    return dialog({ title: MSG.confirm, actions: [{ label: "Chcę sprawdzić dane" }, { label: "Rozumiem, idź dalej", pri: true, fn: () => { saveExam(E, null); advance(); } }] });
  }
}
function computeB36(E) {
  const ans = {}; for (const [k, v] of Object.entries(E.raw)) { const p = parseNum(v); if (p.v != null) ans[k] = p.v; }
  E.result = calculate(E.def, TABLES, ans, E.age.months); E.ansNum = ans; saveExam(E, E.result);
}
function saveExam(E, result) {
  EXAMS.unshift({ id: "E" + (EXAMS.length + 1), tool: E.tool, ver: E.ver, code: E.codeRec.code, test: E.test, date: todayISO(), age: E.age.text, months: E.age.months, sex: E.metric.sex, metric: { ...E.metric }, raw: { ...(E.ansNum || {}) }, ans: clone(E.ans), result, example: E.example, obs: { ...E.obs } });
  E.codeRec.used.exam = EXAMS[0].id;
}
/* ---------- example data ---------- */
function fillExample(id) {
  const E = S.exam;
  if (E.tool === "dkcp") {
    const c = D.pdjCase.input;
    E.metric = { firstName: "Ola", birthDate: "2016-03-14", sex: c.sex === "Kobieta" ? "female" : "male", residence: "city", fatherEducation: "secondary", motherEducation: "higher", examiner: "A. Nowak", examinationDate: todayISO() };
    E.ans = clone(c.answers); E.ans.B = String(c.answers.B);
  } else {
    const c = CASES.find((x) => x.id === id), i = c.input;
    let bd = i.birthDate, ed = i.examDate; // keep the age, move dates out of the future
    while (ed > todayISO()) { bd = (+bd.slice(0, 4) - 2) + bd.slice(4); ed = (+ed.slice(0, 4) - 2) + ed.slice(4); }
    E.metric = { birthDate: bd, sex: i.sex === "Kobieta" ? "female" : "male", residence: "city", fatherEducation: "secondary", motherEducation: "higher", priorExam: "no", examiner: "Jan Testowy", examinationDate: ed };
    const obsF = B36.form.steps[0].fields; E.obs = {};
    for (const [lab, val] of Object.entries(i.observations)) { const f = obsF.find((x) => x.label === lab); if (f && f.options.some((o) => o.value === String(val))) E.obs[f.id] = String(val); }
    E.raw = {}; for (const [k, v] of Object.entries(i.raw)) if (v != null) E.raw[idOfCaseKey(k)] = fmt(v);
  }
  E.example = id;
  if (E.step === 0 && !E.code) { const free = CODES.find((x) => x.tool === E.tool && x.test && !x.used); if (free) E.code = free.code; }
  E.errs = {}; E.showErr = false; render(); toast(`Wypełniono przykładem ${esc(id)}${E.step === 0 ? " (z kodem testowym)" : ""}.`);
}
