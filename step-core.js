/* =========================================================
   ENGLISH STEP TRACKER V2.0 - CORE ENGINE & AUTO-MIGRATION
   ========================================================= */
const STORAGE_KEY = 'english_step_tracker_v2';
const DRIVE_DATA_FILE = 'English_Step_Tracker_Data.json';

const DEFAULT_STATE = {
  version: '2.0',
  lastUpdated: 0,
  settings: {
    targetHoursPerWeek: 15,
    blockMinutes: 30,
    netRatio: 5 / 6,
    milestoneStepHours: 200,
    slots: [
      { id: 'S1', name: 'Slot 1 (Sáng)', defaultProgram: '' },
      { id: 'S2', name: 'Slot 2 (Sáng)', defaultProgram: '' },
      { id: 'S3', name: 'Slot 3 (Trưa)', defaultProgram: '' },
      { id: 'S4', name: 'Slot 4 (Chiều)', defaultProgram: '' },
      { id: 'S5', name: 'Slot 5 (Tối)', defaultProgram: '' },
      { id: 'S6', name: 'Slot 6 (Tối)', defaultProgram: '' }
    ]
  },
  programs: [],
  weeks: [],
  templates: {},
  milestones: []
};

let appState = null;
let undoStack = [];
let selectedWeekIdx = 0;
let activeTab = 'dash';

function getTodayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
let asOfDate = getTodayISO();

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

function getMondayISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
}

function createBlankWeek(weekNum, startDateISO) {
  const dayNames = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];
  const days = [];
  for (let i = 0; i < 7; i++) {
    const slots = {};
    appState.settings.slots.forEach(s => {
      slots[s.id] = { program: s.defaultProgram || '', status: '' };
    });
    days.push({ date: addDaysISO(startDateISO, i), dayName: dayNames[i], slots });
  }
  return { id: 'W' + Date.now() + '_' + weekNum, label: 'Tuần ' + weekNum, startDate: startDateISO, days };
}

function migrateState(raw) {
  const base = JSON.parse(JSON.stringify(DEFAULT_STATE));
  if (!raw || typeof raw !== 'object') return base;
  base.version = '2.0';
  base.lastUpdated = Number(raw.lastUpdated || 0);
  if (raw.settings) {
    base.settings.targetHoursPerWeek = Number(raw.settings.targetHoursPerWeek) || 15;
    base.settings.blockMinutes = Number(raw.settings.blockMinutes) || 30;
    base.settings.netRatio = Number(raw.settings.netRatio) || (5 / 6);
    base.settings.milestoneStepHours = Number(raw.settings.milestoneStepHours) || 200;
    if (Array.isArray(raw.settings.slots) && raw.settings.slots.length > 0) {
      base.settings.slots = raw.settings.slots;
    }
  }
  base.programs = Array.isArray(raw.programs) ? raw.programs : [];
  base.weeks = Array.isArray(raw.weeks) ? raw.weeks : [];
  base.templates = (raw.templates && typeof raw.templates === 'object') ? raw.templates : {};
  base.milestones = Array.isArray(raw.milestones) ? raw.milestones : [];
  return base;
}

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    appState = saved ? migrateState(JSON.parse(saved)) : migrateState(null);
  } catch (e) {
    appState = migrateState(null);
  }
  if (appState.weeks.length === 0) {
    appState.weeks.push(createBlankWeek(1, getMondayISO(getTodayISO())));
  }
  selectedWeekIdx = Math.max(0, appState.weeks.length - 1);
}

function saveState(skipPush = false) {
  appState.lastUpdated = Date.now();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  if (!skipPush && window.DriveSync) {
    window.DriveSync.scheduleAutoPush();
  }
}

function pushUndo() {
  undoStack.push(JSON.stringify(appState));
  if (undoStack.length > 20) undoStack.shift();
  const btn = document.getElementById('btnUndo');
  if (btn) btn.disabled = false;
}

function undoLastAction() {
  if (undoStack.length === 0) return;
  appState = migrateState(JSON.parse(undoStack.pop()));
  saveState();
  const btn = document.getElementById('btnUndo');
  if (btn) btn.disabled = undoStack.length === 0;
  renderAll();
}

function getNetHoursPerBlock() {
  return (appState.settings.blockMinutes / 60) * appState.settings.netRatio;
}

function computeStats() {
  const hPerBlock = getNetHoursPerBlock();
  let totalBlocks = 0;
  const progBlocks = {};
  const weeklyData = [];

  appState.programs.forEach(p => { progBlocks[p.name] = 0; });

  appState.weeks.forEach(w => {
    let wBlocks = 0;
    (w.days || []).forEach(d => {
      if (d.date > asOfDate) return;
      Object.values(d.slots || {}).forEach(cell => {
        if (cell && (cell.status === 'Good' || cell.status === 'Inprocess')) {
          totalBlocks++;
          wBlocks++;
          if (cell.program) {
            progBlocks[cell.program] = (progBlocks[cell.program] || 0) + 1;
          }
        }
      });
    });
    weeklyData.push({ label: w.label, startDate: w.startDate, hours: +(wBlocks * hPerBlock).toFixed(2) });
  });

  const totalHours = +(totalBlocks * hPerBlock).toFixed(2);
  const step = appState.settings.milestoneStepHours || 200;
  const nextMilestone = (Math.floor(totalHours / step) + 1) * step;
  const prevMilestone = nextMilestone - step;
  const milestonePct = Math.min(100, Math.round(((totalHours - prevMilestone) / step) * 100));

  return { totalBlocks, totalHours, progBlocks, weeklyData, nextMilestone, prevMilestone, milestonePct };
}

function toggleGuide() {
  const el = document.getElementById('guidePanel');
  if (el) el.classList.toggle('open');
}

function changeAsOfDate(val) {
  if (!val) return;
  asOfDate = val;
  renderAll();
}

function resetAsOfDate() {
  asOfDate = getTodayISO();
  const inp = document.getElementById('asOfDateInput');
  if (inp) inp.value = asOfDate;
  renderAll();
}

function exportJSON() {
  const blob = new Blob([JSON.stringify(appState, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `English_Step_Tracker_V2_${getTodayISO()}.json`;
  a.click();
}

function importJSON(ev) {
  const file = ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      pushUndo();
      appState = migrateState(parsed);
      saveState();
      selectedWeekIdx = Math.max(0, appState.weeks.length - 1);
      renderAll();
      alert('✅ Nhập dữ liệu JSON thành công!');
    } catch (err) {
      alert('⚠️ File JSON không hợp lệ!');
    }
  };
  reader.readAsText(file);
  ev.target.value = '';
}

function resetBlankTemplate() {
  if (!confirm('⚠️ Bạn có chắc muốn xóa toàn bộ dữ liệu hiện tại để đưa về Template trắng chuẩn không? (Nên Xuất JSON trước khi xóa)')) return;
  pushUndo();
  appState = migrateState(null);
  appState.weeks.push(createBlankWeek(1, getMondayISO(getTodayISO())));
  selectedWeekIdx = 0;
  saveState();
  renderAll();
}
