(function () {
  'use strict';

  const C = window.EP_Core;
  if (!C) return;

  function uid(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function ensureReviewState() {
    const db = C.getMasterDB();
    if (!db.review || typeof db.review !== 'object') {
      const pId = uid('parent');
      const dId = uid('deck');
      db.review = {
        parents: [{ id: pId, name: 'Effortless English' }],
        decks: [{ id: dId, parentId: pId, name: 'Flow English' }],
        activeDeckIds: [dId],
        lastSelectedDeckId: dId,
        items: [],
        settings: {
          dailyQuota: 5,
          targetCycles: 5,
          baseDays: 1,
          enforceQuota: true
        }
      };
      C.saveMasterDB(db, true);
    }
    const r = db.review;
    if (!Array.isArray(r.parents) || !r.parents.length) {
      r.parents = [{ id: uid('parent'), name: 'General Curricula' }];
    }
    if (!Array.isArray(r.decks) || !r.decks.length) {
      r.decks = [{ id: uid('deck'), parentId: r.parents[0].id, name: 'Default Deck' }];
    }
    if (!Array.isArray(r.activeDeckIds)) {
      r.activeDeckIds = r.decks.map(d => d.id);
    }
    if (!r.lastSelectedDeckId || !r.decks.some(d => d.id === r.lastSelectedDeckId)) {
      r.lastSelectedDeckId = r.decks[0].id;
    }
    if (!Array.isArray(r.items)) r.items = [];
    if (!r.settings) r.settings = { dailyQuota: 5, targetCycles: 5, baseDays: 1, enforceQuota: true };
    return db;
  }

  function getDeckDisplayName(r, deckId) {
    const d = r.decks.find(x => x.id === deckId);
    if (!d) return 'Unknown';
    const p = r.parents.find(x => x.id === d.parentId);
    return p ? `${p.name} › ${d.name}` : d.name;
  }

  function switchTab(tabName) {
    document.querySelectorAll('[data-rev-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-rev-tab') === tabName);
    });
    document.querySelectorAll('.tab-pane').forEach(pane => {
      pane.classList.toggle('active', pane.id === `rev-pane-${tabName}`);
    });
  }

  function renderAll() {
    const db = ensureReviewState();
    const r = db.review;
    const lang = C.getLang();
    const today = C.todayISO();

    // 1. KPI Pulse
    const activeSet = new Set(r.activeDeckIds);
    const allDue = r.items.filter(it => !it.completed && activeSet.has(it.deckId) && (!it.nextReview || it.nextReview <= today));
    const masteredCount = r.items.filter(it => it.completed).length;

    const kpiDue = document.getElementById('rev-kpi-due');
    const kpiQuota = document.getElementById('rev-kpi-quota');
    const kpiMastered = document.getElementById('rev-kpi-mastered');

    if (kpiDue) kpiDue.textContent = lang === 'en' ? `${allDue.length} due` : `${allDue.length} bài`;
    if (kpiQuota) {
      kpiQuota.textContent = lang === 'en'
        ? `${r.settings.dailyQuota}/day • ${r.settings.targetCycles} cycles`
        : `${r.settings.dailyQuota} bài/ngày • ${r.settings.targetCycles} vòng`;
    }
    if (kpiMastered) {
      kpiMastered.textContent = lang === 'en'
        ? `${masteredCount} / ${r.items.length} mastered`
        : `${masteredCount} / ${r.items.length} bài`;
    }

    // 2. Active Parallel Decks Selector
    const activeBar = document.getElementById('rev-active-decks-bar');
    if (activeBar) {
      activeBar.innerHTML = r.decks.map(d => {
        const checked = activeSet.has(d.id);
        const label = getDeckDisplayName(r, d.id);
        const dueForDeck = r.items.filter(it => !it.completed && it.deckId === d.id && (!it.nextReview || it.nextReview <= today)).length;
        return `
          <label style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:6px;border:1px solid ${checked ? 'var(--navy)' : 'var(--border)'};background:${checked ? 'var(--navy-tint)' : '#fff'};cursor:pointer;font-size:0.84rem;font-weight:600;color:var(--navy);">
            <input type="checkbox" data-toggle-deck="${d.id}" ${checked ? 'checked' : ''} />
            <span>${label}</span>
            <span class="badge ${dueForDeck > 0 ? 'badge-warn' : 'badge-navy'}">${dueForDeck}</span>
          </label>`;
      }).join('');

      activeBar.querySelectorAll('[data-toggle-deck]').forEach(chk => {
        chk.onchange = () => {
          const id = chk.getAttribute('data-toggle-deck');
          const cur = ensureReviewState();
          const set = new Set(cur.review.activeDeckIds);
          if (chk.checked) set.add(id);
          else set.delete(id);
          cur.review.activeDeckIds = Array.from(set);
          C.saveMasterDB(cur);
          renderAll();
        };
      });
    }

    // 3. Due Queue
    const enforceChk = document.getElementById('chk-rev-enforce-quota');
    if (enforceChk) enforceChk.checked = r.settings.enforceQuota !== false;

    const queueContainer = document.getElementById('rev-due-list-container');
    if (queueContainer) {
      allDue.sort((a, b) => (a.nextReview || '').localeCompare(b.nextReview || ''));
      const displayList = (r.settings.enforceQuota !== false)
        ? allDue.slice(0, Number(r.settings.dailyQuota || 5))
        : allDue;

      if (!displayList.length) {
        queueContainer.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);font-weight:600;">
          ${lang === 'en' ? '🎉 No due lessons in selected curricula today!' : '🎉 Hôm nay bạn đã hoàn thành hết các bài đến hạn trong nhóm giáo trình đang chọn!'}
        </div>`;
      } else {
        queueContainer.innerHTML = displayList.map(it => {
          const deckLabel = getDeckDisplayName(r, it.deckId);
          const cyc = Number(it.reps || 0);
          const target = Number(r.settings.targetCycles || 5);
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--border-light);border-left:4px solid var(--navy);border-radius:6px;margin-bottom:8px;background:#fff;">
              <div style="flex:1;min-width:220px;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px;">
                  <span class="badge badge-navy">${deckLabel}</span>
                  <span class="badge badge-warn">${lang === 'en' ? `Cycle ${cyc}/${target}` : `Vòng ${cyc}/${target}`}</span>
                  <span style="font-size:0.78rem;color:var(--text-muted);">${lang === 'en' ? 'Due:' : 'Hạn:'} ${C.formatVNDate(it.nextReview || today)}</span>
                </div>
                <div style="font-weight:700;font-size:0.96rem;color:#1A1A1A;">${it.title}</div>
                ${it.note ? `<div style="font-size:0.82rem;color:var(--text-muted);margin-top:2px;">📝 ${it.note}</div>` : ''}
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-xs btn-danger" data-grade-id="${it.id}" data-grade="hard">
                  ${lang === 'en' ? 'Hard (1d)' : 'Khó (1 ngày)'}
                </button>
                <button type="button" class="btn btn-xs btn-outline" data-grade-id="${it.id}" data-grade="good">
                  ${lang === 'en' ? 'Good' : 'Vừa (Đúng lịch)'}
                </button>
                <button type="button" class="btn btn-xs" data-grade-id="${it.id}" data-grade="easy">
                  ${lang === 'en' ? 'Easy' : 'Dễ (Giãn xa)'}
                </button>
              </div>
            </div>`;
        }).join('');

        queueContainer.querySelectorAll('[data-grade-id]').forEach(btn => {
          btn.onclick = () => gradeItem(btn.getAttribute('data-grade-id'), btn.getAttribute('data-grade'));
        });
      }
    }

    // 4. Add Form Selectors & Hierarchy Tree
    const addDeckSel = document.getElementById('rev-add-deck');
    if (addDeckSel) {
      addDeckSel.innerHTML = r.decks.map(d =>
        `<option value="${d.id}" ${d.id === r.lastSelectedDeckId ? 'selected' : ''}>${getDeckDisplayName(r, d.id)}</option>`
      ).join('');
      addDeckSel.onchange = () => {
        const cur = ensureReviewState();
        cur.review.lastSelectedDeckId = addDeckSel.value;
        C.saveMasterDB(cur, true);
      };
    }

    const addDateInp = document.getElementById('rev-add-date');
    if (addDateInp && !addDateInp.value) {
      addDateInp.value = C.formatVNDate(today);
    }

    const parentSel = document.getElementById('rev-child-parent-select');
    if (parentSel) {
      parentSel.innerHTML = r.parents.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
    }

    const treeEl = document.getElementById('rev-hierarchy-tree');
    if (treeEl) {
      treeEl.innerHTML = r.parents.map(p => {
        const children = r.decks.filter(d => d.parentId === p.id);
        return `
          <div style="border:1px solid var(--border-light);border-radius:6px;padding:8px 10px;margin-bottom:8px;background:#FAFCFF;">
            <div style="display:flex;align-items:center;justify-content:space-between;font-weight:700;color:var(--navy);margin-bottom:6px;">
              <span>📁 ${p.name}</span>
              ${r.parents.length > 1 ? `<button type="button" class="btn btn-xs btn-subtle" data-del-parent="${p.id}">✖</button>` : ''}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${children.map(c => `
                <span class="badge badge-navy" style="display:inline-flex;align-items:center;gap:5px;">
                  📘 ${c.name}
                  ${r.decks.length > 1 ? `<button type="button" style="border:none;background:none;color:var(--danger);cursor:pointer;font-weight:700;padding:0;" data-del-deck="${c.id}">×</button>` : ''}
                </span>`).join('')}
            </div>
          </div>`;
      }).join('');

      treeEl.querySelectorAll('[data-del-parent]').forEach(btn => {
        btn.onclick = () => deleteParent(btn.getAttribute('data-del-parent'));
      });
      treeEl.querySelectorAll('[data-del-deck]').forEach(btn => {
        btn.onclick = () => deleteDeck(btn.getAttribute('data-del-deck'));
      });
    }

    // 5. Library & Settings
    const cfgQuota = document.getElementById('rev-cfg-quota');
    const cfgCycles = document.getElementById('rev-cfg-cycles');
    const cfgBase = document.getElementById('rev-cfg-base-days');
    if (cfgQuota) cfgQuota.value = r.settings.dailyQuota || 5;
    if (cfgCycles) cfgCycles.value = r.settings.targetCycles || 5;
    if (cfgBase) cfgBase.value = r.settings.baseDays || 1;

    const libDeckSel = document.getElementById('rev-lib-filter-deck');
    if (libDeckSel) {
      const prevVal = libDeckSel.value || 'all';
      libDeckSel.innerHTML = `<option value="all">${lang === 'en' ? 'All Curricula' : 'Tất cả giáo trình'}</option>` +
        r.decks.map(d => `<option value="${d.id}">${getDeckDisplayName(r, d.id)}</option>`).join('');
      libDeckSel.value = prevVal;
    }

    renderLibraryTable(r);
  }

  function renderLibraryTable(r) {
    const tbody = document.getElementById('rev-lib-tbody');
    if (!tbody) return;
    const lang = C.getLang();
    const filterDeck = (document.getElementById('rev-lib-filter-deck') || {}).value || 'all';
    const q = ((document.getElementById('rev-lib-search') || {}).value || '').trim().toLowerCase();
    const target = Number(r.settings.targetCycles || 5);

    const rows = r.items.filter(it => {
      if (filterDeck !== 'all' && it.deckId !== filterDeck) return false;
      if (q && !it.title.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:14px;">
        ${lang === 'en' ? 'No lessons found.' : 'Chưa có bài học nào trong danh sách.'}
      </td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map(it => {
      const cyc = Number(it.reps || 0);
      const done = Boolean(it.completed);
      return `
        <tr>
          <td><span class="badge badge-navy">${getDeckDisplayName(r, it.deckId)}</span></td>
          <td style="font-weight:600;">${it.title}</td>
          <td>${cyc} / ${target}</td>
          <td>${done ? '—' : C.formatVNDate(it.nextReview)}</td>
          <td>${done
            ? `<span class="badge badge-good">${lang === 'en' ? 'Mastered' : 'Hoàn thành'}</span>`
            : `<span class="badge badge-warn">${lang === 'en' ? 'Active' : 'Đang ôn'}</span>`}</td>
          <td>
            <div style="display:flex;gap:4px;">
              <button type="button" class="btn btn-xs btn-subtle" data-reset-item="${it.id}">${lang === 'en' ? 'Reset' : 'Ôn lại'}</button>
              <button type="button" class="btn btn-xs btn-danger" data-del-item="${it.id}">✖</button>
            </div>
          </td>
        </tr>`;
    }).join('');

    tbody.querySelectorAll('[data-reset-item]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-reset-item');
        const db = ensureReviewState();
        const item = db.review.items.find(x => x.id === id);
        if (item) {
          item.reps = 0;
          item.interval = 0;
          item.completed = false;
          item.nextReview = C.todayISO();
          C.saveMasterDB(db);
          renderAll();
        }
      };
    });

    tbody.querySelectorAll('[data-del-item]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-del-item');
        const db = ensureReviewState();
        db.review.items = db.review.items.filter(x => x.id !== id);
        C.saveMasterDB(db);
        renderAll();
      };
    });
  }

  function gradeItem(itemId, grade) {
    const db = ensureReviewState();
    const r = db.review;
    const item = r.items.find(x => x.id === itemId);
    if (!item) return;

    const today = C.todayISO();
    const target = Number(r.settings.targetCycles || 5);
    const base = Number(r.settings.baseDays || 1);
    let ef = Number(item.ef || 2.5);
    let reps = Number(item.reps || 0);
    let interval = Number(item.interval || base);

    if (grade === 'hard') {
      ef = Math.max(1.3, ef - 0.2);
      interval = 1;
    } else if (grade === 'good') {
      reps += 1;
      interval = reps === 1 ? base : Math.max(2, Math.round(interval * ef));
    } else {
      ef = ef + 0.15;
      reps += 1;
      interval = reps === 1 ? base + 1 : Math.max(3, Math.round(interval * ef * 1.3));
    }

    item.ef = Number(ef.toFixed(2));
    item.reps = reps;
    item.interval = interval;
    item.lastReview = today;
    item.nextReview = C.addDaysISO(today, interval);

    if (reps >= target) {
      item.completed = true;
    }

    C.saveMasterDB(db);
    renderAll();
    const lang = C.getLang();
    C.showToast(item.completed
      ? (lang === 'en' ? `🏆 Mastered "${item.title}"!` : `🏆 Chúc mừng! Đã hoàn thành đủ vòng bài "${item.title}"!`)
      : (lang === 'en' ? `Next review: ${C.formatVNDate(item.nextReview)}` : `Đã chấm xong! Lịch ôn kế tiếp: ${C.formatVNDate(item.nextReview)}`));
  }

  function deleteParent(parentId) {
    const db = ensureReviewState();
    const r = db.review;
    if (r.parents.length <= 1) return;
    const childIds = r.decks.filter(d => d.parentId === parentId).map(d => d.id);
    r.parents = r.parents.filter(p => p.id !== parentId);
    r.decks = r.decks.filter(d => d.parentId !== parentId);
    if (!r.decks.length) {
      r.decks.push({ id: uid('deck'), parentId: r.parents[0].id, name: 'Default Deck' });
    }
    r.items = r.items.filter(it => !childIds.includes(it.deckId));
    r.activeDeckIds = r.activeDeckIds.filter(id => !childIds.includes(id));
    r.lastSelectedDeckId = r.decks[0].id;
    C.saveMasterDB(db);
    renderAll();
  }

  function deleteDeck(deckId) {
    const db = ensureReviewState();
    const r = db.review;
    if (r.decks.length <= 1) return;
    r.decks = r.decks.filter(d => d.id !== deckId);
    r.items = r.items.filter(it => it.deckId !== deckId);
    r.activeDeckIds = r.activeDeckIds.filter(id => id !== deckId);
    if (r.lastSelectedDeckId === deckId) r.lastSelectedDeckId = r.decks[0].id;
    C.saveMasterDB(db);
    renderAll();
  }

  function bindEvents() {
    document.querySelectorAll('[data-rev-tab]').forEach(btn => {
      btn.onclick = () => switchTab(btn.getAttribute('data-rev-tab'));
    });

    const guideModal = document.getElementById('modal-review-guide');
    const openG = document.getElementById('btn-review-guide');
    if (openG && guideModal) openG.onclick = () => guideModal.classList.add('open');
    const closeX = document.getElementById('btn-close-rev-guide-x');
    const closeOk = document.getElementById('btn-close-rev-guide-ok');
    if (closeX) closeX.onclick = () => guideModal.classList.remove('open');
    if (closeOk) closeOk.onclick = () => guideModal.classList.remove('open');

    const selAll = document.getElementById('btn-rev-select-all');
    if (selAll) {
      selAll.onclick = () => {
        const db = ensureReviewState();
        db.review.activeDeckIds = db.review.decks.map(d => d.id);
        C.saveMasterDB(db);
        renderAll();
      };
    }

    const clrAll = document.getElementById('btn-rev-clear-all');
    if (clrAll) {
      clrAll.onclick = () => {
        const db = ensureReviewState();
        db.review.activeDeckIds = [];
        C.saveMasterDB(db);
        renderAll();
      };
    }

    const enforceChk = document.getElementById('chk-rev-enforce-quota');
    if (enforceChk) {
      enforceChk.onchange = () => {
        const db = ensureReviewState();
        db.review.settings.enforceQuota = enforceChk.checked;
        C.saveMasterDB(db);
        renderAll();
      };
    }

    const btnAddItem = document.getElementById('btn-rev-add-item');
    if (btnAddItem) {
      btnAddItem.onclick = () => {
        const lang = C.getLang();
        const deckId = document.getElementById('rev-add-deck').value;
        const title = document.getElementById('rev-add-title').value.trim();
        const dateVN = document.getElementById('rev-add-date').value.trim();
        const note = document.getElementById('rev-add-note').value.trim();

        if (!title) {
          C.showToast(lang === 'en' ? 'Please enter a lesson title.' : 'Vui lòng nhập tên bài học!');
          return;
        }
        const isoDate = C.parseVNDateToISO(dateVN);
        if (!isoDate) {
          C.showToast(lang === 'en' ? 'Invalid calendar date DD/MM/YYYY.' : 'Ngày bắt đầu ôn không tồn tại trên lịch thực tế (DD/MM/YYYY)!');
          return;
        }

        const db = ensureReviewState();
        db.review.lastSelectedDeckId = deckId;
        if (!db.review.activeDeckIds.includes(deckId)) {
          db.review.activeDeckIds.push(deckId);
        }
        db.review.items.push({
          id: uid('rev'),
          deckId,
          title,
          note,
          nextReview: isoDate,
          reps: 0,
          interval: Number(db.review.settings.baseDays || 1),
          ef: 2.5,
          completed: false
        });
        C.saveMasterDB(db);
        document.getElementById('rev-add-title').value = '';
        document.getElementById('rev-add-note').value = '';
        renderAll();
        C.showToast(lang === 'en' ? 'Lesson added!' : 'Đã thêm bài ôn tập mới!');
      };
    }

    const btnAddParent = document.getElementById('btn-rev-add-parent');
    if (btnAddParent) {
      btnAddParent.onclick = () => {
        const inp = document.getElementById('rev-new-parent-name');
        const name = inp.value.trim();
        if (!name) return;
        const db = ensureReviewState();
        db.review.parents.push({ id: uid('parent'), name });
        inp.value = '';
        C.saveMasterDB(db);
        renderAll();
      };
    }

    const btnAddChild = document.getElementById('btn-rev-add-child');
    if (btnAddChild) {
      btnAddChild.onclick = () => {
        const parentId = document.getElementById('rev-child-parent-select').value;
        const inp = document.getElementById('rev-new-child-name');
        const name = inp.value.trim();
        if (!name || !parentId) return;
        const db = ensureReviewState();
        const newId = uid('deck');
        db.review.decks.push({ id: newId, parentId, name });
        db.review.activeDeckIds.push(newId);
        db.review.lastSelectedDeckId = newId;
        inp.value = '';
        C.saveMasterDB(db);
        renderAll();
      };
    }

    const btnSaveCfg = document.getElementById('btn-rev-save-cfg');
    if (btnSaveCfg) {
      btnSaveCfg.onclick = () => {
        const db = ensureReviewState();
        db.review.settings.dailyQuota = Math.max(1, Number(document.getElementById('rev-cfg-quota').value || 5));
        db.review.settings.targetCycles = Math.max(1, Number(document.getElementById('rev-cfg-cycles').value || 5));
        db.review.settings.baseDays = Math.max(1, Number(document.getElementById('rev-cfg-base-days').value || 1));
        C.saveMasterDB(db);
        renderAll();
        C.showToast(C.getLang() === 'en' ? 'Settings saved!' : 'Đã lưu cấu hình ôn tập!');
      };
    }

    const libFilter = document.getElementById('rev-lib-filter-deck');
    const libSearch = document.getElementById('rev-lib-search');
    if (libFilter) libFilter.onchange = () => renderLibraryTable(ensureReviewState().review);
    if (libSearch) libSearch.oninput = () => renderLibraryTable(ensureReviewState().review);

    window.addEventListener('ep-db-updated', renderAll);
    window.addEventListener('ep-lang-changed', renderAll);
  }

  bindEvents();
  renderAll();
})();
