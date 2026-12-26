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
    if (!db.step || typeof db.step !== 'object') {
      const pg1 = uid('pg');
      const pc1 = uid('pc');
      const pc2 = uid('pc');
      db.step = {
        startDate: '2026-09-07',
        weeklyTargetHours: 15,
        programParents: [{ id: pg1, name: 'Effortless English' }],
        programs: [
          { id: pc1, parentId: pg1, name: 'Flow English', color: '#002D62' },
          { id: pc2, parentId: pg1, name: 'Pronunciation & Speaking', color: '#047857' }
        ],
        slots: [
          { id: uid('slot'), where: 'Sáng (Tại nhà)', name: 'Slot 1', color: '#002D62', hours: 0.5, active: true },
          { id: uid('slot'), where: 'Sáng (Tại nhà)', name: 'Slot 2', color: '#002D62', hours: 0.5, active: true },
          { id: uid('slot'), where: 'Trưa (Văn phòng)', name: 'Slot 3', color: '#1D4ED8', hours: 0.5, active: true },
          { id: uid('slot'), where: 'Tối (Tại nhà)', name: 'Slot 4', color: '#047857', hours: 0.5, active: true },
          { id: uid('slot'), where: 'Tối (Tại nhà)', name: 'Slot 5', color: '#047857', hours: 0.5, active: true },
          { id: uid('slot'), where: 'Tối (Tại nhà)', name: 'Slot 6', color: '#047857', hours: 0.5, active: true }
        ],
        weekPrograms: {},
        logs: {},
        restDays: {},
        stages: [],
        exams: []
      };
      C.saveMasterDB(db, true);
    }

    const s = db.step;
    if (!s.startDate) s.startDate = '2026-09-07';
    if (!s.weeklyTargetHours) s.weeklyTargetHours = 15;
    if (!Array.isArray(s.programParents) || !s.programParents.length) {
      s.programParents = [{ id: uid('pg'), name: 'General Programs' }];
    }
    if (!Array.isArray(s.programs) || !s.programs.length) {
      s.programs = [{ id: uid('pc'), parentId: s.programParents[0].id, name: 'Main Course', color: '#002D62' }];
    }
    if (!Array.isArray(s.slots) || !s.slots.length) {
      s.slots = [{ id: uid('slot'), where: 'Home', name: 'Slot 1', color: '#002D62', hours: 0.5, active: true }];
    }
    if (!s.weekPrograms || typeof s.weekPrograms !== 'object') s.weekPrograms = {};
    if (!s.logs || typeof s.logs !== 'object') s.logs = {};
    if (!s.restDays || typeof s.restDays !== 'object') s.restDays = {};
    if (!Array.isArray(s.stages)) s.stages = [];
    if (!Array.isArray(s.exams)) s.exams = [];
    return db;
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
    return inherited || (step.programs[0] ? step.programs[0].id : '');
  }

  function setWeekProgramForward(step, weekMondayISO, slotId, programId) {
    if (!step.weekPrograms) step.weekPrograms = {};
    if (!step.weekPrograms[weekMondayISO]) step.weekPrograms[weekMondayISO] = {};
    step.weekPrograms[weekMondayISO][slotId] = programId;

    // Inherit forward to future weeks that already have explicit overrides, without touching past weeks
    Object.keys(step.weekPrograms).forEach(wKey => {
      if (wKey > weekMondayISO && step.weekPrograms[wKey]) {
        step.weekPrograms[wKey][slotId] = programId;
      }
    });
  }

  function computeGlobalStats(step) {
    const slotMap = {};
    (step.slots || []).forEach(sl => {
      slotMap[sl.id] = Number(sl.hours || 0);
    });

    let totalHours = 0;
    let studyDaysCount = 0;

    Object.keys(step.logs || {}).forEach(dateKey => {
      const dayLog = step.logs[dateKey] || {};
      let dayHours = 0;
      Object.keys(dayLog).forEach(slotId => {
        const st = dayLog[slotId];
        if (st === 'good') dayHours += (slotMap[slotId] || 0);
        else if (st === 'inprocess') dayHours += (slotMap[slotId] || 0) * 0.5;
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
    getWeekIndex,
    getWeekMondayByIndex,
    getEffectiveWeekProgram,
    setWeekProgramForward,
    computeGlobalStats,
    getNextUnusedColor
  };
})();
