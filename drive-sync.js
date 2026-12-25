/* =========================================================
   drive-sync.js (V4.4.1) - NHẠC TRƯỞNG & CLOUD FOLDER SYNC
   - Quản lý phiên bản tập trung (APP_VERSION)
   - Tự động tiêm nút Trang chủ / Home & ẩn nút Đồng bộ thừa ở trang con
   - Giữ nguyên nhãn thông báo trạng thái Drive trên mọi trang
   - Gom toàn bộ sao lưu vào thư mục riêng English_Program_Sync
   - Ưu tiên tệp dung lượng lớn nhất / mới nhất chống trùng lặp
   - Export / Import trực tiếp trên Google Drive (ghi đè gọn gàng)
   ========================================================= */
(function () {
  const APP_VERSION = '4.4';
  const CLIENT_ID = '870229264648-74saji4ebdf226etn5ogpmpe0fsf94jk.apps.googleusercontent.com';
  const SCOPES = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email';
  const FOLDER_NAME = 'English_Program_Sync';
  const MASTER_FILE = 'English_Program_Master_DB.json';
  const DB_KEY = 'ep_master_db_v40';
  const AUTH_KEY = 'ep_gdrive_auth_v40';

  const MODULE_BACKUPS = {
    hub: MASTER_FILE,
    step: 'Backup_Step_Tracker.json',
    review: 'Backup_Review_Tracker.json',
    vocab: 'Backup_Vocab_Tracker.json'
  };

  let tokenClient = null;
  let accessToken = null;
  let folderId = null;
  let masterFileId = null;
  let syncTimer = null;
  const registeredModules = {};

  function getLang() {
    return localStorage.getItem('english_step_tracker_lang') ||
           localStorage.getItem('english_review_tracker_lang') ||
           localStorage.getItem('english_vocab_tracker_lang') || 'vi';
  }

  function formatDateVN(isoStr) {
    if (!isoStr) {
      const d = new Date();
      return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    }
    const clean = isoStr.slice(0, 10);
    if (clean.includes('-')) {
      const [y, m, d] = clean.split('-');
      return `${d}/${m}/${y}`;
    }
    return clean;
  }

  function getMasterDB() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          parsed.step = parsed.step || {};
          parsed.review = parsed.review || {};
          parsed.vocab = parsed.vocab || {};
          return parsed;
        }
      }
    } catch (e) {}
    return { lastUpdated: 0, step: {}, review: {}, vocab: {} };
  }

  function setMasterDB(db, skipCloud) {
    db.lastUpdated = Date.now();
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) {}
    if (!skipCloud && accessToken) {
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => { syncMasterNow(true); }, 1200);
    }
  }

  function getModuleData(modName) {
    const db = getMasterDB();
    const mod = registeredModules[modName];
    let cur = db[modName];
    if (!cur || Object.keys(cur).length === 0) {
      if (mod && typeof mod.migrateOldData === 'function') {
        const migrated = mod.migrateOldData();
        if (migrated) {
          db[modName] = migrated;
          setMasterDB(db, true);
          return migrated;
        }
      }
      return mod && typeof mod.getDefaultData === 'function' ? mod.getDefaultData() : {};
    }
    return cur;
  }

  function saveModuleData(modName, data) {
    const db = getMasterDB();
    db[modName] = data;
    setMasterDB(db, false);
  }

  function registerModule(modName, handlers) {
    registeredModules[modName] = handlers;
    const data = getModuleData(modName);
    if (handlers && typeof handlers.render === 'function') {
      handlers.render(data);
    }
  }

  function setSyncPill(text, isOk) {
    const el = document.getElementById('driveSyncStatus');
    if (!el) return;
    el.textContent = text;
    el.style.background = isOk ? '#16a34a' : 'rgba(255,255,255,0.18)';
    el.style.color = '#FFFFFF';
  }

  function setupSubpageHeader() {
    const mod = document.body.getAttribute('data-module');
    if (!mod || mod === 'hub') return;
    const actions = document.querySelector('.header-actions');
    if (!actions) return;

    Array.from(actions.querySelectorAll('button')).forEach(btn => {
      const oc = btn.getAttribute('onclick') || '';
      const i18n = btn.getAttribute('data-i18n') || '';
      if (oc.includes('DriveSync.connect') || i18n === 'btn_drive') {
        btn.style.display = 'none';
      }
    });

    if (!document.getElementById('btnGlobalHome')) {
      const btn = document.createElement('button');
      btn.id = 'btnGlobalHome';
      btn.className = 'btn-header btn-sm';
      const updateHomeText = () => {
        btn.textContent = getLang() === 'en' ? '🏠 Home' : '🏠 Trang chủ';
      };
      updateHomeText();
      btn.onclick = () => { window.location.href = `index.html?v=${APP_VERSION}`; };
      actions.insertBefore(btn, actions.firstChild);
      const langBtn = document.getElementById('btnLangToggle');
      if (langBtn) {
        langBtn.addEventListener('click', () => setTimeout(updateHomeText, 30));
      }
    }
  }

  function getSavedAuth() {
    try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch (e) { return null; }
  }

  function saveAuth(token, expiresIn, email) {
    const prev = getSavedAuth() || {};
    const payload = {
      access_token: token,
      expires_at: Date.now() + (Number(expiresIn || 3500) * 1000) - 60000,
      email: email || prev.email || ''
    };
    try { localStorage.setItem(AUTH_KEY, JSON.stringify(payload)); } catch (e) {}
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

  function pickBestFile(files) {
    if (!Array.isArray(files) || files.length === 0) return null;
    return files.slice().sort((a, b) => {
      const szA = Number(a.size || 0);
      const szB = Number(b.size || 0);
      if (szB !== szA) return szB - szA;
      return (b.modifiedTime || '').localeCompare(a.modifiedTime || '');
    })[0];
  }

  async function driveFetch(url, opts = {}) {
    if (!accessToken) throw new Error('NO_TOKEN');
    const headers = Object.assign({ Authorization: `Bearer ${accessToken}` }, opts.headers || {});
    const res = await fetch(url, Object.assign({}, opts, { headers }));
    if (res.status === 401) {
      accessToken = null;
      throw new Error('TOKEN_EXPIRED');
    }
    return res;
  }

  async function ensureSyncFolder() {
    if (folderId) return folderId;
    const q = encodeURIComponent(`name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
    const res = await driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,createdTime)&orderBy=createdTime asc`);
    const data = await res.json();
    if (data.files && data.files.length > 0) {
      folderId = data.files[0].id;
      return folderId;
    }
    const createRes = await driveFetch('https://www.googleapis.com/drive/v3/files', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder'
      })
    });
    const created = await createRes.json();
    folderId = created.id;
    return folderId;
  }

  async function findFileInDrive(fileName, targetFolderId) {
    const q = encodeURIComponent(`name='${fileName}' and trashed=false`);
    const res = await driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,size,modifiedTime,parents)`);
    const data = await res.json();
    const files = data.files || [];
    if (!files.length) return null;

    const inFolder = files.filter(f => Array.isArray(f.parents) && f.parents.includes(targetFolderId));
    const best = pickBestFile(inFolder.length ? inFolder : files);

    if (best && targetFolderId && (!Array.isArray(best.parents) || !best.parents.includes(targetFolderId))) {
      const prevParents = (best.parents || []).join(',');
      await driveFetch(`https://www.googleapis.com/drive/v3/files/${best.id}?addParents=${targetFolderId}&removeParents=${prevParents}`, {
        method: 'PATCH'
      });
    }
    return best;
  }

  async function upsertJsonFile(fileName, jsonObj) {
    const fid = await ensureSyncFolder();
    const existing = await findFileInDrive(fileName, fid);
    const content = JSON.stringify(jsonObj, null, 2);

    if (existing) {
      await driveFetch(`https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=media`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: content
      });
      return existing.id;
    } else {
      const boundary = 'ep_sync_boundary_' + Date.now();
      const metadata = JSON.stringify({
        name: fileName,
        mimeType: 'application/json',
        parents: [fid]
      });
      const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`;
      const res = await driveFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body
      });
      const created = await res.json();
      return created.id;
    }
  }

  async function downloadJsonFile(fileName) {
    const fid = await ensureSyncFolder();
    const existing = await findFileInDrive(fileName, fid);
    if (!existing) return null;
    const res = await driveFetch(`https://www.googleapis.com/drive/v3/files/${existing.id}?alt=media`);
    if (!res.ok) return null;
    return await res.json();
  }

  async function syncMasterNow(silent) {
    if (!accessToken) {
      if (!silent) connect();
      return;
    }
    const auth = getSavedAuth() || {};
    const emailTag = auth.email ? ` (${auth.email})` : '';
    try {
      if (!silent) setSyncPill('☁️ Đang đồng bộ...', true);
      const fid = await ensureSyncFolder();
      const remoteMeta = await findFileInDrive(MASTER_FILE, fid);
      const localDB = getMasterDB();

      if (remoteMeta) {
        masterFileId = remoteMeta.id;
        const remoteRes = await driveFetch(`https://www.googleapis.com/drive/v3/files/${masterFileId}?alt=media`);
        const remoteDB = await remoteRes.json();
        const rTime = Number(remoteDB && remoteDB.lastUpdated || 0);
        const lTime = Number(localDB.lastUpdated || 0);

        if (rTime > lTime) {
          localStorage.setItem(DB_KEY, JSON.stringify(remoteDB));
          Object.keys(registeredModules).forEach(m => {
            if (registeredModules[m] && typeof registeredModules[m].render === 'function') {
              registeredModules[m].render(getModuleData(m));
            }
          });
        } else {
          await upsertJsonFile(MASTER_FILE, localDB);
        }
      } else {
        masterFileId = await upsertJsonFile(MASTER_FILE, localDB);
      }
      setSyncPill(`☁️ Drive: Đã đồng bộ${emailTag}`, true);
    } catch (err) {
      if (err.message === 'TOKEN_EXPIRED') {
        requestToken(true);
      } else {
        setSyncPill('☁️ Drive: Lỗi kết nối', false);
      }
    }
  }

  async function exportToDrive(modName, payloadObj, fallbackDownloadFn) {
    const vi = getLang() === 'vi';
    const fileName = MODULE_BACKUPS[modName] || MASTER_FILE;
    if (!accessToken) {
      const goDrive = confirm(vi
        ? 'Bạn chưa kết nối Google Drive.\n• Bấm [OK] để kết nối Drive và lưu trực tiếp lên thư mục English_Program_Sync.\n• Bấm [Cancel] để tải tệp .json về máy tính.'
        : 'Google Drive not connected.\n• Click [OK] to connect Drive & save to English_Program_Sync folder.\n• Click [Cancel] to download .json locally.');
      if (goDrive) {
        connect(() => exportToDrive(modName, payloadObj, fallbackDownloadFn));
      } else if (typeof fallbackDownloadFn === 'function') {
        fallbackDownloadFn();
      }
      return;
    }
    try {
      setSyncPill('☁️ Đang lưu Backup lên Drive...', true);
      await upsertJsonFile(fileName, payloadObj);
      await syncMasterNow(true);
      alert(vi
        ? `✅ Đã xuất & ghi đè gọn gàng lên Google Drive!\n📁 Thư mục: ${FOLDER_NAME}/${fileName}`
        : `✅ Exported & overwritten cleanly on Google Drive!\n📁 Folder: ${FOLDER_NAME}/${fileName}`);
    } catch (e) {
      alert(vi ? '❌ Lỗi khi lưu lên Google Drive!' : '❌ Failed to save to Google Drive!');
    }
  }

  async function importFromDrive(modName, onLoadedCallback, localFileInputId) {
    const vi = getLang() === 'vi';
    const useDrive = confirm(vi
      ? `Chọn nguồn khôi phục dữ liệu:\n• Bấm [OK]: Khôi phục trực tiếp từ Google Drive (Thư mục ${FOLDER_NAME}).\n• Bấm [Cancel]: Chọn tệp .json từ máy tính.`
      : `Choose restore source:\n• Click [OK]: Restore directly from Google Drive (${FOLDER_NAME} folder).\n• Click [Cancel]: Pick a .json file from computer.`);

    if (!useDrive) {
      const inp = document.getElementById(localFileInputId);
      if (inp) inp.click();
      return;
    }

    if (!accessToken) {
      connect(() => importFromDrive(modName, onLoadedCallback, localFileInputId));
      return;
    }

    try {
      setSyncPill('☁️ Đang tải từ Drive...', true);
      const fileName = MODULE_BACKUPS[modName] || MASTER_FILE;
      let data = await downloadJsonFile(fileName);
      if (!data && modName !== 'hub') {
        const mdb = await downloadJsonFile(MASTER_FILE);
        if (mdb && mdb[modName]) data = mdb[modName];
      }
      const auth = getSavedAuth() || {};
      setSyncPill(`☁️ Drive: Đã đồng bộ${auth.email ? ' (' + auth.email + ')' : ''}`, true);

      if (!data) {
        alert(vi
          ? `⚠️ Chưa tìm thấy bản sao lưu nào trong thư mục ${FOLDER_NAME} trên Google Drive!`
          : `⚠️ No backup found in ${FOLDER_NAME} folder on Google Drive!`);
        return;
      }
      if (typeof onLoadedCallback === 'function') onLoadedCallback(data);
    } catch (e) {
      alert(vi ? '❌ Lỗi khi đọc dữ liệu từ Google Drive!' : '❌ Error reading from Google Drive!');
    }
  }

  function wireCloudExportImport() {
    const mod = document.body.getAttribute('data-module') || 'hub';
    const actions = document.querySelector('.header-actions');
    if (!actions) return;

    const buttons = Array.from(actions.querySelectorAll('button'));
    buttons.forEach(btn => {
      const txt = (btn.textContent || '').toLowerCase();
      if (txt.includes('export')) {
        const origOnclick = btn.onclick;
        btn.onclick = function (e) {
          if (mod === 'hub') {
            exportToDrive('hub', getMasterDB(), () => { if (origOnclick) origOnclick.call(btn, e); });
          } else {
            const payload = Object.assign({ version: 'V' + APP_VERSION, exportedAt: formatDateVN() }, getModuleData(mod));
            exportToDrive(mod, payload, () => { if (origOnclick) origOnclick.call(btn, e); });
          }
        };
      } else if (txt.includes('import')) {
        const fileInp = document.getElementById('importFile') || document.getElementById('masterImportFile');
        const fileInpId = fileInp ? fileInp.id : '';
        btn.onclick = function () {
          importFromDrive(mod, (loaded) => {
            if (mod === 'hub') {
              const target = (loaded && (loaded.step || loaded.review || loaded.vocab)) ? loaded : null;
              if (!target) return alert('❌ Dữ liệu Master DB không hợp lệ!');
              setMasterDB(target, false);
              alert('✅ Đã khôi phục toàn bộ Master DB từ Google Drive!');
              window.location.reload();
            } else {
              saveModuleData(mod, loaded);
              if (registeredModules[mod] && typeof registeredModules[mod].render === 'function') {
                registeredModules[mod].render(getModuleData(mod));
              }
              alert(getLang() === 'vi' ? '✅ Đã khôi phục dữ liệu từ Google Drive!' : '✅ Restored data from Google Drive!');
            }
          }, fileInpId);
        };
      }
    });
  }

  function requestToken(silent, afterConnectCb) {
    if (!tokenClient) return;
    const auth = getSavedAuth() || {};
    tokenClient.callback = async (resp) => {
      if (resp && resp.access_token) {
        accessToken = resp.access_token;
        const email = auth.email || await fetchUserEmail(accessToken);
        saveAuth(accessToken, resp.expires_in, email);
        await syncMasterNow(true);
        if (typeof afterConnectCb === 'function') afterConnectCb();
      }
    };
    const reqOpts = silent ? { prompt: '' } : { prompt: 'consent' };
    if (auth.email) reqOpts.login_hint = auth.email;
    tokenClient.requestAccessToken(reqOpts);
  }

  function connect(afterConnectCb) {
    if (accessToken && !afterConnectCb) {
      syncMasterNow(false);
      return;
    }
    requestToken(false, afterConnectCb);
  }

  function initGSI() {
    if (!window.google || !google.accounts || !google.accounts.oauth2) return;
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPES,
      callback: () => {}
    });
    const saved = getSavedAuth();
    if (saved && saved.access_token && saved.expires_at > Date.now()) {
      accessToken = saved.access_token;
      syncMasterNow(true);
    } else if (saved && saved.email) {
      requestToken(true);
    }
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function boot() {
    setupSubpageHeader();
    const mod = document.body.getAttribute('data-module');
    const modFiles = {
      step: ['step-core.js', 'step-main.js', 'step-extra.js'],
      review: ['review-app.js'],
      vocab: ['vocab-core.js', 'vocab-ui.js']
    };

    if (mod && modFiles[mod]) {
      for (const f of modFiles[mod]) {
        await loadScript(`${f}?v=${APP_VERSION}`);
      }
    }

    wireCloudExportImport();

    try {
      await loadScript('https://accounts.google.com/gsi/client');
      initGSI();
    } catch (e) {
      setSyncPill('☁️ Drive: Offline', false);
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        const saved = getSavedAuth();
        if (saved && saved.expires_at <= Date.now() && saved.email) {
          requestToken(true);
        } else if (accessToken) {
          syncMasterNow(true);
        }
      }
    });
  }

  window.EP = {
    APP_VERSION,
    formatDateVN,
    getMasterDB,
    setMasterDB,
    getModuleData,
    saveModuleData,
    registerModule
  };

  window.DriveSync = {
    connect,
    syncNow: () => syncMasterNow(false),
    exportToDrive,
    importFromDrive
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
