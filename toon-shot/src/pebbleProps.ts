// Props for "The Last Pebble": donkey, jars with a rising heap of pebbles, fish, chalk sum, wedding arch, table.
import * as THREE from 'three';
import {Batch, cap, ell, M, meshSDF, nextId, rng, single, smin, Tube} from './geo';
import {K} from './toon';

const V3 = THREE.Vector3, one = (mat: THREE.Material, f: (b: Batch) => void) => {const b = new Batch(); f(b); return b.mesh(mat);};
const both = [-1, 1];

/** Donkey facing +z, about 1.25 m to the top of the head. mood 0 content .. 1 furious */
export function donkey(mat: THREE.Material) {
  const g = new THREE.Group(), head = new THREE.Group(), fur = '#8d7f8c', dark = '#4b3c50', pale = '#f0e2d2', id = nextId(), b = new Batch(), h = new Batch();
  const legs = both.flatMap((s) => [[0.27, 1], [-0.30, 0]].map(([z, f]) => smin(0.03, cap([s * 0.10, 0.70, z], [s * 0.115, 0.36, z + (f ? 0.01 : -0.05)], 0.085, 0.048), cap([s * 0.115, 0.36, z + (f ? 0.01 : -0.05)], [s * 0.115, 0.05, z], 0.046, 0.040))));
  b.add(meshSDF(smin(0.07, ell([0, 0.80, -0.02], [0.215, 0.215, 0.42]), ell([0, 0.84, -0.26], [0.195, 0.19, 0.19]), cap([0, 0.86, 0.30], [0, 1.16, 0.50], 0.145, 0.095), ...legs), [-0.32, -0.02, -0.58], [0.32, 1.32, 0.68], 0.02), null, K.plain, fur, fur, id);
  b.add(meshSDF(ell([0, 0.70, 0.0], [0.175, 0.135, 0.36]), [-0.2, 0.54, -0.4], [0.2, 0.86, 0.4], 0.02), null, K.plain, pale, pale, id);
  for (const s of both) for (const z of [0.27, -0.30]) b.add(new THREE.CylinderGeometry(0.044, 0.058, 0.075, 12), M(s * 0.115, 0.037, z + 0.005), K.plain, dark);
  for (let i = 0; i < 9; i++) {const t = i / 8; b.add(new THREE.CapsuleGeometry(0.026, 0.055, 3, 7), M(0, 1.0 + t * 0.27, 0.20 + t * 0.245, 0, -0.75), K.plain, dark, dark, id + 0.004);} // stubby mane
  h.add(meshSDF(smin(0.05, ell([0, 0.0, 0.0], [0.105, 0.115, 0.125]), cap([0, -0.02, 0.05], [0, -0.115, 0.21], 0.088, 0.070)), [-0.15, -0.24, -0.17], [0.15, 0.15, 0.33], 0.0125), null, K.plain, fur, fur, id);
  const muzzle = smin(0.02, ell([0, -0.125, 0.235], [0.083, 0.068, 0.078]), ell([0, -0.165, 0.215], [0.066, 0.043, 0.066])); h.add(meshSDF(muzzle, [-0.11, -0.24, 0.12], [0.11, -0.03, 0.34], 0.009), null, K.plain, pale);
  for (const s of both) h.add(new THREE.SphereGeometry(1, 10, 8), new THREE.Matrix4().makeTranslation(s * 0.031, -0.108, 0.304).scale(new V3(0.011, 0.015, 0.008)), K.plain, dark);
  for (let i = -1; i < 2; i++) h.add(new THREE.CapsuleGeometry(0.024, 0.07, 3, 7), M(i * 0.022, 0.105 - Math.abs(i) * 0.008, 0.075, i * 0.25, 1.0), K.plain, dark);
  const mouth = new Tube(mat, K.plain, dark), eyes = both.map((s) => {
    const e = new THREE.Group(), w = new Batch(), lid = single(new THREE.SphereGeometry(0.0385, 18, 9, 0, 6.29, 0, 1.45), mat, K.plain, '#7a6c7a'), p = new THREE.Group(), brow = single(new THREE.CapsuleGeometry(0.0125, 0.062, 4, 8), mat, K.plain, dark);
    w.add(new THREE.SphereGeometry(0.036, 18, 12), null, K.plain, '#fdf6e8'); e.add(w.mesh(mat)); p.add(one(mat, (q) => {q.add(new THREE.SphereGeometry(1, 14, 10), new THREE.Matrix4().makeTranslation(0, 0, 0.0295).scale(new V3(0.0165, 0.0185, 0.009)), K.plain, '#2a1420'); q.add(new THREE.SphereGeometry(0.005, 6, 5), M(0.006, 0.008, 0.038), K.fire, '#ffffff');})); e.add(p, lid, brow);
    e.position.set(s * 0.068, 0.028, 0.088); e.rotation.y = s * 0.42; head.add(e); return {s, p, lid, brow};
  });
  const ears = both.map((s) => {const e = new THREE.Group(); e.add(one(mat, (q) => {const f = ell([0, 0.17, 0], [0.047, 0.18, 0.026]), c = ell([0, 0.18, 0.030], [0.033, 0.15, 0.022]); q.add(meshSDF((x, y, z) => Math.max(f(x, y, z), -c(x, y, z)), [-0.06, -0.03, -0.04], [0.06, 0.37, 0.04], 0.008), null, K.plain, fur); q.add(new THREE.SphereGeometry(1, 12, 10), new THREE.Matrix4().makeTranslation(0, 0.175, 0.002).scale(new V3(0.028, 0.135, 0.013)), K.plain, '#d9a0a0');})); e.position.set(s * 0.062, 0.085, -0.03); head.add(e); return e;});
  head.add(h.mesh(mat), mouth.mesh); head.position.set(0, 1.235, 0.56); const tail = new Tube(mat, K.plain, fur), tuft = single(ell2([0.036, 0.075, 0.036]), mat, K.plain, dark); const rope = one(mat, (q) => {q.add(new THREE.TorusGeometry(0.094, 0.011, 6, 20), new THREE.Matrix4().makeRotationX(-0.55).setPosition(0, -0.075, 0.145), K.plain, '#c8402f');}); head.add(rope); g.add(b.mesh(mat), head, tail.mesh, tuft);
  return {g, head, pose: (t: number, mood: number, o: {yaw?: number; pitch?: number; tilt?: number; gazeX?: number; bray?: number} = {}) => {
    head.rotation.set((o.pitch ?? 0) + 0.05, o.yaw ?? 0, o.tilt ?? 0, 'YXZ'); const bl = Math.max(0, 1 - Math.abs((t % 2.7) - 1.6) / 0.08);
    eyes.forEach(({s, p, lid, brow}) => {lid.rotation.set(-0.95 + 0.72 * mood + 0.95 * bl, 0, s * 0.34 * mood); brow.position.set(0, 0.052 - 0.016 * mood, 0.026); brow.rotation.set(0.2, 0, Math.PI / 2 + s * (0.52 * mood - 0.15)); p.rotation.set(0.05, (o.gazeX ?? 0) * 0.5, 0);});
    ears.forEach((e, i) => {const s = both[i], tw = Math.max(0, Math.sin(t * 3.1 + i * 2)) ** 12 * 0.25; e.rotation.set(-0.12 - 1.05 * mood + tw, 0, -s * (0.20 + 0.42 * mood) + tw * s);});
    const c = 0.022 * (1 - 2 * mood), y = -0.165, br = o.bray ?? 0; mouth.set([new V3(-0.058, y + c, 0.245), new V3(-0.03, y - c * 0.2 - 0.012 * br, 0.286), new V3(0, y - c * 0.6 - 0.02 * br, 0.293), new V3(0.03, y - c * 0.2 - 0.012 * br, 0.286), new V3(0.058, y + c, 0.245)], [0.0045, 0.0075, 0.009, 0.0075, 0.0045]);
    const w = Math.sin(t * (2 + 5 * mood)) * (0.05 + 0.07 * mood); tail.set([new V3(0, 0.93, -0.42), new V3(w * 0.3, 0.88, -0.52), new V3(w * 0.8, 0.70, -0.55), new V3(w * 1.4, 0.55, -0.53)], [0.026, 0.021, 0.016, 0.012]); tuft.position.set(w * 1.6, 0.50, -0.53);
  }};
}
const ell2 = (r: [number, number, number]) => meshSDF(ell([0, 0, 0], r), [-r[0] - 0.01, -r[1] - 0.01, -r[2] - 0.01], [r[0] + 0.01, r[1] + 0.01, r[2] + 0.01], 0.012);

