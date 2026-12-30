// Expression test: a turn to show the turban, then eight emotions acted with face, head and hands.
import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import cfg from './faces.json';
import {HAND, HandPose, mixHand} from './body';
import {Face, mixFace, MOOD} from './face';
import {Person} from './people';
import {captionShadow, Draw, Toon} from './Shot';
import {shared, ToonPipeline, toonMaterial} from './toon';
import {buildWorld} from './world';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const sm = (a: number, b: number, x: number) => {const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t);};
/** quick settle with a small overshoot, so changes of mood snap like hand-drawn acting */
const snap = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2);
export const facesDur = cfg.turn + cfg.each * cfg.order.length + cfg.tail;

type Act = {face: Face; head: [number, number, number]; lean: number; twist: number; lh: THREE.Vector3; lDir: THREE.Vector3; lPalm: THREE.Vector3; lHand: HandPose; rh: THREE.Vector3; rDir: THREE.Vector3; rPalm: THREE.Vector3; rHand: HandPose};
const REST: Act = {face: MOOD.neutral, head: [0.02, 0, 0], lean: 0, twist: 0, lh: v(0.25, 0.84, 0.1), lDir: v(0, -1, 0.15), lPalm: v(-1, 0, 0), lHand: HAND.relaxed, rh: v(-0.25, 0.84, 0.1), rDir: v(0, -1, 0.15), rPalm: v(1, 0, 0), rHand: HAND.relaxed};
const A = (p: Partial<Act>): Act => ({...REST, ...p});
const ACT: Record<string, Act> = {
  happy: A({face: MOOD.happy, head: [-0.03, 0.05, 0.08], lh: v(0.28, 1.24, 0.27), lDir: v(0.25, 0.95, 0.15), lPalm: v(-0.35, 0.3, 1), lHand: HAND.open}),
  laugh: A({face: MOOD.laugh, head: [-0.2, 0.05, -0.06], lean: -0.08, rh: v(-0.05, 1.04, 0.25), rDir: v(0.95, 0.1, 0.2), rPalm: v(0.1, 0, -1), rHand: HAND.offer}),
  suspicious: A({face: MOOD.suspicious, head: [0.08, -0.22, 0.08], lean: 0.05, rh: v(-0.09, 1.3, 0.265), rDir: v(0.5, 0.8, 0), rPalm: v(0.35, -0.1, -1), rHand: {...HAND.relaxed, c: [0.25, 0.5, 0.6, 0.65]}}),
  worried: A({face: MOOD.worried, head: [0.05, 0.14, -0.07], lean: 0.04, lh: v(0.07, 1.17, 0.29), lDir: v(-0.75, 0.6, 0.05), lPalm: v(-0.2, -0.3, -1), lHand: HAND.offer, rh: v(-0.09, 1.13, 0.255), rDir: v(0.8, 0.55, 0.05), rPalm: v(0.2, -0.3, -1), rHand: HAND.offer}),
  shock: A({face: MOOD.shock, head: [-0.1, 0, 0], lean: -0.1, lh: v(0.265, 1.3, 0.27), lDir: v(0.1, 1, 0), lPalm: v(-0.3, 0, 1), lHand: HAND.open, rh: v(-0.265, 1.3, 0.27), rDir: v(-0.1, 1, 0), rPalm: v(0.3, 0, 1), rHand: HAND.open}),
  angry: A({face: MOOD.angry, head: [0.13, 0.04, 0], lean: 0.12, lh: v(0.24, 1.25, 0.30), lDir: v(-0.1, 1, 0.1), lPalm: v(-1, 0, 0.35), lHand: HAND.fist}),
  sad: A({face: MOOD.sad, head: [0.2, -0.08, -0.07], lean: 0.07, rh: v(-0.09, 1.19, 0.25), rDir: v(0.85, 0.5, 0), rPalm: v(0.1, 0, -1), rHand: HAND.offer}),
  cry: A({face: MOOD.cry, head: [0.12, 0.05, 0.08], lean: 0.05, rh: v(-0.09, 1.19, 0.25), rDir: v(0.85, 0.5, 0), rPalm: v(0.1, 0, -1), rHand: HAND.offer}),
};
const lv = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t);
const mixAct = (a: Act, b: Act, t: number, tf: number): Act => ({face: mixFace(a.face, b.face, tf), head: a.head.map((q, i) => q + (b.head[i] - q) * t) as Act['head'], lean: a.lean + (b.lean - a.lean) * t, twist: a.twist + (b.twist - a.twist) * t, lh: lv(a.lh, b.lh, t), lDir: lv(a.lDir, b.lDir, t), lPalm: lv(a.lPalm, b.lPalm, t), lHand: mixHand(a.lHand, b.lHand, Math.min(1, t)), rh: lv(a.rh, b.rh, t), rDir: lv(a.rDir, b.rDir, t), rPalm: lv(a.rPalm, b.rPalm, t), rHand: mixHand(a.rHand, b.rHand, Math.min(1, t))});

