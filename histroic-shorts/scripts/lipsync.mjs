// Generate Rhubarb Lip Sync mouth cues (shapes A-H + X) for a voiceover line.
//   npm run lipsync -- public/audio/line1.wav "The words spoken in this file"
// Writes public/audio/line1.mouth.json; load it and pass cues to mouthAt() in src/characters/rig.tsx.
// Needs the `rhubarb` binary on your PATH: https://github.com/DanielSWolf/rhubarb-lip-sync/releases
// Audio must be WAV (convert with: ffmpeg -i voice.mp3 voice.wav).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [wav, text] = process.argv.slice(2);
if (!wav) {
  console.error('usage: npm run lipsync -- <voice.wav> ["dialog text"]');
  process.exit(1);
}
const out = wav.replace(/\.wav$/i, ".mouth.json");
const args = ["-f", "json", "--extendedShapes", "GHX", "-o", out];
if (text) {
  const dialog = join(mkdtempSync(join(tmpdir(), "rhubarb-")), "line.txt");
  writeFileSync(dialog, text);
  args.push("--dialogFile", dialog);
}
execFileSync("rhubarb", [...args, wav], { stdio: "inherit" });
const cues = JSON.parse(readFileSync(out, "utf8")).mouthCues;
writeFileSync(out, JSON.stringify(cues, null, 1));
console.log(`wrote ${cues.length} mouth cues -> ${out}`);
