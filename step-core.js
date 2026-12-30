(function () {
 'use strict';

 const C = window.EP_Core;
 if (!C) return;

 // 10 Scientific, eye-friendly preset colors (duplicates across slots/curricula are fully allowed)
 const SCIENTIFIC_PALETTE = [
  { id: 'c1', name: 'Màu 1 (Sage Teal)', hex: '#3F7D6A' },
  { id: 'c2', name: 'Màu 2 (Deep Forest)', hex: '#2F6652' },
  { id: 'c3', name: 'Màu 3 (Ocean Slate)', hex: '#2E6F7E' },
  { id: 'c4', name: 'Màu 4 (Calm Cobalt)', hex: '#355C8C' },
  { id: 'c5', name: 'Màu 5 (Terracotta)', hex: '#9C5A3C' },
  { id: 'c6', name: 'Màu 6 (Indigo Navy)', hex: '#3B497A' },
  { id: 'c7', name: 'Màu 7 (Muted Plum)', hex: '#5A4975' },
  { id: 'c8', name: 'Màu 8 (Berry Rose)', hex: '#7A3E52' },
  { id: 'c9', name: 'Màu 9 (Charcoal Slate)', hex: '#3A4A52' },
  { id: 'c10', name: 'Màu 10 (Olive Moss)', hex: '#636E42' }
 ];

 const SUGGESTED_COLORS = SCIENTIFIC_PALETTE.map(c => c.hex);

 function uid(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
 }

 function getMondayISO(isoStr) {
  const dt = C.parseLocalISO(isoStr) || new Date();
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return C.toLocalISO(dt);
 }

 // V6.2: Default "Flow 15 ngày" Master Template with dynamic columns
 function createDefaultFlowTemplate() {
  const colSpeed = 'col_speed';
  const colMain = 'col_main_audio';
  const colMini = 'col_mini_story';
  const defaultRows = [];
  for (let d = 1; d <= 15; d++) {
   const speed = d <= 3 ? '0.8x' : (d <= 10 ? '1.0x' : '1.15x - 1.25x');
   defaultRows.push({
    id: `row_d${d}`,
    label: `Ngày ${d}`,
    values: {
     [colSpeed]: speed,
     [colMain]: d <= 5 ? 'Nghe + Đọc transcript' : 'Nghe sâu',
     [colMini]: d <= 7 ? 'Nghe + Trả lời chậm' : 'Phản xạ nhanh + Shadowing'
    }
   });
  }
  return {
   id: 'tpl_flow_15',
   name: 'Flow 15 ngày',
   columns: [
    { id: colSpeed, name: 'Tốc độ' },
    { id: colMain, name: 'Main Audio' },
    { id: colMini, name: 'Mini-Story' }
   ],
   defaultRows
  };
 }

 function ensureStepState() {
  const db = C.getMasterDB();
  let mutated = false;

  if (!db.step || typeof db.step !== 'object') {
   const pg1 = uid('pg');
   const pc1 = uid('pc');
   const pc2 = uid('pc');
   const pc3 = uid('pc');
   db.step = {
    startDate: getMondayISO(C.todayISO()),
    slotMinutes: 25,
    weeklyTargetHours: 15,
    programParents: [{ id: pg1, name: 'Effortless English', toneColor: '#3F7D6A' }],
    programs: [
     { id: pc1, parentId: pg1, name: 'Original', color: '#3F7D6A' },
     { id: pc2, parentId: pg1, name: 'Flow', color: '#2F6652' },
     { id: pc3, parentId: pg1, name: 'Power', color: '#2E6F7E' }
    ],
    slots: [
     { id: uid('slot'), where: 'Morning House', name: 'Slot 1', color: '#3F7D6A', active: true },
     { id: uid('slot'), where: 'Ride to work', name: 'Slot 2', color: '#9C5A3C', active: true },
     { id: uid('slot'), where: 'On Work', name: 'Slot 3', color: '#355C8C', active: true },
     { id: uid('slot'), where: 'Ride home', name: 'Slot 4', color: '#9C5A3C', active: true },
     { id: uid('slot'), where: 'Evening House', name: 'Slot 5', color: '#5A4975', active: true }
    ],
    weekPrograms: {},
    logs: {},
    stages: [],
    exams: [],
    templates: [createDefaultFlowTemplate()],
    lessonActivities: {}
   };
   mutated = true;
  }

  const s = db.step;
  if (!s.startDate) { s.startDate = getMondayISO(C.todayISO()); mutated = true; }
  if (!Number(s.slotMinutes) || Number(s.slotMinutes) <= 0) { s.slotMinutes = 25; mutated = true; }
  if (!Number(s.weeklyTargetHours) || Number(s.weeklyTargetHours) <= 0) { s.weeklyTargetHours = 15; mutated = true; }

  if (!Array.isArray(s.programParents) || !s.programParents.length) {
   s.programParents = [{ id: uid('pg'), name: 'Effortless English', toneColor: '#3F7D6A' }];
   mutated = true;
  }

  s.programParents.forEach((g, idx) => {
   if (!g.id) { g.id = uid('pg'); mutated = true; }
   if (!g.toneColor) { g.toneColor = SUGGESTED_COLORS[idx % SUGGESTED_COLORS.length]; mutated = true; }
  });

  if (!Array.isArray(s.programs) || !s.programs.length) {
   s.programs = [{ id: uid('pc'), parentId: s.programParents[0].id, name: 'Original', color: '#3F7D6A' }];
   mutated = true;
  }

  const validParentIds = new Set(s.programParents.map(g => g.id));
  s.programs.forEach((p, idx) => {
   if (!p.id) { p.id = uid('pc'); mutated = true; }
   if (!validParentIds.has(p.parentId)) { p.parentId = s.programParents[0].id; mutated = true; }
   if (!p.color) { p.color = SUGGESTED_COLORS[idx % SUGGESTED_COLORS.length]; mutated = true; }
  });

  if (!Array.isArray(s.slots) || !s.slots.length) {
   s.slots = [{ id: uid('slot'), where: 'Home', name: 'Slot 1', color: '#3F7D6A', active: true }];
   mutated = true;
  }

  s.slots.forEach((sl, idx) => {
   if (!sl.id) { sl.id = uid('slot'); mutated = true; }
   if (!sl.where) { sl.where = 'Study'; mutated = true; }
   if (!sl.name) { sl.name = `Slot ${idx + 1}`; mutated = true; }
   if (!sl.color) { sl.color = SUGGESTED_COLORS[idx % SUGGESTED_COLORS.length]; mutated = true; }
   if (typeof sl.active !== 'boolean') { sl.active = true; mutated = true; }
  });

  if (!s.weekPrograms || typeof s.weekPrograms !== 'object') { s.weekPrograms = {}; mutated = true; }
  if (!s.logs || typeof s.logs !== 'object') { s.logs = {}; mutated = true; }
  if (!Array.isArray(s.stages)) { s.stages = []; mutated = true; }
  if (!Array.isArray(s.exams)) { s.exams = []; mutated = true; }

  // Normalize stages & ensure every lesson has a stable id for V6.2 Activity tracking
  const validProgIds = new Set(s.programs.map(p => p.id));
  s.stages.forEach((st, idx) => {
   if (!st.id) { st.id = uid('stage'); mutated = true; }
   if (!validProgIds.has(st.programId)) { st.programId = s.programs[0].id; mutated = true; }
   if (typeof st.name !== 'string') { st.name = `Giai đoạn ${idx + 1}`; mutated = true; }
   if (!Array.isArray(st.lessons)) { st.lessons = []; mutated = true; }
   st.lessons.forEach(ls => {
    if (!ls.id) { ls.id = uid('ls'); mutated = true; }
    if (typeof ls.note !== 'string') { ls.note = ''; mutated = true; }
    ls.done = Boolean(ls.done);
   });
  });

  // V6.2: Auto-Migration for Master Templates
  if (!Array.isArray(s.templates) || !s.templates.length) {
   s.templates = [createDefaultFlowTemplate()];
   mutated = true;
  } else {
   s.templates.forEach((tpl, idx) => {
    if (!tpl.id) { tpl.id = uid('tpl'); mutated = true; }
    if (typeof tpl.name !== 'string' || !tpl.name.trim()) { tpl.name = `Template ${idx + 1}`; mutated = true; }
    if (!Array.isArray(tpl.columns)) { tpl.columns = []; mutated = true; }
    tpl.columns.forEach((col, cIdx) => {
     if (!col.id) { col.id = uid('col'); mutated = true; }
     if (typeof col.name !== 'string') { col.name = `Cột ${cIdx + 1}`; mutated = true; }
    });
    if (!Array.isArray(tpl.defaultRows)) { tpl.defaultRows = []; mutated = true; }
   });
  }

  // V6.2: Auto-Migration for Lesson Activities
  if (!s.lessonActivities || typeof s.lessonActivities !== 'object') {
   s.lessonActivities = {};
   mutated = true;
  }

  if (mutated) C.saveMasterDB(db, true);
  return db;
 }

 function getSlotHours(step) {
  const mins = Number(step.slotMinutes || 25);
  return mins / 60;
 }

 function getWeekIndex(startDateISO, targetDateISO) {
  const startMon = getMondayISO(startDateISO);
  const targetMon = getMondayISO(targetDateISO);
  const diff = C.diffDaysISO(startMon, targetMon);
  return Math.floor(diff / 7);
 }

 function getWeekMondayByIndex(startDateISO, weekIdx) {
  const startMon = getMondayISO(startDateISO);
  return C.addDaysISO(startMon, weekIdx * 7);
 }

 function getEffectiveWeekProgram(step, weekMondayISO, slotId) {
  const wp = step.weekPrograms || {};
  if (wp[weekMondayISO] && wp[weekMondayISO][slotId]) {
   const direct = wp[weekMondayISO][slotId];
   if ((step.programs || []).some(p => p.id === direct)) return direct;
  }
  const sortedWeeks = Object.keys(wp).sort();
  let inherited = '';
  for (let i = 0; i < sortedWeeks.length; i++) {
   const wKey = sortedWeeks[i];
   if (wKey <= weekMondayISO && wp[wKey] && wp[wKey][slotId]) {
    inherited = wp[wKey][slotId];
   }
  }
  const valid = (step.programs || []).some(p => p.id === inherited);
  return valid ? inherited : (step.programs[0] ? step.programs[0].id : '');
 }

 function setWeekProgramForward(step, weekMondayISO, slotId, programId) {
  if (!step.weekPrograms) step.weekPrograms = {};
  if (!step.weekPrograms[weekMondayISO]) step.weekPrograms[weekMondayISO] = {};
  step.weekPrograms[weekMondayISO][slotId] = programId;

  Object.keys(step.weekPrograms).forEach(wKey => {
   if (wKey > weekMondayISO && step.weekPrograms[wKey]) {
    step.weekPrograms[wKey][slotId] = programId;
   }
  });
 }

 function computeGlobalStats(step) {
  const unitHours = getSlotHours(step);
  let totalHours = 0;
  let studyDaysCount = 0;

  Object.keys(step.logs || {}).forEach(dateKey => {
   const dayLog = step.logs[dateKey] || {};
   let dayHours = 0;
   Object.keys(dayLog).forEach(slotId => {
    const st = dayLog[slotId];
    if (st === 'good') dayHours += unitHours;
    else if (st === 'inprocess') dayHours += unitHours * 0.5;
   });
   if (dayHours > 0) {
    totalHours += dayHours;
    studyDaysCount += 1;
   }
  });

  return {
   totalHours: Number(totalHours.toFixed(2)),
   studyDaysCount
  };
 }

 function computeCurriculumBreakdown(step) {
  const unitHours = getSlotHours(step);
  const map = {};
  (step.programs || []).forEach(p => {
   map[p.id] = { hours: 0, days: new Set(), goodSlots: 0 };
  });

  Object.keys(step.logs || {}).forEach(dateKey => {
   const weekMon = getMondayISO(dateKey);
   const dayLog = step.logs[dateKey] || {};
   Object.keys(dayLog).forEach(slotId => {
    const st = dayLog[slotId];
    if (st !== 'good' && st !== 'inprocess') return;
    const progId = getEffectiveWeekProgram(step, weekMon, slotId);
    if (!map[progId]) map[progId] = { hours: 0, days: new Set(), goodSlots: 0 };
    if (st === 'good') {
     map[progId].hours += unitHours;
     map[progId].goodSlots += 1;
     map[progId].days.add(dateKey);
    } else if (st === 'inprocess') {
     map[progId].hours += unitHours * 0.5;
     map[progId].days.add(dateKey);
    }
   });
  });

  return map;
 }

 function getNextUnusedColor(step) {
  return SCIENTIFIC_PALETTE[(step.programs || []).length % SCIENTIFIC_PALETTE.length].hex;
 }

 // Generate harmonious shades around a chosen base hex color for "Apply Same Tone"
 function generateHarmoniousTone(hex, index) {
  const clean = String(hex || '#3F7D6A').replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const factors = [1.0, 0.86, 1.12, 0.75, 1.22];
  const f = factors[index % factors.length];
  const clamp = (v) => Math.max(25, Math.min(220, Math.round(v * f)));
  const toHex = (v) => clamp(v).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
 }

 // V6.2 Helpers: Apply Master Template to a Lesson
 function applyTemplateToLesson(step, lessonId, templateId) {
  const tpl = (step.templates || []).find(t => t.id === templateId);
  if (!tpl || !lessonId) return false;
  if (!step.lessonActivities) step.lessonActivities = {};

  const clonedCols = (tpl.columns || []).map(c => ({ id: c.id, name: c.name }));
  const clonedRows = (tpl.defaultRows || []).map((r, idx) => ({
   id: uid('arow'),
   label: r.label || `Ngày ${idx + 1}`,
   values: Object.assign({}, r.values || {}),
   done: false
  }));

  if (!clonedRows.length) {
   const emptyVals = {};
   clonedCols.forEach(c => { emptyVals[c.id] = ''; });
   clonedRows.push({ id: uid('arow'), label: 'Ngày 1', values: emptyVals, done: false });
  }

  step.lessonActivities[lessonId] = {
   templateId: tpl.id,
   columns: clonedCols,
   rows: clonedRows
  };
  return true;
 }

 function getLessonActivityProgress(step, lessonId) {
  const act = step.lessonActivities && step.lessonActivities[lessonId];
  if (!act || !Array.isArray(act.rows) || !act.rows.length) {
   return { total: 0, done: 0, pct: 0 };
  }
  const total = act.rows.length;
  const done = act.rows.filter(r => r.done).length;
  const pct = Math.round((done / total) * 100);
  return { total, done, pct };
 }

 function syncLessonDoneFromActivity(step, lessonId, isDone) {
  if (!lessonId) return false;
  let found = false;
  (step.stages || []).forEach(st => {
   (st.lessons || []).forEach(ls => {
    if (ls.id === lessonId) {
     ls.done = Boolean(isDone);
     found = true;
    }
   });
  });
  return found;
 }

 function findLessonMeta(step, lessonId) {
  for (let i = 0; i < (step.stages || []).length; i++) {
   const st = step.stages[i];
   for (let j = 0; j < (st.lessons || []).length; j++) {
    const ls = st.lessons[j];
    if (ls.id === lessonId) {
     const prog = (step.programs || []).find(p => p.id === st.programId);
     const parent = prog ? (step.programParents || []).find(g => g.id === prog.parentId) : null;
     return { stage: st, stageIdx: i, lesson: ls, lessonIdx: j, program: prog, parent };
    }
   }
  }
  return null;
 }

 // Get currently active (in-progress) lessons for Tab 1 Dashboard
 function getActiveLessons(step) {
  const results = [];
  const progMap = new Map((step.programs || []).map(p => [p.id, p]));
  const parentMap = new Map((step.programParents || []).map(g => [g.id, g]));

  // Find first incomplete lesson per parent curriculum
  const seenParent = new Set();
  (step.stages || []).forEach(st => {
   const prog = progMap.get(st.programId);
   const parent = prog ? parentMap.get(prog.parentId) : null;
   const parentId = parent ? parent.id : 'unknown';

   (st.lessons || []).forEach(ls => {
    if (ls.done) return;
    const actProg = getLessonActivityProgress(step, ls.id);
    if (actProg.total > 0 && actProg.done > 0) {
     results.push({
      lessonId: ls.id,
      title: ls.title,
      stageName: st.name || 'Giai đoạn',
      programId: prog ? prog.id : '',
      programName: prog ? prog.name : '—',
      programColor: prog ? prog.color : '#3F7D6A',
      parentId,
      parentName: parent ? parent.name : '—',
      actDone: actProg.done,
      actTotal: actProg.total,
      actPct: actProg.pct
     });
     seenParent.add(parentId);
    } else if (!seenParent.has(parentId)) {
     results.push({
      lessonId: ls.id,
      title: ls.title,
      stageName: st.name || 'Giai đoạn',
      programId: prog ? prog.id : '',
      programName: prog ? prog.name : '—',
      programColor: prog ? prog.color : '#3F7D6A',
      parentId,
      parentName: parent ? parent.name : '—',
      actDone: actProg.done,
      actTotal: actProg.total,
      actPct: actProg.pct
     });
     seenParent.add(parentId);
    }
   });
  });

  return results;
 }

 window.EP_StepCore = {
  SCIENTIFIC_PALETTE,
  SUGGESTED_COLORS,
  uid,
  getMondayISO,
  createDefaultFlowTemplate,
  ensureStepState,
  getSlotHours,
  getWeekIndex,
  getWeekMondayByIndex,
  getEffectiveWeekProgram,
  setWeekProgramForward,
  computeGlobalStats,
  computeCurriculumBreakdown,
  getNextUnusedColor,
  generateHarmoniousTone,
  applyTemplateToLesson,
  getLessonActivityProgress,
  syncLessonDoneFromActivity,
  findLessonMeta,
  getActiveLessons
 };
})();
