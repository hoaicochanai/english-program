/* ==========================================================================
   95/5 VOCAB TRACKER V5.1 - PAGINATION (50/100/150), IN-PLACE TICKING
   WITHOUT ROW JUMPING, KEYBOARD CURSOR SHORTCUTS & CONFIRM BATCH SAVE
   ========================================================================== */

(function () {
  'use strict';

  let lastResult = {
    totalTokens: 0,
    knownTokens: 0,
    ignoredTokens: 0,
    coverage: 0,
    unknownList: []
  };

  // In-place tick map: { [word]: 'known' | 'ignore' } (unmarked defaults to 'ignore' on save)
  let pendingDecisions = {};
  let pageSize = 50;
  let currentPage = 1;
  let filterSearch = '';
  let cursorRowIndex = 0; // Index within current visible page slice

  // Warehouse (Kho 1 / Kho 2) state
  let activeBank = 'known';
  let bankPage = 1;
  let bankSearch = '';

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateKPIs() {
    const db = EP_Core.getMasterDB();
    const knownCount = (db.vocab && Array.isArray(db.vocab.knownWords)) ? db.vocab.knownWords.length : 0;
    const ignoredCount = (db.vocab && Array.isArray(db.vocab.ignoredWords)) ? db.vocab.ignoredWords.length : 0;

    document.getElementById('voc-kpi-coverage').textContent = `${lastResult.coverage.toFixed(1)}%`;
    document.getElementById('voc-kpi-unique').textContent = `${lastResult.unknownList.length} từ`;
    document.getElementById('voc-kpi-known').textContent = `${knownCount} từ`;
    document.getElementById('voc-kpi-ignored').textContent = `${ignoredCount} từ`;

    let tickedKnown = 0;
    let tickedIgnore = 0;
    lastResult.unknownList.forEach((item) => {
      const st = pendingDecisions[item.word];
      if (st === 'known') tickedKnown++;
      else if (st === 'ignore') tickedIgnore++;
    });
    const unmarkedCount = Math.max(0, lastResult.unknownList.length - tickedKnown - tickedIgnore);
    document.getElementById('voc-batch-summary').textContent =
      `Đã tick: ${tickedKnown} Đã nắm · ${tickedIgnore} Bỏ qua · ${unmarkedCount} chưa tick (mặc định vào Kho 2)`;
  }

  function getFilteredCandidates() {
    if (!filterSearch) return lastResult.unknownList;
    const q = filterSearch.toLowerCase();
    return lastResult.unknownList.filter((it) => it.word.includes(q));
  }

  function renderAnalysisTable() {
    updateKPIs();
    const list = getFilteredCandidates();
    const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const startIdx = (currentPage - 1) * pageSize;
    const slice = list.slice(startIdx, startIdx + pageSize);
    if (cursorRowIndex >= slice.length) cursorRowIndex = Math.max(0, slice.length - 1);

    // Pagination bar
    const pagEl = document.getElementById('voc-pagination-controls');
    pagEl.innerHTML = `
      <span style="font-size:0.82rem;font-weight:600;color:var(--navy);">Trang ${currentPage} / ${totalPages} (${list.length} từ)</span>
      <button type="button" class="crud-btn" id="voc-prev-page" ${currentPage <= 1 ? 'disabled' : ''}>◀ Trang trước</button>
      <button type="button" class="crud-btn" id="voc-next-page" ${currentPage >= totalPages ? 'disabled' : ''}>Trang sau ▶</button>
    `;
    const btnPrev = document.getElementById('voc-prev-page');
    const btnNext = document.getElementById('voc-next-page');
    if (btnPrev) btnPrev.onclick = () => { currentPage--; cursorRowIndex = 0; renderAnalysisTable(); };
    if (btnNext) btnNext.onclick = () => { currentPage++; cursorRowIndex = 0; renderAnalysisTable(); };

    const wrap = document.getElementById('voc-analysis-table-wrap');
    if (!slice.length) {
      wrap.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);">Chưa có từ mới nào cần phân loại. Hãy dán văn bản hoặc nạp tệp ở Khối 1 rồi bấm <b>⚡ Phân tích 95/5</b>.</div>`;
      return;
    }

    const rowsHTML = slice.map((item, idx) => {
      const state = pendingDecisions[item.word] || '';
      const isCursor = idx === cursorRowIndex;
      const rowCls = [
        isCursor ? 'row-cursor-active' : '',
        state === 'known' ? 'row-marked-known' : '',
        state === 'ignore' ? 'row-marked-ignore' : ''
      ].filter(Boolean).join(' ');

      let statusBadge = `<span class="badge badge-gray">Chưa tick (Mặc định Kho 2)</span>`;
      if (state === 'known') statusBadge = `<span class="badge badge-good">✔️ Đã tick: Kho 1 (Đã nắm)</span>`;
      else if (state === 'ignore') statusBadge = `<span class="badge badge-warn">✔️ Đã tick: Kho 2 (Bỏ qua)</span>`;

      return `
        <tr class="${rowCls}" data-row-idx="${idx}" data-word="${escapeHTML(item.word)}">
          <td style="width:54px;color:var(--text-muted);">${startIdx + idx + 1}</td>
          <td><b style="font-size:0.95rem;color:var(--navy);">${escapeHTML(item.word)}</b></td>
          <td><span class="badge badge-navy">${item.count} lần</span></td>
          <td>${statusBadge}</td>
          <td>
            <div class="crud-actions">
              <button type="button" class="btn ${state === 'known' ? 'btn-good' : 'btn-outline'} btn-xs" data-mark="known" data-word="${escapeHTML(item.word)}">
                ${state === 'known' ? '☑️ Đã nắm' : '✅ Đã nắm'}
              </button>
              <button type="button" class="btn ${state === 'ignore' ? 'btn-danger' : 'btn-subtle'} btn-xs" data-mark="ignore" data-word="${escapeHTML(item.word)}">
                ${state === 'ignore' ? '☑️ Bỏ qua' : '⊘ Bỏ qua'}
              </button>
              ${state ? `<button type="button" class="crud-btn" data-mark="clear" data-word="${escapeHTML(item.word)}" title="Bỏ tick">↩️</button>` : ''}
            </div>
          </td>
        </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Từ vựng (Gốc chuẩn hóa)</th>
            <th>Tần suất</th>
            <th>Trạng thái đánh dấu tại chỗ</th>
            <th>Thao tác chọn lọc</th>
          </tr>
        </thead>
        <tbody>${rowsHTML}</tbody>
      </table>`;

    wrap.querySelectorAll('tbody tr').forEach((trEl) => {
      trEl.onclick = (e) => {
        if (e.target.closest('button')) return;
        cursorRowIndex = Number(trEl.getAttribute('data-row-idx') || 0);
        renderAnalysisTable();
      };
    });

    wrap.querySelectorAll('[data-mark]').forEach((btn) => {
      btn.onclick = () => {
        const w = btn.getAttribute('data-word');
        const act = btn.getAttribute('data-mark');
        if (act === 'clear' || pendingDecisions[w] === act) {
          delete pendingDecisions[w];
        } else {
          pendingDecisions[w] = act;
        }
        renderAnalysisTable();
      };
    });

    if (EP_Core.getLang() === 'en') EP_Core.applyLanguageToDOM();
  }

  function openCommitBatchConfirm() {
    if (!lastResult.unknownList.length) {
      EP_Core.showToast('⚠️ Chưa có danh sách từ mới nào để lưu kho.');
      return;
    }
    let knownCount = 0;
    let explicitIgnoreCount = 0;
    let defaultIgnoreCount = 0;

    lastResult.unknownList.forEach((it) => {
      const st = pendingDecisions[it.word];
      if (st === 'known') knownCount++;
      else if (st === 'ignore') explicitIgnoreCount++;
      else defaultIgnoreCount++;
    });

    const totalToKho2 = explicitIgnoreCount + defaultIgnoreCount;

    EP_Core.confirmAction(
      '💾 Xác Nhận Lưu Kho Từ Vựng',
      `
        <p>Hệ thống sẽ lưu toàn bộ <b>${lastResult.unknownList.length} từ</b> vừa phân tích theo quy tắc sau:</p>
        <ul style="margin:8px 0;padding-left:20px;">
          <li><b>Kho 1 (Đã nắm):</b> <span style="color:var(--good-text);font-weight:700;">${knownCount} từ</span> đã tick chọn.</li>
          <li><b>Kho 2 (Bỏ qua):</b> <span style="color:var(--inprocess-text);font-weight:700;">${totalToKho2} từ</span> (gồm ${explicitIgnoreCount} từ tick Bỏ qua + ${defaultIgnoreCount} từ không tick mặc định đưa vào Kho 2).</li>
        </ul>
        <p style="margin-bottom:0;">Bạn xác nhận lưu vào cơ sở dữ liệu ngay bây giờ?</p>
      `,
      () => {
        const allWords = lastResult.unknownList.map((it) => it.word);
        const res = VocabCore.commitBatchDecisions(allWords, pendingDecisions);
        pendingDecisions = {};
        const txt = document.getElementById('txt-vocab-source').value;
        lastResult = VocabCore.tokenizeAndAnalyze(txt);
        currentPage = 1;
        cursorRowIndex = 0;
        renderAnalysisTable();
        renderBankTable();
        EP_Core.showToast(`💾 Đã lưu xong: +${res.addedKnown} từ vào Kho 1, +${res.addedIgnored} từ vào Kho 2!`);
      },
      false
    );
  }

  function renderBankTable() {
    const db = EP_Core.getMasterDB();
    const rawList = activeBank === 'known'
      ? (db.vocab.knownWords || [])
      : (db.vocab.ignoredWords || []);

    const filtered = bankSearch
      ? rawList.filter((w) => w.includes(bankSearch.toLowerCase()))
      : rawList;

    const bankSize = 50;
    const totalPages = Math.max(1, Math.ceil(filtered.length / bankSize));
    if (bankPage > totalPages) bankPage = totalPages;
    if (bankPage < 1) bankPage = 1;

    const start = (bankPage - 1) * bankSize;
    const slice = filtered.slice(start, start + bankSize);

    document.getElementById('voc-bank-pagination').innerHTML = `
      <span style="font-size:0.82rem;font-weight:600;">Trang ${bankPage} / ${totalPages} (${filtered.length} từ)</span>
      <button type="button" class="crud-btn" id="bank-prev" ${bankPage <= 1 ? 'disabled' : ''}>◀ Trước</button>
      <button type="button" class="crud-btn" id="bank-next" ${bankPage >= totalPages ? 'disabled' : ''}>Sau ▶</button>
    `;
    const bp = document.getElementById('bank-prev');
    const bn = document.getElementById('bank-next');
    if (bp) bp.onclick = () => { bankPage--; renderBankTable(); };
    if (bn) bn.onclick = () => { bankPage++; renderBankTable(); };

    const wrap = document.getElementById('voc-bank-table-wrap');
    if (!slice.length) {
      wrap.innerHTML = `<div style="padding:16px;text-align:center;color:var(--text-muted);">Kho từ vựng này hiện đang trống.</div>`;
      return;
    }

    const rows = slice.map((w, idx) => `
      <tr>
        <td style="width:60px;color:var(--text-muted);">${start + idx + 1}</td>
        <td><b>${escapeHTML(w)}</b></td>
        <td>
          <div class="crud-actions">
            ${activeBank === 'known'
              ? `<button type="button" class="crud-btn" data-move-word="${escapeHTML(w)}" data-to="ignored">➔ Chuyển sang Kho 2 (Bỏ qua)</button>`
              : `<button type="button" class="crud-btn" data-move-word="${escapeHTML(w)}" data-to="known">➔ Chuyển sang Kho 1 (Đã nắm)</button>`}
            <button type="button" class="crud-btn del" data-move-word="${escapeHTML(w)}" data-to="remove" title="Xóa khỏi kho">🗑️</button>
          </div>
        </td>
      </tr>`).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Từ vựng</th>
            <th>Chuyển kho / Xóa</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;

    wrap.querySelectorAll('[data-move-word]').forEach((btn) => {
      btn.onclick = () => {
        const w = btn.getAttribute('data-move-word');
        const to = btn.getAttribute('data-to');
        VocabCore.moveWordBetweenBanks(w, to);
        updateKPIs();
        renderBankTable();
      };
    });
  }

  function handleKeyboardShortcuts(e) {
    const tag = (e.target && e.target.tagName) || '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    if (!lastResult.unknownList.length) return;

    if (e.ctrlKey && e.key === 'Enter') {
      e.preventDefault();
      openCommitBatchConfirm();
      return;
    }

    const list = getFilteredCandidates();
    const startIdx = (currentPage - 1) * pageSize;
    const slice = list.slice(startIdx, startIdx + pageSize);
    if (!slice.length) return;

    const currentItem = slice[cursorRowIndex];
    if (!currentItem) return;

    const k = e.key.toLowerCase();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (cursorRowIndex < slice.length - 1) cursorRowIndex++;
      renderAnalysisTable();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cursorRowIndex > 0) cursorRowIndex--;
      renderAnalysisTable();
    } else if (k === 'k' || e.key === '1') {
      e.preventDefault();
      pendingDecisions[currentItem.word] = 'known';
      if (cursorRowIndex < slice.length - 1) cursorRowIndex++;
      renderAnalysisTable();
    } else if (k === 'i' || e.key === '2') {
      e.preventDefault();
      pendingDecisions[currentItem.word] = 'ignore';
      if (cursorRowIndex < slice.length - 1) cursorRowIndex++;
      renderAnalysisTable();
    } else if (k === 'u' || e.key === '0') {
      e.preventDefault();
      delete pendingDecisions[currentItem.word];
      renderAnalysisTable();
    }
  }

  function initVocabUI() {
    document.getElementById('btn-analyze-vocab').onclick = () => {
      const txt = document.getElementById('txt-vocab-source').value;
      if (!txt.trim()) {
        EP_Core.showToast('⚠️ Hãy nhập văn bản hoặc nạp tệp trước khi phân tích.');
        return;
      }
      pendingDecisions = {};
      currentPage = 1;
      cursorRowIndex = 0;
      lastResult = VocabCore.tokenizeAndAnalyze(txt);
      renderAnalysisTable();
      EP_Core.showToast(`✅ Phân tích xong: Độ phủ ${lastResult.coverage.toFixed(1)}% · ${lastResult.unknownList.length} từ cần lọc.`);
    };

    document.getElementById('btn-clear-vocab-text').onclick = () => {
      document.getElementById('txt-vocab-source').value = '';
      pendingDecisions = {};
      lastResult = { totalTokens: 0, knownTokens: 0, ignoredTokens: 0, coverage: 0, unknownList: [] };
      renderAnalysisTable();
    };

    document.getElementById('inp-vocab-doc-file').onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const extracted = await VocabCore.extractTextFromFile(file);
        document.getElementById('txt-vocab-source').value = extracted;
        document.getElementById('btn-analyze-vocab').click();
      } catch (err) {
        EP_Core.showToast(`⚠️ ${err.message}`);
      }
    };

    document.getElementById('sel-vocab-page-size').onchange = (e) => {
      pageSize = Number(e.target.value || 50);
      currentPage = 1;
      cursorRowIndex = 0;
      renderAnalysisTable();
    };

    document.getElementById('inp-vocab-filter-search').oninput = (e) => {
      filterSearch = e.target.value.trim();
      currentPage = 1;
      cursorRowIndex = 0;
      renderAnalysisTable();
    };

    document.getElementById('btn-quick-mark-freq1').onclick = () => {
      let count = 0;
      lastResult.unknownList.forEach((it) => {
        if (it.count === 1 && !pendingDecisions[it.word]) {
          pendingDecisions[it.word] = 'known';
          count++;
        }
      });
      renderAnalysisTable();
      EP_Core.showToast(`⚡ Đã tick Đã nắm cho ${count} từ xuất hiện 1 lần.`);
    };

    document.getElementById('btn-quick-unmark-all').onclick = () => {
      pendingDecisions = {};
      renderAnalysisTable();
    };

    document.getElementById('btn-commit-vocab-batch').onclick = openCommitBatchConfirm;

    document.getElementById('btn-copy-unknown-words').onclick = () => {
      if (!lastResult.unknownList.length) return;
      const words = lastResult.unknownList
        .filter((it) => !pendingDecisions[it.word])
        .map((it) => it.word)
        .join('\n');
      navigator.clipboard.writeText(words).then(() => {
        EP_Core.showToast('📋 Đã sao chép danh sách từ mới vào bộ nhớ tạm!');
      });
    };

    document.querySelectorAll('#voc-bank-tabs .pill-btn').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('#voc-bank-tabs .pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeBank = btn.getAttribute('data-bank');
        bankPage = 1;
        renderBankTable();
      };
    });

    document.getElementById('inp-bank-search').oninput = (e) => {
      bankSearch = e.target.value.trim();
      bankPage = 1;
      renderBankTable();
    };

    // Header actions
    document.getElementById('btn-voc-export').onclick = () => EP_Core.exportMasterJSON();
    document.getElementById('inp-voc-import').onchange = (e) => {
      if (e.target.files && e.target.files[0]) EP_Core.importMasterJSON(e.target.files[0]);
    };
    const guideModal = document.getElementById('vocab-guide-modal');
    document.getElementById('btn-voc-guide').onclick = () => guideModal.classList.add('open');
    document.getElementById('btn-close-voc-guide').onclick = () => guideModal.classList.remove('open');
    document.getElementById('btn-ok-voc-guide').onclick = () => guideModal.classList.remove('open');

    document.getElementById('btn-voc-reset').onclick = () => {
      EP_Core.confirmAction(
        '⚠️ Xác Nhận Làm Trắng Kho Từ Vựng',
        'Toàn bộ từ trong Kho 1 (Đã nắm) và Kho 2 (Bỏ qua) sẽ được xóa sạch.',
        () => {
          const db = EP_Core.getMasterDB();
          db.vocab = EP_Core.createBlankMasterDB().vocab;
          EP_Core.saveMasterDB(db);
          pendingDecisions = {};
          renderAnalysisTable();
          renderBankTable();
          EP_Core.showToast('🗑️ Đã làm trắng dữ liệu 95/5 Vocab Tracker.');
        },
        true
      );
    };

    document.addEventListener('keydown', handleKeyboardShortcuts);
    window.addEventListener('ep-db-updated', () => {
      updateKPIs();
      renderBankTable();
    });

    renderAnalysisTable();
    renderBankTable();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVocabUI);
  } else {
    initVocabUI();
  }
})();
