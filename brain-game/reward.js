// ==========================================================
// 🎁 보상 화면 (window.REWARD) — 오늘 운동을 끝낸 뒤 선물 상자를 고르고 받는 과정
//   상자 고르기 → 상자가 열리며 선물이 떠오름 → 편지 / 말씀 책갈피 / 머털도사 카드 → 얼음 깨러 가기(또는 결과 화면)
// 무대 그림은 reward3d.js(3D)가, 어려운 폰에서는 reward2d.js(그림)가 그린다. 생김새는 reward.css, 그림은 reward_art.js.
// index.html의 showChestRewardModal() 같은 옛 이름도 그대로 쓸 수 있게 맨 아래에서 이어 둔다.
// ==========================================================
(function () {
  // 상자에서 나올 확률. 화면 아래 안내 글도 이 숫자로 만들어지므로 서로 어긋나지 않는다
  const ODDS = [{ kind: 'letter', name: '응원 편지', icon: 'letter', p: 0.80 }, { kind: 'verse', name: '말씀카드', icon: 'bookmark', p: 0.15 }, { kind: 'card', name: '머털도사 카드', icon: 'card', p: 0.05 }];
  const SCENES = ['sea', 'trees', 'forest', 'church'].map(n => `assets/reward/scene-${n}.webp`);
  const LOAD_LIMIT_MS = 2600, TAP_GUARD_MS = 900, IMAGE_LIMIT_MS = 5000, LIST_LIMIT_MS = 2500, LETTER_SEC = 12, GIFT_WAIT_MS = 9000;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const icon = (name, size) => (window.ICON ? ICON(name, size) : '');
  const celebrate = level => { if (window.FX) FX.party(level); };

  // ---------------- 소리 (말소리는 쓰지 않는다) ----------------
  function audio() { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); return audioCtx; } catch (e) { return null; } }
  function tone(freq, { at = 0, dur = 0.4, type = 'triangle', gain = 0.12, to = null } = {}) {
    const a = audio(); if (!a) return;
    try {
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at; o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* 소리를 못 내도 화면은 그대로 진행한다 */ }
  }
  const SOUND = {
    land: () => { tone(150, { dur: 0.2, type: 'sine', gain: 0.3, to: 58 }); },
    rattle: () => { [0, 0.07, 0.15, 0.24].forEach((at, i) => tone(i % 2 ? 210 : 175, { at, dur: 0.055, type: 'square', gain: 0.035, to: 90 })); },
    open: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, { at: i * 0.055, dur: 0.7, gain: 0.085 })); tone(98, { dur: 0.5, type: 'sine', gain: 0.26, to: 196 }); },
    rise: () => { [1760, 2093, 2637, 3136].forEach((f, i) => tone(f, { at: 0.1 + i * 0.13, dur: 0.6, type: 'sine', gain: 0.03 })); },
    soft: () => { [523, 659, 784].forEach((f, i) => tone(f, { at: i * 0.12, dur: 0.9, type: 'sine', gain: 0.09 })); },
    grand: () => { [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.38], [784, 0.52], [1047, 0.62]].forEach(([f, at]) => tone(f, { at, dur: 0.75, gain: 0.11 })); [262, 330, 392].forEach(f => tone(f, { at: 0.38, dur: 1.3, type: 'sine', gain: 0.06 })); },
  };

  // ---------------- 무대 ----------------
  function shell(label, plain = false) {
    const root = el(`<div class="reward-overlay rw" role="dialog" aria-modal="true" aria-label="${label}">
      <div class="rw-stage"></div><div class="rw-veil"></div>${plain ? '' : '<div class="rw-head"></div><div class="rw-picks"></div><div class="rw-foot"></div>'}
      <div class="rw-prize" hidden></div></div>`);
    document.body.appendChild(root); return root;
  }
  /** 3D 무대를 세운다. 못 쓰면 그림 무대로. onChange는 도중에 그림 무대로 바뀌었을 때 불린다 */
  async function buildStage(root, kind, onChange) {
    const host = root.querySelector('.rw-stage'), flat = () => (window.REWARD2D ? REWARD2D.stage(host, { kind }) : null);
    const can3d = window.REWARD3D ? await Promise.race([REWARD3D.prepare(), wait(LOAD_LIMIT_MS).then(() => false)]) : false;
    if (!root.isConnected) return null;
    const deep = can3d ? REWARD3D.stage(host, { kind, onSlow: async () => { const s = await flat(); if (s && root.isConnected) onChange(s); } }) : null;
    return deep || flat();
  }
  // 3D도 그림도 쓸 수 없을 때(인터넷이 끊겼을 때 등): 상자 장면은 건너뛰어도 선물은 꼭 드린다
  const NO_STAGE = { rects: () => [], pick: async () => null, press() {}, hideItem() {}, sparkle() {}, dispose() {} };
  function closeAll(root, stage, after) {
    if (root.dataset.leaving) return; root.dataset.leaving = '1';
    smoothRemove(root, () => { if (stage) stage.dispose(); if (after) after(); }, 230);
  }

  // ---------------- 얼음(유리) 깨기로 이어지는 길 ----------------
  function isGlassReadyToBreak() {
    return !!(window.GLASS && typeof GLASS.state === 'function' && GLASS.state() === 'ready' &&
      (!GLASS.isFreeBreakUser || !GLASS.isFreeBreakUser() || (GLASS.todayDone && GLASS.todayDone())) && window.NEWS && typeof NEWS.openFeed === 'function');
  }
  function goGlass() { if (isGlassReadyToBreak()) { GLASS.track('glass_auto_after_reward'); NEWS.openFeed('right'); } }
  function nextButton(autoSec) {
    if (!isGlassReadyToBreak()) return `<button type="button" class="rw-go"><span>확인</span></button><div class="rw-hint">화면 아무 곳이나 눌러도 돼요</div>`;
    return `<button type="button" class="rw-go ice" style="--sec:${autoSec}s">${autoSec ? '<i class="rw-fill"></i>' : ''}${icon('ice', 40)}<span>얼음 깨러 가기<small>깨면 뉴스·라디오·유튜브가 열려요</small></span></button>
      <div class="rw-hint">${autoSec ? '가만히 계셔도 곧 넘어가요' : '화면 아무 곳이나 눌러도 돼요'}</div>`;
  }

  // ---------------- 선물 세 가지: { art, aspect, tall, node, open(from) } ----------------
  const back = canvas => { const f = document.createElement('div'); f.className = 'rw-face back'; f.appendChild(canvas); return f; };
  const natural = node => { const w = node.offsetWidth, h = node.offsetHeight; return { w, h, aspect: w / h }; };
  // 상자에서 떠오른 자리(from)에서 제자리로 옮겨 오며 앞면으로 뒤집힌다
  function flipOpen(node, from) {
    const to = node.getBoundingClientRect(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!from || calm || typeof node.animate !== 'function') return Promise.resolve();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2), k = from.height / to.height;
    const run = node.animate([
      { transform: `translate(${dx}px,${dy}px) scale(${k}) rotateY(180deg)` },
      { transform: `translate(${dx * 0.4}px,${dy * 0.4 - 16}px) scale(${(1 + k) / 2 * 1.08}) rotateY(82deg)`, offset: 0.52 },
      { transform: 'translate(0,0) scale(1) rotateY(0deg)' }], { duration: 950, easing: 'cubic-bezier(.35,.05,.25,1)', fill: 'backwards' });
    return run.finished.catch(() => {});
  }

  function letterFor(member) {
    const list = window.REWARD_LETTERS || [], n = ((member && member.completedLog) || []).length;
    return list.length ? list[n % list.length] : '오늘도 끝까지 해내셨어요. 정말 멋지세요!';
  }
  /** 이번 달에 며칠 운동하셨는지 (같은 날 여러 번은 하루로 센다) */
  function daysThisMonth(member) {
    const now = new Date(), key = d => `${d.getFullYear()}-${d.getMonth()}`;
    return new Set(((member && member.completedLog) || []).map(t => new Date(t)).filter(d => key(d) === key(now)).map(d => d.getDate())).size;
  }
  function letterPrize() {
    const to = { '610708': '아버님께', '691105': '어머님께' }[currentMember && currentMember.birthdate] || '회원님께', d = new Date(), days = daysThisMonth(currentMember);
    const node = el(`<div class="rw-mail"><div class="rw-paper">
      <div class="rw-from"><i></i><div><b>${to}</b><span>${d.getMonth() + 1}월 ${d.getDate()}일, 머털도사의 편지</span></div></div>
      <p class="rw-words">${esc(letterFor(currentMember))}</p>
      <div class="rw-sign">머털도사 드림<span class="rw-stamp">머털<br>도사</span></div>
      ${days ? `<div class="rw-fact">${icon('calendar', 24)}<span>${days > 1 ? `이번 달에 ${days}일 동안 운동하셨어요` : '이번 달 첫 운동을 하셨어요'}</span></div>` : ''}</div></div>`);
    return {
      node, art: REWARD_ART.envelope(), aspect: REWARD_ART.ENVELOPE.w / REWARD_ART.ENVELOPE.h, tall: 0.25, centerY: 0.44, autoSec: LETTER_SEC,
      head: '<h2>응원 편지가 들어 있었어요</h2><p>오늘 운동을 모두 해내신 분께 드려요</p>', foot: '',
      sound: SOUND.soft, party: 2, open: from => openEnvelope(node, from),
    };
  }
  // 봉인이 떨어지고 덮개가 열리면 편지가 쑥 올라와 펼쳐진다
  async function openEnvelope(node, from) {
    const paper = node.querySelector('.rw-paper'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!from || calm || typeof paper.animate !== 'function') return;
    const box = node.getBoundingClientRect(), env = el('<div class="rw-env"></div>'), put = (part, z) => { const c = REWARD_ART.envelope(part); c.className = part; c.style.zIndex = z; env.appendChild(c); return c; };
    Object.assign(env.style, { width: `${from.width}px`, height: `${from.height}px`, left: `${from.left - box.left}px`, top: `${from.top - box.top}px` });
    const lining = put('lining', 1), pocket = put('pocket', 3), flap = put('flap', 4), seal = put('seal', 5);
    const inside = el('<div style="position:absolute;inset:0;z-index:2;"></div>'); env.appendChild(inside); node.appendChild(env); paper.style.visibility = 'hidden';
    const ease = 'cubic-bezier(.3,.7,.25,1)', done = a => a.finished.catch(() => {});
    if (window.FX) { const r = env.getBoundingClientRect(); FX.play('tap', { x: r.left + r.width / 2, y: r.top + r.height * 0.56 }, { color: '#E8694A' }); }
    await done(seal.animate([{ transform: 'scale(1)', opacity: 1, transformOrigin: '50% 56%' }, { transform: 'scale(1.25)', opacity: 1, offset: 0.4, transformOrigin: '50% 56%' }, { transform: 'scale(.3)', opacity: 0, transformOrigin: '50% 56%' }], { duration: 300, fill: 'forwards' }));
    await done(flap.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(90deg)' }], { duration: 190, easing: 'ease-in', fill: 'forwards' })); flap.style.zIndex = 0;
    done(flap.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(180deg)' }], { duration: 210, easing: 'ease-out', fill: 'forwards' })); lining.style.zIndex = 1;
    // 접힌 편지: 진짜 편지를 봉투 너비로 줄여 윗부분만 보이게 넣어 두었다가 올린다
    const copy = paper.cloneNode(true), k = from.width * 0.9 / box.width; copy.style.visibility = ''; Object.assign(copy.style, { position: 'absolute', left: '50%', top: '8%', width: `${box.width}px`, transformOrigin: '50% 0', transform: `translateX(-50%) scale(${k})`, clipPath: 'inset(0 0 58% 0)' }); inside.appendChild(copy);
    await done(copy.animate([{ transform: `translateX(-50%) translateY(0) scale(${k})` }, { transform: `translateX(-50%) translateY(${-from.height * 0.72}px) scale(${k})` }], { duration: 460, easing: ease, fill: 'forwards' }));
    const now = copy.getBoundingClientRect(); paper.style.visibility = ''; copy.remove();
    const p = paper.getBoundingClientRect(), dx = now.left + now.width / 2 - (p.left + p.width / 2), dy = now.top - p.top;
    done(env.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(150px) scale(.92)', opacity: 0 }], { duration: 520, easing: 'ease-in', fill: 'forwards' })).then(() => env.remove());
    paper.style.transformOrigin = '50% 0';
    await done(paper.animate([{ transform: `translate(${dx}px,${dy}px) scale(${k})`, clipPath: 'inset(0 0 58% 0)' }, { transform: 'translate(0,-10px) scale(1.02)', clipPath: 'inset(-60px -60px -60px -60px)', offset: 0.8 }, { transform: 'none', clipPath: 'inset(-60px -60px -60px -60px)' }], { duration: 640, easing: ease }));
  }

  const TASSEL = `<svg class="rw-tassel" viewBox="0 0 60 78" aria-hidden="true"><path d="M30 70C27 54 20 46 15 34" fill="none" stroke="#C7362C" stroke-width="3.400" stroke-linecap="round"/><path d="M30 70C32 56 39 48 40 38" fill="none" stroke="#E4574A" stroke-width="3.400" stroke-linecap="round"/><path d="M6 6l12 4-1 26-6-3-7 1z" fill="#C7362C"/><path d="M38 4l13 5-6 27-5-4-7 2z" fill="#E4574A"/><circle cx="14" cy="35" r="4.500" fill="#F3BE4B"/><circle cx="39" cy="36" r="4.500" fill="#F3BE4B"/></svg>`;
  function versePrize() {
    const verse = pick(BIBLE_VERSES), scene = pick(SCENES);
    const node = el(`<div class="rw-mark rw-flip"><div class="rw-face front">
      <div class="rw-scene" style="background-image:url('${scene}')"><span class="rw-hole"></span></div>
      <div class="rw-verse"><div class="rw-verse-k">${icon('bookmark', 20)}<span>새번역 성경</span></div><p>${esc(verse.content)}</p>
        <div class="rw-ref">${esc(verse.ref)}</div>${verse.eng ? `<div class="rw-eng" lang="en">${esc(verse.eng)}</div>` : ''}</div></div></div>`);
    return {
      node, tall: 0.36, centerY: 0.44, autoSec: 0, load: [scene], head: '<h2>말씀카드를 받으셨어요!</h2><p>마음에 평안과 힘을 주는 책갈피예요</p>', foot: '', sound: SOUND.grand, party: 6,
      size() {
        const p = node.querySelector('p'), rows = Math.round(p.offsetHeight / parseFloat(getComputedStyle(p).lineHeight)); if (rows > verse.content.split('\n').length) p.classList.add('flow');   // 정해 둔 줄이 좁아서 또 꺾이면, 처음부터 자연스럽게 이어 쓴다
        const s = natural(node); this.aspect = s.aspect; this.art = REWARD_ART.bookmarkBack(s.w, s.h); node.appendChild(back(REWARD_ART.bookmarkBack(s.w, s.h)));
      },
      open: from => flipOpen(node, from).then(() => { node.insertAdjacentHTML('beforeend', TASSEL); }),
    };
  }

  // 카드 한 장 (앞면 그림 + 뒷면 + 흐르는 윤기)
  function cardNode(card, src, big = false) {
    const node = el(`<div class="rw-card rw-flip${big ? ' big' : ''}"><div class="rw-face front">${src ? `<img alt="${esc(card.name)}" src="${esc(src)}">` : `<div class="blank">${esc(card.name || '머털도사 카드')}</div>`}<div class="rw-shine"></div></div></div>`);
    node.appendChild(back(REWARD_ART.cardBack())); return node;
  }
  /** 카드 목록. 인터넷이 느리면 오래 기다리시게 하지 않고 앱에 적어 둔 목록으로 뽑는다 */
  async function cardList() {
    const list = await Promise.race([loadCardIndex().catch(() => []), wait(LIST_LIMIT_MS).then(() => [])]);
    return list.length || !window.CARDS ? list : CARDS.known();
  }
  /** 카드를 뽑아 회원에게 넣어 준다. 상자를 고른 순간 저장해서, 도중에 나가셔도 카드가 사라지지 않는다 */
  async function giveCard() {
    cardIndex = await cardList();
    const card = cardIndex.length ? pick(cardIndex) : null; if (!card || !currentMember) return { card: { name: '머털도사 카드' }, count: 0 };
    const before = window.CARDS ? (CARDS.owned(currentMember)[card.id] || 0) : ((currentMember.cards || {})[card.id] || 0);
    currentMember.cards = { ...(currentMember.cards || {}), [card.id]: ((currentMember.cards || {})[card.id] || 0) + 1 }; saveMember();
    return { card, count: before + 1 };
  }
  async function cardPrize() {
    const { card, count } = await giveCard(), src = card.id ? (card.small || await getCardImage(card.id)) : null, node = cardNode(card, src);
    return {
      node, art: REWARD_ART.cardBack(), aspect: 300 / 424, tall: 0.36, centerY: 0.44, autoSec: 0, load: src ? [src] : [], sound: SOUND.grand, party: 12,
      head: '<h2>머털도사 카드를 받으셨어요!</h2><p>스무 번에 한 번 나오는 귀한 카드예요</p>',
      foot: `${count === 1 ? '<span class="rw-new">새 카드</span>' : ''}${esc(card.name)}<small>${count > 1 ? `같은 카드를 ${count}장 모으셨어요` : '내 카드에 잘 넣어 두었어요'}</small>`,
      open: from => flipOpen(node, from).then(() => sway(node)),
    };
  }
  function sway(node) { const w = document.createElement('div'); w.className = 'rw-sway'; node.parentNode.insertBefore(w, node); w.appendChild(node); }
  const loadImage = src => new Promise(done => { const im = new Image(); im.onload = im.onerror = done; im.src = src; });

  // ---------------- 상자 고르기 ----------------
  function draw() { let r = Math.random(); const hit = ODDS.find(o => { if (r < o.p) return true; r -= o.p; return false; }); return (hit || ODDS[0]).kind; }
  const MAKE = { letter: letterPrize, verse: versePrize, card: cardPrize };
  /** 성탄절 이틀(12월 24·25일)에는 어느 상자를 골라도 예수님 스티커가 나온다 (xmas.js). 오늘 몫을 이미 받으셨으면 원래대로 뽑는다.
      무엇을 드릴지는 상자 화면을 띄울 때 정해서(promised), 자정을 넘겨 누르셔도 화면에 약속한 대로 나온다 */
  async function makePrize(force, sticker, promised) {
    const special = window.XMAS && (force === 'sticker' || promised) ? await XMAS.prize({ trial: sticker, promised }).catch(() => null) : null;
    return special || MAKE[MAKE[force] ? force : draw()]();
  }

  /** @param {{ force?: 'letter'|'verse'|'card'|'sticker', sticker?: string|null }} opts 관리자 시험용. sticker를 주면 저장하지 않고 그 스티커를 보여 준다 */
  async function openChests({ force = null, sticker = null } = {}) {
    document.querySelectorAll('.rw').forEach(o => o.remove());
    const root = shell('선물 상자 고르기'), q = s => root.querySelector(s), ready = REWARD_ART.load(); let stage = null, busy = true; const promised = window.XMAS && !force ? XMAS.due({ today: true }) : null, xmas = force === 'sticker' || Boolean(promised);
    q('.rw-head').innerHTML = `<div class="rw-kicker">${icon(xmas ? 'tree' : 'gift', 22)}<span>${xmas ? '메리 크리스마스' : '오늘 게임을 끝낸 보너스'}</span></div><h2 class="rw-title">선물 상자를 골라 보세요!</h2><p class="rw-sub">마음에 드는 상자를<br>하나만 눌러 주세요</p>`;
    q('.rw-foot').innerHTML = xmas ? `<div class="rw-foot-t">오늘은 어느 상자를 고르셔도</div><div class="rw-odds"><div class="rw-odd xmas">${icon('star', 26)}<span>예수님 스티커가 나와요</span></div></div>`
      : `<div class="rw-foot-t">상자에서 이런 선물이 나와요</div><div class="rw-odds">${ODDS.map(o => `<div class="rw-odd">${icon(o.icon, 26)}${o.name}<b>${Math.round(o.p * 100)}%</b></div>`).join('')}</div>`;
    const picks = q('.rw-picks');
    const layout = () => {
      if (!stage || !root.isConnected) return; const spots = stage.rects();
      if (!picks.children.length) picks.innerHTML = spots.map((_, i) => `<button type="button" class="rw-pick" data-i="${i}" aria-label="${i + 1}번 상자 열기"></button>`).join('');
      spots.forEach((r, i) => Object.assign(picks.children[i].style, { left: `${r.left - 4}px`, top: `${r.top - 14}px`, width: `${r.width + 8}px`, height: `${r.height + 34}px` }));
    };
    const use = s => { stage = s; layout(); };
    await ready; use(await buildStage(root, 'chests', use)); if (!root.isConnected) { if (stage) stage.dispose(); return; }
    if (!stage) { root.classList.add('picked'); await present(root, NO_STAGE, 0, await makePrize(force, sticker, promised)); return; }
    const onResize = () => { if (!root.isConnected) { window.removeEventListener('resize', onResize); return; } requestAnimationFrame(layout); }; window.addEventListener('resize', onResize);
    ['pointerdown', 'pointerup', 'pointercancel', 'pointerleave'].forEach(ev => picks.addEventListener(ev, e => { const b = e.target.closest('.rw-pick'); if (b) stage.press(Number(b.dataset.i), ev === 'pointerdown'); }, true));
    setTimeout(() => { busy = false; }, 450);                                      // 앞 화면을 누르던 손이 바로 상자를 고르지 않게
    picks.addEventListener('click', async e => {
      const b = e.target.closest('.rw-pick'); if (!b || busy) return; busy = true; root.classList.add('picked'); tone(660, { dur: 0.16, gain: 0.12 }); tone(880, { at: 0.09, dur: 0.22, gain: 0.12 });
      const prize = await makePrize(force, sticker, promised); if (root.isConnected) await present(root, stage, Number(b.dataset.i), prize);
    });
  }

  // 고른 상자를 열고 선물을 보여 준다
  async function present(root, stage, index, prize) {
    const slot = root.querySelector('.rw-prize');
    slot.innerHTML = `<div class="rw-ph">${prize.head}</div><div class="rw-obj"></div>${prize.foot ? `<div class="rw-pc">${prize.foot}</div>` : ''}<div class="rw-act"></div>`;
    slot.querySelector('.rw-obj').appendChild(prize.node); slot.querySelector('.rw-act').innerHTML = prize.action || nextButton(prize.autoSec);
    slot.querySelectorAll('.rw-fill').forEach(f => { f.style.animationPlayState = 'paused'; }); if (prize.size) prize.size();
    const images = Promise.race([Promise.all((prize.load || []).map(loadImage)), wait(IMAGE_LIMIT_MS)]);
    const from = await stage.pick(index, { art: prize.art, aspect: prize.aspect, tall: prize.tall, centerY: prize.centerY, onCue: name => { if (SOUND[name]) SOUND[name](); } });
    await images; if (!root.isConnected) return;
    slot.hidden = false; const turning = prize.open(from); requestAnimationFrame(() => stage.hideItem()); prize.sound(); setTimeout(() => { if (root.isConnected) { celebrate(prize.party); if (stage.sparkle) stage.sparkle(prize.party > 5 ? 60 : 24); } }, 380);
    await turning; if (!root.isConnected) return; slot.classList.add('shown'); root.classList.add('done');
    let timer = 0; const leave = () => { clearTimeout(timer); if (root.dataset.leaving) return; if (prize.after) prize.after(goGlass); closeAll(root, stage, prize.after ? null : goGlass); };
    setTimeout(() => { slot.addEventListener('click', leave); }, TAP_GUARD_MS);
    if (prize.autoSec && isGlassReadyToBreak()) { slot.querySelectorAll('.rw-fill').forEach(f => { f.style.animationPlayState = 'running'; }); timer = setTimeout(leave, prize.autoSec * 1000); }
  }

  // ---------------- 옷장 선물: 리본 상자를 눌러 열면 돌아온다 ----------------
  /** @returns {Promise<{ body: HTMLElement, close: (after?: Function) => void }|null|false>} 선물 내용을 넣을 자리. 무대를 못 쓰면 null, 여는 동안 화면이 바뀌었으면 false */
  async function openGift({ kicker = '특별 선물', title = '선물이 도착했어요!', sub = '상자를 눌러 열어 보세요', id = '' } = {}) {
    if (!window.REWARD_ART) return null;
    const root = shell('선물 열기'), q = s => root.querySelector(s); let stage = null;
    q('.rw-head').innerHTML = `<div class="rw-kicker">${icon('gift', 22)}<span>${kicker}</span></div><h2 class="rw-title">${title}</h2><p class="rw-sub">${sub}</p>`;
    const spot = el('<button type="button" class="rw-pick" aria-label="선물 상자 열기"><span class="rw-tap">눌러서 열기</span></button>'); q('.rw-picks').appendChild(spot);
    const layout = () => { if (!stage) return; const r = stage.rects()[0]; Object.assign(spot.style, { left: `${r.left - 10}px`, top: `${r.top - 20}px`, width: `${r.width + 20}px`, height: `${r.height + 78}px` }); };
    const use = s => { stage = s; layout(); }; if (id) root.id = id; use(await buildStage(root, 'gift', use)); if (!root.isConnected) return false; if (!stage) { root.remove(); return null; }
    spot.addEventListener('pointerdown', () => stage.press(0, true));
    await Promise.race([new Promise(done => setTimeout(() => spot.addEventListener('click', done, { once: true }), 450)), wait(GIFT_WAIT_MS)]); if (!root.isConnected) { stage.dispose(); return false; }
    root.classList.add('picked'); await stage.pick(0, { onCue: name => { if (SOUND[name]) SOUND[name](); } }); if (!root.isConnected) return false;
    const body = q('.rw-prize'); body.hidden = false; body.style.cursor = 'default'; root.classList.add('done'); return { root, body, close: after => closeAll(root, stage, after) };
  }

  // ---------------- 카드 크게 보기 (라이브러리·카드 선물) ----------------
  function showCard(card, src, { countText = null, subtitle = '', headline = '내가 모은 카드예요', showNav = false } = {}) {
    REWARD_ART.load().then(async () => {
      const root = shell('카드 보기', true), slot = root.querySelector('.rw-prize'), node = cardNode(card, card.small || src); slot.style.cursor = 'default';
      const quiet = (id, ic, text) => `<button type="button" class="rw-go quiet" id="${id}">${icon(ic, 26)}<span>${text}</span></button>`;
      slot.innerHTML = `<div class="rw-ph"><h2>${headline}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div><div class="rw-obj"></div><div class="rw-pc">${esc(card.name || '이름 없음')}${countText ? `<small>${esc(countText)}</small>` : ''}</div>
        <div class="rw-act">${showNav ? `<button type="button" class="rw-go" id="continueGame" style="margin-bottom:10px;">${icon('retry', 26)}<span>다시 도전하기</span></button><div class="rw-row">${quiet('zoomCard', 'zoom', '크게 보기')}${quiet('toLibraryBtn', 'books', '라이브러리')}</div>` : `<div class="rw-row">${quiet('zoomCard', 'zoom', '크게 보기')}<button type="button" class="rw-go" id="closeCard"><span>확인</span></button></div>`}</div>`;
      slot.querySelector('.rw-obj').appendChild(node); slot.hidden = false; SOUND.soft();
      const r = node.getBoundingClientRect(), turning = flipOpen(node, { left: r.left + r.width * 0.2, top: r.top + r.height * 0.3, width: r.width * 0.6, height: r.height * 0.6 }); setTimeout(() => celebrate(5), 420); await turning; if (!root.isConnected) return; slot.classList.add('shown'); sway(node);
      const on = (id, fn) => { const b = slot.querySelector(id); if (b) b.addEventListener('click', () => closeAll(root, null, fn)); };
      on('#closeCard'); on('#zoomCard', () => showZoom(card, src, countText)); on('#toLibraryBtn', () => renderMyCards()); on('#continueGame', () => startSession());
    });
  }
  // 화면 가득 크게. 가벼운 그림을 먼저 보이고, 선명한 원본을 다 받으면 바꿔 끼운다
  function showZoom(card, src, countText = null) {
    const root = shell('카드 크게 보기', true), slot = root.querySelector('.rw-prize'), node = cardNode(card, card.small || src, true);
    slot.innerHTML = `<div class="rw-obj"></div><div class="rw-pc">${esc(card.name || '이름 없음')}${countText ? `<small>${esc(countText)}</small>` : ''}</div><div class="rw-hint" style="margin:0;">화면을 누르면 닫혀요</div>`;
    slot.querySelector('.rw-obj').appendChild(node); slot.hidden = false; slot.classList.add('shown'); sway(node);
    if (src && card.small) loadImage(src).then(() => { const im = node.querySelector('img'); if (im) im.src = src; });
    slot.addEventListener('click', () => closeAll(root, null));
  }
  function showLocked() {
    REWARD_ART.load().then(() => {
      const root = shell('아직 만나지 못한 카드', true), slot = root.querySelector('.rw-prize'), shade = el(`<div class="rw-card" style="width:min(48vw,200px);position:relative;"><div style="position:absolute;inset:0;filter:grayscale(.75) brightness(.62);"></div><div style="position:absolute;inset:0;display:grid;place-items:center;color:#FFE9B0;">${icon('lock', 74)}</div></div>`);
      const cover = REWARD_ART.cardBack(); cover.style.cssText = 'width:100%;height:100%;display:block;'; shade.firstElementChild.appendChild(cover);
      slot.innerHTML = `<div class="rw-obj"></div><div class="rw-ph"><h2>아직 만나지 못한 카드예요</h2><p>오늘 게임을 모두 끝내고<br>선물 상자를 열면 만날 수 있어요</p></div><div class="rw-act"><button type="button" class="rw-go"><span>확인</span></button></div>`;
      slot.querySelector('.rw-obj').appendChild(shade); slot.hidden = false; slot.classList.add('shown'); slot.addEventListener('click', () => closeAll(root, null));
    });
  }

  /** 결과 화면이 뜰 때 미리 불러 두면 상자가 바로 나온다 */
  function warmUp() { if (window.REWARD_ART) REWARD_ART.load(); if (window.REWARD3D) REWARD3D.prepare(); cardList(); }

  window.REWARD = { openChests, openGift, showCard, showZoom, showLocked, warmUp, isGlassReadyToBreak, goGlass, sound: SOUND, ODDS };
  Object.assign(window, {                                                              // 다른 파일들이 부르는 이름
    isGlassReadyToBreak, showChestRewardModal: () => openChests(), showEmptyRewardScreen: () => openChests({ force: 'letter' }), showVerseRewardScreen: () => openChests({ force: 'verse' }), showMeoteolRewardScreen: () => openChests({ force: 'card' }),
    playCardRevealEffect: showCard, showCardZoomModal: showZoom, showLockedCardMsg: showLocked,
  });
})();
