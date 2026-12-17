// ==========================================================
// 🏙️ 편의점 가기 — 1인칭 3D 사거리 장면 (캔버스 3D)
// 세로형 화면(360×440)에서 도로·횡단보도·인도가 아래쪽을 넓게 채우도록 그린다.
// DIR_SCENE.drawScene(canvas, 편의점쪽, 시드, 카메라) 로 한 장면을 그린다.
// ==========================================================
(function () {
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  const IZ = 7.4, RW = 3.1;            // 사거리 중심 z=7.4, 도로 반폭 3.1 (폭 6.2)
  const STORE_TEXT = '24시 편의점';
  const SHOP_NAMES = ['여의도카페', '베이커리', '약국', '플라워', '서점', '문구'];
  const PALETTE = ['#F8FAFC', '#E0F2FE', '#FEF3C7', '#E2E8F0', '#DCFCE7', '#EDE9FE'];
  const AWNINGS = ['#EF4444', '#F59E0B', '#0EA5E9', '#16A34A', '#A855F7'];
  const CAR_COLS = ['#EF4444', '#F8FAFC', '#334155', '#FBBF24', '#0EA5E9'];

  // 사거리 배치표: 건물·나무·가로등·차. 같은 시드면 캔버스 그림과 3D가 똑같은 거리를 그린다
  function layout(storeSide, seed) {
    const R = mulberry(seed || 7);
    const pickCol = () => PALETTE[Math.floor(R() * PALETTE.length)];
    const pickShop = () => SHOP_NAMES[Math.floor(R() * SHOP_NAMES.length)];
    const isStore = side => storeSide === side;
    // 편의점은 간판이 화면 가장자리에서 잘리지 않도록 폭을 좁게 잡는다
    const buildings = [
      { x0: -11.2, x1: -4.9, z0: -3.5, z1: 2.9, h: 6.4, col: pickCol(), sign: pickShop(), signFace: 'E' },
      { x0: 4.9, x1: 11.2, z0: -3.5, z1: 2.9, h: 6.2, col: pickCol(), sign: pickShop(), signFace: 'W' },
      { x0: -9.4, x1: -4.9, z0: 11.9, z1: 18.4, h: 6.8, col: isStore('left') ? '#FFFFFF' : pickCol(), isStore: isStore('left'), sign: isStore('left') ? STORE_TEXT : pickShop(), signFace: 'S' },
      { x0: 4.9, x1: 9.4, z0: 11.9, z1: 18.4, h: 6.6, col: isStore('right') ? '#FFFFFF' : pickCol(), isStore: isStore('right'), sign: isStore('right') ? STORE_TEXT : pickShop(), signFace: 'S' },
      { x0: -10.5, x1: -4.9, z0: 20.8, z1: 27.8, h: 8.6, col: pickCol() },
      { x0: 4.9, x1: 10.5, z0: 20.8, z1: 27.8, h: 8.4, col: pickCol() },
      { x0: -3.8, x1: 3.8, z0: 27.5, z1: 33.0, h: 5.4, col: isStore('up') ? '#FFFFFF' : pickCol(), isStore: isStore('up'), sign: isStore('up') ? STORE_TEXT : '여의도공원', signFace: 'S' },
      { x0: -20.2, x1: -12.8, z0: 11.9, z1: 17.8, h: 7.2, col: pickCol(), sign: pickShop(), signFace: 'S' },
      { x0: -20.2, x1: -12.8, z0: -2.4, z1: 2.9, h: 6.4, col: pickCol() },
      { x0: -28.5, x1: -22.5, z0: 4.2, z1: 10.6, h: 5.6, col: isStore('left') ? '#FFFFFF' : pickCol(), isStore: isStore('left'), sign: isStore('left') ? STORE_TEXT : '여의도공원', signFace: 'E' },
      { x0: 12.8, x1: 20.2, z0: 11.9, z1: 17.8, h: 7.2, col: pickCol(), sign: pickShop(), signFace: 'S' },
      { x0: 12.8, x1: 20.2, z0: -2.4, z1: 2.9, h: 6.4, col: pickCol() },
      { x0: 22.5, x1: 28.5, z0: 4.2, z1: 10.6, h: 5.6, col: isStore('right') ? '#FFFFFF' : pickCol(), isStore: isStore('right'), sign: isStore('right') ? STORE_TEXT : '여의도공원', signFace: 'W' },
      { x0: -11.2, x1: -4.9, z0: -13.0, z1: -6.2, h: 6.8, col: pickCol(), sign: pickShop(), signFace: 'E' },
      { x0: 4.9, x1: 11.2, z0: -13.0, z1: -6.2, h: 6.6, col: pickCol(), sign: pickShop(), signFace: 'W' },
      { x0: -10.6, x1: -4.9, z0: -22.5, z1: -15.5, h: 8.0, col: pickCol() },
      { x0: 4.9, x1: 10.6, z0: -22.5, z1: -15.5, h: 7.8, col: pickCol() },
      { x0: -4.2, x1: 4.2, z0: -30.5, z1: -25.0, h: 5.8, col: '#F0F9FF', sign: '여의도역', signFace: 'N' },
    ];
    buildings.forEach(b => { b.awn = AWNINGS[Math.floor(R() * AWNINGS.length)]; });

    const trees = [
      { x: -4.1, z: 0.6 }, { x: 4.1, z: 0.6 },   // 처음 자리 바로 옆(시작 화면 밖) — 편의점 간판을 가리지 않게
      { x: -4.1, z: 19.6 }, { x: 4.1, z: 19.6 }, { x: -12.0, z: 11.4 }, { x: -12.0, z: 3.4 },
      { x: 12.0, z: 11.4 }, { x: 12.0, z: 3.4 }, { x: -4.1, z: -5.2 }, { x: 4.1, z: -5.2 },
      { x: -4.1, z: -14.2 }, { x: 4.1, z: -14.2 },
    ];
    const lamps = [{ x: -3.7, z: -1.6 }, { x: 3.7, z: 15.6 }, { x: -3.7, z: 24.0 }, { x: 3.7, z: -9.6 }, { x: -3.7, z: -18.8 }, { x: 3.7, z: 7.4 + RW + 2.2 }];
    const cars = [
      { x0: -2.95, x1: -1.15, z0: 13.2, z1: 17.4 }, { x0: 1.15, x1: 2.95, z0: -17.6, z1: -13.4 },
      { x0: -2.95, x1: -1.15, z0: -27.0, z1: -22.8 },
    ];
    cars.forEach(c => { c.col = CAR_COLS[Math.floor(R() * CAR_COLS.length)]; });
    return { buildings, trees, lamps, cars };
  }

  function drawScene(cv, storeSide, seed, camOpt) {
    const DPR = cv.__dpr || 1;
    const ctx = cv.getContext('2d'), W = cv.width / DPR, H = cv.height / DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const cam = Object.assign({ x: 0, y: 1.75, z: 0, yaw: 0 }, camOpt || {});
    const portrait = H > W;
    // 세로형은 시야를 넓히고 지평선을 위로 올려 바닥(도로·인도)이 화면 아래쪽을 넓게 채우게 한다
    const fov = W * (portrait ? 0.55 : 0.72), cx = W * 0.5, cy = H * (portrait ? 0.40 : 0.45);
    const cosY = Math.cos(cam.yaw), sinY = Math.sin(cam.yaw);
    const NEAR = 0.45;

    function toCam(wx, wy, wz) {
      const dx = wx - cam.x, dy = wy - cam.y, dz = wz - cam.z;
      return { x: dx * cosY - dz * sinY, y: dy, z: dx * sinY + dz * cosY };
    }
    function clipPoly(pts) {
      const out = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const aIn = a.z >= NEAR, bIn = b.z >= NEAR;
        if (aIn && bIn) out.push(b);
        else if (aIn && !bIn) {
          const t = (NEAR - a.z) / (b.z - a.z);
          out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: NEAR });
        } else if (!aIn && bIn) {
          const t = (NEAR - a.z) / (b.z - a.z);
          out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: NEAR });
          out.push(b);
        }
      }
      return out;
    }
    function proj(p) { return [cx + (p.x / p.z) * fov, cy - (p.y / p.z) * fov]; }
    function drawPoly3D(worldPts, fill, stroke) {
      const cp = clipPoly(worldPts.map(([x, y, z]) => toCam(x, y, z)));
      if (cp.length < 3) return null;
      const sp = cp.map(proj);
      ctx.beginPath();
      ctx.moveTo(sp[0][0], sp[0][1]);
      for (let i = 1; i < sp.length; i++) ctx.lineTo(sp[i][0], sp[i][1]);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
      return sp;
    }
    const flat = (x0, x1, z0, z1, y, fill) => drawPoly3D([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], fill);

    // ---------- 1) 하늘: 코발트 블루 + 햇살 + 뭉게구름 + 여의도 스카이라인 ----------
    let g = ctx.createLinearGradient(0, 0, 0, cy + 4);
    g.addColorStop(0, '#1D74F5'); g.addColorStop(0.58, '#56B4FF'); g.addColorStop(1, '#D8F3FF');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, cy + 4);

    const sunX = W * 0.78 - cam.yaw * (W * 0.42), sunY = cy * 0.26, sunR = 60 * (W / 360);
    const sunG = ctx.createRadialGradient(sunX, sunY, 3, sunX, sunY, sunR);
    sunG.addColorStop(0, 'rgba(255,253,230,.95)');
    sunG.addColorStop(0.35, 'rgba(254,240,138,.45)');
    sunG.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = sunG; ctx.fillRect(0, 0, W, cy + 4);

    const cloudShift = -cam.yaw * (W * 0.55);
    const clouds = [[W * .16, cy * .32, 24], [W * .50, cy * .40, 20], [W * .84, cy * .26, 23], [W * .32, cy * .60, 15], [W * .72, cy * .66, 13]];
    for (let k = -2; k <= 2; k++) {
      clouds.forEach(([bx, by, r]) => {
        const x = bx + cloudShift + k * W;
        if (x < -90 || x > W + 90) return;
        ctx.fillStyle = 'rgba(255,255,255,.94)';
        ctx.beginPath();
        ctx.arc(x, by, r, 0, 7); ctx.arc(x + r * .88, by + 4, r * .8, 0, 7); ctx.arc(x - r * .86, by + 5, r * .72, 0, 7);
        ctx.fill();
        ctx.fillStyle = 'rgba(186,230,253,.35)';
        ctx.beginPath(); ctx.ellipse(x, by + r * .48, r * 1.35, r * .35, 0, 0, 7); ctx.fill();
      });
    }

    // 여의도 원경 스카이라인 (63빌딩 황금빛 타워 + 유리 마천루)
    const skyShift = -cam.yaw * (W * 0.48), SK = cy / 112;
    for (let k = -2; k <= 2; k++) {
      const ox = skyShift + k * W;
      const towers = [
        [24, 34, 22, '#93C5FD'], [52, 52, 24, '#7DD3FC'], [82, 42, 18, '#A5B4FC'],
        [136, 62, 22, '#60A5FA'], [166, 78, 20, '#F59E0B', true],
        [194, 48, 24, '#93C5FD'], [254, 58, 24, '#60A5FA'], [286, 44, 20, '#7DD3FC'], [316, 64, 24, '#818CF8'],
      ];
      towers.forEach(([tx, th0, tw, col, is63]) => {
        const rx = tx + ox, th = th0 * SK;
        if (rx + tw < -10 || rx > W + 10) return;
        ctx.save();
        ctx.globalAlpha = is63 ? 0.58 : 0.42;
        if (is63) {
          const tg = ctx.createLinearGradient(rx, cy - th, rx + tw, cy);
          tg.addColorStop(0, '#FDE68A'); tg.addColorStop(0.5, '#F59E0B'); tg.addColorStop(1, '#B45309');
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.moveTo(rx + 3, cy - th); ctx.lineTo(rx + tw - 3, cy - th);
          ctx.lineTo(rx + tw, cy + 2); ctx.lineTo(rx, cy + 2);
          ctx.closePath(); ctx.fill();
        } else {
          ctx.fillStyle = col;
          ctx.fillRect(rx, cy - th, tw, th + 2);
          ctx.fillStyle = 'rgba(255,255,255,.35)';
          ctx.fillRect(rx + 3, cy - th + 4, tw * 0.35, th - 6);
        }
        ctx.restore();
      });
    }

    // ---------- 2) 바닥: 인도 → 연석 → 도로 → 차선·횡단보도 ----------
    const gg = ctx.createLinearGradient(0, cy, 0, H);
    gg.addColorStop(0, '#E7E2D5'); gg.addColorStop(1, '#CDC4AE');
    ctx.fillStyle = gg; ctx.fillRect(0, cy, W, H - cy);

    // 인도 보도블록 줄눈 (걸어갈 때 땅이 흘러가는 느낌을 주는 선)
    const skipBand = z => z > IZ - RW - 1.7 && z < IZ + RW + 1.7;
    for (let z = -32; z <= 40; z += 1.5) {
      if (skipBand(z)) continue;
      flat(-9.6, -(RW + 0.3), z, z + 0.04, 0.003, 'rgba(120,108,86,.30)');
      flat(RW + 0.3, 9.6, z, z + 0.04, 0.003, 'rgba(120,108,86,.30)');
    }
    for (let x = -32; x <= 32; x += 1.5) {
      if (x > -RW - 1.7 && x < RW + 1.7) continue;
      flat(x, x + 0.04, IZ + RW + 0.3, IZ + RW + 3.6, 0.003, 'rgba(120,108,86,.30)');
      flat(x, x + 0.04, IZ - RW - 3.6, IZ - RW - 0.3, 0.003, 'rgba(120,108,86,.30)');
    }
    // 연석(도로 옆 하얀 턱)
    flat(RW, RW + 0.3, -40, 44, 0.004, '#F4F1E8'); flat(-RW - 0.3, -RW, -40, 44, 0.004, '#F4F1E8');
    flat(-44, 44, IZ + RW, IZ + RW + 0.3, 0.004, '#F4F1E8'); flat(-44, 44, IZ - RW - 0.3, IZ - RW, 0.004, '#F4F1E8');

    // 도로 (남북 + 동서) 와 교차로 중앙
    flat(-RW, RW, -40, 44, 0, '#526071');
    flat(-44, 44, IZ - RW, IZ + RW, 0, '#526071');
    flat(-RW, RW, IZ - RW, IZ + RW, 0.005, '#5D6C7F');

    // 도로 가장자리 흰 선
    for (const s of [-1, 1]) {
      flat(s * (RW - 0.22) - 0.05, s * (RW - 0.22) + 0.05, -40, IZ - RW - 1.8, 0.008, 'rgba(255,255,255,.7)');
      flat(s * (RW - 0.22) - 0.05, s * (RW - 0.22) + 0.05, IZ + RW + 1.8, 44, 0.008, 'rgba(255,255,255,.7)');
      flat(-44, -RW - 1.8, IZ + s * (RW - 0.22) - 0.05, IZ + s * (RW - 0.22) + 0.05, 0.008, 'rgba(255,255,255,.7)');
      flat(RW + 1.8, 44, IZ + s * (RW - 0.22) - 0.05, IZ + s * (RW - 0.22) + 0.05, 0.008, 'rgba(255,255,255,.7)');
    }
    // 중앙 노란 점선
    for (let z = -34; z <= 36; z += 3.2) {
      if (z > IZ - RW - 1.4 && z < IZ + RW + 0.6) continue;
      flat(-0.11, 0.11, z, z + 1.6, 0.01, '#FDE047');
    }
    for (let x = -34; x <= 34; x += 3.2) {
      if (x > -RW - 1.4 && x < RW + 0.6) continue;
      flat(x, x + 1.6, IZ - 0.11, IZ + 0.11, 0.01, '#FDE047');
    }
    // 정지선
    flat(0.2, RW - 0.3, IZ - RW - 2.05, IZ - RW - 1.85, 0.011, 'rgba(255,255,255,.92)');
    flat(-RW + 0.3, -0.2, IZ + RW + 1.85, IZ + RW + 2.05, 0.011, 'rgba(255,255,255,.92)');
    // 횡단보도 (4방향)
    for (let i = -2; i <= 2; i++) {
      const s = i * 1.05;
      flat(s - 0.3, s + 0.3, IZ + RW + 0.25, IZ + RW + 1.45, 0.012, 'rgba(255,255,255,.94)');
      flat(s - 0.3, s + 0.3, IZ - RW - 1.45, IZ - RW - 0.25, 0.012, 'rgba(255,255,255,.9)');
      flat(-RW - 1.45, -RW - 0.25, IZ + s - 0.3, IZ + s + 0.3, 0.012, 'rgba(255,255,255,.94)');
      flat(RW + 0.25, RW + 1.45, IZ + s - 0.3, IZ + s + 0.3, 0.012, 'rgba(255,255,255,.94)');
    }

    // ---------- 3) 건물·나무·가로등·주차된 차 ----------
    const { buildings, trees, lamps, cars } = layout(storeSide, seed);

    // 건물 그림자 (햇살이 오른쪽 앞에서 비춰 그림자는 왼쪽·뒤로 길게)
    buildings.forEach(b => {
      const dx = b.h * 0.30, dz = b.h * 0.12;
      drawPoly3D([[b.x0, 0.006, b.z1], [b.x1, 0.006, b.z1], [b.x1, 0.006, b.z0], [b.x1 - dx, 0.006, b.z0 - dz], [b.x0 - dx, 0.006, b.z0 - dz], [b.x0 - dx, 0.006, b.z1 - dz]], 'rgba(30,41,59,.16)');
    });

    // 화가 알고리즘: 건물·나무·가로등·차를 거리순으로 정렬해 그린다
    const dist = (x, z) => Math.hypot(x - cam.x, z - cam.z);
    const items = [
      ...buildings.map(b => ({ kind: 'b', b, dist: dist((b.x0 + b.x1) * 0.5, (b.z0 + b.z1) * 0.5) })),
      ...trees.map(tr => ({ kind: 't', tr, dist: dist(tr.x, tr.z) })),
      ...lamps.map(l => ({ kind: 'l', l, dist: dist(l.x, l.z) })),
      ...cars.map(c => ({ kind: 'c', c, dist: dist((c.x0 + c.x1) * 0.5, (c.z0 + c.z1) * 0.5) })),
    ];
    items.sort((a, b) => b.dist - a.dist);

    function drawTree3D(tr) {
      const base = toCam(tr.x, 0, tr.z);
      if (base.z < NEAR + 0.2) return;
      const top = toCam(tr.x, 2.75, tr.z);
      const [bx, by] = proj(base);
      const [, ty] = proj(top);
      const sc = fov / base.z;
      const r = Math.max(5, sc * 1.05);
      ctx.save();
      ctx.fillStyle = 'rgba(15,23,42,.18)';
      ctx.beginPath(); ctx.ellipse(bx - r * 0.3, by, r * 0.95, Math.max(2, r * 0.24), 0, 0, 7); ctx.fill();
      const tw = Math.max(2, sc * 0.22);
      ctx.fillStyle = '#78350F';
      ctx.fillRect(bx - tw * 0.5, ty + r * 0.45, tw, Math.max(2, by - (ty + r * 0.45)));
      ctx.fillStyle = '#15803D';
      ctx.beginPath(); ctx.arc(bx, ty + r * 0.15, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(bx - r * 0.42, ty + r * 0.08, r * 0.72, 0, 7);
      ctx.arc(bx + r * 0.42, ty + r * 0.05, r * 0.74, 0, 7);
      ctx.arc(bx, ty - r * 0.28, r * 0.76, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#86EFAC';
      ctx.beginPath(); ctx.arc(bx + r * 0.18, ty - r * 0.34, r * 0.36, 0, 7); ctx.fill();
      ctx.restore();
    }

    function drawLamp3D(l) {
      const base = toCam(l.x, 0, l.z);
      if (base.z < NEAR + 0.3) return;
      const [bx, by] = proj(base);
      const [tx, ty] = proj(toCam(l.x, 4.6, l.z));
      const armX = l.x > 0 ? l.x - 1.0 : l.x + 1.0;
      const [hx, hy] = proj(toCam(armX, 4.7, l.z));
      const sc = fov / base.z, lw = Math.max(1.5, sc * 0.1);
      ctx.save();
      ctx.strokeStyle = '#475569'; ctx.lineCap = 'round';
      ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.lineWidth = Math.max(1.2, lw * 0.7); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy - lw * 0.3); ctx.stroke();
      const hr = Math.max(2.5, sc * 0.26);
      const glow = ctx.createRadialGradient(hx, hy, 1, hx, hy, hr * 3);
      glow.addColorStop(0, 'rgba(254,240,138,.55)'); glow.addColorStop(1, 'rgba(254,240,138,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(hx, hy, hr * 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#F1F5F9'; ctx.beginPath(); ctx.ellipse(hx, hy, hr * 1.2, hr * 0.7, 0, 0, 7); ctx.fill();
      ctx.restore();
    }

    // 상자 하나(차 몸통 등): 보이는 옆면·윗면만 명암을 넣어 그린다
    function drawBox(x0, x1, z0, z1, y0, y1, sideCol, topCol) {
      const faces = [
        [cam.z < z0, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], 0],
        [cam.z > z1, [[x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1]], 0.1],
        [cam.x < x0, [[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]], 0.14],
        [cam.x > x1, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], 0.14],
      ];
      faces.forEach(([vis, pts, shade]) => {
        if (!vis) return;
        drawPoly3D(pts, sideCol, 'rgba(15,23,42,.22)');
        if (shade) drawPoly3D(pts, `rgba(15,23,42,${shade})`);
      });
      if (cam.y > y1) drawPoly3D([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], topCol || sideCol, 'rgba(15,23,42,.2)');
    }
    function drawCar3D(c) {
      drawBox(c.x0, c.x1, c.z0, c.z1, 0.2, 0.88, c.col);
      drawBox(c.x0 + 0.1, c.x1 - 0.1, c.z0 + 0.85, c.z1 - 0.95, 0.88, 1.38, '#7DD3FC', c.col);
      // 바퀴
      [[c.x0, c.z0 + 0.7], [c.x0, c.z1 - 0.7], [c.x1, c.z0 + 0.7], [c.x1, c.z1 - 0.7]].forEach(([wx, wz]) => {
        if ((wx === c.x0 && cam.x >= c.x0) || (wx === c.x1 && cam.x <= c.x1)) return;
        drawPoly3D([[wx, 0, wz - 0.32], [wx, 0, wz + 0.32], [wx, 0.42, wz + 0.32], [wx, 0.42, wz - 0.32]], '#1E293B');
      });
    }

    function drawFaceText(pts3D, label, bg, fg) {
      const sp = drawPoly3D(pts3D, bg);
      if (!sp || sp.length < 4) return;
      const xs = sp.map(p => p[0]), ys = sp.map(p => p[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      const bw = maxX - minX, bh = maxY - minY;
      if (bw < 18 || bh < 8) return;
      const fs = Math.max(9, Math.min(22, Math.min(bh * 0.7, bw / Math.max(2, label.length) * 1.05)));
      ctx.save();
      ctx.fillStyle = fg || '#FFFFFF';
      ctx.font = `900 ${fs.toFixed(1)}px 'Jua', sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, (minX + maxX) * 0.5, (minY + maxY) * 0.5);
      ctx.restore();
    }

    function drawBuildingFace(b, face, shade) {
      const { x0, x1, z0, z1, h } = b;
      let pts;
      if (face === 'S') pts = [[x0, 0, z0], [x1, 0, z0], [x1, h, z0], [x0, h, z0]];
      else if (face === 'N') pts = [[x1, 0, z1], [x0, 0, z1], [x0, h, z1], [x1, h, z1]];
      else if (face === 'W') pts = [[x0, 0, z1], [x0, 0, z0], [x0, h, z0], [x0, h, z1]];
      else pts = [[x1, 0, z0], [x1, 0, z1], [x1, h, z1], [x1, h, z0]];

      const sp = drawPoly3D(pts, b.col, 'rgba(15,23,42,.10)');
      if (!sp) return;
      if (shade > 0) drawPoly3D(pts, `rgba(15,23,42,${shade})`);

      const lerp3 = (pA, pB, u) => [pA[0] + (pB[0] - pA[0]) * u, pA[1] + (pB[1] - pA[1]) * u, pA[2] + (pB[2] - pA[2]) * u];
      const subQuad = (u0, u1, v0, v1) => {
        const b0 = lerp3(pts[0], pts[1], u0), b1 = lerp3(pts[0], pts[1], u1);
        return [[b0[0], h * v0, b0[2]], [b1[0], h * v0, b1[2]], [b1[0], h * v1, b1[2]], [b0[0], h * v1, b0[2]]];
      };
      // 옥상 테두리와 건물 아래 받침
      drawPoly3D(subQuad(0, 1, 0.955, 1), 'rgba(15,23,42,.26)');
      drawPoly3D(subQuad(0, 1, 0, 0.03), 'rgba(15,23,42,.16)');

      const showSign = b.sign && (b.signFace === face || b.isStore);
      const doorOpen = cam.doorOpen || 0;
      if (b.isStore && showSign) {
        // 24시 편의점: 밝은 실내 + 자동문(도착하면 양옆으로 열림) + 초록 큰 간판 + 주황 띠
        drawPoly3D(subQuad(0.06, 0.94, 0.02, 0.46), '#FEF9C3', 'rgba(15,23,42,.12)');
        if (doorOpen > 0.05) {
          const gap = 0.14 * doorOpen;
          drawPoly3D(subQuad(0.50 - gap, 0.50 + gap, 0.02, 0.42), '#FDE047');
          drawPoly3D(subQuad(0.34 - gap * 0.6, 0.50 - gap, 0.02, 0.42), '#93C5FD', 'rgba(15,23,42,.2)');
          drawPoly3D(subQuad(0.50 + gap, 0.66 + gap * 0.6, 0.02, 0.42), '#93C5FD', 'rgba(15,23,42,.2)');
        } else {
          drawPoly3D(subQuad(0.36, 0.64, 0.02, 0.42), '#93C5FD', 'rgba(15,23,42,.18)');
        }
        drawFaceText(subQuad(0.03, 0.97, 0.48, 0.80), STORE_TEXT, '#16A34A', '#FFFFFF');
        drawPoly3D(subQuad(0.03, 0.97, 0.80, 0.86), '#F97316');
      } else {
        if (showSign) {
          drawFaceText(subQuad(0.14, 0.86, 0.34, 0.47), b.sign, '#1E293B', '#FFFFFF');
          drawPoly3D(subQuad(0.10, 0.90, 0.29, 0.34), b.awn);            // 가게 차양
          drawPoly3D(subQuad(0.42, 0.58, 0.03, 0.26), '#334155');          // 문
          drawPoly3D(subQuad(0.12, 0.36, 0.06, 0.25), '#BAE6FD');          // 진열창
          drawPoly3D(subQuad(0.64, 0.88, 0.06, 0.25), '#BAE6FD');
        } else {
          for (let col = 0; col < 3; col++) {
            const u0 = 0.10 + col * 0.29, u1 = u0 + 0.21;
            drawPoly3D(subQuad(u0, u1, 0.14, 0.38), '#BAE6FD');
          }
        }
        const rows = h > 7.5 ? 3 : 2;
        for (let r = 0; r < rows; r++) {
          const v0 = 0.52 + r * (0.42 / rows), v1 = v0 + (0.30 / rows);
          for (let col = 0; col < 3; col++) {
            const u0 = 0.10 + col * 0.29, u1 = u0 + 0.21;
            drawPoly3D(subQuad(u0, u1, v0, v1), '#7DD3FC', 'rgba(255,255,255,.35)');
            drawPoly3D(subQuad(u0, u0 + 0.06, v0, v1), 'rgba(255,255,255,.45)');   // 유리 반사
          }
        }
      }
    }

    items.forEach((it) => {
      if (it.kind === 't') { drawTree3D(it.tr); return; }
      if (it.kind === 'l') { drawLamp3D(it.l); return; }
      if (it.kind === 'c') { drawCar3D(it.c); return; }
      const b = it.b;
      if (cam.z < b.z0) drawBuildingFace(b, 'S', 0.0);
      if (cam.z > b.z1) drawBuildingFace(b, 'N', 0.08);
      if (cam.x < b.x0) drawBuildingFace(b, 'W', 0.12);
      if (cam.x > b.x1) drawBuildingFace(b, 'E', 0.12);
    });
  }

  window.DIR_SCENE = { drawScene, layout, IZ, RW };
})();
