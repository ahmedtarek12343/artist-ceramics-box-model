import React from "react";
import { random } from "remotion";
import { Flare } from "../comic3d/CineStage";
import { mixHex } from "../comic3d/palette";
import { ellipse, Pt, smooth } from "../comic3d/shapes";
import { FaceMood } from "./face";
import { FigureCtx } from "./Figure";

// The lead heroes' heads, drawn whole (neck, skull, hair, face) for looks that set `ownHead`.
// Head space: x across (front view) or forward (profile), y up; the chin is at 0, the top of the skull at 0.5.
// Light comes from the upper left: the right side of every form carries the shadow shape.

export type HeroHair = "super" | "mane" | "spike" | "slick" | "none";
/** Acting on top of the mood: a mouth (and the brows that go with it). */
export type HeroExpr = "shout" | "grit" | "grin" | "pain" | "laugh" | "happy" | "scared" | "suspicious" | "disgust" | "ooh";
const exprMood = (e: HeroExpr | undefined, m: FaceMood): FaceMood =>
  e === "shout" || e === "grit" || e === "disgust" ? "angry" : e === "grin" || e === "laugh" ? "smirk" : e === "pain" ? "sad" : e === "scared" || e === "ooh" ? "wide" : e === "happy" || e === "suspicious" ? "neutral" : m;
export type HeroFace = {
  skin: string;
  iris: string;
  brow: string;
  hair: HeroHair;
  hairColor: string;
  /** The sheen on the hair. */
  hairLite: string;
  hairDark?: string;
  mood?: FaceMood;
  expr?: HeroExpr;
  /** The frame (on twos) and the idle sway: hair that moves. */
  f?: number;
  sway?: number;
  blink?: number;
  gaze?: [number, number];
  browLift?: number;
  /** 0..1 the mouth open while talking (lip flap): drawn when no expression already opens the mouth. */
  talk?: number;
  sclera?: string;
  /** 0..1 jaw width. */
  jaw?: number;
  cleft?: boolean;
  /** Profile: how far long hair streams out behind (0 hangs, 1 flies). */
  swing?: number;
  /** How far the neck runs down below the chin, in head units (the look's headLift). */
  lift?: number;
  /** Profile: drawn over the neck and under the head (the suit's collar and shoulder slope). */
  between?: () => React.ReactNode[];
  /** false: no curl on the forehead ("super" hair). */
  curl?: boolean;
  /** Pointed ears that sweep up (Namor). */
  pointEars?: boolean;
  /** Dark glasses over the eyes in this colour (front view). */
  shades?: string;
  /** 0..1 age lines: forehead, crow's feet, the folds from nose to mouth, bags under the eyes. */
  age?: number;
  /** A short beard and moustache in this colour (front view). */
  beard?: string;
  /** A thin moustache in two halves and a pointed goatee in this colour, cheeks shaved (Tony Stark). */
  goatee?: string;
  /** "slick" hair: how far the side locks fall, 1 = to the shoulders, 0.45 = to the jaw. */
  locks?: number;
  /** The richer look (December 24, 2026): a second shadow tone, a cool rim light, lights on the skin, eyes with a lid
   *  shadow and two lights, nostrils, locks of hair that move and blow in the wind (`swing`). */
  rich?: boolean;
};

const INK = "#14101A";
const mir = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [-x, y] as Pt).reverse();

/** A drawn line as a shape: thick in the middle, thin at the ends (or any width along the way). */
export const brush = (pts: Pt[], w: number | ((t: number) => number), it = 2): Pt[] => {
  const p = smooth(pts, it, false);
  const n = p.length;
  const A: Pt[] = [];
  const B: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = p[Math.max(0, i - 1)];
    const b = p[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    const t = n > 1 ? i / (n - 1) : 0;
    const h = Math.max(0.0012, (typeof w === "function" ? w(t) : w * (0.28 + 0.72 * Math.sin(Math.PI * t) ** 0.7)) / 2);
    A.push([p[i][0] - ty * h, p[i][1] + tx * h]);
    B.push([p[i][0] + ty * h, p[i][1] - tx * h]);
  }
  return [...A, ...B.reverse()];
};

