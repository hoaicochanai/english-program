/* ==========================================================================
   ENGLISH PROGRAM V5.3 — 95/5 VOCAB TRACKER UI CONTROLLER (vocab-ui.js)
   - Horizontal Workspace Tabs Integration
   - Pagination (50 / 100 / 150 words per page) sorted A -> Z
   - Bilingual Toggle (VI / EN) + 3-Part Coverage Breakdown + Safe Confirmations
   ========================================================================== */

(function () {
  'use strict';

  let currentPage = 1;
  let lastAnalysisResult = null;

  const I18N = {
    vi: {
      title: '📘 95/5 VOCAB TRACKER',
      tabCov: '📊 Kiểm Tra Độ Phủ Văn Bản',
      tabBank: '🗂 Kho Từ Vựng & Phân Trang',
      tabImp: '📥 Nạp Từ Vựng & Danh Mục Cốt Lõi',
      tabBak: '💾 Sao Lưu & Dọn Dẹp',
      lblCheck: '📊 Phân Tích Độ Phủ Đọc Hiểu (Mục Tiêu ≥ 95%)',
      lblBank: '🗂 Quản Lý Kho Từ Vựng (A → Z)'
    },
    en: {
      title: '📘 95/5 VOCAB TRACKER',
      tabCov: '📊 Text Coverage Analyzer',
      tabBank: '🗂 Vocabulary Bank & Pagination',
      tabImp: '📥 Import Words & Core Lists',
      tabBak: '💾 Backup & Cleanup',
      lblCheck: '📊 Reading Comprehension Coverage (Target ≥ 95%)',
      lblBank: '🗂 Vocabulary Warehouse Manager (A → Z)'
    }
  };

  function applyLanguage() {
    const db = EP.loadMasterDB();
    const lang = db.lang === 'en' ? 'en' : 'vi';
    const t = I18N[lang];
    const setTxt = function (id, val) {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setTxt('vTitle', t.title);
    setTxt('tabBtnCoverage', t.tabCov);
    setTxt('tabBtnBank', t.tabBank);
    setTxt('tabBtnImport', t.tabImp);
    setTxt('tabBtnBackup', t.tabBak);
    setTxt('lblCheckTitle', t.lblCheck);
    setTxt('lblBankTitle', t.lblBank);
  }

  function updateUndoButtons() {
    const enabled = VocabCore.canUndo();
    const b1 = document.getElementById('btnUndoVocab');
    const b2 = document.getElementById('btnUndoBank');
    if (b1) b1.disabled = !enabled;
    if (b2) b2.disabled = !enabled;
  }

  function updateCoreStats() {
    const db = EP.loadMasterDB();
    const el = document.getElementById('coreCountDisplay');
    if (el) {
      el.textContent = 'Hiện có: ' + (db.vocab.core3000 || []).length + ' từ cốt lõi trong hệ thống';
    }
  }

  /* ---------- 1. COVERAGE RENDERER ---------- */
  function runAndRenderCoverage() {
    const text = document.getElementById('txtCoverageInput').value;
    const res = VocabCore.analyzeCoverage(text);
    lastAnalysisResult = res;

    const box = document.getElementById('coverageSummaryBox');
    if (res.totalTokens === 0) {
      box.style.display = 'none';
      EP.showToast('Vui lòng nhập hoặc tải văn bản tiếng Anh trước khi phân tích.');
      return;
    }

    box.style.display = 'block';
    document.getElementById('covKnownStat').textContent =
      'Đã biết: ' + res.knownPct + '% (' + res.knownCount + '/' + res.totalTokens + ' lượt từ)';
    document.getElementById('covNewStat').textContent =
      'Từ mới: ' + res.newPct + '% (' + res.newCount + ' lượt từ · ' + res.newUniqueWords.length + ' từ gốc)';
    document.getElementById('covIgnoredStat').textContent =
      'Bỏ qua: ' + res.ignoredPct + '% (' + res.ignoredCount + ' lượt từ)';

    const readiness = res.knownPct + res.ignoredPct;
    const banner = document.getElementById('covReadinessBanner');
    if (res.knownPct >= 95) {
      banner.className = 'card st-good';
      banner.innerHTML = '<strong>✅ Đạt chuẩn 95/5 (' + res.knownPct + '% từ đã biết):</strong> Văn bản này rất lý tưởng để đọc hiểu tự nhiên và luyện phản xạ!';
    } else if (readiness >= 90) {
      banner.className = 'card st-inprocess';
      banner.innerHTML = '<strong>⚡ Khá phù hợp (' + res.knownPct + '% đã biết · ' + readiness.toFixed(1) + '% tổng sẵn sàng):</strong> Chỉ còn ' + res.newUniqueWords.length + ' từ mới cần làm quen.';
    } else {
      banner.className = 'card st-bad';
      banner.innerHTML = '<strong>⚠️ Tỷ lệ từ mới cao (' + res.newPct + '% từ mới):</strong> Nên nạp trước các từ mới bên dưới hoặc chọn tài liệu vừa sức hơn.';
    }

    const chipsWrap = document.getElementById('covNewWordChips');
    chipsWrap.innerHTML = '';

    if (res.newUniqueWords.length === 0) {
      chipsWrap.innerHTML = '<span class="badge st-good">🎉 Bạn đã biết 100% từ vựng trong đoạn văn này!</span>';
    } else {
      res.newUniqueWords.forEach(function (item) {
        const chip = document.createElement('div');
        chip.className = 'badge badge-navy';
        chip.style.padding = '4px 8px';
        chip.style.gap = '6px';
        chip.innerHTML =
          '<span><strong>' + item.word + '</strong> <small>(' + item.count + ')</small></span>' +
          '<button type="button" class="btn btn-xs btn-success" title="Đánh dấu Đã biết (Kho 1)">✓</button>' +
          '<button type="button" class="btn btn-xs btn-muted" title="Bỏ qua (Kho 2)">✕</button>';

        const btns = chip.querySelectorAll('button');
        btns[0].onclick = function () {
          VocabCore.addWordsToTarget([item.word], 'known');
          updateUndoButtons();
          renderVocabBank();
          runAndRenderCoverage();
        };
        btns[1].onclick = function () {
          VocabCore.addWordsToTarget([item.word], 'ignored');
          updateUndoButtons();
          renderVocabBank();
          runAndRenderCoverage();
        };
        chipsWrap.appendChild(chip);
      });
    }
    updateUndoButtons();
  }

  /* ---------- 2. PAGINATED VOCAB BANK (50 / 100 / 150) ---------- */
  function getFilteredBankList() {
    const db = EP.loadMasterDB();
    const scope = document.getElementById('selBankScope').value;
    const query = document.getElementById('inpBankSearch').value.trim().toLowerCase();

    let sourceList = [];
    if (scope === 'known') {
      sourceList = (db.vocab.knownWords || []).slice();
    } else if (scope === 'ignored') {
      sourceList = (db.vocab.ignoredWords || []).slice();
    } else if (scope === 'core_unlearned') {
      const knownSet = new Set(db.vocab.knownWords || []);
      const ignoredSet = new Set(db.vocab.ignoredWords || []);
      sourceList = (db.vocab.core3000 || []).filter(function (w) {
        return !knownSet.has(w) && !ignoredSet.has(w);
      });
    }

    sourceList.sort();
    if (query) {
      sourceList = sourceList.filter(function (w) {
        return w.indexOf(query) !== -1;
      });
    }
    return sourceList;
  }

  function renderVocabBank() {
    const tbody = document.getElementById('vocabBankTbody');
    if (!tbody) return;

    const scope = document.getElementById('selBankScope').value;
    const pageSize = parseInt(document.getElementById('selPageSize').value, 10) || 50;
    const list = getFilteredBankList();
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = Math.min(total, startIdx + pageSize);
    const pageSlice = list.slice(startIdx, endIdx);

    tbody.innerHTML = '';
    if (pageSlice.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="muted" style="text-align:center; padding:16px;">Không có từ vựng nào phù hợp với bộ lọc hiện tại.</td></tr>';
    } else {
      pageSlice.forEach(function (word, idx) {
        const tr = document.createElement('tr');
        const rowNum = startIdx + idx + 1;

        let badgeHtml = '<span class="badge st-good">Kho 1: Đã biết</span>';
        if (scope === 'ignored') badgeHtml = '<span class="badge st-ignore">Kho 2: Bỏ qua</span>';
        if (scope === 'core_unlearned') badgeHtml = '<span class="badge badge-gold">Cốt lõi chưa thuộc</span>';

        let actionHtml = '';
        if (scope === 'core_unlearned') {
          actionHtml =
            '<button type="button" class="btn btn-xs btn-success" data-act="to-known">✓ Thuộc</button>' +
            '<button type="button" class="btn btn-xs btn-muted" data-act="to-ignored">Bỏ qua</button>' +
            '<button type="button" class="btn btn-xs btn-danger" data-act="del">Xóa</button>';
        } else if (scope === 'known') {
          actionHtml =
            '<button type="button" class="btn btn-xs btn-muted" data-act="to-ignored">Chuyển Kho 2</button>' +
            '<button type="button" class="btn btn-xs btn-danger" data-act="del">Xóa</button>';
        } else {
          actionHtml =
            '<button type="button" class="btn btn-xs btn-success" data-act="to-known">Chuyển Kho 1</button>' +
            '<button type="button" class="btn btn-xs btn-danger" data-act="del">Xóa</button>';
        }

        tr.innerHTML =
          '<td class="mono">' + rowNum + '</td>' +
          '<td><strong>' + word + '</strong></td>' +
          '<td>' + badgeHtml + '</td>' +
          '<td><div class="crud-actions">' + actionHtml + '</div></td>';

        tr.querySelectorAll('button').forEach(function (btn) {
          btn.onclick = function () {
            const act = btn.getAttribute('data-act');
            if (act === 'to-known') {
              VocabCore.addWordsToTarget([word], 'known');
            } else if (act === 'to-ignored') {
              VocabCore.addWordsToTarget([word], 'ignored');
            } else if (act === 'del') {
              VocabCore.removeWordFromScope(word, scope);
            }
            updateUndoButtons();
            updateCoreStats();
            renderVocabBank();
          };
        });

        tbody.appendChild(tr);
      });
    }

    document.getElementById('vocabPageInfo').textContent =
      total === 0 ? 'Hiển thị 0 - 0 / 0 từ' : 'Hiển thị ' + (startIdx + 1) + ' - ' + endIdx + ' / ' + total + ' từ';
    document.getElementById('vocabPageBadge').textContent = 'Trang ' + currentPage + ' / ' + totalPages;

    document.getElementById('btnPageFirst').disabled = currentPage <= 1;
    document.getElementById('btnPagePrev').disabled = currentPage <= 1;
    document.getElementById('btnPageNext').disabled = currentPage >= totalPages;
    document.getElementById('btnPageLast').disabled = currentPage >= totalPages;
  }

  /* ---------- 3. EVENT BINDINGS ---------- */
  function bindEvents() {
    EP.initWorkspaceTabs('vocabWorkspaceTabs', 'ep_ws_vocab');
    applyLanguage();
    updateCoreStats();
    renderVocabBank();

    document.getElementById('btnVocabLang').onclick = function () {
      const db = EP.loadMasterDB();
      db.lang = db.lang === 'en' ? 'vi' : 'en';
      EP.saveMasterDB(db);
      applyLanguage();
    };

    document.getElementById('btnVocabGuide').onclick = function () {
      document.getElementById('vocabGuideModal').style.display = 'flex';
    };
    document.getElementById('btnCloseVocabGuideX').onclick = function () {
      document.getElementById('vocabGuideModal').style.display = 'none';
    };
    document.getElementById('btnCloseVocabGuideOk').onclick = function () {
      document.getElementById('vocabGuideModal').style.display = 'none';
    };

    // Coverage events
    document.getElementById('btnAnalyzeText').onclick = runAndRenderCoverage;
    document.getElementById('btnClearCheckText').onclick = function () {
      document.getElementById('txtCoverageInput').value = '';
      document.getElementById('coverageSummaryBox').style.display = 'none';
    };

    document.getElementById('fileCheckDoc').onchange = async function (e) {
      const file = e.target.files[0];
      if (!file) return;
      try {
        EP.showToast('⏳ Đang trích xuất nội dung tệp...');
        const txt = await VocabCore.extractTextFromFile(file);
        document.getElementById('txtCoverageInput').value = txt;
        runAndRenderCoverage();
      } catch (err) {
        EP.showToast('⚠️ ' + err.message);
      }
      e.target.value = '';
    };

    document.getElementById('btnMarkAllNewKnown').onclick = function () {
      if (!lastAnalysisResult || lastAnalysisResult.newUniqueWords.length === 0) return;
      const list = lastAnalysisResult.newUniqueWords.map(function (x) { return x.word; });
      const added = VocabCore.addWordsToTarget(list, 'known');
      EP.showToast('✅ Đã thêm ' + added + ' từ vào Kho 1 (Đã biết)!');
      updateUndoButtons();
      renderVocabBank();
      runAndRenderCoverage();
    };

    function handleUndo() {
      if (VocabCore.performUndo()) {
        EP.showToast('↩ Đã hoàn tác thao tác gần nhất!');
        updateUndoButtons();
        updateCoreStats();
        renderVocabBank();
        if (document.getElementById('coverageSummaryBox').style.display !== 'none') {
          runAndRenderCoverage();
        }
      }
    }
    document.getElementById('btnUndoVocab').onclick = handleUndo;
    document.getElementById('btnUndoBank').onclick = handleUndo;

    // Bank & Pagination events
    document.getElementById('selBankScope').onchange = function () {
      currentPage = 1;
      renderVocabBank();
    };
    document.getElementById('inpBankSearch').oninput = function () {
      currentPage = 1;
      renderVocabBank();
    };
    document.getElementById('selPageSize').onchange = function () {
      currentPage = 1;
      renderVocabBank();
    };
    document.getElementById('btnPageFirst').onclick = function () { currentPage = 1; renderVocabBank(); };
    document.getElementById('btnPagePrev').onclick = function () { currentPage--; renderVocabBank(); };
    document.getElementById('btnPageNext').onclick = function () { currentPage++; renderVocabBank(); };
    document.getElementById('btnPageLast').onclick = function () {
      const pageSize = parseInt(document.getElementById('selPageSize').value, 10) || 50;
      const total = getFilteredBankList().length;
      currentPage = Math.max(1, Math.ceil(total / pageSize));
      renderVocabBank();
    };

    // Import events
    document.getElementById('fileBulkImport').onchange = async function (e) {
      const file = e.target.files[0];
      if (!file) return;
      try {
        EP.showToast('⏳ Đang đọc tệp từ vựng...');
        const txt = await VocabCore.extractTextFromFile(file);
        document.getElementById('txtBulkWords').value = txt;
        EP.showToast('✅ Đã tải nội dung tệp vào khung nhập!');
      } catch (err) {
        EP.showToast('⚠️ ' + err.message);
      }
      e.target.value = '';
    };

    document.getElementById('btnRunBulkImport').onclick = function () {
      const raw = document.getElementById('txtBulkWords').value;
      const target = document.getElementById('selImportTarget').value;
      const useLemma = document.getElementById('chkLemmatize').checked;
      const tokens = VocabCore.tokenizeText(raw, useLemma, false);
      if (tokens.length === 0) {
        EP.showToast('Không tìm thấy từ tiếng Anh hợp lệ trong khung nhập.');
        return;
      }
      const added = VocabCore.addWordsToTarget(tokens, target);
      EP.showToast('✅ Đã nạp thêm ' + added + ' từ mới vào kho!');
      updateUndoButtons();
      updateCoreStats();
      renderVocabBank();
    };

    document.getElementById('btnClearBulkBox').onclick = function () {
      document.getElementById('txtBulkWords').value = '';
    };

    document.getElementById('btnLoadStarterCore').onclick = function () {
      const added = VocabCore.addWordsToTarget(VocabCore.STARTER_CORE_250, 'core');
      EP.showToast('⚡ Đã nạp ' + added + ' từ cốt lõi A1-A2 mẫu!');
      updateUndoButtons();
      updateCoreStats();
      renderVocabBank();
    };

    // Backup & Safe Cleanup events
    document.getElementById('btnExportVocabJson').onclick = function () {
      const db = EP.loadMasterDB();
      const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'English_Program_Master_DB_' + EP.getTodayISO() + '.json';
      a.click();
      URL.revokeObjectURL(url);
      EP.showToast('⬇️ Đã xuất tệp sao lưu (.json)!');
    };

    document.getElementById('fileImportVocabJson').onchange = function (e) {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function (ev) {
        try {
          const parsed = JSON.parse(ev.target.result);
          EP.showConfirmModal(
            '⚠️ Xác nhận nhập dữ liệu JSON',
            '<p>Ghi đè dữ liệu hiện tại bằng tệp <strong>' + file.name + '</strong>?</p>',
            function () {
              EP.saveMasterDB(parsed);
              updateCoreStats();
              renderVocabBank();
              EP.showToast('✅ Đã khôi phục dữ liệu!');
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

    document.getElementById('btnClearIgnoredOnly').onclick = function () {
      EP.showConfirmModal(
        '⚠️ Xóa riêng Kho 2 (Từ bỏ qua)',
        '<p>Bạn có chắc muốn xóa toàn bộ danh sách <strong>Từ bỏ qua (Kho 2)</strong> không? Kho 1 (Từ đã biết) vẫn được giữ nguyên.</p>',
        function () {
          const db = EP.loadMasterDB();
          db.vocab.ignoredWords = [];
          EP.saveMasterDB(db);
          renderVocabBank();
          EP.showToast('🗑 Đã làm sạch Kho 2 (Từ bỏ qua).');
        },
        'Xóa Kho 2'
      );
    };

    document.getElementById('btnClearAllVocab').onclick = function () {
      EP.showConfirmModal(
        '🚨 Xóa toàn bộ Kho từ vựng',
        '<p>Hành động này sẽ xóa sạch <strong>Kho 1, Kho 2 và Danh mục cốt lõi</strong>. Hãy chắc chắn bạn đã xuất tệp sao lưu <span class="mono">.json</span> trước khi thực hiện!</p>',
        function () {
          const db = EP.loadMasterDB();
          db.vocab.knownWords = [];
          db.vocab.ignoredWords = [];
          db.vocab.core3000 = [];
          EP.saveMasterDB(db);
          updateCoreStats();
          renderVocabBank();
          EP.showToast('🗑 Đã xóa toàn bộ kho từ vựng.');
        },
        'Xóa toàn bộ'
      );
    };
  }

  window.addEventListener('ep-db-updated', function () {
    applyLanguage();
    updateCoreStats();
    renderVocabBank();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindEvents);
  } else {
    bindEvents();
  }
})();
