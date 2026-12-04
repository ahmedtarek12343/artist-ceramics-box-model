import React from "react";
import { InkShape } from "../comic3d/InkShape";
import { mixHex } from "../comic3d/palette";
import { ellipse, Pt, smooth, starburst } from "../comic3d/shapes";
import { drawFace, FaceMood, FaceOpts, life } from "./face";
import { drawFaceM, ManOpts } from "./faceM";
import { Figure, FigureCtx, Look, Pose } from "./Figure";
import { raise } from "./Witch";

// The whole Doomsday cast on ONE rig (the same drawn figure as the witches), so every character has the same
// proportions, the same line and the same shaded face. A character is a look, plus costume layers.

export type HeroWho = "doom" | "thor" | "sam" | "steve" | "cyclops" | "gambit" | "mystique" | "magneto" | "reed" | "sue" | "johnny" | "thing" | "yelena" | "bucky" | "guardian" | "sentinel";

export type HeroProps = {
  who: HeroWho;
  position?: [number, number, number];
  scale?: number;
  facing?: 1 | -1;
  /** Arm raise in degrees: 0 hangs, 90 straight out, 170 overhead. */
  armL?: number;
  armR?: number;
  lean?: number;
  head?: number;
  /** Extra pose values (legs, lift) merged over the standing pose. */
  pose?: Partial<Pose>;
  mood?: FaceMood;
  /** 0..1 strength of the character's own glow (eyes, magic, visor, core). */
  glow?: number;
  glowColor?: string;
  /** false hides the signature item (Thor's hammer, Cap's shield). */
  item?: boolean;
  mono?: string;
  frame?: number;
  fps?: number;
  ink?: number;
  boil?: number;
  shadow?: boolean;
  shadowColor?: string;
  name?: string;
};

type Life = ReturnType<typeof life>;
type X = { L: Life; glow: number; gc: string; item: boolean; mood: FaceMood };
type Layer = (c: FigureCtx, x: X) => React.ReactNode[];
type Def = { look: Look; gc?: string; mood?: FaceMood; under?: Layer; over?: Layer; top?: Layer };

const SKIN = "#E8B58C";
const INKC = "#14101A";
const mirX = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [-x, y] as Pt).reverse();
/** A straight band from a to b, half-width r0 at a and r1 at b. */
const seg = (a: Pt, b: Pt, r0: number, r1 = r0): Pt[] => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1e-4;
  const nx = -dy / l;
  const ny = dx / l;
  return [[a[0] + nx * r0, a[1] + ny * r0], [b[0] + nx * r1, b[1] + ny * r1], [b[0] - nx * r1, b[1] - ny * r1], [a[0] - nx * r0, a[1] - ny * r0]];
};
const star = (cx: number, cy: number, r: number): Pt[] =>
  Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.42 : r;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as Pt;
  });
const shadeOf = (col: string, k = 0.4) => mixHex(col, "#3A0A28", k);

