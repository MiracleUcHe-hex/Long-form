import * as THREE from 'three';
import {Batch, cap, ell, M, meshSDF, nextId, rng, smin, Tube} from './geo';
import {K} from './toon';

const cyl = (a: number, b: number, h: number, s = 20, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);
const archShape = (w: number, h: number) => {const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); s.closePath(); return s;};
export const arch = (w: number, h: number, d = 0.06) => {const g = new THREE.ExtrudeGeometry(archShape(w, h), {depth: d, bevelEnabled: false, curveSegments: 8}); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + 0.5, 1 - p.getY(i) / h); return g;};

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

/** Naomi's street: her house with a real window opening, the bakery, neighbours on every side. */
export const WIN = {x: -1.7, w: 1.0, y0: 0.92, y1: 2.2}, WALL_Z = -1;
function pots(b: Batch, r: () => number, x: number, z: number, s = 1, col = '#d8344a') {
  b.add(cyl(0.17 * s, 0.12 * s, 0.26 * s, 14), M(x, 0.13 * s, z), K.plain, '#c8653f'); b.add(cyl(0.19 * s, 0.19 * s, 0.05 * s, 14), M(x, 0.26 * s, z), K.plain, '#d97a4c');
  for (let i = 0; i < 26; i++) {const a = r() * 6.28, q = Math.sqrt(r()) * 0.24 * s, y = (0.36 + r() * 0.26) * s; b.add(new THREE.SphereGeometry(0.055 * s, 6, 4), M(x + Math.cos(a) * q, y, z + Math.sin(a) * q, r() * 6, 0, 0, 1), K.plain, i % 3 ? '#3f8f45' : '#2c7040');}
  for (let i = 0; i < 9; i++) {const a = r() * 6.28, q = Math.sqrt(r()) * 0.23 * s; b.add(new THREE.SphereGeometry(0.042 * s, 7, 5), M(x + Math.cos(a) * q, (0.55 + r() * 0.16) * s, z + Math.sin(a) * q), K.plain, col);}
}
export function loafGeo(L = 0.17) {return meshSDF((x, y, z) => ell([0, 0, 0], [L, 0.075, 0.09])(x, y, z) + 0.011 * Math.max(0, 1 - Math.abs(Math.sin(x * 32 + z * 12)) * 4) * (y > 0.02 ? 1 : 0), [-L - 0.03, -0.1, -0.12], [L + 0.03, 0.11, 0.12], 0.011);}
function basket(b: Batch, x: number, y: number, z: number, loaf: THREE.BufferGeometry, r: () => number) {
  b.add(cyl(0.27, 0.21, 0.2, 18, true), M(x, y + 0.1, z), K.stripes, '#d9a85c', '#b8803f'); b.add(new THREE.TorusGeometry(0.27, 0.022, 6, 20), M(x, y + 0.2, z, 0, Math.PI / 2), K.plain, '#c98f4a');
  for (let i = 0; i < 6; i++) b.add(loaf, M(x + (r() - 0.5) * 0.24, y + 0.2 + (i > 3 ? 0.09 : 0), z + (r() - 0.5) * 0.2, r() * 3), K.plain, ['#dd9a48', '#c97f38', '#e8b062'][i % 3]);
}
function buildStreet(b: Batch, r: () => number) {
  const pave = (w: number, d: number, x: number, z: number) => {const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); b.add(g, M(x, 0.012, z), K.pave, '#efd3a6', '#d9ae8c');}; pave(30, 11, 0, 4.5); pave(2.6, 9, 1.15, -5.5);
  // --- Naomi's house
  const W = 5, H = 3.75, cx = -2.7, id = nextId(), s = new THREE.Shape(); s.moveTo(cx - W / 2, 0); s.lineTo(cx + W / 2, 0); s.lineTo(cx + W / 2 - 0.05, H); s.lineTo(cx - W / 2 + 0.05, H); s.closePath();
  const h = new THREE.Path(); h.moveTo(WIN.x - WIN.w / 2, WIN.y0); h.lineTo(WIN.x - WIN.w / 2, WIN.y1); h.lineTo(WIN.x + WIN.w / 2, WIN.y1); h.lineTo(WIN.x + WIN.w / 2, WIN.y0); h.closePath(); s.holes.push(h);
  const wc = '#f8e6c6', wc2 = '#d9a583'; b.add(new THREE.ExtrudeGeometry(s, {depth: 0.32, bevelEnabled: false}), M(0, 0, WALL_Z - 0.32), K.adobe, wc, wc2, id);
  for (const q of [-1, 1]) b.add(block(0.32, H, 4, r, 0.02), M(cx + q * (W / 2 - 0.18), H / 2, WALL_Z - 2.3), K.adobe, wc, wc2, id); b.add(block(W, H, 0.3, r, 0.02), M(cx, H / 2, WALL_Z - 4.2), K.adobe, '#e8b98c', wc2); b.add(block(W + 0.1, 0.2, 4.6, r, 0.03), M(cx, H, WALL_Z - 2.1), K.adobe, '#f6d3a3', wc2);
  for (let i = 0; i < 8; i++) b.add(block(0.36, 0.3, 0.24, r, 0.02), M(cx - 2.25 + i * 0.64, H + 0.22, WALL_Z - 0.16), K.adobe, wc, wc2);
  for (let i = 0; i < 9; i++) b.add(cyl(0.06, 0.06, 0.45, 8), M(cx - 2.15 + i * 0.54, 3.42, WALL_Z + 0.12, 0, Math.PI / 2), K.wood, '#7a3f2c');
  b.add(block(W + 0.02, 0.5, 0.05, r, 0.02), M(cx, 0.25, WALL_Z + 0.015), K.adobe, '#cf6a45', '#a84f3a'); b.add(new THREE.BoxGeometry(W - 0.06, 0.3, 0.02), M(cx, 2.86, WALL_Z + 0.01), K.plain, '#cf6a45'); for (let i = 0; i < 16; i++) b.add(new THREE.BoxGeometry(0.15, 0.15, 0.03), M(cx - 2.3 + i * 0.306, 2.86, WALL_Z + 0.015, 0, 0, Math.PI / 4), K.plain, i % 2 ? '#fbeed2' : '#2f7f9a');
  // window timber and shutters
  const wood = '#9a5a3a'; b.add(block(WIN.w + 0.4, 0.12, 0.46, r, 0.015), M(WIN.x, WIN.y0 - 0.04, WALL_Z - 0.08), K.wood, wood); b.add(block(WIN.w + 0.36, 0.14, 0.4, r, 0.015), M(WIN.x, WIN.y1 + 0.05, WALL_Z - 0.12), K.wood, wood);
  for (const q of [-1, 1]) {b.add(block(0.09, WIN.y1 - WIN.y0, 0.4, r, 0.01), M(WIN.x + q * (WIN.w / 2 + 0.02), (WIN.y0 + WIN.y1) / 2, WALL_Z - 0.12), K.wood, wood); const m = M(WIN.x + q * (WIN.w / 2 + 0.33), (WIN.y0 + WIN.y1) / 2, WALL_Z + 0.13, -q * 0.32); b.add(block(0.52, WIN.y1 - WIN.y0, 0.05, r, 0.01), m, K.wood, '#2f7f9a'); for (const y of [-0.42, 0.42]) b.add(new THREE.BoxGeometry(0.5, 0.09, 0.03), m.clone().multiply(M(0, y, 0.035)), K.wood, '#25647c');}
  // door
  b.add(arch(1.3, 2.25, 0.05), M(-3.75, 0, WALL_Z), K.adobe, '#fbeed2', '#e2c09c'); b.add(arch(1.0, 2.05, 0.1), M(-3.75, 0, WALL_Z), K.wood, '#2f7f9a'); for (const y of [0.45, 1.3]) {b.add(new THREE.BoxGeometry(0.94, 0.1, 0.03), M(-3.75, y, WALL_Z + 0.115), K.wood, '#25647c'); for (let i = 0; i < 5; i++) b.add(new THREE.SphereGeometry(0.025, 8, 6), M(-4.1 + i * 0.175, y, WALL_Z + 0.135), K.plain, '#e0b050');}
  b.add(new THREE.TorusGeometry(0.06, 0.014, 6, 14), M(-3.4, 1.05, WALL_Z + 0.13), K.plain, '#e0b050'); b.add(block(1.5, 0.12, 0.5, r, 0.02), M(-3.75, 0.06, WALL_Z + 0.25), K.adobe, '#f0dcb6', '#b98a7c');
  pots(b, r, -4.75, -0.6, 1.1); pots(b, r, -2.75, -0.68, 0.9, '#f0a03a'); pots(b, r, -0.45, -0.6, 1.2, '#e8628a'); b.add(jarGeo(), M(-0.55, 0, -0.05, 0, 0, 0, 1.0), K.plain, '#c8553a');
  // washing between the roofs
  const wash = ['#e8b23c', '#c8402f', '#f4e7cc', '#2f8f8a', '#7a4a8c', '#e87a5a']; b.add(cyl(0.012, 0.012, 3.2, 5), M(1.3, 3.5, -1.5, 0, 0, Math.PI / 2), K.plain, '#6b4a3a'); for (let i = 0; i < 6; i++) b.add(new THREE.PlaneGeometry(0.36, 0.58, 2, 3), M(0.15 + i * 0.45, 3.19, -1.5, 0.12 * Math.sin(i * 2)), K.cloth, wash[i]);
  // --- the bakery
  house(b, r, 5.05, 0, -3.4, 4.4, 3.5, 4, 0, {col: 5, cren: true}); b.add(new THREE.PlaneGeometry(3.9, 1.9), M(4.9, 2.72, -0.55, 0, -1.18), K.stripes, '#f7ead0', '#2f8f7a'); for (const q of [3.1, 6.7]) b.add(cyl(0.045, 0.05, 2.35, 8), M(q, 1.17, 0.28), K.wood, '#8a4a2c');
  b.add(block(2.7, 0.9, 0.55, r, 0.02), M(4.35, 0.45, 0.02), K.wood, '#b8713f'); b.add(block(2.9, 0.09, 0.72, r, 0.015), M(4.35, 0.93, 0.02), K.wood, '#d08a4e');
  const loaf = loafGeo(); basket(b, 3.45, 0.97, 0.04, loaf, r); basket(b, 5.2, 0.97, 0.04, loaf, r); for (let i = 0; i < 5; i++) b.add(loaf, M(4.05 + (i % 3) * 0.24, 1.05 + (i > 2 ? 0.11 : 0), 0.14 + (i > 2 ? -0.02 : 0), Math.PI / 2 + (r() - 0.5) * 0.3), K.plain, ['#dd9a48', '#c97f38', '#e8b062'][i % 3]);
  for (const y of [1.45, 1.95]) {b.add(block(2.6, 0.06, 0.34, r, 0.01), M(4.4, y, -1.2), K.wood, '#9a5a3a'); for (let i = 0; i < 7; i++) if (i % 4 !== 3) b.add(loaf, M(3.4 + i * 0.33, y + 0.1, -1.18, Math.PI / 2 + (r() - 0.5) * 0.4), K.plain, ['#dd9a48', '#e8b062', '#c97f38'][i % 3]); else b.add(jarGeo(), M(3.4 + i * 0.33, y + 0.03, -1.18, 0, 0, 0, 0.62), K.plain, '#3f8f8a');}
  b.add(new THREE.SphereGeometry(0.85, 22, 12, 0, 6.3, 0, 1.6), M(6.75, 0.45, -0.75), K.adobe, '#e8a67c', '#bd6f58'); b.add(cyl(0.85, 0.9, 0.5, 22), M(6.75, 0.25, -0.75), K.adobe, '#d98a68', '#a85c50'); b.add(arch(0.55, 0.5, 0.06), M(6.6, 0.52, 0.06, -0.15), K.fire, '#ff9a3a');
  // --- neighbours, and the far side of the street seen through the window
  house(b, r, -8.3, 0, -3.2, 4.6, 3.1, 4, 0.12, {door: true, col: 1, cren: true}); house(b, r, 10.6, 0, -3, 4.6, 3.6, 4, -0.15, {door: true, col: 2}); house(b, r, 5.6, 3.4, -4, 2.6, 1.8, 2.4, 0, {col: 3});
  house(b, r, -4.2, 0, 12, 4.6, 3.4, 3, Math.PI, {door: true, col: 0, cren: true}); house(b, r, 1.6, 0, 12.6, 4.6, 4.6, 3, Math.PI, {door: true, col: 3}); house(b, r, -10, 0, 12.4, 5, 4.2, 3, Math.PI, {col: 5}); house(b, r, 7.6, 0, 12, 5, 3.6, 3, Math.PI, {col: 1, cren: true}); palm(b, r, -1.2, 0, 10.2, 4.6, 1.2);
  palm(b, r, 2.4, 0, -7.2, 4.4, 1.1); palm(b, r, -5.9, 0, -1.4, 4.7, 1.1, 6);
  for (const [x, z, k] of [[2.75, -0.7, 1.1], [2.5, -0.2, 0.8]]) b.add(jarGeo(), M(x, 0, z, 0, 0, 0, k), K.plain, k > 1 ? '#b84a3a' : '#d98a4a');
}
export const sackSDF = (() => {const f = smin(0.06, ell([0, 0.2, 0], [0.2, 0.2, 0.17]), ell([0.03, 0.12, 0.02], [0.21, 0.13, 0.18]), cap([0, 0.36, 0], [0, 0.44, 0], 0.075, 0.035), cap([0, 0.47, 0], [0, 0.55, 0], 0.03, 0.075)); return (x: number, y: number, z: number) => Math.max(f(x, y, z) + 0.006 * Math.sin(Math.atan2(x, z) * 9) * (y > 0.25 ? 1 : 0.2), -y);})();
export const sack = (mat: THREE.Material) => {const b = new Batch(); b.add(meshSDF(sackSDF, [-0.27, -0.03, -0.24], [0.27, 0.62, 0.24], 0.013), null, K.plain, '#e2c594'); b.add(new THREE.TorusGeometry(0.045, 0.014, 6, 16), M(0, 0.455, 0, 0, Math.PI / 2), K.plain, '#9a5a3a'); b.add(new THREE.BoxGeometry(0.12, 0.12, 0.02), M(0.03, 0.2, 0.185, 0, -0.08, 0.15), K.plain, '#c98f6a'); return b.mesh(mat);};

