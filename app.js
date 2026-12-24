/* ============================================================
   نظارة — نواة التطبيق: الحالة، المشهد ثلاثي الأبعاد، العوالم، العرض المزدوج
   ============================================================ */
(function () {
  'use strict';

  const VR = (window.VR = window.VR || {});

  /* ---------------- الحالة ---------------- */
  const defaults = {
    world: 'space',
    quality: 'smooth',
    stereo: true,
    ipd: 63,          // مم
    passthrough: false,
    dim: 0.35,        // تعتيم الكاميرا 0..1
    hands: false,
    dwell: 1200,      // مللي
    stepSens: 1.0,
    walk: true,
    gaze: true,
    ytId: 'aqz-KE-bpKQ',
    notes: 'اكتب هنا أي حاجة عايز تفتكرها…'
  };

  function loadState() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('vr-shell-state') || '{}'); } catch (e) {}
    const s = Object.assign({}, defaults, saved);
    s.windows = Object.assign({}, defaultWindows(), saved.windows || {});
    return s;
  }
  function defaultWindows() {
    return {
      youtube: { open: true,  pos: { x: -0.62, y: 0.26, z: -3.10 }, w: 2.00, z: 1 },
      clock:   { open: true,  pos: { x:  0.92, y: 0.60, z: -2.75 }, w: 0.95, z: 2 },
      notes:   { open: true,  pos: { x:  0.80, y: -0.34, z: -2.80 }, w: 1.35, z: 3 },
      photos:  { open: false, pos: { x: -0.60, y: -0.46, z: -2.60 }, w: 1.45, z: 4 },
      music:   { open: false, pos: { x:  0.05, y: 0.72, z: -3.30 }, w: 1.40, z: 5 },
      settings:{ open: false, pos: { x:  0.00, y: 0.00, z: -1.85 }, w: 1.30, z: 9 }
    };
  }
  VR.defaults = defaults;
  VR.state = loadState();
  VR.winMeta = defaultWindows();

  VR.save = function () {
    try { localStorage.setItem('vr-shell-state', JSON.stringify(VR.state)); } catch (e) {}
  };

  /* ---------------- ثلاثة ---------------- */
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  VR.renderer = renderer;
  VR.scene = scene;

  const FOV = 62;
  const camL = new THREE.PerspectiveCamera(FOV, 1, 0.05, 600);
  const camR = new THREE.PerspectiveCamera(FOV, 1, 0.05, 600);
  VR.camL = camL; VR.camR = camR;

  /* اتجاه الرأس */
  VR.headQ = new THREE.Quaternion();
  VR.baseQ = new THREE.Quaternion();       // تصحيح ميل الشاشة
  VR.calibQ = new THREE.Quaternion();      // التوسيط
  VR.pos = new THREE.Vector3(0, 0, 0);
  VR.rawQ = new THREE.Quaternion();
  VR.hasOrientation = false;

  const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
  const zee = new THREE.Vector3(0, 0, 1);

  VR.setOrientation = function (alpha, beta, gamma) {
    const orient = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    const o = THREE.MathUtils.degToRad(orient);
    const e = new THREE.Euler(beta, alpha, -gamma, 'YXZ');
    VR.rawQ.setFromEuler(e);
    VR.rawQ.multiply(q1);
    VR.rawQ.multiply(new THREE.Quaternion().setFromAxisAngle(zee, -o));
    VR.hasOrientation = true;
    VR.composeHead();
  };

  VR.composeHead = function () {
    // headQ = calib * raw  (التوسيط بيخلي اتجاهك الحالي هو الأمام)
    VR.headQ.copy(VR.calibQ).multiply(VR.rawQ);
  };

  VR.recenter = function () {
    VR.calibQ.copy(VR.rawQ).invert();
    VR.pos.set(0, 0, 0);
    VR.composeHead();
    if (window.UI) UI.toast('تم التوسيط ✔');
  };

  VR.yawOffset = 0;
  VR.pitchOffset = 0;

  /* ---------------- أدوات رسم ---------------- */
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    return t;
  }

  function noise(g, w, h, amount, alpha) {
    for (let i = 0; i < amount; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = Math.random() * 2 + 0.4;
      g.fillStyle = 'rgba(255,255,255,' + (Math.random() * alpha) + ')';
      g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
    }
  }

  /* ---------------- العوالم ---------------- */
  const worlds = {};
  VR.worlds = worlds;
  let activeGroup = null;

  /* 1) الفضاء */
  function buildSpace() {
    const g = new THREE.Group();

    const skyTex = canvasTex(512, 512, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, '#05030f'); gr.addColorStop(0.45, '#0b0a24');
      gr.addColorStop(0.7, '#1a0f36'); gr.addColorStop(1, '#03040c');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      // سُحب مجرية
      for (let i = 0; i < 60; i++) {
        const x = Math.random() * w, y = Math.random() * h, r = 40 + Math.random() * 120;
        const rg = c.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, 'rgba(120,90,220,0.12)');
        rg.addColorStop(1, 'rgba(120,90,220,0)');
        c.fillStyle = rg; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill();
      }
      noise(c, w, h, 420, 0.22);
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 24), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide }));
    g.add(sky);

    // نجوم
    const starGeo = new THREE.BufferGeometry();
    const N = 3200, arr = new Float32Array(N * 3), col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const r = 90 + Math.random() * 150;
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
      arr[i * 3] = r * Math.sin(ph) * Math.cos(th);
      arr[i * 3 + 1] = r * Math.cos(ph);
      arr[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const t = Math.random();
      col[i * 3] = 0.7 + t * 0.3; col[i * 3 + 1] = 0.8 + t * 0.2; col[i * 3 + 2] = 1;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const starTex = canvasTex(64, 64, (c, w, h) => {
      const rg = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.6)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = rg; c.fillRect(0, 0, w, h);
    });
    g.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 1.9, map: starTex, vertexColors: true, sizeAttenuation: true, transparent: true, opacity: 0.95, depthWrite: false, fog: false })));

    // كواكب
    const planet = (radius, dist, tex, x, y, z) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0.05 }));
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    const rockyTex = canvasTex(512, 256, (c, w, h) => {
      c.fillStyle = '#b06a3a'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        const x = Math.random() * w, y = Math.random() * h, r = 4 + Math.random() * 34;
        c.fillStyle = 'rgba(' + (120 + Math.random() * 90 | 0) + ',' + (60 + Math.random() * 60 | 0) + ',30,' + (0.15 + Math.random() * 0.35) + ')';
        c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill();
      }
    }, [1, 1]);
    const gasTex = canvasTex(512, 256, (c, w, h) => {
      for (let y = 0; y < h; y++) {
        const t = y / h;
        const r = 210 + Math.sin(t * 22) * 40, gg = 150 + Math.cos(t * 17) * 50, b = 90 + Math.sin(t * 9) * 40;
        c.fillStyle = 'rgb(' + (r | 0) + ',' + (gg | 0) + ',' + (b | 0) + ')';
        c.fillRect(0, y, w, 1);
      }
      noise(c, w, h, 600, 0.08);
    });
    const blueTex = canvasTex(512, 256, (c, w, h) => {
      c.fillStyle = '#2b5fa8'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        c.fillStyle = 'rgba(140,200,255,' + (0.05 + Math.random() * 0.18) + ')';
        const y = Math.random() * h;
        c.fillRect(0, y, w, 3 + Math.random() * 14);
      }
      noise(c, w, h, 500, 0.06);
    });
    const p1 = planet(4.2, 0, rockyTex, -26, 6, -62);
    const p2 = planet(7.0, 0, gasTex, 34, -6, -78);
    const p3 = planet(2.4, 0, blueTex, 12, 10, -46);

    // حلقات للكوكب الغازي
    const ring = new THREE.Mesh(new THREE.RingGeometry(9.4, 13.6, 96),
      new THREE.MeshBasicMaterial({ color: 0xf0d9a8, side: THREE.DoubleSide, transparent: true, opacity: 0.32 }));
    ring.rotation.x = Math.PI / 2.35; ring.position.copy(p2.position);
    g.add(ring);

    // شمس
    const sun = new THREE.Mesh(new THREE.SphereGeometry(6, 32, 24),
      new THREE.MeshBasicMaterial({ color: 0xfff2c8 }));
    sun.position.set(-58, 22, -120); g.add(sun);
    const glowTex = canvasTex(256, 256, (c, w, h) => {
      const rg = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      rg.addColorStop(0, 'rgba(255,240,200,0.9)'); rg.addColorStop(0.35, 'rgba(255,180,90,0.35)');
      rg.addColorStop(1, 'rgba(255,150,60,0)');
      c.fillStyle = rg; c.fillRect(0, 0, w, h);
    });
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    glow.scale.set(60, 60, 1); glow.position.copy(sun.position); g.add(glow);

    g.add(new THREE.AmbientLight(0x5566aa, 1.6));
    const dl = new THREE.DirectionalLight(0xfff0d0, 2.2); dl.position.set(-1, 0.6, -0.4); g.add(dl);
    const pl = new THREE.PointLight(0x88aaff, 1.2, 200); pl.position.set(20, 10, -30); g.add(pl);

    g.traverse(o => { if (o.material) { const m = Array.isArray(o.material) ? o.material : [o.material]; m.forEach(mm => { mm.fog = false; }); } });
    g.userData.tick = (t) => { p1.rotation.y = t * 0.05; p2.rotation.y = t * 0.03; p3.rotation.y = t * 0.07; ring.rotation.z = t * 0.01; };
    return g;
  }

  /* 2) العالم المصري */
  function buildEgypt() {
    const g = new THREE.Group();

    const skyTex = canvasTex(512, 512, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#0d1030'); gr.addColorStop(0.35, '#3a2a63');
      gr.addColorStop(0.62, '#c9603f'); gr.addColorStop(0.8, '#f2a35c'); gr.addColorStop(1, '#f7cf9a');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      // نجوم فوق
      for (let i = 0; i < 260; i++) {
        const x = Math.random() * w, y = Math.random() * h * 0.4;
        c.fillStyle = 'rgba(255,255,255,' + Math.random() * 0.8 + ')';
        c.fillRect(x, y, 1.4, 1.4);
      }
      const sunG = c.createRadialGradient(w * 0.72, h * 0.66, 0, w * 0.72, h * 0.66, 90);
      sunG.addColorStop(0, 'rgba(255,236,190,0.95)'); sunG.addColorStop(0.4, 'rgba(255,170,80,0.45)'); sunG.addColorStop(1, 'rgba(255,140,60,0)');
      c.fillStyle = sunG; c.beginPath(); c.arc(w * 0.72, h * 0.66, 90, 0, 6.283); c.fill();
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 24), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }));
    g.add(sky);

    const sandTex = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#d9ab6a'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2500; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        c.fillStyle = 'rgba(' + (180 + Math.random() * 60 | 0) + ',' + (140 + Math.random() * 50 | 0) + ',90,' + Math.random() * 0.5 + ')';
        c.beginPath(); c.arc(x, y, Math.random() * 2.4, 0, 6.283); c.fill();
      }
      for (let i = 0; i < 40; i++) {
        c.strokeStyle = 'rgba(160,115,65,0.25)'; c.lineWidth = 2 + Math.random() * 4;
        c.beginPath();
        const y = Math.random() * h;
        c.moveTo(0, y);
        c.bezierCurveTo(w * 0.3, y + 20, w * 0.6, y - 20, w, y + 10);
        c.stroke();
      }
    }, [26, 26]);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -1.75; g.add(ground);

    const stoneTex = canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#c8a26a'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) {
        for (let x = 0; x < w; x += 26) {
          c.fillStyle = 'rgba(' + (150 + Math.random() * 70 | 0) + ',' + (120 + Math.random() * 50 | 0) + ',80,0.55)';
          c.fillRect(x + (y / 16 % 2 ? 13 : 0), y, 24, 14);
        }
      }
      noise(c, w, h, 800, 0.12);
    }, [3, 6]);
    const pyrMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.95, flatShading: true });

    const pyr = (x, z, size, height) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(size, height, 4, 1), pyrMat);
      m.position.set(x, -1.75 + height / 2, z);
      m.rotation.y = Math.PI / 4;
      g.add(m);
      return m;
    };
    pyr(-16, -62, 18, 26);
    pyr(13, -82, 24, 34);
    pyr(-46, -96, 14, 20);

    // نخيل
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 1 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6b3a, roughness: 0.9, side: THREE.DoubleSide });
    const palm = (x, z, s) => {
      const t = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 4.6 * s, 7), trunkMat);
      trunk.position.y = 2.3 * s; t.add(trunk);
      for (let i = 0; i < 9; i++) {
        const a = i * (Math.PI * 2 / 9);
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.22 * s, 3.4 * s, 4, 1, true), leafMat);
        leaf.position.set(Math.cos(a) * 1.15 * s, 4.35 * s, Math.sin(a) * 1.15 * s);
        leaf.rotation.order = 'YXZ';
        leaf.rotation.y = -a;
        leaf.rotation.z = 1.15;
        t.add(leaf);
      }
      t.position.set(x, -1.75, z);
      g.add(t);
    };
    palm(-9, -24, 1.0); palm(8.5, -28, 0.85); palm(-16, -33, 1.15); palm(16, -36, 0.95);
    palm(-4, -38, 0.8); palm(4.5, -42, 0.9); palm(-26, -44, 1.05);

    // بيت حجري / حارة صغيرة
    const house = (x, z, w, h, d, color) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
      m.position.set(x, -1.75 + h / 2, z); g.add(m);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 1.08, 0.18, d * 1.08), new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 1 }));
      roof.position.set(x, -1.75 + h + 0.09, z); g.add(roof);
    };
    house(-22, -26, 7, 5.4, 6, 0xcbb188);
    house(-14, -29, 5.5, 4.2, 5, 0xd6bd95);
    house(18, -30, 6.5, 6.2, 6, 0xc3a97f);

    // مأذنة
    const min = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 9, 12), new THREE.MeshStandardMaterial({ color: 0xd8c7a4, roughness: 1 }));
    base.position.y = 4.5; min.add(base);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.4, 12), new THREE.MeshStandardMaterial({ color: 0x9c7a4a, roughness: 0.9 }));
    cap.position.y = 10.7; min.add(cap);
    min.position.set(26, -1.75, -34); g.add(min);

    // كثبان قريبة
    const duneMat = new THREE.MeshStandardMaterial({ color: 0xd9b47c, roughness: 1, flatShading: true });
    [[-14, -34, 9], [12, -30, 7], [-26, -50, 13], [22, -52, 11], [0, -26, 6]].forEach(([x, z, r]) => {
      const d = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), duneMat);
      d.position.set(x, -1.75 - r * 0.55, z); d.scale.set(1.5, 0.42, 1); g.add(d);
    });

    // دومات رملية بعيدة
    for (let i = 0; i < 14; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(18 + Math.random() * 22, 16, 10),
        new THREE.MeshStandardMaterial({ color: 0xd8b078, roughness: 1 }));
      const a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 90;
      d.position.set(Math.cos(a) * r, -6, Math.sin(a) * r);
      d.scale.y = 0.28; g.add(d);
    }

    g.add(new THREE.AmbientLight(0xffd9b0, 1.5));
    const sunL = new THREE.DirectionalLight(0xffb070, 2.6);
    sunL.position.set(30, 16, -50); g.add(sunL);
    const fill = new THREE.HemisphereLight(0x8899ff, 0xd8a060, 0.9); g.add(fill);
    return g;
  }

  /* 3) الأوضة */
  function buildRoom() {
    const g = new THREE.Group();

    const floorTex = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#6a4a30'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 56) {
        c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(0, y, w, 2);
        for (let x = 0; x < w; x += 116) {
          c.fillStyle = 'rgba(' + (105 + Math.random() * 55 | 0) + ',' + (72 + Math.random() * 34 | 0) + ',42,0.40)';
          c.fillRect(x + (y / 56 % 2 ? 58 : 0), y + 2, 114, 52);
        }
      }
    }, [4, 4]);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, -1.5, -3); g.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x5d5578, roughness: 0.96 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(22, 9), wallMat);
    back.position.set(0, 2.4, -6.2); g.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(22, 9), wallMat);
    left.position.set(-4.4, 2.4, -1); left.rotation.y = Math.PI / 2; g.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(22, 9), wallMat);
    right.position.set(4.4, 2.4, -1); right.rotation.y = -Math.PI / 2; g.add(right);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), new THREE.MeshStandardMaterial({ color: 0x241f33 }));
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 2.55, -3); g.add(ceil);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(22, 0.22, 0.1), new THREE.MeshStandardMaterial({ color: 0x2a2233 }));
    skirt.position.set(0, -1.39, -6.14); g.add(skirt);

    const nightTex = canvasTex(256, 256, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#060b22'); gr.addColorStop(0.7, '#16305e'); gr.addColorStop(1, '#0a1430');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 110; i++) {
        c.fillStyle = 'rgba(255,255,255,' + Math.random() + ')';
        c.fillRect(Math.random() * w, Math.random() * h * 0.75, 1.5, 1.5);
      }
      c.fillStyle = 'rgba(235,240,255,0.95)';
      c.beginPath(); c.arc(w * 0.72, h * 0.24, 15, 0, 6.283); c.fill();
      c.fillStyle = 'rgba(10,18,40,0.9)';
      for (let i = 0; i < 9; i++) {
        const bw = 14 + Math.random() * 20, bh = 20 + Math.random() * 40;
        c.fillRect(i * 28, h - bh, bw, bh);
      }
    });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.75), new THREE.MeshBasicMaterial({ map: nightTex }));
    win.position.set(-2.2, 0.75, -6.16); g.add(win);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x5b5175, roughness: 0.8 });
    [[2.72, 0.12, 0, 0.94], [2.72, 0.12, 0, -0.94], [0.12, 1.97, 1.3, 0], [0.12, 1.97, -1.3, 0]].forEach(([bw, bh, dx, dy]) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.1), frameMat);
      bar.position.set(-2.2 + dx, 0.75 + dy, -6.13); g.add(bar);
    });
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.75, 0.07), frameMat);
    mullion.position.set(-2.2, 0.75, -6.11); g.add(mullion);
    const mullion2 = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.07, 0.07), frameMat);
    mullion2.position.set(-2.2, 0.75, -6.11); g.add(mullion2);

    const sofaMat = new THREE.MeshStandardMaterial({ color: 0x4b5a76, roughness: 0.92 });
    const sofa = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.55, 1.5), sofaMat); base.position.y = 0.45; sofa.add(base);
    const backr = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.05, 0.34), sofaMat); backr.position.set(0, 1.15, -0.6); sofa.add(backr);
    [-2.05, 2.05].forEach(x => { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.8, 1.5), sofaMat); arm.position.set(x, 0.75, 0); sofa.add(arm); });
    [-0.95, 0.95].forEach(x => { const cu = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 1.3), new THREE.MeshStandardMaterial({ color: 0x5c6d8c, roughness: 0.95 })); cu.position.set(x, 0.82, 0.02); sofa.add(cu); });
    sofa.position.set(-0.2, -1.5, -5.3); g.add(sofa);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x593d28, roughness: 0.6, metalness: 0.05 });
    const table = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.11, 36), woodMat); top.position.y = 0.8; table.add(top);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.85, 16), woodMat); leg.position.y = 0.42; table.add(leg);
    table.position.set(-0.2, -1.5, -3.95); g.add(table);

    const rugTex = canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#6b3a4a'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(240,210,180,.35)'; c.lineWidth = 6;
      c.strokeRect(14, 14, w - 28, h - 28);
      c.strokeStyle = 'rgba(240,210,180,.22)'; c.lineWidth = 2;
      c.strokeRect(30, 30, w - 60, h - 60);
      for (let i = 0; i < 200; i++) { c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    });
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.2), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(-0.2, -1.48, -3.7); g.add(rug);

    const lamp = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 1.75, 10), new THREE.MeshStandardMaterial({ color: 0x2b2b33, metalness: 0.7, roughness: 0.35 }));
    stem.position.y = 0.87; lamp.add(stem);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 20), new THREE.MeshStandardMaterial({ color: 0x2b2b33, metalness: 0.7, roughness: 0.35 }));
    foot.position.y = 0.03; lamp.add(foot);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 0.62, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xffe6b8, emissive: 0xffb464, emissiveIntensity: 1.5, side: THREE.DoubleSide, roughness: 0.9 }));
    shade.position.y = 1.78; lamp.add(shade);
    lamp.position.set(2.9, -1.5, -5.1); g.add(lamp);

    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: 0.8 });
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 2.6), shelfMat);
      sh.position.set(-4.15, -0.5 + sIdx * 0.75, -3.9); g.add(sh);
    }
    const colors = [0x8a4b3a, 0x3a6b8a, 0x8a7b3a, 0x5a3a8a, 0x3a8a5f, 0x8a3a5a];
    for (let i = 0; i < 22; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42 + Math.random() * 0.2, 0.1),
        new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.9 }));
      b.position.set(-4.1, -0.28 + Math.floor(i / 8) * 0.75, -5.0 + (i % 8) * 0.26);
      b.rotation.z = 0.02 * (Math.random() - 0.5); g.add(b);
    }

    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.42, 18), new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.9 }));
    pot.position.set(3.6, -1.28, -5.6); g.add(pot);
    for (let i = 0; i < 9; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.95, 5),
        new THREE.MeshStandardMaterial({ color: 0x2f7a4a, roughness: 0.85 }));
      leaf.position.set(3.6 + (Math.random() - 0.5) * 0.35, -0.7 + Math.random() * 0.3, -5.6 + (Math.random() - 0.5) * 0.35);
      leaf.rotation.set((Math.random() - 0.5) * 0.6, Math.random() * 3, (Math.random() - 0.5) * 0.6);
      g.add(leaf);
    }

    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0xfff0d0 }));
    disc.rotation.x = Math.PI / 2; disc.position.set(0, 2.52, -4.6); g.add(disc);

    g.add(new THREE.AmbientLight(0xb9b0d6, 2.3));
    g.add(new THREE.HemisphereLight(0x9aa8ff, 0x3a2a20, 0.7));
    const lampLight = new THREE.PointLight(0xffb060, 11, 16, 2);
    lampLight.position.set(2.9, 0.35, -5.1); g.add(lampLight);
    const ceilLight = new THREE.PointLight(0xfff0d0, 10, 18, 2);
    ceilLight.position.set(0, 2.2, -4.6); g.add(ceilLight);
    const moon = new THREE.DirectionalLight(0x9fb8ff, 1.1);
    moon.position.set(-2.2, 2, -6); g.add(moon);

    g.userData.tick = (t) => {
      lampLight.intensity = 10.4 + Math.sin(t * 2.3) * 0.6 + Math.sin(t * 7.1) * 0.25;
    };
    return g;
  }

  worlds.space = buildSpace();
  worlds.egypt = buildEgypt();
  worlds.room = buildRoom();
  Object.keys(worlds).forEach(k => { worlds[k].visible = false; scene.add(worlds[k]); });

  const fogByWorld = {
    space: new THREE.FogExp2(0x05030f, 0.0012),
    egypt: new THREE.FogExp2(0xe6ad78, 0.0022),
    room: new THREE.FogExp2(0x141020, 0.012)
  };

  VR.setWorld = function (name, silent) {
    if (!worlds[name]) return;
    const doSwap = () => {
      if (activeGroup) activeGroup.visible = false;
      activeGroup = worlds[name];
      activeGroup.visible = !VR.state.passthrough;
      scene.fog = fogByWorld[name];
      VR.state.world = name;
      VR.save();
      if (window.UI) UI.onWorldChange(name);
    };
    if (silent) { doSwap(); return; }
    const fade = document.getElementById('fade');
    fade.style.opacity = '1';
    setTimeout(() => { doSwap(); setTimeout(() => { fade.style.opacity = '0'; }, 90); }, 330);
  };

  VR.setPassthrough = function (on) {
    VR.state.passthrough = !!on;
    document.body.classList.toggle('passthrough', VR.state.passthrough);
    if (activeGroup) activeGroup.visible = !VR.state.passthrough;
    applyDim();
    VR.save();
    if (window.UI) UI.onStateChange();
  };

  function applyDim() {
    const v = document.getElementById('cam');
    v.style.filter = 'brightness(' + Math.max(0.05, 1 - VR.state.dim * 0.95) + ') saturate(1.05)';
  }
  VR.applyDim = applyDim;

  /* ---------------- الكاميرا الخلفية ---------------- */
  let stream = null;
  VR.startCamera = async function () {
    if (stream) return stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      const v = document.getElementById('cam');
      v.srcObject = stream;
      await v.play().catch(() => {});
      VR.cameraReady = true;
      return stream;
    } catch (e) {
      VR.cameraReady = false;
      if (window.UI) UI.toast('مش قادر أفتح الكاميرا — الباص ثرو والتحكم بالإيد هيقف');
      return null;
    }
  };

  /* ---------------- العرض ---------------- */
  let W = 1, H = 1;
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    renderer.setSize(W, H, false);
    const stereo = VR.state.stereo;
    const aspect = stereo ? (W / 2) / H : W / H;
    camL.aspect = aspect; camR.aspect = aspect;
    camL.updateProjectionMatrix(); camR.updateProjectionMatrix();
    VR.eyeW = stereo ? W / 2 : W; VR.eyeH = H;
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));

  const _v = new THREE.Vector3(), _right = new THREE.Vector3(), _fwd = new THREE.Vector3();
  const hooks = [];
  VR.onFrame = fn => hooks.push(fn);

  VR.project = function (p, cam, out) {
    _v.set(p.x, p.y, p.z).project(cam);
    out.x = (_v.x * 0.5 + 0.5) * VR.eyeW;
    out.y = (-_v.y * 0.5 + 0.5) * VR.eyeH;
    out.depth = _v.z;
    return out;
  };

  VR.focalPx = function () { return (VR.eyeH / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2)); };

  let last = performance.now(), t0 = last;
  VR.frame = 0;

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = (now - t0) / 1000;
    VR.frame++;

    // رأس
    if (!VR.hasOrientation && (VR.yawOffset || VR.pitchOffset)) {
      const e = new THREE.Euler(VR.pitchOffset, VR.yawOffset, 0, 'YXZ');
      VR.rawQ.setFromEuler(e);
      VR.composeHead();
    }
    camL.quaternion.copy(VR.headQ);
    camR.quaternion.copy(VR.headQ);

    // خطوة
    if (VR.stepOffset) {
      _fwd.set(0, 0, -1).applyQuaternion(VR.headQ); _fwd.y = 0; _fwd.normalize();
      VR.pos.addScaledVector(_fwd, VR.stepOffset);
      VR.stepOffset *= 0.0;
    }
    VR.pos.x = THREE.MathUtils.clamp(VR.pos.x, -40, 40);
    VR.pos.z = THREE.MathUtils.clamp(VR.pos.z, -60, 20);

    // إزاحة العينين
    const ipdM = VR.state.ipd / 1000;
    _right.set(1, 0, 0).applyQuaternion(VR.headQ);
    camL.position.copy(VR.pos).addScaledVector(_right, -ipdM / 2);
    camR.position.copy(VR.pos).addScaledVector(_right, ipdM / 2);
    camL.updateMatrixWorld(true); camR.updateMatrixWorld(true);

    if (activeGroup && activeGroup.userData.tick) activeGroup.userData.tick(t);

    renderer.clear();
    if (VR.state.stereo) {
      renderer.setScissorTest(true);
      renderer.setViewport(0, 0, W / 2, H); renderer.setScissor(0, 0, W / 2, H);
      renderer.render(scene, camL);
      renderer.setViewport(W / 2, 0, W / 2, H); renderer.setScissor(W / 2, 0, W / 2, H);
      renderer.render(scene, camR);
      renderer.setScissorTest(false);
    } else {
      renderer.setViewport(0, 0, W, H);
      renderer.render(scene, camL);
    }

    for (let i = 0; i < hooks.length; i++) hooks[i](dt, t);
    requestAnimationFrame(loop);
  }

  VR.setStereo = function (on) {
    VR.state.stereo = !!on;
    document.body.classList.toggle('mono', !on);
    resize();
    VR.save();
    if (window.UI) UI.onStateChange();
  };

  VR.init = function () {
    VR.renderer.setPixelRatio(VR.state.quality === 'high' ? Math.min(window.devicePixelRatio||1,1.8) : 1);
    resize();
    applyDim();
    document.body.classList.toggle('mono', !VR.state.stereo);
    const w = VR.state.world in worlds ? VR.state.world : 'space';
    if (activeGroup) activeGroup.visible = false;
    activeGroup = worlds[w]; activeGroup.visible = !VR.state.passthrough;
    scene.fog = fogByWorld[w];
    document.body.classList.toggle('passthrough', VR.state.passthrough);
    requestAnimationFrame(loop);
  };
})();