const COLS = ['#efe3cf', '#c9b8ad', '#a8929a', '#e2c49c', '#8f7f8e', '#d8a88c'];
export const pebbleGeo = (seed: number, R = 0.024) => {const r = rng(seed), g = new THREE.SphereGeometry(1, 11, 8), a = R * (0.9 + r() * 0.35), b = R * (0.55 + r() * 0.25), c = R * (0.75 + r() * 0.3); g.scale(a, b, c); g.computeVertexNormals(); return g;};
export const pebble = (mat: THREE.Material, seed = 1, R = 0.026) => single(pebbleGeo(seed, R), mat, K.plain, COLS[seed % 6]);
/** Wide-mouthed clay jar, 0.40 tall. fill(0..1) raises a heap of pebbles inside; origin at the foot */
export const JAR = {h: 0.40, mouth: 0.128};
export function jar(mat: THREE.Material, col = '#c8603c', band = '#f3dcb4') {
  const g = new THREE.Group(), pts = (q: number[][]) => q.map((p) => new THREE.Vector2(p[0], p[1])), id = nextId();
  g.add(one(mat, (b) => {
    b.add(new THREE.LatheGeometry(pts([[0, 0], [0.095, 0], [0.105, 0.012], [0.150, 0.075], [0.178, 0.145], [0.180, 0.200], [0.160, 0.268], [0.133, 0.318], [0.126, 0.342], [0.133, 0.366], [0.150, 0.383], [0.149, 0.396], [0.137, 0.400], [0.126, 0.390], [0.112, 0.350], [0.116, 0.315], [0.142, 0.262], [0.160, 0.200], [0.155, 0.145], [0.12, 0.06], [0, 0.03]]), 40), null, K.plain, col, '#8c3a30', id);
    b.add(new THREE.LatheGeometry(pts([[0.1745, 0.226], [0.1785, 0.216], [0.1812, 0.206], [0.1805, 0.196]]), 40), null, K.plain, band);
    for (let i = 0; i < 14; i++) {const a = (i / 14) * 6.283; b.add(new THREE.SphereGeometry(0.008, 7, 5), M(Math.sin(a) * 0.1825, 0.168, Math.cos(a) * 0.1825), K.plain, band);}
  }));
  const r = rng(19), heap = new THREE.Group(), top = Array.from({length: 46}, (_, i) => {const a = i * 2.39996, q = Math.sqrt((i + 0.4) / 46), m = single(pebbleGeo(i + 3, 0.0225), mat, K.plain, COLS[Math.floor(r() * 6)]); m.rotation.set(r() * 0.8, r() * 6, r() * 0.8); heap.add(m); return {m, a, q, y: r() * 0.012};});
  const floor = single(new THREE.CylinderGeometry(1, 1, 0.01, 24), mat, K.plain, '#6b4a4a'); heap.add(floor); g.add(heap);
  return {g, /** n: 0 empty .. 1 to the brim, over 1 heaps up */ fill: (n: number) => {
    heap.visible = n > 0.002; const y = 0.045 + Math.min(1, n) * 0.325, R = y < 0.145 ? 0.12 + (y - 0.06) * 0.4 : y < 0.2 ? 0.155 : y < 0.315 ? 0.155 - (y - 0.2) * 0.34 : 0.112, few = Math.min(46, Math.ceil(n * 700)), dome = 0.03 + 0.05 * Math.max(0, n - 1); floor.visible = few >= 46; floor.position.y = y - 0.016; floor.scale.set(R, 1, R);
    top.forEach((p, i) => {p.m.visible = i < few; const q = few < 46 ? p.q * 1.0 : p.q; p.m.position.set(Math.sin(p.a) * q * (R - 0.018), y + p.y + dome * (1 - q * q) * (few < 46 ? 0 : 1), Math.cos(p.a) * q * (R - 0.018));});
  }};
}

