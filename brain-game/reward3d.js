// ==========================================================
// 🎁 보상 무대 3D (Three.js, window.REWARD3D)
// 밤하늘 색 커튼 앞 무대에 보물상자 세 개(또는 리본 선물상자 하나)를 세우고,
// 고르면 가운데로 뛰어와 → 들썩들썩 → 뚜껑이 열리며 빛이 솟고 → 선물이 떠오르는 데까지 맡는다.
// 글자·버튼·카드 내용은 reward.js가 이 위에 HTML로 올린다. WebGL이 없거나 느리면 null을 돌려주고 reward2d.js가 대신한다.
// ==========================================================
(function () {
  const SCRIPT_URL = (document.currentScript && document.currentScript.src) || location.href;
  const THREE_URL = new URL('vendor/three.module.min.js', SCRIPT_URL).href;
  const MODE_KEY = 'reward3dMode', RETRY_AFTER_MS = 3 * 864e5;        // {"off": 시각} 또는 "on"(시험용으로 항상 켬)
  const FOV = 30, SOFT_GAP_MS = 36, SLOW_GAP_MS = 62, CHECK_FRAMES = 30;
  const LACQUER = ['#B0201C', '#17409A', '#0F6B45'];
  const SPOTS = [{ x: -0.97, y: 0.16, z: 0.72, turn: 0.17 }, { x: 0, y: 1.3, z: -1.0, turn: 0 }, { x: 0.97, y: 0.16, z: 0.72, turn: -0.17 }];
  const CENTER = { x: 0, y: 0.12, z: 1.1 }, OPEN_ANGLE = 1.92, BURST_AT = 2.1, RISE_SEC = 0.95;
  const DUST = 70, GLITTER = 150, LAMP = 0.3;

  let THREE = null, kit = null, loading = null, off = false;
  const api = { lastError: null };
  const calm = Boolean(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
  const smooth = t => t * t * (3 - 2 * t), outCubic = t => 1 - Math.pow(1 - t, 3);
  const outBack = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);

  // ---------------- 켜기·끄기 ----------------
  function mode() {
    try {
      const raw = localStorage.getItem(MODE_KEY); if (raw === 'on') return 'on';
      const v = raw ? JSON.parse(raw) : null; if (v && v.off && Date.now() - v.off < RETRY_AFTER_MS) return 'off';
    } catch (e) { /* 저장소를 못 쓰면 기본값으로 */ }
    return 'auto';
  }
  function webglOk() { try { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'); if (g && g.getExtension('WEBGL_lose_context')) g.getExtension('WEBGL_lose_context').loseContext(); return Boolean(g); } catch (e) { return false; } }
  function giveUp(reason, remember) {
    api.lastError = reason; off = true;
    if (remember) { try { localStorage.setItem(MODE_KEY, JSON.stringify({ off: Date.now() })); } catch (e) { /* 저장 못 해도 이번에는 꺼진 채로 둔다 */ } }
  }
  /** 미리 불러 두기. 쓸 수 있으면 true */
  function prepare() {
    if (off || mode() === 'off' || !window.REWARD3D_MODELS) return Promise.resolve(false);
    if (!loading) {
      if (!webglOk()) { giveUp('no-webgl', false); return Promise.resolve(false); }
      loading = import(THREE_URL).then(m => { THREE = m; kit = window.REWARD3D_MODELS.create(m); return true; }).catch(err => { giveUp('load: ' + ((err && err.message) || err), false); return false; });
    }
    return loading;
  }

  // ---------------- 무대 만들기 ----------------
  function curtainTexture() {
    return kit.texture(kit.paint(1024, 1024, (g, w, h) => {
      let x = 0, seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      while (x < w) {                                        // 주름 하나하나: 볼록한 가운데는 밝고 접힌 곳은 깊게 어둡다
        const fold = 22 + rnd() * 26, tone = 0.72 + rnd() * 0.42;
        for (let i = 0; i < fold; i++) { const u = i / fold, k = clamp(Math.pow(Math.sin(u * Math.PI), 1.35) * tone + 0.12 * Math.sin(u * 9), 0, 1.1); g.fillStyle = `rgb(${Math.round(lerp(6, 44, k))},${Math.round(lerp(10, 66, k))},${Math.round(lerp(30, 132, k))})`; g.fillRect(x + i, 0, 1.2, h); }
        x += fold;
      }
      const lamp = g.createRadialGradient(w / 2, h * 0.52, 30, w / 2, h * 0.52, w * 0.5); lamp.addColorStop(0, 'rgba(255,214,150,.34)'); lamp.addColorStop(0.4, 'rgba(150,140,200,.12)'); lamp.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = lamp; g.fillRect(0, 0, w, h);
      const fade = g.createLinearGradient(0, 0, 0, h); fade.addColorStop(0, 'rgba(5,9,24,.86)'); fade.addColorStop(0.34, 'rgba(5,9,24,.12)'); fade.addColorStop(0.72, 'rgba(5,9,24,.05)'); fade.addColorStop(1, 'rgba(5,9,24,.8)'); g.fillStyle = fade; g.fillRect(0, 0, w, h);
    }));
  }
  // 가장자리가 부드럽게 사라지는 빛기둥. narrow·wide는 좁은 쪽·넓은 쪽 너비(그림 너비에 대한 비율), 좁은 쪽이 아래(y=h)
  function beamTexture(narrow, wide) {
    return kit.texture(kit.paint(256, 256, (g, w, h) => {
      const px = g.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        const k = 1 - y / (h - 1), half = lerp(narrow, wide, k) / 2, along = Math.pow(1 - k, 0.85) * Math.min(1, (h - 1 - y) / 10 + 0.35);
        for (let x = 0; x < w; x++) { const d = Math.abs(x / (w - 1) - 0.5) / half, side = d >= 1 ? 0 : Math.pow(1 - d * d, 1.7), i = (y * w + x) * 4; px.data[i] = 255; px.data[i + 1] = 226; px.data[i + 2] = 168; px.data[i + 3] = 255 * side * along; }
      }
      g.putImageData(px, 0, 0);
    }));
  }
  function buildLights(scene, renderer) {
    // 금속과 옻칠에 비칠 큰 조명판들
    const room = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), panel = new THREE.PlaneGeometry(1, 1);
    room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: '#1B2440', side: THREE.BackSide })));
    [[-5, 6, 6, 4, 4, '#FFF0D2', 6.5], [6, 5, 4, 2, 6, '#FFE2B0', 4.5], [0, 8.5, 1, 7, 2.2, '#FFF6E6', 2.2], [0, 3, -8, 10, 3, '#7FA0FF', 2.2], [0, 2.2, 9, 12, 3.4, '#FFD9A0', 1.05], [0, -3, 8, 12, 3, '#E8A656', 0.8]].forEach(([x, y, z, w, h, c, power]) => { const p = new THREE.Mesh(panel, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(power), side: THREE.DoubleSide })); p.position.set(x, y, z); p.scale.set(w, h, 1); p.lookAt(0, 0.6, 0); room.add(p); });
    scene.environment = pm.fromScene(room, 0.02).texture; pm.dispose();
    scene.add(new THREE.HemisphereLight('#B9C8FF', '#33200F', 0.7));
    const key = new THREE.DirectionalLight('#FFEACB', 2.3); key.position.set(-3, 7.5, 6); key.target.position.set(0, 0.6, 0); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -3.2, right: 3.2, top: 3.6, bottom: -2.4, near: 1, far: 20 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.radius = 5;
    const rim = new THREE.DirectionalLight('#8FB0FF', 1.7); rim.position.set(3.5, 4, -5);
    const heart = new THREE.PointLight('#FFC462', 0, 7, 1.6);        // 열린 상자 안에서 나오는 빛
    scene.add(key, key.target, rim, heart);
    return { key, heart };
  }
  function buildSet(scene, spots) {
    const back = new THREE.Mesh(new THREE.PlaneGeometry(17, 17), new THREE.MeshBasicMaterial({ map: curtainTexture(), toneMapped: false })); back.position.set(0, 1.4, -4.6); scene.add(back);
    const satin = new THREE.MeshStandardMaterial({ color: '#141E3F', roughness: 0.5, metalness: 0.3 }), velvet = new THREE.MeshStandardMaterial({ color: '#5E1530', roughness: 0.96 }), side = new THREE.MeshStandardMaterial({ color: '#121A36', roughness: 0.5, metalness: 0.2 });
    const solid = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; scene.add(o); return o; };
    solid(new THREE.CircleGeometry(9, 64).rotateX(-Math.PI / 2), satin).position.y = -0.14;
    solid(new THREE.CylinderGeometry(2.62, 2.7, 0.14, 96), [side, satin, side]).position.y = -0.07;
    const ring = (r, t) => new THREE.TorusGeometry(r, t, 10, 96).rotateX(Math.PI / 2);
    const rings = [ring(2.63, 0.034)];
    const stands = spots.map(s => {
      const g = new THREE.Group(), h = s.y, r = 0.93; g.position.set(s.x, 0, s.z); scene.add(g);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.05, h, 72), [side, velvet, side]); drum.position.y = h / 2; drum.receiveShadow = true; drum.castShadow = true;
      const trim = new THREE.Mesh(kit.merge([ring(r, 0.026).translate(0, h, 0), ring(r + 0.05, 0.022).translate(0, 0.02, 0)]), kit.goldMat); g.add(drum, trim); return g;
    });
    const trim = new THREE.Mesh(kit.merge(rings), kit.goldMat); trim.position.y = 0; scene.add(trim);
    // 위에서 내려오는 조명 기둥
    const lampMap = beamTexture(0.3, 0.98), lampGeo = new THREE.PlaneGeometry(2.7, 6.4).rotateZ(Math.PI).translate(0, 3.2, 0);
    const lamps = spots.map(s => { const m = new THREE.Mesh(lampGeo, new THREE.MeshBasicMaterial({ map: lampMap, transparent: true, opacity: LAMP, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false })); m.position.set(s.x, s.y - 0.1, s.z - 0.2); scene.add(m); return m; });
    return { stands, lamps };
  }
  // 떠다니는 먼지와 솟아오르는 금가루 (점으로 그려 가볍다)
  function buildDots(scene) {
    const dot = kit.softDot('rgba(255,252,235,1)', 'rgba(255,206,110,.75)');
    const cloud = (n, size) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, toneMapped: false })); p.frustumCulled = false; scene.add(p); return p;
    };
    const air = cloud(DUST, 0.055), gold = cloud(GLITTER, 0.12);
    const motes = Array.from({ length: DUST }, () => ({ x: (Math.random() - 0.5) * 4.6, y: Math.random() * 4.6, z: (Math.random() - 0.5) * 3.6, s: Math.random() * 6.3, v: 0.05 + Math.random() * 0.1 }));
    const bits = Array.from({ length: GLITTER }, () => ({ life: 0, max: 1, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, s: 0 })); let next = 0;
    const HUES = [[1, 0.86, 0.45], [1, 0.95, 0.75], [1, 0.7, 0.35], [0.8, 0.9, 1]];
    return {
      burst(n, from, power, spread = 1) {
        for (let i = 0; i < n; i++) { const o = bits[next++ % GLITTER], a = Math.random() * 6.283, r = Math.random(); o.max = o.life = 0.9 + Math.random() * 1.3; o.x = from.x + Math.cos(a) * r * 0.5; o.y = from.y; o.z = from.z + Math.sin(a) * r * 0.3; o.vx = Math.cos(a) * r * 1.5 * spread; o.vz = Math.sin(a) * r * 1.2 * spread; o.vy = power * (0.55 + Math.random() * 0.75); o.s = Math.random() * 6; o.hue = HUES[Math.floor(Math.random() * HUES.length)]; }
      },
      step(sec, dt, glow) {
        const ap = air.geometry.attributes.position, ac = air.geometry.attributes.color, gp = gold.geometry.attributes.position, gc = gold.geometry.attributes.color;
        motes.forEach((o, i) => { o.y += o.v * dt; if (o.y > 4.8) o.y = -0.1; ap.setXYZ(i, o.x + Math.sin(sec * 0.4 + o.s) * 0.2, o.y, o.z); const k = (0.35 + 0.3 * Math.sin(sec * 1.7 + o.s * 3)) * glow; ac.setXYZ(i, k, k * 0.88, k * 0.62); });
        bits.forEach((o, i) => {
          if (o.life <= 0) { gc.setXYZ(i, 0, 0, 0); return; }
          o.life -= dt; o.vy -= 3.1 * dt; const drag = Math.pow(0.45, dt); o.vx *= drag; o.vz *= drag; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
          const k = Math.max(0, Math.min(1, o.life / o.max * 1.8)) * (0.62 + 0.38 * Math.sin(sec * 16 + o.s)); gp.setXYZ(i, o.x, o.y, o.z); gc.setXYZ(i, o.hue[0] * k, o.hue[1] * k, o.hue[2] * k);
        });
        ap.needsUpdate = ac.needsUpdate = gp.needsUpdate = gc.needsUpdate = true;
      },
    };
  }

  /**
   * 무대를 연다. 쓸 수 없으면 null
   * @param {HTMLElement} host 캔버스를 넣을 자리(화면 전체)
   * @param {{ kind?: 'chests'|'gift', onSlow?: () => void }} opts
   */
  function stage(host, { kind = 'chests', onSlow = null } = {}) {
    if (off || !kit) return null;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { giveUp('context: ' + e.message, false); return null; }
    const gift = kind === 'gift', spots = gift ? [{ x: 0, y: 0.3, z: 0.2, turn: 0.42 }] : SPOTS;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60), ray = new THREE.Vector3(), tmp = new THREE.Vector3();
    let sharp = Math.min(window.devicePixelRatio || 1, 2), W = 1, H = 1, raf = 0, last = 0, sec = 0, dead = false, warm = 0, gaps = [], chosen = -1, opened = false, shake = 0, tweens = [], seen = { home: null, close: null }, camK = 0, settle = null;
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setClearColor('#0A1024', 1);
    const cv = renderer.domElement; cv.className = 'rw-cv'; cv.setAttribute('aria-hidden', 'true');
    const lights = buildLights(scene, renderer), set = buildSet(scene, spots), dots = buildDots(scene);
    const boxes = spots.map((s, i) => {
      const m = gift ? kit.gift() : kit.chest({ lacquer: LACQUER[i], label: String(i + 1) }), g = new THREE.Group(); g.add(m.root); g.position.set(s.x, s.y, s.z); g.rotation.y = s.turn; scene.add(g); m.light(0, 0);
      return { m, g, s, fall: calm ? 1 : -0.18 * i, hop: -1, hopAt: 1.5 + i * 1.15, press: 0, pressTo: 0, squash: 0, squashV: 0, rattle: 0, lid: 0, size: 1 };
    });
    // 열린 상자에서 솟는 빛기둥과 둥글게 도는 빛살
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5).translate(0, 2.5, 0), new THREE.MeshBasicMaterial({ map: beamTexture(0.36, 0.98), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false })); beam.visible = false; scene.add(beam);
    const rays = window.FX_ART ? new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: kit.texture(FX_ART.rays('#FFD98A').pic), transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false })) : null; if (rays) { rays.visible = false; scene.add(rays); }
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), kit.glowMat()); flash.visible = false; flash.material.depthTest = false; flash.renderOrder = 4; scene.add(flash);
    const item = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, toneMapped: false })); item.visible = false; item.renderOrder = 5; scene.add(item);

    // ---- 카메라: 화면 비율에 맞춰 거리와 높이를 정한다 ----
    function shot({ wide, tall, look, lookAt }) {           // 가로 wide·세로 tall 이 다 보이게, look 높이가 화면 위에서 lookAt(0~1) 자리에 오게
      const t = Math.tan(FOV * Math.PI / 360), dist = Math.max(wide / (2 * t * camera.aspect), tall / (2 * t)), seenH = 2 * t * dist;
      return { dist, y: look + (lookAt - 0.5) * seenH, seenH };
    }
    function frameShots() {
      seen = { home: shot(gift ? { wide: 2.7, tall: 5.4, look: 1.05, lookAt: 0.56 } : { wide: 4.05, tall: 6.3, look: 1.02, lookAt: 0.545 }), close: shot({ wide: 2.62, tall: 4.7, look: CENTER.y + 0.6, lookAt: 0.77 }) };
    }
    function resize() {
      if (dead) return; W = Math.max(1, host.clientWidth); H = Math.max(1, host.clientHeight);
      renderer.setPixelRatio(sharp); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); frameShots();
    }
    function aimCamera() {
      const k = smooth(camK), a = seen.home, b = seen.close, y = lerp(a.y, b.y, k), dist = lerp(a.dist, b.dist, k), z = lerp(gift ? 0.2 : 0.3, CENTER.z, k), tilt = lerp(0.27, 0.2, k), sway = calm ? 0 : Math.sin(sec * 0.35) * 0.05 * (1 - k * 0.6);
      const jolt = shake * 0.05; camera.position.set(Math.sin(sway) * dist + Math.sin(sec * 61) * jolt, y + Math.sin(tilt) * dist + Math.cos(sec * 53) * jolt, z + Math.cos(tilt) * dist); camera.lookAt(0, y, z);
    }

    // ---- 시간표 ----
    const at = (delay, dur, fn, ease = t => t) => tweens.push({ t: -delay, dur: Math.max(0.001, dur), fn, ease });
    const now = (delay, fn) => at(delay, 0.001, k => { if (k >= 1) fn(); });
    function runTweens(dt) { tweens = tweens.filter(tw => { tw.t += dt; if (tw.t < 0) return true; const k = Math.min(1, tw.t / tw.dur); tw.fn(tw.ease(k)); return k < 1; }); }

    function stepBox(b, i, dt) {
      const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (let j = 0; j < n; j++) { b.squashV += (-260 * b.squash - 11 * b.squashV) * h; b.squash = clamp(b.squash + b.squashV * h, -0.3, 0.3); }
      b.press += (b.pressTo - b.press) * Math.min(1, dt * 16);
      let y = 0, lean = 0, clack = 0;
      if (b.fall < 1) { const was = b.fall; b.fall = Math.min(1, b.fall + dt / 0.62); const k = Math.max(0, b.fall); y = k < 0.6 ? 4.2 * (1 - Math.pow(k / 0.6, 2)) : 0.22 * Math.sin((k - 0.6) / 0.4 * Math.PI); if (was < 0.6 && b.fall >= 0.6) { b.squashV = -4; shake = Math.max(shake, 0.35); if (api.onLand) api.onLand(i); } }
      else if (chosen < 0 && !calm) {                       // 차례대로 들썩: "나를 골라 보세요"
        b.hopAt -= dt; if (b.hopAt <= 0) { b.hop = 0; b.hopAt = spots.length * 1.15 + 0.6; b.squashV = -1.6; }
        if (b.hop >= 0) { b.hop += dt / 0.56; if (b.hop >= 1) { b.hop = -1; b.squashV = -2.6; } else { y = 0.2 * 4 * b.hop * (1 - b.hop); clack = Math.abs(Math.sin(b.hop * 12)) * 0.1 * (1 - b.hop); lean = Math.sin(b.hop * 14) * 0.035; } }
      }
      const jig = b.rattle ? Math.sin(sec * 46) * 0.07 * b.rattle : 0; if (b.rattle) { y += Math.abs(Math.sin(sec * 23)) * 0.09 * b.rattle; clack = Math.max(clack, Math.abs(Math.sin(sec * 31)) * 0.2 * b.rattle); }
      const q = b.squash - b.press * 0.05; b.g.scale.set(b.size * (1 - q * 0.5), b.size * (1 + q), b.size * (1 - q * 0.5)); b.m.body.position.y = y; b.m.body.rotation.z = lean + jig; b.m.body.rotation.x = b.rattle ? Math.sin(sec * 39) * 0.025 * b.rattle : 0;
      b.m.open(opened && i === chosen ? b.lid : clack);
      if (chosen < 0) b.m.light(0, clack * 5); else if (i === chosen && !opened) b.m.light(0.12 * b.rattle, clamp(b.rattle * 0.75 + clack * 2, 0, 1));
    }
    function draw(t) {
      raf = 0; if (dead) return; if (!cv.isConnected) { dispose(); return; }
      const gap = last ? t - last : 16, dt = clamp(gap / 1000, 0.001, 0.05); last = t;
      if (!document.hidden) {
        sec += dt; shake = Math.max(0, shake - dt * 2.4); runTweens(dt); boxes.forEach((b, i) => stepBox(b, i, dt)); dots.step(sec, dt, opened ? 1.3 : 0.85);
        if (opened) { const p = 0.85 + 0.15 * Math.sin(sec * 3.1); beam.material.opacity = beam.userData.power * p; lights.heart.intensity = lights.heart.userData.power * p; if (Math.random() < dt * 9) dots.burst(1, { x: CENTER.x, y: CENTER.y + 0.9, z: CENTER.z }, 1.9, 0.6); }
        aimCamera(); if (rays && rays.visible) { rays.quaternion.copy(camera.quaternion); rays.rotateZ(sec * 0.16); }
        try { renderer.render(scene, camera); } catch (err) { giveUp('render: ' + err.message, false); dispose(); if (onSlow) onSlow(); return; }
        watch(gap);
      }
      if (!dead) raf = requestAnimationFrame(draw);
    }
    function watch(gap) {                                    // 버거우면 선명도를 낮추고, 고르기 전이라면 그림 화면으로 바꾼다
      if (warm++ < 6 || gap > 1500 || mode() === 'on') return; gaps.push(gap); if (gaps.length < CHECK_FRAMES) return;
      const avg = gaps.reduce((s, g) => s + g, 0) / gaps.length; gaps = [];
      if (avg > SOFT_GAP_MS && sharp > 1) { sharp = sharp > 1.4 ? 1.4 : 1; if (sharp === 1) { renderer.shadowMap.enabled = false; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); } resize(); }
      else if (avg > SLOW_GAP_MS) { try { localStorage.setItem(MODE_KEY, JSON.stringify({ off: Date.now() })); } catch (e) { /* 다음에 다시 재면 된다 */ } if (chosen < 0) { giveUp(`slow ${Math.round(avg)}ms`, false); dispose(); if (onSlow) onSlow(); } }
    }

    // 화면 위 자리(0~1)와 카메라에서의 거리로 세상 속 위치를 구한다
    function placeOnScreen(sx, sy, dist) { ray.set(sx * 2 - 1, 1 - sy * 2, 0.5).unproject(camera).sub(camera.position).normalize(); const f = tmp.set(0, 0, -1).applyQuaternion(camera.quaternion); return ray.multiplyScalar(dist / ray.dot(f)).add(camera.position).clone(); }

    /**
     * 상자를 연다. art가 있으면 그 그림이 상자에서 떠올라 화면 가운데 멈추고, 그 자리(px)를 돌려준다
     * @param {number} i @param {{ art?: HTMLCanvasElement|null, aspect?: number, tall?: number, centerY?: number, onCue?: (name: string) => void }} o
     * @returns {Promise<{left:number, top:number, width:number, height:number}>}
     */
    function pick(i, { art = null, aspect = 0.7, tall = 0.34, centerY = 0.42, onCue = () => {} } = {}) {
      if (chosen >= 0 || dead) return Promise.reject(new Error('already picked'));
      chosen = i; const b = boxes[i], from = b.g.position.clone(), turn = b.g.rotation.y, quick = calm ? 0.35 : 1; b.hop = -1; b.fall = 1; b.pressTo = 0;
      at(0, 0.6 * quick, k => { b.g.position.set(lerp(from.x, CENTER.x, k), lerp(from.y, CENTER.y, k) + Math.sin(k * Math.PI) * 0.95 * quick, lerp(from.z, CENTER.z, k)); b.g.rotation.y = lerp(turn, 0, k); }, smooth);
      now(0.6 * quick, () => { b.squashV = -5; shake = 0.7; onCue('land'); });
      at(0.05, 0.95 * quick, k => { camK = k; }); set.lamps.forEach(l => at(0, 0.5, k => { l.material.opacity = LAMP * (1 - k); l.visible = k < 1; }));
      boxes.forEach((o, j) => { if (j !== i) at(0, 0.5 * quick, k => { o.size = Math.max(0.001, 1 - k); o.g.position.z = o.s.z - k * 1.2; o.g.visible = k < 1; }, smooth); });
      set.stands.forEach(s => at(0.12, 0.5 * quick, k => { s.position.y = -k * 1.3; s.visible = k < 1; }, smooth));
      [[0.8, 0.28, 0.45], [1.22, 0.32, 0.75], [1.66, 0.44, 1.15]].forEach(([t0, len, power]) => { now(t0 * quick, () => onCue('rattle')); at(t0 * quick, len * quick, k => { b.rattle = Math.sin(k * Math.PI) * power * (calm ? 0.3 : 1); }); });
      const burstAt = BURST_AT * quick;
      now(burstAt, () => { opened = true; b.rattle = 0; b.squashV = 6; shake = 1; lights.heart.position.set(CENTER.x, CENTER.y + 0.95, CENTER.z - 0.05); lights.heart.userData.power = 0; beam.position.set(CENTER.x, CENTER.y + 0.66, CENTER.z - 0.1); beam.userData.power = 0; beam.visible = flash.visible = true; dots.burst(calm ? 24 : 95, { x: CENTER.x, y: CENTER.y + 0.7, z: CENTER.z }, 3.5); onCue('open'); });
      at(burstAt, 0.62, k => { b.lid = OPEN_ANGLE * k; b.m.light(clamp(k, 0, 1), clamp(1 - k * 1.4, 0, 1)); }, outBack);
      at(burstAt, 0.45, k => { beam.userData.power = 0.72 * k; lights.heart.userData.power = (gift ? 2.2 : 4.2) * k; }, outCubic);
      at(burstAt, 0.75, k => { const s = lerp(1.2, 7.5, k); flash.position.set(CENTER.x, CENTER.y + 0.95, CENTER.z + 0.5); flash.quaternion.copy(camera.quaternion); flash.scale.set(s, s, 1); flash.material.opacity = (1 - k) * 0.95; flash.visible = k < 1; }, outCubic);
      const restBox = () => { const h = H * tall, w = h * aspect; return { left: W / 2 - w / 2, top: H * centerY - h / 2, width: w, height: h }; };
      return new Promise(resolve => {
        settle = () => { settle = null; resolve(art ? restBox() : null); };                  // 여는 도중에 3D가 꺼져도 dispose()가 불러 준다: 선물은 꼭 나와야 한다
        const arrive = () => { if (settle) settle(); };
        if (!art) { now(burstAt + 0.75, arrive); return; }
        item.material.map = kit.texture(art); item.material.needsUpdate = true;
        const start = new THREE.Vector3(CENTER.x, CENTER.y + 0.42, CENTER.z), look = new THREE.Quaternion(), spin = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), t = Math.tan(FOV * Math.PI / 360);
        const rise = RISE_SEC * (calm ? 0.5 : 1);
        at(burstAt + 0.16, rise, k => {
          const dist = seen.close.dist - 1.1, goal = placeOnScreen(0.5, centerY, dist), high = 2 * t * dist * tall, s = lerp(0.12, 1, outCubic(Math.min(1, k * 1.15))) * high; item.visible = true;
          item.position.lerpVectors(start, goal, k); item.position.y += Math.sin(k * Math.PI) * 0.35; look.copy(camera.quaternion); spin.setFromAxisAngle(up, (1 - k) * (calm ? 0 : Math.PI * 4)); item.quaternion.copy(look).multiply(spin); item.scale.set(s * aspect, s, 1);
          if (rays) { rays.visible = true; rays.position.copy(goal).addScaledVector(tmp.set(0, 0, -1).applyQuaternion(camera.quaternion), 0.6); rays.scale.setScalar(high * 3.1); rays.material.opacity = 0.34 * k; }
        }, smooth);
        now(burstAt + 0.2, () => onCue('rise'));
        now(burstAt + 0.16 + rise + 0.02, arrive);
      });
    }
    // 각 상자가 화면에서 차지하는 자리 (누르는 버튼과 이름표를 맞추는 데 쓴다)
    function rects() {
      camera.updateMatrixWorld(); return boxes.map(b => {
        const pts = [[-0.86, 0], [0.86, 0], [-0.86, b.m.height], [0.86, b.m.height]].map(([x, y]) => tmp.set(b.s.x + x, b.s.y + y, b.s.z + 0.5).project(camera).clone()), xs = pts.map(p => (p.x + 1) / 2 * W), ys = pts.map(p => (1 - p.y) / 2 * H);
        return { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
      });
    }
    function dispose() {
      if (dead) return; dead = true; if (raf) cancelAnimationFrame(raf); window.removeEventListener('resize', resize); tweens = [];
      const own = new Set([kit.goldMat]);                       // 상자 모형끼리 함께 쓰는 재질은 남겨 둔다
      scene.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (!own.has(m)) { ['map', 'bumpMap'].forEach(k => { if (m[k]) m[k].dispose(); }); m.dispose(); } }); });
      if (scene.environment) scene.environment.dispose(); renderer.dispose(); renderer.forceContextLoss(); cv.remove(); if (settle) settle();
    }

    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!dead) { giveUp('context-lost', false); const early = chosen < 0; dispose(); if (early && onSlow) onSlow(); } });
    host.appendChild(cv); window.addEventListener('resize', resize); resize(); aimCamera();
    try { renderer.compile(scene, camera); } catch (err) { giveUp('compile: ' + err.message, false); dispose(); return null; }
    raf = requestAnimationFrame(draw);
    return {
      type: '3d', rects, pick, dispose,
      press(i, on) { if (boxes[i]) boxes[i].pressTo = on ? 1 : 0; },
      hideItem() { item.visible = false; },
      sparkle(n = 40) { dots.burst(n, { x: CENTER.x, y: CENTER.y + 0.8, z: CENTER.z }, 3.2); },
      stats: () => ({ sharp, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, chosen, opened, sec }),
    };
  }

  Object.assign(api, { prepare, stage, status: () => (off ? 'off' : kit ? 'ready' : loading ? 'loading' : 'idle') });
  window.REWARD3D = api;
})();
