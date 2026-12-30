// "The Last Pebble" (Parable Street). Shots 0-13 are staged: the opening, up to "Two pebbles." No captions.
import React from 'react';
import {AbsoluteFill, Audio, staticFile} from 'remotion';
import * as THREE from 'three';
import td from './pebble-voice.json';
import {gait, HAND, HandPose, mixHand, SIT, STILL, travel} from './body';
import {Face, FACE, mixFace, MOOD} from './face';
import {chalk, donkey, fish, jar, pebble, plate, slab, table, wedding} from './pebbleProps';
import {Look, Person, Pose, wristFor} from './people';
import {Draw, Toon} from './Shot';
import {shared, ToonPipeline, toonMaterial} from './toon';
import {birds, buildWorld, cat, props} from './world';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), cl = (x: number) => Math.min(1, Math.max(0, x));
const sm = (a: number, b: number, x: number) => {const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t);};
const io = (x: number) => {x = cl(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;};
const snap = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2);
const C = td.cuts, SHOTS = 14; export const pebbleDur = C[SHOTS];
const shotAt = (s: number) => Math.min(SHOTS - 1, C.filter((c) => s >= c).length - 1), ALL = td.lines.flatMap((l) => l.words as [string, number, number][]);
/** when a word is spoken, counted from the start of shot k */
const word = (k: number, w: string) => {const f = ALL.find((q) => q[1] >= C[k] - 0.12 && q[1] < C[k + 1] && q[0].startsWith(w)); if (!f) throw new Error(`no "${w}" in shot ${k}`); return f[1] - C[k];};
const T = {brother: word(0, 'brother'), seventy: word(1, '70'), number: word(3, 'number'), wrong: word(6, 'wronged'), drop: word(6, 'dropped') + 0.3, done: word(7, 'done'), bad: word(8, 'bad'), sang: word(12, 'sang'), nobody: word(12, 'nobody')};

type Cam = {p: THREE.Vector3; t: THREE.Vector3; f: number};
const cam_ = (a: number[], b: number[], f: number): Cam => ({p: v(a[0], a[1], a[2]), t: v(b[0], b[1], b[2]), f}), INS = [cam_([1.30, 2.34, 2.42], [1.18, 1.47, 1.42], 32), cam_([1.29, 2.30, 2.36], [1.18, 1.46, 1.42], 30)] as [Cam, Cam];
const CAMS: [Cam, Cam][] = [
  /* 0 one pebble away */ [cam_([1.45, 1.74, 4.1], [1.06, 1.50, 1.0], 37), cam_([1.30, 1.72, 3.35], [1.05, 1.57, 1.0], 35)],
  /* 1 he had heard    */ [cam_([-1.75, 1.85, 5.6], [-3.25, 1.35, -0.2], 38), cam_([-2.25, 1.65, 4.5], [-3.1, 1.40, -0.2], 35)],
  /* 2 mercy           */ [cam_([-3.3, 1.5, 3.1], [-4.85, 1.45, 0.1], 34), cam_([-3.5, 1.5, 2.75], [-4.88, 1.47, 0.1], 33)],
  /* 3 a number        */ [cam_([-3.0, 1.55, 2.5], [-2.5, 1.52, -0.1], 33), cam_([-2.9, 1.58, 1.85], [-2.5, 1.56, -0.1], 31)],
  /* 4 the sum         */ [cam_([1.0, 1.55, 5.3], [1.2, 1.72, 1.0], 38), cam_([1.05, 1.55, 4.9], [1.2, 1.76, 1.0], 38)],
  /* 5 a clay jar      */ [cam_([2.35, 1.55, 3.5], [2.1, 1.36, 1.0], 36), cam_([2.3, 1.52, 3.1], [2.1, 1.40, 1.0], 35)],
  /* 6 every time      */ [cam_([0.95, 1.65, 4.6], [0.85, 1.38, 1.0], 38), cam_([1.38, 1.98, 2.95], [1.18, 1.40, 1.35], 34)],
  /* 7 done            */ [cam_([1.05, 1.5, 5.2], [1.2, 1.72, 1.0], 38), cam_([1.1, 1.52, 4.6], [1.2, 1.76, 1.0], 37)],
  /* 8 the donkey      */ [cam_([0.5, 1.45, 5.5], [0.62, 1.12, 0.6], 37), cam_([0.50, 1.42, 4.0], [0.82, 1.30, 0.7], 33)],
  /* 9 pebble          */ INS,
  /* 10 the fish       */ [cam_([9.2, 1.5, 4.5], [8.95, 1.15, 0.4], 37), cam_([9.12, 1.42, 3.8], [8.93, 1.18, 0.4], 35)],
  /* 11 pebble         */ INS,
  /* 12 the wedding    */ [cam_([0.62, 1.55, 6.5], [0.30, 1.55, 0.4], 39), cam_([0.5, 1.5, 5.5], [0.29, 1.50, 0.6], 38)],
  /* 13 two pebbles    */ INS,
];
const WHIP = 0.16, WHIPS = [5, 8, 10, 12];
function camAt(s: number, k: number): Cam {
  const [a, b] = CAMS[k], t = s - C[k], L = C[k + 1] - C[k], u = t / L, e = k === 6 ? io((t - T.drop + 0.95) / 0.8) : k === 8 ? io((t - T.bad + 0.45) / 0.6) : k === 1 ? io((t - T.seventy + 1.2) / 2.2) : 0.6 * cl(u) + 0.4 * io(u), c: Cam = {p: a.p.clone().lerp(b.p, e), t: a.t.clone().lerp(b.t, e), f: a.f + (b.f - a.f) * e};
  let yaw = 0; if (WHIPS.includes(k + 1)) yaw -= 1.2 * cl((t - (L - WHIP)) / WHIP) ** 3; if (WHIPS.includes(k)) yaw += 1.2 * cl(1 - t / WHIP) ** 3;
  c.t.sub(c.p).applyAxisAngle(v(0, 1, 0), yaw).add(c.p); return c;
}
export const MICAH: Look = {robe: '#e0a63c', tunic: '#fbe9c4', sash: '#2f7f7a', skin: '#b87446', palm: '#dda274', beard: '#2b1712', hair: '#2b1712', band: '#2f8f8a', vneck: true, open: false, detail: 2, old: 0.3, skull: 'lean', len: 0.35, fat: 0.94};
export const TOBIAS: Look = {robe: '#3f73a8', tunic: '#fbe9c4', sash: '#c8402f', skin: '#b87446', palm: '#dda274', beard: '#5a2f1c', turban: '#c8402f', turban2: '#f3d9a8', detail: 2, old: 0.25, skull: 'heavy', len: 1.1, fat: 1.2, size: 1.04};
const PIN = v(-0.027, 0.106, 0.074); // where a pebble sits between finger and thumb
const PINCH: HandPose = {c: [0.60, 0.68, 0.45, 0.35], spread: 0.15, thumb: 0.8}, dn = v(0, -1, 0), REST = {lh: v(0.24, 0.84, 0.1), rh: v(-0.24, 0.84, 0.1)};

