// beta/step-core.js — Step Tracker V6.2 [BETA MIRROR] Core Master DB Schema & Helpers
(function () {
  "use strict";

  const Core = window.EP_Core || {};

  const SCIENTIFIC_PALETTE = [
    "#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899",
    "#06B6D4", "#84CC16", "#F97316", "#6366F1", "#14B8A6"
  ];

  const DEFAULT_ACTIVITY_TEMPLATES = [
    {
      id: "tpl_default_main",
      name: "Mặc định (Tốc độ / Main Audio / Mini-Story)",
      columns: [
        { id: "col_speed", label: "Tốc độ" },
        { id: "col_main_audio", label: "Main Audio" },
        { id: "col_mini_story", label: "Mini-Story" }
      ]
    },
    {
      id: "tpl_deep_shadow",
      name: "Shadowing & Dictation",
      columns: [
        { id: "col_speed", label: "Tốc độ" },
        { id: "col_dictation", label: "Dictation" },
        { id: "col_shadowing", label: "Shadowing" }
      ]
    }
  ];

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function parseDateVN(dateStr) {
    if (!dateStr || typeof dateStr !== "string") return null;
    const trimmed = dateStr.trim();
    const parts = trimmed.split("/");
    if (parts.length !== 3) return null;
    const day = Number(parts[0]);
    const month = Number(parts[1]);
    const year = Number(parts[2]);
    if (!day || !month || !year) return null;
    const d = new Date(year, month - 1, day);
    if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
      return null;
    }
    return d;
  }

  function formatDateVN(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    if (Number.isNaN(d.getTime())) return "";
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = String(d.getFullYear());
    return dd + "/" + mm + "/" + yyyy;
  }

  function uid(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }

  function getMasterDB() {
    if (Core && typeof Core.getMasterDB === "function") {
      const db = Core.getMasterDB();
      if (db && typeof db === "object") {
        window.EP_DB = db;
        return db;
      }
    }
    if (!window.EP_DB || typeof window.EP_DB !== "object") {
      window.EP_DB = {};
    }
    return window.EP_DB;
  }

  function createDefaultSlots() {
    return [
      { id: "s1", where: "Home", name: "Slot 1", color: SCIENTIFIC_PALETTE[0], enabled: true },
      { id: "s2", where: "Home", name: "Slot 2", color: SCIENTIFIC_PALETTE[1], enabled: true },
      { id: "s3", where: "Commute", name: "Slot 3", color: SCIENTIFIC_PALETTE[2], enabled: true },
      { id: "s4", where: "Commute", name: "Slot 4", color: SCIENTIFIC_PALETTE[3], enabled: true },
      { id: "s5", where: "Desk", name: "Slot 5", color: SCIENTIFIC_PALETTE[4], enabled: true },
      { id: "s6", where: "Desk", name: "Slot 6", color: SCIENTIFIC_PALETTE[5], enabled: true },
      { id: "s7", where: "Review", name: "Slot 7", color: SCIENTIFIC_PALETTE[6], enabled: true },
      { id: "s8", where: "Review", name: "Slot 8", color: SCIENTIFIC_PALETTE[7], enabled: true }
    ];
  }

  function createDefaultParentsAndPrograms() {
    const programParents = [
      { id: "pg_effortless", name: "Effortless English" },
      { id: "pg_reading", name: "Reading & Vocab" }
    ];
    const programs = [
      { id: "pr_original", parentId: "pg_effortless", name: "Original", color: "#2E6F95" },
      { id: "pr_flow", parentId: "pg_effortless", name: "Flow", color: "#3F7D6A" },
      { id: "pr_power", parentId: "pg_effortless", name: "Power", color: "#7C5E99" },
      { id: "pr_bookworms", parentId: "pg_reading", name: "Oxford Bookworms", color: "#B06A3B" },
      { id: "pr_o3000", parentId: "pg_reading", name: "Oxford 3000", color: "#4A6B82" }
    ];
    return { programParents, programs };
  }

  function ensureStepState(dbOrStep) {
    let step;
    if (dbOrStep && typeof dbOrStep === "object" && dbOrStep.step && typeof dbOrStep.step === "object") {
      step = dbOrStep.step;
    } else if (dbOrStep && typeof dbOrStep === "object" && (dbOrStep.logs || dbOrStep.slots || dbOrStep.programParents)) {
      step = dbOrStep;
    } else {
      const masterDb = getMasterDB();
      if (!masterDb.step || typeof masterDb.step !== "object") masterDb.step = {};
      step = masterDb.step;
    }

    if (!step.startDate) step.startDate = "07/09/2026";
    if (!Number(step.slotMinutes)) step.slotMinutes = 25;
    if (!Number(step.weeklyTargetHours)) step.weeklyTargetHours = 15;

    if (!Array.isArray(step.slots) || step.slots.length === 0) {
      step.slots = createDefaultSlots();
    } else {
      step.slots = step.slots.map((s, i) => ({
        id: s.id || "s" + (i + 1),
        where: s.where || "Home",
        name: s.name || "Slot " + (i + 1),
        color: s.color || SCIENTIFIC_PALETTE[i % SCIENTIFIC_PALETTE.length],
        enabled: s.enabled !== false
      }));
    }

    if (!Array.isArray(step.programParents) || !Array.isArray(step.programs) || step.programParents.length === 0) {
      if (Array.isArray(step.programGroups) && step.programGroups.length > 0) {
        const parents = [];
        const progs = [];
        step.programGroups.forEach((pg, gi) => {
          const pid = pg.id || "pg_" + (gi + 1);
          parents.push({ id: pid, name: pg.name || "Bộ " + (gi + 1) });
          (pg.children || []).forEach((ch, ci) => {
            progs.push({
              id: ch.id || "pr_" + (gi + 1) + "_" + (ci + 1),
              parentId: pid,
              name: ch.name || "Giáo trình " + (ci + 1),
              color: ch.color || SCIENTIFIC_PALETTE[ci % SCIENTIFIC_PALETTE.length]
            });
          });
        });
        step.programParents = parents;
        step.programs = progs;
      } else {
        const defs = createDefaultParentsAndPrograms();
        step.programParents = defs.programParents;
        step.programs = defs.programs;
      }
    }

    if (!step.logs || typeof step.logs !== "object") {
      step.logs = {};
    }

    if (!step.weekPrograms || typeof step.weekPrograms !== "object") {
      step.weekPrograms = {};
    }

    if (!Array.isArray(step.stages)) {
      step.stages = [];
    }

    if (!Array.isArray(step.exams)) {
      step.exams = [];
    }

    // Auto-Migration: ensure activityTemplates & lessonActivities exist without losing legacy data
    if (!Array.isArray(step.activityTemplates) || step.activityTemplates.length === 0) {
      step.activityTemplates = JSON.parse(JSON.stringify(DEFAULT_ACTIVITY_TEMPLATES));
    } else {
      step.activityTemplates = step.activityTemplates.map((tpl, idx) => ({
        id: tpl.id || "tpl_" + (idx + 1),
        name: tpl.name || "Template " + (idx + 1),
        columns: Array.isArray(tpl.columns) && tpl.columns.length
          ? tpl.columns.map((c, ci) => ({ id: c.id || "col_" + (ci + 1), label: c.label || "Cột " + (ci + 1) }))
          : JSON.parse(JSON.stringify(DEFAULT_ACTIVITY_TEMPLATES[0].columns))
      }));
    }

    if (!step.lessonActivities || typeof step.lessonActivities !== "object") {
      step.lessonActivities = {};
    }

    if (!step.activeLessonRef || typeof step.activeLessonRef !== "object") {
      step.activeLessonRef = { parentId: "", childId: "", stageId: "", lessonName: "" };
    }

    return step;
  }

  function getSlotHours(step) {
    const mins = Number(step && step.slotMinutes) || 25;
    return mins / 60;
  }

  function getWeekMondayByIndex(startDateStr, weekIndex) {
    const start = parseDateVN(startDateStr) || new Date(2026, 8, 7);
    const idx = Number(weekIndex) || 0;
    return new Date(start.getFullYear(), start.getMonth(), start.getDate() + idx * 7);
  }

  function getWeekIndex(startDateStr, targetDate) {
    const start = parseDateVN(startDateStr);
    if (!start) return 0;
    const d = targetDate instanceof Date ? targetDate : new Date();
    const today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diffDays = Math.floor((today - start) / 86400000);
    return diffDays < 0 ? 0 : Math.floor(diffDays / 7);
  }

  function getEffectiveWeekProgram(step, weekIndex, slotId) {
    const wp = (step && step.weekPrograms) || {};
    const weekMap = wp[String(weekIndex)] || wp[weekIndex];
    if (weekMap && typeof weekMap === "object" && weekMap[slotId]) {
      return weekMap[slotId];
    }
    return "";
  }

  function parseLogKey(key) {
    if (!key || typeof key !== "string") return { dateStr: "", slotId: "" };
    const idx = key.indexOf("__");
    if (idx === -1) return { dateStr: key, slotId: "" };
    return { dateStr: key.slice(0, idx), slotId: key.slice(idx + 2) };
  }

  function computeCurriculumBreakdown(step) {
    const s = ensureStepState(step);
    const slotHours = getSlotHours(s);
    const logs = s.logs || {};
    const parentMap = new Map((s.programParents || []).map((p) => [p.id, p]));
    const progMap = new Map((s.programs || []).map((p) => [p.id, p]));

    const statsByProg = new Map();
    (s.programs || []).forEach((pr) => {
      const parent = parentMap.get(pr.parentId);
      statsByProg.set(pr.id, {
        programId: pr.id,
        programName: pr.name || pr.id,
        parentId: pr.parentId || "",
        parentName: parent ? parent.name : "Khác",
        color: pr.color || "#002D62",
        goodSlots: 0,
        hours: 0,
        daysSet: new Set(),
        days: 0
      });
    });

    Object.entries(logs).forEach(([key, rec]) => {
      if (!rec || rec.status !== "Good") return;
      const parsed = parseLogKey(key);
      const dateStr = parsed.dateStr;
      const slotId = parsed.slotId;

      let progId = rec.programId || "";
      if (!progId && dateStr) {
        const dt = parseDateVN(dateStr);
        if (dt) {
          const wIdx = getWeekIndex(s.startDate, dt);
          progId = getEffectiveWeekProgram(s, wIdx, slotId) || "";
        }
      }
      if (!progId) return;

      if (!statsByProg.has(progId)) {
        const pr = progMap.get(progId);
        const parent = pr ? parentMap.get(pr.parentId) : null;
        statsByProg.set(progId, {
          programId: progId,
          programName: pr ? pr.name : progId,
          parentId: pr ? pr.parentId : "",
          parentName: parent ? parent.name : "Khác",
          color: pr ? pr.color : "#002D62",
          goodSlots: 0,
          hours: 0,
          daysSet: new Set(),
          days: 0
        });
      }

      const item = statsByProg.get(progId);
      item.goodSlots += 1;
      item.hours = item.goodSlots * slotHours;
      if (dateStr) {
        item.daysSet.add(dateStr);
        item.days = item.daysSet.size;
      }
    });

    return Array.from(statsByProg.values());
  }

  function computeGlobalStats(step) {
    const s = ensureStepState(step);
    const slotHours = getSlotHours(s);
    const logs = s.logs || {};

    let goodSlots = 0;
    let inprocessSlots = 0;
    let badSlots = 0;
    const studyDaysSet = new Set();

    Object.entries(logs).forEach(([key, rec]) => {
      if (!rec || typeof rec !== "object") return;
      const parsed = parseLogKey(key);
      if (rec.status === "Good") {
        goodSlots += 1;
        if (parsed.dateStr) studyDaysSet.add(parsed.dateStr);
      } else if (rec.status === "Inprocess") {
        inprocessSlots += 1;
      } else if (rec.status === "Bad") {
        badSlots += 1;
      }
    });

    const totalHours = goodSlots * slotHours;
    const studyDays = studyDaysSet.size;
    const examBlock = 200;
    const currentBlockHours = totalHours % examBlock;
    const nextExamHours = (Math.floor(totalHours / examBlock) + 1) * examBlock;
    const remainingToExam = Math.max(0, nextExamHours - totalHours);

    return {
      goodSlots,
      inprocessSlots,
      badSlots,
      totalHours,
      studyDays,
      currentBlockHours,
      nextExamHours,
      remainingToExam,
      breakdown: computeCurriculumBreakdown(s)
    };
  }

  function getDefaultLessonRows(template) {
    const cols = (template && Array.isArray(template.columns)) ? template.columns : [];
    const defaultSteps = ["Nghe hiểu tổng quan", "Luyện phản xạ / Shadowing", "Ôn từ vựng & ghi chú"];
    return defaultSteps.map((stepTitle, idx) => {
      const values = {};
      cols.forEach((c, ci) => {
        if (ci === 0) values[c.id] = "1.0x";
        else if (ci === 1) values[c.id] = "3 lần";
        else values[c.id] = idx === 0 ? "Chuẩn bị" : "Hoàn thành";
      });
      return {
        id: uid("act"),
        stepName: stepTitle,
        done: false,
        values
      };
    });
  }

  function getOrCreateLessonActivity(step, lessonKey, templateId) {
    const s = ensureStepState(step);
    const tpl = s.activityTemplates.find((t) => t.id === templateId) || s.activityTemplates[0];
    if (!s.lessonActivities[lessonKey]) {
      s.lessonActivities[lessonKey] = {
        templateId: tpl ? tpl.id : "",
        rows: getDefaultLessonRows(tpl)
      };
    }
    return s.lessonActivities[lessonKey];
  }

  function markLessonDoneInStages(step, stageId, lessonName) {
    if (!step || !Array.isArray(step.stages)) return false;
    const st = step.stages.find((s) => s.id === stageId);
    if (!st || !Array.isArray(st.lessons)) return false;
    const item = st.lessons.find((l) => (typeof l === "string" ? l : l.name) === lessonName);
    if (!item) return false;
    if (typeof item === "string") {
      const idx = st.lessons.indexOf(item);
      st.lessons[idx] = { name: item, done: true };
    } else {
      item.done = true;
    }
    return true;
  }

  window.EP_StepCore = {
    SCIENTIFIC_PALETTE,
    DEFAULT_ACTIVITY_TEMPLATES,
    escapeHtml,
    parseDateVN,
    formatDateVN,
    uid,
    getMasterDB,
    ensureStepState,
    getSlotHours,
    getWeekMondayByIndex,
    getWeekIndex,
    getEffectiveWeekProgram,
    computeCurriculumBreakdown,
    computeGlobalStats,
    getDefaultLessonRows,
    getOrCreateLessonActivity,
    markLessonDoneInStages
  };

  // Ensure Master DB step state immediately on dynamic load
  ensureStepState(getMasterDB());
  window.addEventListener("ep-db-updated", () => {
    ensureStepState(getMasterDB());
  });
})();
