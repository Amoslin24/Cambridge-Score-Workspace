// Page selection stays in memory. An exam's historical SET never rewrites the roster.
export const examSet = (row) => row.setAtExam || "未记录";
export const inScope = (row, selection, key) =>
  (!selection.ids || selection.ids.has(row.id)) &&
  (!selection.set || examSet(row) === selection.set) &&
  (!selection.key || key(row) === selection.key);

const normalize = (s) =>
  String(s ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, "");
export function rosterMatches(
  students,
  membership,
  { text = "", cohort = "", classroom = "", level = "" },
) {
  const query = normalize(text);
  return students.filter(
    (s) =>
      (!membership || membership.has(s.id)) &&
      (!cohort || cohort === (s.setName || "未分配")) &&
      (!classroom || classroom === (s.className || "未分配")) &&
      (!level || level.has(s.id)) &&
      (!query ||
        [s.name, s.preferredName, s.externalStudentId, s.className].some((v) =>
          normalize(v).includes(query),
        )),
  );
}

const backupKey = (id) => "cambridge-download-log:" + id;
export function noteDownload(db) {
  try {
    window.localStorage.setItem(
      backupKey(db.workspaceId),
      JSON.stringify({ at: Date.now(), revision: db.revision ?? 0 }),
    );
    window.dispatchEvent(new Event("cambridge-backup"));
  } catch {
    /* optional status must never interrupt a file download */
  }
}
export function createDesk(React, { keyOf, levelName, History }) {
  const h = React.createElement;
  const button = (text, onClick, disabled = false, style = "secondary") =>
    h("button", { type: "button", onClick, disabled, className: style }, text);
  function Backup({ db }) {
    const [, refresh] = React.useReducer((n) => n + 1, 0);
    React.useEffect(() => {
      window.addEventListener("cambridge-backup", refresh);
      window.addEventListener("storage", refresh);
      return () => {
        window.removeEventListener("cambridge-backup", refresh);
        window.removeEventListener("storage", refresh);
      };
    }, []);
    let last;
    try {
      last = JSON.parse(window.localStorage.getItem(backupKey(db.workspaceId)));
    } catch {}
    const stamp =
      Number.isFinite(last?.at) &&
      new Date(last.at).toLocaleString("zh-CN", { hour12: false });
    return h(
      "small",
      { className: "desk-backup", role: "status" },
      "本机保存 · 不自动同步　",
      stamp
        ? "上次发起完整备份下载 " +
            stamp +
            (last.revision !== (db.revision ?? 0) ? " · 数据已更新" : "")
        : "尚无完整备份下载记录",
    );
  }
  function CatalogRow({
    event,
    title,
    focus,
    disabled,
    open,
    edit,
    analyze,
    download,
  }) {
    const [expanded, toggle] = React.useState(false);
    return h(
      "div",
      { className: "desk-event" },
      h(
        "div",
        { className: "workspace-event-row" },
        h("strong", null, title),
        h(
          "div",
          { className: "workspace-event-levels" },
          event.levels.map((g) =>
            h(
              "button",
              {
                key: g.id,
                type: "button",
                disabled,
                className: "secondary",
                "aria-current": focus.key === g.id ? "true" : undefined,
                onClick: () => open(g.id),
              },
              levelName(g.exam),
              h("small", null, g.studentCount + " 人"),
            ),
          ),
          h(
            "button",
            {
              type: "button",
              className: "desk-more",
              disabled,
              "aria-label": title + " 更多操作",
              "aria-expanded": expanded,
              onClick: () => toggle(!expanded),
            },
            expanded ? "收起" : "更多 ⋯",
          ),
        ),
      ),
      expanded &&
        h(
          "div",
          { className: "desk-actions" },
          event.levels.map((g) =>
            h(
              "div",
              { key: g.id },
              h(
                "strong",
                null,
                levelName(g.exam) + " · " + g.studentCount + " 人",
              ),
              button("编辑考试信息", () => edit(g.id), disabled),
              button("看班级", () => analyze(g.id), disabled),
              button(
                "导出成绩",
                () => download(g.rows),
                disabled,
                "text-button",
              ),
            ),
          ),
        ),
    );
  }
  function Directory({
    students,
    attempts,
    focus,
    clear,
    busy,
    download,
    onDetail,
    open,
    edit,
    resume,
  }) {
    const [text, search] = React.useState(""),
      [cohort, setCohort] = React.useState(""),
      [classroom, setClass] = React.useState(""),
      [level, setLevel] = React.useState(""),
      [id, choose] = React.useState("");
    const list = React.useRef(null);
    const limited = focus.key || focus.set;
    const scoped = limited
      ? attempts.filter((a) => inScope(a, focus, keyOf))
      : attempts;
    const members = limited ? new Set(scoped.map((a) => a.studentId)) : null;
    const filtered = rosterMatches(students, members, {
      text,
      cohort,
      classroom,
      level:
        level &&
        new Set(scoped.filter((a) => a.exam === level).map((a) => a.studentId)),
    });
    const current = filtered.find((s) => s.id === id) || filtered[0];
    const target = scoped.find((a) => a.studentId === current?.id && focus.key);
    const byStudent = attempts.filter((a) => a.studentId === current?.id);
    const reset = () => {
      search("");
      setCohort("");
      setClass("");
      setLevel("");
      choose("");
      clear();
    };
    function picker(name, items, value, set, format = (x) => x) {
      return h(
        "select",
        { "aria-label": name, value, onChange: (e) => set(e.target.value) },
        h("option", { value: "" }, name),
        [...new Set(items)]
          .sort()
          .map((s) => h("option", { key: s, value: s }, format(s))),
      );
    }
    function navigate(e) {
      if (
        !["ArrowDown", "ArrowUp"].includes(e.key) ||
        !current ||
        e.isComposing
      )
        return;
      e.preventDefault();
      const next = Math.max(
        0,
        Math.min(
          filtered.length - 1,
          filtered.indexOf(current) + (e.key === "ArrowDown" ? 1 : -1),
        ),
      );
      choose(filtered[next].id);
      const row = list.current.children[next];
      row?.scrollIntoView?.({ block: "nearest" });
      if (e.target.tagName === "BUTTON") row?.focus();
    }
    return h(
      "section",
      { className: "desk-directory", "aria-label": "学生名单和档案" },
      h(
        "div",
        { className: "desk-filters" },
        h("input", {
          type: "search",
          value: text,
          placeholder: "搜索姓名、常用名、学号或行政班",
          "aria-label": "搜索学生",
          onChange: (e) => search(e.target.value),
          onKeyDown: navigate,
        }),
        picker(
          "当前 SET",
          students.map((s) => s.setName || "未分配"),
          cohort,
          setCohort,
        ),
        picker(
          "行政班",
          students.map((s) => s.className || "未分配"),
          classroom,
          setClass,
        ),
        !focus.key &&
          picker(
            "考试级别",
            scoped.map((a) => a.exam),
            level,
            setLevel,
            levelName,
          ),
        button("清除筛选", reset, false, "text-button"),
        button("下载名单", () => download(filtered), busy || !filtered.length),
      ),
      h(
        "div",
        { className: "desk-split" },
        h(
          "aside",
          { className: "desk-names" },
          h("div", { role: "status" }, "学生名单 · " + filtered.length + " 人"),
          h(
            "div",
            { ref: list, onKeyDown: navigate },
            filtered.map((s) =>
              h(
                "button",
                {
                  type: "button",
                  key: s.id,
                  "aria-pressed": s === current,
                  onClick: () => choose(s.id),
                },
                h("strong", null, s.name),
                h(
                  "small",
                  null,
                  [s.setName, s.className, s.externalStudentId]
                    .filter(Boolean)
                    .join(" · "),
                ),
              ),
            ),
          ),
        ),
        !current
          ? h(
              "div",
              { className: "empty" },
              "未找到学生。请修改搜索内容或清除筛选。",
            )
          : h(
              "div",
              { className: "desk-file", key: current.id },
              h(
                "div",
                { className: "desk-file-head" },
                h(
                  "div",
                  null,
                  h("h2", null, current.name),
                  h(
                    "small",
                    null,
                    [
                      "当前 SET " + (current.setName || "未分配"),
                      current.className,
                      byStudent.length + " 次记录",
                    ]
                      .filter(Boolean)
                      .join(" · "),
                  ),
                ),
                button("打开完整档案", () => open(current), busy, "primary"),
                edit && button("编辑资料", () => edit(current), busy),
              ),
              byStudent.length
                ? h(History, {
                    student: current,
                    students,
                    attempts: byStudent,
                    allAttempts: attempts,
                    initialRow: target,
                    onDetail,
                    onEdit: resume
                      ? (row) => {
                          open(current);
                          resume(current, row);
                        }
                      : null,
                  })
                : h(
                    "p",
                    { className: "empty" },
                    "暂无成绩，可打开完整档案录入。",
                  ),
            ),
      ),
    );
  }
  return { Directory, Backup, CatalogRow };
}
