(function () {
  'use strict';

  const C = window.EP_Core;
  if (!C) return;

  const IRREGULAR_VERBS = {
    am:'be', is:'be', are:'be', was:'be', were:'be', been:'be', being:'be',
    has:'have', had:'have', having:'have',
    does:'do', did:'do', done:'do', doing:'do',
    goes:'go', went:'go', gone:'go', going:'go',
    says:'say', said:'say', saying:'say',
    gets:'get', got:'get', gotten:'get', getting:'get',
    makes:'make', made:'make', making:'make',
    knows:'know', knew:'know', known:'know', knowing:'know',
    thinks:'think', thought:'think', thinking:'think',
    takes:'take', took:'take', taken:'take', taking:'take',
    sees:'see', saw:'see', seen:'see', seeing:'see',
    comes:'come', came:'come', coming:'come',
    wants:'want', wanted:'want', wanting:'want',
    looks:'look', looked:'look', looking:'look',
    uses:'use', used:'use', using:'use',
    finds:'find', found:'find', finding:'find',
    gives:'give', gave:'give', given:'give', giving:'give',
    tells:'tell', told:'tell', telling:'tell',
    works:'work', worked:'work', working:'work',
    calls:'call', called:'call', calling:'call',
    tries:'try', tried:'try', trying:'try',
    asks:'ask', asked:'ask', asking:'ask',
    needs:'need', needed:'need', needing:'need',
    feels:'feel', felt:'feel', feeling:'feel',
    becomes:'become', became:'become', becoming:'become',
    leaves:'leave', left:'leave', leaving:'leave',
    puts:'put', putting:'put',
    means:'mean', meant:'mean', meaning:'mean',
    keeps:'keep', kept:'keep', keeping:'keep',
    lets:'let', letting:'let',
    begins:'begin', began:'begin', begun:'begin', beginning:'begin',
    seems:'seem', seemed:'seem', seeming:'seem',
    helps:'help', helped:'help', helping:'help',
    talks:'talk', talked:'talk', talking:'talk',
    turns:'turn', turned:'turn', turning:'turn',
    starts:'start', started:'start', starting:'start',
    shows:'show', showed:'show', shown:'show', showing:'show',
    hears:'hear', heard:'hear', hearing:'hear',
    plays:'play', played:'play', playing:'play',
    runs:'run', ran:'run', running:'run',
    moves:'move', moved:'move', moving:'move',
    likes:'like', liked:'like', liking:'like',
    lives:'live', lived:'live', living:'live',
    believes:'believe', believed:'believe', believing:'believe',
    holds:'hold', held:'hold', holding:'hold',
    brings:'bring', brought:'bring', bringing:'bring',
    happens:'happen', happened:'happen', happening:'happen',
    writes:'write', wrote:'write', written:'write', writing:'write',
    provides:'provide', provided:'provide', providing:'provide',
    sits:'sit', sat:'sit', sitting:'sit',
    stands:'stand', stood:'stand', standing:'stand',
    loses:'lose', lost:'lose', losing:'lose',
    pays:'pay', paid:'pay', paying:'pay',
    meets:'meet', met:'meet', meeting:'meet',
    includes:'include', included:'include', including:'include',
    continues:'continue', continued:'continue', continuing:'continue',
    sets:'set', setting:'set',
    learns:'learn', learnt:'learn', learned:'learn', learning:'learn',
    changes:'change', changed:'change', changing:'change',
    leads:'lead', led:'lead', leading:'lead',
    understands:'understand', understood:'understand', understanding:'understand',
    watches:'watch', watched:'watch', watching:'watch',
    follows:'follow', followed:'follow', following:'follow',
    stops:'stop', stopped:'stop', stopping:'stop',
    creates:'create', created:'create', creating:'create',
    speaks:'speak', spoke:'speak', spoken:'speak', speaking:'speak',
    reads:'read', reading:'read',
    allows:'allow', allowed:'allow', allowing:'allow',
    adds:'add', added:'add', adding:'add',
    spends:'spend', spent:'spend', spending:'spend',
    grows:'grow', grew:'grow', grown:'grow', growing:'grow',
    opens:'open', opened:'open', opening:'open',
    walks:'walk', walked:'walk', walking:'walk',
    wins:'win', won:'win', winning:'win',
    offers:'offer', offered:'offer', offering:'offer',
    remembers:'remember', remembered:'remember', remembering:'remember',
    loves:'love', loved:'love', loving:'love',
    considers:'consider', considered:'consider', considering:'consider',
    appears:'appear', appeared:'appear', appearing:'appear',
    buys:'buy', bought:'buy', buying:'buy',
    waits:'wait', waited:'wait', waiting:'wait',
    serves:'serve', served:'serve', serving:'serve',
    dies:'die', died:'die', dying:'die',
    sends:'send', sent:'send', sending:'send',
    expects:'expect', expected:'expect', expecting:'expect',
    builds:'build', built:'build', building:'build',
    stays:'stay', stayed:'stay', staying:'stay',
    falls:'fall', fell:'fall', fallen:'fall', falling:'fall',
    cuts:'cut', cutting:'cut',
    reaches:'reach', reached:'reach', reaching:'reach',
    kills:'kill', killed:'kill', killing:'kill',
    remains:'remain', remained:'remain', remaining:'remain',
    suggests:'suggest', suggested:'suggest', suggesting:'suggest',
    raises:'raise', raised:'raise', raising:'raise',
    passes:'pass', passed:'pass', passing:'pass',
    sells:'sell', sold:'sell', selling:'sell',
    requires:'require', required:'require', requiring:'require',
    reports:'report', reported:'report', reporting:'report',
    decides:'decide', decided:'decide', deciding:'decide',
    pulls:'pull', pulled:'pull', pulling:'pull',
    ate:'eat', eaten:'eat', eating:'eat', eats:'eat',
    drank:'drink', drunk:'drink', drinking:'drink', drinks:'drink',
    slept:'sleep', sleeping:'sleep', sleeps:'sleep',
    children:'child', men:'man', women:'woman', people:'person', feet:'foot', teeth:'tooth', mice:'mouse'
  };

  const CONTRACTIONS = {
    "isn't": ['be', 'not'], "aren't": ['be', 'not'], "wasn't": ['be', 'not'], "weren't": ['be', 'not'],
    "don't": ['do', 'not'], "doesn't": ['do', 'not'], "didn't": ['do', 'not'],
    "haven't": ['have', 'not'], "hasn't": ['have', 'not'], "hadn't": ['have', 'not'],
    "won't": ['will', 'not'], "wouldn't": ['would', 'not'], "can't": ['can', 'not'],
    "cannot": ['can', 'not'], "couldn't": ['could', 'not'], "shouldn't": ['should', 'not'],
    "mustn't": ['must', 'not'], "i'm": ['i', 'be'], "you're": ['you', 'be'],
    "he's": ['he', 'be'], "she's": ['she', 'be'], "it's": ['it', 'be'],
    "we're": ['we', 'be'], "they're": ['they', 'be'], "i've": ['i', 'have'],
    "you've": ['you', 'have'], "we've": ['we', 'have'], "they've": ['they', 'have'],
    "i'll": ['i', 'will'], "you'll": ['you', 'will'], "he'll": ['he', 'will'],
    "she'll": ['she', 'will'], "we'll": ['we', 'will'], "they'll": ['they', 'will'],
    "i'd": ['i', 'would'], "you'd": ['you', 'would'], "he'd": ['he', 'would'],
    "she'd": ['she', 'would'], "we'd": ['we', 'would'], "they'd": ['they', 'would'],
    "let's": ['let', 'us'], "that's": ['that', 'be'], "there's": ['there', 'be'],
    "what's": ['what', 'be'], "who's": ['who', 'be'], "here's": ['here', 'be']
  };

  function lemmatizeSingle(word) {
    const w = word.toLowerCase().trim();
    if (!w || w.length < 1) return '';
    if (IRREGULAR_VERBS[w]) return IRREGULAR_VERBS[w];
    if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
    if (w.length > 4 && w.endsWith('ied')) return w.slice(0, -3) + 'y';
    if (w.length > 4 && w.endsWith('ves')) return w.slice(0, -3) + 'f';
    if (w.length > 4 && (w.endsWith('ches') || w.endsWith('shes') || w.endsWith('xes') || w.endsWith('sses') || w.endsWith('zes'))) {
      return w.slice(0, -2);
    }
    if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) {
      return w.slice(0, -1);
    }
    if (w.length > 4 && w.endsWith('ing')) {
      let stem = w.slice(0, -3);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2] && !'lsz'.includes(stem[stem.length - 1])) {
        stem = stem.slice(0, -1);
      } else if (stem.length >= 2 && /[aeiou][bcdfghjklmnpqrstvwxyz]$/.test(stem) && !/(er|en|on|it|op)$/.test(stem)) {
        stem += 'e';
      }
      return stem;
    }
    if (w.length > 3 && w.endsWith('ed')) {
      let stem = w.slice(0, -2);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2] && !'lsz'.includes(stem[stem.length - 1])) {
        stem = stem.slice(0, -1);
      }
      return stem;
    }
    return w;
  }

  function tokenizeText(rawText, useLemma) {
    if (!rawText || typeof rawText !== 'string') return [];
    const normalized = rawText.replace(/[’‘]/g, "'");
    const sentences = normalized.split(/[.!?
]+/);
    const tokens = [];

    sentences.forEach(sent => {
      const matches = sent.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g);
      if (!matches) return;
      matches.forEach((rawTok, idx) => {
        // Filter mid-sentence capitalized proper nouns
        if (idx > 0 && /^[A-Z][a-z]+$/.test(rawTok) && rawTok !== 'I') {
          return;
        }
        let lower = rawTok.toLowerCase();
        if (lower.endsWith("'s") && !CONTRACTIONS[lower]) {
          lower = lower.slice(0, -2);
        }
        if (CONTRACTIONS[lower]) {
          CONTRACTIONS[lower].forEach(part => {
            tokens.push(useLemma ? lemmatizeSingle(part) : part);
          });
          return;
        }
        const clean = lower.replace(/[^a-z]/g, '');
        if (!clean) return;
        const finalWord = useLemma ? lemmatizeSingle(clean) : clean;
        if (finalWord) tokens.push(finalWord);
      });
    });

    return tokens;
  }

  function ensureVocabState() {
    const db = C.getMasterDB();
    if (!db.vocab || typeof db.vocab !== 'object') {
      db.vocab = {
        knownWords: ['a', 'an', 'the', 'be', 'have', 'do', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'not'],
        ignoredWords: []
      };
      C.saveMasterDB(db, true);
    }
    if (!Array.isArray(db.vocab.knownWords)) db.vocab.knownWords = [];
    if (!Array.isArray(db.vocab.ignoredWords)) db.vocab.ignoredWords = [];
    return db;
  }

  function analyzeTokens(tokens) {
    const db = ensureVocabState();
    const knownSet = new Set(db.vocab.knownWords.map(w => w.toLowerCase()));
    const ignoredSet = new Set(db.vocab.ignoredWords.map(w => w.toLowerCase()));

    let totalTokens = tokens.length;
    let knownTokens = 0;
    let ignoredTokens = 0;
    let unknownTokens = 0;

    const unknownMap = new Map();

    tokens.forEach(w => {
      if (knownSet.has(w)) {
        knownTokens++;
      } else if (ignoredSet.has(w)) {
        ignoredTokens++;
      } else {
        unknownTokens++;
        unknownMap.set(w, (unknownMap.get(w) || 0) + 1);
      }
    });

    const unknownList = Array.from(unknownMap.entries())
      .map(([word, count]) => ({ word, count, decision: null }))
      .sort((a, b) => a.word.localeCompare(b.word));

    const knownPct = totalTokens ? ((knownTokens / totalTokens) * 100) : 0;
    const ignoredPct = totalTokens ? ((ignoredTokens / totalTokens) * 100) : 0;
    const unknownPct = totalTokens ? Math.max(0, 100 - knownPct - ignoredPct) : 0;
    const readyPct = totalTokens ? (((knownTokens + ignoredTokens) / totalTokens) * 100) : 0;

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

  async function extractTextFromFile(file) {
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.txt')) {
      return await file.text();
    }
    if (name.endsWith('.pdf')) {
      if (!window.pdfjsLib) {
        await loadFallbackScript('https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js');
      }
      if (!window.pdfjsLib) throw new Error('PDFJS_UNAVAILABLE');
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      const buf = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
      let full = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        full += content.items.map(it => it.str).join(' ') + '
';
      }
      return full;
    }
    if (name.endsWith('.docx')) {
      if (!window.mammoth) {
        await loadFallbackScript('https://unpkg.com/mammoth@1.6.0/mammoth.browser.min.js');
      }
      if (!window.mammoth) throw new Error('MAMMOTH_UNAVAILABLE');
      const buf = await file.arrayBuffer();
      const res = await window.mammoth.extractRawText({ arrayBuffer: buf });
      return res.value || '';
    }
    throw new Error('UNSUPPORTED_FORMAT');
  }

  function loadFallbackScript(src) {
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }

  window.EP_VocabCore = {
    lemmatizeSingle,
    tokenizeText,
    ensureVocabState,
    analyzeTokens,
    extractTextFromFile
  };
})();
