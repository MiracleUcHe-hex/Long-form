// Jointed hands, planted-foot walking, and a robe that wraps the moving legs.
import * as THREE from 'three';
import {cap, ell, F, smin, V} from './geo';

const ss = (a: number, b: number, x: number) => {const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t);};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- hands ----------
/** curl per finger 0 (straight) .. 1 (closed); spread fans the fingers; thumb 0 (out) .. 1 (folded over the palm) */
export type HandPose = {c: [number, number, number, number]; spread: number; thumb: number};
export const HAND = {
  open: {c: [0.05, 0.02, 0.05, 0.1], spread: 0.9, thumb: 0},
  relaxed: {c: [0.22, 0.3, 0.36, 0.42], spread: 0.25, thumb: 0.35},
  grip: {c: [0.8, 0.83, 0.85, 0.87], spread: 0, thumb: 0.85},
  fist: {c: [0.98, 1, 1, 1], spread: 0, thumb: 1},
  one: {c: [0.03, 1, 1, 1], spread: 0.1, thumb: 1},
  two: {c: [0.03, 0.03, 1, 1], spread: 0.8, thumb: 1},
  three: {c: [0.03, 0.02, 0.05, 1], spread: 0.8, thumb: 1},
  four: {c: [0.04, 0.02, 0.04, 0.06], spread: 0.7, thumb: 1},
  offer: {c: [0.12, 0.16, 0.22, 0.3], spread: 0.5, thumb: 0.05},
} satisfies Record<string, HandPose>;
export const mixHand = (a: HandPose, b: HandPose, t: number): HandPose => ({c: a.c.map((v, i) => mix(v, b.c[i], t)) as HandPose['c'], spread: mix(a.spread, b.spread, t), thumb: mix(a.thumb, b.thumb, t)});
/** centre of a rod held in the fist, in hand space (rod runs along x) */
export const GRIP = new THREE.Vector3(0, 0.088, 0.036);

const KN: V[] = [[-0.031, 0.092, 0], [-0.0102, 0.098, 0.001], [0.0105, 0.094, 0], [0.0295, 0.084, -0.002]];
const LEN = [[0.041, 0.026, 0.02], [0.046, 0.029, 0.021], [0.042, 0.027, 0.02], [0.033, 0.021, 0.018]];
const RAD = [0.0106, 0.0108, 0.0103, 0.0092];
/** Left hand: wrist at origin, fingers +y, palm +z, thumb -x. */
export function handShape(p: HandPose): {f: F; nails: {p: V; n: V}[]} {
  const nails: {p: V; n: V}[] = [], fingers: F[] = [];
  for (let i = 0; i < 4; i++) {
    const c = p.c[i], sp = (i - 1.45) * 0.13 * p.spread * (1 - c), r = RAD[i]; let a = 0.05 + c * 1.42, q = KN[i]; const segs: F[] = [];
    [0, c * 1.75 + 0.06, c * 1.05 + 0.05].forEach((da, k) => {
      a += da; const L = LEN[i][k], n: V = [q[0] + Math.sin(sp) * L * Math.cos(a), q[1] + Math.cos(a) * L * Math.cos(sp), q[2] + Math.sin(a) * L];
      segs.push(cap(q, n, r * (1 - k * 0.07), r * (0.95 - k * 0.09))); q = n;
    });
    nails.push({p: [q[0], q[1] + Math.sin(a) * r * 0.6 - Math.cos(a) * 0.002, q[2] - Math.cos(a) * r * 0.75], n: [0, Math.sin(a), -Math.cos(a)]});
    fingers.push(smin(0.004, ...segs));
  }
  const t = p.thumb, b: V = [-0.022, 0.024, 0.006], m: V = [mix(-0.052, -0.036, t), mix(0.054, 0.056, t), mix(0.014, 0.032, t)], k: V = [mix(-0.074, -0.022, t), mix(0.082, 0.082, t), mix(0.018, 0.05, t)], e: V = [mix(-0.082, -0.002, t), mix(0.106, 0.092, t), mix(0.019, 0.056, t)];
  const thumb = smin(0.006, cap(b, m, 0.0165, 0.0135), cap(m, k, 0.0133, 0.0115), cap(k, e, 0.0115, 0.0098));
  nails.push({p: [e[0] - mix(0.006, 0, t), e[1], e[2] + mix(-0.006, 0.009, t)], n: [mix(-0.6, 0, t), 0, mix(-0.8, 1, t)]});
  const palm = smin(0.02, ...KN.map((q, i) => cap([q[0] * 0.55, 0.008, 0], q, 0.0165, 0.0122 - (i === 3 ? 0.001 : 0))), ell([-0.022, 0.038, 0.009], [0.018, 0.032, 0.014]), ell([0.024, 0.036, 0.007], [0.014, 0.032, 0.013]), cap([0, -0.06, 0], [0, 0.005, 0], 0.0235, 0.024));
  return {nails, f: (x, y, z) => {
    const a = palm(x, y, z); let g = 1; for (const q of fingers) g = Math.min(g, q(x, y, z)); // fingers stay separate from each other
    let h = Math.max(0.011 - Math.abs(a - g), 0) / 0.011, d = Math.min(a, g) - h * h * 0.00275; const u = thumb(x, y, z); h = Math.max(0.012 - Math.abs(a - u), 0) / 0.012; d = Math.min(d, Math.min(a, u) - h * h * 0.003); return d;
  }};
}

