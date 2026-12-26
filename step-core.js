(function () {
  'use strict';

  const C = window.EP_Core;
  if (!C) return;

  const SUGGESTED_COLORS = [
    '#002D62', '#1D4ED8', '#047857', '#B45309', '#7C3AED',
    '#BE123C', '#0F766E', '#4338CA', '#C2410C', '#15803D',
    '#0369A1', '#A21CAF'
  ];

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
        programParents: [{ id: pg1, name: 'Effortless English' }],
        programs: [
          { id: pc1, parentId: pg1, name: 'Original', color: '#002D62' },
          { id: pc2, parentId: pg1, name: 'Flow', color: '#047857' },
          { id: pc3, parentId: pg1, name: 'Power', color: '#1D4ED8' }
        ],
        slots: [
          { id: uid('slot'), where: 'Morning House', name: 'Slot 1', color: '#002D62', active: true },
          { id: uid('slot'), where: 'Ride to work', name: 'Slot 2', color: '#B45309', active: true },
          { id: uid('slot'), where: 'On Work', name: 'Slot 3', color: '#7C3AED', active: true },
          { id: uid('slot'), where: 'Ride home', name: 'Slot 4', color: '#B45309', active: true },
          { id: uid('slot'), where: 'Evening House', name: 'Slot 5', color: '#047857', active: true }
        ],
        weekPrograms: {},
        logs: {},
        stages: [],
        exams: []
      };
      mutated = true;
    }

    const s = db.step;
    if (!s.startDate) { s.startDate = getMondayISO(C.todayISO()); mutated = true; }
    if (!Number(s.slotMinutes) || Number(s.slotMinutes) <= 0) { s.slotMinutes = 25; mutated = true; }
    if (!Number(s.weeklyTargetHours) || Number(s.weeklyTargetHours) <= 0) { s.weeklyTargetHours = 15; mutated = true; }

    if (!Array.isArray(s.programParents) || !s.programParents.length) {
      s.programParents = [{ id: uid('pg'), name: 'Effortless English' }];
      mutated = true;
    }
    if (!Array.isArray(s.programs) || !s.programs.length) {
      s.programs = [{ id: uid('pc'), parentId: s.programParents[0].id, name: 'Original', color: '#002D62' }];
      mutated = true;
    }
    if (!Array.isArray(s.slots) || !s.slots.length) {
      s.slots = [{ id: uid('slot'), where: 'Home', name: 'Slot 1', color: '#002D62', active: true }];
      mutated = true;
    }

    // Auto-repair legacy slot structures so undefinedh never happens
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
      return wp[weekMondayISO][slotId];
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
    const used = new Set((step.programs || []).map(p => (p.color || '').toUpperCase()));
    for (let i = 0; i < SUGGESTED_COLORS.length; i++) {
      if (!used.has(SUGGESTED_COLORS[i].toUpperCase())) return SUGGESTED_COLORS[i];
    }
    return SUGGESTED_COLORS[(step.programs || []).length % SUGGESTED_COLORS.length];
  }

  window.EP_StepCore = {
    SUGGESTED_COLORS,
    uid,
    getMondayISO,
    ensureStepState,
    getSlotHours,
    getWeekIndex,
    getWeekMondayByIndex,
    getEffectiveWeekProgram,
    setWeekProgramForward,
    computeGlobalStats,
    computeCurriculumBreakdown,
    getNextUnusedColor
  };
})();