// ------------------------------------------------------------------------------------------------ front
export const drawHeroFront = (c: FigureCtx, o: HeroFace): React.ReactNode[] => {
  const H = c.H;
  const { skin, blink = 0, gaze = [0, 0], browLift = 0, lift = 0, expr } = o;
  const mood = exprMood(expr, o.mood ?? "neutral");
  const sh = (k: number) => mixHex(skin, "#6A1E38", k);
  const out: React.ReactNode[] = [];
  const mx = (s: number, pts: Pt[]) => (s > 0 ? pts : mir(pts));
  const jw = 0.014 * ((o.jaw ?? 0.5) - 0.5);
  const hc = o.hairColor;
  const hd = o.hairDark ?? mixHex(hc, "#1A0A14", 0.38);
  const line = (pts: Pt[], w: number, key: string, color = INK, it = 2) => c.detail(H(brush(pts, w, it)), color, key);

  // --- neck: thick, with the jaw's shadow across it and the two cords running to the pit of the throat
  const nb = -lift - 0.03;
  out.push(c.shape(H([[-0.108, 0.1], [-0.114, -0.02], [-0.13, nb + 0.04], [-0.075, nb - 0.004], [0, nb - 0.028], [0.075, nb - 0.004], [0.13, nb + 0.04], [0.114, -0.02], [0.108, 0.1]]), skin, "h-neck", { smoothing: 1 }));
  out.push(c.detail(H([[-0.11, 0.07], [0.11, 0.07], [0.116, -0.02], [0.13, nb + 0.04], [0.08, nb + 0.002], [0.064, -0.035], [0.0, -0.05], [-0.064, -0.028], [-0.108, 0.0]]), sh(0.3), "h-necksh", 0, 1));
  out.push(line([[-0.088, -0.005], [-0.05, nb + 0.035], [-0.016, nb - 0.012]], 0.007, "h-cordL", sh(0.52)));
  out.push(line([[0.088, -0.005], [0.05, nb + 0.035], [0.016, nb - 0.012]], 0.007, "h-cordR", sh(0.55)));
  out.push(line([[-0.126, nb + 0.038], [-0.075, nb - 0.004], [0, nb - 0.028], [0.075, nb - 0.004], [0.126, nb + 0.038]], 0.011, "h-collar", INK, 1));

  // --- slicked-back long hair: the locks fall behind the ears to the shoulders
  if (o.hair === "slick")
    for (const s of [-1, 1]) {
      const sw = (o.sway ?? 0) * 0.02;
      const lk = o.locks ?? 1;
      const L = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [x, y >= 0.2 ? y : 0.2 + (y - 0.2) * lk] as Pt);
      out.push(c.shape(H(mx(s, L([[0.13, 0.4], [0.19, 0.37], [0.222, 0.26], [0.232, 0.12], [0.244 + sw, -0.02], [0.262 + sw, -0.15], [0.228 + sw, -0.13], [0.21 + sw, -0.19], [0.182, -0.07], [0.16, 0.08], [0.148, 0.22]]))), s > 0 ? hd : hc, `h-lock${s}`, { smoothing: 1 }));
      out.push(line(mx(s, L([[0.2, 0.3], [0.212, 0.14], [0.226 + sw, -0.04], [0.238 + sw, -0.12]])), 0.006, `h-lockln${s}`, s > 0 ? mixHex(hd, "#000000", 0.3) : hd));
    }
  // --- ears, skull
  if (o.hair !== "mane") for (const s of [-1, 1]) {
    const EAR: Pt[] = o.pointEars ? [[0.158, 0.305], [0.2, 0.34], [0.262, 0.43], [0.226, 0.3], [0.206, 0.235], [0.186, 0.195], [0.16, 0.2]] : [[0.158, 0.305], [0.19, 0.318], [0.206, 0.285], [0.202, 0.235], [0.186, 0.195], [0.16, 0.2]];
    out.push(c.shape(H(mx(s, EAR)), s > 0 ? sh(0.2) : skin, `h-ear${s}`, { smoothing: 1 }));
    out.push(line(mx(s, [[0.176, 0.292], [0.19, 0.27], [0.186, 0.235], [0.174, 0.222]]), 0.006, `h-earin${s}`, sh(0.5)));
  }
  const HEAD: Pt[] = [[0, 0.0], [0.05, 0.002], [0.094 + jw, 0.026], [0.134 + jw, 0.084], [0.154 + jw * 0.6, 0.16], [0.167, 0.24], [0.17, 0.32], [0.16, 0.4], [0.115, 0.468], [0, 0.495]];
  out.push(c.shape(H([...HEAD, ...mir(HEAD).slice(1, -1)]), skin, "h-head", { smoothing: 1 }));

  // --- shadow shapes: the far side plane with the cheek hollow cut into it, the eye sockets, under the lip
  out.push(c.detail(H([[0.1, 0.47], [0.158, 0.4], [0.168, 0.32], [0.165, 0.24], [0.152 + jw * 0.6, 0.16], [0.132 + jw, 0.086], [0.093 + jw, 0.029], [0.05, 0.005], [0.02, 0.003], [0.066, 0.05], [0.1, 0.11], [0.094, 0.17], [0.128, 0.225], [0.136, 0.3], [0.12, 0.39]]), sh(0.2), "h-side", 0, 1));
  out.push(c.detail(H([[0.094, 0.17], [0.1, 0.11], [0.074, 0.062], [0.058, 0.1], [0.07, 0.14]]), sh(0.3), "h-hollow", 0, 1));
  out.push(c.detail(H([[-0.15, 0.185], [-0.112, 0.135], [-0.132, 0.085]]), sh(0.1), "h-hollowL", 0, 1));

  // --- the richer look: a deeper tone inside the shadow side, a cool rim light on its edge, lights on the lit side
  const rich = !!o.rich;
  const lt = (k: number) => mixHex(skin, "#FFF6EA", k);
  if (rich) {
    out.push(c.detail(H([[0.13, 0.44], [0.162, 0.39], [0.169, 0.32], [0.166, 0.24], [0.153 + jw * 0.6, 0.16], [0.133 + jw, 0.086], [0.108 + jw, 0.048], [0.122, 0.1], [0.142, 0.17], [0.151, 0.25], [0.152, 0.33], [0.14, 0.4]]), sh(0.36), "h-core", 0, 1));
    out.push(line([[0.157, 0.385], [0.1645, 0.3], [0.161, 0.22], [0.149 + jw * 0.6, 0.152], [0.129 + jw, 0.088]], 0.008, "h-rim", mixHex(skin, "#BFE0FF", 0.62)));
    out.push(c.detail(H(ellipse(-0.1, 0.168, 0.044, 0.026, 14)), mixHex(skin, "#F0705E", 0.1), "h-blush", 0, 0));
    out.push(c.detail(H([[-0.152, 0.225], [-0.132, 0.252], [-0.104, 0.226], [-0.13, 0.204]]), lt(0.3), "h-cheekhi", 0, 2));
    out.push(c.detail(H([[-0.128, 0.385], [-0.09, 0.43], [-0.03, 0.444], [-0.062, 0.408], [-0.108, 0.362]]), lt(0.4), "h-browhi", 0, 2));
    out.push(c.detail(H(ellipse(-0.012, 0.032, 0.024, 0.012, 10)), lt(0.42), "h-chinhi", 0, 0));
  }

  // a cowl goes on over the skull and under the eyes and brows
  if (o.between) out.push(...o.between());
  // --- brows and eyes
  const BROW: Record<FaceMood, [number, number]> = { neutral: [-0.006, 0], angry: [-0.024, 0.006], smirk: [-0.008, 0.002], wide: [0.018, 0.016], sad: [0.016, -0.012] };
  const open = (expr === "pain" ? 0.42 : mood === "wide" ? 1.2 : mood === "angry" ? 0.68 : mood === "smirk" ? 0.8 : 0.86) * (1 - 0.93 * blink);
  const ey0 = 0.258;
  // a suspicious face looks out of the corner of its eyes
  const gz: [number, number] = expr === "suspicious" ? [1.7, -0.3] : gaze;
  for (const s of [-1, 1]) {
    let [bi, bo] = BROW[mood];
    if (mood === "smirk" && s > 0) [bi, bo] = [0.008, 0.014];
    if (expr === "laugh") [bi, bo] = [0.014, 0.008];
    if (expr === "happy") [bi, bo] = [0.012, 0.014];
    if (expr === "scared") [bi, bo] = [0.036, -0.008];
    if (expr === "suspicious") [bi, bo] = s < 0 ? [-0.024, -0.006] : [0.012, 0.028];
    if (expr === "disgust") [bi, bo] = s < 0 ? [-0.028, 0.002] : [-0.014, 0.014];
    if (expr === "ooh") [bi, bo] = [0.022, 0.018];
    bi += browLift * 0.01;
    bo += browLift * 0.008;
    // how far this eye is open: a lopsided face narrows one eye more than the other
    const op = open * (expr === "suspicious" ? (s < 0 ? 0.5 : 0.8) : expr === "happy" ? 0.9 : expr === "scared" ? 1.1 : expr === "disgust" ? (s < 0 ? 0.6 : 0.78) : 1);
    const E = (pts: Pt[]) => H(mx(s, pts.map(([x, y]) => [x, ey0 + (y - ey0) * op] as Pt)));
    out.push(c.detail(H(mx(s, [[0.024, 0.296 + bi], [0.14, 0.304 + bo], [0.15, 0.268], [0.126, 0.24], [0.06, 0.234], [0.028, 0.25]])), sh(s > 0 ? 0.3 : 0.2), `h-sock${s}`, 0, 1));
    if (expr === "laugh") {
      // laughing: the eyes squeeze shut into arches, the cheeks push up under them
      out.push(line(mx(s, [[0.036, 0.25], [0.058, 0.27], [0.088, 0.278], [0.118, 0.27], [0.142, 0.252]]), 0.012, `h-lid${s}`));
      out.push(line(mx(s, [[0.062, 0.232], [0.094, 0.226], [0.13, 0.236]]), 0.005, `h-low${s}`, sh(0.6)));
      const mid = (bi + bo) / 2;
      out.push(c.detail(H(mx(s, [[0.018, 0.29 + bi], [0.032, 0.317 + bi], [0.086, 0.329 + mid], [0.132, 0.321 + bo], [0.162, 0.298 + bo], [0.128, 0.307 + bo], [0.086, 0.31 + mid], [0.044, 0.296 + bi]])), o.brow, `h-brow${s}`, 0.005, 1));
      continue;
    }
    out.push(c.detail(E([[0.038, 0.253], [0.056, 0.272], [0.09, 0.281], [0.119, 0.275], [0.136, 0.26], [0.114, 0.243], [0.08, 0.2375], [0.053, 0.242]]), o.sclera ?? "#F6F1EA", `h-white${s}`, 0, 1));
    // the upper lid's shadow across the top of the eyeball
    if (rich && !o.sclera) out.push(c.detail(E([[0.04, 0.254], [0.056, 0.272], [0.09, 0.281], [0.119, 0.275], [0.135, 0.26], [0.118, 0.265], [0.09, 0.27], [0.058, 0.262]]), "#C4C8DE", `h-lidsh${s}`, 0, 1));
    if (blink < 0.75) {
      const ik = expr === "scared" ? 0.78 : 1; // fear: small irises, white all round them
      const ix = s * 0.086 + gz[0] * 0.013;
      const iy = ey0 + 0.002 * op + gz[1] * 0.004;
      const r = Math.min(0.0195, 0.0215 * op) * ik;
      out.push(c.detail(H(ellipse(ix, iy, 0.0195 * ik, r, 14)), mixHex(o.iris, "#101020", 0.45), `h-irisA${s}`));
      out.push(c.detail(H(ellipse(ix, iy - r * 0.08, 0.0158 * ik, r * 0.8, 12)), o.iris, `h-iris${s}`));
      if (rich) out.push(c.detail(H(ellipse(ix, iy - r * 0.4, 0.0118 * ik, r * 0.36, 10)), mixHex(o.iris, "#FFFFFF", 0.45), `h-irisL${s}`));
      out.push(c.detail(H(ellipse(ix, iy, 0.0082 * ik, Math.min(r * 0.85, 0.0082 * ik), 8)), INK, `h-pupil${s}`));
      out.push(c.detail(H(ellipse(ix - 0.007, iy + r * 0.42, 0.0048, 0.0048, 6)), "#FFFFFF", `h-glint${s}`));
      if (rich) out.push(c.detail(H(ellipse(ix + 0.0075, iy - r * 0.5, 0.0026, 0.0026, 6)), "#FFFFFF", `h-glintB${s}`));
    }
    // the upper lid: one heavy line, flicking out past the corner; a thin lower lid on the outer half
    out.push(c.detail(E(brush([[0.03, 0.247], [0.052, 0.271], [0.09, 0.283], [0.122, 0.277], [0.146, 0.262]], (t) => 0.006 + 0.012 * Math.sin(Math.PI * Math.min(1, t * 1.25)) ** 0.8)), INK, `h-lid${s}`));
    if (expr === "happy") {
      // a real smile reaches the eyes: the cheek pushes the lower lid up into an arch
      out.push(line(mx(s, [[0.05, 0.238], [0.09, 0.249], [0.134, 0.24]]), 0.008, `h-low${s}`, sh(0.66)));
      out.push(line(mx(s, [[0.058, 0.222], [0.096, 0.216], [0.136, 0.226]]), 0.005, `h-cheekup${s}`, sh(0.42)));
    } else out.push(c.detail(E(brush([[0.066, 0.2385], [0.096, 0.238], [0.126, 0.249]], 0.006)), sh(0.62), `h-low${s}`));
    if (mood !== "angry") out.push(line(mx(s, [[0.05, 0.288 + bi * 0.5], [0.09, 0.297 + (bi + bo) * 0.25], [0.132, 0.288 + bo * 0.5]]), 0.005, `h-crease${s}`, sh(0.5)));
    const mid = (bi + bo) / 2;
    out.push(c.detail(H(mx(s, [[0.018, 0.29 + bi], [0.032, 0.317 + bi], [0.086, 0.329 + mid], [0.132, 0.321 + bo], [0.162, 0.298 + bo], [0.128, 0.307 + bo], [0.086, 0.31 + mid], [0.044, 0.296 + bi]])), o.brow, `h-brow${s}`, 0.005, 1));
    if (rich) out.push(line(mx(s, [[0.04, 0.312 + bi], [0.086, 0.322 + mid], [0.128, 0.315 + bo]]), 0.004, `h-browhi${s}`, mixHex(o.brow, "#FFFFFF", 0.35)));
  }
  if ((mood === "angry" || mood === "neutral") && expr !== "happy") for (const s of [-1, 1]) out.push(line([[s * 0.012, 0.31], [s * 0.009, 0.284]], 0.006, `h-frown${s}`, sh(0.6)));
  // fear knits the brows up in the middle; disgust wrinkles the top of the nose
  if (expr === "scared") {
    for (const s of [-1, 1]) out.push(line([[s * 0.01, 0.334], [s * 0.014, 0.312]], 0.006, `h-knit${s}`, sh(0.6)));
    for (const [i, y] of [0.372, 0.398].entries()) out.push(line([[-0.07, y - 0.008], [-0.03, y + 0.004], [0, y], [0.03, y + 0.004], [0.07, y - 0.008]], 0.005, `h-worry${i}`, sh(0.45)));
    out.push(c.detail(H([[-0.132, 0.4], [-0.119, 0.366], [-0.128, 0.348], [-0.141, 0.352], [-0.146, 0.368]]), "#BFE6FF", "h-sweat", 0.005, 1));
    out.push(c.detail(H(ellipse(-0.136, 0.362, 0.004, 0.006, 6)), "#FFFFFF", "h-sweathi"));
  }
  if (expr === "disgust") for (const [i, y] of [0.282, 0.266].entries()) out.push(line([[-0.02, y + 0.006], [0, y], [0.02, y + 0.006]], 0.005, `h-wrinkle${i}`, sh(0.6)));

  if (o.shades) {
    out.push(c.detail(H([[-0.158, 0.3], [-0.02, 0.296], [0, 0.284], [0.02, 0.296], [0.158, 0.3], [0.15, 0.25], [0.122, 0.226], [0.05, 0.226], [0.022, 0.252], [0, 0.262], [-0.022, 0.252], [-0.05, 0.226], [-0.122, 0.226], [-0.15, 0.25]]), o.shades, "h-shades", 0.01, 1));
    out.push(c.detail(H([[-0.13, 0.285], [-0.07, 0.288], [-0.1, 0.262]]), mixHex(o.shades, "#FFFFFF", 0.35), "h-shadeshi", 0, 2));
    out.push(c.detail(H([[0.06, 0.285], [0.12, 0.288], [0.09, 0.262]]), mixHex(o.shades, "#FFFFFF", 0.25), "h-shadeshi2", 0, 2));
  }
  // --- nose: a shadow down its far side, the tip and one wing in line
  out.push(c.detail(H([[0.012, 0.29], [0.02, 0.22], [0.034, 0.178], [0.046, 0.16], [0.03, 0.146], [0.006, 0.15], [0.012, 0.19], [0.004, 0.24]]), sh(0.26), "h-nosesh", 0, 1));
  out.push(c.detail(H([[-0.026, 0.143], [0.03, 0.143], [0.018, 0.126], [-0.014, 0.126]]), sh(0.26), "h-undernose", 0, 1));
  // the nostrils flare when he shouts, is afraid or angry; disgust pulls one wing up
  const nf = expr === "shout" || expr === "scared" || expr === "grit" ? 1 : mood === "angry" ? 0.6 : 0;
  const nu = expr === "disgust" ? 0.008 : 0;
  out.push(line([[-0.034 - nf * 0.006, 0.163], [-0.03 - nf * 0.006, 0.148], [-0.012, 0.146], [0, 0.139], [0.014, 0.146 + nu * 0.5], [0.032 + nf * 0.006, 0.148 + nu], [0.038 + nf * 0.006, 0.164 + nu]], 0.009, "h-nose"));
  if (rich) {
    for (const s of [-1, 1]) out.push(c.detail(H(ellipse(s * (0.017 + nf * 0.003), 0.1475 + (s > 0 ? nu * 0.6 : 0), 0.008 + nf * 0.002, 0.0042 + nf * 0.0015, 8)), sh(0.72), `h-nostril${s}`));
    out.push(c.detail(H(ellipse(-0.007, 0.162, 0.009, 0.0065, 8)), lt(0.6), "h-nosehi"));
    out.push(line([[-0.006, 0.272], [-0.008, 0.2]], 0.005, "h-bridgehi", lt(0.5)));
    if (expr === "disgust") out.push(line([[0.03, 0.2], [0.044, 0.182], [0.046, 0.166]], 0.006, "h-nosefold", sh(0.6)));
  }
  out.push(line([[-0.012, 0.275], [-0.016, 0.21]], 0.005, "h-bridge", sh(0.42)));

  // --- a goatee: the moustache in two halves, the patch under the lip, the chin with a point swept up each jaw
  if (o.goatee) {
    const gc = o.goatee;
    for (const sd of [-1, 1]) out.push(c.detail(H(mx(sd, [[0.005, 0.121], [0.022, 0.13], [0.05, 0.123], [0.074, 0.1], [0.08, 0.082], [0.06, 0.1], [0.03, 0.113], [0.005, 0.112]])), gc, `h-gs${sd}`, 0, 1));
    const G: Pt[] = [[0, 0.064], [0.013, 0.056], [0.016, 0.042], [0.05, 0.046], [0.086, 0.07], [0.118 + jw, 0.112], [0.112 + jw, 0.05], [0.074, 0.006], [0.036, -0.012], [0, -0.016]];
    out.push(c.detail(H([...G, ...mir(G).slice(1, -1)]), gc, "h-gt", 0, 1));
    out.push(c.detail(H([[0.018, 0.04], [0.05, 0.045], [0.086, 0.069], [0.118 + jw, 0.111], [0.112 + jw, 0.05], [0.074, 0.006], [0.036, -0.012], [0.02, 0.01]]), mixHex(gc, "#05020A", 0.4), "h-gtsh", 0, 1));
    out.push(line([[-0.07, 0.036], [-0.04, 0.012], [-0.008, 0.004]], 0.006, "h-gthi", mixHex(gc, "#FFFFFF", 0.28)));
  }
  // --- a short beard along the jaw and round the chin, a moustache; the lips stay clear
  if (o.beard) {
    const bc = o.beard;
    const OUT: Pt[] = [[0.172, 0.25], [0.168, 0.17], [0.148 + jw, 0.086], [0.104 + jw, 0.02], [0.052, -0.008], [0, -0.014]];
    const IN: Pt[] = [[0.15, 0.25], [0.134, 0.18], [0.104, 0.13], [0.074, 0.094], [0.056, 0.06], [0.024, 0.05], [0, 0.05]];
    // left side top to chin, right side chin to top, right cheek line down to the lip, left cheek line back up
    const ring: Pt[] = [...OUT.map(([x, y]) => [-x, y] as Pt), ...OUT.slice(0, -1).reverse(), ...IN.slice(0, -1), ...IN.slice(0, -1).reverse().map(([x, y]) => [-x, y] as Pt)];
    out.push(c.detail(H(ring), bc, "h-beard", 0, 1));
    out.push(c.detail(H([[0.06, 0.06], [0.11, 0.13], [0.14, 0.2], [0.168, 0.17], [0.148 + jw, 0.086], [0.104 + jw, 0.02], [0.052, -0.008], [0.03, 0.03]]), mixHex(bc, "#1A0A14", 0.18), "h-beardsh", 0, 1));
    out.push(c.detail(H([[-0.072, 0.1], [-0.05, 0.124], [-0.02, 0.13], [0, 0.126], [0.02, 0.13], [0.05, 0.124], [0.072, 0.1], [0.046, 0.108], [0, 0.112], [-0.046, 0.108]]), bc, "h-stache", 0, 1));
    for (const [i, x] of [-0.11, -0.07, -0.03, 0.03, 0.07, 0.11].entries()) out.push(line([[x * 1.05, 0.05 - Math.abs(x) * 0.2], [x, 0.02 - Math.abs(x) * 0.25]], 0.004, `h-bh${i}`, mixHex(bc, "#1A0A14", 0.45)));
  }

  // --- mouth
  const y0 = 0.094;
  if (expr === "shout") {
    out.push(c.detail(H([[-0.046, 0.109], [0, 0.114], [0.046, 0.109], [0.043, 0.05], [0, 0.033], [-0.043, 0.05]]), "#3E0F1A", "h-mouth", 0.01, 1));
    out.push(c.detail(H([[-0.036, 0.107], [0, 0.111], [0.036, 0.107], [0.034, 0.093], [-0.034, 0.093]]), "#FFFFFF", "h-teeth"));
    out.push(c.detail(H(ellipse(0, 0.053, 0.024, 0.013, 10)), "#C8505A", "h-tongue"));
    for (const s of [-1, 1]) out.push(line(mx(s, [[0.04, 0.152], [0.064, 0.115], [0.062, 0.07]]), 0.007, `h-fold${s}`, sh(0.55)));
  } else if (expr === "laugh") {
    out.push(c.detail(H([[-0.06, 0.112], [-0.03, 0.106], [0, 0.104], [0.03, 0.106], [0.06, 0.112], [0.052, 0.076], [0.03, 0.046], [0, 0.036], [-0.03, 0.046], [-0.052, 0.076]]), "#3E0F1A", "h-mouth", 0.01, 1));
    out.push(c.detail(H([[-0.05, 0.109], [-0.024, 0.104], [0, 0.102], [0.024, 0.104], [0.05, 0.109], [0.046, 0.093], [0, 0.087], [-0.046, 0.093]]), "#FFFFFF", "h-teeth"));
    out.push(c.detail(H(ellipse(0, 0.052, 0.027, 0.012, 10)), "#C8505A", "h-tongue"));
    for (const s of [-1, 1]) out.push(line(mx(s, [[0.044, 0.158], [0.072, 0.122], [0.07, 0.084]]), 0.007, `h-fold${s}`, sh(0.55)));
  } else if (expr === "grit" || expr === "pain") {
    const sk = expr === "pain" ? 0.008 : 0;
    out.push(c.detail(H([[-0.052, 0.107 - sk], [0.052, 0.107 + sk], [0.056, 0.079 + sk], [-0.056, 0.079 - sk]]), "#FFFFFF", "h-mouth", 0.009, 1));
    out.push(line([[-0.054, 0.093 - sk], [0.054, 0.093 + sk]], 0.005, "h-teethl"));
    for (const x of [-0.03, -0.01, 0.01, 0.03]) out.push(line([[x, 0.105], [x, 0.081]], 0.004, `h-tooth${x}`, "#8A8090"));
    for (const s of [-1, 1]) out.push(line(mx(s, [[0.04, 0.152], [0.066, 0.118], [0.068, 0.086]]), 0.007, `h-fold${s}`, sh(0.55)));
  } else if (expr === "grin") {
    out.push(c.detail(H([[-0.05, 0.098], [0, 0.094], [0.056, 0.108], [0.044, 0.078], [0.004, 0.068], [-0.036, 0.078]]), "#FFFFFF", "h-mouth", 0.009, 1));
    out.push(line([[-0.04, 0.088], [0.0, 0.082], [0.048, 0.094]], 0.004, "h-teethl", "#8A8090"));
  } else if (expr === "happy") {
    // an open smile: the top teeth, the tongue low, a dimple each side
    out.push(c.detail(H([[-0.06, 0.11], [-0.03, 0.101], [0, 0.099], [0.03, 0.101], [0.06, 0.11], [0.048, 0.08], [0.026, 0.063], [0, 0.058], [-0.026, 0.063], [-0.048, 0.08]]), "#3E0F1A", "h-mouth", 0.01, 1));
    out.push(c.detail(H([[-0.05, 0.107], [-0.026, 0.1], [0, 0.098], [0.026, 0.1], [0.05, 0.107], [0.043, 0.091], [0, 0.085], [-0.043, 0.091]]), "#FFFFFF", "h-teeth"));
    out.push(c.detail(H(ellipse(0, 0.068, 0.022, 0.008, 10)), "#C8505A", "h-tongue"));
    for (const s of [-1, 1]) out.push(line(mx(s, [[0.064, 0.122], [0.075, 0.107], [0.07, 0.09]]), 0.006, `h-fold${s}`, sh(0.55)));
    if (rich) out.push(c.detail(H(ellipse(-0.006, 0.05, 0.014, 0.005, 8)), lt(0.5), "h-liphi"));
  } else if (expr === "scared") {
    // the mouth pulled open and down at the corners, both rows of teeth showing
    out.push(c.detail(H([[-0.046, 0.098], [-0.02, 0.106], [0.02, 0.105], [0.046, 0.097], [0.052, 0.07], [0.032, 0.05], [0, 0.047], [-0.032, 0.05], [-0.052, 0.07]]), "#3E0F1A", "h-mouth", 0.01, 1));
    out.push(c.detail(H([[-0.036, 0.099], [-0.018, 0.103], [0.018, 0.102], [0.036, 0.098], [0.032, 0.091], [-0.032, 0.091]]), "#FFFFFF", "h-teeth"));
    out.push(c.detail(H([[-0.036, 0.064], [0.036, 0.064], [0.028, 0.054], [0, 0.051], [-0.028, 0.054]]), "#FFFFFF", "h-teethl"));
    for (const s of [-1, 1]) out.push(line(mx(s, [[0.05, 0.118], [0.066, 0.094], [0.062, 0.066]]), 0.007, `h-fold${s}`, sh(0.55)));
  } else if (expr === "suspicious") {
    // lips pressed and pushed to one side
    out.push(c.detail(H([[-0.03, y0 - 0.004], [-0.006, y0 + 0.008], [0.012, y0 + 0.008], [0.044, y0 + 0.012], [0.022, y0 - 0.004], [-0.014, y0 - 0.01]]), mixHex(skin, "#A0484A", 0.28), "h-lipU", 0, 1));
    out.push(line([[-0.034, y0 - 0.008], [-0.006, y0 - 0.003], [0.024, y0 + 0.001], [0.05, y0 + 0.013]], 0.012, "h-mouth"));
    out.push(line([[0.054, y0 + 0.026], [0.062, y0 + 0.013], [0.058, y0 + 0.002]], 0.006, "h-tuck", sh(0.55)));
    out.push(c.detail(H([[-0.02, y0 - 0.03], [0.006, y0 - 0.033], [0.03, y0 - 0.026], [0.02, y0 - 0.038], [-0.012, y0 - 0.04]]), sh(0.24), "h-underlip", 0, 1));
  } else if (expr === "disgust") {
    // the top lip pulled up on one side off the teeth, the other corner turned down
    out.push(c.detail(H([[-0.052, y0 - 0.014], [-0.024, y0 + 0.001], [0.008, y0 + 0.01], [0.044, y0 + 0.02], [0.054, y0 + 0.003], [0.032, y0 - 0.014], [0, y0 - 0.017], [-0.03, y0 - 0.021]]), "#FFFFFF", "h-mouth", 0.009, 1));
    out.push(line([[-0.04, y0 - 0.012], [0, y0 - 0.004], [0.048, y0 + 0.006]], 0.004, "h-teethl", "#8A8090"));
    out.push(line([[0.04, 0.158], [0.068, 0.13], [0.072, 0.1]], 0.007, "h-fold1", sh(0.58)));
    out.push(line([[-0.056, y0 - 0.014], [-0.064, y0 - 0.03]], 0.006, "h-fold-1", sh(0.5)));
  } else if (expr === "ooh") {
    // a small round mouth
    out.push(c.detail(H(ellipse(0, 0.086, 0.029, 0.032, 18)), mixHex(skin, "#A0484A", 0.34), "h-lipU"));
    out.push(c.detail(H(ellipse(0, 0.086, 0.0215, 0.0255, 16)), INK, "h-lipI"));
    out.push(c.detail(H(ellipse(0, 0.086, 0.018, 0.022, 16)), "#3E0F1A", "h-mouth"));
    if (rich) out.push(c.detail(H(ellipse(-0.008, 0.068, 0.008, 0.0035, 6)), lt(0.6), "h-liphi"));
  } else if ((o.talk ?? 0) > 0.1 && expr !== "suspicious" && expr !== "disgust") {
    // talking: the mouth opens as far as the syllable is loud; top teeth from a half-open mouth on, the tongue when it is wide
    const tk = Math.min(1, o.talk ?? 0);
    const w = 0.036 + 0.01 * tk;
    const yt = y0 + 0.012;
    const yb = yt - 0.014 - 0.046 * tk;
    const up = mood === "smirk" ? 0.006 : mood === "sad" || mood === "angry" ? -0.005 : 0; // the corners keep the mood
    out.push(c.detail(H([[-w, yt - 0.005 + up], [-w * 0.4, yt], [w * 0.4, yt], [w, yt - 0.005 + up], [w * 0.8, yb + 0.012], [w * 0.36, yb], [-w * 0.36, yb], [-w * 0.8, yb + 0.012]]), "#3E0F1A", "h-mouth", 0.01, 1));
    if (tk > 0.35) out.push(c.detail(H([[-w * 0.74, yt - 0.006], [0, yt - 0.003], [w * 0.74, yt - 0.006], [w * 0.68, yt - 0.016], [-w * 0.68, yt - 0.016]]), "#FFFFFF", "h-teeth"));
    if (tk > 0.6) out.push(c.detail(H(ellipse(0, yb + 0.012, 0.02, 0.007, 10)), "#C8505A", "h-tongue"));
  } else if (mood === "wide") {
    out.push(c.detail(H([[-0.036, 0.103], [0, 0.108], [0.036, 0.103], [0.03, 0.068], [0, 0.058], [-0.03, 0.068]]), "#4A1420", "h-mouth", 0.009, 1));
    out.push(c.detail(H([[-0.028, 0.101], [0, 0.104], [0.028, 0.101], [0.026, 0.091], [-0.026, 0.091]]), "#FFFFFF", "h-teeth"));
  } else {
    const M: Record<string, Pt[]> = {
      neutral: [[-0.054, y0 - 0.003], [-0.022, y0 + 0.001], [0, y0 - 0.002], [0.022, y0 + 0.001], [0.056, y0 - 0.003]],
      angry: [[-0.056, y0 - 0.012], [-0.024, y0 - 0.001], [0, y0 - 0.002], [0.024, y0 - 0.001], [0.058, y0 - 0.012]],
      smirk: [[-0.052, y0 - 0.004], [-0.016, y0 - 0.002], [0.02, y0], [0.05, y0 + 0.011], [0.064, y0 + 0.022]],
      sad: [[-0.05, y0 - 0.013], [-0.02, y0 - 0.002], [0, y0], [0.02, y0 - 0.002], [0.05, y0 - 0.013]],
    };
    out.push(c.detail(H([[-0.04, y0], [-0.012, y0 + 0.011], [0, y0 + 0.008], [0.012, y0 + 0.011], [0.04, y0], [0.02, y0 - 0.004], [-0.02, y0 - 0.004]]), mixHex(skin, "#A0484A", 0.28), "h-lipU", 0, 1));
    out.push(c.detail(H([[-0.034, y0 - 0.004], [0.034, y0 - 0.004], [0.024, y0 - 0.024], [0, y0 - 0.028], [-0.024, y0 - 0.024]]), mixHex(skin, "#B05A56", 0.2), "h-lipL", 0, 1));
    out.push(line(M[mood], 0.012, "h-mouth"));
    if (rich) out.push(c.detail(H(ellipse(-0.008, y0 - 0.016, 0.012, 0.0045, 8)), mixHex(skin, "#FFFFFF", 0.55), "h-liphi"));
    out.push(c.detail(H([[-0.026, y0 - 0.03], [0, y0 - 0.034], [0.026, y0 - 0.03], [0.016, y0 - 0.04], [-0.016, y0 - 0.04]]), sh(0.24), "h-underlip", 0, 1));
    if (mood === "angry") for (const s of [-1, 1]) out.push(line(mx(s, [[0.04, 0.152], [0.062, 0.118], [0.066, 0.094]]), 0.006, `h-fold${s}`, sh(0.5)));
  }
  if (expr !== "shout" && expr !== "laugh" && expr !== "scared") out.push(line([[-0.03, 0.036], [0, 0.029], [0.03, 0.036]], 0.006, "h-chin", sh(0.48)));
  if (o.cleft) out.push(line([[0.001, 0.028], [0.001, 0.006]], 0.007, "h-cleft", sh(0.55)));
  out.push(line([[0.148, 0.198], [0.126, 0.14]], 0.006, "h-cheek", sh(0.5)));
  if (o.age) {
    const a = Math.min(1, o.age);
    const w = 0.004 + 0.003 * a;
    for (const [i, y] of [0.36, 0.385, 0.41].entries()) out.push(line([[-0.1, y - 0.006], [-0.05, y + 0.004], [0, y], [0.05, y + 0.004], [0.1, y - 0.006]], w, `h-fh${i}`, sh(0.42)));
    for (const s of [-1, 1]) {
      out.push(line(mx(s, [[0.04, 0.16], [0.07, 0.12], [0.076, 0.07]]), w + 0.001, `h-nl${s}`, sh(0.5)));
      out.push(line(mx(s, [[0.06, 0.222], [0.095, 0.214], [0.13, 0.228]]), w, `h-bag${s}`, sh(0.42)));
      out.push(line(mx(s, [[0.15, 0.27], [0.165, 0.262]]), w, `h-crow${s}a`, sh(0.45)));
      out.push(line(mx(s, [[0.148, 0.252], [0.162, 0.24]]), w, `h-crow${s}b`, sh(0.45)));
      out.push(line(mx(s, [[0.1, 0.03], [0.118, 0.06]]), w, `h-jowl${s}`, sh(0.4)));
    }
  }

  // --- hair
  if (o.hair === "none") {
    // bald: a shine on the crown
    out.push(c.detail(H([[-0.11, 0.42], [-0.05, 0.47], [0.03, 0.478], [-0.02, 0.455], [-0.08, 0.425], [-0.1, 0.39]]), mixHex(skin, "#FFFFFF", 0.4), "h-shine", 0, 2));
  } else if (o.hair === "slick") {
    // swept straight back off a widow's peak, comb lines running to the crown
    const OUTER: Pt[] = [[-0.152, 0.25], [-0.184, 0.32], [-0.19, 0.41], [-0.164, 0.49], [-0.09, 0.538], [0.0, 0.55], [0.09, 0.538], [0.164, 0.49], [0.19, 0.41], [0.184, 0.32], [0.152, 0.25]];
    const LINE: Pt[] = [[0.148, 0.27], [0.15, 0.335], [0.13, 0.392], [0.078, 0.418], [0.032, 0.414], [0.0, 0.392], [-0.032, 0.414], [-0.078, 0.418], [-0.13, 0.392], [-0.15, 0.335], [-0.148, 0.27]];
    out.push(c.shape(H([...OUTER, ...LINE]), hc, "h-hair", { smoothing: 1 }));
    out.push(c.detail(H([[0.05, 0.54], [0.09, 0.536], [0.162, 0.488], [0.188, 0.41], [0.182, 0.32], [0.152, 0.254], [0.148, 0.272], [0.15, 0.335], [0.13, 0.392], [0.12, 0.45]]), hd, "h-hairsh", 0, 1));
    for (const [i, pts] of ([
      [[-0.12, 0.41], [-0.13, 0.46], [-0.1, 0.515]],
      [[-0.06, 0.425], [-0.06, 0.48], [-0.04, 0.535]],
      [[0.0, 0.405], [0.006, 0.47], [0.02, 0.54]],
      [[0.06, 0.425], [0.07, 0.48], [0.07, 0.53]],
    ] as Pt[][]).entries())
      out.push(line(pts, 0.006, `h-comb${i}`, i < 2 ? o.hairLite : mixHex(hc, o.hairLite, 0.5), 1));
    out.push(line(LINE.slice(1, -1), 0.008, "h-hairline", INK, 1));
  } else if (o.hair === "super") {
    // short and neat, a side part, sideburns, the curl on the forehead
    const OUTER: Pt[] = [[-0.156, 0.228], [-0.18, 0.3], [-0.19, 0.4], [-0.166, 0.485], [-0.09, 0.536], [0.02, 0.55], [0.112, 0.527], [0.174, 0.47], [0.192, 0.39], [0.181, 0.3], [0.156, 0.228]];
    const LINE: Pt[] = [[0.146, 0.262], [0.147, 0.325], [0.128, 0.372], [0.086, 0.4], [0.04, 0.39], [0.012, 0.412], [-0.04, 0.405], [-0.1, 0.39], [-0.136, 0.36], [-0.148, 0.32], [-0.147, 0.262]];
    out.push(c.shape(H([...OUTER, ...LINE]), hc, "h-hair", { smoothing: 1 }));
    out.push(c.detail(H([[0.06, 0.538], [0.112, 0.524], [0.172, 0.468], [0.189, 0.39], [0.179, 0.3], [0.156, 0.232], [0.147, 0.265], [0.148, 0.325], [0.13, 0.372], [0.1, 0.392], [0.14, 0.44]]), hd, "h-hairsh", 0, 1));
    out.push(c.detail(H([[-0.165, 0.42], [-0.13, 0.49], [-0.06, 0.53], [0.03, 0.535], [-0.02, 0.508], [-0.09, 0.478], [-0.135, 0.425], [-0.15, 0.37]]), o.hairLite, "h-hairhi", 0, 2));
    out.push(c.detail(H([[0.03, 0.5], [0.095, 0.488], [0.14, 0.445], [0.1, 0.462], [0.05, 0.47]]), o.hairLite, "h-hairhi2", 0, 2));
    out.push(line([[-0.04, 0.4], [-0.02, 0.46], [0.03, 0.512]], 0.006, "h-part", mixHex(hc, o.hairLite, 0.5)));
    out.push(line(LINE.slice(1, -1), 0.008, "h-hairline", INK, 1));
    // the curl
    if (o.curl !== false) out.push(c.detail(H(brush([[0.03, 0.416], [-0.006, 0.4], [-0.03, 0.372], [-0.022, 0.347], [0.004, 0.348]], (t) => 0.019 * (1 - t) ** 0.7 + 0.005)), hc, "h-curl", 0.006));
  } else if (o.hair === "spike") {
    // short and spiky, swept up and back, two locks falling onto the forehead
    const OUTER: Pt[] = [[-0.156, 0.228], [-0.185, 0.31], [-0.198, 0.4], [-0.222, 0.462], [-0.176, 0.47], [-0.168, 0.54], [-0.13, 0.598], [-0.098, 0.548], [-0.06, 0.628], [-0.018, 0.562], [0.03, 0.645], [0.058, 0.568], [0.116, 0.62], [0.118, 0.54], [0.188, 0.556], [0.172, 0.478], [0.218, 0.432], [0.19, 0.372], [0.184, 0.3], [0.156, 0.228]];
    const LINE: Pt[] = [[0.146, 0.262], [0.147, 0.325], [0.128, 0.372], [0.09, 0.392], [0.058, 0.352], [0.042, 0.402], [0.0, 0.412], [-0.036, 0.37], [-0.056, 0.405], [-0.1, 0.392], [-0.136, 0.36], [-0.148, 0.32], [-0.147, 0.262]];
    out.push(c.shape(H([...OUTER, ...LINE]), hc, "h-hair"));
    out.push(c.detail(H([[0.07, 0.56], [0.116, 0.6], [0.12, 0.535], [0.18, 0.54], [0.168, 0.476], [0.205, 0.432], [0.18, 0.372], [0.175, 0.3], [0.154, 0.236], [0.147, 0.265], [0.148, 0.325], [0.13, 0.372], [0.1, 0.39], [0.14, 0.45], [0.11, 0.5]]), hd, "h-hairsh"));
    for (const [i, pts] of ([
      [[-0.15, 0.4], [-0.16, 0.47], [-0.13, 0.57]],
      [[-0.09, 0.42], [-0.08, 0.5], [-0.06, 0.6]],
      [[-0.02, 0.43], [0.0, 0.52], [0.026, 0.615]],
      [[0.05, 0.43], [0.08, 0.5], [0.108, 0.59]],
    ] as Pt[][]).entries())
      out.push(line(pts, 0.008, `h-spk${i}`, o.hairLite, 1));
    out.push(line(LINE.slice(1, -1), 0.008, "h-hairline", INK, 1));
  } else {
    // a mane, parted in the middle, falling past the jaw on both sides
    // the ends sway and ripple; in the wind (`swing`, rich look) the lower half streams off toward -x and lifts
    const sg = rich ? Math.max(0, Math.min(1, o.swing ?? 0)) : 0;
    const sv = (pts: Pt[], blow = 1): Pt[] =>
      pts.map(([x, y]) => {
        // the hair on the far side (+x) is sheltered by the head: it lifts a little, it does not blow across the face
        const k = Math.max(0, 0.34 - y) * blow * (1 - 0.72 * Math.min(1, Math.max(0, (x + 0.04) / 0.1)));
        return [x + (o.sway ?? 0) * 0.07 * Math.max(0, 0.14 - y) + 0.012 * Math.sin((o.f ?? 0) * 0.22 + y * 9) * Math.max(0, 0.2 - y) - sg * (1.5 * k * k + 0.07 * Math.sin((o.f ?? 0) * 0.5 + y * 13) * k), y + sg * 0.55 * k * k] as Pt;
      });
    const R: Pt[] = [[0.03, 0.562], [0.13, 0.536], [0.2, 0.45], [0.232, 0.33], [0.246, 0.15], [0.242, -0.02], [0.214, -0.14], [0.168, -0.05], [0.142, 0.08], [0.152, 0.19], [0.143, 0.275], [0.11, 0.35], [0.05, 0.402], [0.0, 0.432]];
    out.push(c.shape(H(sv([...mir(R), ...R.slice(0, -1)])), hc, "h-hair", { smoothing: 2 }));
    out.push(c.detail(H(sv([[0.08, 0.545], [0.13, 0.53], [0.198, 0.447], [0.229, 0.33], [0.243, 0.15], [0.239, -0.02], [0.214, -0.13], [0.2, -0.04], [0.196, 0.12], [0.186, 0.3], [0.15, 0.43]])), hd, "h-hairsh", 0, 2));
    for (const s of [-1, 1]) {
      out.push(line(sv(mx(s, [[0.0, 0.432], [0.05, 0.402], [0.11, 0.35], [0.143, 0.275], [0.152, 0.19], [0.142, 0.08], [0.168, -0.05]])), 0.009, `h-hairline${s}`, INK, 1));
      out.push(line(sv(mx(s, [[0.03, 0.5], [0.12, 0.43], [0.178, 0.3], [0.19, 0.14], [0.186, 0.0]])), 0.007, `h-strandA${s}`, s > 0 ? mixHex(hd, "#1A0A14", 0.25) : hd));
      out.push(line(mx(s, [[0.06, 0.535], [0.165, 0.44], [0.212, 0.28], [0.222, 0.1]]), 0.006, `h-strandB${s}`, s > 0 ? mixHex(hd, "#1A0A14", 0.25) : hd));
    }
    out.push(c.detail(H([[-0.2, 0.42], [-0.15, 0.5], [-0.07, 0.545], [-0.02, 0.548], [-0.09, 0.5], [-0.15, 0.42], [-0.19, 0.3], [-0.215, 0.3]]), o.hairLite, "h-hairhi", 0, 2));
    out.push(c.detail(H([[-0.232, 0.2], [-0.21, 0.2], [-0.2, 0.04], [-0.215, -0.06], [-0.234, 0.02]]), o.hairLite, "h-hairhi2", 0, 2));
    out.push(line([[0.0, 0.432], [0.0, 0.5], [0.004, 0.558]], 0.007, "h-part", hd));
    if (rich) {
      const deep = mixHex(hd, "#5A2A14", 0.4);
      // a lock each side of the parting that falls over the edge of the face, its tip free to move
      for (const s of [-1, 1]) {
        out.push(c.detail(H(sv(mx(s, brush([[0.012, 0.445], [0.07, 0.405], [0.126, 0.33], [0.15, 0.235], [0.146, 0.14], [0.158, 0.06]], (t) => 0.03 * (1 - t) ** 0.6 + 0.004, 3)), s > 0 ? 0.15 : 1)), s > 0 ? hd : hc, `h-lockF${s}`));
        out.push(line(sv(mx(s, [[0.04, 0.425], [0.105, 0.35], [0.138, 0.25], [0.14, 0.16]]), s > 0 ? 0.15 : 1), 0.005, `h-lockFl${s}`, s > 0 ? deep : o.hairLite));
        // strands: light ones on the lit side, deep ones in the shadow
        out.push(line(sv(mx(s, [[0.09, 0.52], [0.185, 0.4], [0.218, 0.22], [0.222, 0.04], [0.2, -0.08]]), s > 0 ? 0.35 : 1), 0.006, `h-strandC${s}`, s > 0 ? deep : o.hairLite));
        out.push(line(sv(mx(s, [[0.2, 0.2], [0.208, 0.06], [0.19, -0.06]]), s > 0 ? 0.35 : 1), 0.005, `h-strandD${s}`, s > 0 ? deep : hd));
        out.push(line(sv(mx(s, [[0.17, 0.1], [0.176, 0.0], [0.166, -0.07]]), s > 0 ? 0.35 : 1), 0.005, `h-strandE${s}`, s > 0 ? deep : hd));
      }
      // the deep shadow where the hair falls behind the jaw, a cool rim on its far edge, the bright ring on the crown
      out.push(line(sv([[0.218, 0.42], [0.238, 0.3], [0.244, 0.15], [0.24, 0.0]], 0.35), 0.007, "h-hairrim", mixHex(hc, "#CFE6FF", 0.6)));
      out.push(line([[-0.176, 0.41], [-0.12, 0.474], [-0.04, 0.5], [0.04, 0.494]], 0.012, "h-ring", "#FFFFFF"));
    }
  }
  return out;
};

