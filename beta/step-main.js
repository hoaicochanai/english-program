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
 focusedCell: null, // { dayIdx, slotIdx }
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
 if (val === 'progress') return 'status-progress';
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

 // Active lessons
 const activeWrap = document.getElementById('dash-active-lessons');
 if (activeWrap) {
 const activeItems = [];
 (stepState.stages || []).forEach((st) => {
 (st.lessons || []).forEach((ls) => {
 if (ls.status !== 'paused') {
 activeItems.push({ stage: st, lesson: ls });
 }
 });
 });
 if (!activeItems.length) {
 activeWrap.innerHTML = '<div style="color:var(--text-muted);font-size:0.86rem;">Chưa có bài học đang triển khai.</div>';
 } else {
 activeWrap.innerHTML = activeItems.slice(0, 8).map(({ stage, lesson }) => {
 const rows = lesson.activityRows || [];
 const done = rows.filter((r) => r.done).length;
 return `
 <div class="dash-lesson-item">
 <div>
 <div style="font-weight:700;color:var(--navy);">${esc(lesson.title)}</div>
 <div style="font-size:0.78rem;color:var(--text-muted);">${esc(stage.title)} • ${done}/${rows.length} bước</div>
 </div>
 <span class="badge-locked" style="background:#EFF6FF;color:#1D4ED8;">${esc(lesson.programName || 'Giáo trình')}</span>
 </div>
 `;
 }).join('');
 }
 }

 // Program bars
 const barsWrap = document.getElementById('dash-program-bars');
 if (barsWrap) {
 const entries = Object.values(stats.byProgram || {});
 const maxH = Math.max(0.5, ...entries.map((e) => e.hours));
 if (!entries.length) {
 barsWrap.innerHTML = '<div style="color:var(--text-muted);font-size:0.86rem;">Chưa có dữ liệu giờ học.</div>';
 } else {
 barsWrap.innerHTML = entries.map((e) => {
 const pct = Math.min(100, Math.round((e.hours / maxH) * 100));
 return `
 <div style="margin-bottom:10px;">
 <div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:700;color:var(--navy);">
 <span>${esc(e.programName)}</span>
 <span>${e.hours.toFixed(1)}h</span>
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

 /* ---------------- TAB 2: CLASSIC WEEKLY GRID ---------------- */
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
 const flatPrograms = [];
 (stepState.config.programGroups || []).forEach((g) => {
 (g.programs || []).forEach((p) => flatPrograms.push({ id: p.id, name: p.name, groupName: g.name }));
 });

 const weekLogs = stepState.weekLogs || {};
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
 const entry = weekLogs[key] || { status: '', programId: ''