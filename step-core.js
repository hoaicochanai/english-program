/* =========================================================
   ENGLISH STEP TRACKER V4.0 - CORE STATE & CALCULATIONS
   ========================================================= */
window.StepCore = (function () {
  const MAX_BLOCKS_PER_DAY = 11;
  const NET_HOURS_PER_BLOCK = 25 / 60;
  const MILESTONE_HOURS = 200;

  function getDefaultData() {
    return {
      days: [],
      milestoneHours: MILESTONE_HOURS,
      lastUpdated: 0
    };
  }

  function addDaysISO(isoStr, days) {
    const parts = (isoStr || EP.todayISO()).split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    d.setDate(d.getDate() + Number(days || 0));
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getWeekdayVN(isoStr) {
    if (!isoStr || !isoStr.includes('-')) return '';
    const parts = isoStr.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    const names = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    return names[d.getDay()] || '';
  }

  function normalizeBlocks(rawBlocks) {
    if (Array.isArray(rawBlocks)) {
      const clean = [];
      rawBlocks.forEach((b) => {
        const n = Number(b);
        if (n >= 1 && n <= MAX_BLOCKS_PER_DAY && !clean.includes(n)) clean.push(n);
      });
      return clean.sort((a, b) => a - b);
    }
    const count = Math.min(MAX_BLOCKS_PER_DAY, Math.max(0, Number(rawBlocks || 0)));
    return Array.from({ length: count }, (_, i) => i + 1);
  }

  function migrateOldData(raw) {
    if (!raw || typeof raw !== 'object') return getDefaultData();
    const rawDays = Array.isArray(raw.days) ? raw.days : (Array.isArray(raw.logs) ? raw.logs : []);
    const mapByDate = {};

    rawDays.forEach((item) => {
      if (!item || !item.date) return;
      const dateStr = String(item.date).slice(0, 10);
      const blocks = normalizeBlocks(item.blocks !== undefined ? item.blocks : item.completedBlocks);
      const note = String(item.note || item.lesson || '').trim();
      if (!mapByDate[dateStr]) {
        mapByDate[dateStr] = { date: dateStr, blocks, note };
      } else {
        const mergedSet = new Set([...mapByDate[dateStr].blocks, ...blocks]);
        mapByDate[dateStr].blocks = Array.from(mergedSet).sort((a, b) => a - b);
        if (note && !mapByDate[dateStr].note.includes(note)) {
          mapByDate[dateStr].note = mapByDate[dateStr].note ? `${mapByDate[dateStr].note} | ${note}` : note;
        }
      }
    });

    const sortedDays = Object.values(mapByDate).sort((a, b) => b.date.localeCompare(a.date));
    return {
      days: sortedDays,
      milestoneHours: Number(raw.milestoneHours || MILESTONE_HOURS),
      lastUpdated: Number(raw.lastUpdated || Date.now())
    };
  }

  function computeStats(state) {
    const days = Array.isArray(state.days) ? state.days : [];
    let totalBlocks = 0;
    days.forEach((d) => {
      totalBlocks += Array.isArray(d.blocks) ? d.blocks.length : 0;
    });
    const netHours = Number((totalBlocks * NET_HOURS_PER_BLOCK).toFixed(1));
    const target = Number(state.milestoneHours || MILESTONE_HOURS);
    const pct = target > 0 ? Number(Math.min(100, (netHours / target) * 100).toFixed(1)) : 0;
    return { totalBlocks, netHours, target, pct };
  }

  return {
    MAX_BLOCKS_PER_DAY,
    NET_HOURS_PER_BLOCK,
    MILESTONE_HOURS,
    getDefaultData,
    migrateOldData,
    computeStats,
    addDaysISO,
    getWeekdayVN
  };
})();
