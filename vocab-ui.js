/* ==========================================================================
   95/5 VOCAB TRACKER V5.2 - UI, PAGINATION (50/100/150), KEYBOARD & BATCH SAVE
   - Preserves 100% V5 analysis dashboard, 3-part progress bar & dual banks
   - Upgrades V5.2:
     1. Pagination (50 / 100 / 150 words/page) for Unknown list & Dual Banks
     2. Keyboard navigation (Up/Down arrows, 1 Known, 2 Ignored, 3 Commit, 0 Undo)
     3. Batch selection staging without jumping rows mid-review + Commit button
   ========================================================================== */

(function () {
  'use strict';

  let activeBank = 'core';
  let lastAnalysis = null;

  // Pagination & Keyboard Staging States
  let unkPage = 1;
  let unkPageSize = 50;
  let activeUnkIdx = 0;
  // Map<word, { status: 'known'|'ignored', bank: 'core'|'extended' }>
  let pendingSelections = new Map();

  let bankPage = 1;
  let bankPageSize = 50;

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateUndoBtn() {
    const btn = document.getElementById('btn-voc-undo');
    if (!btn) return;
    const top = EP_VocabCore.getUndoInfo();
    if (!top) {
      btn.disabled = true;
      btn.textContent = '↩️ Hoàn tác (0)';
    } else {
      btn.disabled = false;
      btn.textContent = `↩️ Hoàn tác: ${top.label}`;
    }
  }

  function updateBatchCommitButton() {
    const btn = document.getElementById('btn-voc-batch-commit');
    if (!btn) return;
    const count = pendingSelections.size;
    btn.textContent = `💾 Lưu kho (${count} đã chọn)`;
  }

  /* ========================================================================
     1. RUN 95/5 ANALYSIS & RENDER PAGINATED UNKNOWN LIST WITH KEYBOARD NAV
     ======================================================================== */
  function runAnalysis(preserveStaging) {
    const text = document.getElementById('txt-voc-source').value || '';
    const useLemma = document.getElementById('chk-voc-lemma').checked;

    if (!text.trim()) {
      document.getElementById('voc-analysis-result').style.display = 'none';
      return;
    }

    if (!preserveStaging) {
      pendingSelections.clear();
      unkPage = 1;
      activeUnkIdx = 0;
    }

    const res = EP_VocabCore.analyzeText95_5(text, useLemma);
    lastAnalysis = res;

    // Clean any staged words that are no longer unknown
    const currentUnkSet = new Set(res.unknownList.map((u) => u.word));
    Array.from(pendingSelections.keys()).forEach((w) => {
      if (!currentUnkSet.has(w)) pendingSelections.delete(w);
    });

    const box = document.getElementById('voc-analysis-result');
    box.style.display = 'block';

    const banner = document.getElementById('voc-readiness-banner');
    if (res.totalTokens === 0) {
      banner.innerHTML = `<div class="badge badge-warn">⚠️ Không tìm thấy từ tiếng Anh hợp lệ trong văn bản.</div>`;
    } else if (res.readinessPct >= 95) {
      banner.innerHTML = `<div class="badge badge-good" style="font-size:0.9rem;padding:8px 14px;">🎉 ĐẠT CHUẨN 95/5 (${res.readinessPct.toFixed(1)}% từ đã nắm + bỏ qua · chỉ ${res.unknownPct.toFixed(1)}% từ mới) — Sẵn sàng đọc hiểu tự nhiên!</div>`;
    } else {
      banner.innerHTML = `<div class="badge badge-bad" style="font-size:0.9rem;padding:8px 14px;">⚠️ CHƯA ĐẠT CHUẨN 95/5 (${res.readinessPct.toFixed(1)}% từ đã nắm + bỏ qua · ${res.unknownPct.toFixed(1)}% từ mới &gt; 5%) — Nên học trước các từ mới bên dưới.</div>`;
    }

    document.getElementById('stat-voc-known').textContent = `${res.knownPct.toFixed(1)}% (${res.knownCount} từ)`;
    document.getElementById('stat-voc-unknown').textContent = `${res.unknownPct.toFixed(1)}% (${res.unknownCount} từ)`;
    document.getElementById('stat-voc-ignored').textContent = `${res.ignoredPct.toFixed(1)}% (${res.ignoredCount} từ)`;

    document.getElementById('bar-voc-known').style.width = `${res.knownPct.toFixed(2)}%`;
    document.getElementById('bar-voc-ignored').style.width = `${res.ignoredPct.toFixed(2)}%`;
    document.getElementById('bar-voc-unknown').style.width = `${res.unknownPct.toFixed(2)}%`;

    document.getElementById('voc-unknown-unique-count').textContent = String(res.unknownList.length);
    renderUnknownPage();
    updateBatchCommitButton();
  }

  function renderUnknownPage() {
    const wrap = document.getElementById('voc-unknown-table-wrap');
    const pagWrap = document.getElementById('voc-unk-pagination');
    if (!wrap || !lastAnalysis) return;

    const list = lastAnalysis.unknownList;
    if (!list.length) {
      wrap.innerHTML = `<div style="padding:14px;text-align:center;color:var(--good-text);font-weight:700;">✅ Tuyệt vời! Không còn từ mới nào ngoài kho trong văn bản này.</div>`;
      if (pagWrap) pagWrap.innerHTML = '';
      return;
    }

    const totalPages = Math.max(1, Math.ceil(list.length / unkPageSize));
    if (unkPage > totalPages) unkPage = totalPages;
    if (unkPage < 1) unkPage = 1;

    const startIdx = (unkPage - 1) * unkPageSize;
    const endIdx = Math.min(list.length, startIdx + unkPageSize);
    const slice = list.slice(startIdx, endIdx);

    if (activeUnkIdx < 0) activeUnkIdx = 0;
    if (activeUnkIdx >= slice.length) activeUnkIdx = slice.length - 1;

    const rows = slice.map((item, localIdx) => {
      const staged = pendingSelections.get(item.word);
      const isFocused = localIdx === activeUnkIdx;
      const rowBg = isFocused ? 'background:#E0ECFF;' : (staged ? 'background:#F0FDF4;' : '');
      const bankVal = staged ? staged.bank : 'core';

      let badgeHtml = `<span style="font-size:0.78rem;color:var(--text-muted);">Chưa chọn</span>`;
      if (staged && staged.status === 'known') {
        badgeHtml = `<span class="badge badge-good">✅ Đã nắm</span>`;
      } else if (staged && staged.status === 'ignored') {
        badgeHtml = `<span class="badge badge-ignore">🚫 Bỏ qua</span>`;
      }

      return `
        <tr data-unk-row="${localIdx}" data-word="${escapeHTML(item.word)}" style="${rowBg}cursor:pointer;">
          <td>${startIdx + localIdx + 1}</td>
          <td><b>${escapeHTML(item.word)}</b></td>
          <td><span class="badge badge-navy">${item.freq} lần</span></td>
          <td>${badgeHtml}</td>
          <td>
            <select class="select" style="padding:3px 6px;font-size:0.8rem;" data-bank-for="${escapeHTML(item.word)}">
              <option value="core" ${bankVal === 'core' ? 'selected' : ''}>Kho 1: Cốt lõi</option>
              <option value="extended" ${bankVal === 'extended' ? 'selected' : ''}>Kho 2: Mở rộng / Bỏ qua</option>
            </select>
          </td>
          <td>
            <div class="crud-actions">
              <button type="button" class="btn btn-good btn-xs" data-stage-word="${escapeHTML(item.word)}" data-stage-status="known">✅ Đã nắm [1]</button>
              <button type="button" class="btn btn-subtle btn-xs" data-stage-word="${escapeHTML(item.word)}" data-stage-status="ignored">🚫 Bỏ qua [2]</button>
              ${staged ? `<button type="button" class="crud-btn" data-unstage-word="${escapeHTML(item.word)}" title="Hủy chọn">✖</button>` : ''}
            </div>
          </td>
        </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Từ gốc (Lemma)</th>
            <th>Tần suất</th>
            <th>Trạng thái chọn</th>
            <th>Đích lưu kho</th>
            <th>Đánh dấu nhanh (không nhảy dòng)</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;

    if (pagWrap) {
      pagWrap.innerHTML = renderPaginationControls(unkPage, totalPages, startIdx + 1, endIdx, list.length, 'unk');
      bindPaginationEvents(pagWrap, 'unk', totalPages);
    }

    // Bind row focus & staging buttons
    wrap.querySelectorAll('[data-unk-row]').forEach((tr) => {
      tr.onclick = (e) => {
        if (e.target.closest('button') || e.target.closest('select')) return;
        activeUnkIdx = Number(tr.getAttribute('data-unk-row'));
        renderUnknownPage();
      };
    });

    wrap.querySelectorAll('[data-stage-word]').forEach((btn) => {
      btn.onclick = () => {
        const w = btn.getAttribute('data-stage-word');
        const status = btn.getAttribute('data-stage-status');
        const bankSel = wrap.querySelector(`[data-bank-for="${CSS.escape(w)}"]`);
        const bank = bankSel ? bankSel.value : 'core';
        toggleStageWord(w, status, bank);
      };
    });

    wrap.querySelectorAll('[data-bank-for]').forEach((sel) => {
      sel.onchange = () => {
        const w = sel.getAttribute('data-bank-for');
        const cur = pendingSelections.get(w);
        if (cur) {
          cur.bank = sel.value;
          pendingSelections.set(w, cur);
        }
      };
    });

    wrap.querySelectorAll('[data-unstage-word]').forEach((btn) => {
      btn.onclick = () => {
        const w = btn.getAttribute('data-unstage-word');
        pendingSelections.delete(w);
        updateBatchCommitButton();
        renderUnknownPage();
      };
    });
  }

  function toggleStageWord(word, status, bank) {
    const cur = pendingSelections.get(word);
    if (cur && cur.status === status) {
      pendingSelections.delete(word);
    } else {
      pendingSelections.set(word, { status, bank: bank || 'core' });
    }
    updateBatchCommitButton();
    renderUnknownPage();
  }

  function commitAllStagedSelections() {
    if (pendingSelections.size === 0) {
      EP_Core.showToast('Bạn chưa đánh dấu từ nào để lưu vào kho.');
      return;
    }
    const entries = [];
    pendingSelections.forEach((val, word) => {
      entries.push({ word, bank: val.bank, status: val.status });
    });
    pendingSelections.clear();
    EP_VocabCore.batchUpsertWords(entries, true);
    updateBatchCommitButton();
    runAnalysis(true);
    renderBankTable();
  }

  /* ========================================================================
     2. RENDER DUAL WAREHOUSE TABLES WITH PAGINATION (50 / 100 / 150)
     ======================================================================== */
  function renderBankTable() {
    const st = EP_VocabCore.getVocabState();
    document.getElementById('cnt-bank-core').textContent = String(st.coreWords.length);
    document.getElementById('cnt-bank-ext').textContent = String(st.extendedWords.length);

    const list = activeBank === 'extended' ? st.extendedWords : st.coreWords;
    const query = (document.getElementById('inp-voc-search').value || '').trim().toLowerCase();
    const filterStatus = document.getElementById('sel-voc-filter-status').value;

    const filtered = list.filter((item) => {
      if (query && !item.word.includes(query)) return false;
      if (filterStatus !== 'all' && item.status !== filterStatus) return false;
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / bankPageSize));
    if (bankPage > totalPages) bankPage = totalPages;
    if (bankPage < 1) bankPage = 1;

    const startIdx = (bankPage - 1) * bankPageSize;
    const endIdx = Math.min(filtered.length, startIdx + bankPageSize);
    const slice = filtered.slice(startIdx, endIdx);

    const infoEl = document.getElementById('voc-bank-showing-info');
    if (infoEl) {
      infoEl.textContent = filtered.length
        ? `Hiển thị ${startIdx + 1}–${endIdx} / ${filtered.length} từ`
        : '0 từ';
    }

    const wrap = document.getElementById('voc-bank-table-wrap');
    const pagWrap = document.getElementById('voc-bank-pagination');

    if (!filtered.length) {
      wrap.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);">Kho từ vựng này đang trống hoặc không có từ nào khớp bộ lọc.</div>`;
      if (pagWrap) pagWrap.innerHTML = '';
      return;
    }

    const rows = slice.map((item, idx) => {
      const badge = item.status === 'ignored'
        ? `<span class="badge badge-ignore">🚫 Bỏ qua (Ignored)</span>`
        : `<span class="badge badge-good">✅ Đã nắm (Known)</span>`;

      return `
        <tr>
          <td>${startIdx + idx + 1}</td>
          <td><b>${escapeHTML(item.word)}</b></td>
          <td>${badge}</td>
          <td>${EP_Core.formatVNDate(item.addedAt)}</td>
          <td>
            <div class="crud-actions">
              <button type="button" class="btn btn-outline btn-xs" data-bact="toggle" data-word="${escapeHTML(item.word)}">🔄 Đổi trạng thái</button>
              <button type="button" class="crud-btn del" data-bact="del" data-word="${escapeHTML(item.word)}" title="Xóa khỏi kho">🗑️</button>
            </div>
          </td>
        </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Từ vựng (A-Z)</th>
            <th>Trạng thái</th>
            <th>Ngày cập nhật</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;

    if (pagWrap) {
      pagWrap.innerHTML = renderPaginationControls(bankPage, totalPages, startIdx + 1, endIdx, filtered.length, 'bank');
      bindPaginationEvents(pagWrap, 'bank', totalPages);
    }

    wrap.querySelectorAll('[data-bact]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-bact');
        const w = btn.getAttribute('data-word');
        if (act === 'toggle') {
          EP_VocabCore.toggleWordStatusInBank(w, activeBank);
        } else if (act === 'del') {
          EP_VocabCore.removeWordFromBank(w, activeBank);
        }
        renderBankTable();
        if (document.getElementById('txt-voc-source').value.trim()) {
          runAnalysis(true);
        }
      };
    });
  }

  function renderPaginationControls(curPage, totalPages, fromNum, toNum, totalItems, scope) {
    return `
      <span style="font-size:0.82rem;color:var(--text-muted);">
        Trang <b>${curPage}/${totalPages}</b> (Mục ${fromNum}–${toNum} / ${totalItems})
      </span>
      <div class="crud-actions">
        <button type="button" class="btn btn-outline btn-xs" data-pag-scope="${scope}" data-pag-dir="first" ${curPage <= 1 ? 'disabled' : ''}>⏮ Đầu</button>
        <button type="button" class="btn btn-outline btn-xs" data-pag-scope="${scope}" data-pag-dir="prev" ${curPage <= 1 ? 'disabled' : ''}>◀ Trước</button>
        <button type="button" class="btn btn-outline btn-xs" data-pag-scope="${scope}" data-pag-dir="next" ${curPage >= totalPages ? 'disabled' : ''}>Sau ▶</button>
        <button type="button" class="btn btn-outline btn-xs" data-pag-scope="${scope}" data-pag-dir="last" ${curPage >= totalPages ? 'disabled' : ''}>Cuối ⏭</button>
      </div>`;
  }

  function bindPaginationEvents(container, scope, totalPages) {
    container.querySelectorAll('[data-pag-dir]').forEach((btn) => {
      btn.onclick = () => {
        const dir = btn.getAttribute('data-pag-dir');
        if (scope === 'unk') {
          if (dir === 'first') unkPage = 1;
          else if (dir === 'prev') unkPage = Math.max(1, unkPage - 1);
          else if (dir === 'next') unkPage = Math.min(totalPages, unkPage + 1);
          else if (dir === 'last') unkPage = totalPages;
          activeUnkIdx = 0;
          renderUnknownPage();
        } else {
          if (dir === 'first') bankPage = 1;
          else if (dir === 'prev') bankPage = Math.max(1, bankPage - 1);
          else if (dir === 'next') bankPage = Math.min(totalPages, bankPage + 1);
          else if (dir === 'last') bankPage = totalPages;
          renderBankTable();
        }
      };
    });
  }

  /* ========================================================================
     3. GLOBAL KEYBOARD SHORTCUTS FOR RAPID VOCABULARY REVIEW
     ======================================================================== */
  function handleVocabKeyboard(e) {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (!lastAnalysis || !lastAnalysis.unknownList.length) return;

    const list = lastAnalysis.unknownList;
    const startIdx = (unkPage - 1) * unkPageSize;
    const endIdx = Math.min(list.length, startIdx + unkPageSize);
    const slice = list.slice(startIdx, endIdx);
    if (!slice.length) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (activeUnkIdx < slice.length - 1) {
        activeUnkIdx++;
      } else if (endIdx < list.length) {
        unkPage++;
        activeUnkIdx = 0;
      }
      renderUnknownPage();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (activeUnkIdx > 0) {
        activeUnkIdx--;
      } else if (unkPage > 1) {
        unkPage--;
        activeUnkIdx = unkPageSize - 1;
      }
      renderUnknownPage();
    } else if (e.key === '1') {
      e.preventDefault();
      const item = slice[activeUnkIdx];
      if (item) toggleStageWord(item.word, 'known', 'core');
    } else if (e.key === '2') {
      e.preventDefault();
      const item = slice[activeUnkIdx];
      if (item) toggleStageWord(item.word, 'ignored', 'extended');
    } else if (e.key === '3') {
      e.preventDefault();
      commitAllStagedSelections();
    } else if (e.key === '0') {
      e.preventDefault();
      if (EP_VocabCore.undoVocabAction()) {
        renderBankTable();
        runAnalysis(true);
      }
    }
  }

  /* ========================================================================
     4. EVENT WIRING & INITIALIZATION
     ======================================================================== */
  function initVocabUI() {
    document.getElementById('btn-voc-analyze').onclick = () => runAnalysis(false);
    document.getElementById('btn-voc-batch-commit').onclick = commitAllStagedSelections;

    document.getElementById('sel-voc-unk-page-size').onchange = (e) => {
      unkPageSize = Number(e.target.value || 50);
      unkPage = 1;
      activeUnkIdx = 0;
      renderUnknownPage();
    };

    document.getElementById('sel-voc-bank-page-size').onchange = (e) => {
      bankPageSize = Number(e.target.value || 50);
      bankPage = 1;
      renderBankTable();
    };

    document.getElementById('btn-voc-clear-text').onclick = () => {
      document.getElementById('txt-voc-source').value = '';
      document.getElementById('voc-analysis-result').style.display = 'none';
      lastAnalysis = null;
      pendingSelections.clear();
      updateBatchCommitButton();
    };

    document.getElementById('inp-voc-doc-file').onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        EP_Core.showToast(`⏳ Đang trích xuất nội dung từ "${file.name}"...`);
        const extracted = await EP_VocabCore.extractTextFromFile(file);
        document.getElementById('txt-voc-source').value = extracted;
        runAnalysis(false);
        EP_Core.showToast(`✅ Đã nạp & phân tích tệp "${file.name}"!`);
      } catch (err) {
        EP_Core.showToast('❌ ' + (err.message || 'Lỗi đọc tệp.'));
      } finally {
        e.target.value = '';
      }
    };

    document.getElementById('btn-voc-copy-unknown').onclick = () => {
      if (!lastAnalysis || !lastAnalysis.unknownList.length) return;
      const words = lastAnalysis.unknownList.map((x) => x.word).join('\n');
      navigator.clipboard.writeText(words).then(() => {
        EP_Core.showToast(`📋 Đã sao chép ${lastAnalysis.unknownList.length} từ mới vào bộ nhớ tạm!`);
      });
    };

    // Bank tab switching
    document.querySelectorAll('[data-voc-bank]').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('[data-voc-bank]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeBank = btn.getAttribute('data-voc-bank');
        bankPage = 1;
        renderBankTable();
      };
    });

    // Quick batch add to active bank
    document.getElementById('btn-voc-quick-add').onclick = () => {
      const raw = document.getElementById('inp-voc-quick-add').value || '';
      const status = document.getElementById('sel-voc-quick-status').value;
      const useLemma = document.getElementById('chk-voc-lemma').checked;
      const tokens = EP_VocabCore.extractTokens(raw, useLemma);
      const unique = Array.from(new Set(tokens));
      if (!unique.length) {
        EP_Core.showToast('Vui lòng nhập ít nhất 1 từ tiếng Anh hợp lệ.');
        return;
      }
      const entries = unique.map((w) => ({ word: w, bank: activeBank, status }));
      EP_VocabCore.batchUpsertWords(entries, false);
      document.getElementById('inp-voc-quick-add').value = '';
      renderBankTable();
      if (document.getElementById('txt-voc-source').value.trim()) runAnalysis(true);
      EP_Core.showToast(`➕ Đã nạp ${unique.length} từ vào ${activeBank === 'extended' ? 'Kho 2' : 'Kho 1'}!`);
    };

    document.getElementById('inp-voc-search').oninput = () => { bankPage = 1; renderBankTable(); };
    document.getElementById('sel-voc-filter-status').onchange = () => { bankPage = 1; renderBankTable(); };

    const guideModal = document.getElementById('voc-guide-modal');
    if (guideModal) {
      document.getElementById('btn-voc-guide').onclick = () => guideModal.classList.add('open');
      document.getElementById('btn-close-voc-guide').onclick = () => guideModal.classList.remove('open');
      document.getElementById('btn-ok-voc-guide').onclick = () => guideModal.classList.remove('open');
    }

    document.getElementById('btn-voc-undo').onclick = () => {
      if (EP_VocabCore.undoVocabAction()) {
        renderBankTable();
        if (document.getElementById('txt-voc-source').value.trim()) runAnalysis(true);
      }
    };

    document.getElementById('btn-voc-reset').onclick = () => {
      EP_Core.confirmAction(
        '⚠️ Xác Nhận Làm Trắng Kho Từ Vựng',
        'Toàn bộ từ vựng trong Kho 1 và Kho 2 sẽ bị xóa trắng. Bạn vẫn có thể bấm Hoàn tác ngay sau đó nếu đổi ý.',
        () => {
          EP_VocabCore.commitVocabState({ coreWords: [], extendedWords: [], knownWords: [], ignoredWords: [] }, 'Làm trắng kho từ vựng');
          renderBankTable();
          if (document.getElementById('txt-voc-source').value.trim()) runAnalysis(false);
          EP_Core.showToast('🗑️ Đã làm trắng kho từ vựng.');
        },
        true
      );
    };

    document.addEventListener('keydown', handleVocabKeyboard);

    window.addEventListener('ep-vocab-updated', updateUndoBtn);
    window.addEventListener('ep-db-updated', () => {
      renderBankTable();
      updateUndoBtn();
    });

    renderBankTable();
    updateUndoBtn();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVocabUI);
  } else {
    initVocabUI();
  }
})();
