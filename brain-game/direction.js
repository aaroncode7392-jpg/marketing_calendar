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
  const MOM = '691105', ADMIN = '941128';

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

  // ---------------- 틀렸을 때 상냥하고 자세한 '방향 뜻' 설명 ----------------
  const MEANING = {
    left: '<b>왼쪽</b>은 내 몸에서 <b style="color:#2563EB">왼팔이 있는 쪽</b>(심장 쪽 · 시계 차는 손 쪽)을 뜻해요.',
    right: '<b>오른쪽</b>은 내 몸에서 <b style="color:#EA580C">오른팔이 있는 쪽</b>(밥 먹을 때 숟가락·젓가락 드는 손 쪽)을 뜻해요.',
    up: '<b>앞</b>은 지금 내 얼굴과 두 눈이 <b style="color:#16A34A">바라보고 있는 정면</b>을 뜻해요. 사거리에서 곧장 직진하는 방향이에요.',
    down: '<b>뒤</b>는 내 <b style="color:#7C3AED">등과 뒤통수가 있는 쪽</b>을 뜻해요. 몸을 뒤로 돌아서 내 등 뒤쪽 길로 걸어가는 방향이에요.',
  };
  function bodyMapHtml(exp, pressed) {
    const cell = (dir, label) => {
      const cls = dir === exp ? ' on' : (dir === pressed ? ' bad' : '');
      return `<div class="dr-bm-c ${dir}${cls}">${label}</div>`;
    };
    return `<div class="dr-bm">
      ${cell('up', '앞<small>눈앞</small>')}
      ${cell('left', '왼쪽<small>왼손 쪽</small>')}
      <div class="dr-bm-c mid">🧍<small>나</small></div>
      ${cell('right', '오른쪽<small>오른손 쪽</small>')}
      ${cell('down', '뒤<small>등 뒤</small>')}
    </div>`;
  }
  function explainHtml(q, idx, pressed, reason) {
    const step = q.steps[idx], seg = step.seg, exp = step.dir;
    const open = pickOne(['아이고, 괜찮아요! 틀려도 돼요. 뜻부터 천천히 같이 알아볼까요? 😊', '조금 헷갈리셨죠? 누구나 그래요. 방향의 뜻을 천천히 같이 봐요 😊', '괜찮아요, 괜찮아요! 방향 감각을 익히는 연습이니까 천천히 이해해 봐요 🌷']);
    const lines = [];
    if (q.steps.length > 1) {
      lines.push(`이 문제는 <b>${q.steps.length}번</b> 이어서 움직이는 길이에요. 지금은 <b>${idx + 1}번째</b> 차례였어요.`);
    }
    if (seg.kind === 'opposite') {
      lines.push(`<b>"반대편"</b>은 서로 등 돌리고 마주 보는 정반대 짝을 뜻해요.`);
      lines.push(`<b>왼손 ↔ 오른손</b>이 서로 반대편이고, <b>내 눈앞(앞) ↔ 내 등 뒤(뒤)</b>가 서로 반대편이에요.`);
      lines.push(`그래서 <b>${NAME[seg.base]}의 반대편</b>은 바로 <b>${NAME[exp]}</b>을 뜻해요.`);
    } else if (seg.kind === 'opposite2') {
      lines.push(`<b>"반대편의 반대편"</b>은 한 번 뒤집었다가 다시 원래 쪽으로 돌아온다는 뜻이에요.`);
      lines.push(`${NAME[seg.base]}을 한 번 뒤집으면 ${NAME[OPP[seg.base]]}이고, 한 번 더 뒤집으면 다시 <b>${NAME[exp]}</b>이 돼요.`);
    } else if (seg.kind === 'landmark') {
      lines.push(`사거리에서 초록색 <b>편의점 간판</b>이 내 몸 기준 <b>${SIDE_NAME[seg.side]}</b> 길에 보이지요?`);
      lines.push(seg.near
        ? `<b>"편의점이 있는 쪽"</b>은 간판이 보이는 방향이니까 <b>${NAME[exp]}</b>으로 돌아서 가는 뜻이에요.`
        : `<b>"편의점 반대쪽"</b>은 간판이 없는 정반대 방향이니까 <b>${NAME[exp]}</b>으로 돌아서 가는 뜻이에요.`);
    } else {
      lines.push(`안내문은 <b>"${GO[exp]} 가세요"</b>였어요.`);
    }
    lines.push(MEANING[exp]);
    if (reason === 'timeout') {
      lines.push('⏰ 시간이 조금 부족했어요. 천천히 방향을 떠올려 보고 다시 해 봐요.');
    } else if (pressed === OPP[exp]) {
      lines.push(`방금은 <b>${eulReul(NAME[pressed])}</b> 고르셨어요. 딱 정반대 방향이었어요! 왼손·오른손(또는 앞·뒤)이 헷갈릴 때가 제일 많으니 정말 괜찮아요.`);
    } else if (pressed) {
      lines.push(`방금은 <b>${NAME[pressed]}</b> 방향을 고르셨는데, 이 뜻은 <b>${NAME[exp]}</b> 방향이에요.`);
    }
    return `<div class="dr-ex-open">${open}</div>${bodyMapHtml(exp, pressed)}${lines.map(l => `<div class="dr-ex-line">${l}</div>`).join('')}<div class="dr-ex-close">방향 뜻이 조금 더 또렷해지셨죠? 다음 문제도 같이 해봐요! 💪</div>`;
  }

  // ---------------- 카메라 움직임 (한 번 누를 때 걷는 한 걸음) ----------------
  // 앞: 부드럽게 출발해 부드럽게 멈춤 · 뒤: 제자리에서 빠르게 휙 180° 돌고 곧바로 걸어 나감 · 좌/우: 도는 동안 갈림길로 들어감
  const EYE_Y = 1.75;
  const MOVE_MS = { up: 900, down: 720, left: 950, right: 950 };
  const clamp01 = t => Math.min(1, Math.max(0, t));
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const smooth = t => t * t * (3 - 2 * t);
  function camPose(dir, p) {
    const t = clamp01(p);
    let x = 0, z = 0, yaw = 0, steps = 4, dip = 0;
    if (dir === 'up') {
      z = 5.6 * easeInOut(t); steps = 5;
    } else if (dir === 'down') {
      yaw = Math.PI * easeInOut(clamp01(t / 0.42));          // 앞쪽 42% 동안 빠르게 뒤돌기
      z = -6.4 * smooth(clamp01((t - 0.25) / 0.75));         // 거의 다 돌았을 때부터 바로 걷기 시작(출발이 툭 튀지 않게 부드럽게)
      steps = 3; dip = 0.05 * Math.sin(Math.PI * clamp01(t / 0.42)); // 몸을 돌릴 때 시선이 살짝 낮아짐
    } else {
      const s = dir === 'left' ? -1 : 1;
      yaw = s * (Math.PI / 2) * easeInOut(clamp01(t / 0.55));
      z = 6.4 * easeInOut(clamp01(t / 0.70));
      x = s * 7.0 * easeInOut(clamp01((t - 0.35) / 0.65));
    }
    const bob = Math.sin(t * Math.PI * 2 * steps) * 0.05 * Math.sin(Math.PI * t); // 걸음마다 시선이 위아래로 살짝
    return { x, z, yaw, y: EYE_Y + bob - dip };
  }

  // ---------------- 장면 그리기 ----------------
  // 진짜 3D(direction_3d.js)가 준비돼 있으면 3D로, 아니면(불러오는 중·느린 폰) 캔버스 그림(direction_scene.js)으로 그린다
  let lastSceneArgs = null, modeBadge = null;
  function drawScene(cv, storeSide, seed, camOpt) {
    lastSceneArgs = [cv, storeSide, seed, camOpt];
    const used3d = Boolean(window.DIR_3D && DIR_3D.isReady(cv) && DIR_3D.render(storeSide, seed, camOpt));
    if (!used3d) window.DIR_SCENE.drawScene(cv, storeSide, seed, camOpt);
    if (modeBadge) modeBadge.textContent = used3d ? '3D' : (String((window.DIR_3D && DIR_3D.lastError) || '').startsWith('slow') ? '그림 화면 (느려서)' : '그림 화면');
  }
  const redrawLastScene = () => { if (lastSceneArgs) drawScene(...lastSceneArgs); };
  // 화면에 실제로 보이는 장면 캔버스들 (흐리게 했다 돌아오는 효과를 둘 다에 준다)
  function sceneSurfaces(cv) {
    const gl = window.DIR_3D && DIR_3D.isReady(cv) ? DIR_3D.canvas() : null;
    return gl ? [cv, gl] : [cv];
  }
  function setSurfaceStyle(cv, transition, opacity) {
    sceneSurfaces(cv).forEach(el => { el.style.transition = transition; el.style.opacity = opacity; });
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
      .dr-view{position:relative;width:min(100%,calc(42vh * 360 / 440));margin:0 auto;aspect-ratio:360/440;border-radius:18px;overflow:hidden;background:#BFE3FF;box-shadow:0 6px 18px rgba(15,23,42,.18);}
      .dr-cv{position:absolute;inset:0;width:100%;height:100%;display:block;transform-origin:50% 40%;will-change:transform,opacity;}
      .dr-edge{position:absolute;top:0;bottom:0;width:22%;pointer-events:none;display:flex;align-items:center;font-family:'Jua';font-size:20px;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.45);transition:opacity .3s ease;}
      .dr-edge.l{left:0;background:linear-gradient(90deg,rgba(37,99,235,.62),rgba(37,99,235,0));padding-left:10px;}
      .dr-edge.r{right:0;justify-content:flex-end;background:linear-gradient(270deg,rgba(234,88,12,.62),rgba(234,88,12,0));padding-right:10px;}
      .dr-edge.off{opacity:.0;}
      .dr-foot{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);font-size:22px;opacity:0;pointer-events:none;}
      .dr-mode{position:absolute;left:8px;top:8px;z-index:2;padding:2px 8px;border-radius:999px;background:rgba(15,23,42,.55);color:#fff;font-size:12px;font-weight:700;pointer-events:none;}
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
      .dr-k{height:68px;border:0;border-radius:20px;font-size:44px;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.22);transition:transform .12s ease,box-shadow .12s ease;display:flex;align-items:center;justify-content:center;line-height:1;}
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
      .dr-bm{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;max-width:250px;margin:8px auto 10px;}
      .dr-bm-c{border-radius:12px;padding:7px 4px;text-align:center;font-family:'Jua';font-size:14px;background:#FFFFFF;border:2px solid #E2E8F0;color:#64748B;line-height:1.2;}
      .dr-bm-c small{display:block;font-size:11px;font-family:'Pretendard',sans-serif;font-weight:700;margin-top:1px;}
      .dr-bm-c.up{grid-column:2;grid-row:1;} .dr-bm-c.left{grid-column:1;grid-row:2;} .dr-bm-c.mid{grid-column:2;grid-row:2;background:#F8FAFC;color:#0F172A;} .dr-bm-c.right{grid-column:3;grid-row:2;} .dr-bm-c.down{grid-column:2;grid-row:3;}
      .dr-bm-c.on{background:#DCFCE7;border-color:#16A34A;color:#166534;box-shadow:0 3px 8px rgba(22,163,74,.2);}
      .dr-bm-c.bad{background:#FEE2E2;border-color:#EF4444;color:#991B1B;border-style:dashed;}
      .dr-intro{margin-top:10px;background:#F0F9FF;border:3px solid #7DD3FC;border-radius:18px;padding:16px;text-align:left;font-size:19px;line-height:1.6;color:#0C4A6E;}
      .dr-intro b.l{color:#2563EB}.dr-intro b.r{color:#EA580C}
      .dr-win{margin-top:10px;background:linear-gradient(180deg,#ECFDF5 0%,#FFFFFF 52%,#FFFBEB 100%);border:3px solid #22C55E;border-radius:22px;padding:18px 16px;text-align:center;box-shadow:0 12px 28px rgba(22,163,74,.18);animation:drPop2 .45s cubic-bezier(.22,1,.36,1) both;}
      .dr-win-badge{display:inline-block;padding:5px 14px;border-radius:999px;background:#DCFCE7;color:#166534;font-family:'Jua';font-size:15px;margin-bottom:8px;}
      .dr-win-treat{font-size:64px;line-height:1.1;margin:4px 0;animation:drBounce 1.1s ease-in-out infinite;}
      @keyframes drBounce{0%,100%{transform:translateY(0) scale(1);}50%{transform:translateY(-8px) scale(1.08);}}
      .dr-win-title{font-family:'Jua';font-size:24px;color:#14532D;margin:4px 0 6px;}
      .dr-win-sub{font-size:17px;font-weight:700;color:#334155;line-height:1.5;word-break:keep-all;}
      .dr-win-chips{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;margin-top:10px;}
      .dr-win-chip{padding:5px 11px;border-radius:999px;background:#FFF7ED;border:1.5px solid #FDBA74;color:#9A3412;font-family:'Jua';font-size:14px;}
      .dr-win-chip.up{background:#EFF6FF;border-color:#93C5FD;color:#1D4ED8;}
    `;
    document.head.appendChild(st);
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
          </div>
          <div class="dr-view" id="drView">
            <canvas class="dr-cv" id="drCv" width="360" height="440"></canvas>
            <div class="dr-edge l${hideEdgeLabels ? ' off' : ''}"></div><div class="dr-edge r${hideEdgeLabels ? ' off' : ''}"></div>
            <div class="dr-foot" id="drFoot">👣</div>
            <div class="dr-ov" id="drOv"></div>
          </div>
          <div id="drBody"></div>
        </div>
      </div>`);
    app.appendChild(v);
    const cv = v.querySelector('#drCv'), body = v.querySelector('#drBody'), streakEl = v.querySelector('#drStreak');
    const ovEl = v.querySelector('#drOv'), footEl = v.querySelector('#drFoot');
    // 선명하게: 폰 화면 밀도(최대 2배)에 맞춰 캔버스 해상도를 올린다
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(360 * dpr); cv.height = Math.round(440 * dpr); cv.__dpr = dpr;
    // 관리자(941128)에게만 지금 3D로 그리는지, 그림 화면으로 그리는지 작게 보여 준다
    modeBadge = null;
    if (currentMember && currentMember.birthdate === ADMIN) {
      modeBadge = document.createElement('div');
      modeBadge.className = 'dr-mode';
      v.querySelector('#drView').appendChild(modeBadge);
    }
    if (window.DIR_3D) DIR_3D.attach(v.querySelector('#drView'), cv, redrawLastScene);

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
        <button type="button" class="dr-k up" data-d="up" aria-label="앞">⬆️</button>
        <button type="button" class="dr-k left" data-d="left" aria-label="왼쪽">⬅️</button>
        <div class="dr-mid">🧍</div>
        <button type="button" class="dr-k right" data-d="right" aria-label="오른쪽">➡️</button>
        <button type="button" class="dr-k down" data-d="down" aria-label="뒤">⬇️</button>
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
      cv.style.transform = 'none'; setSurfaceStyle(cv, 'none', '1');
      const sec = (TIMER_SEC[qL] || 0) * (isRedo ? RETRY_BONUS : 1);
      body.innerHTML = `
        <div class="dr-text"><small>${isRedo ? '🌷 같은 문제를 다시 보여 드려요. 천천히 읽어 봐요' : (q.steps.length > 1 ? `차례대로 ${q.steps.length}번 눌러요` : '안내문을 읽고 눌러요')}</small>${esc(q.text)}</div>
        <div class="dr-dots">${q.steps.map(() => '<span class="dr-dot"></span>').join('')}</div>
        ${sec ? '<div class="dr-timer"><i id="drTimerI"></i></div>' : ''}
        ${padHtml()}`;
      body.querySelectorAll('.dr-k').forEach(b => b.addEventListener('click', () => onPress(b.dataset.d)));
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
      body.querySelector('#drRetry').addEventListener('click', () => ask(true));
    }

    function animate(dir) {
      return new Promise((resolve) => {
        const dur = MOVE_MS[dir] || 850;
        const t0 = performance.now();
        const side = (q && q.storeSide) || 'up';
        footEl.style.transition = 'none'; footEl.style.opacity = '1';
        const stepFrame = (now) => {
          const p = clamp01((now - t0) / dur);
          drawScene(cv, side, sceneSeed, camPose(dir, p));
          if (p < 1) { requestAnimationFrame(stepFrame); return; }
          footEl.style.transition = 'opacity .25s ease'; footEl.style.opacity = '0';
          // 걸음이 끝나면 화면을 아주 잠깐 흐리게 했다가 처음 자리로 돌아온다(장면이 툭 바뀌는 느낌을 줄임)
          setSurfaceStyle(cv, 'opacity .1s ease', '0.35');
          setTimeout(() => {
            drawScene(cv, side, sceneSeed, { x: 0, y: EYE_Y, z: 0, yaw: 0 });
            setSurfaceStyle(cv, 'opacity .1s ease', '1');
            setTimeout(resolve, 90);
          }, 100);
        };
        requestAnimationFrame(stepFrame);
      });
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

    function playStoreChime() {
      if (typeof beep !== 'function') return;
      // 편의점 입장 멜로디 "띠리링~ 딩동!"
      [[659, 0], [784, 130], [1046, 260], [1318, 410]].forEach(([f, d]) => setTimeout(() => beep(f, 0.14), d));
    }

    function animateArrival() {
      return new Promise((resolve) => {
        const t0 = performance.now(), ms = 980;
        playStoreChime();
        const step = (now) => {
          const p = Math.min(1, (now - t0) / ms);
          const e = 1 - Math.pow(1 - p, 3);
          const z = 20.5 * e;
          const bob = Math.sin(p * Math.PI * 3) * 0.06 * (1 - p);
          const doorOpen = Math.max(0, (p - 0.52) / 0.48);
          drawScene(cv, 'up', sceneSeed, { x: 0, y: 1.75 + bob, z, yaw: 0, doorOpen });
          if (p < 1) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      });
    }

    async function rightAnswer() {
      streak++; setStreak();
      if (typeof beep === 'function') beep(880, 0.12);
      flash('👍');
      if (streak >= STREAK_GOAL) {
        await wait(380);
        await animateArrival();
        flash('🎉');
        return finish(true);
      }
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
      body.querySelector('#drReplay').addEventListener('click', async e => {
        const b = e.currentTarget; if (b.disabled) return; b.disabled = true;
        flash(ARROW[exp]); await animate(exp); b.disabled = false;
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
        currentMember.dirLevel = passed ? Math.min(MAX_LV, L + 1) : L;
        currentMember.dirLog = [...(currentMember.dirLog || []), {
          ts: new Date().toISOString(), lv: L, q: asked, wrong, timeout: timeouts, passed, score, m: mistakes,
          sec: Math.round((Date.now() - startedAt) / 1000),
        }].slice(-LOG_CAP);
        if (typeof saveMember === 'function') saveMember();
      }
      if (passed && typeof confetti === 'function') confetti(wrong ? 8 : 14);
      const inCourse = typeof session !== 'undefined' && session && session.stages[session.idx] && session.stages[session.idx].type === 'direction';
      const secTotal = Math.round((Date.now() - startedAt) / 1000);
      const treats = [
        ['🥛', '달콤한 바나나맛 우유'],
        ['🧊', '시원한 아이스 커피'],
        ['🍦', '부드러운 바닐라 아이스크림'],
        ['🍙', '든든한 참치마요 삼각김밥'],
        ['🍉', '시원한 여름 수박 주스'],
        ['🥐', '고소한 생크림빵'],
      ];
      const [tIco, tName] = pickOne(treats);
      const nextLv = Math.min(MAX_LV, L + 1);
      if (passed) {
        const subMsg = wrong === 0
          ? `한 번도 안 틀리고 ${STREAK_GOAL}연속 성공! 오늘의 간식 <b>${eulReul(tName)}</b> 챙겼어요!`
          : `포기하지 않고 ${STREAK_GOAL}연속 성공! 오늘의 간식 <b>${eulReul(tName)}</b> 챙겼어요!`;
        body.innerHTML = `
          <div class="dr-win">
            <div class="dr-win-badge">🔔 띠링~ 어서 오세요! 24시 편의점 도착!</div>
            <div class="dr-win-treat">${tIco}</div>
            <div class="dr-win-title">🎉 편의점에 무사히 도착했어요!</div>
            <div class="dr-win-sub">${subMsg}</div>
            <div class="dr-win-chips">
              <span class="dr-win-chip">⭐ ${STREAK_GOAL}연속 정답</span>
              <span class="dr-win-chip">⏱️ ${secTotal}초 완료</span>
              ${nextLv > L ? `<span class="dr-win-chip up">🚀 ${nextLv}단계 열림!</span>` : '<span class="dr-win-chip up">👑 최고 단계 완료!</span>'}
            </div>
          </div>
          ${inCourse ? '<div class="wy-ask" style="margin-top:10px;">아직 게임이 남았어요. 다음 게임으로 넘어가요!</div>' : ''}
          <button class="btn btn-primary" type="button" id="drDone" style="margin-top:10px;font-size:21px;padding:16px;">${inCourse ? '다음 게임 하러 가기 →' : '간식 챙기고 나가기 🛍️'}</button>`;
      } else {
        body.innerHTML = `
          <div class="dr-intro" style="text-align:center;">천천히 잘 해 보셨어요. 😊 연습할수록 점점 쉬워져요!<br><small style="font-size:15px;color:#475569;">틀린 횟수 ${wrong}번 · 푼 문제 ${asked}개</small></div>
          ${inCourse ? '<div class="wy-ask" style="margin-top:10px;">아직 게임이 남았어요. 다음 게임으로 넘어가요!</div>' : ''}
          <button class="btn btn-primary" type="button" id="drDone" style="margin-top:10px;font-size:21px;padding:16px;">${inCourse ? '다음 게임 하러 가기 →' : '연습 마치기'}</button>`;
      }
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

  const api = { play, stageMetaForToday, injectAdminPanel, makeQuestion, explainHtml, MAX_LV, drawScene, camPose, current: null };
  window.DIR = api;
})();
