import React from "react";
import { random } from "remotion";
import { mixHex } from "../comic3d/palette";
import { ellipse, Pt } from "../comic3d/shapes";
import { FigureCtx } from "./Figure";
import { idle } from "./rig";

// A drawn front-view face for the figure rig: real eyes (white, iris, pupil, catch-light, lash line), wedge brows,
// shaded nose, two-tone lips, a shade side and a coloured rim light. Everything can move a little: see life().

export type FaceMood = "neutral" | "angry" | "smirk" | "wide" | "sad";
export type FaceOpts = {
  skin: string;
  iris: string;
  lips: string;
  brow?: string;
  /** 0 open .. 1 closed. */
  blink?: number;
  /** Where the eyes look, -1..1 across and up. */
  gaze?: [number, number];
  /** Extra brow raise, -1..1. */
  browLift?: number;
  mood?: FaceMood;
  /** Colour of the light that catches the lit side of the face (a spell, a fire). */
  rim?: string;
  /** 0..1 strength of that rim light. */
  rimK?: number;
  /** 0..1 mouth opening (a breath, a gasp). */
  open?: number;
  /** A man's face: square jaw, heavy low brows, narrower eyes with no lash flick, a thin mouth, a stronger nose. */
  masc?: boolean;
  /** 0..1 how square and wide the jaw is (masc defaults to 0.6). */
  jaw?: number;
  /** Colour of the white of the eye (black for Gambit, yellow for Mystique). */
  sclera?: string;
  /** 0..1 age: forehead lines, crow's feet, folds beside the mouth. */
  age?: number;
  /** Stubble colour over the jaw and upper lip. */
  stubble?: string;
  /** A scar through the right eye. */
  scar?: boolean;
  /** A wider nose. */
  broadNose?: boolean;
  /** Brow thickness, 1 = default. */
  browK?: number;
  /** Eye size, 1 = default. */
  eyeK?: number;
  /** A cleft in the chin. */
  cleft?: boolean;
  /** Dark rings under the eyes. */
  tired?: boolean;
};

const INK = "#14101A";

