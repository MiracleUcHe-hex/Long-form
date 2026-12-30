import React, {useEffect, useRef, useState} from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, getInputProps, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import timing from './timing.json';
import {Batch, M} from './geo';
import {birds, buildWorld, bucket, jarGeo, lantern} from './world';
import {Person, wristFor} from './people';
import {gait, HAND, mixHand, travel} from './body';
import {FACE, MOOD, mixFace} from './face';
import {K, shared, ToonPipeline, toonMaterial} from './toon';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const sm = (a: number, b: number, x: number) => {const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t);};
const io = (x: number) => {x = Math.min(1, Math.max(0, x)); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;};
const {cut1, cut2, dur, words} = timing;
const WHIP = 0.2; // seconds either side of the cut

type Cam = {p: THREE.Vector3; t: THREE.Vector3; f: number};
const lerpCam = (a: Cam, b: Cam, k: number): Cam => ({p: a.p.clone().lerp(b.p, k), t: a.t.clone().lerp(b.t, k), f: a.f + (b.f - a.f) * k});
const spin = (c: Cam, yaw: number): Cam => ({...c, t: c.t.clone().sub(c.p).applyAxisAngle(v(0, 1, 0), yaw).add(c.p)});
function cameraAt(s: number, shot: number): Cam {
  if (shot === 0) {
    const q = Math.min(1, s / (cut1 + 0.3)), k = 0.35 * q + 0.65 * io(q), c = lerpCam({p: v(3.6, 7.6, 15), t: v(-0.5, 5.3, -14), f: 43}, {p: v(1.5, 1.95, 6.9), t: v(0.2, 1.30, 0), f: 44}, k);
    return spin(c, -1.5 * Math.max(0, (s - (cut1 - WHIP)) / WHIP) ** 3);
  }
  if (shot === 1) {
    const u = (s - cut1) / (cut2 - cut1), c = lerpCam({p: v(1.62, 1.60, 2.42), t: v(1.23, 1.46, 0.4), f: 39}, {p: v(1.46, 1.62, 2.2), t: v(1.23, 1.48, 0.4), f: 37}, u);
    return spin(spin(c, 1.5 * Math.max(0, 1 - (s - cut1) / WHIP) ** 3), -1.2 * Math.max(0, (s - (cut2 - WHIP)) / WHIP) ** 3);
  }
  const u = io((s - cut2) / (dur - cut2) * 0.85), c = lerpCam({p: v(2.3, 0.95, 6.0), t: v(-0.75, 1.55, 0), f: 40}, {p: v(1.35, 1.15, 4.5), t: v(-0.62, 1.22, 0.3), f: 38}, u);
  return spin(c, 1.2 * Math.max(0, 1 - (s - cut2) / WHIP) ** 3);
}
const shotAt = (s: number) => (s < cut1 ? 0 : s < cut2 ? 1 : 2);

