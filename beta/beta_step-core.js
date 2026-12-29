// beta/step-core.js — Step Tracker V6.2 [BETA MIRROR] Core Data & Migration
(function () {
  "use strict";

  const Core = window.EP_Core;
  if (!Core) return;

  const PRESET_SLOT_COLORS = [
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

  function createDefaultSlot(index) {
    const idx = index || 1;
    return {
      id: "slot_" + idx,
      order: idx,
      where: idx <= 3 ? "Home" : idx <= 6 ? "Commute" : "Desk",
      name: "Slot " + idx,
      color: PRESET_SLOT_COLORS[(idx - 1) % PRESET_SLOT_COLORS.length],
      enabled: true
    };
  }

  function createDefaultProgramGroups() {
    return [
      {
        id: "pg_effortless",
        name: "Effortless English",
        children: [
          { id: "pr_original", name: "Original", color: "#2E6F95" },
          { id: "pr_flow", name: "Flow", color: "#3F7D6A" },
          { id: "pr_power", name: "Power", color: "#7C5E99" }
        ]
      },
      {
        id: "pg_reading",
        name: "Reading & Vocab",
        children: [
          { id: "pr_bookworms", name: "Oxford Bookworms", color: "#B06A3B" },
          { id: "pr_o3000", name: "Oxford 3000", color: "#4A6B82" }
        ]
      }
    ];
  }

  function ensureStepSchema(db) {
    if (!db || typeof db !== "object") return;
    if (!db.step || typeof db.step !== "object") db.step = {};
    const step = db.step;

    if (!step.config || typeof step.config !== "object") step.config = {};
    if (!step.config.startDate) step.config.startDate = "07/09/2026";
    if (!Number(step.config.slotMinutes)) step.config.slotMinutes = 25;
    if (!Number(step.config.weeklyTargetHours)) step.config.weeklyTargetHours = 15;

    if (!Array.isArray(step.slots) || step.slots.length === 0) {
      step.slots = Array.from({ length: 8 }, (_, i) => createDefaultSlot(i + 1));
    } else {
      step.slots = step.slots.map((s, i) => ({
        id: s.id || "slot_" + (i + 1),
        order: Number(s.order) || i + 1,
        where: s.where || "Home",
        name: s.name || "Slot " + (i + 1),
        color: s.color || PRESET_SLOT_COLORS[i % PRESET_SLOT_COLORS.length],
        enabled: s.enabled !== false
      }));
    }

    if (!Array.isArray(step.programGroups) || step.programGroups.length === 0) {
      step.programGroups = createDefaultProgramGroups();
    }

    if (!step.records || typeof step.records !== "object") step.records = {};
    if (!Array.isArray(step.stages)) step.stages = [];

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
  }

  function getFlatPrograms(step) {
    ensureStepSchema({ step });
    const list = [];
    (step.programGroups || []).forEach((pg) => {
      (pg.children || []).forEach((ch) => {
        list.push({
          id: ch.id,
          name: ch.name,
          color: ch.color || "#002D62",
          parentId: pg.id,
          parentName: pg.name
        });
      });
    });
    return list;
  }

  function getWeekDates(startDateStr, weekIndex) {
    const start = Core.parseDateVN(startDateStr) || new Date(2026, 8, 7);
    const dates = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + weekIndex * 7 + i);
      dates.push(d);
    }
    return dates;
  }

  function getCurrentWeekIndex(startDateStr) {
    const start = Core.parseDateVN(startDateStr);
    if (!start) return 0;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.floor((today - start) / 86400000);
    return diffDays < 0 ? 0 : Math.floor(diffDays / 7);
  }

  function getRecordKey(dateStr, slotId) {
    return dateStr + "__" + slotId;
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
        id: "act_" + Date.now() + "_" + idx,
        stepName: stepTitle,
        done: false,
        values
      };
    });
  }

  function getOrCreateLessonActivity(step, lessonKey, templateId) {
    ensureStepSchema({ step });
    const tpl = step.activityTemplates.find((t) => t.id === templateId) || step.activityTemplates[0];
    if (!step.lessonActivities[lessonKey]) {
      step.lessonActivities[lessonKey] = {
        templateId: tpl ? tpl.id : "",
        rows: getDefaultLessonRows(tpl)
      };
    }
    return step.lessonActivities[lessonKey];
  }

  function computeStepMetrics(step) {
    ensureStepSchema({ step });
    const slotMinutes = Number(step.config.slotMinutes) || 25;
    const records = step.records || {};
    let goodSlots = 0;
    const studyDaysSet = new Set();
    const byProgramId = {};

    Object.entries(records).forEach(([key, rec]) => {
      if (!rec || rec.status !== "Good") return;
      goodSlots += 1;
      const parts = key.split("__");
      const dateStr = parts[0];
      if (dateStr) studyDaysSet.add(dateStr);
      const pid = rec.programId || "";
      if (pid) {
        if (!byProgramId[pid]) byProgramId[pid] = { goodSlots: 0, days: new Set() };
        byProgramId[pid].goodSlots += 1;
        if (dateStr) byProgramId[pid].days.add(dateStr);
      }
    });

    const totalHours = (goodSlots * slotMinutes) / 60;
    const studyDays = studyDaysSet.size;
    const examBlock = 200;
    const currentInBlock = totalHours % examBlock;
    const nextExamTarget = (Math.floor(totalHours / examBlock) + 1) * examBlock;

    return {
      goodSlots,
      totalHours,
      studyDays,
      currentInBlock,
      nextExamTarget,
      byProgramId
    };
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
    PRESET_SLOT_COLORS,
    DEFAULT_ACTIVITY_TEMPLATES,
    createDefaultSlot,
    createDefaultProgramGroups,
    ensureStepSchema,
    getFlatPrograms,
    getWeekDates,
    getCurrentWeekIndex,
    getRecordKey,
    getDefaultLessonRows,
    getOrCreateLessonActivity,
    computeStepMetrics,
    markLessonDoneInStages
  };
})();
