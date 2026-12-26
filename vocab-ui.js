(function () {
  'use strict';

  var currentAnalysis = null;
  var currentPage = 1;
  var pageSize = 50;

  function VC() {
    return window.EP_VocabCore;
  }

  function toast(msg) {
    if (window.EP_Core && typeof window.EP_Core.showToast === 'function') {
      window.EP_Core.showToast(msg);
    } else {
      alert(msg);
    }
  }

  function askConfirm(title, body, onYes, isDanger) {
    if (window.EP_Core && typeof window.EP_Core.confirmAction === 'function') {
      window.EP_Core.confirmAction(title, body, onYes, isDanger);
    } else {
      var plain = body.replace(/<[^>]+>/g, '');
      if (window.confirm(title + '\n\n' + plain)) {
        onYes();
      }
    }
  }

  function switchVocTab(tabName) {
    document.querySelectorAll('[data-voc-tab]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-voc-tab') === tabName);
    });
    document.querySelectorAll('.tab-pane').forEach(function (pane) {
      pane.classList.toggle('active', pane.id === 'voc-pane-' + tabName);
    });
    if (tabName === 'warehouse') {
      renderWarehouses();
    }
  }

  window.EP_VocabSwitchTab = switchVocTab;

  function runAnalysis() {
    var core = VC();
    if (!core) return;
    var ta = document.getElementById('voc-input-textarea');
    var raw = ta ? ta.value.trim() : '';
    if (!raw) {
      toast('Vui lòng dán văn bản hoặc nạp tệp .txt / .pdf / .docx trước!');
      return;
    }
    var useLemma = document.getElementById('chk-voc-lemmatize') ? document.getElementById('chk-voc-lemmatize').checked : true;
    var tokens = core.tokenizeText(raw, useLemma);
    if (!tokens.length) {
      toast('Không tìm thấy từ tiếng Anh hợp lệ trong văn bản.');
      return;
    }

    currentAnalysis = core.analyzeTokens(tokens);
    currentPage = 1;
    renderAnalysisResults();
  }

  function renderAnalysisResults() {
    var card = document.getElementById('voc-results-card');
    if (!card || !currentAnalysis) return;
    card.style.display = 'block';

    var a = currentAnalysis;
    var readyPctStr = a.readyPct.toFixed(1);
    var isReady = a.readyPct >= 95.0;

    var banner = document.getElementById('voc-readiness-banner');
    if (banner) {
      banner.textContent = isReady
        ? '✅ ĐẠT CHUẨN 95/5 — Độ Phủ Hiểu: ' + readyPctStr + '% (Từ mới: ' + a.unknownPct.toFixed(1) + '%)'
        : '⚠️ CHƯA ĐẠT 95/5 — Độ Phủ Hiểu: ' + readyPctStr + '% (Cần giảm từ mới từ ' + a.unknownPct.toFixed(1) + '% xuống ≤ 5%)';
      banner.style.color = isReady ? 'var(--good)' : 'var(--warn)';
    }

    var elKnown = document.getElementById('voc-stat-known');
    var elIgn = document.getElementById('voc-stat-ignored');
    var elUnk = document.getElementById('voc-stat-unknown');
    if (elKnown) elKnown.textContent = a.knownPct.toFixed(1) + '% (' + a.knownTokens + ' lượt)';
    if (elIgn) elIgn.textContent = a.ignoredPct.toFixed(1) + '% (' + a.ignoredTokens + ' lượt)';
    if (elUnk) elUnk.textContent = a.unknownPct.toFixed(1) + '% (' + a.unknownTokens + ' lượt / ' + a.unknownList.length + ' từ gốc)';

    var totalItems = a.unknownList.length;
    var totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;

    var startIdx = (currentPage - 1) * pageSize;
    var slice = a.unknownList.slice(startIdx, startIdx + pageSize);

    var pageInfo = document.getElementById('voc-page-info');
    if (pageInfo) {
      pageInfo.textContent = 'Trang ' + currentPage + ' / ' + totalPages + ' (' + totalItems + ' từ mới)';
    }

    var tbody = document.getElementById('voc-unknown-tbody');
    if (!tbody) return;

    if (!slice.length) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:16px;color:var(--good);font-weight:700;">🎉 Tuyệt vời! Không còn từ mới nào chưa có trong Kho!</td></tr>';
      return;
    }

    tbody.innerHTML = slice.map(function (item, idx) {
      var globalIdx = startIdx + idx;
      var k1Active = item.decision === 'known';
      var k2Active = item.decision === 'ignored';
      return '<tr data-unk-row="' + globalIdx + '">' +
        '<td style="font-weight:700;color:var(--text-muted);">' + (globalIdx + 1) + '</td>' +
        '<td style="font-weight:800;color:var(--navy);font-size:0.95rem;">' + item.word + '</td>' +
        '<td><span class="badge badge-navy">' + item.count + ' lần</span></td>' +
        '<td>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-xs ' + (k1Active ? '' : 'btn-outline') + '" data-mark-known="' + globalIdx + '" style="' + (k1Active ? 'background:var(--good);border-color:var(--good);' : '') + '">✅ Đã biết (Kho 1)</button>' +
            '<button type="button" class="btn btn-xs ' + (k2Active ? '' : 'btn-subtle') + '" data-mark-ign="' + globalIdx + '" style="' + (k2Active ? 'background:#475569;color:#fff;' : '') + '">⏭️ Bỏ qua (Kho 2)</button>' +
          '</div>' +
        '</td>' +
      '</tr>';
    }).join('');

    tbody.querySelectorAll('[data-mark-known]').forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute('data-mark-known'));
        var item = currentAnalysis.unknownList[idx];
        if (!item) return;
        item.decision = item.decision === 'known' ? null : 'known';
        renderAnalysisResults();
      };
    });

    tbody.querySelectorAll('[data-mark-ign]').forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute('data-mark-ign'));
        var item = currentAnalysis.unknownList[idx];
        if (!item) return;
        item.decision = item.decision === 'ignored' ? null : 'ignored';
        renderAnalysisResults();
      };
    });
  }

  function commitBatchDecisions() {
    var core = VC();
    if (!core || !currentAnalysis) return;
    var toKnown = [];
    var toIgn = [];
    currentAnalysis.unknownList.forEach(function (item) {
      if (item.decision === 'known') toKnown.push(item.word);
      else if (item.decision === 'ignored') toIgn.push(item.word);
    });

    if (!toKnown.length && !toIgn.length) {
      toast('Bạn chưa đánh dấu từ nào vào Kho 1 hoặc Kho 2!');
      return;
    }

    var db = core.ensureVocabState();
    var k1 = new Set(db.vocab.knownWords.map(function (w) { return w.toLowerCase(); }));
    var k2 = new Set(db.vocab.ignoredWords.map(function (w) { return w.toLowerCase(); }));

    toKnown.forEach(function (w) {
      k2.delete(w);
      k1.add(w);
    });
    toIgn.forEach(function (w) {
      k1.delete(w);
      k2.add(w);
    });

    db.vocab.knownWords = Array.from(k1).sort();
    db.vocab.ignoredWords = Array.from(k2).sort();
    core.saveDB(db, false);

    toast('Đã lưu ' + toKnown.length + ' từ vào Kho 1 và ' + toIgn.length + ' từ vào Kho 2!');
    runAnalysis();
    renderWarehouses();
  }

  function renderWarehouses() {
    var core = VC();
    if (!core) return;
    var db = core.ensureVocabState();
    var k1 = db.vocab.knownWords.slice().sort();
    var k2 = db.vocab.ignoredWords.slice().sort();

    var t1 = document.getElementById('voc-kho1-title');
    var t2 = document.getElementById('voc-kho2-title');
    if (t1) t1.textContent = '✅ Kho 1: Từ Vựng Đã Biết (' + k1.length + ')';
    if (t2) t2.textContent = '⏭️ Kho 2: Từ Bỏ Qua / Tên Riêng (' + k2.length + ')';

    var q1 = (document.getElementById('voc-search-kho1') ? document.getElementById('voc-search-kho1').value : '').trim().toLowerCase();
    var q2 = (document.getElementById('voc-search-kho2') ? document.getElementById('voc-search-kho2').value : '').trim().toLowerCase();

    var f1 = q1 ? k1.filter(function (w) { return w.indexOf(q1) !== -1; }) : k1;
    var f2 = q2 ? k2.filter(function (w) { return w.indexOf(q2) !== -1; }) : k2;

    var list1 = document.getElementById('voc-list-kho1');
    var list2 = document.getElementById('voc-list-kho2');

    if (list1) {
      if (!f1.length) {
        list1.innerHTML = '<span style="color:var(--text-muted);font-size:0.84rem;padding:8px;">Chưa có từ nào trong Kho 1.</span>';
      } else {
        list1.innerHTML = f1.slice(0, 400).map(function (w) {
          return '<span style="display:inline-flex;align-items:center;gap:5px;padding:3px 8px;background:#EAFBF0;border:1px solid #A7F3D0;border-radius:4px;font-size:0.82rem;font-weight:600;color:var(--good);">' +
            w +
            '<button type="button" data-del-k1="' + w + '" style="border:none;background:none;color:var(--bad);cursor:pointer;font-weight:800;padding:0 2px;">×</button>' +
          '</span>';
        }).join('') + (f1.length > 400 ? '<span style="font-size:0.8rem;color:var(--text-muted);padding:4px;">...và ' + (f1.length - 400) + ' từ khác (dùng ô tìm kiếm để lọc)</span>' : '');

        list1.querySelectorAll('[data-del-k1]').forEach(function (btn) {
          btn.onclick = function () {
            var word = btn.getAttribute('data-del-k1');
            var latest = core.ensureVocabState();
            latest.vocab.knownWords = latest.vocab.knownWords.filter(function (x) { return x !== word; });
            core.saveDB(latest, false);
            renderWarehouses();
          };
        });
      }
    }

    if (list2) {
      if (!f2.length) {
        list2.innerHTML = '<span style="color:var(--text-muted);font-size:0.84rem;padding:8px;">Chưa có từ nào trong Kho 2.</span>';
      } else {
        list2.innerHTML = f2.slice(0, 400).map(function (w) {
          return '<span style="display:inline-flex;align-items:center;gap:5px;padding:3px 8px;background:#F1F5F9;border:1px solid #CBD5E1;border-radius:4px;font-size:0.82rem;font-weight:600;color:#334155;">' +
            w +
            '<button type="button" data-del-k2="' + w + '" style="border:none;background:none;color:var(--bad);cursor:pointer;font-weight:800;padding:0 2px;">×</button>' +
          '</span>';
        }).join('') + (f2.length > 400 ? '<span style="font-size:0.8rem;color:var(--text-muted);padding:4px;">...và ' + (f2.length - 400) + ' từ khác (dùng ô tìm kiếm để lọc)</span>' : '');

        list2.querySelectorAll('[data-del-k2]').forEach(function (btn) {
          btn.onclick = function () {
            var word = btn.getAttribute('data-del-k2');
            var latest = core.ensureVocabState();
            latest.vocab.ignoredWords = latest.vocab.ignoredWords.filter(function (x) { return x !== word; });
            core.saveDB(latest, false);
            renderWarehouses();
          };
        });
      }
    }
  }

  function runBatchImport() {
    var core = VC();
    if (!core) return;
    var ta = document.getElementById('voc-import-textarea');
    var raw = ta ? ta.value.trim() : '';
    if (!raw) {
      toast('Vui lòng dán danh sách từ vựng cần nạp!');
      return;
    }
    var target = document.getElementById('voc-import-target') ? document.getElementById('voc-import-target').value : 'known';
    var useLemma = document.getElementById('chk-voc-import-lemma') ? document.getElementById('chk-voc-import-lemma').checked : true;

    var words = raw.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) || [];
    if (!words.length) {
      toast('Không tìm thấy từ tiếng Anh hợp lệ để nạp.');
      return;
    }

    var db = core.ensureVocabState();
    var k1 = new Set(db.vocab.knownWords.map(function (w) { return w.toLowerCase(); }));
    var k2 = new Set(db.vocab.ignoredWords.map(function (w) { return w.toLowerCase(); }));
    var added = 0;

    words.forEach(function (rawW) {
      var clean = rawW.toLowerCase().replace(/'s$/, '');
      if (!clean || !/^[a-z]+$/.test(clean)) return;
      var finalW = useLemma ? core.lemmatizeSingle(clean) : clean;
      if (target === 'known') {
        k2.delete(finalW);
        if (!k1.has(finalW)) {
          k1.add(finalW);
          added += 1;
        }
      } else {
        k1.delete(finalW);
        if (!k2.has(finalW)) {
          k2.add(finalW);
          added += 1;
        }
      }
    });

    db.vocab.knownWords = Array.from(k1).sort();
    db.vocab.ignoredWords = Array.from(k2).sort();
    core.saveDB(db, false);

    if (ta) ta.value = '';
    renderWarehouses();
    toast('Đã nạp thêm ' + added + ' từ mới vào ' + (target === 'known' ? 'Kho 1 (Đã biết)' : 'Kho 2 (Bỏ qua)') + '!');
  }

  function initVocabEvents() {
    document.querySelectorAll('[data-voc-tab]').forEach(function (btn) {
      btn.onclick = function () {
        switchVocTab(btn.getAttribute('data-voc-tab'));
      };
    });

    var guideModal = document.getElementById('modal-vocab-guide');
    var btnGuide = document.getElementById('btn-vocab-guide');
    if (btnGuide && guideModal) btnGuide.onclick = function () { guideModal.classList.add('open'); };
    var btnGX = document.getElementById('btn-close-voc-guide-x');
    var btnGOk = document.getElementById('btn-close-voc-guide-ok');
    if (btnGX && guideModal) btnGX.onclick = function () { guideModal.classList.remove('open'); };
    if (btnGOk && guideModal) btnGOk.onclick = function () { guideModal.classList.remove('open'); };

    var fileInp = document.getElementById('input-voc-file');
    var btnLoadFile = document.getElementById('btn-voc-load-file');
    if (btnLoadFile && fileInp) {
      btnLoadFile.onclick = function () { fileInp.click(); };
      fileInp.onchange = async function () {
        var file = fileInp.files && fileInp.files[0];
        if (!file) return;
        try {
          toast('Đang đọc nội dung tệp ' + file.name + '...');
          var text = await VC().extractTextFromFile(file);
          var ta = document.getElementById('voc-input-textarea');
          if (ta) ta.value = text;
          fileInp.value = '';
          runAnalysis();
        } catch (err) {
          toast('Lỗi đọc tệp: ' + (err && err.message ? err.message : 'Không xác định'));
        }
      };
    }

    var btnClearText = document.getElementById('btn-voc-clear-text');
    if (btnClearText) {
      btnClearText.onclick = function () {
        var ta = document.getElementById('voc-input-textarea');
        if (ta) ta.value = '';
        var card = document.getElementById('voc-results-card');
        if (card) card.style.display = 'none';
        currentAnalysis = null;
      };
    }

    var btnAnalyze = document.getElementById('btn-voc-analyze');
    if (btnAnalyze) btnAnalyze.onclick = runAnalysis;

    var btnCommit = document.getElementById('btn-voc-commit-batch');
    if (btnCommit) btnCommit.onclick = commitBatchDecisions;

    var btnCopyUnk = document.getElementById('btn-voc-copy-unknown');
    if (btnCopyUnk) {
      btnCopyUnk.onclick = function () {
        if (!currentAnalysis || !currentAnalysis.unknownList.length) return;
        var listStr = currentAnalysis.unknownList.map(function (x) { return x.word; }).join('\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(listStr).then(function () {
            toast('Đã sao chép ' + currentAnalysis.unknownList.length + ' từ mới vào bộ nhớ tạm!');
          });
        }
      };
    }

    var selPageSize = document.getElementById('voc-page-size');
    if (selPageSize) {
      selPageSize.onchange = function () {
        pageSize = Number(selPageSize.value) || 50;
        currentPage = 1;
        renderAnalysisResults();
      };
    }

    var btnPrev = document.getElementById('btn-voc-page-prev');
    var btnNext = document.getElementById('btn-voc-page-next');
    if (btnPrev) {
      btnPrev.onclick = function () {
        if (currentPage > 1) {
          currentPage -= 1;
          renderAnalysisResults();
        }
      };
    }
    if (btnNext) {
      btnNext.onclick = function () {
        if (!currentAnalysis) return;
        var maxP = Math.max(1, Math.ceil(currentAnalysis.unknownList.length / pageSize));
        if (currentPage < maxP) {
          currentPage += 1;
          renderAnalysisResults();
        }
      };
    }

    var s1 = document.getElementById('voc-search-kho1');
    var s2 = document.getElementById('voc-search-kho2');
    if (s1) s1.oninput = renderWarehouses;
    if (s2) s2.oninput = renderWarehouses;

    var btnClearK1 = document.getElementById('btn-voc-clear-kho1');
    if (btnClearK1) {
      btnClearK1.onclick = function () {
        askConfirm('⚠️ Xóa toàn bộ Kho 1?', 'Bạn có chắc muốn xóa sạch tất cả từ vựng đã lưu trong <b>Kho 1</b> không?', function () {
          var db = VC().ensureVocabState();
          db.vocab.knownWords = [];
          VC().saveDB(db, false);
          renderWarehouses();
          toast('Đã xóa sạch Kho 1!');
        }, true);
      };
    }

    var btnClearK2 = document.getElementById('btn-voc-clear-kho2');
    if (btnClearK2) {
      btnClearK2.onclick = function () {
        askConfirm('⚠️ Xóa toàn bộ Kho 2?', 'Bạn có chắc muốn xóa sạch tất cả từ vựng trong <b>Kho 2</b> không?', function () {
          var db = VC().ensureVocabState();
          db.vocab.ignoredWords = [];
          VC().saveDB(db, false);
          renderWarehouses();
          toast('Đã xóa sạch Kho 2!');
        }, true);
      };
    }

    var btnRunImport = document.getElementById('btn-voc-run-import');
    if (btnRunImport) btnRunImport.onclick = runBatchImport;

    window.addEventListener('ep-db-updated', renderWarehouses);
    renderWarehouses();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVocabEvents);
  } else {
    initVocabEvents();
  }
})();
