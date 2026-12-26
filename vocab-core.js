(function () {
  'use strict';

  const C = window.EP_Core;
  if (!C) return;

  const IRREGULAR_LEMMAS = {
    am: 'be', is: 'be', are: 'be', was: 'be', were: 'be', been: 'be', being: 'be',
    has: 'have', had: 'have', having: 'have',
    does: 'do', did: 'do', done: 'do', doing: 'do',
    goes: 'go', went: 'go', gone: 'go', going: 'go',
    comes: 'come', came: 'come', coming: 'come',
    takes: 'take', took: 'take', taken: 'take', taking: 'take',
    makes: 'make', made: 'make', making: 'make',
    sees: 'see', saw: 'see', seen: 'see', seeing: 'see',
    gets: 'get', got: 'get', gotten: 'get', getting: 'get',
    knows: 'know', knew: 'know', known: 'know', knowing: 'know',
    thinks: 'think', thought: 'think', thinking: 'think',
    says: 'say', said: 'say', saying: 'say',
    tells: 'tell', told: 'tell', telling: 'tell',
    finds: 'find', found: 'find', finding: 'find',
    gives: 'give', gave: 'give', given: 'give', giving: 'give',
    feels: 'feel', felt: 'feel', feeling: 'feel',
    leaves: 'leave', left: 'leave', leaving: 'leave',
    brings: 'bring', brought: 'bring', bringing: 'bring',
    begins: 'begin', began: 'begin', begun: 'begin', beginning: 'begin',
    keeps: 'keep', kept: 'keep', keeping: 'keep',
    holds: 'hold', held: 'hold', holding: 'hold',
    writes: 'write', wrote: 'write', written: 'write', writing: 'write',
    stands: 'stand', stood: 'stand', standing: 'stand',
    hears: 'hear', heard: 'hear', hearing: 'hear',
    meets: 'meet', met: 'meet', meeting: 'meet',
    runs: 'run', ran: 'run', running: 'run',
    pays: 'pay', paid: 'pay', paying: 'pay',
    sits: 'sit', sat: 'sit', sitting: 'sit',
    speaks: 'speak', spoke: 'speak', spoken: 'speak', speaking: 'speak',
    lies: 'lie', lay: 'lie', lain: 'lie', lying: 'lie',
    leads: 'lead', led: 'lead', leading: 'lead',
    reads: 'read', reading: 'read',
    grows: 'grow', grew: 'grow', grown: 'grow', growing: 'grow',
    loses: 'lose', lost: 'lose', losing: 'lose',
    falls: 'fall', fell: 'fall', fallen: 'fall', falling: 'fall',
    sends: 'send', sent: 'send', sending: 'send',
    builds: 'build', built: 'build', building: 'build',
    understands: 'understand', understood: 'understand', understanding: 'understand',
    draws: 'draw', drew: 'draw', drawn: 'draw', drawing: 'draw',
    breaks: 'break', broke: 'break', broken: 'break', breaking: 'break',
    spends: 'spend', spent: 'spend', spending: 'spend',
    cuts: 'cut', cutting: 'cut',
    rises: 'rise', rose: 'rise', risen: 'rise', rising: 'rise',
    drives: 'drive', drove: 'drive', driven: 'drive', driving: 'drive',
    buys: 'buy', bought: 'buy', buying: 'buy',
    wears: 'wear', wore: 'wear', worn: 'wear', wearing: 'wear',
    chooses: 'choose', chose: 'choose', chosen: 'choose', choosing: 'choose',
    seeks: 'seek', sought: 'seek', seeking: 'seek',
    throws: 'throw', threw: 'throw', thrown: 'throw', throwing: 'throw',
    catches: 'catch', caught: 'catch', catching: 'catch',
    teaches: 'teach', taught: 'teach', teaching: 'teach',
    eats: 'eat', ate: 'eat', eaten: 'eat', eating: 'eat',
    drinks: 'drink', drank: 'drink', drunk: 'drink', drinking: 'drink',
    sings: 'sing', sang: 'sing', sung: 'sing', singing: 'sing',
    swims: 'swim', swam: 'swim', swum: 'swim', swimming: 'swim',
    flies: 'fly', flew: 'fly', flown: 'fly', flying: 'fly',
    forgets: 'forget', forgot: 'forget', forgotten: 'forget', forgetting: 'forget',
    sleeps: 'sleep', slept: 'sleep', sleeping: 'sleep',
    wakes: 'wake', woke: 'wake', woken: 'wake', waking: 'wake',
    children: 'child', men: 'man', women: 'woman', people: 'person',
    feet: 'foot', teeth: 'tooth', mice: 'mouse', geese: 'goose',
    better: 'good', best: 'good', worse: 'bad', worst: 'bad'
  };

  const CONTRACTIONS = {
    "isn't": ['be', 'not'], "aren't": ['be', 'not'], "wasn't": ['be', 'not'], "weren't": ['be', 'not'],
    "don't": ['do', 'not'], "doesn't": ['do', 'not'], "didn't": ['do', 'not'],
    "haven't": ['have', 'not'], "hasn't": ['have', 'not'], "hadn't": ['have', 'not'],
    "won't": ['will', 'not'], "wouldn't": ['would', 'not'], "can't": ['can', 'not'], "cannot": ['can', 'not'],
    "couldn't": ['could', 'not'], "shouldn't": ['should', 'not'], "mustn't": ['must', 'not'],
    "i'm": ['i', 'be'], "you're": ['you', 'be'], "we're": ['we', 'be'], "they're": ['they', 'be'],
    "he's": ['he', 'be'], "she's": ['she', 'be'], "it's": ['it', 'be'],
    "i've": ['i', 'have'], "you've": ['you', 'have'], "we've": ['we', 'have'], "they've": ['they', 'have'],
    "i'll": ['i', 'will'], "you'll": ['you', 'will'], "he'll": ['he', 'will'], "she'll": ['she', 'will'],
    "we'll": ['we', 'will'], "they'll": ['they', 'will'],
    "i'd": ['i', 'would'], "you'd": ['you', 'would'], "he'd": ['he', 'would'], "she'd": ['she', 'would'],
    "we'd": ['we', 'would'], "they'd": ['they', 'would'], "let's": ['let', 'us'], "that's": ['that', 'be'],
    "there's": ['there', 'be'], "what's": ['what', 'be'], "who's": ['who', 'be']
  };

  function ensureVocabState() {
    const db = C.getMasterDB();
    let mutated = false;
    if (!db.vocab || typeof db.vocab !== 'object') {
      db.vocab = { knownWords: [], ignoredWords: [] };
      mutated = true;
    }
    if (!Array.isArray(db.vocab.knownWords)) { db.vocab.knownWords = []; mutated = true; }
    if (!Array.isArray(db.vocab.ignoredWords)) { db.vocab.ignoredWords = []; mutated = true; }
    if (mutated) C.saveMasterDB(db, true);
    return db;
  }

  function lemmatizeSingle(word) {
    const w = (word || '').toLowerCase().trim();
    if (!w || w.length <= 1) return w;
    if (IRREGULAR_LEMMAS[w]) return IRREGULAR_LEMMAS[w];

    if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('ied') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('es') && w.length > 4 && /(ches|shes|sses|xes|zes)$/.test(w)) return w.slice(0, -2);
    if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is') && w.length > 3) {
      return w.slice(0, -1);
    }
    if (w.endsWith('ing') && w.length > 5) {
      let stem = w.slice(0, -3);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2] && !/[lsz]$/.test(stem)) {
        stem = stem.slice(0, -1);
      }
      return stem;
    }
    if (w.endsWith('ed') && w.length > 4) {
      let stem = w.slice(0, -2);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2] && !/[lsz]$/.test(stem)) {
        stem = stem.slice(0, -1);
      }
      return stem;
    }
    return w;
  }

  function tokenizeText(rawText, useLemma) {
    const text = (rawText || '').replace(/[‘’]/g, "'");
    const sentences = text.split(/[.!?;
]+/);
    const tokens = [];

    sentences.forEach(sent => {
      const words = sent.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) || [];
      words.forEach((rawWord, idx) => {
        const lower = rawWord.toLowerCase();
        // Filter mid-sentence capitalized proper nouns (except I and contractions)
        if (idx > 0 && /^[A-Z][a-z]+$/.test(rawWord) && rawWord !== 'I' && !CONTRACTIONS[lower]) {
          return;
        }
        if (CONTRACTIONS[lower]) {
          CONTRACTIONS[lower].forEach(part => tokens.push(useLemma ? lemmatizeSingle(part) : part));
          return;
        }
        const clean = lower.replace(/'s$/, '');
        if (!clean || !/^[a-z]+$/.test(clean)) return;
        tokens.push(useLemma ? lemmatizeSingle(clean) : clean);
      });
    });

    return tokens;
  }

  function analyzeTokens(tokens) {
    const db = ensureVocabState();
    const k1Set = new Set(db.vocab.knownWords.map(w => w.toLowerCase()));
    const k2Set = new Set(db.vocab.ignoredWords.map(w => w.toLowerCase()));

    const totalTokens = tokens.length;
    let knownTokens = 0;
    let ignoredTokens = 0;
    let unknownTokens = 0;
    const unknownFreq = {};

    tokens.forEach(w => {
      if (k1Set.has(w)) {
        knownTokens += 1;
      } else if (k2Set.has(w) || w.length === 1) {
        ignoredTokens += 1;
      } else {
        unknownTokens += 1;
        unknownFreq[w] = (unknownFreq[w] || 0) + 1;
      }
    });

    const unknownList = Object.keys(unknownFreq)
      .map(word => ({ word, count: unknownFreq[word], decision: null }))
      .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));

    const safeTotal = Math.max(1, totalTokens);
    const knownPct = (knownTokens / safeTotal) * 100;
    const ignoredPct = (ignoredTokens / safeTotal) * 100;
    const unknownPct = (unknownTokens / safeTotal) * 100;
    const readyPct = ((knownTokens + ignoredTokens) / safeTotal) * 100;

    return {
      totalTokens,
      knownTokens,
      ignoredTokens,
      unknownTokens,
      knownPct,
      ignoredPct,
      unknownPct,
      readyPct,
      unknownList
    };
  }

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(s);
    });
  }

  async function extractTextFromFile(file) {
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.txt')) {
      return await file.text();
    }
    if (name.endsWith('.pdf')) {
      if (!window.pdfjsLib) {
        await loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc =
            'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        }
      }
      const buf = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
      let fullText = '';
      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        fullText += content.items.map(it => it.str).join(' ') + '
';
      }
      return fullText;
    }
    if (name.endsWith('.docx')) {
      if (!window.mammoth) {
        await loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js');
      }
      const buf = await file.arrayBuffer();
      const res = await window.mammoth.extractRawText({ arrayBuffer: buf });
      return res.value || '';
    }
    throw new Error('Unsupported file format');
  }

  window.EP_VocabCore = {
    ensureVocabState,
    lemmatizeSingle,
    tokenizeText,
    analyzeTokens,
    extractTextFromFile
  };
})();