/** Long hair down the back, behind the body (front view): goes in the costume's `under` layer. */
export const maneBack = (c: FigureCtx, color: string, dark: string, sway = 0, swing = 0, f = 0): React.ReactNode[] => {
  const k = sway * 0.012 - Math.max(0, swing) * (0.16 + 0.02 * Math.sin(f * 0.5));
  const P: Pt[] = [[-0.2, 0.42], [-0.245, 0.15], [-0.25, -0.06], [-0.225 + k, -0.2], [-0.16 + k, -0.27], [-0.08 + k, -0.235], [0 + k, -0.275], [0.08 + k, -0.235], [0.16 + k, -0.27], [0.225 + k, -0.2], [0.25, -0.06], [0.245, 0.15], [0.2, 0.42], [0, 0.5]];
  return [c.shape(c.H(P), dark, "h-maneback", { smoothing: 2 }), c.detail(c.H([[-0.22, 0.1], [-0.2, -0.16], [-0.15 + k, -0.24], [-0.17, -0.05], [-0.19, 0.1]]), color, "h-manehi", 0, 2)];
};

// ------------------------------------------------------------------------------------------------ profile
/** Where the eye is in the profile head (for beams): head-space [x, y]. */
export const HERO_EYE_SIDE: Pt = [0.158, 0.257];

