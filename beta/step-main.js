/* ==========================================================================
   STEP TRACKER V6.2 [BETA MIRROR] — step-main.js
   Tab 1 (Dashboard Tổng Quan), Tab 2 (Lịch Chấm Công Tuần + Phím tắt
   1/2/3/4/0 + Gom nhóm Where), Tab 3 (Lộ Trình Giáo Trình Tuần Tự)
   ========================================================================== */

(function () {
  'use strict';

  const C = window.StepCore;

  // Chuyển tab chính
  function switchStepTab(tabName) {
    C.activeTab = tabName;
    document.querySelectorAll('[data-step-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.stepTab === tabName);
    });
    document.querySelectorAll('.tab-pane').forEach(pane => {
      pane.classList.toggle('active', pane.id === 'step-pane-' + tabName);
    });

    if (tabName === 'dashboard') renderDashboard();
    else if (tabName === 'weekly') renderWeeklySheet();
    else if (tabName === 'curriculum') renderCurriculum();
    else if (tabName === 'detail' && window.StepExtra) window.StepExtra.renderDetailTab();
    else if (tabName === 'settings' && window.StepExtra) window.StepExtra.renderSettingsTab();
  }

  // ---------------- TAB 1: DASHBOARD TỔNG QUAN ----------------
  function renderDashboard() {
    const stats = C.computeGlobalStats();
    const totalHours = stats.totalHours;
    const mod200 = totalHours % 200;
    const cycle = Math.floor(totalHours / 200) + 1;

    const elTotal = document.getElementById('step-kpi-total-hours');
    const elDays = document.getElementById('step-kpi-study-days');
    const el200 = document.getElementById('step-kpi-next-200h');
    if (elTotal) elTotal.textContent = totalHours.toFixed(1) + ' giờ';
    if (elDays) elDays.textContent = stats.studyDays + ' ngày';
    if (el200) el200.textContent = mod200.toFixed(1) + ' / 200h (C' + cycle + ')';

    renderActiveLessonsCard();
    renderCurriculumChart(stats);
  }

  function renderActiveLessonsCard() {
    const box = document.getElementById('step-active-lessons-list');
    if (!box) return;
    const stages = C.state.stages || [];
    const activeItems = [];

    stages.forEach(st => {
      const info = C.findProgramInfo(st.programId);
      const progName = info ? info.program.name : st.programId;
      const parentName = info ? info.parentName : '';
      (st.lessons || []).forEach(ls => {
        if (!ls.done) {
          const detail = C.state.lessonDetails && C.state.lessonDetails[ls.id];
          let doneRows = 0;
          let totalRows = 0;
          if (detail && Array.isArray(detail.rows)) {
            totalRows = detail.rows.length;
            doneRows = detail.rows.filter(r => r.done).length;
          }
          activeItems.push({
            lessonId: ls.id,
            lessonName: ls.name,
            stageName: st.name,
            programId: st.programId,
            parentId: info ? info.parentId : '',
            progName,
            parentName,
            doneRows,
            totalRows
          });
        }
      });
    });

    if (activeItems.length === 0) {
      box.innerHTML = '<p style="color:#64748B;font-size:12.5px;margin:0;">Chưa có bài học nào đang triển khai (hoặc tất cả đã Done). Hãy thêm bài ở Tab 3.</p>';
      return;
    }

    const shown = activeItems.slice(0, 6);
    box.innerHTML = shown.map(item => {
      const pct = item.totalRows > 0 ? Math.round((item.doneRows / item.totalRows) * 100) : 0;
      return `
        <div class="active-lesson-card">
          <div>
            <div style="font-weight:700;color:var(--navy);font-size:13px;">${C.escapeHtml(item.lessonName)}</div>
            <div style="font-size:11.5px;color:#64748B;">${C.escapeHtml(item.parentName)} · ${C.escapeHtml(item.progName)} · ${C.escapeHtml(item.stageName)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="badge-warn">${item.doneRows}/${item.totalRows} (${pct}%)</span>
            <button type="button" class="btn btn-sm" onclick="window.StepExtra && window.StepExtra.openLessonDetail('${item.lessonId}')">Chi tiết</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderCurriculumChart(stats) {
    const box = document.getElementById('step-curriculum-chart');
    const badge = document.getElementById('step-chart-total-badge');
    if (badge) badge.textContent = stats.totalHours.toFixed(1) + ' giờ';
    if (!box) return;

    const progs = C.findAllProgramsFlat();
    const rows = progs.map(p => ({
      name: p.name,
      parentName: p.parentName,
      color: p.color,
      hours: stats.progHours[p.id] || 0
    })).filter(r => r.hours > 0);

    if (stats.progHours['_unassigned']) {
      rows.push({ name: 'Chưa gán giáo trình', parentName: 'Khác', color: '#64748B', hours: stats.progHours['_unassigned'] });
    }

    if (rows.length === 0) {
      box.innerHTML = '<p style="color:#64748B;font-size:12.5px;margin:0;">Chưa có dữ liệu chấm công (Good/Inprocess) để vẽ biểu đồ.</p>';
      return;
    }

    const maxH = Math.max(...rows.map(r => r.hours), 1);
    box.innerHTML = rows.map(r => {
      const pct = Math.round((r.hours / maxH) * 100);
      return `
        <div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;">
            <span><strong>${C.escapeHtml(r.name)}</strong> <span style="color:#64748B;">(${C.escapeHtml(r.parentName)})</span></span>
            <strong style="color:var(--navy);">${r.hours.toFixed(1)}h</strong>
          </div>
          <div class="chart-bar-track">
            <div class="chart-bar-fill" style="width:${pct}%;background:${C.escapeHtml(r.color)};"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // ---------------- TAB 2: LỊCH CHẤM CÔNG TUẦN ----------------
  function getWeekDates(offset) {
    const startMonday = C.getMondayOfWeek(C.parseVNDate(C.state.startDate));
    const monday = C.addDays(startMonday, offset * 7);
    const days = [];
    const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    for (let i = 0; i < 7; i++) {
      const dt = C.addDays(monday, i);
      days.push({
        date: dt,
        iso: C.toISODate(dt),
        vn: C.formatVNDate(dt),
        label: labels[i]
      });
    }
    return { weekNum: offset + 1, monday, sunday: days[6].date, days };
  }

  function renderWeeklySheet() {
    const wk = getWeekDates(C.currentWeekOffset);
    const tagEl = document.getElementById('step-week-tag');
    const titleEl = document.getElementById('step-week-range-title');
    if (tagEl) tagEl.textContent = 'Tuần ' + wk.weekNum;
    if (titleEl) titleEl.textContent = C.formatVNDate(wk.monday) + ' – ' + C.formatVNDate(wk.sunday);

    const scrollBox = document.getElementById('step-sheet-scroll-box');
    if (scrollBox) {
      scrollBox.style.maxHeight = C.state.isWide ? '82vh' : '62vh';
    }

    const enabledSlots = (C.state.slots || []).filter(s => s.enabled !== false);
    const viewMode = C.state.viewMode || 'full';
    const toggleBtn = document.getElementById('btn-step-toggle-view-mode');
    if (toggleBtn) {
      toggleBtn.dataset.mode = viewMode;
      toggleBtn.textContent = viewMode === 'compact' ? '🧩 Chế độ: Gom nhóm' : '🧩 Chế độ: Bảng đầy đủ';
    }

    // Cụm nhảy nhanh Where
    const wheres = Array.from(new Set(enabledSlots.map(s => s.where || 'Khác')));
    const jumpBar = document.getElementById('step-where-jump-bar');
    if (jumpBar) {
      jumpBar.innerHTML = '<span style="font-size:11.5px;font-weight:700;color:var(--navy);">📍 Nhảy nhanh:</span> ' +
        wheres.map(w => `<button type="button" class="where-pill-btn" data-jump-where="${C.escapeHtml(w)}">${C.escapeHtml(w)}</button>`).join('');
      jumpBar.querySelectorAll('[data-jump-where]').forEach(btn => {
        btn.onclick = () => {
          const target = document.querySelector(`[data-where-section="${CSS.escape(btn.dataset.jumpWhere)}"]`);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        };
      });
    }

    // Header
    const thead = document.getElementById('step-sheet-thead');
    if (thead) {
      const dayCols = wk.days.map(d => `<th colspan="2">${d.label}<br><span style="font-weight:400;font-size:10.5px;">${d.vn.slice(0, 5)}</span></th>`).join('');
      thead.innerHTML = `
        <tr>
          <th class="step-sticky-col" style="min-width:190px;padding:8px;">Slot / Bối cảnh</th>
          ${dayCols}
          <th class="step-sticky-right" style="min-width:90px;padding:8px;">Giờ tuần</th>
        </tr>
      `;
    }

    // Body + tính thống kê tuần
    const tbody = document.getElementById('step-sheet-tbody');
    if (!tbody) return;

    const progs = C.findAllProgramsFlat();
    const slotMins = C.state.slotMins || 25;
    let weekHours = 0;
    const weekDaysSet = new Set();
    let html = '';

    let currentWhere = null;
    enabledSlots.forEach(slot => {
      const wName = slot.where || 'Khác';
      if (viewMode === 'compact' && wName !== currentWhere) {
        currentWhere = wName;
        html += `<tr data-where-section="${C.escapeHtml(wName)}"><td colspan="${1 + wk.days.length * 2 + 1}" style="background:#EEF4FB;color:var(--navy);font-weight:700;text-align:left;padding:6px 10px;">▸ ${C.escapeHtml(wName)}</td></tr>`;
      }

      let slotWeekHours = 0;
      const cellsHtml = wk.days.map(d => {
        const key = `${d.iso}|${slot.id}`;
        const entry = C.state.logs[key] || { status: '', progId: '' };
        const st = entry.status || '';

        if (st === 'good') {
          const h = slotMins / 60;
          slotWeekHours += h;
          weekHours += h;
          weekDaysSet.add(d.iso);
        } else if (st === 'inprocess') {
          const h = (slotMins / 60) * 0.5;
          slotWeekHours += h;
          weekHours += h;
          weekDaysSet.add(d.iso);
        }

        const statusClass = st ? ('status-' + st) : '';
        const progOpts = '<option value="">-- Giáo trình --</option>' +
          progs.map(p => `<option value="${C.escapeHtml(p.id)}" ${entry.progId === p.id ? 'selected' : ''}>${C.escapeHtml(p.name)}</option>`).join('');

        return `
          <td>
            <select class="step-cell-compact ${statusClass}" data-log-key="${key}" data-field="status" title="Phím tắt: 1=Good, 2=Inprocess, 3=Bad, 4=Ignore, 0=Trống">
              <option value="" ${st === '' ? 'selected' : ''}>—</option>
              <option value="good" ${st === 'good' ? 'selected' : ''}>Good</option>
              <option value="inprocess" ${st === 'inprocess' ? 'selected' : ''}>Inprocess</option>
              <option value="bad" ${st === 'bad' ? 'selected' : ''}>Bad</option>
              <option value="ignore" ${st === 'ignore' ? 'selected' : ''}>Ignore</option>
            </select>
          </td>
          <td>
            <select class="step-prog-compact" data-log-key="${key}" data-field="progId">
              ${progOpts}
            </select>
          </td>
        `;
      }).join('');

      html += `
        <tr ${viewMode === 'full' ? `data-where-section="${C.escapeHtml(wName)}"` : ''}>
          <td class="step-sticky-col" style="text-align:left;padding:6px 8px;border-left:4px solid ${C.escapeHtml(slot.color || '#002D62')};">
            <div style="font-weight:700;font-size:12.5px;color:var(--navy);">${C.escapeHtml(slot.name)}</div>
            <div style="font-size:11px;color:#64748B;">${C.escapeHtml(wName)}</div>
          </td>
          ${cellsHtml}
          <td class="step-sticky-right" style="font-weight:700;color:var(--navy);font-size:12.5px;">${slotWeekHours.toFixed(1)}h</td>
        </tr>
      `;
    });

    tbody.innerHTML = html;

    // Cập nhật thanh tiến độ tuần
    const target = C.state.weeklyTargetHours || 15;
    const pct = Math.min(100, Math.round((weekHours / target) * 100));
    const statsLine = document.getElementById('step-week-stats-line');
    const progBar = document.getElementById('step-week-progress-bar');
    if (statsLine) statsLine.textContent = `Tuần này: ${weekHours.toFixed(1)} / ${target.toFixed(1)} giờ • ${weekDaysSet.size} ngày học`;
    if (progBar) progBar.style.width = pct + '%';

    // Bind change events
    tbody.querySelectorAll('select[data-log-key]').forEach(sel => {
      sel.onchange = () => {
        const key = sel.dataset.logKey;
        const field = sel.dataset.field;
        if (!C.state.logs[key]) C.state.logs[key] = { status: '', progId: '' };
        C.state.logs[key][field] = sel.value;
        C.save();
        renderWeeklySheet();
        renderDashboard();
      };
    });
  }

  // Phím tắt 1/2/3/4/0 tại ô status đang chọn
  function bindKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      if (C.activeTab !== 'weekly') return;
      const active = document.activeElement;
      if (!active || !active.matches || !active.matches('select.step-cell-compact[data-log-key]')) return;

      const map = {
        '1': 'good',
        '2': 'inprocess',
        '3': 'bad',
        '4': 'ignore',
        '0': ''
      };
      if (Object.prototype.hasOwnProperty.call(map, e.key)) {
        e.preventDefault();
        const key = active.dataset.logKey;
        if (!C.state.logs[key]) C.state.logs[key] = { status: '', progId: '' };
        C.state.logs[key].status = map[e.key];
        C.save();
        renderWeeklySheet();
        renderDashboard();
        // Giữ focus lại ô tương ứng nếu còn tồn tại
        const nextSel = document.querySelector(`select.step-cell-compact[data-log-key="${CSS.escape(key)}"]`);
        if (nextSel) nextSel.focus();
      }
    });
  }

  // ---------------- TAB 3: LỘ TRÌNH GIÁO TRÌNH ----------------
  function renderCurriculum() {
    renderCurriculumStatsTable();
    renderParentTabsAndStages();
  }

  function renderCurriculumStatsTable() {
    const tbody = document.getElementById('step-curriculum-stats-tbody');
    if (!tbody) return;
    const stats = C.computeGlobalStats();
    const progs = C.findAllProgramsFlat();

    if (progs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="color:#64748B;">Chưa có giáo trình.</td></tr>';
      return;
    }

    tbody.innerHTML = progs.map(p => {
      const hrs = stats.progHours[p.id] || 0;
      const days = stats.progDays[p.id] ? stats.progDays[p.id].size : 0;
      const good = stats.progGood[p.id] || 0;
      return `
        <tr>
          <td>${C.escapeHtml(p.parentName)}</td>
          <td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${C.escapeHtml(p.color)};margin-right:6px;"></span><strong>${C.escapeHtml(p.name)}</strong></td>
          <td><strong>${hrs.toFixed(1)}h</strong></td>
          <td>${days}</td>
          <td>${good}</td>
        </tr>
      `;
    }).join('');
  }

  function renderParentTabsAndStages() {
    const groups = C.state.programGroups || [];
    if (!C.activeParentTabId && groups.length > 0) {
      C.activeParentTabId = groups[0].id;
    }

    const tabsBar = document.getElementById('step-parent-tabs-bar');
    if (tabsBar) {
      tabsBar.innerHTML = groups.map(g => {
        const childIds = new Set((g.children || []).map(c => c.id));
        const stageCount = (C.state.stages || []).filter(s => childIds.has(s.programId)).length;
        const active = g.id === C.activeParentTabId;
        return `
          <button type="button" class="parent-tab-btn ${active ? 'active' : ''}" data-ptab="${C.escapeHtml(g.id)}">
            <span>${C.escapeHtml(g.name)}</span>
            <span class="ptab-count">${stageCount}</span>
          </button>
        `;
      }).join('');
      tabsBar.querySelectorAll('[data-ptab]').forEach(btn => {
        btn.onclick = () => {
          C.activeParentTabId = btn.dataset.ptab;
          renderParentTabsAndStages();
        };
      });
    }

    const container = document.getElementById('step-stages-container');
    if (!container) return;

    const currentGroup = groups.find(g => g.id === C.activeParentTabId) || groups[0];
    if (!currentGroup) {
      container.innerHTML = '<p style="color:#64748B;">Chưa có Bộ Giáo Trình Lớn.</p>';
      return;
    }

    const childIds = new Set((currentGroup.children || []).map(c => c.id));
    const groupStages = (C.state.stages || []).filter(s => childIds.has(s.programId));

    if (groupStages.length === 0) {
      container.innerHTML = '<p style="color:#64748B;font-size:12.5px;">Chưa có giai đoạn nào cho bộ này. Bấm <b>➕ Thêm giai đoạn</b> để bắt đầu.</p>';
      return;
    }

    let prevCompleted = true;
    container.innerHTML = groupStages.map((st, idx) => {
      const lessons = st.lessons || [];
      const doneCount = lessons.filter(l => l.done).length;
      const pct = lessons.length > 0 ? Math.round((doneCount / lessons.length) * 100) : 0;
      const locked = idx > 0 && !prevCompleted;
      const isComplete = lessons.length > 0 && doneCount === lessons.length;
      prevCompleted = isComplete;

      const info = C.findProgramInfo(st.programId);
      const progName = info ? info.program.name : st.programId;

      const lessonsHtml = lessons.map(ls => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-bottom:1px solid #E2E8F0;gap:8px;flex-wrap:wrap;background:${ls.done ? '#EAFBF0' : '#fff'};">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;margin:0;flex:1;">
            <input type="checkbox" ${ls.done ? 'checked' : ''} ${locked ? 'disabled' : ''} data-toggle-lesson="${st.id}::${ls.id}" />
            <span style="${ls.done ? 'text-decoration:line-through;color:#166534;font-weight:600;' : 'font-weight:600;color:#1A1A1A;'}">${C.escapeHtml(ls.name)}</span>
          </label>
          <div style="display:flex;gap:6px;align-items:center;">
            <span class="${ls.done ? 'badge-good' : 'badge-warn'}">${ls.done ? 'Done' : 'Đang học'}</span>
            <button type="button" class="btn btn-sm" onclick="window.StepExtra && window.StepExtra.openLessonDetail('${ls.id}')">📋 Chi tiết</button>
          </div>
        </div>
      `).join('');

      return `
        <div class="card ${locked ? 'stage-locked-box' : ''}" style="margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <div>
              <strong style="color:var(--navy);font-size:14px;">${locked ? '🔒 ' : ''}${C.escapeHtml(st.name)}</strong>
              <span class="badge-navy" style="margin-left:6px;">${C.escapeHtml(progName)}</span>
              ${st.goal ? `<div style="font-size:12px;color:#64748B;margin-top:2px;">Mục tiêu: ${C.escapeHtml(st.goal)}</div>` : ''}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="${isComplete ? 'badge-good' : 'badge-warn'}">${doneCount}/${lessons.length} (${pct}%)</span>
              <button type="button" class="btn btn-sm btn-danger" data-del-stage="${st.id}">🗑 Xóa</button>
            </div>
          </div>
          <div style="border:1px solid #E2E8F0;border-radius:6px;overflow:hidden;">
            ${lessonsHtml || '<div style="padding:8px;color:#64748B;font-size:12px;">Chưa có bài học.</div>'}
          </div>
        </div>
      `;
    }).join('');

    // Bind toggle lesson done
    container.querySelectorAll('[data-toggle-lesson]').forEach(chk => {
      chk.onchange = () => {
        const [stId, lsId] = chk.dataset.toggleLesson.split('::');
        const st = (C.state.stages || []).find(s => s.id === stId);
        if (!st) return;
        const ls = (st.lessons || []).find(l => l.id === lsId);
        if (!ls) return;
        ls.done = chk.checked;
        C.save();
        renderParentTabsAndStages();
        renderDashboard();
      };
    });

    // Bind delete stage with 2-step confirm
    container.querySelectorAll('[data-del-stage]').forEach(btn => {
      btn.onclick = () => {
        const stId = btn.dataset.delStage;
        C.openDoubleConfirm(
          '🗑️ Xóa Giai Đoạn',
          'Bạn đang yêu cầu xóa giai đoạn này cùng toàn bộ danh sách bài học bên trong.',
          () => {
            C.state.stages = (C.state.stages || []).filter(s => s.id !== stId);
            C.save();
            renderCurriculum();
            renderDashboard();
          }
        );
      };
    });
  }

  // Modal Thêm Giai Đoạn
  function bindStageModal() {
    const modal = document.getElementById('modal-step-add-stage');
    const openBtn = document.getElementById('btn-step-open-add-stage');
    const closeX = document.getElementById('btn-close-stage-x');
    const closeCancel = document.getElementById('btn-close-stage-cancel');
    const saveBtn = document.getElementById('btn-save-new-stage');

    if (openBtn) {
      openBtn.onclick = () => {
        const sel = document.getElementById('step-stage-program');
        const progs = C.findAllProgramsFlat();
        if (sel) {
          sel.innerHTML = progs.map(p => `<option value="${C.escapeHtml(p.id)}">${C.escapeHtml(p.parentName)} → ${C.escapeHtml(p.name)}</option>`).join('');
        }
        if (modal) modal.classList.add('open');
      };
    }
    const closeModal = () => { if (modal) modal.classList.remove('open'); };
    if (closeX) closeX.onclick = closeModal;
    if (closeCancel) closeCancel.onclick = closeModal;

    if (saveBtn) {
      saveBtn.onclick = () => {
        const progId = document.getElementById('step-stage-program').value;
        const name = (document.getElementById('step-stage-name').value || '').trim();
        const goal = (document.getElementById('step-stage-goal').value || '').trim();
        const customListRaw = (document.getElementById('step-stage-custom-list').value || '').trim();
        const prefix = (document.getElementById('step-stage-prefix').value || 'Session').trim();
        const count = Math.max(1, Math.min(200, parseInt(document.getElementById('step-stage-count').value, 10) || 10));

        if (!name) {
          alert('Vui lòng nhập tên giai đoạn.');
          return;
        }

        let lessonNames = [];
        if (customListRaw) {
          lessonNames = customListRaw.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        } else {
          for (let i = 1; i <= count; i++) lessonNames.push(`${prefix} ${i}`);
        }

        const defaultTpl = (C.state.templates || []).find(t => t.isDefault) || (C.state.templates || [])[0];
        const lessons = lessonNames.map(ln => ({
          id: C.uid('ls'),
          name: ln,
          done: false,
          note: '',
          templateId: defaultTpl ? defaultTpl.id : 'tpl_flow_15'
        }));

        C.state.stages.push({
          id: C.uid('st'),
          programId: progId,
          name,
          goal,
          lessons
        });

        C.save();
        closeModal();
        document.getElementById('step-stage-name').value = '';
        document.getElementById('step-stage-goal').value = '';
        document.getElementById('step-stage-custom-list').value = '';
        renderCurriculum();
        renderDashboard();
      };
    }
  }

  function initStepMain() {
    // Tab switching
    document.querySelectorAll('[data-step-tab]').forEach(btn => {
      btn.onclick = () => switchStepTab(btn.dataset.stepTab);
    });
    document.querySelectorAll('[data-goto-tab]').forEach(btn => {
      btn.onclick = () => switchStepTab(btn.dataset.gotoTab);
    });

    // Week navigation
    const prevW = document.getElementById('btn-step-prev-week');
    const currW = document.getElementById('btn-step-curr-week');
    const nextW = document.getElementById('btn-step-next-week');
    if (prevW) prevW.onclick = () => { C.currentWeekOffset -= 1; renderWeeklySheet(); };
    if (currW) currW.onclick = () => { C.currentWeekOffset = 0; renderWeeklySheet(); };
    if (nextW) nextW.onclick = () => { C.currentWeekOffset += 1; renderWeeklySheet(); };

    // Scroll & view mode
    const scrollBox = document.getElementById('step-sheet-scroll-box');
    const sStart = document.getElementById('btn-step-scroll-start');
    const sEnd = document.getElementById('btn-step-scroll-end');
    const tMode = document.getElementById('btn-step-toggle-view-mode');
    const tWide = document.getElementById('btn-step-toggle-wide');

    if (sStart && scrollBox) sStart.onclick = () => { scrollBox.scrollLeft = 0; };
    if (sEnd && scrollBox) sEnd.onclick = () => { scrollBox.scrollLeft = scrollBox.scrollWidth; };
    if (tMode) {
      tMode.onclick = () => {
        C.state.viewMode = (C.state.viewMode === 'compact') ? 'full' : 'compact';
        C.save();
        renderWeeklySheet();
      };
    }
    if (tWide) {
      tWide.onclick = () => {
        C.state.isWide = !C.state.isWide;
        C.save();
        renderWeeklySheet();
      };
    }

    // Collapse / expand stages
    const colBtn = document.getElementById('btn-step-collapse-all-stages');
    const expBtn = document.getElementById('btn-step-expand-all-stages');
    if (colBtn) colBtn.onclick = () => {
      document.querySelectorAll('#step-stages-container .card').forEach(c => { c.style.opacity = '0.95'; });
    };
    if (expBtn) expBtn.onclick = () => {
      document.querySelectorAll('#step-stages-container .card').forEach(c => { c.style.opacity = '1'; });
    };

    // Guide modal
    const gModal = document.getElementById('modal-step-guide');
    const gOpen = document.getElementById('btn-step-guide');
    const gCloseX = document.getElementById('btn-close-step-guide-x');
    const gCloseOk = document.getElementById('btn-close-step-guide-ok');
    if (gOpen && gModal) gOpen.onclick = () => gModal.classList.add('open');
    if (gCloseX && gModal) gCloseX.onclick = () => gModal.classList.remove('open');
    if (gCloseOk && gModal) gCloseOk.onclick = () => gModal.classList.remove('open');

    C.bindDCModalEvents();
    bindStageModal();
    bindKeyboardShortcuts();

    renderDashboard();
    renderWeeklySheet();
    renderCurriculum();
  }

  window.StepMain = {
    init: initStepMain,
    switchTab: switchStepTab,
    renderDashboard,
    renderWeeklySheet,
    renderCurriculum
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStepMain);
  } else {
    initStepMain();
  }
})();
