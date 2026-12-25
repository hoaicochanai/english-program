/* =========================================================
   vocab-ui.js (V4.1 - GIAO DIỆN SONG NGỮ & ĐỌC FILE LIBS)
   ========================================================= */
window.VocabUI = (function () {
  const LANG_KEY = 'english_vocab_tracker_lang';
  let currentLang = localStorage.getItem(LANG_KEY) || 'vi';
  let appData = VocabCore.getDefaultData();
  let undoSnapshot = null;
  let lastAnalyzedStats = null;
  let selectedNewWords = new Set();

  const I18N = {
    vi: {
      date_prefix: 'Ngày',
      btn_drive: '☁️ Đồng bộ Google Drive',
      btn_guide: '📖 Hướng dẫn sử dụng',
      btn_export: '⬇️ Export Data (.json)',
      btn_import: '⬆️ Import Data (.json)',
      kpi_total: '📦 Tổng từ trong kho',
      kpi_known: '🟢 Đã biết (Known)',
      kpi_new: '🔴 Chưa thuộc (Learning)',
      kpi_stop: '🚫 Từ bỏ qua',
      nav_add: '➕ Thêm từ vào kho',
      nav_bank: '🗂️ Kho từ của tôi',
      nav_read: '📊 Kiểm tra bài đọc',
      nav_undo: '↩️ Hoàn tác',
      add_title: '➕ Thêm từ vào kho',
      btn_collapse: '✖ Thu gọn',
      lbl_group: 'Nhóm từ:',
      grp_3000: 'Cốt lõi 3000 (Oxford)',
      grp_5000: 'Cốt lõi 5000 (Oxford)',
      grp_9000: 'Cốt lõi nâng cao (9000+)',
      grp_extra: 'Từ ngoài danh sách',
      grp_stop: '🚫 Từ bỏ qua',
      lbl_status: 'Trạng thái:',
      st_new: '🔴 Chưa thuộc',
      st_known: '🟢 Đã biết',
      opt_lem: '🔄 Đưa về từ gốc (VD: went → go)',
      btn_load_txt: '📄 Tải file .txt',
      add_hint: 'Hoặc dán danh sách từ vào ô dưới đây:',
      add_ph: 'Dán danh sách từ tiếng Anh vào đây (mỗi từ 1 dòng hoặc cách nhau bằng dấu phẩy/khoảng trắng)...',
      btn_save_words: '➕ Lưu vào kho',
      bank_title: '🗂️ Kho từ của tôi (A → Z)',
      search_ph: '🔍 Tìm từ trong kho...',
      flt_all_grp: 'Tất cả nhóm từ',
      flt_all_st: 'Mọi trạng thái',
      btn_clear_db: '🗑️ Xóa dữ liệu...',
      th_word: 'Từ vựng',
      th_group: 'Nhóm từ',
      th_status: 'Trạng thái',
      th_action: 'Thao tác',
      read_title: '📊 Kiểm tra bài đọc (Chuẩn 95/5)',
      btn_upload_doc: '📂 Tải .txt / .pdf / .docx',
      btn_clear_txt: '🧹 Xóa chữ',
      read_ph: 'Dán bài đọc hoặc tải file (.txt, .pdf, .docx) vào đây...',
      btn_analyze: '🔍 Phân tích bài đọc',
      btn_copy_new: '📋 Copy từ chưa thuộc',
      btn_sel_all: '☑️ Chọn tất cả',
      btn_mark_sel: '🟢 Đã chọn → Đã biết',
      btn_mark_all: '⚡ Tất cả → Đã biết',
      flt_unlisted_ph: 'Lọc từ...',
      lbl_click_mode: '👆 Bấm vào từ để:',
      mode_ext_new: '+ Ngoài danh sách (Chưa thuộc)',
      mode_ext_known: '+ Ngoài danh sách (Đã biết)',
      mode_stop: '🚫 Bỏ qua vĩnh viễn'
    },
    en: {
      date_prefix: 'Date',
      btn_drive: '☁️ Google Drive Sync',
      btn_guide: '📖 User Guide',
      btn_export: '⬇️ Export Data (.json)',
      btn_import: '⬆️ Import Data (.json)',
      kpi_total: '📦 Total Words',
      kpi_known: '🟢 Known',
      kpi_new: '🔴 Learning',
      kpi_stop: '🚫 Ignored List',
      nav_add: '➕ Add Words',
      nav_bank: '🗂️ My Word Bank',
      nav_read: '📊 Check Reading',
      nav_undo: '↩️ Undo',
      add_title: '➕ Add Words to Bank',
      btn_collapse: '✖ Collapse',
      lbl_group: 'Word Group:',
      grp_3000: 'Core 3000 (Oxford)',
      grp_5000: 'Core 5000 (Oxford)',
      grp_9000: 'Extended Core (9000+)',
      grp_extra: 'Personal / Extra Words',
      grp_stop: '🚫 Ignored List',
      lbl_status: 'Status:',
      st_new: '🔴 Learning',
      st_known: '🟢 Known',
      opt_lem: '🔄 Base form (e.g., went → go)',
      btn_load_txt: '📄 Upload .txt',
      add_hint: 'Or paste your word list below:',
      add_ph: 'Paste English words here (separated by lines, commas, or spaces)...',
      btn_save_words: '➕ Save Words',
      bank_title: '🗂️ My Word Bank (A → Z)',
      search_ph: '🔍 Search words...',
      flt_all_grp: 'All Word Groups',
      flt_all_st: 'All Statuses',
      btn_clear_db: '🗑️ Clear Data...',
      th_word: 'Word',
      th_group: 'Group',
      th_status: 'Status',
      th_action: 'Actions',
      read_title: '📊 Check Reading Coverage (95/5)',
      btn_upload_doc: '📂 Load .txt / .pdf / .docx',
      btn_clear_txt: '🧹 Clear Text',
      read_ph: 'Paste your reading text or upload (.txt, .pdf, .docx) here...',
      btn_analyze: '🔍 Analyze Reading',
      btn_copy_new: '📋 Copy Learning Words',
      btn_sel_all: '☑️ Select All',
      btn_mark_sel: '🟢 Selected → Known',
      btn_mark_all: '⚡ All → Known',
      flt_unlisted_ph: 'Filter words...',
      lbl_click_mode: '👆 Click a word to:',
      mode_ext_new: '+ Extra Words (Learning)',
      mode_ext_known: '+ Extra Words (Known)',
      mode_stop: '🚫 Ignore Forever'
    }
  };

  function getGroupLabel(grp) {
    const map = {
      core3000: I18N[currentLang].grp_3000,
      core5000: I18N[currentLang].grp_5000,
      core9000: I18N[currentLang].grp_9000,
      extra: I18N[currentLang].grp_extra
    };
    return map[grp] || I18N[currentLang].grp_extra;
  }

  function applyLanguage() {
    const dict = I18N[currentLang];
    document.documentElement.lang = currentLang;
    document.getElementById('btnLangToggle').textContent = currentLang === 'vi' ? '🌐 Tiếng Việt ⇄ EN' : '🌐 English ⇄ VI';
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const k = el.getAttribute('data-i18n');
      if (dict[k]) el.textContent = dict[k];
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => {
      const k = el.getAttribute('data-i18n-ph');
      if (dict[k]) el.placeholder = dict[k];
    });
    document.getElementById('todayDisplay').textContent = `${dict.date_prefix}: ${EP.formatDateVN()}`;
    document.getElementById('guidePanel').innerHTML = currentLang === 'vi' ? `
      <h3>📖 Hướng dẫn sử dụng 95/5 Vocab Tracker V4.1</h3>
      <ul>
        <li><b>1. 4 Nhóm từ chuẩn quốc tế:</b> Gồm <i>Cốt lõi 3000 (Oxford)</i>, <i>Cốt lõi 5000 (Oxford)</i>, <i>Cốt lõi nâng cao (9000+)</i> và <i>Từ ngoài danh sách</i>. Hệ thống tự chống trùng từ cấp thấp lên cấp cao.</li>
        <li><b>2. Phân tích bài đọc 3 màu (Chuẩn ≥ 95%):</b> Dán bài đọc hoặc tải file <code>.txt / .pdf / .docx</code>. Bấm trực tiếp vào thẻ từ để cập nhật nhanh trạng thái hoặc đưa từ ngoài danh sách vào kho.</li>
        <li><b>3. Đồng bộ Master DB tự động:</b> Đăng nhập Google Drive 1 lần duy nhất để tự động lưu và đồng bộ kho từ vựng trên mọi máy tính.</li>
      </ul>` : `
      <h3>📖 Quick User Guide – 95/5 Vocab Tracker V4.1</h3>
      <ul>
        <li><b>1. 4 Standard Word Groups:</b> Includes <i>Core 3000 (Oxford)</i>, <i>Core 5000 (Oxford)</i>, <i>Extended Core (9000+)</i>, and <i>Personal / Extra Words</i> with automatic tier deduplication.</li>
        <li><b>2. 3-Part Reading Coverage (≥ 95% Target):</b> Paste text or load <code>.txt / .pdf / .docx</code>. Click word chips to mark Known or classify unlisted words in one click.</li>
        <li><b>3. Master DB Cloud Sync:</b> Sign in to Google Drive once for automatic cross-device vocabulary backup.</li>
      </ul>`;
    if (!document.getElementById('manageDrawer').classList.contains('hidden')) renderManageTable();
    if (lastAnalyzedStats) analyzeReading();
  }

  function toggleLanguage() {
    currentLang = currentLang === 'vi' ? 'en' : 'vi';
    localStorage.setItem(LANG_KEY, currentLang);
    applyLanguage();
  }

  function toggleGuide() {
    document.getElementById('guidePanel').classList.toggle('hidden');
  }

  function saveAndSync() {
    EP.saveModuleData('vocab', appData);
    updateKPIs();
  }

  function pushUndo() {
    undoSnapshot = JSON.stringify(appData);
    document.getElementById('btnUndo').disabled = false;
  }

  function undoLastAction() {
    if (!undoSnapshot) return;
    appData = JSON.parse(undoSnapshot);
    undoSnapshot = null;
    document.getElementById('btnUndo').disabled = true;
    saveAndSync();
    if (!document.getElementById('manageDrawer').classList.contains('hidden')) renderManageTable();
    if (lastAnalyzedStats) analyzeReading();
  }

  function updateKPIs() {
    const entries = Object.values(appData.words || {});
    document.getElementById('kpiTotal').textContent = entries.length;
    document.getElementById('kpiKnown').textContent = entries.filter(x => x.status === 'known').length;
    document.getElementById('kpiNew').textContent = entries.filter(x => x.status === 'new').length;
    document.getElementById('kpiStop').textContent = (appData.stopWords || []).length;
  }

  function toggleDrawer(id, forceState) {
    const el = document.getElementById(id);
    const show = (typeof forceState === 'boolean') ? forceState : el.classList.contains('hidden');
    el.classList.toggle('hidden', !show);
    const mapBtn = { importDrawer: 'btnToggleImport', manageDrawer: 'btnToggleManage', readingDrawer: 'btnToggleReading' };
    if (mapBtn[id]) document.getElementById(mapBtn[id]).classList.toggle('active-tab', show);
    if (show && id === 'manageDrawer') renderManageTable();
  }

  function loadTxtToImport(ev) {
    const file = ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => { document.getElementById('importTextArea').value = e.target.result; };
    reader.readAsText(file);
    ev.target.value = '';
  }

  function processUnifiedImport() {
    const raw = document.getElementById('importTextArea').value;
    if (!raw.trim()) return alert(currentLang === 'vi' ? 'Vui lòng nhập hoặc tải file từ trước khi lưu!' : 'Please paste or upload words first!');
    const grp = document.getElementById('importGroup').value;
    const st = document.getElementById('importStatus').value;
    const doLem = document.getElementById('optLemmatize').checked;
    pushUndo();
    const { added, updated, skippedHigher, convertedMap } = VocabCore.importTokens(appData, raw, grp, st, doLem);
    saveAndSync();
    document.getElementById('importTextArea').value = '';
    toggleDrawer('importDrawer', false);

    const rep = document.getElementById('importReportBox');
    let convHtml = '';
    if (convertedMap.size > 0) {
      const sample = [...convertedMap.entries()].slice(0, 18).map(([a, b]) => `<code>${a} → ${b}</code>`).join(', ');
      const lbl = currentLang === 'vi' ? `🔄 Từ đã đưa về gốc (${convertedMap.size}):` : `🔄 Converted to base form (${convertedMap.size}):`;
      convHtml = `<div style="margin-top:6px;">${lbl} ${sample}${convertedMap.size > 18 ? '...' : ''}</div>`;
    }
    const skipTxt = skippedHigher > 0
      ? (currentLang === 'vi' ? ` | Bỏ qua <strong>${skippedHigher}</strong> từ đã có ở cấp cốt lõi cao hơn` : ` | Skipped <strong>${skippedHigher}</strong> duplicates in higher core`)
      : '';
    rep.innerHTML = currentLang === 'vi'
      ? `✅ <strong>Đã lưu vào [${getGroupLabel(grp)}]:</strong> Thêm mới <strong>${added}</strong> từ, cập nhật <strong>${updated}</strong> từ${skipTxt}.${convHtml}`
      : `✅ <strong>Saved to [${getGroupLabel(grp)}]:</strong> Added <strong>${added}</strong>, updated <strong>${updated}</strong>${skipTxt}.${convHtml}`;
    rep.classList.remove('hidden');
    if (!document.getElementById('manageDrawer').classList.contains('hidden')) renderManageTable();
    if (lastAnalyzedStats) analyzeReading();
  }

  async function handleReadingFile(ev) {
    const file = ev.target.files[0];
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    try {
      if (ext === 'txt') {
        document.getElementById('readingInput').value = await file.text();
      } else if (ext === 'pdf') {
        if (!window.pdfjsLib) throw new Error(currentLang === 'vi' ? 'Chưa nạp xong thư viện PDF cục bộ (libs/pdf.min.js).' : 'Local PDF library not loaded.');
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'libs/pdf.worker.min.js';
        const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
        let fullText = '';
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          fullText += content.items.map(it => it.str).join(' ') + '\n';
        }
        document.getElementById('readingInput').value = fullText;
      } else if (ext === 'docx') {
        if (!window.mammoth) throw new Error(currentLang === 'vi' ? 'Chưa nạp xong thư viện Word cục bộ (libs/mammoth.browser.min.js).' : 'Local DOCX library not loaded.');
        const res = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
        document.getElementById('readingInput').value = res.value;
      }
      analyzeReading();
    } catch (err) {
      alert((currentLang === 'vi' ? 'Lỗi đọc file: ' : 'File error: ') + err.message);
    }
    ev.target.value = '';
  }

  function clearReadingBox() {
    document.getElementById('readingInput').value = '';
    document.getElementById('analysisResultArea').classList.add('hidden');
    lastAnalyzedStats = null;
    selectedNewWords.clear();
  }

  function analyzeReading() {
    const text = document.getElementById('readingInput').value;
    if (!text.trim()) return alert(currentLang === 'vi' ? 'Vui lòng dán bài đọc hoặc tải file trước!' : 'Please paste text or upload a file first!');
    const stats = VocabCore.analyzeText(appData, text);
    if (!stats) return alert(currentLang === 'vi' ? 'Không tìm thấy từ tiếng Anh hợp lệ.' : 'No valid English words found.');
    lastAnalyzedStats = stats;
    selectedNewWords = new Set([...selectedNewWords].filter(w => stats.newFreq.has(w)));

    const { totalTokens, knownTokens, newTokens, ignTokens, pctKnown, pctNew, pctIgn } = stats;
    const banner = document.getElementById('verdictBanner');
    const pass = pctKnown >= 95;
    banner.style.background = pass ? 'var(--known-bg)' : 'var(--new-bg)';
    banner.style.color = pass ? 'var(--known-text)' : 'var(--new-text)';
    banner.style.borderColor = pass ? 'var(--known-border)' : 'var(--new-border)';
    banner.innerHTML = currentLang === 'vi'
      ? `${pass ? '✅ ĐẠT CHUẨN 95/5 (≥ 95%)' : '⚠️ CHƯA ĐẠT CHUẨN 95/5 (< 95%)'} — Tổng ${totalTokens} lượt từ: 🟢 Đã biết ${pctKnown}% (${knownTokens}) | 🔴 Chưa thuộc ${pctNew}% (${newTokens}) | ⚪ Chưa có trong kho ${pctIgn}% (${ignTokens})`
      : `${pass ? '✅ 95/5 TARGET REACHED (≥ 95%)' : '⚠️ BELOW 95/5 TARGET (< 95%)'} — Total ${totalTokens} words: 🟢 Known ${pctKnown}% (${knownTokens}) | 🔴 Learning ${pctNew}% (${newTokens}) | ⚪ Unlisted ${pctIgn}% (${ignTokens})`;

    document.getElementById('progressBar3').innerHTML = `
      <div class="prog-seg prog-known" style="width:${pctKnown}%">${pctKnown >= 8 ? '🟢 ' + pctKnown + '%' : ''}</div>
      <div class="prog-seg prog-new" style="width:${pctNew}%">${pctNew >= 8 ? '🔴 ' + pctNew + '%' : ''}</div>
      <div class="prog-seg prog-ign" style="width:${pctIgn}%">${pctIgn >= 8 ? '⚪ ' + pctIgn + '%' : ''}</div>
    `;
    document.getElementById('analysisResultArea').classList.remove('hidden');
    renderReadingLists();
  }

  function renderReadingLists() {
    if (!lastAnalyzedStats) return;
    const { newFreq, ignFreq } = lastAnalyzedStats;
    const sortedNew = [...newFreq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    document.getElementById('newWordsTitle').textContent = currentLang === 'vi'
      ? `🔴 Từ chưa thuộc trong bài (${sortedNew.length} từ):`
      : `🔴 Learning Words in Text (${sortedNew.length} words):`;
    document.getElementById('newWordsGrid').innerHTML = sortedNew.length ? sortedNew.map(([w, c]) => {
      const checked = selectedNewWords.has(w) ? 'checked' : '';
      return `<span class="word-chip chip-new">
        <input type="checkbox" ${checked} onchange="VocabUI.toggleSelectNewWord('${w}', this.checked)" />
        <strong style="cursor:pointer;" onclick="VocabUI.quickSetWordStatus('${w}','known')">${w}</strong>
        <small>(×${c})</small>
      </span>`;
    }).join('') : `<span style="color:var(--known-text); font-weight:600;">${currentLang === 'vi' ? '🎉 Không còn từ chưa thuộc nào trong bài!' : '🎉 All listed words in this text are known!'}</span>`;

    const qIgn = document.getElementById('filterIgnInput').value.toLowerCase().trim();
    const sortedIgn = [...ignFreq.entries()]
      .filter(([w]) => !qIgn || w.includes(qIgn))
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    document.getElementById('ignWordsTitle').textContent = currentLang === 'vi'
      ? `⚪ Từ chưa có trong kho (${sortedIgn.length}/${ignFreq.size} từ):`
      : `⚪ Unlisted Words (${sortedIgn.length}/${ignFreq.size} words):`;
    document.getElementById('ignWordsGrid').innerHTML = sortedIgn.length ? sortedIgn.map(([w, c]) =>
      `<span class="word-chip chip-ign" onclick="VocabUI.handleIgnWordClick('${w}')"><strong>${w}</strong> <small>(×${c})</small></span>`
    ).join('') : `<span>${currentLang === 'vi' ? 'Không có từ nào phù hợp.' : 'No matching words.'}</span>`;
  }

  function copyNewWords() {
    if (!lastAnalyzedStats || lastAnalyzedStats.newFreq.size === 0) return;
    const words = [...lastAnalyzedStats.newFreq.keys()].join('\n');
    navigator.clipboard.writeText(words).then(() => {
      alert(currentLang === 'vi' ? `📋 Đã sao chép ${lastAnalyzedStats.newFreq.size} từ chưa thuộc!` : `📋 Copied ${lastAnalyzedStats.newFreq.size} learning words!`);
    });
  }

  function toggleSelectNewWord(w, isChecked) {
    if (isChecked) selectedNewWords.add(w);
    else selectedNewWords.delete(w);
  }

  function toggleSelectAllNew() {
    if (!lastAnalyzedStats) return;
    const all = [...lastAnalyzedStats.newFreq.keys()];
    if (selectedNewWords.size === all.length) selectedNewWords.clear();
    else selectedNewWords = new Set(all);
    renderReadingLists();
  }

  function quickSetWordStatus(w, st) {
    if (!appData.words[w]) return;
    pushUndo();
    appData.words[w].status = st;
    saveAndSync();
    analyzeReading();
  }

  function markSelectedNewAsKnown() {
    if (selectedNewWords.size === 0) return alert(currentLang === 'vi' ? 'Hãy chọn ít nhất 1 từ trước!' : 'Select at least 1 word first!');
    pushUndo();
    selectedNewWords.forEach(w => { if (appData.words[w]) appData.words[w].status = 'known'; });
    selectedNewWords.clear();
    saveAndSync();
    analyzeReading();
  }

  function markAllNewInTextAsKnown() {
    if (!lastAnalyzedStats || lastAnalyzedStats.newFreq.size === 0) return;
    pushUndo();
    lastAnalyzedStats.newFreq.forEach((_, w) => { if (appData.words[w]) appData.words[w].status = 'known'; });
    selectedNewWords.clear();
    saveAndSync();
    analyzeReading();
  }

  function handleIgnWordClick(w) {
    const mode = document.querySelector('input[name="ignClickMode"]:checked').value;
    pushUndo();
    if (mode === 'extra_new') appData.words[w] = { status: 'new', group: 'extra' };
    else if (mode === 'extra_known') appData.words[w] = { status: 'known', group: 'extra' };
    else if (mode === 'stop') appData.stopWords = [...new Set([...(appData.stopWords || []), w])];
    saveAndSync();
    analyzeReading();
  }

  function renderManageTable() {
    const q = document.getElementById('searchDbInput').value.toLowerCase().trim();
    const fGrp = document.getElementById('filterGroup').value;
    const fSt = document.getElementById('filterStatus').value;
    const tbody = document.getElementById('manageTableBody');

    if (fGrp === 'stop') {
      const list = (appData.stopWords || []).filter(w => !q || w.includes(q)).sort();
      document.getElementById('manageSummary').textContent = currentLang === 'vi'
        ? `Hiển thị ${list.length} từ bỏ qua:` : `Showing ${list.length} ignored words:`;
      tbody.innerHTML = list.slice(0, 300).map(w => `<tr>
        <td><strong>${w}</strong></td>
        <td>${I18N[currentLang].grp_stop}</td>
        <td>-</td>
        <td>
          <button class="btn-outline btn-sm" onclick="VocabUI.restoreStopWord('${w}')">${currentLang === 'vi' ? '↩️ Khôi phục' : '↩️ Restore'}</button>
          <button class="btn-danger btn-sm" onclick="VocabUI.deleteStopWord('${w}')">🗑️</button>
        </td>
      </tr>`).join('');
      return;
    }

    const list = Object.entries(appData.words || {})
      .filter(([w, info]) => {
        if (q && !w.includes(q)) return false;
        if (fGrp !== 'all' && info.group !== fGrp) return false;
        if (fSt !== 'all' && info.status !== fSt) return false;
        return true;
      })
      .sort((a, b) => a[0].localeCompare(b[0]));

    document.getElementById('manageSummary').textContent = currentLang === 'vi'
      ? `Hiển thị ${list.length} từ (tối đa 300 dòng đầu):` : `Showing ${list.length} words (first 300 rows):`;
    const order = ['core3000', 'core5000', 'core9000', 'extra'];
    tbody.innerHTML = list.slice(0, 300).map(([w, info]) => {
      const isKnown = info.status === 'known';
      const nextSt = isKnown ? 'new' : 'known';
      const nextGrp = order[(order.indexOf(info.group) + 1) % order.length];
      return `<tr>
        <td><strong>${w}</strong></td>
        <td>${getGroupLabel(info.group)}</td>
        <td>${isKnown ? I18N[currentLang].st_known : I18N[currentLang].st_new}</td>
        <td style="display:flex; flex-wrap:wrap; gap:5px;">
          <button class="btn-outline btn-sm" onclick="VocabUI.toggleDbWordStatus('${w}','${nextSt}')">→ ${isKnown ? I18N[currentLang].st_new : I18N[currentLang].st_known}</button>
          <button class="btn-outline btn-sm" onclick="VocabUI.switchDbGroup('${w}','${nextGrp}')">⇄ ${getGroupLabel(nextGrp)}</button>
          <button class="btn-danger btn-sm" onclick="VocabUI.deleteDbWord('${w}')">🗑️</button>
        </td>
      </tr>`;
    }).join('');
  }

  function toggleDbWordStatus(w, st) {
    pushUndo();
    appData.words[w].status = st;
    saveAndSync();
    renderManageTable();
    if (lastAnalyzedStats) analyzeReading();
  }

  function switchDbGroup(w, grp) {
    pushUndo();
    appData.words[w].group = grp;
    saveAndSync();
    renderManageTable();
  }

  function deleteDbWord(w) {
    pushUndo();
    delete appData.words[w];
    saveAndSync();
    renderManageTable();
    if (lastAnalyzedStats) analyzeReading();
  }

  function restoreStopWord(w) {
    pushUndo();
    appData.stopWords = (appData.stopWords || []).filter(x => x !== w);
    appData.words[w] = { status: 'new', group: 'extra' };
    saveAndSync();
    renderManageTable();
  }

  function deleteStopWord(w) {
    pushUndo();
    appData.stopWords = (appData.stopWords || []).filter(x => x !== w);
    saveAndSync();
    renderManageTable();
  }

  function safeClearData() {
    const warnMsg = currentLang === 'vi'
      ? '⚠️ CẢNH BÁO: Bạn đã sao lưu lên Google Drive hoặc bấm [⬇️ Export Data (.json)] chưa?\n\nNhấn OK để tiếp tục.'
      : '⚠️ WARNING: Have you backed up to Google Drive or clicked [⬇️ Export Data (.json)]?\n\nClick OK to continue.';
    if (!confirm(warnMsg)) return;
    const scopeMsg = currentLang === 'vi'
      ? 'Chọn phạm vi xóa:\n\n• [OK]: CHỈ XÓA "Từ ngoài danh sách" & "Từ bỏ qua" (Giữ lại 3 nhóm từ cốt lõi).\n• [Cancel / Hủy]: XÓA SẠCH TOÀN BỘ.'
      : 'Choose clear scope:\n\n• [OK]: Clear ONLY "Extra Words" & "Ignored List" (Keep Core 3000/5000/9000+).\n• [Cancel]: CLEAR EVERYTHING.';
    const keepCore = confirm(scopeMsg);
    pushUndo();
    if (keepCore) {
      for (const [w, info] of Object.entries(appData.words)) {
        if (info.group === 'extra') delete appData.words[w];
      }
      appData.stopWords = [];
    } else {
      appData = VocabCore.getDefaultData();
    }
    saveAndSync();
    renderManageTable();
    if (lastAnalyzedStats) analyzeReading();
  }

  function exportJSON() {
    const stamp = EP.formatDateVN().replace(/\//g, '-');
    const blob = new Blob([JSON.stringify({ version: 'V4.1', exportedAt: stamp, ...appData }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `English_Vocab_Data_V4.1_${stamp}.json`;
    a.click();
  }

  function importJSON(ev) {
    const file = ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      try {
        pushUndo();
        appData = VocabCore.migratePayload(JSON.parse(e.target.result));
        saveAndSync();
        applyLanguage();
        alert(currentLang === 'vi' ? '✅ Đã nhập dữ liệu & tự đồng bộ Master DB!' : '✅ Data imported & synced to Master DB!');
      } catch (err) {
        alert((currentLang === 'vi' ? '❌ File JSON lỗi: ' : '❌ Invalid JSON: ') + err.message);
      }
    };
    reader.readAsText(file);
    ev.target.value = '';
  }

  EP.registerModule('vocab', {
    getDefaultData: VocabCore.getDefaultData,
    migrateOldData: VocabCore.migrateOldData,
    render: (data) => {
      appData = (data && data.words) ? data : VocabCore.getDefaultData();
      applyLanguage();
      updateKPIs();
      if (!document.getElementById('manageDrawer').classList.contains('hidden')) renderManageTable();
      if (lastAnalyzedStats) analyzeReading();
    }
  });

  return {
    toggleLanguage, toggleGuide, toggleDrawer, undoLastAction,
    loadTxtToImport, processUnifiedImport, handleReadingFile, clearReadingBox,
    analyzeReading, renderReadingLists, copyNewWords, toggleSelectNewWord,
    toggleSelectAllNew, quickSetWordStatus, markSelectedNewAsKnown,
    markAllNewInTextAsKnown, handleIgnWordClick, renderManageTable,
    toggleDbWordStatus, switchDbGroup, deleteDbWord, restoreStopWord,
    deleteStopWord, safeClearData, exportJSON, importJSON
  };
})();
