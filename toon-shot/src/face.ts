// Expression system: every feature is a slider, emotions are presets, and presets can be blended.
export type Face = {
  gazeX: number; gazeY: number; blink: number;
  lidU: number; lidL: number; lidTilt: number; // upper lid opening (1 = normal), lower lid squeeze, slant (+ sad, - angry)
  browIn: number; browOut: number; pinch: number; skew: number; pupil: number;
  open: number; wide: number; corner: number; clench: number; mskew: number; // mouth
  tear: number; blush: number;
  smile: number; mouth: number; brow: number; // quick controls layered on top (talking, warmth, emphasis)
};
export const FACE: Face = {gazeX: 0, gazeY: 0, blink: 0, lidU: 1, lidL: 0, lidTilt: 0, browIn: 0, browOut: 0, pinch: 0, skew: 0, pupil: 1, open: 0, wide: 0, corner: 0, clench: 0, mskew: 0, tear: 0, blush: 0, smile: 0, mouth: 0, brow: 0};
const F = (p: Partial<Face>): Face => ({...FACE, ...p});
export const MOOD = {
  neutral: F({}),
  happy: F({corner: 0.95, wide: 0.35, open: 0.16, lidL: 0.5, lidU: 0.92, browIn: 0.25, browOut: 0.35, blush: 0.5}),
  laugh: F({corner: 1, wide: 0.55, open: 0.8, lidL: 1, lidU: 0.3, browIn: 0.6, browOut: 0.5, blush: 0.8}),
  sad: F({corner: -0.75, wide: -0.12, lidU: 0.74, lidTilt: 0.6, lidL: 0.1, browIn: 1.05, browOut: -0.55, pinch: 0.35, gazeY: -0.55}),
  cry: F({corner: -1, wide: 0.15, open: 0.28, lidU: 0.6, lidTilt: 0.7, lidL: 0.55, browIn: 1.2, browOut: -0.65, pinch: 0.7, tear: 1, blush: 0.6, gazeY: -0.2}),
  shock: F({lidU: 1.5, lidL: -0.35, browIn: 1.25, browOut: 1.15, open: 1, wide: -0.4, corner: -0.1, pupil: 0.62}),
  angry: F({browIn: -1.15, browOut: 0.45, pinch: 1, lidU: 0.86, lidTilt: -0.7, lidL: 0.4, corner: -0.6, open: 0.4, wide: 0.25, clench: 1, blush: 0.35}),
  worried: F({browIn: 0.95, browOut: -0.1, pinch: 0.55, lidU: 1.12, corner: -0.4, wide: -0.2, open: 0.12, mskew: 0.3, gazeX: -0.6}),
  suspicious: F({lidU: 0.56, lidL: 0.55, skew: 1, browIn: -0.4, pinch: 0.4, corner: -0.2, mskew: 0.8, wide: -0.1, gazeX: 0.85}),
} satisfies Record<string, Face>;
export const mixFace = (a: Face, b: Face, t: number) => Object.fromEntries((Object.keys(FACE) as (keyof Face)[]).map((k) => [k, a[k] + (b[k] - a[k]) * t])) as Face;

