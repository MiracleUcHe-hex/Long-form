import * as THREE from 'three';
import {K, toonMaterial} from './toon';
import {Batch, cap, ell, F, meshSDF, nextId, single, smin, Tube, V} from './geo';
import {BodyState, FX, Gait, GRIP, HAND, HandPose, handShape, robeShape, shoeSDF, STILL} from './body';

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const cache = new Map<string, THREE.BufferGeometry>();
const once = (k: string, f: () => THREE.BufferGeometry) => {if (!cache.has(k)) cache.set(k, f()); return cache.get(k)!;};

const headSDF = smin(0.05,
  ell([0, 0.035, -0.012], [0.112, 0.135, 0.128]), ell([0, -0.055, 0.022], [0.082, 0.085, 0.085]),
  cap([0, -0.2, -0.03], [0, -0.05, -0.02], 0.058));
const faceSDF = smin(0.022, headSDF, cap([0, 0.022, 0.108], [0, -0.034, 0.142], 0.012, 0.021), ell([0.019, -0.036, 0.122], [0.014, 0.012, 0.014]), ell([-0.019, -0.036, 0.122], [0.014, 0.012, 0.014]),
  ell([0.115, -0.005, -0.012], [0.017, 0.036, 0.024]), ell([-0.115, -0.005, -0.012], [0.017, 0.036, 0.024]), cap([-0.06, 0.05, 0.1], [0.06, 0.05, 0.1], 0.013));
const beardSDF: F = (x, y, z) => {
  const chin = smin(0.05, ell([0, -0.115, 0.045], [0.093, 0.075, 0.085]), ell([0, -0.185, 0.06], [0.062, 0.085, 0.055]), cap([0.085, -0.09, 0.03], [0.102, 0.045, 0.006], 0.03, 0.013), cap([-0.085, -0.09, 0.03], [-0.102, 0.045, 0.006], 0.03, 0.013))(x, y, z);
  const mus = smin(0.02, cap([0, -0.057, 0.125], [0.052, -0.082, 0.098], 0.015, 0.010), cap([0, -0.057, 0.125], [-0.052, -0.082, 0.098], 0.015, 0.010))(x, y, z);
  const cut = -ell([0, 0.0, 0.115], [0.074, 0.066, 0.09])(x, y, z);
  return Math.min(Math.max(chin, cut) + Math.sin(x * 130 + y * 25) * 0.0022, mus);
};
const turbanSDF: F = (x, y, z) => {
  const a = Math.atan2(x, z), gro = Math.sin(y * 30 * 6.283 + a * 1.1 * 6.283 * 0.16 + Math.sin(a * 2) * 3) * 0.0035;
  return smin(0.05, ell([0, 0.128, -0.018], [0.158, 0.075, 0.162]), ell([0, 0.178, -0.026], [0.132, 0.08, 0.135]))(x, y, z) + gro;
};
const hoodSDF: F = (x, y, z) => {
  const o = smin(0.09, ell([0, 0.05, -0.03], [0.155, 0.19, 0.165]), cap([0, 0.17, -0.08], [0, 0.2, -0.17], 0.07, 0.03), cap([0, -0.22, -0.02], [0, -0.1, -0.02], 0.2, 0.13));
  return Math.max(o(x, y, z), -ell([0, 0.0, 0.13], [0.098, 0.135, 0.13])(x, y, z));
};
export type Face = {gazeX: number; gazeY: number; blink: number; mouth: number; brow: number; smile: number};
const css = (c: string) => c;

