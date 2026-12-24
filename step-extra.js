/* =========================================================
   ENGLISH STEP TRACKER V2.0 - STATS, LESSONS, TIMELINE & INIT
   ========================================================= */
function renderStats() {
  const box = document.getElementById('tab-stats');
  if (!box) return;
  const st = computeStats();
  const hPerBlock = getNetHoursPerBlock();
  const names = Object.keys(st.progBlocks);

  const rows = names.map(name => {
    const blocks = st.progBlocks[name] || 0;
    const hrs = +(blocks * hPerBlock).toFixed(2);
    const pct = st.totalBlocks > 0 ? Math.round((blocks / st.totalBlocks) * 100) : 0;
    return `
      <tr>
        <td><b>${name}</b></td>
        <td style="text-align:center;">${blocks}</td>
        <td style="text-align:center; font-weight:700; color:var(--navy);">${hrs}h</td>
        <td style="text-align:center;">${pct}%</td>
      </tr>`;
  }).join('');

  box.innerHTML = `
    <div class="card">
      <div class="card-header"><h2>📈 Phân Bổ Thời Gian Thực Học Theo Từng Chương Trình</h2></div>
      <table>
        <thead>
          <tr><th>Tên Chương Trình / Khóa Học</th><th style="text-align:center;">Số Blocks</th><th style="text-align:center;">Tổng Giờ Net</th><th style="text-align:center;">Tỷ Trọng</th></tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="4" style="text-align:center; color:var(--text-sub);">Chưa có dữ liệu học tập</td></tr>'}</tbody>
      </table>
    </div>`;
}

function renderLessons() {
  const box = document.getElementById('tab-lessons');
  if (!box) return;
  const rows = appState.programs.map((p, idx) => {
    const done = Number(p.completedLessons) || 0;
    const total = Number(p.totalLessons) || 1;
    const pct = Math.min(100, Math.round((done / total) * 100));
    return `
      <tr>
        <td><input type="text" value="${p.name}" onchange="updateProgram(${idx}, 'name', this.value)" style="width:100%;" /></td>
        <td style="width:90px;"><input type="number" value="${done}" min="0" onchange="updateProgram(${idx}, 'completedLessons', Number(this.value))" style="width:100%;" /></td>
        <td style="width:90px;"><input type="number" value="${total}" min="1" onchange="updateProgram(${idx}, 'totalLessons', Number(this.value))" style="width:100%;" /></td>
        <td style="width:80px; text-align:center; font-weight:700;">${pct}%</td>
        <td><input type="text" value="${p.currentNote || ''}" placeholder="Ghi chú bài đang học..." onchange="updateProgram(${idx}, 'currentNote', this.value)" style="width:100%;" /></td>
        <td style="text-align:center;"><input type="checkbox" ${p.active !== false ? 'checked' : ''} onchange="updateProgram(${idx}, 'active', this.checked)" /></td>
        <td style="text-align:center;"><button class="btn-danger btn-sm" onclick="deleteProgram(${idx})">Xóa</button></td>
      </tr>`;
  }).join('');

  box.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h2>📚 Danh Sách Giáo Trình & Khóa Học</h2>
        <button class="btn-primary btn-sm" onclick="addProgram()">➕ Thêm giáo trình mới</button>
      </div>
      <div style="overflow-x:auto;">
        <table>
          <thead>
            <tr><th>Tên Giáo Trình</th><th>Đã Xong</th><th>Tổng Bài</th><th>Tiến Độ</th><th>Ghi Chú Hiện Tại</th><th>Hiện Dashboard</th><th>Thao Tác</th></tr>
          </thead>
          <tbody>${rows || '<tr><td colspan="7" style="text-align:center; color:var(--text-sub);">Chưa có giáo trình nào. Bấm <b>+ Thêm giáo trình mới</b> để bắt đầu.</td></tr>'}</tbody>
        </table>
      </div>
    </div>`;
}

function addProgram() {
  const name = prompt('Nhập tên giáo trình / khóa học mới:');
  if (!name || !name.trim()) return;
  pushUndo();
  appState.programs.push({ name: name.trim(), completedLessons: 0, totalLessons: 50, currentNote: '', active: true });
  saveState();
  renderAll();
}

function updateProgram(idx, field, val) {
  if (!appState.programs[idx]) return;
  pushUndo();
  appState.programs[idx][field] = val;
  saveState();
  renderAll();
}

function deleteProgram(idx) {
  if (!confirm('Xóa giáo trình này?')) return;
  pushUndo();
  appState.programs.splice(idx, 1);
  saveState();
  renderAll();
}
function renderTimeline() {
  const box = document.getElementById('tab-timeline');
  if (!box) return;
  const rows = appState.milestones.map((m, idx) => `
    <tr>
      <td style="width:130px;"><input type="date" value="${m.date || getTodayISO()}" onchange="updateMilestone(${idx}, 'date', this.value)" /></td>
      <td><input type="text" value="${m.title || ''}" placeholder="Tên sự kiện / Bài test..." onchange="updateMilestone(${idx}, 'title', this.value)" style="width:100%;" /></td>
      <td><input type="text" value="${m.note || ''}" placeholder="Kết quả / Ghi chú..." onchange="updateMilestone(${idx}, 'note', this.value)" style="width:100%;" /></td>
      <td style="text-align:center;"><button class="btn-danger btn-sm" onclick="deleteMilestone(${idx})">Xóa</button></td>
    </tr>`).join('');

  box.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h2>🚩 Dòng Thời Gian & Các Cột Mốc Đáng Nhớ</h2>
        <button class="btn-primary btn-sm" onclick="addMilestone()">➕ Thêm cột mốc</button>
      </div>
      <table>
        <thead><tr><th>Ngày</th><th>Sự Kiện / Bài Test</th><th>Kết Quả & Ghi Chú</th><th>Thao Tác</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="4" style="text-align:center; color:var(--text-sub);">Chưa có cột mốc nào được ghi nhận</td></tr>'}</tbody>
      </table>
    </div>`;
}

