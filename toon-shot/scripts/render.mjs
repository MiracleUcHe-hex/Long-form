// node scripts/render.mjs [supersample] [firstFrame-lastFrame] [out]
import {renderMedia} from '@remotion/renderer';
import {open, root} from './common.mjs';
const [ss = '1.35', range, out = root + '/out/toon-shot.mp4'] = process.argv.slice(2);
const o = await open({ss: Number(ss)}), t0 = Date.now(); let last = 0;
await renderMedia({...o, codec: 'h264', crf: 16, pixelFormat: 'yuv420p', imageFormat: 'jpeg', jpegQuality: 96, audioBitrate: '256k', concurrency: 4, outputLocation: out,
  frameRange: range ? range.split('-').map(Number) : null, onProgress: ({renderedFrames: n}) => {if (n - last >= 48) {last = n; console.log(n, ((Date.now() - t0) / 1000).toFixed(0) + 's');}}});
console.log('done', out, ((Date.now() - t0) / 1000).toFixed(0) + 's');
