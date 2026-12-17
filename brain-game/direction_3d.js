// ==========================================================
// 🏙️ 편의점 가기 — 진짜 3D 장면 (Three.js · WebGL)
// 햇빛·그림자·안개·벽돌 질감이 있는 1인칭 사거리. 거리를 한 번 지어 두고 카메라만 움직여 그린다.
// 폰이 WebGL을 못 쓰거나 걸음이 뚝뚝 끊길 만큼 느리면 스스로 꺼지고,
// 그때는 direction_scene.js(캔버스 그림)가 같은 거리를 대신 그린다.
//   DIR_3D.attach(view, 캔버스, 준비되면 부를 함수) · DIR_3D.isReady(캔버스) · DIR_3D.render(편의점쪽, 시드, 카메라)
// 세상 좌표: x 오른쪽, y 위, z 앞(처음 바라보는 쪽). three.js 안에서는 z만 뒤집어(-z) 놓는다.
// ==========================================================
(function () {
  const SCRIPT_URL = (document.currentScript && document.currentScript.src) || location.href;
  const THREE_URL = new URL('vendor/three.module.min.js', SCRIPT_URL).href;
  const MODE_KEY = 'dir3dMode';             // {"off": 꺼 둔 시각} 또는 "on"(시험용으로 항상 켬)
  const RETRY_AFTER_MS = 3 * 864e5;         // 느려서 꺼 둔 뒤 3일이 지나면 다시 시도
  const SLOW_FRAME_MS = 55, SLOW_CHECK_FRAMES = 24;
  const CURB_H = 0.14, EYE_FOCAL = 0.55, HORIZON = 0.40;

  let THREE = null, loading = null, renderer = null, scene = null, camera = null, city = null;
  let state = 'idle';                       // idle → loading → ready, 문제가 생기면 off
  let sceneKey = '', viewEl = null, fallbackCv = null, lastFrameAt = 0, frameGaps = [];
  let geo = null, doors = [];
  const texCache = new Map(), matCache = new Map();
  const api = { lastError: null };

  // ---------------- 켜기·끄기 ----------------
  function readMode() {
    try {
      const raw = localStorage.getItem(MODE_KEY);
      if (raw === 'on') return 'on';
      const v = raw ? JSON.parse(raw) : null;
      if (v && v.off && Date.now() - v.off < RETRY_AFTER_MS) return 'off';
    } catch (e) { /* 저장소를 못 쓰면 기본값으로 */ }
    return 'auto';
  }
  function rememberOff() {
    try { localStorage.setItem(MODE_KEY, JSON.stringify({ off: Date.now() })); } catch (e) { /* 저장 못 해도 이번에는 꺼진 채로 둔다 */ }
  }
  function webglOk() {
    try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }
  function turnOff(reason, remember) {
    api.lastError = reason;
    state = 'off';
    if (remember) rememberOff();
    if (renderer) renderer.domElement.style.display = 'none';
    if (fallbackCv) fallbackCv.style.visibility = '';
  }

  function ensureLoaded() {
    if (!loading) {
      const font = (document.fonts && document.fonts.load) ? document.fonts.load("900 48px 'Jua'").catch(() => null) : Promise.resolve();
      loading = Promise.all([import(THREE_URL), font]).then(([mod]) => { THREE = mod; });
    }
    return loading;
  }

  function attach(view, cv, onReady) {
    viewEl = view; fallbackCv = cv;
    if (state === 'off' || readMode() === 'off' || !webglOk()) { if (state !== 'off') turnOff('unsupported-or-slow', false); return; }
    state = state === 'ready' ? 'ready' : 'loading';
    ensureLoaded().then(() => {
      if (state === 'off' || viewEl !== view) return;
      mount(view, cv);
      state = 'ready';
      if (onReady) onReady();
    }).catch(err => turnOff('load: ' + ((err && err.message) || err), false));
  }

  function mount(view, cv) {
    if (!renderer) createWorld();
    const el = renderer.domElement;
    el.className = 'dr-cv dr-gl';
    el.style.display = '';
    cv.insertAdjacentElement('afterend', el);
    resize();
    cv.style.visibility = 'hidden';
  }

  function resize() {
    const w = Math.max(1, viewEl.clientWidth), h = Math.max(1, viewEl.clientHeight);
    const size = renderer.getSize(new THREE.Vector2());
    if (size.x === w && size.y === h) return;
    renderer.setSize(w, h, false);
    // 캔버스 그림과 같은 화각: 초점거리 0.55W, 지평선은 위에서 40% (렌즈를 아래로 민 것처럼 세로선은 곧게)
    const f = EYE_FOCAL * w, full = 2 * (1 - HORIZON) * h;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan((full / 2) / f));
    camera.aspect = w / full;
    camera.setViewOffset(w, full, 0, full / 2 - HORIZON * h, w, h);
    camera.updateProjectionMatrix();
  }

  function isReady(cv) {
    return state === 'ready' && cv === fallbackCv && renderer && renderer.domElement.isConnected;
  }

  // 그리면 true, 3D가 꺼져서 못 그리면 false (그때는 캔버스 그림이 대신 그린다)
  function render(storeSide, seed, cam) {
    if (state !== 'ready') return false;
    try {
      const key = `${storeSide}|${seed}`;
      if (key !== sceneKey) { buildCity(storeSide, seed); sceneKey = key; }
      resize();
      const c = Object.assign({ x: 0, y: 1.75, z: 0, yaw: 0, doorOpen: 0 }, cam || {});
      camera.position.set(c.x, c.y, -c.z);
      camera.rotation.set(0, -c.yaw, 0, 'YXZ');
      doors.forEach(d => { d.mesh.position.x = d.baseX + d.dir * d.slide * (c.doorOpen || 0); });
      renderer.render(scene, camera);
      watchSpeed();
      return state === 'ready';
    } catch (err) {
      turnOff('render: ' + ((err && err.message) || err), false);
      return false;
    }
  }

  // 걸음 애니메이션이 뚝뚝 끊길 만큼 느리면(평균 55ms 넘게 걸리면) 3D를 끄고 캔버스 그림으로 돌아간다
  function watchSpeed() {
    const now = performance.now(), gap = now - lastFrameAt;
    lastFrameAt = now;
    if (gap <= 0 || gap > 400) return;
    frameGaps.push(gap);
    if (frameGaps.length < SLOW_CHECK_FRAMES) return;
    const avg = frameGaps.reduce((a, b) => a + b, 0) / frameGaps.length;
    frameGaps = [];
    if (avg > SLOW_FRAME_MS && readMode() !== 'on') turnOff(`slow ${Math.round(avg)}ms`, true);
  }

  // ---------------- 재료(질감·색) ----------------
  const W3 = (x, y, z) => [x, y, -z];
  function cached(map, key, make) { if (!map.has(key)) map.set(key, make()); return map.get(key); }
  function std(color, opts) {
    return cached(matCache, 'std:' + color + JSON.stringify(opts || {}), () => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, metalness: 0 }, opts || {})));
  }
  function canvasTex(key, w, h, draw, repeat) {
    return cached(texCache, key, () => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    });
  }
  function repeated(baseKey, base, ru, rv) {
    return cached(texCache, `${baseKey}@${ru}x${rv}`, () => { const t = base.clone(); t.repeat.set(ru, rv); t.needsUpdate = true; return t; });
  }
  // 창문 한 칸(폭 2.4m × 한 층 3m): 벽 결, 창틀, 하늘이 비친 유리, 창살, 창턱
  function facadeTex(color) {
    return canvasTex('facade:' + color, 256, 320, (g, w, h) => {
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(15,23,42,.045)'; for (let y = 6; y < h; y += 14) g.fillRect(0, y, w, 2);
      g.fillStyle = 'rgba(15,23,42,.13)'; g.fillRect(0, h - 20, w, 20);
      const x0 = 38, y0 = 46, ww = w - 76, wh = h - 112;
      g.fillStyle = '#E8ECF1'; g.fillRect(x0 - 9, y0 - 9, ww + 18, wh + 18);
      const gl = g.createLinearGradient(x0, y0, x0 + ww * 0.6, y0 + wh);
      gl.addColorStop(0, '#D6F0FF'); gl.addColorStop(0.45, '#7CBDEB'); gl.addColorStop(1, '#2D6B9B');
      g.fillStyle = gl; g.fillRect(x0, y0, ww, wh);
      g.fillStyle = 'rgba(255,255,255,.38)';
      g.beginPath(); g.moveTo(x0 + ww * 0.18, y0); g.lineTo(x0 + ww * 0.42, y0); g.lineTo(x0 + ww * 0.12, y0 + wh); g.lineTo(x0, y0 + wh); g.lineTo(x0, y0 + wh * 0.55); g.closePath(); g.fill();
      g.fillStyle = '#CBD5E1'; g.fillRect(x0 + ww / 2 - 3, y0, 6, wh); g.fillRect(x0, y0 + wh * 0.62, ww, 5);
      g.fillStyle = 'rgba(15,23,42,.28)'; g.fillRect(x0 - 12, y0 + wh + 9, ww + 24, 7);
    }, true);
  }
  function facadeMat(color, ru, rv) {
    return cached(matCache, `fac:${color}:${ru}:${rv}`, () => new THREE.MeshStandardMaterial({ map: repeated('facade:' + color, facadeTex(color), ru, rv), roughness: 0.8 }));
  }
  function noiseTex(key, base, dots, size, alpha) {
    return canvasTex(key, size, size, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      let a = 7; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
      for (let i = 0; i < w * h * 0.06; i++) { g.fillStyle = dots[Math.floor(rnd() * dots.length)]; g.globalAlpha = alpha * rnd(); g.fillRect(rnd() * w, rnd() * h, 2, 2); }
      g.globalAlpha = 1;
    }, true);
  }
  function pavingTex() {
    return canvasTex('paving', 256, 256, (g, w, h) => {
      const cols = ['#E9E3D3', '#E2DAC6', '#EDE8DA', '#DDD4BF'];
      let a = 11; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = cols[Math.floor(rnd() * cols.length)]; g.fillRect(x * 128, y * 128, 128, 128); }
      g.fillStyle = 'rgba(110,98,78,.45)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 128, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(128, 0, 3, h);
    }, true);
  }
  // 편의점 안: 천장 조명, 선반 세 줄, 알록달록한 물건들 (밝게 빛나 보이도록 emissive)
  function interiorMat(bays) {
    return cached(matCache, 'inside:' + bays, () => {
      const base = canvasTex('inside', 256, 256, (g, w, h) => {
        g.fillStyle = '#FFF4D2'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#FFFFFF'; for (let x = 16; x < w; x += 64) g.fillRect(x, 10, 40, 8);
        const items = ['#EF4444', '#F59E0B', '#22C55E', '#3B82F6', '#EC4899', '#A855F7', '#FACC15', '#14B8A6'];
        let a = 5; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
        [70, 128, 186].forEach(sy => {
          g.fillStyle = '#CBD5E1'; g.fillRect(8, sy + 34, w - 16, 6);
          for (let x = 12; x < w - 20; x += 14 + rnd() * 8) { g.fillStyle = items[Math.floor(rnd() * items.length)]; const ih = 18 + rnd() * 16; g.fillRect(x, sy + 34 - ih, 10, ih); }
        });
        g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(40, 0); g.lineTo(90, 0); g.lineTo(30, h); g.lineTo(0, h); g.lineTo(0, 140); g.closePath(); g.fill();
      }, true);
      const front = repeated('inside', base, bays, 1);
      return {
        front: new THREE.MeshStandardMaterial({ map: front, emissive: '#ffffff', emissiveMap: front, emissiveIntensity: 0.55, roughness: 0.25 }),
        side: std('#E2E8F0'),
      };
    });
  }

  function signMat(text, bg, fg) {
    return cached(matCache, `sign:${text}:${bg}`, () => {
      const tex = canvasTex(`sign:${text}:${bg}`, 512, 128, (g, w, h) => {
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 0, w, 8);
        g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
        let fs = 84; g.font = `900 ${fs}px 'Jua', sans-serif`;
        while (g.measureText(text).width > w * 0.9 && fs > 30) { fs -= 4; g.font = `900 ${fs}px 'Jua', sans-serif`; }
        g.fillText(text, w / 2, h / 2 + 4);
      });
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.22 });
    });
  }

  // ---------------- 모양 만들기 도우미 (세상 좌표로 받는다) ----------------
  function mesh(geometry, material, cast) { const m = new THREE.Mesh(geometry, material); m.castShadow = Boolean(cast); m.receiveShadow = true; return m; }
  function box(parent, x0, x1, y0, y1, z0, z1, material, cast = true) {
    const m = mesh(geo.box, material, cast);
    m.scale.set(x1 - x0, y1 - y0, z1 - z0);
    m.position.set(...W3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
    parent.add(m); return m;
  }
  function flats(parent, rects, y, material) {
    const im = new THREE.InstancedMesh(geo.plane, material, rects.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    const p = new THREE.Vector3(), s = new THREE.Vector3();
    rects.forEach(([x0, x1, z0, z1], i) => { p.set(...W3((x0 + x1) / 2, y, (z0 + z1) / 2)); s.set(x1 - x0, z1 - z0, 1); m4.compose(p, q, s); im.setMatrixAt(i, m4); });
    im.receiveShadow = true; im.frustumCulled = false;
    parent.add(im); return im;
  }
  // 건물 한 면에 붙는 묶음: 그룹 안에서 x는 면을 바깥에서 볼 때 오른쪽, z는 바깥쪽
  function faceGroup(parent, b, face) {
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    const f = face === 'S' ? { x: cx, z: b.z0, nx: 0, nz: -1, w: b.x1 - b.x0 }
      : face === 'N' ? { x: cx, z: b.z1, nx: 0, nz: 1, w: b.x1 - b.x0 }
        : face === 'W' ? { x: b.x0, z: cz, nx: -1, nz: 0, w: b.z1 - b.z0 }
          : { x: b.x1, z: cz, nx: 1, nz: 0, w: b.z1 - b.z0 };
    const grp = new THREE.Group();
    grp.position.set(...W3(f.x, 0, f.z));
    grp.rotation.y = Math.atan2(f.nx, -f.nz);
    parent.add(grp);
    return { grp, w: f.w };
  }
  function lbox(grp, x0, x1, y0, y1, z0, z1, material, cast = false) {
    const m = mesh(geo.box, material, cast);
    m.scale.set(x1 - x0, y1 - y0, z1 - z0);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    grp.add(m); return m;
  }

  // ---------------- 고정된 거리: 하늘·땅·도로·나무·가로등·신호등 ----------------
  function createWorld() {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;   // 해와 건물은 움직이지 않으니 그림자는 거리를 새로 지을 때만 다시 계산
    renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); turnOff('context-lost', false); });

    geo = {
      box: new THREE.BoxGeometry(1, 1, 1), plane: new THREE.PlaneGeometry(1, 1),
      trunk: new THREE.CylinderGeometry(0.11, 0.17, 1, 8), leaf: new THREE.IcosahedronGeometry(1, 1),
      pole: new THREE.CylinderGeometry(0.07, 0.09, 1, 10), wheel: new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14),
    };
    scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#D8EEFB', 70, 260);
    camera = new THREE.PerspectiveCamera(90, 1, 0.1, 600);
    camera.rotation.order = 'YXZ';

    addSky();
    addLights();
    addGround();
    addStreetFurniture();
    renderer.compile(scene, camera);
  }

  function addSky() {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { top: { value: new THREE.Color('#1D6FEF') }, mid: { value: new THREE.Color('#5BB6FF') }, low: { value: new THREE.Color('#DDF4FF') } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 vP;',
        'void main() {',
        '  float h = max(vP.y, 0.0);',
        '  vec3 c = mix(low, mid, smoothstep(0.0, 0.16, h));',
        '  c = mix(c, top, smoothstep(0.16, 0.75, h));',
        '  gl_FragColor = vec4(c, 1.0);',
        '  #include <colorspace_fragment>',
        '}',
      ].join('\n'),
    }));
    sky.renderOrder = -1;
    scene.add(sky);

    const cloudTex = canvasTex('cloud', 256, 128, (g) => {
      [[70, 78, 44], [128, 62, 56], [188, 80, 40], [110, 90, 40], [160, 92, 36]].forEach(([x, y, r]) => {
        const rg = g.createRadialGradient(x, y, r * 0.2, x, y, r);
        rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.7, 'rgba(255,255,255,.92)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      });
    });
    const cloudMat = new THREE.SpriteMaterial({ map: cloudTex, fog: false, depthWrite: false, transparent: true });
    [[0.25, 118, 1.0], [-0.35, 140, 0.8], [0.9, 105, 1.1], [1.7, 128, 1.2], [2.5, 112, 0.9], [3.2, 135, 1.1], [4.1, 120, 0.85], [4.9, 100, 1.0], [5.6, 130, 0.9]].forEach(([ang, y, s]) => {
      const sp = new THREE.Sprite(cloudMat);
      sp.position.set(Math.sin(ang) * 300, y, -Math.cos(ang) * 300);
      sp.scale.set(120 * s, 60 * s, 1);
      scene.add(sp);
    });
    // 여의도 원경 빌딩숲 (안개에 살짝 묻힘) + 63빌딩 황금 타워
    const far = new THREE.Group();
    const farCols = ['#9CC6EE', '#86B7E6', '#A9B8F0', '#7FA9DD'];
    for (let i = 0; i < 26; i++) {
      const ang = (i / 26) * Math.PI * 2 + 0.13, r = 150 + (i * 37) % 60, w = 10 + (i * 7) % 12, h = 26 + (i * 23) % 48;
      const x = Math.sin(ang) * r, z = Math.cos(ang) * r;
      box(far, x - w / 2, x + w / 2, 0, h, z - w / 2, z + w / 2, std(farCols[i % farCols.length], { roughness: 0.4, metalness: 0.2 }), false);
    }
    box(far, 26, 38, 0, 92, 196, 206, std('#E9B949', { roughness: 0.3, metalness: 0.6 }), false);
    scene.add(far);
  }

  function addLights() {
    scene.add(new THREE.HemisphereLight('#DDEFFF', '#C2B69B', 1.75));
    const sun = new THREE.DirectionalLight('#FFF1D2', 2.6);
    sun.position.set(...W3(34, 48, 24));
    sun.target.position.set(...W3(0, 0, 8));
    sun.castShadow = true;
    const big = renderer.capabilities.maxTextureSize >= 4096;
    sun.shadow.mapSize.set(big ? 2048 : 1024, big ? 2048 : 1024);
    Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 160 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
    const glow = canvasTex('sunglow', 128, 128, (g) => {
      const rg = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      rg.addColorStop(0, 'rgba(255,253,235,1)'); rg.addColorStop(0.25, 'rgba(255,244,180,.7)'); rg.addColorStop(1, 'rgba(255,240,160,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    });
    const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    sunSprite.position.copy(sun.position).normalize().multiplyScalar(380);
    sunSprite.scale.set(110, 110, 1);
    scene.add(sunSprite);
  }

  function addGround() {
    const { IZ, RW } = window.DIR_SCENE;
    const g = new THREE.Group();
    // 아스팔트 (넓게 한 장)
    const asphalt = repeated('asphalt', noiseTex('asphalt', '#56657A', ['#3E4A5C', '#6B7A8F', '#4A576B'], 256, 0.55), 70, 70);
    const road = mesh(geo.plane, new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.95 }));
    road.rotation.x = -Math.PI / 2; road.scale.set(260, 260, 1); road.position.set(0, 0, -IZ);
    g.add(road);
    // 네 귀퉁이 인도(연석만큼 높음): 윗면은 보도블록, 옆면은 연석 색
    const curb = std('#D9D5CB', { roughness: 0.9 });
    const L = 130;
    [[RW, L, IZ + RW, L], [-L, -RW, IZ + RW, L], [RW, L, -L, IZ - RW], [-L, -RW, -L, IZ - RW]].forEach(([x0, x1, z0, z1], i) => {
      const top = new THREE.MeshStandardMaterial({ map: repeated('paving', pavingTex(), (x1 - x0) / 1.6, (z1 - z0) / 1.6), roughness: 0.92 });
      const m = mesh(geo.box, [curb, curb, top, curb, curb, curb]);
      m.scale.set(x1 - x0, CURB_H, z1 - z0); m.position.set(...W3((x0 + x1) / 2, CURB_H / 2, (z0 + z1) / 2));
      m.name = 'sidewalk' + i;
      g.add(m);
      // 길 쪽 하얀 연석 테
      const edge = std('#F3F1EA', { roughness: 0.8 });
      const right = x0 > 0, front = z0 > IZ, T = 0.28;
      const [ex0, ex1] = right ? [x0, x0 + T] : [x1 - T, x1];   // 남북 도로 쪽 테
      const [ez0, ez1] = front ? [z0, z0 + T] : [z1 - T, z1];   // 동서 도로 쪽 테
      box(g, ex0, ex1, 0, CURB_H + 0.02, z0, z1, edge, false);
      box(g, x0, x1, 0, CURB_H + 0.02, ez0, ez1, edge, false);
    });
    // 노면 표시 (흰색·노란색): 살짝 띄우고 깊이 밀림 방지
    const paint = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const white = [], yellow = [];
    for (let z = -60; z <= 60; z += 3.2) if (!(z > IZ - RW - 1.4 && z < IZ + RW + 0.6)) yellow.push([-0.11, 0.11, z, z + 1.6]);
    for (let x = -60; x <= 60; x += 3.2) if (!(x > -RW - 1.4 && x < RW + 0.6)) yellow.push([x, x + 1.6, IZ - 0.11, IZ + 0.11]);
    for (const s of [-1, 1]) {
      const e = s * (RW - 0.22);
      white.push([e - 0.06, e + 0.06, -60, IZ - RW - 1.8], [e - 0.06, e + 0.06, IZ + RW + 1.8, 60]);
      white.push([-60, -RW - 1.8, IZ + e - 0.06, IZ + e + 0.06], [RW + 1.8, 60, IZ + e - 0.06, IZ + e + 0.06]);
    }
    white.push([0.2, RW - 0.3, IZ - RW - 2.05, IZ - RW - 1.85], [-RW + 0.3, -0.2, IZ + RW + 1.85, IZ + RW + 2.05]);
    for (let i = -2; i <= 2; i++) {
      const s = i * 1.05;
      white.push([s - 0.3, s + 0.3, IZ + RW + 0.25, IZ + RW + 1.45], [s - 0.3, s + 0.3, IZ - RW - 1.45, IZ - RW - 0.25]);
      white.push([-RW - 1.45, -RW - 0.25, IZ + s - 0.3, IZ + s + 0.3], [RW + 0.25, RW + 1.45, IZ + s - 0.3, IZ + s + 0.3]);
    }
    flats(g, white, 0.012, paint('#F8FAFC'));
    flats(g, yellow, 0.012, paint('#FACC15'));
    scene.add(g);
  }

  function addStreetFurniture() {
    const { IZ, RW } = window.DIR_SCENE;
    const { trees, lamps } = window.DIR_SCENE.layout('up', 1);
    const g = new THREE.Group();
    const bark = std('#7C4A1E'), leaves = ['#15803D', '#22A355', '#2FBF68'].map(c => std(c, { flatShading: true, roughness: 0.9 }));
    trees.forEach((t, i) => {
      const tr = mesh(geo.trunk, bark, true); tr.scale.set(1, 2.3, 1); tr.position.set(...W3(t.x, CURB_H + 1.15, t.z)); g.add(tr);
      [[0, 2.9, 0, 1.25], [-0.6, 2.6, 0.3, 0.85], [0.6, 2.7, -0.25, 0.9], [0.1, 3.45, 0.1, 0.8]].forEach(([dx, y, dz, r], k) => {
        const lf = mesh(geo.leaf, leaves[(i + k) % leaves.length], true);
        lf.scale.setScalar(r); lf.position.set(...W3(t.x + dx, CURB_H + y, t.z + dz)); lf.rotation.y = i + k;
        g.add(lf);
      });
    });
    const metal = std('#475569', { roughness: 0.5, metalness: 0.6 }), bulb = std('#FFF7D6', { emissive: '#FFE9A8', emissiveIntensity: 1.4 });
    lamps.forEach(l => {
      const p = mesh(geo.pole, metal, true); p.scale.set(1, 4.6, 1); p.position.set(...W3(l.x, CURB_H + 2.3, l.z)); g.add(p);
      const armTo = l.x > 0 ? l.x - 1.1 : l.x + 1.1;
      box(g, Math.min(l.x, armTo), Math.max(l.x, armTo), CURB_H + 4.55, CURB_H + 4.65, l.z - 0.05, l.z + 0.05, metal);
      box(g, armTo - 0.28, armTo + 0.28, CURB_H + 4.4, CURB_H + 4.58, l.z - 0.16, l.z + 0.16, bulb, false);
    });
    // 사거리 네 모퉁이 신호등 (초록불)
    const black = std('#1F2937', { roughness: 0.6 }), green = std('#22C55E', { emissive: '#22C55E', emissiveIntensity: 1.6 }), off = std('#374151');
    [[RW + 0.7, IZ - RW - 0.7], [-RW - 0.7, IZ - RW - 0.7], [RW + 0.7, IZ + RW + 0.7], [-RW - 0.7, IZ + RW + 0.7]].forEach(([x, z]) => {
      const p = mesh(geo.pole, black, true); p.scale.set(1, 3.4, 1); p.position.set(...W3(x, CURB_H + 1.7, z)); g.add(p);
      const facing = -1;  // 신호등 불빛은 처음 서 있는 쪽(내 쪽)을 본다
      box(g, x - 0.2, x + 0.2, CURB_H + 3.0, CURB_H + 4.0, z - 0.15, z + 0.15, black);
      [[CURB_H + 3.78, off], [CURB_H + 3.5, off], [CURB_H + 3.22, green]].forEach(([y, m]) => box(g, x - 0.1, x + 0.1, y - 0.1, y + 0.1, z + facing * 0.15, z + facing * 0.2, m, false));
    });
    scene.add(g);
  }

  // ---------------- 문제마다 바뀌는 것: 건물 색·간판·편의점 자리·주차된 차 ----------------
  function buildCity(storeSide, seed) {
    if (city) scene.remove(city);
    city = new THREE.Group();
    doors = [];
    const { buildings, cars } = window.DIR_SCENE.layout(storeSide, seed);
    buildings.forEach(b => addBuilding(b));
    cars.forEach(c => addCar(c));
    scene.add(city);
    renderer.shadowMap.needsUpdate = true;
  }

  function addBuilding(b) {
    const w = b.x1 - b.x0, d = b.z1 - b.z0, h = b.h;
    const floors = Math.max(2, Math.round(h / 3));
    const fW = facadeMat(b.col, Math.max(1, Math.round(w / 2.4)), floors), fD = facadeMat(b.col, Math.max(1, Math.round(d / 2.4)), floors);
    const roof = std('#A3ADBB', { roughness: 0.95 });
    // BoxGeometry 면 순서: +x, -x, +y, -y, +z, -z
    const m = mesh(geo.box, [fD, fD, roof, roof, fW, fW], true);
    m.scale.set(w, h, d); m.position.set(...W3((b.x0 + b.x1) / 2, h / 2, (b.z0 + b.z1) / 2));
    city.add(m);
    // 옥상 난간과 실외기
    const rim = std('#64748B', { roughness: 0.8 });
    box(city, b.x0, b.x1, h, h + 0.3, b.z0, b.z0 + 0.22, rim); box(city, b.x0, b.x1, h, h + 0.3, b.z1 - 0.22, b.z1, rim);
    box(city, b.x0, b.x0 + 0.22, h, h + 0.3, b.z0, b.z1, rim); box(city, b.x1 - 0.22, b.x1, h, h + 0.3, b.z0, b.z1, rim);
    const ax = b.x0 + w * 0.3, az = b.z0 + d * 0.6;
    box(city, ax - 0.6, ax + 0.6, h, h + 0.8, az - 0.5, az + 0.5, std('#CBD5E1', { roughness: 0.6, metalness: 0.3 }));
    if (b.isStore) {
      storeFront(b, b.signFace);
      // 길모퉁이 편의점은 큰길 쪽 옆면에도 간판을 단다
      if (b.signFace === 'S' && b.x0 > 0 && b.x0 < 6) storeFront(b, 'W');
      if (b.signFace === 'S' && b.x1 < 0 && b.x1 > -6) storeFront(b, 'E');
    } else if (b.sign) {
      shopFront(b, b.signFace);
    }
  }

  function shopFront(b, face) {
    const { grp, w } = faceGroup(city, b, face);
    const glass = std('#A5D8F5', { roughness: 0.12, metalness: 0.25, emissive: '#1D4E73', emissiveIntensity: 0.25 });
    const hw = w / 2;
    lbox(grp, -hw * 0.86, -hw * 0.2, 0.25, 2.4, 0.0, 0.06, glass);
    lbox(grp, hw * 0.2, hw * 0.86, 0.25, 2.4, 0.0, 0.06, glass);
    lbox(grp, -Math.max(0.55, hw * 0.16), Math.max(0.55, hw * 0.16), 0, 2.3, 0.0, 0.08, std('#334155', { roughness: 0.5 }));
    const awn = std(b.awn, { roughness: 0.7 });
    lbox(grp, -hw * 0.92, hw * 0.92, 2.6, 2.68, 0, 1.1, awn, true);
    lbox(grp, -hw * 0.92, hw * 0.92, 2.36, 2.68, 1.04, 1.12, awn, true);
    const navy = std('#1E293B', { roughness: 0.6 });
    lbox(grp, -hw * 0.72, hw * 0.72, 2.9, 3.75, 0.02, 0.2, [navy, navy, navy, navy, signMat(b.sign, '#1E293B', '#FFFFFF'), navy]);
  }

  function storeFront(b, face) {
    const { grp, w } = faceGroup(city, b, face);
    const hw = w / 2;
    // 밝은 실내 빛이 비치는 통유리
    const inside = interiorMat(Math.max(1, Math.round(w / 3)));
    lbox(grp, -hw * 0.94, hw * 0.94, 0.08, 2.65, 0.0, 0.05, [inside.side, inside.side, inside.side, inside.side, inside.front, inside.side]);
    // 자동문 두 짝: 도착하면 양옆으로 열린다
    const doorMat = std('#9FD3F2', { roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.85 });
    const dw = Math.min(0.9, hw * 0.3);
    [-1, 1].forEach(dir => {
      const m = lbox(grp, dir < 0 ? -dw : 0, dir < 0 ? 0 : dw, 0.05, 2.35, 0.06, 0.12, doorMat);
      doors.push({ mesh: m, baseX: m.position.x, dir, slide: dw * 0.95 });
    });
    lbox(grp, -dw - 0.06, dw + 0.06, 2.35, 2.45, 0.05, 0.13, std('#94A3B8', { metalness: 0.5, roughness: 0.4 }));
    // 초록 큰 간판 + 주황 띠
    const green = std('#16A34A', { roughness: 0.55 });
    lbox(grp, -hw * 0.98, hw * 0.98, 2.8, 4.0, 0.0, 0.28, [green, green, green, green, signMat('24시 편의점', '#16A34A', '#FFFFFF'), green], true);
    lbox(grp, -hw * 0.98, hw * 0.98, 4.0, 4.22, 0.0, 0.28, std('#F97316', { roughness: 0.55 }));
  }

  function addCar(c) {
    const body = std(c.col, { roughness: 0.35, metalness: 0.45 });
    const glass = std('#1E3A5F', { roughness: 0.1, metalness: 0.5 });
    box(city, c.x0, c.x1, 0.32, 0.95, c.z0, c.z1, body);
    box(city, c.x0 + 0.12, c.x1 - 0.12, 0.95, 1.42, c.z0 + 0.9, c.z1 - 1.0, glass);
    box(city, c.x0 + 0.1, c.x1 - 0.1, 1.42, 1.48, c.z0 + 0.95, c.z1 - 1.05, body);
    const tire = std('#111827', { roughness: 0.9 });
    [[c.x0 + 0.1, c.z0 + 0.8], [c.x0 + 0.1, c.z1 - 0.8], [c.x1 - 0.1, c.z0 + 0.8], [c.x1 - 0.1, c.z1 - 0.8]].forEach(([x, z]) => {
      const wh = mesh(geo.wheel, tire, true); wh.rotation.z = Math.PI / 2; wh.position.set(...W3(x, 0.34, z)); city.add(wh);
    });
    const head = std('#FEF9C3', { emissive: '#FEF3C7', emissiveIntensity: 0.9 }), tail = std('#EF4444', { emissive: '#DC2626', emissiveIntensity: 0.8 });
    box(city, c.x0 + 0.15, c.x0 + 0.45, 0.62, 0.78, c.z1 - 0.02, c.z1 + 0.02, head, false);
    box(city, c.x1 - 0.45, c.x1 - 0.15, 0.62, 0.78, c.z1 - 0.02, c.z1 + 0.02, head, false);
    box(city, c.x0 + 0.15, c.x0 + 0.45, 0.62, 0.78, c.z0 - 0.02, c.z0 + 0.02, tail, false);
    box(city, c.x1 - 0.45, c.x1 - 0.15, 0.62, 0.78, c.z0 - 0.02, c.z0 + 0.02, tail, false);
  }

  Object.assign(api, {
    attach, isReady, render,
    canvas: () => (renderer ? renderer.domElement : null),
    status: () => state,
  });
  window.DIR_3D = api;
})();
