// "The Backwards Thief": the full Short, 30 shots. No captions, by request.
import React from 'react';
import {AbsoluteFill, Audio, staticFile} from 'remotion';
import * as THREE from 'three';
import td from './short.json';
import {gait, HAND, mixHand, SIT, STILL, travel} from './body';
import {Face, FACE, mixFace, MOOD} from './face';
import {rng, single} from './geo';
import {Look, markTracked, Person, Pose, wristFor} from './people';
import {Draw, Toon} from './Shot';
import {K, shared, ToonPipeline, toonMaterial} from './toon';
import {birds, buildWorld, cat, flourBurst, lantern, loafGeo, props, sack, WIN} from './world';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const cl = (x: number) => Math.min(1, Math.max(0, x));
const sm = (a: number, b: number, x: number) => {const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t);};
const io = (x: number) => {x = cl(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;};
const snap = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2);
const C = td.cuts, WHIP = 0.18, END = [...C.slice(1), td.dur], shotAt = (s: number) => C.filter((c) => s >= c).length - 1;
const NIGHT = C.map((_, k) => (k < 2 || k === 4 || (k > 9 && k < 26) ? 1 : 0)), WHIPS = [2, 4, 5, 10, 26]; // cuts that whip between day and night
const OPEN = [3.698, 2.117, 2.424, 4.607, 3.585, 4.339]; // the six opening shots keep the acting of the approved preview, squeezed to the brisker read
const clock = (s: number, k: number) => (s - C[k]) * (k < 6 ? OPEN[k] / (END[k] - C[k]) : 1), said = (k: number, j = 0) => td.lines[k][j][0] - C[k], EV = td.ev;

type Cam = {p: THREE.Vector3; t: THREE.Vector3; f: number};
const CAMS: [Cam, Cam][] = [
  [{p: v(1.1, 1.15, 6.2), t: v(-0.35, 1.68, -1), f: 43}, {p: v(0.35, 1.3, 4.5), t: v(-1.0, 1.55, -1), f: 41}],
  [{p: v(-1.62, 1.66, -3.35), t: v(-1.7, 1.55, 0), f: 40}, {p: v(-1.65, 1.68, -2.95), t: v(-1.7, 1.58, 0), f: 38}],
  [{p: v(3.75, 1.7, 4.6), t: v(4.4, 1.55, -0.6), f: 41}, {p: v(4.05, 1.66, 3.35), t: v(4.42, 1.5, -0.6), f: 38}],
  [{p: v(-1.7, 1.75, 5.9), t: v(-2.75, 1.65, -1), f: 41}, {p: v(-2.95, 1.2, 3.5), t: v(-3.14, 1.08, 0), f: 41}],
  [{p: v(-0.2, 1.45, 6.0), t: v(-0.86, 1.62, 0), f: 42}, {p: v(-0.45, 1.5, 5.2), t: v(-0.86, 1.6, 0), f: 40}],
  [{p: v(0.9, 2.35, 7.4), t: v(0.2, 1.75, -1), f: 42}, {p: v(0.3, 1.66, 5.2), t: v(0.14, 1.5, 0), f: 40}],
  /* 6 nobody buys   */ [{p: v(4.1, 1.6, 5.4), t: v(4.3, 1.4, -0.3), f: 40}, {p: v(4.2, 1.6, 4.5), t: v(4.32, 1.42, -0.4), f: 39}],
  /* 7 figs          */ [{p: v(9.5, 1.75, 5.4), t: v(8.8, 1.15, -1.0), f: 41}, {p: v(9.3, 1.65, 4.7), t: v(8.75, 1.15, -1.0), f: 40}],
  /* 8 the priest    */ [{p: v(8.75, 1.35, 4.3), t: v(9.35, 1.42, 0.6), f: 38}, {p: v(8.9, 1.42, 3.5), t: v(9.36, 1.5, 0.6), f: 35}],
  /* 9 says nothing  */ [{p: v(8.1, 1.15, 3.0), t: v(8.86, 0.92, -0.8), f: 38}, {p: v(8.25, 1.1, 2.2), t: v(8.85, 0.92, -0.8), f: 36}],
  /* 10 the trap     */ [{p: v(0.7, 1.15, 5.9), t: v(1.12, 1.5, 0.8), f: 42}, {p: v(0.9, 1.35, 4.8), t: v(1.1, 1.42, 0.8), f: 42}],
  /* 11 snacks       */ [{p: v(1.75, 1.0, -1.9), t: v(1.72, 0.78, 1.0), f: 36}, {p: v(0.85, 1.05, -1.75), t: v(0.62, 0.86, 1.0), f: 36}],
  /* 12 midnight     */ [{p: v(0.9, 0.7, 6.4), t: v(-0.1, 2.9, -1), f: 46}, {p: v(0.8, 0.75, 6.1), t: v(-0.15, 2.7, -1), f: 46}],
  /* 13 a lantern    */ [{p: v(1.35, 1.12, 1.95), t: v(0.93, 1.08, 0.4), f: 32}, {p: v(1.3, 1.12, 1.8), t: v(0.93, 1.08, 0.4), f: 30}],
  /* 14 a hood       */ [{p: v(0.75, 1.35, 1.75), t: v(1.0, 1.62, 0), f: 30}, {p: v(0.78, 1.38, 1.55), t: v(1.0, 1.62, 0), f: 29}],
  /* 15 a heavy sack */ [{p: v(0.9, 1.75, 5.3), t: v(-0.72, 1.35, -0.4), f: 38}, {p: v(0.65, 1.7, 4.6), t: v(-0.85, 1.32, -0.4), f: 37}],
  /* 16 got you      */ [{p: v(-0.2, 1.7, 5.9), t: v(-0.55, 1.35, 0.8), f: 40}, {p: v(-0.45, 1.5, 4.9), t: v(-0.55, 1.22, 0.8), f: 38}],
  /* 17 flour        */ [{p: v(-0.45, 1.55, 5.2), t: v(-0.55, 1.3, 0.8), f: 41}, {p: v(-0.45, 1.5, 5.6), t: v(-0.55, 1.25, 0.8), f: 42}],
  /* 18 nobody moves */ [{p: v(-0.45, 1.5, 5.6), t: v(-0.55, 1.25, 0.8), f: 42}, {p: v(-0.45, 1.5, 5.45), t: v(-0.55, 1.25, 0.8), f: 42}],
  /* 19 bringing it  */ [{p: v(-0.75, 1.55, 3.55), t: v(-0.02, 1.5, 1.25), f: 32}, {p: v(-0.65, 1.55, 3.15), t: v(0.0, 1.53, 1.25), f: 30}],
  /* 20 every night  */ [{p: v(-0.05, 1.5, 3.7), t: v(-0.6, 1.42, 0.95), f: 33}, {p: v(-0.15, 1.52, 3.1), t: v(-0.6, 1.48, 0.95), f: 32}],
  /* 21 why          */ [{p: v(-0.95, 1.6, 4.5), t: v(-0.1, 1.42, 0.9), f: 37}, {p: v(-0.8, 1.58, 3.9), t: v(-0.08, 1.45, 0.9), f: 36}],
  /* 22 dark window  */ [{p: v(-0.35, 1.72, 3.5), t: v(-0.95, 1.6, -1), f: 38}, {p: v(-0.45, 1.7, 3.0), t: v(-1.08, 1.6, -1), f: 37}],
  /* 23 she'd know   */ [{p: v(-0.2, 1.5, 3.0), t: v(-0.6, 1.5, 0.95), f: 32}, {p: v(-0.32, 1.52, 2.5), t: v(-0.6, 1.53, 0.95), f: 30}],
  /* 24 left hand    */ [{p: v(-0.55, 1.62, 3.0), t: v(-1.62, 1.35, -0.8), f: 38}, {p: v(-1.0, 1.32, 1.75), t: v(-1.66, 1.2, -0.7), f: 36}],
  /* 25 in secret    */ [{p: v(0.7, 1.35, 7.2), t: v(-0.75, 1.65, -1), f: 43}, {p: v(0.5, 1.0, 7.4), t: v(-0.3, 3.75, -1), f: 46}],
  /* 26 the stall    */ [{p: v(4.75, 1.75, 5.2), t: v(3.95, 1.45, 0), f: 40}, {p: v(4.7, 1.65, 4.2), t: v(3.95, 1.45, 0), f: 39}],
  /* 27 pale         */ [{p: v(4.15, 1.62, 2.1), t: v(4.3, 1.6, -0.62), f: 27}, {p: v(4.2, 1.62, 1.6), t: v(4.3, 1.61, -0.62), f: 25}],
  /* 28 out of salt  */ [{p: v(4.62, 1.62, -0.8), t: v(3.92, 1.48, 1.1), f: 33}, {p: v(4.5, 1.6, -0.55), t: v(3.92, 1.5, 1.1), f: 30}],
  /* 29 laugh        */ [{p: v(4.25, 1.55, 3.1), t: v(4.53, 1.42, -0.5), f: 37}, {p: v(4.3, 1.55, 2.8), t: v(4.53, 1.42, -0.5), f: 36}],
];
function camAt(s: number, k: number): Cam {
  const [a, b] = CAMS[k], u = (s - C[k]) / (END[k] - C[k]), e = k === 3 ? io(u * 1.7) : k === 5 ? io(u * 1.5) : k === 11 ? io((s - td.lines[11][1][0] + 0.45) / 0.55) : k === 24 ? io((u - 0.3) * 1.5) : k === 25 ? io((u - 0.28) * 1.45) : 0.6 * cl(u) + 0.4 * io(u), c: Cam = {p: a.p.clone().lerp(b.p, e), t: a.t.clone().lerp(b.t, e), f: a.f + (b.f - a.f) * e};
  if (k === 13 || k === 14) {const z = 0.62 * (s - C[k]); c.p.z += z; c.t.z += z;}
  let yaw = 0; if (WHIPS.includes(k + 1)) yaw -= 1.3 * cl((s - (END[k] - WHIP)) / WHIP) ** 3; if (WHIPS.includes(k)) yaw += 1.3 * cl(1 - (s - C[k]) / WHIP) ** 3;
  c.t.sub(c.p).applyAxisAngle(v(0, 1, 0), yaw).add(c.p); return c;
}

