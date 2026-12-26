/* ==========================================================================
   STEP TRACKER V5 - WEEKLY GRID, 1-TAP POPOVER (2A), SEAL DAY & REST SWAP (2B)
   - Weekly navigation & Low-Energy Week mode
   - 1-Tap Popover on slot click (Good / Inprocess / Bad / Ignore / Clear + Program)
   - Keyboard hotkeys on hovered cell: 1=Good, 2=Inprocess, 3=Bad, 4=Ignore, 0=Clear
   - Seal Day button (converts all Inprocess in that day to Good in 1 tap)
   - Toggle Rest Day / Study Day swap on any date in the week
   ========================================================================== */

(function () {
  'use strict';

  const DAY_NAMES_VI = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];
  let currentMondayISO = StepCore.getMondayOfISO(EP_Core.todayISO());
  let hoveredCell = null; // { dateISO, slotId }
  let activePopoverCell = null; // { dateISO, slotId }

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateTopKPIs(st) {
    const stats = StepCore.computeGlobalStats(st);
    document.getElementById('kpi-step-total-hours').textContent =
      `${stats.totalHours.toFixed(1)}h (${stats.totalGoodBlocks} block Good)`;
    document.getElementById('kpi-step-milestone').textContent =
      `${stats.totalHours.toFixed(1)} / ${stats.currentMilestoneTarget}h (${stats.pctInMilestone.toFixed(0)}%)`;
    document.getElementById('kpi-step-milestone-bar').style.width = `${stats.pctInMilestone.toFixed(1)}%`;
    document.getElementById('kpi-step-weekly-pace').textContent =
      `${stats.weeklyPaceHours.toFixed(1)}h / tuần`;
    document.getElementById('kpi-step-eta').textContent =
      stats.etaISO ? EP_Core.formatVNDate(stats.etaISO) : 'Chưa đủ dữ liệu';
  }

  function updateUndoButton() {
    const btn = document.getElementById('btn-step-undo');
    if (!btn) return;
    const info = StepCore.getUndoInfo();
    if (!info.count) {
      btn.disabled = true;
      btn.textContent = '↩️ Hoàn tác (0)';
    } else {
      btn.disabled = false;
      btn.textContent = `↩️ Hoàn tác: ${info.label}`;
    }
  }

  function setCellStatus(dateISO, slotId, newStatus, newProgramId) {
    const st = StepCore.getStepState();
    if (!st.logs[dateISO]) st.logs[dateISO] = {};
    const slotObj = st.slots.find((s) => s.id === slotId);
    const prev = st.logs[dateISO][slotId];
    const progId = newProgramId !== undefined
      ? newProgramId
      : ((prev && prev.programId) || (slotObj && slotObj.programId) || (st.programs[0] && st.programs[0].id) || '');

    if (!newStatus) {
      delete st.logs[dateISO][slotId];
      StepCore.commitStepState(st, `Xóa trạng thái ${slotObj ? slotObj.name : slotId} (${EP_Core.formatVNDate(dateISO)})`);
    } else {
      st.logs[dateISO][slotId] = { status: newStatus, programId: progId };
      StepCore.commitStepState(st, `Đặt ${newStatus} · ${slotObj ? slotObj.name : slotId} (${EP_Core.formatVNDate(dateISO)})`);
    }
  }

  function sealDay(dateISO) {
    const st = StepCore.getStepState();
    const dayLog = st.logs[dateISO] || {};
    let converted = 0;

    st.slots.forEach((slot) => {
      const cell = dayLog[slot.id];
      const status = typeof cell === 'string' ? cell : (cell && cell.status);
      if (status === 'Inprocess') {
        dayLog[slot.id] = {
          status: 'Good',
          programId: (typeof cell === 'object' && cell.programId) || slot.programId || ''
        };
        converted++;
      }
    });

    if (!converted) {
      EP_Core.showToast(`Ngày ${EP_Core.formatVNDate(dateISO)} không còn ô Inprocess nào cần chốt.`);
      return;
    }

    st.logs[dateISO] = dayLog;
    StepCore.commitStepState(st, `Chốt ngày ${EP_Core.formatVNDate(dateISO)} (+${converted} Good)`);
    EP_Core.showToast(`✅ Đã chốt ngày ${EP_Core.formatVNDate(dateISO)}: ${converted} ô Inprocess ➔ Good!`);
  }

  function toggleRestDaySwap(dateISO) {
    const st = StepCore.getStepState();
    const currentlyRest = StepCore.isRestDate(st, dateISO);
    const nextRest = !currentlyRest;
    st.restOverrides[dateISO] = nextRest;

    if (nextRest) {
      // Clear auto-prefilled Inprocess slots when switching to Rest Day
      if (st.logs[dateISO]) {
        Object.keys(st.logs[dateISO]).forEach((sid) => {
          const c = st.logs[dateISO][sid];
          const s = typeof c === 'string' ? c : (c && c.status);
          if (s === 'Inprocess') delete st.logs[dateISO][sid];
        });
      }
    } else {
      // Fill Inprocess if swapping to Study Day on today
      if (dateISO === EP_Core.todayISO()) {
        if (!st.logs[dateISO]) st.logs[dateISO] = {};
        st.slots.forEach((slot) => {
          if (!st.logs[dateISO][slot.id]) {
            st.logs[dateISO][slot.id] = { status: 'Inprocess', programId: slot.programId || '' };
          }
        });
      }
    }

    StepCore.commitStepState(
      st,
      nextRest
        ? `Đặt ngày nghỉ ${EP_Core.formatVNDate(dateISO)}`
        : `Đổi sang ngày học ${EP_Core.formatVNDate(dateISO)}`
    );
    EP_Core.showToast(
      nextRest
        ? `🏖️ Đã chuyển ${EP_Core.formatVNDate(dateISO)} thành Ngày Nghỉ.`
        : `📚 Đã chuyển ${EP_Core.formatVNDate(dateISO)} thành Ngày Học.`
    );
  }

  /* ========================================================================
     1-TAP POPOVER (OPTION 2A)
     ======================================================================== */
  function closeSlotPopover() {
    const pop = document.getElementById('step-slot-popover');
    if (pop) pop.style.display = 'none';
    activePopoverCell = null;
  }

  function openSlotPopover(anchorEl, dateISO, slotId) {
    const pop = document.getElementById('step-slot-popover');
    if (!pop) return;
    const st = StepCore.getStepState();
    const slotObj = st.slots.find((s) => s.id === slotId);
    const dayLog = st.logs[dateISO] || {};
    const cell = dayLog[slotId];
    const currentProgId = (cell && cell.programId) || (slotObj && slotObj.programId) || (st.programs[0] && st.programs[0].id) || '';

    activePopoverCell = { dateISO, slotId };

    const progOptions = st.programs.map((p) =>
      `<option value="${p.id}" ${p.id === currentProgId ? 'selected' : ''}>${escapeHTML(p.name)}</option>`
    ).join('');

    pop.innerHTML = `
      <div style="font-size:0.78rem;font-weight:700;color:var(--navy);padding:2px 4px 6px;border-bottom:1px solid var(--border-light);margin-bottom:4px;">
        ${escapeHTML(slotObj ? slotObj.name : slotId)} · ${EP_Core.formatVNDate(dateISO)}
      </div>
      <button type="button" class="popover-opt" data-st="Good"><span class="popover-dot" style="background:var(--good-border);"></span> ✅ Good (Hoàn thành)</button>
      <button type="button" class="popover-opt" data-st="Inprocess"><span class="popover-dot" style="background:var(--inprocess-border);"></span> ⏳ Inprocess (Đang học)</button>
      <button type="button" class="popover-opt" data-st="Bad"><span class="popover-dot" style="background:var(--bad-border);"></span> ❌ Bad (Chưa đạt)</button>
      <button type="button" class="popover-opt" data-st="Ignore"><span class="popover-dot" style="background:var(--ignore-border);"></span> ⊘ Ignore (Bỏ qua)</button>
      <button type="button" class="popover-opt" data-st=""><span class="popover-dot" style="background:#FFFFFF;border:1px solid #999;"></span> 🧹 Xóa trống ô</button>
      <div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border-light);">
        <div style="font-size:0.74rem;color:var(--text-muted);margin-bottom:3px;">Chương trình học:</div>
        <select id="pop-prog-select" class="select" style="width:100%;font-size:0.8rem;padding:4px 6px;">${progOptions}</select>
      </div>`;

    pop.style.display = 'flex';
    const rect = anchorEl.getBoundingClientRect();
    const top = Math.min(window.innerHeight - 270, rect.bottom + 4);
    const left = Math.min(window.innerWidth - 220, Math.max(8, rect.left));
    pop.style.top = `${Math.max(8, top)}px`;
    pop.style.left = `${left}px`;

    const selProg = document.getElementById('pop-prog-select');
    if (selProg) {
      selProg.onchange = () => {
        const curCell = (st.logs[dateISO] && st.logs[dateISO][slotId]) || null;
        const curStatus = curCell ? (typeof curCell === 'string' ? curCell : curCell.status) : 'Inprocess';
        setCellStatus(dateISO, slotId, curStatus, selProg.value);
      };
    }

    pop.querySelectorAll('.popover-opt').forEach((btn) => {
      btn.onclick = () => {
        const chosenStatus = btn.getAttribute('data-st');
        const chosenProg = selProg ? selProg.value : currentProgId;
        setCellStatus(dateISO, slotId, chosenStatus, chosenProg);
        closeSlotPopover();
      };
    });
  }

  /* ========================================================================
     RENDER WEEKLY GRID
     ======================================================================== */
  function renderWeeklyGrid() {
    const st = StepCore.getStepState();
    const today = EP_Core.todayISO();

    // Auto-prefill 'Inprocess' if viewing today's week and today is not prefilled yet
    if (StepCore.ensureDayPrefilled(st, today)) {
      const db = EP_Core.getMasterDB();
      db.step = st;
      EP_Core.saveMasterDB(db, true);
    }

    updateTopKPIs(st);
    updateUndoButton();

    const weekDates = [];
    for (let i = 0; i < 7; i++) {
      weekDates.push(EP_Core.addDaysISO(currentMondayISO, i));
    }

    document.getElementById('lbl-current-week-range').textContent =
      `${EP_Core.formatVNDate(weekDates[0])} – ${EP_Core.formatVNDate(weekDates[6])}`;

    const isLowEnergy = Boolean(st.lowEnergyWeeks && st.lowEnergyWeeks[currentMondayISO]);
    const chkLow = document.getElementById('chk-low-energy-mode');
    if (chkLow) chkLow.checked = isLowEnergy;
    document.getElementById('lbl-low-energy-pct').textContent = `${st.lowEnergyPercent}%`;

    const baseTarget = Number(st.weeklyTargetHours || 15);
    const activeTarget = isLowEnergy ? (baseTarget * Number(st.lowEnergyPercent || 60)) / 100 : baseTarget;
    const minPerBlock = Number(st.netMinutesPerBlock || 25);

    let weekGood = 0;
    let weekInprocess = 0;
    let weekBad = 0;

    weekDates.forEach((d) => {
      const dayLog = st.logs[d] || {};
      Object.values(dayLog).forEach((cell) => {
        const s = typeof cell === 'string' ? cell : (cell && cell.status);
        if (s === 'Good') weekGood++;
        else if (s === 'Inprocess') weekInprocess++;
        else if (s === 'Bad') weekBad++;
      });
    });

    const weekHours = (weekGood * minPerBlock) / 60;
    const pctTarget = Math.min(100, Math.round((weekHours / Math.max(0.1, activeTarget)) * 100));

    document.getElementById('weekly-kpi-badges').innerHTML = `
      <span class="badge badge-navy">⏱ Tuần này: ${weekHours.toFixed(1)} / ${activeTarget.toFixed(1)}h (${pctTarget}%)</span>
      <span class="badge badge-good">✅ Good: ${weekGood}</span>
      <span class="badge badge-warn">⏳ Inprocess: ${weekInprocess}</span>
      <span class="badge badge-bad">❌ Bad: ${weekBad}</span>`;

    const wrap = document.getElementById('weekly-grid-container');
    if (!wrap) return;

    const headCells = weekDates.map((d, idx) => {
      const isToday = d === today;
      const isRest = StepCore.isRestDate(st, d);
      const dayLog = st.logs[d] || {};
      const hasInprocess = Object.values(dayLog).some((c) => (typeof c === 'string' ? c : c && c.status) === 'Inprocess');

      return `
        <th class="${isToday ? 'col-today' : ''} ${isRest ? 'col-rest' : ''}">
          <div>${DAY_NAMES_VI[idx]} ${isToday ? '📍' : ''}</div>
          <div style="font-size:0.78rem;opacity:0.9;">${EP_Core.formatVNDate(d)}</div>
          <div style="margin-top:4px;display:flex;justify-content:center;gap:4px;flex-wrap:wrap;">
            <button type="button" class="btn btn-xs" style="background:rgba(255,255,255,0.2);border:1px solid rgba(255,255,255,0.4);padding:2px 6px;font-size:0.7rem;" data-rest-swap="${d}" title="Đổi ngày nghỉ / ngày học">
              ${isRest ? '🏖️ Nghỉ ⇄ Học' : '📚 Học ⇄ Nghỉ'}
            </button>
            ${hasInprocess ? `<button type="button" class="btn btn-good btn-xs" style="padding:2px 6px;font-size:0.7rem;" data-seal-day="${d}" title="Chuyển tất cả ô Inprocess sang Good">✅ Chốt ngày</button>` : ''}
          </div>
        </th>`;
    }).join('');

    const bodyRows = st.slots.map((slot) => {
      const defaultProg = st.programs.find((p) => p.id === slot.programId);
      const cellsHtml = weekDates.map((d) => {
        const isToday = d === today;
        const isRest = StepCore.isRestDate(st, d);
        const dayLog = st.logs[d] || {};
        const cell = dayLog[slot.id];
        const status = cell ? (typeof cell === 'string' ? cell : cell.status) : '';
        const progId = (cell && cell.programId) || slot.programId || '';
        const prog = st.programs.find((p) => p.id === progId) || defaultProg;

        let cls = 'slot-cell';
        if (status === 'Good') cls += ' status-good';
        else if (status === 'Inprocess') cls += ' status-inprocess';
        else if (status === 'Bad') cls += ' status-bad';
        else if (status === 'Ignore') cls += ' status-ignore';
        else if (isRest) cls += ' status-rest';

        if (isToday) cls += ' col-today';

        const progTag = prog
          ? `<span class="slot-prog-tag" style="background:${prog.color || '#002D62'};">${escapeHTML(prog.name)}</span>`
          : '';

        const statusLabel = status
          ? `<span class="slot-status-label">${status}</span>`
          : (isRest ? `<span class="slot-status-label" style="color:var(--text-muted);">Nghỉ</span>` : `<span class="slot-status-label" style="opacity:0.35;">+ Chọn</span>`);

        return `
          <td class="${cls}" data-date="${d}" data-slot="${slot.id}">
            ${progTag}
            ${statusLabel}
          </td>`;
      }).join('');

      return `
        <tr>
          <td class="slot-label-col">
            <div>${escapeHTML(slot.name)}</div>
            ${slot.time ? `<div style="font-size:0.74rem;font-weight:400;color:var(--text-muted);">${escapeHTML(slot.time)}</div>` : ''}
          </td>
          ${cellsHtml}
        </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table class="weekly-grid">
        <thead>
          <tr>
            <th class="slot-label-col">Khung Slot</th>
            ${headCells}
          </tr>
        </thead>
        <tbody>${bodyRows}</tbody>
      </table>`;

    wrap.querySelectorAll('.slot-cell').forEach((td) => {
      td.onmouseenter = () => {
        hoveredCell = { dateISO: td.getAttribute('data-date'), slotId: td.getAttribute('data-slot') };
      };
      td.onmouseleave = () => {
        hoveredCell = null;
      };
      td.onclick = (e) => {
        e.stopPropagation();
        openSlotPopover(td, td.getAttribute('data-date'), td.getAttribute('data-slot'));
      };
    });

    wrap.querySelectorAll('[data-seal-day]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        sealDay(btn.getAttribute('data-seal-day'));
      };
    });

    wrap.querySelectorAll('[data-rest-swap]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        toggleRestDaySwap(btn.getAttribute('data-rest-swap'));
      };
    });
  }

  function initStepMain() {
    document.getElementById('btn-prev-week').onclick = () => {
      currentMondayISO = EP_Core.addDaysISO(currentMondayISO, -7);
      closeSlotPopover();
      renderWeeklyGrid();
    };
    document.getElementById('btn-next-week').onclick = () => {
      currentMondayISO = EP_Core.addDaysISO(currentMondayISO, 7);
      closeSlotPopover();
      renderWeeklyGrid();
    };
    document.getElementById('btn-this-week').onclick = () => {
      currentMondayISO = StepCore.getMondayOfISO(EP_Core.todayISO());
      closeSlotPopover();
      renderWeeklyGrid();
    };

    document.getElementById('chk-low-energy-mode').onchange = (e) => {
      const st = StepCore.getStepState();
      st.lowEnergyWeeks[currentMondayISO] = Boolean(e.target.checked);
      StepCore.commitStepState(
        st,
        e.target.checked
          ? `Bật Tuần giảm tải (${EP_Core.formatVNDate(currentMondayISO)})`
          : `Tắt Tuần giảm tải (${EP_Core.formatVNDate(currentMondayISO)})`
      );
    };

    // Keyboard hotkeys 1-2-3-4-0 when hovering over any slot cell
    document.addEventListener('keydown', (e) => {
      if (!hoveredCell) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
      const map = { '1': 'Good', '2': 'Inprocess', '3': 'Bad', '4': 'Ignore', '0': '' };
      if (Object.prototype.hasOwnProperty.call(map, e.key)) {
        e.preventDefault();
        setCellStatus(hoveredCell.dateISO, hoveredCell.slotId, map[e.key]);
        closeSlotPopover();
      }
    });

    document.addEventListener('click', (e) => {
      const pop = document.getElementById('step-slot-popover');
      if (pop && pop.style.display !== 'none' && !pop.contains(e.target)) {
        closeSlotPopover();
      }
    });

    window.addEventListener('ep-step-updated', renderWeeklyGrid);
    window.addEventListener('ep-db-updated', renderWeeklyGrid);
    renderWeeklyGrid();
  }

  window.StepMain = { renderWeeklyGrid };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStepMain);
  } else {
    initStepMain();
  }
})();
