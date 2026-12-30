import * as THREE from 'three';
import {Batch, cap, ell, M, meshSDF, nextId, rng, smin} from './geo';
import {K} from './toon';

const cyl = (a: number, b: number, h: number, s = 20, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);
const archShape = (w: number, h: number) => {const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h * 0.55); s.quadraticCurveTo(w / 2, h * 0.82, 0, h); s.quadraticCurveTo(-w / 2, h * 0.82, -w / 2, h * 0.55); s.closePath(); return s;};
const arch = (w: number, h: number, d = 0.06) => {const g = new THREE.ExtrudeGeometry(archShape(w, h), {depth: d, bevelEnabled: false, curveSegments: 8}); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + 0.5, 1 - p.getY(i) / h); return g;};

/** hand-built looking wall block: rounded, slightly out of true */
function block(w: number, h: number, d: number, r: () => number, j = 0.05) {
  const g = new THREE.BoxGeometry(w, h, d, Math.max(2, Math.ceil(w * 2)), Math.max(2, Math.ceil(h * 2)), Math.max(1, Math.ceil(d * 2))), p = g.attributes.position, o = r() * 99;
  const taper = 0.03 + r() * 0.03;
  for (let i = 0; i < p.count; i++) {const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - taper * (y / h + 0.5); p.setXYZ(i, x * k + Math.sin(y * 2.3 + o) * j * 0.4, y + Math.sin(x * 1.9 + o) * Math.sin(z * 1.5 + o) * j * (y > 0 ? 1 : 0), z * k + Math.sin(y * 1.7 + x + o) * j * 0.4);}
  g.computeVertexNormals(); return g;
}

const WALLS = [['#f0b98a', '#c9805f'], ['#e8a67c', '#bd6f58'], ['#f6d3a3', '#cf9168'], ['#f3c598', '#c47a5c'], ['#fbeed2', '#d2a583'], ['#d98a68', '#a85c50']];

function house(b: Batch, r: () => number, x: number, y: number, z: number, w: number, h: number, d: number, ry: number, opt: {door?: boolean; col?: number; cren?: boolean} = {}) {
  const [c, c2] = WALLS[opt.col ?? Math.floor(r() * 6)], base = M(x, y, z, ry), id = nextId(), at = (m: THREE.Matrix4) => base.clone().multiply(m);
  b.add(block(w, h, d, r), at(M(0, h / 2, 0)), K.adobe, c, c2, id);
  if (opt.cren ?? r() > 0.4) {const n = Math.max(3, Math.round(w / 0.7)); for (let i = 0; i < n; i++) for (const s of [1, -1]) {const q = -w / 2 + 0.2 + (i * (w - 0.4)) / (n - 1); b.add(block(0.32, 0.34, 0.22, r, 0.03), at(M(q * 0.96, h + 0.1, s * (d / 2 - 0.13) * 0.95)), K.adobe, c, c2, id);}}
  else b.add(block(w * 1.02, 0.16, d * 1.02, r, 0.03), at(M(0, h, 0)), K.adobe, c, c2);
  const fz = d / 2 - 0.05, nw = Math.max(1, Math.floor(w / 1.1));
  for (let fl = 0; fl < Math.max(1, Math.floor(h / 1.9)); fl++) for (let i = 0; i < nw; i++) {
    const q = nw === 1 ? 0 : -w / 2 + 0.6 + (i * (w - 1.2)) / Math.max(1, nw - 1), dr = opt.door && fl === 0 && i === 0; if (!dr && r() < 0.22) continue;
    b.add(dr ? arch(0.85, 1.55, 0.09) : arch(0.42, 0.72, 0.09), at(M(q * 0.95, dr ? 0 : fl * 1.75 + 0.95, fz - (fl * 0.05))), dr ? K.window : K.window, '#4a1f33');
    if (!dr && r() > 0.5) b.add(new THREE.BoxGeometry(0.6, 0.07, 0.2), at(M(q * 0.95, fl * 1.75 + 0.9, fz + 0.1)), K.wood, '#9a5a3a');
  }
  for (let i = 0; i < Math.floor(w / 0.55); i++) b.add(cyl(0.05, 0.05, 0.4, 7), at(M(-w / 2 + 0.35 + i * 0.55, h - 0.38, fz + 0.08, 0, Math.PI / 2)), K.wood, '#7a3f2c');
}

