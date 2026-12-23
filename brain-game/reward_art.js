// ==========================================================
// 🎴 보상에 쓰는 그림 (window.REWARD_ART) — 카드 뒷면, 책갈피 뒷면, 편지봉투, 큰 별
// 캔버스에 직접 그려서 3D 무대(상자에서 떠오를 때)와 화면(뒤집힐 때)이 똑같은 그림을 쓴다.
// ==========================================================
(function () {
  const RES = 2, TAU = Math.PI * 2, ICON_URL = 'assets/icons/icon-192.png';
  let icon = null, loading = null;

  function canvas(w, h, draw) {
    const c = document.createElement('canvas'); c.width = Math.round(w * RES); c.height = Math.round(h * RES);
    const g = c.getContext('2d'); if (g) { g.scale(RES, RES); g.lineJoin = 'round'; g.lineCap = 'round'; draw(g, w, h); }
    return c;
  }
  function box(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function gold(g, x0, y0, x1, y1) { const s = g.createLinearGradient(x0, y0, x1, y1); [[0, '#FFF6CF'], [0.22, '#F1BE49'], [0.48, '#B87716'], [0.7, '#FFE490'], [1, '#C5861F']].forEach(([k, c]) => s.addColorStop(k, c)); return s; }
  function disc(g, x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); }

  // 우리 옛 그림의 구름무늬
  function cloud(g, x, y, s, flip = 1) {
    g.save(); g.translate(x, y); g.scale(s * flip, s); g.beginPath();
    g.arc(-15, 4, 7, Math.PI * 0.5, Math.PI * 1.5); g.arc(-7, -4, 8.500, Math.PI, Math.PI * 1.75); g.arc(5, -6, 10, Math.PI * 1.15, Math.PI * 1.9); g.arc(16, 3, 8, Math.PI * 1.4, Math.PI * 0.5); g.closePath(); g.stroke();
    g.beginPath(); g.arc(-13, 4, 3, 0, Math.PI * 1.6, true); g.stroke(); g.beginPath(); g.arc(4, -4, 4.500, Math.PI * 0.6, Math.PI * 2.1); g.stroke(); g.beginPath(); g.arc(16, 3, 3.300, Math.PI, Math.PI * 2.500); g.stroke();
    g.restore();
  }

  /** 머털도사 카드 뒷면 */
  function cardBack(w = 300, h = 424) {
    return canvas(w, h, g => {
      box(g, 0, 0, w, h, 18); g.clip();
      const base = g.createRadialGradient(w / 2, h * 0.46, 20, w / 2, h * 0.5, h * 0.66); base.addColorStop(0, '#3458B5'); base.addColorStop(0.55, '#1C327A'); base.addColorStop(1, '#0D173A'); g.fillStyle = base; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,214,130,.13)'; g.lineWidth = 1.100;                     // 물결무늬 바탕
      for (let y = 0, row = 0; y < h + 24; y += 12, row++) for (let x = row % 2 ? 0 : 20; x < w + 40; x += 40) [18, 12, 6].forEach(r => { g.beginPath(); g.arc(x, y, r, Math.PI, TAU); g.stroke(); });
      g.strokeStyle = gold(g, 0, 0, w, h); g.lineWidth = 5; box(g, 9, 9, w - 18, h - 18, 13); g.stroke(); g.lineWidth = 1.400; box(g, 17, 17, w - 34, h - 34, 8); g.stroke();
      g.lineWidth = 1.900; [[52, 56, 1], [w - 52, 56, -1], [52, h - 52, 1], [w - 52, h - 52, -1]].forEach(([x, y, f]) => cloud(g, x, y, 1.150, f));
      const cx = w / 2, cy = h / 2, R = w * 0.31;
      g.save(); g.translate(cx, cy); g.fillStyle = 'rgba(255,220,140,.16)'; for (let i = 0; i < 24; i++) { g.rotate(TAU / 24); g.beginPath(); g.moveTo(-3, -R); g.lineTo(3, -R); g.lineTo(8, -R - 34); g.lineTo(-8, -R - 34); g.fill(); } g.restore();
      disc(g, cx, cy, R + 7, gold(g, cx - R, cy - R, cx + R, cy + R)); disc(g, cx, cy, R + 1.500, '#0E1A42');
      if (icon) { g.save(); g.beginPath(); g.arc(cx, cy, R - 3, 0, TAU); g.clip(); const s = (R - 3) * 2.040; g.drawImage(icon, cx - s / 2, cy - s / 2, s, s); g.restore(); }
      g.lineWidth = 1.500; g.strokeStyle = 'rgba(255,238,190,.75)'; g.beginPath(); g.arc(cx, cy, R - 2.500, 0, TAU); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 31px Jua, sans-serif'; g.fillStyle = 'rgba(4,8,24,.6)'; g.fillText('머털도사', cx, h * 0.152 + 2); g.fillStyle = gold(g, cx - 60, 0, cx + 60, 40); g.fillText('머털도사', cx, h * 0.152);
      g.font = '400 17px Jua, sans-serif'; g.fillStyle = '#F6DFA6'; g.fillText('모으는 카드', cx, h * 0.862);
    });
  }

  /** 말씀 책갈피 뒷면. 크기는 앞면(글 길이에 따라 달라짐)에 맞춘다 */
  function bookmarkBack(w, h) {
    return canvas(w, h, g => {
      box(g, 0, 0, w, h, 16); g.clip();
      const base = g.createLinearGradient(0, 0, w, h); base.addColorStop(0, '#FFFDF6'); base.addColorStop(1, '#F6E9CF'); g.fillStyle = base; g.fillRect(0, 0, w, h);
      g.strokeStyle = gold(g, 0, 0, w, h); g.lineWidth = 3.500; box(g, 10, 10, w - 20, h - 20, 11); g.stroke(); g.lineWidth = 1.100; box(g, 16.500, 16.500, w - 33, h - 33, 7); g.stroke();
      const cx = w / 2, cy = h * 0.46;
      [-1, 1].forEach(s => {                                                             // 올리브 가지 두 줄기
        g.save(); g.translate(cx, cy + 78); g.scale(s, 1); g.strokeStyle = '#7C9A5E'; g.lineWidth = 2.400; g.beginPath(); g.moveTo(3, 0); g.bezierCurveTo(48, -8, 82, -52, 74, -118); g.stroke();
        [[22, -4, 0.5], [40, -14, 0.1], [56, -30, -0.2], [67, -50, -0.5], [74, -74, -0.8], [75, -98, -1.05]].forEach(([x, y, a]) => [1, -1].forEach(k => { g.save(); g.translate(x, y); g.rotate(a + k * 0.85 - 0.6); g.fillStyle = k > 0 ? '#8FB070' : '#A9C488'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(9, -8, 23, 0); g.quadraticCurveTo(9, 7, 0, 0); g.fill(); g.restore(); }));
        g.restore();
      });
      g.fillStyle = gold(g, cx - 22, cy - 46, cx + 22, cy + 46); box(g, cx - 5, cy - 42, 10, 88, 3); g.fill(); box(g, cx - 26, cy - 18, 52, 10, 3); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 25px Jua, sans-serif'; g.fillStyle = '#9A6A1C'; g.fillText('말씀카드', cx, h - 56);
      disc(g, cx, 32, 8.500, '#2B3A66'); g.strokeStyle = gold(g, cx - 10, 22, cx + 10, 42); g.lineWidth = 3; g.beginPath(); g.arc(cx, 32, 9.500, 0, TAU); g.stroke();
    });
  }

  // ---- 편지봉투: 뒤판(안감) · 앞주머니 · 덮개 · 봉인 ----
  const EW = 300, EH = 208;
  function lining(g) { box(g, 0, 0, EW, EH, 13); const s = g.createLinearGradient(0, 0, 0, EH); s.addColorStop(0, '#D8573F'); s.addColorStop(1, '#A93424'); g.fillStyle = s; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(255,226,170,.32)'; for (let y = 10; y < EH; y += 22) for (let x = (y / 22 | 0) % 2 ? 10 : 22; x < EW; x += 24) { g.beginPath(); g.arc(x, y, 2.600, 0, TAU); g.fill(); } g.restore(); }
  function pocket(g) {
    g.save(); box(g, 0, 0, EW, EH, 13); g.clip();
    const side = (pts, a, b) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); const s = g.createLinearGradient(pts[0][0], 0, EW / 2, EH / 2); s.addColorStop(0, a); s.addColorStop(1, b); g.fillStyle = s; g.fill(); };
    side([[0, 6], [EW * 0.53, EH * 0.6], [0, EH]], '#FBEFD3', '#EFD9AE'); side([[EW, 6], [EW * 0.47, EH * 0.6], [EW, EH]], '#FBEFD3', '#EFD9AE');
    g.shadowColor = 'rgba(110,64,16,.35)'; g.shadowBlur = 9; g.shadowOffsetY = -2; g.beginPath(); g.moveTo(-6, EH + 6); g.lineTo(EW / 2 - 13, EH * 0.5); g.quadraticCurveTo(EW / 2, EH * 0.43, EW / 2 + 13, EH * 0.5); g.lineTo(EW + 6, EH + 6); g.closePath(); const s = g.createLinearGradient(0, EH * 0.45, 0, EH); s.addColorStop(0, '#FFF9EA'); s.addColorStop(1, '#F6E3BD'); g.fillStyle = s; g.fill(); g.restore();
    g.strokeStyle = 'rgba(176,122,40,.4)'; g.lineWidth = 1.400; box(g, 0.700, 0.700, EW - 1.400, EH - 1.400, 12.500); g.beginPath(); g.moveTo(0.700, 12); g.lineTo(0.700, EH - 13); g.arcTo(0.700, EH - 0.700, 14, EH - 0.700, 12); g.lineTo(EW - 13, EH - 0.700); g.arcTo(EW - 0.700, EH - 0.700, EW - 0.700, EH - 14, 12); g.lineTo(EW - 0.700, 12); g.stroke();
  }
  function flap(g) {
    g.save(); g.shadowColor = 'rgba(96,54,12,.42)'; g.shadowBlur = 10; g.shadowOffsetY = 4; g.beginPath(); g.moveTo(13, 0); g.lineTo(EW - 13, 0); g.quadraticCurveTo(EW - 2, 0, EW - 9, 9); g.lineTo(EW / 2 + 15, EH * 0.575); g.quadraticCurveTo(EW / 2, EH * 0.67, EW / 2 - 15, EH * 0.575); g.lineTo(9, 9); g.quadraticCurveTo(2, 0, 13, 0); g.closePath();
    const s = g.createLinearGradient(0, 0, 0, EH * 0.65); s.addColorStop(0, '#FFFBEF'); s.addColorStop(1, '#F4DDB0'); g.fillStyle = s; g.fill(); g.restore(); g.strokeStyle = gold(g, 0, 0, EW, EH); g.lineWidth = 1.600; g.beginPath(); g.moveTo(17, 7.500); g.lineTo(EW / 2 - 12, EH * 0.550); g.quadraticCurveTo(EW / 2, EH * 0.622, EW / 2 + 12, EH * 0.550); g.lineTo(EW - 17, 7.500); g.stroke();
  }
  function seal(g, x, y, r = 25) {
    g.save(); g.translate(x, y); g.shadowColor = 'rgba(80,10,6,.5)'; g.shadowBlur = 7; g.shadowOffsetY = 3; g.beginPath();
    for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, k = r * (1 + 0.045 * Math.sin(a * 5 + 1) + 0.03 * Math.sin(a * 9)); g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.closePath();
    const s = g.createRadialGradient(-r * 0.35, -r * 0.4, 2, 0, 0, r * 1.150); s.addColorStop(0, '#F2705A'); s.addColorStop(0.5, '#CF3A28'); s.addColorStop(1, '#8E1A12'); g.fillStyle = s; g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(255,196,176,.55)'; g.lineWidth = 1.600; g.beginPath(); g.arc(0, 0, r * 0.720, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(96,14,8,.55)'; heart(g, 0.800, 2.200, r * 0.420); g.fillStyle = '#FFD9C8'; heart(g, 0, 1, r * 0.420); g.restore();
  }
  function heart(g, x, y, s) { g.beginPath(); g.moveTo(x, y + s * 0.95); g.bezierCurveTo(x - s * 1.700, y - s * 0.150, x - s * 0.900, y - s * 1.350, x, y - s * 0.450); g.bezierCurveTo(x + s * 0.900, y - s * 1.350, x + s * 1.700, y - s * 0.150, x, y + s * 0.95); g.fill(); }
  const PART = { lining, pocket, flap, seal: g => seal(g, EW / 2, EH * 0.560) };
  /** 봉투 그림. 이름을 주면 그 부분만, 없으면 닫힌 봉투 전체 */
  const envelope = part => canvas(EW, EH, g => (part ? [part] : ['lining', 'pocket', 'flap', 'seal']).forEach(p => PART[p](g)));

  /** 결과 화면의 큰 별 (채운 별 / 빈 자리) */
  let starId = 0;
  function star(on, size = 64) {
    const id = `rst${++starId}`, path = 'M32 4.500l8.300 17.200 18.900 2.600-13.800 13.200 3.400 18.800L32 47.200 15.200 56.300l3.400-18.800L4.800 24.300l18.900-2.600z';
    if (!on) return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><path d="${path}" fill="#F0E6D4" stroke="#DCC9A6" stroke-width="2.500" stroke-linejoin="round"/></svg>`;
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF0A8"/><stop offset=".45" stop-color="#FFC93C"/><stop offset="1" stop-color="#F08C1A"/></linearGradient></defs>
      <path d="${path}" fill="url(#${id})" stroke="#C96A0C" stroke-width="3" stroke-linejoin="round"/><path d="M32 10.500l6.400 13.200 14.500 2-10.600 10.100 1.200 6.700C36 38.500 24 35 12.500 27.300l-1.400-1.600 14.500-2z" fill="#fff" fill-opacity=".34"/><path d="M23 26.500l5.200-10.500" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-opacity=".85"/></svg>`;
  }

  /** 그리기 전에 필요한 것(앱 그림과 글꼴)을 미리 받아 둔다. 글꼴은 쓸 글자를 알려 줘야 그 글자까지 받아 온다 */
  function load() {
    if (!loading) {
      const picture = new Promise(done => { const im = new Image(); im.onload = () => { icon = im; done(); }; im.onerror = done; im.src = ICON_URL; });
      const font = document.fonts && document.fonts.load ? document.fonts.load('30px Jua', '머털도사 모으는 카드 말씀 1234567890').catch(() => {}) : null;
      loading = Promise.all([picture, font]);
    }
    return loading;
  }

  window.REWARD_ART = { load, cardBack, bookmarkBack, envelope, star, ENVELOPE: { w: EW, h: EH } };
})();
