// beta/step-main.js — Step Tracker V6.2 [BETA MIRROR] Dashboard & Weekly Timesheet
(function () {
  "use strict";

  const Core = window.EP_Core;
  const StepCore = window.EP_StepCore;
  if (!Core || !StepCore) return;

  const STATUS_CYCLE = ["", "Good", "Inprocess", "Bad", "Ignore"];
  const STATUS_SHORT = {
    "": "—",
    Good: "Good",
    Inprocess: "Inproc",
    Bad: "Bad",
    Ignore: "Ign"
  };

  let currentWeekIndex = 0;
  let activeTab = "dashboard";
  let viewMode = "full";
  let isWide = false;
  let activeWhereFilter = "ALL";
  let selectedCell = null; // { dateStr, slotId }
  let pendingDoubleConfirm = null;
  let eventsBound = false;

  function getDb() {
    return StepCore.getMasterDB();
  }

  function saveDb(reason) {
    const db = getDb();
    if (typeof window.EP_Save === "function") {
      window.EP_Save(reason || "step_update");
    } else if (Core && typeof Core.saveMasterDB === "function") {
      Core.saveMasterDB(db, reason || "step_update");
    }
  }

  function getStatusClass(status) {
    if (status === "Good") return "status-good";
    if (status === "Inprocess") return "status-inprocess";
    if (status === "Bad") return "status-bad";
    if (status === "Ignore") return "status-ignore";
    return "";
  }

  function setActiveTab(tabName) {
    activeTab = tabName || "dashboard";
    document.querySelectorAll("[data-step-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.stepTab === activeTab);
    });
    document.querySelectorAll("#step-main-container > .tab-pane").forEach((pane) => {
      pane.classList.toggle("active", pane.id === "step-pane-" + activeTab);
    });
    renderAll();
  }

  function openDoubleConfirm(opts) {
    pendingDoubleConfirm = {
      step: 1,
      title: opts.title || "⚠️ Xác Nhận Thao Tác",
      msg1: opts.msg1 || "Bạn có chắc chắn muốn thực hiện thao tác này?",
      msg2: opts.msg2 || "Xác nhận lần cuối: thao tác này sẽ áp dụng ngay vào dữ liệu.",
      onConfirm: opts.onConfirm
    };
    const modal = document.getElementById("modal-step-double-confirm");
    if (!modal) return;
    document.getElementById("step-dc-title").textContent = pendingDoubleConfirm.title;
    document.getElementById("step-dc-step-badge").textContent = "Xác nhận lần 1 / 2";
    document.getElementById("step-dc-message").textContent = pendingDoubleConfirm.msg1;
    const btnNext = document.getElementById("btn-step-dc-next");
    btnNext.textContent = "Tiếp tục tới Bước 2 →";
    modal.classList.add("show");
  }

  function closeDoubleConfirm() {
    pendingDoubleConfirm = null;
    const modal = document.getElementById("modal-step-double-confirm");
    if (modal) modal.classList.remove("show");
  }

  function getWeekDates(startDateStr, weekIndex) {
    const monday = StepCore.getWeekMondayByIndex(startDateStr, weekIndex);
    const dates = [];
    for (let i = 0; i < 7; i++) {
      dates.push(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
    }
    return dates;
  }

  function getRecordKey(dateStr, slotId) {
    return dateStr + "__" + slotId;
  }

  function renderDashboard() {
    const step = StepCore.ensureStepState(getDb());
    const stats = StepCore.computeGlobalStats(step);

    const elTotal = document.getElementById("step-kpi-total-hours");
    const elDays = document.getElementById("step-kpi-study-days");
    const el200 = document.getElementById("step-kpi-next-200h");
    const elActiveLesson = document.getElementById("step-kpi-active-lesson");
    const elActiveSub = document.getElementById("step-kpi-active-lesson-sub");

    if (elTotal) elTotal.textContent = stats.totalHours.toFixed(1) + " giờ";
    if (elDays) elDays.textContent = stats.studyDays + " ngày";
    if (el200) el200.textContent = stats.currentBlockHours.toFixed(1) + " / 200h";

    const ref = step.activeLessonRef || {};
    if (elActiveLesson) {
      elActiveLesson.textContent = ref.lessonName ? ref.lessonName : "Chưa có bài";
    }
    if (elActiveSub) {
      if (ref.lessonName) {
        const parentObj = (step.programParents || []).find((p) => p.id === ref.parentId);
        const childObj = (step.programs || []).find((p) => p.id === ref.childId);
        const label = [parentObj ? parentObj.name : "", childObj ? childObj.name : ""].filter(Boolean).join(" / ");
        elActiveSub.textContent = label || "Đang triển khai ở Tab 4";
      } else {
        elActiveSub.textContent = "Chọn bài học ở Tab 4 để bắt đầu";
      }
    }

    const chartEl = document.getElementById("step-dashboard-chart");
    if (!chartEl) return;

    const breakdown = stats.breakdown || [];
    const maxHrs = Math.max(1, ...breakdown.map((r) => r.hours || 0));

    if (!breakdown.length) {
      chartEl.innerHTML = '<div style="color:var(--text-muted);font-size:0.86rem;">Chưa có dữ liệu giáo trình.</div>';
      return;
    }

    chartEl.innerHTML = breakdown
      .map((r) => {
        const hrs = Number(r.hours) || 0;
        const pct = Math.min(100, (hrs / maxHrs) * 100);
        const label = (r.parentName ? r.parentName + " – " : "") + r.programName;
        return (
          '<div class="step-chart-row">' +
          '<div style="font-weight:700;color:var(--navy);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="' +
          StepCore.escapeHtml(label) +
          '">' +
          StepCore.escapeHtml(label) +
          "</div>" +
          '<div class="step-chart-track"><div class="step-chart-fill" style="width:' +
          pct.toFixed(1) +
          "%;background:" +
          StepCore.escapeHtml(r.color || "#002D62") +
          ';"></div></div>' +
          '<div style="text-align:right;font-weight:700;color:#1A1A1A;">' +
          hrs.toFixed(1) +
          " giờ</div>" +
          "</div>"
        );
      })
      .join("");
  }

  function renderWeeklyTimesheet() {
    const step = StepCore.ensureStepState(getDb());

    const dates = getWeekDates(step.startDate, currentWeekIndex);
    const startStr = StepCore.formatDateVN(dates[0]);
    const endStr = StepCore.formatDateVN(dates[6]);

    const tagEl = document.getElementById("step-week-tag");
    const titleEl = document.getElementById("step-week-range-title");
    if (tagEl) tagEl.textContent = "Tuần " + (currentWeekIndex + 1);
    if (titleEl) titleEl.textContent = startStr + " – " + endStr;

    const enabledSlots = (step.slots || []).filter((s) => s.enabled !== false);
    const programs = step.programs || [];
    const slotHours = StepCore.getSlotHours(step);
    const targetHours = Number(step.weeklyTargetHours) || 15;
    const logs = step.logs || {};

    const whereList = Array.from(new Set(enabledSlots.map((s) => s.where || "Other")));
    const jumpBar = document.getElementById("step-where-jump-bar");
    if (jumpBar) {
      let html = '<span style="font-size:0.78rem;font-weight:700;color:var(--navy);">Nhảy nhanh:</span>';
      html +=
        '<button type="button" class="where-pill-btn ' +
        (activeWhereFilter === "ALL" ? "active" : "") +
        '" data-where-filter="ALL">Tất cả (' +
        enabledSlots.length +
        ")</button>";
      whereList.forEach((w) => {
        const cnt = enabledSlots.filter((s) => (s.where || "Other") === w).length;
        html +=
          '<button type="button" class="where-pill-btn ' +
          (activeWhereFilter === w ? "active" : "") +
          '" data-where-filter="' +
          StepCore.escapeHtml(w) +
          '">' +
          StepCore.escapeHtml(w) +
          " (" +
          cnt +
          ")</button>";
      });
      jumpBar.innerHTML = html;
    }

    const visibleSlots =
      activeWhereFilter === "ALL"
        ? enabledSlots
        : enabledSlots.filter((s) => (s.where || "Other") === activeWhereFilter);

    let weekGoodSlots = 0;
    const weekDaysSet = new Set();
    dates.forEach((d) => {
      const ds = StepCore.formatDateVN(d);
      enabledSlots.forEach((s) => {
        const rec = logs[getRecordKey(ds, s.id)];
        if (rec && rec.status === "Good") {
          weekGoodSlots += 1;
          weekDaysSet.add(ds);
        }
      });
    });
    const weekHours = weekGoodSlots * slotHours;
    const statsLine = document.getElementById("step-week-stats-line");
    const progBar = document.getElementById("step-week-progress-bar");
    if (statsLine) {
      statsLine.textContent =
        "Tuần này: " +
        weekHours.toFixed(1) +
        " / " +
        targetHours.toFixed(1) +
        " giờ • " +
        weekDaysSet.size +
        " ngày học";
    }
    if (progBar) {
      const pct = Math.min(100, (weekHours / Math.max(0.1, targetHours)) * 100);
      progBar.style.width = pct.toFixed(1) + "%";
    }

    const thead = document.getElementById("step-sheet-thead");
    const tbody = document.getElementById("step-sheet-tbody");
    if (!thead || !tbody) return;

    const dayNames = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ Nhật"];

    if (viewMode === "grouped") {
      const groups = [];
      const map = new Map();
      visibleSlots.forEach((s) => {
        const w = s.where || "Other";
        if (!map.has(w)) {
          const arr = [];
          map.set(w, arr);
          groups.push({ where: w, slots: arr });
        }
        map.get(w).push(s);
      });

      thead.innerHTML =
        '<tr><th class="step-sticky-col" style="min-width:130px;padding:8px;">Thứ / Ngày</th>' +
        groups
          .map(
            (g) =>
              '<th style="padding:8px;min-width:190px;">' +
              StepCore.escapeHtml(g.where) +
              ' <span style="opacity:0.8;font-weight:500;">(' +
              g.slots.length +
              " slot)</span></th>"
          )
          .join("") +
        '<th class="step-sticky-right" style="min-width:95px;padding:8px;">Giờ Tuần</th></tr>';

      tbody.innerHTML = dates
        .map((d, di) => {
          const ds = StepCore.formatDateVN(d);
          let dayGood = 0;
          const cells = groups
            .map((g) => {
              const items = g.slots
                .map((s) => {
                  const key = getRecordKey(ds, s.id);
                  const rec = logs[key] || { status: "", programId: "" };
                  if (rec.status === "Good") dayGood += 1;
                  return (
                    '<div style="display:flex;align-items:center;gap:4px;margin-bottom:4px;text-align:left;">' +
                    '<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:' +
                    StepCore.escapeHtml(s.color || "#3B82F6") +
                    ';flex-shrink:0;"></span>' +
                    '<span style="font-size:0.74rem;font-weight:700;min-width:56px;">' +
                    StepCore.escapeHtml(s.name) +
                    "</span>" +
                    '<button type="button" class="step-cell-compact ' +
                    getStatusClass(rec.status) +
                    '" data-rec-key="' +
                    StepCore.escapeHtml(key) +
                    '" data-date="' +
                    ds +
                    '" data-slot="' +
                    s.id +
                    '" style="flex:1;min-width:54px;">' +
                    (STATUS_SHORT[rec.status] || "—") +
                    "</button>" +
                    "</div>"
                  );
                })
                .join("");
              return '<td style="padding:6px;vertical-align:top;">' + items + "</td>";
            })
            .join("");

          const dayHrs = dayGood * slotHours;
          return (
            "<tr>" +
            '<td class="step-sticky-col" style="padding:7px;font-weight:700;">' +
            dayNames[di] +
            '<div style="font-size:0.74rem;color:var(--text-muted);">' +
            ds +
            "</div></td>" +
            cells +
            '<td class="step-sticky-right" style="padding:7px;font-weight:700;color:var(--navy);">' +
            dayHrs.toFixed(1) +
            "h</td>" +
            "</tr>"
          );
        })
        .join("");
      return;
    }

    thead.innerHTML =
      '<tr><th class="step-sticky-col" style="min-width:128px;padding:8px;">Thứ / Ngày</th>' +
      visibleSlots
        .map(
          (s) =>
            '<th style="padding:6px;min-width:108px;border-top:4px solid ' +
            StepCore.escapeHtml(s.color || "#3B82F6") +
            ';">' +
            '<div style="font-size:0.7rem;opacity:0.85;">' +
            StepCore.escapeHtml(s.where || "") +
            "</div>" +
            '<div style="font-size:0.8rem;">' +
            StepCore.escapeHtml(s.name) +
            "</div></th>"
        )
        .join("") +
      '<th class="step-sticky-right" style="min-width:95px;padding:8px;">Giờ Ngày</th></tr>';

    tbody.innerHTML = dates
      .map((d, di) => {
        const ds = StepCore.formatDateVN(d);
        let dayGood = 0;
        const cells = visibleSlots
          .map((s) => {
            const key = getRecordKey(ds, s.id);
            const rec = logs[key] || { status: "", programId: "" };
            const effectiveProg = rec.programId || StepCore.getEffectiveWeekProgram(step, currentWeekIndex, s.id) || "";
            if (rec.status === "Good") dayGood += 1;
            const isSel = selectedCell && selectedCell.dateStr === ds && selectedCell.slotId === s.id;
            const progOpts =
              '<option value="">—</option>' +
              programs
                .map(
                  (p) =>
                    '<option value="' +
                    p.id +
                    '" ' +
                    (effectiveProg === p.id ? "selected" : "") +
                    ">" +
                    StepCore.escapeHtml(p.name) +
                    "</option>"
                )
                .join("");

            return (
              '<td style="padding:4px;' +
              (isSel ? "outline:2px solid var(--navy);outline-offset:-2px;" : "") +
              '">' +
              '<button type="button" class="step-cell-compact ' +
              getStatusClass(rec.status) +
              '" data-rec-key="' +
              StepCore.escapeHtml(key) +
              '" data-date="' +
              ds +
              '" data-slot="' +
              s.id +
              '">' +
              (STATUS_SHORT[rec.status] || "—") +
              "</button>" +
              '<select class="step-prog-compact" style="margin-top:3px;" data-prog-key="' +
              StepCore.escapeHtml(key) +
              '">' +
              progOpts +
              "</select>" +
              "</td>"
            );
          })
          .join("");

        const dayHrs = dayGood * slotHours;
        return (
          "<tr>" +
          '<td class="step-sticky-col" style="padding:7px;font-weight:700;">' +
          dayNames[di] +
          '<div style="font-size:0.74rem;color:var(--text-muted);">' +
          ds +
          "</div></td>" +
          cells +
          '<td class="step-sticky-right" style="padding:7px;font-weight:700;color:var(--navy);">' +
          dayHrs.toFixed(1) +
          "h</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function applyStatusToKey(key, nextStatus) {
    const step = StepCore.ensureStepState(getDb());
    if (!step.logs[key]) step.logs[key] = { status: "", programId: "" };
    step.logs[key].status = nextStatus;
    saveDb("step_status_change");
    renderDashboard();
    renderWeeklyTimesheet();
    if (window.EP_StepExtra && typeof window.EP_StepExtra.renderCurriculumStats === "function") {
      window.EP_StepExtra.renderCurriculumStats();
    }
  }

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    document.querySelectorAll("[data-step-tab]").forEach((btn) => {
      btn.addEventListener("click", () => setActiveTab(btn.dataset.stepTab));
    });

    document.getElementById("btn-step-prev-week")?.addEventListener("click", () => {
      currentWeekIndex = Math.max(0, currentWeekIndex - 1);
      renderWeeklyTimesheet();
    });
    document.getElementById("btn-step-next-week")?.addEventListener("click", () => {
      currentWeekIndex += 1;
      renderWeeklyTimesheet();
    });
    document.getElementById("btn-step-curr-week")?.addEventListener("click", () => {
      const step = StepCore.ensureStepState(getDb());
      currentWeekIndex = StepCore.getWeekIndex(step.startDate);
      renderWeeklyTimesheet();
    });

    document.getElementById("btn-step-scroll-start")?.addEventListener("click", () => {
      const box = document.getElementById("step-sheet-scroll-box");
      if (box) box.scrollLeft = 0;
    });
    document.getElementById("btn-step-scroll-end")?.addEventListener("click", () => {
      const box = document.getElementById("step-sheet-scroll-box");
      if (box) box.scrollLeft = box.scrollWidth;
    });

    document.getElementById("btn-step-toggle-view-mode")?.addEventListener("click", (e) => {
      viewMode = viewMode === "full" ? "grouped" : "full";
      e.currentTarget.dataset.mode = viewMode;
      e.currentTarget.textContent =
        viewMode === "full" ? "🧩 Chế độ: Bảng đầy đủ" : "🗂 Chế độ: Gom theo Where";
      renderWeeklyTimesheet();
    });

    document.getElementById("btn-step-toggle-wide")?.addEventListener("click", () => {
      isWide = !isWide;
      const container = document.getElementById("step-main-container");
      if (container) container.classList.toggle("step-full-bleed-wrap", isWide);
    });

    document.getElementById("step-where-jump-bar")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-where-filter]");
      if (!btn) return;
      activeWhereFilter = btn.dataset.whereFilter || "ALL";
      renderWeeklyTimesheet();
    });

    const tbody = document.getElementById("step-sheet-tbody");
    tbody?.addEventListener("click", (e) => {
      const cellBtn = e.target.closest(".step-cell-compact");
      if (!cellBtn) return;
      const key = cellBtn.dataset.recKey;
      selectedCell = { dateStr: cellBtn.dataset.date, slotId: cellBtn.dataset.slot };
      const step = StepCore.ensureStepState(getDb());
      const cur = (step.logs[key] && step.logs[key].status) || "";
      const idx = STATUS_CYCLE.indexOf(cur);
      const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
      applyStatusToKey(key, next);
    });

    tbody?.addEventListener("change", (e) => {
      const sel = e.target.closest(".step-prog-compact");
      if (!sel) return;
      const key = sel.dataset.progKey;
      const step = StepCore.ensureStepState(getDb());
      if (!step.logs[key]) step.logs[key] = { status: "", programId: "" };
      step.logs[key].programId = sel.value;
      saveDb("step_program_change");
      renderDashboard();
      if (window.EP_StepExtra && typeof window.EP_StepExtra.renderCurriculumStats === "function") {
        window.EP_StepExtra.renderCurriculumStats();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (activeTab !== "weekly" || !selectedCell) return;
      if (["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
      const map = { "1": "Good", "2": "Inprocess", "3": "Bad", "4": "Ignore", "0": "" };
      if (!Object.prototype.hasOwnProperty.call(map, e.key)) return;
      const key = getRecordKey(selectedCell.dateStr, selectedCell.slotId);
      applyStatusToKey(key, map[e.key]);
    });

    const guideModal = document.getElementById("modal-step-guide");
    document.getElementById("btn-step-guide")?.addEventListener("click", () => guideModal?.classList.add("show"));
    document.getElementById("btn-close-step-guide-x")?.addEventListener("click", () => guideModal?.classList.remove("show"));
    document.getElementById("btn-close-step-guide-ok")?.addEventListener("click", () => guideModal?.classList.remove("show"));

    document.getElementById("btn-step-dc-close")?.addEventListener("click", closeDoubleConfirm);
    document.getElementById("btn-step-dc-cancel")?.addEventListener("click", closeDoubleConfirm);
    document.getElementById("btn-step-dc-next")?.addEventListener("click", () => {
      if (!pendingDoubleConfirm) return;
      if (pendingDoubleConfirm.step === 1) {
        pendingDoubleConfirm.step = 2;
        document.getElementById("step-dc-step-badge").textContent = "Xác nhận lần 2 / 2";
        document.getElementById("step-dc-message").textContent = pendingDoubleConfirm.msg2;
        document.getElementById("btn-step-dc-next").textContent = "Xác nhận thực hiện";
      } else {
        const fn = pendingDoubleConfirm.onConfirm;
        closeDoubleConfirm();
        if (typeof fn === "function") fn();
      }
    });
  }

  function renderAll() {
    renderDashboard();
    renderWeeklyTimesheet();
    if (window.EP_StepExtra && typeof window.EP_StepExtra.renderAll === "function") {
      window.EP_StepExtra.renderAll();
    }
  }

  function init() {
    const step = StepCore.ensureStepState(getDb());
    currentWeekIndex = StepCore.getWeekIndex(step.startDate);
    bindEvents();
    renderAll();
  }

  window.EP_StepMain = {
    init,
    renderAll,
    renderDashboard,
    renderWeeklyTimesheet,
    openDoubleConfirm,
    setActiveTab
  };

  // Run immediately (drive-sync.js loads scripts dynamically after DOMContentLoaded)
  init();

  window.addEventListener("ep-db-updated", () => {
    const step = StepCore.ensureStepState(getDb());
    currentWeekIndex = StepCore.getWeekIndex(step.startDate);
    renderAll();
  });
})();
