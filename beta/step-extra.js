// Step Tracker V6.1 — Nhật ký học tập (Tab 1)
window.StepExtra = {
  renderLogs() {
    const db = EP.loadDB();
    const el = document.getElementById("log-list");
    if (!el) return;
    if (!db.logs || !db.logs.length) {
      el.innerHTML = `<p style="color:#555;">Chưa có nhật ký nào. Hãy thêm phiên học đầu tiên của bạn!</p>`;
      return;
    }
    el.innerHTML = db.logs.slice().reverse().map((l, idx) => `
      <div class="lesson-row">
        <div><strong>${l.date}</strong> — ${l.topic} <span class="status-pill status-open">${l.minutes} phút</span></div>
        <button class="btn-danger" style="padding:4px 8px;font-size:0.78rem;" onclick="StepExtra.deleteLog(${db.logs.length - 1 - idx})">Xóa</button>
      </div>
    `).join("");
  },
  addLog() {
    const topicEl = document.getElementById("log-topic");
    const minEl = document.getElementById("log-minutes");
    const topic = (topicEl.value || "").trim();
    const minutes = Math.max(1, Number(minEl.value) || 30);
    if (!topic) { alert("Vui lòng nhập nội dung đã học!"); return; }
    const db = EP.loadDB();
    db.logs.push({ date: EP.formatDateVN(), topic, minutes });
    EP.saveDB(db);
    topicEl.value = "";
    this.renderLogs();
  },
  deleteLog(index) {
    if (!confirm("Bạn có chắc chắn muốn xóa dòng nhật ký này?")) return;
    const db = EP.loadDB();
    db.logs.splice(index, 1);
    EP.saveDB(db);
    this.renderLogs();
  }
};
