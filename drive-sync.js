/* ==========================================================================
   ENGLISH PROGRAM V5 - UNIFIED CONDUCTOR, MASTER DB & GOOGLE DRIVE SYNC
   - Single version V5 across Hub, Step, Review, Vocab
   - Strict local ISO YYYY-MM-DD internal storage & DD/MM/YYYY UI display
   - Dedicated Google Drive folder: English_Program_Sync
   - Largest / newest file deduplication & Auto-Restore Prompt (1B)
   - Safe Destructive Guard (2-step confirm + Audit Undo stack)
   - Auto-Migration from V1.x & V4.x backups
   ========================================================================== */

(function () {
  'use strict';

  const APP_VERSION = '5';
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
     1. TIMEZONE-SAFE LOCAL DATE ENGINE (YYYY-MM-DD <-> DD/MM/YYYY)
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

  function parseLocalISO(isoStr) {
    if (!isoStr || typeof isoStr !== 'string') return null;
    const m = isoStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return dt;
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
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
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
    if (v.length >= 5) v = `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4)}`;
    else if (v.length >= 3) v = `${v.slice(0, 2)}/${v.slice(2)}`;
    el.value = v;
  }

  /* ========================================================================
     2. DEFAULT MASTER DB & AUTO-MIGRATION (V1.x / V4.x -> V5)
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

    // 1. Try V4 Master DB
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

    // 2. Try Legacy V1 standalone keys if still empty
    if (!db.step) {
      const sOld = localStorage.getItem('english_step_tracker_v2') || localStorage.getItem('english_step_tracker_v1');
      if (sOld) {
        try { db.step = JSON.parse(sOld); migrated = true; } catch (e) {}
      }
    }
    if (!db.review) {
      const rOld = localStorage.getItem('sunday_review_tracker_v1');
      if (rOld) {
        try { db.review = JSON.parse(rOld); migrated = true; } catch (e) {}
      }
    }
    if (!db.vocab) {
      const vOld = localStorage.getItem('vocab_95_5_tracker_v1') || localStorage.getItem('ep_vocab_v1');
      if (vOld) {
        try { db.vocab = JSON.parse(vOld); migrated = true; } catch (e) {}
      }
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
        <div class="modal-box" style="max-width:460px;">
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
     4. LANGUAGE TOGGLE (VI / EN)
     ======================================================================== */
  function getLang() {
    return localStorage.getItem(LANG_KEY) || 'vi';
  }

  function setLang(lang) {
    const next = lang === 'en' ? 'en' : 'vi';
    localStorage.setItem(LANG_KEY, next);
    updateInjectedHeaderControls();
    window.dispatchEvent(new CustomEvent('ep-lang-changed', { detail: next }));
  }

  function toggleLang() {
    setLang(getLang() === 'vi' ? 'en' : 'vi');
  }

  /* ========================================================================
     5. GOOGLE DRIVE SYNC (DEDICATED FOLDER + LARGEST/NEWEST DEDUPLICATION)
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
    // Search both inside folder and root so legacy root files are discovered and moved cleanly
    const q = encodeURIComponent(`name='${fileName}' and trashed=false`);
    const res = await driveFetch(
      `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,size,modifiedTime,parents)`,
      {},
      token
    );
    const data = await res.json();
    const files = data.files || [];
    if (!files.length) return null;

    // Sort by largest size first, then newest modifiedTime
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

    const boundary = 'ep_v5_boundary_' + Date.now();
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

      // Option 1B: Auto-Restore Prompt when local browser is empty but Drive has data
      if (!hasAnyLocalData(localDB) && hasAnyLocalData(remoteDB)) {
        updateStatusBadgeConnected();
        confirmAction(
          lang === 'en' ? '☁️ Cloud Backup Found (V5)' : '☁️ Phát Hiện Dữ Liệu Sao Lưu Trên Drive',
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
     6. DYNAMIC MODULE LOADER & UNIFIED HEADER CONTROLS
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

    // 1. Inject Home button at start of sub-pages
    if (mod !== 'hub' && !document.getElementById('ep-injected-home-btn')) {
      const homeLink = document.createElement('a');
      homeLink.id = 'ep-injected-home-btn';
      homeLink.href = `index.html?v=${APP_VERSION}`;
      homeLink.className = 'btn btn-header btn-sm';
      actions.insertBefore(homeLink, actions.firstChild);
    }

    // 2. Ensure Bilingual toggle button exists
    if (!document.getElementById('btn-toggle-lang')) {
      const langBtn = document.createElement('button');
      langBtn.id = 'btn-toggle-lang';
      langBtn.type = 'button';
      langBtn.className = 'btn btn-header btn-sm';
      langBtn.onclick = toggleLang;
      actions.appendChild(langBtn);
    }

    // 3. Sub-pages keep clean header: only Hub shows manual Drive Sync button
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
     7. EXPORT PUBLIC API & BOOTSTRAP
     ======================================================================== */
  window.EP_Core = {
    APP_VERSION,
    MASTER_KEY,
    DRIVE_FOLDER_NAME,
    MASTER_FILE_NAME,
    todayISO,
    toLocalISO,
    parseLocalISO,
    formatVNDate,
    parseVNDateToISO,
    addDaysISO,
    diffDaysISO,
    formatVNDateInputMask,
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

    if (getValidToken()) {
      updateStatusBadgeConnected();
    } else {
      const lang = getLang();
      setDrivePill('', lang === 'en' ? '☁️ Drive: Not connected' : '☁️ Drive: Chưa kết nối');
    }

    // Silent auto-renew & sync check on page load
    syncWithDrive(false);

    const moduleMap = {
      hub: [],
      step: ['step-core.js', 'step-main.js', 'step-extra.js'],
      review: ['review-app.js'],
      vocab: ['vocab-core.js', 'vocab-ui.js']
    };

    const files = moduleMap[mod] || [];
    loadScriptsSequentially(files).then(() => {
      window.dispatchEvent(new CustomEvent('ep-modules-ready', { detail: { mod, version: APP_VERSION } }));
    });
  });
})();
