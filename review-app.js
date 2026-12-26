/* ==========================================================================
   REVIEW TRACKER V5 - SPACED REPETITION & SMART LOAD BALANCING ENGINE
   - Separates Daily Review Dispatcher (with Any-Date Inspector) & Deck Overview
   - Deck Filter Pills
   - Option 4A: Daily Review Cap + Smart Load Balancing
   - Idea 4: Overdue Catch-Up Queue with 1-click Reschedule from Today
   - Symmetric CRUD (Add / Edit / Delete 2-step confirm / Move Up-Down)
   - Session Audit Undo Stack (named actions, up to 25 steps)
   ========================================================================== */

(function () {
  'use strict';

  const MAX_UNDO = 25;
  let undoStack = [];
  let selectedDeckId = 'all';
  let inspectedDateISO = EP_Core.todayISO();

  /* ========================================================================
     1. DEFAULT BLANK TEMPLATE & DATA NORMALIZATION
     ======================================================================== */
  function createDefaultReviewState() {
    return {
      settings: {
        dailyCap: 4
      },
      decks: [
        { id: 'deck_default', name: 'General English' }
      ],
      items: []
    };
  }

  function getReviewState() {
    const db = EP_Core.getMasterDB();
    if (!db.review || typeof db.review !== 'object') {
      db.review = createDefaultReviewState();
      EP_Core.saveMasterDB(db, true);
    }
    const st = db.review;
    if (!st.settings || typeof st.settings !== 'object') st.settings = { dailyCap: 4 };
    if (!Number.isFinite(Number(st.settings.dailyCap)) || Number(st.settings.dailyCap) < 1) {
      st.settings.dailyCap = 4;
    }
    if (!Array.isArray(st.decks) || st.decks.length === 0) {
      st.decks = [{ id: 'deck_default', name: 'General English' }];
    }
    if (!Array.isArray(st.items)) st.items = [];

    // Normalize legacy date formats to strict local YYYY-MM-DD
    st.items.forEach((it) => {
      if (!it.id) it.id = 'rev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      if (!it.deckId) it.deckId = st.decks[0].id;
      if (it.nextReview) {
        const parsed = EP_Core.parseVNDateToISO(it.nextReview) || it.nextReview.slice(0, 10);
        it.nextReview = parsed;
      } else {
        it.nextReview = EP_Core.todayISO();
      }
      it.rep = Number(it.rep || 0);
      it.interval = Number(it.interval || 1);
      it.ef = Number(it.ef || 2.5);
    });

    return st;
  }

  function commitReviewState(nextState, actionLabel) {
    const db = EP_Core.getMasterDB();
    if (actionLabel) {
      undoStack.push({
        label: actionLabel,
        snapshot: JSON.stringify(db.review)
      });
      if (undoStack.length > MAX_UNDO) undoStack.shift();
    }
    db.review = nextState;
    EP_Core.saveMasterDB(db);
    updateUndoButton();
    renderAll();
  }

  function performUndo() {
    if (!undoStack.length) return;
    const entry = undoStack.pop();
    const db = EP_Core.getMasterDB();
    db.review = JSON.parse(entry.snapshot);
    EP_Core.saveMasterDB(db);
    updateUndoButton();
    renderAll();
    EP_Core.showToast(`↩️ Đã hoàn tác: ${entry.label}`);
  }

  function updateUndoButton() {
    const btn = document.getElementById('btn-rev-undo');
    if (!btn) return;
    if (!undoStack.length) {
      btn.disabled = true;
      btn.textContent = '↩️ Hoàn tác (0)';
    } else {
      const top = undoStack[undoStack.length - 1];
      btn.disabled = false;
      btn.textContent = `↩️ Hoàn tác: ${top.label}`;
    }
  }

  /* ========================================================================
     2. OPTION 4A: SMART LOAD BALANCING & SM-2 SCHEDULER
     ======================================================================== */
  function countItemsOnDate(items, targetISO, excludeItemId) {
    return items.filter((it) => !it.completed && it.id !== excludeItemId && it.nextReview === targetISO).length;
  }

  function findBalancedDate(items, preferredISO, dailyCap, excludeItemId) {
    let candidate = preferredISO;
    for (let i = 0; i < 90; i++) {
      if (countItemsOnDate(items, candidate, excludeItemId) < dailyCap) {
        return candidate;
      }
      candidate = EP_Core.addDaysISO(candidate, 1);
    }
    return preferredISO;
  }

  function computeNextSM2(item, quality) {
    // quality: 4 = Easy/Good, 3 = Hard, 1 = Forgot (Reset)
    let rep = Number(item.rep || 0);
    let interval = Number(item.interval || 1);
    let ef = Number(item.ef || 2.5);

    if (quality < 3) {
      rep = 0;
      interval = 1;
    } else {
      if (rep === 0) interval = 1;
      else if (rep === 1) interval = 6;
      else interval = Math.round(interval * ef);
      rep += 1;
    }

    ef = ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    if (ef < 1.3) ef = 1.3;

    return { rep, interval, ef: Number(ef.toFixed(2)) };
  }

  function reviewLesson(itemId, quality) {
    const st = getReviewState();
    const idx = st.items.findIndex((x) => x.id === itemId);
    if (idx === -1) return;

    const item = st.items[idx];
    const nextStats = computeNextSM2(item, quality);
    const baseDate = EP_Core.todayISO();
    const rawNextISO = EP_Core.addDaysISO(baseDate, nextStats.interval);
    const balancedISO = findBalancedDate(st.items, rawNextISO, st.settings.dailyCap, item.id);

    item.rep = nextStats.rep;
    item.interval = nextStats.interval;
    item.ef = nextStats.ef;
    item.lastReviewed = baseDate;
    item.nextReview = balancedISO;

    const qLabel = quality === 4 ? 'Nhớ tốt' : (quality === 3 ? 'Hơi khó' : 'Quên - ôn lại');
    commitReviewState(st, `Ôn "${item.title}" (${qLabel})`);
    EP_Core.showToast(`✅ Đã ghi nhận "${item.title}" → Lịch ôn kế: ${EP_Core.formatVNDate(balancedISO)}`);
  }

  function pushExcessFromInspectedDate() {
    const st = getReviewState();
    const cap = Number(st.settings.dailyCap || 4);
    const dayItems = st.items.filter((it) => !it.completed && it.nextReview === inspectedDateISO);
    if (dayItems.length <= cap) return;

    const overflow = dayItems.slice(cap);
    let nextDay = EP_Core.addDaysISO(inspectedDateISO, 1);
    overflow.forEach((it) => {
      const target = findBalancedDate(st.items, nextDay, cap, it.id);
      it.nextReview = target;
    });

    commitReviewState(st, `Dời ${overflow.length} bài quá tải ngày ${EP_Core.formatVNDate(inspectedDateISO)}`);
    EP_Core.showToast(`⏩ Đã dàn đều ${overflow.length} bài sang các ngày kế tiếp!`);
  }

  function rescheduleAllOverdue() {
    const st = getReviewState();
    const today = EP_Core.todayISO();
    const cap = Number(st.settings.dailyCap || 4);
    const overdueItems = st.items.filter((it) => !it.completed && it.nextReview < today);
    if (!overdueItems.length) return;

    overdueItems.forEach((it) => {
      it.nextReview = findBalancedDate(st.items, today, cap, it.id);
    });

    commitReviewState(st, `Lên lịch lại ${overdueItems.length} bài quá hạn`);
    EP_Core.showToast(`🔄 Đã lên lịch lại ${overdueItems.length} bài quá hạn từ hôm nay!`);
  }

  /* ========================================================================
     3. RENDERING SECTIONS
     ======================================================================== */
  function getDeckName(st, deckId) {
    const d = st.decks.find((x) => x.id === deckId);
    return d ? d.name : 'General';
  }

  function renderDeckFilterBar(st) {
    const bar = document.getElementById('rev-deck-filter-bar');
    if (!bar) return;
    if (selectedDeckId !== 'all' && !st.decks.some((d) => d.id === selectedDeckId)) {
      selectedDeckId = 'all';
    }

    const totalAll = st.items.length;
    let html = `<button type="button" class="pill-btn ${selectedDeckId === 'all' ? 'active' : ''}" data-deck="all">📚 Tất cả các bộ (${totalAll})</button>`;

    st.decks.forEach((d) => {
      const cnt = st.items.filter((it) => it.deckId === d.id).length;
      html += `<button type="button" class="pill-btn ${selectedDeckId === d.id ? 'active' : ''}" data-deck="${d.id}">${escapeHTML(d.name)} (${cnt})</button>`;
    });

    bar.innerHTML = html;
    bar.querySelectorAll('.pill-btn').forEach((btn) => {
      btn.onclick = () => {
        selectedDeckId = btn.getAttribute('data-deck');
        renderAll();
      };
    });
  }

  function renderOverdueSection(st) {
    const sec = document.getElementById('rev-overdue-section');
    const countEl = document.getElementById('rev-overdue-count');
    const wrap = document.getElementById('rev-overdue-list');
    if (!sec || !wrap) return;

    const today = EP_Core.todayISO();
    const list = st.items.filter((it) => {
      if (it.completed) return false;
      if (selectedDeckId !== 'all' && it.deckId !== selectedDeckId) return false;
      return it.nextReview < today;
    }).sort((a, b) => a.nextReview.localeCompare(b.nextReview));

    if (!list.length) {
      sec.style.display = 'none';
      return;
    }

    sec.style.display = 'block';
    countEl.textContent = String(list.length);

    let rows = list.map((it) => {
      const lateDays = EP_Core.diffDaysISO(it.nextReview, today);
      return `
        <tr>
          <td><span class="badge badge-navy">${escapeHTML(getDeckName(st, it.deckId))}</span></td>
          <td><b>${escapeHTML(it.title)}</b></td>
          <td><span class="badge badge-bad">Trễ ${lateDays} ngày (${EP_Core.formatVNDate(it.nextReview)})</span></td>
          <td>Vòng ${it.rep}</td>
          <td>
            <div class="crud-actions">
              <button type="button" class="btn btn-good btn-xs" data-act="rev-good" data-id="${it.id}">✓ Nhớ tốt</button>
              <button type="button" class="btn btn-warn btn-xs" data-act="rev-hard" data-id="${it.id}">~ Hơi khó</button>
              <button type="button" class="btn btn-danger btn-xs" data-act="rev-again" data-id="${it.id}">✕ Quên</button>
            </div>
          </td>
        </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Bộ giáo trình</th>
            <th>Tên bài học</th>
            <th>Mức trễ hạn</th>
            <th>Lần ôn</th>
            <th>Xử lý ngay</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;

    bindActionButtons(wrap);
  }

  function renderDailyDispatcher(st) {
    const inpDate = document.getElementById('inp-rev-inspect-date');
    if (inpDate) inpDate.value = EP_Core.formatVNDate(inspectedDateISO);

    const summaryBar = document.getElementById('rev-day-summary-bar');
    const wrap = document.getElementById('rev-day-table-wrap');
    if (!summaryBar || !wrap) return;

    const today = EP_Core.todayISO();
    const cap = Number(st.settings.dailyCap || 4);
    const isToday = inspectedDateISO === today;

    const dayItems = st.items.filter((it) => {
      if (it.completed) return false;
      if (selectedDeckId !== 'all' && it.deckId !== selectedDeckId) return false;
      return it.nextReview === inspectedDateISO;
    });

    const isOverCap = dayItems.length > cap;
    const dateTag = isToday
      ? `<span class="badge badge-navy">📍 HÔM NAY (${EP_Core.formatVNDate(inspectedDateISO)})</span>`
      : `<span class="badge badge-warn">🔍 ĐANG KIỂM TRA NGÀY: ${EP_Core.formatVNDate(inspectedDateISO)}</span>`;

    const capTag = isOverCap
      ? `<span class="badge badge-bad">⚠️ Quá tải: ${dayItems.length}/${cap} bài</span>`
      : `<span class="badge badge-good">✅ Tải trọng: ${dayItems.length}/${cap} bài</span>`;

    const pushBtn = isOverCap
      ? `<button type="button" id="btn-push-overflow" class="btn btn-warn btn-xs">⏩ Dời ${dayItems.length - cap} bài dư sang ngày kế tiếp</button>`
      : '';

    summaryBar.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
        ${dateTag}
        ${capTag}
      </div>
      <div>${pushBtn}</div>`;

    const btnPush = document.getElementById('btn-push-overflow');
    if (btnPush) btnPush.onclick = pushExcessFromInspectedDate;

    if (!dayItems.length) {
      wrap.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);">Không có bài ôn tập nào vào ngày <b>${EP_Core.formatVNDate(inspectedDateISO)}</b>.</div>`;
      return;
    }

    const rows = dayItems.map((it) => `
      <tr>
        <td><span class="badge badge-navy">${escapeHTML(getDeckName(st, it.deckId))}</span></td>
        <td>
          <b>${escapeHTML(it.title)}</b>
          ${it.note ? `<div style="font-size:0.8rem;color:var(--text-muted);">${escapeHTML(it.note)}</div>` : ''}
        </td>
        <td>Vòng ${it.rep} · Cách ${it.interval} ngày</td>
        <td>
          <div class="crud-actions">
            <button type="button" class="btn btn-good btn-xs" data-act="rev-good" data-id="${it.id}">✓ Nhớ tốt</button>
            <button type="button" class="btn btn-warn btn-xs" data-act="rev-hard" data-id="${it.id}">~ Hơi khó</button>
            <button type="button" class="btn btn-danger btn-xs" data-act="rev-again" data-id="${it.id}">✕ Quên</button>
            <button type="button" class="crud-btn" data-act="edit-item" data-id="${it.id}" title="Sửa">✏️</button>
          </div>
        </td>
      </tr>`).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Bộ giáo trình</th>
            <th>Tên bài học</th>
            <th>Chu kỳ SM-2</th>
            <th>Đánh giá ôn tập</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;

    bindActionButtons(wrap);
  }

  function renderAllItemsOverview(st) {
    const wrap = document.getElementById('rev-all-items-wrap');
    if (!wrap) return;

    const filtered = st.items.filter((it) => selectedDeckId === 'all' || it.deckId === selectedDeckId);
    if (!filtered.length) {
      wrap.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);">Chưa có bài học nào trong danh sách. Bấm <b>➕ Thêm bài ôn mới</b> để bắt đầu.</div>`;
      return;
    }

    const today = EP_Core.todayISO();
    const rows = filtered.map((it) => {
      const globalIdx = st.items.findIndex((x) => x.id === it.id);
      let statusBadge = `<span class="badge badge-navy">📅 ${EP_Core.formatVNDate(it.nextReview)}</span>`;
      if (it.nextReview === today) statusBadge = `<span class="badge badge-warn">📍 Hôm nay (${EP_Core.formatVNDate(it.nextReview)})</span>`;
      else if (it.nextReview < today) statusBadge = `<span class="badge badge-bad">⚠️ Quá hạn (${EP_Core.formatVNDate(it.nextReview)})</span>`;

      return `
        <tr>
          <td><span class="badge badge-navy">${escapeHTML(getDeckName(st, it.deckId))}</span></td>
          <td>
            <b>${escapeHTML(it.title)}</b>
            ${it.note ? `<div style="font-size:0.8rem;color:var(--text-muted);">${escapeHTML(it.note)}</div>` : ''}
          </td>
          <td>Vòng <b>${it.rep}</b> (EF ${it.ef})</td>
          <td>${statusBadge}</td>
          <td>
            <div class="crud-actions">
              <button type="button" class="crud-btn" data-act="move-up" data-idx="${globalIdx}" ${globalIdx === 0 ? 'disabled' : ''} title="Di chuyển lên">⬆</button>
              <button type="button" class="crud-btn" data-act="move-down" data-idx="${globalIdx}" ${globalIdx === st.items.length - 1 ? 'disabled' : ''} title="Di chuyển xuống">⬇</button>
              <button type="button" class="crud-btn" data-act="edit-item" data-id="${it.id}" title="Sửa bài">✏️</button>
              <button type="button" class="crud-btn del" data-act="del-item" data-id="${it.id}" title="Xóa bài">🗑️</button>
            </div>
          </td>
        </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Bộ giáo trình</th>
            <th>Tên bài học</th>
            <th>Tiến độ vòng</th>
            <th>Ngày ôn kế tiếp</th>
            <th>Thao tác (Sửa / Di chuyển / Xóa)</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;

    bindActionButtons(wrap);
  }

  function bindActionButtons(container) {
    container.querySelectorAll('[data-act]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-act');
        const id = btn.getAttribute('data-id');
        const idx = Number(btn.getAttribute('data-idx'));

        if (act === 'rev-good') reviewLesson(id, 4);
        else if (act === 'rev-hard') reviewLesson(id, 3);
        else if (act === 'rev-again') reviewLesson(id, 1);
        else if (act === 'edit-item') openItemModal(id);
        else if (act === 'del-item') deleteReviewItem(id);
        else if (act === 'move-up') moveReviewItem(idx, -1);
        else if (act === 'move-down') moveReviewItem(idx, 1);
      };
    });
  }

  /* ========================================================================
     4. CRUD MODALS FOR ITEMS & DECKS
     ======================================================================== */
  function openItemModal(editId) {
    const st = getReviewState();
    const modal = document.getElementById('rev-item-modal');
    const titleEl = document.getElementById('rev-item-modal-title');
    const hidId = document.getElementById('hid-rev-item-id');
    const selDeck = document.getElementById('sel-rev-item-deck');
    const inpTitle = document.getElementById('inp-rev-item-title');
    const inpDate = document.getElementById('inp-rev-item-date');
    const inpRep = document.getElementById('inp-rev-item-rep');
    const inpNote = document.getElementById('inp-rev-item-note');

    selDeck.innerHTML = st.decks.map((d) => `<option value="${d.id}">${escapeHTML(d.name)}</option>`).join('');

    if (editId) {
      const it = st.items.find((x) => x.id === editId);
      if (!it) return;
      titleEl.textContent = '✏️ Chỉnh Sửa Bài Ôn Tập';
      hidId.value = it.id;
      selDeck.value = it.deckId;
      inpTitle.value = it.title;
      inpDate.value = EP_Core.formatVNDate(it.nextReview);
      inpRep.value = it.rep;
      inpNote.value = it.note || '';
    } else {
      titleEl.textContent = '➕ Thêm Bài Ôn Tập Mới';
      hidId.value = '';
      if (selectedDeckId !== 'all') selDeck.value = selectedDeckId;
      inpTitle.value = '';
      inpDate.value = EP_Core.formatVNDate(inspectedDateISO || EP_Core.todayISO());
      inpRep.value = '0';
      inpNote.value = '';
    }

    modal.classList.add('open');
  }

  function saveItemFromModal() {
    const st = getReviewState();
    const editId = document.getElementById('hid-rev-item-id').value;
    const deckId = document.getElementById('sel-rev-item-deck').value;
    const title = document.getElementById('inp-rev-item-title').value.trim();
    const dateVN = document.getElementById('inp-rev-item-date').value.trim();
    const rep = Math.max(0, Number(document.getElementById('inp-rev-item-rep').value || 0));
    const note = document.getElementById('inp-rev-item-note').value.trim();

    if (!title) {
      EP_Core.showToast('Vui lòng nhập tên bài học.');
      return;
    }
    const isoDate = EP_Core.parseVNDateToISO(dateVN);
    if (!isoDate) {
      EP_Core.showToast('Ngày không hợp lệ. Vui lòng nhập đúng định dạng DD/MM/YYYY.');
      return;
    }

    const cap = Number(st.settings.dailyCap || 4);
    const balancedDate = findBalancedDate(st.items, isoDate, cap, editId || null);

    if (editId) {
      const it = st.items.find((x) => x.id === editId);
      if (it) {
        it.deckId = deckId;
        it.title = title;
        it.nextReview = balancedDate;
        it.rep = rep;
        it.note = note;
      }
      commitReviewState(st, `Sửa bài "${title}"`);
    } else {
      st.items.push({
        id: 'rev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        deckId,
        title,
        nextReview: balancedDate,
        rep,
        interval: rep === 0 ? 1 : 6,
        ef: 2.5,
        note
      });
      commitReviewState(st, `Thêm bài "${title}"`);
    }

    document.getElementById('rev-item-modal').classList.remove('open');
    if (balancedDate !== isoDate) {
      EP_Core.showToast(`⚖️ Ngày ${EP_Core.formatVNDate(isoDate)} đã đạt trần ${cap} bài → Tự động xếp sang ${EP_Core.formatVNDate(balancedDate)}.`);
    } else {
      EP_Core.showToast(`💾 Đã lưu "${title}" (${EP_Core.formatVNDate(balancedDate)})`);
    }
  }

  function deleteReviewItem(itemId) {
    const st = getReviewState();
    const it = st.items.find((x) => x.id === itemId);
    if (!it) return;
    EP_Core.confirmAction(
      '🗑️ Xác Nhận Xóa Bài Ôn Tập',
      `Bạn có chắc chắn muốn xóa bài <b>${escapeHTML(it.title)}</b> khỏi danh sách ôn tập không?`,
      () => {
        st.items = st.items.filter((x) => x.id !== itemId);
        commitReviewState(st, `Xóa bài "${it.title}"`);
        EP_Core.showToast(`🗑️ Đã xóa "${it.title}"`);
      },
      true
    );
  }

  function moveReviewItem(idx, dir) {
    const st = getReviewState();
    const target = idx + dir;
    if (target < 0 || target >= st.items.length) return;
    const temp = st.items[idx];
    st.items[idx] = st.items[target];
    st.items[target] = temp;
    commitReviewState(st, `Di chuyển "${temp.title}"`);
  }

  function renderDeckCrudModal() {
    const st = getReviewState();
    const wrap = document.getElementById('rev-deck-crud-list');
    if (!wrap) return;

    const rows = st.decks.map((d, idx) => {
      const count = st.items.filter((x) => x.deckId === d.id).length;
      return `
        <tr>
          <td><b>${escapeHTML(d.name)}</b> <span style="color:var(--text-muted);font-size:0.82rem;">(${count} bài)</span></td>
          <td>
            <div class="crud-actions">
              <button type="button" class="crud-btn" data-dact="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>⬆</button>
              <button type="button" class="crud-btn" data-dact="down" data-idx="${idx}" ${idx === st.decks.length - 1 ? 'disabled' : ''}>⬇</button>
              <button type="button" class="crud-btn" data-dact="edit" data-id="${d.id}">✏️ Sửa</button>
              <button type="button" class="crud-btn del" data-dact="del" data-id="${d.id}" ${st.decks.length <= 1 ? 'disabled' : ''}>🗑️ Xóa</button>
            </div>
          </td>
        </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead><tr><th>Tên bộ giáo trình</th><th>Thao tác</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;

    wrap.querySelectorAll('[data-dact]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-dact');
        const id = btn.getAttribute('data-id');
        const idx = Number(btn.getAttribute('data-idx'));
        const cur = getReviewState();

        if (act === 'up' && idx > 0) {
          [cur.decks[idx - 1], cur.decks[idx]] = [cur.decks[idx], cur.decks[idx - 1]];
          commitReviewState(cur, 'Sắp xếp bộ giáo trình');
          renderDeckCrudModal();
        } else if (act === 'down' && idx < cur.decks.length - 1) {
          [cur.decks[idx + 1], cur.decks[idx]] = [cur.decks[idx], cur.decks[idx + 1]];
          commitReviewState(cur, 'Sắp xếp bộ giáo trình');
          renderDeckCrudModal();
        } else if (act === 'edit') {
          const deck = cur.decks.find((x) => x.id === id);
          if (!deck) return;
          const nextName = prompt('Nhập tên mới cho bộ giáo trình:', deck.name);
          if (nextName && nextName.trim()) {
            deck.name = nextName.trim();
            commitReviewState(cur, `Đổi tên bộ "${deck.name}"`);
            renderDeckCrudModal();
          }
        } else if (act === 'del' && cur.decks.length > 1) {
          const deck = cur.decks.find((x) => x.id === id);
          if (!deck) return;
          EP_Core.confirmAction(
            '🗑️ Xác Nhận Xóa Bộ Giáo Trình',
            `Xóa bộ <b>${escapeHTML(deck.name)}</b>? Các bài bên trong sẽ được chuyển về bộ đầu tiên để không mất dữ liệu.`,
            () => {
              const fallbackId = cur.decks.find((x) => x.id !== id).id;
              cur.items.forEach((it) => { if (it.deckId === id) it.deckId = fallbackId; });
              cur.decks = cur.decks.filter((x) => x.id !== id);
              commitReviewState(cur, `Xóa bộ "${deck.name}"`);
              renderDeckCrudModal();
            },
            true
          );
        }
      };
    });
  }

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderAll() {
    const st = getReviewState();
    const capInp = document.getElementById('inp-rev-daily-cap');
    if (capInp) capInp.value = st.settings.dailyCap;
    renderDeckFilterBar(st);
    renderOverdueSection(st);
    renderDailyDispatcher(st);
    renderAllItemsOverview(st);
    updateUndoButton();
  }

  /* ========================================================================
     5. BOOTSTRAP & EVENT WIRING
     ======================================================================== */
  function initReviewApp() {
    const inpInspect = document.getElementById('inp-rev-inspect-date');
    const inpItemDate = document.getElementById('inp-rev-item-date');

    [inpInspect, inpItemDate].forEach((el) => {
      if (el) {
        el.addEventListener('input', () => EP_Core.formatVNDateInputMask(el));
      }
    });

    if (inpInspect) {
      inpInspect.addEventListener('change', () => {
        const parsed = EP_Core.parseVNDateToISO(inpInspect.value);
        if (parsed) {
          inspectedDateISO = parsed;
          renderAll();
        } else {
          EP_Core.showToast('Định dạng ngày phải là DD/MM/YYYY.');
          inpInspect.value = EP_Core.formatVNDate(inspectedDateISO);
        }
      });
    }

    document.getElementById('btn-rev-prev-day').onclick = () => {
      inspectedDateISO = EP_Core.addDaysISO(inspectedDateISO, -1);
      renderAll();
    };
    document.getElementById('btn-rev-next-day').onclick = () => {
      inspectedDateISO = EP_Core.addDaysISO(inspectedDateISO, 1);
      renderAll();
    };
    document.getElementById('btn-rev-today').onclick = () => {
      inspectedDateISO = EP_Core.todayISO();
      renderAll();
    };

    document.getElementById('btn-save-rev-cap').onclick = () => {
      const val = Math.max(1, Math.min(30, Number(document.getElementById('inp-rev-daily-cap').value || 4)));
      const st = getReviewState();
      st.settings.dailyCap = val;
      commitReviewState(st, `Đặt giới hạn ${val} bài/ngày`);
      EP_Core.showToast(`💾 Đã lưu giới hạn tối đa ${val} bài ôn/ngày.`);
    };

    document.getElementById('btn-reschedule-overdue').onclick = rescheduleAllOverdue;
    document.getElementById('btn-open-add-item').onclick = () => openItemModal(null);
    document.getElementById('btn-close-item-modal').onclick = () => document.getElementById('rev-item-modal').classList.remove('open');
    document.getElementById('btn-cancel-item-modal').onclick = () => document.getElementById('rev-item-modal').classList.remove('open');
    document.getElementById('btn-save-item-modal').onclick = saveItemFromModal;

    document.getElementById('btn-open-deck-modal').onclick = () => {
      renderDeckCrudModal();
      document.getElementById('rev-deck-modal').classList.add('open');
    };
    document.getElementById('btn-close-deck-modal').onclick = () => document.getElementById('rev-deck-modal').classList.remove('open');
    document.getElementById('btn-done-deck-modal').onclick = () => document.getElementById('rev-deck-modal').classList.remove('open');

    document.getElementById('btn-add-deck').onclick = () => {
      const inp = document.getElementById('inp-new-deck-name');
      const name = inp.value.trim();
      if (!name) return;
      const st = getReviewState();
      st.decks.push({ id: 'deck_' + Date.now(), name });
      inp.value = '';
      commitReviewState(st, `Thêm bộ "${name}"`);
      renderDeckCrudModal();
    };

    document.getElementById('btn-rev-undo').onclick = performUndo;

    document.getElementById('btn-rev-reset').onclick = () => {
      EP_Core.confirmAction(
        '⚠️ Xác Nhận Làm Trắng Dữ Liệu Review Tracker',
        'Toàn bộ danh sách bài ôn tập sẽ bị xóa trắng về mặc định. Bạn vẫn có thể bấm Hoàn tác ngay sau đó nếu đổi ý.',
        () => {
          commitReviewState(createDefaultReviewState(), 'Làm trắng dữ liệu Review Tracker');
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
