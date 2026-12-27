/* vocab-core.js - 95/5 Vocab Tracker V5 Core (Synced with V6 Master DB) */
(function () {
  const MAX_UNDO = 25;
  const undoStack = [];
  const STORAGE_KEY = 'ep_master_db_v50';

  const IRREGULAR_MAP = {
    was: 'be', were: 'be', been: 'be', being: 'be', am: 'be', is: 'be', are: 'be',
    had: 'have', has: 'have', having: 'have',
    did: 'do', does: 'do', doing: 'do', done: 'do',
    went: 'go', goes: 'go', going: 'go', gone: 'go',
    said: 'say', says: 'say', saying: 'say',
    made: 'make', makes: 'make', making: 'make',
    got: 'get', gotten: 'get', gets: 'get', getting: 'get',
    knew: 'know', known: 'know', knows: 'know', knowing: 'know',
    thought: 'think', thinks: 'think', thinking: 'think',
    took: 'take', taken: 'take', takes: 'take', taking: 'take',
    saw: 'see', seen: 'see', sees: 'see', seeing: 'see',
    came: 'come', comes: 'come', coming: 'come',
    wanted: 'want', wants: 'want', wanting: 'want',
    looked: 'look', looks: 'look', looking: 'look',
    used: 'use', uses: 'use', using: 'use',
    found: 'find', finds: 'find', finding: 'find',
    gave: 'give', given: 'give', gives: 'give', giving: 'give',
    told: 'tell', tells: 'tell', telling: 'tell',
    worked: 'work', works: 'work', working: 'work',
    called: 'call', calls: 'call', calling: 'call',
    tried: 'try', tries: 'try', trying: 'try',
    asked: 'ask', asks: 'ask', asking: 'ask',
    needed: 'need', needs: 'need', needing: 'need',
    felt: 'feel', feels: 'feel', feeling: 'feel',
    became: 'become', becomes: 'become', becoming: 'become',
    left: 'leave', leaves: 'leave', leaving: 'leave',
    put: 'put', puts: 'put', putting: 'put',
    meant: 'mean', means: 'mean', meaning: 'mean',
    kept: 'keep', keeps: 'keep', keeping: 'keep',
    let: 'let', lets: 'let', letting: 'let',
    began: 'begin', begun: 'begin', begins: 'begin', beginning: 'begin',
    seemed: 'seem', seems: 'seem', seeming: 'seem',
    helped: 'help', helps: 'help', helping: 'help',
    talked: 'talk', talks: 'talk', talking: 'talk',
    turned: 'turn', turns: 'turn', turning: 'turn',
    started: 'start', starts: 'start', starting: 'start',
    showed: 'show', shown: 'show', shows: 'show', showing: 'show',
    heard: 'hear', hears: 'hear', hearing: 'hear',
    played: 'play', plays: 'play', playing: 'play',
    ran: 'run', runs: 'run', running: 'run',
    moved: 'move', moves: 'move', moving: 'move',
    liked: 'like', likes: 'like', liking: 'like',
    lived: 'live', lives: 'live', living: 'live',
    believed: 'believe', believes: 'believe', believing: 'believe',
    held: 'hold', holds: 'hold', holding: 'hold',
    brought: 'bring', brings: 'bring', bringing: 'bring',
    happened: 'happen', happens: 'happen', happening: 'happen',
    wrote: 'write', written: 'write', writes: 'write', writing: 'write',
    sat: 'sit', sits: 'sit', sitting: 'sit',
    stood: 'stand', stands: 'stand', standing: 'stand',
    lost: 'lose', loses: 'lose', losing: 'lose',
    paid: 'pay', pays: 'pay', paying: 'pay',
    met: 'meet', meets: 'meet', meeting: 'meet',
    included: 'include', includes: 'include', including: 'include',
    continued: 'continue', continues: 'continue', continuing: 'continue',
    set: 'set', sets: 'set', setting: 'set',
    learned: 'learn', learnt: 'learn', learns: 'learn', learning: 'learn',
    changed: 'change', changes: 'change', changing: 'change',
    led: 'lead', leads: 'lead', leading: 'lead',
    understood: 'understand', understands: 'understand', understanding: 'understand',
    watched: 'watch', watches: 'watch', watching: 'watch',
    followed: 'follow', follows: 'follow', following: 'follow',
    stopped: 'stop', stops: 'stop', stopping: 'stop',
    created: 'create', creates: 'create', creating: 'create',
    spoke: 'speak', spoken: 'speak', speaks: 'speak', speaking: 'speak',
    read: 'read', reads: 'read', reading: 'read',
    allowed: 'allow', allows: 'allow', allowing: 'allow',
    added: 'add', adds: 'add', adding: 'add',
    spent: 'spend', spends: 'spend', spending: 'spend',
    grew: 'grow', grown: 'grow', grows: 'grow', growing: 'grow',
    opened: 'open', opens: 'open', opening: 'open',
    walked: 'walk', walks: 'walk', walking: 'walk',
    won: 'win', wins: 'win', winning: 'win',
    offered: 'offer', offers: 'offer', offering: 'offer',
    remembered: 'remember', remembers: 'remember', remembering: 'remember',
    loved: 'love', loves: 'love', loving: 'love',
    considered: 'consider', considers: 'consider', considering: 'consider',
    appeared: 'appear', appears: 'appear', appearing: 'appear',
    bought: 'buy', buys: 'buy', buying: 'buy',
    waited: 'wait', waits: 'wait', waiting: 'wait',
    served: 'serve', serves: 'serve', serving: 'serve',
    died: 'die', dies: 'die', dying: 'die',
    sent: 'send', sends: 'send', sending: 'send',
    expected: 'expect', expects: 'expect', expecting: 'expect',
    built: 'build', builds: 'build', building: 'build',
    stayed: 'stay', stays: 'stay', staying: 'stay',
    fell: 'fall', fallen: 'fall', falls: 'fall', falling: 'fall',
    cut: 'cut', cuts: 'cut', cutting: 'cut',
    reached: 'reach', reaches: 'reach', reaching: 'reach',
    killed: 'kill', kills: 'kill', killing: 'kill',
    remained: 'remain', remains: 'remain', remaining: 'remain',
    men: 'man', women: 'woman', children: 'child', feet: 'foot', teeth: 'tooth',
    mice: 'mouse', people: 'person', better: 'good', best: 'good', worse: 'bad', worst: 'bad'
  };

  function getMasterDB() {
    if (window.EP_Core && typeof window.EP_Core.getMasterDB === 'function') {
      return window.EP_Core.getMasterDB();
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { version: 6, updatedAt: new Date().toISOString(), vocab: {} };
  }

  function saveMasterDB(db) {
    db.updatedAt = new Date().toISOString();
    if (window.EP_Core && typeof window.EP_Core.saveMasterDB === 'function') {
      window.EP_Core.saveMasterDB(db);
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (e) {}
  }

  function ensureVocabDB() {
    const db = getMasterDB();
    if (!db.vocab || typeof db.vocab !== 'object') db.vocab = {};
    if (!Array.isArray(db.vocab.knownWords)) {
      db.vocab.knownWords = Array.isArray(db.vocab.known) ? db.vocab.known : [];
    }
    if (!Array.isArray(db.vocab.ignoredWords)) {
      db.vocab.ignoredWords = Array.isArray(db.vocab.ignored) ? db.vocab.ignored : [];
    }
    if (!Array.isArray(db.vocab.oxford3000)) {
      db.vocab.oxford3000 = Array.isArray(db.vocab.core3000) ? db.vocab.core3000 : [];
    }
    if (typeof db.vocab.useLemma !== 'boolean') db.vocab.useLemma = true;
    if (typeof db.vocab.prioritizeOxford !== 'boolean') db.vocab.prioritizeOxford = true;
    return db;
  }

  function normalizeList(arr) {
    const out = [];
    const seen = new Set();
    (arr || []).forEach(w => {
      const clean = String(w || '').trim().toLowerCase().replace(/[^a-z'-]/g, '');
      if (clean && clean.length >= 1 && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
      }
    });
    return out;
  }

  function saveVocabState(vocabObj) {
    const db = ensureVocabDB();
    db.vocab.knownWords = normalizeList(vocabObj.knownWords);
    db.vocab.ignoredWords = normalizeList(vocabObj.ignoredWords);
    db.vocab.oxford3000 = normalizeList(vocabObj.oxford3000);
    db.vocab.known = db.vocab.knownWords;
    db.vocab.ignored = db.vocab.ignoredWords;
    db.vocab.core3000 = db.vocab.oxford3000;
    db.vocab.useLemma = !!vocabObj.useLemma;
    db.vocab.prioritizeOxford = !!vocabObj.prioritizeOxford;
    saveMasterDB(db);
  }

  function pushUndoSnapshot() {
    const db = ensureVocabDB();
    undoStack.push(JSON.stringify({
      knownWords: db.vocab.knownWords,
      ignoredWords: db.vocab.ignoredWords,
      oxford3000: db.vocab.oxford3000
    }));
    if (undoStack.length > MAX_UNDO) undoStack.shift();
  }

  function undo() {
    if (!undoStack.length) return false;
    const prev = JSON.parse(undoStack.pop());
    const db = ensureVocabDB();
    db.vocab.knownWords = prev.knownWords || [];
    db.vocab.ignoredWords = prev.ignoredWords || [];
    db.vocab.oxford3000 = prev.oxford3000 || [];
    saveVocabState(db.vocab);
    return true;
  }

  function getUndoCount() {
    return undoStack.length;
  }

  function expandContraction(token) {
    const t = token.toLowerCase().replace(/’/g, "'");
    if (t === "won't") return ['will', 'not'];
    if (t === "can't" || t === 'cannot') return ['can', 'not'];
    if (t === "shan't") return ['shall', 'not'];
    if (t === "ain't") return ['be', 'not'];
    if (t.endsWith("n't") && t.length > 3) {
      const base = t.slice(0, -3);
      return [IRREGULAR_MAP[base] || base, 'not'];
    }
    if (t.endsWith("'re") && t.length > 3) return [t.slice(0, -3), 'be'];
    if (t.endsWith("'ve") && t.length > 3) return [t.slice(0, -3), 'have'];
    if (t.endsWith("'ll") && t.length > 3) return [t.slice(0, -3), 'will'];
    if (t.endsWith("'m") && t.length > 2) return [t.slice(0, -2), 'be'];
    if (t.endsWith("'d") && t.length > 2) return [t.slice(0, -2), 'would'];
    if (t.endsWith("'s") && t.length > 2) return [t.slice(0, -2)];
    return [t.replace(/^'+|'+$/g, '')];
  }

  function lemmatizeWord(word, knownSet, oxfordSet) {
    const w = word.toLowerCase();
    if (!w) return '';
    if (IRREGULAR_MAP[w]) return IRREGULAR_MAP[w];
    if (knownSet && knownSet.has(w)) return w;
    if (oxfordSet && oxfordSet.has(w)) return w;

    if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('ied') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('ves') && w.length > 4) return w.slice(0, -3) + 'f';
    if (w.endsWith('es') && w.length > 4 && /(ches|shes|sses|xes|zes|oes)$/.test(w)) {
      return w.slice(0, -2);
    }
    if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is') && w.length > 3) {
      const stem = w.slice(0, -1);
      if ((knownSet && knownSet.has(stem)) || (oxfordSet && oxfordSet.has(stem))) return stem;
      return stem;
    }
    if (w.endsWith('ing') && w.length > 5) {
      let stem = w.slice(0, -3);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2] && !/[lsz]$/.test(stem)) {
        stem = stem.slice(0, -1);
      }
      const withE = stem + 'e';
      if ((knownSet && knownSet.has(withE)) || (oxfordSet && oxfordSet.has(withE))) return withE;
      if ((knownSet && knownSet.has(stem)) || (oxfordSet && oxfordSet.has(stem))) return stem;
      return stem;
    }
    if (w.endsWith('ed') && w.length > 4) {
      let stem = w.slice(0, -2);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2] && !/[lsz]$/.test(stem)) {
        stem = stem.slice(0, -1);
      }
      const withE = stem + 'e';
      if ((knownSet && knownSet.has(withE)) || (oxfordSet && oxfordSet.has(withE))) return withE;
      if ((knownSet && knownSet.has(stem)) || (oxfordSet && oxfordSet.has(stem))) return stem;
      return stem;
    }
    return w;
  }

  function analyzeText(rawText, options) {
    const db = ensureVocabDB();
    const useLemma = options && typeof options.useLemma === 'boolean' ? options.useLemma : db.vocab.useLemma;
    const prioritizeOxford = options && typeof options.prioritizeOxford === 'boolean' ? options.prioritizeOxford : db.vocab.prioritizeOxford;

    const knownSet = new Set(db.vocab.knownWords);
    const ignoredSet = new Set(db.vocab.ignoredWords);
    const oxfordSet = new Set(db.vocab.oxford3000);

    const text = String(rawText || '').replace(/[\r\n]+/g, ' ');
    const sentences = text.split(/[.!?]+/);
    const tokens = [];

    sentences.forEach(sentence => {
      const matches = sentence.match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g) || [];
      matches.forEach((rawToken, idx) => {
        const isMidSentenceProperNoun = idx > 0 && /^[A-Z][a-z]+$/.test(rawToken);
        if (isMidSentenceProperNoun) return;
        const expanded = expandContraction(rawToken);
        expanded.forEach(part => {
          const clean = part.replace(/[^a-z]/g, '');
          if (!clean) return;
          const finalWord = useLemma ? lemmatizeWord(clean, knownSet, oxfordSet) : clean;
          if (finalWord) tokens.push(finalWord);
        });
      });
    });

    const totalTokens = tokens.length;
    let knownTokens = 0;
    let ignoredTokens = 0;
    let unknownTokens = 0;
    const freqMap = new Map();

    tokens.forEach(w => {
      if (knownSet.has(w)) {
        knownTokens++;
      } else if (ignoredSet.has(w)) {
        ignoredTokens++;
      } else {
        unknownTokens++;
        freqMap.set(w, (freqMap.get(w) || 0) + 1);
      }
    });

    const coveragePercent = totalTokens > 0
      ? Number((((knownTokens + ignoredTokens) / totalTokens) * 100).toFixed(1))
      : 0;
    const knownPercent = totalTokens > 0 ? Number(((knownTokens / totalTokens) * 100).toFixed(1)) : 0;
    const ignoredPercent = totalTokens > 0 ? Number(((ignoredTokens / totalTokens) * 100).toFixed(1)) : 0;
    const unknownPercent = totalTokens > 0 ? Number(((unknownTokens / totalTokens) * 100).toFixed(1)) : 0;

    const unknownList = Array.from(freqMap.entries()).map(([word, count]) => ({
      word,
      count,
      isOxford: oxfordSet.has(word)
    }));

    unknownList.sort((a, b) => {
      if (prioritizeOxford && a.isOxford !== b.isOxford) {
        return a.isOxford ? -1 : 1;
      }
      if (b.count !== a.count) return b.count - a.count;
      return a.word.localeCompare(b.word);
    });

    return {
      totalTokens,
      knownTokens,
      ignoredTokens,
      unknownTokens,
      coveragePercent,
      knownPercent,
      ignoredPercent,
      unknownPercent,
      unknownList
    };
  }

  function parseBulkWords(rawInput) {
    const items = String(rawInput || '')
      .split(/[\s,;|\r\n]+/)
      .map(s => s.trim().toLowerCase().replace(/[^a-z'-]/g, ''))
      .filter(s => s && s.length >= 1);
    return Array.from(new Set(items));
  }

  function addWordsToWarehouse(target, words) {
    const cleanWords = normalizeList(words);
    if (!cleanWords.length) return 0;
    pushUndoSnapshot();
    const db = ensureVocabDB();
    const knownSet = new Set(db.vocab.knownWords);
    const ignoredSet = new Set(db.vocab.ignoredWords);
    const oxfordSet = new Set(db.vocab.oxford3000);

    let added = 0;
    cleanWords.forEach(w => {
      if (target === 'known') {
        if (!knownSet.has(w)) added++;
        knownSet.add(w);
        ignoredSet.delete(w);
      } else if (target === 'ignored') {
        if (!ignoredSet.has(w)) added++;
        ignoredSet.add(w);
        knownSet.delete(w);
      } else if (target === 'oxford') {
        if (!oxfordSet.has(w)) added++;
        oxfordSet.add(w);
      }
    });

    db.vocab.knownWords = Array.from(knownSet);
    db.vocab.ignoredWords = Array.from(ignoredSet);
    db.vocab.oxford3000 = Array.from(oxfordSet);
    saveVocabState(db.vocab);
    return added;
  }

  function moveWord(word, fromTarget, toTarget) {
    const w = String(word || '').trim().toLowerCase();
    if (!w || fromTarget === toTarget) return;
    pushUndoSnapshot();
    const db = ensureVocabDB();
    if (fromTarget === 'known') db.vocab.knownWords = db.vocab.knownWords.filter(x => x !== w);
    if (fromTarget === 'ignored') db.vocab.ignoredWords = db.vocab.ignoredWords.filter(x => x !== w);
    if (fromTarget === 'oxford') db.vocab.oxford3000 = db.vocab.oxford3000.filter(x => x !== w);

    if (toTarget === 'known' && !db.vocab.knownWords.includes(w)) db.vocab.knownWords.unshift(w);
    if (toTarget === 'ignored' && !db.vocab.ignoredWords.includes(w)) db.vocab.ignoredWords.unshift(w);
    if (toTarget === 'oxford' && !db.vocab.oxford3000.includes(w)) db.vocab.oxford3000.unshift(w);
    saveVocabState(db.vocab);
  }

  function editWord(target, oldWord, newWord) {
    const o = String(oldWord || '').trim().toLowerCase();
    const n = String(newWord || '').trim().toLowerCase().replace(/[^a-z'-]/g, '');
    if (!o || !n || o === n) return false;
    pushUndoSnapshot();
    const db = ensureVocabDB();
    const key = target === 'known' ? 'knownWords' : (target === 'ignored' ? 'ignoredWords' : 'oxford3000');
    db.vocab[key] = db.vocab[key].map(x => (x === o ? n : x));
    saveVocabState(db.vocab);
    return true;
  }

  function removeWord(target, word) {
    const w = String(word || '').trim().toLowerCase();
    if (!w) return;
    pushUndoSnapshot();
    const db = ensureVocabDB();
    if (target === 'known') db.vocab.knownWords = db.vocab.knownWords.filter(x => x !== w);
    if (target === 'ignored') db.vocab.ignoredWords = db.vocab.ignoredWords.filter(x => x !== w);
    if (target === 'oxford') db.vocab.oxford3000 = db.vocab.oxford3000.filter(x => x !== w);
    saveVocabState(db.vocab);
  }

  function clearAllVocab() {
    pushUndoSnapshot();
    const db = ensureVocabDB();
    db.vocab.knownWords = [];
    db.vocab.ignoredWords = [];
    db.vocab.oxford3000 = [];
    saveVocabState(db.vocab);
  }

  window.VocabCore = {
    ensureVocabDB,
    saveVocabState,
    analyzeText,
    parseBulkWords,
    addWordsToWarehouse,
    moveWord,
    editWord,
    removeWord,
    clearAllVocab,
    undo,
    getUndoCount
  };
})();
