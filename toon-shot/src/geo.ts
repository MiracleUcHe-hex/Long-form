// Geometry helpers: a batcher that paints per-vertex colour/kind/id, and an SDF mesher for organic shapes.
import * as THREE from 'three';

export const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
let idc = 0;
export const nextId = () => ((idc = (idc + 1) % 240), (idc + 5) / 256);

export const M = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));

export class Batch {
  p: number[] = []; n: number[] = []; l: number[] = []; ln: number[] = []; c: number[] = []; c2: number[] = []; t: number[] = []; u: number[] = []; i: number[] = [];
  add(g: THREE.BufferGeometry, m: THREE.Matrix4 | null, kind: number, col: string, col2 = col, id = nextId()) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, base = this.p.length / 3;
    const a = new THREE.Color(col), b = new THREE.Color(col2), v = new THREE.Vector3(), nm = m && new THREE.Matrix3().getNormalMatrix(m);
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k); this.l.push(v.x, v.y, v.z); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, k); this.ln.push(v.x, v.y, v.z); if (nm) v.applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(a.r, a.g, a.b); this.c2.push(b.r, b.g, b.b); this.t.push(kind, id); this.u.push(U ? U.getX(k) : 0, U ? U.getY(k) : 0);
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(g.index.getX(k) + base);
    else for (let k = 0; k < P.count; k++) this.i.push(k + base);
    return this;
  }
  mesh(mat: THREE.Material) {
    const g = new THREE.BufferGeometry(), f = (k: string, a: number[], s: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('aLoc', this.l, 3); f('aLN', this.ln, 3); f('aCol', this.c, 3); f('aCol2', this.c2, 3); f('aTag', this.t, 2); f('uv', this.u, 2);
    g.setIndex(this.i);
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    return m;
  }
}
export const single = (g: THREE.BufferGeometry, mat: THREE.Material, kind: number, col: string, col2 = col, id?: number) => new Batch().add(g, null, kind, col, col2, id).mesh(mat);

// ---- signed distance shapes ----
export type V = [number, number, number];
export type F = (x: number, y: number, z: number) => number;
export const ell = (c: V, r: V): F => (x, y, z) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]);
  return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};
export const cap = (a: V, b: V, r1: number, r2 = r1): F => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], h = Math.max(0, Math.min(1, (px * d[0] + py * d[1] + pz * d[2]) / L));
    return Math.hypot(px - d[0] * h, py - d[1] * h, pz - d[2] * h) - (r1 + (r2 - r1) * h);
  };
};
export const smin = (k: number, ...fs: F[]): F => (x, y, z) => {
  let a = fs[0](x, y, z);
  for (let i = 1; i < fs.length; i++) {const b = fs[i](x, y, z), h = Math.max(k - Math.abs(a - b), 0) / k; a = Math.min(a, b) - h * h * k * 0.25;}
  return a;
};

/** Naive surface nets. */
export function meshSDF(f: F, lo: V, hi: V, step: number) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / step) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[at(i, j, k)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
  const vi = new Int32Array(D.length).fill(-1), P: number[] = [], N: number[] = [], I: number[] = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let s = 0, x = 0, y = 0, z = 0; const v = (a: number, b: number, c: number) => D[at(i + a, j + b, k + c)];
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      let p = v(0, a, b), q = v(1, a, b); if (p < 0 !== q < 0) {s++; x += p / (p - q); y += a; z += b;}
      p = v(a, 0, b); q = v(a, 1, b); if (p < 0 !== q < 0) {s++; y += p / (p - q); x += a; z += b;}
      p = v(a, b, 0); q = v(a, b, 1); if (p < 0 !== q < 0) {s++; z += p / (p - q); x += a; y += b;}
    }
    if (!s) continue;
    const X = lo[0] + (i + x / s) * step, Y = lo[1] + (j + y / s) * step, Z = lo[2] + (k + z / s) * step, e = step * 0.6;
    const gx = f(X + e, Y, Z) - f(X - e, Y, Z), gy = f(X, Y + e, Z) - f(X, Y - e, Z), gz = f(X, Y, Z + e) - f(X, Y, Z - e), gl = Math.hypot(gx, gy, gz) || 1;
    vi[at(i, j, k)] = P.length / 3; P.push(X, Y, Z); N.push(gx / gl, gy / gl, gz / gl);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d);};
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = D[at(i, j, k)] < 0;
    if (a !== D[at(i + 1, j, k)] < 0) quad(vi[at(i, j - 1, k - 1)], vi[at(i, j, k - 1)], vi[at(i, j, k)], vi[at(i, j - 1, k)], !a);
    if (a !== D[at(i, j + 1, k)] < 0) quad(vi[at(i - 1, j, k - 1)], vi[at(i - 1, j, k)], vi[at(i, j, k)], vi[at(i, j, k - 1)], !a);
    if (a !== D[at(i, j, k + 1)] < 0) quad(vi[at(i - 1, j - 1, k)], vi[at(i, j - 1, k)], vi[at(i, j, k)], vi[at(i - 1, j, k)], !a);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
  return g;
}

/** Tube through a smooth curve with varying radius; writes into `mesh` each frame. */
export class Tube {
  mesh: THREE.Mesh; R = 30; S = 18;
  constructor(mat: THREE.Material, kind: number, col: string, col2 = col) {
    const g = new THREE.PlaneGeometry(1, 1, this.S, this.R); (g.attributes.uv.array as Float32Array).fill(0.1); this.mesh = single(g, mat, kind, col, col2);
  }
  /** ink id drifts away from the robe's along the sleeve, so no line is drawn where the arm leaves the shoulder */
  blend(id: number, from = 6) {const T = this.mesh.geometry.attributes.aTag as THREE.BufferAttribute; for (let i = 0; i < T.count; i++) T.setY(i, id - Math.min(1, Math.max(0, (Math.floor(i / (this.S + 1)) - from) / 12)) * 0.0058); T.needsUpdate = true;}
  set(pts: THREE.Vector3[], rad: number[]) {
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), P = this.mesh.geometry.attributes.position as THREE.BufferAttribute, N = this.mesh.geometry.attributes.normal as THREE.BufferAttribute, L = this.mesh.geometry.attributes.aLoc as THREE.BufferAttribute;
    const nrm = new THREE.Vector3(0, 0, 1), t = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3(), v = new THREE.Vector3(); let q = 0;
    for (let i = 0; i <= this.R; i++) {
      const s = i / this.R; c.getPoint(s, o); c.getTangent(s, t); b.crossVectors(t, nrm).normalize(); nrm.crossVectors(b, t).normalize();
      const x = s * (rad.length - 1), k = Math.min(rad.length - 2, Math.floor(x)), f = x - k, r = rad[k] + (rad[k + 1] - rad[k]) * f * f * (3 - 2 * f);
      for (let j = 0; j <= this.S; j++, q++) {
        const a = (j / this.S) * Math.PI * 2, rr = r * (1 + 0.05 * Math.sin(a * 3 + s * 7)); v.copy(b).multiplyScalar(Math.cos(a)).addScaledVector(nrm, Math.sin(a));
        N.setXYZ(q, v.x, v.y, v.z); P.setXYZ(q, o.x + v.x * rr, o.y + v.y * rr, o.z + v.z * rr); L.setXYZ(q, Math.cos(a) * r, s * 0.6 + 0.3, Math.sin(a) * r);
      }
    }
    P.needsUpdate = N.needsUpdate = L.needsUpdate = true;
  }
}
