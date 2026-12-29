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

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getActiveTabLabel() {
    const activeBtn = document.querySelector('[data-step-tab].active');
    if (!activeBtn) return 'Tab 1 – Lịch Chấm Công Tuần';
    return activeBtn.textContent.trim();
  }

  function buildUpgradePrompt() {
    const typeChecks = Array.from(document.querySelectorAll('#upgrade-type-checks input[type="checkbox"]:checked'))
      .map(el => el.value);
    const areaSel = document.getElementById('upgrade-target-area');
    const noteInp = document.getElementById('upgrade-note-input');
    const activeTab = getActiveTabLabel();

    const chosenArea = areaSel && areaSel.value !== 'Tab hiện tại' ? areaSel.value : activeTab;
    const typeText = typeChecks.length ? typeChecks.join(', ') : 'Chưa chọn (AI tự đề xuất)';
    const noteText = noteInp && noteInp.value.trim() ? noteInp.value.trim() : 'Nhờ AI gợi ý phương án tối ưu nhất theo Theme PlaceMakers Navy #002D62.';

    const badgeEl = document.getElementById('upgrade-context-badge');
    if (badgeEl) {
      badgeEl.textContent = `Step Tracker V6.2 BETA • Đang ở: ${activeTab}`;
    }

    const out = document.getElementById('upgrade-output-box');
    if (out) {
      out.value = `@english-program-html Yêu cầu nâng cấp cho **Step Tracker V6.2 BETA**:
- Vị trí: ${chosenArea}
- Loại thay đổi: ${typeText}
- Mô tả chi tiết: ${noteText}
- Quy tắc: Hỏi xác nhận dạng checklist [ ] trước khi xuất code, bảo toàn dữ liệu ep_master_db_v50 và xuất bản /beta trước.`;
    }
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

  function switchTab(tabName) {
    document.querySelectorAll('[data-step-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-step-tab') === tabName);
    });
    document.querySelectorAll('.tab-pane').forEach(pane => {
      pane.classList.toggle('active', pane.id === `step-pane-${tabName}`);
    });
    if (tabName === 'curriculum') renderTab2();
    if (tabName === 'exam200') renderExams();
    if (tabName === 'settings') renderSettings();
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
            cur.step.stages[sIdx].lessons.push({ title, note: '', done: false });
          });
          const stKey = cur.step.stages[sIdx].id || `stage_${sIdx}`;
          stageCollapseState[stKey] = false;
          C.saveMasterDB(cur);
          renderTab2();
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
          }
        );
      };
    });
  }

  function renderExams() {
    const db = SC.ensureStepState();
    const step = db.step;
    const lang = C.getLang();
    const tbody = document.getElementById('step-exam-tbody');
    const dateInp = document.getElementById('step-exam-date');
    if (dateInp && !dateInp.value) dateInp.value = C.formatVNDate(C.todayISO());
    if (!tbody) return;

    if (!step.exams.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:14px;">
        ${lang === 'en' ? 'No 200h exam records yet.' : 'Chưa có bản ghi thi kiểm tra mốc 200h nào.'}
      </td></tr>`;
      return;
    }

    tbody.innerHTML = step.exams.map((ex, idx) => `
      <tr>
        <td><span class="badge badge-navy">${ex.milestone}h</span></td>
        <td>${C.formatVNDate(ex.date)}</td>
        <td style="font-weight:600;">${escapeHTML(ex.type || '—')}</td>
        <td><span class="badge badge-good">${escapeHTML(ex.score || '—')}</span></td>
        <td>${escapeHTML(ex.note || '')}</td>
        <td><button type="button" class="btn btn-xs btn-danger" data-del-exam="${idx}">✖</button></td>
      </tr>`).join('');

    tbody.querySelectorAll('[data-del-exam]').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-del-exam'));
        const cur = SC.ensureStepState();
        const ex = cur.step.exams[idx];
        if (!ex) return;

        openDoubleConfirm(
          '🗑️ Xác Nhận Xóa Kết Quả Thi 200h',
          `Bạn muốn xóa bản ghi thi mốc <b>${ex.milestone}h</b> (${C.formatVNDate(ex.date)})?`,
          `Xác nhận lần 2: Xóa vĩnh viễn kết quả thi này.`,
          () => {
            const latest = SC.ensureStepState();
            latest.step.exams.splice(idx, 1);
            C.saveMasterDB(latest);
            renderExams();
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
  }

  function bindExtraEvents() {
    document.querySelectorAll('[data-step-tab]').forEach(btn => {
      btn.onclick = () => switchTab(btn.getAttribute('data-step-tab'));
    });

    // Modal Trợ Lý Tạo Lệnh Nâng Cấp (Phương án 1: đủ cả 3 tính năng)
    const upgradeModal = document.getElementById('modal-step-upgrade');
    const openUpgradeBtn = document.getElementById('btn-step-upgrade-prompt');
    const closeUpX = document.getElementById('btn-close-upgrade-x');
    const closeUpCancel = document.getElementById('btn-close-upgrade-cancel');
    const copyUpBtn = document.getElementById('btn-copy-upgrade-prompt');

    if (openUpgradeBtn && upgradeModal) {
      openUpgradeBtn.onclick = () => {
        buildUpgradePrompt();
        upgradeModal.classList.add('open');
      };
    }
    if (closeUpX && upgradeModal) closeUpX.onclick = () => upgradeModal.classList.remove('open');
    if (closeUpCancel && upgradeModal) closeUpCancel.onclick = () => upgradeModal.classList.remove('open');

    document.querySelectorAll('#upgrade-type-checks input[type="checkbox"]').forEach(chk => {
      chk.onchange = buildUpgradePrompt;
    });
    const upArea = document.getElementById('upgrade-target-area');
    const upNote = document.getElementById('upgrade-note-input');
    if (upArea) upArea.onchange = buildUpgradePrompt;
    if (upNote) upNote.oninput = buildUpgradePrompt;

    if (copyUpBtn) {
      copyUpBtn.onclick = () => {
        const out = document.getElementById('upgrade-output-box');
        if (!out) return;
        out.select();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(out.value).then(() => {
            C.showToast('📋 Đã sao chép lệnh nâng cấp! Dán sang Gemini để dùng ngay.');
          }).catch(() => {
            document.execCommand('copy');
            C.showToast('📋 Đã sao chép lệnh nâng cấp!');
          });
        } else {
          document.execCommand('copy');
          C.showToast('📋 Đã sao chép lệnh nâng cấp!');
        }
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
            .map(title => ({ title, note: '', done: false }));
        } else {
          for (let i = 1; i <= count; i++) {
            lessons.push({ title: `${prefix} ${String(i).padStart(2, '0')}`, note: '', done: false });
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
        C.showToast(`Đã tạo giai đoạn mới gồm ${lessons.length} bài học!`);
      };
    }

    const addExamBtn = document.getElementById('btn-step-add-exam');
    if (addExamBtn) {
      addExamBtn.onclick = () => {
        const lang = C.getLang();
        const milestone = Math.max(200, Number(document.getElementById('step-exam-milestone').value || 200));
        const dateVN = document.getElementById('step-exam-date').value.trim();
        const type = document.getElementById('step-exam-type').value.trim();
        const score = document.getElementById('step-exam-score').value.trim();
        const note = document.getElementById('step-exam-note').value.trim();

        const isoDate = C.parseVNDateToISO(dateVN);
        if (!isoDate) {
          C.showToast(lang === 'en' ? 'Invalid exam date DD/MM/YYYY.' : 'Ngày thi không hợp lệ trên lịch thực tế (DD/MM/YYYY)!');
          return;
        }
        const db = SC.ensureStepState();
        db.step.exams.push({ milestone, date: isoDate, type, score, note });
        C.saveMasterDB(db);
        document.getElementById('step-exam-score').value = '';
        document.getElementById('step-exam-note').value = '';
        renderExams();
        C.showToast(lang === 'en' ? 'Exam milestone saved!' : 'Đã lưu kết quả thi mốc 200h!');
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
        window.dispatchEvent(new Event('ep-step-refresh'));
      };
    }

    window.addEventListener('ep-db-updated', () => {
      renderTab2();
      renderExams();
      renderSettings();
    });
    window.addEventListener('ep-step-stats-changed', renderTab2);
    window.addEventListener('ep-lang-changed', () => {
      renderTab2();
      renderExams();
      renderSettings();
    });
  }

  bindExtraEvents();
  renderTab2();
  renderExams();
  renderSettings();
})();
