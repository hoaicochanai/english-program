/* ==========================================================================
 STEP TRACKER V6.3 [BETA MIRROR] - MAIN CONTROLLER (DASHBOARD, CLASSIC WEEK, ROADMAP)
 ========================================================================== */

(function () {
 'use strict';

 const Core = window.EP_Core;
 const StepCore = window.EP_StepCore;
 if (!Core || !StepCore) return;

 const STATUS_OPTIONS = [
 { value: '', label: '-' },
 { value: 'good', label: 'Good' },
 { value: 'progress', label: 'In-process' },
 { value: 'bad', label: 'Bad' },
 { value: 'ignore', label: 'Ignore' }
 ];

 const ui = {
 activeTab: 'dashboard',
 weekOffset: 0,
 focusedCell: null,
 groupFilter: 'ALL',
 statusFilter: 'ALL',
 collapsedStages: new Set(),
 selectedStageId: null,
 selectedLessonId: null,
 pendingStageId: null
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

 function statusClass(val) {
 if (val === 'good') return 'status-good';
 if (val === 'progress' || val === 'inprocess') return 'status-progress';
 if (val === 'bad') return 'status-bad';
 if (val === 'ignore') return 'status-ignore';
 return '';
 }

 function openDoubleConfirm(title, firstHtml, secondText, onConfirmed) {
 const modal = document.getElementById('step-confirm-modal');
 const titleEl = document.getElementById('confirm-modal-title');
 const bodyEl = document.getElementById('confirm-modal-body');
 const okBtn = document.getElementById('confirm-modal-ok');
 const cancelBtn = document.getElementById('confirm-modal-cancel');
 if (!modal || !titleEl || !bodyEl || !okBtn || !cancelBtn) return;

 let step = 1;
 titleEl.textContent = title;
 bodyEl.innerHTML = firstHtml;
 okBtn.textContent = 'Tiếp tục xác nhận';
 modal.classList.add('open');

 const cleanup = () => {
 modal.classList.remove('open');
 okBtn.onclick = null;
 cancelBtn.onclick = null;
 };

 cancelBtn.onclick = cleanup;
 okBtn.onclick = () => {
 if (step === 1) {
 step = 2;
 bodyEl.innerHTML = `<div style="color:#991B1B;font-weight:700;">${esc(secondText)}</div>`;
 okBtn.textContent = 'Xác nhận lần 2';
 return;
 }
 cleanup();
 if (typeof onConfirmed === 'function') onConfirmed();
 };
 }

 function setTab(tabName) {
 const valid = ['dashboard', 'week', 'roadmap', 'settings'];
 ui.activeTab = valid.includes(tabName) ? tabName : 'dashboard';

 document.querySelectorAll('[data-step-tab]').forEach((btn) => {
 const isAct = btn.getAttribute('data-step-tab') === ui.activeTab;
 btn.classList.toggle('active', isAct);
 });
 document.querySelectorAll('.step-pane').forEach((pane) => {
 pane.style.display = pane.id === `step-pane-${ui.activeTab}` ? '' : 'none';
 });

 const stepState = StepCore.ensureStepState();
 if (ui.activeTab === 'settings' && window.EP_StepExtra) {
 window.EP_StepExtra.renderSettings(stepState);
 }
 }

 function renderDashboard(stepState) {
 const stats = StepCore.computeStats(stepState);
 const totalHoursEl = document.getElementById('kpi-total-hours');
 const totalDaysEl = document.getElementById('kpi-total-days');
 const milestoneEl = document.getElementById('kpi-milestone');

 if (totalHoursEl) totalHoursEl.textContent = `${stats.totalHours.toFixed(1)} giờ`;
 if (totalDaysEl) totalDaysEl.textContent = `${stats.totalDays} ngày`;
 if (milestoneEl) milestoneEl.textContent = `${stats.totalHours.toFixed(1)} / 200h`;

 const activeWrap = document.getElementById('dash-active-lessons');
 if (activeWrap) {
 const activeItems = [];
 (stepState.stages || []).forEach((st) => {
 (st.lessons || []).forEach((ls) => {
 if (ls.status !== 'paused' && !ls.paused) {
 activeItems.push({ stage: st, lesson: ls });
 }
 });
 });
 if (!activeItems.length) {
 activeWrap.innerHTML = '<div style="color:var(--text-muted);font-size:0.86rem;">Chưa có bài học đang triển khai.</div>';
 } else {
 activeWrap.innerHTML = activeItems.slice(0, 8).map(({ stage, lesson }) => {
 const rows = lesson.activityRows || lesson.activities || [];
 const done = rows.filter((r) => r.done).length;
 return `
 <div class="dash-lesson-item">
 <div>
 <div style="font-weight:700;color:var(--navy);">${esc(lesson.title)}</div>
 <div style="font-size:0.78rem;color:var(--text-muted);">${esc(stage.title || stage.name || '')} • ${done}/${rows.length} bước</div>
 </div>
 <span class="badge-locked" style="background:#EFF6FF;color:#1D4ED8;">${esc(lesson.programName || 'Giáo trình')}</span>
 </div>
 `;
 }).join('');
 }
 }

 const barsWrap = document.getElementById('dash-program-bars');
 if (barsWrap) {
 const entries = Object.values(stats.byProgram || {});
 const maxH = Math.max(0.5, ...entries.map((e) => e.hours || 0));
 if (!entries.length) {
 barsWrap.innerHTML = '<div style="color:var(--text-muted);font-size:0.86rem;">Chưa có dữ liệu giờ học.</div>';
 } else {
 barsWrap.innerHTML = entries.map((e) => {
 const pct = Math.min(100, Math.round(((e.hours || 0) / maxH) * 100));
 return `
 <div style="margin-bottom:10px;">
 <div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:700;color:var(--navy);">
 <span>${esc(e.programName)}</span>
 <span>${(e.hours || 0).toFixed(1)}h</span>
 </div>
 <div class="bar-track">
 <div class="bar-fill" style="width:${pct}%;background:${esc(e.color || '#3F7D6A')};"></div>
 </div>
 </div>
 `;
 }).join('');
 }
 }
 }

 function renderClassicWeek(stepState) {
 const table = document.getElementById('step-week-grid');
 if (!table) return;

 const baseMonday = StepCore.getMondayOfWeekISO(stepState.config.startDateISO);
 const weekMonday = Core.addDaysISO(baseMonday, ui.weekOffset * 7);
 const weekNum = Math.max(1, Math.floor(ui.weekOffset) + 1);
 const days = Array.from({ length: 7 }, (_, i) => Core.addDaysISO(weekMonday, i));
 const slots = (stepState.config.slots || []).filter((s) => s.enabled !== false);
 const slotMins = Number(stepState.config.slotMinutes) || 25;
 const targetH = Number(stepState.config.weeklyTargetHours) || 15;

 const dayNames = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];
 const flatPrograms = StepCore.flattenPrograms(stepState);

 const weekLogs = Object.assign({}, stepState.logs || {}, stepState.weekLogs || {});
 let weekGoodSlots = 0;
 const weekActiveDays = new Set();

 const theadHtml = `
 <thead>
 <tr>
 <th style="width:92px;">Thứ / Ngày</th>
 ${slots.map((sl) => `
 <th class="slot-head" style="background:${esc(sl.color || '#E2E8F0')};">
 <div style="font-size:0.72rem;opacity:0.85;">${esc(sl.where || '')}</div>
 <div>${esc(sl.name || 'Slot')}</div>
 </th>
 `).join('')}
 <th style="width:76px;">Giờ / Ngày</th>
 </tr>
 </thead>
 `;

 const tbodyRows = days.map((iso, dIdx) => {
 let dayGood = 0;
 const cellsHtml = slots.map((sl, sIdx) => {
 const key = `${iso}__${sl.id}`;
 const entry = weekLogs[key] || { status: '', programId: '' };
 const normStatus = entry.status === 'inprocess' ? 'progress' : entry.status;
 if (normStatus === 'good') {
 dayGood += 1;
 weekGoodSlots += 1;
 weekActiveDays.add(iso);
 }
 const isFocused = ui.focusedCell && ui.focusedCell.dayIdx === dIdx && ui.focusedCell.slotIdx === sIdx;

 return `
 <td>
 <div class="slot-cell-box">
 <select
 class="${statusClass(normStatus)} ${isFocused ? 'is-focused' : ''}"
 data-wk-status="${dIdx}::${sIdx}::${esc(key)}"
 >
 ${STATUS_OPTIONS.map((opt) => `<option value="${opt.value}" ${normStatus === opt.value ? 'selected' : ''}>${opt.label}</option>`).join('')}
 </select>
 <select data-wk-prog="${esc(key)}">
 <option value="">- Giáo trình -</option>
 ${flatPrograms.map((p) => `<option value="${esc(p.id)}" ${entry.programId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
 </select>
 </div>
 </td>
 `;
 }).join('');

 const dayHours = (dayGood * slotMins) / 60;
 const parts = iso.split('-');
 const shortDM = `${parts[2]}/${parts[1]}`;

 return `
 <tr>
 <td class="day-cell">${dayNames[dIdx]}<span class="day-sub">${shortDM}</span></td>
 ${cellsHtml}
 <td style="text-align:center;font-weight:700;color:var(--navy);">${dayHours.toFixed(1)}h</td>
 </tr>
 `;
 }).join('');

 table.innerHTML = `${theadHtml}<tbody>${tbodyRows}</tbody>`;

 const weekHours = (weekGoodSlots * slotMins) / 60;
 const lbl = document.getElementById('week-label');
 const sum = document.getElementById('week-summary-line');
 if (lbl) lbl.textContent = `Tuần ${weekNum} • ${Core.formatVNDate(weekMonday)} – ${Core.formatVNDate(days[6])}`;
 if (sum) sum.textContent = `Tuần này: ${weekHours.toFixed(1)} / ${targetH.toFixed(1)} giờ • ${weekActiveDays.size} ngày học`;

 table.querySelectorAll('[data-wk-status]').forEach((sel) => {
 sel.onfocus = () => {
 const [dStr, sStr] = sel.getAttribute('data-wk-status').split('::');
 ui.focusedCell = { dayIdx: Number(dStr), slotIdx: Number(sStr) };
 };
 sel.onchange = () => {
 const [, , key] = sel.getAttribute('data-wk-status').split('::');
 stepState.weekLogs = stepState.weekLogs || {};
 const prev = stepState.weekLogs[key] || { status: '', programId: '' };
 prev.status = sel.value;
 stepState.weekLogs[key] = prev;
 StepCore.saveStepState(stepState);
 renderAll();
 };
 });

 table.querySelectorAll('[data-wk-prog]').forEach((sel) => {
 sel.onchange = () => {
 const key = sel.getAttribute('data-wk-prog');
 stepState.weekLogs = stepState.weekLogs || {};
 const prev = stepState.weekLogs[key] || { status: '', programId: '' };
 prev.programId = sel.value;
 stepState.weekLogs[key] = prev;
 StepCore.saveStepState(stepState);
 renderAll();
 };
 });
 }

 function renderRoadmapStats(stepState) {
 const tbody = document.getElementById('roadmap-stats-tbody');
 if (!tbody) return;
 const stats = StepCore.computeStats(stepState);
 const rows = [];
 (stepState.config.programGroups || []).forEach((g) => {
 (g.programs || []).forEach((p) => {
 const st = stats.byProgram[p.id] || { hours: 0, days: 0, goodSlots: 0 };
 rows.push(`
 <tr>
 <td>${esc(g.name)}</td>
 <td>${esc(p.name)}</td>
 <td>${(st.hours || 0).toFixed(1)}h</td>
 <td>${st.days || 0}</td>
 <td>${st.goodSlots || 0}</td>
 </tr>
 `);
 });
 });
 tbody.innerHTML = rows.join('') || '<tr><td colspan="5" style="color:var(--text-muted);">Chưa có giáo trình.</td></tr>';
 }

 function renderStagesAndLessons(stepState) {
 const grpBar = document.getElementById('roadmap-group-filters');
 const stBar = document.getElementById('roadmap-status-filters');
 const wrap = document.getElementById('roadmap-stages-container');
 if (!wrap) return;

 const groups = stepState.config.programGroups || [];
 if (grpBar) {
 grpBar.innerHTML = [
 `<button type="button" class="chip-btn ${ui.groupFilter === 'ALL' ? 'active' : ''}" data-rf-grp="ALL">Tất cả</button>`,
 ...groups.map((g) => `<button type="button" class="chip-btn ${ui.groupFilter === g.id ? 'active' : ''}" data-rf-grp="${esc(g.id)}">${esc(g.name)}</button>`)
 ].join('');
 grpBar.querySelectorAll('[data-rf-grp]').forEach((btn) => {
 btn.onclick = () => {
 ui.groupFilter = btn.getAttribute('data-rf-grp');
 renderStagesAndLessons(stepState);
 };
 });
 }

 if (stBar) {
 const statuses = [
 { k: 'ALL', label: 'Tất cả' },
 { k: 'active', label: '▶ Đang học' },
 { k: 'paused', label: '❚❚ Tạm dừng' }
 ];
 stBar.innerHTML = statuses.map((s) => (
 `<button type="button" class="chip-btn ${ui.statusFilter === s.k ? 'active' : ''}" data-rf-st="${s.k}">${s.label}</button>`
 )).join('');
 stBar.querySelectorAll('[data-rf-st]').forEach((btn) => {
 btn.onclick = () => {
 ui.statusFilter = btn.getAttribute('data-rf-st');
 renderStagesAndLessons(stepState);
 };
 });
 }

 const stages = stepState.stages || [];
 if (!stages.length) {
 wrap.innerHTML = '<div style="color:var(--text-muted);padding:10px 0;">Chưa có giai đoạn nào. Bấm <b>+ Thêm giai đoạn</b> để bắt đầu.</div>';
 return;
 }

 wrap.innerHTML = stages.map((st, idx) => {
 const locked = StepCore.isStageLocked(stepState, idx);
 const collapsed = ui.collapsedStages.has(st.id);
 const filteredLessons = (st.lessons || []).filter((ls) => {
 if (ui.groupFilter !== 'ALL' && ls.groupId !== ui.groupFilter) return false;
 const paused = Boolean(ls.paused || ls.status === 'paused');
 if (ui.statusFilter === 'paused' && !paused) return false;
 if (ui.statusFilter === 'active' && paused) return false;
 return true;
 });

 return `
 <div class="stage-card ${collapsed ? 'is-collapsed' : ''}">
 <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
 <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
 <button type="button" class="btn btn-subtle btn-xs" data-stage-toggle="${esc(st.id)}">${collapsed ? '▸' : '▾'}</button>
 <strong style="color:var(--navy);">Giai đoạn ${idx + 1}: ${esc(st.title || st.name || '')}</strong>
 ${locked ? '<span class="badge-locked">🔒 Khóa tuần tự</span>' : ''}
 <span style="font-size:0.78rem;color:var(--text-muted);">${esc(st.goal || '')}</span>
 </div>
 <div style="display:flex;gap:6px;flex-wrap:wrap;">
 <button type="button" class="btn btn-outline btn-xs" data-stage-add-lesson="${esc(st.id)}" ${locked ? 'disabled' : ''}>+ Thêm bài</button>
 <button type="button" class="btn btn-danger btn-xs" data-stage-del="${esc(st.id)}">Xóa</button>
 </div>
 </div>
 <div class="stage-body" style="margin-top:10px;">
 ${filteredLessons.map((ls) => {
 const isPaused = Boolean(ls.paused || ls.status === 'paused');
 return `
 <div class="lesson-row">
 <div>
 <strong>${esc(ls.title)}</strong>
 <span style="font-size:0.78rem;color:var(--text-muted);"> • ${esc(ls.programName || '')}</span>
 ${isPaused ? '<span class="badge-paused">Tạm dừng</span>' : ''}
 </div>
 <div style="display:flex;gap:6px;flex-wrap:wrap;">
 <button type="button" class="btn btn-outline btn-xs" data-ls-open="${esc(st.id)}::${esc(ls.id)}">Chi tiết</button>
 <button type="button" class="btn btn-subtle btn-xs" data-ls-pause="${esc(st.id)}::${esc(ls.id)}">${isPaused ? 'Tiếp tục' : 'Tạm dừng'}</button>
 <button type="button" class="btn btn-danger btn-xs" data-ls-del="${esc(st.id)}::${esc(ls.id)}">✖</button>
 </div>
 </div>
 `;
 }).join('') || '<div style="font-size:0.82rem;color:var(--text-muted);">Không có bài phù hợp bộ lọc.</div>'}
 </div>
 </div>
 `;
 }).join('');

 wrap.querySelectorAll('[data-stage-toggle]').forEach((btn) => {
 btn.onclick = () => {
 const id = btn.getAttribute('data-stage-toggle');
 if (ui.collapsedStages.has(id)) ui.collapsedStages.delete(id);
 else ui.collapsedStages.add(id);
 renderStagesAndLessons(stepState);
 };
 });

 wrap.querySelectorAll('[data-stage-add-lesson]').forEach((btn) => {
 btn.onclick = () => openLessonModal(stepState, btn.getAttribute('data-stage-add-lesson'));
 });

 wrap.querySelectorAll('[data-stage-del]').forEach((btn) => {
 btn.onclick = () => {
 const sid = btn.getAttribute('data-stage-del');
 const st = stages.find((x) => x.id === sid);
 openDoubleConfirm(
 '🗑 Xóa giai đoạn',
 `Xóa giai đoạn <b>${esc(st ? (st.title || st.name) : '')}</b>?`,
 'Xác nhận lần 2: Xóa vĩnh viễn giai đoạn và các bài bên trong?',
 () => {
 stepState.stages = stages.filter((x) => x.id !== sid);
 StepCore.saveStepState(stepState);
 renderAll();
 }
 );
 };
 });

 wrap.querySelectorAll('[data-ls-pause]').forEach((btn) => {
 btn.onclick = () => {
 const [sid, lid] = btn.getAttribute('data-ls-pause').split('::');
 const st = stages.find((x) => x.id === sid);
 const ls = st && st.lessons.find((x) => x.id === lid);
 if (!ls) return;
 const nextPaused = !(ls.paused || ls.status === 'paused');
 ls.paused = nextPaused;
 ls.status = nextPaused ? 'paused' : 'active';
 StepCore.saveStepState(stepState);
 renderAll();
 };
 });

 wrap.querySelectorAll('[data-ls-del]').forEach((btn) => {
 btn.onclick = () => {
 const [sid, lid] = btn.getAttribute('data-ls-del').split('::');
 const st = stages.find((x) => x.id === sid);
 if (!st) return;
 openDoubleConfirm(
 '🗑 Xóa bài học',
 'Xóa bài học này khỏi giai đoạn?',
 'Xác nhận lần 2: Xóa vĩnh viễn bài học?',
 () => {
 st.lessons = st.lessons.filter((x) => x.id !== lid);
 StepCore.saveStepState(stepState);
 renderAll();
 }
 );
 };
 });

 wrap.querySelectorAll('[data-ls-open]').forEach((btn) => {
 btn.onclick = () => {
 const [sid, lid] = btn.getAttribute('data-ls-open').split('::');
 ui.selectedStageId = sid;
 ui.selectedLessonId = lid;
 renderActivityDetails(stepState);
 document.getElementById('roadmap-activity-detail-card')?.scrollIntoView({ behavior: 'smooth' });
 };
 });
 }

 function renderActivityDetails(stepState) {
 const grpSel = document.getElementById('detail-group-select');
 const progSel = document.getElementById('detail-program-select');
 const lesSel = document.getElementById('detail-lesson-select');
 const tplSel = document.getElementById('detail-template-select');
 const thead = document.getElementById('detail-activity-thead');
 const tbody = document.getElementById('detail-activity-tbody');
 const sumEl = document.getElementById('detail-progress-summary');
 if (!grpSel || !progSel || !lesSel || !tplSel || !thead || !tbody) return;

 const groups = stepState.config.programGroups || [];
 const templates = stepState.config.templates || [];
 const allLessons = [];
 (stepState.stages || []).forEach((st) => {
 (st.lessons || []).forEach((ls) => allLessons.push({ stage: st, lesson: ls }));
 });

 grpSel.innerHTML = groups.map((g) => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('');
 const currentPair = allLessons.find((x) => x.lesson.id === ui.selectedLessonId) || allLessons[0] || null;
 const activeGroupId = (currentPair && currentPair.lesson.groupId) || grpSel.value || (groups[0] && groups[0].id) || '';
 if (activeGroupId) grpSel.value = activeGroupId;

 const activeGroup = groups.find((g) => g.id === grpSel.value) || groups[0];
 const progs = (activeGroup && activeGroup.programs) || [];
 progSel.innerHTML = progs.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
 if (currentPair && progs.some((p) => p.id === currentPair.lesson.programId)) {
 progSel.value = currentPair.lesson.programId;
 }

 const matchingLessons = allLessons.filter((x) => x.lesson.groupId === grpSel.value);
 lesSel.innerHTML = matchingLessons.map((x) => `<option value="${esc(x.lesson.id)}">${esc(x.lesson.title)}</option>`).join('');
 if (currentPair && matchingLessons.some((x) => x.lesson.id === currentPair.lesson.id)) {
 lesSel.value = currentPair.lesson.id;
 ui.selectedLessonId = currentPair.lesson.id;
 }

 tplSel.innerHTML = templates.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
 const activePair = allLessons.find((x) => x.lesson.id === lesSel.value) || currentPair;
 if (!activePair) {
 thead.innerHTML = '';
 tbody.innerHTML = '<tr><td style="color:var(--text-muted);">Chưa có bài học nào.</td></tr>';
 if (sumEl) sumEl.textContent = 'Tiến độ: 0 / 0 bước (0%)';
 return;
 }

 const ls = activePair.lesson;
 const tpl = templates.find((t) => t.id === ls.templateId) || templates[0];
 if (tpl) tplSel.value = tpl.id;
 const cols = (tpl && tpl.columns) || [{ key: 'step', label: 'Bước' }];
 ls.activityRows = Array.isArray(ls.activityRows) ? ls.activityRows : [];

 thead.innerHTML = `<tr><th style="width:48px;">Xong</th>${cols.map((c) => `<th>${esc(c.label)}</th>`).join('')}<th style="width:54px;">Xóa</th></tr>`;
 tbody.innerHTML = ls.activityRows.map((r, ri) => `
 <tr>
 <td style="text-align:center;"><input type="checkbox" data-act-done="${ri}" ${r.done ? 'checked' : ''} /></td>
 ${cols.map((c) => `<td><input type="text" class="form-control" data-act-cell="${ri}::${esc(c.key)}" value="${esc(r[c.key] || '')}" /></td>`).join('')}
 <td style="text-align:center;"><button type="button" class="btn btn-danger btn-xs" data-act-del="${ri}">✖</button></td>
 </tr>
 `).join('');

 const doneCount = ls.activityRows.filter((r) => r.done).length;
 const totalCount = ls.activityRows.length;
 const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;
 if (sumEl) sumEl.textContent = `Tiến độ: ${doneCount} / ${totalCount} bước (${pct}%)`;

 tbody.querySelectorAll('[data-act-done]').forEach((chk) => {
 chk.onchange = () => {
 ls.activityRows[Number(chk.getAttribute('data-act-done'))].done = chk.checked;
 StepCore.saveStepState(stepState);
 renderActivityDetails(stepState);
 renderDashboard(stepState);
 };
 });
 tbody.querySelectorAll('[data-act-cell]').forEach((inp) => {
 inp.onchange = () => {
 const [riStr, key] = inp.getAttribute('data-act-cell').split('::');
 ls.activityRows[Number(riStr)][key] = inp.value;
 StepCore.saveStepState(stepState);
 };
 });
 tbody.querySelectorAll('[data-act-del]').forEach((btn) => {
 btn.onclick = () => {
 ls.activityRows.splice(Number(btn.getAttribute('data-act-del')), 1);
 StepCore.saveStepState(stepState);
 renderActivityDetails(stepState);
 };
 });
 }

 function openStageModal(stepState) {
 const modal = document.getElementById('step-stage-modal');
 const tplSel = document.getElementById('stage-modal-template');
 if (!modal || !tplSel) return;
 tplSel.innerHTML = (stepState.config.templates || []).map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
 document.getElementById('stage-modal-title').value = '';
 document.getElementById('stage-modal-goal').value = '';
 modal.classList.add('open');
 }

 function openLessonModal(stepState, stageId) {
 ui.pendingStageId = stageId;
 const modal = document.getElementById('step-lesson-modal');
 const grpSel = document.getElementById('lesson-modal-group');
 const progSel = document.getElementById('lesson-modal-program');
 if (!modal || !grpSel || !progSel) return;
 const groups = stepState.config.programGroups || [];
 grpSel.innerHTML = groups.map((g) => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('');
 const syncProgs = () => {
 const g = groups.find((x) => x.id === grpSel.value) || groups[0];
 progSel.innerHTML = ((g && g.programs) || []).map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
 };
 grpSel.onchange = syncProgs;
 syncProgs();
 document.getElementById('lesson-modal-title').value = '';
 modal.classList.add('open');
 }

 function renderAll() {
 const stepState = StepCore.ensureStepState();
 renderDashboard(stepState);
 renderClassicWeek(stepState);
 renderRoadmapStats(stepState);
 renderStagesAndLessons(stepState);
 renderActivityDetails(stepState);
 if (ui.activeTab === 'settings' && window.EP_StepExtra) {
 window.EP_StepExtra.renderSettings(stepState);
 }
 }

 function bindEvents() {
 document.querySelectorAll('[data-step-tab]').forEach((btn) => {
 btn.onclick = () => setTab(btn.getAttribute('data-step-tab'));
 });
 document.getElementById('btn-jump-activity-details')?.addEventListener('click', () => {
 setTab('roadmap');
 document.getElementById('roadmap-activity-detail-card')?.scrollIntoView({ behavior: 'smooth' });
 });

 document.getElementById('btn-prev-week')?.addEventListener('click', () => { ui.weekOffset -= 1; renderClassicWeek(StepCore.ensureStepState()); });
 document.getElementById('btn-curr-week')?.addEventListener('click', () => { ui.weekOffset = 0; renderClassicWeek(StepCore.ensureStepState()); });
 document.getElementById('btn-next-week')?.addEventListener('click', () => { ui.weekOffset += 1; renderClassicWeek(StepCore.ensureStepState()); });

 document.addEventListener('keydown', (e) => {
 if (ui.activeTab !== 'week' || !ui.focusedCell) return;
 const tag = (e.target && e.target.tagName || '').toLowerCase();
 if (tag === 'input' || tag === 'textarea') return;
 const map = { '1': 'good', '2': 'progress', '3': 'bad', '4': 'ignore', '0': '' };
 if (!Object.prototype.hasOwnProperty.call(map, e.key)) return;
 const stepState = StepCore.ensureStepState();
 const baseMonday = StepCore.getMondayOfWeekISO(stepState.config.startDateISO);
 const weekMonday = Core.addDaysISO(baseMonday, ui.weekOffset * 7);
 const iso = Core.addDaysISO(weekMonday, ui.focusedCell.dayIdx);
 const slots = (stepState.config.slots || []).filter((s) => s.enabled !== false);
 const sl = slots[ui.focusedCell.slotIdx];
 if (!sl) return;
 const key = `${iso}__${sl.id}`;
 stepState.weekLogs = stepState.weekLogs || {};
 const prev = stepState.weekLogs[key] || { status: '', programId: '' };
 prev.status = map[e.key];
 stepState.weekLogs[key] = prev;
 StepCore.saveStepState(stepState);
 renderAll();
 });

 document.getElementById('btn-collapse-all-stages')?.addEventListener('click', () => {
 (StepCore.ensureStepState().stages || []).forEach((s) => ui.collapsedStages.add(s.id));
 renderStagesAndLessons(StepCore.ensureStepState());
 });
 document.getElementById('btn-expand-all-stages')?.addEventListener('click', () => {
 ui.collapsedStages.clear();
 renderStagesAndLessons(StepCore.ensureStepState());
 });

 document.getElementById('btn-add-stage')?.addEventListener('click', () => openStageModal(StepCore.ensureStepState()));
 document.getElementById('stage-modal-cancel')?.addEventListener('click', () => document.getElementById('step-stage-modal')?.classList.remove('open'));
 document.getElementById('stage-modal-save')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 const title = (document.getElementById('stage-modal-title')?.value || '').trim() || `Giai đoạn ${stepState.stages.length + 1}`;
 const goal = (document.getElementById('stage-modal-goal')?.value || '').trim();
 const tplId = document.getElementById('stage-modal-template')?.value || '';
 stepState.stages.push({ id: uid('st'), title, name: title, goal, templateId: tplId, lessons: [] });
 StepCore.saveStepState(stepState);
 document.getElementById('step-stage-modal')?.classList.remove('open');
 renderAll();
 });

 document.getElementById('lesson-modal-cancel')?.addEventListener('click', () => document.getElementById('step-lesson-modal')?.classList.remove('open'));
 document.getElementById('lesson-modal-save')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 const st = (stepState.stages || []).find((s) => s.id === ui.pendingStageId);
 if (!st) return;
 const gid = document.getElementById('lesson-modal-group')?.value || '';
 const pid = document.getElementById('lesson-modal-program')?.value || '';
 const grp = (stepState.config.programGroups || []).find((g) => g.id === gid);
 const prog = grp && (grp.programs || []).find((p) => p.id === pid);
 const title = (document.getElementById('lesson-modal-title')?.value || '').trim() || 'Bài học mới';
 const tpl = (stepState.config.templates || []).find((t) => t.id === st.templateId) || (stepState.config.templates || [])[0];
 const rows = (tpl && tpl.rows || []).map((r) => Object.assign({ done: false }, r));
 const lesson = {
 id: uid('ls'),
 groupId: gid,
 programId: pid,
 programName: prog ? prog.name : '',
 title,
 status: 'active',
 paused: false,
 done: false,
 templateId: tpl ? tpl.id : '',
 activityRows: rows,
 activities: rows
 };
 st.lessons.push(lesson);
 ui.selectedLessonId = lesson.id;
 StepCore.saveStepState(stepState);
 document.getElementById('step-lesson-modal')?.classList.remove('open');
 renderAll();
 });

 document.getElementById('detail-lesson-select')?.addEventListener('change', (e) => {
 ui.selectedLessonId = e.target.value;
 renderActivityDetails(StepCore.ensureStepState());
 });
 document.getElementById('btn-detail-add-row')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 const lid = document.getElementById('detail-lesson-select')?.value;
 for (const st of stepState.stages || []) {
 const ls = (st.lessons || []).find((x) => x.id === lid);
 if (ls) {
 ls.activityRows = ls.activityRows || [];
 ls.activityRows.push({ done: false, step: 'Bước mới', target: '' });
 StepCore.saveStepState(stepState);
 renderActivityDetails(stepState);
 break;
 }
 }
 });
 document.getElementById('btn-apply-template')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 const lid = document.getElementById('detail-lesson-select')?.value;
 const tplId = document.getElementById('detail-template-select')?.value;
 const tpl = (stepState.config.templates || []).find((t) => t.id === tplId);
 if (!tpl) return;
 openDoubleConfirm(
 'Áp dụng Master Template',
 `Ghi đè bảng hoạt động hiện tại bằng template <b>${esc(tpl.name)}</b>?`,
 'Xác nhận lần 2: Thay thế toàn bộ dòng hoạt động của bài này?',
 () => {
 for (const st of stepState.stages || []) {
 const ls = (st.lessons || []).find((x) => x.id === lid);
 if (ls) {
 ls.templateId = tpl.id;
 ls.activityRows = (tpl.rows || []).map((r) => Object.assign({ done: false }, r));
 StepCore.saveStepState(stepState);
 renderActivityDetails(stepState);
 break;
 }
 }
 }
 );
 });

 document.getElementById('btn-step-export')?.addEventListener('click', () => {
 const blob = new Blob([JSON.stringify(Core.loadDB(), null, 2)], { type: 'application/json' });
 const a = document.createElement('a');
 a.href = URL.createObjectURL(blob);
 a.download = `ep_master_db_v6_3_${new Date().toISOString().slice(0, 10)}.json`;
 a.click();
 });
 document.getElementById('btn-step-import')?.addEventListener('click', () => {
 document.getElementById('step-import-file')?.click();
 });
 document.getElementById('step-import-file')?.addEventListener('change', (e) => {
 const file = e.target.files && e.target.files[0];
 if (!file) return;
 const reader = new FileReader();
 reader.onload = () => {
 try {
 const parsed = JSON.parse(String(reader.result || '{}'));
 Core.saveDB(parsed);
 renderAll();
 Core.showToast('Đã import dữ liệu JSON.');
 } catch (_) {
 Core.showToast('File JSON không hợp lệ.');
 }
 };
 reader.readAsText(file);
 });
 }

 window.EP_StepMain = { renderAll, openDoubleConfirm };
 bindEvents();
 renderAll();
})();
