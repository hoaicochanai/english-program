/* =========================================================
   drive-sync.js (V4.3 – NHẠC TRƯỞNG NẠP JS & MASTER DB SYNC)
   ========================================================= */
(function () {
  const APP_VERSION = '4.3';
  const CLIENT_ID = '870229264648-74saji4ebdf226etn5ogpmpe0fsf94jk.apps.googleusercontent.com';
  const SCOPE = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email';
  const MASTER_FILE_NAME = 'English_Program_Master_DB.json';
  const STORAGE_KEY = 'ep_master_db_v40';
  const AUTH_KEY = 'ep_gdrive_auth_v40';

  const MODULE_SCRIPTS = {
    step: ['step-core.js', 'step-main.js', 'step-extra.js'],
    review: ['review-app.js'],
    vocab: ['vocab-core.js', 'vocab-ui.js']
  };

  let activeModule = null;
  let tokenClient = null;
  let silentRetryCount = 0;

  function formatDateVN(dObj = new Date()) {
    const pad = n => String(n).padStart(2, '0');
    return `${pad(dObj.getDate())}/${pad(dObj.getMonth() + 1)}/${dObj.getFullYear()}`;
  }

  function injectHomeButton() {
    const modName = document.body.getAttribute('data-module');
    if (!modName || modName === 'home') return;
    const actionsBar = document.querySelector('.header-actions');
    if (!actionsBar || document.getElementById('epHomeNavBtn')) return;

    const getHomeLabel = () => {
      const lang = document.documentElement.lang || 'vi';
      return lang === 'en' ? '🏠 Home' : '🏠 Trang chủ';
    };

    const btn = document.createElement('button');
    btn.id = 'epHomeNavBtn';
    btn.className = 'btn-header btn-sm';
    btn.type = 'button';
    btn.textContent = getHomeLabel();
    btn.onclick = () => { window.location.href = `index.html?v=${APP_VERSION}`; };
    actionsBar.insertBefore(btn, actionsBar.firstChild);

    const obs = new MutationObserver(() => {
      if (btn) btn.textContent = getHomeLabel();
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  function loadMasterDB() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          parsed.modules = parsed.modules || {};
          return parsed;
        }
      }
    } catch (e) {}
    return { app: 'English Program Master DB', version: APP_VERSION, lastUpdated: 0, modules: {} };
  }

  function saveMasterDB(db) {
    db.version = APP_VERSION;
    db.lastUpdated = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  function getAuth() {
    try {
      return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
    } catch (e) {
      return null;
    }
  }

  function setAuth(data) {
    localStorage.setItem(AUTH_KEY, JSON.stringify(data));
  }

  function updateSyncBadge(text, isOk = false) {
    const el = document.getElementById('driveSyncStatus');
    if (!el) return;
    el.textContent = text;
    el.className = 'sync-pill' + (isOk ? ' synced' : '');
  }

  function isTokenValid(auth) {
    return auth && auth.access_token && auth.expires_at && (Date.now() < auth.expires_at - 60000);
  }

  async function fetchUserEmail(token) {
    try {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (res.ok) {
        const info = await res.json();
        return info.email || '';
      }
    } catch (e) {}
    return '';
  }

  async function findMasterFileId(token) {
    const q = encodeURIComponent(`name='${MASTER_FILE_NAME}' and trashed=false`);
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&spaces=drive`, {
      headers: { Authorization: 'Bearer ' + token }
    });
    if (!res.ok) throw new Error('Drive search failed');
    const data = await res.json();
    return data.files && data.files.length > 0 ? data.files[0].id : null;
  }

  async function downloadMasterFile(token, fileId) {
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: { Authorization: 'Bearer ' + token }
    });
    if (!res.ok) throw new Error('Drive download failed');
    return await res.json();
  }

  async function uploadMasterFile(token, fileId, dbObj) {
    const metadata = { name: MASTER_FILE_NAME, mimeType: 'application/json' };
    const boundary = '-------ep_master_boundary_43';
    const body =
      `--${boundary}
Content-Type: application/json; charset=UTF-8

${JSON.stringify(metadata)}
` +
      `--${boundary}
Content-Type: application/json

${JSON.stringify(dbObj, null, 2)}
` +
      `--${boundary}--`;

    const url = fileId
      ? `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
    const method = fileId ? 'PATCH' : 'POST';

    const res = await fetch(url, {
      method,
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body
    });
    if (!res.ok) throw new Error('Drive upload failed');
    return await res.json();
  }

  async function syncWithDrive(token) {
    try {
      updateSyncBadge('☁️ Drive: Đang đồng bộ...', false);
      const localDB = loadMasterDB();
      const fileId = await findMasterFileId(token);

      if (fileId) {
        const remoteDB = await downloadMasterFile(token, fileId);
        const remoteTs = Number(remoteDB && remoteDB.lastUpdated) || 0;
        const localTs = Number(localDB.lastUpdated) || 0;

        if (remoteTs > localTs && remoteDB.modules) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(remoteDB));
          if (activeModule && activeModule.render && remoteDB.modules[activeModule.name]) {
            activeModule.render(remoteDB.modules[activeModule.name]);
          }
          if (typeof window.renderHomeStats === 'function') window.renderHomeStats();
        } else if (localTs > remoteTs) {
          await uploadMasterFile(token, fileId, localDB);
        }
      } else {
        await uploadMasterFile(token, null, localDB);
      }

      const auth = getAuth() || {};
      const labelEmail = auth.email ? ` (${auth.email})` : '';
      updateSyncBadge(`☁️ Drive: Đã đồng bộ${labelEmail}`, true);
    } catch (err) {
      updateSyncBadge('☁️ Drive: Lỗi kết nối', false);
    }
  }

  function initGIS() {
    if (!window.google || !google.accounts || !google.accounts.oauth2) return false;
    if (!tokenClient) {
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPE,
        callback: async (resp) => {
          if (resp.error) {
            updateSyncBadge('☁️ Drive: Chưa kết nối', false);
            return;
          }
          const prev = getAuth() || {};
          const email = (await fetchUserEmail(resp.access_token)) || prev.email || '';
          const authData = {
            access_token: resp.access_token,
            expires_at: Date.now() + (Number(resp.expires_in) || 3500) * 1000,
            email
          };
          setAuth(authData);
          silentRetryCount = 0;
          await syncWithDrive(resp.access_token);
        }
      });
    }
    return true;
  }

  function trySilentRefresh() {
    const auth = getAuth();
    if (!auth || !auth.email) return;
    if (isTokenValid(auth)) {
      syncWithDrive(auth.access_token);
      return;
    }
    if (silentRetryCount >= 1) return;
    if (initGIS()) {
      silentRetryCount++;
      tokenClient.requestAccessToken({ prompt: '', login_hint: auth.email });
    }
  }

  function loadScriptSeq(srcList, idx = 0) {
    if (idx >= srcList.length) return;
    const sc = document.createElement('script');
    sc.src = `${srcList[idx]}?v=${APP_VERSION}`;
    sc.onload = () => loadScriptSeq(srcList, idx + 1);
    document.body.appendChild(sc);
  }

  window.EP = {
    version: APP_VERSION,
    formatDateVN,
    loadMasterDB,
    saveMasterDB,
    registerModule: function (name, handlers) {
      activeModule = { name, ...handlers };
      const db = loadMasterDB();
      let modData = db.modules[name];
      if (!modData && typeof handlers.migrateOldData === 'function') {
        modData = handlers.migrateOldData();
        if (modData) {
          db.modules[name] = modData;
          saveMasterDB(db);
        }
      }
      if (!modData && typeof handlers.getDefaultData === 'function') {
        modData = handlers.getDefaultData();
        db.modules[name] = modData;
        saveMasterDB(db);
      }
      if (typeof handlers.render === 'function') {
        handlers.render(modData);
      }
      const auth = getAuth();
      if (isTokenValid(auth)) {
        syncWithDrive(auth.access_token);
      }
    },
    saveModuleData: function (name, data) {
      const db = loadMasterDB();
      db.modules[name] = data;
      saveMasterDB(db);
      const auth = getAuth();
      if (isTokenValid(auth)) {
        syncWithDrive(auth.access_token);
      }
    }
  };

  window.DriveSync = {
    connect: function () {
      if (!initGIS()) {
        alert('Đang tải thư viện Google Identity, vui lòng thử lại sau 2 giây!');
        return;
      }
      const auth = getAuth();
      tokenClient.requestAccessToken({
        prompt: auth && auth.email ? '' : 'select_account',
        login_hint: auth && auth.email ? auth.email : undefined
      });
    },
    syncNow: function () {
      const auth = getAuth();
      if (isTokenValid(auth)) {
        syncWithDrive(auth.access_token);
      } else {
        trySilentRefresh();
      }
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    injectHomeButton();
    const gisSc = document.createElement('script');
    gisSc.src = 'https://accounts.google.com/gsi/client';
    gisSc.async = true;
    gisSc.defer = true;
    gisSc.onload = () => {
      const auth = getAuth();
      if (auth && auth.email) {
        updateSyncBadge(`☁️ Drive: Đã kết nối (${auth.email})`, true);
        trySilentRefresh();
      }
    };
    document.head.appendChild(gisSc);

    const modName = document.body.getAttribute('data-module');
    if (modName && MODULE_SCRIPTS[modName]) {
      loadScriptSeq(MODULE_SCRIPTS[modName]);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      trySilentRefresh();
    }
  });
})();