function addMilestone() {
  pushUndo();
  appState.milestones.unshift({ date: getTodayISO(), title: 'Test đánh giá 200h', note: '' });
  saveState();
  renderTimeline();
}

function updateMilestone(idx, field, val) {
  if (!appState.milestones[idx]) return;
  pushUndo();
  appState.milestones[idx][field] = val;
  saveState();
}

function deleteMilestone(idx) {
  pushUndo();
  appState.milestones.splice(idx, 1);
  saveState();
  renderTimeline();
}

function renderSettings() {
  const box = document.getElementById('tab-settings');
  if (!box) return;
  const s = appState.settings;
  const slotRows = s.slots.map((sl, i) => `
    <tr>
      <td><b>${sl.id}</b></td>
      <td><input type="text" value="${sl.name}" onchange="updateSlotName(${i}, this.value)" style="width:100%;" /></td>
    </tr>`).join('');

  box.innerHTML = `
    <div class="card">
      <div class="card-header"><h2>⚙️ Cấu Hình Hệ Thống Học Tập</h2></div>
      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:12px; margin-bottom:14px;">
        <div><label style="font-size:12px; font-weight:700;">Mục tiêu giờ/tuần:</label><br>
          <input type="number" value="${s.targetHoursPerWeek}" onchange="updateSetting('targetHoursPerWeek', Number(this.value))" style="width:100%; margin-top:4px;" /></div>
        <div><label style="font-size:12px; font-weight:700;">Số phút mỗi Block:</label><br>
          <input type="number" value="${s.blockMinutes}" onchange="updateSetting('blockMinutes', Number(this.value))" style="width:100%; margin-top:4px;" /></div>
        <div><label style="font-size:12px; font-weight:700;">Tỷ lệ giờ thực (Net Ratio):</label><br>
          <input type="number" step="0.01" value="${+(s.netRatio).toFixed(4)}" onchange="updateSetting('netRatio', Number(this.value))" style="width:100%; margin-top:4px;" /></div>
        <div><label style="font-size:12px; font-weight:700;">Chu kỳ Test (giờ):</label><br>
          <input type="number" value="${s.milestoneStepHours}" onchange="updateSetting('milestoneStepHours', Number(this.value))" style="width:100%; margin-top:4px;" /></div>
      </div>
      <h3 style="font-size:14px; color:var(--navy); margin-bottom:8px;">Danh Sách Các Khung Giờ (Slots)</h3>
      <table><thead><tr><th style="width:80px;">Mã Slot</th><th>Tên Hiển Thị</th></tr></thead><tbody>${slotRows}</tbody></table>
    </div>`;
}

function updateSetting(key, val) {
  if (!val || val <= 0) return;
  pushUndo();
  appState.settings[key] = val;
  saveState();
  renderAll();
}

function updateSlotName(idx, val) {
  if (!val.trim()) return;
  pushUndo();
  appState.settings.slots[idx].name = val.trim();
  saveState();
  renderAll();
}

function switchTab(tabId, btnEl) {
  activeTab = tabId;
  document.querySelectorAll('.tab-pane').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
  const target = document.getElementById('tab-' + tabId);
  if (target) target.classList.add('active');
  if (btnEl) btnEl.classList.add('active');
}

function switchTabByName(tabId) {
  const btns = document.querySelectorAll('.nav-btn');
  const map = ['dash', 'log', 'stats', 'lessons', 'timeline', 'settings'];
  const idx = map.indexOf(tabId);
  switchTab(tabId, btns[idx] || null);
}

function renderAll() {
  renderDashboard();
  renderWeeklyLog();
  renderStats();
  renderLessons();
  renderTimeline();
  renderSettings();
}

window.addEventListener('DOMContentLoaded', () => {
  loadState();
  const inp = document.getElementById('asOfDateInput');
  if (inp) inp.value = asOfDate;
  renderAll();
  if (window.DriveSync) {
    window.DriveSync.init({
      fileName: DRIVE_DATA_FILE,
      getLocalData: () => appState,
      applyRemoteData: (remoteObj) => {
        appState = migrateState(remoteObj);
        saveState(true);
        selectedWeekIdx = Math.max(0, appState.weeks.length - 1);
        renderAll();
      }
    });
  }
});