// ---- shared costume pieces -------------------------------------------------------------------------------
const cape = (c: FigureCtx, x: X, color: string, wide = 1): React.ReactNode[] => {
  const sp = c.S.sp;
  const sw = x.L.sway * 0.035;
  return [
    c.shape([sp(-0.34, 0.98), sp(0.34, 0.98), [0.6 * wide + sw, 0.5], [0.68 * wide + sw * 1.5, 0.06], [0.3 + sw, 0.0], [0, 0.07], [-0.3 + sw, 0.0], [-0.68 * wide + sw * 1.5, 0.06], [-0.6 * wide + sw, 0.5]], color, "cape", { smoothing: 2 }),
    c.detail([sp(0.2, 0.9), [0.58 * wide + sw, 0.5], [0.66 * wide + sw * 1.5, 0.08], [0.36 + sw, 0.03], [0.42, 0.5]], shadeOf(color), "capesh", 0, 2),
  ];
};
/** A cowl / helmet that leaves the face open from the brow down. */
const COWL: Pt[] = [[-0.185, 0.2], [-0.192, 0.3], [-0.18, 0.39], [-0.115, 0.485], [0, 0.52], [0.115, 0.485], [0.18, 0.39], [0.192, 0.3], [0.185, 0.2], [0.158, 0.1], [0.142, 0.2], [0.126, 0.315], [0.06, 0.352], [0, 0.342], [-0.06, 0.352], [-0.126, 0.315], [-0.142, 0.2], [-0.158, 0.1]];
const cowl = (c: FigureCtx, color: string): React.ReactNode[] => [
  c.shape(c.H(COWL), color, "cowl", { smoothing: 1 }),
  c.detail(c.H([[0.07, 0.5], [0.175, 0.39], [0.188, 0.3], [0.182, 0.2], [0.158, 0.11], [0.146, 0.2], [0.132, 0.32], [0.09, 0.35], [0.12, 0.4]]), shadeOf(color), "cowlsh", 0, 1),
  c.detail(c.H([[-0.12, 0.42], [-0.07, 0.47], [-0.04, 0.455], [-0.1, 0.39]]), mixHex(color, "#FFFFFF", 0.35), "cowlhi", 0, 1),
];
const face = (c: FigureCtx, x: X, skin: string, iris: string, lips: string, brow: string, f: Partial<FaceOpts> = {}): React.ReactNode[] => [
  c.detail(c.H([[-0.085, 0.012], [0.085, 0.012], [0.08, -0.06], [0, -0.04], [-0.08, -0.065]]), mixHex(skin, "#7A1038", 0.3), "necksh", 0, 1),
  ...drawFace(c, { skin, iris, lips, brow, blink: x.L.blink, gaze: x.L.gaze, browLift: x.L.browLift, mood: x.mood, ...f }),
];
/** A man's head: the comic-hero face from faceM.tsx with this character's blinks, eye darts and mood. */
const man = (c: FigureCtx, x: X, o: Omit<ManOpts, "blink" | "gaze" | "browLift">, neck?: string): React.ReactNode[] => [
  c.shape(c.H([[-0.105, -0.1], [0.105, -0.1], [0.1, 0.06], [-0.1, 0.06]]), neck ?? o.skin, "m-neck", { smoothing: 1 }),
  c.detail(c.H([[-0.098, 0.0], [0.098, 0.0], [0.1, -0.09], [0.03, -0.06], [-0.06, -0.085]]), mixHex(neck ?? o.skin, "#3A0A28", 0.35), "m-necksh", 0, 1),
  ...drawFaceM(c, { blink: x.L.blink, gaze: x.L.gaze, browLift: x.L.browLift, mood: x.mood, ...o }),
];
/** A cowl over the whole upper face, down the cheeks to the neck. With holes, the eyes show through. */
const mask = (c: FigureCtx, color: string, skin: string, holes: boolean): React.ReactNode[] => {
  const M: Pt[] = [[-0.182, 0.4], [-0.186, 0.27], [-0.184, 0.16], [-0.18, 0.05], [-0.135, -0.03], [-0.122, 0.09], [-0.128, 0.165], [-0.082, 0.19], [-0.036, 0.205], [0, 0.168], [0.036, 0.205], [0.082, 0.19], [0.128, 0.165], [0.122, 0.09], [0.135, -0.03], [0.18, 0.05], [0.184, 0.16], [0.186, 0.27], [0.182, 0.4], [0.112, 0.49], [0, 0.515], [-0.112, 0.49]];
  const out: React.ReactNode[] = [
    c.shape(c.H(M), color, "mask", { smoothing: 1 }),
    c.detail(c.H([[0.07, 0.5], [0.178, 0.4], [0.183, 0.27], [0.181, 0.16], [0.177, 0.05], [0.136, -0.025], [0.124, 0.09], [0.13, 0.165], [0.1, 0.185], [0.135, 0.28], [0.125, 0.4]]), shadeOf(color, 0.42), "masksh", 0, 1),
    c.detail(c.H([[-0.13, 0.41], [-0.08, 0.465], [-0.045, 0.45], [-0.105, 0.385]]), mixHex(color, "#FFFFFF", 0.4), "maskhi", 0, 1),
    c.stroke(c.H([[-0.128, 0.165], [-0.082, 0.19], [-0.036, 0.205], [0, 0.168], [0.036, 0.205], [0.082, 0.19], [0.128, 0.165]]), 0.012, "maskedge"),
  ];
  if (holes)
    for (const s of [-1, 1]) {
      const H2: Pt[] = [[0.03, 0.25], [0.052, 0.274], [0.1, 0.283], [0.14, 0.27], [0.136, 0.245], [0.105, 0.23], [0.05, 0.233]];
      out.push(c.detail(c.H(s > 0 ? H2 : mirX(H2)), mixHex(skin, "#5A1A30", 0.26), `hole${s}`, 0.013, 1));
      // the cowl's own brow: a hard angled ridge over each hole
      out.push(c.stroke(c.H((s > 0 ? [[0.014, 0.25], [0.05, 0.282], [0.105, 0.295], [0.152, 0.282]] : [[-0.014, 0.25], [-0.05, 0.282], [-0.105, 0.295], [-0.152, 0.282]]) as Pt[]), 0.02, `ridge${s}`));
    }
  return out;
};
/** Hair over the forehead: each style has its own outline. */
const FRINGE: Record<string, Pt[]> = {
  part: [[-0.185, 0.3], [-0.195, 0.4], [-0.12, 0.505], [0, 0.54], [0.12, 0.505], [0.195, 0.4], [0.185, 0.3], [0.15, 0.37], [0.06, 0.405], [-0.06, 0.365], [-0.13, 0.385]],
  spike: [[-0.185, 0.3], [-0.2, 0.42], [-0.15, 0.47], [-0.135, 0.56], [-0.075, 0.5], [-0.03, 0.59], [0.02, 0.51], [0.085, 0.575], [0.11, 0.49], [0.175, 0.51], [0.195, 0.4], [0.185, 0.3], [0.14, 0.385], [0.05, 0.4], [-0.05, 0.39], [-0.13, 0.375]],
  bangs: [[-0.19, 0.24], [-0.205, 0.4], [-0.12, 0.505], [0, 0.54], [0.12, 0.505], [0.205, 0.4], [0.19, 0.24], [0.155, 0.36], [0.085, 0.41], [0.0, 0.365], [-0.07, 0.335], [-0.145, 0.3]],
  centre: [[-0.19, 0.22], [-0.205, 0.4], [-0.12, 0.505], [0, 0.535], [0.12, 0.505], [0.205, 0.4], [0.19, 0.22], [0.145, 0.36], [0.02, 0.45], [0, 0.4], [-0.02, 0.45], [-0.145, 0.36]],
  crop: [[-0.18, 0.31], [-0.185, 0.4], [-0.115, 0.49], [0, 0.515], [0.115, 0.49], [0.185, 0.4], [0.18, 0.31], [0.15, 0.375], [0.07, 0.395], [0, 0.39], [-0.07, 0.395], [-0.15, 0.375]],
};
const fringe = (c: FigureCtx, color: string, style: keyof typeof FRINGE): React.ReactNode[] => [
  c.detail(c.H(FRINGE[style]), color, "fringe", 0.018, 1),
  c.detail(c.H([[0.06, 0.52], [0.19, 0.4], [0.182, 0.31], [0.15, 0.375], [0.1, 0.4], [0.13, 0.43]]), shadeOf(color, 0.35), "fringesh", 0, 1),
  c.stroke(c.H([[-0.13, 0.43], [-0.07, 0.485], [0, 0.5]]), 0.012, "fringehi", mixHex(color, "#FFFFFF", 0.45)),
];
/** Real boots: a shaft at the ankle, a foot that turns outward, a dark sole and a lit toe cap. */
const boots = (c: FigureCtx, color: string, cuff?: string): React.ReactNode[] => {
  const S = c.S;
  const g = Math.min(S.legL.ankle[1], S.legR.ankle[1], S.legL.toe[1], S.legR.toe[1]) - 0.075;
  return (["legL", "legR"] as const).flatMap((k) => {
    const [ax, ay] = S[k].ankle;
    const s = k === "legR" ? 1 : -1;
    const m = (pts: Pt[]): Pt[] => pts.map(([px, py]) => [ax + s * px, py] as Pt);
    const out: React.ReactNode[] = [
      c.shape(m([[-0.075, ay + 0.13], [0.078, ay + 0.13], [0.086, ay + 0.0], [0.165, g + 0.075], [0.2, g + 0.03], [0.19, g], [-0.085, g], [-0.08, ay]]), color, `boot${k}`, { smoothing: 1 }),
      c.detail(m([[0.02, ay + 0.12], [0.078, ay + 0.13], [0.086, ay + 0.0], [0.165, g + 0.075], [0.19, g + 0.03], [0.05, g + 0.03], [0.04, ay]]), shadeOf(color, 0.35), `bootsh${k}`, 0, 1),
      c.detail(m([[-0.085, g + 0.028], [0.195, g + 0.028], [0.19, g], [-0.085, g]]), "#1A1420", `sole${k}`),
      c.stroke(m([[0.08, g + 0.07], [0.15, g + 0.055]]), 0.012, `toe${k}`, mixHex(color, "#FFFFFF", 0.5)),
    ];
    if (cuff) out.push(c.detail(m([[-0.085, ay + 0.15], [0.088, ay + 0.15], [0.084, ay + 0.09], [-0.081, ay + 0.09]]), cuff, `cuff${k}`, 0.012, 1));
    return out;
  });
};
/** Glove cuffs at both wrists. */
const cuffs = (c: FigureCtx, color: string): React.ReactNode[] =>
  (["armL", "armR"] as const).map((k) => {
    const A = c.S[k];
    const t = 0.72;
    const a: Pt = [A.el[0] + (A.ha[0] - A.el[0]) * t, A.el[1] + (A.ha[1] - A.el[1]) * t];
    const b: Pt = [A.el[0] + (A.ha[0] - A.el[0]) * (t + 0.2), A.el[1] + (A.ha[1] - A.el[1]) * (t + 0.2)];
    return c.detail(seg(a, b, 0.075, 0.068), color, `gc${k}`, 0.012, 1);
  });
