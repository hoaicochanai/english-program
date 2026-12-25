/* =========================================================
   ENGLISH REVIEW TRACKER V4.0 - SM-2 & SUNDAY GROUPING
   ========================================================= */
(function () {
  const MOD_NAME = 'review';
  let state = { items: [], lastUpdated: 0 };

  function getDefaultData() {
    return { items: [], lastUpdated: 0 };
  }

  function migrateOldData(raw) {
    if (!raw || typeof raw !== 'object') return getDefaultData();
    const list = Array.isArray(raw.items) ? raw.items : (Array.isArray(raw) ? raw : []);
    const normalized = list.map((it, idx) => ({
      id: it.id || ('rev_' + Date.now() + '_' + idx),
      course: String(it.course || 'Chung').trim(),
      title: String(it.title || 'Bài học chưa đặt tên').trim(),
      learnDate: it.learnDate || EP.todayISO(),
      slot: String(it.slot || 'Slot Sáng CN').trim(),
      interval: Math.max(1, Number(it.interval || 1)),
      ease: Number(it.ease || 2.5),
      reps: Number(it.reps || 0),
      nextReview: it.nextReview || addDaysISO(it.learnDate || EP.todayISO(), 1)
    }));
    return { items: normalized, lastUpdated: Number(raw.lastUpdated || Date.now()) };
  }

  function addDaysISO(isoStr, days) {
    const parts = (isoStr || EP.todayISO()).split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    d.setDate(d.getDate() + Number(days || 0));
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getUpcomingSundayISO() {
    const todayStr = EP.todayISO();
    const parts = todayStr.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    const dow = d.getDay();
    const diff = dow === 0 ? 0 : (7 - dow);
    d.setDate(d.getDate() + diff);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function escHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderSundayDue(sundayISO) {
    const box = document.getElementById('sundayDueBox');
    const lbl = document.getElementById('sundayTargetLabel');
    if (lbl) lbl.textContent = `Mốc Chủ Nhật: ${EP.formatDateVN(sundayISO)}`;
    if (!box) return;

    const dueItems = state.items.filter((it) => it.nextReview <= sundayISO);
    if (dueItems.length === 0) {
      box.innerHTML = '<div style="font-size:13px; color:#166534; font-weight:600;">🎉 Tuyệt vời! Không còn bài nào tồn đọng cho Chủ Nhật này.</div>';
      return;
    }

    const groups = {};
    dueItems.forEach((it) => {
      const s = it.slot || 'Slot Sáng CN';
      if (!groups[s]) groups[s] = [];
      groups[s].push(it);
    });

    box.innerHTML = Object.keys(groups).sort().map((slotName) => {
      const rows = groups[slotName].map((it) => `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding:6px 0; border-top:1px dashed var(--border-color);">
          <div>
            <span class="badge-due">Hạn: ${EP.formatDateVN(it.nextReview)}</span>
            <b style="margin-left:6px;">[${escHtml(it.course)}]</b> ${escHtml(it.title)}
            <span style="font-size:11px; color:#555;">(Chu kỳ: ${it.interval} ngày)</span>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="btn-ok btn-sm" onclick="gradeReviewItem('${it.id}', true)">✅ Nhớ tốt</button>
            <button class="btn-outline btn-sm" onclick="gradeReviewItem('${it.id}', false)">🔁 Ôn lại</button>
          </div>
        </div>
      `).join('');
      return `
        <div class="sunday-group">
          <div class="sunday-group-head">
            <strong style="color:var(--navy);">📌 ${escHtml(slotName)} (${groups[slotName].length} bài)</strong>
          </div>
          ${rows}
        </div>
      `;
    }).join('');
  }

  function render(data) {
    if (data) state = migrateOldData(data);
    const sundayISO = getUpcomingSundayISO();
    const dueCount = state.items.filter((it) => it.nextReview <= sundayISO).length;
    const masteredCount = state.items.filter((it) => it.interval >= 30).length;

    const kDue = document.getElementById('kpiDueCount');
    const kTot = document.getElementById('kpiTotalCount');
    const kMas = document.getElementById('kpiMasteredCount');
    if (kDue) kDue.textContent = `${dueCount} bài`;
    if (kTot) kTot.textContent = `${state.items.length} bài`;
    if (kMas) kMas.textContent = `${masteredCount} bài`;

    renderSundayDue(sundayISO);

    const tbody = document.getElementById('reviewTableBody');
    if (!tbody) return;
    const q = (document.getElementById('searchReview')?.value || '').toLowerCase().trim();
    const stFilter = document.getElementById('filterStatus')?.value || 'all';

    const filtered = state.items.filter((it) => {
      const matchText = !q || it.title.toLowerCase().includes(q) || it.course.toLowerCase().includes(q) || it.slot.toLowerCase().includes(q);
      if (!matchText) return false;
      if (stFilter === 'due') return it.nextReview <= sundayISO;
      if (stFilter === 'upcoming') return it.nextReview > sundayISO;
      return true;
    }).sort((a, b) => a.nextReview.localeCompare(b.nextReview));

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#666;">Chưa có bài học nào phù hợp.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map((it) => {
      const isDue = it.nextReview <= sundayISO;
      const badge = isDue ? '<span class="badge-due">Đến hạn CN</span>' : (it.interval >= 30 ? '<span class="badge-ok">Thành thạo</span>' : '<span class="badge-wait">Đang chờ</span>');
      return `
        <tr>
          <td><b>${escHtml(it.course)}</b></td>
          <td>${escHtml(it.title)}</td>
          <td>${escHtml(it.slot)}</td>
          <td>${EP.formatDateVN(it.learnDate)}</td>
          <td>${EP.formatDateVN(it.nextReview)} ${badge}</td>
          <td>${it.interval} ngày</td>
          <td>
            <button class="btn-ok btn-sm" onclick="gradeReviewItem('${it.id}', true)" title="Nhớ tốt">✅</button>
            <button class="btn-outline btn-sm" onclick="gradeReviewItem('${it.id}', false)" title="Ôn lại">🔁</button>
            <button class="btn-danger btn-sm" onclick="deleteReviewItem('${it.id}')" title="Xóa">🗑️</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  window.renderReviewAll = () => render(state);

  window.toggleGuide = function () {
    const p = document.getElementById('guidePanel');
    if (p) p.style.display = (p.style.display === 'block') ? 'none' : 'block';
  };

  window.addReviewItem = function () {
    const course = (document.getElementById('inCourse')?.value || '').trim() || 'Chung';
    const title = (document.getElementById('inTitle')?.value || '').trim();
    const learnDate = document.getElementById('inLearnDate')?.value || EP.todayISO();
    const slot = (document.getElementById('inSlot')?.value || '').trim() || 'Slot Sáng CN';
    if (!title) return alert('Vui lòng nhập tên bài học!');

    state.items.push({
      id: 'rev_' + Date.now(),
      course,
      title,
      learnDate,
      slot,
      interval: 1,
      ease: 2.5,
      reps: 0,
      nextReview: addDaysISO(learnDate, 1)
    });
    document.getElementById('inTitle').value = '';
    EP.saveModuleData(MOD_NAME, state);
    render(state);
  };

  window.gradeReviewItem = function (id, remembered) {
    const it = state.items.find((x) => x.id === id);
    if (!it) return;
    const today = EP.todayISO();
    if (remembered) {
      it.reps += 1;
      if (it.reps === 1) it.interval = 3;
      else if (it.reps === 2) it.interval = 7;
      else it.interval = Math.round(it.interval * it.ease);
      it.ease = Math.min(3.0, Number((it.ease + 0.1).toFixed(2)));
    } else {
      it.reps = 0;
      it.interval = 1;
      it.ease = Math.max(1.3, Number((it.ease - 0.2).toFixed(2)));
    }
    it.nextReview = addDaysISO(today, it.interval);
    EP.saveModuleData(MOD_NAME, state);
    render(state);
  };

  window.deleteReviewItem = function (id) {
    if (!confirm('Xóa bài học này khỏi lịch ôn?')) return;
    state.items = state.items.filter((x) => x.id !== id);
    EP.saveModuleData(MOD_NAME, state);
    render(state);
  };

  window.exportReviewJSON = function () {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `English_Review_Backup_${EP.todayISO()}.json`;
    a.click();
  };

  window.importReviewJSON = function (ev) {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        state = migrateOldData(parsed);
        EP.saveModuleData(MOD_NAME, state);
        render(state);
        alert('✅ Đã nhập dữ liệu lịch ôn thành công!');
      } catch (e) {
        alert('❌ File JSON không hợp lệ!');
      }
    };
    reader.readAsText(file);
    ev.target.value = '';
  };

  window.resetReviewTemplate = function () {
    if (!confirm('⚠️ Bạn chắc chắn muốn làm trắng toàn bộ dữ liệu lịch ôn? (Hãy xuất JSON sao lưu trước nếu cần)')) return;
    EP.resetModuleData(MOD_NAME);
  };

  const inDate = document.getElementById('inLearnDate');
  if (inDate && !inDate.value) inDate.value = EP.todayISO();

  EP.registerModule(MOD_NAME, { getDefaultData, render, migrateOldData });
})();
