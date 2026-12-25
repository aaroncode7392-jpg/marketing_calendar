// ==========================================================
// 🐶 강아지 3D 무대 — 게임 화면의 동그란 강아지, 팝업 강아지, 게임 사이 밥그릇 장면을 살아 있는 3D 강아지로 바꾼다
// 게임 코드는 건드리지 않고 화면에 원래 그려진 그림(.guide-dog · .dc-pop img · #malaImg)을 지켜보고 그 자리에 그린다.
//   간식을 받으면(.puppy-yum) 냠냠, 옆 말풍선 글이 바뀌면 말하듯 입을 움직인다.
//   밥그릇 장면은 course.js 가 그림에 남기는 data-state/dir/x 를 따라 걷고·냄새 맡고·먹는다. 밥그릇·사료는 원래 그림 그대로.
// 비서 선생님 사진(아빠·관리자)은 건드리지 않는다. WebGL이 없거나 폰에 버거우면 원래 그림이 그대로 보인다.
//   PUPPY3D.buffer() : 몸 모양 파일(거실 강아지도 같이 쓴다)
// ==========================================================
(function () {
  const SCRIPT_URL = (document.currentScript && document.currentScript.src) || location.href, asset = p => new URL(p, SCRIPT_URL).href;
  const THREE_URL = asset('vendor/three.module.min.js'), BIN_URL = asset('assets/pet/puppy.bin?v=1');
  const MODE_KEY = 'puppy3dMode', RETRY_AFTER_MS = 3 * 864e5, BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
  const MAX_W = 720, MAX_H = 460, FRAME_MS = 31, SLOW_DRAW_MS = 40, CHECK_DRAWS = 40;
  const POP = 1.22, mode = readMode();               // POP: 동그라미 위로 귀가 살짝 나오도록 그림판을 더 높게
  const SCENE = { w: 340, h: 204, floor: 12, k: 1.9, idleX: -64, eatX: -46 };   // 밥그릇 장면 (화면 px)

  let THREE = null, loading = null, binPromise = null, renderer = null, scene = null, dog = null, blob = null, state = 'idle';
  let rafId = 0, lastDraw = 0, times = [], sharp = 2;
  const views = new Map(), api = { lastError: null };
  const calm = Boolean(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = x => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };

  // ---------------- 켜기·끄기 ----------------
  function readMode() {
    try { const raw = localStorage.getItem(MODE_KEY); if (raw === 'on') return 'on'; const v = raw ? JSON.parse(raw) : null; if (v && v.off && Date.now() - v.off < RETRY_AFTER_MS) return 'off'; } catch (e) { /* 저장소를 못 쓰면 기본값 */ }
    return 'auto';
  }
  function webglOk() { try { return Boolean(document.createElement('canvas').getContext('webgl2')); } catch (e) { return false; } }        // 뼈대 그리기는 WebGL2가 있어야 한다
  function turnOff(why, remember) {
    api.lastError = why; state = 'off';
    if (remember) { try { localStorage.setItem(MODE_KEY, JSON.stringify({ off: Date.now() })); } catch (e) { /* 이번에만 꺼 둔다 */ } }
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    views.forEach(v => v.restore()); views.clear();
    if (renderer) { renderer.dispose(); renderer = null; }
  }
  function buffer() {
    if (!binPromise) binPromise = fetch(BIN_URL).then(r => { if (!r.ok) throw new Error('puppy.bin ' + r.status); return r.arrayBuffer(); }).catch(err => { binPromise = null; throw err; });
    return binPromise;
  }

  // ---------------- 무대 ----------------
  function build(buf) {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(1); renderer.setSize(MAX_W, MAX_H, false); renderer.setClearColor(0, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setScissorTest(true);
    renderer.debug.onShaderError = () => { setTimeout(() => turnOff('shader', true), 0); };
    renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); turnOff('context-lost', false); });
    scene = new THREE.Scene();
    const room = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), panel = new THREE.PlaneGeometry(1, 1);
    const lamp = (x, y, z, w, h, v, c) => { const p = new THREE.Mesh(panel, new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * v, c[1] * v, c[2] * v), side: THREE.DoubleSide })); p.position.set(x, y, z); p.scale.set(w, h, 1); p.lookAt(0, 0, 0); room.add(p); };
    room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 20, 14), new THREE.MeshBasicMaterial({ color: '#928C86', side: THREE.BackSide })));
    lamp(-4, 7, 6, 6, 4, 4.5, [1, 0.96, 0.9]); lamp(7, 4, 3, 3, 5, 2.5, [1, 0.96, 0.9]); lamp(0, 3, -8, 9, 5, 2.4, [0.8, 0.9, 1]);
    scene.environment = pm.fromScene(room, 0.04).texture; pm.dispose();
    scene.add(new THREE.HemisphereLight('#FFFDF6', '#B08B66', 0.8));
    const sun = new THREE.DirectionalLight('#FFF0D8', 1.65); sun.position.set(-60, 170, 150); sun.target.position.set(0, 30, 0); sun.castShadow = true;
    sun.shadow.mapSize.set(512, 512); Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 70, bottom: -55, near: 60, far: 400 }); sun.shadow.normalBias = 0.9; sun.shadow.bias = -0.0008;
    const rim = new THREE.DirectionalLight('#FFE2B8', 0.9); rim.position.set(100, 80, -80);
    scene.add(sun, sun.target, rim);
    dog = window.PUPPY_MODEL.create(THREE, buf); scene.add(dog.root);
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(70,40,14,.46)'); gr.addColorStop(0.6, 'rgba(70,40,14,.2)'); gr.addColorStop(1, 'rgba(70,40,14,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.15; blob.visible = false; scene.add(blob);
  }
  function ensure() {
    if (!loading) loading = Promise.all([import(THREE_URL), buffer()]).then(([mod, buf]) => { THREE = mod; build(buf); state = 'ready'; }).catch(err => turnOff('load: ' + ((err && err.message) || err), false));
    return loading;
  }

  // ---------------- 자세 ----------------
  const X = 6.2, F = 12.5;
  const STAND = { y: 30, pitch: 0, head: [0, 51, 19], nod: 0, roll: 0, turn: 0, feet: [[-X, 4, F], [X, 4, F], [-X, 4, -F], [X, 4, -F]], shut: 0, pant: 0, wag: 0.6 };
  const SIT = { ...STAND, y: 22, pitch: -0.62, head: [0, 48.5, 15], feet: [[-5.6, 4, 15.5], [5.6, 4, 15.5], [-10.5, 4, 3], [10.5, 4, 3]] };
  const HAPPY = { ...SIT, head: [0, 49, 15.5], feet: [[-14.5, 35, 18], [14.5, 35, 18], [-10.5, 4, 3], [10.5, 4, 3]], paws: [1, 1], hat: 1, wag: 1 };
  const CHEER = { ...SIT, head: [0, 49.5, 15], feet: [[-6.4, 32, 23.5], [6.4, 32, 23.5], [-10.5, 4, 3], [10.5, 4, 3]], paws: [0.72, 0.72] };
  const wave = (t, a, b) => Math.sin(t * a + b);
  const mixPose = (a, b, k) => {
    const num = (x, y) => x + (y - x) * k, deep = (x, y) => (Array.isArray(x) ? x.map((v, i) => deep(v, y[i])) : num(x, y)), zero = key => (Array.isArray((a[key] || b[key])) ? [0, 0] : 0);
    return Object.keys({ ...a, ...b }).reduce((o, key) => { const x = a[key] === undefined ? zero(key) : a[key], y = b[key] === undefined ? zero(key) : b[key]; o[key] = deep(x, y); return o; }, {});
  };
  const trot = ph => { const f = ph - Math.floor(ph), S = 15; if (f < 0.55) return [S / 2 - S * f / 0.55, 4]; const q = (f - 0.55) / 0.45; return [-S / 2 + S * ease(q), 4 + Math.sin(q * Math.PI) * 5.5]; };
  function walkPose(phase) {
    const A = trot(phase), C = trot(phase + 0.5), bob = Math.cos(phase * Math.PI * 4);
    return { ...STAND, y: 29.4 - bob * 0.7, head: [0, 50.5 - bob * 0.9, 20.5], nod: bob * 0.04, feet: [[-X, A[1], F + A[0]], [X, C[1], F + C[0]], [-X, C[1], -F + C[0]], [X, A[1], -F + A[0]]], open: 0.9, pant: 1, wag: 0.6 };
  }

  // 동그란 강아지: 두리번, 가끔 혀 낼름 · 말하기 · 냠냠
  function avatarPose(v, t, now) {
    const talk = now < v.talkUntil, yum = now < v.yumUntil, lookX = wave(t, 0.53, v.seed) * wave(t, 0.21, 1.3), lookY = wave(t, 0.37, 2) * 0.5;
    const lick = !calm && !talk && !yum && (t + v.seed) % 8 < 0.55 ? Math.sin(((t + v.seed) % 8) / 0.55 * Math.PI) : 0;
    const p = { ...STAND, look: [lookX, lookY], turn: lookX * 0.17, roll: wave(t, 0.47, v.seed) * 0.08 + (talk ? wave(t, 3.1, 0) * 0.07 : 0), nod: wave(t, 0.8, 1) * 0.035, pant: 0.5, open: 0.75, lick, ears: wave(t, 0.31, 2) > 0.7 ? 1 : 0 };
    p.head = [0, 51 + wave(t, 1.9, 0) * 0.35, 19];
    if (talk) { p.open = 0.45 + 0.55 * Math.abs(wave(t, 11, 0)); p.ears = 1; }
    if (yum) { p.joy = 1; p.open = 0.35 + 0.65 * Math.abs(wave(t, 16, 0)); p.nod = 0.06 + Math.abs(wave(t, 9, 0)) * 0.08; p.roll = wave(t, 5, 0) * 0.06; p.ears = 1; }
    return p;
  }
  // 팝업 강아지: 맞았을 때는 두 발 번쩍(고깔), 틀렸을 때는 두 발 모아 응원
  function popPose(v, t) {
    const up = calm ? 1 : ease((t - v.born) / 0.55), bounce = calm ? 0 : Math.abs(wave(t, 6.2, 0)) * (t - v.born < 1.8 ? 1.6 : 0.5);
    if (v.mood === 'happy') {
      const p = mixPose(SIT, { ...HAPPY, joy: 1, open: 1, ears: 1 }, up);
      p.head = [0, p.head[1] + bounce, p.head[2]]; p.roll = wave(t, 3.1, 0) * 0.08; p.joy = calm || (t - v.born) % 3.4 < 2.6 ? 1 : 0; p.hat = 1;
      p.feet = p.feet.map((f, i) => (i < 2 ? [f[0], f[1] + wave(t, 7, i * 3.14) * 1.2 * up, f[2]] : f));
      return p;
    }
    const p = mixPose(SIT, { ...CHEER, open: 0.85 }, up);
    p.roll = 0.12 + wave(t, 1.4, 0) * 0.06; p.look = [wave(t, 0.6, 0) * 0.5, 0.25]; p.ears = 0; p.open = 0.85; p.joy = 0;
    p.feet = p.feet.map((f, i) => (i < 2 ? [f[0], f[1] + Math.abs(wave(t, 3.4, i * 1.5)) * 1.6 * up, f[2]] : f));
    return p;
  }

  // 밥그릇 장면: course.js 가 정한 상태(서기·걷기·냄새·먹기)를 부드럽게 이어서 움직인다
  function scenePose(v, t, dt) {
    const img = v.host, act = img.dataset.state || 'IDLE', dir = +img.dataset.dir || 1, shift = +img.dataset.x || 0;
    if (act !== v.act) { v.act = act; v.since = 0; } v.since += dt;
    const goal = act === 'EAT' || v.meal ? SCENE.eatX : SCENE.idleX + shift, gap = goal - v.x, moving = !calm && Math.abs(gap) > 3;
    const pace = act === 'EAT' ? 104 : 58, step = calm ? gap : clamp(gap, -pace * dt, pace * dt); v.x += step; v.phase += Math.abs(step) / 30;
    let want = STAND, yaw = dir * 0.55;                       // 살짝 옆으로 서야 말린 꼬리가 머리 뒤에 숨지 않는다
    if (moving) { want = walkPose(v.phase); yaw = Math.sign(gap) * 1.38; }
    else if (act === 'EAT') {
      const munch = Math.abs(wave(t, 8.5, 0));
      want = { ...STAND, y: 28.2, pitch: 0.09, head: [0, 34 - munch * 2.6, 30], nod: 0.46 + munch * 0.12, open: 0.3 + munch * 0.6, joy: v.since > 0.7 ? 1 : 0, wag: 1.3, feet: [[-7, 4, 15], [7, 4, 15], [-X, 4, -F], [X, 4, -F]], ears: 0.5 };
      yaw = 1.08;
    } else if (act === 'SNIFF') {
      want = { ...STAND, y: 28.6, pitch: 0.08, head: [wave(t, 4.2, 0) * 3, 33 + wave(t, 9, 0) * 0.8, 28], nod: 0.42, turn: wave(t, 2.1, 0) * 0.25, open: 0, wag: 1, ears: 1 };
      yaw = 0.6;
    } else if (v.since > 2.6 && !v.meal) { want = { ...SIT, wag: 1, open: 0.9, pant: 1 }; yaw = dir * 0.35; }
    else want = { ...STAND, open: 0.9, pant: 1, wag: 0.8 };
    if (act === 'EAT') v.meal = true;
    else if (v.meal) { want = { ...SIT, joy: v.since < 1.4 ? 1 : 0, lick: v.since > 0.2 && v.since < 1.5 ? Math.abs(wave(t, 7, 0)) : 0, open: 0.9, wag: 1.4, ears: 1 }; yaw = 0.1; }
    if (!moving) { const n = wave(t, 0.9, v.seed); want = { ...want, look: [n * 0.7, 0.1], roll: (want.roll || 0) + wave(t, 0.55, 0) * 0.07, turn: (want.turn || 0) + (act === 'IDLE' && !v.meal ? n * 0.18 : 0) }; }
    v.cur = v.cur ? mixPose(v.cur, want, moving ? Math.min(1, dt * 16) : Math.min(1, dt * 8)) : want;
    v.cur.shut = 0;
    v.yaw += (yaw - v.yaw) * Math.min(1, dt * 7);
    return v.cur;
  }

  // ---------------- 그리기 ----------------
  function frameCamera(cam, v) {
    if (v.kind === 'scene') {
      const tilt = 0.21, h = SCENE.h / SCENE.k, D = h / 2 / Math.tan(cam.fov * Math.PI / 360), mid = (SCENE.h / 2 - SCENE.floor) / SCENE.k;
      cam.position.set(0, mid + Math.sin(tilt) * D, Math.cos(tilt) * D); cam.lookAt(0, mid, 0);
      return;
    }
    // 동그라미·팝업: 보이는 높이(y0~y1)에 맞춰 거리 계산
    const [y0, y1] = v.kind === 'pop' ? [22, 84.5] : [16, 84], h = y1 - y0, D = h / 2 / Math.tan(cam.fov * Math.PI / 360);
    cam.position.set(0, (y0 + y1) / 2 + D * 0.07, 10 + D); cam.lookAt(0, (y0 + y1) / 2, 10);
  }
  function draw(v, t, now, dt) {
    const d = v.canvas, W = d.width, H = d.height;
    dog.scarf.visible = !(v.kind === 'pop' && v.mood === 'happy');            // 두 발 번쩍일 때는 팔이 보이게 목수건을 잠깐 벗는다
    if (v.kind === 'scene') {
      const p = scenePose(v, t, dt), k = SCENE.k;
      dog.root.position.set(v.x / k, 0, 0); dog.root.rotation.set(0, v.yaw, 0); dog.pose(p, t);
      blob.visible = true; blob.position.set(v.x / k + Math.sin(v.yaw) * 2, 0.15, 0); blob.scale.set(34 + Math.abs(Math.sin(v.yaw)) * 22, 30, 1);
    } else {
      dog.root.position.set(0, 0, 0); dog.root.rotation.set(0, 0, 0); blob.visible = false;
      dog.pose(v.kind === 'pop' ? popPose(v, t) : avatarPose(v, t, now), t);
    }
    renderer.setViewport(0, 0, W, H); renderer.setScissor(0, 0, W, H); renderer.clear(); renderer.render(scene, v.camera);
    const g = v.ctx; g.clearRect(0, 0, W, H); g.save();
    if (v.kind !== 'scene') {
      const S = W, cx = S / 2, cy = H - S / 2, r = S / 2 - v.border;
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
      const bg = g.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r); bg.addColorStop(0, '#FFFDF8'); bg.addColorStop(1, '#F6E6CB'); g.fillStyle = bg; g.fill();
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.rect(0, 0, W, H - S + S * 0.2); g.clip();   // 귀만 동그라미 위로 나온다
    }
    g.drawImage(renderer.domElement, 0, MAX_H - H, W, H, 0, 0, W, H); g.restore();
  }
  function frame(now) {
    rafId = 0;
    if (state !== 'ready') return;
    views.forEach((v, host) => { if (!host.isConnected || !v.canvas.isConnected) { v.restore(); views.delete(host); } });
    if (!views.size) return;
    if (now - lastDraw >= (calm ? 120 : FRAME_MS) && !document.hidden) {
      const dt = clamp((now - lastDraw) / 1000, 0.001, 0.12), t = calm ? 1 : now / 1000, t0 = performance.now();            // 동작 줄이기: 가만히 있는 자세
      lastDraw = now;
      try { views.forEach(v => { if (v.canvas.offsetParent !== null) draw(v, t, now, dt); }); } catch (err) { turnOff('render: ' + ((err && err.message) || err), false); return; }
      watch(performance.now() - t0);
      if (state !== 'ready') return;
    }
    rafId = requestAnimationFrame(frame);
  }
  function watch(ms) {
    if (mode === 'on') return;
    times.push(ms); if (times.length < CHECK_DRAWS) return;
    const avg = times.slice(5).reduce((s, v) => s + v, 0) / (times.length - 5); times = [];
    if (avg > SLOW_DRAW_MS && sharp > 1) { sharp = 1; views.forEach(v => v.resize()); } else if (avg > SLOW_DRAW_MS) turnOff(`slow ${Math.round(avg)}ms`, true);
  }

  // ---------------- 화면에 붙이기 ----------------
  function makeView(kind, host, css) {
    const canvas = document.createElement('canvas'); canvas.className = 'p3d-cv p3d-' + kind; canvas.setAttribute('aria-hidden', 'true');
    const v = { kind, host, canvas, ctx: canvas.getContext('2d'), seed: Math.random() * 10, born: performance.now() / 1000, talkUntil: 0, yumUntil: 0, watchers: [], border: 0 };
    v.camera = new THREE.PerspectiveCamera(kind === 'scene' ? 11 : 24, css.w / css.h, 1, 2000);
    v.resize = () => { const r = Math.min(window.devicePixelRatio || 1, sharp, MAX_W / css.w, MAX_H / css.h); canvas.width = Math.round(css.w * r); canvas.height = Math.round(css.h * r); v.border = (css.border || 0) * r; };
    canvas.style.width = css.w + 'px'; canvas.style.height = css.h + 'px'; v.resize(); frameCamera(v.camera, v);
    return v;
  }
  function addAvatar(host) {
    const size = host.offsetWidth; if (!size) return;
    const border = parseFloat(getComputedStyle(host).borderTopWidth) || 0, v = makeView('avatar', host, { w: size, h: Math.round(size * POP), border });
    Object.assign(v.canvas.style, { left: -border + 'px', bottom: -border + 'px' });
    host.classList.add('p3d'); host.appendChild(v.canvas);
    const onClass = new MutationObserver(() => { if (host.classList.contains('puppy-yum')) v.yumUntil = performance.now() + 750; });
    onClass.observe(host, { attributes: true, attributeFilter: ['class'] });
    const bubble = host.parentNode && host.parentNode.querySelector('.game-guide');
    if (bubble) { const onText = new MutationObserver(() => { v.talkUntil = performance.now() + 1100; }); onText.observe(bubble, { childList: true, characterData: true, subtree: true }); v.watchers.push(onText); }
    v.watchers.push(onClass);
    v.restore = () => { v.watchers.forEach(w => w.disconnect()); v.canvas.remove(); host.classList.remove('p3d'); };
    views.set(host, v);
  }
  function addPop(img) {
    const size = img.offsetWidth; if (!size) return;
    const mood = /happy/.test(img.getAttribute('src')) ? 'happy' : 'encourage', original = img.getAttribute('src'), border = parseFloat(getComputedStyle(img).borderTopWidth) || 0;
    const wrap = document.createElement('span'); wrap.className = 'p3d-wrap'; img.replaceWith(wrap); wrap.appendChild(img); img.src = BLANK;
    const v = makeView('pop', img, { w: size, h: Math.round(size * POP), border }); v.mood = mood; wrap.appendChild(v.canvas);
    v.restore = () => { v.canvas.remove(); img.src = original; };
    views.set(img, v);
  }
  function addScene(img) {
    const box = img.parentNode; if (!box || !box.offsetWidth) return;
    const v = makeView('scene', img, { w: SCENE.w, h: SCENE.h });
    v.x = SCENE.idleX; v.phase = 0; v.yaw = 0.2; v.since = 0;
    Object.assign(v.canvas.style, { left: `calc(50% - ${SCENE.w / 2}px)`, bottom: '0' });
    box.insertBefore(v.canvas, img.nextSibling); img.style.visibility = 'hidden';
    v.restore = () => { v.canvas.remove(); img.style.visibility = ''; };
    views.set(img, v);
  }
  const wanted = () => [
    ...[...document.querySelectorAll('.guide-dog')].filter(el => !views.has(el) && el.offsetWidth && /guide_dog/.test(el.style.backgroundImage)).map(el => [addAvatar, el]),
    ...[...document.querySelectorAll('.dc-pop img')].filter(el => !views.has(el) && !el.parentNode.classList.contains('p3d-wrap') && /guide_dog/.test(el.getAttribute('src') || '')).map(el => [addPop, el]),
    ...[...document.querySelectorAll('img#malaImg')].filter(el => !views.has(el)).map(el => [addScene, el]),
  ];
  function scan() {
    queued = false;
    if (state === 'off') return;
    const list = wanted(); if (!list.length) return;
    if (state === 'idle') { if (mode === 'off' || !window.PUPPY_MODEL || !webglOk()) { state = 'off'; api.lastError = 'unsupported-or-slow'; return; } state = 'loading'; }
    if (state === 'loading') { ensure().then(() => { if (state === 'ready') scan(); }); return; }
    wanted().forEach(([add, el]) => add(el));
    if (views.size && !rafId) { lastDraw = performance.now() - FRAME_MS; rafId = requestAnimationFrame(frame); }
  }
  let queued = false;
  const queue = () => { if (!queued && state !== 'off') { queued = true; requestAnimationFrame(scan); } };
  function start() {
    const st = document.createElement('style');
    st.textContent = `.guide-dog.p3d{background-image:none!important;position:relative;}
      .p3d-cv{position:absolute;pointer-events:none;max-width:none;}
      .p3d-wrap{position:relative;display:inline-block;line-height:0;}
      .p3d-wrap .p3d-cv{left:0;bottom:0;}
      .cs-scene .p3d-cv{animation:p3dIn .25s ease-out both;}
      @keyframes p3dIn{from{opacity:0;}to{opacity:1;}}`;
    document.head.appendChild(st);
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
    queue();
  }
  Object.assign(api, { buffer, status: () => state, stats: () => (renderer ? { views: views.size, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, sharp } : null) });
  window.PUPPY3D = api;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