/** Chest and stomach muscle lines for a tight suit. */
const muscles = (c: FigureCtx, color: string): React.ReactNode[] => {
  const sp = c.S.sp;
  const d = shadeOf(color, 0.5);
  return [
    c.stroke([sp(-0.22, 0.7), sp(-0.12, 0.62), sp(-0.015, 0.65)], 0.012, "pecL", d),
    c.stroke([sp(0.22, 0.7), sp(0.12, 0.62), sp(0.015, 0.65)], 0.012, "pecR", d),
    c.stroke([sp(0, 0.62), sp(0, 0.24)], 0.008, "abm", d),
    c.stroke([sp(-0.1, 0.5), sp(0.1, 0.5)], 0.007, "ab1", d),
    c.stroke([sp(-0.095, 0.38), sp(0.095, 0.38)], 0.007, "ab2", d),
  ];
};
const beard = (c: FigureCtx, color: string, full: boolean): React.ReactNode[] => [
  c.detail(c.H([[-0.062, 0.098], [-0.02, 0.113], [0, 0.107], [0.02, 0.113], [0.062, 0.098], [0.068, 0.078], [0.03, 0.094], [0, 0.092], [-0.03, 0.094], [-0.068, 0.078]]), color, "stache", 0, 1),
  full
    ? c.detail(c.H([[-0.158, 0.2], [-0.14, 0.09], [-0.085, 0.0], [0, -0.035], [0.085, 0.0], [0.14, 0.09], [0.158, 0.2], [0.112, 0.12], [0.07, 0.07], [0.035, 0.062], [0, 0.045], [-0.035, 0.062], [-0.07, 0.07], [-0.112, 0.12]]), color, "beard", 0, 1)
    : c.detail(c.H([[-0.066, 0.08], [-0.07, 0.04], [-0.04, 0.004], [0, -0.008], [0.04, 0.004], [0.07, 0.04], [0.066, 0.08], [0.045, 0.05], [0.02, 0.058], [0, 0.04], [-0.02, 0.058], [-0.045, 0.05]]), color, "beard", 0, 1),
];
const torsoShade = (c: FigureCtx, color: string): React.ReactNode => {
  // shade on the right, a strip of light on the left
  const sp = c.S.sp;
  return [
    c.detail([sp(0.1, 0.94), sp(0.27, 0.86), sp(0.2, 0.5), sp(0.16, 0.08), sp(0.08, 0.08), sp(0.12, 0.5)], shadeOf(color, 0.42), "tsh", 0, 1),
    c.detail([sp(-0.26, 0.86), sp(-0.19, 0.5), sp(-0.15, 0.24), sp(-0.12, 0.24), sp(-0.15, 0.5), sp(-0.2, 0.84)], mixHex(color, "#FFFFFF", 0.22), "tlit", 0, 1),
  ];
};
const belt = (c: FigureCtx, color: string, buckle?: string): React.ReactNode[] => {
  const sp = c.S.sp;
  const out = [c.detail([sp(-0.185, 0.16), sp(0.185, 0.16), sp(0.18, 0.06), sp(-0.18, 0.06)], color, "belt", 0.012, 1)];
  if (buckle) {
    const b = sp(0, 0.11);
    out.push(c.detail(ellipse(b[0], b[1], 0.05, 0.05, 12), buckle, "buckle", 0.012));
  }
  return out;
};
/** The Fantastic Four suit front: white collar and the 4 in a white disc. */
const four = (c: FigureCtx): React.ReactNode[] => {
  const sp = c.S.sp;
  const e = sp(0, 0.72);
  return [
    torsoShade(c, "#4A8AD8"),
    c.detail([sp(-0.1, 1.04), sp(0.1, 1.04), sp(0.07, 0.95), sp(-0.07, 0.95)], "#F4F4FA", "collar", 0.012, 1),
    c.detail(ellipse(e[0], e[1], 0.1, 0.1, 18), "#F4F4FA", "disc", 0.014),
    c.stroke([[e[0] + 0.02, e[1] - 0.06], [e[0] + 0.02, e[1] + 0.06], [e[0] - 0.045, e[1] - 0.015], [e[0] + 0.05, e[1] - 0.015]], 0.022, "4", "#2A5AB0"),
    ...belt(c, "#1E3A6A"),
    ...boots(c, "#1E3A6A", "#F4F4FA"),
    ...cuffs(c, "#F4F4FA"),
  ];
};
const FOUR: Look = { kind: "civ", torso: "#4A8AD8", arm: "#4A8AD8", fore: "#4A8AD8", hand: "#1E3A6A", leg: "#3A76C0", shin: "#1E3A6A", foot: "#1E3A6A", skin: SKIN, hair: "#2A1A14", hairStyle: "short", build: 0.92 };
const hammer = (c: FigureCtx, base: Pt, to: Pt): React.ReactNode[] => {
  const dx = to[0] - base[0];
  const dy = to[1] - base[1];
  const l = Math.hypot(dx, dy) || 1e-4;
  const u: Pt = [dx / l, dy / l];
  const end: Pt = [base[0] + u[0] * 0.34, base[1] + u[1] * 0.34];
  const n: Pt = [-u[1], u[0]];
  const hc: Pt = [end[0] + u[0] * 0.09, end[1] + u[1] * 0.09];
  return [
    c.shape(seg([base[0] - u[0] * 0.12, base[1] - u[1] * 0.12], end, 0.024), "#7A5A30", "hh", { smoothing: 0 }),
    c.shape(seg([hc[0] - n[0] * 0.19, hc[1] - n[1] * 0.19], [hc[0] + n[0] * 0.19, hc[1] + n[1] * 0.19], 0.115), "#B8BECC", "hhead", { smoothing: 1 }),
    c.detail(seg([hc[0] + n[0] * 0.04, hc[1] + n[1] * 0.04], [hc[0] + n[0] * 0.18, hc[1] + n[1] * 0.18], 0.1), "#7E869C", "hheadsh", 0, 1),
    c.stroke([[hc[0] - n[0] * 0.14 + u[0] * 0.07, hc[1] - n[1] * 0.14 + u[1] * 0.07], [hc[0] - n[0] * 0.02 + u[0] * 0.07, hc[1] - n[1] * 0.02 + u[1] * 0.07]], 0.014, "hhi", "#FFFFFF"),
  ];
};

// ---- the cast ---------------------------------------------------------------------------------------------
const IRON = "#9AA2BC";
const IRON_D = "#5A6284";
const PLUM = "#6A2E7E";
const PLUM_D = "#3E1A52";
const PLUM_L = "#9A5AB0";

