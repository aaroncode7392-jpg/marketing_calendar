// ==========================================================
// 🎁 보상 무대에 쓰는 3D 모형 (window.REWARD3D_MODELS)
// 보물상자(뚜껑이 경첩으로 열림)와 리본 선물상자의 생김새만 만든다. 움직임·조명은 reward3d.js가 맡는다.
// ==========================================================
(function () {
  const W = 1.6, H = 0.74, D = 1.04, ARCH = 0.8;              // 보물상자 몸통 가로·높이·깊이, 뚜껑 둥근 정도
  const GOLD = '#F0AE33', LINING = '#6B1C3A';

  function create(THREE) {
    // ---------------- 그림(캔버스)으로 만드는 질감 ----------------
    function paint(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
    function texture(canvas, color = true) {
      const t = new THREE.CanvasTexture(canvas);
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4; return t;
    }
    const shade = (hex, k) => { const c = new THREE.Color(hex), hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, Math.min(0.95, Math.max(0.02, hsl.l * k))); return `#${c.getHexString()}`; };

    // 옻칠한 나무판: 판자 네 줄과 나뭇결. 울퉁불퉁한 정도(bump)도 같은 모양으로 만든다
    function plankMaps(base) {
      const rows = 4, w = 512, h = 256, rh = h / rows; let a = 7;
      const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
      const grain = Array.from({ length: 90 }, () => ({ y: rnd() * h, amp: 1 + rnd() * 3, f: 0.006 + rnd() * 0.02, p: rnd() * 6, o: 0.05 + rnd() * 0.16, light: rnd() < 0.35, t: 0.6 + rnd() * 1.3 }));
      const lines = (g, colorOf) => grain.forEach(l => { g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, l.y + Math.sin(x * l.f + l.p) * l.amp); g.strokeStyle = colorOf(l); g.lineWidth = l.t; g.stroke(); });
      const tones = Array.from({ length: rows }, () => 0.9 + rnd() * 0.2);
      const color = paint(w, h, g => {
        tones.forEach((k, i) => { const y = i * rh, s = g.createLinearGradient(0, y, 0, y + rh); s.addColorStop(0, shade(base, k * 1.16)); s.addColorStop(0.5, shade(base, k)); s.addColorStop(1, shade(base, k * 0.8)); g.fillStyle = s; g.fillRect(0, y, w, rh); });
        lines(g, l => (l.light ? `rgba(255,236,214,${l.o * 0.7})` : `rgba(20,6,4,${l.o})`));
        for (let i = 0; i <= rows; i++) { g.fillStyle = 'rgba(14,5,4,.72)'; g.fillRect(0, i * rh - 2.5, w, 5); g.fillStyle = 'rgba(255,240,220,.2)'; g.fillRect(0, i * rh + 2.5, w, 2); }
      });
      const bump = paint(w, h, g => {
        g.fillStyle = '#B4B4B4'; g.fillRect(0, 0, w, h);
        lines(g, l => (l.light ? `rgba(255,255,255,${l.o})` : `rgba(0,0,0,${l.o})`));
        for (let i = 0; i <= rows; i++) { g.fillStyle = '#101010'; g.fillRect(0, i * rh - 3, w, 6); }
      });
      return { map: texture(color), bumpMap: texture(bump, false) };
    }

    // 번호가 새겨진 금메달
    function medalTexture(label) {
      return texture(paint(256, 256, (g, w) => {
        const c = w / 2, s = g.createRadialGradient(c * 0.7, c * 0.6, 8, c, c, c); s.addColorStop(0, '#FFF1BF'); s.addColorStop(0.55, '#F6C24C'); s.addColorStop(1, '#C47F1B');
        g.fillStyle = s; g.fillRect(0, 0, w, w);
        g.strokeStyle = 'rgba(122,70,10,.65)'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c * 0.8, 0, 6.3); g.stroke();
        g.font = `400 ${label.length > 1 ? 110 : 158}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = 'rgba(255,248,220,.9)'; g.fillText(label, c + 3, c + 11); g.fillStyle = '#6B3507'; g.fillText(label, c, c + 7);
      }));
    }
    function softDot(inner, outer) {
      return texture(paint(128, 128, g => { const s = g.createRadialGradient(64, 64, 2, 64, 64, 64); s.addColorStop(0, inner); s.addColorStop(0.35, outer); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 128); }));
    }

    // ---------------- 모양 만들기 ----------------
    // 가까이 붙은 면끼리 빛이 이어지게 한다 (모서리는 또렷하게 남긴다)
    function smoothEdges(geo, limit = 0.72) {
      const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = new Float32Array(p.count * 3), faces = new Map();
      const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), key = i => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`;
      const normals = [];
      for (let i = 0; i < p.count; i += 3) {
        A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A);
        const f = new THREE.Vector3().crossVectors(B, C); normals.push(f);
        for (let k = 0; k < 3; k++) { const id = key(i + k); if (!faces.has(id)) faces.set(id, []); faces.get(id).push(f); }
      }
      const unit = new Map(); normals.forEach(f => unit.set(f, f.clone().normalize()));
      for (let i = 0; i < p.count; i++) {
        const mine = unit.get(normals[Math.floor(i / 3)]), sum = new THREE.Vector3();
        faces.get(key(i)).forEach(f => { if (unit.get(f).dot(mine) > limit) sum.add(f); });
        sum.normalize(); n[i * 3] = sum.x; n[i * 3 + 1] = sum.y; n[i * 3 + 2] = sum.z;
      }
      g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return g;
    }
    // 같은 재질끼리 한 덩어리로 합쳐 그리는 횟수를 줄인다
    function merge(list) {
      const parts = list.map(g => (g.index ? g.toNonIndexed() : g)), out = new THREE.BufferGeometry();
      ['position', 'normal', 'uv'].forEach(name => {
        const size = name === 'uv' ? 2 : 3, total = parts.reduce((s, g) => s + g.attributes.position.count, 0), data = new Float32Array(total * size); let at = 0;
        parts.forEach(g => { const src = g.attributes[name]; if (src) data.set(src.array, at); at += g.attributes.position.count * size; });
        out.setAttribute(name, new THREE.BufferAttribute(data, size));
      });
      return out;
    }
    const at = (g, x, y, z) => g.translate(x, y, z);
    // 모서리를 살짝 깎은 막대: 빛이 모서리를 따라 반짝인다
    function bar(w, h, d, r = 0.016) {
      const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, r - d / 2);
    }
    // 뚜껑을 감싸는 둥근 쇠띠
    function arch(inner, outer, width, r = 0.012) {
      const s = new THREE.Shape(); s.absellipse(0, 0, outer - r, (outer - r) * ARCH, 0, Math.PI, false, 0); s.absellipse(0, 0, inner + r, (inner + r) * ARCH, Math.PI, 0, true, 0); s.closePath();
      return smoothEdges(new THREE.ExtrudeGeometry(s, { depth: width - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 22 }).translate(0, 0, r - width / 2).rotateY(Math.PI / 2));
    }
    const rivet = (r = 0.027) => new THREE.SphereGeometry(r, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);   // 앞(+z)을 보는 못머리

    const goldMat = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.24, envMapIntensity: 1.35 });
    const glowTex = softDot('rgba(255,250,225,1)', 'rgba(255,196,84,.62)');
    const glowMat = () => new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    const slope = y => 0.93 + 0.07 * (y / H);                 // 몸통은 아래가 조금 좁다

    function bodyWood() {
      const g = new THREE.BoxGeometry(W, H, D).translate(0, H / 2, 0), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = slope(p.getY(i)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
      const idx = Array.from(g.index.array); idx.splice(12, 6); g.setIndex(idx); g.computeVertexNormals(); return g;      // 윗면은 뚫려 있다
    }
    function bodyGold() {
      const list = [], rim = (y, h, out) => { const k = slope(y), w = W * k + out * 2, d = D * k + out * 2; list.push(at(bar(w, h, 0.05), 0, y, d / 2 - 0.02), at(bar(w, h, 0.05), 0, y, 0.02 - d / 2), at(bar(d, h, 0.05).rotateY(Math.PI / 2), w / 2 - 0.02, y, 0), at(bar(d, h, 0.05).rotateY(Math.PI / 2), 0.02 - w / 2, y, 0)); };
      rim(H - 0.045, 0.09, 0.018); rim(0.055, 0.11, 0.022);
      [-1, 1].forEach(s => {
        [-1, 1].forEach(f => {
          list.push(at(bar(0.1, H, 0.1), s * (W * 0.965 / 2), H / 2, f * (D * 0.965 / 2)));                               // 모서리 기둥
          [0.13, H - 0.13].forEach(y => list.push(at(bar(0.23, 0.24, 0.05, 0.022), s * (W * slope(y) / 2 - 0.085), y, f * (D * slope(y) / 2 + 0.008))));
          list.push(at(new THREE.SphereGeometry(0.085, 14, 10), s * (W / 2 - 0.16), 0.005, f * (D / 2 - 0.15)));           // 발
        });
        const strap = at(bar(0.15, H, 0.045), s * 0.46, H / 2, D * 0.965 / 2 + 0.008); list.push(strap);
        [0.2, 0.37, 0.54].forEach(y => list.push(at(rivet(), s * 0.46, y, D * 0.965 / 2 + 0.03)));
        [0.13, H - 0.13].forEach(y => list.push(at(rivet(0.03), s * (W * slope(y) / 2 - 0.085), y, D * slope(y) / 2 + 0.032)));
        list.push(at(new THREE.TorusGeometry(0.13, 0.026, 10, 26).rotateY(Math.PI / 2), s * (W * 0.965 / 2 + 0.03), 0.38, 0));       // 옆 고리
        list.push(at(bar(0.12, 0.12, 0.06).rotateY(Math.PI / 2), s * (W * 0.965 / 2 + 0.005), 0.5, 0));
      });
      return merge(list);
    }
    function lidWood() {
      const r = D / 2, shell = new THREE.CylinderGeometry(r, r, W, 40, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), uv = shell.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * 1.5);                                         // 판자가 옆으로 눕도록 돌린다
      shell.rotateX(-Math.PI / 2); shell.scale(1, ARCH, 1);
      const half = new THREE.Shape(); half.absellipse(0, 0, r, r * ARCH, 0, Math.PI, false, 0); half.closePath();
      const caps = [-1, 1].map(s => { const c = new THREE.ShapeGeometry(half, 24), u = c.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / D + 0.5, u.getY(i) / H); return c.rotateY(s * Math.PI / 2).translate(s * W / 2, 0, 0); });
      return merge([shell, ...caps]);
    }
    function lidGold() {
      const r = D / 2, list = [], w = W + 0.036, d = D + 0.036;
      list.push(at(bar(w, 0.09, 0.05), 0, 0.045, d / 2 - 0.02), at(bar(w, 0.09, 0.05), 0, 0.045, 0.02 - d / 2), at(bar(d, 0.09, 0.05).rotateY(Math.PI / 2), w / 2 - 0.02, 0.045, 0), at(bar(d, 0.09, 0.05).rotateY(Math.PI / 2), 0.02 - w / 2, 0.045, 0));
      [-1, 1].forEach(s => {
        list.push(at(arch(r - 0.02, r + 0.03, 0.15), s * 0.46, 0, 0), at(arch(r - 0.03, r + 0.034, 0.12), s * (W / 2 - 0.035), 0, 0));
        [0.5, 0.95, 1.57, 2.19, 2.64].forEach(a => { const n = new THREE.Vector3(0, Math.sin(a) / ARCH, Math.cos(a)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); list.push(rivet().applyQuaternion(q).translate(s * 0.46, Math.sin(a) * (r + 0.028) * ARCH, Math.cos(a) * (r + 0.028))); });
      });
      list.push(at(bar(0.2, 0.3, 0.05, 0.02), 0, -0.02, D / 2 + 0.034), at(rivet(0.03), 0, 0.075, D / 2 + 0.056));               // 걸쇠
      return merge(list);
    }
    const shared = {};
    const once = (name, make) => shared[name] || (shared[name] = make());

    /** 보물상자. lacquer: 옻칠 색, label: 금메달 글자 */
    function chest({ lacquer, label }) {
      const wood = new THREE.MeshPhysicalMaterial({ ...plankMaps(lacquer), bumpScale: 1.6, roughness: 0.42, clearcoat: 0.75, clearcoatRoughness: 0.22 });
      const lining = new THREE.MeshStandardMaterial({ color: LINING, roughness: 0.95, side: THREE.BackSide, emissive: '#FFB347', emissiveIntensity: 0 });
      const root = new THREE.Group(), body = new THREE.Group(), lid = new THREE.Group(); root.add(body); body.add(lid);
      const mesh = (g, m, parent) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };
      mesh(once('bodyWood', bodyWood), wood, body); mesh(once('bodyGold', bodyGold), goldMat, body);
      const inside = mesh(once('inside', () => { const g = new THREE.BoxGeometry(W * 0.9, H * 0.9, D * 0.88).translate(0, H * 0.53, 0), idx = Array.from(g.index.array); idx.splice(12, 6); g.setIndex(idx); return g; }), lining, body); inside.castShadow = false;
      const medal = new THREE.Group(); medal.position.set(0, 0.35, D * slope(0.35) / 2 + 0.03); medal.rotation.x = -0.05; body.add(medal);
      mesh(once('medalEdge', () => merge([new THREE.CylinderGeometry(0.235, 0.25, 0.06, 44).rotateX(Math.PI / 2), new THREE.TorusGeometry(0.222, 0.026, 12, 48).translate(0, 0, 0.03)])), goldMat, medal);
      const face = new THREE.Mesh(once('medalFace', () => new THREE.CircleGeometry(0.203, 44)), new THREE.MeshStandardMaterial({ map: medalTexture(label), metalness: 0.35, roughness: 0.35 })); face.position.z = 0.034; medal.add(face);
      // 뚜껑은 뒤쪽 위 모서리를 축으로 열린다
      lid.position.set(0, H, -D / 2); const top = new THREE.Group(); top.position.z = D / 2; lid.add(top);
      mesh(once('lidWood', lidWood), wood, top); mesh(once('lidGold', lidGold), goldMat, top);
      const vault = mesh(once('lidInside', () => new THREE.CylinderGeometry(D / 2 - 0.045, D / 2 - 0.045, W - 0.1, 30, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, ARCH, 1)), lining, top); vault.castShadow = false;
      // 안에서 새어 나오는 빛: 입구를 채우는 빛과 뚜껑 틈의 빛
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.15, D * 1.2).rotateX(-Math.PI / 2), glowMat()); pool.position.y = H - 0.1; body.add(pool);
      const seam = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.35, 0.5), glowMat()); seam.position.set(0, H + 0.01, D / 2 + 0.07); body.add(seam);
      return {
        root, body, lid, height: H + D / 2 * ARCH,
        open(angle) { lid.rotation.x = -angle; },
        light(inner, crack) { pool.material.opacity = inner * 0.62; pool.visible = inner > 0.01; seam.material.opacity = crack; seam.visible = crack > 0.01; lining.emissiveIntensity = inner * 0.34; },
      };
    }

    /** 리본 달린 선물상자 (옷장 선물) */
    function gift({ paper = '#F3E3C8', ribbon = '#B9152F' } = {}) {
      const size = 1.3, tall = 0.92, dots = texture(paint(256, 256, g => { g.fillStyle = paper; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(196,140,44,.75)'; [[32, 32], [96, 96], [160, 32], [224, 96], [32, 160], [96, 224], [160, 160], [224, 224]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 7, 0, 6.3); g.fill(); }); }));
      dots.wrapS = dots.wrapT = THREE.RepeatWrapping; dots.repeat.set(1.4, 1.4);
      const paperM = new THREE.MeshPhysicalMaterial({ map: dots, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3 }), satin = new THREE.MeshPhysicalMaterial({ color: ribbon, roughness: 0.34, sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.4, side: THREE.DoubleSide });
      const lining = new THREE.MeshStandardMaterial({ color: '#9C6B4E', roughness: 0.95, side: THREE.BackSide, emissive: '#FFC98A', emissiveIntensity: 0 });
      const root = new THREE.Group(), body = new THREE.Group(), lid = new THREE.Group(); root.add(body); body.add(lid);
      const mesh = (g, m, parent) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };
      const box = new THREE.BoxGeometry(size, tall, size).translate(0, tall / 2, 0), idx = Array.from(box.index.array); idx.splice(12, 6); box.setIndex(idx); mesh(box, paperM, body);
      const inner = new THREE.BoxGeometry(size * 0.95, tall * 0.95, size * 0.95).translate(0, tall * 0.52, 0), idx2 = Array.from(inner.index.array); idx2.splice(12, 6); inner.setIndex(idx2); mesh(inner, lining, body).castShadow = false;
      mesh(merge([at(bar(0.24, tall, 0.02, 0.006), 0, tall / 2, size / 2 + 0.006), at(bar(0.24, tall, 0.02, 0.006), 0, tall / 2, -size / 2 - 0.006), at(bar(0.24, tall, 0.02, 0.006).rotateY(Math.PI / 2), size / 2 + 0.006, tall / 2, 0), at(bar(0.24, tall, 0.02, 0.006).rotateY(Math.PI / 2), -size / 2 - 0.006, tall / 2, 0)]), satin, body);
      lid.position.set(0, tall, -size / 2); const top = new THREE.Group(); top.position.z = size / 2; lid.add(top);
      const cap = size + 0.1; mesh(at(bar(cap, 0.24, cap, 0.03), 0, 0.1, 0), paperM, top);
      mesh(merge([at(bar(0.25, 0.25, cap + 0.02, 0.006), 0, 0.103, 0), at(bar(0.25, 0.25, cap + 0.02, 0.006).rotateY(Math.PI / 2), 0, 0.104, 0)]), satin, top);
      // 리본: 고리 두 쌍과 늘어진 끈, 가운데 매듭
      const strip = new THREE.Shape(); strip.moveTo(-0.13, -0.007); strip.lineTo(0.13, -0.007); strip.lineTo(0.13, 0.007); strip.lineTo(-0.13, 0.007); strip.closePath();
      const along = (points, closed) => smoothEdges(new THREE.ExtrudeGeometry(strip, { steps: 30, bevelEnabled: false, extrudePath: new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', 0.6) }), 0.6);
      const loops = []; [[1, 0.8], [-1, 0.8], [1, -0.5], [-1, -0.5]].forEach(([s, turn], i) => { const k = i < 2 ? 1 : 0.82; loops.push(along([[0, 0.02, 0], [s * 0.3 * k, 0.36 * k, 0], [s * 0.62 * k, 0.3 * k, 0], [s * 0.6 * k, 0.07, 0], [s * 0.28 * k, 0.02, 0]], true).rotateX(0.28).rotateY(turn * s)); });
      loops.push(along([[0, 0.05, 0.05], [0.16, 0.07, 0.28], [0.3, 0.02, 0.5]], false), along([[0, 0.05, 0.05], [-0.16, 0.07, 0.28], [-0.28, 0.02, 0.52]], false));
      const bow = new THREE.Group(); bow.position.y = 0.235; top.add(bow); mesh(merge(loops), satin, bow); const knot = mesh(new THREE.SphereGeometry(0.115, 20, 14).scale(1, 0.85, 1), satin, bow); knot.position.y = 0.08;
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(size * 1.25, size * 1.25).rotateX(-Math.PI / 2), glowMat()); pool.position.y = tall - 0.08; body.add(pool);
      const seam = new THREE.Mesh(new THREE.PlaneGeometry(size * 1.5, 0.55), glowMat()); seam.position.set(0, tall - 0.01, size / 2 + 0.09); body.add(seam);
      let flying = false; const lidParts = []; lid.traverse(o => { if (o.isMesh) lidParts.push(o); });
      return {
        root, body, lid, height: tall + 0.55,
        open(angle) { const a = Math.max(0, angle); if ((a > 0.3) !== flying) { flying = a > 0.3; lidParts.forEach(o => { o.castShadow = !flying; }); } lid.position.y = tall + a * 0.3 + a * a * 1.25; lid.position.z = -size / 2 - a * 0.35; lid.rotation.set(-a * 0.42, 0, a * 0.3); lid.visible = a < 1.85; },   // 뚜껑이 위로 휙 날아간다
        light(inside, crack) { pool.material.opacity = inside * 0.62; pool.visible = inside > 0.01; seam.material.opacity = crack; seam.visible = crack > 0.01; lining.emissiveIntensity = inside * 0.3; },
      };
    }

    return { chest, gift, goldMat, glowMat, softDot, paint, texture, bar, merge, smoothEdges };
  }

  window.REWARD3D_MODELS = { create };
})();