export const drawHeroSide = (c: FigureCtx, o: HeroFace): React.ReactNode[] => {
  const H = c.H;
  const { skin, blink = 0, lift = 0, expr } = o;
  const mood = exprMood(expr, o.mood ?? "neutral");
  const sh = (k: number) => mixHex(skin, "#6A1E38", k);
  const out: React.ReactNode[] = [];
  const hc = o.hairColor;
  const hd = o.hairDark ?? mixHex(hc, "#1A0A14", 0.38);
  const line = (pts: Pt[], w: number, key: string, color = INK, it = 2) => c.detail(H(brush(pts, w, it)), color, key);
  const nb = -lift - 0.03;
  const wide = mood === "wide" || expr === "shout";

  // --- neck: set back under the skull, leaning forward to the jaw
  out.push(c.shape(H([[-0.122, 0.16], [-0.14, 0.02], [-0.16, nb], [0.03, nb - 0.02], [0.05, -0.02], [0.075, 0.05]]), skin, "s-neck", { smoothing: 1 }));
  out.push(c.detail(H([[-0.03, 0.08], [0.075, 0.05], [0.052, -0.02], [0.032, nb - 0.018], [-0.03, nb - 0.01], [-0.012, -0.03]]), sh(0.3), "s-necksh", 0, 1));
  if (o.between) out.push(...o.between());

  // --- skull and face in one outline
  const drop = expr === "shout" ? 0.04 : wide ? 0.02 : 0;
  const P: Pt[] = [
    [-0.12, 0.085], [-0.168, 0.16], [-0.188, 0.28], [-0.166, 0.39], [-0.1, 0.465], [0.0, 0.495], [0.09, 0.476], [0.15, 0.425], [0.172, 0.355],
    [0.177, 0.31], [0.188, 0.292], [0.178, 0.264], [0.206, 0.205], [0.234, 0.166], [0.204, 0.147], [0.198, 0.134], [0.209, 0.118],
    [0.196, 0.103 - drop * 0.4], [0.205, 0.087 - drop], [0.188, 0.066 - drop], [0.197, 0.04 - drop], [0.172, 0.006 - drop], [0.1, 0.02 - drop * 0.6], [0.0, 0.085],
  ];
  out.push(c.shape(H(P), skin, "s-skull", { smoothing: 1 }));
  // shadow: a band along the jaw and up under the cheekbone, the eye socket, under the nose and lip
  out.push(c.detail(H([[-0.005, 0.17], [0.04, 0.11], [0.1, 0.06], [0.168, 0.04 - drop], [0.17, 0.01 - drop], [0.1, 0.024 - drop * 0.6], [0.002, 0.088], [-0.03, 0.13]]), sh(0.22), "s-jawsh", 0, 1));
  out.push(c.detail(H([[0.1, 0.298], [0.176, 0.3], [0.176, 0.268], [0.15, 0.238], [0.112, 0.24]]), sh(0.24), "s-sock", 0, 1));
  out.push(c.detail(H([[0.2, 0.2], [0.23, 0.168], [0.206, 0.15], [0.19, 0.16]]), sh(0.24), "s-nosesh", 0, 1));
  out.push(c.detail(H([[0.176, 0.082 - drop], [0.203, 0.086 - drop], [0.189, 0.068 - drop], [0.172, 0.066 - drop]]), sh(0.24), "s-underlip", 0, 1));
  out.push(line([[0.094, 0.215], [0.066, 0.16], [0.08, 0.115]], 0.006, "s-cheek", sh(0.5)));

  // --- hair
  if (o.hair === "none") {
    out.push(c.detail(H([[-0.1, 0.44], [-0.02, 0.485], [0.06, 0.48], [0.0, 0.462], [-0.07, 0.43]]), mixHex(skin, "#FFFFFF", 0.4), "s-shine", 0, 2));
  } else if (o.hair !== "mane") {
    out.push(c.shape(H([[0.172, 0.378], [0.13, 0.386], [0.096, 0.356], [0.072, 0.31], [0.048, 0.276], [0.042, 0.216], [0.014, 0.21], [0.012, 0.275], [-0.015, 0.296], [-0.05, 0.27], [-0.06, 0.2], [-0.076, 0.13], [-0.126, 0.086], [-0.18, 0.16], [-0.2, 0.28], [-0.176, 0.4], [-0.108, 0.482], [0.0, 0.516], [0.1, 0.498], [0.163, 0.447], [0.187, 0.402]]), hc, "s-hair", { smoothing: 1 }));
    out.push(c.detail(H([[-0.128, 0.085], [-0.182, 0.16], [-0.202, 0.28], [-0.178, 0.4], [-0.13, 0.46], [-0.15, 0.33], [-0.13, 0.2], [-0.08, 0.13]]), hd, "s-hairsh", 0, 2));
    out.push(c.detail(H([[-0.1, 0.455], [-0.02, 0.5], [0.08, 0.492], [0.15, 0.44], [0.08, 0.462], [0.0, 0.47], [-0.07, 0.435]]), o.hairLite, "s-hairhi", 0, 2));
    out.push(c.detail(H([[0.03, 0.42], [0.1, 0.43], [0.085, 0.4], [0.05, 0.385]]), o.hairLite, "s-hairhi2", 0, 2));
    out.push(line([[0.17, 0.378], [0.13, 0.386], [0.096, 0.356], [0.072, 0.31], [0.048, 0.276], [0.042, 0.216]], 0.008, "s-hairline", INK, 1));
    out.push(c.detail(H(brush([[0.172, 0.392], [0.198, 0.376], [0.206, 0.35], [0.192, 0.336]], (t) => 0.02 * (1 - t) ** 0.7 + 0.005)), hc, "s-curl", 0.006));
  } else {
    const sg = Math.max(-0.4, Math.min(1, o.swing ?? 0));
    const wave = (y: number, ph: number) => 0.05 * Math.sin((o.f ?? 0) * 0.3 + y * 15 + ph) * Math.max(0, 0.2 - y) * (0.5 + Math.abs(sg));
    const sw = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [x - sg * Math.max(0, 0.2 - y) * 0.95 + wave(y, 0), y + Math.abs(sg) * Math.max(0, 0.2 - y) * 0.5 + wave(y, 1.6) * 0.6] as Pt);
    const M: Pt[] = [[0.186, 0.362], [0.172, 0.44], [0.1, 0.51], [0.0, 0.532], [-0.11, 0.503], [-0.19, 0.42], [-0.226, 0.3], [-0.246, 0.14], [-0.268, -0.04], [-0.305, -0.22], [-0.255, -0.2], [-0.23, -0.285], [-0.185, -0.215], [-0.155, -0.26], [-0.12, -0.16], [-0.085, -0.04], [-0.04, 0.03], [0.004, -0.05], [0.036, -0.13], [0.064, 0.02], [0.06, 0.2], [0.072, 0.3], [0.124, 0.35]];
    out.push(c.shape(H(sw(M)), hc, "s-hair", { smoothing: 2 }));
    out.push(c.detail(H(sw([[-0.15, 0.36], [-0.21, 0.24], [-0.238, 0.1], [-0.26, -0.05], [-0.285, -0.2], [-0.22, -0.255], [-0.2, -0.1], [-0.17, 0.08], [-0.13, 0.2]])), hd, "s-hairsh", 0, 2));
    out.push(c.detail(H([[-0.1, 0.47], [-0.01, 0.51], [0.09, 0.495], [0.15, 0.44], [0.08, 0.465], [0.0, 0.475], [-0.07, 0.445]]), o.hairLite, "s-hairhi", 0, 2));
    out.push(line(sw([[-0.04, 0.42], [-0.12, 0.28], [-0.16, 0.1], [-0.19, -0.1]]), 0.007, "s-strandA", hd));
    out.push(line(sw([[0.03, 0.4], [-0.03, 0.26], [-0.075, 0.1], [-0.1, -0.04]]), 0.007, "s-strandB", hd));
    out.push(line(sw([[0.124, 0.35], [0.072, 0.3], [0.06, 0.2], [0.064, 0.02], [0.036, -0.13]]), 0.008, "s-hairline", INK, 1));
  }
  if (o.hair !== "mane") {
    out.push(c.detail(H([[-0.04, 0.268], [-0.024, 0.29], [0.002, 0.284], [0.008, 0.25], [-0.004, 0.205], [-0.024, 0.192], [-0.034, 0.215]]), skin, "s-ear", 0.01, 1));
    out.push(line([[-0.026, 0.268], [-0.006, 0.262], [-0.004, 0.236], [-0.02, 0.214]], 0.007, "s-earin", sh(0.5)));
  }

  // --- eye and brow
  const k = expr === "pain" ? 0.4 : mood === "wide" ? 1.22 : mood === "angry" ? 0.8 : 1;
  const open = k * (1 - 0.92 * blink);
  const ey0 = 0.256;
  const E = (pts: Pt[]): Pt[] => H(pts.map(([x, y]) => [x, ey0 + (y - ey0) * open] as Pt));
  out.push(c.detail(E([[0.112, 0.254], [0.132, 0.273], [0.158, 0.277], [0.176, 0.262], [0.158, 0.243], [0.13, 0.242]]), o.sclera ?? "#F6F1EA", "s-eye", 0, 1));
  if (blink < 0.75) {
    out.push(c.detail(E(ellipse(0.158, 0.259, 0.0115, 0.0165, 10)), mixHex(o.iris, "#101020", 0.25), "s-iris"));
    out.push(c.detail(E(ellipse(0.163, 0.259, 0.006, 0.0095, 8)), INK, "s-pupil"));
    out.push(c.detail(H(ellipse(0.154, ey0 + 0.008 * open, 0.0038, 0.0038, 6)), "#FFFFFF", "s-glint"));
  }
  out.push(c.detail(E(brush(mood === "angry" ? [[0.1, 0.268], [0.132, 0.279], [0.16, 0.277], [0.182, 0.258]] : [[0.1, 0.256], [0.13, 0.278], [0.16, 0.281], [0.182, 0.264]], (t) => 0.006 + 0.012 * Math.sin(Math.PI * Math.min(1, t * 1.2)) ** 0.8)), INK, "s-lid"));
  out.push(c.detail(E(brush([[0.128, 0.2415], [0.156, 0.242], [0.172, 0.252]], 0.005)), sh(0.6), "s-low"));
  const BROW: Record<FaceMood, Pt[]> = {
    neutral: [[0.09, 0.3], [0.1, 0.32], [0.15, 0.326], [0.192, 0.3], [0.15, 0.306], [0.108, 0.303]],
    smirk: [[0.09, 0.304], [0.1, 0.326], [0.15, 0.334], [0.192, 0.31], [0.15, 0.314], [0.108, 0.309]],
    angry: [[0.086, 0.318], [0.098, 0.336], [0.15, 0.322], [0.196, 0.28], [0.186, 0.276], [0.146, 0.3], [0.104, 0.314]],
    wide: [[0.092, 0.316], [0.102, 0.338], [0.15, 0.35], [0.19, 0.332], [0.15, 0.332], [0.11, 0.322]],
    sad: [[0.09, 0.298], [0.1, 0.316], [0.15, 0.334], [0.19, 0.334], [0.15, 0.316], [0.108, 0.3]],
  };
  out.push(c.detail(H(BROW[mood]), o.brow, "s-brow", 0.005, 1));

  // --- nostril and mouth
  out.push(line([[0.198, 0.168], [0.208, 0.158], [0.22, 0.158]], 0.007, "s-nostril"));
  if (expr === "shout") {
    out.push(c.detail(H([[0.152, 0.122], [0.207, 0.118], [0.203, 0.05], [0.16, 0.046]]), "#3E0F1A", "s-mouth", 0.009, 1));
    out.push(c.detail(H([[0.162, 0.12], [0.206, 0.117], [0.206, 0.104], [0.162, 0.106]]), "#FFFFFF", "s-teeth"));
    out.push(c.detail(H([[0.166, 0.064], [0.2, 0.066], [0.2, 0.054], [0.168, 0.051]]), "#C8505A", "s-tongue"));
    out.push(line([[0.148, 0.146], [0.14, 0.1], [0.15, 0.05]], 0.006, "s-fold", sh(0.55)));
  } else if (expr === "grit" || expr === "pain" || expr === "grin") {
    out.push(c.detail(H([[0.164, 0.119], [0.205, 0.116], [0.201, 0.09], [0.166, 0.094]]), "#FFFFFF", "s-teeth", 0.008, 1));
    out.push(line([[0.166, 0.107], [0.203, 0.104]], 0.004, "s-teethl"));
    if (expr !== "grin") out.push(line([[0.15, 0.142], [0.143, 0.11], [0.15, 0.08]], 0.006, "s-fold", sh(0.55)));
  } else if (wide) {
    out.push(c.detail(H([[0.158, 0.118], [0.206, 0.116], [0.203, 0.068], [0.164, 0.066]]), "#4A1420", "s-mouth", 0.009, 1));
    out.push(c.detail(H([[0.166, 0.116], [0.205, 0.115], [0.205, 0.104], [0.166, 0.105]]), "#FFFFFF", "s-teeth"));
  } else {
    const M: Pt[] = mood === "smirk" ? [[0.146, 0.118], [0.176, 0.104], [0.2, 0.103]] : mood === "sad" || mood === "angry" ? [[0.15, 0.09], [0.178, 0.102], [0.2, 0.103]] : [[0.15, 0.098], [0.178, 0.103], [0.2, 0.103]];
    out.push(line(M, 0.011, "s-mouth"));
    if (mood === "angry") out.push(line([[0.15, 0.142], [0.143, 0.11], [0.15, 0.08]], 0.006, "s-fold", sh(0.55)));
  }
  return out;
};