/** the fish: whole, or picked clean */
export function fish(mat: THREE.Material) {
  const scale = '#7fa9b8', belly = '#f3e6d0', id = nextId(), headF = smin(0.02, ell([0.155, 0, 0], [0.066, 0.052, 0.028]), ell([0.125, 0, 0], [0.045, 0.057, 0.030])), g = new THREE.Group();
  const ends = (b: Batch) => {b.add(meshSDF((x, y, z) => Math.max(headF(x, y, z), 0.095 - x), [0.08, -0.07, -0.04], [0.235, 0.07, 0.04], 0.007), null, K.plain, scale, scale, id); for (const s of both) {b.add(new THREE.SphereGeometry(0.014, 12, 8), M(0.170, 0.013, s * 0.021), K.plain, '#fdf6e8'); b.add(new THREE.CapsuleGeometry(0.0028, 0.013, 3, 5), M(0.170, 0.013, s * 0.0355, 0, 0, 0.8), K.plain, '#2a1420'); b.add(new THREE.CapsuleGeometry(0.0028, 0.013, 3, 5), M(0.170, 0.013, s * 0.0355, 0, 0, -0.8), K.plain, '#2a1420');}
    b.add(meshSDF(smin(0.012, cap([-0.19, 0, 0], [-0.265, 0.062, 0], 0.012, 0.010), cap([-0.19, 0, 0], [-0.265, -0.062, 0], 0.012, 0.010), cap([-0.19, 0, 0], [-0.225, 0, 0], 0.014, 0.014)), [-0.3, -0.09, -0.03], [-0.16, 0.09, 0.03], 0.008), null, K.plain, scale, scale, id);};
  const whole = one(mat, (b) => {ends(b); b.add(meshSDF(ell([0, 0, 0], [0.205, 0.066, 0.034]), [-0.22, -0.08, -0.05], [0.22, 0.08, 0.05], 0.01), null, K.plain, scale, belly, id);}), bones = one(mat, (b) => {ends(b); const w = '#fffaf0'; b.add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.30, 8), M(-0.05, 0, 0, 0, 0, Math.PI / 2), K.plain, w); for (let i = 0; i < 8; i++) {const x = 0.075 - i * 0.032, l = 0.105 * Math.sin(0.55 + (i / 8) * 2.3); b.add(new THREE.CapsuleGeometry(0.0055, l, 3, 6), M(x - 0.006, 0, 0, 0, 0, 0.16), K.plain, w);}});
  g.add(whole, bones); return {g, eaten: (q: boolean) => {whole.visible = !q; bones.visible = q;}};
}