function frondGeo(len: number, droop: number, r: () => number) {
  const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [], n = 30, pt = (s: number) => new THREE.Vector3(0, Math.sin(s * 1.5) * len * 0.28 - s * s * droop * len, s * len * (1 - 0.18 * s * droop));
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 1; i < n; i++) for (const sd of [-1, 1]) {
    const s = i / n, a = pt(s), t = pt(s + 0.02).sub(a).normalize(), l = len * 0.30 * Math.sin(Math.PI * Math.min(1, s * 0.86 + 0.13)) * (0.85 + r() * 0.3), w = len * 0.024;
    const dir = new THREE.Vector3(sd, -0.38 - r() * 0.25, 0).addScaledVector(t, 0.75).normalize(), tip = a.clone().addScaledVector(dir, l), mid = a.clone().addScaledVector(dir, l * 0.45); tip.y -= l * 0.16;
    const k = P.length / 3, nn = up.clone().addScaledVector(new THREE.Vector3(sd, 0, 0), 0.45).normalize();
    for (const q of [a, mid.clone().addScaledVector(t, w), mid.clone().addScaledVector(t, -w), tip]) {P.push(q.x, q.y, q.z); N.push(nn.x, nn.y, nn.z); U.push(sd > 0 ? 0.8 : 0.2, s);}
    I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  const k0 = P.length / 3; for (let i = 0; i <= 12; i++) {const a = pt(i / 12), w = 0.03 * (1 - i / 13); for (const s of [-1, 1]) {P.push(a.x + s * w, a.y + 0.012, a.z); N.push(0, 1, 0); U.push(0.8, i / 12);} if (i) {const q = k0 + i * 2; I.push(q - 2, q - 1, q, q, q - 1, q + 1);}}
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}

function palm(b: Batch, r: () => number, x: number, y: number, z: number, h: number, s = 1, dates = 0) {
  const lean = (r() - 0.5) * 0.5, la = r() * 6.28, n = Math.round(h / 0.24), id = nextId();
  const c = (t: number) => new THREE.Vector3(x + Math.cos(la) * lean * t * t, y + t * h, z + Math.sin(la) * lean * t * t);
  for (let i = 0; i < n; i++) {const p = c((i + 0.5) / n), rad = s * (0.19 - 0.06 * (i / n) + 0.1 * Math.exp(-i * 0.8)); b.add(cyl(rad * 1.16, rad * 0.92, h / n * 1.12, 12), M(p.x, p.y, p.z, r()), K.trunk, '#9a5038', '#6b2f33', id);}
  const top = c(1);
  for (let i = 0; i < 19; i++) {const up = i < 7; b.add(frondGeo(s * (1.9 + r() * 0.5), up ? 0.25 + r() * 0.2 : 0.75 + r() * 0.35, r), M(top.x, top.y, top.z, i * 2.4 + r() * 0.3, up ? -0.55 : 0.05), K.leaf, up ? '#2f8a4c' : '#1f6f4d', up ? '#79bf4b' : '#3f9c50', id + 0.004);}
  for (let i = 0; i < dates; i++) {
    const a = (i / dates) * 6.28 + 0.3, R = s * 0.52, cx = top.x + Math.cos(a) * R, cz = top.z + Math.sin(a) * R, cy = top.y - 0.55 * s, did = nextId();
    b.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(top.clone(), new THREE.Vector3(cx, top.y + 0.12, cz), new THREE.Vector3(cx, cy + 0.25, cz)), 6, 0.022, 5), null, K.wood, '#e09a3a');
    for (let k = 0; k < 46; k++) {const t = k / 46, q = k * 2.4, rr = 0.15 * s * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.14)); b.add(new THREE.SphereGeometry(0.052 * s, 7, 5), M(cx + Math.cos(q) * rr, cy + 0.26 - t * 0.62 * s, cz + Math.sin(q) * rr, 0, 0, 0), K.plain, k % 3 ? '#d4551f' : '#e8792c', '#8c2c1e', did);}
  }
}

