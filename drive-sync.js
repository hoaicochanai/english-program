/* ==========================================================================
   ENGLISH PROGRAM V5.3 — MASTER ORCHESTRATOR & GOOGLE DRIVE SYNC
   - Central Version: APP_VERSION = '5.3'
   - Strict Local Timezone Date Engine (ISO YYYY-MM-DD <-> DD/MM/YYYY)
   - Horizontal Workspace Tabs Manager (No card collapse/expand)
   - Google Drive 1-Tap Sync (CLIENT_ID fixed) + Auto-Migration V1..V5.2
   ========================================================================== */

(function () {
  'use strict';

  const APP_VERSION = '5.3';
  const MASTER_DB_KEY = 'ep_master_db_v40';
  const AUTH_STORAGE_KEY = 'ep_gdrive_auth_v5';
  const CLIENT_ID = '870229264648-74saji4ebdf226etn5ogpmpe0fsf94jk.apps.googleusercontent.com';
  const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const DRIVE_FOLDER_NAME = 'English_Program_Sync';
  const DRIVE_FILE_NAME = 'English_Program_Master_DB.json';

  /* ---------- 1. STRICT LOCAL DATE & CALENDAR VALIDATION ENGINE ---------- */
  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function getTodayISO() {
    const now = new Date();
    return now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
  }

  function isValidYMD(y, m, d) {
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
    if (y < 2000 || y > 2100) return false;
    if (m < 1 || m > 12) return false;
    if (d < 1 || d > 31) return false;
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function isoToVN(isoStr) {
    if (!isoStr || typeof isoStr !== 'string') return '';
    const clean = isoStr.trim().slice(0, 10);
    const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return isoStr;
    const y = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10);
    const d = parseInt(m[3], 10);
    if (!isValidYMD(y, mo, d)) return '';
    return pad2(d) + '/' + pad2(mo) + '/' + y;
  }

  function vnToISO(vnStr) {
    if (!vnStr || typeof vnStr !== 'string') return '';
    const s = vnStr.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      const p = s.split('-').map(Number);
      return isValidYMD(p[0], p[1], p[2]) ? s : '';
    }
    const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return '';
    const d = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10);
    const y = parseInt(m[3], 10);
    if (!isValidYMD(y, mo, d)) return '';
    return y + '-' + pad2(mo) + '-' + pad2(d);
  }

  function addDaysISO(isoStr, days) {
    const base = vnToISO(isoStr) || getTodayISO();
    const p = base.split('-').map(Number);
    const dt = new Date(p[0], p[1] - 1, p[2] + (parseInt(days, 10) || 0));
    return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
  }

  function formatVNDateInputMask(inputEl) {
    if (!inputEl || inputEl.dataset.vnMaskBound) return;
    inputEl.dataset.vnMaskBound = '1';
    inputEl.setAttribute('placeholder', 'DD/MM/YYYY');
    inputEl.setAttribute('maxlength', '10');
    inputEl.addEventListener('input', function () {
      let digits = inputEl.value.replace(/\D/g, '').slice(0, 8);
      if (digits.length >= 5) {
        inputEl.value = digits.slice(0, 2) + '/' + digits.slice(2, 4) + '/' + digits.slice(4);
      } else if (digits.length >= 3) {
        inputEl.value = digits.slice(0, 2) + '/' + digits.slice(2);
      } else {
        inputEl.value = digits;
      }
    });
    inputEl.addEventListener('blur', function () {
      const val = inputEl.value.trim();
      if (!val) return;
      if (!vnToISO(val)) {
        showToast('Ngày không hợp lệ theo lịch thực tế (DD/MM/YYYY): ' + val);
        inputEl.style.borderColor = '#D93025';
      } else {
        inputEl.style.borderColor = '';
        inputEl.value = isoToVN(vnToISO(val));
      }
    });
  }

  /* ---------- 2. DEFAULT MASTER DB & AUTO-MIGRATION ---------- */
  function createDefaultMasterDB() {
    return {
      version: APP_VERSION,
      lang: 'vi',
      lastUpdated: new Date().toISOString(),
      step: {
        minutesPerSlot: 25,
        weeklyTargetHours: 15,
        restDayOfWeek: 0,
        slots: [
          { id: 'slot_1', name: 'Slot 1' },
          { id: 'slot_2', name: 'Slot 2' },
          { id: 'slot_3', name: 'Slot 3' },
          { id: 'slot_4', name: 'Slot 4' },
          { id: 'slot_5', name: 'Slot 5' }
        ],
        groups: [],
        programs: [],
        stages: [],
        courses: [],
        logs: {},
        restOverrides: {},
        examScores: []
      },
      review: {
        parentGroups: [],
        subDecks: [],
        items: [],
        dailyCap: 4,
        lastSelectedDeckId: '',
        planConfig: {
          selectedDeckIds: [],
          activeDecksCount: 2,
          itemsPerDeckPerDay: 2,
          targetCycles: 5
        }
      },
      vocab: {
        knownWords: [],
        ignoredWords: [],
        core3000: []
      }
    };
  }

  function migrateMasterDB(raw) {
    const def = createDefaultMasterDB();
    if (!raw || typeof raw !== 'object') return def;

    const db = Object.assign({}, def, raw);
    db.version = APP_VERSION;
    if (!db.lang) db.lang = 'vi';

    db.step = Object.assign({}, def.step, raw.step || {});
    if (!Array.isArray(db.step.slots) || db.step.slots.length === 0) {
      db.step.slots = def.step.slots;
    }
    db.step.groups = Array.isArray(db.step.groups) ? db.step.groups : [];
    db.step.programs = Array.isArray(db.step.programs) ? db.step.programs : [];
    db.step.stages = Array.isArray(db.step.stages) ? db.step.stages : [];
    db.step.courses = Array.isArray(db.step.courses) ? db.step.courses : [];
    db.step.logs = db.step.logs && typeof db.step.logs === 'object' ? db.step.logs : {};
    db.step.restOverrides = db.step.restOverrides && typeof db.step.restOverrides === 'object' ? db.step.restOverrides : {};
    db.step.examScores = Array.isArray(db.step.examScores) ? db.step.examScores : [];

    db.review = Object.assign({}, def.review, raw.review || {});
    db.review.parentGroups = Array.isArray(db.review.parentGroups) ? db.review.parentGroups : [];
    db.review.subDecks = Array.isArray(db.review.subDecks) ? db.review.subDecks : [];
    db.review.items = Array.isArray(db.review.items) ? db.review.items : [];
    db.review.planConfig = Object.assign({}, def.review.planConfig, db.review.planConfig || {});

    db.vocab = Object.assign({}, def.vocab, raw.vocab || {});
    db.vocab.knownWords = Array.isArray(db.vocab.knownWords) ? db.vocab.knownWords : [];
    db.vocab.ignoredWords = Array.isArray(db.vocab.ignoredWords) ? db.vocab.ignoredWords : [];
    db.vocab.core3000 = Array.isArray(db.vocab.core3000) ? db.vocab.core3000 : [];

    return db;
  }

  function loadMasterDB() {
    try {
      const str = localStorage.getItem(MASTER_DB_KEY);
      if (!str) {
        const fresh = createDefaultMasterDB();
        localStorage.setItem(MASTER_DB_KEY, JSON.stringify(fresh));
        return fresh;
      }
      const parsed = JSON.parse(str);
      return migrateMasterDB(parsed);
    } catch (e) {
      console.error('loadMasterDB error:', e);
      return createDefaultMasterDB();
    }
  }

  function saveMasterDB(db, skipAutoSync) {
    const clean = migrateMasterDB(db);
    clean.lastUpdated = new Date().toISOString();
    localStorage.setItem(MASTER_DB_KEY, JSON.stringify(clean));
    if (!skipAutoSync && getAuthState().accessToken) {
      scheduleBackgroundDriveSync();
    }
    return clean;
  }

  /* ---------- 3. UI HELPERS: TOAST & SAFE CONFIRM DIALOG ---------- */
  function showToast(msg, duration) {
    let el = document.getElementById('epGlobalToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'epGlobalToast';
      el.className = 'ep-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(el._timer);
    el._timer = setTimeout(function () {
      el.style.display = 'none';
    }, duration || 3200);
  }

  function showConfirmModal(title, messageHtml, onConfirm, confirmLabel) {
    const old = document.getElementById('epConfirmBackdrop');
    if (old) old.remove();

    const backdrop = document.createElement('div');
    backdrop.id = 'epConfirmBackdrop';
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML =
      '<div class="modal-box">' +
        '<div class="modal-header">' +
          '<span>' + title + '</span>' +
          '<button type="button" class="btn btn-xs btn-header" id="epModalCloseX">✕</button>' +
        '</div>' +
        '<div class="modal-body">' + messageHtml + '</div>' +
        '<div class="modal-footer">' +
          '<button type="button" class="btn btn-outline btn-sm" id="epModalCancelBtn">Hủy</button>' +
          '<button type="button" class="btn btn-danger btn-sm" id="epModalOkBtn">' + (confirmLabel || 'Xác nhận') + '</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(backdrop);

    function close() {
      backdrop.remove();
    }

    backdrop.querySelector('#epModalCloseX').onclick = close;
    backdrop.querySelector('#epModalCancelBtn').onclick = close;
    backdrop.querySelector('#epModalOkBtn').onclick = function () {
      close();
      if (typeof onConfirm === 'function') onConfirm();
    };
  }

  /* ---------- 4. HORIZONTAL WORKSPACE TABS ENGINE (V5.3) ---------- */
  function initWorkspaceTabs(containerId, storageKey) {
    const bar = document.getElementById(containerId);
    if (!bar) return;

    const buttons = Array.from(bar.querySelectorAll('.ws-tab-btn'));
    if (buttons.length === 0) return;

    function activateTab(targetId) {
      buttons.forEach(function (btn) {
        const panelId = btn.getAttribute('data-ws-target');
        const isMatch = panelId === targetId;
        btn.classList.toggle('active', isMatch);
        const panel = document.getElementById(panelId);
        if (panel) {
          panel.classList.toggle('ws-hidden', !isMatch);
        }
      });
      if (storageKey) {
        try {
          sessionStorage.setItem(storageKey, targetId);
        } catch (e) {}
      }
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const targetId = btn.getAttribute('data-ws-target');
        activateTab(targetId);
      });
    });

    let initialTarget = buttons[0].getAttribute('data-ws-target');
    if (storageKey) {
      try {
        const saved = sessionStorage.getItem(storageKey);
        if (saved && buttons.some(function (b) { return b.getAttribute('data-ws-target') === saved; })) {
          initialTarget = saved;
        }
      } catch (e) {}
    }
    activateTab(initialTarget);
  }

  /* ---------- 5. GOOGLE DRIVE 1-TAP SYNC ---------- */
  let tokenClient = null;
  let syncDebounceTimer = null;

  function getAuthState() {
    try {
      return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || '{}');
    } catch (e) {
      return {};
    }
  }

  function setAuthState(obj) {
    const prev = getAuthState();
    const next = Object.assign({}, prev, obj);
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
    updateDriveStatusUI();
  }

  function updateDriveStatusUI() {
    const badge = document.getElementById('driveStatusBadge');
    const auth = getAuthState();
    if (!badge) return;
    if (auth.accessToken) {
      badge.textContent = '☁️ Drive: ' + (auth.email || 'Đã kết nối');
      badge.className = 'badge st-good';
    } else {
      badge.textContent = '☁️ Drive: Chưa kết nối';
      badge.className = 'badge badge-mute';
    }
  }

  function loadGisScript(callback) {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) {
      callback();
      return;
    }
    const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', callback);
      return;
    }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.defer = true;
    s.onload = callback;
    document.head.appendChild(s);
  }

  function connectGoogleDrive(silent) {
    loadGisScript(function () {
      const auth = getAuthState();
      if (!tokenClient) {
        tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: DRIVE_SCOPE,
          callback: async function (resp) {
            if (resp && resp.access_token) {
              setAuthState({
                accessToken: resp.access_token,
                expiresAt: Date.now() + ((resp.expires_in || 3500) * 1000)
              });
              await fetchUserEmail(resp.access_token);
              await syncWithGoogleDrive(true);
            }
          }
        });
      }
      tokenClient.requestAccessToken({
        prompt: silent ? '' : 'consent',
        login_hint: auth.email || ''
      });
    });
  }

  async function fetchUserEmail(token) {
    try {
      const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (r.ok) {
        const info = await r.json();
        if (info && info.email) {
          setAuthState({ email: info.email });
        }
      }
    } catch (e) {}
  }

  async function ensureDriveFolder(token) {
    const q = encodeURIComponent("name='" + DRIVE_FOLDER_NAME + "' and mimeType='application/vnd.google-apps.folder' and trashed=false");
    const res = await fetch('https://www.googleapis.com/drive/v3/files?q=' + q + '&fields=files(id,name)', {
      headers: { Authorization: 'Bearer ' + token }
    });
    if (res.status === 401) {
      setAuthState({ accessToken: '' });
      throw new Error('Token hết hạn');
    }
    const data = await res.json();
    if (data.files && data.files.length > 0) return data.files[0].id;

    const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: DRIVE_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder'
      })
    });
    const created = await createRes.json();
    return created.id;
  }

  async function syncWithGoogleDrive(interactiveToast) {
    const auth = getAuthState();
    if (!auth.accessToken) return;
    try {
      const folderId = await ensureDriveFolder(auth.accessToken);
      const q = encodeURIComponent("name='" + DRIVE_FILE_NAME + "' and '" + folderId + "' in parents and trashed=false");
      const listRes = await fetch('https://www.googleapis.com/drive/v3/files?q=' + q + '&fields=files(id,name,modifiedTime)', {
        headers: { Authorization: 'Bearer ' + auth.accessToken }
      });
      const listData = await listRes.json();
      const localDB = loadMasterDB();

      if (listData.files && listData.files.length > 0) {
        const fileId = listData.files[0].id;
        const dlRes = await fetch('https://www.googleapis.com/drive/v3/files/' + fileId + '?alt=media', {
          headers: { Authorization: 'Bearer ' + auth.accessToken }
        });
        const remoteRaw = await dlRes.json();
        const remoteDB = migrateMasterDB(remoteRaw);

        const localTime = Date.parse(localDB.lastUpdated || 0) || 0;
        const remoteTime = Date.parse(remoteDB.lastUpdated || 0) || 0;

        if (remoteTime > localTime + 1500) {
          localStorage.setItem(MASTER_DB_KEY, JSON.stringify(remoteDB));
          if (interactiveToast) showToast('☁️ Đã tải bản mới nhất từ Google Drive!');
          window.dispatchEvent(new CustomEvent('ep-db-updated', { detail: remoteDB }));
          return;
        }
        await uploadMasterDBToDrive(auth.accessToken, folderId, fileId, localDB);
      } else {
        await uploadMasterDBToDrive(auth.accessToken, folderId, null, localDB);
      }
      if (interactiveToast) showToast('☁️ Đồng bộ Google Drive thành công!');
    } catch (err) {
      console.error('Drive sync error:', err);
      if (interactiveToast) showToast('⚠️ Lỗi đồng bộ Drive: ' + err.message);
    }
  }

  async function uploadMasterDBToDrive(token, folderId, existingFileId, dbObj) {
    const metadata = {
      name: DRIVE_FILE_NAME,
      mimeType: 'application/json'
    };
    if (!existingFileId) {
      metadata.parents = [folderId];
    }

    const boundary = '-------ep_v53_boundary_' + Date.now();
    const body =
      '--' + boundary + '\r\n' +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) + '\r\n' +
      '--' + boundary + '\r\n' +
      'Content-Type: application/json\r\n\r\n' +
      JSON.stringify(dbObj) + '\r\n' +
      '--' + boundary + '--';

    const url = existingFileId
      ? 'https://www.googleapis.com/upload/drive/v3/files/' + existingFileId + '?uploadType=multipart'
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';

    await fetch(url, {
      method: existingFileId ? 'PATCH' : 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'multipart/related; boundary=' + boundary
      },
      body: body
    });
  }

  function scheduleBackgroundDriveSync() {
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = setTimeout(function () {
      syncWithGoogleDrive(false);
    }, 2500);
  }

  /* ---------- 6. CENTRAL HEADER INJECTION & MODULE LOADER ---------- */
  function injectSharedHeaderActions() {
    const actions = document.querySelector('.header-actions');
    if (!actions) return;

    const isHome = /index\.html$|\/$/.test(window.location.pathname) && !document.body.hasAttribute('data-module');
    if (!isHome && !document.getElementById('epHomeNavBtn')) {
      const homeLink = document.createElement('a');
      homeLink.id = 'epHomeNavBtn';
      homeLink.href = 'index.html?v=' + APP_VERSION;
      homeLink.className = 'btn btn-header';
      homeLink.textContent = '🏠 Trang chủ';
      actions.insertBefore(homeLink, actions.firstChild);
    }

    if (!document.getElementById('driveStatusBadge')) {
      const badge = document.createElement('span');
      badge.id = 'driveStatusBadge';
      badge.className = 'badge badge-mute';
      actions.appendChild(badge);
    }

    if (!document.getElementById('epDriveSyncBtn')) {
      const btn = document.createElement('button');
      btn.id = 'epDriveSyncBtn';
      btn.type = 'button';
      btn.className = 'btn btn-header';
      btn.textContent = '☁️ Đồng bộ Drive';
      btn.onclick = function () {
        const auth = getAuthState();
        if (auth.accessToken) {
          syncWithGoogleDrive(true);
        } else {
          connectGoogleDrive(false);
        }
      };
      actions.appendChild(btn);
    }

    updateDriveStatusUI();
  }

  function loadModulesSequentially(moduleList, index) {
    if (index >= moduleList.length) return;
    const src = moduleList[index].trim() + '?v=' + APP_VERSION;
    const s = document.createElement('script');
    s.src = src;
    s.onload = function () {
      loadModulesSequentially(moduleList, index + 1);
    };
    s.onerror = function () {
      console.error('Failed to load module:', src);
      showToast('⚠️ Không tải được module: ' + src);
    };
    document.body.appendChild(s);
  }

  window.EP = {
    APP_VERSION: APP_VERSION,
    MASTER_DB_KEY: MASTER_DB_KEY,
    getTodayISO: getTodayISO,
    isValidYMD: isValidYMD,
    isoToVN: isoToVN,
    vnToISO: vnToISO,
    addDaysISO: addDaysISO,
    formatVNDateInputMask: formatVNDateInputMask,
    loadMasterDB: loadMasterDB,
    saveMasterDB: saveMasterDB,
    showToast: showToast,
    showConfirmModal: showConfirmModal,
    initWorkspaceTabs: initWorkspaceTabs,
    connectGoogleDrive: connectGoogleDrive,
    syncWithGoogleDrive: syncWithGoogleDrive
  };

  document.addEventListener('DOMContentLoaded', function () {
    injectSharedHeaderActions();
    document.querySelectorAll('input[data-vn-date]').forEach(formatVNDateInputMask);

    const auth = getAuthState();
    if (auth.accessToken && auth.expiresAt && Date.now() > auth.expiresAt - 120000) {
      connectGoogleDrive(true);
    }

    const modAttr = document.body.getAttribute('data-module');
    if (modAttr) {
      const mods = modAttr.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      loadModulesSequentially(mods, 0);
    }
  });
})();
