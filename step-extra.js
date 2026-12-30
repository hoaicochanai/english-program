(function () {
 'use strict';

 const C = window.EP_Core;
 const SC = window.EP_StepCore;
 if (!C || !SC) return;

 let dcBusy = false;
 let dcStep = 1;
 let dcAction = null;

 let selectedParentId = null;
 const stageCollapseState = {};

 // Universal section accordion state across all 5 tabs (default open)
 const secAccState = {
  'dash-kpi': true,
  'dash-active': true,
  'dash-chart': true,
  'weekly-grid': true,
  'curr-stats': true,
  'curr-roadmap': true,
  'act-main': true,
  'templates-card': true
 };

 // Tab 4 State (Activity Details)
 let actParentId = null;
 let actProgramId = null;
 let actLessonId = null;

 // Tab 5 Tier 1 & Tier 2 Accordion State
 let cfgTier1Section = 'system'; // 'system' | 'templates'
 const cfgAccState = { general: true, slots: true, curricula: true };
 let selectedTemplateId = null;

 function escapeHTML(str) {
  return String(str || '')
   .replace(/&/g, '&amp;')
   .replace(/</g, '&lt;')
   .replace(/>/g, '&gt;')
   .replace(/"/g, '&quot;');
 }

 function closeDoubleConfirm() {
  const modal = document.getElementById('modal-step-double-confirm');
  if (modal) modal.classList.remove('open');
  dcBusy = false;
  dcStep = 1;
  dcAction = null;
 }

 function openDoubleConfirm(title, step1Html, step2Html, onConfirm) {
  if (dcBusy) return;
  const modal = document.getElementById('modal-step-double-confirm');
  if (!modal) {
   if (window.confirm(step1Html.replace(/<[^>]+>/g, '')) && window.confirm(step2Html.replace(/<[^>]+>/g, ''))) {
    onConfirm();
   }
   return;
  }

  dcBusy = true;
  dcStep = 1;
  dcAction = onConfirm;

  const titleEl = document.getElementById('step-dc-title');
  const badgeEl = document.getElementById('step-dc-step-badge');
  const msgEl = document.getElementById('step-dc-message');
  const nextBtn = document.getElementById('btn-step-dc-next');
  const cancelBtn = document.getElementById('btn-step-dc-cancel');
  const closeBtn = document.getElementById('btn-step-dc-close');

  titleEl.textContent = title;
  badgeEl.textContent = 'Xác nhận lần 1 / 2';
  badgeEl.className = 'badge badge-warn';
  msgEl.innerHTML = step1Html;
  nextBtn.textContent = 'Tiếp tục tới Bước 2 →';
  nextBtn.className = 'btn btn-outline';

  modal.classList.add('open');

  cancelBtn.onclick = closeDoubleConfirm;
  closeBtn.onclick = closeDoubleConfirm;
  nextBtn.onclick = () => {
   if (dcStep === 1) {
    dcStep = 2;
    badgeEl.textContent = 'Xác nhận lần 2 / 2 (Chốt thao tác)';
    badgeEl.className = 'badge badge-danger';
    msgEl.innerHTML = step2Html;
    nextBtn.textContent = '✅ Xác nhận thực hiện ngay';
    nextBtn.className = 'btn btn-danger';
   } else if (dcStep === 2) {
    const fn = dcAction;
    closeDoubleConfirm();
    if (typeof fn === 'function') fn();
   }
  };
 }

 function applySectionAccordions() {
  Object.keys(secAccState).forEach(key => {
   const isOpen = secAccState[key] !== false;
   const card = document.querySelector(`[data-sec-acc="${key}"]`);
   const header = document.querySelector(`[data-sec-acc-toggle="${key}"]`);
   const chev = document.querySelector(`[data-sec-chevron="${key}"]`);
   if (card) card.classList.toggle('is-collapsed', !isOpen);
   if (header) header.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
   if (chev) chev.textContent = isOpen ? '▾' : '▸';
  });
 }

 function switchTab(tabName) {
  document.querySelectorAll('[data-step-tab]').forEach(btn => {
   btn.classList.toggle('active', btn.getAttribute('data-step-tab') === tabName);
  });
  document.querySelectorAll('.tab-pane').forEach(pane => {
   pane.classList.toggle('active', pane.id === `step-pane-${tabName}`);
  });
  if (tabName === 'dashboard' && window.EP_StepMain && window.EP_StepMain.renderDashboard) {
   window.EP_StepMain.renderDashboard();
  }
  if (tabName === 'weekly' && window.EP_StepMain && window.EP_StepMain.renderWeeklySheet) {
   window.EP_StepMain.renderWeeklySheet();
  }
  if (tabName === 'curriculum') renderTab2();
  if (tabName === 'activity') renderActivityTab();
  if (tabName === 'settings') renderSettings();
  applySectionAccordions();
 }

 function getProgramFullName(step, progId) {
  const p = (step.programs || []).find(x => x.id === progId);
  if (!p) return 'Unknown';
  const g = (step.programParents || []).find(x => x.id === p.parentId);
  return g ? `${g.name} › ${p.name}` : p.name;
 }

 function buildSwatchRowHTML(currentHex, attrName, attrVal) {
  const curUpper = String(currentHex || '').toUpperCase();
  return `<div class="swatch-row">` +
   SC.SCIENTIFIC_PALETTE.map(c => {
    const isActive = c.hex.toUpperCase() === curUpper ? 'active' : '';
    return `<button type="button" class="swatch-btn ${isActive}" style="background:${c.hex};" title="${c.name} (${c.hex})" ${attrName}="${attrVal}" data-swatch-hex="${c.hex}"></button>`;
   }).join('') +
   `</div>`;
 }

 // ==========================================
 // TAB 3: LỘ TRÌNH GIÁO TRÌNH
 // ==========================================
 function renderTab2() {
  const db = SC.ensureStepState();
  const step = db.step;
  const lang = C.getLang();

  const statsTbody = document.getElementById('step-curriculum-stats-tbody');
  if (statsTbody) {
   const breakdown = SC.computeCurriculumBreakdown(step);
   statsTbody.innerHTML = (step.programs || []).map(p => {
    const parent = (step.programParents || []).find(g => g.id === p.parentId);
    const st = breakdown[p.id] || { hours: 0, days: new Set(), goodSlots: 0 };
    const dayCount = st.days ? st.days.size : 0;
    return `
     <tr>
      <td style="font-weight:700;color:var(--navy);">${parent ? escapeHTML(parent.name) : '—'}</td>
      <td>
       <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${p.color || '#3F7D6A'};margin-right:6px;"></span>
       <span style="font-weight:700;">${escapeHTML(p.name)}</span>
      </td>
      <td style="font-weight:800;color:var(--good);">${st.hours.toFixed(1)} ${lang === 'en' ? 'hrs' : 'giờ'}</td>
      <td>${dayCount} ${lang === 'en' ? 'days' : 'ngày'}</td>
      <td><span class="badge badge-navy">${st.goodSlots} Slot</span></td>
     </tr>`;
   }).join('');
  }

  const tabsBar = document.getElementById('step-parent-tabs-bar');
  const container = document.getElementById('step-stages-container');
  if (!container) return;

  const parents = step.programParents || [];
  if (!parents.length) {
   if (tabsBar) tabsBar.innerHTML = '';
   container.innerHTML = `<div style="padding:14px;text-align:center;color:var(--text-muted);">Chưa có Bộ Giáo Trình Lớn nào.</div>`;
   return;
  }

  if (!selectedParentId || !parents.some(p => p.id === selectedParentId)) {
   selectedParentId = parents[0].id;
  }

  const progToParent = new Map((step.programs || []).map(p => [p.id, p.parentId]));

  if (tabsBar) {
   tabsBar.innerHTML = parents.map(parent => {
    const pStages = (step.stages || []).filter(st => progToParent.get(st.programId) === parent.id);
    const doneStages = pStages.filter(st => {
     const total = (st.lessons || []).length;
     const done = (st.lessons || []).filter(l => l.done).length;
     return total > 0 && done === total;
    }).length;
    const isActive = parent.id === selectedParentId;
    return `
     <button type="button" class="parent-tab-btn ${isActive ? 'active' : ''}" data-select-parent="${parent.id}">
      <span>📁 ${escapeHTML(parent.name)}</span>
      <span class="ptab-count">${doneStages}/${pStages.length} GĐ</span>
     </button>`;
   }).join('');

   tabsBar.querySelectorAll('[data-select-parent]').forEach(btn => {
    btn.onclick = () => {
     selectedParentId = btn.getAttribute('data-select-parent');
     renderTab2();
    };
   });
  }

  const activeParent = parents.find(p => p.id === selectedParentId) || parents[0];
  const parentStages = [];
  (step.stages || []).forEach((st, globalIdx) => {
   if (progToParent.get(st.programId) === activeParent.id) {
    parentStages.push({ st, globalIdx });
   }
  });

  if (!parentStages.length) {
   container.innerHTML = `
    <div style="padding:16px;text-align:center;color:var(--text-muted);font-size:0.86rem;background:#F8FAFC;border:1px dashed var(--border);border-radius:8px;">
     Chưa có giai đoạn nào trong Bộ Lớn <b>${escapeHTML(activeParent.name)}</b>. Bấm <b>"➕ Thêm giai đoạn"</b> ở góc trên để tạo lộ trình cho bộ này.
    </div>`;
   return;
  }

  let prevStagesAllCompleted = true;

  container.innerHTML = parentStages.map((entry, localIdx) => {
   const st = entry.st;
   const gIdx = entry.globalIdx;
   const stageKey = st.id || `stage_${gIdx}`;
   const prog = (step.programs || []).find(p => p.id === st.programId);
   const badgeColor = prog && prog.color ? prog.color : (activeParent.toneColor || '#3F7D6A');
   const totalLessons = (st.lessons || []).length;
   const doneLessons = (st.lessons || []).filter(l => l.done).length;
   const isStageDone = totalLessons > 0 && doneLessons === totalLessons;

   const isUnlocked = prevStagesAllCompleted;
   prevStagesAllCompleted = prevStagesAllCompleted && isStageDone;

   if (typeof stageCollapseState[stageKey] === 'undefined') {
    stageCollapseState[stageKey] = isStageDone || !isUnlocked;
   }
   const isCollapsed = Boolean(stageCollapseState[stageKey]);

   let statusBadgeHtml = '';
   if (!isUnlocked) {
    statusBadgeHtml = `<span class="badge badge-warn" title="Cần hoàn thành 100% Giai đoạn ${localIdx} trước">🔒 Chờ xong GĐ ${localIdx} (${doneLessons}/${totalLessons})</span>`;
   } else if (isStageDone) {
    statusBadgeHtml = `<span class="badge badge-good">✅ Hoàn thành (${doneLessons}/${totalLessons})</span>`;
   } else {
    statusBadgeHtml = `<span class="badge badge-navy">▶ Đang học: ${doneLessons}/${totalLessons}</span>`;
   }

   const lessonsHTML = (st.lessons || []).map((ls, lIdx) => {
    const done = Boolean(ls.done);
    const disableCheck = !isUnlocked && !done;
    return `
     <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:5px 8px;border-radius:5px;border:1px solid ${done ? '#A7F3D0' : 'var(--border-light)'};background:${done ? '#EAFBF0' : (disableCheck ? '#F1F5F9' : '#fff')};margin-bottom:4px;">
      <label style="display:inline-flex;align-items:center;gap:6px;cursor:${disableCheck ? 'not-allowed' : 'pointer'};flex:1;min-width:190px;opacity:${disableCheck ? '0.68' : '1'};">
       <input type="checkbox" data-stage-idx="${gIdx}" data-lesson-idx="${lIdx}" ${done ? 'checked' : ''} ${disableCheck ? 'disabled title="Cần hoàn thành Giai đoạn trước để mở khóa"' : ''} />
       <span style="font-size:0.76rem;color:var(--text-muted);font-weight:700;">#${lIdx + 1}</span>
       <span style="font-weight:700;font-size:0.86rem;color:${done ? 'var(--good)' : '#1A1A1A'};">${escapeHTML(ls.title)}</span>
       ${done ? '<span title="Đã hoàn thành">🔒</span>' : ''}
      </label>
      <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
       <input type="text" class="form-control" style="padding:2px 6px;font-size:0.78rem;width:190px;height:26px;" placeholder="Ghi chú ngắn..." value="${escapeHTML(ls.note || '')}" data-lesson-note-s="${gIdx}" data-lesson-note-l="${lIdx}" />
       <button type="button" class="btn btn-xs btn-subtle" title="Đẩy lên" data-move-lesson="up" data-ms="${gIdx}" data-ml="${lIdx}" ${lIdx === 0 ? 'disabled' : ''}>↑</button>
       <button type="button" class="btn btn-xs btn-subtle" title="Đẩy xuống" data-move-lesson="down" data-ms="${gIdx}" data-ml="${lIdx}" ${lIdx === totalLessons - 1 ? 'disabled' : ''}>↓</button>
       <button type="button" class="btn btn-xs btn-subtle" title="Xóa bài" data-del-lesson-s="${gIdx}" data-del-lesson-l="${lIdx}">×</button>
      </div>
     </div>`;
   }).join('');

   return `
    <div class="${!isUnlocked ? 'stage-locked-box' : ''}" style="border:1.5px solid var(--border);border-left:5px solid ${isUnlocked ? badgeColor : '#94A3B8'};border-radius:7px;padding:10px 12px;margin-bottom:10px;background:#fff;">
     <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;${isCollapsed ? '' : 'margin-bottom:8px;'}">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:1;">
       <button type="button" class="btn btn-xs btn-outline" data-toggle-stage-collapse="${stageKey}" title="${isCollapsed ? 'Mở danh sách bài học' : 'Thu gọn danh sách bài học'}">
        ${isCollapsed ? '▸ Mở' : '▾ Ẩn'}
       </button>
       <span class="block-tag">Giai đoạn ${localIdx + 1}</span>
       <span class="badge badge-navy">${prog ? escapeHTML(prog.name) : '—'}</span>
       <input type="text" class="form-control" style="max-width:260px;font-weight:700;color:var(--navy);padding:3px 8px;height:30px;" value="${escapeHTML(st.name || `Giai đoạn ${localIdx + 1}`)}" data-edit-stage-name="${gIdx}" />
       ${statusBadgeHtml}
      </div>
      <div style="display:flex;gap:5px;align-items:center;">
       <button type="button" class="btn btn-xs btn-outline" data-append-lessons="${gIdx}">➕ Dán thêm bài</button>
       <button type="button" class="btn btn-xs btn-danger" data-del-stage="${gIdx}">✖ Xóa giai đoạn</button>
      </div>
     </div>
     ${!isCollapsed ? `
      ${st.goal ? `<div style="font-size:0.83rem;color:var(--text-muted);margin-bottom:8px;">🎯 ${escapeHTML(st.goal)}</div>` : ''}
      ${!isUnlocked ? `<div style="font-size:0.81rem;color:#92400E;background:#FEF3C7;border:1px solid #FCD34D;padding:6px 10px;border-radius:5px;margin-bottom:8px;">🔒 Giai đoạn này đang tạm khóa tick học. Hãy hoàn thành toàn bộ bài của <b>Giai đoạn ${localIdx}</b> trong cùng bộ <b>${escapeHTML(activeParent.name)}</b> để tự động mở khóa.</div>` : ''}
      <div>${lessonsHTML}</div>
     ` : ''}
    </div>`;
  }).join('');

  container.querySelectorAll('[data-toggle-stage-collapse]').forEach(btn => {
   btn.onclick = () => {
    const key = btn.getAttribute('data-toggle-stage-collapse');
    stageCollapseState[key] = !stageCollapseState[key];
    renderTab2();
   };
  });

  container.querySelectorAll('[data-edit-stage-name]').forEach(inp => {
   inp.onchange = () => {
    const sIdx = Number(inp.getAttribute('data-edit-stage-name'));
    const cur = SC.ensureStepState();
    if (cur.step.stages[sIdx] && inp.value.trim()) {
     cur.step.stages[sIdx].name = inp.value.trim();
     C.saveMasterDB(cur);
    }
   };
  });

  container.querySelectorAll('[data-stage-idx]').forEach(chk => {
   chk.onchange = () => {
    const sIdx = Number(chk.getAttribute('data-stage-idx'));
    const lIdx = Number(chk.getAttribute('data-lesson-idx'));
    const cur = SC.ensureStepState();
    const lesson = cur.step.stages[sIdx] && cur.step.stages[sIdx].lessons[lIdx];
    if (!lesson) return;

    if (chk.checked) {
     lesson.done = true;
     const st = cur.step.stages[sIdx];
     const allDoneNow = st.lessons.length > 0 && st.lessons.every(x => x.done);
     if (allDoneNow) {
      const stKey = st.id || `stage_${sIdx}`;
      stageCollapseState[stKey] = true;
      const pMap = new Map((cur.step.programs || []).map(p => [p.id, p.parentId]));
      const curParent = pMap.get(st.programId);
      for (let nextI = sIdx + 1; nextI < cur.step.stages.length; nextI++) {
       const nextSt = cur.step.stages[nextI];
       if (pMap.get(nextSt.programId) === curParent) {
        const nextKey = nextSt.id || `stage_${nextI}`;
        stageCollapseState[nextKey] = false;
        C.showToast(`🎉 Hoàn thành giai đoạn! Đã tự động mở khóa "${nextSt.name}".`);
        break;
       }
      }
     }
     C.saveMasterDB(cur);
     renderTab2();
     window.dispatchEvent(new Event('ep-step-stats-changed'));
    } else {
     chk.checked = true;
     openDoubleConfirm(
      '🔓 Xác Nhận Mở Khóa Bài Học',
      `Bài <b>${escapeHTML(lesson.title)}</b> đã được đánh dấu hoàn thành và khóa tự động. Bạn muốn mở khóa bài này?`,
      `Xác nhận lần 2: Trạng thái hoàn thành của bài <b>${escapeHTML(lesson.title)}</b> sẽ chuyển về chưa học.`,
      () => {
       const latest = SC.ensureStepState();
       if (latest.step.stages[sIdx] && latest.step.stages[sIdx].lessons[lIdx]) {
        latest.step.stages[sIdx].lessons[lIdx].done = false;
        C.saveMasterDB(latest);
        renderTab2();
        window.dispatchEvent(new Event('ep-step-stats-changed'));
       }
      }
     );
    }
   };
  });

  container.querySelectorAll('[data-lesson-note-s]').forEach(inp => {
   inp.onchange = () => {
    const sIdx = Number(inp.getAttribute('data-lesson-note-s'));
    const lIdx = Number(inp.getAttribute('data-lesson-note-l'));
    const cur = SC.ensureStepState();
    const lesson = cur.step.stages[sIdx] && cur.step.stages[sIdx].lessons[lIdx];
    if (lesson) {
     lesson.note = inp.value.trim();
     C.saveMasterDB(cur);
    }
   };
  });

  container.querySelectorAll('[data-move-lesson]').forEach(btn => {
   btn.onclick = () => {
    const dir = btn.getAttribute('data-move-lesson');
    const sIdx = Number(btn.getAttribute('data-ms'));
    const lIdx = Number(btn.getAttribute('data-ml'));
    const cur = SC.ensureStepState();
    const list = cur.step.stages[sIdx] && cur.step.stages[sIdx].lessons;
    if (!list) return;
    const swapIdx = dir === 'up' ? lIdx - 1 : lIdx + 1;
    if (swapIdx < 0 || swapIdx >= list.length) return;
    const tmp = list[lIdx];
    list[lIdx] = list[swapIdx];
    list[swapIdx] = tmp;
    C.saveMasterDB(cur);
    renderTab2();
   };
  });

  container.querySelectorAll('[data-del-lesson-s]').forEach(btn => {
   btn.onclick = () => {
    const sIdx = Number(btn.getAttribute('data-del-lesson-s'));
    const lIdx = Number(btn.getAttribute('data-del-lesson-l'));
    const cur = SC.ensureStepState();
    const lesson = cur.step.stages[sIdx] && cur.step.stages[sIdx].lessons[lIdx];
    if (!lesson) return;

    openDoubleConfirm(
     '🗑️ Xác Nhận Xóa Bài Học Khỏi Giai Đoạn',
     `Bạn muốn xóa bài <b>${escapeHTML(lesson.title)}</b> khỏi danh sách lộ trình?`,
     `Xác nhận lần 2: Xóa vĩnh viễn bài <b>${escapeHTML(lesson.title)}</b>.`,
     () => {
      const latest = SC.ensureStepState();
      if (latest.step.stages[sIdx]) {
       latest.step.stages[sIdx].lessons.splice(lIdx, 1);
       C.saveMasterDB(latest);
       renderTab2();
       window.dispatchEvent(new Event('ep-step-stats-changed'));
      }
     }
    );
   };
  });

  container.querySelectorAll('[data-append-lessons]').forEach(btn => {
   btn.onclick = () => {
    const sIdx = Number(btn.getAttribute('data-append-lessons'));
    const raw = window.prompt('Nhập hoặc dán danh sách tên bài muốn thêm (ngăn cách bằng dấu phẩy "," hoặc chấm phẩy ";"):');
    if (!raw || !raw.trim()) return;
    const names = raw.split(/[\n,;]+/).map(x => x.trim()).filter(Boolean);
    if (!names.length) return;
    const cur = SC.ensureStepState();
    if (cur.step.stages[sIdx]) {
     names.forEach(title => {
      cur.step.stages[sIdx].lessons.push({ id: SC.uid('ls'), title, note: '', done: false });
     });
     const stKey = cur.step.stages[sIdx].id || `stage_${sIdx}`;
     stageCollapseState[stKey] = false;
     C.saveMasterDB(cur);
     renderTab2();
     window.dispatchEvent(new Event('ep-step-stats-changed'));
     C.showToast(`Đã thêm ${names.length} bài mới vào giai đoạn!`);
    }
   };
  });

  container.querySelectorAll('[data-del-stage]').forEach(btn => {
   btn.onclick = () => {
    const sIdx = Number(btn.getAttribute('data-del-stage'));
    const cur = SC.ensureStepState();
    const st = cur.step.stages[sIdx];
    if (!st) return;

    openDoubleConfirm(
     '🗑️ Xác Nhận Xóa Giai Đoạn Giáo Trình',
     `Bạn muốn xóa giai đoạn <b>${escapeHTML(st.name || `Giai đoạn ${sIdx + 1}`)}</b> cùng toàn bộ danh sách bài bên trong?`,
     `Xác nhận lần 2: Giai đoạn này sẽ bị xóa vĩnh viễn khỏi lộ trình.`,
     () => {
      const latest = SC.ensureStepState();
      latest.step.stages.splice(sIdx, 1);
      C.saveMasterDB(latest);
      renderTab2();
      window.dispatchEvent(new Event('ep-step-stats-changed'));
     }
    );
   };
  });
 }

 // ==========================================
 // TAB 4: CHI TIẾT HOẠT ĐỘNG BÀI HỌC
 // ==========================================
 function ensureSaveAsTemplateButton() {
  const addRowBtn = document.getElementById('btn-act-add-row');
  if (!addRowBtn || !addRowBtn.parentElement) return;
  if (document.getElementById('btn-act-save-as-template')) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'btn-act-save-as-template';
  btn.className = 'btn btn-xs btn-outline';
  btn.style.marginLeft = '4px';
  btn.textContent = '💾 Lưu thành Template mới';
  btn.title = 'Lưu toàn bộ cấu trúc cột và các dòng của bài hiện tại thành 1 Master Template để dùng nhanh cho bài khác';
  addRowBtn.parentElement.insertBefore(btn, addRowBtn.nextSibling);

  btn.onclick = () => {
   if (!actLessonId) {
    C.showToast('Hãy chọn một bài học có bảng hoạt động trước!');
    return;
   }
   const cur = SC.ensureStepState();
   const act = cur.step.lessonActivities && cur.step.lessonActivities[actLessonId];
   if (!act || !Array.isArray(act.columns) || !act.columns.length) {
    C.showToast('Bài hiện tại chưa có cột/dòng nào để lưu thành Template!');
    return;
   }
   const meta = SC.findLessonMeta(cur.step, actLessonId);
   const defaultName = meta && meta.lesson ? `Mẫu từ ${meta.lesson.title}` : 'Template tùy chỉnh';
   const name = window.prompt('Nhập tên Master Template mới (sẽ lưu toàn bộ cột và dòng hiện tại để dùng nhanh):', defaultName);
   if (!name || !name.trim()) return;

   const colMap = {};
   const newCols = act.columns.map(c => {
    const newCid = SC.uid('col');
    colMap[c.id] = newCid;
    return { id: newCid, name: c.name };
   });
   const newRows = (act.rows || []).map((r, idx) => {
    const vals = {};
    newCols.forEach((nc, i) => {
     const oldCid = act.columns[i].id;
     vals[nc.id] = (r.values && r.values[oldCid]) || '';
    });
    return {
     id: SC.uid('r'),
     label: r.label || `Ngày ${idx + 1}`,
     values: vals
    };
   });

   const newTpl = {
    id: SC.uid('tpl'),
    name: name.trim(),
    columns: newCols,
    defaultRows: newRows
   };
   cur.step.templates.push(newTpl);
   selectedTemplateId = newTpl.id;
   C.saveMasterDB(cur);
   renderSettings();
   renderActivityTab();
   C.showToast(`💾 Đã lưu Template "${name.trim()}" (${newCols.length} cột, ${newRows.length} dòng)!`);
  };
 }

 function renderActivityTab() {
  ensureSaveAsTemplateButton();
  const db = SC.ensureStepState();
  const step = db.step;

  const parentSel = document.getElementById('step-act-parent-sel');
  const progSel = document.getElementById('step-act-program-sel');
  const lessonSel = document.getElementById('step-act-lesson-sel');
  const tplSel = document.getElementById('step-act-template-sel');
  const thead = document.getElementById('step-act-thead');
  const tbody = document.getElementById('step-act-tbody');
  const progText = document.getElementById('step-act-progress-text');
  const progBar = document.getElementById('step-act-progress-bar');
  const syncBadge = document.getElementById('step-act-sync-badge');
  const tplBadge = document.getElementById('step-act-active-tpl-badge');
  const sumTotal = document.getElementById('step-act-sum-total');
  const sumDone = document.getElementById('step-act-sum-done');
  const sumLeft = document.getElementById('step-act-sum-left');

  if (!parentSel || !progSel || !lessonSel || !thead || !tbody) return;

  const parents = step.programParents || [];
  if (!actParentId || !parents.some(g => g.id === actParentId)) {
   actParentId = parents.length ? parents[0].id : null;
  }
  parentSel.innerHTML = parents.map(g =>
   `<option value="${g.id}" ${g.id === actParentId ? 'selected' : ''}>${escapeHTML(g.name)}</option>`
  ).join('');
  parentSel.onchange = () => {
   actParentId = parentSel.value;
   actProgramId = null;
   actLessonId = null;
   renderActivityTab();
  };

  const childProgs = (step.programs || []).filter(p => p.parentId === actParentId);
  if (!actProgramId || !childProgs.some(p => p.id === actProgramId)) {
   actProgramId = childProgs.length ? childProgs[0].id : null;
  }
  progSel.innerHTML = childProgs.length
   ? childProgs.map(p => `<option value="${p.id}" ${p.id === actProgramId ? 'selected' : ''}>${escapeHTML(p.name)}</option>`).join('')
   : `<option value="">(Chưa có giáo trình con)</option>`;
  progSel.onchange = () => {
   actProgramId = progSel.value;
   actLessonId = null;
   renderActivityTab();
  };

  const progLessons = [];
  (step.stages || []).forEach(st => {
   if (st.programId === actProgramId) {
    (st.lessons || []).forEach(ls => {
     progLessons.push({ id: ls.id, title: ls.title, stageName: st.name || 'Giai đoạn', done: Boolean(ls.done) });
    });
   }
  });
  if (!actLessonId || !progLessons.some(l => l.id === actLessonId)) {
   const firstIncomplete = progLessons.find(l => !l.done);
   actLessonId = firstIncomplete ? firstIncomplete.id : (progLessons.length ? progLessons[0].id : null);
  }
  lessonSel.innerHTML = progLessons.length
   ? progLessons.map(l => `<option value="${l.id}" ${l.id === actLessonId ? 'selected' : ''}>${l.done ? '✅ ' : '▶ '}${escapeHTML(l.title)} (${escapeHTML(l.stageName)})</option>`).join('')
   : `<option value="">(Chưa có bài học nào trong Tab 3)</option>`;
  lessonSel.onchange = () => {
   actLessonId = lessonSel.value;
   renderActivityTab();
  };

  const templates = step.templates || [];
  if (tplSel) {
   tplSel.innerHTML = templates.map(t =>
    `<option value="${t.id}">${escapeHTML(t.name)} (${(t.columns || []).length} cột • ${(t.defaultRows || []).length} dòng)</option>`
   ).join('');
  }

  if (!actLessonId) {
   if (progText) progText.textContent = 'Tiến độ: 0 / 0 bước (0%)';
   if (progBar) progBar.style.width = '0%';
   if (sumTotal) sumTotal.textContent = '0';
   if (sumDone) sumDone.textContent = '0';
   if (sumLeft) sumLeft.textContent = '0';
   if (tplBadge) tplBadge.textContent = 'Template: —';
   if (syncBadge) {
    syncBadge.textContent = 'Chưa có bài học';
    syncBadge.className = 'badge badge-warn';
   }
   thead.innerHTML = '';
   tbody.innerHTML = `<tr><td style="padding:18px;text-align:center;color:var(--text-muted);">
    Giáo trình này chưa có bài học nào. Hãy vào <b>Tab 3 (Lộ Trình Giáo Trình)</b> để thêm giai đoạn và danh sách bài học trước.
   </td></tr>`;
   return;
  }

  const meta = SC.findLessonMeta(step, actLessonId);
  const isLessonDone = Boolean(meta && meta.lesson && meta.lesson.done);
  if (syncBadge) {
   syncBadge.textContent = isLessonDone ? '✅ Đã đồng bộ Done (Tab 3)' : '▶ Đang học (Tab 3)';
   syncBadge.className = isLessonDone ? 'badge badge-good' : 'badge badge-navy';
  }

  const act = step.lessonActivities && step.lessonActivities[actLessonId];
  const tplObj = act && act.templateId ? templates.find(t => t.id === act.templateId) : null;
  if (tplBadge) {
   tplBadge.textContent = tplObj ? `Template: ${tplObj.name}` : (act ? 'Template: Tùy chỉnh' : 'Template: Chưa áp');
  }

  if (!act || !Array.isArray(act.rows) || !act.rows.length) {
   if (progText) progText.textContent = 'Tiến độ: 0 / 0 bước (0%)';
   if (progBar) progBar.style.width = '0%';
   if (sumTotal) sumTotal.textContent = '0';
   if (sumDone) sumDone.textContent = '0';
   if (sumLeft) sumLeft.textContent = '0';
   thead.innerHTML = '';
   tbody.innerHTML = `<tr><td style="padding:18px;text-align:center;color:var(--text-muted);">
    Bài <b>${escapeHTML(meta ? meta.lesson.title : '')}</b> chưa có bảng hoạt động chi tiết.<br/>
    Hãy chọn <b>Master Template</b> ở mục 4 rồi bấm <b>"📥 Áp dụng"</b>, hoặc bấm <b>"➕ Thêm dòng mới"</b> để tự tạo.
   </td></tr>`;
   return;
  }

  const cols = act.columns || [];
  const rows = act.rows || [];
  const doneCount = rows.filter(r => r.done).length;
  const leftCount = rows.length - doneCount;
  const pct = rows.length ? Math.round((doneCount / rows.length) * 100) : 0;

  if (sumTotal) sumTotal.textContent = String(rows.length);
  if (sumDone) sumDone.textContent = String(doneCount);
  if (sumLeft) sumLeft.textContent = String(leftCount);
  if (progText) progText.textContent = `Tiến độ: ${doneCount} / ${rows.length} bước (${pct}%)`;
  if (progBar) progBar.style.width = `${pct}%`;

  thead.innerHTML = `<tr>
   <th class="act-sticky-1">Xong</th>
   <th class="act-sticky-2">Ngày / Bước</th>
   ${cols.map(c => `<th>${escapeHTML(c.name)}</th>`).join('')}
   <th style="width:54px;">Xóa</th>
  </tr>`;

  tbody.innerHTML = rows.map((r, rIdx) => {
   const rowCls = r.done ? 'act-row-done' : 'act-row-draft';
   return `
    <tr class="${rowCls}">
     <td class="act-sticky-1">
      <input type="checkbox" data-act-row-done="${rIdx}" ${r.done ? 'checked' : ''} style="cursor:pointer;width:16px;height:16px;" />
     </td>
     <td class="act-sticky-2">
      <input type="text" value="${escapeHTML(r.label || '')}" data-act-row-label="${rIdx}" placeholder="Ngày ${rIdx + 1}" style="font-weight:700;color:var(--navy);" />
     </td>
     ${cols.map(c => `
      <td>
       <input type="text" value="${escapeHTML((r.values && r.values[c.id]) || '')}" data-act-cell-r="${rIdx}" data-act-cell-c="${c.id}" placeholder="..." />
      </td>
     `).join('')}
     <td style="text-align:center;">
      <button type="button" class="btn btn-xs btn-danger" data-act-del-row="${rIdx}" title="Xóa dòng">✖</button>
     </td>
    </tr>`;
  }).join('');

  tbody.querySelectorAll('[data-act-row-done]').forEach(chk => {
   chk.onchange = () => {
    const rIdx = Number(chk.getAttribute('data-act-row-done'));
    const cur = SC.ensureStepState();
    const targetAct = cur.step.lessonActivities[actLessonId];
    if (!targetAct || !targetAct.rows[rIdx]) return;
    targetAct.rows[rIdx].done = chk.checked;

    const allDone = targetAct.rows.length > 0 && targetAct.rows.every(x => x.done);
    if (allDone) {
     SC.syncLessonDoneFromActivity(cur.step, actLessonId, true);
     C.showToast('🎉 Đã hoàn thành 100% các bước! Tự động đồng bộ Done sang Tab 3.');
    }
    C.saveMasterDB(cur);
    renderActivityTab();
    renderTab2();
    window.dispatchEvent(new Event('ep-step-stats-changed'));
   };
  });

  tbody.querySelectorAll('[data-act-row-label]').forEach(inp => {
   inp.onchange = () => {
    const rIdx = Number(inp.getAttribute('data-act-row-label'));
    const cur = SC.ensureStepState();
    const targetAct = cur.step.lessonActivities[actLessonId];
    if (targetAct && targetAct.rows[rIdx]) {
     targetAct.rows[rIdx].label = inp.value;
     C.saveMasterDB(cur);
    }
   };
  });

  tbody.querySelectorAll('[data-act-cell-r]').forEach(inp => {
   inp.onchange = () => {
    const rIdx = Number(inp.getAttribute('data-act-cell-r'));
    const cId = inp.getAttribute('data-act-cell-c');
    const cur = SC.ensureStepState();
    const targetAct = cur.step.lessonActivities[actLessonId];
    if (targetAct && targetAct.rows[rIdx]) {
     if (!targetAct.rows[rIdx].values) targetAct.rows[rIdx].values = {};
     targetAct.rows[rIdx].values[cId] = inp.value;
     C.saveMasterDB(cur);
    }
   };
  });

  tbody.querySelectorAll('[data-act-del-row]').forEach(btn => {
   btn.onclick = () => {
    const rIdx = Number(btn.getAttribute('data-act-del-row'));
    const cur = SC.ensureStepState();
    const targetAct = cur.step.lessonActivities[actLessonId];
    if (!targetAct) return;
    targetAct.rows.splice(rIdx, 1);
    C.saveMasterDB(cur);
    renderActivityTab();
    window.dispatchEvent(new Event('ep-step-stats-changed'));
   };
  });
 }

 // ==========================================
 // TAB 5: CẤU HÌNH & MASTER TEMPLATE (2-COLUMN SPLIT)
 // ==========================================
 function applyCfgTier1AndAccordions() {
  const sysBtn = document.getElementById('btn-cfg-tier1-system');
  const tplBtn = document.getElementById('btn-cfg-tier1-templates');
  const sysSec = document.getElementById('step-cfg-section-system');
  const tplSec = document.getElementById('step-cfg-section-templates');

  const isSys = cfgTier1Section !== 'templates';
  if (sysBtn) {
   sysBtn.classList.toggle('active', isSys);
   sysBtn.setAttribute('aria-selected', isSys ? 'true' : 'false');
  }
  if (tplBtn) {
   tplBtn.classList.toggle('active', !isSys);
   tplBtn.setAttribute('aria-selected', !isSys ? 'true' : 'false');
  }
  if (sysSec) sysSec.style.display = isSys ? '' : 'none';
  if (tplSec) tplSec.style.display = !isSys ? '' : 'none';

  Object.keys(cfgAccState).forEach(key => {
   const isOpen = cfgAccState[key] !== false;
   const card = document.querySelector(`[data-cfg-acc="${key}"]`);
   const header = document.querySelector(`[data-cfg-acc-toggle="${key}"]`);
   const chev = document.querySelector(`[data-cfg-chevron="${key}"]`);
   if (card) card.classList.toggle('is-collapsed', !isOpen);
   if (header) header.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
   if (chev) chev.textContent = isOpen ? '▾' : '▸';
  });
 }

 function renderTemplatesConfig(step) {
  const container = document.getElementById('step-templates-container');
  if (!container) return;

  const templates = step.templates || [];
  if (!templates.length) {
   container.innerHTML = `<div style="color:var(--text-muted);font-size:0.86rem;">Chưa có Master Template nào. Bấm <b>"➕ Tạo Template mới"</b> để thêm.</div>`;
   return;
  }

  if (!selectedTemplateId || !templates.some(t => t.id === selectedTemplateId)) {
   selectedTemplateId = templates[0].id;
  }

  const tIdx = templates.findIndex(t => t.id === selectedTemplateId);
  const activeTpl = templates[tIdx >= 0 ? tIdx : 0];
  const cols = activeTpl.columns || [];
  const dRows = activeTpl.defaultRows || [];

  const listHtml = templates.map((tpl, idx) => {
   const isAct = tpl.id === activeTpl.id;
   const cLen = (tpl.columns || []).length;
   const rLen = (tpl.defaultRows || []).length;
   return `
    <div class="tpl-list-item ${isAct ? 'active' : ''}" data-select-tpl="${tpl.id}">
     <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
      <strong style="color:var(--navy);font-size:0.9rem;">#${idx + 1} ${escapeHTML(tpl.name)}</strong>
      ${isAct ? '<span class="badge badge-navy">Đang sửa</span>' : ''}
     </div>
     <div style="font-size:0.78rem;color:var(--text-muted);margin-top:4px;">${cLen} cột • ${rLen} dòng mẫu</div>
    </div>`;
  }).join('');

  const colsHtml = cols.map((col, cIdx) => `
   <div class="tpl-col-chip">
    <input type="text" class="form-control" style="padding:2px 6px;height:26px;width:130px;font-size:0.82rem;font-weight:600;" value="${escapeHTML(col.name)}" data-tpl-col-name="${tIdx}" data-tpl-col-idx="${cIdx}" />
    ${cols.length > 1 ? `<button type="button" class="btn btn-xs btn-subtle" style="padding:1px 5px;" data-tpl-del-col="${tIdx}" data-tpl-del-cidx="${cIdx}" title="Xóa cột">×</button>` : ''}
   </div>
  `).join('');

  const rowsTableHtml = dRows.length ? `
   <div style="overflow-x:auto;margin-top:10px;border:1px solid var(--border-light);border-radius:6px;background:#fff;">
    <table class="table-compact" style="width:100%;font-size:0.8rem;margin:0;">
     <thead>
      <tr>
       <th style="width:44px;">#</th>
       <th style="min-width:110px;">Nhãn dòng (VD: Ngày 1)</th>
       ${cols.map(c => `<th style="min-width:120px;">${escapeHTML(c.name)}</th>`).join('')}
       <th style="width:94px;">Sắp xếp / Xóa</th>
      </tr>
     </thead>
     <tbody>
      ${dRows.map((r, rIdx) => `
       <tr>
        <td style="text-align:center;color:var(--text-muted);font-weight:700;">${rIdx + 1}</td>
        <td>
         <input type="text" class="form-control" style="padding:2px 6px;height:26px;font-size:0.8rem;font-weight:700;color:var(--navy);" value="${escapeHTML(r.label || '')}" data-tpl-row-label="${tIdx}" data-tpl-ridx="${rIdx}" placeholder="Ngày ${rIdx + 1}" />
        </td>
        ${cols.map(c => `
         <td>
          <input type="text" class="form-control" style="padding:2px 6px;height:26px;font-size:0.8rem;" value="${escapeHTML((r.values && r.values[c.id]) || '')}" data-tpl-row-cell="${tIdx}" data-tpl-ridx="${rIdx}" data-tpl-cid="${c.id}" placeholder="Gợi ý sẵn..." />
         </td>
        `).join('')}
        <td style="text-align:center;white-space:nowrap;">
         <button type="button" class="btn btn-xs btn-subtle" data-tpl-move-row="up" data-tpl-mt="${tIdx}" data-tpl-mr="${rIdx}" ${rIdx === 0 ? 'disabled' : ''} title="Đẩy lên">↑</button>
         <button type="button" class="btn btn-xs btn-subtle" data-tpl-move-row="down" data-tpl-mt="${tIdx}" data-tpl-mr="${rIdx}" ${rIdx === dRows.length - 1 ? 'disabled' : ''} title="Đẩy xuống">↓</button>
         <button type="button" class="btn btn-xs btn-danger" style="padding:1px 5px;" data-tpl-del-row="${tIdx}" data-tpl-dridx="${rIdx}" title="Xóa dòng mẫu">×</button>
        </td>
       </tr>
      `).join('')}
     </tbody>
    </table>
   </div>
  ` : `<div style="font-size:0.8rem;color:var(--text-muted);margin-top:10px;">Chưa có dòng mẫu nào. Bấm <b>"➕ Thêm dòng mẫu"</b> để tạo sẵn các ngày/bước.</div>`;

  container.innerHTML = `
   <div class="tpl-list-pane">
    <div style="font-size:0.8rem;font-weight:800;color:var(--navy);padding:2px 4px;">Danh sách Template (${templates.length})</div>
    ${listHtml}
   </div>
   <div class="tpl-editor-pane">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-bottom:10px;border-bottom:1px solid var(--border-light);">
     <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:1;">
      <span class="badge badge-navy">#${tIdx + 1}</span>
      <input type="text" class="form-control" style="font-weight:700;color:var(--navy);max-width:280px;" value="${escapeHTML(activeTpl.name)}" data-tpl-name="${tIdx}" />
     </div>
     <div style="display:flex;gap:6px;flex-wrap:wrap;">
      <button type="button" class="btn btn-xs btn-outline" data-tpl-add-col="${tIdx}">➕ Thêm cột</button>
      <button type="button" class="btn btn-xs btn-outline" data-tpl-add-row="${tIdx}">➕ Thêm dòng mẫu</button>
      <button type="button" class="btn btn-xs btn-outline" data-tpl-dup="${tIdx}">📋 Nhân bản</button>
      ${templates.length > 1 ? `<button type="button" class="btn btn-xs btn-danger" data-tpl-del="${tIdx}">✖ Xóa Template</button>` : ''}
     </div>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px;">
     <span style="font-size:0.8rem;font-weight:700;color:var(--text-muted);">Các cột hoạt động:</span>
     ${colsHtml}
    </div>
    ${rowsTableHtml}
   </div>
  `;

  container.querySelectorAll('[data-select-tpl]').forEach(el => {
   el.onclick = () => {
    selectedTemplateId = el.getAttribute('data-select-tpl');
    const cur = SC.ensureStepState();
    renderTemplatesConfig(cur.step);
   };
  });

  container.querySelectorAll('[data-tpl-name]').forEach(inp => {
   inp.onchange = () => {
    const idx = Number(inp.getAttribute('data-tpl-name'));
    const cur = SC.ensureStepState();
    if (cur.step.templates[idx] && inp.value.trim()) {
     cur.step.templates[idx].name = inp.value.trim();
     C.saveMasterDB(cur);
     renderTemplatesConfig(cur.step);
     renderActivityTab();
    }
   };
  });

  container.querySelectorAll('[data-tpl-col-name]').forEach(inp => {
   inp.onchange = () => {
    const idx = Number(inp.getAttribute('data-tpl-col-name'));
    const cIdx = Number(inp.getAttribute('data-tpl-col-idx'));
    const cur = SC.ensureStepState();
    const tpl = cur.step.templates[idx];
    if (tpl && tpl.columns[cIdx] && inp.value.trim()) {
     tpl.columns[cIdx].name = inp.value.trim();
     C.saveMasterDB(cur);
     renderTemplatesConfig(cur.step);
     renderActivityTab();
    }
   };
  });

  container.querySelectorAll('[data-tpl-add-col]').forEach(btn => {
   btn.onclick = () => {
    const idx = Number(btn.getAttribute('data-tpl-add-col'));
    const colName = window.prompt('Nhập tên cột hoạt động mới (VD: Shadowing, Vocab, Grammar...):');
    if (!colName || !colName.trim()) return;
    const cur = SC.ensureStepState();
    const tpl = cur.step.templates[idx];
    if (tpl) {
     tpl.columns.push({ id: SC.uid('col'), name: colName.trim() });
     C.saveMasterDB(cur);
     renderTemplatesConfig(cur.step);
     renderActivityTab();
     C.showToast(`Đã thêm cột "${colName.trim()}" vào template "${tpl.name}"!`);
    }
   };
  });

  container.querySelectorAll('[data-tpl-del-col]').forEach(btn => {
   btn.onclick = () => {
    const idx = Number(btn.getAttribute('data-tpl-del-col'));
    const cIdx = Number(btn.getAttribute('data-tpl-del-cidx'));
    const cur = SC.ensureStepState();
    const tpl = cur.step.templates[idx];
    if (!tpl || tpl.columns.length <= 1) return;
    const col = tpl.columns[cIdx];
    openDoubleConfirm(
     '🗑️ Xác Nhận Xóa Cột Template',
     `Bạn muốn xóa cột <b>${escapeHTML(col.name)}</b> khỏi Template <b>${escapeHTML(tpl.name)}</b>?`,
     `Xác nhận lần 2: Xóa vĩnh viễn cột <b>${escapeHTML(col.name)}</b>.`,
     () => {
      const latest = SC.ensureStepState();
      if (latest.step.templates[idx] && latest.step.templates[idx].columns.length > 1) {
       latest.step.templates[idx].columns.splice(cIdx, 1);
       C.saveMasterDB(latest);
       renderTemplatesConfig(latest.step);
       renderActivityTab();
      }
     }
    );
   };
  });

  container.querySelectorAll('[data-tpl-add-row]').forEach(btn => {
   btn.onclick = () => {
    const idx = Number(btn.getAttribute('data-tpl-add-row'));
    const cur = SC.ensureStepState();
    const tpl = cur.step.templates[idx];
    if (!tpl) return;
    if (!Array.isArray(tpl.defaultRows)) tpl.defaultRows = [];
    const vals = {};
    (tpl.columns || []).forEach(c => { vals[c.id] = ''; });
    tpl.defaultRows.push({
     id: SC.uid('r'),
     label: `Ngày ${tpl.defaultRows.length + 1}`,
     values: vals
    });
    C.saveMasterDB(cur);
    renderTemplatesConfig(cur.step);
    renderActivityTab();
   };
  });

  container.querySelectorAll('[data-tpl-row-label]').forEach(inp => {
   inp.onchange = () => {
    const idx = Number(inp.getAttribute('data-tpl-row-label'));
    const rIdx = Number(inp.getAttribute('data-tpl-ridx'));
    const cur = SC.ensureStepState();
    const tpl = cur.step.templates[idx];
    if (tpl && tpl.defaultRows && tpl.defaultRows[rIdx]) {
     tpl.defaultRows[rIdx].label = inp.value;
     C.saveMasterDB(cur);
    }
   };
  });

  container.querySelectorAll('[data-tpl-row-cell]').forEach(inp => {
   inp.onchange = () => {
    const idx = Number(inp.getAttribute('data-tpl-row-cell'));
    const rIdx = Number(inp.getAttribute('data-tpl-ridx'));
    const cId = inp.getAttribute('data-tpl-cid');
    const cur = SC.ensureStepState();
    const tpl = cur.step.templates[idx];
    if (tpl && tpl.defaultRows && tpl.defaultRows[rIdx]) {
     if (!tpl.defaultRows[rIdx].values) tpl.defaultRows[rIdx].values = {};
     tpl.defaultRows[rIdx].values[cId] = inp.value;
     C.saveMasterDB(cur);
    }
   };
  });

  container.querySelectorAll('[data-tpl-move-row]').forEach(btn => {
   btn.onclick = () => {
    const dir = btn.getAttribute('data-tpl-move-row');
    const idx = Number(btn.getAttribute('data-tpl-mt'));
    const rIdx = Number(btn.getAttribute('data-tpl-mr'));
    const cur = SC.ensureStepState();
    const list = cur.step.templates[idx] && cur.step.templates[idx].defaultRows;
    if (!list) return;
    const swapIdx = dir === 'up' ? rIdx - 1 : rIdx + 1;
    if (swapIdx < 0 || swapIdx >= list.length) return;
    const tmp = list[rIdx];
    list[rIdx] = list[swapIdx];
    list[swapIdx] = tmp;
    C.saveMasterDB(cur);
    renderTemplatesConfig(cur.step);
   };
  });

  container.querySelectorAll('[data-tpl-del-row]').forEach(btn => {
   btn.onclick = () => {
    const idx = Number(btn.getAttribute('data-tpl-del-row'));
    const rIdx = Number(btn.getAttribute('data-tpl-dridx'));
    const cur = SC.ensureStepState();
    const tpl = cur.step.templates[idx];
    if (!tpl || !tpl.defaultRows) return;
    tpl.defaultRows.splice(rIdx, 1);
    C.saveMasterDB(cur);
    renderTemplatesConfig(cur.step);
    renderActivityTab();
   };
  });

  container.querySelectorAll('[data-tpl-dup]').forEach(btn => {
   btn.onclick = () => {
    const idx = Number(btn.getAttribute('data-tpl-dup'));
    const cur = SC.ensureStepState();
    const src = cur.step.templates[idx];
    if (!src) return;
    const newName = window.prompt('Nhập tên bản sao Template:', `${src.name} (Bản sao)`);
    if (!newName || !newName.trim()) return;

    const colMap = {};
    const newCols = (src.columns || []).map(c => {
     const nid = SC.uid('col');
     colMap[c.id] = nid;
     return { id: nid, name: c.name };
    });
    const newRows = (src.defaultRows || []).map(r => {
     const vals = {};
     Object.keys(colMap).forEach(oldId => {
      vals[colMap[oldId]] = (r.values && r.values[oldId]) || '';
     });
     return { id: SC.uid('r'), label: r.label, values: vals };
    });

    const copyTpl = {
     id: SC.uid('tpl'),
     name: newName.trim(),
     columns: newCols,
     defaultRows: newRows
    };
    cur.step.templates.push(copyTpl);
    selectedTemplateId = copyTpl.id;
    C.saveMasterDB(cur);
    renderTemplatesConfig(cur.step);
    renderActivityTab();
    C.showToast(`📋 Đã nhân bản thành Template "${newName.trim()}"!`);
   };
  });

  container.querySelectorAll('[data-tpl-del]').forEach(btn => {
   btn.onclick = () => {
    const idx = Number(btn.getAttribute('data-tpl-del'));
    const cur = SC.ensureStepState();
    const tpl = cur.step.templates[idx];
    if (!tpl || cur.step.templates.length <= 1) return;
    openDoubleConfirm(
     '🗑️ Xác Nhận Xóa Master Template',
     `Bạn muốn xóa Template <b>${escapeHTML(tpl.name)}</b>?`,
     `Xác nhận lần 2: Xóa vĩnh viễn Template <b>${escapeHTML(tpl.name)}</b>.`,
     () => {
      const latest = SC.ensureStepState();
      if (latest.step.templates.length > 1) {
       latest.step.templates.splice(idx, 1);
       selectedTemplateId = latest.step.templates[0].id;
       C.saveMasterDB(latest);
       renderTemplatesConfig(latest.step);
       renderActivityTab();
      }
     }
    );
   };
  });
 }

 function renderSettings() {
  const db = SC.ensureStepState();
  const step = db.step;

  const startInp = document.getElementById('step-cfg-start-date');
  const minsInp = document.getElementById('step-cfg-slot-mins');
  const targetInp = document.getElementById('step-cfg-weekly-target');
  if (startInp) startInp.value = C.formatVNDate(step.startDate);
  if (minsInp) minsInp.value = step.slotMinutes || 25;
  if (targetInp) targetInp.value = step.weeklyTargetHours || 15;

  const slotsTbody = document.getElementById('step-slots-tbody');
  if (slotsTbody) {
   slotsTbody.innerHTML = step.slots.map((sl, idx) => {
    const curColor = sl.color || '#3F7D6A';
    return `
     <tr>
      <td style="font-weight:700;color:var(--text-muted);">${idx + 1}</td>
      <td><input type="text" class="form-input" data-slot-field="where" data-slot-idx="${idx}" value="${escapeHTML(sl.where || '')}" /></td>
      <td><input type="text" class="form-input" data-slot-field="name" data-slot-idx="${idx}" value="${escapeHTML(sl.name || '')}" /></td>
      <td>
       <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        ${buildSwatchRowHTML(curColor, 'data-slot-swatch-idx', idx)}
        <input type="color" data-slot-field="color" data-slot-idx="${idx}" value="${curColor}" title="Chỉnh màu tự do" style="width:28px;height:24px;border:1px solid var(--border);border-radius:4px;cursor:pointer;padding:0;" />
       </div>
      </td>
      <td>
       <label style="display:inline-flex;align-items:center;gap:5px;font-weight:700;color:var(--navy);cursor:pointer;">
        <input type="checkbox" data-slot-active="${idx}" ${sl.active !== false ? 'checked' : ''} />
        <span>${sl.active !== false ? 'On' : 'Off'}</span>
       </label>
      </td>
      <td>
       ${step.slots.length > 1 ? `<button type="button" class="btn btn-xs btn-danger" data-del-slot="${idx}">✖</button>` : ''}
      </td>
     </tr>`;
   }).join('');

   slotsTbody.querySelectorAll('[data-slot-swatch-idx]').forEach(btn => {
    btn.onclick = () => {
     const idx = Number(btn.getAttribute('data-slot-swatch-idx'));
     const hex = btn.getAttribute('data-swatch-hex');
     const cur = SC.ensureStepState();
     if (!cur.step.slots[idx]) return;
     cur.step.slots[idx].color = hex;
     C.saveMasterDB(cur);
     renderSettings();
     window.dispatchEvent(new Event('ep-step-refresh'));
    };
   });

   slotsTbody.querySelectorAll('[data-slot-field]').forEach(inp => {
    inp.onchange = () => {
     const idx = Number(inp.getAttribute('data-slot-idx'));
     const field = inp.getAttribute('data-slot-field');
     const cur = SC.ensureStepState();
     if (!cur.step.slots[idx]) return;
     cur.step.slots[idx][field] = inp.value;
     C.saveMasterDB(cur);
     renderSettings();
     window.dispatchEvent(new Event('ep-step-refresh'));
    };
   });

   slotsTbody.querySelectorAll('[data-slot-active]').forEach(chk => {
    chk.onchange = () => {
     const idx = Number(chk.getAttribute('data-slot-active'));
     const cur = SC.ensureStepState();
     if (!cur.step.slots[idx]) return;
     cur.step.slots[idx].active = chk.checked;
     C.saveMasterDB(cur);
     renderSettings();
     window.dispatchEvent(new Event('ep-step-refresh'));
    };
   });

   slotsTbody.querySelectorAll('[data-del-slot]').forEach(btn => {
    btn.onclick = () => {
     const idx = Number(btn.getAttribute('data-del-slot'));
     const cur = SC.ensureStepState();
     const sl = cur.step.slots[idx];
     if (!sl || cur.step.slots.length <= 1) return;

     openDoubleConfirm(
      '🗑️ Xác Nhận Xóa Slot',
      `Bạn muốn xóa <b>${escapeHTML(sl.name)}</b> (${escapeHTML(sl.where)}) khỏi danh sách Slot?`,
      `Xác nhận lần 2: Cột Slot này sẽ bị ẩn khỏi bảng chấm công tuần.`,
      () => {
       const latest = SC.ensureStepState();
       if (latest.step.slots.length <= 1) return;
       latest.step.slots.splice(idx, 1);
       C.saveMasterDB(latest);
       renderSettings();
       window.dispatchEvent(new Event('ep-step-refresh'));
      }
     );
    };
   });
  }

  const pSel = document.getElementById('step-child-pgroup-select');
  if (pSel) {
   pSel.innerHTML = step.programParents.map(g => `<option value="${g.id}">${escapeHTML(g.name)}</option>`).join('');
  }
  const colorInp = document.getElementById('step-new-pchild-color');
  if (colorInp) {
   colorInp.value = SC.getNextUnusedColor(step);
  }

  const treeEl = document.getElementById('step-program-groups-tree');
  if (treeEl) {
   treeEl.innerHTML = step.programParents.map(g => {
    const children = step.programs.filter(p => p.parentId === g.id);
    const parentTone = g.toneColor || '#3F7D6A';

    return `
     <div style="border:1.5px solid var(--border);border-left:5px solid ${parentTone};border-radius:7px;padding:10px 12px;margin-bottom:12px;background:#FAFCFF;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
       <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <input type="text" class="form-input" data-edit-pgroup="${g.id}" value="${escapeHTML(g.name)}" style="font-weight:700;color:var(--navy);max-width:260px;" />
        ${buildSwatchRowHTML(parentTone, 'data-pgroup-swatch-id', g.id)}
        <input type="color" data-edit-pgroup-tone="${g.id}" value="${parentTone}" title="Màu tông Bộ Lớn" style="width:28px;height:24px;border:1px solid var(--border);border-radius:4px;cursor:pointer;padding:0;" />
        <button type="button" class="btn btn-xs btn-outline" data-apply-tone="${g.id}" title="Tạo dải sắc độ đồng tông cho các giáo trình con của bộ này">
         🎨 Áp dụng cùng tông
        </button>
       </div>
       ${step.programParents.length > 1 ? `<button type="button" class="btn btn-xs btn-danger" data-del-pgroup="${g.id}">✖ Xóa Bộ Lớn</button>` : ''}
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;padding-left:14px;">
       ${children.map(c => {
        const cColor = c.color || parentTone;
        return `
         <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <input type="text" class="form-input" data-edit-pchild-name="${c.id}" value="${escapeHTML(c.name)}" style="max-width:230px;" />
          ${buildSwatchRowHTML(cColor, 'data-pchild-swatch-id', c.id)}
          <input type="color" data-edit-pchild-color="${c.id}" value="${cColor}" style="width:28px;height:24px;border:1px solid var(--border);border-radius:4px;cursor:pointer;padding:0;" />
          ${step.programs.length > 1 ? `<button type="button" class="btn btn-xs btn-subtle" data-del-pchild="${c.id}">✖</button>` : ''}
         </div>`;
       }).join('')}
      </div>
     </div>`;
   }).join('');

   treeEl.querySelectorAll('[data-edit-pgroup]').forEach(inp => {
    inp.onchange = () => {
     const id = inp.getAttribute('data-edit-pgroup');
     const cur = SC.ensureStepState();
     const g = cur.step.programParents.find(x => x.id === id);
     if (g && inp.value.trim()) {
      g.name = inp.value.trim();
      C.saveMasterDB(cur);
      renderSettings();
      window.dispatchEvent(new Event('ep-step-refresh'));
     }
    };
   });

   treeEl.querySelectorAll('[data-pgroup-swatch-id]').forEach(btn => {
    btn.onclick = () => {
     const id = btn.getAttribute('data-pgroup-swatch-id');
     const hex = btn.getAttribute('data-swatch-hex');
     const cur = SC.ensureStepState();
     const g = cur.step.programParents.find(x => x.id === id);
     if (g) {
      g.toneColor = hex;
      C.saveMasterDB(cur);
      renderSettings();
     }
    };
   });

   treeEl.querySelectorAll('[data-edit-pgroup-tone]').forEach(inp => {
    inp.onchange = () => {
     const id = inp.getAttribute('data-edit-pgroup-tone');
     const cur = SC.ensureStepState();
     const g = cur.step.programParents.find(x => x.id === id);
     if (g) {
      g.toneColor = inp.value;
      C.saveMasterDB(cur);
      renderSettings();
     }
    };
   });

   treeEl.querySelectorAll('[data-apply-tone]').forEach(btn => {
    btn.onclick = () => {
     const id = btn.getAttribute('data-apply-tone');
     const cur = SC.ensureStepState();
     const g = cur.step.programParents.find(x => x.id === id);
     if (!g) return;
     const baseHex = g.toneColor || '#3F7D6A';

     openDoubleConfirm(
      '🎨 Xác Nhận Áp Dụng Cùng Tông Màu',
      `Áp dụng dải sắc độ đồng tông từ màu <b>${baseHex}</b> cho tất cả Giáo Trình Con thuộc Bộ Lớn <b>${escapeHTML(g.name)}</b>?`,
      `Xác nhận lần 2: Màu của các Giáo Trình Con trong bộ <b>${escapeHTML(g.name)}</b> sẽ được cập nhật theo tông <b>${baseHex}</b>.`,
      () => {
       const latest = SC.ensureStepState();
       const children = latest.step.programs.filter(p => p.parentId === id);
       children.forEach((c, idx) => {
        c.color = SC.generateHarmoniousTone(baseHex, idx);
       });
       C.saveMasterDB(latest);
       renderSettings();
       window.dispatchEvent(new Event('ep-step-refresh'));
       C.showToast(`🎨 Đã áp dụng màu đồng tông cho "${g.name}"!`);
      }
     );
    };
   });

   treeEl.querySelectorAll('[data-edit-pchild-name]').forEach(inp => {
    inp.onchange = () => {
     const id = inp.getAttribute('data-edit-pchild-name');
     const cur = SC.ensureStepState();
     const p = cur.step.programs.find(x => x.id === id);
     if (p && inp.value.trim()) {
      p.name = inp.value.trim();
      C.saveMasterDB(cur);
      renderSettings();
      window.dispatchEvent(new Event('ep-step-refresh'));
     }
    };
   });

   treeEl.querySelectorAll('[data-pchild-swatch-id]').forEach(btn => {
    btn.onclick = () => {
     const id = btn.getAttribute('data-pchild-swatch-id');
     const hex = btn.getAttribute('data-swatch-hex');
     const cur = SC.ensureStepState();
     const p = cur.step.programs.find(x => x.id === id);
     if (p) {
      p.color = hex;
      C.saveMasterDB(cur);
      renderSettings();
      window.dispatchEvent(new Event('ep-step-refresh'));
     }
    };
   });

   treeEl.querySelectorAll('[data-edit-pchild-color]').forEach(inp => {
    inp.onchange = () => {
     const id = inp.getAttribute('data-edit-pchild-color');
     const cur = SC.ensureStepState();
     const p = cur.step.programs.find(x => x.id === id);
     if (p) {
      p.color = inp.value;
      C.saveMasterDB(cur);
      renderSettings();
      window.dispatchEvent(new Event('ep-step-refresh'));
     }
    };
   });

   treeEl.querySelectorAll('[data-del-pgroup]').forEach(btn => {
    btn.onclick = () => {
     const id = btn.getAttribute('data-del-pgroup');
     const cur = SC.ensureStepState();
     const g = cur.step.programParents.find(x => x.id === id);
     if (!g || cur.step.programParents.length <= 1) return;

     openDoubleConfirm(
      '🗑️ Xác Nhận Xóa Bộ Giáo Trình Lớn',
      `Bạn muốn xóa Bộ Lớn <b>${escapeHTML(g.name)}</b> cùng toàn bộ Giáo Trình Con bên trong?`,
      `Xác nhận lần 2: Xóa vĩnh viễn Bộ Lớn <b>${escapeHTML(g.name)}</b>.`,
      () => {
       const latest = SC.ensureStepState();
       if (latest.step.programParents.length <= 1) return;
       latest.step.programParents = latest.step.programParents.filter(x => x.id !== id);
       latest.step.programs = latest.step.programs.filter(x => x.parentId !== id);
       if (!latest.step.programs.length) {
        latest.step.programs.push({
         id: SC.uid('pc'),
         parentId: latest.step.programParents[0].id,
         name: 'Original',
         color: '#3F7D6A'
        });
       }
       C.saveMasterDB(latest);
       renderSettings();
       window.dispatchEvent(new Event('ep-step-refresh'));
      }
     );
    };
   });

   treeEl.querySelectorAll('[data-del-pchild]').forEach(btn => {
    btn.onclick = () => {
     const id = btn.getAttribute('data-del-pchild');
     const cur = SC.ensureStepState();
     const p = cur.step.programs.find(x => x.id === id);
     if (!p || cur.step.programs.length <= 1) return;

     openDoubleConfirm(
      '🗑️ Xác Nhận Xóa Giáo Trình Con',
      `Bạn muốn xóa Giáo Trình Con <b>${escapeHTML(p.name)}</b>?`,
      `Xác nhận lần 2: Xóa vĩnh viễn Giáo Trình Con <b>${escapeHTML(p.name)}</b>.`,
      () => {
       const latest = SC.ensureStepState();
       if (latest.step.programs.length <= 1) return;
       latest.step.programs = latest.step.programs.filter(x => x.id !== id);
       C.saveMasterDB(latest);
       renderSettings();
       window.dispatchEvent(new Event('ep-step-refresh'));
      }
     );
    };
   });
  }

  renderTemplatesConfig(step);
  applyCfgTier1AndAccordions();
 }

 function bindExtraEvents() {
  document.querySelectorAll('[data-step-tab]').forEach(btn => {
   btn.onclick = () => switchTab(btn.getAttribute('data-step-tab'));
  });

  // Universal section accordion toggles across all 5 tabs
  document.querySelectorAll('[data-sec-acc-toggle]').forEach(hdr => {
   const toggle = (e) => {
    if (e && e.target && e.target.closest('button, input, select, [data-stop-acc]')) return;
    const key = hdr.getAttribute('data-sec-acc-toggle');
    if (!key) return;
    secAccState[key] = secAccState[key] === false ? true : false;
    applySectionAccordions();
   };
   hdr.onclick = toggle;
   hdr.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
     e.preventDefault();
     toggle(e);
    }
   };
  });

  const dashGotoActBtn = document.getElementById('btn-dash-goto-activity');
  if (dashGotoActBtn) {
   dashGotoActBtn.onclick = () => switchTab('activity');
  }

  window.addEventListener('ep-step-open-lesson', (e) => {
   const lessonId = e.detail && e.detail.lessonId;
   if (!lessonId) return;
   const db = SC.ensureStepState();
   const meta = SC.findLessonMeta(db.step, lessonId);
   if (meta) {
    actParentId = meta.parent ? meta.parent.id : null;
    actProgramId = meta.program ? meta.program.id : null;
    actLessonId = lessonId;
   }
   switchTab('activity');
  });

  const applyTplBtn = document.getElementById('btn-act-apply-template');
  if (applyTplBtn) {
   applyTplBtn.onclick = () => {
    if (!actLessonId) {
     C.showToast('Hãy chọn một bài học trước!');
     return;
    }
    const tplSel = document.getElementById('step-act-template-sel');
    const tplId = tplSel ? tplSel.value : '';
    if (!tplId) return;

    const cur = SC.ensureStepState();
    const existing = cur.step.lessonActivities && cur.step.lessonActivities[actLessonId];
    const tpl = (cur.step.templates || []).find(t => t.id === tplId);
    const tplName = tpl ? tpl.name : 'Template';

    const doApply = () => {
     const latest = SC.ensureStepState();
     SC.applyTemplateToLesson(latest.step, actLessonId, tplId);
     C.saveMasterDB(latest);
     renderActivityTab();
     window.dispatchEvent(new Event('ep-step-stats-changed'));
     C.showToast(`Đã áp dụng mẫu "${tplName}" cho bài học!`);
    };

    if (existing && existing.rows && existing.rows.length > 0) {
     openDoubleConfirm(
      '📥 Xác Nhận Ghi Đè Bảng Hoạt Động',
      `Áp dụng mẫu <b>${escapeHTML(tplName)}</b> sẽ thay thế toàn bộ ${existing.rows.length} dòng hoạt động hiện tại của bài này.`,
      `Xác nhận lần 2: Ghi đè và tạo mới bảng theo mẫu <b>${escapeHTML(tplName)}</b>.`,
      doApply
     );
    } else {
     doApply();
    }
   };
  }

  const addRowBtn = document.getElementById('btn-act-add-row');
  if (addRowBtn) {
   addRowBtn.onclick = () => {
    if (!actLessonId) return;
    const cur = SC.ensureStepState();
    if (!cur.step.lessonActivities) cur.step.lessonActivities = {};
    if (!cur.step.lessonActivities[actLessonId]) {
     const tpl = (cur.step.templates || [])[0] || SC.createDefaultFlowTemplate();
     cur.step.lessonActivities[actLessonId] = {
      templateId: tpl.id,
      columns: (tpl.columns || []).map(c => ({ id: c.id, name: c.name })),
      rows: []
     };
    }
    const act = cur.step.lessonActivities[actLessonId];
    const vals = {};
    (act.columns || []).forEach(c => { vals[c.id] = ''; });
    act.rows.push({
     id: SC.uid('arow'),
     label: `Ngày ${act.rows.length + 1}`,
     values: vals,
     done: false
    });
    C.saveMasterDB(cur);
    renderActivityTab();
    window.dispatchEvent(new Event('ep-step-stats-changed'));
   };
  }

  const resetLessonActBtn = document.getElementById('btn-act-reset-lesson');
  if (resetLessonActBtn) {
   resetLessonActBtn.onclick = () => {
    if (!actLessonId) return;
    const cur = SC.ensureStepState();
    if (!cur.step.lessonActivities || !cur.step.lessonActivities[actLessonId]) return;
    openDoubleConfirm(
     '↺ Xác Nhận Xóa Bảng Hoạt Động Bài Này',
     'Xóa toàn bộ các dòng tiến độ chi tiết của bài học đang chọn?',
     'Xác nhận lần 2: Dữ liệu chi tiết bài này sẽ được làm trống.',
     () => {
      const latest = SC.ensureStepState();
      delete latest.step.lessonActivities[actLessonId];
      C.saveMasterDB(latest);
      renderActivityTab();
      window.dispatchEvent(new Event('ep-step-stats-changed'));
     }
    );
   };
  }

  const quickCompleteBtn = document.getElementById('btn-act-quick-complete');
  if (quickCompleteBtn) {
   quickCompleteBtn.onclick = () => {
    if (!actLessonId) {
     C.showToast('Hãy chọn một bài học trước!');
     return;
    }
    const cur = SC.ensureStepState();
    const meta = SC.findLessonMeta(cur.step, actLessonId);
    const title = meta ? meta.lesson.title : 'bài học';
    openDoubleConfirm(
     '⚡ Hoàn Thành Nhanh / Rút Ngắn Lộ Trình',
     `Đánh dấu <b>hoàn thành toàn bộ</b> các bước của bài <b>${escapeHTML(title)}</b> và tự động đồng bộ trạng thái <b>Done</b> sang Tab 3 (Lộ Trình Giáo Trình)?`,
     `Xác nhận lần 2: Chốt hoàn thành bài <b>${escapeHTML(title)}</b> ngay bây giờ.`,
     () => {
      const latest = SC.ensureStepState();
      const act = latest.step.lessonActivities && latest.step.lessonActivities[actLessonId];
      if (act && Array.isArray(act.rows)) {
       act.rows.forEach(r => { r.done = true; });
      }
      SC.syncLessonDoneFromActivity(latest.step, actLessonId, true);
      C.saveMasterDB(latest);
      renderActivityTab();
      renderTab2();
      window.dispatchEvent(new Event('ep-step-stats-changed'));
      C.showToast(`⚡ Đã hoàn thành nhanh bài "${title}" & đồng bộ sang Tab 3!`);
     }
    );
   };
  }

  const addTplBtn = document.getElementById('btn-tpl-add-new');
  if (addTplBtn) {
   addTplBtn.onclick = () => {
    const name = window.prompt('Nhập tên Master Template mới (VD: Power 7 ngày, Listening 10 ngày):');
    if (!name || !name.trim()) return;
    const rawDays = window.prompt('Tạo sẵn bao nhiêu dòng mẫu? (VD: 5, 6, 7...)', '5');
    const rowCount = Math.max(1, Math.min(30, parseInt(rawDays, 10) || 1));

    const cur = SC.ensureStepState();
    const col1 = SC.uid('col');
    const col2 = SC.uid('col');
    const defaultRows = [];
    for (let i = 1; i <= rowCount; i++) {
     defaultRows.push({
      id: SC.uid('r'),
      label: `Ngày ${i}`,
      values: { [col1]: '', [col2]: '' }
     });
    }
    const newTpl = {
     id: SC.uid('tpl'),
     name: name.trim(),
     columns: [
      { id: col1, name: 'Hoạt động chính' },
      { id: col2, name: 'Ghi chú / Mục tiêu' }
     ],
     defaultRows
    };
    cur.step.templates.push(newTpl);
    selectedTemplateId = newTpl.id;
    C.saveMasterDB(cur);
    renderSettings();
    renderActivityTab();
    C.showToast(`Đã tạo Master Template "${name.trim()}" gồm ${rowCount} dòng mẫu!`);
   };
  }

  const collapseAllBtn = document.getElementById('btn-step-collapse-all-stages');
  if (collapseAllBtn) {
   collapseAllBtn.onclick = () => {
    const db = SC.ensureStepState();
    (db.step.stages || []).forEach((st, idx) => {
     stageCollapseState[st.id || `stage_${idx}`] = true;
    });
    renderTab2();
   };
  }

  const expandAllBtn = document.getElementById('btn-step-expand-all-stages');
  if (expandAllBtn) {
   expandAllBtn.onclick = () => {
    const db = SC.ensureStepState();
    (db.step.stages || []).forEach((st, idx) => {
     stageCollapseState[st.id || `stage_${idx}`] = false;
    });
    renderTab2();
   };
  }

  const guideModal = document.getElementById('modal-step-guide');
  const openG = document.getElementById('btn-step-guide');
  if (openG && guideModal) openG.onclick = () => guideModal.classList.add('open');
  const closeX = document.getElementById('btn-close-step-guide-x');
  const closeOk = document.getElementById('btn-close-step-guide-ok');
  if (closeX) closeX.onclick = () => guideModal.classList.remove('open');
  if (closeOk) closeOk.onclick = () => guideModal.classList.remove('open');

  const fbModal = document.getElementById('modal-step-feedback');
  const openFb = document.getElementById('btn-step-feedback');
  if (openFb && fbModal) openFb.onclick = () => fbModal.classList.add('open');
  const closeFbX = document.getElementById('btn-close-step-fb-x');
  const closeFbC = document.getElementById('btn-close-step-fb-cancel');
  if (closeFbX) closeFbX.onclick = () => fbModal.classList.remove('open');
  if (closeFbC) closeFbC.onclick = () => fbModal.classList.remove('open');
  const sendFbBtn = document.getElementById('btn-send-step-fb');
  if (sendFbBtn && fbModal) {
   sendFbBtn.onclick = () => {
    const checks = Array.from(fbModal.querySelectorAll('input[type="checkbox"]:checked')).map(x => x.value);
    const note = (document.getElementById('step-fb-note') || {}).value || '';
    const text = `[Step Tracker V6.3 Feedback]\n- Tính năng: ${checks.join(', ') || 'Không tick'}\n- Ghi chú: ${note.trim() || '—'}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
     navigator.clipboard.writeText(text).then(() => C.showToast('📋 Đã copy đề xuất nâng cấp!'));
    } else {
     C.showToast('Đã ghi nhận đề xuất nâng cấp!');
    }
    fbModal.classList.remove('open');
   };
  }

  const stageModal = document.getElementById('modal-step-add-stage');
  const openStageBtn = document.getElementById('btn-step-open-add-stage');
  if (openStageBtn && stageModal) {
   openStageBtn.onclick = () => {
    const db = SC.ensureStepState();
    const progSel = document.getElementById('step-stage-program');
    if (progSel) {
     progSel.innerHTML = db.step.programs.map(p =>
      `<option value="${p.id}" ${p.parentId === selectedParentId ? 'selected' : ''}>${escapeHTML(getProgramFullName(db.step, p.id))}</option>`
     ).join('');
    }
    const nameInp = document.getElementById('step-stage-name');
    const customInp = document.getElementById('step-stage-custom-list');
    if (nameInp) nameInp.value = '';
    if (customInp) customInp.value = '';
    stageModal.classList.add('open');
   };
  }
  const closeSX = document.getElementById('btn-close-stage-x');
  const closeSC = document.getElementById('btn-close-stage-cancel');
  if (closeSX) closeSX.onclick = () => stageModal.classList.remove('open');
  if (closeSC) closeSC.onclick = () => stageModal.classList.remove('open');

  const saveStageBtn = document.getElementById('btn-save-new-stage');
  if (saveStageBtn) {
   saveStageBtn.onclick = () => {
    const progId = document.getElementById('step-stage-program').value;
    const stageName = (document.getElementById('step-stage-name') || {}).value.trim();
    const goal = document.getElementById('step-stage-goal').value.trim();
    const customRaw = ((document.getElementById('step-stage-custom-list') || {}).value || '').trim();
    const prefix = document.getElementById('step-stage-prefix').value.trim() || 'Session';
    const count = Math.max(1, Math.min(200, Number(document.getElementById('step-stage-count').value || 10)));

    let lessons = [];
    if (customRaw) {
     lessons = customRaw
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean)
      .map(title => ({ id: SC.uid('ls'), title, note: '', done: false }));
    } else {
     for (let i = 1; i <= count; i++) {
      lessons.push({ id: SC.uid('ls'), title: `${prefix} ${String(i).padStart(2, '0')}`, note: '', done: false });
     }
    }

    const db = SC.ensureStepState();
    const newId = SC.uid('stage');
    db.step.stages.push({
     id: newId,
     programId: progId,
     name: stageName || `Giai đoạn ${db.step.stages.length + 1}`,
     goal,
     lessons
    });

    const progObj = (db.step.programs || []).find(p => p.id === progId);
    if (progObj && progObj.parentId) {
     selectedParentId = progObj.parentId;
    }
    stageCollapseState[newId] = false;

    C.saveMasterDB(db);
    stageModal.classList.remove('open');
    renderTab2();
    window.dispatchEvent(new Event('ep-step-stats-changed'));
    C.showToast(`Đã tạo giai đoạn mới gồm ${lessons.length} bài học!`);
   };
  }

  const saveGenBtn = document.getElementById('btn-step-save-general');
  if (saveGenBtn) {
   saveGenBtn.onclick = () => {
    const lang = C.getLang();
    const startVN = document.getElementById('step-cfg-start-date').value.trim();
    const isoStart = C.parseVNDateToISO(startVN);
    if (!isoStart) {
     C.showToast(lang === 'en' ? 'Invalid start date DD/MM/YYYY.' : 'Ngày bắt đầu không hợp lệ (DD/MM/YYYY)!');
     return;
    }
    const db = SC.ensureStepState();
    db.step.startDate = SC.getMondayISO(isoStart);
    db.step.slotMinutes = Math.max(5, Math.min(180, Number(document.getElementById('step-cfg-slot-mins').value || 25)));
    db.step.weeklyTargetHours = Math.max(1, Number(document.getElementById('step-cfg-weekly-target').value || 15));
    C.saveMasterDB(db);
    renderSettings();
    window.dispatchEvent(new Event('ep-step-refresh'));
    C.showToast(lang === 'en' ? 'Saved general settings!' : 'Đã lưu tham số chung!');
   };
  }

  const resetSlotColorsBtn = document.getElementById('btn-step-reset-slot-colors');
  if (resetSlotColorsBtn) {
   resetSlotColorsBtn.onclick = () => {
    openDoubleConfirm(
     '🎨 Xác Nhận Reset Màu Slot',
     'Đặt lại màu tiêu đề của toàn bộ các Slot về dải 10 màu khoa học mặc định?',
     'Xác nhận lần 2: Màu hiện tại của các Slot sẽ được đặt lại theo thứ tự 10 màu chuẩn.',
     () => {
      const db = SC.ensureStepState();
      db.step.slots.forEach((sl, idx) => {
       sl.color = SC.SCIENTIFIC_PALETTE[idx % SC.SCIENTIFIC_PALETTE.length].hex;
      });
      C.saveMasterDB(db);
      renderSettings();
      window.dispatchEvent(new Event('ep-step-refresh'));
      C.showToast('🎨 Đã reset màu Slot về dải 10 màu khoa học!');
     }
    );
   };
  }

  const addSlotBtn = document.getElementById('btn-step-add-slot');
  if (addSlotBtn) {
   addSlotBtn.onclick = () => {
    const db = SC.ensureStepState();
    const n = db.step.slots.length + 1;
    const defaultHex = SC.SCIENTIFIC_PALETTE[(n - 1) % SC.SCIENTIFIC_PALETTE.length].hex;
    db.step.slots.push({
     id: SC.uid('slot'),
     where: 'Home',
     name: `Slot ${n}`,
     color: defaultHex,
     active: true
    });
    C.saveMasterDB(db);
    renderSettings();
    window.dispatchEvent(new Event('ep-step-refresh'));
   };
  }

  const addPgBtn = document.getElementById('btn-step-add-pgroup');
  if (addPgBtn) {
   addPgBtn.onclick = () => {
    const inp = document.getElementById('step-new-pgroup-name');
    const name = inp.value.trim();
    if (!name) return;
    const db = SC.ensureStepState();
    const toneColor = SC.SCIENTIFIC_PALETTE[db.step.programParents.length % SC.SCIENTIFIC_PALETTE.length].hex;
    db.step.programParents.push({ id: SC.uid('pg'), name, toneColor });
    inp.value = '';
    C.saveMasterDB(db);
    renderSettings();
    renderTab2();
    renderActivityTab();
    window.dispatchEvent(new Event('ep-step-refresh'));
   };
  }

  const addPcBtn = document.getElementById('btn-step-add-pchild');
  if (addPcBtn) {
   addPcBtn.onclick = () => {
    const parentId = document.getElementById('step-child-pgroup-select').value;
    const inp = document.getElementById('step-new-pchild-name');
    const color = document.getElementById('step-new-pchild-color').value || '#3F7D6A';
    const name = inp.value.trim();
    if (!name || !parentId) return;
    const db = SC.ensureStepState();
    db.step.programs.push({ id: SC.uid('pc'), parentId, name, color });
    inp.value = '';
    C.saveMasterDB(db);
    renderSettings();
    renderTab2();
    renderActivityTab();
    window.dispatchEvent(new Event('ep-step-refresh'));
   };
  }

  window.addEventListener('ep-db-updated', () => {
   renderTab2();
   renderActivityTab();
   renderSettings();
   applySectionAccordions();
  });
  window.addEventListener('ep-step-stats-changed', renderTab2);
  window.addEventListener('ep-lang-changed', () => {
   renderTab2();
   renderActivityTab();
   renderSettings();
   applySectionAccordions();
  });

  document.querySelectorAll('[data-cfg-section]').forEach(btn => {
   btn.onclick = () => {
    cfgTier1Section = btn.getAttribute('data-cfg-section') || 'system';
    applyCfgTier1AndAccordions();
   };
  });

  document.querySelectorAll('[data-cfg-acc-toggle]').forEach(hdr => {
   const toggle = (e) => {
    if (e && e.target && e.target.closest('button, input, select, [data-stop-acc]')) return;
    const key = hdr.getAttribute('data-cfg-acc-toggle');
    if (!key) return;
    cfgAccState[key] = cfgAccState[key] === false ? true : false;
    applyCfgTier1AndAccordions();
   };
   hdr.onclick = toggle;
   hdr.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
     e.preventDefault();
     toggle(e);
    }
   };
  });

  const tplCollapseAllBtn = document.getElementById('btn-tpl-collapse-all');
  if (tplCollapseAllBtn) {
   tplCollapseAllBtn.onclick = () => {
    secAccState['templates-card'] = true;
    applySectionAccordions();
   };
  }
  const tplExpandAllBtn = document.getElementById('btn-tpl-expand-all');
  if (tplExpandAllBtn) {
   tplExpandAllBtn.onclick = () => {
    secAccState['templates-card'] = false;
    applySectionAccordions();
   };
  }
 }

 bindExtraEvents();
 renderTab2();
 renderActivityTab();
 renderSettings();
 applySectionAccordions();
})();
