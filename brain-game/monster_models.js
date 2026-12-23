// ==========================================================
// 👾 게임 속 몬스터 3D 모형 (돼지 · 박쥐 · 버섯 · 버섯대왕 · 초록 만두)
// assets/*_monster.png 그림을 바탕으로 도형을 빚어 만든다. 정면은 +z, 발바닥은 y=0, 키는 2 안팎.
// 움직임은 monster3d.js 가 계산해서 pose(s) 로 넘겨준다.
//   s = { t: 초, wob: 출렁임, lag: 뒤늦게 따라오는 흔들림, tired: 0~1, hop: 0~1 }
// ==========================================================
(function () {
  function create(THREE) {
    const TAU = Math.PI * 2;

    // ---------------- 재료와 모양 도우미 ----------------
    function toolkit() {
      const mats = [];
      const mat = (color, o = {}) => {
        const m = new THREE.MeshPhysicalMaterial(Object.assign({ color, roughness: 0.52, clearcoat: 0.25, clearcoatRoughness: 0.45, sheen: 0.18, sheenRoughness: 0.5, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.55) }, o));
        mats.push(m); return m;
      };
      const mesh = (g, m, p = [0, 0, 0], s = 1, r = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s); o.rotation.set(...r); return o; };
      const ball = new THREE.SphereGeometry(1, 40, 30);
      const group = (parent, p = [0, 0, 0], r = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); if (parent) parent.add(g); return g; };
      // 공을 주물러 만든 덩어리: shape(v) 가 점을 옮긴다. 이음매는 등 뒤로 보낸다
      const blob = (shape, seg = 64) => {
        const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75), Math.PI / 2, TAU), pos = g.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); shape(v); pos.setXYZ(i, v.x, v.y, v.z); }
        g.computeVertexNormals();
        // 이음매의 앞뒤 법선을 같게 맞춰 세로줄이 보이지 않게 한다
        const n = g.attributes.normal, w = seg + 1;
        for (let y = 0; y < pos.count / w; y++) { const a = y * w, b = a + seg, x = n.getX(a) + n.getX(b), yy = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, yy, z) || 1; n.setXYZ(a, x / l, yy / l, z / l); n.setXYZ(b, x / l, yy / l, z / l); }
        return g;
      };
      const tube = (pts, r, seg = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 12);
      // 끝으로 갈수록 가늘어지는 뿔
      const horn = (len, r, bend) => {
        const g = new THREE.CylinderGeometry(0.02, r, len, 20, 14), pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) { const k = (pos.getY(i) + len / 2) / len; pos.setX(i, pos.getX(i) + bend * k * k); pos.setY(i, pos.getY(i) + len / 2); }
        g.computeVertexNormals(); return g;
      };
      const slab = (points, depth, bevel) => {
        const s = new THREE.Shape(); points(s);
        const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 20 });
        g.translate(0, 0, -depth / 2); return g;
      };
      return { mats, mat, mesh, ball, group, blob, tube, horn, slab };
    }

    // ---------------- 얼굴: 뜬 눈 · 질끈 감은 눈 · 빙글빙글 눈 + 입 모양 ----------------
    function makeFace(k, parent, o) {
      const f = k.group(parent, o.at);
      const ink = k.mat('#1B1420', { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0 });
      const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      const line = new THREE.MeshStandardMaterial({ color: o.line || '#2A1A22', roughness: 0.6 });
      const open = k.group(f), shut = k.group(f), dizzy = k.group(f), lids = [], pupils = [], brows = [];
      [-1, 1].forEach(s => {
        const e = k.group(open, [s * o.gap, 0, 0], [0, s * (o.turn || 0.2), 0]);
        if (o.iris) { e.add(k.mesh(k.ball, k.mat('#FFFDF5', { roughness: 0.2, clearcoat: 1, sheen: 0 }), [0, 0, 0], [o.eye * 1.18, o.eye * 1.18, o.eye * 0.55])); }
        const look = k.group(e, [0, 0, o.iris ? o.eye * 0.34 : 0]);
        if (o.iris) look.add(k.mesh(k.ball, k.mat(o.iris, { roughness: 0.15, clearcoat: 1, sheen: 0 }), [0, 0, 0], [o.eye * 0.8, o.eye * 0.8, o.eye * 0.34]));
        look.add(k.mesh(k.ball, ink, [0, 0, o.iris ? o.eye * 0.16 : 0], o.iris ? [o.eye * 0.5, o.eye * 0.56, o.eye * 0.3] : [o.eye, o.eye * 1.12, o.eye * 0.6]));
        look.add(k.mesh(k.ball, white, [-o.eye * 0.3, o.eye * 0.4, o.eye * (o.iris ? 0.44 : 0.5)], o.eye * (o.iris ? 0.17 : 0.27)));
        look.add(k.mesh(k.ball, white, [o.eye * 0.28, -o.eye * 0.3, o.eye * (o.iris ? 0.44 : 0.52)], o.eye * 0.12));
        lids.push(e); pupils.push(look);
        const c = o.eye * 0.95;   // > < 모양
        shut.add(k.mesh(k.tube([[-s * -c, c * 0.72, 0], [s * -c * 0.55, 0, o.eye * 0.35], [-s * -c, -c * 0.72, 0]], o.eye * 0.17, 20), line, [s * o.gap, 0, o.eye * 0.35]));
        const spiral = Array.from({ length: 26 }, (_, i) => { const a = i * 0.55, r = o.eye * 1.05 * i / 26; return [Math.cos(a) * r, Math.sin(a) * r, 0]; });
        const sw = k.mesh(k.tube(spiral, o.eye * 0.12, 60), line, [s * o.gap, 0, o.eye * 0.5]); dizzy.add(sw);
        if (o.brow) { const b = k.mesh(k.ball, line, [s * o.gap * 1.02, o.eye * 1.65, o.eye * 0.55], [o.eye * 0.95, o.eye * 0.2, o.eye * 0.24]); f.add(b); brows.push(b); }
      });
      const m = o.mouth || 0.12, my = o.mouthY || -0.3, mz = o.mouthZ || 0.1;
      const curve = up => k.mesh(k.tube([-1, -0.75, -0.4, 0, 0.4, 0.75, 1].map(x => [x * m, up * m * (x * x * 0.8 - 0.42), -m * 0.18 * x * x]), 0.021, 30), line, [0, my, mz]);
      const smile = curve(1), sad = curve(-1), ouch = k.group(f, [0, my, mz - 0.02]);
      ouch.add(k.mesh(k.ball, line, [0, 0, 0], [m * 0.72, m * 0.62, m * 0.35]), k.mesh(k.ball, new THREE.MeshStandardMaterial({ color: '#F2707A', roughness: 0.4 }), [0, -m * 0.22, m * 0.14], [m * 0.42, m * 0.28, m * 0.26]));
      f.add(smile, sad);
      const blush = new THREE.MeshStandardMaterial({ color: o.blush || '#FF7C93', roughness: 0.8, transparent: true, opacity: o.blush ? 0.88 : 0.62, depthWrite: false });
      [-1, 1].forEach(s => f.add(k.mesh(k.ball, blush, [s * o.gap * (o.blushX || 1.62), -o.eye * 1.55, o.blushZ || -0.02], [o.eye * 0.85, o.eye * 0.5, o.eye * 0.22], [0, s * 0.5, 0])));
      return {
        group: f,
        set({ mode, blink, lookX, lookY, tired, t }) {
          open.visible = mode === 'open'; shut.visible = mode === 'hurt'; dizzy.visible = mode === 'dizzy';
          smile.visible = mode === 'open' && tired < 0.5; sad.visible = mode === 'open' && tired >= 0.5; ouch.visible = mode !== 'open';
          lids.forEach(e => { e.scale.y = Math.max(0.06, (1 - blink) * (1 - tired * 0.22)); });
          pupils.forEach(p => { p.position.x = lookX * o.eye * 0.24; p.position.y = lookY * o.eye * 0.2; });
          dizzy.children.forEach((c, i) => { c.rotation.z = -t * 9 * (i ? 1 : -1); });
          brows.forEach((b, i) => { const s = i ? 1 : -1; b.rotation.z = s * (mode === 'hurt' ? 0.5 : 0.42 - tired * 0.85); b.position.y = o.eye * (1.62 + (mode === 'hurt' ? -0.15 : 0) + tired * 0.2); });
        },
      };
    }

    // 리본 매듭 (돼지·박쥐)
    function bow(k, parent, at, size) {
      const g = k.group(parent, at), red = k.mat('#E5303C', { roughness: 0.38, clearcoat: 0.55 }), tails = [];
      [-1, 1].forEach(s => {
        g.add(k.mesh(k.blob(v => { v.y *= 0.45 + 0.55 * Math.abs(v.x); v.z *= 0.42; }, 32), red, [s * size * 0.85, size * 0.08, 0], [size * 0.85, size * 0.78, size * 0.7], [0, 0, s * 0.14]));
        const tail = k.group(g, [s * size * 0.2, -size * 0.15, 0], [0, 0, s * 0.35]);
        tail.add(k.mesh(k.blob(v => { v.x *= 0.7 + 0.5 * -v.y; v.z *= 0.3; }, 24), red, [0, -size * 0.75, 0], [size * 0.28, size * 0.8, size * 0.35])); tails.push(tail);
      });
      g.add(k.mesh(k.ball, red, [0, 0, size * 0.12], [size * 0.32, size * 0.36, size * 0.3]));
      return { sway(x) { tails.forEach((t, i) => { t.rotation.z = (i ? 1 : -1) * 0.35 + x; }); } };
    }
    const limb = (k, parent, m, at, r, len, tip) => {
      const g = k.group(parent, at); g.add(k.mesh(new THREE.CapsuleGeometry(r, len, 8, 20), m, [0, -len / 2, 0]));
      if (tip) g.add(k.mesh(k.ball, tip, [0, -len - r * 0.25, r * 0.18], [r * 1.12, r * 0.8, r * 1.25])); return g;
    };

    // ---------------- 🐷 빨간 리본 돼지 ----------------
    function pig() {
      const k = toolkit(), root = new THREE.Group(), body = k.group(root, [0, 0.3, 0]);
      const pink = k.mat('#F79FAF'), deep = k.mat('#E9778D'), hoof = k.mat('#5B3440', { roughness: 0.4 });
      body.add(k.mesh(k.blob(v => { const w = 1 - Math.max(0, v.y) * 0.2; v.x *= w; v.z *= w * 0.94; if (v.y < -0.7) v.y = -0.7 + (v.y + 0.7) * 0.4; }), pink, [0, 0.92, 0], [0.98, 0.98, 0.95]));
      const face = makeFace(k, body, { at: [0, 1.36, 0.71], gap: 0.36, eye: 0.095, turn: 0.35, mouthY: -0.42, mouthZ: 0.15, mouth: 0.12, blushX: 1.5, blushZ: -0.04 });
      const snout = k.group(body, [0, 1.17, 0.84]);
      snout.add(k.mesh(k.blob(v => { v.z = Math.sign(v.z) * Math.pow(Math.abs(v.z), 0.6); }, 40), deep, [0, 0, 0], [0.25, 0.18, 0.13]));
      [-1, 1].forEach(s => snout.add(k.mesh(k.ball, hoof, [s * 0.085, 0.005, 0.12], [0.036, 0.058, 0.03])));
      const ears = [-1, 1].map(s => {
        const e = k.group(body, [s * 0.5, 1.72, 0.12], [0.25, 0, -s * 0.5]);
        e.add(k.mesh(k.blob(v => { v.x *= 1 - Math.max(0, v.y) * 0.75; v.z *= 0.3; v.z += Math.max(0, v.y) * 0.4; }, 32), pink, [0, 0.16, 0], [0.27, 0.33, 0.3]), k.mesh(k.blob(v => { v.x *= 1 - Math.max(0, v.y) * 0.75; v.z *= 0.3; v.z += Math.max(0, v.y) * 0.4; }, 24), deep, [0, 0.14, 0.06], [0.17, 0.23, 0.24]));
        return e;
      });
      const band = k.mesh(new THREE.TorusGeometry(0.985, 0.075, 16, 72), k.mat('#E5303C', { roughness: 0.38, clearcoat: 0.55 }), [0, 0.78, 0], [1, 0.97, 1.5], [Math.PI / 2 + 0.05, 0, 0]); body.add(band);
      const ribbon = bow(k, body, [-0.3, 0.78, 1.0], 0.33);
      const arms = [-1, 1].map(s => limb(k, body, pink, [s * 0.88, 1.0, 0.24], 0.135, 0.26, hoof));
      const legs = [-1, 1].map(s => limb(k, root, pink, [s * 0.42, 0.42, 0.12], 0.19, 0.14, hoof));
      const tail = k.group(body, [0.72, 0.8, -0.62]);
      tail.add(k.mesh(k.tube(Array.from({ length: 22 }, (_, i) => { const a = i * 0.55; return [0.03 * i, Math.sin(a) * 0.12 + i * 0.006, Math.cos(a) * 0.12]; }), 0.045, 60), deep));
      return { root, body, face, mats: k.mats, height: 2.05, headTop: [0.2, 1.7, 0.35], patches: [{ at: [0.27, 1.79, 0.37], face: [0.3, 0.85, 0.45], roll: 1.0 }, { at: [0.66, 0.42, 0.55], face: [0.75, -0.35, 0.65], roll: -0.6 }], pose(s) {
        ears.forEach((e, i) => { const d = i ? 1 : -1; e.rotation.z = -d * (0.5 + s.tired * 0.5) + s.lag * 0.5; e.rotation.x = 0.25 + Math.sin(s.t * 2.1 + i) * 0.05 + Math.abs(s.lag) * 0.4; });
        arms.forEach((a, i) => { const d = i ? 1 : -1; a.rotation.z = d * (0.62 + Math.sin(s.t * 2.4 + i * 0.6) * 0.1 + Math.abs(s.wob) * 1.4); a.rotation.x = -0.35 + Math.sin(s.t * 2.4 + i * Math.PI) * 0.16; });
        legs.forEach((l, i) => { l.rotation.x = Math.sin(s.t * 2.4 + i * Math.PI) * 0.07; });
        snout.scale.setScalar(1 + Math.max(0, Math.sin(s.t * 5)) * 0.03); tail.rotation.z = Math.sin(s.t * 6) * 0.16 + s.lag; ribbon.sway(Math.sin(s.t * 2.2) * 0.07 + s.lag * 0.9);
      } };
    }

    // ---------------- 🦇 심술쟁이 박쥐 (떠서 날갯짓) ----------------
    function bat() {
      const k = toolkit(), root = new THREE.Group(), body = k.group(root, [0, 0.34, 0]);
      const fur = k.mat('#7059AE', { roughness: 0.8, clearcoat: 0, sheen: 0.55, sheenRoughness: 0.35, sheenColor: new THREE.Color('#A98BEA') }), belly = k.mat('#A58FD0', { roughness: 0.85, clearcoat: 0, sheen: 0.3 });
      const dark = k.mat('#3B2C5E', { roughness: 0.6 }), pink = k.mat('#EE8FA6'), web = k.mat('#8A52A8', { roughness: 0.5, side: THREE.DoubleSide });
      body.add(k.mesh(k.blob(v => { v.x *= 1 - Math.max(0, v.y) * 0.22; v.z *= 1 - Math.max(0, v.y) * 0.2; }), fur, [0, 0.62, 0], [0.72, 0.66, 0.62]), k.mesh(k.ball, belly, [0, 0.55, 0.2], [0.5, 0.5, 0.46]));
      const head = k.group(body, [0, 1.36, 0.06]);
      head.add(k.mesh(k.blob(v => { v.y *= 0.88; v.x *= 1 + Math.max(0, -v.y) * 0.1; }), fur, [0, 0, 0], [0.7, 0.68, 0.6]));
      [[-0.14, 0.62, -0.25], [0, 0.68, 0], [0.13, 0.62, 0.28]].forEach(([x, y, r]) => head.add(k.mesh(new THREE.ConeGeometry(0.075, 0.24, 14), fur, [x, y, 0.12], 1, [0.3, 0, r * -1])));
      const face = makeFace(k, head, { at: [0, 0.03, 0.52], gap: 0.255, eye: 0.125, iris: '#F6B52E', turn: 0.3, brow: true, mouthY: -0.27, mouthZ: 0.08, mouth: 0.13, line: '#231536', blushX: 1.72, blushZ: -0.05 });
      head.add(k.mesh(k.ball, pink, [0, -0.09, 0.61], [0.045, 0.032, 0.03]));
      const tooth = k.mat('#FFFDF3', { roughness: 0.25 }); [-1, 1].forEach(s => head.add(k.mesh(new THREE.ConeGeometry(0.03, 0.09, 12), tooth, [s * 0.085, -0.31, 0.585], 1, [Math.PI, 0, 0])));
      const earShape = v => { v.x *= 1 - Math.max(0, v.y) * 0.86; v.z *= 0.36; v.y = v.y > 0 ? v.y * 1.35 : v.y; };
      const ears = [-1, 1].map(s => { const e = k.group(head, [s * 0.42, 0.42, 0], [0, 0, -s * 0.28]); e.add(k.mesh(k.blob(earShape, 32), fur, [0, 0.2, 0], [0.24, 0.4, 0.3]), k.mesh(k.blob(earShape, 24), pink, [0, 0.2, 0.06], [0.145, 0.29, 0.22])); return e; });
      const wingGeo = k.slab(p => { p.moveTo(0, 0); p.quadraticCurveTo(0.45, 0.62, 1.12, 0.62); p.quadraticCurveTo(1.18, 0.1, 1.02, -0.42); p.quadraticCurveTo(0.86, -0.12, 0.7, -0.4); p.quadraticCurveTo(0.52, -0.1, 0.36, -0.34); p.quadraticCurveTo(0.2, -0.08, 0, -0.22); }, 0.02, 0.018);
      const wings = [-1, 1].map(s => {
        const w = k.group(body, [s * 0.5, 0.86, -0.16]); const inner = k.group(w); inner.scale.x = s;
        inner.add(k.mesh(wingGeo, web));
        [[[0, 0, 0.03], [0.5, 0.46, 0.05], [1.12, 0.62, 0.03]], [[1.1, 0.62, 0.03], [1.12, 0.1, 0.04], [1.02, -0.42, 0.02]], [[1.1, 0.6, 0.03], [0.86, 0.1, 0.04], [0.7, -0.4, 0.02]], [[1.08, 0.6, 0.03], [0.6, 0.15, 0.04], [0.36, -0.34, 0.02]]].forEach((p, i) => inner.add(k.mesh(k.tube(p, i ? 0.022 : 0.045, 24), dark)));
        return w;
      });
      const ribbon = bow(k, body, [0, 0.92, 0.6], 0.15);
      const feet = [-1, 1].map(s => limb(k, body, dark, [s * 0.24, 0.12, 0.16], 0.085, 0.06, dark));
      return { root, body, face, mats: k.mats, height: 2.3, headTop: [0.3, 1.72, 0.42], patches: [{ on: head, at: [-0.33, 0.44, 0.36], face: [-0.45, 0.7, 0.6], roll: 0.9 }, { at: [0.36, 0.42, 0.55], face: [0.5, -0.1, 0.8], roll: -0.7 }], floats: true, pose(s) {
        const beat = Math.sin(s.t * (6.2 - s.tired * 2)), lift = 0.16 + Math.sin(s.t * 1.8) * 0.07 - s.tired * 0.12;
        body.position.y = 0.34 + lift - beat * 0.035;
        wings.forEach((w, i) => { const d = i ? 1 : -1; w.rotation.z = d * (beat * 0.42 + 0.1 - s.tired * 0.25); w.rotation.y = -d * (0.3 + beat * 0.2); });
        ears.forEach((e, i) => { const d = i ? 1 : -1; e.rotation.z = -d * (0.28 + s.tired * 0.55) + s.lag * 0.5 + (Math.sin(s.t * 0.9 + i * 2) > 0.94 ? 0.14 : 0); });
        head.rotation.z = Math.sin(s.t * 1.1) * 0.05 + s.lag * 0.2; feet.forEach((f, i) => { f.rotation.x = 0.2 + Math.sin(s.t * 3 + i) * 0.16 + s.lag; }); ribbon.sway(beat * 0.06 + s.lag * 0.8);
      } };
    }

    // ---------------- 🍄 뿔 달린 버섯 (king 이면 왕관 쓴 붉은 버섯대왕) ----------------
    function mushroom(king) {
      const k = toolkit(), root = new THREE.Group(), body = k.group(root, [0, 0.24, 0]);
      const skin = k.mat(king ? '#F2BD97' : '#EBB070'), cream = k.mat('#FBE6C0', { roughness: 0.65 }), capM = k.mat(king ? '#D92B3A' : '#C4682B', { roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.2 });
      const spot = k.mat(king ? '#FFF1DC' : '#FFD09A', { roughness: 0.5 }), gill = k.mat('#EFD9B2', { roughness: 0.85, side: THREE.DoubleSide }), ivory = k.mat(king ? '#FFD564' : '#F6E3B4', king ? { roughness: 0.22, metalness: 0.75 } : { roughness: 0.35 });
      body.add(k.mesh(k.blob(v => { const w = 1 + Math.max(0, -v.y) * 0.2 - Math.max(0, v.y) * 0.12; v.x *= w; v.z *= w; }), skin, [0, 0.72, 0], [0.62, 0.74, 0.56]), k.mesh(k.ball, cream, [0, 0.46, 0.2], [0.42, 0.42, 0.42]));
      const face = makeFace(k, body, { at: [0, 0.9, 0.52], gap: 0.21, eye: 0.115, iris: king ? '#C2571B' : '#6B3A17', turn: 0.25, brow: true, mouthY: -0.24, mouthZ: 0.08, mouth: 0.11, line: '#33190C', blushX: 1.85, blushZ: -0.08 });
      const cap = k.group(body, [0, 1.34, -0.04]);
      const prof = [[0.001, 0.72], [0.2, 0.71], [0.45, 0.64], [0.7, 0.5], [0.9, 0.28], [1.0, 0.06], [1.01, -0.06], [0.95, -0.13], [0.86, -0.12]].map(p => new THREE.Vector2(...p));
      const dome = new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(48).reverse(), 72)   /* 아래→위 순서라야 겉면이 바깥을 본다 */;
      cap.add(k.mesh(dome, capM), k.mesh(new THREE.LatheGeometry([[0.88, -0.12], [0.7, -0.02], [0.4, 0.06], [0.01, 0.1]].map(p => new THREE.Vector2(...p)), 56), gill));
      const fin = k.slab(p => { p.moveTo(0.42, 0.04); p.lineTo(0.88, -0.13); p.lineTo(0.7, -0.16); p.quadraticCurveTo(0.5, -0.1, 0.42, 0.04); }, 0.004, 0.006);
      const fins = new THREE.InstancedMesh(fin, cream, 40), m4 = new THREE.Matrix4(); for (let i = 0; i < 40; i++) fins.setMatrixAt(i, m4.makeRotationY(i / 40 * TAU)); fins.frustumCulled = false; cap.add(fins);
      const onDome = (ang, h) => { const p = new THREE.SplineCurve(prof).getPoint(h); return new THREE.Vector3(Math.sin(ang) * p.x, p.y, Math.cos(ang) * p.x); };
      [[0.15, 0.36, 0.13], [-0.75, 0.42, 0.1], [0.95, 0.46, 0.11], [-0.25, 0.58, 0.075], [0.55, 0.6, 0.065], [-1.35, 0.32, 0.12], [1.6, 0.36, 0.1], [2.6, 0.4, 0.13], [-2.3, 0.42, 0.12], [-0.45, 0.2, 0.08], [3.4, 0.3, 0.1]].forEach(([a, h, r]) => {
        const p = onDome(a, h), s = k.mesh(k.ball, spot, [p.x, p.y, p.z], [r, r, r * 0.26]); s.lookAt(p.x * 2.2, p.y + 0.55, p.z * 2.2); cap.add(s);
      });
      [-1, 1].forEach(s => cap.add(k.mesh(k.horn(king ? 0.56 : 0.44, 0.12, -s * 0.16), ivory, [s * 0.6, 0.48, 0.16], 1, [0.1, 0, -s * 0.42])));
      if (king) {
        const crown = k.group(cap, [0, 0.7, 0.02], [0.1, 0, 0]);
        crown.add(k.mesh(new THREE.CylinderGeometry(0.26, 0.235, 0.13, 36, 1, true), k.mat('#FFC93C', { roughness: 0.2, metalness: 0.85, side: THREE.DoubleSide }), [0, 0.05, 0]));
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; crown.add(k.mesh(new THREE.ConeGeometry(0.075, 0.19, 4), k.mats[k.mats.length - 1], [Math.sin(a) * 0.25, 0.2, Math.cos(a) * 0.25], 1, [0, a, 0])); }
        ['#3FA7FF', '#FF4D6D', '#46D28B'].forEach((c, i) => { const a = (i - 1) * 0.75; crown.add(k.mesh(k.ball, k.mat(c, { roughness: 0.05, clearcoat: 1, emissive: c, emissiveIntensity: 0.25 }), [Math.sin(a) * 0.265, 0.05, Math.cos(a) * 0.265], 0.043)); });
      } else cap.add(k.mesh(k.horn(0.2, 0.09, 0.07), capM, [0, 0.68, 0]));
      const arms = [-1, 1].map(s => limb(k, body, skin, [s * 0.56, 0.78, 0.14], 0.105, 0.24));
      const legs = [-1, 1].map(s => limb(k, root, skin, [s * 0.27, 0.36, 0.08], 0.16, 0.08, skin));
      return { root, body, face, mats: k.mats, height: king ? 2.35 : 2.2, headTop: [0.36, 1.3, 0.62], patches: [{ on: cap, at: [0.42, 0.42, 0.66], face: [0.4, 0.62, 0.68], roll: 0.9 }, { at: [-0.4, 0.34, 0.47], face: [-0.6, -0.1, 0.75], roll: 0.6 }], pose(s) {
        cap.rotation.z = Math.sin(s.t * 1.7) * 0.035 + s.lag * 0.55; cap.rotation.x = -0.2 + Math.sin(s.t * 1.3) * 0.025 + s.tired * 0.05; cap.position.y = 1.34 + s.wob * 0.3; cap.scale.set(1 - s.wob * 0.16, 1 + s.wob * 0.3, 1 - s.wob * 0.16);
        arms.forEach((a, i) => { const d = i ? 1 : -1; a.rotation.z = d * (0.55 + Math.sin(s.t * 2.6 + i) * 0.12 + Math.abs(s.wob) * 1.5); a.rotation.x = -0.3 + Math.sin(s.t * 2.6 + i * Math.PI) * 0.22; });
        legs.forEach((l, i) => { l.rotation.x = Math.sin(s.t * 2.6 + i * Math.PI) * 0.09; });
      } };
    }

    // ---------------- 🥟 말랑말랑 초록 만두 ----------------
    function slime() {
      const k = toolkit(), root = new THREE.Group(), body = k.group(root, [0, 0.04, 0]);
      const jelly = k.mat('#6FD468', { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.25, sheenColor: new THREE.Color('#D9FFB8'), emissive: '#1E7A34', emissiveIntensity: 0.16 });
      const geo = k.blob(v => {
        const a = Math.atan2(v.x, v.z), up = Math.max(0, v.y), pleat = Math.pow(up, 3) * 0.13 * Math.cos(a * 9);
        const w = 1 + Math.max(0, -v.y) * 0.16 - up * up * 0.24 + pleat; v.x *= w; v.z *= w; v.y += Math.pow(up, 5) * 0.1 * Math.cos(a * 9);
        if (v.y < -0.62) v.y = -0.62 + (v.y + 0.62) * 0.25;
      }, 110);
      body.add(k.mesh(geo, jelly, [0, 0.7, 0], [1.04, 1.0, 0.98]));
      body.add(k.mesh(new THREE.TorusGeometry(0.2, 0.075, 16, 40), jelly, [0, 1.6, 0], [1, 1, 0.9], [Math.PI / 2, 0, 0]), k.mesh(k.ball, jelly, [0, 1.63, 0], [0.16, 0.13, 0.16]));
      const face = makeFace(k, body, { at: [0, 0.98, 0.86], gap: 0.32, eye: 0.115, turn: 0.35, mouthY: -0.22, mouthZ: 0.17, mouth: 0.14, line: '#12401F', blush: '#FFA59B', blushX: 1.6, blushZ: 0.0 });
      const arms = [-1, 1].map(s => { const a = k.group(body, [s * 0.98, 0.72, 0.28]); a.add(k.mesh(k.blob(v => { v.x *= 1 - Math.max(0, v.y) * 0.3; }, 28), jelly, [s * 0.04, -0.12, 0], [0.13, 0.24, 0.15])); return a; });
      const bubbles = [[-0.42, 0.5, 0.72, 0.05], [0.5, 1.12, 0.56, 0.04], [0.28, 0.42, 0.84, 0.035]].map(([x, y, z, r]) => { const b = k.mesh(k.ball, new THREE.MeshBasicMaterial({ color: '#E9FFD8', transparent: true, opacity: 0.55 }), [x, y, z], r); body.add(b); return { b, y }; });
      return { root, body, face, mats: k.mats, height: 1.95, headTop: [0.42, 1.36, 0.62], patches: [{ at: [0.42, 1.4, 0.55], face: [0.5, 0.62, 0.62], roll: 0.9 }, { at: [-0.62, 0.42, 0.76], face: [-0.6, -0.1, 0.8], roll: 0.7 }], soft: 1.7, pose(s) {
        arms.forEach((a, i) => { const d = i ? 1 : -1; a.rotation.z = d * (0.5 + Math.sin(s.t * 3 + i * 0.8) * 0.2 + Math.abs(s.wob) * 1.6); });
        bubbles.forEach((o, i) => { o.b.position.y = o.y + Math.sin(s.t * 1.2 + i * 2) * 0.05; }); body.rotation.z = Math.sin(s.t * 1.9) * 0.035 + s.lag * 0.35;
      } };
    }

    return { pig, bat, mushroom: () => mushroom(false), king: () => mushroom(true), slime };
  }

  window.MONSTER_MODELS = { create };
})();
