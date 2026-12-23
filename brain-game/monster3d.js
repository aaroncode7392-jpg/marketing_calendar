// ==========================================================
// 👾 몬스터 3D 무대 (Three.js) — 게임 화면의 .typing-boss 그림 자리에 살아 있는 3D 몬스터를 세운다
// 게임 코드는 건드리지 않는다. 게임이 원래 하던 표시만 지켜보고 따라 움직인다:
//   .hit 이 붙으면 맞은 반응 · .boss-die 가 붙으면 쓰러짐 · 체력 막대 너비로 지친 정도(반창고·땀)
// 엄마 화면(.is-691105)처럼 몬스터가 숨겨진 곳에서는 아무것도 하지 않는다.
// WebGL이 없거나 폰에 버거우면 스스로 빠지고 원래 그림(assets/*_monster.png)이 그대로 보인다.
// ==========================================================
(function () {
  const SCRIPT_URL = (document.currentScript && document.currentScript.src) || location.href;
  const THREE_URL = new URL('vendor/three.module.min.js', SCRIPT_URL).href;
  const MODE_KEY = 'monster3dMode', RETRY_AFTER_MS = 3 * 864e5;     // {"off": 시각} 또는 "on"(시험용으로 항상 켬)
  const VIEW_W = 204, VIEW_H = 192;                                   // 그림 자리(110px)보다 넉넉하게: 날개·튀어 오르는 동작이 잘리지 않게
  const HURT_SEC = 0.55, DIE_SEC = 1.15, ENTER_SEC = 0.75, SPARKS = 48;
  const CHECK_FRAMES = 40, CHECK_MS = 1800, SOFT_GAP_MS = 34, SLOW_GAP_MS = 55, HIDDEN_GAP_MS = 3000;
  const SIZE = { bat: 0.82, king: 0.88, mushroom: 0.94 };                    // 귀·뿔·왕관이 긴 몬스터는 조금 작게
  const STAGE = { pig: ['#8CCB62', '#A9744A'], bat: ['#8E83B8', '#5C5280'], mushroom: ['#7DB457', '#8A6242'], king: ['#D9A441', '#8C2F3A'], slime: ['#EAD2A0', '#B98A4E'] };

  let THREE = null, loading = null, models = null, renderer = null, scene = null, camera = null, state = 'idle';
  let host = null, actor = null, rafId = 0, lastAt = 0, gaps = [], sharp = 2, classWatch = null, sparks = null, stage = null;
  const actors = new Map(), api = { lastError: null };
  const calm = Boolean(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t);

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
  function webglOk() { try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  function turnOff(reason, remember) {
    api.lastError = reason; state = 'off';
    if (remember) { try { localStorage.setItem(MODE_KEY, JSON.stringify({ off: Date.now() })); } catch (e) { /* 저장 못 해도 이번에는 꺼진 채로 둔다 */ } }
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    if (host) host.classList.remove('m3d');
    if (renderer) renderer.domElement.remove();
  }

  function injectStyle() {
    const st = document.createElement('style');
    st.textContent = `
      .typing-boss.m3d.m3d.m3d{background-image:none!important;filter:none;animation:none;position:relative;}
      .m3d-cv{position:absolute;left:50%;bottom:-10px;width:${VIEW_W}px;height:${VIEW_H}px;margin-left:${-VIEW_W / 2}px;pointer-events:none;animation:m3dIn .25s ease-out both;}
      @keyframes m3dIn{from{opacity:0;}to{opacity:1;}}`;
    document.head.appendChild(st);
  }

  // ---------------- 무대·조명 ----------------
  function buildWorld() {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, sharp));
    renderer.setSize(VIEW_W, VIEW_H, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;                         // 원래 그림의 또렷한 색을 그대로 살린다
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.className = 'm3d-cv';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); turnOff('context-lost', false); });
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(27.2, VIEW_W / VIEW_H, 0.1, 40);
    camera.position.set(0, 2.0, 7.5); camera.lookAt(0, 1.24, 0);
    // 사진관처럼 큰 조명판 세 개가 눈동자와 몸에 비친다
    const room = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), panel = new THREE.PlaneGeometry(1, 1);
    room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: '#6E7688', side: THREE.BackSide })));
    [[-5, 6, 5, 4, 3.4, 5], [6, 4, 4, 2, 5, 3], [0, 5, -7, 9, 3, 4]].forEach(([x, y, z, w, h, power]) => { const p = new THREE.Mesh(panel, new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power * 0.96), side: THREE.DoubleSide })); p.position.set(x, y, z); p.scale.set(w, h, 1); p.lookAt(0, 0.5, 0); room.add(p); });
    scene.environment = pm.fromScene(room, 0.03).texture; pm.dispose();
    scene.add(new THREE.HemisphereLight('#FFFFFF', '#A58C78', 0.62));
    const key = new THREE.DirectionalLight('#FFF1DA', 1.75); key.position.set(-3.2, 6, 5); key.target.position.set(0, 0.9, 0); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 3.2, bottom: -1.6, near: 1, far: 16 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.025; key.shadow.radius = 5;
    const rim = new THREE.DirectionalLight('#CFE0FF', 1.5); rim.position.set(3.5, 3.6, -4.5);
    scene.add(key, key.target, rim);
    buildStage(); buildSparks();
  }

  function buildStage() {
    const top = new THREE.MeshStandardMaterial({ roughness: 0.9 }), side = new THREE.MeshStandardMaterial({ roughness: 0.95 }), g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.3, 0.16, 64), [side, top, side]); disc.position.y = -0.08; disc.receiveShadow = true;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(1.41, 0.045, 12, 72), top); lip.rotation.x = Math.PI / 2; lip.position.y = -0.03; lip.receiveShadow = true;
    const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.03, 0.15, 5), top, 42), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let a = 17; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
    for (let i = 0; i < 42; i++) { const ang = Math.floor(i / 3) / 14 * 6.283 + rnd() * 0.12, r = 1.18 + rnd() * 0.16, k = 0.6 + rnd() * 0.8; tufts.setMatrixAt(i, m.compose(p.set(Math.sin(ang) * r, 0.05 * k, Math.cos(ang) * r), q.setFromEuler(e.set((rnd() - 0.5) * 0.7, 0, (rnd() - 0.5) * 0.7)), s.setScalar(k))); }
    tufts.receiveShadow = true;
    g.add(disc, lip, tufts); scene.add(g);
    stage = { group: g, tufts, paint(kind) { top.color.set(STAGE[kind][0]); side.color.set(STAGE[kind][1]); tufts.visible = kind === 'pig' || kind === 'mushroom'; } };
  }

  // ---------------- 별 조각 ----------------
  function starGeometry() {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.45 : 1, a = i / 10 * Math.PI * 2 + Math.PI / 2; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2 }); g.translate(0, 0, -0.12); return g;
  }
  function buildSparks() {
    const im = new THREE.InstancedMesh(starGeometry(), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, metalness: 0.1, emissive: '#FFB020', emissiveIntensity: 0.35 }), SPARKS);
    im.frustumCulled = false; scene.add(im);
    const COLORS = ['#FFD23F', '#FF9F43', '#FFF1B8', '#FF6B6B'].map(c => new THREE.Color(c));
    const list = Array.from({ length: SPARKS }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, vr: 0, size: 0 }));
    list.forEach((_, i) => im.setColorAt(i, COLORS[i % COLORS.length]));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(); let next = 0;
    sparks = {
      burst(n, y, power) {
        for (let i = 0; i < n; i++) { const o = list[next++ % SPARKS], a = Math.random() * 6.283, up = 0.4 + Math.random(); o.max = o.life = 0.5 + Math.random() * 0.45; o.x = Math.cos(a) * 0.5; o.y = y + Math.random() * 0.4; o.z = 0.6; o.vx = Math.cos(a) * power * (0.6 + Math.random() * 0.6); o.vy = up * power * 0.9; o.vz = 0.4 + Math.random() * 1.2; o.r = Math.random() * 6; o.vr = (Math.random() - 0.5) * 14; o.size = 0.06 + Math.random() * 0.07; }
      },
      step(dt) {
        list.forEach((o, i) => {
          o.life = Math.max(0, o.life - dt); o.vy -= 6.5 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.r += o.vr * dt;
          im.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q.setFromEuler(e.set(0, o.r * 0.6, o.r)), s.setScalar(o.size * Math.min(1, o.life / o.max * 2.2))));
        });
        im.instanceMatrix.needsUpdate = true;
      },
    };
  }

  // ---------------- 몬스터 한 마리의 몸 상태 ----------------
  function makeActor(kind) {
    const model = models[kind](), g = new THREE.Group();
    g.add(model.root); model.root.traverse(o => { if (o.isMesh) { o.castShadow = !(o.material && o.material.transparent); o.receiveShadow = o.castShadow; } });
    const glow = model.mats.map(m => ({ m, color: m.emissive.clone(), power: m.emissiveIntensity }));
    // 반창고 두 장과 땀방울, 쓰러질 때 머리 위를 도는 별
    const tape = new THREE.MeshStandardMaterial({ color: '#EDB27E', roughness: 0.75 }), pad = new THREE.MeshStandardMaterial({ color: '#FFF4E4', roughness: 0.9 });
    const strip = new THREE.CapsuleGeometry(0.1, 0.3, 8, 20), padGeo = new THREE.BoxGeometry(0.15, 0.17, 0.05), dot = new THREE.SphereGeometry(0.014, 8, 6), hole = new THREE.MeshStandardMaterial({ color: '#B97F4F', roughness: 0.9 });
    const patch = ({ on, at, face: [fx, fy, fz], roll }) => {
      const p = new THREE.Group(), b = new THREE.Mesh(strip, tape); b.scale.z = 0.3; p.add(b, new THREE.Mesh(padGeo, pad)); p.children[1].position.z = 0.012;
      [-1, 1].forEach(s => [-1, 1].forEach(u => { const d = new THREE.Mesh(dot, hole); d.position.set(u * 0.035, s * 0.16, 0.03); p.add(d); }));
      p.position.set(...at); p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(fx, fy, fz).normalize()); p.rotateZ(roll); p.visible = false; (on || model.body).add(p); return p;
    };
    const patches = model.patches.map(patch);
    const dropM = new THREE.MeshPhysicalMaterial({ color: '#8FD6FF', roughness: 0.05, clearcoat: 1, emissive: '#4AA8E8', emissiveIntensity: 0.25 });
    const drops = [-1, 1].map(s => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 14), dropM); d.scale.y = 1.45; d.visible = false; model.body.add(d); return { d, s }; });
    const halo = new THREE.Group(), starM = new THREE.MeshStandardMaterial({ color: '#FFD23F', emissive: '#FFB020', emissiveIntensity: 0.5, roughness: 0.35 }), sg = starGeometry();
    for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(sg, starM); st.scale.setScalar(0.1); const a = i / 4 * 6.283; st.position.set(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62); halo.add(st); }
    halo.position.y = model.height + 0.14; halo.visible = false; g.add(halo);
    return { kind, model, g, glow, patches, drops, halo, seed: Math.random() * 10, hp: 100, wob: 0, wobV: 0, lag: 0, lagV: 0, push: 0, pushV: 0, hurt: 0, flash: 0, enter: 0, die: -1, hopAt: 4, hop: -1, blinkAt: 2, look: [0, 0], lookTo: [0, 0], lookAt: 1, side: 1 };
  }

  function hit(a) {
    if (a.die >= 0) return;
    a.side = -a.side;
    a.wobV = clamp(a.wobV - 3.4, -5.5, 5.5); a.lagV = clamp(a.lagV + a.side * 4.6, -8, 8); a.pushV = clamp(a.pushV - 3.2, -6, 6);
    a.hurt = HURT_SEC; a.flash = 1; a.hop = -1;
    sparks.burst(5, 1.0, 2.1);
  }
  function faint(a) { if (a.die >= 0) return; a.die = 0; a.wobV = -5; sparks.burst(12, 1.2, 2.8); }

  // 용수철처럼 출렁이는 값들을 한 걸음 계산하고 모형에 입힌다
  function step(a, sec, dt) {
    const soft = a.model.soft || 1, amp = calm ? 0.35 : 1, tired = clamp((62 - a.hp) / 50, 0, 1), t = sec + a.seed;
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let i = 0; i < n; i++) {
      a.wobV += (-(230 / soft) * a.wob - (8.5 / soft) * a.wobV) * h; a.wob = clamp(a.wob + a.wobV * h, -0.36, 0.36);
      a.lagV += (-95 * a.lag - 6.5 * a.lagV) * h; a.lag = clamp(a.lag + a.lagV * h, -0.6, 0.6);
      a.pushV += (-90 * a.push - 13 * a.pushV) * h; a.push += a.pushV * h;
    }
    a.hurt = Math.max(0, a.hurt - dt); a.flash = Math.max(0, a.flash - dt * 4.5);

    let y = 0, spin = 0, size = SIZE[a.kind] || 1;
    if (a.enter < 1) {                                     // 등장: 위에서 떨어져 통통 튄다
      const was = a.enter; a.enter = Math.min(1, a.enter + dt / ENTER_SEC);
      const k = a.enter; y = k < 0.55 ? 2.6 * (1 - Math.pow(k / 0.55, 2)) : 0.28 * Math.sin((k - 0.55) / 0.45 * Math.PI);
      if (was < 0.55 && k >= 0.55) { a.wobV = -4.6; a.lagV = 3; }
    } else if (a.die < 0 && !calm) {                       // 가끔 폴짝 (지치면 덜 뛴다)
      a.hopAt -= dt;
      if (a.hopAt <= 0 && a.hop < 0 && a.hurt <= 0) { a.hop = 0; a.wobV = -1.8; a.hopAt = 4.5 + Math.random() * 4 + tired * 5; }
      if (a.hop >= 0) { a.hop += dt / 0.46; if (a.hop >= 1) { a.hop = -1; a.wobV = -2.6; a.lagV += a.side * 2; } else y = 0.42 * 4 * a.hop * (1 - a.hop) * (1 - tired * 0.5); }
    }
    if (a.die >= 0) {                                      // 쓰러짐: 어질어질 비틀 → 뱅글 돌며 작아져 사라짐
      a.die += dt / DIE_SEC; const k = clamp((a.die - 0.48) / 0.52, 0, 1);
      if (k > 0 && !a.poofed) { a.poofed = true; sparks.burst(26, 1.1, 3.6); }
      a.lag = Math.sin(a.die * 22) * 0.28 * (1 - k); spin = smooth(k) * 9; size *= 1 - smooth(k); y = Math.sin(k * Math.PI) * 0.7;
    }

    const breath = Math.sin(t * (2.1 + tired * 2.4)) * (0.016 + tired * 0.014) * soft * amp, q = clamp(a.wob * amp + breath, -0.4, 0.4);
    a.g.visible = size > 0.01; a.g.position.set(a.side * a.push * -0.16, y, a.push * 0.75);
    a.g.rotation.set(tired * 0.07, Math.sin(t * 0.55) * 0.34 * amp + spin, a.lag * 0.32);
    a.g.scale.set(size * (1 - q * 0.55), size * (1 + q), size * (1 - q * 0.55));
    a.model.pose({ t, wob: a.wob * amp, lag: a.lag * amp, tired, hop: Math.max(0, a.hop) });

    a.blinkAt -= dt; if (a.blinkAt < -0.16) a.blinkAt = 1.6 + Math.random() * 3.2;
    a.lookAt -= dt; if (a.lookAt <= 0) { a.lookTo = [(Math.random() - 0.5) * 2, (Math.random() - 0.7) * 1.4]; a.lookAt = 0.9 + Math.random() * 2; }
    const ease = Math.min(1, dt * 9); a.look = a.look.map((v, i) => v + (a.lookTo[i] - v) * ease);
    a.model.face.set({ mode: a.die >= 0 ? 'dizzy' : (a.hurt > 0 ? 'hurt' : 'open'), blink: a.blinkAt < 0 ? Math.sin(clamp(-a.blinkAt / 0.16, 0, 1) * Math.PI) : 0, lookX: a.look[0], lookY: a.look[1], tired, t });

    const f = a.flash * a.flash * 0.75;
    a.glow.forEach(({ m, color, power }) => { if (f > 0.002) { m.emissive.set('#FF5A3C'); m.emissiveIntensity = f; } else if (m.emissiveIntensity !== power || !m.emissive.equals(color)) { m.emissive.copy(color); m.emissiveIntensity = power; } });
    a.patches[0].visible = a.hp <= 66; a.patches[1].visible = a.hp <= 34;
    a.drops.forEach(({ d, s }, i) => { const k = (t * 0.55 + i * 0.5) % 1, [hx, hy, hz] = a.model.headTop; d.visible = tired > 0.45 && a.die < 0; d.position.set(s * (Math.abs(hx) + 0.34 + k * 0.1), hy - 0.12 - k * 0.55, hz * 0.62 + 0.1); d.scale.set(1 - k * 0.4, 1.45 - k * 0.5, 1 - k * 0.4); });
    a.halo.visible = a.die >= 0 && size > 0.05; a.halo.rotation.y = t * 7;
  }

  // ---------------- 계속 그리기 ----------------
  function readHp() {
    const bar = host.parentNode && host.parentNode.querySelector('.boss-hp-bar'), v = bar ? parseFloat(bar.style.width) : NaN;
    return Number.isFinite(v) ? clamp(v, 0, 100) : 100;
  }
  function frame(now) {
    rafId = 0;
    if (state !== 'ready' || !host || !host.isConnected || !actor) return;
    const gap = now - lastAt, dt = clamp(gap / 1000, 0.001, 0.05); lastAt = now;
    if (host.offsetParent !== null && !document.hidden) {
      try { actor.hp = readHp(); step(actor, now / 1000, dt); sparks.step(dt); renderer.render(scene, camera); } catch (err) { turnOff('render: ' + ((err && err.message) || err), false); return; }
      watchSpeed(gap);
      if (state !== 'ready') return;
    }
    rafId = requestAnimationFrame(frame);
  }
  function watchSpeed(gap) {
    if (gap > HIDDEN_GAP_MS || readModeCached === 'on') return;
    gaps.push(gap);
    const total = gaps.reduce((s, g) => s + g, 0);
    if (gaps.length < CHECK_FRAMES && !(gaps.length >= 4 && total >= CHECK_MS)) return;
    const avg = total / gaps.length; gaps = [];
    if (avg > SOFT_GAP_MS + 4 && sharp > 1) { sharp = 1; renderer.setPixelRatio(1); renderer.shadowMap.enabled = false; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); }
    else if (avg > SLOW_GAP_MS) turnOff(`slow ${Math.round(avg)}ms`, true);
  }
  let readModeCached = readMode();

  // ---------------- 게임 화면에 붙이기 ----------------
  function kindOf(el) {
    if (el.id === 'bossMathHard') return 'king';
    return ['pig', 'bat', 'mushroom'].find(k => el.classList.contains(k)) || 'slime';
  }
  function ensureLoaded() {
    if (!loading) loading = import(THREE_URL).then(mod => { THREE = mod; models = window.MONSTER_MODELS.create(THREE); buildWorld(); });
    return loading;
  }
  function mount(el) {
    if (state === 'off' || el === host || el.offsetParent === null) return;
    if (state === 'idle') {
      if (readModeCached === 'off' || !window.MONSTER_MODELS || !webglOk()) { state = 'off'; api.lastError = 'unsupported-or-slow'; return; }
      state = 'loading';
    }
    if (state === 'loading') {
      ensureLoaded().then(() => { if (state === 'loading') state = 'ready'; const now = document.querySelector('.typing-boss'); if (now) mount(now); }).catch(err => turnOff('load: ' + ((err && err.message) || err), false));
      return;
    }
    const kind = kindOf(el), before = actor;
    if (!actors.has(kind)) actors.set(kind, makeActor(kind));
    host = el; actor = actors.get(kind);
    const hp = readHp(), fresh = before !== actor || actor.die >= 0 || hp > actor.hp + 1;
    if (before && before !== actor) scene.remove(before.g);
    if (fresh) Object.assign(actor, { die: -1, poofed: false, enter: calm ? 1 : 0, hurt: 0, flash: 0, wob: 0, wobV: 0, lag: 0, lagV: 0, push: 0, pushV: 0, hop: -1, hopAt: 3.5 });
    actor.hp = hp; scene.add(actor.g); stage.paint(kind);
    el.classList.add('m3d'); el.appendChild(renderer.domElement);
    if (classWatch) classWatch.disconnect();
    let wasHit = el.classList.contains('hit');
    classWatch = new MutationObserver(list => {
      if (el.classList.contains('boss-die')) { faint(actor); return; }
      // 게임은 맞을 때마다 hit 을 뗐다가 다시 붙인다. 연달아 맞아도 하나하나 반응하도록 붙은 순간을 센다
      const added = list.some(m => !/\bhit\b/.test(m.oldValue || '')) && el.classList.contains('hit');
      if (added || (!wasHit && el.classList.contains('hit'))) hit(actor);
      wasHit = el.classList.contains('hit');
    });
    classWatch.observe(el, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    lastAt = performance.now(); gaps = [];
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  let queued = false;
  function look() { queued = false; const el = document.querySelector('.typing-boss'); if (el && el !== host) mount(el); }
  function start() {
    injectStyle();
    new MutationObserver(() => { if (!queued && state !== 'off') { queued = true; requestAnimationFrame(look); } }).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
    look();
  }
  Object.assign(api, { status: () => state, stats: () => (renderer ? { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, sharp, kind: actor && actor.kind, hp: actor && actor.hp, die: actor && actor.die } : null) });
  window.MONSTER3D = api;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
