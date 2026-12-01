(function () {
  "use strict";

  /* ---------- 标签切换 ---------- */
  const tabs = Array.from(document.querySelectorAll(".tab"));
  const panels = Array.from(document.querySelectorAll(".panel"));

  function activatePanel(panelId) {
    tabs.forEach((tab) => {
      const on = tab.dataset.panel === panelId;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-selected", String(on));
    });
    panels.forEach((panel) => {
      const on = panel.id === panelId;
      panel.classList.toggle("is-active", on);
      panel.hidden = !on;
    });
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => activatePanel(tab.dataset.panel));
  });

  /* ---------- 待办清单 ---------- */
  const STORAGE_KEY = "lightkit.todos.v1";
  const todoForm = document.getElementById("todo-form");
  const todoInput = document.getElementById("todo-input");
  const todoList = document.getElementById("todo-list");
  const todoEmpty = document.getElementById("todo-empty");
  const countAll = document.getElementById("count-all");
  const countActive = document.getElementById("count-active");
  const countDone = document.getElementById("count-done");
  const filterButtons = Array.from(document.querySelectorAll(".chip"));
  const clearDoneBtn = document.getElementById("clear-done");

  let todos = loadTodos();
  let filter = "all";

  function loadTodos() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      return [];
    }
  }

  function saveTodos() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
    } catch (err) {
      /* 隐私模式等场景下写入失败时保持页面可用 */
    }
  }

  function renderTodos() {
    const total = todos.length;
    const done = todos.filter((t) => t.done).length;
    countAll.textContent = String(total);
    countActive.textContent = String(total - done);
    countDone.textContent = String(done);

    const visible = todos.filter((t) => {
      if (filter === "active") return !t.done;
      if (filter === "done") return t.done;
      return true;
    });

    todoList.textContent = "";
    visible.forEach((todo) => {
      const li = document.createElement("li");
      li.className = "todo-item" + (todo.done ? " is-done" : "");

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = todo.done;
      checkbox.setAttribute("aria-label", "标记完成");
      checkbox.addEventListener("change", () => {
        todo.done = checkbox.checked;
        saveTodos();
        renderTodos();
      });

      const text = document.createElement("span");
      text.className = "todo-text";
      text.textContent = todo.text;

      const del = document.createElement("button");
      del.type = "button";
      del.className = "todo-del";
      del.textContent = "×";
      del.setAttribute("aria-label", "删除该待办");
      del.addEventListener("click", () => {
        todos = todos.filter((t) => t.id !== todo.id);
        saveTodos();
        renderTodos();
      });

      li.append(checkbox, text, del);
      todoList.appendChild(li);
    });

    todoEmpty.hidden = visible.length > 0;
    if (visible.length === 0) {
      todoEmpty.textContent =
        total === 0 ? "还没有待办事项，先添加一条吧。" : "当前筛选下没有事项。";
    }

    filterButtons.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.filter === filter);
    });
  }

  todoForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = todoInput.value.trim();
    if (!text) return;
    todos.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text, done: false });
    todoInput.value = "";
    saveTodos();
    renderTodos();
    todoInput.focus();
  });

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      filter = btn.dataset.filter;
      renderTodos();
    });
  });

  clearDoneBtn.addEventListener("click", () => {
    todos = todos.filter((t) => !t.done);
    saveTodos();
    renderTodos();
  });

  renderTodos();

  /* ---------- 单位换算 ---------- */
  const CATEGORIES = {
    length: {
      base: "米",
      units: {
        米: 1,
        千米: 1000,
        厘米: 0.01,
        毫米: 0.001,
        英寸: 0.0254,
        英尺: 0.3048,
        码: 0.9144,
        英里: 1609.344,
        里: 500,
        尺: 1 / 3
      }
    },
    weight: {
      base: "千克",
      units: {
        千克: 1,
        克: 0.001,
        毫克: 0.000001,
        吨: 1000,
        斤: 0.5,
        磅: 0.45359237,
        盎司: 0.028349523125
      }
    },
    temperature: {
      base: "摄氏度",
      units: {
        摄氏度: { toBase: (v) => v, fromBase: (v) => v },
        华氏度: { toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 },
        开尔文: { toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 }
      }
    }
  };

  const unitCategory = document.getElementById("unit-category");
  const unitValue = document.getElementById("unit-value");
  const unitFrom = document.getElementById("unit-from");
  const unitTo = document.getElementById("unit-to");
  const unitResult = document.getElementById("unit-result");
  const unitResultUnit = document.getElementById("unit-result-unit");
  const unitSwap = document.getElementById("unit-swap");

  function fillSelect(select, names, selected) {
    select.textContent = "";
    names.forEach((name) => {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      if (name === selected) option.selected = true;
      select.appendChild(option);
    });
  }

  function initUnitCategory() {
    const key = unitCategory.value;
    const names = Object.keys(CATEGORIES[key].units);
    fillSelect(unitFrom, names, names[0]);
    fillSelect(unitTo, names, names[1] || names[0]);
    convertUnits();
  }

  function formatNumber(value) {
    if (!Number.isFinite(value)) return "—";
    const abs = Math.abs(value);
    if (abs !== 0 && (abs >= 1e12 || abs < 1e-6)) {
      return value.toExponential(6).replace(/\.?0+e/, "e");
    }
    return String(Number(value.toPrecision(10)));
  }

  function convertUnits() {
    const key = unitCategory.value;
    const config = CATEGORIES[key];
    const raw = parseFloat(unitValue.value);
    if (!Number.isFinite(raw)) {
      unitResult.textContent = "—";
      unitResultUnit.textContent = "";
      return;
    }

    const from = config.units[unitFrom.value];
    const to = config.units[unitTo.value];
    let output;

    if (key === "temperature") {
      output = to.fromBase(from.toBase(raw));
    } else {
      output = (raw * from) / to;
    }

    unitResult.textContent = formatNumber(output);
    unitResultUnit.textContent = unitTo.value;
  }

  unitCategory.addEventListener("change", initUnitCategory);
  unitValue.addEventListener("input", convertUnits);
  unitFrom.addEventListener("change", convertUnits);
  unitTo.addEventListener("change", convertUnits);
  unitSwap.addEventListener("click", () => {
    const a = unitFrom.value;
    unitFrom.value = unitTo.value;
    unitTo.value = a;
    convertUnits();
  });

  initUnitCategory();

  /* ---------- 时间戳转换 ---------- */
  const tsInput = document.getElementById("ts-input");
  const tsDateOut = document.getElementById("ts-date-out");
  const tsNowBtn = document.getElementById("ts-now");
  const dtInput = document.getElementById("dt-input");
  const dtTsOut = document.getElementById("dt-ts-out");
  const pad = (n) => String(n).padStart(2, "0");

  function formatLocalDate(date) {
    const offset = -date.getTimezoneOffset();
    const sign = offset >= 0 ? "+" : "-";
    const offsetText = "UTC" + sign + pad(Math.floor(Math.abs(offset) / 60)) + ":" + pad(Math.abs(offset) % 60);
    return (
      date.getFullYear() +
      "-" + pad(date.getMonth() + 1) +
      "-" + pad(date.getDate()) +
      " " + pad(date.getHours()) +
      ":" + pad(date.getMinutes()) +
      ":" + pad(date.getSeconds()) +
      "  (" + offsetText + ")"
    );
  }

  function parseTimestamp(text) {
    const trimmed = text.trim();
    if (!/^\d{1,13}$/.test(trimmed)) return null;
    const num = Number(trimmed);
    const ms = trimmed.length > 10 ? num : num * 1000;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function renderTimestamp() {
    const date = parseTimestamp(tsInput.value);
    tsDateOut.textContent = date ? formatLocalDate(date) : "—";
  }

  function renderTimestampFromDate() {
    if (!dtInput.value) {
      dtTsOut.textContent = "—";
      return;
    }
    const date = new Date(dtInput.value);
    if (Number.isNaN(date.getTime())) {
      dtTsOut.textContent = "—";
      return;
    }
    const seconds = Math.floor(date.getTime() / 1000);
    dtTsOut.textContent = seconds + " 秒 · " + date.getTime() + " 毫秒";
  }

  function fillNow() {
    const now = new Date();
    tsInput.value = String(Math.floor(now.getTime() / 1000));
    dtInput.value =
      now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate()) +
      "T" + pad(now.getHours()) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds());
    renderTimestamp();
    renderTimestampFromDate();
  }

  tsInput.addEventListener("input", renderTimestamp);
  dtInput.addEventListener("input", renderTimestampFromDate);
  tsNowBtn.addEventListener("click", fillNow);

  fillNow();

  /* ---------- 问题记录 ---------- */
  const ENVIRONMENTS = [
    { key: "dcc",     label: "DCC 测试环境" },
    { key: "qc",      label: "质检测试环境" },
    { key: "preqc",   label: "质检预发布环境" },
    { key: "rel11",   label: "11 位测试环境" }
  ];
  const ISSUES_KEY = "lightkit.issues.v1";
  const ACTIVE_ENV_KEY = "lightkit.activeEnv.v1";

  const PRIORITY_LABEL = { high: "高", medium: "中", low: "低" };
  const STATUS_LABEL = { pending: "待处理", processing: "处理中", resolved: "已解决" };

  const envTabs = document.getElementById("env-tabs");
  const issueList = document.getElementById("issue-list");
  const issueEmpty = document.getElementById("issue-empty");
  const issueForm = document.getElementById("issue-form");
  const issueTitle = document.getElementById("issue-title");
  const issueDesc = document.getElementById("issue-desc");
  const issuePriority = document.getElementById("issue-priority");
  const issueStatus = document.getElementById("issue-status");
  const issueReporter = document.getElementById("issue-reporter");
  const cancelIssueBtn = document.getElementById("cancel-issue");
  const addIssueDetails = document.getElementById("add-issue-details");
  const issueSearch = document.getElementById("issue-search");
  const issueStatusFilter = document.getElementById("issue-status-filter");
  const issuePriorityFilter = document.getElementById("issue-priority-filter");
  const exportBtn = document.getElementById("export-issues");
  const clearEnvBtn = document.getElementById("clear-env-issues");

  let issues = loadIssues();
  let activeEnv = loadActiveEnv();

  function loadIssues() {
    try {
      const raw = localStorage.getItem(ISSUES_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      ENVIRONMENTS.forEach((e) => {
        if (!Array.isArray(parsed[e.key])) parsed[e.key] = [];
      });
      return parsed;
    } catch (err) {
      const fresh = {};
      ENVIRONMENTS.forEach((e) => (fresh[e.key] = []));
      return fresh;
    }
  }

  function saveIssues() {
    try {
      localStorage.setItem(ISSUES_KEY, JSON.stringify(issues));
    } catch (err) { /* 忽略 */ }
  }

  function loadActiveEnv() {
    const saved = localStorage.getItem(ACTIVE_ENV_KEY);
    if (saved && ENVIRONMENTS.some((e) => e.key === saved)) return saved;
    return ENVIRONMENTS[0].key;
  }

  function saveActiveEnv() {
    try {
      localStorage.setItem(ACTIVE_ENV_KEY, activeEnv);
    } catch (err) { /* 忽略 */ }
  }

  function formatTime(ts) {
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, "0");
    return (
      d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
      " " + pad(d.getHours()) + ":" + pad(d.getMinutes())
    );
  }

  function renderEnvTabs() {
    envTabs.textContent = "";
    ENVIRONMENTS.forEach((env) => {
      const btn = document.createElement("button");
      btn.className = "env-tab" + (env.key === activeEnv ? " is-active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(env.key === activeEnv));
      btn.dataset.env = env.key;

      const count = issues[env.key].length;
      btn.innerHTML = env.label + '<span class="env-count">' + count + "</span>";

      btn.addEventListener("click", () => {
        activeEnv = env.key;
        saveActiveEnv();
        renderEnvTabs();
        renderIssues();
      });
      envTabs.appendChild(btn);
    });
  }

  function renderIssues() {
    const keyword = issueSearch.value.trim().toLowerCase();
    const statusF = issueStatusFilter.value;
    const priorityF = issuePriorityFilter.value;

    // 有搜索/筛选时跨所有环境搜；否则只看当前环境
    let pool;
    if (keyword || statusF !== "all" || priorityF !== "all") {
      pool = ENVIRONMENTS.flatMap((e) => (issues[e.key] || []).map((i) => ({ ...i, _fromEnv: e.key })));
    } else {
      pool = (issues[activeEnv] || []).map((i) => ({ ...i, _fromEnv: activeEnv }));
    }

    let visible = pool;

    if (keyword) {
      visible = visible.filter((it) => {
        const hay = (it.title + " " + (it.desc || "") + " " + (it.reporter || "")).toLowerCase();
        return hay.includes(keyword);
      });
    }
    if (statusF !== "all") visible = visible.filter((it) => it.status === statusF);
    if (priorityF !== "all") visible = visible.filter((it) => it.priority === priorityF);

    // 新的在前
    visible.sort((a, b) => b.createdAt - a.createdAt);

    issueList.textContent = "";
    visible.forEach((issue) => {
      const li = document.createElement("li");
      li.className = "issue-card";

      const head = document.createElement("div");
      head.className = "issue-head";

      const titleEl = document.createElement("div");
      titleEl.className = "issue-title";
      titleEl.textContent = issue.title;
      head.appendChild(titleEl);

      li.appendChild(head);

      // meta
      const meta = document.createElement("div");
      meta.className = "issue-meta";

      const priTag = document.createElement("span");
      priTag.className = "issue-tag priority-" + issue.priority;
      priTag.textContent = "优先级：" + PRIORITY_LABEL[issue.priority];
      meta.appendChild(priTag);

      const statusTag = document.createElement("span");
      statusTag.className = "issue-tag status-" + issue.status;
      statusTag.textContent = STATUS_LABEL[issue.status];
      meta.appendChild(statusTag);

      const time = document.createElement("span");
      time.className = "issue-info";
      time.textContent = formatTime(issue.createdAt);
      meta.appendChild(time);

      if (issue.reporter) {
        const rep = document.createElement("span");
        rep.className = "issue-info";
        rep.textContent = "· " + issue.reporter;
        meta.appendChild(rep);
      }

      li.appendChild(meta);

      // desc
      if (issue.desc) {
        const desc = document.createElement("div");
        desc.className = "issue-desc";
        desc.textContent = issue.desc;
        li.appendChild(desc);
      }

      // inline actions
      const actions = document.createElement("div");
      actions.className = "issue-actions";

      const statusSel = document.createElement("select");
      statusSel.title = "切换状态";
      Object.keys(STATUS_LABEL).forEach((k) => {
        const opt = document.createElement("option");
        opt.value = k;
        opt.textContent = STATUS_LABEL[k];
        if (k === issue.status) opt.selected = true;
        statusSel.appendChild(opt);
      });
      statusSel.addEventListener("change", () => {
        issue.status = statusSel.value;
        saveIssues();
        renderIssues();
        renderEnvTabs();
      });
      actions.appendChild(statusSel);

      const priSel = document.createElement("select");
      priSel.title = "切换优先级";
      Object.keys(PRIORITY_LABEL).forEach((k) => {
        const opt = document.createElement("option");
        opt.value = k;
        opt.textContent = PRIORITY_LABEL[k];
        if (k === issue.priority) opt.selected = true;
        priSel.appendChild(opt);
      });
      priSel.addEventListener("change", () => {
        issue.priority = priSel.value;
        saveIssues();
        renderIssues();
      });
      actions.appendChild(priSel);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "issue-delete";
      delBtn.textContent = "删除";
      delBtn.addEventListener("click", () => {
        if (!confirm('确定删除问题「' + issue.title + '」吗？')) return;
        issues[activeEnv] = issues[activeEnv].filter((i) => i.id !== issue.id);
        saveIssues();
        renderIssues();
        renderEnvTabs();
      });
      actions.appendChild(delBtn);

      li.appendChild(actions);
      issueList.appendChild(li);
    });

    issueEmpty.hidden = visible.length > 0;
    if (visible.length === 0) {
      const allCount = issues[activeEnv].length;
      issueEmpty.textContent =
        allCount === 0 ? "当前环境下还没有问题，上面「+ 新增问题」记录第一条吧。" : "没有匹配的问题，试试清空筛选条件。";
    }
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  issueForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = issueTitle.value.trim();
    if (!title) return;

    const issue = {
      id: generateId(),
      title: title,
      desc: issueDesc.value.trim(),
      priority: issuePriority.value,
      status: issueStatus.value,
      reporter: issueReporter.value.trim(),
      createdAt: Date.now()
    };

    issues[activeEnv].push(issue);
    saveIssues();

    issueForm.reset();
    issuePriority.value = "medium";
    issueStatus.value = "pending";
    addIssueDetails.open = false;

    renderIssues();
    renderEnvTabs();
  });

  cancelIssueBtn.addEventListener("click", () => {
    issueForm.reset();
    issuePriority.value = "medium";
    issueStatus.value = "pending";
    addIssueDetails.open = false;
  });

  issueSearch.addEventListener("input", renderIssues);
  issueStatusFilter.addEventListener("change", renderIssues);
  issuePriorityFilter.addEventListener("change", renderIssues);

  exportBtn.addEventListener("click", () => {
    const data = {
      exportedAt: new Date().toISOString(),
      environments: ENVIRONMENTS.map((e) => ({
        key: e.key,
        label: e.label,
        issues: issues[e.key] || []
      }))
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lightkit-issues-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  clearEnvBtn.addEventListener("click", () => {
    const envLabel = ENVIRONMENTS.find((e) => e.key === activeEnv).label;
    if (confirm('确定清空「' + envLabel + '」下所有问题吗？此操作不可恢复。')) {
      issues[activeEnv] = [];
      saveIssues();
      renderIssues();
      renderEnvTabs();
    }
  });

  renderEnvTabs();
  renderIssues();

  /* ---------- 发版记录 ---------- */
  const PLATFORMS = [
    { key: "qc",       label: "质检平台" },
    { key: "dcc",      label: "DCC 平台" },
    { key: "rel11",    label: "11 位平台" },
    { key: "overseas", label: "出海" },
    { key: "other",    label: "其他" }
  ];
  const RELEASES_KEY = "lightkit.releases.v1";
  const ACTIVE_PLATFORM_KEY = "lightkit.activePlatform.v1";

  // 质检平台的模块分类
  const QC_MODULES = [
    "vi-as",
    "vi-merge",
    "vi-media",
    "vi-billcenter",
    "offline-merge",
    "vi-mstream",
    "vi-pusher",
    "vi-strategy",
    "vi-cdn"
  ];

  const RELEASE_STATUS_LABEL = {
    running: "发版中",
    success: "成功",
    failed: "失败",
    rollback: "已回滚",
    unknown: "未标注"
  };

  const releaseEnvTabs = document.getElementById("release-env-tabs");
  const releaseList = document.getElementById("release-list");
  const releaseEmpty = document.getElementById("release-empty");
  const releaseForm = document.getElementById("release-form");
  const releaseVersion = document.getElementById("release-version");
  const releaseDesc = document.getElementById("release-desc");
  const releaseStatus = document.getElementById("release-status");
  const releasePublisher = document.getElementById("release-publisher");
  const releaseTime = document.getElementById("release-time");
  const releasePlatform = document.getElementById("release-platform");
  const cancelReleaseBtn = document.getElementById("cancel-release");
  const addReleaseDetails = document.getElementById("add-release-details");
  const releaseSearch = document.getElementById("release-search");
  const releaseStatusFilter = document.getElementById("release-status-filter");
  const releaseModuleField = document.getElementById("release-module-field");
  const releaseModule = document.getElementById("release-module");
  const releaseModuleFilter = document.getElementById("release-module-filter");
  const releaseDateFrom = document.getElementById("release-date-from");
  const releaseDateTo = document.getElementById("release-date-to");
  const releaseDateHint = document.getElementById("release-date-hint");
  const exportReleasesBtn = document.getElementById("export-releases");
  const clearPlatformBtn = document.getElementById("clear-platform-releases");

  let releases = loadReleases();
  let activePlatform = loadActivePlatform();

  // Excel 历史数据一次性合并；已合并过则不再重复写入，避免删掉的记录被复活
  const SEED_FLAG_KEY = "lightkit.seed.xlsx.v4";

  function applyReleaseSeed() {
    try {
      if (localStorage.getItem(SEED_FLAG_KEY) === "1") return;
    } catch (err) {
      return;
    }
    const seed = window.LIGHTKIT_RELEASE_SEED;
    if (!seed) return;

    // 清除旧版种子记录，按最新归类规则全量重建（手动新增的记录不受影响）
    PLATFORMS.forEach((p) => {
      releases[p.key] = (releases[p.key] || []).filter((r) => !/^xlsx-r/.test(r.id || ""));
    });
    PLATFORMS.forEach((p) => {
      (seed[p.key] || []).forEach((item) => {
        releases[p.key].push(item);
      });
    });
    saveReleases();
    try {
      localStorage.setItem(SEED_FLAG_KEY, "1");
    } catch (err) { /* 忽略 */ }
  }

  applyReleaseSeed();

  function loadReleases() {
    try {
      const raw = localStorage.getItem(RELEASES_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      PLATFORMS.forEach((p) => {
        if (!Array.isArray(parsed[p.key])) parsed[p.key] = [];
      });
      return parsed;
    } catch (err) {
      const fresh = {};
      PLATFORMS.forEach((p) => (fresh[p.key] = []));
      return fresh;
    }
  }

  function saveReleases() {
    try {
      localStorage.setItem(RELEASES_KEY, JSON.stringify(releases));
    } catch (err) { /* 忽略 */ }
  }

  function loadActivePlatform() {
    const saved = localStorage.getItem(ACTIVE_PLATFORM_KEY);
    if (saved && PLATFORMS.some((p) => p.key === saved)) return saved;
    return PLATFORMS[0].key;
  }

  function saveActivePlatform() {
    try {
      localStorage.setItem(ACTIVE_PLATFORM_KEY, activePlatform);
    } catch (err) { /* 忽略 */ }
  }

  function platformLabel(key) {
    const p = PLATFORMS.find((x) => x.key === key);
    return p ? p.label : key;
  }

  function initModuleSelects() {
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "请选择模块";
    releaseModule.appendChild(placeholder);

    QC_MODULES.forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      releaseModule.appendChild(opt);
    });

    const allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = "全部模块";
    releaseModuleFilter.appendChild(allOpt);
    QC_MODULES.forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      releaseModuleFilter.appendChild(opt);
    });
  }

  // 模块分类只对质检平台生效
  function syncModuleFieldVisibility() {
    const isQc = releasePlatform.value === "qc";
    releaseModuleField.hidden = !isQc;
    if (!isQc) releaseModule.value = "";
  }

  function renderReleaseEnvTabs() {
    releaseEnvTabs.textContent = "";
    PLATFORMS.forEach((platform) => {
      const btn = document.createElement("button");
      btn.className = "env-tab" + (platform.key === activePlatform ? " is-active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(platform.key === activePlatform));
      btn.dataset.env = platform.key;

      const count = releases[platform.key].length;
      btn.innerHTML = platform.label + '<span class="env-count">' + count + "</span>";

      btn.addEventListener("click", () => {
        activePlatform = platform.key;
        saveActivePlatform();
        renderReleaseEnvTabs();
        renderReleases();
      });
      releaseEnvTabs.appendChild(btn);
    });
  }

  function formatReleaseTime(ms) {
    if (!ms) return "—";
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function parseLocalDateTime(text) {
    if (!text) return Date.now();
    // 只接收日期：YYYY-MM-DD 按本地零点解析，避免时区偏移导致的日期错位
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
    if (m) {
      return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
    }
    const d = new Date(text);
    if (Number.isNaN(d.getTime())) return Date.now();
    return d.getTime();
  }

  // 日期区间筛选：最长半年（183 天），支持单天（只填一端）
  const MAX_RANGE_DAYS = 183;

  function dayValueToMs(text) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text || "");
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
  }

  function msToDayValue(ms) {
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function clampReleaseDateRange(changed) {
    const fromMs = dayValueToMs(releaseDateFrom.value);
    const toMs = dayValueToMs(releaseDateTo.value);
    releaseDateHint.hidden = true;

    if (fromMs !== null && toMs !== null) {
      if (toMs < fromMs) {
        // 结束早于开始 → 同步成单天
        if (changed === "from") releaseDateTo.value = releaseDateFrom.value;
        else releaseDateFrom.value = releaseDateTo.value;
      } else if ((toMs - fromMs) / 86400000 > MAX_RANGE_DAYS) {
        if (changed === "from") releaseDateTo.value = msToDayValue(fromMs + MAX_RANGE_DAYS * 86400000);
        else releaseDateFrom.value = msToDayValue(toMs - MAX_RANGE_DAYS * 86400000);
        releaseDateHint.textContent = "时间跨度最长半年，已自动调整区间。";
        releaseDateHint.hidden = false;
      }
    }
    renderReleases();
  }

  function releasePlatformKeyByVersionId(id) {
    for (const p of PLATFORMS) {
      if (releases[p.key].some((r) => r.id === id)) return p.key;
    }
    return null;
  }

  function renderReleases() {
    const keyword = releaseSearch.value.trim().toLowerCase();
    const statusF = releaseStatusFilter.value;
    const moduleF = releaseModuleFilter.value;
    const dateFrom = releaseDateFrom.value;
    const dateTo = releaseDateTo.value;

    // 模块筛选只在质检平台可见
    const isQc = activePlatform === "qc";
    releaseModuleFilter.hidden = !isQc;
    if (!isQc && moduleF !== "all") releaseModuleFilter.value = "all";

    // 选了模块 → 只在质检平台内按模块搜；否则有搜索/状态筛选时跨平台，无则当前平台
    let pool;
    if (moduleF !== "all") {
      pool = (releases.qc || []).map((r) => ({ ...r, _fromPlatform: "qc" }));
    } else if (keyword || statusF !== "all") {
      pool = PLATFORMS.flatMap((p) => (releases[p.key] || []).map((r) => ({ ...r, _fromPlatform: p.key })));
    } else {
      pool = (releases[activePlatform] || []).map((r) => ({ ...r, _fromPlatform: activePlatform }));
    }

    let visible = pool;

    if (keyword) {
      visible = visible.filter((it) => {
        const hay = (it.version + " " + platformLabel(it._fromPlatform) + " " + (it.module || "") + " " + (it.publisher || "") + " " + (it.desc || "")).toLowerCase();
        return hay.includes(keyword);
      });
    }
    if (statusF !== "all") visible = visible.filter((it) => it.status === statusF);
    if (moduleF !== "all") visible = visible.filter((it) => it.module === moduleF);
    if (dateFrom || dateTo) {
      const start = dateFrom || dateTo;
      const end = dateTo || dateFrom;
      visible = visible.filter((it) => {
        const day = it.releaseTime ? formatReleaseTime(it.releaseTime) : "";
        return day !== "" && day !== "—" && day >= start && day <= end;
      });
    }

    // 发版时间倒序
    visible.sort((a, b) => (b.releaseTime || 0) - (a.releaseTime || 0));

    releaseList.textContent = "";
    visible.forEach((rel) => {
      const li = document.createElement("li");
      li.className = "issue-card";

      const head = document.createElement("div");
      head.className = "issue-head";

      const titleEl = document.createElement("div");
      titleEl.className = "issue-title";
      titleEl.textContent = rel.version || "(未命名)";
      head.appendChild(titleEl);

      li.appendChild(head);

      // meta：状态 tag + 平台 + 发版人 + 时间
      const meta = document.createElement("div");
      meta.className = "issue-meta";

      const statusTag = document.createElement("span");
      statusTag.className = "issue-tag release-" + rel.status;
      statusTag.textContent = RELEASE_STATUS_LABEL[rel.status] || rel.status;
      meta.appendChild(statusTag);

      const platTag = document.createElement("span");
      platTag.className = "issue-tag";
      platTag.style.background = "var(--surface-soft)";
      platTag.style.color = "var(--text-muted)";
      platTag.textContent = platformLabel(rel.platform || activePlatform);
      meta.appendChild(platTag);

      if (rel.module) {
        const moduleTag = document.createElement("span");
        moduleTag.className = "issue-tag module-tag";
        moduleTag.textContent = rel.module;
        meta.appendChild(moduleTag);
      }

      const time = document.createElement("span");
      time.className = "issue-info";
      time.textContent = formatReleaseTime(rel.releaseTime);
      meta.appendChild(time);

      if (rel.publisher) {
        const rep = document.createElement("span");
        rep.className = "issue-info";
        rep.textContent = "· " + rel.publisher;
        meta.appendChild(rep);
      }

      li.appendChild(meta);

      // 变更说明
      if (rel.desc) {
        const desc = document.createElement("div");
        desc.className = "issue-desc";
        desc.textContent = rel.desc;
        li.appendChild(desc);
      }

      // 行内操作
      const actions = document.createElement("div");
      actions.className = "issue-actions";

      const statusSel = document.createElement("select");
      statusSel.title = "切换状态";
      Object.keys(RELEASE_STATUS_LABEL).forEach((k) => {
        const opt = document.createElement("option");
        opt.value = k;
        opt.textContent = RELEASE_STATUS_LABEL[k];
        if (k === rel.status) opt.selected = true;
        statusSel.appendChild(opt);
      });
      statusSel.addEventListener("change", () => {
        rel.status = statusSel.value;
        saveReleases();
        renderReleases();
      });
      actions.appendChild(statusSel);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "issue-delete";
      delBtn.textContent = "删除";
      delBtn.addEventListener("click", () => {
        if (!confirm('确定删除发版「' + rel.version + '」吗？')) return;
        releases[activePlatform] = releases[activePlatform].filter((r) => r.id !== rel.id);
        saveReleases();
        renderReleases();
        renderReleaseEnvTabs();
      });
      actions.appendChild(delBtn);

      li.appendChild(actions);
      releaseList.appendChild(li);
    });

    releaseEmpty.hidden = visible.length > 0;
    if (visible.length === 0) {
      if (releaseModuleFilter.value !== "all") {
        releaseEmpty.textContent = "「" + releaseModuleFilter.value + "」模块下没有发版记录。";
      } else {
        const allCount = releases[activePlatform].length;
        releaseEmpty.textContent =
          allCount === 0 ? "当前平台还没有发版记录，上面「+ 新增发版」记录第一条吧。" : "没有匹配的发版，试试清空筛选条件。";
      }
    }
  }

  releaseForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const version = releaseVersion.value.trim();
    if (!version) return;

    const platformKey = releasePlatform.value;
    const moduleName = platformKey === "qc" ? releaseModule.value : "";
    if (platformKey === "qc" && !moduleName) {
      alert("请选择质检平台下的模块分类");
      releaseModule.focus();
      return;
    }

    const release = {
      id: generateId(),
      version: version,
      desc: releaseDesc.value.trim(),
      status: releaseStatus.value,
      publisher: releasePublisher.value.trim(),
      platform: platformKey,
      module: moduleName,
      releaseTime: parseLocalDateTime(releaseTime.value),
      createdAt: Date.now()
    };

    releases[platformKey].push(release);
    saveReleases();

    // 如果发版到了非当前平台，切换过去看
    if (platformKey !== activePlatform) {
      activePlatform = platformKey;
      saveActivePlatform();
    }

    releaseForm.reset();
    releaseStatus.value = "running";
    releasePlatform.value = PLATFORMS[0].key;
    releaseModule.value = "";
    syncModuleFieldVisibility();
    addReleaseDetails.open = false;

    renderReleases();
    renderReleaseEnvTabs();
  });

  cancelReleaseBtn.addEventListener("click", () => {
    releaseForm.reset();
    releaseStatus.value = "running";
    releasePlatform.value = PLATFORMS[0].key;
    releaseModule.value = "";
    syncModuleFieldVisibility();
    addReleaseDetails.open = false;
  });

  releasePlatform.addEventListener("change", syncModuleFieldVisibility);

  releaseSearch.addEventListener("input", renderReleases);
  releaseStatusFilter.addEventListener("change", renderReleases);
  releaseModuleFilter.addEventListener("change", renderReleases);
  releaseDateFrom.addEventListener("change", () => clampReleaseDateRange("from"));
  releaseDateTo.addEventListener("change", () => clampReleaseDateRange("to"));

  exportReleasesBtn.addEventListener("click", () => {
    const data = {
      exportedAt: new Date().toISOString(),
      platforms: PLATFORMS.map((p) => ({
        key: p.key,
        label: p.label,
        releases: releases[p.key] || []
      }))
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lightkit-releases-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  clearPlatformBtn.addEventListener("click", () => {
    const platLabel = PLATFORMS.find((p) => p.key === activePlatform).label;
    if (confirm('确定清空「' + platLabel + '」下所有发版记录吗？此操作不可恢复。')) {
      releases[activePlatform] = [];
      saveReleases();
      renderReleases();
      renderReleaseEnvTabs();
    }
  });

  initModuleSelects();
  syncModuleFieldVisibility();
  renderReleaseEnvTabs();
  renderReleases();
})();
