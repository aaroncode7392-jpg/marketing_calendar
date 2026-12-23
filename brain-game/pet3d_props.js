// ==========================================================
// 🛋️ 로비(우리 집 거실) 3D 도구 + 가구 + 강아지
//   PET3D_KIT(THREE)            : 재료·둥근 상자·뼈대(두 마디 팔다리) 계산 같은 공용 도구
//   PET3D_PROPS.create(kit)     : 소파 · 턱걸이 철봉 · 이불 · 방석 · 말라뮤트
// 단위는 화면 그림(580×430)의 1픽셀. 정면은 +z, 바닥은 y=0.
// ==========================================================
(function () {
  window.PET3D_KIT = function (THREE) {
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const DOWN = V(0, -1, 0);
    const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.72 }, o));
    const mesh = (g, m, p = [0, 0, 0], s = 1, r = [0, 0, 0]) => {
      const o = new THREE.Mesh(g, m); o.position.set(...p); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s); o.rotation.set(...r);
      o.castShadow = o.receiveShadow = true; return o;
    };
    const group = (parent, p = [0, 0, 0], r = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); if (parent) parent.add(g); return g; };
    const ball = new THREE.SphereGeometry(1, 28, 20);
    // 공을 주물러 만든 덩어리. color(v) 를 주면 점마다 색을 칠한다
    const blob = (shape, seg = 40, color = null) => {
      const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.72), Math.PI / 2), pos = g.attributes.position, v = V(0, 0, 0), cols = color ? [] : null;
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (cols) { const c = color(v.clone()); cols.push(c.r, c.g, c.b); } shape(v); pos.setXYZ(i, v.x, v.y, v.z); }
      if (cols) g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      g.computeVertexNormals(); return g;
    };
    // 모서리가 둥근 상자. puff 를 주면 쿠션처럼 가운데가 부푼다
    const rbox = (w, h, d, r, puff = 0) => {
      const g = new THREE.BoxGeometry(w, h, d, 14, 10, 10), pos = g.attributes.position, v = V(0, 0, 0), c = V(0, 0, 0), R = Math.min(r, w / 2, h / 2, d / 2);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i); c.set(Math.min(w / 2 - R, Math.max(R - w / 2, v.x)), Math.min(h / 2 - R, Math.max(R - h / 2, v.y)), Math.min(d / 2 - R, Math.max(R - d / 2, v.z)));
        const nx = v.x / (w / 2), ny = v.y / (h / 2), nz = v.z / (d / 2); v.sub(c); if (v.lengthSq() > 0) v.setLength(R); v.add(c);
        if (puff) { v.x += Math.sign(nx) * (Math.abs(nx) > 0.99 ? 1 : 0) * puff * 0.4 * (1 - ny * ny) * (1 - nz * nz); v.y += (Math.abs(ny) > 0.99 ? Math.sign(ny) : 0) * puff * (1 - nx * nx) * (1 - nz * nz); v.z += (Math.abs(nz) > 0.99 ? Math.sign(nz) : 0) * puff * (1 - nx * nx) * (1 - ny * ny); }
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals(); return g;
    };
    const tube = (pts, r, seg = 24, rad = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, rad);
    // 뼈 하나: y=0 에서 y=-1 까지. 길이는 scale.y 로 늘인다
    const boneGeo = (r0, r1, rings = 0, puff = 0) => {
      const pts = [], n = rings ? rings * 6 : 6; for (let i = 0; i <= n; i++) { const k = i / n; pts.push(new THREE.Vector2(r1 + (r0 - r1) * k + (rings ? Math.abs(Math.sin(k * Math.PI * rings)) * puff : 0), -1 + k)); }
      return new THREE.LatheGeometry(pts, 20);
    };
    const q = new THREE.Quaternion(), dir = V(0, 0, 0);
    const setBone = (o, a, b, girth = 1) => { dir.subVectors(b, a); const len = dir.length() || 0.001; o.position.copy(a); o.quaternion.copy(q.setFromUnitVectors(DOWN, dir.divideScalar(len))); o.scale.set(girth, len, girth); };
    // 두 마디 팔다리: 뿌리 a 와 끝 c, 굽는 쪽 pole 로 가운데 관절을 구한다. 멀면 살짝 늘어난다
    const ab = V(0, 0, 0), side = V(0, 0, 0);
    const joint = (a, c, l1, l2, pole, out) => {
      ab.subVectors(c, a); const d = Math.max(0.01, ab.length()), k = Math.max(1, d / (l1 + l2) * 1.002), A = l1 * k, B = l2 * k; ab.divideScalar(d);
      const x = (A * A - B * B + d * d) / (2 * d), h = Math.sqrt(Math.max(0, A * A - x * x)); side.copy(pole).addScaledVector(ab, -pole.dot(ab)); if (side.lengthSq() < 1e-6) side.set(0, 0, 1); side.normalize();
      out.copy(a).addScaledVector(ab, x).addScaledVector(side, h); return k;
    };
    const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    // 움직이지 않는 부품들을 재료별로 하나로 합쳐 폰의 일을 줄인다
    const bake = g => {
      const by = new Map(); g.children.filter(o => o.isMesh && !o.morphTargetInfluences && !o.children.length).forEach(o => by.set(o.material, [...(by.get(o.material) || []), o]));
      by.forEach((list, m) => {
        if (list.length < 2) return; const P = [], N = [], U = [], I = [], n3 = new THREE.Matrix3(), v = V(0, 0, 0);
        list.forEach(o => {
          o.updateMatrix(); n3.getNormalMatrix(o.matrix); const a = o.geometry.attributes, off = P.length / 3, idx = o.geometry.index;
          for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrix); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); U.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0); }
          if (idx) for (let i = 0; i < idx.count; i++) I.push(idx.getX(i) + off); else for (let i = 0; i < a.position.count; i++) I.push(i + off); g.remove(o);
        });
        const geo = new THREE.BufferGeometry(); [['position', P, 3], ['normal', N, 3], ['uv', U, 2]].forEach(([k, arr, s]) => geo.setAttribute(k, new THREE.Float32BufferAttribute(arr, s))); geo.setIndex(I); g.add(mesh(geo, m));
      });
      return g;
    };
    return { THREE, V, mat, mesh, group, bake, ball, blob, rbox, tube, boneGeo, setBone, joint, canvasTex };
  };

  function create(k) {
    const { THREE, V, mat, mesh, group, bake, ball, blob, rbox, tube, boneGeo, setBone, joint, canvasTex } = k;
    const fabric = (base, line, w = 64) => { const t = canvasTex(w, w, (g, W) => { g.fillStyle = base; g.fillRect(0, 0, W, W); g.fillStyle = line; for (let y = 0; y < W; y += 4) for (let x = (y / 4) % 2 * 2; x < W; x += 4) g.fillRect(x, y, 2, 2); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 3); return t; };

    // ---------------- 소파 ----------------
    function sofa(accent) {
      const g = new THREE.Group(), cloth = mat('#ffffff', { map: fabric('#6C90C8', '#6487BE'), roughness: 0.92 }), dark = mat('#ffffff', { map: fabric('#54789F', '#4D7099'), roughness: 0.92 }), wood = mat('#5A3A22', { roughness: 0.45 }), acc = mat(accent, { roughness: 0.85 });
      g.add(mesh(rbox(160, 14, 60, 6), dark, [0, 13, -27]), mesh(rbox(156, 60, 18, 9), dark, [0, 42, -52]));
      [-1, 1].forEach(s => {
        g.add(mesh(rbox(70, 13, 52, 6, 2.6), cloth, [s * 35.5, 23, -23]), mesh(rbox(69, 42, 16, 8, 4), cloth, [s * 35.5, 48, -42], 1, [-0.14, 0, 0]));
        g.add(mesh(rbox(19, 38, 60, 9, 1.6), dark, [s * 81, 27, -26]), mesh(new THREE.CylinderGeometry(2.6, 1.7, 9, 14), wood, [s * 74, 4, -2]), mesh(new THREE.CylinderGeometry(2.6, 1.7, 9, 14), wood, [s * 74, 4, -50]));
      });
      g.add(mesh(rbox(27, 25, 9, 4.4, 3), acc, [0, 42, -29], 1, [-0.24, 0.12, 0.1])); bake(g);
      return { root: g, accent(c) { acc.color.set(c); } };
    }

    // ---------------- 턱걸이 철봉: 어른용 높은 봉 + 머털이용 낮은 봉 ----------------
    function pullBar(barY, miniY) {
      const g = new THREE.Group(), steel = mat('#DDE4EE', { roughness: 0.22, metalness: 0.85 }), foam = mat('#262C38', { roughness: 0.9 }), foot = mat('#E4572E', { roughness: 0.5 }), rubber = mat('#1F2430', { roughness: 0.9 });
      const post = (x, h, z = -6) => { g.add(mesh(new THREE.CylinderGeometry(2.7, 2.7, h, 18), steel, [x, h / 2, z]), mesh(new THREE.CylinderGeometry(4.2, 5, 6, 20), foot, [x, 3, z]), mesh(rbox(9, 5, 46, 2.4), foot, [x, 2.6, z]), mesh(rbox(10, 6, 7, 2.6), rubber, [x, 3, z + 21])); };
      post(-54, barY + 6); post(54, barY + 6); post(-116, miniY + 5);
      const bar = (x0, x1, y, r) => mesh(new THREE.CylinderGeometry(r, r, x1 - x0, 18), steel, [(x0 + x1) / 2, y, -6], 1, [0, 0, Math.PI / 2]);
      const grip = (x, y, r, w) => mesh(new THREE.CylinderGeometry(r, r, w, 18), foam, [x, y, -6], 1, [0, 0, Math.PI / 2]);
      const high = group(g), low = group(g);
      high.add(bar(-57, 57, barY, 2.2), grip(-37, barY, 3.3, 22), grip(37, barY, 3.3, 22), mesh(ball, foot, [-57, barY, -6], 3.4), mesh(ball, foot, [57, barY, -6], 3.4));
      low.add(bar(-118, -54, miniY, 1.8), grip(-106, miniY, 2.6, 13), grip(-64, miniY, 2.6, 13), mesh(ball, foot, [-118, miniY, -6], 2.8));
      [g, high, low].forEach(bake);
      return { root: g, flex(a, b) { high.position.y = -a; low.position.y = -b; } };
    }

    // ---------------- 이부자리: 요 + 베개 + 누비이불(숨 쉴 때 부푼다) ----------------
    function bed(len, colors, thick, tint) {
      const g = new THREE.Group(), D = thick * 2.1, H = thick;
      const sheet = mat('#FFF6E2', { roughness: 0.9 }), piping = mat('#F0B65A', { roughness: 0.8 }), case_ = mat(tint, { roughness: 0.85 });
      g.add(mesh(rbox(len * 1.22, H * 0.36, D * 1.12, H * 0.16, 0.6), sheet, [-len * 0.05, H * 0.18, 0]), mesh(rbox(len * 1.23, H * 0.1, D * 1.14, H * 0.05), piping, [-len * 0.05, H * 0.18, 0]));
      const pillow = mesh(rbox(len * 0.5, H * 0.44, D * 0.84, H * 0.21, H * 0.14), case_, [-len * 0.385, H * 0.5, 0], 1, [0, 0, 0.05]); g.add(pillow);
      const tex = canvasTex(256, 256, (c, W) => {
        c.fillStyle = colors[0]; c.fillRect(0, 0, W, W); c.fillStyle = colors[1]; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) c.fillRect(x * 64, y * 64, 64, 64);
        c.fillStyle = 'rgba(255,255,255,.55)'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; c.beginPath(); c.arc(x * 64 + 32 + Math.cos(a) * 9, y * 64 + 32 + Math.sin(a) * 9, 5, 0, 7); c.fill(); }
        c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.setLineDash([7, 5]); for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, W); c.moveTo(0, i * 64); c.lineTo(W, i * 64); c.stroke(); }
      });
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      const profile = u => H * (1.02 - 0.07 * Math.sin(Math.min(1, u * 1.9) * Math.PI) * (u < 0.53 ? 1 : 0) + 0.05 * Math.exp(-Math.pow((u - 0.52) / 0.13, 2)) - 0.36 * Math.max(0, u - 0.6)) * (u > 0.93 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.93) / 0.075, 2))) : 1);
      const cloth = (u0, u1, grow, nu, m, quilt) => {
        const nv = 30, L = len * 0.62, x0 = -len * 0.085, P = [], M = [], UV = [], I = [];
        for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
          const u = u0 + (u1 - u0) * i / nu, v = j / nv, a = Math.PI * v, h = profile(u) + grow, q = quilt ? Math.abs(Math.sin(u * Math.PI * 6)) * Math.abs(Math.sin(v * Math.PI * 5)) * H * 0.06 : 0;
          const put = (list, swell) => { const hh = h * swell + q, b = D * 0.56 * (0.94 + 0.06 * swell) + grow + q; list.push(x0 + u * L, H * 0.22 + hh * Math.pow(Math.sin(a), 0.62) * 1.02, -Math.cos(a) * b * (1 - 0.1 * Math.sin(a))); };
          put(P, 1); put(M, 1 + 0.11 * Math.exp(-Math.pow((u - 0.2) / 0.2, 2))); UV.push(u * 1.5, v * 1.25);
          if (i < nu && j < nv) { const o = i * (nv + 1) + j; I.push(o, o + 1, o + nv + 1, o + 1, o + nv + 2, o + nv + 1); }
        }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); geo.setIndex(I); geo.computeVertexNormals();
        geo.morphAttributes.position = [new THREE.Float32BufferAttribute(M, 3)]; geo.morphTargetsRelative = false;
        const o = mesh(geo, m); o.morphTargetInfluences = [0]; return o;
      };
      const quilt = cloth(0.112, 1, 0, 44, mat('#ffffff', { map: tex, roughness: 0.85, side: THREE.DoubleSide }), true), fold = cloth(-0.015, 0.12, H * 0.05, 8, mat('#FFFFFF', { roughness: 0.85, side: THREE.DoubleSide }), false), cover = group(g); cover.add(quilt, fold);
      return { root: g, set(show, breath) { g.visible = show > 0.02; g.scale.set(1, Math.max(0.02, show), 1); quilt.morphTargetInfluences[0] = fold.morphTargetInfluences[0] = breath; cover.visible = show > 0.35; cover.scale.set(1, Math.min(1, Math.max(0.05, (show - 0.35) / 0.55)), 1); pillow.scale.y = 1 - breath * 0.03; } };
    }

    // ---------------- 동그란 방석 (머털이 앉는 자리 · 강아지 침대) ----------------
    function cushion(r, colors, rim) {
      const g = new THREE.Group(), m = mat(colors[0], { roughness: 0.9 });
      g.add(mesh(blob(v => { v.y *= 0.16; const a = Math.atan2(v.x, v.z); const p = 1 + Math.cos(a * 12) * 0.018; v.x *= p; v.z *= p; }, 60), m, [0, r * 0.13, 0], r), mesh(ball, mat(colors[1]), [0, r * 0.27, 0], [r * 0.1, r * 0.04, r * 0.1]));
      if (rim) g.add(mesh(new THREE.TorusGeometry(r * 0.92, r * 0.2, 16, 48), mat(colors[1], { roughness: 0.92 }), [0, r * 0.2, 0], [1, 1, 1], [Math.PI / 2, 0, 0]));
      return { root: g, set(show) { g.visible = show > 0.02; g.scale.setScalar(Math.max(0.02, show)); } };
    }

    // ---------------- 말라뮤트 ----------------
    function puppy() {
      const root = new THREE.Group(), G = new THREE.Color('#4B4C52'), W = new THREE.Color('#F6F3EE'), mix = (a, b, t) => a.clone().lerp(b, Math.min(1, Math.max(0, t))), edge = (x, w = 0.07) => x / w + 0.5;
      const fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), white = mat('#F6F3EE', { roughness: 0.85 }), grey = mat('#4B4C52', { roughness: 0.85 }), black = mat('#17161A', { roughness: 0.15 }), shine = new THREE.MeshBasicMaterial({ color: '#fff' }), pink = mat('#F2808C', { roughness: 0.45 }), inner = mat('#D9B8A8', { roughness: 0.9 }), line = mat('#2A2426');
      const rag = v => Math.sin(Math.atan2(v.x, v.y) * 13) * 0.05;
      const trunk = group(root), body = mesh(blob(v => { const f = v.z > 0 ? 1.08 : 0.94; v.x *= 12.5 * f; v.y *= 12.8 * f; v.z *= 22; }, 56, v => mix(W, G, edge(v.y + 0.18 + rag(v) - Math.max(0, v.z - 0.55) * 1.5, 0.12))), fur); trunk.add(body);
      trunk.add(mesh(blob(v => { v.x *= 9.6; v.y *= 12; v.z *= 7.5; }, 36), white, [0, 0.5, 16.5], 1, [-0.25, 0, 0]));
      const MASK = [[0, 0.0], [0.05, 0.02], [0.15, 0.46], [0.3, 0.57], [0.46, 0.42], [0.62, 0.1], [0.82, -0.2], [1.01, -0.4]];
      const head = group(root), face = v => {
        const up = v.y, x = Math.abs(v.x), front = v.z; if (front < -0.05) return mix(W, G, edge(up + 0.5, 0.2));
        // 이마의 짙은 털이 콧등으로 뾰족하게 내려오고, 눈과 볼은 하얗다 (원래 그림의 무늬)
        const line = MASK.findIndex(m => x < m[0]), [x0, y0] = MASK[Math.max(0, line - 1)], [x1, y1] = MASK[line < 0 ? MASK.length - 1 : line], q = x1 > x0 ? Math.min(1, (x - x0) / (x1 - x0)) : 0, top = y0 + (y1 - y0) * q * q * (3 - 2 * q);
        return mix(W, G, edge(up - top + Math.sin(x * 40) * 0.012, 0.07));
      };
      head.add(mesh(blob(v => { const c = 1 + Math.max(0, -v.y) * 0.1; v.x *= 15.6 * c; v.y *= 14; v.z *= 13; if (v.y < 0) v.x *= 1.04; }, 84, face), fur));
      const muzzle = group(head, [0, -4.4, 10.5]);
      muzzle.add(mesh(blob(v => { v.x *= 6.6; v.y *= 4.8; v.z *= 6.4; }, 36), white), mesh(blob(v => { v.x *= 2.9; v.y *= 2.1; v.z *= 1.7; if (v.y < 0) v.x *= 0.8; }, 24), black, [0, 2.6, 5.9]), mesh(ball, shine, [-0.9, 3.7, 7.1], [0.75, 0.42, 0.3]));
      [-1, 1].forEach(s => muzzle.add(mesh(tube([[0, 0.4, 6.2], [s * 0.3, -1.3, 6.2], [s * 2.6, -2.3, 5.4], [s * 4.8, -1.0, 4.1]], 0.34, 18, 8), line)));
      bake(muzzle); const jaw = group(muzzle, [0, -2.6, 2.6]); jaw.add(mesh(ball, mat('#7A2C36'), [0, -0.5, 1.4], [2.7, 1.9, 1.6]), mesh(blob(v => { v.x *= 2.0; v.y *= 3.2; v.z *= 0.8; v.z += Math.max(0, -v.y) * 0.12; }, 24), pink, [0, -2.2, 2.5], 1, [-0.12, 0, 0]));
      const eyes = [-1, 1].map(s => { const e = group(head, [s * 5.4, 1.5, 12.1], [0, s * 0.34, 0]); e.add(mesh(ball, black, [0, 0, 0], [1.75, 2.3, 1.1]), mesh(ball, shine, [-0.5, 0.95, 0.95], 0.55), mesh(ball, shine, [0.55, -0.7, 0.95], 0.26)); return e; });
      const lids = [-1, 1].map(s => mesh(tube([[s * 5.4 - 2.4, 1.9, 12.7 - s * -0.55], [s * 5.4, 0.3, 12.9], [s * 5.4 + 2.4, 1.9, 12.7 - s * 0.55]], 0.5, 14, 8), line)); head.add(...lids);
      const ear = v => { v.x *= (1 - Math.max(0, v.y) * 0.82) * 5.2; v.z *= 1.9; v.y = v.y > 0 ? v.y * 12 : v.y * 5; };
      const ears = [-1, 1].map(s => { const e = group(head, [s * 9, 10.2, -0.5], [0, -s * 0.12, -s * 0.2]); e.add(mesh(blob(ear, 28), grey), mesh(blob(ear, 22), inner, [0, 0.3, 1.05], [0.6, 0.72, 0.75])); return e; });
      const collar = mesh(new THREE.TorusGeometry(9.6, 1.5, 12, 36), mat('#4C6FB4', { roughness: 0.6 }), [0, 0, 0], [1, 1, 1.15]); root.add(collar);
      const tail = group(trunk, [0, 9, -19]), curl = Array.from({ length: 9 }, (_, i) => { const a = i / 8 * 3.5; return [0, 3 + (1 - Math.cos(a)) * 6.6, -Math.sin(a) * 7.4 + i * 0.35]; });
      curl.forEach((p, i) => tail.add(mesh(ball, i > 6 ? white : grey, p, 3.1 + Math.sin(i / 8 * Math.PI) * 2.3)));
      const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => { const up = mesh(boneGeo(f > 0 ? 5 : 6.4, 4.2), f > 0 ? white : grey), lo = mesh(boneGeo(4.2, 3.7), white), kn = mesh(ball, f > 0 ? white : grey, [0, 0, 0], f > 0 ? 4.2 : 4.7), paw = mesh(blob(v => { v.x *= 4.7; v.y *= 3.1; v.z *= 6; if (v.y < -1.6) v.y = -1.6 + (v.y + 1.6) * 0.3; }, 24), white); root.add(up, lo, kn, paw); return { s, f, up, lo, kn, paw, hip: V(0, 0, 0), foot: V(0, 0, 0), mid: V(0, 0, 0), pole: V(0, 0, f > 0 ? -1 : 1) }; });
      // p: { y, pitch, head:[x,y,z], nod, roll, turn, feet:[[x,y,z]×4], shut, pant, wag }
      return { root, pose(p, t) {
        trunk.position.set(0, p.y, 0); trunk.rotation.x = p.pitch; trunk.updateMatrix(); head.position.set(...p.head); head.rotation.set(p.nod, p.turn, p.roll); collar.position.set(p.head[0] * 0.6, p.head[1] - 11.5, p.head[2] - 5.5); collar.rotation.x = Math.PI / 2 + 0.45; collar.visible = p.shut < 0.6;
        const blink = p.shut > 0.5 || (t % 4.3) < 0.13; eyes.forEach(e => { e.visible = !blink; }); lids.forEach(l => { l.visible = blink; });
        jaw.visible = p.shut < 0.5; jaw.scale.y = 1 + Math.sin(t * 9) * 0.12 * p.pant; ears.forEach((e, i) => { const s = i ? 1 : -1; e.rotation.z = -s * (0.2 + p.shut * 0.35 + (Math.sin(t * 0.8 + i * 2.2) > 0.95 ? 0.16 : 0)); });
        tail.rotation.z = Math.sin(t * 8.5) * 0.42 * p.wag + p.shut * 1.25; tail.rotation.x = -0.15 + p.shut * 0.3;
        legs.forEach((l, i) => { l.hip.set(l.s * 6.6, -4, l.f * 12.5).applyMatrix4(trunk.matrix); l.foot.set(...p.feet[i]); joint(l.hip, l.foot, 11.5, 11.5, l.pole, l.mid); setBone(l.up, l.hip, l.mid); setBone(l.lo, l.mid, l.foot); l.kn.position.copy(l.mid); l.paw.position.set(l.foot.x, l.foot.y - 1.2, l.foot.z + 1.8); });
      } };
    }

    return { sofa, pullBar, bed, cushion, puppy };
  }

  window.PET3D_PROPS = { create };
})();
