/* ==========================================================================
   ENGLISH PROGRAM V5.3 — REVIEW TRACKER ENGINE (review-app.js)
   - Horizontal Workspace Tabs Integration (EP.initWorkspaceTabs)
   - SM-2 Spaced Repetition Grading (Again / Hard / Good / Easy)
   - Multi-Deck Daily Load-Balancing Planner (Strict Local Calendar Dates)
   - Full CRUD for Parent Groups, Sub-Decks, Batch Items & Master DB Backup
   ========================================================================== */

(function () {
  'use strict';

  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- 1. SM-2 SPACED REPETITION ALGORITHM ---------- */
  function calculateSM2(item, quality) {
    // quality: 1 (Again), 3 (Hard), 4 (Good), 5 (Easy)
    let reps = parseInt(item.reps, 10) || 0;
    let interval = parseInt(item.interval, 10) || 0;
    let ef = parseFloat(item.ef) || 2.5;

    if (quality < 3) {
      reps = 0;
      interval = 1;
    } else {
      if (reps === 0) {
        interval = 1;
      } else if (reps === 1) {
        interval = 6;
      } else {
        interval = Math.round(interval * ef);
      }
      if (quality === 3) {
        interval = Math.max(1, Math.round(interval * 0.8));
      } else if (quality === 5) {
        interval = Math.round(interval * 1.3) + 1;
      }
      reps += 1;
    }

    ef = ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    if (ef < 1.3) ef = 1.3;

    const today = EP.getTodayISO();
    const nextReviewISO = EP.addDaysISO(today, interval);

    return {
      reps: reps,
      interval: interval,
      ef: Math.round(ef * 100) / 100,
      lastReviewISO: today,
      nextReviewISO: nextReviewISO
    };
  }

  /* ---------- 2. RENDERERS ---------- */
  function getDeckDisplayName(db, deckId) {
    const deck = (db.review.subDecks || []).find(function (d) { return d.id === deckId; });
    if (!deck) return 'Chưa phân loại';
    const parent = (db.review.parentGroups || []).find(function (p) { return p.id === deck.parentId; });
    return (parent ? parent.name + ' › ' : '') + deck.name;
  }

  function renderTodayDueTable() {
    const tbody = document.getElementById('revDueTbody');
    if (!tbody) return;

    const db = EP.loadMasterDB();
    const today = EP.getTodayISO();
    const targetCycles = (db.review.planConfig && db.review.planConfig.targetCycles) || 5;

    const dueItems = (db.review.items || []).filter(function (it) {
      return !it.completed && it.nextReviewISO && it.nextReviewISO <= today;
    });

    dueItems.sort(function (a, b) {
      if (a.nextReviewISO !== b.nextReviewISO) {
        return a.nextReviewISO.localeCompare(b.nextReviewISO);
      }
      return (a.title || '').localeCompare(b.title || '');
    });

    document.getElementById('revDueCountBadge').textContent = 'Đến hạn: ' + dueItems.length + ' bài';
    const warnEl = document.getElementById('revTodayWarning');
    if (dueItems.length === 0) {
      warnEl.textContent = '🎉 Tuyệt vời! Hôm nay (' + EP.isoToVN(today) + ') bạn đã hoàn thành toàn bộ bài ôn tập đến hạn.';
    } else {
      warnEl.textContent = 'Hôm nay (' + EP.isoToVN(today) + ') có ' + dueItems.length + ' bài cần ôn tập theo lịch SM-2:';
    }

    tbody.innerHTML = '';
    if (dueItems.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="muted" style="text-align:center; padding:16px;">Không còn bài tồn đọng hôm nay.</td></tr>';
      return;
    }

    dueItems.forEach(function (it) {
      const tr = document.createElement('tr');
      const isOverdue = it.nextReviewISO < today;
      const dateBadgeClass = isOverdue ? 'badge st-bad' : 'badge st-inprocess';

      tr.innerHTML =
        '<td><span class="badge badge-navy">' + escapeHtml(getDeckDisplayName(db, it.deckId)) + '</span></td>' +
        '<td><strong>' + escapeHtml(it.title) + '</strong></td>' +
        '<td class="mono">' + (it.reps || 0) + '/' + targetCycles + '</td>' +
        '<td><span class="' + dateBadgeClass + '">' + EP.isoToVN(it.nextReviewISO) + '</span></td>' +
        '<td>' +
          '<div class="crud-actions">' +
            '<button type="button" class="btn btn-xs btn-danger" data-q="1" title="Ôn lại ngày mai">Quên (1d)</button>' +
            '<button type="button" class="btn btn-xs btn-warning" data-q="3" title="Nhớ mang máng">Khó</button>' +
            '<button type="button" class="btn btn-xs btn-success" data-q="4" title="Nhớ tốt">Tốt</button>' +
            '<button type="button" class="btn btn-xs" data-q="5" title="Rất thuộc">Dễ</button>' +
          '</div>' +
        '</td>';

      tr.querySelectorAll('button[data-q]').forEach(function (btn) {
        btn.onclick = function () {
          const q = parseInt(btn.getAttribute('data-q'), 10);
          const freshDb = EP.loadMasterDB();
          const target = freshDb.review.items.find(function (x) { return x.id === it.id; });
          if (!target) return;

          const updated = calculateSM2(target, q);
          Object.assign(target, updated);
          if (target.reps >= targetCycles) {
            target.completed = true;
            EP.showToast('🏆 Hoàn thành xuất sắc "' + target.title + '" (' + target.reps + ' vòng lặp)!');
          } else {
            EP.showToast('✅ Đã chấm điểm! Lịch ôn kế tiếp: ' + EP.isoToVN(target.nextReviewISO));
          }
          EP.saveMasterDB(freshDb);
          renderAll();
        };
      });

      tbody.appendChild(tr);
    });
  }

  function renderGroupsAndDecks() {
    const db = EP.loadMasterDB();
    const parents = db.review.parentGroups || [];
    const decks = db.review.subDecks || [];

    // 1. Parent list
    const pWrap = document.getElementById('revParentListWrap');
    pWrap.innerHTML = '';
    if (parents.length === 0) {
      pWrap.innerHTML = '<div class="muted">Chưa có nhóm lớn nào. Hãy tạo nhóm đầu tiên ở trên.</div>';
    } else {
      parents.forEach(function (p) {
        const chip = document.createElement('span');
        chip.className = 'badge badge-navy';
        chip.style.marginRight = '6px';
        chip.style.marginBottom = '4px';
        chip.innerHTML =
          '<span>' + escapeHtml(p.name) + '</span>' +
          '<button type="button" class="btn btn-xs btn-danger" style="margin-left:4px; padding:1px 5px;">✕</button>';
        chip.querySelector('button').onclick = function () {
          EP.showConfirmModal(
            '⚠️ Xóa nhóm lớn',
            '<p>Xóa nhóm <strong>' + escapeHtml(p.name) + '</strong> và các bộ con thuộc nhóm này?</p>',
            function () {
              const d2 = EP.loadMasterDB();
              const childIds = new Set(d2.review.subDecks.filter(function (sd) { return sd.parentId === p.id; }).map(function (sd) { return sd.id; }));
              d2.review.parentGroups = d2.review.parentGroups.filter(function (x) { return x.id !== p.id; });
              d2.review.subDecks = d2.review.subDecks.filter(function (sd) { return sd.parentId !== p.id; });
              d2.review.items = d2.review.items.filter(function (it) { return !childIds.has(it.deckId); });
              EP.saveMasterDB(d2);
              renderAll();
              EP.showToast('🗑 Đã xóa nhóm.');
            },
            'Xóa nhóm'
          );
        };
        pWrap.appendChild(chip);
      });
    }

    // 2. Select Parent for Deck
    const selParent = document.getElementById('selRevParentForDeck');
    selParent.innerHTML = '<option value="">-- Không thuộc nhóm --</option>';
    parents.forEach(function (p) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      selParent.appendChild(opt);
    });

    // 3. Sub-Decks list
    const dWrap = document.getElementById('revDeckListWrap');
    dWrap.innerHTML = '';
    if (decks.length === 0) {
      dWrap.innerHTML = '<div class="muted">Chưa có bộ giáo trình con nào.</div>';
    } else {
      decks.forEach(function (dk) {
        const count = (db.review.items || []).filter(function (it) { return it.deckId === dk.id; }).length;
        const row = document.createElement('div');
        row.style.display = 'flex';
        row.style.justifyContent = 'space-between';
        row.style.alignItems = 'center';
        row.style.padding = '5px 8px';
        row.style.borderBottom = '1px solid var(--border-light)';
        row.innerHTML =
          '<span><strong>' + escapeHtml(getDeckDisplayName(db, dk.id)) + '</strong> <span class="badge badge-mute">' + count + ' bài</span></span>' +
          '<button type="button" class="btn btn-xs btn-danger">Xóa</button>';
        row.querySelector('button').onclick = function () {
          EP.showConfirmModal(
            '⚠️ Xóa bộ giáo trình',
            '<p>Xóa bộ <strong>' + escapeHtml(dk.name) + '</strong> và toàn bộ ' + count + ' bài học bên trong?</p>',
            function () {
              const d2 = EP.loadMasterDB();
              d2.review.subDecks = d2.review.subDecks.filter(function (x) { return x.id !== dk.id; });
              d2.review.items = d2.review.items.filter(function (it) { return it.deckId !== dk.id; });
              EP.saveMasterDB(d2);
              renderAll();
              EP.showToast('🗑 Đã xóa bộ giáo trình.');
            },
            'Xóa bộ'
          );
        };
        dWrap.appendChild(row);
      });
    }

    // 4. Target Deck dropdown & Plan checkboxes
    const selTarget = document.getElementById('selRevDeckTarget');
    const prevSelected = selTarget.value || db.review.lastSelectedDeckId || '';
    selTarget.innerHTML = '';
    decks.forEach(function (dk) {
      const opt = document.createElement('option');
      opt.value = dk.id;
      opt.textContent = getDeckDisplayName(db, dk.id);
      selTarget.appendChild(opt);
    });
    if (prevSelected && decks.some(function (d) { return d.id === prevSelected; })) {
      selTarget.value = prevSelected;
    }

    const planWrap = document.getElementById('planDeckCheckboxes');
    const savedPlanIds = new Set((db.review.planConfig && db.review.planConfig.selectedDeckIds) || []);
    planWrap.innerHTML = '';
    if (decks.length === 0) {
      planWrap.innerHTML = '<span class="muted">Hãy tạo bộ giáo trình ở thẻ Kho Giáo Trình trước.</span>';
    } else {
      decks.forEach(function (dk) {
        const lbl = document.createElement('label');
        lbl.className = 'badge badge-navy';
        lbl.style.cursor = 'pointer';
        lbl.style.padding = '5px 10px';
        const checked = savedPlanIds.size === 0 || savedPlanIds.has(dk.id) ? 'checked' : '';
        lbl.innerHTML =
          '<input type="checkbox" value="' + dk.id + '" ' + checked + ' /> ' +
          '<span>' + escapeHtml(getDeckDisplayName(db, dk.id)) + '</span>';
        planWrap.appendChild(lbl);
      });
    }
  }

  function renderSelectedDeckItems() {
    const tbody = document.getElementById('revAllItemsTbody');
    const selTarget = document.getElementById('selRevDeckTarget');
    if (!tbody || !selTarget) return;

    const db = EP.loadMasterDB();
    const deckId = selTarget.value;
    const list = (db.review.items || []).filter(function (it) { return it.deckId === deckId; });

    document.getElementById('revDeckItemCount').textContent = list.length + ' bài';
    tbody.innerHTML = '';

    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="muted" style="text-align:center;">Bộ giáo trình này chưa có bài học nào.</td></tr>';
      return;
    }

    list.forEach(function (it) {
      const tr = document.createElement('tr');
      const statusTxt = it.completed ? '✅ Hoàn tất' : EP.isoToVN(it.nextReviewISO);
      tr.innerHTML =
        '<td>' + escapeHtml(it.title) + '</td>' +
        '<td class="mono">' + (it.reps || 0) + '</td>' +
        '<td>' + statusTxt + '</td>' +
        '<td><button type="button" class="btn btn-xs btn-danger">Xóa</button></td>';
      tr.querySelector('button').onclick = function () {
        const d2 = EP.loadMasterDB();
        d2.review.items = d2.review.items.filter(function (x) { return x.id !== it.id; });
        EP.saveMasterDB(d2);
        renderAll();
      };
      tbody.appendChild(tr);
    });
  }

  function renderAll() {
    renderGroupsAndDecks();
    renderSelectedDeckItems();
    renderTodayDueTable();
  }

  /* ---------- 3. MULTI-DECK PLANNER ---------- */
  function generateBalancedPlan() {
    const startVN = document.getElementById('inpPlanStartDate').value.trim();
    const startISO = EP.vnToISO(startVN) || EP.getTodayISO();
    if (!EP.vnToISO(startVN)) {
      EP.showToast('⚠️ Ngày bắt đầu không hợp lệ (DD/MM/YYYY).');
      return;
    }

    const activeDecksCount = Math.max(1, parseInt(document.getElementById('inpPlanActiveDecks').value, 10) || 2);
    const itemsPerDeckPerDay = Math.max(1, parseInt(document.getElementById('inpPlanItemsPerDeck').value, 10) || 2);
    const targetCycles = Math.max(1, parseInt(document.getElementById('inpPlanTargetCycles').value, 10) || 5);

    const checkedIds = Array.from(document.querySelectorAll('#planDeckCheckboxes input[type="checkbox"]:checked'))
      .map(function (cb) { return cb.value; });

    if (checkedIds.length === 0) {
      EP.showToast('Vui lòng chọn ít nhất 1 bộ giáo trình tham gia kế hoạch.');
      return;
    }

    const db = EP.loadMasterDB();
    db.review.planConfig = {
      selectedDeckIds: checkedIds,
      activeDecksCount: activeDecksCount,
      itemsPerDeckPerDay: itemsPerDeckPerDay,
      targetCycles: targetCycles
    };

    // Group active items by selected deck
    const deckQueues = {};
    checkedIds.forEach(function (id) {
      deckQueues[id] = (db.review.items || []).filter(function (it) {
        return it.deckId === id && !it.completed;
      });
    });

    let dayOffset = 0;
    let scheduledCount = 0;
    let safetyGuard = 0;

    while (safetyGuard < 3650) {
      safetyGuard++;
      const nonEmptyDecks = checkedIds.filter(function (id) { return deckQueues[id].length > 0; });
      if (nonEmptyDecks.length === 0) break;

      const currentISO = EP.addDaysISO(startISO, dayOffset);
      // Skip Sunday (0) to match 6-day study / 1-day rest rhythm
      const p = currentISO.split('-').map(Number);
      const dow = new Date(p[0], p[1] - 1, p[2]).getDay();
      if (dow === 0) {
        dayOffset++;
        continue;
      }

      const sliceDecks = nonEmptyDecks.slice(0, activeDecksCount);
      sliceDecks.forEach(function (dkId) {
        for (let k = 0; k < itemsPerDeckPerDay; k++) {
          const item = deckQueues[dkId].shift();
          if (item) {
            item.nextReviewISO = currentISO;
            scheduledCount++;
          }
        }
      });

      dayOffset++;
    }

    EP.saveMasterDB(db);
    renderAll();

    const endISO = EP.addDaysISO(startISO, Math.max(0, dayOffset - 1));
    const summaryBox = document.getElementById('planPreviewSummary');
    summaryBox.style.display = 'block';
    summaryBox.innerHTML =
      '<strong>✅ Đã phân bổ xong ' + scheduledCount + ' bài ôn tập!</strong><br>' +
      'Thời gian dự kiến: Từ <strong>' + EP.isoToVN(startISO) + '</strong> đến <strong>' + EP.isoToVN(endISO) + '</strong> (tự động chừa Chủ Nhật nghỉ ngơi).';
    EP.showToast('⚡ Đã cập nhật lịch phân bổ ôn tập!');
  }

  /* ---------- 4. BIND EVENTS ---------- */
  function bindEvents() {
    EP.initWorkspaceTabs('reviewWorkspaceTabs', 'ep_ws_review');

    const db = EP.loadMasterDB();
    const todayVN = EP.isoToVN(EP.getTodayISO());
    document.getElementById('inpRevItemDate').value = todayVN;
    document.getElementById('inpPlanStartDate').value = todayVN;

    if (db.review.planConfig) {
      document.getElementById('inpPlanActiveDecks').value = db.review.planConfig.activeDecksCount || 2;
      document.getElementById('inpPlanItemsPerDeck').value = db.review.planConfig.itemsPerDeckPerDay || 2;
      document.getElementById('inpPlanTargetCycles').value = db.review.planConfig.targetCycles || 5;
    }

    document.getElementById('btnReviewGuide').onclick = function () {
      document.getElementById('revGuideModal').style.display = 'flex';
    };
    document.getElementById('btnCloseRevGuideX').onclick = function () {
      document.getElementById('revGuideModal').style.display = 'none';
    };
    document.getElementById('btnCloseRevGuideOk').onclick = function () {
      document.getElementById('revGuideModal').style.display = 'none';
    };

    document.getElementById('btnAddRevParent').onclick = function () {
      const name = document.getElementById('inpRevParentName').value.trim();
      if (!name) return;
      const d = EP.loadMasterDB();
      d.review.parentGroups.push({ id: uid('grp'), name: name });
      EP.saveMasterDB(d);
      document.getElementById('inpRevParentName').value = '';
      renderAll();
      EP.showToast('✅ Đã thêm nhóm lớn: ' + name);
    };

    document.getElementById('btnAddRevDeck').onclick = function () {
      const name = document.getElementById('inpRevDeckName').value.trim();
      const parentId = document.getElementById('selRevParentForDeck').value;
      if (!name) return;
      const d = EP.loadMasterDB();
      const newDeck = { id: uid('deck'), parentId: parentId, name: name };
      d.review.subDecks.push(newDeck);
      d.review.lastSelectedDeckId = newDeck.id;
      EP.saveMasterDB(d);
      document.getElementById('inpRevDeckName').value = '';
      renderAll();
      EP.showToast('✅ Đã thêm bộ giáo trình: ' + name);
    };

    document.getElementById('selRevDeckTarget').onchange = function () {
      const d = EP.loadMasterDB();
      d.review.lastSelectedDeckId = this.value;
      EP.saveMasterDB(d, true);
      renderSelectedDeckItems();
    };

    document.getElementById('btnAddRevItems').onclick = function () {
      const deckId = document.getElementById('selRevDeckTarget').value;
      if (!deckId) {
        EP.showToast('Vui lòng tạo và chọn một bộ giáo trình trước.');
        return;
      }
      const dateVN = document.getElementById('inpRevItemDate').value.trim();
      const dateISO = EP.vnToISO(dateVN);
      if (!dateISO) {
        EP.showToast('⚠️ Ngày ôn đầu không hợp lệ (DD/MM/YYYY).');
        return;
      }
      const lines = document.getElementById('txtRevBatchItems').value
        .split(/\r?\n/)
        .map(function (s) { return s.trim(); })
        .filter(Boolean);

      if (lines.length === 0) {
        EP.showToast('Vui lòng nhập ít nhất 1 tên bài học.');
        return;
      }

      const d = EP.loadMasterDB();
      lines.forEach(function (title) {
        d.review.items.push({
          id: uid('itm'),
          deckId: deckId,
          title: title,
          reps: 0,
          interval: 0,
          ef: 2.5,
          nextReviewISO: dateISO,
          completed: false
        });
      });
      EP.saveMasterDB(d);
      document.getElementById('txtRevBatchItems').value = '';
      renderAll();
      EP.showToast('✅ Đã thêm ' + lines.length + ' bài học vào kho!');
    };

    document.getElementById('btnGenerateReviewPlan').onclick = generateBalancedPlan;

    // Export / Import JSON
    document.getElementById('btnExportRevJson').onclick = function () {
      const d = EP.loadMasterDB();
      const blob = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'English_Program_Master_DB_' + EP.getTodayISO() + '.json';
      a.click();
      URL.revokeObjectURL(url);
      EP.showToast('⬇️ Đã xuất tệp sao lưu (.json)!');
    };

    document.getElementById('fileImportRevJson').onchange = function (e) {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function (ev) {
        try {
          const parsed = JSON.parse(ev.target.result);
          EP.showConfirmModal(
            '⚠️ Xác nhận nhập dữ liệu JSON',
            '<p>Ghi đè toàn bộ dữ liệu hiện tại bằng tệp <strong>' + escapeHtml(file.name) + '</strong>?</p>',
            function () {
              EP.saveMasterDB(parsed);
              renderAll();
              EP.showToast('✅ Khôi phục dữ liệu thành công!');
            },
            'Xác nhận nhập'
          );
        } catch (err) {
          EP.showToast('⚠️ Tệp JSON không hợp lệ!');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    };

    renderAll();
  }

  window.addEventListener('ep-db-updated', renderAll);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindEvents);
  } else {
    bindEvents();
  }
})();
