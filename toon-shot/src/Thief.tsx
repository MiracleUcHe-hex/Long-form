// "The Backwards Thief": opening six shots. No captions, by request.
import React from 'react';
import {AbsoluteFill, Audio, staticFile} from 'remotion';
import * as THREE from 'three';
import td from './thief.json';
import {gait, HAND, mixHand, STILL, travel} from './body';
import {Face, FACE, mixFace, MOOD} from './face';
import {rng, single} from './geo';
import {Look, Person, Pose, wristFor} from './people';
import {Draw, Toon} from './Shot';
import {K, shared, ToonPipeline, toonMaterial} from './toon';
import {birds, buildWorld, lantern, loafGeo, sack, WIN} from './world';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const cl = (x: number) => Math.min(1, Math.max(0, x));
const sm = (a: number, b: number, x: number) => {const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t);};
const io = (x: number) => {x = cl(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;};
const snap = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2);
const C = td.cuts, WHIP = 0.18, END = [...C.slice(1), td.dur], shotAt = (s: number) => C.filter((c) => s >= c).length - 1;
const NIGHT = [1, 1, 0, 0, 1, 0], WHIPS = [2, 4, 5]; // cuts that whip between day and night

type Cam = {p: THREE.Vector3; t: THREE.Vector3; f: number};
const CAMS: [Cam, Cam][] = [
  [{p: v(1.1, 1.15, 6.2), t: v(-0.35, 1.68, -1), f: 43}, {p: v(0.35, 1.3, 4.5), t: v(-1.0, 1.55, -1), f: 41}],
  [{p: v(-1.62, 1.66, -3.35), t: v(-1.7, 1.55, 0), f: 40}, {p: v(-1.65, 1.68, -2.95), t: v(-1.7, 1.58, 0), f: 38}],
  [{p: v(3.75, 1.7, 4.6), t: v(4.4, 1.55, -0.6), f: 41}, {p: v(4.05, 1.66, 3.35), t: v(4.42, 1.5, -0.6), f: 38}],
  [{p: v(-1.7, 1.75, 5.9), t: v(-2.75, 1.65, -1), f: 41}, {p: v(-2.95, 1.2, 3.5), t: v(-3.14, 1.08, 0), f: 41}],
  [{p: v(-0.2, 1.45, 6.0), t: v(-0.86, 1.62, 0), f: 42}, {p: v(-0.45, 1.5, 5.2), t: v(-0.86, 1.6, 0), f: 40}],
  [{p: v(0.9, 2.35, 7.4), t: v(0.2, 1.75, -1), f: 42}, {p: v(0.3, 1.66, 5.2), t: v(0.14, 1.5, 0), f: 40}],
];
function camAt(s: number, k: number): Cam {
  const [a, b] = CAMS[k], u = (s - C[k]) / (END[k] - C[k]), e = k === 3 ? io(u * 1.7) : k === 5 ? io(u * 1.5) : 0.6 * cl(u) + 0.4 * io(u), c: Cam = {p: a.p.clone().lerp(b.p, e), t: a.t.clone().lerp(b.t, e), f: a.f + (b.f - a.f) * e};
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
  const folk = crowd(mat); folk[0].g.position.x -= 0.5; folk[1].g.position.x -= 0.42; // clear the flower pots and the pointing hand
  const lan = lantern(mat), sk = sack(mat), bd = birds(mat), loaf = single(loafGeo(0.2), mat, K.plain, '#dd9a48'), all = [eliN, eli, nei, naomi, ...boys, ...folk];
  eli.up.add(loaf); scene.add(lan, sk, bd, ...all.map((p) => p.g));
  const setCam = (c: Cam) => {cam.position.copy(c.p); cam.fov = c.f; cam.lookAt(c.t); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);};
  const Y = 0.012, put = (p: Person, x: number, y: number, z: number, ry: number, q: Pose) => {p.g.visible = true; p.g.position.set(x, y + Y, z); p.g.rotation.y = ry; p.pose(q);};
  const blink = (s: number, ...b: number[]) => Math.max(0, ...b.map((x) => 1 - Math.abs(s - x) / 0.08));

  return (s, fps) => {
    const k = shotAt(s), t = s - C[k], night = NIGHT[k], env = td.env[Math.min(td.env.length - 1, Math.round(s * 24))]; shared.uTime.value = s; shared.uNight.value = night;
    const L = (k === 1 ? v(0.5, 0.6, 0.6) : k === 4 ? v(0.35, 0.5, 0.95) : night ? v(0.55, 0.62, 0.35) : k === 3 ? v(0.62, 0.7, 0.5) : k === 2 ? v(-0.55, 0.42, 0.95) : v(-0.5, 0.75, 0.6)).normalize(); shared.uSun.value.copy(L); shared.uMoon.value.set(k === 1 ? 2.93 : k === 4 ? 0.08 : 0.02, k === 1 ? 0.33 : 0.40);
    sun.target.position.set(0, 0, -1); sun.position.copy(sun.target.position).addScaledVector(L, 45); Object.assign(sun.shadow.camera, {left: -11, right: 11, top: 11, bottom: -11, near: k === 2 ? 39 : 1, far: 100}); sun.shadow.camera.updateProjectionMatrix();
    all.forEach((p) => (p.g.visible = false)); lan.visible = sk.visible = false; bd.visible = !night; let glow: THREE.Vector3 | null = null;
    const hang = (p: Person, ring: THREE.Vector3, sw = 0) => {p.g.updateMatrixWorld(true); lan.visible = true; lan.position.copy(p.up.localToWorld(ring.clone())).add(v(0, -0.375, 0)); lan.rotation.set(0, p.g.rotation.y, sw); glow = lan.position.clone().add(v(0, 0.12, 0));};
    const dn = v(0, -1, 0), fwd = v(0, -0.12, 1);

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
      const b0 = td.lines[3] - C[3] + 1.9, on = (a: number) => sm(b0 + a, b0 + a + 0.45, t), down = (w: number) => v(w * 0.24, 0.84, 0.08), sadB: Face = {...MOOD.sad, gazeY: 0.35, lidU: 1.15}, calm: Face = {...FACE, gazeY: -0.6}, w = (i: number) => Math.sin(t * (1.5 + i * 0.35) + i * 2.1);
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
    } else { // the whole village
      const say = td.lines[6] - C[5], shout = sm(say - 0.12, say + 0.1, t), point = snap((t - say + 0.1) / 0.28);
      put(nei, 0.5, 0, 1.4, -0.05 - 0.22 * point, {rh: v(-0.26, 1.15, 0.3).lerp(v(-0.56, 1.60, 0.24), point), rDir: v(-0.2, 1, 0.1).lerp(v(-1, 0.34, 0.15), point), rPalm: v(0.3, 0, 1).lerp(v(0, -1, 0.1), point), rHand: mixHand(HAND.open, HAND.one, point), lh: v(0.26, 1.15 + 0.04 * Math.sin(t * 7), 0.3).lerp(v(0.27, 1.12, 0.26), point), lDir: v(0.2, 1, 0.1), lPalm: v(-0.3, 0, 1), lHand: mixHand(HAND.open, HAND.fist, point), lean: 0.08 * point, twist: 0.05 * Math.sin(t * 5) * (1 - shout), head: [0.05 * env * shout, 0.25 * Math.sin(t * 3.4) * (1 - shout) + 0.12 * shout, 0], face: {...mixFace(MOOD.shock, MOOD.angry, shout), clench: 0, open: shout > 0.3 ? 0.12 + 0.75 * env : 0.35 + 0.35 * Math.abs(Math.sin(t * 9)), blink: blink(t, 0.5)}});
      folk.forEach((p, i) => {const u = snap((t - say - 0.35 - (i % 5) * 0.09) / 0.3), up = i % 4 === 0, side = i % 2 ? 1 : -1, ang: Face = {...MOOD.angry, open: i % 3 ? 0 : 0.35, clench: i % 3 ? 0 : 1}, calm: Face = i % 3 === 0 ? {...MOOD.worried, open: 0.1 + 0.2 * Math.abs(Math.sin(t * 7 + i))} : i % 3 === 1 ? MOOD.suspicious : {...MOOD.shock, open: 0.45};
        p.g.visible = true; p.g.rotation.y = 0.1; p.pose({lh: REST.lh.clone(), rh: up ? REST.rh.clone().lerp(v(-0.3, 1.62 + 0.05 * Math.sin(t * 14 + i), 0.18), u) : i % 3 === 1 ? v(-0.05, 1.32, 0.27) : REST.rh, rDir: up ? v(0, -1, 0.1).lerp(v(0, 1, 0.1), u) : i % 3 === 1 ? v(0.5, 0.85, 0) : undefined, rPalm: up ? v(1, 0, 0) : i % 3 === 1 ? v(0.4, 0, -1) : undefined, rHand: up ? HAND.fist : HAND.relaxed, head: [0.03 * Math.sin(t * 4 + i * 2), side * 0.5 * (1 - u) + 0.3 * u + 0.05 * Math.sin(t * 3 + i), 0], face: mixFace(calm, ang, cl(u))});});
    }
    bd.children.forEach((o, i) => {const q = s * 1.6 + i * 1.7; o.position.set(-7 + (q * 1.5) % 15, 10.5 + Math.sin(i * 3) * 1.6, -13 - (i % 4) * 2); o.rotation.y = 1.4; const f = Math.sin(s * 11 + i * 2) * 0.55; o.children[0].rotation.z = -f; o.children[1].rotation.z = f;});
    const p0 = s - 1 / fps, prev = setCam(camAt(p0 >= 0 && shotAt(p0) === k ? p0 : s + 1 / fps, k)); setCam(camAt(s, k)); pipe.render(scene, cam, prev, glow);
  };
}
export const Thief: React.FC = () => <AbsoluteFill style={{background: '#000'}}><Toon make={make} /><Audio src={staticFile('thief.wav')} /></AbsoluteFill>;
