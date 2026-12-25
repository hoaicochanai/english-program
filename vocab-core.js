/* =========================================================
   vocab-core.js (V4.1 - LÕI XỬ LÝ TỪ VỰNG 95/5 & LEMMA)
   ========================================================= */
window.VocabCore = (function () {
  const LEGACY_KEYS = [
    'english_vocab_tracker_v1_5',
    'english_vocab_tracker_v1_4',
    'english_vocab_tracker_v1_3',
    'english_vocab_tracker_v1_2',
    'english_vocab_tracker_v1_1',
    'oxford_95_5_vocab_db_v2'
  ];

  const GROUP_RANK = { core3000: 1, core5000: 2, core9000: 3, extra: 4 };

  const IRREGULAR_VERBS = {
    was:'be', were:'be', been:'be', am:'be', is:'be', are:'be',
    had:'have', has:'have', did:'do', does:'do', done:'do',
    went:'go', gone:'go', came:'come', saw:'see', seen:'see',
    made:'make', got:'get', gotten:'get', took:'take', taken:'take',
    gave:'give', given:'give', found:'find', thought:'think',
    told:'tell', became:'become', left:'leave', felt:'feel',
    brought:'bring', began:'begin', begun:'begin', kept:'keep',
    held:'hold', wrote:'write', written:'write', stood:'stand',
    heard:'hear', meant:'mean', met:'meet', ran:'run', paid:'pay',
    sat:'sit', spoke:'speak', spoken:'speak', lay:'lie', lain:'lie',
    led:'lead', read:'read', grew:'grow', grown:'grow', lost:'lose',
    fell:'fall', fallen:'fall', sent:'send', built:'build',
    understood:'understand', drew:'draw', drawn:'draw',
    broke:'break', broken:'break', spent:'spend', cut:'cut',
    rose:'rise', risen:'rise', drove:'drive', driven:'drive',
    bought:'buy', wore:'wear', worn:'wear', chose:'choose', chosen:'choose'
  };

  const CONTRACTIONS = {
    "isn't": ["be", "not"], "aren't": ["be", "not"], "wasn't": ["be", "not"], "weren't": ["be", "not"],
    "don't": ["do", "not"], "doesn't": ["do", "not"], "didn't": ["do", "not"],
    "haven't": ["have", "not"], "hasn't": ["have", "not"], "hadn't": ["have", "not"],
    "won't": ["will", "not"], "wouldn't": ["would", "not"], "can't": ["can", "not"], "couldn't": ["could", "not"],
    "shouldn't": ["should", "not"], "mustn't": ["must", "not"], "i'm": ["i", "be"],
    "you're": ["you", "be"], "we're": ["we", "be"], "they're": ["they", "be"],
    "he's": ["he", "be"], "she's": ["she", "be"], "it's": ["it", "be"], "that's": ["that", "be"],
    "i've": ["i", "have"], "you've": ["you", "have"], "we've": ["we", "have"], "they've": ["they", "have"],
    "i'll": ["i", "will"], "you'll": ["you", "will"], "he'll": ["he", "will"], "she'll": ["she", "will"],
    "we'll": ["we", "will"], "they'll": ["they", "will"], "i'd": ["i", "would"], "you'd": ["you", "would"]
  };

  function getDefaultData() {
    return { words: {}, stopWords: [], lastUpdated: 0 };
  }

  function normalizeStatus(st) {
    return (st === 'known' || st === 'recognized' || st === 'mastered') ? 'known' : 'new';
  }

  function normalizeGroup(v) {
    if (v && v.group && GROUP_RANK[v.group]) return v.group;
    if (v && String(v.warehouse) === '2') return 'extra';
    return 'core3000';
  }

  function migratePayload(parsed) {
    const nextWords = {};
    if (!parsed || typeof parsed !== 'object') return getDefaultData();
    const srcWords = parsed.words || parsed.vocab || (Array.isArray(parsed.knownWords) ? null : parsed);

    if (Array.isArray(parsed.knownWords)) {
      parsed.knownWords.forEach(w => {
        const clean = String(w).toLowerCase().trim();
        if (clean) nextWords[clean] = { status: 'known', group: 'core3000' };
      });
    } else if (srcWords && typeof srcWords === 'object' && !Array.isArray(srcWords)) {
      for (const [k, v] of Object.entries(srcWords)) {
        if (!v || typeof v !== 'object' || k === 'stopWords' || k === 'lastUpdated') continue;
        const clean = k.toLowerCase().trim();
        if (!clean) continue;
        nextWords[clean] = { status: normalizeStatus(v.status), group: normalizeGroup(v) };
      }
    }

    const stops = Array.isArray(parsed.stopWords) ? parsed.stopWords : (Array.isArray(parsed.ignoredWords) ? parsed.ignoredWords : []);
    return {
      words: nextWords,
      stopWords: [...new Set(stops.map(s => String(s).toLowerCase().trim()).filter(Boolean))],
      lastUpdated: Number(parsed.lastUpdated || Date.now())
    };
  }

  function migrateOldData() {
    for (const k of LEGACY_KEYS) {
      const raw = localStorage.getItem(k);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          const mig = migratePayload(parsed);
          if (Object.keys(mig.words).length > 0 || mig.stopWords.length > 0) return mig;
        } catch (e) {}
      }
    }
    return null;
  }

  function lemmatize(word, wordsDict) {
    let w = word.toLowerCase().trim();
    if (w.length <= 2) return w;
    if (IRREGULAR_VERBS[w]) return IRREGULAR_VERBS[w];
    if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('ied') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('es') && w.length > 3 && /(s|x|z|ch|sh)es$/.test(w)) return w.slice(0, -2);
    if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is') && w.length > 3) return w.slice(0, -1);
    if (w.endsWith('ing') && w.length > 5) {
      let stem = w.slice(0, -3);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2] && !/[lsz]$/.test(stem)) stem = stem.slice(0, -1);
      else if (wordsDict && wordsDict[stem + 'e']) stem = stem + 'e';
      return stem;
    }
    if (w.endsWith('ed') && w.length > 4) {
      let stem = w.slice(0, -2);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2] && !/[lsz]$/.test(stem)) stem = stem.slice(0, -1);
      else if (wordsDict && wordsDict[stem + 'e']) stem = stem + 'e';
      return stem;
    }
    return w;
  }

  function importTokens(appData, raw, grp, st, doLem) {
    const tokens = raw.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || [];
    let added = 0, updated = 0, skippedHigher = 0;
    const convertedMap = new Map();
    const stopSet = new Set(appData.stopWords || []);

    tokens.forEach(tok => {
      const parts = CONTRACTIONS[tok] || [tok];
      parts.forEach(p => {
        const finalW = doLem ? lemmatize(p, appData.words) : p;
        if (!finalW) return;
        if (doLem && finalW !== p) convertedMap.set(p, finalW);
        stopSet.delete(finalW);
        const existing = appData.words[finalW];
        if (!existing) {
          appData.words[finalW] = { status: st, group: grp };
          added++;
        } else if (GROUP_RANK[existing.group] < GROUP_RANK[grp] && GROUP_RANK[grp] <= 3) {
          skippedHigher++;
        } else if (existing.status !== st || existing.group !== grp) {
          appData.words[finalW] = { status: st, group: grp };
          updated++;
        }
      });
    });

    appData.stopWords = [...stopSet];
    return { added, updated, skippedHigher, convertedMap };
  }

  function analyzeText(appData, text) {
    const rawMatches = text.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) || [];
    const stopSet = new Set(appData.stopWords || []);
    let totalTokens = 0, knownTokens = 0, newTokens = 0, ignTokens = 0;
    const newFreq = new Map();
    const ignFreq = new Map();

    rawMatches.forEach((rawTok, idx) => {
      const lower = rawTok.toLowerCase();
      const isMidCapital = idx > 0 && /^[A-Z][a-z]+$/.test(rawTok) && !appData.words[lemmatize(lower, appData.words)];
      if (isMidCapital) return;
      const parts = CONTRACTIONS[lower] || [lower];
      parts.forEach(p => {
        const base = lemmatize(p, appData.words);
        if (!base || stopSet.has(base)) return;
        totalTokens++;
        const entry = appData.words[base];
        if (entry) {
          if (entry.status === 'known') knownTokens++;
          else { newTokens++; newFreq.set(base, (newFreq.get(base) || 0) + 1); }
        } else {
          ignTokens++;
          ignFreq.set(base, (ignFreq.get(base) || 0) + 1);
        }
      });
    });

    if (totalTokens === 0) return null;
    const pctKnown = +((knownTokens / totalTokens) * 100).toFixed(1);
    const pctNew = +((newTokens / totalTokens) * 100).toFixed(1);
    const pctIgn = +(100 - pctKnown - pctNew).toFixed(1);
    return { totalTokens, knownTokens, newTokens, ignTokens, pctKnown, pctNew, pctIgn, newFreq, ignFreq };
  }

  return {
    GROUP_RANK,
    getDefaultData,
    migratePayload,
    migrateOldData,
    lemmatize,
    importTokens,
    analyzeText
  };
})();
