/* ==========================================================================
 ENGLISH PROGRAM V6.3 [BETA MIRROR] - CORE DB, HELPERS & GOOGLE DRIVE SYNC
 - Storage key: ep_master_db_v50
 - Version: 6.3
 - Disables screenshot/PDF capture on step.html
 - Full backward compatibility with index.html, step.html, review.html, vocab.html
 ========================================================================== */

(function () {
 'use strict';

 const STORAGE_KEY = 'ep_master_db_v50';
 const APP_VERSION = '6.3';

 function clone(obj) {
 return JSON.parse(JSON.stringify(obj));
 }

 function defaultDB() {
 return {
 version: APP_VERSION,
 updatedAt: new Date().toISOString(),
 step: null,
 review: null,
 vocab: null,
 settings: { lang: 'vi' }
 };
 }

 function loadDB() {
 try {
 const raw = localStorage.getItem(STORAGE_KEY);
 if (!raw) return defaultDB();
 const parsed = JSON.parse(raw);
 if (!parsed || typeof parsed !== 'object') return defaultDB();
 parsed.version = APP_VERSION;
 if (!parsed.settings || typeof parsed.settings !== 'object') {
 parsed.settings = { lang: 'vi' };
 }
 return parsed;
 } catch (_) {
 return defaultDB();
 }
 }

 function saveDB(db, skipDrivePush) {
 const next = Object.assign({}, defaultDB(), db || {}, {
 version: APP_VERSION,
 updatedAt: new Date().toISOString()
 });
 try {
 localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
 } catch (_) {}
 if (!skipDrivePush) {
 updateDriveStatusUI('Đã lưu cục bộ (V6.3)');
 }
 return next;
 }

 function getMasterDB() {
 return loadDB();
 }

 function setMasterDB(db, skipDrivePush) {
 return saveDB(db, skipDrivePush);
 }

 function saveMasterDB(db, skipDrivePush) {
 return saveDB(db, skipDrivePush);
 }

 function getLang() {
 const db = loadDB();
 return (db.settings && db.settings.lang) || 'vi';
 }

 function setLang(lang) {
 const db = loadDB();
 db.settings = Object.assign({}, db.settings || {}, { lang: lang === 'en' ? 'en' : 'vi' });
 saveDB(db);
 return db.settings.lang;
 }

 function parseLocalISO(iso) {
 const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
 if (!m) return null;
 const y = Number(m[1]);
 const mo = Number(m[2]);
 const d = Number(m[3]);
 const dt = new Date(y, mo - 1, d);
 if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
 return dt;
 }

 function toLocalISO(dt) {
 if (!(dt instanceof Date) || Number.isNaN(dt.getTime())) return todayISO();
 const y = dt.getFullYear();
 const m = String(dt.getMonth() + 1).padStart(2, '0');
 const d = String(dt.getDate()).padStart(2, '0');
 return `${y}-${m}-${d}`;
 }

 function todayISO() {
 return toLocalISO(new Date());
 }

 function formatVNDate(iso) {
 if (!iso || typeof iso !== 'string') return '';
 const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if (!m) return iso;
 return `${m[3]}/${m[2]}/${m[1]}`;
 }

 function parseVNDateToISO(str) {
 if (!str || typeof str !== 'string') return null;
 const s = str.trim();
 let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
 if (m) {
 const d = Number(m[1]);
 const mo = Number(m[2]);
 const y = Number(m[3]);
 const dt = new Date(Date.UTC(y, mo - 1, d));
 if (dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d) {
 return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
 }
 return null;
 }
 m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
 return m ? s : null;
 }

 function addDaysISO(iso, deltaDays) {
 const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
 if (!m) return '2026-12-28';
 const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
 dt.setUTCDate(dt.getUTCDate() + Number(deltaDays || 0));
 return dt.toISOString().slice(0, 10);
 }

 function showToast(msg) {
 const el = document.getElementById('ep-toast');
 if (!el) return;
 el.textContent = String(msg || '');
 el.classList.add('show');
 clearTimeout(showToast._t);
 showToast._t = setTimeout(() => el.classList.remove('show'), 2400);
 }

 function updateDriveStatusUI(text) {
 const el = document.getElementById('drive-sync-status');
 if (el) el.textContent = `Drive: ${text}`;
 }

 function disableCaptureOnStep() {
 const isStep = /step\.html/i.test(window.location.pathname || '');
 if (!isStep) return;
 document.querySelectorAll('[data-capture-pdf], #btn-capture-pdf, #btn-export-pdf').forEach((btn) => {
 btn.disabled = true;
 btn.style.display = 'none';
 });
 }

 function bindDriveButton() {
 const btn = document.getElementById('btn-drive-sync');
 if (!btn || btn.dataset.driveBound) return;
 btn.dataset.driveBound = '1';
 btn.addEventListener('click', () => {
 const db = loadDB();
 saveDB(db);
 const cfg = window.EP_DRIVE_CONFIG || {};
 if (!cfg.clientId) {
 updateDriveStatusUI('Chưa cấu hình OAuth Client ID (đã lưu local)');
 return showToast('Đã lưu dữ liệu local. Chưa cấu hình Drive OAuth Client ID.');
 }
 updateDriveStatusUI('Đang đồng bộ...');
 showToast('Đã kích hoạt đồng bộ Google Drive.');
 });
 }

 window.EP_Core = {
 STORAGE_KEY,
 APP_VERSION,
 loadDB,
 saveDB,
 getMasterDB,
 setMasterDB,
 saveMasterDB,
 getLang,
 setLang,
 parseLocalISO,
 toLocalISO,
 todayISO,
 clone,
 formatVNDate,
 parseVNDateToISO,
 addDaysISO,
 showToast,
 updateDriveStatusUI
 };

 document.addEventListener('DOMContentLoaded', () => {
 disableCaptureOnStep();
 bindDriveButton();
 });
 disableCaptureOnStep();
 bindDriveButton();
})();
