/* ==========================================================================
   ENGLISH PROGRAM V5.1 - ORCHESTRATOR, STRICT CALENDAR VALIDATOR,
   BILINGUAL ENGINE (VI / EN), WORKSPACE COLLAPSE MANAGER & GOOGLE DRIVE SYNC
   - App Version: V5.1 (Anti-Cache dynamic script loader)
   - Strict Real-Calendar Date Validation (DD/MM/YYYY, leap year, days/month)
   - Global Workspace Focus Control: Collapsible state saved per card ID
   - Full Bilingual Dictionary & Auto DOM Translator (VI <-> EN)
   - Google Drive Sync in dedicated folder 'English_Program_Sync'
   ========================================================================== */

(function () {
  'use strict';

  const APP_VERSION = '5.1';
  const DB_KEY = 'english_program_master_db_v5';
  const LEGACY_KEYS = [
    'english_program_master_db_v4',
    'english_program_master_db_v1',
    'english_step_tracker_v2',
    'english_review_tracker_v1',
    'oxford_95_5_vocab_db_v2'
  ];

  const DRIVE_CLIENT_ID_KEY = 'ep_gdrive_client_id';
  const DRIVE_TOKEN_KEY = 'ep_gdrive_access_token';
  const DRIVE_TOKEN_EXP_KEY = 'ep_gdrive_token_exp';
  const DRIVE_EMAIL_KEY = 'ep_gdrive_login_hint';
  const DRIVE_FOLDER_NAME = 'English_Program_Sync';
  const DRIVE_FILE_NAME = 'English_Program_Master_DB.json';
  const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

  /* ========================================================================
     1. STRICT REAL-CALENDAR DATE ENGINE (DD/MM/YYYY <-> YYYY-MM-DD)
     ======================================================================== */
  function isLeapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  }

  function daysInMonth(month, year) {
    if (month < 1 || month > 12) return 0;
    const days = [0, 31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return days[month];
  }

  function isValidCalendarYMD(year, month, day) {
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
    if (year < 1900 || year > 2200) return false;
    if (month < 1 || month > 12) return false;
    const maxD = daysInMonth(month, year);
    return day >= 1 && day <= maxD;
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseLocalISO(isoStr) {
    if (!isoStr || typeof isoStr !== 'string') return null;
    const m = isoStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (!isValidCalendarYMD(y, mo, d)) return null;
    return new Date(y, mo - 1, d, 0, 0, 0, 0);
  }

  function toLocalISO(dateObj) {
    if (!(dateObj instanceof Date) || isNaN(dateObj.getTime())) return todayISO();
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatVNDate(isoStr) {
    const dt = parseLocalISO(isoStr);
    if (!dt) return '--/--/----';
    const d = String(dt.getDate()).padStart(2, '0');
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const y = dt.getFullYear();
    return `${d}/${m}/${y}`;
  }

  function parseVNDateToISO(vnStr) {
    if (!vnStr || typeof vnStr !== 'string') return null;
    const clean = vnStr.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      return parseLocalISO(clean) ? clean : null;
    }
    const m = clean.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return null;
    const day = Number(m[1]);
    const month = Number(m[2]);
    const year = Number(m[3]);
    if (!isValidCalendarYMD(year, month, day)) return null;
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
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

  function formatVNDateInputMask(inputEl) {
    let digits = inputEl.value.replace(/\D/g, '').slice(0, 8);
    if (digits.length >= 5) {
      inputEl.value = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    } else if (digits.length >= 3) {
      inputEl.value = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    } else {
      inputEl.value = digits;
    }
    if (digits.length === 8) {
      const ok = Boolean(parseVNDateToISO(inputEl.value));
      inputEl.classList.toggle('input-invalid', !ok);
    } else {
      inputEl.classList.remove('input-invalid');
    }
  }

  /* ========================================================================
     2. FULL BILINGUAL ENGINE (VI <-> EN) ACROSS ALL PAGES & DYNAMIC CONTENT
     ======================================================================== */
  const EN_PHRASES = [
    ['HỆ THỐNG HỌC TIẾNG ANH', 'ENGLISH LEARNING HUB'],
    ['TRUNG TÂM ĐIỀU KHIỂN HỌC TIẾNG ANH', 'ENGLISH PROGRAM COMMAND CENTER'],
    ['Tổng quan hành trình', 'Journey Overview'],
    ['Tổng giờ thực học', 'Total Net Study Hours'],
    ['Bài cần ôn hôm nay', 'Due Reviews Today'],
    ['Kho từ vựng đã nắm', 'Known Vocabulary Bank'],
    ['Độ phủ từ vựng 95/5', '95/5 Vocabulary Readiness'],
    ['Độ phủ 95/5 gần nhất', 'Latest 95/5 Readiness'],
    ['Chưa kết nối', 'Not Connected'],
    ['Đã kết nối', 'Connected'],
    ['Hướng dẫn sử dụng', 'User Guide'],
    ['Làm trắng dữ liệu', 'Reset to Blank'],
    ['Hoàn tác', 'Undo'],
    ['Thu gọn', 'Collapse'],
    ['Mở rộng', 'Expand'],
    ['Lưu kho', 'Save to Bank'],
    ['Phân tích 95/5', 'Analyze 95/5'],
    ['Xóa văn bản', 'Clear Text'],
    ['Nạp tệp', 'Load File'],
    ['Đã nắm', 'Known'],
    ['Bỏ qua', 'Ignored'],
    ['Chưa biết', 'Unknown'],
    ['Từ cốt lõi', 'Core Words'],
    ['Sao chép danh sách từ mới', 'Copy Unknown Words'],
    ['Lịch Học Tuần & Slot', 'Weekly Schedule & Slots'],
    ['Giáo Trình, Giai Đoạn & Tiến Độ', 'Courses, Stages & Progress'],
    ['Timeline Mốc Vàng, Heatmap & Thi 200h', 'Milestones Timeline, Heatmap & 200h Exams'],
    ['Cài Đặt Slot, Nhóm Cha–Con & Ngày Nghỉ', 'Settings: Slots, Groups & Rest Day'],
    ['Tuần trước', 'Prev Week'],
    ['Tuần sau', 'Next Week'],
    ['Tuần hiện tại', 'Current Week'],
    ['Ngày Học ⇄ Ngày Nghỉ', 'Study ⇄ Rest Day'],
    ['Ngày Nghỉ ⇄ Ngày Học', 'Rest ⇄ Study Day'],
    ['Ngày Nghỉ', 'Rest Day'],
    ['Ngày Học', 'Study Day'],
    ['Danh Sách Slot Hàng Ngày', 'Daily Slots List'],
    ['Thêm Slot mới', 'Add New Slot'],
    ['Thêm giai đoạn', 'Add Stage'],
    ['Thêm bộ giáo trình', 'Add Course'],
    ['Đã chinh phục', 'Conquered'],
    ['Kế Hoạch Ôn Tập Chủ Động', 'Active Review Plan'],
    ['Thêm bài ôn tập mới', 'Add New Review Lesson'],
    ['Danh Sách Bài Ôn Tập', 'Review Lessons List'],
    ['Bộ Cha', 'Parent Group'],
    ['Bộ Con', 'Child Deck'],
    ['Cần ôn hôm nay', 'Due Today'],
    ['Quá hạn', 'Overdue'],
    ['Xác nhận', 'Confirm'],
    ['Hủy', 'Cancel']
  ];

  function getLang() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.uiLang) return parsed.uiLang;
      }
    } catch (_) {}
    return 'vi';
  }

  function setLang(lang) {
    const db = getMasterDB();
    db.uiLang = lang === 'en' ? 'en' : 'vi';
    saveMasterDB(db, true);
    applyLanguageToDOM();
    window.dispatchEvent(new CustomEvent('ep-lang-changed', { detail: { lang: db.uiLang } }));
  }

  function tr(viText, enText) {
    if (getLang() === 'en') {
      if (enText) return enText;
      let out = viText;
      EN_PHRASES.forEach(([vi, en]) => {
        if (out.includes(vi)) out = out.split(vi).join(en);
      });
      return out;
    }
    return viText;
  }

  function applyLanguageToDOM() {
    const lang = getLang();
    const btnLang = document.getElementById('btn-toggle-lang');
    if (btnLang) {
      btnLang.textContent = lang === 'en' ? '🌐 Tiếng Việt' : '🌐 English';
    }

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const parentTag = node.parentElement && node.parentElement.tagName;
      if (!parentTag || ['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT'].includes(parentTag)) continue;
      if (!node._viOriginal) node._viOriginal = node.nodeValue;

      if (lang === 'en') {
        let translated = node._viOriginal;
        EN_PHRASES.forEach(([vi, en]) => {
          if (translated.includes(vi)) translated = translated.split(vi).join(en);
        });
        node.nodeValue = translated;
      } else {
        node.nodeValue = node._viOriginal;
      }
    }
  }

  /* ========================================================================
     3. GLOBAL WORKSPACE FOCUS CONTROL (COLLAPSIBLE CARDS ON ALL PAGES)
     ======================================================================== */
  function initCollapsibleCards() {
    const db = getMasterDB();
    if (!db.collapsedCards || typeof db.collapsedCards !== 'object') {
      db.collapsedCards = {};
    }

    const pagePrefix = document.body.getAttribute('data-module-page') || location.pathname.split('/').pop() || 'page';
    const cards = document.querySelectorAll('.card');

    cards.forEach((card, idx) => {
      if (card.getAttribute('data-collapsible-ready') === '1') return;
      const header = card.querySelector('.card-header');
      if (!header) return;

      card.setAttribute('data-collapsible-ready', '1');
      const cardId = card.id || `${pagePrefix}_card_${idx}`;
      card.id = cardId;

      // Wrap everything after .card-header inside .card-body
      const bodyWrap = document.createElement('div');
      bodyWrap.className = 'card-body';
      const children = Array.from(card.children).filter((el) => el !== header);
      children.forEach((el) => bodyWrap.appendChild(el));
      card.appendChild(bodyWrap);

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'btn-collapse-card';
      toggleBtn.title = 'Ẩn / Hiện nội dung khối này';

      const applyState = (isCollapsed) => {
        card.classList.toggle('card-collapsed', isCollapsed);
        toggleBtn.textContent = isCollapsed ? '👁️ Mở rộng' : '🙈 Thu gọn';
        if (getLang() === 'en') applyLanguageToDOM();
      };

      applyState(Boolean(db.collapsedCards[cardId]));

      toggleBtn.onclick = () => {
        const curDb = getMasterDB();
        if (!curDb.collapsedCards) curDb.collapsedCards = {};
        const nextState = !card.classList.contains('card-collapsed');
        curDb.collapsedCards[cardId] = nextState;
        saveMasterDB(curDb, true);
        applyState(nextState);
      };

      header.appendChild(toggleBtn);
    });
  }

  /* ========================================================================
     4. MASTER DATABASE & AUTO-MIGRATION
     ======================================================================== */
  function createBlankMasterDB() {
    return {
      schemaVersion: APP_VERSION,
      updatedAt: new Date().toISOString(),
      uiLang: 'vi',
      collapsedCards: {},
      review: {
        parentGroups: ['Effortless English', 'Coach Chad', 'Pronunciation'],
        decks: [],
        activeDeckFilter: [],
        planSettings: {
          maxDecksPerDay: 3,
          maxLessonsPerDeck: 2,
          targetRoundsPerLesson: 5
        },
        lastSelectedDeckId: '',
        items: []
      },
      vocab: {
        knownWords: [],
        ignoredWords: [],
        coreWords: []
      },
      step: null
    };
  }

  function migrateLegacyIfNeeded(db) {
    let migrated = false;
    LEGACY_KEYS.forEach((oldKey) => {
      try {
        const raw = localStorage.getItem(oldKey);
        if (!raw) return;
        const oldData = JSON.parse(raw);
        if (!oldData || typeof oldData !== 'object') return;

        if (oldData.review && Array.isArray(oldData.review.items) && !db.review.items.length) {
          db.review.items = oldData.review.items;
          if (Array.isArray(oldData.review.decks)) db.review.decks = oldData.review.decks;
          migrated = true;
        }
        if (oldData.vocab && Array.isArray(oldData.vocab.knownWords) && !db.vocab.knownWords.length) {
          db.vocab.knownWords = oldData.vocab.knownWords;
          db.vocab.ignoredWords = oldData.vocab.ignoredWords || [];
          db.vocab.coreWords = oldData.vocab.coreWords || [];
          migrated = true;
        }
        if (oldData.step && !db.step) {
          db.step = oldData.step;
          migrated = true;
        }
      } catch (_) {}
    });
    return migrated;
  }

  function getMasterDB() {
    let db = null;
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) db = JSON.parse(raw);
    } catch (_) {}

    if (!db || typeof db !== 'object') {
      db = createBlankMasterDB();
      migrateLegacyIfNeeded(db);
      saveMasterDB(db, true);
    }
    if (!db.uiLang) db.uiLang = 'vi';
    if (!db.collapsedCards) db.collapsedCards = {};
    if (!db.review) db.review = createBlankMasterDB().review;
    if (!db.vocab) db.vocab = createBlankMasterDB().vocab;
    return db;
  }

  function saveMasterDB(db, silent) {
    db.schemaVersion = APP_VERSION;
    db.updatedAt = new Date().toISOString();
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    if (!silent) {
      window.dispatchEvent(new CustomEvent('ep-db-updated'));
      scheduleAutoDriveUpload();
    }
  }

  /* ========================================================================
     5. TOAST & CONFIRMATION MODAL
     ======================================================================== */
  function showToast(msg) {
    let toast = document.getElementById('ep-global-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'ep-global-toast';
      toast.className = 'toast-banner';
      document.body.appendChild(toast);
    }
    toast.textContent = tr(msg);
    toast.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  function confirmAction(title, htmlBody, onConfirm, isDanger) {
    let modal = document.getElementById('ep-global-confirm-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ep-global-confirm-modal';
      modal.className = 'modal-backdrop';
      modal.innerHTML = `
        <div class="modal-box" style="max-width:480px;">
          <div class="modal-header">
            <h3 class="modal-title" id="ep-cfm-title"></h3>
            <button type="button" class="btn btn-subtle btn-xs" id="ep-cfm-close">✖</button>
          </div>
          <div id="ep-cfm-body" style="font-size:0.9rem;line-height:1.55;"></div>
          <div class="modal-footer">
            <button type="button" class="btn btn-subtle" id="ep-cfm-cancel">Hủy</button>
            <button type="button" class="btn" id="ep-cfm-ok">Xác nhận</button>
          </div>
        </div>`;
      document.body.appendChild(modal);
    }

    document.getElementById('ep-cfm-title').textContent = title;
    document.getElementById('ep-cfm-body').innerHTML = htmlBody;
    const okBtn = document.getElementById('ep-cfm-ok');
    okBtn.className = isDanger ? 'btn btn-danger' : 'btn';

    const close = () => modal.classList.remove('open');
    document.getElementById('ep-cfm-close').onclick = close;
    document.getElementById('ep-cfm-cancel').onclick = close;
    okBtn.onclick = () => {
      close();
      if (typeof onConfirm === 'function') onConfirm();
    };

    modal.classList.add('open');
    if (getLang() === 'en') applyLanguageToDOM();
  }

  /* ========================================================================
     6. GOOGLE DRIVE SYNC (DEDICATED FOLDER 'English_Program_Sync')
     ======================================================================== */
  let uploadTimer = null;

  function getSavedToken() {
    const tok = localStorage.getItem(DRIVE_TOKEN_KEY);
    const exp = Number(localStorage.getItem(DRIVE_TOKEN_EXP_KEY) || 0);
    if (tok && exp > Date.now() + 30000) return tok;
    return null;
  }

  function updateDrivePill(text) {
    const pill = document.getElementById('drive-status-pill');
    if (pill) pill.textContent = text;
  }

  async function driveFetch(url, options, token) {
    const res = await fetch(url, Object.assign({}, options, {
      headers: Object.assign({ Authorization: `Bearer ${token}` }, (options && options.headers) || {})
    }));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  }

  async function ensureSyncFolder(token) {
    const q = encodeURIComponent(`name='${DRIVE_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
    const res = await driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`, {}, token);
    const data = await res.json();
    if (data.files && data.files.length) return data.files[0].id;

    const createRes = await driveFetch('https://www.googleapis.com/drive/v3/files', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: DRIVE_FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' })
    }, token);
    const created = await createRes.json();
    return created.id;
  }

  async function uploadMasterDBToDrive(silent) {
    const token = getSavedToken();
    if (!token) return;
    try {
      updateDrivePill('☁️ Drive: Đang đồng bộ...');
      const folderId = await ensureSyncFolder(token);
      const q = encodeURIComponent(`name='${DRIVE_FILE_NAME}' and '${folderId}' in parents and trashed=false`);
      const listRes = await driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)`, {}, token);
      const listData = await listRes.json();
      const payload = JSON.stringify(getMasterDB(), null, 2);

      if (listData.files && listData.files.length) {
        const fileId = listData.files[0].id;
        await driveFetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: payload
        }, token);
      } else {
        const boundary = 'ep_sync_boundary_' + Date.now();
        const meta = JSON.stringify({ name: DRIVE_FILE_NAME, parents: [folderId] });
        const multipartBody =
          `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
          `--${boundary}\r\nContent-Type: application/json\r\n\r\n${payload}\r\n--${boundary}--`;
        await driveFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
          method: 'POST',
          headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
          body: multipartBody
        }, token);
      }

      const email = localStorage.getItem(DRIVE_EMAIL_KEY) || '';
      updateDrivePill(`☁️ Drive: Đã đồng bộ${email ? ' (' + email + ')' : ''}`);
      if (!silent) showToast('☁️ Đã đồng bộ Master DB lên Google Drive!');
    } catch (err) {
      updateDrivePill('☁️ Drive: Lỗi đồng bộ');
      if (!silent) showToast(`⚠️ Lỗi Google Drive: ${err.message}`);
    }
  }

  async function downloadMasterDBFromDrive(isManual) {
    const token = getSavedToken();
    if (!token) return;
    try {
      const folderId = await ensureSyncFolder(token);
      const q = encodeURIComponent(`name='${DRIVE_FILE_NAME}' and '${folderId}' in parents and trashed=false`);
      const listRes = await driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,modifiedTime)`, {}, token);
      const listData = await listRes.json();
      if (!listData.files || !listData.files.length) {
        if (isManual) showToast('☁️ Chưa có bản sao lưu trên Google Drive.');
        return;
      }
      const fileId = listData.files[0].id;
      const dlRes = await driveFetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {}, token);
      const cloudDB = await dlRes.json();
      if (cloudDB && typeof cloudDB === 'object') {
        saveMasterDB(cloudDB, true);
        window.dispatchEvent(new CustomEvent('ep-db-updated'));
        if (isManual) showToast('☁️ Đã tải dữ liệu từ Google Drive về máy!');
      }
    } catch (err) {
      if (isManual) showToast(`⚠️ Không thể tải từ Drive: ${err.message}`);
    }
  }

  function scheduleAutoDriveUpload() {
    if (!getSavedToken()) return;
    clearTimeout(uploadTimer);
    uploadTimer = setTimeout(() => uploadMasterDBToDrive(true), 2000);
  }

  function connectGoogleDrive(forceConsent) {
    const clientId = (localStorage.getItem(DRIVE_CLIENT_ID_KEY) || '').trim();
    if (!clientId) {
      const entered = prompt('Nhập Google OAuth Client ID của bạn để bật đồng bộ Google Drive 1 chạm:', '');
      if (!entered || !entered.trim()) return;
      localStorage.setItem(DRIVE_CLIENT_ID_KEY, entered.trim());
    }
    const finalClientId = localStorage.getItem(DRIVE_CLIENT_ID_KEY);
    if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) {
      showToast('⚠️ Thư viện Google Identity chưa sẵn sàng, hãy kiểm tra kết nối mạng.');
      return;
    }
    const loginHint = localStorage.getItem(DRIVE_EMAIL_KEY) || undefined;
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: finalClientId,
      scope: DRIVE_SCOPE,
      hint: loginHint,
      prompt: forceConsent ? 'consent' : '',
      callback: async (resp) => {
        if (resp && resp.access_token) {
          localStorage.setItem(DRIVE_TOKEN_KEY, resp.access_token);
          localStorage.setItem(DRIVE_TOKEN_EXP_KEY, String(Date.now() + (Number(resp.expires_in || 3500) * 1000)));
          try {
            const uRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: `Bearer ${resp.access_token}` }
            });
            if (uRes.ok) {
              const u = await uRes.json();
              if (u.email) localStorage.setItem(DRIVE_EMAIL_KEY, u.email);
            }
          } catch (_) {}
          updateDrivePill(`☁️ Drive: Đã kết nối (${localStorage.getItem(DRIVE_EMAIL_KEY) || 'OK'})`);
          await downloadMasterDBFromDrive(false);
          await uploadMasterDBToDrive(true);
        }
      }
    });
    tokenClient.requestAccessToken();
  }

  /* ========================================================================
     7. JSON EXPORT / IMPORT & DYNAMIC MODULE LOADER
     ======================================================================== */
  function exportMasterJSON() {
    const blob = new Blob([JSON.stringify(getMasterDB(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `English_Program_Master_DB_${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('📥 Đã xuất tệp sao lưu English_Program_Master_DB.json!');
  }

  function importMasterJSON(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || typeof parsed !== 'object') throw new Error('Tệp JSON không hợp lệ.');
        saveMasterDB(parsed, false);
        showToast('📤 Đã khôi phục dữ liệu từ tệp JSON!');
        setTimeout(() => location.reload(), 450);
      } catch (err) {
        showToast(`⚠️ Lỗi đọc tệp JSON: ${err.message}`);
      }
    };
    reader.readAsText(file);
  }

  function injectHeaderControls() {
    const actionsEl = document.querySelector('.header-actions');
    if (!actionsEl) return;

    // Bilingual VI <-> EN toggle button on every single page
    if (!document.getElementById('btn-toggle-lang')) {
      const btnLang = document.createElement('button');
      btnLang.type = 'button';
      btnLang.id = 'btn-toggle-lang';
      btnLang.className = 'btn btn-header btn-sm';
      btnLang.textContent = getLang() === 'en' ? '🌐 Tiếng Việt' : '🌐 English';
      btnLang.onclick = () => setLang(getLang() === 'en' ? 'vi' : 'en');
      actionsEl.prepend(btnLang);
    }

    const tok = getSavedToken();
    const email = localStorage.getItem(DRIVE_EMAIL_KEY) || '';
    if (tok) {
      updateDrivePill(`☁️ Drive: Sẵn sàng${email ? ' (' + email + ')' : ''}`);
    }
  }

  function loadModuleScripts() {
    const scriptTag = document.querySelector('script[data-module]');
    const mod = scriptTag ? scriptTag.getAttribute('data-module') : '';

    const moduleMap = {
      review: ['review-app.js'],
      vocab: ['vocab-core.js', 'vocab-ui.js'],
      step: ['step-core.js', 'step-main.js', 'step-extra.js']
    };

    const files = moduleMap[mod] || [];
    files.reduce((prevPromise, src) => {
      return prevPromise.then(() => new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = `${src}?v=${APP_VERSION}`;
        s.onload = () => {
          initCollapsibleCards();
          applyLanguageToDOM();
          resolve();
        };
        s.onerror = resolve;
        document.body.appendChild(s);
      }));
    }, Promise.resolve());
  }

  window.EP_Core = {
    APP_VERSION,
    todayISO,
    parseLocalISO,
    toLocalISO,
    formatVNDate,
    parseVNDateToISO,
    addDaysISO,
    diffDaysISO,
    formatVNDateInputMask,
    isValidCalendarYMD,
    getLang,
    setLang,
    tr,
    applyLanguageToDOM,
    initCollapsibleCards,
    getMasterDB,
    saveMasterDB,
    createBlankMasterDB,
    showToast,
    confirmAction,
    connectGoogleDrive,
    uploadMasterDBToDrive,
    downloadMasterDBFromDrive,
    exportMasterJSON,
    importMasterJSON
  };

  function boot() {
    injectHeaderControls();
    initCollapsibleCards();
    applyLanguageToDOM();
    loadModuleScripts();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
