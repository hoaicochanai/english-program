/* =========================================================
   step-core.js (V4.3 – LÕI DỮ LIỆU, THỐNG KÊ, POMODORO & SONG NGỮ)
   ========================================================= */
window.StepCore = (function () {
  const LEGACY_KEYS = ['english_step_tracker_v2', 'english_step_tracker_v1'];
  const LANG_KEY = 'english_step_tracker_lang';

  const I18N = {
    vi: {
      app_title: '📘 ENGLISH STEP TRACKER V4.3',
      btn_pomo: '⏱️ Pomodoro (25:00)',
      btn_drive: '☁️ Đồng bộ Google Drive',
      btn_guide: '📖 Hướng dẫn sử dụng',
      btn_undo: '↩️ Hoàn tác',
      btn_export: '⬇️ Export Data (.json)',
      btn_import: '⬆️ Import Data (.json)',
      btn_reset: '🔄 Làm trắng Template',
      tab_dash: '📊 Dashboard & Mốc 200h',
      tab_log: '📅 Weekly Log',
      tab_stats: '📈 Thống Kê Chương Trình',
      tab_lessons: '📚 Giáo Trình & Giai Đoạn',
      tab_timeline: '🚩 Nhật Ký Hành Trình (Timeline)',
      tab_settings: '⚙️ Cài Đặt & Slots'
    },
    en: {
      app_title: '📘 ENGLISH STEP TRACKER V4.3',
      btn_pomo: '⏱️ Pomodoro (25:00)',
      btn_drive: '☁️ Google Drive Sync',
      btn_guide: '📖 User Guide',
      btn_undo: '↩️ Undo',
      btn_export: '⬇️ Export Data (.json)',
      btn_import: '⬆️ Import Data (.json)',
      btn_reset: '🔄 Blank Template',
      tab_dash: '📊 Dashboard & 200h Milestones',
      tab_log: '📅 Weekly Log',
      tab_stats: '📈 Program Statistics',
      tab_lessons: '📚 Courses & Phases',
      tab_timeline: '🚩 Journey Log (Timeline)',
      tab_settings: '⚙️ Settings & Slots'
    }
  };

  function getLang() {
    return localStorage.getItem(LANG_KEY) || 'vi';
  }

  function setLang(lang) {
    localStorage.setItem(LANG_KEY, lang);
  }

  function t(viStr, enStr) {
    return getLang() === 'en' ? enStr : viStr;
  }

  function formatVNDate(isoStr) {
    if (!isoStr || typeof isoStr !== 'string' || !isoStr.includes('-')) return isoStr || '';
    const parts = isoStr.slice(0, 10).split('-');
    if (parts.length !== 3) return isoStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function formatVNShort(isoStr) {
    if (!isoStr || typeof isoStr !== 'string' || !isoStr.includes('-')) return isoStr || '';
    const parts = isoStr.slice(0, 10).split('-');
    if (parts.length !== 3) return isoStr;
    return `${parts[2]}/${parts[1]}`;
  }

  function formatVNMonth(ymStr) {
    if (!ymStr || !ymStr.includes('-')) return ymStr || '';
    const [y, m] = ymStr.split('-');
    return `${m}/${y}`;
  }

  function getLocalTodayStr() {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function addDaysStr(dateStr, days) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().slice(0, 10);
  }

  function getMondayOf(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const diffToMon = (dt.getUTCDay() + 6) % 7;
    dt.setUTCDate(dt.getUTCDate() - diffToMon);
    return dt.toISOString().slice(0, 10);
  }

  function isValidState(st) {
    return st && typeof st === 'object' &&
      st.settings && typeof st.settings === 'object' &&
      Array.isArray(st.weeks) && st.weeks.length > 0 &&
      Array.isArray(st.programs) && Array.isArray(st.slots) &&
      Array.isArray(st.phases) && st.lessons && typeof st.lessons === 'object';
  }

  function getBlankTemplateState() {
    const todayStr = getLocalTodayStr();
    const startMon = getMondayOf(todayStr);
    const programs = [
      { id: 'Pronunciation', name: 'Pronunciation', group: '', active: true, color: '#dbeafe', text: '#002D62' },
      { id: 'Effortless', name: 'Effortless', group: '', active: true, color: '#dcfce7', text: '#166534' },
      { id: 'Coach Chad', name: 'Coach Chad', group: '', active: true, color: '#f3e8ff', text: '#6b21a8' },
      { id: 'Original', name: 'Original', group: 'Effortless', active: true, color: '#d1fae5', text: '#065f46' },
      { id: 'Flow', name: 'Flow', group: 'Effortless', active: true, color: '#ccfbf1', text: '#115e59' },
      { id: 'Power', name: 'Power', group: 'Effortless', active: true, color: '#e0f2fe', text: '#075985' }
    ];
    const slots = [
      { id: 's1', where: 'Morning House', active: true },
      { id: 's2', where: 'Morning House', active: true },
      { id: 's3', where: 'Morning House', active: true },
      { id: 's4', where: 'Ride to work', active: true },
      { id: 's5', where: 'On Work', active: true },
      { id: 's6', where: 'Ride home', active: true },
      { id: 's7', where: 'Evening House', active: true },
      { id: 's8', where: 'Evening House', active: true },
      { id: 's9', where: 'Evening House', active: true },
      { id: 's10', where: 'Evening House', active: true }
    ];
    const phases = [
      { id: 'GD1', name: 'Giai đoạn 1 (Nền tảng)' },
      { id: 'GD2', name: 'Giai đoạn 2 (Tăng tốc)' },
      { id: 'GD3', name: 'Giai đoạn 3 (Mở rộng)' },
      { id: 'GD4', name: 'Giai đoạn 4 (Chuyên sâu)' }
    ];
    const basePlan = {};
    slots.forEach((s, i) => {
      basePlan[s.id] = i === 0 ? 'Pronunciation' : ([1, 6, 8, 9].includes(i) ? 'Coach Chad' : 'Effortless');
    });
    const weeks = [];
    for (let w = 1; w <= 22; w++) {
      const start = addDaysStr(startMon, (w - 1) * 7);
      const days = Array.from({ length: 7 }, (_, d) => ({ date: addDaysStr(start, d), cells: {}, note: '' }));
      weeks.push({ weekNum: w, start, plan: { ...basePlan }, days, note: '' });
    }
    return {
      settings: {
        startDate: startMon,
        warmupWeeks: 0,
        includeWarmupInTotal: true,
        blockMin: 30,
        breakPerHour: 10,
        weeklyTarget: 15
      },
      programs,
      slots,
      phases,
      presets: [],
      groupFocus: { Effortless: 'Original' },
      customEvents: [],
      weeks,
      lessons: { Pronunciation: [], Flow: [], Original: [], Power: [], 'Coach Chad': [] },
      lastUpdated: Date.now()
    };
  }

  function normalizeState(rawState) {
    const st = isValidState(rawState) ? rawState : getBlankTemplateState();
    if (!Array.isArray(st.presets)) st.presets = [];
    if (!st.groupFocus || typeof st.groupFocus !== 'object') st.groupFocus = { Effortless: 'Original' };
    if (!Array.isArray(st.customEvents)) st.customEvents = [];
    st.weeks.forEach(w => {
      if (Array.isArray(w.days)) {
        w.days.forEach(d => {
          if (typeof d.note !== 'string') d.note = '';
          if (!d.cells || typeof d.cells !== 'object') d.cells = {};
        });
      }
    });
    ensureFutureWeeks(st);
    return st;
  }

  function migrateOldData() {
    for (const k of LEGACY_KEYS) {
      try {
        const raw = localStorage.getItem(k);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (isValidState(parsed)) return normalizeState(parsed);
        }
      } catch (e) {}
    }
    return null;
  }

  function ensureFutureWeeks(st) {
    const today = getLocalTodayStr();
    while (st.weeks[st.weeks.length - 1].start <= addDaysStr(today, 35)) {
      const last = st.weeks[st.weeks.length - 1];
      const nextStart = addDaysStr(last.start, 7);
      const days = Array.from({ length: 7 }, (_, d) => ({ date: addDaysStr(nextStart, d), cells: {}, note: '' }));
      st.weeks.push({ weekNum: last.weekNum + 1, start: nextStart, plan: { ...last.plan }, days, note: '' });
    }
  }

  function getWeekLabel(st, weekNum) {
    const wu = Number(st.settings.warmupWeeks) || 0;
    if (weekNum <= wu) {
      return t(`Chạy đà -${wu - weekNum + 1}`, `Warmup -${wu - weekNum + 1}`);
    }
    return t(`Tuần ${weekNum - wu}`, `Week ${weekNum - wu}`);
  }

  function resolveGroupProg(st, name) {
    const p = st.programs.find(x => x.name === name);
    return p && p.group ? p.group : name;
  }

  function computeStats(st) {
    const todayStr = getLocalTodayStr();
    const { blockMin, breakPerHour, weeklyTarget, includeWarmupInTotal } = st.settings;
    const wu = Number(st.settings.warmupWeeks) || 0;
    const blockH = blockMin / 60;
    const studyRatio = Math.max(0, (60 - breakPerHour) / 60);

    const progMap = {};
    st.programs.forEach(p => {
      progMap[p.name] = { total: 0, bad: 0, recent4: 0, prevW: 0, curW: 0 };
    });

    let orphanTotal = 0, streak = 0, bestStreak = 0, seriousCount = 0, seriousSuccess = 0;
    let warmupHours = 0, seriousHours = 0, warmupCount = 0, seriousActiveCount = 0;
    let bestDayBlocks = 0, bestDayDate = '', activeStudyDays = 0, totalPastGoodBlocks = 0;
    let dailyStreak = 0, bestDailyStreak = 0;

    const monthMap = {};
    const curWeekObj = st.weeks.find(w => w.start <= todayStr && addDaysStr(w.start, 6) >= todayStr) || st.weeks[0];
    const weekSummaries = [];

    st.weeks.forEach(w => {
      if (w.start > todayStr) return;
      let wGood = 0;
      const isWarmup = w.weekNum <= wu;
      const isCurrent = w.weekNum === curWeekObj.weekNum;
      const dist = curWeekObj.weekNum - w.weekNum;

      w.days.forEach(d => {
        if (d.date > todayStr) return;
        let dayGood = 0;
        Object.entries(d.cells || {}).forEach(([sid, stVal]) => {
          const grp = resolveGroupProg(st, w.plan[sid] || 'Effortless');
          if (stVal === 'Good') {
            wGood++;
            dayGood++;
            if (progMap[grp]) {
              progMap[grp].total += blockH;
              if (isCurrent) progMap[grp].curW += blockH;
              if (dist === 1) progMap[grp].prevW += blockH;
              if (dist >= 0 && dist <= 3) progMap[grp].recent4 += blockH;
            } else {
              orphanTotal += blockH;
            }
          } else if (stVal === 'Bad') {
            if (progMap[grp]) progMap[grp].bad += blockH;
          }
        });

        totalPastGoodBlocks += dayGood;
        if (dayGood > 0) {
          activeStudyDays++;
          dailyStreak++;
          if (dailyStreak > bestDailyStreak) bestDailyStreak = dailyStreak;
          if (dayGood >= bestDayBlocks) {
            bestDayBlocks = dayGood;
            bestDayDate = d.date;
          }
        } else if (d.date < todayStr) {
          dailyStreak = 0;
        }

        const ym = d.date.slice(0, 7);
        if (!monthMap[ym]) monthMap[ym] = { ym, totalH: 0, studyH: 0, activeDays: 0 };
        monthMap[ym].totalH += dayGood * blockH;
        monthMap[ym].studyH += dayGood * blockH * studyRatio;
        if (dayGood > 0) monthMap[ym].activeDays++;
      });

      const wTotalH = wGood * blockH;
      const wStudyH = wTotalH * studyRatio;
      if (isWarmup) { warmupHours += wTotalH; warmupCount++; }
      else { seriousHours += wTotalH; seriousActiveCount++; }

      let statusText = isCurrent
        ? (wTotalH >= weeklyTarget ? 'Success' : 'In progress')
        : (wTotalH >= weeklyTarget ? 'Success' : 'Fail');

      if (!isWarmup && (!isCurrent || wTotalH >= weeklyTarget)) {
        seriousCount++;
        if (wTotalH >= weeklyTarget) { streak++; seriousSuccess++; }
        else streak = 0;
      }
      if (streak > bestStreak) bestStreak = streak;

      weekSummaries.push({
        weekNum: w.weekNum,
        label: getWeekLabel(st, w.weekNum),
        start: w.start,
        end: addDaysStr(w.start, 6),
        totalH: wTotalH,
        studyH: wStudyH,
        gap: wTotalH - weeklyTarget,
        status: statusText,
        streak,
        isWarmup,
        note: w.note
      });
    });

    const grandTotalH = (includeWarmupInTotal ? warmupHours : 0) + seriousHours;
    const logSum = Object.values(progMap).reduce((s, x) => s + x.total, 0) + orphanTotal;
    const monthlyList = Object.values(monthMap).sort((a, b) => b.ym.localeCompare(a.ym));
    const avgDailyHours = activeStudyDays > 0 ? (totalPastGoodBlocks * blockH) / activeStudyDays : 0;

    return {
      todayStr,
      curWeekObj,
      weekSummaries,
      monthlyList,
      progMap,
      orphanTotal,
      grandTotalH,
      grandStudyH: grandTotalH * studyRatio,
      streak,
      bestStreak,
      dailyStreak,
      bestDailyStreak,
      bestDayBlocks,
      bestDayDate,
      avgDailyHours,
      successRate: seriousCount ? seriousSuccess / seriousCount : 0,
      warmupAvg: warmupCount ? warmupHours / warmupCount : 0,
      seriousAvg: seriousActiveCount ? seriousHours / seriousActiveCount : 0,
      warmupHours,
      seriousHours,
      wuCount: wu,
      isSynced: Math.abs(logSum - (warmupHours + seriousHours)) < 0.001
    };
  }

  function applyStaticI18n() {
    const lang = getLang();
    const dict = I18N[lang];
    document.documentElement.lang = lang;
    const langBtn = document.getElementById('btnLangToggle');
    if (langBtn) langBtn.textContent = lang === 'vi' ? '🌐 Tiếng Việt ⇄ EN' : '🌐 English ⇄ VI';
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const k = el.getAttribute('data-i18n');
      if (dict[k]) el.textContent = dict[k];
    });
    const todayLbl = document.getElementById('todayLabel');
    if (todayLbl) {
      const todayVN = formatVNDate(getLocalTodayStr());
      todayLbl.textContent = lang === 'vi' ? `Hôm nay: ${todayVN}` : `Today: ${todayVN}`;
    }
  }

  return {
    getLang, setLang, t,
    formatVNDate, formatVNShort, formatVNMonth,
    getLocalTodayStr, addDaysStr, getMondayOf,
    isValidState, getBlankTemplateState, normalizeState, migrateOldData,
    ensureFutureWeeks, getWeekLabel, resolveGroupProg, computeStats, applyStaticI18n
  };
})();
