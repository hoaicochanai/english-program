/* ==========================================================================
   STEP TRACKER V6.2 [BETA MIRROR] — step-extra.js
   Tab 4 (Chi Tiết Hoạt Động Bài Học - Dynamic Template & Sync Tab 3),
   Tab 5 (Cấu Hình Chung, Master Template Cột Động, Slots 10 Màu, Bộ Giáo Trình)
   ========================================================================== */

(function () {
  'use strict';

  const C = window.StepCore;

  let selectedParentId = '';
  let selectedProgramId = '';
  let selectedLessonId = '';

  // ---------------- HELPERS ----------------
  function findLessonContext(lessonId) {
    const stages = C.state.stages || [];
    for (const st of stages) {
      for (const ls of (st.lessons || [])) {
        if (ls.id === lessonId) {
          const info = C.findProgramInfo(st.programId);
          return {
            stage: st,
            lesson: ls,
            programId: st.programId,
            parentId: info ? info.parentId : '',
            parentName: info ? info.parentName : '',
            programName: info ? info.program.name : st.programId
          };
        }
      }
    }
    return null;
  }

  function ensureLessonDetail(ls) {
    if (!C.state.lessonDetails) C.state.lessonDetails = {};
    if (!C.state.lessonDetails[ls.id]) {
      const tplList = C.state.templates || [];
      const tpl = tplList.find(t => t.id === ls.templateId) || tplList.find(t => t.isDefault) || tplList[0] || C.getDefaultTemplates()[0];
      C.state.lessonDetails[ls.id] = C.buildDetailFromTemplate(tpl);
      C.save();
    }
    return C.state.lessonDetails[ls.id];
  }

  // Mở trực tiếp Tab 4 từ Tab 1 hoặc Tab 3
  function openLessonDetail(lessonId) {
    const ctx = findLessonContext(lessonId);
    if (ctx) {
      selectedParentId = ctx.parentId;
      selectedProgramId = ctx.programId;
      selectedLessonId = ctx.lesson.id;
    }
    if (window.StepMain && typeof window.StepMain.switchTab === 'function') {
      window.StepMain.switchTab('detail');
    } else {
      renderDetailTab();
    }
  }

  // ---------------- TAB 4: CHI TIẾT HOẠT ĐỘNG BÀI HỌC ----------------
  function renderDetailTab() {
    const selParent = document.getElementById('detail-sel-parent');
    const selProg = document.getElementById('detail-sel-program');
    const selLesson = document.getElementById('detail-sel-lesson');
    const selTpl = document.getElementById('detail-sel-template');
    if (!selParent || !selProg || !selLesson || !selTpl) return;

    const groups = C.state.programGroups || [];
    if (!selectedParentId && groups.length > 0) selectedParentId = groups[0].id;
    if (groups.length > 0 && !groups.some(g => g.id === selectedParentId)) selectedParentId = groups[0].id;

    selParent.innerHTML = groups.map(g =>
      `<option value="${C.escapeHtml(g.id)}" ${g.id === selectedParentId ? 'selected' : ''}>${C.escapeHtml(g.name)}</option>`
    ).join('') || '<option value="">-- Chưa có Bộ Lớn --</option>';

    const currentGroup = groups.find(g => g.id === selectedParentId);
    const children = currentGroup ? (currentGroup.children || []) : [];
    if (!selectedProgramId && children.length > 0) selectedProgramId = children[0].id;
    if (children.length > 0 && !children.some(c => c.id === selectedProgramId)) selectedProgramId = children[0].id;

    selProg.innerHTML = children.map(c =>
      `<option value="${C.escapeHtml(c.id)}" ${c.id === selectedProgramId ? 'selected' : ''}>${C.escapeHtml(c.name)}</option>`
    ).join('') || '<option value="">-- Chưa có Giáo trình con --</option>';

    // Lấy danh sách bài học từ Tab 3 (stages) thuộc programId đang chọn
    const lessonsList = [];
    (C.state.stages || []).forEach(st => {
      if (st.programId === selectedProgramId) {
        (st.lessons || []).forEach(ls => {
          lessonsList.push({ stage: st, lesson: ls });
        });
      }
    });

    if (lessonsList.length === 0) {
      selectedLessonId = '';
      selLesson.innerHTML = '<option value="">-- Chưa có bài học (Thêm ở Tab 3) --</option>';
    } else {
      if (!selectedLessonId || !lessonsList.some(x => x.lesson.id === selectedLessonId)) {
        selectedLessonId = lessonsList[0].lesson.id;
      }
      selLesson.innerHTML = lessonsList.map(x => {
        const mark = x.lesson.done ? '✅ ' : '⏳ ';
        return `<option value="${C.escapeHtml(x.lesson.id)}" ${x.lesson.id === selectedLessonId ? 'selected' : ''}>${mark}${C.escapeHtml(x.lesson.name)} (${C.escapeHtml(x.stage.name)})</option>`;
      }).join('');
    }

    const templates = C.state.templates || [];
    selTpl.innerHTML = templates.map(t =>
      `<option value="${C.escapeHtml(t.id)}">${C.escapeHtml(t.name)} (${(t.columns || []).length} cột)</option>`
    ).join('');

    selParent.onchange = () => {
      selectedParentId = selParent.value;
      selectedProgramId = '';
      selectedLessonId = '';
      renderDetailTab();
    };
    selProg.onchange = () => {
      selectedProgramId = selProg.value;
      selectedLessonId = '';
      renderDetailTab();
    };
    selLesson.onchange = () => {
      selectedLessonId = selLesson.value;
      renderDetailTable();
    };

    renderDetailTable();
  }

  function renderDetailTable() {
    const thead = document.getElementById('detail-table-thead');
    const tbody = document.getElementById('detail-table-tbody');
    const metaEl = document.getElementById('detail-lesson-meta');
    const badgeEl = document.getElementById('detail-lesson-status-badge');
    const barEl = document.getElementById('detail-lesson-progress-bar');
    const selTpl = document.getElementById('detail-sel-template');

    if (!thead || !tbody) return;

    if (!selectedLessonId) {
      if (metaEl) metaEl.textContent = 'Chưa chọn bài học. Hãy thêm giai đoạn & bài học tại Tab 3 (Lộ Trình Giáo Trình).';
      if (badgeEl) { badgeEl.textContent = '0 / 0 bước'; badgeEl.className = 'badge-navy'; }
      if (barEl) barEl.style.width = '0%';
      thead.innerHTML = '<tr><th>Ngày / Bước</th><th>Trạng thái</th></tr>';
      tbody.innerHTML = '<tr><td colspan="2" style="color:#64748B;padding:16px;">Chưa có dữ liệu bài học.</td></tr>';
      return;
    }

    const ctx = findLessonContext(selectedLessonId);
    if (!ctx) return;

    const detail = ensureLessonDetail(ctx.lesson);
    if (selTpl && detail.templateId) selTpl.value = detail.templateId;

    const cols = detail.columns || [];
    const rows = detail.rows || [];
    const doneCount = rows.filter(r => r.done).length;
    const pct = rows.length > 0 ? Math.round((doneCount / rows.length) * 100) : 0;

    if (metaEl) {
      metaEl.innerHTML = `${C.escapeHtml(ctx.parentName)} → ${C.escapeHtml(ctx.programName)} → <span style="color:#002D62;">${C.escapeHtml(ctx.lesson.name)}</span> ` +
        `<span style="font-weight:400;color:#64748B;">(Template: ${C.escapeHtml(detail.templateName || 'Tùy chỉnh')})</span>`;
    }
    if (badgeEl) {
      badgeEl.textContent = `${doneCount} / ${rows.length} bước (${pct}%)` + (ctx.lesson.done ? ' · Done ✓' : '');
      badgeEl.className = ctx.lesson.done ? 'badge-good' : 'badge-warn';
    }
    if (barEl) barEl.style.width = pct + '%';

    // Render header động
    thead.innerHTML = `
      <tr>
        <th style="width:110px;">Ngày / Bước</th>
        ${cols.map(c => `<th>${C.escapeHtml(c.name)}</th>`).join('')}
        <th style="min-width:140px;">Ghi chú</th>
        <th style="width:65px;">Done</th>
        <th style="width:52px;">Xóa</th>
      </tr>
    `;

    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="${cols.length + 4}" style="color:#64748B;padding:14px;">Chưa có dòng hoạt động nào. Bấm <b>➕ Thêm dòng ngày</b>.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map((r, rIdx) => {
      const cellsHtml = cols.map(c => {
        const val = r.cells ? r.cells[c.id] : (c.type === 'checkbox' ? false : '');
        if (c.type === 'checkbox') {
          return `<td><input type="checkbox" ${val ? 'checked' : ''} data-dcell="${r.id}::${c.id}" data-dtype="checkbox" /></td>`;
        }
        return `<td><input type="text" value="${C.escapeHtml(val)}" data-dcell="${r.id}::${c.id}" data-dtype="text" /></td>`;
      }).join('');

      return `
        <tr class="${r.done ? 'row-done' : ''}">
          <td><input type="text" value="${C.escapeHtml(r.dayLabel)}" data-dlabel="${r.id}" style="text-align:center;font-weight:700;" /></td>
          ${cellsHtml}
          <td><input type="text" value="${C.escapeHtml(r.note || '')}" data-dnote="${r.id}" placeholder="Ghi chú..." /></td>
          <td><input type="checkbox" ${r.done ? 'checked' : ''} data-ddone="${r.id}" title="Đánh dấu hoàn thành dòng này" /></td>
          <td><button type="button" class="btn btn-sm btn-danger" data-ddel="${r.id}" title="Xóa dòng này">✕</button></td>
        </tr>
      `;
    }).join('');

    // Bind events
    tbody.querySelectorAll('[data-dlabel]').forEach(inp => {
      inp.onchange = () => {
        const row = detail.rows.find(x => x.id === inp.dataset.dlabel);
        if (row) { row.dayLabel = inp.value; C.save(); }
      };
    });

    tbody.querySelectorAll('[data-dnote]').forEach(inp => {
      inp.onchange = () => {
        const row = detail.rows.find(x => x.id === inp.dataset.dnote);
        if (row) { row.note = inp.value; C.save(); }
      };
    });

    tbody.querySelectorAll('[data-dcell]').forEach(el => {
      el.onchange = () => {
        const [rId, cId] = el.dataset.dcell.split('::');
        const row = detail.rows.find(x => x.id === rId);
        if (!row) return;
        if (!row.cells) row.cells = {};
        row.cells[cId] = (el.dataset.dtype === 'checkbox') ? el.checked : el.value;
        C.save();
      };
    });

    tbody.querySelectorAll('[data-ddone]').forEach(chk => {
      chk.onchange = () => {
        const row = detail.rows.find(x => x.id === chk.dataset.ddone);
        if (!row) return;
        row.done = chk.checked;
        // Nếu tất cả dòng đều done -> tự động đồng bộ Done sang Tab 3
        const allDone = detail.rows.length > 0 && detail.rows.every(x => x.done);
        if (allDone) ctx.lesson.done = true;
        C.save();
        renderDetailTable();
        if (window.StepMain) {
          window.StepMain.renderDashboard();
          window.StepMain.renderCurriculum();
        }
      };
    });

    tbody.querySelectorAll('[data-ddel]').forEach(btn => {
      btn.onclick = () => {
        const rId = btn.dataset.ddel;
        detail.rows = detail.rows.filter(x => x.id !== rId);
        C.save();
        renderDetailTable();
        if (window.StepMain) window.StepMain.renderDashboard();
      };
    });
  }

  function bindDetailToolbarEvents() {
    const btnAddRow = document.getElementById('btn-detail-add-row');
    const btnApplyTpl = document.getElementById('btn-detail-apply-tpl');
    const btnQuickComplete = document.getElementById('btn-detail-quick-complete');

    if (btnAddRow) {
      btnAddRow.onclick = () => {
        if (!selectedLessonId) return;
        const ctx = findLessonContext(selectedLessonId);
        if (!ctx) return;
        const detail = ensureLessonDetail(ctx.lesson);
        const cells = {};
        (detail.columns || []).forEach(c => {
          cells[c.id] = c.type === 'text' ? (c.defaultValue || '') : false;
        });
        detail.rows.push({
          id: C.uid('row'),
          dayLabel: 'Ngày ' + (detail.rows.length + 1),
          cells,
          done: false,
          note: ''
        });
        C.save();
        renderDetailTable();
      };
    }

    if (btnApplyTpl) {
      btnApplyTpl.onclick = () => {
        if (!selectedLessonId) return;
        const selTpl = document.getElementById('detail-sel-template');
        const tplId = selTpl ? selTpl.value : '';
        const tpl = (C.state.templates || []).find(t => t.id === tplId);
        const ctx = findLessonContext(selectedLessonId);
        if (!tpl || !ctx) return;

        C.openDoubleConfirm(
          '🧩 Áp Dụng Template Mới',
          `Áp dụng "${tpl.name}" sẽ tạo lại bảng chi tiết hoạt động cho bài "${ctx.lesson.name}".`,
          () => {
            ctx.lesson.templateId = tpl.id;
            C.state.lessonDetails[ctx.lesson.id] = C.buildDetailFromTemplate(tpl);
            C.save();
            renderDetailTable();
            if (window.StepMain) window.StepMain.renderDashboard();
          }
        );
      };
    }

    if (btnQuickComplete) {
      btnQuickComplete.onclick = () => {
        if (!selectedLessonId) return;
        const ctx = findLessonContext(selectedLessonId);
        if (!ctx) return;
        const detail = ensureLessonDetail(ctx.lesson);
        detail.rows.forEach(r => {
          r.done = true;
          (detail.columns || []).forEach(c => {
            if (c.type === 'checkbox') r.cells[c.id] = true;
          });
        });
        ctx.lesson.done = true;
        C.save();
        renderDetailTab();
        if (window.StepMain) {
          window.StepMain.renderDashboard();
          window.StepMain.renderCurriculum();
        }
      };
    }
  }

  // ---------------- TAB 5: CẤU HÌNH & MASTER TEMPLATE ----------------
  function renderSettingsTab() {
    const inpStart = document.getElementById('step-cfg-start-date');
    const inpMins = document.getElementById('step-cfg-slot-mins');
    const inpTarget = document.getElementById('step-cfg-weekly-target');
    if (inpStart) inpStart.value = C.state.startDate || '07/09/2026';
    if (inpMins) inpMins.value = C.state.slotMins || 25;
    if (inpTarget) inpTarget.value = C.state.weeklyTargetHours || 15;

    renderTemplatesManager();
    renderSlotsManager();
    renderProgramGroupsManager();
  }

  // Master Template Lộ Trình Bài Học (Cột Động)
  function renderTemplatesManager() {
    const box = document.getElementById('step-templates-container');
    if (!box) return;
    const templates = C.state.templates || [];

    box.innerHTML = templates.map(tpl => {
      const colsHtml = (tpl.columns || []).map(col => `
        <div class="tpl-col-chip">
          <input type="text" value="${C.escapeHtml(col.name)}" data-tpl-col-name="${tpl.id}::${col.id}" style="width:110px;border:none;font-weight:600;font-size:12px;background:transparent;" title="Sửa tên cột" />
          <select data-tpl-col-type="${tpl.id}::${col.id}" style="font-size:11px;padding:1px 3px;border:1px solid #CBD5E1;border-radius:4px;">
            <option value="checkbox" ${col.type === 'checkbox' ? 'selected' : ''}>☑ Tick</option>
            <option value="text" ${col.type === 'text' ? 'selected' : ''}>✎ Chữ</option>
          </select>
          <button type="button" class="btn btn-sm" style="padding:1px 5px;color:#991B1B;border-color:#FCA5A5;" data-tpl-col-del="${tpl.id}::${col.id}" title="Xóa cột">✕</button>
        </div>
      `).join('');

      return `
        <div class="tpl-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:1;">
              <input type="text" value="${C.escapeHtml(tpl.name)}" data-tpl-name="${tpl.id}" style="font-weight:700;color:var(--navy);min-width:210px;padding:4px 8px;border:1px solid #CBD5E1;border-radius:5px;" />
              <label style="font-size:12px;display:inline-flex;align-items:center;gap:4px;">
                Số dòng mặc định:
                <input type="number" min="1" max="100" value="${tpl.rowsCount || 15}" data-tpl-rows="${tpl.id}" style="width:60px;padding:3px 5px;border:1px solid #CBD5E1;border-radius:4px;" />
              </label>
              ${tpl.isDefault ? '<span class="badge-good">Mặc định</span>' : `<button type="button" class="btn btn-sm" data-tpl-default="${tpl.id}">Đặt mặc định</button>`}
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-sm btn-navy" data-tpl-add-col="${tpl.id}">➕ Thêm cột</button>
              ${templates.length > 1 ? `<button type="button" class="btn btn-sm btn-danger" data-tpl-del="${tpl.id}">🗑 Xóa</button>` : ''}
            </div>
          </div>
          <div>${colsHtml}</div>
        </div>
      `;
    }).join('');

    box.querySelectorAll('[data-tpl-name]').forEach(inp => {
      inp.onchange = () => {
        const t = templates.find(x => x.id === inp.dataset.tplName);
        if (t) { t.name = inp.value.trim() || t.name; C.save(); }
      };
    });
    box.querySelectorAll('[data-tpl-rows]').forEach(inp => {
      inp.onchange = () => {
        const t = templates.find(x => x.id === inp.dataset.tplRows);
        if (t) { t.rowsCount = Math.max(1, Math.min(100, parseInt(inp.value, 10) || 15)); C.save(); }
      };
    });
    box.querySelectorAll('[data-tpl-default]').forEach(btn => {
      btn.onclick = () => {
        templates.forEach(t => { t.isDefault = (t.id === btn.dataset.tplDefault); });
        C.save();
        renderTemplatesManager();
      };
    });
    box.querySelectorAll('[data-tpl-add-col]').forEach(btn => {
      btn.onclick = () => {
        const t = templates.find(x => x.id === btn.dataset.tplAddCol);
        if (!t) return;
        t.columns.push({ id: C.uid('col'), name: 'Hoạt động mới', type: 'checkbox', defaultValue: false });
        C.save();
        renderTemplatesManager();
      };
    });
    box.querySelectorAll('[data-tpl-del]').forEach(btn => {
      btn.onclick = () => {
        const tid = btn.dataset.tplDel;
        C.openDoubleConfirm('🗑️ Xóa Template', 'Bạn có chắc muốn xóa mẫu Master Template này?', () => {
          C.state.templates = templates.filter(x => x.id !== tid);
          if (!C.state.templates.some(x => x.isDefault) && C.state.templates.length > 0) {
            C.state.templates[0].isDefault = true;
          }
          C.save();
          renderTemplatesManager();
        });
      };
    });
    box.querySelectorAll('[data-tpl-col-name]').forEach(inp => {
      inp.onchange = () => {
        const [tid, cid] = inp.dataset.tplColName.split('::');
        const t = templates.find(x => x.id === tid);
        const col = t && t.columns.find(c => c.id === cid);
        if (col) { col.name = inp.value.trim() || col.name; C.save(); }
      };
    });
    box.querySelectorAll('[data-tpl-col-type]').forEach(sel => {
      sel.onchange = () => {
        const [tid, cid] = sel.dataset.tplColType.split('::');
        const t = templates.find(x => x.id === tid);
        const col = t && t.columns.find(c => c.id === cid);
        if (col) {
          col.type = sel.value === 'text' ? 'text' : 'checkbox';
          col.defaultValue = col.type === 'text' ? '' : false;
          C.save();
        }
      };
    });
    box.querySelectorAll('[data-tpl-col-del]').forEach(btn => {
      btn.onclick = () => {
        const [tid, cid] = btn.dataset.tplColDel.split('::');
        const t = templates.find(x => x.id === tid);
        if (!t || t.columns.length <= 1) return;
        t.columns = t.columns.filter(c => c.id !== cid);
        C.save();
        renderTemplatesManager();
      };
    });
  }

  // Danh sách Slot linh hoạt (10 màu khoa học)
  function renderSlotsManager() {
    const tbody = document.getElementById('step-slots-tbody');
    if (!tbody) return;
    const slots = C.state.slots || [];

    tbody.innerHTML = slots.map((s, idx) => {
      const swatches = C.SCIENTIFIC_COLORS.map(hex =>
        `<button type="button" class="swatch-btn ${s.color === hex ? 'active' : ''}" style="background:${hex};" data-slot-swatch="${s.id}::${hex}" title="${hex}"></button>`
      ).join('');
      return `
        <tr>
          <td>${idx + 1}</td>
          <td><input type="text" value="${C.escapeHtml(s.where)}" data-slot-where="${s.id}" style="width:100%;" /></td>
          <td><input type="text" value="${C.escapeHtml(s.name)}" data-slot-name="${s.id}" style="width:100%;font-weight:600;" /></td>
          <td>
            <div class="swatch-row">
              ${swatches}
              <input type="color" value="${C.escapeHtml(s.color || '#3F7D6A')}" data-slot-color="${s.id}" style="width:26px;height:22px;border:1px solid #CBD5E1;border-radius:4px;cursor:pointer;" />
            </div>
          </td>
          <td><label style="cursor:pointer;"><input type="checkbox" ${s.enabled !== false ? 'checked' : ''} data-slot-enable="${s.id}" /> Bật</label></td>
          <td><button type="button" class="btn btn-sm btn-danger" data-slot-del="${s.id}">✕</button></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-slot-where]').forEach(inp => {
      inp.onchange = () => {
        const s = slots.find(x => x.id === inp.dataset.slotWhere);
        if (s) { s.where = inp.value; C.save(); if (window.StepMain) window.StepMain.renderWeeklySheet(); }
      };
    });
    tbody.querySelectorAll('[data-slot-name]').forEach(inp => {
      inp.onchange = () => {
        const s = slots.find(x => x.id === inp.dataset.slotName);
        if (s) { s.name = inp.value; C.save(); if (window.StepMain) window.StepMain.renderWeeklySheet(); }
      };
    });
    tbody.querySelectorAll('[data-slot-color]').forEach(inp => {
      inp.onchange = () => {
        const s = slots.find(x => x.id === inp.dataset.slotColor);
        if (s) { s.color = inp.value; C.save(); renderSlotsManager(); if (window.StepMain) window.StepMain.renderWeeklySheet(); }
      };
    });
    tbody.querySelectorAll('[data-slot-swatch]').forEach(btn => {
      btn.onclick = () => {
        const [sid, hex] = btn.dataset.slotSwatch.split('::');
        const s = slots.find(x => x.id === sid);
        if (s) { s.color = hex; C.save(); renderSlotsManager(); if (window.StepMain) window.StepMain.renderWeeklySheet(); }
      };
    });
    tbody.querySelectorAll('[data-slot-enable]').forEach(chk => {
      chk.onchange = () => {
        const s = slots.find(x => x.id === chk.dataset.slotEnable);
        if (s) { s.enabled = chk.checked; C.save(); if (window.StepMain) window.StepMain.renderWeeklySheet(); }
      };
    });
    tbody.querySelectorAll('[data-slot-del]').forEach(btn => {
      btn.onclick = () => {
        const sid = btn.dataset.slotDel;
        C.openDoubleConfirm('🗑️ Xóa Slot', 'Bạn có chắc muốn xóa Slot này khỏi lịch chấm công?', () => {
          C.state.slots = slots.filter(x => x.id !== sid);
          C.save();
          renderSlotsManager();
          if (window.StepMain) window.StepMain.renderWeeklySheet();
        });
      };
    });
  }

  // Quản lý Bộ Giáo Trình Lớn & Con
  function renderProgramGroupsManager() {
    const selParent = document.getElementById('step-child-pgroup-select');
    const tree = document.getElementById('step-program-groups-tree');
    const groups = C.state.programGroups || [];

    if (selParent) {
      selParent.innerHTML = groups.map(g => `<option value="${C.escapeHtml(g.id)}">${C.escapeHtml(g.name)}</option>`).join('');
    }
    if (!tree) return;

    tree.innerHTML = groups.map(g => {
      const childrenHtml = (g.children || []).map(c => `
        <div style="display:flex;align-items:center;justify-content:space-between;padding:5px 8px;border:1px solid #E2E8F0;border-radius:6px;margin:4px 0;background:#fff;">
          <div style="display:flex;align-items:center;gap:8px;">
            <input type="color" value="${C.escapeHtml(c.color || '#3F7D6A')}" data-prog-color="${g.id}::${c.id}" style="width:24px;height:22px;border:none;cursor:pointer;" />
            <input type="text" value="${C.escapeHtml(c.name)}" data-prog-name="${g.id}::${c.id}" style="border:1px solid #CBD5E1;border-radius:4px;padding:2px 6px;font-weight:600;font-size:12.5px;" />
          </div>
          <button type="button" class="btn btn-sm btn-danger" data-prog-del="${g.id}::${c.id}">✕</button>
        </div>
      `).join('');

      return `
        <div class="tpl-card" style="margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong style="color:var(--navy);">${C.escapeHtml(g.name)}</strong>
            ${groups.length > 1 ? `<button type="button" class="btn btn-sm btn-danger" data-pgroup-del="${g.id}">🗑 Xóa Bộ Lớn</button>` : ''}
          </div>
          ${childrenHtml || '<div style="font-size:12px;color:#64748B;">Chưa có giáo trình con.</div>'}
        </div>
      `;
    }).join('');

    tree.querySelectorAll('[data-prog-color]').forEach(inp => {
      inp.onchange = () => {
        const [gid, cid] = inp.dataset.progColor.split('::');
        const g = groups.find(x => x.id === gid);
        const c = g && g.children.find(x => x.id === cid);
        if (c) { c.color = inp.value; C.save(); if (window.StepMain) { window.StepMain.renderDashboard(); window.StepMain.renderCurriculum(); } }
      };
    });
    tree.querySelectorAll('[data-prog-name]').forEach(inp => {
      inp.onchange = () => {
        const [gid, cid] = inp.dataset.progName.split('::');
        const g = groups.find(x => x.id === gid);
        const c = g && g.children.find(x => x.id === cid);
        if (c) { c.name = inp.value.trim() || c.name; C.save(); if (window.StepMain) { window.StepMain.renderDashboard(); window.StepMain.renderWeeklySheet(); window.StepMain.renderCurriculum(); } }
      };
    });
    tree.querySelectorAll('[data-prog-del]').forEach(btn => {
      btn.onclick = () => {
        const [gid, cid] = btn.dataset.progDel.split('::');
        C.openDoubleConfirm('🗑️ Xóa Giáo Trình Con', 'Xóa giáo trình con này khỏi danh sách?', () => {
          const g = groups.find(x => x.id === gid);
          if (g) g.children = g.children.filter(x => x.id !== cid);
          C.save();
          renderProgramGroupsManager();
        });
      };
    });
    tree.querySelectorAll('[data-pgroup-del]').forEach(btn => {
      btn.onclick = () => {
        const gid = btn.dataset.pgroupDel;
        C.openDoubleConfirm('🗑️ Xóa Bộ Giáo Trình Lớn', 'Xóa toàn bộ Bộ Giáo Trình Lớn này?', () => {
          C.state.programGroups = groups.filter(x => x.id !== gid);
          C.save();
          renderProgramGroupsManager();
        });
      };
    });
  }

  function bindSettingsEvents() {
    const btnSaveGeneral = document.getElementById('btn-step-save-general');
    const btnAddTpl = document.getElementById('btn-tpl-add-new');
    const btnAddSlot = document.getElementById('btn-step-add-slot');
    const btnResetColors = document.getElementById('btn-step-reset-slot-colors');
    const btnAddPGroup = document.getElementById('btn-step-add-pgroup');
    const btnAddPChild = document.getElementById('btn-step-add-pchild');

    if (btnSaveGeneral) {
      btnSaveGeneral.onclick = () => {
        C.state.startDate = (document.getElementById('step-cfg-start-date').value || '07/09/2026').trim();
        C.state.slotMins = Math.max(5, Math.min(180, parseInt(document.getElementById('step-cfg-slot-mins').value, 10) || 25));
        C.state.weeklyTargetHours = Math.max(1, Math.min(100, parseFloat(document.getElementById('step-cfg-weekly-target').value) || 15));
        C.save();
        if (window.StepMain) {
          window.StepMain.renderDashboard();
          window.StepMain.renderWeeklySheet();
        }
        alert('Đã lưu tham số chung!');
      };
    }

    if (btnAddTpl) {
      btnAddTpl.onclick = () => {
        C.state.templates.push({
          id: C.uid('tpl'),
          name: 'Template mới ' + (C.state.templates.length + 1),
          isDefault: false,
          rowsCount: 15,
          columns: [
            { id: C.uid('col'), name: 'Hoạt động 1', type: 'checkbox', defaultValue: false },
            { id: C.uid('col'), name: 'Ghi chú / Tốc độ', type: 'text', defaultValue: '' }
          ]
        });
        C.save();
        renderTemplatesManager();
      };
    }

    if (btnAddSlot) {
      btnAddSlot.onclick = () => {
        const idx = C.state.slots.length;
        C.state.slots.push({
          id: C.uid('slot'),
          where: 'Khác',
          name: 'Slot ' + (idx + 1),
          color: C.SCIENTIFIC_COLORS[idx % C.SCIENTIFIC_COLORS.length],
          enabled: true
        });
        C.save();
        renderSlotsManager();
        if (window.StepMain) window.StepMain.renderWeeklySheet();
      };
    }

    if (btnResetColors) {
      btnResetColors.onclick = () => {
        C.state.slots.forEach((s, i) => {
          s.color = C.SCIENTIFIC_COLORS[i % C.SCIENTIFIC_COLORS.length];
        });
        C.save();
        renderSlotsManager();
        if (window.StepMain) window.StepMain.renderWeeklySheet();
      };
    }

    if (btnAddPGroup) {
      btnAddPGroup.onclick = () => {
        const inp = document.getElementById('step-new-pgroup-name');
        const name = (inp.value || '').trim();
        if (!name) return;
        C.state.programGroups.push({ id: C.uid('pg'), name, children: [] });
        inp.value = '';
        C.save();
        renderProgramGroupsManager();
      };
    }

    if (btnAddPChild) {
      btnAddPChild.onclick = () => {
        const gid = document.getElementById('step-child-pgroup-select').value;
        const nameInp = document.getElementById('step-new-pchild-name');
        const colorInp = document.getElementById('step-new-pchild-color');
        const name = (nameInp.value || '').trim();
        if (!gid || !name) return;
        const g = C.state.programGroups.find(x => x.id === gid);
        if (!g) return;
        g.children.push({ id: C.uid('prog'), name, color: colorInp.value || '#3F7D6A' });
        nameInp.value = '';
        C.save();
        renderProgramGroupsManager();
      };
    }
  }

  function initStepExtra() {
    bindDetailToolbarEvents();
    bindSettingsEvents();
  }

  window.StepExtra = {
    init: initStepExtra,
    renderDetailTab,
    renderSettingsTab,
    openLessonDetail
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStepExtra);
  } else {
    initStepExtra();
  }
})();
