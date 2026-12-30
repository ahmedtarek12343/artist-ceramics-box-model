// Where the hands of a take are, frame by frame, for lights that must leave a palm or a fingertip (blender/doomspidey/dset.py `effects`):
//   node scripts/doom_marks.mjs            writes src/data/spidermandoom.marks.json from MARKS in src/scenes/DoomTakes.tsx
//   node scripts/doom_marks.mjs spidervsdoom VersusTakes      the same for another film
//   node scripts/doom_marks.mjs --cast doom2 spidey2 ...       prints how big they are (metres, standing)
import { build } from "esbuild";
import { createRequire } from "module";
import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
const cast = process.argv[2] === "--cast" ? process.argv.slice(3) : null;
const [film, takes] = cast || !process.argv[2] ? ["spidermandoom", "DoomTakes"] : process.argv.slice(2); // (another film: its id, and the file its takes are in)
const out = path.resolve("out/_doom_marks.cjs");
await build({ entryPoints: [cast ? "src/characters/Hero.tsx" : `src/scenes/${takes}.tsx`], bundle: true, format: "cjs", platform: "node", outfile: out, external: ["react", "react/jsx-runtime", "three", "remotion", "@remotion/*", "@react-three/*"], jsx: "automatic", logLevel: "error" });
const M = createRequire(pathToFileURL(out))(out);
if (cast) {
  const U = 0.61, m = (p) => p.map((v) => (v * U).toFixed(2)).join(",");
  for (const w of cast) {
    const J = M.heroJoints(w, { turn: 24 });
    const A = J.armR, d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) * U;
    console.log(w.padEnd(13), "h", J.h, "sh", m(A.sh), "arm", (d(A.sh, A.el) + d(A.el, A.ha)).toFixed(2), "hand", d(A.ha, A.tip).toFixed(2), "chest", m(J.chest), "chin", m(J.head(0, 0)), "eyes", m(J.head(0, 0.27)), "top", m(J.head(0, 0.52)), "hip", m(J.legR.hip));
  }
} else {
  const r = (v) => Math.round(v * 1e4) / 1e4;
  const o = {};
  for (const [k, [a, z, fn]] of Object.entries(M.MARKS)) o[k] = { a, pts: Array.from({ length: z - a + 1 }, (_, i) => fn(a + i).map(r)) };
  fs.writeFileSync(`src/data/${film}.marks.json`, JSON.stringify(o));
  console.log(Object.entries(o).map(([k, v]) => `${k} ${v.a}-${v.a + v.pts.length - 1}`).join("  "));
}
