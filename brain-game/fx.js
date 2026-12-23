// ==========================================================
// 🎇 화면 효과 (window.FX) — 이모지가 터지는 대신, 상황에 맞게 직접 그린 효과를 보여 준다
//   FX.play(종류, 자리, 옵션)   자리 = 요소 | {x, y} | {left, top, width, height}
//   FX.party(세기)              양옆에서 뿜어 나오는 종이 꽃가루와 리본
//   FX.dissolve(요소)           글자가 빛 가루로 흩어진다
//   FX.fly({pieces, to, …})     맞힌 답이 날아간다 (몬스터에게 공격, 강아지에게 간식)
// - 화면 전체를 덮는 캔버스 한 장에만 그리고, 그릴 것이 없으면 캔버스를 숨긴다.
// - 폰이 버거우면 조각 수와 선명도를 스스로 낮추고, '동작 줄이기' 설정이면 짧고 조용하게만 보여 준다.
// - 틀렸을 때(miss)는 먼지만 조용히 인다. 놀리거나 겁주는 효과는 만들지 않는다.
// 작은 그림들은 fx_sprites.js(window.FX_ART)에 있다.
// ==========================================================
(function () {
  const ART = window.FX_ART, TAU = Math.PI * 2;
  const LAYER_Z = 10001, MAX_PARTS = 460, TRAIL = 11;
  const CHECK_FRAMES = 22, SLOW_GAP_MS = 38, HIDDEN_GAP_MS = 1500, QUALITY_STEPS = [1, 0.6, 0.35];
  const HIT_GAP_MS = 85;                                             // 한꺼번에 많이 맞을 때 번쩍임이 겹쳐 눈부시지 않게
  const C = { coral: '#F0764F', teal: '#1FA58C', gold: '#FFB321', sun: '#FFD34D', violet: '#9A6BD0', sky: '#4BA8F0', pink: '#F77FA8', leaf: '#4DB267', dust: '#B8A48E', cream: '#FFE9BF' };
  const PARTY = [C.coral, C.teal, C.gold, C.violet, C.sky, C.pink];
  const calm = Boolean(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  let cv = null, ctx = null, W = 0, H = 0, sharp = 0, rafId = 0, lastAt = 0, step = 0, gaps = [], parts = [], flights = [];
  const playedAt = {};

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pickOne = list => list[Math.floor(Math.random() * list.length)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const out = t => 1 - Math.pow(1 - t, 3);
  const pop = t => { const u = t - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };          // 살짝 넘쳤다가 제자리로
  const some = n => Math.max(1, Math.round(n * QUALITY_STEPS[step] * (calm ? 0.35 : 1)));

  // ---------------- 도화지 ----------------
  function openLayer() {
    if (!cv) {
      cv = document.createElement('canvas');
      cv.id = 'fxCanvas'; cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = `position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:${LAYER_Z};display:none;`;
      ctx = cv.getContext('2d');
    }
    if (!cv.isConnected) document.body.appendChild(cv);
    const d = Math.min(window.devicePixelRatio || 1, step ? 1.25 : 2);
    if (window.innerWidth !== W || window.innerHeight !== H || d !== sharp) { W = window.innerWidth; H = window.innerHeight; sharp = d; cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    cv.style.display = 'block';
  }
  function wake() {
    openLayer();
    if (!rafId) { lastAt = performance.now(); gaps = []; rafId = requestAnimationFrame(frame); }
  }
  function frame(now) {
    rafId = 0;
    const gap = Math.max(1, now - lastAt); lastAt = now;
    watchSpeed(gap);
    moveFlights(Math.min(0.12, gap / 1000));
    const dt = Math.min(0.05, gap / 1000);
    parts = parts.filter(p => move(p, dt));
    paint();
    if (parts.length || flights.length) rafId = requestAnimationFrame(frame);
    else if (cv) cv.style.display = 'none';
  }
  function watchSpeed(gap) {
    if (gap > HIDDEN_GAP_MS) return;
    gaps.push(gap);
    if (gaps.length < CHECK_FRAMES) return;
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length; gaps = [];
    if (mean > SLOW_GAP_MS && step < QUALITY_STEPS.length - 1) { step++; openLayer(); }
  }
  function move(p, dt) {
    p.age += dt;
    if (p.age < 0) return true;
    if (p.age >= p.life) return false;
    if (p.vx || p.vy || p.g) {
      const drag = Math.exp(-(p.drag || 0) * dt);
      p.vx *= drag; p.vy = p.vy * drag + (p.g || 0) * dt;
      p.x += (p.vx + (p.sway ? Math.sin(p.age * p.swayAt + p.phase) * p.sway : 0)) * dt; p.y += p.vy * dt;
    }
    p.rot += (p.vr || 0) * dt;
    return p.y < H + 60;
  }
  function paint() {
    if (!ctx) return;
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H);
    for (let layer = 0; layer < 3; layer++) {
      parts.forEach(p => { if (p.layer === layer && p.age >= 0) { ctx.save(); DRAW[p.type](p, p.age / p.life); ctx.restore(); } });
      if (layer === 1) flights.forEach(f => f.live.forEach(m => { if (m.t >= 0 && !m.done) { ctx.save(); drawFlight(m); ctx.restore(); } }));
    }
  }

  // ---------------- 조각 만들기 ----------------
  function add(p) {
    if (parts.length >= MAX_PARTS) return;
    parts.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, rot: 0, age: -(p.delay || 0), life: 0.6, layer: 1, phase: Math.random() * TAU, fin: 0.08, fout: 0.45, alpha: 1 }, p));
  }
  const pic = (art, x, y, o) => add(Object.assign({ type: 'pic', art, x, y, s0: 0.4, s1: 1, size: art.size }, o));
  const ring = (x, y, color, r0, r1, w, life, o) => add(Object.assign({ type: 'ring', x, y, color, r0, r1, w, life, layer: 0 }, o));
  const outline = (b, color, grow, w, life, o) => add(Object.assign({ type: 'outline', x: b.x, y: b.y, bw: b.w, bh: b.h, r: b.r, color, grow, w, life, layer: 0 }, o));
  // 가운데에서 사방으로 (arc = 퍼지는 방향 범위)
  function spray(n, b, speed, arc, make) {
    for (let i = 0, all = some(n); i < all; i++) {
      const a = rnd(arc[0], arc[1]), v = rnd(speed[0], speed[1]);
      make(b.x + Math.cos(a) * b.w * 0.28, b.y + Math.sin(a) * b.h * 0.28, Math.cos(a) * v, Math.sin(a) * v, i);
    }
  }
  const UP = [-Math.PI * 0.92, -Math.PI * 0.08], ALL = [0, TAU];
  function glints(n, b, color, spread = 1, o = {}) {
    for (let i = 0, all = some(n); i < all; i++) pic(ART.glint(color), b.x + rnd(-0.5, 0.5) * (b.w * spread + 14), b.y + rnd(-0.5, 0.5) * (b.h * spread + 14), Object.assign({ size: rnd(16, 32), s0: 0, s1: 1, life: rnd(0.36, 0.62), rot: rnd(-0.3, 0.3), vr: rnd(-1.2, 1.2), delay: rnd(0, 0.16), blink: true, layer: 2 }, o));
  }
  function papers(n, b, speed, arc, colors, o = {}) {
    spray(n, b, speed, arc, (x, y, vx, vy) => { const color = pickOne(colors); add(Object.assign({ type: 'paper', x, y, vx, vy, color, back: ART.mix(color, '#4A2A18', 0.26), pw: rnd(6, 10), ph: rnd(5, 7.5), round: Math.random() < 0.25, g: 520, drag: 2.2, rot: rnd(0, TAU), vr: rnd(-6, 6), turn: rnd(7, 14), life: rnd(0.7, 1.1), sway: 26, swayAt: rnd(5, 9), layer: 2 }, o)); });
  }
  function stars(n, b, speed, arc, color, o = {}) {
    spray(n, b, speed, arc, (x, y, vx, vy) => pic(ART.star(color), x, y, Object.assign({ vx, vy, g: 620, drag: 1.5, size: rnd(15, 25), s0: 0.3, turn: rnd(4, 8), rot: rnd(-0.5, 0.5), vr: rnd(-2.5, 2.5), life: rnd(0.6, 0.95), layer: 2 }, o)));
  }

  // ---------------- 상황별 효과 ----------------
  const KINDS = {
    // 숫자 하나를 눌렀을 때: 작은 물결
    tap(b, o) {
      const color = o.color || C.coral;
      ring(b.x, b.y, color, 9, 31, 4, 0.36);
      spray(6, { x: b.x, y: b.y, w: 26, h: 26 }, [70, 130], ALL, (x, y, vx, vy) => pic(ART.dot(color), x, y, { vx, vy, drag: 5, size: rnd(5, 8), s0: 1, s1: 0.2, life: rnd(0.28, 0.42) }));
    },
    // 칸을 골랐을 때: 칸 모양 그대로 테두리가 번진다
    pick(b, o) { outline(b, o.color || C.coral, 11, 4, 0.4); glints(3, b, C.gold); },
    // 맞았을 때: 별이 톡 튀어 오르고 종이가 살짝 날린다
    good(b, o) {
      outline(b, o.color || C.teal, 14, 5, 0.5);
      if (b.w < 170) pic(ART.aura(C.sun), b.x, b.y, { size: Math.max(90, b.w * 1.5), s0: 0.5, s1: 1.15, life: 0.42, alpha: 0.8, layer: 0 });
      if (o.star !== false) KINDS.plus(b);
      papers(9, b, [130, 270], UP, PARTY); glints(4, b, C.gold);
    },
    // 별 하나가 톡 튀어 오른다
    plus(b) { pic(ART.star(C.gold), b.x, b.y - 4, { size: 40, s0: 0.2, s1: 1, vy: -150, drag: 2.2, turn: 5.2, phase: 0, life: 0.95, fout: 0.3, layer: 2 }); },
    // 다 눌렀을 때·들어갈 때: 부드러운 물결 두 번과 반짝임
    welcome(b, o) {
      const color = o.color || C.gold;
      outline(b, color, 16, 5, 0.5); outline(b, color, 26, 3, 0.62, { delay: 0.09 });
      glints(8, b, C.gold, 1.05); papers(8, b, [110, 220], UP, PARTY);
    },
    // 틀렸을 때: 먼지만 조용히
    miss(b) { spray(5, b, [24, 62], UP, (x, y, vx, vy) => pic(ART.puff(C.dust), x, y, { vx, vy, drag: 2.6, size: rnd(30, 48), s0: 0.5, s1: 1.15, life: rnd(0.5, 0.72), alpha: 0.6, fout: 0.7 })); },
    // 카드를 뒤집을 때: 테두리를 따라 빛이 한 바퀴
    flip(b, o) {
      outline(b, C.sun, 6, 3, 0.36);
      for (let i = 0, n = some(7); i < n; i++) { const [x, y] = edge(b, i / n); pic(ART.glint(o.color || C.gold), x, y, { size: rnd(13, 22), s0: 0, s1: 1, life: 0.34, delay: i * 0.028, blink: true, layer: 2 }); }
    },
    // 시작할 때: 판 위로 빛줄기가 훑고 지나간다
    ready(b) { add({ type: 'sweep', x: b.x, y: b.y, bw: b.w, bh: b.h, r: b.r, life: 0.75, layer: 2 }); glints(7, b, C.gold, 0.95); },
    // 부딪힘
    hit(b, o) {
      const now = performance.now(), full = now - (playedAt.hit || -1e9) >= HIT_GAP_MS, color = o.color || C.gold, x = b.x + rnd(-13, 13), y = b.y + rnd(-11, 13);
      if (full) {
        playedAt.hit = now;
        pic(ART.impact(Math.floor(Math.random() * 3)), x, y, { size: o.big ? 112 : 78, s0: 0.35, s1: 1, life: 0.2, rot: rnd(0, TAU), fout: 0.55, layer: 2 });
        ring(x, y, color, 30, o.big ? 78 : 56, 4, 0.36, { alpha: 0.85 });
      }
      streaks(full ? 6 : 2, x, y, color, o.big ? 1.35 : 1);
    },
    // 마지막 한 방
    finalHit(b, o) {
      const color = o.color || C.gold;
      pic(ART.rays(C.sun), b.x, b.y, { size: 340, s0: 0.4, s1: 1, life: 0.95, vr: 0.7, alpha: 0.85, fout: 0.6, layer: 0 });
      pic(ART.impact(1), b.x, b.y, { size: 150, s0: 0.3, s1: 1.1, life: 0.3, rot: 0.3, layer: 2 });
      ring(b.x, b.y, C.gold, 20, 120, 9, 0.5, { layer: 2 }); ring(b.x, b.y, color, 12, 92, 5, 0.55, { delay: 0.08, layer: 2 });
      streaks(20, b.x, b.y, color, 1.7); stars(11, b, [220, 460], UP, C.gold); papers(14, b, [200, 420], UP, PARTY);
    },
    // 간식을 받아먹음 (물이면 물방울)
    munch(b, o) {
      const water = o.water, y = b.y + b.h * 0.12;
      spray(6, { x: b.x, y, w: 20, h: 14 }, [70, 170], UP, (x, y2, vx, vy) => pic(ART.dot(water ? '#5DB8F5' : '#DB9A4F'), x, y2, { vx, vy, g: 640, drag: 1.4, size: rnd(5, 9), s0: 1, s1: 0.5, life: rnd(0.35, 0.55), layer: 2 }));
      const now = performance.now(); if (now - (playedAt.munch || -1e9) < 190) return; playedAt.munch = now;
      hearts(1, b);
    },
    love(b, o) { hearts(o.count || 6, b); glints(4, b, C.gold, 1.1); },
    // 트리에 장식을 달 때: 금가루가 사르르
    ornament(b, o) {
      pic(ART.aura(C.sun), b.x, b.y, { size: 150, s0: 0.3, s1: 1, life: 0.7, layer: 0 });
      pic(ART.star(C.gold), b.x, b.y, { size: 38, s0: 0.1, s1: 1, turn: 4.4, phase: 0, vy: -70, drag: 1.6, life: 1.1, fout: 0.3, layer: 2 });
      ring(b.x, b.y, o.color || C.gold, 10, 58, 4, 0.55); glints(9, { x: b.x, y: b.y, w: 84, h: 84 }, C.gold, 1, { life: 0.75 }); goldDust(18, b, 60);
    },
    // 깨끗해졌을 때: 비눗방울과 윤기
    clean(b) {
      add({ type: 'sweep', x: b.x, y: b.y, bw: b.w, bh: b.h, r: b.r, life: 0.6, layer: 2 }); glints(5, b, '#FFFFFF', 0.95);
      for (let i = 0, n = some(8); i < n; i++) pic(ART.bubble(), b.x + rnd(-0.45, 0.45) * b.w, b.y + rnd(-0.1, 0.4) * b.h, { vy: rnd(-95, -48), vx: rnd(-14, 14), sway: 22, swayAt: rnd(3, 5), size: rnd(12, 28), s0: 0.3, s1: 1, life: rnd(0.8, 1.25), fout: 0.18, delay: rnd(0, 0.18), layer: 2, burst: true });
    },
    // 상자 뚜껑이 열리거나 선물이 나타날 때
    reveal(b, o) {
      const color = o.color || C.sun, k = o.big ? 1.3 : 1;
      if (o.rays !== false) {                                          // 화면 요소 위에 얹을 때는 rays: false (그림을 가리지 않게)
        pic(ART.rays(color), b.x, b.y, { size: 520 * k, s0: 0.25, s1: 1, life: 2.2, vr: 0.32, alpha: 0.75, fin: 0.12, fout: 0.55, layer: 0 });
        pic(ART.glow(color), b.x, b.y, { size: 300 * k, s0: 0.2, s1: 1, life: 0.5, layer: 0 });
      }
      ring(b.x, b.y, C.gold, 24, 170 * k, 8, 0.7); ring(b.x, b.y, '#FFFFFF', 16, 130 * k, 4, 0.75, { delay: 0.1 });
      stars(9 * k, b, [240, 520], UP, C.gold, { life: 1.2 }); glints(12 * k, b, C.gold, 1.15, { life: 0.85 }); goldDust(26 * k, b, 120);
    },
    // 은은하게 이어지는 금가루 (선물을 보고 있을 때)
    dust(b) { goldDust(6, b, Math.max(b.w, 60) * 0.5); glints(1, b, C.gold, 1.05, { life: 0.8 }); },
    // 칸·카드가 제 모양대로 조각나 떨어진다
    shatter(b, o) {
      const color = o.color || C.coral, cols = 3, rows = 3, pts = [];
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const ex = i % cols ? rnd(-0.12, 0.12) : 0, ey = j % rows ? rnd(-0.12, 0.12) : 0; pts.push([(i / cols + ex - 0.5) * b.w, (j / rows + ey - 0.5) * b.h]); }
      const piece = tri => {
        const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3, v = rnd(2.6, 4.8);
        add({ type: 'shard', x: b.x + cx, y: b.y + cy, tri: tri.map(([x, y]) => [x - cx, y - cy]), color, lit: rnd(-0.16, 0.34), vx: cx * v + rnd(-40, 40), vy: cy * v - rnd(60, 190), g: 900, drag: 1.1, vr: rnd(-7, 7), turn: rnd(3, 9), phase: 0, life: rnd(0.55, 0.8), layer: 1 });
      };
      if (calm) { outline(b, color, 8, 4, 0.4); return; }
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, c = a + cols + 1; piece([pts[a], pts[a + 1], pts[c]]); piece([pts[a + 1], pts[c + 1], pts[c]]); }
      pic(ART.glow(C.sun), b.x, b.y, { size: Math.max(b.w, b.h) * 1.9, s0: 0.3, s1: 1, life: 0.26, layer: 0 });
    },
  };

  function edge(b, t) {
    const all = 2 * (b.w + b.h); let d = t * all;
    if (d < b.w) return [b.x - b.w / 2 + d, b.y - b.h / 2]; d -= b.w;
    if (d < b.h) return [b.x + b.w / 2, b.y - b.h / 2 + d]; d -= b.h;
    if (d < b.w) return [b.x + b.w / 2 - d, b.y + b.h / 2]; d -= b.w;
    return [b.x - b.w / 2, b.y + b.h / 2 - d];
  }
  function streaks(n, x, y, color, power) {
    for (let i = 0, all = some(n); i < all; i++) { const a = i / all * TAU + rnd(-0.3, 0.3), v = rnd(260, 520) * power; add({ type: 'streak', x: x + Math.cos(a) * 27, y: y + Math.sin(a) * 27, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 6.5, color: i % 3 ? color : '#FFF1B8', edge: ART.mix(color, '#8A2E00', 0.3), w: rnd(2.6, 4.6) * Math.min(1.3, power), life: rnd(0.22, 0.4), layer: 2 }); }
  }
  function hearts(n, b) {
    for (let i = 0, all = some(n); i < all; i++) pic(ART.heart(pickOne(['#FF5C7F', '#FF7A9C', '#F2487A'])), b.x + rnd(-0.38, 0.38) * b.w, b.y - b.h * 0.12, { vy: rnd(-105, -62), vx: rnd(-10, 10), drag: 0.5, sway: 24, swayAt: rnd(2.6, 4), size: rnd(17, 29), s0: 0.1, s1: 1, rot: rnd(-0.25, 0.25), life: rnd(0.95, 1.35), delay: i * 0.075, fout: 0.35, layer: 2 });
  }
  function goldDust(n, b, spread) {
    for (let i = 0, all = some(n); i < all; i++) pic(ART.dot(i % 3 ? C.sun : C.gold), b.x + rnd(-1, 1) * spread, b.y + rnd(-0.6, 0.5) * spread, { vx: rnd(-16, 16), vy: rnd(-46, 12), g: 34, drag: 0.8, sway: 18, swayAt: rnd(2, 4), size: rnd(3.4, 7.4), s0: 0.4, s1: 1, life: rnd(0.9, 1.7), delay: rnd(0, 0.35), blink: true, layer: 2 });
  }

  // ---------------- 조각 그리기 ----------------
  const env = (p, k) => p.alpha * Math.min(1, k / p.fin) * Math.min(1, (1 - k) / p.fout);
  function boxPath(w, h, r) {
    const x = -w / 2, y = -h / 2, q = clamp(r, 0, Math.min(w, h) / 2);
    ctx.beginPath(); ctx.moveTo(x + q, y); ctx.arcTo(x + w, y, x + w, y + h, q); ctx.arcTo(x + w, y + h, x, y + h, q); ctx.arcTo(x, y + h, x, y, q); ctx.arcTo(x, y, x + w, y, q); ctx.closePath();
  }
  const thin = v => (Math.abs(v) < 0.14 ? 0.14 * (v < 0 ? -1 : 1) : v);
  const DRAW = {
    pic(p, k) {
      const grow = p.s0 + (p.s1 - p.s0) * (p.s1 > p.s0 ? pop(Math.min(1, k / 0.42)) : out(k)), s = p.size * Math.max(0, p.blink ? Math.sin(k * Math.PI) : grow);
      if (s < 0.4) return;
      ctx.globalAlpha = clamp(env(p, k), 0, 1); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      if (p.turn) ctx.scale(thin(Math.cos(p.phase + p.age * p.turn)), 1);
      if (p.burst && k > 0.88) { ctx.strokeStyle = 'rgba(130,195,240,.8)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, s * (0.45 + (k - 0.88) * 2), 0, TAU); ctx.stroke(); return; }
      ctx.drawImage(p.art.pic, -s / 2, -s / 2, s, s);
    },
    ring(p, k) { const e = out(k); ctx.globalAlpha = (1 - k) * p.alpha; ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(0.4, p.w * (1 - k)); ctx.beginPath(); ctx.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * e, 0, TAU); ctx.stroke(); },
    outline(p, k) { const e = out(k) * p.grow; ctx.globalAlpha = (1 - k) * p.alpha; ctx.translate(p.x, p.y); boxPath(p.bw + e * 2, p.bh + e * 2, p.r + e); ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(0.4, p.w * (1 - k * 0.8)); ctx.stroke(); },
    streak(p, k) {
      const v = Math.hypot(p.vx, p.vy) || 1, len = Math.min(40, v * 0.07) + 3, w = p.w * (1 - k * 0.7), a = Math.atan2(p.vy, p.vx);
      ctx.globalAlpha = Math.min(1, (1 - k) * 1.8); ctx.translate(p.x, p.y); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(0, -w / 2); ctx.arc(0, 0, w / 2, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fillStyle = p.color; ctx.fill(); ctx.lineWidth = 0.8; ctx.strokeStyle = p.edge; ctx.stroke();
    },
    paper(p, k) {
      const c = Math.cos(p.phase + p.age * p.turn);
      ctx.globalAlpha = Math.min(1, (1 - k) / 0.3); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, thin(c)); ctx.fillStyle = c > 0 ? p.color : p.back;
      if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.ph * 0.62, 0, TAU); ctx.fill(); } else ctx.fillRect(-p.pw / 2, -p.ph / 2, p.pw, p.ph);
      if (c > 0.72) { ctx.globalAlpha *= (c - 0.72) * 2.2; ctx.fillStyle = '#FFFFFF'; if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.ph * 0.62, 0, TAU); ctx.fill(); } else ctx.fillRect(-p.pw / 2, -p.ph / 2, p.pw, p.ph); }
    },
    ribbon(p, k) {
      const n = 9; ctx.globalAlpha = Math.min(1, (1 - k) / 0.3); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.lineCap = 'round'; ctx.lineWidth = p.ph;
      const at = i => { const t = i / n; return [(t - 0.5) * p.pw, Math.sin(t * 10 + p.phase + p.age * 7) * (3 + t * 3.5)]; };
      for (let i = 0; i < n; i++) { const [ax, ay] = at(i), [bx, by] = at(i + 1); ctx.strokeStyle = by > ay ? p.color : p.back; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
    },
    shard(p, k) {
      const c = Math.cos(p.age * p.turn), lit = clamp(p.lit + (c - 1) * 0.22, -0.4, 0.4);
      ctx.globalAlpha = Math.min(1, (1 - k) / 0.35); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, thin(c));
      ctx.beginPath(); p.tri.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
      ctx.fillStyle = lit > 0 ? ART.mix(p.color, '#FFFFFF', lit) : ART.mix(p.color, '#8A3F1C', -lit); ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.stroke();
    },
    sweep(p, k) {
      ctx.translate(p.x, p.y); boxPath(p.bw, p.bh, p.r); ctx.clip();
      const band = p.bw * 0.34, x = -p.bw / 2 - band * 1.6 + (p.bw + band * 3.2) * k, f = ctx.createLinearGradient(x - band, 0, x + band, band * 0.7);
      f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(0.5, 'rgba(255,255,255,.78)'); f.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = f; ctx.fillRect(-p.bw / 2, -p.bh / 2, p.bw, p.bh);
    },
    fleck(p, k) { const r = p.size * (1 - k * 0.75); ctx.globalAlpha = Math.min(1, (1 - k) * 1.7); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill(); },
  };

  // ---------------- 자리 읽기 ----------------
  function boxOf(where) {
    if (!where) return null;
    if (where.nodeType === 1) {
      const r = where.getBoundingClientRect();
      if (!r.width && !r.height) return null;                          // 숨겨진 요소에는 효과를 내지 않는다
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, r: parseFloat(getComputedStyle(where).borderTopLeftRadius) || Math.min(24, Math.min(r.width, r.height) * 0.12) };
    }
    if (Number.isFinite(where.x) && Number.isFinite(where.y) && !where.width) return { x: where.x, y: where.y, w: 0, h: 0, r: 0 };
    return { x: where.left + where.width / 2, y: where.top + where.height / 2, w: where.width, h: where.height, r: where.radius || 0 };
  }

  function play(kind, where, o = {}) {
    const make = KINDS[kind], b = make && boxOf(where);
    if (!b) return;
    openLayer(); make(b, o); wake();
  }

  function party(level = 4) {
    openLayer();
    if (calm) { glints(8, { x: W / 2, y: H * 0.3, w: W * 0.7, h: H * 0.3 }, C.gold); wake(); return; }
    const each = some(clamp(level * 5, 12, 46));
    [-1, 1].forEach(side => {
      const x = side < 0 ? -8 : W + 8;
      for (let i = 0; i < each; i++) {
        const color = pickOne(PARTY), ribbon = Math.random() < 0.12;
        add({ type: ribbon ? 'ribbon' : 'paper', x, y: H * rnd(0.5, 0.66), vx: -side * W * rnd(0.25, 1.75), vy: -H * rnd(0.62, 1.5), g: H * 0.42, drag: 1.75, color, back: ART.mix(color, '#4A2A18', 0.28), pw: ribbon ? rnd(30, 44) : rnd(8, 13), ph: ribbon ? 3.4 : rnd(6, 9), round: Math.random() < 0.2, rot: rnd(0, TAU), vr: rnd(-4, 4), turn: rnd(5, 11), sway: 40, swayAt: rnd(3, 6), life: rnd(1.9, 2.7), delay: rnd(0, 0.24), layer: 2 });
      }
      pic(ART.glow(C.sun), side < 0 ? 0 : W, H * 0.58, { size: 150, s0: 0.3, s1: 1, life: 0.3, layer: 0 });
    });
    glints(Math.min(9, 3 + level), { x: W / 2, y: H * 0.3, w: W * 0.86, h: H * 0.36 }, C.gold, 1, { delay: 0.35, life: 0.8 });
    wake();
  }

  // 글자를 점으로 읽어서 빛 가루로 흩는다
  function dissolve(where, o = {}) {
    if (!where || calm) return;
    const nodes = where.children.length ? [...where.children] : [where], colors = o.colors || [C.gold, C.coral, C.violet];
    openLayer();
    nodes.forEach(node => {
      const text = (node.textContent || '').trim(), range = document.createRange(); range.selectNodeContents(node);
      const r = range.getBoundingClientRect(); if (!text || !r.width) return;
      const cs = getComputedStyle(node), c = document.createElement('canvas'); c.width = Math.ceil(r.width) + 8; c.height = Math.ceil(r.height) + 8;
      const g = c.getContext('2d', { willReadFrequently: true }); if (!g) return;
      g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, c.height / 2);
      const px = g.getImageData(0, 0, c.width, c.height).data, dots = [], gap = c.width * c.height > 9000 ? 4 : 2;
      for (let y = 0; y < c.height; y += gap) for (let x = 0; x < c.width; x += gap) if (px[(y * c.width + x) * 4 + 3] > 110) dots.push([x, y]);
      const keep = Math.min(1, some(170) / Math.max(1, dots.length)), mx = c.width / 2, my = c.height / 2;
      dots.forEach(([x, y]) => {
        if (Math.random() > keep) return;
        const k = clamp(x / c.width + rnd(-0.18, 0.18), 0, 0.999) * colors.length;
        add({ type: 'fleck', x: r.left + x - 4, y: r.top + y - 4, vx: (x - mx) * rnd(1.2, 3) + rnd(-45, 45), vy: (y - my) * rnd(1, 3) - rnd(20, 170), g: -60, drag: 2.4, sway: 34, swayAt: rnd(4, 8), color: colors[Math.floor(k)], size: rnd(1.4, 3.1), life: rnd(0.55, 1.05), delay: rnd(0, 0.07) });
      });
    });
    wake();
  }

  // ---------------- 던지기 ----------------
  // pieces: [{x, y, kind: bolt|needle|glyph|card|treat|drop, ch, color, delay(ms)}], to: () => {x, y}
  function fly({ pieces, to, toss = false, reach = 200, onLaunch, onHit, onDone }) {
    const live = pieces.map((p, i) => ({
      ...p, i, toss, t: -(p.delay || 0) / 1000, dur: (calm ? 0.2 : (toss ? rnd(0.62, 0.8) : rnd(0.58, 0.9))), done: false, gone: false, trail: [], color: p.color || C.gold, x0: p.x, y0: p.y, spin: rnd(-1, 1) * 9, rot: rnd(-0.4, 0.4),
      bend: toss ? [rnd(-36, 36), -rnd(110, 190), rnd(-22, 22), -rnd(120, 200)] : [pickOne([-1, 1]) * rnd(50, reach), -rnd(50, reach), pickOne([-1, 1]) * rnd(40, reach * 0.8), -rnd(50, reach * 0.75)],
    }));
    if (!live.length) { if (onDone) onDone(); return; }
    flights.push({ live, to, onLaunch, onHit, onDone, left: live.length });
    wake();
  }
  function moveFlights(dt) {
    flights.forEach(f => {
      const goal = f.to();
      if (!goal) { f.left = 0; f.onDone = null; return; }                // 게임 화면을 떠났으면 던지기를 그만둔다
      f.live.forEach(m => {
        if (m.done) return;
        m.t += dt; if (m.t < 0) return;
        if (!m.gone) { m.gone = true; if (f.onLaunch) f.onLaunch(m.i); }
        const raw = Math.min(1, m.t / m.dur), p = m.toss ? raw : Math.pow(raw, 1.22), q = 1 - p, [ax, ay, bx, by] = m.bend;
        const x = q * q * q * m.x0 + 3 * q * q * p * (m.x0 + ax) + 3 * q * p * p * (goal.x + bx) + p * p * p * goal.x, y = q * q * q * m.y0 + 3 * q * q * p * (m.y0 + ay) + 3 * q * p * p * (goal.y + by) + p * p * p * goal.y;
        m.dir = Math.atan2(y - m.y, x - m.x) || m.dir || 0; m.x = x; m.y = y; m.p = raw; m.rot += m.spin * dt;
        m.trail.push([x, y]); if (m.trail.length > TRAIL) m.trail.shift();
        if (raw < 1) return;
        m.done = true; f.left--;
        play(m.toss ? 'munch' : 'hit', goal, { color: m.color, water: m.kind === 'drop' });
        if (f.onHit) f.onHit(m.i);
      });
    });
    const landed = flights.filter(f => f.left <= 0);
    flights = flights.filter(f => f.left > 0);
    landed.forEach(f => { if (f.onDone) f.onDone(); });
  }
  function drawTail(m, width, alpha) {
    const t = m.trail, n = t.length; if (n < 3) return;
    const left = [], right = [];
    for (let i = 0; i < n; i++) { const a = t[Math.max(0, i - 1)], b = t[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = width * Math.pow(i / (n - 1), 1.3), nx = -(b[1] - a[1]) / d * w, ny = (b[0] - a[0]) / d * w; left.push([t[i][0] + nx, t[i][1] + ny]); right.push([t[i][0] - nx, t[i][1] - ny]); }
    const shape = [...left, ...right.reverse()];
    ctx.globalAlpha = alpha; ctx.fillStyle = m.color; ctx.beginPath(); shape.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
  }
  function stamp(art, x, y, size, rot, a, flat = 1) { ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(rot); if (flat !== 1) ctx.scale(thin(flat), 1); ctx.drawImage(art.pic, -size / 2, -size / 2, size, size); ctx.restore(); }
  function drawFlight(m) {
    const seen = Math.min(1, m.p * 9);
    if (m.toss) { const art = m.kind === 'drop' ? ART.drop() : ART.treat(); stamp(art, m.x, m.y, m.kind === 'drop' ? 34 : 42, m.kind === 'drop' ? m.dir - Math.PI / 2 + Math.PI : m.rot, seen); return; }
    if (m.kind === 'needle') { drawTail(m, 5, 0.32); stamp(ART.needle(), m.x, m.y, 58, m.dir, seen); return; }
    const turn = m.kind === 'bolt' ? 1 : clamp((m.p - 0.3) / 0.16, 0, 1);                       // 글자·카드는 날아가다가 빛으로 바뀐다
    if (turn > 0) { drawTail(m, 8.5, 0.34 * turn); drawTail(m, 4, 0.5 * turn); stamp(ART.glow(m.color), m.x, m.y, 40, 0, turn); }
    if (turn < 1) stamp(m.kind === 'card' ? ART.card(m.ch) : ART.glyph(m.ch, m.color), m.x, m.y, m.kind === 'card' ? 62 : 52, m.rot * 0.35, seen * (1 - turn), m.kind === 'card' ? Math.cos(m.p * 16) : 1);
  }

  window.FX = { play, party, dissolve, fly, colors: C, clear() { parts = []; flights = []; }, stats: () => ({ parts: parts.length, flights: flights.length, quality: QUALITY_STEPS[step], calm }) };
})();
