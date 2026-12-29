// beta/step-extra.js — Step Tracker V6.2 [BETA MIRROR] Curriculum, Lesson Activity Detail & Config/Master Template
(function () {
  "use strict";

  const Core = window.EP_Core;
  const StepCore = window.EP_StepCore;
  if (!Core || !StepCore) return;

  let activeParentId = "";
  let collapsedStages = new Set();
  let initializedCollapse = false;
  let eventsBound = false;

  function getDb() {
    return StepCore.getMasterDB();
  }

  function saveDb(reason) {
    const db = getDb();
    if (typeof window.EP_Save === "function") {
      window.EP_Save(reason || "step_extra_update");
    } else if (Core && typeof Core.saveMasterDB === "function") {
      Core.saveMasterDB(db, reason || "step_extra_update");
    }
  }

  function openDoubleConfirm(opts) {
    if (window.EP_StepMain && typeof window.EP_StepMain.openDoubleConfirm === "function") {
      window.EP_StepMain.openDoubleConfirm(opts);
    } else if (typeof opts.onConfirm === "function") {
      opts.onConfirm();
    }
  }

  function renderCurriculumStats() {
    const step = StepCore.ensureStepState(getDb());
    const tbody = document.getElementById("step-curriculum-stats-tbody");
    if (!tbody) return;

    const breakdown = StepCore.computeCurriculumBreakdown(step);
    tbody.innerHTML = breakdown
      .map((r) => {
        return (
          "<tr>" +
          "<td><strong>" + StepCore.escapeHtml(r.parentName || "Khác") + "</strong></td>" +
          '<td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' +
          StepCore.escapeHtml(r.color || "#002D62") +
          ';margin-right:6px;"></span>' +
          StepCore.escapeHtml(r.programName || r.programId) +
          "</td>" +
          "<td><strong>" + (Number(r.hours) || 0).toFixed(1) + " giờ</strong></td>" +
          "<td>" + (Number(r.days) || 0) + " ngày</td>" +
          "<td>" + (Number(r.goodSlots) || 0) + " slot</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function isStageCompleted(stage) {
    const lessons = Array.isArray(stage.lessons) ? stage.lessons : [];
    if (!lessons.length) return false;
    return lessons.every((l) => typeof l === "object" && l.done === true);
  }

  function isStageUnlocked(step, stage) {
    const sameGroup = (step.stages || []).filter((s) => s.programId === stage.programId);
    const idx = sameGroup.findIndex((s) => s.id === stage.id);
    if (idx <= 0) return true;
    return isStageCompleted(sameGroup[idx - 1]);
  }

  function renderCurriculumStages() {
    const step = StepCore.ensureStepState(getDb());

    const tabsBar = document.getElementById("step-parent-tabs-bar");
    const container = document.getElementById("step-stages-container");
    if (!tabsBar || !container) return;

    const parents = step.programParents || [];
    const programs = step.programs || [];

    if (!activeParentId && parents.length) {
      activeParentId = parents[0].id;
    }

    const progMap = new Map(programs.map((p) => [p.id, p]));

    tabsBar.innerHTML = parents
      .map((pg) => {
        const childIds = new Set(programs.filter((c) => c.parentId === pg.id).map((c) => c.id));
        const cnt = (step.stages || []).filter((s) => childIds.has(s.programId)).length;
        const isActive = pg.id === activeParentId;
        return (
          '<button type="button" class="parent-tab-btn ' +
          (isActive ? "active" : "") +
          '" data-parent-tab="' +
          pg.id +
          '">' +
          StepCore.escapeHtml(pg.name) +
          ' <span class="ptab-count">' +
          cnt +
          "</span></button>"
        );
      })
      .join("");

    const activeChildIds = new Set(programs.filter((c) => c.parentId === activeParentId).map((c) => c.id));
    const stages = (step.stages || []).filter((s) => activeChildIds.has(s.programId));

    if (!initializedCollapse) {
      initializedCollapse = true;
      stages.forEach((st, idx) => {
        if (idx > 0 && isStageCompleted(st)) collapsedStages.add(st.id);
      });
    }

    if (!stages.length) {
      container.innerHTML =
        '<div class="card" style="background:#F8FAFC;text-align:center;color:var(--text-muted);">Chưa có giai đoạn nào cho Bộ Giáo Trình Lớn này. Bấm <b>➕ Thêm giai đoạn</b> để tạo.</div>';
      return;
    }

    container.innerHTML = stages
      .map((st) => {
        const prog = progMap.get(st.programId) || { name: st.programId, color: "#002D62" };
        const unlocked = isStageUnlocked(step, st);
        const lessons = Array.isArray(st.lessons) ? st.lessons : [];
        const doneCount = lessons.filter((l) => typeof l === "object" && l.done).length;
        const pct = lessons.length ? Math.round((doneCount / lessons.length) * 100) : 0;
        const isCollapsed = collapsedStages.has(st.id);

        const lessonChips = lessons
          .map((l, li) => {
            const name = typeof l === "string" ? l : l.name;
            const done = typeof l === "object" && l.done === true;
            return (
              '<label style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:6px;border:1px solid ' +
              (done ? "#86EFAC" : "var(--border)") +
              ";background:" +
              (done ? "#DCFCE7" : "#fff") +
              ';font-size:0.84rem;cursor:' +
              (unlocked ? "pointer" : "not-allowed") +
              ';">' +
              '<input type="checkbox" class="stage-lesson-chk" data-stage-id="' +
              st.id +
              '" data-lesson-idx="' +
              li +
              '" ' +
              (done ? "checked" : "") +
              " " +
              (unlocked ? "" : "disabled") +
              " />" +
              '<span style="' +
              (done ? "text-decoration:line-through;color:#166534;font-weight:700;" : "font-weight:600;") +
              '">' +
              StepCore.escapeHtml(name) +
              "</span></label>"
            );
          })
          .join("");

        return (
          '<div class="card ' +
          (unlocked ? "" : "stage-locked-box") +
          '" style="border-left:4px solid ' +
          StepCore.escapeHtml(prog.color || "#002D62") +
          ';margin-bottom:10px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">' +
          "<div>" +
          '<span class="badge ' +
          (unlocked ? "badge-navy" : "badge-warn") +
          '" style="margin-right:6px;">' +
          (unlocked ? "🔓 Đã mở khóa" : "🔒 Chờ hoàn thành giai đoạn trước") +
          "</span>" +
          "<strong>" +
          StepCore.escapeHtml(st.name) +
          "</strong>" +
          ' <span style="font-size:0.82rem;color:var(--text-muted);">(' +
          StepCore.escapeHtml(prog.name) +
          " • " +
          doneCount +
          "/" +
          lessons.length +
          " = " +
          pct +
          "%)</span>" +
          (st.goal
            ? '<div style="font-size:0.8rem;color:var(--text-muted);margin-top:3px;">Mục tiêu: ' +
              StepCore.escapeHtml(st.goal) +
              "</div>"
            : "") +
          "</div>" +
          '<div style="display:flex;gap:6px;">' +
          '<button type="button" class="btn btn-xs btn-subtle btn-toggle-stage" data-stage-id="' +
          st.id +
          '">' +
          (isCollapsed ? "▸ Mở" : "▾ Thu gọn") +
          "</button>" +
          '<button type="button" class="btn btn-xs btn-danger btn-del-stage" data-stage-id="' +
          st.id +
          '">Xóa</button>' +
          "</div></div>" +
          (isCollapsed
            ? ""
            : '<div style="display:flex;flex-wrap:wrap;gap:7px;margin-top:10px;">' +
              (lessonChips || '<span style="color:var(--text-muted);font-size:0.82rem;">Chưa có bài học.</span>') +
              "</div>") +
          "</div>"
        );
      })
      .join("");
  }

  function renderLessonDetailTab() {
    const step = StepCore.ensureStepState(getDb());

    const selParent = document.getElementById("step-ld-parent-select");
    const selChild = document.getElementById("step-ld-child-select");
    const selLesson = document.getElementById("step-ld-lesson-select");
    const selTpl = document.getElementById("step-ld-template-select");
    const thead = document.getElementById("step-ld-thead");
    const tbody = document.getElementById("step-ld-tbody");
    const badge = document.getElementById("step-ld-status-badge");
    if (!selParent || !selChild || !selLesson || !selTpl || !thead || !tbody) return;

    const parents = step.programParents || [];
    const programs = step.programs || [];
    const ref = step.activeLessonRef || {};

    let parentId = ref.parentId;
    if (!parents.some((g) => g.id === parentId)) {
      parentId = parents[0] ? parents[0].id : "";
    }

    selParent.innerHTML = parents
      .map((g) => '<option value="' + g.id + '" ' + (g.id === parentId ? "selected" : "") + ">" + StepCore.escapeHtml(g.name) + "</option>")
      .join("");

    const children = programs.filter((c) => c.parentId === parentId);
    let childId = ref.childId;
    if (!children.some((c) => c.id === childId)) {
      childId = children[0] ? children[0].id : "";
    }

    selChild.innerHTML = children.length
      ? children
          .map((c) => '<option value="' + c.id + '" ' + (c.id === childId ? "selected" : "") + ">" + StepCore.escapeHtml(c.name) + "</option>")
          .join("")
      : '<option value="">— Không có giáo trình con —</option>';

    const matchingStages = (step.stages || []).filter((s) => s.programId === childId);
    const lessonOptions = [];
    matchingStages.forEach((st) => {
      (st.lessons || []).forEach((l) => {
        const name = typeof l === "string" ? l : l.name;
        const done = typeof l === "object" && l.done === true;
        lessonOptions.push({ stageId: st.id, stageName: st.name, name, done });
      });
    });

    const currentOpt = lessonOptions.find((o) => o.stageId === ref.stageId && o.name === ref.lessonName) || lessonOptions[0];

    selLesson.innerHTML = lessonOptions.length
      ? lessonOptions
          .map((o, i) => {
            const selected = currentOpt && o.stageId === currentOpt.stageId && o.name === currentOpt.name;
            return (
              '<option value="' +
              i +
              '" ' +
              (selected ? "selected" : "") +
              ">" +
              StepCore.escapeHtml(o.name) +
              (o.done ? " (✓ Done)" : "") +
              " — " +
              StepCore.escapeHtml(o.stageName) +
              "</option>"
            );
          })
          .join("")
      : '<option value="">— Chưa có bài học ở Tab 3 —</option>';

    if (!currentOpt) {
      thead.innerHTML = "";
      tbody.innerHTML = '<tr><td style="text-align:center;color:var(--text-muted);padding:16px;">Hãy thêm giai đoạn & danh sách bài học ở Tab 3 trước.</td></tr>';
      if (badge) badge.textContent = "0 / 0 bước";
      return;
    }

    step.activeLessonRef = {
      parentId,
      childId,
      stageId: currentOpt.stageId,
      lessonName: currentOpt.name
    };

    const lessonKey = currentOpt.stageId + "::" + currentOpt.name;
    const templates = step.activityTemplates || [];
    const storedAct = StepCore.getOrCreateLessonActivity(step, lessonKey, templates[0]?.id);
    const activeTpl = templates.find((t) => t.id === storedAct.templateId) || templates[0];
    storedAct.templateId = activeTpl ? activeTpl.id : "";

    selTpl.innerHTML = templates
      .map((t) => '<option value="' + t.id + '" ' + (activeTpl && t.id === activeTpl.id ? "selected" : "") + ">" + StepCore.escapeHtml(t.name) + "</option>")
      .join("");

    const cols = activeTpl ? activeTpl.columns || [] : [];
    thead.innerHTML =
      "<tr>" +
      '<th style="width:54px;">Xong</th>' +
      '<th style="min-width:190px;">Bước hoạt động</th>' +
      cols.map((c) => '<th style="min-width:120px;">' + StepCore.escapeHtml(c.label) + "</th>").join("") +
      '<th style="width:60px;">Xóa</th>' +
      "</tr>";

    const rows = storedAct.rows || [];
    const doneRows = rows.filter((r) => r.done).length;
    if (badge) badge.textContent = doneRows + " / " + rows.length + " bước" + (currentOpt.done ? " • Đã Done ở Tab 3" : "");

    tbody.innerHTML = rows
      .map((r, ri) => {
        const colCells = cols
          .map((c) => {
            const val = (r.values && r.values[c.id]) || "";
            return (
              '<td><input type="text" class="ld-val-input" data-row-idx="' +
              ri +
              '" data-col-id="' +
              StepCore.escapeHtml(c.id) +
              '" value="' +
              StepCore.escapeHtml(val) +
              '" /></td>'
            );
          })
          .join("");
        return (
          '<tr class="' +
          (r.done ? "act-row-done" : "") +
          '">' +
          '<td><input type="checkbox" class="ld-done-chk" data-row-idx="' +
          ri +
          '" ' +
          (r.done ? "checked" : "") +
          " /></td>" +
          '<td><input type="text" class="ld-step-input" data-row-idx="' +
          ri +
          '" value="' +
          StepCore.escapeHtml(r.stepName || "") +
          '" /></td>' +
          colCells +
          '<td><button type="button" class="btn btn-xs btn-danger btn-ld-del-row" data-row-idx="' +
          ri +
          '">✖</button></td>' +
          "</tr>"
        );
      })
      .join("");
  }

  function renderSettingsAndTemplates() {
    const step = StepCore.ensureStepState(getDb());

    const startInput = document.getElementById("step-cfg-start-date");
    const minsInput = document.getElementById("step-cfg-slot-mins");
    const targetInput = document.getElementById("step-cfg-weekly-target");
    if (startInput) startInput.value = step.startDate || "07/09/2026";
    if (minsInput) minsInput.value = step.slotMinutes || 25;
    if (targetInput) targetInput.value = step.weeklyTargetHours || 15;

    const slotsTbody = document.getElementById("step-slots-tbody");
    if (slotsTbody) {
      slotsTbody.innerHTML = (step.slots || [])
        .map((s, i) => {
          const swatches = StepCore.SCIENTIFIC_PALETTE.map((hex) => {
            const active = (s.color || "").toLowerCase() === hex.toLowerCase();
            return (
              '<button type="button" class="swatch-btn ' +
              (active ? "active" : "") +
              '" data-slot-idx="' +
              i +
              '" data-color="' +
              hex +
              '" style="background:' +
              hex +
              ';" title="' +
              hex +
              '"></button>'
            );
          }).join("");

          return (
            "<tr>" +
            "<td>" + (i + 1) + "</td>" +
            '<td><input type="text" class="form-control slot-where-input" data-slot-idx="' + i + '" value="' + StepCore.escapeHtml(s.where || "") + '" /></td>' +
            '<td><input type="text" class="form-control slot-name-input" data-slot-idx="' + i + '" value="' + StepCore.escapeHtml(s.name || "") + '" /></td>' +
            '<td><div class="swatch-row">' +
            swatches +
            '<input type="color" class="slot-color-picker" data-slot-idx="' +
            i +
            '" value="' +
            StepCore.escapeHtml(s.color || "#3B82F6") +
            '" style="width:26px;height:22px;border:1px solid var(--border);border-radius:4px;cursor:pointer;" />' +
            "</div></td>" +
            '<td><input type="checkbox" class="slot-enabled-chk" data-slot-idx="' + i + '" ' + (s.enabled !== false ? "checked" : "") + " /></td>" +
            '<td><button type="button" class="btn btn-xs btn-danger btn-del-slot" data-slot-idx="' + i + '">✖</button></td>' +
            "</tr>"
          );
        })
        .join("");
    }

    const parents = step.programParents || [];
    const programs = step.programs || [];
    const childSel = document.getElementById("step-child-pgroup-select");
    if (childSel) {
      const curVal = childSel.value;
      childSel.innerHTML = parents
        .map((g) => '<option value="' + g.id + '" ' + (g.id === curVal ? "selected" : "") + ">" + StepCore.escapeHtml(g.name) + "</option>")
        .join("");
    }

    const treeEl = document.getElementById("step-program-groups-tree");
    if (treeEl) {
      treeEl.innerHTML = parents
        .map((pg) => {
          const children = programs.filter((c) => c.parentId === pg.id);
          const childHtml = children
            .map(
              (ch) =>
                '<div style="display:inline-flex;align-items:center;gap:6px;padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:#fff;margin:3px;">' +
                '<input type="color" class="pchild-color-input" data-pid="' + StepCore.escapeHtml(ch.id) + '" value="' + StepCore.escapeHtml(ch.color || "#3F7D6A") + '" style="width:24px;height:22px;border:none;cursor:pointer;" />' +
                '<input type="text" class="form-control pchild-name-input" data-pid="' + StepCore.escapeHtml(ch.id) + '" value="' + StepCore.escapeHtml(ch.name || "") + '" style="width:140px;padding:3px 6px;height:28px;" />' +
                '<button type="button" class="btn btn-xs btn-danger btn-del-pchild" data-pid="' + StepCore.escapeHtml(ch.id) + '">✖</button>' +
                "</div>"
            )
            .join("");

          return (
            '<div class="tpl-card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">' +
            '<input type="text" class="form-control pgroup-name-input" data-gid="' + StepCore.escapeHtml(pg.id) + '" value="' + StepCore.escapeHtml(pg.name || "") + '" style="max-width:300px;font-weight:700;" />' +
            '<button type="button" class="btn btn-xs btn-danger btn-del-pgroup" data-gid="' + StepCore.escapeHtml(pg.id) + '">Xóa Bộ Lớn</button>' +
            "</div>" +
            '<div style="display:flex;flex-wrap:wrap;gap:4px;">' +
            (childHtml || '<span style="font-size:0.8rem;color:var(--text-muted);">Chưa có giáo trình con.</span>') +
            "</div></div>"
          );
        })
        .join("");
    }

    const tplContainer = document.getElementById("step-templates-container");
    if (tplContainer) {
      const templates = step.activityTemplates || [];
      tplContainer.innerHTML = templates
        .map((tpl, ti) => {
          const colsHtml = (tpl.columns || [])
            .map(
              (col, ci) =>
                '<div class="tpl-col-chip">' +
                '<input type="text" class="form-control tpl-col-label" data-ti="' + ti + '" data-ci="' + ci + '" value="' + StepCore.escapeHtml(col.label || "") + '" style="width:130px;padding:3px 6px;height:26px;font-size:0.8rem;" />' +
                '<button type="button" class="btn btn-xs btn-danger btn-del-tpl-col" data-ti="' + ti + '" data-ci="' + ci + '" title="Xóa cột">✖</button>' +
                "</div>"
            )
            .join("");

          return (
            '<div class="tpl-card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">' +
            '<input type="text" class="form-control tpl-name-input" data-ti="' + ti + '" value="' + StepCore.escapeHtml(tpl.name || "") + '" style="max-width:340px;font-weight:700;" />' +
            '<div style="display:flex;gap:6px;">' +
            '<button type="button" class="btn btn-xs btn-outline btn-add-tpl-col" data-ti="' + ti + '">➕ Thêm cột</button>' +
            (templates.length > 1
              ? '<button type="button" class="btn btn-xs btn-danger btn-del-tpl" data-ti="' + ti + '">Xóa Template</button>'
              : "") +
            "</div></div>" +
            '<div style="display:flex;flex-wrap:wrap;gap:6px;">' +
            colsHtml +
            "</div></div>"
          );
        })
        .join("");
    }
  }

  function populateStageProgramSelect() {
    const step = StepCore.ensureStepState(getDb());
    const sel = document.getElementById("step-stage-program");
    if (!sel) return;
    const parentMap = new Map((step.programParents || []).map((p) => [p.id, p]));
    sel.innerHTML = (step.programs || [])
      .map((p) => {
        const parent = parentMap.get(p.parentId);
        const label = (parent ? parent.name + " – " : "") + p.name;
        return '<option value="' + p.id + '">' + StepCore.escapeHtml(label) + "</option>";
      })
      .join("");
  }

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    document.getElementById("step-parent-tabs-bar")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-parent-tab]");
      if (!btn) return;
      activeParentId = btn.dataset.parentTab;
      renderCurriculumStages();
    });

    const stagesBox = document.getElementById("step-stages-container");
    stagesBox?.addEventListener("click", (e) => {
      const toggleBtn = e.target.closest(".btn-toggle-stage");
      if (toggleBtn) {
        const sid = toggleBtn.dataset.stageId;
        if (collapsedStages.has(sid)) collapsedStages.delete(sid);
        else collapsedStages.add(sid);
        renderCurriculumStages();
        return;
      }

      const delBtn = e.target.closest(".btn-del-stage");
      if (delBtn) {
        const sid = delBtn.dataset.stageId;
        openDoubleConfirm({
          title: "⚠️ Xóa Giai Đoạn",
          msg1: "Bạn đang yêu cầu xóa giai đoạn này khỏi Lộ Trình Giáo Trình.",
          msg2: "Xác nhận lần 2: toàn bộ danh sách bài học trong giai đoạn này sẽ bị xóa vĩnh viễn.",
          onConfirm: () => {
            const step = StepCore.ensureStepState(getDb());
            step.stages = (step.stages || []).filter((s) => s.id !== sid);
            saveDb("step_delete_stage");
            renderAll();
          }
        });
      }
    });

    stagesBox?.addEventListener("change", (e) => {
      const chk = e.target.closest(".stage-lesson-chk");
      if (!chk) return;
      const sid = chk.dataset.stageId;
      const li = Number(chk.dataset.lessonIdx);
      const step = StepCore.ensureStepState(getDb());
      const st = (step.stages || []).find((s) => s.id === sid);
      if (!st || !Array.isArray(st.lessons)) return;
      const cur = st.lessons[li];
      const name = typeof cur === "string" ? cur : cur.name;
      st.lessons[li] = { name, done: chk.checked };
      saveDb("step_lesson_tick");
      renderCurriculumStages();
      renderLessonDetailTab();
    });

    document.getElementById("btn-step-collapse-all-stages")?.addEventListener("click", () => {
      const step = StepCore.ensureStepState(getDb());
      (step.stages || []).forEach((s) => collapsedStages.add(s.id));
      renderCurriculumStages();
    });
    document.getElementById("btn-step-expand-all-stages")?.addEventListener("click", () => {
      collapsedStages.clear();
      renderCurriculumStages();
    });

    const stageModal = document.getElementById("modal-step-add-stage");
    document.getElementById("btn-step-open-add-stage")?.addEventListener("click", () => {
      populateStageProgramSelect();
      stageModal?.classList.add("show");
    });
    document.getElementById("btn-close-stage-x")?.addEventListener("click", () => stageModal?.classList.remove("show"));
    document.getElementById("btn-close-stage-cancel")?.addEventListener("click", () => stageModal?.classList.remove("show"));

    document.getElementById("btn-save-new-stage")?.addEventListener("click", () => {
      const step = StepCore.ensureStepState(getDb());
      const programId = document.getElementById("step-stage-program")?.value || "";
      const name = (document.getElementById("step-stage-name")?.value || "").trim() || "Giai đoạn mới";
      const goal = (document.getElementById("step-stage-goal")?.value || "").trim();
      const rawList = (document.getElementById("step-stage-custom-list")?.value || "")
        .split(/\r?\n/)
        .map((x) => x.trim())
        .filter(Boolean);
      const prefix = (document.getElementById("step-stage-prefix")?.value || "Session").trim();
      const count = Math.max(1, Math.min(200, Number(document.getElementById("step-stage-count")?.value) || 10));

      const names = rawList.length
        ? rawList
        : Array.from({ length: count }, (_, i) => prefix + " " + (i + 1));

      step.stages.push({
        id: StepCore.uid("stage"),
        programId,
        name,
        goal,
        lessons: names.map((n) => ({ name: n, done: false }))
      });
      saveDb("step_add_stage");
      stageModal?.classList.remove("show");
      renderAll();
    });

    // Tab 4
    document.getElementById("step-ld-parent-select")?.addEventListener("change", (e) => {
      const step = StepCore.ensureStepState(getDb());
      step.activeLessonRef.parentId = e.target.value;
      step.activeLessonRef.childId = "";
      step.activeLessonRef.stageId = "";
      step.activeLessonRef.lessonName = "";
      saveDb("step_ld_parent");
      renderAll();
    });

    document.getElementById("step-ld-child-select")?.addEventListener("change", (e) => {
      const step = StepCore.ensureStepState(getDb());
      step.activeLessonRef.childId = e.target.value;
      step.activeLessonRef.stageId = "";
      step.activeLessonRef.lessonName = "";
      saveDb("step_ld_child");
      renderAll();
    });

    document.getElementById("step-ld-lesson-select")?.addEventListener("change", (e) => {
      const step = StepCore.ensureStepState(getDb());
      const childId = step.activeLessonRef.childId;
      const matchingStages = (step.stages || []).filter((s) => s.programId === childId);
      const opts = [];
      matchingStages.forEach((st) => {
        (st.lessons || []).forEach((l) => {
          opts.push({ stageId: st.id, name: typeof l === "string" ? l : l.name });
        });
      });
      const picked = opts[Number(e.target.value)];
      if (picked) {
        step.activeLessonRef.stageId = picked.stageId;
        step.activeLessonRef.lessonName = picked.name;
        saveDb("step_ld_lesson");
        renderAll();
      }
    });

    document.getElementById("step-ld-template-select")?.addEventListener("change", (e) => {
      const step = StepCore.ensureStepState(getDb());
      const ref = step.activeLessonRef;
      const key = ref.stageId + "::" + ref.lessonName;
      const act = StepCore.getOrCreateLessonActivity(step, key, e.target.value);
      act.templateId = e.target.value;
      saveDb("step_ld_tpl");
      renderLessonDetailTab();
    });

    document.getElementById("btn-step-ld-add-row")?.addEventListener("click", () => {
      const step = StepCore.ensureStepState(getDb());
      const ref = step.activeLessonRef;
      if (!ref.lessonName) return;
      const key = ref.stageId + "::" + ref.lessonName;
      const act = StepCore.getOrCreateLessonActivity(step, key, step.activityTemplates[0]?.id);
      act.rows.push({
        id: StepCore.uid("act"),
        stepName: "Bước mới",
        done: false,
        values: {}
      });
      saveDb("step_ld_add_row");
      renderLessonDetailTab();
    });

    const ldTbody = document.getElementById("step-ld-tbody");
    ldTbody?.addEventListener("change", (e) => {
      const step = StepCore.ensureStepState(getDb());
      const ref = step.activeLessonRef;
      const key = ref.stageId + "::" + ref.lessonName;
      const act = step.lessonActivities[key];
      if (!act) return;

      const chk = e.target.closest(".ld-done-chk");
      if (chk) {
        const idx = Number(chk.dataset.rowIdx);
        if (act.rows[idx]) act.rows[idx].done = chk.checked;
        saveDb("step_ld_tick");
        renderLessonDetailTab();
        return;
      }

      const stepInp = e.target.closest(".ld-step-input");
      if (stepInp) {
        const idx = Number(stepInp.dataset.rowIdx);
        if (act.rows[idx]) act.rows[idx].stepName = stepInp.value;
        saveDb("step_ld_edit_step");
        return;
      }

      const valInp = e.target.closest(".ld-val-input");
      if (valInp) {
        const idx = Number(valInp.dataset.rowIdx);
        const colId = valInp.dataset.colId;
        if (act.rows[idx]) {
          if (!act.rows[idx].values) act.rows[idx].values = {};
          act.rows[idx].values[colId] = valInp.value;
        }
        saveDb("step_ld_edit_val");
      }
    });

    ldTbody?.addEventListener("click", (e) => {
      const btn = e.target.closest(".btn-ld-del-row");
      if (!btn) return;
      const idx = Number(btn.dataset.rowIdx);
      const step = StepCore.ensureStepState(getDb());
      const ref = step.activeLessonRef;
      const key = ref.stageId + "::" + ref.lessonName;
      const act = step.lessonActivities[key];
      if (!act || !act.rows[idx]) return;
      act.rows.splice(idx, 1);
      saveDb("step_ld_del_row");
      renderLessonDetailTab();
    });

    document.getElementById("btn-step-ld-quick-done")?.addEventListener("click", () => {
      const step = StepCore.ensureStepState(getDb());
      const ref = step.activeLessonRef || {};
      if (!ref.stageId || !ref.lessonName) return;

      openDoubleConfirm({
        title: "⚡ Hoàn Thành Nhanh / Rút Ngắn Lộ Trình",
        msg1: 'Đánh dấu tất cả bước của bài "' + ref.lessonName + '" hoàn tất và đồng bộ Done sang Tab 3?',
        msg2: 'Xác nhận lần 2: bài "' + ref.lessonName + '" sẽ được đánh dấu Done ngay trên Lộ Trình Giáo Trình (Tab 3).',
        onConfirm: () => {
          const curStep = StepCore.ensureStepState(getDb());
          const curRef = curStep.activeLessonRef || {};
          const key = curRef.stageId + "::" + curRef.lessonName;
          const act = curStep.lessonActivities[key];
          if (act && Array.isArray(act.rows)) {
            act.rows.forEach((r) => {
              r.done = true;
            });
          }
          StepCore.markLessonDoneInStages(curStep, curRef.stageId, curRef.lessonName);
          saveDb("step_quick_done_sync");
          renderAll();
        }
      });
    });

    // Tab 5
    document.getElementById("btn-step-save-general")?.addEventListener("click", () => {
      const step = StepCore.ensureStepState(getDb());
      step.startDate = (document.getElementById("step-cfg-start-date")?.value || "07/09/2026").trim();
      step.slotMinutes = Math.max(5, Number(document.getElementById("step-cfg-slot-mins")?.value) || 25);
      step.weeklyTargetHours = Math.max(1, Number(document.getElementById("step-cfg-weekly-target")?.value) || 15);
      saveDb("step_save_general");
      renderAll();
    });

    document.getElementById("btn-step-add-slot")?.addEventListener("click", () => {
      const step = StepCore.ensureStepState(getDb());
      const idx = (step.slots || []).length + 1;
      step.slots.push({
        id: StepCore.uid("slot"),
        where: "Desk",
        name: "Slot " + idx,
        color: StepCore.SCIENTIFIC_PALETTE[(idx - 1) % StepCore.SCIENTIFIC_PALETTE.length],
        enabled: true
      });
      saveDb("step_add_slot");
      renderAll();
    });

    document.getElementById("btn-step-reset-slot-colors")?.addEventListener("click", () => {
      const step = StepCore.ensureStepState(getDb());
      (step.slots || []).forEach((s, i) => {
        s.color = StepCore.SCIENTIFIC_PALETTE[i % StepCore.SCIENTIFIC_PALETTE.length];
      });
      saveDb("step_reset_slot_colors");
      renderAll();
    });

    const slotsTbody = document.getElementById("step-slots-tbody");
    slotsTbody?.addEventListener("click", (e) => {
      const sw = e.target.closest(".swatch-btn");
      if (sw) {
        const idx = Number(sw.dataset.slotIdx);
        const step = StepCore.ensureStepState(getDb());
        if (step.slots[idx]) {
          step.slots[idx].color = sw.dataset.color;
          saveDb("step_slot_swatch");
          renderAll();
        }
        return;
      }
      const del = e.target.closest(".btn-del-slot");
      if (del) {
        const idx = Number(del.dataset.slotIdx);
        const step = StepCore.ensureStepState(getDb());
        step.slots.splice(idx, 1);
        saveDb("step_del_slot");
        renderAll();
      }
    });

    slotsTbody?.addEventListener("change", (e) => {
      const step = StepCore.ensureStepState(getDb());
      const idx = Number(e.target.dataset.slotIdx);
      const s = step.slots[idx];
      if (!s) return;
      if (e.target.classList.contains("slot-where-input")) s.where = e.target.value;
      else if (e.target.classList.contains("slot-name-input")) s.name = e.target.value;
      else if (e.target.classList.contains("slot-color-picker")) s.color = e.target.value;
      else if (e.target.classList.contains("slot-enabled-chk")) s.enabled = e.target.checked;
      saveDb("step_slot_edit");
      renderAll();
    });

    document.getElementById("btn-step-add-pgroup")?.addEventListener("click", () => {
      const inp = document.getElementById("step-new-pgroup-name");
      const name = (inp?.value || "").trim();
      if (!name) return;
      const step = StepCore.ensureStepState(getDb());
      step.programParents.push({ id: StepCore.uid("pg"), name });
      inp.value = "";
      saveDb("step_add_pgroup");
      renderAll();
    });

    document.getElementById("btn-step-add-pchild")?.addEventListener("click", () => {
      const pgId = document.getElementById("step-child-pgroup-select")?.value;
      const inp = document.getElementById("step-new-pchild-name");
      const colorInp = document.getElementById("step-new-pchild-color");
      const name = (inp?.value || "").trim();
      if (!pgId || !name) return;
      const step = StepCore.ensureStepState(getDb());
      step.programs.push({
        id: StepCore.uid("pr"),
        parentId: pgId,
        name,
        color: colorInp?.value || "#3F7D6A"
      });
      inp.value = "";
      saveDb("step_add_pchild");
      renderAll();
    });

    const treeEl = document.getElementById("step-program-groups-tree");
    treeEl?.addEventListener("change", (e) => {
      const step = StepCore.ensureStepState(getDb());
      if (e.target.classList.contains("pgroup-name-input")) {
        const gid = e.target.dataset.gid;
        const pg = (step.programParents || []).find((p) => p.id === gid);
        if (pg) pg.name = e.target.value;
      } else if (e.target.classList.contains("pchild-name-input")) {
        const pid = e.target.dataset.pid;
        const pr = (step.programs || []).find((p) => p.id === pid);
        if (pr) pr.name = e.target.value;
      } else if (e.target.classList.contains("pchild-color-input")) {
        const pid = e.target.dataset.pid;
        const pr = (step.programs || []).find((p) => p.id === pid);
        if (pr) pr.color = e.target.value;
      }
      saveDb("step_prog_edit");
      renderAll();
    });

    treeEl?.addEventListener("click", (e) => {
      const step = StepCore.ensureStepState(getDb());
      const delPg = e.target.closest(".btn-del-pgroup");
      if (delPg) {
        const gid = delPg.dataset.gid;
        step.programParents = (step.programParents || []).filter((p) => p.id !== gid);
        step.programs = (step.programs || []).filter((p) => p.parentId !== gid);
        saveDb("step_del_pgroup");
        renderAll();
        return;
      }
      const delCh = e.target.closest(".btn-del-pchild");
      if (delCh) {
        const pid = delCh.dataset.pid;
        step.programs = (step.programs || []).filter((p) => p.id !== pid);
        saveDb("step_del_pchild");
        renderAll();
      }
    });

    document.getElementById("btn-step-add-tpl")?.addEventListener("click", () => {
      const inp = document.getElementById("step-new-tpl-name");
      const name = (inp?.value || "").trim() || "Template mới";
      const step = StepCore.ensureStepState(getDb());
      step.activityTemplates.push({
        id: StepCore.uid("tpl"),
        name,
        columns: [
          { id: StepCore.uid("col"), label: "Tốc độ" },
          { id: StepCore.uid("col"), label: "Main Audio" },
          { id: StepCore.uid("col"), label: "Mini-Story" }
        ]
      });
      inp.value = "";
      saveDb("step_add_tpl");
      renderAll();
    });

    const tplContainer = document.getElementById("step-templates-container");
    tplContainer?.addEventListener("change", (e) => {
      const step = StepCore.ensureStepState(getDb());
      const ti = Number(e.target.dataset.ti);
      const tpl = step.activityTemplates[ti];
      if (!tpl) return;
      if (e.target.classList.contains("tpl-name-input")) tpl.name = e.target.value;
      else if (e.target.classList.contains("tpl-col-label")) {
        const ci = Number(e.target.dataset.ci);
        if (tpl.columns[ci]) tpl.columns[ci].label = e.target.value;
      }
      saveDb("step_tpl_edit");
      renderLessonDetailTab();
    });

    tplContainer?.addEventListener("click", (e) => {
      const step = StepCore.ensureStepState(getDb());
      const ti = Number(e.target.dataset.ti);
      const tpl = step.activityTemplates[ti];
      if (!tpl) return;

      if (e.target.closest(".btn-add-tpl-col")) {
        tpl.columns.push({ id: StepCore.uid("col"), label: "Cột mới" });
        saveDb("step_add_tpl_col");
        renderAll();
        return;
      }
      if (e.target.closest(".btn-del-tpl-col")) {
        const ci = Number(e.target.closest(".btn-del-tpl-col").dataset.ci);
        if (tpl.columns.length > 1) {
          tpl.columns.splice(ci, 1);
          saveDb("step_del_tpl_col");
          renderAll();
        }
        return;
      }
      if (e.target.closest(".btn-del-tpl")) {
        if (step.activityTemplates.length > 1) {
          step.activityTemplates.splice(ti, 1);
          saveDb("step_del_tpl");
          renderAll();
        }
      }
    });
  }

  function renderAll() {
    renderCurriculumStats();
    renderCurriculumStages();
    renderLessonDetailTab();
    renderSettingsAndTemplates();
  }

  function init() {
    StepCore.ensureStepState(getDb());
    bindEvents();
    renderAll();
  }

  window.EP_StepExtra = {
    init,
    renderAll,
    renderCurriculumStats,
    renderCurriculumStages,
    renderLessonDetailTab,
    renderSettingsAndTemplates
  };

  // Run immediately (drive-sync.js loads scripts dynamically after DOMContentLoaded)
  init();

  window.addEventListener("ep-db-updated", () => {
    renderAll();
  });
})();
