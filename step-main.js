/* ==========================================================================
   STEP TRACKER V5.1 - TAB 1 (USER-DRIVEN WEEKLY GRID & SLOTS)
   AND TAB 2 (USER-DEFINED SEQUENTIAL STAGES, HOURS/DAYS STATS,
   AUTO-PARENT SELECTION, BULK LESSON CREATOR & AUTO-LOCK COMPLETED LESSONS)
   ========================================================================== */

(function () {
  'use strict';

  const DAY_NAMES = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];
  const STATUS_OPTIONS = [
    { value: '', label: '— Trống —', cls: '' },
    { value: 'Good', label: 'Good', cls: 'slot-Good' },
    { value: 'Inprocess', label: 'Inprocess', cls: 'slot-Inprocess' },
    { value: 'Bad', label: 'Bad', cls: 'slot-Bad' },
    { value: 'Ignore', label: 'Ignore', cls: 'slot-Ignore' }
  ];

  let currentMondayISO = null;
  let activePopover = null;

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function closeSlotPopover() {
    if (activePopover) {
      activePopover.remove();
      activePopover = null;
    }
  }

  /* ========================================================================
     TAB 1: USER-DRIVEN WEEKLY GRID (NO DELOAD, NO LOCK-DAY, NO COPY-DAY)
     ======================================================================== */
  function openSlotEditorPopover(anchorEl, dateISO, slotId) {
    closeSlotPopover();
    const s = StepCore.getStepState();
    const dayLog = s.logs[dateISO] || {};
    const rawEntry = dayLog[slotId];
    const currentStatus = typeof rawEntry === 'string' ? rawEntry : ((rawEntry && rawEntry.status) || '');
    const currentProgId = (rawEntry && typeof rawEntry === 'object' && rawEntry.programId) || (s.programs[0] ? s.programs[0].id : '');

    const pop = document.createElement('div');
    pop.className = 'slot-popover';

    const progOptions = `<option value="">-- Chọn Nhánh Con (tùy ý) --</option>` +
      s.programs.map((p) => `<option value="${p.id}" ${p.id === currentProgId ? 'selected' : ''}>[${escapeHTML(p.parentGroup)}] ${escapeHTML(p.name)}</option>`).join('');

    pop.innerHTML = `
      <div style="font-size:0.78rem;font-weight:700;color:var(--navy);margin-bottom:6px;">
        📅 ${EP_Core.formatVNDate(dateISO)}
      </div>
      <div style="margin-bottom:8px;">
        <label style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted);margin-bottom:3px;">Chương trình học (Nhánh Con):</label>
        <select id="pop-slot-program" class="select" style="width:100%;font-size:0.8rem;padding:4px 6px;">
          ${progOptions}
        </select>
      </div>
      <div style="font-size:0.74rem;font-weight:700;color:var(--text-muted);margin-bottom:4px;">Trạng thái hoàn thành:</div>
      <div class="pop-status-grid">
        ${STATUS_OPTIONS.map((opt) => `
          <button type="button" class="pop-status-btn ${opt.cls}" data-st="${opt.value}" style="${opt.value === currentStatus ? 'outline:2px solid var(--navy);' : ''}">
            ${opt.label}
          </button>
        `).join('')}
      </div>
    `;

    document.body.appendChild(pop);
    activePopover = pop;

    const rect = anchorEl.getBoundingClientRect();
    const top = Math.min(window.innerHeight - 230, rect.bottom + window.scrollY + 4);
    const left = Math.min(window.innerWidth - 265, Math.max(8, rect.left + window.scrollX));
    pop.style.top = `${top}px`;
    pop.style.left = `${left}px`;

    const selProg = pop.querySelector('#pop-slot-program');
    selProg.onchange = () => {
      const cur = StepCore.getStepState();
      if (!cur.logs[dateISO]) cur.logs[dateISO] = {};
      const prev = cur.logs[dateISO][slotId];
      const prevSt = typeof prev === 'string' ? prev : ((prev && prev.status) || 'Good');
      cur.logs[dateISO][slotId] = { status: prevSt, programId: selProg.value };
      StepCore.saveStepState(cur);
    };

    pop.querySelectorAll('[data-st]').forEach((btn) => {
      btn.onclick = () => {
        const chosenSt = btn.getAttribute('data-st');
        const chosenProg = selProg.value;
        const cur = StepCore.getStepState();
        if (!cur.logs[dateISO]) cur.logs[dateISO] = {};
        if (!chosenSt) {
          delete cur.logs[dateISO][slotId];
        } else {
          cur.logs[dateISO][slotId] = { status: chosenSt, programId: chosenProg };
        }
        closeSlotPopover();
        StepCore.saveStepState(cur);
      };
    });
  }

  function renderWeeklyGrid() {
    const s = StepCore.getStepState();
    if (!currentMondayISO) currentMondayISO = StepCore.getMondayOfWeek(EP_Core.todayISO());

    const sundayISO = EP_Core.addDaysISO(currentMondayISO, 6);
    document.getElementById('lbl-week-range').textContent =
      `${EP_Core.formatVNDate(currentMondayISO)} → ${EP_Core.formatVNDate(sundayISO)}`;

    const netHoursPerGood = s.netMinutesPerBlock / 60;
    const progMap = {};
    s.programs.forEach((p) => { progMap[p.id] = p; });

    const weekDates = [];
    let weekGoodCount = 0;
    for (let i = 0; i < 7; i++) {
      const dISO = EP_Core.addDaysISO(currentMondayISO, i);
      const dayLog = s.logs[dISO] || {};
      let dayGood = 0;
      s.slots.forEach((sl) => {
        const entry = dayLog[sl.id];
        const st = typeof entry === 'string' ? entry : (entry && entry.status);
        if (st === 'Good') {
          dayGood++;
          weekGoodCount++;
        }
      });
      weekDates.push({
        iso: dISO,
        dayName: DAY_NAMES[i],
        isRest: StepCore.isDateRestDay(s, dISO),
        dayHours: (dayGood * netHoursPerGood).toFixed(1)
      });
    }

    document.getElementById('lbl-week-hours').textContent =
      `Tuần này: ${(weekGoodCount * netHoursPerGood).toFixed(1)} giờ`;

    const todayISO = EP_Core.todayISO();

    const headerCols = weekDates.map((d) => `
      <th style="min-width:128px;${d.iso === todayISO ? 'background:#001F44;' : ''}">
        <div>${d.dayName} (${EP_Core.formatVNDate(d.iso).slice(0, 5)})</div>
        <div style="font-size:0.74rem;font-weight:500;opacity:0.9;margin:2px 0;">
          ${d.isRest ? '🏖️ Ngày Nghỉ' : `⏱ ${d.dayHours} giờ`}
        </div>
        <button type="button" class="btn btn-header btn-xs" data-toggle-rest="${d.iso}" style="margin-top:2px;font-size:0.7rem;">
          ${d.isRest ? 'Ngày Nghỉ ⇄ Ngày Học' : 'Ngày Học ⇄ Ngày Nghỉ'}
        </button>
      </th>
    `).join('');

    const bodyRows = s.slots.map((sl, idx) => {
      const cells = weekDates.map((d) => {
        if (d.isRest) {
          return `<td class="rest-day-col" style="color:var(--text-muted);font-size:0.78rem;">Nghỉ</td>`;
        }
        const dayLog = s.logs[d.iso] || {};
        const entry = dayLog[sl.id];
        const st = typeof entry === 'string' ? entry : ((entry && entry.status) || '');
        const progId = (entry && typeof entry === 'object' && entry.programId) || '';
        const prog = progId ? progMap[progId] : null;

        const cls = st ? `slot-cell slot-${st}` : 'slot-cell';
        const progBadge = prog
          ? `<span class="slot-prog-tag" style="background:${prog.color};">${escapeHTML(prog.name)}</span>`
          : '';
        const stLabel = st ? `<div style="font-weight:700;font-size:0.76rem;">${st}</div>` : `<div style="color:#9CA3AF;font-size:0.74rem;">+ Chọn</div>`;

        return `
          <td class="${cls}" data-date="${d.iso}" data-slot="${sl.id}">
            ${progBadge}
            ${stLabel}
          </td>`;
      }).join('');

      return `
        <tr>
          <td class="slot-label-col">
            <span style="color:var(--text-muted);margin-right:4px;">#${idx + 1}</span> ${escapeHTML(sl.name)}
          </td>
          ${cells}
        </tr>`;
    }).join('');

    const wrap = document.getElementById('weekly-grid-container');
    wrap.innerHTML = `
      <table class="weekly-table">
        <thead>
          <tr>
            <th style="width:140px;">STT / Slot</th>
            ${headerCols}
          </tr>
        </thead>
        <tbody>${bodyRows}</tbody>
      </table>`;

    wrap.querySelectorAll('[data-toggle-rest]').forEach((btn) => {
      btn.onclick = () => {
        const dISO = btn.getAttribute('data-toggle-rest');
        const cur = StepCore.getStepState();
        const currentlyRest = StepCore.isDateRestDay(cur, dISO);
        cur.restOverrides[dISO] = !currentlyRest;
        StepCore.saveStepState(cur);
      };
    });

    wrap.querySelectorAll('td.slot-cell').forEach((td) => {
      td.onclick = (e) => {
        e.stopPropagation();
        openSlotEditorPopover(td, td.getAttribute('data-date'), td.getAttribute('data-slot'));
      };
    });
  }

  /* ========================================================================
     TAB 2 — KHỐI 2A: USER-DEFINED SEQUENTIAL STAGES (UNLOCKS AT 100%)
     ======================================================================== */
  function renderStages(s, analytics) {
    document.getElementById('lbl-total-hours-badge').textContent =
      `Tổng giờ thực học: ${analytics.totalHours.toFixed(1)} giờ`;

    const wrap = document.getElementById('stages-container');
    if (!s.stages.length) {
      wrap.innerHTML = `<div style="padding:14px;color:var(--text-muted);">Chưa có giai đoạn nào. Bấm <b>➕ Thêm giai đoạn</b> để tự thiết kế lộ trình của bạn.</div>`;
      return;
    }

    let remainingHoursPool = analytics.totalHours;
    let previousStageCompleted = true;

    wrap.innerHTML = s.stages.map((stg, idx) => {
      const target = Math.max(1, Number(stg.targetHours || 50));
      const isUnlocked = previousStageCompleted;
      const earnedInStage = isUnlocked ? Math.min(target, Math.max(0, remainingHoursPool)) : 0;
      if (isUnlocked) remainingHoursPool = Math.max(0, remainingHoursPool - earnedInStage);

      const pct = Math.min(100, (earnedInStage / target) * 100);
      const isCompleted = isUnlocked && earnedInStage >= target;
      previousStageCompleted = isCompleted;

      let statusBadge = `<span class="badge badge-gray">🔒 Chờ giai đoạn trước đạt 100%</span>`;
      if (isCompleted) statusBadge = `<span class="badge badge-good">🏆 Đã hoàn thành 100%</span>`;
      else if (isUnlocked) statusBadge = `<span class="badge badge-navy">🔓 Đang thực hiện (${pct.toFixed(1)}%)</span>`;

      return `
        <div class="pulse-item" style="opacity:${isUnlocked ? '1' : '0.72'};border-left:4px solid ${isCompleted ? 'var(--good-border)' : (isUnlocked ? 'var(--navy)' : 'var(--border)')};">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;">
            <div>
              <div style="font-weight:700;color:var(--navy);font-size:0.93rem;">
                #${idx + 1}. ${escapeHTML(stg.name)}
              </div>
              <div style="margin-top:3px;">${statusBadge}</div>
            </div>
            <div class="crud-actions">
              <button type="button" class="crud-btn" data-stg-move="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Chuyển lên">⬆</button>
              <button type="button" class="crud-btn" data-stg-move="down" data-idx="${idx}" ${idx === s.stages.length - 1 ? 'disabled' : ''} title="Chuyển xuống">⬇</button>
              <button type="button" class="crud-btn" data-stg-edit="${stg.id}" title="Sửa giai đoạn">✏️</button>
              <button type="button" class="crud-btn del" data-stg-del="${stg.id}" title="Xóa giai đoạn">🗑️</button>
            </div>
          </div>

          <div style="font-size:0.82rem;color:var(--text-body);margin-bottom:8px;">
            ${escapeHTML(stg.desc || '')}
          </div>

          <div style="display:flex;justify-content:space-between;font-size:0.78rem;font-weight:700;margin-bottom:4px;">
            <span>Tiến độ giờ: ${earnedInStage.toFixed(1)} / ${target} giờ</span>
            <span>${pct.toFixed(1)}%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${isCompleted ? 'good' : ''}" style="width:${pct}%;"></div>
          </div>
        </div>`;
    }).join('');

    wrap.querySelectorAll('[data-stg-move]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-idx'));
        const dir = btn.getAttribute('data-stg-move');
        const cur = StepCore.getStepState();
        const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= cur.stages.length) return;
        const tmp = cur.stages[idx];
        cur.stages[idx] = cur.stages[swapIdx];
        cur.stages[swapIdx] = tmp;
        StepCore.saveStepState(cur);
      };
    });

    wrap.querySelectorAll('[data-stg-edit]').forEach((btn) => {
      btn.onclick = () => openStageModal(btn.getAttribute('data-stg-edit'));
    });

    wrap.querySelectorAll('[data-stg-del]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-stg-del');
        const cur = StepCore.getStepState();
        const stg = cur.stages.find((x) => x.id === id);
        if (!stg) return;
        EP_Core.confirmAction('🗑️ Xóa Giai Đoạn', `Xóa giai đoạn <b>${escapeHTML(stg.name)}</b>?`, () => {
          cur.stages = cur.stages.filter((x) => x.id !== id);
          StepCore.saveStepState(cur);
        }, true);
      };
    });
  }

  /* ========================================================================
     TAB 2 — KHỐI 2B: HIERARCHICAL STATS (ONLY HOURS & STUDY DAYS, NO BLOCKS)
     ======================================================================== */
  function renderHierarchyStats(s, analytics) {
    const wrap = document.getElementById('hierarchy-stats-container');

    const html = s.parentGroups.map((parentName) => {
      const pHours = (analytics.hoursByParent[parentName] || 0).toFixed(1);
      const pDays = analytics.daysByParent[parentName] ? analytics.daysByParent[parentName].size : 0;
      const children = s.programs.filter((p) => p.parentGroup === parentName);

      const childRows = children.map((p) => {
        const cHours = (analytics.hoursByProgram[p.id] || 0).toFixed(1);
        const cDays = analytics.daysByProgram[p.id] ? analytics.daysByProgram[p.id].size : 0;
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border:1px solid var(--border-light);border-radius:6px;background:var(--white);">
            <div style="display:flex;align-items:center;gap:6px;">
              <span style="display:inline-block;width:11px;height:11px;border-radius:3px;background:${p.color};"></span>
              <b style="font-size:0.84rem;">${escapeHTML(p.name)}</b>
            </div>
            <div style="font-size:0.8rem;font-weight:700;color:var(--navy);">
              ${cHours} giờ · ${cDays} ngày
            </div>
          </div>`;
      }).join('');

      return `
        <div class="pulse-item" style="margin-bottom:10px;border-left:4px solid var(--navy);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <div style="font-weight:700;color:var(--navy);font-size:0.92rem;">📂 Nhóm Cha: ${escapeHTML(parentName)}</div>
            <span class="badge badge-navy">Tổng: ${pHours} giờ · ${pDays} ngày thực học</span>
          </div>
          <div class="grid-3">${childRows || '<div style="font-size:0.8rem;color:var(--text-muted);">Chưa có Nhánh Con.</div>'}</div>
        </div>`;
    }).join('');

    wrap.innerHTML = html;
  }

  /* ========================================================================
     TAB 2 — KHỐI 2C: COURSES, AUTO-LOCK COMPLETED LESSONS & COLLAPSE PER COURSE
     ======================================================================== */
  function renderCoursesList(s) {
    const wrap = document.getElementById('courses-list-container');
    if (!s.courses.length) {
      wrap.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);">Chưa có bộ giáo trình nào. Bấm <b>➕ Thêm bộ giáo trình</b> để tạo nhanh toàn bộ danh sách bài học.</div>`;
      return;
    }

    const progMap = {};
    s.programs.forEach((p) => { progMap[p.id] = p; });

    wrap.innerHTML = s.courses.map((crs) => {
      const prog = progMap[crs.programId];
      const isHidden = Boolean(s.collapsedCourses[crs.id]);
      const completedLessons = crs.lessons.filter((ls) => ls.rounds >= ls.estRounds).length;
      const pct = crs.lessons.length ? Math.round((completedLessons / crs.lessons.length) * 100) : 0;

      const lessonRows = crs.lessons.map((ls, idx) => {
        const isDone = ls.rounds >= ls.estRounds;
        const isLocked = Boolean(ls.locked);

        return `
          <tr style="${isDone ? 'background:var(--good-bg);' : ''}">
            <td style="width:48px;">${idx + 1}</td>
            <td>
              <b>${escapeHTML(ls.title)}</b>
              ${isLocked ? `<span class="badge badge-good" style="margin-left:6px;">🔒 Đã khóa hoàn thành</span>` : ''}
            </td>
            <td style="width:140px;"><b>${ls.rounds} / ${ls.estRounds}</b> vòng</td>
            <td style="width:230px;">
              <div class="crud-actions">
                ${isLocked
                  ? `<button type="button" class="btn btn-outline btn-xs" data-ls-unlock="${crs.id}:${idx}">🔓 Mở khóa để sửa</button>`
                  : `
                    <button type="button" class="crud-btn" data-ls-step="${crs.id}:${idx}:-1" title="Giảm 1 vòng">➖</button>
                    <button type="button" class="btn btn-good btn-xs" data-ls-step="${crs.id}:${idx}:1" title="Tăng 1 vòng">➕ 1 vòng</button>
                    <button type="button" class="crud-btn" data-ls-rename="${crs.id}:${idx}" title="Đổi tên bài">✏️</button>
                  `}
              </div>
            </td>
          </tr>`;
      }).join('');

      return `
        <div class="pulse-item" style="margin-bottom:12px;border-left:4px solid ${prog ? prog.color : 'var(--navy)'};">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <div style="font-weight:700;color:var(--navy);font-size:0.96rem;">
                📘 ${escapeHTML(crs.title)}
                <span class="badge badge-navy" style="margin-left:6px;">${escapeHTML(crs.parentGroup)} ➔ ${prog ? escapeHTML(prog.name) : ''}</span>
              </div>
              <div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px;">
                Hoàn thành: <b>${completedLessons}/${crs.lessons.length}</b> bài (${pct}%)
              </div>
            </div>
            <div class="crud-actions">
              <button type="button" class="btn btn-subtle btn-xs" data-crs-toggle="${crs.id}">
                ${isHidden ? '👁️ Hiện bài học' : '🙈 Ẩn bớt'}
              </button>
              <button type="button" class="crud-btn del" data-crs-del="${crs.id}" title="Xóa bộ giáo trình">🗑️</button>
            </div>
          </div>

          ${isHidden ? '' : `
            <div class="table-wrap" style="margin-top:10px;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Tên Bài Học</th>
                    <th>Số Vòng</th>
                    <th>Thao Tác</th>
                  </tr>
                </thead>
                <tbody>${lessonRows}</tbody>
              </table>
            </div>
          `}
        </div>`;
    }).join('');

    // Toggle collapse per course
    wrap.querySelectorAll('[data-crs-toggle]').forEach((btn) => {
      btn.onclick = () => {
        const cid = btn.getAttribute('data-crs-toggle');
        const cur = StepCore.getStepState();
        cur.collapsedCourses[cid] = !cur.collapsedCourses[cid];
        StepCore.saveStepState(cur);
      };
    });

    // Delete course
    wrap.querySelectorAll('[data-crs-del]').forEach((btn) => {
      btn.onclick = () => {
        const cid = btn.getAttribute('data-crs-del');
        const cur = StepCore.getStepState();
        const crs = cur.courses.find((x) => x.id === cid);
        if (!crs) return;
        EP_Core.confirmAction('🗑️ Xóa Bộ Giáo Trình', `Xóa toàn bộ giáo trình <b>${escapeHTML(crs.title)}</b>?`, () => {
          cur.courses = cur.courses.filter((x) => x.id !== cid);
          StepCore.saveStepState(cur);
        }, true);
      };
    });

    // Increment / decrement lesson rounds (auto-locks immediately upon reaching estRounds)
    wrap.querySelectorAll('[data-ls-step]').forEach((btn) => {
      btn.onclick = () => {
        const [cid, idxStr, deltaStr] = btn.getAttribute('data-ls-step').split(':');
        const idx = Number(idxStr);
        const delta = Number(deltaStr);
        const cur = StepCore.getStepState();
        const crs = cur.courses.find((x) => x.id === cid);
        if (!crs || !crs.lessons[idx]) return;

        const ls = crs.lessons[idx];
        ls.rounds = Math.max(0, ls.rounds + delta);
        if (ls.rounds >= ls.estRounds) {
          ls.locked = true;
          ls.manualUnlocked = false;
          EP_Core.showToast(`🔒 Bài "${ls.title}" đã đạt ${ls.rounds}/${ls.estRounds} vòng và tự động khóa lại!`);
        }
        StepCore.saveStepState(cur);
      };
    });

    // Unlock completed lesson with confirmation modal
    wrap.querySelectorAll('[data-ls-unlock]').forEach((btn) => {
      btn.onclick = () => {
        const [cid, idxStr] = btn.getAttribute('data-ls-unlock').split(':');
        const idx = Number(idxStr);
        const cur = StepCore.getStepState();
        const crs = cur.courses.find((x) => x.id === cid);
        if (!crs || !crs.lessons[idx]) return;
        const ls = crs.lessons[idx];

        EP_Core.confirmAction(
          '🔓 Xác Nhận Mở Khóa Bài Đã Hoàn Thành',
          `Bài <b>${escapeHTML(ls.title)}</b> đã hoàn thành (${ls.rounds}/${ls.estRounds} vòng) và đang được khóa bảo vệ.<br/>Bạn có chắc chắn muốn mở khóa để chỉnh sửa không?`,
          () => {
            ls.locked = false;
            ls.manualUnlocked = true;
            StepCore.saveStepState(cur);
          },
          false
        );
      };
    });

    // Rename lesson
    wrap.querySelectorAll('[data-ls-rename]').forEach((btn) => {
      btn.onclick = () => {
        const [cid, idxStr] = btn.getAttribute('data-ls-rename').split(':');
        const idx = Number(idxStr);
        const cur = StepCore.getStepState();
        const crs = cur.courses.find((x) => x.id === cid);
        if (!crs || !crs.lessons[idx]) return;
        const nextName = prompt('Đổi tên bài học:', crs.lessons[idx].title);
        if (!nextName || !nextName.trim()) return;
        crs.lessons[idx].title = nextName.trim();
        StepCore.saveStepState(cur);
      };
    });
  }

  /* ========================================================================
     MODALS FOR STAGES (2A) & COURSES (2C)
     ======================================================================== */
  function openStageModal(editId) {
    const s = StepCore.getStepState();
    const modal = document.getElementById('stage-modal');
    if (editId) {
      const stg = s.stages.find((x) => x.id === editId);
      if (!stg) return;
      document.getElementById('stage-modal-title').textContent = '✏️ Sửa Giai Đoạn';
      document.getElementById('hid-stage-id').value = stg.id;
      document.getElementById('inp-stage-name').value = stg.name;
      document.getElementById('inp-stage-hours').value = stg.targetHours;
      document.getElementById('txt-stage-desc').value = stg.desc || '';
    } else {
      document.getElementById('stage-modal-title').textContent = '➕ Thêm Giai Đoạn Mới';
      document.getElementById('hid-stage-id').value = '';
      document.getElementById('inp-stage-name').value = `Giai đoạn ${s.stages.length + 1}`;
      document.getElementById('inp-stage-hours').value = 50;
      document.getElementById('txt-stage-desc').value = '';
    }
    modal.classList.add('open');
  }

  function openCourseModal() {
    const s = StepCore.getStepState();
    if (!s.programs.length) {
      EP_Core.showToast('⚠️ Vui lòng tạo ít nhất 1 Nhánh Con ở Tab 4 (Cài Đặt) trước.');
      return;
    }
    const sel = document.getElementById('sel-course-program');
    sel.innerHTML = s.programs.map((p) =>
      `<option value="${p.id}">${escapeHTML(p.name)} (Nhóm Cha: ${escapeHTML(p.parentGroup)})</option>`
    ).join('');

    const updatePreview = () => {
      const chosen = s.programs.find((p) => p.id === sel.value);
      document.getElementById('lbl-auto-parent-preview').textContent =
        chosen ? `↳ Nhóm Cha tự động gắn theo cài đặt: ${chosen.parentGroup}` : '';
    };
    sel.onchange = updatePreview;
    updatePreview();

    document.getElementById('inp-course-title').value = '';
    document.getElementById('txt-course-lesson-lines').value = '';
    document.getElementById('course-modal').classList.add('open');
  }

  function renderMainTabs() {
    const s = StepCore.getStepState();
    const analytics = StepCore.computeAnalytics(s);
    renderWeeklyGrid();
    renderStages(s, analytics);
    renderHierarchyStats(s, analytics);
    renderCoursesList(s);
    if (EP_Core.getLang() === 'en') EP_Core.applyLanguageToDOM();
  }

  function initStepMain() {
    currentMondayISO = StepCore.getMondayOfWeek(EP_Core.todayISO());

    // Tab switcher
    document.querySelectorAll('#step-tabs-nav .tab-btn').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('#step-tabs-nav .tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const targetId = btn.getAttribute('data-tab');
        document.querySelectorAll('.step-tab-panel').forEach((panel) => {
          panel.style.display = panel.id === targetId ? 'block' : 'none';
        });
      };
    });

    // Week navigation
    document.getElementById('btn-week-prev').onclick = () => {
      currentMondayISO = EP_Core.addDaysISO(currentMondayISO, -7);
      renderWeeklyGrid();
    };
    document.getElementById('btn-week-next').onclick = () => {
      currentMondayISO = EP_Core.addDaysISO(currentMondayISO, 7);
      renderWeeklyGrid();
    };
    document.getElementById('btn-week-today').onclick = () => {
      currentMondayISO = StepCore.getMondayOfWeek(EP_Core.todayISO());
      renderWeeklyGrid();
    };

    // Stage modal
    document.getElementById('btn-add-stage').onclick = () => openStageModal(null);
    document.getElementById('btn-close-stage-modal').onclick = () => document.getElementById('stage-modal').classList.remove('open');
    document.getElementById('btn-cancel-stage-modal').onclick = () => document.getElementById('stage-modal').classList.remove('open');
    document.getElementById('btn-save-stage-modal').onclick = () => {
      const editId = document.getElementById('hid-stage-id').value;
      const name = document.getElementById('inp-stage-name').value.trim();
      const targetHours = Math.max(1, Number(document.getElementById('inp-stage-hours').value || 50));
      const desc = document.getElementById('txt-stage-desc').value.trim();
      if (!name) return;

      const s = StepCore.getStepState();
      if (editId) {
        const stg = s.stages.find((x) => x.id === editId);
        if (stg) { stg.name = name; stg.targetHours = targetHours; stg.desc = desc; }
      } else {
        s.stages.push({ id: 'stg_' + Date.now(), name, targetHours, desc });
      }
      document.getElementById('stage-modal').classList.remove('open');
      StepCore.saveStepState(s);
    };

    // Course modal
    document.getElementById('btn-open-course-modal').onclick = openCourseModal;
    document.getElementById('btn-close-course-modal').onclick = () => document.getElementById('course-modal').classList.remove('open');
    document.getElementById('btn-cancel-course-modal').onclick = () => document.getElementById('course-modal').classList.remove('open');

    document.getElementById('sel-course-gen-mode').onchange = (e) => {
      const isLines = e.target.value === 'lines';
      document.getElementById('box-gen-lines').style.display = isLines ? 'block' : 'none';
      document.getElementById('box-gen-prefix').style.display = isLines ? 'none' : 'flex';
    };

    document.getElementById('btn-save-course-modal').onclick = () => {
      const s = StepCore.getStepState();
      const programId = document.getElementById('sel-course-program').value;
      const prog = s.programs.find((p) => p.id === programId);
      const title = document.getElementById('inp-course-title').value.trim();
      const estRounds = Math.max(1, Number(document.getElementById('inp-course-est-rounds').value || 7));
      const mode = document.getElementById('sel-course-gen-mode').value;

      if (!prog || !title) {
        EP_Core.showToast('⚠️ Vui lòng nhập tên bộ giáo trình.');
        return;
      }

      let lessons = [];
      if (mode === 'lines') {
        const lines = document.getElementById('txt-course-lesson-lines').value
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        if (!lines.length) {
          EP_Core.showToast('⚠️ Vui lòng nhập ít nhất 1 dòng tên bài học.');
          return;
        }
        lessons = lines.map((lineTitle) => ({
          title: lineTitle,
          rounds: 0,
          estRounds,
          locked: false
        }));
      } else {
        const prefix = document.getElementById('inp-course-prefix').value || 'Lesson ';
        const count = Math.min(300, Math.max(1, Number(document.getElementById('inp-course-count').value || 10)));
        for (let i = 1; i <= count; i++) {
          lessons.push({
            title: `${prefix}${String(i).padStart(2, '0')}`,
            rounds: 0,
            estRounds,
            locked: false
          });
        }
      }

      s.courses.unshift({
        id: 'crs_' + Date.now(),
        programId: prog.id,
        parentGroup: prog.parentGroup,
        title,
        lessons
      });

      document.getElementById('course-modal').classList.remove('open');
      StepCore.saveStepState(s);
      EP_Core.showToast(`✅ Đã tạo giáo trình "${title}" với ${lessons.length} bài học!`);
    };

    document.addEventListener('click', (e) => {
      if (activePopover && !activePopover.contains(e.target)) closeSlotPopover();
    });

    window.addEventListener('step-state-changed', renderMainTabs);
    window.addEventListener('ep-db-updated', renderMainTabs);
    renderMainTabs();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStepMain);
  } else {
    initStepMain();
  }
})();
