/* ==========================================================================
 STEP TRACKER V6.3 [BETA MIRROR] - CONFIG, SLOTS, CURRICULA & MASTER TEMPLATES
 - Fixed syntax error (complete IIFE closure)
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
 const card = document.querySelector(`[data-cfg-acc="${key}"]`);
 const chev = document.querySelector(`[data-cfg-chevron="${key}"]`);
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
 <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
 <input type="text" class="form-control" style="max-width:300px;font-weight:700;" data-grp-rename="${esc(g.id)}" value="${esc(g.name)}" />
 <button type="button" class="btn btn-xs btn-danger" data-grp-del="${esc(g.id)}">🗑 Xóa bộ lớn</button>
 </div>
 <div style="display:flex;flex-direction:column;gap:6px;">
 ${(g.programs || []).map((p) => `
 <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 8px;background:#F8FAFC;border:1px solid var(--border-light);border-radius:6px;">
 <input type="color" data-prog-color="${esc(g.id)}::${esc(p.id)}" value="${esc(p.color || '#3F7D6A')}" style="width:32px;height:26px;border:none;background:none;cursor:pointer;" />
 <input type="text" class="form-control" style="flex:1;min-width:180px;" data-prog-rename="${esc(g.id)}::${esc(p.id)}" value="${esc(p.name)}" />
 <button type="button" class="btn btn-xs btn-danger" data-prog-del="${esc(g.id)}::${esc(p.id)}">✖</button>
 </div>
 `).join('')}
 </div>
 </div>
 `).join('');

 tree.querySelectorAll('[data-grp-rename]').forEach((inp) => {
 inp.onchange = () => {
 const g = groups.find((x) => x.id === inp.getAttribute('data-grp-rename'));
 if (g) {
 g.name = inp.value.trim() || g.name;
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 }
 };
 });

 tree.querySelectorAll('[data-grp-del]').forEach((btn) => {
 btn.onclick = () => {
 const gid = btn.getAttribute('data-grp-del');
 const g = groups.find((x) => x.id === gid);
 if (window.EP_StepMain && window.EP_StepMain.openDoubleConfirm) {
 window.EP_StepMain.openDoubleConfirm(
 '🗑 Xóa Bộ Giáo Trình Lớn',
 `Xóa <b>${esc(g ? g.name : '')}</b> và toàn bộ giáo trình con bên trong?`,
 'Xác nhận lần 2: Thao tác này không thể hoàn tác.',
 () => {
 stepState.config.programGroups = groups.filter((x) => x.id !== gid);
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 }
 );
 }
 };
 });

 tree.querySelectorAll('[data-prog-color]').forEach((inp) => {
 inp.onchange = () => {
 const [gid, pid] = inp.getAttribute('data-prog-color').split('::');
 const g = groups.find((x) => x.id === gid);
 const p = g && g.programs.find((x) => x.id === pid);
 if (p) {
 p.color = inp.value;
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 }
 };
 });

 tree.querySelectorAll('[data-prog-rename]').forEach((inp) => {
 inp.onchange = () => {
 const [gid, pid] = inp.getAttribute('data-prog-rename').split('::');
 const g = groups.find((x) => x.id === gid);
 const p = g && g.programs.find((x) => x.id === pid);
 if (p) {
 p.name = inp.value.trim() || p.name;
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 }
 };
 });

 tree.querySelectorAll('[data-prog-del]').forEach((btn) => {
 btn.onclick = () => {
 const [gid, pid] = btn.getAttribute('data-prog-del').split('::');
 const g = groups.find((x) => x.id === gid);
 if (!g) return;
 g.programs = g.programs.filter((x) => x.id !== pid);
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 };
 });
 }

 function renderTemplatesEditor(stepState) {
 const wrap = document.getElementById('step-templates-container');
 if (!wrap) return;
 const templates = stepState.config.templates || [];
 if (!templates.length) {
 wrap.innerHTML = '<div style="color:var(--text-muted);">Chưa có Master Template.</div>';
 return;
 }

 const activeTpl = templates.find((t) => t.id === stepState.selectedTemplateId) || templates[0];
 stepState.selectedTemplateId = activeTpl.id;

 const listHtml = `
 <div class="tpl-list-pane">
 <div style="font-size:0.82rem;font-weight:800;color:var(--navy);">Danh sách Template (${templates.length})</div>
 ${templates.map((t) => `
 <div class="tpl-list-item ${t.id === activeTpl.id ? 'active' : ''}" data-tpl-pick="${esc(t.id)}">
 <div style="font-weight:700;color:var(--navy);font-size:0.9rem;">${esc(t.name)}</div>
 <div style="font-size:0.78rem;color:var(--text-muted);">${(t.rows || []).length} bước • ${(t.columns || []).length} cột</div>
 </div>
 `).join('')}
 </div>
 `;

 const cols = activeTpl.columns || [];
 const rows = activeTpl.rows || [];

 const editorHtml = ui.templatesCollapsed ? `
 <div class="tpl-editor-pane" style="color:var(--text-muted);font-size:0.85rem;">
 Đang thu gọn trình chỉnh sửa Template. Bấm <b>▸ Mở tất cả</b> ở tiêu đề để mở lại.
 </div>
 ` : `
 <div class="tpl-editor-pane">
 <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
 <strong style="color:var(--navy);font-size:1rem;">Chỉnh sửa: ${esc(activeTpl.name)}</strong>
 <button type="button" class="btn btn-xs btn-danger" id="btn-tpl-delete-current">🗑 Xóa Template</button>
 </div>
 <div class="grid-2" style="margin-bottom:10px;">
 <div class="form-group" style="margin-bottom:0;">
 <label class="form-label">Tên Template</label>
 <input type="text" id="tpl-edit-name" class="form-control" value="${esc(activeTpl.name)}" />
 </div>
 <div class="form-group" style="margin-bottom:0;">
 <label class="form-label">Mô tả</label>
 <input type="text" id="tpl-edit-desc" class="form-control" value="${esc(activeTpl.description || '')}" />
 </div>
 </div>

 <div style="margin-bottom:10px;">
 <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
 <span style="font-size:0.82rem;font-weight:700;color:var(--navy);">Cột:</span>
 ${cols.map((c, ci) => `
 <span class="tpl-col-chip">
 <input type="text" data-tpl-col-label="${ci}" value="${esc(c.label)}" style="border:none;width:110px;font-size:0.82rem;font-weight:600;" />
 ${cols.length > 1 ? `<button type="button" class="btn btn-xs btn-subtle" data-tpl-col-del="${ci}">✖</button>` : ''}
 </span>
 `).join('')}
 <button type="button" class="btn btn-xs btn-outline" id="btn-tpl-add-col">+ Thêm cột</button>
 </div>
 </div>

 <div class="table-wrap" style="margin-bottom:8px;">
 <table class="data-table">
 <thead>
 <tr>
 <th style="width:42px;">#</th>
 ${cols.map((c) => `<th>${esc(c.label)}</th>`).join('')}
 <th style="width:52px;">Xóa</th>
 </tr>
 </thead>
 <tbody>
 ${rows.map((r, ri) => `
 <tr>
 <td>${ri + 1}</td>
 ${cols.map((c) => `
 <td><input type="text" class="form-control" data-tpl-cell="${ri}::${esc(c.key)}" value="${esc(r[c.key] || '')}" /></td>
 `).join('')}
 <td><button type="button" class="btn btn-xs btn-danger" data-tpl-row-del="${ri}">✖</button></td>
 </tr>
 `).join('')}
 </tbody>
 </table>
 </div>
 <button type="button" class="btn btn-xs" id="btn-tpl-add-row">➕ Thêm dòng mẫu</button>
 </div>
 `;

 wrap.innerHTML = listHtml + editorHtml;

 wrap.querySelectorAll('[data-tpl-pick]').forEach((el) => {
 el.onclick = () => {
 stepState.selectedTemplateId = el.getAttribute('data-tpl-pick');
 StepCore.saveStepState(stepState, true);
 renderTemplatesEditor(stepState);
 };
 });

 document.getElementById('tpl-edit-name')?.addEventListener('change', (e) => {
 activeTpl.name = e.target.value.trim() || activeTpl.name;
 StepCore.saveStepState(stepState);
 renderTemplatesEditor(stepState);
 });
 document.getElementById('tpl-edit-desc')?.addEventListener('change', (e) => {
 activeTpl.description = e.target.value.trim();
 StepCore.saveStepState(stepState);
 });
 document.getElementById('btn-tpl-add-col')?.addEventListener('click', () => {
 const key = `col_${cols.length + 1}_${Date.now().toString(36).slice(-3)}`;
 cols.push({ key, label: `Cột ${cols.length + 1}` });
 rows.forEach((r) => { r[key] = ''; });
 StepCore.saveStepState(stepState);
 renderTemplatesEditor(stepState);
 });
 wrap.querySelectorAll('[data-tpl-col-label]').forEach((inp) => {
 inp.onchange = () => {
 const ci = Number(inp.getAttribute('data-tpl-col-label'));
 cols[ci].label = inp.value.trim() || cols[ci].label;
 StepCore.saveStepState(stepState);
 renderTemplatesEditor(stepState);
 };
 });
 wrap.querySelectorAll('[data-tpl-col-del]').forEach((btn) => {
 btn.onclick = () => {
 const ci = Number(btn.getAttribute('data-tpl-col-del'));
 const removed = cols.splice(ci, 1)[0];
 if (removed) rows.forEach((r) => { delete r[removed.key]; });
 StepCore.saveStepState(stepState);
 renderTemplatesEditor(stepState);
 };
 });
 document.getElementById('btn-tpl-add-row')?.addEventListener('click', () => {
 const obj = {};
 cols.forEach((c) => { obj[c.key] = ''; });
 rows.push(obj);
 StepCore.saveStepState(stepState);
 renderTemplatesEditor(stepState);
 });
 wrap.querySelectorAll('[data-tpl-cell]').forEach((inp) => {
 inp.onchange = () => {
 const [riStr, key] = inp.getAttribute('data-tpl-cell').split('::');
 rows[Number(riStr)][key] = inp.value;
 StepCore.saveStepState(stepState);
 };
 });
 wrap.querySelectorAll('[data-tpl-row-del]').forEach((btn) => {
 btn.onclick = () => {
 rows.splice(Number(btn.getAttribute('data-tpl-row-del')), 1);
 StepCore.saveStepState(stepState);
 renderTemplatesEditor(stepState);
 };
 });
 document.getElementById('btn-tpl-delete-current')?.addEventListener('click', () => {
 if (templates.length <= 1) return Core.showToast('Cần giữ ít nhất 1 Master Template.');
 if (window.EP_StepMain && window.EP_StepMain.openDoubleConfirm) {
 window.EP_StepMain.openDoubleConfirm(
 '🗑 Xóa Master Template',
 `Bạn sắp xóa template <b>${esc(activeTpl.name)}</b>.`,
 'Xác nhận lần 2: Xóa vĩnh viễn Template này?',
 () => {
 stepState.config.templates = templates.filter((t) => t.id !== activeTpl.id);
 stepState.selectedTemplateId = stepState.config.templates[0].id;
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 }
 );
 }
 });
 }

 function renderSettings(stepState) {
 bindCfgAccordions();
 setCfgSection(ui.cfgSection);
 renderGeneral(stepState);
 renderSlots(stepState);
 renderCurriculaTree(stepState);
 renderTemplatesEditor(stepState);
 }

 function bindExtraEvents() {
 document.getElementById('btn-cfg-tier1-system')?.addEventListener('click', () => setCfgSection('system'));
 document.getElementById('btn-cfg-tier1-templates')?.addEventListener('click', () => setCfgSection('templates'));

 document.getElementById('btn-step-save-general')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 const rawDate = (document.getElementById('step-cfg-start-date')?.value || '').trim();
 const iso = Core.parseVNDateToISO(rawDate);
 if (!iso) {
 return Core.showToast('❌ Ngày bắt đầu không hợp lệ. Hãy nhập đúng DD/MM/YYYY.');
 }
 stepState.config.startDateISO = StepCore.getMondayOfWeekISO(iso);
 stepState.config.slotMinutes = Math.max(5, Math.min(180, Number(document.getElementById('step-cfg-slot-mins')?.value) || 25));
 stepState.config.weeklyTargetHours = Math.max(1, Math.min(100, Number(document.getElementById('step-cfg-weekly-target')?.value) || 15));
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 Core.showToast('💾 Đã lưu tham số chung.');
 });

 document.getElementById('btn-step-add-slot')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 const slots = stepState.config.slots || [];
 const color = StepCore.SLOT_PALETTE_10[slots.length % StepCore.SLOT_PALETTE_10.length];
 slots.push({ id: uid('slot'), where: 'Home', name: `Slot ${slots.length + 1}`, color, enabled: true });
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 });

 document.getElementById('btn-step-reset-slot-colors')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 (stepState.config.slots || []).forEach((sl, idx) => {
 sl.color = StepCore.SLOT_PALETTE_10[idx % StepCore.SLOT_PALETTE_10.length];
 });
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 Core.showToast('🎨 Đã reset màu Slot về bảng 10 màu mặc định.');
 });

 document.getElementById('btn-step-add-pgroup')?.addEventListener('click', () => {
 const inp = document.getElementById('step-new-pgroup-name');
 const name = (inp?.value || '').trim();
 if (!name) return Core.showToast('Nhập tên Bộ Giáo Trình Lớn.');
 const stepState = StepCore.ensureStepState();
 stepState.config.programGroups.push({ id: uid('pg'), name, programs: [] });
 inp.value = '';
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 });

 document.getElementById('btn-step-add-pchild')?.addEventListener('click', () => {
 const gid = document.getElementById('step-child-pgroup-select')?.value;
 const nameInp = document.getElementById('step-new-pchild-name');
 const colorInp = document.getElementById('step-new-pchild-color');
 const name = (nameInp?.value || '').trim();
 if (!gid || !name) return Core.showToast('Chọn Bộ Lớn và nhập tên Giáo Trình Con.');
 const stepState = StepCore.ensureStepState();
 const grp = stepState.config.programGroups.find((g) => g.id === gid);
 if (!grp) return;
 grp.programs.push({ id: uid('prog'), name, color: colorInp?.value || '#3F7D6A' });
 nameInp.value = '';
 StepCore.saveStepState(stepState);
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
 });

 document.getElementById('btn-tpl-collapse-all')?.addEventListener('click', () => {
 ui.templatesCollapsed = true;
 renderTemplatesEditor(StepCore.ensureStepState());
 });
 document.getElementById('btn-tpl-expand-all')?.addEventListener('click', () => {
 ui.templatesCollapsed = false;
 renderTemplatesEditor(StepCore.ensureStepState());
 });
 document.getElementById('btn-tpl-add-new')?.addEventListener('click', () => {
 const stepState = StepCore.ensureStepState();
 const newTpl = {
 id: uid('tpl'),
 name: `Template mới ${stepState.config.templates.length + 1}`,
 description: '',
 columns: [
 { key: 'step', label: 'Bước / Hoạt động' },
 { key: 'target', label: 'Mục tiêu' }
 ],
 rows: [{ step: 'Bước 1', target: 'Hoàn thành' }]
 };
 stepState.config.templates.push(newTpl);
 stepState.selectedTemplateId = newTpl.id;
 StepCore.saveStepState(stepState);
 renderTemplatesEditor(stepState);
 });
 }

 window.EP_StepExtra = { renderSettings };

 bindExtraEvents();
 if (window.EP_StepMain) window.EP_StepMain.renderAll();
})();