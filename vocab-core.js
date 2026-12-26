/* ==========================================================================
   ENGLISH PROGRAM V5.3 — 95/5 VOCAB TRACKER CORE ENGINE (vocab-core.js)
   - Contraction expansion (isn't -> be + not, I'm -> i + be)
   - Smart Lemmatization + Mid-sentence Proper Noun Filter
   - Local TXT / PDF (libs/pdf.min.js) / DOCX (libs/mammoth.browser.min.js) Reader
   - 3-Way Coverage Math (Known % + New % + Ignored % = 100%)
   - Undo Stack & Starter A1-A2 Core Wordlist
   ========================================================================== */

(function () {
  'use strict';

  const IRREGULAR_VERBS = {
    am: 'be', is: 'be', are: 'be', was: 'be', were: 'be', been: 'be', being: 'be',
    has: 'have', had: 'have', having: 'have',
    does: 'do', did: 'do', done: 'do', doing: 'do',
    went: 'go', gone: 'go', goes: 'go', going: 'go',
    came: 'come', comes: 'come', coming: 'come',
    saw: 'see', seen: 'see', sees: 'see', seeing: 'see',
    took: 'take', taken: 'take', takes: 'take', taking: 'take',
    made: 'make', makes: 'make', making: 'make',
    got: 'get', gotten: 'get', gets: 'get', getting: 'get',
    knew: 'know', known: 'know', knows: 'know', knowing: 'know',
    thought: 'think', thinks: 'think', thinking: 'think',
    told: 'tell', tells: 'tell', telling: 'tell',
    found: 'find', finds: 'find', finding: 'find',
    gave: 'give', given: 'give', gives: 'give', giving: 'give',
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
    showed: 'show', shown: 'show', shows: 'show', showing: 'show',
    heard: 'hear', hears: 'hear', hearing: 'hear',
    played: 'play', plays: 'play', playing: 'play',
    ran: 'run', runs: 'run', running: 'run',
    moved: 'move', moves: 'move', moving: 'move',
    lived: 'live', lives: 'live', living: 'live',
    believed: 'believe', believes: 'believe', believing: 'believe',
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
    spent: 'spend', spends: 'spend', spending: 'spend',
    grew: 'grow', grown: 'grow', grows: 'grow', growing: 'grow',
    opened: 'open', opens: 'open', opening: 'open',
    walked: 'walk', walks: 'walk', walking: 'walk',
    won: 'win', wins: 'win', winning: 'win',
    taught: 'teach', teaches: 'teach', teaching: 'teach',
    offered: 'offer', offers: 'offer', offering: 'offer',
    remembered: 'remember', remembers: 'remember', remembering: 'remember',
    considered: 'consider', considers: 'consider', considering: 'consider',
    appeared: 'appear', appears: 'appear', appearing: 'appear',
    bought: 'buy', buys: 'buy', buying: 'buy',
    served: 'serve', serves: 'serve', serving: 'serve',
    died: 'die', dies: 'die', dying: 'die',
    sent: 'send', sends: 'send', sending: 'send',
    built: 'build', builds: 'build', building: 'build',
    stayed: 'stay', stays: 'stay', staying: 'stay',
    fell: 'fall', fallen: 'fall', falls: 'fall', falling: 'fall',
    cut: 'cut', cuts: 'cut', cutting: 'cut',
    reached: 'reach', reaches: 'reach', reaching: 'reach',
    killed: 'kill', kills: 'kill', killing: 'kill',
    raised: 'raise', raises: 'raise', raising: 'raise',
    passed: 'pass', passes: 'pass', passing: 'pass',
    sold: 'sell', sells: 'sell', selling: 'sell',
    decided: 'decide', decides: 'decide', deciding: 'decide',
    returned: 'return', returns: 'return', returning: 'return',
    explained: 'explain', explains: 'explain', explaining: 'explain',
    hoped: 'hope', hopes: 'hope', hoping: 'hope',
    developed: 'develop', develops: 'develop', developing: 'develop',
    carried: 'carry', carries: 'carry', carrying: 'carry',
    broke: 'break', broken: 'break', breaks: 'break', breaking: 'break',
    received: 'receive', receives: 'receive', receiving: 'receive',
    agreed: 'agree', agrees: 'agree', agreeing: 'agree',
    supported: 'support', supports: 'support', supporting: 'support',
    hit: 'hit', hits: 'hit', hitting: 'hit',
    produced: 'produce', produces: 'produce', producing: 'produce',
    ate: 'eat', eaten: 'eat', eats: 'eat', eating: 'eat',
    covered: 'cover', covers: 'cover', covering: 'cover',
    caught: 'catch', catches: 'catch', catching: 'catch',
    drew: 'draw', drawn: 'draw', draws: 'draw', drawing: 'draw',
    chose: 'choose', chosen: 'choose', chooses: 'choose', choosing: 'choose',
    children: 'child', men: 'man', women: 'woman', people: 'person',
    feet: 'foot', teeth: 'tooth', mice: 'mouse', geese: 'goose'
  };

  const CONTRACTIONS = {
    "isn't": ['be', 'not'], "aren't": ['be', 'not'], "wasn't": ['be', 'not'], "weren't": ['be', 'not'],
    "don't": ['do', 'not'], "doesn't": ['do', 'not'], "didn't": ['do', 'not'],
    "hasn't": ['have', 'not'], "haven't": ['have', 'not'], "hadn't": ['have', 'not'],
    "won't": ['will', 'not'], "wouldn't": ['would', 'not'], "can't": ['can', 'not'],
    "cannot": ['can', 'not'], "couldn't": ['could', 'not'], "shouldn't": ['should', 'not'],
    "mustn't": ['must', 'not'], "mightn't": ['might', 'not'],
    "i'm": ['i', 'be'], "you're": ['you', 'be'], "we're": ['we', 'be'], "they're": ['they', 'be'],
    "he's": ['he', 'be'], "she's": ['she', 'be'], "it's": ['it', 'be'], "that's": ['that', 'be'],
    "there's": ['there', 'be'], "what's": ['what', 'be'], "who's": ['who', 'be'],
    "i've": ['i', 'have'], "you've": ['you', 'have'], "we've": ['we', 'have'], "they've": ['they', 'have'],
    "i'll": ['i', 'will'], "you'll": ['you', 'will'], "he'll": ['he', 'will'], "she'll": ['she', 'will'],
    "we'll": ['we', 'will'], "they'll": ['they', 'will'], "it'll": ['it', 'will'],
    "i'd": ['i', 'would'], "you'd": ['you', 'would'], "he'd": ['he', 'would'], "she'd": ['she', 'would'],
    "we'd": ['we', 'would'], "they'd": ['they', 'would'], "let's": ['let', 'us']
  };

  const STARTER_CORE_250 = [
    'a','about','after','again','all','also','always','and','animal','another','answer','any','ask','at',
    'back','bad','be','because','before','begin','best','better','between','big','bird','black','blue','body','book','both','boy','bring','brother','build','business','but','buy',
    'call','can','car','carry','change','child','city','clean','close','cold','color','come','company','country','course','cut',
    'day','decide','different','do','door','down','drink','drive',
    'each','early','easy','eat','end','english','enough','even','every','example','eye',
    'face','fact','family','far','fast','father','feel','few','find','first','fish','five','food','foot','for','four','friend','from','full',
    'game','get','girl','give','go','good','great','green','group','grow',
    'hand','happen','happy','hard','have','he','head','hear','help','her','here','high','home','house','how',
    'i','idea','if','important','in','into','it',
    'job','just',
    'keep','kind','know',
    'land','language','large','last','late','learn','leave','left','less','let','letter','life','light','like','line','listen','little','live','long','look','love',
    'make','man','many','may','me','mean','meet','money','month','more','morning','most','mother','move','much','music','must','my',
    'name','near','need','never','new','next','night','no','not','now','number',
    'of','off','often','old','on','one','only','open','or','other','our','out','over','own',
    'page','paper','part','pay','people','person','place','plan','play','point','problem','program','put',
    'question','quick',
    'read','real','really','reason','red','remember','right','room','run',
    'same','say','school','second','see','seem','sentence','set','she','short','should','show','side','small','so','some','something','sometimes','song','soon','sound','speak','start','state','stop','story','student','study','such','sure',
    'take','talk','teach','tell','ten','than','that','the','their','them','then','there','these','they','thing','think','this','three','through','time','to','today','together','too','tree','try','turn','two',
    'under','understand','until','up','us','use',
    'very',
    'walk','want','water','way','we','week','well','what','when','where','which','white','who','why','will','with','woman','word','work','world','write',
    'year','yes','you','young','your'
  ];

  function lemmatizeWord(rawToken) {
    let w = rawToken.toLowerCase().replace(/^['’]+|['’]+$/g, '');
    if (!w || w.length < 1) return [];
    if (CONTRACTIONS[w]) return CONTRACTIONS[w];
    if (w.endsWith("'s") || w.endsWith("’s")) {
      w = w.slice(0, -2);
    }
    if (!/^[a-z]+$/.test(w)) return [];
    if (IRREGULAR_VERBS[w]) return [IRREGULAR_VERBS[w]];

    if (w.length > 4 && w.endsWith('ies')) return [w.slice(0, -3) + 'y'];
    if (w.length > 4 && w.endsWith('ied')) return [w.slice(0, -3) + 'y'];
    if (w.length > 5 && w.endsWith('ing')) {
      const stem = w.slice(0, -3);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
        return [stem.slice(0, -1)];
      }
      return [stem];
    }
    if (w.length > 4 && w.endsWith('ed')) {
      const stem = w.slice(0, -2);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
        return [stem.slice(0, -1)];
      }
      return [stem];
    }
    if (w.length > 3 && w.endsWith('es') && /(ches|shes|sses|xes|zes)$/.test(w)) {
      return [w.slice(0, -2)];
    }
    if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) {
      return [w.slice(0, -1)];
    }
    return [w];
  }

  function tokenizeText(text, useLemma, filterMidProperNouns) {
    if (!text || typeof text !== 'string') return [];
    const tokens = [];
    const sentences = text.split(/[.!?\n\r]+/);

    sentences.forEach(function (sent) {
      const rawWords = sent.trim().match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g) || [];
      rawWords.forEach(function (rw, idx) {
        if (filterMidProperNouns && idx > 0 && /^[A-Z][a-z]+$/.test(rw)) {
          return;
        }
        if (useLemma) {
          const lemmas = lemmatizeWord(rw);
          lemmas.forEach(function (lm) {
            if (lm) tokens.push(lm);
          });
        } else {
          const clean = rw.toLowerCase().replace(/[^a-z]/g, '');
          if (clean) tokens.push(clean);
        }
      });
    });

    return tokens;
  }

  async function extractTextFromFile(file) {
    if (!file) return '';
    const name = file.name.toLowerCase();

    if (name.endsWith('.txt')) {
      return await file.text();
    }

    if (name.endsWith('.pdf')) {
      if (!window.pdfjsLib) {
        throw new Error('Không tìm thấy thư viện cục bộ libs/pdf.min.js');
      }
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'libs/pdf.worker.min.js';
      const arrayBuf = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: arrayBuf }).promise;
      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const pageStr = content.items.map(function (it) { return it.str; }).join(' ');
        fullText += pageStr + '\n';
      }
      return fullText;
    }

    if (name.endsWith('.docx')) {
      if (!window.mammoth) {
        throw new Error('Không tìm thấy thư viện cục bộ libs/mammoth.browser.min.js');
      }
      const arrayBuf = await file.arrayBuffer();
      const result = await window.mammoth.extractRawText({ arrayBuffer: arrayBuf });
      return result.value || '';
    }

    throw new Error('Định dạng không hỗ trợ. Vui lòng chọn tệp .txt, .pdf hoặc .docx');
  }

  function analyzeCoverage(text) {
    const db = EP.loadMasterDB();
    const knownSet = new Set(db.vocab.knownWords || []);
    const ignoredSet = new Set(db.vocab.ignoredWords || []);

    const tokens = tokenizeText(text, true, true);
    const totalTokens = tokens.length;

    if (totalTokens === 0) {
      return {
        totalTokens: 0,
        knownCount: 0,
        newCount: 0,
        ignoredCount: 0,
        knownPct: 0,
        newPct: 0,
        ignoredPct: 0,
        newUniqueWords: []
      };
    }

    let knownCount = 0;
    let ignoredCount = 0;
    let newCount = 0;
    const newFreqMap = {};

    tokens.forEach(function (w) {
      if (knownSet.has(w)) {
        knownCount++;
      } else if (ignoredSet.has(w)) {
        ignoredCount++;
      } else {
        newCount++;
        newFreqMap[w] = (newFreqMap[w] || 0) + 1;
      }
    });

    const knownPct = Math.round((knownCount / totalTokens) * 1000) / 10;
    const ignoredPct = Math.round((ignoredCount / totalTokens) * 1000) / 10;
    const newPct = Math.max(0, Math.round((100 - knownPct - ignoredPct) * 10) / 10);

    const newUniqueWords = Object.keys(newFreqMap).sort().map(function (w) {
      return { word: w, count: newFreqMap[w] };
    });

    return {
      totalTokens: totalTokens,
      knownCount: knownCount,
      newCount: newCount,
      ignoredCount: ignoredCount,
      knownPct: knownPct,
      newPct: newPct,
      ignoredPct: ignoredPct,
      newUniqueWords: newUniqueWords
    };
  }

  /* ---------- UNDO STACK & WAREHOUSE MUTATIONS ---------- */
  const undoStack = [];

  function pushUndoSnapshot(db) {
    undoStack.push({
      knownWords: (db.vocab.knownWords || []).slice(),
      ignoredWords: (db.vocab.ignoredWords || []).slice(),
      core3000: (db.vocab.core3000 || []).slice()
    });
    if (undoStack.length > 25) undoStack.shift();
  }

  function canUndo() {
    return undoStack.length > 0;
  }

  function performUndo() {
    if (undoStack.length === 0) return false;
    const snap = undoStack.pop();
    const db = EP.loadMasterDB();
    db.vocab.knownWords = snap.knownWords;
    db.vocab.ignoredWords = snap.ignoredWords;
    db.vocab.core3000 = snap.core3000;
    EP.saveMasterDB(db);
    return true;
  }

  function addWordsToTarget(words, target) {
    const db = EP.loadMasterDB();
    pushUndoSnapshot(db);

    const knownSet = new Set(db.vocab.knownWords || []);
    const ignoredSet = new Set(db.vocab.ignoredWords || []);
    const coreSet = new Set(db.vocab.core3000 || []);

    let added = 0;
    words.forEach(function (raw) {
      const w = String(raw || '').toLowerCase().trim();
      if (!w || !/^[a-z]+$/.test(w)) return;
      if (target === 'known') {
        if (!knownSet.has(w)) {
          knownSet.add(w);
          ignoredSet.delete(w);
          added++;
        }
      } else if (target === 'ignored') {
        if (!ignoredSet.has(w)) {
          ignoredSet.add(w);
          knownSet.delete(w);
          added++;
        }
      } else if (target === 'core') {
        if (!coreSet.has(w)) {
          coreSet.add(w);
          added++;
        }
      }
    });

    db.vocab.knownWords = Array.from(knownSet).sort();
    db.vocab.ignoredWords = Array.from(ignoredSet).sort();
    db.vocab.core3000 = Array.from(coreSet).sort();
    EP.saveMasterDB(db);
    return added;
  }

  function removeWordFromScope(word, scope) {
    const db = EP.loadMasterDB();
    pushUndoSnapshot(db);
    const w = word.toLowerCase();
    if (scope === 'known') {
      db.vocab.knownWords = db.vocab.knownWords.filter(function (x) { return x !== w; });
    } else if (scope === 'ignored') {
      db.vocab.ignoredWords = db.vocab.ignoredWords.filter(function (x) { return x !== w; });
    } else if (scope === 'core_unlearned') {
      db.vocab.core3000 = db.vocab.core3000.filter(function (x) { return x !== w; });
    }
    EP.saveMasterDB(db);
  }

  window.VocabCore = {
    STARTER_CORE_250: STARTER_CORE_250,
    lemmatizeWord: lemmatizeWord,
    tokenizeText: tokenizeText,
    extractTextFromFile: extractTextFromFile,
    analyzeCoverage: analyzeCoverage,
    canUndo: canUndo,
    performUndo: performUndo,
    addWordsToTarget: addWordsToTarget,
    removeWordFromScope: removeWordFromScope
  };
})();
