/* ==========================================================================
   95/5 VOCAB TRACKER V5.2 - CORE ENGINE (LEMMATIZATION, FILE PARSER, BANKS)
   - Contraction splitting (isn't -> be + not, don't -> do + not, etc.)
   - Mid-sentence capitalized proper noun filtering
   - 3-way coverage calculation (Known + Ignored + Unknown = 100%)
   - Offline PDF (libs/pdf.min.js) & DOCX (libs/mammoth.browser.min.js) readers
   - Dual banks (Kho 1 Core & Kho 2 Extended/Ignored) + Auto-Migration + Undo
   ========================================================================== */

(function () {
  'use strict';

  const MAX_UNDO = 25;
  let undoStack = [];

  const IRREGULAR_MAP = {
    am: 'be', is: 'be', are: 'be', was: 'be', were: 'be', been: 'be', being: 'be',
    has: 'have', had: 'have', having: 'have',
    does: 'do', did: 'do', done: 'do', doing: 'do',
    goes: 'go', went: 'go', gone: 'go', going: 'go',
    comes: 'come', came: 'come', coming: 'come',
    makes: 'make', made: 'make', making: 'make',
    takes: 'take', took: 'take', taken: 'take', taking: 'take',
    sees: 'see', saw: 'see', seen: 'see', seeing: 'see',
    gets: 'get', got: 'get', gotten: 'get', getting: 'get',
    knows: 'know', knew: 'know', known: 'know', knowing: 'know',
    thinks: 'think', thought: 'think', thinking: 'think',
    gives: 'give', gave: 'give', given: 'give', giving: 'give',
    finds: 'find', found: 'find', finding: 'find',
    tells: 'tell', told: 'tell', telling: 'tell',
    says: 'say', said: 'say', saying: 'say',
    children: 'child', men: 'man', women: 'woman', people: 'person',
    feet: 'foot', teeth: 'tooth', mice: 'mouse', better: 'good', best: 'good',
    worse: 'bad', worst: 'bad'
  };

  const CONTRACTIONS = {
    "isn't": ['be', 'not'],
    "aren't": ['be', 'not'],
    "wasn't": ['be', 'not'],
    "weren't": ['be', 'not'],
    "don't": ['do', 'not'],
    "doesn't": ['do', 'not'],
    "didn't": ['do', 'not'],
    "haven't": ['have', 'not'],
    "hasn't": ['have', 'not'],
    "hadn't": ['have', 'not'],
    "won't": ['will', 'not'],
    "wouldn't": ['would', 'not'],
    "can't": ['can', 'not'],
    "cannot": ['can', 'not'],
    "couldn't": ['could', 'not'],
    "shouldn't": ['should', 'not'],
    "mustn't": ['must', 'not'],
    "i'm": ['i', 'be'],
    "you're": ['you', 'be'],
    "we're": ['we', 'be'],
    "they're": ['they', 'be'],
    "he's": ['he', 'be'],
    "she's": ['she', 'be'],
    "it's": ['it', 'be'],
    "that's": ['that', 'be'],
    "there's": ['there', 'be'],
    "i've": ['i', 'have'],
    "you've": ['you', 'have'],
    "we've": ['we', 'have'],
    "they've": ['they', 'have'],
    "i'll": ['i', 'will'],
    "you'll": ['you', 'will'],
    "he'll": ['he', 'will'],
    "she'll": ['she', 'will'],
    "we'll": ['we', 'will'],
    "they'll": ['they', 'will'],
    "i'd": ['i', 'would'],
    "you'd": ['you', 'would'],
    "he'd": ['he', 'would'],
    "she'd": ['she', 'would'],
    "we'd": ['we', 'would'],
    "they'd": ['they', 'would']
  };

  function createDefaultVocabState() {
    return {
      coreWords: [],
      extendedWords: [],
      knownWords: [],
      ignoredWords: []
    };
  }

  function rebuildLegacyArrays(st) {
    const knownSet = new Set();
    const ignoredSet = new Set();
    (st.coreWords || []).forEach((item) => {
      if (item.status === 'ignored') ignoredSet.add(item.word);
      else knownSet.add(item.word);
    });
    (st.extendedWords || []).forEach((item) => {
      if (item.status === 'ignored') ignoredSet.add(item.word);
      else knownSet.add(item.word);
    });
    st.knownWords = Array.from(knownSet).sort();
    st.ignoredWords = Array.from(ignoredSet).sort();
  }

  function getVocabState() {
    const db = EP_Core.getMasterDB();
    if (!db.vocab || typeof db.vocab !== 'object') {
      db.vocab = createDefaultVocabState();
      EP_Core.saveMasterDB(db, true);
    }
    const st = db.vocab;
    if (!Array.isArray(st.coreWords)) st.coreWords = [];
    if (!Array.isArray(st.extendedWords)) st.extendedWords = [];

    if (st.coreWords.length === 0 && st.extendedWords.length === 0) {
      if (Array.isArray(st.knownWords) && st.knownWords.length > 0) {
        st.coreWords = st.knownWords.map((w) => ({
          word: String(w).toLowerCase(),
          status: 'known',
          addedAt: EP_Core.todayISO()
        }));
      }
      if (Array.isArray(st.ignoredWords) && st.ignoredWords.length > 0) {
        st.extendedWords = st.ignoredWords.map((w) => ({
          word: String(w).toLowerCase(),
          status: 'ignored',
          addedAt: EP_Core.todayISO()
        }));
      }
    }

    rebuildLegacyArrays(st);
    return st;
  }

  function commitVocabState(nextState, actionLabel) {
    rebuildLegacyArrays(nextState);
    const db = EP_Core.getMasterDB();
    if (actionLabel) {
      undoStack.push({
        label: actionLabel,
        snapshot: JSON.stringify(db.vocab)
      });
      if (undoStack.length > MAX_UNDO) undoStack.shift();
    }
    db.vocab = nextState;
    EP_Core.saveMasterDB(db);
    window.dispatchEvent(new CustomEvent('ep-vocab-updated'));
  }

  function undoVocabAction() {
    if (!undoStack.length) return false;
    const entry = undoStack.pop();
    const db = EP_Core.getMasterDB();
    db.vocab = JSON.parse(entry.snapshot);
    EP_Core.saveMasterDB(db);
    window.dispatchEvent(new CustomEvent('ep-vocab-updated'));
    EP_Core.showToast(`↩️ Đã hoàn tác: ${entry.label}`);
    return true;
  }

  function getUndoInfo() {
    if (!undoStack.length) return null;
    return undoStack[undoStack.length - 1];
  }

  /* ========================================================================
     2. LEMMATIZER & TEXT TOKENIZER
     ======================================================================== */
  function lemmatizeSingleWord(rawLower) {
    const w = rawLower.replace(/^'+|'+$/g, '');
    if (!w) return '';
    if (IRREGULAR_MAP[w]) return IRREGULAR_MAP[w];
    if (w.length <= 3) return w;

    if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('ied') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('es') && (w.endsWith('ches') || w.endsWith('shes') || w.endsWith('sses') || w.endsWith('xes') || w.endsWith('zes'))) {
      return w.slice(0, -2);
    }
    if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is') && w.length > 3) {
      return w.slice(0, -1);
    }
    if (w.endsWith('ing') && w.length > 5) {
      let stem = w.slice(0, -3);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2] && !['l', 's', 'z'].includes(stem[stem.length - 1])) {
        stem = stem.slice(0, -1);
      }
      return stem;
    }
    if (w.endsWith('ed') && w.length > 4) {
      let stem = w.slice(0, -2);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2] && !['l', 's', 'z'].includes(stem[stem.length - 1])) {
        stem = stem.slice(0, -1);
      }
      return stem;
    }
    return w;
  }

  function extractTokens(rawText, useLemma) {
    if (!rawText || typeof rawText !== 'string') return [];
    const normalized = rawText.replace(/[’‘]/g, "'");
    const sentences = normalized.split(/[.!?\n\r]+/);
    const tokens = [];

    sentences.forEach((sentence) => {
      const words = sentence.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g);
      if (!words) return;

      words.forEach((tok, idx) => {
        // Filter mid-sentence capitalized proper nouns (unless all-caps acronym like IT/PDF)
        const isCap = /^[A-Z][a-z]+$/.test(tok);
        if (idx > 0 && isCap && tok !== 'I') {
          return;
        }

        const lower = tok.toLowerCase();
        if (useLemma && CONTRACTIONS[lower]) {
          CONTRACTIONS[lower].forEach((part) => tokens.push(part));
          return;
        }

        const cleaned = lower.replace(/'s$/, '');
        if (!cleaned) return;
        tokens.push(useLemma ? lemmatizeSingleWord(cleaned) : cleaned);
      });
    });

    return tokens.filter(Boolean);
  }

  function analyzeText95_5(rawText, useLemma) {
    const st = getVocabState();
    const knownSet = new Set(st.knownWords);
    const ignoredSet = new Set(st.ignoredWords);

    const tokens = extractTokens(rawText, useLemma);
    const totalTokens = tokens.length;

    let knownCount = 0;
    let ignoredCount = 0;
    let unknownCount = 0;
    const unknownFreq = new Map();

    tokens.forEach((w) => {
      if (knownSet.has(w)) {
        knownCount++;
      } else if (ignoredSet.has(w)) {
        ignoredCount++;
      } else {
        unknownCount++;
        unknownFreq.set(w, (unknownFreq.get(w) || 0) + 1);
      }
    });

    const knownPct = totalTokens ? (knownCount / totalTokens) * 100 : 0;
    const ignoredPct = totalTokens ? (ignoredCount / totalTokens) * 100 : 0;
    const unknownPct = totalTokens ? Math.max(0, 100 - knownPct - ignoredPct) : 0;
    const readinessPct = knownPct + ignoredPct;

    const unknownList = Array.from(unknownFreq.entries())
      .map(([word, freq]) => ({ word, freq }))
      .sort((a, b) => a.word.localeCompare(b.word));

    return {
      totalTokens,
      knownCount,
      ignoredCount,
      unknownCount,
      knownPct,
      ignoredPct,
      unknownPct,
      readinessPct,
      unknownList
    };
  }

  /* ========================================================================
     3. BANK OPERATIONS (SINGLE & BATCH COMMIT)
     ======================================================================== */
  function upsertWordIntoBank(word, bankName, status) {
    const clean = String(word || '').trim().toLowerCase();
    if (!clean) return;
    const st = getVocabState();
    batchUpsertWords([{ word: clean, bank: bankName, status }], false);
  }

  function batchUpsertWords(entries, showNotification) {
    if (!Array.isArray(entries) || entries.length === 0) return 0;
    const st = getVocabState();
    const today = EP_Core.todayISO();
    let count = 0;

    entries.forEach((entry) => {
      const clean = String(entry.word || '').trim().toLowerCase();
      if (!clean) return;
      const targetArr = entry.bank === 'extended' ? st.extendedWords : st.coreWords;
      const otherArr = entry.bank === 'extended' ? st.coreWords : st.extendedWords;

      const idxOther = otherArr.findIndex((x) => x.word === clean);
      if (idxOther !== -1) otherArr.splice(idxOther, 1);

      const idxTarget = targetArr.findIndex((x) => x.word === clean);
      if (idxTarget !== -1) {
        targetArr[idxTarget].status = entry.status;
        targetArr[idxTarget].addedAt = today;
      } else {
        targetArr.push({ word: clean, status: entry.status, addedAt: today });
      }
      count++;
    });

    if (count > 0) {
      st.coreWords.sort((a, b) => a.word.localeCompare(b.word));
      st.extendedWords.sort((a, b) => a.word.localeCompare(b.word));
      commitVocabState(st, `Lưu hàng loạt ${count} từ vào kho`);
      if (showNotification) {
        EP_Core.showToast(`💾 Đã lưu ${count} từ vào kho thành công!`);
      }
    }
    return count;
  }

  function removeWordFromBank(word, bankName) {
    const clean = String(word || '').trim().toLowerCase();
    const st = getVocabState();
    if (bankName === 'extended') {
      st.extendedWords = st.extendedWords.filter((x) => x.word !== clean);
    } else {
      st.coreWords = st.coreWords.filter((x) => x.word !== clean);
    }
    commitVocabState(st, `Xóa từ "${clean}" khỏi kho`);
  }

  function toggleWordStatusInBank(word, bankName) {
    const clean = String(word || '').trim().toLowerCase();
    const st = getVocabState();
    const arr = bankName === 'extended' ? st.extendedWords : st.coreWords;
    const item = arr.find((x) => x.word === clean);
    if (!item) return;
    item.status = item.status === 'known' ? 'ignored' : 'known';
    commitVocabState(st, `Đổi trạng thái từ "${clean}"`);
  }

  /* ========================================================================
     4. OFFLINE DOCUMENT READER (.TXT / .PDF / .DOCX)
     ======================================================================== */
  async function extractTextFromFile(file) {
    if (!file) return '';
    const name = file.name.toLowerCase();

    if (name.endsWith('.txt')) {
      return await file.text();
    }

    if (name.endsWith('.docx')) {
      if (!window.mammoth) {
        throw new Error('Không tìm thấy thư viện libs/mammoth.browser.min.js.');
      }
      const arrayBuffer = await file.arrayBuffer();
      const result = await window.mammoth.extractRawText({ arrayBuffer });
      return result.value || '';
    }

    if (name.endsWith('.pdf')) {
      if (!window.pdfjsLib) {
        throw new Error('Không tìm thấy thư viện libs/pdf.min.js.');
      }
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'libs/pdf.worker.min.js';
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const strings = content.items.map((it) => it.str);
        fullText += strings.join(' ') + '\n';
      }
      return fullText;
    }

    throw new Error('Định dạng tệp chưa được hỗ trợ. Hãy chọn .txt, .pdf hoặc .docx.');
  }

  window.EP_VocabCore = {
    getVocabState,
    commitVocabState,
    undoVocabAction,
    getUndoInfo,
    extractTokens,
    analyzeText95_5,
    upsertWordIntoBank,
    batchUpsertWords,
    removeWordFromBank,
    toggleWordStatusInBank,
    extractTextFromFile
  };
})();
