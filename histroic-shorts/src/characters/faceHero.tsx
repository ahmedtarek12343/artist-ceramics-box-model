import React from "react";
import { mixHex } from "../comic3d/palette";
import { ellipse, Pt, smooth } from "../comic3d/shapes";
import { FaceMood } from "./face";
import { FigureCtx } from "./Figure";

// The lead heroes' heads, drawn whole (neck, skull, hair, face) for looks that set `ownHead`.
// Head space: x across (front view) or forward (profile), y up; the chin is at 0, the top of the skull at 0.5.
// Light comes from the upper left: the right side of every form carries the shadow shape.

export type HeroHair = "super" | "mane";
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
  blink?: number;
  gaze?: [number, number];
  browLift?: number;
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
  const { skin, mood = "neutral", blink = 0, gaze = [0, 0], browLift = 0, lift = 0 } = o;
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

  // --- ears, skull
  if (o.hair !== "mane") for (const s of [-1, 1]) {
    out.push(c.shape(H(mx(s, [[0.158, 0.305], [0.19, 0.318], [0.206, 0.285], [0.202, 0.235], [0.186, 0.195], [0.16, 0.2]])), s > 0 ? sh(0.2) : skin, `h-ear${s}`, { smoothing: 1 }));
    out.push(line(mx(s, [[0.176, 0.292], [0.19, 0.27], [0.186, 0.235], [0.174, 0.222]]), 0.006, `h-earin${s}`, sh(0.5)));
  }
  const HEAD: Pt[] = [[0, 0.0], [0.05, 0.002], [0.094 + jw, 0.026], [0.134 + jw, 0.084], [0.154 + jw * 0.6, 0.16], [0.167, 0.24], [0.17, 0.32], [0.16, 0.4], [0.115, 0.468], [0, 0.495]];
  out.push(c.shape(H([...HEAD, ...mir(HEAD).slice(1, -1)]), skin, "h-head", { smoothing: 1 }));

  // --- shadow shapes: the far side plane with the cheek hollow cut into it, the eye sockets, under the lip
  out.push(c.detail(H([[0.1, 0.47], [0.158, 0.4], [0.168, 0.32], [0.165, 0.24], [0.152 + jw * 0.6, 0.16], [0.132 + jw, 0.086], [0.093 + jw, 0.029], [0.05, 0.005], [0.02, 0.003], [0.066, 0.05], [0.1, 0.11], [0.094, 0.17], [0.128, 0.225], [0.136, 0.3], [0.12, 0.39]]), sh(0.2), "h-side", 0, 1));
  out.push(c.detail(H([[0.094, 0.17], [0.1, 0.11], [0.074, 0.062], [0.058, 0.1], [0.07, 0.14]]), sh(0.3), "h-hollow", 0, 1));
  out.push(c.detail(H([[-0.15, 0.185], [-0.112, 0.135], [-0.132, 0.085]]), sh(0.1), "h-hollowL", 0, 1));

  // --- brows and eyes
  const BROW: Record<FaceMood, [number, number]> = { neutral: [-0.006, 0], angry: [-0.024, 0.006], smirk: [-0.008, 0.002], wide: [0.018, 0.016], sad: [0.016, -0.012] };
  const open = (mood === "wide" ? 1.2 : mood === "angry" ? 0.68 : mood === "smirk" ? 0.8 : 0.86) * (1 - 0.93 * blink);
  const ey0 = 0.258;
  for (const s of [-1, 1]) {
    let [bi, bo] = BROW[mood];
    if (mood === "smirk" && s > 0) [bi, bo] = [0.008, 0.014];
    bi += browLift * 0.01;
    bo += browLift * 0.008;
    const E = (pts: Pt[]) => H(mx(s, pts.map(([x, y]) => [x, ey0 + (y - ey0) * open] as Pt)));
    out.push(c.detail(H(mx(s, [[0.024, 0.296 + bi], [0.14, 0.304 + bo], [0.15, 0.268], [0.126, 0.24], [0.06, 0.234], [0.028, 0.25]])), sh(s > 0 ? 0.3 : 0.2), `h-sock${s}`, 0, 1));
    out.push(c.detail(E([[0.038, 0.253], [0.056, 0.272], [0.09, 0.281], [0.119, 0.275], [0.136, 0.26], [0.114, 0.243], [0.08, 0.2375], [0.053, 0.242]]), o.sclera ?? "#F6F1EA", `h-white${s}`, 0, 1));
    if (blink < 0.75) {
      const ix = s * 0.086 + gaze[0] * 0.013;
      const iy = ey0 + 0.002 * open + gaze[1] * 0.004;
      const r = Math.min(0.0195, 0.0215 * open);
      out.push(c.detail(H(ellipse(ix, iy, 0.0195, r, 14)), mixHex(o.iris, "#101020", 0.45), `h-irisA${s}`));
      out.push(c.detail(H(ellipse(ix, iy - r * 0.08, 0.0158, r * 0.8, 12)), o.iris, `h-iris${s}`));
      out.push(c.detail(H(ellipse(ix, iy, 0.0082, Math.min(r * 0.85, 0.0082), 8)), INK, `h-pupil${s}`));
      out.push(c.detail(H(ellipse(ix - 0.007, iy + r * 0.42, 0.0048, 0.0048, 6)), "#FFFFFF", `h-glint${s}`));
    }
    // the upper lid: one heavy line, flicking out past the corner; a thin lower lid on the outer half
    out.push(c.detail(E(brush([[0.03, 0.247], [0.052, 0.271], [0.09, 0.283], [0.122, 0.277], [0.146, 0.262]], (t) => 0.006 + 0.012 * Math.sin(Math.PI * Math.min(1, t * 1.25)) ** 0.8)), INK, `h-lid${s}`));
    out.push(c.detail(E(brush([[0.066, 0.2385], [0.096, 0.238], [0.126, 0.249]], 0.006)), sh(0.62), `h-low${s}`));
    if (mood !== "angry") out.push(line(mx(s, [[0.05, 0.288 + bi * 0.5], [0.09, 0.297 + (bi + bo) * 0.25], [0.132, 0.288 + bo * 0.5]]), 0.005, `h-crease${s}`, sh(0.5)));
    const mid = (bi + bo) / 2;
    out.push(c.detail(H(mx(s, [[0.018, 0.29 + bi], [0.032, 0.317 + bi], [0.086, 0.329 + mid], [0.132, 0.321 + bo], [0.162, 0.298 + bo], [0.128, 0.307 + bo], [0.086, 0.31 + mid], [0.044, 0.296 + bi]])), o.brow, `h-brow${s}`, 0.005, 1));
  }
  if (mood === "angry" || mood === "neutral") for (const s of [-1, 1]) out.push(line([[s * 0.012, 0.31], [s * 0.009, 0.284]], 0.006, `h-frown${s}`, sh(0.6)));

  // --- nose: a shadow down its far side, the tip and one wing in line
  out.push(c.detail(H([[0.012, 0.29], [0.02, 0.22], [0.034, 0.178], [0.046, 0.16], [0.03, 0.146], [0.006, 0.15], [0.012, 0.19], [0.004, 0.24]]), sh(0.26), "h-nosesh", 0, 1));
  out.push(c.detail(H([[-0.026, 0.143], [0.03, 0.143], [0.018, 0.126], [-0.014, 0.126]]), sh(0.26), "h-undernose", 0, 1));
  out.push(line([[-0.034, 0.163], [-0.03, 0.148], [-0.012, 0.146], [0, 0.139], [0.014, 0.146], [0.032, 0.148], [0.038, 0.164]], 0.009, "h-nose"));
  out.push(line([[-0.012, 0.275], [-0.016, 0.21]], 0.005, "h-bridge", sh(0.42)));

  // --- mouth
  const y0 = 0.094;
  if (mood === "wide") {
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
    out.push(c.detail(H([[-0.026, y0 - 0.03], [0, y0 - 0.034], [0.026, y0 - 0.03], [0.016, y0 - 0.04], [-0.016, y0 - 0.04]]), sh(0.24), "h-underlip", 0, 1));
    if (mood === "angry") for (const s of [-1, 1]) out.push(line(mx(s, [[0.04, 0.152], [0.062, 0.118], [0.066, 0.094]]), 0.006, `h-fold${s}`, sh(0.5)));
  }
  out.push(line([[-0.03, 0.036], [0, 0.029], [0.03, 0.036]], 0.006, "h-chin", sh(0.48)));
  if (o.cleft) out.push(line([[0.001, 0.028], [0.001, 0.006]], 0.007, "h-cleft", sh(0.55)));
  out.push(line([[0.148, 0.198], [0.126, 0.14]], 0.006, "h-cheek", sh(0.5)));

  // --- hair
  if (o.hair === "super") {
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
    out.push(c.detail(H(brush([[0.03, 0.416], [-0.006, 0.4], [-0.03, 0.372], [-0.022, 0.347], [0.004, 0.348]], (t) => 0.019 * (1 - t) ** 0.7 + 0.005)), hc, "h-curl", 0.006));
  } else {
    // a mane, parted in the middle, falling past the jaw on both sides
    const R: Pt[] = [[0.03, 0.562], [0.13, 0.536], [0.2, 0.45], [0.232, 0.33], [0.246, 0.15], [0.242, -0.02], [0.214, -0.14], [0.168, -0.05], [0.142, 0.08], [0.152, 0.19], [0.143, 0.275], [0.11, 0.35], [0.05, 0.402], [0.0, 0.432]];
    out.push(c.shape(H([...mir(R), ...R.slice(0, -1)]), hc, "h-hair", { smoothing: 2 }));
    out.push(c.detail(H([[0.08, 0.545], [0.13, 0.53], [0.198, 0.447], [0.229, 0.33], [0.243, 0.15], [0.239, -0.02], [0.214, -0.13], [0.2, -0.04], [0.196, 0.12], [0.186, 0.3], [0.15, 0.43]]), hd, "h-hairsh", 0, 2));
    for (const s of [-1, 1]) {
      out.push(line(mx(s, [[0.0, 0.432], [0.05, 0.402], [0.11, 0.35], [0.143, 0.275], [0.152, 0.19], [0.142, 0.08], [0.168, -0.05]]), 0.009, `h-hairline${s}`, INK, 1));
      out.push(line(mx(s, [[0.03, 0.5], [0.12, 0.43], [0.178, 0.3], [0.19, 0.14], [0.186, 0.0]]), 0.007, `h-strandA${s}`, s > 0 ? mixHex(hd, "#1A0A14", 0.25) : hd));
      out.push(line(mx(s, [[0.06, 0.535], [0.165, 0.44], [0.212, 0.28], [0.222, 0.1]]), 0.006, `h-strandB${s}`, s > 0 ? mixHex(hd, "#1A0A14", 0.25) : hd));
    }
    out.push(c.detail(H([[-0.2, 0.42], [-0.15, 0.5], [-0.07, 0.545], [-0.02, 0.548], [-0.09, 0.5], [-0.15, 0.42], [-0.19, 0.3], [-0.215, 0.3]]), o.hairLite, "h-hairhi", 0, 2));
    out.push(c.detail(H([[-0.232, 0.2], [-0.21, 0.2], [-0.2, 0.04], [-0.215, -0.06], [-0.234, 0.02]]), o.hairLite, "h-hairhi2", 0, 2));
    out.push(line([[0.0, 0.432], [0.0, 0.5], [0.004, 0.558]], 0.007, "h-part", hd));
  }
  return out;
};

