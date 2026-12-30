// node scripts/stills.mjs 0,30,60 [scale] [supersample]
import {renderFrames} from '@remotion/renderer';
import fs from 'node:fs';
import {open, root} from './common.mjs';
const fr = process.argv[2].split(',').map(Number), scale = Number(process.argv[3] ?? .5), ss = Number(process.argv[4] ?? 1);
const o = await open({ss}); const dir = root + '/out/qa'; fs.mkdirSync(dir, {recursive: true}); const {renderStill} = await import('@remotion/renderer');
const t0 = Date.now(), q = [...fr];
await Promise.all([0, 1, 2].map(async () => {while (q.length) {const f = q.shift(); await renderStill({...o, frame: f, scale, output: `${dir}/${String(f).padStart(3, '0')}.png`, onBrowserLog: (l) => l.type === 'error' && console.log(l.text.slice(0, 1500))});}}));
console.log('stills', fr.length, ((Date.now() - t0) / 1000).toFixed(1) + 's');
