import {bundle} from '@remotion/bundler';
import {selectComposition} from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';
export const root = path.resolve(import.meta.dirname, '..');
const sys = '/opt/pw-browsers/chromium_headless_shell';
const find = (d) => {for (const e of fs.readdirSync(d, {withFileTypes: true})) {const p = path.join(d, e.name); if (e.isDirectory()) {const r = find(p); if (r) return r;} else if (/^(chrome-)?headless[-_]shell$/.test(e.name)) return p;} return null;};
export const browserExecutable = process.env.CHROME ?? (fs.existsSync(sys) ? (fs.statSync(sys).isDirectory() ? find(sys) : sys) : null);
export const chromiumOptions = {gl: process.env.GL ?? 'swangle'};
export const timeoutInMilliseconds = 240000;
export async function open(inputProps) {
  const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public'), outDir: process.env.BUILD ?? path.join(root, 'build')});
  const composition = await selectComposition({serveUrl, id: process.env.COMP ?? 'Shot', inputProps, browserExecutable, chromiumOptions, timeoutInMilliseconds});
  return {serveUrl, composition, inputProps, browserExecutable, chromiumOptions, timeoutInMilliseconds};
}
