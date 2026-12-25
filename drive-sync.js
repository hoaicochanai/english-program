/* =========================================================
   drive-sync.js (V4.2.1 – NHẠC TRƯỞNG NẠP JS + MASTER DB + NÚT TRANG CHỦ)
   ========================================================= */
window.EP = (function () {
  const APP_VERSION = '4.2';
  const MASTER_STORAGE_KEY = 'ep_master_db_v40';
  const AUTH_STORAGE_KEY = 'ep_drive_auth_v40';
  const CLIENT_ID = '870229264648-74saji4ebdf226etn5ogpmpe0fsf94jk.apps.googleusercontent.com';
  const SCOPES = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email';
  const DB_FILE_NAME = 'English_Program_Master_DB.json';

  const MODULE_MAP = {
    step: ['step-core.js', 'step-main.js', 'step-extra.js'],
    review: ['review-app.js'],
    vocab: ['vocab-core.js', 'vocab-ui.js']
  };

  let registeredModule = null;
  let tokenClient = null;
  let driveSyncTimer = null;

  function formatDateVN(d = new Date()) {
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  function getMasterDB() {
    let db = {
      version: APP_VERSION,
      lastUpdated: 0,
      modules: {}
    };
    try {
      const raw = localStorage.getItem(MASTER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          db.version = APP_VERSION;
          db.lastUpdated = Number(parsed.lastUpdated || 0);
          db.modules = parsed.modules && typeof parsed.modules === 'object' ? parsed.modules : {};
        }
      }
    } catch (e) {
      console.error('Lỗi đọc Master DB:', e);
    }
    return db;
  }

  function saveMasterDB(db, skipDrivePush = false) {
    db.version = APP_VERSION;
    db.lastUpdated = Date.now();
    localStorage.setItem(MASTER_STORAGE_KEY, JSON.stringify(db));
    if (!skipDrivePush) {
      scheduleDrivePush();
    }
  }

  function getModuleData(moduleName) {
    const db = getMasterDB();
    if (db.modules[moduleName]) {
      return db.modules[moduleName];
    }
    if (registeredModule && registeredModule.name === moduleName) {
      const migrated = registeredModule.hooks.migrateOldData ? registeredModule.hooks.migrateOldData() : null;
      const initialData = migrated || (registeredModule.hooks.getDefaultData ? registeredModule.hooks.getDefaultData() : {});
      initialData.lastUpdated = Date.now();
      db.modules[moduleName] = initialData;
      saveMasterDB(db, true);
      return initialData;
    }
    return {};
  }

  function saveModuleData(moduleName, data) {
    const db = getMasterDB();
    data.lastUpdated = Date.now();
    db.modules[moduleName] = data;
    saveMasterDB(db, false);
  }

  function registerModule(name, hooks) {
    registeredModule = { name, hooks };
    const data = getModuleData(name);
    if (hooks && typeof hooks.render === 'function') {
      hooks.render(data);
    }
  }

  function getAuthState() {
    try {
      return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null');
    } catch (e) {
      return null;
    }
  }

  function setAuthState(authObj) {
    if (!authObj) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authObj));
    }
  }

  function updateStatusUI(text, isConnected) {
    const el = document.getElementById('driveSyncStatus');
    if (!el) return;
    el.textContent = text;
    if (isConnected) {
      el.style.background = '#dcfce7';
      el.style.color = '#14532d';
      el.style.borderColor = '#86efac';
    } else {
      el.style.background = '#e6e6e6';
      el.style.color = '#002d62';
      el.style.borderColor = '#b3b3b3';
    }
  }

  function isTokenValid() {
    const auth = getAuthState();
    return auth && auth.access_token && auth.expires_at && Date.now() < (auth.expires_at - 60000);
  }

  async function fetchUserEmail(token) {
    try {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const info = await res.json();
        return info.email || '';
      }
    } catch (e) {}
    return '';
  }

  async function findMasterFileId(token) {
    const q = encodeURIComponent(`name='${DB_FILE_NAME}' and trashed=false`);
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Drive search failed');
    const data = await res.json();
    return (data.files && data.files.length > 0) ? data.files[0].id : null;
  }

  async function downloadDriveDB(token, fileId) {
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Drive download failed');
    return await res.json();
  }

  async function uploadDriveDB(token, dbObj, existingFileId) {
    const metadata = {
      name: DB_FILE_NAME,
      mimeType: 'application/json'
    };
    const boundary = '-------ep_master_db_boundary_v42';
    const delimiter = "\r\n--" + boundary + "\r\n";
    const closeDelim = "\r\n--" + boundary + "--";

    const body =
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(dbObj, null, 2) +
      closeDelim;

    const url = existingFileId
      ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
    const method = existingFileId ? 'PATCH' : 'POST';

    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary="${boundary}"`
      },
      body
    });
    if (!res.ok) throw new Error('Drive upload failed');
    return await res.json();
  }

  async function syncWithDrive(forcePush = false) {
    if (!isTokenValid()) return;
    const auth = getAuthState();
    const token = auth.access_token;
    try {
      updateStatusUI(`☁️ Drive: Đang đồng bộ...`, true);
      const fileId = await findMasterFileId(token);
      const localDB = getMasterDB();

      if (!fileId) {
        await uploadDriveDB(token, localDB, null);
        updateStatusUI(`☁️ Drive: Đã đồng bộ (${auth.email || 'Online'})`, true);
        return;
      }

      const remoteDB = await downloadDriveDB(token, fileId);
      const remoteUpdated = Number(remoteDB && remoteDB.lastUpdated ? remoteDB.lastUpdated : 0);
      const localUpdated = Number(localDB.lastUpdated || 0);

      if (!forcePush && remoteUpdated > localUpdated && remoteDB.modules) {
        const merged = {
          version: APP_VERSION,
          lastUpdated: remoteUpdated,
          modules: { ...localDB.modules, ...remoteDB.modules }
        };
        localStorage.setItem(MASTER_STORAGE_KEY, JSON.stringify(merged));
        if (registeredModule && typeof registeredModule.hooks.render === 'function') {
          registeredModule.hooks.render(getModuleData(registeredModule.name));
        }
      } else if (localUpdated > remoteUpdated || forcePush) {
        await uploadDriveDB(token, localDB, fileId);
      }
      updateStatusUI(`☁️ Drive: Đã đồng bộ (${auth.email || 'Online'})`, true);
    } catch (err) {
      console.error('Drive sync error:', err);
      updateStatusUI('☁️ Drive: Lỗi đồng bộ (Dùng offline)', false);
    }
  }

  function scheduleDrivePush() {
    if (!isTokenValid()) return;
    clearTimeout(driveSyncTimer);
    driveSyncTimer = setTimeout(() => {
      syncWithDrive(true);
    }, 1200);
  }

  function loadGISAndInit(autoSilent = false) {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) {
      initTokenClient(autoSilent);
      return;
    }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.defer = true;
    s.onload = () => initTokenClient(autoSilent);
    document.head.appendChild(s);
  }

  function initTokenClient(autoSilent) {
    const savedAuth = getAuthState();
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPES,
      hint: savedAuth && savedAuth.email ? savedAuth.email : '',
      callback: async (resp) => {
        if (resp && resp.access_token) {
          const email = (await fetchUserEmail(resp.access_token)) || (savedAuth && savedAuth.email) || '';
          setAuthState({
            access_token: resp.access_token,
            expires_at: Date.now() + (Number(resp.expires_in || 3500) * 1000),
            email
          });
          await syncWithDrive(false);
        }
      }
    });

    if (autoSilent && savedAuth && savedAuth.email && !isTokenValid()) {
      try {
        tokenClient.requestAccessToken({ prompt: '', login_hint: savedAuth.email });
      } catch (e) {}
    }
  }

  function connect() {
    if (!tokenClient) {
      loadGISAndInit(false);
      setTimeout(() => {
        if (tokenClient) tokenClient.requestAccessToken({ prompt: 'consent' });
      }, 600);
      return;
    }
    const savedAuth = getAuthState();
    tokenClient.requestAccessToken({
      prompt: savedAuth && savedAuth.email ? '' : 'consent',
      login_hint: savedAuth && savedAuth.email ? savedAuth.email : ''
    });
  }

  function updateHomeButtonText(btn) {
    if (!btn) return;
    const isEn = document.documentElement.lang === 'en';
    btn.textContent = isEn ? '🏠 Home' : '🏠 Trang chủ';
    btn.title = isEn ? 'Back to English Program Hub' : 'Quay lại màn hình chính';
  }

  function injectHomeButton() {
    const mod = document.body ? document.body.getAttribute('data-module') : null;
    if (!mod) return;
    const actionsBar = document.querySelector('.header-actions');
    if (!actionsBar || document.getElementById('epHomeBackBtn')) return;

    const btn = document.createElement('button');
    btn.id = 'epHomeBackBtn';
    btn.type = 'button';
    btn.className = 'btn-header btn-sm';
    btn.onclick = () => {
      window.location.href = `index.html?v=${APP_VERSION}`;
    };
    updateHomeButtonText(btn);
    actionsBar.insertBefore(btn, actionsBar.firstChild);

    const langObserver = new MutationObserver(() => updateHomeButtonText(btn));
    langObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  function loadModuleScripts() {
    const mod = document.body ? document.body.getAttribute('data-module') : null;
    if (!mod || !MODULE_MAP[mod]) return;
    const files = MODULE_MAP[mod];
    let idx = 0;
    function next() {
      if (idx >= files.length) return;
      const sc = document.createElement('script');
      sc.src = `${files[idx]}?v=${APP_VERSION}`;
      sc.onload = () => { idx++; next(); };
      document.body.appendChild(sc);
    }
    next();
  }

  window.DriveSync = {
    connect,
    syncNow: () => syncWithDrive(false)
  };

  window.addEventListener('storage', (e) => {
    if (e.key === MASTER_STORAGE_KEY && registeredModule && typeof registeredModule.hooks.render === 'function') {
      registeredModule.hooks.render(getModuleData(registeredModule.name));
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (isTokenValid()) {
        syncWithDrive(false);
      } else {
        const savedAuth = getAuthState();
        if (savedAuth && savedAuth.email) loadGISAndInit(true);
      }
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    injectHomeButton();
    const savedAuth = getAuthState();
    if (isTokenValid()) {
      updateStatusUI(`☁️ Drive: Đã kết nối (${savedAuth.email || 'Online'})`, true);
      loadGISAndInit(false);
      syncWithDrive(false);
    } else if (savedAuth && savedAuth.email) {
      updateStatusUI(`☁️ Drive: Đang gia hạn (${savedAuth.email})...`, false);
      loadGISAndInit(true);
    } else {
      updateStatusUI('☁️ Drive: Chưa kết nối', false);
      loadGISAndInit(false);
    }
    loadModuleScripts();
  });

  return {
    APP_VERSION,
    formatDateVN,
    getMasterDB,
    saveMasterDB,
    getModuleData,
    saveModuleData,
    registerModule
  };
})();
