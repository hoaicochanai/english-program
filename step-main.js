(function () {
  'use strict';

  const C = window.EP_Core;
  const SC = window.EP_StepCore;
  if (!C || !SC) return;

  let currentWeekIdx = 0;
  let initializedWeek = false;

  const DAY_NAMES_VI = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];
  const DAY_NAMES_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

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

    renderTopKPIs(step);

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
    const thead = document.getElementById('step-sheet-thead');
    const tbody = document.getElementById('step-sheet-tbody');
    if (!thead || !tbody) return;

    if (!activeSlots.length) {
      thead.innerHTML = '';
      tbody.innerHTML = `<tr><td style="padding:18px;text-align:center;color:var(--text-muted);">
        ${lang === 'en' ? 'No active slots. Enable or add slots in Tab 4.' : 'Chưa có Slot nào được bật. Hãy vào Tab 4 (Cấu Hình Slot) để bật hoặc thêm Slot mới.'}
      </td></tr>`;
      return;
    }

    // Build 3-row Google Sheets-style Header:
    // Row 1 = Where (Context), Row 2 = Slot Name, Row 3 = Curriculum Dropdown per column
    const progOptionsHTML = (selectedProgId) => (step.programs || []).map(p => {
      const parent = (step.programParents || []).find(g => g.id === p.parentId);
      const label = parent ? `${parent.name} - ${p.name}` : p.name;
      return `<option value="${p.id}" ${p.id === selectedProgId ? 'selected' : ''}>${label}</option>`;
    }).join('');

    let row1 = `<th rowspan="3" style="min-width:135px;background:var(--navy);color:#fff;">${lang === 'en' ? 'Day / Date' : 'Thứ / Ngày'}</th>`;
    let row2 = '';
    let row3 = '';

    activeSlots.forEach(sl => {
      const bg = sl.color || '#002D62';
      const effProgId = SC.getEffectiveWeekProgram(step, weekMonISO, sl.id);
      const effProg = (step.programs || []).find(p => p.id === effProgId);
      const progTint = effProg && effProg.color ? effProg.color : '#1E3A8A';

      row1 += `<th style="background:${bg};color:#fff;min-width:128px;font-size:0.8rem;">${sl.where || 'Study'}</th>`;
      row2 += `<th style="background:${bg};opacity:0.93;color:#fff;font-size:0.86rem;">${sl.name}</th>`;
      row3 += `<th style="background:#F0F4F9;padding:4px;">
        <select class="sheet-prog-select" data-week-prog-slot="${sl.id}" style="border-left:4px solid ${progTint};">
          ${progOptionsHTML(effProgId)}
        </select>
      </th>`;
    });

    row1 += `<th rowspan="3" style="min-width:85px;background:var(--navy);color:#fff;">${lang === 'en' ? 'Daily Hrs' : 'Tổng Giờ'}</th>`;
    thead.innerHTML = `<tr>${row1}</tr><tr>${row2}</tr><tr>${row3}</tr>`;

    // Bind weekly curriculum selector (inherits forward, keeps past untouched)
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

    // Build 7 Clean Day Rows (NO Study/Rest toggle button as requested)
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

      activeSlots.forEach(sl => {
        const status = dayLog[sl.id] || '';
        if (status === 'good') dailyHours += unitHours;
        else if (status === 'inprocess') dailyHours += unitHours * 0.5;

        const cls = status ? `status-${status}` : '';
        cellsHTML += `
          <td style="padding:3px;">
            <select class="cell-select ${cls}" data-cell-date="${dateISO}" data-cell-slot="${sl.id}">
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

      bodyHTML += `
        <tr style="${rowStyle}">
          <td class="sheet-day-cell">
            <div style="font-weight:700;color:${isToday ? '#1D4ED8' : 'var(--navy)'};">
              ${dayLabel} ${isToday ? '📍' : ''}
            </div>
            <div style="font-size:0.78rem;color:var(--text-muted);">${C.formatVNDate(dateISO)}</div>
          </td>
          ${cellsHTML}
          <td style="font-weight:800;color:${dailyHours > 0 ? 'var(--good)' : 'var(--text-muted)'};">
            ${dailyHours.toFixed(1)}h
          </td>
        </tr>`;
    }

    tbody.innerHTML = bodyHTML;

    // Update Weekly Stats Line & Progress Bar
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

    // Bind Status Cell Dropdowns + Keyboard Shortcuts (1/2/3/4/0)
    tbody.querySelectorAll('.cell-select').forEach(sel => {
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

    window.addEventListener('ep-db-updated', renderWeeklySheet);
    window.addEventListener('ep-lang-changed', renderWeeklySheet);
    window.addEventListener('ep-step-refresh', renderWeeklySheet);
  }

  window.EP_StepMain = { renderWeeklySheet };
  bindMainEvents();
  renderWeeklySheet();
})();