function drawFace(g: CanvasRenderingContext2D, skin: string, brow: string, f: Face) {
  const S = 1024, X = (x: number) => ((x + 0.17) / 0.34) * S, Y = (y: number) => (1 - (y + 0.22) / 0.38) * S; g.clearRect(0, 0, S, S); g.fillStyle = css(skin); g.fillRect(0, 0, S, S);
  g.lineCap = g.lineJoin = 'round'; const ink = '#3a1626';
  // painted planes: cheeks, socket shade
  g.fillStyle = 'rgba(214,92,58,.30)'; for (const s of [-1, 1]) {g.beginPath(); g.ellipse(X(s * 0.062), Y(-0.022), 74, 44, s * 0.3, 0, 7); g.fill();}
  g.fillStyle = 'rgba(120,46,58,.26)'; for (const s of [-1, 1]) {g.beginPath(); g.ellipse(X(s * 0.045), Y(0.026), 92, 52, 0, 0, 7); g.fill();}
  for (const s of [-1, 1]) {
    const cx = X(s * 0.046), cy = Y(0.018), w = 74, open = (43 - f.smile * 8) * (1 - f.blink), low = 25 * (1 - f.smile * 0.35) * (1 - f.blink);
    const lid = new Path2D(); lid.moveTo(cx - w, cy + (s < 0 ? 6 : 2)); lid.bezierCurveTo(cx - w * 0.5, cy - open * 1.3, cx + w * 0.5, cy - open * 1.3, cx + w, cy + (s > 0 ? 6 : 2)); lid.bezierCurveTo(cx + w * 0.4, cy + low * 1.2, cx - w * 0.4, cy + low * 1.2, cx - w, cy + (s < 0 ? 6 : 2));
    g.fillStyle = '#fff6e6'; g.fill(lid); g.save(); g.clip(lid);
    const ix = cx + f.gazeX * 24, iy = cy - 7 - f.gazeY * 12; g.fillStyle = '#6b3417'; g.beginPath(); g.arc(ix, iy, 33, 0, 7); g.fill(); g.fillStyle = '#a45a26'; g.beginPath(); g.arc(ix, iy + 8, 21, 0, 7); g.fill(); g.fillStyle = '#1c0a12'; g.beginPath(); g.arc(ix, iy, 16, 0, 7); g.fill();
    g.fillStyle = 'rgba(88,40,80,.35)'; g.fillRect(cx - w, cy - 50, w * 2, 50 - open * 0.55); g.fillStyle = '#fff'; g.beginPath(); g.arc(ix - 9, iy - 9, 6.5, 0, 7); g.fill(); g.restore();
    g.strokeStyle = ink; g.lineWidth = 11; g.beginPath(); g.moveTo(cx - w - (s < 0 ? 10 : 0), cy + (s < 0 ? 10 : 2)); g.bezierCurveTo(cx - w * 0.5, cy - open * 1.3, cx + w * 0.5, cy - open * 1.3, cx + w + (s > 0 ? 10 : 0), cy + (s > 0 ? 10 : 2)); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.moveTo(cx + w * 0.7, cy + low * 0.6); g.quadraticCurveTo(cx, cy + low * 1.3, cx - w * 0.7, cy + low * 0.6); g.stroke();
    g.strokeStyle = 'rgba(110,42,48,.75)'; g.lineWidth = 5; // crease, bag, crow's feet
    g.beginPath(); g.moveTo(cx - w * 0.8, cy - 30); g.quadraticCurveTo(cx, cy - 58, cx + w * 0.8, cy - 30); g.stroke();
    g.beginPath(); g.moveTo(cx - w * 0.5, cy + 42); g.quadraticCurveTo(cx, cy + 56, cx + w * 0.6, cy + 38); g.stroke();
    for (const k of [-1, 0, 1]) {g.beginPath(); g.moveTo(cx + s * (w + 20), cy + 4 + k * 12); g.lineTo(cx + s * (w + 44), cy + 4 + k * 24); g.stroke();}
    // brow: tapered brush stroke
    const by = cy - 90 - f.brow * 20; g.fillStyle = brow; g.beginPath(); g.moveTo(cx - s * 58, by + 12); g.quadraticCurveTo(cx + s * 6, by - 46 - f.brow * 8, cx + s * 92, by + 14); g.quadraticCurveTo(cx + s * 10, by - 6, cx - s * 58, by + 34); g.closePath(); g.fill(); g.strokeStyle = ink; g.lineWidth = 4; g.stroke();
  }
  g.strokeStyle = 'rgba(110,42,48,.7)'; g.lineWidth = 6; // nose wing, forehead, smile folds
  for (const s of [-1, 1]) {g.beginPath(); g.moveTo(X(s * 0.032), Y(-0.026)); g.quadraticCurveTo(X(s * 0.045), Y(-0.045), X(s * 0.026), Y(-0.05)); g.stroke(); g.beginPath(); g.moveTo(X(s * 0.046), Y(-0.03)); g.quadraticCurveTo(X(s * 0.074), Y(-0.05), X(s * 0.078), Y(-0.085)); g.stroke();}
  for (const k of [0, 1]) {g.beginPath(); g.moveTo(X(-0.045 + k * 0.01), Y(0.086 + k * 0.012)); g.quadraticCurveTo(X(0), Y(0.093 + k * 0.012), X(0.045 - k * 0.01), Y(0.086 + k * 0.012)); g.stroke();}
}
function drawBeard(g: CanvasRenderingContext2D, col: string, dark: string, f: Face) {
  const S = 1024, X = (x: number) => ((x + 0.17) / 0.34) * S, Y = (y: number) => (1 - (y + 0.22) / 0.38) * S; g.fillStyle = col; g.fillRect(0, 0, S, S); g.lineCap = 'round'; g.strokeStyle = dark;
  for (let i = 0; i < 60; i++) {const x = -0.12 + (i / 59) * 0.24, j = Math.sin(i * 12.9) * 0.5 + 0.5; g.lineWidth = 3 + j * 6; g.globalAlpha = 0.35 + j * 0.5; g.beginPath(); g.moveTo(X(x), Y(-0.075 - j * 0.05)); g.quadraticCurveTo(X(x * 0.95), Y(-0.15), X(x * 0.7), Y(-0.19 - j * 0.05)); g.stroke();}
  g.globalAlpha = 1; const o = 10 + f.mouth * 50, w = 82 + f.smile * 26 - f.mouth * 14, cy = Y(-0.098), s = f.smile * 18;
  const m = new Path2D(); m.moveTo(X(0) - w, cy - s); m.quadraticCurveTo(X(0), cy - 4 + s * 0.2, X(0) + w, cy - s); m.quadraticCurveTo(X(0), cy + o * 1.9 + s * 0.5, X(0) - w, cy - s); g.fillStyle = '#4a1220'; g.fill(m); g.save(); g.clip(m);
  if (f.mouth > 0.15) {g.fillStyle = '#fff3df'; g.fillRect(X(0) - w, cy - s - 6, w * 2, 12 + o * 0.32); g.fillStyle = '#c4504a'; g.beginPath(); g.ellipse(X(0), cy + o * 1.1, w * 0.6, o * 0.4, 0, 0, 7); g.fill();} g.restore();
  g.strokeStyle = '#3a1626'; g.lineWidth = 7; g.stroke(m); g.strokeStyle = '#b5544a'; g.lineWidth = 11; g.beginPath(); g.moveTo(X(0) - w * 0.6, cy + o * 0.75 + 8); g.quadraticCurveTo(X(0), cy + o * 1.15 + 14, X(0) + w * 0.6, cy + o * 0.75 + 8); g.stroke();
}

