/* ==========================================================================
   95/5 VOCAB TRACKER V5 - CORE ENGINE (LEMMATIZATION, 95/5 SCORING, CRUD)
   - Clean blank default template + Auto-Migration
   - Lemmatization + Contraction expansion (isn't -> be + not)
   - Option 5A: Core-First Priority sorting for Oxford 3000 Core words
   - Readability Verdict (>=95% Good, 85-94% Moderate, <85% Heavy)
   - Audit Log Undo Stack (up to 25 steps) + Symmetric CRUD & Move
   ========================================================================== */

(function () {
  'use strict';

  const MAX_UNDO = 25;
  let undoStack = [];

  const IRREGULAR_VERBS = {
    am: 'be', is: 'be', are: 'be', was: 'be', were: 'be', been: 'be', being: 'be',
    have: 'have', has: 'have', had: 'have', having: 'have',
    do: 'do', does: 'do', did: 'do', done: 'do', doing: 'do',
    go: 'go', goes: 'go', went: 'go', gone: 'go', going: 'go',
    get: 'get', gets: 'get', got: 'get', gotten: 'get', getting: 'get',
    make: 'make', makes: 'make', made: 'make', making: 'make',
    take: 'take', takes: 'take', took: 'take', taken: 'take', taking: 'take',
    come: 'come', comes: 'come', came: 'come', coming: 'come',
    see: 'see', sees: 'see', saw: 'see', seen: 'see', seeing: 'see',
    know: 'know', knows: 'know', knew: 'know', known: 'know', knowing: 'know',
    think: 'think', thinks: 'think', thought: 'think', thinking: 'think',
    say: 'say', says: 'say', said: 'say', saying: 'say',
    tell: 'tell', tells: 'tell', told: 'tell', telling: 'tell',
    find: 'find', finds: 'find', found: 'find', finding: 'find',
    give: 'give', gives: 'give', gave: 'give', given: 'give', giving: 'give',
    feel: 'feel', feels: 'feel', felt: 'feel', feeling: 'feel',
    leave: 'leave', leaves: 'leave', left: 'leave', leaving: 'leave',
    put: 'put', puts: 'put', putting: 'put',
    keep: 'keep', keeps: 'keep', kept: 'keep', keeping: 'keep',
    begin: 'begin', begins: 'begin', began: 'begin', begun: 'begin',
    run: 'run', runs: 'run', ran: 'run', running: 'run',
    write: 'write', writes: 'write', wrote: 'write', written: 'write',
    speak: 'speak', speaks: 'speak', spoke: 'speak', spoken: 'speak',
    read: 'read', reads: 'read', reading: 'read',
    learn: 'learn', learns: 'learn', learned: 'learn', learnt: 'learn',
    understand: 'understand', understands: 'understand', understood: 'understand',
    children: 'child', men: 'man', women: 'woman', people: 'person', feet: 'foot', teeth: 'tooth'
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
    "i'm": ['i', 'be'],
    "you're": ['you', 'be'],
    "we're": ['we', 'be'],
    "they're": ['they', 'be'],
    "he's": ['he', 'be'],
    "she's": ['she', 'be'],
    "it's": ['it', 'be'],
    "i've": ['i', 'have'],
    "you've": ['you', 'have'],
    "we've": ['we', 'have'],
    "they've": ['they', 'have'],
    "i'll": ['i', 'will'],
    "you'll": ['you', 'will'],
    "he'll": ['he', 'will'],
    "she'll": ['she', 'will'],
    "we'll": ['we', 'will'],
    "they'll": ['they', 'will']
  };

  function createDefaultVocabState() {
    return {
      knownWords: [],
      ignoredWords: [],
      coreWords: []
    };
  }

  function normalizeWordList(arr) {
    if (!Array.isArray(arr)) return [];
    const seen = new Set();
    const out = [];
    arr.forEach((item) => {
      const w = (typeof item === 'string' ? item : (item && item.word ? item.word : '')).trim().toLowerCase();
      if (w && /^[a-z][a-z'-]*$/.test(w) && !seen.has(w)) {
        seen.add(w);
        out.push(w);
      }
    });
    return out;
  }

  function getVocabState() {
    const db = EP_Core.getMasterDB();
    if (!db.vocab || typeof db.vocab !== 'object') {
      db.vocab = createDefaultVocabState();
      EP_Core.saveMasterDB(db, true);
    }
    const st = db.vocab;
    st.knownWords = normalizeWordList(st.knownWords);
    st.ignoredWords = normalizeWordList(st.ignoredWords);
    st.coreWords = normalizeWordList(st.coreWords);
    return st;
  }

  function commitVocabState(nextState, actionLabel) {
    const db = EP_Core.getMasterDB();
    if (actionLabel) {
      undoStack.push({
        label: actionLabel,
        snapshot: JSON.stringify(db.vocab)
      });
      if (undoStack.length > MAX_UNDO) undoStack.shift();
    }
    nextState.knownWords = normalizeWordList(nextState.knownWords);
    nextState.ignoredWords = normalizeWordList(nextState.ignoredWords);
    nextState.coreWords = normalizeWordList(nextState.coreWords);
    db.vocab = nextState;
    EP_Core.saveMasterDB(db);
    window.dispatchEvent(new CustomEvent('ep-vocab-updated'));
  }

  function undoVocab() {
    if (!undoStack.length) return null;
    const entry = undoStack.pop();
    const db = EP_Core.getMasterDB();
    db.vocab = JSON.parse(entry.snapshot);
    EP_Core.saveMasterDB(db);
    window.dispatchEvent(new CustomEvent('ep-vocab-updated'));
    return entry.label;
  }

  function getUndoInfo() {
    return {
      count: undoStack.length,
      label: undoStack.length ? undoStack[undoStack.length - 1].label : ''
    };
  }

  function lemmatizeWord(raw) {
    const w = raw.toLowerCase().replace(/^'+|'+$/g, '');
    if (!w) return '';
    if (IRREGULAR_VERBS[w]) return IRREGULAR_VERBS[w];
    if (w.length <= 3) return w;
    if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('ied') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('ing') && w.length > 5) {
      const stem = w.slice(0, -3);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) return stem.slice(0, -1);
      return stem;
    }
    if (w.endsWith('ed') && w.length > 4) {
      const stem = w.slice(0, -2);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) return stem.slice(0, -1);
      return stem;
    }
    if (w.endsWith('es') && w.length > 4 && /(ches|shes|xes|zes|sses)$/.test(w)) {
      return w.slice(0, -2);
    }
    if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) {
      return w.slice(0, -1);
    }
    return w;
  }

  function tokenizeText(text, useLemma) {
    const clean = String(text || '').replace(/[\u2018\u2019]/g, "'");
    const rawTokens = clean.match(/[A-Za-z]+(?:'[A-Za-z]+)*/g) || [];
    const tokens = [];

    rawTokens.forEach((tok) => {
      const lower = tok.toLowerCase();
      if (useLemma && CONTRACTIONS[lower]) {
        CONTRACTIONS[lower].forEach((part) => tokens.push(part));
        return;
      }
      const stripped = lower.endsWith("'s") ? lower.slice(0, -2) : lower;
      if (!stripped || stripped.length < 1) return;
      tokens.push(useLemma ? lemmatizeWord(stripped) : stripped);
    });

    return tokens;
  }

  function analyzeText(text, useLemma, coreFirst) {
    const st = getVocabState();
    const knownSet = new Set(st.knownWords);
    const ignoredSet = new Set(st.ignoredWords);
    const coreSet = new Set(st.coreWords);

    const tokens = tokenizeText(text, useLemma);
    const totalTokens = tokens.length;

    let knownTokens = 0;
    let ignoredTokens = 0;
    let unknownTokens = 0;
    const unknownFreq = new Map();

    tokens.forEach((w) => {
      if (knownSet.has(w)) {
        knownTokens++;
      } else if (ignoredSet.has(w)) {
        ignoredTokens++;
      } else {
        unknownTokens++;
        unknownFreq.set(w, (unknownFreq.get(w) || 0) + 1);
      }
    });

    const knownPct = totalTokens > 0 ? Number(((knownTokens / totalTokens) * 100).toFixed(1)) : 0;
    const ignoredPct = totalTokens > 0 ? Number(((ignoredTokens / totalTokens) * 100).toFixed(1)) : 0;
    const unknownPct = totalTokens > 0 ? Math.max(0, Number((100 - knownPct - ignoredPct).toFixed(1))) : 0;
    const readinessPct = Number((knownPct + ignoredPct).toFixed(1));

    const unknownList = Array.from(unknownFreq.entries()).map(([word, count]) => ({
      word,
      count,
      isCore: coreSet.has(word)
    }));

    // Option 5A: Sort Oxford 3000 Core words first if enabled, then by frequency & alphabetical
    unknownList.sort((a, b) => {
      if (coreFirst && a.isCore !== b.isCore) return a.isCore ? -1 : 1;
      if (b.count !== a.count) return b.count - a.count;
      return a.word.localeCompare(b.word);
    });

    return {
      totalTokens,
      knownTokens,
      ignoredTokens,
      unknownTokens,
      knownPct,
      ignoredPct,
      unknownPct,
      readinessPct,
      unknownList
    };
  }

  window.VocabCore = {
    createDefaultVocabState,
    getVocabState,
    commitVocabState,
    undoVocab,
    getUndoInfo,
    lemmatizeWord,
    analyzeText
  };
})();
