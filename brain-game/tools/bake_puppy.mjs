// ==========================================================
// 🐶 강아지 몸을 빚어 assets/pet/puppy.bin 으로 굽는 도구 (앱에서는 쓰지 않는다)
//   node tools/bake_puppy.mjs assets/pet/puppy.bin [촘촘함=1.0]   (brain-game 폴더에서)
// 둥근 덩어리(타원·원뿔)를 부드럽게 이어 붙인 뒤 겉면만 떠서, 뼈대에 따라 움직일 무게와 그늘까지 함께 저장한다.
// 좌우가 같으므로 오른쪽 절반만 저장하고 앱에서 뒤집어 붙인다. 단위: 거실 그림의 1픽셀, 정면 +z, 바닥 y=0.
// 모양을 바꾸면 puppy_model.js 의 무늬(GLSL) 좌표도 같이 볼 것.
// ==========================================================
import fs from 'fs';
const OUT = process.argv[2] || 'puppy.bin', STEP = +(process.argv[3] || 1.0), H = [0, 52, 17];
const { hypot, min, max, abs, sqrt, exp, sin, cos, PI } = Math;

// ---------------- 덩어리 모양 ----------------
const smin = (a, b, k) => { if (k <= 0) return min(a, b); const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (c, r, rot = 0) => { const cs = cos(rot), sn = sin(rot); return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; if (rot) { const X = x * cs + y * sn; y = -x * sn + y * cs; x = X; } const a = x / r[0], b = y / r[1], d = z / r[2], k0 = hypot(a, b, d), k1 = hypot(a / r[0], b / r[1], d / r[2]); return k1 < 1e-6 ? -min(...r) : k0 * (k0 - 1) / k1; }; };
const cone = (a, b, r1, r2) => {                                          // 양 끝이 둥근 원뿔
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], yy = px * bx + py * by + pz * bz, zz = yy - l2, qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy, x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2, k = Math.sign(rr) * rr * rr * x2; if (Math.sign(zz) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2; if (Math.sign(yy) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1; return (sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1; };
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], cl = v => min(1, max(0, v));
const plate = (a, b, c, r) => {                                           // 두께가 있는 둥근 세모(귀)
  const ba = sub(b, a), cb = sub(c, b), ac = sub(a, c), n = cross(ba, ac), nn = dot(n, n), e1 = cross(ba, n), e2 = cross(cb, n), e3 = cross(ac, n);
  return (x, y, z) => { const p = [x, y, z], pa = sub(p, a), pb = sub(p, b), pc = sub(p, c), inside = Math.sign(dot(e1, pa)) + Math.sign(dot(e2, pb)) + Math.sign(dot(e3, pc)); let d; if (inside < 2) { const s = (e, q) => { const h = cl(dot(e, q) / dot(e, e)); return (e[0] * h - q[0]) ** 2 + (e[1] * h - q[1]) ** 2 + (e[2] * h - q[2]) ** 2; }; d = min(s(ba, pa), s(cb, pb), s(ac, pc)); } else d = dot(n, pa) ** 2 / nn; return sqrt(d) - r; };
};
const h3 = (x, y, z) => [H[0] + x, H[1] + y, H[2] + z];

// ---------------- 강아지 설계도: 뼈 이름 b, 이어 붙이는 부드러움 k, s=1 이면 양쪽에 하나씩 ----------------
const P = [];
const add = (b, k, f, s = 0) => P.push({ b, k, f, s });
// 몸통
add('chest', 0, ell([0, 30.6, 8.0], [11.2, 12.0, 11.0]));
add('chest', 4, cone([0, 30.6, 4], [0, 30.3, -3], 10.8, 10.4));
add('hips', 4, cone([0, 30.3, -3], [0, 30.4, -10], 10.4, 10.3));
add('hips', 4, ell([0, 30.3, -12.6], [10.8, 10.7, 9.4]));
add('chest', 4, ell([0, 30.5, 13.6], [8.6, 9.8, 6.4]));
// 목
add('neck', 6, cone([0, 45, 13], [0, 36, 8.6], 10.4, 11.6));
// 머리
add('head', 5, ell(h3(0, 1.4, -1.0), [14.6, 13.4, 12.6]));
add('head', 5, ell(h3(7.4, -4.6, 1.4), [8.6, 7.6, 8.4]), 1);
add('head', 2.6, ell(h3(0, -4.7, 10.4), [6.3, 4.7, 6.4]));
add('head', 2.4, cone(h3(0, 2.0, 10.0), h3(0, -2.2, 14.6), 2.8, 2.3));
add('head', 1.5, ell(h3(2.5, -5.2, 13.3), [3.9, 3.4, 3.9]), 1);
// 볼·정수리 털뭉치
[[[10.4, -1.6, -0.6], [15.2, -6.2, -1.9], 3.6], [[10.0, -5.6, 0], [13.6, -11.0, -1.0], 3.4], [[8.2, -8.6, 0.8], [10.8, -13.6, 0.2], 3.0]].forEach(([a, b, r]) => add('head', 3.0, cone(h3(...a), h3(...b), r, 1.5), 1));
add('head', 2.6, cone(h3(0, 12.2, 2.4), h3(0, 15.2, 4.2), 2.8, 1.5)); add('head', 2.6, cone(h3(2.2, 12.0, 1.8), h3(3.8, 14.4, 3.0), 2.4, 1.3), 1);
// 귀 (앞쪽을 오목하게 판다)
const earOut = plate(h3(3.9, 10.0, -1.8), h3(12.8, 5.4, -3.4), h3(12.2, 21.2, -2.6), 2.15), earIn = plate(h3(6.2, 11.0, 1.2), h3(11.6, 8.4, -0.1), h3(11.6, 17.8, 0.0), 1.45);
add('ear', 2.4, (x, y, z) => smax(earOut(x, y, z), -earIn(x, y, z), 0.9), 1);
// 목덜미·가슴 털
add('neck', 2.0, cone([9.0, 40.5, 9.5], [12.5, 33.8, 8.2], 3.4, 0.8), 1);
add('chest', 1.8, cone([0, 28, 17.0], [0, 19.6, 19.2], 4.2, 0.9)); add('chest', 1.8, cone([3.8, 29, 16.2], [5.2, 22.0, 18.2], 3.4, 0.8), 1);
// 앞다리
add('fu', 3.4, cone([6.5, 26.5, 10.6], [6.5, 16, 10.8], 5.5, 4.6), 1);
add('fl', 2.0, cone([6.5, 16, 10.8], [6.5, 7, 10.8], 4.5, 4.1), 1);
add('fu', 1.4, cone([7.4, 18, 7.4], [7.9, 14.2, 3.8], 2.3, 0.6), 1);
const flat = f => (x, y, z) => smax(f(x, y, z), 0.05 - y, 0.9);
add('fp', 1.8, flat(ell([6.5, 3.5, 12.8], [5.0, 3.5, 5.9])), 1);
[[-2.9, 17.2], [0, 18.0], [2.9, 17.2]].forEach(([dx, z]) => add('fp', 0.7, flat(ell([6.5 + dx, 2.9, z], [1.85, 2.5, 2.5])), 1));
// 뒷다리
add('hu', 3.6, ell([6.8, 24.0, -11.8], [5.6, 9.0, 7.4]), 1);
add('hl', 2.2, cone([6.8, 16, -12.2], [6.8, 7, -12.2], 4.6, 4.0), 1);
add('hu', 1.6, cone([7.2, 21.6, -17], [7.8, 16.6, -20.6], 3.0, 0.8), 1);
add('hp', 1.8, flat(ell([6.8, 3.5, -10.2], [5.0, 3.5, 6.1])), 1);
[[-2.9, -5.6], [0, -4.8], [2.9, -5.6]].forEach(([dx, z]) => add('hp', 0.7, flat(ell([6.8 + dx, 2.9, z], [1.85, 2.5, 2.5])), 1));
// 꼬리: 등 위로 말린 복슬복슬한 꼬리
const T = [[35.5, -19, 4.0], [42.0, -25.6, 5.2], [50.5, -28.6, 6.4], [58.8, -25.6, 6.7], [63.0, -18.8, 5.5], [61.4, -12.8, 3.7], [57.8, -9.4, 1.1]], TB = ['tail1', 'tail1', 'tail2', 'tail2', 'tail3', 'tail3'];
TB.forEach((b, i) => add(b, i ? 2 : 3, cone([0, T[i][0], T[i][1]], [0, T[i + 1][0], T[i + 1][1]], T[i][2], T[i + 1][2])));
[['tail2', [0, 52.5, -30.5], [0, 55.9, -33.4], 3.8], ['tail2', [0, 61, -28], [0, 64.6, -29.1], 3.8], ['tail3', [0, 65, -20.5], [0, 67.9, -18.6], 3.2], ['tail3', [2.4, 60, -17], [3.4, 58.8, -13.5], 2.8, 1], ['tail2', [3.2, 56, -27], [4.6, 58.9, -29.0], 3.2, 1]].forEach(([b, p, q, r, s]) => add(b, 3.5, cone(p, q, r, 2.4), s || 0));

// ---------------- 뼈대: 이름 → 붙어 있는 자리 ----------------
const JOINT = { chest: [0, 31, 8], hips: [0, 30.5, -12], neck: [0, 38, 9.6], head: H, ear: h3(8.8, 9.6, -2.4), fu: [6.5, 27, 10.8], fl: [6.5, 16, 10.8], fp: [6.5, 5.2, 10.8], hu: [6.8, 27, -12.2], hl: [6.8, 16, -12.2], hp: [6.8, 5.2, -12.2], tail1: [0, 35.5, -19], tail2: [0, 47, -27.4], tail3: [0, 60.5, -23.5] };
const PAIR = ['ear', 'fu', 'fl', 'fp', 'hu', 'hl', 'hp'], BONES = Object.keys(JOINT).flatMap(b => (PAIR.includes(b) ? [b + 'R', b + 'L'] : [b])), idOf = (b, side) => BONES.indexOf(PAIR.includes(b) ? b + (side > 0 ? 'R' : 'L') : b);

const sdf = (x, y, z) => { let d = 1e9; for (const p of P) { d = d > 1e8 ? p.f(x, y, z) : smin(d, p.f(x, y, z), p.k); if (p.s) d = smin(d, p.f(-x, y, z), p.k); } return d; };
const grad = (p, e = 0.12) => { const g = [sdf(p[0] + e, p[1], p[2]) - sdf(p[0] - e, p[1], p[2]), sdf(p[0], p[1] + e, p[2]) - sdf(p[0], p[1] - e, p[2]), sdf(p[0], p[1], p[2] + e) - sdf(p[0], p[1], p[2] - e)], l = hypot(...g) || 1; return { n: g.map(v => v / l), l: l / (2 * e) }; };
const onto = (p, off = 0, times = 2) => { let q = p; for (let i = 0; i < times; i++) { const d = sdf(...q) - off, { n, l } = grad(q); q = q.map((v, a) => v - n[a] * d / max(0.4, l)); } return q; };
const SOFT = { head: 1.3, ear: 1.3, default: 1.9 };
function weights(p) {
  const w = new Float64Array(BONES.length);
  for (const q of P) { const s = SOFT[q.b] || SOFT.default; w[idOf(q.b, 1)] += exp(-max(0, q.f(p[0], p[1], p[2])) / s); if (q.s) w[idOf(q.b, -1)] += exp(-max(0, q.f(-p[0], p[1], p[2])) / s); }
  const top = [...w].map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 4), sum = top.reduce((s, t) => s + t[0], 0), k = top.map(t => (t[0] / sum < 0.03 ? 0 : t[0])), s2 = k.reduce((a, b) => a + b, 0);
  const q = k.map(v => Math.round(v / s2 * 255)); q[0] += 255 - q.reduce((a, b) => a + b, 0); return { i: top.map(t => t[1]), w: q };
}