/** Long hair down the back, behind the body (front view): goes in the costume's `under` layer. */
export const maneBack = (c: FigureCtx, color: string, dark: string, sway = 0): React.ReactNode[] => {
  const k = sway * 0.012;
  const P: Pt[] = [[-0.2, 0.42], [-0.245, 0.15], [-0.25, -0.06], [-0.225 + k, -0.2], [-0.16 + k, -0.27], [-0.08 + k, -0.235], [0 + k, -0.275], [0.08 + k, -0.235], [0.16 + k, -0.27], [0.225 + k, -0.2], [0.25, -0.06], [0.245, 0.15], [0.2, 0.42], [0, 0.5]];
  return [c.shape(c.H(P), dark, "h-maneback", { smoothing: 2 }), c.detail(c.H([[-0.22, 0.1], [-0.2, -0.16], [-0.15 + k, -0.24], [-0.17, -0.05], [-0.19, 0.1]]), color, "h-manehi", 0, 2)];
};

// ------------------------------------------------------------------------------------------------ profile
/** Where the eye is in the profile head (for beams): head-space [x, y]. */
export const HERO_EYE_SIDE: Pt = [0.158, 0.257];

export const drawHeroSide = (c: FigureCtx, o: HeroFace): React.ReactNode[] => {
  const H = c.H;
  const { skin, mood = "neutral", blink = 0, lift = 0 } = o;
  const sh = (k: number) => mixHex(skin, "#6A1E38", k);
  const out: React.ReactNode[] = [];
  const hc = o.hairColor;
  const hd = o.hairDark ?? mixHex(hc, "#1A0A14", 0.38);
  const line = (pts: Pt[], w: number, key: string, color = INK, it = 2) => c.detail(H(brush(pts, w, it)), color, key);
  const nb = -lift - 0.03;
  const wide = mood === "wide";

  // --- neck: set back under the skull, leaning forward to the jaw
  out.push(c.shape(H([[-0.122, 0.16], [-0.14, 0.02], [-0.16, nb], [0.03, nb - 0.02], [0.05, -0.02], [0.075, 0.05]]), skin, "s-neck", { smoothing: 1 }));
  out.push(c.detail(H([[-0.03, 0.08], [0.075, 0.05], [0.052, -0.02], [0.032, nb - 0.018], [-0.03, nb - 0.01], [-0.012, -0.03]]), sh(0.3), "s-necksh", 0, 1));
  if (o.between) out.push(...o.between());

  // --- skull and face in one outline
  const drop = wide ? 0.02 : 0;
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
  if (o.hair === "super") {
    out.push(c.shape(H([[0.172, 0.378], [0.13, 0.386], [0.096, 0.356], [0.072, 0.31], [0.048, 0.276], [0.042, 0.216], [0.014, 0.21], [0.012, 0.275], [-0.015, 0.296], [-0.05, 0.27], [-0.06, 0.2], [-0.076, 0.13], [-0.126, 0.086], [-0.18, 0.16], [-0.2, 0.28], [-0.176, 0.4], [-0.108, 0.482], [0.0, 0.516], [0.1, 0.498], [0.163, 0.447], [0.187, 0.402]]), hc, "s-hair", { smoothing: 1 }));
    out.push(c.detail(H([[-0.128, 0.085], [-0.182, 0.16], [-0.202, 0.28], [-0.178, 0.4], [-0.13, 0.46], [-0.15, 0.33], [-0.13, 0.2], [-0.08, 0.13]]), hd, "s-hairsh", 0, 2));
    out.push(c.detail(H([[-0.1, 0.455], [-0.02, 0.5], [0.08, 0.492], [0.15, 0.44], [0.08, 0.462], [0.0, 0.47], [-0.07, 0.435]]), o.hairLite, "s-hairhi", 0, 2));
    out.push(c.detail(H([[0.03, 0.42], [0.1, 0.43], [0.085, 0.4], [0.05, 0.385]]), o.hairLite, "s-hairhi2", 0, 2));
    out.push(line([[0.17, 0.378], [0.13, 0.386], [0.096, 0.356], [0.072, 0.31], [0.048, 0.276], [0.042, 0.216]], 0.008, "s-hairline", INK, 1));
    out.push(c.detail(H(brush([[0.172, 0.392], [0.198, 0.376], [0.206, 0.35], [0.192, 0.336]], (t) => 0.02 * (1 - t) ** 0.7 + 0.005)), hc, "s-curl", 0.006));
  } else {
    const sg = Math.max(-0.4, Math.min(1, o.swing ?? 0));
    const sw = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [x - sg * Math.max(0, 0.2 - y) * 0.95, y + Math.abs(sg) * Math.max(0, 0.2 - y) * 0.5] as Pt);
    const M: Pt[] = [[0.186, 0.362], [0.172, 0.44], [0.1, 0.51], [0.0, 0.532], [-0.11, 0.503], [-0.19, 0.42], [-0.226, 0.3], [-0.246, 0.14], [-0.268, -0.04], [-0.305, -0.22], [-0.255, -0.2], [-0.23, -0.285], [-0.185, -0.215], [-0.155, -0.26], [-0.12, -0.16], [-0.085, -0.04], [-0.04, 0.03], [0.004, -0.05], [0.036, -0.13], [0.064, 0.02], [0.06, 0.2], [0.072, 0.3], [0.124, 0.35]];
    out.push(c.shape(H(sw(M)), hc, "s-hair", { smoothing: 2 }));
    out.push(c.detail(H(sw([[-0.15, 0.36], [-0.21, 0.24], [-0.238, 0.1], [-0.26, -0.05], [-0.285, -0.2], [-0.22, -0.255], [-0.2, -0.1], [-0.17, 0.08], [-0.13, 0.2]])), hd, "s-hairsh", 0, 2));
    out.push(c.detail(H([[-0.1, 0.47], [-0.01, 0.51], [0.09, 0.495], [0.15, 0.44], [0.08, 0.465], [0.0, 0.475], [-0.07, 0.445]]), o.hairLite, "s-hairhi", 0, 2));
    out.push(line(sw([[-0.04, 0.42], [-0.12, 0.28], [-0.16, 0.1], [-0.19, -0.1]]), 0.007, "s-strandA", hd));
    out.push(line(sw([[0.03, 0.4], [-0.03, 0.26], [-0.075, 0.1], [-0.1, -0.04]]), 0.007, "s-strandB", hd));
    out.push(line(sw([[0.124, 0.35], [0.072, 0.3], [0.06, 0.2], [0.064, 0.02], [0.036, -0.13]]), 0.008, "s-hairline", INK, 1));
  }
  if (o.hair === "super") {
    out.push(c.detail(H([[-0.04, 0.268], [-0.024, 0.29], [0.002, 0.284], [0.008, 0.25], [-0.004, 0.205], [-0.024, 0.192], [-0.034, 0.215]]), skin, "s-ear", 0.01, 1));
    out.push(line([[-0.026, 0.268], [-0.006, 0.262], [-0.004, 0.236], [-0.02, 0.214]], 0.007, "s-earin", sh(0.5)));
  }

  // --- eye and brow
  const k = mood === "wide" ? 1.22 : mood === "angry" ? 0.8 : 1;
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
  if (mood === "angry") {
    out.push(c.detail(H([[0.164, 0.119], [0.205, 0.116], [0.201, 0.09], [0.166, 0.094]]), "#FFFFFF", "s-teeth", 0.008, 1));
    out.push(line([[0.166, 0.107], [0.203, 0.104]], 0.004, "s-teethl"));
    out.push(line([[0.15, 0.142], [0.143, 0.11], [0.15, 0.08]], 0.006, "s-fold", sh(0.55)));
  } else if (wide) {
    out.push(c.detail(H([[0.158, 0.118], [0.206, 0.116], [0.203, 0.068], [0.164, 0.066]]), "#4A1420", "s-mouth", 0.009, 1));
    out.push(c.detail(H([[0.166, 0.116], [0.205, 0.115], [0.205, 0.104], [0.166, 0.105]]), "#FFFFFF", "s-teeth"));
  } else {
    const M: Pt[] = mood === "smirk" ? [[0.146, 0.118], [0.176, 0.104], [0.2, 0.103]] : mood === "sad" ? [[0.15, 0.09], [0.178, 0.102], [0.2, 0.103]] : [[0.15, 0.098], [0.178, 0.103], [0.2, 0.103]];
    out.push(line(M, 0.011, "s-mouth"));
  }
  return out;
};