export type Look = {robe: string; tunic: string; sash: string; skin: string; palm?: string; beard?: string; beardDark?: string; turban?: string; turban2?: string; hood?: string; open?: boolean; fat?: number; detail?: number; glint?: boolean};
export type Pose = {lh: THREE.Vector3; rh: THREE.Vector3; lDir?: THREE.Vector3; rDir?: THREE.Vector3; lPalm?: THREE.Vector3; rPalm?: THREE.Vector3; lHand?: HandPose; rHand?: HandPose; head?: [number, number, number]; lean?: number; twist?: number; gait?: Gait; face?: Face};
export const FACE: Face = {gazeX: 0, gazeY: 0, blink: 0, mouth: 0, brow: 0, smile: 0};
const HS = 1.12;
const basis = (dir: THREE.Vector3, palm: THREE.Vector3) => {const y = dir.clone().normalize(), z = palm.clone().addScaledVector(y, -palm.dot(y)).normalize(); return new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z);};
/** wrist position that puts a rod at `at` inside the closed hand */
export const wristFor = (at: THREE.Vector3, dir: THREE.Vector3, palm: THREE.Vector3) => at.clone().sub(GRIP.clone().multiplyScalar(HS).applyMatrix4(basis(dir, palm)));

export const markTracked = (o: THREE.Object3D) => o.traverse((m) => {const t = (m as THREE.Mesh).geometry?.attributes.aTag as THREE.BufferAttribute | undefined; if (t && t.getY(0) < 1) {for (let i = 0; i < t.count; i++) t.setY(i, t.getY(i) + 1); t.needsUpdate = true;}});

