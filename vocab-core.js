/* =========================================================
   ENGLISH VOCAB TRACKER V2.0 - CORE LEMMATIZER & 2-BANK DB
   ========================================================= */
const VOCAB_STORAGE_KEY = 'english_vocab_tracker_v2';
const VOCAB_DRIVE_FILE = 'English_Vocab_Tracker_Data.json';

let vocabState = {
  version: '2.0',
  lastUpdated: 0,
  words: {} // key: word -> { bank: 'core' | 'ext', status: 'New' | 'Known' }
};
let vocabUndoStack = [];

const CONTRACTIONS = {
  "isn't": ['be', 'not'], "aren't": ['be', 'not'], "wasn't": ['be', 'not'], "weren't": ['be', 'not'],
  "don't": ['do', 'not'], "doesn't": ['do', 'not'], "didn't": ['do', 'not'],
  "haven't": ['have', 'not'], "hasn't": ['have', 'not'], "hadn't": ['have', 'not'],
  "won't": ['will', 'not'], "wouldn't": ['would', 'not'], "can't": ['can', 'not'], "cannot": ['can', 'not'],
  "couldn't": ['could', 'not'], "shouldn't": ['should', 'not'], "mustn't": ['must', 'not'],
  "i'm": ['i', 'be'], "you're": ['you', 'be'], "we're": ['we', 'be'], "they're": ['they', 'be'],
  "he's": ['he', 'be'], "she's": ['she', 'be'], "it's": ['it', 'be'],
  "i've": ['i', 'have'], "you've": ['you', 'have'], "we've": ['we', 'have'], "they've": ['they', 'have'],
  "i'll": ['i', 'will'], "you'll": ['you', 'will'], "we'll": ['we', 'will'], "they'll": ['they', 'will'],
  "i'd": ['i', 'would'], "you'd": ['you', 'would'], "he'd": ['he', 'would'], "she'd": ['she', 'would']
};

const IRREGULAR_LEMMAS = {
  am: 'be', is: 'be', are: 'be', was: 'be', were: 'be', been: 'be', being: 'be',
  has: 'have', had: 'have', having: 'have', does: 'do', did: 'do', done: 'do', doing: 'do',
  went: 'go', gone: 'go', goes: 'go', going: 'go', came: 'come', coming: 'come',
  saw: 'see', seen: 'see', took: 'take', taken: 'take', taking: 'take',
  made: 'make', making: 'make', got: 'get', gotten: 'get', getting: 'get',
  knew: 'know', known: 'know', thought: 'think', told: 'tell', found: 'find',
  gave: 'give', given: 'give', felt: 'feel', left: 'leave', kept: 'keep',
  children: 'child', men: 'man', women: 'woman', people: 'person', feet: 'foot', teeth: 'tooth', mice: 'mouse'
};

function lemmatizeWord(w) {
  let s = w.toLowerCase().trim();
  if (IRREGULAR_LEMMAS[s]) return IRREGULAR_LEMMAS[s];
  if (s.length <= 3) return s;
  if (s.endsWith('ies') && s.length > 4) return s.slice(0, -3) + 'y';
  if (s.endsWith('ied') && s.length > 4) return s.slice(0, -3) + 'y';
  if (s.endsWith('es') && /(ches|shes|xes|zes|sses)$/.test(s)) return s.slice(0, -2);
  if (s.endsWith('s') && !s.endsWith('ss') && !s.endsWith('us') && !s.endsWith('is')) return s.slice(0, -1);
  if (s.endsWith('ing') && s.length > 5) {
    let base = s.slice(0, -3);
    if (/(.)\1$/.test(base)) base = base.slice(0, -1);
    return base;
  }
  if (s.endsWith('ed') && s.length > 4) {
    let base = s.slice(0, -2);
    if (/(.)\1$/.test(base)) base = base.slice(0, -1);
    return base;
  }
  return s;
}