// ---------- walking ----------
export type Foot = {z: number; lift: number; pitch: number};
export type Gait = {feet: [Foot, Foot]; bob: number; sway: number; roll: number; twist: number; amp: number};
export const STILL: Gait = {feet: [{z: 0.02, lift: 0, pitch: 0}, {z: -0.02, lift: 0, pitch: 0}], bob: 0, sway: 0, roll: 0, twist: 0, amp: 0};
/** Distance travelled at time t with soft start/stop. */
export const travel = (t: number, T: number, D: number, ramp = 0.35) => {
  t = Math.min(T, Math.max(0, t)); const v = D / (T - ramp); if (t < ramp) return (v * t * t) / (2 * ramp); if (t > T - ramp) return D - (v * (T - t) ** 2) / (2 * ramp); return v * (t - ramp / 2);
};
/** Feet are planted on fixed footprints (n * step), so they never slide. d: distance walked, N: total steps. */
export function gait(d: number, step: number, N: number): Gait {
  const D = N * step, clampP = (n: number) => Math.min(D, Math.max(0, n * step));
  const foot = (par: number): Foot => {
    let z = clampP(par === 0 ? 0 : -1), lift = 0, pitch = 0;
    for (let n = par === 0 ? 2 : 1; n <= N + 1; n += 2) {
      const a = Math.max(0, (n - 1.4) * step), b = Math.min(D, (n - 0.6) * step), from = clampP(n - 2), to = clampP(n), big = (to - from) / (2 * step);
      if (to <= from) continue;
      const pre = ss(a - 0.4 * step, a, d) * (d < a ? 1 : 0); if (pre > 0) pitch = 0.62 * pre * big; // heel peels off
      if (d >= b) {z = to; const land = (d - b) / (0.22 * step); if (land < 1 && b < D) pitch = -0.32 * (1 - land) * big; else pitch = 0; continue;}
      if (d > a) {const u = (d - a) / (b - a); z = mix(from, to, ss(0, 1, u) * 0.75 + u * 0.25); lift = (Math.sin(Math.PI * Math.pow(u, 0.8)) * 0.075) * big; pitch = (0.62 * (1 - ss(0, 0.6, u)) - 0.32 * ss(0.55, 1, u)) * big;}
      break;
    }
    return {z: z - d, lift, pitch};
  };
  const amp = ss(0, 0.8 * step, d) * (1 - ss(D - 0.8 * step, D, d)), ph = (d / step) * Math.PI;
  return {feet: [foot(0), foot(1)], amp, bob: 0.017 * (Math.cos(2 * ph) - 1) * amp, sway: 0.028 * Math.cos(ph) * amp, roll: 0.035 * Math.cos(ph) * amp, twist: 0.13 * Math.sin(ph) * amp};
}
export const ANKLE = 0.085, FX = 0.092;
/** ankle position after rolling over the ball (pitch>0) or heel (pitch<0) */
export function ankleOf(f: Foot): [number, number] {
  const pz = f.pitch > 0 ? 0.115 : -0.05, dz = -pz, dy = ANKLE, c = Math.cos(f.pitch), s = Math.sin(f.pitch); return [f.lift + dy * c - dz * s, f.z + pz + dz * c + dy * s];
}

