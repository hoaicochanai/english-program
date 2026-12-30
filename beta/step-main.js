(function () {
 'use strict';

 const C = window.EP_Core;
 const SC = window.EP_StepCore;
 if (!C || !SC) return;

 let currentWeekIdx = 0;
 let initializedWeek = false;
 let viewMode = 'full'; // 'full' | 'grouped'
 let isWideMode = false;

 const DAY_NAMES_VI = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];
 const DAY_NAMES_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

 function escapeHTML(str) {
  return String(str || '')
   .replace(/&/g, '&amp;')
   .replace(/</g, '&lt;')
   .replace(/>/g, '&gt;')
   .replace(/"/g, '&quot;');
 }

 function renderTopKPIs(step) {
  const lang = C.getLang();
  const stats = SC.computeGlobalStats(step);
  const totalEl = document.getElementById('step-kpi-total-hours');
  const daysEl = document.getElementById('step-kpi-study-days');
  const next200El = document.getElementById('step-kpi-next-200h');

  if (totalEl) {
   totalEl.textContent = lang === 'en' ? `${stats.totalHours.toFixed(1)} hrs` : `${stats.totalHours.toFixed(1)} giờ`;
  }
  if (daysEl) {
   daysEl.textContent = lang === 'en' ? `${stats.studyDaysCount} days` : `${stats.studyDaysCount} ngày`;
  }
  if (next200El) {
   const nextMilestone = (Math.floor(stats.totalHours / 200) + 1) * 200;
   const inCurrentBlock = stats.totalHours % 200;
   next200El.textContent = `${inCurrentBlock.toFixed(1)} / 200h (${lang === 'en' ? 'Target' : 'Mốc'} ${nextMilestone}h)`;
  }
 }

 // V6.2: Render Tab 1 Dashboard (Active Lessons + Hours Distribution Chart)
 function renderDashboard(step) {
  if (!step) {
   const db = SC.ensureStepState();
   step = db.step;
  }
  const lang = C.getLang();
  renderTopKPIs(step);

  // 1. Active Lessons card
  const activeContainer = document.getElementById('step-dash-active-lessons');
  if (activeContainer) {
   const activeList = SC.getActiveLessons(step);
   if (!activeList.length) {
    activeContainer.innerHTML = `<div style="color:var(--text-muted);font-size:0.86rem;">
     ${lang === 'en'
      ? 'No active lessons yet. Add lessons in Tab 3 (Curriculum Roadmap).'
      : 'Chưa có bài học nào đang triển khai. Hãy thêm bài ở Tab 3 (Lộ Trình Giáo Trình).'}
    </div>`;
   } else {
    activeContainer.innerHTML = activeList.map(item => `
     <div class="dash-active-lesson-card" style="border-left-color:${item.programColor || '#3F7D6A'};">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
       <div>
        <span style="font-size:0.76rem;font-weight:700;color:var(--text-muted);">
         ${escapeHTML(item.parentName)} › ${escapeHTML(item.programName)}
        </span>
        <div style="font-size:0.95rem;font-weight:800;color:var(--navy);">${escapeHTML(item.title)}</div>
       </div>
       <button type="button" class="btn btn-xs btn-outline" data-dash-open-lesson="${item.lessonId}">
        ${lang === 'en' ? 'Open Activity →' : 'Mở chi tiết →'}
       </button>
      </div>
      <div style="display:flex;align-items:center;gap:8px;font-size:0.8rem;color:var(--text-muted);">
       <span style="flex:1;height:6px;background:#E2E8F0;border-radius:999px;overflow:hidden;">
        <span style="display:block;height:100%;width:${item.actPct}%;background:${item.programColor || 'var(--good)'};transition:width 0.25s ease;"></span>
       </span>
       <span style="font-weight:700;color:var(--navy);white-space:nowrap;">
        ${item.actTotal > 0 ? `${item.actDone}/${item.actTotal} bước (${item.actPct}%)` : 'Chưa áp Template'}
       </span>
      </div>
     </div>
    `).join('');

    activeContainer.querySelectorAll('[data-dash-open-lesson]').forEach(btn => {
     btn.onclick = () => {
      const lessonId = btn.getAttribute('data-dash-open-lesson');
      window.dispatchEvent(new CustomEvent('ep-step-open-lesson', { detail: { lessonId } }));
     };
    });
   }
  }

  // 2. Hours Distribution Chart by Curriculum
  const chartContainer = document.getElementById('step-dash-hours-chart');
  if (chartContainer) {
   const breakdown = SC.computeCurriculumBreakdown(step);
   const items = (step.programs || []).map(p => {
    const parent = (step.programParents || []).find(g => g.id === p.parentId);
    const st = breakdown[p.id] || { hours: 0, days: new Set(), goodSlots: 0 };
    return {
     id: p.id,
     label: parent ? `${parent.name} › ${p.name}` : p.name,
     color: p.color || '#3F7D6A',
     hours: Number((st.hours || 0).toFixed(1)),
     days: st.days ? st.days.size : 0
    };
   }).filter(x => x.hours > 0);

   if (!items.length) {
    chartContainer.innerHTML = `<div style="color:var(--text-muted);font-size:0.86rem;">
     ${lang === 'en'
      ? 'No study hours logged yet. Log your slots in Tab 2 to view the chart.'
      : 'Chưa có dữ liệu giờ học. Hãy chấm công ở Tab 2 để xem biểu đồ phân bổ.'}
    </div>`;
   } else {
    items.sort((a, b) => b.hours - a.hours);
    const maxHours = Math.max(...items.map(x => x.hours), 0.1);
    const totalHours = items.reduce((sum, x) => sum + x.hours, 0);

    chartContainer.innerHTML = items.map(it => {
     const widthPct = Math.max(4, Math.round((it.hours / maxHours) * 100));
     const sharePct = totalHours > 0 ? Math.round((it.hours / totalHours) * 100) : 0;
     return `
      <div class="dash-prog-bar-row" title="${escapeHTML(it.label)}: ${it.hours.toFixed(1)}h (${sharePct}%) • ${it.days} ngày">
       <div class="dash-prog-bar-label">${escapeHTML(it.label)}</div>
       <div class="dash-prog-bar-track">
        <div class="dash-prog-bar-fill" style="width:${widthPct}%;background:${it.color};"></div>
       </div>
       <div class="dash-prog-bar-val">${it.hours.toFixed(1)}h (${sharePct}%)</div>
      </div>`;
    }).join('');
   }
  }
 }

 function buildWhereClusters(activeSlots) {
  const clusters = [];
  const seen = new Map();
  activeSlots.forEach((sl, idx) => {
   const wName = (sl.where || 'Study').trim();
   const key = wName.toLowerCase();
   if (!seen.has(key)) {
    const group = { where: wName, firstSlotId: sl.id, firstIndex: idx, slots: [] };
    seen.set(key, group);
    clusters.push(group);
   }
   seen.get(key).slots.push(sl);
  });
  return clusters;
 }

 function renderWhereJumpBar(activeSlots) {
  const bar = document.getElementById('step-where-jump-bar');
  if (!bar) return;
  if (!activeSlots.length) {
   bar.innerHTML = '';
   return;
  }
  const clusters = buildWhereClusters(activeSlots);
  bar.innerHTML = `<span style="font-size:0.78rem;font-weight:700;color:var(--text-muted);">📍 Nhảy nhanh cụm:</span>` +
   clusters.map(cl => `
    <button type="button" class="where-pill-btn" data-jump-slot="${cl.firstSlotId}" title="Cuộn tới ${escapeHTML(cl.where)}">
     ${escapeHTML(cl.where)} (${cl.slots.length})
    </button>`).join('');

  bar.querySelectorAll('[data-jump-slot]').forEach(btn => {
   btn.onclick = () => {
    const targetSlotId = btn.getAttribute('data-jump-slot');
    const scrollBox = document.getElementById('step-sheet-scroll-box');
    const th = document.querySelector(`[data-th-slot="${targetSlotId}"]`);
    if (scrollBox && th) {
     const stickyWidth = 115;
     scrollBox.scrollTo({ left: Math.max(0, th.offsetLeft - stickyWidth), behavior: 'smooth' });
    }
   };
  });
 }

 function renderWeeklySheet() {
  const db = SC.ensureStepState();
  const step = db.step;
  const lang = C.getLang();
  const today = C.todayISO();
  const unitHours = SC.getSlotHours(step);

  if (!initializedWeek) {
   currentWeekIdx = Math.max(0, SC.getWeekIndex(step.startDate, today));
   initializedWeek = true;
  }

  renderDashboard(step);

  const weekMonISO = SC.getWeekMondayByIndex(step.startDate, currentWeekIdx);
  const weekSunISO = C.addDaysISO(weekMonISO, 6);

  const tagEl = document.getElementById('step-week-tag');
  const rangeEl = document.getElementById('step-week-range-title');
  if (tagEl) {
   tagEl.textContent = currentWeekIdx >= 0
    ? (lang === 'en' ? `Week ${currentWeekIdx + 1}` : `Tuần ${currentWeekIdx + 1}`)
    : (lang === 'en' ? `Pre-Week ${Math.abs(currentWeekIdx)}` : `Tuần đệm -${Math.abs(currentWeekIdx)}`);
  }
  if (rangeEl) {
   rangeEl.textContent = `${C.formatVNDate(weekMonISO)} – ${C.formatVNDate(weekSunISO)}`;
  }

  const activeSlots = (step.slots || []).filter(sl => sl.active !== false);
  renderWhereJumpBar(activeSlots);

  const thead = document.getElementById('step-sheet-thead');
  const tbody = document.getElementById('step-sheet-tbody');
  if (!thead || !tbody) return;

  if (!activeSlots.length) {
   thead.innerHTML = '';
   tbody.innerHTML = `<tr><td style="padding:18px;text-align:center;color:var(--text-muted);">
    ${lang === 'en' ? 'No active slots. Enable or add slots in Tab 5.' : 'Chưa có Slot nào được bật. Hãy vào Tab 5 (Cấu Hình & Master Template) để bật hoặc thêm Slot mới.'}
   </td></tr>`;
   return;
  }

  // Order columns: either original order ('full') or grouped by Where cluster ('grouped')
  let orderedSlots = activeSlots.slice();
  const clusters = buildWhereClusters(activeSlots);
  if (viewMode === 'grouped') {
   orderedSlots = [];
   clusters.forEach(cl => cl.slots.forEach(s => orderedSlots.push(s)));
  }

  const progOptionsHTML = (selectedProgId) => (step.programs || []).map(p => {
   const parent = (step.programParents || []).find(g => g.id === p.parentId);
   const label = parent ? `${parent.name} › ${p.name}` : p.name;
   return `<option value="${p.id}" ${p.id === selectedProgId ? 'selected' : ''}>${escapeHTML(label)}</option>`;
  }).join('');

  let row1 = `<th rowspan="3" class="step-sticky-col" style="min-width:110px;max-width:125px;padding:6px 4px;font-size:0.82rem;">${lang === 'en' ? 'Day / Date' : 'Thứ / Ngày'}</th>`;
  let row2 = '';
  let row3 = '';

  if (viewMode === 'grouped') {
   clusters.forEach(cl => {
    const bg = cl.slots[0].color || '#3F7D6A';
    row1 += `<th colspan="${cl.slots.length}" style="background:${bg};color:#fff;padding:5px 4px;font-size:0.8rem;border-right:2px solid rgba(255,255,255,0.45);">📍 ${escapeHTML(cl.where)} (${cl.slots.length})</th>`;
   });
  } else {
   orderedSlots.forEach(sl => {
    const bg = sl.color || '#3F7D6A';
    row1 += `<th style="background:${bg};color:#fff;padding:4px 3px;font-size:0.76rem;min-width:84px;">${escapeHTML(sl.where || 'Study')}</th>`;
   });
  }

  orderedSlots.forEach(sl => {
   const bg = sl.color || '#3F7D6A';
   const effProgId = SC.getEffectiveWeekProgram(step, weekMonISO, sl.id);
   const effProg = (step.programs || []).find(p => p.id === effProgId);
   const progTint = effProg && effProg.color ? effProg.color : '#355C8C';

   row2 += `<th data-th-slot="${sl.id}" style="background:${bg};opacity:0.93;color:#fff;padding:4px 3px;font-size:0.82rem;min-width:84px;">${escapeHTML(sl.name)}</th>`;
   row3 += `<th style="background:#F0F4F9;padding:3px 2px;">
    <select class="step-prog-compact" data-week-prog-slot="${sl.id}" style="border-left:4px solid ${progTint};" title="Giáo trình áp dụng cho ${escapeHTML(sl.name)}">
     ${progOptionsHTML(effProgId)}
    </select>
   </th>`;
  });

  row1 += `<th rowspan="3" class="step-sticky-right" style="min-width:68px;padding:6px 4px;font-size:0.8rem;">${lang === 'en' ? 'Hours' : 'Giờ'}</th>`;
  thead.innerHTML = `<tr>${row1}</tr><tr>${row2}</tr><tr>${row3}</tr>`;

  thead.querySelectorAll('[data-week-prog-slot]').forEach(sel => {
   sel.onchange = () => {
    const slotId = sel.getAttribute('data-week-prog-slot');
    const cur = SC.ensureStepState();
    SC.setWeekProgramForward(cur.step, weekMonISO, slotId, sel.value);
    C.saveMasterDB(cur);
    renderWeeklySheet();
    window.dispatchEvent(new Event('ep-step-stats-changed'));
    C.showToast(lang === 'en'
     ? 'Updated curriculum for this week & forward!'
     : 'Đã cập nhật giáo trình cho tuần này và kế thừa sang các tuần sau!');
   };
  });

  let weekHours = 0;
  let weekStudyDays = 0;
  let bodyHTML = '';

  for (let d = 0; d < 7; d++) {
   const dateISO = C.addDaysISO(weekMonISO, d);
   const isToday = dateISO === today;
   const dayLabel = lang === 'en' ? DAY_NAMES_EN[d] : DAY_NAMES_VI[d];
   const dayLog = (step.logs && step.logs[dateISO]) || {};

   let dailyHours = 0;
   let cellsHTML = '';

   orderedSlots.forEach(sl => {
    const status = dayLog[sl.id] || '';
    if (status === 'good') dailyHours += unitHours;
    else if (status === 'inprocess') dailyHours += unitHours * 0.5;

    const cls = status ? `status-${status}` : '';
    cellsHTML += `
     <td style="padding:2px;">
      <select class="step-cell-compact ${cls}" data-cell-date="${dateISO}" data-cell-slot="${sl.id}">
       <option value="" ${status === '' ? 'selected' : ''}>—</option>
       <option value="good" ${status === 'good' ? 'selected' : ''}>Good</option>
       <option value="inprocess" ${status === 'inprocess' ? 'selected' : ''}>Inprocess</option>
       <option value="bad" ${status === 'bad' ? 'selected' : ''}>Bad</option>
       <option value="ignore" ${status === 'ignore' ? 'selected' : ''}>Ignore</option>
      </select>
     </td>`;
   });

   if (dailyHours > 0) {
    weekHours += dailyHours;
    weekStudyDays += 1;
   }

   const rowStyle = isToday ? 'background:#EFF6FF;' : '';
   const stickyDayBg = isToday ? 'background:#DBEAFE;' : 'background:#fff;';

   bodyHTML += `
    <tr style="${rowStyle}">
     <td class="step-sticky-col" style="${stickyDayBg}padding:4px 6px;text-align:left;">
      <div style="font-weight:700;font-size:0.82rem;color:${isToday ? '#1D4ED8' : 'var(--navy)'};white-space:nowrap;">
       ${dayLabel} ${isToday ? '📍' : ''}
      </div>
      <div style="font-size:0.74rem;color:var(--text-muted);">${C.formatVNDate(dateISO)}</div>
     </td>
     ${cellsHTML}
     <td class="step-sticky-right" style="font-weight:800;font-size:0.84rem;color:${dailyHours > 0 ? 'var(--good)' : 'var(--text-muted)'};padding:4px;">
      ${dailyHours.toFixed(1)}h
     </td>
    </tr>`;
  }

  tbody.innerHTML = bodyHTML;

  const target = Number(step.weeklyTargetHours || 15);
  const pct = Math.min(100, Math.round((weekHours / target) * 100));
  const statsLine = document.getElementById('step-week-stats-line');
  const progBar = document.getElementById('step-week-progress-bar');

  if (statsLine) {
   statsLine.textContent = lang === 'en'
    ? `This week: ${weekHours.toFixed(1)} / ${target} hrs (${pct}%) • ${weekStudyDays} study days (${step.slotMinutes || 25} mins/slot)`
    : `Tuần này: ${weekHours.toFixed(1)} / ${target} giờ (${pct}%) • ${weekStudyDays} ngày thực học (${step.slotMinutes || 25} phút/slot)`;
  }
  if (progBar) {
   progBar.style.width = `${pct}%`;
  }

  tbody.querySelectorAll('.step-cell-compact').forEach(sel => {
   sel.onchange = () => {
    const dKey = sel.getAttribute('data-cell-date');
    const sId = sel.getAttribute('data-cell-slot');
    updateCellStatus(dKey, sId, sel.value);
   };
   sel.onkeydown = (e) => {
    const map = { '1': 'good', '2': 'inprocess', '3': 'bad', '4': 'ignore', '0': '' };
    if (Object.prototype.hasOwnProperty.call(map, e.key)) {
     e.preventDefault();
     const dKey = sel.getAttribute('data-cell-date');
     const sId = sel.getAttribute('data-cell-slot');
     updateCellStatus(dKey, sId, map[e.key]);
    }
   };
  });
 }

 function updateCellStatus(dateISO, slotId, newStatus) {
  const cur = SC.ensureStepState();
  if (!cur.step.logs[dateISO]) cur.step.logs[dateISO] = {};
  if (newStatus) {
   cur.step.logs[dateISO][slotId] = newStatus;
  } else {
   delete cur.step.logs[dateISO][slotId];
  }
  C.saveMasterDB(cur);
  renderWeeklySheet();
  window.dispatchEvent(new Event('ep-step-stats-changed'));
 }

 function bindMainEvents() {
  const prevBtn = document.getElementById('btn-step-prev-week');
  const currBtn = document.getElementById('btn-step-curr-week');
  const nextBtn = document.getElementById('btn-step-next-week');

  if (prevBtn) prevBtn.onclick = () => { currentWeekIdx -= 1; renderWeeklySheet(); };
  if (nextBtn) nextBtn.onclick = () => { currentWeekIdx += 1; renderWeeklySheet(); };
  if (currBtn) {
   currBtn.onclick = () => {
    const db = SC.ensureStepState();
    currentWeekIdx = Math.max(0, SC.getWeekIndex(db.step.startDate, C.todayISO()));
    renderWeeklySheet();
   };
  }

  const scrollStartBtn = document.getElementById('btn-step-scroll-start');
  const scrollEndBtn = document.getElementById('btn-step-scroll-end');
  if (scrollStartBtn) {
   scrollStartBtn.onclick = () => {
    const box = document.getElementById('step-sheet-scroll-box');
    if (box) box.scrollTo({ left: 0, behavior: 'smooth' });
   };
  }
  if (scrollEndBtn) {
   scrollEndBtn.onclick = () => {
    const box = document.getElementById('step-sheet-scroll-box');
    if (box) box.scrollTo({ left: box.scrollWidth, behavior: 'smooth' });
   };
  }

  const viewModeBtn = document.getElementById('btn-step-toggle-view-mode');
  if (viewModeBtn) {
   viewModeBtn.onclick = () => {
    viewMode = viewMode === 'full' ? 'grouped' : 'full';
    viewModeBtn.textContent = viewMode === 'full'
     ? '🧩 Chế độ: Bảng đầy đủ'
     : '📍 Chế độ: Gom theo Where';
    renderWeeklySheet();
   };
  }

  const wideBtn = document.getElementById('btn-step-toggle-wide');
  if (wideBtn) {
   wideBtn.onclick = () => {
    isWideMode = !isWideMode;
    const container = document.getElementById('step-main-container');
    if (container) {
     container.style.maxWidth = isWideMode ? '98vw' : '';
    }
    wideBtn.textContent = isWideMode ? '↔ Thu gọn khung chuẩn' : '↔ Mở rộng khung';
   };
  }

  window.addEventListener('ep-db-updated', renderWeeklySheet);
  window.addEventListener('ep-lang-changed', renderWeeklySheet);
  window.addEventListener('ep-step-refresh', renderWeeklySheet);
  window.addEventListener('ep-step-stats-changed', () => renderDashboard());
 }

 window.EP_StepMain = { renderWeeklySheet, renderDashboard };
 bindMainEvents();
 renderWeeklySheet();
})();
