/* ==========================================================================
   95/5 VOCAB TRACKER V5 - UI CONTROLLER & FILE PARSER (TXT / PDF / DOCX)
   - Exact V5 UI & Logic synchronized with V6 Master DB & Google Drive
   - Auto-fallback to CDN for pdf.js & mammoth.js if local libs/ folder is absent
   - Displays 95/5 Readability Verdict Card (Option 7)
   - Core-First Filter toggle (Option 5A) & 1-click Copy Study List (Option 8)
   - Symmetric Bank CRUD (Add / Edit / Move Up-Down / 2-step Delete)
   ========================================================================== */

(function () {
  'use strict';

  let activeBank = 'known'; // 'known' | 'ignored' | 'core'
  let lastAnalysis = null;

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadScriptFallback(localSrc, cdnSrc) {
    return new Promise((resolve, reject) => {
      const s1 = document.createElement('script');
      s1.src = localSrc;
      s1.onload = () => resolve(true);
      s1.onerror = () => {
        const s2 = document.createElement('script');
        s2.src = cdnSrc;
        s2.onload = () => resolve(false);
        s2.onerror = () => reject(new Error('Không thể tải thư viện đọc tệp.'));
        document.head.appendChild(s2);
      };
      document.head.appendChild(s1);
    });
  }

  function updateUndoBtn() {
    const btn = document.getElementById('btn-voc-undo');
    if (!btn || !window.VocabCore) return;
    const info = VocabCore.getUndoInfo();
    if (!info.count) {
      btn.disabled = true;
      btn.textContent = '↩️ Hoàn tác (0)';
    } else {
      btn.disabled = false;
      btn.textContent = `↩️ Hoàn tác: ${info.label}`;
    }
  }

  function updateTopStats() {
    const st = VocabCore.getVocabState();
    document.getElementById('stat-voc-known').textContent = `${st.knownWords.length} từ`;
    document.getElementById('stat-voc-ignored').textContent = `${st.ignoredWords.length} từ`;
    document.getElementById('stat-voc-core').textContent = `${st.coreWords.length} từ cốt lõi`;
  }

  /* ========================================================================
     1. FILE EXTRACTOR (TXT, PDF, DOCX) WITH LOCAL + CDN FALLBACK
     ======================================================================== */
  async function extractFileText(file) {
    const name = file.name.toLowerCase();
    if (name.endsWith('.txt')) {
      return await file.text();
    }
    if (name.endsWith('.docx')) {
      if (!window.mammoth) {
        await loadScriptFallback(
          'libs/mammoth.browser.min.js',
          'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js'
        );
      }
      const buf = await file.arrayBuffer();
      const res = await window.mammoth.extractRawText({ arrayBuffer: buf });
      return res.value || '';
    }
    if (name.endsWith('.pdf')) {
      let isLocal = true;
      if (!window.pdfjsLib) {
        isLocal = await loadScriptFallback(
          'libs/pdf.min.js',
          'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'
        );
      }
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = isLocal
          ? 'libs/pdf.worker.min.js'
          : 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      }
      const buf = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        fullText += content.items.map((it) => it.str).join(' ') + '\n';
      }
      return fullText;
    }
    throw new Error('Chỉ hỗ trợ định dạng .txt, .pdf hoặc .docx.');
  }

  /* ========================================================================
     2. ANALYZE & RENDER 95/5 READABILITY VERDICT
     ======================================================================== */
  function runAnalysis() {
    const text = document.getElementById('txt-voc-input').value.trim();
    if (!text) {
      EP_Core.showToast('Vui lòng dán văn bản hoặc nạp tệp trước khi phân tích.');
      return;
    }
    const useLemma = document.getElementById('chk-voc-lemma').checked;
    const coreFirst = document.getElementById('chk-voc-core-first').checked;
    lastAnalysis = VocabCore.analyzeText(text, useLemma, coreFirst);
    renderAnalysisResult();
  }

  function renderAnalysisResult() {
    const sec = document.getElementById('voc-analysis-result');
    const banner = document.getElementById('voc-verdict-banner');
    const wrap = document.getElementById('voc-unknown-table-wrap');
    const countEl = document.getElementById('voc-unknown-count');
    const statRead = document.getElementById('stat-voc-readiness');

    if (!lastAnalysis || !lastAnalysis.totalTokens) {
      sec.style.display = 'none';
      return;
    }

    sec.style.display = 'block';
    const r = lastAnalysis;
    countEl.textContent = String(r.unknownList.length);
    statRead.textContent = `${r.readinessPct}% (Đã nắm + Bỏ qua)`;

    let verdictStyle = 'background:var(--good-bg);border-color:#6EE7B7;color:var(--good);';
    let verdictTitle = '🟢 LÝ TƯỞNG ĐỂ LUYỆN NGHE SÂU / ĐỌC TRÔI CHẢY (CHUẨN ≥ 95%)';
    let verdictDesc = 'Tài liệu đạt ngưỡng 95/5 hoàn hảo. Bạn có thể nghe lặp và hấp thụ tự nhiên mà không cần tra từ điển nhiều.';

    if (r.readinessPct < 85) {
      verdictStyle = 'background:var(--danger-bg);border-color:#FDA4AF;color:var(--danger);';
      verdictTitle = '🔴 TÀI LIỆU KHÁ NẶNG TỪ MỚI (< 85%)';
      verdictDesc = 'Nên tách nhóm từ mới bên dưới (ưu tiên từ Oxford 3000 cốt lõi) để học trước khi luyện nghe sâu.';
    } else if (r.readinessPct < 95) {
      verdictStyle = 'background:var(--warn-bg);border-color:#FCD34D;color:var(--warn);';
      verdictTitle = '🟡 VỪA SỨC ĐỂ HỌC TỪ MỚI QUA NGỮ CẢNH (85% – 94.9%)';
      verdictDesc = 'Bạn đã nắm phần lớn nội dung; chỉ cần lướt qua các từ cốt lõi bên dưới là có thể học mượt mà.';
    }

    banner.style = `padding:12px 14px;border-radius:8px;margin-bottom:12px;border:1.5px solid;${verdictStyle}`;
    banner.innerHTML = `
      <div style="font-weight:700;font-size:0.98rem;margin-bottom:4px;">${verdictTitle}</div>
      <div style="font-size:0.88rem;margin-bottom:6px;">${verdictDesc}</div>
      <div style="display:flex;flex-wrap:wrap;gap:12px;font-size:0.86rem;font-weight:700;">
        <span>Tổng số lượt từ: ${r.totalTokens}</span>
        <span>✅ Đã nắm: ${r.knownPct}% (${r.knownTokens})</span>
        <span>⊘ Bỏ qua: ${r.ignoredPct}% (${r.ignoredTokens})</span>
        <span>❓ Chưa biết: ${r.unknownPct}% (${r.unknownTokens} lượt / ${r.unknownList.length} từ gốc)</span>
      </div>`;

    if (!r.unknownList.length) {
      wrap.innerHTML = `<div style="padding:16px;text-align:center;color:var(--good);font-weight:700;">🎉 Tuyệt vời! Bạn đã nắm 100% từ vựng trong đoạn văn bản này.</div>`;
      return;
    }

    const rows = r.unknownList.map((item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>
          <b>${escapeHTML(item.word)}</b>
          ${item.isCore ? `<span class="badge badge-gold" style="margin-left:6px;">⭐ Oxford 3000 Core</span>` : ''}
        </td>
        <td>${item.count} lần</td>
        <td>
          <div class="crud-actions">
            <button type="button" class="btn btn-good btn-xs" data-uact="known" data-word="${escapeHTML(item.word)}">✅ Đã nắm (Kho 1)</button>
            <button type="button" class="btn btn-subtle btn-xs" data-uact="ignore" data-word="${escapeHTML(item.word)}">⊘ Bỏ qua (Kho 2)</button>
          </div>
        </td>
      </tr>`).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th style="width:52px;">#</th>
            <th>Từ vựng (Dạng gốc)</th>
            <th>Tần suất</th>
            <th>Phân loại vào kho</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;

    wrap.querySelectorAll('[data-uact]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-uact');
        const word = btn.getAttribute('data-word');
        const st = VocabCore.getVocabState();
        if (act === 'known') {
          st.knownWords.push(word);
          st.ignoredWords = st.ignoredWords.filter((w) => w !== word);
          VocabCore.commitVocabState(st, `Đánh dấu "${word}" là Đã nắm`);
        } else {
          st.ignoredWords.push(word);
          st.knownWords = st.knownWords.filter((w) => w !== word);
          VocabCore.commitVocabState(st, `Chuyển "${word}" sang Bỏ qua`);
        }
        runAnalysis();
      };
    });
  }

  /* ========================================================================
     3. BANK MANAGEMENT TABLE (SYMMETRIC ADD / EDIT / MOVE / DELETE)
     ======================================================================== */
  function getActiveList(st) {
    if (activeBank === 'ignored') return st.ignoredWords;
    if (activeBank === 'core') return st.coreWords;
    return st.knownWords;
  }

  function setActiveList(st, list) {
    if (activeBank === 'ignored') st.ignoredWords = list;
    else if (activeBank === 'core') st.coreWords = list;
    else st.knownWords = list;
  }

  function renderBankTable() {
    const wrap = document.getElementById('voc-bank-table-wrap');
    if (!wrap) return;
    const st = VocabCore.getVocabState();
    const list = getActiveList(st);
    const query = (document.getElementById('inp-voc-search').value || '').trim().toLowerCase();
    const coreSet = new Set(st.coreWords);

    const filtered = query ? list.filter((w) => w.includes(query)) : list;
    if (!filtered.length) {
      wrap.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);">Kho này đang trống hoặc không có từ khớp từ khóa tìm kiếm.</div>`;
      return;
    }

    const slice = filtered.slice(0, 300);
    const rows = slice.map((w) => {
      const realIdx = list.indexOf(w);
      return `
        <tr>
          <td>
            <b>${escapeHTML(w)}</b>
            ${activeBank !== 'core' && coreSet.has(w) ? `<span class="badge badge-gold" style="margin-left:6px;">⭐ Oxford 3000</span>` : ''}
          </td>
          <td>
            <div class="crud-actions">
              <button type="button" class="crud-btn" data-bact="up" data-idx="${realIdx}" ${realIdx === 0 ? 'disabled' : ''}>⬆</button>
              <button type="button" class="crud-btn" data-bact="down" data-idx="${realIdx}" ${realIdx === list.length - 1 ? 'disabled' : ''}>⬇</button>
              <button type="button" class="crud-btn" data-bact="edit" data-word="${escapeHTML(w)}">✏️ Sửa</button>
              <button type="button" class="crud-btn del" data-bact="del" data-word="${escapeHTML(w)}">🗑️ Xóa</button>
            </div>
          </td>
        </tr>`;
    }).join('');

    const noteMore = filtered.length > 300
      ? `<div style="padding:8px 12px;font-size:0.82rem;color:var(--text-muted);background:#F8FAFC;">Đang hiển thị 300 / ${filtered.length} từ. Dùng ô tìm kiếm để lọc nhanh từ bất kỳ.</div>`
      : '';

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Từ vựng (${filtered.length} từ)</th>
            <th style="width:240px;">Thao tác (Sửa / Di chuyển / Xóa)</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>${noteMore}`;

    wrap.querySelectorAll('[data-bact]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-bact');
        const word = btn.getAttribute('data-word');
        const idx = Number(btn.getAttribute('data-idx'));
        const cur = VocabCore.getVocabState();
        const arr = [...getActiveList(cur)];

        if (act === 'up' && idx > 0) {
          [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
          setActiveList(cur, arr);
          VocabCore.commitVocabState(cur, `Di chuyển từ "${arr[idx - 1]}"`);
        } else if (act === 'down' && idx < arr.length - 1) {
          [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
          setActiveList(cur, arr);
          VocabCore.commitVocabState(cur, `Di chuyển từ "${arr[idx + 1]}"`);
        } else if (act === 'edit') {
          const next = prompt('Chỉnh sửa từ vựng:', word);
          if (next && next.trim()) {
            const clean = next.trim().toLowerCase();
            const pos = arr.indexOf(word);
            if (pos !== -1) arr[pos] = clean;
            setActiveList(cur, arr);
            VocabCore.commitVocabState(cur, `Sửa từ "${word}" → "${clean}"`);
          }
        } else if (act === 'del') {
          EP_Core.confirmAction(
            '🗑️ Xác Nhận Xóa Từ Vựng',
            `Bạn có chắc chắn muốn xóa từ <b>${escapeHTML(word)}</b> khỏi kho này không?`,
            () => {
              const filteredArr = arr.filter((x) => x !== word);
              setActiveList(cur, filteredArr);
              VocabCore.commitVocabState(cur, `Xóa từ "${word}"`);
              EP_Core.showToast(`🗑️ Đã xóa từ "${word}"`);
            },
            true
          );
        }
      };
    });
  }

  function refreshUI() {
    updateTopStats();
    updateUndoBtn();
    renderBankTable();
  }

  function initVocabUI() {
    document.getElementById('btn-voc-analyze').onclick = runAnalysis;
    document.getElementById('chk-voc-core-first').onchange = () => {
      if (lastAnalysis) runAnalysis();
    };

    document.getElementById('btn-voc-clear-text').onclick = () => {
      document.getElementById('txt-voc-input').value = '';
      document.getElementById('voc-analysis-result').style.display = 'none';
      document.getElementById('stat-voc-readiness').textContent = 'Chưa phân tích';
      lastAnalysis = null;
    };

    document.getElementById('inp-voc-file').onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await extractFileText(file);
        document.getElementById('txt-voc-input').value = text;
        EP_Core.showToast(`📂 Đã nạp nội dung từ tệp ${file.name}`);
        runAnalysis();
      } catch (err) {
        EP_Core.showToast(`⚠️ Lỗi đọc tệp: ${err.message}`);
      }
      e.target.value = '';
    };

    document.getElementById('btn-voc-copy-unknown').onclick = () => {
      if (!lastAnalysis || !lastAnalysis.unknownList.length) return;
      const lines = lastAnalysis.unknownList.map((x) => x.word).join('\n');
      navigator.clipboard.writeText(lines).then(() => {
        EP_Core.showToast(`📋 Đã sao chép ${lastAnalysis.unknownList.length} từ mới vào bộ nhớ tạm!`);
      });
    };

    document.getElementById('btn-voc-mark-all-known').onclick = () => {
      if (!lastAnalysis || !lastAnalysis.unknownList.length) return;
      const count = lastAnalysis.unknownList.length;
      EP_Core.confirmAction(
        '✅ Xác Nhận Đánh Dấu Đã Nắm Hàng Loạt',
        `Chuyển toàn bộ <b>${count} từ mới</b> của bài này vào <b>Kho 1: Đã nắm</b>?`,
        () => {
          const st = VocabCore.getVocabState();
          const newWords = lastAnalysis.unknownList.map((x) => x.word);
          const newSet = new Set(newWords);
          st.knownWords = st.knownWords.concat(newWords);
          st.ignoredWords = st.ignoredWords.filter((w) => !newSet.has(w));
          VocabCore.commitVocabState(st, `Đánh dấu đã nắm ${count} từ`);
          runAnalysis();
          EP_Core.showToast(`✅ Đã chuyển ${count} từ vào Kho Đã nắm!`);
        },
        false
      );
    };

    ['known', 'ignored', 'core'].forEach((b) => {
      const btn = document.getElementById(`tab-bank-${b}`);
      if (btn) {
        btn.onclick = () => {
          activeBank = b;
          ['known', 'ignored', 'core'].forEach((k) => {
            document.getElementById(`tab-bank-${k}`).classList.toggle('active', k === b);
          });
          renderBankTable();
        };
      }
    });

    document.getElementById('btn-voc-add-word').onclick = () => {
      const inp = document.getElementById('inp-voc-add-word');
      const raw = inp.value.trim();
      if (!raw) return;
      const useLemma = document.getElementById('chk-voc-lemma').checked;
      const words = raw.split(/[\s,;]+/).map((w) => w.trim().toLowerCase()).filter(Boolean)
        .map((w) => (useLemma ? VocabCore.lemmatizeWord(w) : w));
      if (!words.length) return;

      const st = VocabCore.getVocabState();
      const arr = [...getActiveList(st), ...words];
      setActiveList(st, arr);
      inp.value = '';
      VocabCore.commitVocabState(st, `Thêm ${words.length} từ vào kho`);
      EP_Core.showToast(`➕ Đã thêm ${words.length} từ vào kho.`);
    };

    document.getElementById('inp-voc-core-txt').onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const text = await file.text();
      const words = text.split(/[\s,;]+/).map((w) => w.trim().toLowerCase()).filter((w) => /^[a-z][a-z'-]*$/.test(w));
      const st = VocabCore.getVocabState();
      st.coreWords = st.coreWords.concat(words);
      VocabCore.commitVocabState(st, `Nạp ${words.length} từ Oxford 3000 Core`);
      EP_Core.showToast(`⭐ Đã cập nhật danh mục Oxford 3000 Core (${st.coreWords.length} từ).`);
      e.target.value = '';
    };

    document.getElementById('inp-voc-search').oninput = renderBankTable;

    document.getElementById('btn-voc-undo').onclick = () => {
      const label = VocabCore.undoVocab();
      if (label) {
        EP_Core.showToast(`↩️ Đã hoàn tác: ${label}`);
        if (lastAnalysis) runAnalysis();
      }
    };

    document.getElementById('btn-voc-reset').onclick = () => {
      EP_Core.confirmAction(
        '⚠️ Xác Nhận Làm Trắng Dữ Liệu Vocab Tracker',
        'Toàn bộ Kho từ đã nắm, Từ bỏ qua và Danh mục Oxford 3000 sẽ được đưa về trống. Bạn vẫn có thể bấm Hoàn tác ngay sau đó nếu đổi ý.',
        () => {
          VocabCore.commitVocabState(VocabCore.createDefaultVocabState(), 'Làm trắng dữ liệu Vocab Tracker');
          EP_Core.showToast('🗑️ Đã làm trắng dữ liệu Vocab Tracker.');
        },
        true
      );
    };

    window.addEventListener('ep-vocab-updated', refreshUI);
    window.addEventListener('ep-db-updated', refreshUI);
    refreshUI();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVocabUI);
  } else {
    initVocabUI();
  }
})();