/** Draws the face in head space with the figure's own tools, so it shares the line and the layering. */
export const drawFace = (c: FigureCtx, o: FaceOpts): React.ReactNode[] => {
  const { skin, iris, lips, blink = 0, gaze = [0, 0], browLift = 0, mood = "neutral", rim, rimK = 0, open = 0, masc = false, age = 0 } = o;
  const jaw = o.jaw ?? (masc ? 0.6 : 0);
  const browK = o.browK ?? (masc ? 1.7 : 1);
  const eyeK = o.eyeK ?? (masc ? 0.84 : 1);
  const browDrop = masc ? 0.012 : 0;
  const out: React.ReactNode[] = [];
  const sh = (k: number) => mixHex(skin, "#7A1038", k);
  const wide = (mood === "wide" ? 1.22 : mood === "angry" ? 0.82 : mood === "smirk" ? 0.9 : 1) * eyeK;
  const lid = (y: number) => 0.25 + (y - 0.25) * wide * (1 - 0.93 * blink);
  const E = (pts: Pt[]) => c.H(pts.map(([x, y]) => [x, lid(y)] as Pt));

  // a square jaw is drawn over the rig's soft chin
  if (jaw > 0.02) {
    const jw = 0.02 * jaw;
    const jd = 0.03 * jaw;
    const J: Pt[] = [[-0.17, 0.2], [-0.158 - jw, 0.07], [-0.105 - jw, -0.012 - jd * 0.6], [-0.045, -0.022 - jd], [0.045, -0.022 - jd], [0.105 + jw, -0.012 - jd * 0.6], [0.158 + jw, 0.07], [0.17, 0.2]];
    out.push(c.detail(c.H([...J, [0, 0.24]]), skin, "f-jaw", 0, 0));
    out.push(c.detail(c.H([[0.045, -0.022 - jd], [0.105 + jw, -0.012 - jd * 0.6], [0.158 + jw, 0.07], [0.17, 0.2], [0.13, 0.11], [0.085, 0.03]]), sh(0.2), "f-jawsh", 0, 1));
    out.push(c.stroke(c.H(J), 0.03, "f-jawline"));
  }
  if (o.stubble) out.push(c.detail(c.H([[-0.155, 0.17], [-0.14, 0.05], [-0.08, -0.025], [0.08, -0.025], [0.14, 0.05], [0.155, 0.17], [0.095, 0.125], [0.05, 0.118], [0, 0.128], [-0.05, 0.118], [-0.095, 0.125]]), mixHex(skin, o.stubble, 0.32), "f-stubble", 0, 1));
  // shade side of the face (key light comes from the left) and the rim light on the lit side
  out.push(c.detail(c.H([[0.07, 0.44], [0.158, 0.37], [0.168, 0.27], [0.155, 0.15], [0.115, 0.06], [0.06, 0.012], [0.02, 0.0], [0.07, 0.06], [0.11, 0.14], [0.128, 0.27], [0.112, 0.38]]), sh(0.17), "f-shade", 0, 2));
  if (rim && rimK > 0.03) out.push(c.detail(c.H([[-0.166, 0.3], [-0.156, 0.16], [-0.118, 0.06], [-0.07, 0.012], [-0.085, 0.05], [-0.128, 0.13], [-0.146, 0.22], [-0.15, 0.31]]), mixHex(skin, rim, 0.35 + 0.45 * rimK), "f-rim", 0, 2));

  for (const s of [-1, 1] as const) {
    const X = (pts: Pt[]) => pts.map(([x, y]) => [s * x, y] as Pt);
    // soft shadow of the brow bone over the eye
    out.push(c.detail(c.H(X([[0.03, 0.262], [0.06, 0.3], [0.1, 0.305], [0.135, 0.285], [0.125, 0.262], [0.085, 0.285], [0.055, 0.275]])), sh(0.14), `f-sock${s}`, 0, 1));
    // the white of the eye: an almond, pinched at the inner corner
    const almond: Pt[] = [[0.036, 0.247], [0.056, 0.272], [0.084, 0.281], [0.11, 0.272], [0.125, 0.254], [0.104, 0.232], [0.072, 0.227], [0.05, 0.234]];
    out.push(c.detail(E(X(almond)), o.sclera ?? "#F7F2EC", `f-white${s}`, 0, 1));
    if (blink < 0.75) {
      const ix = s * 0.081 + gaze[0] * 0.013;
      const iy = lid(0.253 + gaze[1] * 0.007);
      const ry = 0.022 * wide * (1 - 0.85 * blink);
      const P = (pts: Pt[]) => c.H(pts);
      out.push(c.detail(P(ellipse(ix, iy, 0.02, ry, 14)), iris, `f-iris${s}`, 0.007));
      out.push(c.detail(P(ellipse(ix, iy, 0.0095, Math.min(ry, 0.0105), 10)), INK, `f-pupil${s}`));
      out.push(c.detail(P(ellipse(ix - 0.007, iy + ry * 0.4, 0.0052, 0.0052, 8)), "#FFFFFF", `f-glint${s}`));
      // the upper lid shades the top of the eye
      out.push(c.detail(E(X([[0.04, 0.255], [0.058, 0.273], [0.084, 0.281], [0.11, 0.272], [0.122, 0.258], [0.105, 0.264], [0.082, 0.27], [0.06, 0.265]])), "#3A2A44", `f-lidsh${s}`));
    }
    // lash line: thick, with a flick at the outer corner; drops to a curve when the eye shuts
    out.push(c.stroke(E(X(masc ? [[0.032, 0.25], [0.056, 0.274], [0.085, 0.284], [0.112, 0.273], [0.128, 0.252]] : [[0.032, 0.244], [0.056, 0.274], [0.085, 0.284], [0.112, 0.273], [0.126, 0.256], [0.142, 0.27]])), masc ? 0.014 : 0.019, `f-lash${s}`));
    if (o.tired) out.push(c.detail(c.H(X([[0.045, 0.222], [0.08, 0.212], [0.118, 0.224], [0.1, 0.2], [0.065, 0.198]])), sh(0.3), `f-bag${s}`, 0, 1));
    if (age > 0.3) out.push(c.stroke(c.H(X([[0.136, 0.262], [0.156, 0.272]])), 0.006, `f-crow${s}`, sh(0.5)), c.stroke(c.H(X([[0.136, 0.25], [0.156, 0.244]])), 0.006, `f-crow2${s}`, sh(0.5)), c.stroke(c.H(X([[0.04, 0.15], [0.062, 0.115], [0.066, 0.092]])), 0.007, `f-fold${s}`, sh(0.5)));
    out.push(c.stroke(E(X([[0.058, 0.229], [0.08, 0.2255], [0.106, 0.231]])), 0.007, `f-lower${s}`, sh(0.5)));
    out.push(c.stroke(c.H(X([[0.05, 0.288 + 0.006 * wide], [0.085, 0.3 + 0.006 * wide], [0.118, 0.288 + 0.004 * wide]])), 0.006, `f-crease${s}`, sh(0.42)));
    // brow: a wedge, heavy at the nose and sharp at the temple; its angle carries the mood
    const inner = (mood === "angry" ? -0.022 : mood === "sad" ? 0.016 : mood === "smirk" && s > 0 ? 0.012 : 0) + browLift * 0.012 + (mood === "wide" ? 0.014 : 0);
    const outer = (mood === "angry" ? 0.014 : mood === "sad" ? -0.012 : 0) + browLift * 0.008 + (mood === "wide" ? 0.01 : 0);
    const bt = 0.011 * (browK - 1);
    out.push(c.detail(c.H(X([[0.03, 0.318 + inner], [0.058, 0.338 + inner * 0.6 + outer * 0.2], [0.095, 0.342 + outer], [0.142 + bt * 0.6, 0.318 + outer], [0.096, 0.329 + outer - bt], [0.06, 0.322 + inner * 0.6 - bt], [0.034 - bt * 0.4, 0.302 + inner - bt]]).map(([bx, by]) => [bx, by - browDrop] as Pt)), o.brow ?? INK, `f-brow${s}`, 0, 1));
  }
  // nose: a shade plane on the dark side and one small line for the tip
  out.push(c.detail(c.H([[0.004, 0.215], [0.03, 0.152], [0.014, 0.134], [0.0, 0.14]]), sh(0.24), "f-nose"));
  const nw = o.broadNose ? 1.9 : masc ? 1.35 : 1;
  out.push(c.stroke(c.H([[-0.016 * nw, 0.139], [0.001, 0.13], [0.02 * nw, 0.14]]), masc ? 0.011 : 0.008, "f-nostril"));
  if (masc) out.push(c.stroke(c.H([[0.014, 0.275], [0.022, 0.21], [0.033 * nw, 0.152]]), 0.008, "f-bridge", sh(0.5)), c.stroke(c.H([[0.14, 0.2], [0.112, 0.135]]), 0.007, "f-cheek", sh(0.42)));
  if (o.broadNose) out.push(c.stroke(c.H([[-0.034, 0.152], [-0.04, 0.14], [-0.03, 0.134]]), 0.007, "f-wingL"), c.stroke(c.H([[0.036, 0.152], [0.042, 0.14], [0.032, 0.134]]), 0.007, "f-wingR"));
  if (age > 0.3) out.push(c.stroke(c.H([[-0.09, 0.392], [0, 0.4], [0.09, 0.392]]), 0.006, "f-fore1", sh(0.45)), c.stroke(c.H([[-0.07, 0.42], [0, 0.427], [0.07, 0.42]]), 0.006, "f-fore2", sh(0.45)));
  if (o.scar) out.push(c.stroke(c.H([[0.062, 0.37], [0.085, 0.3], [0.094, 0.2]]), 0.009, "f-scar", mixHex(skin, "#8A2A2A", 0.6)));
  if (o.cleft) out.push(c.stroke(c.H([[0, 0.03], [0, -0.012]]), 0.007, "f-cleft", sh(0.5)));
  if (masc) {
    // a man's mouth: one firm line, a thin shadow for the lower lip, no painted lips
    const upM = mood === "smirk" ? 0.018 : mood === "sad" ? -0.008 : mood === "angry" ? -0.006 : 0;
    const gM = open * 0.03;
    if (open > 0.05) out.push(c.detail(c.H([[-0.045, 0.088], [0.045, 0.088 + upM * 0.5], [0.032, 0.078 - gM], [0, 0.072 - gM], [-0.032, 0.078 - gM]]), "#4A1020", "f-in"));
    out.push(c.detail(c.H([[-0.04, 0.084 - gM], [0, 0.08 - gM], [0.042, 0.085 + upM * 0.7 - gM], [0.024, 0.07 - gM], [0, 0.066 - gM], [-0.024, 0.07 - gM]]), mixHex(skin, lips, 0.45), "f-lipL", 0, 1));
    out.push(c.stroke(c.H([[-0.062, 0.09 - (mood === "angry" ? 0.006 : 0)], [-0.02, 0.086], [0.02, 0.086], [0.064, 0.091 + upM]]), 0.012, "f-lipline"));
    out.push(c.stroke(c.H([[-0.026, 0.056 - gM], [0.02, 0.053 - gM]]), 0.007, "f-chin", sh(0.45)));
    return out;
  }
  // lips: darker upper lip with a bow, lighter lower lip with a highlight
  const up = mood === "smirk" ? 0.016 : mood === "sad" ? -0.008 : 0;
  const g = open * 0.03;
  if (open > 0.05) out.push(c.detail(c.H([[-0.04, 0.086], [0.04, 0.086 + up * 0.5], [0.03, 0.078 - g], [0, 0.072 - g], [-0.03, 0.078 - g]]), "#4A1020", "f-in"));
  out.push(c.detail(c.H([[-0.052, 0.086], [-0.022, 0.1], [0, 0.094], [0.022, 0.1 + up * 0.3], [0.054, 0.087 + up], [0.022, 0.084 + up * 0.4], [0, 0.082], [-0.022, 0.083]]), mixHex(lips, "#3A0A18", 0.25), "f-lipU", 0, 1));
  out.push(c.detail(c.H([[-0.046, 0.084 - g], [0, 0.081 - g], [0.048, 0.085 + up * 0.8 - g], [0.026, 0.064 - g], [0, 0.059 - g], [-0.026, 0.064 - g]]), lips, "f-lipL", 0, 1));
  out.push(c.detail(c.H(ellipse(-0.012, 0.071 - g, 0.014, 0.0045, 8)), mixHex(lips, "#FFFFFF", 0.5), "f-lipHi"));
  out.push(c.stroke(c.H([[-0.054, 0.086], [0, 0.0825], [0.056, 0.087 + up]]), 0.008, "f-lipline"));
  out.push(c.stroke(c.H([[-0.02, 0.046 - g], [0.012, 0.043 - g]]), 0.006, "f-chin", sh(0.4)));
  return out;
};

