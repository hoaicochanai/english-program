/* =========================================================
   ENGLISH REVIEW TRACKER V2.0 - SM-2 SUNDAY ENGINE & SYNC
   ========================================================= */
const REV_STORAGE_KEY = 'english_review_tracker_v2';
const REV_DRIVE_FILE = 'English_Review_Tracker_Data.json';

let reviewState = {
  version: '2.0',
  lastUpdated: 0,
  items: []
};

function getTodayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function formatDateVN(iso) {
  if (!iso || typeof iso !== 'string') return '';
  const p = iso.split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso;
}

function addDaysISO(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
}

function getUpcomingSundayISO(fromISO) {
  const [y, m, d] = fromISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay(); // 0 = Chủ Nhật
  const diff = day === 0 ? 0 : 7 - day;
  return addDaysISO(fromISO, diff);
}

function migrateReviewState(raw) {
  const base = { version: '2.0', lastUpdated: 0, items: [] };
  if (!raw || typeof raw !== 'object') return base;
  base.lastUpdated = Number(raw.lastUpdated || 0);
  const list = Array.isArray(raw.items) ? raw.items : (Array.isArray(raw) ? raw : []);
  base.items = list.map((it, idx) => ({
    id: it.id || ('REV_' + Date.now() + '_' + idx),
    course: String(it.course || it.group || 'Chung').trim(),
    title: String(it.title || it.name || 'Bài học chưa đặt tên').trim(),
    slot: String(it.slot || 'Slot Sáng CN').trim(),
    learnDate: it.learnDate || getTodayISO(),
    nextReview: it.nextReview || addDaysISO(it.learnDate || getTodayISO(), 1),
    interval: Number(it.interval) || 1,
    ease: Number(it.ease) || 2.5,
    reps: Number(it.reps) || 0
  }));
  return base;
}

function loadReviewState() {
  try {
    const saved = localStorage.getItem(REV_STORAGE_KEY);
    reviewState = saved ? migrateReviewState(JSON.parse(saved)) : migrateReviewState(null);
  } catch (e) {
    reviewState = migrateReviewState(null);
  }
}

function saveReviewState(skipPush = false) {
  reviewState.lastUpdated = Date.now();
  localStorage.setItem(REV_STORAGE_KEY, JSON.stringify(reviewState));
  if (!skipPush && window.DriveSync) {
    window.DriveSync.scheduleAutoPush();
  }
}

function addReviewItem() {
  const course = document.getElementById('inCourse').value.trim() || 'Chung';
  const title = document.getElementById('inTitle').value.trim();
  const learnDate = document.getElementById('inLearnDate').value || getTodayISO();
  const slot = document.getElementById('inSlot').value.trim() || 'Slot Sáng CN';

  if (!title) return alert('Vui lòng nhập Tên bài học!');

  reviewState.items.unshift({
    id: 'REV_' + Date.now(),
    course,
    title,
    slot,
    learnDate,
    nextReview: addDaysISO(learnDate, 1),
    interval: 1,
    ease: 2.5,
    reps: 0
  });

  document.getElementById('inTitle').value = '';
  saveReviewState();
  renderReviewAll();
}

function gradeReviewItem(id, remembered) {
  const item = reviewState.items.find(x => x.id === id);
  if (!item) return;
  const today = getTodayISO();

  if (remembered) {
    if (item.reps === 0) item.interval = 3;
    else if (item.reps === 1) item.interval = 7;
    else item.interval = Math.round(item.interval * item.ease);
    item.reps += 1;
    item.ease = Math.min(3.0, +(item.ease + 0.1).toFixed(2));
  } else {
    item.reps = 0;
    item.interval = 1;
    item.ease = Math.max(1.3, +(item.ease - 0.2).toFixed(2));
  }

  item.nextReview = addDaysISO(today, item.interval);
  saveReviewState();
  renderReviewAll();
}
function deleteReviewItem(id) {
  if (!confirm('Xóa bài học này khỏi danh sách ôn tập?')) return;
  reviewState.items = reviewState.items.filter(x => x.id !== id);
  saveReviewState();
  renderReviewAll();
}

