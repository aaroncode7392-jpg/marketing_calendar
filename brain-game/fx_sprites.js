// ==========================================================
// 🎨 효과에 쓰는 작은 그림들 (window.FX_ART) — 이모지를 쓰지 않고 모두 직접 그린다
// 한 번 그린 그림은 기억해 두었다가 다시 쓴다. 크기 단위는 화면 점(px), 실제로는 2배로 또렷하게 그린다.
// ==========================================================
(function () {
  const RES = 2, TAU = Math.PI * 2, cache = new Map();

  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  function mix(a, b, k) {
    const A = hex(a), B = hex(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
  }
  const fade = (c, a) => `rgba(${hex(c).join(',')},${a})`;

  function bake(key, size, paint) {
    const old = cache.get(key);
    if (old) return old;
    const pic = document.createElement('canvas');
    pic.width = pic.height = Math.ceil(size * RES);
    const g = pic.getContext('2d');
    if (g) { g.scale(RES, RES); g.translate(size / 2, size / 2); g.lineJoin = 'round'; g.lineCap = 'round'; paint(g, size / 2); }
    const made = { pic, size };
    cache.set(key, made);
    return made;
  }

  function radial(g, r, stops, x = 0, y = 0) {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([at, color]) => f.addColorStop(at, color));
    return f;
  }
  function disc(g, r, fill, x = 0, y = 0) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function starPoints(n, outer, inner) {
    return Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? inner : outer, a = i / (n * 2) * TAU - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
  }
  function trace(g, pts) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }

  const ART = {
    // 가운데가 하얗게 빛나는 빛 방울
    glow: color => bake('glow' + color, 64, (g, r) => disc(g, r, radial(g, r, [[0, '#FFFFFF'], [0.16, fade(mix(color, '#FFFFFF', 0.55), 0.95)], [0.38, fade(color, 0.62)], [0.68, fade(color, 0.16)], [1, fade(color, 0)]]))),
    // 은은하게 번지는 빛 (가운데 흰빛 없음)
    aura: color => bake('aura' + color, 128, (g, r) => disc(g, r, radial(g, r, [[0, fade(color, 0.75)], [0.45, fade(color, 0.32)], [1, fade(color, 0)]]))),
    dot: color => bake('dot' + color, 16, (g) => { disc(g, 6.4, mix(color, '#5A2E10', 0.12)); disc(g, 5.6, radial(g, 7, [[0, mix(color, '#FFFFFF', 0.7)], [0.6, color], [1, color]], -1.8, -2)); }),

    // 네 갈래 반짝임
    glint: color => bake('glint' + color, 44, (g, r) => {
      const arm = (len, w) => { g.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = a + Math.PI / 4; if (!i) g.moveTo(Math.cos(a) * len, Math.sin(a) * len); g.quadraticCurveTo(Math.cos(b) * w * 0.35, Math.sin(b) * w * 0.35, Math.cos(a + Math.PI / 2) * len, Math.sin(a + Math.PI / 2) * len); } g.closePath(); };
      disc(g, r * 0.62, radial(g, r * 0.62, [[0, fade(color, 0.55)], [1, fade(color, 0)]]));
      arm(r * 0.94, 8); g.fillStyle = color; g.fill();
      g.strokeStyle = fade(mix(color, '#7A3B00', 0.35), 0.45); g.lineWidth = 0.7; g.stroke();
      arm(r * 0.6, 7); g.fillStyle = '#FFFDF2'; g.fill();
    }),

    // 면마다 밝기가 다른 도톰한 별
    star: color => bake('star' + color, 48, (g) => {
      const p = starPoints(5, 21, 9.6), deep = mix(color, '#8A3E00', 0.42);
      trace(g, p); g.lineWidth = 3.4; g.strokeStyle = deep; g.stroke();
      p.forEach((a, i) => {
        const b = p[(i + 1) % p.length], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, lit = (-mx * 0.5 - my * 0.85) / 16;
        trace(g, [[0, 0], a, b]); g.fillStyle = lit > 0 ? mix(color, '#FFFFFF', Math.min(0.75, lit * 0.62)) : mix(color, '#B45A00', Math.min(0.5, -lit * 0.42)); g.fill();
        g.strokeStyle = g.fillStyle; g.lineWidth = 0.5; g.stroke();
      });
      g.globalAlpha = 0.85; disc(g, 2, '#FFFFFF', -5, -7);
    }),

    heart: color => bake('heart' + color, 44, (g) => {
      const path = () => { g.beginPath(); g.moveTo(0, 16); g.bezierCurveTo(-24, 0, -18, -17, -8.6, -16); g.bezierCurveTo(-3.6, -15.6, -0.8, -12, 0, -9); g.bezierCurveTo(0.8, -12, 3.6, -15.6, 8.6, -16); g.bezierCurveTo(18, -17, 24, 0, 0, 16); g.closePath(); };
      path(); g.lineWidth = 2.6; g.strokeStyle = mix(color, '#6E0F2E', 0.35); g.stroke();
      const f = g.createLinearGradient(-8, -16, 8, 16); f.addColorStop(0, mix(color, '#FFFFFF', 0.45)); f.addColorStop(0.45, color); f.addColorStop(1, mix(color, '#8C1038', 0.35)); path(); g.fillStyle = f; g.fill();
      g.save(); g.translate(-9, -9); g.rotate(-0.7); g.scale(1, 0.58); disc(g, 4.4, 'rgba(255,255,255,.8)'); g.restore();
    }),

    bubble: () => bake('bubble', 48, (g) => {
      disc(g, 20, radial(g, 20, [[0, 'rgba(255,255,255,.10)'], [0.7, 'rgba(196,232,255,.24)'], [0.9, 'rgba(120,190,240,.62)'], [1, 'rgba(90,160,225,.85)']]));
      g.lineWidth = 2.6; g.strokeStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(0, 0, 14.6, Math.PI * 1.08, Math.PI * 1.46); g.stroke();
      g.lineWidth = 2; g.strokeStyle = 'rgba(255,196,226,.8)'; g.beginPath(); g.arc(0, 0, 15.4, Math.PI * 0.08, Math.PI * 0.4); g.stroke();
      disc(g, 1.9, '#FFFFFF', -4, -12);
    }),

    puff: color => bake('puff' + color, 72, (g) => {
      [[0, 2, 24, 0.55], [-13, 5, 17, 0.5], [13, 6, 16, 0.5], [-5, -10, 17, 0.5], [9, -8, 15, 0.45]].forEach(([x, y, r, a]) => disc(g, r, radial(g, r, [[0, fade(color, a)], [0.6, fade(color, a * 0.55)], [1, fade(color, 0)]], x, y), x, y));
    }),

    // 부딪힌 자리에 번쩍이는 뾰족한 빛 (가지 길이가 들쭉날쭉한 속이 꽉 찬 모양)
    impact: variant => bake('impact' + variant, 132, (g) => {
      const n = 8 + variant, wob = i => 0.62 + 0.38 * Math.abs(Math.sin(i * 12.9898 + variant * 4.1));
      const shape = k => Array.from({ length: n * 2 }, (_, i) => { const r = (i % 2 ? 25 : 63 * wob(i)) * k, a = i / (n * 2) * TAU + (i % 2 ? 0 : Math.sin(i * 7.7) * 0.09); return [Math.cos(a) * r, Math.sin(a) * r]; });
      disc(g, 64, radial(g, 64, [[0, 'rgba(255,196,60,.55)'], [1, 'rgba(255,170,40,0)']]));
      trace(g, shape(1)); g.fillStyle = radial(g, 62, [[0, '#FFC43A'], [0.55, '#FFA726'], [1, '#FF7A2B']]); g.fill();
      trace(g, shape(0.72)); g.fillStyle = '#FFE680'; g.fill();
      trace(g, shape(0.46)); g.fillStyle = '#FFFFFF'; g.fill();
    }),

    // 천천히 도는 햇살
    rays: color => bake('rays' + color, 460, (g, r) => {
      const n = 14;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU, w = i % 2 ? 0.075 : 0.13, len = r * (i % 2 ? 0.78 : 1);
        g.fillStyle = radial(g, len, [[0, fade(color, 0.7)], [0.35, fade(color, 0.42)], [1, fade(color, 0)]]);
        g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, len, a - w, a + w); g.closePath(); g.fill();
      }
    }),

    // ---- 던지는 것 ----
    treat: () => bake('treat', 52, (g) => {
      const body = () => { g.beginPath(); [[-13, -5.4], [-13, 5.4], [13, -5.4], [13, 5.4]].forEach(([x, y]) => { g.moveTo(x + 7, y); g.arc(x, y, 7, 0, TAU); }); g.rect(-13, -5.6, 26, 11.2); };
      g.lineWidth = 3.4; g.strokeStyle = '#9A5A22'; body(); g.stroke();
      const f = g.createLinearGradient(0, -13, 0, 13); f.addColorStop(0, '#FFDDA6'); f.addColorStop(0.5, '#EDB067'); f.addColorStop(1, '#CF8238'); g.fillStyle = f; body(); g.fill();
      g.fillStyle = '#A8662B'; [[-6, 1], [1, -2], [7, 2]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 1.3, 0, TAU); g.fill(); });
      g.lineWidth = 2.2; g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(-15, -9.4); g.lineTo(-11.5, -10); g.moveTo(-3, -3.6); g.lineTo(8, -3.6); g.stroke();
    }),
    drop: () => bake('drop', 48, (g) => {
      const body = () => { g.beginPath(); g.moveTo(0, -19); g.bezierCurveTo(5, -9, 13, -2, 13, 6.4); g.arc(0, 6.4, 13, 0, Math.PI); g.bezierCurveTo(-13, -2, -5, -9, 0, -19); g.closePath(); };
      body(); g.lineWidth = 2.4; g.strokeStyle = '#1B69B4'; g.stroke();
      body(); g.fillStyle = radial(g, 30, [[0, '#E4F7FF'], [0.35, '#86D0FF'], [0.75, '#3BA0EE'], [1, '#1D78CC']], -4, 2); g.fill();
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(0, 6.4, 8.2, Math.PI * 0.72, Math.PI * 1.12); g.stroke();
    }),
    needle: () => bake('needle', 72, (g) => {
      trace(g, [[-33, 0], [-12, -4.2], [33, 0], [-12, 4.2]]); g.lineWidth = 2.6; g.strokeStyle = '#FFE9C9'; g.stroke();
      const f = g.createLinearGradient(-33, 0, 33, 0); f.addColorStop(0, '#2B1A14'); f.addColorStop(0.62, '#6B3A22'); f.addColorStop(1, '#F0764F'); g.fillStyle = f; g.fill();
      trace(g, [[-28, -0.4], [-11, -2.6], [26, -0.2], [-11, -0.8]]); g.fillStyle = 'rgba(255,226,190,.75)'; g.fill();
    }),
    glyph: (ch, color) => bake('glyph' + ch + color, 60, (g) => {
      g.font = "34px 'Jua', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 7; g.strokeStyle = '#FFFFFF'; g.strokeText(ch, 0, 2);
      g.lineWidth = 2.2; g.strokeStyle = mix(color, '#2A1030', 0.35); g.strokeText(ch, 0, 2);
      const f = g.createLinearGradient(0, -16, 0, 18); f.addColorStop(0, mix(color, '#FFFFFF', 0.4)); f.addColorStop(1, color); g.fillStyle = f; g.fillText(ch, 0, 2);
    }),
    card: ch => bake('card' + ch, 60, (g) => {
      const box = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
      box(-17, -22, 34, 44, 7); g.fillStyle = '#E8A51E'; g.fill();
      box(-14.6, -19.6, 29.2, 39.2, 5); const f = g.createLinearGradient(0, -20, 0, 20); f.addColorStop(0, '#FFFFFF'); f.addColorStop(1, '#FFF0CC'); g.fillStyle = f; g.fill();
      g.font = '20px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#3A2E28'; g.fillText(ch, 0, 1.5);
    }),
  };

  window.FX_ART = Object.assign(ART, { mix, fade });
})();