function make(canvas: HTMLCanvasElement, w: number, h: number, ss: number): Draw {
  const pipe = new ToonPipeline(canvas, w, h, ss), scene = new THREE.Scene(), mat = toonMaterial(), cam = new THREE.PerspectiveCamera(40, w / h, 0.1, 200);
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.018; scene.add(sun, sun.target, buildWorld(mat, true));
  const micah = new Person(mat, MICAH), tobias = new Person(mat, TOBIAS), elder = new Person(mat, {robe: '#f3ead8', tunic: '#5f8fc8', sash: '#e0b050', skin: '#b87a50', palm: '#dda274', beard: '#f3ebe0', turban: '#fdf6e6', turban2: '#c98f4a', detail: 2, old: 1, skull: 'man', len: 2});
  const bride = new Person(mat, {robe: '#f6e2d2', tunic: '#fbeed2', sash: '#e8628a', skin: '#c48655', palm: '#dda274', hood: '#fffaf0', open: false, lashes: true, old: 0.02, fat: 0.88, detail: 2, size: 0.95});
  const asa = new Person(mat, {robe: '#6f9f4a', tunic: '#f6e7c8', sash: '#8a5a3c', skin: '#a96b42', palm: '#d9a274', hair: '#2a1712', size: 0.64, big: 1.28, open: false, old: 0, fat: 0.95, detail: 2}), girl = new Person(mat, {robe: '#d9775a', tunic: '#f6e7c8', sash: '#c98f4a', skin: '#c4885a', palm: '#d9a274', hair: '#5a3420', lashes: true, skull: 'child', size: 0.58, big: 1.28, open: false, old: 0, fat: 0.95, detail: 2});
  const F: Look[] = [
    {robe: '#7a5a9a', tunic: '#f6e7c8', sash: '#e0a63c', skin: '#c08455', palm: '#e0ab80', hood: '#f1dcc0', open: false, lashes: true, old: 0.1, fat: 0.92, size: 0.96}, {robe: '#4f8f6a', tunic: '#f6e7c8', sash: '#c8402f', skin: '#8a4f34', palm: '#c08a68', beard: '#1f141c', turban: '#e8c25a', turban2: '#8a5a3c', skull: 'heavy', fat: 1.12, old: 0.4},
    {robe: '#c8607a', tunic: '#f3d9a8', sash: '#5f7fb8', skin: '#a5653f', palm: '#cf9468', hood: '#7fa8a0', open: false, lashes: true, old: 0.35, fat: 1.02, size: 0.94}, {robe: '#8a5a3c', tunic: '#f3d9a8', sash: '#e0a63c', skin: '#d09a6c', palm: '#eabf96', beard: '#8a6a50', hair: '#8a6a50', band: '#f1e4cb', skull: 'man', len: 0.6, old: 0.2, size: 1.02}];
  const folk = F.map((l) => new Person(mat, {...l, detail: 2})), all = [micah, tobias, elder, bride, asa, girl, ...folk];
  const kit = props(mat), kitty = cat(mat), dk = donkey(mat), jr = jar(mat), pb = [pebble(mat, 7, 0.027), pebble(mat, 4, 0.027)], fs = fish(mat), sum = chalk(mat), wall = slab(mat), arch = wedding(mat), tb = table(mat), pl = plate(mat), bd = birds(mat);
  const loose = [kit.wall, kit.stool, kit.door, kitty.g, dk.g, jr.g, ...pb, fs.g, sum.g, wall, arch, tb, pl]; scene.add(...loose, bd, ...all.map((p) => p.g));
  const setCam = (c: Cam) => {cam.position.copy(c.p); cam.fov = c.f; cam.lookAt(c.t); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);};
  const put = (p: Person, x: number, y: number, z: number, ry: number, q: Pose) => {p.g.visible = true; p.g.position.set(x, y + 0.012, z); p.g.rotation.y = ry; p.pose(q); p.g.updateMatrixWorld(true);};
  const at = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {o.visible = true; o.position.set(x, y, z); o.rotation.set(0, ry, 0);};
  const blink = (s: number, ...b: number[]) => Math.max(0, ...b.map((x) => 1 - Math.abs(s - x) / 0.08)), J = v(1.2, 1.095, 1.47); // where the jar stands on the wall
  /** a pebble leaves the hand at t0 and lands on the heap; returns 1 once it is down */
  const drop = (m: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3, q: number) => {const d = from.y - to.y, y = from.y - 4.9 * Math.max(0, q) ** 2, land = Math.sqrt(Math.max(0.0001, d / 4.9)); m.visible = q < land + 0.02 || q > -9; m.position.set(from.x + (to.x - from.x) * cl(q / land), Math.max(to.y, y) + (q > land ? 0.035 * Math.max(0, Math.sin(Math.min(1, (q - land) / 0.13) * Math.PI)) : 0), from.z + (to.z - from.z) * cl(q / land)); m.rotation.set(Math.min(q, land + 0.1) * 9, 0.4, 0);};

  return (s, fps) => {
    const k = shotAt(s), t = s - C[k]; shared.uTime.value = s; shared.uNight.value = 0; shared.uFlour.value.set(0, 0, 0, 0); shared.uPale.value = 0;
    const talk = (() => {const q = ALL.find((x) => s >= x[1] && s < x[2]); return q ? 0.35 + 0.65 * Math.abs(Math.sin((s - q[1]) * 15)) : 0;})();
    const L = (k === 5 ? v(-0.55, 0.42, 0.95) : k === 10 ? v(-0.45, 0.6, 0.75) : k === 12 ? v(-0.65, 0.5, 0.75) : k === 4 || k === 7 ? v(-0.55, 0.62, 0.75) : v(-0.5, 0.75, 0.6)).normalize(); shared.uSun.value.copy(L); shared.uMoon.value.set(0.02, 0.4);
    sun.target.position.set(k === 10 ? 8 : 0, 0, -1); sun.position.copy(sun.target.position).addScaledVector(L, 45); Object.assign(sun.shadow.camera, {left: -11, right: 11, top: 11, bottom: -11, near: k === 5 ? 39 : 1, far: 100}); sun.shadow.camera.updateProjectionMatrix();
    all.forEach((p) => (p.g.visible = false)); loose.forEach((o) => (o.visible = false));

    if (k === 0) { // the last pebble, held over a full jar; behind him his brother waves, suspecting nothing
      at(kit.wall, 1.18, 0, 1.45); at(jr.g, J.x + 0.16, J.y, J.z - 0.06, 0.3); jr.fill(1.35); const see = sm(T.brother - 0.75, T.brother - 0.35, t), up = snap((t - 0.1) / 0.4);
      const x = 0.82, ry = 0.25; put(micah, x, 0, 0.92, ry, {lh: REST.lh.clone().lerp(v(0.37, 1.60 + 0.012 * Math.sin(t * 2.3), 0.30), up), lDir: v(-0.12, 1, 0.12), lPalm: v(-0.45, 0.05, 1), lHand: PINCH, rh: v(-0.13, 1.08, 0.27), rDir: v(0.9, 0.25, 0.1), rPalm: v(0, 0, -1), rHand: HAND.fist, lean: 0.05, head: [-0.02, 0.32 - 0.62 * see, 0.06 - 0.1 * see], face: {...mixFace({...MOOD.happy, open: 0, corner: 0.7, lidU: 0.62, browOut: 0.9, skew: 0.5}, {...MOOD.suspicious, corner: 0.35}, see), gazeX: 0.7 - 1.7 * see, gazeY: 0.12, blink: blink(t, 0.7, T.brother - 0.6)}});
      at(pb[0], 0, 0, 0); pb[0].position.copy(micah.hands[0].localToWorld(PIN));
      const wv = Math.sin(t * 9); put(tobias, 0.70, 0, -3.3, 0.05, {lh: REST.lh, rh: v(-0.17 + 0.06 * wv, 1.87, 0.10), rDir: v(0.35 * wv, 1, 0.05), rPalm: v(0, 0, 1), rHand: HAND.open, lean: 0.02, head: [-0.04, 0.12, 0.09 * Math.sin(t * 4.5)], face: {...MOOD.laugh, open: 0.5}});
    } else if (k === 1 || k === 2 || k === 3) { // on a doorstep an old man passes on what Jesus said
      const beat = Math.sin(t * 4.1), n = k === 1 ? sm(T.seventy - 0.25, T.seventy + 0.1, t) : 1, ez = -0.55;
      put(elder, -3.75, 0.12, ez, 0.22, {lh: v(0.27, 1.16 + 0.03 * beat, 0.32).lerp(v(0.36, 1.32 + 0.03 * beat, 0.30), n), rh: v(-0.27, 1.14 - 0.03 * beat, 0.32).lerp(v(-0.36, 1.32 - 0.02 * beat, 0.30), n), lDir: v(0.35, 0.5, 0.9), rDir: v(-0.35, 0.5, 0.9), lPalm: v(-0.2, 1, 0.1), rPalm: v(0.2, 1, 0.1), lHand: HAND.offer, rHand: HAND.offer, lean: 0.04, head: [0.03, 0.18 * Math.sin(t * 1.4), 0.04], face: {...MOOD.happy, open: k === 1 ? 0.1 + 0.4 * talk : 0.1, blink: blink(t, 1.1, 3.4)}});
      const heart = k === 2 ? snap((t - 0.15) / 0.35) : 0, soft: Face = {...MOOD.happy, open: 0, browIn: 0.95, lidU: 0.72, tear: 0};
      [[0, -4.72, 0.15, 0.75], [1, -5.42, 0.62, 0.95], [2, -1.92, 0.05, -0.95], [3, -1.55, -0.55, -1.0]].forEach(([i, x, z, ry]) => {const d = i * 0.07; put(folk[i], x, 0, z, ry, {lh: REST.lh, rh: REST.rh.clone().lerp(v(-0.02, 1.20, 0.265), cl(heart - d)), rDir: v(0, -1, 0.1).lerp(v(0.85, 0.42, 0.05), cl(heart)), rPalm: v(1, 0, 0).lerp(v(0, 0, -1), cl(heart)), rHand: HAND.offer, head: [0.02 - 0.08 * heart, (i < 2 ? 0.35 : -0.3) * (1 - heart * 0.5), (i % 2 ? 0.14 : -0.12) * heart], face: {...mixFace({...FACE, open: 0.1, browIn: 0.4, browOut: 0.4}, soft, k > 1 ? sm(0, 0.35, t) : 0), blink: blink(t, 0.5 + i * 0.4, 2.6 + i * 0.3)}});});
      [[asa, -4.1, 0.95, 2.9], [girl, -3.45, 1.1, 3.35]].forEach(([p, x, z, ry]: any, i) => put(p, x, 0, z, ry, {sit: SIT.floor, lh: v(0.2, 0.86, 0.3), rh: v(-0.2, 0.86, 0.3), lPalm: dn, rPalm: dn, lDir: v(-0.2, -0.3, 1), rDir: v(0.2, -0.3, 1), head: [-0.32, 0.1 * Math.sin(t * 1.7 + i * 2), 0.06], face: MOOD.happy}));
      const u = k === 3 ? sm(0.05, 0.3, t) : 0, c = k === 3 ? Math.max(0, t - 0.25) * 5.5 : 0, cnt = [HAND.one, HAND.two, HAND.three, HAND.four, HAND.open], ci = Math.floor(c) % 5, eureka = k === 3 ? snap((t - T.number) / 0.25) : 0;
      put(micah, -2.5, 0, -0.1, k === 3 ? -0.42 : -1.0, {lh: v(0.13, 1.10, 0.27).lerp(v(0.10, 1.36, 0.36), u), rh: v(-0.12, 1.06, 0.28).lerp(v(-0.16, 1.40, 0.34), u), lDir: v(-0.9, 0.2, 0.1).lerp(v(-0.75, 0.75, 0.1), u), rDir: v(0.9, 0.1, 0.1).lerp(v(-0.05, 1, 0.1), u), lPalm: v(0, 0, -1), rPalm: v(0, 0, -1).lerp(v(0.35, 0, -1), u), lHand: mixHand(HAND.relaxed, HAND.one, u), rHand: u ? cnt[ci] : HAND.relaxed, lean: 0.03, head: [0.02 - 0.06 * eureka, k === 3 ? -0.1 : -0.35 + 0.08 * Math.sin(t * 1.3), 0.08 * u], face: k === 3 ? {...mixFace({...MOOD.suspicious, open: 0.12, corner: 0}, {...MOOD.happy, lidU: 1.35, lidL: 0, browIn: 0.8, browOut: 1, open: 0.35, pupil: 0.8}, eureka), gazeX: -0.2, gazeY: -0.35 + 0.4 * eureka} : {...FACE, browIn: n * 0.5, browOut: 0.3 + n * 0.5, open: 0.12 * n, blink: blink(t, 1.6, 3.1)}});
    } else if (k === 4 || k === 7) { // the sum on the wall
      at(wall, 1.2, 0, 0.8); const u = k === 4 ? 0.52 + 0.48 * cl((t + 0.05) / 0.85) : 1; at(sum.g, 0.56, 2.10, 0.965); sum.g.scale.setScalar(0.66); const tip = sum.draw(u).multiplyScalar(0.66);
      if (k === 4) {const X = 1.36, q: Pose = {rh: REST.rh, lh: REST.lh, lean: 0.02}; put(micah, X, 0, 1.36, Math.PI - 0.35, q); const loc = micah.up.worldToLocal(v(tip.x + 0.56, tip.y + 2.10, 1.02));
        put(micah, X, 0.02, 1.36, Math.PI - 0.35, {rh: REST.rh, lh: loc.clone().add(v(0.02, -0.10, -0.05)), lDir: v(0, 0.8, 0.6), lPalm: v(0, -0.6, 0.8), lHand: HAND.grip, twist: 0.12, lean: -0.02, head: [-0.30, 0.38, 0.05 * Math.sin(t * 9)], face: MOOD.happy});}
      else {
        const d = T.done, w1 = sm(0.15, 0.4, t), r = Math.sin(t * 13) * 0.055 * (1 - sm(d - 0.55, d - 0.4, t)), cut = snap((t - d + 0.05) / 0.25), a = v(0.05, 1.18 + r, 0.33), b = v(-0.05, 1.18 - r, 0.35), go = sm(d - 0.45, d - 0.1, t); // dusts his hands, then: finished
        put(micah, 1.2, 0, 1.75, -0.05, {lh: REST.lh.clone().lerp(a, w1).lerp(v(0.05, 1.22, 0.36), go).lerp(v(0.40, 1.14, 0.26), cut), rh: REST.rh.clone().lerp(b, w1).lerp(v(-0.05, 1.18, 0.38), go).lerp(v(-0.40, 1.12, 0.26), cut), lDir: v(-0.35, 0.5, 0.8).lerp(v(0.3, 0.02, 1), go), rDir: v(0.35, 0.5, 0.8).lerp(v(-0.3, 0.02, 1), go), lPalm: v(-1, 0, 0).lerp(dn, go), rPalm: v(1, 0, 0).lerp(dn, go), lHand: HAND.offer, rHand: HAND.offer, lean: -0.03, head: [-0.07 - 0.05 * cut, 0.08, -0.07 * cut], face: {...MOOD.happy, open: 0, corner: 0.85, lidU: 0.5, browOut: 0.95, blink: Math.max(blink(t, 0.6), 0.9 * sm(d + 0.1, d + 0.2, t) * (1 - sm(d + 0.42, d + 0.52, t)))}});
      }
    } else if (k === 5) { // straight from the market
      const u = snap((t - 0.05) / 0.35), y = 0.98 + 0.11 * u + 0.01 * Math.sin(t * 6); put(micah, 2.1, 0, 1.0, 0.1, {lh: v(0.205, y + 0.05, 0.34), rh: v(-0.205, y + 0.05, 0.34), lDir: v(-0.12, 0.25, 1), rDir: v(0.12, 0.25, 1), lPalm: v(-1, 0.1, 0), rPalm: v(1, 0.1, 0), lHand: HAND.offer, rHand: HAND.offer, lean: -0.05, head: [0.02, 0.05, 0.09 * Math.sin(t * 5)], face: {...MOOD.happy, open: 0.3}});
      jr.fill(0); at(jr.g, 0, 0, 0); jr.g.position.copy(micah.up.localToWorld(v(0, y - 0.13, 0.42))); jr.g.rotation.set(0.12, 0.2, 0.06 * Math.sin(t * 7));
      put(folk[1], 3.55, 0, -0.75, -0.35, {lh: v(0.13, 1.1, 0.3), rh: v(-0.13, 1.1, 0.3), lDir: v(-0.8, 0.3, 0.3), rDir: v(0.8, 0.3, 0.3), lHand: HAND.offer, rHand: HAND.offer, head: [0, -0.3, 0.05], face: MOOD.happy});
    } else if (k === 6) { // a hearty slap on the back, then one pebble
      at(kit.wall, 1.18, 0, 1.45); at(jr.g, J.x, J.y, J.z, 0.3); const hit = T.wrong + 0.02, wind = sm(hit - 0.55, hit - 0.15, t), sl = snap((t - hit + 0.09) / 0.1), jolt = Math.exp(-Math.max(0, t - hit) * 5) * (t > hit ? 1 : 0), N = 5, st = 0.36, inn = travel(t + 0.35, hit + 0.15, N * st, 0.25), G = gait(inn, st, N), leave = sm(hit + 0.5, hit + 0.9, t);
      const land = T.drop, rel = land - 0.24, grab = sm(rel - 0.85, rel - 0.35, t), away = sm(rel + 0.3, rel + 0.55, t), fed = t > land;
      jr.fill(fed ? 0.036 : 0.0345); const jl = v(J.x, J.y + 0.60, J.z);
      const M0 = {x: 0.93, z: 0.93, ry: 0.15}, base: Pose = {lh: REST.lh, rh: REST.rh}; put(micah, M0.x, 0, M0.z, M0.ry, base); const over = micah.up.worldToLocal(jl.clone()), dir = v(0.05, -0.75, 0.65), palm = v(0, -0.65, -0.75), wr = wristFor(over, dir, palm);
      const ang: Face = {...MOOD.angry, open: 0, clench: 0, lidU: 0.55, corner: -0.35}, sour: Face = {...MOOD.suspicious, gazeX: 0.5, gazeY: -0.7, corner: 0.1};
      put(micah, M0.x + 0.02 * jolt, 0, M0.z + 0.05 * jolt, M0.ry, {lh: v(0.18, 1.0, 0.24).lerp(wr, grab).lerp(v(0.24, 1.18, 0.30), away), lDir: v(-0.3, 0, 1).lerp(dir, grab), lPalm: dn.clone().lerp(palm, grab), lHand: t > rel ? mixHand(PINCH, HAND.open, sm(rel, rel + 0.08, t)) : PINCH, rh: v(-0.16, 1.13, 0.28), rDir: v(0.4, 0, 1), rPalm: dn, rHand: HAND.offer, lean: 0.03 + 0.22 * jolt, head: [0.02 + 0.3 * jolt + 0.2 * grab, 0.0 - 0.45 * sm(hit + 0.15, hit + 0.4, t) * (1 - grab) + 0.12 * grab, 0], face: {...mixFace(mixFace({...FACE, smile: 0.3}, MOOD.shock, cl(jolt * 1.6)), mixFace(ang, sour, grab), sm(hit + 0.2, hit + 0.42, t)), blink: Math.max(blink(t, 0.6), cl(jolt * 2 - 1))}});
      const tx = -1.55 + 0.72 * inn - 1.7 * leave; put(tobias, 0.27 - (N * st - inn) * 0.95 - 2.2 * leave, 0, 0.88, 1.35 - 2.7 * sm(hit + 0.42, hit + 0.6, t), {gait: inn < N * st ? G : leave > 0 && leave < 1 ? gait(leave * 2.2, 0.36, 6) : STILL, lh: v(0.26, 1.05, 0.2).lerp(v(0.2, 1.68, 0.02), wind).lerp(v(0.12, 1.32, 0.44), sl).lerp(REST.lh, leave), lDir: v(0, -1, 0.2).lerp(v(0, 1, 0.2), wind).lerp(v(0, 0.25, 1), sl), lPalm: v(-1, 0, 0).lerp(v(0, 0, 1), wind).lerp(v(-0.2, -0.9, 0.3), sl), lHand: HAND.open, rh: REST.rh, lean: 0.12 * sl * (1 - leave), head: [-0.05, 0.12, 0.05], face: {...MOOD.laugh, open: 0.45 + 0.3 * sl}}); void tx;
      at(pb[0], 0, 0, 0); if (t < rel) pb[0].position.copy(micah.hands[0].localToWorld(PIN)); else drop(pb[0], jl.clone().add(v(0, -0.03, 0)), v(J.x, J.y + 0.07, J.z), t - rel); pb[0].visible = grab > 0.05 && t < land + 0.05;
    } else if (k === 8) { // back comes the donkey
      const m = sm(T.bad - 0.75, T.bad - 0.1, t), sn = Math.exp(-Math.max(0, t - T.bad - 0.25) * 7) * (t > T.bad + 0.25 ? 1 : 0); at(dk.g, 0.78, 0, 0.35, -0.42); dk.pose(t, 0.45 + 0.55 * m, {yaw: 0.3 * m + 0.06 * Math.sin(t * 2) - 0.12 * (1 - m), pitch: 0.12 * m - 0.12 * sn, tilt: 0.05 * m, gazeX: -0.5 * (1 - m), bray: sn}); dk.g.position.y = 0.006 * sn;
      const pat = 0.035 * Math.max(0, Math.sin(t * 11)); put(tobias, 1.18, 0, 0.62, -0.32, {rh: v(-0.30, 1.30 + pat, 0.30), rDir: v(-0.75, 0.0, 0.5), rPalm: dn, rHand: HAND.offer, lh: v(0.30, 1.34 + 0.03 * Math.sin(t * 6), 0.26), lDir: v(0.35, 1, 0.15), lPalm: v(-0.2, 0, 1), lHand: HAND.open, lean: 0.04, head: [-0.03, -0.12, 0.08 * Math.sin(t * 3)], face: {...MOOD.laugh, open: 0.28 + 0.25 * Math.abs(Math.sin(t * 7)), blink: blink(t, 1.2)}});
      const sh = sm(0.7, 1.1, t); put(micah, -0.22, 0, 0.72, 0.95, {lh: v(0.2, 1.12, 0.28).lerp(v(0.27, 1.08, 0.26), sh), rh: v(-0.2, 1.12, 0.28).lerp(v(-0.27, 1.08, 0.26), sh), lDir: v(0.1, 0.2, 1), rDir: v(-0.1, 0.2, 1), lPalm: v(0, 1, 0), rPalm: v(0, 1, 0), lHand: HAND.offer, rHand: HAND.offer, lean: 0.03 - 0.10 * m, head: [0.1, 0.15 - 0.4 * sh, 0], face: {...mixFace({...FACE, smile: 0.4}, {...MOOD.shock, open: 0.35}, sh), blink: blink(t, 0.6, 2.1)}});
    } else if (k === 9 || k === 11 || k === 13) { // into the jar
      at(kit.wall, 1.18, 0, 1.45); at(jr.g, J.x, J.y, J.z, 0.3); const lv = k === 9 ? 0.40 : k === 11 ? 0.58 : 0.76, top = J.y + 0.045 + lv * 0.325 + 0.035, first = word(k, k === 13 ? 'two' : 'pebble') + 0.10, hits = k === 13 ? [first, first + 0.42] : [first]; jr.fill(lv);
      const last = hits.length - 1, cur = t < hits[0] - 0.02 || !last ? 0 : 1, over = v(J.x + 0.01, J.y + 0.56, J.z + 0.01), fall = Math.sqrt((over.y - 0.03 - top) / 4.9), rel = hits.map((x) => x - fall), op = sm(rel[cur], rel[cur] + 0.07, t), dip = last && cur ? 0.07 * (1 - sm(hits[0] - 0.02, rel[1], t)) : 0;
      put(micah, 0.93, 0, 0.93, 0.15, {lh: REST.lh, rh: REST.rh}); const dir = v(0.05, -0.75, 0.65), palm = v(0, -0.65, -0.75), wr = wristFor(micah.up.worldToLocal(over.clone().add(v(0, dip, 0))), dir, palm);
      put(micah, 0.93, 0, 0.93, 0.15, {lh: wr, lDir: dir, lPalm: palm, lHand: mixHand(PINCH, HAND.open, op), rh: REST.rh, head: [0.25, 0.12, 0], face: {...MOOD.suspicious, gazeY: -0.7}});
      hits.forEach((_, i) => {at(pb[i], 0, 0, 0); if (t < rel[i]) {pb[i].visible = i === cur; pb[i].position.copy(micah.hands[0].localToWorld(PIN));} else drop(pb[i], over.clone().add(v(0, -0.03, 0)), v(J.x + (i ? -0.035 : 0.025), top, J.z + (i ? 0.03 : -0.01)), t - rel[i]);});
    } else if (k === 10) { // the supper that was being saved
      at(kit.door, 8.35, 0, -1.27, -0.15); at(tb, 8.95, 0, 0.95); at(kit.stool, 8.95, 0, 0.32); at(pl, 8.72, 0.735, 1.02); const sw = 0.78, inn = sm(0.12, 0.5, t), out = sm(sw + 0.06, sw + 0.34, t), bone = t > sw + 0.03, lick = Math.max(0, Math.sin((t - sw) * 13));
      const f = v(-0.32, 1.33, 0.40).lerp(v(-0.17, 1.51, 0.33), inn).lerp(v(-0.36, 1.50, 0.36), out); put(tobias, 8.95, 0, 0.32, 0.04, {sit: SIT.stool, rh: f, rDir: v(0.55, 0.65, 0.4), rPalm: v(0.3, -0.4, 0.8), rHand: HAND.grip, lh: v(0.22, 1.20, 0.38).lerp(v(0.13, 1.09, 0.30), out), lDir: v(-0.1, 0, 1).lerp(v(-0.9, 0.2, 0.1), out), lPalm: dn.clone().lerp(v(0, 0, -1), out), lHand: HAND.offer, lean: 0.05 + 0.05 * inn - 0.08 * out, head: [0.03 - 0.06 * out, -0.1 * inn + 0.12 * out, 0.06 * out], face: {...mixFace({...MOOD.happy, open: 0.3 + 0.7 * inn}, {...MOOD.happy, open: 0.05 + 0.2 * lick * (1 - sm(1.4, 1.8, t)), wide: 0.4, lidU: 0.35, blush: 1}, out)}});
      at(fs.g, 0, 0, 0); fs.eaten(bone); const hp = tobias.hands[1].localToWorld(v(0, 0.088, 0.045)), ang = 0.35 + 0.9 * out; fs.g.scale.setScalar(1.12); fs.g.rotation.set(0, 0, 0); const ax = v(Math.cos(ang), Math.sin(ang), 0.12).normalize(); fs.g.quaternion.setFromUnitVectors(v(1, 0, 0), ax); fs.g.position.copy(hp).addScaledVector(ax, 0.235);
      const e = sm(sw - 0.05, sw + 0.15, t), N = 3, st = 0.34, d = travel(t + 0.2, 0.8, N * st, 0.2); put(micah, 8.28 - (N * st - d) * 0.7, 0, -0.18, 0.62, {gait: d < N * st ? gait(d, st, N) : STILL, lh: REST.lh.clone().lerp(v(0.20, 1.56, 0.17), e), rh: REST.rh.clone().lerp(v(-0.20, 1.56, 0.17), e), lDir: v(0, -1, 0.1).lerp(v(-0.2, 1, 0), e), rDir: v(0, -1, 0.1).lerp(v(0.2, 1, 0), e), lPalm: v(-1, 0, 0), rPalm: v(1, 0, 0), lHand: HAND.open, rHand: HAND.open, lean: -0.06 * e, head: [0.08, 0.1, 0.05 * Math.sin(t * 20) * e], face: {...mixFace({...FACE, smile: 0.5}, MOOD.shock, e), gazeX: 0.35, gazeY: -0.3}});
      kitty.g.visible = true; kitty.g.position.set(9.42, 0.735, 0.98); kitty.g.rotation.y = -0.75; kitty.g.scale.setScalar(0.95); kitty.look(t, -0.35 - 0.25 * inn + 0.2 * out, -0.3);
    } else { // the wedding, with a song
      at(arch, 0.35, 0, 0.15); const sing = sm(T.sang - 0.2, T.sang + 0.05, t), n = sm(T.nobody - 0.15, T.nobody + 0.2, t), beat = Math.sin(t * 5.2), oh = 0.55 + 0.45 * Math.abs(Math.sin(t * 3.4));
      put(tobias, -0.10, 0, 1.95, 0.28, {lh: v(0.33, 1.77 + 0.06 * beat, 0.20), rh: v(-0.40, 1.42 - 0.05 * beat, 0.30), lDir: v(0.55, 0.85, 0.2), rDir: v(-0.6, 0.7, 0.4), lPalm: v(-0.3, 0.3, 1), rPalm: v(0.3, 0.6, 0.8), lHand: HAND.open, rHand: HAND.open, lean: -0.09, twist: 0.10 * beat, head: [-0.24 - 0.06 * oh, 0.12 * beat, 0.10 * beat], face: {...MOOD.laugh, browIn: 1.15, browOut: 0.3, open: 0.5 + 0.5 * oh * sing, wide: -0.05, blink: 0.95, blush: 1}});
      put(micah, 0.74, 0, 0.62, -0.10, {lh: REST.lh, rh: v(-0.17, 1.02, 0.25), rDir: v(-0.6, 0, 0.6), rPalm: v(0.4, 0, -1), rHand: HAND.offer, head: [0.03, -0.38 * sing * (1 - n) + 0.02, 0], face: {...mixFace(mixFace(MOOD.happy, MOOD.shock, sing * 0.8), {...MOOD.angry, clench: 0, open: 0, lidU: 0.6, corner: -0.7}, n), blink: blink(t, 0.9) + 0.5 * n * Math.max(0, Math.sin(t * 24)) * (Math.sin(t * 5) > 0 ? 1 : 0)}});
      put(bride, 0.25, 0, 0.50, 0.12, {rh: v(-0.02, 1.38, 0.27), rDir: v(0.35, 0.9, 0), rPalm: v(0.1, 0, -1), rHand: HAND.offer, lh: v(0.18, 1.02, 0.24), lHand: HAND.offer, head: [0.04, 0.1, 0.07 * Math.sin(t * 9)], face: {...MOOD.laugh, open: 0.3, lidU: 0.3}});
      const ears = snap((t - T.sang - 0.25) / 0.25); [[0, -0.62, -0.35, 0.3], [1, 1.35, 0.05, -0.35], [3, -0.98, 0.45, 0.45], [2, 1.05, -0.65, -0.1]].forEach(([i, x, z, ry]) => {const e = cl(ears - i * 0.04); put(folk[i], x, 0, z, ry, {lh: v(0.14, 1.15, 0.28).lerp(v(0.205, 1.53, 0.05), e), rh: v(-0.14, 1.15, 0.28).lerp(v(-0.205, 1.53, 0.05), e), lDir: v(-0.6, 0.4, 0.4).lerp(v(-0.05, 1, 0), e), rDir: v(0.6, 0.4, 0.4).lerp(v(0.05, 1, 0), e), lPalm: v(-1, 0, 0), rPalm: v(1, 0, 0), lHand: HAND.offer, rHand: HAND.offer, head: [0.1 * e, 0.12 * Math.sin(t * 6 + i) * e, 0], face: mixFace(MOOD.happy, {...MOOD.worried, lidU: 0.15, lidL: 0.8, open: 0.3, wide: 0.5, corner: -0.5, pinch: 1}, e)});});
      put(asa, 0.98, 0, 1.7, -0.5, {lh: v(0.26, 1.42 + 0.07 * beat, 0.2), rh: v(-0.26, 1.42 - 0.07 * beat, 0.2), lDir: v(0.2, 1, 0), rDir: v(-0.2, 1, 0), lHand: HAND.open, rHand: HAND.open, twist: 0.2 * beat, head: [-0.12, -0.2, 0.1 * beat], face: MOOD.laugh});
    }
    bd.children.forEach((o, i) => {const q = s * 1.6 + i * 1.7; o.position.set(-7 + (q * 1.5) % 15, 10.5 + Math.sin(i * 3) * 1.6, -13 - (i % 4) * 2); o.rotation.y = 1.4; const f = Math.sin(s * 11 + i * 2) * 0.55; o.children[0].rotation.z = -f; o.children[1].rotation.z = f;});
    const p0 = s - 1 / fps, prev = setCam(camAt(p0 >= 0 && shotAt(p0) === k ? p0 : s + 1 / fps, k)); setCam(camAt(s, k)); pipe.render(scene, cam, prev, null);
  };
}
export const Pebble: React.FC = () => <AbsoluteFill style={{background: '#000'}}><Toon make={make} /><Audio src={staticFile('pebble.wav')} /></AbsoluteFill>;
