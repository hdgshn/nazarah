/* ============================================================
   نظارة — المدخلات: اتجاه الراس، مؤشر النظر، تتبع الإيد، المشي، الريموت
   ============================================================ */
(function () {
  'use strict';
  const VR = window.VR;
  const UI = window.UI;
  const Input = (window.Input = window.Input || {});

  const retL = document.getElementById('retL');
  const retR = document.getElementById('retR');

  /* ---------------- مؤشر ---------------- */
  const cur = { x: 0, y: 0, visible: true };
  let targetEl = null, dwellStart = 0, lastClick = 0;
  let dragWin = null, dragStart = null, dragStartPos = null;

  function setCursor(x, y) {
    cur.x = Math.max(6, Math.min(VR.eyeW - 6, x));
    cur.y = Math.max(6, Math.min(VR.eyeH - 6, y));
    const half = VR.state.stereo ? 0 : 0;
    retL.style.transform = 'translate(' + cur.x + 'px,' + cur.y + 'px)';
    retL.style.left = '0px'; retL.style.top = '0px';
    retR.style.transform = 'translate(' + cur.x + 'px,' + cur.y + 'px)';
    retR.style.left = '0px'; retR.style.top = '0px';
  }

  function hitAt(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    const win = el.closest('.win');
    const btn = el.closest('button, .sw, .dicon, .photogrid img, input[type=range]');
    return { el, win, btn: btn || null };
  }

  function clickEl(el, x, y) {
    if (!el) return;
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window });
    el.dispatchEvent(ev);
  }

  Input.click = function () {
    const h = hitAt(cur.x, cur.y);
    if (!h) return;
    const t = h.btn || (h.win ? h.win.querySelector('.wbody') : null);
    if (t) clickEl(t, cur.x, cur.y);
    UI.bringFront(h.win ? h.win.dataset.id : UI.focusId);
    flash();
  };

  function flash() {
    retL.animate([{ transform: retL.style.transform + ' scale(1.6)', opacity: 0.4 }, { transform: retL.style.transform + ' scale(1)', opacity: 1 }], { duration: 220 });
  }

  Input.clearDrag = function () { dragWin = null; dragStart = null; };

  /* ---------------- تتبع الإيد ---------------- */
  let hands = null, handsReady = false, lastHandSend = 0, handCanvas = null, handCtx = null;
  let pinchPrev = false, pinchStartT = 0, pinchMoved = 0, lastHx = null, lastHandT = 0, swipeAcc = 0;

  const MP_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/';
  const HAND = {
    init: function () {
      if (hands || HAND.loading) return;
      HAND.loading = true;
      UI.toast('بجيب أدوات تتبع الإيد… (محتاجة نت أول مرة)');
      const boot = () => {
        try {
          hands = new Hands({ locateFile: f => MP_CDN + f });
          hands.setOptions({ maxNumHands: 1, modelComplexity: 0, minDetectionConfidence: 0.6, minTrackingConfidence: 0.5, selfieMode: false });
          hands.onResults(Input.onHands);
          handsReady = true; HAND.loading = false;
          UI.toast('تتبع الإيد جاهز ✋');
        } catch (e) {
          HAND.loading = false; handsReady = false;
          UI.toast('مش قادر أشغّل تتبع الإيد — استخدم مؤشر النظر أو الريموت');
        }
      };
      if (typeof Hands !== 'undefined') { boot(); return; }
      const sc = document.createElement('script');
      sc.src = MP_CDN + 'hands.js';
      sc.onload = boot;
      sc.onerror = function () {
        HAND.loading = false; handsReady = false;
        VR.state.hands = false; VR.save();
        if (window.UI) { UI.onStateChange(); UI.toast('أدوات تتبع الإيد محتاجة نت أول مرة — مؤشر النظر والريموت شغالين'); }
      };
      document.head.appendChild(sc);
    },
    tick: function (now) {
      if (!handsReady || !VR.cameraReady) return;
      const v = document.getElementById('cam');
      if (!v.videoWidth) return;
      const interval = VR.state.quality === 'high' ? 90 : 150;
      if (now - lastHandSend < interval) return;
      lastHandSend = now;
      if (!handCanvas) {
        handCanvas = document.createElement('canvas');
        handCanvas.width = 320; handCanvas.height = 240;
        handCtx = handCanvas.getContext('2d', { willReadFrequently: true });
      }
      handCtx.drawImage(v, 0, 0, 320, 240);
      hands.send({ image: handCanvas }).catch(() => {});
    }
  };

  Input.onHands = function (res) {
    if (!res.multiHandLandmarks || !res.multiHandLandmarks.length) {
      if (pinchPrev) endPinch();
      return;
    }
    const lm = res.multiHandLandmarks[0];
    const tip = lm[8], thumb = lm[4], wrist = lm[0], mid = lm[9];
    // موضع المؤشر: نستخدم الإصبع السبابة، مع عكس محور X لأن الكاميرا الخلفية
    const nx = 1 - tip.x, ny = tip.y;
    const x = (0.12 + nx * 0.76) * VR.eyeW;
    const y = (0.10 + ny * 0.80) * VR.eyeH;

    const palm = Math.hypot(lm[0].x - mid.x, lm[0].y - mid.y) || 0.1;
    const pinchD = Math.hypot(tip.x - thumb.x, tip.y - thumb.y) / palm;
    const pinching = pinchD < 0.55;

    const now = performance.now();
    const dt = (now - lastHandT) / 1000 || 0.016;
    if (lastHx != null && !pinching) {
      const vx = (x - lastHx) / dt;
      if (Math.abs(vx) > 900) { swipeAcc += vx * dt; if (Math.abs(swipeAcc) > 120) { UI.cycle(swipeAcc > 0 ? 1 : -1); swipeAcc = 0; } }
      else swipeAcc *= 0.9;
    }
    lastHx = x; lastHandT = now;

    setCursor(x, y);

    if (pinching && !pinchPrev) {
      pinchPrev = true; pinchStartT = now; pinchMoved = 0;
      const h = hitAt(cur.x, cur.y);
      if (h && h.win) {
        dragWin = h.win.dataset.id;
        const st = VR.state.windows[dragWin];
        dragStart = { x: cur.x, y: cur.y };
        dragStartPos = { x: st.pos.x, y: st.pos.y };
        UI.bringFront(dragWin);
      }
    } else if (pinching && pinchPrev && dragWin && dragStart) {
      const dx = cur.x - dragStart.x, dy = cur.y - dragStart.y;
      pinchMoved = Math.max(pinchMoved, Math.hypot(dx, dy));
      const st = VR.state.windows[dragWin];
      const dist = Math.hypot(st.pos.x, st.pos.y, st.pos.z);
      const k = dist / VR.focalPx();
      st.pos.x = dragStartPos.x - dx * k;
      st.pos.y = dragStartPos.y + dy * k;
    } else if (!pinching && pinchPrev) {
      endPinch();
    }

    function endPinch() {
      pinchPrev = false;
      if (dragWin && pinchMoved < 18 && performance.now() - pinchStartT < 700) {
        // ضغطة قصيرة = كليك
        Input.click();
      }
      dragWin = null; dragStart = null;
      VR.save();
    }
  };

  Input.setHands = function (on) {
    VR.state.hands = on; VR.save();
    if (on) {
      HAND.init();
      VR.startCamera().then(() => {
        if (VR.cameraReady) { if (!VR.state.passthrough) UI.toast('تتبع الإيد شغال — قرّب صباعك وبعدهم عشان تضغط'); }
        else UI.toast('الكاميرا مش متاحة');
      });
    }
  };
  Input.setWalk = function (on) { VR.state.walk = on; VR.save(); };

  /* ---------------- المشي بالخطوات ---------------- */
  let lastStep = 0, motionOn = false;
  function onMotion(e) {
    if (!VR.state.walk) return;
    const a = e.accelerationIncludingGravity;
    if (!a) return;
    const mag = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
    const lin = Math.abs(mag - 9.81);
    const th = 1.6 / Math.max(0.3, VR.state.stepSens);
    const now = performance.now();
    if (lin > th && now - lastStep > 330) {
      lastStep = now;
      VR.stepOffset = (VR.stepOffset || 0) + 0.42;
    }
  }
  Input.startMotion = function () {
    if (motionOn) return;
    window.addEventListener('devicemotion', onMotion, { passive: true });
    motionOn = true;
  };

  /* ---------------- اتجاه الراس ---------------- */
  Input.startOrientation = function () {
    window.addEventListener('deviceorientation', e => {
      if (e.alpha == null && e.beta == null) return;
      VR.setOrientation(
        THREE.MathUtils.degToRad(e.alpha || 0),
        THREE.MathUtils.degToRad(e.beta || 0),
        THREE.MathUtils.degToRad(e.gamma || 0)
      );
    }, true);
  };

  Input.requestPermissions = async function () {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        await DeviceOrientationEvent.requestPermission();
      }
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        await DeviceMotionEvent.requestPermission();
      }
    } catch (e) {}
    Input.startOrientation();
    Input.startMotion();
  };

  /* ---------------- لوحة/ريموت ---------------- */
  const KEY_STEP = 46;
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (UI.theaterId) UI.theater(null); return; }
    if (e.key === 'Enter' || e.key === ' ') { Input.click(); e.preventDefault(); return; }
    if (e.key === 'Tab') { UI.cycle(1); e.preventDefault(); return; }
    let dx = 0, dy = 0;
    if (e.key === 'ArrowLeft') dx = KEY_STEP;
    if (e.key === 'ArrowRight') dx = -KEY_STEP;
    if (e.key === 'ArrowUp') dy = -KEY_STEP;
    if (e.key === 'ArrowDown') dy = KEY_STEP;
    if (dx || dy) { setCursor(cur.x + dx, cur.y + dy); e.preventDefault(); }
  });

  /* لمس/ماوس في الوضع المسطح */
  window.addEventListener('pointermove', e => {
    if (!VR.state.stereo && e.pointerType === 'mouse' && !VR.hasOrientation) {
      VR.yawOffset -= e.movementX * 0.0025;
      VR.pitchOffset = Math.max(-1.2, Math.min(1.2, VR.pitchOffset - e.movementY * 0.0025));
    }
  });

  /* ---------------- حلقة المؤشر ---------------- */
  let prevTarget = null, dwellPct = 0;
  VR.onFrame(function (dt, t) {
    // مؤشر ثابت في النص لو مفيش إيد
    if (!VR.state.hands) {
      if (!VR.hasOrientation) setCursor(VR.eyeW / 2, VR.eyeH / 2);
    }
    const h = hitAt(cur.x, cur.y);
    const btn = h && (h.btn || h.win);
    const hot = !!h && !!btn;
    retL.classList.toggle('hot', hot);
    retR.classList.toggle('hot', hot);

    if (hot && VR.state.gaze) {
      const key = h.btn || h.win;
      if (key !== prevTarget) { prevTarget = key; dwellStart = performance.now(); dwellPct = 0; }
      const p = (performance.now() - dwellStart) / VR.state.dwell;
      dwellPct = Math.min(1, p);
      retL.classList.toggle('dwell', dwellPct > 0.05);
      retR.classList.toggle('dwell', dwellPct > 0.05);
      retL.querySelector('.ring').style.borderWidth = (2 + dwellPct * 3).toFixed(1) + 'px';
      retR.querySelector('.ring').style.borderWidth = (2 + dwellPct * 3).toFixed(1) + 'px';
      if (dwellPct >= 1 && performance.now() - lastClick > 600) {
        lastClick = performance.now();
        prevTarget = null;
        clickEl(h.btn || h.win, cur.x, cur.y);
        UI.bringFront(h.win ? h.win.dataset.id : UI.focusId);
        flash();
      }
    } else {
      prevTarget = null;
      retL.classList.remove('dwell'); retR.classList.remove('dwell');
      retL.querySelector('.ring').style.borderWidth = '2px';
      retR.querySelector('.ring').style.borderWidth = '2px';
    }

    HAND.tick(performance.now());
  });

  /* ---------------- التشغيل ---------------- */
  Input.init = function () {
    setCursor(VR.eyeW / 2, VR.eyeH / 2);
    const start = document.getElementById('btnStart');
    start.onclick = async () => {
      await Input.requestPermissions();
      document.getElementById('boot').style.display = 'none';
      VR.recenter();
      if (VR.state.hands) Input.setHands(true);
      if (VR.state.passthrough) VR.startCamera();
      Input.applyQuality();
      Input.forceLandscape();
    };
    document.getElementById('btnBootSettings').onclick = () => {
      document.getElementById('boot').style.display = 'none';
      UI.open('settings');
      UI.theater('settings');
    };
    document.getElementById('btnRecenter').onclick = () => VR.recenter();
    document.getElementById('btnFull').onclick = () => UI.fullscreen();
    document.getElementById('btnMenu').onclick = () => UI.toggle('settings');
  };

  Input.forceLandscape = function () {
    const so = screen.orientation;
    if (so && so.lock) so.lock('landscape').catch(() => {});
  };

  Input.applyQuality = function () {
    const q = VR.state.quality;
    VR.renderer.setPixelRatio(q === 'high' ? Math.min(window.devicePixelRatio || 1, 1.8) : 1);
    document.body.classList.toggle('smooth', q !== 'high');
  };

  Input.onWorldChange = function () {};

  /* ---------------- وضع العرض التجريبي (للاختبار) ---------------- */
  Input.demo = function (params) {
    const d = params.get('demo');
    const world = params.get('world');
    if (d || world || params.get('mono')) document.getElementById('boot').style.display = 'none';
    if (world) VR.setWorld(world, true);
    if (params.get('mono') === '1') VR.setStereo(false);
    if (d === 'bare') {
      Object.keys(VR.state.windows).forEach(k => { VR.state.windows[k].open = false; UI.buildAll(); });
    } else if (d === 'dock') {
      Object.keys(VR.state.windows).forEach(k => { VR.state.windows[k].open = false; });
      UI.open('clock');
    } else if (d === 'windows') {
      ['photos', 'music', 'notes', 'clock', 'youtube'].forEach(k => UI.open(k));
      UI.bringFront('youtube');
    } else if (d === 'theater') {
      UI.open('youtube'); UI.theater('youtube');
    } else if (d === 'settings') {
      UI.open('settings'); UI.theater('settings');
    } else if (d === 'photo') {
      UI.open('photos'); UI.bringFront('photos');
    }
  };
})();

/* ---------------- الإقلاع ---------------- */
window.addEventListener('load', function () {
  try {
    VR.init();
    UI.init();
    Input.init();
    Input.applyQuality();
    Input.demo(new URLSearchParams(location.search));
  } catch (e) {
    console.error('boot failed', e);
    document.getElementById('bootHint').textContent = 'خطأ في التشغيل: ' + e.message;
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
});
