(function () {
  'use strict';

  const C = window.EP_Core;
  const VC = window.EP_VocabCore;
  if (!C || !VC) return;

  const PAGE_SIZE = 30;
  let currentAnalysis = null;
  let currentPage = 1;

  function switchTab(tabName) {
    document.querySelectorAll('[data-voc-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-voc-tab') === tabName);
    });
    document.querySelectorAll('.tab-pane').forEach(pane => {
      pane.classList.toggle('active', pane.id === `voc-pane-${tabName}`);
    });
    if (tabName === 'warehouse') {
      renderWarehouses();
    }
  }

  function runAnalysis() {
    const lang = C.getLang();
    const raw = (document.getElementById('voc-input-textarea') || {}).value || '';
    const useLemma = Boolean((document.getElementById('chk-voc-lemmatize') || {}).checked);

    const tokens = VC.tokenizeText(raw, useLemma);
    if (!tokens.length) {
      C.showToast(lang === 'en' ? 'Please enter or load English text first!' : 'Vui lòng dán văn bản hoặc nạp tệp tiếng Anh trước!');
      return;
    }

    currentAnalysis = VC.analyzeTokens(tokens);
    currentPage = 1;
    renderAnalysisResults();
  }

  function renderAnalysisResults() {
    const card = document.getElementById('voc-results-card');
    if (!card || !currentAnalysis) return;
    card.style.display = 'block';

    const lang = C.getLang();
    const res = currentAnalysis;

    // 1. Banner & 3-part breakdown
    const banner = document.getElementById('voc-readiness-banner');
    const isReady = res.readyPct >= 95;
    if (banner) {
      banner.innerHTML = lang === 'en'
        ? `📊 Comprehension Coverage: <span style="color:${isReady ? 'var(--good)' : 'var(--warn)'};">${res.readyPct.toFixed(1)}%</span> ${isReady ? '✅ Ideal 95/5 Zone!' : '⚠️ Below 95% Target'}`
        : `📊 Độ Phủ Hiểu Văn Bản: <span style="color:${isReady ? 'var(--good)' : 'var(--warn)'};">${res.readyPct.toFixed(1)}%</span> ${isReady ? '✅ Đạt chuẩn 95/5!' : '⚠️ Dưới mức chuẩn 95%'}`;
    }

    document.getElementById('voc-stat-known').textContent = `${res.knownPct.toFixed(1)}% (${res.knownTokens})`;
    document.getElementById('voc-stat-ignored').textContent = `${res.ignoredPct.toFixed(1)}% (${res.ignoredTokens})`;
    document.getElementById('voc-stat-unknown').textContent = `${res.unknownPct.toFixed(1)}% (${res.unknownTokens})`;

    // 2. Pagination (30 words/page)
    const list = res.unknownList;
    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const pageInfo = document.getElementById('voc-page-info');
    if (pageInfo) {
      pageInfo.textContent = lang === 'en'
        ? `Page ${currentPage} / ${totalPages} (${list.length} new words)`
        : `Trang ${currentPage} / ${totalPages} (${list.length} từ mới)`;
    }

    const prevBtn = document.getElementById('btn-voc-page-prev');
    const nextBtn = document.getElementById('btn-voc-page-next');
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;

    const tbody = document.getElementById('voc-unknown-tbody');
    if (!tbody) return;

    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--good);font-weight:700;padding:16px;">
        ${lang === 'en' ? '🎉 100% of words are already in Kho 1 or Kho 2!' : '🎉 Tuyệt vời! 100% từ vựng trong tài liệu đều đã nằm trong Kho 1 hoặc Kho 2!'}
      </td></tr>`;
      return;
    }

    const startIdx = (currentPage - 1) * PAGE_SIZE;
    const slice = list.slice(startIdx, startIdx + PAGE_SIZE);

    tbody.innerHTML = slice.map((item, i) => {
      const globalIdx = startIdx + i + 1;
      const isK1 = item.decision === 'known';
      const isK2 = item.decision === 'ignored';
      const rowBg = isK1 ? 'background:#EAFBF0;' : (isK2 ? 'background:#F1F5F9;' : '');
      return `
        <tr style="${rowBg}" data-word-row="${item.word}">
          <td style="color:var(--text-muted);font-weight:600;">${globalIdx}</td>
          <td style="font-weight:700;font-size:0.95rem;color:var(--navy);">${item.word}</td>
          <td><span class="badge badge-navy">${item.count}x</span></td>
          <td>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-xs ${isK1 ? '' : 'btn-outline'}" data-mark-word="${item.word}" data-mark-type="known">
                ${lang === 'en' ? '✅ Known (Kho 1)' : '✅ Đã biết (Kho 1)'}
              </button>
              <button type="button" class="btn btn-xs ${isK2 ? 'btn-danger' : 'btn-subtle'}" data-mark-word="${item.word}" data-mark-type="ignored">
                ${lang === 'en' ? '⏭️ Ignore (Kho 2)' : '⏭️ Bỏ qua (Kho 2)'}
              </button>
            </div>
          </td>
        </tr>`;
    }).join('');

    // In-place marking without row jumping
    tbody.querySelectorAll('[data-mark-word]').forEach(btn => {
      btn.onclick = () => {
        const w = btn.getAttribute('data-mark-word');
        const type = btn.getAttribute('data-mark-type');
        const target = res.unknownList.find(x => x.word === w);
        if (!target) return;
        target.decision = (target.decision === type) ? null : type;
        renderAnalysisResults();
      };
    });
  }

  function commitMarkedWordsWithConfirm() {
    if (!currentAnalysis || !currentAnalysis.unknownList.length) return;
    const lang = C.getLang();
    const list = currentAnalysis.unknownList;

    const toKho1 = list.filter(x => x.decision === 'known').map(x => x.word);
    const explicitKho2 = list.filter(x => x.decision === 'ignored').map(x => x.word);
    const unmarkedToKho2 = list.filter(x => !x.decision).map(x => x.word);
    const totalKho2 = explicitKho2.concat(unmarkedToKho2);

    const msg = lang === 'en'
      ? `Confirm saving analyzed words into storage?<br><br>
         • <b>Kho 1 (Known):</b> ${toKho1.length} words<br>
         • <b>Kho 2 (Ignored):</b> ${totalKho2.length} words (${explicitKho2.length} marked + ${unmarkedToKho2.length} unmarked defaulting to Kho 2)`
      : `Bạn có chắc chắn muốn lưu kết quả phân loại vào bộ nhớ không?<br><br>
         • <b>Kho 1 (Từ đã biết):</b> ${toKho1.length} từ<br>
         • <b>Kho 2 (Từ bỏ qua):</b> ${totalKho2.length} từ (gồm ${explicitKho2.length} từ đã chọn Bỏ qua + ${unmarkedToKho2.length} từ chưa đánh dấu mặc định vào Kho 2)`;

    C.confirmAction(
      lang === 'en' ? '💾 Confirm Save to Warehouses' : '💾 Xác Nhận Lưu Từ Vựng Vào Kho',
      msg,
      () => {
        const db = VC.ensureVocabState();
        const k1Set = new Set(db.vocab.knownWords.map(w => w.toLowerCase()));
        const k2Set = new Set(db.vocab.ignoredWords.map(w => w.toLowerCase()));

        toKho1.forEach(w => {
          k2Set.delete(w);
          k1Set.add(w);
        });
        totalKho2.forEach(w => {
          if (!k1Set.has(w)) k2Set.add(w);
        });

        db.vocab.knownWords = Array.from(k1Set).sort();
        db.vocab.ignoredWords = Array.from(k2Set).sort();
        C.saveMasterDB(db);

        runAnalysis();
        renderWarehouses();
        C.showToast(lang === 'en'
          ? `Saved ${toKho1.length} to Kho 1 & ${totalKho2.length} to Kho 2!`
          : `Đã lưu ${toKho1.length} từ vào Kho 1 và ${totalKho2.length} từ vào Kho 2!`);
      },
      false
    );
  }

  function renderWarehouses() {
    const db = VC.ensureVocabState();
    const lang = C.getLang();

    const k1All = [...db.vocab.knownWords].sort();
    const k2All = [...db.vocab.ignoredWords].sort();

    const title1 = document.getElementById('voc-kho1-title');
    const title2 = document.getElementById('voc-kho2-title');
    if (title1) title1.textContent = lang === 'en' ? `✅ Warehouse 1: Known Words (${k1All.length})` : `✅ Kho 1: Từ Vựng Đã Biết (${k1All.length})`;
    if (title2) title2.textContent = lang === 'en' ? `⏭️ Warehouse 2: Ignored / Names (${k2All.length})` : `⏭️ Kho 2: Từ Bỏ Qua / Tên Riêng (${k2All.length})`;

    const q1 = ((document.getElementById('voc-search-kho1') || {}).value || '').trim().toLowerCase();
    const q2 = ((document.getElementById('voc-search-kho2') || {}).value || '').trim().toLowerCase();

    const list1 = document.getElementById('voc-list-kho1');
    const list2 = document.getElementById('voc-list-kho2');

    if (list1) {
      const filtered1 = q1 ? k1All.filter(w => w.includes(q1)) : k1All;
      list1.innerHTML = filtered1.slice(0, 400).map(w => `
        <span class="badge badge-good" style="display:inline-flex;align-items:center;gap:5px;">
          ${w}
          <button type="button" style="border:none;background:none;color:var(--danger);cursor:pointer;font-weight:700;padding:0;" data-del-k1="${w}">×</button>
        </span>`).join('') || `<span style="color:var(--text-muted);font-size:0.85rem;">${lang === 'en' ? 'Empty' : 'Chưa có từ nào'}</span>`;

      list1.querySelectorAll('[data-del-k1]').forEach(btn => {
        btn.onclick = () => {
          const word = btn.getAttribute('data-del-k1');
          const cur = VC.ensureVocabState();
          cur.vocab.knownWords = cur.vocab.knownWords.filter(x => x !== word);
          C.saveMasterDB(cur);
          renderWarehouses();
        };
      });
    }

    if (list2) {
      const filtered2 = q2 ? k2All.filter(w => w.includes(q2)) : k2All;
      list2.innerHTML = filtered2.slice(0, 400).map(w => `
        <span class="badge badge-navy" style="display:inline-flex;align-items:center;gap:5px;">
          ${w}
          <button type="button" style="border:none;background:none;color:var(--danger);cursor:pointer;font-weight:700;padding:0;" data-del-k2="${w}">×</button>
        </span>`).join('') || `<span style="color:var(--text-muted);font-size:0.85rem;">${lang === 'en' ? 'Empty' : 'Chưa có từ nào'}</span>`;

      list2.querySelectorAll('[data-del-k2]').forEach(btn => {
        btn.onclick = () => {
          const word = btn.getAttribute('data-del-k2');
          const cur = VC.ensureVocabState();
          cur.vocab.ignoredWords = cur.vocab.ignoredWords.filter(x => x !== word);
          C.saveMasterDB(cur);
          renderWarehouses();
        };
      });
    }
  }

  function bindEvents() {
    document.querySelectorAll('[data-voc-tab]').forEach(btn => {
      btn.onclick = () => switchTab(btn.getAttribute('data-voc-tab'));
    });

    const guideModal = document.getElementById('modal-vocab-guide');
    const openG = document.getElementById('btn-vocab-guide');
    if (openG && guideModal) openG.onclick = () => guideModal.classList.add('open');
    const closeX = document.getElementById('btn-close-voc-guide-x');
    const closeOk = document.getElementById('btn-close-voc-guide-ok');
    if (closeX) closeX.onclick = () => guideModal.classList.remove('open');
    if (closeOk) closeOk.onclick = () => guideModal.classList.remove('open');

    const btnAnalyze = document.getElementById('btn-voc-analyze');
    if (btnAnalyze) btnAnalyze.onclick = runAnalysis;

    const btnClear = document.getElementById('btn-voc-clear-text');
    if (btnClear) {
      btnClear.onclick = () => {
        document.getElementById('voc-input-textarea').value = '';
        document.getElementById('voc-results-card').style.display = 'none';
        currentAnalysis = null;
      };
    }

    const fileBtn = document.getElementById('btn-voc-load-file');
    const fileInp = document.getElementById('input-voc-file');
    if (fileBtn && fileInp) {
      fileBtn.onclick = () => fileInp.click();
      fileInp.onchange = async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const lang = C.getLang();
        try {
          C.showToast(lang === 'en' ? `Reading ${file.name}...` : `Đang đọc nội dung tệp ${file.name}...`);
          const text = await VC.extractTextFromFile(file);
          document.getElementById('voc-input-textarea').value = text;
          runAnalysis();
        } catch (err) {
          C.showToast(lang === 'en' ? 'Failed to parse document.' : 'Không thể đọc tệp tài liệu này.');
        }
        fileInp.value = '';
      };
    }

    const prevBtn = document.getElementById('btn-voc-page-prev');
    const nextBtn = document.getElementById('btn-voc-page-next');
    if (prevBtn) prevBtn.onclick = () => { if (currentPage > 1) { currentPage--; renderAnalysisResults(); } };
    if (nextBtn) nextBtn.onclick = () => { currentPage++; renderAnalysisResults(); };

    const copyBtn = document.getElementById('btn-voc-copy-unknown');
    if (copyBtn) {
      copyBtn.onclick = () => {
        if (!currentAnalysis || !currentAnalysis.unknownList.length) return;
        const words = currentAnalysis.unknownList.filter(x => !x.decision).map(x => x.word).join('
');
        navigator.clipboard.writeText(words).then(() => {
          C.showToast(C.getLang() === 'en' ? 'Copied unknown words!' : 'Đã sao chép danh sách từ mới vào bộ nhớ tạm!');
        });
      };
    }

    const commitBtn = document.getElementById('btn-voc-commit-batch');
    if (commitBtn) commitBtn.onclick = commitMarkedWordsWithConfirm;

    const s1 = document.getElementById('voc-search-kho1');
    const s2 = document.getElementById('voc-search-kho2');
    if (s1) s1.oninput = renderWarehouses;
    if (s2) s2.oninput = renderWarehouses;

    const clrK1 = document.getElementById('btn-voc-clear-kho1');
    if (clrK1) {
      clrK1.onclick = () => {
        const lang = C.getLang();
        C.confirmAction(
          lang === 'en' ? '⚠️ Clear Kho 1' : '⚠️ Xóa Toàn Bộ Kho 1',
          lang === 'en' ? 'Delete all words in Kho 1 (Known Words)?' : 'Bạn có chắc muốn xóa sạch toàn bộ từ trong <b>Kho 1 (Từ đã biết)</b>?',
          () => {
            const db = VC.ensureVocabState();
            db.vocab.knownWords = [];
            C.saveMasterDB(db);
            renderWarehouses();
          },
          true
        );
      };
    }

    const clrK2 = document.getElementById('btn-voc-clear-kho2');
    if (clrK2) {
      clrK2.onclick = () => {
        const lang = C.getLang();
        C.confirmAction(
          lang === 'en' ? '⚠️ Clear Kho 2' : '⚠️ Xóa Toàn Bộ Kho 2',
          lang === 'en' ? 'Delete all words in Kho 2 (Ignored Words)?' : 'Bạn có chắc muốn xóa sạch toàn bộ từ trong <b>Kho 2 (Từ bỏ qua)</b>?',
          () => {
            const db = VC.ensureVocabState();
            db.vocab.ignoredWords = [];
            C.saveMasterDB(db);
            renderWarehouses();
          },
          true
        );
      };
    }

    const runImp = document.getElementById('btn-voc-run-import');
    if (runImp) {
      runImp.onclick = () => {
        const lang = C.getLang();
        const target = document.getElementById('voc-import-target').value;
        const useLemma = document.getElementById('chk-voc-import-lemma').checked;
        const raw = document.getElementById('voc-import-textarea').value;
        const matches = raw.toLowerCase().match(/[a-z]+/g) || [];
        if (!matches.length) {
          C.showToast(lang === 'en' ? 'No valid English words found.' : 'Không tìm thấy từ tiếng Anh hợp lệ để nạp.');
          return;
        }
        const db = VC.ensureVocabState();
        const set = new Set((target === 'known' ? db.vocab.knownWords : db.vocab.ignoredWords).map(w => w.toLowerCase()));
        matches.forEach(w => {
          const norm = useLemma ? VC.lemmatizeSingle(w) : w;
          if (norm) set.add(norm);
        });
        if (target === 'known') db.vocab.knownWords = Array.from(set).sort();
        else db.vocab.ignoredWords = Array.from(set).sort();

        C.saveMasterDB(db);
        document.getElementById('voc-import-textarea').value = '';
        renderWarehouses();
        C.showToast(lang === 'en'
          ? `Imported ${matches.length} words into ${target === 'known' ? 'Kho 1' : 'Kho 2'}!`
          : `Đã nạp xong vào ${target === 'known' ? 'Kho 1 (Từ đã biết)' : 'Kho 2 (Từ bỏ qua)'}!`);
      };
    }

    window.addEventListener('ep-db-updated', renderWarehouses);
    window.addEventListener('ep-lang-changed', () => {
      renderAnalysisResults();
      renderWarehouses();
    });
  }

  bindEvents();
  renderWarehouses();
})();