// ---------- robe ----------
/** seated or crouched legs: hip height, knee height and reach, foot reach, how far the knees fall apart */
export type Sit = {h: number; ky: number; kz: number; az: number; sp?: number};
export const SIT = {stool: {h: 0.5, ky: 0.52, kz: 0.40, az: 0.40, sp: 0.05}, floor: {h: 0.19, ky: 0.42, kz: 0.40, az: 0.64, sp: 0.05}, crouch: {h: 0.44, ky: 0.50, kz: 0.36, az: 0.10, sp: 0.08}} satisfies Record<string, Sit>;
export type BodyState = {hem?: number; g: Gait; lean: number; twist: number; fat: number; sit?: Sit};
type P2 = [number, number, number]; // y, x, z
function leg(g: Gait, i: number): P2[] {
  const s = i ? -1 : 1, [ay, az] = ankleOf(g.feet[i]), hy = 0.9 + g.bob, hx = s * 0.075 + g.sway, ax = s * FX, dy = hy - ay, dz = az, L = Math.hypot(dy, dz), h = Math.sqrt(Math.max(0, 0.411 ** 2 - (Math.min(L, 0.82) / 2) ** 2));
  return [[hy, hx, 0], [(hy + ay) / 2 + (dz / L) * h, (hx + ax) / 2, dz / 2 + (dy / L) * h], [ay, ax, az]];
}
/** cloth follows a soft bow through the knee rather than a hard corner */
const onLeg = (l: P2[], y: number): [number, number] => {const [a, k, b] = l, t = Math.min(1.05, Math.max(0, (a[0] - y) / (a[0] - b[0]))), q = Math.sin(Math.PI * Math.min(1, t)); return [mix(a[1], b[1], t), mix(a[2], b[2], t) + (k[2] - b[2] / 2) * q * 0.8];};
/** returns the cloth surface plus the body centre line, used to keep painted seams in place */
function sitShape(st: BodyState, q: Sit, grow: number): {f: F; centre: (y: number) => [number, number]; belt: F} {
  const {fat} = st, cl = Math.cos(st.lean), sl = Math.sin(st.lean), sp = q.sp ?? 0, parts: F[] = [ell([0, q.h, -0.03], [0.21 * fat + grow, 0.16 + grow, 0.17 + grow]), cap([0, q.h, 0.02], [0, q.ky - 0.03, q.kz], 0.13 + grow, 0.10 + grow), cap([0, q.ky - 0.03, q.kz], [0, 0.2, q.az - 0.05], 0.10 + grow, 0.09 + grow)];
  for (const s of [-1, 1]) parts.push(cap([s * 0.08, q.h, 0], [s * (0.1 + sp), q.ky, q.kz], 0.15 * fat + grow, 0.112 + grow), cap([s * (0.1 + sp), q.ky, q.kz], [s * (FX + sp * 0.7), 0.13, q.az - 0.05], 0.112 + grow, 0.105 + grow));
  const skirt = smin(0.09, ...parts), hem = Math.min(0.1, q.h - 0.17), local = (x: number, y: number, z: number): V => {const ly = y - q.h, Y = 0.9 + ly * cl + z * sl, Z = -ly * sl + z * cl, c = Math.cos(st.twist), s = Math.sin(st.twist); return [x * c - Z * s, Y, x * s + Z * c];};
  return {belt: (x, y, z) => Math.abs(local(x, y, z)[1] - 0.97) - 0.045, centre: (y) => [0, y > q.h ? (y - q.h) * sl : mix(0, Math.max(q.kz, q.az) * 0.7, Math.min(1, (q.h - y) / Math.max(0.1, q.h)))],
    f: (x, y, z) => {
      const [X, Y, Z] = local(x, y, z), k = Math.min(1, Math.max(0, (1.42 - Y) / 1.34)), rx = fat * (0.160 + 0.012 * Math.sin(k * 3.1) + 0.115 * k * k) * (1 - 0.42 * ss(1.24, 1.42, Y)) + grow, rz = rx * (0.74 + 0.16 * k); let body = Math.max((Math.hypot(X / rx, Z / rz) - 1) * rz, Y - 1.425, 0.86 - Y);
      if (Y > 1.1) {const sh = smin(0.05, cap([Math.sign(X || 1) * 0.152 * fat, 1.318, 0], [Math.sign(X || 1) * 0.03, 1.392, -0.012], 0.071 + grow, 0.060 + grow))(X, Y, Z), h = Math.max(0.12 - Math.abs(body - sh), 0) / 0.12; body = Math.min(body, sh) - h * h * 0.03;}
      const s = skirt(x, y, z) - (grow ? 0 : 0.007 * Math.sin(x * 34 + z * 9)), h = Math.max(0.11 - Math.abs(body - s), 0) / 0.11; return Math.max(Math.min(body, s) - h * h * 0.0275, hem - y);
    }};
}
export function robeShape(st: BodyState, grow = 0): {f: F; centre: (y: number) => [number, number]; belt?: F} {
  if (st.sit) return sitShape(st, st.sit, grow);
  const hem = st.hem ?? 0.125;
  const {g, fat} = st, l0 = leg(g, 0), l1 = leg(g, 1), cl = Math.cos(st.lean), sl = Math.sin(st.lean), memo = new Map<number, number[]>();
  const row = (y: number) => {let r = memo.get(y); if (!r) {const a = onLeg(l0, y), b = onLeg(l1, y); r = [a[0], a[1], b[0], b[1]]; memo.set(y, r);} return r;};
  const centre = (y: number): [number, number] => {const w = ss(0.8, 1.1, y), r = row(y); return [mix((r[0] + r[2]) / 2, g.sway * 0.6, w), mix((r[1] + r[3]) / 2, Math.max(0, y - 0.9) * sl, w)];};
  const f: F = (x, y, z) => {
    const yb = y - g.bob, w = ss(0.8, 1.1, yb); let X = x, Y = yb, Z = z;
    if (w > 0) {const ly = yb - 0.9, y1 = 0.9 + ly * cl + z * sl, z1 = -ly * sl + z * cl; Y = mix(yb, y1, w); Z = mix(z, z1, w); X = x - g.sway * 0.6 * w - g.roll * ly * w; const t = st.twist * w, ct = Math.cos(t), sn = Math.sin(t), X2 = X * ct - Z * sn; Z = X * sn + Z * ct; X = X2;}
    const h = Math.min(1, Math.max(0, (0.98 - y) / 0.86)); let sk = 9, to = 9;
    if (w < 1) {
      const [ax, az, bx, bz] = row(y), ex = bx - ax, ez = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez + 1e-6)));
      const a = Math.atan2(x - (ax + bx) / 2, z - (az + bz) / 2), fold = (Math.sin(a * 7 + 1 + g.sway * 20) * 0.016 + Math.sin(a * 12 + 2) * 0.008) * h * h;
      sk = Math.hypot(x - ax - ex * t, z - az - ez * t) - (0.136 + 0.045 * h) * fat - grow - fold;
    }
    if (w > 0) {const k = Math.min(1, Math.max(0, (1.42 - Y) / 1.34)), rx = fat * (0.160 + 0.012 * Math.sin(k * 3.1) + 0.115 * k * k) * (1 - 0.42 * ss(1.24, 1.42, Y)) + grow, rz = rx * (0.74 + 0.16 * k); to = (Math.hypot(X / rx, Z / rz) - 1) * rz;}
    let body = Math.max(w <= 0 ? sk : w >= 1 ? to : mix(sk, to, w), Y - 1.425);
    if (Y > 1.1) {const sh = smin(0.05, cap([Math.sign(X || 1) * 0.152 * fat, 1.318, 0], [Math.sign(X || 1) * 0.03, 1.392, -0.012], 0.071 + grow, 0.060 + grow))(X, Y, Z), q = Math.max(0.12 - Math.abs(body - sh), 0) / 0.12; body = Math.min(body, sh) - q * q * 0.03;}
    return Math.max(body, hem + 0.010 * Math.sin(Math.atan2(x, z) * 5 + 1) - y);
  };
  return {f, centre};
}
/** foot and shin; origin on the ground below the ankle, toe +z */
export const shoeSDF: F = (x, y, z) => Math.max(smin(0.03, ell([0, 0.036, 0.040], [0.044, 0.038, 0.108]), ell([0, 0.034, 0.122], [0.038, 0.026, 0.050]), cap([0, 0.05, -0.004], [0, 0.20, -0.012], 0.035, 0.046), cap([0, 0.20, -0.012], [0, 0.36, 0], 0.046, 0.050))(x, y, z), 0.002 - y);
