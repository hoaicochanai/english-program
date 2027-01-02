/* ==========================================================================
 STEP TRACKER V6.3 [BETA MIRROR] - MAIN UI, WEEKLY TIMESHEET & CURRICULUM
 - Tab 1: Overview Dashboard (KPI, active lessons skipping paused, hours chart)
 - Tab 2: Weekly Timesheet (sticky date col, where jump bar, 1/2/3/4/0 keys)
 - Tab 3: Curriculum & Activities (parent tabs, all/active/paused filter,
 pause toggle preserving stage lock, inline activity matrix)
 ========================================================================== */

(function () {
 'use strict';

 const Core = window.EP_Core;
 const StepCore = window.EP_StepCore;
 if (!Core || !StepCore) return;

 const STATUS_CYCLE = ['', 'good', 'inprocess', 'bad', 'ignore'];
 const STATUS_LABELS = {
 '': '—',
 good: 'Good',
 inprocess: 'Inprocess',
 bad: 'Bad',
 ignore: 'Ignore'
 };

 const ui = {
 activeTab: 'dashboard',
 weekOffset: 0,
 activeWhereFilter: 'all',
 viewMode: 'full', // 'full' | 'compact'
 wideGrid: false,
 selectedCellKey: null,
 collapsedStages: new Set(),
 doubleConfirm: null
 };

 function esc(s) {
 return String(s == null ? '' : s)
 .replace(/&/g, '&amp;')
 .replace(/</g, '&lt;')
 .replace(/>/g, '&gt;')
 .replace(/"/g, '&quot;');
 }

 function uid(prefix) {
 return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
 }

 /* ========================================================================
 1. ACCORDION & TAB SWITCHING
 ======================================================================== */
 function bindSectionAccordions() {
 document.querySelectorAll('[data-sec-acc-toggle]').forEach((hdr) => {
 if (hdr.dataset.bound) return;
 hdr.dataset.bound = '1';
 hdr.addEventListener('click', (e) => {
 if (e.target.closest('[data-stop-acc="1"]')) return;
 const key = hdr.getAttribute('data-sec-acc-toggle');
 const card = document.querySelector(`[data-sec-acc="${key}"]`);
 const chev = document.querySelector(`[data-sec-chevron="${key}"]`);
 if (!card) return;
 const collapsed = card.classList.toggle('is-collapsed');
 if (chev) chev.textContent = collapsed ? '▸' : '▾';
 hdr.setAttribute('aria-expanded', String(!collapsed));
 });
 });
 }

 function switchTab(tabName) {
 ui.activeTab = tabName;
 document.querySelectorAll('[data-step-tab]').forEach((btn) => {
 btn.classList.toggle('active', btn.getAttribute('data-step-tab') === tabName);
 });
 document.querySelectorAll('#step-main-container > .tab-pane').forEach((pane) => {
 pane.classList.toggle('active', pane.id === `step-pane-${tabName}`);
 });
 renderAll();
 }

 /* ========================================================================
 2. DOUBLE-CONFIRM MODAL (2-STEP GUARD)
 ======================================================================== */
 function openDoubleConfirm(title, msg1, msg2, onConfirmed) {
 ui.doubleConfirm = { step: 1, title, msg1, msg2, onConfirmed };
 const modal = document.getElementById('modal-step-double-confirm');
 if (!modal) return;
 document.getElementById('step-dc-title').textContent = title;
 document.getElementById('step-dc-step-badge').textContent = 'Xác nhận lần 1 / 2';
 document.getElementById('step-dc-message').innerHTML = msg1;
 document.getElementById('btn-step-dc-next').textContent = 'Tiếp tục tới Bước 2 →';
 modal.classList.add('open');
 }

 function bindDoubleConfirmModal() {
 const modal = document.getElementById('modal-step-double-confirm');
 if (!modal) return;
 const close = () => {
 ui.doubleConfirm = null;
 modal.classList.remove('open');
 };
 document.getElementById('btn-step-dc-close').onclick = close;
 document.getElementById('btn-step-dc-cancel').onclick = close;
 document.getElementById('btn-step-dc-next').onclick = () => {
 const dc = ui.doubleConfirm;
 if (!dc) return close();
 if (dc.step === 1) {
 dc.step = 2;
 document.getElementById('step-dc-step-badge').textContent = 'Xác nhận lần 2 / 2 (Cuối cùng)';
 document.getElementById('step-dc-message').innerHTML = dc.msg2;
 document.getElementById('btn-step-dc-next').textContent = 'Xác nhận thực hiện';
 } else {
 const cb = dc.onConfirmed;
 close();
 if (typeof cb === 'function') cb();
 }
 };
 }

 /* ========================================================================
 3. TAB 1: DASHBOARD TỔNG QUAN
 ======================================================================== */
 function renderDashboard(stepState) {
 const stats = StepCore.computeGlobalHoursStats(stepState);
 const totalEl = document.getElementById('step-kpi-total-hours');
 const daysEl = document.getElementById('step-kpi-study-days');
 const nextEl = document.getElementById('step-kpi-next-200h');

 if (totalEl) totalEl.textContent = `${stats.totalHours.toFixed(1)} giờ`;
 if (daysEl) daysEl.textContent = `${stats.studyDays} ngày`;
 if (nextEl) nextEl.textContent = `${stats.currentInCycle.toFixed(1)} / 200h`;

 // Active lessons (skip paused & done)
 const activeBox = document.getElementById('step-dash-active-lessons');
 if (activeBox) {
 const progs = StepCore.flattenPrograms(stepState);
 const progMap = Object.fromEntries(progs.map((p) => [p.id, p]));
 const cards = [];

 (stepState.stages || []).forEach((st, idx) => {
 if (StepCore.isStageLocked(stepState, idx)) return;
 const prog = progMap[st.programId] || { name: 'Giáo trình', color: '#002D62' };
 (st.lessons || []).forEach((ls) => {
 if (ls.done || ls.paused) return;
 const tpl = (stepState.config.templates || []).find((t) => t.id === (ls.templateId || stepState.selectedActivity.templateId));
 const totalRows = tpl && Array.isArray(tpl.rows) ? tpl.rows.length : 0;
 const doneRows = (ls.activities || []).filter((a) => a && a.done).length;
 cards.push({
 stageId: st.id,
 stageName: st.name,
 progName: prog.name,
 progColor: prog.color,
 lessonId: ls.id,
 title: ls.title,
 doneRows,
 totalRows
 });
 });
 });

 if (!cards.length) {
 activeBox.innerHTML = '<div style="color:var(--text-muted);font-size:0.86rem;">Chưa có bài học nào đang triển khai (hoặc tất cả đã hoàn thành / đang tạm dừng).</div>';
 } else {
 activeBox.innerHTML = cards.slice(0, 6).map((c) => `
 <div class="dash-active-lesson-card" style="border-left-color:${esc(c.progColor)};">
 <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
 <strong style="color:var(--navy);font-size:0.92rem;">${esc(c.title)}</strong>
 <span class="badge badge-navy">${esc(c.progName)}</span>
 </div>
 <div style="font-size:0.8rem;color:var(--text-muted);">${esc(c.stageName)} • ${c.doneRows}/${c.totalRows} bước</div>
 </div>
 `).join('');
 }
 }

 // Hours chart by curriculum
 const chartBox = document.getElementById('step-dash-hours-chart');
 if (chartBox) {
 const slotMins = Number(stepState.config.slotMinutes) || 25;
 const progs = StepCore.flattenPrograms(stepState);
 const rows = progs
 .map((p) => {
 const info = stats.byProgram[p.id];
 const hrs = info ? (info.goodSlots * slotMins) / 60 : 0;
 return { name: p.name, color: p.color, hrs };
 })
 .filter((r) => r.hrs > 0);

 if (!rows.length) {
 chartBox.innerHTML = '<div style="color:var(--text-muted);font-size:0.86rem;">Chưa có dữ liệu giờ học. Hãy chấm công ở Tab 2 để xem biểu đồ phân bổ.</div>';
 } else {
 const maxHrs = Math.max(...rows.map((r) => r.hrs), 1);
 chartBox.innerHTML = rows.map((r) => {
 const pct = Math.min(100, Math.round((r.hrs / maxHrs) * 100));
 return `
 <div class="dash-chart-item">
 <div class="dash-chart-top">
 <span>${esc(r.name)}</span>
 <span>${r.hrs.toFixed(1)}h</span>
 </div>
 <div class="dash-prog-bar-track">
 <div class="dash-prog-bar-fill" style="width:${pct}%;background:${esc(r.color)};"></div>
 </div>
 </div>
 `;
 }).join('');
 }
 }
 }

 /* ========================================================================
 4. TAB 2: LỊCH CHẤM CÔNG TUẦN
 ======================================================================== */
 function getWeekDates(stepState) {
 const baseMonday = StepCore.getMondayOfWeekISO(stepState.config.startDateISO);
 const startISO = Core.addDaysISO(baseMonday, ui.weekOffset * 7);
 const days = [];
 const labels = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];
 for (let i = 0; i < 7; i++) {
 const iso = Core.addDaysISO(startISO, i);
 days.push({ iso, label: labels[i], vn: Core.formatVNDate(iso).slice(0, 5) });
 }
 return { startISO, endISO: days[6].iso, days };
 }

 function renderWeekly(stepState) {
 const { startISO, endISO, days } = getWeekDates(stepState);
 const weekNum = Math.max(1, Math.floor(Core.diffDaysISO(StepCore.getMondayOfWeekISO(stepState.config.startDateISO), startISO) / 7) + 1);

 const tagEl = document.getElementById('step-week-tag');
 const titleEl = document.getElementById('step-week-range-title');
 if (tagEl) tagEl.textContent = `Tuần ${weekNum}`;
 if (titleEl) titleEl.textContent = `${Core.formatVNDate(startISO)} – ${Core.formatVNDate(endISO)}`;

 const slots = (stepState.config.slots || []).filter((s) => s.enabled !== false);
 const wheres = ['all', ...Array.from(new Set(slots.map((s) => s.where || 'General')))];

 const jumpBar = document.getElementById('step-where-jump-bar');
 if (jumpBar) {
 jumpBar.innerHTML = `<span style="font-size:0.78rem;font-weight:700;color:var(--navy);">Where:</span>` +
 wheres.map((w) => `
 <button type="button" class="where-pill-btn ${ui.activeWhereFilter === w ? 'active' : ''}" data-where-filter="${esc(w)}">
 ${w === 'all' ? 'Tất cả' : esc(w)}
 </button>
 `).join('');
 jumpBar.querySelectorAll('[data-where-filter]').forEach((btn) => {
 btn.onclick = () => {
 ui.activeWhereFilter = btn.getAttribute('data-where-filter');
 renderWeekly(stepState);
 };
 });
 }

 const visibleSlots = ui.activeWhereFilter === 'all'
 ? slots
 : slots.filter((s) => (s.where || 'General') === ui.activeWhereFilter);

 const progs = StepCore.flattenPrograms(stepState);
 const slotMins = Number(stepState.config.slotMinutes) || 25;
 const targetHrs = Number(stepState.config.weeklyTargetHours) || 15;

 let weekGood = 0;
 const weekDaysSet = new Set();

 const thead = document.getElementById('step-sheet-thead');
 const tbody = document.getElementById('step-sheet-tbody');
 if (!thead || !tbody) return;

 thead.innerHTML = `
 <tr>
 <th class="step-sticky-col" style="min-width:126px;padding:8px;">Thứ / Ngày</th>
 ${visibleSlots.map((sl) => `
 <th style="min-width:122px;padding:7px;background:${esc(sl.color || '#DBEAFE')};color:#1A1A1A;">
 <div style="font-size:0.7rem;opacity:0.75;">${esc(sl.where || '')}</div>
 <div style="font-size:0.82rem;font-weight:800;">${esc(sl.name)}</div>
 </th>
 `).join('')}
 <th class="step-sticky-right" style="min-width:86px;padding:8px;">Giờ / Ngày</th>
 </tr>
 `;

 tbody.innerHTML = days.map((d) => {
 let dayGood = 0;
 const cellsHtml = visibleSlots.map((sl) => {
 const key = `${d.iso}__${sl.id}`;
 const entry = stepState.logs[key] || { status: '', programId: '' };
 if (entry.status === 'good') {
 dayGood += 1;
 weekGood += 1;
 weekDaysSet.add(d.iso);
 }
 const stClass = entry.status ? `status-${entry.status}` : '';
 const isSel = ui.selectedCellKey === key;

 return `
 <td style="padding:5px;${isSel ? 'outline:2px solid var(--navy);outline-offset:-2px;' : ''}">
 <button type="button" class="step-cell-compact ${stClass}" data-cell-key="${esc(key)}" title="Click đổi trạng thái (1-4, 0)">
 ${esc(STATUS_LABELS[entry.status || ''])}
 </button>
 ${ui.viewMode === 'full' ? `
 <select class="step-prog-compact" data-cell-prog="${esc(key)}" style="margin-top:4px;">
 <option value="">— Giáo trình —</option>
 ${progs.map((p) => `<option value="${esc(p.id)}" ${entry.programId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
 </select>
 ` : ''}
 </td>
 `;
 }).join('');

 const dayHrs = (dayGood * slotMins) / 60;
 return `
 <tr>
 <td class="step-sticky-col" style="padding:7px;font-weight:700;color:var(--navy);">
 <div>${d.label}</div>
 <div style="font-size:0.75rem;color:var(--text-muted);">${d.vn}</div>
 </td>
 ${cellsHtml}
 <td class="step-sticky-right" style="padding:7px;font-weight:800;color:var(--navy);">${dayHrs.toFixed(1)}h</td>
 </tr>
 `;
 }).join('');

 const weekHrs = (weekGood * slotMins) / 60;
 const pct = Math.min(100, Math.round((weekHrs / Math.max(targetHrs, 0.1)) * 100));
 const statsLine = document.getElementById('step-week-stats-line');
 const barEl = document.getElementById('step-week-progress-bar');
 if (statsLine) statsLine.textContent = `Tuần này: ${weekHrs.toFixed(1)} / ${targetHrs.toFixed(1)} giờ • ${weekDaysSet.size} ngày học`;
 if (barEl) barEl.style.width = `${pct}%`;

 tbody.querySelectorAll('[data-cell-key]').forEach((btn) => {
 btn.onclick = () => {
 const key = btn.getAttribute('data-cell-key');
 ui.selectedCellKey = key;
 const cur = stepState.logs[key] || { status: '', programId: '' };
 const idx = STATUS_CYCLE.indexOf(cur.status || '');
 const nextStatus = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
 stepState.logs[key] = Object.assign({}, cur, { status: nextStatus });
 StepCore.saveStepState(stepState);
 renderWeekly(stepState);
 renderDashboard(stepState);
 renderCurriculumStats(stepState);
 };
 });

 tbody.querySelectorAll('[data-cell-prog]').forEach((sel) => {
 sel.onchange = () => {
 const key = sel.getAttribute('data-cell-prog');
 ui.selectedCellKey = key;
 const cur = stepState.logs[key] || { status: '', programId: '' };
 stepState.logs[key] = Object.assign({}, cur, { programId: sel.value });
 StepCore.saveStepState(stepState);
 renderDashboard(stepState);
 renderCurriculumStats(stepState);
 };
 });
 }

 /* ========================================================================
 5. TAB 3: LỘ TRÌNH GIÁO TRÌNH + CHI TIẾT HOẠT ĐỘNG BÀI HỌC
 ======================================================================== */
 function renderCurriculumStats(stepState) {
 const tbody = document.getElementById('step-curriculum-stats-tbody');
 if (!tbody) return;
 const stats = StepCore.computeGlobalHoursStats(stepState);
 const slotMins = Number(stepState.config.slotMinutes) || 25;
 const progs = StepCore.flattenPrograms(stepState);

 if (!progs.length) {
 tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">Chưa có giáo trình.</td></tr>';
 return;
 }

 tbody.innerHTML = progs.map((p) => {
 const info = stats.byProgram[p.id] || { goodSlots: 0, days: new Set() };
 const hrs = (info.goodSlots * slotMins) / 60;
 return `
 <tr>
 <td>${esc(p.groupName)}</td>
 <td><strong style="color:${esc(p.color)};">${esc(p.name)}</strong></td>
 <td>${hrs.toFixed(1)}h</td>
 <td>${info.days.size}</td>
 <td>${info.goodSlots}</td>
 </tr>
 `;
 }).join('');
 }

 function renderStagesAndActivities(stepState) {
 const groups = stepState.config.programGroups || [];
 const tabsBar = document.getElementById('step-parent-tabs-bar');
 const filterPills = document.getElementById('step-lesson-filter-pills');
 const filterSummary = document.getElementById('step-lesson-filter-summary');
 const container = document.getElementById('step-stages-container');
 if (!tabsBar || !container) return;

 const activeTab = stepState.activeParentTab || 'all';
 tabsBar.innerHTML = [
 `<button type="button" class="parent-tab-btn ${activeTab === 'all' ? 'active' : ''}" data-ptab="all">Tất cả <span class="ptab-count">${stepState.stages.length}</span></button>`,
 ...groups.map((g) => {
 const cnt = stepState.stages.filter((s) => s.groupId === g.id).length;
 return `<button type="button" class="parent-tab-btn ${activeTab === g.id ? 'active' : ''}" data-ptab="${esc(g.id)}">${esc(g.name)} <span class="ptab-count">${cnt}</span></button>`;
 })
 ].join('');

 tabsBar.querySelectorAll('[data-ptab]').forEach((btn) => {
 btn.onclick = () => {
 stepState.activeParentTab = btn.getAttribute('data-ptab');
 StepCore.saveStepState(stepState, true);
 renderStagesAndActivities(stepState);
 };
 });

 const curFilter = stepState.lessonFilter || 'all';
 if (filterPills) {
 filterPills.innerHTML = [
 { id: 'all', label: 'Tất cả' },
 { id: 'active', label: '▶ Đang học' },
 { id: 'paused', label: '⏸ Tạm dừng' }
 ].map((f) => `<button type="button" class="lesson-filter-btn ${curFilter === f.id ? 'active' : ''}" data-lfilter="${f.id}">${f.label}</button>`).join('');

 filterPills.querySelectorAll('[data-lfilter]').forEach((btn) => {
 btn.onclick = () => {
 stepState.lessonFilter = btn.getAttribute('data-lfilter');
 StepCore.saveStepState(stepState, true);
 renderStagesAndActivities(stepState);
 };
 });
 }

 const visibleStages = stepState.stages
 .map((st, idx) => ({ stage: st, idx }))
 .filter(({ stage }) => activeTab === 'all' || stage.groupId === activeTab);

 let totalShown = 0;
 let pausedShown = 0;

 if (!visibleStages.length) {
 container.innerHTML = '<div class="card" style="text-align:center;color:var(--text-muted);padding:18px;">Chưa có giai đoạn nào. Bấm <b>➕ Thêm giai đoạn</b> để bắt đầu.</div>';
 } else {
 container.innerHTML = visibleStages.map(({ stage, idx }) => {
 const locked = StepCore.isStageLocked(stepState, idx);
 const stStats = StepCore.computeStageStats(stage);
 const isCollapsed = ui.collapsedStages.has(stage.id);

 const lessonsFiltered = (stage.lessons || []).filter((ls) => {
 if (curFilter === 'active') return !ls.done && !ls.paused;
 if (curFilter === 'paused') return Boolean(ls.paused);
 return true;
 });

 totalShown += lessonsFiltered.length;
 pausedShown += stStats.paused;

 return `
 <div class="cfg-accordion-card ${isCollapsed ? 'is-collapsed' : ''} ${locked ? 'stage-locked-box' : ''}" style="margin-bottom:10px;">
 <div class="cfg-accordion-header" data-stage-toggle="${esc(stage.id)}">
 <div class="cfg-accordion-title-wrap">
 <span class="cfg-accordion-chevron">${isCollapsed ? '▸' : '▾'}</span>
 <strong style="color:var(--navy);">${esc(stage.name)}</strong>
 ${locked ? '<span class="badge badge-warn">🔒 Khóa tuần tự</span>' : `<span class="badge badge-ok">${stStats.pct}%</span>`}
 <span style="font-size:0.78rem;color:var(--text-muted);">${stStats.done}/${stStats.total} xong • ${stStats.paused} tạm dừng</span>
 </div>
 <div style="display:flex;gap:6px;" onclick="event.stopPropagation()">
 <button type="button" class="btn btn-xs btn-danger" data-del-stage="${esc(stage.id)}">🗑</button>
 </div>
 </div>
 <div class="cfg-accordion-body">
 ${stage.goal ? `<div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:8px;">Mục tiêu: ${esc(stage.goal)}</div>` : ''}
 ${locked ? `<div style="font-size:0.82rem;color:#92400E;margin-bottom:8px;">⚠️ Giai đoạn này đang bị khóa theo nguyên tắc tuần tự. Hoàn thành 100% bài ở giai đoạn trước để mở khóa.</div>` : ''}
 <div style="display:flex;flex-direction:column;gap:6px;">
 ${lessonsFiltered.map((ls) => `
 <div class="lesson-paused-row" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 10px;border:1px solid var(--border-light);border-radius:6px;background:${ls.paused ? '#F1F5F9' : '#fff'};opacity:${ls.paused ? '0.85' : '1'};">
 <label style="display:flex;align-items:center;gap:8px;cursor:${locked ? 'not-allowed' : 'pointer'};flex:1;">
 <input type="checkbox" data-ls-done="${esc(stage.id)}::${esc(ls.id)}" ${ls.done ? 'checked' : ''} ${locked ? 'disabled' : ''} />
 <span style="font-weight:700;${ls.done ? 'text-decoration:line-through;color:var(--text-muted);' : 'color:var(--navy);'}">${esc(ls.title)}</span>
 ${ls.paused ? '<span class="badge badge-warn">⏸ Tạm dừng</span>' : ''}
 </label>
 <div style="display:flex;gap:6px;">
 <button type="button" class="btn btn-xs btn-subtle" data-ls-pause="${esc(stage.id)}::${esc(ls.id)}">${ls.paused ? '▶ Tiếp tục' : '⏸ Tạm dừng'}</button>
 <button type="button" class="btn btn-xs btn-outline" data-ls-open-act="${esc(stage.id)}::${esc(ls.id)}">📝 Hoạt động</button>
 </div>
 </div>
 `).join('')}
 </div>
 </div>
 </div>
 `;
 }).join('');
 }

 if (filterSummary) {
 filterSummary.textContent = `Hiển thị ${totalShown} bài (${pausedShown} tạm dừng ở các giai đoạn đang xem)`;
 }

 container.querySelectorAll('[data-stage-toggle]').forEach((hdr) => {
 hdr.onclick = () => {
 const id = hdr.getAttribute('data-stage-toggle');
 if (ui.collapsedStages.has(id)) ui.collapsedStages.delete(id);
 else ui.collapsedStages.add(id);
 renderStagesAndActivities(stepState);
 };
 });

 container.querySelectorAll('[data-del-stage]').forEach((btn) => {
 btn.onclick = () => {
 const stageId = btn.getAttribute('data-del-stage');
 const st = stepState.stages.find((s) => s.id === stageId);
 openDoubleConfirm(
 '🗑 Xóa Giai Đoạn',
 `Bạn sắp xóa giai đoạn <b>${esc(st ? st.name : '')}</b> cùng toàn bộ bài học bên trong.`,
 `Xác nhận lần cuối: Xóa vĩnh viễn giai đoạn <b>${esc(st ? st.name : '')}</b>?`,
 () => {
 stepState.stages = stepState.stages.filter((s) => s.id !== stageId);
 StepCore.saveStepState(stepState);
 renderAll();
 Core.showToast('Đã xóa giai đoạn.');
 }
 );
 };
 });

 container.querySelectorAll('[data-ls-done]').forEach((chk) => {
 chk.onchange = () => {
 const [stId, lsId] = chk.getAttribute('data-ls-done').split('::');
 const st = stepState.stages.find((s) => s.id === stId);
 const ls = st && st.lessons.find((l) => l.id === lsId);
 if (!ls) return;
 ls.done = chk.checked;
 StepCore.saveStepState(stepState);
 renderAll();
 };
 });

 container.querySelectorAll('[data-ls-pause]').forEach((btn) => {
 btn.onclick = () => {
 const [stId, lsId] = btn.getAttribute('data-ls-pause').split('::');
 const st = stepState.stages.find((s) => s.id === stId);
 const ls = st && st.lessons.find((l) => l.id === lsId);
 if (!ls) return;
 ls.paused = !ls.paused;
 StepCore.saveStepState(stepState);
 renderAll();
 Core.showToast(ls.paused ? `Đã tạm dừng "${ls.title}".` : `Đã tiếp tục "${ls.title}".`);
 };
 });

 container.querySelectorAll('[data-ls-open-act]').forEach((btn) => {
 btn.onclick = () => {
 const [stId, lsId] = btn.getAttribute('data-ls-open-act').split('::');
 const st = stepState.stages.find((s) => s.id === stId);
 const ls = st && st.lessons.find((l) => l.id === lsId);
 if (!st || !ls) return;
 stepState.selectedActivity.groupId = st.groupId;
 stepState.selectedActivity.programId = st.programId;
 stepState.selectedActivity.lessonId = ls.id;
 StepCore.saveStepState(stepState, true);
 renderActivityPanel(stepState);
 document.getElementById('step-activity-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
 };
 });

 renderActivityPanel(stepState);
 }

 function renderActivityPanel(stepState) {
 const pSel = document.getElementById('step-act-parent-sel');
 const progSel = document.getElementById('step-act-program-sel');
 const lSel = document.getElementById('step-act-lesson-sel');
 const tSel = document.getElementById('step-act-template-sel');
 const badge = document.getElementById('step-act-active-tpl-badge');
 const syncBadge = document.getElementById('step-act-sync-badge');
 const thead = document.getElementById('step-act-thead');
 const tbody = document.getElementById('step-act-tbody');
 if (!pSel || !progSel || !lSel || !tSel || !thead || !tbody) return;

 const groups = stepState.config.programGroups || [];
 const sel = stepState.selectedActivity;

 pSel.innerHTML = `<option value="">-- Chọn bộ lớn --</option>` +
 groups.map((g) => `<option value="${esc(g.id)}" ${sel.groupId === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('');

 const curGroup = groups.find((g) => g.id === sel.groupId) || groups[0];
 const progs = curGroup ? (curGroup.programs || []) : [];
 progSel.innerHTML = `<option value="">-- Chọn giáo trình --</option>` +
 progs.map((p) => `<option value="${esc(p.id)}" ${sel.programId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('');

 const matchingLessons = [];
 stepState.stages.forEach((st) => {
 if (sel.programId && st.programId !== sel.programId) return;
 (st.lessons || []).forEach((ls) => matchingLessons.push({ stage: st, lesson: ls }));
 });

 lSel.innerHTML = `<option value="">-- Chọn bài học --</option>` +
 matchingLessons.map(({ stage, lesson }) => `<option value="${esc(lesson.id)}" ${sel.lessonId === lesson.id ? 'selected' : ''}>${esc(stage.name)} — ${esc(lesson.title)}</option>`).join('');

 const templates = stepState.config.templates || [];
 tSel.innerHTML = templates.map((t) => `<option value="${esc(t.id)}" ${sel.templateId === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('');

 const activeTpl = templates.find((t) => t.id === sel.templateId) || templates[0];
 if (badge) badge.textContent = `Template: ${activeTpl ? activeTpl.name : '—'}`;

 const found = matchingLessons.find((x) => x.lesson.id === sel.lessonId);
 if (!found) {
 if (syncBadge) syncBadge.textContent = 'Chưa chọn bài';
 thead.innerHTML = '';
 tbody.innerHTML = '<tr><td style="text-align:center;color:var(--text-muted);padding:14px;">Chọn bài học ở trên (hoặc bấm <b>📝 Hoạt động</b> ở danh sách bài) để xem và chỉnh sửa lộ trình.</td></tr>';
 return;
 }

 const lesson = found.lesson;
 if (syncBadge) syncBadge.textContent = `Đang mở: ${lesson.title}`;

 if (!Array.isArray(lesson.activities) || !lesson.activities.length) {
 const cols = activeTpl ? activeTpl.columns : [{ key: 'step', label: 'Bước' }];
 lesson.activities = (activeTpl && activeTpl.rows ? activeTpl.rows : [{ step: 'Bước 1' }]).map((r) => {
 const obj = { done: false };
 cols.forEach((c) => { obj[c.key] = r[c.key] || ''; });
 return obj;
 });
 }

 const cols = activeTpl && Array.isArray(activeTpl.columns) && activeTpl.columns.length
 ? activeTpl.columns
 : [{ key: 'step', label: 'Bước / Hoạt động' }];

 thead.innerHTML = `
 <tr>
 <th class="act-sticky-1">#</th>
 <th class="act-sticky-2">Xong</th>
 ${cols.map((c) => `<th>${esc(c.label)}</th>`).join('')}
 <th style="width:52px;">Xóa</th>
 </tr>
 `;

 tbody.innerHTML = lesson.activities.map((row, rIdx) => `
 <tr class="${row.done ? 'act-row-done' : 'act-row-draft'}">
 <td class="act-sticky-1">${rIdx + 1}</td>
 <td class="act-sticky-2" style="text-align:center;">
 <input type="checkbox" data-act-done="${rIdx}" ${row.done ? 'checked' : ''} />
 </td>
 ${cols.map((c) => `
 <td>
 <input type="text" data-act-row="${rIdx}" data-act-col="${esc(c.key)}" value="${esc(row[c.key] || '')}" />
 </td>
 `).join('')}
 <td style="text-align:center;">
 <button type="button" class="btn btn-xs btn-danger" data-act-del="${rIdx}">✖</button>
 </td>
 </tr>
 `).join('');

 const total = lesson.activities.length;
 const done = lesson.activities.filter((r) => Boolean(r.done)).length;
 const left = total - done;
 const pct = total > 0 ? Math.round((done / total) * 100) : 0;

 document.getElementById('step-act-sum-total').textContent = String(total);
 document.getElementById('step-act-sum-done').textContent = String(done);
 document.getElementById('step-act-sum-left').textContent = String(left);
 document.getElementById('step-act-progress-text').textContent = `Tiến độ: ${done} / ${total} bước (${pct}%)`;
 document.getElementById('step-act-progress-bar').style.width = `${pct}%`;

 tbody.querySelectorAll('[data-act-done]').forEach((chk) => {
 chk.onchange = () => {
 const idx = Number(chk.getAttribute('data-act-done'));
 lesson.activities[idx].done = chk.checked;
 StepCore.saveStepState(stepState);
 renderActivityPanel(stepState);
 };
 });

 tbody.querySelectorAll('[data-act-row]').forEach((inp) => {
 inp.onchange = () => {
 const idx = Number(inp.getAttribute('data-act-row'));
 const col = inp.getAttribute('data-act-col');
 lesson.activities[idx][col] = inp.value;
 StepCore.saveStepState(stepState);
 };
 });

 tbody.querySelectorAll('[data-act-del]').forEach((btn) => {
 btn.onclick = () => {
 const idx = Number(btn.getAttribute('data-act-del'));
 lesson.activities.splice(idx, 1);
 StepCore.saveStepState(stepState);
 renderActivityPanel(stepState);
 };
 });
 }

 /* ========================================================================
 6. BIND EVENTS & RENDER ALL
 ======================================================================== */
 function renderAll() {
 const stepState = StepCore.ensureStepState();
 renderDashboard(stepState);
 renderWeekly(stepState);
 renderCurriculumStats(stepState);
 renderStagesAndActivities(stepState);
 if (window.EP_StepExtra && typeof window.EP_StepExtra.renderSettings === 'function') {
 window.EP_StepExtra.renderSettings(stepState);
 }
 }

 function bindEvents() {
 bindSectionAccordions();
 bindDoubleConfirmModal();

 document.querySelectorAll('[data-step-tab]').forEach((btn) => {
 btn.onclick = () => switchTab(btn.getAttribute('data-step-tab'));
 });

 document.getElementById('btn-dash-goto-activity')?.addEventListener('click', () => {
 switchTab('curriculum');
 document.getElementById('step-activity-panel')?.scrollIntoView({ behavior: 'smooth' });
 });

 document.getElementById('btn-step-prev-week')?.addEventListener('click', () => { ui.weekOffset -= 1; renderAll(); });
 document.getElementById('btn-step-next-week')?.addEventListener('click', () => { ui.weekOffset += 1; renderAll(); });
 document.getElementById('btn-step-curr-week')?.addEventListener('click', () => { ui.weekOffset = 0; renderAll(); });

 document.getElementById('btn-step-scroll-start')?.addEventListener('click', () => {
 const box = document.getElementById('step-sheet-scroll-box');
 if (box) box.scrollLeft = 0;
 });
 document.getElementById('btn-step-scroll-end')?.addEventListener('click', () => {
 const box = document.getElementById('step-sheet-scroll-box');
 if (box) box.scrollLeft = box.scrollWidth;
 });
 document.getElementById('btn-step-toggle-view-mode')?.addEventListener('click', (e) => {
 ui.viewMode = ui.viewMode === 'full' ? 'compact' : 'full';
 e.currentTarget.textContent = ui.viewMode === 'full' ? '🧩 Chế độ: Bảng đầy đủ' : '🧩 Chế độ: Gọn';
 renderAll();
 });
 document.getElementById('btn-step-toggle-wide')?.addEventListener('click', () => {
 ui.wideGrid = !ui.wideGrid;
 const box = document.getElementById('step-sheet-scroll-box');
 if (box) box.style.maxHeight = ui.wideGrid ? 'none' : '540px';
 });

 // Keyboard shortcuts 1/2/3/4/0 on selected cell
 document.addEventListener('keydown', (e) => {
 if (ui.activeTab !== 'weekly' || !ui.selectedCellKey) return;
 if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
 const map = { '1': 'good', '2': 'inprocess', '3': 'bad', '4': 'ignore', '0': '' };
 if (!(e.key in map)) return;
 const stepState = StepCore.ensureStepState();
 const cur = stepState.logs[ui.selectedCellKey] || { status: '', programId: '' };
 stepState.logs[ui.selectedCellKey] = Object.assign({}, cur, { status: map[e.key] });
 StepCore.saveStepState(stepState);
 renderAll();
 });

 // Stage collapse/expand all
 document.getElementById('btn-step-collapse-all-stages')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 stepState.stages.forEach((s) => ui.collapsedStages.add(s.id));
 renderStagesAndActivities(stepState);
 });
 document.getElementById('btn-step-expand-all-stages')?.addEventListener('click', () => {
 ui.collapsedStages.clear();
 renderStagesAndActivities(StepCore.ensureStepState());
 });

 // Add stage modal
 const stageModal = document.getElementById('modal-step-add-stage');
 document.getElementById('btn-step-open-add-stage')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 const sel = document.getElementById('step-stage-program');
 const progs = StepCore.flattenPrograms(stepState);
 if (sel) {
 sel.innerHTML = progs.map((p) => `<option value="${esc(p.groupId)}::${esc(p.id)}">${esc(p.groupName)} — ${esc(p.name)}</option>`).join('');
 }
 stageModal?.classList.add('open');
 });
 const closeStageModal = () => stageModal?.classList.remove('open');
 document.getElementById('btn-close-stage-x')?.addEventListener('click', closeStageModal);
 document.getElementById('btn-close-stage-cancel')?.addEventListener('click', closeStageModal);
 document.getElementById('btn-save-new-stage')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 const [groupId, programId] = (document.getElementById('step-stage-program')?.value || '::').split('::');
 const name = (document.getElementById('step-stage-name')?.value || '').trim() || `Giai đoạn ${stepState.stages.length + 1}`;
 const goal = (document.getElementById('step-stage-goal')?.value || '').trim();
 const customText = (document.getElementById('step-stage-custom-list')?.value || '').trim();
 const prefix = (document.getElementById('step-stage-prefix')?.value || 'Session').trim();
 const count = Math.max(1, Math.min(200, Number(document.getElementById('step-stage-count')?.value) || 10));

 const titles = customText
 ? customText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
 : Array.from({ length: count }, (_, i) => `${prefix} ${i + 1}`);

 stepState.stages.push({
 id: uid('stage'),
 groupId: groupId || '',
 programId: programId || '',
 name,
 goal,
 lessons: titles.map((t) => ({
 id: uid('ls'),
 title: t,
 paused: false,
 done: false,
 templateId: stepState.selectedActivity.templateId || 'tpl_ee_standard',
 activities: []
 }))
 });

 StepCore.saveStepState(stepState);
 closeStageModal();
 renderAll();
 Core.showToast(`Đã tạo "${name}" với ${titles.length} bài.`);
 });

 // Activity panel controls
 document.getElementById('step-act-parent-sel')?.addEventListener('change', (e) => {
 const stepState = StepCore.ensureStepState();
 stepState.selectedActivity.groupId = e.target.value;
 stepState.selectedActivity.programId = '';
 stepState.selectedActivity.lessonId = '';
 StepCore.saveStepState(stepState, true);
 renderActivityPanel(stepState);
 });
 document.getElementById('step-act-program-sel')?.addEventListener('change', (e) => {
 const stepState = StepCore.ensureStepState();
 stepState.selectedActivity.programId = e.target.value;
 stepState.selectedActivity.lessonId = '';
 StepCore.saveStepState(stepState, true);
 renderActivityPanel(stepState);
 });
 document.getElementById('step-act-lesson-sel')?.addEventListener('change', (e) => {
 const stepState = StepCore.ensureStepState();
 stepState.selectedActivity.lessonId = e.target.value;
 StepCore.saveStepState(stepState, true);
 renderActivityPanel(stepState);
 });
 document.getElementById('btn-act-apply-template')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 const tplId = document.getElementById('step-act-template-sel')?.value;
 const tpl = (stepState.config.templates || []).find((t) => t.id === tplId);
 const lsId = stepState.selectedActivity.lessonId;
 if (!tpl || !lsId) return Core.showToast('Hãy chọn bài học và Master Template trước.');
 stepState.selectedActivity.templateId = tplId;
 stepState.stages.forEach((st) => {
 const ls = st.lessons.find((l) => l.id === lsId);
 if (ls) {
 ls.templateId = tplId;
 ls.activities = (tpl.rows || []).map((r) => Object.assign({ done: false }, r));
 }
 });
 StepCore.saveStepState(stepState);
 renderActivityPanel(stepState);
 Core.showToast(`Đã áp dụng template "${tpl.name}".`);
 });
 document.getElementById('btn-act-add-row')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 const lsId = stepState.selectedActivity.lessonId;
 if (!lsId) return;
 stepState.stages.forEach((st) => {
 const ls = st.lessons.find((l) => l.id === lsId);
 if (ls) ls.activities.push({ done: false, step: `Bước ${ls.activities.length + 1}`, target: '', note: '' });
 });
 StepCore.saveStepState(stepState);
 renderActivityPanel(stepState);
 });
 document.getElementById('btn-act-quick-complete')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 const lsId = stepState.selectedActivity.lessonId;
 if (!lsId) return;
 stepState.stages.forEach((st) => {
 const ls = st.lessons.find((l) => l.id === lsId);
 if (ls) {
 ls.activities.forEach((a) => { a.done = true; });
 ls.done = true;
 }
 });
 StepCore.saveStepState(stepState);
 renderAll();
 Core.showToast('Đã đánh dấu hoàn thành nhanh bài học.');
 });
 document.getElementById('btn-act-reset-lesson')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 const lsId = stepState.selectedActivity.lessonId;
 if (!lsId) return;
 openDoubleConfirm(
 '↺ Xóa bảng hoạt động bài này',
 'Bạn có chắc muốn xóa toàn bộ dòng hoạt động của bài đang mở?',
 'Xác nhận lần 2: Xóa sạch bảng hoạt động của bài này?',
 () => {
 stepState.stages.forEach((st) => {
 const ls = st.lessons.find((l) => l.id === lsId);
 if (ls) ls.activities = [];
 });
 StepCore.saveStepState(stepState);
 renderActivityPanel(stepState);
 }
 );
 });

 // Guide modal
 const guideModal = document.getElementById('modal-step-guide');
 document.getElementById('btn-step-guide')?.addEventListener('click', () => guideModal?.classList.add('open'));
 document.getElementById('btn-close-step-guide-x')?.addEventListener('click', () => guideModal?.classList.remove('open'));
 document.getElementById('btn-close-step-guide-ok')?.addEventListener('click', () => guideModal?.classList.remove('open'));

 window.addEventListener('ep-db-updated', renderAll);
 }

 window.EP_StepMain = { renderAll, switchTab, openDoubleConfirm };

 bindEvents();
 renderAll();
})();