// ---------------- 겉면 뜨기 (Surface Nets, x>=0 절반) ----------------
const t0 = Date.now(), Y0 = -2, Z0 = -41, nx = Math.ceil(23 / STEP) + 2, ny = Math.ceil(83 / STEP) + 2, nz = Math.ceil(78 / STEP) + 2, X = i => -STEP / 2 + i * STEP, Y = j => Y0 + j * STEP, Z = k => Z0 + k * STEP, at = (i, j, k) => i + nx * (j + ny * k);
const val = new Float32Array(nx * ny * nz); for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[at(i, j, k)] = sdf(X(i), Y(j), Z(k));
const id = new Int32Array(nx * ny * nz).fill(-1), V = [], mid = []; let tri = [];
for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
  let n = 0, sx = 0, sy = 0, sz = 0; const c = (a, b, d) => val[at(i + a, j + b, k + d)];
  const edge = (a, b) => { const u = c(...a), v = c(...b); if ((u < 0) === (v < 0)) return; const t = u / (u - v); sx += a[0] + (b[0] - a[0]) * t; sy += a[1] + (b[1] - a[1]) * t; sz += a[2] + (b[2] - a[2]) * t; n++; };
  for (const a of [0, 1]) for (const b of [0, 1]) { edge([0, a, b], [1, a, b]); edge([a, 0, b], [a, 1, b]); edge([a, b, 0], [a, b, 1]); }
  if (!n) continue; id[at(i, j, k)] = V.length; mid.push(i === 0); V.push([i === 0 ? 0 : X(i) + sx / n * STEP, Y(j) + sy / n * STEP, Z(k) + sz / n * STEP]);
}
const quad = (a, b, c, d, flip) => { if (min(a, b, c, d) < 0) return; const L = (p, q) => hypot(...sub(V[p], V[q])), t = L(a, c) < L(b, d) ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]; t.forEach(q => tri.push(flip ? [q[0], q[2], q[1]] : q)); };
for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
  const v = val[at(i, j, k)], I = (a, b, d) => id[at(i + a, j + b, k + d)];
  const vx = val[at(i + 1, j, k)]; if ((v < 0) !== (vx < 0)) quad(I(0, -1, -1), I(0, 0, -1), I(0, 0, 0), I(0, -1, 0), v >= 0);
  if (i < 1) continue;
  const vy = val[at(i, j + 1, k)]; if ((v < 0) !== (vy < 0)) quad(I(-1, 0, -1), I(-1, 0, 0), I(0, 0, 0), I(0, 0, -1), v >= 0);
  const vz = val[at(i, j, k + 1)]; if ((v < 0) !== (vz < 0)) quad(I(-1, -1, 0), I(0, -1, 0), I(0, 0, 0), I(-1, 0, 0), v >= 0);
}
const near = V.map(() => new Set()); tri.forEach(([a, b, c]) => { near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b); });
let Q = V.map((p, i) => { const q = onto(p); return mid[i] ? [0, q[1], q[2]] : q; });
for (let r = 0; r < 3; r++) Q = Q.map((p, i) => { const l = [...near[i]], c = l.reduce((s, j) => s.map((v, a) => v + Q[j][a] / l.length), [0, 0, 0]), { n } = grad(p), d = sub(c, p), k = dot(d, n), m = p.map((v, a) => v + (d[a] - n[a] * k) * 0.5), q = onto(m); return mid[i] ? [0, q[1], q[2]] : [max(0.02, q[0]), q[1], q[2]]; });
const N = Q.map((p, i) => { const { n } = grad(p, 0.2); if (!mid[i]) return n; const l = hypot(n[1], n[2]) || 1; return [0, n[1] / l, n[2] / l]; });