const DEFS: Record<HeroWho, Def> = {
  // Doctor Doom: iron mask and armour, green hooded cloak and tunic.
  doom: {
    look: { kind: "civ", torso: "#2FA24A", arm: IRON, fore: IRON, hand: "#7E869C", leg: IRON, shin: "#8D94AE", foot: IRON_D, skin: IRON, hair: IRON, hairStyle: "bald", build: 1.04 },
    gc: "#C8FF4A",
    under: (c, x) => [
      ...cape(c, x, "#1E7A3A", 1.12),
      c.shape(c.H([[-0.27, -0.12], [-0.33, 0.2], [-0.29, 0.48], [-0.15, 0.65], [0, 0.7], [0.15, 0.65], [0.29, 0.48], [0.33, 0.2], [0.27, -0.12], [0, -0.18]]), "#1E7A3A", "hood", { smoothing: 2 }),
      c.detail(c.H([[-0.21, -0.04], [-0.25, 0.22], [-0.2, 0.46], [0, 0.57], [0.2, 0.46], [0.25, 0.22], [0.21, -0.04], [0, -0.1]]), "#0C2E18", "hoodin", 0, 2),
    ],
    over: (c) => {
      const sp = c.S.sp;
      return [
        c.shape([sp(-0.2, 0.2), sp(0.2, 0.2), sp(0.29, -0.4), sp(0.1, -0.46), sp(0, -0.4), sp(-0.1, -0.46), sp(-0.29, -0.4)], "#2FA24A", "skirt", { smoothing: 1 }),
        c.detail([sp(0.08, 0.2), sp(0.2, 0.2), sp(0.28, -0.39), sp(0.12, -0.44)], "#1F7A36", "skirtsh", 0, 1),
        torsoShade(c, "#2FA24A"),
        ...belt(c, "#6B4A22", "#F2B632"),
        ...[-1, 1].map((s) => {
          const p = sp(s * 0.2, 0.97);
          return c.detail(ellipse(p[0], p[1], 0.055, 0.055, 12), "#F2B632", `clasp${s}`, 0.012);
        }),
        c.stroke([sp(-0.2, 0.97), sp(0, 0.86), sp(0.2, 0.97)], 0.016, "chain", "#F2B632"),
        ...boots(c, "#8D94AE", "#5A6284"),
        ...(["legL", "legR"] as const).map((k) => c.detail(ellipse(c.S[k].knee[0], c.S[k].knee[1], 0.085, 0.09, 12), "#C4CADC", `kn${k}`, 0.012)),
        ...cuffs(c, "#5A6284"),
      ];
    },
    top: (c, x) => {
      const g = 0.35 + 0.65 * x.glow;
      const SOCK: Pt[] = [[0.03, 0.245], [0.055, 0.31], [0.14, 0.325], [0.148, 0.25], [0.108, 0.2], [0.055, 0.205]];
      const out: React.ReactNode[] = [
        c.detail(c.H([[0.06, 0.47], [0.165, 0.37], [0.172, 0.27], [0.158, 0.14], [0.115, 0.05], [0.058, 0.0], [0.1, 0.13], [0.12, 0.27], [0.105, 0.39]]), IRON_D, "msh", 0, 2),
        c.detail(c.H([[-0.125, 0.4], [-0.08, 0.45], [-0.05, 0.435], [-0.1, 0.37]]), "#D4DAEA", "mhi", 0, 1),
        c.detail(c.H(SOCK), "#0C0814", "sR", 0.014),
        c.detail(c.H(mirX(SOCK)), "#0C0814", "sL", 0.014),
        c.stroke(c.H([[-0.15, 0.34], [-0.03, 0.3], [0, 0.31], [0.03, 0.3], [0.15, 0.34]]), 0.016, "mbrow"),
        c.detail(c.H([[0, 0.24], [0.028, 0.16], [0, 0.15], [-0.028, 0.16]]), IRON_D, "mnose", 0.01),
        c.detail(c.H([[-0.075, 0.125], [0.075, 0.125], [0.055, 0.03], [-0.055, 0.03]]), IRON_D, "grill", 0.012),
        ...[-0.035, 0, 0.035].map((gx) => c.stroke(c.H([[gx, 0.118], [gx, 0.038]]), 0.008, `gl${gx}`)),
        ...[-1, 1].flatMap((s) => [0.4, 0.1].map((y) => c.detail(c.H(ellipse(s * (y > 0.3 ? 0.12 : 0.105), y, 0.009, 0.009, 6)), "#20243A", `rv${s}${y}`))),
      ];
      for (const s of [-1, 1]) {
        const dx = x.L.gaze[0] * 0.012;
        out.push(c.detail(c.H(ellipse(s * 0.09 + dx, 0.262, 0.036 * g, 0.026 * g * (1 - 0.8 * x.L.blink), 12)), x.gc, `eg${s}`));
        out.push(c.detail(c.H(ellipse(s * 0.09 + dx, 0.262, 0.014, 0.01, 8)), "#FFFFD8", `ep${s}`));
      }
      // hood rim over the brow
      out.push(c.detail(c.H([[-0.2, 0.36], [-0.14, 0.5], [0, 0.56], [0.14, 0.5], [0.2, 0.36], [0.13, 0.455], [0, 0.49], [-0.13, 0.455]]), "#1E7A3A", "hoodrim", 0.014, 2));
      if (x.glow > 0.55) {
        const t = c.S.armR.tip;
        const k = (x.glow - 0.55) / 0.45;
        out.push(c.detail(starburst(t[0], t[1], 0.1 * k, 0.26 * k, 9, `dm${Math.round(x.L.pulse * 3)}`), "#7DFF5A", "magic", 0.012));
        out.push(c.detail(ellipse(t[0], t[1], 0.08 * k, 0.08 * k, 12), "#F0FFD8", "magichot"));
      }
      return out;
    },
  },
  // Thor: dark armour with silver discs, red cape, blond beard, Mjolnir.
  thor: {
    look: { kind: "civ", torso: "#23283F", arm: "#2E3350", fore: "#3A3F5C", hand: "#E2AC84", leg: "#262B46", shin: "#5A4630", foot: "#4A3826", skin: "#E2AC84", hair: "#E2AC84", hairStyle: "bald", build: 1.1 },
    gc: "#FFD84A",
    under: (c, x) => [
      ...cape(c, x, "#B8202C"),
    ],
    over: (c) => {
      const sp = c.S.sp;
      return [
        torsoShade(c, "#23283F"),
        c.detail([sp(-0.1, 1.05), sp(0.1, 1.05), sp(0.14, 0.93), sp(0, 0.88), sp(-0.14, 0.93)], "#3A3F5C", "collar", 0.012, 1),
        ...[[-0.13, 0.8], [0.13, 0.8], [-0.11, 0.6], [0.11, 0.6], [-0.09, 0.42], [0.09, 0.42]].map(([dx, t], i) => {
          const p = sp(dx, t);
          return c.detail(ellipse(p[0], p[1], 0.05, 0.05, 12), "#C9D0E0", `disc${i}`, 0.012);
        }),
        ...belt(c, "#5A4630", "#C9D0E0"),
        ...[-1, 1].map((s) => {
          const p = sp(s * 0.25, 0.95);
          return c.detail(ellipse(p[0], p[1], 0.075, 0.075, 12), "#C9D0E0", `cl${s}`, 0.014);
        }),
        c.stroke([sp(-0.17, 0.52), sp(0, 0.47), sp(0.17, 0.52)], 0.01, "plate1", "#4A5078"),
        c.stroke([sp(-0.16, 0.33), sp(0, 0.29), sp(0.16, 0.33)], 0.01, "plate2", "#4A5078"),
        ...boots(c, "#5A4630", "#3A2C1C"),
        ...cuffs(c, "#262B46"),
      ];
    },
    top: (c, x) => [...man(c, x, { skin: "#E2AC84", iris: "#4A9AE8", brow: "#6A4A2A", hair: "crop", hairColor: "#8A6238", beard: "full", beardColor: "#7A5230", jaw: 0.9, scar: true }), ...(x.item ? hammer(c, c.S.armR.ha, c.S.armR.tip) : [])],
  },
  // Sam Wilson, Captain America: blue and white suit, red wings, goggles, the shield.
  sam: {
    look: { kind: "civ", torso: "#2F4FA8", arm: "#2F4FA8", fore: "#F0F2F8", hand: "#C8202A", leg: "#263F8C", shin: "#C8202A", foot: "#C8202A", skin: "#8A5A3C", hair: "#8A5A3C", hairStyle: "bald", build: 0.98 },
    gc: "#FF5A4A",
    under: (c, x) => {
      const sp = c.S.sp;
      const f = x.L.sway * 0.05;
      const W: Pt[] = [[0.12, 0.0], [0.5, 0.42 + f], [1.25, 0.62 + f * 2], [1.05, 0.3 + f], [1.12, 0.05 + f], [0.9, -0.05], [0.92, -0.3], [0.7, -0.28], [0.66, -0.5], [0.45, -0.42], [0.2, -0.5]];
      const at = sp(0, 0.86);
      const put = (pts: Pt[]) => pts.map(([px, py]) => [at[0] + px, at[1] + py] as Pt);
      return [-1, 1].flatMap((s) => {
        const P2 = s > 0 ? W : mirX(W);
        const tips = (s > 0 ? [[1.25, 0.62 + f * 2], [1.05, 0.3 + f], [1.12, 0.05 + f], [0.9, -0.05], [0.92, -0.3], [0.7, -0.28], [0.66, -0.5], [0.45, -0.42], [0.62, -0.1], [0.8, 0.2]] : mirX([[1.25, 0.62 + f * 2], [1.05, 0.3 + f], [1.12, 0.05 + f], [0.9, -0.05], [0.92, -0.3], [0.7, -0.28], [0.66, -0.5], [0.45, -0.42], [0.62, -0.1], [0.8, 0.2]])) as Pt[];
        return [c.shape(put(P2), "#C8202A", `wing${s}`, { smoothing: 1 }), c.detail(put(tips), "#F0F2F8", `wingw${s}`, 0.012, 1)];
      });
    },
    over: (c) => {
      const sp = c.S.sp;
      const e = sp(0, 0.74);
      return [
        torsoShade(c, "#2F4FA8"),
        c.detail([sp(-0.27, 0.9), sp(0, 0.6), sp(0.27, 0.9), sp(0.25, 0.76), sp(0, 0.46), sp(-0.25, 0.76)], "#F0F2F8", "chev", 0.012),
        c.detail(star(e[0], e[1] + 0.07, 0.085), "#F0F2F8", "star", 0.012),
        ...[-0.1, 0, 0.1].map((dx) => c.detail([sp(dx - 0.03, 0.4), sp(dx + 0.03, 0.4), sp(dx + 0.028, 0.18), sp(dx - 0.028, 0.18)], "#C8202A", `st${dx}`, 0.008)),
        ...belt(c, "#1E2A5A", "#C9D0E0"),
        ...boots(c, "#C8202A", "#F0F2F8"),
        ...cuffs(c, "#C8202A"),
      ];
    },
    top: (c, x) => {
      const out = [...man(c, x, { skin: "#8A5A3C", iris: "#3A2418", brow: "#14101A", beard: "goatee", beardColor: "#14101A", broadNose: true, jaw: 0.5, eyes: false, brows: false, ears: false }, "#2F4FA8"), ...cowl(c, "#2F4FA8")];
      const G: Pt[] = [[0.02, 0.29], [0.13, 0.3], [0.145, 0.245], [0.1, 0.205], [0.03, 0.215]];
      out.push(c.detail(c.H(G), "#FF5A4A", "gogR", 0.014, 1), c.detail(c.H(mirX(G)), "#FF5A4A", "gogL", 0.014, 1));
      out.push(c.stroke(c.H([[0.04, 0.275], [0.1, 0.28]]), 0.01, "gogs", "#FFD0C8"));
      if (x.item) {
        const h = c.S.armL.ha;
        out.push(c.shape(ellipse(h[0], h[1], 0.3, 0.3, 26), "#C8202A", "sh1"), c.detail(ellipse(h[0], h[1], 0.225, 0.225, 22), "#F0F2F8", "sh2"), c.detail(ellipse(h[0], h[1], 0.15, 0.15, 18), "#C8202A", "sh3"), c.detail(ellipse(h[0], h[1], 0.095, 0.095, 16), "#2F4FA8", "sh4"), c.detail(star(h[0], h[1], 0.075), "#F0F2F8", "sh5"));
      }
      return out;
    },
  },
  // Steve Rogers: the classic suit and helmet.
  steve: {
    look: { kind: "civ", torso: "#2F5FC4", arm: "#2F5FC4", fore: "#C8202A", hand: "#C8202A", leg: "#2A52AC", shin: "#C8202A", foot: "#C8202A", skin: "#F0BE96", hair: "#F0BE96", hairStyle: "bald", build: 1.02 },
    over: (c) => {
      const sp = c.S.sp;
      const e = sp(0, 0.76);
      return [
        torsoShade(c, "#2F5FC4"),
        ...muscles(c, "#2F5FC4"),
        ...boots(c, "#C8202A", "#A01C28"),
        ...cuffs(c, "#A01C28"),
        c.detail(star(e[0], e[1], 0.11), "#F0F2F8", "star", 0.012),
        c.detail([sp(-0.17, 0.46), sp(0.17, 0.46), sp(0.18, 0.17), sp(-0.18, 0.17)], "#F0F2F8", "mid", 0.012),
        ...[-0.12, -0.04, 0.04, 0.12].map((dx) => c.detail([sp(dx - 0.02, 0.46), sp(dx + 0.02, 0.46), sp(dx + 0.02, 0.17), sp(dx - 0.02, 0.17)], "#C8202A", `st${dx}`)),
        ...belt(c, "#6B4A22", "#C9D0E0"),
      ];
    },
    top: (c, x) => [
      ...man(c, x, { skin: "#F0BE96", iris: "#3A7AD8", brow: "#8A6A2A", jaw: 1, cleft: true, brows: false, ears: false, mood: x.mood === "neutral" ? "angry" : x.mood, between: () => mask(c, "#2F5FC4", "#F0BE96", true) }, "#2F5FC4"),
      c.stroke(c.H([[-0.045, 0.37], [0, 0.475], [0.045, 0.37]]), 0.03, "A", "#F0F2F8"),
      c.stroke(c.H([[-0.026, 0.405], [0.026, 0.405]]), 0.02, "A2", "#F0F2F8"),
      ...[-1, 1].map((s) => c.detail(c.H([[s * 0.178, 0.33], [s * 0.2, 0.47], [s * 0.215, 0.38], [s * 0.245, 0.43], [s * 0.235, 0.35], [s * 0.26, 0.37], [s * 0.225, 0.29], [s * 0.185, 0.28]]), "#F0F2F8", `wg${s}`, 0.012)),
    ],
  },
  // Cyclops: blue suit, yellow trunks, belt and gloves, the visor.
  cyclops: {
    look: { kind: "civ", torso: "#2448B0", arm: "#2448B0", fore: "#F2C52E", hand: "#F2C52E", leg: "#2448B0", shin: "#F2C52E", foot: "#F2C52E", skin: "#E6B088", hair: "#E6B088", hairStyle: "bald", build: 0.98 },
    gc: "#FF2A2A",
    over: (c) => {
      const sp = c.S.sp;
      const b = sp(0, 0.12);
      return [
        torsoShade(c, "#2448B0"),
        ...muscles(c, "#2448B0"),
        ...boots(c, "#F2C52E", "#D8A81E"),
        ...cuffs(c, "#D8A81E"),
        c.detail([sp(-0.18, 0.14), sp(0.18, 0.14), sp(0.14, -0.1), sp(0, -0.18), sp(-0.14, -0.1)], "#F2C52E", "trunks", 0.012, 1),
        c.detail([sp(-0.19, 0.2), sp(0.19, 0.2), sp(0.185, 0.08), sp(-0.185, 0.08)], "#F2C52E", "belt", 0.012, 1),
        c.detail(ellipse(b[0], b[1] + 0.02, 0.062, 0.062, 14), "#C8202A", "xb", 0.012),
        c.stroke([[b[0] - 0.035, b[1] + 0.055], [b[0] + 0.035, b[1] - 0.015]], 0.014, "x1"),
        c.stroke([[b[0] + 0.035, b[1] + 0.055], [b[0] - 0.035, b[1] - 0.015]], 0.014, "x2"),
        c.stroke([sp(-0.26, 0.9), sp(0.14, 0.24)], 0.03, "strapA", "#F2C52E"),
        c.stroke([sp(0.26, 0.9), sp(-0.14, 0.24)], 0.03, "strapB", "#F2C52E"),
      ];
    },
    top: (c, x) => {
      const g = 0.5 + 0.5 * x.glow;
      return [
        ...man(c, x, { skin: "#E6B088", iris: "#3A2418", brow: "#5A3A1E", jaw: 0.75, eyes: false, brows: false, ears: false, between: () => mask(c, "#2448B0", "#E6B088", false) }, "#2448B0"),
        c.detail(c.H([[-0.19, 0.305], [0.19, 0.305], [0.185, 0.21], [0.03, 0.2], [0, 0.185], [-0.03, 0.2], [-0.185, 0.21]]), "#F2C52E", "visor", 0.016, 1),
        c.detail(c.H([[-0.15, 0.283], [0.15, 0.283], [0.145, 0.236], [-0.145, 0.236]]), mixHex("#B81A1A", "#FF5A3A", g), "lens", 0.012, 1),
        c.stroke(c.H([[-0.11, 0.268], [0.02, 0.268]]), 0.008, "lensh", "#FFD0C8"),
      ];
    },
  },
  // Gambit: magenta chest plate, long brown coat, black cowl, a charged card.
  gambit: {
    mood: "smirk",
    look: { kind: "civ", torso: "#C82A8A", arm: "#6B4A2E", fore: "#6B4A2E", hand: "#1E2238", leg: "#1E2238", shin: "#8D94AE", foot: "#5A6284", skin: "#E2AC84", hair: "#E2AC84", hairStyle: "bald", build: 0.96 },
    gc: "#FF5AC8",
    under: (c, x) => {
      const sp = c.S.sp;
      const sw = x.L.sway * 0.03;
      return [c.shape([sp(-0.3, 0.96), sp(0.3, 0.96), [0.42 + sw, 0.9], [0.5 + sw, 0.28], [0.3 + sw, 0.22], [0, 0.3], [-0.3 + sw, 0.22], [-0.5 + sw, 0.28], [-0.42 + sw, 0.9]], "#6B4A2E", "coat", { smoothing: 1 })];
    },
    over: (c) => {
      const sp = c.S.sp;
      return [
        torsoShade(c, "#C82A8A"),
        c.detail([sp(-0.16, 0.44), sp(0.16, 0.44), sp(0.17, 0.16), sp(-0.17, 0.16)], "#1E2238", "abs", 0.012, 1),
        ...[0.36, 0.27].map((t) => c.stroke([sp(-0.14, t), sp(0.14, t)], 0.01, `ab${t}`, "#4A5078")),
        ...[-1, 1].map((s) => c.detail([sp(s * 0.12, 1.0), sp(s * 0.3, 0.92), sp(s * 0.31, 0.2), sp(s * 0.2, 0.2), sp(s * 0.2, 0.7)], s > 0 ? "#4E3420" : "#7A5636", `lap${s}`, 0.012, 1)),
        ...belt(c, "#3A2A1E"),
        ...boots(c, "#8D94AE", "#5A6284"),
      ];
    },
    top: (c, x) => {
      const out = [...man(c, x, { skin: "#E2AC84", iris: "#FF2A2A", brow: "#4A2A14", sclera: "#14101A", beard: "stubble", beardColor: "#4A2A14", jaw: 0.5, ears: false })];
      out.push(c.shape(c.H([[-0.19, 0.2], [-0.195, 0.33], [-0.15, 0.36], [-0.14, 0.2], [-0.12, 0.06], [-0.05, -0.02], [0.05, -0.02], [0.12, 0.06], [0.14, 0.2], [0.15, 0.36], [0.195, 0.33], [0.19, 0.2], [0.14, 0.02], [0.05, -0.06], [-0.05, -0.06], [-0.14, 0.02]]), "#1E2238", "hgear", { smoothing: 1 }));
      out.push(c.detail(c.H([[-0.2, 0.34], [-0.21, 0.5], [-0.12, 0.6], [0.02, 0.62], [0.15, 0.58], [0.21, 0.48], [0.2, 0.34], [0.13, 0.4], [0.05, 0.37], [-0.04, 0.41], [-0.13, 0.37]]), "#6A3A1E", "hairup", 0.016, 2));
      if (x.item) {
        const t = c.S.armR.tip;
        const k = 0.6 + 0.4 * x.glow;
        out.push(c.detail(ellipse(t[0], t[1] + 0.08, 0.16 * k, 0.16 * k, 14), mixHex("#FF5AC8", "#FFFFFF", 0.2), "cardglow"));
        out.push(c.detail([[t[0] - 0.05, t[1]], [t[0] + 0.04, t[1] + 0.02], [t[0] + 0.01, t[1] + 0.17], [t[0] - 0.08, t[1] + 0.15]], "#FFF0FA", "card", 0.012));
      }
      return out;
    },
  },
  // Mystique: blue skin, red hair, white dress.
  mystique: {
    look: { kind: "civ", torso: "#F4F4FA", arm: "#3558C0", fore: "#F4F4FA", hand: "#F4F4FA", leg: "#3558C0", shin: "#F4F4FA", foot: "#F4F4FA", skin: "#3558C0", hair: "#C8202A", hairStyle: "long", build: 0.78, skirt: "#F4F4FA" },
    gc: "#FFD84A",
    over: (c) => {
      const sp = c.S.sp;
      return [torsoShade(c, "#C8CCE8"), c.detail([sp(0.06, 0.2), sp(0.2, 0.2), sp(0.29, -0.41), sp(0.14, -0.41)], "#C8CCE8", "sksh", 0, 1), ...belt(c, "#F2B632", "#F4F4FA"), ...boots(c, "#F4F4FA", "#C8CCE8")];
    },
    top: (c, x) => [
      ...face(c, x, "#3558C0", "#E88A1E", "#1E2A7A", "#8A1420", { sclera: "#FFE23A", eyeK: 1.08 }),
      ...fringe(c, "#C8202A", "bangs"),
      ...[-1, 1].flatMap((s) => [[0.12, 0.2], [0.135, 0.16], [0.11, 0.15]].map(([px, py], i) => c.detail(c.H(ellipse(s * px, py, 0.008, 0.008, 6)), "#22389A", `sc${s}${i}`))),
      c.detail(c.H(ellipse(0, 0.385, 0.02, 0.026, 8)), "#F2B632", "skull", 0.008),
    ],
  },
  // Magneto: red helmet, purple cape.
  magneto: {
    look: { kind: "civ", torso: "#B8202C", arm: "#B8202C", fore: "#6A3FB0", hand: "#6A3FB0", leg: "#B8202C", shin: "#6A3FB0", foot: "#6A3FB0", skin: "#E8C4A8", hair: "#E8C4A8", hairStyle: "bald", build: 0.96 },
    gc: "#C88AFF",
    under: (c, x) => cape(c, x, "#6A3FB0", 1.05),
    mood: "angry",
    over: (c) => [torsoShade(c, "#B8202C"), ...muscles(c, "#B8202C"), ...belt(c, "#6A3FB0"), ...boots(c, "#6A3FB0", "#4A2A84"), ...cuffs(c, "#4A2A84")],
    top: (c, x) => [
      ...man(c, x, { skin: "#E8C4A8", iris: "#5A8AC8", brow: "#D8D8E4", age: 1, jaw: 0.4, ears: false }, "#B8202C"),
      ...cowl(c, "#B8202C"),
      c.detail(c.H([[-0.02, 0.52], [0.02, 0.52], [0.012, 0.345], [-0.012, 0.345]]), "#6A3FB0", "nasal", 0.01),
      ...[-1, 1].map((s) => c.detail(c.H([[s * 0.17, 0.4], [s * 0.26, 0.56], [s * 0.19, 0.3]]), "#6A3FB0", `horn${s}`, 0.014)),
    ],
  },
  reed: {
    look: { ...FOUR, skin: "#DCA47C", hair: "#DCA47C", hairStyle: "bald" },
    over: (c) => four(c),
    top: (c, x) => [...man(c, x, { skin: "#DCA47C", iris: "#4A3020", brow: "#2A1A14", hair: "part", hairColor: "#2E1E18", beard: "stubble", beardColor: "#2A1A14", age: 0.5, jaw: 0.3 }), c.detail(c.H([[-0.066, 0.1], [-0.02, 0.116], [0, 0.11], [0.02, 0.116], [0.066, 0.1], [0.07, 0.086], [0, 0.097], [-0.07, 0.086]]), "#2A1A14", "stache", 0, 1), ...[-1, 1].map((s) => c.detail(c.H([[s * 0.16, 0.27], [s * 0.185, 0.36], [s * 0.16, 0.4], [s * 0.15, 0.33]]), "#C8C8D4", `grey${s}`, 0, 1))],
  },
  sue: {
    look: { ...FOUR, hair: "#F0D070", hairStyle: "long", build: 0.76 },
    over: (c) => four(c),
    top: (c, x) => [...face(c, x, "#F4CCAC", "#3A7AD8", "#D0506E", "#B8902A", { eyeK: 1.08 }), ...fringe(c, "#F0D070", "bangs")],
  },
  johnny: {
    look: { ...FOUR, skin: "#EDB78E", hair: "#EDB78E", hairStyle: "bald", build: 0.9 },
    gc: "#FF8A2A",
    under: (c, x) => {
      if (x.glow < 0.2) return [];
      const n = c.S.sp(0, 0.5);
      return [c.detail(starburst(n[0], n[1] + 0.3, 0.75 * x.glow, 1.25 * x.glow, 14, `fl${Math.round(x.L.pulse * 4)}`), "#FF8A2A", "flame", 0.014), c.detail(starburst(n[0], n[1] + 0.25, 0.6 * x.glow, 0.95 * x.glow, 12, `fi${Math.round(x.L.pulse * 4)}`), "#FFD84A", "flamein")];
    },
    over: (c) => four(c),
    mood: "smirk",
    top: (c, x) => man(c, x, { skin: "#EDB78E", iris: "#3A7AD8", brow: "#A8802A", hair: "spike", hairColor: "#E8C45A", jaw: 0.45, rim: "#FFB04A", rimK: x.glow > 0.2 ? 0.6 : 0 }),
  },
  // The Thing: orange rock, heavy brow, blue trunks.
  thing: {
    look: { kind: "civ", torso: "#E8822E", arm: "#E8822E", fore: "#E8822E", hand: "#D06A1E", leg: "#3A76C0", shin: "#E8822E", foot: "#D06A1E", skin: "#E8822E", hair: "#E8822E", hairStyle: "bald", build: 1.3 },
    over: (c) => {
      const sp = c.S.sp;
      const crack = (pts: [number, number][], k: string) => c.stroke(pts.map(([dx, t]) => sp(dx, t)), 0.012, k, "#8A3A10");
      return [
        torsoShade(c, "#E8822E"),
        crack([[-0.24, 0.84], [-0.08, 0.74], [-0.12, 0.56], [0.04, 0.5]], "c1"),
        crack([[0.24, 0.8], [0.1, 0.72], [0.14, 0.58]], "c2"),
        crack([[-0.08, 0.74], [0.1, 0.72]], "c3"),
        crack([[-0.16, 0.42], [0, 0.34], [0.15, 0.4]], "c4"),
        crack([[0, 0.98], [0.02, 0.86], [-0.08, 0.74]], "c5"),
        ...belt(c, "#1E3A6A", "#F4F4FA"),
        ...boots(c, "#D06A1E"),
        ...(["armL", "armR"] as const).flatMap((k) => {
          const A = c.S[k];
          return [c.stroke([A.sh, [(A.sh[0] + A.el[0]) / 2 + 0.03, (A.sh[1] + A.el[1]) / 2], A.el], 0.01, `ac${k}`, "#8A3A10"), c.stroke([[A.el[0] - 0.04, A.el[1]], [A.el[0] + 0.04, A.el[1] - 0.02]], 0.01, `ae${k}`, "#8A3A10")];
        }),
      ];
    },
    top: (c, x) => [
      ...man(c, x, { skin: "#E8822E", iris: "#3A9AE8", brow: "#8A3A10", jaw: 1, broadNose: true, ears: false, mood: "angry" }),
      c.detail(c.H([[-0.18, 0.36], [-0.1, 0.33], [0, 0.345], [0.1, 0.33], [0.18, 0.36], [0.17, 0.3], [0.08, 0.285], [0, 0.3], [-0.08, 0.285], [-0.17, 0.3]]), "#D06A1E", "ridge", 0.014, 1),
      c.stroke(c.H([[-0.1, 0.46], [-0.04, 0.4], [0.05, 0.42], [0.12, 0.38]]), 0.012, "hc1", "#8A3A10"),
      c.stroke(c.H([[-0.04, 0.4], [-0.02, 0.35]]), 0.012, "hc2", "#8A3A10"),
      c.stroke(c.H([[-0.15, 0.2], [-0.1, 0.15], [-0.11, 0.08]]), 0.012, "hc3", "#8A3A10"),
      c.stroke(c.H([[0.15, 0.2], [0.1, 0.16]]), 0.012, "hc4", "#8A3A10"),
    ],
  },
  // Yelena Belova: blonde, dark suit, green vest.
  yelena: {
    look: { kind: "civ", torso: "#2A3040", arm: "#2A3040", fore: "#2A3040", hand: "#1A1E2A", leg: "#2A3040", shin: "#1A1E2A", foot: "#1A1E2A", skin: "#F0C4A0", hair: "#E8CC7A", hairStyle: "long", build: 0.76 },
    over: (c) => {
      const sp = c.S.sp;
      return [
        c.detail([sp(-0.22, 0.96), sp(-0.06, 1.0), sp(-0.03, 0.3), sp(-0.19, 0.3)], "#5A7A46", "vestL", 0.012, 1),
        c.detail([sp(0.22, 0.96), sp(0.06, 1.0), sp(0.03, 0.3), sp(0.19, 0.3)], "#46623A", "vestR", 0.012, 1),
        ...[0.7, 0.5].flatMap((t) => [-1, 1].map((s) => c.detail([sp(s * 0.17, t), sp(s * 0.07, t), sp(s * 0.07, t - 0.1), sp(s * 0.17, t - 0.1)], "#3A5230", `pk${t}${s}`, 0.008))),
        ...belt(c, "#1A1E2A", "#8D94AE"),
        ...boots(c, "#1A1E2A", "#3A4258"),
        ...(["legL", "legR"] as const).map((k) => c.detail(ellipse(c.S[k].knee[0], c.S[k].knee[1], 0.07, 0.08, 10), "#3A4258", `kn${k}`, 0.012)),
      ];
    },
    top: (c, x) => [...face(c, x, "#F2C8A6", "#5AAA5A", "#C0606A", "#A8802A", { browK: 1.25, eyeK: 0.95 }), ...fringe(c, "#E8CC7A", "centre")],
  },
  // Bucky Barnes: dark jacket, the black and gold metal arm.
  bucky: {
    look: { kind: "civ", torso: "#1E2230", arm: "#1E2230", fore: "#1E2230", hand: "#1A1A22", leg: "#262B3C", shin: "#1A1A22", foot: "#1A1A22", skin: "#E4B08A", hair: "#E4B08A", hairStyle: "bald", build: 1.0 },
    over: (c) => {
      const sp = c.S.sp;
      return [torsoShade(c, "#1E2230"), c.stroke([sp(0, 1.0), sp(0, 0.2)], 0.012, "zip", "#8D94AE"), c.detail([sp(-0.06, 1.03), sp(-0.19, 0.9), sp(-0.03, 0.72)], "#2E3448", "colL", 0.012), c.detail([sp(0.06, 1.03), sp(0.19, 0.9), sp(0.03, 0.72)], "#161A26", "colR", 0.012), ...belt(c, "#3A2A1E", "#8D94AE"), ...boots(c, "#1A1A22", "#3A3A48")];
    },
    top: (c, x) => {
      const A = c.S.armL;
      return [
        ...man(c, x, { skin: "#E4B08A", iris: "#5A8AC8", brow: "#2A1A14", hair: "long", hairColor: "#2E1E18", beard: "stubble", beardColor: "#2A1A14", tired: true, jaw: 0.7, ears: false }),
        c.shape(seg(A.sh, A.el, 0.1, 0.07), "#2A2A32", "ma1", { smoothing: 1 }),
        c.shape(seg(A.el, A.tip, 0.072, 0.055), "#2A2A32", "ma2", { smoothing: 1 }),
        ...[0.25, 0.6].map((t) => c.stroke(seg([A.sh[0] + (A.el[0] - A.sh[0]) * t, A.sh[1] + (A.el[1] - A.sh[1]) * t], [A.sh[0] + (A.el[0] - A.sh[0]) * (t + 0.01), A.sh[1] + (A.el[1] - A.sh[1]) * (t + 0.01)], 0.09).slice(0, 4).filter((_, i) => i === 0 || i === 3), 0.014, `mg${t}`, "#F2B632")),
        ...[0.3, 0.65].map((t) => c.stroke(seg([A.el[0] + (A.tip[0] - A.el[0]) * t, A.el[1] + (A.tip[1] - A.el[1]) * t], [A.el[0] + (A.tip[0] - A.el[0]) * (t + 0.01), A.el[1] + (A.tip[1] - A.el[1]) * (t + 0.01)], 0.065).slice(0, 4).filter((_, i) => i === 0 || i === 3), 0.014, `mf${t}`, "#F2B632")),
      ];
    },
  },
  // Red Guardian: red suit and helmet, grey beard.
  guardian: {
    look: { kind: "civ", torso: "#B8202C", arm: "#B8202C", fore: "#F0F2F8", hand: "#F0F2F8", leg: "#A01C28", shin: "#F0F2F8", foot: "#F0F2F8", skin: "#E0A888", hair: "#E0A888", hairStyle: "bald", build: 1.14 },
    over: (c) => {
      const sp = c.S.sp;
      const e = sp(0, 0.74);
      return [torsoShade(c, "#B8202C"), c.detail(star(e[0], e[1], 0.1), "#F0F2F8", "star", 0.012), c.stroke([sp(-0.27, 0.88), sp(0, 0.98), sp(0.27, 0.88)], 0.02, "yoke", "#F0F2F8"), ...belt(c, "#F0F2F8", "#B8202C"), ...boots(c, "#F0F2F8", "#B8202C"), ...cuffs(c, "#B8202C")];
    },
    top: (c, x) => [...man(c, x, { skin: "#E0A888", iris: "#5A8AC8", brow: "#6A6A74", age: 0.7, jaw: 1, broadNose: true, beard: "full", beardColor: "#9A9AA4", ears: false }, "#B8202C"), ...cowl(c, "#B8202C"), c.stroke(c.H([[0, 0.52], [0, 0.35]]), 0.022, "crest", "#F0F2F8")],
  },
  // A Sentinel: heavy plum armour, an angular face plate, glowing green eyes and core.
  sentinel: {
    look: { kind: "civ", torso: PLUM, arm: PLUM, fore: PLUM_D, hand: PLUM_L, leg: PLUM, shin: PLUM_D, foot: PLUM_D, skin: PLUM, hair: PLUM, hairStyle: "bald", build: 1.3 },
    gc: "#7DFF5A",
    over: (c, x) => {
      const sp = c.S.sp;
      const e = sp(0, 0.7);
      const g = 0.45 + 0.55 * x.glow;
      return [
        torsoShade(c, PLUM),
        c.detail([sp(-0.3, 0.95), sp(-0.03, 0.97), sp(-0.03, 0.56), sp(-0.24, 0.6)], PLUM_L, "pecL", 0.014, 1),
        c.detail([sp(0.3, 0.95), sp(0.03, 0.97), sp(0.03, 0.56), sp(0.24, 0.6)], mixHex(PLUM_L, PLUM_D, 0.45), "pecR", 0.014, 1),
        c.detail([sp(-0.17, 0.5), sp(0.17, 0.5), sp(0.15, 0.2), sp(-0.15, 0.2)], PLUM_D, "abs", 0.012, 1),
        ...[0.42, 0.33, 0.25].map((t) => c.stroke([sp(-0.14, t), sp(0.14, t)], 0.012, `ab${t}`, PLUM_L)),
        c.detail(ellipse(e[0], e[1], 0.1, 0.1, 16), PLUM_D, "corering", 0.014),
        c.detail(ellipse(e[0], e[1], 0.07 * g + 0.02, 0.07 * g + 0.02, 14), x.gc, "core"),
        c.detail(ellipse(e[0], e[1], 0.03, 0.03, 10), "#F0FFD8", "corehot"),
        c.detail([sp(-0.2, 0.18), sp(0.2, 0.18), sp(0.16, -0.08), sp(0, -0.16), sp(-0.16, -0.08)], PLUM_D, "pelvis", 0.014, 1),
        ...(["legL", "legR"] as const).map((k) => {
          const kn = c.S[k].knee;
          return c.detail(ellipse(kn[0], kn[1], 0.1, 0.11, 12), PLUM_L, `knee${k}`, 0.014);
        }),
        ...boots(c, PLUM_D, PLUM_L),
        ...cuffs(c, PLUM_L),
      ];
    },
    top: (c, x) => {
      const g = 0.4 + 0.6 * x.glow;
      const EYE: Pt[] = [[0.028, 0.268], [0.125, 0.31], [0.13, 0.25], [0.04, 0.228]];
      const out: React.ReactNode[] = [
        c.shape(c.H([[-0.2, 0.0], [-0.215, 0.3], [-0.18, 0.47], [-0.09, 0.54], [0.09, 0.54], [0.18, 0.47], [0.215, 0.3], [0.2, 0.0], [0.1, -0.05], [-0.1, -0.05]]), PLUM, "helm", { smoothing: 0 }),
        c.detail(c.H([[0.09, 0.54], [0.18, 0.47], [0.215, 0.3], [0.2, 0.0], [0.1, -0.05], [0.13, 0.2], [0.14, 0.4]]), PLUM_D, "helmsh"),
        c.detail(c.H([[-0.145, 0.37], [0.145, 0.37], [0.155, 0.2], [0.1, 0.03], [-0.1, 0.03], [-0.155, 0.2]]), "#B48AC8", "plate", 0.014),
        c.detail(c.H([[0.06, 0.37], [0.145, 0.37], [0.155, 0.2], [0.1, 0.03], [0.05, 0.03], [0.09, 0.2]]), "#8A62A4", "platesh"),
        c.detail(c.H([[-0.035, 0.54], [0.035, 0.54], [0.025, 0.37], [-0.025, 0.37]]), PLUM_L, "crest", 0.012),
        c.stroke(c.H([[-0.15, 0.345], [-0.03, 0.29], [0.03, 0.29], [0.15, 0.345]]), 0.02, "brow"),
        c.detail(c.H(EYE), mixHex("#1E4A1A", x.gc, g), "eyeR", 0.012),
        c.detail(c.H(mirX(EYE)), mixHex("#1E4A1A", x.gc, g), "eyeL", 0.012),
        c.stroke(c.H([[0, 0.25], [0, 0.17]]), 0.012, "nose"),
        c.detail(c.H([[-0.065, 0.125], [0.065, 0.125], [0.05, 0.08], [-0.05, 0.08]]), INKC, "mouth"),
        ...[-1, 1].map((s) => c.stroke(c.H([[s * 0.13, 0.2], [s * 0.085, 0.06]]), 0.01, `chk${s}`)),
      ];
      for (const k of ["armL", "armR"] as const) {
        const A = c.S[k];
        out.push(c.shape(ellipse(A.sh[0], A.sh[1] + 0.02, 0.17, 0.15, 14), PLUM_L, `pd${k}`));
        out.push(c.detail(ellipse(A.sh[0] + 0.03, A.sh[1] - 0.01, 0.1, 0.09, 12), mixHex(PLUM_L, PLUM_D, 0.4), `pds${k}`));
        out.push(c.detail(ellipse(A.el[0], A.el[1], 0.075, 0.075, 10), PLUM_D, `el${k}`, 0.012));
        if (x.glow > 0.7) out.push(c.detail(ellipse(A.tip[0], A.tip[1], 0.09 * x.glow, 0.09 * x.glow, 10), x.gc, `palm${k}`));
      }
      return out;
    },
  },
};