const lathe = (pts: number[][], s = 20) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), s);
export const jarGeo = () => lathe([[0, 0], [0.1, 0], [0.19, 0.12], [0.215, 0.24], [0.17, 0.37], [0.085, 0.44], [0.08, 0.49], [0.115, 0.53], [0.09, 0.53], [0.06, 0.47]]);
export function bucket(b: Batch, m: THREE.Matrix4) {
  const at = (q: THREE.Matrix4) => m.clone().multiply(q), id = nextId(); b.add(cyl(0.17, 0.13, 0.28, 16, true), at(M(0, 0.14, 0)), K.wood, '#b86f3c', '#7a3f2c', id); b.add(cyl(0.13, 0.13, 0.02, 16), at(M(0, 0.02, 0)), K.wood, '#8a4a2c');
  for (const y of [0.06, 0.23]) b.add(cyl(0.142 + y * 0.12, 0.138 + y * 0.12, 0.035, 16, true), at(M(0, y, 0)), K.plain, '#5b5568');
  b.add(new THREE.TorusGeometry(0.17, 0.011, 5, 14, Math.PI), at(M(0, 0.27, 0)), K.plain, '#5b5568');
}

export const WELL_R = 0.72;
export function buildWorld(mat: THREE.Material) {
  const b = new Batch(), r = rng(7), G = new THREE.Group();
  const gp = new THREE.PlaneGeometry(160, 160, 1, 1); gp.rotateX(-Math.PI / 2); b.add(gp, M(0, 0, -30), K.ground, '#f5cb8c', '#6cab4a');
  // ---- well
  for (let row = 0; row < 4; row++) for (let i = 0; i < 13; i++) {const a = ((i + (row % 2) * 0.5) / 13) * 6.283, g = block(0.335 + r() * 0.02, 0.185, 0.2, r, 0.018); b.add(g, M(Math.sin(a) * WELL_R, 0.1 + row * 0.19, Math.cos(a) * WELL_R, a), K.adobe, ['#dcc1a0', '#cfae98', '#e8d0a8', '#c9a08f'][Math.floor(r() * 4)], '#b98a7c', nextId());}
  for (let i = 0; i < 11; i++) {const a = (i / 11) * 6.283; b.add(block(0.42, 0.11, 0.34, r, 0.015), M(Math.sin(a) * WELL_R, 0.85, Math.cos(a) * WELL_R, a), K.adobe, i % 2 ? '#f0dcb6' : '#e6caa4', '#b98a7c', nextId());}
  b.add(cyl(0.6, 0.6, 0.02, 24), M(0, 0.62, 0), K.water, '#2a7fae', '#7fd6dd');
  for (const s of [-1, 1]) b.add(block(0.13, 2.3, 0.13, r, 0.03), M(s * 0.86, 1.15, 0), K.wood, '#a8623a');
  b.add(cyl(0.075, 0.075, 2.05, 10), M(0, 1.98, 0, 0, 0, Math.PI / 2), K.wood, '#b8713f'); b.add(cyl(0.12, 0.12, 0.42, 12), M(0, 1.98, 0, 0, 0, Math.PI / 2), K.stripes, '#ecd2a0', '#c99c62');
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.add(block(2.25, 0.05, 0.25, r, 0.025), M(0, 2.56 - i * 0.12, s * (0.1 + i * 0.2), 0, s * 0.55), K.wood, i % 2 ? '#b5523a' : '#c96343');
  b.add(cyl(0.016, 0.016, 0.72, 6), M(0.02, 1.62, 0.11), K.plain, '#ecd2a0'); bucket(b, M(0.02, 0.86, 0.11, 0.6));
  b.add(cyl(0.02, 0.02, 0.3, 6), M(1.06, 1.98, 0), K.wood, '#8a4a2c', undefined, undefined);
  // flat stones around the well
  for (let i = 0; i < 26; i++) {const a = r() * 6.283, R = 1.05 + r() * 1.0; b.add(cyl(0.16 + r() * 0.12, 0.18 + r() * 0.12, 0.05, 7), M(Math.sin(a) * R, 0.002 + i * 0.0022, Math.cos(a) * R, r() * 6), K.plain, ['#f0d9b4', '#e6c6a0', '#ddb598'][i % 3]);}
  // jars, trough
  for (const [x, z, s, c] of [[-1.35, 0.75, 1, '#c8553a'], [-1.7, 0.45, 0.8, '#d98a4a'], [1.5, -0.75, 1.1, '#b84a3a']] as any) b.add(jarGeo(), M(x, 0, z, r(), 0, 0, s), K.plain, c, '#8c3a30');
  // ---- garden walls with an open gate
  const wall = (x: number, z: number, w: number, ry = 0, h = 1.15) => {const id = nextId(); b.add(block(w, h, 0.34, r, 0.09), M(x, h / 2, z, ry), K.adobe, '#eeb389', '#c4785a', id); b.add(block(w, 0.12, 0.44, r, 0.05), M(x, h + 0.03, z, ry), K.adobe, '#f6cfa0', '#c4785a');};
  wall(-5.1, -5, 5.4); wall(4.3, -5.2, 5.6); wall(9.5, -4.4, 5.5, -0.3, 1.3); wall(-10, -4.2, 5, 0.3, 1.25);
  for (const x of [-2.2, 1.3]) {b.add(block(0.62, 1.75, 0.62, r, 0.05), M(x, 0.87, -5.05), K.adobe, '#f3c598', '#c47a5c'); b.add(new THREE.SphereGeometry(0.3, 14, 10), M(x, 1.92, -5.05), K.adobe, '#f6d3a3', '#c47a5c');}
  // ---- mid houses and the hill town
  house(b, r, -5.6, 0, -9.5, 4.2, 3.4, 3.4, 0.35, {door: true, col: 0, cren: true}); house(b, r, 5.9, 0, -10, 4.4, 3.0, 3.6, -0.32, {door: true, col: 1, cren: true}); house(b, r, 6.6, 2.9, -10.8, 2.6, 1.9, 2.3, -0.25, {col: 2});
  const hillY = (x: number, z: number) => Math.max(0, 9.5 * Math.exp(-(((x - 1) / 13) ** 2)) * Math.min(1, Math.max(0, (-z - 13) / 22)));
  for (let t = 0; t < 7; t++) {const z = -16 - t * 3.1, y = hillY(1, z - 2); b.add(block(40 - t * 3.2, y + 0.6, 4.5, r, 0.25), M(1 + (r() - 0.5) * 2, (y + 0.6) / 2 - 0.3, z - 2.2), K.adobe, ['#e9b183', '#dfa077'][t % 2], '#b8695a');}
  for (let t = 0; t < 7; t++) for (let i = 0; i < 8 - Math.floor(t * 0.5); i++) {const n = 8 - Math.floor(t * 0.5), z = -15.6 - t * 3.1, x = 1 + (i - (n - 1) / 2) * (3.5 - t * 0.12) + (r() - 0.5) * 1.3; if (Math.abs(x + 2.5) < 1.8 && t === 1) continue; house(b, r, x, hillY(x, z) - 0.2, z, 2 + r() * 1.5, 1.9 + r() * 2.0, 2.2, (r() - 0.5) * 0.5);}
  // landmarks: domed hall, minaret, round keep
  const hy = 1.6; b.add(block(5, 2.3, 3, r), M(-2.6, hy + 1.1, -18.4), K.adobe, '#fbeed2', '#d9b08c'); for (let i = 0; i < 5; i++) b.add(arch(0.62, 1.4, 0.1), M(-4.4 + i * 0.9, hy + 0.3, -16.93), K.window, '#5a2740');
  for (let i = 0; i < 11; i++) b.add(new THREE.ConeGeometry(0.17, 0.4, 4), M(-4.9 + i * 0.46, hy + 2.42, -17), K.adobe, '#fbeed2', '#d9b08c');
  b.add(new THREE.SphereGeometry(1.15, 24, 14, 0, 6.3, 0, 1.75), M(-2.6, hy + 2.75, -18.4), K.stripes, '#3fae9f', '#52bdaa'); b.add(new THREE.ConeGeometry(0.07, 0.6, 8), M(-2.6, hy + 4.1, -18.4), K.plain, '#f0c04a');
  b.add(cyl(0.42, 0.55, 6.2, 16), M(-5.9, 4.4, -18.8), K.adobe, '#fbeed2', '#d9b08c'); b.add(cyl(0.72, 0.5, 0.35, 16), M(-5.9, 7.5, -18.8), K.adobe, '#f6d3a3', '#d9b08c'); b.add(cyl(0.34, 0.36, 1.2, 14), M(-5.9, 8.2, -18.8), K.adobe, '#fbeed2', '#d9b08c'); b.add(new THREE.SphereGeometry(0.42, 16, 12), M(-5.9, 9, -18.8), K.plain, '#3fae9f'); b.add(new THREE.ConeGeometry(0.06, 0.6, 6), M(-5.9, 9.65, -18.8), K.plain, '#f0c04a');
  b.add(cyl(1.75, 2.05, 6.5, 24), M(4.6, 12.2, -36), K.adobe, '#e8a67c', '#bd6f58'); for (let i = 0; i < 11; i++) {const a = (i / 11) * 6.283; b.add(block(0.55, 0.7, 0.3, r, 0.02), M(4.6 + Math.sin(a) * 1.7, 15.7, -36 + Math.cos(a) * 1.7, a), K.adobe, '#e8a67c', '#bd6f58');} for (const y of [11.2, 13.4]) b.add(arch(0.5, 0.95, 0.15), M(4.4, y, -34.1), K.window, '#4a1f33');
  // striped awning + washing line
  b.add(new THREE.PlaneGeometry(3, 1.5), M(-5.0, 2.35, -7.15, 0.35, -1.1), K.stripes, '#f7ead0', '#d2452f');
  const wash = ['#e8b23c', '#c8402f', '#f4e7cc', '#2f8f8a', '#7a4a8c']; for (let i = 0; i < 5; i++) b.add(new THREE.PlaneGeometry(0.42, 0.62, 2, 3), M(1.9 + i * 0.55, 2.95 - Math.sin((i + 0.5) / 5 * 3.14) * 0.22, -7.6, 0.1 * Math.sin(i * 2)), K.cloth, wash[i]);
  // ---- palms
  palm(b, r, -2.75, 0, -2.6, 4.3, 1.25, 9);
  for (const [x, z, h, s] of [[-8.6, -6.6, 5, 1.2], [3.6, -6.8, 4.4, 1.1], [9.4, -7.2, 5.4, 1.25], [11, -13, 6, 1.3], [-10.6, -12.5, 6, 1.3], [-12.5, -17, 6, 1.3], [13.5, -18, 6.5, 1.3]]) palm(b, r, x, 0, z, h, s);
  for (let i = 0; i < 9; i++) {const x = (r() - 0.5) * 24, z = -18 - r() * 17; palm(b, r, x, hillY(x, z), z, 3.5 + r() * 1.5, 0.95);}
  // ---- grass
  for (let i = 0; i < 520; i++) {
    const x = (r() - 0.5) * 24, z = 5 - r() * 17; if (Math.hypot(x, z - 0.5) < 3.2 + r() * 2 || Math.abs(x + 0.5) < 2.6 - z * 0.05) continue; const id = nextId(), hh = 0.16 + r() * 0.3, g = new THREE.BufferGeometry(), P: number[] = [], N: number[] = [], U: number[] = [];
    for (let k = 0; k < 9; k++) {const a = r() * 6.28, o = r() * 0.1, l = hh * (0.6 + r() * 0.6), t = 0.6 * l, cx = Math.cos(a), cz = Math.sin(a), w = 0.014; P.push(cx * o - cz * w, 0, cz * o + cx * w, cx * o + cz * w, 0, cz * o - cx * w, cx * (o + t), l, cz * (o + t)); for (let q = 0; q < 3; q++) N.push(0.2, 0.95, 0.2); U.push(0.8, 0, 0.8, 0, 0.8, 1);}
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); b.add(g, M(x, 0, z), K.leaf, '#2c7a45', '#8cc850', id);
  }
  for (let i = 0; i < 40; i++) {const x = (r() - 0.5) * 13, z = 4.5 - r() * 9; if (Math.hypot(x, z) < 1.5) continue; b.add(new THREE.DodecahedronGeometry(0.03 + r() * 0.055), M(x, 0.02, z, r() * 6), K.plain, '#dba981');}
  G.add(b.mesh(mat)); return G;
}

export function lantern(mat: THREE.Material) {
  const b = new Batch(), m = '#4a3a55'; b.add(cyl(0.085, 0.1, 0.03, 10), M(0, 0.015, 0), K.plain, m); b.add(cyl(0.06, 0.07, 0.17, 10), M(0, 0.115, 0), K.fire, '#ffd873'); for (let i = 0; i < 5; i++) {const a = (i / 5) * 6.283; b.add(cyl(0.008, 0.008, 0.18, 4), M(Math.sin(a) * 0.078, 0.115, Math.cos(a) * 0.078), K.plain, m);} b.add(new THREE.ConeGeometry(0.1, 0.09, 10), M(0, 0.245, 0), K.plain, m); b.add(new THREE.TorusGeometry(0.05, 0.007, 5, 12), M(0, 0.33, 0), K.plain, m); return b.mesh(mat);
}
export function birds(mat: THREE.Material) {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {const o = new THREE.Group(); for (const s of [-1, 1]) {const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.09, 0, 0, 0.09, s * 0.62, 0, -0.1], 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); o.add(new Batch().add(q, null, K.plain, '#4a2a55').mesh(mat));} g.add(o);}
  return g;
}
export const shapes = {cap, ell, smin, meshSDF};
