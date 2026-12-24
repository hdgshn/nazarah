/* ============================================================
   نظارة — واجهة النوافذ والدوك والإعدادات ووضع السينما
   ============================================================ */
(function () {
  'use strict';
  const VR = window.VR;
  const UI = (window.UI = window.UI || {});

  const DESIGN = { youtube: 560, clock: 300, notes: 430, photos: 470, music: 420, settings: 430 };
  const TITLES = { youtube: 'يوتيوب', clock: 'الساعة', notes: 'ملاحظات', photos: 'الصور', music: 'موسيقى', settings: 'الإعدادات' };

  const tmpL = { x: 0, y: 0, depth: 0 }, tmpR = { x: 0, y: 0, depth: 0 };
  UI.els = {};       // id -> {L, R}
  UI.focusId = 'youtube';
  UI.theaterId = null;

  const layerL = document.getElementById('winL');
  const layerR = document.getElementById('winR');

  /* ---------------- أيقونات ---------------- */
  const IC = {
    space: '<circle cx="12" cy="12" r="5.5"/><ellipse cx="12" cy="12" rx="10" ry="3.6" transform="rotate(-20 12 12)"/>',
    egypt: '<path d="M3 19h18L12 5 3 19z"/><path d="M12 5v14"/><circle cx="18.6" cy="6" r="1.7"/>',
    room: '<path d="M4 13V9a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M2.5 13h19v5h-19z"/><path d="M5.5 18v2M18.5 18v2"/>',
    youtube: '<rect x="2.5" y="6" width="19" height="12" rx="4"/><path d="M10.5 9.6l5 2.4-5 2.4z" fill="currentColor" stroke="none"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.4V12l3.1 2"/>',
    notes: '<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 8.5h8M8 12.5h8M8 16.5h5"/>',
    photos: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><circle cx="8.6" cy="9.6" r="1.5"/><path d="M4 17.5l5-5 3.6 3.6 3-3 4.4 4.4"/>',
    music: '<path d="M9.5 17.5V6l9.5-2v11"/><circle cx="7" cy="17.8" r="2.4"/><circle cx="16.8" cy="15.8" r="2.4"/>',
    eye: '<path d="M2.5 12S6.3 5.6 12 5.6 21.5 12 21.5 12s-3.8 6.4-9.5 6.4S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.7"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.6v2.9M12 18.5v2.9M2.6 12h2.9M18.5 12h2.9M5.3 5.3l2 2M16.7 16.7l2 2M18.7 5.3l-2 2M7.3 16.7l-2 2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    expand: '<path d="M4 9.5V4h5.5M20 14.5V20h-5.5M20 9.5V4h-5.5M4 14.5V20h5.5"/>',
    collapse: '<path d="M9.5 4v5.5H4M14.5 20v-5.5H20M14.5 4v5.5H20M9.5 20v-5.5H4"/>',
    play: '<path d="M8 5l11 7-11 7z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M9.5 5v14M14.5 5v14" stroke-width="2.6"/>',
    prev: '<path d="M19 5.5v13L8.5 12z" fill="currentColor" stroke="none"/><path d="M5 5v14"/>',
    next: '<path d="M5 5.5v13L15.5 12z" fill="currentColor" stroke="none"/><path d="M19 5v14"/>',
    camera: '<path d="M4 8h3l2-2.2h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/>'
  };
  function svg(name, size) {
    return '<svg viewBox="0 0 24 24" width="' + (size || 24) + '" height="' + (size || 24) + '" fill="none" ' +
      'stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (IC[name] || '') + '</svg>';
  }


  function h(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  /* ---------------- محتوى النوافذ ---------------- */
  function bodyYouTube(win) {
    const w = h('div');
    const wrap = h('div', 'ytwrap');
    const iframe = document.createElement('iframe');
    const base = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(VR.state.ytId) +
      '?rel=0&modestbranding=1&playsinline=1&enablejsapi=1';
    iframe.src = base + (win === 'R' ? '&mute=1' : '');
    iframe.allow = 'accelerometer; autoplay; encrypted-media; picture-in-picture';
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    iframe.loading = 'lazy';
    wrap.appendChild(iframe);
    w.appendChild(wrap);
    const row = h('div', 'row');
    const b1 = h('button', 'gbtn', 'فيديو تاني');
    b1.onclick = () => {
      const list = ['aqz-KE-bpKQ', 'LXb3EKWsInQ', 'jNQXAC9IVRw', '5qap5aO4i9A'];
      const i = list.indexOf(VR.state.ytId);
      VR.state.ytId = list[(i + 1) % list.length];
      VR.save(); UI.rebuild('youtube');
      UI.toast('اتغير الفيديو 🎬');
    };
    const b2 = h('button', 'gbtn', 'افتح في المتصفح');
    b2.onclick = () => window.open('https://www.youtube.com/watch?v=' + encodeURIComponent(VR.state.ytId), '_blank');
    row.appendChild(b1); row.appendChild(b2);
    w.appendChild(row);
    return w;
  }

  function bodyClock() {
    const w = h('div', 'clockface');
    w.innerHTML = '<div class="time" data-clock-time>--:--</div><div class="date" data-clock-date></div>';
    return w;
  }

  function bodyNotes(win) {
    const w = h('div');
    const ta = document.createElement('textarea');
    ta.className = 'notearea';
    ta.value = VR.state.notes || '';
    ta.dir = 'rtl';
    if (win === 'R') { ta.setAttribute('readonly', 'readonly'); ta.tabIndex = -1; }
    ta.addEventListener('input', () => { VR.state.notes = ta.value; UI.syncNotes(ta.value); VR.save(); });
    w.appendChild(ta);
    return w;
  }

  function bodyPhotos() {
    const w = h('div');
    const grid = h('div', 'photogrid');
    const PHOTOS = ['shot1.jpg', 'shot3.jpg', 'shot4.jpg', 'shot2.jpg', 'shot5.jpg', 'shot6.jpg'];
    for (let i = 0; i < PHOTOS.length; i++) {
      const img = document.createElement('img');
      img.src = PHOTOS[i];
      img.onerror = () => { img.style.visibility = 'hidden'; };
      img.alt = 'صورة ' + i;
      img.loading = 'lazy';
      img.onclick = () => UI.photoZoom(img.src);
      grid.appendChild(img);
    }
    w.appendChild(grid);
    const row = h('div', 'row');
    const b = h('button', 'gbtn', svg('camera', 16) + ' صوّر صورة بالكاميرا');
    b.onclick = () => UI.snapPhoto();
    row.appendChild(b);
    w.appendChild(row);
    return w;
  }

  function bodyMusic() {
    const w = h('div');
    w.innerHTML =
      '<div class="musicrow"><div class="cover" data-cover>' + svg('music', 30) + '</div><div style="flex:1">' +
      '<div class="mtrack" data-track>هدوء الليل</div><div class="martist" data-artist>نغمات مولّدة</div></div></div>' +
      '<div class="row" style="justify-content:center;margin-top:14px">' +
      '<button class="mbtn" data-m="prev">' + svg('prev', 18) + '</button>' +
      '<button class="mbtn" data-m="play">' + svg('play', 18) + '</button>' +
      '<button class="mbtn" data-m="next">' + svg('next', 18) + '</button></div>';
    w.querySelectorAll('[data-m]').forEach(btn => {
      btn.onclick = () => {
        const m = btn.getAttribute('data-m');
        if (m === 'play') UI.musicToggle();
        else UI.musicStep(m === 'next' ? 1 : -1);
        const pb = w.querySelector('[data-m="play"]');
        if (pb) pb.innerHTML = svg(UI.musicPlaying() ? 'pause' : 'play', 18);
      };
    });
    return w;
  }

  function bodySettings() {
    const s = VR.state;
    const w = h('div');
    w.innerHTML =
      '<div class="sect">الصورة والحركة</div>' +
      '<div class="field"><label>تباعد العينين (IPD) <span class="val" data-v="ipd"></span></label>' +
      '<input type="range" min="52" max="76" step="0.5" data-s="ipd"></div>' +
      '<div class="field"><label>وضوح الرندر <span class="val" data-v="quality"></span></label>' +
      '<input type="range" min="0" max="1" step="1" data-s="quality"></div>' +
      '<div class="field"><label>تعتيم الكاميرا (الباص ثرو) <span class="val" data-v="dim"></span></label>' +
      '<input type="range" min="0" max="1" step="0.05" data-s="dim"></div>' +
      '<div class="sect">التحكم</div>' +
      '<div class="toggle"><span>تتبّع الإيد بالكاميرا</span><div class="sw" data-t="hands"></div></div>' +
      '<div class="toggle"><span>مؤشر النظر + الضغط بالثبات</span><div class="sw" data-t="gaze"></div></div>' +
      '<div class="toggle"><span>المشي بالخطوات</span><div class="sw" data-t="walk"></div></div>' +
      '<div class="toggle"><span>كاميرا الباص ثرو</span><div class="sw" data-t="passthrough"></div></div>' +
      '<div class="toggle"><span>عرض مزدوج (علبة VR)</span><div class="sw" data-t="stereo"></div></div>' +
      '<div class="field"><label>زمن الثبات للضغط <span class="val" data-v="dwell"></span></label>' +
      '<input type="range" min="400" max="2500" step="100" data-s="dwell"></div>' +
      '<div class="field"><label>حساسية الخطوة <span class="val" data-v="stepSens"></span></label>' +
      '<input type="range" min="0.3" max="2.5" step="0.1" data-s="stepSens"></div>' +
      '<div class="row"><button class="gbtn" data-a="recenter">توسيط</button>' +
      '<button class="gbtn" data-a="full">شاشة كاملة</button>' +
      '<button class="gbtn" data-a="reset">إرجاع كل حاجة</button></div>' +
      '<div class="about">نظارة — عالم ثلاثي الأبعاد جوه موبايلك.<br>' +
      'من صنع <b>الباشمهندس فادي مرزق</b>.<br>' +
      'ملاحظة أمينة: المتصفح الحقيقي مش بيتعمله تضمين جوه صفحة، فاليوتيوب شاشة مدمجة وزر «افتح في المتصفح» بيفتحه بره. ' +
      'تيك توك وبرامج تانية بتفتح بره التطبيق. المشي تقديري من حساس الحركة مش تتبع كاميرا حقيقي.</div>';
    return w;
  }

  const BODIES = { youtube: bodyYouTube, clock: bodyClock, notes: bodyNotes, photos: bodyPhotos, music: bodyMusic, settings: bodySettings };

  /* ---------------- بناء النوافذ ---------------- */
  function buildWindow(id, side) {
    const st = VR.state.windows[id];
    const el = h('div', 'win');
    el.dataset.id = id;
    el.style.width = DESIGN[id] + 'px';
    el.innerHTML = '<div class="glow"></div><div class="wbar"><span class="wtitle">' + TITLES[id] + '</span>' +
      '<div class="wbtns"><button data-act="theater" title="سينما">' + svg('expand', 15) + '</button>' +
      '<button data-act="close" title="قفل">' + svg('close', 15) + '</button></div></div>';
    const body = h('div', 'wbody');
    body.appendChild(BODIES[id](side));
    el.appendChild(body);
    const rz = h('div', 'wresize');
    el.appendChild(rz);

    el.querySelector('[data-act="close"]').onclick = (e) => { e.stopPropagation(); UI.close(id); };
    el.querySelector('[data-act="theater"]').onclick = (e) => {
      e.stopPropagation();
      if (UI.theaterId === id) UI.theater(null); else UI.theater(id);
    };

    if (side === 'L') {
      // سحب وتحجيم باللمس (وضع مسطح)
      const bar = el.querySelector('.wbar');
      bar.addEventListener('pointerdown', ev => {
        if (ev.target.closest('button')) return;
        UI.bringFront(id);
        el.classList.add('dragging');
        const rect = layerL.getBoundingClientRect();
        const startX = ev.clientX, startY = ev.clientY;
        const p0 = { x: st.pos.x, y: st.pos.y };
        const cam = VR.camL;
        const dist = Math.hypot(p0.x, p0.y, st.pos.z);
        const k = dist / VR.focalPx();
        const move = (e2) => {
          st.pos.x = p0.x - (e2.clientX - startX) * k;
          st.pos.y = p0.y + (e2.clientY - startY) * k;
          VR.save();
        };
        const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); el.classList.remove('dragging'); };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      });
      rz.addEventListener('pointerdown', ev => {
        ev.stopPropagation();
        const startX = ev.clientX;
        const w0 = st.w;
        const move = (e2) => {
          st.w = Math.max(0.35, Math.min(3.2, w0 - (e2.clientX - startX) * 0.004));
          VR.save();
        };
        const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      });
      el.addEventListener('pointerdown', () => UI.bringFront(id), true);
    } else {
      el.style.pointerEvents = 'none';
    }
    return el;
  }

  UI.rebuild = function (id) {
    const st = VR.state.windows[id];
    ['L', 'R'].forEach(side => {
      const host = side === 'L' ? layerL : layerR;
      const old = host.querySelector('.win[data-id="' + id + '"]');
      if (old) old.remove();
      if (!st.open) { UI.els[id] = UI.els[id] || {}; UI.els[id][side] = null; return; }
      const el = buildWindow(id, side);
      host.appendChild(el);
      UI.els[id] = UI.els[id] || {};
      UI.els[id][side] = el;
    });
  };

  UI.buildAll = function () {
    Object.keys(VR.state.windows).forEach(id => UI.rebuild(id));
    updateClock();
    updateSettingsUI();
  };

  UI.syncNotes = function (v) {
    const r = UI.els.notes && UI.els.notes.R;
    if (r) { const ta = r.querySelector('textarea'); if (ta && ta.value !== v) ta.value = v; }
  };

  /* ---------------- فتح/قفل/ترتيب ---------------- */
  let zTop = 10;
  UI.open = function (id) {
    VR.state.windows[id].open = true;
    VR.state.windows[id].z = ++zTop;
    VR.save(); UI.rebuild(id); UI.bringFront(id);
  };
  UI.close = function (id) {
    VR.state.windows[id].open = false;
    if (UI.theaterId === id) UI.theater(null);
    VR.save(); UI.rebuild(id);
    if (window.Input) Input.clearDrag();
    UI.toast('اتقفلت ' + TITLES[id]);
  };
  UI.toggle = function (id) { VR.state.windows[id].open ? UI.close(id) : UI.open(id); };
  UI.bringFront = function (id) {
    VR.state.windows[id].z = ++zTop;
    UI.focusId = id;
    VR.save();
  };
  UI.cycle = function (dir) {
    const open = Object.keys(VR.state.windows).filter(k => VR.state.windows[k].open);
    if (!open.length) return;
    let i = open.indexOf(UI.focusId);
    i = (i + dir + open.length) % open.length;
    UI.bringFront(open[i]);
    UI.toast(TITLES[open[i]]);
  };

  /* ---------------- السينما ---------------- */
  const dimEl = document.getElementById('dim');
  UI.theater = function (id) {
    UI.theaterId = id;
    ['L', 'R'].forEach(sd => {
      Object.keys(UI.els).forEach(wid => {
        const e = UI.els[wid] && UI.els[wid][sd];
        if (!e) return;
        const b = e.querySelector('[data-act="theater"]');
        if (b) b.innerHTML = svg(UI.theaterId === wid ? 'collapse' : 'expand', 15);
        if (b) b.title = UI.theaterId === wid ? 'رجوع للعالم' : 'سينما';
      });
    });
    if (id) { UI.bringFront(id); document.getElementById('btnTheaterExit').classList.remove('hidden'); }
    else document.getElementById('btnTheaterExit').classList.add('hidden');
    dimEl.style.opacity = id ? '0.92' : '0';
  };

  /* ---------------- الدوك ---------------- */
  const DOCK = [
    { k: 'world:space', icon: 'space', label: 'فضاء' },
    { k: 'world:egypt', icon: 'egypt', label: 'مصر' },
    { k: 'world:room', icon: 'room', label: 'أوضة' },
    { sep: true },
    { k: 'win:youtube', icon: 'youtube', label: 'يوتيوب' },
    { k: 'win:clock', icon: 'clock', label: 'ساعة' },
    { k: 'win:notes', icon: 'notes', label: 'ملاحظات' },
    { k: 'win:photos', icon: 'photos', label: 'صور' },
    { k: 'win:music', icon: 'music', label: 'موسيقى' },
    { sep: true },
    { k: 'act:passthrough', icon: 'eye', label: 'الباص' },
    { k: 'win:settings', icon: 'gear', label: 'إعدادات' }
  ];

  function buildDock(side) {
    const host = side === 'L' ? document.getElementById('dockL') : document.getElementById('dockR');
    host.innerHTML = '';
    const dock = h('div', 'dock');
    DOCK.forEach(d => {
      if (d.sep) { dock.appendChild(h('div', 'sep')); return; }
      const b = h('button', 'dicon', svg(d.icon, 25));
      b.title = d.label; b.setAttribute('aria-label', d.label);
      b.dataset.k = d.k;
      b.onclick = () => UI.dockAction(d.k);
      dock.appendChild(b);
    });
    host.appendChild(dock);
    UI.docks = UI.docks || {};
    UI.docks[side] = dock;
  }

  UI.dockAction = function (k) {
    const [type, val] = k.split(':');
    if (type === 'world') { if (VR.state.world !== val) { VR.setWorld(val); UI.toast('عالم ' + ({ space: 'الفضاء', egypt: 'مصر', room: 'الأوضة' }[val])); } }
    else if (type === 'win') UI.toggle(val);
    else if (type === 'act' && val === 'passthrough') {
      VR.setPassthrough(!VR.state.passthrough);
      UI.toast(VR.state.passthrough ? 'الباص ثرو شغال 👁️' : 'رجعنا للعالم');
    }
  };

  UI.onWorldChange = function (name) {
    const map = { space: '🪐', egypt: '🏜️', room: '🛋️' };
    if (UI.docks) ['L', 'R'].forEach(s => {
      const d = UI.docks[s]; if (!d) return;
      d.querySelectorAll('[data-k]').forEach(b => {
        b.classList.toggle('on', b.dataset.k === 'world:' + name);
      });
    });
    if (window.Input) Input.onWorldChange(name);
  };

  /* ---------------- الساعة ---------------- */
  const AR_DAYS = ['الأحد', 'الاتنين', 'التلاتا', 'الأربعا', 'الخميس', 'الجمعة', 'السبت'];
  const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function updateClock() {
    const d = new Date();
    let hh = d.getHours(); const mm = String(d.getMinutes()).padStart(2, '0');
    const ap = hh < 12 ? 'ص' : 'م';
    hh = hh % 12 || 12;
    const t = hh + ':' + mm + ' ' + ap;
    const ds = AR_DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + AR_MONTHS[d.getMonth()];
    ['L', 'R'].forEach(s => {
      const w = UI.els.clock && UI.els.clock[s];
      if (!w) return;
      const te = w.querySelector('[data-clock-time]'), de = w.querySelector('[data-clock-date]');
      if (te) te.textContent = t;
      if (de) de.textContent = ds;
    });
  }
  setInterval(updateClock, 1000);

  /* ---------------- الإعدادات ---------------- */
  function fmt(v) { return v; }
  function updateSettingsUI() {
    const s = VR.state;
    ['L', 'R'].forEach(side => {
      const w = UI.els.settings && UI.els.settings[side];
      if (!w) return;
      w.querySelectorAll('[data-s]').forEach(inp => {
        const k = inp.dataset.s;
        if (k === 'quality') inp.value = s.quality === 'high' ? 1 : 0;
        else inp.value = s[k];
        inp.oninput = () => {
          const val = parseFloat(inp.value);
          if (k === 'quality') { UI.setQuality(val >= 1 ? 'high' : 'smooth'); }
          else { s[k] = val; VR.save(); if (k === 'dim') VR.applyDim(); }
          updateSettingsUI();
          if (k === 'ipd') UI.toast('IPD: ' + val + ' مم');
        };
      });
      w.querySelectorAll('[data-v]').forEach(v => {
        const k = v.dataset.v;
        if (k === 'quality') v.textContent = s.quality === 'high' ? 'عالي' : 'سلس';
        else if (k === 'ipd') v.textContent = s.ipd + ' مم';
        else if (k === 'dim') v.textContent = Math.round(s.dim * 100) + '%';
        else if (k === 'dwell') v.textContent = (s.dwell / 1000).toFixed(1) + ' ث';
        else if (k === 'stepSens') v.textContent = s.stepSens.toFixed(1) + '×';
      });
      w.querySelectorAll('[data-t]').forEach(t => {
        const k = t.dataset.t;
        t.classList.toggle('on', !!s[k]);
        t.onclick = () => UI.toggleSetting(k);
      });
      w.querySelectorAll('[data-a]').forEach(b => {
        const a = b.dataset.a;
        b.onclick = () => {
          if (a === 'recenter') VR.recenter();
          else if (a === 'full') UI.fullscreen();
          else if (a === 'reset') UI.resetAll();
        };
      });
    });
  }

  UI.toggleSetting = function (k) {
    const s = VR.state;
    s[k] = !s[k];
    if (k === 'passthrough') VR.setPassthrough(s[k]);
    else if (k === 'stereo') VR.setStereo(s[k]);
    else { VR.save(); if (k === 'hands') Input.setHands(s[k]); if (k === 'walk') Input.setWalk(s[k]); }
    updateSettingsUI();
    UI.toast(({ hands: 'تتبع الإيد', gaze: 'مؤشر النظر', walk: 'المشي', passthrough: 'الباص ثرو', stereo: 'العرض المزدوج' }[k] || k) + (s[k] ? ': شغال ✔' : ': مقفول'));
  };

  UI.setQuality = function (q) {
    VR.state.quality = q; VR.save();
    const pr = q === 'high' ? Math.min(window.devicePixelRatio || 1, 1.8) : 1;
    VR.renderer.setPixelRatio(pr);
    if (window.Input) Input.applyQuality();
    updateSettingsUI();
    UI.toast(q === 'high' ? 'وضوح عالي' : 'وضع سلس (أسرع)');
  };

  UI.resetAll = function () {
    const keep = { ytId: VR.state.ytId };
    Object.keys(VR.defaults).forEach(k => { VR.state[k] = VR.defaults[k]; });
    VR.state.windows = JSON.parse(JSON.stringify(VR.winMeta));
    Object.assign(VR.state, keep);
    VR.save();
    VR.setWorld(VR.state.world, true);
    VR.setStereo(VR.state.stereo);
    VR.setPassthrough(VR.state.passthrough);
    UI.setQuality(VR.state.quality);
    UI.buildAll();
    UI.toast('رجعنا كل حاجة زي الأول');
  };

  UI.onStateChange = function () { updateSettingsUI(); };

  /* ---------------- أدوات ---------------- */
  let toastT = null;
  UI.toast = function (msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('show'), 1800);
  };

  UI.fullscreen = function () {
    const el = document.documentElement;
    if (!document.fullscreenElement) {
      (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el).catch?.(() => {});
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
    } else {
      document.exitFullscreen && document.exitFullscreen();
    }
  };

  UI.photoZoom = function (src) {
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.9);display:grid;place-items:center;cursor:pointer';
    const im = document.createElement('img');
    im.src = src; im.style.cssText = 'max-width:92vw;max-height:92vh;border-radius:18px';
    ov.appendChild(im);
    ov.onclick = () => ov.remove();
    document.body.appendChild(ov);
  };

  UI.snapPhoto = async function () {
    if (!VR.cameraReady) await VR.startCamera();
    const v = document.getElementById('cam');
    if (!VR.cameraReady || !v.videoWidth) { UI.toast('الكاميرا مش شغالة'); return; }
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    UI.photoZoom(c.toDataURL('image/jpeg', 0.85));
    UI.toast('اتصورت 📸');
  };

  /* ---------------- الصوت ---------------- */
  let actx = null, master = null, playing = false, trackIdx = 0, nodes = [];
  const TRACKS = [
    { name: 'هدوء الليل', notes: [220, 261.63, 329.63, 392] },
    { name: 'نغم الصحرا', notes: [196, 246.94, 293.66, 369.99] },
    { name: 'صوت الفضاء', notes: [174.61, 220, 261.63, 349.23] }
  ];
  function ensureAudio() {
    if (actx) return;
    actx = new (window.AudioContext || window.webkitAudioContext)();
    master = actx.createGain();
    master.gain.value = 0.16;
    master.connect(actx.destination);
  }
  function startPad() {
    ensureAudio();
    const notes = TRACKS[trackIdx].notes;
    nodes = notes.map((f, i) => {
      const o = actx.createOscillator();
      const g = actx.createGain();
      const lfo = actx.createOscillator();
      const lg = actx.createGain();
      o.type = i % 2 ? 'sine' : 'triangle';
      o.frequency.value = f;
      g.gain.value = 0.22 / notes.length;
      lfo.frequency.value = 0.12 + i * 0.03;
      lg.gain.value = 0.05;
      lfo.connect(lg); lg.connect(g.gain);
      o.connect(g); g.connect(master);
      o.start(); lfo.start();
      return { o, g, lfo };
    });
    playing = true;
  }
  function stopPad() {
    nodes.forEach(n => { try { n.o.stop(); n.lfo.stop(); } catch (e) {} });
    nodes = []; playing = false;
  }
  UI.musicToggle = function () {
    if (playing) { stopPad(); UI.toast('الصوت وقف'); }
    else { startPad(); UI.toast('♪ ' + TRACKS[trackIdx].name); }
    UI.refreshMusic();
  };
  UI.musicStep = function (d) {
    trackIdx = (trackIdx + d + TRACKS.length) % TRACKS.length;
    if (playing) { stopPad(); startPad(); }
    UI.refreshMusic();
  };
  UI.musicPlaying = () => playing;
  UI.refreshMusic = function () {
    ['L', 'R'].forEach(s => {
      const w = UI.els.music && UI.els.music[s];
      if (!w) return;
      const t = w.querySelector('[data-track]'); if (t) t.textContent = TRACKS[trackIdx].name;
      const a = w.querySelector('[data-artist]'); if (a) a.textContent = playing ? 'شغال دلوقتي' : 'متوقف';
      const p = w.querySelector('[data-m="play"]'); if (p) p.innerHTML = svg(playing ? 'pause' : 'play', 18);
    });
  };

  /* ---------------- تحديث المواضع كل فريم ---------------- */
  function dist3(a, b) {
    const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  UI.update = function () {
    const s = VR.state;
    const focal = VR.focalPx();
    const ids = Object.keys(s.windows);

    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const st = s.windows[id];
      const pair = UI.els[id];
      if (!pair || !st.open) continue;

      let pos = st.pos, wMeters = st.w;
      const camL = VR.camL, camR = VR.camR;

      if (UI.theaterId === id) {
        const d = 1.15;
        pos = { x: VR.pos.x, y: VR.pos.y, z: VR.pos.z - d };
        wMeters = (0.94 * VR.eyeH / focal) * d;
      }

      const prL = VR.project(pos, camL, tmpL);
      const prR = VR.project(pos, camR, tmpR);
      const dist = Math.max(0.3, dist3(pos, camL.position));
      const px = (wMeters / dist) * focal;
      const scale = px / DESIGN[id];
      const zi = 1000 - Math.round(prL.depth * 500) + (st.z || 0);

      const apply = (el, pr) => {
        if (!el) return;
        if (pr.depth > 1 || pr.depth < -1 || scale < 0.02) { el.style.visibility = 'hidden'; return; }
        el.style.visibility = 'visible';
        const tf = 'translate(' + pr.x.toFixed(1) + 'px,' + pr.y.toFixed(1) + 'px) scale(' + scale.toFixed(3) + ') translate(-50%,-50%)';
        if (el._tf !== tf) { el.style.transform = tf; el._tf = tf; }
        el.style.zIndex = String(zi);
        el.classList.toggle('focus', UI.focusId === id);
      };
      apply(pair.L, prL);
      apply(pair.R, prR);
    }

    // دوك
    ['L', 'R'].forEach(side => {
      const d = UI.docks && UI.docks[side];
      if (!d) return;
      const avail = VR.eyeW - 16;
      const wpx = d.offsetWidth || 1;
      const k = Math.min(1, avail / wpx);
      if (d._k !== k) { d.style.transform = 'scale(' + k.toFixed(3) + ')'; d._k = k; }
      d.querySelectorAll('[data-k]').forEach(b => {
        const kk = b.dataset.k;
        let on = false;
        if (kk.startsWith('win:')) on = !!VR.state.windows[kk.slice(4)].open;
        else if (kk.startsWith('world:')) on = VR.state.world === kk.slice(6);
        else if (kk === 'act:passthrough') on = VR.state.passthrough;
        b.classList.toggle('on', on);
      });
    });
  };

  /* ---------------- التشغيل ---------------- */
  UI.init = function () {
    buildDock('L'); buildDock('R');
    UI.buildAll();
    UI.onWorldChange(VR.state.world);
    document.getElementById('btnTheaterExit').onclick = () => UI.theater(null);
    VR.onFrame(UI.update);
    setInterval(updateClock, 1000);
  };
})();
