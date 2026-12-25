// ==========================================================
// 🐶 강아지 3D 몸 — assets/pet/puppy.bin(tools/bake_puppy.mjs 가 구운 겉면)에 뼈대를 달고
// 털 무늬(셰이더)·눈·코·입·혀·발바닥·목수건·고깔을 붙인다. 어디에 세울지·무엇을 할지는 쓰는 쪽이 정한다.
//   const dog = PUPPY_MODEL.create(THREE, arrayBuffer);  scene.add(dog.root);  dog.pose(p, t);
//   p = { y, pitch, head:[x,y,z], nod, roll, turn, feet:[[x,y,z]×4], shut, pant, wag,   ← 거실 강아지와 같은 값
//         open(입 벌림), joy(눈웃음), lick(낼름), look:[x,y](눈길), ears(-1 처짐 ~ 1 쫑긋), paws:[0,0](앞발바닥 보이기), hat }
//   feet 순서: 앞(-x) · 앞(+x) · 뒤(-x) · 뒤(+x). 단위: 거실 그림의 1픽셀, 정면 +z, 바닥 y=0. 서 있을 때 y=30, head=[0,51,19]
// 털 무늬는 뼈에 붙기 전 자리(bind)로 칠하므로, 굽는 도구의 모양을 바꾸면 아래 GLSL 좌표도 같이 볼 것.
// ==========================================================
(function () {
  const TRUNK = [0, 30.4, 0], HEAD_REST = [0, 51, 19], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const FUR = { dark: '#46424A', grey: '#635E66', white: '#FBF7EF', cream: '#F2E6D8', pink: '#EBB0A5' };

  // ---------------- 파일 풀기 ----------------
  function parse(buffer) {
    const dv = new DataView(buffer), len = dv.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, len)));
    let at = 4 + len;
    const verts = n => {
      const v = { n: n, p: new Float32Array(n * 3), nm: new Float32Array(n * 3), a: new Float32Array(n), bi: new Uint16Array(n * 4), bw: new Float32Array(n * 4) };
      for (let i = 0; i < n; i++) {
        const o = at + i * 18;
        for (let c = 0; c < 3; c++) { v.p[i * 3 + c] = dv.getInt16(o + c * 2, true) / 256; v.nm[i * 3 + c] = dv.getInt8(o + 6 + c) / 127; }
        v.a[i] = dv.getUint8(o + 9) / 255;
        for (let c = 0; c < 4; c++) { v.bi[i * 4 + c] = dv.getUint8(o + 10 + c); v.bw[i * 4 + c] = dv.getUint8(o + 14 + c) / 255; }
      }
      at += n * 18; return v;
    };
    const tris = n => { const t = []; for (let i = 0; i < n * 3; i++) t.push(dv.getUint16(at + i * 2, true)); at += n * 6; return t; };
    const body = verts(head.body[0]), bodyT = tris(head.body[1]), cloth = verts(head.cloth[0]), clothT = tris(head.cloth[1]);
    return { head, body, bodyT, cloth, clothT };
  }

  // 오른쪽 절반(x>=0)만 저장돼 있으므로 뒤집어 붙인다. 가운데 점은 함께 쓰고, 왼쪽 뼈는 짝을 바꾼다
  function mirrored(v, tri, swap) {
    const map = new Int32Array(v.n), extra = [];
    for (let i = 0; i < v.n; i++) { if (Math.abs(v.p[i * 3]) < 1e-3) map[i] = i; else { map[i] = v.n + extra.length; extra.push(i); } }
    const n = v.n + extra.length, out = { n, p: new Float32Array(n * 3), nm: new Float32Array(n * 3), a: new Float32Array(n), bi: new Uint16Array(n * 4), bw: new Float32Array(n * 4) };
    out.p.set(v.p); out.nm.set(v.nm); out.a.set(v.a); out.bi.set(v.bi); out.bw.set(v.bw);
    extra.forEach((i, k) => {
      const j = v.n + k;
      out.p.set([-v.p[i * 3], v.p[i * 3 + 1], v.p[i * 3 + 2]], j * 3); out.nm.set([-v.nm[i * 3], v.nm[i * 3 + 1], v.nm[i * 3 + 2]], j * 3); out.a[j] = v.a[i];
      for (let c = 0; c < 4; c++) { out.bi[j * 4 + c] = swap[v.bi[i * 4 + c]]; out.bw[j * 4 + c] = v.bw[i * 4 + c]; }
    });
    const index = tri.slice();
    for (let t = 0; t < tri.length; t += 3) index.push(map[tri[t]], map[tri[t + 2]], map[tri[t + 1]]);
    return { v: out, index };
  }

  // ---------------- 털 무늬 ----------------
  const GLSL = `
    uniform vec3 uHead, uDark, uGrey, uWhite, uCream, uPink;
    varying vec3 vBind; varying float vAo; varying vec3 vReg;
    float pHash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float pNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(pHash(i), pHash(i + vec3(1,0,0)), f.x), mix(pHash(i + vec3(0,1,0)), pHash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(pHash(i + vec3(0,0,1)), pHash(i + vec3(1,0,1)), f.x), mix(pHash(i + vec3(0,1,1)), pHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float pIn(float d) { return smoothstep(-0.55, 0.55, d); }
    float pStep(float a, float b, float x) { return mix(a, b, smoothstep(0.0, 1.0, x)); }
    // 하얀 얼굴 털의 위쪽 경계 (머리 크기에 대한 높이): 눈 둘레는 높고 이마 가운데는 뾰족하게 내려온다
    float pFaceTop(float x) {
      if (x < 0.12) return pStep(-0.06, 0.08, x / 0.12);
      if (x < 0.34) return pStep(0.08, 0.27, (x - 0.12) / 0.22);
      if (x < 0.56) return pStep(0.27, 0.13, (x - 0.34) / 0.22);
      if (x < 0.8) return pStep(0.13, -0.2, (x - 0.56) / 0.24);
      return pStep(-0.2, -0.42, (x - 0.8) / 0.22);
    }
    vec3 pupFur(vec3 p) {
      float jag = (pNoise(p * 0.55) - 0.5) * 2.4 + (pNoise(p * 1.35) - 0.5) * 1.2;
      float ax = abs(p.x);
      // 몸: 등은 잿빛, 배·가슴·다리 아래는 하얗다
      float line = 24.5;
      line = mix(line, 14.5, smoothstep(-3.0, -10.0, p.z) * smoothstep(3.5, 6.5, ax));
      line = mix(line, 17.0, smoothstep(8.4, 10.6, ax) * step(0.0, p.z));
      float white = pIn(line - p.y + jag);
      white = max(white, pIn(p.z - 13.2 - max(0.0, ax - 5.4) * 1.15 - max(0.0, p.y - 38.0) * 0.3 + jag));
      white = max(white, pIn(13.6 - p.y + jag - step(p.z, 0.0) * 1.4));
      vec3 coat = mix(uGrey, uDark, smoothstep(33.0, 42.0, p.y) * smoothstep(10.0, -2.0, p.z));
      vec3 col = mix(coat, uWhite, white);
      // 꼬리: 위는 잿빛, 말린 안쪽과 끝은 하얗다
      if (vReg.z > 0.01) {
        float tip = max(pIn(10.8 - distance(p, vec3(0.0, 58.6, -11.0)) + jag), pIn(10.6 - length(p - vec3(0.0, 49.5, -17.5)) + jag));
        col = mix(col, mix(uDark, uWhite, tip), smoothstep(0.3, 0.7, vReg.z));
      }
      // 머리: 하얀 얼굴, 눈썹 점 두 개, 이마 가운데 가는 흰 줄
      if (vReg.x > 0.01) {
        vec3 q = p - uHead, u = (q - vec3(0.0, 1.4, -1.0)) / vec3(14.6, 13.4, 12.6);
        float front = smoothstep(-0.16, 0.1, u.z);
        float top = mix(-0.52, pFaceTop(abs(u.x)), front) + jag * 0.034;
        float face = smoothstep(-0.04, 0.04, top - u.y);
        vec2 b = vec2((abs(q.x) - 5.5) / 2.7, (q.y - 7.5 + (abs(q.x) - 5.5) * 0.3) / 1.6);
        float brow = (1.0 - smoothstep(0.82, 1.12, length(b) + jag * 0.07)) * step(4.0, q.z);
        float blaze = (1.0 - smoothstep(0.3, 0.95, abs(q.x) + (q.y - 3.0) * 0.1 - 0.55 + jag * 0.22)) * smoothstep(1.0, 4.0, q.y) * (1.0 - smoothstep(9.5, 13.5, q.y)) * step(5.0, q.z);
        vec3 skull = mix(uGrey, uDark, smoothstep(2.0, 10.0, q.y + jag));
        vec3 head = mix(skull, uWhite, max(max(face, brow), blaze * 0.9));
        head = mix(head, mix(uCream, uPink, smoothstep(10.0, 14.5, q.y)), vReg.y);
        col = mix(col, head, smoothstep(0.28, 0.72, vReg.x));
      }
      return col * (0.955 + 0.09 * pNoise(p * vec3(1.9, 0.8, 1.9)));
    }`;

  function furMaterial(THREE, head) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.87, metalness: 0 });
    const uniforms = { uHead: { value: new THREE.Vector3(...head) }, uDark: { value: new THREE.Color(FUR.dark) }, uGrey: { value: new THREE.Color(FUR.grey) }, uWhite: { value: new THREE.Color(FUR.white) }, uCream: { value: new THREE.Color(FUR.cream) }, uPink: { value: new THREE.Color(FUR.pink) } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; attribute vec3 reg; varying vec3 vBind; varying float vAo; varying vec3 vReg;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position; vAo = ao; vReg = reg;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}`)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = pupFur(vBind) * mix(vec3(0.64, 0.54, 0.54), vec3(1.0), vAo);')
        // 가장자리를 밝혀 솜털처럼 보이게 한다
        .replace('#include <opaque_fragment>', '{ float rimF = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.6); outgoingLight += (diffuseColor.rgb * 0.7 + 0.03) * rimF * vAo; }\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'puppy-fur-1';
    return m;
  }

  function clothMaterial(THREE) {
    const m = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.68, metalness: 0, side: THREE.DoubleSide });
    const uniforms = { uCloth: { value: new THREE.Color('#4A78C8') }, uHem: { value: new THREE.Color('#355CA8') }, uStitch: { value: new THREE.Color('#A9C6F2') } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying float vHem; varying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHem = ao; vBind = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uCloth, uHem, uStitch; varying float vHem; varying vec3 vBind;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 c = mix(uCloth, uHem, smoothstep(0.85, 0.88, vHem));
          c = mix(c, uStitch, smoothstep(0.775, 0.79, vHem) * (1.0 - smoothstep(0.81, 0.825, vHem)) * step(0.35, fract((abs(vBind.x) + vBind.z) * 0.55)));
          diffuseColor.rgb = c * (0.9 + 0.14 * smoothstep(0.0, 0.3, vHem));`);
    };
    m.customProgramCacheKey = () => 'puppy-cloth-1';
    return m;
  }

  function starShape(THREE) {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.48 : 1, a = Math.PI / 2 + i / 10 * Math.PI * 2; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 2 }); g.translate(0, 0, -0.1); return g;
  }

  function create(THREE, buffer) {
    const data = parse(buffer), H = data.head.head, names = data.head.bones.map(b => b[0]), bind = {};
    data.head.bones.forEach(([n, x, y, z]) => { bind[n] = new THREE.Vector3(x, y, z); });
    const swap = names.map(n => { const m = n.match(/^(.*)([RL])$/); return m ? names.indexOf(m[1] + (m[2] === 'R' ? 'L' : 'R')) : names.indexOf(n); });
    const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), E = new THREE.Euler();
    const root = new THREE.Group(), bones = names.map(n => { const b = new THREE.Bone(); b.name = n; b.position.copy(bind[n]); root.add(b); return b; }), bone = Object.fromEntries(names.map((n, i) => [n, bones[i]]));
    root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones), identity = new THREE.Matrix4();
    const skinned = (half, tri, material, extra) => {
      const { v, index } = mirrored(half, tri, swap), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(v.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(v.nm, 3)); g.setAttribute('ao', new THREE.BufferAttribute(v.a, 1));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(v.bi, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(v.bw, 4)); g.setIndex(index);
      if (extra) extra(g, v);
      const mesh = new THREE.SkinnedMesh(g, material); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; root.add(mesh); mesh.bind(skeleton, identity); return mesh;
    };
    // 부위 표시: x=머리·귀, y=귓속(분홍), z=꼬리
    const regions = (g, v) => {
      const reg = new Float32Array(v.n * 3), isHead = names.map(n => /^(head|ear)/.test(n)), isEar = names.map(n => /^ear/.test(n)), isTail = names.map(n => /^tail/.test(n));
      // 귓속 세모(머리 기준 x·y): 이 안쪽의 앞을 보는 면만 분홍
      const EAR = [[6.4, 10.6], [11.3, 9.2], [11.5, 17.2]], outside = (x, y) => {
        let best = Infinity, sign = 0;
        for (let k = 0; k < 3; k++) { const [ax, ay] = EAR[k], [bx, by] = EAR[(k + 1) % 3], ex = bx - ax, ey = by - ay, h = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1); best = Math.min(best, Math.hypot(x - ax - ex * h, y - ay - ey * h)); sign += Math.sign(ex * (y - ay) - ey * (x - ax)); }
        return Math.abs(sign) === 3 ? -best : best;
      };
      for (let i = 0; i < v.n; i++) {
        let head = 0, ear = 0, tail = 0;
        for (let c = 0; c < 4; c++) { const b = v.bi[i * 4 + c], w = v.bw[i * 4 + c]; if (isHead[b]) head += w; if (isEar[b]) ear += w; if (isTail[b]) tail += w; }
        const inner = ear > 0.3 ? clamp((v.nm[i * 3 + 2] - 0.3) / 0.3, 0, 1) * clamp((1.25 - outside(Math.abs(v.p[i * 3]), v.p[i * 3 + 1] - H[1])) / 0.9, 0, 1) : 0;
        reg.set([head, inner, tail], i * 3);
      }
      g.setAttribute('reg', new THREE.BufferAttribute(reg, 3));
    };
    const body = skinned(data.body, data.bodyT, furMaterial(THREE, H), regions);
    const scarf = skinned(data.cloth, data.clothT, clothMaterial(THREE));

    // ---------------- 얼굴 ----------------
    const std = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.7 }, o || {})), white = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    const ball = new THREE.SphereGeometry(1, 24, 18);
    const put = (parent, geo, mat, p, s, r) => { const m = new THREE.Mesh(geo, mat); m.position.set(p[0], p[1], p[2]); if (s) m.scale.set(s[0], s[1], s[2]); if (r) m.rotation.set(r[0], r[1], r[2]); m.castShadow = false; parent.add(m); return m; };
    const group = (parent, p) => { const g = new THREE.Group(); if (p) g.position.copy(p); parent.add(g); return g; };
    const mark = (m, s, lift) => { const n = V(m[3] * s, m[4], m[5]).normalize(); return { p: V(m[0] * s, m[1], m[2]).addScaledVector(n, lift || 0), n }; };
    const facing = (n, mix) => Q().setFromUnitVectors(V(0, 0, 1), n.clone().lerp(V(0, 0, 1), mix).normalize());
    const tube = (points, radius) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, radius, 8, false);
    const face = bone.head, marks = data.head.marks;

    const rimM = std('#24140E', { roughness: 0.28 }), irisM = std('#7C431C', { roughness: 0.16, emissive: '#3A1C08', emissiveIntensity: 0.45 }), pupilM = std('#150A06', { roughness: 0.06 }), lidM = std('#2B1C1A', { roughness: 0.6 });
    const eyes = [-1, 1].map(s => {
      const { p, n } = mark(marks.eye, s, -0.8), socket = group(face, p); socket.quaternion.copy(facing(n, 0.45));
      const open = group(socket), gaze = group(open), rim = put(open, ball, rimM, [0, 0, 0], [2.45, 2.8, 1.25]); open.add(gaze);
      put(gaze, ball, irisM, [0, -0.05, 0.8], [1.98, 2.3, 0.62]); put(gaze, ball, pupilM, [0, 0.05, 1.2], [1.22, 1.5, 0.4]);
      put(gaze, ball, white, [-0.7, 0.95, 1.5], [0.62, 0.66, 0.3]); put(gaze, ball, white, [0.62, -0.75, 1.48], [0.3, 0.3, 0.18]);
      const happy = put(socket, tube([V(-2.4, -0.5, 1.15), V(0, 1.15, 1.75), V(2.4, -0.5, 1.15)], 0.55), lidM, [0, 0, 0]);
      const sleepy = put(socket, tube([V(-2.4, 0.35, 1.15), V(0, -0.95, 1.7), V(2.4, 0.35, 1.15)], 0.5), lidM, [0, 0, 0]);
      happy.visible = sleepy.visible = false; return { open, gaze, happy, sleepy, rim };
    });

    // 코
    const noseGeo = ball.clone(), np = noseGeo.attributes.position;
    for (let i = 0; i < np.count; i++) { const y = np.getY(i); if (y < 0) np.setX(i, np.getX(i) * (1 + y * 0.42)); }
    noseGeo.computeVertexNormals();
    const nose = group(face, mark(marks.nose, 1, -0.4).p); nose.quaternion.copy(facing(mark(marks.nose, 1).n, 0.6));
    put(nose, noseGeo, std('#2A1B19', { roughness: 0.22 }), [0, 0, 0], [2.85, 2.05, 1.8]);
    put(nose, ball, new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.75 }), [-0.85, 0.85, 1.6], [0.75, 0.42, 0.22], [0, 0, 0.35]);

    // 입: 코 밑 선, 웃는 입꼬리, 벌린 입과 혀
    const lineM = std('#46302C', { roughness: 0.6 });
    [-1, 1].forEach(s => put(face, tube(marks.smile.map(m => mark(m, s, 0.2).p), 0.29), lineM, [0, 0, 0]));
    put(face, tube(marks.cleft.map(m => mark(m, 1, 0.18).p), 0.27), lineM, [0, 0, 0]);
    const lip = mark(marks.smile[0], 1, 0).p, mouth = group(face, V(0, lip.y - 0.55, lip.z - 0.55));
    const maw = group(mouth); put(maw, ball, std('#7E2A36', { roughness: 0.6 }), [0, -1.25, -0.15], [3.0, 1.75, 1.5]);
    const tongue = group(mouth), tongueM = std('#F28B93', { roughness: 0.45 });
    put(tongue, ball, tongueM, [0, -1.35, 0.55], [1.95, 2.35, 0.85]);
    put(tongue, tube([V(0, 0.1, 1.3), V(0, -1.5, 1.45), V(0, -2.7, 1.3)], 0.16), std('#D96A78', { roughness: 0.6 }), [0, 0, 0]);

    // ---------------- 발바닥 (들었을 때 보인다) ----------------
    const padM = std('#8A5754', { roughness: 0.55 });
    ['fpL', 'fpR', 'hpL', 'hpR'].forEach(n => {
      const paw = bone[n];
      put(paw, ball, padM, [0, -4.85, 1.9], [2.55, 0.75, 2.2]);
      [[-2.75, -4.45, 5.6], [0, -4.4, 6.5], [2.75, -4.45, 5.6]].forEach(p => put(paw, ball, padM, p, [1.12, 0.72, 1.2]));
    });

    // ---------------- 목수건 별: 천의 한 점과 똑같이 움직인다 (보는 사람 기준 오른쪽 아래) ----------------
    const cp = scarf.geometry.attributes.position, cn = scarf.geometry.attributes.normal;
    let best = 0, score = -Infinity; for (let i = 0; i < cp.count; i++) { const v = cp.getZ(i) - 0.5 * ((cp.getX(i) - 4.2) ** 2 + (cp.getY(i) - 24.5) ** 2); if (v > score) { score = v; best = i; } }
    const sn = V(cn.getX(best), cn.getY(best), cn.getZ(best)).normalize(); if (sn.z < 0) sn.negate();
    const starGeo = starShape(THREE); starGeo.scale(2.7, 2.7, 2.7); starGeo.applyQuaternion(facing(sn, 0.25)); starGeo.translate(cp.getX(best) + sn.x * 0.8, cp.getY(best) + sn.y * 0.8, cp.getZ(best) + sn.z * 0.8);
    ['skinIndex', 'skinWeight'].forEach(name => {
      const from = scarf.geometry.attributes[name], count = starGeo.attributes.position.count, data = name === 'skinIndex' ? new Uint16Array(count * 4) : new Float32Array(count * 4);
      for (let i = 0; i < count; i++) for (let c = 0; c < 4; c++) data[i * 4 + c] = from.getComponent(best, c);
      starGeo.setAttribute(name, new THREE.BufferAttribute(data, 4));
    });
    const star = new THREE.SkinnedMesh(starGeo, std('#FFC733', { roughness: 0.3, metalness: 0.25, emissive: '#8A5A00', emissiveIntensity: 0.35 }));
    star.frustumCulled = false; scarf.add(star); star.bind(skeleton, identity);

    // ---------------- 고깔모자 ----------------
    const hat = group(face, V(1.0, 12.6, 2.4)); hat.rotation.set(0.12, 0, -0.18); hat.scale.setScalar(1.18); hat.visible = false;
    const cone = new THREE.ConeGeometry(4.9, 11.5, 40); cone.translate(0, 5.75, 0); put(hat, cone, std('#53A6EA', { roughness: 0.5 }), [0, 0, 0]);
    put(hat, new THREE.TorusGeometry(4.75, 0.75, 10, 40), std('#FFF6E0', { roughness: 0.8 }), [0, 0.45, 0], null, [Math.PI / 2, 0, 0]);
    put(hat, ball, std('#FFCE3A', { roughness: 0.55, emissive: '#6A4A00', emissiveIntensity: 0.3 }), [0, 11.8, 0], [1.9, 1.9, 1.9]);
    [[0.3, 2.8], [2.3, 5.6], [-1.9, 6.9], [4.4, 3.4], [-4.3, 2.6]].forEach(([a, y]) => { const r = 4.9 * (1 - y / 11.5); put(hat, ball, white, [Math.sin(a) * r, y, Math.cos(a) * r], [0.62, 0.62, 0.62]); });

    // ---------------- 자세 ----------------
    const T = V(...TRUNK), qx = Q(), qh = Q(), qa = Q(), down = V(0, -1, 0), tmp = V(0, 0, 0);
    const trunk = (j, y) => tmp.copy(j).sub(T).applyQuaternion(qx).add(V(0, y, 0)).clone();
    const headShift = V(H[0] - HEAD_REST[0], H[1] - HEAD_REST[1], H[2] - HEAD_REST[2]);
    const onHead = name => bind[name].clone().sub(bind.head).applyQuaternion(qh).add(bone.head.position);
    const legs = [['L', 1], ['R', 1], ['L', -1], ['R', -1]].map(([side, f], i) => {
      const k = f > 0 ? 'f' : 'h', up = bone[`${k}u${side}`], lo = bone[`${k}l${side}`], paw = bone[`${k}p${side}`];
      return { i, f, up, lo, paw, s: side === 'R' ? 1 : -1, hip: bind[up.name], l1: bind[up.name].distanceTo(bind[lo.name]), l2: bind[lo.name].distanceTo(bind[paw.name]), pole: V(0, 0, f > 0 ? -1 : 1) };
    });
    function limb(leg, hip, ankle, pole) {
      const d = ankle.clone().sub(hip), dist = Math.max(1e-3, d.length()), dir = d.multiplyScalar(1 / dist), stretch = Math.max(1, dist / (leg.l1 + leg.l2));
      const L = clamp(dist / stretch, Math.abs(leg.l1 - leg.l2) + 0.01, leg.l1 + leg.l2 - 0.001), cos = clamp((leg.l1 * leg.l1 + L * L - leg.l2 * leg.l2) / (2 * leg.l1 * L), -1, 1);
      const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
      const knee = hip.clone().addScaledVector(dir, leg.l1 * cos * stretch).addScaledVector(side, leg.l1 * Math.sqrt(1 - cos * cos) * stretch);
      leg.up.position.copy(hip); leg.up.quaternion.setFromUnitVectors(down, knee.clone().sub(hip).normalize()); leg.up.scale.set(1, stretch, 1);
      leg.lo.position.copy(knee); leg.lo.quaternion.setFromUnitVectors(down, ankle.clone().sub(knee).normalize()); leg.lo.scale.set(1, stretch, 1);
    }

    function pose(p, t) {
      const shut = p.shut || 0, joy = p.joy || 0, look = p.look || [0, 0], ears = p.ears || 0, lick = p.lick || 0, paws = p.paws || [0, 0];
      qx.setFromEuler(E.set(p.pitch, 0, 0));
      ['chest', 'hips'].forEach(n => { bone[n].position.copy(trunk(bind[n], p.y)); bone[n].quaternion.copy(qx); });
      qh.setFromEuler(E.set(p.nod, p.turn, p.roll));
      bone.head.position.set(p.head[0], p.head[1], p.head[2]).add(headShift); bone.head.quaternion.copy(qh);
      bone.neck.position.copy(trunk(bind.neck, p.y)).lerp(onHead('neck'), 0.5); bone.neck.quaternion.copy(qx).slerp(qh, 0.5);
      // 귀: 가끔 쫑긋, 자거나 시무룩하면 뒤로 눕는다
      ['earL', 'earR'].forEach((n, i) => {
        const s = i ? 1 : -1, flick = shut < 0.5 && Math.sin(t * 0.8 + i * 2.2) > 0.95 ? Math.sin(t * 23) * 0.13 : 0, droop = shut * 0.34 + Math.max(0, -ears) * 0.55 - Math.max(0, ears) * 0.09 + flick;
        bone[n].position.copy(onHead(n)); bone[n].quaternion.copy(qh).multiply(qa.setFromEuler(E.set(-shut * 0.28 - Math.max(0, -ears) * 0.3, 0, -s * droop)));
      });
      // 다리
      legs.forEach(leg => {
        const foot = p.feet[leg.i], hip = trunk(leg.hip, p.y), ankle = V(foot[0] + leg.s * (leg.f > 0 ? 0.3 : 0.6), foot[1] + 1.2, foot[2] + (leg.f > 0 ? -1.7 : 0.3));
        const lift = leg.f > 0 ? paws[leg.i] : 0;
        limb(leg, hip, ankle, lift > 0.05 ? leg.pole.clone().lerp(V(leg.s, -0.35, 0.35), clamp((lift - 0.05) / 0.45, 0, 1)).normalize() : leg.pole);
        leg.paw.position.copy(ankle); leg.paw.quaternion.setFromEuler(E.set(-lift * 1.45, 0, leg.s * lift * -0.18));
      });
      // 꼬리: 엉덩이에서부터 마디마다 조금 늦게 흔들린다
      const wag = p.wag || 0;
      let prev = null;
      ['tail1', 'tail2', 'tail3'].forEach((n, i) => {
        const swing = Math.sin(t * 8.5 - i * 0.75) * wag * (i ? 0.2 : 0.24);
        const local = qa.setFromEuler(E.set(i ? 0 : shut * 0.2, 0, swing + (i ? shut * 0.1 : shut * 0.45)));
        const b = bone[n];
        if (!prev) { b.position.copy(trunk(bind[n], p.y)); b.quaternion.copy(qx).multiply(local); }
        else { b.position.copy(bind[n]).sub(bind[prev.name]).applyQuaternion(prev.quaternion).add(prev.position); b.quaternion.copy(prev.quaternion).multiply(local); }
        prev = b;
      });
      // 눈
      const closed = shut > 0.5 || (t % 4.3) < 0.13, smile = joy > 0.5 && shut <= 0.5;
      eyes.forEach(e => { e.open.visible = !closed && !smile; e.happy.visible = smile; e.sleepy.visible = closed && !smile; e.gaze.position.set(clamp(look[0], -1, 1) * 0.55, clamp(look[1], -1, 1) * 0.45, 0); });
      // 입과 혀
      const open = p.open == null ? (shut > 0.5 ? 0 : 1) : p.open, pant = (p.pant || 0) * (0.5 + 0.5 * Math.sin(t * 9));
      maw.visible = open > 0.05; maw.scale.y = Math.max(0.05, open * (1 - lick * 0.6));
      tongue.visible = open > 0.05 || lick > 0.05;
      tongue.position.set(0, lick * 0.9 - (1 - Math.max(open, lick)) * -0.8 - pant * 0.28, lick * 0.5); tongue.rotation.x = -0.12 - lick * 0.6; tongue.scale.set(1, clamp(0.55 + 0.45 * open + pant * 0.14, 0.3, 1.2), 1);
      hat.visible = Boolean(p.hat);
    }

    const dispose = () => root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(m => m.dispose()); } });
    return { root, pose, dispose, body, scarf, bones: bone };
  }

  window.PUPPY_MODEL = { create };
})();
