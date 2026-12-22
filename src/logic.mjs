// Pure logic: no DOM, no storage. Dates are local calendar days as "YYYY-MM-DD".

export const CAUSES = {
  concept: "مش فاهم القاعدة",
  memory: "نسيت المعلومة",
  calc: "غلطة حساب",
  careless: "سهو وتسرع",
  misread: "فهمت السؤال غلط",
  time: "الوقت خلص",
};

export const SUBJECTS = ["عربي", "إنجليزي", "فرنسي", "فيزياء", "كيمياء", "تفاضل وتكامل", "جبر وهندسة فراغية", "ميكانيكا", "دين", "أخرى"];

// Days until the next review after each successful review.
export const INTERVALS = [1, 3, 7, 14, 30];

export function toDay(date) {
  const d = date instanceof Date ? date : new Date(date);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(day, n) {
  const [y, m, d] = day.split("-").map(Number);
  return toDay(new Date(y, m - 1, d + n));
}

export function daysBetween(a, b) {
  const [y1, m1, d1] = a.split("-").map(Number), [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function makeEntry(input, today, id) {
  const need = (k) => { const v = String(input[k] ?? "").trim(); if (!v) throw new Error("missing " + k); return v; };
  const cause = String(input.cause || "");
  if (!Object.hasOwn(CAUSES, cause)) throw new Error("bad cause");
  return {
    id: id || "m" + Math.random().toString(36).slice(2, 10),
    createdAt: today,
    subject: need("subject"),
    chapter: String(input.chapter || "").trim(),
    question: need("question"),
    myAnswer: String(input.myAnswer || "").trim(),
    correct: need("correct"),
    cause,
    note: String(input.note || "").trim(),
    stage: 0,
    due: addDays(today, INTERVALS[0]),
    mastered: false,
    history: [],
  };
}

// result: "got" or "missed". Returns a new entry.
export function review(entry, result, today) {
  if (result !== "got" && result !== "missed") throw new Error("bad result");
  const history = [...entry.history, { day: today, result }];
  if (result === "missed") return { ...entry, stage: 0, due: addDays(today, 1), mastered: false, history };
  const stage = entry.stage + 1;
  if (stage >= INTERVALS.length) return { ...entry, stage, due: null, mastered: true, history };
  return { ...entry, stage, due: addDays(today, INTERVALS[stage]), mastered: false, history };
}

export function dueEntries(entries, today) {
  return entries
    .filter((e) => !e.mastered && e.due && e.due <= today)
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
}

const countBy = (arr, f) => arr.reduce((m, x) => { const k = f(x); m[k] = (m[k] || 0) + 1; return m; }, {});

export function stats(entries, today) {
  const byCause = countBy(entries, (e) => e.cause);
  const bySubject = countBy(entries, (e) => e.subject);
  const chapters = countBy(entries.filter((e) => e.chapter), (e) => e.subject + " / " + e.chapter);
  const topChapters = Object.entries(chapters).sort((a, b) => b[1] - a[1]).slice(0, 5);
  // last 8 weeks, index 7 = the current week (days 0-6 back from today)
  const weeks = Array(8).fill(0);
  for (const e of entries) {
    const age = daysBetween(e.createdAt, today);
    if (age >= 0 && age < 56) weeks[7 - Math.floor(age / 7)]++;
  }
  const top = Object.entries(byCause).sort((a, b) => b[1] - a[1])[0];
  return {
    total: entries.length,
    mastered: entries.filter((e) => e.mastered).length,
    due: dueEntries(entries, today).length,
    byCause, bySubject, topChapters, weeks,
    topCause: top ? { cause: top[0], count: top[1], share: top[1] / entries.length } : null,
  };
}

export function filterEntries(entries, { subject = "", cause = "", text = "" } = {}) {
  const t = text.trim().toLowerCase();
  return entries.filter((e) =>
    (!subject || e.subject === subject) && (!cause || e.cause === cause) &&
    (!t || [e.question, e.correct, e.myAnswer, e.chapter, e.note].some((s) => s.toLowerCase().includes(t))));
}

export function exportData(entries) {
  return JSON.stringify({ app: "mistake-notebook", version: 1, entries }, null, 1);
}

// Validates imported JSON. Throws on a bad file; drops nothing silently: returns {entries, skipped}.
export function importData(json, existing = []) {
  let data;
  try { data = JSON.parse(json); } catch { throw new Error("الملف مش JSON صالح"); }
  if (!data || data.app !== "mistake-notebook" || !Array.isArray(data.entries)) throw new Error("الملف ده مش من دفتر الأخطاء");
  const have = new Set(existing.map((e) => e.id));
  const added = [];
  let skipped = 0;
  for (const e of data.entries) {
    const ok = e && typeof e.id === "string" && Object.hasOwn(CAUSES, e.cause) && e.subject && e.question && e.correct && /^\d{4}-\d{2}-\d{2}$/.test(e.createdAt || "");
    if (!ok || have.has(e.id)) { skipped++; continue; }
    have.add(e.id);
    added.push({
      id: e.id, createdAt: e.createdAt, subject: String(e.subject), chapter: String(e.chapter || ""), question: String(e.question),
      myAnswer: String(e.myAnswer || ""), correct: String(e.correct), cause: e.cause, note: String(e.note || ""),
      stage: Number.isInteger(e.stage) && e.stage >= 0 && e.stage <= INTERVALS.length ? e.stage : 0, due: e.due && /^\d{4}-\d{2}-\d{2}$/.test(e.due) ? e.due : null,
      mastered: !!e.mastered, history: Array.isArray(e.history) ? e.history.filter((h) => h && h.day && (h.result === "got" || h.result === "missed")) : [],
    });
  }
  return { entries: [...existing, ...added], added: added.length, skipped };
}
