// usage: node scripts/stills.mjs <scale> t1 t2 ...   -> out/stills/t_<t>.jpg  (bundles once)
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition, openBrowser} from '@remotion/renderer';
import path from 'path';
import fs from 'fs';
const [scale, ...ts] = process.argv.slice(2);
const exe = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const serveUrl = await bundle({entryPoint: path.resolve('src/index.jsx')});
const chromiumOptions = {gl: 'swangle'};
const browser = await openBrowser('chrome', {browserExecutable: exe, chromiumOptions});
const composition = await selectComposition({serveUrl, id: 'Short', puppeteerInstance: browser, chromiumOptions});
fs.mkdirSync('out/stills', {recursive: true});
for (const t of ts) {
  await renderStill({composition, serveUrl, output: `out/stills/t_${t}.jpg`, frame: Math.min(composition.durationInFrames - 1, Math.round(parseFloat(t) * 30)), scale: parseFloat(scale), imageFormat: 'jpeg', jpegQuality: 82, puppeteerInstance: browser, chromiumOptions, browserExecutable: exe, onBrowserLog: (l) => { if (process.env.LOG) console.log('[browser]', l.type, l.text.slice(0, 600)); }});
}
await browser.close({silent: true});
console.log('done', ts.length);
