// ==========================================================
// 날씨 (Open-Meteo 무료 예보 + 미세먼지, 키 필요 없음)
// 지금 날씨, 오늘 챙길 것, 미세먼지, 3시간 간격 예보, 7일 예보를 크게 보여준다.
// 도시는 고르거나 "지금 있는 곳"으로 정할 수 있고, 고른 곳은 이 기기에만 기억한다.
// ==========================================================
(function () {
  const CITY_KEY = 'wxCity';
  const CACHE_MS = 15 * 60e3;
  const CITIES = [
    ['서울', 37.5665, 126.978], ['부산', 35.1796, 129.0756], ['대구', 35.8714, 128.6014], ['인천', 37.4563, 126.7052],
    ['광주', 35.1595, 126.8526], ['대전', 36.3504, 127.3845], ['울산', 35.5384, 129.3114], ['세종', 36.48, 127.289],
    ['수원', 37.2636, 127.0286], ['고양', 37.6584, 126.832], ['성남', 37.42, 127.1265], ['용인', 37.2411, 127.1776],
    ['청주', 36.6424, 127.489], ['천안', 36.8151, 127.1139], ['전주', 35.8242, 127.148], ['포항', 36.019, 129.3435],
    ['창원', 35.228, 128.6811], ['춘천', 37.8813, 127.7298], ['강릉', 37.7519, 128.8761], ['제주', 33.4996, 126.5312],
  ].map(([name, lat, lon]) => ({ name, lat, lon }));

  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cache = new Map();

  function loadCity() {
    try {
      const c = JSON.parse(localStorage.getItem(CITY_KEY) || 'null');
      if (c && typeof c.name === 'string' && Number.isFinite(c.lat) && Number.isFinite(c.lon)) return c;
    } catch (e) { /* 저장소를 못 쓰면 서울 */ }
    return CITIES[0];
  }
  function saveCity(c) { try { localStorage.setItem(CITY_KEY, JSON.stringify(c)); } catch (e) { /* 무시 */ } }

  // WMO 날씨 코드 → [설명, 낮 그림, 밤 그림] (그림은 icons.js의 ICON.sky)
  const SKY = {
    0: ['맑음', 'sun', 'moon'], 1: ['대체로 맑음', 'sunCloud', 'moonCloud'], 2: ['구름 조금', 'sunCloud', 'moonCloud'], 3: ['흐림', 'cloud', 'cloud'],
    45: ['안개', 'fog', 'fog'], 48: ['짙은 안개', 'fog', 'fog'],
    51: ['약한 이슬비', 'sunRain', 'rain'], 53: ['이슬비', 'sunRain', 'rain'], 55: ['짙은 이슬비', 'rain', 'rain'], 56: ['어는 이슬비', 'rain', 'rain'], 57: ['어는 이슬비', 'rain', 'rain'],
    61: ['약한 비', 'sunRain', 'rain'], 63: ['비', 'rain', 'rain'], 65: ['강한 비', 'rain', 'rain'], 66: ['어는 비', 'rain', 'rain'], 67: ['어는 비', 'rain', 'rain'],
    71: ['약한 눈', 'snow', 'snow'], 73: ['눈', 'snow', 'snow'], 75: ['많은 눈', 'snow', 'snow'], 77: ['싸락눈', 'snow', 'snow'],
    80: ['소나기', 'sunRain', 'rain'], 81: ['소나기', 'rain', 'rain'], 82: ['강한 소나기', 'storm', 'storm'], 85: ['눈 소나기', 'snow', 'snow'], 86: ['눈 소나기', 'snow', 'snow'],
    95: ['천둥번개', 'storm', 'storm'], 96: ['우박 천둥번개', 'storm', 'storm'], 99: ['우박 천둥번개', 'storm', 'storm'],
  };
  function describe(code, isDay = 1) {
    const t = SKY[code] || ['알 수 없음', 'sunCloud', 'moonCloud'];
    return { text: t[0], kind: isDay ? t[1] : t[2] };
  }
  const isSnow = c => [71, 73, 75, 77, 85, 86].includes(c);

  // 우리나라 기준 미세먼지 등급
  function airGrade(v, kind) {
    if (!Number.isFinite(v)) return null;
    const cut = kind === 'pm10' ? [30, 80, 150] : [15, 35, 75];
    const g = v <= cut[0] ? 0 : v <= cut[1] ? 1 : v <= cut[2] ? 2 : 3;
    return { level: g, text: ['좋음', '보통', '나쁨', '매우 나쁨'][g], color: ['#1B64DA', '#0A7D4B', '#A85B00', '#C92A34'][g] };
  }

  async function fetchJson(url) {
    const res = await fetch(url, { signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function load(city) {
    const key = `${city.lat.toFixed(3)},${city.lon.toFixed(3)}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
    const q = `latitude=${city.lat}&longitude=${city.lon}&timezone=Asia%2FSeoul`;
    const [fc, air] = await Promise.all([
      fetchJson(`https://api.open-meteo.com/v1/forecast?${q}&forecast_days=7&wind_speed_unit=ms`
        + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day'
        + '&hourly=temperature_2m,weather_code,precipitation_probability,is_day'
        + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max'),
      fetchJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=pm10,pm2_5`).catch(() => null),
    ]);
    if (!fc || !fc.current || !fc.daily || !fc.hourly) throw new Error('날씨 형식 오류');
    const data = { fc, air };
    cache.set(key, { at: Date.now(), data });
    return data;
  }

  // 오늘 챙길 것: 그림 + 날씨 탭에 쓰는 문장(long) + 첫 화면에 쓰는 짧은 문장(short), 중요한 것부터
  function tips(fc, pm10, pm25) {
    const d = fc.daily, c = fc.current;
    const rain = d.precipitation_probability_max[0], tmin = d.temperature_2m_min[0], tmax = d.temperature_2m_max[0];
    const uv = d.uv_index_max[0], code = d.weather_code[0];
    const out = [];
    const add = (icon, long, short) => out.push({ icon, long, short });
    if (isSnow(code)) add('snow', '눈 소식이 있어요. 길이 미끄러우니 천천히 걸으세요.', '눈길 조심하세요');
    else if (rain >= 60) add('umbrella', '비 소식이 있어요. 우산을 꼭 챙기세요.', '우산을 꼭 챙기세요');
    else if (rain >= 30) add('umbrella', '비가 올 수도 있어요. 작은 우산을 챙기세요.', '작은 우산을 챙기세요');
    if (tmin <= 0) add('scarf', '영하로 내려가요. 목도리와 두꺼운 옷을 입으세요.', '영하예요. 따뜻하게 입으세요');
    else if (tmin <= 7) add('coat', '아침저녁으로 쌀쌀해요. 겉옷을 챙기세요.', '쌀쌀해요. 겉옷을 챙기세요');
    if (tmax >= 33) add('thermo', '아주 더워요. 한낮 외출은 피하고 물을 자주 드세요.', '아주 더워요. 물을 자주 드세요');
    else if (tmax >= 29) add('drop', '더운 날이에요. 물을 자주 드세요.', '더워요. 물을 자주 드세요');
    if (tmax - tmin >= 10) add('thermo', '낮과 밤 기온 차이가 커요. 얇은 옷을 겹쳐 입으세요.', '일교차가 커요. 겉옷을 챙기세요');
    if (uv >= 8) add('hat', '햇볕이 아주 강해요. 모자와 선크림을 챙기세요.', '햇볕이 아주 강해요. 모자를 쓰세요');
    else if (uv >= 6) add('hat', '햇볕이 강해요. 모자를 쓰세요.', '햇볕이 강해요. 모자를 쓰세요');
    if ((pm10 && pm10.level >= 2) || (pm25 && pm25.level >= 2)) add('mask', '미세먼지가 나빠요. 마스크를 쓰고 외출은 짧게 하세요.', '미세먼지가 나빠요. 마스크를 챙기세요');
    if (c.wind_speed_10m >= 9) add('wind', '바람이 강해요. 모자가 날아가지 않게 조심하세요.', '바람이 강해요');
    if (!out.length) add('walk', '걷기 좋은 날씨예요. 30분 산책 어떠세요?', '산책하기 좋은 날이에요');
    return out;
  }

  const hourLabel = (iso, todayYmd) => {
    const h = Number(iso.slice(11, 13));
    const ampm = h < 12 ? '오전' : '오후';
    const hh = h % 12 === 0 ? 12 : h % 12;
    return `${iso.slice(0, 10) !== todayYmd ? '내일 ' : ''}${ampm} ${hh}시`;
  };
  const dayLabel = (ymdStr, i) => {
    if (i === 0) return '오늘';
    if (i === 1) return '내일';
    const [y, m, d] = ymdStr.split('-').map(Number);
    return `${'일월화수목금토'[new Date(y, m - 1, d).getDay()]}요일`;
  };

  function injectStyle() {
    if (document.getElementById('weatherStyle')) return;
    const st = document.createElement('style');
    st.id = 'weatherStyle';
    st.textContent = `
      .wx{font-family:'Pretendard','Apple SD Gothic Neo','Noto Sans KR',sans-serif;color:#191F28;padding-top:6px;animation:wxFadeUp .32s cubic-bezier(.33,1,.68,1) both;}
      @keyframes wxFadeUp{from{opacity:0;transform:translate3d(0,10px,0);}to{opacity:1;transform:none;}}
      .wx-loc{display:flex;align-items:center;gap:8px;margin:6px 0 4px;}
      .wx-loc button{display:inline-flex;align-items:center;gap:7px;border:0;border-radius:999px;background:#F2F4F6;color:#333D4B;font-family:inherit;font-weight:700;font-size:18px;min-height:48px;padding:8px 18px;cursor:pointer;transition:transform .2s cubic-bezier(.33,1,.68,1),background-color .22s ease;}
      .wx-loc button:active,.wx-pick button:active{transform:scale(.95);}
      .wx-now{text-align:center;padding:10px 0 4px;animation:wxFadeUp .34s cubic-bezier(.33,1,.68,1) .03s both;}
      .wx-ic{line-height:1;}
      .wx-temp{font-size:64px;font-weight:800;letter-spacing:-2px;line-height:1.05;}
      .wx-desc{font-size:24px;font-weight:700;margin-top:4px;}
      .wx-meta{font-size:18px;line-height:1.5;color:#4E5968;margin-top:6px;text-wrap:balance;}
      .wx-card{background:#F9FAFB;border-radius:20px;padding:16px 16px;margin-top:14px;animation:wxFadeUp .36s cubic-bezier(.33,1,.68,1) .08s both;}
      .wx-h{font-size:20px;font-weight:800;margin-bottom:10px;}
      .wx-tip{display:flex;align-items:flex-start;gap:11px;text-align:left;font-size:18.5px;line-height:1.5;padding:6px 0;text-wrap:pretty;}
      .wx-tip i{flex:none;display:grid;place-items:center;width:42px;height:42px;margin-top:-4px;border-radius:14px;color:#1B64DA;background:#E6F0FF;}
      .wx-air{display:flex;gap:10px;}
      .wx-air div{flex:1;background:#fff;border-radius:16px;padding:12px 6px;text-align:center;}
      .wx-air b{display:block;font-size:22px;margin:4px 0 2px;white-space:nowrap;}
      .wx-air small{font-size:16px;color:#4E5968;}
      .wx-hours{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}
      .wx-hours div{background:#fff;border-radius:16px;padding:11px 3px;text-align:center;font-size:16px;color:#4E5968;white-space:nowrap;}
      .wx-hours .i{display:block;margin:4px 0 2px;}
      .wx-hours b{font-size:22px;color:#191F28;display:block;}
      .wx-hours .p{color:#1B64DA;font-weight:700;}
      .wx-day{display:flex;align-items:center;gap:6px;padding:9px 0;border-bottom:1px solid #E5E8EB;font-size:18px;}
      .wx-day:last-child{border-bottom:0;}
      .wx-day .n{width:62px;font-weight:700;white-space:nowrap;}
      .wx-day .i{width:36px;text-align:center;line-height:1;}
      .wx-day .r{width:54px;font-size:15px;color:#1B64DA;font-weight:700;white-space:nowrap;letter-spacing:-.3px;}
      .wx-day .lo{width:36px;text-align:right;color:#4E5968;}
      .wx-day .hi{width:36px;font-weight:800;}
      .wx-bar{flex:1;height:9px;border-radius:5px;background:#E5E8EB;position:relative;overflow:hidden;}
      .wx-bar i{position:absolute;top:0;bottom:0;border-radius:5px;background:linear-gradient(90deg,#64A8FF,#FF9F1C);transform-origin:left center;animation:wxBarIn .65s cubic-bezier(.22,1,.36,1) both;}
      @keyframes wxBarIn{from{transform:scaleX(.05);opacity:.3;}to{transform:scaleX(1);opacity:1;}}
      .wx-pick{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px;}
      .wx-pick button{border:0;border-radius:14px;background:#F2F4F6;color:#333D4B;font-family:inherit;font-weight:700;font-size:18px;height:52px;cursor:pointer;transition:transform .18s cubic-bezier(.22,1,.36,1),background-color .22s ease,color .22s ease;}
      .wx-pick button.on{background:#191F28;color:#fff;}
      .wx-pick .me{grid-column:1/-1;display:flex;align-items:center;justify-content:center;gap:8px;background:#1B64DA;color:#fff;}
      .wx-src{text-align:center;color:#6B7684;font-size:15px;padding:14px 0 70px;}
      .wx-brief-modal{max-width:400px;width:100%;max-height:92vh;overflow-y:auto;background:linear-gradient(180deg,#E9F4FF 0%,#FFFFFF 44%,#FFFBEF 100%);border-radius:28px;padding:20px 18px 18px;text-align:center;box-shadow:0 22px 48px rgba(15,23,42,.28);border:2px solid rgba(186,224,253,.85);color:#23303F;}
      .wx-brief-badge{display:inline-flex;align-items:center;gap:6px;padding:7px 17px;border-radius:999px;background:#D8EDFF;color:#0B4F86;font:400 18px/1.3 'Jua',sans-serif;margin-bottom:6px;}
      .wx-brief-ic{line-height:1;margin:6px 0;}
      .wx-brief-now{display:flex;align-items:center;justify-content:center;gap:16px;margin:6px 0 2px;text-align:left;}
      .wx-brief-temp{font:400 54px/1 'Jua',sans-serif;color:#1D2A3A;}
      .wx-brief-desc{font:400 24px/1.3 'Jua',sans-serif;color:#1D2A3A;margin-top:3px;text-wrap:balance;}
      .wx-brief-meta{display:flex;flex-wrap:wrap;justify-content:center;gap:2px 14px;font-size:18px;color:#42536A;margin-top:4px;}
      .wx-brief-meta span{white-space:nowrap;}
      .wx-brief-tips{background:#FFFFFF;border:1.5px solid #DCE7F2;border-radius:20px;padding:13px 14px 12px;margin:14px 0 14px;text-align:left;box-shadow:0 4px 12px rgba(15,23,42,.05);}
      .wx-brief-tip-h{font:400 19px/1.3 'Jua',sans-serif;color:#0B4F86;margin-bottom:7px;}
      .wx-brief-air{display:flex;flex-wrap:wrap;gap:8px;margin-top:9px;padding-top:11px;border-top:1.5px dashed #DCE7F2;font:400 17px/1.3 'Jua',sans-serif;}
      .wx-brief-air span{display:inline-flex;align-items:center;gap:6px;flex:1 1 auto;justify-content:center;padding:7px 10px;border-radius:14px;background:#F4F8FC;white-space:nowrap;}
      .wx-brief-btn{width:100%;border:0;border-radius:20px;padding:15px 16px 19px;font:400 23px/1.2 'Jua',sans-serif;color:#fff;background:linear-gradient(180deg,#2F7FD6,#1C5CAB);box-shadow:inset 0 2px 0 rgba(255,255,255,.28),inset 0 -6px 0 rgba(0,0,0,.2),0 8px 18px rgba(28,72,130,.26);cursor:pointer;touch-action:manipulation;transition:transform .1s ease;}
      .wx-brief-btn:active{transform:translateY(3px);}
    `;
    document.head.appendChild(st);
  }

  // 챙길 것 한 줄: 예전에 저장해 둔 글(문자열)도 읽을 수 있게 한다
  const tipParts = t => (t && typeof t === 'object' ? { icon: t.icon || 'walk', text: t.long || t.text || '' } : { icon: 'walk', text: ICON.plain(t) });
  const tipRow = t => { const p = tipParts(t); return `<div class="wx-tip"><i>${ICON(p.icon, 25)}</i><span>${esc(p.text)}</span></div>`; };

  function render(el, city, data) {
    const { fc, air } = data;
    const c = fc.current, d = fc.daily, h = fc.hourly;
    const now = describe(c.weather_code, c.is_day);
    const pm10 = air && air.current ? airGrade(air.current.pm10, 'pm10') : null;
    const pm25 = air && air.current ? airGrade(air.current.pm2_5, 'pm25') : null;
    const todayYmd = c.time.slice(0, 10);
    const i0 = Math.max(0, h.time.indexOf(`${c.time.slice(0, 13)}:00`));
    const slots = [1, 2, 3, 4, 5, 6].map(k => i0 + k * 3).filter(i => i < h.time.length);
    const lo = Math.min(...d.temperature_2m_min), hi = Math.max(...d.temperature_2m_max), span = Math.max(1, hi - lo);
    const r = v => Math.round(v);
    el.innerHTML = `<div class="wx">
      <div class="wx-loc"><button id="wxCityBtn" type="button">${ICON('pin', 21)}<span>${esc(city.name)}</span>${ICON('down', 16)}</button></div>
      <div class="wx-now">
        <div class="wx-ic">${ICON.sky(now.kind, 104)}</div>
        <div class="wx-temp">${r(c.temperature_2m)}°</div>
        <div class="wx-desc">${esc(now.text)}</div>
        <div class="wx-meta">최고 ${r(d.temperature_2m_max[0])}° · 최저 ${r(d.temperature_2m_min[0])}° · 체감 ${r(c.apparent_temperature)}°</div>
        <div class="wx-meta">습도 ${r(c.relative_humidity_2m)}% · 바람 ${c.wind_speed_10m.toFixed(1)}m/s · 비 올 확률 ${r(d.precipitation_probability_max[0] || 0)}%</div>
      </div>
      <div class="wx-card"><div class="wx-h">오늘 챙길 것</div>${tips(fc, pm10, pm25).map(tipRow).join('')}</div>
      ${pm10 || pm25 ? `<div class="wx-card"><div class="wx-h">미세먼지</div><div class="wx-air">
        ${pm10 ? `<div><small>미세먼지</small><b style="color:${pm10.color}">${ICON.mood(pm10.level, 27)} ${pm10.text}</b><small>${r(air.current.pm10)}㎍/㎥</small></div>` : ''}
        ${pm25 ? `<div><small>초미세먼지</small><b style="color:${pm25.color}">${ICON.mood(pm25.level, 27)} ${pm25.text}</b><small>${r(air.current.pm2_5)}㎍/㎥</small></div>` : ''}
      </div></div>` : ''}
      <div class="wx-card"><div class="wx-h">시간별 날씨</div><div class="wx-hours">
        ${slots.map(i => { const w = describe(h.weather_code[i], h.is_day ? h.is_day[i] : 1); return `<div>${hourLabel(h.time[i], todayYmd)}<span class="i">${ICON.sky(w.kind, 42)}</span><b>${r(h.temperature_2m[i])}°</b>${h.precipitation_probability[i] >= 20 ? `<span class="p">${ICON('umbrella', 16)} ${r(h.precipitation_probability[i])}%</span>` : '&nbsp;'}</div>`; }).join('')}
      </div></div>
      <div class="wx-card"><div class="wx-h">일주일 날씨</div>
        ${d.time.map((t, i) => { const w = describe(d.weather_code[i]); const a = (d.temperature_2m_min[i] - lo) / span * 100, b = (d.temperature_2m_max[i] - lo) / span * 100; return `<div class="wx-day"><span class="n">${dayLabel(t, i)}</span><span class="i">${ICON.sky(w.kind, 34)}</span><span class="r">${(d.precipitation_probability_max[i] || 0) >= 20 ? `${ICON('umbrella', 15)}${r(d.precipitation_probability_max[i])}%` : ''}</span><span class="lo">${r(d.temperature_2m_min[i])}°</span><span class="wx-bar"><i style="left:${a.toFixed(0)}%;right:${(100 - b).toFixed(0)}%"></i></span><span class="hi">${r(d.temperature_2m_max[i])}°</span></div>`; }).join('')}
      </div>
      <div class="wx-src">날씨 정보: Open-Meteo · 15분마다 새로 받아와요</div>
    </div>`;
    el.querySelector('#wxCityBtn').addEventListener('click', () => pick(el, city));
  }

  function pick(el, current) {
    el.innerHTML = `<div class="wx"><div class="wx-card" style="margin-top:6px;"><div class="wx-h">어느 곳 날씨를 볼까요?</div>
      <div class="wx-pick">
        <button class="me" type="button" data-me="1">${ICON('pin', 21)}<span>지금 있는 곳으로</span></button>
        ${CITIES.map(c => `<button type="button" class="${c.name === current.name ? 'on' : ''}" data-n="${esc(c.name)}">${esc(c.name)}</button>`).join('')}
      </div><div class="wx-meta" id="wxPickMsg" style="text-align:center;margin-top:10px;"></div></div><div class="wx-src"></div></div>`;
    el.querySelector('.wx-pick').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.n) { const c = CITIES.find(x => x.name === b.dataset.n); saveCity(c); mount(el); return; }
      const msg = el.querySelector('#wxPickMsg');
      if (!navigator.geolocation) { msg.textContent = '이 기기에서는 위치를 알 수 없어요. 도시를 골라 주세요.'; return; }
      msg.textContent = '위치를 찾고 있어요… (허용을 눌러 주세요)';
      navigator.geolocation.getCurrentPosition(
        pos => { saveCity({ name: '지금 있는 곳', lat: pos.coords.latitude, lon: pos.coords.longitude }); mount(el); },
        () => { msg.textContent = '위치를 알 수 없어요. 아래에서 도시를 골라 주세요.'; },
        { timeout: 10000, maximumAge: 30 * 60e3 },
      );
    });
  }

  function mount(el) {
    injectStyle();
    const city = loadCity();
    el.innerHTML = '<div class="nw-note">날씨를 불러오는 중이에요…</div>';
    load(city).then(data => { if (el.isConnected) render(el, city, data); })
      .catch(() => {
        if (!el.isConnected) return;
        el.innerHTML = '<div class="nw-note">지금은 날씨를 불러올 수 없어요.<br>잠시 뒤에 다시 눌러 주세요.</div><div style="text-align:center;margin-top:12px;"><button class="nw-chip" id="wxRetry" type="button">다시 불러오기</button></div>';
        el.querySelector('#wxRetry').addEventListener('click', () => mount(el));
      });
  }

  // ---------------- 첫 화면: 오늘 날씨 짧게 ----------------
  const BRIEF_KEY = 'wxBrief';
  const BRIEF_FRESH_MS = 15 * 60e3, BRIEF_MAX_MS = 60 * 60e3;
  const PREDICATE = {
    0: '맑아요', 1: '대체로 맑아요', 2: '구름이 조금 있어요', 3: '흐려요', 45: '안개가 껴요', 48: '안개가 짙어요',
    51: '이슬비가 내려요', 53: '이슬비가 내려요', 55: '이슬비가 내려요', 56: '얼어붙는 비가 내려요', 57: '얼어붙는 비가 내려요',
    61: '비가 조금 와요', 63: '비가 와요', 65: '비가 많이 와요', 66: '얼어붙는 비가 와요', 67: '얼어붙는 비가 와요',
    71: '눈이 조금 와요', 73: '눈이 와요', 75: '눈이 많이 와요', 77: '싸락눈이 와요',
    80: '소나기가 와요', 81: '소나기가 와요', 82: '소나기가 세차게 와요', 85: '눈이 오다 말다 해요', 86: '눈이 많이 와요',
    95: '천둥번개가 쳐요', 96: '천둥번개가 쳐요', 99: '천둥번개가 쳐요',
  };
  // 받침이 있으면 '은', 없으면 '는'
  const topic = w => { const ch = w.charCodeAt(w.length - 1); return w + (ch >= 0xAC00 && ch <= 0xD7A3 && (ch - 0xAC00) % 28 ? '은' : '는'); };

  function briefOf(city, data) {
    const { fc, air } = data;
    const d = fc.daily, c = fc.current, r = v => Math.round(v);
    const dailyCode = d.weather_code[0];
    const currentCode = Number.isFinite(c.weather_code) ? c.weather_code : dailyCode;
    const isPrecip = w => [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99].includes(w);
    // 오늘 날씨 헤드라인(dailyCode)에 이슬비·비·눈이 있으면 맵에도 동일하게 그 날씨가 표현되도록 동기화!
    const effectiveCode = isPrecip(currentCode) ? currentCode : dailyCode;
    const place = city.name === '지금 있는 곳' ? '이곳은' : topic(city.name);
    const pm10 = air && air.current ? airGrade(air.current.pm10, 'pm10') : null;
    const pm25 = air && air.current ? airGrade(air.current.pm2_5, 'pm25') : null;
    const tipList = tips(fc, pm10, pm25);
    return {
      city: city.name,
      at: Date.now(),
      code: effectiveCode,
      dailyCode,
      currentCode,
      temp: r(c.temperature_2m),
      feelsLike: r(c.apparent_temperature),
      tmax: r(d.temperature_2m_max[0]),
      tmin: r(d.temperature_2m_min[0]),
      rainProb: r(d.precipitation_probability_max[0] || 0),
      isDay: c.is_day !== undefined ? c.is_day : 1,
      tip: { icon: tipList[0].icon, text: tipList[0].short },
      tipsLong: tipList.slice(0, 2),
      pm10, pm25,
      title: `오늘 ${place} ${PREDICATE[effectiveCode] || '날씨를 알 수 없어요'}`,
      lines: [`지금 ${r(c.temperature_2m)}° · 최고 ${r(d.temperature_2m_max[0])}° · 최저 ${r(d.temperature_2m_min[0])}°`],
    };
  }

  function injectHomeBrief(homeView) {
    const hero = homeView.querySelector('.hero');
    const hello = hero && hero.querySelector('.hello'), sub = hero && hero.querySelector('.sub');
    if (!hello || !sub) return;
    const isFirstVisit = hello.textContent.includes('첫 방문');
    const orig = { hello: hello.innerHTML, sub: sub.innerHTML };
    const city = loadCity();
    const show = b => {
      if (!isFirstVisit) {
        const tip = b.tip && typeof b.tip === 'object' ? `<br>${ICON(b.tip.icon, 21)} ${esc(b.tip.text)}` : '';
        hello.innerHTML = `${ICON.sky(describe(b.code, b.isDay).kind, 36)}<span>${esc(ICON.plain(b.title))}</span>`;
        sub.innerHTML = b.lines.map(esc).join('<br>') + tip;
      }
      if (window.PET && typeof PET.onWeather === 'function') PET.onWeather(b);
    };
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(BRIEF_KEY) || 'null'); } catch (e) { saved = null; }
    const usable = saved && saved.city === city.name && Array.isArray(saved.lines) && Date.now() - saved.at < BRIEF_MAX_MS;
    const hasFullCode = usable && Number.isFinite(saved.code) && Number.isFinite(saved.dailyCode);
    if (usable) show(saved);
    else if (!isFirstVisit) { hello.innerHTML = `${ICON.sky('sunCloud', 36)}<span>오늘 날씨를 알아보고 있어요</span>`; sub.textContent = '잠깐만 기다려 주세요…'; }
    if (hasFullCode && Date.now() - saved.at < BRIEF_FRESH_MS) return;
    load(city).then(data => {
      const b = briefOf(city, data);
      try { localStorage.setItem(BRIEF_KEY, JSON.stringify(b)); } catch (e) { /* 무시 */ }
      if (hello.isConnected) show(b);
    }).catch(() => {
      // 날씨를 못 받으면 원래 인사로 되돌린다
      if (!usable && !isFirstVisit && hello.isConnected) { hello.innerHTML = orig.hello; sub.innerHTML = orig.sub; }
    });
  }

  function showBriefModal(opts = {}) {
    injectStyle();
    const prev = document.getElementById('wxBriefOverlay');
    if (prev) prev.remove();

    const city = loadCity();
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.id = 'wxBriefOverlay';
    ov.style.zIndex = '90';

    const renderBody = (b, isLoading = false) => {
      let bodyHtml = '';
      if (isLoading && !b) {
        bodyHtml = `
          <div class="wx-brief-ic">${ICON.sky('sunCloud', 96)}</div>
          <div class="wx-brief-desc">오늘 날씨를 불러오고 있어요</div>
          <div class="wx-brief-meta">잠시만 기다려 주세요</div>
        `;
      } else if (b) {
        const w = describe(Number.isFinite(b.code) ? b.code : 0, b.isDay !== undefined ? b.isDay : 1);
        const tipsArr = Array.isArray(b.tipsLong) && b.tipsLong.length ? b.tipsLong : [b.tip || '오늘도 건강하고 즐거운 하루 보내세요.'];
        const rainTxt = Number.isFinite(b.rainProb) ? `<span>${ICON('umbrella', 18)} 비 ${b.rainProb}%</span>` : '';
        const airChip = (name, g) => (g ? `<span style="color:${g.color}">${ICON.mood(Number.isFinite(g.level) ? g.level : 1, 23)} ${name} ${esc(g.text)}</span>` : '');
        const airHtml = (b.pm10 || b.pm25) ? `<div class="wx-brief-air">${airChip('미세먼지', b.pm10)}${airChip('초미세', b.pm25)}</div>` : '';
        bodyHtml = `
          <div class="wx-brief-now">
            ${ICON.sky(w.kind, 96)}
            <div><div class="wx-brief-temp">${Number.isFinite(b.temp) ? `${b.temp}°` : '--°'}</div><div class="wx-brief-desc">${esc(w.text)}</div></div>
          </div>
          <div class="wx-brief-meta"><span>최고 ${b.tmax}°</span><span>최저 ${b.tmin}°</span>${rainTxt}</div>
          <div class="wx-brief-tips">
            <div class="wx-brief-tip-h">오늘 챙길 것</div>
            ${tipsArr.map(tipRow).join('')}
            ${airHtml}
          </div>
        `;
      } else {
        bodyHtml = `
          <div class="wx-brief-ic">${ICON.sky('sunCloud', 96)}</div>
          <div class="wx-brief-desc">오늘도 건강한 하루 보내세요!</div>
          <div class="wx-brief-tips">${tipRow({ icon: 'coat', long: '나가실 때는 겉옷을 챙기세요.' })}</div>
        `;
      }
      const box = ov.querySelector('#wxBriefBody');
      if (box) box.innerHTML = bodyHtml;
    };

    ov.innerHTML = `
      <div class="wx-brief-modal fade">
        <div class="wx-brief-badge">${ICON('pin', 20)}<span>${esc(city.name)} · 오늘의 날씨</span></div>
        <div id="wxBriefBody"></div>
        <button type="button" class="wx-brief-btn" id="closeWxBriefBtn">확인했어요</button>
        ${typeof opts.onShowVerse === 'function' ? `<button type="button" class="alt-btn" id="wxToVerseBtn">${ICON('bible', 23)}<span>오늘의 말씀도 보기</span></button>` : ''}
      </div>
    `;

    let closed = false;
    const finish = (cb) => {
      if (closed) return;
      closed = true;
      const done = () => {
        if (typeof cb === 'function') cb();
        else if (typeof opts.onClose === 'function') opts.onClose();
      };
      if (typeof window.smoothRemove === 'function') window.smoothRemove(ov, done);
      else { ov.remove(); done(); }
    };

    ov.querySelector('#closeWxBriefBtn').addEventListener('click', () => finish());
    const altBtn = ov.querySelector('#wxToVerseBtn');
    if (altBtn) altBtn.addEventListener('click', () => finish(opts.onShowVerse));
    ov.addEventListener('click', (e) => { if (e.target === ov) finish(); });

    document.body.appendChild(ov);

    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(BRIEF_KEY) || 'null'); } catch (e) { saved = null; }
    const usable = saved && saved.city === city.name && Number.isFinite(saved.temp) && Date.now() - saved.at < BRIEF_MAX_MS;
    renderBody(usable ? saved : null, !usable);

    if (!usable || Date.now() - saved.at >= BRIEF_FRESH_MS) {
      load(city).then(data => {
        const b = briefOf(city, data);
        try { localStorage.setItem(BRIEF_KEY, JSON.stringify(b)); } catch (e) { /* 무시 */ }
        if (ov.isConnected) renderBody(b, false);
        if (window.PET && typeof PET.onWeather === 'function') PET.onWeather(b);
      }).catch(() => {
        if (ov.isConnected && !usable) renderBody(null, false);
      });
    }
    return true;
  }

  window.WEATHER = { mount, describe, airGrade, injectHomeBrief, showBriefModal };
})();
