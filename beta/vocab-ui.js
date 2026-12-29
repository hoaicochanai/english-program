// Vocab 95/5 UI Controller (V6.1 BETA)
window.VocabUI = {
  analyze() {
    const text = document.getElementById("vocab-input").value || "";
    if (!text.trim()) { alert("Vui lòng dán đoạn văn tiếng Anh!"); return; }
    const res = VocabCore.analyzeText(text);
    document.getElementById("vocab-result-card").style.display = "block";
    document.getElementById("vocab-stats").innerHTML = `Tổng số từ: <strong>${res.total}</strong> • Số từ duy nhất: <strong>${res.unique}</strong>`;
    document.getElementById("vocab-list").innerHTML = res.items.slice(0, 40).map(([w, c]) =>
      `<button class="btn-secondary" style="font-size:0.84rem;" onclick="VocabUI.sendToSM2('${w}')">${w} (${c}) ＋</button>`
    ).join("");
  },
  sendToSM2(word) {
    const db = EP.loadDB();
    if (db.flashcards.some(f => f.word.toLowerCase() === word.toLowerCase())) {
      alert(`Từ "${word}" đã có trong hàng đợi SM-2!`);
      return;
    }
    db.flashcards.push({ id: "fc-" + Date.now(), word, meaning: "(Chưa nhập nghĩa)", example: "", ease: 2.5, interval: 1, reps: 0, due: EP.formatDateVN() });
    EP.saveDB(db);
    alert(`Đã thêm "${word}" vào Ôn tập SM-2!`);
  }
};
document.addEventListener("DOMContentLoaded", () => EP.updateSyncStatus("Đã sẵn sàng • " + EP.formatDateVN()));