/** Out for the "dark" drawing of a card: what is missing in it is the light its own eyes give (scripts/card_cut.py). */
export const LAMPS = { off: false };
/** Eyes lit from inside: two angry almonds, gold with a white heart, their light on the lids, the nose and the hair. `k` 0..1. */
export const eyeLamps = (c: FigureCtx, k: number, color: string, core: string, f: number): React.ReactNode[] => {
  if (k <= 0.02) return [];
  const H = c.H;
  const fl = 0.94 + 0.06 * Math.sin(f * 0.9) * Math.sin(f * 0.37);
  const out: React.ReactNode[] = [];
  ([[-0.086, 0.258, -1], [0.086, 0.258, 1]] as [number, number, number][]).forEach(([x, y, t], n) => {
    // an angry almond: the inner corner low, the outer one high
    const eye = (m: number): Pt[] => [[x - t * 0.05 * m, y - 0.011 * m], [x - t * 0.012 * m, y + 0.012 * m], [x + t * 0.03 * m, y + 0.018 * m], [x + t * 0.058 * m, y + 0.02 * m], [x + t * 0.036 * m, y - 0.008 * m], [x - t * 0.004 * m, y - 0.017 * m]];
    out.push(c.detail(H(eye(0.7 + 0.42 * k)), LAMPS.off ? "#000000" : color, `el-a${n}`, 0, 1));
    out.push(c.detail(H(eye(0.5 + 0.38 * k)), LAMPS.off ? "#000000" : core, `el-b${n}`, 0, 1));
    if (LAMPS.off) return;
    const p = H([[x, y]])[0];
    out.push(<Flare key={`el-f${n}`} at={[p[0], p[1], 0.6]} size={0.36 * (0.7 + 0.3 * k) * fl} color={color} power={1.2} k={0.42 * k} />);
    out.push(<Flare key={`el-g${n}`} at={[p[0], p[1], 0.61]} size={0.62 * fl} color={color} power={1} k={0.07 * k} />);
  });
  return out;
};

