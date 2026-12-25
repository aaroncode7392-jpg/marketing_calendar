// ==========================================================
// 🏠 로비(우리 집 거실) 3D 엔진 — 걷기 · 턱걸이 · 소파에서 차 마시기 · 이불 덮고 자기 · 게임하기 · 강아지
//   PET3D.setup(hooks)     : pet.js 가 모자·왕관 그리는 함수를 넘겨준다
//   PET3D.frame(ctx, s)    : 한 장면을 그려 ctx 위에 얹는다. 준비가 안 됐으면 false → pet.js 가 원래 그림으로 그린다
//   PET3D.spot(id, act)    : 가구에 맞춘 서는 자리
// 행동을 고르고 자리를 옮기는 일은 pet.js 가 그대로 맡고, 여기서는 그 상태(ch)를 보고 몸을 움직인다.
// ==========================================================
(function () {
  const SCRIPT_URL = (document.currentScript && document.currentScript.src) || location.href, asset = p => new URL(p, SCRIPT_URL).href;
  const THREE_URL = asset('vendor/three.module.min.js'), ATLAS_URL = asset('assets/pet/heads_atlas.png?v=1');
  const MODE_KEY = 'pet3dMode', RETRY_AFTER_MS = 3 * 864e5, W = 580, H = 430, FLOOR = 352, TILT = 0.227, SIN = Math.sin(TILT), COS = Math.cos(TILT), TAU = Math.PI * 2;
  const ADULTS = ['610708', '691105'], ALL = [...ADULTS, 'mutul', 'puppy'], ACTS = ['walk', 'pullup', 'sit', 'sleep', 'gaming'];
  const SIZE = { '610708': 1.13, '691105': 1.08, mutul: 0.58, puppy: 1.1 }, BAR = { x: 126, high: 160, low: 88 }, PULL = { '610708': 0.8, '691105': 0.82, mutul: 0.9 }, REACH = { '610708': 39, '691105': 45, mutul: 41 };
  const SPOT = {                                                          // [x, z] 가구에 맞춘 자리
    '610708': { pullup: [BAR.x, -4], sit: [406, -4], sleep: [205, 30] }, '691105': { pullup: [BAR.x, -4], sit: [488, -4], sleep: [385, 30] },
    mutul: { pullup: [41, -4], sit: [274, 10], sleep: [112, 14] }, puppy: { sit: [522, 6], sleep: [214, 18] },
  };
  const LANE = { '610708': [205, 300, 16, 30], '691105': [325, 490, 18, 34], mutul: [70, 285, 2, 8], puppy: [250, 510, 18, 25] };   // [왼쪽, 오른쪽, 뒤, 앞]
  const QUILT = { '610708': ['#5B9BF0', '#7FB4F8'], '691105': ['#F0708C', '#F893A8'], mutul: ['#F5B22E', '#FBCB62'] };
  const PILLOW = { '610708': '#CFE3FF', '691105': '#FFD9E2', mutul: '#FFEBC2' };
  const COUNT = ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'], REP_SEC = 3.6;
  const SOFT_MS = 36, SLOW_MS = 60, CHECK_FRAMES = 50, WARMUP_SEC = 2.5, START_DELAY_SEC = 0.5;

  let puppyShape = null, THREE = null, status = 'idle', hooks = null, renderer = null, scene = null, camera = null, cast = null, props = null, sharp = 2, gaps = [], alive = 0, lastPaint = 0, firstAt = 0, turn = 0;
  const api = { lastError: null }, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mixN = (a, b, k) => a + (b - a) * k, ease = x => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };
  const calm = Boolean(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---------------- 켜기·끄기 ----------------
  function mode() {
    try { const raw = localStorage.getItem(MODE_KEY); if (raw === 'on') return 'on'; const v = raw ? JSON.parse(raw) : null; if (v && v.off && Date.now() - v.off < RETRY_AFTER_MS) return 'off'; } catch (e) { /* 저장소를 못 쓰면 기본값 */ }
    return 'auto';
  }
  function webglOk() { try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  function turnOff(why, remember) { api.lastError = why; status = 'off'; if (remember) { try { localStorage.setItem(MODE_KEY, JSON.stringify({ off: Date.now() })); } catch (e) { /* 이번에만 꺼 둔다 */ } } if (renderer) renderer.dispose(); }
  async function load() {
    if (mode() === 'off' || !webglOk() || !window.PET3D_KIT || !window.PET3D_PROPS || !window.PET3D_PEOPLE) { status = 'off'; api.lastError = 'unsupported-or-slow'; return; }
    status = 'loading';
    const shape = window.PUPPY3D && window.PUPPY_MODEL ? window.PUPPY3D.buffer().catch(() => null) : null;                  // 못 받으면 예전 강아지 몸을 쓴다
    try { const img = new Image(); img.src = ATLAS_URL; const [mod, buf] = await Promise.all([import(THREE_URL), shape, img.decode()]); THREE = mod; puppyShape = buf; build(img); status = 'ready'; } catch (err) { turnOff('load: ' + ((err && err.message) || err), false); }
  }

  // ---------------- 무대 ----------------
  function build(atlas) {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0, 0);
    renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); turnOff('context-lost', false); });
    renderer.debug.onShaderError = () => { setTimeout(() => turnOff('shader', false), 0); };                        // 그릴 수 없는 폰은 원래 그림으로
    scene = new THREE.Scene(); camera = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 2400);
    const mid = (FLOOR - H / 2) / COS; camera.position.set(0, mid + SIN * 1100, COS * 1100); camera.lookAt(0, mid, 0);
    const room = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), lamp = (x, y, z, w, h, v, c = [1, 0.96, 0.9]) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * v, c[1] * v, c[2] * v), side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); room.add(p); };
    room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 20, 14), new THREE.MeshBasicMaterial({ color: '#8E8A86', side: THREE.BackSide }))); lamp(-4, 7, 6, 6, 4, 4.5); lamp(7, 4, 3, 3, 5, 2.5); lamp(0, 3, -8, 9, 5, 2.4, [0.8, 0.9, 1]); scene.environment = pm.fromScene(room, 0.04).texture; pm.dispose();
    scene.add(new THREE.HemisphereLight('#FFFDF6', '#B08B66', 0.75));
    const sun = new THREE.DirectionalLight('#FFF0D8', 1.7); sun.position.set(-170, 520, 430); sun.target.position.set(0, 50, 130); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1024); Object.assign(sun.shadow.camera, { left: -330, right: 330, top: 270, bottom: -270, near: 50, far: 1100 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 1.1; sun.shadow.radius = 4;
    const rim = new THREE.DirectionalLight('#FFE2B8', 0.9); rim.position.set(300, 200, -200); scene.add(sun, sun.target, rim);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 700), new THREE.ShadowMaterial({ opacity: 0.2, color: '#2A1608' })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 160); floor.receiveShadow = true; scene.add(floor);
    furnish(atlas);
  }
  function furnish(atlas) {
    const kit = window.PET3D_KIT(THREE), P = window.PET3D_PROPS.create(kit), people = window.PET3D_PEOPLE.create(kit, atlas, hooks), depth = y => (y - FLOOR) / SIN;
    const sofa = P.sofa('#DC2626'), bar = P.pullBar(BAR.high, BAR.low); sofa.root.position.set(446 - W / 2, 0, 0); bar.root.position.set(BAR.x - W / 2, 0, depth(FLOOR - 2.6) - 0.5 + 2); scene.add(sofa.root, bar.root);
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(40,20,8,.5)'); gr.addColorStop(0.55, 'rgba(40,20,8,.24)'); gr.addColorStop(1, 'rgba(40,20,8,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const soft = new THREE.CanvasTexture(c);
    cast = {}; ALL.forEach((id, i) => {
      const body = id === 'puppy' ? newPuppy(P) : people.human(id), blobM = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false })); blobM.rotation.x = -Math.PI / 2; blobM.renderOrder = 1; scene.add(body.root, blobM);
      const bed = id === 'puppy' ? P.cushion(37, ['#7CCBA2', '#4FA67C'], true) : P.bed(200 * SIZE[id] * 0.72, QUILT[id], id === 'mutul' ? 25 : 36, PILLOW[id]); bed.root.visible = false; scene.add(bed.root);
      const seat = id === 'mutul' ? P.cushion(27, ['#EE8A5B', '#C9643A'], false) : null; if (seat) scene.add(seat.root);
      cast[id] = { id, body, blob: blobM, bed, seat, w: null, phase: i * 0.31, seed: i * 2.7, lastX: null, since: 0, act: '' };
    });
    props = { sofa, bar };
  }

  function newPuppy(P) {
    if (puppyShape && renderer.capabilities.isWebGL2) { try { return { ...window.PUPPY_MODEL.create(THREE, puppyShape), v2: true }; } catch (err) { api.lastError = 'puppy: ' + ((err && err.message) || err); } }
    return P.puppy();
  }

  // ---------------- 사람 자세 ----------------
  const base = B => ({ hip: [0, B.hip[1] - 0.6, 0], hipR: [0, 0, 0], spine: [0, 0, 0], head: [0, 0, 0], hands: [[-26, B.hip[1] + 3, 4], [26, B.hip[1] + 3, 4]], feet: [[-B.hip[0], 8, 0], [B.hip[0], 8, 0]], toe: [0, 0], elbow: [0.5, -0.1, -1], knee: [0.18, 0, 1], cup: 0, tip: 0, game: 0, grip: 0, lie: 0, lift: 0, size: 1, look: 0 });
  function stand(B, id, t) {
    const p = base(B), hy = B.hip[1], s = Math.sin(t * 0.62), br = Math.sin(t * 1.75); p.hip = [s * 0.9, hy - 0.7 + br * 0.35, 0]; p.hipR = [0, 0, s * 0.016]; p.spine = [br * 0.012, s * 0.03, -s * 0.026]; p.head = [Math.sin(t * 0.7) * 0.04, Math.sin(t * 0.43) * 0.2, Math.sin(t * 0.6 + 1) * 0.045];
    if (id === '691105') { p.hands = [[-4.4, hy + 9 + br * 0.4, 14.5], [4.4, hy + 9.6 + br * 0.4, 15.5]]; p.elbow = [1, -0.2, -0.5]; }
    if (id === 'mutul') { p.hands = [[-23, hy + 9, 5], [23, hy + 9, 5]]; p.elbow = [1, 0, -0.4]; }
    const c = (t % 10.5), up = ease(c / 0.5) * ease((3.2 - c) / 0.5), i = id === '691105' ? 1 : 0, sx = i ? 1 : -1;           // 가끔 손을 흔들어 인사한다
    if (up > 0) { const wave = [sx * (37 + Math.sin(t * 8.5) * 5), B.neck + 9 + Math.cos(t * 8.5) * 1.2, 12]; p.hands[i] = p.hands[i].map((v, n) => mixN(v, wave[n], up)); p.grip = 0; p.wave = up; p.head[2] += sx * -0.05 * up; }
    return p;
  }
  function footAt(ph, S) {
    const f = ph - Math.floor(ph); if (f < 0.6) { const q = f / 0.6, heel = ease((q - 0.68) / 0.32); return [S / 2 - S * q, 8 + heel * 4.4, q < 0.18 ? -0.34 * (1 - q / 0.18) : heel * 0.62]; }
    const q = (f - 0.6) / 0.4; return [-S / 2 + S * ease(q), 8 + 4.4 * (1 - q) + Math.sin(q * Math.PI) * 5.2, mixN(0.62, -0.34, ease(q * 1.1))];
  }
  function stroll(B, id, ph) {
    const p = base(B), S = 23, c = Math.cos(ph * TAU), hy = B.hip[1], L = footAt(ph, S), R = footAt(ph + 0.5, S); p.hip = [0, hy - 1.9 - Math.cos(ph * TAU * 2) * 0.95, 0]; p.hipR = [0.02, c * 0.15, Math.sin(ph * TAU) * 0.04]; p.spine = [0.045, -c * 0.27, -Math.sin(ph * TAU) * 0.055];
    p.feet = [[-B.hip[0] * 0.86, L[1], L[0]], [B.hip[0] * 0.86, R[1], R[0]]]; p.toe = [L[2], R[2]]; const a = -c * 17; p.hands = [[-23, hy + 2 + Math.abs(a) * 0.3, 3 + a], [23, hy + 2 + Math.abs(a) * 0.3, 3 - a]]; p.head = [Math.cos(ph * TAU * 2) * 0.022, 0, -Math.sin(ph * TAU) * 0.03]; return p;
  }
  const repAt = s => { const n = Math.floor(s / REP_SEC), f = s / REP_SEC - n, rest = n % 12 >= 10; return { n: n % 12, rest, f, up: rest ? 0 : f < 0.32 ? ease(f / 0.32) : f < 0.42 ? 1 : f < 0.78 ? 1 - ease((f - 0.42) / 0.36) : 0 }; };
  function pullup(B, id, t, since, k) {
    const p = base(B), r = repAt(since), hang = B.neck + 62, top = B.neck + 8, rel = mixN(hang, top, r.up), barU = (id === 'mutul' ? BAR.low : BAR.high) / k, sway = Math.sin(t * 1.5) * (r.rest ? 0.05 : 0.018), strain = r.up > 0.2 && r.f < 0.42 ? Math.sin(t * 34) * 0.25 * (r.n / 10) : 0;
    p.lift = barU - rel; p.hands = [[-REACH[id], rel, -3], [REACH[id], rel, -3]]; p.grip = 1; p.elbow = [1, -0.55 - r.up, 0.25]; p.hip = [strain, B.hip[1], 1.5 + sway * 20]; p.spine = [-0.05 - r.up * 0.1, 0, sway]; p.hipR = [0.06 + r.up * 0.1, 0, -sway]; p.head = [-0.1 * r.up, r.rest ? Math.sin(t * 1.3) * 0.2 : 0, sway];
    const kick = Math.sin(t * 1.5 + 0.6) * 2.5 + (r.up > 0 && r.f < 0.3 ? -4 * r.up : 0); p.feet = [[-6.4, B.hip[1] - B.leg[0] - 4, -15 + kick], [6.4, B.hip[1] - B.leg[0] - 6, -17 - kick]]; p.toe = [1.05, 1.15]; return p;
  }
  function sofaSit(B, id, t, k) {
    const p = base(B), hy = 32 / k + 6.5, m = id === '610708' ? 0 : 1, s = m ? 1 : -1, c = (t + m * 4.3) % 9, sip = ease(c / 1.1) * ease((3.6 - c) / 1.1), neck = hy + B.neck - B.hip[1], br = Math.sin(t * 1.5 + m);
    p.hip = [0, hy + br * 0.15, -8]; p.hipR = [-0.06, 0, 0]; p.spine = [-0.03 + br * 0.012 + sip * 0.03, -s * 0.05, 0]; p.head = [0.03 - sip * 0.1, -s * (0.17 - sip * 0.12) + Math.sin(t * 0.5) * 0.06, Math.sin(t * 0.7 + m) * 0.03];
    const cup = [mixN(s * 11, s * 5, sip), mixN(hy + 17, neck + 9, sip), mixN(20, 36, sip)], rest = [-s * 11, hy + 8, 13]; p.hands = m ? [rest, cup] : [cup, rest]; p.elbow = [1, -0.6, -0.2]; p.cup = 1; p.tip = sip * ease((c - 0.9) / 0.4) * ease((2.7 - c) / 0.4);
    const tap = Math.max(0, Math.sin(t * 3.1 + m)) * 0.22; p.feet = [[-9, 8, 18], [9, 8, 19.5]]; p.toe = m ? [0, -tap] : [-tap, 0]; return p;
  }
  function floorSit(B, id, t) {
    const p = base(B), beat = Math.sin(t * 3.2); p.hip = [0, 19 + Math.abs(beat) * 0.5, -4]; p.spine = [0.05, 0, beat * 0.055]; p.head = [Math.abs(beat) * 0.07, Math.sin(t * 0.6) * 0.18, beat * 0.09]; p.hands = [[-20, 26 + Math.max(0, beat) * 3, 13], [20, 26 + Math.max(0, -beat) * 3, 13]]; p.elbow = [1, -0.2, -0.3];
    p.feet = [[7, 9, 11], [-7, 9, 15]]; p.toe = [0.2, 0.2]; p.knee = [1, 0.1, 0.5]; return p;
  }
  function sleeping(B, id, t) {
    const p = base(B), br = Math.sin(t * 1.5); p.lie = 1; p.size = 0.72; p.hands = [[-10, B.hip[1] + 4, 4], [10, B.hip[1] + 4, 4]]; p.elbow = [0.2, -0.2, 1]; p.head = [0.02, 0.05, -0.23 + br * 0.012]; p.toe = [0.7, 0.7]; p.feet = [[-6, 9, 0], [6, 9, 2]]; return p;
  }
  function gaming(B, id, t) {
    const p = stand(B, id, 3.4 + (t * 0.3) % 5), hy = B.hip[1], win = Math.max(0, Math.sin(t * 0.9) - 0.86) * 7, tap = Math.sin(t * 7); p.hands = [[-15, hy + 21 + win * 6 + tap * 0.6, 22], [15, hy + 21 + win * 6 - tap * 0.6, 22]]; p.elbow = [1, -0.9, -0.1]; p.head = [0.2 - win * 0.2, Math.sin(t * 1.1) * 0.05, Math.sin(t * 1.8) * 0.04]; p.hip[1] += Math.abs(Math.sin(t * 2.6)) * 0.8 - 0.8; p.game = 1; p.grip = 0; return p;
  }
  // 여러 자세를 무게만큼 섞는다 → 행동이 바뀔 때 관절이 이어서 움직인다
  function blend(list) {
    const total = list.reduce((s, x) => s + x.w, 0) || 1, mix = vals => (Array.isArray(vals[0]) ? vals[0].map((_, i) => mix(vals.map(v => v[i]))) : vals.reduce((s, v, i) => s + (v || 0) * list[i].w, 0) / total);
    return Object.keys(list[0].p).filter(key => key !== 'wave').reduce((o, key) => { o[key] = mix(list.map(x => x.p[key])); return o; }, {});
  }

  function weights(a, act, dt) {
    if (!a.w) { a.w = ACTS.reduce((o, k) => { o[k] = k === act ? 1 : 0; return o; }, {}); }
    if (a.act !== act) { a.act = act; a.since = 0; } a.since += dt;
    ACTS.forEach(k => { const to = k === act ? 1 : 0; a.w[k] += (to - a.w[k]) * (1 - Math.exp(-dt * 6.5)); if (Math.abs(to - a.w[k]) < 0.004) a.w[k] = to; });
  }
  function placeBlob(a, x, z, rx, rz, alpha) { a.blob.position.set(x, 0.4, z); a.blob.scale.set(rx * 2, rz * 2, 1); a.blob.material.opacity = clamp(alpha, 0, 1); a.blob.visible = alpha > 0.02; }

  function human(a, ch, t, dt, act) {
    const B = a.body.spec, mini = a.id === 'mutul', gy = mini ? 408 + (ch.elevY || 0) + ch.z * 0.45 : FLOOR + ch.z * 0.65, k0 = SIZE[a.id] * (1 + ch.z * (mini ? 0.0025 : 0.003)), tt = t + a.seed, k = k0;
    const moved = a.lastX === null ? 0 : Math.hypot(ch.x - a.lastX, (ch.z - a.lastZ) * 0.65); a.lastX = ch.x; a.lastZ = ch.z; a.phase += moved < 20 ? moved / k0 / (23 / 0.6) : 0;
    const wb = clamp(ch.walkBlend || 0, 0, 1), list = [], add = (w, p) => { if (w > 0.004) list.push({ w, p }); };
    add(a.w.walk * (1 - wb), stand(B, a.id, tt)); add(a.w.walk * wb, stroll(B, a.id, a.phase)); if (a.w.pullup > 0.004) { const p = pullup(B, a.id, tt, a.since, k0 * PULL[a.id]); p.size = PULL[a.id]; add(a.w.pullup, p); }
    if (a.w.sit > 0.004) add(a.w.sit, mini ? floorSit(B, a.id, tt) : sofaSit(B, a.id, tt, k0)); if (a.w.sleep > 0.004) add(a.w.sleep, sleeping(B, a.id, tt)); if (a.w.gaming > 0.004) add(a.w.gaming, gaming(B, a.id, tt));
    const p = blend(list), s = k * p.size, r = a.body.root, X = ch.x - W / 2, Z = (gy - FLOOR) / SIN, thick = mini ? 25 : 36, yaw = (ch.yaw || 0) * (1 - p.lie);
    const land = (ch.landSquash || 0) * 0.08; r.scale.set(s * (1 + land), s * (1 - land), s); r.rotation.set(0, yaw, p.lie * Math.PI / 2); r.position.set(X + p.lie * (B.neck * s - 200 * k0 * 0.72 * 0.07), -(ch.y || 0) + p.lift * s + p.lie * (thick * 0.36 + 17 * s), Z);
    const side = Math.abs(yaw) > 0.52, sg = Math.sign(yaw) || 1; p.view = side ? 'side' : (mini && (p.lie > 0.55 || tt % 4.1 < 0.13) ? 'shut' : 'front'); p.flip = side && yaw < 0; p.headYaw = (side ? sg * (Math.abs(yaw) - 1.0) * 0.7 : clamp(yaw, -0.5, 0.5) * 0.9) - yaw;
    a.body.pose(p, t); a.pose = p; a.s = s; a.top = [r.position.x, r.position.y, Z];
    a.bed.root.position.set(X, 0, Z); a.bed.set(ease(a.w.sleep * 1.25), 0.5 + Math.sin(tt * 1.5) * 0.5); if (a.seat) { a.seat.root.position.set(X, 0, Z - 1); a.seat.set(act === 'sit' || a.w.sit > 0.05 ? ease(a.w.sit * 1.6) : 0); }
    const high = Math.max(0, r.position.y) / 90; placeBlob(a, X, Z, 27 * k0 * (1 - high * 0.3), 30 * k0, (1 - p.lie) * (1 - high * 0.65) * (mini && a.w.sit > 0.5 ? 0.3 : 0.95));
  }

  // ---------------- 강아지 자세 ----------------
  function dogPoses(a, ch, t) {
    const F = 12.5, X = 6.2, trot = ph => { const f = ph - Math.floor(ph), S = 16; if (f < 0.55) { return [S / 2 - S * f / 0.55, 4]; } const q = (f - 0.55) / 0.45; return [-S / 2 + S * ease(q), 4 + Math.sin(q * Math.PI) * 5.5]; };
    const A = trot(a.phase), C = trot(a.phase + 0.5), bob = Math.cos(a.phase * TAU * 2), sn = Math.sin(t * 1.9);
    return {
      stand: { y: 30 + sn * 0.3, pitch: 0, head: [0, 51 + sn * 0.5, 19], nod: Math.sin(t * 0.8) * 0.05, roll: Math.sin(t * 0.55) * 0.12, turn: Math.sin(t * 0.4) * 0.3, feet: [[-X, 4, F], [X, 4, F], [-X, 4, -F], [X, 4, -F]], shut: 0, pant: 1, wag: 0.8 },
      walk: { y: 29.4 - bob * 0.7, pitch: Math.sin(a.phase * TAU) * 0.02, head: [0, 50.5 - bob * 0.9, 20.5], nod: bob * 0.04, roll: 0, turn: -clamp(ch.yaw || 0, -1.2, 1.2) * 0.22, feet: [[-X, A[1], F + A[0]], [X, C[1], F + C[0]], [-X, C[1], -F + C[0]], [X, A[1], -F + A[0]]], shut: 0, pant: 1, wag: 0.55 },
      sit: { y: 22, pitch: -0.62, head: [0, 48 + sn * 0.5, 15], nod: 0, roll: Math.sin(t * 0.7) * 0.2, turn: Math.sin(t * 0.45) * 0.35, feet: [[-5.6, 4, 15.5], [5.6, 4, 15.5], [-10.5, 4, 3], [10.5, 4, 3]], shut: 0, pant: 1, wag: 1 },
      sleep: a.body.v2                                                                                       // 새 몸은 앞발을 뻗고 방석에 턱을 괴듯 눕는다
        ? { y: 18 + Math.sin(t * 1.4) * 0.5, pitch: 0.02, head: [2, 26 + Math.sin(t * 1.4 - 0.5) * 0.5, 20], nod: 0.2, roll: 0.14, turn: -0.55, feet: [[-7, 16, 25], [7, 16, 24], [-13, 8, -4], [13, 8, -4]], shut: 1, pant: 0, wag: Math.max(0, Math.sin(t * 0.5) - 0.92) * 5 }
        : { y: 18.5 + Math.sin(t * 1.4) * 0.6, pitch: 0.04, head: [2.5, 23 + Math.sin(t * 1.4 - 0.5) * 0.5, 21], nod: 0.16, roll: 0.13, turn: -0.62, feet: [[-7, 11, 25], [7, 11, 23], [-13, 9, -8], [13, 9, -8]], shut: 1, pant: 0, wag: Math.max(0, Math.sin(t * 0.5) - 0.92) * 5 },
    };
  }
  function dog(a, ch, t, dt) {
    const gy = 408 + (ch.elevY || 0) + ch.z * 0.45, k = SIZE.puppy * (1 + ch.z * 0.0025), tt = t + a.seed, moved = a.lastX === null ? 0 : Math.abs(ch.x - a.lastX); a.lastX = ch.x; a.phase += moved < 20 ? moved / k / (16 / 0.55) : 0;
    const P = dogPoses(a, ch, tt), wb = clamp(ch.walkBlend || 0, 0, 1), list = [[a.w.walk * (1 - wb) + a.w.gaming + a.w.pullup, P.stand], [a.w.walk * wb, P.walk], [a.w.sit, P.sit], [a.w.sleep, P.sleep]].filter(x => x[0] > 0.004).map(([w, p]) => ({ w, p }));
    const p = blend(list), X = ch.x - W / 2, Z = (gy - FLOOR) / SIN, r = a.body.root;
    if (a.body.v2 && p.shut < 0.5) { const q = (tt % 9) / 0.6; p.look = [Math.sin(tt * 0.43) * Math.sin(tt * 0.19), Math.sin(tt * 0.31) * 0.4]; p.lick = q < 1 && wb < 0.2 ? Math.sin(q * Math.PI) : 0; p.ears = Math.sin(tt * 0.27) > 0.6 ? 1 : 0; }
    r.position.set(X, -(ch.y || 0), Z); r.rotation.y = (ch.yaw || 0) + a.w.sleep * 0.95 + a.w.sit * -0.3; r.scale.setScalar(k); a.body.pose(p, tt); a.top = [X, 0, Z]; a.s = k; a.pose = p;
    a.bed.root.position.set(X, 0, Z); a.bed.set(ease(a.w.sleep * 1.4)); placeBlob(a, X, Z, 26 * k, 34 * k, 0.9 * (1 - a.w.sleep));
  }

  // ---------------- 그림 위에 얹는 작은 표시들 (숫자 세기 · 새근새근 · 김 · 음표 · 게임 이름) ----------------
  const at = (a, x, y, z = 0) => [W / 2 + a.top[0] + x, FLOOR - (a.top[1] + y) * COS + (a.top[2] + z) * SIN];
  function pill(g, text, x, y, size, bg, fg, pop = 1) {
    g.save(); g.translate(x, y); g.scale(pop, pop); g.font = `${size}px Jua, sans-serif`; const w = g.measureText(text).width + size * 1.1, h = size * 1.62; g.fillStyle = bg; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2; g.shadowColor = 'rgba(60,30,10,.25)'; g.shadowBlur = 5; g.shadowOffsetY = 2;
    g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h / 2); g.fill(); g.shadowColor = 'transparent'; g.stroke(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, size * 0.06); g.restore();
  }
  function countLabel(g, a, t) {
    if (a.w.pullup < 0.6) return; const r = repAt(a.since), mini = a.id === 'mutul', k = a.s, barPx = mini ? BAR.low : BAR.high, x = W / 2 + a.top[0], y = FLOOR - barPx * COS + a.top[2] * SIN;
    if (r.rest) { pill(g, '열 번 해냈어요!', mini ? x + 22 : x + 74, mini ? y - 62 : y + 46, mini ? 11 : 14, '#2F9E6E', '#fff'); return; }
    if (r.f > 0.2 && r.f < 0.8) { const pop = ease((r.f - 0.2) / 0.08) * (1 + Math.max(0, 0.32 - r.f) * 1.6); pill(g, `${COUNT[r.n]}!`, mini ? x : x + 66, mini ? y - 66 : y + 14, mini ? 12.5 : 18, '#E4572E', '#fff', pop); }
    if (r.f < 0.45) [0, 1].forEach(i => { const q = (t * 1.3 + i * 0.5) % 1, s = i ? 1 : -1, px = x + s * (34 + q * 16) * k / 0.9, py = y - 14 * k + q * q * 34 - 12 * Math.sin(q * 3); g.save(); g.globalAlpha *= 1 - q; g.fillStyle = '#6EC4F5'; g.beginPath(); g.ellipse(px, py, 1.9, 3.1, s * 0.4, 0, TAU); g.fill(); g.restore(); });
  }
  function sleepLabel(g, a, t) {
    if (a.w.sleep < 0.7) return; const dogy = a.id === 'puppy', mini = dogy || a.id === 'mutul', [x, y] = dogy ? at(a, 20, 46) : [W / 2 + a.top[0] - (a.body.spec.neck + 34) * a.s, FLOOR - (a.top[1] + 40 * a.s) * COS + a.top[2] * SIN];
    for (let i = 0; i < 3; i++) { const q = (t * 0.28 + i / 3) % 1, s = (mini ? 9 : 13) * (0.65 + q * 0.75); g.save(); g.globalAlpha *= Math.sin(q * Math.PI) * 0.95; g.font = `${s}px Jua, sans-serif`; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.95)'; g.fillStyle = '#5470B8'; g.translate(x + Math.sin(q * 5 + i) * 5 + q * 12, y - q * (mini ? 30 : 44)); g.rotate(Math.sin(q * 4 + i) * 0.22); g.strokeText('z', 0, 0); g.fillText('z', 0, 0); g.restore(); }
  }
  function steamLabel(g, a, t) {
    if (a.w.sit < 0.8 || a.id === 'mutul' || a.id === 'puppy' || a.pose.tip > 0.4) return; const c = a.body.cup.position, [x, y] = at(a, c.x * a.s, c.y * a.s + 7, c.z * a.s);
    g.save(); g.lineCap = 'round'; for (let i = 0; i < 2; i++) { const q = (t * 0.45 + i * 0.5) % 1; g.globalAlpha = Math.sin(q * Math.PI) * 0.75; g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.beginPath(); for (let n = 0; n <= 6; n++) g.lineTo(x + (i ? 2.4 : -2.4) + Math.sin(n * 0.9 + t * 3 + i) * 1.9, y - q * 14 - n * 1.9); g.stroke(); } g.restore();
  }
  function noteLabel(g, a, t) {
    if (a.id !== 'mutul' || a.w.sit < 0.7) return; ['♪', '♫'].forEach((n, i) => { const q = (t * 0.4 + i * 0.5) % 1, [x, y] = at(a, (i ? 1 : -1) * (10 + q * 8) - 4, 90 + q * 22); g.save(); g.globalAlpha *= Math.sin(q * Math.PI); g.font = '17px Jua, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#fff'; g.fillStyle = i ? '#E4572E' : '#2F8F83'; g.translate(x + Math.sin(q * 6) * 3, y); g.strokeText(n, 0, 0); g.fillText(n, 0, 0); g.restore(); });
  }
  function labels(g, t, players) {
    ALL.forEach(id => { const a = cast[id]; if (id !== 'puppy') countLabel(g, a, t); sleepLabel(g, a, t); steamLabel(g, a, t); noteLabel(g, a, t); if (a.w.gaming > 0.5 && ADULTS.includes(id)) { const [x, y] = at(a, 0, 34); pill(g, `🎮 ${(players[id] && players[id].gameLabel) || '두뇌게임'} 중!`, x, y, 13, 'rgba(24,34,54,.92)', '#FFE98A'); } });
  }

  // ---------------- 한 장면 ----------------
  // 두 분이 스쳐 지나갈 때는 아빠가 뒤, 엄마가 앞으로 한 걸음 비켜서 얼굴이 겹쳐 뚫리지 않게 한다
  const PASS_Z = { '610708': 11, '691105': 35 };
  function sidestep(id, chars) {
    const ch = chars[id], other = chars[id === '610708' ? '691105' : '610708']; if (!ADULTS.includes(id) || (ch.renderAct && ch.renderAct !== 'walk')) return ch;
    const near = ease(1 - (Math.abs(ch.x - other.x) - 70) / 50); return near > 0 ? { ...ch, z: mixN(ch.z, PASS_Z[id], near) } : ch;
  }
  function dressUp(t) {
    const live = t - lastPaint > 0.14; if (!live) return; lastPaint = t;
    ['610708', '691105', 'mutul'].forEach(id => {
      const a = cast[id], wb = id === 'mutul' ? null : hooks.getWardrobe(id), crown = id !== 'mutul' && hooks.hasCrown(id), outfit = (wb && wb.paddingId) || 'short', key = `${wb ? wb.hatId || '' : ''}|${crown}`, items = (window.WARDROBE && WARDROBE.ITEM_BY_ID) || {};
      a.body.dress(outfit, wb && wb.mufflerId ? items[wb.mufflerId] : null); if (key !== a.headKey || crown) { a.headKey = key; a.body.paint(t); }
    });
  }
  function watch(dt) {
    alive += dt; if (alive < WARMUP_SEC || mode.cached === 'on' || dt > 1) return; gaps.push(dt * 1000); if (gaps.length < CHECK_FRAMES) return;
    const avg = gaps.reduce((s, v) => s + v, 0) / gaps.length; gaps = []; if (avg > SOFT_MS && sharp > 1) { sharp = sharp > 1.5 ? 1.4 : 1; } else if (avg > SLOW_MS) turnOff(`slow ${Math.round(avg)}ms`, true);
  }
  function frame(g, s) {
    if (status === 'idle') { if (!firstAt) firstAt = s.t; if (s.t - firstAt > START_DELAY_SEC) { mode.cached = mode(); load(); } } if (status !== 'ready') return false;
    try {
      const px = Math.round(W * Math.min(sharp, s.scale || 1) * 1.0), py = Math.round(px * H / W), d = renderer.domElement; if (d.width !== px || d.height !== py) renderer.setSize(px, py, false);
      const t = calm ? s.t * 0.5 : s.t; dressUp(s.t);
      ALL.forEach(id => { const a = cast[id], ch = s.chars[id], act = ACTS.includes(ch.renderAct) ? ch.renderAct : 'walk'; if (s.snap) { a.w = null; a.lastX = null; } weights(a, act, s.dt); if (id === 'puppy') dog(a, ch, t, s.dt); else human(a, sidestep(id, s.chars), t, s.dt, act); });
      const flex = id => (cast[id].w.pullup > 0.5 ? repAt(cast[id].since).up * 1.1 + 0.6 : 0); props.bar.flex(Math.max(flex('610708'), flex('691105')), flex('mutul') * 0.6); if (s.accent && s.accent !== props.accent) { props.accent = s.accent; props.sofa.accent(s.accent); }
      turn += 1; renderer.shadowMap.needsUpdate = turn % 2 === 1 || s.snap; renderer.render(scene, camera); g.drawImage(d, 0, 0, W, H); labels(g, s.t, s.players || {}); watch(s.rawDt || s.dt); return status === 'ready';
    } catch (err) { turnOff('frame: ' + ((err && err.message) || err), false); return false; }
  }

  Object.assign(api, {
    setup(h) { hooks = h; }, frame, ready: () => status === 'ready', status: () => status, wake() { alive = 0; gaps = []; },
    // 산책하는 길: 가구와 겹치지 않게 앞쪽으로, 강아지는 머털이보다 한 걸음 앞으로
    lane: id => (status === 'ready' ? LANE[id] : null),
    spot: (id, act) => (status === 'ready' && SPOT[id] && SPOT[id][act] ? { x: SPOT[id][act][0], z: SPOT[id][act][1] } : null),
    stats: () => ({ status, why: api.lastError, sharp, calls: renderer ? renderer.info.render.calls : 0, triangles: renderer ? renderer.info.render.triangles : 0 }),
  });
  window.PET3D = api;
})();
