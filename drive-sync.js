/* =========================================================
   ENGLISH PROGRAM - NHẠC TRƯỞNG & AUTO DRIVE SYNC (V2.2)
   ========================================================= */
window.DriveSync = (function () {
  const APP_VERSION = '2.2';
  const CID_PART1 = '870229264648-74saji4ebdf226etn5ogpmpe0fsf94jk';
  const CLIENT_ID = CID_PART1 + '.apps.googleusercontent.com';
  const API_ROOT = 'https://' + 'www.googleapis' + '.com';
  const SCOPES = API_ROOT + '/auth/drive.file';
  const GSI_URL = 'https://' + 'accounts.google' + '.com/gsi/client';
  const STORE_KEY = 'ep_gdrive_auth_v22';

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
    const cur = getAuthStore();
    localStorage.setItem(STORE_KEY, JSON.stringify(Object.assign(cur, patch)));
  }

  function isTokenValid() {
    const st = getAuthStore();
    if (st.token && st.exp && st.exp > Date.now()) {
      accessToken = st.token;
      return true;
    }
    return false;
  }

  async function fetchAndSaveUserEmail() {
    if (!accessToken) return;
    try {
      const url = `${API_ROOT}/drive/v3/about?fields=user(emailAddress)`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (res.ok) {
        const data = await res.json();
        if (data.user && data.user.emailAddress) {
          saveAuthStore({ email: data.user.emailAddress });
        }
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

  async function findDriveFileId(fileName) {
    const q = encodeURIComponent(`name='${fileName}' and trashed=false`);
    const url = `${API_ROOT}/drive/v3/files?q=${q}&fields=files(id,name)`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (res.status === 401) { accessToken = null; saveAuthStore({ token: '', exp: 0 }); throw new Error('401'); }
    const data = await res.json();
    return (data.files && data.files.length > 0) ? data.files[0].id : null;
  }

  async function downloadDriveJson(fileId) {
    const url = `${API_ROOT}/drive/v3/files/${fileId}?alt=media`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    return await res.json();
  }

  async function uploadDriveJson(fileId, fileName, payloadObj) {
    const metadata = { name: fileName, mimeType: 'application/json' };
    const boundary = '-------english_program_sync_boundary';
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
    if (!res.ok) throw new Error('Lỗi ghi dữ liệu Drive');
  }

  async function syncNow(isInitialPull = false) {
    if (!accessToken || !activeConfig) return;
    try {
      const { fileName, getLocalData, applyRemoteData } = activeConfig;
      const localObj = getLocalData();
      const localTs = Number(localObj.lastUpdated || 0);
      const fileId = await findDriveFileId(fileName);

      if (!fileId) {
        localObj.lastUpdated = localTs || Date.now();
        await uploadDriveJson(null, fileName, localObj);
        setStatus('✅ Đã lưu bản đầu lên Drive');
        return;
      }

      const remoteObj = await downloadDriveJson(fileId);
      const remoteTs = Number(remoteObj.lastUpdated || 0);

      if (remoteTs > localTs) {
        if (!isInitialPull && localTs > 0) {
          const ok = confirm('⚠️ PHÁT HIỆN BẢN MỚI HƠN TRÊN GOOGLE DRIVE!\n• [OK]: Tải bản mới từ Drive về máy này.\n• [Cancel]: Giữ bản trên máy này và ghi đè lên Drive.');
          if (!ok) { localObj.lastUpdated = Date.now(); await uploadDriveJson(fileId, fileName, localObj); setStatus('✅ Đã cập nhật lên Drive'); return; }
        }
        applyRemoteData(remoteObj);
        setStatus('✅ Đã tải bản mới từ Drive');
      } else if (localTs > remoteTs) {
        await uploadDriveJson(fileId, fileName, localObj);
        setStatus('✅ Đã đồng bộ lên Drive');
      } else {
        setStatus('✅ Đã tự đồng bộ Drive');
      }
    } catch (err) {
      if (err.message === '401' && trySilentRefresh()) return;
      setStatus(err.message === '401' ? '☁️ Drive: Hết phiên, bấm nối lại' : '⚠️ Lỗi đồng bộ Drive');
    }
  }

  function scheduleAutoPush() {
    if (!isTokenValid() && !trySilentRefresh()) return;
    setStatus('⏳ Đang chờ lưu Drive...');
    clearTimeout(autoPushTimer);
    autoPushTimer = setTimeout(() => syncNow(false), 2500);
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

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && activeConfig) {
      if (isTokenValid()) syncNow(true);
      else trySilentRefresh();
    }
  });

  return { init, connect, syncNow, scheduleAutoPush, loadModules };
})();