const ELI: Look = {robe: '#b5402f', tunic: '#f6e7c8', sash: '#f6e7c8', skin: '#b4713f', palm: '#d69a68', beard: '#4a2a1c', beardDark: '#25120e', hair: '#4a2a1c', band: '#d9c9ad', detail: 2, old: 0.15};
const NEIGHBOUR: Look = {robe: '#7d4f9e', tunic: '#f3d9a8', sash: '#e8a23c', skin: '#c98a58', palm: '#e3b284', beard: '#8d8390', beardDark: '#5b5262', brow: '#6d6470', turban: '#e8a23c', turban2: '#7d4f9e', detail: 2, fat: 1.14, old: 0.5};
const REST = {lh: v(0.24, 0.84, 0.1), rh: v(-0.24, 0.84, 0.1)};

function crowd(mat: THREE.Material) {
  const r = rng(5), pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)], robes = ['#2f8f8a', '#c8402f', '#e0a63c', '#5f7fb8', '#8a5a3c', '#6f8f4a', '#c8607a', '#e8d3a4', '#4f5f98', '#a84f3a'], skins = ['#8a4f34', '#a5653f', '#c08455', '#7a4632', '#d09a6c'], beards = ['#2f1a24', '#4a2a1c', '#7a6a70', '#efe6da', '#1f141c'];
  return Array.from({length: 13}, (_, i) => {
    const woman = i % 3 === 1, skin = skins[(i * 2 + 1) % 5], hc = pick(beards), hat = i % 4, L: Look = {robe: robes[(i * 3) % 10], tunic: pick(['#f6e7c8', '#f3d9a8', '#e8d3c4']), sash: robes[(i * 7 + 4) % 10], skin, fat: 0.94 + r() * 0.26, open: i % 2 === 0, old: r() * 0.8, size: 0.93 + r() * 0.13};
    if (woman) Object.assign(L, {hood: pick(['#f1dcc0', '#d9775a', '#7fa8a0', '#e8c25a']), open: false, lashes: true, old: 0.1}); else {if (i % 5 !== 2) Object.assign(L, {beard: hc, beardDark: '#3a2a34'}); if (hat === 0) Object.assign(L, {turban: pick(['#fdf1d6', '#c8402f', '#6f8f4a']), turban2: pick(['#e2652c', '#2f8f8a'])}); else if (hat === 2) Object.assign(L, {hood: '#f3e6cf', open: true}); else Object.assign(L, {hair: hc, band: hat === 3 ? '#c8402f' : undefined});}
    const p = new Person(mat, L), row = i < 5 ? 0 : i < 9 ? 1 : 2, n = [5, 4, 4][row], q = i - [0, 5, 9][row]; p.g.position.set(0.15 + (q - (n - 1) / 2) * [0.78, 0.82, 0.86][row] + (r() - 0.5) * 0.15, 0.012, -0.15 - row * 0.75 + (r() - 0.5) * 0.2); return p;
  });
}

