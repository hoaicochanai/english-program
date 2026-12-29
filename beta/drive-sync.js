// English Program — Nhạc trưởng đồng bộ Master DB (V6.1 BETA)
(function () {
  window.EP = window.EP || {};
  EP.APP_VERSION = "6.1.0-beta";
  EP.DB_KEY = "ep_master_db_v50";
  EP.DB_FILENAME = "English_Program_Master_DB.json";
  EP.COLORS = ["#002D62", "#0F766E", "#B45309", "#7C2D12", "#4338CA", "#1D4ED8", "#047857", "#9333EA", "#BE123C", "#334155"];

  EP.formatDateVN = function (d) {
    const dt = d ? new Date(d) : new Date();
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Saigon",
      day: "2-digit", month: "2-digit", year: "numeric"
    }).formatToParts(dt);
    const get = (t) => (parts.find(p => p.type === t) || {}).value || "";
    return `${get("day")}/${get("month")}/${get("year")}`;
  };

  EP.defaultDB = function () {
    return {
      version: EP.APP_VERSION,
      updatedAt: new Date().toISOString(),
      dailyGoalMinutes: 45,
      streak: 1,
      logs: [],
      courses: [
        {
          id: "effortless-english",
          name: "Effortless English",
          color: "#002D62",
          stages: [
            {
              id: "ee-s1",
              title: "Giai đoạn 1: Original English",
              collapsed: false,
              lessons: [
                { id: "ee-1-1", title: "Day 1: A Kiss (Audio + Mini-Story)", done: true, date: "28/12/2026" },
                { id: "ee-1-2", title: "Day 2: Bubba's Food (Audio + Mini-Story)", done: false, date: "" },
                { id: "ee-1-3", title: "Day 3: Secret Love (POV + Vocabulary)", done: false, date: "" }
              ]
            },
            {
              id: "ee-s2",
              title: "Giai đoạn 2: Learn Real English",
              collapsed: true,
              lessons: [
                { id: "ee-2-1", title: "Rule 1: Phrases not Individual Words", done: false, date: "" },
                { id: "ee-2-2", title: "Rule 2: Stop Studying Grammar", done: false, date: "" }
              ]
            }
          ]
        },
        {
          id: "pronunciation",
          name: "Pronunciation",
          color: "#0F766E",
          stages: [
            {
              id: "pr-s1",
              title: "Giai đoạn 1: Nguyên âm cơ bản (Vowels)",
              collapsed: false,
              lessons: [
                { id: "pr-1-1", title: "Cặp /iː/ và /ɪ/ (Sheep vs Ship)", done: false, date: "" },
                { id: "pr-1-2", title: "Cặp /uː/ và /ʊ/ (Pool vs Pull)", done: false, date: "" }
              ]
            },
            {
              id: "pr-s2",
              title: "Giai đoạn 2: Phụ âm & Nối âm",
              collapsed: true,
              lessons: [
                { id: "pr-2-1", title: "Ending Sounds (/s/, /z/, /t/, /d/)", done: false, date: "" },
                { id: "pr-2-2", title: "Linking & Elision tự nhiên", done: false, date: "" }
              ]
            }
          ]
        }
      ],
      flashcards: [
        { id: "fc-1", word: "consistent", meaning: "kiên trì, nhất quán", example: "Consistent daily practice builds fluency.", ease: 2.5, interval: 1, reps: 0, due: EP.formatDateVN() },
        { id: "fc-2", word: "comprehend", meaning: "hiểu sâu, nắm vững", example: "Listen until you fully comprehend the story.", ease: 2.5, interval: 1, reps: 0, due: EP.formatDateVN() },
        { id: "fc-3", word: "effortless", meaning: "nhẹ nhàng, tự nhiên không gượng ép", example: "Speaking becomes effortless with repetition.", ease: 2.5, interval: 1, reps: 0, due: EP.formatDateVN() }
      ],
      vocabHistory: []
    };
  };

  // Auto-Migration bảo toàn dữ liệu cũ
  EP.loadDB = function () {
    try {
      const raw = localStorage.getItem(EP.DB_KEY);
      if (!raw) {
        const fresh = EP.defaultDB();
        localStorage.setItem(EP.DB_KEY, JSON.stringify(fresh));
        return fresh;
      }
      const db = JSON.parse(raw);
      const base = EP.defaultDB();
      if (!Array.isArray(db.courses)) db.courses = base.courses;
      if (!Array.isArray(db.logs)) db.logs = [];
      if (!Array.isArray(db.flashcards)) db.flashcards = base.flashcards;
      if (!Array.isArray(db.vocabHistory)) db.vocabHistory = [];
      if (!db.dailyGoalMinutes) db.dailyGoalMinutes = 45;
      db.version = EP.APP_VERSION;
      return db;
    } catch (e) {
      return EP.defaultDB();
    }
  };

  EP.saveDB = function (db) {
    db.updatedAt = new Date().toISOString();
    db.version = EP.APP_VERSION;
    localStorage.setItem(EP.DB_KEY, JSON.stringify(db));
    EP.updateSyncStatus("Đã lưu cục bộ • " + EP.formatDateVN());
  };

  EP.updateSyncStatus = function (msg) {
    const el = document.getElementById("ep-sync-status");
    if (el) el.textContent = msg;
  };

  EP.exportJSON = function () {
    const db = EP.loadDB();
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = EP.DB_FILENAME;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  EP.importJSON = function (file, cb) {
    const reader = new FileReader();
    reader.onload = function (ev) {
      try {
        const data = JSON.parse(ev.target.result);
        EP.saveDB(data);
        alert("Nhập dữ liệu Master DB thành công!");
        if (cb) cb(data);
        else location.reload();
      } catch (err) {
        alert("Tệp JSON không hợp lệ: " + err.message);
      }
    };
    reader.readAsText(file);
  };

  EP.openModal = function (title, html) {
    let bd = document.getElementById("ep-modal-backdrop");
    if (!bd) {
      bd = document.createElement("div");
      bd.id = "ep-modal-backdrop";
      bd.className = "ep-modal-backdrop";
      bd.innerHTML = `<div class="ep-modal"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><h3 id="ep-modal-title" style="margin:0;"></h3><button class="btn-secondary" onclick="EP.closeModal()">✖ Đóng</button></div><div id="ep-modal-body"></div></div>`;
      bd.addEventListener("click", (e) => { if (e.target === bd) EP.closeModal(); });
      document.body.appendChild(bd);
    }
    document.getElementById("ep-modal-title").textContent = title;
    document.getElementById("ep-modal-body").innerHTML = html;
    bd.classList.add("open");
  };

  EP.closeModal = function () {
    const bd = document.getElementById("ep-modal-backdrop");
    if (bd) bd.classList.remove("open");
  };

  EP.showGuide = function (pageName) {
    const guides = {
      index: "Trang chủ tổng hợp tiến độ học tập từ Step Tracker, số thẻ cần ôn SM-2 và kho từ vựng 95/5. Dùng nút Xuất/Nhập JSON để sao lưu Master DB.",
      step: "Tab 1 ghi nhật ký học theo ngày (DD/MM/YYYY). Tab 2 chọn riêng từng Bộ Giáo Trình Lớn; hoàn thành 100% giai đoạn trước sẽ tự mở khóa giai đoạn tiếp theo.",
      review: "Hệ thống lặp lại ngắt quãng SM-2: bấm 'Hiện nghĩa', sau đó chọn mức độ nhớ (Quên / Khó / Tốt / Dễ) để tự động tính ngày ôn tiếp theo.",
      vocab: "Dán đoạn văn tiếng Anh để phân tích nhanh tỷ lệ từ vựng cốt lõi (95/5), lọc từ mới và đẩy thẳng vào hàng đợi ôn tập SM-2."
    };
    EP.openModal("📖 Hướng dẫn sử dụng", `<p style="margin-bottom:10px;">${guides[pageName] || guides.index}</p><p style="font-size:0.85rem;color:#555;">Dữ liệu được lưu an toàn tại khóa cục bộ <code>${EP.DB_KEY}</code> (tương thích <code>${EP.DB_FILENAME}</code>).</p>`);
  };

  EP.showUpgradeIdeas = function (pageName) {
    const items = [
      "Tự động đồng bộ Google Drive 1 chạm (OAuth2)",
      "Thống kê biểu đồ thời gian học theo tuần / tháng",
      "Thêm tính năng phát âm TTS (Web Speech API) cho thẻ từ",
      "Tạo bộ lọc từ vựng nâng cao theo CEFR (A1–C2)"
    ];
    const html = `<p style="margin-bottom:8px;">Chọn nhanh yêu cầu nâng cấp cho trang <b>${pageName}</b>:</p>` +
      items.map((t, i) => `<label style="display:block;padding:6px 0;cursor:pointer;"><input type="checkbox" value="${t}" id="ep-up-${i}"> ${t}</label>`).join("") +
      `<div style="margin-top:12px;"><button class="btn-primary" onclick="const picked=[...document.querySelectorAll('[id^=ep-up-]:checked')].map(x=>'- '+x.value).join('\n'); navigator.clipboard && navigator.clipboard.writeText(picked); alert('Đã chép yêu cầu nâng cấp! Bạn có thể dán vào khung chat Gemini.'); EP.closeModal();">📋 Chép yêu cầu đã chọn</button></div>`;
    EP.openModal("💡 Yêu cầu nâng cấp", html);
  };
})();
