// Step Tracker V6.1 BETA Mirror Controller
window.StepUI = {
  weekOffset: 0,
  activeGroupId: null,

  tab(n) {
    [1,2,3,4].forEach(i => {
      document.getElementById("sec-" + i).style.display = i === n ? "block" : "none";
      document.getElementById("t" + i).classList.toggle("active", i === n);
    });
  },

  shiftWeek(d) {
    if (d === 0) this.weekOffset = 0;
    else this.weekOffset += d;
    this.renderGrid();
  },

  parseVN(str) {
    const [dd, mm, yyyy] = (str || "19/10/2026").split("/").map(Number);
    return new Date(Date.UTC(yyyy, (mm || 1) - 1, dd || 1));
  },

  fmtUTC(dt) {
    const dd = String(dt.getUTCDate()).padStart(2, "0");
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const yy = dt.getUTCFullYear();
    return `${dd}/${mm}/${yy}`;
  },

  renderGrid() {
    const db = EP.loadDB();
    const minSlot = db.config.slotMinutes || 25;
    let totalGood = 0, daysSet = new Set(), todayGood = 0;
    const today = EP.todayVN();
    Object.entries(db.grid || {}).forEach(([d, r]) => {
      const c = Object.values(r || {}).filter(v => v === "Good").length;
      if (c > 0) { daysSet.add(d); totalGood += c; }
      if (d === today) todayGood += c;
    });
    const totalH = (totalGood * minSlot / 60).toFixed(1);
    document.getElementById("st-total-h").textContent = `${totalH} giờ`;
    document.getElementById("st-days").textContent = `${daysSet.size} ngày`;
    document.getElementById("st-200h").textContent = `${totalH} / 200h (Mốc 200h)`;

    // Tính tuần hiện tại theo thứ Hai gần nhất
    const now = new Date();
    const utcNow = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const dow = (utcNow.getUTCDay() + 6) % 7;
    const mon = new Date(utcNow.getTime() - dow * 86400000 + this.weekOffset * 7 * 86400000);
    const sun = new Date(mon.getTime() + 6 * 86400000);
    document.getElementById("week-label").textContent = `Tuần (${this.fmtUTC(mon)} – ${this.fmtUTC(sun)})`;

    const slots = db.slots.filter(s => s.enabled);
    const daysVN = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"];
    let html = `<thead><tr><th>Thứ / Ngày</th>` + slots.map(s =>
      `<th style="background:${s.color || '#002D62'}">${s.where}<br><small>${s.name} · ${s.course}</small></th>`
    ).join("") + `<th>Giờ</th></tr></thead><tbody>`;

    for (let i = 0; i < 7; i++) {
      const dt = new Date(mon.getTime() + i * 86400000);
      const ds = this.fmtUTC(dt);
      const row = (db.grid && db.grid[ds]) || {};
      let goodCnt = 0;
      html += `<tr><td><strong>${daysVN[i]}</strong><br><small style="color:#64748B">${ds}</small></td>`;
      slots.forEach(s => {
        const val = row[s.id] || "";
        if (val === "Good") goodCnt++;
        html += `<td><select class="cell-sel st-${val}" onchange="StepUI.setCell('${ds}', ${s.id}, this.value)">
          <option value="" ${val===""?"selected":""}>-</option>
          <option value="Good" ${val==="Good"?"selected":""}>Good</option>
          <option value="Inprocess" ${val==="Inprocess"?"selected":""}>Inprocess</option>
          <option value="Bad" ${val==="Bad"?"selected":""}>Bad</option>
          <option value="Ignore" ${val==="Ignore"?"selected":""}>Ignore</option>
        </select></td>`;
      });
      html += `<td><strong>${(goodCnt * minSlot / 60).toFixed(1)}h</strong></td></tr>`;
    }
    html += `</tbody>`;
    document.getElementById("grid-table").innerHTML = html;
  },

  setCell(dateStr, slotId, val) {
    const db = EP.loadDB();
    db.grid[dateStr] = db.grid[dateStr] || {};
    db.grid[dateStr][slotId] = val;
    EP.saveDB(db);
    this.renderGrid();
  },

  renderGroups() {
    const db = EP.loadDB();
    const groups = db.groups || [];
    if (!this.activeGroupId && groups.length) this.activeGroupId = groups[0].id;
    const active = groups.find(g => g.id === this.activeGroupId) || groups[0];

    document.getElementById("group-pills").innerHTML = groups.map(g => {
      const doneSt = (g.stages || []).filter(s => s.lessons.length && s.lessons.every(l => l.done)).length;
      return `<button class="group-pill ${g.id === active.id ? 'active' : ''}" onclick="StepUI.activeGroupId='${g.id}';StepUI.renderGroups();">
        <span style="width:9px;height:9px;border-radius:50%;background:${g.color}"></span>${g.name} <small>${doneSt}/${g.stages.length} GĐ</small>
      </button>`;
    }).join("");

    document.getElementById("stages-area").innerHTML = (active.stages || []).map((st, si) => {
      const total = st.lessons.length || 1;
      const done = st.lessons.filter(l => l.done).length;
      const pct = Math.round(done / total * 100);
      const unlocked = si === 0 || (active.stages[si-1].lessons.length && active.stages[si-1].lessons.every(l => l.done));
      return `<div class="stage-box ${unlocked ? '' : 'locked'}">
        <div class="stage-head">
          <div><strong>${st.title}</strong> <span class="badge-ver" style="background:#E2E8F0;color:#002D62">${unlocked ? pct+'%' : '🔒 Khóa'}</span></div>
          <button class="btn btn-sm" onclick="StepUI.toggleStage(${si})">${st.collapsed ? '▸ Mở' : '▾ Ẩn'}</button>
        </div>
        <div class="stage-body ${st.collapsed ? 'hidden' : ''}">
          ${st.lessons.map((l, li) => `
            <div class="lesson-item">
              <label style="display:flex;align-items:center;gap:8px;cursor:${unlocked?'pointer':'not-allowed'}">
                <input type="checkbox" ${l.done?'checked':''} ${unlocked?'':'disabled'} onchange="StepUI.toggleLesson(${si},${li})" />
                <span style="${l.done?'text-decoration:line-through;color:#64748B':''}">${l.title}</span>
              </label>
            </div>
          `).join("")}
        </div>
      </div>`;
    }).join("");
  },

  toggleStage(si) {
    const db = EP.loadDB();
    const g = db.groups.find(x => x.id === this.activeGroupId);
    g.stages[si].collapsed = !g.stages[si].collapsed;
    EP.saveDB(db);
    this.renderGroups();
  },

  collapseAll(c) {
    const db = EP.loadDB();
    const g = db.groups.find(x => x.id === this.activeGroupId);
    g.stages.forEach(s => s.collapsed = c);
    EP.saveDB(db);
    this.renderGroups();
  },

  toggleLesson(si, li) {
    const db = EP.loadDB();
    const g = db.groups.find(x => x.id === this.activeGroupId);
    g.stages[si].lessons[li].done = !g.stages[si].lessons[li].done;
    EP.saveDB(db);
    this.renderGroups();
  },

  renderExams() {
    const db = EP.loadDB();
    const el = document.getElementById("exam-list");
    if (!db.exams.length) { el.innerHTML = `<p style="color:#64748B">Chưa có bản ghi thi kiểm tra mốc 200h nào.</p>`; return; }
    el.innerHTML = db.exams.map(e => `<div class="lesson-item"><strong>${e.hour}h</strong> — ${e.name} — <b>${e.score}</b> <small>${e.date}</small></div>`).join("");
  },

  addExam() {
    const hour = document.getElementById("ex-hour").value;
    const name = document.getElementById("ex-name").value.trim();
    const score = document.getElementById("ex-score").value.trim();
    if (!name || !score) { alert("Nhập đủ tên đề thi và điểm số!"); return; }
    const db = EP.loadDB();
    db.exams.push({ hour, name, score, date: EP.todayVN() });
    EP.saveDB(db);
    document.getElementById("ex-name").value = "";
    document.getElementById("ex-score").value = "";
    this.renderExams();
  },

  renderCfg() {
    const db = EP.loadDB();
    document.getElementById("cfg-w1").value = db.config.week1Start || "19/10/2026";
    document.getElementById("cfg-min").value = db.config.slotMinutes || 25;
    document.getElementById("cfg-goal").value = db.config.weeklyGoalHours || 15;
    document.getElementById("slot-cfg-list").innerHTML = db.slots.map((s, i) => `
      <div class="lesson-item">
        <span>#${s.id} <b>${s.where}</b> — ${s.name} (${s.course})</span>
        <label><input type="checkbox" ${s.enabled?'checked':''} onchange="StepUI.toggleSlot(${i})" /> On</label>
      </div>
    `).join("");
  },

  toggleSlot(i) {
    const db = EP.loadDB();
    db.slots[i].enabled = !db.slots[i].enabled;
    EP.saveDB(db);
    this.renderGrid();
  },

  saveCfg() {
    const db = EP.loadDB();
    db.config.week1Start = document.getElementById("cfg-w1").value.trim() || "19/10/2026";
    db.config.slotMinutes = Number(document.getElementById("cfg-min").value) || 25;
    db.config.weeklyGoalHours = Number(document.getElementById("cfg-goal").value) || 15;
    EP.saveDB(db);
    this.renderGrid();
    alert("Đã lưu tham số chung!");
  },

  init() {
    this.renderGrid();
    this.renderGroups();
    this.renderExams();
    this.renderCfg();
    document.getElementById("ep-sync-pill").textContent = "Drive: Đã đồng bộ (" + EP.todayVN() + ")";
  }
};
document.addEventListener("DOMContentLoaded", () => StepUI.init());