// ---------------- 그늘 (사방으로 빛줄기를 쏘아 몸에 가려지는 만큼 어둡게) ----------------
const smp = (x, y, z) => { const fx = (abs(x) + STEP / 2) / STEP, fy = (y - Y0) / STEP, fz = (z - Z0) / STEP, i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz); if (i < 0 || j < 0 || k < 0 || i > nx - 2 || j > ny - 2 || k > nz - 2) return 6; const u = fx - i, v = fy - j, w = fz - k, m = (a, b, t) => a + (b - a) * t; return m(m(m(val[at(i, j, k)], val[at(i + 1, j, k)], u), m(val[at(i, j + 1, k)], val[at(i + 1, j + 1, k)], u), v), m(m(val[at(i, j, k + 1)], val[at(i + 1, j, k + 1)], u), m(val[at(i, j + 1, k + 1)], val[at(i + 1, j + 1, k + 1)], u), v), w); };
const RAYS = Array.from({ length: 56 }, (_, i) => { const u = (i + 0.5) / 56, r = sqrt(u), a = i * 2.399963; return [r * cos(a), r * sin(a), sqrt(1 - u)]; }), FAR = 26;
const shade = (p, n) => { const t = abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], bx = cross(t, n), bl = hypot(...bx), b = bx.map(v => v / bl), c = cross(n, b); let s = 0; for (const [u, v, w] of RAYS) { const d = [0, 1, 2].map(a => b[a] * u + c[a] * v + n[a] * w); let q = 1.0, hit = 0; while (q < FAR) { const e = smp(p[0] + n[0] * 0.7 + d[0] * q, p[1] + n[1] * 0.7 + d[1] * q, p[2] + n[2] * 0.7 + d[2] * q); if (e < 0.12) { hit = 1 - q / FAR; break; } q += max(e, 0.5); } s += hit; } return 1 - s / RAYS.length; };
let AO = Q.map((p, i) => shade(p, N[i])); for (let r = 0; r < 2; r++) AO = AO.map((v, i) => { const l = [...near[i]]; return v * 0.5 + 0.5 * l.reduce((s, j) => s + AO[j], 0) / l.length; });

