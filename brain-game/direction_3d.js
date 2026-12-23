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
  const SLOW_FRAME_MS = 55, SLOW_CHECK_FRAMES = 24, SLOW_CHECK_MS = 1300, HIDDEN_GAP_MS = 3000;
  const HEAVY_FRAME_MS = 36, SHARPNESS = [1, 1.4, 2];   // 조금 버거우면 끄기 전에 선명도부터 한 단계씩 낮춘다
  const IDLE_FRAME_MS = 31, IDLE_SLOW_MS = 60, IDLE_CHECK_FRAMES = 20;   // 가만히 서 있을 때는 초당 30장 정도로만 그린다
  const calmMotion = Boolean(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const CURB_H = 0.14, EYE_FOCAL = 0.55, HORIZON = 0.40;

  let THREE = null, loading = null, renderer = null, scene = null, camera = null, city = null;
  let state = 'idle';                       // idle → loading → ready, 문제가 생기면 off
  let sceneKey = '', viewEl = null, fallbackCv = null, lastFrameAt = 0, frameGaps = [];
  let geo = null, doors = [], props = null, movers = [], clouds = null, skyMesh = null;
  let lastCam = null, idleId = 0, idleGaps = [], idleAt = 0, idleAllowed = true, sharpness = 2, measuring = false;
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
      lastCam = Object.assign({ x: 0, y: 1.75, z: 0, yaw: 0, roll: 0, doorOpen: 0 }, cam || {});
      drawFrame(performance.now());
      watchSpeed();
      if (state !== 'ready') return false;
      keepAlive();
      return true;
    } catch (err) {
      turnOff('render: ' + ((err && err.message) || err), false);
      return false;
    }
  }

  function drawFrame(now) {
    const sec = now / 1000, c = lastCam;
    camera.position.set(c.x, c.y, -c.z);
    camera.rotation.set(0, -c.yaw, -c.roll, 'YXZ');
    doors.forEach(d => { d.mesh.position.x = d.baseX + d.dir * d.slide * (c.doorOpen || 0); });
    if (!calmMotion) {
      props.wind.value = sec % 1000;
      if (clouds) clouds.rotation.y = -sec * 0.004;
      movers.forEach(m => m.update(sec));
    }
    renderer.render(scene, camera);
  }

  // 문제를 읽는 동안에도 거리가 살아 있게 계속 그린다. 화면을 떠나거나 폰에 버거우면 스스로 멈춘다(그때는 정지 화면)
  function keepAlive() {
    if (idleId || !idleAllowed || calmMotion) return;
    idleAt = performance.now(); idleGaps = [];
    const tick = now => {
      idleId = 0;
      if (state !== 'ready' || !idleAllowed || !renderer.domElement.isConnected) return;
      const gap = now - idleAt;
      if (gap >= IDLE_FRAME_MS && now - lastFrameAt >= IDLE_FRAME_MS) {
        idleAt = now;
        try { drawFrame(now); } catch (err) { turnOff('idle: ' + ((err && err.message) || err), false); return; }
        if (gap < HIDDEN_GAP_MS) idleGaps.push(gap);
        if (enough(idleGaps, IDLE_CHECK_FRAMES)) {
          const avg = sum(idleGaps) / idleGaps.length;
          idleGaps = [];
          if (avg > IDLE_SLOW_MS && readMode() !== 'on') { idleAllowed = false; return; }
        }
      }
      idleId = requestAnimationFrame(tick);
    };
    idleId = requestAnimationFrame(tick);
  }

  // 걸음이 버거우면(평균 36ms 넘음) 선명도를 낮추고, 가장 낮춰도 뚝뚝 끊기면(55ms 넘음) 3D를 끄고 캔버스 그림으로 돌아간다
  // 걷는 동안(measure(true) ~ measure(false))만 잰다. 아주 느린 폰은 몇 장만 봐도 알 수 있으니 시간으로도 끊는다
  function measure(on) { measuring = on; lastFrameAt = 0; }
  const enough = (gaps, count) => gaps.length >= count || (gaps.length >= 3 && sum(gaps) >= SLOW_CHECK_MS);
  const sum = gaps => gaps.reduce((a, b) => a + b, 0);
  function watchSpeed() {
    const now = performance.now(), gap = now - lastFrameAt, first = !lastFrameAt;
    lastFrameAt = now;
    if (!measuring || first || gap > HIDDEN_GAP_MS) return;
    frameGaps.push(gap);
    if (!enough(frameGaps, SLOW_CHECK_FRAMES)) return;
    const avg = sum(frameGaps) / frameGaps.length;
    frameGaps = [];
    if (readMode() === 'on') return;
    if (avg > HEAVY_FRAME_MS && sharpness > 0) {
      sharpness--;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, SHARPNESS[sharpness]));
    } else if (avg > SLOW_FRAME_MS) turnOff(`slow ${Math.round(avg)}ms`, true);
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
  // 창문 네 칸(가로 2칸 × 세로 2층, 한 칸 폭 2.4m × 높이 3m). 벽 모양은 벽돌·타일·미장 세 가지, 창마다 커튼·화분·불빛이 다르다
  function facadeTex(color, style) {
    return canvasTex(`facade:${color}:${style}`, 512, 640, (g, w, h) => {
      let a = 31 + style * 17 + color.charCodeAt(2); const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      if (style === 0) {          // 벽돌
        for (let y = 0, row = 0; y < h; y += 16, row++) for (let x = (row % 2) * -20; x < w; x += 40) {
          g.fillStyle = `rgba(${rnd() < 0.5 ? '150,84,52' : '188,124,84'},${0.2 + rnd() * 0.2})`; g.fillRect(x + 1, y + 1, 38, 14);
        }
      } else if (style === 1) {   // 넓은 석재 타일
        for (let y = 0; y < h; y += 80) for (let x = 0; x < w; x += 128) { g.fillStyle = `rgba(96,110,130,${0.03 + rnd() * 0.09})`; g.fillRect(x, y, 126, 78); }
        g.fillStyle = 'rgba(51,65,85,.2)'; for (let y = 78; y < h; y += 80) g.fillRect(0, y, w, 2); for (let x = 126; x < w; x += 128) g.fillRect(x, 0, 2, h);
      } else {                    // 결이 있는 미장 벽
        for (let i = 0; i < 5200; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.2)' : 'rgba(90,72,52,.1)'; g.fillRect(rnd() * w, rnd() * h, 3, 2); }
      }
      for (let cy = 0; cy < 2; cy++) for (let cx = 0; cx < 2; cx++) windowBay(g, cx * 256, cy * 320, style, rnd);
    }, true);
  }
  function windowBay(g, ox, oy, style, rnd) {
    const w = 256, h = 320, x = ox + (style === 1 ? 26 : 44), y = oy + 52, ww = w - (style === 1 ? 52 : 88), wh = h - (style === 1 ? 108 : 124);
    g.fillStyle = 'rgba(30,41,59,.2)'; g.fillRect(ox, oy + h - 16, w, 16);                 // 층 사이 띠
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(ox, oy + h - 19, w, 3);
    g.fillStyle = 'rgba(15,23,42,.24)'; g.fillRect(x - 6, y - 4, ww + 20, wh + 18);         // 창틀 그림자
    g.fillStyle = style === 1 ? '#475569' : '#FAFAF7'; g.fillRect(x - 10, y - 10, ww + 20, wh + 20);
    const sky = g.createLinearGradient(x, y, x + ww * 0.5, y + wh);
    sky.addColorStop(0, '#CFE9FB'); sky.addColorStop(0.4, '#86B9DD'); sky.addColorStop(0.75, '#416E92'); sky.addColorStop(1, '#2A4A66');
    g.fillStyle = sky; g.fillRect(x, y, ww, wh);
    const kind = rnd();
    if (kind < 0.4) {             // 커튼
      g.fillStyle = ['rgba(255,247,237,.86)', 'rgba(254,226,226,.8)', 'rgba(224,242,254,.82)'][Math.floor(rnd() * 3)];
      g.fillRect(x, y, ww * 0.24, wh); g.fillRect(x + ww * 0.76, y, ww * 0.24, wh);
      g.fillStyle = 'rgba(15,23,42,.1)'; for (let i = 0; i < 3; i++) { g.fillRect(x + i * ww * 0.08, y, 3, wh); g.fillRect(x + ww * (0.78 + i * 0.08), y, 3, wh); }
    } else if (kind < 0.6) {      // 불 켜진 방
      const lit = g.createRadialGradient(x + ww / 2, y + wh * 0.3, 6, x + ww / 2, y + wh * 0.4, ww * 0.8);
      lit.addColorStop(0, 'rgba(255,236,179,.95)'); lit.addColorStop(1, 'rgba(255,214,140,.1)'); g.fillStyle = lit; g.fillRect(x, y, ww, wh);
    }
    g.fillStyle = 'rgba(255,255,255,.3)';                                                   // 비친 햇빛
    g.beginPath(); g.moveTo(x + ww * 0.3, y); g.lineTo(x + ww * 0.55, y); g.lineTo(x + ww * 0.2, y + wh); g.lineTo(x, y + wh); g.lineTo(x, y + wh * 0.72); g.closePath(); g.fill();
    g.fillStyle = style === 1 ? '#475569' : '#FAFAF7';
    g.fillRect(x + ww / 2 - 4, y, 8, wh); if (style !== 1) g.fillRect(x, y + wh * 0.3, ww, 6);
    g.fillStyle = style === 1 ? '#64748B' : '#E7E5DE'; g.fillRect(x - 16, y + wh + 10, ww + 32, 9);
    g.fillStyle = 'rgba(15,23,42,.28)'; g.fillRect(x - 16, y + wh + 19, ww + 32, 5);
    if (style !== 1 && rnd() < 0.55) {                                                     // 창가 화분
      g.fillStyle = '#A85B32'; g.fillRect(x + 6, y + wh - 8, ww - 12, 18);
      for (let i = 0; i < 26; i++) { g.fillStyle = ['#3E9B4A', '#5DB85F', '#F0567A', '#FFD23F', '#2F8A3E'][Math.floor(rnd() * 5)]; g.beginPath(); g.arc(x + 12 + rnd() * (ww - 24), y + wh - 14 - rnd() * 14, 5 + rnd() * 4, 0, 7); g.fill(); }
    }
  }
  function facadeMat(color, style, ru, rv) {
    return cached(matCache, `fac:${color}:${style}:${ru}:${rv}`, () => new THREE.MeshStandardMaterial({ map: repeated(`facade:${color}:${style}`, facadeTex(color, style), ru / 2, rv / 2), roughness: 0.82, envMapIntensity: 0.6 }));
  }
  function asphaltTex() {
    return canvasTex('asphalt', 512, 512, (g, w, h) => {
      let a = 7; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
      g.fillStyle = '#666A72'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {                   // 은은한 얼룩 (가장자리를 넘으면 반대쪽에 이어 그려 이음매를 없앤다)
        const x = rnd() * w, y = rnd() * h, r = 40 + rnd() * 90, dark = rnd() < 0.5;
        for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
          const rg = g.createRadialGradient(x + dx, y + dy, 2, x + dx, y + dy, r);
          rg.addColorStop(0, dark ? 'rgba(40,43,50,.16)' : 'rgba(150,154,160,.13)'); rg.addColorStop(1, 'rgba(100,100,110,0)');
          g.fillStyle = rg; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
        }
      }
      for (let i = 0; i < 30000; i++) { const v = 60 + Math.floor(rnd() * 110); g.fillStyle = `rgba(${v},${v + 2},${v + 7},.38)`; g.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); }
    }, true);
  }
  function pavingTex() {
    return canvasTex('paving', 512, 512, (g, w, h) => {
      let a = 11; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
      const cols = ['#CFC5B2', '#C5BAA5', '#D8CFBE', '#BFB39E', '#CBBBA6'];
      g.fillStyle = '#9A8F7C'; g.fillRect(0, 0, w, h);
      for (let row = 0; row < 8; row++) for (let k = -1; k < 4; k++) {
        const x = k * 128 + (row % 2) * 64, y = row * 64;
        g.fillStyle = cols[Math.floor(rnd() * cols.length)];
        if (x < 0 || x + 128 > w) g.fillStyle = cols[row % cols.length];   // 가장자리 벽돌은 좌우 이음매 색을 맞춘다
        g.fillRect(x + 2, y + 2, 124, 60);
        g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x + 2, y + 2, 124, 3); g.fillStyle = 'rgba(60,46,28,.16)'; g.fillRect(x + 2, y + 58, 124, 4);
      }
      for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(70,54,34,.12)'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    }, true);
  }
  // 편의점 안: 천장 조명, 음료 냉장고, 물건이 가득한 선반 (밝게 빛나 보이도록 emissive)
  function interiorMat(bays) {
    return cached(matCache, 'inside:' + bays, () => {
      const base = canvasTex('inside', 512, 512, (g, w, h) => {
        let a = 5; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
        const ITEMS = ['#E8443A', '#F39A1E', '#2FA84F', '#2F78D8', '#E85A9B', '#8F5BD0', '#F4CB2B', '#19A79B', '#FFFFFF', '#7A4B2B'];
        const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#FFF9E8'); bg.addColorStop(0.75, '#F6DFAE'); bg.addColorStop(1, '#C9A676');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.fillStyle = '#FFFFFF'; for (let x = 24; x < w; x += 128) g.fillRect(x, 18, 84, 12);
        g.fillStyle = '#23303F'; g.fillRect(300, 74, 200, 372);                              // 음료 냉장고
        for (let d = 0; d < 2; d++) {
          const x0 = 308 + d * 96; const cool = g.createLinearGradient(x0, 0, x0 + 88, 0); cool.addColorStop(0, '#E4F6FF'); cool.addColorStop(1, '#B9E2F7');
          g.fillStyle = cool; g.fillRect(x0, 84, 88, 352);
          for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) { const bx = x0 + 6 + k * 13.5, by = 98 + r * 68; g.fillStyle = ITEMS[Math.floor(rnd() * ITEMS.length)]; g.fillRect(bx, by + 14, 10, 40); g.fillRect(bx + 3, by + 6, 4, 9); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(bx, by + 28, 10, 9); }
          g.fillStyle = '#8FA3B5'; for (let r = 1; r <= 5; r++) g.fillRect(x0, 86 + r * 68, 88, 4);
        }
        for (let r = 0; r < 4; r++) {                                                        // 과자·라면 선반
          const y = 170 + r * 84; g.fillStyle = 'rgba(80,56,28,.2)'; g.fillRect(14, y - 66, 272, 66);
          for (let x = 18; x < 274;) { const iw = 16 + rnd() * 14, ih = 32 + rnd() * 26; g.fillStyle = ITEMS[Math.floor(rnd() * ITEMS.length)]; g.fillRect(x, y - ih, iw, ih); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + 3, y - ih * 0.7, iw - 6, ih * 0.22); x += iw + 3; }
          g.fillStyle = '#F8FAFC'; g.fillRect(12, y, 276, 9); g.fillStyle = '#E8443A'; for (let x = 24; x < 270; x += 44) g.fillRect(x, y + 1, 18, 7);
        }
        g.fillStyle = 'rgba(22,163,74,.92)'; g.fillRect(0, h - 58, w, 18); g.fillStyle = 'rgba(249,115,22,.92)'; g.fillRect(0, h - 40, w, 8);  // 유리창 띠
        g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(110, 0); g.lineTo(200, 0); g.lineTo(70, h); g.lineTo(0, h); g.lineTo(0, 300); g.closePath(); g.fill();
        g.fillStyle = '#D5DCE4'; g.fillRect(0, 0, 7, h); g.fillRect(w - 7, 0, 7, h);
      }, true);
      const front = repeated('inside', base, bays, 1);
      return {
        front: new THREE.MeshStandardMaterial({ map: front, emissive: '#ffffff', emissiveMap: front, emissiveIntensity: 0.42, roughness: 0.18, envMapIntensity: 0.6 }),
        side: std('#E2E8F0'),
      };
    });
  }
  // 동네 가게 진열창: 따뜻한 불빛 아래 화분과 진열품
  function displayMat() {
    return cached(matCache, 'display', () => {
      const t = canvasTex('display', 256, 256, (g, w, h) => {
        let a = 13; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
        const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#5A4632'); bg.addColorStop(0.5, '#A97F4E'); bg.addColorStop(1, '#6B4F35'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
        [52, 128, 204].forEach(x => { const rg = g.createRadialGradient(x, 46, 2, x, 60, 74); rg.addColorStop(0, 'rgba(255,240,190,1)'); rg.addColorStop(0.2, 'rgba(255,220,150,.6)'); rg.addColorStop(1, 'rgba(255,210,140,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h); g.fillStyle = '#2B2118'; g.fillRect(x - 1, 0, 2, 36); });
        g.fillStyle = '#3B2B1D'; g.fillRect(0, 196, w, 60); g.fillStyle = '#D9B98A'; g.fillRect(0, 190, w, 9);
        for (let i = 0; i < 9; i++) { const x = 18 + i * 27, ih = 22 + rnd() * 40; g.fillStyle = ['#E9D8B6', '#C9543F', '#4D9B63', '#F0B949', '#6A8FC2', '#F4F1EA'][Math.floor(rnd() * 6)]; g.fillRect(x - 9, 190 - ih, 18, ih); if (rnd() < 0.5) { g.fillStyle = '#4FA35B'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x - 10 + rnd() * 20, 186 - ih - rnd() * 16, 7, 0, 7); g.fill(); } } }
        g.fillStyle = 'rgba(205,232,250,.24)'; g.beginPath(); g.moveTo(90, 0); g.lineTo(190, 0); g.lineTo(70, h); g.lineTo(0, h); g.lineTo(0, 190); g.closePath(); g.fill();
        g.strokeStyle = '#F1EBDD'; g.lineWidth = 12; g.strokeRect(0, 0, w, h); g.fillStyle = '#F1EBDD'; g.fillRect(w / 2 - 4, 0, 8, h);
      });
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.15, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.3 });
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, SHARPNESS[sharpness]));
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
    addReflections();
    addLights();
    addGround();
    addStreetFurniture();
    renderer.compile(scene, camera);
  }

  // 멀리 보이는 높은 빌딩: 층층이 유리창
  function towerMat(color, cols, rows) {
    const base = canvasTex('tower:' + color, 64, 64, (g, w) => {
      g.fillStyle = color; g.fillRect(0, 0, w, w);
      const gl = g.createLinearGradient(0, 0, w, w); gl.addColorStop(0, 'rgba(255,255,255,.65)'); gl.addColorStop(1, 'rgba(60,100,145,.55)');
      g.fillStyle = gl; g.fillRect(7, 12, w - 14, w - 26);
    }, true);
    return cached(matCache, `tower:${color}:${cols}:${rows}`, () => new THREE.MeshStandardMaterial({ map: repeated('tower:' + color, base, cols, rows), roughness: 0.45, metalness: 0.1 }));
  }

  function addSky() {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { top: { value: new THREE.Color('#3A86E8') }, mid: { value: new THREE.Color('#7CC0F5') }, low: { value: new THREE.Color('#EAF6FC') } },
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

    skyMesh = sky;
    clouds = new THREE.Group(); scene.add(clouds);

    const cloudTex = canvasTex('cloud', 512, 256, (g, w, h) => {
      let a = 23; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
      const puff = (x, y, r, c, o) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(${c},${o})`); rg.addColorStop(0.55, `rgba(${c},${o * 0.55})`); rg.addColorStop(1, `rgba(${c},0)`); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); };
      const spots = Array.from({ length: 70 }, () => { const t = rnd() * 2 - 1, up = rnd(); return [w / 2 + t * w * 0.36, h * 0.66 - up * h * 0.4 * (1 - t * t), 26 + rnd() * 34 * (1 - Math.abs(t) * 0.5)]; });
      spots.forEach(([x, y, r]) => puff(x, y + 12, r, '176,198,220', 0.32));       // 아래쪽 옅은 그늘
      spots.forEach(([x, y, r]) => puff(x - 4, y - 8, r * 0.92, '255,255,255', 0.6)); // 햇빛 받는 위쪽
    });
    const cloudMat = new THREE.SpriteMaterial({ map: cloudTex, fog: false, depthWrite: false, transparent: true });
    [[0.25, 118, 1.0], [-0.35, 140, 0.8], [0.9, 105, 1.1], [1.7, 128, 1.2], [2.5, 112, 0.9], [3.2, 135, 1.1], [4.1, 120, 0.85], [4.9, 100, 1.0], [5.6, 130, 0.9]].forEach(([ang, y, s]) => {
      const sp = new THREE.Sprite(cloudMat);
      sp.position.set(Math.sin(ang) * 300, y, -Math.cos(ang) * 300);
      sp.scale.set(120 * s, 60 * s, 1);
      clouds.add(sp);
    });
    // 여의도 원경 빌딩숲 (안개에 살짝 묻힘) + 63빌딩 황금 타워
    const far = new THREE.Group();
    const farCols = ['#9CC6EE', '#86B7E6', '#A9B8F0', '#7FA9DD'];
    for (let i = 0; i < 26; i++) {
      const ang = (i / 26) * Math.PI * 2 + 0.13, r = 150 + (i * 37) % 60, w = 10 + (i * 7) % 12, h = 26 + (i * 23) % 48;
      const x = Math.sin(ang) * r, z = Math.cos(ang) * r;
      box(far, x - w / 2, x + w / 2, 0, h, z - w / 2, z + w / 2, towerMat(farCols[i % farCols.length], Math.round(w / 3), Math.round(h / 4)), false);
      if (i % 3 === 0) box(far, x - w * 0.28, x + w * 0.28, h, h + 5, z - w * 0.28, z + w * 0.28, std('#B8CBDD', { roughness: 0.7 }), false);
    }
    box(far, 26, 38, 0, 92, 196, 206, towerMat('#E3B04B', 5, 26), false);
    scene.add(far);
  }

  // 하늘과 땅의 색을 유리·자동차·간판에 은은하게 비치게 한다
  function addReflections() {
    const room = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
    const floor = new THREE.Mesh(geo.plane, new THREE.MeshBasicMaterial({ color: '#8C8778' }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -2; floor.scale.set(800, 800, 1);
    const block = new THREE.MeshBasicMaterial({ color: '#D9CDB8' });
    [-1, 1].forEach(s => { const b = new THREE.Mesh(geo.box, block); b.scale.set(8, 9, 60); b.position.set(s * 14, 2.5, 0); room.add(b); });
    // 진짜 하늘색을 그대로 비추면 그늘이 새파래져서, 비치는 하늘은 옅은 색으로 따로 쓴다
    const softSky = skyMesh.clone(); softSky.material = skyMesh.material.clone();
    softSky.material.uniforms.top.value.set('#A9C4E0'); softSky.material.uniforms.mid.value.set('#D5E3EE'); softSky.material.uniforms.low.value.set('#FFF6E6');
    room.add(softSky, floor);
    scene.environment = pm.fromScene(room, 0.02, 0.1, 1000).texture;
    pm.dispose();
  }

  function addLights() {
    scene.add(new THREE.HemisphereLight('#DDEFFF', '#C2B69B', 0.75));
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
    const asphalt = repeated('asphalt', asphaltTex(), 44, 44);
    const road = mesh(geo.plane, new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.95 }));
    road.rotation.x = -Math.PI / 2; road.scale.set(260, 260, 1); road.position.set(0, 0, -IZ);
    g.add(road);
    // 네 귀퉁이 인도(연석만큼 높음): 윗면은 보도블록, 옆면은 연석 색
    const curb = std('#D9D5CB', { roughness: 0.9 });
    const L = 130;
    [[RW, L, IZ + RW, L], [-L, -RW, IZ + RW, L], [RW, L, -L, IZ - RW], [-L, -RW, -L, IZ - RW]].forEach(([x0, x1, z0, z1], i) => {
      const top = new THREE.MeshStandardMaterial({ map: repeated('paving', pavingTex(), (x1 - x0) / 2.4, (z1 - z0) / 2.4), roughness: 0.92 });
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
    // 횡단보도 앞 노란 점자블록 (인도 네 귀퉁이)
    const tactile = canvasTex('tactile', 128, 128, (c, w) => {
      c.fillStyle = '#E8B923'; c.fillRect(0, 0, w, w); c.fillStyle = 'rgba(120,84,0,.35)'; c.fillRect(0, 0, w, 3); c.fillRect(0, 0, 3, w);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = 'rgba(110,78,0,.4)'; c.beginPath(); c.arc(18 + x * 31, 20 + y * 31, 8, 0, 7); c.fill(); c.fillStyle = '#F8D456'; c.beginPath(); c.arc(17 + x * 31, 18 + y * 31, 7.5, 0, 7); c.fill(); }
    });
    const tiles = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 4; i++) {
      const nx = sx * (RW + 0.55), nz = IZ + sz * (RW + 0.45 + i * 0.36); tiles.push([nx - 0.18, nx + 0.18, nz - 0.18, nz + 0.18]);
      const mx = sx * (RW + 0.95 + i * 0.36), mz = IZ + sz * (RW + 0.55); tiles.push([mx - 0.18, mx + 0.18, mz - 0.18, mz + 0.18]);
    }
    flats(g, tiles, CURB_H + 0.012, new THREE.MeshStandardMaterial({ map: tactile, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    flats(g, white, 0.012, paint('#F8FAFC'));
    flats(g, yellow, 0.012, paint('#FACC15'));
    scene.add(g);
  }

  function addStreetFurniture() {
    const { IZ, RW } = window.DIR_SCENE;
    const { trees, lamps } = window.DIR_SCENE.layout('up', 1);
    const g = new THREE.Group();
    props = window.DIR_PROPS.create({ THREE, geo, std, mesh, box, W3, CURB_H, canvasTex });
    props.trees(g, trees);
    props.lamps(g, lamps);
    props.signals(g, IZ, RW);
    // 꽃밭은 모두 낮아서(0.6m) 편의점 간판과 문을 가리지 않는다
    props.flowerBeds(g, [
      { x0: -3.95, x1: -3.5, z0: 13.0, z1: 18.2 }, { x0: 3.5, x1: 3.95, z0: 16.6, z1: 18.4 }, { x0: 3.5, x1: 3.95, z0: 20.8, z1: 25.2 }, { x0: -3.95, x1: -3.5, z0: 20.8, z1: 23.2 },
      { x0: 13.2, x1: 18.6, z0: 10.85, z1: 11.25 }, { x0: -18.6, x1: -13.2, z0: 10.85, z1: 11.25 }, { x0: 6.4, x1: 11.0, z0: 3.55, z1: 3.95 }, { x0: -11.0, x1: -6.4, z0: 3.55, z1: 3.95 },
      { x0: 3.5, x1: 3.95, z0: -8.6, z1: -6.2 }, { x0: -3.95, x1: -3.5, z0: -12.8, z1: -6.6 }, { x0: 3.5, x1: 3.95, z0: -13.2, z1: -10.6 },
    ]);
    movers = [
      props.walker(g, { path: { from: [4.4, 11.6], to: [4.4, 24.6] }, offset: 3, top: '#E9683F', pants: '#27364B', hair: '#6B4A34', size: 0.98 }),
      props.walker(g, { path: { from: [-4.42, 24.2], to: [-4.42, 11.8] }, offset: 9, top: '#3C7DD9', pants: '#8A7A66', hair: '#23201E', size: 1.03 }),
      props.walker(g, { path: { from: [-10.8, 11.45], to: [-5.0, 11.45] }, offset: 2, top: '#F3C13A', pants: '#3D5A80', hair: '#8C8C8C', size: 0.95 }),
      props.walker(g, { path: { from: [16.4, 3.35], to: [7.0, 3.35] }, offset: 6, top: '#4FAE83', pants: '#4A4458', hair: '#3B2A20', size: 0.97 }),
      props.walker(g, { path: { from: [4.4, -6.4], to: [4.4, -20.5] }, offset: 4, top: '#B565C9', pants: '#334155', hair: '#2B2320', size: 0.96 }),
      props.walker(g, { path: { from: [-4.42, -20.0], to: [-4.42, -6.6] }, offset: 11, top: '#F6F1E7', pants: '#7A4B3A', hair: '#A3A3A3', size: 1 }),
      props.birds(g),
    ];
    movers.forEach(m => m.update(performance.now() / 1000));
    scene.add(g);
  }

  // ---------------- 문제마다 바뀌는 것: 건물 색·간판·편의점 자리·주차된 차 ----------------
  function buildCity(storeSide, seed) {
    if (city) scene.remove(city);
    city = new THREE.Group();
    doors = [];
    const { buildings, cars } = window.DIR_SCENE.layout(storeSide, seed);
    buildings.forEach(b => addBuilding(b));
    cars.forEach(c => props.car(city, c));
    // 편의점 앞 파라솔 자리: 문 옆으로 비켜 둔다
    buildings.filter(b => b.isStore).forEach(b => {
      if (b.signFace === 'S') props.parasol(city, b.x1 - 1.05, b.z0 - 0.75, CURB_H);
      else props.parasol(city, b.signFace === 'E' ? b.x1 + 1.0 : b.x0 - 1.0, b.z1 - 0.9, CURB_H);
    });
    scene.add(city);
    renderer.shadowMap.needsUpdate = true;
  }

  function addBuilding(b) {
    const w = b.x1 - b.x0, d = b.z1 - b.z0, h = b.h;
    const floors = Math.max(2, Math.round(h / 3));
    const style = b.isStore ? 2 : Math.abs(Math.round(b.x0 * 7 + b.z0 * 3 + b.col.charCodeAt(3))) % 3;
    const fW = facadeMat(b.col, style, Math.max(1, Math.round(w / 2.4)), floors), fD = facadeMat(b.col, style, Math.max(1, Math.round(d / 2.4)), floors);
    const roof = std('#A3ADBB', { roughness: 0.95 });
    // BoxGeometry 면 순서: +x, -x, +y, -y, +z, -z
    const m = mesh(geo.box, [fD, fD, roof, roof, fW, fW], true);
    m.scale.set(w, h, d); m.position.set(...W3((b.x0 + b.x1) / 2, h / 2, (b.z0 + b.z1) / 2));
    city.add(m);
    // 옥상 난간과 실외기
    const rim = std('#64748B', { roughness: 0.8 });
    box(city, b.x0, b.x1, h, h + 0.3, b.z0, b.z0 + 0.22, rim); box(city, b.x0, b.x1, h, h + 0.3, b.z1 - 0.22, b.z1, rim);
    box(city, b.x0, b.x0 + 0.22, h, h + 0.3, b.z0, b.z1, rim); box(city, b.x1 - 0.22, b.x1, h, h + 0.3, b.z0, b.z1, rim);
    // 벽 아래 돌 받침과 지붕 밑 돌출 띠
    const stone = std('#8B8F97', { roughness: 0.95 }), cornice = std('#F3EFE6', { roughness: 0.85 });
    box(city, b.x0 - 0.03, b.x1 + 0.03, 0, CURB_H + 0.32, b.z0 - 0.03, b.z1 + 0.03, stone, false);
    box(city, b.x0 - 0.16, b.x1 + 0.16, h - 0.28, h, b.z0 - 0.16, b.z1 + 0.16, cornice);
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
    const hw = w / 2, dw = Math.max(0.52, hw * 0.15), wood = std(b.awn, { roughness: 0.55 }), frame = std('#F1EBDD', { roughness: 0.7 }), show = displayMat();
    [-1, 1].forEach(s => {
      const x0 = s < 0 ? -hw * 0.9 : dw + 0.14, x1 = s < 0 ? -dw - 0.14 : hw * 0.9;
      lbox(grp, x0, x1, 0.62, 2.5, 0.04, 0.12, [frame, frame, frame, frame, show, frame]);
      lbox(grp, x0, x1, CURB_H, 0.62, 0.02, 0.18, wood);
    });
    lbox(grp, -dw - 0.1, dw + 0.1, CURB_H, 2.5, 0.0, 0.1, frame);
    lbox(grp, -dw, dw, CURB_H, 2.4, 0.08, 0.14, wood);
    lbox(grp, -dw + 0.13, dw - 0.13, 1.0, 2.22, 0.12, 0.16, std('#20303F', { roughness: 0.08, metalness: 0.4 }));
    lbox(grp, dw - 0.12, dw - 0.07, 1.05, 1.5, 0.15, 0.21, std('#E8C66A', { roughness: 0.25, metalness: 0.9 }));
    // 앞으로 기울어진 줄무늬 차양
    const stripes = canvasTex('awning:' + b.awn, 128, 32, (g) => { g.fillStyle = b.awn; g.fillRect(0, 0, 128, 32); g.fillStyle = '#FFFDF6'; g.fillRect(64, 0, 64, 32); }, true);
    const awn = cached(matCache, `awn:${b.awn}:${Math.round(w)}`, () => new THREE.MeshStandardMaterial({ map: repeated('awning:' + b.awn, stripes, Math.round(w * 0.92 / 0.7), 1), roughness: 0.8 }));
    const cloth = lbox(grp, -hw * 0.92, hw * 0.92, 2.62, 2.67, 0.08, 1.2, awn, true); cloth.rotation.x = 0.3; cloth.position.y = 2.64; cloth.position.z = 0.62;
    lbox(grp, -hw * 0.92, hw * 0.92, 2.22, 2.48, 1.12, 1.16, awn, true);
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

  Object.assign(api, {
    attach, isReady, render, measure,
    canvas: () => (renderer ? renderer.domElement : null),
    status: () => state,
    stats: () => (renderer ? { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, sharpness, idle: idleAllowed } : null),
  });
  window.DIR_3D = api;
})();