export type Life = { blink: number; gaze: [number, number]; browLift: number; tilt: number; breath: number; sway: number; pulse: number };

/**
 * Small always-on motion for one character, deterministic per name: blinks, eye darts every 1-2.6 s (a blink
 * rides along with the big ones), a brow that follows the eyes, head tilt, breathing, and a slow sway for hair and cloth.
 */
export const life = (name: string, frame: number, fps: number): Life => {
  const base = idle(name, frame, fps);
  const t = frame / fps;
  let gaze: [number, number] = [0, 0];
  let prev: [number, number] = [0, 0];
  let blink = base.blink;
  let lift = 0;
  let at = 0.4 + random(`gz0-${name}`) * 0.8;
  for (let n = 0; n < 80 && at <= t; n++) {
    const cam = random(`gzc-${name}-${n}`) < 0.4;
    const target: [number, number] = cam ? [0, 0] : [(random(`gzx-${name}-${n}`) * 2 - 1) * 0.9, (random(`gzy-${name}-${n}`) * 2 - 1) * 0.6];
    const f = frame - Math.round(at * fps);
    const k = Math.min(1, (f + 1) / 2); // an eye dart takes two frames
    gaze = [prev[0] + (target[0] - prev[0]) * k, prev[1] + (target[1] - prev[1]) * k];
    const jump = Math.hypot(target[0] - prev[0], target[1] - prev[1]);
    if (jump > 0.9 && f >= 0 && f < 4) blink = Math.max(blink, [0.6, 1, 0.7, 0.3][Math.floor(f)]);
    lift = target[1] * 0.6 * Math.min(1, f / 5);
    prev = target;
    at += 1 + random(`gzt-${name}-${n}`) * 1.6;
  }
  const ph = random(`sway-${name}`) * 6.28;
  return { blink, gaze, browLift: lift, tilt: base.tilt, breath: base.breath, sway: Math.sin(t * 1.7 + ph) * 0.6 + Math.sin(t * 0.63 + ph * 2) * 0.4, pulse: base.pulse };
};
