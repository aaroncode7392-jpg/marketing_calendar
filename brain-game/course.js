/* ==========================================================
   🗺️ 오늘의 코스 안내 화면 (window.COURSE)
   게임과 게임 사이에 "몇 개 끝냈는지 · 다음은 무엇인지"를 보여 준다.
   - 엄마(691105) 화면은 강아지와 밥그릇: 게임을 끝낼 때마다 사료가 차고, 다섯 개를 끝내면 먹는다.
   - 말 규칙: "스테이지 3/10" 대신 "7개 중 3개 끝냈어요", 하루가 끝난 것처럼 읽히는 말은 쓰지 않는다.
   생김새는 parts.css의 cs- 로 시작하는 부분.
   ========================================================== */
(function () {
  const NAMES = {
    speed: '순간 포착', memory: '짝 맞추기', seq: '순서 기억', math: '빠른 셈', mathhard: '심화 계산', typing: '명언 따라쓰기',
    clean: '청소 심부름', why: '왜라고 질문하기', context: '무슨 뜻일까?', direction: '편의점 가기',
    train: '선배·후배 교육', 'train-learn': '선배에게 일 배우기', 'train-teach': '후배에게 교육 시키기',
  };
  // 다음에 무엇을 하는지 바로 아시도록 쉬운 말로 풀어 쓴다
  const GUIDE = {
    speed: '잠깐 보인 그림의 자리를 기억해서 눌러요',
    why: '후배에게 "왜?"라고 물어서 원인을 알아 와요',
    context: '짧은 대화를 읽고 무슨 뜻인지 내 말로 직접 적어 봐요',
    direction: '안내문을 읽고 알맞은 방향으로 걸어서 편의점까지 가요',
    train: '선배에게 배운 순서를 기억해 맞을 때까지 해 보고, 다음 날 후배에게 가르쳐 줘요',
    memory: '같은 그림 카드 두 장을 찾아요',
    math: '계산 문제를 풀어요',
    clean: '선생님 말씀을 외워서 순서대로 청소해요',
    mathhard: '조금 더 어려운 계산 문제를 풀어요',
    typing: '좋은 글귀를 보고 써요',
  };
  const MEAL_AT = 5;   // 게임 다섯 개를 끝내면 강아지가 밥을 먹는다

  const kindOf = s => (s.type === 'train' ? (s.mode === 'teach' ? 'train-teach' : 'train-learn') : s.type);
  const nameOf = s => (typeof s === 'string' ? NAMES[s] || '' : ICON.plain(s.label || NAMES[s.type] || ''));

  function statusHtml(idx, total) {
    if (idx === 0) return `오늘 할 게임은 모두 ${total}개예요.`;
    const left = idx === total - 1 ? '아직 마지막 게임 1개가 남았어요!' : `아직 게임이 ${total - idx}개 남았어요!`;
    return `${total}개 중 ${idx}개 끝냈어요.<br><b>${left}</b>`;
  }

  function nextHtml(next, idx) {
    const go = idx === 0 ? '아래 버튼을 누르면 시작해요.' : '오늘은 아직 끝나지 않았어요.<br>버튼을 눌러 다음 게임으로 넘어가요.';
    return `<div class="cs-next">
      <div class="cs-next-k">${idx === 0 ? '첫 번째 게임은 이거예요' : '다음 게임은 이거예요'}</div>
      <div class="cs-next-h">${ICON.game(kindOf(next), 60)}<b>${nameOf(next)}</b></div>
      <div class="cs-next-d">${next.guide || GUIDE[next.type] || ''}</div>
      <div class="cs-go">${go}</div>
    </div>`;
  }

  function listHtml(stages, idx) {
    const rows = stages.map((s, i) => {
      const state = i < idx ? 'done' : i === idx ? 'now' : '';
      const mark = i < idx ? ICON('check', 20) : i + 1;
      const tag = i < idx ? '끝' : i === idx ? '지금' : '';
      return `<li class="cs-row ${state}"><span class="cs-mark">${mark}</span>${ICON.game(kindOf(s), 36)}<span class="cs-name">${nameOf(s)}</span>${tag ? `<em>${tag}</em>` : ''}</li>`;
    }).join('');
    return `<div class="cs-list"><div class="cs-list-t">오늘 할 게임 순서</div><ul>${rows}</ul></div>`;
  }

  const goButton = (id, next, isFirst, cls = '') =>
    `<button class="btn ic stick cs-btn ${cls}" id="${id}" style="--c:${ICON.tint(kindOf(next))}"><span>${isFirst ? '첫 번째 게임 시작하기' : '다음 게임 하러 가기'}</span>${ICON('next', 26)}</button>`;

  // ---------- 강아지 밥그릇 ----------
  const KIBBLE_ROWS = [[22, 9, 21, 99], [16.500, 8, 25, 95], [11, 6, 34, 86], [6, 4, 44, 76]];
  const KIBBLE = KIBBLE_ROWS.flatMap(([y, n, a, b], r) => Array.from({ length: n }, (_, i) => ({
    x: a + (b - a) * i / (n - 1), y: y + (i % 2) * 1.800, c: ['#B9763E', '#9A5B2C', '#CC8D4F'][(i + r) % 3],
  })));
  function bowlHtml(food, water) {
    const count = Math.round(KIBBLE.length * Math.max(0, Math.min(1, food)));
    const bits = KIBBLE.map((k, i) => `<g class="cs-bit${i < count ? '' : ' off'}"><circle cx="${k.x.toFixed(1)}" cy="${k.y}" r="6.400" fill="${k.c}" stroke="#6E3C17" stroke-width=".9"/><circle cx="${(k.x - 1.900).toFixed(1)}" cy="${k.y - 2}" r="1.700" fill="#FFF" opacity=".4"/></g>`).join('');
    const level = 26 - 6 * water;
    return `<svg class="cs-bowl" viewBox="0 0 120 66" aria-hidden="true">
      <defs><linearGradient id="csB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F0694F"/><stop offset="1" stop-color="#B93A28"/></linearGradient>
      <linearGradient id="csW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#BFE9FF"/><stop offset="1" stop-color="#4DA9E8"/></linearGradient>
      <clipPath id="csC"><path d="M0-20H120V20A50 11.500 0 0 1 10 20H0z"/></clipPath></defs>
      <ellipse cx="60" cy="60" rx="50" ry="5.500" fill="rgba(74,52,30,.2)"/>
      <ellipse cx="60" cy="20" rx="50" ry="11.500" fill="#7E2A1D"/>
      ${water > 0 ? `<g clip-path="url(#csC)"><ellipse cx="60" cy="${level}" rx="${43 + 3 * water}" ry="9" fill="url(#csW)"/><path d="M40 ${level - 2}q8-3.500 16 0M66 ${level + 1}q7-3 14 0" fill="none" stroke="#FFF" stroke-width="1.800" stroke-linecap="round" opacity=".85"/></g>` : ''}
      <g>${bits}</g>
      <path d="M10 20A50 11.500 0 0 0 110 20C109 46 98 60 60 60S11 46 10 20z" fill="url(#csB)"/>
      <path d="M10 20A50 11.500 0 0 0 110 20" fill="none" stroke="#FFB9A6" stroke-width="2.600"/>
      <path d="M19 35c2 9 7 14 14 17" fill="none" stroke="#FFF" stroke-width="3.400" stroke-linecap="round" opacity=".45"/>
      <g fill="#FFF3E4"><ellipse cx="60" cy="49.500" rx="6.400" ry="5"/><circle cx="51.500" cy="43.500" r="2.700"/><circle cx="57" cy="40.500" r="2.900"/><circle cx="63.500" cy="40.500" r="2.900"/><circle cx="69" cy="43.500" r="2.700"/></g>
    </svg>`;
  }
  function puppyLine(idx, total) {
    if (idx === 0) return '게임을 하나 끝낼 때마다<br>강아지 밥그릇이 채워져요';
    if (idx < MEAL_AT) return `${MEAL_AT - idx}개만 더 하면 강아지가 밥을 먹어요`;
    return idx === MEAL_AT ? '냠냠, 맛있게 먹고 있어요' : '마지막 게임까지 하면<br>물그릇이 가득 차요';
  }

  const frameList = (name, n) => Array.from({ length: n }, (_, i) => `assets/mala_frames/${name}_${i}.png`);
  const FRAMES = { IDLE: frameList('idle', 4), WALK: frameList('walk', 6), SNIFF: frameList('sniff', 5), EAT: ['assets/mala_frames/sniff_1.png', 'assets/mala_frames/sniff_2.png'] };

  // 강아지가 서 있기 · 걷기 · 냄새 맡기를 번갈아 한다. 화면이 바뀌면 스스로 멈춘다.
  function startPuppy(img, { wander }) {
    let state = 'IDLE', frame = 0, x = 0;
    const alive = () => document.body.contains(img);
    const pose = (next, dir = 1, to = x) => {
      state = next; frame = 0; x = to; img.style.transform = `translateX(${x}px) scaleX(${dir})`;
      Object.assign(img.dataset, { state: next, dir, x });     // 3D 강아지(puppy3d.js)가 이 값을 따라 움직인다
    };
    const draw = setInterval(() => {
      if (!alive()) return clearInterval(draw);
      frame = (frame + 1) % FRAMES[state].length;
      img.src = FRAMES[state][frame];
    }, 150);
    const think = wander ? setInterval(() => {
      if (!alive()) return clearInterval(think);
      const r = Math.random(), dir = Math.random() < .5 ? -1 : 1;
      if (r < .4) pose('WALK', dir, dir < 0 ? -(14 + Math.random() * 26) : Math.random() * 6);
      else if (r < .6) pose('SNIFF', 1, 0);
      else pose('IDLE', dir);
    }, 2000) : null;
    return { pose, stop: () => { clearInterval(draw); clearInterval(think); } };
  }

  // ---------- 엄마 화면 ----------
  function showWithPuppy(isFirst) {
    const { idx, stages } = session, next = stages[idx], total = stages.length;
    const mealTime = idx === MEAL_AT && !isFirst;
    const food = mealTime ? 1 : idx < MEAL_AT ? idx / MEAL_AT : 0;
    const water = idx > MEAL_AT ? (idx - MEAL_AT) / (total - MEAL_AT) : 0;
    const v = el(`
      <div class="fade cs cs-pup">
        <div class="cs-title" id="malaText">${isFirst ? '문제를 풀고 두뇌를 키워봐요!' : '잘하셨어요!'}</div>
        <div class="cs-status">${statusHtml(idx, total)}</div>
        <div class="cs-scene"><i class="cs-mat"></i><img id="malaImg" src="${FRAMES.IDLE[0]}" alt="강아지">${bowlHtml(food, water)}</div>
        <div class="cs-say" id="csSay">${puppyLine(idx, total)}</div>
        ${nextHtml(next, idx)}
        ${goButton('malaNextBtn', next, isFirst, 'orange')}
        <div class="panel cs-box">${listHtml(stages, idx)}</div>
      </div>`);
    app.appendChild(v);
    if (window.GLASS) GLASS.injectSessionTip(v, idx, total, isFirst);
    const img = v.querySelector('#malaImg'), btn = v.querySelector('#malaNextBtn');
    const puppy = startPuppy(img, { wander: !mealTime });
    if (mealTime) return playMeal(v, puppy, btn, next);
    bindOnce(btn, () => { beep(660); runGame(next, onGameDone); });
  }

  // 다섯 번째 게임 뒤: 밥을 다 먹고 나면 저절로 다음 게임으로 넘어간다
  function playMeal(v, puppy, btn, next) {
    btn.style.display = 'none';
    v.querySelector('.cs-go').innerHTML = '오늘은 아직 끝나지 않았어요.<br>잠시 뒤에 다음 게임이 시작돼요.';
    puppy.pose('EAT', 1, 0);
    const bits = [...v.querySelectorAll('.cs-bit:not(.off)')].reverse();
    bits.forEach((b, i) => setTimeout(() => b.classList.add('off'), 350 + i * 92));
    const bowl = v.querySelector('.cs-bowl');
    [500, 1300, 2100].forEach(ms => setTimeout(() => { if (v.isConnected) fx('munch', bowl); }, ms));
    setTimeout(() => {
      if (!v.isConnected) return;
      puppy.pose('IDLE');
      v.querySelector('#malaText').textContent = '밥을 다 먹었어요!';
      v.querySelector('#csSay').textContent = '이제 물도 마시고 싶대요';
      beep(700, 0.2);
      setTimeout(() => { if (v.isConnected) runGame(next, onGameDone); }, 2000);
    }, 3000);
  }

  // ---------- 아빠 · 다른 회원 화면 ----------
  const cheer = score => (score >= 90 ? '아주 잘하셨어요!' : score >= 70 ? '잘하셨어요!' : '끝까지 잘 해내셨어요!');
  function headHtml(prev, score, isFirst) {
    if (isFirst) return `<div class="cs-title">준비되셨나요?</div>`;
    const head = `<div class="cs-prev">${ICON.game(kindOf(prev), 40)}<span>${nameOf(prev)} 끝!</span></div>`;
    return head + (prev.domain === 'seq' ? '<div class="cs-pass">잘 외우셨어요!</div>' : `<div class="cs-score" style="color:${scoreColor(score)}">${score}<small>점</small></div><div class="cs-cheer">${cheer(score)}</div>`);
  }
  function showPlain(prevStage, prevScore, isFirst) {
    const { idx, stages } = session, next = stages[idx], total = stages.length;
    const v = el(`
      <div class="fade cs">
        <div class="panel cs-box cs-main">
          ${headHtml(prevStage, prevScore, isFirst)}
          <div class="cs-status">${statusHtml(idx, total)}</div>
          ${isFirst ? '<div class="cs-lead">아래 순서대로 끝까지 하나씩 해 봐요.</div>' : ''}
          ${nextHtml(next, idx)}
          ${goButton('goNext', next, isFirst)}
          ${listHtml(stages, idx)}
        </div>
      </div>`);
    app.appendChild(v);
    if (window.GLASS) GLASS.injectSessionTip(v, idx, total, isFirst);
    bindOnce(v.querySelector('#goNext'), () => runGame(next, onGameDone));
  }

  function bindOnce(btn, run) {
    let used = false;
    btn.addEventListener('click', () => { if (used) return; used = true; run(); });
  }

  function showTransition(prevStage, prevScore, isFirst) {
    clear();
    if (currentMember?.birthdate === '691105') showWithPuppy(isFirst);
    else showPlain(prevStage, prevScore, isFirst);
  }

  // 게임 화면 맨 위 줄
  function stageBar() {
    if (!session) return '';
    const { idx, stages } = session, s = stages[idx];
    const track = stages.map((_, i) => `<i class="${i < idx ? 'done' : (i === idx ? 'now' : '')}"></i>`).join('');
    return `<div class="stage-bar ${s.type}-bar"><span class="sb-name">${ICON(ICON.gameIcon(kindOf(s)), 26)}${nameOf(s)}</span><span>${idx === 0 ? `${stages.length}개 중 첫 번째` : `${stages.length}개 중 ${idx}개 끝냈어요`}</span><span class="stage-track" aria-hidden="true">${track}</span></div>`;
  }

  // ---------- 연습 한 판을 마쳤을 때 ----------
  function showPracticeResult(type, score) {
    if (window.PET && PET.setPlayingState) PET.setPlayingState(false);
    const todayLeft = window.GLASS && GLASS.todayDone && !GLASS.todayDone();
    clear();
    const v = el(`
      <div class="fade cs">
        <div class="panel cs-box cs-main">
          ${ICON.game(type, 72)}
          <div class="cs-prev">${nameOf(type)} 연습을 마쳤어요!</div>
          ${type === 'seq' ? '<div class="cs-pass">잘 외우셨어요!</div>' : `<div class="cs-score" style="color:${scoreColor(score)}">${score}<small>점</small></div><div class="cs-cheer">${cheer(score)}</div>`}
          <button class="btn btn-primary ic" id="practiceAgain">${ICON('retry', 28)}<span>다시 연습하기</span></button>
          <button class="btn btn-ghost ic" id="practiceHome">${ICON('home', 28)}<span>홈으로</span></button>
          ${todayLeft ? '<div class="cs-lead">오늘 할 게임은 아직 남아 있어요.<br>홈에서 <b>시작하기</b>를 눌러 주세요.</div>' : ''}
        </div>
      </div>`);
    app.appendChild(v);
    v.querySelector('#practiceAgain').addEventListener('click', () => playPractice(type));
    v.querySelector('#practiceHome').addEventListener('click', () => renderHome());
  }

  window.COURSE = { nameOf, kindOf, NAMES };
  Object.assign(window, { showTransition, stageBar, showPracticeResult });
})();
