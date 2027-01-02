/* ==========================================================================
 STEP TRACKER V6.3 [BETA MIRROR] - CORE DATA, SCHEMA, LOCK & MASTER TEMPLATES
 - Preserves sequential stage-lock rule (unlock next stage only when previous
 stage is 100% done; supports paused lessons without breaking lock logic)
 - Provides dynamic Master Templates (2-column editor compatible)
 - Provides default Slots (10 pastel/low-eye-strain colors) & Curricula
 ========================================================================== */

(function () {
 'use strict';

 const Core = window.EP_Core;
 if (!Core) return;

 const SLOT_PALETTE_10 = [
 '#DBEAFE', // Soft Sky
 '#DCFCE7', // Mint Sage
 '#FEF3C7', // Warm Cream
 '#FCE7F3', // Soft Rose
 '#EDE9FE', // Lavender Mist
 '#E0F2FE', // Ice Cyan
 '#FFEDD5', // Peach Sand
 '#F1F5F9', // Cool Slate
 '#ECFCCB', // Lime Dew
 '#FAE8FF' // Lilac Fog
 ];

 const DEFAULT_SLOTS = [
 { id: 'slot_1', where: 'Home', name: 'Listening & Shadowing', color: '#DBEAFE', enabled: true },
 { id: 'slot_2', where: 'Home', name: 'Dictation (GOM)', color: '#DCFCE7', enabled: true },
 { id: 'slot_3', where: 'Home', name: 'Mini-Story / Q&A', color: '#FEF3C7', enabled: true },
 { id: 'slot_4', where: 'Commute', name: 'Audio Review', color: '#E0F2FE', enabled: true },
 { id: 'slot_5', where: 'Desk', name: 'Vocab 95/5 & Anki', color: '#EDE9FE', enabled: true },
 { id: 'slot_6', where: 'Weekend', name: 'Spaced Review', color: '#FFEDD5', enabled: true }
 ];

 const DEFAULT_PROGRAM_GROUPS = [
 {
 id: 'pg_ee',
 name: 'Effortless English',
 programs: [
 { id: 'prog_orig', name: 'Original Course', color: '#3F7D6A' },
 { id: 'prog_flow', name: 'Flow Course', color: '#2B6CB0' },
 { id: 'prog_power', name: 'Power Course', color: '#7C3AED' }
 ]
 },
 {
 id: 'pg_bookworms',
 name: 'Oxford Bookworms',
 programs: [
 { id: 'prog_bw_1', name: 'Level 1–2 Graded', color: '#D97706' }
 ]
 }
 ];

 const DEFAULT_TEMPLATES = [
 {
 id: 'tpl_ee_standard',
 name: 'Effortless English Chuẩn (5 bước)',
 description: 'Quy trình chuẩn cho bài Mini-Story / Point of View / Main Audio.',
 columns: [
 { key: 'step', label: 'Bước / Hoạt động' },
 { key: 'target', label: 'Mục tiêu' },
 { key: 'note', label: 'Ghi chú / Tốc độ' }
 ],
 rows: [
 { step: '1. Nghe tổng thể không nhìn chữ', target: 'Nắm ý chính', note: '1.0x' },
 { step: '2. Dictation 1–2 câu (GOM)', target: 'Bắt âm & nối âm', note: '0.85x–1.0x' },
 { step: '3. Shadowing theo cụm', target: 'Nhịp điệu & ngữ điệu', note: '1.0x' },
 { step: '4. Mini-Story / Trả lời nhanh', target: 'Phản xạ nói', note: 'Tạm dừng trả lời to' },
 { step: '5. Ôn từ vựng 95/5 & Anki', target: 'Giữ nhớ lâu', note: 'Ghi ví dụ ngắn' }
 ]
 },
 {
 id: 'tpl_quick_3',
 name: 'Rút gọn 3 bước (Ôn nhanh)',
 description: 'Dùng cho bài ngắn hoặc buổi bù giờ.',
 columns: [
 { key: 'step', label: 'Bước / Hoạt động' },
 { key: 'target', label: 'Mục tiêu' },
 { key: 'note', label: 'Ghi chú / Tốc độ' }
 ],
 rows: [
 { step: '1. Nghe & Shadowing', target: 'Nhắc lại liền mạch', note: '1.0x' },
 { step: '2. Kiểm tra từ khó', target: 'Xử lý điểm mù', note: 'Đối chiếu transcript' },
 { step: '3. Đọc lại to 1 lượt', target: 'Tự tin phát âm', note: 'Ghi âm nếu cần' }
 ]
 }
 ];

 function getMondayOfWeekISO(isoStr) {
 const dt = Core.parseLocalISO(isoStr) || new Date();
 const day = dt.getDay(); // 0=Sun, 1=Mon
 const diff = day === 0 ? -6 : 1 - day;
 dt.setDate(dt.getDate() + diff);
 return Core.toLocalISO(dt);
 }

 function createDefaultStepState() {
 const startMonday = getMondayOfWeekISO(Core.todayISO());
 return {
 config: {
 startDateISO: startMonday,
 slotMinutes: 25,
 weeklyTargetHours: 15,
 slots: JSON.parse(JSON.stringify(DEFAULT_SLOTS)),
 programGroups: JSON.parse(JSON.stringify(DEFAULT_PROGRAM_GROUPS)),
 templates: JSON.parse(JSON.stringify(DEFAULT_TEMPLATES)),
 exams200h: []
 },
 logs: {}, // key: `${dateISO}__${slotId}` -> { status: 'good'|'inprocess'|'bad'|'ignore', programId, lessonId, note }
 stages: [], // [{ id, groupId, programId, name, goal, lessons: [{ id, title, paused, done, templateId, activities: [] }] }]
 activeParentTab: 'all',
 lessonFilter: 'all', // 'all' | 'active' | 'paused'
 selectedActivity: {
 groupId: '',
 programId: '',
 lessonId: '',
 templateId: 'tpl_ee_standard'
 },
 selectedTemplateId: 'tpl_ee_standard'
 };
 }

 function ensureStepState() {
 const db = Core.getMasterDB();
 const def = createDefaultStepState();
 const s = db.step && typeof db.step === 'object' ? db.step : {};

 s.config = Object.assign({}, def.config, s.config || {});
 if (!s.config.startDateISO) s.config.startDateISO = def.config.startDateISO;
 s.config.slotMinutes = Number(s.config.slotMinutes) || 25;
 s.config.weeklyTargetHours = Number(s.config.weeklyTargetHours) || 15;
 if (!Array.isArray(s.config.slots) || !s.config.slots.length) {
 s.config.slots = JSON.parse(JSON.stringify(DEFAULT_SLOTS));
 }
 if (!Array.isArray(s.config.programGroups) || !s.config.programGroups.length) {
 s.config.programGroups = JSON.parse(JSON.stringify(DEFAULT_PROGRAM_GROUPS));
 }
 if (!Array.isArray(s.config.templates) || !s.config.templates.length) {
 s.config.templates = JSON.parse(JSON.stringify(DEFAULT_TEMPLATES));
 }
 if (!Array.isArray(s.config.exams200h)) s.config.exams200h = [];

 if (!s.logs || typeof s.logs !== 'object') s.logs = {};
 if (!Array.isArray(s.stages)) s.stages = [];

 s.stages.forEach((st) => {
 if (!Array.isArray(st.lessons)) st.lessons = [];
 st.lessons.forEach((ls) => {
 ls.paused = Boolean(ls.paused);
 ls.done = Boolean(ls.done);
 if (!Array.isArray(ls.activities)) ls.activities = [];
 });
 });

 if (!s.activeParentTab) s.activeParentTab = 'all';
 if (!['all', 'active', 'paused'].includes(s.lessonFilter)) s.lessonFilter = 'all';
 s.selectedActivity = Object.assign({}, def.selectedActivity, s.selectedActivity || {});
 if (!s.selectedTemplateId) s.selectedTemplateId = s.config.templates[0].id;

 if (!db.step || JSON.stringify(db.step) !== JSON.stringify(s)) {
 db.step = s;
 Core.saveMasterDB(db, true);
 }
 return s;
 }

 function saveStepState(stepState, skipDrivePush) {
 const db = Core.getMasterDB();
 db.step = stepState;
 Core.saveMasterDB(db, skipDrivePush);
 }

 function flattenPrograms(stepState) {
 const out = [];
 (stepState.config.programGroups || []).forEach((grp) => {
 (grp.programs || []).forEach((prog) => {
 out.push({
 groupId: grp.id,
 groupName: grp.name,
 id: prog.id,
 name: prog.name,
 color: prog.color || '#3F7D6A'
 });
 });
 });
 return out;
 }

 /* ========================================================================
 SEQUENTIAL STAGE LOCK RULE (Preserved 100%)
 - Stage index 0 is always unlocked.
 - Stage index i > 0 is unlocked ONLY if every lesson in stage i-1 is done
 (paused lessons still belong to the stage and do NOT bypass lock).
 ======================================================================== */
 function isStageLocked(stepState, stageIndex) {
 if (stageIndex <= 0) return false;
 const prev = stepState.stages[stageIndex - 1];
 if (!prev || !Array.isArray(prev.lessons) || !prev.lessons.length) return false;
 return !prev.lessons.every((ls) => Boolean(ls.done));
 }

 function computeStageStats(stage) {
 const lessons = Array.isArray(stage.lessons) ? stage.lessons : [];
 const total = lessons.length;
 const paused = lessons.filter((l) => Boolean(l.paused)).length;
 const done = lessons.filter((l) => Boolean(l.done)).length;
 const active = total - done - paused;
 const pct = total > 0 ? Math.round((done / total) * 100) : 0;
 return { total, done, paused, active: Math.max(0, active), pct };
 }

 function computeGlobalHoursStats(stepState) {
 const slotMins = Number(stepState.config.slotMinutes) || 25;
 const logs = stepState.logs || {};
 let goodSlots = 0;
 let inprocSlots = 0;
 const studyDaysSet = new Set();
 const byProgram = {};

 Object.keys(logs).forEach((key) => {
 const entry = logs[key];
 if (!entry || !entry.status) return;
 const dateISO = key.split('__')[0];
 if (entry.status === 'good') {
 goodSlots += 1;
 if (dateISO) studyDaysSet.add(dateISO);
 const pid = entry.programId || '_unassigned';
 if (!byProgram[pid]) byProgram[pid] = { goodSlots: 0, days: new Set() };
 byProgram[pid].goodSlots += 1;
 if (dateISO) byProgram[pid].days.add(dateISO);
 } else if (entry.status === 'inprocess') {
 inprocSlots += 1;
 if (dateISO) studyDaysSet.add(dateISO);
 }
 });

 const totalHours = (goodSlots * slotMins) / 60;
 const studyDays = studyDaysSet.size;
 const next200hCycle = (Math.floor(totalHours / 200) + 1) * 200;
 const currentInCycle = totalHours % 200;

 return {
 goodSlots,
 inprocSlots,
 totalHours,
 studyDays,
 next200hCycle,
 currentInCycle,
 byProgram
 };
 }

 window.EP_StepCore = {
 SLOT_PALETTE_10,
 DEFAULT_SLOTS,
 DEFAULT_PROGRAM_GROUPS,
 DEFAULT_TEMPLATES,
 getMondayOfWeekISO,
 createDefaultStepState,
 ensureStepState,
 saveStepState,
 flattenPrograms,
 isStageLocked,
 computeStageStats,
 computeGlobalHoursStats
 };
})();
