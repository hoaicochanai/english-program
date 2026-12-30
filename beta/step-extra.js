// ============================================================================
// English Program — Step Tracker V6.3 Extra Module (BETA MIRROR)
// Dashboard • Activity Detail (3-level sync + Master Template) • Settings & Templates
// Independent Accordions for System Cards & Master Template Cards (V6.3)
// ============================================================================

(function () {
  "use strict";

  const EP = window.EP;
  const SC = window.STEP_CORE;
  if (!EP || !SC) return;

  const ACTIVE_TAB_KEY = "ep_step_active_tab_v62";
  const ACTIVE_SUBTAB_KEY = "ep_step_settings_subtab_v63";
  const ACC_STATE_KEY = "ep_step_acc_state_v63";
  const TPL_COLLAPSED_KEY = "ep_step_tpl_collapsed_v63";

  const ACT_STATE = {
    parentGroup: "",
    program: "",
    lesson: "",
    selectedTemplateId: ""
  };

  let _tplCollapsedIds = new Set();

  function loadAccordionState() {
    try {
      const raw = localStorage.getItem(ACC_STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (_) {}
    return {
      "step-acc-general": false,
      "step-acc-slots": false,
      "step-acc-programs": false
    };
  }

  function saveAccordionState(state) {
    try {
      localStorage.setItem(ACC_STATE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function loadTplCollapsedState() {
    try {
      const raw = localStorage.getItem(TPL_COLLAPSED_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) _tplCollapsedIds = new Set(arr);
      }
    } catch (_) {}
  }

  function saveTplCollapsedState() {
    try {
      localStorage.setItem(TPL_COLLAPSED_KEY, JSON.stringify(Array.from(_tplCollapsedIds)));
    } catch (_) {}
  }

  function applyAccordionState(targetId, collapsed) {
    const body = document.getElementById(targetId);
    const arrow = document.getElementById("arrow-" + targetId);
    if (body) body.classList.toggle("collapsed", !!collapsed);
    if (arrow) arrow.textContent = collapsed ? "▸" : "▾";
  }

  function initSettingsAccordions() {
    const state = loadAccordionState();
    const headers = document.querySelectorAll("#step-subpane-system .step-acc-header[data-acc-target]");
    headers.forEach((hdr) => {
      const targetId = hdr.getAttribute("data-acc-target");
      const isCollapsed = !!state[targetId];
      applyAccordionState(targetId, isCollapsed);
      hdr.addEventListener("click", () => {
        const cur = loadAccordionState();
        const next = !cur[targetId];
        cur[targetId] = next;
        saveAccordionState(cur);
        applyAccordionState(targetId, next);
      });
    });

    const subtabs = document.querySelectorAll("#step-settings-subtabs [data-step-subtab]");
    const paneSystem = document.getElementById("step-subpane-system");
    const paneTemplates = document.getElementById("step-subpane-templates");

    function switchSubtab(subtab) {
      const target = subtab === "templates" ? "templates" : "system";
      try { localStorage.setItem(ACTIVE_SUBTAB_KEY, target); } catch (_) {}
      subtabs.forEach((btn) => {
        btn.classList.toggle("active", btn.getAttribute("data-step-subtab") === target);
      });
      if (paneSystem) paneSystem.style.display = target === "system" ? "" : "none";
      if (paneTemplates) paneTemplates.style.display = target === "templates" ? "" : "none";
      if (target === "templates") renderMasterTemplatesUI();
    }

    subtabs.forEach((btn) => {
      btn.addEventListener("click", () => switchSubtab(btn.getAttribute("data-step-subtab")));
    });

    let savedSub = "system";
    try {
      const v = localStorage.getItem(ACTIVE_SUBTAB_KEY);
      if (v === "templates" || v === "system") savedSub = v;
    } catch (_) {}
    switchSubtab(savedSub);
  }

  function ensureStepV62Data(stepData) {
    let changed = false;
    if (!stepData.activityLogs || typeof stepData.activityLogs !== "object") {
      stepData.activityLogs = {};
      changed = true;
    }
    if (!Array.isArray(stepData.masterTemplates) || stepData.masterTemplates.length === 0) {
      stepData.masterTemplates = [
        {
          id: "tpl_flow_15",
          name: "Flow 15 ngày",
          columns: ["Day", "Activity", "Note"],
          rows: [
            { Day: "Day 1", Activity: "Nghe toàn bài không nhìn transcript", Note: "" },
            { Day: "Day 2", Activity: "Nghe chép chính tả (GOM Player)", Note: "" },
            { Day: "Day 3", Activity: "Shadowing + Mini-Story", Note: "" }
          ]
        },
        {
          id: "tpl_power_7",
          name: "Power 7 ngày",
          columns: ["Day", "Activity", "Note"],
          rows: [
            { Day: "Day 1", Activity: "Listen & Answer", Note: "" },
            { Day: "Day 2", Activity: "Point of View (POV)", Note: "" }
          ]
        }
      ];
      changed = true;
    }
    return changed;
  }

  function getCurriculumTree(stepData) {
    const groups = Array.isArray(stepData.programGroups) ? stepData.programGroups : [];
    const stages = Array.isArray(stepData.stages) ? stepData.stages : [];
    const tree = {};

    groups.forEach((g) => {
      const pName = g.name || "Khác";
      if (!tree[pName]) tree[pName] = {};
      (g.children || []).forEach((c) => {
        const cName = typeof c === "string" ? c : c.name;
        if (cName && !tree[pName][cName]) tree[pName][cName] = new Set();
      });
    });

    stages.forEach((st) => {
      const pName = SC.getParentGroupForProgram ? SC.getParentGroupForProgram(stepData, st.program) : "Khác";
      const cName = st.program || "Khác";
      if (!tree[pName]) tree[pName] = {};
      if (!tree[pName][cName]) tree[pName][cName] = new Set();
      (st.lessons || []).forEach((ls) => {
        const title = typeof ls === "string" ? ls : ls.title;
        if (title) tree[pName][cName].add(title);
      });
    });

    return tree;
  }

  function buildActivityKey(parentGroup, program, lesson) {
    return [parentGroup || "", program || "", lesson || ""].join("::");
  }

  function renderDashboard(db) {
    const stepData = db.stepTracker;
    const activeBox = document.getElementById("step-dash-active-lessons");
    const chartBox = document.getElementById("step-dash-hours-chart");
    if (!activeBox || !chartBox) return;

    const stages = Array.isArray(stepData.stages) ? stepData.stages : [];
    const activeCards = [];
    stages.forEach((st) => {
      const pGroup = SC.getParentGroupForProgram ? SC.getParentGroupForProgram(stepData, st.program) : "Khác";
      (st.lessons || []).forEach((ls) => {
        if (typeof ls === "object" && ls.status === "In Progress") {
          const key = buildActivityKey(pGroup, st.program, ls.title);
          const log = stepData.activityLogs && stepData.activityLogs[key];
          const rows = (log && Array.isArray(log.rows)) ? log.rows : [];
          const doneCount = rows.filter((r) => !!r.done).length;
          const totalCount = rows.length;
          const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
          activeCards.push({
            parentGroup: pGroup,
            program: st.program,
            stageName: st.name || "",
            title: ls.title,
            doneCount,
            totalCount,
            pct
          });
        }
      });
    });

    if (activeCards.length === 0) {
      activeBox.innerHTML = `<div style="color:var(--text-muted);font-size:0.86rem;">Chưa có bài học nào ở trạng thái <b>In Progress</b>. Bạn có thể chuyển bài sang <i>In Progress</i> ở Tab 3.</div>`;
    } else {
      activeBox.innerHTML = activeCards.slice(0, 8).map((c) => `
        <div class="dash-active-lesson-card" data-jump-parent="${EP.escapeHtml(c.parentGroup)}" data-jump-prog="${EP.escapeHtml(c.program)}" data-jump-lesson="${EP.escapeHtml(c.title)}" style="cursor:pointer;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong style="color:var(--navy);font-size:0.92rem;">${EP.escapeHtml(c.title)}</strong>
            <span class="badge badge-warn">${c.pct}%</span>
          </div>
          <div style="font-size:0.78rem;color:var(--text-muted);">${EP.escapeHtml(c.parentGroup)} • ${EP.escapeHtml(c.program)}</div>
          <div class="progress-wrap" style="height:8px;">
            <div class="progress-bar" style="width:${c.pct}%;"></div>
          </div>
          <div style="font-size:0.76rem;color:var(--text-muted);">Chi tiết hoạt động: ${c.doneCount}/${c.totalCount} bước</div>
        </div>
      `).join("");

      activeBox.querySelectorAll(".dash-active-lesson-card").forEach((el) => {
        el.addEventListener("click", () => {
          ACT_STATE.parentGroup = el.getAttribute("data-jump-parent") || "";
          ACT_STATE.program = el.getAttribute("data-jump-prog") || "";
          ACT_STATE.lesson = el.getAttribute("data-jump-lesson") || "";
          switchStepTab("activity");
        });
      });
    }

    const stats = SC.computeCurriculumStats ? SC.computeCurriculumStats(stepData) : [];
    if (!stats.length) {
      chartBox.innerHTML = `<div style="color:var(--text-muted);font-size:0.86rem;">Chưa có dữ liệu giờ học theo giáo trình.</div>`;
    } else {
      const maxHours = Math.max(1, ...stats.map((s) => Number(s.hours || 0)));
      chartBox.innerHTML = stats.map((s) => {
        const h = Number(s.hours || 0);
        const pct = Math.min(100, Math.round((h / maxHours) * 100));
        const color = s.color || "#002D62";
        return `
          <div class="dash-prog-bar-row">
            <div class="dash-prog-bar-label" title="${EP.escapeHtml(s.program)}">${EP.escapeHtml(s.program)}</div>
            <div class="dash-prog-bar-track">
              <div class="dash-prog-bar-fill" style="width:${pct}%;background:${color};"></div>
            </div>
            <div class="dash-prog-bar-val">${h.toFixed(1)}h</div>
          </div>
        `;
      }).join("");
    }
  }

  function renderActivityTab(db) {
    const stepData = db.stepTracker;
    ensureStepV62Data(stepData);

    const tree = getCurriculumTree(stepData);
    const parentKeys = Object.keys(tree);

    const pSel = document.getElementById("step-act-parent-sel");
    const cSel = document.getElementById("step-act-program-sel");
    const lSel = document.getElementById("step-act-lesson-sel");
    const tSel = document.getElementById("step-act-template-sel");
    if (!pSel || !cSel || !lSel || !tSel) return;

    if (!ACT_STATE.parentGroup || !tree[ACT_STATE.parentGroup]) {
      ACT_STATE.parentGroup = parentKeys[0] || "";
    }
    pSel.innerHTML = parentKeys.map((k) => `<option value="${EP.escapeHtml(k)}">${EP.escapeHtml(k)}</option>`).join("");
    pSel.value = ACT_STATE.parentGroup;

    const progMap = tree[ACT_STATE.parentGroup] || {};
    const progKeys = Object.keys(progMap);
    if (!ACT_STATE.program || !progMap[ACT_STATE.program]) {
      ACT_STATE.program = progKeys[0] || "";
    }
    cSel.innerHTML = progKeys.map((k) => `<option value="${EP.escapeHtml(k)}">${EP.escapeHtml(k)}</option>`).join("");
    cSel.value = ACT_STATE.program;

    const lessons = Array.from(progMap[ACT_STATE.program] || []);
    if (!ACT_STATE.lesson || !lessons.includes(ACT_STATE.lesson)) {
      ACT_STATE.lesson = lessons[0] || "";
    }
    lSel.innerHTML = lessons.length
      ? lessons.map((ls) => `<option value="${EP.escapeHtml(ls)}">${EP.escapeHtml(ls)}</option>`).join("")
      : `<option value="">(Chưa có bài ở Tab 3)</option>`;
    lSel.value = ACT_STATE.lesson;

    const templates = stepData.masterTemplates || [];
    if (!ACT_STATE.selectedTemplateId || !templates.some((t) => t.id === ACT_STATE.selectedTemplateId)) {
      ACT_STATE.selectedTemplateId = templates[0] ? templates[0].id : "";
    }
    tSel.innerHTML = templates.map((t) => `<option value="${EP.escapeHtml(t.id)}">${EP.escapeHtml(t.name)}</option>`).join("");
    tSel.value = ACT_STATE.selectedTemplateId;

    const syncBadge = document.getElementById("step-act-sync-badge");
    if (syncBadge) {
      syncBadge.textContent = ACT_STATE.lesson ? `Bài: ${ACT_STATE.lesson}` : "Chưa chọn bài";
    }

    const key = buildActivityKey(ACT_STATE.parentGroup, ACT_STATE.program, ACT_STATE.lesson);
    const log = stepData.activityLogs[key] || { columns: ["Day", "Activity", "Note"], rows: [] };
    const cols = Array.isArray(log.columns) && log.columns.length ? log.columns : ["Day", "Activity", "Note"];
    const rows = Array.isArray(log.rows) ? log.rows : [];

    const doneCount = rows.filter((r) => !!r.done).length;
    const totalCount = rows.length;
    const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

    const progText = document.getElementById("step-act-progress-text");
    const progBar = document.getElementById("step-act-progress-bar");
    if (progText) progText.textContent = `Tiến độ: ${doneCount} / ${totalCount} bước (${pct}%)`;
    if (progBar) progBar.style.width = `${pct}%`;

    const thead = document.getElementById("step-act-thead");
    const tbody = document.getElementById("step-act-tbody");
    if (!thead || !tbody) return;

    thead.innerHTML = `
      <tr>
        <th style="width:52px;text-align:center;">Xong</th>
        <th style="width:44px;text-align:center;">#</th>
        ${cols.map((c) => `<th>${EP.escapeHtml(c)}</th>`).join("")}
        <th style="width:58px;text-align:center;">Xóa</th>
      </tr>
    `;

    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="${cols.length + 3}" style="text-align:center;color:var(--text-muted);padding:14px;">Chưa có dòng hoạt động. Chọn Master Template rồi bấm <b>Áp dụng</b> hoặc <b>Thêm dòng mới</b>.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map((r, idx) => `
      <tr class="${r.done ? "act-row-done" : ""}">
        <td style="text-align:center;"><input type="checkbox" class="act-row-done-cb" data-idx="${idx}" ${r.done ? "checked" : ""} /></td>
        <td style="text-align:center;font-weight:700;">${idx + 1}</td>
        ${cols.map((c) => `<td><input type="text" class="act-row-cell" data-idx="${idx}" data-col="${EP.escapeHtml(c)}" value="${EP.escapeHtml(r[c] || "")}" /></td>`).join("")}
        <td style="text-align:center;"><button type="button" class="btn btn-danger btn-xs act-row-del" data-idx="${idx}">×</button></td>
      </tr>
    `).join("");

    tbody.querySelectorAll(".act-row-done-cb").forEach((cb) => {
      cb.addEventListener("change", () => {
        const idx = Number(cb.getAttribute("data-idx"));
        EP.updateMasterDb((d) => {
          ensureStepV62Data(d.stepTracker);
          const cur = d.stepTracker.activityLogs[key];
          if (cur && cur.rows[idx]) cur.rows[idx].done = cb.checked;
        });
        renderActivityTab(EP.loadMasterDb());
        renderDashboard(EP.loadMasterDb());
      });
    });

    tbody.querySelectorAll(".act-row-cell").forEach((inp) => {
      inp.addEventListener("change", () => {
        const idx = Number(inp.getAttribute("data-idx"));
        const col = inp.getAttribute("data-col");
        EP.updateMasterDb((d) => {
          ensureStepV62Data(d.stepTracker);
          const cur = d.stepTracker.activityLogs[key];
          if (cur && cur.rows[idx]) cur.rows[idx][col] = inp.value;
        });
      });
    });

    tbody.querySelectorAll(".act-row-del").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-idx"));
        EP.updateMasterDb((d) => {
          ensureStepV62Data(d.stepTracker);
          const cur = d.stepTracker.activityLogs[key];
          if (cur && Array.isArray(cur.rows)) cur.rows.splice(idx, 1);
        });
        renderActivityTab(EP.loadMasterDb());
      });
    });
  }

  function renderMasterTemplatesUI() {
    const db = EP.loadMasterDb();
    const stepData = db.stepTracker;
    ensureStepV62Data(stepData);
    loadTplCollapsedState();

    const container = document.getElementById("step-templates-container");
    if (!container) return;

    const templates = stepData.masterTemplates || [];
    if (!templates.length) {
      container.innerHTML = `<div style="color:var(--text-muted);font-size:0.86rem;">Chưa có Master Template nào.</div>`;
      return;
    }

    container.innerHTML = templates.map((tpl) => {
      const cols = Array.isArray(tpl.columns) ? tpl.columns : ["Day", "Activity"];
      const rows = Array.isArray(tpl.rows) ? tpl.rows : [];
      const isCollapsed = _tplCollapsedIds.has(tpl.id);
      return `
        <div class="tpl-card" data-tpl-id="${EP.escapeHtml(tpl.id)}">
          <div class="tpl-card-header" data-tpl-toggle="${EP.escapeHtml(tpl.id)}" title="Bấm vào thanh tiêu đề để ẩn/hiện mẫu">
            <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:240px;">
              <span class="step-acc-arrow">${isCollapsed ? "▸" : "▾"}</span>
              <input type="text" class="form-input tpl-name-input" data-tpl-id="${EP.escapeHtml(tpl.id)}" value="${EP.escapeHtml(tpl.name)}" style="max-width:260px;font-weight:700;" />
              <span class="badge badge-navy">${rows.length} dòng</span>
            </div>
            <div class="tpl-card-actions" style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-xs tpl-add-col" data-tpl-id="${EP.escapeHtml(tpl.id)}">+ Cột</button>
              <button type="button" class="btn btn-outline btn-xs tpl-add-row" data-tpl-id="${EP.escapeHtml(tpl.id)}">+ Dòng</button>
              <button type="button" class="btn btn-subtle btn-xs tpl-dup" data-tpl-id="${EP.escapeHtml(tpl.id)}">Nhân bản</button>
              <button type="button" class="btn btn-danger btn-xs tpl-del" data-tpl-id="${EP.escapeHtml(tpl.id)}">Xóa</button>
            </div>
          </div>

          <div class="tpl-card-body ${isCollapsed ? "collapsed" : ""}" style="margin-top:10px;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
              ${cols.map((c, ci) => `
                <span class="tpl-col-chip">
                  ${EP.escapeHtml(c)}
                  ${cols.length > 1 ? `<button type="button" class="tpl-del-col" data-tpl-id="${EP.escapeHtml(tpl.id)}" data-col-idx="${ci}" style="border:none;background:none;color:#991B1B;cursor:pointer;font-weight:800;">×</button>` : ""}
                </span>
              `).join("")}
            </div>

            <div style="overflow-x:auto;">
              <table class="act-table">
                <thead>
                  <tr>
                    <th style="width:42px;">#</th>
                    ${cols.map((c) => `<th>${EP.escapeHtml(c)}</th>`).join("")}
                    <th style="width:52px;">Xóa</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows.map((r, ri) => `
                    <tr>
                      <td style="text-align:center;font-weight:700;">${ri + 1}</td>
                      ${cols.map((c) => `<td><input type="text" class="tpl-cell-input" data-tpl-id="${EP.escapeHtml(tpl.id)}" data-row-idx="${ri}" data-col="${EP.escapeHtml(c)}" value="${EP.escapeHtml(r[c] || "")}" /></td>`).join("")}
                      <td style="text-align:center;"><button type="button" class="btn btn-danger btn-xs tpl-del-row" data-tpl-id="${EP.escapeHtml(tpl.id)}" data-row-idx="${ri}">×</button></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }).join("");

    // Click trực tiếp vào thanh tiêu đề để ẩn/hiện độc lập (bỏ qua khi gõ input tên hoặc bấm nút thao tác)
    container.querySelectorAll(".tpl-card-header").forEach((hdr) => {
      hdr.addEventListener("click", (e) => {
        if (e.target.closest("input, button, .tpl-card-actions")) return;
        const tplId = hdr.getAttribute("data-tpl-toggle");
        if (!tplId) return;
        if (_tplCollapsedIds.has(tplId)) _tplCollapsedIds.delete(tplId);
        else _tplCollapsedIds.add(tplId);
        saveTplCollapsedState();
        renderMasterTemplatesUI();
      });
    });

    container.querySelectorAll(".tpl-name-input").forEach((inp) => {
      inp.addEventListener("click", (e) => e.stopPropagation());
      inp.addEventListener("change", () => {
        const id = inp.getAttribute("data-tpl-id");
        EP.updateMasterDb((d) => {
          const t = (d.stepTracker.masterTemplates || []).find((x) => x.id === id);
          if (t) t.name = inp.value.trim() || "Mẫu không tên";
        });
        renderActivityTab(EP.loadMasterDb());
      });
    });

    container.querySelectorAll(".tpl-add-col").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-tpl-id");
        const colName = prompt("Nhập tên cột mới (VD: Checklist, Phút, Link):");
        if (!colName || !colName.trim()) return;
        EP.updateMasterDb((d) => {
          const t = (d.stepTracker.masterTemplates || []).find((x) => x.id === id);
          if (t && !t.columns.includes(colName.trim())) t.columns.push(colName.trim());
        });
        renderMasterTemplatesUI();
      });
    });

    container.querySelectorAll(".tpl-del-col").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-tpl-id");
        const ci = Number(btn.getAttribute("data-col-idx"));
        EP.updateMasterDb((d) => {
          const t = (d.stepTracker.masterTemplates || []).find((x) => x.id === id);
          if (t && t.columns.length > 1) {
            const removed = t.columns.splice(ci, 1)[0];
            (t.rows || []).forEach((r) => delete r[removed]);
          }
        });
        renderMasterTemplatesUI();
      });
    });

    container.querySelectorAll(".tpl-add-row").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-tpl-id");
        EP.updateMasterDb((d) => {
          const t = (d.stepTracker.masterTemplates || []).find((x) => x.id === id);
          if (t) {
            const nr = {};
            t.columns.forEach((c) => { nr[c] = ""; });
            t.rows.push(nr);
          }
        });
        renderMasterTemplatesUI();
      });
    });

    container.querySelectorAll(".tpl-del-row").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-tpl-id");
        const ri = Number(btn.getAttribute("data-row-idx"));
        EP.updateMasterDb((d) => {
          const t = (d.stepTracker.masterTemplates || []).find((x) => x.id === id);
          if (t) t.rows.splice(ri, 1);
        });
        renderMasterTemplatesUI();
      });
    });

    container.querySelectorAll(".tpl-cell-input").forEach((inp) => {
      inp.addEventListener("change", () => {
        const id = inp.getAttribute("data-tpl-id");
        const ri = Number(inp.getAttribute("data-row-idx"));
        const col = inp.getAttribute("data-col");
        EP.updateMasterDb((d) => {
          const t = (d.stepTracker.masterTemplates || []).find((x) => x.id === id);
          if (t && t.rows[ri]) t.rows[ri][col] = inp.value;
        });
      });
    });

    container.querySelectorAll(".tpl-dup").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-tpl-id");
        EP.updateMasterDb((d) => {
          const list = d.stepTracker.masterTemplates || [];
          const src = list.find((x) => x.id === id);
          if (!src) return;
          const copy = JSON.parse(JSON.stringify(src));
          copy.id = "tpl_" + Date.now();
          copy.name = src.name + " (Bản sao)";
          list.push(copy);
        });
        renderMasterTemplatesUI();
        renderActivityTab(EP.loadMasterDb());
      });
    });

    container.querySelectorAll(".tpl-del").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-tpl-id");
        if (!confirm("Xóa Master Template này?")) return;
        EP.updateMasterDb((d) => {
          d.stepTracker.masterTemplates = (d.stepTracker.masterTemplates || []).filter((x) => x.id !== id);
        });
        _tplCollapsedIds.delete(id);
        saveTplCollapsedState();
        renderMasterTemplatesUI();
        renderActivityTab(EP.loadMasterDb());
      });
    });
  }

  function switchStepTab(tabName) {
    const valid = ["dashboard", "weekly", "curriculum", "activity", "settings"];
    const target = valid.includes(tabName) ? tabName : "dashboard";
    try { localStorage.setItem(ACTIVE_TAB_KEY, target); } catch (_) {}

    document.querySelectorAll("[data-step-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-step-tab") === target);
    });
    document.querySelectorAll("#step-main-container .tab-pane").forEach((pane) => {
      pane.classList.toggle("active", pane.id === "step-pane-" + target);
    });

    const db = EP.loadMasterDb();
    if (target === "dashboard") renderDashboard(db);
    if (target === "activity") renderActivityTab(db);
    if (target === "settings") renderMasterTemplatesUI();
  }

  function bindEvents() {
    document.querySelectorAll("[data-step-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchStepTab(btn.getAttribute("data-step-tab")));
    });

    initSettingsAccordions();

    const gotoAct = document.getElementById("btn-dash-goto-activity");
    if (gotoAct) gotoAct.addEventListener("click", () => switchStepTab("activity"));

    const pSel = document.getElementById("step-act-parent-sel");
    const cSel = document.getElementById("step-act-program-sel");
    const lSel = document.getElementById("step-act-lesson-sel");
    const tSel = document.getElementById("step-act-template-sel");

    if (pSel) pSel.addEventListener("change", () => { ACT_STATE.parentGroup = pSel.value; ACT_STATE.program = ""; ACT_STATE.lesson = ""; renderActivityTab(EP.loadMasterDb()); });
    if (cSel) cSel.addEventListener("change", () => { ACT_STATE.program = cSel.value; ACT_STATE.lesson = ""; renderActivityTab(EP.loadMasterDb()); });
    if (lSel) lSel.addEventListener("change", () => { ACT_STATE.lesson = lSel.value; renderActivityTab(EP.loadMasterDb()); });
    if (tSel) tSel.addEventListener("change", () => { ACT_STATE.selectedTemplateId = tSel.value; });

    const btnApplyTpl = document.getElementById("btn-act-apply-template");
    if (btnApplyTpl) {
      btnApplyTpl.addEventListener("click", () => {
        if (!ACT_STATE.lesson) return alert("Vui lòng chọn bài học trước.");
        const db = EP.loadMasterDb();
        const tpl = (db.stepTracker.masterTemplates || []).find((t) => t.id === ACT_STATE.selectedTemplateId);
        if (!tpl) return alert("Chưa chọn Master Template.");
        const key = buildActivityKey(ACT_STATE.parentGroup, ACT_STATE.program, ACT_STATE.lesson);
        EP.updateMasterDb((d) => {
          ensureStepV62Data(d.stepTracker);
          d.stepTracker.activityLogs[key] = {
            columns: [...tpl.columns],
            rows: (tpl.rows || []).map((r) => ({ ...r, done: false }))
          };
        });
        renderActivityTab(EP.loadMasterDb());
        renderDashboard(EP.loadMasterDb());
      });
    }

    const btnAddRow = document.getElementById("btn-act-add-row");
    if (btnAddRow) {
      btnAddRow.addEventListener("click", () => {
        if (!ACT_STATE.lesson) return;
        const key = buildActivityKey(ACT_STATE.parentGroup, ACT_STATE.program, ACT_STATE.lesson);
        EP.updateMasterDb((d) => {
          ensureStepV62Data(d.stepTracker);
          if (!d.stepTracker.activityLogs[key]) {
            d.stepTracker.activityLogs[key] = { columns: ["Day", "Activity", "Note"], rows: [] };
          }
          const cols = d.stepTracker.activityLogs[key].columns;
          const nr = { done: false };
          cols.forEach((c) => { nr[c] = ""; });
          d.stepTracker.activityLogs[key].rows.push(nr);
        });
        renderActivityTab(EP.loadMasterDb());
      });
    }

    const btnResetLesson = document.getElementById("btn-act-reset-lesson");
    if (btnResetLesson) {
      btnResetLesson.addEventListener("click", () => {
        if (!ACT_STATE.lesson) return;
        if (!confirm("Xóa toàn bộ bảng hoạt động của bài này?")) return;
        const key = buildActivityKey(ACT_STATE.parentGroup, ACT_STATE.program, ACT_STATE.lesson);
        EP.updateMasterDb((d) => {
          if (d.stepTracker.activityLogs) delete d.stepTracker.activityLogs[key];
        });
        renderActivityTab(EP.loadMasterDb());
        renderDashboard(EP.loadMasterDb());
      });
    }

    const btnQuickComplete = document.getElementById("btn-act-quick-complete");
    if (btnQuickComplete) {
      btnQuickComplete.addEventListener("click", () => {
        if (!ACT_STATE.lesson) return alert("Vui lòng chọn bài học trước.");
        if (!confirm(`Đánh dấu hoàn thành nhanh "${ACT_STATE.lesson}" và đồng bộ Done sang Tab 3?`)) return;
        EP.updateMasterDb((d) => {
          (d.stepTracker.stages || []).forEach((st) => {
            if (st.program === ACT_STATE.program) {
              (st.lessons || []).forEach((ls) => {
                if (typeof ls === "object" && ls.title === ACT_STATE.lesson) {
                  ls.status = "Done";
                }
              });
            }
          });
        });
        alert("Đã cập nhật trạng thái Done cho bài học ở Tab 3!");
        renderDashboard(EP.loadMasterDb());
      });
    }

    const btnAddTpl = document.getElementById("btn-tpl-add-new");
    if (btnAddTpl) {
      btnAddTpl.addEventListener("click", () => {
        const name = prompt("Tên Master Template mới (VD: Flow 15 ngày, Dictation 5 ngày):");
        if (!name || !name.trim()) return;
        const newId = "tpl_" + Date.now();
        EP.updateMasterDb((d) => {
          ensureStepV62Data(d.stepTracker);
          d.stepTracker.masterTemplates.push({
            id: newId,
            name: name.trim(),
            columns: ["Day", "Activity", "Note"],
            rows: [{ Day: "Day 1", Activity: "", Note: "" }]
          });
        });
        renderMasterTemplatesUI();
        renderActivityTab(EP.loadMasterDb());
      });
    }

    const btnTplCollapseAll = document.getElementById("btn-tpl-collapse-all");
    if (btnTplCollapseAll) {
      btnTplCollapseAll.addEventListener("click", () => {
        const db = EP.loadMasterDb();
        const list = (db.stepTracker && db.stepTracker.masterTemplates) || [];
        _tplCollapsedIds = new Set(list.map((t) => t.id));
        saveTplCollapsedState();
        renderMasterTemplatesUI();
      });
    }

    const btnTplExpandAll = document.getElementById("btn-tpl-expand-all");
    if (btnTplExpandAll) {
      btnTplExpandAll.addEventListener("click", () => {
        _tplCollapsedIds.clear();
        saveTplCollapsedState();
        renderMasterTemplatesUI();
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const db = EP.loadMasterDb();
    if (db && db.stepTracker && ensureStepV62Data(db.stepTracker)) {
      EP.saveMasterDb(db);
    }
    bindEvents();
    renderDashboard(EP.loadMasterDb());
    renderActivityTab(EP.loadMasterDb());
    renderMasterTemplatesUI();
  });
})();
