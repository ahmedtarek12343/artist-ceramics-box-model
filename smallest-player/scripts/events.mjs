// Dumps the cut and beat times computed in src/timeline.js so the soundtrack can follow the picture.
// usage: node scripts/events.mjs   -> scripts/events.json
import {build} from 'esbuild';
import fs from 'fs';
import path from 'path';
const out = path.resolve('out/_timeline.mjs');
await build({entryPoints: ['src/timeline.js'], bundle: true, format: 'esm', outfile: out, platform: 'node', logLevel: 'error'});
const m = await import(out);
fs.writeFileSync('scripts/events.json', JSON.stringify({C: m.C, EV: m.EV, PRESSES: m.PRESSES, END: m.END}, null, 1));
console.log('wrote scripts/events.json');
