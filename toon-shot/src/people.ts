import * as THREE from 'three';
import {K, toonMaterial} from './toon';
import {Batch, cap, ell, F, meshSDF, nextId, single, smin, Tube, V} from './geo';
import {drawBeard, drawFace, Face, FACE, jaw} from './face';
import {BodyState, FX, Gait, GRIP, HAND, HandPose, handShape, robeShape, shoeSDF, STILL, Sit} from './body';

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const cache = new Map<string, THREE.BufferGeometry>();
const once = (k: string, f: () => THREE.BufferGeometry) => {if (!cache.has(k)) cache.set(k, f()); return cache.get(k)!;};

/** Head types. nose: size, jaw: width, cheek: fullness */
export type Skull = {nose: number; jaw: number; cheek: number; brow: number; long: number};
export const SKULL = {
  man: {nose: 1, jaw: 1, cheek: 1, brow: 1, long: 1}, heavy: {nose: 1.18, jaw: 1.16, cheek: 1.25, brow: 1.1, long: 0.98}, lean: {nose: 1.1, jaw: 0.86, cheek: 0.7, brow: 1.1, long: 1.06},
  woman: {nose: 0.56, jaw: 0.98, cheek: 1.35, brow: 0, long: 0.92}, child: {nose: 0.3, jaw: 1.12, cheek: 2, brow: 0, long: 0.8},
} satisfies Record<string, Skull>;
const pair = (f: (s: number) => F): F[] => [f(1), f(-1)];
const faceSDF = (k: Skull): F => {
  const n = k.nose, q = k.long, base = smin(0.05, ell([0, 0.048, -0.018], [0.110, 0.124, 0.126]), ell([0, -0.035 * q, 0.028], [0.080, 0.100 * q, 0.082]), cap([0, -0.24, -0.035], [0, -0.05, -0.02], 0.056));
  const jaw = smin(0.045, base, ...pair((s) => cap([s * 0.062 * k.jaw, -0.072 * q, 0.004], [s * 0.016 * k.jaw, -0.122 * q, 0.070], 0.026, 0.026)), ...pair((s) => ell([s * 0.060, -0.022, 0.070], [0.030 * (0.8 + 0.2 * k.cheek), 0.030, 0.026 * (0.75 + 0.25 * k.cheek)])));
  const ridge = k.brow ? smin(0.028, jaw, ...pair((s) => cap([s * 0.014, 0.046, 0.106], [s * 0.068, 0.050, 0.082], 0.012 * k.brow, 0.009 * k.brow))) : jaw;
  const socket = pair((s) => ell([s * 0.044, 0.016, 0.128], [0.026, 0.017, 0.022])), nose = smin(0.016, cap([0, 0.034, 0.104], [0, -0.028, 0.120 + 0.030 * n], 0.011 + 0.002 * n, 0.012 + 0.008 * n), ell([0, -0.034, 0.121 + 0.029 * n], [0.0215 * (0.45 + 0.55 * n), 0.0185 * (0.5 + 0.5 * n), 0.021 * (0.5 + 0.5 * n)]), ...pair((s) => ell([s * 0.0225 * (0.4 + 0.6 * n), -0.039, 0.110 + 0.018 * n], [0.0135 * (0.4 + 0.6 * n), 0.0125 * (0.5 + 0.5 * n), 0.016])));
  const balls = smin(0.004, ...pair((s) => ell([s * 0.0445, 0.012, 0.079], [0.026, 0.020, 0.0235]))), ears = smin(0.01, ...pair((s) => ell([s * 0.114, -0.004, -0.014], [0.014, 0.037, 0.025]))), dent = pair((s) => ell([s * 0.128, 0.0, -0.008], [0.010, 0.022, 0.013]));
  return (x, y, z) => {
    let d = ridge(x, y, z); for (const e of socket) {const c = -e(x, y, z), h = Math.max(0.03 - Math.abs(d - c), 0) / 0.03; d = Math.max(d, c) + h * h * 0.0075;} // eye sockets
    d = smin(0.012, () => d, balls)(x, y, z); d = smin(0.020, () => d, nose)(x, y, z); d = smin(0.012, () => d, ears)(x, y, z); return Math.max(d, -dent[0](x, y, z), -dent[1](x, y, z));
  };
};
/** len 0: trimmed, 1: full, 2: elder's long beard. Always rounded, never a spike. */
const beardSDF = (k: Skull, len: number): F => {
  const w = k.jaw, q = k.long, low = -0.118 * q - 0.034 * len, body = smin(0.05, ell([0, -0.108 * q, 0.052], [0.084 * (0.7 + 0.3 * w), 0.066, 0.076]), cap([0, -0.12 * q, 0.062], [0, low - 0.02, 0.066], 0.056, 0.050 - 0.006 * len), ...pair((s) => cap([s * 0.074 * (0.6 + 0.4 * w), -0.082 * q, 0.026], [s * 0.103, 0.012, 0.012], 0.032, 0.014)), ...pair((s) => cap([s * 0.103, 0.012, 0.012], [s * 0.106, 0.052, 0.006], 0.012, 0.007)));
  const mus = smin(0.012, ...pair((s) => cap([s * 0.006, -0.062, 0.122], [s * 0.052, -0.088, 0.096], 0.0135, 0.014))), open = ell([0, 0.004, 0.115], [0.076, 0.068, 0.09]);
  return (x, y, z) => {const b = Math.max(body(x, y, z), -open(x, y, z)); return smin(0.014, () => b, mus)(x, y, z) + (y < -0.1 ? Math.sin(Math.atan2(x, z) * 17 + y * 30) * 0.0016 * Math.min(1, (-0.1 - y) * 12) : 0);};
};
const turbanSDF: F = (x, y0, z) => {
  const y = y0 - 0.4 * z + 0.012, a = Math.atan2(x, z); // wound low at the back, high over the brow
  const gro = Math.sin(y * 188.5 + a * 1.1 + Math.sin(a * 2) * 3) * 0.0035;
  return smin(0.05, ell([0, 0.128, -0.018], [0.158, 0.078, 0.164]), ell([0, 0.178, -0.026], [0.132, 0.08, 0.135]))(x, y, z) * 0.93 + gro;
};
const hoodSDF: F = (x, y, z) => {
  const o = smin(0.15, ell([0, 0.05, -0.03], [0.150, 0.185, 0.162]), cap([0, 0.17, -0.08], [0, 0.2, -0.17], 0.07, 0.03), cap([0, -0.26, -0.03], [0, -0.08, -0.02], 0.215, 0.115));
  return Math.max(o(x, y, z), -ell([0, 0.0, 0.13], [0.098, 0.135, 0.13])(x, y, z));
};
const hairSDF: F = (x, y, z) => Math.max(smin(0.04, ell([0, 0.062, -0.026], [0.130, 0.128, 0.140]), ell([0, -0.02, -0.055], [0.117, 0.1, 0.092]))(x, y, z) + 0.0045 * Math.sin(x * 75 + 1) * Math.sin(y * 70) * Math.sin(z * 75 + 2), -smin(0.03, ell([0, -0.004, 0.12], [0.098, 0.108, 0.12]), ell([0, -0.13, 0.04], [0.2, 0.1, 0.09]))(x, y, z));
const bandSDF: F = (x, y0, z) => {const y = y0 - 0.098 + 0.10 * z, r = Math.hypot(x / 0.95, z + 0.022) - 0.133; return Math.hypot(r * 0.9, y * 0.72) - 0.0145 + 0.0012 * Math.sin(Math.atan2(x, z) * 3 + y * 260);};
/** hem: height of the robe's edge; shoes: closed shoes and trousers instead of sandals; vneck: plain tunic open at the neck */
export type Look = {hem?: number; shoes?: string; trousers?: string; vneck?: boolean; lip?: string; hair?: string; band?: string; size?: number; big?: number; robe: string; tunic: string; sash: string; skin: string; palm?: string; beard?: string; beardDark?: string; beardLight?: string; turban?: string; turban2?: string; hood?: string; open?: boolean; fat?: number; detail?: number; brow?: string; lashes?: boolean; old?: number; skull?: keyof typeof SKULL; len?: number};
export type Pose = {lh: THREE.Vector3; rh: THREE.Vector3; lDir?: THREE.Vector3; rDir?: THREE.Vector3; lPalm?: THREE.Vector3; rPalm?: THREE.Vector3; lHand?: HandPose; rHand?: HandPose; head?: [number, number, number]; lean?: number; twist?: number; gait?: Gait; sit?: Sit; face?: Face};
const HS = 1.12;
const basis = (dir: THREE.Vector3, palm: THREE.Vector3) => {const y = dir.clone().normalize(), z = palm.clone().addScaledVector(y, -palm.dot(y)).normalize(); return new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z);};
/** wrist position that puts a rod at `at` inside the closed hand */
export const wristFor = (at: THREE.Vector3, dir: THREE.Vector3, palm: THREE.Vector3) => at.clone().sub(GRIP.clone().multiplyScalar(HS).applyMatrix4(basis(dir, palm)));

