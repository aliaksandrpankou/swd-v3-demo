/* ================= RESULTS ================= */
const AREAS = [
  { key: "area_poz", label: "Poznawczy", scales: ["pwp", "fon", "pam", "plan", "tempo"] },
  { key: "area_mot", label: "Motoryczny", scales: ["mal"] },
  { key: "area_es", label: "Emocjonalno-społeczny", scales: ["emo", "empatia"] },
  { key: "area_ke", label: "Kompetencje edukacyjne", scales: ["pisanie", "czy", "rozum", "orient", "wiedza"] },
];
const SCALE_TESTS = { pwp: [1, 18, 23], fon: [9, 10, 11, 12, 14], pam: [2, 3, 6], plan: [17], tempo: [22], mal: ["7a", "7b", 8], emo: [4, 5], empatia: [24], pisanie: [13], czy: [15, 16], rozum: [19], orient: [20], wiedza: [21] };
const rowOf = (k) => B36.resultsTable.find((r) => r.indicator === k);
/* The b36-07 text as the engine builds it from the client's dictionary (other inputs get a short summary in the prototype). */
const B36_07_TEXT = ["Badanie przeprowadzono za pomocą Baterii diagnozy rozwoju psychomotorycznego dzieci w wieku 3–6 lat (B3/6). Chłopiec miał duże trudności z nawiązaniem prawidłowego kontaktu z diagnostą. Towarzyszył mu nastrój adekwatny do sytuacji. Występowała trudność w utrzymaniu stałej koncentracji na zadaniach. Niekiedy konieczne było przywołanie uwagi dziecka. Chłopiec pracował ze zmienną motywacją. Zachęty i pozytywne wzmocnienia motywowały go do dalszej pracy. Pracował, narzucając sobie zbyt szybkie tempo pracy, co obniżało jej jakość i dokładność. Nie przejawiał oznak zmęczenia przez cały czas trwania badania. Chłopiec wykazywał umiarkowaną elastyczność. Pracował wytrwale, nawet gdy napotykał trudności. Chłopiec prezentował umiarkowaną samodzielność. Chłopiec prawidłowo rozumiał i realizował przekazywane instrukcje, bez konieczności ich dodatkowego wyjaśniania.",
  "Przeprowadzone badanie objęło ocenę rozwoju poznawczego, motorycznego, emocjonalno-społecznego oraz kompetencji edukacyjnych.",
  "Ogólny wynik w obszarze poznawczym mieści się w przedziale wyników niższych niż przeciętne. Oznacza to, że łączny poziom wykonania zadań oceniających funkcje poznawcze jest niższy niż u większości rówieśników. Umiejętności w zakresie przetwarzania wzrokowo-przestrzennego kształtują się na poziomie poniżej oczekiwanego. W zadaniach oceniających przetwarzanie fonologiczne chłopiec uzyskał wynik przeciętny. Sprawność pamięci roboczej oceniana w badaniu mieści się w granicach wyników typowych dla wieku. W zadaniach wymagających planowania kolejnych kroków chłopiec uzyskał wynik przeciętny. Tempo nazywania kształtuje się na niskim poziomie.",
  "Sprawność chłopca w zakresie motoryki małej mieści się w granicach normy wiekowej. Dziecko dobrze radzi sobie z zadaniami wymagającymi precyzji ruchów oraz koordynacji wzrokowo-ruchowej.",
  "Kompetencje emocjonalno-społeczne oceniane w badaniu kształtują się na niskim poziomie. Chłopiec uzyskał niski wynik w zadaniach wymagających rozpoznawania i nazywania podstawowych emocji przedstawionych na ilustracjach.",
  "Przeprowadzone badanie wykazało wyższy niż u większości rówieśników poziom opanowania umiejętności i wiadomości ocenianych za pomocą B3/6. Sprawność grafomotoryczna chłopca kształtuje się na wysokim poziomie. Chłopiec czyta proste słowa na poziomie typowym dla wieku. Umiejętności w zakresie rozumowania matematycznego rozwijają się bardzo dobrze. Dziecko na prawidłowym poziomie określa relacje przestrzenne między obiektami oraz rozróżnia strony lewą i prawą. Poziom wiedzy ogólnej chłopca jest przeciętny."];
