/* =========================================================
   review-app.js (V4.2 – LỊCH ÔN LINH HOẠT CUỐI TUẦN / FULL TUẦN)
   ========================================================= */
window.ReviewApp = (function () {
  const LEGACY_KEYS = ['sunday_review_tracker_v1', 'english_review_tracker_v1'];
  const LANG_KEY = 'english_review_tracker_lang';
  const DEFAULT_CATEGORIES = ['Original', 'Flow', 'Power', 'Business', 'VIP', 'Real', 'Pronunciation', 'Coach Chad'];
  const DEFAULT_GROUPS = {
    'Original': 'Effortless English', 'Flow': 'Effortless English', 'Power': 'Effortless English',
    'Business': 'Effortless English', 'VIP': 'Effortless English', 'Real': 'Effortless English'
  };

  let currentLang = localStorage.getItem(LANG_KEY) || 'vi';
  let currentTab = 'due';
  let pendingEvalId = null;
  let editingScheduleCat = null;

  let state = getDefaultData();

  const DAY_NAMES = {
    vi: { 1: 'T2', 2: 'T3', 3: 'T4', 4: 'T5', 5: 'T6', 6: 'T7', 0: 'CN' },
    en: { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 0: 'Sun' }
  };

  const I18N = {
    vi: {
      app_title: '🗓️ TRỢ LÝ ÔN TẬP THÔNG MINH V4.2',
      btn_drive: '☁️ Đồng bộ Google Drive',
      btn_guide: '📖 Hướng dẫn sử dụng',
      btn_export: '⬇️ Export Data (.json)',
      btn_import: '⬆️ Import Data (.json)',
      btn_clear: '🗑️ Xóa hết',
      kpi_due: '🔥 Cần ôn đến hạn',
      kpi_total: '📚 Tổng kho bài',
      kpi_mast: '🏆 Đã thành thạo',
      nav_add: '➕ Thêm bài học mới',
      nav_sum: '📊 Thống kê theo bộ',
      nav_cat: '🎛️ Quản lý Bộ & Lịch ôn trong tuần',
      add_title: '➕ Thêm Bài Học Mới Vào Kho',
      btn_collapse: 'Thu gọn ▲',
      lbl_title: 'Tên bài học',
      ph_title: 'VD: Lesson 05 - A Kiss...',
      lbl_cat: 'Bộ bài / Giáo trình',
      lbl_date: 'Ngày học xong',
      btn_save: 'Lưu bài',
      rate_hard_init: '😓 Khó (Ôn ngay đợt này)',
      rate_med_init: '🙂 Tạm ổn (+2 đợt)',
      rate_easy_init: '😎 Rất thuộc (+3 đợt)',
      btn_skip: 'Bỏ qua',
      sum_title: '📊 Bảng Tổng Hợp Tiến Độ Theo Từng Bộ Bài (Bấm tên bộ để lọc)',
      th_cat: 'Bộ bài',
      th_grp: 'Nhóm chung suất',
      th_sched: 'Lịch ôn trong tuần',
      th_tot: 'Tổng bài',
      th_due: '🔥 Cần ôn',
      th_wait: '📅 Đang chờ',
      th_mast: '🏆 Thành thạo',
      th_pct: 'Tỷ lệ',
      cat_title: '🎛️ Quản Lý Bộ Bài, Nhóm Chung Suất & Ngày Ôn Trong Tuần',
      ph_new_cat: 'Tên bộ bài mới...',
      ph_new_grp: 'Tên nhóm (VD: Effortless English)',
      btn_add_cat: '+ Thêm bộ bài',
      tab_due: '🔥 Cần ôn hôm nay / đến hạn',
      tab_up: '📅 Lịch ôn sắp tới',
      tab_all: '📚 Toàn bộ kho bài',
      ph_search: '🔍 Tìm tên bài...',
      all_cats: 'Tất cả bộ bài',
      rate_hard: 'Khó',
      rate_med: 'Tạm ổn',
      rate_easy: 'Rất thuộc',
      btn_pin: '⚡ Ưu tiên đợt này',
      btn_unpin: '📌 Đang ưu tiên (Hủy)',
      btn_mast: '🏆 Thành thạo',
      btn_unmast: '🔄 Mở ôn lại',
      empty: '🎉 Không có bài học nào trong mục này!'
    },
    en: {
      app_title: '🗓️ SMART REVIEW TRACKER V4.2',
      btn_drive: '☁️ Google Drive Sync',
      btn_guide: '📖 User Guide',
      btn_export: '⬇️ Export Data (.json)',
      btn_import: '⬆️ Import Data (.json)',
      btn_clear: '🗑️ Clear All',
      kpi_due: '🔥 Due Now',
      kpi_total: '📚 Total Lessons',
      kpi_mast: '🏆 Mastered',
      nav_add: '➕ Add New Lesson',
      nav_sum: '📊 Course Progress',
      nav_cat: '🎛️ Manage Courses & Weekly Days',
      add_title: '➕ Add New Lesson to Bank',
      btn_collapse: 'Collapse ▲',
      lbl_title: 'Lesson Title',
      ph_title: 'e.g., Lesson 05 - A Kiss...',
      lbl_cat: 'Course / Category',
      lbl_date: 'Completed Date',
      btn_save: 'Save Lesson',
      rate_hard_init: '😓 Hard (Next review slot)',
      rate_med_init: '🙂 Okay (+2 slots)',
      rate_easy_init: '😎 Easy (+3 slots)',
      btn_skip: 'Skip',
      sum_title: '📊 Progress Summary by Course (Click course name to filter)',
      th_cat: 'Course',
      th_grp: 'Shared Slot Group',
      th_sched: 'Weekly Schedule',
      th_tot: 'Total',
      th_due: '🔥 Due',
      th_wait: '📅 Waiting',
      th_mast: '🏆 Mastered',
      th_pct: 'Rate',
      cat_title: '🎛️ Manage Courses, Shared Slots & Weekly Review Days',
      ph_new_cat: 'New course name...',
      ph_new_grp: 'Group name (e.g., Effortless English)',
      btn_add_cat: '+ Add Course',
      tab_due: '🔥 Due Today / Overdue',
      tab_up: '📅 Upcoming Schedule',
      tab_all: '📚 All Lessons',
      ph_search: '🔍 Search lesson...',
      all_cats: 'All Courses',
      rate_hard: 'Hard',
      rate_med: 'Okay',
      rate_easy: 'Easy',
      btn_pin: '⚡ Prioritize Now',
      btn_unpin: '📌 Prioritized (Cancel)',
      btn_mast: '🏆 Mastered',
      btn_unmast: '🔄 Resume Review',
      empty: '🎉 No lessons in this view!'
    }
  };

  function getDefaultData() {
    return {
      lessons: [],
      categories: [...DEFAULT_CATEGORIES],
      activeCategories: [...DEFAULT_CATEGORIES],
      categoryGroups: { ...DEFAULT_GROUPS },
      categorySchedules: {},
      lastUpdated: 0
    };
  }

  function normalizeSchedule(sc) {
    if (!sc || typeof sc !== 'object') return { mode: 'weekend', days: [0] };
    const validDays = Array.isArray(sc.days)
      ? [...new Set(sc.days.map(Number).filter(d => d >= 0 && d <= 6))]
      : [0];
    return {
      mode: sc.mode === 'weekday' ? 'weekday' : 'weekend',
      days: validDays.length ? validDays : [0]
    };
  }

  function migratePayload(parsed) {
    const base = getDefaultData();
    if (!parsed || typeof parsed !== 'object') return base;
    base.lessons = Array.isArray(parsed.lessons) ? parsed.lessons : [];
    base.categories = Array.isArray(parsed.categories) && parsed.categories.length ? parsed.categories : [...DEFAULT_CATEGORIES];
    base.activeCategories = Array.isArray(parsed.activeCategories) ? parsed.activeCategories : [...base.categories];
    base.categoryGroups = parsed.categoryGroups && typeof parsed.categoryGroups === 'object' ? parsed.categoryGroups : { ...DEFAULT_GROUPS };
    base.categorySchedules = {};
    if (parsed.categorySchedules && typeof parsed.categorySchedules === 'object') {
      Object.keys(parsed.categorySchedules).forEach(k => {
        base.categorySchedules[k] = normalizeSchedule(parsed.categorySchedules[k]);
      });
    }
    base.lastUpdated = Number(parsed.lastUpdated || Date.now());
    return base;
  }

  function migrateOldData() {
    for (const k of LEGACY_KEYS) {
      const raw = localStorage.getItem(k);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.lessons)) return migratePayload(parsed);
        } catch (e) {}
      }
    }
    return null;
  }

  function saveAndSync() {
    EP.saveModuleData('review', state);
  }

  function getGroup(cat) {
    return (state.categoryGroups && state.categoryGroups[cat]) ? state.categoryGroups[cat] : cat;
  }

  function getCatSchedule(cat) {
    return normalizeSchedule(state.categorySchedules && state.categorySchedules[cat]);
  }

  function getGroupAllowedDays(grp) {
    const daySet = new Set();
    const catsInGrp = state.categories.filter(c => getGroup(c) === grp && state.activeCategories.includes(c));
    catsInGrp.forEach(c => {
      getCatSchedule(c).days.forEach(d => daySet.add(d));
    });
    return daySet.size ? [...daySet] : [0];
  }

  function formatScheduleLabel(sc) {
    const norm = normalizeSchedule(sc);
    const ordered = [1, 2, 3, 4, 5, 6, 0].filter(d => norm.days.includes(d));
    const dayStr = ordered.map(d => DAY_NAMES[currentLang][d]).join(', ');
    if (norm.mode === 'weekend') {
      if (ordered.length === 1 && ordered[0] === 0) return currentLang === 'vi' ? 'Cuối tuần: Chỉ CN' : 'Weekend: Sun only';
      if (ordered.length === 1 && ordered[0] === 6) return currentLang === 'vi' ? 'Cuối tuần: Chỉ T7' : 'Weekend: Sat only';
      return currentLang === 'vi' ? 'Cuối tuần: T7 & CN' : 'Weekend: Sat & Sun';
    }
    if (ordered.length === 7) return currentLang === 'vi' ? 'Full tuần (7 ngày)' : 'Full Week (7 days)';
    return (currentLang === 'vi' ? `Trong tuần (${ordered.length}d): ` : `Weekdays (${ordered.length}d): `) + dayStr;
  }

  function toLocalISO(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function parseISO(isoStr) {
    const [y, m, d] = isoStr.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function formatVNDate(isoStr) {
    if (!isoStr || !isoStr.includes('-')) return isoStr || '';
    const [y, m, d] = isoStr.split('-');
    return `${d}/${m}/${y}`;
  }

  function findNthValidDate(startISO, allowedDays, nthStep) {
    const days = (Array.isArray(allowedDays) && allowedDays.length) ? allowedDays : [0];
    const d = parseISO(startISO);
    let found = 0;
    for (let i = 0; i < 400; i++) {
      if (days.includes(d.getDay())) {
        if (found === nthStep) return toLocalISO(d);
        found++;
      }
      d.setDate(d.getDate() + 1);
    }
    return toLocalISO(d);
  }

  function nextDayISO(isoStr) {
    const d = parseISO(isoStr);
    d.setDate(d.getDate() + 1);
    return toLocalISO(d);
  }

  function computeSlotSchedule() {
    const todayISO = toLocalISO(new Date());
    const activeLessons = state.lessons.filter(l => !l.mastered && state.activeCategories.includes(l.category));
    const groups = {};
    activeLessons.forEach(l => {
      const grp = getGroup(l.category);
      if (!groups[grp]) groups[grp] = [];
      groups[grp].push(l);
    });

    const effectiveMap = {};
    Object.keys(groups).forEach(grp => {
      const allowedDays = getGroupAllowedDays(grp);
      const firstValidToday = findNthValidDate(todayISO, allowedDays, 0);
      const list = groups[grp].sort((a, b) => {
        const prioA = a.isPriority ? 1 : 0;
        const prioB = b.isPriority ? 1 : 0;
        if (prioA !== prioB) return prioB - prioA;
        if ((a.nextReview || '') !== (b.nextReview || '')) return (a.nextReview || '').localeCompare(b.nextReview || '');
        return (a.completedDate || '').localeCompare(b.completedDate || '');
      });

      let cursorDate = firstValidToday;
      const reviewedOnCursor = state.lessons.some(
        l => getGroup(l.category) === grp && (l.lastReviewedDate === firstValidToday || l.lastReviewedSunday === firstValidToday)
      );
      if (reviewedOnCursor) {
        cursorDate = findNthValidDate(nextDayISO(firstValidToday), allowedDays, 0);
      }

      let hasPriority = false;
      list.forEach(l => {
        if (l.isPriority) {
          effectiveMap[l.id] = firstValidToday;
          hasPriority = true;
        } else {
          if (hasPriority && cursorDate <= firstValidToday) {
            cursorDate = findNthValidDate(nextDayISO(firstValidToday), allowedDays, 0);
          }
          const baseDate = (l.nextReview && l.nextReview > cursorDate) ? l.nextReview : cursorDate;
          const target = findNthValidDate(baseDate, allowedDays, 0);
          effectiveMap[l.id] = target;
          cursorDate = findNthValidDate(nextDayISO(target), allowedDays, 0);
        }
      });
    });
    return effectiveMap;
  }

  function applyLanguage() {
    const dict = I18N[currentLang];
    document.documentElement.lang = currentLang;
    document.getElementById('btnLangToggle').textContent = currentLang === 'vi' ? '🌐 Tiếng Việt ⇄ EN' : '🌐 English ⇄ VI';
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const k = el.getAttribute('data-i18n');
      if (dict[k]) el.textContent = dict[k];
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => {
      const k = el.getAttribute('data-i18n-ph');
      if (dict[k]) el.placeholder = dict[k];
    });
    const todayISO = toLocalISO(new Date());
    const dObj = new Date();
    const dayLabel = DAY_NAMES[currentLang][dObj.getDay()];
    document.getElementById('todaySubtitle').textContent = currentLang === 'vi'
      ? `Hôm nay: ${dayLabel}, ${formatVNDate(todayISO)}`
      : `Today: ${dayLabel}, ${formatVNDate(todayISO)}`;

    document.getElementById('guideBox').innerHTML = currentLang === 'vi' ? `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <strong>📖 Hướng Dẫn Sử Dụng Nhanh (Phiên bản V4.2)</strong>
        <button class="btn-outline btn-sm" onclick="ReviewApp.toggleGuide()">✖ Đóng</button>
      </div>
      <ul style="padding-left:18px; line-height:1.6;">
        <li><strong>Lịch ôn linh hoạt Cuối tuần / Trong tuần:</strong> Mở <strong>🎛️ Quản lý Bộ & Lịch ôn trong tuần</strong>, bấm vào nhãn lịch của từng bộ để chọn <em>Cuối tuần (Chỉ T7 / Chỉ CN / Cả 2)</em> hoặc <em>Trong tuần (tự do chọn 1 đến 7 ngày - Full tuần)</em>. Khi vừa học xong giáo trình, bạn chỉ cần tăng số ngày ôn trong tuần là toàn bộ bài cũ tự động rải lịch ôn dày hơn!</li>
        <li><strong>Đánh giá nhanh & Thành thạo chủ động:</strong> Lưu bài mới và chọn <em>Khó / Tạm ổn / Rất thuộc</em> để tự xếp lịch. Chỉ khi bấm <strong>🏆 Thành thạo</strong> bài mới ngừng xếp lịch ôn.</li>
        <li><strong>Đồng bộ Master DB:</strong> Dữ liệu tự động đồng bộ 1 chạm với Google Drive và lưu chung vào <code>English_Program_Master_DB.json</code>.</li>
      </ul>` : `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <strong>📖 Quick User Guide (Version V4.2)</strong>
        <button class="btn-outline btn-sm" onclick="ReviewApp.toggleGuide()">✖ Close</button>
      </div>
      <ul style="padding-left:18px; line-height:1.6;">
        <li><strong>Flexible Weekend / Weekday Schedule:</strong> Open <strong>🎛️ Manage Courses & Weekly Days</strong> and click any course's schedule badge to switch between <em>Weekend (Sat / Sun / Both)</em> or <em>Weekday Mode (1 to 7 days - Full Week)</em>.</li>
        <li><strong>Quick Rating & Active Mastery:</strong> Rate new lessons as <em>Hard / Okay / Easy</em> to auto-schedule. Lessons stay in rotation until you click <strong>🏆 Mastered</strong>.</li>
        <li><strong>Master DB Cloud Sync:</strong> Syncs automatically with Google Drive via <code>English_Program_Master_DB.json</code>.</li>
      </ul>`;
  }

  function toggleLanguage() {
    currentLang = currentLang === 'vi' ? 'en' : 'vi';
    localStorage.setItem(LANG_KEY, currentLang);
    applyLanguage();
    renderAll();
  }

  function toggleGuide() {
    document.getElementById('guideBox').classList.toggle('hidden');
  }

  function toggleDrawer(id) {
    document.getElementById(id).classList.toggle('open');
  }

  function renderCategories() {
    const manager = document.getElementById('catManager');
    const selectCat = document.getElementById('lessonCategory');
    const filterCat = document.getElementById('filterCategory');
    const currentVal = selectCat.value;
    const filterVal = filterCat.value;

    manager.innerHTML = '';
    selectCat.innerHTML = '';
    filterCat.innerHTML = `<option value="ALL">${I18N[currentLang].all_cats}</option>`;

    state.categories.forEach(cat => {
      const isActive = state.activeCategories.includes(cat);
      const grp = getGroup(cat);
      const sc = getCatSchedule(cat);
      const row = document.createElement('div');
      row.className = 'cat-row-card' + (isActive ? ' active' : '');
      row.innerHTML = `
        <div class="cat-left">
          <span class="cat-toggle" onclick="ReviewApp.toggleCategory('${cat}')">${isActive ? '✅' : '⬜'} ${cat}</span>
          <span class="group-tag" onclick="ReviewApp.editCategoryGroup('${cat}')">📁 ${grp}</span>
        </div>
        <div class="cat-left">
          <span class="sched-badge" onclick="ReviewApp.openScheduleEditor('${cat}')">🗓️ ${formatScheduleLabel(sc)} ⚙️</span>
          ${state.categories.length > 1 ? `<button class="btn-outline btn-sm" onclick="ReviewApp.deleteCategory('${cat}')">✖</button>` : ''}
        </div>`;
      manager.appendChild(row);

      const opt1 = document.createElement('option');
      opt1.value = cat; opt1.textContent = `${cat} (${grp})`;
      selectCat.appendChild(opt1);

      const opt2 = document.createElement('option');
      opt2.value = cat; opt2.textContent = cat;
      filterCat.appendChild(opt2);
    });

    if (state.categories.includes(currentVal)) selectCat.value = currentVal;
    if (filterVal === 'ALL' || state.categories.includes(filterVal)) filterCat.value = filterVal;
    renderScheduleEditor();
  }

  function openScheduleEditor(cat) {
    editingScheduleCat = (editingScheduleCat === cat) ? null : cat;
    renderScheduleEditor();
  }

  function renderScheduleEditor() {
    const box = document.getElementById('schedEditorBox');
    if (!editingScheduleCat || !state.categories.includes(editingScheduleCat)) {
      box.classList.add('hidden');
      return;
    }
    const cat = editingScheduleCat;
    const sc = getCatSchedule(cat);
    const isWeekend = sc.mode === 'weekend';
    const dayOrder = [1, 2, 3, 4, 5, 6, 0];

    const weekendHtml = `
      <div class="day-pills">
        <button class="btn-sm ${isWeekend && sc.days.length === 1 && sc.days[0] === 6 ? 'btn-primary' : 'btn-outline'}" onclick="ReviewApp.setWeekendPreset('${cat}', [6])">${currentLang === 'vi' ? 'Chỉ Thứ 7' : 'Saturday Only'}</button>
        <button class="btn-sm ${isWeekend && sc.days.length === 1 && sc.days[0] === 0 ? 'btn-primary' : 'btn-outline'}" onclick="ReviewApp.setWeekendPreset('${cat}', [0])">${currentLang === 'vi' ? 'Chỉ Chủ Nhật' : 'Sunday Only'}</button>
        <button class="btn-sm ${isWeekend && sc.days.length === 2 ? 'btn-primary' : 'btn-outline'}" onclick="ReviewApp.setWeekendPreset('${cat}', [6,0])">${currentLang === 'vi' ? 'Cả Thứ 7 & Chủ Nhật (2 ngày)' : 'Both Sat & Sun (2 days)'}</button>
      </div>`;

    const weekdayHtml = `
      <div class="day-pills">
        ${dayOrder.map(d => `<span class="day-pill ${sc.days.includes(d) ? 'selected' : ''}" onclick="ReviewApp.toggleScheduleDay('${cat}', ${d})">${DAY_NAMES[currentLang][d]}</span>`).join('')}
        <button class="btn-primary btn-sm" onclick="ReviewApp.setFullWeek('${cat}')">${currentLang === 'vi' ? '⚡ Chọn Full 7 ngày' : '⚡ Select Full 7 Days'}</button>
      </div>`;

    box.classList.remove('hidden');
    box.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <strong>⚙️ ${currentLang === 'vi' ? 'Cấu hình ngày ôn cho bộ:' : 'Review Schedule for:'} <span style="color:var(--navy,#002D62);">${cat}</span></strong>
        <button class="btn-outline btn-sm" onclick="ReviewApp.openScheduleEditor('${cat}')">✖</button>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
        <button class="btn-sm ${isWeekend ? 'btn-primary' : 'btn-outline'}" onclick="ReviewApp.switchScheduleMode('${cat}', 'weekend')">1️⃣ ${currentLang === 'vi' ? 'Chế độ Cuối tuần (T7 / CN)' : 'Weekend Mode (Sat / Sun)'}</button>
        <button class="btn-sm ${!isWeekend ? 'btn-primary' : 'btn-outline'}" onclick="ReviewApp.switchScheduleMode('${cat}', 'weekday')">2️⃣ ${currentLang === 'vi' ? 'Chế độ Trong tuần (1 → 7 ngày / Full tuần)' : 'Weekday Mode (1 → 7 days / Full Week)'}</button>
      </div>
      ${isWeekend ? weekendHtml : weekdayHtml}`;
  }

  function switchScheduleMode(cat, mode) {
    state.categorySchedules = state.categorySchedules || {};
    state.categorySchedules[cat] = mode === 'weekend'
      ? { mode: 'weekend', days: [0] }
      : { mode: 'weekday', days: [1, 2, 3, 4, 5, 6, 0] };
    saveAndSync();
    renderAll();
  }

  function setWeekendPreset(cat, days) {
    state.categorySchedules = state.categorySchedules || {};
    state.categorySchedules[cat] = { mode: 'weekend', days };
    saveAndSync();
    renderAll();
  }

  function setFullWeek(cat) {
    state.categorySchedules = state.categorySchedules || {};
    state.categorySchedules[cat] = { mode: 'weekday', days: [1, 2, 3, 4, 5, 6, 0] };
    saveAndSync();
    renderAll();
  }

  function toggleScheduleDay(cat, dayNum) {
    const sc = getCatSchedule(cat);
    let next = sc.days.includes(dayNum) ? sc.days.filter(d => d !== dayNum) : [...sc.days, dayNum];
    if (next.length === 0) return alert(currentLang === 'vi' ? 'Phải chọn ít nhất 1 ngày ôn trong tuần!' : 'Select at least 1 day per week!');
    state.categorySchedules = state.categorySchedules || {};
    state.categorySchedules[cat] = { mode: 'weekday', days: next };
    saveAndSync();
    renderAll();
  }

  function editCategoryGroup(cat) {
    const currentGrp = getGroup(cat);
    const msg = currentLang === 'vi'
      ? `Nhập tên Nhóm chung suất cho bộ "${cat}":\n(Các bộ cùng nhóm sẽ chia sẻ lịch ôn tuần tự)`
      : `Enter Shared Slot Group name for "${cat}":`;
    const newGrp = prompt(msg, currentGrp);
    if (newGrp === null) return;
    state.categoryGroups[cat] = newGrp.trim() || cat;
    saveAndSync();
    renderAll();
  }

  function toggleCategory(cat) {
    if (state.activeCategories.includes(cat)) {
      state.activeCategories = state.activeCategories.filter(c => c !== cat);
    } else {
      state.activeCategories.push(cat);
    }
    saveAndSync();
    renderAll();
  }

  function addCategory() {
    const input = document.getElementById('newCatInput');
    const grpInput = document.getElementById('newCatGroupInput');
    const name = input.value.trim();
    const grpName = grpInput.value.trim();
    if (!name) return alert(currentLang === 'vi' ? 'Vui lòng nhập tên bộ bài!' : 'Please enter a course name!');
    if (state.categories.some(c => c.toLowerCase() === name.toLowerCase())) {
      return alert(currentLang === 'vi' ? 'Bộ bài này đã tồn tại!' : 'Course already exists!');
    }
    state.categories.push(name);
    state.activeCategories.push(name);
    state.categoryGroups[name] = grpName || name;
    state.categorySchedules[name] = { mode: 'weekend', days: [0] };
    input.value = '';
    grpInput.value = '';
    saveAndSync();
    renderAll();
  }

  function deleteCategory(cat) {
    const msg = currentLang === 'vi'
      ? `Xóa bộ "${cat}" khỏi danh sách quản lý? (Các bài học cũ vẫn được giữ nguyên)`
      : `Delete course "${cat}"? (Existing lessons will be kept)`;
    if (!confirm(msg)) return;
    state.categories = state.categories.filter(c => c !== cat);
    state.activeCategories = state.activeCategories.filter(c => c !== cat);
    delete state.categoryGroups[cat];
    if (state.categorySchedules) delete state.categorySchedules[cat];
    if (editingScheduleCat === cat) editingScheduleCat = null;
    saveAndSync();
    renderAll();
  }

  function addLesson() {
    const title = document.getElementById('lessonTitle').value.trim();
    const category = document.getElementById('lessonCategory').value;
    const completedDate = document.getElementById('completedDate').value;

    if (!title) return alert(currentLang === 'vi' ? 'Vui lòng nhập tên bài học!' : 'Please enter lesson title!');
    if (!completedDate) return alert(currentLang === 'vi' ? 'Vui lòng chọn ngày học xong!' : 'Please select completed date!');

    const newId = 'ls_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const allowedDays = getGroupAllowedDays(getGroup(category));
    const nextReview = findNthValidDate(completedDate, allowedDays, 0);

    state.lessons.push({
      id: newId,
      title,
      category,
      completedDate,
      nextReview,
      intervalSlots: 1,
      reviewCount: 0,
      mastered: false,
      isPriority: false
    });

    document.getElementById('lessonTitle').value = '';
    pendingEvalId = newId;
    document.getElementById('quickEvalText').innerHTML = currentLang === 'vi'
      ? `✅ Đã lưu: <strong>${title} (${category})</strong> — Chọn mức độ hiện tại để xếp lịch ôn:`
      : `✅ Saved: <strong>${title} (${category})</strong> — Rate current memory to schedule review:`;
    document.getElementById('quickEvalBox').classList.add('show');

    saveAndSync();
    renderAll();
  }

  function applyInitialRating(rating) {
    if (!pendingEvalId) return;
    const lesson = state.lessons.find(l => l.id === pendingEvalId);
    if (lesson) {
      const allowedDays = getGroupAllowedDays(getGroup(lesson.category));
      if (rating === 'hard') {
        lesson.intervalSlots = 1;
        lesson.nextReview = findNthValidDate(lesson.completedDate, allowedDays, 0);
      } else if (rating === 'medium') {
        lesson.intervalSlots = 2;
        lesson.nextReview = findNthValidDate(lesson.completedDate, allowedDays, 1);
      } else if (rating === 'easy') {
        lesson.intervalSlots = 3;
        lesson.nextReview = findNthValidDate(lesson.completedDate, allowedDays, 2);
      }
    }
    closeQuickEval();
    saveAndSync();
    renderAll();
  }

  function closeQuickEval() {
    pendingEvalId = null;
    document.getElementById('quickEvalBox').classList.remove('show');
  }

  function toggleMastered(id) {
    const lesson = state.lessons.find(l => l.id === id);
    if (!lesson) return;
    lesson.mastered = !lesson.mastered;
    if (lesson.mastered) {
      lesson.isPriority = false;
      lesson.nextReview = '';
    } else {
      const allowedDays = getGroupAllowedDays(getGroup(lesson.category));
      lesson.intervalSlots = 1;
      lesson.nextReview = findNthValidDate(toLocalISO(new Date()), allowedDays, 0);
    }
    saveAndSync();
    renderAll();
  }

  function togglePriority(id) {
    const lesson = state.lessons.find(l => l.id === id);
    if (!lesson) return;

    if (lesson.isPriority) {
      lesson.isPriority = false;
    } else {
      const grp = getGroup(lesson.category);
      const existingPrio = state.lessons.filter(l => getGroup(l.category) === grp && l.id !== id && l.isPriority);
      if (existingPrio.length > 0) {
        const names = existingPrio.map(x => `"${x.title}"`).join(', ');
        const msg = currentLang === 'vi'
          ? `Nhóm "${grp}" đã có bài ưu tiên: ${names}.\n\n• [OK]: THAY THẾ bằng bài này.\n• [Cancel / Hủy]: ÔN CẢ HAI trong đợt này.`
          : `Group "${grp}" already has priority: ${names}.\n\n• [OK]: REPLACE with this lesson.\n• [Cancel]: REVIEW BOTH in this slot.`;
        if (confirm(msg)) existingPrio.forEach(l => { l.isPriority = false; });
      }
      lesson.mastered = false;
      lesson.isPriority = true;
      if (!state.activeCategories.includes(lesson.category)) {
        state.activeCategories.push(lesson.category);
      }
    }
    saveAndSync();
    renderAll();
  }

  function reviewLesson(id, rating) {
    const lesson = state.lessons.find(l => l.id === id);
    if (!lesson) return;
    const todayISO = toLocalISO(new Date());
    const allowedDays = getGroupAllowedDays(getGroup(lesson.category));
    const currentSlotDate = findNthValidDate(todayISO, allowedDays, 0);
    const curInterval = lesson.intervalSlots || lesson.intervalWeeks || 1;

    lesson.reviewCount = (lesson.reviewCount || 0) + 1;
    lesson.lastReviewedDate = currentSlotDate;
    lesson.isPriority = false;
    lesson.mastered = false;

    if (rating === 'hard') {
      lesson.intervalSlots = 1;
      lesson.nextReview = findNthValidDate(nextDayISO(currentSlotDate), allowedDays, 0);
    } else if (rating === 'medium') {
      lesson.intervalSlots = curInterval <= 1 ? 2 : Math.min(curInterval + 1, 8);
      lesson.nextReview = findNthValidDate(nextDayISO(currentSlotDate), allowedDays, lesson.intervalSlots - 1);
    } else if (rating === 'easy') {
      lesson.intervalSlots = curInterval <= 1 ? 3 : Math.min(curInterval + 2, 12);
      lesson.nextReview = findNthValidDate(nextDayISO(currentSlotDate), allowedDays, lesson.intervalSlots - 1);
    }
    saveAndSync();
    renderAll();
  }

  function deleteLesson(id) {
    const msg = currentLang === 'vi' ? 'Bạn có chắc muốn xóa bài học này không?' : 'Delete this lesson?';
    if (!confirm(msg)) return;
    state.lessons = state.lessons.filter(l => l.id !== id);
    saveAndSync();
    renderAll();
  }

  function clearAllData() {
    const warn = currentLang === 'vi'
      ? '⚠️ CẢNH BÁO: Bạn nên bấm "⬇️ Export Data (.json)" hoặc đồng bộ Google Drive trước khi xóa!\n\nTiếp tục?'
      : '⚠️ WARNING: Back up via Export JSON or Google Drive first!\n\nContinue?';
    if (!confirm(warn)) return;
    const opt = currentLang === 'vi'
      ? 'Chọn cách xóa:\n• [OK]: CHỈ XÓA danh sách bài học (Giữ Bộ bài & Lịch ôn).\n• [Cancel]: ĐẶT LẠI TRẮNG TOÀN BỘ.'
      : 'Choose reset option:\n• [OK]: Clear ONLY lessons (Keep Courses & Schedules).\n• [Cancel]: FULL FACTORY RESET.';
    if (confirm(opt)) {
      state.lessons = [];
    } else {
      state = getDefaultData();
    }
    closeQuickEval();
    saveAndSync();
    renderAll();
  }

  function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab').forEach(el => el.classList.remove('active'));
    document.getElementById('tab-' + tab).classList.add('active');
    renderLessons();
  }

  function filterByCategoryFromTable(cat) {
    document.getElementById('filterCategory').value = cat;
    switchTab('all');
  }

  function renderSummaryTable(slotMap, todayISO) {
    const tbody = document.getElementById('summaryTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const allCats = [...new Set([...state.categories, ...state.lessons.map(l => l.category)])];
    let grandTotal = 0, grandDue = 0, grandWait = 0, grandMast = 0;

    allCats.forEach(cat => {
      const list = state.lessons.filter(l => l.category === cat);
      const total = list.length;
      const mast = list.filter(l => l.mastered).length;
      const due = list.filter(l => !l.mastered && state.activeCategories.includes(cat) && slotMap[l.id] && slotMap[l.id] <= todayISO).length;
      const wait = total - mast - due;
      const pct = total > 0 ? Math.round((mast / total) * 100) : 0;

      grandTotal += total; grandDue += due; grandWait += wait; grandMast += mast;

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><span class="cat-link" onclick="ReviewApp.filterByCategoryFromTable('${cat}')">${cat}</span></td>
        <td>${getGroup(cat)}</td>
        <td>${formatScheduleLabel(getCatSchedule(cat))}</td>
        <td><strong>${total}</strong></td>
        <td style="color:var(--navy,#002D62);font-weight:700;">${due}</td>
        <td>${wait}</td>
        <td style="color:var(--easy);font-weight:700;">${mast}</td>
        <td><span class="prog-bar"><span class="prog-fill" style="width:${pct}%"></span></span>${pct}%</td>
      `;
      tbody.appendChild(tr);
    });

    const grandPct = grandTotal > 0 ? Math.round((grandMast / grandTotal) * 100) : 0;
    const totalTr = document.createElement('tr');
    totalTr.className = 'total-row';
    totalTr.innerHTML = `
      <td>${currentLang === 'vi' ? 'TỔNG CỘNG' : 'TOTAL'}</td>
      <td>—</td>
      <td>—</td>
      <td>${grandTotal}</td>
      <td>${grandDue}</td>
      <td>${grandWait}</td>
      <td>${grandMast}</td>
      <td>${grandPct}%</td>
    `;
    tbody.appendChild(totalTr);
  }

  function renderLessons() {
    const listEl = document.getElementById('lessonList');
    const filterCat = document.getElementById('filterCategory').value;
    const keyword = (document.getElementById('searchInput').value || '').trim().toLowerCase();
    const todayISO = toLocalISO(new Date());
    const slotMap = computeSlotSchedule();

    renderSummaryTable(slotMap, todayISO);

    const dueLessons = state.lessons.filter(l => !l.mastered && state.activeCategories.includes(l.category) && slotMap[l.id] && slotMap[l.id] <= todayISO);
    const upcomingLessons = state.lessons.filter(l => !l.mastered && state.activeCategories.includes(l.category) && slotMap[l.id] && slotMap[l.id] > todayISO);
    const masteredCount = state.lessons.filter(l => l.mastered).length;

    document.getElementById('count-due').textContent = dueLessons.length;
    document.getElementById('count-upcoming').textContent = upcomingLessons.length;
    document.getElementById('count-all').textContent = state.lessons.length;

    document.getElementById('kpiDue').textContent = dueLessons.length;
    document.getElementById('kpiTotal').textContent = state.lessons.length;
    document.getElementById('kpiMastered').textContent = masteredCount;

    let displayList = [];
    if (currentTab === 'due') {
      displayList = [...dueLessons];
    } else if (currentTab === 'upcoming') {
      displayList = [...upcomingLessons].sort((a, b) => (slotMap[a.id] || '').localeCompare(slotMap[b.id] || ''));
    } else {
      displayList = [...state.lessons].sort((a, b) => (b.completedDate || '').localeCompare(a.completedDate || ''));
    }

    if (filterCat !== 'ALL') displayList = displayList.filter(l => l.category === filterCat);
    if (keyword) displayList = displayList.filter(l => (l.title || '').toLowerCase().includes(keyword));

    if (displayList.length === 0) {
      listEl.innerHTML = `<div class="empty-state">${I18N[currentLang].empty}</div>`;
      return;
    }

    listEl.innerHTML = '';
    displayList.forEach(lesson => {
      const effDate = slotMap[lesson.id] || lesson.nextReview;
      const isDue = !lesson.mastered && effDate && effDate <= todayISO && state.activeCategories.includes(lesson.category);
      const dayTag = effDate ? DAY_NAMES[currentLang][parseISO(effDate).getDay()] : '';
      const item = document.createElement('div');
      item.className = 'lesson-item' + (lesson.mastered ? ' mastered' : (isDue ? ' due' : '')) + (lesson.isPriority ? ' priority' : '');

      const statusBadge = lesson.mastered
        ? `<span class="badge badge-mast">${currentLang === 'vi' ? '🏆 Đã thành thạo' : '🏆 Mastered'}</span>`
        : (lesson.isPriority ? `<span class="badge badge-prio">${currentLang === 'vi' ? '⚡ Ưu tiên đợt này' : '⚡ Priority'}</span>` : '');

      const dateText = lesson.mastered
        ? (currentLang === 'vi'
            ? `<span>✅ Học xong: <strong>${formatVNDate(lesson.completedDate)}</strong></span><span>🔄 Đã ôn: <strong>${lesson.reviewCount} lần</strong></span>`
            : `<span>✅ Completed: <strong>${formatVNDate(lesson.completedDate)}</strong></span><span>🔄 Reviewed: <strong>${lesson.reviewCount}x</strong></span>`)
        : (currentLang === 'vi'
            ? `<span>📅 Học xong: <strong>${formatVNDate(lesson.completedDate)}</strong></span><span>🎯 Lịch ôn: <strong>${dayTag}, ${formatVNDate(effDate)}</strong></span><span>🔄 Đã ôn: <strong>${lesson.reviewCount} lần</strong></span>`
            : `<span>📅 Completed: <strong>${formatVNDate(lesson.completedDate)}</strong></span><span>🎯 Next Review: <strong>${dayTag}, ${formatVNDate(effDate)}</strong></span><span>🔄 Reviewed: <strong>${lesson.reviewCount}x</strong></span>`);

      const pinBtn = lesson.isPriority
        ? `<button class="btn-pin pinned" onclick="ReviewApp.togglePriority('${lesson.id}')">${I18N[currentLang].btn_unpin}</button>`
        : `<button class="btn-pin" onclick="ReviewApp.togglePriority('${lesson.id}')">${I18N[currentLang].btn_pin}</button>`;

      const masterBtn = lesson.mastered
        ? `<button class="btn-master is-mastered" onclick="ReviewApp.toggleMastered('${lesson.id}')">${I18N[currentLang].btn_unmast}</button>`
        : `<button class="btn-master" onclick="ReviewApp.toggleMastered('${lesson.id}')">${I18N[currentLang].btn_mast}</button>`;

      item.innerHTML = `
        <div class="lesson-info">
          <div class="lesson-title">
            <span>${lesson.title}</span>
            <span class="badge badge-cat">${lesson.category}</span>
            ${statusBadge}
          </div>
          <div class="lesson-meta">${dateText}</div>
        </div>
        <div class="lesson-actions">
          ${!isDue || lesson.isPriority ? pinBtn : ''}
          ${masterBtn}
          <button class="btn-rate btn-hard" onclick="ReviewApp.reviewLesson('${lesson.id}', 'hard')">${I18N[currentLang].rate_hard}</button>
          <button class="btn-rate btn-medium" onclick="ReviewApp.reviewLesson('${lesson.id}', 'medium')">${I18N[currentLang].rate_med}</button>
          <button class="btn-rate btn-easy" onclick="ReviewApp.reviewLesson('${lesson.id}', 'easy')">${I18N[currentLang].rate_easy}</button>
          <button class="btn-outline btn-sm" onclick="ReviewApp.deleteLesson('${lesson.id}')">🗑️</button>
        </div>
      `;
      listEl.appendChild(item);
    });
  }

  function exportData() {
    const stamp = EP.formatDateVN().replace(/\//g, '-');
    const dataStr = JSON.stringify({ version: 'V4.2', exportedAt: stamp, ...state }, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Review_Tracker_V4.2_${stamp}.json`;
    a.click();
  }

  function importData(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!Array.isArray(parsed.lessons)) throw new Error('Invalid format');
        state = migratePayload(parsed);
        saveAndSync();
        renderAll();
        alert(currentLang === 'vi' ? '✅ Đã nhập dữ liệu & đồng bộ Master DB!' : '✅ Data imported & synced to Master DB!');
      } catch (err) {
        alert(currentLang === 'vi' ? '❌ File JSON không hợp lệ!' : '❌ Invalid JSON file!');
      }
      event.target.value = '';
    };
    reader.readAsText(file);
  }

  function renderAll() {
    applyLanguage();
    renderCategories();
    renderLessons();
  }

  EP.registerModule('review', {
    getDefaultData: getDefaultData,
    migrateOldData: migrateOldData,
    render: (data) => {
      state = migratePayload(data);
      const dateInput = document.getElementById('completedDate');
      if (dateInput && !dateInput.value) dateInput.value = toLocalISO(new Date());
      renderAll();
    }
  });

  return {
    toggleLanguage, toggleGuide, toggleDrawer,
    openScheduleEditor, switchScheduleMode, setWeekendPreset, setFullWeek, toggleScheduleDay,
    editCategoryGroup, toggleCategory, addCategory, deleteCategory,
    addLesson, applyInitialRating, closeQuickEval,
    toggleMastered, togglePriority, reviewLesson, deleteLesson, clearAllData,
    switchTab, filterByCategoryFromTable, renderLessons, exportData, importData
  };
})();