/** chalk strokes for a sum on the wall; draw(0..1) writes it out stroke by stroke */
const GLYPH: Record<string, number[][][]> = {
  '7': [[[0, 1], [0.6, 1], [0.22, 0]]], '0': [[[0.32, 1], [0.04, 0.78], [0.02, 0.25], [0.3, 0], [0.58, 0.25], [0.6, 0.75], [0.32, 1]]], x: [[[0.08, 0.68], [0.5, 0.2]], [[0.5, 0.68], [0.08, 0.2]]], '=': [[[0.04, 0.6], [0.56, 0.62]], [[0.04, 0.34], [0.56, 0.33]]],
  '4': [[[0.42, 0], [0.44, 1], [0.0, 0.34], [0.64, 0.33]]], '9': [[[0.56, 0.72], [0.34, 1], [0.06, 0.76], [0.26, 0.5], [0.54, 0.68], [0.56, 0.72], [0.5, 0.3], [0.3, 0]]],
};
export function chalk(mat: THREE.Material) {
  const g = new THREE.Group(), all: {m: THREE.Mesh; tri: number}[] = [], r = rng(4);
  const line = (P: number[][], w: number, col = '#fffaf0') => {const c = new THREE.CatmullRomCurve3(P.map((p) => new V3(p[0] + (r() - 0.5) * 0.012, p[1] + (r() - 0.5) * 0.012, 0)), false, 'centripetal', 0.2), m = single(new THREE.TubeGeometry(c, 24, w, 6), mat, K.puff, col); m.castShadow = false; g.add(m); all.push({m, tri: m.geometry.index!.count});};
  const text = (s: string, x: number, y: number, h: number, w: number) => {for (const ch of s) {if (ch !== ' ') for (const p of GLYPH[ch]) line(p.map(([a, b]) => [x + a * h * 0.8, y + b * h]), w); x += h * (ch === ' ' ? 0.25 : 0.66);}};
  text('70 x 7', 0, 0.62, 0.40, 0.017); text('= 490', 0.12, 0, 0.46, 0.021); const n = all.length; line([[0.52, -0.09], [0.95, -0.11], [1.42, -0.075]], 0.017); line([[0.60, -0.15], [1.0, -0.165], [1.34, -0.14]], 0.015);
  return {g, count: n, draw: (u: number) => {const L = all.length; all.forEach(({m, tri}, i) => {const q = Math.min(1, Math.max(0, u * L - i)); m.visible = q > 0; m.geometry.setDrawRange(0, Math.ceil((q * tri) / 36) * 36);}); const i = Math.min(L - 1, Math.floor(u * L)), P = all[i].m.geometry.attributes.position, k = Math.min(24, Math.floor((u * L - i) * 24)) * 7; return new V3(P.getX(k), P.getY(k), 0);}};
}