export const markTracked = (o: THREE.Object3D) => o.traverse((m) => {const t = (m as THREE.Mesh).geometry?.attributes.aTag as THREE.BufferAttribute | undefined; if (t && t.getY(0) < 1) {for (let i = 0; i < t.count; i++) t.setY(i, t.getY(i) + 1); t.needsUpdate = true;}});

export class Person {
  g = new THREE.Group(); up = new THREE.Group(); head = new THREE.Group(); arms: Tube[]; cuffs: Tube[]; hands: THREE.Mesh[]; robe: THREE.Mesh; sash: THREE.Mesh; feet: THREE.Mesh[];
  /** set when the camera travels with this figure, so motion blur leaves it sharp */
  tracked = false; eye = 1; beard?: THREE.Mesh; time = 0; ids = Array.from({length: 4}, nextId); keys: string[] = ['', '', '']; fkey = ''; fc!: [CanvasRenderingContext2D, CanvasRenderingContext2D, THREE.CanvasTexture, THREE.CanvasTexture];
  constructor(mat: THREE.Material, public look: Look) {
    const d = look.detail ?? 1, blank = () => {const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;};
    this.robe = blank(); this.sash = blank(); this.hands = [blank(), blank()]; this.up.matrixAutoUpdate = false;
    this.feet = [0, 1].map(() => { // painted by height and place: sandals on bare feet, or shoes under trousers
      const m = single(once('shoe', () => meshSDF(shoeSDF, [-0.07, -0.02, -0.09], [0.07, 0.42, 0.20], 0.0085)), mat, K.plain, look.skin), P = m.geometry.attributes.position, C = m.geometry.attributes.aCol as THREE.BufferAttribute, sole = new THREE.Color('#5a2d1c'), a = new THREE.Color(look.shoes ?? '#5a2d1c'), b = new THREE.Color(look.trousers ?? '#f1e4cb');
      for (let i = 0; i < P.count; i++) {const y = P.getY(i), z = P.getZ(i), strap = (Math.abs(z - 0.085 - y * 0.3) < 0.013 && y > 0) || (Math.abs(y - 0.082) < 0.011) || (Math.abs(P.getX(i)) < 0.009 && z > 0.05 && z < 0.1); const c = look.shoes ? (y < 0.085 + Math.max(0, -z) * 0.4 ? a : b) : y < 0.014 || strap ? sole : null; if (c) C.setXYZ(i, c.r, c.g, c.b);} return m;
    }); this.g.add(this.robe, this.sash, ...this.feet);
    this.arms = [0, 1].map(() => new Tube(mat, K.cloth, look.robe)); this.cuffs = [0, 1].map(() => new Tube(mat, K.cloth, look.tunic));
    this.up.add(...this.arms.map((a) => a.mesh), ...this.cuffs.map((a) => a.mesh), ...this.hands);
    const hr = d > 1 ? 0.0062 : 0.012, kind = look.skull ?? (look.size && look.size < 0.8 ? 'child' : look.lashes ? 'woman' : 'man'), sk = SKULL[kind], len = look.len ?? 1; this.eye = kind === 'child' ? 1.26 : kind === 'woman' ? 1.12 : 1; let hm = mat, bm = mat;
    {
      const mk = () => {const c = document.createElement('canvas'); c.width = c.height = 1024; const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return [c.getContext('2d')!, t] as const;}; const [a, ta] = mk(), [b, tb] = mk(); this.fc = [a, b, ta, tb]; hm = toonMaterial(ta); bm = toonMaterial(tb);
    }
    this.head.position.set(0, 1.628, 0.012); this.head.scale.setScalar(1.17);
    this.head.add(single(once('head' + hr + kind, () => meshSDF(faceSDF(sk), [-0.15, -0.26, -0.16], [0.15, 0.19, 0.20], hr)), hm, K.face, look.skin, look.hair ?? look.beard ?? '#2a1420'));
    if (look.beard) {this.beard = single(once('beard' + hr + kind + len, () => meshSDF(beardSDF(sk, len), [-0.15, -0.32, -0.06], [0.15, 0.08, 0.17], hr)), bm, K.beard, look.beard, look.beardLight ?? '#' + (new THREE.Color(look.beard).g > 0.6 ? new THREE.Color(look.beard).lerp(new THREE.Color('#8a7890'), 0.55) : new THREE.Color(look.beard).lerp(new THREE.Color('#fff1e0'), 0.42)).getHexString()); this.head.add(this.beard);}
    if (look.turban) this.head.add(single(once('turban' + hr, () => meshSDF(turbanSDF, [-0.18, -0.07, -0.2], [0.18, 0.33, 0.17], hr)), mat, K.turban, look.turban, look.turban2 ?? look.turban));
    if (look.hood) this.head.add(single(once('hood', () => meshSDF(hoodSDF, [-0.26, -0.46, -0.28], [0.26, 0.28, 0.22], 0.013)), mat, K.cloth, look.hood));
    if (look.hair && !look.turban && !look.hood) this.head.add(single(once('hair' + hr, () => meshSDF(hairSDF, [-0.16, -0.16, -0.19], [0.16, 0.22, 0.15], hr)), mat, K.plain, look.hair));
    if (look.band) this.head.add(single(once('band', () => meshSDF((x, y, z) => bandSDF(x, y, z) , [-0.17, 0.04, -0.19], [0.17, 0.16, 0.15], 0.006)), mat, K.plain, look.band));
    this.arms.forEach((a) => a.blend(this.ids[0])); this.cuffs.forEach((a) => a.blend(this.ids[0], -99)); if (look.big) this.head.scale.multiplyScalar(look.big); if (look.size) this.g.scale.setScalar(look.size);
    this.up.add(this.head); this.g.add(this.up);
  }
  private swap(m: THREE.Mesh, geo: THREE.BufferGeometry, kind: number, c: string, c2: string, id: number) {m.geometry.dispose(); m.geometry = new Batch().add(geo, null, kind, c, c2, id).mesh(m.material as THREE.Material).geometry;}
  private dress(st: BodyState) {
    const key = JSON.stringify(st, (_, v) => (typeof v === 'number' ? Math.round(v * 2000) : v)); if (key === this.keys[2]) return; this.keys[2] = key;
    const hi = (this.look.detail ?? 1) > 1, L = this.look;
    const cloth = (m: THREE.Mesh, grow: number, lo: V, hiB: V, res: number, col: string, open: boolean, id: number) => {
      const {f, centre, belt} = robeShape(st, grow), sf: F = grow ? (x, y, z) => Math.max(f(x, y, z), belt ? belt(x, y, z) : Math.abs(y - st.g.bob - 0.95 - Math.sin(x * 9) * 0.008) - 0.05) : f, g = meshSDF(sf, lo, hiB, res), n = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).fill(open ? 1 : L.vneck && !grow ? 0.3 : 0), 2)); this.swap(m, g, K.cloth, col, L.vneck && !open ? L.skin : L.tunic, id);
      const A = m.geometry.attributes.aLoc as THREE.BufferAttribute; for (let i = 0; i < n; i++) {const c = centre(A.getY(i)); A.setX(i, A.getX(i) - c[0]); A.setZ(i, A.getZ(i) - c[1]);}
    };
    const q = st.sit, far = q ? Math.max(q.kz, q.az) + 0.2 : 0.62, top = q ? q.h - 0.9 : 0;
    cloth(this.robe, 0, q ? [-0.44, -0.01, -0.3] : [-0.42, 0.06, -0.62], [0.44, 1.56 + top, Math.max(far, 0.55)], hi ? 0.017 : 0.028, L.robe, L.open !== false, this.ids[0]);
    cloth(this.sash, 0.014, [-0.36, 0.82 + top - (q ? 0.12 : 0), -0.34], [0.36, 1.06 + top + (q ? 0.1 : 0), 0.4], 0.018, L.sash, false, this.ids[1]);
  }
  private finger(i: number, p: HandPose) {
    const key = JSON.stringify(p, (_, v) => (typeof v === 'number' ? Math.round(v * 200) : v)); if (key === this.keys[i]) return; this.keys[i] = key;
    const {f, nails} = handShape(p), hi = (this.look.detail ?? 1) > 1, g = meshSDF(f, [-0.105, -0.075, -0.045], [0.07, 0.215, 0.115], hi ? 0.0042 : 0.0085); this.swap(this.hands[i], g, K.hand, this.look.skin, this.look.palm ?? this.look.skin, this.ids[2 + i]);
    const G = this.hands[i].geometry, P = G.attributes.position as THREE.BufferAttribute, N = G.attributes.normal as THREE.BufferAttribute, C = G.attributes.aCol as THREE.BufferAttribute, nail = new THREE.Color(this.look.skin).lerp(new THREE.Color('#ffe3c8'), 0.5);
    for (let k = 0; k < P.count; k++) for (const q of nails) if (Math.hypot(P.getX(k) - q.p[0], P.getY(k) - q.p[1], P.getZ(k) - q.p[2]) < 0.0085 && N.getX(k) * q.n[0] + N.getY(k) * q.n[1] + N.getZ(k) * q.n[2] > 0.5) C.setXYZ(k, nail.r, nail.g, nail.b);
    if (i === 1) { // mirror for the right hand; painted coordinates stay in left-hand space
      for (let k = 0; k < P.count; k++) {P.setX(k, -P.getX(k)); N.setX(k, -N.getX(k));} const ix = G.index!; for (let k = 0; k < ix.count; k += 3) {const a = ix.getX(k); ix.setX(k, ix.getX(k + 1)); ix.setX(k + 1, a);}
    }
  }
  pose(p: Pose) {this.move(p); if (this.tracked) markTracked(this.g);}
  private move(p: Pose) {
    const G = p.gait ?? STILL, fat = this.look.fat ?? 1, lean = p.lean ?? 0, twist = (p.twist ?? 0) + G.twist; this.dress({g: G, lean, twist, fat, sit: p.sit, hem: this.look.hem ?? (this.look.hood || this.look.lashes ? 0.13 : 0.25)}); const bob = p.sit ? p.sit.h - 0.9 : G.bob;
    this.up.matrix.makeTranslation(G.sway * 0.6, 0.9 + bob, 0).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(lean, twist, -G.roll, 'XZY'))).multiply(new THREE.Matrix4().makeTranslation(0, -0.9, 0)); this.up.matrixWorldNeedsUpdate = true;
    this.feet.forEach((m) => (m.scale.y = p.sit ? 0.5 : 1)); // short boots under a seated robe
    if (p.sit) this.feet.forEach((m, i) => {m.rotation.x = 0; m.position.set((i ? -1 : 1) * (FX + (p.sit!.sp ?? 0) * 0.7), 0, p.sit!.az);}); else this.feet.forEach((m, i) => {const f = G.feet[i], pz = f.pitch > 0 ? 0.115 : -0.05, c = Math.cos(f.pitch), s = Math.sin(f.pitch); m.rotation.x = f.pitch; m.position.set((i ? -1 : 1) * FX, f.lift + pz * s, f.z + pz - pz * c);});
    const hd = p.head ?? [0, 0, 0]; this.head.rotation.set(hd[0] - lean * 0.6, hd[1] - G.twist * 0.8, hd[2] + G.roll * 0.7, 'YXZ');
    [p.lh, p.rh].forEach((w, i) => {
      const s = i ? -1 : 1, S = v3(s * 0.158 * fat, 1.322, 0), d = w.clone().sub(S), L = Math.min(d.length(), 0.575); d.setLength(L);
      const W = S.clone().add(d), h = Math.sqrt(Math.max(0.0004, 0.29 ** 2 - (L / 2) ** 2)), pole = v3(s * 0.42, -0.9, -0.3), u = d.clone().normalize(); if (Math.abs(u.y) > 0.8) pole.set(s * 0.5, 0, -0.9); pole.addScaledVector(u, -pole.dot(u)).normalize();
      const E = S.clone().addScaledVector(d, 0.5).addScaledVector(pole, h), fd = W.clone().sub(E).normalize();
      this.arms[i].set([S.clone().add(v3(-s * 0.055, 0.022, 0)), S.clone().lerp(E, 0.5), E, E.clone().lerp(W, 0.5), W.clone().addScaledVector(fd, -0.045)], [0.060, 0.070, 0.064, 0.064, 0.076]);
      this.cuffs[i].set([E.clone().lerp(W, 0.6), W.clone().addScaledVector(fd, -0.04), W.clone().addScaledVector(fd, -0.012)], [0.058, 0.063, 0.045]);
      this.finger(i, (i ? p.rHand : p.lHand) ?? HAND.relaxed); const H = this.hands[i]; H.position.copy(W); H.scale.setScalar(HS); H.quaternion.setFromRotationMatrix(basis((i ? p.rDir : p.lDir) ?? fd, (i ? p.rPalm : p.lPalm) ?? v3(-s, 0, -0.25)));
    });
    const f0 = p.face ?? FACE, f = this.look.lashes ? {...f0, browIn: f0.browIn + 0.28, browOut: f0.browOut - 0.12, corner: f0.corner + 0.18} : f0, L = this.look, key = JSON.stringify(f) + (f.tear > 0 ? this.time : ''); if (key === this.fkey) return; this.fkey = key;
    drawFace(this.fc[0], {skin: L.skin, brow: L.brow ?? (L.beard && new THREE.Color(L.beard).g > 0.6 ? '#e9ded2' : '#23110f'), lashes: L.lashes, eye: this.eye, old: L.old ?? 0.2, bearded: !!L.beard, lip: L.lip}, f, this.time); this.fc[2].needsUpdate = true;
    if (this.beard && L.beard) { // the jaw really moves: lower beard drops, moustache corners follow the mouth
      drawBeard(this.fc[1], f, L.lip); this.fc[3].needsUpdate = true; const {drop, lift} = jaw(f), P = this.beard.geometry.attributes.position as THREE.BufferAttribute, A = this.beard.geometry.attributes.aLoc as THREE.BufferAttribute;
      for (let i = 0; i < P.count; i++) {const x = A.getX(i), y = A.getY(i), z = A.getZ(i), j = Math.min(1, Math.max(0, (-0.09 - y) / 0.05)), m = Math.max(0, 1 - Math.abs(y + 0.075) / 0.025) * Math.min(1, Math.abs(x) / 0.045) * (z > 0.06 ? 1 : 0); P.setXYZ(i, x * (1 - j * drop * 2), y - j * drop + m * lift, z - j * drop * 0.3);} P.needsUpdate = true;
    }
  }
}
