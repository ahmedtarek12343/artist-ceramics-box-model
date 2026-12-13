import React from "react";
import { mixHex } from "../comic3d/palette";
import { ellipse, Pt } from "../comic3d/shapes";
import { FaceMood } from "./face";
import { FigureCtx } from "./Figure";

// A man's head for the figure rig, drawn like an inked comic hero: an angular skull with a square jaw, eyes set
// deep under heavy low brows, shadow in the sockets and down one side, a built nose, a firm mouth. Hair and beards
// are part of the drawing, so every man gets his own head.

export type HairM = "crop" | "part" | "spike" | "long" | "swept" | "none";
export type BeardM = "full" | "short" | "goatee" | "stubble" | "none";
export type ManOpts = {
  skin: string;
  iris: string;
  /** Brow colour. */
  brow: string;
  hair?: HairM;
  hairColor?: string;
  beard?: BeardM;
  beardColor?: string;
  mood?: FaceMood;
  /** Acting on top of the mood: shout, grit, grin, pain, laugh (open mouths, teeth). */
  expr?: "shout" | "grit" | "grin" | "pain" | "laugh";
  /** 0..1 how far the mouth is open while talking (a lip-flap track from the scene). */
  talk?: number;
  blink?: number;
  gaze?: [number, number];
  browLift?: number;
  /** 0..1 jaw width. */
  jaw?: number;
  /** 0..1 age lines. */
  age?: number;
  /** A smooth face: no nose-to-mouth folds or cheek line, even when angry. */
  young?: boolean;
  scar?: boolean;
  broadNose?: boolean;
  tired?: boolean;
  cleft?: boolean;
  sclera?: string;
  /** false = no ears (helmets, rock). */
  ears?: boolean;
  /** Drawn after the head and its shading, before the eyes: cowls and masks. */
  between?: () => React.ReactNode[];
  /** false = the mask covers the brows / the eyes. */
  brows?: boolean;
  eyes?: boolean;
  rim?: string;
  rimK?: number;
};

const INK = "#14101A";
/** Shortens and narrows everything below the mouth: a compact jaw and a small chin. */
export const jawFit = (pts: Pt[]): Pt[] =>
  pts.map(([x, y]) => {
    if (y >= 0.08) return [x, y] as Pt;
    const t = Math.min(1, (0.08 - y) / 0.125);
    return [x * (1 - 0.3 * t), 0.08 + (y - 0.08) * 0.64] as Pt;
  });