function make(canvas: HTMLCanvasElement, w: number, h: number, ss: number): Draw {
  const pipe = new ToonPipeline(canvas, w, h, ss), scene = new THREE.Scene(), mat = toonMaterial(), cam = new THREE.PerspectiveCamera(40, w / h, 0.1, 200);
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.018; scene.add(sun, sun.target, buildWorld(mat, true));
  const eliN = new Person(mat, {...ELI, robe: '#5672b4', tunic: '#3a4a80', sash: '#2c3868', hood: '#6482c4', band: undefined, open: false}), eli = new Person(mat, ELI), nei = new Person(mat, NEIGHBOUR);
  const naomi = new Person(mat, {robe: '#6f9a78', tunic: '#f6e7c8', sash: '#c98f4a', skin: '#b87a4c', palm: '#d9a274', hood: '#f3e2c4', open: false, lashes: true, old: 0.05, fat: 0.9, detail: 2, size: 0.96});
  const boys = [['#d98a3c', '#3a2218', 0.68], ['#5f8fb0', '#5a3420', 0.60], ['#c8605a', '#2a1720', 0.5]].map(([robe, hair, size]: any, i) => new Person(mat, {robe, tunic: '#f6e7c8', sash: '#8a5a3c', skin: ['#b87a4c', '#c4885a', '#a96b42'][i], palm: '#d9a274', hair, size, big: 1.28, open: false, old: 0, fat: 0.95, detail: 2}));
  const M5: Look[] = [ // the five who help with the trap
    {robe: '#2f8f8a', tunic: '#f3d9a8', sash: '#c8402f', skin: '#a5653f', palm: '#cf9468', beard: '#2f1a24', beardDark: '#1a0e14', hair: '#2f1a24', band: '#c8402f', fat: 1.22, old: 0.2}, {robe: '#c8703a', tunic: '#f6e7c8', sash: '#4f5f98', skin: '#c08455', palm: '#e0ab80', beard: '#efe6da', beardDark: '#b9a5ae', turban: '#6f8f4a', turban2: '#f3d9a8', fat: 1.02, old: 0.9, size: 0.95},
    {robe: '#5f7fb8', tunic: '#f3d9a8', sash: '#e0a63c', skin: '#8a4f34', palm: '#c08a68', beard: '#1f141c', beardDark: '#0f0a10', turban: '#fdf1d6', turban2: '#c8402f', fat: 1.0, old: 0.3}, {robe: '#6f8f4a', tunic: '#f6e7c8', sash: '#8a5a3c', skin: '#d09a6c', palm: '#eabf96', beard: '#8a5a3c', beardDark: '#5a3420', hair: '#8a5a3c', band: '#e8dcc2', fat: 0.92, old: 0.1, size: 1.03}, {robe: '#a84f6a', tunic: '#f3d9a8', sash: '#2f8f8a', skin: '#b4713f', palm: '#d69a68', beard: '#4a2a1c', beardDark: '#25120e', hood: '#f3e6cf', open: true, fat: 1.08, old: 0.4}];
  const men = M5.map((L) => new Person(mat, {...L, detail: 2})), eliD = new Person(mat, {...ELI, robe: '#5672b4', tunic: '#3a4a80', sash: '#2c3868', band: undefined, open: false});
  const priest = new Person(mat, {robe: '#f6efe0', tunic: '#5f8fc8', sash: '#e0b050', skin: '#c08455', palm: '#e0ab80', beard: '#fbf3e4', beardDark: '#b9a5ae', turban: '#fffaf0', turban2: '#e0b050', fat: 1.16, old: 0.85, detail: 2});
  const kids = [['#7fa04a', '#2a1720', 0.62], ['#d9775a', '#5a3420', 0.66], ['#8a6fb0', '#3a2218', 0.56]].map(([robe, hair, size]: any, i) => new Person(mat, {robe, tunic: '#f6e7c8', sash: '#c98f4a', skin: ['#a96b42', '#c4885a', '#8a4f34'][i], palm: '#d9a274', hair, size, big: 1.28, open: false, old: 0, fat: 0.95, detail: 2}));
  const kit = props(mat), kitty = cat(mat), puff = flourBurst(mat), loose = [kit.wall, kit.stool, kit.door, kit.heap, kit.rag, ...kit.splats, ...kit.figs, ...kit.sacks, ...kit.loaves];
  const folk = crowd(mat); folk[0].g.position.x -= 0.5; folk[1].g.position.x -= 0.42; // clear the flower pots and the pointing hand
  const lan = lantern(mat), sk = sack(mat), bd = birds(mat), loaf = single(loafGeo(0.2), mat, K.plain, '#dd9a48'), all = [eliN, eli, nei, naomi, ...boys, ...folk, ...men, eliD, priest, ...kids];
  const home = folk.map((p) => p.g.position.clone()); let move: THREE.Vector3 | undefined; markTracked(lan); markTracked(sk); eli.up.add(loaf); scene.add(kitty.g, puff.g, ...loose, lan, sk, bd, ...all.map((p) => p.g));
  const setCam = (c: Cam) => {cam.position.copy(c.p); cam.fov = c.f; cam.lookAt(c.t); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);};
  const Y = 0.012, put = (p: Person, x: number, y: number, z: number, ry: number, q: Pose) => {p.g.visible = true; p.g.position.set(x, y + Y, z); p.g.rotation.y = ry; p.pose(q);};
  const blink = (s: number, ...b: number[]) => Math.max(0, ...b.map((x) => 1 - Math.abs(s - x) / 0.08));

  return (s, fps) => {
    const k = shotAt(s), t = clock(s, k), night = NIGHT[k], env = td.env[Math.min(td.env.length - 1, Math.round(s * 24))]; shared.uTime.value = s; shared.uNight.value = night;
    const L = (k === 1 ? v(0.5, 0.6, 0.6) : k === 11 ? v(0.35, 0.6, -0.8) : k === 4 || (k > 12 && k < 25) ? v(0.35, 0.5, 0.95) : night ? v(0.55, 0.62, 0.35) : k === 3 ? v(0.62, 0.7, 0.5) : k === 26 ? v(0.5, 0.42, 0.95) : k === 2 || k === 6 || k === 27 || k === 29 ? v(-0.55, 0.42, 0.95) : k === 28 ? v(0.55, 0.5, -0.8) : k > 6 && k < 10 ? v(-0.45, 0.6, 0.75) : v(-0.5, 0.75, 0.6)).normalize(); shared.uSun.value.copy(L); shared.uMoon.value.set(k === 1 ? 2.93 : k === 4 ? 0.08 : k === 12 ? 0.12 : k === 25 ? -0.07 : 0.02, k === 1 ? 0.33 : k === 12 ? 0.42 : k === 25 ? 0.52 : 0.40); shared.uFlour.value.set(-0.55, 0.6, 1.2, 0); shared.uPale.value = 0;
    sun.target.position.set(k > 6 && k < 10 ? 8 : 0, 0, -1); sun.position.copy(sun.target.position).addScaledVector(L, 45); Object.assign(sun.shadow.camera, {left: -11, right: 11, top: 11, bottom: -11, near: k === 28 ? 42.8 : k === 2 || k === 6 || k === 26 || k === 27 || k === 29 ? 39 : 1, far: 100}); sun.shadow.camera.updateProjectionMatrix();
    all.forEach((p) => (p.g.visible = false)); lan.visible = sk.visible = kitty.g.visible = puff.g.visible = false; loose.forEach((o) => (o.visible = false)); loaf.visible = true; bd.visible = !night; let glow: THREE.Vector3 | null = null;
    const hang = (p: Person, ring: THREE.Vector3, sw = 0) => {p.g.updateMatrixWorld(true); lan.visible = true; lan.position.copy(p.up.localToWorld(ring.clone())).add(v(0, -0.375, 0)); lan.rotation.set(0, p.g.rotation.y, sw); glow = lan.position.clone().add(v(0, 0.12, 0));};
    const dn = v(0, -1, 0), fwd = v(0, -0.12, 1), REST_POSE = (): Pose => ({lh: REST.lh, rh: REST.rh});
    const swing = (G: typeof STILL) => ({lh: v(0.25, 0.87, 0.06 - G.feet[0].z * 0.42), rh: v(-0.25, 0.87, 0.06 - G.feet[1].z * 0.42)});
    const carry = (p: Person, o: THREE.Object3D, k: number) => {p.g.updateMatrixWorld(true); o.scale.setScalar(k); const a = p.up.localToWorld(v(-0.19, 1.47, -0.02)), b = p.up.localToWorld(v(-0.1, 1.47 - 0.46 * k, -0.13 - 0.17 * k)), n = a.clone().sub(b).normalize(); o.quaternion.setFromUnitVectors(v(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), p.g.rotation.y + Math.PI)); o.position.copy(a).addScaledVector(n, -0.47 * k);};
    all.forEach((p) => (p.tracked = false)); move = undefined; sk.scale.setScalar(1);

    if (k === 0) { // tiptoe along the wall with lantern and sack, then turn to the window
      const N = 6, st = 0.38, D = N * st, T = 2.7, d = travel(t - 0.1, T, D), G = gait(d, st, N), turn = sm(2.75, 3.35, t), look = Math.sin(t * 3.1) * 0.5 * (1 - turn), yaw = -Math.PI / 2 - turn * 1.25, ring = v(0.2, 1.36 + G.bob * 0.6, 0.42), hold = v(-0.27, 0.93, 0.02 - G.feet[1].z * 0.12);
      put(eliN, -1.3 + D - d, 0, -0.32, yaw, {gait: G, lean: 0.17, lh: wristFor(ring, fwd, dn), lDir: fwd, lPalm: dn, lHand: HAND.grip, rh: hold, rDir: v(0, -1, 0.05), rPalm: v(1, 0, 0), rHand: HAND.grip, head: [0.04, look + 0.25, 0], face: {...MOOD.worried, gazeX: look * 1.5, blink: blink(t, 1.2)}});
      hang(eliN, ring, Math.sin(d * 8) * 0.08 * G.amp); sk.visible = true; sk.position.copy(eliN.up.localToWorld(hold.clone().add(v(-0.02, -0.56, 0.02)))); sk.rotation.set(0, yaw + 0.4, Math.sin(d * 8 + 1) * 0.05 * G.amp);
    } else if (k === 1) { // from inside the room: he checks both ways, then grins
      const a = sm(0.1, 0.35, t) - 2 * sm(0.62, 0.9, t) + sm(1.15, 1.4, t), g = sm(1.2, 1.5, t), rise = sm(-0.1, 0.35, t), ring = v(0.27, 1.50, 0.40), sh = v(-0.055, 1.44, 0.285);
      put(eliN, WIN.x, -0.12 * (1 - rise), -0.36, Math.PI, {lean: 0.1, lh: wristFor(ring, fwd, dn), lDir: fwd, lPalm: dn, lHand: HAND.grip, rh: v(-0.22, 1.02, 0.36).lerp(sh, g), rDir: v(0, 0.1, 1).lerp(v(0.22, 1, 0.02), g), rPalm: v(0, -1, 0).lerp(v(1, 0.1, -0.25), g), rHand: mixHand(HAND.grip, HAND.one, g), head: [0.03, a * 0.62, g * 0.07], face: {...mixFace(MOOD.suspicious, {...MOOD.happy, open: 0, pinch: 0}, g), gazeX: a * 0.9, skew: g * 0.7, blink: blink(t, 0.62, 1.2)}});
      hang(eliN, ring, Math.sin(t * 3) * 0.03); sk.visible = true; sk.position.set(WIN.x + 0.22, WIN.y0 + 0.03, WIN.y0 - 2.02); sk.rotation.set(0, 2.9, 0.05);
    } else if (k === 2) { // the baker shows off a loaf
      const u = snap((t - 0.35) / 0.4), y = 1.17 + 0.13 * u + 0.012 * Math.sin(t * 5), z = 0.36;
      put(eli, 4.3, 0, -0.62, -0.1, {lh: v(0.14, y, z), rh: v(-0.14, y, z), lDir: v(-0.35, 0.05, 1), rDir: v(0.35, 0.05, 1), lPalm: v(0, 1, 0), rPalm: v(0, 1, 0), lHand: HAND.offer, rHand: HAND.offer, lean: 0.04, twist: 0.05 * Math.sin(t * 2), head: [0.02, -0.12 + 0.1 * Math.sin(t * 2.3), 0.07 * Math.sin(t * 1.9)], face: {...MOOD.happy, open: 0.2 + 0.12 * u, blink: blink(t, 0.3, 1.7)}});
      loaf.position.set(0, y + 0.085, z + 0.11); loaf.rotation.set(0.1, 0, 0);
      put(boys[1], 4.95, 0, 0.72, Math.PI + 0.55, {lh: v(0.24, 0.84, 0.08), rh: v(-0.18, 1.0, 0.2).lerp(v(-0.12, 1.62, 0.4), sm(0.8, 1.2, t)), rDir: v(0, 1, 0.5), rPalm: v(0, 0, 1), rHand: HAND.open, head: [-0.3, 0, 0], face: MOOD.happy});
    } else if (k === 3) { // Naomi at her door, then three hungry faces
      const b0 = 2.04, on = (a: number) => sm(b0 + a, b0 + a + 0.45, t), down = (w: number) => v(w * 0.24, 0.84, 0.08), sadB: Face = {...MOOD.sad, gazeY: 0.35, lidU: 1.15}, calm: Face = {...FACE, gazeY: -0.6}, w = (i: number) => Math.sin(t * (1.5 + i * 0.35) + i * 2.1);
      { // the eldest rubs an empty belly
        const u = on(0), a = t * 4.2; put(boys[0], -3.6, 0, 0.12, 0.2, {lh: down(1), rh: down(-1).lerp(v(-0.07 + 0.035 * Math.cos(a), 1.03 + 0.03 * Math.sin(a), 0.27), u), rDir: v(0, -1, 0.1).lerp(v(0.95, 0.1, 0.1), u), rPalm: v(1, 0, 0).lerp(v(0, 0, -1), u), rHand: HAND.offer, lean: 0.05 * u, twist: 0.03 * w(0), head: [0.24 - 0.2 * u, 0.1 * w(0), 0.12 * u], face: {...mixFace(calm, sadB, u), blink: blink(t, 1.3, 3.3)}});
      }
      { // the middle one looks up at his mother, then holds out empty hands
        const up = sm(0.9, 1.3, t) * (1 - on(0.1)), u = on(0.35); put(boys[1], -3.12, 0, 0.24, 0.02, {lh: down(1).lerp(v(0.11, 1.06, 0.40), u), rh: down(-1).lerp(v(-0.11, 1.06, 0.40), u), lDir: v(0, -1, 0.1).lerp(v(-0.25, 0.15, 1), u), rDir: v(0, -1, 0.1).lerp(v(0.25, 0.15, 1), u), lPalm: v(-1, 0, 0).lerp(v(-0.2, 1, 0), u), rPalm: v(1, 0, 0).lerp(v(0.2, 1, 0), u), lHand: HAND.offer, rHand: HAND.offer, twist: 0.02 * w(1), head: [0.2 - 0.45 * up - 0.2 * u, 0.55 * up, -0.08 * u], face: {...mixFace(calm, sadB, u), blink: blink(t, 1.8, 3.9)}});
      }
      { // the smallest shuffles and rubs one eye with a fist
        const u = on(0.7), a = Math.sin(t * 11) * 0.012 * u; put(boys[2], -2.7, 0, 0.2, -0.22, {lh: down(1).lerp(v(0.095 + a, 1.49, 0.265), u), lDir: v(0, -1, 0.1).lerp(v(-0.35, 1, 0), u), lPalm: v(-1, 0, 0).lerp(v(-0.2, 0, -1), u), lHand: mixHand(HAND.relaxed, HAND.fist, u), rh: down(-1), lean: 0.03 + 0.05 * u, twist: 0.10 * w(2), head: [0.3 - 0.14 * u, -0.08 * w(2), -0.16 * u], face: {...mixFace(calm, sadB, u), blink: Math.max(blink(t, 2.3), 0.55 * u)}});
      }
      const q: Pose = {lh: REST.lh, rh: REST.rh, lean: 0.12, lDir: v(0.05, -0.3, 1), rDir: v(-0.05, -0.12, 1), lPalm: dn, rPalm: dn, lHand: HAND.offer, rHand: HAND.offer, head: [0.02 + 0.16 * sm(b0, b0 + 0.6, t), 0.12 - 0.2 * sm(b0 + 0.6, b0 + 1.3, t), 0.06], face: {...mixFace({...MOOD.happy, open: 0, corner: 0.5, browIn: 0.6}, MOOD.sad, sm(b0, b0 + 0.6, t)), blink: blink(t, 0.9, 3.4)}};
      put(naomi, -3.2, 0, -0.27, 0.08, q); // hands are placed on the boys' real shoulders, so they stay put as the boys move
      const rest = (b: Person, x: number, wr: THREE.Vector3) => {[b, naomi].forEach((p) => {p.g.updateMatrixWorld(true);}); return naomi.up.worldToLocal(b.up.localToWorld(v(x, 1.43, 0)).add(wr));};
      q.rh = rest(boys[0], 0.13, v(0, 0.035, -0.11)); q.lh = rest(boys[1], 0.13, v(0.0, 0.05, -0.11)); naomi.pose(q);
    } else if (k === 4) { // a neighbour looks up from his late walk and sees it
      const out = io((t - 1.1) / 1.1), froze = sm(2.35, 2.5, t), see = sm(0.75, 1.0, t), take = snap((t - 2.0) / 0.3), N = 3, st = 0.4, D = N * st, d = travel(t, 1.0, D, 0.3), G = gait(d, st, N), ring = v(0.2, 1.36, 0.42);
      put(eliN, WIN.x - 0.03, -0.05 + 0.4 * out + 0.03 * Math.sin(t * 9) * out * (1 - froze), -2.0 + 0.66 * out, 0.15, {lean: 0.12 + 0.5 * out, lh: v(0.3, 0.98, 0.36), rh: v(-0.3, 0.98, 0.36), lDir: v(0.3, -0.5, 0.8), rDir: v(-0.3, -0.5, 0.8), lPalm: dn, rPalm: dn, lHand: HAND.offer, rHand: HAND.offer, head: [-0.38 * out, 0.5 * froze, 0], face: mixFace(MOOD.worried, MOOD.shock, froze)});
      put(nei, -0.24 + D - d, 0, 1.75, -1.15 - 0.45 * see + 0.75 * take, {gait: G.amp > 0 || d < D ? G : STILL, lh: wristFor(ring, fwd, dn), lDir: fwd, lPalm: dn, lHand: HAND.grip, rh: v(-0.24, 0.84, 0.1).lerp(v(-0.2, 1.36, 0.30), take), rDir: v(0, -1, 0.15).lerp(v(0.25, 1, 0), take), rPalm: v(1, 0, 0).lerp(v(0.2, 0, 1), take), rHand: mixHand(HAND.relaxed, HAND.open, take), lean: -0.07 * take, head: [-0.05 * take, -0.45 * see + 0.45 * take, 0.04], face: {...mixFace({...FACE, smile: 0.4, mouth: 0.35 * Math.abs(Math.sin(t * 6)) * (1 - see)}, MOOD.shock, sm(1.35, 1.6, t)), gazeX: -0.8 * see, blink: blink(t, 0.72, 1.98)}});
      hang(nei, ring, Math.sin(d * 7) * 0.08 * G.amp);
    } else if (k === 5) { // the whole village
      const say = 2.209, shout = sm(say - 0.12, say + 0.1, t), point = snap((t - say + 0.1) / 0.28);
      put(nei, 0.5, 0, 1.4, -0.05 - 0.22 * point, {rh: v(-0.26, 1.15, 0.3).lerp(v(-0.56, 1.60, 0.24), point), rDir: v(-0.2, 1, 0.1).lerp(v(-1, 0.34, 0.15), point), rPalm: v(0.3, 0, 1).lerp(v(0, -1, 0.1), point), rHand: mixHand(HAND.open, HAND.one, point), lh: v(0.26, 1.15 + 0.04 * Math.sin(t * 7), 0.3).lerp(v(0.27, 1.12, 0.26), point), lDir: v(0.2, 1, 0.1), lPalm: v(-0.3, 0, 1), lHand: mixHand(HAND.open, HAND.fist, point), lean: 0.08 * point, twist: 0.05 * Math.sin(t * 5) * (1 - shout), head: [0.05 * env * shout, 0.25 * Math.sin(t * 3.4) * (1 - shout) + 0.12 * shout, 0], face: {...mixFace(MOOD.shock, MOOD.angry, shout), clench: 0, open: shout > 0.3 ? 0.12 + 0.75 * env : 0.35 + 0.35 * Math.abs(Math.sin(t * 9)), blink: blink(t, 0.5)}});
      folk.forEach((p, i) => {p.g.position.copy(home[i]); const u = snap((t - say - 0.35 - (i % 5) * 0.09) / 0.3), up = i % 4 === 0, side = i % 2 ? 1 : -1, ang: Face = {...MOOD.angry, open: i % 3 ? 0 : 0.35, clench: i % 3 ? 0 : 1}, calm: Face = i % 3 === 0 ? {...MOOD.worried, open: 0.1 + 0.2 * Math.abs(Math.sin(t * 7 + i))} : i % 3 === 1 ? MOOD.suspicious : {...MOOD.shock, open: 0.45};
        p.g.visible = true; p.g.rotation.y = 0.1; p.pose({lh: REST.lh.clone(), rh: up ? REST.rh.clone().lerp(v(-0.3, 1.62 + 0.05 * Math.sin(t * 14 + i), 0.18), u) : i % 3 === 1 ? v(-0.05, 1.32, 0.27) : REST.rh, rDir: up ? v(0, -1, 0.1).lerp(v(0, 1, 0.1), u) : i % 3 === 1 ? v(0.5, 0.85, 0) : undefined, rPalm: up ? v(1, 0, 0) : i % 3 === 1 ? v(0.4, 0, -1) : undefined, rHand: up ? HAND.fist : HAND.relaxed, head: [0.03 * Math.sin(t * 4 + i * 2), side * 0.5 * (1 - u) + 0.3 * u + 0.05 * Math.sin(t * 3 + i), 0], face: mixFace(calm, ang, cl(u))});});
    } else if (k === 6) { // full stall, nobody stops; the cat is his only customer
      const u = sm(0.45, 0.9, t), D = 1.9;
      put(eli, 4.3, 0, -0.62, -0.05, {lh: v(0.14, 1.26 - 0.1 * u, 0.38), rh: v(-0.14, 1.26 - 0.1 * u, 0.38), lDir: v(-0.35, 0.05, 1), rDir: v(0.35, 0.05, 1), lPalm: v(0, 1, 0), rPalm: v(0, 1, 0), lHand: HAND.offer, rHand: HAND.offer, head: [0.02 + 0.12 * u, 0.45 - 0.75 * sm(0.2, 0.8, t), 0.06], face: {...mixFace({...MOOD.happy, open: 0.3}, MOOD.sad, u), gazeX: 0.6 - 1.2 * sm(0.2, 0.8, t), gazeY: -0.1, blink: blink(t, 0.7)}}); loaf.position.set(0, 1.345 - 0.1 * u, 0.49); loaf.rotation.set(0.1, 0, 0);
      [[men[2], 4.05, -1, 0], [men[3], 4.95, 1, 0.12]].forEach(([p, x, dir, dl]: any) => {const N = 6, st = 0.38, d = travel(t + 0.55 - dl, 2.4, N * st, 0.2), G = gait(d, st, N); put(p, x + dir * (d - 0.55), 0, dir < 0 ? 0.95 : 1.25, dir * Math.PI / 2, {gait: G, ...swing(G), head: [-0.24, dir * 0.55, 0.05], face: {...MOOD.suspicious, lidU: 0.35, lidL: 0.3, corner: -0.6}});});
      kitty.g.visible = true; kitty.g.position.set(4.83, 0.975, 0.16); kitty.g.rotation.y = -0.7; kitty.g.scale.setScalar(0.95); kitty.look(t, -0.7 + 0.1 * Math.sin(t * 3), -0.12);
    } else if (k === 7 || k === 8 || k === 9) { // his front door
      const DX = 8.71, DZ = -1.27; kit.door.visible = true; kit.door.position.set(DX, 0, DZ); kit.door.rotation.y = -0.15;
      const hits = [[8.95, 1.55], [8.5, 1.18], [8.88, 0.82], [8.42, 1.62], [9.08, 1.2]].map(([x, y]) => v(x, y, DZ + 0.135 + (x - DX) * 0.15)); kit.splats.forEach((o, i) => {const on = k > 7 || i > 2 ? 1 : snap((s - EV.figs[i]) / 0.12); o.visible = on > 0.01 && !(k === 8 && i === 4); o.position.copy(hits[i]); o.rotation.set(0, -0.15, i * 0.15 - 0.2); o.scale.setScalar(Math.max(0.01, 0.95 * on));});
      if (k === 7) {
        kids.forEach((p, i) => {const e = EV.figs[i] - C[7] - 0.24, w = sm(e - 0.42, e - 0.12, t) - sm(e - 0.08, e + 0.1, t), th = sm(e - 0.08, e + 0.1, t) * (1 - sm(e + 0.35, e + 0.7, t)), [x, z] = [[9.22, 1.55], [8.35, 1.25], [8.83, 2.0]][i];
          put(p, x, 0.05 * Math.max(0, Math.sin((t - e - 0.25) * 11)) * sm(e + 0.2, e + 0.3, t), z, Math.PI + [0.12, -0.12, 0][i], {rh: v(-0.26, 1.0, 0.18).lerp(v(-0.42, 1.62, -0.22), w).lerp(v(-0.1, 1.4, 0.55), th), rDir: v(0, 1, 0.1).lerp(v(0.1, 0.2, 1), th), rHand: mixHand(HAND.grip, HAND.open, th), lh: v(0.26, 0.95, 0.15).lerp(v(0.3, 1.3, 0.35), w), lean: -0.12 * w + 0.2 * th, twist: -0.5 * w + 0.45 * th, head: [-0.05, -0.1, 0], face: MOOD.laugh});
          const f = kit.figs[i], q = (s - (EV.figs[i] - 0.2)) / 0.2; f.visible = q > -2.4 && q < 1; if (q <= 0) {p.g.updateMatrixWorld(true); f.position.copy(p.hands[1].getWorldPosition(v(0, 0, 0))).add(v(0, 0.06, 0));} else {p.g.updateMatrixWorld(true); f.position.copy(p.up.localToWorld(v(-0.2, 1.62, 0.4))).lerp(hits[i], cl(q)); f.position.y += 0.25 * Math.sin(Math.PI * cl(q)); f.rotation.set(q * 6, q * 3, 0);}});
      } else if (k === 8) {
        const e = EV.priest - C[8], hit = snap((t - e) / 0.1), see = sm(e + 0.55, e + 0.8, t), N = 4, st = 0.34, D = N * st, d = travel(t + 0.2, e + 0.25, D, 0.25), G = gait(d, st, N);
        put(priest, 9.36 + (D - d) * 0.62, 0, 0.6 + (D - d) * 0.0, -0.75 + 0.35 * sm(e, e + 0.3, t), {gait: d < D ? G : STILL, lh: v(0.07, 1.12, 0.29), rh: v(-0.07, 1.08, 0.3), lDir: v(-0.9, 0.2, 0.1), rDir: v(0.9, 0.2, 0.1), lPalm: v(0, 0, -1), rPalm: v(0, 0, -1), lean: -0.13 * hit * (1 - see), head: [-0.02 - 0.24 * hit * (1 - sm(e + 0.15, e + 0.5, t)) + 0.1 * see, 0.05 - 0.15 * see, 0], face: {...mixFace(mixFace({...MOOD.happy, open: 0, lidU: 0.45}, MOOD.shock, cl(hit)), {...MOOD.angry, open: 0.05, lidU: 0.7}, see), blink: Math.max(blink(t, e + 0.42), cl(1 - Math.abs(t - e - 0.03) / 0.08))}});
        const sp = kit.splats[4]; priest.g.updateMatrixWorld(true); sp.visible = hit > 0.01; sp.position.copy(priest.head.localToWorld(v(0.012, 0.075, 0.155))); sp.quaternion.copy(priest.head.getWorldQuaternion(new THREE.Quaternion())); sp.rotateX(-0.25); sp.scale.setScalar(Math.max(0.01, 0.62 * hit)); const f = kit.figs[3], q = (t - e + 0.22) / 0.22; f.visible = q > 0 && q < 1; f.position.copy(v(8.6, 1.0, 2.9)).lerp(sp.position, cl(q)); f.position.y += 0.22 * Math.sin(Math.PI * cl(q)); f.rotation.set(q * 6, 0, 0);
        const o = snap((t - e - 0.25) / 0.25); put(kids[1], 8.93, 0, 1.55, 0.35 + 2.3 * (1 - o), {lh: v(0.26, 0.95, 0.15).lerp(v(0.075, 1.40, 0.27), o), rh: v(-0.26, 0.95, 0.15).lerp(v(-0.075, 1.40, 0.27), o), lDir: v(0, 1, 0).lerp(v(-0.45, 1, 0), o), rDir: v(0, 1, 0).lerp(v(0.45, 1, 0), o), lPalm: v(-0.2, 0, -1), rPalm: v(0.2, 0, -1), lHand: HAND.offer, rHand: HAND.offer, head: [0.03, 0.1 * Math.sin(t * 9) * o, 0], face: {...MOOD.shock, gazeX: 0.5 * Math.sin(t * 5)}});
      } else { // he sits on the step and keeps quiet; the cat leans in
        const u = sm(said(9, 1) - 0.3, said(9, 1) + 0.6, t), br = 0.01 * Math.sin(t * 2.2);
        put(eli, 8.62, 0.13, -0.78, 0.0, {sit: {h: 0.27, ky: 0.47, kz: 0.36, az: 0.46, sp: 0.05}, lean: 0.24 + 0.1 * u + br, lh: v(0.13, 1.20, 0.47), rh: v(-0.10, 1.18, 0.48), lDir: v(-0.75, -0.25, 0.5), rDir: v(0.75, -0.25, 0.5), lPalm: dn, rPalm: dn, head: [0.02 + 0.3 * u, -0.3 + 0.35 * u, 0.05], face: {...mixFace({...MOOD.worried, gazeX: -0.8}, {...MOOD.sad, open: 0}, u), blink: blink(t, 0.6, 1.9, 2.8)}}); loaf.visible = false;
        kitty.g.visible = true; const w = sm(said(9, 1) - 0.75, said(9, 1) + 0.1, t); kitty.g.position.set(9.12 - 0.09 * w, 0.14, -0.62); kitty.g.rotation.y = -0.25; kitty.g.scale.setScalar(1.05); kitty.look(t, -0.95 * w, -0.35 * w, 0.22 * w, 0.8 * sm(said(9, 1) + 0.5, said(9, 1) + 0.8, t));
      }
    } else if (k === 10) { // six heads rise behind the wall
      kit.wall.visible = true; kit.wall.position.set(1.18, 0, 1.45); kit.wall.rotation.y = 0;
      [nei, ...men].forEach((p, i) => {const e = said(10) + 1.15 + i * 0.13, u = snap((t - e) / 0.22), dk = snap((t - e - 0.75) / 0.2), [x, z] = [[1.18, 1.0], [0.68, 1.0], [1.68, 1.0], [0.42, 0.45], [1.42, 0.42], [0.93, 0.42]][i], h = p.look.size ?? 1;
        put(p, x, (i > 2 ? -0.05 : -0.33) - 1.4 * (1 - u) + 0.02 * dk + (1 - h) * 1.4, z, [0, 0.1, -0.1, 0.12, -0.08, 0][i], {lh: i > 2 ? REST.lh : v(0.13, 1.48, 0.30), rh: i > 2 ? REST.rh : v(-0.13, 1.48, 0.30), lDir: v(0, -0.05, 1), rDir: v(0, -0.05, 1), lPalm: dn, rPalm: dn, lHand: HAND.offer, rHand: HAND.offer, head: [0.05, 0.5 * Math.sin(t * 2.6 + i * 1.3) * dk, 0.05 * Math.sin(t * 2 + i)], face: {...[MOOD.suspicious, MOOD.angry, MOOD.suspicious, MOOD.worried, MOOD.suspicious, MOOD.shock][i], clench: 0, open: 0, gazeX: 0.8 * Math.sin(t * 2.6 + i * 1.3), blink: blink(t, e + 0.4 + i * 0.07)}});});
      kitty.g.visible = true; kitty.g.position.set(0.66, 0, 1.95); kitty.g.rotation.y = 0.15; kitty.g.scale.setScalar(1.2); {const n = sm(said(10) + 1.9, said(10) + 2.15, t); kitty.look(t, 0.5 * n, -0.55 * n);} // the cat gives them away
      glow = v(-0.4, 1.9, 2.9);
    } else if (k === 11) { // the other side of the wall
      kit.wall.visible = true; kit.wall.position.set(1.18, 0, 1.45); const sn = Math.sin(t * 5.0), e = said(11, 1), m = Math.max(0, Math.sin((t - e) * 15)), bite = sm(e + 0.05, e + 0.3, t) - sm(e + 0.65, e + 0.95, t);
      const zz = (p: Person, x: number, tilt: number, ph: number, op: number) => put(p, x, 0, 1.0, Math.PI, {sit: SIT.floor, lean: -0.12 + 0.02 * Math.sin(t * 5 + ph), lh: v(0.2, 0.86, 0.3), rh: v(-0.2, 0.86, 0.3), lPalm: dn, rPalm: dn, lDir: v(-0.2, -0.3, 1), rDir: v(0.2, -0.3, 1), head: [-0.05 + 0.05 * Math.sin(t * 5 + ph), 0, tilt], face: {...FACE, blink: 1, open: op * (0.5 + 0.5 * Math.sin(t * 5 + ph)), corner: 0.1, wide: -0.25, browIn: 0.3}});
      zz(men[0], 1.98, 0.36, 0, 0.75); zz(men[1], 1.46, -0.42, 2.6, 0.45);
      put(men[3], 0.72, 0, 1.0, Math.PI, {sit: SIT.floor, lean: -0.05, lh: v(0.12, 1.0, 0.34).lerp(v(0.08, 1.33, 0.30), bite), rh: v(-0.12, 0.99, 0.34).lerp(v(-0.08, 1.31, 0.30), bite), lDir: v(-0.7, 0.4, 0.5), rDir: v(0.7, 0.4, 0.5), lPalm: v(-0.5, 0, -0.9), rPalm: v(0.5, 0, -0.9), lHand: HAND.offer, rHand: HAND.offer, head: [0.1 * (1 - bite) - 0.02, 0.35 * sm(e + 1.0, e + 1.2, t), 0], face: {...MOOD.happy, wide: 0.1 + 0.25 * m, open: 0.25 * m * (1 - bite) + 0.7 * bite, blush: 0.9, gazeX: 0.8 * sm(e + 1.0, e + 1.2, t), blink: blink(t, e + 0.9)}});
      men[3].g.updateMatrixWorld(true); const L0 = kit.loaves[0]; L0.visible = true; L0.position.copy(men[3].up.localToWorld(v(0, 1.10, 0.43).lerp(v(0, 1.45, 0.36), bite))); L0.rotation.set(0.4, Math.PI, 0); L0.scale.setScalar(0.8); for (const [i, x] of [[1, 0.36], [2, 0.3]] as const) {const l = kit.loaves[i]; l.visible = true; l.position.set(x, 0.09 + (i - 1) * 0.12, 0.45); l.rotation.set(0, 0.6 * i, 0); l.scale.setScalar(0.85);}
      const g = snap((t - e - 0.55) / 0.2); put(nei, 0.28, -0.52 - 0.9 * (1 - g), 1.98, Math.PI - 0.25, {lh: v(0.18, 1.6, 0.34), rh: v(-0.04, 1.44, 0.3), rDir: v(0.2, 1, 0), rPalm: v(1, 0.1, -0.25), rHand: HAND.one, lDir: v(0, -0.1, 1), lPalm: dn, head: [0.32, -0.45, 0], face: {...MOOD.angry, clench: 0, open: 0.05, wide: -0.3, gazeX: -0.7, gazeY: -0.5}});
      glow = v(0.95, 1.25, -0.9);
    } else if (k === 12) { // empty street under the moon
      kitty.g.visible = true; kitty.g.position.set(0.32, 0, 1.0); kitty.g.rotation.y = -0.5; kitty.g.scale.setScalar(1.1); kitty.look(t, 0.9 * sm(0.45, 0.7, t), -0.1); glow = v(2.4 - 0.5 * t, 1.0, -0.6);
    } else if (k === 13 || k === 14) {
      eliN.tracked = true; // lantern, hood: two close steps of the same walk
      const st = 0.38, d = 1.5 + t * 0.62, G = gait(d, st, 40), yaw = k === 13 ? -0.25 : -0.12, ring = v(0.2, 1.36 + G.bob * 0.6, 0.42), hold = v(-0.2, 1.42, 0.12), look = k === 14 ? sm(0.3, 0.5, t) - 2 * sm(0.6, 0.8, t) : 0;
      put(eliN, 1.0 - (k === 13 ? 0.15 : 0), 0, 0.62 * t, yaw, {gait: G, lean: 0.12, lh: wristFor(ring, fwd, dn), lDir: fwd, lPalm: dn, lHand: HAND.grip, rh: hold, rDir: v(0.1, 0.5, -1), rPalm: v(0.9, -0.3, 0), rHand: HAND.grip, head: [0.06, look * 0.4, 0], face: {...MOOD.worried, open: 0, gazeX: look * 0.9, blink: blink(t, 0.55)}}); move = v(0, 0, 0.62 / fps);
      hang(eliN, ring, Math.sin(t * 6) * 0.13); sk.visible = true; carry(eliN, sk, 1);
    } else if (k === 15) { // the watchers' view: he reaches the window under a heavy load
      const N = 4, st = 0.34, D = N * st, d = travel(t + 0.25, 1.75, D, 0.35), G = gait(d, st, N), ring = v(0.2, 1.3 + G.bob * 0.6, 0.42);
      put(eliN, -1.5 + (D - d) * 0.9, 0, -0.38 + (D - d) * 0.35, -Math.PI / 2 - 0.35, {gait: d < D ? G : STILL, lean: 0.3, lh: wristFor(ring, fwd, dn), lDir: fwd, lPalm: dn, lHand: HAND.grip, rh: v(-0.2, 1.42, 0.12), rDir: v(0.1, 0.5, -1), rPalm: v(0.9, -0.3, 0), rHand: HAND.grip, head: [-0.12, 0.2, 0], face: {...MOOD.worried, open: 0.25}}); hang(eliN, ring, Math.sin(d * 8) * 0.1); sk.visible = true; carry(eliN, sk, 1.28);
      const up = snap((t - 0.75) / 0.3); put(nei, 0.52, -0.42 + 0.18 * up, 2.15, Math.PI + 0.62, {...REST, head: [-0.05, 0, 0], face: MOOD.angry}); put(men[2], 0.0, -0.85 + 0.12 * up, 2.75, Math.PI + 0.35, {...REST, head: [0, 0, 0], face: MOOD.angry});
    } else if (k === 16 || k === 17 || k === 18) { // caught
      const j = k === 16 ? snap((t + 0.02) / 0.28) : 1, rip = k === 16 ? cl((s - EV.rip) / 0.25) : 1, tug = k === 16 ? Math.sin(t * 34) * 0.018 * rip : 0, fl = k > 16 ? t + (k === 18 ? C[18] - C[17] : 0) : -1, still = k > 16 ? sm(0.9, 1.3, fl) : 0, sx = v(-0.42 + tug, 0.62, 1.55);
      const sneeze = (k === 18 ? sm(EV.sneeze - C[18] - 0.35, EV.sneeze - C[18] - 0.02, t) : 0), ach = k === 18 ? snap((s - EV.sneeze) / 0.08) * (1 - sm(EV.sneeze + 0.25, EV.sneeze + 0.6, s)) : 0;
      const stare = (i: number): Face => ({...MOOD.shock, open: 0.32, wide: -0.3, lidU: 1.35, gazeX: k === 18 ? 0.7 * (Math.sin(t * 1.9 + i * 2) > 0.2 ? 1 : -1) * sm(0.3, 0.4, t) : 0, blink: blink(t, 0.45 + i * 0.27, 1.5 + i * 0.13)}), jolt = k === 17 ? Math.exp(-fl * 5) : 0;
      put(eliD, 9, 0, 40, 0, REST_POSE()); eliD.g.visible = false;
      put(eliN, -0.62, 0, 0.88, 0.05, {lean: -0.1 * (1 - rip) - 0.12 * jolt + 0.05, twist: tug * 2, lh: v(0.3, 1.36, 0.28).lerp(v(0.1, 0.98, 0.42), k === 16 ? sm(0.35, 0.7, t) : 0.6), rh: v(-0.3, 1.38, 0.28).lerp(v(-0.1, 0.96, 0.42), k === 16 ? sm(0.35, 0.7, t) : 0.6), lDir: v(0.1, 1, 0.1).lerp(v(-0.3, -0.4, 1), k === 16 ? sm(0.35, 0.7, t) : 0.8), rDir: v(-0.1, 1, 0.1).lerp(v(0.3, -0.4, 1), k === 16 ? sm(0.35, 0.7, t) : 0.8), lPalm: v(0, 0, 1), rPalm: v(0, 0, 1), lHand: HAND.open, rHand: HAND.open, head: [0.05 + 0.06 * still, 0.12 * Math.sin(t * 6) * (1 - still), 0], face: k === 16 ? {...MOOD.shock, open: 0.8} : mixFace(MOOD.shock, {...MOOD.sad, open: 0, blink: blink(t, 0.7, 1.6)}, still)});
      const far = 1.5 * (1 - j); // everyone leaps in from the dark
      put(nei, 0.02 + far, 0.12 * Math.sin(Math.PI * j) * (j < 1 ? 1 : 0), 1.32, -0.95, {lean: 0.12 + 0.12 * rip - 0.3 * jolt - 0.1 * still, lh: v(0.1 + tug, 0.98, 0.42).lerp(v(0.24, 0.98, 0.26), still), rh: v(-0.08 + tug, 0.92, 0.42).lerp(v(-0.24, 0.98, 0.26), still), lDir: v(-0.2, -0.4, 1), rDir: v(0.2, -0.4, 1), lPalm: v(-1, 0, 0).lerp(v(0, 1, 0), still), rPalm: v(1, 0, 0).lerp(v(0, 1, 0), still), lHand: mixHand(HAND.fist, HAND.open, still), rHand: mixHand(HAND.fist, HAND.open, still), head: [0.05, 0.45 * still, 0], face: k === 16 ? {...MOOD.angry, open: 0.5, clench: rip} : mixFace(MOOD.shock, stare(0), still)});
      const spots: [number, number, number][] = [[-1.24, 1.28, 0.85], [-1.02, 0.28, 0.25], [-0.25, 0.2, -0.1], [0.38, 0.42, -0.4], [-0.62, -0.2, 0.0]];
      men.forEach((p, i) => {const [x, z, ry] = spots[i], out = i === 0 ? -1 : i === 3 ? 1 : 0, wave = Math.sin(t * 13 + i * 1.7) * (1 - still) * (k === 16 ? 1 : jolt), big = i === 3, y = (i === 4 ? 0.16 : 0) - (i > 0 && i < 4 ? 0 : 0);
        const armsUp = k === 16 ? 1 : 1 - sm(1.5, 2.1, fl) * 0.55, a = i === 0 ? v(0.12, 1.3, 0.48) : v(0.36, 1.72 + 0.05 * wave, 0.12), b = i === 0 ? v(-0.12, 1.24, 0.48) : v(-0.36, 1.72 - 0.05 * wave, 0.12);
        put(p, x + out * far, y - (out ? 0 : 1.2 * (1 - j)), z, ry, {lean: (i === 0 ? 0.16 : 0.04) - 0.22 * jolt + (big ? -0.2 * sneeze * (1 - ach) + 0.42 * ach : 0), lh: REST.lh.clone().lerp(a, armsUp), rh: REST.rh.clone().lerp(b, armsUp), lDir: v(i === 0 ? -0.2 : 0.15, i === 0 ? 0 : 1, i === 0 ? 1 : 0.1), rDir: v(i === 0 ? 0.2 : -0.15, i === 0 ? 0 : 1, i === 0 ? 1 : 0.1), lPalm: v(-0.3, 0, 1), rPalm: v(0.3, 0, 1), lHand: HAND.open, rHand: HAND.open, head: [big ? -0.3 * sneeze * (1 - ach) + 0.25 * ach : 0, 0.05 * wave, 0], face: k === 16 ? {...(i % 2 ? MOOD.laugh : MOOD.angry), open: 0.8, clench: 0} : big && sneeze > 0.02 ? {...MOOD.cry, tear: 0, blink: 1, open: 0.5 + 0.5 * ach} : mixFace(MOOD.shock, stare(i + 1), still)});});
      if (k === 16) {sk.visible = true; sk.position.set(sx.x, 0.38 + 0.06 * rip, sx.z - 0.12); sk.rotation.set(0.1 * tug * 10, 0.2, tug * 6); sk.scale.set(1.12 + 0.12 * rip, 1.12, 1.12 + 0.1 * rip);} else {kit.heap.visible = kit.rag.visible = true; const g = cl(fl / 0.3); kit.heap.position.set(-0.42, 0, 1.75); kit.heap.scale.set(g, g, g); kit.rag.position.set(-0.05, 0.02, 2.0); kit.rag.rotation.set(0, 0.7, 0);}
      lan.visible = true; lan.position.set(0.42, 0.01, 2.05); lan.rotation.set(0, 0.3, 0); glow = lan.position.clone().add(v(-0.25, 0.75, 0.15));
      kitty.g.visible = k > 16; kitty.g.position.set(-1.12, 0, 2.1); kitty.g.rotation.y = 0.35; kitty.g.scale.setScalar(1.1); kitty.look(t, 0.5 * still * Math.sin(t * 1.4), -0.2);
      if (k > 16) {puff.at(fl, v(-0.5, 0.75, 1.55)); shared.uFlour.value.set(-0.5, 0.9, 1.1, 0.4 + 2.6 * cl(fl / 0.35));}
      if (ach > 0.02 || (k === 18 && s > EV.sneeze)) {const q = s - EV.sneeze, o = kit.loaves[3]; o.visible = false;}
    } else if (k > 18 && k < 24) { // the truth, by lantern light
      shared.uFlour.value.set(-0.5, 0.9, 1.1, 6); kit.heap.visible = kit.rag.visible = true; kit.heap.position.set(-0.42, 0, 1.75); kit.heap.scale.setScalar(1); kit.rag.position.set(-0.05, 0.02, 2.0); glow = k === 22 ? v(-0.2, 1.0, 1.9) : k === 19 || k === 21 ? v(-0.75, 1.15, 2.1) : v(0.05, 1.12, 1.95);
      const e2 = td.lines[k][1] ? said(k, 1) : 0, hers = v(WIN.x, 1.5, -1);
      const eP: Pose = {lean: 0.06, lh: v(0.2, 0.92, 0.2), rh: v(-0.2, 0.92, 0.2), head: [0.1, 0, 0], face: MOOD.sad};
      if (k === 20) Object.assign(eP, {head: [0.14 - 0.1 * sm(0.1, 0.5, t) + 0.16 * sm(e2, e2 + 0.7, t), 0.22 * sm(0, 0.5, t) - 0.3 * sm(e2 + 0.2, e2 + 1, t), 0.04], lh: v(0.1, 1.08, 0.33), rh: v(-0.06, 1.05, 0.35), lDir: v(-0.8, 0.25, 0.3), rDir: v(0.8, 0.2, 0.3), lPalm: v(0, 0, -1), rPalm: v(0, 0, -1), face: {...mixFace({...MOOD.worried, gazeX: 0.5, open: 0}, MOOD.sad, sm(e2 - 0.2, e2 + 0.5, t)), open: 0.4 * env, blink: blink(t, 0.4, 1.7, 3.1)}});
      if (k === 22) Object.assign(eP, {head: [-0.02, 0, 0]});
      if (k === 23) {const w = sm(1.0, 1.35, t) - sm(1.9, 2.3, t); Object.assign(eP, {head: [0.02 + 0.12 * sm(e2 + 0.6, e2 + 1.6, t), -0.62 * w + 0.12, 0.06], lh: v(0.07, 1.20, 0.29), rh: v(-0.26, 0.9, 0.15), lDir: v(-0.75, 0.55, 0), lPalm: v(0, 0, -1), lHand: HAND.offer, face: {...mixFace({...MOOD.sad, gazeY: 0}, {...MOOD.cry, corner: -0.15, open: 0, tear: 1}, sm(e2, e2 + 0.8, t)), gazeX: -0.7 * w, corner: -0.55 + 0.75 * sm(e2 + 1.7, e2 + 2.4, t), open: 0.38 * env, blink: blink(t, 0.6, 2.0, 3.6)}});}
      eliD.time = t; put(eliD, -0.62, 0, 0.95, k === 22 ? Math.PI + 0.42 : k === 23 ? 0.18 : 0.2, eP);
      const u = sm(e2 - 0.25, e2 + 0.35, t), nP: Pose = k === 19 ? {lh: v(0.2, 0.95, 0.26), rh: v(-0.12, 1.2, 0.36).lerp(v(-0.05, 1.22, 0.27), u), rDir: v(0.4, 0.35, 0.8).lerp(v(0.7, 0.6, 0), u), rPalm: v(0.3, 1, 0).lerp(v(0, 0, -1), u), rHand: HAND.offer, lean: 0.06, head: [0.2 - 0.22 * u, 0.1 - 0.1 * u, 0.05], face: {...mixFace({...FACE, browIn: 0.7, browOut: 0.6, lidU: 1.25, gazeY: -0.75}, {...MOOD.sad, gazeY: 0, lidU: 1.05}, u), open: 0.42 * env, blink: blink(t, 0.5, e2 - 0.12, e2 + 1.6)}}
        : {lh: v(0.36, 1.14 + 0.04 * env, 0.36), rh: v(-0.36, 1.14 + 0.04 * env, 0.36), lDir: v(0.5, 0.3, 0.8), rDir: v(-0.5, 0.3, 0.8), lPalm: v(-0.2, 1, 0.3), rPalm: v(0.2, 1, 0.3), lHand: HAND.open, rHand: HAND.open, lean: 0.08, head: [0.04 * env, 0.12 * Math.sin(t * 4), 0], face: {...MOOD.worried, gazeX: 0, browIn: 1.15, pinch: 0.4, open: 0.12 + 0.75 * env, blink: blink(t, 0.8, 1.9)}};
      if (k !== 22) put(nei, 0.02, 0, 1.25, k === 21 ? -0.62 : -0.42, nP); if (k === 20 || k === 23) nei.g.visible = false;
      const S5: [number, number, number][] = [[-1.34, 1.1, 0.8], [-1.02, 0.28, 0.25], [-0.25, 0.2, -0.1], [0.5, 0.5, -0.55], [0.12, 0.1, -0.3]];
      men.forEach((p, i) => {if ((k === 22) || (i === 0 && k !== 20)) return; const [x, z, ry] = S5[i]; put(p, x, 0, z, ry + (k > 19 ? 0.2 * (i % 2 ? 1 : -1) : 0), {...REST, lh: i === 3 ? v(0.05, 1.2, 0.28) : REST.lh, lDir: i === 3 ? v(-0.7, 0.6, 0) : undefined, lPalm: i === 3 ? v(0, 0, -1) : undefined, head: [k === 23 ? 0.28 * sm(0.3 + i * 0.2, 1.2 + i * 0.2, t) : 0.03, 0.12 * Math.sin(t * 1.3 + i), 0], face: {...mixFace({...MOOD.shock, open: 0.15, lidU: 1.2}, MOOD.sad, k > 19 ? 1 : 0.2), blink: blink(t, 0.5 + i * 0.4, 2.2 + i * 0.3)}});});
    } else if (k === 24) { // right hand gives, left hand stays behind his back
      const u = io((t - 0.6) / 1.3), away = sm(4.0, 5.0, t), LF = kit.loaves[0]; glow = v(-0.85, 1.15, 0.35);
      put(eliD, -1.55, 0, -0.12, Math.PI + 0.12, {lean: 0.1 * u, twist: -0.12 * u, rh: v(-0.2, 1.05, 0.3).lerp(v(-0.16, 1.12, 0.52), u).lerp(v(-0.22, 1.0, 0.3), away), rDir: v(0.1, 0, 1), rPalm: v(0, 1, 0), rHand: HAND.offer, lh: v(0.06, 1.0, -0.245), lDir: v(-0.9, -0.12, 0), lPalm: v(0, 0, -1), lHand: mixHand(HAND.relaxed, HAND.offer, 0.5 + 0.5 * Math.sin(t * 2.4)), head: [0.1, -0.25 * u, 0], face: {...MOOD.happy, open: 0}});
      eliD.g.updateMatrixWorld(true); LF.visible = true; LF.scale.setScalar(0.95); if (away <= 0) LF.position.copy(eliD.up.localToWorld(v(-0.2, 1.17, 0.42).lerp(v(-0.16, 1.21, 0.64), u))); else LF.position.copy(eliD.up.localToWorld(v(0, 0, 0))).set(-1.42, 1.05, -0.85); LF.rotation.set(0, 0.2, 0); if (u > 0.98) LF.position.set(-1.36, 1.05, -0.82);
      shared.uLampR.value = 3.7;
    } else if (k === 25) { // now they all do it, in secret
      const row = [eliD, nei, men[2], men[0], men[3]]; row.forEach((p, i) => {const N = 14, st = 0.36, d = travel(t + 0.9, 7, N * st, 0.4) + 0, G = gait(d, st, N), ring = v(0.2, 1.36 + G.bob * 0.6, 0.42), x = 0.55 + i * 0.92 - d * 0.92;
        put(p, x, 0, 0.35 + (i % 2) * 0.12, -Math.PI / 2, {gait: G, lean: 0.16, lh: i ? v(0.13, 1.06, 0.36) : wristFor(ring, fwd, dn), lDir: i ? v(0.1, 0.9, 0.4) : fwd, lPalm: i ? v(0, 0, -1) : dn, lHand: i ? HAND.offer : HAND.grip, rh: v(-0.2, 1.42, 0.12), rDir: v(0.1, 0.5, -1), rPalm: v(0.9, -0.3, 0), rHand: HAND.grip, head: [0, 0.55 + 0.25 * Math.sin(t * 2 + i), 0], face: {...MOOD.happy, open: 0, gazeX: 0.4}}); const o = kit.sacks[i]; o.visible = true; carry(p, o, i === 3 ? 1.25 : 1); if (!i) hang(p, ring, Math.sin(d * 8) * 0.08);});
      kitty.g.visible = true; kitty.g.position.set(0.12, 0, 1.9); kitty.g.rotation.y = -0.55; kitty.g.scale.setScalar(1.1); kitty.look(t, -0.5 + 0.2 * Math.sin(t), -0.1);
    } else if (k === 26 || k === 27 || k === 29) { // morning at the stall
      const e2 = k === 26 ? said(26, 1) : 0, near = k === 26 ? sm(e2 - 0.2, e2 + 0.3, t) : 1, laugh = k === 29 ? sm(0.1, 0.45, t) : 0, gulp = k === 27 ? sm(0.55, 0.7, t) - sm(0.7, 0.9, t) : 0; loaf.visible = k !== 29;
      const zl = 0.36, froze = k === 27 ? sm(0.05, 0.25, t) : 0, y = 1.24;
      put(eli, 4.3, 0, -0.62, k === 29 ? 0.02 : -0.32, {lh: k === 29 ? v(0.09, 1.16, 0.28).lerp(v(0.12, 1.10 + 0.02 * Math.sin(t * 16), 0.28), laugh) : v(0.14, y, zl), rh: k === 29 ? v(-0.24, 0.98, 0.3) : v(-0.14, y, zl), lDir: k === 29 ? v(-0.9, 0.3, 0) : v(-0.35, 0.05, 1), rDir: k === 29 ? v(0.1, 0, 1) : v(0.35, 0.05, 1), lPalm: k === 29 ? v(0, 0, -1) : v(0, 1, 0), rPalm: k === 29 ? dn : v(0, 1, 0), lHand: HAND.offer, rHand: HAND.offer, lean: 0.05 - 0.1 * laugh + 0.015 * Math.sin(t * 16) * laugh, head: [0.04 + 0.05 * gulp - 0.16 * laugh + 0.03 * Math.sin(t * 16) * laugh, k === 29 ? 0.1 : -0.1, 0.05 * laugh], face: k === 26 ? {...mixFace({...MOOD.happy, open: 0.15}, {...MOOD.happy, open: 0, browIn: 0.7, lidU: 1.2, corner: 0.5}, near), gazeX: -0.5, blink: blink(t, 0.7, 2.4)} : k === 27 ? {...mixFace(MOOD.happy, {...MOOD.shock, open: 0.12, wide: -0.1, corner: -0.7, pupil: 0.5}, froze), gazeX: -0.35 + 0.5 * gulp, blink: gulp} : {...mixFace({...MOOD.shock, open: 0.3}, MOOD.laugh, laugh), blink: 0.0}}); eli.time = t;
      loaf.position.set(0, y + 0.085, zl + 0.11); loaf.rotation.set(0.1, 0, 0); if (k === 27) shared.uPale.value = 1.15 * sm(0.15, 0.85, t);
      if (k === 26) {const N = 4, st = 0.32, D = N * st, d = travel(t + 0.3, 1.9, D, 0.35), G = gait(d, st, N), sp = env * (t > e2 - 0.05 ? 1 : 0);
        put(naomi, 3.62 - (D - d) * 0.9, 0, 0.86 + (D - d) * 0.2, 1.75 + 0.35 * near, {gait: d < D ? G : STILL, lh: v(0.24, 0.9, 0.2), rh: v(-0.24, 0.9, 0.2).lerp(v(-0.13, 1.28, 0.33), near), rDir: v(0, -1, 0.1).lerp(v(0.3, 0.9, 0.3), near), rPalm: v(1, 0, 0), rHand: HAND.relaxed, lean: 0.06 * near, head: [0, -0.42, 0.05], face: {...MOOD.suspicious, skew: 0.6, corner: 0.35, open: 0.4 * sp, blink: blink(t, 1.2, e2 + 0.9)}});
        put(men[1], 5.55, 0, 1.0, Math.PI - 0.55, {lh: v(0.12, 1.1, 0.3), rh: v(-0.12, 1.1, 0.3), lPalm: v(0, 1, 0), rPalm: v(0, 1, 0), lDir: v(-0.4, 0, 1), rDir: v(0.4, 0, 1), face: MOOD.happy}); const l = kit.loaves[1]; men[1].g.updateMatrixWorld(true); l.visible = true; l.scale.setScalar(0.95); l.position.copy(men[1].up.localToWorld(v(0, 1.2, 0.4))); l.rotation.set(0, Math.PI - 0.55, 0);}
      if (k !== 27) {kitty.g.visible = true; kitty.g.position.set(4.86, 0.975, 0.16); kitty.g.rotation.y = -0.3; kitty.g.scale.setScalar(0.95); kitty.look(t, k === 29 ? 0.35 - 0.7 * sm(0.45, 0.7, t) : -0.8, -0.1, 0.15 * laugh, 0.85 * laugh * sm(0.9, 1.1, t));}
    } else if (k === 28) { // she knows
      const e2 = said(28, 1), u = sm(e2 - 0.2, e2 + 0.15, t), wk = sm(e2 + 0.75, e2 + 0.85, t) - sm(e2 + 1.05, e2 + 1.15, t);
      put(naomi, 3.92, 0, 1.1, Math.PI - 0.28, {lean: 0.1 + 0.05 * u, lh: v(0.2, 0.98, 0.34), lDir: v(-0.2, 0, 1), lPalm: dn, lHand: HAND.offer, rh: v(-0.18, 1.0, 0.34).lerp(v(-0.17, 1.33, 0.30), u), rDir: v(0.2, 0, 1).lerp(v(0.35, 1, 0.1), u), rPalm: dn.clone().lerp(v(0.9, 0, -0.3), u), rHand: mixHand(HAND.offer, HAND.open, u), head: [0.06, 0.10 + 0.08 * u, 0.09 * u], face: {...mixFace({...MOOD.happy, open: 0, lidU: 0.95}, {...MOOD.happy, corner: 1, browOut: 0.8}, u), open: 0.4 * env, skew: 0.7 * wk, lidU: 0.95 - 0.55 * wk, tear: 0, blink: blink(t, 0.5, e2 - 0.15)}});
      [folk[1], folk[6], folk[3]].forEach((p, i) => {put(p, [2.7, 5.2, 4.75][i], 0, [5.6, 6.2, 7.4][i], [1.2, -1.3, 2.6][i], {...REST, face: MOOD.happy, head: [0, 0.1 * Math.sin(t * 2 + i), 0]});});
    }
    bd.children.forEach((o, i) => {const q = s * 1.6 + i * 1.7; o.position.set(-7 + (q * 1.5) % 15, 10.5 + Math.sin(i * 3) * 1.6, -13 - (i % 4) * 2); o.rotation.y = 1.4; const f = Math.sin(s * 11 + i * 2) * 0.55; o.children[0].rotation.z = -f; o.children[1].rotation.z = f;});
    const p0 = s - 1 / fps, prev = setCam(camAt(p0 >= 0 && shotAt(p0) === k ? p0 : s + 1 / fps, k)); setCam(camAt(s, k)); pipe.render(scene, cam, prev, glow, move);
  };
}
export const Short: React.FC = () => <AbsoluteFill style={{background: '#000'}}><Toon make={make} /><Audio src={staticFile('short.wav')} /></AbsoluteFill>;
