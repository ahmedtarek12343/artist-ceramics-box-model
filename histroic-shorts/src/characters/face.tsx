import React from "react";
import { random } from "remotion";
import { mixHex } from "../comic3d/palette";
import { ellipse, Pt } from "../comic3d/shapes";
import { FigureCtx } from "./Figure";
import { idle } from "./rig";

// A drawn front-view face for the figure rig: real eyes (white, iris, pupil, catch-light, lash line), wedge brows,
// shaded nose, two-tone lips, blush, a shade side and a coloured rim light. Everything can move a little: see life().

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
};

const INK = "#14101A";

/** Draws the face in head space with the figure's own tools, so it shares the line and the layering. */
export const drawFace = (c: FigureCtx, o: FaceOpts): React.ReactNode[] => {
  const { skin, iris, lips, blink = 0, gaze = [0, 0], browLift = 0, mood = "neutral", rim, rimK = 0, open = 0 } = o;
  const out: React.ReactNode[] = [];
  const sh = (k: number) => mixHex(skin, "#7A1038", k);
  const wide = mood === "wide" ? 1.22 : mood === "angry" ? 0.82 : mood === "smirk" ? 0.9 : 1;
  const lid = (y: number) => 0.25 + (y - 0.25) * wide * (1 - 0.93 * blink);
  const E = (pts: Pt[]) => c.H(pts.map(([x, y]) => [x, lid(y)] as Pt));

  // shade side of the face (key light comes from the left), cheek blush, and the rim light on the lit side
  out.push(c.detail(c.H([[0.07, 0.44], [0.158, 0.37], [0.168, 0.27], [0.155, 0.15], [0.115, 0.06], [0.06, 0.012], [0.02, 0.0], [0.07, 0.06], [0.11, 0.14], [0.128, 0.27], [0.112, 0.38]]), sh(0.17), "f-shade", 0, 2));
  for (const s of [-1, 1]) out.push(c.detail(c.H(ellipse(s * 0.108, 0.158, 0.034, 0.018, 12)), mixHex(skin, "#E24A6A", s > 0 ? 0.3 : 0.24), `f-blush${s}`));
  if (rim && rimK > 0.03) out.push(c.detail(c.H([[-0.166, 0.3], [-0.156, 0.16], [-0.118, 0.06], [-0.07, 0.012], [-0.085, 0.05], [-0.128, 0.13], [-0.146, 0.22], [-0.15, 0.31]]), mixHex(skin, rim, 0.35 + 0.45 * rimK), "f-rim", 0, 2));

  for (const s of [-1, 1] as const) {
    const X = (pts: Pt[]) => pts.map(([x, y]) => [s * x, y] as Pt);
    // soft shadow of the brow bone over the eye
    out.push(c.detail(c.H(X([[0.03, 0.262], [0.06, 0.3], [0.1, 0.305], [0.135, 0.285], [0.125, 0.262], [0.085, 0.285], [0.055, 0.275]])), sh(0.14), `f-sock${s}`, 0, 1));
    // the white of the eye: an almond, pinched at the inner corner
    const almond: Pt[] = [[0.036, 0.247], [0.056, 0.272], [0.084, 0.281], [0.11, 0.272], [0.125, 0.254], [0.104, 0.232], [0.072, 0.227], [0.05, 0.234]];
    out.push(c.detail(E(X(almond)), "#F7F2EC", `f-white${s}`, 0, 1));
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
    out.push(c.stroke(E(X([[0.032, 0.244], [0.056, 0.274], [0.085, 0.284], [0.112, 0.273], [0.126, 0.256], [0.142, 0.27]])), 0.019, `f-lash${s}`));
    out.push(c.stroke(E(X([[0.058, 0.229], [0.08, 0.2255], [0.106, 0.231]])), 0.007, `f-lower${s}`, sh(0.5)));
    out.push(c.stroke(c.H(X([[0.05, 0.288 + 0.006 * wide], [0.085, 0.3 + 0.006 * wide], [0.118, 0.288 + 0.004 * wide]])), 0.006, `f-crease${s}`, sh(0.42)));
    // brow: a wedge, heavy at the nose and sharp at the temple; its angle carries the mood
    const inner = (mood === "angry" ? -0.022 : mood === "sad" ? 0.016 : mood === "smirk" && s > 0 ? 0.012 : 0) + browLift * 0.012 + (mood === "wide" ? 0.014 : 0);
    const outer = (mood === "angry" ? 0.014 : mood === "sad" ? -0.012 : 0) + browLift * 0.008 + (mood === "wide" ? 0.01 : 0);
    out.push(c.detail(c.H(X([[0.03, 0.318 + inner], [0.058, 0.338 + inner * 0.6 + outer * 0.2], [0.095, 0.342 + outer], [0.142, 0.318 + outer], [0.096, 0.329 + outer], [0.06, 0.322 + inner * 0.6], [0.034, 0.302 + inner]])), o.brow ?? INK, `f-brow${s}`, 0, 1));
  }
  // nose: a shade plane on the dark side and one small line for the tip
  out.push(c.detail(c.H([[0.004, 0.215], [0.03, 0.152], [0.014, 0.134], [0.0, 0.14]]), sh(0.24), "f-nose"));
  out.push(c.stroke(c.H([[-0.016, 0.139], [0.001, 0.13], [0.02, 0.14]]), 0.008, "f-nostril"));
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
    if (jump > 0.9 && f >= 0 && f < 4) blink = Math.max(blink, [0.6, 1, 0.7, 0.3][f]);
    lift = target[1] * 0.6 * Math.min(1, f / 5);
    prev = target;
    at += 1 + random(`gzt-${name}-${n}`) * 1.6;
  }
  const ph = random(`sway-${name}`) * 6.28;
  return { blink, gaze, browLift: lift, tilt: base.tilt, breath: base.breath, sway: Math.sin(t * 1.7 + ph) * 0.6 + Math.sin(t * 0.63 + ph * 2) * 0.4, pulse: base.pulse };
};