const STILL: Life = { blink: 0, gaze: [0, 0], browLift: 0, tilt: 0, breath: 1, sway: 0, pulse: 0.5 } as Life;

/** Any member of the cast, standing at the origin, facing the camera. */
export const Hero: React.FC<HeroProps> = ({ who, position = [0, 0, 0], scale = 1, facing = 1, armL = 8, armR = 8, lean = 0, head = 0, pose, mood, glow = 0.5, glowColor, item = true, mono, frame, fps = 30, ink, boil = 0, shadow = true, shadowColor, name = who }) => {
  const D = DEFS[who];
  const L = frame === undefined ? STILL : life(name, frame, fps);
  const x: X = { L, glow, gc: glowColor ?? D.gc ?? "#FFFFFF", item, mood: mood ?? D.mood ?? "neutral" };
  const breathe = (L.breath - 1) * 90;
  const p: Pose = { view: 0, lean, head: head + L.tilt * 0.7, armR: raise(armR + breathe, 1), armL: raise(armL + breathe, -1), legR: [6, 2], legL: [-6, -2], ...pose };
  return (
    <Figure
      pose={p}
      look={D.look}
      position={position}
      scale={scale}
      facing={facing}
      ink={ink}
      boil={boil}
      shadow={shadow}
      shadowColor={shadowColor}
      name={name}
      mono={mono}
      mouth="flat"
      face={false}
      under={D.under ? (c) => D.under!(c, x) : undefined}
      over={D.over ? (c) => D.over!(c, x) : undefined}
      top={D.top ? (c) => D.top!(c, x) : undefined}
    />
  );
};

/** Mjolnir on its own (thrown, caught, dropped). The handle end is at the origin, the head points up. */
export const Mjolnir: React.FC<{ position?: [number, number, number]; rotation?: number; scale?: number; boil?: number }> = ({ position = [0, 0, 0], rotation = 0, scale = 1, boil = 0 }) => (
  <group position={position} rotation={[0, 0, rotation]} scale={scale}>
    <InkShape pts={[[-0.024, -0.1], [0.024, -0.1], [0.024, 0.36], [-0.024, 0.36]]} fill="#7A5A30" ink={0.026} inkZ={-0.02} z={0.001} boil={boil} seed="mj-h" />
    <InkShape pts={smooth([[-0.19, 0.33], [0.19, 0.33], [0.19, 0.56], [-0.19, 0.56]], 1)} fill="#B8BECC" ink={0.026} inkZ={-0.02} z={0.002} boil={boil} seed="mj-b" />
    <InkShape pts={[[0.05, 0.34], [0.18, 0.34], [0.18, 0.55], [0.05, 0.55]]} fill="#7E869C" ink={0} z={0.003} seed="mj-s" />
  </group>
);