function build(canvas: HTMLCanvasElement, w: number, h: number, ss: number) {
  const pipe = new ToonPipeline(canvas, w, h, ss), scene = new THREE.Scene(), mat = toonMaterial(), cam = new THREE.PerspectiveCamera(40, w / h, 0.1, 200);
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025; scene.add(sun, sun.target);
  scene.add(buildWorld(mat));
  const hero = new Person(mat, {robe: '#e2652c', tunic: '#fbe9c4', sash: '#1f8f86', skin: '#c07a4c', palm: '#dda274', beard: '#fbf3e4', beardDark: '#b9a5ae', turban: '#fdf1d6', turban2: '#e2652c', detail: 2, old: 0.8});
  hero.g.position.set(1.1, 0, 0.4); hero.g.rotation.y = 0.22;
  const thief = new Person(mat, {robe: '#4a3a78', tunic: '#2e2450', sash: '#7a2f4a', skin: '#7a4632', palm: '#9a5c42', hood: '#54428a', open: false, detail: 2, fat: 1.05});
  const folk = [new Person(mat, {robe: '#7b3f98', tunic: '#f3d9a8', sash: '#efb43c', skin: '#8a4f34', hood: '#efb43c', open: false, lashes: true, old: 0}), new Person(mat, {robe: '#1f8f86', tunic: '#fbe9c4', sash: '#c8402f', skin: '#a5653f', beard: '#2f1a24', turban: '#c8402f', turban2: '#fdf1d6', fat: 1.12}), new Person(mat, {robe: '#c43a55', tunic: '#fbe9c4', sash: '#7b3f98', skin: '#b87348', hood: '#f1dcc0', open: false, fat: 0.95, lashes: true, old: 0})];
  const spots: [number, number, number][] = [[-0.72, 1.2, 2.75], [1.55, -2.5, -0.35], [-0.5, -4.4, 0.15]];
  folk.forEach((p, i) => {p.g.position.set(spots[i][0], 0, spots[i][1]); p.g.rotation.y = spots[i][2]; const j = new Batch().add(jarGeo(), M(0, 0, 0, 0, 0, 0, 0.85), K.plain, ['#c8553a', '#e0a050', '#b84a3a'][i]).mesh(mat); if (i !== 1) j.position.set(0, 1.93, 0.0); else j.position.set(0, 1.0, 0.33); p.up.add(j);});
  const lan = lantern(mat), bd = birds(mat), bk = (() => {const b = new Batch(); bucket(b, M()); return b.mesh(mat);})();
  scene.add(hero.g, thief.g, lan, bd, bk, ...folk.map((f) => f.g));
  const setCam = (c: Cam) => {cam.position.copy(c.p); cam.fov = c.f; cam.lookAt(c.t); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);};

  return (s: number, fps: number) => {
    const shot = shotAt(s), night = shot === 2 ? 1 : 0; shared.uTime.value = s; shared.uNight.value = night;
    const L = night ? v(0.62, 0.62, -0.42) : shot === 1 ? v(0.75, 0.62, 0.62) : v(0.72, 0.68, 0.42); L.normalize(); shared.uSun.value.copy(L);
    const c = cameraAt(s, shot), wide = shot === 0 ? 24 : 9; sun.target.position.set(0, 0, shot === 0 ? -12 : -2); sun.position.copy(sun.target.position).addScaledVector(L, 45);
    Object.assign(sun.shadow.camera, {left: -wide, right: wide, top: wide, bottom: -wide, near: 1, far: 100}); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = shot === 0 ? 0.035 : 0.015;
    // --- acting
    hero.g.visible = !night; folk.forEach((f) => (f.g.visible = !night)); thief.g.visible = lan.visible = !!night; bd.visible = !night;
    if (!night) {
      const talk = words.filter((w) => w.s >= cut1 && w.s < cut2 - 0.05), env = Math.max(0, ...talk.map((w) => (s > w.s && s < w.e ? Math.sin(((s - w.s) / (w.e - w.s)) * Math.PI) : 0)));
      const u = sm(cut1 + 0.05, cut1 + 0.55, s), idle = Math.sin(s * 2.1) * 0.012, bl = Math.max(0, 1 - Math.abs(s - (cut1 + 0.42)) / 0.09, 1 - Math.abs(s - 1.3) / 0.09);
      const g = shot === 1 ? u : 0.35 + 0.3 * sm(0.8, 1.9, s);
      hero.pose({lh: v(0.25, 1.0, 0.22).lerp(v(0.32, 1.27 + 0.03 * env, 0.27), g).add(v(0, idle, 0)), lDir: v(0.3, 0.45, 0.9).lerp(v(0.22, 0.97, 0.05), g), lPalm: v(-0.45, 0.25, 1), rh: v(-0.16, 1.10, 0.27).lerp(v(-0.27, 0.86, 0.12), shot === 1 ? 1 : 0).add(v(0, idle, 0)), rDir: shot === 1 ? v(0, -1, 0.1) : v(0.5, 0.3, 0.7), rPalm: shot === 1 ? v(1, 0, 0) : v(0, 1, 0), lHand: mixHand(HAND.relaxed, HAND.open, sm(cut1 + 0.15, cut1 + 0.5, s)), rHand: shot === 1 ? HAND.relaxed : HAND.offer,
        head: [0.02 + env * 0.05 - u * 0.03, 0.10 + 0.06 * Math.sin(s * 1.5), 0.05 * u], twist: 0.04 * Math.sin(s * 1.1),
        face: {...FACE, gazeX: 0.25, blink: bl, mouth: env * 0.75, smile: 0.35 + 0.55 * sm(cut2 - 0.75, cut2 - 0.35, s), brow: 0.2 + 0.7 * env}});
      folk.forEach((p, i) => p.pose(i === 1 ? {lh: v(0.2, 1.1, 0.27), rh: v(-0.2, 1.1, 0.27), lDir: v(-0.55, 0.15, 0.8), rDir: v(0.55, 0.15, 0.8), lPalm: v(-1, 0, -0.5), rPalm: v(1, 0, -0.5), lHand: HAND.offer, rHand: HAND.offer, head: [0, 0.2, 0], face: MOOD.happy} : {lh: v(0.23, 0.84, 0.08), rh: v(-0.2, 1.86, 0.05), rDir: v(0.2, 1, 0), rPalm: v(1, 0, 0), rHand: HAND.offer, lean: 0.02, twist: 0.05 * Math.sin(s * 2 + i), head: [0, 0.15, 0], face: {...MOOD.happy, open: 0}}));
      bd.children.forEach((o, i) => {const t = s * 1.6 + i * 1.7; o.position.set(-7 + t * 1.5 + (i % 3), 9.5 + Math.sin(i * 3) * 1.6, -13 - (i % 4) * 2); o.rotation.y = 1.4; const f = Math.sin(s * 11 + i * 2) * 0.55; o.children[0].rotation.z = -f; o.children[1].rotation.z = f;});
      bk.visible = false;
    } else {
      const t = s - cut2, N = 4, step = 0.4, D = N * step, T = 1.95, dist = travel(t, T, D), G = gait(dist, step, N), yaw = 1.77, dir = v(Math.sin(yaw), 0, Math.cos(yaw)), end = v(-1.13, 0, 0.7);
      thief.g.position.copy(end).addScaledVector(dir, dist - D); thief.g.rotation.set(0, yaw, 0);
      const reach = sm(1.75, 2.6, t), sw = -G.feet[1].z * 0.55, fwd = v(0, -0.12, 1), dn = v(0, -1, 0), ring = v(0.2, 1.36 + G.bob * 0.6, 0.42 + 0.03 * Math.sin(dist * 7)), a = v(-0.21, 0.83 + sw * sw * 0.4, 0.1 + sw).lerp(v(-0.05, 1.26, 0.40), reach);
      thief.pose({gait: G, lh: wristFor(ring, fwd, dn), lDir: fwd, lPalm: dn, lHand: HAND.grip, rh: a, rDir: v(0, -1, 0.25).lerp(v(0.12, 0.1, 1), reach), rPalm: v(1, 0, 0).lerp(v(0.3, -1, 0), reach), rHand: mixHand(HAND.relaxed, HAND.offer, reach), lean: 0.09 + 0.09 * reach, face: mixFace(MOOD.worried, MOOD.suspicious, sm(1.0, 1.4, t)),
        head: [0.08, 0.45 * sm(0.9, 1.3, t) * (1 - sm(1.4, 1.8, t)), 0]});
      thief.g.updateMatrixWorld(true); lan.position.copy(thief.up.localToWorld(ring.clone())).add(v(0, -0.375, 0)); lan.rotation.set(0, yaw, Math.sin(dist * 7.8 + 0.6) * 0.09 * G.amp + Math.sin(t * 3) * 0.02);
      bk.visible = true; bk.position.set(-1.05, 0, 1.75); bk.rotation.set(0, 0.4, 0);
    }
    const prev = Math.max(0, s - 1 / fps), pv = setCam(cameraAt(shotAt(prev) === shot ? prev : s + 1 / fps, shot)) /* first frame of a shot: borrow the next frame's motion */, now = setCam(c);
    const glow = lan.position.clone().add(v(0, 0.12, 0));
    pipe.render(scene, cam, pv, night ? glow.clone() : null);
  };
}

