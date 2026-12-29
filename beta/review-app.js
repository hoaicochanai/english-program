(function () {
  'use strict';

  const C = window.EP_Core;
  if (!C) return;

  let dcModalBusy = false;
  let dcStep = 1;
  let dcCallback = null;

  function uid(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ========================================================================
     1. LOCAL TIMEZONE (+07:00) HELPERS
     ======================================================================== */
  function getLocalParts(dateObj) {
    const d = dateObj || new Date();
    const utcMs = d.getTime() + d.getTimezoneOffset() * 60000;
    const vnDate = new Date(utcMs + 7 * 3600000);
    const y = vnDate.getUTCFullYear();
    const m = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
    const day = String(vnDate.getUTCDate()).padStart(2, '0');
    return {
      iso: `${y}-${m}-${day}`,
      dow: vnDate.getUTCDay(),
      vnDate
    };
  }

  function getTodayLocalISO() {
    return getLocalParts(new Date()).iso;
  }

  function parseISOToLocalParts(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
    if (!m) return getLocalParts(new Date());
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0));
    return {
      iso: `${m[1]}-${m[2]}-${m[3]}`,
      dow: d.getUTCDay(),
      vnDate: d
    };
  }

  function addDaysLocalISO(iso, deltaDays) {
    const p = parseISOToLocalParts(iso);
    const next = new Date(p.vnDate.getTime() + Number(deltaDays || 0) * 86400000);
    const y = next.getUTCFullYear();
    const m = String(next.getUTCMonth() + 1).padStart(2, '0');
    const d = String(next.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getCurrentWeekDaysISO(todayISO) {
    const p = parseISOToLocalParts(todayISO);
    const offsetFromMon = p.dow === 0 ? 6 : p.dow - 1;
    const mondayISO = addDaysLocalISO(todayISO, -offsetFromMon);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const dIso = addDaysLocalISO(mondayISO, i);
      const dp = parseISOToLocalParts(dIso);
      days.push({ iso: dIso, dow: dp.dow });
    }
    return days;
  }

  function isDateAllowedByOption(iso, settings) {
    const dow = parseISOToLocalParts(iso).dow;
    const opt = (settings && settings.weekOption) || 'opt2';
    if (opt === 'opt3') return true;
    if (opt === 'opt1') {
      const targetDow = Number(settings.opt1Day !== undefined ? settings.opt1Day : 0);
      return dow === targetDow;
    }
    return dow === 6 || dow === 0;
  }

  function getDayLabelVN(dow, lang) {
    const vi = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    const en = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return lang === 'en' ? en[dow] : vi[dow];
  }

  function getOptionSummaryText(settings, lang) {
    const opt = (settings && settings.weekOption) || 'opt2';
    if (opt === 'opt3') {
      return lang === 'en' ? 'Option 3: All 7 days (Mon–Sun)' : 'Option 3: Cả 7 ngày/tuần (T2–CN)';
    }
    if (opt === 'opt1') {
      const targetDow = Number(settings.opt1Day !== undefined ? settings.opt1Day : 0);
      if (lang === 'en') {
        return targetDow === 6 ? 'Option 1: Saturday only' : 'Option 1: Sunday only';
      }
      return targetDow === 6 ? 'Option 1: Chỉ Thứ 7 hằng tuần' : 'Option 1: Chỉ Chủ Nhật hằng tuần';
    }
    return lang === 'en' ? 'Option 2: Sat & Sun' : 'Option 2: Thứ 7 & Chủ Nhật';
  }

  /* ========================================================================
     2. SAFE STATE & AUTO-MIGRATION (PARENTS -> DECKS -> ITEMS)
     ======================================================================== */
  function ensureReviewState() {
    const db = C.getMasterDB();
    let changed = false;

    if (!db.review || typeof db.review !== 'object') {
      const pEffortless = uid('parent');
      const dOrig = uid('deck');
      const dFlow = uid('deck');
      const dPower = uid('deck');
      db.review = {
        parents: [{ id: pEffortless, name: 'Effortless English' }],
        decks: [
          { id: dOrig, parentId: pEffortless, name: 'Original' },
          { id: dFlow, parentId: pEffortless, name: 'Flow' },
          { id: dPower, parentId: pEffortless, name: 'Power' }
        ],
        activeParentIds: [pEffortless],
        lastSelectedDeckId: dFlow,
        items: [],
        settings: {
          weekOption: 'opt2',
          opt1Day: 0,
          targetCycles: 5,
          baseDays: 1
        }
      };
      changed = true;
    }

    const r = db.review;
    if (!Array.isArray(r.parents) || !r.parents.length) {
      r.parents = [{ id: uid('parent'), name: 'Effortless English' }];
      changed = true;
    }

    if (!Array.isArray(r.decks)) {
      r.decks = [];
      changed = true;
    }

    const validParentIds = new Set(r.parents.map(p => p.id));
    r.decks.forEach(d => {
      if (!validParentIds.has(d.parentId)) {
        d.parentId = r.parents[0].id;
        changed = true;
      }
    });

    if (!r.decks.length) {
      r.decks.push({ id: uid('deck'), parentId: r.parents[0].id, name: 'General' });
      changed = true;
    }

    if (!Array.isArray(r.activeParentIds)) {
      if (Array.isArray(r.activeDeckIds) && r.activeDeckIds.length) {
        const pSet = new Set();
        r.activeDeckIds.forEach(did => {
          const dk = r.decks.find(x => x.id === did);
          if (dk) pSet.add(dk.parentId);
        });
        r.activeParentIds = Array.from(pSet);
      } else {
        r.activeParentIds = r.parents.map(p => p.id);
      }
      changed = true;
    } else {
      const filteredParents = r.activeParentIds.filter(pid => validParentIds.has(pid));
      if (filteredParents.length !== r.activeParentIds.length) {
        r.activeParentIds = filteredParents;
        changed = true;
      }
    }

    if (!r.lastSelectedDeckId || !r.decks.some(d => d.id === r.lastSelectedDeckId)) {
      r.lastSelectedDeckId = r.decks[0].id;
      changed = true;
    }

    if (!Array.isArray(r.items)) {
      r.items = [];
      changed = true;
    }

    if (!r.settings || typeof r.settings !== 'object') {
      r.settings = { weekOption: 'opt2', opt1Day: 0, targetCycles: 5, baseDays: 1 };
      changed = true;
    }
    if (!['opt1', 'opt2', 'opt3'].includes(r.settings.weekOption)) {
      r.settings.weekOption = 'opt2';
      changed = true;
    }
    if (r.settings.opt1Day !== 0 && r.settings.opt1Day !== 6) {
      r.settings.opt1Day = Number(r.settings.opt1Day) === 6 ? 6 : 0;
      changed = true;
    }
    if (!r.settings.targetCycles || Number(r.settings.targetCycles) < 1) {
      r.settings.targetCycles = 5;
      changed = true;
    }
    if (!r.settings.baseDays || Number(r.settings.baseDays) < 1) {
      r.settings.baseDays = 1;
      changed = true;
    }

    const seenPriorityParents = new Set();
    const deckToParent = new Map(r.decks.map(d => [d.id, d.parentId]));
    r.items.forEach(it => {
      if (it.completed && it.isPriority) {
        it.isPriority = false;
        changed = true;
      } else if (it.isPriority) {
        const pid = deckToParent.get(it.deckId);
        if (!pid || seenPriorityParents.has(pid)) {
          it.isPriority = false;
          changed = true;
        } else {
          seenPriorityParents.add(pid);
        }
      }
    });

    if (changed) {
      C.saveMasterDB(db, true);
    }
    return db;
  }

  function getDeckInfo(r, deckId) {
    const d = r.decks.find(x => x.id === deckId);
    if (!d) return { deckName: '—', parentName: '—', parentId: '', fullLabel: '—' };
    const p = r.parents.find(x => x.id === d.parentId);
    const parentName = p ? p.name : '—';
    return {
      deckName: d.name,
      parentName,
      parentId: d.parentId,
      fullLabel: `${parentName} › ${d.name}`
    };
  }

  /* ========================================================================
     3. DOUBLE CONFIRM MODAL (ANTI DOUBLE-CLICK STACKING)
     ======================================================================== */
  function closeDoubleConfirm() {
    const modal = document.getElementById('modal-rev-double-confirm');
    if (modal) modal.classList.remove('open');
    dcModalBusy = false;
    dcStep = 1;
    dcCallback = null;
  }

  function openDoubleConfirm(title, step1Html, step2Html, onConfirmed) {
    if (dcModalBusy) return;
    const modal = document.getElementById('modal-rev-double-confirm');
    if (!modal) {
      if (window.confirm(step1Html.replace(/<[^>]+>/g, '')) && window.confirm(step2Html.replace(/<[^>]+>/g, ''))) {
        onConfirmed();
      }
      return;
    }

    dcModalBusy = true;
    dcStep = 1;
    dcCallback = onConfirmed;

    const titleEl = document.getElementById('rev-dc-title');
    const badgeEl = document.getElementById('rev-dc-step-badge');
    const msgEl = document.getElementById('rev-dc-message');
    const nextBtn = document.getElementById('btn-rev-dc-next');
    const cancelBtn = document.getElementById('btn-rev-dc-cancel');
    const closeBtn = document.getElementById('btn-rev-dc-close');

    titleEl.textContent = title;
    badgeEl.textContent = 'Xác nhận lần 1 / 2';
    badgeEl.className = 'badge badge-warn';
    msgEl.innerHTML = step1Html;
    nextBtn.textContent = 'Tiếp tục tới Bước 2 →';
    nextBtn.className = 'btn btn-outline';

    modal.classList.add('open');

    cancelBtn.onclick = closeDoubleConfirm;
    closeBtn.onclick = closeDoubleConfirm;
    nextBtn.onclick = () => {
      if (dcStep === 1) {
        dcStep = 2;
        badgeEl.textContent = 'Xác nhận lần 2 / 2 (Chốt thao tác)';
        badgeEl.className = 'badge badge-danger';
        msgEl.innerHTML = step2Html;
        nextBtn.textContent = '✅ Xác nhận thực hiện ngay';
        nextBtn.className = 'btn btn-danger';
      } else if (dcStep === 2) {
        const fn = dcCallback;
        closeDoubleConfirm();
        if (typeof fn === 'function') fn();
      }
    };
  }

  /* ========================================================================
     4. SINGLE-ITEM-PER-PARENT DAILY & WEEKLY SEQUENTIAL ORCHESTRATOR
     - Max 1 lesson per selected Parent per day.
     - Once a Parent has 1 graded lesson today (lastReview === todayISO),
       that Parent is DONE for today (no 2nd lesson pushed).
     - Selection order within each Parent:
       1) Exclusive Priority (⭐) item (if due <= targetDateISO)
       2) Overdue deepest (earliest nextReview) + Interleaving different child deck
          from the most recently reviewed child deck of that Parent.
     ======================================================================== */
  function getLastReviewedDeckForParent(r, parentId) {
    const childIds = new Set(r.decks.filter(d => d.parentId === parentId).map(d => d.id));
    let latestDate = '';
    let latestDeckId = '';
    r.items.forEach(it => {
      if (childIds.has(it.deckId) && it.lastReview && it.lastReview >= latestDate) {
        latestDate = it.lastReview;
        latestDeckId = it.deckId;
      }
    });
    return latestDeckId;
  }

  function hasParentCompletedToday(r, parentId, todayISO) {
    const childIds = new Set(r.decks.filter(d => d.parentId === parentId).map(d => d.id));
    return r.items.some(it => childIds.has(it.deckId) && it.lastReview === todayISO);
  }

  function pickOneLessonForParent(r, parent, targetDateISO, excludedItemIds, lastDeckIdHint) {
    const childDecks = r.decks.filter(d => d.parentId === parent.id);
    if (!childDecks.length) return null;

    const deckMap = new Map(childDecks.map(d => [d.id, d]));
    const candidates = r.items.filter(it => {
      if (it.completed) return false;
      if (excludedItemIds && excludedItemIds.has(it.id)) return false;
      if (!deckMap.has(it.deckId)) return false;
      if (it.lastReview && it.lastReview >= targetDateISO) return false;
      return !it.nextReview || it.nextReview <= targetDateISO;
    });

    if (!candidates.length) return null;

    // 1. Exclusive Priority (⭐) always wins first
    const prio = candidates.find(it => Boolean(it.isPriority));
    if (prio) {
      const dk = deckMap.get(prio.deckId);
      return {
        item: prio,
        parentId: parent.id,
        parentName: parent.name,
        childName: dk ? dk.name : '—',
        reason: '⭐ Ưu tiên độc quyền của Bộ Lớn — chọn duy nhất 1 bài ưu tiên hôm nay.'
      };
    }

    // 2. Sort by earliest due date -> fewest cycles -> different child deck from last reviewed
    const prevDeckId = lastDeckIdHint !== undefined ? lastDeckIdHint : getLastReviewedDeckForParent(r, parent.id);

    candidates.sort((a, b) => {
      const dueA = a.nextReview || '0000-00-00';
      const dueB = b.nextReview || '0000-00-00';
      if (dueA !== dueB) return dueA.localeCompare(dueB);

      const diffDeckA = a.deckId !== prevDeckId ? 0 : 1;
      const diffDeckB = b.deckId !== prevDeckId ? 0 : 1;
      if (diffDeckA !== diffDeckB) return diffDeckA - diffDeckB;

      return Number(a.reps || 0) - Number(b.reps || 0);
    });

    const chosen = candidates[0];
    const dk = deckMap.get(chosen.deckId);
    const interleaved = prevDeckId && chosen.deckId !== prevDeckId;
    const reason = interleaved
      ? `Luân phiên sang giáo trình con khác (${dk ? dk.name : ''}) • Đến hạn lặp lại SM-2.`
      : 'Bài đến hạn lâu nhất của Bộ Lớn • Chu kỳ lặp lại ngắt quãng SM-2.';

    return {
      item: chosen,
      parentId: parent.id,
      parentName: parent.name,
      childName: dk ? dk.name : '—',
      reason
    };
  }

  function buildTodayQueue(r, todayISO) {
    const activeParentSet = new Set(r.activeParentIds || []);
    if (!activeParentSet.size) return { entries: [], doneParentsCount: 0 };

    const entries = [];
    let doneParentsCount = 0;

    r.parents.forEach(p => {
      if (!activeParentSet.has(p.id)) return;
      if (hasParentCompletedToday(r, p.id, todayISO)) {
        doneParentsCount++;
        return;
      }
      const picked = pickOneLessonForParent(r, p, todayISO, null, undefined);
      if (picked) entries.push(picked);
    });

    // Priority items sit at top across selected parents
    entries.sort((a, b) => {
      const pa = a.item.isPriority ? 0 : 1;
      const pb = b.item.isPriority ? 0 : 1;
      return pa - pb;
    });

    return { entries, doneParentsCount };
  }

  function buildWeeklySequentialPlan(r, todayISO) {
    const weekDays = getCurrentWeekDaysISO(todayISO);
    const activeParentSet = new Set(r.activeParentIds || []);
    const activeParents = r.parents.filter(p => activeParentSet.has(p.id));

    const simulatedExcludedIds = new Set();
    const simulatedLastDeckByParent = new Map();
    activeParents.forEach(p => {
      simulatedLastDeckByParent.set(p.id, getLastReviewedDeckForParent(r, p.id));
    });

    return weekDays.map(dayObj => {
      const allowed = isDateAllowedByOption(dayObj.iso, r.settings);
      const isToday = dayObj.iso === todayISO;
      const isPast = dayObj.iso < todayISO;

      if (!allowed || isPast || !activeParents.length) {
        return { ...dayObj, allowed, isToday, isPast, entries: [], completedTodayTitles: [] };
      }

      const dayEntries = [];
      const completedTodayTitles = [];

      activeParents.forEach(p => {
        if (isToday && hasParentCompletedToday(r, p.id, todayISO)) {
          const childIds = new Set(r.decks.filter(d => d.parentId === p.id).map(d => d.id));
          const doneIt = r.items.find(it => childIds.has(it.deckId) && it.lastReview === todayISO);
          if (doneIt) {
            const dk = r.decks.find(d => d.id === doneIt.deckId);
            completedTodayTitles.push({ parentName: p.name, childName: dk ? dk.name : '', title: doneIt.title });
          }
          return;
        }

        const lastDeckHint = simulatedLastDeckByParent.get(p.id);
        const picked = pickOneLessonForParent(r, p, dayObj.iso, simulatedExcludedIds, lastDeckHint);
        if (picked) {
          dayEntries.push(picked);
          simulatedExcludedIds.add(picked.item.id);
          simulatedLastDeckByParent.set(p.id, picked.item.deckId);
        }
      });

      dayEntries.sort((a, b) => (a.item.isPriority ? 0 : 1) - (b.item.isPriority ? 0 : 1));
      return { ...dayObj, allowed, isToday, isPast, entries: dayEntries, completedTodayTitles };
    });
  }

  /* ========================================================================
     5. UI RENDERING
     ======================================================================== */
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
    const todayISO = getTodayLocalISO();
    const isTodayAllowed = isDateAllowedByOption(todayISO, r.settings);

    const activeParentSet = new Set(r.activeParentIds);
    const { entries: todayEntries, doneParentsCount } = buildTodayQueue(r, todayISO);
    const masteredCount = r.items.filter(it => it.completed).length;

    const kpiDue = document.getElementById('rev-kpi-due');
    const kpiQuota = document.getElementById('rev-kpi-quota');
    const kpiMastered = document.getElementById('rev-kpi-mastered');

    if (kpiDue) {
      if (doneParentsCount > 0 && todayEntries.length === 0) {
        kpiDue.textContent = lang === 'en' ? `Done (${doneParentsCount} parent)` : `Đã chốt (${doneParentsCount} Bộ Lớn)`;
      } else {
        kpiDue.textContent = lang === 'en' ? `${todayEntries.length} lesson` : `${todayEntries.length} bài`;
      }
    }
    if (kpiQuota) {
      kpiQuota.textContent = `${getOptionSummaryText(r.settings, lang)} • ${r.settings.targetCycles} vòng`;
    }
    if (kpiMastered) {
      kpiMastered.textContent = lang === 'en'
        ? `${masteredCount} / ${r.items.length} mastered`
        : `${masteredCount} / ${r.items.length} bài`;
    }

    // Active Parents Bar
    const parentBar = document.getElementById('rev-active-parents-bar');
    if (parentBar) {
      parentBar.innerHTML = r.parents.map(p => {
        const checked = activeParentSet.has(p.id);
        const childDecks = r.decks.filter(d => d.parentId === p.id);
        const childIds = new Set(childDecks.map(d => d.id));
        const totalDueInParent = r.items.filter(it => !it.completed && childIds.has(it.deckId) && (!it.nextReview || it.nextReview <= todayISO)).length;
        const doneToday = hasParentCompletedToday(r, p.id, todayISO);
        const hasPriority = r.items.some(it => !it.completed && childIds.has(it.deckId) && it.isPriority);

        return `
          <label style="display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:6px;border:1.5px solid ${checked ? 'var(--navy)' : 'var(--border)'};background:${checked ? 'var(--navy-tint)' : '#fff'};cursor:pointer;font-size:0.86rem;font-weight:700;color:var(--navy);">
            <input type="checkbox" data-toggle-parent="${p.id}" ${checked ? 'checked' : ''} />
            <span>📁 ${escapeHTML(p.name)}</span>
            <span style="font-weight:400;font-size:0.78rem;color:var(--text-muted);">(${childDecks.length} con)</span>
            ${hasPriority ? '<span title="Có 1 bài Ưu tiên">⭐</span>' : ''}
            ${doneToday
              ? '<span class="badge badge-good">✅ Xong hôm nay</span>'
              : `<span class="badge ${totalDueInParent > 0 ? 'badge-warn' : 'badge-navy'}">${totalDueInParent > 0 ? '1 bài hôm nay (kho ' + totalDueInParent + ')' : '0 bài'}</span>`}
          </label>`;
      }).join('');

      parentBar.querySelectorAll('[data-toggle-parent]').forEach(chk => {
        chk.onchange = () => {
          const pid = chk.getAttribute('data-toggle-parent');
          const cur = ensureReviewState();
          const set = new Set(cur.review.activeParentIds);
          if (chk.checked) set.add(pid);
          else set.delete(pid);
          cur.review.activeParentIds = Array.from(set);
          C.saveMasterDB(cur);
          renderAll();
        };
      });
    }

    const prioHintEl = document.getElementById('rev-priority-hint');
    if (prioHintEl) {
      const activePrioCount = todayEntries.filter(x => x.item.isPriority).length;
      if (activeParentSet.size === 0) {
        prioHintEl.textContent = '⚠️ Chưa chọn Bộ Lớn nào cho phiên này (hàng đợi = 0).';
      } else if (activePrioCount > 0) {
        prioHintEl.textContent = `⭐ Đang bật ${activePrioCount} bài Ưu tiên độc quyền trong các Bộ Lớn đã chọn (luôn xếp đầu).`;
      } else {
        prioHintEl.textContent = '';
      }
    }

    const statusBadge = document.getElementById('rev-today-status-badge');
    const lockBanner = document.getElementById('rev-lock-banner');
    const todayDowLabel = getDayLabelVN(parseISOToLocalParts(todayISO).dow, lang);

    if (statusBadge) {
      statusBadge.textContent = isTodayAllowed
        ? `🟢 ${todayDowLabel} (${C.formatVNDate(todayISO)}) • Mở chấm điểm`
        : `🔒 ${todayDowLabel} (${C.formatVNDate(todayISO)}) • Ngoài lịch Option`;
      statusBadge.className = isTodayAllowed ? 'badge badge-good' : 'badge badge-warn';
    }

    if (lockBanner) {
      if (!isTodayAllowed && activeParentSet.size > 0) {
        lockBanner.style.display = 'block';
        lockBanner.innerHTML = `🔒 <b>Chế độ Khóa cứng (Ngày ngoài Option):</b> Hôm nay là <b>${todayDowLabel}</b> — không thuộc lịch ôn (${getOptionSummaryText(r.settings, lang)}). Hệ thống chỉ hiển thị bài dự kiến và khóa toàn bộ nút chấm điểm để không làm lệch chu kỳ SM-2.`;
      } else {
        lockBanner.style.display = 'none';
      }
    }

    // Today's Queue (Strictly 1 lesson per selected Parent; once graded today -> done for today)
    const queueContainer = document.getElementById('rev-due-list-container');
    if (queueContainer) {
      if (!activeParentSet.size) {
        queueContainer.innerHTML = `<div style="padding:20px;text-align:center;color:var(--danger);font-weight:700;background:#FFF5F5;border-radius:6px;">
          ⚠️ Chưa chọn Bộ Lớn cho phiên này. Vui lòng tick chọn ít nhất 1 Bộ Lớn ở khung phía trên.
        </div>`;
      } else if (!todayEntries.length && doneParentsCount > 0) {
        queueContainer.innerHTML = `<div style="padding:20px;text-align:center;color:var(--good);font-weight:700;background:var(--good-bg);border:1px solid #6EE7B7;border-radius:6px;">
          ✅ Tuyệt vời! Bạn đã hoàn thành xong bài ôn tập duy nhất của hôm nay cho toàn bộ Bộ Lớn đã chọn. Hẹn gặp lại vào ngày ôn kế tiếp!
        </div>`;
      } else if (!todayEntries.length) {
        queueContainer.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);font-weight:600;">
          🎉 Hôm nay không có bài nào đến hạn trong các Bộ Lớn đang chọn!
        </div>`;
      } else {
        queueContainer.innerHTML = todayEntries.map(entry => {
          const it = entry.item;
          const cyc = Number(it.reps || 0);
          const target = Number(r.settings.targetCycles || 5);
          const lockedAttr = isTodayAllowed ? '' : 'disabled style="opacity:0.45;cursor:not-allowed;"';
          const borderStyle = it.isPriority ? 'border-left:4px solid #D97706;background:#FFFBEB;' : 'border-left:4px solid var(--navy);background:#fff;';

          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 14px;border:1px solid var(--border-light);${borderStyle}border-radius:6px;margin-bottom:8px;">
              <div style="flex:1;min-width:240px;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
                  ${it.isPriority ? '<span class="badge badge-warn">⭐ Ưu tiên</span>' : ''}
                  <span class="badge badge-navy">📘 ${escapeHTML(entry.childName)}</span>
                  <span style="font-size:0.78rem;color:var(--text-muted);">(${escapeHTML(entry.parentName)})</span>
                  <span class="badge badge-subtle">Vòng ${cyc}/${target}</span>
                  <span style="font-size:0.78rem;color:var(--text-muted);">Hạn: ${C.formatVNDate(it.nextReview || todayISO)}</span>
                </div>
                <div style="font-weight:700;font-size:0.98rem;color:#1A1A1A;">${escapeHTML(it.title)}</div>
                <div style="font-size:0.82rem;color:var(--navy);margin-top:2px;">💡 ${escapeHTML(entry.reason)}</div>
                ${it.note ? `<div style="font-size:0.8rem;color:var(--text-muted);margin-top:2px;">📝 ${escapeHTML(it.note)}</div>` : ''}
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-xs btn-danger" data-grade-id="${it.id}" data-grade="hard" ${lockedAttr}>
                  ${isTodayAllowed ? 'Khó (1 ngày)' : '🔒 Khó'}
                </button>
                <button type="button" class="btn btn-xs btn-outline" data-grade-id="${it.id}" data-grade="good" ${lockedAttr}>
                  ${isTodayAllowed ? 'Vừa (Đúng lịch)' : '🔒 Vừa'}
                </button>
                <button type="button" class="btn btn-xs" data-grade-id="${it.id}" data-grade="easy" ${lockedAttr}>
                  ${isTodayAllowed ? 'Dễ (Giãn xa)' : '🔒 Dễ'}
                </button>
              </div>
            </div>`;
        }).join('');

        if (isTodayAllowed) {
          queueContainer.querySelectorAll('[data-grade-id]').forEach(btn => {
            btn.onclick = () => gradeItem(btn.getAttribute('data-grade-id'), btn.getAttribute('data-grade'));
          });
        }
      }
    }

    renderWeeklyPreview(r, todayISO, lang);

    // Tab 2 Add & Hierarchy
    const addDeckSel = document.getElementById('rev-add-deck');
    if (addDeckSel) {
      addDeckSel.innerHTML = r.decks.map(d => {
        const info = getDeckInfo(r, d.id);
        return `<option value="${d.id}" ${d.id === r.lastSelectedDeckId ? 'selected' : ''}>${escapeHTML(info.fullLabel)}</option>`;
      }).join('');
      addDeckSel.onchange = () => {
        const cur = ensureReviewState();
        cur.review.lastSelectedDeckId = addDeckSel.value;
        C.saveMasterDB(cur, true);
      };
    }

    const addDateInp = document.getElementById('rev-add-date');
    if (addDateInp && !addDateInp.value) {
      addDateInp.value = C.formatVNDate(todayISO);
    }

    const parentSel = document.getElementById('rev-child-parent-select');
    if (parentSel) {
      parentSel.innerHTML = r.parents.map(p => `<option value="${p.id}">${escapeHTML(p.name)}</option>`).join('');
    }

    const treeEl = document.getElementById('rev-hierarchy-tree');
    if (treeEl) {
      treeEl.innerHTML = r.parents.map(p => {
        const children = r.decks.filter(d => d.parentId === p.id);
        return `
          <div style="border:1px solid var(--border-light);border-radius:6px;padding:8px 10px;margin-bottom:8px;background:#FAFCFF;">
            <div style="display:flex;align-items:center;justify-content:space-between;font-weight:700;color:var(--navy);margin-bottom:6px;">
              <span>📁 ${escapeHTML(p.name)}</span>
              ${r.parents.length > 1 ? `<button type="button" class="btn btn-xs btn-subtle" data-del-parent="${p.id}">✖ Xóa Bộ Lớn</button>` : ''}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${children.map(c => `
                <span class="badge badge-navy" style="display:inline-flex;align-items:center;gap:5px;">
                  📘 ${escapeHTML(c.name)}
                  ${r.decks.length > 1 ? `<button type="button" style="border:none;background:none;color:var(--danger);cursor:pointer;font-weight:700;padding:0;" data-del-deck="${c.id}" title="Xóa giáo trình con">×</button>` : ''}
                </span>`).join('')}
            </div>
          </div>`;
      }).join('');

      treeEl.querySelectorAll('[data-del-parent]').forEach(btn => {
        btn.onclick = () => deleteParentWithDoubleConfirm(btn.getAttribute('data-del-parent'));
      });
      treeEl.querySelectorAll('[data-del-deck]').forEach(btn => {
        btn.onclick = () => deleteDeckWithDoubleConfirm(btn.getAttribute('data-del-deck'));
      });
    }

    // Tab 3 Settings & Library
    document.querySelectorAll('input[name="rev-week-opt"]').forEach(rad => {
      rad.checked = rad.value === r.settings.weekOption;
    });
    const opt1Sel = document.getElementById('rev-opt1-day');
    if (opt1Sel) opt1Sel.value = String(r.settings.opt1Day !== undefined ? r.settings.opt1Day : 0);

    const cfgCycles = document.getElementById('rev-cfg-cycles');
    const cfgBase = document.getElementById('rev-cfg-base-days');
    if (cfgCycles) cfgCycles.value = r.settings.targetCycles || 5;
    if (cfgBase) cfgBase.value = r.settings.baseDays || 1;

    const libDeckSel = document.getElementById('rev-lib-filter-deck');
    if (libDeckSel) {
      const prevVal = libDeckSel.value || 'all';
      libDeckSel.innerHTML = `<option value="all">${lang === 'en' ? 'All Curricula' : 'Tất cả giáo trình'}</option>` +
        r.decks.map(d => `<option value="${d.id}">${escapeHTML(getDeckInfo(r, d.id).fullLabel)}</option>`).join('');
      libDeckSel.value = prevVal;
    }

    renderLibraryTable(r);
  }

  function renderWeeklyPreview(r, todayISO, lang) {
    const wrap = document.getElementById('rev-weekly-preview-wrap');
    const rangeLabel = document.getElementById('rev-week-range-label');
    if (!wrap) return;

    const planDays = buildWeeklySequentialPlan(r, todayISO);
    if (rangeLabel && planDays.length === 7) {
      rangeLabel.textContent = `${C.formatVNDate(planDays[0].iso)} – ${C.formatVNDate(planDays[6].iso)} (+07:00)`;
    }

    const activeParentSet = new Set(r.activeParentIds || []);
    if (!activeParentSet.size) {
      wrap.innerHTML = `<div style="padding:12px;color:var(--text-muted);font-size:0.86rem;">Chưa chọn Bộ Lớn nên kế hoạch xem trước tuần đang trống.</div>`;
      return;
    }

    const rowsHtml = planDays.map(dayObj => {
      const dayLabel = getDayLabelVN(dayObj.dow, lang);
      const rowBg = dayObj.isToday ? 'background:#EFF6FF;' : (dayObj.allowed ? 'background:#fff;' : 'background:#F8FAFC;');

      let statusCell = '';
      if (!dayObj.allowed) {
        statusCell = `<span class="badge badge-subtle">🔒 Ngoài Option (Khóa cứng)</span>`;
      } else if (dayObj.isPast) {
        statusCell = `<span class="badge badge-subtle">Đã qua (Không ôn bù)</span>`;
      } else {
        const parts = [];
        dayObj.completedTodayTitles.forEach(done => {
          parts.push(`<div style="font-size:0.83rem;color:var(--good);font-weight:700;margin-bottom:3px;">✅ [${escapeHTML(done.parentName)} › ${escapeHTML(done.childName)}] ${escapeHTML(done.title)} — Đã hoàn thành hôm nay</div>`);
        });
        dayObj.entries.forEach(e => {
          parts.push(`
            <div style="font-size:0.83rem;margin-bottom:3px;">
              ${e.item.isPriority ? '⭐ ' : '• '}<b>${escapeHTML(e.childName)}</b>: ${escapeHTML(e.item.title)}
              <span style="color:var(--text-muted);font-size:0.78rem;">(${escapeHTML(e.reason)})</span>
            </div>`);
        });
        statusCell = parts.length
          ? parts.join('')
          : `<span style="font-size:0.83rem;color:var(--text-muted);">Không có bài đến hạn</span>`;
      }

      return `
        <tr style="${rowBg}">
          <td style="font-weight:700;white-space:nowrap;">
            ${dayLabel} ${dayObj.isToday ? '<span class="badge badge-navy">Hôm nay</span>' : ''}
          </td>
          <td style="white-space:nowrap;">${C.formatVNDate(dayObj.iso)}</td>
          <td>${statusCell}</td>
        </tr>`;
    }).join('');

    wrap.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:150px;">Thứ</th>
              <th style="width:110px;">Ngày</th>
              <th>Kế hoạch điều phối nối tiếp (1 bài / Bộ Lớn / ngày • Tên giáo trình con + Lý do ngắn)</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>`;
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
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:14px;">
        ${lang === 'en' ? 'No lessons found.' : 'Chưa có bài học nào trong danh sách.'}
      </td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map(it => {
      const cyc = Number(it.reps || 0);
      const done = Boolean(it.completed);
      const info = getDeckInfo(r, it.deckId);
      return `
        <tr style="${it.isPriority ? 'background:#FFFBEB;' : ''}">
          <td><span class="badge badge-navy">${escapeHTML(info.fullLabel)}</span></td>
          <td style="font-weight:600;">${escapeHTML(it.title)}</td>
          <td>
            ${done
              ? '<span style="color:var(--text-muted);font-size:0.8rem;">—</span>'
              : `<button type="button" class="btn btn-xs ${it.isPriority ? 'btn-warn' : 'btn-subtle'}" data-prio-item="${it.id}">
                  ${it.isPriority ? '⭐ Đang Ưu tiên' : '☆ Đặt Ưu tiên'}
                </button>`}
          </td>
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

    tbody.querySelectorAll('[data-prio-item]').forEach(btn => {
      btn.onclick = () => togglePriorityWithDoubleConfirm(btn.getAttribute('data-prio-item'));
    });

    tbody.querySelectorAll('[data-reset-item]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-reset-item');
        const db = ensureReviewState();
        const item = db.review.items.find(x => x.id === id);
        if (item) {
          item.reps = 0;
          item.interval = 0;
          item.completed = false;
          item.lastReview = '';
          item.nextReview = getTodayLocalISO();
          C.saveMasterDB(db);
          renderAll();
        }
      };
    });

    tbody.querySelectorAll('[data-del-item]').forEach(btn => {
      btn.onclick = () => deleteItemWithDoubleConfirm(btn.getAttribute('data-del-item'));
    });
  }

  /* ========================================================================
     6. ACTIONS WITH DOUBLE CONFIRMATION
     ======================================================================== */
  function togglePriorityWithDoubleConfirm(itemId) {
    const db = ensureReviewState();
    const r = db.review;
    const item = r.items.find(x => x.id === itemId);
    if (!item || item.completed) return;

    const info = getDeckInfo(r, item.deckId);
    const parentDeckIds = new Set(r.decks.filter(d => d.parentId === info.parentId).map(d => d.id));
    const currentPrio = r.items.find(x => !x.completed && x.isPriority && parentDeckIds.has(x.deckId));

    if (item.isPriority) {
      openDoubleConfirm(
        '⭐ Xác Nhận Tắt Ưu Tiên Bài Học',
        `Bạn muốn tắt trạng thái <b>Ưu tiên độc quyền</b> của bài <b>${escapeHTML(item.title)}</b> (Bộ Lớn: ${escapeHTML(info.parentName)})?`,
        `Xác nhận lần 2: Bài <b>${escapeHTML(item.title)}</b> sẽ quay lại hàng đợi luân phiên bình thường.`,
        () => {
          const cur = ensureReviewState();
          const targetIt = cur.review.items.find(x => x.id === itemId);
          if (targetIt) targetIt.isPriority = false;
          C.saveMasterDB(cur);
          renderAll();
          C.showToast('Đã tắt trạng thái Ưu tiên.');
        }
      );
      return;
    }

    const replaceNote = currentPrio
      ? `<br/><span style="color:var(--danger);">Lưu ý: Mỗi Bộ Lớn chỉ có đúng 1 bài Ưu tiên. Bài cũ <b>"${escapeHTML(currentPrio.title)}"</b> sẽ tự động bỏ tick Ưu tiên.</span>`
      : '';

    openDoubleConfirm(
      '⭐ Xác Nhận Đặt Ưu Tiên Độc Quyền (1 Bài / Bộ Lớn)',
      `Đặt bài <b>${escapeHTML(item.title)}</b> làm bài <b>Ưu tiên duy nhất</b> của Bộ Lớn <b>${escapeHTML(info.parentName)}</b>?${replaceNote}`,
      `Xác nhận lần 2: Bài <b>${escapeHTML(item.title)}</b> sẽ được ưu tiên chọn duy nhất cho Bộ Lớn <b>${escapeHTML(info.parentName)}</b>.`,
      () => {
        const cur = ensureReviewState();
        const pDecks = new Set(cur.review.decks.filter(d => d.parentId === info.parentId).map(d => d.id));
        cur.review.items.forEach(x => {
          if (pDecks.has(x.deckId)) x.isPriority = false;
        });
        const targetIt = cur.review.items.find(x => x.id === itemId);
        if (targetIt) targetIt.isPriority = true;
        C.saveMasterDB(cur);
        renderAll();
        C.showToast(`⭐ Đã đặt "${item.title}" làm Ưu tiên duy nhất của ${info.parentName}!`);
      }
    );
  }

  function deleteItemWithDoubleConfirm(itemId) {
    const db = ensureReviewState();
    const item = db.review.items.find(x => x.id === itemId);
    if (!item) return;

    openDoubleConfirm(
      '🗑️ Xác Nhận Xóa Bài Học',
      `Bạn có chắc chắn muốn xóa bài <b>${escapeHTML(item.title)}</b> khỏi kho ôn tập?`,
      `Xác nhận lần 2: Dữ liệu vòng ôn của bài <b>${escapeHTML(item.title)}</b> sẽ bị xóa vĩnh viễn.`,
      () => {
        const cur = ensureReviewState();
        cur.review.items = cur.review.items.filter(x => x.id !== itemId);
        C.saveMasterDB(cur);
        renderAll();
        C.showToast('🗑️ Đã xóa bài học.');
      }
    );
  }

  function deleteParentWithDoubleConfirm(parentId) {
    const db = ensureReviewState();
    const r = db.review;
    if (r.parents.length <= 1) return;
    const parent = r.parents.find(p => p.id === parentId);
    if (!parent) return;

    openDoubleConfirm(
      '🗑️ Xác Nhận Xóa Bộ Lớn',
      `Bạn muốn xóa Bộ Lớn <b>${escapeHTML(parent.name)}</b> cùng toàn bộ Giáo Trình Con và bài học bên trong?`,
      `Xác nhận lần 2: Toàn bộ dữ liệu thuộc Bộ Lớn <b>${escapeHTML(parent.name)}</b> sẽ bị xóa.`,
      () => {
        const cur = ensureReviewState();
        const cr = cur.review;
        if (cr.parents.length <= 1) return;
        const childIds = cr.decks.filter(d => d.parentId === parentId).map(d => d.id);
        cr.parents = cr.parents.filter(p => p.id !== parentId);
        cr.decks = cr.decks.filter(d => d.parentId !== parentId);
        if (!cr.decks.length) {
          cr.decks.push({ id: uid('deck'), parentId: cr.parents[0].id, name: 'General' });
        }
        cr.items = cr.items.filter(it => !childIds.includes(it.deckId));
        cr.activeParentIds = cr.activeParentIds.filter(id => id !== parentId);
        cr.lastSelectedDeckId = cr.decks[0].id;
        C.saveMasterDB(cur);
        renderAll();
        C.showToast(`🗑️ Đã xóa Bộ Lớn "${parent.name}".`);
      }
    );
  }

  function deleteDeckWithDoubleConfirm(deckId) {
    const db = ensureReviewState();
    const r = db.review;
    if (r.decks.length <= 1) return;
    const deck = r.decks.find(d => d.id === deckId);
    if (!deck) return;

    openDoubleConfirm(
      '🗑️ Xác Nhận Xóa Giáo Trình Con',
      `Bạn muốn xóa Giáo Trình Con <b>${escapeHTML(deck.name)}</b> cùng các bài học thuộc giáo trình này?`,
      `Xác nhận lần 2: Xác nhận xóa vĩnh viễn Giáo Trình Con <b>${escapeHTML(deck.name)}</b>.`,
      () => {
        const cur = ensureReviewState();
        const cr = cur.review;
        if (cr.decks.length <= 1) return;
        cr.decks = cr.decks.filter(d => d.id !== deckId);
        cr.items = cr.items.filter(it => it.deckId !== deckId);
        if (cr.lastSelectedDeckId === deckId) cr.lastSelectedDeckId = cr.decks[0].id;
        C.saveMasterDB(cur);
        renderAll();
        C.showToast(`🗑️ Đã xóa Giáo Trình Con "${deck.name}".`);
      }
    );
  }

  function gradeItem(itemId, grade) {
    const db = ensureReviewState();
    const r = db.review;
    const todayISO = getTodayLocalISO();

    if (!isDateAllowedByOption(todayISO, r.settings)) {
      C.showToast('🔒 Hôm nay là ngày ngoài Option lịch ôn — đã khóa chấm điểm!');
      return;
    }

    const item = r.items.find(x => x.id === itemId);
    if (!item) return;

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
    item.lastReview = todayISO;
    item.nextReview = addDaysLocalISO(todayISO, interval);

    if (reps >= target) {
      item.completed = true;
      item.isPriority = false;
    }

    C.saveMasterDB(db);
    renderAll();
    C.showToast(item.completed
      ? `🏆 Chúc mừng! Đã hoàn thành đủ vòng bài "${item.title}"!`
      : `✅ Đã chốt xong bài hôm nay! Lịch ôn kế tiếp: ${C.formatVNDate(item.nextReview)}`);
  }

  /* ========================================================================
     7. EVENT BINDINGS
     ======================================================================== */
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
        db.review.activeParentIds = db.review.parents.map(p => p.id);
        C.saveMasterDB(db);
        renderAll();
      };
    }

    const clrAll = document.getElementById('btn-rev-clear-all');
    if (clrAll) {
      clrAll.onclick = () => {
        const db = ensureReviewState();
        db.review.activeParentIds = [];
        C.saveMasterDB(db);
        renderAll();
      };
    }

    const btnAddItem = document.getElementById('btn-rev-add-item');
    if (btnAddItem) {
      btnAddItem.onclick = () => {
        const deckId = document.getElementById('rev-add-deck').value;
        const title = document.getElementById('rev-add-title').value.trim();
        const dateVN = document.getElementById('rev-add-date').value.trim();
        const note = document.getElementById('rev-add-note').value.trim();

        if (!title) {
          C.showToast('Vui lòng nhập tên bài học!');
          return;
        }
        const isoDate = C.parseVNDateToISO(dateVN);
        if (!isoDate) {
          C.showToast('Ngày bắt đầu ôn không tồn tại trên lịch thực tế (DD/MM/YYYY)!');
          return;
        }

        const db = ensureReviewState();
        const dk = db.review.decks.find(d => d.id === deckId);
        db.review.lastSelectedDeckId = deckId;
        if (dk && !db.review.activeParentIds.includes(dk.parentId)) {
          db.review.activeParentIds.push(dk.parentId);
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
          isPriority: false,
          completed: false
        });
        C.saveMasterDB(db);
        document.getElementById('rev-add-title').value = '';
        document.getElementById('rev-add-note').value = '';
        renderAll();
        C.showToast('Đã thêm bài ôn tập mới!');
      };
    }

    const btnAddParent = document.getElementById('btn-rev-add-parent');
    if (btnAddParent) {
      btnAddParent.onclick = () => {
        const inp = document.getElementById('rev-new-parent-name');
        const name = inp.value.trim();
        if (!name) return;
        const db = ensureReviewState();
        const newPid = uid('parent');
        const defaultChildId = uid('deck');
        db.review.parents.push({ id: newPid, name });
        db.review.decks.push({ id: defaultChildId, parentId: newPid, name: 'General' });
        db.review.activeParentIds.push(newPid);
        inp.value = '';
        C.saveMasterDB(db);
        renderAll();
        C.showToast(`Đã thêm Bộ Lớn "${name}"!`);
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
        if (!db.review.activeParentIds.includes(parentId)) {
          db.review.activeParentIds.push(parentId);
        }
        db.review.lastSelectedDeckId = newId;
        inp.value = '';
        C.saveMasterDB(db);
        renderAll();
        C.showToast(`Đã thêm Giáo Trình Con "${name}"!`);
      };
    }

    const btnSaveCfg = document.getElementById('btn-rev-save-cfg');
    if (btnSaveCfg) {
      btnSaveCfg.onclick = () => {
        const checkedRad = document.querySelector('input[name="rev-week-opt"]:checked');
        const newOpt = checkedRad ? checkedRad.value : 'opt2';
        const newOpt1Day = Number(document.getElementById('rev-opt1-day').value || 0);
        const newCycles = Math.max(1, Number(document.getElementById('rev-cfg-cycles').value || 5));
        const newBase = Math.max(1, Number(document.getElementById('rev-cfg-base-days').value || 1));

        const previewSummary = getOptionSummaryText({ weekOption: newOpt, opt1Day: newOpt1Day }, 'vi');

        openDoubleConfirm(
          '⚙️ Xác Nhận Đổi Option Lịch Tuần & Cấu Hình SM-2',
          `Áp dụng lịch ôn mới: <b>${previewSummary}</b> (${newCycles} vòng hoàn thành, lặp vòng 1 sau ${newBase} ngày)?`,
          `Xác nhận lần 2: Toàn bộ số vòng hiện tại của các bài học sẽ được <b>giữ nguyên 100%</b>, không bị reset.`,
          () => {
            const db = ensureReviewState();
            db.review.settings.weekOption = newOpt;
            db.review.settings.opt1Day = newOpt1Day;
            db.review.settings.targetCycles = newCycles;
            db.review.settings.baseDays = newBase;
            C.saveMasterDB(db);
            renderAll();
            C.showToast(`✅ Đã lưu cấu hình: ${previewSummary}`);
          }
        );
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
