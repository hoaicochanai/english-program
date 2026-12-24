/* =========================================================
   ENGLISH VOCAB TRACKER V2.0 - FILE READER & UI RENDERER
   ========================================================= */
let lastMissingList = [];

if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'libs/pdf.worker.min.js';
}

async function handleDocUpload(ev) {
  const file = ev.target.files[0];
  if (!file) return;
  const name = file.name.toLowerCase();
  const box = document.getElementById('readingInput');
  box.value = '⏳ Đang trích xuất văn bản từ file, vui lòng đợi...';

  try {
    if (name.endsWith('.txt')) {
      box.value = await file.text();
    } else if (name.endsWith('.pdf')) {
      if (!window.pdfjsLib) throw new Error('Chưa tải được thư viện pdf.min.js trong thư mục libs/');
      const buf = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        fullText += content.items.map(it => it.str).join(' ') + '\n';
      }
      box.value = fullText.trim();
    } else if (name.endsWith('.docx')) {
      if (!window.mammoth) throw new Error('Chưa tải được thư viện mammoth.browser.min.js trong thư mục libs/');
      const buf = await file.arrayBuffer();
      const res = await window.mammoth.extractRawText({ arrayBuffer: buf });
      box.value = (res.value || '').trim();
    } else {
      alert('Chỉ hỗ trợ định dạng .txt, .pdf hoặc .docx!');
      box.value = '';
    }
    analyzeReadingText();
  } catch (err) {
    alert('⚠️ Lỗi đọc file: ' + err.message);
    box.value = '';
  }
  ev.target.value = '';
}