export type Draw = (s: number, fps: number) => void;
export const Toon: React.FC<{make: (c: HTMLCanvasElement, w: number, h: number, ss: number) => Draw}> = ({make}) => {
  const ref = useRef<HTMLCanvasElement>(null), draw = useRef<Draw | null>(null), f = useCurrentFrame(), {fps, width, height} = useVideoConfig();
  const [boot] = useState(() => delayRender('scene', {timeoutInMilliseconds: 240000}));
  useEffect(() => {
    const h = delayRender('frame ' + f, {timeoutInMilliseconds: 240000});
    if (!draw.current) {draw.current = make(ref.current!, width, height, Number((getInputProps() as any).ss ?? 1.35)); continueRender(boot);}
    draw.current(f / fps, fps); continueRender(h);
  }, [f, fps, width, height, boot, make]);
  return <canvas ref={ref} width={width} height={height} style={{width: '100%', height: '100%'}} />;
};

// caption phrases: indices into timing.words, one array per line
const count = words.length;
const PHRASES: number[][][] = [[[0, 1, 2, 3], [4, 5, 6]], [[7, 8, 9], [10, 11, 12, 13]], [[14, 15], [16, 17]], [[18, 19, 20]], [[21, 22], [23, 24, 25, 26]]];
if (PHRASES.flat(2).length !== count) throw new Error('caption phrases do not cover the narration');

