/* ==========================================================================
   STEP TRACKER V5.2 - CORE ENGINE (STATE, STAGES, PROGRAMS, STATS & UNDO)
   - Clean blank template on fresh install; auto-migrates V1/V4/V5.0/V5.1
   - Tracks 4 statuses: Good, Inprocess, Bad, Ignore (and Empty)
   - Sequential stage calculation, exact net hours & distinct days studied
   ========================================================================== */

(function () {
  'use strict';

  const MAX_UNDO = 25;
  let undoStack = [];

  function createDefaultStepState() {
    const today = EP_Core.todayISO();
    const defaultSlots = [];
    for (let i = 1; i <= 11; i++) {
      defaultSlots.push({
        id: 'slot_' + i,
        name: `Slot ${i}`,
        timeRange: ''
      });
    }
    return {
      startDate: today,
      blockMinutes: 30,
      netMinutesPerBlock: 25,
      weeklyTargetHours: 15,
      studyDaysOfWeek: [1, 2, 3, 4, 5, 6],
      activeProgramId: '',
      slots: defaultSlots,
      programs: [],
      stages: [],
      logs: {},
      offDays: {},
      exams: []
    };
  }

  function getStepState() {
    const db = EP_Core.getMasterDB();
    if (!db.step || typeof db.step !== 'object') {
      db.step = createDefaultStepState();
      EP_Core.saveMasterDB(db, true);
    }
    const st = db.step;

    if (!st.startDate) st.startDate = EP_Core.todayISO();
    st.startDate = EP_Core.parseVNDateToISO(st.startDate) || st.startDate.slice(0, 10);
    st.blockMinutes = Math.max(5, Number(st.blockMinutes || 30));
    st.netMinutesPerBlock = Math.max(5, Number(st.netMinutesPerBlock || 25));
    st.weeklyTargetHours = Math.max(0.5, Number(st.weeklyTargetHours || 15));

    if (!Array.isArray(st.studyDaysOfWeek) || st.studyDaysOfWeek.length === 0) {
      st.studyDaysOfWeek = [1, 2, 3, 4, 5, 6];
    }
    if (!Array.isArray(st.slots) || st.slots.length === 0) {
      st.slots = createDefaultStepState().slots;
    }
    st.slots.forEach((s, idx) => {
      if (!s.id) s.id = 'slot_' + (idx + 1);
      if (!s.name) s.name = `Slot ${idx + 1}`;
      if (s.timeRange === undefined) s.timeRange = '';
    });

    if (!Array.isArray(st.programs)) st.programs = [];
    st.programs.forEach((p, idx) => {
      if (!p.id) p.id = 'prog_' + (idx + 1);
      if (!p.name) p.name = `Program ${idx + 1}`;
      p.targetHours = Number(p.targetHours || 0);
    });

    if (st.activeProgramId && !st.programs.some((p) => p.id === st.activeProgramId)) {
      st.activeProgramId = st.programs.length ? st.programs[0].id : '';
    }

    if (!Array.isArray(st.stages)) st.stages = [];
    if (!st.logs || typeof st.logs !== 'object') st.logs = {};
    if (!st.offDays || typeof st.offDays !== 'object') st.offDays = {};
    if (!Array.isArray(st.exams)) st.exams = [];

    return st;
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
    db.step = nextState;
    EP_Core.saveMasterDB(db);
    window.dispatchEvent(new CustomEvent('ep-step-updated'));
  }

  function undoStepAction() {
    if (!undoStack.length) return false;
    const entry = undoStack.pop();
    const db = EP_Core.getMasterDB();
    db.step = JSON.parse(entry.snapshot);
    EP_Core.saveMasterDB(db);
    window.dispatchEvent(new CustomEvent('ep-step-updated'));
    EP_Core.showToast(`↩️ Đã hoàn tác: ${entry.label}`);
    return true;
  }

  function getUndoInfo() {
    if (!undoStack.length) return null;
    return undoStack[undoStack.length - 1];
  }

  /* ========================================================================
     2. WEEK & DAY HELPERS (MONDAY -> SUNDAY)
     ======================================================================== */
  function getMondayOfWeekISO(isoStr) {
    const dt = EP_Core.parseLocalISO(isoStr) || new Date();
    const day = dt.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
    const diffToMon = day === 0 ? -6 : 1 - day;
    dt.setDate(dt.getDate() + diffToMon);
    return EP_Core.toLocalISO(dt);
  }

  function getWeekDatesISO(anchorISO) {
    const mon = getMondayOfWeekISO(anchorISO);
    const list = [];
    for (let i = 0; i < 7; i++) {
      list.push(EP_Core.addDaysISO(mon, i));
    }
    return list;
  }

  function isDayOff(st, isoDate) {
    if (st.offDays && Object.prototype.hasOwnProperty.call(st.offDays, isoDate)) {
      return Boolean(st.offDays[isoDate]);
    }
    const dt = EP_Core.parseLocalISO(isoDate);
    if (!dt) return false;
    return !st.studyDaysOfWeek.includes(dt.getDay());
  }

  function computeSequentialStages(st) {
    let cursorISO = st.startDate;
    return st.stages.map((stage, idx) => {
      const weeks = Math.max(1, Number(stage.weeks || 1));
      const totalDays = weeks * 7;
      const startISO = cursorISO;
      const endISO = EP_Core.addDaysISO(startISO, totalDays - 1);
      cursorISO = EP_Core.addDaysISO(endISO, 1);

      let goodSlots = 0;
      let studyDaysSet = new Set();

      Object.keys(st.logs || {}).forEach((dISO) => {
        if (dISO >= startISO && dISO <= endISO) {
          const dayLog = st.logs[dISO] || {};
          let dayHasWork = false;
          Object.values(dayLog).forEach((cell) => {
            const status = typeof cell === 'string' ? cell : (cell && cell.status);
            if (status === 'Good') {
              goodSlots++;
              dayHasWork = true;
            } else if (status === 'Inprocess' || status === 'Bad') {
              dayHasWork = true;
            }
          });
          if (dayHasWork) studyDaysSet.add(dISO);
        }
      });

      const netHours = (goodSlots * st.netMinutesPerBlock) / 60;
      const targetHours = Number(stage.targetHours || (weeks * st.weeklyTargetHours));

      return Object.assign({}, stage, {
        index: idx + 1,
        startISO,
        endISO,
        goodSlots,
        netHours,
        targetHours,
        daysStudied: studyDaysSet.size
      });
    });
  }

  /* ========================================================================
     3. PROGRAM & GLOBAL METRICS AGGREGATION
     ======================================================================== */
  function computeOverallStats(st) {
    let totalGood = 0;
    let totalInprocess = 0;
    let totalBad = 0;
    let totalIgnore = 0;
    const allStudyDays = new Set();

    const progMap = new Map();
    st.programs.forEach((p) => {
      progMap.set(p.id, {
        id: p.id,
        name: p.name,
        targetHours: Number(p.targetHours || 0),
        goodSlots: 0,
        inprocessSlots: 0,
        badSlots: 0,
        daysSet: new Set()
      });
    });

    const unassigned = {
      id: '__unassigned__',
      name: 'Chưa gắn chương trình',
      targetHours: 0,
      goodSlots: 0,
      inprocessSlots: 0,
      badSlots: 0,
      daysSet: new Set()
    };

    Object.entries(st.logs || {}).forEach(([dISO, dayLog]) => {
      let dayActive = false;
      Object.values(dayLog || {}).forEach((cell) => {
        const status = typeof cell === 'string' ? cell : (cell && cell.status);
        const progId = typeof cell === 'object' && cell ? cell.programId : '';
        if (!status) return;

        if (status === 'Good') totalGood++;
        else if (status === 'Inprocess') totalInprocess++;
        else if (status === 'Bad') totalBad++;
        else if (status === 'Ignore') totalIgnore++;

        if (status === 'Good' || status === 'Inprocess' || status === 'Bad') {
          dayActive = true;
          const bucket = (progId && progMap.has(progId)) ? progMap.get(progId) : unassigned;
          if (status === 'Good') bucket.goodSlots++;
          else if (status === 'Inprocess') bucket.inprocessSlots++;
          else if (status === 'Bad') bucket.badSlots++;
          bucket.daysSet.add(dISO);
        }
      });
      if (dayActive) allStudyDays.add(dISO);
    });

    const netHoursTotal = (totalGood * st.netMinutesPerBlock) / 60;
    const programStats = Array.from(progMap.values()).map((b) => ({
      id: b.id,
      name: b.name,
      targetHours: b.targetHours,
      goodSlots: b.goodSlots,
      inprocessSlots: b.inprocessSlots,
      badSlots: b.badSlots,
      netHours: (b.goodSlots * st.netMinutesPerBlock) / 60,
      daysStudied: b.daysSet.size
    }));

    if (unassigned.goodSlots > 0 || unassigned.inprocessSlots > 0 || unassigned.badSlots > 0) {
      programStats.push({
        id: unassigned.id,
        name: unassigned.name,
        targetHours: 0,
        goodSlots: unassigned.goodSlots,
        inprocessSlots: unassigned.inprocessSlots,
        badSlots: unassigned.badSlots,
        netHours: (unassigned.goodSlots * st.netMinutesPerBlock) / 60,
        daysStudied: unassigned.daysSet.size
      });
    }

    return {
      totalGood,
      totalInprocess,
      totalBad,
      totalIgnore,
      netHoursTotal,
      totalDaysStudied: allStudyDays.size,
      programStats
    };
  }

  window.EP_StepCore = {
    createDefaultStepState,
    getStepState,
    commitStepState,
    undoStepAction,
    getUndoInfo,
    getMondayOfWeekISO,
    getWeekDatesISO,
    isDayOff,
    computeSequentialStages,
    computeOverallStats
  };
})();
