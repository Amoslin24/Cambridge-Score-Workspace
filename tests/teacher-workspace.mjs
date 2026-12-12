// Run with Node 24 and jsdom 31. Uses an isolated DOM, never an existing browser profile.
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";

import { setTimeout as wait } from "node:timers/promises";
const { window } = new JSDOM(
  '<!doctype html><html lang="zh-CN"><body><div id="root"></div></body></html>',
  { url: "https://workspace.test/", pretendToBeVisual: true },
);
for (const k of [
  "window",
  "document",
  "navigator",
  "localStorage",
  "HTMLElement",
  "MutationObserver",
  "Event",
  "Node",
  "Element",
  "HTMLInputElement",
  "HTMLSelectElement",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "getComputedStyle",
  "location",
  "CustomEvent",
  "DOMParser",
  "FileReader",
  "Blob",
  "Text",
  "SVGElement",
])
  if (window[k])
    Object.defineProperty(globalThis, k, {
      value: window[k],
      configurable: true,
    });
window.scrollTo = () => {};
window.HTMLElement.prototype.scrollIntoView = () => {};
window.HTMLElement.prototype.getClientRects = () => [{}];
const errors = [];
window.addEventListener("error", (e) => errors.push(e.message));
const students = Array.from({ length: 30 }, (_, i) => ({
  id: "s" + i,
  name: "示例学生 " + (i + 1),
  externalStudentId: "00" + i,
  preferredName: "Reader" + i,
  className: "Y040" + ((i % 3) + 1),
  grade: "Y4",
  setName: i === 0 ? "A3" : i < 16 ? "A1" : "B1",
}));
const exams = ["alpha", "beta", "other"].map((id, i) => ({
  id,
  exam: i === 2 ? "Movers" : "Flyers",
  date: i === 2 ? "2026-11-03" : "2026-11-02",
  kind: "practice",
  source: "",
}));
const attempts = students.map((s, i) => {
  const e = exams[i < 16 ? 0 : i < 19 ? 1 : 2];
  return {
    ...e,
    id: "r" + i,
    studentId: s.id,
    examId: e.id,
    gradeAtExam: s.grade,
    classAtExam: s.className,
    setAtExam: i < 16 ? "A1" : "B1",
    status: "recorded",
    recordMeta: { category: "mock" },
    scores: {
      yle_paper_parts_2024: 1,
      y24_readingWriting_p1: i % 6,
      y24_readingWriting_p2: i % 5,
      y24_listening_p1: 4,
    },
  };
});
for (let i = 0; i < 2; i++) {
  const paper = {
    id: "pet" + i,
    exam: "B1",
    kind: "practice",
    date: "2026-10-05",
    source: "Paper " + (i + 1),
  };
  exams.push(paper);
  for (let j = i * 16; j < (i ? 19 : 16); j++)
    attempts.push({
      ...attempts[j],
      ...paper,
      examId: paper.id,
      id: "pet-attempt" + j,
      scores: { r_p1: j % 6, r_p2: 3, r_p3: 3, r_p4: 3, r_p5: 4, r_p6: 3 },
    });
}
const db = {
  workspaceId: "test",
  revision: 1,
  schemaVersion: 1,
  students,
  exams,
  attempts,
};
const storage = "cambridge-local-v1";
localStorage.setItem(storage, JSON.stringify(db));
const find = (q, root = document) => root.querySelector(q),
  all = (q, root = document) => [...root.querySelectorAll(q)];
const settle = async () => {
  await wait(75);
  assert.deepEqual(errors, []);
};
const click = async (el) => {
  assert(el, "control missing");
  assert(!el.disabled, "control disabled");
  el.click();
  await settle();
};
const action = (name, root = document) =>
  all("button", root).find((b) => b.textContent.trim() === name);
const nav = (name) =>
  click(all("nav button").find((b) => b.textContent.includes(name)));