const ink = '#2a0f26';
export const captionShadow = Array.from({length: 16}, (_, k) => `${(Math.cos((k * Math.PI) / 8) * 6).toFixed(1)}px ${(Math.sin((k * Math.PI) / 8) * 6).toFixed(1)}px 0 ${ink}`).join(',') + `,0 11px 0 ${ink},0 16px 22px rgba(30,8,30,.55)`;

const Captions: React.FC = () => {
  const s = useCurrentFrame() / useVideoConfig().fps, starts = PHRASES.map((p) => words[p[0][0]].s - 0.04);
  let i = -1; starts.forEach((t, k) => {if (s >= t) i = k;});
  if (i < 0) return null;
  const out = captionShadow;
  return (
    <div style={{position: 'absolute', left: 60, right: 60, top: 1370, textAlign: 'center', fontFamily: 'Cap', fontWeight: 900, fontSize: 86, lineHeight: 1.12, letterSpacing: -1.5}}>
      {PHRASES[i].map((ln, a) => (
        <div key={a}>{ln.map((k) => {
          const w = words[k], q = Math.min(1, Math.max(0, (s - w.s + 0.05) / 0.17)), e = 1 + 2.4 * (q - 1) ** 3 + 1.4 * (q - 1) ** 2;
          return <span key={k} style={{display: 'inline-block', margin: '0 .13em', opacity: Math.min(1, q * 2.2), transform: `translateY(${(1 - e) * 46}px) scale(${0.72 + 0.28 * e})`, color: w.em ? '#ffce4f' : '#fffaf0', textShadow: out}}>{w.t}</span>;
        })}</div>
      ))}
    </div>
  );
};

export const Shot: React.FC = () => (
  <AbsoluteFill style={{background: '#000'}}>
    <style>{`@font-face{font-family:Cap;font-weight:900;src:url(${staticFile('caption.woff2')}) format('woff2');font-display:block}`}</style>
    <Toon make={build} /><Captions /><Audio src={staticFile('mix.wav')} />
  </AbsoluteFill>
);
