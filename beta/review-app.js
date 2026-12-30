(function () {
  'use strict';

  const C = window.EP_Core;
  if (!C) return;

  let dcModalBusy = false;
  let dcStep = 1;
  let dcCallback = null;
  let allGroupsExpanded = false;

  const COLLAPSE_STATE = {
    'rev-collapse-parents': false,
    'rev-collapse-week': false,
    'rev-collapse-settings': false
  };
  const GROUP_EXPANDED_STATE = Object.create(null);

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

  function getLocalParts(dateObj) {
    const d = dateObj || new Date();
    const utcMs = d.getTime() + d.getTimezoneOffset() * 60000;
    const vnDate = new Date(utcMs + 7 * 3600000);
    const y = vnDate.getUTCFullYear();
    const m = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
    const day = String(vnDate.getUTCDate()).padStart(2, '0');
    return { iso: `${y}-${m}-${day}`, dow: vnDate.getUTCDay(), vnDate };
  }

  function getTodayLocalISO() {
    return getLocalParts(new Date()).iso;
  }

  function parseISOToLocalParts(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
    if (!m) return getLocalParts(new Date());
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0));
    return { iso: `${m[1]}-${m[2]}-${m[3]}`, dow: d.getUTCDay(), vnDate: d };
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
    if (opt === 'opt3') return lang === 'en' ? 'Option 3: All 7 days' : 'Option 3: 7 ngày/tuần';
    if (opt === 'opt1') {
      const targetDow = Number(settings.opt1Day !== undefined ? settings.opt1Day : 0);
      if (lang === 'en') return targetDow === 6 ? 'Option 1: Sat only' : 'Option 1: Sun only';
      return targetDow === 6 ? 'Option 1: Chỉ Thứ 7' : 'Option 1: Chỉ Chủ Nhật';
    }
    return lang === 'en' ? 'Option 2: Sat & Sun' : 'Option 2: T7 & CN';
  }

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
        settings: { weekOption: 'opt2', opt1Day: 0, targetCycles: 5, baseDays: 1 }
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
      r.activeParentIds = r.parents.map(p => p.id);
      changed = true;
    } else {
      const filtered = r.activeParentIds.filter(pid => validParentIds.has(pid));
      if (filtered.length !== r.activeParentIds.length) {
        r.activeParentIds = filtered;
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

    const defaultTarget = Number(r.settings.targetCycles || 5);
    const seenPriorityParents = new Set();
    const deckToParent = new Map(r.decks.map(d => [d.id, d.parentId]));
    r.items.forEach(it => {
      if (!it.targetCycles || Number(it.targetCycles) < 1) {
        it.targetCycles = defaultTarget;
        changed = true;
      }
      if (!Array.isArray(it.starHistory)) {
        it.starHistory = [];
        changed = true;
      }
      if (typeof it.totalStars !== 'number') {
        it.totalStars = Number(it.lastStars || 0);
        changed = true;
      }
      if (typeof it.lastStars !== 'number') {
        it.lastStars = 0;
        changed = true;
      }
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

    if (changed) C.saveMasterDB(db, true);
    return db;
  }

  function getDeckInfo(r, deckId) {
    const d = r.decks.find(x => x.id === deckId);
    if (!d) return { deckName: '—', parentName: '—', parentId: '', fullLabel: '—' };
    const p = r.parents.find(x => x.id === d.parentId);
    const parentName = p ? p.name : '—';
    return { deckName: d.name, parentName, parentId: d.parentId, fullLabel: `${parentName} › ${d.name}` };
  }

  function getItemTargetCycles(item, settings) {
    const v = Number(item && item.targetCycles);
    if (v && v >= 1) return v;
    return Number((settings && settings.targetCycles) || 5);
  }

  function computeNeuroPriorityScore(item, targetDateISO) {
    const reps = Math.max(0, Number(item.reps || 0));
    const totalStars = Math.max(0, Number(item.totalStars || 0));
    const avgStars = reps > 0 ? totalStars / reps : Number(item.lastStars || 2);
    const lastStars = Number(item.lastStars || 0);
    const dueDiff = item.nextReview ? Math.max(0, C.diffDaysISO(item.nextReview, targetDateISO)) : 0;
    const starPressure = totalStars * 1.4 + (lastStars === 3 ? 12 : lastStars === 2 ? 4 : -4) + (avgStars - 2) * 5;
    return (item.isPriority ? 10000 : 0) + dueDiff * 8 + starPressure;
  }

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

    const prio = candidates.find(it => Boolean(it.isPriority));
    if (prio) {
      const dk = deckMap.get(prio.deckId);
      return {
        item: prio,
        parentId: parent.id,
        parentName: parent.name,
        childName: dk ? dk.name : '—',
        reason: `⭐ Ưu tiên độc quyền • Tổng ${prio.totalStars || 0}⭐`
      };
    }

    const prevDeckId = lastDeckIdHint !== undefined ? lastDeckIdHint : getLastReviewedDeckForParent(r, parent.id);

    candidates.sort((a, b) => {
      const scoreDiff = computeNeuroPriorityScore(b, targetDateISO) - computeNeuroPriorityScore(a, targetDateISO);
      if (Math.abs(scoreDiff) > 0.01) return scoreDiff;
      const diffDeckA = a.deckId !== prevDeckId ? 0 : 1;
      const diffDeckB = b.deckId !== prevDeckId ? 0 : 1;
      if (diffDeckA !== diffDeckB) return diffDeckA - diffDeckB;
      return Number(a.reps || 0) - Number(b.reps || 0);
    });

    const chosen = candidates[0];
    const dk = deckMap.get(chosen.deckId);
    const stars = Number(chosen.totalStars || 0);
    const reason = stars > 0
      ? `Tổng ${stars}⭐ tích lũy • SM-2 + Luân phiên (${dk ? dk.name : ''})`
      : `SM-2 đến hạn • Luân phiên (${dk ? dk.name : ''})`;

    return { item: chosen, parentId: parent.id, parentName: parent.name, childName: dk ? dk.name : '—', reason };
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

    entries.sort((a, b) => (a.item.isPriority ? 0 : 1) - (b.item.isPriority ? 0 : 1));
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

  function applyCollapseStates() {
    Object.keys(COLLAPSE_STATE).forEach(id => {
      const body = document.getElementById(id);
      const header = document.querySelector(`[data-collapse-target="${id}"]`);
      const chev = document.querySelector(`[data-chevron="${id}"]`);
      const open = Boolean(COLLAPSE_STATE[id]);
      if (body) body.style.display = open ? 'block' : 'none';
      if (header) header.classList.toggle('is-open', open);
      if (chev) chev.textContent = open ? '▼ Thu gọn' : '▶ Mở';
    });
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
        kpiDue.textContent = lang === 'en' ? `Done (${doneParentsCount})` : `Đã chốt (${doneParentsCount})`;
      } else {
        kpiDue.textContent = lang === 'en' ? `${todayEntries.length} lesson` : `${todayEntries.length} bài`;
      }
    }
    if (kpiQuota) {
      kpiQuota.textContent = `${getOptionSummaryText(r.settings, lang)} • ${r.settings.targetCycles}v`;
    }
    if (kpiMastered) {
      kpiMastered.textContent = `${masteredCount} / ${r.items.length} bài`;
    }

    const parentSumBadge = document.getElementById('rev-parents-summary-badge');
    if (parentSumBadge) {
      parentSumBadge.textContent = `Đang chọn ${activeParentSet.size}/${r.parents.length} Bộ Lớn`;
    }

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
          <label style="display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:8px;border:1.5px solid ${checked ? 'var(--navy)' : 'var(--border)'};background:${checked ? 'var(--navy-tint)' : '#fff'};cursor:pointer;font-size:0.86rem;font-weight:700;color:var(--navy);">
            <input type="checkbox" data-toggle-parent="${p.id}" ${checked ? 'checked' : ''} />
            <span>📁 ${escapeHTML(p.name)}</span>
            <span style="font-weight:400;font-size:0.78rem;color:var(--text-muted);">(${childDecks.length} con)</span>
            ${hasPriority ? '<span title="Có 1 bài Ưu tiên">⭐</span>' : ''}
            ${doneToday
              ? '<span class="badge badge-good">✅ Xong</span>'
              : `<span class="badge ${totalDueInParent > 0 ? 'badge-warn' : 'badge-navy'}">${totalDueInParent > 0 ? '1/ngày (kho ' + totalDueInParent + ')' : '0 bài'}</span>`}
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
      if (activeParentSet.size === 0) prioHintEl.textContent = '⚠️ Chưa chọn Bộ Lớn nào.';
      else if (activePrioCount > 0) prioHintEl.textContent = `⭐ Đang bật ${activePrioCount} bài Ưu tiên độc quyền.`;
      else prioHintEl.textContent = '';
    }

    const statusBadge = document.getElementById('rev-today-status-badge');
    const lockBanner = document.getElementById('rev-lock-banner');
    const todayDowLabel = getDayLabelVN(parseISOToLocalParts(todayISO).dow, lang);

    if (statusBadge) {
      statusBadge.textContent = isTodayAllowed
        ? `🟢 ${todayDowLabel} (${C.formatVNDate(todayISO)})`
        : `🔒 ${todayDowLabel} • Ngoài Option`;
      statusBadge.className = isTodayAllowed ? 'badge badge-good' : 'badge badge-warn';
    }

    if (lockBanner) {
      if (!isTodayAllowed && activeParentSet.size > 0) {
        lockBanner.style.display = 'block';
        lockBanner.innerHTML = `🔒 <b>Ngoài lịch Option (${getOptionSummaryText(r.settings, lang)}):</b> Khóa nút chấm điểm để giữ nguyên chu kỳ SM-2.`;
      } else {
        lockBanner.style.display = 'none';
      }
    }

    const queueContainer = document.getElementById('rev-due-list-container');
    if (queueContainer) {
      if (!activeParentSet.size) {
        queueContainer.innerHTML = `<div style="padding:18px;text-align:center;color:var(--danger);font-weight:700;background:#FFF5F5;border-radius:8px;">⚠️ Chưa chọn Bộ Lớn. Mở mục "Chọn Bộ Lớn" ở trên để tick chọn.</div>`;
      } else if (!todayEntries.length && doneParentsCount > 0) {
        queueContainer.innerHTML = `<div style="padding:18px;text-align:center;color:var(--good);font-weight:700;background:var(--good-bg);border:1px solid #6EE7B7;border-radius:8px;">✅ Đã hoàn thành bài ôn hôm nay cho toàn bộ Bộ Lớn đã chọn!</div>`;
      } else if (!todayEntries.length) {
        queueContainer.innerHTML = `<div style="padding:16px;text-align:center;color:var(--text-muted);font-weight:600;">🎉 Không có bài đến hạn hôm nay.</div>`;
      } else {
        queueContainer.innerHTML = todayEntries.map(entry => {
          const it = entry.item;
          const cyc = Number(it.reps || 0);
          const target = getItemTargetCycles(it, r.settings);
          const totalStars = Number(it.totalStars || 0);
          const lastStars = Number(it.lastStars || 0);
          const lockedAttr = isTodayAllowed ? '' : 'disabled style="opacity:0.45;cursor:not-allowed;"';
          const borderStyle = it.isPriority ? 'border-left:4px solid #D97706;background:#FFFBEB;' : 'border-left:4px solid var(--navy);background:#fff;';

          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 14px;border:1px solid var(--border-light);${borderStyle}border-radius:8px;margin-bottom:8px;">
              <div style="flex:1;min-width:240px;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
                  ${it.isPriority ? '<span class="badge badge-warn">⭐ Ưu tiên</span>' : ''}
                  <span class="badge badge-navy">📘 ${escapeHTML(entry.childName)}</span>
                  <span style="font-size:0.78rem;color:var(--text-muted);">(${escapeHTML(entry.parentName)})</span>
                  <span class="badge badge-subtle">Vòng ${cyc}/${target}</span>
                  <span class="badge badge-warn">Tổng ${totalStars}⭐${lastStars ? ` (lần trước ${lastStars}⭐)` : ''}</span>
                  <span style="font-size:0.78rem;color:var(--text-muted);">Hạn: ${C.formatVNDate(it.nextReview || todayISO)}</span>
                </div>
                <div style="font-weight:800;font-size:1rem;color:#1A1A1A;">${escapeHTML(it.title)}</div>
                <div style="font-size:0.8rem;color:var(--navy);margin-top:2px;">💡 ${escapeHTML(entry.reason)}</div>
                ${it.note ? `<div style="font-size:0.8rem;color:var(--text-muted);margin-top:2px;">📝 ${escapeHTML(it.note)}</div>` : ''}
              </div>
              <div class="star-btn-group">
                <button type="button" class="btn btn-sm btn-star-1" data-star-id="${it.id}" data-stars="1" ${lockedAttr} title="Dễ nhất — giãn khoảng cách">1⭐ Dễ</button>
                <button type="button" class="btn btn-sm btn-star-2" data-star-id="${it.id}" data-stars="2" ${lockedAttr} title="Vừa — nhịp chuẩn SM-2">2⭐ Vừa</button>
                <button type="button" class="btn btn-sm btn-star-3" data-star-id="${it.id}" data-stars="3" ${lockedAttr} title="Khó nhất — lặp sớm & dày hơn">3⭐ Khó</button>
              </div>
            </div>`;
        }).join('');

        if (isTodayAllowed) {
          queueContainer.querySelectorAll('[data-star-id]').forEach(btn => {
            btn.onclick = () => gradeItemWithStars(btn.getAttribute('data-star-id'), Number(btn.getAttribute('data-stars')));
          });
        }
      }
    }

    renderWeeklyPreview(r, todayISO, lang);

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
    if (addDateInp && !addDateInp.value) addDateInp.value = C.formatVNDate(todayISO);

    const addTargetInp = document.getElementById('rev-add-target-cycles');
    if (addTargetInp && !addTargetInp.placeholder.includes(String(r.settings.targetCycles))) {
      addTargetInp.placeholder = `Mặc định ${r.settings.targetCycles} vòng`;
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
          <div class="tree-parent-card">
            <div class="tree-parent-head">
              <span>📁 ${escapeHTML(p.name)} <span class="badge badge-navy">${children.length} con</span></span>
              ${r.parents.length > 1 ? `<button type="button" class="btn btn-xs btn-subtle" data-del-parent="${p.id}">✖ Xóa</button>` : ''}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${children.map(c => `
                <span class="tree-child-chip">
                  📘 ${escapeHTML(c.name)}
                  ${r.decks.length > 1 ? `<button type="button" style="border:none;background:none;color:var(--danger);cursor:pointer;font-weight:800;padding:0;" data-del-deck="${c.id}" title="Xóa giáo trình con">×</button>` : ''}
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

    renderLibraryGroups(r);
    applyCollapseStates();
  }

  function renderWeeklyPreview(r, todayISO, lang) {
    const wrap = document.getElementById('rev-weekly-preview-wrap');
    const pills = document.getElementById('rev-week-compact-pills');
    const rangeLabel = document.getElementById('rev-week-range-label');
    if (!wrap) return;

    const planDays = buildWeeklySequentialPlan(r, todayISO);
    if (rangeLabel && planDays.length === 7) {
      rangeLabel.textContent = `${C.formatVNDate(planDays[0].iso)} – ${C.formatVNDate(planDays[6].iso)}`;
    }

    if (pills) {
      pills.innerHTML = planDays.map(d => {
        const lbl = getDayLabelVN(d.dow, lang);
        const cnt = d.entries.length + d.completedTodayTitles.length;
        const cls = !d.allowed ? 'badge-subtle' : (cnt > 0 ? 'badge-navy' : 'badge-good');
        return `<span class="badge ${cls}">${lbl}: ${!d.allowed ? '🔒' : cnt + ' bài'}</span>`;
      }).join('');
    }

    const activeDays = planDays.filter(d => d.allowed && !d.isPast && (d.entries.length > 0 || d.completedTodayTitles.length > 0 || d.isToday));
    if (!activeDays.length) {
      wrap.innerHTML = `<div style="padding:12px;color:var(--text-muted);font-size:0.86rem;">Tuần này chưa có bài ôn nào trong các ngày thuộc Option.</div>`;
      return;
    }

    wrap.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:145px;">Thứ / Ngày</th>
              <th>Kế hoạch nối tiếp (1 bài / Bộ Lớn / ngày • Tổng sao tích lũy)</th>
            </tr>
          </thead>
          <tbody>
            ${activeDays.map(d => {
              const parts = [];
              d.completedTodayTitles.forEach(done => {
                parts.push(`<div style="font-size:0.83rem;color:var(--good);font-weight:700;">✅ [${escapeHTML(done.parentName)} › ${escapeHTML(done.childName)}] ${escapeHTML(done.title)}</div>`);
              });
              d.entries.forEach(e => {
                parts.push(`<div style="font-size:0.83rem;margin-bottom:2px;">${e.item.isPriority ? '⭐ ' : '• '}<b>${escapeHTML(e.childName)}</b>: ${escapeHTML(e.item.title)} <span style="color:var(--text-muted);font-size:0.78rem;">(${escapeHTML(e.reason)})</span></div>`);
              });
              return `
                <tr style="${d.isToday ? 'background:#EFF6FF;' : ''}">
                  <td style="font-weight:700;white-space:nowrap;">${getDayLabelVN(d.dow, lang)} ${d.isToday ? '<span class="badge badge-navy">Hôm nay</span>' : ''}<div style="font-size:0.78rem;color:var(--text-muted);">${C.formatVNDate(d.iso)}</div></td>
                  <td>${parts.length ? parts.join('') : '<span style="color:var(--text-muted);">Không có bài đến hạn</span>'}</td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function renderLibraryGroups(r) {
    const container = document.getElementById('rev-lib-groups-container');
    if (!container) return;
    const lang = C.getLang();
    const filterDeck = (document.getElementById('rev-lib-filter-deck') || {}).value || 'all';
    const filterStar = (document.getElementById('rev-lib-filter-star') || {}).value || 'all';
    const q = ((document.getElementById('rev-lib-search') || {}).value || '').trim().toLowerCase();

    const filteredItems = r.items.filter(it => {
      if (filterDeck !== 'all' && it.deckId !== filterDeck) return false;
      if (filterStar !== 'all' && Number(it.lastStars || 0) !== Number(filterStar)) return false;
      if (q && !String(it.title || '').toLowerCase().includes(q)) return false;
      return true;
    });

    const deckToParent = new Map(r.decks.map(d => [d.id, d.parentId]));

    container.innerHTML = r.parents.map(p => {
      const pItems = filteredItems.filter(it => deckToParent.get(it.deckId) === p.id);
      if ((filterDeck !== 'all' || filterStar !== 'all' || q) && !pItems.length) return '';

      const isOpen = Boolean(GROUP_EXPANDED_STATE[p.id]);
      const rowsHtml = pItems.length ? pItems.map(it => {
        const info = getDeckInfo(r, it.deckId);
        const cyc = Number(it.reps || 0);
        const target = getItemTargetCycles(it, r.settings);
        const done = Boolean(it.completed);
        return `
          <tr style="${it.isPriority ? 'background:#FFFBEB;' : ''}">
            <td><span class="badge badge-navy">${escapeHTML(info.deckName)}</span></td>
            <td style="font-weight:700;">${escapeHTML(it.title)}</td>
            <td>${done ? '—' : `<button type="button" class="btn btn-xs ${it.isPriority ? 'btn-warn' : 'btn-subtle'}" data-prio-item="${it.id}">${it.isPriority ? '⭐ Ưu tiên' : '☆ Ưu tiên'}</button>`}</td>
            <td>${cyc} / ${target}</td>
            <td><span class="badge badge-warn">${Number(it.totalStars || 0)}⭐</span></td>
            <td>${done ? '—' : C.formatVNDate(it.nextReview)}</td>
            <td>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                <button type="button" class="btn btn-xs btn-outline" data-edit-item="${it.id}">✏️ Sửa</button>
                <button type="button" class="btn btn-xs btn-subtle" data-reset-item="${it.id}">${lang === 'en' ? 'Reset' : 'Ôn lại'}</button>
                <button type="button" class="btn btn-xs btn-danger" data-del-item="${it.id}">✖</button>
              </div>
            </td>
          </tr>`;
      }).join('') : `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:10px;">Chưa có bài học.</td></tr>`;

      return `
        <div class="accordion-box ${isOpen ? 'is-open' : ''}" data-group-box="${p.id}">
          <div class="accordion-head" data-group-toggle="${p.id}">
            <span>📁 ${escapeHTML(p.name)} <span class="badge badge-navy">${pItems.length} bài</span></span>
            <span class="collapse-chevron">${isOpen ? '▼ Thu gọn' : '▶ Mở'}</span>
          </div>
          <div class="accordion-body">
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Giáo Trình Con</th>
                    <th>Tên bài học</th>
                    <th>Ưu tiên</th>
                    <th>Vòng</th>
                    <th>Tổng sao</th>
                    <th>Hạn tới</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
          </div>
        </div>`;
    }).join('') || `<div style="padding:14px;text-align:center;color:var(--text-muted);">Không tìm thấy bài học phù hợp.</div>`;

    container.querySelectorAll('[data-group-toggle]').forEach(head => {
      head.onclick = () => {
        const pid = head.getAttribute('data-group-toggle');
        GROUP_EXPANDED_STATE[pid] = !GROUP_EXPANDED_STATE[pid];
        renderLibraryGroups(ensureReviewState().review);
      };
    });

    container.querySelectorAll('[data-prio-item]').forEach(btn => {
      btn.onclick = () => togglePriorityWithDoubleConfirm(btn.getAttribute('data-prio-item'));
    });
    container.querySelectorAll('[data-edit-item]').forEach(btn => {
      btn.onclick = () => openEditItemModal(btn.getAttribute('data-edit-item'));
    });
    container.querySelectorAll('[data-reset-item]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-reset-item');
        openDoubleConfirm(
          '🔄 Xác Nhận Đặt Lại Vòng Ôn',
          'Đặt lại tiến độ vòng ôn của bài này về 0/target?',
          'Xác nhận lần 2: Tiến độ vòng cũ sẽ được reset.',
          () => {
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
          }
        );
      };
    });
    container.querySelectorAll('[data-del-item]').forEach(btn => {
      btn.onclick = () => deleteItemWithDoubleConfirm(btn.getAttribute('data-del-item'));
    });
  }

  function openEditItemModal(itemId) {
    const db = ensureReviewState();
    const item = db.review.items.find(x => x.id === itemId);
    if (!item) return;

    document.getElementById('rev-edit-id').value = item.id;
    document.getElementById('rev-edit-title').value = item.title || '';
    document.getElementById('rev-edit-next-date').value = C.formatVNDate(item.nextReview || getTodayLocalISO());
    document.getElementById('rev-edit-target-cycles').value = getItemTargetCycles(item, db.review.settings);
    document.getElementById('rev-edit-reps').value = Number(item.reps || 0);
    document.getElementById('rev-edit-total-stars').value = Number(item.totalStars || 0);
    document.getElementById('rev-edit-note').value = item.note || '';

    document.getElementById('modal-rev-edit-item').classList.add('open');
  }

  function togglePriorityWithDoubleConfirm(itemId) {
    const db = ensureReviewState();
    const item = db.review.items.find(x => x.id === itemId);
    if (!item || item.completed) return;
    const info = getDeckInfo(db.review, item.deckId);

    openDoubleConfirm(
      '⭐ Xác Nhận Ưu Tiên Độc Quyền',
      `Đổi trạng thái Ưu tiên cho bài <b>${escapeHTML(item.title)}</b> (${escapeHTML(info.parentName)})?`,
      'Xác nhận lần 2: Chốt ưu tiên độc quyền (1 bài / Bộ Lớn).',
      () => {
        const cur = ensureReviewState();
        const pDecks = new Set(cur.review.decks.filter(d => d.parentId === info.parentId).map(d => d.id));
        const targetIt = cur.review.items.find(x => x.id === itemId);
        if (!targetIt) return;
        const nextVal = !targetIt.isPriority;
        cur.review.items.forEach(x => { if (pDecks.has(x.deckId)) x.isPriority = false; });
        targetIt.isPriority = nextVal;
        C.saveMasterDB(cur);
        renderAll();
      }
    );
  }

  function deleteItemWithDoubleConfirm(itemId) {
    const db = ensureReviewState();
    const item = db.review.items.find(x => x.id === itemId);
    if (!item) return;

    openDoubleConfirm(
      '🗑️ Xác Nhận Xóa Bài Học',
      `Xóa bài <b>${escapeHTML(item.title)}</b> khỏi kho ôn tập?`,
      'Xác nhận lần 2: Dữ liệu bài học sẽ bị xóa vĩnh viễn.',
      () => {
        const cur = ensureReviewState();
        cur.review.items = cur.review.items.filter(x => x.id !== itemId);
        C.saveMasterDB(cur);
        renderAll();
      }
    );
  }

  function deleteParentWithDoubleConfirm(parentId) {
    const db = ensureReviewState();
    if (db.review.parents.length <= 1) return;
    const parent = db.review.parents.find(p => p.id === parentId);
    if (!parent) return;

    openDoubleConfirm(
      '🗑️ Xác Nhận Xóa Bộ Lớn',
      `Xóa Bộ Lớn <b>${escapeHTML(parent.name)}</b> cùng toàn bộ giáo trình con & bài học?`,
      'Xác nhận lần 2: Xóa vĩnh viễn Bộ Lớn này.',
      () => {
        const cur = ensureReviewState();
        const cr = cur.review;
        if (cr.parents.length <= 1) return;
        const childIds = cr.decks.filter(d => d.parentId === parentId).map(d => d.id);
        cr.parents = cr.parents.filter(p => p.id !== parentId);
        cr.decks = cr.decks.filter(d => d.parentId !== parentId);
        if (!cr.decks.length) cr.decks.push({ id: uid('deck'), parentId: cr.parents[0].id, name: 'General' });
        cr.items = cr.items.filter(it => !childIds.includes(it.deckId));
        cr.activeParentIds = cr.activeParentIds.filter(id => id !== parentId);
        cr.lastSelectedDeckId = cr.decks[0].id;
        C.saveMasterDB(cur);
        renderAll();
      }
    );
  }

  function deleteDeckWithDoubleConfirm(deckId) {
    const db = ensureReviewState();
    if (db.review.decks.length <= 1) return;
    const deck = db.review.decks.find(d => d.id === deckId);
    if (!deck) return;

    openDoubleConfirm(
      '🗑️ Xác Nhận Xóa Giáo Trình Con',
      `Xóa Giáo Trình Con <b>${escapeHTML(deck.name)}</b> cùng các bài học bên trong?`,
      'Xác nhận lần 2: Xóa vĩnh viễn Giáo Trình Con này.',
      () => {
        const cur = ensureReviewState();
        const cr = cur.review;
        if (cr.decks.length <= 1) return;
        cr.decks = cr.decks.filter(d => d.id !== deckId);
        cr.items = cr.items.filter(it => it.deckId !== deckId);
        if (cr.lastSelectedDeckId === deckId) cr.lastSelectedDeckId = cr.decks[0].id;
        C.saveMasterDB(cur);
        renderAll();
      }
    );
  }

  function gradeItemWithStars(itemId, stars) {
    const starVal = [1, 2, 3].includes(Number(stars)) ? Number(stars) : 2;
    const db = ensureReviewState();
    const r = db.review;
    const todayISO = getTodayLocalISO();

    if (!isDateAllowedByOption(todayISO, r.settings)) {
      C.showToast('🔒 Hôm nay là ngày ngoài Option lịch ôn!');
      return;
    }

    const item = r.items.find(x => x.id === itemId);
    if (!item) return;

    const target = getItemTargetCycles(item, r.settings);
    const base = Number(r.settings.baseDays || 1);
    let ef = Number(item.ef || 2.5);
    let reps = Number(item.reps || 0);
    let interval = Number(item.interval || base);

    item.starHistory = Array.isArray(item.starHistory) ? item.starHistory : [];
    item.starHistory.push({ date: todayISO, stars: starVal });
    item.lastStars = starVal;
    item.totalStars = Number(item.totalStars || 0) + starVal;

    reps += 1;
    if (starVal === 1) {
      ef = Math.min(3.2, ef + 0.22);
      interval = reps === 1 ? Math.max(2, base * 2) : Math.max(3, Math.round(interval * ef * 1.25));
    } else if (starVal === 2) {
      ef = Math.max(1.3, ef);
      interval = reps === 1 ? base : Math.max(2, Math.round(interval * ef));
    } else {
      ef = Math.max(1.3, ef - 0.22);
      interval = reps === 1 ? 1 : Math.max(1, Math.round(interval * 0.75));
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
    C.showToast(`✅ Đã chấm ${starVal}⭐ (Tổng ${item.totalStars}⭐) • Hạn tới: ${C.formatVNDate(item.nextReview)}`);
  }

  function bindEvents() {
    document.querySelectorAll('[data-collapse-target]').forEach(hdr => {
      hdr.onclick = () => {
        const targetId = hdr.getAttribute('data-collapse-target');
        COLLAPSE_STATE[targetId] = !COLLAPSE_STATE[targetId];
        applyCollapseStates();
      };
    });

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

    const editModal = document.getElementById('modal-rev-edit-item');
    const closeEdit = () => editModal && editModal.classList.remove('open');
    const editX = document.getElementById('btn-rev-edit-close');
    const editCancel = document.getElementById('btn-rev-edit-cancel');
    if (editX) editX.onclick = closeEdit;
    if (editCancel) editCancel.onclick = closeEdit;

    const editSave = document.getElementById('btn-rev-edit-save');
    if (editSave) {
      editSave.onclick = () => {
        const id = document.getElementById('rev-edit-id').value;
        const title = document.getElementById('rev-edit-title').value.trim();
        const nextDateVN = document.getElementById('rev-edit-next-date').value.trim();
        const nextISO = C.parseVNDateToISO(nextDateVN);
        const targetCycles = Math.max(1, Number(document.getElementById('rev-edit-target-cycles').value || 5));
        const reps = Math.max(0, Number(document.getElementById('rev-edit-reps').value || 0));
        const totalStars = Math.max(0, Number(document.getElementById('rev-edit-total-stars').value || 0));
        const note = document.getElementById('rev-edit-note').value.trim();

        if (!title) { C.showToast('Vui lòng nhập tên bài học!'); return; }
        if (!nextISO) { C.showToast('Ngày ôn tới không hợp lệ (DD/MM/YYYY)!'); return; }

        openDoubleConfirm(
          '✏️ Xác Nhận Lưu Chỉnh Sửa Bài Học',
          `Lưu thay đổi cho bài <b>${escapeHTML(title)}</b> (Vòng chuẩn: ${targetCycles}, Tổng sao: ${totalStars}⭐)?`,
          'Xác nhận lần 2: Cập nhật trực tiếp vào Master DB.',
          () => {
            const db = ensureReviewState();
            const item = db.review.items.find(x => x.id === id);
            if (!item) return;
            item.title = title;
            item.nextReview = nextISO;
            item.targetCycles = targetCycles;
            item.reps = reps;
            item.totalStars = totalStars;
            item.note = note;
            item.completed = reps >= targetCycles;
            if (item.completed) item.isPriority = false;
            C.saveMasterDB(db);
            closeEdit();
            renderAll();
            C.showToast('✅ Đã lưu chỉnh sửa bài học!');
          }
        );
      };
    }

    const toggleAllGroupsBtn = document.getElementById('btn-rev-toggle-all-groups');
    if (toggleAllGroupsBtn) {
      toggleAllGroupsBtn.onclick = () => {
        const db = ensureReviewState();
        allGroupsExpanded = !allGroupsExpanded;
        db.review.parents.forEach(p => { GROUP_EXPANDED_STATE[p.id] = allGroupsExpanded; });
        renderLibraryGroups(db.review);
      };
    }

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
        const customTarget = Number(document.getElementById('rev-add-target-cycles').value || 0);
        const initStars = Number(document.getElementById('rev-add-init-stars').value || 0);

        if (!title) { C.showToast('Vui lòng nhập tên bài học!'); return; }
        const isoDate = C.parseVNDateToISO(dateVN);
        if (!isoDate) { C.showToast('Ngày bắt đầu ôn không hợp lệ (DD/MM/YYYY)!'); return; }

        const db = ensureReviewState();
        const dk = db.review.decks.find(d => d.id === deckId);
        db.review.lastSelectedDeckId = deckId;
        if (dk && !db.review.activeParentIds.includes(dk.parentId)) db.review.activeParentIds.push(dk.parentId);

        const targetCycles = customTarget >= 1 ? customTarget : Number(db.review.settings.targetCycles || 5);
        db.review.items.push({
          id: uid('rev'),
          deckId,
          title,
          note,
          nextReview: isoDate,
          reps: 0,
          targetCycles,
          interval: Number(db.review.settings.baseDays || 1),
          ef: 2.5,
          lastStars: initStars,
          totalStars: initStars,
          starHistory: initStars > 0 ? [{ date: isoDate, stars: initStars }] : [],
          isPriority: false,
          completed: false
        });
        C.saveMasterDB(db);
        document.getElementById('rev-add-title').value = '';
        document.getElementById('rev-add-note').value = '';
        document.getElementById('rev-add-target-cycles').value = '';
        document.getElementById('rev-add-init-stars').value = '0';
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
        db.review.parents.push({ id: newPid, name });
        db.review.decks.push({ id: uid('deck'), parentId: newPid, name: 'General' });
        db.review.activeParentIds.push(newPid);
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
        if (!db.review.activeParentIds.includes(parentId)) db.review.activeParentIds.push(parentId);
        db.review.lastSelectedDeckId = newId;
        inp.value = '';
        C.saveMasterDB(db);
        renderAll();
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
          '⚙️ Xác Nhận Đổi Option Lịch Tuần',
          `Áp dụng <b>${previewSummary}</b> (${newCycles} vòng mặc định, lặp vòng 1 sau ${newBase} ngày)?`,
          'Xác nhận lần 2: Giữ nguyên 100% số vòng & sao của các bài hiện tại.',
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
    const libStar = document.getElementById('rev-lib-filter-star');
    const libSearch = document.getElementById('rev-lib-search');
    if (libFilter) libFilter.onchange = () => renderLibraryGroups(ensureReviewState().review);
    if (libStar) libStar.onchange = () => renderLibraryGroups(ensureReviewState().review);
    if (libSearch) libSearch.oninput = () => renderLibraryGroups(ensureReviewState().review);

    window.addEventListener('ep-db-updated', renderAll);
    window.addEventListener('ep-lang-changed', renderAll);
  }

  bindEvents();
  renderAll();
})();