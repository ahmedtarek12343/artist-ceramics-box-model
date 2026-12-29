// Draw many small pieces of card takes in one go: one bundle, one browser (scripts/spider_cut_takes.py writes the jobs).
//   node scripts/spider_cards.mjs <jobs.json> [concurrency 5]      jobs: [{ props, frames: [a, b], out }]
import { bundle } from "@remotion/bundler";
import { openBrowser, renderFrames, selectComposition } from "@remotion/renderer";
import { readFileSync, mkdirSync, rmSync } from "fs";
import path from "path";
const jobs = JSON.parse(readFileSync(process.argv[2], "utf8"));
const concurrency = Number(process.argv[3] ?? 5); // (fewer at once for a large drawing: five of 2400 x 2160 are what a 4 GB graphics card holds)
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
process.on("exit", () => rmSync(serveUrl, { recursive: true, force: true })); // (half a gigabyte a run was left in the temp folder)
const chromiumOptions = { gl: process.env.GL ?? "angle" }; // (GL=swangle: on the processor, while another film has the graphics card)
let browser = await openBrowser("chrome", { chromiumOptions });
let n = 0;
for (const j of jobs) {
  for (let go = 0; ; go++) {
    try {
      const composition = await selectComposition({ serveUrl, id: "SpiderTake", inputProps: j.props, puppeteerInstance: browser, chromiumOptions });
      mkdirSync(j.out, { recursive: true });
      await renderFrames({ composition, serveUrl, inputProps: j.props, outputDir: j.out, imageFormat: "png", concurrency: Math.min(concurrency, Math.max(1, Math.floor(26e6 / (j.props.w * j.props.h)))), frameRange: j.frames, muted: true, puppeteerInstance: browser, chromiumOptions, timeoutInMilliseconds: 90000, onBrowserLog: () => {}, onStart: () => {}, onFrameUpdate: () => {} });
      break;
    } catch (e) {
      if (go > 2) throw e;
      console.log("again", j.out, String(e).slice(0, 200)); // (the headless browser dies when something else has the machine)
      try { await browser.close({ silent: true }); } catch {}
      browser = await openBrowser("chrome", { chromiumOptions });
    }
  }
  console.log(`DRAWN ${++n}/${jobs.length} ${j.out}`);
}
await browser.close({ silent: true });
process.exit(0);
