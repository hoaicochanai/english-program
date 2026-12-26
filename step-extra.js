/* ==========================================================================
   STEP TRACKER V5 - TAB 2 (PHASES, HIERARCHY, COURSES + ARCHIVE 3A + ETA),
   TAB 3 (TIMELINE, 100H STAGE SPEED, HEATMAP, 200H EXAMS), & TAB 4 (SETTINGS)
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
     TAB SWITCHING
     ======================================================================== */
  function initTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn[data-tab]');
    tabBtns.forEach((btn) => {
      btn.onclick = () => {
        const target = btn.getAttribute('data-tab');
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        ['weekly', 'courses', 'timeline', 'settings'].forEach((t) => {
          const panel = document.getElementById(`tab-panel-${t}`);
          if (panel) panel.style.display = t === target ? 'block' : 'none';
        });
        renderExtraTabs();
      };
    });
  }

  /* ========================================================================
     TAB 2: 4 PHASES, HIERARCHY SUMMARY, COURSES & LESSONS (ARCHIVE 3A + ETA)
     ======================================================================== */
  function renderPhases(st, stats) {
    const wrap = document.getElementById('step-phases-container');
    if (!wrap) return;

    wrap.innerHTML = st.phases.map((ph, idx) => {
      const targetH = Math.max(1, Number(ph.targetHours || 200));
      const prevH = idx === 0 ? 0 : Number(st.phases[idx - 1].targetHours || 0);
      const span = Math.max(1, targetH - prevH);
      const earned = Math.max(0, Math.min(span, stats.totalHours - prevH));
      const pct = Math.min(100, Math.round((earned / span) * 100));

      return `
        <div class="pulse-item" style="border-left:4px solid var(--navy);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span class="badge badge-navy">${escapeHTML(ph.code)} · Mốc ${targetH}h</span>
            <div class="crud-actions">
              <button type="button" class="crud-btn" data-ph-act="edit" data-idx="${idx}" title="Sửa giai đoạn">✏️</button>
              <button type="button" class="crud-btn del" data-ph-act="del" data-idx="${idx}" ${st.phases.length <= 1 ? 'disabled' : ''} title="Xóa">🗑️</button>
            </div>
          </div>
          <div style="font-weight:700;color:var(--navy);margin:6px 0 3px;">${escapeHTML(ph.title)}</div>
          <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:8px;">${escapeHTML(ph.note || '')}</div>
          <div style="font-size:0.82rem;font-weight:700;">Tiến độ chặng: ${earned.toFixed(1)} / ${span}h (${pct}%)</div>
          <div class="progress-track" style="margin-top:5px;"><div class="progress-fill" style="width:${pct}%;"></div></div>
        </div>`;
    }).join('');

    wrap.querySelectorAll('[data-ph-act]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-ph-act');
        const idx = Number(btn.getAttribute('data-idx'));
        const cur = StepCore.getStepState();
        const ph = cur.phases[idx];
        if (!ph) return;

        if (act === 'edit') {
          const title = prompt('Tên giai đoạn:', ph.title);
          if (!title || !title.trim()) return;
          const target = Number(prompt('Mốc giờ tích lũy hoàn thành (giờ):', ph.targetHours) || ph.targetHours);
          const note = prompt('Mô tả mục tiêu chặng:', ph.note || '') || '';
          ph.title = title.trim();
          ph.targetHours = Math.max(10, target);
          ph.note = note.trim();
          StepCore.commitStepState(cur, `Sửa giai đoạn ${ph.code}`);
        } else if (act === 'del' && cur.phases.length > 1) {
          EP_Core.confirmAction(
            '🗑️ Xác Nhận Xóa Giai Đoạn',
            `Xóa giai đoạn <b>${escapeHTML(ph.code)} - ${escapeHTML(ph.title)}</b>?`,
            () => {
              cur.phases.splice(idx, 1);
              StepCore.commitStepState(cur, `Xóa giai đoạn ${ph.code}`);
            },
            true
          );
        }
      };
    });
  }

  function renderHierarchySummary(st, stats) {
    const wrap = document.getElementById('step-hierarchy-summary');
    if (!wrap) return;
    const minPerBlock = Number(st.netMinutesPerBlock || 25);
    const parentMap = {};

    st.programs.forEach((p) => {
      const parentName = (p.parent || 'Chung').trim();
      if (!parentMap[parentName]) parentMap[parentName] = { blocks: 0, children: [] };
      const b = stats.programBlocks[p.id] || 0;
      parentMap[parentName].blocks += b;
      parentMap[parentName].children.push({ name: p.name, color: p.color, blocks: b });
    });

    const entries = Object.entries(parentMap);
    if (!entries.length) {
      wrap.innerHTML = `<div style="padding:14px;color:var(--text-muted);">Chưa có dữ liệu chương trình học.</div>`;
      return;
    }

    const rows = entries.map(([parentName, info]) => {
      const parentHours = ((info.blocks * minPerBlock) / 60).toFixed(1);
      const childBadges = info.children.map((c) => {
        const ch = ((c.blocks * minPerBlock) / 60).toFixed(1);
        return `<span class="badge" style="background:${c.color};color:#fff;margin:2px 4px 2px 0;">${escapeHTML(c.name)}: ${ch}h (${c.blocks}b)</span>`;
      }).join('');

      return `
        <tr>
          <td><b>${escapeHTML(parentName)}</b></td>
          <td><b>${parentHours} giờ</b> (${info.blocks} block Good)</td>
          <td>${childBadges}</td>
        </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Nhóm Cha</th>
            <th>Tổng Thời Gian Tích Lũy</th>
            <th>Chi Tiết Nhánh Con</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;
  }

  function renderCourses(st, stats) {
    const wrap = document.getElementById('step-courses-container');
    if (!wrap) return;

    const archivedCount = st.courses.filter((c) => c.archived).length;
    const lblArch = document.getElementById('lbl-archived-count');
    if (lblArch) lblArch.textContent = String(archivedCount);

    const showArchived = document.getElementById('chk-show-archived-courses').checked;
    const visibleCourses = st.courses.filter((c) => showArchived || !c.archived);

    if (!visibleCourses.length) {
      wrap.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);">Chưa có bộ giáo trình nào đang hiển thị. Bấm <b>➕ Thêm bộ giáo trình</b> để tạo lộ trình bài học.</div>`;
      return;
    }

    const minPerBlock = Number(st.netMinutesPerBlock || 25);
    const weeklyHours = stats.weeklyPaceHours > 0.2 ? stats.weeklyPaceHours : Number(st.weeklyTargetHours || 15);

    wrap.innerHTML = visibleCourses.map((c) => {
      const realIdx = st.courses.findIndex((x) => x.id === c.id);
      const phaseObj = st.phases.find((p) => p.id === c.phaseId);
      const totalLessons = c.lessons.length;
      const targetTotalRounds = totalLessons * Number(c.estRounds || 5);
      const doneRounds = c.lessons.reduce((sum, ls) => sum + Number(ls.rounds || 0), 0);
      const pct = targetTotalRounds > 0 ? Math.min(100, Math.round((doneRounds / targetTotalRounds) * 100)) : 0;

      // 4-column Course ETA calculation (Idea 3)
      const remainingRounds = Math.max(0, targetTotalRounds - doneRounds);
      const estHoursLeft = (remainingRounds * minPerBlock) / 60;
      const weeksLeft = estHoursLeft / Math.max(1, weeklyHours);
      const etaDate = EP_Core.addDaysISO(EP_Core.todayISO(), Math.ceil(weeksLeft * 7));

      const lessonPills = c.lessons.map((ls, lIdx) => {
        const isDone = ls.rounds >= c.estRounds;
        return `
          <div style="display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border-radius:6px;border:1px solid ${isDone ? 'var(--good-border)' : 'var(--border-color)'};background:${isDone ? 'var(--good-bg)' : 'var(--white)'};font-size:0.8rem;">
            <span style="font-weight:600;cursor:pointer;" data-ls-act="rename" data-cid="${c.id}" data-lidx="${lIdx}" title="Bấm để đổi tên bài">${escapeHTML(ls.title)}</span>
            <button type="button" class="crud-btn" style="padding:1px 5px;" data-ls-act="dec" data-cid="${c.id}" data-lidx="${lIdx}">-</button>
            <b>${ls.rounds}/${c.estRounds}</b>
            <button type="button" class="crud-btn" style="padding:1px 5px;" data-ls-act="inc" data-cid="${c.id}" data-lidx="${lIdx}">+</button>
            <button type="button" class="crud-btn del" style="padding:1px 4px;" data-ls-act="del" data-cid="${c.id}" data-lidx="${lIdx}" title="Xóa bài">×</button>
          </div>`;
      }).join('');

      return `
        <div class="card" style="margin-bottom:12px;border-left:5px solid ${c.archived ? 'var(--good-border)' : 'var(--navy)'};background:${c.archived ? '#F9FAFB' : '#FFFFFF'};">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
            <div>
              <span class="badge badge-navy">${escapeHTML(c.parent)}</span>
              ${phaseObj ? `<span class="badge badge-gold">${escapeHTML(phaseObj.code)}</span>` : ''}
              ${c.archived ? `<span class="badge badge-good">🏆 Đã chinh phục</span>` : ''}
              <b style="font-size:1.02rem;color:var(--navy);margin-left:6px;">${escapeHTML(c.name)}</b>
            </div>
            <div class="crud-actions">
              <button type="button" class="btn btn-outline btn-xs" data-cact="add-lesson" data-cid="${c.id}">➕ Thêm bài</button>
              <button type="button" class="btn btn-xs ${c.archived ? 'btn-subtle' : 'btn-good'}" data-cact="toggle-archive" data-cid="${c.id}">
                ${c.archived ? '↩️ Mở lại bộ' : '🏆 Đã chinh phục'}
              </button>
              <button type="button" class="crud-btn" data-cact="up" data-idx="${realIdx}" ${realIdx === 0 ? 'disabled' : ''}>⬆</button>
              <button type="button" class="crud-btn" data-cact="down" data-idx="${realIdx}" ${realIdx === st.courses.length - 1 ? 'disabled' : ''}>⬇</button>
              <button type="button" class="crud-btn" data-cact="edit" data-cid="${c.id}">✏️</button>
              <button type="button" class="crud-btn del" data-cact="del" data-cid="${c.id}">🗑️</button>
            </div>
          </div>

          <!-- 4-COLUMN COURSE ETA SUMMARY -->
          <div class="grid-4" style="margin-bottom:10px;background:var(--bg-subtle);padding:8px 10px;border-radius:6px;font-size:0.82rem;">
            <div><b>1. Số bài:</b> ${totalLessons} bài (${doneRounds}/${targetTotalRounds} vòng)</div>
            <div><b>2. Tiến độ:</b> ${pct}% hoàn thành</div>
            <div><b>3. Thời lượng còn:</b> ~${estHoursLeft.toFixed(1)} giờ</div>
            <div><b>4. Dự kiến xong:</b> ${remainingRounds === 0 ? '✅ Hoàn tất' : EP_Core.formatVNDate(etaDate)}</div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${lessonPills || '<span style="font-size:0.82rem;color:var(--text-muted);">Chưa có bài học nào. Bấm <b>➕ Thêm bài</b>.</span>'}
          </div>
        </div>`;
    }).join('');

    bindCourseEvents(wrap);
  }

  function bindCourseEvents(wrap) {
    wrap.querySelectorAll('[data-cact]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-cact');
        const cid = btn.getAttribute('data-cid');
        const idx = Number(btn.getAttribute('data-idx'));
        const cur = StepCore.getStepState();
        const crs = cur.courses.find((x) => x.id === cid);

        if (act === 'up' && idx > 0) {
          [cur.courses[idx - 1], cur.courses[idx]] = [cur.courses[idx], cur.courses[idx - 1]];
          StepCore.commitStepState(cur, 'Sắp xếp bộ giáo trình');
        } else if (act === 'down' && idx < cur.courses.length - 1) {
          [cur.courses[idx + 1], cur.courses[idx]] = [cur.courses[idx], cur.courses[idx + 1]];
          StepCore.commitStepState(cur, 'Sắp xếp bộ giáo trình');
        } else if (act === 'toggle-archive' && crs) {
          crs.archived = !crs.archived;
          StepCore.commitStepState(cur, crs.archived ? `Lưu trữ "${crs.name}"` : `Mở lại "${crs.name}"`);
        } else if (act === 'add-lesson' && crs) {
          const title = prompt('Nhập tên bài học mới:', `Lesson ${crs.lessons.length + 1}`);
          if (title && title.trim()) {
            crs.lessons.push({ id: 'ls_' + Date.now(), title: title.trim(), rounds: 0 });
            StepCore.commitStepState(cur, `Thêm bài "${title.trim()}"`);
          }
        } else if (act === 'edit' && crs) {
          openCourseModal(crs.id);
        } else if (act === 'del' && crs) {
          EP_Core.confirmAction(
            '🗑️ Xác Nhận Xóa Bộ Giáo Trình',
            `Xóa bộ giáo trình <b>${escapeHTML(crs.name)}</b>? (Lưu ý: Giờ học đã ghi trong lịch tuần vẫn được bảo toàn 100%).`,
            () => {
              cur.courses = cur.courses.filter((x) => x.id !== cid);
              StepCore.commitStepState(cur, `Xóa bộ "${crs.name}"`);
            },
            true
          );
        }
      };
    });

    wrap.querySelectorAll('[data-ls-act]').forEach((el) => {
      el.onclick = () => {
        const act = el.getAttribute('data-ls-act');
        const cid = el.getAttribute('data-cid');
        const lIdx = Number(el.getAttribute('data-lidx'));
        const cur = StepCore.getStepState();
        const crs = cur.courses.find((x) => x.id === cid);
        if (!crs || !crs.lessons[lIdx]) return;
        const ls = crs.lessons[lIdx];

        if (act === 'inc') {
          ls.rounds += 1;
          StepCore.commitStepState(cur, `+1 vòng "${ls.title}"`);
        } else if (act === 'dec' && ls.rounds > 0) {
          ls.rounds -= 1;
          StepCore.commitStepState(cur, `-1 vòng "${ls.title}"`);
        } else if (act === 'rename') {
          const next = prompt('Đổi tên bài học:', ls.title);
          if (next && next.trim()) {
            ls.title = next.trim();
            StepCore.commitStepState(cur, `Đổi tên bài "${ls.title}"`);
          }
        } else if (act === 'del') {
          EP_Core.confirmAction(
            '🗑️ Xóa Bài Học',
            `Xóa bài <b>${escapeHTML(ls.title)}</b> khỏi bộ ${escapeHTML(crs.name)}?`,
            () => {
              crs.lessons.splice(lIdx, 1);
              StepCore.commitStepState(cur, `Xóa bài "${ls.title}"`);
            },
            true
          );
        }
      };
    });
  }

  /* ========================================================================
     TAB 3: TIMELINE MILESTONES, 100H STAGE SPEED, HEATMAP & 200H EXAMS
     ======================================================================== */
  function renderTimelineAndHeatmap(st, stats) {
    const speedBox = document.getElementById('step-stage-speed-box');
    const listEl = document.getElementById('step-timeline-list');
    const heatBox = document.getElementById('step-heatmap-box');
    const examWrap = document.getElementById('step-exams-table-wrap');
    if (!speedBox || !listEl || !heatBox || !examWrap) return;

    const currentStage100 = Math.floor(stats.totalHours / 100) + 1;
    speedBox.innerHTML = `
      <div style="padding:10px 12px;background:var(--navy-tint);border-radius:8px;font-size:0.86rem;">
        <b>⚡ Chặng 100h hiện tại:</b> Chặng ${currentStage100} (${(currentStage100 - 1) * 100}h ➔ ${currentStage100 * 100}h) ·
        <b>Tốc độ bình quân:</b> ${stats.weeklyPaceHours.toFixed(1)}h/tuần
      </div>`;

    const milestones = [50, 100, 200, 300, 400, 500, 600, 800, 1000];
    listEl.innerHTML = milestones.map((m) => {
      const reached = stats.totalHours >= m;
      const isExam = m % 200 === 0;
      const rem = Math.max(0, m - stats.totalHours);
      const eta = stats.weeklyPaceHours > 0.1
        ? EP_Core.formatVNDate(EP_Core.addDaysISO(EP_Core.todayISO(), Math.ceil((rem / stats.weeklyPaceHours) * 7)))
        : '--/--/----';

      return `
        <div class="timeline-item ${reached ? 'reached' : ''}">
          <span class="timeline-dot"></span>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <b>Mốc ${m} giờ</b> ${isExam ? '<span class="badge badge-gold">🎓 Mốc Thi Đánh Giá 200h</span>' : ''}
            </div>
            <div>
              ${reached
                ? '<span class="badge badge-good">✅ Đã chinh phục</span>'
                : `<span class="badge badge-navy">Còn ${rem.toFixed(1)}h · Dự kiến ${eta}</span>`}
            </div>
          </div>
        </div>`;
    }).join('');

    // 14-week Heatmap (98 days ending today)
    const today = EP_Core.todayISO();
    const cells = [];
    for (let i = 97; i >= 0; i--) {
      const d = EP_Core.addDaysISO(today, -i);
      const g = stats.dailyGoodMap[d] || 0;
      let bg = '#E6E6E6';
      if (g >= 8) bg = '#002D62';
      else if (g >= 5) bg = '#1E56A0';
      else if (g >= 3) bg = '#4A89DC';
      else if (g >= 1) bg = '#93C5FD';
      cells.push(`<div class="heatmap-cell" style="background:${bg};" title="${EP_Core.formatVNDate(d)}: ${g} block Good"></div>`);
    }

    heatBox.innerHTML = `
      <div style="font-size:0.84rem;font-weight:700;color:var(--navy);margin-bottom:6px;">🔥 Mật độ thực học 98 ngày gần nhất (14 tuần):</div>
      <div style="display:grid;grid-template-columns:repeat(14, 14px);gap:4px;">${cells.join('')}</div>`;

    // Exams table
    if (!st.exams.length) {
      examWrap.innerHTML = `<div style="padding:14px;color:var(--text-muted);font-size:0.86rem;">Chưa có bản ghi điểm thi mốc 200h. Bấm <b>➕ Ghi điểm thi 200h</b> sau mỗi chặng 200 giờ.</div>`;
    } else {
      const rows = st.exams.map((ex, idx) => `
        <tr>
          <td><b>Mốc ${ex.milestone}h</b></td>
          <td>${EP_Core.formatVNDate(ex.date)}</td>
          <td><b>${escapeHTML(ex.score)}</b></td>
          <td>${escapeHTML(ex.note || '')}</td>
          <td>
            <button type="button" class="crud-btn del" data-ex-del="${idx}">🗑️</button>
          </td>
        </tr>`).join('');
      examWrap.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Mốc giờ</th><th>Ngày thi</th><th>Điểm số</th><th>Ghi chú</th><th>Xóa</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>`;
      examWrap.querySelectorAll('[data-ex-del]').forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.getAttribute('data-ex-del'));
          const cur = StepCore.getStepState();
          EP_Core.confirmAction('🗑️ Xóa Kết Quả Thi', 'Xóa bản ghi điểm thi này?', () => {
            cur.exams.splice(idx, 1);
            StepCore.commitStepState(cur, 'Xóa điểm thi 200h');
          }, true);
        };
      });
    }
  }

  /* ========================================================================
     TAB 4: SETTINGS (PROGRAMS CRUD, SLOTS CRUD, PARAMETERS)
     ======================================================================== */
  function renderSettingsTab(st) {
    document.getElementById('inp-set-start-date').value = EP_Core.formatVNDate(st.startDate);
    document.getElementById('inp-set-slot-min').value = st.slotMinutes;
    document.getElementById('inp-set-net-min').value = st.netMinutesPerBlock;
    document.getElementById('inp-set-weekly-target').value = st.weeklyTargetHours;
    document.getElementById('inp-set-low-pct').value = st.lowEnergyPercent;
    document.getElementById('sel-set-rest-day').value = String(st.fixedRestDay);

    // Programs CRUD
    const progWrap = document.getElementById('step-programs-crud-wrap');
    progWrap.innerHTML = `
      <table class="data-table">
        <thead><tr><th>Màu</th><th>Chương trình (Con)</th><th>Nhóm Cha</th><th>Thao tác</th></tr></thead>
        <tbody>
          ${st.programs.map((p, idx) => `
            <tr>
              <td><span style="display:inline-block;width:18px;height:18px;border-radius:4px;background:${p.color};"></span></td>
              <td><b>${escapeHTML(p.name)}</b></td>
              <td>${escapeHTML(p.parent || 'General')}</td>
              <td>
                <div class="crud-actions">
                  <button type="button" class="crud-btn" data-pact="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>⬆</button>
                  <button type="button" class="crud-btn" data-pact="down" data-idx="${idx}" ${idx === st.programs.length - 1 ? 'disabled' : ''}>⬇</button>
                  <button type="button" class="crud-btn" data-pact="edit" data-id="${p.id}">✏️</button>
                  <button type="button" class="crud-btn del" data-pact="del" data-id="${p.id}" ${st.programs.length <= 1 ? 'disabled' : ''}>🗑️</button>
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>`;

    progWrap.querySelectorAll('[data-pact]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-pact');
        const id = btn.getAttribute('data-id');
        const idx = Number(btn.getAttribute('data-idx'));
        const cur = StepCore.getStepState();

        if (act === 'up' && idx > 0) {
          [cur.programs[idx - 1], cur.programs[idx]] = [cur.programs[idx], cur.programs[idx - 1]];
          StepCore.commitStepState(cur, 'Sắp xếp chương trình');
        } else if (act === 'down' && idx < cur.programs.length - 1) {
          [cur.programs[idx + 1], cur.programs[idx]] = [cur.programs[idx], cur.programs[idx + 1]];
          StepCore.commitStepState(cur, 'Sắp xếp chương trình');
        } else if (act === 'edit') {
          openProgModal(id);
        } else if (act === 'del' && cur.programs.length > 1) {
          const p = cur.programs.find((x) => x.id === id);
          EP_Core.confirmAction('🗑️ Xóa Chương Trình', `Xóa chương trình <b>${escapeHTML(p.name)}</b>?`, () => {
            cur.programs = cur.programs.filter((x) => x.id !== id);
            StepCore.commitStepState(cur, `Xóa chương trình "${p.name}"`);
          }, true);
        }
      };
    });

    // Slots CRUD
    const slotWrap = document.getElementById('step-slots-crud-wrap');
    slotWrap.innerHTML = `
      <table class="data-table">
        <thead><tr><th>Tên Slot</th><th>Khung giờ</th><th>Mặc định</th><th>Thao tác</th></tr></thead>
        <tbody>
          ${st.slots.map((s, idx) => {
            const p = st.programs.find((x) => x.id === s.programId);
            return `
              <tr>
                <td><b>${escapeHTML(s.name)}</b></td>
                <td>${escapeHTML(s.time || '')}</td>
                <td>${p ? `<span class="badge" style="background:${p.color};color:#fff;">${escapeHTML(p.name)}</span>` : '-'}</td>
                <td>
                  <div class="crud-actions">
                    <button type="button" class="crud-btn" data-sact="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>⬆</button>
                    <button type="button" class="crud-btn" data-sact="down" data-idx="${idx}" ${idx === st.slots.length - 1 ? 'disabled' : ''}>⬇</button>
                    <button type="button" class="crud-btn" data-sact="edit" data-id="${s.id}">✏️</button>
                    <button type="button" class="crud-btn del" data-sact="del" data-id="${s.id}" ${st.slots.length <= 1 ? 'disabled' : ''}>🗑️</button>
                  </div>
                </td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>`;

    slotWrap.querySelectorAll('[data-sact]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-sact');
        const id = btn.getAttribute('data-id');
        const idx = Number(btn.getAttribute('data-idx'));
        const cur = StepCore.getStepState();

        if (act === 'up' && idx > 0) {
          [cur.slots[idx - 1], cur.slots[idx]] = [cur.slots[idx], cur.slots[idx - 1]];
          StepCore.commitStepState(cur, 'Sắp xếp Slot');
        } else if (act === 'down' && idx < cur.slots.length - 1) {
          [cur.slots[idx + 1], cur.slots[idx]] = [cur.slots[idx], cur.slots[idx + 1]];
          StepCore.commitStepState(cur, 'Sắp xếp Slot');
        } else if (act === 'edit') {
          openSlotModal(id);
        } else if (act === 'del' && cur.slots.length > 1) {
          const s = cur.slots.find((x) => x.id === id);
          EP_Core.confirmAction('🗑️ Xóa Slot', `Xóa <b>${escapeHTML(s.name)}</b> khỏi danh sách hàng ngày?`, () => {
            cur.slots = cur.slots.filter((x) => x.id !== id);
            StepCore.commitStepState(cur, `Xóa ${s.name}`);
          }, true);
        }
      };
    });
  }

  /* ========================================================================
     MODALS FOR PROGRAM, SLOT, COURSE
     ======================================================================== */
  function openProgModal(editId) {
    const st = StepCore.getStepState();
    const modal = document.getElementById('step-prog-modal');
    if (editId) {
      const p = st.programs.find((x) => x.id === editId);
      if (!p) return;
      document.getElementById('step-prog-modal-title').textContent = '✏️ Sửa Chương Trình Học';
      document.getElementById('hid-prog-id').value = p.id;
      document.getElementById('inp-prog-name').value = p.name;
      document.getElementById('inp-prog-parent').value = p.parent || '';
      document.getElementById('inp-prog-color').value = p.color || '#002D62';
    } else {
      document.getElementById('step-prog-modal-title').textContent = '➕ Thêm Chương Trình Học';
      document.getElementById('hid-prog-id').value = '';
      document.getElementById('inp-prog-name').value = '';
      document.getElementById('inp-prog-parent').value = 'Effortless English';
      document.getElementById('inp-prog-color').value = StepCore.suggestNextProgramColor(st);
    }
    modal.classList.add('open');
  }

  function openSlotModal(editId) {
    const st = StepCore.getStepState();
    const modal = document.getElementById('step-slot-modal');
    const sel = document.getElementById('sel-slot-prog');
    sel.innerHTML = st.programs.map((p) => `<option value="${p.id}">${escapeHTML(p.name)} (${escapeHTML(p.parent)})</option>`).join('');

    if (editId) {
      const s = st.slots.find((x) => x.id === editId);
      if (!s) return;
      document.getElementById('step-slot-modal-title').textContent = '✏️ Sửa Slot Hàng Ngày';
      document.getElementById('hid-slot-id').value = s.id;
      document.getElementById('inp-slot-name').value = s.name;
      document.getElementById('inp-slot-time').value = s.time || '';
      sel.value = s.programId || st.programs[0].id;
    } else {
      document.getElementById('step-slot-modal-title').textContent = '➕ Thêm Slot Hàng Ngày';
      document.getElementById('hid-slot-id').value = '';
      document.getElementById('inp-slot-name').value = `Slot ${st.slots.length + 1}`;
      document.getElementById('inp-slot-time').value = '';
    }
    modal.classList.add('open');
  }

  function openCourseModal(editId) {
    const st = StepCore.getStepState();
    const modal = document.getElementById('step-course-modal');
    const selPhase = document.getElementById('sel-course-phase');
    selPhase.innerHTML = st.phases.map((ph) => `<option value="${ph.id}">${escapeHTML(ph.code)} - ${escapeHTML(ph.title)}</option>`).join('');

    if (editId) {
      const c = st.courses.find((x) => x.id === editId);
      if (!c) return;
      document.getElementById('step-course-modal-title').textContent = '✏️ Sửa Bộ Giáo Trình';
      document.getElementById('hid-course-id').value = c.id;
      document.getElementById('inp-course-name').value = c.name;
      document.getElementById('inp-course-parent').value = c.parent || '';
      selPhase.value = c.phaseId;
      document.getElementById('inp-course-est-rounds').value = c.estRounds;
      document.getElementById('grp-course-init-lessons').style.display = 'none';
    } else {
      document.getElementById('step-course-modal-title').textContent = '➕ Thêm Bộ Giáo Trình Mới';
      document.getElementById('hid-course-id').value = '';
      document.getElementById('inp-course-name').value = '';
      document.getElementById('inp-course-parent').value = 'Effortless English';
      document.getElementById('inp-course-est-rounds').value = '5';
      document.getElementById('inp-course-lesson-count').value = '10';
      document.getElementById('grp-course-init-lessons').style.display = 'block';
    }
    modal.classList.add('open');
  }

  function renderExtraTabs() {
    const st = StepCore.getStepState();
    const stats = StepCore.computeGlobalStats(st);
    renderPhases(st, stats);
    renderHierarchySummary(st, stats);
    renderCourses(st, stats);
    renderTimelineAndHeatmap(st, stats);
    renderSettingsTab(st);
  }

  function initStepExtra() {
    initTabs();

    const inpStart = document.getElementById('inp-set-start-date');
    if (inpStart) inpStart.addEventListener('input', () => EP_Core.formatVNDateInputMask(inpStart));

    document.getElementById('btn-save-step-params').onclick = () => {
      const st = StepCore.getStepState();
      const parsedStart = EP_Core.parseVNDateToISO(document.getElementById('inp-set-start-date').value);
      if (!parsedStart) {
        EP_Core.showToast('Ngày bắt đầu phải đúng định dạng DD/MM/YYYY.');
        return;
      }
      st.startDate = parsedStart;
      st.slotMinutes = Math.max(5, Number(document.getElementById('inp-set-slot-min').value || 30));
      st.netMinutesPerBlock = Math.max(5, Number(document.getElementById('inp-set-net-min').value || 25));
      st.weeklyTargetHours = Math.max(1, Number(document.getElementById('inp-set-weekly-target').value || 15));
      st.lowEnergyPercent = Math.max(20, Math.min(90, Number(document.getElementById('inp-set-low-pct').value || 60)));
      st.fixedRestDay = Number(document.getElementById('sel-set-rest-day').value);

      StepCore.commitStepState(st, 'Cập nhật tham số Step Tracker');
      EP_Core.showToast('💾 Đã lưu cấu hình chung & ngày nghỉ cố định!');
    };

    // Program Modal
    document.getElementById('btn-open-prog-modal').onclick = () => openProgModal(null);
    document.getElementById('btn-close-prog-modal').onclick = () => document.getElementById('step-prog-modal').classList.remove('open');
    document.getElementById('btn-cancel-prog-modal').onclick = () => document.getElementById('step-prog-modal').classList.remove('open');
    document.getElementById('btn-suggest-prog-color').onclick = () => {
      const st = StepCore.getStepState();
      const randHex = '#' + Math.floor(Math.random() * 0x888888 + 0x112233).toString(16).padStart(6, '0');
      document.getElementById('inp-prog-color').value = randHex || StepCore.suggestNextProgramColor(st);
    };
    document.getElementById('btn-save-prog-modal').onclick = () => {
      const name = document.getElementById('inp-prog-name').value.trim();
      if (!name) return;
      const parent = document.getElementById('inp-prog-parent').value.trim() || 'General';
      const color = document.getElementById('inp-prog-color').value || '#002D62';
      const editId = document.getElementById('hid-prog-id').value;
      const st = StepCore.getStepState();

      if (editId) {
        const p = st.programs.find((x) => x.id === editId);
        if (p) { p.name = name; p.parent = parent; p.color = color; }
        StepCore.commitStepState(st, `Sửa chương trình "${name}"`);
      } else {
        st.programs.push({ id: 'prog_' + Date.now(), name, parent, color });
        StepCore.commitStepState(st, `Thêm chương trình "${name}"`);
      }
      document.getElementById('step-prog-modal').classList.remove('open');
    };

    // Slot Modal
    document.getElementById('btn-open-slot-modal').onclick = () => openSlotModal(null);
    document.getElementById('btn-close-slot-modal').onclick = () => document.getElementById('step-slot-modal').classList.remove('open');
    document.getElementById('btn-cancel-slot-modal').onclick = () => document.getElementById('step-slot-modal').classList.remove('open');
    document.getElementById('btn-save-slot-modal').onclick = () => {
      const name = document.getElementById('inp-slot-name').value.trim();
      if (!name) return;
      const time = document.getElementById('inp-slot-time').value.trim();
      const programId = document.getElementById('sel-slot-prog').value;
      const editId = document.getElementById('hid-slot-id').value;
      const st = StepCore.getStepState();

      if (editId) {
        const s = st.slots.find((x) => x.id === editId);
        if (s) { s.name = name; s.time = time; s.programId = programId; }
        StepCore.commitStepState(st, `Sửa ${name}`);
      } else {
        st.slots.push({ id: 'slot_' + Date.now(), name, time, programId });
        StepCore.commitStepState(st, `Thêm ${name}`);
      }
      document.getElementById('step-slot-modal').classList.remove('open');
    };

    // Course Modal
    document.getElementById('btn-open-course-modal').onclick = () => openCourseModal(null);
    document.getElementById('btn-close-course-modal').onclick = () => document.getElementById('step-course-modal').classList.remove('open');
    document.getElementById('btn-cancel-course-modal').onclick = () => document.getElementById('step-course-modal').classList.remove('open');
    document.getElementById('btn-save-course-modal').onclick = () => {
      const name = document.getElementById('inp-course-name').value.trim();
      if (!name) return;
      const parent = document.getElementById('inp-course-parent').value.trim() || 'General';
      const phaseId = document.getElementById('sel-course-phase').value;
      const estRounds = Math.max(1, Number(document.getElementById('inp-course-est-rounds').value || 5));
      const editId = document.getElementById('hid-course-id').value;
      const st = StepCore.getStepState();

      if (editId) {
        const c = st.courses.find((x) => x.id === editId);
        if (c) { c.name = name; c.parent = parent; c.phaseId = phaseId; c.estRounds = estRounds; }
        StepCore.commitStepState(curStateWith(st), `Sửa bộ "${name}"`);
      } else {
        const count = Math.max(0, Math.min(200, Number(document.getElementById('inp-course-lesson-count').value || 0)));
        const lessons = [];
        for (let i = 1; i <= count; i++) {
          lessons.push({ id: `ls_${Date.now()}_${i}`, title: `Lesson ${String(i).padStart(2, '0')}`, rounds: 0 });
        }
        st.courses.push({
          id: 'crs_' + Date.now(),
          name,
          parent,
          phaseId,
          estRounds,
          archived: false,
          lessons
        });
        StepCore.commitStepState(st, `Thêm bộ "${name}"`);
      }
      document.getElementById('step-course-modal').classList.remove('open');
    };

    function curStateWith(x) { return x; }

    document.getElementById('chk-show-archived-courses').onchange = renderExtraTabs;

    document.getElementById('btn-add-phase').onclick = () => {
      const st = StepCore.getStepState();
      const nextNum = st.phases.length + 1;
      const title = prompt(`Tên Giai đoạn GD${nextNum}:`, `Giai đoạn ${nextNum}`);
      if (!title || !title.trim()) return;
      const lastTarget = st.phases.length ? Number(st.phases[st.phases.length - 1].targetHours || 200) : 0;
      st.phases.push({
        id: 'gd_' + Date.now(),
        code: `GD${nextNum}`,
        title: title.trim(),
        targetHours: lastTarget + 200,
        note: ''
      });
      StepCore.commitStepState(st, `Thêm giai đoạn GD${nextNum}`);
    };

    document.getElementById('btn-add-exam').onclick = () => {
      const milestone = Number(prompt('Mốc giờ thi đánh giá (ví dụ: 200, 400, 600):', '200') || 200);
      const score = prompt('Kết quả / Điểm số đạt được (ví dụ: TOEIC 550 / Nghe hiểu 85%):', '');
      if (!score || !score.trim()) return;
      const note = prompt('Nhận xét / Bài học rút ra:', '') || '';
      const st = StepCore.getStepState();
      st.exams.push({
        milestone,
        date: EP_Core.todayISO(),
        score: score.trim(),
        note: note.trim()
      });
      StepCore.commitStepState(st, `Ghi điểm thi mốc ${milestone}h`);
    };

    // Undo & Reset buttons on Header
    document.getElementById('btn-step-undo').onclick = () => {
      const label = StepCore.undoStep();
      if (label) EP_Core.showToast(`↩️ Đã hoàn tác: ${label}`);
    };

    document.getElementById('btn-step-reset').onclick = () => {
      EP_Core.confirmAction(
        '⚠️ Xác Nhận Làm Trắng Dữ Liệu Step Tracker',
        'Toàn bộ lịch học tuần, giáo trình và điểm thi sẽ về mặc định trống. Bạn vẫn có thể bấm Hoàn tác ngay sau đó nếu đổi ý.',
        () => {
          StepCore.commitStepState(StepCore.createDefaultStepState(), 'Làm trắng dữ liệu Step Tracker');
          EP_Core.showToast('🗑️ Đã làm trắng dữ liệu Step Tracker.');
        },
        true
      );
    };

    window.addEventListener('ep-step-updated', renderExtraTabs);
    window.addEventListener('ep-db-updated', renderExtraTabs);
    renderExtraTabs();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStepExtra);
  } else {
    initStepExtra();
  }
})();
