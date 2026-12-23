// ==========================================================
// 🎁 보상 무대 그림판 (window.REWARD2D) — 3D를 못 쓰거나 느린 폰에서 reward3d.js 대신 쓴다
// 3D 모형을 미리 찍어 둔 가벼운 그림(assets/reward/stage-*.webp, 모두 합쳐 약 260KB)을 옮기고 돌려서 같은 장면을 보여 준다.
// 쓰는 법은 reward3d.js의 stage()와 같다. 다만 그림을 받아야 하므로 약속(Promise)으로 돌려준다.
// ==========================================================
(function () {
  const DIR = 'assets/reward/stage-', LOAD_LIMIT_MS = 6000, BURST_AT = 2100, RISE_MS = 950;
  // w·h: 그림 크기, ax·ay: 바닥 앞 가운데가 그림의 어디인지, unit: 3D의 1칸이 그림에서 몇 점인지
  const PIC = {
    standLow: { w: 355, h: 153, ax: 172.8, ay: 90.6, unit: 179.6 }, standHigh: { w: 324, h: 298, ax: 162, ay: 64, unit: 166.1 },
    chest: { w: 636, h: 480, ax: 318, ay: 465.5, unit: 367.6 }, chestOpen: { w: 632, h: 703, ax: 316, ay: 688.5, unit: 367.6 },
    gift: { w: 646, h: 655, ax: 303, ay: 600.5, unit: 367.6 }, giftFront: { w: 562, h: 623, ax: 281, ay: 598.5, unit: 367.6 },
    giftLid: { w: 562, h: 293, ax: 281, ay: 598.5, unit: 367.6 }, giftOpen: { w: 516, h: 427, ax: 258, ay: 402.5, unit: 367.6 },
  };
  const BACK = { w: 1300, h: 1600, zoom: 1.08, midX: 650, midY: 872 };
  const SPOTS = [{ x: 475.8, y: 1064.6, unit: 179.6, stand: 'standLow' }, { x: 650, y: 786, unit: 166.1, stand: 'standHigh' }, { x: 824.2, y: 1064.6, unit: 179.6, stand: 'standLow', flip: true }];
  const GIFT_SPOT = [{ x: 650, y: 1010, unit: 262 }];
  const SOFT = 'cubic-bezier(.45,.05,.4,1)', OUT = 'cubic-bezier(.2,.8,.3,1)', BACK_OUT = 'cubic-bezier(.3,1.5,.5,1)';
  const calm = Boolean(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const STYLE = `
    .r2{position:absolute;inset:0;overflow:hidden;background:#111B3C;animation:rwFade .45s ease both;}
    .r2-scene{position:absolute;inset:0;transform-origin:50% 70%;}
    .r2 img,.r2 canvas{position:absolute;display:block;max-width:none;}
    .r2-at{position:absolute;left:0;top:0;width:0;height:0;will-change:transform;}
    .r2-in{position:absolute;left:0;top:0;width:0;height:0;transition:transform .14s ease;}
    .r2-in.hop{animation:r2Hop 4.05s ease-in-out infinite;}
    .r2-shadow{position:absolute;left:-330px;top:-46px;width:660px;height:92px;border-radius:50%;background:radial-gradient(closest-side,rgba(2,5,18,.72),rgba(2,5,18,0));}
    .r2-glow{position:absolute;left:50%;pointer-events:none;opacity:0;}
    .r2-beam{width:120vw;max-width:680px;height:62vh;transform:translateX(-50%);background:radial-gradient(50% 100% at 50% 100%,rgba(255,216,146,.72),rgba(255,206,130,.2) 46%,rgba(255,206,130,0) 72%);}
    .r2-heart{position:absolute;left:-270px;top:-420px;width:540px;height:250px;opacity:0;background:radial-gradient(closest-side,rgba(255,250,222,.96),rgba(255,226,150,.66) 42%,rgba(255,206,120,0));}
    .r2-flash{width:300px;height:300px;margin:-150px 0 0 -150px;border-radius:50%;background:radial-gradient(closest-side,#FFF,rgba(255,232,170,.8) 32%,rgba(255,206,120,0));}
    .r2-item{z-index:3;}
    @keyframes r2Hop{0%,9%,100%{transform:none;}2%{transform:translateY(-34px) rotate(-1.6deg);}4%{transform:translateY(0) rotate(1.2deg) scale(1.03,.95);}6%{transform:translateY(-9px);}}
    @keyframes r2Turn{to{transform:translate(-50%,-50%) rotate(360deg);}}`;

  const wait = ms => new Promise(r => setTimeout(r, ms));
  function addStyle() { if (document.getElementById('reward2dStyle')) return; const st = document.createElement('style'); st.id = 'reward2dStyle'; st.textContent = STYLE; document.head.appendChild(st); }
  /** 그림 한 장. 못 받으면 null */
  const picture = name => new Promise(done => { const im = new Image(); im.alt = ''; im.onload = () => done(im); im.onerror = () => done(null); im.src = `${DIR}${name}.webp`; });
  function pin(im, spec) { im.style.cssText = `left:${-spec.ax}px;top:${-spec.ay}px;width:${spec.w}px;height:${spec.h}px;`; return im; }
  const div = (cls, parent) => { const d = document.createElement('div'); d.className = cls; parent.appendChild(d); return d; };

  /**
   * @param {HTMLElement} host 무대를 넣을 자리(화면 전체)
   * @param {{ kind?: 'chests'|'gift' }} opts
   * @returns {Promise<object|null>} reward3d.js의 stage()와 같은 모양. 그림을 못 받으면 null
   */
  async function stage(host, { kind = 'chests' } = {}) {
    const gift = kind === 'gift', spots = gift ? GIFT_SPOT : SPOTS;
    const names = gift ? ['back', 'gift', 'giftFront', 'giftOpen', 'giftLid'] : ['back', 'standLow', 'standHigh', 'standLow', 'chest1', 'chest2', 'chest3', 'chest1Open', 'chest2Open', 'chest3Open'];
    const loaded = await Promise.race([Promise.all(names.map(picture)), wait(LOAD_LIMIT_MS).then(() => null)]);
    if (!loaded || loaded.some(im => !im) || !host.isConnected) return null;
    addStyle();
    const root = div('r2', host), scene = div('r2-scene', root), stands = [], back = loaded[0]; root.setAttribute('aria-hidden', 'true'); scene.appendChild(back);
    if (!gift) spots.forEach((s, i) => { const at = div('r2-at', scene), im = pin(loaded[1 + i], PIC[s.stand]); if (s.flip) { im.style.transformOrigin = `${PIC[s.stand].ax}px 0`; im.style.transform = 'scaleX(-1)'; } at.appendChild(im); stands.push(at); });
    const beam = div('r2-glow r2-beam', root);
    const boxes = spots.map((s, i) => {
      const at = div('r2-at', root); div('r2-shadow', at); const inner = div('r2-in', at);
      const shut = pin(gift ? loaded[1] : loaded[4 + i], gift ? PIC.gift : PIC.chest), open = pin(gift ? loaded[3] : loaded[7 + i], gift ? PIC.giftOpen : PIC.chestOpen);
      inner.append(open, shut); open.style.visibility = 'hidden'; const heart = div('r2-heart', inner); const front = gift ? pin(loaded[2], PIC.giftFront) : null, lid = gift ? pin(loaded[4], PIC.giftLid) : null;
      [front, lid].forEach(im => { if (im) { im.style.visibility = 'hidden'; inner.appendChild(im); } });
      if (!calm) { inner.classList.add('hop'); inner.style.animationDelay = `${1.3 + i * 1.35}s`; }
      return { s, at, inner, shut, open, front, lid, heart };
    });
    const flash = div('r2-glow r2-flash', root);
    let W = 1, H = 1, S = 1, OX = 0, OY = 0, chosen = -1, opened = false, dead = false, item = null, rays = null;

    // ---- 자리 잡기 ----
    const unitClose = () => Math.min(W / 2.62, H / 4.7);                                  // 가까이 왔을 때 3D의 1칸이 몇 점인지 (reward3d.js와 같은 셈)
    const homeOf = s => ({ x: OX + s.x * S, y: OY + s.y * S, k: s.unit * S });
    const move = (p, spec) => `translate(${p.x}px,${p.y}px) scale(${p.k / spec.unit})`;
    function layout() {
      if (dead) return; W = Math.max(1, host.clientWidth); H = Math.max(1, host.clientHeight);
      S = Math.max(W / BACK.w, H / BACK.h) * BACK.zoom; OX = W / 2 - BACK.midX * S; OY = H * 0.545 - BACK.midY * S;
      const top = Math.min(0, OY), extra = top - OY;                                      // 확대한 만큼 위아래가 비지 않게
      Object.assign(back.style, { left: `${OX}px`, top: `${OY + extra}px`, width: `${BACK.w * S}px`, height: `${Math.max(BACK.h * S, H - OY - extra)}px` });
      stands.forEach((at, i) => { at.style.transform = move(homeOf(spots[i]), PIC[spots[i].stand]); });
      boxes.forEach((b, i) => { if (chosen < 0) b.at.style.transform = move(homeOf(b.s), PIC.chest); else if (i === chosen) b.at.style.transform = move(closeUp(), PIC.chest); });
    }
    const closeUp = () => ({ x: W / 2, y: H * 0.874, k: unitClose() });
    layout(); window.addEventListener('resize', layout);

    // ---- 움직임 ----
    const run = (node, frames, opts) => { if (typeof node.animate !== 'function') { Object.assign(node.style, frames[frames.length - 1]); return; } const a = node.animate(frames, { fill: 'forwards', ...opts }); a.finished.catch(() => {}); };
    const later = (ms, fn) => setTimeout(() => { if (!dead) fn(); }, ms);
    const show = (im, on) => { if (im) im.style.visibility = on ? '' : 'hidden'; };
    const squash = (b, power) => run(b.inner, [{ transform: 'none' }, { transform: `scale(${1 + power},${1 - power})`, offset: 0.25 }, { transform: `scale(${1 - power * 0.5},${1 + power * 0.5})`, offset: 0.55 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    function rattle(b, power, ms) { const a = 3.4 * power, frames = [{ transform: 'none' }]; for (let i = 1; i < 8; i++) frames.push({ transform: `translateY(${-16 * power * (i % 2)}px) rotate(${(i % 2 ? 1 : -1) * a * Math.sin(i / 8 * Math.PI)}deg)` }); frames.push({ transform: 'none' }); run(b.inner, frames, { duration: ms }); }

    function burst(b, target) {
      opened = true; show(b.shut, false); show(b.front, false); show(b.open, true); squash(b, -0.09);
      if (b.lid) { show(b.lid, true); run(b.lid, [{ transform: 'none' }, { transform: 'translate(-60px,-1700px) rotate(-26deg)' }], { duration: 620, easing: 'cubic-bezier(.2,.6,.5,1)' }); }
      const mouth = target.y - target.k * 0.78; flash.style.top = `${mouth}px`; beam.style.top = `calc(${mouth + 26}px - 62vh)`;
      run(flash, [{ opacity: 0.95, transform: 'scale(.4)' }, { opacity: 0, transform: 'scale(3.4)' }], { duration: 760, easing: OUT });
      run(beam, [{ opacity: 0 }, { opacity: 1 }], { duration: 450 });
      run(b.heart, [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0.8 }], { duration: 900 });
      if (window.FX) FX.play('reveal', { x: W / 2, y: mouth }, { rays: false });
    }
    /** 선물 그림이 상자에서 돌면서 떠올라 화면 가운데에 멈춘다 */
    function riseItem(art, box, target, ms) {
      item = art; item.className = 'r2-item'; Object.assign(item.style, { width: `${box.width}px`, height: `${box.height}px`, left: `${box.left}px`, top: `${box.top}px` });
      if (window.FX_ART) { const src = FX_ART.rays('#FFD98A').pic, size = box.height * 3; rays = document.createElement('canvas'); rays.width = src.width; rays.height = src.height; rays.getContext('2d').drawImage(src, 0, 0); rays.style.cssText = `left:50%;top:${box.top + box.height / 2}px;width:${size}px;height:${size}px;transform:translate(-50%,-50%);${calm ? '' : 'animation:r2Turn 40s linear infinite;'}`; root.appendChild(rays); run(rays, [{ opacity: 0 }, { opacity: 0.4 }], { duration: ms }); }
      root.appendChild(item); const from = target.y - target.k * 0.5 - (box.top + box.height / 2);
      const spin = calm ? 0 : 720;
      run(item, [{ transform: `perspective(1100px) translateY(${from}px) scale(.12) rotateY(${-spin}deg)` }, { transform: `perspective(1100px) translateY(${from * 0.25 - 26}px) scale(.82) rotateY(${-spin * 0.3}deg)`, offset: 0.6 }, { transform: 'perspective(1100px) translateY(0) scale(1) rotateY(0deg)' }], { duration: ms, easing: SOFT });
    }

    /** 상자를 연다 (reward3d.js의 pick과 같은 순서·같은 시간) */
    function pick(i, { art = null, aspect = 0.7, tall = 0.34, centerY = 0.42, onCue = () => {} } = {}) {
      if (chosen >= 0 || dead) return Promise.reject(new Error('already picked'));
      chosen = i; const b = boxes[i], quick = calm ? 0.35 : 1, a = homeOf(b.s), z = closeUp(), hop = 600 * quick, lift = Math.min(H * 0.16, 130) * quick;
      boxes.forEach(o => { o.inner.classList.remove('hop'); o.inner.style.transform = ''; }); b.at.style.zIndex = 1;
      run(b.at, [{ transform: move(a, PIC.chest) }, { transform: move({ x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 - lift, k: (a.k + z.k) / 2 }, PIC.chest), offset: 0.45 }, { transform: move(z, PIC.chest) }], { duration: hop, easing: SOFT });
      boxes.forEach((o, j) => { if (j !== i) run(o.at, [{ opacity: 1 }, { opacity: 0 }], { duration: hop * 0.7 }); });
      stands.forEach(s => run(s, [{ opacity: 1 }, { opacity: 0 }], { duration: hop * 0.8 })); run(scene, [{ transform: 'none' }, { transform: 'scale(1.32)' }], { duration: 950 * quick, easing: SOFT });
      if (b.front) later(hop * 0.55, () => { show(b.shut, false); show(b.front, true); });
      later(hop, () => { squash(b, 0.07); onCue('land'); });
      [[800, 280, 0.6], [1220, 320, 0.9], [1660, 420, 1.3]].forEach(([at, len, power]) => later(at * quick, () => { onCue('rattle'); rattle(b, calm ? 0.2 : power, len * quick); }));
      const burstAt = BURST_AT * quick, rise = RISE_MS * (calm ? 0.5 : 1), h = H * tall, w = h * aspect, box = { left: W / 2 - w / 2, top: H * centerY - h / 2, width: w, height: h };
      later(burstAt, () => { burst(b, z); onCue('open'); });
      if (!art) return new Promise(done => setTimeout(() => done(null), burstAt + 750));
      later(burstAt + 160, () => riseItem(art, box, z, rise)); later(burstAt + 200, () => onCue('rise'));
      return new Promise(done => setTimeout(() => done(box), burstAt + 180 + rise));
    }
    function rects() {
      return boxes.map(b => { const p = homeOf(b.s), spec = gift ? PIC.gift : PIC.chest, k = p.k / PIC.chest.unit; return { left: p.x - spec.ax * k, top: p.y - spec.ay * k, width: spec.w * k, height: spec.h * k }; });
    }
    return {
      type: '2d', rects, pick,
      press(i, on) { const b = boxes[i]; if (b && chosen < 0) b.at.style.scale = on ? '.95' : ''; },
      hideItem() { if (item) item.remove(); },
      sparkle() { if (window.FX) FX.play('tap', { x: W / 2, y: H * 0.62 }, { color: '#FFC93C' }); },
      stats: () => ({ chosen, opened }),
      dispose() { if (dead) return; dead = true; window.removeEventListener('resize', layout); root.remove(); },
    };
  }

  window.REWARD2D = { stage };
})();