export const WELL_R = 0.72;
export function buildWorld(mat: THREE.Material, street = false) {
  const b = new Batch(), r = rng(7), G = new THREE.Group();
  const gp = new THREE.PlaneGeometry(160, 160, 1, 1); gp.rotateX(-Math.PI / 2); b.add(gp, M(0, 0, -30), K.ground, '#f5cb8c', '#6cab4a');
  if (street) buildStreet(b, rng(21)); else {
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
  }
  // ---- mid houses and the hill town
  house(b, r, -5.6, 0, -9.5, 4.2, 3.4, 3.4, 0.35, {door: true, col: 0, cren: true}); house(b, r, 5.9, 0, -10, 4.4, 3.0, 3.6, -0.32, {door: true, col: 1, cren: true}); house(b, r, 6.6, 2.9, -10.8, 2.6, 1.9, 2.3, -0.25, {col: 2});
  const hillY = (x: number, z: number) => Math.max(0, 9.5 * Math.exp(-(((x - 1) / 13) ** 2)) * Math.min(1, Math.max(0, (-z - 13) / 22)));
  for (let t = 0; t < 7; t++) {const z = -16 - t * 3.1, y = hillY(1, z - 2); b.add(block(40 - t * 3.2, y + 0.6, 4.5, r, 0.25), M(1 + (r() - 0.5) * 2, (y + 0.6) / 2 - 0.3, z - 2.2), K.adobe, ['#e9b183', '#dfa077'][t % 2], '#b8695a');}
  for (let t = 0; t < 7; t++) for (let i = 0; i < 8 - Math.floor(t * 0.5); i++) {const n = 8 - Math.floor(t * 0.5), z = -15.6 - t * 3.1, x = 1 + (i - (n - 1) / 2) * (3.5 - t * 0.12) + (r() - 0.5) * 1.3; if (Math.abs(x + 2.5) < 1.8 && t === 1) continue; house(b, r, x, hillY(x, z) - 0.2, z, 2 + r() * 1.5, 1.9 + r() * 2.0, 2.2, (r() - 0.5) * 0.5);}
  // landmarks: domed hall, minaret, round keep
  const hy = 1.6; b.add(block(5, 2.3, 3, r), M(-2.6, hy + 1.1, -18.4), K.adobe, '#fbeed2', '#d9b08c'); for (let i = 0; i < 5; i++) b.add(arch(0.62, 1.4, 0.1), M(-4.4 + i * 0.9, hy + 0.3, -16.93), K.window, '#5a2740');
  const rl = rng(3); for (let i = 0; i < 8; i++) b.add(block(0.34, 0.3, 0.24, rl, 0.02), M(-4.8 + i * 0.63, hy + 2.36, -17), K.adobe, '#fbeed2', '#d9b08c');
  b.add(block(2.7, 1.5, 2.2, rl, 0.04), M(-2.6, hy + 3.0, -18.6), K.adobe, '#f6d3a3', '#cf9168'); b.add(block(2.95, 0.2, 2.4, rl, 0.03), M(-2.6, hy + 3.8, -18.6), K.adobe, '#fbeed2', '#d2a583'); for (const q of [-0.7, 0, 0.7]) b.add(arch(0.36, 0.8, 0.09), M(-2.6 + q, hy + 2.65, -17.5), K.window, '#5a2740');
  // square watchtower with a timber roof
  b.add(block(1.15, 6.4, 1.15, rl, 0.05), M(-5.9, 4.4, -18.8), K.adobe, '#f6d3a3', '#cf9168'); b.add(block(1.5, 0.22, 1.5, rl, 0.03), M(-5.9, 7.6, -18.8), K.wood, '#9a5a3a'); for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) b.add(cyl(0.05, 0.05, 1.1, 6), M(-5.9 + x, 8.2, -18.8 + z), K.wood, '#7a3f2c');
  b.add(new THREE.ConeGeometry(1.15, 0.7, 4), M(-5.9, 9.05, -18.8, Math.PI / 4), K.wood, '#b5523a'); b.add(arch(0.4, 0.8, 0.09), M(-5.9, 5.4, -18.24), K.window, '#4a1f33');
  b.add(cyl(1.75, 2.05, 6.5, 24), M(4.6, 12.2, -36), K.adobe, '#e8a67c', '#bd6f58'); for (let i = 0; i < 11; i++) {const a = (i / 11) * 6.283; b.add(block(0.55, 0.7, 0.3, r, 0.02), M(4.6 + Math.sin(a) * 1.7, 15.7, -36 + Math.cos(a) * 1.7, a), K.adobe, '#e8a67c', '#bd6f58');} for (const y of [11.2, 13.4]) b.add(arch(0.5, 0.95, 0.15), M(4.4, y, -34.1), K.window, '#4a1f33');
  // striped awning + washing line
  b.add(new THREE.PlaneGeometry(3, 1.5), M(-5.0, 2.35, -7.15, 0.35, -1.1), K.stripes, '#f7ead0', '#d2452f');
  const wash = ['#e8b23c', '#c8402f', '#f4e7cc', '#2f8f8a', '#7a4a8c']; for (let i = 0; i < 5; i++) b.add(new THREE.PlaneGeometry(0.42, 0.62, 2, 3), M(1.9 + i * 0.55, 2.95 - Math.sin((i + 0.5) / 5 * 3.14) * 0.22, -7.6, 0.1 * Math.sin(i * 2)), K.cloth, wash[i]);
  // ---- palms
  if (!street) palm(b, r, -2.75, 0, -2.6, 4.3, 1.25, 9);
  for (const [x, z, h, s] of [[-8.6, -6.6, 5, 1.2], [3.6, -6.8, 4.4, 1.1], [9.4, -7.2, 5.4, 1.25], [11, -13, 6, 1.3], [-10.6, -12.5, 6, 1.3], [-12.5, -17, 6, 1.3], [13.5, -18, 6.5, 1.3]]) palm(b, r, x, 0, z, h, s);
  for (let i = 0; i < 9; i++) {const x = (r() - 0.5) * 24, z = -18 - r() * 17; palm(b, r, x, hillY(x, z), z, 3.5 + r() * 1.5, 0.95);}
  // ---- grass
  if (!street) for (let i = 0; i < 520; i++) {
    const x = (r() - 0.5) * 24, z = 5 - r() * 17; if (Math.hypot(x, z - 0.5) < 3.2 + r() * 2 || Math.abs(x + 0.5) < 2.6 - z * 0.05) continue; const id = nextId(), hh = 0.16 + r() * 0.3, g = new THREE.BufferGeometry(), P: number[] = [], N: number[] = [], U: number[] = [];
    for (let k = 0; k < 9; k++) {const a = r() * 6.28, o = r() * 0.1, l = hh * (0.6 + r() * 0.6), t = 0.6 * l, cx = Math.cos(a), cz = Math.sin(a), w = 0.014; P.push(cx * o - cz * w, 0, cz * o + cx * w, cx * o + cz * w, 0, cz * o - cx * w, cx * (o + t), l, cz * (o + t)); for (let q = 0; q < 3; q++) N.push(0.2, 0.95, 0.2); U.push(0.8, 0, 0.8, 0, 0.8, 1);}
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); b.add(g, M(x, 0, z), K.leaf, '#2c7a45', '#8cc850', id);
  }
  if (!street) for (let i = 0; i < 40; i++) {const x = (r() - 0.5) * 13, z = 4.5 - r() * 9; if (Math.hypot(x, z) < 1.5) continue; b.add(new THREE.DodecahedronGeometry(0.03 + r() * 0.055), M(x, 0.02, z, r() * 6), K.plain, '#dba981');}
  G.add(b.mesh(mat)); return G;
}

