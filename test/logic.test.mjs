import test from "node:test";
import assert from "node:assert/strict";
import { addDays, daysBetween, dueEntries, exportData, filterEntries, importData, makeEntry, review, stats } from "../src/logic.mjs";

const base = { subject: "فيزياء", chapter: "الحث", question: "q1", correct: "a1", cause: "calc" };
const mk = (o = {}, day = "2026-12-03", id) => makeEntry({ ...base, ...o }, day, id);

test("dates: add, cross month and year, difference", () => {
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(daysBetween("2026-12-01", "2026-12-08"), 7);
});

test("makeEntry validates and schedules the first review for tomorrow", () => {
  const e = mk();
  assert.equal(e.due, "2026-12-04"); assert.equal(e.stage, 0); assert.equal(e.mastered, false);
  assert.throws(() => mk({ question: " " }), /question/);
  assert.throws(() => mk({ cause: "nope" }), /cause/);
});

test("review: successes walk the schedule 1,3,7,14,30 then master", () => {
  let e = mk(), day = "2026-12-04";
  const dues = [];
  for (let i = 0; i < 5; i++) { e = review(e, "got", day); dues.push(e.due); if (e.due) day = e.due; }
  assert.deepEqual(dues, ["2026-12-07", "2026-12-14", "2026-12-28", "2027-01-27", null]);
  assert.equal(e.mastered, true);
  assert.equal(e.history.length, 5);
});

test("review: a miss resets to stage 0 and tomorrow", () => {
  let e = mk(); e = review(e, "got", "2026-12-04"); e = review(e, "got", "2026-12-07");
  assert.equal(e.stage, 2);
  e = review(e, "missed", "2026-12-14");
  assert.equal(e.stage, 0); assert.equal(e.due, "2026-12-15");
  assert.throws(() => review(e, "maybe", "2026-12-14"));
});

test("review does not change the original entry", () => {
  const e = mk(); const copy = JSON.stringify(e);
  review(e, "got", "2026-12-04");
  assert.equal(JSON.stringify(e), copy);
});

test("dueEntries: only due and not mastered, oldest first", () => {
  const a = mk({}, "2026-12-01", "a"), b = mk({}, "2026-11-20", "b"), c = mk({}, "2026-12-10", "c");
  const m = { ...mk({}, "2026-11-01", "m"), mastered: true, due: null };
  const due = dueEntries([a, b, c, m], "2026-12-05").map((e) => e.id);
  assert.deepEqual(due, ["b", "a"]);
});

test("stats: causes, subjects, weekly buckets, top cause", () => {
  const today = "2026-12-03";
  const es = [
    mk({ cause: "calc" }, "2026-12-03", "1"), mk({ cause: "calc", subject: "كيمياء", chapter: "اتزان" }, "2026-11-30", "2"),
    mk({ cause: "memory" }, "2026-11-20", "3"), mk({ cause: "calc" }, "2026-09-01", "4"),
  ];
  const s = stats(es, today);
  assert.equal(s.total, 4); assert.equal(s.byCause.calc, 3); assert.equal(s.bySubject["فيزياء"], 3);
  assert.equal(s.topCause.cause, "calc"); assert.equal(s.topCause.share, 0.75);
  assert.equal(s.weeks[7], 2);       // Dec 3 and Nov 30 are in the current 7 days
  assert.equal(s.weeks[6], 1);       // Nov 20 is 13 days back: last week
  assert.equal(s.weeks.reduce((a, b) => a + b, 0), 3);  // Sep 1 is older than 8 weeks
  assert.equal(stats([], today).topCause, null);
});

test("filterEntries by subject, cause and text", () => {
  const es = [mk({ question: "Ohm law" }, "2026-12-01", "1"), mk({ subject: "كيمياء", cause: "memory", question: "pH of HCl" }, "2026-12-01", "2")];
  assert.equal(filterEntries(es, { subject: "كيمياء" }).length, 1);
  assert.equal(filterEntries(es, { cause: "calc" })[0].id, "1");
  assert.equal(filterEntries(es, { text: "PH" })[0].id, "2");
  assert.equal(filterEntries(es, {}).length, 2);
});

test("export then import round-trips, skips duplicates and bad rows", () => {
  const es = [mk({}, "2026-12-01", "a"), mk({ question: "q2" }, "2026-12-02", "b")];
  const json = exportData(es);
  const r = importData(json, []);
  assert.equal(r.added, 2); assert.deepEqual(r.entries.map((e) => e.id), ["a", "b"]);
  const again = importData(json, es);
  assert.equal(again.added, 0); assert.equal(again.skipped, 2);
  const bad = JSON.stringify({ app: "mistake-notebook", entries: [{ id: "x" }, { ...es[0], id: "c", cause: "zzz" }] });
  assert.equal(importData(bad, []).skipped, 2);
  assert.throws(() => importData("not json"), /JSON/);
  assert.throws(() => importData(JSON.stringify({ app: "other", entries: [] })), /دفتر/);
});


test("reject inherited cause names and bound imported review stages", () => {
  const e = mk({}, "2026-12-01", "validation");
  const data = JSON.stringify({ app: "mistake-notebook", entries: [
    { ...e, id: "bad", cause: "toString" },
    { ...e, id: "stage", stage: -1 }
  ] });
  const r = importData(data);
  assert.equal(r.skipped, 1);
  assert.equal(r.entries[0].stage, 0);
  assert.throws(() => mk({ cause: "toString" }, "2026-12-01", "bad"));
});
