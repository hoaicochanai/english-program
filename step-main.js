/* =========================================================
   step-main.js (V4.3 – DASHBOARD, WEEKLY LOG, CHUYỂN NHÁNH & POMODORO)
   ========================================================= */
window.StepMain = (function () {
  const C = window.StepCore;

  function getProgStyle(st, name) {
    const p = st.programs.find(x => x.name === name);
    return p ? `background:${p.color}; color:${p.text}; font-weight:700;` : 'background:#E6E6E6; color:#1A1A1A;';
  }

  function renderActiveBanners(st) {
    const topProgs = st.programs.filter(p => p.active && !p.group);
    const cards = [];

    topProgs.forEach(p => {
      const children = st.programs.filter(c => c.group === p.name && c.active);
      let activeBranch = p.name;
      let switcherHtml = '';

      if (children.length > 0) {
        const focusName = st.groupFocus && st.groupFocus[p.name];
        const validChild = children.find(c => c.name === focusName) || children[0];
        activeBranch = validChild.name;

        const pills = children.map(ch => {
          const isSel = ch.name === activeBranch;
          const cntDone = (st.lessons[ch.name] || []).filter(x => x.status === 'Done').length;
          const cntTot = (st.lessons[ch.name] || []).length;
          return `<button class="btn-sm ${isSel ? 'btn-primary' : 'btn-outline'}" style="padding:2px 7px; font-size:11px;" onclick="StepApp.switchGroupBranch('${p.name}','${ch.name}')">🔀 ${ch.name} (${cntDone}/${cntTot})</button>`;
        }).join(' ');
        switcherHtml = `<div style="display:flex; gap:4px; flex-wrap:wrap; align-items:center; margin-top:2px;"><span style="font-size:11px; color:#4B5563;">${C.t('Nhánh học:', 'Branch:')}</span>${pills}</div>`;
      }

      const list = st.lessons[activeBranch] || [];
      if (!list.length && !children.length) return;

      const done = list.filter(x => x.status === 'Done').length;
      let idx = list.findIndex(x => x.status === 'Inprocess');
      if (idx < 0) idx = list.findIndex(x => x.status === 'Not started');
      const cur = idx >= 0 ? list[idx] : null;
      const pct = list.length ? Math.round((done / list.length) * 100) : 0;

      const infoTxt = !list.length
        ? `<span style="color:#4B5563;">${C.t('Chưa có bài học nào', 'No lessons added yet')}</span>`
        : (cur
          ? `${C.t('Đang học:', 'Current:')} <b>${cur.title}</b> (${C.t('Bài', 'Lesson')} ${idx + 1}/${list.length} · ${C.t('Vòng', 'Round')} ${cur.curRound || 1}/${cur.estRounds})`
          : `🎉 <b>${C.t('Đã hoàn thành toàn bộ nhánh này!', 'All lessons completed!')}</b>`);

      const actBtn = cur
        ? `<button class="btn-ok btn-sm" onclick="StepApp.completeAndAdvance('${activeBranch}','${cur.id}')">✅ ${C.t('Xong & Sang bài kế', 'Done & Next')}</button>`
        : '';

      const titleBadge = activeBranch !== p.name ? `${p.name} → ${activeBranch}` : p.name;

      cards.push(`<div class="active-card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <span class="prog-link" onclick="StepApp.jumpToLessonProg('${activeBranch}')">📘 ${titleBadge}</span>
          <span class="badge st-Good">${done}/${list.length} ${C.t('bài', 'lessons')} (${pct}%)</span>
        </div>
        ${switcherHtml}
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
          <span style="font-size:12px;">${infoTxt}</span>${actBtn}
        </div>
      </div>`);
    });

    return cards.length ? `<div class="banner-grid">${cards.join('')}</div>` : '';
  }

  function renderDashboard(st, stats, filterActiveWeeksOnly) {
    const curW = stats.weekSummaries.find(x => x.weekNum === stats.curWeekObj.weekNum) || stats.weekSummaries[stats.weekSummaries.length - 1];
    const target = st.settings.weeklyTarget;
    const next200 = (Math.floor(stats.grandTotalH / 200) + 1) * 200;
    const pct200 = Math.min(100, Math.round(((stats.grandTotalH - (next200 - 200)) / 200) * 100));
    const avg4 = stats.weekSummaries.slice(-4).reduce((s, x) => s + x.totalH, 0) / Math.max(1, Math.min(4, stats.weekSummaries.length));
    const est200 = avg4 > 0
      ? C.formatVNDate(C.addDaysStr(stats.todayStr, Math.ceil((next200 - stats.grandTotalH) / avg4) * 7))
      : C.t('Chưa đủ dữ liệu', 'Not enough data');

    const last12 = stats.weekSummaries.slice(-12);
    const maxVal = Math.max(target + 5, ...last12.map(x => x.totalH));
    const shownWeeks = filterActiveWeeksOnly ? stats.weekSummaries.filter(w => w.totalH > 0 || w.note) : stats.weekSummaries;

    const barsHtml = last12.map(w => {
      const h = Math.max(4, Math.round((w.totalH / maxVal) * 100));
      const lbl = w.label.replace('Chạy đà ', 'CĐ').replace('Warmup ', 'Wup').replace('Tuần ', 'W').replace('Week ', 'W');
      return `<div class="bar-col"><div class="bar-val">${w.totalH}h</div><div class="bar-fill ${w.totalH >= target ? 'hit' : ''}" style="height:${h}%"></div><div class="bar-lbl">${lbl}</div></div>`;
    }).join('');

    const rowsHtml = shownWeeks.slice().reverse().map(w => {
      const badgeCls = w.status === 'Success' ? 'st-Good' : (w.status === 'Fail' ? 'st-Bad' : 'st-Inprocess');
      const gapColor = w.gap >= 0 ? '#166534' : '#991b1b';
      return `<tr>
        <td><b>${w.label}</b></td>
        <td>${C.formatVNDate(w.start)} → ${C.formatVNDate(w.end)}</td>
        <td><b>${w.totalH.toFixed(1)}h</b></td>
        <td>${w.studyH.toFixed(1)}h</td>
        <td style="color:${gapColor}">${w.gap >= 0 ? '+' : ''}${w.gap.toFixed(1)}h</td>
        <td><span class="badge ${badgeCls}">${w.status}</span></td>
        <td>${w.streak}</td>
        <td class="left">${w.note || ''}</td>
      </tr>`;
    }).join('');

    const monthRowsHtml = stats.monthlyList.map(m => `<tr>
      <td><b>${C.formatVNMonth(m.ym)}</b></td>
      <td>${m.activeDays} ${C.t('ngày', 'days')}</td>
      <td><b>${m.totalH.toFixed(1)}h</b></td>
      <td>${m.studyH.toFixed(1)}h</td>
      <td>${m.activeDays > 0 ? (m.totalH / m.activeDays).toFixed(1) : '0.0'}h/${C.t('ngày', 'day')}</td>
    </tr>`).join('');

    const warmupToggle = stats.wuCount > 0
      ? ` <label style="font-size:11px;"><input type="checkbox" ${st.settings.includeWarmupInTotal ? 'checked' : ''} onchange="StepApp.toggleIncludeWarmup(this.checked)"> ${C.t('Gộp', 'Include')} ${stats.warmupHours}h ${C.t('Chạy đà', 'Warmup')}</label>`
      : '';

    const warmupPanel = stats.wuCount > 0 ? `
      <div class="panel">
        <div class="panel-title"><span>⚡ ${C.t('So Sánh Nhịp Độ: Chạy Đà vs. Nghiêm Túc', 'Pace Comparison: Warmup vs. Serious')}</span></div>
        <table class="step-table">
          <tr><th class="left">${C.t('Giai đoạn', 'Phase')}</th><th>${C.t('Tổng giờ', 'Total Hours')}</th><th>${C.t('TB / tuần', 'Avg / Week')}</th><th>${C.t('Đánh giá', 'Assessment')}</th></tr>
          <tr><td class="left"><b>${C.t(`Chạy đà (-${stats.wuCount} → -1)`, `Warmup (-${stats.wuCount} → -1)`)}</b></td><td>${stats.warmupHours.toFixed(1)}h</td><td>${stats.warmupAvg.toFixed(1)}h/${C.t('tuần', 'wk')}</td><td>${C.t('Khởi động tạo thói quen', 'Habit building')}</td></tr>
          <tr style="background:#E6E6E6;"><td class="left"><b>${C.t('Nghiêm túc (Tuần 1 trở đi)', 'Serious (Week 1+)')}</b></td><td>${stats.seriousHours.toFixed(1)}h</td><td><b>${stats.seriousAvg.toFixed(1)}h/${C.t('tuần', 'wk')}</b></td><td><span class="badge st-Good">${(stats.seriousAvg - stats.warmupAvg) >= 0 ? '+' : ''}${(stats.seriousAvg - stats.warmupAvg).toFixed(1)}h/${C.t('tuần', 'wk')}</span></td></tr>
        </table>
      </div>` : '';

    const bestDaySub = stats.bestDayDate
      ? `${stats.bestDayBlocks} Blocks (${C.formatVNDate(stats.bestDayDate)})`
      : C.t('Chưa có dữ liệu', 'No data yet');

    document.getElementById('tab-dash').innerHTML = renderActiveBanners(st) + `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">${C.t('Tuần hiện tại', 'Current Week')}</div>
          <div class="kpi-val">${curW.label}</div>
          <div class="kpi-sub">${C.formatVNDate(curW.start)} → ${C.formatVNDate(curW.end)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${C.t('Giờ tuần này (Total)', 'This Week (Total)')}</div>
          <div class="kpi-val">${curW.totalH.toFixed(1)}h / ${target}h</div>
          <div class="kpi-sub">Study: ${curW.studyH.toFixed(1)}h · ${C.t('Thiếu', 'Left')}: ${Math.max(0, target - curW.totalH).toFixed(1)}h</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${C.t('Tổng tích lũy', 'Cumulative Total')}</div>
          <div class="kpi-val">${stats.grandTotalH.toFixed(1)}h</div>
          <div class="kpi-sub">Study: ${stats.grandStudyH.toFixed(1)}h${warmupToggle}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${C.t('Chuỗi thắng (Tuần / Ngày)', 'Win Streak (Wk / Day)')}</div>
          <div class="kpi-val">${stats.streak} ${C.t('tuần', 'wk')} · ${stats.dailyStreak} ${C.t('ngày', 'd')}</div>
          <div class="kpi-sub">${C.t('Kỷ lục', 'Best')}: ${stats.bestStreak} ${C.t('tuần', 'wk')} / ${stats.bestDailyStreak} ${C.t('ngày', 'd')}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${C.t('Kỷ lục ngày & TB/ngày', 'Best Day & Daily Avg')}</div>
          <div class="kpi-val">${stats.avgDailyHours.toFixed(1)}h / ${C.t('ngày', 'day')}</div>
          <div class="kpi-sub">🏆 ${bestDaySub}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${C.t('Mốc 200h tiếp theo', 'Next 200h Milestone')}</div>
          <div class="kpi-val">${next200}h (${pct200}%)</div>
          <div class="kpi-sub">${C.t('Còn', 'Left')} ${(next200 - stats.grandTotalH).toFixed(1)}h · ${C.t('Dự kiến', 'Est')}: ${est200}</div>
        </div>
      </div>
      ${warmupPanel}
      <div class="panel">
        <div class="panel-title"><span>📊 ${C.t(`Biểu Đồ 12 Tuần Gần Nhất (Mục tiêu: ${target}h/tuần)`, `Last 12 Weeks Chart (Target: ${target}h/wk)`)}</span></div>
        <div class="chart-bars">${barsHtml}</div>
      </div>
      <div class="panel">
        <div class="panel-title"><span>🗓️ ${C.t('Tổng Hợp & So Sánh Theo Tháng (MM/YYYY)', 'Monthly Summary & Comparison (MM/YYYY)')}</span></div>
        <table class="step-table">
          <tr><th>${C.t('Tháng', 'Month')}</th><th>${C.t('Số ngày có học', 'Active Days')}</th><th>Total</th><th>Study</th><th>${C.t('Trung bình / ngày học', 'Avg / Active Day')}</th></tr>
          ${monthRowsHtml || `<tr><td colspan="5">${C.t('Chưa có dữ liệu tháng', 'No monthly data yet')}</td></tr>`}
        </table>
      </div>
      <div class="panel">
        <div class="panel-title">
          <span>📋 ${C.t('Lịch Sử Tiến Độ Từng Tuần', 'Weekly Progress History')}</span>
          <label style="font-size:12px;font-weight:normal;"><input type="checkbox" ${filterActiveWeeksOnly ? 'checked' : ''} onchange="StepApp.toggleFilterActiveWeeks(this.checked)"> ${C.t('Chỉ hiện tuần có dữ liệu / ghi chú', 'Show weeks with data / notes only')}</label>
        </div>
        <table class="step-table">
          <tr><th>${C.t('Tuần', 'Week')}</th><th>${C.t('Thời gian', 'Period')}</th><th>Total</th><th>Study</th><th>${C.t('Chênh lệch', 'Gap')}</th><th>${C.t('Trạng thái', 'Status')}</th><th>Streak</th><th class="left">${C.t('Ghi chú', 'Note')}</th></tr>
          ${rowsHtml}
        </table>
      </div>`;
  }

  function renderWeeklyLog(st, stats, uiState) {
    const w = st.weeks[uiState.selectedWeekIdx];
    const visSlots = uiState.showAllSlots ? st.slots : st.slots.filter(s => s.active);
    const activeCnt = st.slots.filter(s => s.active).length;
    const selProgs = st.programs.filter(p => p.active && !p.group);
    const todayStr = stats.todayStr;
    const todayObj = w.days.find(d => d.date === todayStr);

    let doneToday = 0;
    if (todayObj) {
      st.slots.forEach(s => { if (s.active && todayObj.cells[s.id] === 'Good') doneToday++; });
    }

    const slotHeaders = visSlots.map((s, i) => {
      const offLbl = !s.active ? ' (Off)' : '';
      return `<th style="font-size:11px;">${s.where}<br><span style="color:#4B5563;">Slot ${i + 1}${offLbl}</span></th>`;
    }).join('');

    const planHeaders = visSlots.map(s => {
      const opts = selProgs.map(p => `<option value="${p.name}" ${w.plan[s.id] === p.name ? 'selected' : ''}>${p.name}</option>`).join('');
      return `<th style="padding:2px;"><select style="width:100%;font-size:11px;${getProgStyle(st, w.plan[s.id])}" onchange="StepApp.changeSlotPlan('${s.id}',this.value)">${opts}</select></th>`;
    }).join('');

    const dayNames = C.getLang() === 'en'
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

    const blockH = st.settings.blockMin / 60;
    const studyRatio = Math.max(0, (60 - st.settings.breakPerHour) / 60);
    let weekBlocks = 0;

    const dayRows = w.days.map((d, dIdx) => {
      let dayGood = 0;
      visSlots.forEach(s => { if (d.cells[s.id] === 'Good') dayGood++; });
      weekBlocks += dayGood;

      if (uiState.todayFocusOnly && d.date < todayStr) return '';

      const isToday = d.date === todayStr;
      const cellsHtml = visSlots.map(s => {
        const v = d.cells[s.id] || '';
        const cls = v ? ('st-' + v) : (isToday && s.active ? 'today-empty' : '');
        return `<td class="cell-slot ${cls}" onmouseenter="StepApp.setHoveredCell(${dIdx},'${s.id}')" onmouseleave="StepApp.setHoveredCell(null,null)" onclick="StepApp.cycleCellStatus(${dIdx},'${s.id}')">${v || '—'}</td>`;
      }).join('');

      const rowCls = isToday ? 'today-row' : '';
      const arrow = isToday ? '▶ ' : '';
      const hasNote = d.note && d.note.trim().length > 0;
      const noteBtnTitle = hasNote ? d.note.replace(/"/g, '&quot;') : C.t('Thêm ghi chú ngày', 'Add daily note');
      const noteIcon = hasNote ? '📝*' : '📝';

      return `<tr class="${rowCls}">
        <td>${arrow}<b>${C.formatVNShort(d.date)}</b></td>
        <td>${dayNames[dIdx]}</td>
        ${cellsHtml}
        <td><b>${dayGood}</b></td>
        <td>${(dayGood * blockH).toFixed(1)}h</td>
        <td>${(dayGood * blockH * studyRatio).toFixed(1)}h</td>
        <td>
          <button class="btn-sm st-Good" onclick="StepApp.bulkDay(${dIdx},'Good')">Good</button>
          <button class="btn-sm st-Ignore" onclick="StepApp.bulkDay(${dIdx},'Ignore')">Ign</button>
          <button class="btn-sm ${hasNote ? 'btn-primary' : 'btn-outline'}" title="${noteBtnTitle}" onclick="StepApp.editDayNote(${dIdx})">${noteIcon}</button>
        </td>
      </tr>`;
    }).join('');

    const weekOpts = st.weeks.map((wk, i) => `<option value="${i}" ${i === uiState.selectedWeekIdx ? 'selected' : ''}>${C.getWeekLabel(st, wk.weekNum)} (${C.formatVNDate(wk.start)} → ${C.formatVNDate(C.addDaysStr(wk.start, 6))})</option>`).join('');
    const presetOpts = st.presets.map((pr, i) => `<option value="${i}">${pr.name}</option>`).join('');
    const todayBadge = todayObj ? `<span class="badge st-Inprocess">🔥 ${C.t('Hôm nay: Đã xong', 'Today: Done')} <b>${doneToday}/${activeCnt}</b> (${C.t('còn', 'left')} <b>${Math.max(0, activeCnt - doneToday)}</b>)</span>` : '';
    const presetSelect = st.presets.length ? `<select onchange="StepApp.applyPresetSelect(this.value)"><option value="">-- ${C.t('Áp dụng Mẫu', 'Apply Preset')} --</option>${presetOpts}</select>` : '';

    document.getElementById('tab-log').innerHTML = renderActiveBanners(st) + `
      <div class="toolbar">
        <button class="btn-outline btn-sm" onclick="StepApp.navWeek(-1)" ${uiState.selectedWeekIdx === 0 ? 'disabled' : ''}>◀ ${C.t('Tuần trước', 'Prev Week')}</button>
        <select onchange="StepApp.selectWeek(Number(this.value))">${weekOpts}</select>
        <button class="btn-outline btn-sm" onclick="StepApp.navWeek(1)">${C.t('Tuần sau', 'Next Week')} ▶</button>
        <button class="btn-primary btn-sm" onclick="StepApp.selectWeek(null)">📍 ${C.t('Tuần hiện tại', 'Current Week')}</button>
        <label style="font-size:12px;"><input type="checkbox" ${uiState.todayFocusOnly ? 'checked' : ''} onchange="StepApp.toggleTodayFocus(this.checked)"> 🎯 ${C.t('Tập trung từ hôm nay', 'Today Focus View')}</label>
        <label style="font-size:12px;"><input type="checkbox" ${uiState.showAllSlots ? 'checked' : ''} onchange="StepApp.toggleShowAllSlots(this.checked)"> ${C.t('Hiện cả Off', 'Show Off')} (<b>${activeCnt}/${st.slots.length}</b>)</label>
        ${todayBadge}
      </div>
      <div class="toolbar">
        <label style="font-size:12px;"><input type="checkbox" id="chkPlanSingle"> ${C.t('Chỉ đổi PLAN riêng tuần này', 'Change PLAN for this week only')}</label>
        <button class="btn-outline btn-sm" onclick="StepApp.copyPrevPlan()">📑 ${C.t('Chép tuần trước', 'Copy Prev Plan')}</button>
        <button class="btn-outline btn-sm" onclick="StepApp.saveNewPreset()">💾 ${C.t('Lưu Mẫu', 'Save Preset')}</button>
        ${presetSelect}
        <span style="margin-left:auto;color:#4B5563;font-size:11px;">${C.t('Phím tắt:', 'Keys:')} <b>1</b>:Good <b>2</b>:Inprocess <b>3</b>:Bad <b>4</b>:Ignore <b>0</b>:${C.t('Xóa', 'Clear')}</span>
      </div>
      <div class="panel">
        <table class="step-table">
          <tr><th rowspan="2">${C.t('Ngày', 'Date')}</th><th rowspan="2">${C.t('Thứ', 'Day')}</th>${slotHeaders}<th rowspan="2">Blocks</th><th rowspan="2">Total</th><th rowspan="2">Study</th><th rowspan="2">${C.t('Nhanh / Ghi chú', 'Quick / Note')}</th></tr>
          <tr>${planHeaders}</tr>
          ${dayRows}
          <tr style="background:#E6E6E6;font-weight:700;">
            <td colspan="2">${C.t('TỔNG TUẦN', 'WEEK TOTAL')}</td>
            <td colspan="${visSlots.length}" class="left">${C.t('Ghi chú tuần:', 'Week note:')} <input type="text" style="width:72%;background:#FFFFFF;" value="${(w.note || '').replace(/"/g, '&quot;')}" onchange="StepApp.updateWeekNote(this.value)"></td>
            <td>${weekBlocks}</td>
            <td>${(weekBlocks * blockH).toFixed(1)}h</td>
            <td>${(weekBlocks * blockH * studyRatio).toFixed(1)}h</td>
            <td></td>
          </tr>
        </table>
      </div>`;
  }

  return {
    getProgStyle,
    renderActiveBanners,
    renderDashboard,
    renderWeeklyLog
  };
})();
