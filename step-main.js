/* =========================================================
   ENGLISH STEP TRACKER V2.0 - DASHBOARD & WEEKLY LOG UI
   ========================================================= */
let hoveredCell = null;
const STATUS_CYCLE = ['', 'Good', 'Inprocess', 'Bad', 'Ignore'];

function renderDashboard() {
  const box = document.getElementById('tab-dash');
  if (!box) return;
  const st = computeStats();
  const targetW = appState.settings.targetHoursPerWeek || 15;
  const activeProgs = appState.programs.filter(p => p.active !== false);

  let activeCardsHtml = activeProgs.map((p) => {
    const pIdx = appState.programs.indexOf(p);
    const done = Number(p.completedLessons) || 0;
    const total = Number(p.totalLessons) || 1;
    const pct = Math.min(100, Math.round((done / total) * 100));
    const hrs = +((st.progBlocks[p.name] || 0) * getNetHoursPerBlock()).toFixed(1);
    return `
      <div class="active-card">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span class="prog-link" onclick="switchTabByName('lessons')">${p.name}</span>
          <span style="font-size:11px; color:var(--text-sub);">${hrs}h tích lũy</span>
        </div>
        <div style="font-size:12px;">Bài hiện tại: <b>${done}/${total}</b> (${pct}%) ${p.currentNote ? '– ' + p.currentNote : ''}</div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div style="display:flex; justify-content:flex-end; margin-top:4px;">
          <button class="btn-primary btn-sm" onclick="advanceLesson(${pIdx})">✅ Xong & Sang bài kế</button>
        </div>
      </div>`;
  }).join('');

  if (!activeCardsHtml) {
    activeCardsHtml = `<div class="card" style="color:var(--text-sub); font-size:13px;">Chưa có giáo trình nào đang kích hoạt. Hãy vào tab <b>📚 Giáo Trình & Giai Đoạn</b> để thêm khóa học mới!</div>`;
  }

  const recentWeeks = st.weeklyData.slice(-12);
  const maxBar = Math.max(targetW * 1.2, ...recentWeeks.map(w => w.hours), 1);
  const barsHtml = recentWeeks.map(w => {
    const hPct = Math.min(100, Math.round((w.hours / maxBar) * 100));
    const hit = w.hours >= targetW ? 'hit' : '';
    return `
      <div class="bar-col" title="${w.label} (${formatDateVN(w.startDate)}): ${w.hours}h">
        <div class="bar-val">${w.hours}h</div>
        <div class="bar-fill ${hit}" style="height:${Math.max(4, hPct)}%"></div>
        <div class="bar-lbl">${w.label.replace('Tuần ', 'W')}</div>
      </div>`;
  }).join('');
  box.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Tổng giờ thực học (Net)</div>
        <div class="kpi-val">${st.totalHours}h</div>
        <div class="kpi-sub">${st.totalBlocks} blocks × ${Math.round(getNetHoursPerBlock() * 60)} phút thực</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Mốc Test Đánh Giá (${st.nextMilestone}h)</div>
        <div class="kpi-val">${st.milestonePct}%</div>
        <div class="progress-track" style="margin-top:6px;"><div class="progress-fill" style="width:${st.milestonePct}%"></div></div>
        <div class="kpi-sub">Còn ${(st.nextMilestone - st.totalHours).toFixed(1)}h nữa tới mốc ${st.nextMilestone}h</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Mục tiêu mỗi tuần</div>
        <div class="kpi-val">${targetW}h / tuần</div>
        <div class="kpi-sub">Tính đến ngày ${formatDateVN(asOfDate)}</div>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><h2>🎯 Lộ Trình Đang Học (Cập nhật nhanh 1-Click)</h2></div>
      <div class="banner-grid">${activeCardsHtml}</div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2>📊 Biểu Đồ Giờ Học Theo Tuần (12 tuần gần nhất)</h2>
        <span style="font-size:12px; color:var(--text-sub);">Cột xanh lá = Đạt mục tiêu ≥ ${targetW}h</span>
      </div>
      <div class="chart-bars">${barsHtml || '<div style="color:var(--text-sub);">Chưa có dữ liệu tuần</div>'}</div>
    </div>`;
}

function advanceLesson(progIdx) {
  const p = appState.programs[progIdx];
  if (!p) return;
  pushUndo();
  p.completedLessons = Math.min(Number(p.totalLessons) || 999, (Number(p.completedLessons) || 0) + 1);
  saveState();
  renderAll();
}

function renderWeeklyLog() {
  const box = document.getElementById('tab-log');
  if (!box) return;
  if (!appState.weeks[selectedWeekIdx]) selectedWeekIdx = Math.max(0, appState.weeks.length - 1);
  const week = appState.weeks[selectedWeekIdx];
  const slots = appState.settings.slots;
  const hPerBlock = getNetHoursPerBlock();
  const todayStr = getTodayISO();

  const weekOptions = appState.weeks.map((w, i) =>
    `<option value="${i}" ${i === selectedWeekIdx ? 'selected' : ''}>${w.label} (${formatDateVN(w.startDate)})</option>`
  ).join('');

  const tplNames = Object.keys(appState.templates || {});
  const tplOptions = tplNames.map(n => `<option value="${n}">${n}</option>`).join('');
  let weekBlocks = 0;
  const rowsHtml = week.days.map((d, dIdx) => {
    const isToday = d.date === todayStr;
    let dayBlocks = 0;
    const cellsHtml = slots.map(s => {
      const cell = d.slots[s.id] || { program: '', status: '' };
      if (cell.status === 'Good' || cell.status === 'Inprocess') dayBlocks++;
      const badge = cell.status ? `<span class="badge st-${cell.status}">${cell.status}</span>` : `<span style="color:#9ca3af; font-size:11px;">—</span>`;
      const progOpts = [`<option value="">(Trống)</option>`]
        .concat(appState.programs.map(p => `<option value="${p.name}" ${p.name === cell.program ? 'selected' : ''}>${p.name}</option>`))
        .join('');
      return `
        <td class="cell-slot ${isToday && !cell.status ? 'today-empty' : ''}"
            onmouseenter="hoveredCell={d:${dIdx},s:'${s.id}'}"
            onmouseleave="hoveredCell=null"
            onclick="cycleSlotStatus(${dIdx}, '${s.id}')">
          <div>${badge}</div>
          <select onclick="event.stopPropagation()" onchange="changeCellProgram(${dIdx}, '${s.id}', this.value)" style="margin-top:4px; font-size:11px; padding:2px; width:100%;">
            ${progOpts}
          </select>
        </td>`;
    }).join('');
    weekBlocks += dayBlocks;
    return `
      <tr class="${isToday ? 'today-row' : ''}">
        <td><b>${d.dayName}</b><br><span style="font-size:11px; color:var(--text-sub);">${formatDateVN(d.date)}</span></td>
        ${cellsHtml}
        <td style="text-align:center; font-weight:700;">${+(dayBlocks * hPerBlock).toFixed(2)}h</td>
      </tr>`;
  }).join('');

  const thSlots = slots.map(s => `<th style="text-align:center;">${s.name}</th>`).join('');

  box.innerHTML = `
    <div class="toolbar">
      <b>Chọn tuần:</b>
      <select onchange="selectedWeekIdx=Number(this.value); renderWeeklyLog();">${weekOptions}</select>
      <button class="btn-primary btn-sm" onclick="addNextWeek()">➕ Thêm tuần kế tiếp</button>
      <button class="btn-danger btn-sm" onclick="deleteCurrentWeek()">🗑️ Xóa tuần này</button>
      <span style="margin-left:auto; font-weight:700; color:var(--navy);">Tổng tuần: ${+(weekBlocks * hPerBlock).toFixed(2)}h / ${appState.settings.targetHoursPerWeek}h</span>
    </div>
    <div class="toolbar">
      <span>📋 Mẫu lịch:</span>
      <button class="btn-header btn-sm" style="background:var(--navy);" onclick="saveWeekAsTemplate()">💾 Lưu tuần này làm mẫu</button>
      ${tplNames.length ? `<select id="selTplApply">${tplOptions}</select><button class="btn-ok btn-sm" onclick="applyTemplateToWeek()">⚡ Áp dụng mẫu</button>` : ''}
      <span style="font-size:11px; color:var(--text-sub); margin-left:auto;">💡 Mẹo: Click ô đổi trạng thái hoặc rê chuột + phím <b>1</b> (Good), <b>2</b> (Inprocess), <b>3</b> (Bad), <b>4</b> (Ignore), <b>0</b> (Xóa)</span>
    </div>
    <div style="overflow-x:auto;">
      <table>
        <thead><tr><th>Ngày</th>${thSlots}<th>Giờ Net</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>`;
}

function cycleSlotStatus(dIdx, slotId) {
  const week = appState.weeks[selectedWeekIdx];
  if (!week) return;
  pushUndo();
  const cell = week.days[dIdx].slots[slotId] || { program: '', status: '' };
  const nextIdx = (STATUS_CYCLE.indexOf(cell.status) + 1) % STATUS_CYCLE.length;
  cell.status = STATUS_CYCLE[nextIdx];
  week.days[dIdx].slots[slotId] = cell;
  saveState();
  renderAll();
}

function changeCellProgram(dIdx, slotId, progName) {
  const week = appState.weeks[selectedWeekIdx];
  if (!week) return;
  pushUndo();
  const cell = week.days[dIdx].slots[slotId] || { program: '', status: '' };
  cell.program = progName;
  week.days[dIdx].slots[slotId] = cell;
  saveState();
  renderAll();
}

function addNextWeek() {
  pushUndo();
  const last = appState.weeks[appState.weeks.length - 1];
  const nextStart = last ? addDaysISO(last.startDate, 7) : getMondayISO(getTodayISO());
  appState.weeks.push(createBlankWeek(appState.weeks.length + 1, nextStart));
  selectedWeekIdx = appState.weeks.length - 1;
  saveState();
  renderAll();
}

function deleteCurrentWeek() {
  if (appState.weeks.length <= 1) return alert('Phải giữ lại ít nhất 1 tuần trong hệ thống!');
  if (!confirm('Xóa tuần đang chọn?')) return;
  pushUndo();
  appState.weeks.splice(selectedWeekIdx, 1);
  selectedWeekIdx = Math.max(0, selectedWeekIdx - 1);
  saveState();
  renderAll();
}

function saveWeekAsTemplate() {
  const name = prompt('Nhập tên mẫu lịch học (ví dụ: Lịch chuẩn 6 ngày):');
  if (!name || !name.trim()) return;
  pushUndo();
  const week = appState.weeks[selectedWeekIdx];
  appState.templates[name.trim()] = week.days.map(d => {
    const row = {};
    Object.keys(d.slots).forEach(k => { row[k] = d.slots[k].program || ''; });
    return row;
  });
  saveState();
  renderWeeklyLog();
}

function applyTemplateToWeek() {
  const sel = document.getElementById('selTplApply');
  if (!sel || !appState.templates[sel.value]) return;
  pushUndo();
  const tpl = appState.templates[sel.value];
  const week = appState.weeks[selectedWeekIdx];
  week.days.forEach((d, i) => {
    if (!tpl[i]) return;
    Object.keys(tpl[i]).forEach(slotId => {
      if (!d.slots[slotId]) d.slots[slotId] = { program: '', status: '' };
      d.slots[slotId].program = tpl[i][slotId];
    });
  });
  saveState();
  renderAll();
}

document.addEventListener('keydown', (e) => {
  if (!hoveredCell || activeTab !== 'log') return;
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
  const map = { '1': 'Good', '2': 'Inprocess', '3': 'Bad', '4': 'Ignore', '0': '' };
  if (e.key in map) {
    pushUndo();
    const week = appState.weeks[selectedWeekIdx];
    const cell = week.days[hoveredCell.d].slots[hoveredCell.s] || { program: '', status: '' };
    cell.status = map[e.key];
    week.days[hoveredCell.d].slots[hoveredCell.s] = cell;
    saveState();
    renderAll();
  }
});
