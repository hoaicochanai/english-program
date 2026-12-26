/* ==========================================================================
   STEP TRACKER V5.1 - TAB 3 (MILESTONES, HEATMAP IN HOURS/DAYS & 200H EXAMS)
   AND TAB 4 (GENERAL SETTINGS, PARENT-CHILD GROUPS WITH UNIQUE COLORS,
   AND REDESIGNED KHỐI 4C USER-ORDERED SLOT LIST)
   ========================================================================== */

(function () {
  'use strict';

  const GOLD_MILESTONES = [
    { hours: 25, title: 'Mốc 25 giờ — Khởi động kỷ luật', desc: 'Hình thành thói quen học tập đều đặn mỗi ngày.' },
    { hours: 100, title: 'Mốc 100 giờ — Vượt ngưỡng làm quen', desc: 'Tai bắt đầu nhận diện rõ nhịp điệu và từ vựng cốt lõi.' },
    { hours: 200, title: 'Mốc 200 giờ — Kỳ thi đánh giá lần 1', desc: 'Kiểm tra năng lực tổng hợp sau 200 giờ thực học.' },
    { hours: 400, title: 'Mốc 400 giờ — Kỳ thi đánh giá lần 2', desc: 'Củng cố phản xạ nghe – hiểu tự nhiên.' },
    { hours: 600, title: 'Mốc 600 giờ — Kỳ thi đánh giá lần 3', desc: 'Làm chủ giao tiếp và nghe hiểu chuyên sâu.' },
    { hours: 1000, title: 'Mốc 1000 giờ — Thành thạo bền vững', desc: 'Hoàn thành cột mốc 1.000 giờ thực học tích lũy.' }
  ];

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ========================================================================
     TAB 3: TIMELINE MỐC VÀNG, SỔ ĐIỂM THI 200H & HEATMAP (GIỜ + NGÀY)
     ======================================================================== */
  function renderTab3(s, analytics) {
    // Exam scores box
    const examBox = document.getElementById('exam-scores-box');
    if (s.examScores.length) {
      examBox.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Ngày thi</th>
                <th>Mốc giờ</th>
                <th>Điểm số</th>
                <th>Ghi chú</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${s.examScores.map((ex, idx) => `
                <tr>
                  <td>${EP_Core.formatVNDate(ex.date)}</td>
                  <td><b>${escapeHTML(ex.milestone)}</b></td>
                  <td><span class="badge badge-navy">${escapeHTML(ex.score)}</span></td>
                  <td>${escapeHTML(ex.note || '')}</td>
                  <td><button type="button" class="crud-btn del" data-del-exam="${idx}">🗑️</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>`;
      examBox.querySelectorAll('[data-del-exam]').forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.getAttribute('data-del-exam'));
          const cur = StepCore.getStepState();
          cur.examScores.splice(idx, 1);
          StepCore.saveStepState(cur);
        };
      });
    } else {
      examBox.innerHTML = `<div style="font-size:0.8rem;color:var(--text-muted);">Chưa có bản ghi điểm thi nào. Bấm <b>➕ Ghi điểm thi</b> mỗi khi đạt mốc 200 giờ.</div>`;
    }

    // Gold milestones timeline
    const tlBox = document.getElementById('milestones-timeline-box');
    tlBox.innerHTML = GOLD_MILESTONES.map((m) => {
      const reached = analytics.totalHours >= m.hours;
      return `
        <div class="timeline-item ${reached ? 'reached' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <b style="color:var(--navy);font-size:0.88rem;">${reached ? '🏆' : '⏳'} ${m.title}</b>
            <span class="badge ${reached ? 'badge-good' : 'badge-gray'}">
              ${reached ? 'Đã đạt' : `Còn ${(m.hours - analytics.totalHours).toFixed(1)} giờ`}
            </span>
          </div>
          <div style="font-size:0.8rem;color:var(--text-muted);margin-top:2px;">${m.desc}</div>
        </div>`;
    }).join('');

    // Heatmap & Study Days KPIs (strictly in hours & days, zero "block" mentions)
    document.getElementById('heatmap-summary-kpis').innerHTML = `
      <div class="pulse-item">
        <div class="pulse-label">Tổng số giờ thực học</div>
        <div class="pulse-value">${analytics.totalHours.toFixed(1)} giờ</div>
      </div>
      <div class="pulse-item">
        <div class="pulse-label">Tổng số ngày có học</div>
        <div class="pulse-value">${analytics.totalStudyDays} ngày</div>
      </div>`;

    const heatBox = document.getElementById('heatmap-grid-box');
    const todayISO = EP_Core.todayISO();
    const netHoursPerGood = s.netMinutesPerBlock / 60;
    const cells = [];

    for (let offset = 83; offset >= 0; offset--) {
      const dISO = EP_Core.addDaysISO(todayISO, -offset);
      const dayLog = s.logs[dISO] || {};
      let goodCount = 0;
      Object.values(dayLog).forEach((entry) => {
        const st = typeof entry === 'string' ? entry : (entry && entry.status);
        if (st === 'Good') goodCount++;
      });
      const hrs = goodCount * netHoursPerGood;
      let bg = '#F1F5F9';
      if (hrs > 0 && hrs < 1.5) bg = '#93C5FD';
      else if (hrs >= 1.5 && hrs < 3.0) bg = '#2563EB';
      else if (hrs >= 3.0) bg = '#002D62';

      cells.push(`
        <div title="${EP_Core.formatVNDate(dISO)}: ${hrs.toFixed(1)} giờ"
             style="width:16px;height:16px;border-radius:3px;background:${bg};border:1px solid #CBD5E1;">
        </div>`);
    }
    heatBox.innerHTML = cells.join('');
  }

  /* ========================================================================
     TAB 4: SETTINGS (4A GENERAL, 4B PARENT-CHILD GROUPS, 4C USER-ORDERED SLOTS)
     ======================================================================== */
  function renderTab4(s) {
    // Khối 4A
    document.getElementById('inp-net-minutes').value = s.netMinutesPerBlock;
    document.getElementById('sel-default-rest-day').value = String(s.defaultRestDay);

    // Khối 4B: Parent -> Child groups (editable parent & child, guaranteed unique colors)
    const groupsWrap = document.getElementById('settings-groups-container');
    groupsWrap.innerHTML = s.parentGroups.map((parentName) => {
      const children = s.programs.filter((p) => p.parentGroup === parentName);
      const childHTML = children.map((p) => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border:1px solid var(--border-light);border-radius:6px;background:var(--white);">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="display:inline-block;width:16px;height:16px;border-radius:4px;background:${p.color};border:1px solid #0002;"></span>
            <b style="font-size:0.86rem;">${escapeHTML(p.name)}</b>
            <code style="font-size:0.74rem;color:var(--text-muted);">${p.color}</code>
          </div>
          <div class="crud-actions">
            <button type="button" class="crud-btn" data-prog-recolor="${p.id}" title="Đổi sang màu khác không trùng">🎨 Đổi màu</button>
            <button type="button" class="crud-btn" data-prog-edit="${p.id}" title="Sửa Nhánh Con">✏️</button>
            <button type="button" class="crud-btn del" data-prog-del="${p.id}" title="Xóa Nhánh Con">🗑️</button>
          </div>
        </div>
      `).join('');

      return `
        <div class="pulse-item" style="margin-bottom:10px;border-left:4px solid var(--navy);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <div style="font-weight:700;color:var(--navy);font-size:0.93rem;">📂 Nhóm Cha: ${escapeHTML(parentName)}</div>
            <div class="crud-actions">
              <button type="button" class="btn btn-outline btn-xs" data-parent-add-child="${escapeHTML(parentName)}">➕ Thêm Nhánh Con</button>
              <button type="button" class="crud-btn" data-parent-rename="${escapeHTML(parentName)}" title="Sửa tên Nhóm Cha">✏️</button>
              <button type="button" class="crud-btn del" data-parent-del="${escapeHTML(parentName)}" ${s.parentGroups.length <= 1 ? 'disabled' : ''} title="Xóa Nhóm Cha">🗑️</button>
            </div>
          </div>
          <div class="grid-2">
            ${childHTML || '<div style="font-size:0.8rem;color:var(--text-muted);">Chưa có Nhánh Con nào.</div>'}
          </div>
        </div>`;
    }).join('');

    // Bind 4B parent actions
    groupsWrap.querySelectorAll('[data-parent-add-child]').forEach((btn) => {
      btn.onclick = () => addChildProgramPrompt(btn.getAttribute('data-parent-add-child'));
    });

    groupsWrap.querySelectorAll('[data-parent-rename]').forEach((btn) => {
      btn.onclick = () => {
        const oldName = btn.getAttribute('data-parent-rename');
        const nextName = prompt('Sửa tên Nhóm Cha:', oldName);
        if (!nextName || !nextName.trim() || nextName.trim() === oldName) return;
        const clean = nextName.trim();
        const cur = StepCore.getStepState();
        const idx = cur.parentGroups.indexOf(oldName);
        if (idx >= 0) cur.parentGroups[idx] = clean;
        cur.programs.forEach((p) => { if (p.parentGroup === oldName) p.parentGroup = clean; });
        cur.courses.forEach((c) => { if (c.parentGroup === oldName) c.parentGroup = clean; });
        StepCore.saveStepState(cur);
      };
    });

    groupsWrap.querySelectorAll('[data-parent-del]').forEach((btn) => {
      btn.onclick = () => {
        const target = btn.getAttribute('data-parent-del');
        const cur = StepCore.getStepState();
        if (cur.parentGroups.length <= 1) return;
        EP_Core.confirmAction('🗑️ Xóa Nhóm Cha', `Xóa Nhóm Cha <b>${escapeHTML(target)}</b>?`, () => {
          cur.parentGroups = cur.parentGroups.filter((g) => g !== target);
          const fallback = cur.parentGroups[0];
          cur.programs.forEach((p) => { if (p.parentGroup === target) p.parentGroup = fallback; });
          StepCore.saveStepState(cur);
        }, true);
      };
    });

    // Bind 4B child actions
    groupsWrap.querySelectorAll('[data-prog-recolor]').forEach((btn) => {
      btn.onclick = () => {
        const pid = btn.getAttribute('data-prog-recolor');
        const cur = StepCore.getStepState();
        const prog = cur.programs.find((p) => p.id === pid);
        if (!prog) return;
        const usedColors = new Set(cur.programs.map((p) => p.color.toUpperCase()));
        const nextUnique = StepCore.DISTINCT_PALETTE.find((hex) => !usedColors.has(hex.toUpperCase()))
          || StepCore.getNextUniqueColor(cur, pid);
        prog.color = nextUnique;
        StepCore.saveStepState(cur);
      };
    });

    groupsWrap.querySelectorAll('[data-prog-edit]').forEach((btn) => {
      btn.onclick = () => {
        const pid = btn.getAttribute('data-prog-edit');
        const cur = StepCore.getStepState();
        const prog = cur.programs.find((p) => p.id === pid);
        if (!prog) return;
        const nextName = prompt('Sửa tên Nhánh Con:', prog.name);
        if (!nextName || !nextName.trim()) return;
        prog.name = nextName.trim();
        StepCore.saveStepState(cur);
      };
    });

    groupsWrap.querySelectorAll('[data-prog-del]').forEach((btn) => {
      btn.onclick = () => {
        const pid = btn.getAttribute('data-prog-del');
        const cur = StepCore.getStepState();
        const prog = cur.programs.find((p) => p.id === pid);
        if (!prog) return;
        EP_Core.confirmAction('🗑️ Xóa Nhánh Con', `Xóa Nhánh Con <b>${escapeHTML(prog.name)}</b>?`, () => {
          cur.programs = cur.programs.filter((p) => p.id !== pid);
          StepCore.saveStepState(cur);
        }, true);
      };
    });

    // Khối 4C: Redesigned Slot List (ONLY STT, Slot Name, and Personal Order Controls)
    const slotsWrap = document.getElementById('settings-slots-list');
    slotsWrap.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:70px;">STT</th>
              <th>Tên Slot</th>
              <th style="width:230px;">Sắp xếp thứ tự &amp; Thao tác</th>
            </tr>
          </thead>
          <tbody>
            ${s.slots.map((sl, idx) => `
              <tr>
                <td><b>#${idx + 1}</b></td>
                <td><b>${escapeHTML(sl.name)}</b></td>
                <td>
                  <div class="crud-actions">
                    <button type="button" class="crud-btn" data-slot-move="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Đưa lên">⬆</button>
                    <button type="button" class="crud-btn" data-slot-move="down" data-idx="${idx}" ${idx === s.slots.length - 1 ? 'disabled' : ''} title="Đưa xuống">⬇</button>
                    <button type="button" class="crud-btn" data-slot-rename="${idx}" title="Đổi tên Slot">✏️</button>
                    <button type="button" class="crud-btn del" data-slot-del="${idx}" ${s.slots.length <= 1 ? 'disabled' : ''} title="Xóa Slot">🗑️</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>`;

    slotsWrap.querySelectorAll('[data-slot-move]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-idx'));
        const dir = btn.getAttribute('data-slot-move');
        const cur = StepCore.getStepState();
        const swap = dir === 'up' ? idx - 1 : idx + 1;
        if (swap < 0 || swap >= cur.slots.length) return;
        const tmp = cur.slots[idx];
        cur.slots[idx] = cur.slots[swap];
        cur.slots[swap] = tmp;
        StepCore.saveStepState(cur);
      };
    });

    slotsWrap.querySelectorAll('[data-slot-rename]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-slot-rename'));
        const cur = StepCore.getStepState();
        const sl = cur.slots[idx];
        if (!sl) return;
        const nextName = prompt('Đổi tên Slot:', sl.name);
        if (!nextName || !nextName.trim()) return;
        sl.name = nextName.trim();
        StepCore.saveStepState(cur);
      };
    });

    slotsWrap.querySelectorAll('[data-slot-del]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-slot-del'));
        const cur = StepCore.getStepState();
        if (cur.slots.length <= 1) return;
        const sl = cur.slots[idx];
        EP_Core.confirmAction('🗑️ Xóa Slot', `Xóa <b>${escapeHTML(sl.name)}</b> khỏi danh sách hằng ngày?`, () => {
          cur.slots.splice(idx, 1);
          StepCore.saveStepState(cur);
        }, true);
      };
    });
  }

  function addChildProgramPrompt(defaultParent) {
    const cur = StepCore.getStepState();
    const parentGroup = defaultParent || cur.parentGroups[0];
    const name = prompt(`Nhập tên Nhánh Con mới thuộc nhóm "${parentGroup}":`, '');
    if (!name || !name.trim()) return;

    const uniqueColor = StepCore.getNextUniqueColor(cur, null);
    cur.programs.push({
      id: 'prog_' + Date.now(),
      parentGroup,
      name: name.trim(),
      color: uniqueColor
    });
    StepCore.saveStepState(cur);
    EP_Core.showToast(`✅ Đã thêm Nhánh Con "${name.trim()}" với màu riêng biệt ${uniqueColor}`);
  }

  function renderExtraTabs() {
    const s = StepCore.getStepState();
    const analytics = StepCore.computeAnalytics(s);
    renderTab3(s, analytics);
    renderTab4(s);
    if (EP_Core.getLang() === 'en') EP_Core.applyLanguageToDOM();
  }

  function initStepExtra() {
    document.getElementById('btn-save-general-settings').onclick = () => {
      const cur = StepCore.getStepState();
      cur.netMinutesPerBlock = Math.max(1, Number(document.getElementById('inp-net-minutes').value || 25));
      cur.defaultRestDay = Number(document.getElementById('sel-default-rest-day').value);
      StepCore.saveStepState(cur);
      EP_Core.showToast('💾 Đã lưu cài đặt thời lượng & ngày nghỉ!');
    };

    document.getElementById('btn-add-step-parent').onclick = () => {
      const name = prompt('Nhập tên Nhóm Cha mới:', '');
      if (!name || !name.trim()) return;
      const cur = StepCore.getStepState();
      if (!cur.parentGroups.includes(name.trim())) {
        cur.parentGroups.push(name.trim());
        StepCore.saveStepState(cur);
      }
    };

    document.getElementById('btn-add-step-program').onclick = () => {
      const cur = StepCore.getStepState();
      const parentList = cur.parentGroups.map((g, i) => `${i + 1}. ${g}`).join('\n');
      const idxRaw = prompt(`Chọn số thứ tự Nhóm Cha:\n${parentList}`, '1');
      if (!idxRaw) return;
      const idx = Math.max(0, Math.min(cur.parentGroups.length - 1, Number(idxRaw) - 1));
      addChildProgramPrompt(cur.parentGroups[idx]);
    };

    document.getElementById('btn-add-custom-slot').onclick = () => {
      const cur = StepCore.getStepState();
      const nextNum = cur.slots.length + 1;
      const name = prompt('Nhập tên Slot mới:', `Slot ${nextNum}`);
      if (!name || !name.trim()) return;
      cur.slots.push({ id: 'slot_' + Date.now(), name: name.trim() });
      StepCore.saveStepState(cur);
    };

    document.getElementById('btn-add-exam-score').onclick = () => {
      const rawDate = prompt('Nhập ngày thi (DD/MM/YYYY):', EP_Core.formatVNDate(EP_Core.todayISO()));
      if (!rawDate) return;
      const isoDate = EP_Core.parseVNDateToISO(rawDate);
      if (!isoDate) {
        EP_Core.showToast('❌ Ngày thi không hợp lệ theo lịch thực tế! Hãy nhập đúng DD/MM/YYYY.');
        return;
      }
      const milestone = prompt('Mốc giờ kiểm tra (ví dụ: 200 giờ):', '200 giờ') || '200 giờ';
      const score = prompt('Điểm số đạt được (ví dụ: TOEIC 550/990):', '');
      if (!score || !score.trim()) return;
      const note = prompt('Ghi chú thêm (tùy chọn):', '') || '';

      const cur = StepCore.getStepState();
      cur.examScores.unshift({ date: isoDate, milestone: milestone.trim(), score: score.trim(), note: note.trim() });
      StepCore.saveStepState(cur);
      EP_Core.showToast('🏆 Đã ghi nhận kết quả thi!');
    };

    // Header actions
    document.getElementById('btn-step-export').onclick = () => EP_Core.exportMasterJSON();
    document.getElementById('inp-step-import').onchange = (e) => {
      if (e.target.files && e.target.files[0]) EP_Core.importMasterJSON(e.target.files[0]);
    };

    const guideModal = document.getElementById('step-guide-modal');
    document.getElementById('btn-step-guide').onclick = () => guideModal.classList.add('open');
    document.getElementById('btn-close-step-guide').onclick = () => guideModal.classList.remove('open');
    document.getElementById('btn-ok-step-guide').onclick = () => guideModal.classList.remove('open');

    document.getElementById('btn-step-reset').onclick = () => {
      EP_Core.confirmAction(
        '⚠️ Xác Nhận Làm Trắng Step Tracker',
        'Toàn bộ lịch học tuần, giáo trình và các giai đoạn trong Step Tracker sẽ được đặt lại về mẫu trắng.',
        () => {
          const db = EP_Core.getMasterDB();
          db.step = StepCore.createDefaultStepState();
          EP_Core.saveMasterDB(db);
          window.dispatchEvent(new CustomEvent('step-state-changed'));
          EP_Core.showToast('🗑️ Đã làm trắng dữ liệu Step Tracker.');
        },
        true
      );
    };

    window.addEventListener('step-state-changed', renderExtraTabs);
    window.addEventListener('ep-db-updated', renderExtraTabs);
    renderExtraTabs();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStepExtra);
  } else {
    initStepExtra();
  }
})();
