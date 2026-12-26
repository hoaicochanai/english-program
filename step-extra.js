(function () {
  'use strict';

  const C = window.EP_Core;
  const SC = window.EP_StepCore;
  if (!C || !SC) return;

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

  /* ========================================================================
     TAB 2: CURRICULUM HOURS BREAKDOWN + SEQUENTIAL STAGES & AUTO-LOCK
     ======================================================================== */
  function renderTab2() {
    const db = SC.ensureStepState();
    const step = db.step;
    const lang = C.getLang();

    // 2A. Curriculum Hours & Actual Study Days Table
    const statsTbody = document.getElementById('step-curriculum-stats-tbody');
    if (statsTbody) {
      const breakdown = SC.computeCurriculumBreakdown(step);
      statsTbody.innerHTML = (step.programs || []).map(p => {
        const parent = (step.programParents || []).find(g => g.id === p.parentId);
        const st = breakdown[p.id] || { hours: 0, days: new Set(), goodSlots: 0 };
        const dayCount = st.days ? st.days.size : 0;
        return `
          <tr>
            <td style="font-weight:700;color:var(--navy);">${parent ? parent.name : '—'}</td>
            <td>
              <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${p.color || '#002D62'};margin-right:6px;"></span>
              <span style="font-weight:700;">${p.name}</span>
            </td>
            <td style="font-weight:800;color:var(--good);">${st.hours.toFixed(1)} ${lang === 'en' ? 'hrs' : 'giờ'}</td>
            <td>${dayCount} ${lang === 'en' ? 'days' : 'ngày'}</td>
            <td><span class="badge badge-navy">${st.goodSlots} Slot</span></td>
          </tr>`;
      }).join('');
    }

    // 2B. Sequential Curriculum Stages
    const container = document.getElementById('step-stages-container');
    if (!container) return;

    if (!step.stages.length) {
      container.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);font-weight:600;">
        ${lang === 'en'
          ? 'No curriculum stages yet. Click "+ Add stage" to create your sequential study roadmap.'
          : 'Chưa có giai đoạn giáo trình nào. Bấm "➕ Thêm giai đoạn" để tạo lộ trình nối tiếp (VD: Effortless English → Original → Session 01..30).'}
      </div>`;
      return;
    }

    let previousCompleted = true;
    container.innerHTML = step.stages.map((st, idx) => {
      const totalLessons = (st.lessons || []).length;
      const doneLessons = (st.lessons || []).filter(l => l.done).length;
      const isStageDone = totalLessons > 0 && doneLessons === totalLessons;
      const isUnlocked = idx === 0 || previousCompleted;
      previousCompleted = isStageDone;

      const prog = (step.programs || []).find(p => p.id === st.programId);
      const badgeColor = prog && prog.color ? prog.color : '#002D62';

      const lessonsHTML = (st.lessons || []).map((ls, lIdx) => {
        const locked = Boolean(ls.done);
        return `
          <label style="display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border-radius:5px;border:1px solid ${locked ? '#A7F3D0' : 'var(--border)'};background:${locked ? '#EAFBF0' : '#fff'};font-size:0.8rem;cursor:${isUnlocked ? 'pointer' : 'not-allowed'};">
            <input type="checkbox" data-stage-idx="${idx}" data-lesson-idx="${lIdx}" ${locked ? 'checked' : ''} ${!isUnlocked ? 'disabled' : ''} />
            <span style="font-weight:600;color:${locked ? 'var(--good)' : '#1A1A1A'};">${ls.title}</span>
            ${locked ? '<span title="Locked">🔒</span>' : ''}
          </label>`;
      }).join('');

      return `
        <div style="border:1px solid var(--border);border-left:5px solid ${badgeColor};border-radius:8px;padding:12px;margin-bottom:12px;background:${isUnlocked ? '#fff' : '#F8FAFC'};opacity:${isUnlocked ? '1' : '0.72'};">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="block-tag">${lang === 'en' ? `Stage ${idx + 1}` : `Giai đoạn ${idx + 1}`}</span>
              <strong style="color:var(--navy);font-size:1rem;">${getProgramFullName(step, st.programId)}</strong>
              <span class="badge ${isStageDone ? 'badge-good' : (isUnlocked ? 'badge-warn' : 'badge-navy')}">
                ${isStageDone
                  ? (lang === 'en' ? '✅ Completed' : '✅ Hoàn thành')
                  : (isUnlocked
                    ? (lang === 'en' ? `In Progress (${doneLessons}/${totalLessons})` : `Đang học (${doneLessons}/${totalLessons})`)
                    : (lang === 'en' ? '🔒 Waiting for Previous Stage' : '🔒 Chờ hoàn thành giai đoạn trước'))}
              </span>
            </div>
            <button type="button" class="btn btn-xs btn-danger" data-del-stage="${idx}">✖</button>
          </div>
          ${st.goal ? `<div style="font-size:0.85rem;color:var(--text-muted);margin-bottom:8px;">🎯 ${st.goal}</div>` : ''}
          <div style="display:flex;flex-wrap:wrap;gap:6px;">${lessonsHTML}</div>
        </div>`;
    }).join('');

    container.querySelectorAll('[data-stage-idx]').forEach(chk => {
      chk.onchange = () => {
        const sIdx = Number(chk.getAttribute('data-stage-idx'));
        const lIdx = Number(chk.getAttribute('data-lesson-idx'));
        const cur = SC.ensureStepState();
        const lesson = cur.step.stages[sIdx] && cur.step.stages[sIdx].lessons[lIdx];
        if (!lesson) return;

        if (chk.checked) {
          lesson.done = true;
          C.saveMasterDB(cur);
          renderTab2();
        } else {
          chk.checked = true;
          C.confirmAction(
            lang === 'en' ? '🔓 Unlock Completed Lesson?' : '🔓 Mở Khóa Bài Học Đã Hoàn Thành?',
            lang === 'en'
              ? `Lesson <b>${lesson.title}</b> is locked because it was marked completed. Unlock it?`
              : `Bài học <b>${lesson.title}</b> đã tự động khóa sau khi hoàn thành để tránh bấm nhầm. Bạn có chắc muốn mở khóa không?`,
            () => {
              const latest = SC.ensureStepState();
              if (latest.step.stages[sIdx] && latest.step.stages[sIdx].lessons[lIdx]) {
                latest.step.stages[sIdx].lessons[lIdx].done = false;
                C.saveMasterDB(latest);
                renderTab2();
              }
            },
            false
          );
        }
      };
    });

    container.querySelectorAll('[data-del-stage]').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-del-stage'));
        const cur = SC.ensureStepState();
        cur.step.stages.splice(idx, 1);
        C.saveMasterDB(cur);
        renderTab2();
      };
    });
  }

  /* ========================================================================
     TAB 3: 200-HOUR EXAM MILESTONE LOG
     ======================================================================== */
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
        <td style="font-weight:600;">${ex.type || '—'}</td>
        <td><span class="badge badge-good">${ex.score || '—'}</span></td>
        <td>${ex.note || ''}</td>
        <td><button type="button" class="btn btn-xs btn-danger" data-del-exam="${idx}">✖</button></td>
      </tr>`).join('');

    tbody.querySelectorAll('[data-del-exam]').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-del-exam'));
        const cur = SC.ensureStepState();
        cur.step.exams.splice(idx, 1);
        C.saveMasterDB(cur);
        renderExams();
      };
    });
  }

  /* ========================================================================
     TAB 4: FLEXIBLE SLOTS (WHERE + SLOT + ON/OFF) & MAJOR -> CURRICULA
     ======================================================================== */
  function renderSettings() {
    const db = SC.ensureStepState();
    const step = db.step;

    const startInp = document.getElementById('step-cfg-start-date');
    const minsInp = document.getElementById('step-cfg-slot-mins');
    const targetInp = document.getElementById('step-cfg-weekly-target');
    if (startInp) startInp.value = C.formatVNDate(step.startDate);
    if (minsInp) minsInp.value = step.slotMinutes || 25;
    if (targetInp) targetInp.value = step.weeklyTargetHours || 15;

    // 1. Flexible Slots Table (NO slot multiplier, NO fixed clock hours)
    const slotsTbody = document.getElementById('step-slots-tbody');
    if (slotsTbody) {
      slotsTbody.innerHTML = step.slots.map((sl, idx) => `
        <tr>
          <td style="font-weight:700;color:var(--text-muted);">${idx + 1}</td>
          <td><input type="text" class="form-input" data-slot-field="where" data-slot-idx="${idx}" value="${sl.where || ''}" /></td>
          <td><input type="text" class="form-input" data-slot-field="name" data-slot-idx="${idx}" value="${sl.name || ''}" /></td>
          <td><input type="color" data-slot-field="color" data-slot-idx="${idx}" value="${sl.color || '#002D62'}" style="width:42px;height:32px;border:1px solid var(--border);border-radius:5px;cursor:pointer;" /></td>
          <td>
            <label style="display:inline-flex;align-items:center;gap:5px;font-weight:700;color:var(--navy);cursor:pointer;">
              <input type="checkbox" data-slot-active="${idx}" ${sl.active !== false ? 'checked' : ''} />
              <span>${sl.active !== false ? 'On' : 'Off'}</span>
            </label>
          </td>
          <td>
            ${step.slots.length > 1 ? `<button type="button" class="btn btn-xs btn-danger" data-del-slot="${idx}">✖</button>` : ''}
          </td>
        </tr>`).join('');

      slotsTbody.querySelectorAll('[data-slot-field]').forEach(inp => {
        inp.onchange = () => {
          const idx = Number(inp.getAttribute('data-slot-idx'));
          const field = inp.getAttribute('data-slot-field');
          const cur = SC.ensureStepState();
          if (!cur.step.slots[idx]) return;
          cur.step.slots[idx][field] = inp.value;
          C.saveMasterDB(cur);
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
          cur.step.slots.splice(idx, 1);
          C.saveMasterDB(cur);
          renderSettings();
          window.dispatchEvent(new Event('ep-step-refresh'));
        };
      });
    }

    // 2. Major Program -> Curricula Tree (Direct Edit + Non-Duplicate Color)
    const pSel = document.getElementById('step-child-pgroup-select');
    if (pSel) {
      pSel.innerHTML = step.programParents.map(g => `<option value="${g.id}">${g.name}</option>`).join('');
    }
    const colorInp = document.getElementById('step-new-pchild-color');
    if (colorInp) {
      colorInp.value = SC.getNextUnusedColor(step);
    }

    const treeEl = document.getElementById('step-program-groups-tree');
    if (treeEl) {
      treeEl.innerHTML = step.programParents.map(g => {
        const children = step.programs.filter(p => p.parentId === g.id);
        return `
          <div style="border:1px solid var(--border-light);border-radius:6px;padding:10px;margin-bottom:10px;background:#FAFCFF;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
              <input type="text" class="form-input" data-edit-pgroup="${g.id}" value="${g.name}" style="font-weight:700;color:var(--navy);max-width:340px;" />
              ${step.programParents.length > 1 ? `<button type="button" class="btn btn-xs btn-danger" data-del-pgroup="${g.id}">✖</button>` : ''}
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;padding-left:14px;">
              ${children.map(c => `
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <input type="color" data-edit-pchild-color="${c.id}" value="${c.color || '#002D62'}" style="width:36px;height:30px;border:1px solid var(--border);border-radius:4px;cursor:pointer;" />
                  <input type="text" class="form-input" data-edit-pchild-name="${c.id}" value="${c.name}" style="max-width:300px;" />
                  ${step.programs.length > 1 ? `<button type="button" class="btn btn-xs btn-subtle" data-del-pchild="${c.id}">✖</button>` : ''}
                </div>`).join('')}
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

      treeEl.querySelectorAll('[data-edit-pchild-name]').forEach(inp => {
        inp.onchange = () => {
          const id = inp.getAttribute('data-edit-pchild-name');
          const cur = SC.ensureStepState();
          const p = cur.step.programs.find(x => x.id === id);
          if (p && inp.value.trim()) {
            p.name = inp.value.trim();
            C.saveMasterDB(cur);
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
            window.dispatchEvent(new Event('ep-step-refresh'));
          }
        };
      });

      treeEl.querySelectorAll('[data-del-pgroup]').forEach(btn => {
        btn.onclick = () => {
          const id = btn.getAttribute('data-del-pgroup');
          const cur = SC.ensureStepState();
          if (cur.step.programParents.length <= 1) return;
          cur.step.programParents = cur.step.programParents.filter(x => x.id !== id);
          cur.step.programs = cur.step.programs.filter(x => x.parentId !== id);
          if (!cur.step.programs.length) {
            cur.step.programs.push({ id: SC.uid('pc'), parentId: cur.step.programParents[0].id, name: 'Original', color: '#002D62' });
          }
          C.saveMasterDB(cur);
          renderSettings();
          window.dispatchEvent(new Event('ep-step-refresh'));
        };
      });

      treeEl.querySelectorAll('[data-del-pchild]').forEach(btn => {
        btn.onclick = () => {
          const id = btn.getAttribute('data-del-pchild');
          const cur = SC.ensureStepState();
          if (cur.step.programs.length <= 1) return;
          cur.step.programs = cur.step.programs.filter(x => x.id !== id);
          C.saveMasterDB(cur);
          renderSettings();
          window.dispatchEvent(new Event('ep-step-refresh'));
        };
      });
    }
  }

  function bindExtraEvents() {
    document.querySelectorAll('[data-step-tab]').forEach(btn => {
      btn.onclick = () => switchTab(btn.getAttribute('data-step-tab'));
    });

    const guideModal = document.getElementById('modal-step-guide');
    const openG = document.getElementById('btn-step-guide');
    if (openG && guideModal) openG.onclick = () => guideModal.classList.add('open');
    const closeX = document.getElementById('btn-close-step-guide-x');
    const closeOk = document.getElementById('btn-close-step-guide-ok');
    if (closeX) closeX.onclick = () => guideModal.classList.remove('open');
    if (closeOk) closeOk.onclick = () => guideModal.classList.remove('open');

    // Add Stage Modal
    const stageModal = document.getElementById('modal-step-add-stage');
    const openStageBtn = document.getElementById('btn-step-open-add-stage');
    if (openStageBtn && stageModal) {
      openStageBtn.onclick = () => {
        const db = SC.ensureStepState();
        const progSel = document.getElementById('step-stage-program');
        if (progSel) {
          progSel.innerHTML = db.step.programs.map(p =>
            `<option value="${p.id}">${getProgramFullName(db.step, p.id)}</option>`
          ).join('');
        }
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
        const goal = document.getElementById('step-stage-goal').value.trim();
        const prefix = document.getElementById('step-stage-prefix').value.trim() || 'Session';
        const count = Math.max(1, Math.min(200, Number(document.getElementById('step-stage-count').value || 30)));

        const lessons = [];
        for (let i = 1; i <= count; i++) {
          lessons.push({ title: `${prefix} ${String(i).padStart(2, '0')}`, done: false });
        }

        const db = SC.ensureStepState();
        db.step.stages.push({
          id: SC.uid('stage'),
          programId: progId,
          goal,
          lessons
        });
        C.saveMasterDB(db);
        stageModal.classList.remove('open');
        renderTab2();
        C.showToast(C.getLang() === 'en' ? `Created stage with ${count} lessons!` : `Đã tạo giai đoạn mới gồm ${count} bài học!`);
      };
    }

    // Add 200h Exam Log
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

    // Save General Settings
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

    // Add Slot
    const addSlotBtn = document.getElementById('btn-step-add-slot');
    if (addSlotBtn) {
      addSlotBtn.onclick = () => {
        const db = SC.ensureStepState();
        const n = db.step.slots.length + 1;
        db.step.slots.push({
          id: SC.uid('slot'),
          where: 'Home',
          name: `Slot ${n}`,
          color: '#002D62',
          active: true
        });
        C.saveMasterDB(db);
        renderSettings();
        window.dispatchEvent(new Event('ep-step-refresh'));
      };
    }

    // Add Major Program & Child Curriculum
    const addPgBtn = document.getElementById('btn-step-add-pgroup');
    if (addPgBtn) {
      addPgBtn.onclick = () => {
        const inp = document.getElementById('step-new-pgroup-name');
        const name = inp.value.trim();
        if (!name) return;
        const db = SC.ensureStepState();
        db.step.programParents.push({ id: SC.uid('pg'), name });
        inp.value = '';
        C.saveMasterDB(db);
        renderSettings();
        window.dispatchEvent(new Event('ep-step-refresh'));
      };
    }

    const addPcBtn = document.getElementById('btn-step-add-pchild');
    if (addPcBtn) {
      addPcBtn.onclick = () => {
        const parentId = document.getElementById('step-child-pgroup-select').value;
        const inp = document.getElementById('step-new-pchild-name');
        const color = document.getElementById('step-new-pchild-color').value || '#002D62';
        const name = inp.value.trim();
        if (!name || !parentId) return;
        const db = SC.ensureStepState();
        db.step.programs.push({ id: SC.uid('pc'), parentId, name, color });
        inp.value = '';
        C.saveMasterDB(db);
        renderSettings();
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