function renderReviewAll() {
  const today = getTodayISO();
  const targetSunday = getUpcomingSundayISO(today);
  const dueItems = reviewState.items.filter(it => it.nextReview <= targetSunday);

  document.getElementById('kpiDueCount').textContent = `${dueItems.length} bài`;
  document.getElementById('kpiTotalCount').textContent = `${reviewState.items.length} bài`;
  document.getElementById('kpiMasteredCount').textContent = `${reviewState.items.filter(it => it.interval >= 30).length} bài`;
  document.getElementById('sundayTargetLabel').textContent = `Mốc Chủ Nhật: ${formatDateVN(targetSunday)}`;

  const dueBox = document.getElementById('sundayDueBox');
  if (dueItems.length === 0) {
    dueBox.innerHTML = `<div style="color:var(--text-sub); font-size:13px;">🎉 Tuyệt vời! Không còn bài nào tồn đọng cho Chủ Nhật (${formatDateVN(targetSunday)}).</div>`;
  } else {
    const groups = {};
    dueItems.forEach(it => {
      const key = it.slot || 'Slot Sáng CN';
      if (!groups[key]) groups[key] = [];
      groups[key].push(it);
    });
    dueBox.innerHTML = Object.keys(groups).map(slotName => {
      const rows = groups[slotName].map(it => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; border-top:1px dashed var(--border-color); gap:8px; flex-wrap:wrap;">
          <div>
            <span class="badge-wait">${it.course}</span> <b>${it.title}</b>
            <span style="font-size:11px; color:var(--text-sub);">(Hạn gốc: ${formatDateVN(it.nextReview)} • Chu kỳ ${it.interval} ngày)</span>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="btn-ok btn-sm" onclick="gradeReviewItem('${it.id}', true)">✅ Nhớ tốt</button>
            <button class="btn-danger btn-sm" onclick="gradeReviewItem('${it.id}', false)">🔁 Ôn lại</button>
          </div>
        </div>`).join('');
      return `
        <div class="sunday-group">
          <div class="sunday-group-head">
            <strong style="color:var(--navy);">📌 ${slotName}</strong>
            <span class="badge-due">${groups[slotName].length} bài cần ôn</span>
          </div>
          ${rows}
        </div>`;
    }).join('');
  }

  const kw = (document.getElementById('searchReview').value || '').toLowerCase().trim();
  const stFilter = document.getElementById('filterStatus').value;
  const filtered = reviewState.items.filter(it => {
    const matchText = !kw || it.title.toLowerCase().includes(kw) || it.course.toLowerCase().includes(kw) || it.slot.toLowerCase().includes(kw);
    if (!matchText) return false;
    if (stFilter === 'due') return it.nextReview <= targetSunday;
    if (stFilter === 'upcoming') return it.nextReview > targetSunday;
    return true;
  });

  const tbody = document.getElementById('reviewTableBody');
  tbody.innerHTML = filtered.map(it => {
    const isDue = it.nextReview <= targetSunday;
    const statusBadge = isDue
      ? `<span class="badge-due">Ôn CN (${formatDateVN(it.nextReview)})</span>`
      : `<span class="badge-ok">${formatDateVN(it.nextReview)}</span>`;
    return `
      <tr>
        <td><b>${it.course}</b></td>
        <td>${it.title}</td>
        <td>${it.slot}</td>
        <td>${formatDateVN(it.learnDate)}</td>
        <td>${statusBadge}</td>
        <td>${it.interval} ngày (Lần ${it.reps})</td>
        <td>
          <button class="btn-ok btn-sm" onclick="gradeReviewItem('${it.id}', true)">✅ Nhớ</button>
          <button class="btn-danger btn-sm" onclick="deleteReviewItem('${it.id}')">Xóa</button>
        </td>
      </tr>`;
  }).join('') || `<tr><td colspan="7" style="text-align:center; color:var(--text-sub);">Chưa có bài học nào trong kho ôn tập</td></tr>`;
}

function toggleGuide() {
  const el = document.getElementById('guidePanel');
  if (el) el.classList.toggle('open');
}

function exportReviewJSON() {
  const blob = new Blob([JSON.stringify(reviewState, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `English_Review_Tracker_V2_${getTodayISO()}.json`;
  a.click();
}

function importReviewJSON(ev) {
  const file = ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      reviewState = migrateReviewState(JSON.parse(e.target.result));
      saveReviewState();
      renderReviewAll();
      alert('✅ Nhập dữ liệu ôn tập JSON thành công!');
    } catch (err) {
      alert('⚠️ File JSON không hợp lệ!');
    }
  };
  reader.readAsText(file);
  ev.target.value = '';
}

function resetReviewTemplate() {
  if (!confirm('⚠️ Xóa toàn bộ danh sách ôn tập để đưa về Template trắng chuẩn?')) return;
  reviewState = migrateReviewState(null);
  saveReviewState();
  renderReviewAll();
}

window.addEventListener('DOMContentLoaded', () => {
  loadReviewState();
  const dateInp = document.getElementById('inLearnDate');
  if (dateInp) dateInp.value = getTodayISO();
  renderReviewAll();
  if (window.DriveSync) {
    window.DriveSync.init({
      fileName: REV_DRIVE_FILE,
      getLocalData: () => reviewState,
      applyRemoteData: (remoteObj) => {
        reviewState = migrateReviewState(remoteObj);
        saveReviewState(true);
        renderReviewAll();
      }
    });
  }
});