function analyzeReadingText() {
  const raw = document.getElementById('readingInput').value || '';
  const resBox = document.getElementById('coverageResultBox');
  const kpiRate = document.getElementById('kpiReadRate');
  if (!raw.trim()) {
    resBox.innerHTML = '';
    kpiRate.textContent = '—';
    lastMissingList = [];
    return;
  }

  const useLemma = document.getElementById('chkLemma').checked;
  const skipCap = document.getElementById('chkSkipCap').checked;
  const tokens = tokenizeText(raw, useLemma, skipCap);
  const total = tokens.length;
  if (total === 0) {
    resBox.innerHTML = '<div style="color:var(--text-sub); font-size:13px;">Không tìm thấy từ tiếng Anh hợp lệ trong đoạn văn.</div>';
    return;
  }

  let knownCnt = 0, newCnt = 0, ignCnt = 0;
  const freqMap = {};

  tokens.forEach(w => {
    const entry = vocabState.words[w];
    if (entry && entry.bank === 'ext') {
      ignCnt++;
    } else if (entry && entry.status === 'Known') {
      knownCnt++;
    } else {
      newCnt++;
      freqMap[w] = (freqMap[w] || 0) + 1;
    }
  });

  const pKnown = Math.round((knownCnt / total) * 100);
  const pNew = Math.round((newCnt / total) * 100);
  const pIgn = Math.max(0, 100 - pKnown - pNew);
  const readyPct = Math.round(((knownCnt + ignCnt) / total) * 100);
  kpiRate.textContent = `${readyPct}% (${readyPct >= 90 ? 'Đạt chuẩn ≥90%' : 'Chưa đạt 90%'})`;
  kpiRate.style.color = readyPct >= 90 ? '#16a34a' : '#dc2626';

  lastMissingList = Object.keys(freqMap).sort((a, b) => freqMap[b] - freqMap[a]);
  const chipsHtml = lastMissingList.map(w => `
    <span class="word-chip">
      <b>${w}</b> <span style="color:var(--text-sub);">(${freqMap[w]})</span>
      <button class="chip-act" style="color:#16a34a;" title="Đánh dấu Đã biết (Kho 1)" onclick="addWordFromText('${w}','core','Known')">✓</button>
      <button class="chip-act" style="color:#002D62;" title="Thêm Từ mới (Kho 1)" onclick="addWordFromText('${w}','core','New')">+1</button>
      <button class="chip-act" style="color:#6b7280;" title="Bỏ qua vào Kho 2 (Ignored)" onclick="addWordFromText('${w}','ext','New')">Ign</button>
    </span>`).join('');

  resBox.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
      <span>Tổng: <b>${total}</b> lượt từ • Độ sẵn sàng đọc hiểu: <b style="color:${readyPct >= 90 ? '#16a34a' : '#dc2626'};">${readyPct}%</b></span>
      <div style="display:flex; gap:6px; flex-wrap:wrap;">
        <button class="btn-primary btn-sm" onclick="bulkAddMissing('core','New')">➕ Nạp tất cả (${lastMissingList.length}) vào Kho 1 (New)</button>
        <button class="btn-header btn-sm" style="background:#4b5563;" onclick="bulkAddMissing('ext','New')">🚫 Đưa tất cả vào Kho 2 (Ignored)</button>
      </div>
    </div>
    <div class="cov-bar">
      <div class="cov-known" style="width:${pKnown}%">${pKnown >= 8 ? 'Known ' + pKnown + '%' : ''}</div>
      <div class="cov-new" style="width:${pNew}%">${pNew >= 8 ? 'New ' + pNew + '%' : ''}</div>
      <div class="cov-ign" style="width:${pIgn}%">${pIgn >= 8 ? 'Ign ' + pIgn + '%' : ''}</div>
    </div>
    <div class="word-grid">${chipsHtml || '<span style="color:#16a34a; font-weight:700;">🎉 Bạn đã nắm trọn 100% từ vựng trong bài này!</span>'}</div>`;
}
function addWordFromText(word, bank, status) {
  pushVocabUndo();
  vocabState.words[word] = { bank, status };
  saveVocabState();
  analyzeReadingText();
  renderVocabStatsAndTable();
}

function bulkAddMissing(bank, status) {
  if (lastMissingList.length === 0) return;
  pushVocabUndo();
  lastMissingList.forEach(w => {
    if (!vocabState.words[w]) vocabState.words[w] = { bank, status };
  });
  saveVocabState();
  analyzeReadingText();
  renderVocabStatsAndTable();
}

function quickImportWords() {
  const raw = document.getElementById('quickAddWord').value || '';
  const bank = document.getElementById('quickAddBank').value;
  const useLemma = document.getElementById('chkLemma').checked;
  const tokens = tokenizeText(raw, useLemma, false);
  if (tokens.length === 0) return alert('Vui lòng nhập ít nhất 1 từ tiếng Anh hợp lệ!');

  pushVocabUndo();
  tokens.forEach(w => {
    if (!vocabState.words[w]) {
      vocabState.words[w] = { bank, status: 'New' };
    }
  });
  document.getElementById('quickAddWord').value = '';
  saveVocabState();
  renderVocabAll();
}

function toggleWordStatus(word) {
  const item = vocabState.words[word];
  if (!item) return;
  pushVocabUndo();
  item.status = item.status === 'Known' ? 'New' : 'Known';
  saveVocabState();
  renderVocabAll();
}

function moveWordBank(word) {
  const item = vocabState.words[word];
  if (!item) return;
  pushVocabUndo();
  item.bank = item.bank === 'core' ? 'ext' : 'core';
  saveVocabState();
  renderVocabAll();
}

function deleteVocabWord(word) {
  if (!vocabState.words[word]) return;
  pushVocabUndo();
  delete vocabState.words[word];
  saveVocabState();
  renderVocabAll();
}

function renderVocabStatsAndTable() {
  const allKeys = Object.keys(vocabState.words);
  const coreKeys = allKeys.filter(w => vocabState.words[w].bank === 'core');
  const coreKnown = coreKeys.filter(w => vocabState.words[w].status === 'Known').length;
  const extKeys = allKeys.filter(w => vocabState.words[w].bank === 'ext');

  document.getElementById('kpiCoreStat').textContent = `${coreKnown} / ${coreKeys.length} từ`;
  document.getElementById('kpiExtStat').textContent = `${extKeys.length} từ`;

  const bankFilter = document.getElementById('filterBank').value;
  const stFilter = document.getElementById('filterVocabStatus').value;
  const kw = (document.getElementById('searchVocab').value || '').toLowerCase().trim();

  const list = allKeys
    .filter(w => {
      const it = vocabState.words[w];
      if (bankFilter !== 'all' && it.bank !== bankFilter) return false;
      if (stFilter !== 'all' && it.status !== stFilter) return false;
      if (kw && !w.includes(kw)) return false;
      return true;
    })
    .sort((a, b) => a.localeCompare(b));

  document.getElementById('vocabCountLabel').textContent = `Hiển thị: ${list.length} từ`;

  const tbody = document.getElementById('vocabTableBody');
  tbody.innerHTML = list.slice(0, 500).map(w => {
    const it = vocabState.words[w];
    const bankLabel = it.bank === 'core' ? 'Kho 1 (Cốt lõi)' : 'Kho 2 (Mở rộng)';
    const stBadge = it.status === 'Known'
      ? `<span class="badge-known">Known (Đã biết)</span>`
      : `<span class="badge-new">New (Từ mới)</span>`;
    return `
      <tr>
        <td><b>${w}</b></td>
        <td>${bankLabel}</td>
        <td>${stBadge}</td>
        <td style="display:flex; gap:6px; flex-wrap:wrap;">
          <button class="btn-ok btn-sm" onclick="toggleWordStatus('${w}')">${it.status === 'Known' ? '↩️ Đặt lại New' : '✓ Đã biết'}</button>
          <button class="btn-header btn-sm" style="background:var(--navy);" onclick="moveWordBank('${w}')">⇄ Chuyển kho</button>
          <button class="btn-danger btn-sm" onclick="deleteVocabWord('${w}')">Xóa</button>
        </td>
      </tr>`;
  }).join('') || `<tr><td colspan="4" style="text-align:center; color:var(--text-sub);">Chưa có từ vựng nào khớp bộ lọc</td></tr>`;
}

function renderVocabAll() {
  renderVocabStatsAndTable();
  if ((document.getElementById('readingInput').value || '').trim()) {
    analyzeReadingText();
  }
}

function toggleDrawer(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = el.style.display === 'none' ? 'block' : 'none';
}

function toggleGuide() {
  const el = document.getElementById('guidePanel');
  if (el) el.classList.toggle('open');
}

window.addEventListener('DOMContentLoaded', () => {
  loadVocabState();
  renderVocabAll();
  if (window.DriveSync) {
    window.DriveSync.init({
      fileName: VOCAB_DRIVE_FILE,
      getLocalData: () => vocabState,
      applyRemoteData: (remoteObj) => {
        vocabState = migrateVocabState(remoteObj);
        saveVocabState(true);
        renderVocabAll();
      }
    });
  }
});
