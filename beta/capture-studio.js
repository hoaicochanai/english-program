(function () {
  'use strict';

  if (window.__EP_CAPTURE_STUDIO_COMPLETE__) return;
  window.__EP_CAPTURE_STUDIO_COMPLETE__ = true;

  const STATE = {
    shots: [],
    activeIndex: 0,
    isCapturing: false,
    activeStream: null,
    tool: 'none', // 'none' | 'rect' | 'pen' | 'text'
    color: '#dc2626',
    strokesByShot: Object.create(null),
    isDrawing: false,
    startPt: null,
    currentStroke: null
  };

  function byId(id) {
    return document.getElementById(id);
  }

  function stopStream() {
    if (STATE.activeStream) {
      try {
        STATE.activeStream.getTracks().forEach(function (t) {
          try { t.stop(); } catch (_) {}
        });
      } catch (_) {}
      STATE.activeStream = null;
    }
  }

  function getModal() {
    return (
      byId('modal-capture-studio') ||
      byId('capture-studio-modal') ||
      document.querySelector('[data-capture-modal]')
    );
  }

  function showModal() {
    var modal = getModal();
    if (!modal) return;
    modal.classList.add('open', 'active', 'show');
    modal.style.display = 'flex';
    modal.style.zIndex = '99999';
    modal.style.pointerEvents = 'auto';
  }

  function hideModal() {
    STATE.isCapturing = false;
    STATE.isDrawing = false;
    STATE.currentStroke = null;
    stopStream();
    var modal = getModal();
    if (!modal) return;
    modal.classList.remove('open', 'active', 'show');
    modal.style.display = 'none';
  }

  function captureFrame(stream) {
    return new Promise(function (resolve, reject) {
      var video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;

      var done = false;
      function finish(err, dataUrl) {
        if (done) return;
        done = true;
        try { video.pause(); } catch (_) {}
        video.srcObject = null;
        if (err) reject(err);
        else resolve(dataUrl);
      }

      video.onloadedmetadata = function () {
        video.play().then(function () {
          requestAnimationFrame(function () {
            requestAnimationFrame(function () {
              try {
                var w = video.videoWidth || 1280;
                var h = video.videoHeight || 720;
                var canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                var ctx = canvas.getContext('2d');
                ctx.drawImage(video, 0, 0, w, h);
                finish(null, canvas.toDataURL('image/png'));
              } catch (e) {
                finish(e);
              }
            });
          });
        }).catch(finish);
      };

      setTimeout(function () {
        if (!done) finish(new Error('Capture timeout'));
      }, 9000);
    });
  }

  async function captureScreen(opts) {
    var options = opts || {};
    if (STATE.isCapturing) return null;
    STATE.isCapturing = true;

    var modal = getModal();
    var prevDisplay = modal ? modal.style.display : '';

    try {
      if (modal && options.hideDuringCapture !== false) {
        modal.style.display = 'none';
      }
      stopStream();

      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
        throw new Error('getDisplayMedia not available');
      }

      var stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 15, max: 30 } },
        audio: false
      });
      STATE.activeStream = stream;

      var dataUrl = await captureFrame(stream);
      stopStream();

      if (dataUrl) {
        var shot = {
          id: 'shot_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          dataUrl: dataUrl,
          createdAt: new Date().toLocaleTimeString('vi-VN')
        };
        STATE.shots.push(shot);
        STATE.strokesByShot[shot.id] = [];
        STATE.activeIndex = STATE.shots.length - 1;
        renderStudio();
      }
      return dataUrl;
    } catch (err) {
      stopStream();
      if (err && err.name === 'NotAllowedError') {
        return null;
      }
      console.warn('[CaptureStudio] Capture error:', err);
      return null;
    } finally {
      STATE.isCapturing = false;
      if (modal) {
        modal.style.display = prevDisplay === 'none' ? 'flex' : (prevDisplay || 'flex');
        modal.classList.add('open');
        modal.style.zIndex = '99999';
      }
    }
  }

  function renderCompositeCanvas(shot, targetCanvas) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        targetCanvas.width = img.naturalWidth || 1280;
        targetCanvas.height = img.naturalHeight || 720;
        var ctx = targetCanvas.getContext('2d');
        ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
        ctx.drawImage(img, 0, 0, targetCanvas.width, targetCanvas.height);

        var strokes = STATE.strokesByShot[shot.id] || [];
        strokes.forEach(function (st) {
          ctx.save();
          ctx.strokeStyle = st.color || '#dc2626';
          ctx.fillStyle = st.color || '#dc2626';
          ctx.lineWidth = Math.max(3, Math.round(targetCanvas.width / 320));

          if (st.type === 'rect') {
            ctx.strokeRect(st.x, st.y, st.w, st.h);
          } else if (st.type === 'pen' && Array.isArray(st.points) && st.points.length > 1) {
            ctx.beginPath();
            ctx.moveTo(st.points[0].x, st.points[0].y);
            for (var i = 1; i < st.points.length; i++) {
              ctx.lineTo(st.points[i].x, st.points[i].y);
            }
            ctx.stroke();
          } else if (st.type === 'text' && st.text) {
            var fontSize = Math.max(20, Math.round(targetCanvas.width / 42));
            ctx.font = 'bold ' + fontSize + 'px sans-serif';
            ctx.fillText(st.text, st.x, st.y);
          }
          ctx.restore();
        });
        resolve(targetCanvas);
      };
      img.src = shot.dataUrl;
    });
  }

  function getCanvasPoint(canvas, e) {
    var rect = canvas.getBoundingClientRect();
    var scaleX = canvas.width / (rect.width || 1);
    var scaleY = canvas.height / (rect.height || 1);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  function bindCanvasDrawing(canvas) {
    if (!canvas || canvas.__epBound) return;
    canvas.__epBound = true;

    canvas.addEventListener('mousedown', function (e) {
      var shot = STATE.shots[STATE.activeIndex];
      if (!shot || STATE.tool === 'none') return;
      var pt = getCanvasPoint(canvas, e);
      STATE.strokesByShot[shot.id] = STATE.strokesByShot[shot.id] || [];

      if (STATE.tool === 'text') {
        var text = window.prompt('Nhập ghi chú:');
        if (text) {
          STATE.strokesByShot[shot.id].push({ type: 'text', x: pt.x, y: pt.y, text: text, color: STATE.color });
          renderCompositeCanvas(shot, canvas);
        }
        return;
      }

      STATE.isDrawing = true;
      STATE.startPt = pt;
      if (STATE.tool === 'rect') {
        STATE.currentStroke = { type: 'rect', x: pt.x, y: pt.y, w: 0, h: 0, color: STATE.color };
      } else if (STATE.tool === 'pen') {
        STATE.currentStroke = { type: 'pen', points: [pt], color: STATE.color };
      }
    });

    window.addEventListener('mousemove', function (e) {
      if (!STATE.isDrawing || !STATE.currentStroke) return;
      var shot = STATE.shots[STATE.activeIndex];
      if (!shot) return;
      var pt = getCanvasPoint(canvas, e);

      if (STATE.currentStroke.type === 'rect') {
        STATE.currentStroke.w = pt.x - STATE.startPt.x;
        STATE.currentStroke.h = pt.y - STATE.startPt.y;
      } else if (STATE.currentStroke.type === 'pen') {
        STATE.currentStroke.points.push(pt);
      }

      renderCompositeCanvas(shot, canvas).then(function () {
        var ctx = canvas.getContext('2d');
        ctx.save();
        ctx.strokeStyle = STATE.currentStroke.color;
        ctx.lineWidth = Math.max(3, Math.round(canvas.width / 320));
        if (STATE.currentStroke.type === 'rect') {
          ctx.strokeRect(STATE.currentStroke.x, STATE.currentStroke.y, STATE.currentStroke.w, STATE.currentStroke.h);
        } else if (STATE.currentStroke.type === 'pen' && STATE.currentStroke.points.length > 1) {
          ctx.beginPath();
          ctx.moveTo(STATE.currentStroke.points[0].x, STATE.currentStroke.points[0].y);
          for (var i = 1; i < STATE.currentStroke.points.length; i++) {
            ctx.lineTo(STATE.currentStroke.points[i].x, STATE.currentStroke.points[i].y);
          }
          ctx.stroke();
        }
        ctx.restore();
      });
    });

    window.addEventListener('mouseup', function () {
      if (!STATE.isDrawing || !STATE.currentStroke) return;
      var shot = STATE.shots[STATE.activeIndex];
      if (shot) {
        STATE.strokesByShot[shot.id] = STATE.strokesByShot[shot.id] || [];
        STATE.strokesByShot[shot.id].push(STATE.currentStroke);
        renderCompositeCanvas(shot, canvas);
      }
      STATE.isDrawing = false;
      STATE.currentStroke = null;
      STATE.startPt = null;
    });
  }

  async function exportAllToPDF() {
    if (!STATE.shots.length) return;
    var tempCanvas = document.createElement('canvas');
    var dataUrls = [];
    for (var i = 0; i < STATE.shots.length; i++) {
      await renderCompositeCanvas(STATE.shots[i], tempCanvas);
      dataUrls.push(tempCanvas.toDataURL('image/jpeg', 0.92));
    }

    var jsPDFCtor =
      (window.jspdf && window.jspdf.jsPDF) ||
      window.jsPDF ||
      null;

    if (jsPDFCtor) {
      var doc = new jsPDFCtor({ orientation: 'landscape', unit: 'px', format: [1280, 720] });
      dataUrls.forEach(function (url, idx) {
        if (idx > 0) doc.addPage([1280, 720], 'landscape');
        doc.addImage(url, 'JPEG', 0, 0, 1280, 720);
      });
      doc.save('english-program-captures.pdf');
      return;
    }

    var win = window.open('', '_blank');
    if (!win) return;
    win.document.write(
      '<html><head><title>Export PDF</title><style>body{margin:0;background:#111}img{display:block;width:100%;page-break-after:always}</style></head><body>' +
      dataUrls.map(function (u) { return '<img src="' + u + '" />'; }).join('') +
      '<script>window.onload=function(){window.print();};</script></body></html>'
    );
    win.document.close();
  }

  function renderStudio() {
    showModal();

    var listEl =
      byId('cap-thumb-list') ||
      byId('capture-thumbs') ||
      document.querySelector('[data-capture-thumbs]');
    var countEl =
      byId('cap-shot-count') ||
      byId('capture-count') ||
      document.querySelector('[data-capture-count]');
    var previewImg =
      byId('cap-preview-img') ||
      byId('capture-preview-img') ||
      document.querySelector('[data-capture-preview]');
    var canvas =
      byId('cap-stage-canvas') ||
      byId('capture-canvas') ||
      document.querySelector('#modal-capture-studio canvas');

    if (countEl) countEl.textContent = STATE.shots.length + ' ảnh';

    if (listEl) {
      listEl.innerHTML = STATE.shots.map(function (s, idx) {
        var border = idx === STATE.activeIndex ? '2px solid #2563eb;' : '1px solid #cbd5e1;';
        return (
          '<button type="button" data-cap-idx="' + idx + '" ' +
          'style="display:block;width:100%;margin-bottom:8px;padding:4px;background:#fff;border-radius:6px;cursor:pointer;' + border + '">' +
          '<img src="' + s.dataUrl + '" style="width:100%;height:auto;display:block;border-radius:4px;" />' +
          '<div style="font-size:11px;color:#334155;margin-top:2px;">#' + (idx + 1) + ' • ' + s.createdAt + '</div>' +
          '</button>'
        );
      }).join('');

      listEl.querySelectorAll('[data-cap-idx]').forEach(function (btn) {
        btn.onclick = function () {
          STATE.activeIndex = Number(btn.getAttribute('data-cap-idx')) || 0;
          renderStudio();
        };
      });
    }

    var activeShot = STATE.shots[STATE.activeIndex];
    if (!activeShot) return;

    if (canvas) {
      bindCanvasDrawing(canvas);
      renderCompositeCanvas(activeShot, canvas);
      if (previewImg) previewImg.style.display = 'none';
    } else if (previewImg) {
      previewImg.src = activeShot.dataUrl;
      previewImg.style.display = 'block';
    }
  }

  function bindDelegatedEvents() {
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('button, [role="button"]') : null;
      if (!btn) return;

      var id = btn.id || '';
      var text = (btn.textContent || '').trim();

      if (id === 'btn-capture-add' || id === 'btn-cap-add-more' || btn.hasAttribute('data-capture-add') || /Chụp thêm màn hình/i.test(text)) {
        e.preventDefault();
        e.stopPropagation();
        captureScreen({ hideDuringCapture: true });
        return;
      }

      if (id === 'btn-header-capture' || id === 'btn-capture-pdf' || btn.hasAttribute('data-capture-open') || (/^Chụp\s*&\s*PDF$/i.test(text) && !btn.closest('.modal-backdrop'))) {
        e.preventDefault();
        e.stopPropagation();
        if (!STATE.shots.length) captureScreen({ hideDuringCapture: true });
        else renderStudio();
        return;
      }

      if (id === 'btn-cap-close' || btn.hasAttribute('data-capture-close') || (btn.closest('#modal-capture-studio') && (text === '×' || text === 'X'))) {
        e.preventDefault();
        e.stopPropagation();
        hideModal();
        return;
      }

      if (/Vẽ khung đỏ/i.test(text)) {
        STATE.tool = STATE.tool === 'rect' ? 'none' : 'rect';
        return;
      }
      if (/Vẽ tay/i.test(text)) {
        STATE.tool = STATE.tool === 'pen' ? 'none' : 'pen';
        return;
      }
      if (/Ghi chú Text/i.test(text)) {
        STATE.tool = STATE.tool === 'text' ? 'none' : 'text';
        return;
      }
      if (/Undo nét/i.test(text)) {
        var shot = STATE.shots[STATE.activeIndex];
        if (shot && STATE.strokesByShot[shot.id] && STATE.strokesByShot[shot.id].length) {
          STATE.strokesByShot[shot.id].pop();
          renderStudio();
        }
        return;
      }
      if (/Xóa ảnh này/i.test(text)) {
        if (STATE.shots.length) {
          var removed = STATE.shots.splice(STATE.activeIndex, 1)[0];
          if (removed) delete STATE.strokesByShot[removed.id];
          STATE.activeIndex = Math.max(0, Math.min(STATE.activeIndex, STATE.shots.length - 1));
          if (!STATE.shots.length) hideModal();
          else renderStudio();
        }
        return;
      }
      if (/Xuất 1 file PDF/i.test(text)) {
        e.preventDefault();
        e.stopPropagation();
        exportAllToPDF();
      }
    }, true);
  }

  window.EP_CaptureStudio = {
    capture: captureScreen,
    open: renderStudio,
    close: hideModal,
    exportPDF: exportAllToPDF,
    clear: function () {
      STATE.shots = [];
      STATE.strokesByShot = Object.create(null);
      STATE.activeIndex = 0;
      hideModal();
    }
  };

  bindDelegatedEvents();
})();