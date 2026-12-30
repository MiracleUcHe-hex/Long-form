// node scripts/brand.mjs [scale] [outDir] : the page pictures (profile picture, cover, cover with the computer crop marked)
import {renderStill, selectComposition} from '@remotion/renderer';
import {open, root} from './common.mjs';
const scale = Number(process.argv[2] ?? 1), dir = process.argv[3] ?? root + '/out/brand'; process.env.COMP = 'Avatar'; const o = await open({ss: 1.6});
const log = {onBrowserLog: (l) => l.type === 'error' && console.log(l.text.slice(0, 1200))};
const b = await selectComposition({...o, id: 'Banner'});
await Promise.all([renderStill({...o, scale, frame: 0, output: dir + '/profile-picture.png', ...log}), renderStill({...o, composition: b, scale, frame: 0, output: dir + '/facebook-cover.png', ...log}), scale < 1 ? renderStill({...o, composition: b, scale, frame: 1, output: dir + '/cover-guide.png', ...log}) : null]);
