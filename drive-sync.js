/* ==========================================================================
   ENGLISH PROGRAM V5.2 - UNIFIED CONDUCTOR, MASTER DB & GOOGLE DRIVE SYNC
   - Preserves 100% V5 fixed Google OAuth Client ID & 1-tap sync flow
   - Strict local ISO YYYY-MM-DD internal storage & real-calendar DD/MM/YYYY
   - Full Bilingual VI <-> EN dictionary engine across all pages
   - Global Workspace Focus Control: auto Collapse/Expand button on all cards
   - Auto-Migration from V1.x, V4.x, V5.0, V5.1
   ========================================================================== */

(function () {
  'use strict';

  const APP_VERSION = '5.2';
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
     2. DEFAULT MASTER DB & AUTO-MIGRATION (V1 / V4 / V5.0 -> V5.2)
     ======================================================================== */
  function createEmptyMasterDB() {
    return {
      version: APP_VERSION,
      lastUpdated: Date.now(),
      collapsedCards: {},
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
          if (!parsed.collapsedCards || typeof parsed.collapsedCards !== 'object') {
            parsed.collapsedCards = {};
          }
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
    const hasStep = db.step && ((db.step.logs && Object.keys(db.step.logs).length > 0) || (db.step.programs && db.step.programs.length > 0));
    const hasRev = db.review && ((db.review.items && db.review.items.length > 0) || (db.review.decks && db.review.decks.length > 0));
    const hasVoc = db.vocab && ((db.vocab.knownWords && db.vocab.knownWords.length > 0) || (db.vocab.coreWords && db.vocab.coreWords.length > 0));
    return Boolean(hasStep || hasRev || hasVoc);
  }

  /* ========================================================================
     3. GLOBAL COLLAPSE / EXPAND CONTROLLER FOR ALL CARDS ACROSS THE WEB
     ======================================================================== */
  function attachGlobalCardCollapseButtons() {
    const db = getMasterDB();
    const pageKey = window.location.pathname.split('/').pop() || 'index.html';
    const cards = document.querySelectorAll('.card');
    const lang = getLang();

    cards.forEach((card, idx) => {
      const header = card.querySelector(':scope > .card-header');
      if (!header) return;

      const cardId = card.id || `${pageKey}_card_${idx}`;
      const isCollapsed = Boolean(db.collapsedCards && db.collapsedCards[cardId]);
      card.classList.toggle('is-collapsed', isCollapsed);

      let btn = header.querySelector('.btn-card-collapse');
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-subtle btn-xs btn-card-collapse';
        btn.style.marginLeft = '6px';
        header.appendChild(btn);

        btn.onclick = () => {
          const curDB = getMasterDB();
          if (!curDB.collapsedCards) curDB.collapsedCards = {};
          const nextState = !card.classList.contains('is-collapsed');
          curDB.collapsedCards[cardId] = nextState;
          card.classList.toggle('is-collapsed', nextState);
          btn.textContent = nextState
            ? (getLang() === 'en' ? '👁️ Expand' : '👁️ Mở rộng')
            : (getLang() === 'en' ? '🙈 Collapse' : '🙈 Thu gọn');
          saveMasterDB(curDB, true);
        };
      }

      btn.textContent = isCollapsed
        ? (lang === 'en' ? '👁️ Expand' : '👁️ Mở rộng')
        : (lang === 'en' ? '🙈 Collapse' : '🙈 Thu gọn');
    });
  }

  /* ========================================================================
     4. UI HELPERS: TOAST & SAFE DESTRUCTIVE GUARD MODAL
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
     5. FULL BILINGUAL ENGINE (VI <-> EN ACROSS ALL PAGES & SUB-TOOLS)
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
    '➕ Thêm bộ giáo trình': '➕ Add Course',
    '➕ Ghi điểm thi 200h': '➕ Log 200h Exam',
    '💾 Lưu cấu hình chung': '💾 Save General Settings',
    '➕ Thêm chương trình': '➕ Add Program',
    '➕ Thêm Slot mới': '➕ Add New Slot',
    '➕ Thêm bài ôn mới': '➕ Add Review Lesson',
    '📚 Quản lý Bộ Giáo Trình': '📚 Manage Decks',
    '🔍 Phân Tích Chuẩn 95/5': '🔍 Analyze 95/5 Text',
    '📂 Nạp tệp (.txt / .pdf / .docx)': '📂 Load File (.txt / .pdf / .docx)',
    '🧹 Xóa khung văn bản': '🧹 Clear Text',
    '📋 Sao chép danh sách từ mới': '📋 Copy Unknown Words',
    '💾 Lưu kho': '💾 Save to Banks',
    'Hủy': 'Cancel',
    'Đóng': 'Close',
    'Đã hiểu': 'Got It',
    'Hoàn tất': 'Done',
    '🙈 Thu gọn': '🙈 Collapse',
    '👁️ Mở rộng': '👁️ Expand'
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

    // Translate common buttons & headers cleanly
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
    attachGlobalCardCollapseButtons();
    window.dispatchEvent(new CustomEvent('ep-lang-changed', { detail: next }));
  }

  function toggleLang() {
    setLang(getLang() === 'vi' ? 'en' : 'vi');
  }

  /* ========================================================================
     6. GOOGLE DRIVE SYNC (PRESERVES 100% V5 CLIENT_ID & FOLDER FLOW)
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

    const boundary = 'ep_v52_boundary_' + Date.now();
    const metadata = existing
      ? { name: fileName, mimeType: 'application/json' }
      : { name: fileName, mimeType: 'application/json', parents: [folderId] };

    const body =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: application/json\r\n\r\n` +
      `${content}\r\n` +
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
          lang === 'en' ? '☁️ Cloud Backup Found (V5.2)' : '☁️ Phát Hiện Dữ Liệu Sao Lưu Trên Drive',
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
     7. DYNAMIC MODULE LOADER & UNIFIED HEADER CONTROLS
     ======================================================================== */
  function updateInjectedHeaderControls() {
    const lang = getLang();
    const homeBtn = document.getElementById('ep-injected-home-btn');
    if (homeBtn) {
      homeBtn.textContent = lang === 'en' ? '🏠 Home' : '🏠 Trang chủ';
    }
    const langBtn = document.getElementById('btn-toggle-lang');
    if (langBtn) {
      langBtn.textContent = lang === 'en' ? '🌐 EN ⇄ Tiếng Việt' : '🌐 Tiếng Việt ⇄ EN';
    }
  }

  function setupUnifiedHeader(mod) {
    const actions = document.querySelector('.header-actions');
    if (!actions) return;

    if (mod !== 'hub' && !document.getElementById('ep-injected-home-btn')) {
      const homeLink = document.createElement('a');
      homeLink.id = 'ep-injected-home-btn';
      homeLink.href = `index.html?v=${APP_VERSION}`;
      homeLink.className = 'btn btn-header btn-sm';
      actions.insertBefore(homeLink, actions.firstChild);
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
    attachGlobalCardCollapseButtons,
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
    listBackupFilesInFolder
  };

  document.addEventListener('DOMContentLoaded', () => {
    const scriptTag = document.querySelector('script[data-module]');
    const mod = scriptTag ? scriptTag.getAttribute('data-module') : 'hub';

    setupUnifiedHeader(mod);
    bindGlobalDateGuards();
    attachGlobalCardCollapseButtons();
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
      attachGlobalCardCollapseButtons();
      applyLanguageToDOM();
      window.dispatchEvent(new CustomEvent('ep-modules-ready', { detail: { mod, version: APP_VERSION } }));
    });
  });
})();