const select = async (s, text) => {
  const option = [...s.options].find((o) => o.textContent === text);
  assert(option, text);
  s.value = option.value;
  s.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
};
const type = async (s, text) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(
    s,
    text,
  );
  s.dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
};
await import("../assets/workspace-analysis-roster-20261125.js");
await wait(220);
try {
  await settle();

  const setPicker = () => find('[aria-label="考试场次 SET"]');
  await select(setPicker(), "A1");
  const level = find(".workspace-event-levels button");
  assert.match(level.textContent, /Flyers16 人/);
  await click(level);
  await click(find(".modal .close"));
  await nav("看班级");
  assert.match(
    find(".desk-summary").textContent,
    /本场 16 人 · 当前统计 16 人/,
  );
  assert.match(find(".cp-scope summary").textContent, /A1/);
  assert.equal(all(".desk-matrix tbody tr").length, 16);
  assert(
    find(".cp-bars").compareDocumentPosition(find(".cp-queue")) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  );

  await nav("看学生");
  assert.equal(all(".desk-names button").length, 16);
  assert.match(find(".desk-file-head").textContent, /当前 SET A3/);

  const search = find('[aria-label="搜索学生"]');
  await type(search, "005");
  assert.equal(all(".desk-names button").length, 1);
  await type(search, "reader12");
  assert.match(find(".desk-file h2").textContent, /学生 13$/);
  await type(search, "示例学生");
  search.dispatchEvent(
    new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
  );
  await settle();
  assert.match(find(".desk-file h2").textContent, /学生 2$/);
  let printed;
  window.print = () => {
    printed = find("#desk-print").textContent;
    window.dispatchEvent(new Event("afterprint"));
  };
  await click(action("打印家长报告 / PDF"));
  assert(printed.includes("示例学生 2") && !printed.includes("示例学生 3"));
  assert(!find("#desk-print"));
  await click(action("打开完整档案"));
  await click(find('[aria-label="关闭学生档案"]'));
  await nav("录成绩");
  assert.equal(setPicker().value, "A1");
  await click(find(".desk-more"));
  await click(action("编辑考试信息", find(".desk-actions")));
  assert(find(".modal select").disabled);
  assert.match(find(".desk-impact").textContent, /16 人/);
  await select(all(".modal select").at(-1), "期中考试");
  await click(action("预览"));
  assert.match(find(".modal").textContent, /影响 16 位学生/);
  assert.deepEqual(JSON.parse(localStorage.getItem(storage)), db);
  await click(action("保存修改"));
  const saved = JSON.parse(localStorage.getItem(storage));
  assert.equal(
    saved.attempts.filter((a) => a.recordMeta.category === "midterm").length,
    16,
  );
  assert.equal(
    saved.attempts.filter((a) => a.recordMeta.category === "mock").length,
    33,
  );
  for (const a of saved.attempts)
    assert.deepEqual(a.scores, attempts.find((r) => r.id === a.id).scores);
  assert(localStorage.getItem("cambridge-assessment-merge-backup-v1:test"));
  await nav("看班级");
  assert.match(find(".desk-focus").textContent, /期中考试/);
  assert.equal(all(".desk-matrix tbody tr").length, 16);
  await nav("录成绩");
  await click(action("清除选择"));
  assert.equal(setPicker().value, "");
  const petRow = all(".desk-event").find((row) =>
    row.textContent.includes("PET"),
  );
  await click(find(".desk-more", petRow));
  await click(action("看班级", petRow));
  assert.match(
    find(".desk-summary").textContent,
    /本场 19 人 · 当前统计 16 人/,
  );
  const paperSelect = all(".cp-class-controls select").at(-1);
  assert.equal(paperSelect.options.length, 2);
  assert.match(paperSelect.options[1].textContent, /Paper 2/);
  await select(paperSelect, paperSelect.options[1].textContent);
  assert.match(find(".desk-summary").textContent, /当前统计 3 人/);
  await nav("看学生");
  assert.equal(all(".desk-names button").length, 3);
  assert.equal(
    find(".cp-student select").selectedOptions[0].textContent,
    "PET",
  );
  const card = find(".desk-scores");
  assert.equal(all(".desk-score-title",card).length,1);
  assert.match(card.textContent,/估算分/);
  assert.doesNotMatch(card.textContent,/\d+\.\d{2}|≈/);
  assert.match(card.querySelector("strong").textContent,/^\d{2,3}(?:\.\d)?$/);
  await nav("看班级");
  assert.match(find(".desk-summary").textContent, /当前统计 3 人/);
  await nav("看学生");
  await click(action("清除筛选"));
  assert.equal(all(".desk-names button").length, 30);
  await type(find('[aria-label="搜索学生"]'), "unmatched");
  assert.equal(all(".desk-names button").length, 0);
  assert(!find(".desk-file"));
  await nav("录成绩");
  await select(setPicker(), "A1");
  await click(find(".desk-more"));
  await click(action("编辑考试信息", find(".desk-actions")));
  await type(find(".modal input[type=date]"), "2026-11-04");
  await click(action("预览"));
  await click(action("保存修改"));
  const afterDate = JSON.parse(localStorage.getItem(storage));
  assert.equal(
    afterDate.attempts.filter((a) => a.date === "2026-11-04").length,
    16,
  );
  assert.equal(
    afterDate.attempts.filter((a) => a.date === "2026-11-02").length,
    3,
  );
  await click(find(".workspace-event-levels button"));
  const field = all(".modal input").find((el) =>
    el.getAttribute("aria-label")?.includes("Part 1"),
  );
  assert(field);
  const firstValue = field.value;
  await type(field, firstValue === "3" ? "4" : "3");
  await click(action("保存成绩"));
  const updated = JSON.parse(localStorage.getItem(storage));
  assert.equal(updated.revision, afterDate.revision + 1);
  assert.equal(
    updated.attempts.filter(
      (row) =>
        JSON.stringify(row.scores) !==
        JSON.stringify(afterDate.attempts.find((x) => x.id === row.id).scores),
    ).length,
    1,
  );
  if (find(".modal .close")) await click(find(".modal .close"));
  await click(find(".workspace-event-levels button"));
  assert.equal(
    all(".modal input").find((el) =>
      el.getAttribute("aria-label")?.includes("Part 1"),
    ).value,
    firstValue === "3" ? "4" : "3",
  );
  await click(find(".modal .close"));
  let download = "";
  URL.createObjectURL = () => "blob:https://workspace.test/test";
  URL.revokeObjectURL = () => {};
  window.HTMLAnchorElement.prototype.click = function () {
    download = this.download;
  };
  await click(action("备份 / 导出"));
  await click(action("下载完整备份"));
  assert.match(download, /^cambridge-backup-/);
  await click(find('[aria-label="关闭数据管理"]'));
  assert.match(find(".desk-backup").textContent, /上次发起完整备份下载/);
  assert.deepEqual(JSON.parse(localStorage.getItem(storage)), updated);
  console.log("PASS backup download request and timestamp");
  console.log("PASS date edit, one score change, reopen persisted grade");
  console.log(
    "PASS PET paper isolation, return to class, clear selection, empty results",
  );
  console.log(
    "PASS scoped navigation, search, keyboard, report isolation, assessment edit, backup and preserved scores",
  );
} catch (e) {
  console.error(errors, document.body.textContent.slice(0, 800));
  throw e;
} finally {
  window.close();
}
