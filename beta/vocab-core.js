/* ==========================================================================
   95/5 VOCAB TRACKER V5 - CORE ENGINE & LEMMATIZATION (SYNCED WITH V6 DB)
   - Matches 100% API expected by vocab-ui.js V5:
     getVocabState(), commitVocabState(st, label), createDefaultVocabState(),
     analyzeText(text, useLemma, coreFirst), lemmatizeWord(w),
     getUndoInfo(), undoVocab()
   - Synced directly with ep_master_db_v50 & EP_Core (Google Drive V6)
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'ep_master_db_v50';
  const MAX_UNDO = 25;
  const undoStack = [];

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

  function normalizeWordList(arr) {
    const out = [];
    const seen = new Set();
    (arr || []).forEach((item) => {
      const clean = String(item || '').trim().toLowerCase().replace(/[^a-z'-]/g, '');
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
      }
    });
    return out;
  }

  function createDefaultVocabState() {
    return {
      knownWords: [],
      ignoredWords: [],
      coreWords: []
    };
  }

  function readMasterDB() {
    if (window.EP_Core && typeof window.EP_Core.getMasterDB === 'function') {
      return window.EP_Core.getMasterDB();
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { version: 6, updatedAt: new Date().toISOString(), vocab: {} };
  }

  function writeMasterDB(db) {
    db.updatedAt = new Date().toISOString();
    if (window.EP_Core && typeof window.EP_Core.saveMasterDB === 'function') {
      window.EP_Core.saveMasterDB(db);
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (e) {}
  }

  function getVocabState() {
    const db = readMasterDB();
    const v = (db && db.vocab && typeof db.vocab === 'object') ? db.vocab : {};
    const knownWords = normalizeWordList(v.knownWords || v.known || []);
    const ignoredWords = normalizeWordList(v.ignoredWords || v.ignored || []);
    const coreWords = normalizeWordList(v.coreWords || v.oxford3000 || v.core3000 || []);
    return {
      knownWords,
      ignoredWords,
      coreWords
    };
  }

  function saveStateInternal(st) {
    const db = readMasterDB();
    if (!db.vocab || typeof db.vocab !== 'object') db.vocab = {};
    const knownWords = normalizeWordList(st.knownWords);
    const ignoredWords = normalizeWordList(st.ignoredWords);
    const coreWords = normalizeWordList(st.coreWords);

    db.vocab.knownWords = knownWords;
    db.vocab.ignoredWords = ignoredWords;
    db.vocab.coreWords = coreWords;
    db.vocab.known = knownWords;
    db.vocab.ignored = ignoredWords;
    db.vocab.oxford3000 = coreWords;
    db.vocab.core3000 = coreWords;

    writeMasterDB(db);
    window.dispatchEvent(new CustomEvent('ep-vocab-updated'));
  }

  function commitVocabState(nextState, label) {
    const prev = getVocabState();
    undoStack.push({
      label: label || 'Thay đổi kho từ',
      snapshot: JSON.stringify(prev)
    });
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    saveStateInternal(nextState);
  }

  function getUndoInfo() {
    if (!undoStack.length) {
      return { count: 0, label: '' };
    }
    const top = undoStack[undoStack.length - 1];
    return { count: undoStack.length, label: top.label };
  }

  function undoVocab() {
    if (!undoStack.length) return '';
    const item = undoStack.pop();
    const restored = JSON.parse(item.snapshot);
    saveStateInternal(restored);
    return item.label;
  }

  function expandContraction(token) {
    const t = String(token || '').toLowerCase().replace(/’/g, "'");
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

  function lemmatizeWord(word, knownSet, coreSet) {
    const w = String(word || '').trim().toLowerCase().replace(/[^a-z'-]/g, '');
    if (!w) return '';
    if (IRREGULAR_MAP[w]) return IRREGULAR_MAP[w];
    if (knownSet && knownSet.has(w)) return w;
    if (coreSet && coreSet.has(w)) return w;

    if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('ied') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('ves') && w.length > 4) return w.slice(0, -3) + 'f';
    if (w.endsWith('es') && w.length > 4 && /(ches|shes|sses|xes|zes|oes)$/.test(w)) {
      return w.slice(0, -2);
    }
    if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is') && w.length > 3) {
      const stem = w.slice(0, -1);
      if ((knownSet && knownSet.has(stem)) || (coreSet && coreSet.has(stem))) return stem;
      return stem;
    }
    if (w.endsWith('ing') && w.length > 5) {
      let stem = w.slice(0, -3);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2] && !/[lsz]$/.test(stem)) {
        stem = stem.slice(0, -1);
      }
      const withE = stem + 'e';
      if ((knownSet && knownSet.has(withE)) || (coreSet && coreSet.has(withE))) return withE;
      if ((knownSet && knownSet.has(stem)) || (coreSet && coreSet.has(stem))) return stem;
      return stem;
    }
    if (w.endsWith('ed') && w.length > 4) {
      let stem = w.slice(0, -2);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2] && !/[lsz]$/.test(stem)) {
        stem = stem.slice(0, -1);
      }
      const withE = stem + 'e';
      if ((knownSet && knownSet.has(withE)) || (coreSet && coreSet.has(withE))) return withE;
      if ((knownSet && knownSet.has(stem)) || (coreSet && coreSet.has(stem))) return stem;
      return stem;
    }
    return w;
  }

  function analyzeText(rawText, useLemma, coreFirst) {
    const st = getVocabState();
    const knownSet = new Set(st.knownWords);
    const ignoredSet = new Set(st.ignoredWords);
    const coreSet = new Set(st.coreWords);

    const text = String(rawText || '').replace(/[\r\n]+/g, ' ');
    const sentences = text.split(/[.!?]+/);
    const tokens = [];

    sentences.forEach((sentence) => {
      const matches = sentence.match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g) || [];
      matches.forEach((rawToken, idx) => {
        const isMidSentenceProperNoun = idx > 0 && /^[A-Z][a-z]+$/.test(rawToken);
        if (isMidSentenceProperNoun) return;
        const expanded = expandContraction(rawToken);
        expanded.forEach((part) => {
          const clean = part.replace(/[^a-z]/g, '');
          if (!clean) return;
          const finalWord = useLemma ? lemmatizeWord(clean, knownSet, coreSet) : clean;
          if (finalWord) tokens.push(finalWord);
        });
      });
    });

    const totalTokens = tokens.length;
    let knownTokens = 0;
    let ignoredTokens = 0;
    let unknownTokens = 0;
    const freqMap = new Map();

    tokens.forEach((w) => {
      if (knownSet.has(w)) {
        knownTokens++;
      } else if (ignoredSet.has(w)) {
        ignoredTokens++;
      } else {
        unknownTokens++;
        freqMap.set(w, (freqMap.get(w) || 0) + 1);
      }
    });

    const readinessPct = totalTokens > 0
      ? Number((((knownTokens + ignoredTokens) / totalTokens) * 100).toFixed(1))
      : 0;
    const knownPct = totalTokens > 0 ? Number(((knownTokens / totalTokens) * 100).toFixed(1)) : 0;
    const ignoredPct = totalTokens > 0 ? Number(((ignoredTokens / totalTokens) * 100).toFixed(1)) : 0;
    const unknownPct = totalTokens > 0 ? Number(((unknownTokens / totalTokens) * 100).toFixed(1)) : 0;

    const unknownList = Array.from(freqMap.entries()).map(([word, count]) => ({
      word,
      count,
      isCore: coreSet.has(word)
    }));

    unknownList.sort((a, b) => {
      if (coreFirst && a.isCore !== b.isCore) {
        return a.isCore ? -1 : 1;
      }
      if (b.count !== a.count) return b.count - a.count;
      return a.word.localeCompare(b.word);
    });

    return {
      totalTokens,
      knownTokens,
      ignoredTokens,
      unknownTokens,
      readinessPct,
      knownPct,
      ignoredPct,
      unknownPct,
      unknownList
    };
  }

  window.VocabCore = {
    createDefaultVocabState,
    getVocabState,
    commitVocabState,
    getUndoInfo,
    undoVocab,
    lemmatizeWord,
    analyzeText
  };
})();