function make(canvas: HTMLCanvasElement, w: number, h: number, ss: number): Draw {
  const pipe = new ToonPipeline(canvas, w, h, ss), scene = new THREE.Scene(), mat = toonMaterial(), cam = new THREE.PerspectiveCamera(34, w / h, 0.1, 200);
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.015; scene.add(sun, sun.target, buildWorld(mat));
  const hero = new Person(mat, {robe: '#e2652c', tunic: '#fbe9c4', sash: '#1f8f86', skin: '#c07a4c', palm: '#dda274', beard: '#fbf3e4', beardDark: '#b9a5ae', turban: '#fdf1d6', turban2: '#e2652c', detail: 2, old: 0.8}); hero.g.position.set(1.1, 0, 0.6); scene.add(hero.g);
  const L = v(0.75, 0.62, 0.62).normalize(); sun.target.position.set(0, 0, -2); sun.position.copy(sun.target.position).addScaledVector(L, 45); Object.assign(sun.shadow.camera, {left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 100}); sun.shadow.camera.updateProjectionMatrix();
  const camAt = (s: number) => {const u = s / facesDur; cam.position.set(1.28 - 0.06 * u, 1.60, 2.88 - 0.24 * u); cam.lookAt(1.1, 1.46, 0.6); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);};
  return (s, fps) => {
    shared.uTime.value = s; shared.uNight.value = 0; shared.uSun.value.copy(L); hero.time = s;
    const x = (s - cfg.turn) / cfg.each, i = Math.min(cfg.order.length - 1, Math.floor(x)), t = (s - cfg.turn) - i * cfg.each; let a = REST;
    if (x >= 0) a = mixAct(i ? ACT[cfg.order[i - 1]] : REST, ACT[cfg.order[i]], snap(t / 0.32), sm(0.02, 0.2, t));
    const mood = x >= 0 ? cfg.order[i] : 'none', on = sm(0.25, 0.4, t), f = {...a.face}, hd = [...a.head] as Act['head'], lh = a.lh.clone();
    // life on top of the pose
    if (mood === 'laugh') {const q = Math.sin(t * 27) * on; hd[0] += q * 0.035; f.open += q * 0.13; a.lean += q * 0.012;}
    if (mood === 'angry') {const q = Math.sin(t * 55) * on; lh.x += q * 0.005; lh.y += Math.sin(t * 16) * 0.02 * on; hd[1] += q * 0.006;}
    if (mood === 'cry') {const q = Math.abs(Math.sin(t * 9)) * on; hd[0] += q * 0.03; f.open += q * 0.1; f.tear = sm(0.05, 0.7, t);}
    if (mood === 'worried') f.gazeX = -0.6 + 1.2 * sm(0.55, 0.65, t);
    if (mood === 'shock') hd[1] += Math.sin(t * 40) * 0.008 * on;
    const blinks = [0.95, cfg.turn - 0.02, ...cfg.order.map((_, k) => cfg.turn + k * cfg.each + (k === 4 ? -9 : 0.03))]; f.blink = Math.max(0, ...blinks.map((b) => 1 - Math.abs(s - b) / 0.075));
    hero.g.rotation.y = 0.12 + 2.35 * (1 - sm(0.25, cfg.turn - 0.1, s)); hd[1] += -0.35 * Math.sin(Math.PI * sm(0.25, cfg.turn - 0.1, s));
    hero.pose({...a, lh, head: hd, face: f, twist: a.twist + 0.015 * Math.sin(s * 2)});
    const q = s - 1 / fps, prev = camAt(q >= 0 ? q : s + 1 / fps); camAt(s); pipe.render(scene, cam, prev, null);
  };
}
const Label: React.FC = () => {
  const s = useCurrentFrame() / 24, i = Math.floor((s - cfg.turn) / cfg.each); if (i < 0) return null; const k = Math.min(i, cfg.label.length - 1), e = snap((s - cfg.turn - k * cfg.each) / 0.2);
  return <div style={{position: 'absolute', left: 0, right: 0, top: 1610, textAlign: 'center', fontFamily: 'Cap', fontWeight: 900, fontSize: 104, color: '#ffce4f', textShadow: captionShadow, opacity: Math.min(1, e * 2), transform: `scale(${0.7 + 0.3 * e})`}}>{cfg.label[k]}</div>;
};
export const Faces: React.FC = () => <AbsoluteFill style={{background: '#000'}}><style>{`@font-face{font-family:Cap;font-weight:900;src:url(${staticFile('caption.woff2')}) format('woff2');font-display:block}`}</style><Toon make={make} /><Label /><Audio src={staticFile('faces.wav')} /></AbsoluteFill>;
