(function () {
  'use strict';

  const C = window.EP_Core;
  if (!C) return;

  let dcModalBusy = false;
  let dcStep = 1;
  let dcCallback = null;
  let allGroupsExpanded = false;
  let groupsInitialized = false;

  const COLLAPSE_STATE = {
    'rev-collapse-parents': false,
    'rev-collapse-week': false,
    'rev-collapse-settings': true
  };
  const GROUP_EXPANDED_STATE = Object.create(null);

  const DEFAULT_OPTIONS = [
    { id: 'opt1_sat', name: 'Option 1: Chỉ Thứ 7', days: [6], targetCycles: 5, baseDays: 1 },
    { id: 'opt1_sun', name: 'Option 1: Chỉ Chủ Nhật', days: [0], targetCycles: 5, baseDays: 1 },
    { id: 'opt2', name: 'Option 2: T7 & CN', days: [6, 0], targetCycles: 5, baseDays: 1 },
    { id: 'opt3', name: 'Option 3: Cả 7 ngày/tuần', days: [1, 2, 3, 4, 5, 6, 0], targetCycles: 5, baseDays: 1 }
  ];

  function byId(id) {
    return document.getElementById(id);
  }

  function valOf(id, fallback) {
    const el = byId(id);
    if (!el || typeof el.value === 'undefined') return fallback !== undefined ? fallback : '';
    return el.value;
  }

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

  function getDayLabelVN(dow, lang) {
    const vi = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    const en = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return lang === 'en' ? en[dow] : vi[dow];
  }

  function getDayShortVN(dow, lang) {
    const vi = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    const en = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return lang === 'en' ? en[dow] : vi[dow];
  }

  function formatOptionDaysText(days, lang) {
    const arr = Array.isArray(days) ? days.map(Number) : [6, 0];
    if (arr.length === 7) return lang === 'en' ? 'Every day (Mon–Sun)' : 'Cả 7 ngày (T2–CN)';
    const order = [1, 2, 3, 4, 5, 6, 0];
    const sorted = order.filter(d => arr.includes(d));
    return sorted.map(d => getDayShortVN(d, lang)).join(', ');
  }

  function getOptionById(r, optId) {
    const list = Array.isArray(r.scheduleOptions) && r.scheduleOptions.length ? r.scheduleOptions : DEFAULT_OPTIONS;
    return list.find(o => o.id === optId) || list[0];
  }

  function getParentOption(r, parentOrId) {
    const p = typeof parentOrId === 'string'
      ? (r.parents || []).find(x => x.id === parentOrId)
      : parentOrId;
    const optId = p && p.optionId ? p.optionId : (r.settings && r.settings.defaultOptionId) || 'opt2';
    return getOptionById(r, optId);
  }

  function isDateAllowedForOption(iso, opt) {
    const dow = parseISOToLocalParts(iso).dow;
    const days = opt && Array.isArray(opt.days) ? opt.days.map(Number) : [6, 0];
    return days.includes(dow);
  }

  function isDateAllowedForParent(r, parentOrId, iso) {
    return isDateAllowedForOption(iso, getParentOption(r, parentOrId));
  }

  function legacyWeekOptToOptionId(settings) {
    if (!settings) return 'opt2';
    if (settings.weekOption === 'opt3') return 'opt3';
    if (settings.weekOption === 'opt1') {
      return Number(settings.opt1Day) === 6 ? 'opt1_sat' : 'opt1_sun';
    }
    return 'opt2';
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
        parents: [{ id: pEffortless, name: 'Effortless English', optionId: 'opt2' }],
        decks: [
          { id: dOrig, parentId: pEffortless, name: 'Original' },
          { id: dFlow, parentId: pEffortless, name: 'Flow' },
          { id: dPower, parentId: pEffortless, name: 'Power' }
        ],
        activeParentIds: [pEffortless],
        lastSelectedDeckId: dFlow,
        items: [],
        scheduleOptions: DEFAULT_OPTIONS.map(o => ({ ...o, days: [...o.days] })),
        settings: { weekOption: 'opt2', opt1Day: 0, targetCycles: 5, baseDays: 1, defaultOptionId: 'opt2' }
      };
      changed = true;
    }

    const r = db.review;
    if (!r.settings || typeof r.settings !== 'object') {
      r.settings = { weekOption: 'opt2', opt1Day: 0, targetCycles: 5, baseDays: 1, defaultOptionId: 'opt2' };
      changed = true;
    }

    // Auto-Migration: tạo Thư viện Option mặc định kế thừa số vòng/baseDays cũ nếu chưa có
    if (!Array.isArray(r.scheduleOptions) || !r.scheduleOptions.length) {
      const oldCycles = Math.max(1, Number(r.settings.targetCycles || 5));
      const oldBase = Math.max(1, Number(r.settings.baseDays || 1));
      r.scheduleOptions = DEFAULT_OPTIONS.map(o => ({
        id: o.id,
        name: o.name,
        days: [...o.days],
        targetCycles: oldCycles,
        baseDays: oldBase
      }));
      changed = true;
    } else {
      r.scheduleOptions.forEach(o => {
        if (!Array.isArray(o.days) || !o.days.length) { o.days = [6, 0]; changed = true; }
        o.days = Array.from(new Set(o.days.map(Number).filter(n => n >= 0 && n <= 6)));
        if (!o.targetCycles || Number(o.targetCycles) < 1) { o.targetCycles = Number(r.settings.targetCycles || 5); changed = true; }
        if (!o.baseDays || Number(o.baseDays) < 1) { o.baseDays = Number(r.settings.baseDays || 1); changed = true; }
      });
    }

    const validOptIds = new Set(r.scheduleOptions.map(o => o.id));
    const fallbackOptId = validOptIds.has(legacyWeekOptToOptionId(r.settings))
      ? legacyWeekOptToOptionId(r.settings)
      : r.scheduleOptions[0].id;

    if (!r.settings.defaultOptionId || !validOptIds.has(r.settings.defaultOptionId)) {
      r.settings.defaultOptionId = fallbackOptId;
      changed = true;
    }

    if (!Array.isArray(r.parents) || !r.parents.length) {
      r.parents = [{ id: uid('parent'), name: 'Effortless English', optionId: fallbackOptId }];
      changed = true;
    } else {
      // Auto-Migration: mỗi Bộ Lớn chưa có optionId sẽ tự kế thừa Option cũ (không mất tiến độ)
      r.parents.forEach(p => {
        if (!p.optionId || !validOptIds.has(p.optionId)) {
          p.optionId = fallbackOptId;
          changed = true;
        }
      });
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

  function getItemTargetCycles(item, settings, parentOpt) {
    const v = Number(item && item.targetCycles);
    if (v && v >= 1) return v;
    if (parentOpt && Number(parentOpt.targetCycles) >= 1) return Number(parentOpt.targetCycles);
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
    const modal = byId('modal-rev-double-confirm');
    if (modal) modal.classList.remove('open');
    dcModalBusy = false;
    dcStep = 1;
    dcCallback = null;
  }

  function openDoubleConfirm(title, step1Html, step2Html, onConfirmed) {
    if (dcModalBusy) return;
    const modal = byId('modal-rev-double-confirm');
    if (!modal) {
      if (window.confirm(step1Html.replace(/<[^>]+>/g, '')) && window.confirm(step2Html.replace(/<[^>]+>/g, ''))) {
        onConfirmed();
      }
      return;
    }

    dcModalBusy = true;
    dcStep = 1;
    dcCallback = onConfirmed;

    byId('rev-dc-title').textContent = title;
    const badgeEl = byId('rev-dc-step-badge');
    badgeEl.textContent = 'Xác nhận lần 1 / 2';
    badgeEl.className = 'badge badge-warn';
    byId('rev-dc-message').innerHTML = step1Html;
    const nextBtn = byId('btn-rev-dc-next');
    nextBtn.textContent = 'Tiếp tục tới Bước 2 →';
    nextBtn.className = 'btn btn-outline';

    modal.classList.add('open');

    byId('btn-rev-dc-cancel').onclick = closeDoubleConfirm;
    byId('btn-rev-dc-close').onclick = closeDoubleConfirm;
    nextBtn.onclick = () => {
      if (dcStep === 1) {
        dcStep = 2;
        badgeEl.textContent = 'Xác nhận lần 2 / 2 (Chốt thao tác)';
        badgeEl.className = 'badge badge-danger';
        byId('rev-dc-message').innerHTML = step2Html;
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

    const parentOpt = getParentOption(r, parent);
    const allowedToday = isDateAllowedForOption(targetDateISO, parentOpt);

    const prio = candidates.find(it => Boolean(it.isPriority));
    if (prio) {
      const dk = deckMap.get(prio.deckId);
      return {
        item: prio,
        parentId: parent.id,
        parentName: parent.name,
        parentOpt,
        allowedToday,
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
      ? `Tổng ${stars}⭐ • SM-2 + Luân phiên (${dk ? dk.name : ''})`
      : `SM-2 đến hạn • Luân phiên (${dk ? dk.name : ''})`;

    return {
      item: chosen,
      parentId: parent.id,
      parentName: parent.name,
      parentOpt,
      allowedToday,
      childName: dk ? dk.name : '—',
      reason
    };
  }

  function buildTodayQueue(r, todayISO) {
    const activeParentSet = new Set(r.activeParentIds || []);
    if (!activeParentSet.size) return { entries: [], doneParentsCount: 0, allowedParentsCount: 0, lockedParentsCount: 0 };

    const entries = [];
    let doneParentsCount = 0;
    let allowedParentsCount = 0;
    let lockedParentsCount = 0;

    r.parents.forEach(p => {
      if (!activeParentSet.has(p.id)) return;
      const opt = getParentOption(r, p);
      const allowed = isDateAllowedForOption(todayISO, opt);
      if (allowed) allowedParentsCount++;
      else lockedParentsCount++;

      if (hasParentCompletedToday(r, p.id, todayISO)) {
        doneParentsCount++;
        return;
      }
      const picked = pickOneLessonForParent(r, p, todayISO, null, undefined);
      if (picked) entries.push(picked);
    });

    entries.sort((a, b) => {
      if (a.allowedToday !== b.allowedToday) return a.allowedToday ? -1 : 1;
      return (a.item.isPriority ? 0 : 1) - (b.item.isPriority ? 0 : 1);
    });
    return { entries, doneParentsCount, allowedParentsCount, lockedParentsCount };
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
      const isToday = dayObj.iso === todayISO;
      const isPast = dayObj.iso < todayISO;
      const anyAllowed = activeParents.some(p => isDateAllowedForParent(r, p, dayObj.iso));

      if (!anyAllowed || isPast || !activeParents.length) {
        return { ...dayObj, allowed: anyAllowed, isToday, isPast, entries: [], completedTodayTitles: [] };
      }

      const dayEntries = [];
      const completedTodayTitles = [];

      activeParents.forEach(p => {
        if (!isDateAllowedForParent(r, p, dayObj.iso)) return;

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
      return { ...dayObj, allowed: anyAllowed, isToday, isPast, entries: dayEntries, completedTodayTitles };
    });
  }

  function applyCollapseStates() {
    Object.keys(COLLAPSE_STATE).forEach(id => {
      const body = byId(id);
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

  function renderOptionLibraryAndAssignment(r, lang) {
    const libList = byId('rev-option-library-list');
    if (libList) {
      libList.innerHTML = r.scheduleOptions.map(opt => {
        const usedBy = r.parents.filter(p => p.optionId === opt.id).length;
        const daysLabel = formatOptionDaysText(opt.days, lang);
        const canDelete = r.scheduleOptions.length > 1;
        return `
          <div class="rev-opt-card">
            <div>
              <div class="rev-opt-card-title">
                <span>🗓 ${escapeHTML(opt.name)}</span>
                <span class="badge ${usedBy > 0 ? 'badge-navy' : 'badge-subtle'}">${usedBy} bộ</span>
              </div>
              <div style="font-size:0.81rem;color:var(--text-muted);margin-top:4px;">📅 Ngày ôn: <b>${escapeHTML(daysLabel)}</b></div>
              <div style="font-size:0.8rem;color:var(--text-muted);margin-top:2px;">🔁 ${Number(opt.targetCycles || 5)} vòng • Lặp vòng 1 sau ${Number(opt.baseDays || 1)} ngày</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-xs btn-outline" data-edit-opt="${opt.id}">✏️ Sửa</button>
              ${canDelete ? `<button type="button" class="btn btn-xs btn-subtle" data-del-opt="${opt.id}">🗑 Xóa</button>` : ''}
            </div>
          </div>`;
      }).join('');

      libList.querySelectorAll('[data-edit-opt]').forEach(btn => {
        btn.onclick = () => openOptionEditorModal(btn.getAttribute('data-edit-opt'));
      });
      libList.querySelectorAll('[data-del-opt]').forEach(btn => {
        btn.onclick = () => deleteOptionWithDoubleConfirm(btn.getAttribute('data-del-opt'));
      });
    }

    const assignWrap = byId('rev-parent-opt-assign-list');
    if (assignWrap) {
      assignWrap.innerHTML = r.parents.map(p => {
        const curOpt = getParentOption(r, p);
        return `
          <div class="rev-parent-opt-row">
            <div>
              <strong style="color:var(--navy);">📁 ${escapeHTML(p.name)}</strong>
              <div style="font-size:0.78rem;color:var(--text-muted);">Hiện tại: ${escapeHTML(curOpt.name)} • ${escapeHTML(formatOptionDaysText(curOpt.days, lang))}</div>
            </div>
            <select class="form-control" style="max-width:300px;" data-parent-opt-select="${p.id}">
              ${r.scheduleOptions.map(o => `<option value="${o.id}" ${o.id === p.optionId ? 'selected' : ''}>${escapeHTML(o.name)} (${escapeHTML(formatOptionDaysText(o.days, lang))} • ${o.targetCycles}v)</option>`).join('')}
            </select>
          </div>`;
      }).join('');
    }
  }

  function renderAll() {
    const db = ensureReviewState();
    const r = db.review;
    const lang = C.getLang();
    const todayISO = getTodayLocalISO();

    if (!groupsInitialized && r.parents.length) {
      r.parents.forEach(p => { GROUP_EXPANDED_STATE[p.id] = true; });
      groupsInitialized = true;
    }

    const activeParentSet = new Set(r.activeParentIds);
    const { entries: todayEntries, doneParentsCount, allowedParentsCount, lockedParentsCount } = buildTodayQueue(r, todayISO);
    const dueAllowedCount = todayEntries.filter(e => e.allowedToday).length;
    const masteredCount = r.items.filter(it => it.completed).length;

    const kpiDue = byId('rev-kpi-due');
    const kpiQuota = byId('rev-kpi-quota');
    const kpiMastered = byId('rev-kpi-mastered');

    if (kpiDue) {
      kpiDue.textContent = (doneParentsCount > 0 && dueAllowedCount === 0)
        ? (lang === 'en' ? `Done (${doneParentsCount})` : `Đã chốt (${doneParentsCount})`)
        : (lang === 'en' ? `${dueAllowedCount} due today` : `${dueAllowedCount} bài đúng lịch`);
    }
    if (kpiQuota) {
      kpiQuota.textContent = lang === 'en'
        ? `${allowedParentsCount}/${activeParentSet.size} active today`
        : `${allowedParentsCount}/${activeParentSet.size} bộ đúng lịch`;
    }
    if (kpiMastered) kpiMastered.textContent = `${masteredCount} / ${r.items.length} bài`;

    const parentSumBadge = byId('rev-parents-summary-badge');
    if (parentSumBadge) parentSumBadge.textContent = `Đang chọn ${activeParentSet.size}/${r.parents.length} Bộ Lớn`;

    const parentBar = byId('rev-active-parents-bar');
    if (parentBar) {
      parentBar.innerHTML = r.parents.map(p => {
        const checked = activeParentSet.has(p.id);
        const childDecks = r.decks.filter(d => d.parentId === p.id);
        const childIds = new Set(childDecks.map(d => d.id));
        const totalDueInParent = r.items.filter(it => !it.completed && childIds.has(it.deckId) && (!it.nextReview || it.nextReview <= todayISO)).length;
        const doneToday = hasParentCompletedToday(r, p.id, todayISO);
        const hasPriority = r.items.some(it => !it.completed && childIds.has(it.deckId) && it.isPriority);
        const pOpt = getParentOption(r, p);
        const allowed = isDateAllowedForOption(todayISO, pOpt);

        return `
          <label style="display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:8px;border:1.5px solid ${checked ? 'var(--navy)' : 'var(--border)'};background:${checked ? 'var(--navy-tint)' : '#fff'};cursor:pointer;font-size:0.86rem;font-weight:700;color:var(--navy);">
            <input type="checkbox" data-toggle-parent="${p.id}" ${checked ? 'checked' : ''} />
            <span>📁 ${escapeHTML(p.name)}</span>
            <span style="font-weight:400;font-size:0.76rem;color:var(--text-muted);">(${escapeHTML(formatOptionDaysText(pOpt.days, lang))})</span>
            ${hasPriority ? '<span title="Có 1 bài Ưu tiên">⭐</span>' : ''}
            ${doneToday
              ? '<span class="badge badge-good">✅ Xong</span>'
              : (!allowed
                ? '<span class="badge badge-subtle">🔒 Nghỉ</span>'
                : `<span class="badge ${totalDueInParent > 0 ? 'badge-warn' : 'badge-navy'}">${totalDueInParent > 0 ? '1/ngày (kho ' + totalDueInParent + ')' : '0 bài'}</span>`)}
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

    const prioHintEl = byId('rev-priority-hint');
    if (prioHintEl) {
      const activePrioCount = todayEntries.filter(x => x.item.isPriority).length;
      prioHintEl.textContent = activeParentSet.size === 0
        ? '⚠️ Chưa chọn Bộ Lớn nào.'
        : (activePrioCount > 0 ? `⭐ Đang bật ${activePrioCount} bài Ưu tiên độc quyền.` : '');
    }

    const statusBadge = byId('rev-today-status-badge');
    const lockBanner = byId('rev-lock-banner');
    const todayDowLabel = getDayLabelVN(parseISOToLocalParts(todayISO).dow, lang);

    if (statusBadge) {
      statusBadge.textContent = allowedParentsCount > 0
        ? `🟢 ${todayDowLabel} (${C.formatVNDate(todayISO)}) • ${allowedParentsCount} bộ mở`
        : `🔒 ${todayDowLabel} • Ngoài lịch mọi bộ`;
      statusBadge.className = allowedParentsCount > 0 ? 'badge badge-good' : 'badge badge-warn';
    }

    if (lockBanner) {
      if (lockedParentsCount > 0 && activeParentSet.size > 0) {
        lockBanner.style.display = 'block';
        lockBanner.innerHTML = allowedParentsCount > 0
          ? `ℹ️ Hôm nay có <b>${allowedParentsCount} Bộ Lớn đúng lịch</b> (được mở chấm điểm) và <b>${lockedParentsCount} Bộ Lớn ngoài lịch</b> (khóa riêng thẻ đó).`
          : `🔒 <b>Ngoài lịch Option của tất cả Bộ Lớn đang chọn:</b> Khóa nút chấm điểm hôm nay để giữ nguyên chu kỳ SM-2.`;
      } else {
        lockBanner.style.display = 'none';
      }
    }

    const queueContainer = byId('rev-due-list-container');
    if (queueContainer) {
      if (!activeParentSet.size) {
        queueContainer.innerHTML = `<div style="grid-column:1/-1;padding:18px;text-align:center;color:var(--danger);font-weight:700;background:#FFF5F5;border-radius:8px;">⚠️ Chưa chọn Bộ Lớn. Mở mục "Chọn Bộ Lớn" ở trên để tick chọn.</div>`;
      } else if (!todayEntries.length && doneParentsCount > 0) {
        queueContainer.innerHTML = `<div style="grid-column:1/-1;padding:18px;text-align:center;color:var(--good);font-weight:700;background:var(--good-bg);border:1px solid #6EE7B7;border-radius:8px;">✅ Đã hoàn thành bài ôn hôm nay cho toàn bộ Bộ Lớn đã chọn!</div>`;
      } else if (!todayEntries.length) {
        queueContainer.innerHTML = `<div style="grid-column:1/-1;padding:16px;text-align:center;color:var(--text-muted);font-weight:600;">🎉 Không có bài đến hạn hôm nay.</div>`;
      } else {
        queueContainer.innerHTML = todayEntries.map(entry => {
          const it = entry.item;
          const cyc = Number(it.reps || 0);
          const target = getItemTargetCycles(it, r.settings, entry.parentOpt);
          const totalStars = Number(it.totalStars || 0);
          const lastStars = Number(it.lastStars || 0);
          const allowed = Boolean(entry.allowedToday);
          const lockedAttr = allowed ? '' : 'disabled style="opacity:0.45;cursor:not-allowed;"';
          const optShort = formatOptionDaysText(entry.parentOpt.days, lang);

          return `
            <div class="rev-due-card ${it.isPriority ? 'is-priority' : ''}" style="${allowed ? '' : 'opacity:0.82;background:#F8FAFC;'}">
              <div>
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                  ${it.isPriority ? '<span class="badge badge-warn">⭐ Ưu tiên</span>' : ''}
                  <span class="badge badge-navy">📘 ${escapeHTML(entry.childName)}</span>
                  <span class="badge badge-subtle">Vòng ${cyc}/${target}</span>
                  <span class="badge badge-warn">Tổng ${totalStars}⭐${lastStars ? ` (${lastStars}⭐)` : ''}</span>
                  ${allowed ? '' : `<span class="badge badge-subtle">🔒 Lịch: ${escapeHTML(optShort)}</span>`}
                </div>
                <div style="font-weight:800;font-size:1rem;color:#1A1A1A;">${escapeHTML(it.title)}</div>
                <div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px;">${escapeHTML(entry.parentName)} • Hạn: ${C.formatVNDate(it.nextReview || todayISO)}</div>
                <div style="font-size:0.79rem;color:var(--navy);margin-top:4px;">💡 ${escapeHTML(entry.reason)}</div>
                ${it.note ? `<div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px;">📝 ${escapeHTML(it.note)}</div>` : ''}
              </div>
              <div class="rev-star-row">
                <button type="button" class="btn btn-sm btn-star-1" data-star-id="${it.id}" data-stars="1" ${lockedAttr}>1⭐ Dễ</button>
                <button type="button" class="btn btn-sm btn-star-2" data-star-id="${it.id}" data-stars="2" ${lockedAttr}>2⭐ Vừa</button>
                <button type="button" class="btn btn-sm btn-star-3" data-star-id="${it.id}" data-stars="3" ${lockedAttr}>3⭐ Khó</button>
              </div>
            </div>`;
        }).join('');

        queueContainer.querySelectorAll('[data-star-id]').forEach(btn => {
          btn.onclick = () => gradeItemWithStars(btn.getAttribute('data-star-id'), Number(btn.getAttribute('data-stars')));
        });
      }
    }

    renderWeeklyPreview(r, todayISO, lang);

    const addDeckSel = byId('rev-add-deck');
    if (addDeckSel) {
      addDeckSel.innerHTML = r.decks.map(d => {
        const info = getDeckInfo(r, d.id);
        return `<option value="${d.id}" ${d.id === r.lastSelectedDeckId ? 'selected' : ''}>${escapeHTML(info.fullLabel)}</option>`;
      }).join('');
      addDeckSel.onchange = () => {
        const cur = ensureReviewState();
        cur.review.lastSelectedDeckId = addDeckSel.value;
        C.saveMasterDB(cur, true);
        updateAddTargetPlaceholder();
      };
    }

    const addDateInp = byId('rev-add-date');
    if (addDateInp && !addDateInp.value) addDateInp.value = C.formatVNDate(todayISO);
    updateAddTargetPlaceholder();

    const parentSel = byId('rev-child-parent-select');
    if (parentSel) {
      parentSel.innerHTML = r.parents.map(p => `<option value="${p.id}">${escapeHTML(p.name)}</option>`).join('');
    }

    const treeEl = byId('rev-hierarchy-tree');
    if (treeEl) {
      treeEl.innerHTML = r.parents.map(p => {
        const children = r.decks.filter(d => d.parentId === p.id);
        const pOpt = getParentOption(r, p);
        return `
          <div class="tree-parent-card">
            <div class="tree-parent-head">
              <span>📁 ${escapeHTML(p.name)} <span class="badge badge-navy">${children.length} con</span> <span class="badge badge-subtle">${escapeHTML(formatOptionDaysText(pOpt.days, lang))}</span></span>
              ${r.parents.length > 1 ? `<button type="button" class="btn btn-xs btn-subtle" data-del-parent="${p.id}">✖ Xóa</button>` : ''}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${children.map(c => `
                <span class="tree-child-chip">
                  📘 ${escapeHTML(c.name)}
                  ${r.decks.length > 1 ? `<button type="button" style="border:none;background:none;color:var(--danger);cursor:pointer;font-weight:800;padding:0;" data-del-deck="${c.id}">×</button>` : ''}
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

    renderOptionLibraryAndAssignment(r, lang);

    const libDeckSel = byId('rev-lib-filter-deck');
    if (libDeckSel) {
      const prevVal = libDeckSel.value || 'all';
      libDeckSel.innerHTML = `<option value="all">${lang === 'en' ? 'All Curricula' : 'Tất cả giáo trình'}</option>` +
        r.decks.map(d => `<option value="${d.id}">${escapeHTML(getDeckInfo(r, d.id).fullLabel)}</option>`).join('');
      libDeckSel.value = r.decks.some(d => d.id === prevVal) ? prevVal : 'all';
    }

    renderLibraryGroups(r);
    applyCollapseStates();
  }

  function updateAddTargetPlaceholder() {
    const inp = byId('rev-add-target-cycles');
    if (!inp) return;
    const db = ensureReviewState();
    const deckId = valOf('rev-add-deck', db.review.lastSelectedDeckId);
    const dk = db.review.decks.find(d => d.id === deckId) || db.review.decks[0];
    const pOpt = dk ? getParentOption(db.review, dk.parentId) : null;
    const defCycles = pOpt ? Number(pOpt.targetCycles || 5) : Number(db.review.settings.targetCycles || 5);
    inp.placeholder = `Mặc định ${defCycles} vòng (theo Option)`;
  }

  function renderWeeklyPreview(r, todayISO, lang) {
    const wrap = byId('rev-weekly-preview-wrap');
    const pills = byId('rev-week-compact-pills');
    const rangeLabel = byId('rev-week-range-label');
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
      wrap.innerHTML = `<div style="padding:12px;color:var(--text-muted);font-size:0.86rem;">Tuần này chưa có bài ôn nào trong các ngày thuộc Option của các Bộ Lớn đang chọn.</div>`;
      return;
    }

    wrap.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:145px;">Thứ / Ngày</th>
              <th>Kế hoạch nối tiếp theo từng Bộ Lớn (1 bài / Bộ Lớn / ngày • Tổng sao tích lũy)</th>
            </tr>
          </thead>
          <tbody>
            ${activeDays.map(d => {
              const parts = [];
              d.completedTodayTitles.forEach(done => {
                parts.push(`<div style="font-size:0.83rem;color:var(--good);font-weight:700;">✅ [${escapeHTML(done.parentName)} › ${escapeHTML(done.childName)}] ${escapeHTML(done.title)}</div>`);
              });
              d.entries.forEach(e => {
                parts.push(`<div style="font-size:0.83rem;margin-bottom:2px;">${e.item.isPriority ? '⭐ ' : '• '}<b>[${escapeHTML(e.parentName)} › ${escapeHTML(e.childName)}]</b> ${escapeHTML(e.item.title)} <span style="color:var(--text-muted);font-size:0.78rem;">(${escapeHTML(e.reason)})</span></div>`);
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
    const container = byId('rev-lib-groups-container');
    if (!container) return;
    const lang = C.getLang();
    const filterDeck = valOf('rev-lib-filter-deck', 'all');
    const filterStar = valOf('rev-lib-filter-star', 'all');
    const q = String(valOf('rev-lib-search', '')).trim().toLowerCase();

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

      const pOpt = getParentOption(r, p);
      const isOpen = Boolean(GROUP_EXPANDED_STATE[p.id]);
      const rowsHtml = pItems.length ? pItems.map(it => {
        const info = getDeckInfo(r, it.deckId);
        const cyc = Number(it.reps || 0);
        const target = getItemTargetCycles(it, r.settings, pOpt);
        const done = Boolean(it.completed);
        return `
          <tr style="${it.isPriority ? 'background:#FFFBEB;' : ''}">
            <td><span class="badge badge-navy">${escapeHTML(info.deckName)}</span></td>
            <td style="font-weight:700;">${escapeHTML(it.title)}</td>
            <td>${done ? '—' : `<button type="button" class="btn btn-xs ${it.isPriority ? 'btn-warn' : 'btn-subtle'}" data-prio-item="${it.id}">${it.isPriority ? '⭐ Ưu tiên' : '☆ Ưu tiên'}</button>`}</td>
            <td>${cyc} / ${target}</td>
            <td><span class="badge badge-warn">${Number(it.totalStars || 0)}⭐</span></td>
            <td>${done ? '✅ Xong' : C.formatVNDate(it.nextReview)}</td>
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
            <span>📁 ${escapeHTML(p.name)} <span class="badge badge-navy">${pItems.length} bài</span> <span class="badge badge-subtle">🗓 ${escapeHTML(pOpt.name)} • ${escapeHTML(formatOptionDaysText(pOpt.days, lang))}</span></span>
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

  function openOptionEditorModal(optId) {
    const db = ensureReviewState();
    const modal = byId('modal-rev-option-editor');
    if (!modal) return;
    const isEdit = Boolean(optId);
    const opt = isEdit ? db.review.scheduleOptions.find(o => o.id === optId) : null;

    byId('rev-opt-modal-title').textContent = isEdit ? '✏️ Chỉnh Sửa Option Lịch Ôn' : '➕ Tạo Option Lịch Ôn Mới';
    byId('rev-opt-edit-id').value = isEdit && opt ? opt.id : '';
    byId('rev-opt-name').value = opt ? opt.name : '';
    byId('rev-opt-target-cycles').value = opt ? Number(opt.targetCycles || 5) : Number(db.review.settings.targetCycles || 5);
    byId('rev-opt-base-days').value = opt ? Number(opt.baseDays || 1) : Number(db.review.settings.baseDays || 1);

    const selectedDays = opt && Array.isArray(opt.days) ? opt.days.map(Number) : [1, 3, 5];
    document.querySelectorAll('#rev-opt-days-checkboxes input[type="checkbox"]').forEach(chk => {
      chk.checked = selectedDays.includes(Number(chk.value));
    });

    modal.classList.add('open');
  }

  function deleteOptionWithDoubleConfirm(optId) {
    const db = ensureReviewState();
    if (db.review.scheduleOptions.length <= 1) return;
    const opt = db.review.scheduleOptions.find(o => o.id === optId);
    if (!opt) return;
    const usedCount = db.review.parents.filter(p => p.optionId === optId).length;
    const fallback = db.review.scheduleOptions.find(o => o.id !== optId);

    openDoubleConfirm(
      '🗑️ Xác Nhận Xóa Option Lịch Ôn',
      `Xóa Option <b>${escapeHTML(opt.name)}</b>?${usedCount > 0 ? ` (${usedCount} Bộ Lớn đang dùng sẽ tự chuyển sang <b>${escapeHTML(fallback.name)}</b>)` : ''}`,
      'Xác nhận lần 2: Xóa Option này khỏi thư viện (không mất bài học hay số sao).',
      () => {
        const cur = ensureReviewState();
        if (cur.review.scheduleOptions.length <= 1) return;
        cur.review.scheduleOptions = cur.review.scheduleOptions.filter(o => o.id !== optId);
        const fbId = cur.review.scheduleOptions[0].id;
        cur.review.parents.forEach(p => { if (p.optionId === optId) p.optionId = fbId; });
        if (cur.review.settings.defaultOptionId === optId) cur.review.settings.defaultOptionId = fbId;
        C.saveMasterDB(cur);
        renderAll();
        C.showToast('✅ Đã xóa Option lịch ôn!');
      }
    );
  }

  function openEditItemModal(itemId) {
    const db = ensureReviewState();
    const item = db.review.items.find(x => x.id === itemId);
    if (!item) return;
    const info = getDeckInfo(db.review, item.deckId);
    const pOpt = getParentOption(db.review, info.parentId);

    byId('rev-edit-id').value = item.id;
    byId('rev-edit-title').value = item.title || '';
    byId('rev-edit-next-date').value = C.formatVNDate(item.nextReview || getTodayLocalISO());
    byId('rev-edit-target-cycles').value = getItemTargetCycles(item, db.review.settings, pOpt);
    byId('rev-edit-reps').value = Number(item.reps || 0);
    byId('rev-edit-total-stars').value = Number(item.totalStars || 0);
    byId('rev-edit-note').value = item.note || '';

    byId('modal-rev-edit-item').classList.add('open');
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

    const item = r.items.find(x => x.id === itemId);
    if (!item) return;

    const info = getDeckInfo(r, item.deckId);
    const parentOpt = getParentOption(r, info.parentId);

    if (!isDateAllowedForOption(todayISO, parentOpt)) {
      C.showToast(`🔒 Hôm nay ngoài lịch Option "${parentOpt.name}" của bộ ${info.parentName}!`);
      return;
    }

    const target = getItemTargetCycles(item, r.settings, parentOpt);
    const base = Number((parentOpt && parentOpt.baseDays) || r.settings.baseDays || 1);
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

    const guideModal = byId('modal-review-guide');
    const openG = byId('btn-review-guide');
    if (openG && guideModal) openG.onclick = () => guideModal.classList.add('open');
    const closeX = byId('btn-close-rev-guide-x');
    const closeOk = byId('btn-close-rev-guide-ok');
    if (closeX && guideModal) closeX.onclick = () => guideModal.classList.remove('open');
    if (closeOk && guideModal) closeOk.onclick = () => guideModal.classList.remove('open');

    // Option Editor Modal events
    const optModal = byId('modal-rev-option-editor');
    const closeOpt = () => optModal && optModal.classList.remove('open');
    if (byId('btn-rev-open-add-option')) byId('btn-rev-open-add-option').onclick = () => openOptionEditorModal('');
    if (byId('btn-rev-opt-close')) byId('btn-rev-opt-close').onclick = closeOpt;
    if (byId('btn-rev-opt-cancel')) byId('btn-rev-opt-cancel').onclick = closeOpt;
    if (byId('btn-rev-opt-save')) {
      byId('btn-rev-opt-save').onclick = () => {
        const editId = valOf('rev-opt-edit-id');
        const name = String(valOf('rev-opt-name')).trim();
        const targetCycles = Math.max(1, Number(valOf('rev-opt-target-cycles', 5) || 5));
        const baseDays = Math.max(1, Number(valOf('rev-opt-base-days', 1) || 1));
        const days = Array.from(document.querySelectorAll('#rev-opt-days-checkboxes input[type="checkbox"]:checked')).map(c => Number(c.value));

        if (!name) { C.showToast('Vui lòng nhập tên Option!'); return; }
        if (!days.length) { C.showToast('Hãy chọn ít nhất 1 ngày ôn trong tuần!'); return; }

        const db = ensureReviewState();
        if (editId) {
          const target = db.review.scheduleOptions.find(o => o.id === editId);
          if (target) {
            target.name = name;
            target.days = days;
            target.targetCycles = targetCycles;
            target.baseDays = baseDays;
          }
        } else {
          db.review.scheduleOptions.push({ id: uid('opt'), name, days, targetCycles, baseDays });
        }
        C.saveMasterDB(db);
        closeOpt();
        renderAll();
        C.showToast(editId ? `✅ Đã cập nhật Option "${name}"!` : `✅ Đã tạo Option mới "${name}"!`);
      };
    }

    // Save per-parent Option assignment (Double Confirm)
    if (byId('btn-rev-save-parent-opts')) {
      byId('btn-rev-save-parent-opts').onclick = () => {
        const selects = Array.from(document.querySelectorAll('[data-parent-opt-select]'));
        if (!selects.length) return;
        const updates = selects.map(sel => ({
          parentId: sel.getAttribute('data-parent-opt-select'),
          optionId: sel.value
        }));
        openDoubleConfirm(
          '⚙️ Xác Nhận Phân Bổ Option Theo Bộ Lớn',
          `Lưu Option lịch ôn riêng cho <b>${updates.length} Bộ Lớn</b>?`,
          'Xác nhận lần 2: Giữ nguyên 100% số vòng & tổng sao của các bài hiện tại.',
          () => {
            const db = ensureReviewState();
            updates.forEach(u => {
              const p = db.review.parents.find(x => x.id === u.parentId);
              if (p) p.optionId = u.optionId;
            });
            C.saveMasterDB(db);
            renderAll();
            C.showToast('✅ Đã lưu phân bổ Option riêng cho từng Bộ Lớn!');
          }
        );
      };
    }

    const editModal = byId('modal-rev-edit-item');
    const closeEdit = () => editModal && editModal.classList.remove('open');
    if (byId('btn-rev-edit-close')) byId('btn-rev-edit-close').onclick = closeEdit;
    if (byId('btn-rev-edit-cancel')) byId('btn-rev-edit-cancel').onclick = closeEdit;

    if (byId('btn-rev-edit-save')) {
      byId('btn-rev-edit-save').onclick = () => {
        const id = valOf('rev-edit-id');
        const title = String(valOf('rev-edit-title')).trim();
        const nextDateVN = String(valOf('rev-edit-next-date')).trim();
        const nextISO = C.parseVNDateToISO(nextDateVN);
        const targetCycles = Math.max(1, Number(valOf('rev-edit-target-cycles', 5) || 5));
        const reps = Math.max(0, Number(valOf('rev-edit-reps', 0) || 0));
        const totalStars = Math.max(0, Number(valOf('rev-edit-total-stars', 0) || 0));
        const note = String(valOf('rev-edit-note')).trim();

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

    if (byId('btn-rev-toggle-all-groups')) {
      byId('btn-rev-toggle-all-groups').onclick = () => {
        const db = ensureReviewState();
        allGroupsExpanded = !allGroupsExpanded;
        db.review.parents.forEach(p => { GROUP_EXPANDED_STATE[p.id] = allGroupsExpanded; });
        renderLibraryGroups(db.review);
      };
    }

    if (byId('btn-rev-select-all')) {
      byId('btn-rev-select-all').onclick = () => {
        const db = ensureReviewState();
        db.review.activeParentIds = db.review.parents.map(p => p.id);
        C.saveMasterDB(db);
        renderAll();
      };
    }

    if (byId('btn-rev-clear-all')) {
      byId('btn-rev-clear-all').onclick = () => {
        const db = ensureReviewState();
        db.review.activeParentIds = [];
        C.saveMasterDB(db);
        renderAll();
      };
    }

    if (byId('btn-rev-add-item')) {
      byId('btn-rev-add-item').onclick = () => {
        const db = ensureReviewState();
        const fallbackDeckId = db.review.lastSelectedDeckId || (db.review.decks[0] && db.review.decks[0].id) || '';
        const deckId = valOf('rev-add-deck', fallbackDeckId);
        const title = String(valOf('rev-add-title')).trim();
        const dateVN = String(valOf('rev-add-date', C.formatVNDate(getTodayLocalISO()))).trim();
        const note = String(valOf('rev-add-note')).trim();
        const customTarget = Number(valOf('rev-add-target-cycles', 0) || 0);
        const initStars = Number(valOf('rev-add-init-stars', 0) || 0);

        if (!title) { C.showToast('Vui lòng nhập tên bài học!'); return; }
        const isoDate = C.parseVNDateToISO(dateVN);
        if (!isoDate) { C.showToast('Ngày bắt đầu ôn không hợp lệ (DD/MM/YYYY)!'); return; }

        const dk = db.review.decks.find(d => d.id === deckId) || db.review.decks[0];
        if (!dk) { C.showToast('Chưa có Giáo Trình Con!'); return; }

        const pOpt = getParentOption(db.review, dk.parentId);
        db.review.lastSelectedDeckId = dk.id;
        if (!db.review.activeParentIds.includes(dk.parentId)) db.review.activeParentIds.push(dk.parentId);

        const targetCycles = customTarget >= 1 ? customTarget : Number((pOpt && pOpt.targetCycles) || db.review.settings.targetCycles || 5);
        const baseDays = Number((pOpt && pOpt.baseDays) || db.review.settings.baseDays || 1);
        db.review.items.push({
          id: uid('rev'),
          deckId: dk.id,
          title,
          note,
          nextReview: isoDate,
          reps: 0,
          targetCycles,
          interval: baseDays,
          ef: 2.5,
          lastStars: initStars,
          totalStars: initStars,
          starHistory: initStars > 0 ? [{ date: isoDate, stars: initStars }] : [],
          isPriority: false,
          completed: false
        });
        C.saveMasterDB(db);
        if (byId('rev-add-title')) byId('rev-add-title').value = '';
        if (byId('rev-add-note')) byId('rev-add-note').value = '';
        if (byId('rev-add-target-cycles')) byId('rev-add-target-cycles').value = '';
        if (byId('rev-add-init-stars')) byId('rev-add-init-stars').value = '0';
        renderAll();
        C.showToast('✅ Đã thêm bài ôn tập mới!');
      };
    }

    if (byId('btn-rev-add-parent')) {
      byId('btn-rev-add-parent').onclick = () => {
        const inp = byId('rev-new-parent-name');
        const name = inp ? inp.value.trim() : '';
        if (!name) return;
        const db = ensureReviewState();
        const newPid = uid('parent');
        const defaultOptId = db.review.settings.defaultOptionId || db.review.scheduleOptions[0].id;
        db.review.parents.push({ id: newPid, name, optionId: defaultOptId });
        db.review.decks.push({ id: uid('deck'), parentId: newPid, name: 'General' });
        db.review.activeParentIds.push(newPid);
        inp.value = '';
        C.saveMasterDB(db);
        renderAll();
      };
    }

    if (byId('btn-rev-add-child')) {
      byId('btn-rev-add-child').onclick = () => {
        const parentId = valOf('rev-child-parent-select');
        const inp = byId('rev-new-child-name');
        const name = inp ? inp.value.trim() : '';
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

    if (byId('rev-lib-filter-deck')) byId('rev-lib-filter-deck').onchange = () => renderLibraryGroups(ensureReviewState().review);
    if (byId('rev-lib-filter-star')) byId('rev-lib-filter-star').onchange = () => renderLibraryGroups(ensureReviewState().review);
    if (byId('rev-lib-search')) byId('rev-lib-search').oninput = () => renderLibraryGroups(ensureReviewState().review);

    window.addEventListener('ep-db-updated', renderAll);
    window.addEventListener('ep-lang-changed', renderAll);
  }

  bindEvents();
  renderAll();
})();
