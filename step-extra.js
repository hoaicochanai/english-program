/* =========================================================
   step-extra.js (V4.3.1 – THỐNG KÊ, GIÁO TRÌNH ETA, TIMELINE & ĐIỀU PHỐI)
   ========================================================= */
window.StepApp = (function () {
  const C = window.StepCore;
  const M = window.StepMain;

  let appState = C.getBlankTemplateState();
  let undoStack = null;
  let dirtyCount = 0;

  let uiState = {
    selectedWeekIdx: null,
    hoveredCell: null,
    showAllSlots: false,
    todayFocusOnly: false,
    filterActiveWeeksOnly: false,
    selectedLessonProg: 'Pronunciation',
    lessonSearch: '',
    lessonStatusFilter: 'ALL',
    timelineFilter: 'ALL'
  };

  let pomo = {
    mode: 'work',
    secondsLeft: 25 * 60,
    running: false,
    timerId: null
  };

  function markDirty() {
    dirtyCount++;
    updateBackupBadge();
  }

  function resetDirty() {
    dirtyCount = 0;
    updateBackupBadge();
  }

  function updateBackupBadge() {
    const b = document.getElementById('backupBadge');
    if (!b) return;
    if (dirtyCount > 0) {
      b.classList.remove('hidden');
      b.textContent = C.t(`💾 Chưa sao lưu: ${dirtyCount}`, `💾 Unsaved: ${dirtyCount}`);
    } else {
      b.classList.add('hidden');
    }
  }

  function recordUndo() {
    undoStack = JSON.stringify(appState);
  }

  function saveState(pushUndo = false) {
    if (pushUndo && undoStack) {
      const btn = document.getElementById('btnUndo');
      if (btn) btn.disabled = false;
    }
    markDirty();
    EP.saveModuleData('step', appState);
    if (window.DriveSync && typeof window.DriveSync.syncNow === 'function') {
      resetDirty();
    }
  }

  function undoLastAction() {
    if (!undoStack) return;
    appState = C.normalizeState(JSON.parse(undoStack));
    undoStack = null;
    const btn = document.getElementById('btnUndo');
    if (btn) btn.disabled = true;
    saveState(false);
    renderAll();
  }

  function playGentleChime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.8);
    } catch (e) {}
  }

  function updatePomoUI() {
    const clk = document.getElementById('pomoClock');
    const lbl = document.getElementById('pomoModeLabel');
    const btn = document.getElementById('pomoStartBtn');
    if (!clk || !lbl || !btn) return;
    const mm = String(Math.floor(pomo.secondsLeft / 60)).padStart(2, '0');
    const ss = String(pomo.secondsLeft % 60).padStart(2, '0');
    clk.textContent = `${mm}:${ss}`;
    lbl.textContent = pomo.mode === 'work'
      ? C.t('⏱️ Phiên Học (25 phút):', '⏱️ Study Block (25 min):')
      : C.t('☕ Phiên Nghỉ (5 phút):', '☕ Break Time (5 min):');
    btn.textContent = pomo.running
      ? C.t('⏸ Tạm dừng', '⏸ Pause')
      : C.t('▶ Bắt đầu', '▶ Start');
  }

  function togglePomoBar() {
    const bar = document.getElementById('pomoBar');
    if (!bar) return;
    bar.classList.toggle('hidden');
    updatePomoUI();
  }

  function pomoStartPause() {
    if (pomo.running) {
      clearInterval(pomo.timerId);
      pomo.running = false;
      updatePomoUI();
      return;
    }
    pomo.running = true;
    updatePomoUI();
    pomo.timerId = setInterval(() => {
      if (pomo.secondsLeft > 0) {
        pomo.secondsLeft--;
        updatePomoUI();
      } else {
        clearInterval(pomo.timerId);
        pomo.running = false;
        playGentleChime();
        updatePomoUI();
        alert(pomo.mode === 'work'
          ? C.t('🎉 Hoàn thành 25 phút học! Hãy nghỉ ngơi 5 phút nhé.', '🎉 25-minute study session complete! Take a 5-minute break.')
          : C.t('⏰ Hết 5 phút nghỉ! Sẵn sàng cho Block tiếp theo.', '⏰ 5-minute break is over! Ready for the next block.'));
      }
    }, 1000);
  }

  function pomoSwitchMode(mode) {
    clearInterval(pomo.timerId);
    pomo.running = false;
    pomo.mode = mode;
    pomo.secondsLeft = mode === 'work' ? 25 * 60 : 5 * 60;
    updatePomoUI();
  }

  function pomoReset() {
    pomoSwitchMode(pomo.mode);
  }

  function renderProgramStats(st, stats) {
    const studyRatio = Math.max(0, (60 - st.settings.breakPerHour) / 60);
    const topProgs = st.programs.filter(p => !p.group);
    const allRec = Object.values(stats.progMap).reduce((s, x) => s + x.total, 0) + stats.orphanTotal;
    const sumBad = Object.values(stats.progMap).reduce((s, x) => s + x.bad, 0);
    const totComp = (allRec + sumBad) > 0 ? ((allRec / (allRec + sumBad)) * 100).toFixed(1) + '%' : '—';

    const progRows = topProgs.map(p => {
      const d = stats.progMap[p.name] || { total: 0, bad: 0, recent4: 0, prevW: 0, curW: 0 };
      const comp = (d.total + d.bad) > 0 ? ((d.total / (d.total + d.bad)) * 100).toFixed(1) + '%' : '—';
      const pct = allRec > 0 ? ((d.total / allRec) * 100).toFixed(1) : '0.0';
      const children = st.programs.filter(c => c.group === p.name);
      const subNote = children.length ? `<div style="font-size:11px;color:#4B5563;">${C.t('Nhánh:', 'Branches:')} ${children.map(c => c.name).join(' + ')}</div>` : '';
      const stBadge = p.active ? '<span class="badge st-Good">On</span>' : '<span class="badge st-Ignore">Off</span>';
      return `<tr>
        <td class="left"><span class="badge" style="${M.getProgStyle(st, p.name)}">${p.name}</span>${subNote}</td>
        <td><b>${d.total.toFixed(1)}h</b></td>
        <td>${(d.total * studyRatio).toFixed(1)}h</td>
        <td style="color:#991b1b;">${d.bad.toFixed(1)}h</td>
        <td><b>${comp}</b></td>
        <td>${d.curW.toFixed(1)}h</td>
        <td>${d.prevW.toFixed(1)}h</td>
        <td>${(d.recent4 / 4).toFixed(1)}h</td>
        <td><b>${pct}%</b></td>
        <td>${stBadge}</td>
      </tr>`;
    }).join('');

    const orphanRow = stats.orphanTotal > 0
      ? `<tr><td class="left"><i>${C.t('Khác (Đã xóa)', 'Other (Archived)')}</i></td><td><b>${stats.orphanTotal.toFixed(1)}h</b></td><td>${(stats.orphanTotal * studyRatio).toFixed(1)}h</td><td colspan="7" class="left">${C.t('Giờ lịch sử bảo toàn', 'Preserved historical hours')}</td></tr>`
      : '';

    const allCourses = st.programs.filter(p => Array.isArray(st.lessons[p.name]));
    const subRows = allCourses.map(sb => {
      const list = st.lessons[sb.name] || [];
      const done = list.filter(x => x.status === 'Done').length;
      const rem = list.length - done;
      const inp = list.find(x => x.status === 'Inprocess');
      const rounds = list.reduce((s, x) => s + (Number(x.curRound) || 0), 0);
      const pct = list.length ? Math.round((done / list.length) * 100) : 0;

      let etaStr = '—';
      if (list.length > 0 && rem === 0) {
        etaStr = `✅ ${C.t('Đã xong', 'Completed')}`;
      } else if (rem > 0 && stats.seriousAvg > 0) {
        const weeksLeft = Math.ceil((rem * 3 * (st.settings.blockMin / 60)) / Math.max(1, stats.seriousAvg));
        etaStr = C.formatVNDate(C.addDaysStr(stats.todayStr, weeksLeft * 7));
      }

      return `<tr>
        <td class="left"><b>${sb.name}</b> ${sb.group ? `<span style="font-size:11px;color:#4B5563;">(${sb.group})</span>` : ''}</td>
        <td>${list.length}</td>
        <td>${done}</td>
        <td>${inp ? inp.title : '—'}</td>
        <td><b>${pct}%</b></td>
        <td>${rounds} ${C.t('vòng', 'rounds')}</td>
        <td><b>${etaStr}</b></td>
      </tr>`;
    }).join('');

    document.getElementById('tab-stats').innerHTML = `
      <div class="panel">
        <div class="panel-title">
          <span>📈 ${C.t('Thống Kê Giờ Học Theo Chương Trình', 'Study Hours by Program')}</span>
          <span class="badge ${stats.isSynced ? 'st-Good' : 'st-Bad'}">${stats.isSynced ? C.t('✓ Khớp 100% Weekly Log', '✓ 100% Synced') : C.t('⚠️ Lệch dữ liệu', '⚠️ Data mismatch')}</span>
        </div>
        <table class="step-table">
          <tr><th class="left">${C.t('Chương trình', 'Program')}</th><th>Total</th><th>Study</th><th>Missed</th><th>Compliance</th><th>${C.t('Tuần này', 'This Wk')}</th><th>${C.t('Tuần trước', 'Prev Wk')}</th><th>${C.t('TB 4 tuần', '4-Wk Avg')}</th><th>%</th><th>Status</th></tr>
          ${progRows}${orphanRow}
          <tr style="background:#E6E6E6;font-weight:700;"><td class="left">${C.t('TỔNG CỘNG', 'TOTAL')}</td><td>${allRec.toFixed(1)}h</td><td>${(allRec * studyRatio).toFixed(1)}h</td><td>${sumBad.toFixed(1)}h</td><td>${totComp}</td><td colspan="3"></td><td>100%</td><td></td></tr>
        </table>
      </div>
      <div class="panel">
        <div class="panel-title"><span>🎯 ${C.t('Tiến Độ & Dự Báo Hoàn Thành Từng Giáo Trình (Course ETA)', 'Course Progress & Completion Forecast (ETA)')}</span></div>
        <table class="step-table">
          <tr><th class="left">${C.t('Giáo trình', 'Course')}</th><th>${C.t('Tổng bài', 'Total')}</th><th>${C.t('Đã xong', 'Done')}</th><th>${C.t('Đang học', 'Current')}</th><th>%</th><th>${C.t('Số vòng đã luyện', 'Total Rounds')}</th><th>${C.t('Dự kiến hoàn thành', 'Est. Finish')}</th></tr>
          ${subRows}
        </table>
      </div>`;
  }

  function renderLessonsAndPhases(st, stats) {
    const progsWithTab = st.programs.filter(p => Array.isArray(st.lessons[p.name]));
    if (!progsWithTab.find(p => p.name === uiState.selectedLessonProg) && progsWithTab.length) {
      uiState.selectedLessonProg = progsWithTab[0].name;
    }
    const allLessonsFlat = Object.values(st.lessons).flat();

    const phaseRows = st.phases.map((ph, idx) => {
      const phLessons = allLessonsFlat.filter(l => l.phase === ph.id);
      const done = phLessons.filter(l => l.status === 'Done').length;
      const rem = phLessons.length - done;
      const pct = phLessons.length ? Math.round((done / phLessons.length) * 100) : 0;
      const estDays = stats.seriousAvg > 0 ? Math.ceil((rem * 7) / Math.max(1, progsWithTab.length)) : 0;
      const estDate = rem === 0 && phLessons.length > 0
        ? C.t('Đã xong', 'Completed')
        : (estDays > 0 ? C.formatVNDate(C.addDaysStr(stats.todayStr, estDays)) : C.t('Đang tính', 'Calculating'));

      return `<tr>
        <td class="left"><b>${ph.id}</b></td>
        <td class="left"><input type="text" value="${ph.name.replace(/"/g, '&quot;')}" onchange="StepApp.updatePhaseName(${idx}, this.value)"></td>
        <td><b>${done}/${phLessons.length} (${pct}%)</b></td>
        <td>${estDate}</td>
        <td>
          <button class="btn-outline btn-sm" onclick="StepApp.movePhase(${idx},-1)" ${idx === 0 ? 'disabled' : ''}>▲</button>
          <button class="btn-outline btn-sm" onclick="StepApp.movePhase(${idx},1)" ${idx === st.phases.length - 1 ? 'disabled' : ''}>▼</button>
          <button class="btn-danger btn-sm" onclick="StepApp.deletePhase(${idx})">${C.t('Xóa', 'Del')}</button>
        </td>
      </tr>`;
    }).join('');

    const rawList = st.lessons[uiState.selectedLessonProg] || [];
    const progBtns = progsWithTab.map(p => `<button class="btn-sm ${p.name === uiState.selectedLessonProg ? 'btn-primary' : 'btn-outline'}" onclick="StepApp.selectLessonProg('${p.name}')">${p.name} (${(st.lessons[p.name] || []).length})</button>`).join(' ');
    const phaseOpts = st.phases.map(ph => `<option value="${ph.id}">${ph.id}</option>`).join('');

    const kw = uiState.lessonSearch.trim().toLowerCase();
    const filteredList = rawList
      .map((ls, origIdx) => ({ ls, origIdx }))
      .filter(({ ls }) => {
        if (kw && !(ls.title || '').toLowerCase().includes(kw)) return false;
        if (uiState.lessonStatusFilter === 'OVER') return (ls.curRound || 0) > (ls.estRounds || 0);
        if (uiState.lessonStatusFilter !== 'ALL' && ls.status !== uiState.lessonStatusFilter) return false;
        return true;
      });

    const lessonRows = filteredList.map(({ ls, origIdx }) => {
      const over = (ls.curRound || 0) - (ls.estRounds || 0);
      const warnHtml = over > 0
        ? `<span class="badge st-Bad">${C.t(`Vượt (+${over})`, `Over (+${over})`)}</span>`
        : (ls.curRound > 0 ? `<span class="badge st-Good">${C.t('Đúng nhịp', 'On track')}</span>` : '—');
      const phSelect = st.phases.map(ph => `<option value="${ph.id}" ${ls.phase === ph.id ? 'selected' : ''}>${ph.id}</option>`).join('');
      const stSelect = ['Not started', 'Inprocess', 'Done'].map(s => `<option value="${s}" ${ls.status === s ? 'selected' : ''}>${s}</option>`).join('');
      const doneDateTxt = ls.doneDate ? C.formatVNDate(ls.doneDate) : '—';

      return `<tr>
        <td>${origIdx + 1}</td>
        <td class="left"><input type="text" value="${ls.title.replace(/"/g, '&quot;')}" onchange="StepApp.updateLesson('${ls.id}','title',this.value)" style="width:230px;"></td>
        <td><select onchange="StepApp.updateLesson('${ls.id}','phase',this.value)"><option value="">--</option>${phSelect}</select></td>
        <td><input type="number" min="1" value="${ls.estRounds}" style="width:55px;" onchange="StepApp.updateLesson('${ls.id}','estRounds',Number(this.value))"></td>
        <td><b>${ls.curRound || 0}</b> <button class="btn-outline btn-sm" onclick="StepApp.incRound('${ls.id}')">+1</button></td>
        <td>${warnHtml}</td>
        <td><select class="st-${ls.status}" onchange="StepApp.updateLesson('${ls.id}','status',this.value)">${stSelect}</select></td>
        <td>${doneDateTxt}</td>
        <td><button class="btn-danger btn-sm" onclick="StepApp.delLesson('${ls.id}')">×</button></td>
      </tr>`;
    }).join('');

    document.getElementById('tab-lessons').innerHTML = `
      <div class="panel">
        <div class="panel-title"><span>🎯 ${C.t('Lộ Trình Các Giai Đoạn Tùy Biến', 'Custom Learning Phases')}</span><button class="btn-primary btn-sm" onclick="StepApp.addPhase()">+ ${C.t('Thêm giai đoạn', 'Add Phase')}</button></div>
        <table class="step-table">
          <tr><th class="left">${C.t('Mã', 'Code')}</th><th class="left">${C.t('Tên giai đoạn', 'Phase Name')}</th><th>${C.t('Tiến độ', 'Progress')}</th><th>${C.t('Dự kiến xong', 'Est. Finish')}</th><th>${C.t('Thao tác', 'Actions')}</th></tr>
          ${phaseRows}
        </table>
      </div>
      <div class="panel">
        <div class="panel-title">
          <div>📚 ${C.t('Giáo trình:', 'Course:')} ${progBtns}</div>
          <button class="btn-primary btn-sm" onclick="StepApp.openBulkModal()">📥 ${C.t('Nhập hàng loạt (Nhiều dòng)', 'Bulk Import Lessons')}</button>
        </div>
        <div class="toolbar">
          <input type="text" id="newLsTitle" placeholder="${C.t('Tên bài học mới...', 'New lesson title...')}" style="width:210px;">
          <input type="number" id="newLsEst" value="3" min="1" style="width:60px;" title="${C.t('Số vòng dự trù', 'Est. rounds')}">
          <select id="newLsPhase">${phaseOpts}</select>
          <button class="btn-primary btn-sm" onclick="StepApp.addLesson()">+ ${C.t('Thêm bài', 'Add')}</button>
          <span style="margin-left:auto; display:flex; gap:6px; flex-wrap:wrap;">
            <input type="text" placeholder="🔍 ${C.t('Lọc tên bài...', 'Search...')}" value="${uiState.lessonSearch.replace(/"/g, '&quot;')}" oninput="StepApp.setLessonSearch(this.value)" style="width:150px;">
            <select onchange="StepApp.setLessonStatusFilter(this.value)">
              <option value="ALL" ${uiState.lessonStatusFilter === 'ALL' ? 'selected' : ''}>${C.t('Tất cả trạng thái', 'All Statuses')}</option>
              <option value="Inprocess" ${uiState.lessonStatusFilter === 'Inprocess' ? 'selected' : ''}>Inprocess</option>
              <option value="Not started" ${uiState.lessonStatusFilter === 'Not started' ? 'selected' : ''}>Not started</option>
              <option value="Done" ${uiState.lessonStatusFilter === 'Done' ? 'selected' : ''}>Done</option>
              <option value="OVER" ${uiState.lessonStatusFilter === 'OVER' ? 'selected' : ''}>${C.t('Vượt vòng dự trù', 'Over Est. Rounds')}</option>
            </select>
          </span>
        </div>
        <table class="step-table">
          <tr><th>#</th><th class="left">${C.t('Tên bài học', 'Lesson Title')}</th><th>${C.t('Giai đoạn', 'Phase')}</th><th>${C.t('Dự trù', 'Est.')}</th><th>${C.t('Hiện tại', 'Current')}</th><th>${C.t('Nhịp độ', 'Pace')}</th><th>${C.t('Trạng thái', 'Status')}</th><th>${C.t('Ngày xong', 'Done Date')}</th><th>${C.t('Xóa', 'Del')}</th></tr>
          ${lessonRows || `<tr><td colspan="9">${C.t('Không tìm thấy bài học phù hợp', 'No matching lessons')}</td></tr>`}
        </table>
      </div>`;
  }

  function renderTimeline(st, stats) {
    const events = [];
    let cumH = 0;
    const milestones = [50, 100, 150, 200, 300, 400, 500, 600, 800, 1000];
    let mIdx = 0;
    const wu = Number(st.settings.warmupWeeks) || 0;

    st.weeks.forEach(w => {
      const sum = stats.weekSummaries.find(x => x.weekNum === w.weekNum);
      const wh = sum ? sum.totalH : 0;
      if ((w.weekNum > wu || st.settings.includeWarmupInTotal) && wh > 0) {
        cumH += wh;
        while (mIdx < milestones.length && cumH >= milestones[mIdx]) {
          events.push({
            date: w.start,
            weekLabel: C.getWeekLabel(st, w.weekNum),
            type: 'milestone',
            badge: `🏆 ${C.t(`Mốc ${milestones[mIdx]}h`, `${milestones[mIdx]}h Milestone`)}`,
            badgeCls: 'st-Good',
            text: C.t(`Cán mốc ${milestones[mIdx]} giờ tích lũy! (Tổng đạt ${cumH.toFixed(1)}h)`, `Reached ${milestones[mIdx]} cumulative hours! (Total ${cumH.toFixed(1)}h)`)
          });
          mIdx++;
        }
      }
      if (w.note && w.note.trim()) {
        events.push({
          date: w.start,
          weekLabel: C.getWeekLabel(st, w.weekNum),
          type: 'note',
          badge: `📋 ${C.t('Ghi chú tuần', 'Week Note')}`,
          badgeCls: 'st-Inprocess',
          text: w.note.trim()
        });
      }
      (w.days || []).forEach(d => {
        if (d.note && d.note.trim()) {
          events.push({
            date: d.date,
            weekLabel: C.getWeekLabel(st, w.weekNum),
            type: 'note',
            badge: `📝 ${C.t('Nhật ký ngày', 'Daily Note')}`,
            badgeCls: 'st-Inprocess',
            text: d.note.trim()
          });
        }
      });
    });

    Object.entries(st.lessons || {}).forEach(([progName, list]) => {
      (list || []).forEach(ls => {
        if (ls.status === 'Done' && ls.doneDate) {
          events.push({
            date: ls.doneDate,
            weekLabel: progName,
            type: 'lesson',
            badge: `✅ ${C.t('Hoàn thành bài', 'Lesson Done')}`,
            badgeCls: 'st-Good',
            text: `[${progName}] ${ls.title} (${ls.curRound || ls.estRounds} ${C.t('vòng', 'rounds')})`
          });
        }
      });
    });

    (st.customEvents || []).forEach((ev, idx) => {
      events.push({
        date: ev.date,
        weekLabel: ev.tag || C.t('Sự kiện', 'Event'),
        type: 'custom',
        customIdx: idx,
        badge: `📌 ${C.t('Cột mốc riêng', 'Custom Event')}`,
        badgeCls: 'st-Bad',
        text: ev.text
      });
    });

    events.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const filtered = uiState.timelineFilter === 'ALL' ? events : events.filter(e => e.type === uiState.timelineFilter);

    const rowsHtml = filtered.map(ev => `<tr>
      <td><b>${C.formatVNDate(ev.date)}</b></td>
      <td>${ev.weekLabel}</td>
      <td><span class="badge ${ev.badgeCls}">${ev.badge}</span></td>
      <td class="left"><b>${ev.text}</b></td>
      <td>${ev.type === 'custom' ? `<button class="btn-danger btn-sm" onclick="StepApp.delCustomEvent(${ev.customIdx})">×</button>` : C.t('Tự động', 'Auto')}</td>
    </tr>`).join('');

    document.getElementById('tab-timeline').innerHTML = `
      <div class="panel">
        <div class="panel-title">
          <span>🚩 ${C.t('Nhật Ký Hành Trình & Cột Mốc Thông Minh (Tự động tổng hợp)', 'Smart Journey Log & Milestones (Auto-Aggregated)')}</span>
          <div style="display:flex; gap:5px; flex-wrap:wrap;">
            <button class="btn-sm ${uiState.timelineFilter === 'ALL' ? 'btn-primary' : 'btn-outline'}" onclick="StepApp.setTimelineFilter('ALL')">${C.t('Tất cả', 'All')} (${events.length})</button>
            <button class="btn-sm ${uiState.timelineFilter === 'milestone' ? 'btn-primary' : 'btn-outline'}" onclick="StepApp.setTimelineFilter('milestone')">🏆 ${C.t('Mốc giờ', 'Hours')}</button>
            <button class="btn-sm ${uiState.timelineFilter === 'lesson' ? 'btn-primary' : 'btn-outline'}" onclick="StepApp.setTimelineFilter('lesson')">✅ ${C.t('Bài học', 'Lessons')}</button>
            <button class="btn-sm ${uiState.timelineFilter === 'note' ? 'btn-primary' : 'btn-outline'}" onclick="StepApp.setTimelineFilter('note')">📝 ${C.t('Nhật ký', 'Notes')}</button>
            <button class="btn-sm ${uiState.timelineFilter === 'custom' ? 'btn-primary' : 'btn-outline'}" onclick="StepApp.setTimelineFilter('custom')">📌 ${C.t('Sự kiện riêng', 'Custom')}</button>
          </div>
        </div>
        <div class="toolbar">
          <input type="date" id="tlCustomDate" value="${stats.todayStr}">
          <input type="text" id="tlCustomTag" placeholder="${C.t('Nhãn (VD: Thi TOEIC)', 'Tag (e.g. Exam)')}" style="width:140px;">
          <input type="text" id="tlCustomTxt" placeholder="${C.t('Ghi lại sự kiện hoặc cột mốc đáng nhớ...', 'Record memorable milestone...')}" style="width:280px;">
          <button class="btn-primary btn-sm" onclick="StepApp.addCustomEvent()">+ ${C.t('Thêm sự kiện', 'Add Event')}</button>
        </div>
        <table class="step-table">
          <tr><th>${C.t('Ngày', 'Date')}</th><th>${C.t('Mốc / Giáo trình', 'Week / Course')}</th><th>${C.t('Phân loại', 'Category')}</th><th class="left">${C.t('Nội dung hành trình', 'Journey Detail')}</th><th>${C.t('Nguồn', 'Source')}</th></tr>
          ${rowsHtml || `<tr><td colspan="5">${C.t('Chưa có sự kiện nào trong mục này', 'No events in this filter')}</td></tr>`}
        </table>
      </div>`;
  }

  function renderSettings(st) {
    const s = st.settings;
    const topG = st.programs.filter(p => !p.group);
    const grpOpts = topG.map(g => `<option value="${g.name}">${C.t('Thuộc nhóm:', 'Group:')} ${g.name}</option>`).join('');

    const progRows = st.programs.map((p, i) => {
      const pOpts = topG.filter(g => g.name !== p.name).map(g => `<option value="${g.name}" ${p.group === g.name ? 'selected' : ''}>${g.name}</option>`).join('');
      return `<tr>
        <td class="left"><b>${p.name}</b></td>
        <td><select onchange="StepApp.updateProgGroup(${i}, this.value)"><option value="">${C.t('Độc lập', 'Independent')}</option>${pOpts}</select></td>
        <td><input type="color" value="${p.color}" onchange="StepApp.updateProgColor(${i}, this.value)"></td>
        <td><input type="checkbox" ${p.active ? 'checked' : ''} onchange="StepApp.updateProgActive(${i}, this.checked)"> ${p.active ? 'On' : 'Off'}</td>
        <td><button class="btn-danger btn-sm" onclick="StepApp.delProg(${i})">${C.t('Xóa', 'Del')}</button></td>
      </tr>`;
    }).join('');

    const slotRows = st.slots.map((sl, i) => `<tr>
      <td>Slot ${i + 1}</td>
      <td class="left"><input type="text" value="${sl.where.replace(/"/g, '&quot;')}" onchange="StepApp.updateSlotWhere(${i}, this.value)"></td>
      <td><input type="checkbox" ${sl.active ? 'checked' : ''} onchange="StepApp.updateSlotActive(${i}, this.checked)"> ${sl.active ? 'On' : 'Off'}</td>
      <td>
        <button class="btn-outline btn-sm" onclick="StepApp.moveSlot(${i},-1)" ${i === 0 ? 'disabled' : ''}>▲</button>
        <button class="btn-outline btn-sm" onclick="StepApp.moveSlot(${i},1)" ${i === st.slots.length - 1 ? 'disabled' : ''}>▼</button>
      </td>
      <td><button class="btn-danger btn-sm" onclick="StepApp.delSlot(${i})">${C.t('Xóa', 'Del')}</button></td>
    </tr>`).join('');

    document.getElementById('tab-settings').innerHTML = `
      <div class="panel">
        <div class="panel-title"><span>⚙️ ${C.t('Cột Mốc Khởi Hành & Tùy Chỉnh Chạy Đà', 'Start Date & Warmup Settings')}</span></div>
        <div style="display:flex; gap:14px; flex-wrap:wrap; align-items:center;">
          <div><b>📅 ${C.t('Ngày bắt đầu học:', 'Start Date:')}</b> <input type="date" value="${s.startDate}" onchange="StepApp.changeStartDate(this.value)"> <span class="badge st-Good">${C.t('Thứ 2:', 'Mon:')} ${C.formatVNDate(s.startDate)}</span></div>
          <div><b>🏃 ${C.t('Tuần chạy đà:', 'Warmup wks:')}</b> <input type="number" style="width:58px;" min="0" max="52" value="${s.warmupWeeks}" onchange="StepApp.updateSetting('warmupWeeks', Math.max(0, Number(this.value)))"></div>
          <div>1 Block (${C.t('phút', 'min')}): <input type="number" style="width:58px;" value="${s.blockMin}" onchange="StepApp.updateSetting('blockMin', Number(this.value))"></div>
          <div>${C.t('Nghỉ/giờ (phút):', 'Break/hr (min):')} <input type="number" style="width:58px;" value="${s.breakPerHour}" onchange="StepApp.updateSetting('breakPerHour', Number(this.value))"></div>
          <div>${C.t('Mục tiêu tuần (h):', 'Weekly target (h):')} <input type="number" style="width:58px;" value="${s.weeklyTarget}" onchange="StepApp.updateSetting('weeklyTarget', Number(this.value))"></div>
        </div>
      </div>
      <div class="panel">
        <div class="panel-title"><span>📘 ${C.t('Quản Lý Chương Trình & Nhánh Kế Thừa', 'Programs & Branch Hierarchy')}</span></div>
        <div class="toolbar">
          <input type="text" id="newPName" placeholder="${C.t('Tên chương trình / nhánh mới...', 'New program / branch...')}">
          <select id="newPGrp"><option value="">-- ${C.t('Độc lập', 'Independent')} --</option>${grpOpts}</select>
          <input type="color" id="newPCol" value="#dbeafe">
          <label><input type="checkbox" id="newPLs" checked> ${C.t('Có danh sách bài học', 'Has lesson list')}</label>
          <button class="btn-primary btn-sm" onclick="StepApp.addProg()">+ ${C.t('Thêm', 'Add')}</button>
        </div>
        <table class="step-table">
          <tr><th class="left">${C.t('Tên', 'Name')}</th><th>${C.t('Thuộc nhóm', 'Parent Group')}</th><th>${C.t('Màu', 'Color')}</th><th>${C.t('Trạng thái', 'Status')}</th><th>${C.t('Xóa', 'Del')}</th></tr>
          ${progRows}
        </table>
      </div>
      <div class="panel">
        <div class="panel-title"><span>⏱️ ${C.t('Quản Lý Slots Tự Do', 'Custom Daily Slots')} (${st.slots.filter(x => x.active).length}/${st.slots.length})</span><button class="btn-primary btn-sm" onclick="StepApp.addSlot()">+ ${C.t('Thêm Slot', 'Add Slot')}</button></div>
        <table class="step-table">
          <tr><th>#</th><th class="left">${C.t('Khung giờ', 'Time Slot')}</th><th>${C.t('Trạng thái', 'Status')}</th><th>${C.t('Sắp xếp', 'Order')}</th><th>${C.t('Xóa', 'Del')}</th></tr>
          ${slotRows}
        </table>
      </div>`;
  }

  function renderGuide() {
    const el = document.getElementById('guidePanel');
    if (!el) return;
    el.innerHTML = C.getLang() === 'vi' ? `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <h3>📖 Hướng dẫn sử dụng English Step Tracker V4.3</h3>
        <button class="btn-outline btn-sm" onclick="StepApp.toggleGuide()">✖ Đóng</button>
      </div>
      <ul>
        <li><b>1. Ghi nhận Weekly Log & Nhật ký ngày:</b> Click vào ô Slot (hoặc rê chuột bấm phím tắt <b>1</b>: Good, <b>2</b>: Inprocess, <b>3</b>: Bad, <b>4</b>: Ignore, <b>0</b>: Xóa). Bấm biểu tượng <b>📝</b> ở cuối mỗi hàng để viết nhật ký nhanh cho ngày đó.</li>
        <li><b>2. Chuyển nhánh học linh hoạt (Original ⇄ Flow ⇄ Power):</b> Trên thẻ tiến độ đầu Dashboard / Weekly Log, bấm trực tiếp vào các nút <b>🔀 Nhánh học</b> để chuyển qua lại giữa các bộ con bất cứ lúc nào mà vẫn giữ nguyên tiến độ từng bộ.</li>
        <li><b>3. Nhập bài học hàng loạt & Pomodoro 25p:</b> Dùng nút <b>📥 Nhập hàng loạt</b> trong tab Giáo Trình để dán danh sách video nhiều dòng; bật <b>⏱️ Pomodoro (25:00)</b> trên thanh tiêu đề để đếm ngược phiên học.</li>
      </ul>` : `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <h3>📖 User Guide – English Step Tracker V4.3</h3>
        <button class="btn-outline btn-sm" onclick="StepApp.toggleGuide()">✖ Close</button>
      </div>
      <ul>
        <li><b>1. Weekly Log & Daily Notes:</b> Click any slot cell or hover and press <b>1</b>: Good, <b>2</b>: Inprocess, <b>3</b>: Bad, <b>4</b>: Ignore, <b>0</b>: Clear. Click <b>📝</b> on any day row to add a quick daily reflection.</li>
        <li><b>2. Flexible Branch Switching:</b> Click <b>🔀 Branch</b> buttons on the progress banner to switch freely between sub-courses (e.g., Original ⇄ Flow ⇄ Power) while preserving progress in each.</li>
        <li><b>3. Bulk Import & 25m Pomodoro:</b> Use <b>📥 Bulk Import Lessons</b> in the Courses tab to paste multi-line video lists, and toggle <b>⏱️ Pomodoro (25:00)</b> on the header bar.</li>
      </ul>`;
  }

  function renderAll() {
    C.applyStaticI18n();
    renderGuide();
    updatePomoUI();
    updateBackupBadge();

    const stats = C.computeStats(appState);
    if (uiState.selectedWeekIdx === null || uiState.selectedWeekIdx >= appState.weeks.length) {
      uiState.selectedWeekIdx = Math.max(0, appState.weeks.findIndex(w => w.weekNum === stats.curWeekObj.weekNum));
    }

    const b = document.getElementById('auditBadge');
    if (b) {
      b.textContent = stats.isSynced ? C.t('✓ Đồng bộ 100%', '✓ 100% Synced') : C.t('⚠️ Lệch dữ liệu', '⚠️ Mismatch');
      b.className = 'audit-pill' + (stats.isSynced ? '' : ' warn');
    }

    M.renderDashboard(appState, stats, uiState.filterActiveWeeksOnly);
    M.renderWeeklyLog(appState, stats, uiState);
    renderProgramStats(appState, stats);
    renderLessonsAndPhases(appState, stats);
    renderTimeline(appState, stats);
    renderSettings(appState);
  }

  document.addEventListener('keydown', e => {
    if (!uiState.hoveredCell || ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    const m = { '1': 'Good', '2': 'Inprocess', '3': 'Bad', '4': 'Ignore', '0': '' };
    if (Object.prototype.hasOwnProperty.call(m, e.key)) {
      e.preventDefault();
      recordUndo();
      const c = appState.weeks[uiState.selectedWeekIdx].days[uiState.hoveredCell.dIdx].cells;
      if (!m[e.key]) delete c[uiState.hoveredCell.sid];
      else c[uiState.hoveredCell.sid] = m[e.key];
      saveState(true);
      renderAll();
    }
  });

  EP.registerModule('step', {
    getDefaultData: C.getBlankTemplateState,
    migrateOldData: C.migrateOldData,
    render: (data) => {
      appState = C.normalizeState(data);
      renderAll();
    }
  });

  return {
    toggleLanguage: () => { C.setLang(C.getLang() === 'vi' ? 'en' : 'vi'); renderAll(); },
    toggleGuide: () => { document.getElementById('guidePanel').classList.toggle('hidden'); },
    switchTab: (id, btn) => {
      document.querySelectorAll('.tab-pane').forEach(el => el.classList.remove('active'));
      document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
      document.getElementById('tab-' + id).classList.add('active');
      if (btn) btn.classList.add('active');
    },
    undoLastAction,
    togglePomoBar, pomoStartPause, pomoSwitchMode, pomoReset,
    switchGroupBranch: (grp, branch) => {
      appState.groupFocus = appState.groupFocus || {};
      appState.groupFocus[grp] = branch;
      saveState(false);
      renderAll();
    },
    jumpToLessonProg: (progName) => {
      uiState.selectedLessonProg = progName;
      const btn = document.querySelector('.nav-btn[data-tab="lessons"]');
      StepApp.switchTab('lessons', btn);
      renderAll();
    },
    completeAndAdvance: (progName, lessonId) => {
      recordUndo();
      const list = appState.lessons[progName] || [];
      const idx = list.findIndex(x => x.id === lessonId);
      if (idx >= 0) {
        list[idx].status = 'Done';
        list[idx].doneDate = C.getLocalTodayStr();
        if (!list[idx].curRound) list[idx].curRound = 1;
        if (idx + 1 < list.length && list[idx + 1].status === 'Not started') {
          list[idx + 1].status = 'Inprocess';
          if (!list[idx + 1].curRound) list[idx + 1].curRound = 1;
        }
      }
      saveState(true);
      renderAll();
    },
    toggleIncludeWarmup: (v) => { appState.settings.includeWarmupInTotal = v; saveState(false); renderAll(); },
    toggleFilterActiveWeeks: (v) => { uiState.filterActiveWeeksOnly = v; renderAll(); },
    toggleTodayFocus: (v) => { uiState.todayFocusOnly = v; renderAll(); },
    toggleShowAllSlots: (v) => { uiState.showAllSlots = v; renderAll(); },
    selectWeek: (idx) => { uiState.selectedWeekIdx = idx; renderAll(); },
    navWeek: (delta) => {
      uiState.selectedWeekIdx = Math.max(0, uiState.selectedWeekIdx + delta);
      if (uiState.selectedWeekIdx >= appState.weeks.length - 2) {
        const last = appState.weeks[appState.weeks.length - 1];
        const nextStart = C.addDaysStr(last.start, 7);
        appState.weeks.push({ weekNum: last.weekNum + 1, start: nextStart, plan: { ...last.plan }, days: Array.from({ length: 7 }, (_, d) => ({ date: C.addDaysStr(nextStart, d), cells: {}, note: '' })), note: '' });
      }
      renderAll();
    },
    setHoveredCell: (dIdx, sid) => { uiState.hoveredCell = dIdx === null ? null : { dIdx, sid }; },
    cycleCellStatus: (dIdx, sid) => {
      const ord = ['', 'Good', 'Inprocess', 'Bad', 'Ignore'];
      const cur = appState.weeks[uiState.selectedWeekIdx].days[dIdx].cells[sid] || '';
      const nxt = ord[(ord.indexOf(cur) + 1) % ord.length];
      recordUndo();
      const c = appState.weeks[uiState.selectedWeekIdx].days[dIdx].cells;
      if (!nxt) delete c[sid]; else c[sid] = nxt;
      saveState(true);
      renderAll();
    },
    bulkDay: (dIdx, val) => {
      recordUndo();
      const c = appState.weeks[uiState.selectedWeekIdx].days[dIdx].cells;
      appState.slots.forEach(s => { if (s.active) c[s.id] = val; });
      saveState(true);
      renderAll();
    },
    editDayNote: (dIdx) => {
      const dayObj = appState.weeks[uiState.selectedWeekIdx].days[dIdx];
      const val = prompt(C.t(`Nhật ký ngày ${C.formatVNDate(dayObj.date)}:`, `Daily note for ${C.formatVNDate(dayObj.date)}:`), dayObj.note || '');
      if (val === null) return;
      dayObj.note = val.trim();
      saveState(false);
      renderAll();
    },
    updateWeekNote: (v) => { appState.weeks[uiState.selectedWeekIdx].note = v; saveState(false); renderAll(); },
    changeSlotPlan: (sid, val) => {
      recordUndo();
      const single = document.getElementById('chkPlanSingle')?.checked;
      for (let i = uiState.selectedWeekIdx; i < appState.weeks.length; i++) {
        appState.weeks[i].plan[sid] = val;
        if (single) break;
      }
      saveState(true);
      renderAll();
    },
    copyPrevPlan: () => {
      if (uiState.selectedWeekIdx <= 0) return;
      recordUndo();
      appState.weeks[uiState.selectedWeekIdx].plan = { ...appState.weeks[uiState.selectedWeekIdx - 1].plan };
      saveState(true);
      renderAll();
    },
    saveNewPreset: () => {
      const n = prompt(C.t('Tên mẫu lịch:', 'Preset name:'));
      if (n) { appState.presets.push({ name: n.trim(), plan: { ...appState.weeks[uiState.selectedWeekIdx].plan } }); saveState(false); renderAll(); }
    },
    applyPresetSelect: (val) => {
      if (val === '') return;
      recordUndo();
      appState.weeks[uiState.selectedWeekIdx].plan = { ...appState.presets[Number(val)].plan };
      saveState(true);
      renderAll();
    },
    selectLessonProg: (p) => { uiState.selectedLessonProg = p; renderAll(); },
    setLessonSearch: (v) => { uiState.lessonSearch = v; renderAll(); },
    setLessonStatusFilter: (v) => { uiState.lessonStatusFilter = v; renderAll(); },
    addPhase: () => {
      const id = prompt(C.t('Mã giai đoạn (vd: GD5):', 'Phase code (e.g. GD5):'));
      if (!id) return;
      const name = prompt(C.t('Tên giai đoạn:', 'Phase name:'), 'Giai đoạn mở rộng');
      appState.phases.push({ id: id.trim(), name: name || id.trim() });
      saveState(false);
      renderAll();
    },
    updatePhaseName: (idx, v) => { appState.phases[idx].name = v; saveState(false); },
    movePhase: (idx, dir) => { const a = appState.phases; [a[idx], a[idx + dir]] = [a[idx + dir], a[idx]]; saveState(false); renderAll(); },
    deletePhase: (idx) => { if (confirm(C.t('Xóa giai đoạn này?', 'Delete this phase?'))) { appState.phases.splice(idx, 1); saveState(false); renderAll(); } },
    addLesson: () => {
      const t = document.getElementById('newLsTitle').value.trim();
      if (!t) return;
      const est = Number(document.getElementById('newLsEst').value) || 3;
      const ph = document.getElementById('newLsPhase').value;
      if (!appState.lessons[uiState.selectedLessonProg]) appState.lessons[uiState.selectedLessonProg] = [];
      appState.lessons[uiState.selectedLessonProg].push({ id: 'ls' + Date.now(), title: t, estRounds: est, curRound: 0, status: 'Not started', phase: ph });
      saveState(false);
      renderAll();
    },
    openBulkModal: () => {
      const modal = document.getElementById('bulkModal');
      const sel = document.getElementById('bulkPhaseSelect');
      sel.innerHTML = appState.phases.map(ph => `<option value="${ph.id}">${ph.id}</option>`).join('');
      document.getElementById('bulkTextarea').value = '';
      modal.classList.remove('hidden');
    },
    closeBulkModal: () => { document.getElementById('bulkModal').classList.add('hidden'); },
    submitBulkLessons: () => {
      const rawVal = document.getElementById('bulkTextarea').value || '';
      const lines = rawVal.split('\n').map(x => x.replace(/\r/g, '').trim()).filter(Boolean);
      if (!lines.length) return alert(C.t('Vui lòng dán ít nhất 1 dòng tên bài học!', 'Paste at least 1 lesson title!'));
      const est = Number(document.getElementById('bulkEstRounds').value) || 3;
      const ph = document.getElementById('bulkPhaseSelect').value;
      if (!appState.lessons[uiState.selectedLessonProg]) appState.lessons[uiState.selectedLessonProg] = [];
      lines.forEach((title, i) => {
        appState.lessons[uiState.selectedLessonProg].push({
          id: 'ls_' + Date.now() + '_' + i,
          title,
          estRounds: est,
          curRound: 0,
          status: 'Not started',
          phase: ph
        });
      });
      StepApp.closeBulkModal();
      saveState(false);
      renderAll();
    },
    updateLesson: (id, f, v) => {
      const ls = (appState.lessons[uiState.selectedLessonProg] || []).find(x => x.id === id);
      if (ls) {
        ls[f] = v;
        if (f === 'status' && v === 'Done' && !ls.doneDate) ls.doneDate = C.getLocalTodayStr();
        saveState(false);
        renderAll();
      }
    },
    incRound: (id) => {
      recordUndo();
      const ls = (appState.lessons[uiState.selectedLessonProg] || []).find(x => x.id === id);
      if (ls) {
        ls.curRound = (Number(ls.curRound) || 0) + 1;
        if (ls.status === 'Not started') ls.status = 'Inprocess';
        saveState(true);
        renderAll();
      }
    },
    delLesson: (id) => {
      appState.lessons[uiState.selectedLessonProg] = (appState.lessons[uiState.selectedLessonProg] || []).filter(x => x.id !== id);
      saveState(false);
      renderAll();
    },
    setTimelineFilter: (f) => { uiState.timelineFilter = f; renderAll(); },
    addCustomEvent: () => {
      const date = document.getElementById('tlCustomDate').value || C.getLocalTodayStr();
      const tag = document.getElementById('tlCustomTag').value.trim() || C.t('Cột mốc', 'Milestone');
      const text = document.getElementById('tlCustomTxt').value.trim();
      if (!text) return;
      appState.customEvents.push({ date, tag, text });
      saveState(false);
      renderAll();
    },
    delCustomEvent: (idx) => { appState.customEvents.splice(idx, 1); saveState(false); renderAll(); },
    changeStartDate: (pickedDate) => {
      if (!pickedDate) return;
      const mon = C.getMondayOf(pickedDate);
      appState.settings.startDate = mon;
      appState.weeks.forEach((w, idx) => {
        const wStart = C.addDaysStr(mon, idx * 7);
        w.start = wStart;
        w.days.forEach((d, dIdx) => { d.date = C.addDaysStr(wStart, dIdx); });
      });
      C.ensureFutureWeeks(appState);
      uiState.selectedWeekIdx = null;
      saveState(false);
      renderAll();
    },
    updateSetting: (k, v) => { appState.settings[k] = v; saveState(false); renderAll(); },
    updateProgGroup: (i, v) => { appState.programs[i].group = v; saveState(false); renderAll(); },
    updateProgColor: (i, v) => { appState.programs[i].color = v; saveState(false); renderAll(); },
    updateProgActive: (i, v) => { appState.programs[i].active = v; saveState(false); renderAll(); },
    addProg: () => {
      const n = document.getElementById('newPName').value.trim();
      if (!n) return;
      appState.programs.push({ id: n, name: n, group: document.getElementById('newPGrp').value, active: true, color: document.getElementById('newPCol').value, text: '#1A1A1A' });
      if (document.getElementById('newPLs').checked && !appState.lessons[n]) appState.lessons[n] = [];
      saveState(false);
      renderAll();
    },
    delProg: (i) => { if (confirm(C.t('Xóa chương trình này?', 'Delete program?'))) { appState.programs.splice(i, 1); saveState(false); renderAll(); } },
    updateSlotWhere: (i, v) => { appState.slots[i].where = v; saveState(false); renderAll(); },
    updateSlotActive: (i, v) => { appState.slots[i].active = v; saveState(false); renderAll(); },
    addSlot: () => {
      const w = prompt(C.t('Tên khung giờ mới:', 'New slot name:'), 'Evening House');
      if (!w) return;
      const id = 's' + Date.now();
      appState.slots.push({ id, where: w.trim(), active: true });
      appState.weeks.forEach(wk => { wk.plan[id] = 'Effortless'; });
      saveState(false);
      renderAll();
    },
    moveSlot: (i, d) => { const a = appState.slots; [a[i], a[i + d]] = [a[i + d], a[i]]; saveState(false); renderAll(); },
    delSlot: (i) => { if (confirm(C.t('Xóa Slot này?', 'Delete slot?'))) { appState.slots.splice(i, 1); saveState(false); renderAll(); } },
    exportJSON: () => {
      const stamp = EP.formatDateVN().replace(/\//g, '-');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ version: 'V4.3', exportedAt: stamp, ...appState }, null, 2)], { type: 'application/json' }));
      a.download = `Step_Tracker_V4.3_${stamp}.json`;
      a.click();
      resetDirty();
    },
    importJSON: (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = ev => {
        try {
          const p = JSON.parse(ev.target.result);
          if (C.isValidState(p)) {
            appState = C.normalizeState(p);
            uiState.selectedWeekIdx = null;
            saveState(false);
            renderAll();
            alert(C.t('✅ Nhập dữ liệu thành công!', '✅ Data imported successfully!'));
          } else {
            alert(C.t('❌ Cấu trúc file JSON không hợp lệ!', '❌ Invalid JSON structure!'));
          }
        } catch (err) {
          alert(C.t('❌ File JSON không hợp lệ!', '❌ Invalid JSON file!'));
        }
        e.target.value = '';
      };
      r.readAsText(f);
    },
    resetBlankTemplate: () => {
      if (confirm(C.t('⚠️ Bạn nên Export JSON trước khi làm trắng!\n\nĐặt lại về Template trắng bắt đầu từ tuần này?', '⚠️ Export JSON backup first!\n\nReset to blank template starting this week?'))) {
        appState = C.getBlankTemplateState();
        undoStack = null;
        uiState.selectedWeekIdx = null;
        saveState(false);
        renderAll();
      }
    }
  };
})();
