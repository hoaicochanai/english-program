// SM-2 Review App (V6.1 BETA)
window.ReviewApp = {
  idx: 0,
  revealed: false,

  render() {
    const db = EP.loadDB();
    const cards = db.flashcards || [];
    document.getElementById("review-count").textContent = `${cards.length} thẻ`;
    const box = document.getElementById("review-stage");
    if (!cards.length) {
      box.innerHTML = `<p>Chưa có thẻ từ nào. Hãy thêm từ mới bên dưới hoặc lấy từ Phân Tích 95/5!</p>`;
      return;
    }
    if (this.idx >= cards.length) this.idx = 0;
    const c = cards[this.idx];
    box.innerHTML = `
      <div style="font-size:2rem;font-weight:800;color:#002D62;margin-bottom:10px;">${c.word}</div>
      ${this.revealed ? `
        <div style="font-size:1.2rem;font-weight:600;margin-bottom:8px;">${c.meaning}</div>
        <div style="color:#475569;font-style:italic;margin-bottom:18px;">"${c.example || ''}"</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;">
          <button class="btn-danger" onclick="ReviewApp.rate(1)">Quên (1 ngày)</button>
          <button class="btn-secondary" onclick="ReviewApp.rate(3)">Khó</button>
          <button class="btn-primary" onclick="ReviewApp.rate(4)">Tốt</button>
          <button class="btn-primary" style="background:#15803D;border-color:#15803D;" onclick="ReviewApp.rate(5)">Dễ</button>
        </div>
      ` : `<button class="btn-primary" onclick="ReviewApp.revealed=true;ReviewApp.render();">👁️ Hiện nghĩa & ví dụ</button>`}
    `;
    EP.updateSyncStatus("Đã sẵn sàng • " + EP.formatDateVN());
  },

  rate(quality) {
    const db = EP.loadDB();
    const c = db.flashcards[this.idx];
    if (quality < 3) { c.reps = 0; c.interval = 1; }
    else {
      c.reps = (c.reps || 0) + 1;
      if (c.reps === 1) c.interval = 1;
      else if (c.reps === 2) c.interval = 6;
      else c.interval = Math.round((c.interval || 1) * (c.ease || 2.5));
      c.ease = Math.max(1.3, (c.ease || 2.5) + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
    }
    const next = new Date();
    next.setDate(next.getDate() + c.interval);
    c.due = EP.formatDateVN(next);
    EP.saveDB(db);
    this.revealed = false;
    this.idx = (this.idx + 1) % db.flashcards.length;
    this.render();
  },

  addCard() {
    const w = document.getElementById("new-word").value.trim();
    const m = document.getElementById("new-meaning").value.trim();
    const e = document.getElementById("new-example").value.trim();
    if (!w || !m) { alert("Vui lòng nhập từ vựng và nghĩa!"); return; }
    const db = EP.loadDB();
    db.flashcards.push({ id: "fc-" + Date.now(), word: w, meaning: m, example: e, ease: 2.5, interval: 1, reps: 0, due: EP.formatDateVN() });
    EP.saveDB(db);
    document.getElementById("new-word").value = "";
    document.getElementById("new-meaning").value = "";
    document.getElementById("new-example").value = "";
    this.render();
  }
};

document.addEventListener("DOMContentLoaded", () => ReviewApp.render());
