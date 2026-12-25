/* =========================================================
   ENGLISH PROGRAM - XƯƠNG SỐNG HỆ THỐNG & MASTER SYNC (V3.0)
   ========================================================= */
(function () {
  const origDocAdd = document.addEventListener.bind(document);
  document.addEventListener = function (type, fn, opts) {
    if (type === 'DOMContentLoaded' && document.readyState !== 'loading') {
      setTimeout(fn, 0);
      return;
    }
    return origDocAdd(type, fn, opts);
  };
})();

window.DriveSync = (function () {
  const APP_VERSION = '3.0';
  const MASTER_FILE_NAME = 'English_Program_Master_DB.json';
  const CID_PART1 = '870229264648-74saji4ebdf226etn5ogpmpe0fsf94jk';
  const CLIENT_ID = CID_PART1 + '.apps.googleusercontent.com';
  const API_ROOT = 'https://' + 'www.googleapis' + '.com';
  const SCOPES = API_ROOT + '/auth/drive.file';
  const GSI_URL = 'https://' + 'accounts.google' + '.com/gsi/client';
  const STORE_KEY = 'ep_gdrive_auth_v30';
  const MASTER_CACHE_KEY = 'ep_master_db_mirror_v30';

  let tokenClient = null;
  let accessToken = null;
  let activeConfig = null;
  let autoPushTimer = null;

  function setStatus(msg) {
    const el = document.getElementById('driveSyncStatus');
    if (el) el.textContent = msg;
  }

  function getAuthStore() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); }
    catch (e) { return {}; }
  }

  function saveAuthStore(patch) {
    localStorage.setItem(STORE_KEY, JSON.stringify(Object.assign(getAuthStore(), patch)));
  }

  function isTokenValid() {
    const st = getAuthStore();
    if (st.token && st.exp && st.exp > Date.now()) { accessToken = st.token; return true; }
    return false;
  }

  function getMasterMirror() {
    try { return JSON.parse(localStorage.getItem(MASTER_CACHE_KEY) || '{"modules":{}}'); }
    catch (e) { return { modules: {} }; }
  }

  function saveMasterMirror(db) {
    localStorage.setItem(MASTER_CACHE_KEY, JSON.stringify(db));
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

  function loadGsiScript() {
    return new Promise((resolve, reject) => {
      if (window.google && window.google.accounts) return resolve();
      const s = document.createElement('script');
      s.src = GSI_URL;
      s.async = true;
      s.defer = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error('GIS load error'));
      document.head.appendChild(s);
    });
  }

  function trySilentRefresh() {
    const st = getAuthStore();
    if (!tokenClient || !st.email) return false;
    tokenClient.requestAccessToken({ prompt: 'none', hint: st.email });
    return true;
  }
  async function init(cfg) {
    activeConfig = cfg;
    const valid = isTokenValid();
    if (valid) {
      setStatus('🔄 Đang tự đồng bộ...');
      syncNow(true);
    } else {
      setStatus('☁️ Drive: Chưa kết nối');
    }

    try {
      await loadGsiScript();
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
      if (!valid) trySilentRefresh();
    } catch (e) {
      if (!valid) setStatus('☁️ Drive: Offline');
    }
  }

  function connect() {
    if (!tokenClient) return alert('Đang khởi tạo kết nối Google, vui lòng thử lại sau 2 giây!');
    const st = getAuthStore();
    tokenClient.requestAccessToken({ prompt: st.email ? '' : 'consent', hint: st.email || undefined });
  }

  async function findMasterFileId() {
    const q = encodeURIComponent(`name='${MASTER_FILE_NAME}' and trashed=false`);
    const url = `${API_ROOT}/drive/v3/files?q=${q}&fields=files(id,name)`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (res.status === 401) { accessToken = null; saveAuthStore({ token: '', exp: 0 }); throw new Error('401'); }
    const data = await res.json();
    return (data.files && data.files.length > 0) ? data.files[0].id : null;
  }

  async function downloadJson(fileId) {
    const url = `${API_ROOT}/drive/v3/files/${fileId}?alt=media`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    return await res.json();
  }

  async function uploadJson(fileId, payloadObj) {
    const metadata = { name: MASTER_FILE_NAME, mimeType: 'application/json' };
    const boundary = '-------english_program_master_sync';
    const body =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(payloadObj)}\r\n` +
      `--${boundary}--`;
    const url = fileId
      ? `${API_ROOT}/upload/drive/v3/files/${fileId}?uploadType=multipart`
      : `${API_ROOT}/upload/drive/v3/files?uploadType=multipart`;
    const res = await fetch(url, {
      method: fileId ? 'PATCH' : 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': `multipart/related; boundary=${boundary}` },
      body
    });
    if (!res.ok) throw new Error('Lỗi ghi Master DB lên Drive');
  }

  async function syncNow(isInitialPull = false) {
    if (!accessToken || !activeConfig) return;
    try {
      const modKey = activeConfig.moduleKey || activeConfig.fileName;
      const localMod = activeConfig.getLocalData();
      const localTs = Number(localMod.lastUpdated || 0);
      const mirror = getMasterMirror();
      const fileId = await findMasterFileId();
      const remoteDb = fileId ? await downloadJson(fileId) : { version: APP_VERSION, modules: {} };
      remoteDb.modules = remoteDb.modules || {};

      Object.keys(mirror.modules || {}).forEach((k) => {
        if (!remoteDb.modules[k] || Number(mirror.modules[k].lastUpdated || 0) > Number(remoteDb.modules[k].lastUpdated || 0)) {
          remoteDb.modules[k] = mirror.modules[k];
        }
      });

      const remoteMod = remoteDb.modules[modKey];
      const remoteTs = remoteMod ? Number(remoteMod.lastUpdated || 0) : 0;
      let needUpload = !fileId;

      if (remoteTs > localTs) {
        if (!isInitialPull && localTs > 0) {
          const ok = confirm('⚠️ CÓ DỮ LIỆU MỚI HƠN TRÊN GOOGLE DRIVE!\n• [OK]: Tải bản mới từ Drive về máy này.\n• [Cancel]: Giữ bản trên máy này và ghi đè lên Drive.');
          if (!ok) {
            localMod.lastUpdated = Date.now();
            remoteDb.modules[modKey] = localMod;
            needUpload = true;
          } else {
            activeConfig.applyRemoteData(remoteMod);
          }
        } else {
          activeConfig.applyRemoteData(remoteMod);
        }
      } else if (localTs > remoteTs || (!remoteMod && localTs > 0)) {
        localMod.lastUpdated = localTs || Date.now();
        remoteDb.modules[modKey] = localMod;
        needUpload = true;
      }

      saveMasterMirror(remoteDb);
      if (needUpload) await uploadJson(fileId, remoteDb);
      setStatus('✅ Đã đồng bộ Master DB');
    } catch (err) {
      if (err.message === '401' && trySilentRefresh()) return;
      setStatus(err.message === '401' ? '☁️ Drive: Hết phiên, bấm nối lại' : '⚠️ Lỗi đồng bộ Drive');
    }
  }

  function scheduleAutoPush() {
    if (activeConfig) {
      const modKey = activeConfig.moduleKey || activeConfig.fileName;
      const mirror = getMasterMirror();
      mirror.modules[modKey] = activeConfig.getLocalData();
      saveMasterMirror(mirror);
    }
    if (!isTokenValid() && !trySilentRefresh()) return;
    setStatus('⏳ Đang chờ lưu Master DB...');
    clearTimeout(autoPushTimer);
    autoPushTimer = setTimeout(() => syncNow(false), 2000);
  }

  function loadModules(list) {
    list.reduce((p, src) => p.then(() => new Promise((res) => {
      const s = document.createElement('script');
      s.src = `${src}?v=${APP_VERSION}`;
      s.onload = res;
      s.onerror = res;
      document.body.appendChild(s);
    })), Promise.resolve());
  }

  window.addEventListener('storage', (e) => {
    if (e.key === STORE_KEY && activeConfig && isTokenValid()) syncNow(true);
    if (e.key === MASTER_CACHE_KEY && activeConfig) {
      const modKey = activeConfig.moduleKey || activeConfig.fileName;
      const mirror = getMasterMirror();
      const cached = mirror.modules[modKey];
      const curTs = Number(activeConfig.getLocalData().lastUpdated || 0);
      if (cached && Number(cached.lastUpdated || 0) > curTs) activeConfig.applyRemoteData(cached);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && activeConfig) {
      if (isTokenValid()) syncNow(true);
      else trySilentRefresh();
    }
  });

  return { init, connect, syncNow, scheduleAutoPush, loadModules };
})();