const S = 1024, X = (x: number) => ((x + 0.17) / 0.34) * S, Y = (y: number) => (1 - (y + 0.22) / 0.38) * S, INK = '#33131f';
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
type G = CanvasRenderingContext2D;
const merged = (f: Face): Face => ({...f, corner: clamp(f.corner + f.smile * 0.85, -1.1, 1.1), wide: f.wide + f.smile * 0.25 - f.mouth * 0.12, lidL: clamp(f.lidL + f.smile * 0.35, -0.5, 1), browIn: f.browIn + f.brow * 0.7, browOut: f.browOut + f.brow * 0.8, open: clamp(f.open + f.mouth * 0.55, 0, 1.1), blush: clamp(f.blush + 0.25)});
/** brush stroke through three points: thin at both ends, w at the middle */
const stroke = (g: G, col: string, w: number, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number) => {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = (-dy / L) * w, ny = (dx / L) * w;
  g.fillStyle = col; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx - nx, cy - ny, x1, y1); g.quadraticCurveTo(cx + nx, cy + ny, x0, y0); g.fill();
};
/** soft airbrushed patch */
const glow = (g: G, rgb: string, a: number, x: number, y: number, rx: number, ry: number, rot = 0) => {
  if (a <= 0.004) return; g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, ry / rx); const q = g.createRadialGradient(0, 0, 0, 0, 0, rx); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.45, `rgba(${rgb},${a * 0.62})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore();
};

export type Paint = {skin: string; brow: string; lashes?: boolean; lip?: string; eye?: number; old?: number; bearded: boolean};
export function drawFace(g: G, p: Paint, f0: Face, time = 0) {
  const f = merged(f0), old = p.old ?? 0.3, es = p.eye ?? 1; g.globalAlpha = 1; g.clearRect(0, 0, S, S); g.fillStyle = p.skin; g.fillRect(0, 0, S, S); g.lineCap = g.lineJoin = 'round';
  const crease = (a: number) => `rgba(92,32,40,${clamp(a, 0, 0.8)})`, SH = '104,34,58', WARM = '214,78,48', LT = '255,214,160';
  // painted form: everything here is airbrushed, never an edge
  glow(g, LT, 0.20, X(0), Y(0.095), 170, 80); glow(g, SH, 0.20, X(0), Y(0.150), 420, 90);
  glow(g, WARM, 0.22, X(0), Y(-0.036), 74, 56); glow(g, LT, 0.26, X(0.002), Y(0.0), 20, 90); glow(g, LT, 0.30, X(0.004), Y(-0.030), 24, 20);
  for (const s of [-1, 1]) {
    glow(g, SH, 0.34, X(s * 0.040), Y(0.030), 104, 60); glow(g, SH, 0.26, X(s * 0.024), Y(0.012), 34, 80, s * 0.15); glow(g, SH, 0.20 + old * 0.12, X(s * 0.045), Y(-0.010), 84, 26);
    glow(g, WARM, 0.16 + 0.22 * f.blush, X(s * 0.066), Y(-0.030) - Math.max(0, f.corner) * 10, 100, 66, s * 0.3); glow(g, LT, 0.20, X(s * 0.058), Y(-0.010) - Math.max(0, f.corner) * 10, 56, 24, s * -0.2);
    glow(g, SH, 0.22, X(s * 0.030), Y(-0.052), 40, 26); glow(g, SH, 0.20, X(s * 0.098), Y(-0.07), 60, 150);
  }
  if (!p.bearded) {glow(g, SH, 0.22, X(0), Y(-0.119), 70, 22); glow(g, SH, 0.16, X(0), Y(-0.062), 26, 26); glow(g, LT, 0.16, X(0), Y(-0.133), 50, 26);}
  for (const s of [-1, 1]) {
    const cx = X(s * 0.0435), cy = Y(0.013), w = 61 * es, k = (v: number) => cx + s * v; // k<0 is the inner corner
    const o = 31 * es * es * Math.max(0.02, f.lidU * (1 - f.blink)) * (1 - Math.max(0, f.lidL) * 0.12), hi = o * (1.22 + f.lidTilt * 0.5), ho = o * (1.38 - f.lidTilt * 0.5), low = 19 * es * (1 - f.lidL * 0.8) * (1 - f.blink), ci = cy + 7 - f.lidTilt * 5, co = cy - 3 + f.lidTilt * 10;
    const bend = Math.max(0, f.lidL - 0.6) * 24 * (1 - f.blink); // laughing eyes arch upward
    const lid = new Path2D(); lid.moveTo(k(-w), ci); lid.bezierCurveTo(k(-w * 0.55), cy - hi - bend, k(w * 0.4), cy - ho - bend, k(w), co); lid.bezierCurveTo(k(w * 0.5), cy + low * 1.3 - bend * 1.2, k(-w * 0.42), cy + low * 1.3 - bend * 1.2, k(-w), ci);
    // heavy lid above the eye
    const cr = 17 + 6 * f.lidU; g.fillStyle = `rgba(${SH},.16)`; g.beginPath(); g.moveTo(k(-w), ci); g.bezierCurveTo(k(-w * 0.55), cy - hi - bend - cr, k(w * 0.4), cy - ho - bend - cr, k(w + 6), co + 2); g.bezierCurveTo(k(w * 0.4), cy - ho - bend, k(-w * 0.55), cy - hi - bend, k(-w), ci); g.fill();
    g.fillStyle = '#f7eadb'; g.fill(lid); g.save(); g.clip(lid);
    const ix = cx + f.gazeX * 24, iy = cy - 4 - f.gazeY * 12, pr = 12.5 * es * f.pupil, ir = 25 * es * (0.84 + 0.16 * f.pupil);
    glow(g, SH, 0.35, k(-w), cy, 34, 34); glow(g, SH, 0.30, k(w), cy, 34, 34);
    g.fillStyle = '#4a2212'; g.beginPath(); g.arc(ix, iy, ir, 0, 7); g.fill(); glow(g, '186,104,46', 0.95, ix, iy + 8, 22, 18); g.fillStyle = '#170810'; g.beginPath(); g.arc(ix, iy, pr, 0, 7); g.fill();
    const top = Math.min(cy - o, iy - 8); const sh = g.createLinearGradient(0, top - 4, 0, top + 26); sh.addColorStop(0, 'rgba(60,20,50,.62)'); sh.addColorStop(1, 'rgba(60,20,50,0)'); g.fillStyle = sh; g.fillRect(cx - w, cy - 90, w * 2, 130);
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(ix - 8, iy - 7, 5.2, 0, 7); g.fill();
    if (f.tear > 0.05) {g.fillStyle = `rgba(206,238,250,${0.8 * clamp(f.tear * 2)})`; g.beginPath(); g.ellipse(cx, cy + low * 0.98 - bend, w * 0.86, 7, 0, 0, 7); g.fill();}
    g.restore();
    // lash line: a brush stroke, thickest over the outer half
    const lw = p.lashes ? 13 : 9.5; g.fillStyle = INK; g.beginPath(); g.moveTo(k(-w - 3), ci + 2); g.bezierCurveTo(k(-w * 0.55), cy - hi - bend - lw * 0.55, k(w * 0.4), cy - ho - bend - lw, k(w + (p.lashes ? 19 : 11)), co - (p.lashes ? 7 : 0)); g.bezierCurveTo(k(w * 0.55), cy - ho - bend + lw * 0.55, k(-w * 0.55), cy - hi - bend + lw * 0.35, k(-w - 3), ci + 2); g.fill();
    if (f.blink > 0.6 || f.lidU * (1 - f.blink) < 0.15) stroke(g, INK, 5, k(-w), ci, cx, cy + 10 - bend * 1.6, k(w + 4), co + 2);
    stroke(g, crease(0.65), 2.6, k(-w * 0.7), cy + low * 0.62 + 3 - bend * 0.8, cx, cy + low * 1.45 + 2 - bend * 1.2, k(w * 0.8), cy + low * 0.5 + 2 - bend * 0.8);
    stroke(g, crease(0.6 + 0.2 * f.lidTilt), 3.4, k(-w * 0.82), cy - 14 - hi * 0.5, cx, cy - 20 - o * 1.25 - bend - 14, k(w * 1.12), cy - 10 - ho * 0.42);
    stroke(g, crease(old * 0.75 + 0.2 * Math.abs(f.lidTilt) + f.tear * 0.3), 3.2, k(-w * 0.62), cy + 32, cx, cy + 49, k(w * 0.72), cy + 30);
    const feet = clamp(old * 0.7 + Math.max(0, f.lidL) * 0.6); for (const q of [-1, 0, 1]) stroke(g, crease(feet * 0.8), 2.4, k(w + 18), cy + 2 + q * 7, k(w + 28), cy + 1 + q * 12, k(w + 34 + feet * 14), cy + 2 + q * 19);
    // brow: one curved, tapering brush shape with a slightly ragged edge
    const sk = s > 0 ? f.skew : -f.skew * 0.45, bi = cy - 60 * (0.6 + 0.4 * es) - (f.browIn + sk * 0.55) * 24, bo = cy - 54 * (0.6 + 0.4 * es) - (f.browOut + sk) * 24, xi = -57 - f.pinch * 12, arch = 30 - Math.abs(f.browIn - f.browOut) * 8 + Math.max(0, sk) * 12, mid = (bi + bo) / 2 - arch, th = p.lashes ? 0.72 : es > 1 ? 0.85 : 1.42;
    g.fillStyle = p.brow; g.beginPath(); g.moveTo(k(xi), bi + 9 * th); g.bezierCurveTo(k(xi - 5), bi - 13 * th, k(xi + 26), bi - 21 * th - arch * 0.35, k(6), mid - 13 * th); g.bezierCurveTo(k(48), mid - 6 * th, k(76), bo - 7, k(100), bo + 13); g.bezierCurveTo(k(68), bo + 5, k(44), mid + 17 * th, k(4), mid + 15 * th); g.bezierCurveTo(k(xi + 34), bi + 10 * th - arch * 0.2, k(xi + 14), bi + 17 * th, k(xi), bi + 9 * th); g.fill();
    for (let i = 0; i < 6; i++) stroke(g, p.brow, 2.4, k(xi + 4 + i * 6), bi + 10 * th - i * 2.4, k(xi + 2 + i * 7), bi - 10 * th - i * 4, k(xi + 14 + i * 9), bi - 19 * th - i * 4.6);
    if (f.pinch > 0.05) stroke(g, crease(f.pinch * 0.85), 4, X(s * 0.0085), bi - 2, X(s * 0.0055), bi + 24, X(s * 0.0115), bi + 46);
    // nostril and wing, cheek fold
    const wing = f.clench * 8 + Math.max(0, -f.browIn) * 4, nw = p.lashes ? 0.78 : 1; g.fillStyle = 'rgba(62,16,28,.78)'; g.beginPath(); g.ellipse(X(s * 0.0115 * nw), Y(-0.0495) - wing * 0.5, 9.5 * nw, 4.2, s * -0.35, 0, 7); g.fill();
    stroke(g, crease(0.72), 3.6, X(s * 0.0285 * nw), Y(-0.027) - wing, X(s * 0.0425 * nw), Y(-0.043) - wing, X(s * 0.0255 * nw), Y(-0.0505) - wing * 0.4);
    const fold = clamp(Math.min(0.1, old * 0.4) + old * 0.42 + Math.abs(f.corner) * (es > 1 ? 0.14 : 0.3)); stroke(g, crease(fold), 4.2, X(s * 0.042), Y(-0.034), X(s * (0.070 + Math.max(0, f.corner) * 0.012)), Y(-0.050), X(s * 0.070), Y(-0.086)); glow(g, SH, fold * 0.22, X(s * 0.064), Y(-0.060), 34, 60, s * -0.3);
    if (old > 0.35) for (const q of [0, 1]) stroke(g, crease((old - 0.3) * 0.5), 2.2, X(s * (0.076 + q * 0.006)), Y(-0.022 - q * 0.007), X(s * (0.083 + q * 0.005)), Y(-0.027 - q * 0.007), X(s * (0.089 + q * 0.004)), Y(-0.034 - q * 0.007));
    if (f.tear > 0.05) for (const [dx, sp, off] of [[4, 0.5, s * 0.2 + 0.2]]) { // one clear wet trail each, with a rolling drop
      const x0 = k(dx), y0 = cy + low + 2 - bend, L = 150 * clamp(f.tear * 1.2 - 0.1); if (L < 8) continue; const x1 = k(dx + 12);
      g.lineWidth = 10; g.strokeStyle = 'rgba(232,240,240,.34)'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(k(dx - 3), y0 + L * 0.5, x1, y0 + L); g.stroke(); g.lineWidth = 2.2; g.strokeStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.moveTo(x0 - 2, y0 + 3); g.quadraticCurveTo(k(dx - 3) - 2, y0 + L * 0.5, x1 - 2, y0 + L * 0.92); g.stroke();
      const q = (time * sp + off) % 1, yy = y0 + 10 + L * q * q, qx = k(dx + 12 * q - 2); g.fillStyle = 'rgba(80,110,150,.55)'; g.beginPath(); g.ellipse(qx, yy + 1.5, 12, 17, 0, 0, 7); g.fill(); g.fillStyle = '#e4f6fd'; g.beginPath(); g.ellipse(qx, yy, 10, 15, 0, 0, 7); g.fill();
    }
  }
  const lift = (f.browIn + f.browOut) / 2, fore = clamp(old * 0.42 + Math.max(0, lift, f.browIn * 0.8) * 0.55); // forehead lines bow with the brows
  for (const q of [0, 1]) stroke(g, crease(fore * (0.8 - q * 0.25)), 3.2, X(-0.046 + q * 0.01), Y(0.081 + q * 0.012) - f.browOut * 8, X(0), Y(0.089 + q * 0.012) - f.browIn * 14, X(0.046 - q * 0.01), Y(0.081 + q * 0.012) - f.browOut * 8);
  if (!p.bearded) drawMouth(g, f, p.lip ?? '#a84f45', !!p.lashes);
}

function drawMouth(g: G, f: Face, lip: string, full = false) {
  const w = 62 * (1 + f.wide * 0.5), cy = Y(-0.094), cor = f.corner, op = f.open, cx = X(0) + f.mskew * 14, yl = cy - cor * 19 + f.mskew * 10, yr = cy - cor * 19 - f.mskew * 10, ul = (full ? 17 : 12) * (1 - op * 0.25), ll = (full ? 24 : 20) * (1 - op * 0.2), up = cy + cor * 9 - op * 22, dn = cy + cor * 16 + op * 92;
  const lipD = 'rgba(70,16,30,.35)';
  // lips are a soft painted shape around the opening
  g.fillStyle = lip; g.beginPath(); g.moveTo(cx - w, yl); g.bezierCurveTo(cx - w * 0.6, up - ul * 1.0, cx - w * 0.28, up - ul * 1.7, cx, up - ul * 0.95); g.bezierCurveTo(cx + w * 0.28, up - ul * 1.7, cx + w * 0.6, up - ul * 1.0, cx + w, yr); g.bezierCurveTo(cx + w * 0.62, dn + ll * 1.35, cx - w * 0.62, dn + ll * 1.35, cx - w, yl); g.fill(); g.save(); g.clip();
  g.fillStyle = lipD; g.beginPath(); g.moveTo(cx - w, yl); g.quadraticCurveTo(cx, up + 6, cx + w, yr); g.lineTo(cx + w, up - 60); g.lineTo(cx - w, up - 60); g.fill(); glow(g, '255,200,180', 0.55, cx, dn + ll * 0.62, w * 0.5, 8); g.restore();
  if (op < 0.06) {stroke(g, INK, 4.5, cx - w - 5, yl - 1, cx, up + cor * 7 + 5, cx + w + 5, yr - 1); return;}
  const m = new Path2D(); m.moveTo(cx - w * 0.94, yl); m.bezierCurveTo(cx - w * 0.5, up, cx + w * 0.5, up, cx + w * 0.94, yr); m.bezierCurveTo(cx + w * 0.66, dn, cx - w * 0.66, dn, cx - w * 0.94, yl); g.fillStyle = '#3d0d1a'; g.fill(m); g.save(); g.clip(m);
  const mt = (yl + yr) / 8 + up * 0.75, mb = (yl + yr) / 8 + dn * 0.75, h = mb - mt;
  if (f.clench > 0.4) {g.fillStyle = '#f6e8d6'; g.fillRect(cx - w, mt - 20, w * 2, h + 40); g.strokeStyle = 'rgba(110,60,60,.55)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx - w, mt + h * 0.5); g.lineTo(cx + w, mt + h * 0.5); for (let i = -3; i <= 3; i++) {g.moveTo(cx + i * w * 0.27, mt - 20); g.lineTo(cx + i * w * 0.26, mb + 20);} g.stroke();}
  else {glow(g, '200,84,78', 0.95, cx, mb + 4, w * 0.7, Math.max(5, h * 0.42)); if (cor > -0.3 || op > 0.5) {g.fillStyle = '#f6e8d6'; g.beginPath(); g.ellipse(cx, mt - 3, w * 0.74, 6 + h * 0.17, 0, 0, 7); g.fill();}}
  g.restore(); g.strokeStyle = INK; g.lineWidth = 4.5; g.stroke(m);
}
/** only the mouth: the beard itself is shaded on the model */
export function drawBeard(g: G, f0: Face, lip = '#a84f45') {g.globalAlpha = 1; g.clearRect(0, 0, S, S); g.lineCap = g.lineJoin = 'round'; drawMouth(g, merged(f0), lip);}
/** how far the jaw drops and the moustache lifts, in head units */
export const jaw = (f0: Face) => {const f = merged(f0); return {drop: f.open * 0.026, lift: f.corner * 0.007};};
