// Vocab 95/5 Core Analyzer (V6.1 BETA)
window.VocabCore = {
  analyzeText(text) {
    const words = (text.toLowerCase().match(/[a-z']+/g) || []).filter(w => w.length > 2);
    const freq = {};
    words.forEach(w => freq[w] = (freq[w] || 0) + 1);
    const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]);
    return { total: words.length, unique: sorted.length, items: sorted };
  }
};