export class Person {
  g = new THREE.Group(); up = new THREE.Group(); head = new THREE.Group(); arms: Tube[]; cuffs: Tube[]; hands: THREE.Mesh[]; robe: THREE.Mesh; sash: THREE.Mesh; feet: THREE.Mesh[];
  /** set when the camera travels with this figure, so motion blur leaves it sharp */
  tracked = false; ids = Array.from({length: 4}, nextId); keys: string[] = ['', '', '']; fc?: [CanvasRenderingContext2D, CanvasRenderingContext2D, THREE.CanvasTexture, THREE.CanvasTexture];
  constructor(mat: THREE.Material, public look: Look) {
    const d = look.detail ?? 1, blank = () => {const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;};
    this.robe = blank(); this.sash = blank(); this.hands = [blank(), blank()]; this.up.matrixAutoUpdate = false;
    this.feet = [0, 1].map(() => single(once('shoe', () => meshSDF(shoeSDF, [-0.07, -0.02, -0.08], [0.07, 0.27, 0.22], 0.011)), mat, K.plain, '#6b3524')); this.g.add(this.robe, this.sash, ...this.feet);
    this.arms = [0, 1].map(() => new Tube(mat, K.cloth, look.robe)); this.cuffs = [0, 1].map(() => new Tube(mat, K.cloth, look.tunic));
    this.up.add(...this.arms.map((a) => a.mesh), ...this.cuffs.map((a) => a.mesh), ...this.hands);
    const hr = d > 1 ? 0.0065 : 0.013; let hm = mat, bm = mat;
    if (d > 1 && !look.hood) {
      const mk = () => {const c = document.createElement('canvas'); c.width = c.height = 1024; const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return [c.getContext('2d')!, t] as const;}; const [a, ta] = mk(), [b, tb] = mk(); this.fc = [a, b, ta, tb]; hm = toonMaterial(ta); bm = toonMaterial(tb);
    }
    this.head.position.set(0, 1.62, 0.015); this.head.scale.setScalar(1.16);
    this.head.add(single(once('head' + hr, () => meshSDF(faceSDF, [-0.15, -0.24, -0.16], [0.15, 0.19, 0.18], hr)), hm, this.fc ? K.face : K.plain, look.skin));
    if (look.beard) this.head.add(single(once('beard' + hr, () => meshSDF(beardSDF, [-0.14, -0.29, -0.06], [0.14, 0.06, 0.16], hr)), bm, this.fc ? K.face : K.plain, look.beard));
    if (look.turban) this.head.add(single(once('turban' + hr, () => meshSDF(turbanSDF, [-0.18, 0.03, -0.2], [0.18, 0.28, 0.17], hr)), mat, K.turban, look.turban, look.turban2 ?? look.turban));
    if (!this.fc) for (const s of [-1, 1]) this.head.add(single(once('eye' + s, () => meshSDF(ell([s * 0.042, 0.012, 0.116], [0.021, 0.0085, 0.012]), [s * 0.042 - 0.03, -0.01, 0.09], [s * 0.042 + 0.03, 0.035, 0.14], 0.0035)), mat, look.glint ? K.fire : K.plain, look.glint ? '#ffe9b8' : '#2a1420'));
    if (look.hood) this.head.add(single(once('hood', () => meshSDF(hoodSDF, [-0.26, -0.46, -0.28], [0.26, 0.28, 0.22], 0.013)), mat, K.cloth, look.hood));
    this.up.add(this.head); this.g.add(this.up);
  }
  private swap(m: THREE.Mesh, geo: THREE.BufferGeometry, kind: number, c: string, c2: string, id: number) {m.geometry.dispose(); m.geometry = new Batch().add(geo, null, kind, c, c2, id).mesh(m.material as THREE.Material).geometry;}
  private dress(st: BodyState) {
    const key = JSON.stringify(st, (_, v) => (typeof v === 'number' ? Math.round(v * 2000) : v)); if (key === this.keys[2]) return; this.keys[2] = key;
    const hi = (this.look.detail ?? 1) > 1, L = this.look;
    const cloth = (m: THREE.Mesh, grow: number, lo: V, hiB: V, res: number, col: string, open: boolean, id: number) => {
      const {f, centre} = robeShape(st, grow), sf: F = grow ? (x, y, z) => Math.max(f(x, y, z), Math.abs(y - st.g.bob - 0.95 - Math.sin(x * 9) * 0.008) - 0.05) : f, g = meshSDF(sf, lo, hiB, res), n = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).fill(open ? 1 : 0), 2)); this.swap(m, g, K.cloth, col, L.tunic, id);
      const A = m.geometry.attributes.aLoc as THREE.BufferAttribute; for (let i = 0; i < n; i++) {const c = centre(A.getY(i)); A.setX(i, A.getX(i) - c[0]); A.setZ(i, A.getZ(i) - c[1]);}
    };
    cloth(this.robe, 0, [-0.42, 0.06, -0.62], [0.42, 1.56, 0.62], hi ? 0.017 : 0.028, L.robe, L.open !== false, this.ids[0]);
    cloth(this.sash, 0.014, [-0.36, 0.82, -0.34], [0.36, 1.06, 0.34], 0.018, L.sash, false, this.ids[1]);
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
    const G = p.gait ?? STILL, fat = this.look.fat ?? 1, lean = p.lean ?? 0, twist = (p.twist ?? 0) + G.twist; this.dress({g: G, lean, twist, fat});
    this.up.matrix.makeTranslation(G.sway * 0.6, 0.9 + G.bob, 0).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(lean, twist, -G.roll, 'XZY'))).multiply(new THREE.Matrix4().makeTranslation(0, -0.9, 0)); this.up.matrixWorldNeedsUpdate = true;
    this.feet.forEach((m, i) => {const f = G.feet[i], pz = f.pitch > 0 ? 0.115 : -0.05, c = Math.cos(f.pitch), s = Math.sin(f.pitch); m.rotation.x = f.pitch; m.position.set((i ? -1 : 1) * FX, f.lift + pz * s, f.z + pz - pz * c);});
    const hd = p.head ?? [0, 0, 0]; this.head.rotation.set(hd[0] - lean * 0.6, hd[1] - G.twist * 0.8, hd[2] + G.roll * 0.7, 'YXZ');
    [p.lh, p.rh].forEach((w, i) => {
      const s = i ? -1 : 1, S = v3(s * 0.16 * fat, 1.35, 0), d = w.clone().sub(S), L = Math.min(d.length(), 0.575); d.setLength(L);
      const W = S.clone().add(d), h = Math.sqrt(Math.max(0.0004, 0.29 ** 2 - (L / 2) ** 2)), pole = v3(s * 0.42, -0.9, -0.3), u = d.clone().normalize(); if (Math.abs(u.y) > 0.8) pole.set(s * 0.5, 0, -0.9); pole.addScaledVector(u, -pole.dot(u)).normalize();
      const E = S.clone().addScaledVector(d, 0.5).addScaledVector(pole, h), fd = W.clone().sub(E).normalize();
      this.arms[i].set([S.clone().add(v3(-s * 0.05, 0.0, 0)), S.clone().lerp(E, 0.55), E, E.clone().lerp(W, 0.5), W.clone().addScaledVector(fd, -0.045)], [0.080, 0.076, 0.070, 0.070, 0.084]);
      this.cuffs[i].set([E.clone().lerp(W, 0.6), W.clone().addScaledVector(fd, -0.04), W.clone().addScaledVector(fd, -0.012)], [0.05, 0.060, 0.043]);
      this.finger(i, (i ? p.rHand : p.lHand) ?? HAND.relaxed); const H = this.hands[i]; H.position.copy(W); H.scale.setScalar(HS); H.quaternion.setFromRotationMatrix(basis((i ? p.rDir : p.lDir) ?? fd, (i ? p.rPalm : p.lPalm) ?? v3(-s, 0, -0.25)));
    });
    if (this.fc) {const f = p.face ?? FACE; drawFace(this.fc[0], this.look.skin, this.look.beard ? '#e9dccb' : '#2a1420', f); drawBeard(this.fc[1], this.look.beard ?? '#2a1420', this.look.beardDark ?? '#8c7f92', f); this.fc[2].needsUpdate = this.fc[3].needsUpdate = true;}
  }
}
