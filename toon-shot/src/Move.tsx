// Movement test: a full-body walk with a staff, then a counting hand.
import React from 'react';
import {AbsoluteFill, Audio, staticFile} from 'remotion';
import * as THREE from 'three';
import mv from './move.json';
import {gait, HAND, HandPose, mixHand, travel} from './body';
import {Batch, M} from './geo';
import {markTracked, Person, wristFor} from './people';
import {Draw, Toon} from './Shot';
import {FACE, MOOD} from './face';
import {K, shared, ToonPipeline, toonMaterial} from './toon';
import {birds, buildWorld, jarGeo} from './world';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const sm = (a: number, b: number, x: number) => {const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t);};
const D = mv.steps * mv.step, X0 = -3.6, Z = 2.0;
const COUNT: HandPose[] = [HAND.fist, HAND.one, HAND.two, HAND.three, HAND.four, HAND.open];

function make(canvas: HTMLCanvasElement, w: number, h: number, ss: number): Draw {
  const pipe = new ToonPipeline(canvas, w, h, ss), scene = new THREE.Scene(), mat = toonMaterial(), cam = new THREE.PerspectiveCamera(40, w / h, 0.1, 200);
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.018; scene.add(sun, sun.target, buildWorld(mat));
  const hero = new Person(mat, {robe: '#e2652c', tunic: '#fbe9c4', sash: '#1f8f86', skin: '#c07a4c', palm: '#dda274', beard: '#fbf3e4', beardDark: '#b9a5ae', turban: '#fdf1d6', turban2: '#e2652c', detail: 2, old: 0.8});
  const lady = new Person(mat, {robe: '#7b3f98', tunic: '#f3d9a8', sash: '#efb43c', skin: '#8a4f34', palm: '#b57a58', hood: '#efb43c', open: false, lashes: true, old: 0}), jar = new Batch().add(jarGeo(), M(0, 0, 0, 0, 0, 0, 0.85), K.plain, '#c8553a').mesh(mat); jar.position.set(0, 1.93, 0); lady.up.add(jar);
  const staff = new Batch().add(new THREE.CylinderGeometry(0.019, 0.015, 1.5, 10, 8), M(0, 0.75, 0), K.wood, '#8a4a2c').add(new THREE.SphereGeometry(0.032, 12, 10), M(0, 1.5, 0), K.wood, '#a8623a').mesh(mat), bd = birds(mat);
  hero.tracked = true; markTracked(staff); scene.add(hero.g, lady.g, staff, bd);
  const camAt = (s: number, shot: number) => {
    if (shot === 0) {const d = travel(s, mv.walkT, D), x = X0 + d; cam.position.set(x + 1.15 + s * 0.06, 1.15 + 0.05 * s, Z + 4.7 - s * 0.10); cam.fov = 34; cam.lookAt(x + 0.18, 1.02, Z);}
    else {const u = (s - mv.cut) / (mv.dur - mv.cut); cam.position.set(1.60 - 0.05 * u, 1.62, 2.12 - 0.16 * u); cam.fov = 36; cam.lookAt(1.235, 1.45, 0.4);}
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  };
  return (s, fps) => {
    const shot = s < mv.cut ? 0 : 1; shared.uTime.value = s; shared.uNight.value = 0; const L = (shot ? v(0.75, 0.62, 0.62) : v(0.45, 0.72, 0.62)).normalize(); shared.uSun.value.copy(L);
    const blink = (c: number) => Math.max(0, 1 - Math.abs(s - c) / 0.09); lady.g.visible = !shot; staff.visible = !shot;
    if (shot === 0) {
      const d = travel(s, mv.walkT, D), G = gait(d, mv.step, mv.steps); hero.g.position.set(X0 + d, 0, Z); hero.g.rotation.y = Math.PI / 2;
      // staff behaves like a third foot, stepping with the left leg
      const f = G.feet[0], tip = v(-0.33, f.lift * 1.3, f.z + 0.34), at = v(-0.29, 1.04 + f.lift * 0.5 + G.bob, 0.38 + f.z * 0.3), up = at.clone().sub(tip).normalize(), fwd = v(0.05, -0.05, 1), palm = v(1, 0, 0);
      fwd.addScaledVector(up, -fwd.dot(up)).normalize(); palm.crossVectors(up, fwd); const lz = G.feet[1].z * 0.62;
      // hands are posed in the leaning upper-body frame
      hero.pose({gait: G, lean: 0.07, lh: v(0.225, 0.80 + lz * lz * 0.5, 0.07 + lz), lPalm: v(-1, 0, -0.35), lHand: HAND.relaxed, rh: wristFor(at, fwd, palm), rDir: fwd, rPalm: palm, rHand: HAND.grip, head: [0.03 + 0.02 * Math.cos((d / mv.step) * 2 * Math.PI), -0.22 * sm(1.6, 2.2, s) * (1 - sm(3.4, 4.0, s)), 0], face: {...FACE, smile: 0.45, brow: 0.2, blink: Math.max(blink(1.2), blink(3.1)), gazeX: -0.4 * sm(1.6, 2.2, s) * (1 - sm(3.4, 4.0, s))}});
      hero.g.updateMatrixWorld(true); const top = hero.up.localToWorld(at.clone()), foot = hero.g.localToWorld(tip.clone()); staff.position.copy(foot); staff.quaternion.setFromUnitVectors(v(0, 1, 0), top.sub(foot).normalize());
      const ld = travel(s + 1, 9, 6.84), lg = gait(ld, 0.38, 18), a = lg.feet[0].z * 0.55; lady.g.position.set(2.2 - ld, 0, -2.6); lady.g.rotation.y = -Math.PI / 2;
      lady.pose({gait: lg, lh: v(0.2, 1.86, 0.05), lDir: v(-0.2, 1, 0), lPalm: v(-1, 0, 0), lHand: HAND.offer, rh: v(-0.22, 0.82, 0.07 + a), rHand: HAND.relaxed, face: MOOD.happy});
    } else {
      let k = 0; mv.beats.forEach((b) => (k += sm(b - 0.09, b + 0.09, s))); const i = Math.min(4, Math.floor(k)), hp = mixHand(COUNT[i], COUNT[i + 1], k - i), pulse = Math.max(0, ...mv.beats.map((b) => 1 - Math.abs(s - b - 0.05) / 0.14));
      hero.g.position.set(1.1, 0, 0.4); hero.g.rotation.y = 0.22;
      hero.pose({lh: v(0.29, 1.30 + 0.018 * pulse, 0.27), lDir: v(0.06, 1, 0.06), lPalm: v(-0.25, 0.05, 1), lHand: hp, rh: v(-0.25, 0.82, 0.08), rHand: HAND.relaxed, twist: 0.03 * Math.sin(s * 1.3), head: [0.03 + 0.05 * pulse, 0.12, 0.05], face: {...FACE, gazeX: 0.55 - 0.45 * sm(6.9, 7.2, s), blink: blink(5.0) + blink(6.95), smile: 0.3 + 0.6 * sm(7.0, 7.3, s), brow: 0.2 + 0.6 * pulse, mouth: pulse * 0.5}});
    }
    bd.children.forEach((o, i) => {const t = s * 1.6 + i * 1.7; o.position.set(-9 + t * 1.5 + (i % 3), 9.5 + Math.sin(i * 3) * 1.6, -13 - (i % 4) * 2); o.rotation.y = 1.4; const f = Math.sin(s * 11 + i * 2) * 0.55; o.children[0].rotation.z = -f; o.children[1].rotation.z = f;});
    const wide = shot ? 8 : 15; sun.target.position.set(shot ? 0 : hero.g.position.x, 0, shot ? -2 : -5); sun.position.copy(sun.target.position).addScaledVector(L, 45); Object.assign(sun.shadow.camera, {left: -wide, right: wide, top: wide, bottom: -wide, near: 1, far: 100}); sun.shadow.camera.updateProjectionMatrix();
    const q = s - 1 / fps, prev = camAt(q >= 0 && (q < mv.cut ? 0 : 1) === shot ? q : s + 1 / fps, shot); camAt(s, shot); pipe.render(scene, cam, prev, null, shot ? undefined : v(travel(s, mv.walkT, D) - travel(q >= 0 ? q : s + 1 / fps, mv.walkT, D), 0, 0));
  };
}
export const Move: React.FC = () => <AbsoluteFill style={{background: '#000'}}><Toon make={make} /><Audio src={staticFile('move.wav')} /></AbsoluteFill>;
