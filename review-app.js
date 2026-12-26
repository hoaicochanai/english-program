/* ==========================================================================
   REVIEW TRACKER V5.1 - USER-DRIVEN PARENT -> CHILD DECK HIERARCHY,
   MULTI-DECK SELECTION, ACTIVE QUOTA PLANNER, LAST-DECK MEMORY & SM-2
   ========================================================================== */

(function () {
  'use strict';

  let currentFilter = 'planned'; // 'planned' | 'due' | 'all' | 'completed'
  let searchQuery = '';

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getReviewState() {
    const db = EP_Core.getMasterDB();
    if (!db.review || typeof db.review !== 'object') {
      db.review = EP_Core.createBlankMasterDB().review;
    }
    const r = db.review;
    if (!Array.isArray(r.parentGroups) || !r.parentGroups.length) {
      r.parentGroups = ['Effortless English', 'Coach Chad', 'Pronunciation'];
    }
    if (!Array.isArray(r.decks)) r.decks = [];
    if (!Array.isArray(r.items)) r.items = [];
    if (!Array.isArray(r.activeDeckFilter)) {
      r.activeDeckFilter = r.decks.map((d) => d.id);
    }
    if (!r.planSettings || typeof r.planSettings !== 'object') {
      r.planSettings = { maxDecksPerDay: 3, maxLessonsPerDeck: 2, targetRoundsPerLesson: 5 };
    }

    // Normalize legacy decks/items cleanly
    r.decks.forEach((d) => {
      if (!d.id) d.id = 'deck_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      if (!d.parentGroup) d.parentGroup = r.parentGroups[0];
      if (!r.parentGroups.includes(d.parentGroup)) r.parentGroups.push(d.parentGroup);
      d.targetRounds = Math.max(1, Number(d.targetRounds || r.planSettings.targetRoundsPerLesson || 5));
    });

    r.items.forEach((it) => {
      if (!it.id) it.id = 'rev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      if (!it.deckId && r.decks[0]) it.deckId = r.decks[0].id;
      it.reps = Math.max(0, Number(it.reps || 0));
      it.interval = Math.max(0, Number(it.interval || 0));
      it.ease = Math.max(1.3, Number(it.ease || 2.5));
      it.targetRounds = Math.max(1, Number(it.targetRounds || 5));
      it.completed = Boolean(it.completed || it.reps >= it.targetRounds);
      if (!it.nextReview || !EP_Core.parseLocalISO(it.nextReview)) {
        it.nextReview = EP_Core.todayISO();
      }
    });

    return r;
  }

  function saveReviewState(r) {
    const db = EP_Core.getMasterDB();
    db.review = r;
    EP_Core.saveMasterDB(db);
    renderAll();
  }

  /* ========================================================================
     KHỐI 1: RENDER PARENT -> CHILD DECK HIERARCHY & MULTI-DECK CHECKLIST
     ======================================================================== */
  function renderDeckHierarchy(r) {
    document.getElementById('inp-plan-max-decks').value = r.planSettings.maxDecksPerDay;
    document.getElementById('inp-plan-lessons-per-deck').value = r.planSettings.maxLessonsPerDeck;
    document.getElementById('inp-plan-target-rounds').value = r.planSettings.targetRoundsPerLesson;

    const wrap = document.getElementById('review-decks-hierarchy');
    if (!wrap) return;

    const today = EP_Core.todayISO();
    const activeSet = new Set(r.activeDeckFilter);

    const html = r.parentGroups.map((parentName) => {
      const childDecks = r.decks.filter((d) => d.parentGroup === parentName);
      const childCards = childDecks.map((d) => {
        const deckItems = r.items.filter((it) => it.deckId === d.id);
        const dueCount = deckItems.filter((it) => !it.completed && it.nextReview <= today).length;
        const checked = activeSet.has(d.id);

        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border:1px solid ${checked ? 'var(--navy)' : 'var(--border-light)'};border-radius:6px;background:${checked ? 'var(--navy-tint)' : 'var(--white)'};">
            <label style="display:flex;align-items:center;gap:7px;cursor:pointer;flex:1;">
              <input type="checkbox" class="chk-active-deck" data-deck-id="${d.id}" ${checked ? 'checked' : ''} />
              <div>
                <div style="font-weight:700;color:var(--navy);font-size:0.86rem;">${escapeHTML(d.name)}</div>
                <div style="font-size:0.75rem;color:var(--text-muted);">
                  ${deckItems.length} bài · Đến hạn: <b>${dueCount}</b> · Mục tiêu: ${d.targetRounds} vòng
                </div>
              </div>
            </label>
            <div class="crud-actions">
              <button type="button" class="crud-btn" data-dact="edit" data-id="${d.id}" title="Sửa Bộ Con">✏️</button>
              <button type="button" class="crud-btn del" data-dact="del" data-id="${d.id}" title="Xóa Bộ Con">🗑️</button>
            </div>
          </div>`;
      }).join('');

      return `
        <div class="pulse-item" style="margin-bottom:10px;border-left:4px solid var(--navy);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
            <div style="font-weight:700;color:var(--navy);font-size:0.94rem;">📂 Bộ Cha: ${escapeHTML(parentName)} (${childDecks.length} Bộ Con)</div>
            <div class="crud-actions">
              <button type="button" class="btn btn-outline btn-xs" data-pgact="add-child" data-parent="${escapeHTML(parentName)}">➕ Thêm Bộ Con vào nhóm</button>
              <button type="button" class="crud-btn" data-pgact="rename" data-parent="${escapeHTML(parentName)}" title="Đổi tên Bộ Cha">✏️</button>
              <button type="button" class="crud-btn del" data-pgact="del" data-parent="${escapeHTML(parentName)}" ${r.parentGroups.length <= 1 ? 'disabled' : ''} title="Xóa Bộ Cha">🗑️</button>
            </div>
          </div>
          <div class="grid-3">
            ${childCards || '<div style="font-size:0.82rem;color:var(--text-muted);">Chưa có Bộ Con nào trong nhóm này.</div>'}
          </div>
        </div>`;
    }).join('');

    wrap.innerHTML = html;

    // Bind deck checkbox toggle
    wrap.querySelectorAll('.chk-active-deck').forEach((chk) => {
      chk.onchange = () => {
        const cur = getReviewState();
        const did = chk.getAttribute('data-deck-id');
        const set = new Set(cur.activeDeckFilter);
        if (chk.checked) set.add(did);
        else set.delete(did);
        cur.activeDeckFilter = Array.from(set);
        saveReviewState(cur);
      };
    });

    // Bind child deck edit/delete
    wrap.querySelectorAll('[data-dact]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-dact');
        const id = btn.getAttribute('data-id');
        const cur = getReviewState();
        const deck = cur.decks.find((x) => x.id === id);
        if (!deck) return;

        if (act === 'edit') {
          openDeckModal(deck.id, deck.parentGroup);
        } else if (act === 'del') {
          EP_Core.confirmAction(
            '🗑️ Xác Nhận Xóa Bộ Con',
            `Xóa Bộ Con <b>${escapeHTML(deck.name)}</b> và toàn bộ bài ôn bên trong?`,
            () => {
              cur.decks = cur.decks.filter((x) => x.id !== id);
              cur.items = cur.items.filter((it) => it.deckId !== id);
              cur.activeDeckFilter = cur.activeDeckFilter.filter((x) => x !== id);
              saveReviewState(cur);
            },
            true
          );
        }
      };
    });

    // Bind parent group actions
    wrap.querySelectorAll('[data-pgact]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-pgact');
        const parent = btn.getAttribute('data-parent');
        const cur = getReviewState();

        if (act === 'add-child') {
          openDeckModal(null, parent);
        } else if (act === 'rename') {
          const next = prompt('Đổi tên Bộ Cha:', parent);
          if (!next || !next.trim() || next.trim() === parent) return;
          const clean = next.trim();
          const idx = cur.parentGroups.indexOf(parent);
          if (idx >= 0) cur.parentGroups[idx] = clean;
          cur.decks.forEach((d) => {
            if (d.parentGroup === parent) d.parentGroup = clean;
          });
          saveReviewState(cur);
        } else if (act === 'del' && cur.parentGroups.length > 1) {
          EP_Core.confirmAction(
            '🗑️ Xác Nhận Xóa Bộ Cha',
            `Xóa Bộ Cha <b>${escapeHTML(parent)}</b>? Các Bộ Con bên trong sẽ chuyển sang Bộ Cha đầu tiên.`,
            () => {
              cur.parentGroups = cur.parentGroups.filter((p) => p !== parent);
              const fallback = cur.parentGroups[0];
              cur.decks.forEach((d) => {
                if (d.parentGroup === parent) d.parentGroup = fallback;
              });
              saveReviewState(cur);
            },
            true
          );
        }
      };
    });
  }

  /* ========================================================================
     KHỐI 2: POPULATE DECK SELECTOR (REMEMBERS LAST SELECTED DECK)
     ======================================================================== */
  function renderAddItemControls(r) {
    const sel = document.getElementById('sel-new-item-deck');
    if (!sel) return;

    if (!r.decks.length) {
      sel.innerHTML = `<option value="">-- Hãy tạo ít nhất 1 Bộ Con ở Khối 1 --</option>`;
      return;
    }

    sel.innerHTML = r.decks.map((d) =>
      `<option value="${d.id}">[${escapeHTML(d.parentGroup)}] ${escapeHTML(d.name)}</option>`
    ).join('');

    if (r.lastSelectedDeckId && r.decks.some((d) => d.id === r.lastSelectedDeckId)) {
      sel.value = r.lastSelectedDeckId;
    }

    const chosenDeck = r.decks.find((d) => d.id === sel.value) || r.decks[0];
    if (chosenDeck) {
      document.getElementById('inp-new-item-target').value = chosenDeck.targetRounds;
    }
  }

  /* ========================================================================
     KHỐI 3: ACTIVE QUOTA PLANNER + SM-2 REVIEW ENGINE
     ======================================================================== */
  function computeActivePlannedItems(r, today) {
    const activeSet = new Set(r.activeDeckFilter);
    const maxDecks = Math.max(1, Number(r.planSettings.maxDecksPerDay || 3));
    const maxLessons = Math.max(1, Number(r.planSettings.maxLessonsPerDeck || 2));

    const dueByDeck = {};
    r.items.forEach((it) => {
      if (it.completed) return;
      if (!activeSet.has(it.deckId)) return;
      if (it.nextReview > today) return;
      if (!dueByDeck[it.deckId]) dueByDeck[it.deckId] = [];
      dueByDeck[it.deckId].push(it);
    });

    const chosenDeckIds = Object.keys(dueByDeck).slice(0, maxDecks);
    const planned = [];
    chosenDeckIds.forEach((did) => {
      const sorted = dueByDeck[did].sort((a, b) => a.nextReview.localeCompare(b.nextReview));
      planned.push(...sorted.slice(0, maxLessons));
    });
    return planned;
  }

  function rateReviewItem(itemId, quality) {
    // quality: 1 (Again), 3 (Hard), 4 (Good), 5 (Easy)
    const r = getReviewState();
    const it = r.items.find((x) => x.id === itemId);
    if (!it) return;

    const today = EP_Core.todayISO();
    if (quality < 3) {
      it.reps = 0;
      it.interval = 1;
    } else {
      if (it.reps === 0) it.interval = 1;
      else if (it.reps === 1) it.interval = 3;
      else it.interval = Math.round(it.interval * it.ease);

      if (quality === 3) it.interval = Math.max(1, Math.round(it.interval * 0.8));
      if (quality === 5) it.interval = Math.round(it.interval * 1.3);

      it.reps += 1;
    }

    it.ease = Math.max(1.3, it.ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
    it.lastReviewed = today;
    it.nextReview = EP_Core.addDaysISO(today, it.interval);

    if (it.reps >= it.targetRounds) {
      it.completed = true;
      EP_Core.showToast(`🏆 Bài "${it.title}" đã hoàn thành đủ ${it.targetRounds} vòng!`);
    } else {
      EP_Core.showToast(`✅ Đã ghi nhận ôn tập! Lịch ôn tiếp theo: ${EP_Core.formatVNDate(it.nextReview)} (+${it.interval} ngày)`);
    }

    saveReviewState(r);
  }

  function renderReviewItemsTable(r) {
    const today = EP_Core.todayISO();
    const activeSet = new Set(r.activeDeckFilter);
    const deckMap = {};
    r.decks.forEach((d) => { deckMap[d.id] = d; });

    const plannedList = computeActivePlannedItems(r, today);
    const allDueCount = r.items.filter((it) => !it.completed && activeSet.has(it.deckId) && it.nextReview <= today).length;
    const completedCount = r.items.filter((it) => it.completed && activeSet.has(it.deckId)).length;

    document.getElementById('review-kpi-badges').innerHTML = `
      <span class="badge badge-navy">🎯 Chỉ tiêu hôm nay: ${plannedList.length} bài</span>
      <span class="badge badge-warn">⏰ Tổng đến hạn: ${allDueCount} bài</span>
      <span class="badge badge-good">🏆 Đã xong: ${completedCount} bài</span>`;

    let filtered = [];
    if (currentFilter === 'planned') {
      filtered = plannedList;
    } else if (currentFilter === 'due') {
      filtered = r.items.filter((it) => !it.completed && activeSet.has(it.deckId) && it.nextReview <= today);
    } else if (currentFilter === 'completed') {
      filtered = r.items.filter((it) => it.completed && activeSet.has(it.deckId));
    } else {
      filtered = r.items.filter((it) => activeSet.has(it.deckId));
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter((it) => {
        const d = deckMap[it.deckId];
        const dName = d ? `${d.parentGroup} ${d.name}`.toLowerCase() : '';
        return it.title.toLowerCase().includes(q) || dName.includes(q);
      });
    }

    const wrap = document.getElementById('review-items-table-wrap');
    if (!filtered.length) {
      wrap.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);">Không có bài học nào trong chế độ lọc hiện tại.</div>`;
      return;
    }

    const rows = filtered.map((it) => {
      const d = deckMap[it.deckId];
      const deckBadge = d
        ? `<span class="badge badge-navy">${escapeHTML(d.parentGroup)} ➔ ${escapeHTML(d.name)}</span>`
        : `<span class="badge badge-gray">Chưa phân loại</span>`;

      const isOverdue = !it.completed && it.nextReview < today;
      const isDueToday = !it.completed && it.nextReview === today;
      let statusBadge = `<span class="badge badge-gray">Chờ lịch (${EP_Core.formatVNDate(it.nextReview)})</span>`;
      if (it.completed) statusBadge = `<span class="badge badge-good">🏆 Hoàn thành (${it.reps}/${it.targetRounds})</span>`;
      else if (isOverdue) statusBadge = `<span class="badge badge-bad">⚠️ Quá hạn (${EP_Core.formatVNDate(it.nextReview)})</span>`;
      else if (isDueToday) statusBadge = `<span class="badge badge-warn">⏰ Cần ôn hôm nay</span>`;

      return `
        <tr>
          <td>${deckBadge}</td>
          <td><b>${escapeHTML(it.title)}</b></td>
          <td><b>${it.reps} / ${it.targetRounds}</b> vòng</td>
          <td>${statusBadge}</td>
          <td>
            <div class="crud-actions">
              <button type="button" class="btn btn-danger btn-xs" data-rate="1" data-id="${it.id}" title="Quên - Ôn lại từ đầu">1. Quên</button>
              <button type="button" class="btn btn-subtle btn-xs" data-rate="3" data-id="${it.id}" title="Hơi khó">3. Khó</button>
              <button type="button" class="btn btn-good btn-xs" data-rate="4" data-id="${it.id}" title="Nhớ tốt">4. Tốt</button>
              <button type="button" class="btn btn-xs" data-rate="5" data-id="${it.id}" title="Rất dễ">5. Dễ</button>
              <button type="button" class="crud-btn del" data-del-item="${it.id}" title="Xóa bài">🗑️</button>
            </div>
          </td>
        </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Bộ Cha ➔ Bộ Con</th>
            <th>Tên Bài Học</th>
            <th>Tiến Độ Vòng</th>
            <th>Trạng Thái &amp; Lịch Ôn</th>
            <th>Đánh Giá Mức Độ Nhớ</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;

    wrap.querySelectorAll('[data-rate]').forEach((btn) => {
      btn.onclick = () => rateReviewItem(btn.getAttribute('data-id'), Number(btn.getAttribute('data-rate')));
    });

    wrap.querySelectorAll('[data-del-item]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-del-item');
        const cur = getReviewState();
        const it = cur.items.find((x) => x.id === id);
        if (!it) return;
        EP_Core.confirmAction('🗑️ Xóa Bài Ôn Tập', `Xóa bài <b>${escapeHTML(it.title)}</b>?`, () => {
          cur.items = cur.items.filter((x) => x.id !== id);
          saveReviewState(cur);
        }, true);
      };
    });
  }

  /* ========================================================================
     MODALS & INITIALIZATION
     ======================================================================== */
  function openDeckModal(editId, defaultParent) {
    const r = getReviewState();
    const modal = document.getElementById('review-deck-modal');
    const selParent = document.getElementById('sel-deck-parent');
    selParent.innerHTML = r.parentGroups.map((p) => `<option value="${escapeHTML(p)}">${escapeHTML(p)}</option>`).join('');

    if (editId) {
      const d = r.decks.find((x) => x.id === editId);
      if (!d) return;
      document.getElementById('review-deck-modal-title').textContent = '✏️ Sửa Bộ Con';
      document.getElementById('hid-deck-id').value = d.id;
      selParent.value = d.parentGroup;
      document.getElementById('inp-deck-name').value = d.name;
      document.getElementById('inp-deck-rounds').value = d.targetRounds;
    } else {
      document.getElementById('review-deck-modal-title').textContent = '➕ Thêm Bộ Con Mới';
      document.getElementById('hid-deck-id').value = '';
      if (defaultParent && r.parentGroups.includes(defaultParent)) selParent.value = defaultParent;
      document.getElementById('inp-deck-name').value = '';
      document.getElementById('inp-deck-rounds').value = r.planSettings.targetRoundsPerLesson || 5;
    }

    modal.classList.add('open');
  }

  function renderAll() {
    const r = getReviewState();
    renderDeckHierarchy(r);
    renderAddItemControls(r);
    renderReviewItemsTable(r);
    if (EP_Core.getLang() === 'en') EP_Core.applyLanguageToDOM();
  }

  function initReviewApp() {
    const inpDate = document.getElementById('inp-new-item-date');
    inpDate.value = EP_Core.formatVNDate(EP_Core.todayISO());
    inpDate.addEventListener('input', () => EP_Core.formatVNDateInputMask(inpDate));

    document.getElementById('sel-new-item-deck').onchange = (e) => {
      const r = getReviewState();
      r.lastSelectedDeckId = e.target.value;
      const chosen = r.decks.find((d) => d.id === e.target.value);
      if (chosen) document.getElementById('inp-new-item-target').value = chosen.targetRounds;
      const db = EP_Core.getMasterDB();
      db.review = r;
      EP_Core.saveMasterDB(db, true);
    };

    document.getElementById('btn-add-review-item').onclick = () => {
      const r = getReviewState();
      const deckId = document.getElementById('sel-new-item-deck').value;
      const title = document.getElementById('inp-new-item-title').value.trim();
      const rawDate = document.getElementById('inp-new-item-date').value;
      const targetRounds = Math.max(1, Number(document.getElementById('inp-new-item-target').value || 5));

      if (!deckId) {
        EP_Core.showToast('⚠️ Vui lòng tạo ít nhất 1 Bộ Con ở Khối 1 trước.');
        return;
      }
      if (!title) {
        EP_Core.showToast('⚠️ Vui lòng nhập tên bài học cần ôn.');
        return;
      }
      const parsedISO = EP_Core.parseVNDateToISO(rawDate);
      if (!parsedISO) {
        inpDate.classList.add('input-invalid');
        EP_Core.showToast('❌ Ngày tháng không hợp lệ theo lịch thực tế! Hãy nhập đúng DD/MM/YYYY.');
        return;
      }

      r.lastSelectedDeckId = deckId;
      if (!r.activeDeckFilter.includes(deckId)) r.activeDeckFilter.push(deckId);
      r.items.unshift({
        id: 'rev_' + Date.now(),
        deckId,
        title,
        reps: 0,
        interval: 0,
        ease: 2.5,
        targetRounds,
        completed: false,
        nextReview: parsedISO
      });

      document.getElementById('inp-new-item-title').value = '';
      saveReviewState(r);
      EP_Core.showToast(`✅ Đã thêm bài "${title}" vào danh sách ôn tập!`);
    };

    document.getElementById('btn-save-review-plan').onclick = () => {
      const r = getReviewState();
      r.planSettings.maxDecksPerDay = Math.max(1, Number(document.getElementById('inp-plan-max-decks').value || 3));
      r.planSettings.maxLessonsPerDeck = Math.max(1, Number(document.getElementById('inp-plan-lessons-per-deck').value || 2));
      r.planSettings.targetRoundsPerLesson = Math.max(1, Number(document.getElementById('inp-plan-target-rounds').value || 5));
      saveReviewState(r);
      EP_Core.showToast('💾 Đã lưu chỉ tiêu kế hoạch ôn tập chủ động!');
    };

    document.getElementById('btn-select-all-decks').onclick = () => {
      const r = getReviewState();
      const allSelected = r.activeDeckFilter.length === r.decks.length;
      r.activeDeckFilter = allSelected ? [] : r.decks.map((d) => d.id);
      saveReviewState(r);
    };

    document.getElementById('btn-add-parent-group').onclick = () => {
      const name = prompt('Nhập tên Bộ Cha (nhóm tổng) mới:', '');
      if (!name || !name.trim()) return;
      const r = getReviewState();
      if (!r.parentGroups.includes(name.trim())) {
        r.parentGroups.push(name.trim());
        saveReviewState(r);
      }
    };

    document.getElementById('btn-open-deck-modal').onclick = () => openDeckModal(null, null);
    document.getElementById('btn-close-deck-modal').onclick = () => document.getElementById('review-deck-modal').classList.remove('open');
    document.getElementById('btn-cancel-deck-modal').onclick = () => document.getElementById('review-deck-modal').classList.remove('open');

    document.getElementById('btn-save-deck-modal').onclick = () => {
      const parentGroup = document.getElementById('sel-deck-parent').value;
      const name = document.getElementById('inp-deck-name').value.trim();
      const targetRounds = Math.max(1, Number(document.getElementById('inp-deck-rounds').value || 5));
      const editId = document.getElementById('hid-deck-id').value;
      if (!name) return;

      const r = getReviewState();
      if (editId) {
        const d = r.decks.find((x) => x.id === editId);
        if (d) { d.parentGroup = parentGroup; d.name = name; d.targetRounds = targetRounds; }
      } else {
        const newId = 'deck_' + Date.now();
        r.decks.push({ id: newId, parentGroup, name, targetRounds });
        r.activeDeckFilter.push(newId);
        r.lastSelectedDeckId = newId;
      }
      document.getElementById('review-deck-modal').classList.remove('open');
      saveReviewState(r);
    };

    document.querySelectorAll('#review-status-filters .pill-btn').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('#review-status-filters .pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.getAttribute('data-filter');
        renderAll();
      };
    });

    document.getElementById('inp-review-search').oninput = (e) => {
      searchQuery = e.target.value.trim();
      renderAll();
    };

    // Header actions
    document.getElementById('btn-rev-export').onclick = () => EP_Core.exportMasterJSON();
    document.getElementById('inp-rev-import').onchange = (e) => {
      if (e.target.files && e.target.files[0]) EP_Core.importMasterJSON(e.target.files[0]);
    };
    const guideModal = document.getElementById('review-guide-modal');
    document.getElementById('btn-rev-guide').onclick = () => guideModal.classList.add('open');
    document.getElementById('btn-close-rev-guide').onclick = () => guideModal.classList.remove('open');
    document.getElementById('btn-ok-rev-guide').onclick = () => guideModal.classList.remove('open');

    document.getElementById('btn-rev-reset').onclick = () => {
      EP_Core.confirmAction(
        '⚠️ Xác Nhận Làm Trắng Review Tracker',
        'Toàn bộ danh sách bài ôn tập và bộ giáo trình trong Review Tracker sẽ được làm trắng.',
        () => {
          const db = EP_Core.getMasterDB();
          db.review = EP_Core.createBlankMasterDB().review;
          EP_Core.saveMasterDB(db);
          renderAll();
          EP_Core.showToast('🗑️ Đã làm trắng dữ liệu Review Tracker.');
        },
        true
      );
    };

    window.addEventListener('ep-db-updated', renderAll);
    renderAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initReviewApp);
  } else {
    initReviewApp();
  }
})();
