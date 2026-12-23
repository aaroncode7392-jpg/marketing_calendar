// ==========================================================
// 🔁 편의점 가기 — "반대편" 천천히 익히기 (3단계 바로 앞에 나오는 짧은 연습)
// 3단계에서 "반대편"이라는 새 말과 제한 시간이 한꺼번에 나와 어려워하셔서 만들었다.
//  - 그림으로 짝을 먼저 본다 (왼쪽 ↔ 오른쪽, 앞 ↔ 뒤)
//  - 시간 제한 없이 8문제. 틀려도 기록이 깎이지 않고, 같은 문제에 도움이 한 단계씩 더 보인다
//    (처음 틀림: 기준 방향에 노란 테두리 → 또 틀림: 정답 화살표가 반짝임)
// DIR_OPP.run(도구) 는 연습이 끝나면 { q, firstOk, wrong, sec } 를 돌려준다.
// ==========================================================
(function () {
  const LEVEL = 3, LOG_CAP = 60;
  const NAME = { up: '앞', down: '뒤', left: '왼쪽', right: '오른쪽' };
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const COLOR = { up: '#16A34A', down: '#7C3AED', left: '#2563EB', right: '#EA580C' };
  const BODY = { up: '눈으로 보는 쪽', down: '등이 있는 쪽', left: '왼손 쪽', right: '오른손 쪽' };
  const TURN = { up: 0, right: 90, down: 180, left: 270 };
  const PRAISE_MS = 1500;

  const wait = ms => new Promise(r => setTimeout(r, ms));
  // 받침에 맞춰 '이에요/예요'
  const isYo = dir => NAME[dir] + (dir === 'down' ? '예요' : '이에요');
  const shuffled = list => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(p => p[1]);

  const pairText = base => `<b style="color:${COLOR[base]}">${NAME[base]}</b>의 반대편은 <b style="color:${COLOR[OPP[base]]}">${NAME[OPP[base]]}</b>${OPP[base] === 'down' ? '예요' : '이에요'}`;

  // 단계 순서: 짝 그림 → 도움 있는 2문제, 를 두 번 하고 → 스스로 4문제
  function makePlan() {
    const ask = guided => base => ({ kind: 'ask', base, guided });
    return [
      { kind: 'lesson', axis: ['left', 'right'] }, ...shuffled(['left', 'right']).map(ask(true)),
      { kind: 'lesson', axis: ['up', 'down'] }, ...shuffled(['up', 'down']).map(ask(true)),
      { kind: 'ready' }, ...shuffled(['left', 'right', 'up', 'down']).map(ask(false)),
    ];
  }

  // 위에서 내려다본 나: 얼굴이 위(앞)를 보고, 왼손은 파랑·오른손은 주황
  function bodySvg(axis) {
    const on = d => (axis.includes(d) ? 1 : 0.16);
    const arrow = (d, x, y) => `<g opacity="${on(d)}" transform="translate(${x} ${y}) rotate(${TURN[d]})"><path d="M0 -25 L23 4 H10 V24 H-10 V4 H-23 Z" fill="${COLOR[d]}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></g>`;
    const label = (d, x, y) => `<g opacity="${on(d)}"><text x="${x}" y="${y}" text-anchor="middle" font-family="Jua" font-size="23" fill="${COLOR[d]}">${NAME[d]}</text></g>`;
    return `<svg class="do-svg" viewBox="0 0 320 214" role="img" aria-label="${NAME[axis[0]]}과 ${NAME[axis[1]]}은 서로 반대편">
      <ellipse cx="160" cy="112" rx="62" ry="56" fill="#fff" opacity=".85"/>
      <g stroke-linecap="round" stroke-width="17"><path d="M136 116 Q112 116 106 98" stroke="${COLOR.left}" fill="none"/><path d="M184 116 Q208 116 214 98" stroke="${COLOR.right}" fill="none"/></g>
      <circle cx="105" cy="94" r="10" fill="#FFD9B8"/><circle cx="215" cy="94" r="10" fill="#FFD9B8"/>
      <ellipse cx="160" cy="118" rx="38" ry="23" fill="#334155"/>
      <path d="M160 80 l9 13 h-18 z" fill="#FFD9B8"/><circle cx="160" cy="108" r="22" fill="#4B3527"/><path d="M141 99 a22 22 0 0 1 38 0 q-19 -9 -38 0z" fill="#FFD9B8"/>
      ${arrow('up', 160, 40)}${arrow('down', 160, 174)}${arrow('left', 50, 98)}${arrow('right', 270, 98)}
      ${label('up', 212, 48)}${label('down', 212, 184)}${label('left', 50, 154)}${label('right', 270, 154)}
    </svg>`;
  }

  function injectStyle() {
    if (document.getElementById('dirOppStyle')) return;
    const st = document.createElement('style'); st.id = 'dirOppStyle';
    st.textContent = `
      .do-card{margin-top:10px;background:linear-gradient(180deg,#F0F9FF,#FFFFFF);border:2px solid #BAE6FD;border-radius:22px;padding:14px 12px;text-align:center;animation:drPop2 .35s ease both;}
      .do-title{font-family:'Jua';font-size:24px;line-height:1.4;color:#0F172A;word-break:keep-all;}
      .do-title b{font-weight:400;}
      .do-sub{margin-top:6px;font-size:18px;line-height:1.5;font-weight:700;color:#334155;word-break:keep-all;}
      .do-svg{display:block;width:min(100%,310px);max-height:22svh;margin:4px auto 0;}
      .do-go{margin-top:12px!important;font-size:22px;padding:16px;}
      .do-good{border-color:#22C55E!important;background:#F0FDF4!important;}
      .do-soft{border-color:#7DD3FC!important;background:#F0F9FF!important;}
      #doText small{display:flex;align-items:center;justify-content:center;min-height:2.8em;}  /* 안내가 두 줄이 돼도 화살표 자리가 움직이지 않게 */
      .dr-text.do-soft small{color:#075985;} .dr-text.do-good small{color:#166534;}
      .dr-text .do-ans{font-size:23px;} .dr-text .do-ans b{font-weight:800;}
      .dr-k.do-base{outline:6px solid #FACC15;outline-offset:3px;}
      .dr-k.do-target{animation:doPulse .9s ease-in-out infinite;}
      @keyframes doPulse{0%,100%{transform:scale(1);filter:brightness(1);}50%{transform:scale(1.09);filter:brightness(1.22);}}
      @media (max-height:720px){.do-card{margin-top:7px;padding:8px;} .do-title{font-size:21px;} .do-sub{font-size:17px;margin-top:2px;} .do-go{margin-top:8px!important;padding:13px;font-size:20px;} #doText small{min-height:1.4em;}}
      @media (prefers-reduced-motion:reduce){.dr-k.do-target{animation:none;outline:6px solid #22C55E;outline-offset:3px;}}
    `;
    document.head.appendChild(st);
  }

  /**
   * 3단계를 시작하기 전에 연습이 필요한지. 하루 한 번만 먼저 나오고, 그날 다시 할 때는 버튼으로 고를 수 있다.
   * @param {{ level: number, member: object, today: string, always?: boolean }} o
   */
  function needed({ level, member, today, always }) {
    if (level !== LEVEL) return false;
    return Boolean(always) || !member || member.dirOppDay !== today;
  }

  // 회원 기록에 덧붙일 값만 새로 만들어 돌려준다
  function record(member, result, today) {
    return { dirOppDay: today, dirOppLog: [...((member && member.dirOppLog) || []), { ts: new Date().toISOString(), ...result }].slice(-LOG_CAP) };
  }

  /**
   * @param {{ body: HTMLElement, padHtml: () => string, setPress: (fn: Function|null) => void, animate: (dir: string) => Promise<void>,
   *           flash: (t: string) => void, beep: (hz: number, sec: number) => void, setProgress: (text: string) => void, alive: () => boolean }} t
   */
  async function run(t) {
    injectStyle();
    const plan = makePlan(), total = plan.filter(p => p.kind === 'ask').length, startedAt = Date.now();
    let done = 0, firstOk = 0, wrong = 0;
    const progress = () => t.setProgress(done ? `${total}개 중 ${done}개 했어요` : `${total}개를 연습해요`);

    const card = (html, button) => new Promise(resolve => {
      t.setPress(null);
      t.body.innerHTML = `<div class="do-card">${html}</div><button class="btn btn-primary do-go" type="button" id="doGo">${button}</button>`;
      t.body.querySelector('#doGo').addEventListener('click', resolve, { once: true });
    });

    const lesson = ([a, b]) => card(
      `<div class="do-title">${pairText(a)}</div>${bodySvg([a, b])}<div class="do-sub">${BODY[a]}과 ${BODY[b]},<br>서로 <b>정반대</b>예요.</div>`, '알겠어요, 해 볼게요 →');

    function ask({ base, guided }) {
      const exp = OPP[base];
      let misses = 0, busy = false;
      t.body.innerHTML = `
        <div class="dr-text do-soft" id="doText"><small></small><span class="do-ans">${NAME[base]}의 반대편으로 가세요</span></div>
        ${t.padHtml()}`;
      const box = t.body.querySelector('#doText'), small = box.querySelector('small'), key = d => t.body.querySelector(`.dr-k.${d}`);
      const showBase = text => { key(base).classList.add('do-base'); small.textContent = text; };
      if (guided) showBase(`노란 쪽이 ${isYo(base)}. 정반대를 눌러요`);
      else small.textContent = '시간은 넉넉해요. 천천히 떠올려 봐요';

      return new Promise(resolve => {
        const press = async dir => {
          if (busy) return;
          busy = true;
          t.beep(520, 0.05);
          await t.animate(dir);
          if (!t.alive()) return;
          if (dir !== exp) {
            misses++; wrong++; busy = false;
            showBase(misses === 1 ? `괜찮아요! 노란 쪽이 ${isYo(base)}. 정반대를 눌러 봐요` : '괜찮아요! 반짝이는 화살표를 눌러 봐요');
            if (misses > 1) key(exp).classList.add('do-target');
            return;
          }
          t.setPress(null);
          if (!misses) firstOk++;
          done++; progress();
          t.beep(880, 0.12); t.flash('👍');
          box.classList.replace('do-soft', 'do-good');
          small.textContent = '맞아요!';
          box.querySelector('.do-ans').innerHTML = pairText(base);
          t.body.querySelectorAll('.dr-k').forEach(b => { b.disabled = true; b.classList.remove('do-base', 'do-target'); });
          await wait(PRAISE_MS);
          resolve();
        };
        t.setPress(press);
        t.body.querySelectorAll('.dr-k').forEach(b => b.addEventListener('click', () => press(b.dataset.d)));
      });
    }

    progress();
    for (const step of plan) {
      if (!t.alive()) return null;
      if (step.kind === 'lesson') await lesson(step.axis);
      else if (step.kind === 'ready') await card('<div class="do-title">두 짝을 모두 익히셨어요 👏</div><div class="do-sub">이번에는 노란 테두리 없이 해 봐요.<br>헷갈리면 다시 보여 드릴게요.</div>', '네, 해 볼게요 →');
      else await ask(step);
    }
    if (!t.alive()) return null;
    const result = { q: total, firstOk, wrong, sec: Math.round((Date.now() - startedAt) / 1000) };
    await card('<div class="do-title">이제 편의점으로 가 봐요! 🏪</div><div class="do-sub">이번에는 <b>시간 막대</b>가 나와요.<br>막대가 다 줄어도 괜찮아요.<br>같은 문제를 다시 보여 드려요.</div>', '편의점 가러 가기 →');
    return result;
  }

  window.DIR_OPP = { needed, record, run, LEVEL };
})();
