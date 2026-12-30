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

const S = 1024, X = (x: number) => ((x + 0.17) / 0.34) * S, Y = (y: number) => (1 - (y + 0.22) / 0.38) * S, INK = '#3a1626';
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
type G = CanvasRenderingContext2D;
const line = (g: G, col: string, w: number, ...p: number[]) => {if (p.length < 6) return; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke();};
const merged = (f: Face): Face => ({...f, corner: clamp(f.corner + f.smile * 0.85, -1.1, 1.1), wide: f.wide + f.smile * 0.25 - f.mouth * 0.12, lidL: clamp(f.lidL + f.smile * 0.35, -0.5, 1), browIn: f.browIn + f.brow * 0.7, browOut: f.browOut + f.brow * 0.8, open: clamp(f.open + f.mouth * 0.55, 0, 1.1), blush: clamp(f.blush + 0.35)});

export type Paint = {skin: string; brow: string; lashes?: boolean; lip?: string; old?: number; bearded: boolean};
export function drawFace(g: G, p: Paint, f0: Face, time = 0) {
  const f = merged(f0), old = p.old ?? 0.3; g.globalAlpha = 1; g.clearRect(0, 0, S, S); g.fillStyle = p.skin; g.fillRect(0, 0, S, S); g.lineCap = g.lineJoin = 'round';
  const crease = (a: number) => `rgba(98,34,46,${clamp(a, 0, 0.85)})`;
  for (const s of [-1, 1]) {
    g.fillStyle = `rgba(214,82,54,${0.16 + 0.24 * f.blush})`; g.beginPath(); g.ellipse(X(s * 0.064), Y(-0.022) - Math.max(0, f.corner) * 10, 74, 44, s * 0.3, 0, 7); g.fill();
    g.fillStyle = 'rgba(120,46,58,.25)'; g.beginPath(); g.ellipse(X(s * 0.045), Y(0.026), 94, 54, 0, 0, 7); g.fill();
  }
  for (const s of [-1, 1]) {
    const cx = X(s * 0.046), cy = Y(0.018), w = 74, k = (v: number) => cx + s * v; // k<0 is the inner corner
    const o = 44 * Math.max(0.03, f.lidU * (1 - f.blink)) * (1 - Math.max(0, f.lidL) * 0.12), hi = o * (1.3 + f.lidTilt * 0.55), ho = o * (1.3 - f.lidTilt * 0.55), low = 27 * (1 - f.lidL * 0.85) * (1 - f.blink), ci = cy + 5 - f.lidTilt * 5, co = cy + 2 + f.lidTilt * 10;
    const bend = Math.max(0, f.lidL - 0.6) * 24 * (1 - f.blink); // laughing eyes arch upward
    const lid = new Path2D(); lid.moveTo(k(-w), ci); lid.bezierCurveTo(k(-w * 0.5), cy - hi - bend, k(w * 0.5), cy - ho - bend, k(w), co); lid.bezierCurveTo(k(w * 0.42), cy + low * 1.25 - bend * 1.2, k(-w * 0.42), cy + low * 1.25 - bend * 1.2, k(-w), ci);
    g.fillStyle = '#fff6e6'; g.fill(lid); g.save(); g.clip(lid);
    const ix = cx + f.gazeX * 26, iy = cy - 7 - f.gazeY * 16, pr = 16 * f.pupil, ir = 33 * (0.82 + 0.18 * f.pupil);
    g.fillStyle = '#6b3417'; g.beginPath(); g.arc(ix, iy, ir, 0, 7); g.fill(); g.fillStyle = '#a45a26'; g.beginPath(); g.arc(ix, iy + 8, ir * 0.64, 0, 7); g.fill(); g.fillStyle = '#1c0a12'; g.beginPath(); g.arc(ix, iy, pr, 0, 7); g.fill();
    g.fillStyle = 'rgba(88,40,80,.35)'; g.fillRect(cx - w, cy - 90, w * 2, 90 - o * 0.55); g.fillStyle = '#fff'; g.beginPath(); g.arc(ix - 10, iy - 10, 7.5, 0, 7); g.fill();
    if (f.tear > 0.05) {g.fillStyle = `rgba(196,236,250,${0.85 * clamp(f.tear * 2)})`; g.beginPath(); g.ellipse(cx, cy + low * 0.92 - bend, w * 0.9, 11, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ix + 13, iy + 9, 6, 0, 7); g.fill();}
    g.restore();
    // lids
    g.strokeStyle = INK; g.lineWidth = 11 + (p.lashes ? 4 : 0); g.beginPath(); g.moveTo(k(-w), ci); g.bezierCurveTo(k(-w * 0.5), cy - hi - bend, k(w * 0.5), cy - ho - bend, k(w + 9), co + 4); g.stroke(); if (p.lashes) line(g, INK, 8, k(w - 4), co - 2, k(w + 14), co - 6, k(w + 26), co - 20);
    line(g, INK, 4, k(w * 0.72), cy + low * 0.55 + 2 - bend * 0.8, cx, cy + low * 1.3 - bend * 1.2, k(-w * 0.72), cy + low * 0.55 + 2 - bend * 0.8);
    line(g, crease(0.45 + 0.3 * f.lidTilt), 5, k(-w * 0.8), cy - 26 - hi * 0.35, cx, cy - 34 - o * 0.95 - bend, k(w * 0.86), cy - 22 - ho * 0.35);
    line(g, crease(old * 0.7 + 0.25 * Math.abs(f.lidTilt) + f.tear * 0.3), 5, k(-w * 0.55), cy + 44, cx, cy + 60, k(w * 0.6), cy + 40);
    const feet = clamp(old * 0.8 + Math.max(0, f.lidL) * 0.7); for (const q of [-1, 0, 1]) line(g, crease(feet), 5, k(w + 22), cy + 4 + q * 12, k(w + 34), cy + 3 + q * 17, k(w + 40 + feet * 14), cy + 4 + q * 25);
    // brow: thick inner end, tapering tail
    const sk = s > 0 ? f.skew : -f.skew * 0.45, bi = cy - 88 - (f.browIn + sk * 0.55) * 27, bo = cy - 80 - (f.browOut + sk) * 27, xi = -60 - f.pinch * 16, arch = 34 - Math.abs(f.browIn - f.browOut) * 11 + Math.max(0, sk) * 14, mid = (bi + bo) / 2 - arch;
    g.fillStyle = p.brow; g.beginPath(); g.moveTo(k(xi), bi - 9); g.quadraticCurveTo(k(12), mid - 14, k(96), bo + 8); g.quadraticCurveTo(k(14), mid + 24, k(xi + 3), bi + 22); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 4.5; g.stroke();
    // furrow, nose wing, smile/frown fold
    if (f.pinch > 0.05) line(g, crease(f.pinch * 0.9), 7, X(s * 0.0085), bi + 2, X(s * 0.0065), bi + 28, X(s * 0.0125), bi + 52);
    const wing = f.clench * 8 + Math.max(0, -f.browIn) * 4; line(g, crease(0.7), 6, X(s * 0.032), Y(-0.026) - wing, X(s * 0.046), Y(-0.045) - wing, X(s * 0.026), Y(-0.05));
    const fold = clamp(0.3 + old * 0.4 + Math.abs(f.corner) * 0.4); line(g, crease(fold), 7, X(s * 0.044), Y(-0.03), X(s * (0.076 + Math.max(0, f.corner) * 0.012)), Y(-0.048), X(s * 0.08), Y(-0.09));
    if (f.tear > 0.05) for (const [dx, sp, off] of [[-26, 0.55, 0], [22, 0.42, 0.5]]) { // streak plus a rolling drop
      const x0 = k(dx), y0 = cy + low + 4 - bend, L = 215 * clamp(f.tear * 1.3 - off * 0.5); if (L < 6) continue; const x1 = k(dx + 12);
      line(g, 'rgba(70,110,150,.55)', 19, x0, y0, k(dx - 4), y0 + L * 0.5, x1, y0 + L); line(g, '#c9effb', 13, x0, y0, k(dx - 4), y0 + L * 0.5, x1, y0 + L); line(g, '#ffffff', 4, x0 - 3, y0 + 4, k(dx - 4) - 3, y0 + L * 0.5, x1 - 3, y0 + L * 0.9);
      const q = (time * sp + off) % 1, yy = y0 + L * q * q; g.fillStyle = '#dff6fd'; g.strokeStyle = 'rgba(70,110,150,.8)'; g.lineWidth = 4; g.beginPath(); g.ellipse(k(dx + 12 * q - 2), yy, 13, 18, 0, 0, 7); g.fill(); g.stroke();
    }
  }
  const lift = (f.browIn + f.browOut) / 2, fore = clamp(old * 0.5 + Math.max(0, lift, f.browIn * 0.8) * 0.75); // forehead lines bow with the brows
  for (const q of [0, 1, 2]) line(g, crease(fore * (1 - q * 0.2)), 6, X(-0.05 + q * 0.008), Y(0.086 + q * 0.0115) - f.browOut * 8, X(0), Y(0.092 + q * 0.0115) - f.browIn * 14, X(0.05 - q * 0.008), Y(0.086 + q * 0.0115) - f.browOut * 8);
  if (!p.bearded) drawMouth(g, f, p.lip ?? '#b5544a');
}

