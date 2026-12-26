/* ==========================================================================
   STEP TRACKER V5.2 - SLOTS, SEQUENTIAL STAGES, PROGRAMS, STATS & 200H EXAMS
   - Khu vực 1: General time settings & Daily Slot CRUD (syncs live with grid)
   - Khu vực 2: Sequential Study Roadmap Stages (Add / Edit / Move / Delete)
   - Khu vực 3 Modal: Program Manager CRUD (Name + Target Hours)
   - Khu vực 4: KPI Strip, Program Progress Table & 200h Exam Log
   ========================================================================== */

(function () {
  'use strict';

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ========================================================================
     1. KHU VỰC 1: GENERAL TIME SETTINGS & SLOT LIST CRUD
     ======================================================================== */
  function renderGeneralSettings(st) {
    const inpStart = document.getElementById('inp-step-start-date');
    if (inpStart) inpStart.value = EP_Core.formatVNDate(st.startDate);

    document.getElementById('inp-step-block-mins').value = st.blockMinutes;
    document.getElementById('inp-step-net-mins').value = st.netMinutesPerBlock;
    document.getElementById('inp-step-weekly-target').value = st.weeklyTargetHours;

    document.querySelectorAll('[data-study-dow]').forEach((chk) => {
      const dow = Number(chk.getAttribute('data-study-dow'));
      chk.checked = st.studyDaysOfWeek.includes(dow);
    });

    const wrap = document.getElementById('step-slots-crud-wrap');
    if (!wrap) return;

    const rows = st.slots.map((s, idx) => `
      <tr>
        <td style="width:64px;"><span class="badge badge-navy">#${idx + 1}</span></td>
        <td>
          <input type="text" class="input" style="width:100%;max-width:240px;" data-slot-name="${s.id}" value="${escapeHTML(s.name)}" placeholder="Tên Slot..." />
        </td>
        <td>
          <input type="text" class="input" style="width:100%;max-width:180px;" data-slot-time="${s.id}" value="${escapeHTML(s.timeRange || '')}" placeholder="VD: 06:00 - 06:30" />
        </td>
        <td>
          <div class="crud-actions">
            <button type="button" class="crud-btn" data-slot-act="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Lên">⬆</button>
            <button type="button" class="crud-btn" data-slot-act="down" data-idx="${idx}" ${idx === st.slots.length - 1 ? 'disabled' : ''} title="Xuống">⬇</button>
            <button type="button" class="crud-btn del" data-slot-act="del" data-id="${s.id}" ${st.slots.length <= 1 ? 'disabled' : ''} title="Xóa Slot">🗑️</button>
          </div>
        </td>
      </tr>`).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>STT</th>
            <th>Tên Slot (Hiển thị trên bảng tuần)</th>
            <th>Khung giờ (Tùy chọn)</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;

    wrap.querySelectorAll('[data-slot-name]').forEach((inp) => {
      inp.onchange = () => {
        const sid = inp.getAttribute('data-slot-name');
        const val = inp.value.trim();
        if (!val) return;
        const cur = EP_StepCore.getStepState();
        const item = cur.slots.find((x) => x.id === sid);
        if (item && item.name !== val) {
          item.name = val;
          EP_StepCore.commitStepState(cur, `Đổi tên Slot thành "${val}"`);
        }
      };
    });

    wrap.querySelectorAll('[data-slot-time]').forEach((inp) => {
      inp.onchange = () => {
        const sid = inp.getAttribute('data-slot-time');
        const val = inp.value.trim();
        const cur = EP_StepCore.getStepState();
        const item = cur.slots.find((x) => x.id === sid);
        if (item && item.timeRange !== val) {
          item.timeRange = val;
          EP_StepCore.commitStepState(cur, `Cập nhật khung giờ "${item.name}"`);
        }
      };
    });

    wrap.querySelectorAll('[data-slot-act]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-slot-act');
        const idx = Number(btn.getAttribute('data-idx'));
        const id = btn.getAttribute('data-id');
        const cur = EP_StepCore.getStepState();

        if (act === 'up' && idx > 0) {
          [cur.slots[idx - 1], cur.slots[idx]] = [cur.slots[idx], cur.slots[idx - 1]];
          EP_StepCore.commitStepState(cur, 'Sắp xếp thứ tự Slot');
        } else if (act === 'down' && idx < cur.slots.length - 1) {
          [cur.slots[idx + 1], cur.slots[idx]] = [cur.slots[idx], cur.slots[idx + 1]];
          EP_StepCore.commitStepState(cur, 'Sắp xếp thứ tự Slot');
        } else if (act === 'del' && cur.slots.length > 1) {
          const targetSlot = cur.slots.find((x) => x.id === id);
          cur.slots = cur.slots.filter((x) => x.id !== id);
          EP_StepCore.commitStepState(cur, `Xóa ${targetSlot ? targetSlot.name : 'Slot'}`);
        }
      };
    });
  }

  /* ========================================================================
     2. KHU VỰC 2: SEQUENTIAL STUDY ROADMAP STAGES
     ======================================================================== */
  function renderStagesTable(st) {
    const wrap = document.getElementById('step-stages-wrap');
    if (!wrap) return;

    const computed = EP_StepCore.computeSequentialStages(st);
    if (!computed.length) {
      wrap.innerHTML = `<div style="padding:16px;text-align:center;color:var(--text-muted);">Chưa có giai đoạn nào trong lộ trình. Bấm <b>➕ Thêm giai đoạn</b> để thiết lập các chặng nối tiếp nhau.</div>`;
      return;
    }

    const today = EP_Core.todayISO();
    const rows = computed.map((stg, idx) => {
      const pct = stg.targetHours > 0 ? Math.min(100, Math.round((stg.netHours / stg.targetHours) * 100)) : 0;
      let statusBadge = `<span class="badge badge-navy">⏳ Sắp tới</span>`;
      if (stg.netHours >= stg.targetHours && stg.targetHours > 0) {
        statusBadge = `<span class="badge badge-good">🏆 Đạt mục tiêu</span>`;
      } else if (today >= stg.startISO && today <= stg.endISO) {
        statusBadge = `<span class="badge badge-warn">🔥 Đang diễn ra</span>`;
      } else if (today > stg.endISO) {
        statusBadge = `<span class="badge badge-ignore">📅 Đã qua thời hạn</span>`;
      }

      return `
        <tr>
          <td><span class="badge badge-navy">GĐ ${stg.index}</span></td>
          <td>
            <b>${escapeHTML(stg.name)}</b>
            ${stg.note ? `<div style="font-size:0.78rem;color:var(--text-muted);">${escapeHTML(stg.note)}</div>` : ''}
          </td>
          <td><b>${stg.weeks} tuần</b></td>
          <td>${EP_Core.formatVNDate(stg.startISO)} ➔ ${EP_Core.formatVNDate(stg.endISO)}</td>
          <td>
            <b>${stg.netHours.toFixed(1)} / ${stg.targetHours}h</b> (${pct}%)
            <div style="font-size:0.76rem;color:var(--text-muted);">${stg.goodSlots} Slot Good · ${stg.daysStudied} ngày học</div>
          </td>
          <td>${statusBadge}</td>
          <td>
            <div class="crud-actions">
              <button type="button" class="crud-btn" data-stg-act="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>⬆</button>
              <button type="button" class="crud-btn" data-stg-act="down" data-idx="${idx}" ${idx === computed.length - 1 ? 'disabled' : ''}>⬇</button>
              <button type="button" class="crud-btn" data-stg-act="edit" data-id="${stg.id}">✏️</button>
              <button type="button" class="crud-btn del" data-stg-act="del" data-id="${stg.id}">🗑️</button>
            </div>
          </td>
        </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Chặng</th>
            <th>Tên Giai Đoạn</th>
            <th>Thời lượng</th>
            <th>Khoảng thời gian nối tiếp</th>
            <th>Tiến độ thực học</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;

    wrap.querySelectorAll('[data-stg-act]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-stg-act');
        const idx = Number(btn.getAttribute('data-idx'));
        const id = btn.getAttribute('data-id');
        const cur = EP_StepCore.getStepState();

        if (act === 'up' && idx > 0) {
          [cur.stages[idx - 1], cur.stages[idx]] = [cur.stages[idx], cur.stages[idx - 1]];
          EP_StepCore.commitStepState(cur, 'Sắp xếp giai đoạn');
        } else if (act === 'down' && idx < cur.stages.length - 1) {
          [cur.stages[idx + 1], cur.stages[idx]] = [cur.stages[idx], cur.stages[idx + 1]];
          EP_StepCore.commitStepState(cur, 'Sắp xếp giai đoạn');
        } else if (act === 'edit') {
          const target = cur.stages.find((x) => x.id === id);
          if (!target) return;
          const nextName = prompt('Tên giai đoạn:', target.name);
          if (!nextName || !nextName.trim()) return;
          const nextWeeks = Math.max(1, Number(prompt('Số tuần của giai đoạn:', String(target.weeks)) || target.weeks));
          const nextTargetH = Math.max(0, Number(prompt('Mục tiêu giờ thực học:', String(target.targetHours)) || target.targetHours));
          const nextNote = prompt('Ghi chú giai đoạn (tùy chọn):', target.note || '');
          target.name = nextName.trim();
          target.weeks = nextWeeks;
          target.targetHours = nextTargetH;
          target.note = nextNote !== null ? nextNote.trim() : target.note;
          EP_StepCore.commitStepState(cur, `Sửa giai đoạn "${target.name}"`);
        } else if (act === 'del') {
          const target = cur.stages.find((x) => x.id === id);
          if (!target) return;
          EP_Core.confirmAction(
            '🗑️ Xác Nhận Xóa Giai Đoạn',
            `Xóa giai đoạn <b>${escapeHTML(target.name)}</b> khỏi lộ trình?`,
            () => {
              cur.stages = cur.stages.filter((x) => x.id !== id);
              EP_StepCore.commitStepState(cur, `Xóa giai đoạn "${target.name}"`);
            },
            true
          );
        }
      };
    });
  }

  /* ========================================================================
     3. KHU VỰC 4: OVERALL KPI STRIP, PROGRAM STATS & 200H EXAM LOG
     ======================================================================== */
  function renderArea4Analytics(st) {
    const stats = EP_StepCore.computeOverallStats(st);
    const next200Milestone = (Math.floor(stats.netHoursTotal / 200) + 1) * 200;
    const remTo200 = Math.max(0, next200Milestone - stats.netHoursTotal);

    const kpiStrip = document.getElementById('step-kpi-strip');
    if (kpiStrip) {
      kpiStrip.innerHTML = `
        <div class="pulse-item">
          <div class="pulse-label">⏱ Tổng giờ thực học tích lũy</div>
          <div class="pulse-value">${stats.netHoursTotal.toFixed(1)} giờ (${stats.totalGood} Slot Good)</div>
          <div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px;">Còn ${remTo200.toFixed(1)}h tới mốc thi ${next200Milestone}h</div>
        </div>
        <div class="pulse-item">
          <div class="pulse-label">📅 Tổng số ngày thực học</div>
          <div class="pulse-value">${stats.totalDaysStudied} ngày có học</div>
          <div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px;">Bắt đầu từ ${EP_Core.formatVNDate(st.startDate)}</div>
        </div>
        <div class="pulse-item">
          <div class="pulse-label">📊 Phân bổ trạng thái Slot</div>
          <div class="pulse-value">✅ ${stats.totalGood} · ⏳ ${stats.totalInprocess} · ⚠️ ${stats.totalBad}</div>
          <div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px;">Tỷ lệ thực học: ${st.netMinutesPerBlock}/${st.blockMinutes} phút/Slot</div>
        </div>`;
    }

    // Program Stats Table
    const progWrap = document.getElementById('step-program-stats-wrap');
    if (progWrap) {
      if (!stats.programStats.length) {
        progWrap.innerHTML = `<div style="padding:14px;text-align:center;color:var(--text-muted);">Chưa có dữ liệu chương trình. Hãy thêm chương trình ở Khu vực 3 và chấm công trên bảng tuần.</div>`;
      } else {
        const rows = stats.programStats.map((p) => {
          const pct = p.targetHours > 0 ? Math.min(100, Math.round((p.netHours / p.targetHours) * 100)) : 0;
          const targetCell = p.targetHours > 0
            ? `<b>${p.netHours.toFixed(1)} / ${p.targetHours}h</b> (${pct}%)`
            : `<b>${p.netHours.toFixed(1)} giờ</b>`;

          return `
            <tr>
              <td><b>${escapeHTML(p.name)}</b></td>
              <td><span class="badge badge-good">✅ ${p.goodSlots} Slot</span></td>
              <td>${targetCell}</td>
              <td><span class="badge badge-navy">📅 ${p.daysStudied} ngày</span></td>
              <td>⏳ ${p.inprocessSlots} · ⚠️ ${p.badSlots}</td>
            </tr>`;
        }).join('');

        progWrap.innerHTML = `
          <table class="data-table">
            <thead>
              <tr>
                <th>Tên Chương Trình</th>
                <th>Tổng Slot Good</th>
                <th>Giờ Thực Học (So với Mục tiêu)</th>
                <th>Tổng Số Ngày Đã Học</th>
                <th>Đang học / Chưa đạt</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>`;
      }
    }

    // 200h Exam Log Table
    const examWrap = document.getElementById('step-exam-log-wrap');
    if (examWrap) {
      if (!st.exams.length) {
        examWrap.innerHTML = `<div style="padding:14px;text-align:center;color:var(--text-muted);">Chưa có kết quả thi đánh giá 200h nào. Bấm <b>➕ Ghi điểm thi 200h</b> sau mỗi mốc 200 giờ.</div>`;
      } else {
        const eRows = st.exams.map((ex, idx) => `
          <tr>
            <td><span class="badge badge-gold">🏆 Mốc ${ex.milestoneHours}h</span></td>
            <td>${EP_Core.formatVNDate(ex.date)}</td>
            <td><b>${escapeHTML(ex.testName)}</b></td>
            <td><span class="badge badge-navy">${escapeHTML(ex.score)}</span></td>
            <td>${escapeHTML(ex.note || '')}</td>
            <td>
              <button type="button" class="crud-btn del" data-del-exam="${idx}" title="Xóa bản ghi">🗑️</button>
            </td>
          </tr>`).join('');

        examWrap.innerHTML = `
          <table class="data-table">
            <thead>
              <tr>
                <th>Mốc giờ</th>
                <th>Ngày thi</th>
                <th>Bài kiểm tra</th>
                <th>Điểm số</th>
                <th>Nhận xét / Ghi chú</th>
                <th>Xóa</th>
              </tr>
            </thead>
            <tbody>${eRows}</tbody>
          </table>`;

        examWrap.querySelectorAll('[data-del-exam]').forEach((btn) => {
          btn.onclick = () => {
            const idx = Number(btn.getAttribute('data-del-exam'));
            const cur = EP_StepCore.getStepState();
            cur.exams.splice(idx, 1);
            EP_StepCore.commitStepState(cur, 'Xóa bản ghi điểm thi 200h');
          };
        });
      }
    }
  }

  /* ========================================================================
     4. PROGRAM MANAGER MODAL (CRUD)
     ======================================================================== */
  function renderProgramCrudModal() {
    const st = EP_StepCore.getStepState();
    const wrap = document.getElementById('step-prog-crud-list');
    if (!wrap) return;

    if (!st.programs.length) {
      wrap.innerHTML = `<div style="padding:14px;text-align:center;color:var(--text-muted);">Chưa có chương trình nào. Nhập tên chương trình ở trên và bấm <b>➕ Thêm</b>.</div>`;
      return;
    }

    const rows = st.programs.map((p, idx) => `
      <tr>
        <td><b>${escapeHTML(p.name)}</b></td>
        <td>${p.targetHours > 0 ? `${p.targetHours} giờ` : 'Không giới hạn'}</td>
        <td>
          <div class="crud-actions">
            <button type="button" class="crud-btn" data-pact="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>⬆</button>
            <button type="button" class="crud-btn" data-pact="down" data-idx="${idx}" ${idx === st.programs.length - 1 ? 'disabled' : ''}>⬇</button>
            <button type="button" class="crud-btn" data-pact="edit" data-id="${p.id}">✏️</button>
            <button type="button" class="crud-btn del" data-pact="del" data-id="${p.id}">🗑️</button>
          </div>
        </td>
      </tr>`).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Tên Chương Trình</th>
            <th>Mục tiêu giờ</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;

    wrap.querySelectorAll('[data-pact]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-pact');
        const idx = Number(btn.getAttribute('data-idx'));
        const id = btn.getAttribute('data-id');
        const cur = EP_StepCore.getStepState();

        if (act === 'up' && idx > 0) {
          [cur.programs[idx - 1], cur.programs[idx]] = [cur.programs[idx], cur.programs[idx - 1]];
          EP_StepCore.commitStepState(cur, 'Sắp xếp chương trình');
          renderProgramCrudModal();
        } else if (act === 'down' && idx < cur.programs.length - 1) {
          [cur.programs[idx + 1], cur.programs[idx]] = [cur.programs[idx], cur.programs[idx + 1]];
          EP_StepCore.commitStepState(cur, 'Sắp xếp chương trình');
          renderProgramCrudModal();
        } else if (act === 'edit') {
          const item = cur.programs.find((x) => x.id === id);
          if (!item) return;
          const nextName = prompt('Đổi tên chương trình:', item.name);
          if (!nextName || !nextName.trim()) return;
          const nextTarget = Number(prompt('Mục tiêu giờ (0 nếu không giới hạn):', String(item.targetHours || 0)) || 0);
          item.name = nextName.trim();
          item.targetHours = Math.max(0, nextTarget);
          EP_StepCore.commitStepState(cur, `Sửa chương trình "${item.name}"`);
          renderProgramCrudModal();
        } else if (act === 'del') {
          const item = cur.programs.find((x) => x.id === id);
          if (!item) return;
          cur.programs = cur.programs.filter((x) => x.id !== id);
          if (cur.activeProgramId === id) cur.activeProgramId = '';
          EP_StepCore.commitStepState(cur, `Xóa chương trình "${item.name}"`);
          renderProgramCrudModal();
        }
      };
    });
  }

  function renderAllExtra() {
    const st = EP_StepCore.getStepState();
    renderGeneralSettings(st);
    renderStagesTable(st);
    renderArea4Analytics(st);
    if (EP_Core.applyLanguageToDOM) EP_Core.applyLanguageToDOM();
  }

  /* ========================================================================
     5. BOOTSTRAP & EVENT WIRING
     ======================================================================== */
  function initStepExtra() {
    const inpStart = document.getElementById('inp-step-start-date');
    if (inpStart) {
      inpStart.addEventListener('input', () => EP_Core.formatVNDateInputMask(inpStart));
    }

    document.getElementById('btn-save-step-general').onclick = () => {
      const st = EP_StepCore.getStepState();
      const startISO = EP_Core.parseVNDateToISO(document.getElementById('inp-step-start-date').value);
      if (!startISO) {
        EP_Core.showToast('❌ Ngày bắt đầu không tồn tại trên lịch thực tế! Vui lòng nhập đúng DD/MM/YYYY.');
        return;
      }

      const dows = [];
      document.querySelectorAll('[data-study-dow]').forEach((chk) => {
        if (chk.checked) dows.push(Number(chk.getAttribute('data-study-dow')));
      });
      if (!dows.length) {
        EP_Core.showToast('Vui lòng chọn ít nhất 1 ngày học trong tuần.');
        return;
      }

      st.startDate = startISO;
      st.blockMinutes = Math.max(5, Number(document.getElementById('inp-step-block-mins').value || 30));
      st.netMinutesPerBlock = Math.max(5, Number(document.getElementById('inp-step-net-mins').value || 25));
      st.weeklyTargetHours = Math.max(0.5, Number(document.getElementById('inp-step-weekly-target').value || 15));
      st.studyDaysOfWeek = dows;

      EP_StepCore.commitStepState(st, 'Cập nhật cấu hình thời gian chung');
      EP_Core.showToast('💾 Đã lưu cấu hình thời gian & ngày học trong tuần!');
    };

    document.getElementById('btn-step-add-slot').onclick = () => {
      const st = EP_StepCore.getStepState();
      const nextNum = st.slots.length + 1;
      st.slots.push({
        id: 'slot_' + Date.now(),
        name: `Slot ${nextNum}`,
        timeRange: ''
      });
      EP_StepCore.commitStepState(st, `Thêm Slot ${nextNum}`);
    };

    document.getElementById('btn-step-add-stage').onclick = () => {
      const name = prompt('Nhập tên Giai đoạn mới (VD: Giai đoạn 1 - Phát âm & Nghe nền):');
      if (!name || !name.trim()) return;
      const weeks = Math.max(1, Number(prompt('Số tuần của giai đoạn này:', '6') || 6));
      const st = EP_StepCore.getStepState();
      const defaultTargetH = Math.round(weeks * st.weeklyTargetHours * 10) / 10;
      const targetHours = Math.max(0, Number(prompt('Mục tiêu giờ thực học của giai đoạn:', String(defaultTargetH)) || defaultTargetH));
      const note = prompt('Ghi chú mục tiêu (tùy chọn):', '') || '';

      st.stages.push({
        id: 'stg_' + Date.now(),
        name: name.trim(),
        weeks,
        targetHours,
        note: note.trim()
      });
      EP_StepCore.commitStepState(st, `Thêm giai đoạn "${name.trim()}"`);
    };

    // Program Modal
    const progModal = document.getElementById('step-prog-modal');
    document.getElementById('btn-step-manage-programs').onclick = () => {
      renderProgramCrudModal();
      progModal.classList.add('open');
    };
    document.getElementById('btn-close-prog-modal').onclick = () => progModal.classList.remove('open');
    document.getElementById('btn-done-prog-modal').onclick = () => progModal.classList.remove('open');

    document.getElementById('btn-add-prog-item').onclick = () => {
      const inpName = document.getElementById('inp-new-prog-name');
      const inpHours = document.getElementById('inp-new-prog-target-hours');
      const name = inpName.value.trim();
      if (!name) return;
      const targetHours = Math.max(0, Number(inpHours.value || 0));
      const st = EP_StepCore.getStepState();
      const newProg = { id: 'prog_' + Date.now(), name, targetHours };
      st.programs.push(newProg);
      if (!st.activeProgramId) st.activeProgramId = newProg.id;
      inpName.value = '';
      inpHours.value = '';
      EP_StepCore.commitStepState(st, `Thêm chương trình "${name}"`);
      renderProgramCrudModal();
    };

    // 200h Exam Log
    document.getElementById('btn-step-add-exam').onclick = () => {
      const st = EP_StepCore.getStepState();
      const stats = EP_StepCore.computeOverallStats(st);
      const suggestedMilestone = Math.max(200, Math.round(stats.netHoursTotal / 200) * 200 || 200);
      const milestoneHours = Number(prompt('Mốc giờ kiểm tra (VD: 200, 400, 600):', String(suggestedMilestone)) || suggestedMilestone);
      const testName = prompt('Tên bài kiểm tra (VD: TOEIC Mock Test 1):', 'TOEIC Practice Test');
      if (!testName || !testName.trim()) return;
      const score = prompt('Điểm số đạt được (VD: 450/990):', '');
      if (!score || !score.trim()) return;
      const dateVN = prompt('Ngày thi (DD/MM/YYYY):', EP_Core.formatVNDate(EP_Core.todayISO()));
      const dateISO = EP_Core.parseVNDateToISO(dateVN);
      if (!dateISO) {
        EP_Core.showToast('❌ Ngày thi không tồn tại trên lịch thực tế! Vui lòng nhập đúng DD/MM/YYYY.');
        return;
      }
      const note = prompt('Ghi chú cải thiện / nhận xét:', '') || '';

      st.exams.push({
        milestoneHours,
        date: dateISO,
        testName: testName.trim(),
        score: score.trim(),
        note: note.trim()
      });
      EP_StepCore.commitStepState(st, `Ghi điểm thi mốc ${milestoneHours}h`);
      EP_Core.showToast(`🏆 Đã lưu kết quả thi mốc ${milestoneHours}h!`);
    };

    // Guide Modal
    const guideModal = document.getElementById('step-guide-modal');
    if (guideModal) {
      document.getElementById('btn-step-guide').onclick = () => guideModal.classList.add('open');
      document.getElementById('btn-close-step-guide').onclick = () => guideModal.classList.remove('open');
      document.getElementById('btn-ok-step-guide').onclick = () => guideModal.classList.remove('open');
    }

    // Reset Data
    document.getElementById('btn-step-reset').onclick = () => {
      EP_Core.confirmAction(
        '⚠️ Xác Nhận Làm Trắng Dữ Liệu Step Tracker',
        'Toàn bộ cấu hình, giai đoạn, lịch chấm công Slot và sổ điểm thi sẽ đưa về mặc định trắng. Bạn vẫn có thể bấm Hoàn tác ngay sau đó nếu đổi ý.',
        () => {
          EP_StepCore.commitStepState(EP_StepCore.createDefaultStepState(), 'Làm trắng dữ liệu Step Tracker');
          EP_Core.showToast('🗑️ Đã làm trắng dữ liệu Step Tracker.');
        },
        true
      );
    };

    window.addEventListener('ep-step-updated', renderAllExtra);
    window.addEventListener('ep-db-updated', renderAllExtra);
    renderAllExtra();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStepExtra);
  } else {
    initStepExtra();
  }
})();
