// Step Tracker V6.1 — Main Controller
window.StepMain = {
  activeCourseId: null,

  init() {
    document.getElementById("step-today-vn").textContent = EP.formatDateVN();
    const db = EP.loadDB();
    if (db.courses && db.courses.length) this.activeCourseId = db.courses[0].id;
    this.renderCourses();
    StepExtra.renderLogs();
    EP.updateSyncStatus("Đã sẵn sàng • " + EP.formatDateVN());
  },

  switchTab(num) {
    document.getElementById("step-tab-1").style.display = num === 1 ? "block" : "none";
    document.getElementById("step-tab-2").style.display = num === 2 ? "block" : "none";
    document.getElementById("tab-btn-1").classList.toggle("active", num === 1);
    document.getElementById("tab-btn-2").classList.toggle("active", num === 2);
  },

  selectCourse(id) {
    this.activeCourseId = id;
    this.renderCourses();
  },

  toggleStageCollapse(stageIdx) {
    const db = EP.loadDB();
    const course = db.courses.find(c => c.id === this.activeCourseId);
    if (!course) return;
    course.stages[stageIdx].collapsed = !course.stages[stageIdx].collapsed;
    EP.saveDB(db);
    this.renderCourses();
  },

  toggleAllStages(collapse) {
    const db = EP.loadDB();
    const course = db.courses.find(c => c.id === this.activeCourseId);
    if (!course) return;
    course.stages.forEach(s => s.collapsed = collapse);
    EP.saveDB(db);
    this.renderCourses();
  },

  toggleLesson(stageIdx, lessonIdx) {
    const db = EP.loadDB();
    const course = db.courses.find(c => c.id === this.activeCourseId);
    if (!course || !StepCore.isStageUnlocked(course, stageIdx)) return;
    const lesson = course.stages[stageIdx].lessons[lessonIdx];
    lesson.done = !lesson.done;
    lesson.date = lesson.done ? EP.formatDateVN() : "";
    EP.saveDB(db);
    this.renderCourses();
  },

  renderCourses() {
    const db = EP.loadDB();
    const pillsEl = document.getElementById("course-pills");
    const stagesEl = document.getElementById("stages-container");
    if (!db.courses || !db.courses.length) return;
    const active = db.courses.find(c => c.id === this.activeCourseId) || db.courses[0];
    this.activeCourseId = active.id;

    pillsEl.innerHTML = db.courses.map(c => {
      const p = StepCore.getCourseProgress(c);
      return `<div class="course-pill ${c.id === active.id ? 'active' : ''}" onclick="StepMain.selectCourse('${c.id}')">
        <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${c.color || '#002D62'};"></span>
        <span>📁 ${c.name}</span>
        <span class="status-pill status-open">${p.doneStages}/${p.totalStages} GĐ</span>
      </div>`;
    }).join("");

    stagesEl.innerHTML = active.stages.map((st, sIdx) => {
      const prog = StepCore.getStageProgress(st);
      const unlocked = StepCore.isStageUnlocked(active, sIdx);
      const collapsed = !!st.collapsed;
      const badge = prog.pct === 100
        ? `<span class="status-pill status-done">✓ Hoàn thành 100%</span>`
        : (unlocked ? `<span class="status-pill status-open">Đang mở (${prog.pct}%)</span>` : `<span class="status-pill status-lock">🔒 Khóa (cần 100% GĐ trước)</span>`);

      const lessonsHtml = (st.lessons || []).map((l, lIdx) => `
        <div class="lesson-row">
          <label style="display:flex;align-items:center;gap:8px;cursor:${unlocked ? 'pointer' : 'not-allowed'};flex:1;">
            <input type="checkbox" ${l.done ? 'checked' : ''} ${unlocked ? '' : 'disabled'} onchange="StepMain.toggleLesson(${sIdx}, ${lIdx})" />
            <span style="${l.done ? 'text-decoration:line-through;color:#64748B;' : ''}">${l.title}</span>
          </label>
          <span style="font-size:0.8rem;color:#64748B;">${l.date || ""}</span>
        </div>
      `).join("");

      return `<div class="stage-card ${unlocked ? '' : 'locked'}">
        <div class="stage-header">
          <div>
            <strong>${st.title}</strong> ${badge}
            <div class="progress-bar" style="width:220px;"><div class="progress-fill" style="width:${prog.pct}%;background:${active.color || '#002D62'};"></div></div>
          </div>
          <button class="btn-secondary" onclick="StepMain.toggleStageCollapse(${sIdx})">${collapsed ? '▸ Mở' : '▾ Ẩn'}</button>
        </div>
        <div class="stage-body ${collapsed ? 'collapsed' : ''}">${lessonsHtml}</div>
      </div>`;
    }).join("");
  }
};

document.addEventListener("DOMContentLoaded", () => StepMain.init());
