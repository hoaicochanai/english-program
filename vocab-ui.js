/* =========================================================
   95/5 VOCAB TRACKER V4.0 - UI CONTROLLER & COVERAGE ENGINE
   ========================================================= */
(function () {
  const MOD_NAME = 'vocab';
  let state = { knownWords: [], lastUpdated: 0 };
  let lastUnknownList = [];

  function getDefaultData() {
    return { knownWords: [], lastUpdated: 0 };
  }

  function migrateOldData(raw) {
    if (!raw || typeof raw !== 'object') return getDefaultData();
    const set = new Set();
    const addArr = (arr) => {
      if (!Array.isArray(arr)) return;
      arr.forEach((item) => {
        const w = typeof item === 'string' ? item : (item && (item.word || item.lemma));
        if (w) set.add(String(w).toLowerCase().trim());
      });
    };
    addArr(raw.knownWords);
    addArr(raw.coreWords);
    addArr(raw.extraWords);
    if (raw.words && typeof raw.words === 'object') {
      Object.keys(raw.words).forEach((k) => {
        if (raw.words[k] === 'known' || raw.words[k]?.status === 'known') set.add(k.toLowerCase());
      });
    }
    return { knownWords: Array.from(set).sort(), lastUpdated: Number(raw.lastUpdated || Date.now()) };
  }

  function escHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderKnownList() {
    const box = document.getElementById('knownChipsBox');
    const kpi = document.getElementById('kpiKnownWords');
    if (kpi) kpi.textContent = `${state.knownWords.length} từ`;
    if (!box) return;

    const q = (document.getElementById('searchKnown')?.value || '').toLowerCase().trim();
    const list = q ? state.knownWords.filter((w) => w.includes(q)) : state.knownWords;
    if (list.length === 0) {
      box.innerHTML = '<span style="font-size:12px; color:#666;">Chưa có từ nào trong kho từ gốc.</span>';
      return;
    }
    const shown = list.slice(0, 400);
    const extraNote = list.length > 400 ? `<span style="font-size:11px; color:#555; padding:4px;">...và ${list.length - 400} từ khác (dùng ô tìm kiếm để lọc)</span>` : '';
    box.innerHTML = shown.map((w) => `
      <span class="chip chip-known">
        ${escHtml(w)}
        <b style="cursor:pointer; color:#991b1b;" title="Xóa khỏi kho" onclick="removeKnownWord('${escHtml(w)}')">×</b>
      </span>
    `).join('') + extraNote;
  }

  function render(data) {
    if (data) state = migrateOldData(data);
    renderKnownList();
    const checkBox = document.getElementById('inCheckText');
    if (checkBox && checkBox.value.trim()) analyzeReadingText();
  }

  window.renderKnownList = renderKnownList;

  window.toggleGuide = function () {
    const p = document.getElementById('guidePanel');
    if (p) p.style.display = (p.style.display === 'block') ? 'none' : 'block';
  };

  window.addKnownFromTextarea = function () {
    const ta = document.getElementById('inKnownText');
    if (!ta || !ta.value.trim()) return alert('Vui lòng dán danh sách từ hoặc tải file lên trước!');
    const lemmas = VocabCore.tokenizeAndLemmatize(ta.value);
    const set = new Set(state.knownWords);
    let added = 0;
    lemmas.forEach((w) => {
      if (!set.has(w)) { set.add(w); added++; }
    });
    state.knownWords = Array.from(set).sort();
    ta.value = '';
    EP.saveModuleData(MOD_NAME, state);
    render(state);
    alert(`✅ Đã nạp thêm ${added} từ gốc mới vào kho (Tổng: ${state.knownWords.length} từ).`);
  };

  window.removeKnownWord = function (w) {
    state.knownWords = state.knownWords.filter((x) => x !== w);
    EP.saveModuleData(MOD_NAME, state);
    render(state);
  };

  window.markWordAsKnown = function (w) {
    if (!state.knownWords.includes(w)) {
      state.knownWords.push(w);
      state.knownWords.sort();
      EP.saveModuleData(MOD_NAME, state);
      render(state);
    }
  };

  window.analyzeReadingText = function () {
    const text = document.getElementById('inCheckText')?.value || '';
    const tokens = VocabCore.tokenizeAndLemmatize(text);
    const knownSet = new Set(state.knownWords);
    const fill = document.getElementById('coverageFill');
    const summary = document.getElementById('coverageSummary');
    const unkBox = document.getElementById('unknownChipsBox');
    const kCov = document.getElementById('kpiCoveragePct');
    const kUnk = document.getElementById('kpiUnknownCount');

    if (tokens.length === 0) {
      if (fill) { fill.style.width = '0%'; fill.textContent = '0%'; }
      if (summary) summary.textContent = '';
      if (unkBox) unkBox.innerHTML = '';
      return;
    }

    let knownTokenCount = 0;
    const unknownFreq = {};
    tokens.forEach((t) => {
      if (knownSet.has(t)) knownTokenCount++;
      else unknownFreq[t] = (unknownFreq[t] || 0) + 1;
    });

    const pct = Number(((knownTokenCount / tokens.length) * 100).toFixed(1));
    lastUnknownList = Object.keys(unknownFreq).sort((a, b) => unknownFreq[b] - unknownFreq[a] || a.localeCompare(b));

    if (kCov) kCov.textContent = `${pct}%`;
    if (kUnk) kUnk.textContent = `${lastUnknownList.length} từ`;
    if (fill) {
      fill.style.width = `${Math.min(100, pct)}%`;
      fill.textContent = `${pct}% (${knownTokenCount}/${tokens.length} lượt từ)`;
      fill.style.background = pct >= 95 ? '#16a34a' : 'var(--navy)';
    }
    if (summary) {
      const verdict = pct >= 95
        ? '✅ Đạt chuẩn ≥ 95% – Tài liệu rất phù hợp để đọc hiểu tự nhiên!'
        : `⚠️ Độ phủ ${pct}% (chưa đạt 95%) – Bấm vào từng thẻ từ đỏ bên dưới để đánh dấu đã thuộc:`;
      summary.textContent = verdict;
      summary.style.color = pct >= 95 ? '#166534' : '#991b1b';
    }
    if (unkBox) {
      unkBox.innerHTML = lastUnknownList.length === 0
        ? '<span style="font-size:12px; color:#166534; font-weight:600;">🎉 Bạn đã biết 100% từ vựng trong bài này!</span>'
        : lastUnknownList.map((w) => `
            <span class="chip chip-new" onclick="markWordAsKnown('${escHtml(w)}')" title="Bấm để chuyển sang Đã biết">
              + ${escHtml(w)} <small>(${unknownFreq[w]})</small>
            </span>
          `).join('');
    }
  };

  window.copyUnknownWords = function () {
    if (lastUnknownList.length === 0) return alert('Không có từ mới nào để sao chép!');
    navigator.clipboard.writeText(lastUnknownList.join('
')).then(() => {
      alert(`📋 Đã copy ${lastUnknownList.length} từ mới vào bộ nhớ tạm!`);
    });
  };

  window.handleFileUpload = async function (ev, target) {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    try {
      const extracted = await VocabCore.extractTextFromFile(file);
      if (target === 'known') {
        document.getElementById('inKnownText').value = extracted;
      } else {
        document.getElementById('inCheckText').value = extracted;
        analyzeReadingText();
      }
    } catch (err) {
      alert('❌ Lỗi đọc file: ' + err.message);
    }
    ev.target.value = '';
  };

  window.exportVocabJSON = function () {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `English_Vocab_95_5_Backup_${EP.todayISO()}.json`;
    a.click();
  };

  window.importVocabJSON = function (ev) {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        state = migrateOldData(parsed);
        EP.saveModuleData(MOD_NAME, state);
        render(state);
        alert(`✅ Đã nhập ${state.knownWords.length} từ đã biết thành công!`);
      } catch (e) {
        alert('❌ File JSON không hợp lệ!');
      }
    };
    reader.readAsText(file);
    ev.target.value = '';
  };

  window.resetVocabTemplate = function () {
    if (!confirm('⚠️ Bạn chắc chắn muốn xóa toàn bộ kho từ vựng về trắng?')) return;
    EP.resetModuleData(MOD_NAME);
  };

  EP.registerModule(MOD_NAME, { getDefaultData, render, migrateOldData });
})();