// ---------------- 목수건: 목둘레에서 가슴으로 흘러내리는 천 ----------------
const C0 = [0, 40.6, 9.6], TILT = 0.5, up = [0, cos(TILT), sin(TILT)], fw = [0, -sin(TILT), cos(TILT)], NA = 40, NV = 15, scarf = { p: [], n: [], uv: [], hem: [], w: [], i: [] };
for (let a = 0; a <= NA; a++) {
  const th = a / NA * PI, drop = 3.4 + 12.6 * max(0, 1 - th / 1.32), dir = [sin(th), fw[1] * cos(th), fw[2] * cos(th)]; let r = 4; while (r < 30 && sdf(...C0.map((v, k) => v + dir[k] * r)) < 0.7) r += 0.1; let p = C0.map((v, k) => v + dir[k] * r), line = [];
  const lay = (q, s) => { const e = s / drop, roll = 0.75 * exp(-((s - 0.9) ** 2) / 1.3), fold = 0.42 * sin(th * 6.2 + s * 0.35) * min(1, s / 3) * (th < 1.3 ? 1 : 0.4), out = 0.75 + roll + max(0, fold) + (e > 0.93 ? 0.12 : 0); return onto(q, out, 3); };
  p = onto(p, 0.7, 2); for (let v = 0, s = 0; v < NV; v++) { line.push([lay(p, s), s / drop]); const ds = drop / (NV - 1); for (let m = 0; m < 4; m++) { const { n } = grad(p, 0.3), g = up.map(q => -q), k = dot(g, n), t = g.map((q, c) => q - n[c] * k), l = hypot(...t) || 1; p = onto(p.map((q, c) => q + t[c] / l * ds / 4), 0.7, 1); } s += ds; }
  line.forEach(([q, e]) => { const c = th < 1e-6 || th > PI - 1e-6 ? [0, q[1], q[2]] : q; scarf.p.push(c); scarf.hem.push(e); scarf.w.push(weights(c)); });
}
for (let a = 0; a < NA; a++) for (let v = 0; v < NV - 1; v++) { const o = a * NV + v; scarf.i.push([o, o + 1, o + NV], [o + 1, o + NV + 1, o + NV]); }
{ const n = scarf.p.map(() => [0, 0, 0]); scarf.i.forEach(t => { const f = cross(sub(scarf.p[t[1]], scarf.p[t[0]]), sub(scarf.p[t[2]], scarf.p[t[0]])); t.forEach(i => { n[i] = n[i].map((v, a) => v + f[a]); }); }); scarf.n = n.map((v, i) => { const q = scarf.p[i][0] === 0 ? [0, v[1], v[2]] : v, l = hypot(...q) || 1; return q.map(c => c / l); }); }