export function lantern(mat: THREE.Material) {
  const b = new Batch(), m = '#4a3a55'; b.add(cyl(0.085, 0.1, 0.03, 10), M(0, 0.015, 0), K.plain, m); b.add(cyl(0.06, 0.07, 0.17, 10), M(0, 0.115, 0), K.fire, '#ffd873'); for (let i = 0; i < 5; i++) {const a = (i / 5) * 6.283; b.add(cyl(0.008, 0.008, 0.18, 4), M(Math.sin(a) * 0.078, 0.115, Math.cos(a) * 0.078), K.plain, m);} b.add(new THREE.ConeGeometry(0.1, 0.09, 10), M(0, 0.245, 0), K.plain, m); b.add(new THREE.TorusGeometry(0.05, 0.007, 5, 12), M(0, 0.33, 0), K.plain, m); return b.mesh(mat);
}
/** sitting cat: turns its head, blinks, flicks its tail */
export function cat(mat: THREE.Material) {
  const g = new THREE.Group(), head = new THREE.Group(), fur = '#e8843a', dark = '#b8562a', white = '#fbeed8', id = nextId(), b = new Batch(), h = new Batch();
  b.add(meshSDF(smin(0.05, ell([0, 0.12, -0.03], [0.115, 0.13, 0.13]), ell([0, 0.22, 0.02], [0.08, 0.13, 0.085]), ell([0.075, 0.07, 0.0], [0.06, 0.075, 0.11]), ell([-0.075, 0.07, 0.0], [0.06, 0.075, 0.11])), [-0.17, -0.02, -0.2], [0.17, 0.38, 0.16], 0.009), null, K.plain, fur, dark, id);
  for (const s of [-1, 1]) {b.add(meshSDF(smin(0.02, cap([s * 0.035, 0.2, 0.07], [s * 0.036, 0.03, 0.10], 0.028, 0.022), ell([s * 0.037, 0.018, 0.115], [0.028, 0.02, 0.038])), [-0.1, -0.01, 0], [0.1, 0.25, 0.18], 0.007), null, K.plain, fur, dark, id); b.add(new THREE.SphereGeometry(1, 14, 10), new THREE.Matrix4().makeTranslation(s * 0.037, 0.017, 0.122).scale(new THREE.Vector3(0.027, 0.02, 0.034)), K.plain, white);}
  b.add(new THREE.SphereGeometry(1, 16, 12), new THREE.Matrix4().makeTranslation(0, 0.215, 0.05).scale(new THREE.Vector3(0.058, 0.1, 0.07)), K.plain, white); for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(0.118 - i * 0.012, 0.006, 5, 16, 1.7), M(0, 0.12 + i * 0.065, -0.03 + i * 0.012, Math.PI, 0, 0.72, 1), K.plain, dark, dark, id);
  h.add(meshSDF(smin(0.02, ell([0, 0.075, 0], [0.098, 0.083, 0.08]), ell([0, 0.045, 0.05], [0.05, 0.037, 0.045]), cap([0.058, 0.125, 0], [0.078, 0.178, 0], 0.032, 0.007), cap([-0.058, 0.125, 0], [-0.078, 0.178, 0], 0.032, 0.007)), [-0.13, -0.03, -0.11], [0.13, 0.2, 0.12], 0.0065), null, K.plain, fur, dark);
  for (const s of [-1, 1]) {h.add(new THREE.SphereGeometry(1, 14, 10), new THREE.Matrix4().makeTranslation(s * 0.021, 0.036, 0.081).scale(new THREE.Vector3(0.026, 0.02, 0.018)), K.plain, white); h.add(new THREE.ConeGeometry(0.017, 0.04, 3), M(s * 0.066, 0.148, 0.026, 0, 0, -s * 0.35), K.plain, '#f0a090'); for (const r of [0.15, -0.12]) h.add(new THREE.CylinderGeometry(0.0016, 0.0016, 0.09, 4), M(s * 0.085, 0.038 + r * 0.05, 0.078, s * 0.3, 0, Math.PI / 2 + r * s), K.plain, '#6b4a3a');}
  h.add(new THREE.SphereGeometry(0.011, 10, 8), M(0, 0.055, 0.097), K.plain, '#d8605a'); for (let i = -1; i < 2; i++) h.add(new THREE.CapsuleGeometry(0.006, 0.026, 3, 6), M(i * 0.022, 0.142 - Math.abs(i) * 0.006, 0.046, 0, -0.7), K.plain, dark);
  const eyes = new THREE.Group(); for (const s of [-1, 1]) {const e = new Batch(); e.add(new THREE.SphereGeometry(1, 14, 10), new THREE.Matrix4().makeScale(0.021, 0.024, 0.009), K.plain, '#f4e27a'); e.add(new THREE.SphereGeometry(1, 12, 8), new THREE.Matrix4().makeTranslation(0, 0, 0.005).scale(new THREE.Vector3(0.011, 0.018, 0.008)), K.plain, '#2a1420'); e.add(new THREE.SphereGeometry(0.004, 6, 5), M(0.004, 0.008, 0.012), K.fire, '#ffffff'); const m = e.mesh(mat); m.position.set(s * 0.039, 0.088, 0.071); m.rotation.y = s * 0.32; eyes.add(m);}
  head.add(h.mesh(mat), eyes); head.position.set(0, 0.315, 0.045); const tail = new Tube(mat, K.plain, fur); g.add(b.mesh(mat), head, tail.mesh);
  return {g, look: (t: number, yaw = 0, pitch = 0, tilt = 0, squint = 0) => {head.rotation.set(pitch, yaw, tilt, 'YXZ'); const bl = Math.max(squint, 1 - Math.abs((t % 2.3) - 1.1) / 0.09, 0); eyes.scale.y = 1; eyes.children.forEach((e) => (e.scale.y = Math.max(0.12, 1 - bl)));
    const w = Math.sin(t * 2.6) * 0.05, V3 = THREE.Vector3; tail.set([new V3(0, 0.04, -0.13), new V3(0.13, 0.03, -0.17), new V3(0.215, 0.035, -0.04), new V3(0.215, 0.05 + Math.abs(w) * 0.5, 0.10), new V3(0.15 + w * 0.4, 0.07 + w, 0.19)], [0.03, 0.032, 0.03, 0.027, 0.013]);}};
}
/** a cloud of flour: `at(t)` seconds after the bag tears */
export function flourBurst(mat: THREE.Material) {
  const r = rng(77), g = new THREE.Group(), geo = meshSDF(smin(0.12, ell([0, 0, 0], [0.7, 0.66, 0.66]), ell([0.5, 0.25, 0.1], [0.42, 0.4, 0.42]), ell([-0.45, 0.3, 0.15], [0.45, 0.42, 0.4]), ell([0.1, 0.55, -0.1], [0.42, 0.4, 0.4]), ell([-0.15, -0.4, 0.25], [0.42, 0.36, 0.4])), [-1, -0.9, -0.85], [1.05, 1.05, 0.85], 0.075);
  const P = Array.from({length: 84}, (_, i) => {const m = new Batch().add(geo, null, K.puff, i % 3 ? '#fffaf0' : '#f4e8dc').mesh(mat), a = r() * 6.283, e = r() ** 0.8 * 1.5; g.add(m); return {m, d: new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e) * 0.8), R: 0.35 + r() * 1.15, s: 0.09 + r() * 0.13, w: r() * 6, end: 0.95 + r() * 0.75};});
  const dots = Array.from({length: 46}, (_, i) => {const m = new Batch().add(new THREE.SphereGeometry(1, 6, 5), null, K.puff, '#fffaf0').mesh(mat); g.add(m); return {m, x: (r() - 0.5) * 2.6, y: 0.6 + r() * 2.2, z: (r() - 0.5) * 1.8, w: r() * 6, s: 0.008 + r() * 0.013};});
  return {g, at: (t: number, c: THREE.Vector3) => {g.visible = t >= 0; if (t < 0) return; g.position.copy(c);
    for (const p of P) {const q = 1 - Math.exp(-5 * t), k = Math.min(1, t / 0.12 + 0.25) * (0.6 + 0.55 * q) * Math.max(0, 1 - Math.max(0, (t - p.end) / 0.65)) ** 0.7; p.m.visible = k > 0.02; p.m.position.copy(p.d).multiplyScalar(p.R * q).add(new THREE.Vector3(0, 0.25 * t - 0.12 * t * t, 0)); p.m.scale.setScalar(Math.max(0.001, p.s * 1.7 * k)); p.m.rotation.set(p.w + t * 0.5, p.w * 2 + t * 0.4, 0);}
    for (const d of dots) {const y = d.y - 0.32 * Math.max(0, t - 0.4); d.m.visible = t > 0.4 && y > -0.7; d.m.position.set(d.x + 0.06 * Math.sin(t * 1.6 + d.w), y, d.z); d.m.scale.setScalar(d.s);}}};
}
/** loose props for the story */
export function props(mat: THREE.Material) {
  const r = rng(91), one = (f: (b: Batch) => void) => {const b = new Batch(); f(b); return b.mesh(mat);}, wc = '#f0c79a', id = nextId();
  const splatGeo = (() => {const q = [ell([0, 0, 0], [0.085, 0.075, 0.02])]; for (let i = 0; i < 8; i++) {const a = i * 0.785 + r() * 0.4, l = 0.09 + r() * 0.06; q.push(cap([0, 0, 0], [Math.cos(a) * l, Math.sin(a) * l, 0], 0.024, 0.014));} q.push(cap([0.01, 0, 0], [0.012, -0.21, 0], 0.022, 0.017), cap([-0.045, 0, 0], [-0.045, -0.15, 0], 0.018, 0.014)); return meshSDF(smin(0.03, ...q), [-0.2, -0.25, -0.04], [0.2, 0.2, 0.04], 0.009);})();
  return {
    wall: one((b) => {b.add(block(2.7, 1.0, 0.34, r, 0.05), M(0, 0.5, 0), K.adobe, wc, '#c4785a', id); b.add(block(2.8, 0.13, 0.44, r, 0.03), M(0, 1.03, 0), K.adobe, '#f8e6c6', '#c4785a');}),
    stool: one((b) => {b.add(cyl(0.21, 0.2, 0.06, 18), M(0, 0.33, 0), K.wood, '#b8713f'); for (let i = 0; i < 3; i++) {const a = i * 2.094 + 0.5; b.add(cyl(0.022, 0.026, 0.33, 7), M(Math.sin(a) * 0.14, 0.16, Math.cos(a) * 0.14), K.wood, '#8a4a2c');}}),
    door: one((b) => {b.add(arch(1.25, 2.1, 0.05), M(0, 0, 0), K.adobe, '#fbeed2', '#e2c09c'); b.add(arch(0.98, 1.92, 0.1), M(0, 0, 0), K.wood, '#b8763f'); for (const y of [0.45, 1.3]) b.add(new THREE.BoxGeometry(0.92, 0.1, 0.03), M(0, y, 0.115), K.wood, '#7a4327'); b.add(new THREE.TorusGeometry(0.06, 0.014, 6, 14), M(0.33, 0.98, 0.13), K.plain, '#5b5568'); b.add(block(1.5, 0.14, 0.62, r, 0.02), M(0, 0.07, 0.32), K.adobe, '#f0dcb6', '#b98a7c');}),
    splats: Array.from({length: 5}, () => one((b) => {b.add(splatGeo, null, K.plain, '#8c2c5a');})),
    figs: Array.from({length: 4}, () => one((b) => {b.add(meshSDF(smin(0.02, ell([0, 0, 0], [0.045, 0.045, 0.045]), cap([0, 0.03, 0], [0, 0.07, 0], 0.018, 0.008)), [-0.06, -0.06, -0.06], [0.06, 0.09, 0.06], 0.008), null, K.plain, '#6b2a5e');})),
    heap: one((b) => {b.add(meshSDF((x, y, z) => Math.max(smin(0.1, ell([0, 0, 0], [0.42, 0.2, 0.34]), ell([0.2, 0, 0.14], [0.3, 0.11, 0.22]))(x, y, z) + 0.012 * Math.sin(x * 17) * Math.sin(z * 15), -y), [-0.6, -0.02, -0.45], [0.6, 0.3, 0.45], 0.022), null, K.plain, '#fffaf0');}),
    rag: one((b) => {b.add(meshSDF((x, y, z) => Math.max(ell([0, 0.03, 0], [0.3, 0.1, 0.24])(x, y, z) + 0.022 * Math.sin(x * 19 + z * 8) + 0.012 * Math.sin(z * 27), -y), [-0.36, -0.02, -0.3], [0.36, 0.2, 0.3], 0.013), null, K.plain, '#e2c594');}),
    sacks: Array.from({length: 6}, () => sack(mat)),
    loaves: Array.from({length: 4}, () => one((b) => {b.add(loafGeo(0.2), null, K.plain, '#dd9a48');})),
  };
}
export function birds(mat: THREE.Material) {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {const o = new THREE.Group(); for (const s of [-1, 1]) {const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.09, 0, 0, 0.09, s * 0.62, 0, -0.1], 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); o.add(new Batch().add(q, null, K.plain, '#4a2a55').mesh(mat));} g.add(o);}
  return g;
}
export const shapes = {cap, ell, smin, meshSDF};