function drawMouth(g: G, f: Face, lip: string) {
  const w = 80 * (1 + f.wide * 0.55), cy = Y(-0.098), cor = f.corner, op = f.open, cx = X(0) + f.mskew * 16, yl = cy - cor * 24 + f.mskew * 12, yr = cy - cor * 24 - f.mskew * 12, top = cy + cor * 16 - op * 34, bot = cy + cor * 26 + op * 128 + 5;
  if (op < 0.06) {line(g, INK, 10, cx - w, yl, cx, cy + cor * 30, cx + w, yr); line(g, lip, 9, cx - w * 0.45, cy + cor * 12 + 20, cx, cy + cor * 14 + 28, cx + w * 0.45, cy + cor * 12 + 20); return;}
  const m = new Path2D(); m.moveTo(cx - w, yl); m.bezierCurveTo(cx - w * 0.55, top, cx + w * 0.55, top, cx + w, yr); m.bezierCurveTo(cx + w * 0.8, bot, cx - w * 0.8, bot, cx - w, yl); g.fillStyle = '#4a1220'; g.fill(m); g.save(); g.clip(m);
  const mt = (yl + yr) / 8 + top * 0.75, mb = (yl + yr) / 8 + bot * 0.75, h = mb - mt;
  if (f.clench > 0.4) {g.fillStyle = '#fff3df'; g.fillRect(cx - w, mt - 20, w * 2, h + 40); g.strokeStyle = '#7a4a4a'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - w, mt + h * 0.5); g.lineTo(cx + w, mt + h * 0.5); for (let i = -4; i <= 4; i++) {g.moveTo(cx + i * w * 0.23, mt - 20); g.lineTo(cx + i * w * 0.22, mb + 20);} g.stroke();}
  else {g.fillStyle = '#c4504a'; g.beginPath(); g.ellipse(cx, mb + 2, w * 0.62, Math.max(4, h * 0.36), 0, 0, 7); g.fill(); if (cor > -0.3 || op > 0.5) {g.fillStyle = '#fff3df'; g.beginPath(); g.ellipse(cx, mt - 4, w * 0.8, 8 + h * 0.2, 0, 0, 7); g.fill();}}
  g.restore(); g.strokeStyle = INK; g.lineWidth = 8; g.stroke(m); line(g, lip, 11, cx - w * 0.55, mb + 8, cx, mb + 18, cx + w * 0.55, mb + 8);
}
export function drawBeard(g: G, col: string, dark: string, f0: Face) {
  const f = merged(f0); g.globalAlpha = 1; g.fillStyle = col; g.fillRect(0, 0, S, S); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = dark;
  for (let i = 0; i < 60; i++) {const x = -0.12 + (i / 59) * 0.24, j = Math.sin(i * 12.9) * 0.5 + 0.5; g.lineWidth = 3 + j * 6; g.globalAlpha = 0.35 + j * 0.5; g.beginPath(); g.moveTo(X(x), Y(-0.075 - j * 0.05)); g.quadraticCurveTo(X(x * 0.95), Y(-0.15), X(x * 0.7), Y(-0.19 - j * 0.05)); g.stroke();}
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {g.globalAlpha = 0.6; g.lineWidth = 4; const x = 0.004 + i * 0.0075; g.beginPath(); g.moveTo(X(s * x), Y(-0.05 - i * 0.002)); g.quadraticCurveTo(X(s * (x + 0.006)), Y(-0.062 - i * 0.002), X(s * (x + 0.013)), Y(-0.074 - i * 0.002)); g.stroke();}
  g.globalAlpha = 1; drawMouth(g, f, '#b5544a');
}
/** how far the jaw drops and the moustache lifts, in head units */
export const jaw = (f0: Face) => {const f = merged(f0); return {drop: f.open * 0.026, lift: f.corner * 0.007};};
