// Page pictures for Parable Street: a square profile picture (reads inside a circle) and a Facebook cover.
// Cover: phones show about all of it, computers only the middle 607 rows, so names and faces stay inside that band.
import React from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {HAND, HandPose} from './body';
import {MOOD} from './face';
import {Batch, M} from './geo';
import {MICAH, TOBIAS} from './Pebble';
import {donkey, jar, pebble} from './pebbleProps';
import {Look, Person, Pose} from './people';
import {Draw, Toon} from './Shot';
import {K, shared, ToonPipeline, toonMaterial} from './toon';
import {birds, buildWorld} from './world';
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const TELLER: Look = {robe: '#e8842e', tunic: '#fbeed2', sash: '#2f7f7a', skin: '#b87a50', palm: '#dda274', beard: '#f7f0e4', hair: '#efe6da', band: '#c8402f', vneck: true, open: true, detail: 2, old: 0.8, skull: 'man', len: 2};
const PINCH: HandPose = {c: [0.60, 0.68, 0.45, 0.35], spread: 0.15, thumb: 0.8}, REST = {lh: v(0.24, 0.84, 0.1), rh: v(-0.24, 0.84, 0.1)};
function stage(canvas: HTMLCanvasElement, w: number, h: number, ss: number, L: THREE.Vector3) {
  const pipe = new ToonPipeline(canvas, w, h, ss), scene = new THREE.Scene(), mat = toonMaterial(), cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 200), sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.016; L.normalize(); sun.target.position.set(1, 0, -1); sun.position.copy(sun.target.position).addScaledVector(L, 45); Object.assign(sun.shadow.camera, {left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 100}); scene.add(sun, sun.target);
  const put = (p: Person, x: number, z: number, ry: number, q: Pose) => {p.g.position.set(x, 0.012, z); p.g.rotation.y = ry; p.pose(q); p.g.updateMatrixWorld(true);};
  const shoot = (p: THREE.Vector3, t: THREE.Vector3, f: number) => {shared.uTime.value = 0.4; shared.uNight.value = 0; shared.uSun.value.copy(L); cam.position.copy(p); cam.fov = f; cam.lookAt(t); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); pipe.render(scene, cam, new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), null);};
  return {scene, mat, put, shoot};
}
function avatar(c: HTMLCanvasElement, w: number, h: number, ss: number): Draw {
  const {scene, mat, put, shoot} = stage(c, w, h, ss, v(-0.5, 0.5, 0.9)), p = new Person(mat, TELLER), b = new Batch(), n = 12;
  for (let i = 0; i < n * 2; i++) {const a = (i / (n * 2)) * Math.PI * 2 + 0.06, d = Math.PI * 2 / (n * 2), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, Math.cos(a) * 9, Math.sin(a) * 9, 0, Math.cos(a + d) * 9, Math.sin(a + d) * 9, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1], 2)); g.setIndex([0, 1, 2]); b.add(g, M(0, 1.55, -4), K.puff, i % 2 ? '#1f9a94' : '#167b7c');}
  scene.add(b.mesh(mat), p.g);
  return () => {put(p, 0, 0, 0.12, {lh: v(0.235, 1.46, 0.30), lDir: v(0.05, 1, 0.05), lPalm: v(-0.35, 0, 1), lHand: HAND.one, rh: v(-0.2, 1.0, 0.2), head: [0.0, -0.04, -0.07], face: {...MOOD.happy, open: 0.28, browOut: 0.9, browIn: 0.6, lidU: 0.95, gazeX: -0.05}}); shoot(v(0.06, 1.66, 3.0), v(0.075, 1.60, 0), 16);};
}
function banner(c: HTMLCanvasElement, w: number, h: number, ss: number): Draw {
  const {scene, mat, put, shoot} = stage(c, w, h, ss, v(-0.55, 0.72, 0.75)), mk = (l: Look) => {const p = new Person(mat, l); scene.add(p.g); return p;}, dn = v(0, -1, 0);
  const teller = mk(TELLER), micah = mk(MICAH), tobias = mk(TOBIAS), naomi = mk({robe: '#7a5a9a', tunic: '#f6e7c8', sash: '#e0a63c', skin: '#c08455', palm: '#e0ab80', hood: '#f1dcc0', open: false, lashes: true, old: 0.1, fat: 0.92, size: 0.96, detail: 2}), baker = mk({robe: '#4f8f6a', tunic: '#f6e7c8', sash: '#c8402f', skin: '#8a4f34', palm: '#c08a68', beard: '#1f141c', turban: '#e8c25a', turban2: '#8a5a3c', skull: 'heavy', fat: 1.12, old: 0.4, detail: 2});
  const asa = mk({robe: '#6f9f4a', tunic: '#f6e7c8', sash: '#8a5a3c', skin: '#a96b42', palm: '#d9a274', hair: '#2a1712', size: 0.7, big: 1.24, open: false, old: 0, fat: 0.95, detail: 2}), girl = mk({robe: '#d9775a', tunic: '#f6e7c8', sash: '#c98f4a', skin: '#c4885a', palm: '#d9a274', hair: '#5a3420', lashes: true, skull: 'child', size: 0.66, big: 1.24, open: false, old: 0, fat: 0.95, detail: 2});
  const dk = donkey(mat), jr = jar(mat), pb = pebble(mat, 7, 0.032), bd = birds(mat); scene.add(buildWorld(mat, true), dk.g, jr.g, pb, bd);
  return () => {
    put(teller, 1.4, 1.35, 0, {lh: v(0.46, 1.36, 0.30), rh: v(-0.46, 1.36, 0.30), lDir: v(0.5, 0.6, 0.5), rDir: v(-0.5, 0.6, 0.5), lPalm: v(-0.2, 0.5, 1), rPalm: v(0.2, 0.5, 1), lHand: HAND.open, rHand: HAND.open, head: [-0.02, 0, 0.04], face: {...MOOD.happy, open: 0.4, browOut: 0.8}});
    put(micah, 0.15, 0.95, 0.28, {rh: v(-0.17, 1.08, 0.30), rDir: v(0.5, 0.2, 0.8), rPalm: v(1, 0.2, 0), rHand: HAND.offer, lh: v(0.27, 1.40, 0.32), lDir: v(-0.12, 1, 0.12), lPalm: v(-0.45, 0.05, 1), lHand: PINCH, head: [0, 0.1, 0.05], face: {...MOOD.suspicious, corner: 0.35, gazeX: 0.8}}); jr.fill(1.3); jr.g.position.copy(micah.up.localToWorld(v(-0.02, 0.90, 0.36))); pb.position.copy(micah.hands[0].localToWorld(v(-0.027, 0.106, 0.074)));
    put(naomi, -1.35, 0.75, 0.35, {...REST, lh: v(0.13, 1.1, 0.28), rh: v(-0.13, 1.1, 0.28), lDir: v(-0.8, 0.3, 0.3), rDir: v(0.8, 0.3, 0.3), lHand: HAND.offer, rHand: HAND.offer, head: [0, 0.15, 0.06], face: {...MOOD.happy, open: 0.1}});
    put(asa, -0.62, 1.55, 0.3, {lh: REST.lh, rh: v(-0.32, 1.82, 0.12), rDir: v(-0.2, 1, 0.05), rPalm: v(0, 0, 1), rHand: HAND.open, head: [-0.08, 0, 0.1], face: MOOD.laugh});
    dk.g.position.set(3.05, 0, 0.75); dk.g.rotation.y = -0.45; dk.pose(0.3, 1, {yaw: 0.25, pitch: 0.05, tilt: 0.05, gazeX: -0.3});
    put(tobias, 3.55, 1.0, -0.28, {rh: v(-0.32, 1.32, 0.28), rDir: v(-0.75, 0, 0.5), rPalm: dn, rHand: HAND.offer, lh: v(0.36, 1.55, 0.22), lDir: v(0.35, 1, 0.1), lPalm: v(-0.2, 0, 1), lHand: HAND.open, head: [-0.03, 0.05, -0.08], face: {...MOOD.laugh, open: 0.45}});
    put(girl, 2.25, 1.6, -0.2, {lh: v(0.1, 1.25, 0.28), rh: v(-0.1, 1.25, 0.28), lDir: v(-0.5, 0.8, 0.2), rDir: v(0.5, 0.8, 0.2), lPalm: v(-1, 0, 0), rPalm: v(1, 0, 0), lHand: HAND.offer, rHand: HAND.offer, head: [-0.12, 0.3, 0.08], face: MOOD.happy});
    put(baker, 4.45, 0.7, -0.4, {...REST, lh: v(0.12, 1.08, 0.3), rh: v(-0.12, 1.12, 0.3), lDir: v(-0.9, 0.2, 0.2), rDir: v(0.9, 0.2, 0.2), lPalm: v(0, 0, -1), rPalm: v(0, 0, -1), lHand: HAND.offer, rHand: HAND.offer, head: [0.02, -0.15, 0], face: {...MOOD.happy, open: 0}});
    bd.children.forEach((o, i) => {o.position.set(-6 + i * 2.6, 9.5 + (i % 3), -14); o.rotation.y = 1.4; o.children[0].rotation.z = -0.3; o.children[1].rotation.z = 0.3;});
    shoot(v(1.4, 1.75, 7.6), v(1.4, 1.72, 0), 32);
  };
}
const ink = '#2a0f26', ring = (r: number, d: number) => Array.from({length: 24}, (_, k) => `${(Math.cos(k * Math.PI / 12) * r).toFixed(1)}px ${(Math.sin(k * Math.PI / 12) * r).toFixed(1)}px 0 ${ink}`).concat(Array.from({length: d}, (_, i) => `0 ${r + i}px 0 ${ink}`)).join(',');
const Font = () => <style>{`@font-face{font-family:Brand;src:url(${staticFile('brand.woff2')}) format('woff2');font-display:block}`}</style>;
const line: React.CSSProperties = {position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: 'Brand', whiteSpace: 'nowrap'};
export const Avatar: React.FC = () => <AbsoluteFill style={{background: '#167b7c'}}><Toon make={avatar} /></AbsoluteFill>;
export const Banner: React.FC = () => {
  const guide = useCurrentFrame() === 1; // frame 1 marks the part a computer shows
  return <AbsoluteFill style={{background: '#000'}}><Font /><Toon make={banner} />
    <div style={{...line, top: 172, fontSize: 150, lineHeight: 1, letterSpacing: 2, color: '#ffce4f', textShadow: ring(8, 10)}}>PARABLE STREET</div>
    <div style={{...line, top: 326, fontSize: 42, lineHeight: 1, letterSpacing: 1, color: '#fffaf0', textShadow: ring(5, 4)}}>Little stories that open up the Bible</div>
    {guide ? <div style={{position: 'absolute', left: 0, right: 0, top: 158, height: 607, boxShadow: '0 0 0 400px rgba(0,0,0,.6)'}} /> : null}
  </AbsoluteFill>;
};
