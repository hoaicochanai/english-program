/* =========================================================
   drive-sync.js (V4.1 - DYNAMIC LOADER & MASTER DB SYNC)
   ========================================================= */
window.EP = window.EP || {};
window.DriveSync = (function () {
  const APP_VERSION = '4.1';
  const MASTER_FILE_NAME = 'English_Program_Master_DB.json';
  const MASTER_KEY = 'ep_master_db_v40';
  const AUTH_KEY = 'ep_gdrive_auth_v40';
  const CID_PART = '870229264648-74saji4ebdf226etn5ogpmpe0fsf94jk';
  const CLIENT_ID = CID_PART + '.apps.googleusercontent.com';
  const API_ROOT = 'https://' + 'www.googleapis' + '.com';
  const SCOPES = API_ROOT + '/auth/drive.file';
  const GSI_URL = 'https://' + 'accounts.google' + '.com/gsi/client';

  const MODULE_SCRIPTS = {
    step: ['step-core.js', 'step-main.js', 'step-extra.js'],
    review: ['review-app.js'],
    vocab: ['vocab-core.js', 'vocab-ui.js']
  };

  let tokenClient = null;
  let accessToken = null;
  let gsiPromise = null;
  let pushTimer = null;
  const handlers = {};

  function setStatus(txt) {
    const el = document.getElementById('driveSyncStatus');
    if (el) el.textContent = txt;
  }

  function getAuth() {
    try { return JSON.parse(localStorage.getItem(AUTH_KEY) || '{}'); } catch (e) { return {}; }
  }

  function setAuth(patch) {
    localStorage.setItem(AUTH_KEY, JSON.stringify(Object.assign(getAuth(), patch)));
  }

  function hasValidToken() {
    const st = getAuth();
    if (st.token && st.exp && st.exp > Date.now()) { accessToken = st.token; return true; }
    return false;
  }

  function getMasterDB() {
    try {
      const db = JSON.parse(localStorage.getItem(MASTER_KEY) || '{"modules":{}}');
      db.modules = db.modules || {};
      return db;
    } catch (e) { return { modules: {} }; }
  }

  function saveMasterDB(db) {
    localStorage.setItem(MASTER_KEY, JSON.stringify(db));
  }

  function formatDateVN(d) {
    const dt = d ? new Date(d) : new Date();
    return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
  }

  async function fetchEmail() {
    if (!accessToken) return;
    try {
      const res = await fetch(`${API_ROOT}/drive/v3/about?fields=user(emailAddress)`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (res.ok) {
        const j = await res.json();
        if (j.user && j.user.emailAddress) setAuth({ email: j.user.emailAddress });
      }
    } catch (e) {}
  }

  function ensureGsi() {
    if (tokenClient) return Promise.resolve(tokenClient);
    if (gsiPromise) return gsiPromise;
    gsiPromise = new Promise((resolve, reject) => {
      const setup = () => {
        tokenClient = google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPES,
          callback: async (resp) => {
            if (resp.error) { if (!hasValidToken()) setStatus('☁️ Drive: Chưa kết nối'); return; }
            accessToken = resp.access_token;
            const exp = Date.now() + Math.max(60, (Number(resp.expires_in) || 3500) - 180) * 1000;
            setAuth({ token: accessToken, exp });
            await fetchEmail();
            setStatus('🔄 Đang đồng bộ...');
            await syncNow(true);
          }
        });
        resolve(tokenClient);
      };
      if (window.google && window.google.accounts) return setup();
      const s = document.createElement('script');
      s.src = GSI_URL; s.async = true; s.defer = true;
      s.onload = setup;
      s.onerror = () => { gsiPromise = null; reject(new Error('GIS failed')); };
      document.head.appendChild(s);
    });
    return gsiPromise;
  }

  function silentRefresh() {
    const st = getAuth();
    if (!tokenClient || !st.email) return false;
    tokenClient.requestAccessToken({ prompt: 'none', hint: st.email });
    return true;
  }

  async function findFileId() {
    const q = encodeURIComponent(`name='${MASTER_FILE_NAME}' and trashed=false`);
    const res = await fetch(`${API_ROOT}/drive/v3/files?q=${q}&fields=files(id,name)`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (res.status === 401) { accessToken = null; setAuth({ token: '', exp: 0 }); throw new Error('401'); }
    const data = await res.json();
    return (data.files && data.files.length) ? data.files[0].id : null;
  }

  async function syncNow(silentPull = false) {
    if (!accessToken) return;
    try {
      const localDb = getMasterDB();
      const fileId = await findFileId();
      let remoteDb = { version: APP_VERSION, modules: {} };
      if (fileId) {
        const r = await fetch(`${API_ROOT}/drive/v3/files/${fileId}?alt=media`, {
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        if (r.ok) remoteDb = await r.json();
      }
      remoteDb.modules = remoteDb.modules || {};

      const allKeys = new Set([...Object.keys(localDb.modules), ...Object.keys(remoteDb.modules)]);
      let needPush = !fileId;
      let changedLocal = false;

      allKeys.forEach((k) => {
        const loc = localDb.modules[k];
        const rem = remoteDb.modules[k];
        const locTs = loc ? Number(loc.lastUpdated || 0) : 0;
        const remTs = rem ? Number(rem.lastUpdated || 0) : 0;
        if (remTs > locTs) {
          localDb.modules[k] = rem;
          changedLocal = true;
        } else if (locTs > remTs) {
          remoteDb.modules[k] = loc;
          needPush = true;
        }
      });

      if (changedLocal) {
        saveMasterDB(localDb);
        const modName = document.body.getAttribute('data-module');
        if (modName && handlers[modName] && localDb.modules[modName]) {
          handlers[modName].render(localDb.modules[modName]);
        }
      }

      if (needPush) {
        remoteDb.version = APP_VERSION;
        const boundary = '-------ep_master_v41_boundary';
        const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: MASTER_FILE_NAME, mimeType: 'application/json' })}\r\n`
          + `--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(remoteDb)}\r\n--${boundary}--`;
        const url = fileId ? `${API_ROOT}/upload/drive/v3/files/${fileId}?uploadType=multipart` : `${API_ROOT}/upload/drive/v3/files?uploadType=multipart`;
        const up = await fetch(url, {
          method: fileId ? 'PATCH' : 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': `multipart/related; boundary=${boundary}` },
          body
        });
        if (!up.ok) throw new Error('Upload failed');
      }
      setStatus('✅ Đã đồng bộ Master DB');
    } catch (err) {
      if (err.message === '401' && silentRefresh()) return;
      setStatus(err.message === '401' ? '☁️ Drive: Hết phiên, bấm nối lại' : '⚠️ Lỗi đồng bộ Drive');
    }
  }

  function schedulePush() {
    if (!hasValidToken() && !silentRefresh()) return;
    setStatus('⏳ Đang lưu Master DB...');
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => syncNow(false), 1800);
  }

  async function connect() {
    setStatus('🔄 Đang mở Google...');
    try {
      const client = await ensureGsi();
      const st = getAuth();
      client.requestAccessToken({ prompt: st.email ? '' : 'consent', hint: st.email || undefined });
    } catch (e) {
      setStatus('☁️ Drive: Offline');
      alert('Không kết nối được dịch vụ Google, vui lòng kiểm tra mạng!');
    }
  }

  window.EP.registerModule = function (name, handler) {
    handlers[name] = handler;
    const db = getMasterDB();
    let modData = db.modules[name];
    if (!modData && handler.migrateOldData) {
      modData = handler.migrateOldData();
      if (modData) {
        modData.lastUpdated = modData.lastUpdated || Date.now();
        db.modules[name] = modData;
        saveMasterDB(db);
        schedulePush();
      }
    }
    if (!modData) {
      modData = handler.getDefaultData ? handler.getDefaultData() : { lastUpdated: 0 };
      db.modules[name] = modData;
      saveMasterDB(db);
    }
    if (handler.render) handler.render(modData);
  };

  window.EP.getModuleData = function (name) {
    const db = getMasterDB();
    return db.modules[name] || (handlers[name] && handlers[name].getDefaultData ? handlers[name].getDefaultData() : {});
  };

  window.EP.saveModuleData = function (name, data) {
    const db = getMasterDB();
    data.lastUpdated = Date.now();
    db.modules[name] = data;
    saveMasterDB(db);
    schedulePush();
  };

  window.EP.formatDateVN = formatDateVN;

  function boot() {
    const mod = document.body ? document.body.getAttribute('data-module') : null;
    const list = (mod && MODULE_SCRIPTS[mod]) ? MODULE_SCRIPTS[mod] : [];
    list.reduce((p, src) => p.then(() => new Promise((res) => {
      const s = document.createElement('script');
      s.src = `${src}?v=${APP_VERSION}`;
      s.onload = res; s.onerror = res;
      document.body.appendChild(s);
    })), Promise.resolve());

    const valid = hasValidToken();
    setStatus(valid ? '🔄 Đang tự đồng bộ...' : '☁️ Drive: Chưa kết nối');
    if (valid) syncNow(true);
    ensureGsi().then(() => { if (!valid) silentRefresh(); }).catch(() => {});
  }

  window.addEventListener('storage', (e) => {
    if (e.key === AUTH_KEY && hasValidToken()) syncNow(true);
    if (e.key === MASTER_KEY) {
      const mod = document.body.getAttribute('data-module');
      const db = getMasterDB();
      if (mod && handlers[mod] && db.modules[mod]) handlers[mod].render(db.modules[mod]);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (hasValidToken()) syncNow(true);
      else silentRefresh();
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  return { APP_VERSION, connect, syncNow, schedulePush, formatDateVN };
})();