const B36_07_RECS = ["Ćwiczyć odwzorowywanie prostych układów i kształtów, zachęcać do zabaw konstrukcyjnych.", "Wprowadzać zadania oparte na układankach oraz puzzlach o różnym poziomie trudności.", "Wprowadzać krótkie zabawy polegające na szybkim i poprawnym nazywaniu dobrze znanych dziecku obrazków lub przedmiotów, stopniowo zwiększając płynność wykonywania zadania, bez wywierania presji na tempo.", "Ćwiczyć płynne nazywanie serii dobrze znanych dziecku obrazków, początkowo w spokojnym tempie, a następnie stopniowo zachęcać do sprawniejszego przechodzenia między kolejnymi elementami.", "Rozwijać kompetencje emocjonalno-społeczne dziecka poprzez wspólne omawianie codziennych sytuacji społecznych, rozpoznawanie emocji i potrzeb innych osób.", "Uczyć rozpoznawania podstawowych emocji na materiałach edukacyjnych: ilustracjach i zdjęciach. Zwracać uwagę na mimikę oraz postawę ciała."];
function item(r, k, label, group) {
  if (r.inactive.has(k)) return { label, inactive: true, group };
  const iv = r.intervals["pu_" + k];
  return { label, v: r.values[k], ci: iv, group };
}
/** STEN profile with two confidence intervals per scale ("candles"), level bands, gaps for skipped scales. */
function chartSVG(items, opt = {}) {
  const colW = opt.colW || 70, L = 44, R = 128, T = opt.groups ? 34 : 16, H = 270, B = opt.groups ? 70 : 40, W = L + items.length * colW + R;
  const y = (v) => T + (10.5 - v) * (H / 10), X1 = W - R;
  let s = `<svg viewBox="0 0 ${W} ${T + H + B}" role="img" aria-label="${esc(opt.title || "Profil wyników STEN")}">`;
  const band = (a, b, fill, lab) => s += `<rect x="${L}" y="${y(b + 0.5)}" width="${X1 - L}" height="${y(a - 0.5) - y(b + 0.5)}" fill="${fill}"/><text x="${X1 + 10}" y="${y((a + b) / 2) + 4}" font-size="10.5" fill="#6b6b6b">${lab}</text>`;
  s += `<rect x="${L}" y="${T}" width="${X1 - L}" height="${H}" fill="none" stroke="#d4d4d4"/>`; band(1, 2, "#fff", "niski"); band(3, 4, "#f4f4f4", "poniżej przeciętnej"); band(5, 6, "#e4e4e4", "przeciętny"); band(7, 8, "#f4f4f4", "powyżej przeciętnej"); band(9, 10, "#fff", "wysoki");
  for (let v = 1; v <= 10; v++) s += `<line x1="${L}" x2="${X1}" y1="${y(v)}" y2="${y(v)}" stroke="#d4d4d4" stroke-width="0.6"/><text x="${L - 10}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#525252">${v}</text>`;
  s += `<text x="12" y="${T + H / 2}" transform="rotate(-90 12 ${T + H / 2})" text-anchor="middle" font-size="11" fill="#525252">STEN</text>`;
  if (opt.groups) { let i = 0; for (const g of opt.groups) { const x0 = L + i * colW, x1 = x0 + g.n * colW; const SH = { "Motoryczny": "Motor.", "Emocjonalno-społeczny": "Emoc.-społ.", "Kompetencje edukacyjne": "Komp. eduk." }, gl = g.label.length * 7 > x1 - x0 - 8 && SH[g.label] ? SH[g.label] : g.label;
      s += `<text x="${(x0 + x1) / 2}" y="16" text-anchor="middle" font-size="11" font-weight="700"><title>${esc(g.label)}</title>${esc(gl)}</text><line x1="${x0 + 4}" x2="${x1 - 4}" y1="22" y2="22" stroke="#0a0a0a"/>`; if (i) s += `<line x1="${x0}" x2="${x0}" y1="${T - 4}" y2="${T + H + 8}" stroke="#0a0a0a" stroke-dasharray="3 3"/>`; i += g.n; } }
  let prev = null;
  items.forEach((it, i) => {
    const cx = L + i * colW + colW / 2;
    if (it.inactive) { s += `<text x="${cx}" y="${y(5.5) + 4}" text-anchor="middle" font-size="12" fill="#8a8a8a">–</text>`; prev = null; }
    else {
      if (prev && prev.group === it.group) s += `<line x1="${prev.x}" y1="${y(prev.v)}" x2="${cx}" y2="${y(it.v)}" stroke="#0a0a0a" stroke-width="1.6"/>`;
      prev = { x: cx, v: it.v, group: it.group };
    }
  });
  items.forEach((it, i) => {
    const cx = L + i * colW + colW / 2;
    if (!it.inactive) {
      const c95 = it.ci && it.ci[95], c90 = it.ci && it.ci[90];
      const tip = `${it.label}: STEN ${it.v} (${levelOf(it.v)})${c90 ? `; PU 90%: ${fmt(c90[0], 1)}–${fmt(c90[1], 1)}; PU 95%: ${fmt(c95[0], 1)}–${fmt(c95[1], 1)}` : ""}`;
      s += `<g><title>${esc(tip)}</title>`;
      if (c95) { const a = Math.max(0.5, c95[0]), b = Math.min(10.5, c95[1]); s += `<line x1="${cx}" x2="${cx}" y1="${y(b)}" y2="${y(a)}" stroke="#0a0a0a" stroke-width="1"/><line x1="${cx - 7}" x2="${cx + 7}" y1="${y(b)}" y2="${y(b)}" stroke="#0a0a0a"/><line x1="${cx - 7}" x2="${cx + 7}" y1="${y(a)}" y2="${y(a)}" stroke="#0a0a0a"/>`; }
      if (c90) { const a = Math.max(0.5, c90[0]), b = Math.min(10.5, c90[1]); s += `<rect x="${cx - 8}" y="${y(b)}" width="16" height="${y(a) - y(b)}" fill="#fff" stroke="#0a0a0a" stroke-width="1.2"/>`; }
      s += `<rect x="${cx - 5}" y="${y(it.v) - 5}" width="10" height="10" fill="#0a0a0a"/><text x="${cx + 12}" y="${y(it.v) - 7}" font-size="11" font-weight="700">${it.v}</text></g>`;
    }
    const max = Math.max(8, Math.floor((colW - 6) / 6.2)), words = it.label.replace(/-/g, "-\u0001").split(/ |\u0001/), lines = []; let cur = "";
    for (const w of words) { const j = cur && !cur.endsWith("-") ? cur + " " + w : cur + w; if (j.length > max && cur) { lines.push(cur); cur = w; } else cur = j; } lines.push(cur);
    lines.slice(0, 4).forEach((ln, j) => s += `<text x="${cx}" y="${T + H + 18 + j * 13}" text-anchor="middle" font-size="10.5" fill="#0a0a0a">${esc(ln)}</text>`);
  });
  return s + `</svg>`;
}
function legend() { return `<div class="legend"><span><i style="background:#0a0a0a;border-color:#0a0a0a;width:10px"></i>STEN</span><span><i style="background:#fff;border-color:#0a0a0a;width:10px;height:14px"></i>przedział ufności 90%</span><span><i style="border:0;border-left:1px solid #0a0a0a;border-right:0;width:1px;height:14px"></i> przedział ufności 95%</span><span><i style="background:#e4e4e4"></i>norma (STEN 5–6)</span><span>– nie dotyczy wieku</span></div>`; }
function resultTableHTML(r) {
  const tr = (k, label, isArea) => {
    const row = rowOf(k);
    if (r.inactive.has(k)) return `<tr><td style="${isArea ? "font-weight:700" : "padding-left:26px"}">${esc(label)}</td><td class="num">–</td><td class="num">–</td><td>nie dotyczy</td><td class="num">–</td><td class="num">–</td><td></td></tr>`;
    const v = r.values[k], iv = r.intervals["pu_" + k], ws = row && row.ws && !r.inactive.has(row.ws) ? r.values[row.ws] : null;
    const mk = v >= 7 ? "▲ mocna strona" : v <= 3 ? "▼ słabsza strona" : "";
    return `<tr class="${v >= 7 ? "strong" : v <= 3 ? "weak" : ""}"><td style="${isArea ? "font-weight:700" : "padding-left:26px"}">${esc(label)}</td><td class="num">${ws == null ? "—" : fmt(ws)}</td><td class="num" style="font-weight:700">${v}</td><td>${levelOf(v)}</td><td class="num">${iv ? fmt(iv[90][0], 1) + "–" + fmt(iv[90][1], 1) : "–"}</td><td class="num">${iv ? fmt(iv[95][0], 1) + "–" + fmt(iv[95][1], 1) : "–"}</td><td class="mark">${mk}</td></tr>`;
  };
  return `<div class="tw"><table class="t"><thead><tr><th>Obszar / skala</th><th class="num">Suma STEN testów</th><th class="num">STEN</th><th>Poziom</th><th class="num">PU 90%</th><th class="num">PU 95%</th><th></th></tr></thead><tbody>
   ${AREAS.map((a) => tr(a.key, a.label, true) + a.scales.map((k) => tr(k, rowOf(k).label, false)).join("")).join("")}</tbody></table></div>`;
}
function testsTableHTML(E, r) {
  const fields = B36.form.steps[1].fields;
  return `<div class="tw"><table class="t"><thead><tr><th>Test</th><th class="num">Wynik surowy</th><th class="num">STEN</th><th>Poziom</th></tr></thead><tbody>${fields.map((f) => {
    const k = "sten_" + f.id; if (r.inactive.has(k)) return `<tr class="muted"><td>${esc(f.label)}</td><td class="num">–</td><td class="num">–</td><td>nie dotyczy wieku</td></tr>`;
    return `<tr><td>${esc(f.label)}</td><td class="num">${fmt(E.ansNum[f.id])}</td><td class="num"><b>${r.values[k]}</b></td><td>${levelOf(r.values[k])}</td></tr>`; }).join("")}</tbody></table></div>`;
}
function summaryHTML(E, extra) {
  const sex = { female: "kobieta", male: "mężczyzna" }[E.metric.sex] || "–";
  return `<div class="summ"><div class="write"><b>Osoba badana</b>${E.metric.firstName ? esc(E.metric.firstName) : "<span></span>"}</div><div><b>Data urodzenia</b>${plDate(E.metric.birthDate)}</div><div><b>Data badania</b>${plDate(E.metric.examinationDate)}</div><div><b>Wiek</b><span class="mono">${E.age.text}</span></div><div><b>Płeć</b>${sex}</div>${extra || ""}<div><b>Kod badania</b><span class="mono">${esc(E.codeRec.code)}</span></div></div>`;
}
function descB36(E, r) {
  if (E.example === "b36-07" && !E.skipObs) return { paras: B36_07_TEXT, recs: B36_07_RECS, real: true };
  const paras = [`Badanie przeprowadzono za pomocą Baterii diagnozy rozwoju psychomotorycznego dzieci w wieku 3–6 lat (B3/6).`];
  for (const a of AREAS) { if (r.inactive.has(a.key)) continue; paras.push(`Obszar ${a.label.toLowerCase()}: poziom ${levelOf(r.values[a.key])} (STEN ${r.values[a.key]}). ` + a.scales.filter((k) => !r.inactive.has(k)).map((k) => `${rowOf(k).label}: ${levelOf(r.values[k])}.`).join(" ")); }
  const weak = AREAS.flatMap((a) => a.scales).filter((k) => !r.inactive.has(k) && r.values[k] <= 3);
  return { paras, recs: weak.map((k) => `Zalecenia dla skali „${rowOf(k).label}” — teksty ze słownika Pracowni.`), real: false };
}
function resultActions(E) {
  return `<div class="resact noprint"><div class="row"><button class="btn" onclick="window.print()">⇩ Eksportuj do PDF</button><span class="small muted mono">raport_${esc(E.codeRec.code)}.pdf</span></div>
   <div class="row"><label class="label" for="mail" style="margin:0">Adres e-mail do wysyłki raportu</label><input id="mail" type="email" class="input" style="max-width:320px" placeholder="np. diagnosta@poradnia.pl"><button class="btn" onclick="const m=document.getElementById('mail').value;if(!/^\\S+@\\S+\\.\\S+$/.test(m)){toast('Wpisz poprawny adres e-mail.');return}dialog({title:'Raport został wysłany na podany adres e-mail.',body:'<p>Jeśli nie odnajdujesz wiadomości w skrzynce odbiorczej, sprawdź folder SPAM.</p>',actions:[{label:'OK',pri:true}]})">✉ Wyślij raport e-mailem</button></div>
   <div class="row"><span class="small muted">Raport nie jest przechowywany. Po zamknięciu strony nie będzie można do niego wrócić.</span><span class="sp"></span><button class="btn pri" onclick="S.exam=null;go('#/')">Zakończ</button></div></div>`;
}
function b36Result(E) {
  const r = E.result;
  if (!r || !r.ok) return `<div class="disc">Nie można obliczyć wyniku: ${esc(r && r.error)}</div>`;
  const areaItems = AREAS.map((a) => item(r, a.key, a.label, "a"));
  const scaleItems = AREAS.flatMap((a) => a.scales.map((k) => item(r, k, rowOf(k).label, a.key)));
  const d = descB36(E, r);
  return `<article class="res"><h2>SYSTEM WSPARCIA DIAGNOSTY</h2>${summaryHTML(E, `<div><b>Badający</b>${esc(E.metric.examiner || "–")}</div>`)}
   <h3 class="sec">Profil obszarów <span class="small muted">grupa norm ${r.group.from}–${r.group.to}</span></h3>${legend()}<div class="chartbox">${chartSVG(areaItems, { colW: 150, title: "Profil obszarów" })}</div>
   <h3 class="sec">Profil skal</h3><div class="chartbox">${chartSVG(scaleItems, { colW: 72, groups: AREAS.map((a) => ({ label: a.label, n: a.scales.length })), title: "Profil skal" })}</div>
   <h3 class="sec">Tabela wyników</h3>${resultTableHTML(r)}
   <details style="margin-top:12px"><summary class="btn sm" style="list-style:none">Wyniki testów (Ws → STEN)</summary><div style="margin-top:10px">${testsTableHTML(E, r)}</div></details>
   <h3 class="sec">Opis wyników</h3><div class="desc">${d.paras.map((p) => `<p>${esc(p)}</p>`).join("")}${d.real ? "" : `<p class="small muted">W prototypie opis skrócony. W aplikacji opis powstaje ze słownika Pracowni (pełny tekst — przykład b36-07).</p>`}</div>
   ${d.recs.length ? `<h3 class="sec">Zalecenia</h3><ol class="recs">${d.recs.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}
   ${resultActions(E)}</article>`;
}
function dkcpResult(E) {
  const real = E.example === "pdj-02";
  const paras = real ? D.pdjCase.text.split(/\n\n+/) : ["Opis wyników powstaje ze słownika DKCP: osobne teksty dla dziewczynki i chłopca, poziom tempa czytania z Tabeli B. W prototypie pełny tekst — przykład pdj-02."];
  return `<article class="res"><h2>SYSTEM WSPARCIA DIAGNOSTY</h2>${summaryHTML(E, `<div><b>Badający</b>${esc(E.metric.examiner || "–")}</div>`)}
   <h3 class="sec">Opis wyników</h3><div class="desc">${paras.map((p) => `<p>${esc(p)}</p>`).join("")}</div>${resultActions(E)}</article>`;
}