/**
 * Eyes that burn: a hot shape over each eye with a white core, a streak of light through it, flames licking off it
 * and a soft bloom. `k` 0..1 is how hard they burn; `f` is the frame (on twos) so the flames flicker.
 */
export const eyeBurn = (c: FigureCtx, k: number, color: string, core: string, f: number, side: boolean): React.ReactNode[] => {
  if (k <= 0.02) return [];
  const H = c.H;
  const two = Math.floor(f / 2);
  const out: React.ReactNode[] = [];
  const hot = mixHex(color, core, 0.55);
  // [x, y, the way the tail and the flames go: outward from the nose in front view, back over the temple in profile]
  const eyes: [number, number, number][] = side ? [[HERO_EYE_SIDE[0], HERO_EYE_SIDE[1], -1]] : [[-0.086, 0.258, -1], [0.086, 0.258, 1]];
  eyes.forEach(([x, y, t], n) => {
    const r = (s: string) => random(`eb-${s}-${n}-${two}`);
    const fl = 0.85 + 0.3 * r("f");
    const halo = (m: number): Pt[] => [[x - t * (0.04 + 0.015 * k) * m, y], [x, y + (0.014 + 0.024 * k * fl) * m], [x + t * (0.07 + 0.1 * k) * fl * m, y + 0.012 * k], [x, y - (0.012 + 0.02 * k) * m]];
    out.push(c.detail(H(halo(1)), color, `eb-a${n}`, 0, 1));
    for (let i = 0; i < 3; i++) {
      const base: Pt = [x + t * 0.022 * i, y + 0.012];
      const tip: Pt = [x + t * (0.11 + 0.06 * i + 0.05 * r(`x${i}`)) * (0.5 + k), y + (0.026 + 0.04 * r(`y${i}`) + 0.014 * i) * (0.4 + k)];
      const mid: Pt = [x + t * (0.03 + 0.025 * i), (base[1] + tip[1]) / 2 + 0.012];
      out.push(c.detail(H(brush([base, mid, tip], (u) => 0.024 * k * (1 - u) ** 0.8 + 0.003)), i % 2 ? hot : color, `eb-w${n}${i}`));
    }
    out.push(c.detail(H(halo(0.62)), hot, `eb-b${n}`, 0, 1));
    out.push(c.detail(H(brush([[x - t * 0.09 * k, y], [x, y + 0.002], [x + t * (0.2 + 0.12 * fl) * k, y + 0.012]], 0.016 * k)), core, `eb-s${n}`));
    out.push(c.detail(H(ellipse(x + t * 0.004, y, 0.027, 0.0135, 12)), core, `eb-c${n}`));
    const p = H([[x, y]])[0];
    out.push(<Flare key={`eb-f${n}`} at={[p[0], p[1], 0.16]} size={(0.3 + 0.25 * k) * fl} color={color} power={3} k={0.4 * k} />);
  });
  return out;
};
