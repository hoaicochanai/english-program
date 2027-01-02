/* ==========================================================================
 STEP TRACKER V6.3 [BETA MIRROR] - CONFIG, SLOTS, CURRICULA & MASTER TEMPLATES
 - Tier 1 switcher: System Config vs Master Templates
 - General settings (startDateISO with real-calendar DD/MM/YYYY, slotMinutes, weeklyTargetHours)
 - Flexible Slots (Where, Name, 10 pastel palette swatches + custom color, enabled toggle, reset)
 - Parent & Child Curricula (add/rename/delete/color)
 - 2-column Master Template editor (add/delete/edit columns & rows)
 ========================================================================== */

(function () {
 'use strict';

 const Core = window.EP_Core;
 const StepCore = window.EP_StepCore;
 if (!Core || !StepCore) return;

 const ui = {
 cfgSection: 'system', // 'system' | 'templates'
 collapsedCfg: new Set(),
 templatesCollapsed: false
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

 function setCfgSection(sec) {
 ui.cfgSection = sec === 'templates' ? 'templates' : 'system';
 const sysPane = document.getElementById('step-cfg-section-system');
 const tplPane = document.getElementById('step-cfg-section-templates');
 const btnSys = document.getElementById('btn-cfg-tier1-system');
 const btnTpl = document.getElementById('btn-cfg-tier1-templates');

 if (sysPane) sysPane.style.display = ui.cfgSection === 'system' ? '' : 'none';
 if (tplPane) tplPane.style.display = ui.cfgSection === 'templates' ? '' : 'none';
 if (btnSys) {
 btnSys.classList.toggle('active', ui.cfgSection === 'system');
 btnSys.setAttribute('aria-selected', String(ui.cfgSection === 'system'));
 }
 if (btnTpl) {
 btnTpl.classList.toggle('active', ui.cfgSection === 'templates');
 btnTpl.setAttribute('aria-selected', String(ui.cfgSection === 'templates'));
 }
 }

 function bindCfgAccordions() {
 document.querySelectorAll('[data-cfg-acc-toggle]').forEach((hdr) => {
 if (hdr.dataset.cfgBound) return;
 hdr.dataset.cfgBound = '1';
 hdr.addEventListener('click', (e) => {
 if (e.target.closest('[data-stop-acc="1"]')) return;
 const key = hdr.getAttribute('data-cfg-acc-toggle');
 const card = document.querySelector(`[data-cfg-acc="${key}"]`); const chev = document.querySelector(`[data-cfg-chevron="${key}"]`);
 if (!card) return;
 const collapsed = card.classList.toggle('is-collapsed');
 if (collapsed) ui.collapsedCfg.add(key);
 else ui.collapsedCfg.delete(key);
 if (chev) chev.textContent = collapsed ? '▸' : '▾';
 hdr.setAttribute('aria-expanded', String(!collapsed));
 });
 });
 }

 function renderGeneral(stepState) {
 const startInp = document.getElementById('step-cfg-start-date');
 const minsInp = document.getElementById('step-cfg-slot-mins');
 const targetInp = document.getElementById('step-cfg-weekly-target');

 if (startInp && document.activeElement !== startInp) {
 startInp.value = Core.formatVNDate(stepState.config.startDateISO);
 }
 if (minsInp && document.activeElement !== minsInp) {
 minsInp.value = String(stepState.config.slotMinutes || 25);
 }
 if (targetInp && document.activeElement !== targetInp) {
 targetInp.value = String(stepState.config.weeklyTargetHours || 15);
 }
 }

 function renderSlots(stepState) {
 const tbody = document.getElementById('step-slots-tbody');
 if (!tbody) return;
 const slots = stepState.config.slots || [];

 tbody.innerHTML = slots.map((sl, idx) => `
 <tr>
 <td>${idx + 1}</td>
 <td><input type="text" class="form-control" data-slot-where="${idx}" value="${esc(sl.where || '')}" placeholder="Home / Desk..." /></td>
 <td><input type="text" class="form-control" data-slot-name="${idx}" value="${esc(sl.name || '')}" placeholder="Tên Slot..." /></td>
 <td>
 <div class="swatch-row">
 ${StepCore.SLOT_PALETTE_10.map((hex) => `
 <button type="button" class="swatch-btn ${sl.color && sl.color.toUpperCase() === hex ? 'active' : ''}" data-slot-swatch="${idx}::${hex}" style="background:${hex};" title="${hex}"></button>
 `).join('')}
 <input type="color" data-slot-color="${idx}" value="${esc(sl.color || '#DBEAFE')}" style="width:28px;height:22px;border:1px solid var(--border);border-radius:4px;cursor:pointer;padding:0;" />
 </div>
 </td>
 <td style="text-align:center;">
 <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;font-size:0.8rem;">
 <input type="checkbox" data-slot-enabled="${idx}" ${sl.enabled !== false ? 'checked' : ''} />
 <span>${sl.enabled !== false ? 'Bật' : 'Tắt'}</span>
 </label>
 </td>
 <td style="text-align:center;">
 <button type="button" class="btn btn-xs btn-danger" data-slot-del="${idx}">✖</button>
 </td>
 </tr>
 `).join('');

 tbody.querySelectorAll('[data-slot-where]').forEach((inp) => {
 inp.onchange = () => {
 const i = Number(inp.getAttribute('data-slot-where'));
 slots[i].where = inp.value.trim();
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 };
 });

 tbody.querySelectorAll('[data-slot-name]').forEach((inp) => {
 inp.onchange = () => {
 const i = Number(inp.getAttribute('data-slot-name'));
 slots[i].name = inp.value.trim() || `Slot ${i + 1}`;
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 };
 });

 tbody.querySelectorAll('[data-slot-swatch]').forEach((btn) => {
 btn.onclick = () => {
 const [iStr, hex] = btn.getAttribute('data-slot-swatch').split('::');
 slots[Number(iStr)].color = hex;
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 };
 });

 tbody.querySelectorAll('[data-slot-color]').forEach((inp) => {
 inp.onchange = () => {
 const i = Number(inp.getAttribute('data-slot-color'));
 slots[i].color = inp.value;
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 };
 });

 tbody.querySelectorAll('[data-slot-enabled]').forEach((chk) => {
 chk.onchange = () => {
 const i = Number(chk.getAttribute('data-slot-enabled'));
 slots[i].enabled = chk.checked;
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 };
 });

 tbody.querySelectorAll('[data-slot-del]').forEach((btn) => {
 btn.onclick = () => {
 const i = Number(btn.getAttribute('data-slot-del'));
 const sl = slots[i];
 if (window.EP_StepMain && window.EP_StepMain.openDoubleConfirm) {
 window.EP_StepMain.openDoubleConfirm(
 '🗑 Xóa Slot',
 `Bạn sắp xóa Slot <b>${esc(sl ? sl.name : '')}</b> khỏi lưới chấm công.`,
 'Xác nhận lần 2: Xóa vĩnh viễn Slot này?',
 () => {
 slots.splice(i, 1);
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 }
 );
 }
 };
 });
 }

 function renderCurriculaTree(stepState) {
 const sel = document.getElementById('step-child-pgroup-select');
 const tree = document.getElementById('step-program-groups-tree');
 const groups = stepState.config.programGroups || [];

 if (sel) {
 const prev = sel.value;
 sel.innerHTML = groups.map((g) => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('');
 if (prev && groups.some((g) => g.id === prev)) sel.value = prev;
 }

 if (!tree) return;
 if (!groups.length) {
 tree.innerHTML = '<div style="color:var(--text-muted);font-size:0.85rem;">Chưa có Bộ Giáo Trình Lớn.</div>';
 return;
 }

 tree.innerHTML = groups.map((g) => `
 <div class="card" style="margin-bottom:10px;padding:12px;">