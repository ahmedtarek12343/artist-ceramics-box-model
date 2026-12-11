// Bundle once, render many stills: node stills.mjs <projectDir> <comp> <outDir> <scale> f1 f2 ...
import { createRequire } from "module";
import path from "path";
const [proj, comp, outDir, scale, ...frames] = process.argv.slice(2);
const req = createRequire(path.join(proj, "package.json"));
const { bundle } = req("@remotion/bundler");
const { renderStill, selectComposition } = req("@remotion/renderer");
const serveUrl = await bundle({ entryPoint: path.join(proj, "src/index.ts") });
const browserExecutable = "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
const chromiumOptions = { gl: "swangle" };
const composition = await selectComposition({ serveUrl, id: comp, browserExecutable, chromiumOptions, timeoutInMilliseconds: 300000 });
for (const f of frames) {
  const t = Date.now();
  await renderStill({ composition, serveUrl, output: path.join(outDir, `s${f}.png`), frame: Number(f), scale: Number(scale), browserExecutable, chromiumOptions, timeoutInMilliseconds: 300000, inputProps: {} });
  console.log(f, ((Date.now() - t) / 1000).toFixed(1) + "s");
}
