// ==========================================================
// 🌳 편의점 가기 — 3D 거리의 소품 (나무·꽃밭·가로등·신호등·자동차·걷는 사람·새·파라솔)
// direction_3d.js 가 만든 도구 묶음(kit)을 받아 소품을 만드는 함수들을 돌려준다.
// 나뭇잎·꽃처럼 많이 나오는 것은 InstancedMesh 하나로 그려서 폰에서도 가볍게 한다.
// ==========================================================
(function () {
  function create(kit) {
    const { THREE, geo, std, mesh, box, W3, CURB_H } = kit;
    const lerp = (a, b, t) => a + (b - a) * t;
    function random(seed) { let a = seed; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; }

    // 같은 모양을 여러 개 한 번에: items = [{ p:[x,y,z], s:숫자|[x,y,z], ry, color }]
    function instances(parent, geometry, material, items, cast = true) {
      const im = new THREE.InstancedMesh(geometry, material, items.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
      items.forEach((it, i) => {
        p.set(...W3(...it.p));
        if (Array.isArray(it.s)) s.set(...it.s); else s.setScalar(it.s);
        q.setFromEuler(e.set(0, it.ry || 0, 0));
        im.setMatrixAt(i, m4.compose(p, q, s));
        if (it.color) im.setColorAt(i, c.set(it.color));
      });
      im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false;
      parent.add(im); return im;
    }

    // 울퉁불퉁한 잎 덩어리: 위는 햇빛을 받아 밝고 아래는 그늘져 어둡다
    function leafGeometry() {
      const g = new THREE.IcosahedronGeometry(1, 4), pos = g.attributes.position, col = [];
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const bump = Math.sin(v.x * 7 + v.y * 3) * Math.sin(v.y * 8 - v.z * 4) * Math.sin(v.z * 7 + v.x * 2);
        const fine = Math.sin(v.x * 19) * Math.sin(v.y * 17) * Math.sin(v.z * 21);
        const shade = lerp(0.42, 1.08, (v.y + 1) / 2) + bump * 0.26 + fine * 0.14;
        v.multiplyScalar(1 + bump * 0.15 + fine * 0.05);
        pos.setXYZ(i, v.x, v.y, v.z);
        col.push(shade, shade, shade);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return g;
    }

    const leafGeo = leafGeometry();
    const leafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.95, envMapIntensity: 0.5 });
    // 바람: 잎이 자리마다 다른 박자로 살랑거린다 (그래픽카드에서 계산해서 가볍다)
    const wind = { value: 0 };
    leafMat.onBeforeCompile = shader => {
      shader.uniforms.uWind = wind;
      shader.vertexShader = 'uniform float uWind;\n' + shader.vertexShader.replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        '#ifdef USE_INSTANCING',
        '  float ph = instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.6;',
        '  transformed.x += (sin(uWind * 1.25 + ph) * 0.05 + sin(uWind * 2.9 + ph * 2.0 + position.y * 3.0) * 0.022);',
        '  transformed.y += sin(uWind * 1.7 + ph + position.x * 2.0) * 0.018;',
        '#endif',
      ].join('\n'));
    };
    const GREENS = ['#3FA34D', '#57B55A', '#2F8F46', '#6CC067', '#4BA957'];

    function trees(parent, list) {
      const R = random(41), leaves = [], trunks = [], pits = [];
      const BLOBS = [[0, 3.05, 0, 1.15], [-0.75, 2.7, 0.3, 0.85], [0.75, 2.75, -0.2, 0.88], [0.1, 2.65, -0.75, 0.8], [-0.1, 2.6, 0.75, 0.78], [-0.4, 3.65, -0.1, 0.72], [0.45, 3.6, 0.2, 0.7], [0, 4.05, 0, 0.55]];
      list.forEach(t => {
        const size = 0.92 + R() * 0.2, tone = Math.floor(R() * GREENS.length);
        trunks.push({ p: [t.x, CURB_H + 1.2, t.z], s: [1, 2.4, 1] });
        pits.push({ p: [t.x, CURB_H + 0.02, t.z], s: [1.15, 0.04, 1.15] });
        BLOBS.forEach(([dx, y, dz, r], k) => leaves.push({ p: [t.x + dx * size, CURB_H + y * lerp(0.97, 1.05, R()), t.z + dz * size], s: r * size, ry: R() * 6, color: GREENS[(tone + (k % 3)) % GREENS.length] }));
      });
      instances(parent, geo.trunk, std('#7A5334', { roughness: 0.95 }), trunks);
      instances(parent, geo.box, std('#6B5138', { roughness: 1 }), pits, false);
      instances(parent, leafGeo, leafMat, leaves);
    }

    // 길가 꽃밭: 낮은 화단 틀 + 둥근 관목 + 꽃송이. beds = [{ x0, x1, z0, z1 }]
    function flowerBeds(parent, beds) {
      const R = random(97), bushes = [], flowers = [];
      const PETALS = ['#FF6B8B', '#FFD23F', '#FFFFFF', '#FF8A3D', '#C77DFF'];
      const frame = std('#B9A88C', { roughness: 0.9 });
      beds.forEach(b => {
        box(parent, b.x0, b.x1, CURB_H, CURB_H + 0.24, b.z0, b.z1, frame);
        const alongZ = (b.z1 - b.z0) > (b.x1 - b.x0), len = alongZ ? b.z1 - b.z0 : b.x1 - b.x0;
        const n = Math.max(2, Math.round(len / 0.5));
        for (let i = 0; i < n; i++) {
          const along = (i + 0.5) / n * len, side = (R() - 0.5) * 0.12;
          const x = alongZ ? (b.x0 + b.x1) / 2 + side : b.x0 + along, z = alongZ ? b.z0 + along : (b.z0 + b.z1) / 2 + side;
          bushes.push({ p: [x, CURB_H + 0.36, z], s: [0.34, 0.27 + R() * 0.07, 0.34], ry: R() * 6, color: GREENS[Math.floor(R() * GREENS.length)] });
          for (let k = 0; k < 5; k++) {
            const a = R() * 6.28, r = R() * 0.24;
            flowers.push({ p: [x + Math.cos(a) * r, CURB_H + 0.58 + R() * 0.06, z + Math.sin(a) * r], s: 0.05 + R() * 0.025, color: PETALS[Math.floor(R() * PETALS.length)] });
          }
        }
      });
      instances(parent, leafGeo, leafMat, bushes);
      instances(parent, new THREE.IcosahedronGeometry(1, 1), std('#ffffff', { roughness: 0.7 }), flowers, false);
    }

    function lamps(parent, list) {
      const metal = std('#3F4C5C', { roughness: 0.45, metalness: 0.65 }), bulb = std('#FFF7D6', { emissive: '#FFE9A8', emissiveIntensity: 1.1 });
      list.forEach(l => {
        const toRoad = l.x > 0 ? -1 : 1, top = CURB_H + 5.1;
        const base = mesh(geo.pole, metal, true); base.scale.set(1.9, 0.5, 1.9); base.position.set(...W3(l.x, CURB_H + 0.25, l.z)); parent.add(base);
        const p = mesh(geo.pole, metal, true); p.scale.set(0.8, 5.0, 0.8); p.position.set(...W3(l.x, CURB_H + 2.5, l.z)); parent.add(p);
        const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...W3(l.x, top - 0.1, l.z)), new THREE.Vector3(...W3(l.x + toRoad * 0.1, top + 0.45, l.z)), new THREE.Vector3(...W3(l.x + toRoad * 1.2, top + 0.4, l.z)));
        parent.add(mesh(new THREE.TubeGeometry(curve, 10, 0.045, 7), metal, true));
        const hx = l.x + toRoad * 1.35;
        box(parent, hx - 0.32, hx + 0.32, top + 0.32, top + 0.44, l.z - 0.14, l.z + 0.14, metal);
        box(parent, hx - 0.26, hx + 0.26, top + 0.29, top + 0.32, l.z - 0.1, l.z + 0.1, bulb, false);
      });
    }

    // 길 건너 모퉁이에서 도로 위로 팔을 뻗은 가로형 신호등(초록불)과 보행 신호등
    function signals(parent, IZ, RW) {
      const steel = std('#8A97A6', { roughness: 0.4, metalness: 0.6 }), black = std('#151B24', { roughness: 0.55 });
      const lens = (c, on) => std(on ? c : '#2B3441', on ? { emissive: c, emissiveIntensity: 1.7 } : { roughness: 0.4 });
      const disc = new THREE.CylinderGeometry(0.15, 0.15, 0.05, 20);
      const light = (x, y, z, m) => { const d = mesh(disc, m, false); d.rotation.x = Math.PI / 2; d.position.set(...W3(x, y, z)); parent.add(d); };
      const x = RW + 0.75, z = IZ + RW + 0.8, y = CURB_H + 5.6;
      const pole = mesh(geo.pole, steel, true); pole.scale.set(1.5, 6.1, 1.5); pole.position.set(...W3(x, CURB_H + 3.05, z)); parent.add(pole);
      box(parent, -0.6, x, y - 0.05, y + 0.05, z - 0.05, z + 0.05, steel);
      box(parent, -0.5, 1.4, y - 0.27, y + 0.27, z - 0.24, z - 0.02, black);
      [['#EF4444', false], ['#F59E0B', false], ['#22C55E', false], ['#22C55E', true]].forEach(([c, on], i) => light(-0.24 + i * 0.46, y, z - 0.26, lens(c, on)));
      [[-RW - 0.7, IZ - RW - 0.7], [RW + 0.7, IZ - RW - 0.7], [-RW - 0.7, IZ + RW + 0.7], [x, z]].forEach(([px, pz], i) => {
        if (i < 3) { const p = mesh(geo.pole, steel, true); p.scale.set(0.8, 2.9, 0.8); p.position.set(...W3(px, CURB_H + 1.45, pz)); parent.add(p); }
        box(parent, px - 0.17, px + 0.17, CURB_H + 2.25, CURB_H + 2.95, pz - 0.26, pz - 0.04, black);
        light(px, CURB_H + 2.77, pz - 0.27, lens('#EF4444', false)); light(px, CURB_H + 2.43, pz - 0.27, lens('#22C55E', true));
      });
    }

    // ---- 자동차: 옆모습을 그려 두께를 준 둥근 차체 ----
    const LEN = 4.2, ARCH = 0.42, WHEELS = [0.86, 3.34];
    function bodyGeometry(width) {
      const s = new THREE.Shape();
      s.moveTo(0.1, 0.27);
      WHEELS.forEach(c => { s.lineTo(c - ARCH, 0.27); s.absarc(c, 0.27, ARCH, Math.PI, 0, true); });
      s.lineTo(4.1, 0.27); s.quadraticCurveTo(4.2, 0.28, 4.2, 0.46); s.lineTo(4.17, 0.68);
      s.quadraticCurveTo(4.08, 0.84, 3.1, 0.93); s.lineTo(0.5, 0.97); s.quadraticCurveTo(0.06, 0.95, 0.03, 0.72); s.lineTo(0, 0.42); s.quadraticCurveTo(0, 0.28, 0.1, 0.27);
      return extrude(s, width, 0.06);
    }
    function cabinShape(inset) {
      const s = new THREE.Shape();
      s.moveTo(0.42 + inset, 0.93); s.quadraticCurveTo(0.62 + inset, 1.38 - inset * 0.4, 1.05, 1.47 - inset * 0.4);
      s.lineTo(2.1, 1.47 - inset * 0.4); s.quadraticCurveTo(2.55 - inset, 1.4 - inset * 0.4, 3.1 - inset, 0.93);
      return s;
    }
    function extrude(shape, width, bevel) {
      const g = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 14 });
      g.translate(0, 0, bevel);
      return g;
    }
    const carGeo = {
      body: bodyGeometry(1.8), glass: extrude(cabinShape(0.05), 1.58, 0.1), roof: null,
      tire: new THREE.CylinderGeometry(0.33, 0.33, 0.22, 24), hub: new THREE.CylinderGeometry(0.2, 0.2, 0.235, 12),
    };
    function car(parent, c) {
      const g = new THREE.Group(), oncoming = c.x0 < 0;   // 오른쪽 통행: 왼쪽 차로의 차는 앞모습이 보인다
      const paint = std(c.col, { roughness: 0.28, metalness: 0.25, envMapIntensity: 1.2 });
      const glass = std('#1B2B3D', { roughness: 0.08, metalness: 0.4, envMapIntensity: 1.5 }), trim = std('#1F2733', { roughness: 0.6 });
      const part = (x0, x1, y0, y1, z0, z1, m) => { const b = mesh(geo.box, m, false); b.scale.set(x1 - x0, y1 - y0, z1 - z0); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.add(b); };
      g.add(mesh(carGeo.body, paint, true));
      const cabin = mesh(carGeo.glass, glass, true); cabin.position.z = 0.11; g.add(cabin);
      part(1.0, 2.15, 1.45, 1.5, 0.22, 1.58, paint);                     // 지붕
      [0.115, 1.66].forEach(z => part(1.62, 1.72, 0.95, 1.46, z - 0.012, z + 0.03, paint)); // 문 기둥
      part(4.13, 4.22, 0.3, 0.42, 0.25, 1.55, trim); part(-0.02, 0.05, 0.3, 0.42, 0.25, 1.55, trim);
      part(4.12, 4.205, 0.5, 0.62, 0.55, 1.25, trim);                    // 그릴
      const head = std('#FFFBE8', { emissive: '#FFF6D0', emissiveIntensity: 1.1 }), tail = std('#E11D2E', { emissive: '#D1101F', emissiveIntensity: 0.9 }), plate = std('#F8FAFC', { roughness: 0.6 });
      [[0.12, 0.46], [1.34, 1.68]].forEach(([z0, z1]) => { part(4.08, 4.2, 0.55, 0.7, z0, z1, head); part(-0.012, 0.09, 0.6, 0.76, z0, z1, tail); });
      part(4.19, 4.215, 0.34, 0.45, 0.66, 1.14, plate); part(-0.025, 0.02, 0.45, 0.56, 0.66, 1.14, plate);
      [0.93, 0.8].forEach((s, i) => { const z = i ? 1.86 : -0.06; part(2.62, 2.78, 0.92, 1.06, z - 0.07, z + 0.07, paint); });   // 옆거울
      WHEELS.forEach(x => [0.13, 1.67].forEach(z => [[carGeo.tire, std('#14181F', { roughness: 0.9 })], [carGeo.hub, std('#C9D1DB', { roughness: 0.3, metalness: 0.7 })]].forEach(([gg, m]) => {
        const w = mesh(gg, m, true); w.rotation.x = Math.PI / 2; w.position.set(x, 0.33, z); g.add(w);
      })));
      g.rotation.y = oncoming ? -Math.PI / 2 : Math.PI / 2;
      g.position.set(...W3(oncoming ? c.x1 : c.x0, 0, oncoming ? c.z1 : c.z0));
      parent.add(g);
    }

    // ---- 사람: 엉덩이·어깨를 축으로 팔다리를 흔들며 인도를 오간다 ----
    const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 5, 14);
    const manGeo = { leg: cap(0.075, 0.6), torso: cap(0.17, 0.36), arm: cap(0.05, 0.42), head: new THREE.SphereGeometry(0.135, 20, 16), hair: new THREE.SphereGeometry(0.147, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), shoe: new THREE.SphereGeometry(0.09, 12, 8) };
    const WALK_SPEED = 0.95, STRIDE = 5.6, TURN_SEC = 0.7;
    const blobTex = kit.canvasTex('blob', 64, 64, g => {
      const rg = g.createRadialGradient(32, 32, 3, 32, 32, 31);
      rg.addColorStop(0, 'rgba(20,28,44,.62)'); rg.addColorStop(0.6, 'rgba(20,28,44,.28)'); rg.addColorStop(1, 'rgba(20,28,44,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    });
    const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });

    // path = { from:[x,z], to:[x,z] } 를 왕복한다. 돌려주는 update(초) 를 매 장면마다 부른다
    function walker(parent, { path, offset = 0, top = '#E2574C', pants = '#334155', hair = '#3B2A20', size = 1 }) {
      const g = new THREE.Group(), skin = std('#F2C6A0', { roughness: 0.7 });
      const shirt = std(top, { roughness: 0.85 }), jean = std(pants, { roughness: 0.9 }), shoe = std('#F1F5F9', { roughness: 0.7 });
      const put = (to, geom, m, px, py, pz, sc) => { const o = mesh(geom, m, false); o.position.set(px, py, pz); if (sc) o.scale.set(...sc); to.add(o); return o; };
      const joint = (x, y) => { const j = new THREE.Group(); j.position.set(x, y, 0); g.add(j); return j; };
      const limbs = [-1, 1].map(side => {
        const hip = joint(side * 0.09, 0.8), shoulder = joint(side * 0.225, 1.26);
        put(hip, manGeo.leg, jean, 0, -0.37, 0); put(hip, manGeo.shoe, shoe, 0, -0.74, 0.05, [0.85, 0.6, 1.4]);
        put(shoulder, manGeo.arm, shirt, side * 0.02, -0.24, 0); put(shoulder, manGeo.head, skin, side * 0.03, -0.52, 0, [0.36, 0.42, 0.36]);
        return { side, hip, shoulder };
      });
      const torso = put(g, manGeo.torso, shirt, 0, 1.07, 0, [1, 1, 0.72]);
      const head = new THREE.Group(); head.position.set(0, 1.5, 0); g.add(head);
      put(head, manGeo.head, skin, 0, 0, 0); put(head, manGeo.hair, std(hair, { roughness: 0.9 }), 0, 0.015, -0.012).rotation.x = -0.22;
      const shadow = new THREE.Mesh(geo.plane, blobMat); shadow.rotation.x = -Math.PI / 2; shadow.scale.set(0.85, 0.85, 1); shadow.position.y = 0.012; g.add(shadow);
      g.scale.setScalar(size); parent.add(g);

      const [ax, az] = path.from, [bx, bz] = path.to, dist = Math.hypot(bx - ax, bz - az), walkSec = dist / WALK_SPEED, half = walkSec + TURN_SEC;
      const yawTo = Math.atan2(bx - ax, -(bz - az));
      return { update(sec) {
        const t = (((sec + offset) % (half * 2)) + half * 2) % (half * 2), back = t >= half, local = back ? t - half : t;
        const k = Math.min(1, local / walkSec), turn = Math.max(0, (local - walkSec) / TURN_SEC), ease = turn * turn * (3 - 2 * turn);
        const along = back ? 1 - k : k, moving = 1 - Math.min(1, turn * 5) * (turn < 0.8 ? 1 : (1 - turn) * 5);
        const swing = Math.sin(local * STRIDE) * 0.5 * moving;
        g.position.set(...W3(ax + (bx - ax) * along, CURB_H + Math.abs(Math.cos(local * STRIDE)) * 0.022 * moving, az + (bz - az) * along));
        g.rotation.y = yawTo + (back ? Math.PI : 0) + ease * Math.PI;
        limbs.forEach(l => { l.hip.rotation.x = l.side * swing; l.shoulder.rotation.x = -l.side * swing * 0.8; l.shoulder.rotation.z = l.side * 0.1; });
        torso.rotation.y = swing * 0.12; head.rotation.y = Math.sin(sec * 0.6 + offset) * 0.18;
      } };
    }

    // ---- 하늘을 천천히 도는 새 몇 마리 ----
    function birds(parent) {
      const wing = new THREE.BufferGeometry();
      wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.22, 1.15, 0.05, 0.12, 0, 0, 0.28], 3));
      const m = new THREE.MeshBasicMaterial({ color: '#3B4B63', side: THREE.DoubleSide });
      const flock = [[0, 0, 0], [-2.6, 0.5, 2.2], [2.4, -0.3, 2.6], [-5, 0.2, 4.4], [4.9, 0.7, 5]].map(([x, y, z], i) => {
        const b = new THREE.Group(), l = new THREE.Mesh(wing, m), r = new THREE.Mesh(wing, m);
        l.scale.x = -1; b.add(l, r); b.position.set(x, y, z); return { b, l, r, i };
      });
      const g = new THREE.Group(); flock.forEach(f => g.add(f.b)); g.scale.setScalar(0.8); parent.add(g);
      return { update(sec) {
        const a = sec * 0.055 + 5.6, R = 58;
        g.position.set(Math.sin(a) * R, 27 + Math.sin(sec * 0.3) * 1.5, -Math.cos(a) * R);
        g.rotation.y = -a - Math.PI / 2;
        flock.forEach(f => { const flap = Math.sin(sec * 6.5 + f.i * 1.3) * 0.55 * (0.45 + 0.55 * Math.max(0, Math.sin(sec * 0.7 + f.i))) + 0.12; f.r.rotation.z = flap; f.l.rotation.z = -flap; });
      } };
    }

    // ---- 편의점 앞 파라솔 자리. 간판을 가리지 않게 낮게 둔다 ----
    function parasol(parent, x, z, y0) {
      const white = std('#F8FAFC', { roughness: 0.6 }), blue = std('#2F7FD1', { roughness: 0.6 }), y = y0;
      const cyl = (r0, r1, h, m, px, py, pz, seg = 18) => { const c = mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m, true); c.position.set(...W3(px, py, pz)); parent.add(c); };
      cyl(0.03, 0.03, 1.9, white, x, y + 0.95, z, 8);
      cyl(0.42, 0.42, 0.05, white, x, y + 0.68, z);
      const seg = 8, cone = new THREE.ConeGeometry(0.98, 0.42, seg, 1, true).toNonIndexed(), col = [];
      const a = new THREE.Color('#F97316'), b = new THREE.Color('#FFFFFF');
      for (let i = 0; i < cone.attributes.position.count; i++) { const c = Math.floor(i / (cone.attributes.position.count / seg)) % 2 ? a : b; col.push(c.r, c.g, c.b); }
      cone.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const top = mesh(cone, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), true);
      top.position.set(...W3(x, y + 1.92, z)); parent.add(top);
      [-1, 1].forEach(s => {
        const sx = x + s * 0.72;
        box(parent, sx - 0.18, sx + 0.18, y + 0.38, y + 0.43, z - 0.18, z + 0.18, blue);
        box(parent, sx + s * 0.15 - 0.02, sx + s * 0.15 + 0.02, y + 0.43, y + 0.82, z - 0.18, z + 0.18, blue);
        [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]].forEach(([dx, dz]) => box(parent, sx + dx - 0.015, sx + dx + 0.015, y, y + 0.38, z + dz - 0.015, z + dz + 0.015, blue));
      });
    }

    return { trees, flowerBeds, lamps, signals, car, walker, birds, parasol, wind };
  }

  window.DIR_PROPS = { create };
})();
