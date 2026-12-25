/* =========================================================
   ENGLISH STEP TRACKER V4.0 - BACKUP, EXPORT/IMPORT & GUIDE
   ========================================================= */
(function () {
  window.toggleGuide = function () {
    const p = document.getElementById('guidePanel');
    if (p) p.style.display = (p.style.display === 'block') ? 'none' : 'block';
  };

  window.exportStepJSON = function () {
    const current = StepMain.getState();
    const blob = new Blob([JSON.stringify(current, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `English_Step_Backup_${EP.todayISO()}.json`;
    a.click();
  };

  window.importStepJSON = function (ev) {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        StepMain.setState(parsed);
        alert('✅ Đã nhập dữ liệu lộ trình Step Tracker thành công!');
      } catch (e) {
        alert('❌ File JSON không hợp lệ!');
      }
    };
    reader.readAsText(file);
    ev.target.value = '';
  };

  window.resetStepTemplate = function () {
    if (!confirm('⚠️ Bạn chắc chắn muốn làm trắng toàn bộ dữ liệu Step Tracker? (Hãy bấm Xuất JSON để sao lưu trước nếu cần)')) return;
    EP.resetModuleData('step');
  };
})();