export const drawFaceM = (c0: FigureCtx, o: ManOpts): React.ReactNode[] => {
  const c: FigureCtx = { ...c0, H: (pts: Pt[]) => c0.H(jawFit(pts)) };
  const { skin, iris, mood = "neutral", blink = 0, gaze = [0, 0], browLift = 0, age = 0, hair = "none", beard = "none" } = o;
  const jw = 0.01 * (o.jaw ?? 0.6);
  const sh = (k: number) => mixHex(skin, "#5A1A30", k);
  const out: React.ReactNode[] = [];
  const hairC = o.hairColor ?? o.brow;
  const beardC = o.beardColor ?? hairC;
  const bearded = beard === "full" || beard === "short" || beard === "goatee";
  const mx = (s: number, pts: Pt[]): Pt[] => (s > 0 ? pts : pts.map(([x, y]) => [-x, y] as Pt).reverse());

  // --- skull
  if (o.ears !== false) for (const s of [-1, 1]) out.push(c.shape(c.H(mx(s, [[0.16, 0.3], [0.198, 0.315], [0.208, 0.25], [0.19, 0.185], [0.16, 0.19]])), s > 0 ? sh(0.2) : skin, `m-ear${s}`, { smoothing: 1 }));
  if (hair === "long") out.push(c.shape(c.H([[-0.2, 0.4], [-0.225, 0.16], [-0.2, 0.0], [-0.14, -0.04], [-0.12, 0.1], [0.12, 0.1], [0.14, -0.04], [0.2, 0.0], [0.225, 0.16], [0.2, 0.4], [0, 0.5]]), mixHex(hairC, "#000000", 0.25), "m-hairback", { smoothing: 2 }));
  const HEAD: Pt[] = [[-0.166, 0.4], [-0.172, 0.27], [-0.166, 0.17], [-0.152 - jw, 0.07], [-0.108 - jw, -0.012], [-0.052, -0.042], [0.052, -0.042], [0.108 + jw, -0.012], [0.152 + jw, 0.07], [0.166, 0.17], [0.172, 0.27], [0.166, 0.4], [0.105, 0.47], [0, 0.49], [-0.105, 0.47]];
  out.push(c.shape(c.H(HEAD), skin, "m-head", { smoothing: 1 }));
  // --- shadow: the whole right plane, a hollow under each cheekbone
  out.push(c.detail(c.H([[0.09, 0.47], [0.164, 0.4], [0.17, 0.27], [0.164, 0.17], [0.15 + jw, 0.07], [0.106 + jw, -0.01], [0.06, -0.036], [0.09, 0.04], [0.118, 0.12], [0.11, 0.2], [0.136, 0.27], [0.125, 0.38]]), sh(0.2), "m-side", 0, 1));
  out.push(c.detail(c.H([[0.11, 0.2], [0.118, 0.12], [0.09, 0.04], [0.074, 0.1]]), sh(o.young ? 0.24 : 0.3), "m-hollowR", 0, 1));
  out.push(c.detail(c.H([[-0.156, 0.18], [-0.114, 0.135], [-0.138, 0.075]]), sh(0.13), "m-hollowL", 0, 1));
  if (o.rim && (o.rimK ?? 0) > 0.03) out.push(c.detail(c.H([[-0.166, 0.3], [-0.16, 0.16], [-0.146 - jw, 0.07], [-0.106 - jw, -0.008], [-0.1, 0.03], [-0.135, 0.11], [-0.148, 0.22], [-0.15, 0.31]]), mixHex(skin, o.rim, 0.35 + 0.45 * (o.rimK ?? 0)), "m-rim", 0, 1));
  if (beard === "stubble") out.push(c.detail(c.H([[-0.16, 0.19], [-0.148 - jw, 0.06], [-0.1 - jw, -0.012], [-0.05, -0.038], [0.05, -0.038], [0.1 + jw, -0.012], [0.148 + jw, 0.06], [0.16, 0.19], [0.1, 0.13], [0.05, 0.12], [0, 0.128], [-0.05, 0.12], [-0.1, 0.13]]), mixHex(skin, beardC, 0.36), "m-stubble", 0, 1));
  if (o.between) out.push(...o.between());

  // --- eyes: narrow, under a shadowed brow ridge
  const stern = mood === "angry" ? 1 : mood === "wide" || mood === "sad" ? 0 : 0.4;
  const open = (mood === "wide" ? 1.25 : mood === "angry" ? 0.82 : 1) * (1 - 0.92 * blink);
  const ey = (y: number) => 0.251 + (y - 0.251) * open;
  if (o.eyes !== false)
    for (const s of [-1, 1]) {
      const X = (pts: Pt[]) => c.H(mx(s, pts.map(([x, y]) => [x, ey(y)] as Pt)));
      if (o.brows !== false) out.push(c.detail(c.H(mx(s, [[0.02, 0.292], [0.142, 0.302], [0.15, 0.262], [0.13, 0.232], [0.036, 0.226], [0.02, 0.25]])), sh(0.24), `m-sock${s}`, 0, 1));
      out.push(c.detail(X([[0.04, 0.25], [0.06, 0.262], [0.09, 0.265], [0.118, 0.26], [0.13, 0.25], [0.108, 0.241], [0.075, 0.238], [0.05, 0.242]]), o.sclera ?? "#F4EFE8", `m-white${s}`, 0, 1));
      if (blink < 0.75) {
        const ix = s * 0.083 + gaze[0] * 0.012;
        const iy = 0.2515 + gaze[1] * 0.004;
        const r = 0.0125 * Math.min(1, open);
        out.push(c.detail(c.H(ellipse(ix, iy, 0.0145, r, 12)), iris, `m-iris${s}`, 0.006));
        out.push(c.detail(c.H(ellipse(ix, iy, 0.0068, Math.min(r, 0.0068), 8)), INK, `m-pupil${s}`));
        out.push(c.detail(c.H(ellipse(ix - 0.006, iy + r * 0.4, 0.004, 0.004, 6)), "#FFFFFF", `m-glint${s}`));
      }
      // heavy upper lid, slanting down to the nose when stern; thin lower lid
      out.push(c.stroke(X([[0.03, 0.248 - 0.006 * stern], [0.058, 0.264], [0.09, 0.27], [0.12, 0.264], [0.138, 0.25]]), 0.02, `m-lid${s}`));
      out.push(c.stroke(X([[0.052, 0.24], [0.08, 0.2355], [0.112, 0.241]]), 0.007, `m-low${s}`, sh(0.6)));
      if (o.tired) out.push(c.detail(c.H(mx(s, [[0.045, 0.225], [0.08, 0.215], [0.12, 0.228], [0.1, 0.203], [0.062, 0.2]])), sh(0.34), `m-bag${s}`, 0, 1));
      if (age > 0.3) out.push(c.stroke(c.H(mx(s, [[0.14, 0.258], [0.16, 0.268]])), 0.006, `m-crow${s}`, sh(0.55)), c.stroke(c.H(mx(s, [[0.14, 0.246], [0.16, 0.24]])), 0.006, `m-crow2${s}`, sh(0.55)));
      if (o.brows !== false) {
        // brow: a thick wedge, heaviest and lowest at the nose
        const inn = -0.006 - 0.014 * stern + browLift * 0.01 + (mood === "wide" ? 0.02 : mood === "sad" ? 0.014 : 0);
        const outr = 0.004 * stern + browLift * 0.008 + (mood === "wide" ? 0.012 : mood === "sad" ? -0.01 : 0) + (mood === "smirk" && s > 0 ? 0.012 : 0);
        out.push(c.detail(c.H(mx(s, [[0.02, 0.296 + inn], [0.06, 0.318 + inn * 0.5 + outr * 0.3], [0.102, 0.322 + outr], [0.152, 0.3 + outr], [0.104, 0.3 + outr], [0.06, 0.29 + inn * 0.5], [0.022, 0.268 + inn]])), o.brow, `m-brow${s}`, 0.006, 1));
      }
    }
  if (o.brows !== false && (stern > 0.3 || age > 0.3)) for (const s of [-1, 1]) out.push(c.stroke(c.H([[s * 0.012, 0.305], [s * 0.008, 0.278]]), 0.007, `m-frown${s}`, sh(0.6)));
  if (age > 0.3) out.push(c.stroke(c.H([[-0.09, 0.39], [0, 0.398], [0.09, 0.39]]), 0.006, "m-fore1", sh(0.5)), c.stroke(c.H([[-0.07, 0.42], [0, 0.427], [0.07, 0.42]]), 0.006, "m-fore2", sh(0.5)));
  if (o.scar) out.push(c.stroke(c.H([[0.07, 0.36], [0.088, 0.3], [0.096, 0.205]]), 0.009, "m-scar", mixHex(skin, "#8A2A2A", 0.65)));

  // --- beard (under the nose and mouth lines)
  if (beard === "short") {
    // trimmed close: a band along the jaw, a moustache, bare cheeks
    const B: Pt[] = [[-0.17, 0.21], [-0.168, 0.14], [-0.154 - jw, 0.06], [-0.11 - jw, -0.016], [-0.054, -0.047], [0.054, -0.047], [0.11 + jw, -0.016], [0.154 + jw, 0.06], [0.168, 0.14], [0.17, 0.21], [0.152, 0.13], [0.128, 0.07], [0.09, 0.058], [0.066, 0.092], [0.045, 0.121], [0.02, 0.116], [0, 0.111], [-0.02, 0.116], [-0.045, 0.121], [-0.066, 0.092], [-0.09, 0.058], [-0.128, 0.07], [-0.152, 0.13]];
    out.push(c.detail(c.H(B), beardC, "m-beard", 0.013, 1));
    out.push(c.detail(c.H([[0.054, -0.047], [0.11 + jw, -0.016], [0.154 + jw, 0.06], [0.168, 0.14], [0.169, 0.2], [0.152, 0.13], [0.128, 0.07], [0.095, 0.03]]), mixHex(beardC, "#1A0A14", 0.36), "m-beardsh", 0, 1));
    out.push(c.detail(c.H([[-0.03, 0.062], [0.03, 0.062], [0.02, 0.04], [-0.02, 0.04]]), mixHex(beardC, "#1A0A14", 0.3), "m-soul", 0, 1));
    for (const [x0, y0, dx] of [[-0.13, 0.07, 0.01], [-0.085, 0.03, 0.006], [0.085, 0.03, -0.006], [0.13, 0.07, -0.01], [-0.035, 0.0, 0.003], [0.035, 0.0, -0.003]]) out.push(c.stroke(c.H([[x0, y0], [x0 + dx, y0 - 0.028]]), 0.006, `m-bt${x0}${y0}`, mixHex(beardC, "#1A0A14", 0.45)));
  } else if (beard === "full") {
    const B: Pt[] = [[-0.172, 0.25], [-0.173, 0.15], [-0.157 - jw, 0.06], [-0.112 - jw, -0.02], [-0.054, -0.052], [0.054, -0.052], [0.112 + jw, -0.02], [0.157 + jw, 0.06], [0.173, 0.15], [0.172, 0.25], [0.153, 0.16], [0.12, 0.105], [0.078, 0.108], [0.045, 0.124], [0.02, 0.118], [0, 0.113], [-0.02, 0.118], [-0.045, 0.124], [-0.078, 0.108], [-0.12, 0.105], [-0.153, 0.16]];
    out.push(c.detail(c.H(B), beardC, "m-beard", 0.016, 1));
    out.push(c.detail(c.H([[0.054, -0.058], [0.114 + jw, -0.022], [0.16 + jw, 0.06], [0.171, 0.15], [0.171, 0.24], [0.153, 0.16], [0.12, 0.105], [0.095, 0.04]]), mixHex(beardC, "#1A0A14", 0.38), "m-beardsh", 0, 1));
    out.push(c.detail(c.H([[-0.1, 0.06], [-0.05, 0.02], [-0.02, 0.0], [-0.06, 0.05]]), mixHex(beardC, "#FFFFFF", 0.22), "m-beardhi", 0, 1));
    for (const [x0, y0, dx, dy] of [[-0.145, 0.15, 0.012, -0.03], [-0.115, 0.1, 0.01, -0.03], [-0.07, 0.104, 0.006, -0.03], [0.07, 0.104, -0.006, -0.03], [0.115, 0.1, -0.01, -0.03], [0.145, 0.15, -0.012, -0.03], [-0.03, 0.02, 0.004, -0.03], [0.03, 0.02, -0.004, -0.03], [-0.08, 0.05, 0.01, -0.03], [0.08, 0.05, -0.01, -0.03]]) out.push(c.stroke(c.H([[x0, y0], [x0 + dx, y0 + dy]]), 0.007, `m-bt${x0}${y0}`, mixHex(beardC, "#1A0A14", 0.5)));
  } else if (beard === "goatee") {
    out.push(c.detail(c.H([[-0.074, 0.114], [-0.03, 0.125], [0, 0.118], [0.03, 0.125], [0.074, 0.114], [0.086, 0.06], [0.062, -0.012], [0, -0.045], [-0.062, -0.012], [-0.086, 0.06]]), beardC, "m-goat", 0.014, 1));
    out.push(c.detail(c.H([[-0.046, 0.098], [0.046, 0.098], [0.04, 0.058], [-0.04, 0.058]]), skin, "m-goatgap", 0, 1));
    out.push(c.detail(c.H([[0.03, 0.123], [0.074, 0.113], [0.086, 0.06], [0.062, -0.01], [0.02, -0.035], [0.05, 0.03], [0.05, 0.09]]), mixHex(beardC, "#1A0A14", 0.35), "m-goatsh", 0, 1));
  }

  // --- nose: a shaded side, a built tip
  const nw = o.broadNose ? 1.5 : 1;
  out.push(c.detail(c.H([[0.006, 0.278], [0.03 * nw, 0.17], [0.042 * nw, 0.146], [0.02, 0.13], [0.008, 0.15]]), sh(0.28), "m-nosesh", 0, 1));
  out.push(c.stroke(c.H([[-0.012, 0.272], [-0.017, 0.2]]), 0.006, "m-bridge", sh(0.45)));
  out.push(c.stroke(c.H([[-0.032 * nw, 0.152], [-0.024 * nw, 0.136], [0, 0.128], [0.026 * nw, 0.136], [0.034 * nw, 0.152]]), 0.011, "m-nose"));
  if (!bearded) out.push(c.detail(c.H([[-0.026, 0.126], [0.03, 0.126], [0.018, 0.112], [-0.014, 0.112]]), sh(0.26), "m-undernose", 0, 1));
  if (age > 0.3 || (stern > 0.8 && !o.young)) for (const s of [-1, 1]) out.push(c.stroke(c.H(mx(s, [[0.042 * nw, 0.148], [0.064, 0.112], [0.068, 0.09]])), 0.007, `m-fold${s}`, sh(0.55)));

  // --- mouth: a closed line, or open (shout, gasp, laugh, grin, gritted teeth, talking) with teeth and a tongue
  const ex = o.expr;
  const talk = Math.max(0, Math.min(1, o.talk ?? 0));
  // open 0..1, width, corners up (+) / down (-), top teeth, bottom teeth, round (an O)
  let mo = 0, mw = 1, ms = mood === "smirk" ? 0.5 : mood === "sad" ? -0.6 : mood === "angry" ? -0.35 : 0, tTop = false, tBot = false, round = 0;
  if (ex === "shout") [mo, mw, ms, tTop, tBot] = [1, 1.15, -0.25, true, true];
  else if (ex === "grit") [mo, mw, ms, tTop, tBot] = [0.32, 1.22, -0.3, true, true];
  else if (ex === "grin") [mo, mw, ms, tTop] = [0.28, 1.22, 0.85, true];
  else if (ex === "laugh") [mo, mw, ms, tTop] = [0.8, 1.15, 0.8, true];
  else if (ex === "pain") [mo, mw, ms, tTop, tBot] = [0.34, 1.1, -0.7, true, true];
  else if (mood === "wide") [mo, mw, round] = [0.5, 0.82, 0.7];
  if (talk > 0.02) {
    mo = Math.max(mo, talk * 0.7);
    tTop = true;
    round = Math.max(round, 0.3 * (1 - talk));
  }
  const mh = 0.066 * mw * (1 - 0.32 * round);
  const cy = 0.088;
  const lipC = mixHex(skin, "#9A4A4A", bearded ? 0.5 : 0.3);
  if (mo < 0.05) {
    const up = ms > 0 ? 0.02 * ms : 0;
    const cd = ms < 0 ? -0.012 * ms : 0;
    out.push(c.detail(c.H([[-0.04, 0.085], [0, 0.082], [0.042, 0.085 + up * 0.6], [0.026, 0.068], [0, 0.064], [-0.026, 0.068]]), lipC, "m-lipL", 0, 1));
    out.push(c.stroke(c.H([[-mh, cy - cd + (mood === "smirk" ? 0 : up)], [-0.025, cy + 0.002], [0, cy - 0.001], [0.025, cy + 0.002], [mh, cy - cd + up * 1.6]]), 0.013, "m-mouth"));
  } else {
    const dep = 0.014 + 0.064 * mo;
    const cl = cy + 0.022 * ms - 0.004;
    const cr = cy + 0.022 * ms * (mood === "smirk" && !ex ? 1.6 : 1) - 0.004;
    const top: Pt[] = [[-mh, cl], [-mh * 0.55, cy + 0.006 - 0.004 * ms], [0, cy + 0.004 - 0.004 * ms], [mh * 0.55, cy + 0.006 - 0.004 * ms], [mh, cr]];
    const bot: Pt[] = [[mh * 0.6, cy - dep * 0.82], [0, cy - dep], [-mh * 0.6, cy - dep * 0.82]];
    const M = [...top, ...bot];
    out.push(c.detail(c.H(M), "#3A0E18", "m-mouthO", 0.013, 1));
    if (mo > 0.3 && !tBot) out.push(c.detail(c.H([[-mh * 0.45, cy - dep * 0.7], [mh * 0.45, cy - dep * 0.7], [mh * 0.3, cy - dep * 0.95], [-mh * 0.3, cy - dep * 0.95]]), "#C0505A", "m-tongue", 0, 1));
    if (tTop) out.push(c.detail(c.H([[-mh * 0.78, cy + 0.002], [mh * 0.78, cy + 0.002], [mh * 0.7, cy - Math.min(0.016, dep * 0.4)], [-mh * 0.7, cy - Math.min(0.016, dep * 0.4)]]), "#F4F0E6", "m-teethT", 0, 1));
    if (tBot) out.push(c.detail(c.H([[-mh * 0.6, cy - dep * 0.8 + Math.min(0.014, dep * 0.35)], [mh * 0.6, cy - dep * 0.8 + Math.min(0.014, dep * 0.35)], [mh * 0.55, cy - dep * 0.86], [-mh * 0.55, cy - dep * 0.86]]), "#F4F0E6", "m-teethB", 0, 1));
    if (ex === "grit") out.push(c.stroke(c.H([[-mh * 0.7, cy - dep * 0.42], [mh * 0.7, cy - dep * 0.42]]), 0.006, "m-teethline", "#8A7A70"));
    // the lower lip and the chin drop with the jaw
    out.push(c.stroke(c.H([[-mh * 0.5, cy - dep - 0.008], [0, cy - dep - 0.012], [mh * 0.5, cy - dep - 0.008]]), 0.007, "m-lowlip", sh(0.45)));
  }
  if (!bearded) {
    out.push(c.detail(c.H([[-0.03, 0.06], [0.03, 0.06], [0.018, 0.05], [-0.018, 0.05]]), sh(0.2), "m-underlip", 0, 1));
    out.push(c.stroke(c.H([[-0.034, 0.03], [0, 0.022], [0.034, 0.03]]), 0.007, "m-chin", sh(0.5)));
    if (o.cleft) out.push(c.stroke(c.H([[0, 0.02], [0, -0.022]]), 0.008, "m-cleft", sh(0.55)));
    if (!o.young) out.push(c.stroke(c.H([[0.152, 0.2], [0.128, 0.13]]), 0.007, "m-cheek", sh(0.5)));
  }

  // --- hair
  const hd = mixHex(hairC, "#1A0A14", 0.4);
  const hl = mixHex(hairC, "#FFFFFF", 0.35);
  if (hair === "crop") {
    // short on top, faded at the temples
    for (const s of [-1, 1]) out.push(c.detail(c.H(mx(s, [[0.14, 0.36], [0.17, 0.37], [0.174, 0.27], [0.168, 0.2], [0.15, 0.22], [0.15, 0.3]])), mixHex(skin, hairC, 0.5), `m-fade${s}`, 0, 1));
    out.push(c.detail(c.H([[-0.168, 0.34], [-0.174, 0.41], [-0.112, 0.49], [0, 0.515], [0.112, 0.49], [0.174, 0.41], [0.168, 0.34], [0.135, 0.385], [0.07, 0.4], [0.0, 0.392], [-0.07, 0.4], [-0.135, 0.385]]), hairC, "m-hair", 0.016, 1));
    out.push(c.detail(c.H([[0.06, 0.505], [0.172, 0.41], [0.166, 0.345], [0.135, 0.385], [0.09, 0.4], [0.12, 0.43]]), hd, "m-hairsh", 0, 1));
    for (const x0 of [-0.1, -0.05, 0, 0.05, 0.1]) out.push(c.stroke(c.H([[x0, 0.4 - Math.abs(x0) * 0.1], [x0 + 0.008, 0.43 - Math.abs(x0) * 0.1]]), 0.007, `m-ht${x0}`, hd));
    out.push(c.stroke(c.H([[-0.12, 0.44], [-0.06, 0.485], [0.0, 0.497]]), 0.01, "m-hairhi", hl));
  } else if (hair !== "none") {
    const F: Record<string, Pt[]> = {
      part: [[-0.172, 0.24], [-0.19, 0.4], [-0.12, 0.505], [0, 0.54], [0.12, 0.505], [0.19, 0.4], [0.172, 0.24], [0.158, 0.36], [0.07, 0.41], [-0.05, 0.37], [-0.12, 0.39], [-0.152, 0.34]],
      spike: [[-0.172, 0.27], [-0.195, 0.42], [-0.15, 0.47], [-0.135, 0.56], [-0.075, 0.5], [-0.03, 0.59], [0.02, 0.51], [0.085, 0.575], [0.11, 0.49], [0.175, 0.51], [0.19, 0.4], [0.172, 0.27], [0.15, 0.38], [0.05, 0.4], [-0.05, 0.39], [-0.14, 0.375]],
      long: [[-0.2, 0.14], [-0.205, 0.4], [-0.12, 0.505], [0, 0.535], [0.12, 0.505], [0.205, 0.4], [0.2, 0.14], [0.16, 0.2], [0.145, 0.36], [0.03, 0.445], [0, 0.4], [-0.03, 0.445], [-0.145, 0.36], [-0.16, 0.2]],
      swept: [[-0.172, 0.25], [-0.19, 0.4], [-0.13, 0.52], [0, 0.56], [0.13, 0.52], [0.19, 0.4], [0.172, 0.25], [0.155, 0.37], [0.08, 0.42], [0, 0.43], [-0.08, 0.42], [-0.155, 0.37]],
    };
    out.push(c.detail(c.H(F[hair]), hairC, "m-hair", 0.016, 1));
    out.push(c.detail(c.H([[0.06, 0.525], [0.188, 0.4], [0.172, 0.27], [0.155, 0.37], [0.1, 0.405], [0.13, 0.44]]), hd, "m-hairsh", 0, 1));
    out.push(c.stroke(c.H([[-0.13, 0.43], [-0.07, 0.49], [0, 0.505]]), 0.011, "m-hairhi", hl));
    out.push(c.stroke(c.H([[-0.05, 0.38], [-0.02, 0.45], [0.04, 0.5]]), 0.007, "m-hairpart", hd));
  }
  return out;
};
