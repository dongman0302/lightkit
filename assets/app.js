(function () {
  "use strict";

  /* ---------- 侧边栏切换 ---------- */
  const panels = Array.from(document.querySelectorAll(".panel"));
  const sidebarItems = Array.from(document.querySelectorAll(".sidebar-item"));
  const sidebarToggle = document.getElementById("sidebar-toggle");
  const sidebar = document.getElementById("sidebar");

  let activePanel = null;

  function activatePanel(panelId) {
    // 侧栏高亮（跳过纯图标项，只给有 data-panel 的按钮加）
    sidebarItems.forEach((btn) => {
      const on = btn.dataset.panel === panelId;
      btn.classList.toggle("is-active", on);
    });
    // panel 显隐
    panels.forEach((panel) => {
      const on = panel.id === panelId;
      panel.classList.toggle("is-active", on);
      panel.hidden = !on;
    });
    activePanel = panelId;

    // 点测试信息：触发登录检查
    if (panelId === "panel-testinfo" && !KibanaAuth.isLoggedIn()) {
      openKibanaModal();
    }

    // 移动端：点完自动收起抽屉
    if (sidebarToggle && sidebar.classList.contains("is-open")) {
      sidebar.classList.remove("is-open");
      sidebarToggle.setAttribute("aria-expanded", "false");
    }
  }

  sidebarItems.forEach((btn) => {
    btn.addEventListener("click", () => activatePanel(btn.dataset.panel));
  });

  // 工具栏分组折叠
  document.querySelectorAll(".sidebar-group-head").forEach((head) => {
    head.addEventListener("click", () => {
      const expanded = head.getAttribute("aria-expanded") === "true";
      const body = head.nextElementSibling;
      head.setAttribute("aria-expanded", expanded ? "false" : "true");
      if (body) body.hidden = expanded;
    });
  });

  // 响应式：侧栏抽屉按钮
  if (sidebarToggle) {
    sidebarToggle.addEventListener("click", () => {
      const open = sidebar.classList.toggle("is-open");
      sidebarToggle.setAttribute("aria-expanded", String(open));
    });
  }

  // 首次进入默认激活发版记录
  if (!activePanel) activatePanel("panel-releases");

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

  /* ==============================================================
   * 测试信息（Kibana discover 检索）+ 登录 Modal
   * ============================================================== */

  const KIBANA_BASE = "http://10.34.108.13:5601";
  // 本机转发脚本（kibana-relay.py）地址：Kibana 未开启 CORS，浏览器直连会被拦截时走这里
  const KIBANA_RELAY = "http://127.0.0.1:8781";
  const KIBANA_SESSION_KEY = "lightkit.kibana.session";
  const KIBANA_REMEMBER_KEY = "lightkit.kibana.remember";

  // 模块 → Kibana index pattern
  const MODULE_INDEX = {
    "vi-as": "vi-as-*",
    "vi-merge": "vi-merge*",
    "vi-media": "vi-media*",
    "vi-billcenter": "vi-billcenter-*",
    "offline-merge": "offline-merge*",
    "vi-mstream": "mstream*",
    "vi-pusher": "vi-pusher-*",
    "vi-strategy": "vi-strategy*",
    "vi-cdn": "vi-cdn*",
  };

  function basicAuth(user, pass) {
    const bytes = new TextEncoder().encode(user + ":" + pass);
    let bin = "";
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin);
  }

  let kibanaDirectBroken = false;

  // 带 Basic 认证访问 Kibana；直连失败时自动切本机 relay
  async function kibanaFetch(path, opts) {
    opts = opts || {};
    const auth = opts.auth || (KibanaAuth.getSession() || {}).auth;
    if (!auth) throw new Error("未登录");
    const headers = { Authorization: "Basic " + auth, "kbn-xsrf": "true" };
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";

    const bases = kibanaDirectBroken ? [KIBANA_RELAY, KIBANA_BASE] : [KIBANA_BASE, KIBANA_RELAY];
    for (const base of bases) {
      try {
        const resp = await fetch(base + path, {
          method: opts.method || "GET",
          headers,
          body: opts.body,
        });
        kibanaDirectBroken = base === KIBANA_RELAY;
        return resp;
      } catch (e) {
        /* 直连被 CORS / 混合内容拦截时继续尝试下一个 */
      }
    }
    throw new Error(
      "无法连接 Kibana。浏览器直连被拦截（Kibana 未开启 CORS / https 访问 http 混合内容）。" +
      "请在本机项目目录运行 python kibana-relay.py 后重试。"
    );
  }

  // 状态标签字典（话单用，和发版记录的 RELEASE_STATUS_LABEL 不同）
  const STATUS_LABELS = {
    success: "成功",
    failed: "失败",
    processing: "处理中",
    pending: "待处理",
  };

  /* ---------- 登录状态管理 ---------- */
  const KibanaAuth = {
    isLoggedIn() {
      const raw = sessionStorage.getItem(KIBANA_SESSION_KEY);
      if (!raw) return false;
      try {
        const s = JSON.parse(raw);
        return !!(s && s.username && s.auth);
      } catch { return false; }
    },

    getSession() {
      const raw = sessionStorage.getItem(KIBANA_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    },

    async login(username, password) {
      // Kibana 8 + 内置 elastic 账号走 HTTP Basic 认证：用 /api/security/v1/me 校验
      const auth = basicAuth(username, password);
      let resp;
      try {
        resp = await kibanaFetch("/api/security/v1/me", { auth });
      } catch (e) {
        return { ok: false, error: e.message };
      }

      if (resp.status === 401 || resp.status === 403) {
        return { ok: false, error: "用户名或密码错误（HTTP " + resp.status + "）" };
      }
      if (!resp.ok) {
        return { ok: false, error: "Kibana 返回 HTTP " + resp.status };
      }

      let body = {};
      try { body = await resp.json(); } catch { body = {}; }
      const realUser = body.username || username;

      const session = { username: realUser, auth, createdAt: Date.now() };
      sessionStorage.setItem(KIBANA_SESSION_KEY, JSON.stringify(session));

      if (document.getElementById("kibana-remember").checked) {
        localStorage.setItem(KIBANA_REMEMBER_KEY, JSON.stringify({ username, password }));
      } else {
        localStorage.removeItem(KIBANA_REMEMBER_KEY);
      }

      refreshAuthUI();
      return { ok: true, username: realUser };
    },

    logout() {
      sessionStorage.removeItem(KIBANA_SESSION_KEY);
      refreshAuthUI();
    },
  };

  /* ---------- Modal 控制 ---------- */
  const modalBackdrop = document.getElementById("kibana-modal-backdrop");
  const modalClose = document.getElementById("kibana-modal-close");
  const modalCancel = document.getElementById("kibana-cancel");
  const loginForm = document.getElementById("kibana-login-form");
  const modalError = document.getElementById("kibana-modal-error");
  const kibanaUser = document.getElementById("kibana-user");
  const kibanaPass = document.getElementById("kibana-pass");
  const kibanaRemember = document.getElementById("kibana-remember");

  function openKibanaModal() {
    // 如有"记住我"凭据，自动填充
    const saved = localStorage.getItem(KIBANA_REMEMBER_KEY);
    if (saved) {
      try {
        const c = JSON.parse(saved);
        kibanaUser.value = c.username || "";
        kibanaPass.value = c.password || "";
        kibanaRemember.checked = true;
      } catch { /* ignore */ }
    }
    modalError.hidden = true;
    modalBackdrop.hidden = false;
    setTimeout(() => kibanaUser.focus(), 60);
  }

  function closeKibanaModal() {
    modalBackdrop.hidden = true;
    // 清空密码（安全），但保留用户名方便下次
    kibanaPass.value = "";
  }

  modalClose.addEventListener("click", closeKibanaModal);
  modalCancel.addEventListener("click", closeKibanaModal);
  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeKibanaModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modalBackdrop.hidden) closeKibanaModal();
  });

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    modalError.hidden = true;
    const username = kibanaUser.value.trim();
    const password = kibanaPass.value;
    if (!username || !password) {
      showModalError("请填写用户名和密码。");
      return;
    }

    // 禁用按钮 + 改文字
    const submitBtn = document.getElementById("kibana-submit");
    submitBtn.disabled = true;
    submitBtn.textContent = "登录中...";

    try {
      const r = await KibanaAuth.login(username, password);
      if (r.ok) {
        closeKibanaModal();
        // 登录成功后自动触发一次搜索（如果当前在测试信息页）
        if (activePanel === "panel-testinfo") runSearch();
      } else {
        showModalError("登录失败：" + r.error);
      }
    } catch (err) {
      showModalError("登录过程异常：" + (err && err.message ? err.message : String(err)));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "登录";
    }
  });

  function showModalError(msg) {
    modalError.textContent = msg;
    modalError.hidden = false;
  }

  /* ---------- 测试信息 DOM ---------- */
  const tiLoginBtn = document.getElementById("ti-login-btn");
  const tiLogoutBtn = document.getElementById("ti-logout-btn");
  const tiLoginStatus = document.getElementById("ti-login-status");
  const tiAuthDot = document.getElementById("ti-auth-dot");
  const tiCallId = document.getElementById("ti-callid");
  const tiDateFrom = document.getElementById("ti-date-from");
  const tiDateTo = document.getElementById("ti-date-to");
  const tiStatus = document.getElementById("ti-status");
  const tiModule = document.getElementById("ti-module");
  const tiSearchBtn = document.getElementById("ti-search");
  const tiResetBtn = document.getElementById("ti-reset");
  const tiDateHint = document.getElementById("ti-date-hint");
  const tiResultWrap = document.getElementById("ti-result-wrap");
  const tiResultMeta = document.getElementById("ti-result-meta");
  const tiResultTbody = document.getElementById("ti-result-tbody");
  const tiEmpty = document.getElementById("ti-empty");

  tiLoginBtn.addEventListener("click", openKibanaModal);
  tiLogoutBtn.addEventListener("click", () => {
    if (confirm("确定登出？本地凭据会被清除。")) KibanaAuth.logout();
  });

  /* ---------- 日期区间校验（与发版记录一致） ---------- */
  const TI_MAX_RANGE_DAYS = 183;
  function tiDayToMs(v) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || "");
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
  }
  function tiMsToDay(ms) {
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function clampTiDateRange(changed) {
    const fromMs = tiDayToMs(tiDateFrom.value);
    const toMs = tiDayToMs(tiDateTo.value);
    tiDateHint.hidden = true;
    if (fromMs !== null && toMs !== null) {
      if (toMs < fromMs) {
        if (changed === "from") tiDateTo.value = tiDateFrom.value;
        else tiDateFrom.value = tiDateTo.value;
      } else if ((toMs - fromMs) / 86400000 > TI_MAX_RANGE_DAYS) {
        if (changed === "from") tiDateTo.value = tiMsToDay(fromMs + TI_MAX_RANGE_DAYS * 86400000);
        else tiDateFrom.value = tiMsToDay(toMs - TI_MAX_RANGE_DAYS * 86400000);
        tiDateHint.textContent = "时间跨度最长半年，已自动调整区间。";
        tiDateHint.hidden = false;
      }
    }
  }
  tiDateFrom.addEventListener("change", () => clampTiDateRange("from"));
  tiDateTo.addEventListener("change", () => clampTiDateRange("to"));

  /* ---------- 真实 Kibana 搜索 ---------- */
  function tiDayToMsEnd(v) {
    const start = tiDayToMs(v);
    return start === null ? null : start + 86400000 - 1;
  }

  function tiLocalDayFromIso(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return tiMsToDay(d.getTime());
  }

  function cleanErrorMessage(msg) {
    return String(msg || "")
      .replace(/\s+/g, " ")
      .replace(/^\s*-\s*\[\d+\]\s*-\s*/, "")
      .trim();
  }

  async function searchModule(module, params) {
    const pattern = MODULE_INDEX[module];
    if (!pattern) return [];

    const filter = [];
    if (params.fromMs !== null || params.toMs !== null) {
      const range = {};
      if (params.fromMs !== null) range.gte = new Date(params.fromMs).toISOString();
      if (params.toMs !== null) range.lte = new Date(params.toMs).toISOString();
      filter.push({ range: { "@timestamp": range } });
    }
    if (params.callId) {
      filter.push({ query_string: { query: '"' + params.callId.replace(/"/g, "") + '"', lenient: true } });
    } else if (params.statusF === "failed") {
      filter.push({ query_string: { query: "level:error", lenient: true } });
    }

    const body = JSON.stringify({
      size: params.callId ? 80 : 30,
      sort: [{ "@timestamp": { order: "desc", unmapped_type: "date" } }],
      _source: ["@timestamp", "timestamp", "level", "applname", "message", "billid"],
      query: filter.length ? { bool: { filter } } : { match_all: {} },
    });

    const path = "/api/console/proxy?path=" + pattern + "/_search?ignore_unavailable=true&method=POST";
    const resp = await kibanaFetch(path, { method: "POST", body });
    if (resp.status === 404) return []; // 该模块暂无索引（如 vi-cdn）
    if (!resp.ok) throw new Error(module + " 查询失败（HTTP " + resp.status + "）");

    const json = await resp.json();
    const hits = (json && json.hits && json.hits.hits) || [];

    // 同一模块内按话单聚合：有 ERROR 日志 → 失败；否则有日志 → 成功
    const groups = new Map();
    hits.forEach((hit) => {
      const src = hit._source || {};
      const msg = String(src.message || "");
      const level = String(src.level || "").toLowerCase();
      const isError = level.indexOf("error") !== -1;

      let callId = params.callId;
      if (!callId) {
        callId = src.billid ? String(src.billid) : "";
        if (!callId) {
          const m = /(?:billId|billid|listId|callId|sessionId)["'\s]*[:=]\s*"?(\d{10,25})/.exec(msg) ||
            /\[(\d{10,25})\]/.exec(msg);
          callId = m ? m[1] : "";
        }
        // 无话单ID的普通日志不展示，只保留带话单ID的日志和无主错误
        if (!callId && !isError) return;
      }

      const key = callId || "";
      let g = groups.get(key);
      if (!g) {
        g = { callId, module, status: "success", error: null, day: "", time: 0 };
        groups.set(key, g);
      }
      const ts = src["@timestamp"] || "";
      const ms = new Date(ts).getTime() || 0;
      if (ms >= g.time) { g.time = ms; g.day = tiLocalDayFromIso(ts); }

      if (isError) {
        g.status = "failed";
        if (!g.error) g.error = cleanErrorMessage(msg).slice(0, 400);
      }
    });

    return Array.from(groups.values());
  }

  async function fetchFromKibana(params) {
    const modules = params.moduleF === "all" ? QC_MODULES : [params.moduleF];
    const fromMs = tiDayToMs(params.fromDay);
    const toMs = tiDayToMsEnd(params.toDay);
    const p = { callId: params.callId, statusF: params.statusF, fromMs, toMs };

    const settled = await Promise.all(modules.map((m) => searchModule(m, p).then(
      (rows) => ({ module: m, rows, err: null }),
      (err) => ({ module: m, rows: null, err })
    )));

    const failedModules = settled.filter((s) => s.err);
    if (failedModules.length === settled.length) throw failedModules[0].err;

    const rows = [];
    settled.forEach((s) => {
      if (s.err || !s.rows) return;
      if (params.callId && s.rows.length === 0) {
        // 指定了话单ID：该模块查不到日志 → 待处理/无记录
        rows.push({
          callId: params.callId,
          module: s.module,
          status: "pending",
          error: null,
          day: params.toDay || tiMsToDay(Date.now()),
          time: 0,
        });
      } else {
        rows.push(...s.rows);
      }
    });

    // 按最新时间倒序
    rows.sort((a, b) => (b.time || 0) - (a.time || 0));
    return { rows };
  }

  /* ---------- 搜索 + 渲染 ---------- */
  async function runSearch() {
    // 未登录直接弹 modal
    if (!KibanaAuth.isLoggedIn()) {
      openKibanaModal();
      return;
    }

    const callId = tiCallId.value.trim();
    const callIdLower = callId.toLowerCase();
    const statusF = tiStatus.value;
    const moduleF = tiModule.value;
    const fromDay = tiDateFrom.value;
    const toDay = tiDateTo.value;

    const oldText = tiSearchBtn.textContent;
    tiSearchBtn.disabled = true;
    tiSearchBtn.textContent = "搜索中...";
    tiEmpty.hidden = true;
    tiResultWrap.hidden = true;

    try {
      const fetched = await fetchFromKibana({ callId, statusF, moduleF, fromDay, toDay });
      const rows = fetched.rows || [];

      const filtered = rows.filter((r) => {
        if (callIdLower && !String(r.callId || "").toLowerCase().includes(callIdLower)) return false;
        if (statusF !== "all" && r.status !== statusF) return false;
        if (moduleF !== "all" && r.module !== moduleF) return false;
        if (fromDay && r.day && r.day < fromDay) return false;
        if (toDay && r.day && r.day > toDay) return false;
        return true;
      });

      renderTiResults(filtered);
    } catch (err) {
      tiResultWrap.hidden = true;
      tiEmpty.hidden = false;
      tiEmpty.textContent = "查询 Kibana 失败：" + (err && err.message ? err.message : String(err));
    } finally {
      tiSearchBtn.disabled = false;
      tiSearchBtn.textContent = oldText;
    }
  }

  function renderTiResults(rows) {
    tiEmpty.hidden = rows.length !== 0;
    tiResultWrap.hidden = rows.length === 0;

    if (rows.length === 0) {
      tiEmpty.textContent = "没有匹配的话单记录。试试调整筛选条件，或确认 Kibana discover 里是否有数据。";
      return;
    }

    const metaDate = rows[0].day + " ~ " + rows[rows.length - 1].day;
    tiResultMeta.innerHTML = `共 <b>${rows.length}</b> 条结果 · 日期范围 ${metaDate}`;

    const rowsHtml = rows.map((r, i) => {
      const statusCls = "ti-status-chip " + (STATUS_LABELS[r.status] ? r.status : "pending");
      const statusText = STATUS_LABELS[r.status] || r.status;
      const errorHtml = r.error
        ? `<span class="ti-error-cell" title="${String(r.error).replace(/"/g, "&quot;")}">${String(r.error).slice(0, 120)}${String(r.error).length > 120 ? "…" : ""}</span>`
        : `<span style="color:var(--text-muted)">—</span>`;
      return `<tr>
        <td class="col-idx">${i + 1}</td>
        <td class="col-callid">${escapeHtml(r.callId || "—")}</td>
        <td class="col-status"><span class="${statusCls}">${statusText}</span></td>
        <td class="col-module">${escapeHtml(r.module || "—")}</td>
        <td class="col-error">${errorHtml}</td>
      </tr>`;
    }).join("");

    tiResultTbody.innerHTML = rowsHtml;
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  tiSearchBtn.addEventListener("click", runSearch);
  tiResetBtn.addEventListener("click", () => {
    tiCallId.value = "";
    tiDateFrom.value = "";
    tiDateTo.value = "";
    tiStatus.value = "all";
    tiModule.value = "all";
    tiDateHint.hidden = true;
    tiResultWrap.hidden = true;
    tiEmpty.hidden = false;
  });

  /* ---------- 登录状态 UI ---------- */
  function refreshAuthUI() {
    const logged = KibanaAuth.isLoggedIn();
    tiLoginBtn.hidden = logged;
    tiLogoutBtn.hidden = !logged;
    tiLoginStatus.textContent = logged ? "已登录：" + KibanaAuth.getSession().username : "未登录";
    tiLoginStatus.classList.toggle("is-logged", logged);
    tiAuthDot.classList.toggle("is-logged", logged);
  }
  refreshAuthUI();

  /* ---------- 测试信息首次进页面提示 ---------- */
  // 首次自动加载前 20 条最新（mock 数据），让用户能看到效果
  tiResultWrap.hidden = true;
})();