/** arch of flowers, strings of lamps and a table with cups for the wedding */
export function wedding(mat: THREE.Material) {
  const r = rng(58), cols = ['#e8628a', '#fbeed2', '#f0a03a', '#c8402f', '#fffaf0'];
  return one(mat, (b) => {
    for (const s of both) b.add(new THREE.CylinderGeometry(0.045, 0.055, 2.0, 9), M(s * 1.05, 1.0, 0), K.wood, '#a8623a'); b.add(new THREE.TorusGeometry(1.05, 0.045, 7, 28, Math.PI), M(0, 1.98, 0), K.wood, '#a8623a');
    for (let i = 0; i < 150; i++) {const u = r(), side = r() < 0.36 ? (r() < 0.5 ? -1 : 1) : 0, a = Math.PI * u, x = side ? side * 1.05 : Math.cos(a) * 1.05, y = side ? 0.7 + u * 1.3 : 1.98 + Math.sin(a) * 1.05, o = () => (r() - 0.5) * 0.24; const leaf = i % 3 === 0; b.add(new THREE.SphereGeometry(leaf ? 0.062 : 0.048 + r() * 0.026, 8, 6), M(x + o(), y + o(), 0.03 + o() * 0.7), K.plain, leaf ? '#3f8f45' : cols[i % 5]);}
    for (const s of both) for (let i = 0; i < 9; i++) {const t = i / 8, x = s * (1.1 + t * 2.6), y = 2.75 - Math.sin(t * Math.PI) * 0.42 + t * 0.25; b.add(new THREE.PlaneGeometry(0.22, 0.26), M(x, y, 0.05, 0.1 * s), K.plain, cols[(i * 2 + (s > 0 ? 1 : 0)) % 5]);}
  });
}
export const table = (mat: THREE.Material) => one(mat, (b) => {b.add(new THREE.BoxGeometry(1.35, 0.06, 0.66, 4, 1, 2), M(0, 0.70, 0), K.wood, '#c07a45'); for (const x of both) for (const z of both) b.add(new THREE.BoxGeometry(0.075, 0.68, 0.075), M(x * 0.58, 0.34, z * 0.25), K.wood, '#8a4a2c');});
export const plate = (mat: THREE.Material) => one(mat, (b) => {b.add(new THREE.LatheGeometry([[0, 0], [0.10, 0], [0.19, 0.022], [0.195, 0.03], [0.185, 0.032], [0.10, 0.012], [0, 0.010]].map((p) => new THREE.Vector2(p[0], p[1])), 30), null, K.plain, '#3f8f8a', '#2a5f70');});
/** plain plastered wall that fills the frame, for the sum */
export const slab = (mat: THREE.Material) => one(mat, (b) => {b.add(new THREE.BoxGeometry(5, 4, 0.3, 6, 5, 1), M(0, 2, 0), K.adobe, '#cf7f5c', '#a85c46'); b.add(new THREE.BoxGeometry(5.05, 0.42, 0.36), M(0, 0.21, 0), K.adobe, '#8f4a48', '#7a3a3c');});