function tokenizeText(rawText, useLemma = true, skipMidCap = true) {
  const cleaned = String(rawText || '').replace(/[’‘]/g, "'");
  const sentences = cleaned.split(/[.!?;\n\r]+/);
  const result = [];

  sentences.forEach(sent => {
    const tokens = sent.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g);
    if (!tokens) return;
    tokens.forEach((tok, idx) => {
      const lower = tok.toLowerCase();
      if (CONTRACTIONS[lower]) {
        CONTRACTIONS[lower].forEach(part => result.push(useLemma ? lemmatizeWord(part) : part));
        return;
      }
      const baseTok = lower.endsWith("'s") ? lower.slice(0, -2) : lower;
      if (skipMidCap && idx > 0 && /^[A-Z][a-z]+$/.test(tok) && !CONTRACTIONS[lower]) {
        return; // Bỏ qua tên riêng viết hoa giữa câu
      }
      if (baseTok.length < 2 && baseTok !== 'a' && baseTok !== 'i') return;
      result.push(useLemma ? lemmatizeWord(baseTok) : baseTok);
    });
  });
  return result;
}
function migrateVocabState(raw) {
  const base = { version: '2.0', lastUpdated: 0, words: {} };
  if (!raw || typeof raw !== 'object') return base;
  base.lastUpdated = Number(raw.lastUpdated || 0);
  const src = raw.words && typeof raw.words === 'object' ? raw.words : {};

  Object.keys(src).forEach(k => {
    const clean = k.toLowerCase().trim();
    if (!clean) return;
    const item = src[k];
    if (typeof item === 'string') {
      base.words[clean] = { bank: 'core', status: item === 'Known' ? 'Known' : 'New' };
    } else if (item && typeof item === 'object') {
      const bank = item.bank === 'ext' ? 'ext' : 'core';
      const status = item.status === 'Known' ? 'Known' : 'New';
      base.words[clean] = { bank, status };
    }
  });
  return base;
}

function loadVocabState() {
  try {
    const saved = localStorage.getItem(VOCAB_STORAGE_KEY);
    vocabState = saved ? migrateVocabState(JSON.parse(saved)) : migrateVocabState(null);
  } catch (e) {
    vocabState = migrateVocabState(null);
  }
}

function saveVocabState(skipPush = false) {
  vocabState.lastUpdated = Date.now();
  localStorage.setItem(VOCAB_STORAGE_KEY, JSON.stringify(vocabState));
  if (!skipPush && window.DriveSync) {
    window.DriveSync.scheduleAutoPush();
  }
}

function pushVocabUndo() {
  vocabUndoStack.push(JSON.stringify(vocabState));
  if (vocabUndoStack.length > 20) vocabUndoStack.shift();
  const btn = document.getElementById('btnVocabUndo');
  if (btn) btn.disabled = false;
}

function undoVocab() {
  if (vocabUndoStack.length === 0) return;
  vocabState = migrateVocabState(JSON.parse(vocabUndoStack.pop()));
  saveVocabState();
  const btn = document.getElementById('btnVocabUndo');
  if (btn) btn.disabled = vocabUndoStack.length === 0;
  renderVocabAll();
}

function getTodayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function exportVocabJSON() {
  const blob = new Blob([JSON.stringify(vocabState, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `English_Vocab_Tracker_V2_${getTodayISO()}.json`;
  a.click();
}

function importVocabJSON(ev) {
  const file = ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      pushVocabUndo();
      vocabState = migrateVocabState(JSON.parse(e.target.result));
      saveVocabState();
      renderVocabAll();
      alert('✅ Nhập dữ liệu từ vựng JSON thành công!');
    } catch (err) {
      alert('⚠️ File JSON không hợp lệ!');
    }
  };
  reader.readAsText(file);
  ev.target.value = '';
}

function clearVocabSafe() {
  const choice = prompt(
    'Chọn chế độ xóa an toàn:\n' +
    '• Gõ 1: Chỉ xóa từ ở Kho 2 (Mở rộng / Ignored)\n' +
    '• Gõ 2: Xóa TOÀN BỘ cả 2 kho về Template trắng\n' +
    '• Bấm Cancel để hủy'
  );
  if (choice !== '1' && choice !== '2') return;
  pushVocabUndo();
  if (choice === '1') {
    Object.keys(vocabState.words).forEach(w => {
      if (vocabState.words[w].bank === 'ext') delete vocabState.words[w];
    });
  } else {
    vocabState = migrateVocabState(null);
  }
  saveVocabState();
  renderVocabAll();
}
