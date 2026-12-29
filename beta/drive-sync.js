// English Program — Nhac truong Master DB (BETA Mirror V6.1, tuong thich ep_master_db_v50)
(function () {
  window.EP = window.EP || {};
  EP.VERSION = "V6.1-BETA-MIRROR";
  EP.DB_KEY = "ep_master_db_v50";
  EP.DB_FILE = "English_Program_Master_DB.json";
  EP.LANG = localStorage.getItem("ep_lang") || "vi";

  EP.COLORS_10 = [
    "#002D62", "#0F766E", "#B45309", "#4338CA", "#047857",
    "#1D4ED8", "#7C2D12", "#9333EA", "#BE123C", "#334155"
  ];

  EP.todayVN = function (d) {
    const dt = d ? new Date(d) : new Date();
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Saigon", day: "2-digit", month: "2-digit", year: "numeric"
    }).formatToParts(dt);
    const g = (t) => (parts.find(p => p.type === t) || {}).value || "";
    return `${g("day")}/${g("month")}/${g("year")}`;
  };

  EP.nowVNFull = function () {
    return `${EP.todayVN()} lúc ${new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Saigon", hour: "2-digit", minute: "2-digit"
    }).format(new Date())}`;
  };

  EP.defaultSlots = function () {
    return [
      { id: 1, where: "Morning", name: "Slot 1", color: "#002D62", course: "Pronunciation", enabled: true },
      { id: 2, where: "Morning", name: "Slot 2", color: "#0F766E", course: "Coach Chad", enabled: true },
      { id: 3, where: "Morning", name: "Slot 3", color: "#B45309", course: "Effortless English", enabled: true },
      { id: 4, where: "To Office", name: "Slot 4", color: "#B45309", course: "Effortless English", enabled: true },
      { id: 5, where: "Back Home", name: "Slot 5", color: "#B45309", course: "Effortless English", enabled: true },
      { id: 6, where: "Evening", name: "Slot 6", color: "#4338CA", course: "Bookworm", enabled: true },
      { id: 7, where: "Evening", name: "Slot 7", color: "#0F766E", course: "Coach Chad", enabled: true },
      { id: 8, where: "Evening", name: "Slot 8", color: "#B45309", course: "Effortless English", enabled: true },
      { id: 9, where: "Evening", name: "Slot 9", color: "#B45309", course: "Effortless English", enabled: true }
    ];
  };

  EP.defaultGroups = function () {
    return [
      {
        id: "effortless-english", name: "Effortless English", color: "#002D62",
        stages: [
          { id: "ee-1", title: "GIAI ĐOẠN 1 • Original • Chặng 1", collapsed: false, lessons: [
            { id: "l1", title: "#1 Starving Bug", done: true, note: "" },
            { id: "l2", title: "#2 Evil English Teacher", done: true, note: "" },
            { id: "l3", title: "#3 Baseball Pig", done: true, note: "" }
          ]},
          { id: "ee-2", title: "GIAI ĐOẠN 2 • Flow • Chặng 1", collapsed: false, lessons: [
            { id: "l4", title: "#4 Fat Man", done: false, note: "" },
            { id: "l5", title: "#5 Green Tea Lessons", done: false, note: "" }
          ]}
        ]
      },
      {
        id: "pronunciation", name: "Pronunciation", color: "#0F766E",
        stages: [
          { id: "pr-1", title: "GIAI ĐOẠN 1 • Workshop • Chặng 1", collapsed: false, lessons: [
            { id: "p1", title: "Vowels /i:/ vs /ɪ/", done: false, note: "" }
          ]}
        ]
      },
      {
        id: "coach-chad", name: "Coach Chad", color: "#B45309",
        stages: [
          { id: "cc-1", title: "GIAI ĐOẠN 1 • Shadowing • Chặng 1", collapsed: false, lessons: [
            { id: "c1", title: "Episode 01", done: false, note: "" }
          ]}
        ]
      },
      {
        id: "bookworm", name: "Bookworm", color: "#4338CA",
        stages: [
          { id: "bw-1", title: "GIAI ĐOẠN 1 • Stage 1 • Chặng 1", collapsed: false, lessons: [
            { id: "b1", title: "Starter Reader 1", done: false, note: "" }
          ]}
        ]
      }
    ];
  };

  EP.defaultDB = function () {
    return {
      version: EP.VERSION,
      updatedAt: EP.nowVNFull(),
      config: { week1Start: "19/10/2026", slotMinutes: 25, weeklyGoalHours: 15, examMilestoneHours: 200 },
      slots: EP.defaultSlots(),
      grid: {
        "28/12/2026": { 1: "Bad", 2: "Good", 3: "Good", 4: "Good", 5: "Good", 6: "Bad", 7: "Bad", 8: "Bad", 9: "Bad" },
        "29/12/2026": { 2: "Good", 3: "Good", 4: "Good", 8: "Good" }
      },
      groups: EP.defaultGroups(),
      exams: [],
      reviews: [
        { id: "r1", word: "consistent", meaning: "kiên trì, nhất quán", due: EP.todayVN(), reps: 0, interval: 1, ease: 2.5 },
        { id: "r2", word: "comprehend", meaning: "hiểu thấu đáo", due: EP.todayVN(), reps: 0, interval: 1, ease: 2.5 }
      ],
      vocabStats: { known: 508, skipped: 52, history: [] }
    };
  };

  EP.loadDB = function () {
    try {
      const raw = localStorage.getItem(EP.DB_KEY);
      if (!raw) {
        const d = EP.defaultDB();
        localStorage.setItem(EP.DB_KEY, JSON.stringify(d));
        return d;
      }
      const db = JSON.parse(raw);
      const base = EP.defaultDB();
      if (!db.config) db.config = base.config;
      if (!Array.isArray(db.slots) || !db.slots.length) db.slots = base.slots;
      if (!db.grid) db.grid = base.grid;
      if (!Array.isArray(db.groups) || !db.groups.length) db.groups = base.groups;
      if (!Array.isArray(db.exams)) db.exams = [];
      if (!Array.isArray(db.reviews)) db.reviews = base.reviews;
      if (!db.vocabStats) db.vocabStats = base.vocabStats;
      return db;
    } catch (e) {
      return EP.defaultDB();
    }
  };

  EP.saveDB = function (db) {
    db.updatedAt = EP.nowVNFull();
    localStorage.setItem(EP.DB_KEY, JSON.stringify(db));
    const el = document.getElementById("ep-sync-pill");
    if (el) el.textContent = "Drive: Đã lưu cục bộ • " + EP.todayVN();
  };

  EP.exportJSON = function () {
    const blob = new Blob([JSON.stringify(EP.loadDB(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = EP.DB_FILE;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  EP.importJSON = function (file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        EP.saveDB(data);
        alert("Import Master DB thành công!");
        location.reload();
      } catch (err) {
        alert("Lỗi JSON: " + err.message);
      }
    };
    reader.readAsText(file);
  };

  EP.snapshotDrive = function () {
    const db = EP.loadDB();
    localStorage.setItem("ep_drive_snapshot_v50", JSON.stringify({ savedAt: EP.nowVNFull(), db }));
    alert("Đã tạo bản sao lưu Snapshot (" + EP.nowVNFull() + ")!");
  };

  EP.restoreDrive = function () {
    const raw = localStorage.getItem("ep_drive_snapshot_v50");
    if (!raw) { alert("Chưa có bản Snapshot nào trên trình duyệt này."); return; }
    if (!confirm("Khôi phục dữ liệu từ bản Snapshot gần nhất?")) return;
    const snap = JSON.parse(raw);
    EP.saveDB(snap.db);
    alert("Đã khôi phục từ Snapshot: " + snap.savedAt);
    location.reload();
  };

  EP.resetDB = function () {
    if (!confirm("BƯỚC 1/2: Bạn có chắc muốn LÀM TRẮNG toàn bộ dữ liệu Master DB?")) return;
    if (!confirm("BƯỚC 2/2: Xác nhận xóa vĩnh viễn dữ liệu hiện tại và nạp lại mặc định?")) return;
    localStorage.removeItem(EP.DB_KEY);
    EP.loadDB();
    location.reload();
  };

  EP.toggleLang = function () {
    EP.LANG = EP.LANG === "vi" ? "en" : "vi";
    localStorage.setItem("ep_lang", EP.LANG);
    alert(EP.LANG === "en" ? "Switched to English labels (Beta)" : "Đã chuyển về Tiếng Việt");
  };

  EP.openModal = function (title, html) {
    let m = document.getElementById("ep-modal");
    if (!m) {
      m = document.createElement("div");
      m.id = "ep-modal";
      m.className = "modal-bg";
      m.innerHTML = `<div class="modal-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><h3 id="ep-m-title" style="color:#002D62;margin:0;"></h3><button class="btn btn-sm" onclick="EP.closeModal()">✖</button></div><div id="ep-m-body"></div></div>`;
      m.addEventListener("click", (e) => { if (e.target === m) EP.closeModal(); });
      document.body.appendChild(m);
    }
    document.getElementById("ep-m-title").textContent = title;
    document.getElementById("ep-m-body").innerHTML = html;
    m.classList.add("open");
  };

  EP.closeModal = function () {
    const m = document.getElementById("ep-modal");
    if (m) m.classList.remove("open");
  };

  EP.showGuide = function (page) {
    EP.openModal("📖 Hướng dẫn sử dụng (" + page + ")",
      `<p>Bản <b>/beta</b> được đồng bộ cấu trúc giống bản chính thức (dùng chung khóa <code>${EP.DB_KEY}</code>).</p>
       <p style="margin-top:8px;color:#64748B;">Sau khi test nâng cấp ổn thỏa trên /beta, bạn chỉ cần chuyển phần nâng cấp sang bản chính thức.</p>`);
  };

  EP.showUpgrade = function (page) {
    const opts = [
      "Đồng bộ Google Drive OAuth2 tự động",
      "Thêm biểu đồ tiến độ tuần / tháng",
      "Phát âm TTS cho thẻ ôn tập SM-2",
      "Xuất báo cáo PDF / Excel"
    ];
    EP.openModal("💡 Yêu cầu nâng cấp — " + page,
      opts.map((o, i) => `<label style="display:block;padding:5px 0;"><input type="checkbox" id="up-${i}" value="${o}"> ${o}</label>`).join("") +
      `<div style="margin-top:12px;"><button class="btn btn-navy" onclick="const t=[...document.querySelectorAll('[id^=up-]:checked')].map(x=>'- '+x.value).join('\n'); navigator.clipboard && navigator.clipboard.writeText(t); alert('Đã chép yêu cầu nâng cấp!'); EP.closeModal();">📋 Chép yêu cầu</button></div>`);
  };
})();