// ---------------- 얼굴 부품이 붙을 자리 ----------------
const face = (x, y) => { let z = H[2] + 24; while (z > H[2] && sdf(x, H[1] + y, z) > 0) z -= 0.05; const p = [x, H[1] + y, z], { n } = grad(p, 0.4); return [x, y, +(z - H[2]).toFixed(3), ...n.map(v => +v.toFixed(3))]; };
const marks = { eye: face(5.7, 1.4), nose: face(0, -2.2), brow: face(5.4, 6.4), smile: Array.from({ length: 15 }, (_, i) => { const s = i / 14; return face(0.02 + 5.7 * s, -6.5 - 1.35 * sin(min(1, s * 1.55) * PI) * (s < 0.65 ? 1 : 0) + 2.3 * max(0, s - 0.5) ** 1.4 * 2); }), cleft: [face(0, -3.6), face(0, -4.8), face(0, -6.4)] };

// ---------------- 저장 ----------------
const pack = (p, n, ao, w, t) => { const nv = p.length, a = Buffer.alloc(nv * 18), b = Buffer.alloc(t.length * 6); p.forEach((q, i) => { q.forEach((v, c) => a.writeInt16LE(Math.round(v * 256), i * 18 + c * 2)); n[i].forEach((v, c) => a.writeInt8(Math.round(max(-1, min(1, v)) * 127), i * 18 + 6 + c)); a.writeUInt8(Math.round(cl(ao[i]) * 255), i * 18 + 9); w[i].i.forEach((v, c) => a.writeUInt8(v, i * 18 + 10 + c)); w[i].w.forEach((v, c) => a.writeUInt8(v, i * 18 + 14 + c)); }); t.forEach((q, i) => q.forEach((v, c) => b.writeUInt16LE(v, i * 6 + c * 2))); return [a, b]; };
const body = pack(Q, N, AO, Q.map(weights), tri), cloth = pack(scarf.p, scarf.n, scarf.hem, scarf.w, scarf.i);
const head = Buffer.from(JSON.stringify({ v: 1, head: H, bones: BONES.map(b => { const k = PAIR.find(q => b === q + 'R' || b === q + 'L'), j = JOINT[k || b]; return [b, ...(b.endsWith('L') && k ? [-j[0], j[1], j[2]] : j)]; }), body: [Q.length, tri.length], cloth: [scarf.p.length, scarf.i.length], marks })), pad = Buffer.alloc((4 - (head.length % 4)) % 4, 32), size = Buffer.alloc(4); size.writeUInt32LE(head.length + pad.length);
fs.writeFileSync(OUT, Buffer.concat([size, head, pad, ...body, ...cloth]));
console.log(OUT, (fs.statSync(OUT).size / 1024).toFixed(0) + 'KB', 'body', Q.length, tri.length, 'cloth', scarf.p.length, `${((Date.now() - t0) / 1000).toFixed(1)}s`, JSON.stringify(marks.eye), JSON.stringify(marks.nose));
