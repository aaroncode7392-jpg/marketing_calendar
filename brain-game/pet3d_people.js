// ==========================================================
// 🧍 로비 속 가족 3D (아빠 · 엄마 · 머털도사)
// 얼굴은 원래 그림(assets/pet/heads_atlas.png)을 볼록한 판에 입혀 닮은 모습을 그대로 지키고,
// 몸은 팔꿈치·무릎이 굽는 3D로 만든다. 자세는 pet3d.js 가 계산해서 pose(p) 로 넘겨준다.
// 단위 u: 키 200. 발바닥 y=0, 정면 +z. 모자·왕관은 WARDROBE 의 2D 그림을 얼굴 판에 함께 그린다.
// ==========================================================
(function () {
  const HEAD_W = 320, HEAD_H = 384, NECK = [160, 372];                     // 얼굴 판 한 장의 크기와 목이 놓이는 점
  // front/side: heads_atlas.png 칸 번호, neck: 원래 그림에서 목의 위치, art: 원래 그림 크기
  const LOOK = {
    '610708': { front: 0, side: 1, art: { front: [211, 480, 118, 234], side: [223, 480, 112, 233] }, px: 200 / 480, crownY: 14 },
    '691105': { front: 2, side: 3, art: { front: [206, 480, 103, 231], side: [231, 480, 116, 231] }, px: 200 / 480, crownY: 16 },
    mutul: { front: 4, side: 5, shut: 6, px: 200 / 360 },
  };
  const BODY = {
    '610708': { neck: 102, shoulder: [16.5, 91], hip: [8.4, 51], arm: [21.5, 21], leg: [22, 21.5], skin: '#F6C79C', hand: 5.4, armR: 4.9, legR: 6.2 },
    '691105': { neck: 103, shoulder: [15.5, 92], hip: [7.8, 51], arm: [21, 20.5], leg: [22, 21.5], skin: '#F8CFA8', hand: 5.0, armR: 4.6, legR: 7.4 },
    mutul: { neck: 89, shoulder: [18, 79], hip: [10, 40], arm: [21, 19], leg: [17, 16], skin: '#F6C89B', hand: 7.4, armR: 6.4, legR: 9.4 },
  };
  const PAD = { pad_cream: ['#F4EFE3', '#D8CFBD'], pad_sky: ['#86CBFF', '#4C9FE2'], pad_wine: ['#D9477A', '#9C1C48'], pad: ['#2B4A86', '#1A2F5C'] };

  function create(k, atlas, hooks) {
    const { THREE, V, mat, mesh, group, bake, ball, blob, rbox, boneGeo, setBone, joint, canvasTex } = k;

    // ---------------- 얼굴 판 ----------------
    function bulge(px) {
      const w = HEAD_W * px, h = HEAD_H * px, g = new THREE.PlaneGeometry(w, h, 22, 26), pos = g.attributes.position, cy = 126 * px, rx = 104 * px, ry = 132 * px;
      for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) + w / 2 - NECK[0] * px, y = pos.getY(i) - h / 2 + NECK[1] * px, d = 1 - (x / rx) * (x / rx) - ((y - cy) / ry) * ((y - cy) / ry); pos.setXYZ(i, x, y, d > 0 ? Math.sqrt(d) * 62 * px : 0); }
      return g;
    }
    function makeHead(id, parent) {
      const L = LOOK[id], g = group(parent), geo = bulge(L.px), views = {};
      ['front', 'side', 'shut'].forEach(v => {
        if (L[v] === undefined) return;
        const c = document.createElement('canvas'); c.width = HEAD_W; c.height = HEAD_H; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.03, side: THREE.DoubleSide })); m.renderOrder = 5; m.visible = false; g.add(m); views[v] = { c, t, m };
      });
      const shade = mesh(ball, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), [0, 48 * (L.px / (200 / 480)), -4], [30, 42, 22]); shade.receiveShadow = false; g.add(shade);   // 그림자만 드리우는 머리
      const paint = (t) => Object.keys(views).forEach(v => {
        const { c, t: tex } = views[v], x = c.getContext('2d'), cell = L[v]; x.clearRect(0, 0, HEAD_W, HEAD_H);
        x.drawImage(atlas, (cell % 4) * 256, Math.floor(cell / 4) * 256, 256, 256, NECK[0] - 128, NECK[1] - 246, 256, 256);
        if (L.art) {
          const [aw, ah, nx, ny] = L.art[v]; x.save(); x.translate(NECK[0] + aw / 2 - nx, NECK[1] + ah - ny);
          const r = hooks.wardrobe(x, id, { pH: ah, targetW: aw, footY: 0, outfit: 'short', isSideView: v === 'side', t, hatOnly: true }) || { crownOffsetY: 0, headCx: 0 };
          if (hooks.hasCrown(id)) hooks.crown(x, r.headCx || 0, -ah + L.crownY * 2.12 - r.crownOffsetY, 2.05, t);
          x.restore();
        }
        tex.needsUpdate = true;
      });
      return { g, paint, show(view, flip) { Object.keys(views).forEach(v => { views[v].m.visible = v === view; views[v].m.scale.x = flip ? -1 : 1; }); } };
    }

    // ---------------- 옷감 그림 ----------------
    const print = {
      '610708': () => canvasTex(256, 256, (c) => { c.fillStyle = '#22242A'; c.fillRect(0, 0, 256, 256); c.save(); c.translate(128, 134); c.fillStyle = '#7FE3B8'; [0.72, -0.72].forEach((a, i) => { c.save(); c.rotate(a); c.fillRect(-13, -66, 26, 132); if (i) { c.fillStyle = '#22242A'; c.fillRect(-13, -44, 26, 7); c.fillRect(-13, 36, 26, 7); c.fillStyle = '#5CC79B'; c.fillRect(-13, -66, 26, 20); c.fillStyle = '#7FE3B8'; } c.restore(); }); c.restore(); }),
      '691105': () => canvasTex(256, 256, (c) => { c.fillStyle = '#FBF9F4'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#33363F'; for (let y = 8; y < 256; y += 21) c.fillRect(0, y, 256, 8.5); c.translate(176, 88); c.fillStyle = '#3167C4'; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - 1.57; c.beginPath(); c.arc(Math.cos(a) * 12, Math.sin(a) * 12, 10.5, 0, 7); c.fill(); } c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 6.5, 0, 7); c.fill(); }),
    };
    // 옆으로 납작한 몸통. 그림은 앞에서 곧게 비춘 것처럼 입힌다
    function trunk(profile, flat, rings = 0, puff = 0) {
      const curve = new THREE.SplineCurve(profile.map(p => new THREE.Vector2(...p))).getPoints(48), y0 = profile[0][1], y1 = profile[profile.length - 1][1];
      if (rings) curve.forEach(p => { const f = (p.y - y0) / (y1 - y0); if (f > 0.04 && f < 0.94) p.x += Math.abs(Math.sin(f * Math.PI * rings)) * puff; });
      const g = new THREE.LatheGeometry(curve, 44, Math.PI), pos = g.attributes.position, uv = g.attributes.uv; let mx = 0; for (let i = 0; i < pos.count; i++) mx = Math.max(mx, Math.abs(pos.getX(i)));
      for (let i = 0; i < pos.count; i++) { uv.setXY(i, pos.getX(i) / (mx * 2) + 0.5, (pos.getY(i) - y0) / (y1 - y0)); pos.setZ(i, pos.getZ(i) * flat); }
      const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const x = n.getX(i), y = n.getY(i), z = n.getZ(i) / flat, l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); }
      return g;
    }

    // ---------------- 몸 ----------------
    function human(id) {
      const B = BODY[id], root = new THREE.Group(), torso = group(root), isMutul = id === 'mutul', isFather = id === '610708', H = B.hip[1], skin = mat(B.skin, { roughness: 0.55 });
      const wear = { short: group(torso), pad: group(torso) }, top = B.neck - H;
      const shirt = isMutul ? mat('#48505E', { roughness: 0.78 }) : mat('#ffffff', { map: print[id](), roughness: 0.82 }), sleeve = isMutul ? shirt : mat(isFather ? '#22242A' : '#E4E2DE', { roughness: 0.82 }), pants = mat(isMutul ? '#272C38' : isFather ? '#7CC3EA' : '#40699F', { roughness: 0.85 });
      if (!isMutul && !isFather) sleeve.map = canvasTex(32, 64, (c) => { c.fillStyle = '#FBF9F4'; c.fillRect(0, 0, 32, 64); c.fillStyle = '#33363F'; for (let y = 4; y < 64; y += 21) c.fillRect(0, y, 32, 9); });
      if (sleeve.map) sleeve.color.set('#ffffff');
      const w = isMutul ? 1.18 : isFather ? 1 : 0.94, coat = isMutul ? -9 : -1;
      const prof = [[0.5, coat], [15.6 * w, coat - 0.4], [17.6 * w + (isMutul ? 3 : 0), coat + 1.4], [16.9 * w, top * 0.28], [16.2 * w, top * 0.52], [17 * w, top * 0.72], [14.6 * w, top * 0.86], [8.6, top * 0.955], [6.6, top * 1.01]];
      wear.short.add(mesh(trunk(prof, 0.68), shirt)); torso.add(mesh(new THREE.CylinderGeometry(5.4, 6, 13, 20), skin, [0, top - 1, 0.6]));
      if (isMutul) {                                          // 주황 깃이 달린 도복
        const sash = mat('#F2701C', { roughness: 0.7 }), strip = (pts, r) => { const o = mesh(k.tube(pts, r, 30, 8), sash); o.scale.z = 1; return o; };
        wear.short.add(strip([[-8, top + 1, 5], [-3.5, top * 0.82, 13.6], [4, top * 0.55, 14.2], [10.5, top * 0.2, 13.8]].map(p => [-p[0], p[1], p[2]]), 2.7), strip([[-8, top + 1, 5], [-4, top * 0.86, 13], [0.5, top * 0.7, 14]], 2.7));
      } else { const rib = mat(isFather ? '#17181C' : '#33363F', { roughness: 0.8 }); wear.short.add(mesh(new THREE.TorusGeometry(7.1, 1.05, 10, 32), rib, [0, top * 0.985, 0], [1, 0.8, 1], [Math.PI / 2 + 0.1, 0, 0])); }
      const padM = mat('#8CC', { roughness: 0.42 }), padD = mat('#699', { roughness: 0.5 });
      if (!isMutul) {
        wear.pad.add(mesh(trunk([[0.5, -4], [17.5, -4.4], [19.6, -2], [19.4, top * 0.3], [19, top * 0.6], [18.4, top * 0.76], [15, top * 0.9], [9.6, top * 0.98], [8.4, top * 1.06]], 0.74, 5, 1.9), padM), mesh(new THREE.TorusGeometry(8.6, 3, 12, 32), padD, [0, top * 1.02, 0.4], [1, 0.86, 1], [Math.PI / 2 + 0.12, 0, 0]));
        wear.pad.add(mesh(rbox(1.5, top * 0.94, 1.2, 0.5), padD, [0, top * 0.45, 15.7]), mesh(rbox(19.5 * 2, 4, 28, 2), padD, [0, -3, 0], [0.98, 1, 1]));
      }
      const pelvis = mesh(blob(v => { v.x *= 15.6 * w; v.y *= 9.5; v.z *= 11; }, 36), pants); root.add(pelvis);

      const head = makeHead(id, root), arms = [-1, 1].map(s => arm(s)), legs = [-1, 1].map(s => leg(s));
      function arm(s) {
        const o = { s, a: V(0, 0, 0), b: V(0, 0, 0), c: V(0, 0, 0), pole: V(0, 0, 0) }, r = B.armR, long = isMutul;
        o.up = mesh(boneGeo(r * 1.06, r), long ? sleeve : skin); o.lo = mesh(boneGeo(r, r * 0.84), long ? sleeve : skin); o.el = mesh(ball, long ? sleeve : skin, [0, 0, 0], r * 1.0);
        o.cap = mesh(boneGeo(r * 1.62, r * (long ? 1.5 : 1.75)), sleeve); o.ball = mesh(ball, sleeve, [0, 0, 0], r * 1.62); o.cuff = long ? mesh(boneGeo(r * 1.28, r * 1.62), sleeve) : null;
        o.padUp = mesh(boneGeo(r * 1.72, r * 1.55, 2, 1.5), padM); o.padLo = mesh(boneGeo(r * 1.55, r * 1.35, 2, 1.4), padM); o.padEl = mesh(ball, padM, [0, 0, 0], r * 1.62); o.padBall = mesh(ball, padM, [0, 0, 0], r * 1.9);
        const h = o.hand = group(root), R = B.hand; h.add(mesh(blob(v => { v.x *= 0.8; v.y *= 0.95; v.z *= 0.9; }, 24), skin, [0, -R * 0.55, 0], R));
        for (let i = 0; i < 4; i++) h.add(mesh(ball, skin, [-s * R * 0.12, -R * 1.02, (i - 1.5) * R * 0.42], [R * 0.44, R * 0.46, R * 0.27]));
        h.add(mesh(ball, skin, [-s * R * 0.45, -R * 0.55, R * 0.62], [R * 0.3, R * 0.52, R * 0.3]));
        bake(h); o.round = [o.el, o.ball, o.padEl, o.padBall].map(m => [m, m.scale.x]); root.add(o.up, o.lo, o.el, o.cap, o.ball, o.padUp, o.padLo, o.padEl, o.padBall); if (o.cuff) root.add(o.cuff); return o;
      }
      function leg(s) {
        const o = { s, a: V(0, 0, 0), b: V(0, 0, 0), c: V(0, 0, 0), pole: V(s * 0.18, 0, 1) }, r = B.legR, bare = isFather, cloth = bare ? skin : pants;
        o.up = mesh(boneGeo(r * 1.1, r), cloth); o.lo = mesh(boneGeo(r * (bare ? 0.86 : 1), r * (bare ? 0.78 : 0.96)), cloth); o.kn = mesh(ball, cloth, [0, 0, 0], r * (bare ? 0.93 : 1.0)); if (bare) o.shorts = mesh(boneGeo(8.3, 9.4), pants);
        const f = o.foot = group(root), main = mat(isMutul ? '#3A2D28' : isFather ? '#5F93AE' : '#8A9099', { roughness: 0.6 }), sole = mat(isMutul ? '#241B18' : '#F3F1EC', { roughness: 0.7 }), z = isMutul ? 1.25 : 1;
        f.add(mesh(blob(v => { v.x *= 6.4; v.y *= 5.6; v.z *= 10.4; if (v.z > 0) v.y *= 1 - v.z * 0.035; if (v.y < -3) v.y = -3; }, 32), main, [0, -3.4, 3.4], z), mesh(blob(v => { v.x *= 6.8; v.y *= 2.1; v.z *= 10.9; if (v.y < -1) v.y = -1; }, 32), sole, [0, -6.6, 3.5], z));
        if (!isMutul) f.add(mesh(blob(v => { v.x *= 5.2; v.y *= 3.2; v.z *= 4; if (v.y < -1.6) v.y = -1.6; }, 24), sole, [0, -4.4, 10]), mesh(rbox(5, 0.9, 1.2, 0.4), sole, [0, 1.4, 4.6], 1, [0.5, 0, 0]), mesh(rbox(5, 0.9, 1.2, 0.4), sole, [0, 0.2, 7], 1, [0.5, 0, 0]));
        else f.add(mesh(new THREE.CylinderGeometry(7.4, 7.6, 4, 20), mat('#F1EFEA'), [0, 1.2, 0]));
        bake(f); root.add(o.up, o.lo, o.kn); if (o.shorts) root.add(o.shorts); return o;
      }

      // 손에 드는 것: 찻잔 · 게임기 (게임기는 두 손 사이에 놓인다)
      const cup = group(root), china = mat(isFather ? '#FFFFFF' : '#FFE3E8', { roughness: 0.25 }); cup.add(mesh(new THREE.CylinderGeometry(4.6, 3.9, 8.6, 24), china), mesh(new THREE.TorusGeometry(2.7, 0.85, 10, 20), china, [isFather ? 5.4 : -5.4, 0, 0]), mesh(new THREE.CylinderGeometry(4, 4, 0.5, 20), mat('#6B3F22', { roughness: 0.2 }), [0, 4.2, 0]), mesh(new THREE.CylinderGeometry(4.68, 4.5, 1.6, 24), mat(isFather ? '#3E8E7E' : '#E0637A'), [0, 1.2, 0]));
      const pad = group(root), lcd = new THREE.MeshBasicMaterial({ color: '#8FE0FF' }); pad.add(mesh(rbox(26, 18, 3, 1.4), mat('#1C2433', { roughness: 0.35 })), mesh(rbox(9, 19, 3.6, 1.7), mat('#1E90D8'), [-16.5, 0, 0]), mesh(rbox(9, 19, 3.6, 1.7), mat('#E8405A'), [16.5, 0, 0]), mesh(new THREE.PlaneGeometry(22, 14), lcd, [0, 0, -1.7], 1, [0, Math.PI, 0])); bake(cup); bake(pad);

      // 목도리: 옷장에서 고른 색과 무늬
      let scarf = null, scarfTails = [], lookKey = '';
      function dress(outfit, item) {
        const key = `${outfit}|${item ? item.id : ''}`; if (key === lookKey) return; lookKey = key;
        const p = PAD[outfit]; wear.pad.visible = Boolean(p); wear.short.visible = !p; if (p) { padM.color.set(p[0]); padD.color.set(p[1]); }
        arms.forEach(o => { [o.padUp, o.padLo, o.padEl, o.padBall].forEach(m => { m.visible = Boolean(p); }); [o.up, o.lo, o.el, o.cap, o.ball].forEach(m => { m.visible = !p; }); });
        if (scarf) { torso.remove(scarf); scarf = null; scarfTails = []; }
        if (item) makeScarf(item);
      }
      function makeScarf(item) {
        const c = item.colors || {}, big = item.size === 'oversize' ? 1.25 : item.size === 'slim' ? 0.8 : 1, len = item.length === 'long' ? 32 : item.length === 'short' ? 11 : 21;
        const tex = canvasTex(64, 128, (g, W, Hh) => {
          g.fillStyle = c.main || '#C33'; g.fillRect(0, 0, W, Hh); g.fillStyle = c.stripe || c.light || '#fff';
          if (item.pattern === 'stripe') for (let y = 8; y < Hh; y += 26) g.fillRect(0, y, W, 10); if (item.pattern === 'check') { g.globalAlpha = 0.5; for (let y = 0; y < Hh; y += 24) g.fillRect(0, y, W, 6); g.fillStyle = c.accent || c.dark || '#000'; for (let x = 6; x < W; x += 22) g.fillRect(x, 0, 6, Hh); g.globalAlpha = 1; } if (item.pattern === 'border') { g.strokeStyle = c.accent || '#FACC15'; g.lineWidth = 6; g.strokeRect(6, 6, W - 12, Hh - 12); }
          if (item.material === 'knit') { g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; for (let y = 0; y < Hh; y += 8) { g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, y + (x / 8 % 2 ? 4 : 0)); g.stroke(); } }
          if (item.length !== 'short') { g.fillStyle = c.fringe || c.accent || c.light || '#fff'; for (let x = 2; x < W; x += 10) g.fillRect(x, Hh - 12, 5, 12); }
        });
        const m = mat('#ffffff', { map: tex, roughness: item.material === 'silk' ? 0.35 : 0.9 }); scarf = group(torso, [0, top, 0]);
        scarf.add(mesh(new THREE.TorusGeometry(9.4, 3.7 * big, 14, 36), m, [0, 0.2, 0.6], [1.06, 0.9, 0.9], [Math.PI / 2 + 0.14, 0, 0]));
        const tail = (x, l, r, z) => { const t = group(scarf, [x, -2, z], [0.05, 0, r]); t.add(mesh(rbox(8.4 * big, l, 2.6, 1.2), m, [0, -l / 2, 0])); scarfTails.push({ t, r }); }; tail(4, len, 0.07, 14); if (item.length === 'long') tail(-3.5, len * 0.8, -0.1, 13);
      }

      const m4 = new THREE.Matrix4(), tmp = V(0, 0, 0), camQ = new THREE.Quaternion();
      // p: hip[xyz] hipR[xyz] spine[xyz] head[pitch,yaw,roll] hands[[xyz],[xyz]] feet[[xyz],[xyz]] toe[l,r] elbow[xyz] knee[xyz] cup game view flip headYaw
      function pose(p, t) {
        torso.position.set(...p.hip); torso.rotation.set(p.hipR[0] + p.spine[0], p.hipR[1] + p.spine[1], p.hipR[2] + p.spine[2]); torso.updateMatrix();
        pelvis.position.set(p.hip[0], p.hip[1] + 1.5, p.hip[2]); pelvis.rotation.set(...p.hipR); pelvis.updateMatrix(); m4.compose(tmp.set(...p.hip), pelvis.quaternion, V(1, 1, 1));
        arms.forEach((o, i) => {
          o.a.set(o.s * B.shoulder[0], B.shoulder[1] - H, 0).applyMatrix4(torso.matrix); o.c.set(...p.hands[i]); o.pole.set(o.s * p.elbow[0], p.elbow[1], p.elbow[2]);
          const stretch = joint(o.a, o.c, B.arm[0], B.arm[1], o.pole, o.b), thin = 1 / Math.sqrt(Math.max(1, stretch * 0.92)); setBone(o.up, o.a, o.b, thin); setBone(o.lo, o.b, o.c, thin); o.el.position.copy(o.b);
          tmp.lerpVectors(o.a, o.b, isMutul ? 1 : Math.min(0.86, 0.62 / Math.max(1, stretch * 0.8))); setBone(o.cap, o.a, tmp); o.ball.position.copy(o.a); if (o.cuff) { tmp.lerpVectors(o.b, o.c, 0.1); setBone(o.cuff, tmp, V(0, 0, 0).lerpVectors(o.b, o.c, 0.92)); }
          setBone(o.padUp, o.a, o.b); setBone(o.padLo, o.b, V(0, 0, 0).lerpVectors(o.b, o.c, 0.94)); o.padEl.position.copy(o.b); o.padBall.position.copy(o.a);
          if (p.lie > 0.9) [o.up, o.lo, o.el, o.cap, o.ball, o.cuff, o.padUp, o.padLo, o.padEl, o.padBall, o.hand].forEach(m => { if (m) m.scale.setScalar(0.001); });   // 이불 속의 팔은 감춘다
          else { o.hand.scale.setScalar(1); o.round.forEach(([m, size]) => m.scale.setScalar(size)); }
          o.hand.position.copy(o.c); tmp.subVectors(o.c, o.b).normalize(); o.hand.quaternion.setFromUnitVectors(V(0, -1, 0), tmp); if (p.grip) { o.hand.quaternion.slerp(camQ.setFromEuler(new THREE.Euler(Math.PI, 0, 0)), p.grip); }
        });
        legs.forEach((o, i) => {
          o.a.set(o.s * B.hip[0], -1, 0).applyMatrix4(m4); o.c.set(...p.feet[i]); o.pole.set(o.s * p.knee[0], p.knee[1], p.knee[2]); joint(o.a, o.c, B.leg[0], B.leg[1], o.pole, o.b); setBone(o.up, o.a, o.b); setBone(o.lo, o.b, o.c); o.kn.position.copy(o.b); if (o.shorts) { tmp.lerpVectors(o.a, o.b, 0.95); setBone(o.shorts, o.a, tmp); }
          o.foot.position.copy(o.c); o.foot.rotation.set(p.toe[i], o.s * 0.14 * (1 - p.lie), 0);
        });
        head.g.position.set(0, B.neck - H, 0).applyMatrix4(torso.matrix); head.g.rotation.set(p.head[0], p.headYaw + p.head[1], p.head[2]); tmp.set(0, 0, 8.5).applyEuler(head.g.rotation); head.g.position.add(tmp); head.show(p.view, p.flip);
        cup.visible = p.cup > 0.3; const h = arms[isFather ? 0 : 1].c; cup.position.set(h.x + (isFather ? 5 : -5), h.y - 1, h.z + 3); cup.rotation.x = -p.tip * 0.75;
        pad.visible = p.game > 0.3; pad.position.set((arms[0].c.x + arms[1].c.x) / 2, (arms[0].c.y + arms[1].c.y) / 2 - 2, (arms[0].c.z + arms[1].c.z) / 2 + 2); pad.rotation.x = 0.5; lcd.color.setHSL(0.52 + Math.sin(t * 1.7) * 0.1, 0.85, 0.72);
        scarfTails.forEach((s, i) => { s.t.rotation.z = s.r + Math.sin(t * 2 + i) * 0.05 + p.hipR[2]; s.t.rotation.x = 0.05 - p.spine[0]; });
      }
      return { id, root, pose, dress, paint: head.paint, cup, spec: B, neckOf: head.g };
    }
    return { human, BODY };
  }

  window.PET3D_PEOPLE = { create };
})();
