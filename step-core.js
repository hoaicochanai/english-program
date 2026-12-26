/* ==========================================================================
   STEP TRACKER V5 - CORE STATE, AUTO-PREFILL INPROCESS, REST DAY & UNDO
   - Clean blank default template + Auto-Migration from V1 / V4.x
   - Option 2B: Auto-prefill 'Inprocess' on new active days, Fixed Weekly Rest
     Day (default Sunday = 0), and 1-click Rest Day Swap
   - Smart Color Palette auto-suggester for Programs
   - Session Audit Undo Stack (up to 25 named actions)
   ========================================================================== */

(function () {
  'use strict';

  const MAX_UNDO = 25;
  let undoStack = [];

  const HARMONIOUS_PALETTE = [
    '#002D62', '#1E56A0', '#0D9488', '#2563EB',
    '#7C3AED', '#B45309', '#059669', '#4F46E5',
    '#0284C7', '#9333EA', '#C2410C', '#15803D'
  ];

  function createDefaultStepState() {
    const today = EP_Core.todayISO();
    return {
      startDate: today,
      slotMinutes: 30,
      netMinutesPerBlock: 25,
      weeklyTargetHours: 15,
      lowEnergyPercent: 60,
      fixedRestDay: 0, // 0 = Sunday, 1..6 = Mon..Sat, -1 = None
      restOverrides: {}, // { 'YYYY-MM-DD': true (force rest) | false (force study) }
      lowEnergyWeeks: {}, // { 'YYYY-MM-DD (Monday)': true }
      programs: [
        { id: 'prog_ms', name: 'Mini-Story', parent: 'Effortless English', color: '#002D62' },
        { id: 'prog_pov', name: 'Point of View', parent: 'Effortless English', color: '#1E56A0' },
        { id: 'prog_main', name: 'Main Audio', parent: 'Effortless English', color: '#0D9488' }
      ],
      slots: [
        { id: 'slot_1', name: 'Slot 1', time: '06:00 - 06:30', programId: 'prog_ms' },
        { id: 'slot_2', name: 'Slot 2', time: '06:30 - 07:00', programId: 'prog_ms' },
        { id: 'slot_3', name: 'Slot 3', time: '19:30 - 20:00', programId: 'prog_pov' },
        { id: 'slot_4', name: 'Slot 4', time: '20:00 - 20:30', programId: 'prog_main' }
      ],
      logs: {}, // { 'YYYY-MM-DD': { 'slot_1': { status: 'Good'|'Inprocess'|'Bad'|'Ignore', programId: '...' } } }
      phases: [
        { id: 'gd1', code: 'GD1', title: 'Nền tảng & Phát âm', targetHours: 200, note: 'Làm quen âm thanh & phản xạ cơ bản' },
        { id: 'gd2', code: 'GD2', title: 'Nghe sâu Mini-Story', targetHours: 400, note: 'Tích lũy từ vựng 95/5 & tốc độ tự nhiên' },
        { id: 'gd3', code: 'GD3', title: 'Mở rộng & Thực chiến', targetHours: 600, note: 'Nghe hiểu đa chủ đề & giao tiếp trôi chảy' },
        { id: 'gd4', code: 'GD4', title: 'Tự chủ & Chuyên ngành', targetHours: 800, note: 'Đọc nghe tài liệu IT & môi trường quốc tế' }
      ],
      courses: [],
      exams: []
    };
  }

  function normalizeStepState(raw) {
    const def = createDefaultStepState();
    const st = Object.assign({}, def, raw || {});
    st.startDate = EP_Core.parseVNDateToISO(st.startDate) || (st.startDate && st.startDate.slice(0, 10)) || def.startDate;
    st.slotMinutes = Math.max(5, Number(st.slotMinutes || 30));
    st.netMinutesPerBlock = Math.max(5, Number(st.netMinutesPerBlock || 25));
    st.weeklyTargetHours = Math.max(1, Number(st.weeklyTargetHours || 15));
    st.lowEnergyPercent = Math.max(20, Math.min(90, Number(st.lowEnergyPercent || 60)));
    st.fixedRestDay = st.fixedRestDay === undefined ? 0 : Number(st.fixedRestDay);
    if (!st.restOverrides || typeof st.restOverrides !== 'object') st.restOverrides = {};
    if (!st.lowEnergyWeeks || typeof st.lowEnergyWeeks !== 'object') st.lowEnergyWeeks = {};
    if (!Array.isArray(st.programs) || !st.programs.length) st.programs = def.programs;
    if (!Array.isArray(st.slots) || !st.slots.length) st.slots = def.slots;
    if (!st.logs || typeof st.logs !== 'object') st.logs = {};
    if (!Array.isArray(st.phases) || !st.phases.length) st.phases = def.phases;
    if (!Array.isArray(st.courses)) st.courses = [];
    if (!Array.isArray(st.exams)) st.exams = [];

    st.courses.forEach((c) => {
      if (!c.id) c.id = 'crs_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      if (!c.parent) c.parent = 'General';
      if (!c.phaseId) c.phaseId = st.phases[0].id;
      c.estRounds = Math.max(1, Number(c.estRounds || 5));
      c.archived = Boolean(c.archived);
      if (!Array.isArray(c.lessons)) c.lessons = [];
      c.lessons.forEach((ls) => {
        if (!ls.id) ls.id = 'ls_' + Math.random().toString(36).slice(2, 8);
        ls.rounds = Math.max(0, Number(ls.rounds || 0));
      });
    });

    return st;
  }

  function getStepState() {
    const db = EP_Core.getMasterDB();
    if (!db.step || typeof db.step !== 'object') {
      db.step = createDefaultStepState();
      EP_Core.saveMasterDB(db, true);
    } else {
      db.step = normalizeStepState(db.step);
    }
    return db.step;
  }

  function commitStepState(nextState, actionLabel) {
    const db = EP_Core.getMasterDB();
    if (actionLabel) {
      undoStack.push({
        label: actionLabel,
        snapshot: JSON.stringify(db.step)
      });
      if (undoStack.length > MAX_UNDO) undoStack.shift();
    }
    db.step = normalizeStepState(nextState);
    EP_Core.saveMasterDB(db);
    window.dispatchEvent(new CustomEvent('ep-step-updated'));
  }

  function undoStep() {
    if (!undoStack.length) return null;
    const entry = undoStack.pop();
    const db = EP_Core.getMasterDB();
    db.step = normalizeStepState(JSON.parse(entry.snapshot));
    EP_Core.saveMasterDB(db);
    window.dispatchEvent(new CustomEvent('ep-step-updated'));
    return entry.label;
  }

  function getUndoInfo() {
    return {
      count: undoStack.length,
      label: undoStack.length ? undoStack[undoStack.length - 1].label : ''
    };
  }

  /* ========================================================================
     REST DAY & AUTO-PREFILL 'INPROCESS' ENGINE (OPTION 2B)
     ======================================================================== */
  function isRestDate(st, isoDate) {
    if (st.restOverrides && Object.prototype.hasOwnProperty.call(st.restOverrides, isoDate)) {
      return Boolean(st.restOverrides[isoDate]);
    }
    if (st.fixedRestDay < 0) return false;
    const dt = EP_Core.parseLocalISO(isoDate);
    if (!dt) return false;
    return dt.getDay() === Number(st.fixedRestDay);
  }

  function ensureDayPrefilled(st, isoDate) {
    const today = EP_Core.todayISO();
    if (isoDate !== today) return false;
    if (isRestDate(st, isoDate)) return false;

    if (!st.logs[isoDate]) st.logs[isoDate] = {};
    let changed = false;
    st.slots.forEach((slot) => {
      if (!st.logs[isoDate][slot.id]) {
        st.logs[isoDate][slot.id] = {
          status: 'Inprocess',
          programId: slot.programId || (st.programs[0] && st.programs[0].id) || ''
        };
        changed = true;
      }
    });
    return changed;
  }

  function suggestNextProgramColor(st) {
    const used = new Set((st.programs || []).map((p) => (p.color || '').toUpperCase()));
    for (let i = 0; i < HARMONIOUS_PALETTE.length; i++) {
      if (!used.has(HARMONIOUS_PALETTE[i].toUpperCase())) {
        return HARMONIOUS_PALETTE[i];
      }
    }
    return HARMONIOUS_PALETTE[(st.programs || []).length % HARMONIOUS_PALETTE.length];
  }

  function getMondayOfISO(isoDate) {
    const dt = EP_Core.parseLocalISO(isoDate) || new Date();
    const day = dt.getDay(); // 0=Sun, 1=Mon...
    const diff = day === 0 ? -6 : 1 - day;
    dt.setDate(dt.getDate() + diff);
    return EP_Core.toLocalISO(dt);
  }

  function computeGlobalStats(st) {
    const minPerBlock = Number(st.netMinutesPerBlock || 25);
    let totalGoodBlocks = 0;
    let totalInprocessBlocks = 0;
    let totalBadBlocks = 0;
    const programBlocks = {}; // progId -> good blocks
    const dailyGoodMap = {}; // isoDate -> good blocks

    Object.keys(st.logs || {}).forEach((dateISO) => {
      const dayLog = st.logs[dateISO] || {};
      Object.entries(dayLog).forEach(([slotId, cell]) => {
        if (!cell) return;
        const status = typeof cell === 'string' ? cell : cell.status;
        const slotObj = st.slots.find((s) => s.id === slotId);
        const progId = (typeof cell === 'object' && cell.programId) || (slotObj && slotObj.programId) || 'other';

        if (status === 'Good') {
          totalGoodBlocks++;
          programBlocks[progId] = (programBlocks[progId] || 0) + 1;
          dailyGoodMap[dateISO] = (dailyGoodMap[dateISO] || 0) + 1;
        } else if (status === 'Inprocess') {
          totalInprocessBlocks++;
        } else if (status === 'Bad') {
          totalBadBlocks++;
        }
      });
    });

    const totalHours = (totalGoodBlocks * minPerBlock) / 60;
    const today = EP_Core.todayISO();
    const elapsedDays = Math.max(1, EP_Core.diffDaysISO(st.startDate, today) + 1);
    const elapsedWeeks = Math.max(1, elapsedDays / 7);
    const weeklyPaceHours = totalHours / elapsedWeeks;

    const currentMilestoneTarget = (Math.floor(totalHours / 200) + 1) * 200;
    const prevMilestoneBase = currentMilestoneTarget - 200;
    const pctInMilestone = Math.min(100, Math.max(0, ((totalHours - prevMilestoneBase) / 200) * 100));

    let etaISO = null;
    if (weeklyPaceHours > 0.1) {
      const remainingHours = Math.max(0, currentMilestoneTarget - totalHours);
      const daysNeeded = Math.ceil((remainingHours / weeklyPaceHours) * 7);
      etaISO = EP_Core.addDaysISO(today, daysNeeded);
    }

    return {
      totalGoodBlocks,
      totalInprocessBlocks,
      totalBadBlocks,
      totalHours,
      weeklyPaceHours,
      currentMilestoneTarget,
      prevMilestoneBase,
      pctInMilestone,
      etaISO,
      programBlocks,
      dailyGoodMap
    };
  }

  window.StepCore = {
    createDefaultStepState,
    getStepState,
    commitStepState,
    undoStep,
    getUndoInfo,
    isRestDate,
    ensureDayPrefilled,
    suggestNextProgramColor,
    getMondayOfISO,
    computeGlobalStats
  };
})();
