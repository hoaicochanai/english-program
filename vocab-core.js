/* =========================================================
   95/5 VOCAB TRACKER V4.0 - LEMMATIZATION & FILE PARSER CORE
   ========================================================= */
window.VocabCore = (function () {
  const IRREGULAR_VERBS = {
    am: 'be', is: 'be', are: 'be', was: 'be', were: 'be', been: 'be', being: 'be',
    has: 'have', had: 'have', having: 'have',
    does: 'do', did: 'do', done: 'do', doing: 'do',
    went: 'go', gone: 'go', goes: 'go', going: 'go',
    came: 'come', coming: 'come',
    saw: 'see', seen: 'see', seeing: 'see',
    took: 'take', taken: 'take', taking: 'take',
    made: 'make', making: 'make',
    got: 'get', gotten: 'get', getting: 'get',
    knew: 'know', known: 'know',
    thought: 'think', told: 'tell', found: 'find', gave: 'give', given: 'give',
    felt: 'feel', left: 'leave', kept: 'keep', held: 'hold', brought: 'bring',
    began: 'begin', begun: 'begin', wrote: 'write', written: 'write',
    stood: 'stand', heard: 'hear', let: 'let', meant: 'mean', set: 'set',
    met: 'meet', ran: 'run', paid: 'pay', sat: 'sit', spoke: 'speak', spoken: 'speak',
    led: 'lead', read: 'read', grew: 'grow', grown: 'grow', lost: 'lose',
    fell: 'fall', fallen: 'fall', sent: 'send', built: 'build', understood: 'understand',
    drew: 'draw', drawn: 'draw', broke: 'break', broken: 'break', spent: 'spend',
    cut: 'cut', rose: 'rise', risen: 'rise', drove: 'drive', driven: 'drive',
    bought: 'buy', wore: 'wear', worn: 'wear', chose: 'choose', chosen: 'choose',
    ate: 'eat', eaten: 'eat', taught: 'teach', caught: 'catch', sold: 'sell',
    men: 'man', women: 'woman', children: 'child', feet: 'foot', teeth: 'tooth', mice: 'mouse', people: 'person'
  };

  const CONTRACTIONS = {
    "isn't": ['be', 'not'], "aren't": ['be', 'not'], "wasn't": ['be', 'not'], "weren't": ['be', 'not'],
    "don't": ['do', 'not'], "doesn't": ['do', 'not'], "didn't": ['do', 'not'],
    "haven't": ['have', 'not'], "hasn't": ['have', 'not'], "hadn't": ['have', 'not'],
    "won't": ['will', 'not'], "wouldn't": ['would', 'not'], "can't": ['can', 'not'], "cannot": ['can', 'not'],
    "couldn't": ['could', 'not'], "shouldn't": ['should', 'not'], "mustn't": ['must', 'not'],
    "i'm": ['i', 'be'], "you're": ['you', 'be'], "we're": ['we', 'be'], "they're": ['they', 'be'],
    "he's": ['he', 'be'], "she's": ['she', 'be'], "it's": ['it', 'be'], "that's": ['that', 'be'],
    "i've": ['i', 'have'], "you've": ['you', 'have'], "we've": ['we', 'have'], "they've": ['they', 'have'],
    "i'll": ['i', 'will'], "you'll": ['you', 'will'], "he'll": ['he', 'will'], "she'll": ['she', 'will'],
    "we'll": ['we', 'will'], "they'll": ['they', 'will'],
    "i'd": ['i', 'would'], "you'd": ['you', 'would'], "he'd": ['he', 'would'], "she'd": ['she', 'would']
  };

  function lemmatizeSingle(word) {
    let w = word.toLowerCase().replace(/^'+|'+$/g, '');
    if (!w || !/^[a-z]+$/.test(w)) return '';
    if (IRREGULAR_VERBS[w]) return IRREGULAR_VERBS[w];
    if (w.length <= 3) return w;

    if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('ied') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('es') && /(ches|shes|sses|xes|zes)$/.test(w)) return w.slice(0, -2);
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

  function tokenizeAndLemmatize(text) {
    const rawTokens = String(text || '').toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || [];
    const result = [];
    rawTokens.forEach((tok) => {
      if (CONTRACTIONS[tok]) {
        CONTRACTIONS[tok].forEach((part) => result.push(part));
      } else if (tok.endsWith("'s")) {
        const base = lemmatizeSingle(tok.slice(0, -2));
        if (base) result.push(base);
      } else {
        const lemma = lemmatizeSingle(tok);
        if (lemma) result.push(lemma);
      }
    });
    return result;
  }

  async function extractTextFromFile(file) {
    const name = file.name.toLowerCase();
    if (name.endsWith('.txt')) {
      return await file.text();
    }
    if (name.endsWith('.docx')) {
      if (!window.mammoth) throw new Error('Thư viện đọc DOCX (libs/mammoth.browser.min.js) chưa sẵn sàng.');
      const buf = await file.arrayBuffer();
      const res = await window.mammoth.extractRawText({ arrayBuffer: buf });
      return res.value || '';
    }
    if (name.endsWith('.pdf')) {
      if (!window.pdfjsLib) throw new Error('Thư viện đọc PDF (libs/pdf.min.js) chưa sẵn sàng.');
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'libs/pdf.worker.min.js';
      const buf = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        fullText += content.items.map((item) => item.str).join(' ') + '
';
      }
      return fullText;
    }
    throw new Error('Chỉ hỗ trợ định dạng .txt, .pdf hoặc .docx');
  }

  return { tokenizeAndLemmatize, extractTextFromFile };
})();
