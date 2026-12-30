// Portrait sheet: one still per frame, to judge faces up close. frame = row * 4 + angle; see ROWS.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import * as THREE from 'three';
import {gait, HAND} from './body';
import {Face, FACE, MOOD} from './face';
import {Look, Person} from './people';
import {Draw, Toon} from './Shot';
import {shared, ToonPipeline, toonMaterial} from './toon';
import {buildWorld} from './world';
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const LOOKS: Look[] = [
  {robe: '#ead9b4', tunic: '#fbe9c4', sash: '#b4532e', vneck: true, open: false, skin: '#c17a48', palm: '#dda274', beard: '#2b1712', hair: '#2b1712', band: '#f1e4cb', detail: 2, old: 0.25, skull: 'man', len: 0.6},
  {robe: '#1f8f7a', tunic: '#fbe9c4', sash: '#e0a040', shoes: '#8a4a28', trousers: '#f6ecd8', skin: '#b87446', palm: '#dda274', beard: '#2a1a16', turban: '#fdf1d6', turban2: '#1f8f7a', detail: 2, old: 0.5, skull: 'lean', len: 1},
  {robe: '#5f7a3a', tunic: '#fbe9c4', sash: '#8a5a3c', skin: '#b87a50', palm: '#dda274', beard: '#efe6da', turban: '#fdf1d6', turban2: '#c98f4a', detail: 2, old: 1, skull: 'man', len: 2},
  {robe: '#6d4aa0', tunic: '#fbe9c4', sash: '#e0b040', skin: '#8f5a38', palm: '#c98f66', shoes: '#a33a2a', trousers: '#e8d8b8', beard: '#1f1212', turban: '#e8a33a', turban2: '#b03a6a', detail: 2, old: 0.35, skull: 'heavy', len: 0.8, fat: 1.12},
  {robe: '#4f8f6a', tunic: '#f6e7c8', sash: '#c98f4a', skin: '#c48655', palm: '#d9a274', hood: '#f3e2c4', open: false, lashes: true, old: 0.05, fat: 0.9, detail: 2},
  {robe: '#d98a3c', tunic: '#f6e7c8', sash: '#8a5a3c', skin: '#b87a4c', palm: '#d9a274', hair: '#2a1712', open: false, old: 0, fat: 0.95, detail: 2, size: 0.66, big: 1.28},
];
const N = MOOD.neutral, mild = (m: Face, a: number): Face => Object.fromEntries((Object.keys(FACE) as (keyof Face)[]).map((k) => [k, FACE[k] + (m[k] - FACE[k]) * a])) as Face;
const ROWS: Face[][] = [[N, MOOD.sad, MOOD.cry, MOOD.shock], [mild(MOOD.happy, 0.7), N, MOOD.suspicious, MOOD.worried], [N, MOOD.happy, MOOD.worried, MOOD.sad], [MOOD.angry, MOOD.laugh, N, MOOD.shock], [mild(MOOD.happy, 0.8), N, MOOD.sad, MOOD.worried], [MOOD.happy, N, MOOD.shock, MOOD.sad]];
const TURN = [0.12, 0.72, -0.62, 1.45];
const FULL = LOOKS.length * 8; // then full bodies: standing, walking, seen from the side
export const castFrames = FULL + LOOKS.length * 3;
function make(canvas: HTMLCanvasElement, w: number, h: number, ss: number): Draw {
  const pipe = new ToonPipeline(canvas, w, h, ss), scene = new THREE.Scene(), mat = toonMaterial(), cam = new THREE.PerspectiveCamera(24, w / h, 0.1, 200);
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.015; scene.add(sun, sun.target, buildWorld(mat));
  const L = v(0.75, 0.62, 0.62).normalize(); sun.target.position.set(0, 0, -2); sun.position.copy(sun.target.position).addScaledVector(L, 45); Object.assign(sun.shadow.camera, {left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 100}); sun.shadow.camera.updateProjectionMatrix();
  const cast = LOOKS.map((l) => {const p = new Person(mat, l); p.g.position.set(1.1, 0, 0.6); scene.add(p.g); return p;});
  return (s, fps) => {
    const f = Math.round(s * fps);
    if (f >= FULL) {
      const r = Math.floor((f - FULL) / 3), k = (f - FULL) % 3, p = cast[r], sz = LOOKS[r].size ?? 1; shared.uTime.value = 0.4; shared.uNight.value = 0; shared.uSun.value.copy(L); cast.forEach((q, i) => (q.g.visible = i === r)); p.time = 0.7; p.g.rotation.y = [0.3, 0.7, 1.35][k];
      p.pose({lh: k === 1 ? v(0.2, 1.05, 0.28) : v(0.25, 0.86, 0.1), rh: k === 0 ? v(-0.1, 1.08, 0.27) : v(-0.25, 0.86, 0.1), lDir: v(0, k === 1 ? 0.3 : -1, k === 1 ? 1 : 0.15), rDir: k === 0 ? v(0.9, 0.3, 0.1) : v(0, -1, 0.15), lPalm: k === 1 ? v(0, 1, -0.2) : undefined, rPalm: k === 0 ? v(0.1, 0, -1) : undefined, lHand: k === 1 ? HAND.offer : HAND.relaxed, rHand: HAND.relaxed, gait: k ? gait(0.38 * (k + 0.55), 0.38, 6) : undefined, head: [0.02, 0.1, 0], face: k === 1 ? MOOD.happy : N});
      const c = 0.88 * sz; cam.position.set(1.1, c + 0.25, 0.6 + 5.6 * sz ** 0.9); cam.lookAt(1.1, c, 0.6); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); pipe.render(scene, cam, new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), null); return;
    }
    const night = f >= LOOKS.length * 4, q = f % (LOOKS.length * 4), r = q >> 2, a = q % 4; shared.uTime.value = 0.4; shared.uNight.value = night ? 1 : 0; shared.uSun.value.copy(L);
    cast.forEach((p, i) => (p.g.visible = i === r)); const p = cast[r], sz = LOOKS[r].size ?? 1; p.time = 0.7; p.g.rotation.y = TURN[a] * 0.6;
    p.pose({lh: v(0.25, 0.84, 0.1), rh: v(-0.25, 0.84, 0.1), lDir: v(0, -1, 0.15), rDir: v(0, -1, 0.15), lHand: HAND.relaxed, rHand: HAND.relaxed, head: [a === 2 ? 0.12 : 0.02, TURN[a] * 0.4, a === 1 ? 0.05 : 0], face: ROWS[r][a]});
    const y = 1.6 * sz; cam.position.set(1.1, y + 0.02, 2.75); cam.lookAt(1.1, y - 0.02, 0.6); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const pv = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    pipe.render(scene, cam, pv, night ? v(0.55, y - 0.35, 1.3) : null);
  };
}
export const Cast: React.FC = () => <AbsoluteFill style={{background: '#000'}}><Toon make={make} /></AbsoluteFill>;
