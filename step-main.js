/* ==========================================================================
   STEP TRACKER V5.2 - WEEKLY SLOT MATRIX & QUICK PROGRAM BRUSH ENGINE
   - Fixes all visual flaws from V5.1 weekly table:
     1. Unified Navy header row across STT/Slot + all 7 days (Mon -> Sun)
     2. Today column highlighted with crisp gold border & badge; Rest days
        clearly styled with toggle button
     3. Quick Program Brush Bar: pick a program once, then 1-click cells
        (cycles Empty -> Good -> Inprocess -> Bad -> Ignore -> Empty) or use
        hover hotkeys (1=Good, 2=Inprocess, 3=Bad, 4=Ignore, 0=Clear)
     4. Daily Summary Footer row showing completed slots & exact net hours/day
   ========================================================================== */

(function () {
  'use strict';

  const DAY_SHORT_VI = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  const STATUS_CYCLE = ['', 'Good', 'Inprocess', 'Bad', 'Ignore'];

  let weekAnchorISO = EP_Core.todayISO();
  let hoveredCell = null; // { dateISO, slotId }

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateUndoBtn() {
    const btn = document.getElementById('btn-step-undo');
    if (!btn) return;
    const top = EP_StepCore.getUndoInfo();
    if (!top) {
      btn.disabled = true;
      btn.textContent = '↩️ Hoàn tác (0)';
    } else {
      btn.disabled = false;
      btn.textContent = `↩️ Hoàn tác: ${top.label}`;
    }
  }

  /* ========================================================================
     1. QUICK PROGRAM BRUSH BAR
     ======================================================================== */
  function renderProgramBrushBar(st) {
    const bar = document.getElementById('step-program-brush-bar');
    if (!bar) return;

    const noneActive = !st.activeProgramId;
    let html = `<button type="button" class="pill-btn ${noneActive ? 'active' : ''}" data-brush-prog="">⚪ Giữ nguyên chương trình ô</button>`;

    st.programs.forEach((p) => {
      const isAct = st.activeProgramId === p.id;
      html += `<button type="button" class="pill-btn ${isAct ? 'active' : ''}" data-brush-prog="${p.id}">🖌️ ${escapeHTML(p.name)}</button>`;
    });

    if (!st.programs.length) {
      html += `<span style="font-size:0.82rem;color:var(--text-muted);margin-left:6px;">(Bấm <b>⚙️ Quản lý Chương trình</b> bên phải để thêm tên giáo trình/kỹ năng)</span>`;
    }

    bar.innerHTML = html;
    bar.querySelectorAll('[data-brush-prog]').forEach((btn) => {
      btn.onclick = () => {
        const cur = EP_StepCore.getStepState();
        cur.activeProgramId = btn.getAttribute('data-brush-prog') || '';
        EP_StepCore.commitStepState(cur, null);
      };
    });
  }

  /* ========================================================================
     2. CELL MUTATION (CYCLE OR DIRECT STATUS + PROGRAM STAMP)
     ======================================================================== */
  function applyCellStatus(dateISO, slotId, forcedStatus) {
    const st = EP_StepCore.getStepState();
    if (!st.logs[dateISO]) st.logs[dateISO] = {};
    const rawPrev = st.logs[dateISO][slotId];
    const prevStatus = typeof rawPrev === 'string' ? rawPrev : (rawPrev && rawPrev.status) || '';
    const prevProg = (typeof rawPrev === 'object' && rawPrev && rawPrev.programId) || '';

    let nextStatus = forcedStatus;
    if (nextStatus === undefined) {
      const idx = STATUS_CYCLE.indexOf(prevStatus);
      nextStatus = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    }

    if (!nextStatus) {
      delete st.logs[dateISO][slotId];
      if (Object.keys(st.logs[dateISO]).length === 0) delete st.logs[dateISO];
      EP_StepCore.commitStepState(st, `Xóa ô ${EP_Core.formatVNDate(dateISO)}`);
      return;
    }

    const chosenProg = st.activeProgramId || prevProg || (st.programs[0] ? st.programs[0].id : '');
    st.logs[dateISO][slotId] = {
      status: nextStatus,
      programId: chosenProg
    };

    const slotObj = st.slots.find((s) => s.id === slotId);
    const slotLabel = slotObj ? slotObj.name : slotId;
    EP_StepCore.commitStepState(st, `${slotLabel} (${EP_Core.formatVNDate(dateISO)}) ➔ ${nextStatus}`);
  }

  function toggleDayOffOverride(dateISO) {
    const st = EP_StepCore.getStepState();
    const currentlyOff = EP_StepCore.isDayOff(st, dateISO);
    st.offDays[dateISO] = !currentlyOff;
    EP_StepCore.commitStepState(
      st,
      !currentlyOff
        ? `Đặt ngày nghỉ ${EP_Core.formatVNDate(dateISO)}`
        : `Mở ngày học ${EP_Core.formatVNDate(dateISO)}`
    );
  }

  /* ========================================================================
     3. RENDER REDESIGNED WEEKLY MATRIX TABLE (CLEAN, UNIFIED & SCIENTIFIC)
     ======================================================================== */
  function getProgramNameById(st, progId) {
    if (!progId) return '';
    const found = st.programs.find((p) => p.id === progId);
    return found ? found.name : '';
  }

  function getStatusVisual(status) {
    if (status === 'Good') {
      return {
        bg: 'var(--good-bg)',
        border: 'var(--good-border)',
        color: 'var(--good-text)',
        icon: '✅',
        label: 'Good'
      };
    }
    if (status === 'Inprocess') {
      return {
        bg: 'var(--inprocess-bg)',
        border: 'var(--inprocess-border)',
        color: 'var(--inprocess-text)',
        icon: '⏳',
        label: 'Inprocess'
      };
    }
    if (status === 'Bad') {
      return {
        bg: 'var(--bad-bg)',
        border: 'var(--bad-border)',
        color: 'var(--bad-text)',
        icon: '⚠️',
        label: 'Bad'
      };
    }
    if (status === 'Ignore') {
      return {
        bg: 'var(--ignore-bg)',
        border: 'var(--ignore-border)',
        color: 'var(--ignore-text)',
        icon: '🚫',
        label: 'Ignore'
      };
    }
    return null;
  }

  function renderWeeklyGrid() {
    const st = EP_StepCore.getStepState();
    const inpWeek = document.getElementById('inp-step-week-date');
    if (inpWeek) inpWeek.value = EP_Core.formatVNDate(weekAnchorISO);

    renderProgramBrushBar(st);

    const weekDates = EP_StepCore.getWeekDatesISO(weekAnchorISO);
    const today = EP_Core.todayISO();

    // Calculate weekly totals
    let weekGood = 0;
    let weekInprocess = 0;
    let weekBad = 0;
    const perDaySummary = weekDates.map((dISO) => {
      const dayLog = st.logs[dISO] || {};
      let g = 0, inp = 0, b = 0;
      Object.values(dayLog).forEach((cell) => {
        const s = typeof cell === 'string' ? cell : (cell && cell.status);
        if (s === 'Good') g++;
        else if (s === 'Inprocess') inp++;
        else if (s === 'Bad') b++;
      });
      weekGood += g;
      weekInprocess += inp;
      weekBad += b;
      return {
        dateISO: dISO,
        good: g,
        inprocess: inp,
        bad: b,
        netHours: (g * st.netMinutesPerBlock) / 60
      };
    });

    const weekNetHours = (weekGood * st.netMinutesPerBlock) / 60;
    const targetH = Number(st.weeklyTargetHours || 15);
    const pct = targetH > 0 ? Math.min(100, Math.round((weekNetHours / targetH) * 100)) : 0;

    const sumBar = document.getElementById('step-week-summary-bar');
    if (sumBar) {
      sumBar.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
          <span class="badge badge-navy">📅 Tuần: ${EP_Core.formatVNDate(weekDates[0])} – ${EP_Core.formatVNDate(weekDates[6])}</span>
          <span class="badge ${weekNetHours >= targetH ? 'badge-good' : 'badge-warn'}">⏱ Thực học: ${weekNetHours.toFixed(1)} / ${targetH} giờ (${pct}%)</span>
          <span class="badge badge-good">✅ Good: ${weekGood}</span>
          <span class="badge badge-warn">⏳ Inprocess: ${weekInprocess}</span>
          <span class="badge badge-bad">⚠️ Bad: ${weekBad}</span>
        </div>
        <div style="font-size:0.78rem;color:var(--text-muted);">
          💡 Bấm ô để đổi trạng thái · Rê chuột + phím <b>1</b> Good, <b>2</b> Inprocess, <b>3</b> Bad, <b>4</b> Ignore, <b>0</b> Xóa
        </div>`;
    }

    const wrap = document.getElementById('step-week-grid-wrap');
    if (!wrap) return;

    // Unified Navy Table Header for STT/Slot + all 7 days
    const headerCols = weekDates.map((dISO, idx) => {
      const dt = EP_Core.parseLocalISO(dISO);
      const dayName = dt ? DAY_SHORT_VI[dt.getDay()] : `Ngày ${idx + 1}`;
      const isToday = dISO === today;
      const isOff = EP_StepCore.isDayOff(st, dISO);
      const ddmm = EP_Core.formatVNDate(dISO).slice(0, 5);
      const sum = perDaySummary[idx];

      const colHighlight = isToday
        ? 'background:#001F44;box-shadow:inset 0 3px 0 #FBBF24;'
        : (isOff ? 'background:#1B365D;opacity:0.92;' : '');

      return `
        <th style="text-align:center;min-width:128px;padding:8px 6px;border-left:1px solid rgba(255,255,255,0.18);${colHighlight}">
          <div style="font-size:0.86rem;font-weight:700;">
            ${isToday ? '📍 ' : ''}${dayName} (${ddmm})
          </div>
          <div style="font-size:0.76rem;font-weight:600;color:#CBD5E1;margin:2px 0 4px;">
            ⏱ ${sum.netHours.toFixed(1)} giờ · ${sum.good}/${st.slots.length} Slot
          </div>
          <button type="button" data-toggle-off="${dISO}" style="cursor:pointer;font-size:0.72rem;font-weight:700;padding:2px 8px;border-radius:999px;border:1px solid rgba(255,255,255,0.45);background:${isOff ? '#F59E0B' : 'rgba(255,255,255,0.14)'};color:${isOff ? '#000' : '#FFF'};">
            ${isOff ? '🌴 Ngày nghỉ (Mở học)' : '📘 Ngày học (Đặt nghỉ)'}
          </button>
        </th>`;
    }).join('');

    // Body rows: each Slot row
    const bodyRows = st.slots.map((slot, sIdx) => {
      const cellsHtml = weekDates.map((dISO) => {
        const isToday = dISO === today;
        const isOff = EP_StepCore.isDayOff(st, dISO);
        const dayLog = st.logs[dISO] || {};
        const rawCell = dayLog[slot.id];
        const status = typeof rawCell === 'string' ? rawCell : (rawCell && rawCell.status) || '';
        const progId = (typeof rawCell === 'object' && rawCell && rawCell.programId) || '';
        const progName = getProgramNameById(st, progId);
        const vis = getStatusVisual(status);

        const tdBg = isToday
          ? 'background:#F4F8FF;'
          : (isOff ? 'background:#F8FAFC;' : 'background:#FFFFFF;');

        if (!vis) {
          return `
            <td data-cell-date="${dISO}" data-cell-slot="${slot.id}" style="text-align:center;padding:6px;border-left:1px solid var(--border-light);${tdBg}cursor:pointer;">
              <div style="border:1px dashed ${isOff ? '#CBD5E1' : '#94A3B8'};border-radius:6px;padding:7px 4px;font-size:0.76rem;color:${isOff ? '#94A3B8' : '#64748B'};transition:all 0.12s;">
                ${isOff ? '🌴 Nghỉ' : '+ Chấm'}
              </div>
            </td>`;
        }

        return `
          <td data-cell-date="${dISO}" data-cell-slot="${slot.id}" style="text-align:center;padding:5px;border-left:1px solid var(--border-light);${tdBg}cursor:pointer;">
            <div style="background:${vis.bg};border:1.5px solid ${vis.border};color:${vis.color};border-radius:7px;padding:5px 6px;box-shadow:0 1px 2px rgba(0,0,0,0.04);">
              ${progName ? `<div style="font-size:0.72rem;font-weight:700;background:var(--navy);color:#FFF;padding:1px 6px;border-radius:4px;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHTML(progName)}">${escapeHTML(progName)}</div>` : ''}
              <div style="font-size:0.8rem;font-weight:700;">${vis.icon} ${vis.label}</div>
            </div>
          </td>`;
      }).join('');

      return `
        <tr>
          <td style="padding:7px 10px;background:#F8FAFC;border-right:1.5px solid var(--border-color);white-space:nowrap;">
            <div style="font-weight:700;color:var(--navy);font-size:0.86rem;">
              <span class="badge badge-navy" style="padding:1px 6px;margin-right:4px;">#${sIdx + 1}</span>
              ${escapeHTML(slot.name)}
            </div>
            ${slot.timeRange ? `<div style="font-size:0.74rem;color:var(--text-muted);margin-top:2px;">⏰ ${escapeHTML(slot.timeRange)}</div>` : ''}
          </td>
          ${cellsHtml}
        </tr>`;
    }).join('');

    // Footer summary row
    const footerCols = perDaySummary.map((sum) => {
      const isToday = sum.dateISO === today;
      return `
        <td style="text-align:center;padding:8px 6px;border-left:1px solid var(--border-light);background:${isToday ? '#E6EFFB' : '#F1F5F9'};font-size:0.8rem;font-weight:700;color:var(--navy);">
          ✅ ${sum.good}/${st.slots.length} Slot · ⏱ ${sum.netHours.toFixed(1)}h
        </td>`;
    }).join('');

    wrap.innerHTML = `
      <table class="data-table" style="border-collapse:collapse;">
        <thead>
          <tr>
            <th style="min-width:140px;padding:10px;background:var(--navy);color:#FFF;">STT / Tên Slot</th>
            ${headerCols}
          </tr>
        </thead>
        <tbody>
          ${bodyRows}
        </tbody>
        <tfoot>
          <tr style="border-top:2px solid var(--navy);">
            <td style="padding:8px 10px;background:#E2E8F0;font-weight:700;color:var(--navy);font-size:0.82rem;">📊 Tổng kết ngày</td>
            ${footerCols}
          </tr>
        </tfoot>
      </table>`;

    // Bind cell click & hover
    wrap.querySelectorAll('[data-cell-date]').forEach((td) => {
      const dISO = td.getAttribute('data-cell-date');
      const sId = td.getAttribute('data-cell-slot');
      td.onmouseenter = () => { hoveredCell = { dateISO: dISO, slotId: sId }; };
      td.onmouseleave = () => { hoveredCell = null; };
      td.onclick = () => applyCellStatus(dISO, sId, undefined);
    });

    // Bind day-off toggle buttons
    wrap.querySelectorAll('[data-toggle-off]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        toggleDayOffOverride(btn.getAttribute('data-toggle-off'));
      };
    });
  }

  /* ========================================================================
     4. KEYBOARD SHORTCUTS ON HOVERED SLOT CELL (1, 2, 3, 4, 0)
     ======================================================================== */
  function handleGridKeydown(e) {
    if (!hoveredCell) return;
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.key === '1') {
      e.preventDefault();
      applyCellStatus(hoveredCell.dateISO, hoveredCell.slotId, 'Good');
    } else if (e.key === '2') {
      e.preventDefault();
      applyCellStatus(hoveredCell.dateISO, hoveredCell.slotId, 'Inprocess');
    } else if (e.key === '3') {
      e.preventDefault();
      applyCellStatus(hoveredCell.dateISO, hoveredCell.slotId, 'Bad');
    } else if (e.key === '4') {
      e.preventDefault();
      applyCellStatus(hoveredCell.dateISO, hoveredCell.slotId, 'Ignore');
    } else if (e.key === '0' || e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      applyCellStatus(hoveredCell.dateISO, hoveredCell.slotId, '');
    }
  }

  /* ========================================================================
     5. BOOTSTRAP & NAVIGATION WIRING
     ======================================================================== */
  function initStepMain() {
    const inpWeek = document.getElementById('inp-step-week-date');
    if (inpWeek) {
      inpWeek.addEventListener('input', () => EP_Core.formatVNDateInputMask(inpWeek));
      inpWeek.addEventListener('change', () => {
        const iso = EP_Core.parseVNDateToISO(inpWeek.value);
        if (iso) {
          weekAnchorISO = iso;
          renderWeeklyGrid();
        } else {
          EP_Core.showToast('❌ Ngày không tồn tại trên lịch thực tế! Vui lòng nhập đúng DD/MM/YYYY.');
          inpWeek.value = EP_Core.formatVNDate(weekAnchorISO);
        }
      });
    }

    document.getElementById('btn-step-prev-week').onclick = () => {
      weekAnchorISO = EP_Core.addDaysISO(weekAnchorISO, -7);
      renderWeeklyGrid();
    };
    document.getElementById('btn-step-next-week').onclick = () => {
      weekAnchorISO = EP_Core.addDaysISO(weekAnchorISO, 7);
      renderWeeklyGrid();
    };
    document.getElementById('btn-step-cur-week').onclick = () => {
      weekAnchorISO = EP_Core.todayISO();
      renderWeeklyGrid();
    };

    document.getElementById('btn-step-undo').onclick = () => {
      EP_StepCore.undoStepAction();
    };

    document.addEventListener('keydown', handleGridKeydown);

    window.addEventListener('ep-step-updated', () => {
      renderWeeklyGrid();
      updateUndoBtn();
    });
    window.addEventListener('ep-db-updated', () => {
      renderWeeklyGrid();
      updateUndoBtn();
    });

    renderWeeklyGrid();
    updateUndoBtn();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStepMain);
  } else {
    initStepMain();
  }
})();
