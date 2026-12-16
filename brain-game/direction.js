// ==========================================================
// 🏪 편의점 가기 (1인칭 방향 연습)
// 내가 길 한가운데 서서 앞을 보고 있다. 안내문을 읽고 방향 화살표를 눌러 편의점까지 걸어간다.
//  - 1~2단계: 시간 제한 없이 천천히 (앞·뒤·왼쪽·오른쪽, 그리고 "반대편")
//  - 3단계부터: 한 번 누를 때마다 제한 시간이 있고 점점 짧아진다 (8초 → 6초 → 5초 → 3초)
//  - 4~5단계: "왼쪽으로 1번, 뒤로 2번"처럼 여러 번 눌러야 한다
//  - 6단계: 길가에 보이는 편의점 간판을 보고 "편의점 쪽 / 반대쪽"으로 간다
// 연속으로 맞혀야 통과하고, 틀리면 아주 상냥하고 자세하게 왜 틀렸는지 알려 준다.
// 오늘의 코스에서는 엄마 계정만 격일로 '순서 익히기' 자리에 나온다.
// ==========================================================
(function () {
  const MAX_LV = 7, LOG_CAP = 200;
  const STREAK_GOAL = 4, MAX_Q = 12;
  const TIMER_SEC = [0, 0, 0, 7, 7, 5, 5, 3]; // 단계별 한 번 누를 때 제한 시간(초), 0 = 없음 (3단계 7초 → 5단계 5초 → 7단계 3초)
  const RETRY_BONUS = 1.5;                    // 시간이 끝난 뒤 같은 문제를 다시 풀 때는 시간을 더 준다
  const MOM = '691105';

  const NAME = { up: '앞', down: '뒤', left: '왼쪽', right: '오른쪽' };
  const GO = { up: '앞으로', down: '뒤로', left: '왼쪽으로', right: '오른쪽으로' };
  const ARROW = { up: '⬆️', down: '⬇️', left: '⬅️', right: '➡️' };
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const DIRS = ['up', 'down', 'left', 'right'];
  const SIDE_NAME = { left: '왼쪽', right: '오른쪽', up: '정면(앞쪽)' };

  const rnd = n => Math.floor(Math.random() * n);
  const pickOne = a => a[rnd(a.length)];
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // 받침이 있으면 '을', 없으면 '를'
  const eulReul = w => { const c = String(w).charCodeAt(String(w).length - 1) - 0xAC00; return w + (c >= 0 && c <= 11171 && c % 28 ? '을' : '를'); };

  function level() {
    const v = currentMember && currentMember.dirLevel;
    return Math.min(MAX_LV, Math.max(1, Number.isFinite(v) ? v : 1));
  }

  // ---------------- 오늘의 코스: 엄마 계정만 격일로 '순서 익히기' 자리에 나온다 ----------------
  function stageMetaForToday() {
    const m = typeof currentMember !== 'undefined' ? currentMember : null;
    if (!m || m.birthdate !== MOM) return null;
    // 어제 배운 순서를 오늘 가르쳐야 하면 그날은 순서 익히기(가르치기)를 이어서 한다
    if (window.TRAIN && typeof TRAIN.hasPendingTeach === 'function' && TRAIN.hasPendingTeach(m)) return null;
    const today = todayKey();
    if (m.dirSlotDay !== today) {
      m.dirSlotDay = today;
      m.dirSlotOn = !m.dirSlotOn;
      if (typeof saveMember === 'function') saveMember();
    }
    if (!m.dirSlotOn) return null;
    return { type: 'direction', label: '🏪 편의점 가기', domain: 'reason', guide: '길 위에 서서 안내문을 읽고, 알맞은 방향 화살표를 눌러 편의점까지 걸어가요' };
  }

  // ---------------- 문제 만들기 ----------------
  function segText(seg, explicit) {
    const n = (seg.n > 1 || explicit) ? ` ${seg.n}번` : '';
    if (seg.kind === 'opposite') return `${NAME[seg.base]}의 반대편으로${n}`;
    if (seg.kind === 'landmark') return `${seg.near ? '편의점이 있는 쪽으로' : '편의점 반대쪽으로'}${n}`;
    return `${GO[seg.base]}${n}`;
  }
  function segDir(seg) {
    if (seg.kind === 'opposite') return OPP[seg.base];
    if (seg.kind === 'landmark') return seg.near ? seg.side : OPP[seg.side];
    return seg.base;
  }
  function buildQuestion(segs, storeSide) {
    const steps = [];
    segs.forEach(seg => { for (let i = 0; i < seg.n; i++) steps.push({ dir: segDir(seg), seg, k: i + 1 }); });
    const multi = segs.length > 1;
    const text = segs.map(s => segText(s, multi)).join(', 그다음 ') + ' 가세요';
    return { segs, steps, text, storeSide: storeSide || 'up', kind: segs[0].kind };
  }
  const basic = (b, n = 1) => ({ kind: 'basic', base: b, n });
  const opposite = (b, n = 1) => ({ kind: 'opposite', base: b, n });

  let lastText = '';
  function makeQuestion(L) {
    let q, tries = 0;
    do { q = makeQuestionOnce(L); tries++; } while (q.text === lastText && tries < 6);
    lastText = q.text;
    return q;
  }
  function makeQuestionOnce(L) {
    const d = () => pickOne(DIRS);
    if (L <= 1) return buildQuestion([basic(d())]);
    if (L === 2) return Math.random() < 0.75 ? buildQuestion([opposite(d())]) : buildQuestion([basic(d())]);
    if (L === 3) {
      const r = Math.random();
      if (r < 0.2) return buildQuestion([basic(d())]);
      if (r < 0.8) return buildQuestion([opposite(d())]);
      // 반대편의 반대편
      const b = d();
      const q = buildQuestion([{ kind: 'opposite2', base: b, n: 1 }]);
      q.steps[0].dir = b; q.text = `${NAME[b]}의 반대편의 반대편으로 가세요`; q.kind = 'opposite2';
      return q;
    }
    if (L === 4) {
      const segs = [basic(d(), 1 + rnd(2)), basic(d(), 1 + rnd(2))];
      if (segs[1].base === segs[0].base) segs[1].base = OPP[segs[0].base];
      return buildQuestion(segs);
    }
    if (L === 5) {
      const a = d(); let b = d(); if (b === a) b = OPP[a];
      const segs = Math.random() < 0.5 ? [opposite(a, 1 + rnd(2)), basic(b, 1)] : [basic(a, 1), opposite(b, 1 + rnd(2))];
      return buildQuestion(segs);
    }
    const side = Math.random() < 0.5 ? 'left' : 'right';
    const landmark = n => ({ kind: 'landmark', side, near: Math.random() < 0.5, n });
    if (L === 6) {
      const segs = Math.random() < 0.5 ? [landmark(1)] : [landmark(1 + rnd(2)), basic(pickOne(['up', 'down']), 1)];
      return buildQuestion(segs, side);
    }
    // 7단계: 모두 섞어서 3초
    const pool = [
      () => buildQuestion([opposite(d(), 1 + rnd(2)), basic(d(), 1)]),
      () => buildQuestion([basic(d(), 1 + rnd(2)), opposite(d(), 1)]),
      () => buildQuestion([landmark(1), opposite(d(), 1)], side),
      () => buildQuestion([landmark(1), basic(d(), 1)], side),
    ];
    return pickOne(pool)();
  }

  // ---------------- 틀렸을 때 상냥하고 자세한 설명 ----------------
  const HINT = {
    left: '왼쪽은 화면 왼쪽의 <b style="color:#2563EB">파란색</b> 화살표예요. 내 몸에서 왼팔이 있는 쪽이에요.',
    right: '오른쪽은 화면 오른쪽의 <b style="color:#EA580C">주황색</b> 화살표예요. 내 몸에서 오른팔이 있는 쪽이에요. (보통 젓가락 드는 손 쪽이에요)',
    up: '앞은 지금 내가 <b>바라보고 있는 쪽</b>, 눈앞이에요. 화면에서는 위쪽 화살표예요.',
    down: '뒤는 <b>내 등 뒤쪽</b>이에요. 몸은 그대로 앞을 보고 한 걸음 뒤로 물러나는 거예요. 화면에서는 아래쪽 화살표예요.',
  };
  function explainHtml(q, idx, pressed, reason) {
    const step = q.steps[idx], seg = step.seg, exp = step.dir;
    const open = pickOne(['아이고, 괜찮아요! 틀려도 돼요. 같이 천천히 알아볼까요? 😊', '조금 헷갈리셨죠? 누구나 그래요. 천천히 같이 봐요 😊', '괜찮아요, 괜찮아요! 연습하는 거니까 틀려도 하나도 이상하지 않아요 🌷']);
    const lines = [];
    if (q.steps.length > 1) {
      lines.push(`이 문제는 <b>${q.steps.length}번</b> 눌러야 하는 문제였어요. 지금은 <b>${idx + 1}번째</b> 차례였어요. 하나씩 차근차근 해요.`);
    }
    lines.push(`안내문은 <b>"${esc(segText(seg).replace(/\s*\d+번/, ''))}"</b>${seg.n > 1 ? ` (${seg.n}번)` : ''}이었어요.`);
    if (seg.kind === 'opposite') {
      lines.push(`"<b>${NAME[seg.base]}</b>의 <b>반대편</b>"은 ${NAME[seg.base]}의 <b>정반대 쪽</b>이에요.`);
      lines.push(`서로 반대편인 짝은 이래요: <b>왼쪽 ↔ 오른쪽</b>, <b>앞 ↔ 뒤</b>.`);
      lines.push(`그래서 ${NAME[seg.base]}의 반대편은 바로 <b>${NAME[exp]}</b>이에요. ${ARROW[exp]}`);
    } else if (seg.kind === 'opposite2') {
      lines.push(`"반대편의 반대편"은 <b>두 번 뒤집는 거예요.</b> 한 번 뒤집으면 ${NAME[OPP[seg.base]]}이 되고, 한 번 더 뒤집으면 다시 <b>${NAME[exp]}</b>으로 돌아와요. ${ARROW[exp]}`);
    } else if (seg.kind === 'landmark') {
      lines.push(`화면에서 초록색 <b>편의점 간판</b>이 <b>${SIDE_NAME[seg.side]}</b>에 보이지요?`);
      lines.push(seg.near
        ? `"편의점이 있는 쪽"은 간판이 보이는 쪽이니까 <b>${NAME[exp]}</b>이에요. ${ARROW[exp]}`
        : `"편의점 반대쪽"은 간판이 없는 쪽이니까 <b>${NAME[exp]}</b>이에요. ${ARROW[exp]}`);
    } else {
      lines.push(`"${GO[exp]} 가세요"는 <b>${NAME[exp]}</b> 화살표를 누르라는 말이에요. ${ARROW[exp]}`);
    }
    lines.push(HINT[exp]);
    if (reason === 'timeout') {
      lines.push('⏰ 시간이 다 되었어요. 하지만 괜찮아요! 천천히 읽고 눌러도 돼요. 급하지 않아요.');
    } else if (pressed === OPP[exp]) {
      lines.push(`방금은 <b>${eulReul(NAME[pressed])}</b> 누르셨어요. 정반대 쪽을 누르신 거예요. 반대 방향은 누구나 제일 많이 헷갈려요. 정말 괜찮아요!`);
    } else if (pressed) {
      lines.push(`방금은 <b>${eulReul(NAME[pressed])}</b> 누르셨어요. 정답은 <b>${NAME[exp]}</b>이었어요.`);
    }
    return `<div class="dr-ex-open">${open}</div>${lines.map(l => `<div class="dr-ex-line">${l}</div>`).join('')}<div class="dr-ex-close">이제 다음 문제는 꼭 할 수 있어요! 💪</div>`;
  }

  // ---------------- 1인칭 길 그리기 (가짜 3D) ----------------
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const lerp = (a, b, t) => a + (b - a) * t;
  function drawScene(cv, storeSide, seed) {
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, R = mulberry(seed || 7);
    const vx = W / 2, vy = H * 0.44;
    const wallFarX = 28, wallNearTop = -26, wallFarTop = vy - 36, wallNearBot = H * 0.8, wallFarBot = vy + 6;
    // 하늘
    let g = ctx.createLinearGradient(0, 0, 0, vy); g.addColorStop(0, '#7DB9FF'); g.addColorStop(1, '#E6F3FF');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, vy + 2);
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    [[W * .18, 34, 26], [W * .74, 24, 20], [W * .5, 50, 18]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.arc(x + r * .9, y + 4, r * .8, 0, 7); ctx.arc(x - r * .9, y + 5, r * .7, 0, 7); ctx.fill(); });
    // 땅
    g = ctx.createLinearGradient(0, vy, 0, H); g.addColorStop(0, '#9CA3AF'); g.addColorStop(1, '#6B7280');
    ctx.fillStyle = g; ctx.fillRect(0, vy, W, H - vy);
    // 인도
    ctx.fillStyle = '#D6CDBB';
    ctx.beginPath(); ctx.moveTo(0, wallNearBot); ctx.lineTo(vx - wallFarX, wallFarBot); ctx.lineTo(vx - 8, vy); ctx.lineTo(-50, H); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W, wallNearBot); ctx.lineTo(vx + wallFarX, wallFarBot); ctx.lineTo(vx + 8, vy); ctx.lineTo(W + 50, H); ctx.fill();
    // 도로 중앙선
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 6; i++) {
      const t0 = Math.pow(i / 6, 1.8), t1 = Math.pow((i + .5) / 6, 1.8);
      const y0 = lerp(vy, H, t0), y1 = lerp(vy, H, t1), w0 = lerp(1, 7, t0), w1 = lerp(1, 7, t1);
      ctx.beginPath(); ctx.moveTo(vx - w0 / 2, y0); ctx.lineTo(vx + w0 / 2, y0); ctx.lineTo(vx + w1 / 2, y1); ctx.lineTo(vx - w1 / 2, y1); ctx.fill();
    }
    // 저 멀리 건물들
    const farCols = ['#E9D5FF', '#FDE68A', '#BAE6FD', '#FBCFE8'];
    for (let i = 0; i < 4; i++) { ctx.fillStyle = farCols[i]; const h = 14 + R() * 22; ctx.fillRect(vx - 38 + i * 19, vy + 6 - h, 17, h); }
    // 정면 편의점
    if (storeSide === 'up') {
      ctx.fillStyle = '#F8FAFC'; ctx.fillRect(vx - 34, vy - 26, 68, 32);
      ctx.fillStyle = '#16A34A'; ctx.fillRect(vx - 34, vy - 32, 68, 11);
      ctx.fillStyle = '#fff'; ctx.font = '900 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('편의점', vx, vy - 26);
      ctx.fillStyle = '#BFE3FF'; ctx.fillRect(vx - 28, vy - 17, 26, 17); ctx.fillRect(vx + 4, vy - 17, 24, 17);
      ctx.fillStyle = '#FDE047'; ctx.fillRect(vx - 2, vy - 15, 4, 15);
    }
    const wallCols = ['#F6D8AE', '#C9D5FF', '#F9C9E0', '#BDEFCB', '#FCE49A'];
    function wall(side) {
      const sgn = side === 'left' ? -1 : 1, nearX = side === 'left' ? 0 : W, farX = vx + sgn * wallFarX;
      const topAt = tt => lerp(wallNearTop, wallFarTop, tt), botAt = tt => lerp(wallNearBot, wallFarBot, tt);
      const xAt = tt => lerp(nearX, farX, tt), ease = t => 1 - Math.pow(1 - t, 1.7);
      const col = wallCols[Math.floor(R() * wallCols.length)];
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(nearX, topAt(0)); ctx.lineTo(farX, topAt(1)); ctx.lineTo(farX, botAt(1)); ctx.lineTo(nearX, botAt(0)); ctx.fill();
      g = ctx.createLinearGradient(nearX, 0, farX, 0); g.addColorStop(0, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(nearX, topAt(0)); ctx.lineTo(farX, topAt(1)); ctx.lineTo(farX, botAt(1)); ctx.lineTo(nearX, botAt(0)); ctx.fill();
      const quad = (t0, t1, f0, f1, fill) => {
        const a = ease(t0), b = ease(t1), x0 = xAt(a), x1 = xAt(b);
        const y = (tt, f) => topAt(tt) + (botAt(tt) - topAt(tt)) * f;
        ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(x0, y(a, f0)); ctx.lineTo(x1, y(b, f0)); ctx.lineTo(x1, y(b, f1)); ctx.lineTo(x0, y(a, f1)); ctx.fill();
        return { x0, x1, ya0: y(a, f0), yb0: y(b, f0), yb1: y(b, f1), ya1: y(a, f1) };
      };
      if (storeSide === side) {
        quad(0.22, 0.86, 0.50, 0.96, '#FFF7C2');             // 환한 유리 진열창
        quad(0.22, 0.86, 0.50, 0.58, 'rgba(0,0,0,.08)');
        quad(0.34, 0.50, 0.62, 0.96, 'rgba(147,197,253,.75)'); // 문
        const s = quad(0.16, 0.92, 0.16, 0.46, '#16A34A');   // 간판
        ctx.save();
        const w = s.x1 - s.x0, hh = s.ya1 - s.ya0, slope = (s.yb0 - s.ya0) / (s.x1 - s.x0);
        ctx.translate(s.x0, s.ya0); ctx.transform(1, slope, 0, 1, 0, 0);
        const F = hh * 0.62; ctx.font = `900 ${F}px sans-serif`; const tw = ctx.measureText('편의점').width;
        ctx.scale(Math.min(1, w * 0.9 / tw), 1); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('편의점', (w / Math.min(1, w * 0.9 / tw)) / 2, hh / 2);
        ctx.restore();
      } else {
        for (let i = 0; i < 5; i++) {
          const t0 = i / 5 + 0.05;
          quad(t0, t0 + 0.11, 0.18, 0.42, '#9FD3FF'); quad(t0, t0 + 0.11, 0.56, 0.80, '#9FD3FF');
        }
      }
    }
    wall('left'); wall('right');
  }

  // ---------------- 화면 ----------------
  function injectStyle() {
    if (document.getElementById('dirStyle')) return;
    const st = document.createElement('style'); st.id = 'dirStyle';
    st.textContent = `
      .dr-panel{padding:10px!important;overflow:hidden;}
      .dr-hud{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;}
      .dr-badge{background:#E0F2FE;color:#075985;font-family:'Jua';font-size:15px;padding:5px 12px;border-radius:999px;}
      .dr-streak{font-family:'Jua';font-size:16px;color:#B45309;background:#FEF3C7;padding:5px 12px;border-radius:999px;}
      .dr-voice{border:0;border-radius:999px;background:#F1F5F9;font-size:15px;padding:6px 11px;cursor:pointer;font-family:'Jua';color:#334155;}
      .dr-view{position:relative;width:100%;aspect-ratio:360/250;border-radius:18px;overflow:hidden;background:#BFE3FF;box-shadow:0 6px 18px rgba(15,23,42,.18);}
      .dr-cv{position:absolute;inset:0;width:100%;height:100%;display:block;transform-origin:50% 44%;will-change:transform,opacity;}
      .dr-edge{position:absolute;top:0;bottom:0;width:22%;pointer-events:none;display:flex;align-items:center;font-family:'Jua';font-size:20px;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.45);transition:opacity .3s ease;}
      .dr-edge.l{left:0;background:linear-gradient(90deg,rgba(37,99,235,.62),rgba(37,99,235,0));padding-left:10px;}
      .dr-edge.r{right:0;justify-content:flex-end;background:linear-gradient(270deg,rgba(234,88,12,.62),rgba(234,88,12,0));padding-right:10px;}
      .dr-edge.off{opacity:.0;}
      .dr-foot{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);font-size:22px;opacity:0;pointer-events:none;}
      .dr-ov{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:84px;pointer-events:none;opacity:0;}
      .dr-ov.show{animation:drPop .9s ease both;}
      @keyframes drPop{0%{opacity:0;transform:scale(.6);}25%{opacity:1;transform:scale(1.1);}100%{opacity:0;transform:scale(1);}}
      .dr-text{margin-top:10px;background:#FFFBEB;border:3px solid #F59E0B;border-radius:18px;padding:14px 14px;font-size:25px;line-height:1.45;font-weight:800;color:#191F28;text-align:center;word-break:keep-all;}
      .dr-text small{display:block;font-size:15px;color:#92400E;font-weight:700;margin-bottom:4px;}
      .dr-dots{display:flex;justify-content:center;gap:8px;margin:10px 0 2px;min-height:20px;}
      .dr-dot{width:18px;height:18px;border-radius:50%;background:#E2E8F0;border:2px solid #CBD5E1;transition:background-color .25s ease,transform .25s ease;}
      .dr-dot.done{background:#22C55E;border-color:#16A34A;transform:scale(1.15);}
      .dr-timer{height:9px;border-radius:999px;background:#E2E8F0;overflow:hidden;margin:8px 4px 0;}
      .dr-timer i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#22C55E,#F59E0B,#EF4444);transform-origin:left center;}
      .dr-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:12px auto 4px;max-width:340px;}
      .dr-k{height:84px;border:0;border-radius:20px;font-size:40px;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.22);transition:transform .12s ease,box-shadow .12s ease;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;gap:2px;font-family:'Jua';}
      .dr-k small{font-size:15px;font-family:'Jua';}
      .dr-k:active{transform:translateY(4px);box-shadow:0 2px 0 rgba(0,0,0,.22);}
      .dr-k.up{background:#16A34A;grid-column:2;grid-row:1;} .dr-k.left{background:#2563EB;grid-column:1;grid-row:2;}
      .dr-k.right{background:#EA580C;grid-column:3;grid-row:2;} .dr-k.down{background:#7C3AED;grid-column:2;grid-row:3;}
      .dr-mid{grid-column:2;grid-row:2;display:flex;align-items:center;justify-content:center;font-size:34px;}
      .dr-k:disabled{opacity:.55;}
      .dr-ex{margin-top:12px;background:#FFF1F2;border:3px solid #FDA4AF;border-radius:18px;padding:14px;text-align:left;animation:drPop2 .35s ease both;}
      @keyframes drPop2{from{opacity:0;transform:translateY(10px);}to{opacity:1;transform:none;}}
      .dr-ex-open{font-family:'Jua';font-size:19px;color:#9F1239;margin-bottom:8px;}
      .dr-ex-line{font-size:18px;line-height:1.55;color:#191F28;margin:6px 0;word-break:keep-all;}
      .dr-ex-close{font-family:'Jua';font-size:18px;color:#166534;margin-top:10px;}
      .dr-intro{margin-top:10px;background:#F0F9FF;border:3px solid #7DD3FC;border-radius:18px;padding:16px;text-align:left;font-size:19px;line-height:1.6;color:#0C4A6E;}
      .dr-intro b.l{color:#2563EB}.dr-intro b.r{color:#EA580C}
    `;
    document.head.appendChild(st);
  }

  function speak(text) {
    try {
      if (localStorage.getItem('dirVoice') !== '1' || !('speechSynthesis' in window)) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.85; speechSynthesis.speak(u);
    } catch (e) { /* 음성이 없는 기기 */ }
  }

  function play({ onDone, lv } = {}) {
    injectStyle(); clear();
    const L = lv || level();
    const startedAt = Date.now();
    let streak = 0, asked = 0, wrong = 0, timeouts = 0, q = null, stepIdx = 0, locked = true, timerId = null, gentleNext = false, finished = false, retried = false, sceneSeed = 3;
    const mistakes = {};
    const bump = k => { mistakes[k] = (mistakes[k] || 0) + 1; };
    const bar = typeof stageBar === 'function' && typeof session !== 'undefined' && session ? stageBar() : '';
    const hideEdgeLabels = L >= 6;

    const v = el(`
      <div class="fade">${bar}
        <div class="panel dr-panel">
          <div class="dr-hud">
            <span class="dr-badge">🏪 편의점 가기 · ${L}단계</span>
            <span class="dr-streak" id="drStreak">⭐ 0 / ${STREAK_GOAL}</span>
            <button type="button" class="dr-voice" id="drVoice"></button>
          </div>
          <div class="dr-view" id="drView">
            <canvas class="dr-cv" id="drCv" width="360" height="250"></canvas>
            <div class="dr-edge l${hideEdgeLabels ? ' off' : ''}">왼쪽</div><div class="dr-edge r${hideEdgeLabels ? ' off' : ''}">오른쪽</div>
            <div class="dr-foot" id="drFoot">👣</div>
            <div class="dr-ov" id="drOv"></div>
          </div>
          <div id="drBody"></div>
        </div>
      </div>`);
    app.appendChild(v);
    const cv = v.querySelector('#drCv'), body = v.querySelector('#drBody'), streakEl = v.querySelector('#drStreak');
    const ovEl = v.querySelector('#drOv'), footEl = v.querySelector('#drFoot'), voiceBtn = v.querySelector('#drVoice');
    const syncVoice = () => { voiceBtn.textContent = localStorage.getItem('dirVoice') === '1' ? '🔊 읽어주기 켬' : '🔇 읽어주기 끔'; };
    syncVoice();
    voiceBtn.addEventListener('click', () => { try { localStorage.setItem('dirVoice', localStorage.getItem('dirVoice') === '1' ? '0' : '1'); } catch (e) { } syncVoice(); if (q && !locked) speak(q.text); });

    const clearTimer = () => { if (timerId) { clearInterval(timerId); timerId = null; } };
    const keyHandler = e => {
      if (!v.isConnected) { document.removeEventListener('keydown', keyHandler); return; }
      const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
      if (map[e.key] && body.querySelector('.dr-pad')) { e.preventDefault(); onPress(map[e.key]); }
    };
    document.addEventListener('keydown', keyHandler);

    function setStreak() { streakEl.textContent = `⭐ ${streak} / ${STREAK_GOAL}`; }

    function showIntro() {
      body.innerHTML = `
        <div class="dr-intro">
          <b>🏪 편의점 가기</b><br>
          내가 길 위에 서서 앞을 보고 있어요. 😊<br>
          안내문을 읽고 아래 <b>화살표</b>를 눌러 주세요.<br>
          <b class="l">파란색은 왼쪽</b>, <b class="r">주황색은 오른쪽</b>이에요.<br>
          ${STREAK_GOAL}번 <b>연속</b>으로 맞히면 통과예요. 틀려도 괜찮아요, 제가 쉽게 알려 드릴게요!
        </div>
        <button class="btn btn-primary" type="button" id="drStart" style="margin-top:12px;font-size:22px;padding:16px;">시작하기 →</button>`;
      drawScene(cv, 'up', 3);
      body.querySelector('#drStart').addEventListener('click', () => ask(false));
    }

    function padHtml() {
      return `<div class="dr-pad">
        <button type="button" class="dr-k up" data-d="up">⬆️<small>앞</small></button>
        <button type="button" class="dr-k left" data-d="left">⬅️<small>왼쪽</small></button>
        <div class="dr-mid">🧍</div>
        <button type="button" class="dr-k right" data-d="right">➡️<small>오른쪽</small></button>
        <button type="button" class="dr-k down" data-d="down">⬇️<small>뒤</small></button>
      </div>`;
    }

    function ask(redo) {
      if (finished) return;
      const isRedo = redo === true && Boolean(q);
      let qL = L;
      if (isRedo) {
        qL = q.level || L;            // 시간이 끝난 문제: 같은 문제를 그대로 다시 보여 준다
        retried = true;
      } else {
        asked++;
        qL = gentleNext ? Math.max(1, L - 1) : L;
        gentleNext = false;
        q = makeQuestion(qL);
        q.level = qL;
        retried = false;
      }
      api.current = q;
      stepIdx = 0; locked = false;
      drawScene(cv, q.storeSide, isRedo ? sceneSeed : (sceneSeed = Math.floor(Math.random() * 99999)));
      cv.style.transition = 'none'; cv.style.transform = 'none'; cv.style.opacity = '1';
      const sec = (TIMER_SEC[qL] || 0) * (isRedo ? RETRY_BONUS : 1);
      body.innerHTML = `
        <div class="dr-text"><small>${isRedo ? '🌷 같은 문제를 다시 보여 드려요. 천천히 읽어 봐요' : (q.steps.length > 1 ? `차례대로 ${q.steps.length}번 눌러요` : '안내문을 읽고 눌러요')}</small>${esc(q.text)}</div>
        <div class="dr-dots">${q.steps.map(() => '<span class="dr-dot"></span>').join('')}</div>
        ${sec ? '<div class="dr-timer"><i id="drTimerI"></i></div>' : ''}
        ${padHtml()}`;
      body.querySelectorAll('.dr-k').forEach(b => b.addEventListener('click', () => onPress(b.dataset.d)));
      speak(q.text);
      startTimer(sec);
    }

    function startTimer(sec) {
      clearTimer();
      const bar2 = body.querySelector('#drTimerI');
      if (!sec || !bar2) return;
      const t0 = Date.now();
      bar2.style.transform = 'scaleX(1)';
      timerId = setInterval(() => {
        const left = 1 - (Date.now() - t0) / (sec * 1000);
        bar2.style.transform = `scaleX(${Math.max(0, left)})`;
        if (left <= 0) { clearTimer(); if (!locked) { locked = true; timeouts++; bump('timeout'); timedOut(); } }
      }, 80);
    }

    // 시간이 끝났을 때: 틀린 것이 아니므로 연속 기록은 그대로 두고, 상냥하게 안내한 뒤 같은 문제를 다시 보여 준다
    function timedOut() {
      if (typeof beep === 'function') beep(330, 0.1);
      body.innerHTML = `
        <div class="dr-text" style="border-color:#7DD3FC;background:#F0F9FF;"><small>이 문제였어요</small>${esc(q.text)}</div>
        <div class="dr-ex" style="border-color:#7DD3FC;background:#F0F9FF;">
          <div class="dr-ex-open" style="color:#075985;">⏰ 괜찮아요, 천천히 다시 해봐요 😊</div>
          <div class="dr-ex-line">시간이 조금 부족했어요. 틀린 게 아니에요! 지금까지 맞힌 것도 그대로 남아 있어요.</div>
          <div class="dr-ex-line">같은 문제를 <b>다시 보여 드릴게요.</b> 이번엔 시간을 조금 더 드릴게요. 급하게 하지 않아도 돼요.</div>
        </div>
        <button class="btn btn-primary" type="button" id="drRetry" style="margin-top:10px;font-size:21px;padding:15px;">네, 천천히 다시 해볼게요 →</button>`;
      speak('괜찮아요. 천천히 다시 해 봐요.');
      body.querySelector('#drRetry').addEventListener('click', () => ask(true));
    }

    async function animate(dir, ms = 480) {
      const tf = { up: 'scale(1.38) translateY(10px)', down: 'scale(.78)', left: 'translateX(24%) scale(1.06)', right: 'translateX(-24%) scale(1.06)' }[dir];
      footEl.style.transition = 'none'; footEl.style.opacity = '1';
      cv.style.transition = `transform ${ms}ms cubic-bezier(.4,.1,.3,1), opacity ${ms}ms ease`;
      cv.style.transform = tf; cv.style.opacity = '.55';
      await wait(ms);
      footEl.style.transition = 'opacity .3s ease'; footEl.style.opacity = '0';
      cv.style.transition = 'none'; cv.style.transform = 'none'; cv.style.opacity = '1';
    }
    function flash(text) { ovEl.textContent = text; ovEl.classList.remove('show'); void ovEl.offsetWidth; ovEl.classList.add('show'); }

    async function onPress(dir) {
      if (locked || !q || finished) return;
      locked = true; clearTimer();
      const exp = q.steps[stepIdx].dir;
      if (typeof beep === 'function') beep(520, 0.05);
      await animate(dir);
      if (dir === exp) {
        body.querySelectorAll('.dr-dot')[stepIdx].classList.add('done');
        stepIdx++;
        if (stepIdx >= q.steps.length) return rightAnswer();
        locked = false; startTimer((TIMER_SEC[q.level || L] || 0) * (retried ? RETRY_BONUS : 1));
      } else {
        bump(`${q.steps[stepIdx].seg.kind}`); bump(`${exp}>${dir}`);
        wrongAnswer(dir, 'wrong');
      }
    }

    async function rightAnswer() {
      streak++; setStreak();
      if (typeof beep === 'function') beep(880, 0.12);
      flash('👍');
      if (streak >= STREAK_GOAL) { await wait(900); return finish(true); }
      await wait(950);
      if (asked >= MAX_Q) return finish(false);
      ask();
    }

    async function wrongAnswer(pressed, reason) {
      wrong++; streak = 0; setStreak(); clearTimer();
      if (typeof beep === 'function') beep(260, 0.15);
      const idx = Math.min(stepIdx, q.steps.length - 1), exp = q.steps[idx].dir;
      body.innerHTML = `
        <div class="dr-text" style="border-color:#FDA4AF;background:#FFF1F2;"><small>이 문제였어요</small>${esc(q.text)}</div>
        <div class="dr-ex">${explainHtml(q, idx, pressed, reason)}</div>
        <button class="btn btn-ghost" type="button" id="drReplay" style="margin-top:10px;font-size:19px;padding:13px;">👀 정답은 이렇게 걸어가요 (다시 보기)</button>
        <button class="btn btn-primary" type="button" id="drNext" style="margin-top:8px;font-size:21px;padding:15px;">알겠어요, 다시 해볼게요 →</button>`;
      speak('괜찮아요. 천천히 같이 알아봐요. 정답은 ' + NAME[exp] + '이에요.');
      body.querySelector('#drReplay').addEventListener('click', async e => {
        const b = e.currentTarget; if (b.disabled) return; b.disabled = true;
        flash(ARROW[exp]); await animate(exp, 700); b.disabled = false;
      });
      body.querySelector('#drNext').addEventListener('click', () => {
        if (asked >= MAX_Q) return finish(false);
        gentleNext = true; ask();
      });
      body.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    function finish(passed) {
      if (finished) return; finished = true; clearTimer(); locked = true;
      document.removeEventListener('keydown', keyHandler);
      const score = passed ? Math.max(60, 100 - wrong * 8) : 50;
      if (currentMember) {
        currentMember.dirLevel = passed && wrong <= 1 ? Math.min(MAX_LV, L + 1) : wrong >= 5 ? Math.max(1, L - 1) : L;
        currentMember.dirLog = [...(currentMember.dirLog || []), {
          ts: new Date().toISOString(), lv: L, q: asked, wrong, timeout: timeouts, passed, score, m: mistakes,
          sec: Math.round((Date.now() - startedAt) / 1000),
        }].slice(-LOG_CAP);
        if (typeof saveMember === 'function') saveMember();
      }
      if (passed && typeof confetti === 'function') confetti(wrong ? 3 : 6);
      const inCourse = typeof session !== 'undefined' && session && session.stages[session.idx] && session.stages[session.idx].type === 'direction';
      const msg = passed
        ? (wrong === 0 ? '🎉 한 번도 안 틀리고 연속으로 맞히셨어요! 편의점에 도착했어요!' : '🎉 연속으로 맞히셨어요! 편의점에 도착했어요! 틀린 것도 설명을 보고 바로 고치셨어요.')
        : '오늘은 여기까지 열심히 하셨어요. 😊 연습할수록 점점 쉬워져요!';
      body.innerHTML = `
        <div class="dr-intro" style="text-align:center;">${msg}<br><small style="font-size:15px;color:#475569;">틀린 횟수 ${wrong}번 · 푼 문제 ${asked}개</small></div>
        ${inCourse ? '<div class="wy-ask" style="margin-top:10px;">오늘은 아직 끝나지 않았어요. 다음 게임으로 넘어가요!</div>' : ''}
        <button class="btn btn-primary" type="button" id="drDone" style="margin-top:10px;font-size:21px;padding:16px;">${inCourse ? '다음 게임 하러 가기 →' : '연습 마치기'}</button>`;
      body.querySelector('#drDone').addEventListener('click', () => { if (onDone) onDone(score); });
    }

    showIntro();
  }

  // ---------------- 관리자 화면: 방향 연습 기록 ----------------
  function injectAdminPanel(detailView, member) {
    const log = (member.dirLog || []).slice().reverse();
    if (!log.length && member.birthdate !== MOM) return;
    const d = iso => { const t = new Date(iso); return `${t.getMonth() + 1}/${t.getDate()}`; };
    const tot = {};
    log.forEach(r => Object.entries(r.m || {}).forEach(([k, n]) => { tot[k] = (tot[k] || 0) + n; }));
    const label = { basic: '기본 방향', opposite: '반대편', opposite2: '반대편의 반대편', landmark: '편의점 쪽/반대쪽', timeout: '시간 초과' };
    const top = Object.entries(tot).filter(([k]) => label[k]).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${label[k]} ${n}회`);
    const pairs = Object.entries(tot).filter(([k]) => k.includes('>')).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([k, n]) => { const [e, p] = k.split('>'); return `${NAME[e]}인데 ${NAME[p]} 누름 ${n}회`; });
    const panel = document.createElement('div');
    panel.className = 'admin-panel';
    panel.innerHTML = `<div class="section-title">🏪 편의점 가기 (${log.length}회 · 지금 ${Math.min(MAX_LV, Math.max(1, member.dirLevel || 1))}단계)</div>
      ${top.length ? `<div style="font-size:14px;margin-bottom:4px;">자주 틀린 유형: ${top.join(' · ')}</div>` : ''}
      ${pairs.length ? `<div style="font-size:14px;margin-bottom:6px;">자주 헷갈린 방향: ${pairs.join(' · ')}</div>` : ''}
      ${log.length ? log.slice(0, 12).map(r => `<div style="padding:6px 0;border-bottom:1px solid var(--line);font-size:14px;display:flex;justify-content:space-between;gap:8px;"><span>${d(r.ts)} · ${r.lv}단계 · ${r.sec}초</span><span>${r.passed ? '⭕ 통과' : '··· 연습'} · 틀림 ${r.wrong}${r.timeout ? ` (시간초과 ${r.timeout})` : ''} · ${r.score}점</span></div>`).join('')
        : '<div style="font-size:14px;color:var(--ink-soft);">아직 기록이 없어요</div>'}`;
    const anchor = detailView.querySelector('#back2');
    if (anchor) anchor.parentNode.insertBefore(panel, anchor); else detailView.appendChild(panel);
  }

  const api = { play, stageMetaForToday, injectAdminPanel, makeQuestion, explainHtml, MAX_LV, drawScene, current: null };
  window.DIR = api;
})();
