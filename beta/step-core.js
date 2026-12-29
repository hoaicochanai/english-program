/* ==========================================================================
   STEP TRACKER V6.2 [BETA MIRROR] — step-core.js
   Core State, Auto-Migration, Scientific Palette, Date Helpers,
   Master Template Dynamic Columns & Double-Confirm Engine
   ========================================================================== */

(function () {
  'use strict';

  const STEP_APP_VERSION = '6.2b';

  // 10 màu khoa học dịu mắt (Low-eye-strain palette)
  const SCIENTIFIC_COLORS = [
    '#3F7D6A', // Xanh rêu dịu (Sage Green)
    '#2E6B8A', // Xanh dương biển (Slate Blue)
    '#6B5B95', // Tím oải hương (Muted Purple)
    '#C07A3E', // Cam đất ấm (Warm Terracotta)
    '#4A7C59', // Xanh lá trầm (Forest Sage)
    '#5C7080', // Xám xanh thép (Steel Slate)
    '#8B5E5E', // Nâu hồng dịu (Dusty Rose)
    '#2F6F73', // Xanh cổ vịt (Teal Muted)
    '#7D6B3F', // Vàng ô-liu trầm (Olive Gold)
    '#4B5D8C'  // Xanh indigo dịu (Soft Indigo)
  ];

  // Mẫu Master Template mặc định: Flow 15 ngày
  function getDefaultTemplates() {
    return [
      {
        id: 'tpl_flow_15',
        name: 'Mẫu Flow 15 ngày (Mặc định)',
        isDefault: true,
        columns: [
          { id: 'col_speed', name: 'Tốc độ', type: 'text', defaultValue: '1.0x' },
          { id: 'col_main_audio', name: 'Main Audio', type: 'checkbox', defaultValue: false },
          { id: 'col_mini_story', name: 'Mini-Story', type: 'checkbox', defaultValue: false }
        ],
        rowsCount: 15
      },
      {
        id: 'tpl_basic_7',
        name: 'Mẫu Cơ bản 7 ngày',
        isDefault: false,
        columns: [
          { id: 'col_listen', name: 'Nghe hiểu', type: 'checkbox', defaultValue: false },
          { id: 'col_shadow', name: 'Shadowing', type: 'checkbox', defaultValue: false },
          { id: 'col_note', name: 'Ghi chú', type: 'text', defaultValue: '' }
        ],
        rowsCount: 7
      }
    ];
  }

  function getDefaultSlots() {
    return [
      { id: 'slot_1', where: 'Buổi sáng', name: 'Slot 1 (Khởi động)', color: SCIENTIFIC_COLORS[0], enabled: true },
      { id: 'slot_2', where: 'Buổi sáng', name: 'Slot 2 (Chính)', color: SCIENTIFIC_COLORS[1], enabled: true },
      { id: 'slot_3', where: 'Buổi trưa', name: 'Slot 3 (Nghỉ trưa)', color: SCIENTIFIC_COLORS[3], enabled: true },
      { id: 'slot_4', where: 'Buổi tối', name: 'Slot 4 (Sâu)', color: SCIENTIFIC_COLORS[2], enabled: true },
      { id: 'slot_5', where: 'Buổi tối', name: 'Slot 5 (Ôn tập)', color: SCIENTIFIC_COLORS[4], enabled: true }
    ];
  }

  function getDefaultProgramGroups() {
    return [
      {
        id: 'pg_effortless',
        name: 'Effortless English',
        children: [
          { id: 'prog_original', name: 'Original', color: '#3F7D6A' },
          { id: 'prog_flow', name: 'Flow', color: '#2E6B8A' },
          { id: 'prog_power', name: 'Power', color: '#6B5B95' }
        ]
      }
    ];
  }

  function getDefaultStepData() {
    return {
      version: STEP_APP_VERSION,
      startDate: '07/09/2026', // Thứ Hai Tuần 1 (DD/MM/YYYY)
      slotMins: 25,
      weeklyTargetHours: 15,
      viewMode: 'full', // 'full' | 'compact'
      isWide: false,
      slots: getDefaultSlots(),
      programGroups: getDefaultProgramGroups(),
      logs: {}, // key: "YYYY-MM-DD|slot_id" -> { status: 'good'|'inprocess'|'bad'|'ignore'|'', progId: '' }
      stages: [], // { id, programId, name, goal, lessons: [{ id, name, done, note, templateId }] }
      templates: getDefaultTemplates(),
      lessonDetails: {} // key: lessonId -> { templateId, columns: [...], rows: [{ id, dayLabel, cells: { colId: val }, done, note }] }
    };
  }

  // Đọc dữ liệu từ Master DB (localStorage ep_master_db_v50 hoặc EP.db)
  function loadStepState() {
    let raw = null;
    try {
      if (window.EP && typeof window.EP.getDB === 'function') {
        const master = window.EP.getDB();
        if (master && master.stepTracker) raw = master.stepTracker;
      }
    } catch (e) {}

    if (!raw) {
      try {
        const str = localStorage.getItem('ep_master_db_v50');
        if (str) {
          const parsed = JSON.parse(str);
          if (parsed && parsed.stepTracker) raw = parsed.stepTracker;
        }
      } catch (e) {}
    }

    if (!raw) {
      try {
        const legacy = localStorage.getItem('ep_step_tracker_v6');
        if (legacy) raw = JSON.parse(legacy);
      } catch (e) {}
    }

    return migrateStepData(raw);
  }

  // Auto-Migration đảm bảo bảo toàn 100% dữ liệu cũ từ V6.1
  function migrateStepData(data) {
    const def = getDefaultStepData();
    if (!data || typeof data !== 'object') return def;

    const merged = Object.assign({}, def, data);
    if (!Array.isArray(merged.slots) || merged.slots.length === 0) {
      merged.slots = getDefaultSlots();
    } else {
      merged.slots = merged.slots.map((s, idx) => ({
        id: s.id || ('slot_' + (idx + 1)),
        where: s.where || 'Khác',
        name: s.name || ('Slot ' + (idx + 1)),
        color: s.color || SCIENTIFIC_COLORS[idx % SCIENTIFIC_COLORS.length],
        enabled: s.enabled !== false
      }));
    }

    if (!Array.isArray(merged.programGroups) || merged.programGroups.length === 0) {
      merged.programGroups = getDefaultProgramGroups();
    }

    if (!merged.logs || typeof merged.logs !== 'object') merged.logs = {};
    if (!Array.isArray(merged.stages)) merged.stages = [];

    if (!Array.isArray(merged.templates) || merged.templates.length === 0) {
      merged.templates = getDefaultTemplates();
    } else {
      merged.templates = merged.templates.map((t, idx) => ({
        id: t.id || ('tpl_' + (idx + 1)),
        name: t.name || ('Template ' + (idx + 1)),
        isDefault: !!t.isDefault,
        rowsCount: parseInt(t.rowsCount, 10) > 0 ? parseInt(t.rowsCount, 10) : 15,
        columns: Array.isArray(t.columns) && t.columns.length > 0 ? t.columns.map((c, ci) => ({
          id: c.id || ('col_' + ci),
          name: c.name || ('Hoạt động ' + (ci + 1)),
          type: c.type === 'text' ? 'text' : 'checkbox',
          defaultValue: c.type === 'text' ? (c.defaultValue || '') : false
        })) : [{ id: 'col_done', name: 'Hoàn thành', type: 'checkbox', defaultValue: false }]
      }));
    }

    if (!merged.lessonDetails || typeof merged.lessonDetails !== 'object') {
      merged.lessonDetails = {};
    }

    merged.slotMins = Math.max(5, Math.min(180, parseInt(merged.slotMins, 10) || 25));
    merged.weeklyTargetHours = Math.max(1, Math.min(100, parseFloat(merged.weeklyTargetHours) || 15));
    merged.version = STEP_APP_VERSION;
    return merged;
  }

  function saveStepState() {
    try {
      let master = {};
      const str = localStorage.getItem('ep_master_db_v50');
      if (str) master = JSON.parse(str) || {};
      master.stepTracker = window.StepCore.state;
      master.updatedAt = new Date().toISOString();
      localStorage.setItem('ep_master_db_v50', JSON.stringify(master));

      if (window.EP && typeof window.EP.saveDB === 'function') {
        window.EP.saveDB(master);
      } else if (window.EP && typeof window.EP.syncNow === 'function') {
        window.EP.syncNow();
      }
    } catch (e) {
      console.warn('[StepCore] Save error:', e);
    }
  }

  // Date helpers (chuẩn Việt Nam DD/MM/YYYY)
  function parseVNDate(str) {
    if (!str || typeof str !== 'string') return new Date(2026, 8, 7);
    const parts = str.trim().split('/');
    if (parts.length !== 3) return new Date(2026, 8, 7);
    const d = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const y = parseInt(parts[2], 10);
    const dt = new Date(y, m, d);
    return isNaN(dt.getTime()) ? new Date(2026, 8, 7) : dt;
  }

  function formatVNDate(dt) {
    const d = String(dt.getDate()).padStart(2, '0');
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const y = dt.getFullYear();
    return `${d}/${m}/${y}`;
  }

  function toISODate(dt) {
    const d = String(dt.getDate()).padStart(2, '0');
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const y = dt.getFullYear();
    return `${y}-${m}-${d}`;
  }

  function addDays(dt, n) {
    const copy = new Date(dt.getTime());
    copy.setDate(copy.getDate() + n);
    return copy;
  }

  function getMondayOfWeek(dt) {
    const copy = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    const day = copy.getDay(); // 0 = CN
    const diff = day === 0 ? -6 : 1 - day;
    copy.setDate(copy.getDate() + diff);
    return copy;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  // Tìm thông tin chương trình con theo progId
  function findProgramInfo(progId) {
    const groups = window.StepCore.state.programGroups || [];
    for (const g of groups) {
      for (const c of (g.children || [])) {
        if (c.id === progId) {
          return { parentId: g.id, parentName: g.name, program: c };
        }
      }
    }
    return null;
  }

  function findAllProgramsFlat() {
    const list = [];
    (window.StepCore.state.programGroups || []).forEach(g => {
      (g.children || []).forEach(c => {
        list.push({
          parentId: g.id,
          parentName: g.name,
          id: c.id,
          name: c.name,
          color: c.color || '#3F7D6A'
        });
      });
    });
    return list;
  }

  // Khởi tạo bảng chi tiết từ Template cho 1 bài học
  function buildDetailFromTemplate(tpl) {
    const count = Math.max(1, parseInt(tpl.rowsCount, 10) || 15);
    const cols = (tpl.columns || []).map(c => ({
      id: c.id,
      name: c.name,
      type: c.type === 'text' ? 'text' : 'checkbox',
      defaultValue: c.defaultValue
    }));
    const rows = [];
    for (let i = 1; i <= count; i++) {
      const cells = {};
      cols.forEach(c => {
        cells[c.id] = c.type === 'text' ? (c.defaultValue || '') : false;
      });
      rows.push({
        id: uid('row'),
        dayLabel: 'Ngày ' + i,
        cells,
        done: false,
        note: ''
      });
    }
    return {
      templateId: tpl.id,
      templateName: tpl.name,
      columns: cols,
      rows
    };
  }

  // Tính toán thống kê tổng quan
  function computeGlobalStats() {
    const state = window.StepCore.state;
    const slotMins = state.slotMins || 25;
    const logs = state.logs || {};

    let totalHours = 0;
    const studyDaysSet = new Set();
    const progHours = {};
    const progDays = {};
    const progGood = {};

    Object.keys(logs).forEach(key => {
      const entry = logs[key];
      if (!entry || !entry.status) return;
      const [isoDate] = key.split('|');
      let factor = 0;
      if (entry.status === 'good') factor = 1;
      else if (entry.status === 'inprocess') factor = 0.5;
      else return;

      const hrs = (slotMins / 60) * factor;
      totalHours += hrs;
      studyDaysSet.add(isoDate);

      const pid = entry.progId || '_unassigned';
      progHours[pid] = (progHours[pid] || 0) + hrs;
      if (!progDays[pid]) progDays[pid] = new Set();
      progDays[pid].add(isoDate);
      if (entry.status === 'good') {
        progGood[pid] = (progGood[pid] || 0) + 1;
      }
    });

    return {
      totalHours,
      studyDays: studyDaysSet.size,
      progHours,
      progDays,
      progGood
    };
  }

  // Modal Xác nhận 2 bước (Double Confirmation)
  let dcCallback = null;
  let dcStep = 1;
  let dcMessage = '';
  let dcTitle = '⚠️ Xác Nhận Thao Tác';

  function openDoubleConfirm(title, message, onConfirmed) {
    dcTitle = title || '⚠️ Xác Nhận Thao Tác';
    dcMessage = message || 'Bạn có chắc chắn muốn thực hiện thao tác này?';
    dcCallback = typeof onConfirmed === 'function' ? onConfirmed : null;
    dcStep = 1;
    renderDCModal();
    const modal = document.getElementById('modal-step-double-confirm');
    if (modal) modal.classList.add('open');
  }

  function renderDCModal() {
    const titleEl = document.getElementById('step-dc-title');
    const badgeEl = document.getElementById('step-dc-step-badge');
    const msgEl = document.getElementById('step-dc-message');
    const nextBtn = document.getElementById('btn-step-dc-next');
    if (titleEl) titleEl.textContent = dcTitle;
    if (badgeEl) {
      badgeEl.textContent = dcStep === 1 ? 'Xác nhận lần 1 / 2' : 'Xác nhận cuối cùng (2 / 2)';
      badgeEl.className = dcStep === 1 ? 'badge-warn' : 'badge-danger';
    }
    if (msgEl) {
      msgEl.innerHTML = dcStep === 1
        ? escapeHtml(dcMessage)
        : '<b>Xác nhận lần cuối:</b> Thao tác này sẽ được thực thi ngay lập tức. Bạn chắc chắn đồng ý?';
    }
    if (nextBtn) {
      nextBtn.textContent = dcStep === 1 ? 'Tiếp tục tới Bước 2 →' : '✅ Xác nhận thực hiện';
    }
  }

  function closeDCModal() {
    const modal = document.getElementById('modal-step-double-confirm');
    if (modal) modal.classList.remove('open');
    dcCallback = null;
    dcStep = 1;
  }

  function bindDCModalEvents() {
    const btnClose = document.getElementById('btn-step-dc-close');
    const btnCancel = document.getElementById('btn-step-dc-cancel');
    const btnNext = document.getElementById('btn-step-dc-next');
    if (btnClose) btnClose.onclick = closeDCModal;
    if (btnCancel) btnCancel.onclick = closeDCModal;
    if (btnNext) {
      btnNext.onclick = () => {
        if (dcStep === 1) {
          dcStep = 2;
          renderDCModal();
        } else {
          const cb = dcCallback;
          closeDCModal();
          if (cb) cb();
        }
      };
    }
  }

  window.StepCore = {
    VERSION: STEP_APP_VERSION,
    SCIENTIFIC_COLORS,
    state: loadStepState(),
    currentWeekOffset: 0,
    activeParentTabId: null,
    activeTab: 'dashboard',
    save: saveStepState,
    reload: () => { window.StepCore.state = loadStepState(); },
    parseVNDate,
    formatVNDate,
    toISODate,
    addDays,
    getMondayOfWeek,
    escapeHtml,
    uid,
    findProgramInfo,
    findAllProgramsFlat,
    buildDetailFromTemplate,
    computeGlobalStats,
    openDoubleConfirm,
    bindDCModalEvents,
    getDefaultSlots,
    getDefaultTemplates
  };
})();
