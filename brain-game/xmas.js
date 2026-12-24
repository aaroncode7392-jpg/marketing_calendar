// ==========================================================
// 🎄 성탄절 예수님 스티커 (window.XMAS) — 2026년 12월 24일·25일 이틀만 나오는 선물
//   그날 게임을 끝내면 선물 상자에서 스티커가 나오고(reward.js), 거실 트리에 직접 달 수 있다(pet.js).
//   이미 게임을 끝내신 날은 홈을 여실 때 성탄절 선물로 드린다. 아빠·엄마는 날마다 서로 다른 스티커를 받는다.
// 저장: 받은 스티커 = members/{생년월일}.xmasStickers[날짜] · 트리에 단 자리 = 거실을 함께 쓰는 문서의 xmasTree[스티커]
// ==========================================================
(function () {
  const SHARED_DOC = 'pet-plaza-610708-691105', LOCAL_KEY = 'xmasTree2026', TAP_GUARD_MS = 900;
  const src = id => `assets/xmas/${id}.webp?v=1`;
  const STICKERS = { shepherd: '양을 안은 예수님', blessing: '두 팔 벌린 예수님', baby: '아기 예수님', mary: '마리아와 아기 예수님' };
  const PLAN = { '2026-12-24': { '610708': 'shepherd', '691105': 'baby' }, '2026-12-25': { '610708': 'blessing', '691105': 'mary' } };
  const WHO = { '610708': '아빠', '691105': '엄마' };
  // 트리 그림(기준점은 화분 바닥, 높이 190)에서 스티커를 달 수 있는 자리와 크기
  const SPOTS = [[0, -117, '맨 위'], [-27, -79, '왼쪽 위'], [27, -79, '오른쪽 위'], [-47, -36, '왼쪽 아래'], [0, -40, '가운데 아래'], [47, -36, '오른쪽 아래']], SIZE = 46, COVER = 21;
  const calm = Boolean(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const icon = (name, size) => (window.ICON ? ICON(name, size) : '');

  // ---------------- 날짜와 받은 스티커 ----------------
  const now = () => (window.__APP_DATE_OVERRIDE ? new Date(window.__APP_DATE_OVERRIDE) : new Date());
  const ymd = d => { const t = new Date(d); return Number.isNaN(t.getTime()) ? '' : `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  const active = () => Boolean(PLAN[ymd(now())]);
  const isParent = m => Boolean(m && WHO[m.birthdate]);
  const received = m => (m && m.xmasStickers && typeof m.xmasStickers === 'object' ? m.xmasStickers : {});
  const doneOn = (m, day) => (m.completedLog || []).some(t => ymd(t) === day) || (m.scoreLog || []).some(s => s && ymd(s.ts) === day);
  /** 게임을 끝내셨는데 아직 못 받으신 스티커. 어제 몫이 남아 있으면 그것부터. today를 주면 오늘 것만 */
  function due({ today = false } = {}) {
    const m = currentMember, day = ymd(now()); if (!active() || !isParent(m)) return null;
    const days = Object.keys(PLAN).filter(d => (today ? d === day : d <= day) && !received(m)[d] && doneOn(m, d));
    return days.length ? { day: days[0], id: PLAN[days[0]][m.birthdate] } : null;
  }
  // 상자를 여는 순간 저장해서, 도중에 나가셔도 스티커가 사라지지 않는다
  function give({ day, id }) { currentMember.xmasStickers = { ...received(currentMember), [day]: { id, at: new Date().toISOString() } }; saveMember(); }
  const mine = m => Object.values(received(m)).map(r => r && r.id).filter(id => STICKERS[id]);
  const waiting = () => (active() && isParent(currentMember) ? mine(currentMember).find(id => !hung[id]) || null : null);

  // ---------------- 트리에 단 스티커 (두 분이 함께 쓰는 기록) ----------------
  function clean(raw) {
    return Object.entries(raw && typeof raw === 'object' ? raw : {}).filter(([id, r]) => STICKERS[id] && r && SPOTS[r.slot]).reduce((o, [id, r]) => ({ ...o, [id]: { slot: r.slot, by: String(r.by || ''), at: String(r.at || '') } }), {});
  }
  function readLocal() { try { return clean(JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null')); } catch (e) { return {}; } }
  let hung = readLocal(), preview = null, view = null, busy = false;
  const shown = () => ({ ...(active() ? hung : {}), ...(preview || {}) });
  function keep(next) { hung = next; try { localStorage.setItem(LOCAL_KEY, JSON.stringify(hung)); } catch (e) { /* 서버 기록만 쓴다 */ } }
  function share(records) {
    try { const db = typeof initFirebase === 'function' ? initFirebase() : null; if (db) db.collection('members').doc(SHARED_DOC).set({ xmasTree: records }, { merge: true }).catch(() => { }); } catch (e) { /* 이 폰에는 남아 있고, 다음에 이어질 때 다시 보낸다 */ }
  }
  /** 두 폰의 기록을 맞춘다: 저쪽이 새것이면 받고, 이쪽이 새것이면(인터넷이 끊겼을 때 단 것) 보낸다 */
  function sync(raw) {
    if (!active()) return; const far = clean(raw), newer = (a, b) => Object.keys(a).filter(id => !b[id] || a[id].at > b[id].at), pickOut = (all, ids) => ids.reduce((o, id) => ({ ...o, [id]: all[id] }), {});
    const incoming = newer(far, hung), outgoing = newer(hung, far); if (outgoing.length) share(pickOut(hung, outgoing));
    if (incoming.length) { keep({ ...hung, ...pickOut(far, incoming) }); if (view) view.refresh(); }
  }
  function hang(id, slot, trial) {
    const record = { [id]: { slot, by: (currentMember && currentMember.birthdate) || '', at: new Date().toISOString() } };
    if (trial) { preview = { ...(preview || {}), ...record }; return; } keep({ ...hung, ...record }); share(record);
  }
  /** 자리가 겹치면(두 분이 동시에 같은 자리를 고른 경우) 나중 것을 빈자리로 옮겨 보여 준다 */
  function placed() {
    const used = new Set(), all = shown();
    return Object.keys(all).sort((a, b) => (all[a].at < all[b].at ? -1 : 1)).map(id => { let s = all[id].slot; if (used.has(s)) s = SPOTS.findIndex((_, i) => !used.has(i)); used.add(s); return { id, slot: s, by: all[id].by }; });
  }

  // ---------------- 그림 ----------------
  const pics = {};
  function pic(id) { if (!pics[id]) { const im = new Image(); im.src = src(id); pics[id] = im; } return pics[id]; }
  const loaded = id => { const im = pic(id); return im.complete && im.naturalWidth ? Promise.resolve(im) : im.decode().then(() => im).catch(() => null); };
  /** 거실 트리 그림 위에 스티커를 그린다. 좌표 기준은 트리 화분 바닥 (pet.js가 부른다) */
  function drawStickers(g, t) {
    placed().forEach(({ id, slot }, i) => {
      const im = pic(id); if (!im.complete || !im.naturalWidth) return; const [x, y] = SPOTS[slot], glow = g.createRadialGradient(0, SIZE / 2, 4, 0, SIZE / 2, SIZE * 0.72);
      g.save(); g.translate(x, y - SIZE / 2); g.rotate(calm ? 0 : Math.sin(t * 1.25 + i * 1.7) * 0.045);
      glow.addColorStop(0, 'rgba(255,238,170,.75)'); glow.addColorStop(0.6, 'rgba(255,226,130,.32)'); glow.addColorStop(1, 'rgba(255,226,130,0)'); g.fillStyle = glow; g.fillRect(-SIZE, -SIZE / 2, SIZE * 2, SIZE * 2);
      g.strokeStyle = '#FFE08A'; g.lineWidth = 1.3; g.beginPath(); g.arc(0, -1.5, 2.6, 0, Math.PI * 2); g.stroke();
      g.drawImage(im, -SIZE / 2, 0, SIZE, SIZE); g.restore();
    });
  }
  /** 스티커에 가려지는 작은 장식은 그리지 않는다. 자리를 고르실 때는 빈자리도 비워 두어 동그라미가 잘 보이게 한다 */
  const covers = (x, y) => (view && view.root.isConnected && view.choosing() ? SPOTS.map((_, slot) => ({ slot })) : placed()).some(({ slot }) => Math.hypot(SPOTS[slot][0] - x, SPOTS[slot][1] - y) < COVER);

  // ---------------- 상품: 상자에서 나온 스티커 ----------------
  /** reward.js가 상자를 열 때 부른다. trial은 관리자 미리 보기(저장하지 않음), promised는 상자 화면을 띄울 때 정해 둔 것(자정을 넘겨도 약속한 스티커를 드린다) */
  async function prize({ trial = null, today = true, promised = null } = {}) {
    const kept = promised && !received(currentMember)[promised.day] ? promised : null;
    const gift = trial ? { id: trial } : kept || due({ today }) || due(); if (!gift) return null; if (!trial) give(gift);
    const { id } = gift, im = await loaded(id), art = document.createElement('canvas'); art.width = art.height = 512; if (im) art.getContext('2d').drawImage(im, 0, 0, 512, 512);
    const node = el(`<div class="xm-pic"><img src="${src(id)}" alt="${STICKERS[id]} 스티커"></div>`);
    return {
      id, node, art, aspect: 1, tall: 0.32, centerY: 0.43, autoSec: 0, load: [src(id)], sound: window.REWARD ? REWARD.sound.grand : () => {}, party: 10,
      head: '<h2>예수님 스티커를<br>받으셨어요!</h2><p>성탄절을 맞아 드리는 선물이에요</p>', foot: `${STICKERS[id]}<small>우리 집 트리에 달 수 있어요</small>`,
      action: `<button type="button" class="rw-go gold">${icon('tree', 40)}<span>트리에 달러 가기<small>거실에 있는 우리 집 트리예요</small></span></button><div class="rw-hint">화면 아무 곳이나 눌러도 돼요</div>`,
      open: from => land(node, from), after: next => (trial || active() ? openTree({ hangId: id, trial: Boolean(trial), next }) : next()),
    };
  }
  async function land(node, from) {
    const to = node.getBoundingClientRect(); if (!from || calm || typeof node.animate !== 'function') return;
    const x = from.left + from.width / 2 - to.left - to.width / 2, y = from.top + from.height / 2 - to.top - to.height / 2;
    await node.animate([{ transform: `translate(${x}px,${y}px) scale(${from.width / to.width})` }, { transform: 'translate(0,-12px) scale(1.09) rotate(3deg)', offset: 0.62 }, { transform: 'none' }], { duration: 720, easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'backwards' }).finished.catch(() => { });
  }

  /** 이미 게임을 끝내셨는데 스티커를 못 받으신 때: 홈에서 리본 상자로 드린다. 드릴 것이 있으면 true */
  function openGiftIfDue(next = () => { }) {
    if (busy) return true; if (!due()) return false;
    busy = true; showGift(next).catch(() => { }).then(() => { busy = false; }); return true;
  }
  async function showGift(next) {
    const promised = due(), box = window.REWARD ? await REWARD.openGift({ kicker: '메리 크리스마스', title: '성탄절 선물이<br>도착했어요!', sub: '상자를 눌러 열어 보세요', id: 'xmGift' }) : null;
    if (box === false) return;                                                  // 여는 동안 다른 화면으로 가셨으면 다음에 다시 드린다
    const p = await prize({ today: false, promised }); if (!p) { if (box) box.close(next); else next(); return; }
    const root = box ? box.root : el('<div class="reward-overlay rw done"><div class="rw-veil"></div><div class="rw-prize"></div></div>'), slot = root.querySelector('.rw-prize');
    if (!box) document.body.appendChild(root);
    slot.innerHTML = `<div class="rw-ph">${p.head}</div><div class="rw-obj"></div><div class="rw-pc">${p.foot}</div><div class="rw-act">${p.action}</div>`; slot.querySelector('.rw-obj').appendChild(p.node); slot.style.cursor = 'pointer';
    if (!calm && p.node.animate) p.node.animate([{ transform: 'scale(.2) rotate(-8deg)', opacity: 0 }, { transform: 'scale(1.1) rotate(3deg)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.3,.8,.3,1)' });
    requestAnimationFrame(() => slot.classList.add('shown')); p.sound(); if (window.FX) FX.party(p.party);
    await new Promise(done => setTimeout(() => slot.addEventListener('click', done, { once: true }), TAP_GUARD_MS));
    p.after(next); if (box) box.close(); else root.remove();                     // 트리를 먼저 띄운 뒤 선물 화면을 걷는다: 두 번 누른 손가락이 뒤쪽 거실에 닿지 않게
  }

  // ---------------- 트리 크게 보기 · 스티커 달기 ----------------
  function injectStyle() {
    if (document.getElementById('xmStyle')) return; const st = document.createElement('style'); st.id = 'xmStyle';
    st.textContent = `
      .xm{position:fixed;inset:0;z-index:9000;overflow:hidden;color:#FFF;text-align:center;font-family:'Gowun Dodum',sans-serif;touch-action:manipulation;overscroll-behavior:contain;animation:xmIn .35s ease backwards;
        background:radial-gradient(ellipse 85% 46% at 50% 56%,rgba(255,206,116,.42),rgba(255,206,116,0) 72%),linear-gradient(180deg,#10203F 0%,#1B3A55 48%,#3B4F4A 74%,#6B4226 74.2%,#4A2B17 100%);}
      @keyframes xmIn{from{opacity:0;}to{opacity:1;}}
      .xm-cv{position:absolute;inset:0;width:100%;height:100%;display:block;}
      .xm-head{position:absolute;left:0;right:0;top:calc(max(2.6vh,14px) + env(safe-area-inset-top));padding:0 16px;pointer-events:none;}
      .xm-head h2{margin:0;font:400 clamp(27px,7.8vw,38px)/1.25 'Jua',sans-serif;color:#FFE9A9;text-shadow:0 2px 0 rgba(30,20,0,.5),0 5px 18px rgba(0,0,0,.6);text-wrap:balance;}
      .xm-head p{margin:6px 0 0;font-size:clamp(18px,5vw,22px);line-height:1.45;color:#FFF;text-shadow:0 2px 8px rgba(0,0,0,.8);text-wrap:balance;}
      .xm-spot{position:absolute;width:76px;height:76px;margin:-38px 0 0 -38px;padding:0;border:0;border-radius:50%;background:none;cursor:pointer;touch-action:manipulation;}
      .xm-spot::before{content:'';position:absolute;inset:9px;border-radius:50%;border:4px dashed #FFE9A0;background:rgba(255,240,180,.42);box-shadow:0 0 18px rgba(255,226,130,.95);animation:xmPulse 1.5s ease-in-out infinite;}
      .xm-seen::before{content:none;} .xm-spot:focus-visible{outline:4px solid #FFF;}
      @keyframes xmPulse{0%,100%{transform:scale(.88);}50%{transform:scale(1.06);}}
      .xm-foot{position:absolute;left:0;right:0;bottom:calc(max(2vh,12px) + env(safe-area-inset-bottom));padding:0 18px;display:flex;flex-direction:column;align-items:center;gap:10px;}
      .xm-tray{display:flex;align-items:center;justify-content:center;gap:12px;max-width:400px;padding:6px 20px 6px 10px;border-radius:26px;background:#FFFBF0;border:2px solid #F0D28C;color:#4A2C05;font:400 21px/1.3 'Jua',sans-serif;box-shadow:0 10px 26px rgba(0,0,0,.35);text-align:left;}
      .xm-tray img{width:92px;height:92px;flex:none;}
      .xm-foot .rw-go{max-width:380px;}
      .xm-later{min-height:48px;padding:8px 24px;border:0;border-radius:16px;background:rgba(10,18,40,.5);color:#FFF;font:400 18px/1.3 'Jua',sans-serif;cursor:pointer;}
      .xm-fly{position:absolute;pointer-events:none;z-index:3;}
      .xm-pic{width:min(74vw,42vh,330px);aspect-ratio:1;} .xm-pic img{width:100%;height:100%;display:block;}
      .xm-big{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;background:rgba(8,16,36,.82);cursor:pointer;font:400 25px/1.35 'Jua',sans-serif;animation:xmIn .25s ease backwards;} .xm-big small{display:block;font:400 18px/1.4 'Gowun Dodum',sans-serif;color:#FFE9B0;}
      .xm-lib{margin-bottom:14px;text-align:center;} .xm-lib-h{display:flex;align-items:center;justify-content:center;gap:8px;font:400 21px/1.3 'Jua',sans-serif;color:#8A3A12;} .xm-lib-row{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:10px;}
      .xm-lib-row button{width:150px;padding:8px 6px 10px;border:0;border-radius:18px;background:#EAF5EE;color:#3B2A1C;font:400 17px/1.3 'Jua',sans-serif;cursor:pointer;word-break:keep-all;} .xm-lib-row img{display:block;width:118px;height:118px;margin:0 auto 4px;}
      @media (max-height:700px){.xm-tray{font-size:19px;}.xm-tray img{width:70px;height:70px;}}
      @media (prefers-reduced-motion:reduce){.xm,.xm-big,.xm-spot::before{animation:none;}}`;
    document.head.appendChild(st);
  }
  const stickerLine = n => (n ? `예수님 스티커 ${n}장이 달려 있어요` : '트리가 반짝반짝 빛나요');

  /** @param {{ hangId?: string|null, trial?: boolean, next?: Function }} o hangId가 있으면 자리를 눌러 단다 */
  function openTree({ hangId = null, trial = false, next = () => { } } = {}) {
    if (!hangId && due()) { openGiftIfDue(); return; }                             // 게임은 끝내셨는데 아직 못 받으셨으면 선물부터
    if (view && view.root.isConnected) return; injectStyle(); const id = hangId || waiting(), root = el('<div class="xm" role="dialog" aria-modal="true" aria-label="우리 집 트리"><canvas class="xm-cv"></canvas><div class="xm-head"></div><div class="xm-spots"></div><div class="xm-foot"></div></div>');
    const q = s => root.querySelector(s), cv = q('.xm-cv'), g = cv.getContext('2d'), place = { x: 0, y: 0, k: 1 }; let raf = 0, last = 0, mode = id ? 'hang' : 'look';
    const openedAt = performance.now(), early = () => performance.now() - openedAt < TAP_GUARD_MS;   // 앞 화면에서 두 번 누른 손가락이 자리를 대신 고르지 않게
    ['touchstart', 'mousedown'].forEach(ev => root.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
    const flakes = Array.from({ length: 34 }, (_, i) => ({ x: (i * 0.618) % 1, y: (i * 0.377) % 1, r: 1.2 + (i % 5) * 0.55, v: 0.014 + (i % 7) * 0.003, a: i * 1.3 }));
    const layout = keep => {                                                       // keep === true: 트리는 그 자리에 두고 동그라미만 다시 놓는다
      const W = innerWidth, H = innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (keep !== true) { const top = q('.xm-head').getBoundingClientRect().bottom + 14, bottom = q('.xm-foot').getBoundingClientRect().top - 12; place.k = Math.min((W - 14) / 168, (bottom - top) / 206, 3.4); place.x = W / 2; place.y = top + (bottom - top) / 2 + 93 * place.k; }
      root.querySelectorAll('.xm-spot').forEach(b => { const s = SPOTS[b.dataset.slot]; b.style.left = `${place.x + s[0] * place.k}px`; b.style.top = `${place.y + s[1] * place.k}px`; });
    };
    const draw = ms => {
      raf = 0; if (!root.isConnected) return; raf = requestAnimationFrame(draw); if (ms - last < 32) return; last = ms; const t = ms / 1000, W = innerWidth, H = innerHeight;
      g.clearRect(0, 0, W, H); if (!calm) flakes.forEach(f => { const y = ((f.y + t * f.v) % 1) * H * 0.74; g.globalAlpha = 0.55 * Math.min(1, (H * 0.74 - y) / 60); g.fillStyle = '#FFF'; g.beginPath(); g.arc(f.x * W + Math.sin(t * 0.7 + f.a) * 9, y, f.r, 0, 7); g.fill(); }); g.globalAlpha = 1;
      g.save(); g.translate(place.x, place.y); g.scale(place.k, place.k); if (window.PET && PET.drawTree) PET.drawTree(g, 0, 0, calm ? 0.8 : t, true); g.restore();
    };
    const close = after => { if (root.dataset.leaving) return; root.dataset.leaving = '1'; smoothRemove(root, () => { cancelAnimationFrame(raf); window.removeEventListener('resize', layout); view = null; preview = null; if (window.PET && PET.refreshTree) PET.refreshTree(); if (after) after(); }, 230); };
    const button = () => { const ice = window.REWARD && REWARD.isGlassReadyToBreak() && next === REWARD.goGlass; return `<button type="button" class="rw-go ${ice ? 'ice' : 'gold'}" id="xmDone">${ice ? icon('ice', 40) : ''}<span>${ice ? '얼음 깨러 가기<small>깨면 뉴스·라디오·유튜브가 열려요</small>' : '확인'}</span></button>`; };
    const lookMode = (title, sub, keep) => { mode = 'look'; q('.xm-head').innerHTML = `<h2>${title}</h2><p>${sub}</p>`; q('.xm-foot').innerHTML = button(); q('.xm-spots').innerHTML = placed().map(p => `<button type="button" class="xm-spot xm-seen" data-slot="${p.slot}" data-id="${p.id}" data-by="${p.by}" aria-label="${STICKERS[p.id]} 크게 보기"></button>`).join(''); q('#xmDone').addEventListener('click', () => { if (!early()) close(next); }); layout(keep); };
    const hangMode = () => {
      const used = new Set(placed().map(p => p.slot)); q('.xm-head').innerHTML = '<h2>어디에 달까요?</h2><p>트리에서 마음에 드는<br>동그라미를 눌러 주세요</p>';
      q('.xm-foot').innerHTML = `<div class="xm-tray"><img src="${src(id)}" alt=""><span>${STICKERS[id]}</span></div><button type="button" class="xm-later">나중에 달기</button>`;
      q('.xm-spots').innerHTML = SPOTS.map((s, i) => (used.has(i) ? '' : `<button type="button" class="xm-spot" data-slot="${i}" aria-label="${s[2]} 자리에 달기"></button>`)).join(''); q('.xm-later').addEventListener('click', () => { if (!early()) close(next); }); layout();
    };
    const putOn = async slot => {
      mode = 'flying'; const from = q('.xm-tray img').getBoundingClientRect(), side = SIZE * place.k, x = place.x + SPOTS[slot][0] * place.k, y = place.y + SPOTS[slot][1] * place.k, fly = el(`<img class="xm-fly" alt="" src="${src(id)}" style="width:${side}px;height:${side}px;left:${x - side / 2}px;top:${y - side / 2}px;">`);
      if (typeof beep === 'function') beep(660, 0.12); q('.xm-spots').innerHTML = ''; q('.xm-foot').style.visibility = 'hidden'; root.appendChild(fly); const dx = from.left + from.width / 2 - x, dy = from.top + from.height / 2 - y;
      if (!calm && fly.animate) await fly.animate([{ transform: `translate(${dx}px,${dy}px) scale(${from.width / side})` }, { transform: `translate(${dx * 0.45}px,${dy * 0.5 - 30}px) scale(1.35) rotate(7deg)`, offset: 0.5 }, { transform: 'scale(1.14)', offset: 0.88 }, { transform: 'none' }], { duration: 950, easing: 'cubic-bezier(.35,.1,.3,1)', fill: 'backwards' }).finished.catch(() => { });
      hang(id, slot, trial); if (!root.isConnected) return; fly.remove(); q('.xm-foot').style.visibility = ''; lookMode('트리에 예쁘게 달았어요!', '메리 크리스마스!', true);
      if (window.REWARD) REWARD.sound.soft(); if (window.FX) { FX.play('ornament', { left: x - side / 2, top: y - side / 2, width: side, height: side }, { color: '#FFD66B' }); FX.party(5); }
    };
    root.addEventListener('click', e => {
      const b = e.target.closest('.xm-spot'); if (!b || early()) return; if (mode === 'hang') { putOn(Number(b.dataset.slot)); return; } if (mode !== 'look') return;
      const big = el(`<div class="xm-big"><img class="xm-pic" src="${src(b.dataset.id)}" alt=""><div>${STICKERS[b.dataset.id]}${WHO[b.dataset.by] ? `<small>${WHO[b.dataset.by]}가 달았어요</small>` : ''}</div><small>화면을 누르면 닫혀요</small></div>`); big.addEventListener('click', ev => { ev.stopPropagation(); big.remove(); }); root.appendChild(big);
    });
    document.body.appendChild(root); view = { root, choosing: () => mode !== 'look', refresh: () => { if (mode === 'look') lookMode(q('.xm-head h2').textContent, stickerLine(placed().length), true); else if (mode === 'hang') hangMode(); } };
    if (id) hangMode(); else lookMode('우리 집 트리', note()); window.addEventListener('resize', layout); raf = requestAnimationFrame(draw); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (root.isConnected) layout(); });
  }

  // ---------------- 거실 트리 칸 · 라이브러리 · 관리자 ----------------
  const todayLeft = () => active() && isParent(currentMember) && !received(currentMember)[ymd(now())];
  const note = () => (todayLeft() ? '오늘 게임을 끝내면<br>예수님 스티커가 나와요' : stickerLine(placed().length));
  /** 홈의 트리 칸에 쓸 말. 이틀이 아니면 null (pet.js가 원래 말을 쓴다). 칸이 좁아 360폭에서도 낱말 하나만 남지 않는 길이로 쓴다 */
  function barText() {
    if (!active()) return null; if (due()) return { title: '성탄절 선물', sub: '상자가 왔어요', button: '선물 받기', ready: true };
    if (waiting()) return { title: '예수님 스티커', sub: '아직 안 달았어요', button: '스티커 달기', ready: true };
    const n = placed().length, sub = todayLeft() ? '게임을 끝내면<br>스티커가 나와요' : n ? `스티커 ${n}장이<br>달려 있어요` : '메리 크리스마스!';
    return { title: n ? '메리 크리스마스!' : '트리 완성!', sub, button: '트리 보기', ready: false };
  }
  /** 라이브러리에 놓을 칸: 트리가 사라진 뒤에도 받은 스티커를 볼 수 있게 */
  function libraryPanel() {
    const list = mine(currentMember); if (!list.length) return null; injectStyle();
    const p = el(`<div class="panel xm-lib"><div class="xm-lib-h">${icon('star', 24)}<span>성탄절에 받은 스티커</span></div><div class="xm-lib-row">${list.map(id => `<button type="button" data-id="${id}"><img src="${src(id)}" alt="">${STICKERS[id]}</button>`).join('')}</div></div>`);
    p.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const big = el(`<div class="xm-big" style="position:fixed;z-index:9000;color:#FFF;text-align:center;"><img class="xm-pic" src="${src(b.dataset.id)}" alt=""><div>${STICKERS[b.dataset.id]}</div><small>화면을 누르면 닫혀요</small></div>`); big.addEventListener('click', () => big.remove()); document.body.appendChild(big); });
    return p;
  }
  /** 관리자 미리 보기: 저장하지 않고 상자 고르기부터 트리에 달기까지 그대로 보여 준다 */
  function tryOut(who, day = active() ? ymd(now()) : '2026-12-24') { injectStyle(); REWARD.openChests({ force: 'sticker', sticker: PLAN[day][who] }); }

  if (active()) { injectStyle(); Object.keys(STICKERS).forEach(pic); }
  window.XMAS = { active, due, prize, openGiftIfDue, openTree, sync, drawStickers, covers, barText, libraryPanel, tryOut, waiting, STICKERS, PLAN, SPOTS };
})();
