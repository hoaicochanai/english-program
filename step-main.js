/* =========================================================
   ENGLISH STEP TRACKER V4.0 - MAIN RENDERER & BLOCK ACTIONS
   ========================================================= */
(function () {
  const MOD_NAME = 'step';
  let state = StepCore.getDefaultData();

  function escHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function render(data) {
    if (data) state = StepCore.migrateOldData(data);
    const stats = StepCore.computeStats(state);

    const elBlocks = document.getElementById('kpiTotalBlocks');
    const elHours = document.getElementById('kpiNetHours');
    const elPct = document.getElementById('kpiMilestonePct');
    const elMText = document.getElementById('milestoneText');
    const elMFill = document.getElementById('milestoneFill');

    if (elBlocks) elBlocks.textContent = `${stats.totalBlocks} block`;
    if (elHours) elHours.textContent = `${stats.netHours} giờ`;
    if (elPct) elPct.textContent = `${stats.pct}%`;
    if (elMText) elMText.textContent = `${stats.netHours} / ${stats.target} giờ`;
    if (elMFill) {
      elMFill.style.width = `${stats.pct}%`;
      elMFill.textContent = `${stats.pct}% (${stats.netHours}h)`;
      elMFill.style.background = stats.pct >= 100 ? '#16a34a' : 'var(--navy)';
    }

    const box = document.getElementById('daysListBox');
    if (!box) return;

    if (state.days.length === 0) {
      box.innerHTML = '<div style="font-size:13px; color:#555; padding:8px;">Chưa có ngày học nào. Bấm <b>➕ Thêm ngày học</b> hoặc <b>📆 Tạo nhanh 7 ngày</b> ở góc trên để bắt đầu chấm Block!</div>';
      return;
    }

    box.innerHTML = state.days.map((day) => {
      const doneCount = day.blocks.length;
      const dayHours = (doneCount * StepCore.NET_HOURS_PER_BLOCK).toFixed(2);
      const weekday = StepCore.getWeekdayVN(day.date);

      let blocksHtml = '';
      for (let i = 1; i <= StepCore.MAX_BLOCKS_PER_DAY; i++) {
        const isDone = day.blocks.includes(i);
        blocksHtml += `<div class="blk ${isDone ? 'done' : ''}" onclick="toggleStepBlock('${day.date}', ${i})" title="Block ${i} (25 phút thực học)">${i}</div>`;
      }

      return `
        <div class="day-row">
          <div class="day-head">
            <div>
              <strong style="color:var(--navy);">${EP.formatDateVN(day.date)}</strong>
              <span style="font-size:12px; color:#555;">(${weekday})</span>
              <span style="margin-left:8px; font-size:12px; font-weight:700; color:#166534;">
                ${doneCount}/${StepCore.MAX_BLOCKS_PER_DAY} block (${dayHours}h thực học)
              </span>
            </div>
            <div style="display:flex; gap:6px; align-items:center;">
              <button class="btn-outline btn-sm" onclick="fillPresetFlow('${day.date}')" title="Đánh dấu nhanh 7 block (4 Mini-Story + 2 POV + 1 Main)">⚡ 7 Block</button>
              <button class="btn-danger btn-sm" onclick="deleteStudyDay('${day.date}')" title="Xóa ngày này">🗑️</button>
            </div>
          </div>
          <div class="block-grid">${blocksHtml}</div>
          <div style="margin-top:8px;">
            <input type="text" value="${escHtml(day.note)}" placeholder="Ghi chú bài học (VD: Flow Lesson 05: 4 Mini-Story + 2 POV + 1 Main, Coach Chad...)" onchange="updateDayNote('${day.date}', this.value)" />
          </div>
        </div>
      `;
    }).join('');
  }

  function persistAndRender() {
    state.days.sort((a, b) => b.date.localeCompare(a.date));
    EP.saveModuleData(MOD_NAME, state);
    render(state);
  }

  window.StepMain = {
    getState: () => state,
    setState: (newState) => { state = StepCore.migrateOldData(newState); persistAndRender(); },
    render
  };

  window.toggleStepBlock = function (dateStr, blkNum) {
    const day = state.days.find((d) => d.date === dateStr);
    if (!day) return;
    const idx = day.blocks.indexOf(blkNum);
    if (idx >= 0) day.blocks.splice(idx, 1);
    else {
      day.blocks.push(blkNum);
      day.blocks.sort((a, b) => a - b);
    }
    persistAndRender();
  };

  window.fillPresetFlow = function (dateStr) {
    const day = state.days.find((d) => d.date === dateStr);
    if (!day) return;
    day.blocks = [1, 2, 3, 4, 5, 6, 7];
    if (!day.note) day.note = '4 Mini-Story + 2 Point of View + 1 Main Audio';
    persistAndRender();
  };

  window.updateDayNote = function (dateStr, text) {
    const day = state.days.find((d) => d.date === dateStr);
    if (!day) return;
    day.note = String(text || '').trim();
    EP.saveModuleData(MOD_NAME, state);
  };

  window.addStudyDay = function () {
    const picker = document.getElementById('newDayDate');
    const dateStr = (picker && picker.value) ? picker.value : EP.todayISO();
    if (state.days.some((d) => d.date === dateStr)) {
      alert(`Ngày ${EP.formatDateVN(dateStr)} đã có trong danh sách!`);
      return;
    }
    state.days.unshift({ date: dateStr, blocks: [], note: '' });
    persistAndRender();
  };

  window.generateWeekDays = function () {
    const picker = document.getElementById('newDayDate');
    const startISO = (picker && picker.value) ? picker.value : EP.todayISO();
    let added = 0;
    for (let i = 0; i < 7; i++) {
      const dStr = StepCore.addDaysISO(startISO, i);
      if (!state.days.some((d) => d.date === dStr)) {
        state.days.push({ date: dStr, blocks: [], note: '' });
        added++;
      }
    }
    persistAndRender();
    alert(`📆 Đã tạo thêm ${added} ngày tính từ ${EP.formatDateVN(startISO)}.`);
  };

  window.deleteStudyDay = function (dateStr) {
    if (!confirm(`Xóa nhật ký ngày ${EP.formatDateVN(dateStr)}?`)) return;
    state.days = state.days.filter((d) => d.date !== dateStr);
    persistAndRender();
  };

  const pickerEl = document.getElementById('newDayDate');
  if (pickerEl && !pickerEl.value) pickerEl.value = EP.todayISO();

  EP.registerModule(MOD_NAME, {
    getDefaultData: StepCore.getDefaultData,
    render,
    migrateOldData: StepCore.migrateOldData
  });
})();
