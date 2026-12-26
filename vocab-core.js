/* ==========================================================================
   95/5 VOCAB TRACKER V5.1 - TOKENIZER, LEMMATIZER, CONTRACTION SPLITTER,
   FILE PARSER (TXT / PDF / DOCX) & TWO-WAREHOUSE STORAGE ENGINE
   ========================================================================== */

(function () {
  'use strict';

  const CONTRACTIONS = {
    "isn't": ['be', 'not'],
    "aren't": ['be', 'not'],
    "wasn't": ['be', 'not'],
    "weren't": ['be', 'not'],
    "don't": ['do', 'not'],
    "doesn't": ['do', 'not'],
    "didn't": ['do', 'not'],
    "won't": ['will', 'not'],
    "wouldn't": ['would', 'not'],
    "can't": ['can', 'not'],
    "cannot": ['can', 'not'],
    "couldn't": ['could', 'not'],
    "shouldn't": ['should', 'not'],
    "haven't": ['have', 'not'],
    "hasn't": ['have', 'not'],
    "hadn't": ['have', 'not'],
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

  const IRREGULAR_LEMMAS = {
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
    left: 'leave', leaves: 'leave', leaving: 'leave',
    men: 'man', women: 'woman', children: 'child', people: 'person', feet: 'foot', teeth: 'tooth'
  };

  function lemmatizeWord(raw) {
    const w = raw.toLowerCase().replace(/^'+|'+$/g, '');
    if (!w) return '';
    if (IRREGULAR_LEMMAS[w]) return IRREGULAR_LEMMAS[w];
    if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
    if (w.length > 4 && (w.endsWith('ches') || w.endsWith('shes') || w.endsWith('xes') || w.endsWith('sses'))) {
      return w.slice(0, -2);
    }
    if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) {
      return w.slice(0, -1);
    }
    if (w.length > 5 && w.endsWith('ied')) return w.slice(0, -3) + 'y';
    if (w.length > 4 && w.endsWith('ed')) {
      const stem = w.slice(0, -2);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) return stem.slice(0, -1);
      return stem;
    }
    if (w.length > 5 && w.endsWith('ing')) {
      const stem = w.slice(0, -3);
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) return stem.slice(0, -1);
      return stem;
    }
    return w;
  }

  function tokenizeAndAnalyze(text) {
    const db = EP_Core.getMasterDB();
    const knownSet = new Set((db.vocab && db.vocab.knownWords) || []);
    const ignoredSet = new Set((db.vocab && db.vocab.ignoredWords) || []);

    const normalizedText = String(text || '').replace(/[’‘]/g, "'");
    const sentences = normalizedText.split(/[.!?;\n\r]+/);

    const freqMap = {};
    let totalTokens = 0;
    let knownTokens = 0;
    let ignoredTokens = 0;

    sentences.forEach((sentence) => {
      const matches = sentence.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g);
      if (!matches) return;

      matches.forEach((rawToken, idx) => {
        const lower = rawToken.toLowerCase();
        // Skip mid-sentence capitalized proper nouns
        if (idx > 0 && /^[A-Z][a-z]+/.test(rawToken) && !CONTRACTIONS[lower]) {
          return;
        }

        const expanded = CONTRACTIONS[lower] || [lemmatizeWord(lower)];
        expanded.forEach((lemma) => {
          if (!lemma || lemma.length < 2) return;
          totalTokens++;
          if (knownSet.has(lemma)) {
            knownTokens++;
          } else if (ignoredSet.has(lemma)) {
            ignoredTokens++;
          } else {
            freqMap[lemma] = (freqMap[lemma] || 0) + 1;
          }
        });
      });
    });

    const unknownList = Object.entries(freqMap)
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));

    const coverage = totalTokens > 0
      ? (((knownTokens + ignoredTokens) / totalTokens) * 100)
      : 0;

    return {
      totalTokens,
      knownTokens,
      ignoredTokens,
      coverage,
      unknownList
    };
  }

  function commitBatchDecisions(allCandidateWords, decisionsMap) {
    const db = EP_Core.getMasterDB();
    const knownSet = new Set(db.vocab.knownWords || []);
    const ignoredSet = new Set(db.vocab.ignoredWords || []);

    let addedKnown = 0;
    let addedIgnored = 0;

    allCandidateWords.forEach((w) => {
      const choice = decisionsMap[w];
      if (choice === 'known') {
        ignoredSet.delete(w);
        if (!knownSet.has(w)) {
          knownSet.add(w);
          addedKnown++;
        }
      } else {
        // Explicit 'ignore' OR unmarked default -> Kho 2 (Ignored)
        knownSet.delete(w);
        if (!ignoredSet.has(w)) {
          ignoredSet.add(w);
          addedIgnored++;
        }
      }
    });

    db.vocab.knownWords = Array.from(knownSet).sort();
    db.vocab.ignoredWords = Array.from(ignoredSet).sort();
    EP_Core.saveMasterDB(db);
    return { addedKnown, addedIgnored };
  }

  function moveWordBetweenBanks(word, targetBank) {
    const db = EP_Core.getMasterDB();
    const knownSet = new Set(db.vocab.knownWords || []);
    const ignoredSet = new Set(db.vocab.ignoredWords || []);

    knownSet.delete(word);
    ignoredSet.delete(word);

    if (targetBank === 'known') knownSet.add(word);
    else if (targetBank === 'ignored') ignoredSet.add(word);

    db.vocab.knownWords = Array.from(knownSet).sort();
    db.vocab.ignoredWords = Array.from(ignoredSet).sort();
    EP_Core.saveMasterDB(db);
  }

  async function extractTextFromFile(file) {
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.txt')) {
      return await file.text();
    }
    if (name.endsWith('.pdf')) {
      if (!window.pdfjsLib) throw new Error('Không tìm thấy thư viện libs/pdf.min.js');
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'libs/pdf.worker.min.js';
      const buf = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
      let full = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        full += content.items.map((it) => it.str).join(' ') + '\n';
      }
      return full;
    }
    if (name.endsWith('.docx')) {
      if (!window.mammoth) throw new Error('Không tìm thấy thư viện libs/mammoth.browser.min.js');
      const buf = await file.arrayBuffer();
      const res = await window.mammoth.extractRawText({ arrayBuffer: buf });
      return res.value || '';
    }
    throw new Error('Chỉ hỗ trợ định dạng .txt, .pdf hoặc .docx');
  }

  window.VocabCore = {
    tokenizeAndAnalyze,
    commitBatchDecisions,
    moveWordBetweenBanks,
    extractTextFromFile
  };
})();
