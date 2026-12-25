/* =========================================================
   ENGLISH PROGRAM - XƯƠNG SỐNG HỆ THỐNG & MASTER SYNC (V4.0)
   ========================================================= */
window.EP = (function () {
  const APP_VERSION = '4.0';
  const MASTER_FILE_NAME = 'English_Program_Master_DB.json';
  const CID_PART1 = '870229264648-74saji4ebdf226etn5ogpmpe0fsf94jk';
  const CLIENT_ID = CID_PART1 + '.apps.googleusercontent.com';
  const API_ROOT = 'https://' + 'www.googleapis' + '.com';
  const SCOPES = API_ROOT + '/auth/drive.file';
  const GSI_URL = 'https://' + 'accounts.google' + '.com/gsi/client';
  const AUTH_STORE_KEY = 'ep_gdrive_auth_v40';
  const DB_STORE_KEY = 'ep_master_db_v40';

  const LEGACY_KEYS = {
    step: ['english_step_tracker_v2', 'english_step_tracker_v1'],
    review: ['english_review_tracker_v1', 'english_review_tracker_v2'],
    vocab: ['oxford_95_5_vocab_db_v2', 'oxford_vocab_tracker_2tier_v1_2']
  };

  let tokenClient = null;
  let accessToken = null;
  let gsiReadyPromise = null;
  let autoPushTimer = null;
  let isSyncing = false;
  let registeredModules = {};

  function setStatus(msg) {
    const el = document.getElementById('driveSyncStatus');
    if (el) el.textContent = msg;
  }

  function getAuthStore() {
    try { return JSON.parse(localStorage.getItem(AUTH_STORE_KEY) || '{}'); }
    catch (e) { return {}; }
  }

  function saveAuthStore(patch) {
    localStorage.setItem(AUTH_STORE_KEY, JSON.stringify(Object.assign(getAuthStore(), patch)));
  }

  function isTokenValid() {
    const st = getAuthStore();
    if (st.token && st.exp && st.exp > Date.now()) {
      accessToken = st.token;
      return true;
    }
    return false;
  }

  function getMasterDB() {
    try {
      const db = JSON.parse(localStorage.getItem(DB_STORE_KEY) || 'null');
      if (db && typeof db === 'object' && db.modules) return db;
    } catch (e) {}
    const fresh = { version: APP_VERSION, modules: {} };
    Object.keys(LEGACY_KEYS).forEach((modName) => {
      for (const oldKey of LEGACY_KEYS[modName]) {
        try {
          const raw = localStorage.getItem(oldKey);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              parsed.lastUpdated = Number(parsed.lastUpdated || Date.now());
              fresh.modules[modName] = parsed;
              break;
            }
          }
        } catch (e) {}
      }
    });
    saveMasterDB(fresh);
    return fresh;
  }

  function saveMasterDB(db) {
    db.version = APP_VERSION;
    localStorage.setItem(DB_STORE_KEY, JSON.stringify(db));
  }

  function getModuleData(modName) {
    const db = getMasterDB();
    const handler = registeredModules[modName];
    let modData = db.modules[modName];
    if (!modData) {
      modData = handler && handler.getDefaultData ? handler.getDefaultData() : { lastUpdated: 0 };
      db.modules[modName] = modData;
      saveMasterDB(db);
    } else if (handler && handler.migrateOldData) {
      modData = handler.migrateOldData(modData);
      db.modules[modName] = modData;
      saveMasterDB(db);
    }
    return modData;
  }

  function saveModuleData(modName, dataObj) {
    const db = getMasterDB();
    dataObj.lastUpdated = Date.now();
    db.modules[modName] = dataObj;
    saveMasterDB(db);
    scheduleAutoPush();
  }

  function resetModuleData(modName) {
    const handler = registeredModules[modName];
    const blank = handler && handler.getDefaultData ? handler.getDefaultData() : {};
    blank.lastUpdated = Date.now();
    const db = getMasterDB();
    db.modules[modName] = blank;
    saveMasterDB(db);
    if (handler && handler.render) handler.render(blank);
    scheduleAutoPush();
  }

  function notifyAllRendered() {
    const db = getMasterDB();
    Object.keys(registeredModules).forEach((modName) => {
      const h = registeredModules[modName];
      if (h && h.render) h.render(getModuleData(modName));
    });
  }

  async function fetchAndSaveUserEmail() {
    if (!accessToken) return;
    try {
      const url = `${API_ROOT}/drive/v3/about?fields=user(emailAddress)`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (res.ok) {
        const data = await res.json();
        if (data.user && data.user.emailAddress) saveAuthStore({ email: data.user.emailAddress });
      }
    } catch (e) {}
  }

  function ensureGsiClient() {
    if (tokenClient) return Promise.resolve(tokenClient);
    if (gsiReadyPromise) return gsiReadyPromise;
    gsiReadyPromise = new Promise((resolve, reject) => {
      const setup = () => {
        tokenClient = google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPES,
          callback: async (resp) => {
            if (resp.error) {
              if (!isTokenValid()) setStatus('☁️ Drive: Chưa kết nối');
              return;
            }
            accessToken = resp.access_token;
            const exp = Date.now() + Math.max(60, (Number(resp.expires_in) || 3500) - 180) * 1000;
            saveAuthStore({ token: accessToken, exp });
            await fetchAndSaveUserEmail();
            setStatus('🔄 Đang đồng bộ...');
            await syncNow(true);
          }
        });
        resolve(tokenClient);
      };
      if (window.google && window.google.accounts) return setup();
      const s = document.createElement('script');
      s.src = GSI_URL;
      s.async = true;
      s.defer = true;
      s.onload = setup;
      s.onerror = () => { gsiReadyPromise = null; reject(new Error('GIS load error')); };
      document.head.appendChild(s);
    });
    return gsiReadyPromise;
  }

  function trySilentRefresh() {
    const st = getAuthStore();
    if (!tokenClient || !st.email) return false;
    tokenClient.requestAccessToken({ prompt: 'none', hint: st.email });
    return true;
  }

  async function connect() {
    setStatus('🔄 Đang mở đăng nhập Google...');
    try {
      const client = await ensureGsiClient();
      const st = getAuthStore();
      client.requestAccessToken({ prompt: st.email ? '' : 'consent', hint: st.email || undefined });
    } catch (e) {
      setStatus('☁️ Drive: Offline');
      alert('Không kết nối được dịch vụ Google, vui lòng kiểm tra mạng!');
    }
  }

  async function findMasterFileId() {
    const q = encodeURIComponent(`name='${MASTER_FILE_NAME}' and trashed=false`);
    const url = `${API_ROOT}/drive/v3/files?q=${q}&fields=files(id,name)`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (res.status === 401) { accessToken = null; saveAuthStore({ token: '', exp: 0 }); throw new Error('401'); }
    const data = await res.json();
    return (data.files && data.files.length > 0) ? data.files.id : null;
  }

  async function downloadJson(fileId) {
    const url = `${API_ROOT}/drive/v3/files/${fileId}?alt=media`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    return await res.json();
  }

  async function uploadJson(fileId, payloadObj) {
    const metadata = { name: MASTER_FILE_NAME, mimeType: 'application/json' };
    const boundary = '-------english_program_master_v4';
    const body =
      `--${boundary}
Content-Type: application/json; charset=UTF-8

${JSON.stringify(metadata)}
` +
      `--${boundary}
Content-Type: application/json

${JSON.stringify(payloadObj)}
` +
      `--${boundary}--`;
    const url = fileId
      ? `${API_ROOT}/upload/drive/v3/files/${fileId}?uploadType=multipart`
      : `${API_ROOT}/upload/drive/v3/files?uploadType=multipart`;
    const res = await fetch(url, {
      method: fileId ? 'PATCH' : 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': `multipart/related; boundary=${boundary}` },
      body
    });
    if (!res.ok) throw new Error('Lỗi ghi Master DB');
  }

  async function syncNow(isInitialPull = false) {
    if (!accessToken || isSyncing) return;
    isSyncing = true;
    try {
      const localDb = getMasterDB();
      const fileId = await findMasterFileId();
      if (!fileId) {
        await uploadJson(null, localDb);
        setStatus('✅ Đã đồng bộ Master DB');
        return;
      }
      const remoteDb = await downloadJson(fileId);
      remoteDb.modules = remoteDb.modules || {};
      const merged = { version: APP_VERSION, modules: {} };
      const allKeys = new Set([...Object.keys(localDb.modules || {}), ...Object.keys(remoteDb.modules || {})]);
      let needUpload = false;
      let anyPulled = false;

      allKeys.forEach((k) => {
        const loc = localDb.modules[k];
        const rem = remoteDb.modules[k];
        const locTs = loc ? Number(loc.lastUpdated || 0) : 0;
        const remTs = rem ? Number(rem.lastUpdated || 0) : 0;
        if (remTs > locTs) {
          merged.modules[k] = rem;
          anyPulled = true;
        } else if (locTs > remTs) {
          merged.modules[k] = loc;
          needUpload = true;
        } else {
          merged.modules[k] = loc || rem;
        }
      });

      saveMasterDB(merged);
      if (anyPulled) notifyAllRendered();
      if (needUpload) await uploadJson(fileId, merged);
      setStatus('✅ Đã đồng bộ Master DB');
    } catch (err) {
      if (err.message === '401' && trySilentRefresh()) return;
      setStatus(err.message === '401' ? '☁️ Drive: Hết phiên, bấm nối lại' : '⚠️ Lỗi đồng bộ Drive');
    } finally {
      isSyncing = false;
    }
  }

  function scheduleAutoPush() {
    if (!isTokenValid() && !trySilentRefresh()) return;
    setStatus('⏳ Đang chờ lưu Drive...');
    clearTimeout(autoPushTimer);
    autoPushTimer = setTimeout(() => syncNow(false), 1800);
  }

  function registerModule(modName, handler) {
    registeredModules[modName] = handler;
    const data = getModuleData(modName);
    if (handler && handler.render) handler.render(data);
  }

  function loadScripts(list) {
    return list.reduce((p, src) => p.then(() => new Promise((res) => {
      const s = document.createElement('script');
      s.src = `${src}?v=${APP_VERSION}`;
      s.onload = res;
      s.onerror = res;
      document.body.appendChild(s);
    })), Promise.resolve());
  }

  function formatDateVN(isoDateStr) {
    if (!isoDateStr || !isoDateStr.includes('-')) return isoDateStr || '';
    const [y, m, d] = isoDateStr.split('-');
    return `${d}/${m}/${y}`;
  }

  function todayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  async function boot() {
    const valid = isTokenValid();
    setStatus(valid ? '🔄 Đang tự đồng bộ...' : '☁️ Drive: Chưa kết nối');
    if (valid) syncNow(true);
    try {
      await ensureGsiClient();
      if (!valid) trySilentRefresh();
    } catch (e) {
      if (!valid) setStatus('☁️ Drive: Offline');
    }

    const mod = document.body ? document.body.getAttribute('data-module') : '';
    const map = {
      review: ['review-app.js'],
      vocab: ['vocab-core.js', 'vocab-ui.js'],
      step: ['step-core.js', 'step-main.js', 'step-extra.js']
    };
    if (mod && map[mod]) await loadScripts(map[mod]);
  }

  window.addEventListener('storage', (e) => {
    if (e.key === AUTH_STORE_KEY && isTokenValid()) syncNow(true);
    if (e.key === DB_STORE_KEY) notifyAllRendered();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (isTokenValid()) syncNow(true);
      else trySilentRefresh();
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  return {
    APP_VERSION,
    connect,
    syncNow,
    registerModule,
    getModuleData,
    saveModuleData,
    resetModuleData,
    formatDateVN,
    todayISO
  };
})();

window.DriveSync = {
  init: () => {},
  connect: () => window.EP.connect(),
  syncNow: (f) => window.EP.syncNow(f),
  scheduleAutoPush: () => {},
  loadModules: () => {}
};
