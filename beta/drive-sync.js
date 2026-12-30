/* ==========================================================================
 ENGLISH PROGRAM V6.0 FINAL [BETA MIRROR] - UNIFIED CONDUCTOR, MASTER DB,
 GOOGLE DRIVE SYNC & MULTI-SHOT SCREENSHOT-TO-PDF STUDIO
 - Version V6.1 BETA (?v=6) across Hub, Step, Review, Vocab
 - Preserves 100% V5/V6 fixed Google OAuth Client ID & 1-tap sync flow
 - Strict real-calendar DD/MM/YYYY validation (blocks invalid dates like 31/02)
 - Full Bilingual VI <-> EN toggle across all pages
 - Built-in Multi-Screenshot Capture + Annotate (Draw/Rect/Text/Undo/Delete)
   + Merge into 1 single PDF with context metadata footer
 ========================================================================== */

(function () {
 'use strict';

 const APP_VERSION = '6';
 const MASTER_KEY = 'ep_master_db_v50';
 const LEGACY_MASTER_KEY = 'ep_master_db_v40';
 const CLIENT_ID = '870229264648-74saji4ebdf226etn5ogpmpe0fsf94jk.apps.googleusercontent.com';
 const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
 const DRIVE_FOLDER_NAME = 'English_Program_Sync';
 const MASTER_FILE_NAME = 'English_Program_Master_DB.json';

 const TOKEN_KEY = 'ep_gdrive_token_v5';
 const EXPIRY_KEY = 'ep_gdrive_expiry_v5';
 const EMAIL_KEY = 'ep_gdrive_email_v5';
 const LANG_KEY = 'ep_ui_lang_v5';

 /* ========================================================================
 1. STRICT REAL-CALENDAR DATE ENGINE (YYYY-MM-DD <-> DD/MM/YYYY)
 ======================================================================== */
 function pad2(n) {
 return String(n).padStart(2, '0');
 }

 function toLocalISO(d) {
 const dt = d instanceof Date ? d : new Date();
 return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
 }

 function todayISO() {
 return toLocalISO(new Date());
 }

 function isValidCalendarParts(day, month, year) {
 if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year)) return false;
 if (year < 1900 || year > 2100) return false;
 if (month < 1 || month > 12) return false;
 const daysInMonth = new Date(year, month, 0).getDate();
 return day >= 1 && day <= daysInMonth;
 }

 function parseLocalISO(isoStr) {
 if (!isoStr || typeof isoStr !== 'string') return null;
 const m = isoStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if (!m) return null;
 const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
 if (!isValidCalendarParts(d, mo, y)) return null;
 return new Date(y, mo - 1, d);
 }

 function formatVNDate(isoStr) {
 if (!isoStr) return '--/--/----';
 const clean = String(isoStr).trim().slice(0, 10);
 const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if (m) return `${m[3]}/${m[2]}/${m[1]}`;
 const vn = clean.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
 if (vn) return `${pad2(vn[1])}/${pad2(vn[2])}/${vn[3]}`;
 return clean;
 }

 function parseVNDateToISO(vnStr) {
 if (!vnStr || typeof vnStr !== 'string') return null;
 const s = vnStr.trim();
 if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
 return parseLocalISO(s) ? s : null;
 }
 const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
 if (!m) return null;
 const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
 if (!isValidCalendarParts(d, mo, y)) return null;
 return `${y}-${pad2(mo)}-${pad2(d)}`;
 }

 function addDaysISO(isoStr, days) {
 const dt = parseLocalISO(isoStr) || new Date();
 dt.setDate(dt.getDate() + Number(days || 0));
 return toLocalISO(dt);
 }

 function diffDaysISO(startISO, endISO) {
 const a = parseLocalISO(startISO);
 const b = parseLocalISO(endISO);
 if (!a || !b) return 0;
 return Math.round((b.getTime() - a.getTime()) / 86400000);
 }

 function formatVNDateInputMask(el) {
 if (!el) return;
 let v = el.value.replace(/[^\d]/g, '').slice(0, 8);
 if (v.length >= 2) {
 let dd = Number(v.slice(0, 2));
 if (dd > 31) v = '31' + v.slice(2);
 else if (dd === 0) v = '01' + v.slice(2);
 }
 if (v.length >= 4) {
 let mm = Number(v.slice(2, 4));
 if (mm > 12) v = v.slice(0, 2) + '12' + v.slice(4);
 else if (mm === 0) v = v.slice(0, 2) + '01' + v.slice(4);
 }
 if (v.length >= 5) v = `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4)}`;
 else if (v.length >= 3) v = `${v.slice(0, 2)}/${v.slice(2)}`;
 el.value = v;
 }

 function bindGlobalDateGuards() {
 document.querySelectorAll('.input-date-vn, input[data-vn-date]').forEach((inp) => {
 if (inp.dataset.vnBound) return;
 inp.dataset.vnBound = '1';
 inp.addEventListener('input', () => formatVNDateInputMask(inp));
 inp.addEventListener('blur', () => {
 const val = inp.value.trim();
 if (!val) return;
 const iso = parseVNDateToISO(val);
 if (!iso) {
 showToast(getLang() === 'en'
 ? `❌ Invalid calendar date "${val}". Use real DD/MM/YYYY.`
 : `❌ Ngày "${val}" không tồn tại trên lịch thực tế! Hãy nhập đúng DD/MM/YYYY.`);
 inp.focus();
 } else {
 inp.value = formatVNDate(iso);
 }
 });
 });
 }

 /* ========================================================================
 2. DEFAULT MASTER DB & AUTO-MIGRATION (V1 / V4 / V5.x -> V6)
 ======================================================================== */
 function createEmptyMasterDB() {
 return {
 version: APP_VERSION,
 lastUpdated: Date.now(),
 step: null,
 review: null,
 vocab: null
 };
 }

 function migrateOldDataIfNeeded() {
 let raw = localStorage.getItem(MASTER_KEY);
 if (raw) {
 try {
 const parsed = JSON.parse(raw);
 if (parsed && typeof parsed === 'object') {
 parsed.version = APP_VERSION;
 return parsed;
 }
 } catch (e) {}
 }

 const db = createEmptyMasterDB();
 let migrated = false;

 const rawV4 = localStorage.getItem(LEGACY_MASTER_KEY);
 if (rawV4) {
 try {
 const v4 = JSON.parse(rawV4);
 if (v4 && typeof v4 === 'object') {
 if (v4.step) db.step = v4.step;
 if (v4.review) db.review = v4.review;
 if (v4.vocab) db.vocab = v4.vocab;
 db.lastUpdated = v4.lastUpdated || Date.now();
 migrated = true;
 }
 } catch (e) {}
 }

 if (!db.step) {
 const sOld = localStorage.getItem('english_step_tracker_v2') || localStorage.getItem('english_step_tracker_v1');
 if (sOld) { try { db.step = JSON.parse(sOld); migrated = true; } catch (e) {} }
 }
 if (!db.review) {
 const rOld = localStorage.getItem('sunday_review_tracker_v1');
 if (rOld) { try { db.review = JSON.parse(rOld); migrated = true; } catch (e) {} }
 }
 if (!db.vocab) {
 const vOld = localStorage.getItem('vocab_95_5_tracker_v1') || localStorage.getItem('ep_vocab_v1');
 if (vOld) { try { db.vocab = JSON.parse(vOld); migrated = true; } catch (e) {} }
 }

 if (migrated) {
 db.version = APP_VERSION;
 localStorage.setItem(MASTER_KEY, JSON.stringify(db));
 }
 return db;
 }

 function getMasterDB() {
 return migrateOldDataIfNeeded();
 }

 function saveMasterDB(db, skipDrivePush) {
 if (!db || typeof db !== 'object') return;
 db.version = APP_VERSION;
 db.lastUpdated = Date.now();
 localStorage.setItem(MASTER_KEY, JSON.stringify(db));
 window.dispatchEvent(new CustomEvent('ep-db-updated', { detail: db }));
 if (!skipDrivePush && getValidToken()) {
 scheduleBackgroundDriveSync();
 }
 }

 function hasAnyLocalData(db) {
 if (!db) return false;
 const hasStep = db.step && (
 (db.step.logs && Object.keys(db.step.logs).length > 0) ||
 (db.step.programs && db.step.programs.length > 0) ||
 (db.step.courses && db.step.courses.length > 0)
 );
 const hasRev = db.review && (
 (db.review.items && db.review.items.length > 0) ||
 (db.review.decks && db.review.decks.length > 0)
 );
 const hasVoc = db.vocab && (
 (db.vocab.knownWords && db.vocab.knownWords.length > 0) ||
 (db.vocab.ignoredWords && db.vocab.ignoredWords.length > 0) ||
 (db.vocab.coreWords && db.vocab.coreWords.length > 0)
 );
 return Boolean(hasStep || hasRev || hasVoc);
 }

 /* ========================================================================
 3. UI HELPERS: TOAST & SAFE DESTRUCTIVE GUARD MODAL
 ======================================================================== */
 function showToast(msg, duration) {
 let box = document.getElementById('ep-toast-container');
 if (!box) {
 box = document.createElement('div');
 box.id = 'ep-toast-container';
 box.className = 'toast-container';
 document.body.appendChild(box);
 }
 const item = document.createElement('div');
 item.className = 'toast-msg';
 item.textContent = msg;
 box.appendChild(item);
 setTimeout(() => {
 item.style.opacity = '0';
 item.style.transition = 'opacity 0.25s ease';
 setTimeout(() => item.remove(), 260);
 }, duration || 3200);
 }

 function confirmAction(title, message, onConfirm, isDestructive) {
 let modal = document.getElementById('ep-global-confirm-modal');
 if (!modal) {
 modal = document.createElement('div');
 modal.id = 'ep-global-confirm-modal';
 modal.className = 'modal-backdrop';
 modal.innerHTML = `
 <div class="modal-box" style="max-width:480px;">
 <div class="modal-header">
 <h3 class="modal-title" id="ep-confirm-title"></h3>
 <button type="button" class="btn btn-subtle btn-xs" id="ep-confirm-close">✖</button>
 </div>
 <div id="ep-confirm-body" style="font-size:0.94rem;line-height:1.55;color:#1A1A1A;"></div>
 <div class="modal-footer">
 <button type="button" class="btn btn-subtle" id="ep-confirm-cancel"></button>
 <button type="button" class="btn" id="ep-confirm-ok"></button>
 </div>
 </div>`;
 document.body.appendChild(modal);
 }

 const lang = getLang();
 document.getElementById('ep-confirm-title').textContent = title || (lang === 'en' ? 'Confirm Action' : 'Xác nhận thao tác');
 document.getElementById('ep-confirm-body').innerHTML = message;
 const cancelBtn = document.getElementById('ep-confirm-cancel');
 const okBtn = document.getElementById('ep-confirm-ok');
 const closeBtn = document.getElementById('ep-confirm-close');

 cancelBtn.textContent = lang === 'en' ? 'Cancel' : 'Hủy bỏ';
 okBtn.textContent = lang === 'en' ? 'Confirm' : 'Đồng ý xác nhận';
 okBtn.className = isDestructive ? 'btn btn-danger' : 'btn';

 const closeModal = () => modal.classList.remove('open');
 cancelBtn.onclick = closeModal;
 closeBtn.onclick = closeModal;
 okBtn.onclick = () => {
 closeModal();
 if (typeof onConfirm === 'function') onConfirm();
 };
 modal.classList.add('open');
 }

 /* ========================================================================
 4. BILINGUAL ENGINE (VI <-> EN)
 ======================================================================== */
 const EN_DICT = {
 '🏠 Trang chủ': '🏠 Home',
 '☁️ Đồng bộ Google Drive': '☁️ Sync Google Drive',
 '📖 Hướng dẫn sử dụng': '📖 User Guide',
 '⬇ Export Data (.json)': '⬇ Export Data (.json)',
 '⬆ Import Data (.json)': '⬆ Import Data (.json)',
 '🗑 Làm trắng dữ liệu': '🗑 Reset Data',
 '🗑️ Làm trắng dữ liệu': '🗑️ Reset Data',
 '◀ Tuần trước': '◀ Prev Week',
 'Tuần sau ▶': 'Next Week ▶',
 '📍 Tuần hiện tại': '📍 Current Week',
 '◀ Ngày trước': '◀ Prev Day',
 'Ngày sau ▶': 'Next Day ▶',
 '📍 Hôm nay': '📍 Today',
 '➕ Thêm giai đoạn': '➕ Add Stage',
 '➕ Thêm giáo trình': '➕ Add Course',
 '➕ Ghi điểm thi 200h': '➕ Log 200h Exam',
 '💾 Lưu cấu hình chung': '💾 Save General Settings',
 '➕ Thêm giáo trình mới': '➕ Add New Course',
 '➕ Thêm Slot mới': '➕ Add New Slot',
 '➕ Thêm bài ôn mới': '➕ Add Review Lesson',
 '📚 Quản lý Bộ Lớn – Giáo Trình': '📚 Manage Curricula',
 '🔍 Phân Tích Chuẩn 95/5': '🔍 Analyze 95/5 Text',
 '📂 Nạp tệp (.txt / .pdf / .docx)': '📂 Load File (.txt / .pdf / .docx)',
 '🧹 Xóa khung văn bản': '🧹 Clear Text',
 '📋 Sao chép danh sách từ mới': '📋 Copy Unknown Words',
 'Hủy': 'Cancel',
 'Đóng': 'Close',
 'Đã hiểu': 'Got It',
 'Hoàn tất': 'Done'
 };

 function getLang() {
 return localStorage.getItem(LANG_KEY) || 'vi';
 }

 function applyLanguageToDOM() {
 const lang = getLang();
 document.querySelectorAll('[data-i18n]').forEach((el) => {
 const viText = el.getAttribute('data-vi') || el.textContent;
 if (!el.getAttribute('data-vi')) el.setAttribute('data-vi', viText);
 const enText = el.getAttribute('data-i18n');
 el.textContent = lang === 'en' ? enText : viText;
 });

 document.querySelectorAll('button, a.btn, span.badge, h2.card-title').forEach((el) => {
 if (el.children.length > 0) return;
 const current = el.textContent.trim();
 if (lang === 'en') {
 if (EN_DICT[current]) {
 el.setAttribute('data-orig-vi', current);
 el.textContent = EN_DICT[current];
 }
 } else {
 const orig = el.getAttribute('data-orig-vi');
 if (orig) el.textContent = orig;
 }
 });
 }

 function setLang(lang) {
 const next = lang === 'en' ? 'en' : 'vi';
 localStorage.setItem(LANG_KEY, next);
 updateInjectedHeaderControls();
 applyLanguageToDOM();
 window.dispatchEvent(new CustomEvent('ep-lang-changed', { detail: next }));
 }

 function toggleLang() {
 setLang(getLang() === 'vi' ? 'en' : 'vi');
 }

 /* ========================================================================
 5. GOOGLE DRIVE SYNC (PRESERVES 100% V5 CLIENT_ID & FOLDER FLOW)
 ======================================================================== */
 let tokenClient = null;
 let gisLoaded = false;
 let syncTimer = null;
 let cachedFolderId = null;

 function getValidToken() {
 const tok = localStorage.getItem(TOKEN_KEY);
 const exp = Number(localStorage.getItem(EXPIRY_KEY) || 0);
 if (tok && Date.now() < exp - 60000) return tok;
 return null;
 }

 function setDrivePill(status, text) {
 const pill = document.getElementById('drive-status-pill');
 if (!pill) return;
 pill.className = 'drive-status-pill' + (status ? ' ' + status : '');
 pill.textContent = text;
 }

 function loadGisScript() {
 return new Promise((resolve) => {
 if (gisLoaded || (window.google && window.google.accounts && window.google.accounts.oauth2)) {
 gisLoaded = true;
 return resolve(true);
 }
 const s = document.createElement('script');
 s.src = 'https://accounts.google.com/gsi/client';
 s.async = true;
 s.defer = true;
 s.onload = () => { gisLoaded = true; resolve(true); };
 s.onerror = () => resolve(false);
 document.head.appendChild(s);
 });
 }

 async function initTokenClient(callback) {
 const ok = await loadGisScript();
 if (!ok || !window.google || !window.google.accounts) return false;
 tokenClient = window.google.accounts.oauth2.initTokenClient({
 client_id: CLIENT_ID,
 scope: DRIVE_SCOPE,
 callback: (resp) => {
 if (resp && resp.access_token) {
 const expiresIn = Number(resp.expires_in || 3599) * 1000;
 localStorage.setItem(TOKEN_KEY, resp.access_token);
 localStorage.setItem(EXPIRY_KEY, String(Date.now() + expiresIn));
 fetchUserEmail(resp.access_token);
 if (typeof callback === 'function') callback(resp.access_token);
 }
 }
 });
 return true;
 }

 async function fetchUserEmail(token) {
 try {
 const res = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', {
 headers: { Authorization: 'Bearer ' + token }
 });
 if (res.ok) {
 const data = await res.json();
 if (data && data.user && data.user.emailAddress) {
 localStorage.setItem(EMAIL_KEY, data.user.emailAddress);
 updateStatusBadgeConnected();
 }
 }
 } catch (e) {}
 }

 function updateStatusBadgeConnected() {
 const lang = getLang();
 const email = localStorage.getItem(EMAIL_KEY) || '';
 const label = lang === 'en'
 ? `☁️ Drive: Synced${email ? ' (' + email + ')' : ''}`
 : `☁️ Drive: Đã đồng bộ${email ? ' (' + email + ')' : ''}`;
 setDrivePill('connected', label);
 }

 async function driveFetch(url, options, token) {
 const tk = token || getValidToken();
 if (!tk) throw new Error('NO_TOKEN');
 const headers = Object.assign({}, options && options.headers ? options.headers : {}, {
 Authorization: 'Bearer ' + tk
 });
 const res = await fetch(url, Object.assign({}, options, { headers }));
 if (res.status === 401) {
 localStorage.removeItem(TOKEN_KEY);
 localStorage.removeItem(EXPIRY_KEY);
 throw new Error('TOKEN_EXPIRED');
 }
 return res;
 }

 async function ensureSyncFolder(token) {
 if (cachedFolderId) return cachedFolderId;
 const q = encodeURIComponent(`name='${DRIVE_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
 const res = await driveFetch(
 `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc`,
 {},
 token
 );
 const data = await res.json();
 if (data.files && data.files.length > 0) {
 cachedFolderId = data.files[0].id;
 return cachedFolderId;
 }
 const createRes = await driveFetch(
 'https://www.googleapis.com/drive/v3/files',
 {
 method: 'POST',
 headers: { 'Content-Type': 'application/json' },
 body: JSON.stringify({
 name: DRIVE_FOLDER_NAME,
 mimeType: 'application/vnd.google-apps.folder'
 })
 },
 token
 );
 const folder = await createRes.json();
 cachedFolderId = folder.id;
 return cachedFolderId;
 }

 async function findBestDriveFile(fileName, folderId, token) {
 const q = encodeURIComponent(`name='${fileName}' and trashed=false`);
 const res = await driveFetch(
 `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,size,modifiedTime,parents)`,
 {},
 token
 );
 const data = await res.json();
 const files = data.files || [];
 if (!files.length) return null;

 files.sort((a, b) => {
 const sa = Number(a.size || 0);
 const sb = Number(b.size || 0);
 if (sb !== sa) return sb - sa;
 return new Date(b.modifiedTime || 0).getTime() - new Date(a.modifiedTime || 0).getTime();
 });

 const best = files[0];
 if (folderId && (!best.parents || !best.parents.includes(folderId))) {
 try {
 const prevParents = (best.parents || []).join(',');
 await driveFetch(
 `https://www.googleapis.com/drive/v3/files/${best.id}?addParents=${folderId}${prevParents ? '&removeParents=' + prevParents : ''}`,
 { method: 'PATCH' },
 token
 );
 } catch (e) {}
 }
 return best;
 }

 async function uploadOrOverwriteDriveFile(fileName, jsonObj, token) {
 const tk = token || getValidToken();
 if (!tk) return false;
 const folderId = await ensureSyncFolder(tk);
 const existing = await findBestDriveFile(fileName, folderId, tk);
 const content = JSON.stringify(jsonObj, null, 2);

 const boundary = 'ep_v6_boundary_' + Date.now();
 const metadata = existing
 ? { name: fileName, mimeType: 'application/json' }
 : { name: fileName, mimeType: 'application/json', parents: [folderId] };

 const body =
 `--${boundary}\n` +
 `Content-Type: application/json; charset=UTF-8\n\n` +
 `${JSON.stringify(metadata)}\n` +
 `--${boundary}\n` +
 `Content-Type: application/json\n\n` +
 `${content}\n` +
 `--${boundary}--`;

 const url = existing
 ? `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=multipart`
 : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`;

 const res = await driveFetch(
 url,
 {
 method: existing ? 'PATCH' : 'POST',
 headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
 body
 },
 tk
 );
 return res.ok;
 }

 async function downloadDriveFileContent(fileId, token) {
 const res = await driveFetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {}, token);
 if (!res.ok) return null;
 return await res.json();
 }

 async function listBackupFilesInFolder(token) {
 const tk = token || getValidToken();
 if (!tk) return [];
 const folderId = await ensureSyncFolder(tk);
 const q = encodeURIComponent(`'${folderId}' in parents and mimeType='application/json' and trashed=false`);
 const res = await driveFetch(
 `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,size,modifiedTime)&orderBy=modifiedTime desc`,
 {},
 tk
 );
 const data = await res.json();
 return data.files || [];
 }

 async function syncWithDrive(manualTrigger) {
 const lang = getLang();
 let tk = getValidToken();

 if (!tk) {
 if (!manualTrigger) {
 const savedEmail = localStorage.getItem(EMAIL_KEY);
 if (savedEmail) {
 const ok = await initTokenClient(async (newTk) => {
 await performTwoWaySync(newTk, false);
 });
 if (ok && tokenClient) {
 try { tokenClient.requestAccessToken({ prompt: '', login_hint: savedEmail }); } catch (e) {}
 }
 }
 return;
 }
 const ok = await initTokenClient(async (newTk) => {
 await performTwoWaySync(newTk, true);
 });
 if (!ok || !tokenClient) {
 showToast(lang === 'en' ? 'Could not load Google Auth.' : 'Không thể tải thư viện xác thực Google.');
 return;
 }
 const hint = localStorage.getItem(EMAIL_KEY);
 tokenClient.requestAccessToken(hint ? { prompt: '', login_hint: hint } : { prompt: 'select_account' });
 return;
 }

 await performTwoWaySync(tk, manualTrigger);
 }

 async function performTwoWaySync(token, manualTrigger) {
 const lang = getLang();
 setDrivePill('', lang === 'en' ? '☁️ Drive: Syncing...' : '☁️ Drive: Đang đồng bộ...');
 try {
 const folderId = await ensureSyncFolder(token);
 const localDB = getMasterDB();
 const remoteFile = await findBestDriveFile(MASTER_FILE_NAME, folderId, token);

 if (!remoteFile) {
 await uploadOrOverwriteDriveFile(MASTER_FILE_NAME, localDB, token);
 updateStatusBadgeConnected();
 if (manualTrigger) showToast(lang === 'en' ? 'Uploaded Master DB to Drive!' : 'Đã tạo & đồng bộ dữ liệu lên Google Drive!');
 return;
 }

 const remoteDB = await downloadDriveFileContent(remoteFile.id, token);
 if (!remoteDB || typeof remoteDB !== 'object') {
 await uploadOrOverwriteDriveFile(MASTER_FILE_NAME, localDB, token);
 updateStatusBadgeConnected();
 return;
 }

 if (!hasAnyLocalData(localDB) && hasAnyLocalData(remoteDB)) {
 updateStatusBadgeConnected();
 confirmAction(
 lang === 'en' ? '☁️ Cloud Backup Found (V6)' : '☁️ Phát Hiện Dữ Liệu Sao Lưu Trên Drive',
 lang === 'en'
 ? 'Your browser currently has no study data, but a backup exists in <b>English_Program_Sync</b>. Restore it now?'
 : 'Trình duyệt hiện chưa có dữ liệu học tập, nhưng trên thư mục <b>English_Program_Sync</b> của Google Drive đã có bản sao lưu. Bạn có muốn khôi phục ngay không?',
 () => {
 remoteDB.version = APP_VERSION;
 localStorage.setItem(MASTER_KEY, JSON.stringify(remoteDB));
 showToast(lang === 'en' ? 'Restored data from Google Drive!' : 'Đã khôi phục dữ liệu từ Google Drive thành công!');
 setTimeout(() => window.location.reload(), 500);
 },
 false
 );
 return;
 }

 const localTime = Number(localDB.lastUpdated || 0);
 const remoteTime = Number(remoteDB.lastUpdated || 0);

 if (remoteTime > localTime + 2000 && hasAnyLocalData(remoteDB)) {
 remoteDB.version = APP_VERSION;
 localStorage.setItem(MASTER_KEY, JSON.stringify(remoteDB));
 window.dispatchEvent(new CustomEvent('ep-db-updated', { detail: remoteDB }));
 if (manualTrigger) showToast(lang === 'en' ? 'Pulled latest data from Drive!' : 'Đã cập nhật dữ liệu mới nhất từ Google Drive!');
 } else {
 await uploadOrOverwriteDriveFile(MASTER_FILE_NAME, localDB, token);
 if (manualTrigger) showToast(lang === 'en' ? 'Synced to Google Drive!' : 'Đã đồng bộ dữ liệu lên Google Drive!');
 }
 updateStatusBadgeConnected();
 } catch (err) {
 setDrivePill('error', lang === 'en' ? '☁️ Drive: Reconnect needed' : '☁️ Drive: Cần kết nối lại');
 if (manualTrigger) showToast(lang === 'en' ? 'Drive sync failed. Please reconnect.' : 'Lỗi đồng bộ Drive. Vui lòng bấm kết nối lại.');
 }
 }

 function scheduleBackgroundDriveSync() {
 clearTimeout(syncTimer);
 syncTimer = setTimeout(() => {
 const tk = getValidToken();
 if (tk) {
 uploadOrOverwriteDriveFile(MASTER_FILE_NAME, getMasterDB(), tk)
 .then((ok) => { if (ok) updateStatusBadgeConnected(); })
 .catch(() => {});
 }
 }, 2500);
 }

 /* ========================================================================
 6. MULTI-SHOT SCREENSHOT CAPTURE, ANNOTATE & MERGE TO PDF STUDIO
    Works on hub (index.html), step.html, review.html, vocab.html
 ======================================================================== */
 const shotState = {
   shots: [], // [{ id, label, baseDataUrl, dataUrl, history: [], pageName, capturedAt }]
   activeIndex: -1,
   tool: 'rect', // 'rect' | 'pen' | 'text'
   color: '#E11D48',
   isDrawing: false,
   startX: 0,
   startY: 0,
   snapshot: null,
   currentMod: 'hub'
 };

 function loadExternalScript(url) {
   return new Promise((resolve) => {
     const existing = document.querySelector(`script[src="${url}"]`);
     if (existing) return resolve(true);
     const s = document.createElement('script');
     s.src = url;
     s.async = true;
     s.onload = () => resolve(true);
     s.onerror = () => resolve(false);
     document.head.appendChild(s);
   });
 }

 async function ensureCaptureLibs() {
   if (!window.html2canvas) {
     await loadExternalScript('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js');
   }
   if (!window.jspdf) {
     await loadExternalScript('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');
   }
   return Boolean(window.html2canvas && window.jspdf);
 }

 function ensureShotModalDOM() {
   let modal = document.getElementById('ep-shot-modal');
   if (modal) return modal;

   modal = document.createElement('div');
   modal.id = 'ep-shot-modal';
   modal.className = 'modal-backdrop';
   modal.innerHTML = `
     <div class="modal-box ep-shot-modal-box">
       <div class="modal-header">
         <h3 class="modal-title">📸 Studio Chụp Màn Hình & Xuất PDF Gộp Nhiều Ảnh</h3>
         <button type="button" class="btn btn-subtle btn-xs" id="ep-shot-close">✖</button>
       </div>
       <div class="ep-shot-toolbar">
         <button type="button" class="btn btn-sm" id="ep-shot-add-new">📸 + Chụp thêm màn hình</button>
         <button type="button" class="btn btn-sm btn-outline" data-shot-tool="rect">⬜ Vẽ khung đỏ</button>
         <button type="button" class="btn btn-sm btn-outline" data-shot-tool="pen">✏️ Vẽ tay</button>
         <button type="button" class="btn btn-sm btn-outline" data-shot-tool="text">🔤 Ghi chú Text</button>
         <input type="color" id="ep-shot-color" value="#E11D48" title="Chọn màu nét" style="width:32px;height:30px;border:1px solid #CBD5E1;border-radius:4px;cursor:pointer;padding:0;" />
         <button type="button" class="btn btn-sm btn-subtle" id="ep-shot-undo">↩ Undo nét</button>
         <button type="button" class="btn btn-sm btn-danger" id="ep-shot-delete">🗑 Xóa ảnh này</button>
         <span id="ep-shot-count-badge" class="badge badge-navy" style="margin-left:auto;">0 ảnh</span>
       </div>
       <div class="ep-shot-workspace">
         <div class="ep-shot-sidebar" id="ep-shot-sidebar"></div>
         <div class="ep-shot-canvas-wrap">
           <canvas id="ep-shot-canvas"></canvas>
         </div>
       </div>
       <div class="modal-footer" style="justify-content:space-between;flex-wrap:wrap;gap:8px;">
         <span style="font-size:0.8rem;color:#5A6577;">💡 Mẹo: Bạn có thể đóng tạm cửa sổ, chuyển tab/cuộn trang rồi bấm lại nút 📸 trên Header để chụp nối thêm nhiều ảnh vào cùng 1 file PDF.</span>
         <div style="display:flex;gap:8px;">
           <button type="button" class="btn btn-subtle" id="ep-shot-hide">Ẩn tạm (Chụp tiếp)</button>
           <button type="button" class="btn" id="ep-shot-export-pdf">📄 Xuất 1 file PDF (Gộp tất cả)</button>
         </div>
       </div>
     </div>`;
   document.body.appendChild(modal);

   const canvas = document.getElementById('ep-shot-canvas');
   const ctx = canvas.getContext('2d');

   document.getElementById('ep-shot-close').onclick = () => modal.classList.remove('open');
   document.getElementById('ep-shot-hide').onclick = () => modal.classList.remove('open');
   document.getElementById('ep-shot-add-new').onclick = () => {
     modal.classList.remove('open');
     setTimeout(() => captureCurrentScreen(), 180);
   };

   modal.querySelectorAll('[data-shot-tool]').forEach(btn => {
     btn.onclick = () => {
       shotState.tool = btn.getAttribute('data-shot-tool');
       modal.querySelectorAll('[data-shot-tool]').forEach(b => {
         b.className = b === btn ? 'btn btn-sm' : 'btn btn-sm btn-outline';
       });
     };
   });

   document.getElementById('ep-shot-color').onchange = (e) => {
     shotState.color = e.target.value;
   };

   document.getElementById('ep-shot-undo').onclick = () => {
     const cur = shotState.shots[shotState.activeIndex];
     if (!cur || !cur.history.length) return;
     cur.dataUrl = cur.history.pop();
     loadActiveShotToCanvas();
     renderShotSidebar();
   };

   document.getElementById('ep-shot-delete').onclick = () => {
     if (shotState.activeIndex < 0) return;
     shotState.shots.splice(shotState.activeIndex, 1);
     if (!shotState.shots.length) {
       shotState.activeIndex = -1;
       ctx.clearRect(0, 0, canvas.width, canvas.height);
     } else {
       shotState.activeIndex = Math.max(0, shotState.activeIndex - 1);
       loadActiveShotToCanvas();
     }
     renderShotSidebar();
   };

   document.getElementById('ep-shot-export-pdf').onclick = exportAllShotsToPDF;

   function getCanvasPos(e) {
     const rect = canvas.getBoundingClientRect();
     const scaleX = canvas.width / rect.width;
     const scaleY = canvas.height / rect.height;
     const clientX = e.touches ? e.touches[0].clientX : e.clientX;
     const clientY = e.touches ? e.touches[0].clientY : e.clientY;
     return {
       x: (clientX - rect.left) * scaleX,
       y: (clientY - rect.top) * scaleY
     };
   }

   function pushHistory() {
     const cur = shotState.shots[shotState.activeIndex];
     if (!cur) return;
     cur.history.push(cur.dataUrl);
     if (cur.history.length > 20) cur.history.shift();
   }

   function commitCanvas() {
     const cur = shotState.shots[shotState.activeIndex];
     if (!cur) return;
     cur.dataUrl = canvas.toDataURL('image/png');
     renderShotSidebar();
   }

   canvas.addEventListener('mousedown', (e) => {
     const cur = shotState.shots[shotState.activeIndex];
     if (!cur) return;
     const pos = getCanvasPos(e);

     if (shotState.tool === 'text') {
       const note = window.prompt('Nhập nội dung ghi chú chèn lên ảnh:');
       if (!note || !note.trim()) return;
       pushHistory();
       ctx.font = 'bold 20px Arial, sans-serif';
       const pad = 6;
       const textW = ctx.measureText(note.trim()).width;
       ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
       ctx.fillRect(pos.x - pad, pos.y - 22, textW + pad * 2, 30);
       ctx.strokeStyle = shotState.color;
       ctx.lineWidth = 2;
       ctx.strokeRect(pos.x - pad, pos.y - 22, textW + pad * 2, 30);
       ctx.fillStyle = shotState.color;
       ctx.fillText(note.trim(), pos.x, pos.y);
       commitCanvas();
       return;
     }

     pushHistory();
     shotState.isDrawing = true;
     shotState.startX = pos.x;
     shotState.startY = pos.y;
     shotState.snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);

     if (shotState.tool === 'pen') {
       ctx.beginPath();
       ctx.moveTo(pos.x, pos.y);
       ctx.strokeStyle = shotState.color;
       ctx.lineWidth = 3;
       ctx.lineCap = 'round';
     }
   });

   canvas.addEventListener('mousemove', (e) => {
     if (!shotState.isDrawing) return;
     const pos = getCanvasPos(e);
     if (shotState.tool === 'pen') {
       ctx.lineTo(pos.x, pos.y);
       ctx.stroke();
     } else if (shotState.tool === 'rect') {
       ctx.putImageData(shotState.snapshot, 0, 0);
       ctx.strokeStyle = shotState.color;
       ctx.lineWidth = 4;
       ctx.strokeRect(
         shotState.startX,
         shotState.startY,
         pos.x - shotState.startX,
         pos.y - shotState.startY
       );
     }
   });

   window.addEventListener('mouseup', () => {
     if (!shotState.isDrawing) return;
     shotState.isDrawing = false;
     commitCanvas();
   });

   return modal;
 }

 function loadActiveShotToCanvas() {
   const canvas = document.getElementById('ep-shot-canvas');
   if (!canvas) return;
   const ctx = canvas.getContext('2d');
   const cur = shotState.shots[shotState.activeIndex];
   if (!cur) return;
   const img = new Image();
   img.onload = () => {
     canvas.width = img.width;
     canvas.height = img.height;
     ctx.clearRect(0, 0, canvas.width, canvas.height);
     ctx.drawImage(img, 0, 0);
   };
   img.src = cur.dataUrl;
 }

 function renderShotSidebar() {
   const side = document.getElementById('ep-shot-sidebar');
   const badge = document.getElementById('ep-shot-count-badge');
   if (badge) badge.textContent = `${shotState.shots.length} ảnh`;
   if (!side) return;
   if (!shotState.shots.length) {
     side.innerHTML = '<div style="font-size:0.8rem;color:#64748B;text-align:center;padding:12px;">Chưa có ảnh nào.</div>';
     return;
   }
   side.innerHTML = shotState.shots.map((s, idx) => `
     <div class="ep-shot-thumb ${idx === shotState.activeIndex ? 'active' : ''}" data-shot-idx="${idx}">
       <img src="${s.dataUrl}" alt="${s.label}" />
       <div class="ep-shot-thumb-meta">
         <span>#${idx + 1} • ${s.pageName}</span>
       </div>
     </div>
   `).join('');
   side.querySelectorAll('[data-shot-idx]').forEach(el => {
     el.onclick = () => {
       shotState.activeIndex = Number(el.getAttribute('data-shot-idx'));
       renderShotSidebar();
       loadActiveShotToCanvas();
     };
   });
 }

 async function captureCurrentScreen() {
   showToast('📸 Đang chụp màn hình làm việc...');
   const ok = await ensureCaptureLibs();
   if (!ok) {
     showToast('❌ Không tải được thư viện chụp ảnh / PDF. Kiểm tra kết nối mạng.');
     return;
   }

   try {
     const modal = document.getElementById('ep-shot-modal');
     if (modal) modal.classList.remove('open');

     const targetEl = document.body;
     const canvas = await window.html2canvas(targetEl, {
       scale: 1.5,
       useCORS: true,
       backgroundColor: '#F4F6F9',
       ignoreElements: (el) => el.id === 'ep-shot-modal' || el.id === 'ep-toast-container'
     });

     const dataUrl = canvas.toDataURL('image/png');
     const now = new Date();
     const ts = `${pad2(now.getHours())}:${pad2(now.getMinutes())} ${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()}`;
     shotState.shots.push({
       id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
       label: `Trang ${shotState.shots.length + 1}`,
       pageName: shotState.currentMod.toUpperCase(),
       capturedAt: ts,
       baseDataUrl: dataUrl,
       dataUrl,
       history: []
     });
     shotState.activeIndex = shotState.shots.length - 1;

     const openedModal = ensureShotModalDOM();
     renderShotSidebar();
     loadActiveShotToCanvas();
     openedModal.classList.add('open');
     showToast(`✅ Đã chụp ảnh #${shotState.shots.length}! Có thể vẽ/ghi chú hoặc chụp nối thêm.`);
   } catch (err) {
     console.error(err);
     showToast('❌ Chụp màn hình thất bại: ' + (err.message || 'Lỗi không xác định'));
   }
 }

 async function exportAllShotsToPDF() {
   if (!shotState.shots.length) {
     showToast('Chưa có ảnh nào để xuất PDF!');
     return;
   }
   const ok = await ensureCaptureLibs();
   if (!ok) return;

   const { jsPDF } = window.jspdf;
   const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
   const pageW = pdf.internal.pageSize.getWidth();
   const pageH = pdf.internal.pageSize.getHeight();
   const margin = 20;
   const footerH = 22;

   for (let i = 0; i < shotState.shots.length; i++) {
     const shot = shotState.shots[i];
     if (i > 0) pdf.addPage('a4', 'landscape');

     const img = new Image();
     await new Promise((res) => {
       img.onload = res;
       img.src = shot.dataUrl;
     });

     const maxW = pageW - margin * 2;
     const maxH = pageH - margin * 2 - footerH;
     const ratio = Math.min(maxW / img.width, maxH / img.height);
     const drawW = img.width * ratio;
     const drawH = img.height * ratio;
     const x = (pageW - drawW) / 2;
     const y = margin;

     pdf.addImage(shot.dataUrl, 'PNG', x, y, drawW, drawH);

     pdf.setFontSize(9);
     pdf.setTextColor(90, 101, 119);
     const footerText = `English Program BETA v${APP_VERSION}  |  Module: ${shot.pageName}  |  Captured: ${shot.capturedAt}  |  Page ${i + 1}/${shotState.shots.length}`;
     pdf.text(footerText, margin, pageH - 10);
   }

   const stamp = todayISO().replace(/-/g, '');
   pdf.save(`EP_Notes_${stamp}_${shotState.shots.length}pages.pdf`);
   showToast(`📄 Đã xuất thành công 1 file PDF gộp ${shotState.shots.length} ảnh!`);
 }

 /* ========================================================================
 7. DYNAMIC MODULE LOADER & UNIFIED HEADER CONTROLS
 ======================================================================== */
 function updateInjectedHeaderControls() {
 const lang = getLang();
 const homeBtn = document.getElementById('ep-injected-home-btn');
 if (homeBtn) {
 homeBtn.textContent = lang === 'en' ? '🏠 Home' : '🏠 Trang chủ';
 }
 const shotBtn = document.getElementById('btn-ep-screenshot');
 if (shotBtn) {
 shotBtn.textContent = lang === 'en' ? '📸 Snap & PDF' : '📸 Chụp & PDF';
 }
 const langBtn = document.getElementById('btn-toggle-lang');
 if (langBtn) {
 langBtn.textContent = lang === 'en' ? '🌐 EN ⇄ Tiếng Việt' : '🌐 Tiếng Việt ⇄ EN';
 }
 }

 function setupUnifiedHeader(mod) {
 shotState.currentMod = mod || 'hub';
 const actions = document.querySelector('.header-actions');
 if (!actions) return;

 if (mod !== 'hub' && !document.getElementById('ep-injected-home-btn')) {
 const homeLink = document.createElement('a');
 homeLink.id = 'ep-injected-home-btn';
 homeLink.href = `index.html?v=${APP_VERSION}`;
 homeLink.className = 'btn btn-header btn-sm';
 actions.insertBefore(homeLink, actions.firstChild);
 }

 if (!document.getElementById('btn-ep-screenshot')) {
 const shotBtn = document.createElement('button');
 shotBtn.id = 'btn-ep-screenshot';
 shotBtn.type = 'button';
 shotBtn.className = 'btn btn-header btn-sm';
 shotBtn.title = 'Chụp màn hình hiện tại (Hỗ trợ chụp nhiều ảnh -> vẽ/ghi chú -> xuất 1 file PDF)';
 shotBtn.onclick = captureCurrentScreen;
 actions.appendChild(shotBtn);
 }

 if (!document.getElementById('btn-toggle-lang')) {
 const langBtn = document.createElement('button');
 langBtn.id = 'btn-toggle-lang';
 langBtn.type = 'button';
 langBtn.className = 'btn btn-header btn-sm';
 langBtn.onclick = toggleLang;
 actions.appendChild(langBtn);
 }

 if (mod !== 'hub') {
 const syncBtn = document.getElementById('btn-drive-sync');
 if (syncBtn) syncBtn.style.display = 'none';
 } else {
 const syncBtn = document.getElementById('btn-drive-sync');
 if (syncBtn) syncBtn.onclick = () => syncWithDrive(true);
 }

 updateInjectedHeaderControls();
 }

 function loadScriptsSequentially(scripts) {
 return scripts.reduce((promise, src) => {
 return promise.then(() => new Promise((resolve) => {
 const s = document.createElement('script');
 s.src = `${src}?v=${APP_VERSION}`;
 s.onload = () => resolve();
 s.onerror = () => {
 console.error('Failed to load module:', src);
 resolve();
 };
 document.body.appendChild(s);
 }));
 }, Promise.resolve());
 }

 /* ========================================================================
 8. EXPORT PUBLIC API & BOOTSTRAP
 ======================================================================== */
 window.EP_Core = {
 APP_VERSION,
 MASTER_KEY,
 DRIVE_FOLDER_NAME,
 MASTER_FILE_NAME,
 todayISO,
 toLocalISO,
 isValidCalendarParts,
 parseLocalISO,
 formatVNDate,
 parseVNDateToISO,
 addDaysISO,
 diffDaysISO,
 formatVNDateInputMask,
 bindGlobalDateGuards,
 applyLanguageToDOM,
 getMasterDB,
 saveMasterDB,
 createEmptyMasterDB,
 hasAnyLocalData,
 showToast,
 confirmAction,
 getLang,
 setLang,
 toggleLang,
 getValidToken,
 syncWithDrive,
 uploadOrOverwriteDriveFile,
 downloadDriveFileContent,
 listBackupFilesInFolder,
 captureCurrentScreen
 };

 document.addEventListener('DOMContentLoaded', () => {
 const scriptTag = document.querySelector('script[data-module]');
 const mod = scriptTag ? scriptTag.getAttribute('data-module') : 'hub';

 setupUnifiedHeader(mod);
 bindGlobalDateGuards();
 applyLanguageToDOM();

 if (getValidToken()) {
 updateStatusBadgeConnected();
 } else {
 const lang = getLang();
 setDrivePill('', lang === 'en' ? '☁️ Drive: Not connected' : '☁️ Drive: Chưa kết nối');
 }

 syncWithDrive(false);

 const moduleMap = {
 hub: [],
 step: ['step-core.js', 'step-main.js', 'step-extra.js'],
 review: ['review-app.js'],
 vocab: ['vocab-core.js', 'vocab-ui.js']
 };

 const files = moduleMap[mod] || [];
 loadScriptsSequentially(files).then(() => {
 bindGlobalDateGuards();
 applyLanguageToDOM();
 window.dispatchEvent(new CustomEvent('ep-modules-ready', { detail: { mod, version: APP_VERSION } }));
 });
 });
})();
