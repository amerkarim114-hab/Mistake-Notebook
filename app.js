import { CAUSES, SUBJECTS, dueEntries, exportData, filterEntries, importData, makeEntry, review, stats, toDay } from "./src/logic.mjs";

const KEY = "mistake-notebook-v1";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => toDay(new Date());

let entries = [];
try { entries = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { entries = []; }
const save = () => localStorage.setItem(KEY, JSON.stringify(entries));

let current = null, revealed = false;

function fillSelects() {
  $("subject").innerHTML = SUBJECTS.map((s) => `<option>${esc(s)}</option>`).join("");
  $("cause").innerHTML = Object.entries(CAUSES).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("");
  $("fSubject").innerHTML = '<option value="">كل المواد</option>' + SUBJECTS.map((s) => `<option>${esc(s)}</option>`).join("");
  $("fCause").innerHTML = '<option value="">كل الأسباب</option>' + Object.entries(CAUSES).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("");
}

function showTab(name) {
  document.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === name)));
  document.querySelectorAll("[data-panel]").forEach((p) => { p.hidden = p.dataset.panel !== name; });
  if (name === "review") renderReview();
  if (name === "log") renderLog();
  if (name === "stats") renderStats();
}

function refreshBadge() { $("dueN").textContent = String(dueEntries(entries, today()).length); }

function renderReview() {
  const due = dueEntries(entries, today());
  const box = $("reviewBox");
  if (!due.length) {
    box.innerHTML = `<div class="card"><h3>مفيش مراجعة النهارده</h3><p>${entries.length ? "كل اللي مستحق اتراجع. ارجع بكرة." : "سجّل أول غلطة وهتظهر هنا بكرة."}</p></div>`;
    current = null; return;
  }
  if (!current || !due.some((e) => e.id === current.id)) { current = due[0]; revealed = false; }
  const e = current;
  box.innerHTML = `<p class="meta">متبقي ${due.length} للمراجعة</p>
  <div class="card"><h3>${esc(e.subject)}${e.chapter ? " / " + esc(e.chapter) : ""} <span class="pill">${esc(CAUSES[e.cause])}</span></h3>
  <p class="pre">${esc(e.question)}</p>
  ${revealed ? `<hr><p><b>الصح:</b></p><p class="pre">${esc(e.correct)}</p>${e.myAnswer ? `<p class="meta">إجابتك وقتها: ${esc(e.myAnswer)}</p>` : ""}${e.note ? `<p class="meta">${esc(e.note)}</p>` : ""}
  <div class="row"><button class="btn good" data-res="got">جاوبتها صح</button><button class="btn badb" data-res="missed">غلطت تاني</button></div>`
  : '<div class="row"><button class="btn" id="reveal">اعرض الإجابة</button></div>'}</div>`;
  if (!revealed) $("reveal").addEventListener("click", () => { revealed = true; renderReview(); });
  box.querySelectorAll("[data-res]").forEach((b) => b.addEventListener("click", () => {
    entries = entries.map((x) => (x.id === e.id ? review(x, b.dataset.res, today()) : x));
    save(); current = null; revealed = false; refreshBadge(); renderReview();
  }));
}

function renderLog() {
  const f = filterEntries(entries, { subject: $("fSubject").value, cause: $("fCause").value, text: $("fText").value });
  const list = [...f].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  $("list").innerHTML = list.length ? list.map((e) => `<li><div class="meta">${esc(e.createdAt)} · ${esc(e.subject)}${e.chapter ? " / " + esc(e.chapter) : ""} · ${esc(CAUSES[e.cause])} · ${e.mastered ? "ثبتت" : "المراجعة الجاية: " + esc(e.due)}</div>
    <div class="pre">${esc(e.question)}</div><div class="pre"><b>الصح:</b> ${esc(e.correct)}</div><button class="del" data-del="${esc(e.id)}">امسح</button></li>`).join("")
    : '<li>مفيش حاجة هنا.</li>';
  $("list").querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => {
    if (!confirm("تمسح الغلطة دي؟")) return;
    entries = entries.filter((x) => x.id !== b.dataset.del); save(); refreshBadge(); renderLog();
  }));
}

function bars(obj, labels = {}) {
  const items = Object.entries(obj).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...items.map((i) => i[1]));
  return items.map(([k, v]) => `<div class="bar"><span class="l">${esc(labels[k] || k)}</span><span class="t"><span class="f" style="width:${(v / max) * 100}%"></span></span><span class="n">${v}</span></div>`).join("") || "<p>لسه مفيش بيانات.</p>";
}

function renderStats() {
  const s = stats(entries, today());
  const max = Math.max(1, ...s.weeks);
  const tip = s.topCause && s.total >= 5
    ? `<div class="card"><h3>أكتر سبب</h3><p>${esc(CAUSES[s.topCause.cause])}: ${Math.round(s.topCause.share * 100)}% من غلطاتك.</p></div>` : "";
  $("statsBox").innerHTML = `<div class="card"><h3>الملخص</h3><p>${s.total} غلطة، ${s.mastered} ثبتت، ${s.due} مستحقة للمراجعة.</p></div>${tip}
  <div class="card"><h3>حسب السبب</h3>${bars(s.byCause, CAUSES)}</div>
  <div class="card"><h3>حسب المادة</h3>${bars(s.bySubject)}</div>
  <div class="card"><h3>أكتر دروس فيها غلط</h3>${s.topChapters.length ? bars(Object.fromEntries(s.topChapters)) : "<p>اكتب اسم الدرس وانت بتسجل عشان يظهر هنا.</p>"}</div>
  <div class="card"><h3>آخر 8 أسابيع (الأحدث على اليمين)</h3><div class="weeks" dir="ltr" role="img" aria-label="غلطات كل أسبوع">${s.weeks.map((w) => `<div style="height:${(w / max) * 100}%"><b>${w}</b></div>`).join("")}</div></div>`;
}

$("form").addEventListener("submit", (ev) => {
  ev.preventDefault();
  try {
    const e = makeEntry({
      subject: $("subject").value, chapter: $("chapter").value, question: $("question").value, myAnswer: $("myAnswer").value,
      correct: $("correct").value, cause: $("cause").value, note: $("note").value,
    }, today());
    entries.push(e); save(); refreshBadge();
    for (const id of ["question", "myAnswer", "correct", "note"]) $(id).value = "";
    $("saved").className = "ok"; $("saved").textContent = "اتحفظت. أول مراجعة بكرة.";
  } catch (err) { $("saved").className = "err"; $("saved").textContent = "ناقص: " + err.message; }
});

$("exp").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([exportData(entries)], { type: "application/json" }));
  a.download = "mistake-notebook-" + today() + ".json"; a.click(); URL.revokeObjectURL(a.href);
  $("dataMsg").textContent = "اتنزلت النسخة.";
});
$("imp").addEventListener("change", async (ev) => {
  const f = ev.target.files[0]; if (!f) return;
  try {
    const r = importData(await f.text(), entries);
    entries = r.entries; save(); refreshBadge();
    $("dataMsg").className = "ok"; $("dataMsg").textContent = `اتضاف ${r.added}، اتجاهل ${r.skipped}.`;
  } catch (err) { $("dataMsg").className = "err"; $("dataMsg").textContent = err.message; }
  ev.target.value = "";
});

document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));
for (const id of ["fSubject", "fCause", "fText"]) $(id).addEventListener("input", renderLog);
fillSelects(); refreshBadge();
