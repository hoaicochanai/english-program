/* ==========================================================================
   STEP TRACKER V5.1 - CORE STATE, AUTO-MIGRATION, UNIQUE COLOR PICKER,
   USER-DEFINED SLOTS, SEQUENTIAL STAGES & HOURS/DAYS ANALYTICS
   ========================================================================== */

(function () {
  'use strict';

  const DISTINCT_PALETTE = [
    '#002D62', '#1B5E20', '#8E1B1B', '#92400E', '#4A148C',
    '#006064', '#AD1457', '#283593', '#2E7D32', '#BF360C',
    '#0D47A1', '#37474F', '#6A1B9A', '#004D40', '#880E4F',
    '#1565C0', '#558B2F', '#D84315', '#4527A0', '#00838F'
  ];

  function createDefaultStepState() {
    const defaultSlots = [];
    for (let i = 1; i <= 11; i++) {
      defaultSlots.push({
        id: 'slot_' + i,
        name: `Slot ${i}`
      });
    }

    return {
      netMinutesPerBlock: 25,
      defaultRestDay: 0, // 0 = Sunday
      restOverrides: {}, // { 'YYYY-MM-DD': true | false }
      parentGroups: ['Effortless English', 'Coach Chad', 'Pronunciation'],
      programs: [
        { id: 'prog_1', parentGroup: 'Effortless English', name: 'Mini-Story', color: '#002D62' },
        { id: 'prog_2', parentGroup: 'Effortless English', name: 'Point of View', color: '#1B5E20' },
        { id: 'prog_3', parentGroup: 'Effortless English', name: 'Main Audio', color: '#006064' },
        { id: 'prog_4', parentGroup: 'Coach Chad', name: 'Morning Shadowing', color: '#92400E' },
        { id: 'prog_5', parentGroup: 'Pronunciation', name: 'Transatlantic Drill', color: '#4A148C' }
      ],
      slots: defaultSlots,
      logs: {}, // { 'YYYY-MM-DD': { 'slot_1': { status: 'Good', programId: 'prog_1' } } }
      stages: [
        {
          id: 'stg_1',
          name: 'Giai đoạn 1 — Khởi Động & Nền Tảng Nghe Sâu',
          targetHours: 50,
          desc: 'Tập trung làm quen nhịp độ nghe hằng ngày và xây dựng thói quen kỷ luật.'
        },
        {
          id: 'stg_2',
          name: 'Giai đoạn 2 — Phản Xạ Mini-Story & Ngữ Âm',
          targetHours: 150,
          desc: 'Tăng tốc phản xạ hỏi – đáp nhanh và luyện phát âm chuẩn xác.'
        }
      ],
      courses: [],
      collapsedCourses: {},
      examScores: []
    };
  }

  function getStepState() {
    const db = EP_Core.getMasterDB();
    if (!db.step || typeof db.step !== 'object') {
      db.step = createDefaultStepState();
      EP_Core.saveMasterDB(db, true);
    }

    const s = db.step;
    s.netMinutesPerBlock = Math.max(1, Number(s.netMinutesPerBlock || 25));
    if (typeof s.defaultRestDay !== 'number') s.defaultRestDay = 0;
    if (!s.restOverrides || typeof s.restOverrides !== 'object') s.restOverrides = {};
    if (!Array.isArray(s.parentGroups) || !s.parentGroups.length) {
      s.parentGroups = ['Effortless English', 'Coach Chad', 'Pronunciation'];
    }
    if (!Array.isArray(s.programs)) s.programs = [];
    if (!Array.isArray(s.slots) || !s.slots.length) {
      s.slots = createDefaultStepState().slots;
    }
    if (!s.logs || typeof s.logs !== 'object') s.logs = {};
    if (!Array.isArray(s.stages)) s.stages = [];
    if (!Array.isArray(s.courses)) s.courses = [];
    if (!s.collapsedCourses || typeof s.collapsedCourses !== 'object') s.collapsedCourses = {};
    if (!Array.isArray(s.examScores)) s.examScores = [];

    // Ensure every program has valid parentGroup and unique color
    s.programs.forEach((p, idx) => {
      if (!p.id) p.id = 'prog_' + Date.now() + '_' + idx;
      if (!p.parentGroup) p.parentGroup = s.parentGroups[0];
      if (!s.parentGroups.includes(p.parentGroup)) s.parentGroups.push(p.parentGroup);
      if (!p.color) p.color = getNextUniqueColor(s, p.id);
    });

    // Clean legacy slot properties (no time range, no forced default program)
    s.slots = s.slots.map((sl, idx) => ({
      id: sl.id || ('slot_' + (idx + 1)),
      name: sl.name || `Slot ${idx + 1}`
    }));

    // Normalize courses & auto-lock completed lessons
    s.courses.forEach((c) => {
      if (!c.id) c.id = 'crs_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const prog = s.programs.find((p) => p.id === c.programId) || s.programs[0];
      if (prog) {
        c.programId = prog.id;
        c.parentGroup = prog.parentGroup;
      } else {
        c.parentGroup = c.parentGroup || s.parentGroups[0];
      }
      if (!Array.isArray(c.lessons)) c.lessons = [];
      c.lessons.forEach((ls) => {
        ls.rounds = Math.max(0, Number(ls.rounds || 0));
        ls.estRounds = Math.max(1, Number(ls.estRounds || 7));
        if (ls.rounds >= ls.estRounds && ls.manualUnlocked !== true) {
          ls.locked = true;
        }
      });
    });

    return s;
  }

  function saveStepState(s) {
    const db = EP_Core.getMasterDB();
    db.step = s;
    EP_Core.saveMasterDB(db);
    window.dispatchEvent(new CustomEvent('step-state-changed'));
  }

  function getNextUniqueColor(s, excludeProgId) {
    const used = new Set(
      (s.programs || [])
        .filter((p) => p.id !== excludeProgId)
        .map((p) => String(p.color || '').toUpperCase())
    );
    for (const hex of DISTINCT_PALETTE) {
      if (!used.has(hex.toUpperCase())) return hex;
    }
    // Fallback deterministic non-colliding HSL -> Hex
    for (let h = 0; h < 360; h += 17) {
      const candidate = hslToHex(h, 68, 34);
      if (!used.has(candidate.toUpperCase())) return candidate;
    }
    return '#002D62';
  }

  function hslToHex(h, s, l) {
    s /= 100;
    l /= 100;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => {
      const k = (n + h / 30) % 12;
      const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
  }

  function isDateRestDay(s, isoStr) {
    if (Object.prototype.hasOwnProperty.call(s.restOverrides, isoStr)) {
      return Boolean(s.restOverrides[isoStr]);
    }
    const dt = EP_Core.parseLocalISO(isoStr);
    if (!dt) return false;
    return s.defaultRestDay >= 0 && dt.getDay() === s.defaultRestDay;
  }

  function getMondayOfWeek(isoStr) {
    const dt = EP_Core.parseLocalISO(isoStr) || new Date();
    const day = dt.getDay(); // 0=Sun, 1=Mon...
    const diff = day === 0 ? -6 : 1 - day;
    dt.setDate(dt.getDate() + diff);
    return EP_Core.toLocalISO(dt);
  }

  function computeAnalytics(s) {
    const netHoursPerGood = s.netMinutesPerBlock / 60;
    let totalGoodSlots = 0;
    const activeStudyDays = new Set();
    const hoursByProgram = {};
    const daysByProgram = {};
    const hoursByParent = {};
    const daysByParent = {};

    const progMap = {};
    s.programs.forEach((p) => { progMap[p.id] = p; });

    Object.entries(s.logs || {}).forEach(([dateISO, dayLog]) => {
      if (!dayLog || typeof dayLog !== 'object') return;
      let dayHadGood = false;

      Object.values(dayLog).forEach((entry) => {
        if (!entry) return;
        const status = typeof entry === 'string' ? entry : entry.status;
        const progId = typeof entry === 'object' ? entry.programId : '';

        if (status === 'Good') {
          totalGoodSlots++;
          dayHadGood = true;

          if (progId && progMap[progId]) {
            const p = progMap[progId];
            hoursByProgram[p.id] = (hoursByProgram[p.id] || 0) + netHoursPerGood;
            if (!daysByProgram[p.id]) daysByProgram[p.id] = new Set();
            daysByProgram[p.id].add(dateISO);

            hoursByParent[p.parentGroup] = (hoursByParent[p.parentGroup] || 0) + netHoursPerGood;
            if (!daysByParent[p.parentGroup]) daysByParent[p.parentGroup] = new Set();
            daysByParent[p.parentGroup].add(dateISO);
          }
        }
      });

      if (dayHadGood) activeStudyDays.add(dateISO);
    });

    return {
      totalHours: totalGoodSlots * netHoursPerGood,
      totalStudyDays: activeStudyDays.size,
      activeStudyDays,
      hoursByProgram,
      daysByProgram,
      hoursByParent,
      daysByParent
    };
  }

  window.StepCore = {
    DISTINCT_PALETTE,
    createDefaultStepState,
    getStepState,
    saveStepState,
    getNextUniqueColor,
    isDateRestDay,
    getMondayOfWeek,
    computeAnalytics
  };
})();
