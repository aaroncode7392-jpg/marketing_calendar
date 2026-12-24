// ==========================================================
// 얼음 잠금: 오늘의 두뇌운동을 한 번 마치면 뉴스·라디오·영상이 열린다.
//  - 운동 전: 소식 화면이 반투명한 얼음으로 막혀 있고, 누르면 두뇌운동을 하라고 안내한다.
//  - 운동 후: 얼음을 탭하면 산산조각으로 깨지며(금, 파편, 충격파, 소리, 진동) 소식이 열린다.
// 하루에 한 번만 깨며, 매일 오전 6시에 다시 얼음이 생긴다.
// ==========================================================
(function () {
  const GATE_START = '2026-10-15'; // 이 날(오전 6시)부터 잠금이 적용된다 (그 전에는 모두 열려 있다)
  const DAY_START_HOUR = 6;         // 하루의 시작: 오전 6시
  const CRACK_MS = 140;
  const TOTAL_MS = 3200;

  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  // 오전 6시 전은 전날로 친다
  const dayOf = t => ymd(new Date(new Date(t).getTime() - DAY_START_HOUR * 3600e3));
  const today = () => dayOf(Date.now());
  const rand = (a, b) => a + Math.random() * (b - a);
  const memberKey = m => `glassDay:${(m && m.birthdate) || 'guest'}`;

  const api = { gateStart: GATE_START };

  function brokenToday(m = currentMember) {
    if (m && m.glassDay === today()) return true;
    try { return localStorage.getItem(memberKey(m)) === today(); } catch (e) { return false; }
  }
  function markBroken() {
    try { localStorage.setItem(memberKey(currentMember), today()); } catch (e) { /* 저장소를 못 쓰면 서버 기록만 사용 */ }
    if (currentMember) {
      currentMember.glassDay = today();
      if (typeof saveMember === 'function') saveMember();
    }
  }
  function sessionDoneToday(m = currentMember) {
    if (!m) return false;
    const t = today();
    const hit = ts => { const ms = new Date(ts).getTime(); return Number.isFinite(ms) && dayOf(ms) === t; };
    return (m.scoreLog || []).some(s => hit(s.ts)) || (m.completedLog || []).some(hit);
  }
  function isFreeBreakUser(m = currentMember) {
    const bd = String((m && (m.birthdate || m.id)) || '');
    return bd === '941128' || bd === '1128';
  }
  // 'open' 열림 · 'locked' 두뇌운동 전 · 'ready' 두뇌운동 끝, 얼음을 깰 차례
  function state(m = currentMember) {
    if (today() < api.gateStart) return 'open';
    if (brokenToday(m)) return 'open';
    if (isFreeBreakUser(m)) return 'ready';
    return sessionDoneToday(m) ? 'ready' : 'locked';
  }

  // ---------------- 사용 기록 (소식·라디오·유튜브를 실제로 쓰는지 보기 위함) ----------------
  const USAGE_CAP = 300;
  const lastTrack = {};
  function track(ev) {
    if (!currentMember || !ev) return;
    const now = Date.now();
    if (lastTrack[ev] && now - lastTrack[ev] < 60e3) return; // 같은 일은 1분에 한 번만
    lastTrack[ev] = now;
    currentMember.usageLog = [...(currentMember.usageLog || []), { ts: new Date(now).toISOString(), ev }].slice(-USAGE_CAP);
    if (typeof saveMember === 'function') saveMember();
  }

  // ---------------- 소리 ----------------
  function playBreakSound() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ac = new AC();
      if (ac.state === 'suspended') ac.resume();
      const master = ac.createGain(); master.gain.value = 0.9;
      const comp = ac.createDynamicsCompressor();
      master.connect(comp); comp.connect(ac.destination);
      const sr = ac.sampleRate;
      const noiseBuf = ac.createBuffer(1, Math.floor(sr * 1.2), sr);
      const nd = noiseBuf.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      const noise = (type, freq, start, dur, peak) => {
        const src = ac.createBufferSource(); src.buffer = noiseBuf;
        const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(peak, start + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        src.connect(f); f.connect(g); g.connect(master);
        src.start(start); src.stop(start + dur + 0.05);
      };
      const t0 = ac.currentTime + 0.01;
      // 쿵: 낮은 충격 + 쨍: 첫 균열
      const thump = ac.createOscillator(); const tg = ac.createGain();
      thump.frequency.setValueAtTime(150, t0); thump.frequency.exponentialRampToValueAtTime(42, t0 + 0.22);
      tg.gain.setValueAtTime(0.9, t0); tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
      thump.connect(tg); tg.connect(master); thump.start(t0); thump.stop(t0 + 0.35);
      noise('lowpass', 2200, t0, 0.22, 1.0);
      noise('highpass', 3500, t0, 0.12, 0.9);
      // 와사삭: 금이 퍼지는 소리
      for (let i = 0; i < 16; i++) noise('highpass', rand(2500, 6000), t0 + 0.02 + i * 0.022 + rand(0, 0.012), rand(0.03, 0.08), rand(0.15, 0.55));
      // 촤르르: 쏟아지는 얼음 조각 소리
      for (let i = 0; i < 55; i++) {
        const when = t0 + 0.14 + Math.pow(Math.random(), 1.5) * 1.7;
        const o = ac.createOscillator(); const g = ac.createGain();
        o.type = Math.random() < 0.5 ? 'triangle' : 'sine';
        o.frequency.value = rand(2200, 9500);
        const dur = rand(0.08, 0.45);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(rand(0.03, 0.13), when + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        o.connect(g); g.connect(master); o.start(when); o.stop(when + dur + 0.05);
      }
      // 반짝: 열렸다는 효과음
      [1046.5, 1318.5, 1568, 2093].forEach((fr, i) => {
        const when = t0 + 0.55 + i * 0.1;
        for (const det of [0, 6]) {
          const o = ac.createOscillator(); const g = ac.createGain();
          o.frequency.value = fr + det;
          g.gain.setValueAtTime(0.0001, when);
          g.gain.exponentialRampToValueAtTime(0.07, when + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, when + 0.7);
          o.connect(g); g.connect(master); o.start(when); o.stop(when + 0.75);
        }
      });
      setTimeout(() => { try { ac.close(); } catch (e) { /* 이미 닫힘 */ } }, 3500);
    } catch (e) { /* 소리가 안 나도 화면 효과는 계속 */ }
  }

  // ---------------- 파편 만들기 (거미줄 모양 금) ----------------
  function buildShards(W, H, ix, iy) {
    const RAYS = 18;
    const maxD = Math.max(Math.hypot(ix, iy), Math.hypot(W - ix, iy), Math.hypot(ix, H - iy), Math.hypot(W - ix, H - iy)) + 60;
    const base = Array.from({ length: RAYS }, (_, i) => (i / RAYS) * Math.PI * 2 + rand(-0.13, 0.13));
    const radii = [0, rand(26, 40)];
    while (radii[radii.length - 1] < maxD) radii.push(radii[radii.length - 1] * rand(1.3, 1.46) + rand(2, 12));
    const P = radii.map((r, k) => base.map(a => {
      if (k === 0) return [ix, iy];
      const rr = r * rand(0.9, 1.1), aa = a + rand(-0.05, 0.05);
      return [ix + rr * Math.cos(aa), iy + rr * Math.sin(aa)];
    }));
    const shards = [];
    for (let k = 0; k < radii.length - 1; k++) {
      for (let i = 0; i < RAYS; i++) {
        const j = (i + 1) % RAYS;
        const poly = k === 0 ? [P[0][i], P[1][i], P[1][j]] : [P[k][i], P[k][j], P[k + 1][j], P[k + 1][i]];
        const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
        if (Math.max(...xs) < -80 || Math.min(...xs) > W + 80 || Math.max(...ys) < -80 || Math.min(...ys) > H + 80) continue;
        const cx = xs.reduce((a, b) => a + b, 0) / xs.length, cy = ys.reduce((a, b) => a + b, 0) / ys.length;
        const dx = cx - ix, dy = cy - iy, d = Math.hypot(dx, dy) || 1;
        const speed = 900 * Math.exp(-d / 420) + 140 + rand(0, 160);
        shards.push({
          poly, cx, cy, rel: poly.map(p => [p[0] - cx, p[1] - cy]),
          vx: (dx / d) * speed * rand(0.7, 1.2), vy: (dy / d) * speed * rand(0.5, 1) - rand(80, 380),
          vr: rand(-6, 6), rot: 0, flip: rand(0, 6), flipV: rand(2, 9),
          delay: d / 3000 + rand(0, 0.04), glare: Math.random() < 0.45, tint: Math.random(),
        });
      }
    }
    return { shards, maxD };
  }

  function burst(parts, ix, iy, n, power) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(150, 1500) * power;
      parts.push({ x: ix + Math.cos(a) * rand(0, 40), y: iy + Math.sin(a) * rand(0, 40), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(0, 300),
        size: rand(2, 7), rot: rand(0, 6), vr: rand(-12, 12), life: rand(0.8, 1.9), age: 0, star: Math.random() < 0.28, hue: Math.random() < 0.6 ? 0 : rand(185, 215) });
    }
  }

  function drawStar(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.15, -r * 0.15, r, 0);
    ctx.quadraticCurveTo(r * 0.15, r * 0.15, 0, r); ctx.quadraticCurveTo(-r * 0.15, r * 0.15, -r, 0);
    ctx.quadraticCurveTo(-r * 0.15, -r * 0.15, 0, -r); ctx.fill();
  }

  // ---------------- 깨지는 연출 ----------------
  function shatter(ix, iy, pane, paper, done) {
    const W = window.innerWidth, H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cv = document.createElement('canvas');
    cv.className = 'gl-canvas';
    cv.width = Math.floor(W * dpr); cv.height = Math.floor(H * dpr);
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:290;pointer-events:all;';
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);
    const { shards, maxD } = buildShards(W, H, ix, iy);
    const parts = [];
    const app = document.getElementById('app');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    playBreakSound();
    if (navigator.vibrate) { try { navigator.vibrate([45, 25, 90, 25, 60, 25, 200]); } catch (e) { /* 진동 미지원 */ } }

    let start = null, cleared = false, burst2 = false, last = 0;
    function frame(ts) {
      if (start == null) { start = ts; last = ts; }
      const t = (ts - start) / 1000, dt = Math.min(0.05, (ts - last) / 1000); last = ts;
      ctx.clearRect(0, 0, W, H);

      // 흔들림 + 번쩍임
      if (app && !reduced) {
        const amp = t < 0.55 ? 18 * Math.pow(1 - t / 0.55, 2) : 0;
        app.style.transform = amp ? `translate(${rand(-amp, amp).toFixed(1)}px,${rand(-amp, amp).toFixed(1)}px)` : '';
      }
      if (t < 0.28) { ctx.fillStyle = `rgba(255,255,255,${(0.92 * (1 - t / 0.28)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }

      const tc = CRACK_MS / 1000;
      if (t < tc) {
        // 1단계: 충격점에서 금이 번개처럼 퍼진다
        const R = maxD * Math.pow(t / tc, 0.75);
        ctx.save();
        ctx.beginPath(); ctx.arc(ix, iy, R, 0, Math.PI * 2); ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2.2; ctx.shadowColor = 'rgba(160,210,255,1)'; ctx.shadowBlur = 10;
        for (const s of shards) { ctx.beginPath(); s.poly.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.stroke(); }
        ctx.restore();
      } else {
        if (!cleared) {
          cleared = true;
          if (pane) pane.remove();
          if (paper) { paper.classList.remove('gl-blur'); paper.classList.add('gl-reveal'); }
          burst(parts, ix, iy, 280, 1);
        }
        if (!burst2 && t > 0.5) { burst2 = true; burst(parts, W / 2, H * 0.3, 120, 0.7); }
        const ts2 = t - tc;

        // 충격파
        const ring = ts2 * 1900;
        if (ts2 < 0.5) {
          ctx.strokeStyle = `rgba(255,255,255,${(0.8 * (1 - ts2 / 0.5)).toFixed(3)})`; ctx.lineWidth = 8 * (1 - ts2 / 0.5) + 1;
          ctx.beginPath(); ctx.arc(ix, iy, ring, 0, Math.PI * 2); ctx.stroke();
        }

        // 2단계: 파편이 튀어 나가 떨어진다
        for (const s of shards) {
          const a = ts2 - s.delay;
          let x = s.cx, y = s.cy, rot = 0, sy = 1, alpha = 0.9;
          if (a > 0) {
            x += s.vx * a; y += s.vy * a + 0.5 * 2300 * a * a;
            rot = s.vr * a; sy = Math.max(0.12, Math.abs(Math.cos(s.flip + a * s.flipV)));
            alpha = Math.max(0, Math.min(0.9, (1.9 - a) / 0.7));
          }
          if (alpha <= 0 || y - s.cy > H * 1.6 + 400) continue;
          ctx.save();
          ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, sy);
          ctx.globalAlpha = alpha;
          ctx.beginPath(); s.rel.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
          ctx.fillStyle = s.tint < 0.5 ? 'rgba(220,238,255,0.30)' : 'rgba(190,220,255,0.26)'; ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.stroke();
          if (s.glare) {
            ctx.beginPath(); ctx.moveTo(s.rel[0][0], s.rel[0][1]); ctx.lineTo(s.rel[1][0], s.rel[1][1]); ctx.lineTo(s.rel[2][0], s.rel[2][1]); ctx.closePath();
            ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
          }
          ctx.restore();
        }

        // 반짝이는 가루
        ctx.globalCompositeOperation = 'lighter';
        for (const p of parts) {
          p.age += dt;
          if (p.age >= p.life) continue;
          p.vy += 1700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.vx *= 0.995;
          const al = Math.max(0, 1 - p.age / p.life);
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = al;
          ctx.fillStyle = p.hue ? `hsl(${p.hue},90%,78%)` : '#fff';
          if (p.star) drawStar(ctx, p.size * 2.4 * (0.6 + 0.4 * Math.sin(p.age * 30)));
          else ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
          ctx.restore();
        }
        ctx.globalCompositeOperation = 'source-over';
      }

      if (ts - start < TOTAL_MS) { requestAnimationFrame(frame); return; }
      if (app) app.style.transform = '';
      cv.remove();
      done();
    }
    requestAnimationFrame(frame);
  }

  // ---------------- 화면 ----------------
  function injectStyle() {
    if (document.getElementById('glassStyle')) return;
    const st = document.createElement('style');
    st.id = 'glassStyle';
    st.textContent = `
      .gl-blur{filter:blur(4px) saturate(1.06);}
      .gl-reveal{animation:glReveal .62s cubic-bezier(.22,.85,.35,1) both;}
      @keyframes glReveal{0%{transform:scale(1.03);filter:brightness(1.35) blur(6px);}60%{filter:brightness(1.08) blur(0);}100%{transform:none;filter:none;}}
      .gl-pane{position:fixed;inset:0;z-index:280;display:flex;align-items:center;justify-content:center;cursor:pointer;touch-action:pan-y;overflow:hidden;
        background:linear-gradient(125deg,rgba(240,248,255,.52) 0%,rgba(205,230,255,.36) 40%,rgba(245,250,255,.48) 70%,rgba(190,220,255,.34) 100%);
        backdrop-filter:blur(5px) saturate(1.2);-webkit-backdrop-filter:blur(5px) saturate(1.2);animation:glIn .34s cubic-bezier(.22,.85,.35,1) both;}
      .gl-pane.is-instant{animation:none !important;opacity:1;}
      .gl-peek{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;overflow:hidden;pointer-events:none;
        background:linear-gradient(125deg,rgba(240,248,255,.58) 0%,rgba(205,230,255,.42) 40%,rgba(245,250,255,.54) 70%,rgba(190,220,255,.38) 100%);
        backdrop-filter:blur(5px) saturate(1.2);-webkit-backdrop-filter:blur(5px) saturate(1.2);}
      @keyframes glIn{from{opacity:0;}to{opacity:1;}}
      @keyframes glOut{from{opacity:1;}to{opacity:0;}}
      .gl-pane.is-closing{pointer-events:none;animation:glOut .24s cubic-bezier(.22,1,.36,1) both;}
      .gl-pane.is-closing .gl-card{animation:glCardOut .22s cubic-bezier(.22,1,.36,1) both;}
      @keyframes glCardOut{from{opacity:1;transform:scale(1);}to{opacity:0;transform:scale(.94) translateY(8px);}}
      .gl-pane::before{content:'';position:absolute;inset:-20%;background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.55) 50%,transparent 60%);transform:translateX(-80%);animation:glSheen 3.8s ease-in-out infinite;pointer-events:none;}
      @keyframes glSheen{0%{transform:translateX(-80%);}55%,100%{transform:translateX(80%);}}
      .gl-pane::after{content:'';position:absolute;inset:8px;border:2px solid rgba(255,255,255,.7);border-radius:20px;box-shadow:inset 0 0 50px rgba(255,255,255,.4),0 0 24px rgba(255,255,255,.35);pointer-events:none;}
      .gl-pane.gl-thud{animation:glThud .45s ease;}
      @keyframes glThud{0%,100%{transform:none;}15%{transform:translateX(-9px) rotate(-.4deg);}35%{transform:translateX(8px) rotate(.4deg);}55%{transform:translateX(-5px);}75%{transform:translateX(3px);}}
      .gl-home{position:absolute;left:14px;top:14px;z-index:2;border:0;border-radius:12px;background:rgba(242,244,246,.92);color:#4E5968;font-family:'Pretendard','Apple SD Gothic Neo','Noto Sans KR',sans-serif;font-weight:700;font-size:17px;padding:10px 14px;cursor:pointer;transition:transform .18s cubic-bezier(.22,1,.36,1);}
      .gl-home{display:flex;align-items:center;gap:5px;min-height:48px;color:#2F3B47;background:#fff;box-shadow:0 2px 8px rgba(30,60,90,.2);}
      .gl-home .ico+span{margin-left:0;}
      .gl-plate{padding:24px 24px 26px;border-radius:28px;background:rgba(255,255,255,.93);box-shadow:0 12px 34px rgba(30,70,110,.26);text-wrap:balance;}
      .gl-home:active{transform:scale(.95);}
      .gl-center{position:relative;z-index:1;text-align:center;padding:0 24px;max-width:420px;font-family:'Pretendard','Apple SD Gothic Neo','Noto Sans KR',sans-serif;color:#191F28;text-shadow:0 1px 8px rgba(255,255,255,.9);}
      .gl-lock{font-size:76px;filter:drop-shadow(0 6px 14px rgba(0,0,0,.25));animation:glFloat 2.4s ease-in-out infinite;}
      @keyframes glFloat{0%,100%{transform:translateY(0);}50%{transform:translateY(-9px);}}
      .gl-sub{font-size:19px;font-weight:600;margin-top:8px;color:#3B4A58;}
      .gl-title{font-family:'Jua';font-size:29px;line-height:1.35;margin:12px 0 8px;}
      .gl-tap{font-size:23px;line-height:1.4;font-weight:800;color:#125A94;text-shadow:none;animation:glPulse 1.3s ease-in-out infinite;}
      @keyframes glPulse{0%,100%{transform:scale(1);}50%{transform:scale(1.08);}}
      .gl-hand{font-size:64px;display:block;margin-top:10px;animation:glTap 1.2s ease-in-out infinite;}
      @keyframes glTap{0%,100%{transform:translateY(0) scale(1);}50%{transform:translateY(-14px) scale(.92);}}
      .gl-card{background:rgba(255,255,255,.96);border-radius:24px;padding:24px 20px 20px;box-shadow:0 14px 40px rgba(0,0,0,.28);text-shadow:none;animation:glPop .4s cubic-bezier(.22,1,.36,1) both;}
      @keyframes glPop{from{opacity:0;transform:scale(.88) translateY(12px);}to{opacity:1;transform:none;}}
      .gl-card h3{font-family:'Jua';font-size:26px;margin:0 0 8px;line-height:1.3;}
      .gl-card p{font-size:18px;line-height:1.55;margin:0 0 16px;color:#4E5968;}
      .gl-btn{display:block;width:100%;border:0;border-radius:16px;padding:16px;font-family:inherit;font-weight:800;font-size:20px;cursor:pointer;background:#3182F6;color:#fff;transition:transform .18s cubic-bezier(.22,1,.36,1);}
      .gl-btn:active{transform:scale(.97);}
      .gl-btn.sub{background:#F2F4F6;color:#4E5968;margin-top:10px;font-weight:700;font-size:17px;padding:13px;}
      .gl-toast{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:295;background:#191F28;color:#fff;border-radius:999px;padding:14px 24px;font-family:'Pretendard','Apple SD Gothic Neo','Noto Sans KR',sans-serif;font-weight:800;font-size:19px;box-shadow:0 8px 24px rgba(0,0,0,.35);animation:glToast 3s cubic-bezier(.22,1,.36,1) both;white-space:nowrap;}
      @keyframes glToast{0%{opacity:0;transform:translate(-50%,-24px) scale(.9);}14%{opacity:1;transform:translate(-50%,0) scale(1);}84%{opacity:1;transform:translate(-50%,0) scale(1);}100%{opacity:0;transform:translate(-50%,-12px) scale(.96);}}
    `;
    document.head.appendChild(st);
  }

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'gl-toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3000);
  }

  // 얼음 하나를 만든다. opts: { paper, homeLabel, onHome, onGo, onBroken, demo }
  function dismissPane(pane, after) {
    if (!pane || !pane.isConnected) { if (after) after(); return; }
    if (pane.classList.contains('is-closing')) return;
    pane.classList.add('is-closing');
    setTimeout(() => {
      if (pane.isConnected) pane.remove();
      if (after) after();
    }, 240);
  }

  function createPane(mode, opts) {
    injectStyle();
    document.querySelectorAll('.gl-pane').forEach(p => p.remove());
    const pane = document.createElement('div');
    pane.className = opts.noAnim ? 'gl-pane is-instant' : 'gl-pane';
    pane.innerHTML = `<button class="gl-home" type="button">${opts.homeLabel || `${ICON('prev', 22)}<span>홈</span>`}</button><div class="gl-center"></div>`;
    document.body.appendChild(pane);
    const center = pane.querySelector('.gl-center');
    pane.querySelector('.gl-home').addEventListener('click', e => { e.stopPropagation(); opts.onHome(); });

    if (mode === 'locked') {
      center.innerHTML = `<div class="gl-plate"><div class="gl-lock">${ICON.game(['lock', '#3B6FA8'], 76)}</div><div class="gl-title">얼음으로 잠겨 있어요</div><div class="gl-sub">화면을 눌러 보세요</div></div>`;
      let asked = false;
      pane.addEventListener('click', () => {
        pane.classList.remove('gl-thud'); void pane.offsetWidth; pane.classList.add('gl-thud');
        if (navigator.vibrate) { try { navigator.vibrate(35); } catch (e) { /* 진동 미지원 */ } }
        if (asked) return;
        asked = true;
        if (!opts.demo) track('glass_locked_tap');
        center.innerHTML = `<div class="gl-card">
          <h3>두뇌운동을<br>먼저 해 주세요</h3>
          <p>오늘의 두뇌운동을 한 번만 마치면<br>뉴스·라디오·유튜브·날씨가 열려요.</p>
          <button class="gl-btn" id="glGo" type="button">두뇌운동 하러 가기</button>
          <button class="gl-btn sub" id="glBack" type="button">다음에 할게요</button>
        </div>`;
        center.querySelector('#glGo').addEventListener('click', e => { e.stopPropagation(); opts.onGo(); });
        center.querySelector('#glBack').addEventListener('click', e => { e.stopPropagation(); opts.onHome(); });
      });
    } else {
      const freePass = !opts.demo && isFreeBreakUser() && !sessionDoneToday();
      center.innerHTML = `<div class="gl-plate"><div class="gl-lock">${ICON.game(['hammer', '#2E7FB8'], 76)}</div><div class="gl-title">${freePass ? '얼음을 바로<br>깰 수 있어요!' : '오늘의 두뇌운동을<br>다 하셨어요!'}</div><div class="gl-tap">화면을 톡 눌러서<br>얼음을 깨 보세요</div><div class="gl-sub">깨면 뉴스·라디오·유튜브가 열려요</div></div><span class="gl-hand">${ICON('hand', 54)}</span>`;
      let broken = false;
      pane.addEventListener('click', e => {
        if (broken) return;
        broken = true;
        const ix = Number.isFinite(e.clientX) ? e.clientX : window.innerWidth / 2;
        const iy = Number.isFinite(e.clientY) ? e.clientY : window.innerHeight / 2;
        if (opts.onBroken) opts.onBroken();
        center.style.display = 'none';
        pane.querySelector('.gl-home').style.display = 'none';
        shatter(ix, iy, pane, opts.paper, () => {
          if (opts.paper) opts.paper.classList.remove('gl-reveal');
          toast(opts.demo ? '테스트 완료! 기록은 남지 않았어요' : '열렸어요! 마음껏 즐기세요');
        });
      });
    }
    return pane;
  }

  function peekHtml() {
    const st = state();
    if (st === 'open') return '';
    const freePass = isFreeBreakUser() && !sessionDoneToday();
    const body = st === 'locked'
      ? `<div class="gl-plate"><div class="gl-lock">${ICON.game(['lock', '#3B6FA8'], 76)}</div><div class="gl-title">얼음으로 잠겨 있어요</div><div class="gl-sub">화면을 눌러 보세요</div></div>`
      : `<div class="gl-plate"><div class="gl-lock">${ICON.game(['hammer', '#2E7FB8'], 76)}</div><div class="gl-title">${freePass ? '얼음을 바로<br>깰 수 있어요!' : '오늘의 두뇌운동을<br>다 하셨어요!'}</div><div class="gl-tap">화면을 톡 눌러서<br>얼음을 깨 보세요</div><div class="gl-sub">깨면 뉴스·라디오·유튜브가 열려요</div></div><span class="gl-hand">${ICON('hand', 54)}</span>`;
    return `<div class="gl-peek"><button class="gl-home" type="button">${ICON('prev', 22)}<span>홈</span></button><div class="gl-center">${body}</div></div>`;
  }

  // 소식 화면(wrap)에 얼음을 씌운다
  function mount(wrap, mountOpts = {}) {
    const st = state();
    if (st === 'open' || !wrap) return;
    track(st === 'ready' ? 'glass_seen_ready' : 'glass_seen_locked');
    const paper = wrap.querySelector('.nw-paper');
    if (paper) paper.classList.add('gl-blur');
    let timer = null;
    const pane = createPane(st, {
      paper,
      noAnim: !!(mountOpts && mountOpts.noAnim),
      onHome: () => { if (window.NEWS && NEWS.leave) NEWS.leave(); },
      onGo: () => { clearInterval(timer); dismissPane(pane, () => { if (typeof window.startSession === 'function') window.startSession(); }); },
      onBroken: () => { clearInterval(timer); markBroken(); track('glass_break'); },
    });
    // 화면을 떠나면 얼음도 함께 치운다
    timer = setInterval(() => { if (!wrap.isConnected) { clearInterval(timer); dismissPane(pane); } }, 300);
  }

  // 관리자용: 두뇌게임 없이 지금 화면 위에서 얼음을 띄워 본다 (기록은 남기지 않는다)
  function demo(mode) {
    const pane = createPane(mode, {
      demo: true,
      homeLabel: `${ICON('close', 22)}<span>닫기</span>`,
      onHome: () => dismissPane(pane),
      onGo: () => { dismissPane(pane, () => toast('미리보기라서 이동하지 않아요')); },
    });
  }

  // 두뇌운동 중 안내: 처음과 마지막 스테이지 앞에서 "하루 한 번 얼음을 깨서 보세요"
  function injectSessionTip(view, idx, total, isFirst) {
    if (!view || state() === 'open' || isFreeBreakUser()) return;
    if (!isFirst && idx !== total - 1) return;
    const tip = document.createElement('div');
    tip.className = 'ice-tip';
    tip.innerHTML = ICON('ice', 44) + (isFirst
      ? '<span><b>끝까지 하면 얼음이 깨져요!</b>뉴스·라디오·유튜브가 열려요.</span>'
      : '<span><b>이제 마지막 게임이에요!</b>끝나면 얼음을 깨러 가요.</span>');
    const btn = view.querySelector('#malaNextBtn, #goNext');
    if (btn && btn.parentNode) btn.parentNode.insertBefore(tip, btn); else view.appendChild(tip);
  }
  // 결과 화면 맨 위에 "얼음 깨러 가기" 버튼
  function injectResultButton(view) {
    if (!view || state() !== 'ready' || !(window.NEWS && NEWS.openFeed)) return;
    const b = document.createElement('button');
    b.className = 'rw-go ice'; b.type = 'button'; b.style.marginBottom = '14px';
    b.innerHTML = `${window.ICON ? ICON('ice', 40) : ''}<span>얼음 깨러 가기<small>깨면 뉴스·라디오·유튜브가 열려요</small></span>`;
    b.addEventListener('click', () => { track('glass_btn_result'); document.querySelectorAll('.overlay,.reward-overlay').forEach(o => o.remove()); NEWS.openFeed('right'); });
    view.insertBefore(b, view.firstChild);
  }

  const EV_TEXT = { feed_open: '소식 화면 열기', glass_seen_locked: '잠긴 얼음 봄', glass_locked_tap: '잠긴 얼음 누름', glass_seen_ready: '깰 수 있는 얼음 봄', glass_auto_after_reward: '보상 후 얼음화면 자동열림', glass_auto_after_measure: '측정 후 얼음화면 열림', glass_break: '얼음 깸', glass_btn_result: '결과화면 얼음 버튼', article: '기사 읽기', video_play: '유튜브 영상', radio_play: '라디오 듣기', tab_weather: '날씨 보기' };
  function usageHtml(member) {
    const since = Date.now() - 7 * 86400e3;
    const recent = (member.usageLog || []).filter(r => new Date(r.ts).getTime() >= since);
    if (!recent.length) return '<div style="font-size:14px;color:var(--ink-soft);margin-bottom:10px;">최근 7일 사용 기록이 없어요 (10/29부터 기록)</div>';
    const cnt = {};
    for (const r of recent) cnt[r.ev] = (cnt[r.ev] || 0) + 1;
    return `<div style="font-size:14px;margin-bottom:10px;line-height:1.7;"><b>최근 7일 사용</b><br>${Object.keys(EV_TEXT).filter(k => cnt[k]).map(k => `${EV_TEXT[k]} ${cnt[k]}회`).join(' · ')}</div>`;
  }

  const STATE_TEXT = { open: '열림', locked: '두뇌운동 전 (잠김)', ready: '두뇌운동 완료, 얼음 깰 차례' };
  function injectAdminPanel(detailView, member) {
    const before = today() < api.gateStart;
    const st = state(member);
    const stText = (st === 'ready' && isFreeBreakUser(member) && !sessionDoneToday(member))
      ? '바로 깨기 가능 (1128 패스)'
      : STATE_TEXT[st];
    const panel = document.createElement('div');
    panel.className = 'admin-panel';
    panel.innerHTML = `
      <div class="section-title">얼음 잠금 (매일 오전 6시에 새로 잠겨요)</div>
      <div style="font-size:15px;margin-bottom:12px;line-height:1.6;">
        ${before ? `${api.gateStart} 오전 6시부터 적용돼요. 지금은 모두 열려 있어요.<br>` : ''}
        오늘 상태: <b>${stText}</b>${member.glassDay === today() ? ' · 오늘 깸' : ''}
      </div>
      ${usageHtml(member)}
      <button class="btn" data-gl="ready" style="margin:0 0 8px;font-size:17px;padding:12px;">얼음 깨기 테스트 (두뇌게임 없이)</button>
      <button class="btn btn-ghost" data-gl="locked" style="margin:0 0 8px;font-size:16px;padding:11px;">잠긴 화면 미리보기</button>
      ${member.glassDay === today() ? '<button class="btn btn-ghost" data-gl="reset" style="margin:0;font-size:16px;padding:11px;">이 회원 오늘 얼음 다시 씌우기</button>' : ''}`;
    panel.addEventListener('click', async e => {
      const b = e.target.closest('[data-gl]'); if (!b) return;
      if (b.dataset.gl !== 'reset') { demo(b.dataset.gl); return; }
      member.glassDay = null;
      try { localStorage.removeItem(memberKey(member)); } catch (err) { /* 무시 */ }
      if (currentMember && currentMember.birthdate === member.birthdate) currentMember.glassDay = null;
      try { await saveMemberRaw(member); b.textContent = '다시 씌웠어요'; b.disabled = true; } catch (err) { b.textContent = '저장 실패, 다시 눌러 주세요'; }
    });
    const anchor = detailView.querySelector('#back2');
    if (anchor) anchor.parentNode.insertBefore(panel, anchor); else detailView.appendChild(panel);
  }

  api.state = state;
  api.isFreeBreakUser = isFreeBreakUser;
  api.peekHtml = peekHtml;
  api.track = track;
  api.injectSessionTip = injectSessionTip;
  api.injectResultButton = injectResultButton;
  api.mount = mount;
  api.demo = demo;
  api.injectAdminPanel = injectAdminPanel;
  api.todayDone = sessionDoneToday;
  api.today = today;
  window.GLASS = api;
})();
