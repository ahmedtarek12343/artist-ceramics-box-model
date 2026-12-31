import React from "react";
import { InkShape } from "../comic3d/InkShape";
import { mixHex } from "../comic3d/palette";
import { ellipse, Pt, smooth, starburst } from "../comic3d/shapes";
import { drawFace, FaceMood, FaceOpts, life } from "./face";
import { drawFaceM, jawFit, ManOpts } from "./faceM";
import { cowlSide, drawFaceSide } from "./faceSide";
import { Flare } from "../comic3d/CineStage";
import { brush, drawHeroFront, drawHeroSide, eyeBurn, eyeLamps, HeroExpr, HeroFace, LAMPS, maneBack } from "./faceHero";
import { Figure, FigureCtx, headFit, headYaw, Look, Pose, solve } from "./Figure";
import { raise } from "./Witch";

// The whole Doomsday cast on ONE rig (the same drawn figure as the witches), so every character has the same
// proportions, the same line and the same shaded face. A character is a look, plus costume layers.

export type HeroWho = "firelord" | "surfer" | "surfer1" | "surfer2" | "surfer3" | "galactus" | "galactusfar" | "black2" | "cosmic2" | "spidey2" | "peterspidey2" | "flashspidey" | "flasht" | "thing2" | "torch2" | "walt" | "gramps" | "lupe" | "mia" | "dez" | "nick" | "doom" | "thor" | "sam" | "steve" | "cyclops" | "gambit" | "mystique" | "magneto" | "reed" | "sue" | "johnny" | "thing" | "yelena" | "bucky" | "guardian" | "sentinel" | "superman" | "sentry" | "ares" | "hulk" | "banner" | "bob" | "purpleman" | "wonderman" | "namor" | "kid" | "shang" | "cap" | "steveciv" | "loki" | "magneto2" | "xavier" | "son" | "lokigod" | "batman" | "joker" | "bruce" | "bruceold" | "doctor" | "guestA" | "guestB" | "guestC" | "guestD" | "guestE" | "guestF" | "spidey" | "scarlet" | "noir" | "s2099" | "benspidey" | "peterspidey" | "peter" | "peternoir" | "may" | "vulture" | "goblin" | "miguel" | "miguel2" | "stone" | "delgato" | "symbiote" | "bagman" | "spiderarmor" | "cosmic" | "kite" | "vell" | "gus" | "flash" | "connors" | "lizard" | "morbius" | "sentry2" | "cap2" | "thor2" | "super2" | "hulk2" | "reed2" | "sim" | "daredevil" | "pepper" | "ironclassic" | "doom2" | "reed3" | "sue2";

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
  /** Acting on top of the mood (the two leads): a shout, gritted teeth, a grin, pain. */
  expr?: HeroExpr;
  /** 0..1 strength of the character's own glow (eyes, magic, visor, core). */
  glow?: number;
  glowColor?: string;
  /** false hides the signature item (Thor's hammer, Cap's shield). */
  item?: boolean;
  /** How a weapon sits in the hand. Thor (`thor2`): the hammer's handle, in degrees off the forearm (24: it hangs). Captain America (`cap2`): 0 = the shield is carried by its rim, 1 = it is worn on the forearm. Superior Iron Man (`sim`) and the old suit (`ironclassic`): how far the faceplate is shut (0 his face shows, 1 shut). */
  hold?: number;
  /** 0..1 how hard capes, hair and wings stream out behind (side view). */
  wind?: number;
  /** Batman: how far the cape opens into wings when the hands go out past the shoulders (1 = fully, 0 = it stays hanging). */
  wings?: number;
  /** Where the eyes look ([x right, y up], about -2..2): replaces the random eye darts with a target (small darts stay round it). */
  gaze?: [number, number];
  /** An extra blink on top of the idle ones (0 open .. 1 shut): a blink after a surprise, a squeeze on an impact. */
  blink?: number;
  /** Extra brow lift (-1 knit .. 1 raised): micro-expressions on top of the mood. */
  brow?: number;
  /** 0..1 mouth open while talking (a lip-flap track). */
  talk?: number;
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
type X = { L: Life; glow: number; gc: string; item: boolean; mood: FaceMood; wind: number; wings: number; expr?: HeroExpr; /** 0..1 mouth open while talking. */ talk: number; /** The frame this card is drawn for. */ f: number; /** `HeroProps.hold` */ hold?: number; /** -1: the card is mirrored, so a letter on it is drawn mirrored too and reads right */ flip: 1 | -1 };
type Layer = (c: FigureCtx, x: X) => React.ReactNode[];
type Def = { look: Look; /** The hands that close round the weapon while he has it (`item`). */ grip?: ("fingR" | "fingL")[]; gc?: string; mood?: FaceMood; under?: Layer; over?: Layer; top?: Layer; /** Height against the average hero. */ h?: number; /** The way this character stands when nothing else is asked: arm raise [left, right] and legs. */ arms?: [number, number]; stance?: Partial<Pose>; /** The same costume seen in profile (pose.view 1): used when the character has to face someone. */ side?: { look?: Partial<Look>; under?: Layer; far?: Layer; over?: Layer; top?: Layer; last?: Layer } };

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
const cape = (c: FigureCtx, x: X, color: string, wide = 1, inner?: string): React.ReactNode[] => {
  const sp = c.S.sp;
  const sw = x.L.sway * 0.035;
  return [
    c.shape([sp(-0.34, 0.98), sp(0.34, 0.98), [0.6 * wide + sw, 0.5], [0.68 * wide + sw * 1.5, 0.06], [0.3 + sw, 0.0], [0, 0.07], [-0.3 + sw, 0.0], [-0.68 * wide + sw * 1.5, 0.06], [-0.6 * wide + sw, 0.5]], color, "cape", { smoothing: 2 }),
    c.detail([sp(0.2, 0.9), [0.58 * wide + sw, 0.5], [0.66 * wide + sw * 1.5, 0.08], [0.36 + sw, 0.03], [0.42, 0.5]], shadeOf(color), "capesh", 0, 2),
    // the inside of the cape, in shadow behind the legs, so boots of the same colour still read
    inner ? c.detail([sp(-0.26, 0.3), sp(0.26, 0.3), [0.4 + sw, 0.3], [0.34 + sw, 0.035], [0, 0.1], [-0.34 + sw, 0.035], [-0.4 + sw, 0.3]], inner, "capein", 0, 2) : null,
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
  ...drawFaceM(c, { blink: x.L.blink, gaze: x.L.gaze, browLift: x.L.browLift, mood: x.mood, expr: x.expr as ManOpts["expr"], talk: x.talk, ...o }),
];
/** A cowl over the whole upper face, down the cheeks to the neck. With holes, the eyes show through. */
const mask = (c: FigureCtx, color: string, skin: string, holes: boolean): React.ReactNode[] => {
  const M: Pt[] = [[-0.182, 0.4], [-0.186, 0.27], [-0.184, 0.16], [-0.18, 0.05], [-0.135, -0.03], [-0.122, 0.09], [-0.128, 0.165], [-0.082, 0.19], [-0.036, 0.205], [0, 0.168], [0.036, 0.205], [0.082, 0.19], [0.128, 0.165], [0.122, 0.09], [0.135, -0.03], [0.18, 0.05], [0.184, 0.16], [0.186, 0.27], [0.182, 0.4], [0.112, 0.49], [0, 0.515], [-0.112, 0.49]];
  const out: React.ReactNode[] = [
    c.shape(c.H(jawFit(M)), color, "mask", { smoothing: 1 }),
    c.detail(c.H([[0.07, 0.5], [0.178, 0.4], [0.183, 0.27], [0.181, 0.16], [0.177, 0.05], [0.136, -0.025], [0.124, 0.09], [0.13, 0.165], [0.1, 0.185], [0.135, 0.28], [0.125, 0.4]].map((q) => jawFit([q as Pt])[0])), shadeOf(color, 0.42), "masksh", 0, 1),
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
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const isSide = (c: FigureCtx) => c.S.view > 0.5;
/** The rig draws the far limbs darker in side view; costume on them follows. */
const dim = (col: string) => mixHex(col, "#7A1038", 0.3);
/** Which way is up for a FOOT: along the shin in the air; on the ground (and not under a shin that lies down, as in a kneel) the sole is flat on it. */
const footUp = (c: FigureCtx, k: "legL" | "legR", d: Pt): Pt => {
  const w = Math.max(0, Math.min(1, (0.2 - c.S[k].ankle[1]) / 0.06)) * Math.max(0, Math.min(1, (d[1] - 0.35) / 0.2));
  const v: Pt = [d[0] * (1 - w), d[1] * (1 - w) + w];
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
};
/** A real boot on one leg: a shaft up the shin, a foot with a dark sole and a lit toe cap. It follows the leg, so a lifted or kicking leg keeps its boot. */
const bootOf = (c: FigureCtx, k: "legL" | "legR", color: string, cuff?: string, sh = shadeOf(color, 0.35)): React.ReactNode[] => {
  const Lg = c.S[k];
  const s = k === "legR" ? 1 : -1;
  const [ax, ay] = Lg.ankle;
  const dl = Math.hypot(Lg.knee[0] - ax, Lg.knee[1] - ay) || 1;
  const d: Pt = [(Lg.knee[0] - ax) / dl, (Lg.knee[1] - ay) / dl];
  let fx: Pt;
  let fn: Pt;
  if (isSide(c)) {
    // the foot points where the rig's foot points
    const tl = Math.hypot(Lg.toe[0] - ax, Lg.toe[1] - ay) || 1;
    fx = [(Lg.toe[0] - ax) / tl, (Lg.toe[1] - ay) / tl];
    fn = [-fx[1], fx[0]];
    if (fn[0] * d[0] + fn[1] * d[1] < 0) fn = [-fn[0], -fn[1]];
  } else {
    // seen from the front the foot turns outward, square to the shin
    fx = [s * d[1], -s * d[0]];
    fn = d;
  }
  const q = (a: number, b: number): Pt => [ax + fx[0] * a + fn[0] * b, ay + fx[1] * a + fn[1] * b];
  const up = (t: number): Pt => [ax + d[0] * t, ay + d[1] * t];
  const ty = isSide(c) ? 0 : k === "legR" ? c.S.toeR : c.S.toeL;
  if (!isSide(c) && Math.abs(ty) > 0.05) {
    // the foot turned out (or the whole body turned): the boot shows its length on the side the toe points to
    const sg = Math.sign(ty);
    const m = Math.min(1, Math.abs(ty));
    const e = footUp(c, k, d);
    const r = (a: number, b: number): Pt => [ax + e[1] * a * sg + e[0] * b, ay - e[0] * a * sg + e[1] * b];
    const heel = 0.076 - 0.014 * m;
    const toe = 0.086 + 0.21 * m;
    const dip = 0.012 * (1 - m); // a foot that points at the viewer shows its toe lower than its heel
    const turned: React.ReactNode[] = [
      c.shape(seg(up(-0.03), up(0.17), 0.068, 0.086), color, `boots${k}`, { smoothing: 1 }),
      c.shape([r(-heel, 0.03), r(0.07, 0.034), r(toe * 0.72, 0.004), r(toe, -0.036 - dip), r(toe - 0.004, -0.078 - dip), r(-heel + 0.006, -0.078), r(-heel - 0.01, -0.03)], color, `boot${k}`, { smoothing: 1 }),
      c.detail([r(-heel, 0.03), r(0.07, 0.034), r(toe * 0.72, 0.004), r(toe, -0.036 - dip), r(toe - 0.004, -0.078 - dip), r(-heel + 0.006, -0.078), r(-heel - 0.01, -0.03)], color, `booto${k}`, 0.012, 1),
      c.detail([r(0.02, 0.028), r(0.07, 0.032), r(toe * 0.72, 0.002), r(toe - 0.006, -0.038 - dip), r(toe * 0.5, -0.05), r(0.03, -0.01)], sh, `bootsh${k}`, 0, 1),
      c.detail([r(-heel - 0.004, -0.054), r(toe, -0.052 - dip), r(toe - 0.004, -0.082 - dip), r(-heel + 0.006, -0.082)], "#1A1420", `sole${k}`, 0, 1),
      c.detail(ellipse(r(toe * 0.62, -0.022 - dip * 0.5)[0], r(toe * 0.62, -0.022 - dip * 0.5)[1], 0.03 * (0.5 + 0.5 * m), 0.011, 8), mixHex(color, "#FFFFFF", 0.45), `toe${k}`),
      // the crease where the foot bends, and the seam round the ankle
      c.stroke([r(toe * 0.36, 0.012), r(toe * 0.44, -0.03)], 0.007, `bcr${k}`, shadeOf(color, 0.5)),
      c.stroke([r(-0.06, 0.03), r(0, 0.022), r(0.062, 0.032)], 0.007, `bank${k}`, shadeOf(color, 0.5)),
    ];
    if (cuff) turned.push(c.detail(seg(up(0.1), up(0.175), 0.088, 0.092), cuff, `cuff${k}`, 0.012, 1));
    return turned;
  }
  if (!isSide(c)) {
    // from the front the foot points at the viewer: a rounded toe cap under the shaft, the sole showing at the bottom
    const e = footUp(c, k, d);
    const r = (a: number, b: number): Pt => [ax + e[1] * a + e[0] * b, ay - e[0] * a + e[1] * b];
    const front: React.ReactNode[] = [
      c.shape(seg(up(-0.03), up(0.17), 0.068, 0.086), color, `boots${k}`, { smoothing: 1 }),
      c.shape([r(-0.072, 0.03), r(0.072, 0.03), r(0.086, -0.015), r(0.08, -0.055), r(0.045, -0.078), r(-0.045, -0.078), r(-0.08, -0.055), r(-0.086, -0.015)], color, `boot${k}`, { smoothing: 1 }),
      c.detail([r(0.02, 0.025), r(0.072, 0.028), r(0.086, -0.015), r(0.078, -0.052), r(0.04, -0.07), r(0.03, -0.02)], sh, `bootsh${k}`, 0, 1),
      c.detail([r(-0.078, -0.058), r(0.078, -0.058), r(0.045, -0.084), r(-0.045, -0.084)], "#1A1420", `sole${k}`, 0, 1),
      c.detail(ellipse(r(-0.028, -0.03)[0], r(-0.028, -0.03)[1], 0.022, 0.012, 8), mixHex(color, "#FFFFFF", 0.45), `toe${k}`),
    ];
    if (cuff) front.push(c.detail(seg(up(0.1), up(0.175), 0.088, 0.092), cuff, `cuff${k}`, 0.012, 1));
    return front;
  }
  const out: React.ReactNode[] = [
    c.shape(seg(up(-0.03), up(0.17), 0.068, 0.086), color, `boots${k}`, { smoothing: 1 }),
    c.shape([q(-0.085, 0.03), q(0.075, 0.035), q(0.165, 0.0), q(0.215, -0.04), q(0.212, -0.075), q(-0.09, -0.075), q(-0.1, -0.03)], color, `boot${k}`, { smoothing: 1 }),
    c.detail([q(0.02, 0.03), q(0.075, 0.035), q(0.165, 0.0), q(0.205, -0.04), q(0.06, -0.045), q(0.03, 0.0)], sh, `bootsh${k}`, 0, 1),
    c.detail([q(-0.095, -0.047), q(0.214, -0.047), q(0.212, -0.075), q(-0.09, -0.075)], "#1A1420", `sole${k}`),
    c.stroke([q(0.09, 0.0), q(0.165, -0.02)], 0.012, `toe${k}`, mixHex(color, "#FFFFFF", 0.5)),
  ];
  if (cuff) out.push(c.detail(seg(up(0.1), up(0.175), 0.088, 0.092), cuff, `cuff${k}`, 0.012, 1));
  return out;
};
/** Trousers worn over the boots: the hem flares a little and covers the boot shaft, so only the foot shows under it. */
const hemOf = (c: FigureCtx, k: "legL" | "legR", color: string): React.ReactNode[] => {
  const Lg = c.S[k];
  const [ax, ay] = Lg.ankle;
  const dl = Math.hypot(Lg.knee[0] - ax, Lg.knee[1] - ay) || 1;
  const d: Pt = [(Lg.knee[0] - ax) / dl, (Lg.knee[1] - ay) / dl];
  const up = (t: number): Pt => [ax + d[0] * t, ay + d[1] * t];
  const n: Pt = [-d[1], d[0]];
  const at = (t: number, w: number): Pt => [ax + d[0] * t + n[0] * w, ay + d[1] * t + n[1] * w];
  return [
    c.shape(seg(up(0.045), up(0.34), 0.092, 0.058), color, `hem${k}`, { smoothing: 1 }),
    // the fold where the hem breaks over the boot, and a soft shadow under it
    c.detail(seg(up(0.05), up(0.1), 0.09, 0.086), shadeOf(color, 0.25), `hemsh${k}`, 0, 1),
    c.stroke([at(0.06, -0.085), at(0.052, 0), at(0.06, 0.085)], 0.014, `hemln${k}`, shadeOf(color, 0.55)),
    c.stroke([at(0.2, -0.05), at(0.14, -0.02)], 0.008, `hemcr${k}`, shadeOf(color, 0.4)),
  ];
};
/** Boots on the legs this layer covers: both from the front, the near leg in side view (the far one goes in the `far` layer). `hem` puts the trousers over them. */
const boots = (c: FigureCtx, color: string, cuff?: string, hem?: string, sh?: string): React.ReactNode[] => {
  const legs: ("legL" | "legR")[] = isSide(c) ? ["legR"] : ["legL", "legR"];
  return legs.flatMap((k) => [...bootOf(c, k, color, hem ? undefined : cuff, sh), ...(hem ? hemOf(c, k, hem) : [])]);
};
const cuffOf = (c: FigureCtx, k: "armL" | "armR", color: string): React.ReactNode => {
  const A = c.S[k];
  const t = 0.72;
  const a: Pt = [A.el[0] + (A.ha[0] - A.el[0]) * t, A.el[1] + (A.ha[1] - A.el[1]) * t];
  const b: Pt = [A.el[0] + (A.ha[0] - A.el[0]) * (t + 0.2), A.el[1] + (A.ha[1] - A.el[1]) * (t + 0.2)];
  return c.detail(seg(a, b, 0.075, 0.068), color, `gc${k}`, 0.012, 1);
};
/** Glove cuffs at both wrists. */
const cuffs = (c: FigureCtx, color: string): React.ReactNode[] => (isSide(c) ? [] : [cuffOf(c, "armL", color), cuffOf(c, "armR", color)]);
const kneeOf = (c: FigureCtx, k: "legL" | "legR", color: string, rx = 0.07, ry = 0.08): React.ReactNode => c.detail(ellipse(c.S[k].knee[0], c.S[k].knee[1], rx, ry, 10), color, `kn${k}`, 0.012);
/** A point on the torso: u 0 = its back (left) edge, 1 = its front (right) edge; t = height along the spine. */
const tp = (c: FigureCtx, u: number, t: number): Pt => {
  const [a, b] = c.edge(t);
  return c.S.sp(a + (b - a) * u, t);
};
/** A band right across the torso between two heights, in any view. */
const band = (c: FigureCtx, t0: number, t1: number, grow = 0.012): Pt[] => {
  const n = 4;
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) out.push(c.S.sp(c.edge(lerp(t0, t1, i / n))[1] + grow, lerp(t0, t1, i / n)));
  for (let i = n; i >= 0; i--) out.push(c.S.sp(c.edge(lerp(t0, t1, i / n))[0] - grow, lerp(t0, t1, i / n)));
  return out;
};
/** Side view: shade down the back, a strip of light on the chest. */
const sideShade = (c: FigureCtx, color: string): React.ReactNode[] => [
  c.detail([tp(c, 0, 0.95), tp(c, 0.32, 0.97), tp(c, 0.4, 0.5), tp(c, 0.32, 0.04), tp(c, 0, 0.04), tp(c, 0, 0.5)], shadeOf(color, 0.42), "s-tsh", 0, 1),
  c.detail([tp(c, 0.78, 0.88), tp(c, 0.96, 0.8), tp(c, 0.94, 0.62), tp(c, 0.76, 0.64)], mixHex(color, "#FFFFFF", 0.22), "s-tlit", 0, 1),
];
/** A cape seen in profile: it hangs to the ankles and streams out behind when the character moves (x.wind 0..1). */
const capeSide = (c: FigureCtx, x: X, color: string, dark: string): React.ReactNode[] => {
  const [hx, hy] = c.S.hip;
  const w = Math.max(0, x.wind);
  const sw = x.L.sway * 0.05;
  const a = tp(c, 0.55, 1.0);
  const b0 = tp(c, -0.05, 0.97);
  const tA: Pt = [hx - 0.46 - 1.0 * w + sw, lerp(hy - 1.12, hy + 0.62, w)];
  const tB: Pt = [hx - 0.1 - 0.72 * w + sw, lerp(hy - 1.16, hy + 0.02, w)];
  const m1: Pt = [lerp(b0[0], tA[0], 0.5) - 0.1 - 0.1 * w, lerp(b0[1], tA[1], 0.5) + 0.05 + 0.14 * w];
  const m2: Pt = [lerp(tB[0], hx, 0.55) - 0.02, lerp(tB[1], hy + 0.3, 0.55)];
  const notch: Pt = [lerp(tA[0], tB[0], 0.5) + 0.05, lerp(tA[1], tB[1], 0.5) + 0.08];
  const in1: Pt = [lerp(b0[0], tA[0], 0.6), lerp(b0[1], tA[1], 0.6) - 0.06];
  return [
    c.shape([a, b0, m1, tA, notch, tB, m2, tp(c, 0.2, 0.5)], color, "s-cape", { smoothing: 2 }),
    c.detail([in1, [lerp(in1[0], tA[0], 0.8), lerp(in1[1], tA[1], 0.8) + 0.03], notch, tB, m2, tp(c, 0.1, 0.6)], dark, "s-capesh", 0, 2),
  ];
};
/** The letter S as a line, centred on (cx, cy), half-height s. */
const sLine = (cx: number, cy: number, s: number): Pt[] => ([[0.55, 0.62], [0.2, 0.95], [-0.3, 0.9], [-0.58, 0.5], [-0.3, 0.12], [0.3, -0.12], [0.58, -0.5], [0.3, -0.9], [-0.2, -0.95], [-0.55, -0.62]] as Pt[]).map(([x, y]) => [cx + x * s, cy + y * s] as Pt);
/** Burning eyes (front view): a long flare through each eye once `glow` passes 0.85, growing to 1. */
const eyeFlare = (c: FigureCtx, glow: number, color: string, core: string): React.ReactNode[] => {
  const k = Math.max(0, Math.min(1, (glow - 0.85) / 0.15));
  if (k <= 0) return [];
  return [-1, 1].flatMap((s) => {
    const x = s * 0.083;
    const y = 0.2515;
    // short towards the nose so the two never join into a visor, long towards the temple
    const wi = s * (0.035 + 0.02 * k);
    const wo = s * (0.06 + 0.085 * k);
    const t = 0.012 + 0.014 * k;
    return [
      c.detail(c.H([[x - wi, y], [x, y + t * 1.6], [x + wo, y + 0.012 * k], [x, y - t * 1.6]]), color, `flareA${s}`, 0, 1),
      c.detail(c.H([[x - wi * 0.45, y], [x, y + t * 0.7], [x + wo * 0.5, y + 0.006 * k], [x, y - t * 0.7]]), core, `flareB${s}`, 0, 1),
    ];
  });
};
/** An ellipse turned by `deg`. */
const ell = (cx: number, cy: number, rx: number, ry: number, deg: number, n = 24): Pt[] => {
  const a = (deg * Math.PI) / 180;
  return ellipse(0, 0, rx, ry, n).map(([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)] as Pt);
};
/** Where Cyclops' beam leaves the visor in profile (head space). */
export const VISOR_SIDE: Pt = [0.225, 0.264];
/** Sam's shield seen from the side: half its thickness on screen and its radius. */
export const SHIELD_SIDE = { rx: 0.16, ry: 0.47, ahead: 0.07 };
const shieldSide = (c: FigureCtx): React.ReactNode[] => {
  const A = c.S.armR;
  const fl = Math.hypot(A.ha[0] - A.el[0], A.ha[1] - A.el[1]) || 1;
  const fd: Pt = [(A.ha[0] - A.el[0]) / fl, (A.ha[1] - A.el[1]) / fl];
  const tilt = Math.max(-28, Math.min(28, ((Math.atan2(fd[0], -fd[1]) * 180) / Math.PI - 90) * 0.5));
  const cx = A.ha[0] + SHIELD_SIDE.ahead;
  const cy = A.ha[1];
  const R = SHIELD_SIDE.ry;
  const k = SHIELD_SIDE.rx / R;
  const st = star(0, 0, R * 0.26).map(([x, y]) => [x * k, y] as Pt);
  const a = (tilt * Math.PI) / 180;
  return [
    c.shape(ell(cx - 0.035, cy, R * k, R, tilt), "#7E1226", "shb", { smoothing: 0 }),
    c.shape(ell(cx, cy, R * k, R, tilt), "#C8202A", "sh1", { smoothing: 0 }),
    c.detail(ell(cx, cy, R * k * 0.78, R * 0.78, tilt), "#F0F2F8", "sh2", 0.01),
    c.detail(ell(cx, cy, R * k * 0.56, R * 0.56, tilt), "#C8202A", "sh3", 0.01),
    c.detail(ell(cx, cy, R * k * 0.35, R * 0.35, tilt), "#2F4FA8", "sh4", 0.01),
    c.detail(st.map(([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)] as Pt), "#F0F2F8", "sh5"),
    c.stroke(Array.from({ length: 6 }, (_, i) => ell(cx, cy, R * k * 0.9, R * 0.9, tilt, 24)[3 + i]), 0.022, "shhi", "#FFFFFF"),
  ];
};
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
const torsoShade = (c: FigureCtx, color: string, tint = "#3A0A28"): React.ReactNode => {
  // shade on the right, a strip of light on the left
  const sp = c.S.sp;
  return [
    c.detail([sp(0.1, 0.94), sp(0.27, 0.86), sp(0.2, 0.5), sp(0.16, 0.08), sp(0.08, 0.08), sp(0.12, 0.5)], mixHex(color, tint, 0.42), "tsh", 0, 1),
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
/** The suit's collar, drawn after the head so it closes round the neck instead of leaving a bare block of skin. */
const ffCollar = (c: FigureCtx, top = 1.07): React.ReactNode[] => {
  const sp = c.S.sp;
  const dip = top - 0.035;
  return [
    // the suit up to the collar: the neck is drawn after the body, so cover what hangs below the collar line
    c.detail([sp(-0.15, 1.0), sp(0.15, 1.0), sp(0.135, 0.9), sp(0.06, 0.845), sp(-0.06, 0.845), sp(-0.135, 0.9)], "#4A8AD8", "ff-yoke", 0, 1),
    c.detail([sp(0.02, 0.99), sp(0.15, 1.0), sp(0.135, 0.9), sp(0.07, 0.855)], "#3A72BE", "ff-yokesh", 0, 1),
    c.detail([sp(-0.15, 0.985), sp(-0.118, top), sp(-0.06, dip + 0.008), sp(0, dip), sp(0.06, dip + 0.008), sp(0.118, top), sp(0.15, 0.985), sp(0.08, 0.955), sp(0, 0.945), sp(-0.08, 0.955)], "#F4F4FA", "ff-collar", 0.012, 1),
    c.detail([sp(0.03, dip + 0.002), sp(0.118, top - 0.006), sp(0.146, 0.988), sp(0.08, 0.962), sp(0.05, 0.99)], "#C8D2E6", "ff-collarsh", 0, 1),
  ];
};
/** The Fantastic Four suit front: white collar and the 4 in a white disc. */
const four = (c: FigureCtx): React.ReactNode[] => {
  const sp = c.S.sp;
  const e = sp(0, 0.72);
  return [
    torsoShade(c, "#4A8AD8"),
    // a little more form: chest and stomach shading, light down the limbs, a seam down each side
    ...physique(c, "#3A72BE", "#1A2A5A").slice(0, 2),
    ...limbLight(c, "#3A76C0", "#1E3A6A", "#4A8AD8", "#4A8AD8"),
    ...[-1, 1].map((sd) => c.stroke([fp(c, sd * 0.86, 0.94), fp(c, sd * 0.8, 0.55), fp(c, sd * 0.84, 0.18)], 0.007, `ff-seam${sd}`, "#2E5EA6")),
    c.detail([sp(-0.1, 1.04), sp(0.1, 1.04), sp(0.07, 0.95), sp(-0.07, 0.95)], "#F4F4FA", "collar", 0.012, 1),
    c.detail(ellipse(e[0] + 0.012, e[1] - 0.014, 0.1, 0.1, 18), "#2A4E92", "disc-sh", 0),
    c.detail(ellipse(e[0], e[1], 0.1, 0.1, 18), "#F4F4FA", "disc", 0.014),
    c.detail([[e[0] + 0.02, e[1] - 0.09], [e[0] + 0.088, e[1] - 0.044], [e[0] + 0.096, e[1] + 0.02], [e[0] + 0.06, e[1] - 0.03]], "#C8D2E6", "disc-shade", 0, 2),
    c.stroke([[e[0] + 0.02, e[1] - 0.06], [e[0] + 0.02, e[1] + 0.06], [e[0] - 0.045, e[1] - 0.015], [e[0] + 0.05, e[1] - 0.015]], 0.022, "4", "#2A5AB0"),
    ...belt(c, "#1E3A6A"),
    ...boots(c, "#1E3A6A", "#F4F4FA"),
    ...cuffs(c, "#F4F4FA"),
  ];
};
const FOUR: Look = { kind: "civ", torso: "#4A8AD8", arm: "#4A8AD8", fore: "#4A8AD8", hand: "#1E3A6A", leg: "#3A76C0", shin: "#1E3A6A", foot: "#1E3A6A", skin: SKIN, hair: "#2A1A14", hairStyle: "short", build: 0.86 };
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

/** Stormbreaker as flat shapes: `grip` is where the hand holds the haft, `u` points up the haft. The blade leads a clockwise swing. */
/** Stormbreaker measures: grip to the middle of the head, and head middle to the middle of the cutting edge. */
export const AXE_HEAD = 0.62;
export const AXE_EDGE = 0.48;
type AxePart = { pts: Pt[]; fill: string; ink: number; key: string; smoothing?: number };
const axeParts = (grip: Pt, u: Pt, glow = 0, seed = 0): AxePart[] => {
  const n: Pt = [u[1], -u[0]];
  const hc: Pt = [grip[0] + u[0] * AXE_HEAD, grip[1] + u[1] * AXE_HEAD];
  const q = (a: number, b: number): Pt => [hc[0] + u[0] * a + n[0] * b, hc[1] + u[1] * a + n[1] * b];
  const g = (a: number, b: number): Pt => [grip[0] + u[0] * a + n[0] * b, grip[1] + u[1] * a + n[1] * b];
  const out: AxePart[] = [
    // the haft: twisted wood, thicker at the head, a knot at the butt
    { pts: [g(-0.42, -0.03), g(-0.42, 0.03), g(0.78, 0.04), g(0.84, 0.0), g(0.78, -0.04)], fill: "#7A5232", ink: 1, key: "ax-h" },
    { pts: [g(-0.42, 0.0), g(-0.42, 0.03), g(0.78, 0.04), g(0.78, 0.005)], fill: "#553620", ink: 0, key: "ax-hs" },
    ...[-0.28, -0.1, 0.12, 0.3].map((a, i) => ({ pts: [g(a, -0.032), g(a + 0.03, -0.032), g(a + 0.09, 0.034), g(a + 0.06, 0.034)], fill: "#3A2414", ink: 0, key: `ax-w${i}` })),
    { pts: [g(-0.48, -0.045), g(-0.48, 0.045), g(-0.39, 0.04), g(-0.39, -0.04)], fill: "#553620", ink: 1, key: "ax-butt", smoothing: 1 },
    // the hammer side
    { pts: [q(-0.15, -0.34), q(0.15, -0.34), q(0.17, -0.06), q(-0.17, -0.06)], fill: "#8D94AE", ink: 1, key: "ax-ham", smoothing: 1 },
    { pts: [q(-0.15, -0.34), q(0.15, -0.34), q(0.15, -0.27), q(-0.15, -0.27)], fill: "#C9D0E0", ink: 0, key: "ax-hamf" },
    { pts: [q(-0.16, -0.2), q(-0.06, -0.2), q(-0.06, -0.07), q(-0.16, -0.07)], fill: "#5A6284", ink: 0, key: "ax-hams" },
    // the blade: narrow at the socket, a wide curved edge
    { pts: [q(-0.1, 0.04), q(-0.2, 0.2), q(-0.33, 0.36), q(-0.22, 0.46), q(0, 0.51), q(0.22, 0.46), q(0.33, 0.36), q(0.2, 0.2), q(0.1, 0.04)], fill: "#B8C0D4", ink: 1, key: "ax-bl", smoothing: 1 },
    { pts: [q(-0.33, 0.36), q(-0.22, 0.46), q(0, 0.51), q(0.22, 0.46), q(0.33, 0.36), q(0.2, 0.39), q(0, 0.43), q(-0.2, 0.39)], fill: "#F4F6FF", ink: 0, key: "ax-edge", smoothing: 1 },
    { pts: [q(-0.1, 0.04), q(-0.2, 0.2), q(-0.3, 0.33), q(-0.12, 0.3), q(-0.04, 0.06)], fill: "#7E88A8", ink: 0, key: "ax-bls", smoothing: 1 },
    // the socket, with a rune line
    { pts: [q(-0.13, -0.08), q(0.13, -0.08), q(0.12, 0.07), q(-0.12, 0.07)], fill: "#5A6284", ink: 1, key: "ax-sock", smoothing: 1 },
    { pts: [q(-0.07, -0.02), q(0.07, -0.02), q(0.07, 0.015), q(-0.07, 0.015)], fill: glow > 0.4 ? "#FFF2A0" : "#C9D0E0", ink: 0, key: "ax-rune" },
  ];
  if (glow > 0.4) {
    // lightning crawling over the blade
    for (let i = 0; i < 3; i++) {
      const r = (k: number) => ((Math.sin((seed + 1) * 12.9898 * (i + 1) + k * 78.233) * 43758.5453) % 1 + 1) % 1;
      const a0 = -0.3 + r(1) * 0.6;
      const pts: Pt[] = [q(a0, 0.5 + r(2) * 0.1), q(a0 + (r(3) - 0.5) * 0.3, 0.3 + r(4) * 0.1), q(a0 + (r(5) - 0.5) * 0.35, 0.12), q(a0 + (r(6) - 0.5) * 0.4, -0.1 - r(7) * 0.2)];
      const w = 0.016 * glow;
      out.push({ pts: [...pts.map(([x, y]) => [x - w, y + w] as Pt), ...pts.map(([x, y]) => [x + w, y - w] as Pt).reverse()], fill: "#FFF6C0", ink: 0, key: `ax-z${i}` });
    }
  }
  return out;
};
const axe = (c: FigureCtx, base: Pt, to: Pt, glow: number, seed: number): React.ReactNode[] => {
  const dx = to[0] - base[0];
  const dy = to[1] - base[1];
  const l = Math.hypot(dx, dy) || 1e-4;
  return axeParts(base, [dx / l, dy / l], glow, seed).map((a) => (a.ink ? c.shape(a.pts, a.fill, a.key, { smoothing: a.smoothing ?? 0 }) : c.detail(a.pts, a.fill, a.key, 0, a.smoothing ?? 0)));
};

// ---- the cast ---------------------------------------------------------------------------------------------
const IRON = "#9AA2BC";
const IRON_D = "#5A6284";
const PLUM = "#6A2E7E";
const PLUM_D = "#3E1A52";
const PLUM_L = "#9A5AB0";

// ---- the leads' suits: drawn muscle, light and shadow shapes, real emblems -----------------------------------
/** A point on the chest, front view: u -1..1 across the torso at that height, t along the spine. */
const fp = (c: FigureCtx, u: number, t: number): Pt => c.S.sp(u * c.edge(t)[1], t);
const ln = (c: FigureCtx, pts: Pt[], w: number, key: string, color = INKC) => c.detail(brush(pts, w), color, key);
/** A tight suit's body, front view: a shadow under each pec, the stomach in line, light on the lit (left) side. */
const physique = (c: FigureCtx, color: string, tint = "#3A0A28"): React.ReactNode[] => {
  const d = mixHex(color, tint, 0.52);
  const l = mixHex(color, "#FFFFFF", 0.26);
  const out: React.ReactNode[] = [
    c.detail([fp(c, -0.86, 0.88), fp(c, -0.42, 0.93), fp(c, -0.2, 0.83), fp(c, -0.5, 0.73), fp(c, -0.86, 0.77)], l, "ph-lit1", 0, 2),
    c.detail([fp(c, -0.9, 0.56), fp(c, -0.7, 0.57), fp(c, -0.66, 0.27), fp(c, -0.86, 0.26)], l, "ph-lit2", 0, 2),
    ln(c, [fp(c, 0, 0.9), fp(c, 0, 0.66)], 0.008, "ph-stern", d),
    ln(c, [fp(c, 0, 0.6), fp(c, 0, 0.2)], 0.009, "ph-abm", d),
  ];
  for (const s of [-1, 1]) {
    out.push(c.detail([fp(c, s * 0.95, 0.75), fp(c, s * 0.62, 0.637), fp(c, s * 0.22, 0.617), fp(c, s * 0.03, 0.662), fp(c, s * 0.03, 0.632), fp(c, s * 0.22, 0.582), fp(c, s * 0.62, 0.598)], d, `ph-pec${s}`, 0, 1));
    out.push(ln(c, [fp(c, s * 0.6, 0.57), fp(c, s * 0.57, 0.4), fp(c, s * 0.5, 0.22)], 0.008, `ph-abo${s}`, d));
    out.push(ln(c, [fp(c, s * 0.9, 0.56), fp(c, s * 0.68, 0.52)], 0.007, `ph-ser1${s}`, d));
    out.push(ln(c, [fp(c, s * 0.86, 0.47), fp(c, s * 0.67, 0.44)], 0.007, `ph-ser2${s}`, d));
    for (const [i, t] of [0.5, 0.4, 0.3].entries()) out.push(ln(c, [fp(c, s * 0.52, t + 0.014), fp(c, s * 0.26, t), fp(c, s * 0.02, t + 0.008)], 0.007, `ph-ab${i}${s}`, d));
  }
  return out;
};
/** A streak of light down one limb segment (front view: on its left side). */
const streak = (c: FigureCtx, a: Pt, b: Pt, t0: number, t1: number, off: number, w: number, color: string, key: string): React.ReactNode => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  let n: Pt = [-dy / L, dx / L];
  if (n[0] > 0) n = [-n[0], -n[1]];
  const at = (t: number): Pt => [a[0] + dx * t + n[0] * off, a[1] + dy * t + n[1] * off];
  return ln(c, [at(t0), at((t0 + t1) / 2), at(t1)], w, key, color);
};
/** Light on the thighs and shins, and on the lit arm. Front view only. */
const limbLight = (c: FigureCtx, leg: string, shin: string, arm: string, fore: string): React.ReactNode[] => {
  if (isSide(c)) return [];
  const li = (col: string) => mixHex(col, "#FFFFFF", 0.3);
  const out: React.ReactNode[] = [];
  for (const k of ["legL", "legR"] as const) {
    out.push(streak(c, c.S[k].hip, c.S[k].knee, 0.22, 0.8, 0.075, 0.03, li(leg), `ll-th${k}`));
    out.push(streak(c, c.S[k].knee, c.S[k].ankle, 0.3, 0.86, 0.04, 0.022, li(shin), `ll-sh${k}`));
  }
  out.push(streak(c, c.S.armL.sh, c.S.armL.el, 0.1, 0.8, 0.05, 0.024, li(arm), "ll-up"));
  out.push(streak(c, c.S.armL.el, c.S.armL.ha, 0.12, 0.8, 0.032, 0.018, li(fore), "ll-fo"));
  return out;
};
/** The top of a boot at the knee: cut in a V at the front, the leg's colour showing in the cut. */
const bootTop = (c: FigureCtx, k: "legL" | "legR", leg: string): React.ReactNode[] => {
  const G = c.S[k];
  const L = Math.hypot(G.ankle[0] - G.knee[0], G.ankle[1] - G.knee[1]) || 1;
  const d: Pt = [(G.ankle[0] - G.knee[0]) / L, (G.ankle[1] - G.knee[1]) / L];
  const q = (a: number, b: number): Pt => [G.knee[0] + d[0] * a - d[1] * b, G.knee[1] + d[1] * a + d[0] * b];
  return [c.detail([q(-0.16, -0.085), q(-0.16, 0.085), q(-0.05, 0.095), q(0.0, 0.094), q(0.085, 0), q(0.0, -0.094), q(-0.05, -0.095)], leg, `bt${k}`, 0, 0), ln(c, [q(0.0, -0.094), q(0.085, 0), q(0.0, 0.094)], 0.011, `btl${k}`)];
};
/** A flared cuff round a limb: the top of a boot or a gauntlet. */
const flare = (c: FigureCtx, a: Pt, b: Pt, t0: number, t1: number, r0: number, r1: number, color: string, key: string): React.ReactNode => {
  const at = (t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return c.detail(seg(at(t0), at(t1), r0, r1), color, key, 0.012, 1);
};
/** A streak down the far (right) edge of a limb segment: the cool rim light, or a deep tone just inside it. */
const edgeStreak = (c: FigureCtx, a: Pt, b: Pt, t0: number, t1: number, off: number, w: number, color: string, key: string): React.ReactNode => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  let n: Pt = [-dy / L, dx / L];
  if (n[0] < 0) n = [-n[0], -n[1]];
  const at = (t: number): Pt => [a[0] + dx * t + n[0] * off, a[1] + dy * t + n[1] * off];
  return ln(c, [at(t0), at((t0 + t1) / 2), at(t1)], w, key, color);
};
/**
 * The richer look for a tight suit, front and three-quarter (the owner, December 24, 2026: "more details more depth more
 * color ... that they seem 3D shading and toon shading and lighting"). On top of `physique` and `limbLight`: a deep tone
 * inside every shadow, a cool rim light down the far edge of the trunk and each limb, hard lights on the lit shoulder,
 * chest, knees and boots, the shadows one form throws on the next (the head on the chest, the belt on the hips), and
 * the seams of the suit. `leg`, `shin`, `arm`, `fore` are the colours of those parts.
 */
const depthPass = (c: FigureCtx, torso: string, leg: string, shin: string, arm: string, fore: string, tint = "#5A1438"): React.ReactNode[] => {
  if (isSide(c)) return [];
  const S = c.S;
  const deep = (col: string) => mixHex(col, tint, 0.62);
  const rim = (col: string) => mixHex(col, "#CFE8FF", 0.6);
  const hot = (col: string) => mixHex(col, "#FFFFFF", 0.62);
  const out: React.ReactNode[] = [
    // trunk: the deep tone hugging the far side, the rim light on its very edge, the lit shoulder and chest
    c.detail([fp(c, 0.97, 0.86), fp(c, 0.985, 0.74), fp(c, 0.97, 0.54), fp(c, 0.96, 0.3), fp(c, 0.97, 0.22), fp(c, 0.78, 0.22), fp(c, 0.74, 0.32), fp(c, 0.8, 0.54), fp(c, 0.84, 0.74)], deep(torso), "dp-core", 0, 2),
    ln(c, [fp(c, 0.94, 0.84), fp(c, 0.955, 0.72), fp(c, 0.93, 0.54), fp(c, 0.9, 0.34)], 0.012, "dp-rim", rim(torso)),
    // (no round lights on the chest: on a man they read as breasts) one lit strip down the near side, one along the shoulder
    c.detail(brush([fp(c, -0.9, 0.8), fp(c, -0.84, 0.62), fp(c, -0.76, 0.44), fp(c, -0.78, 0.28)], (t) => 0.004 + 0.016 * Math.sin(Math.PI * t)), hot(torso), "dp-hot1"),
    c.detail(brush([fp(c, -0.8, 0.93), fp(c, -0.56, 0.955), fp(c, -0.36, 0.95)], (t) => 0.003 + 0.011 * Math.sin(Math.PI * t)), hot(torso), "dp-hot2"),
    // the head's shadow on the top of the chest, the pit of each arm, the shadow under the ribs
    c.detail([fp(c, -0.3, 1.0), fp(c, 0.5, 1.0), fp(c, 0.62, 0.93), fp(c, 0.2, 0.9), fp(c, -0.16, 0.93)], mixHex(torso, tint, 0.4), "dp-neck", 0, 2),
    c.detail([fp(c, -0.99, 0.8), fp(c, -0.86, 0.79), fp(c, -0.86, 0.62), fp(c, -0.97, 0.6)], mixHex(torso, tint, 0.36), "dp-pitL", 0, 2),
    ln(c, [fp(c, -0.66, 0.26), fp(c, -0.4, 0.235), fp(c, 0, 0.225), fp(c, 0.4, 0.235), fp(c, 0.66, 0.26)], 0.012, "dp-hipsh", mixHex(torso, tint, 0.5)),
    // seams: down the sides of the trunk and round the collar
    ln(c, [fp(c, -0.8, 0.62), fp(c, -0.72, 0.42), fp(c, -0.76, 0.24)], 0.005, "dp-seamL", mixHex(torso, tint, 0.4)),
    ln(c, [fp(c, -0.34, 1.02), fp(c, 0, 0.975), fp(c, 0.34, 1.02)], 0.008, "dp-collar", mixHex(torso, tint, 0.55)),
  ];
  for (const k of ["legL", "legR"] as const) {
    const G = S[k];
    out.push(edgeStreak(c, G.hip, G.knee, 0.16, 0.9, 0.062, 0.03, deep(leg), `dp-thd${k}`));
    out.push(edgeStreak(c, G.hip, G.knee, 0.2, 0.86, 0.084, 0.011, rim(leg), `dp-thr${k}`));
    out.push(edgeStreak(c, G.knee, G.ankle, 0.22, 0.9, 0.046, 0.011, rim(shin), `dp-shr${k}`));
    // the knee: a light on the cap and the fold under it
    out.push(ln(c, [[G.knee[0] - 0.05, G.knee[1] - 0.04], [G.knee[0], G.knee[1] - 0.058], [G.knee[0] + 0.05, G.knee[1] - 0.04]], 0.006, `dp-kneef${k}`, mixHex(leg, tint, 0.5)));
    // the long muscle of the thigh
    out.push(ln(c, [[lerp(G.hip[0], G.knee[0], 0.2) + 0.01, lerp(G.hip[1], G.knee[1], 0.2)], [lerp(G.hip[0], G.knee[0], 0.55) + 0.024, lerp(G.hip[1], G.knee[1], 0.55)], [lerp(G.hip[0], G.knee[0], 0.84) + 0.008, lerp(G.hip[1], G.knee[1], 0.84)]], 0.006, `dp-thm${k}`, mixHex(leg, tint, 0.4)));
  }
  for (const k of ["armL", "armR"] as const) {
    const A = S[k];
    out.push(edgeStreak(c, A.sh, A.el, 0.12, 0.88, 0.05, 0.022, deep(arm), `dp-upd${k}`));
    out.push(edgeStreak(c, A.sh, A.el, 0.16, 0.84, 0.066, 0.009, rim(arm), `dp-upr${k}`));
    out.push(edgeStreak(c, A.el, A.ha, 0.1, 0.8, 0.04, 0.008, rim(fore), `dp-for${k}`));
    // the shoulder cap's light, the line between shoulder and upper arm, the fold of the elbow
    out.push(ln(c, [[lerp(A.sh[0], A.el[0], 0.3) - 0.06, lerp(A.sh[1], A.el[1], 0.3)], [lerp(A.sh[0], A.el[0], 0.36), lerp(A.sh[1], A.el[1], 0.36) - 0.012], [lerp(A.sh[0], A.el[0], 0.3) + 0.06, lerp(A.sh[1], A.el[1], 0.3)]], 0.006, `dp-delt${k}`, mixHex(arm, tint, 0.45)));
    out.push(ln(c, [[A.el[0] - 0.04, A.el[1] + 0.006], [A.el[0], A.el[1] - 0.006], [A.el[0] + 0.04, A.el[1] + 0.006]], 0.005, `dp-elb${k}`, mixHex(arm, tint, 0.45)));
  }
  return out;
};
/** A cape with weight (the richer look): the lining shows inside, folds run from the shoulders to the hem, the hem rolls, the near edge takes the light. */
const capeRich = (c: FigureCtx, x: X, color: string, wide: number, inner: string): React.ReactNode[] => {
  const sp = c.S.sp;
  const bk = -0.26 * Math.sin((c.S.turn * Math.PI) / 180); // as in capeFlow
  const sw = x.L.sway * 0.035 + bk;
  const t = x.f * 0.17;
  const wv = (ph: number, a = 1) => Math.sin(t + ph) * 0.03 * a * (1 + 2 * x.wind);
  const w = wide * (1 + 0.1 * x.wind);
  const P = (px: number, py: number): Pt => [px, py];
  const deep = mixHex(inner, "#0A0820", 0.45);
  const out = capeFlow(c, x, color, wide, inner);
  for (const s of [-1, 1]) {
    // two folds a side, from the shoulder down to the hem, and the deep channel between them
    out.push(ln(c, [sp(s * 0.31, 0.86), P(s * 0.5 * w + sw + wv(s > 0 ? 0 : 7.4), 0.62), P(s * 0.55 * w + sw * 1.5 + wv(s > 0 ? 0.9 : 6.6, 1.6), 0.14)], 0.012, `cr-f1${s}`, s > 0 ? deep : shadeOf(color, 0.45)));
    out.push(ln(c, [sp(s * 0.33, 0.7), P(s * 0.44 + sw + wv(5 + s), 0.46), P(s * 0.4 + sw + wv(6 + s, 1.2), 0.1)], 0.01, `cr-f2${s}`, s > 0 ? deep : shadeOf(color, 0.45)));
    out.push(c.detail([P(s * 0.34 + sw, 0.42), P(s * 0.4 + sw + wv(5 + s), 0.3), P(s * 0.37 + sw + wv(6 + s, 1.2), 0.07), P(s * 0.3 + sw, 0.09)], deep, `cr-ch${s}`, 0, 2));
  }
  // the rolled hem and the light on the near edge
  out.push(ln(c, [P(-0.56 * w + sw * 1.5 + wv(6.6, 1.6), 0.13), P(-0.4 + sw + wv(5.6), 0.075), P(-0.2 + sw, 0.11), P(bk, 0.07), P(0.2 + sw, 0.11), P(0.4 + sw + wv(1.6), 0.075), P(0.56 * w + sw * 1.5 + wv(0.9, 1.6), 0.13)], 0.012, "cr-hem", mixHex(color, "#FFFFFF", 0.22)));
  return out;
};
/** The cape coming over both shoulders into the collar (front view). */
const capeYoke = (c: FigureCtx, color: string, dark: string): React.ReactNode[] => {
  const sp = c.S.sp;
  const b = c.edge(0.9)[1] / 0.3;
  return [-1, 1].flatMap((s) => [
    c.detail([sp(s * 0.085 * b, 1.058), sp(s * 0.205 * b, 0.99), sp(s * 0.3 * b, 0.915), sp(s * 0.275 * b, 0.885), sp(s * 0.16 * b, 0.945), sp(s * 0.08 * b, 1.0)], s > 0 ? dark : color, `yoke${s}`, 0.012, 1),
    
  ]);
};
/** The S of the House of El as a brush path, in a box -1..1 (the shield's own space: flat top at y 1, point at y -1). */
const S_PATH: Pt[] = [[0.5, 0.36], [0.57, 0.6], [0.32, 0.77], [-0.2, 0.78], [-0.58, 0.61], [-0.63, 0.33], [-0.32, 0.11], [0.14, -0.02], [0.31, -0.2], [0.21, -0.42], [0.02, -0.56], [-0.17, -0.48], [-0.27, -0.3]];
const sWide = (t: number) => (0.2 + 0.13 * Math.sin(Math.PI * Math.min(1, t * 1.08)) ** 1.4) * (t > 0.78 ? lerp(1, 0.3, (t - 0.78) / 0.22) : 1);
const SHIELD_OUT: Pt[] = [[-0.64, 1], [0.64, 1], [1, 0.56], [0, -1], [-1, 0.56]];
const SHIELD_IN: Pt[] = [[-0.55, 0.85], [0.55, 0.85], [0.8, 0.54], [0, -0.76], [-0.8, 0.54]];
/** Superman's shield: red border, yellow field, the red S. `at` places a shield-space point on the chest. */
const shield = (c: FigureCtx, at: (p: Pt) => Pt, red: string, yellow: string, key: string, flip = 1): React.ReactNode[] => [
  c.detail(SHIELD_OUT.map(at), red, `${key}A`, 0.014),
  c.detail(SHIELD_IN.map(at), yellow, `${key}B`),
  c.detail((flip < 0 ? mirX(brush(S_PATH, sWide, 2)) : brush(S_PATH, sWide, 2)).map(at), red, `${key}S`),
  c.detail((flip < 0 ? mirX([[0.39, 0.4], [0.66, 0.46], [0.6, 0.22]]) : ([[0.39, 0.4], [0.66, 0.46], [0.6, 0.22]] as Pt[])).map(at), red, `${key}T`),
];
/** Profile: the suit's collar and the slope from the neck to the shoulders, over the bottom of the neck. `cape` lays a cape over the back of it. */
const trapSide = (c: FigureCtx, suit: string, cape?: string): React.ReactNode[] => {
  const nb = -HEAD_FIT.headLift - 0.03;
  const [bk, fr, md, m2] = c.H([[-0.172, 0.03], [0.045, nb + 0.045], [-0.06, nb + 0.09], [-0.11, nb + 0.11]]);
  return [
    c.shape([bk, fr, tp(c, 1.0, 0.97), tp(c, 0.5, 0.88), tp(c, -0.04, 0.93)], suit, "trap", { smoothing: 1 }),
    c.detail([bk, m2, tp(c, 0.22, 0.9), tp(c, -0.05, 0.88)], cape ?? shadeOf(suit, 0.42), "trapb", 0, 1),
    ln(c, [bk, md, fr], 0.012, "trapl"),
  ];
};

/** The two leads: a smaller head on a neck that shows, drawn whole by faceHero.tsx. */
const HEAD_FIT = { headScale: 0.82, headLift: 0.1, ownHead: true } as const;
const PURPLE_FACE: HeroFace = { skin: "#9C6CD2", iris: "#F2B8FF", brow: "#24103A", hair: "super", hairColor: "#24103A", hairLite: "#5A3A8A", hairDark: "#140820", jaw: 0.4, curl: false };
const WONDER_FACE: HeroFace = { skin: "#E8B48A", iris: "#3A2A1A", brow: "#17121A", hair: "super", hairColor: "#17121A", hairLite: "#4A4258", hairDark: "#0A080E", jaw: 0.8, curl: false, shades: "#101018" };
const NAMOR_FACE: HeroFace = { skin: "#E2B488", iris: "#2A8A6A", brow: "#0E0C14", hair: "super", hairColor: "#0E0C14", hairLite: "#3A3A5A", hairDark: "#060508", jaw: 0.9, curl: false, pointEars: true };
const SHANG_FACE: HeroFace = { skin: "#E6B48C", iris: "#2A1A12", brow: "#0C0A10", hair: "spike", hairColor: "#0E0C12", hairLite: "#3A3A4E", hairDark: "#050408", jaw: 0.75, curl: false };
const SUPER_FACE: HeroFace = { skin: "#F0BE96", iris: "#3A7AD8", brow: "#16121E", hair: "super", hairColor: "#17142A", hairLite: "#3D4FA6", hairDark: "#0C0A16", jaw: 1, cleft: true };
// Avengers: Doomsday trailer looks
const STEVE_FACE: HeroFace = { skin: "#F0BE96", iris: "#3A7AD8", brow: "#7A5A30", hair: "slick", hairColor: "#8C6A3A", hairLite: "#C8A66A", hairDark: "#5E4424", locks: 0.42, beard: "#B08C66", jaw: 1 };
const LOKI_FACE: HeroFace = { skin: "#F0CFB8", iris: "#3A8A72", brow: "#141018", hair: "slick", hairColor: "#18141E", hairLite: "#4E4E6A", hairDark: "#08060C", jaw: 0.35, curl: false };
const MAG_FACE: HeroFace = { skin: "#EAC2A6", iris: "#6A8AB8", brow: "#E4E4EC", hair: "none", hairColor: "#E8E8F0", hairLite: "#FFFFFF", hairDark: "#A8A8B8", jaw: 0.4, age: 1 };
const SON_FACE: HeroFace = { skin: "#F0C4A0", iris: "#4A7AB8", brow: "#5A3A20", hair: "super", hairColor: "#6A4A28", hairLite: "#A07E52", hairDark: "#3A2814", jaw: 0.2, curl: false };
const XAV_FACE: HeroFace = { skin: "#EDC6AA", iris: "#5A7AA8", brow: "#C8C4CC", hair: "none", hairColor: "#EDC6AA", hairLite: "#FFFFFF", jaw: 0.5, age: 1 };
const SENTRY_FACE: HeroFace = { skin: "#F0C09A", iris: "#4A9AE8", brow: "#B08A2E", hair: "mane", hairColor: "#F7DF7E", hairLite: "#FFF6CC", hairDark: "#CFA23C", jaw: 0.5 };
/** A lead's face for this frame: mood, blink, eye darts; the eyes burn once glow passes 0.85. */
const heroFace = (f: HeroFace, x: X, burn: string, core: string): HeroFace => ({ ...f, mood: x.mood, expr: x.expr, talk: x.talk, f: x.f, sway: x.L.sway, blink: x.L.blink, gaze: x.L.gaze, browLift: x.L.browLift, swing: x.wind, lift: HEAD_FIT.headLift, ...(x.glow > 0.8 ? { iris: core, sclera: burn } : {}) });
/** How hard the eyes burn for a glow value: nothing below 0.7, full at 1. */
const burnK = (glow: number) => Math.max(0, Math.min(1, (glow - 0.7) / 0.3));
/** A cape seen from the front that lives: the hem rolls, the edges breathe, the wind opens it. */
const capeFlow = (c: FigureCtx, x: X, color: string, wide: number, inner: string): React.ReactNode[] => {
  const sp = c.S.sp;
  const bk = -0.26 * Math.sin((c.S.turn * Math.PI) / 180); // turned, the cape hangs behind him: toward -x
  const sw = x.L.sway * 0.035 + bk;
  const t = x.f * 0.17;
  const wv = (ph: number, a = 1) => Math.sin(t + ph) * 0.03 * a * (1 + 2 * x.wind);
  const w = wide * (1 + 0.1 * x.wind);
  const dark = shadeOf(color);
  return [
    c.shape([sp(-0.34, 0.98), sp(0.34, 0.98), [0.6 * w + sw + wv(0), 0.5], [0.68 * w + sw * 1.5 + wv(0.9, 1.6), 0.07 + wv(2, 0.6)], [0.48 + sw + wv(1.6), 0.0 + wv(2.6, 0.8)], [0.26 + sw, 0.05 + wv(3.3, 0.8)], [bk, 0.0 + wv(4.1, 0.8)], [-0.26 + sw, 0.05 + wv(4.9, 0.8)], [-0.48 + sw + wv(5.6), 0.0 + wv(5.9, 0.8)], [-0.68 * w + sw * 1.5 + wv(6.6, 1.6), 0.07 + wv(7, 0.6)], [-0.6 * w + sw + wv(7.4), 0.5]], color, "cape", { smoothing: 2 }),
    c.detail([sp(0.2, 0.9), [0.58 * w + sw + wv(0), 0.5], [0.66 * w + sw * 1.5 + wv(0.9, 1.6), 0.09 + wv(2, 0.6)], [0.4 + sw + wv(1.6), 0.04], [0.42 + bk, 0.5]], dark, "capesh", 0, 2),
    c.detail([sp(-0.26, 0.3), sp(0.26, 0.3), [0.4 + sw, 0.3], [0.34 + sw, 0.045], [bk, 0.1], [-0.34 + sw, 0.045], [-0.4 + sw, 0.3]], inner, "capein", 0, 2),
    ln(c, [sp(-0.3, 0.9), [-0.5 * w + sw + wv(7.4), 0.5], [-0.56 * w + sw * 1.5 + wv(6.6, 1.6), 0.12]], 0.012, "capef1", dark),
    ln(c, [sp(-0.33, 0.8), [-0.42 + sw + wv(5.2), 0.42], [-0.4 + sw + wv(5.6, 1.2), 0.1]], 0.009, "capef2", dark),
    c.detail(brush([sp(-0.335, 0.95), [-0.575 * w + sw + wv(7.4), 0.5], [-0.62 * w + sw * 1.5 + wv(6.6, 1.6), 0.16]], 0.02), mixHex(color, "#FFFFFF", 0.3), "capehi"),
  ];
};
/** The cape in profile, alive: a wave runs down it to the tips, harder in the wind. */
const capeSideFlow = (c: FigureCtx, x: X, color: string, dark: string): React.ReactNode[] => {
  const [hx, hy] = c.S.hip;
  const w = Math.max(0, x.wind);
  const sw = x.L.sway * 0.05;
  const t = x.f * 0.26;
  const wv = (ph: number, a = 1) => Math.sin(t + ph) * 0.05 * a * (0.5 + 1.6 * w);
  const a = tp(c, 0.55, 1.0);
  const b0 = tp(c, -0.05, 0.97);
  const tA: Pt = [hx - 0.46 - 1.0 * w + sw + wv(2.6, 1.2), lerp(hy - 1.12, hy + 0.62, w) + wv(3.4, 1.3)];
  const tB: Pt = [hx - 0.1 - 0.72 * w + sw + wv(3.6, 1.1), lerp(hy - 1.16, hy + 0.02, w) + wv(4.4, 1.1)];
  const m1: Pt = [lerp(b0[0], tA[0], 0.5) - 0.1 - 0.1 * w + wv(1.2), lerp(b0[1], tA[1], 0.5) + 0.05 + 0.14 * w + wv(1.9, 0.8)];
  const m2: Pt = [lerp(tB[0], hx, 0.55) - 0.02 + wv(2.2, 0.6), lerp(tB[1], hy + 0.3, 0.55)];
  const notch: Pt = [lerp(tA[0], tB[0], 0.5) + 0.05 + wv(4, 0.8), lerp(tA[1], tB[1], 0.5) + 0.08];
  const in1: Pt = [lerp(b0[0], tA[0], 0.6), lerp(b0[1], tA[1], 0.6) - 0.06];
  return [
    c.shape([a, b0, m1, tA, notch, tB, m2, tp(c, 0.2, 0.5)], color, "s-cape", { smoothing: 2 }),
    c.detail([in1, [lerp(in1[0], tA[0], 0.8), lerp(in1[1], tA[1], 0.8) + 0.03], notch, tB, m2, tp(c, 0.1, 0.6)], dark, "s-capesh", 0, 2),
    ln(c, [b0, [lerp(b0[0], m1[0], 0.6) + 0.05, lerp(b0[1], m1[1], 0.6) - 0.04], [lerp(m1[0], tA[0], 0.7) + 0.06, lerp(m1[1], tA[1], 0.7)]], 0.011, "s-capef", dark),
    c.detail(brush([b0, m1, tA], 0.022), mixHex(color, "#FFFFFF", 0.3), "s-capehi"),
  ];
};

// ---- Batman -------------------------------------------------------------------------------------------------
const BAT_GREY = "#8F99AC";
const BAT_DARK = "#2C3352";
/** Batman's shadows go cold and dark (navy), not the cast's warm plum. */
const BAT_SHADE = "#10142C";
const BAT_YEL = "#E9B92E";
const BAT_FACE: HeroFace = { skin: "#E9B48E", iris: "#3A5A8A", brow: "#14101A", hair: "none", hairColor: "#14101A", hairLite: "#3A3A4E", jaw: 1, curl: false };
/** The bat across his chest, right half in a box about -1..1 wide: ears, the head between them, wings with a scalloped trailing edge, the tail point. */
const BAT_HALF: Pt[] = [[0, 0.17], [0.045, 0.25], [0.062, 0.38], [0.09, 0.19], [0.34, 0.25], [0.68, 0.33], [1.0, 0.43], [0.93, 0.2], [0.84, 0.0], [0.73, 0.08], [0.6, -0.1], [0.48, -0.01], [0.34, -0.18], [0.22, -0.09], [0, -0.42]];
export const BAT_SIGN: Pt[] = [...BAT_HALF, ...mirX(BAT_HALF).slice(1, -1)];
/** A quadratic curve from a (control m) to b, n segments. */
const qcurve = (a: Pt, m: Pt, b: Pt, n: number): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]] as Pt;
  });
/** Batman's cape from the front: long, the hem cut into scallops between seven points. It breathes, rolls and opens in the wind like capeFlow. */
const batCape = (c: FigureCtx, x: X, color: string, wide: number, inner: string): React.ReactNode[] => {
  const sp = c.S.sp;
  const sw = x.L.sway * 0.035;
  const t = x.f * 0.17;
  const wv = (ph: number, a = 1) => Math.sin(t + ph) * 0.03 * a * (1 + 2 * x.wind);
  const w = wide * (1 + 0.12 * x.wind);
  const dark = mixHex(color, "#05030C", 0.42);
  // the hands can hold the cape out like wings: each side opens as its hand goes out past the shoulders
  const hR = c.S.armR.tip;
  const hL = c.S.armL.tip;
  const oR = isSide(c) ? 0 : x.wings * Math.max(0, Math.min(1, (hR[0] - 0.62) / 0.4));
  const oL = isSide(c) ? 0 : x.wings * Math.max(0, Math.min(1, (-hL[0] - 0.62) / 0.4));
  // opened, the hem fans out to the hands and its outer points rise toward them (a bat's wing)
  const fan = (u: number) => {
    const o = u > 0 ? oR : u < 0 ? oL : 0;
    const hx = Math.abs(u > 0 ? hR[0] : hL[0]) * 0.94;
    const hy = Math.max(0, u > 0 ? hR[1] : hL[1]);
    return { kx: lerp(1, Math.max(1, hx / (0.76 * w)), o), dy: o * (u / 0.76) ** 2 * hy * 0.42 };
  };
  const tips: Pt[] = [0.76, 0.5, 0.25, 0, -0.25, -0.5, -0.76].map((u, i) => {
    const { kx, dy } = fan(u);
    return [(u * w + sw * (1 + Math.abs(u))) * kx + wv(0.9 + i * 0.8, 1 + Math.abs(u)), -0.03 + 0.09 * u * u + dy + wv(2 + i * 0.8, 0.7)] as Pt;
  });
  const hem: Pt[] = [];
  tips.forEach((a, i) => {
    hem.push(a);
    const b = tips[i + 1];
    if (b) for (const k of [0.15, 0.35, 0.5, 0.65, 0.85]) hem.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k) + 0.12 * Math.sin(Math.PI * k) ** 0.75]);
  });
  const shR = sp(0.34, 0.98);
  const shL = sp(-0.34, 0.98);
  /** The wing edge: along the top of the arm to the hand, then down to the outer hem point in three scallops. */
  const wing = (sh: Pt, hand: Pt, tip: Pt, s: number, ph: number): Pt[] => {
    const h: Pt = [hand[0] + s * 0.03, hand[1] + 0.03];
    const out: Pt[] = [[lerp(sh[0], h[0], 0.5), lerp(sh[1], h[1], 0.5) + 0.05], h];
    let prev = h;
    for (let j = 1; j <= 3; j++) {
      const k = j / 3;
      // the fingers bow out a little; the cloth between them sags in toward the body
      const p: Pt = [lerp(h[0], tip[0], k) + s * 0.1 * Math.sin(Math.PI * k) + wv(ph + j, 0.8), lerp(h[1], tip[1], k)];
      const m: Pt = [lerp(prev[0], p[0], 0.5) - s * 0.13, lerp(prev[1], p[1], 0.5) - 0.06];
      out.push(m);
      if (j < 3) out.push(p);
      prev = p;
    }
    return out;
  };
  const blend = (a: Pt[], b: Pt[], k: number): Pt[] => (k <= 0 ? a : a.map((p, i) => [lerp(p[0], b[i][0], k), lerp(p[1], b[i][1], k)] as Pt));
  const right = blend(qcurve(shR, [0.7 * w + sw + wv(0), 0.74], tips[0], 8).slice(1, -1), oR > 0 ? wing(shR, hR, tips[0], 1, 0) : [], oR);
  const left = blend(qcurve(tips[6], [-0.7 * w + sw + wv(7.4), 0.74], shL, 8).slice(1, -1), oL > 0 ? wing(shL, hL, tips[6], -1, 3).reverse() : [], oL);
  const mid = hem.filter((p) => Math.abs(p[0] - sw) < 0.36 * w).map(([px, py]) => [px, py + 0.035] as Pt);
  return [
    c.shape([shL, shR, ...right, ...hem, ...left], color, "cape"),
    // the far half in shadow, the inside of the cape between the legs
    c.detail([sp(0.18, 0.92), ...right, ...hem.filter((p) => p[0] > 0.36 * w + sw), [0.4 * w + sw, 0.5]], dark, "capesh", 0, 1),
    c.detail([sp(-0.24, 0.34), sp(0.24, 0.34), [0.36 * w + sw, 0.3], ...mid, [-0.36 * w + sw, 0.3]], inner, "capein", 0, 1),
    // folds hanging from the shoulders, light down the near edge
    ln(c, [sp(-0.3, 0.9), [-0.5 * w + sw + wv(7), 0.5], [-0.52 * w + sw + wv(6.2, 1.4), 0.14]], 0.012, "capef1", dark),
    ln(c, [sp(-0.33, 0.8), [-0.34 * w + sw + wv(5.2), 0.44], [-0.27 * w + sw + wv(5.6, 1.2), 0.16]], 0.009, "capef2", dark),
    ln(c, [sp(0.3, 0.88), [0.52 * w + sw + wv(1.2), 0.5], [0.54 * w + sw + wv(1.8, 1.4), 0.14]], 0.011, "capef3", mixHex(dark, "#000000", 0.3)),
    c.detail(brush([sp(-0.335, 0.95), ...left.slice().reverse()], 0.02), mixHex(color, "#FFFFFF", 0.3), "capehi"),
    c.detail(brush([sp(0.335, 0.95), ...right], 0.014), mixHex(color, "#BFD0FF", 0.28), "caperim"),
    // open wings: the cloth hangs from the hands in folds that run down to the scallop points
    ...(oR > 0.3 ? [3, 5].map((i) => ln(c, [right[1], [lerp(right[1][0], right[i][0], 0.55) - 0.04, lerp(right[1][1], right[i][1], 0.55)], right[i]], 0.011, `capewr${i}`, dark)) : []),
    ...(oL > 0.3 ? [1, 3].map((i) => ln(c, [left[5], [lerp(left[5][0], left[i][0], 0.55) + 0.04, lerp(left[5][1], left[i][1], 0.55)], left[i]], 0.011, `capewl${i}`, dark)) : []),
  ];
};
/** Three fins on the outside of a gauntlet, raking back toward the elbow (front view). */
const finsOf = (c: FigureCtx, k: "armL" | "armR", color: string): React.ReactNode[] => {
  if (isSide(c)) return [];
  const A = c.S[k];
  const dx = A.ha[0] - A.el[0];
  const dy = A.ha[1] - A.el[1];
  const l = Math.hypot(dx, dy) || 1;
  let n: Pt = [-dy / l, dx / l];
  if ((A.el[0] + dx * 0.5 - c.S.hip[0]) * n[0] < 0) n = [-n[0], -n[1]];
  const at = (t: number, o: number): Pt => [A.el[0] + dx * t + n[0] * o, A.el[1] + dy * t + n[1] * o];
  return [0.3, 0.48, 0.66].map((t, i) => c.shape([at(t, 0.035), at(t - 0.11, 0.122 - i * 0.01), at(t + 0.12, 0.03)], color, `fin${k}${i}`));
};
/** The utility belt: a yellow band, three pouches a side, a plain buckle. */
const utilityBelt = (c: FigureCtx): React.ReactNode[] => {
  const sp = c.S.sp;
  const yd = shadeOf(BAT_YEL, 0.32);
  const out: React.ReactNode[] = [
    c.detail([sp(-0.205, 0.2), sp(0.205, 0.2), sp(0.2, 0.09), sp(-0.2, 0.09)], BAT_YEL, "ub", 0.012, 1),
    c.detail([sp(0.1, 0.196), sp(0.203, 0.196), sp(0.198, 0.094), sp(0.1, 0.094)], yd, "ubsh", 0, 1),
  ];
  for (const s of [-1, 1])
    for (const [i, u] of [0.075, 0.13, 0.185].entries()) {
      const [px, py] = sp(s * u, 0.13);
      out.push(c.detail([[px - 0.022, py + 0.05], [px + 0.022, py + 0.05], [px + 0.024, py - 0.045], [px - 0.024, py - 0.045]], BAT_YEL, `pouch${s}${i}`, 0.01, 1));
      out.push(c.detail([[px + 0.004, py + 0.046], [px + 0.02, py + 0.046], [px + 0.021, py - 0.04], [px + 0.004, py - 0.04]], yd, `pouchsh${s}${i}`));
      out.push(c.stroke([[px - 0.02, py + 0.022], [px + 0.02, py + 0.022]], 0.008, `pouchfl${s}${i}`, yd));
    }
  const [bx, by] = sp(0, 0.145);
  out.push(c.detail([[bx - 0.04, by + 0.045], [bx + 0.04, by + 0.045], [bx + 0.042, by - 0.045], [bx - 0.042, by - 0.045]], "#F6D660", "ubk", 0.012, 1));
  return out;
};
/** The white lenses for each mood: the top edge (inner to outer), the bottom edge (outer to inner) and the cowl's hard brow ridge over them. */
const BAT_LENS: Record<string, { top: Pt[]; bot: Pt[]; ridge: Pt[] }> = {
  neutral: { top: [[0.03, 0.262], [0.07, 0.277], [0.112, 0.287], [0.152, 0.292]], bot: [[0.158, 0.283], [0.13, 0.262], [0.085, 0.25], [0.046, 0.252]], ridge: [[0.014, 0.262], [0.08, 0.29], [0.17, 0.304]] },
  angry: { top: [[0.03, 0.25], [0.07, 0.268], [0.112, 0.281], [0.152, 0.289]], bot: [[0.158, 0.279], [0.13, 0.258], [0.085, 0.246], [0.046, 0.245]], ridge: [[0.01, 0.246], [0.08, 0.282], [0.172, 0.302]] },
  wide: { top: [[0.03, 0.272], [0.07, 0.293], [0.112, 0.302], [0.152, 0.3]], bot: [[0.158, 0.287], [0.135, 0.258], [0.088, 0.243], [0.046, 0.25]], ridge: [[0.016, 0.282], [0.088, 0.312], [0.168, 0.31]] },
  sad: { top: [[0.03, 0.276], [0.07, 0.283], [0.112, 0.283], [0.152, 0.272]], bot: [[0.156, 0.262], [0.13, 0.25], [0.085, 0.246], [0.046, 0.256]], ridge: [[0.016, 0.288], [0.088, 0.294], [0.168, 0.278]] },
};
/** Batman's head, front view: the cowl over the skull, the sides of the face and the neck, two pointed ears, white lenses
 *  under a hard brow, and the open lower face with the shared hero mouth (so moods and expressions still act). */
const batHead = (c: FigureCtx, x: X): React.ReactNode[] => {
  const H = c.H;
  const nb = -HEAD_FIT.headLift - 0.03;
  const lite = mixHex(BAT_DARK, "#FFFFFF", 0.3);
  const dk = mixHex(BAT_DARK, "#05030C", 0.45);
  const out: React.ReactNode[] = [];
  // the ears keep sharp tips; their bases sink into the dome, so cowl and ears share one outline
  for (const s of [-1, 1]) {
    const E: Pt[] = [[0.1, 0.45], [0.122, 0.56], [0.15, 0.68], [0.166, 0.57], [0.184, 0.41]];
    out.push(c.shape(H(s > 0 ? E : mirX(E)), BAT_DARK, `bt-ear${s}`));
  }
  const R: Pt[] = [[0, 0.522], [0.075, 0.515], [0.135, 0.488], [0.178, 0.425], [0.196, 0.33], [0.194, 0.22], [0.18, 0.12], [0.156, 0.035], [0.13, -0.035], [0.14, nb + 0.03], [0.07, nb - 0.004], [0, nb - 0.012]];
  out.push(c.shape(H([...R, ...mirX(R).slice(1, -1)]), BAT_DARK, "bt-cowl", { smoothing: 1 }));
  out.push(c.detail(H([[0.07, 0.505], [0.135, 0.48], [0.176, 0.42], [0.193, 0.33], [0.19, 0.22], [0.176, 0.12], [0.152, 0.04], [0.128, -0.03], [0.136, nb + 0.03], [0.1, nb + 0.01], [0.11, 0.0], [0.15, 0.1], [0.165, 0.2], [0.168, 0.33], [0.15, 0.42]]), dk, "bt-cowlsh", 0, 1));
  out.push(c.detail(H([[-0.15, 0.4], [-0.12, 0.46], [-0.06, 0.495], [-0.02, 0.5], [-0.08, 0.47], [-0.13, 0.42], [-0.16, 0.33], [-0.17, 0.3]]), lite, "bt-cowlhi", 0, 2));
  out.push(c.detail(H([[-0.126, 0.5], [-0.143, 0.62], [-0.137, 0.5]]), lite, "bt-earhi"));
  // the open lower face, the cowl's shadow along its top edge
  const O: Pt[] = [[0, 0.17], [0.03, 0.168], [0.052, 0.182], [0.095, 0.2], [0.135, 0.196], [0.156, 0.168], [0.16, 0.12], [0.15, 0.07], [0.12, 0.028], [0.07, 0.003], [0, -0.006]];
  const sk = BAT_FACE.skin;
  const sh = (k: number) => mixHex(sk, "#6A1E38", k);
  out.push(c.detail(H([...O, ...mirX(O).slice(1, -1)]), sk, "bt-face", 0.014, 1));
  out.push(c.detail(H([[0.1, 0.198], [0.135, 0.195], [0.155, 0.166], [0.159, 0.12], [0.149, 0.07], [0.12, 0.03], [0.07, 0.005], [0.03, 0.004], [0.08, 0.05], [0.105, 0.1], [0.11, 0.16]]), sh(0.2), "bt-facesh", 0, 1));
  out.push(c.detail(H([[-0.15, 0.168], [-0.13, 0.19], [-0.095, 0.196], [-0.052, 0.178], [-0.03, 0.164], [0, 0.166], [0.03, 0.164], [0.052, 0.178], [0.095, 0.196], [0.13, 0.19], [0.15, 0.168], [0.13, 0.17], [0.095, 0.176], [0.052, 0.158], [0.03, 0.152], [0, 0.154], [-0.03, 0.152], [-0.052, 0.158], [-0.095, 0.176], [-0.13, 0.17]]), sh(0.36), "bt-rim", 0, 1));
  // mouth, nose tip and chin from the shared hero face
  const keep = new Set(["h-nose", "h-undernose", "h-mouth", "h-lipU", "h-lipL", "h-underlip", "h-teeth", "h-tongue", "h-teethl", "h-chin", "h-cleft"]);
  out.push(...drawHeroFront(c, heroFace(BAT_FACE, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF")).filter((n) => React.isValidElement(n) && (keep.has(String(n.key)) || String(n.key).startsWith("h-tooth") || String(n.key).startsWith("h-fold"))));
  // white lenses under the brow ridge; a blink narrows them to slits
  const mood = x.expr === "grit" || x.expr === "shout" ? "angry" : x.expr === "pain" ? "sad" : x.mood in BAT_LENS ? x.mood : "neutral";
  const Lz = BAT_LENS[mood];
  const sq = (1 - 0.9 * x.L.blink) * (x.expr === "pain" ? 0.55 : 1);
  const P = [...Lz.top, ...Lz.bot];
  const yc = P.reduce((a, p) => a + p[1], 0) / P.length;
  const lens = P.map(([px, py]) => [px, yc + (py - yc) * sq] as Pt);
  for (const s of [-1, 1]) {
    out.push(c.detail(H(s > 0 ? lens : mirX(lens)), "#F4F6FF", `bt-lens${s}`, 0.011, 1));
    out.push(c.detail(H(brush(s > 0 ? Lz.ridge : mirX(Lz.ridge), 0.022)), INKC, `bt-ridge${s}`));
  }
  out.push(c.detail(H(brush([[-0.012, 0.25], [-0.016, 0.205], [-0.03, 0.182]], 0.006)), lite, "bt-nose"));
  return out;
};

/** Batman's head in profile: the cowl over the skull, nose and neck, one ear, a white lens under the brow ridge; the
 *  mouth, jaw and chin stay open (the shared profile face draws them, so moods and expressions still act). */
const batHeadSide = (c: FigureCtx, x: X): React.ReactNode[] => {
  const H = c.H;
  const nb = -HEAD_FIT.headLift - 0.03;
  const lite = mixHex(BAT_DARK, "#FFFFFF", 0.3);
  const dk = mixHex(BAT_DARK, "#05030C", 0.45);
  const keep = new Set(["s-neck", "s-skull", "s-jawsh", "s-underlip", "s-mouth", "s-teeth", "s-teethl", "s-tongue", "s-fold"]);
  const out: React.ReactNode[] = drawHeroSide(c, heroFace(BAT_FACE, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF")).filter((n) => React.isValidElement(n) && keep.has(String(n.key)));
  // the ear: a sharp point off the top of the dome, its base sunk into the cowl
  out.push(c.shape(H([[-0.085, 0.42], [-0.06, 0.56], [-0.028, 0.7], [0.012, 0.58], [0.04, 0.44]]), BAT_DARK, "bs-ear"));
  // the cowl: over the skull and down the brow and nose, back across the cheek, down the side of the jaw and the neck
  out.push(c.shape(H([
    [-0.165, nb], [-0.145, 0.02], [-0.128, 0.085], [-0.172, 0.16], [-0.192, 0.28], [-0.17, 0.392], [-0.102, 0.47], [0.0, 0.5], [0.092, 0.48], [0.153, 0.428], [0.176, 0.356],
    [0.181, 0.31], [0.192, 0.292], [0.184, 0.264], [0.21, 0.206], [0.238, 0.166], [0.206, 0.146],
    [0.16, 0.168], [0.11, 0.172], [0.074, 0.15], [0.056, 0.1], [0.064, 0.04], [0.052, -0.02], [0.034, nb - 0.02],
  ]), BAT_DARK, "bs-cowl", { smoothing: 1 }));
  out.push(c.detail(H([[-0.128, 0.085], [-0.172, 0.16], [-0.19, 0.28], [-0.168, 0.39], [-0.12, 0.45], [-0.14, 0.33], [-0.118, 0.2], [-0.07, 0.11], [-0.1, 0.02], [-0.12, nb + 0.01], [-0.163, nb + 0.004], [-0.145, 0.02]]), dk, "bs-cowlsh", 0, 1));
  out.push(c.detail(H([[0.03, 0.482], [0.092, 0.466], [0.146, 0.42], [0.166, 0.36], [0.14, 0.4], [0.09, 0.446]]), lite, "bs-cowlhi", 0, 2));
  out.push(c.detail(H([[-0.012, 0.52], [-0.024, 0.64], [0.0, 0.53]]), lite, "bs-earhi"));
  out.push(c.detail(H(brush([[0.066, 0.15], [0.05, 0.1], [0.058, 0.04]], 0.007)), dk, "bs-edge"));
  // the lens and the hard brow over it (the brow drops toward the nose when he is angry)
  const mood = x.expr === "grit" || x.expr === "shout" ? "angry" : x.expr === "pain" ? "sad" : x.mood;
  const a = mood === "angry" ? -0.012 : mood === "wide" ? 0.012 : mood === "sad" ? 0.006 : 0;
  const sq = (1 - 0.9 * x.L.blink) * (x.expr === "pain" ? 0.55 : 1);
  const yc = 0.262;
  const lens = ([[0.108, 0.266 - a * 0.4], [0.14, 0.286], [0.174, 0.286 + a], [0.184, 0.266 + a * 0.6], [0.168, 0.248], [0.132, 0.243]] as Pt[]).map(([px, py]) => [px, yc + (py - yc) * sq] as Pt);
  out.push(c.detail(H(lens), "#F4F6FF", "bs-lens", 0.011, 1));
  out.push(c.detail(H(brush([[0.094, 0.284 - a * 0.6], [0.14, 0.302 + a * 0.2], [0.19, 0.298 + a * 1.6]], 0.022)), INKC, "bs-ridge"));
  return out;
};
// ---- The Flash (Barry Allen) ----------------------------------------------------------------------------------
const FL_RED = "#D8222A";
const FL_GOLD = "#FFD23C";
const FL_FACE: HeroFace = { skin: "#F0BE96", iris: "#3A6AA8", brow: "#5A3A1E", hair: "none", hairColor: "#5A3A1E", hairLite: "#8A6A3E", jaw: 0.6, curl: false };
/** The bolt on his chest, in a box about 0.2 tall. */
const FL_BOLT: Pt[] = [[0.03, 0.1], [-0.052, -0.012], [-0.008, -0.012], [-0.044, -0.105], [0.058, 0.016], [0.012, 0.016]];
/** A gold lightning band round a limb between two points (glove tops, boot tops): a zigzag edge toward `a`. */
const boltBand = (c: FigureCtx, a: Pt, b: Pt, r: number, key: string, color = FL_GOLD): React.ReactNode => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  const d: Pt = [dx / l, dy / l];
  const n: Pt = [-d[1], d[0]];
  const q = (t: number, w: number): Pt => [a[0] + d[0] * t * l + n[0] * w * r, a[1] + d[1] * t * l + n[1] * w * r];
  return c.detail([q(0.0, -1), q(0.35, -0.45), q(0.05, 0.1), q(0.4, 0.55), q(0.0, 1), q(1, 1), q(1, -1)], color, key, 0.01, 0);
};
/** The suit from the front: red, a white disc with a gold bolt, a gold belt of two bolts meeting in a V, gold bands at the gloves and boots. */
/** The lightning top of a boot: it sits on the boot's shaft and points up the shin. */
const bootBolt = (c: FigureCtx, k: "legL" | "legR", key: string, color = FL_GOLD): React.ReactNode => {
  const G = c.S[k];
  const l = Math.hypot(G.knee[0] - G.ankle[0], G.knee[1] - G.ankle[1]) || 1;
  const up = (t: number): Pt => [G.ankle[0] + ((G.knee[0] - G.ankle[0]) / l) * t, G.ankle[1] + ((G.knee[1] - G.ankle[1]) / l) * t];
  return boltBand(c, up(0.275), up(0.14), 0.09, key, color);
};
const flashSuit = (c: FigureCtx): React.ReactNode[] => {
  const S = c.S;
  const sp = S.sp;
  const e = fp(c, 0, 0.73);
  const up = (A: { el: Pt; ha: Pt }, t: number): Pt => [A.el[0] + (A.ha[0] - A.el[0]) * t, A.el[1] + (A.ha[1] - A.el[1]) * t];
  return [
    ...physique(c, FL_RED, "#4A0A1E"),
    ...limbLight(c, FL_RED, FL_RED, FL_RED, FL_RED),
    ...boots(c, FL_GOLD),
    bootBolt(c, "legL", "fl-btL"),
    bootBolt(c, "legR", "fl-btR"),
    boltBand(c, up(S.armL, 0.45), up(S.armL, 0.72), 0.074, "fl-gcL"),
    boltBand(c, up(S.armR, 0.45), up(S.armR, 0.72), 0.074, "fl-gcR"),
    c.detail([sp(-0.2, 0.21), sp(-0.085, 0.165), sp(0, 0.075), sp(0.085, 0.165), sp(0.2, 0.21), sp(0.2, 0.14), sp(0.095, 0.1), sp(0, 0.0), sp(-0.095, 0.1), sp(-0.2, 0.14)], FL_GOLD, "fl-belt", 0.011, 0),
    c.detail(ellipse(e[0] + 0.01, e[1] - 0.012, 0.098, 0.098, 18), "#8E1220", "fl-discsh", 0),
    c.detail(ellipse(e[0], e[1], 0.098, 0.098, 18), "#FFFFFF", "fl-disc", 0.013),
    c.detail(FL_BOLT.map(([x, y]) => [e[0] + x * 0.86, e[1] + y * 0.86] as Pt), FL_GOLD, "fl-bolt", 0.009, 0),
  ];
};
const flashHead = (c: FigureCtx, x: X): React.ReactNode[] => {
  const H = c.H;
  const nb = -HEAD_FIT.headLift - 0.03;
  const lite = mixHex(FL_RED, "#FFFFFF", 0.3);
  const dk = mixHex(FL_RED, "#05030C", 0.45);
  const out: React.ReactNode[] = [];
  // a gold wing at each ear, its root sunk into the cowl
  for (const s of [-1, 1]) {
    const E: Pt[] = [[0.172, 0.31], [0.268, 0.43], [0.236, 0.335], [0.276, 0.318], [0.18, 0.228]];
    out.push(c.shape(H(s > 0 ? E : mirX(E)), FL_GOLD, `fl-wing${s}`));
  }
  const R: Pt[] = [[0, 0.522], [0.075, 0.515], [0.135, 0.488], [0.178, 0.425], [0.196, 0.33], [0.194, 0.22], [0.18, 0.12], [0.156, 0.035], [0.13, -0.035], [0.14, nb + 0.03], [0.07, nb - 0.004], [0, nb - 0.012]];
  out.push(c.shape(H([...R, ...mirX(R).slice(1, -1)]), FL_RED, "fl-cowl", { smoothing: 1 }));
  out.push(c.detail(H([[0.07, 0.505], [0.135, 0.48], [0.176, 0.42], [0.193, 0.33], [0.19, 0.22], [0.176, 0.12], [0.152, 0.04], [0.128, -0.03], [0.136, nb + 0.03], [0.1, nb + 0.01], [0.11, 0.0], [0.15, 0.1], [0.165, 0.2], [0.168, 0.33], [0.15, 0.42]]), dk, "fl-cowlsh", 0, 1));
  out.push(c.detail(H([[-0.15, 0.4], [-0.12, 0.46], [-0.06, 0.495], [-0.02, 0.5], [-0.08, 0.47], [-0.13, 0.42], [-0.16, 0.33], [-0.17, 0.3]]), lite, "fl-cowlhi", 0, 2));
  // the open lower face, the cowl's shadow along its top edge
  const O: Pt[] = [[0, 0.17], [0.03, 0.168], [0.052, 0.182], [0.095, 0.2], [0.135, 0.196], [0.156, 0.168], [0.16, 0.12], [0.15, 0.07], [0.12, 0.028], [0.07, 0.003], [0, -0.006]];
  const sk = FL_FACE.skin;
  const sh = (k: number) => mixHex(sk, "#6A1E38", k);
  out.push(c.detail(H([...O, ...mirX(O).slice(1, -1)]), sk, "fl-face", 0.014, 1));
  out.push(c.detail(H([[0.1, 0.198], [0.135, 0.195], [0.155, 0.166], [0.159, 0.12], [0.149, 0.07], [0.12, 0.03], [0.07, 0.005], [0.03, 0.004], [0.08, 0.05], [0.105, 0.1], [0.11, 0.16]]), sh(0.2), "fl-facesh", 0, 1));
  out.push(c.detail(H([[-0.15, 0.168], [-0.13, 0.19], [-0.095, 0.196], [-0.052, 0.178], [-0.03, 0.164], [0, 0.166], [0.03, 0.164], [0.052, 0.178], [0.095, 0.196], [0.13, 0.19], [0.15, 0.168], [0.13, 0.17], [0.095, 0.176], [0.052, 0.158], [0.03, 0.152], [0, 0.154], [-0.03, 0.152], [-0.052, 0.158], [-0.095, 0.176], [-0.13, 0.17]]), sh(0.36), "fl-rim", 0, 1));
  // an opening in the cowl over each eye, so his own eyes act; the opening's top edge does the brow's job
  const mood = x.expr === "grit" || x.expr === "shout" ? "angry" : x.expr === "pain" ? "sad" : x.mood;
  const tilt = mood === "angry" ? -0.022 : mood === "sad" ? 0.012 : mood === "smirk" ? -0.006 : 0;
  const lift = mood === "wide" ? 0.014 : 0;
  const hole: Pt[] = [[0.02, 0.262], [0.044, 0.297 + tilt + lift], [0.095, 0.311 + tilt * 0.35 + lift], [0.142, 0.304 + lift], [0.168, 0.274], [0.148, 0.236], [0.095, 0.222], [0.044, 0.23]];
  for (const sd of [-1, 1]) out.push(c.detail(H(sd > 0 ? hole : mirX(hole)), sk, `fl-eye${sd}`, 0.012, 1));
  // eyes, mouth, nose tip and chin from the shared hero face (drawn now, so they sit over the cowl and its openings)
  const keep = new Set(["h-nose", "h-undernose", "h-mouth", "h-lipU", "h-lipL", "h-underlip", "h-teeth", "h-tongue", "h-teethl", "h-chin", "h-cleft"]);
  out.push(...drawHeroFront(c, heroFace(FL_FACE, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF")).filter((n) => React.isValidElement(n) && (keep.has(String(n.key)) || /^h-(tooth|fold|sock|white|irisA|iris|pupil|glint|lid|low)/.test(String(n.key)))));
  out.push(c.detail(H(brush([[-0.012, 0.25], [-0.016, 0.205], [-0.03, 0.182]], 0.006)), lite, "fl-nose"));
  return out;
};

const flashHeadSide = (c: FigureCtx, x: X): React.ReactNode[] => {
  const H = c.H;
  const nb = -HEAD_FIT.headLift - 0.03;
  const lite = mixHex(FL_RED, "#FFFFFF", 0.3);
  const dk = mixHex(FL_RED, "#05030C", 0.45);
  const keep = new Set(["s-neck", "s-skull", "s-jawsh", "s-underlip", "s-mouth", "s-teeth", "s-teethl", "s-tongue", "s-fold"]);
  const face = drawHeroSide(c, heroFace(FL_FACE, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF")).filter((n) => React.isValidElement(n)) as React.ReactElement[];
  const out: React.ReactNode[] = face.filter((n) => keep.has(String(n.key)));
  // the cowl: over the skull and down the brow and nose, back across the cheek, down the side of the jaw and the neck
  out.push(c.shape(H([
    [-0.165, nb], [-0.145, 0.02], [-0.128, 0.085], [-0.172, 0.16], [-0.192, 0.28], [-0.17, 0.392], [-0.102, 0.47], [0.0, 0.5], [0.092, 0.48], [0.153, 0.428], [0.176, 0.356],
    [0.181, 0.31], [0.192, 0.292], [0.184, 0.264], [0.21, 0.206], [0.238, 0.166], [0.206, 0.146],
    [0.16, 0.168], [0.11, 0.172], [0.074, 0.15], [0.056, 0.1], [0.064, 0.04], [0.052, -0.02], [0.034, nb - 0.02],
  ]), FL_RED, "fs-cowl", { smoothing: 1 }));
  out.push(c.detail(H([[-0.128, 0.085], [-0.172, 0.16], [-0.19, 0.28], [-0.168, 0.39], [-0.12, 0.45], [-0.14, 0.33], [-0.118, 0.2], [-0.07, 0.11], [-0.1, 0.02], [-0.12, nb + 0.01], [-0.163, nb + 0.004], [-0.145, 0.02]]), dk, "fs-cowlsh", 0, 1));
  out.push(c.detail(H([[0.03, 0.482], [0.092, 0.466], [0.146, 0.42], [0.166, 0.36], [0.14, 0.4], [0.09, 0.446]]), lite, "fs-cowlhi", 0, 2));
  out.push(c.detail(H(brush([[0.066, 0.15], [0.05, 0.1], [0.058, 0.04]], 0.007)), dk, "fs-edge"));
  // the opening over the eye: his own eye shows through it
  const mood = x.expr === "grit" || x.expr === "shout" ? "angry" : x.expr === "pain" ? "sad" : x.mood;
  const a = mood === "angry" ? -0.014 : mood === "wide" ? 0.012 : mood === "sad" ? 0.006 : 0;
  out.push(c.detail(H([[0.094, 0.262], [0.116, 0.298 + a * 0.3], [0.15, 0.308 + a * 0.6], [0.176, 0.3 + a], [0.18, 0.262], [0.166, 0.234], [0.13, 0.226], [0.106, 0.238]]), FL_FACE.skin, "fs-eye", 0.012, 1));
  out.push(...drawHeroSide(c, heroFace(FL_FACE, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF")).filter((n) => React.isValidElement(n) && /^s-(sock|eye|iris|pupil|glint|lid|low)$/.test(String(n.key))));
  // the gold wing over the ear, sweeping back
  out.push(c.shape(H([[-0.012, 0.305], [-0.15, 0.44], [-0.092, 0.318], [-0.165, 0.3], [-0.04, 0.228], [0.014, 0.25]]), FL_GOLD, "fs-wing"));
  return out;
};

/** Profile: the gauntlet's three fins along the back of the near forearm. */
const finsSide = (c: FigureCtx, color: string): React.ReactNode[] => {
  const A = c.S.armR;
  const dx = A.ha[0] - A.el[0];
  const dy = A.ha[1] - A.el[1];
  const l = Math.hypot(dx, dy) || 1;
  let n: Pt = [-dy / l, dx / l];
  if (n[0] * -1 + n[1] * -0.4 < 0) n = [-n[0], -n[1]];
  const at = (t: number, o: number): Pt => [A.el[0] + dx * t + n[0] * o, A.el[1] + dy * t + n[1] * o];
  return [0.3, 0.48, 0.66].map((t, i) => c.shape([at(t, 0.03), at(t - 0.11, 0.115 - i * 0.01), at(t + 0.12, 0.026)], color, `sfin${i}`));
};

// ---- The Joker -----------------------------------------------------------------------------------------------
const JK_PURPLE = "#6B2D8F";
const JK_PURPLE_D = "#4A1C66";
const JK_TROUSER = "#5C2680";
const JK_GREEN = "#3C9A48";
const JOKER_FACE: HeroFace = { skin: "#F2F0EA", iris: "#3FAE4A", brow: "#1E5A2A", hair: "spike", hairColor: "#3E9E3A", hairLite: "#8ADA6A", hairDark: "#1E5A22", jaw: 0.1, curl: false };
/** The Joker's grin, cheek to cheek: red lips round a row of teeth. When he shouts it opens into a laugh. */
const jokerGrin = (c: FigureCtx, x: X): React.ReactNode[] => {
  const H = c.H;
  const laugh = x.expr === "shout";
  const RED = "#C8202E";
  const sh = mixHex(JOKER_FACE.skin, "#6A1E38", 0.42);
  const top: Pt[] = [[-0.118, 0.13], [-0.085, 0.108], [-0.04, 0.097], [0, 0.094], [0.04, 0.097], [0.085, 0.108], [0.118, 0.13]];
  const bot: Pt[] = laugh
    ? [[0.1, 0.1], [0.07, 0.05], [0.03, 0.024], [0, 0.02], [-0.03, 0.024], [-0.07, 0.05], [-0.1, 0.1]]
    : [[0.104, 0.112], [0.075, 0.077], [0.035, 0.06], [0, 0.057], [-0.035, 0.06], [-0.075, 0.077], [-0.104, 0.112]];
  const out: React.ReactNode[] = [c.detail(H([...top, ...bot]), laugh ? "#4A0E1A" : "#FFFFFF", "jk-mouth", 0.012, 1)];
  if (laugh) {
    out.push(c.detail(H([...top, [0.1, 0.116], [0.06, 0.09], [0, 0.084], [-0.06, 0.09], [-0.1, 0.116]]), "#FFFFFF", "jk-teethU"));
    out.push(c.detail(H(ellipse(0, 0.04, 0.042, 0.016, 10)), "#D8505E", "jk-tongue"));
  } else {
    out.push(c.detail(H(brush([[-0.1, 0.114], [-0.05, 0.086], [0, 0.08], [0.05, 0.086], [0.1, 0.114]], 0.005)), "#8A8090", "jk-teethl"));
    for (const [i, tx] of [-0.08, -0.056, -0.032, -0.01, 0.012, 0.034, 0.058, 0.082].entries()) {
      const y1 = 0.094 + 0.03 * (tx / 0.118) ** 2;
      const y0 = 0.057 + 0.05 * (tx / 0.104) ** 2;
      out.push(c.detail(H(brush([[tx, y1], [tx * 1.02, y0]], 0.004)), "#9A90A0", `jk-tooth${i}`));
    }
  }
  // red lips, thick along the top, curling up into the cheeks
  out.push(c.detail(H(brush([[-0.134, 0.146], ...top, [0.134, 0.146]], 0.022)), RED, "jk-lipU"));
  out.push(c.detail(H(brush([[0.126, 0.13], ...bot, [-0.126, 0.13]], 0.016)), RED, "jk-lipL"));
  for (const s of [-1, 1]) out.push(c.detail(H(brush(([[0.13, 0.11], [0.142, 0.14], [0.136, 0.18]] as Pt[]).map(([px, py]) => [s * px, py] as Pt), 0.007)), sh, `jk-crease${s}`));
  return out;
};
const JK_MOUTH = new Set(["h-mouth", "h-lipU", "h-lipL", "h-underlip", "h-teeth", "h-tongue", "h-teethl"]);
const jokerHead = (c: FigureCtx, x: X): React.ReactNode[] => [
  ...drawHeroFront(c, heroFace(JOKER_FACE, { ...x, glow: 0 }, "#8AFF6A", "#FFFFFF")).filter((n) => !(React.isValidElement(n) && (JK_MOUTH.has(String(n.key)) || String(n.key).startsWith("h-tooth") || String(n.key).startsWith("h-fold")))),
  ...jokerGrin(c, x),
];
/** The squirting flower in his buttonhole. */
const lapelFlower = (c: FigureCtx, at: Pt): React.ReactNode[] => [
  ...[0, 1, 2, 3, 4].map((i) => {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    return c.detail(ellipse(at[0] + Math.cos(a) * 0.022, at[1] + Math.sin(a) * 0.022, 0.017, 0.017, 8), "#F6F2FF", `fl${i}`, 0.006);
  }),
  c.detail(ellipse(at[0], at[1], 0.013, 0.013, 8), "#F2C230", "flc", 0.006),
];

// ---- Bruce Wayne ---------------------------------------------------------------------------------------------
const BRUCE_FACE: HeroFace = { skin: BAT_FACE.skin, iris: "#3A6AB8", brow: "#16121E", hair: "super", hairColor: "#17141E", hairLite: "#4E4E66", hairDark: "#08060C", jaw: 1, curl: false };
/** Bruce years on, as The Dark Knight Rises opens: greying, lined, leaning on a cane. */
const BRUCE_OLD_FACE: HeroFace = { ...BRUCE_FACE, hairColor: "#2E2C36", hairLite: "#9A9AAC", hairDark: "#16141C", age: 0.6 };
const TUX = "#262633";
const TUX_TROUSER = "#16161E";
/** A champagne flute held upright in the right hand (front view). */
const flute = (c: FigureCtx): React.ReactNode[] => {
  const A = c.S.armR;
  const hx = (A.ha[0] + A.tip[0]) / 2;
  const hy = (A.ha[1] + A.tip[1]) / 2;
  const glass = "#E4ECF6";
  return [
    c.shape([[hx - 0.045, hy - 0.06], [hx + 0.045, hy - 0.06], [hx + 0.04, hy - 0.078], [hx - 0.04, hy - 0.078]], glass, "fl-base"),
    c.shape(seg([hx, hy - 0.065], [hx, hy + 0.1], 0.008), glass, "fl-stem"),
    c.shape([[hx - 0.03, hy + 0.1], [hx + 0.03, hy + 0.1], [hx + 0.04, hy + 0.33], [hx - 0.04, hy + 0.33]], glass, "fl-bowl", { smoothing: 1 }),
    c.detail([[hx - 0.028, hy + 0.11], [hx + 0.028, hy + 0.11], [hx + 0.036, hy + 0.27], [hx - 0.036, hy + 0.27]], "#F2D46A", "fl-wine"),
    c.detail(brush([[hx - 0.02, hy + 0.14], [hx - 0.026, hy + 0.3]], 0.008), "#FFFFFF", "fl-hi"),
  ];
};
/** A walking cane in the right hand, down to the floor (front view). It is drawn behind the arm, so the hand's own
 *  fingers close over the handle and the crook shows above the fist: no second hand drawn on top. */
const cane = (c: FigureCtx): React.ReactNode[] => {
  const A = c.S.armR;
  const gx = (A.ha[0] + A.tip[0]) / 2;
  const gy = (A.ha[1] + A.tip[1]) / 2;
  const wood = "#4A2E1C";
  return [
    c.shape(seg([gx, gy + 0.08], [gx + 0.07, 0.0], 0.018, 0.015), wood, "cane"),
    c.shape(brush([[gx, gy + 0.06], [gx - 0.004, gy + 0.15], [gx - 0.05, gy + 0.18], [gx - 0.095, gy + 0.14]], () => 0.034, 2), wood, "cane-crook"),
    c.detail(brush([[gx + 0.012, gy - 0.12], [gx + 0.06, 0.12]], 0.008), "#7A5236", "cane-hi"),
  ];
};

// ---- a doctor (the knee scan in The Dark Knight Rises) -------------------------------------------------------
const DOC_FACE: HeroFace = { skin: "#E2AE88", iris: "#5A4A3A", brow: "#7A7A86", hair: "super", hairColor: "#8E8E9A", hairLite: "#D4D4DE", hairDark: "#55555F", jaw: 0.55, curl: false, age: 0.8 };
const COAT = "#EEF0F2";
const COAT_SH = "#C4CCD8";
/** The knee on screen side sd (+1 right, -1 left), where a coat's hem swings from. */
const coatKnee = (c: FigureCtx, sd: number): Pt => {
  const a = c.S.legR.knee;
  const b = c.S.legL.knee;
  return (a[0] > b[0]) === sd > 0 ? a : b;
};

// ---- guests at Bruce's party (our own characters) --------------------------------------------------------------
const GUEST_A_FACE: HeroFace = { skin: "#E6B494", iris: "#5A3A26", brow: "#2A1A14", hair: "mane", hairColor: "#2A1A1E", hairLite: "#6A4A50", hairDark: "#100A0C", jaw: 0.12, curl: false };
const GUEST_B_FACE: HeroFace = { skin: "#EDBE9C", iris: "#4A6A8A", brow: "#C8C8D0", hair: "super", hairColor: "#D4D4DC", hairLite: "#FFFFFF", hairDark: "#9A9AA8", jaw: 0.6, curl: false, age: 0.9, beard: "#D0D0D8" };
const GUEST_C_FACE: HeroFace = { skin: "#F2C8A8", iris: "#3A7AB8", brow: "#9A7A44", hair: "mane", hairColor: "#E8C870", hairLite: "#FFF0B0", hairDark: "#B08A3A", jaw: 0.1, curl: false };
const GUEST_D_FACE: HeroFace = { skin: "#8C5A3E", iris: "#2A1A12", brow: "#140C0A", hair: "super", hairColor: "#141010", hairLite: "#4A3E3E", hairDark: "#060404", jaw: 0.85, curl: false };
const GUEST_E_FACE: HeroFace = { skin: "#B07850", iris: "#2A1A12", brow: "#1A0E0A", hair: "mane", hairColor: "#1A1214", hairLite: "#4A3A3E", hairDark: "#080506", jaw: 0.15, curl: false };
const GUEST_F_FACE: HeroFace = { skin: "#E8B896", iris: "#4A5A3A", brow: "#5A5A60", hair: "slick", hairColor: "#7A7A84", hairLite: "#C0C0CA", hairDark: "#3A3A44", jaw: 0.7, curl: false, age: 0.5 };
/** A woman's face on the shared hero head: lipstick on whatever mouth the expression draws, lashes that close with
 *  the blinks, drop earrings. */
const ladyFace = (c: FigureCtx, x: X, f: HeroFace, lips: string, ear: string): React.ReactNode[] => {
  const H = c.H;
  const out: React.ReactNode[] = drawHeroFront(c, heroFace(f, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF")).map((nd) =>
    React.isValidElement(nd) && (nd.key === "h-lipU" || nd.key === "h-lipL") ? React.cloneElement(nd as React.ReactElement<{ fill: string }>, { fill: lips }) : nd,
  );
  if (x.expr === "shout") {
    out.push(c.detail(H(brush([[-0.05, 0.108], [-0.02, 0.116], [0, 0.113], [0.02, 0.116], [0.05, 0.108]], 0.011)), lips, "lady-lu"));
    out.push(c.detail(H(brush([[0.046, 0.054], [0.02, 0.034], [0, 0.03], [-0.02, 0.034], [-0.046, 0.054]], 0.01)), lips, "lady-ll"));
  } else if (x.expr === "grin") {
    out.push(c.detail(H(brush([[-0.054, 0.099], [-0.02, 0.1], [0.01, 0.097], [0.06, 0.11]], 0.01)), lips, "lady-lu"));
    out.push(c.detail(H(brush([[0.048, 0.08], [0.004, 0.064], [-0.04, 0.078]], 0.009)), lips, "lady-ll"));
  } else if (x.expr === "laugh") {
    out.push(c.detail(H(brush([[-0.062, 0.113], [-0.03, 0.108], [0, 0.106], [0.03, 0.108], [0.062, 0.113]], 0.011)), lips, "lady-lu"));
    out.push(c.detail(H(brush([[0.054, 0.075], [0.03, 0.043], [0, 0.032], [-0.03, 0.043], [-0.054, 0.075]], 0.011)), lips, "lady-ll"));
  }
  const bl = x.L.blink;
  const happy = x.expr === "laugh";
  for (const sd of [-1, 1]) {
    const lid: Pt[] = happy
      ? [[0.036, 0.25], [0.062, 0.272], [0.1, 0.279], [0.138, 0.256], [0.162, 0.262]]
      : [[0.04, 0.258 - 0.01 * bl], [0.07, 0.279 - 0.024 * bl], [0.11, 0.285 - 0.03 * bl], [0.142, 0.272 - 0.02 * bl], [0.168, 0.292 - 0.02 * bl]];
    out.push(c.detail(H(brush(sd > 0 ? lid : mirX(lid), 0.012)), INKC, `lady-lash${sd}`));
    out.push(c.detail(H(ellipse(sd * 0.198, 0.1, 0.017, 0.032, 8)), ear, `lady-ear${sd}`, 0.006));
  }
  return out;
};
/** A floor-length evening gown: a fitted bodice under bare shoulders, the skirt over the legs to the floor, flaring at
 *  the hem, shadow down the far side, a couple of folds, thin straps. */
const gown = (c: FigureCtx, col: string, k: string): React.ReactNode[] => {
  const S = c.S;
  const sp = S.sp;
  const dark = mixHex(col, "#1A0610", 0.38);
  const lite = mixHex(col, "#FFFFFF", 0.3);
  const kR = S.legR.knee;
  const kL = S.legL.knee;
  const floor = Math.min(S.legR.ankle[1], S.legL.ankle[1]) - 0.06;
  const xr = Math.max(S.legR.ankle[0], kR[0]) + 0.17;
  const xl = Math.min(S.legL.ankle[0], kL[0]) - 0.17;
  const X = (u: number) => lerp(xl, xr, u);
  const body: Pt[] = [fp(c, -1.03, 0.8), fp(c, -0.5, 0.845), fp(c, 0, 0.8), fp(c, 0.5, 0.845), fp(c, 1.03, 0.8), fp(c, 0.97, 0.5), fp(c, 0.9, 0.28), sp(0.215, 0.0), [kR[0] + 0.15, kR[1]], [xr, floor + 0.04], [X(0.75), floor - 0.01], [X(0.5), floor + 0.01], [X(0.25), floor - 0.01], [xl, floor + 0.04], [kL[0] - 0.15, kL[1]], sp(-0.215, 0.0), fp(c, -0.9, 0.28), fp(c, -0.97, 0.5)];
  return [
    c.shape(body, col, k, { smoothing: 1 }),
    c.detail([fp(c, 0.45, 0.8), fp(c, 1.0, 0.8), fp(c, 0.95, 0.5), fp(c, 0.88, 0.28), sp(0.2, 0.0), [kR[0] + 0.14, kR[1]], [xr - 0.01, floor + 0.05], [X(0.7), floor + 0.02], [kR[0] - 0.03, kR[1] - 0.1], sp(0.08, 0.1), fp(c, 0.5, 0.5)], dark, `${k}sh`, 0, 1),
    c.detail(brush([fp(c, -0.7, 0.72), fp(c, -0.76, 0.42), sp(-0.15, 0.05), [kL[0] - 0.05, kL[1]], [X(0.2), floor + 0.12]], 0.016), lite, `${k}hi`),
    ln(c, [sp(-0.05, 0.1), [lerp(kL[0], kR[0], 0.45), kL[1] - 0.1], [X(0.42), floor + 0.06]], 0.01, `${k}f1`, dark),
    ln(c, [sp(0.06, 0.05), [lerp(kL[0], kR[0], 0.7), kR[1] - 0.2], [X(0.62), floor + 0.08]], 0.009, `${k}f2`, dark),
    c.stroke([fp(c, -1.0, 0.8), fp(c, -0.5, 0.845), fp(c, 0, 0.8), fp(c, 0.5, 0.845), fp(c, 1.0, 0.8)], 0.01, `${k}nk`, INKC),
    ...[-1, 1].map((sd) => c.stroke([fp(c, sd * 0.62, 0.835), fp(c, sd * 0.7, 1.0)], 0.012, `${k}st${sd}`, col)),
  ];
};
/** A dinner jacket like Bruce's in any colours: the shirt front and studs, bow tie, lapels, the fronts parting below
 *  one button, cuffs, trousers over the shoes. */
const dinnerJacket = (c: FigureCtx, jacket: string, lapel: string, trouser: string, shirt = "#F4F4F8"): React.ReactNode[] => {
  const sp = c.S.sp;
  return [
    torsoShade(c, jacket, "#000000"),
    c.detail([sp(-0.1, 1.03), sp(0.1, 1.03), sp(0.035, 0.42), sp(-0.035, 0.42)], shirt, "dj-shirt", 0.01, 0),
    c.detail([sp(0.025, 1.02), sp(0.09, 1.02), sp(0.03, 0.44), sp(0.012, 0.44)], mixHex(shirt, "#8A90A8", 0.2), "dj-shirtsh", 0, 0),
    ...[0.86, 0.74, 0.62].map((t, i) => c.detail(ellipse(sp(0, t)[0], sp(0, t)[1], 0.009, 0.009, 6), INKC, `dj-stud${i}`)),
    ...[-1, 1].map((sd) => c.detail([sp(0, 0.99), sp(sd * 0.075, 1.02), sp(sd * 0.075, 0.955)], INKC, `dj-bow${sd}`)),
    c.detail(ellipse(sp(0, 0.988)[0], sp(0, 0.988)[1], 0.016, 0.018, 8), INKC, "dj-knot"),
    ...[-1, 1].map((sd) => c.detail([sp(sd * 0.1, 1.04), sp(sd * 0.24, 0.97), sp(sd * 0.21, 0.86), sp(sd * 0.04, 0.42)], lapel, `dj-lapel${sd}`, 0.01, 0)),
    c.detail(brush([sp(-0.21, 0.94), sp(-0.12, 0.66)], 0.012), mixHex(lapel, "#FFFFFF", 0.3), "dj-sheen"),
    c.detail([sp(-0.2, 0.7), sp(-0.12, 0.7), sp(-0.15, 0.755), sp(-0.17, 0.74)], shirt, "dj-pocket", 0.006, 0),
    c.detail(ellipse(sp(0, 0.4)[0], sp(0, 0.4)[1], 0.014, 0.014, 8), lapel, "dj-btn", 0.006),
    ...[-1, 1].map((sd) => c.detail([sp(sd * 0.1, 0.4), sp(sd * 0.205, 0.4), sp(sd * 0.215, 0.16), sp(sd * 0.225, -0.08), sp(sd * 0.04, -0.06), sp(0, 0.38)], sd > 0 ? mixHex(jacket, "#000000", 0.3) : jacket, `dj-hem${sd}`, 0.01, 1)),
    ...cuffs(c, shirt),
    ...boots(c, "#0E0E14", undefined, trouser),
  ];
};

// ---- Spider-Man's suits: one body, five costumes ---------------------------------------------------------
const SP_RED = "#D62A30";
const SP_RED_D = "#8C1226";
const SP_BLUE = "#2B50C4";
const SP_BLUE_D = "#131E56";
const SP_WEB = "#4E0A1A";
const SP_BLACK = "#1C2038";
const SP_STEEL = "#C2CAD8";
const SP_STEEL_D = "#77839C";
const SP_NAVY = "#161C52";
const SP_WHITE = "#F2F4FF";
const BAG = "#C89A5C";
const BAG_D = "#8E6534";
const BAG_L = "#E4BE86";
type SpMask = { base: string; dk: string; lite: string; web: string | null; rim: number; lens: string; big: number };
const SP_MASKS: Record<"classic" | "black" | "armor" | "cosmic", SpMask> = {
  classic: { base: SP_RED, dk: SP_RED_D, lite: "#F26A6E", web: SP_WEB, rim: 0.024, lens: "#F8FAFF", big: 1 },
  black: { base: SP_BLACK, dk: "#0A0C18", lite: "#4A5890", web: null, rim: 0, lens: "#F8FAFF", big: 1.2 },
  armor: { base: SP_STEEL, dk: SP_STEEL_D, lite: "#F4F7FF", web: "#8B96AE", rim: 0.024, lens: "#F8FAFF", big: 1 },
  cosmic: { base: SP_WHITE, dk: "#A9B5DE", lite: "#FFFFFF", web: "#93A0D0", rim: 0.02, lens: "#BDE8FF", big: 1.04 },
};
const SP_LENS: Pt[] = [[0.03, 0.222], [0.05, 0.275], [0.092, 0.322], [0.142, 0.345], [0.17, 0.335], [0.168, 0.29], [0.138, 0.242], [0.085, 0.215]];
const spMood = (x: X) => (x.expr === "grit" || x.expr === "shout" ? "angry" : x.expr === "pain" ? "sad" : x.mood);
/** One eye of the mask (s 1 = screen right): the mood shapes it, a blink closes it, and it slides a little with the gaze. */
const spLens = (x: X, s: 1 | -1, big: number): Pt[] => {
  const mood = spMood(x);
  let open = 1;
  let rot = 0;
  let size = big * (1 + 0.05 * x.L.browLift);
  if (mood === "angry") {
    open = 0.6;
    rot = -5;
  } else if (mood === "wide") {
    open = 1.22;
    size *= 1.1;
  } else if (mood === "sad") {
    open = 0.82;
    rot = -24;
  } else if (mood === "smirk" && s > 0) open = 0.64;
  if (x.expr === "pain") open *= 0.6;
  // a mask has no mouth: the lenses carry what a face would (the richer sheet's expressions)
  if (x.expr === "happy" || x.expr === "laugh" || x.expr === "grin") {
    open = 0.74;
    rot = 11;
    size *= 1.03;
  } else if (x.expr === "scared") {
    open = 1.28;
    rot = -15;
    size *= 1.12;
  } else if (x.expr === "suspicious") {
    open = s > 0 ? 0.4 : 0.8;
    rot = s > 0 ? -2 : -7;
  } else if (x.expr === "disgust") {
    open = s > 0 ? 0.5 : 0.66;
    rot = 7;
  } else if (x.expr === "ooh") {
    open = 1.16;
    size *= 1.06;
  } else if (x.expr === "shout") size *= 1.1;
  open *= 1 - 0.92 * x.L.blink;
  const cx = 0.103;
  const cy = 0.28;
  const ax = Math.cos(0.68);
  const ay = Math.sin(0.68);
  const r = (rot * Math.PI) / 180;
  const gx = 0.007 * x.L.gaze[0] * s;
  const gy = 0.006 * x.L.gaze[1];
  const pts = SP_LENS.map(([px, py]) => {
    const dx = px - cx;
    const dy = py - cy;
    const al = dx * ax + dy * ay;
    const ac = (-dx * ay + dy * ax) * open;
    const ex = (al * ax - ac * ay) * size;
    const ey = (al * ay + ac * ax) * size;
    return [s * Math.max(0.014, cx + gx + ex * Math.cos(r) - ey * Math.sin(r)), cy + gy + ex * Math.sin(r) + ey * Math.cos(r)] as Pt; // (never across the nose)
  });
  return s > 0 ? pts : pts.reverse();
};
const SP_HEAD: Pt[] = [[0, 0.522], [0.075, 0.515], [0.135, 0.488], [0.178, 0.425], [0.196, 0.33], [0.194, 0.22], [0.18, 0.125], [0.155, 0.06], [0.115, 0.015], [0.06, -0.01], [0, -0.016]];
const SP_SKULL: Pt[] = [...SP_HEAD, ...mirX(SP_HEAD).slice(1, -1)];
const SP_WC: Pt = [0, 0.245];
/** Where each strand of the mask's web meets the edge of the head (from the point between the eyes). */
const SP_RAYS: Pt[] = Array.from({ length: 14 }, (_, i) => {
  const a = Math.PI / 2 + (i * Math.PI * 2) / 14;
  const d: Pt = [Math.cos(a), Math.sin(a)];
  let best = 1;
  for (let j = 0; j < SP_SKULL.length; j++) {
    const p = SP_SKULL[j];
    const q = SP_SKULL[(j + 1) % SP_SKULL.length];
    const ex = q[0] - p[0];
    const ey = q[1] - p[1];
    const den = d[0] * ey - d[1] * ex;
    if (Math.abs(den) < 1e-6) continue;
    const t = ((p[0] - SP_WC[0]) * ey - (p[1] - SP_WC[1]) * ex) / den;
    const u = ((p[0] - SP_WC[0]) * d[1] - (p[1] - SP_WC[1]) * d[0]) / den;
    if (t > 0 && u >= 0 && u <= 1 && t < best) best = t;
  }
  return [SP_WC[0] + d[0] * best * 0.95, SP_WC[1] + d[1] * best * 0.95] as Pt;
});
const SP_WEB_W = 0.0075;
/** Spider-Man's head, front view: the full mask over the head and neck, the web from between the eyes, two big lenses. */
const spHead = (c: FigureCtx, x: X, m: SpMask, neck: string): React.ReactNode[] => {
  const H = c.H;
  const nb = -HEAD_FIT.headLift - 0.03;
  const out: React.ReactNode[] = [];
  out.push(c.shape(H([[-0.088, 0.08], [0.088, 0.08], [0.098, nb + 0.03], [0.07, nb - 0.004], [0, nb - 0.012], [-0.07, nb - 0.004], [-0.098, nb + 0.03]]), neck, "sp-neck", { smoothing: 1 }));
  out.push(c.detail(H([[0.0, 0.0], [0.088, 0.04], [0.096, nb + 0.03], [0.07, nb], [0.02, nb - 0.008]]), mixHex(neck, "#05030C", 0.38), "sp-necksh", 0, 1));
  out.push(c.shape(H(SP_SKULL), m.base, "sp-head", { smoothing: 1 }));
  out.push(c.detail(H([[0.07, 0.505], [0.135, 0.48], [0.176, 0.42], [0.193, 0.33], [0.19, 0.22], [0.176, 0.125], [0.152, 0.062], [0.113, 0.018], [0.06, -0.006], [0.1, 0.04], [0.138, 0.1], [0.157, 0.2], [0.16, 0.33], [0.145, 0.42]]), m.dk, "sp-headsh", 0, 1));
  out.push(c.detail(H([[-0.15, 0.4], [-0.12, 0.46], [-0.06, 0.495], [-0.02, 0.5], [-0.08, 0.47], [-0.13, 0.42], [-0.16, 0.33], [-0.17, 0.3]]), m.lite, "sp-headhi", 0, 2));
  if (m.web) {
    SP_RAYS.forEach((e, i) => out.push(c.stroke(H([[SP_WC[0] + (e[0] - SP_WC[0]) * 0.08, SP_WC[1] + (e[1] - SP_WC[1]) * 0.08], e]), SP_WEB_W, `sp-wr${i}`, m.web!)));
    for (const [j, k] of [0.36, 0.68].entries()) {
      const ring: Pt[] = [];
      for (let i = 0; i <= SP_RAYS.length; i++) {
        const e = SP_RAYS[i % SP_RAYS.length];
        const n = SP_RAYS[(i + 1) % SP_RAYS.length];
        ring.push([SP_WC[0] + (e[0] - SP_WC[0]) * k, SP_WC[1] + (e[1] - SP_WC[1]) * k]);
        if (i < SP_RAYS.length) ring.push([SP_WC[0] + ((e[0] + n[0]) / 2 - SP_WC[0]) * k * 0.86, SP_WC[1] + ((e[1] + n[1]) / 2 - SP_WC[1]) * k * 0.86]);
      }
      // the ribbon thins toward its ends, so each ring is drawn as two halves that overlap
      const h = Math.floor(ring.length / 2);
      out.push(c.stroke(H(ring.slice(0, h + 3)), SP_WEB_W * 1.25, `sp-wk${j}a`, m.web));
      out.push(c.stroke(H(ring.slice(h - 2)), SP_WEB_W * 1.25, `sp-wk${j}b`, m.web));
    }
  }
  for (const s of [-1, 1] as const) out.push(c.detail(H(spLens(x, s, m.big)), m.lens, `sp-lens${s}`, m.rim, 1));
  return out;
};
/** Spider-Man's head in profile: the mask over the skull, nose, jaw and neck, one lens. */
const spHeadSide = (c: FigureCtx, x: X, m: SpMask, neck: string): React.ReactNode[] => {
  const H = c.H;
  const nb = -HEAD_FIT.headLift - 0.03;
  const out: React.ReactNode[] = [];
  out.push(c.shape(H([[-0.16, nb], [-0.14, 0.03], [-0.12, 0.11], [0.06, 0.1], [0.066, 0.03], [0.052, -0.02], [0.034, nb - 0.02]]), neck, "sps-neck", { smoothing: 1 }));
  out.push(c.shape(H([
    [-0.125, 0.075], [-0.172, 0.16], [-0.192, 0.28], [-0.17, 0.392], [-0.102, 0.47], [0.0, 0.5], [0.092, 0.48], [0.153, 0.428], [0.176, 0.356],
    [0.186, 0.3], [0.191, 0.262], [0.212, 0.206], [0.22, 0.176], [0.203, 0.148], [0.2, 0.105], [0.19, 0.05], [0.16, 0.008], [0.105, -0.008], [0.06, 0.02], [-0.03, 0.058],
  ]), m.base, "sps-head", { smoothing: 1 }));
  out.push(c.detail(H([[-0.125, 0.078], [-0.172, 0.16], [-0.19, 0.28], [-0.168, 0.39], [-0.12, 0.45], [-0.14, 0.33], [-0.118, 0.2], [-0.075, 0.105]]), m.dk, "sps-headsh", 0, 1));
  out.push(c.detail(H([[0.03, 0.482], [0.092, 0.466], [0.146, 0.42], [0.166, 0.36], [0.14, 0.4], [0.09, 0.446]]), m.lite, "sps-headhi", 0, 2));
  if (m.web) {
    const C0: Pt = [0.17, 0.25];
    const ends: Pt[] = [[0.12, 0.47], [0.02, 0.494], [-0.09, 0.468], [-0.162, 0.39], [-0.186, 0.28], [-0.167, 0.165], [-0.12, 0.085], [-0.02, 0.064], [0.08, 0.012], [0.165, 0.02]];
    const at = (e: Pt, k: number): Pt => [C0[0] + (e[0] - C0[0]) * k, C0[1] + (e[1] - C0[1]) * k];
    ends.forEach((e, i) => out.push(c.stroke(H([at(e, 0.2), at(e, 0.97)]), SP_WEB_W, `sps-wr${i}`, m.web!)));
    for (const [j, k] of [0.45, 0.74].entries()) {
      const ring: Pt[] = [];
      ends.forEach((e, i) => {
        ring.push(at(e, k));
        if (i < ends.length - 1) ring.push(at([(e[0] + ends[i + 1][0]) / 2, (e[1] + ends[i + 1][1]) / 2], k * 0.88));
      });
      out.push(c.stroke(H(ring), SP_WEB_W * 1.25, `sps-wk${j}`, m.web));
    }
  }
  const mood = spMood(x);
  const a = mood === "angry" ? -0.016 : mood === "wide" ? 0.012 : mood === "sad" ? 0.008 : 0;
  const open = (mood === "angry" ? 0.66 : mood === "wide" ? 1.18 : 1) * (1 - 0.92 * x.L.blink) * (x.expr === "pain" ? 0.6 : 1);
  const yc = 0.276;
  const lens = ([[0.082, 0.232 - a * 0.3], [0.104, 0.302], [0.146, 0.342 + a], [0.178, 0.334 + a * 1.4], [0.18, 0.274], [0.154, 0.228], [0.114, 0.212]] as Pt[]).map(([px, py]) => [0.13 + (px - 0.13) * m.big, yc + (py - yc) * open * m.big] as Pt);
  out.push(c.detail(H(lens), m.lens, "sps-lens", m.rim, 1));
  return out;
};
/** The paper bag: a crumpled grocery bag over the whole head, two holes torn for the eyes. The eyes behind them look
 *  around and blink, and the creases over them work as brows. */
const bagHead = (c: FigureCtx, x: X): React.ReactNode[] => {
  const H = c.H;
  const nb = -HEAD_FIT.headLift - 0.03;
  const out: React.ReactNode[] = [];
  out.push(c.shape(H([[-0.08, 0.08], [0.08, 0.08], [0.09, nb + 0.03], [0.07, nb - 0.004], [0, nb - 0.012], [-0.07, nb - 0.004], [-0.09, nb + 0.03]]), SKIN, "bg-neck", { smoothing: 1 }));
  out.push(c.detail(H([[-0.08, 0.02], [0.08, 0.02], [0.088, nb + 0.06], [-0.088, nb + 0.06]]), mixHex(SKIN, "#6A1E38", 0.35), "bg-necksh", 0, 1));
  const teeth: Pt[] = [];
  for (let i = 0; i <= 10; i++) teeth.push([0.228 - (0.456 * i) / 10, i % 2 ? -0.062 : -0.022]);
  out.push(c.shape(H([[-0.232, 0.0], [-0.24, 0.3], [-0.228, 0.56], [-0.196, 0.606], [0.196, 0.606], [0.228, 0.56], [0.24, 0.3], [0.232, 0.0], ...teeth]), BAG, "bg-bag"));
  // the folded side panel in shade, a lit strip down the other edge, the fold across the top
  out.push(c.detail(H([[0.15, 0.6], [0.196, 0.6], [0.224, 0.558], [0.235, 0.3], [0.227, 0.0], [0.224, -0.03], [0.16, -0.045], [0.17, 0.3]]), BAG_D, "bg-side", 0, 0));
  out.push(c.detail(H([[-0.226, 0.54], [-0.2, 0.585], [-0.185, 0.585], [-0.205, 0.3], [-0.2, 0.0], [-0.226, 0.0], [-0.234, 0.3]]), BAG_L, "bg-lit", 0, 0));
  out.push(c.stroke(H([[-0.2, 0.548], [0, 0.556], [0.2, 0.546]]), 0.012, "bg-fold", BAG_D));
  out.push(c.stroke(H([[0.15, 0.6], [0.17, 0.3], [0.16, -0.04]]), 0.009, "bg-edge", mixHex(BAG_D, "#000000", 0.25)));
  out.push(c.stroke(H([[-0.15, 0.5], [-0.11, 0.44], [-0.14, 0.4]]), 0.008, "bg-cr1", BAG_D));
  out.push(c.stroke(H([[-0.1, 0.13], [-0.03, 0.09], [0.05, 0.12]]), 0.008, "bg-cr2", BAG_D));
  out.push(c.stroke(H([[0.06, 0.5], [0.1, 0.47]]), 0.008, "bg-cr3", BAG_D));
  out.push(c.stroke(H([[-0.19, 0.2], [-0.15, 0.17]]), 0.008, "bg-cr4", BAG_D));
  // more paper: a dog-eared corner, a tear line by the fold, crumples low on the bag
  out.push(c.detail(H([[-0.196, 0.606], [-0.13, 0.606], [-0.15, 0.575], [-0.205, 0.565]]), BAG_L, "bg-ear", 0.007, 0));
  out.push(c.stroke(H([[0.02, 0.548], [0.04, 0.52], [0.03, 0.5]]), 0.007, "bg-tear", BAG_D));
  out.push(c.stroke(H([[0.11, 0.06], [0.14, 0.02], [0.13, -0.01]]), 0.007, "bg-cr5", BAG_D));
  out.push(c.stroke(H([[-0.17, 0.06], [-0.12, 0.03]]), 0.007, "bg-cr6", BAG_D));
  out.push(c.detail(H([[-0.05, 0.43], [0.02, 0.45], [0.06, 0.42], [-0.02, 0.405]]), mixHex(BAG, "#FFFFFF", 0.18), "bg-hi", 0, 2));
  const mood = spMood(x);
  const open = (mood === "wide" ? 1.15 : mood === "angry" ? 0.8 : 1) * (1 - 0.95 * x.L.blink) * (x.expr === "pain" ? 0.5 : 1);
  const [bi, bo] = mood === "angry" ? [-0.022, 0.016] : mood === "sad" ? [0.026, -0.018] : mood === "wide" ? [0.022, 0.026] : [0, 0];
  const lift = 0.02 * x.L.browLift;
  for (const s of [-1, 1]) {
    const ex = s * 0.092;
    const ey = 0.268;
    out.push(c.detail(H(ellipse(ex, ey, 0.062, 0.054, 14)), "#2C1C12", `bg-hole${s}`, 0.01));
    out.push(c.detail(H(ellipse(ex, ey - 0.002, 0.043, Math.max(0.004, 0.037 * open), 12)), "#FBFBF6", `bg-eye${s}`));
    if (open > 0.3) out.push(c.detail(H(ellipse(ex + 0.016 * x.L.gaze[0], ey - 0.002 + 0.012 * x.L.gaze[1] * open, 0.016, 0.016 * Math.min(1, open), 8)), "#1A1218", `bg-pup${s}`));
    // sad or angry: the torn edge of the hole droops over the eye
    if (mood === "sad") out.push(c.detail(H([[ex - s * 0.05, ey + 0.05], [ex + s * 0.062, ey + 0.05], [ex + s * 0.062, ey - 0.004], [ex - s * 0.05, ey + 0.03]]), "#2C1C12", `bg-lid${s}`));
    if (mood === "angry") out.push(c.detail(H([[ex - s * 0.055, ey + 0.05], [ex + s * 0.055, ey + 0.05], [ex + s * 0.055, ey + 0.03], [ex - s * 0.055, ey + 0.002]]), "#2C1C12", `bg-lid${s}`));
    out.push(c.stroke(H([[s * 0.035, 0.352 + bi + lift], [s * 0.095, 0.362 + (bi + bo) / 2 + lift], [s * 0.158, 0.352 + bo + lift]]), 0.014, `bg-brow${s}`, BAG_D));
  }
  // the paper creases where a mouth would be: they pull with his mood
  const ex = x.expr;
  const mY = 0.15;
  const ink = mixHex(BAG_D, "#2A1608", 0.55);
  if (ex === "shout" || mood === "wide") {
    const o = ex === "shout" ? 1.4 : 1;
    out.push(c.detail(H(ellipse(0, mY - 0.006, 0.036 * o, 0.026 * o, 12)), mixHex(BAG_D, "#3A2418", 0.45), "bg-mouth", 0.008));
  } else if (ex === "grin" || ex === "laugh" || mood === "smirk") {
    out.push(c.stroke(H([[-0.07, mY + 0.02], [-0.03, mY - 0.006], [0.03, mY - 0.008], [0.075, mY + 0.022]]), 0.017, "bg-mouth", ink));
    out.push(c.stroke(H([[0.075, mY + 0.022], [0.09, mY + 0.036]]), 0.012, "bg-dimple", ink));
  } else if (ex === "grit" || mood === "angry") {
    out.push(c.stroke(H([[-0.07, mY + 0.004], [-0.035, mY - 0.01], [0, mY + 0.004], [0.035, mY - 0.01], [0.07, mY + 0.004]]), 0.017, "bg-mouth", ink));
  } else if (ex === "pain" || mood === "sad") {
    out.push(c.stroke(H([[-0.06, mY - 0.018], [-0.02, mY + 0.006], [0.025, mY + 0.008], [0.065, mY - 0.016]]), 0.017, "bg-mouth", ink));
  } else {
    out.push(c.stroke(H([[-0.05, mY], [0, mY - 0.004], [0.05, mY + 0.002]]), 0.016, "bg-mouth", ink));
  }
  // alarmed: a bead of sweat runs down the side of the bag
  if (mood === "wide" || ex === "pain") {
    const dy = ((x.f % 40) / 40) * 0.07;
    out.push(c.detail(H([[0.205, 0.44 - dy], [0.222, 0.4 - dy], [0.226, 0.38 - dy], [0.214, 0.366 - dy], [0.2, 0.372 - dy], [0.196, 0.392 - dy]]), "#BDE6FF", "bg-sweat", 0.008, 2));
    out.push(c.detail(H([[0.204, 0.392 - dy], [0.21, 0.4 - dy], [0.206, 0.378 - dy]]), "#FFFFFF", "bg-sweathi", 0, 1));
  }
  return out;
};
const bagHeadSide = (c: FigureCtx, x: X): React.ReactNode[] => {
  const H = c.H;
  const nb = -HEAD_FIT.headLift - 0.03;
  const out: React.ReactNode[] = [];
  out.push(c.shape(H([[-0.15, nb], [-0.13, 0.03], [-0.12, 0.11], [0.06, 0.1], [0.066, 0.03], [0.052, -0.02], [0.034, nb - 0.02]]), SKIN, "bgs-neck", { smoothing: 1 }));
  const teeth: Pt[] = [];
  for (let i = 0; i <= 10; i++) teeth.push([0.24 - (0.45 * i) / 10, i % 2 ? -0.062 : -0.022]);
  out.push(c.shape(H([[-0.214, 0.0], [-0.222, 0.3], [-0.21, 0.56], [-0.18, 0.606], [0.206, 0.606], [0.24, 0.56], [0.252, 0.3], [0.244, 0.0], ...teeth]), BAG, "bgs-bag"));
  out.push(c.detail(H([[-0.208, 0.55], [-0.18, 0.6], [-0.1, 0.6], [-0.12, 0.3], [-0.11, -0.04], [-0.21, -0.03], [-0.218, 0.3]]), BAG_D, "bgs-side", 0, 0));
  out.push(c.stroke(H([[-0.1, 0.6], [-0.12, 0.3], [-0.11, -0.04]]), 0.009, "bgs-edge", mixHex(BAG_D, "#000000", 0.25)));
  out.push(c.stroke(H([[-0.09, 0.548], [0.08, 0.556], [0.23, 0.546]]), 0.012, "bgs-fold", BAG_D));
  out.push(c.stroke(H([[0.0, 0.46], [0.04, 0.41], [0.01, 0.37]]), 0.008, "bgs-cr1", BAG_D));
  out.push(c.stroke(H([[-0.02, 0.13], [0.06, 0.09], [0.13, 0.12]]), 0.008, "bgs-cr2", BAG_D));
  const mood = spMood(x);
  const open = (mood === "wide" ? 1.15 : mood === "angry" ? 0.8 : 1) * (1 - 0.95 * x.L.blink);
  const b = mood === "angry" ? -0.02 : mood === "sad" ? 0.02 : mood === "wide" ? 0.022 : 0;
  out.push(c.detail(H(ellipse(0.15, 0.268, 0.048, 0.054, 14)), "#2C1C12", "bgs-hole", 0.01));
  out.push(c.detail(H(ellipse(0.155, 0.266, 0.032, Math.max(0.004, 0.037 * open), 12)), "#FBFBF6", "bgs-eye"));
  if (open > 0.3) out.push(c.detail(H(ellipse(0.168 + 0.006 * x.L.gaze[0], 0.266 + 0.012 * x.L.gaze[1], 0.012, 0.016, 8)), "#1A1218", "bgs-pup"));
  out.push(c.stroke(H([[0.095, 0.352 - b * 0.6], [0.15, 0.362], [0.207, 0.35 + b]]), 0.014, "bgs-brow", BAG_D));
  return out;
};
/** Web lines round one limb segment: rings bowed toward its far end, one strand down the middle. */
const spWebLimb = (c: FigureCtx, a: Pt, b: Pt, r0: number, r1: number, key: string, color: string, n = 3): React.ReactNode[] => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L;
  const ny = dx / L;
  const at = (t: number, w: number): Pt => [a[0] + dx * t + nx * w, a[1] + dy * t + ny * w];
  const out: React.ReactNode[] = [c.stroke([at(0.06, 0), at(0.5, 0), at(0.94, 0)], SP_WEB_W, `${key}m`, color)];
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    const r = lerp(r0, r1, t);
    out.push(c.stroke([at(t - 0.07, -r), at(t - 0.01, -r * 0.5), at(t + 0.02, 0), at(t - 0.01, r * 0.5), at(t - 0.07, r)], SP_WEB_W * 1.3, `${key}${i}`, color));
  }
  return out;
};
/** A spider emblem at a point (s = half its height). */
const spider = (c: FigureCtx, at: Pt, s: number, color: string, key: string): React.ReactNode[] => {
  const q = (u: number, v: number): Pt => [at[0] + u * s, at[1] + v * s];
  const out: React.ReactNode[] = [c.detail(ellipse(at[0], at[1] - 0.26 * s, 0.2 * s, 0.36 * s, 10), color, `${key}ab`), c.detail(ellipse(at[0], at[1] + 0.22 * s, 0.17 * s, 0.17 * s, 8), color, `${key}hd`)];
  const legs: Pt[][] = [[[0.1, 0.25], [0.44, 0.6], [0.52, 1.0]], [[0.12, 0.14], [0.64, 0.38], [0.9, 0.72]], [[0.12, 0.0], [0.64, -0.22], [0.84, -0.7]], [[0.1, -0.1], [0.4, -0.52], [0.5, -1.08]]];
  for (const sd of [-1, 1]) legs.forEach((lg, i) => out.push(c.detail(brush(lg.map(([u, v]) => q(sd * u, v)), 0.085 * s), color, `${key}l${i}${sd}`)));
  return out;
};
/** How far across the torso the classic suit's red runs at each height (a fraction of the half-width). */
// ---- the three Spider-Men of the variants Short (December 24, 2026): the Scarlet Spider, Spider-Man Noir, Spider-Man 2099
const SC_RED = "#CC1F2B";
const SC_BLUE = "#2B52C0";
const SC_BLUE_D = "#152C78";
const SC_MASK: SpMask = { base: SC_RED, dk: "#7E0F24", lite: "#F0656A", web: null, rim: 0.026, lens: "#F8FAFF", big: 1.18 };
const NR = "#2E303D";
const NR_D = "#14151C";
const NR_COAT = "#3C4054";
const N9 = "#1A2566";
const N9_D = "#0A1038";
const N9_RED = "#E3242F";
const N9_MASK: SpMask = { base: N9, dk: N9_D, lite: "#4860C8", web: null, rim: 0, lens: N9_RED, big: 1.12 };
/** The leg on screen side sd (+1 right, -1 left). */
const legOn = (c: FigureCtx, sd: number) => ((c.S.legR.knee[0] > c.S.legL.knee[0]) === sd > 0 ? c.S.legR : c.S.legL);
const along = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
/** What is left of a polygon on the side of point p that n points to. */
const clipHalf = (pts: Pt[], p: Pt, n: Pt): Pt[] => {
  const d = (q: Pt) => (q[0] - p[0]) * n[0] + (q[1] - p[1]) * n[1];
  const out: Pt[] = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const da = d(a);
    const db = d(b);
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) out.push(along(a, b, da / (da - db)));
  });
  return out;
};
/** The Scarlet Spider (Ben Reilly): a plain red suit, a sleeveless blue hoodie with a black spider, web-shooters worn outside, a belt and ankle pouches. */
const scarletSuit = (c: FigureCtx): React.ReactNode[] => {
  const S = c.S;
  const sp = S.sp;
  const GREY = "#434A60";
  const out: React.ReactNode[] = [...physique(c, SC_RED, "#4A0A20"), ...limbLight(c, SC_RED, SC_RED, SC_RED, SC_RED), ...depthPass(c, SC_RED, SC_RED, SC_RED, SC_RED, SC_RED, "#4A0A20"), ...boots(c, SC_RED)];
  out.push(c.detail(band(c, 0.05, 0.17), GREY, "sc-belt", 0.011));
  for (const [i, u] of [-0.14, -0.05, 0.05, 0.14].entries()) out.push(c.detail([sp(u - 0.034, 0.185), sp(u + 0.034, 0.185), sp(u + 0.034, 0.04), sp(u - 0.034, 0.04)], i > 1 ? "#333A4E" : "#59617A", `sc-pouch${i}`, 0.008, 0));
  // the hoodie: cut off at the shoulders, a ragged hem above the belt
  const hem: Pt[] = [fp(c, -1.07, 0.21), fp(c, -0.65, 0.195), fp(c, -0.25, 0.215), fp(c, 0.2, 0.19), fp(c, 0.6, 0.215), fp(c, 1.07, 0.2)];
  out.push(
    c.detail([sp(-0.085, 1.045), fp(c, -1.02, 0.985), fp(c, -1.1, 0.9), fp(c, -1.06, 0.6), ...hem, fp(c, 1.06, 0.6), fp(c, 1.1, 0.9), fp(c, 1.02, 0.985), sp(0.085, 1.045)], SC_BLUE, "sc-hoodie", 0.011, 1),
    c.detail([fp(c, 0.55, 0.97), fp(c, 1.0, 0.975), fp(c, 1.08, 0.9), fp(c, 1.04, 0.6), fp(c, 1.05, 0.215), fp(c, 0.6, 0.225), fp(c, 0.68, 0.6)], SC_BLUE_D, "sc-hoodsh", 0, 1),
    c.detail([fp(c, -1.0, 0.95), fp(c, -0.84, 0.95), fp(c, -0.87, 0.6), fp(c, -0.9, 0.25), fp(c, -1.03, 0.25), fp(c, -1.04, 0.6)], "#4E78E6", "sc-hoodhi", 0, 1),
    c.stroke([sp(-0.13, 0.27), sp(-0.1, 0.42), sp(0.1, 0.42), sp(0.13, 0.27)], 0.006, "sc-pocket", SC_BLUE_D),
    ...spider(c, sp(0, 0.63), 0.2, "#0E1018", "sc-sp"),
    // the hood lying round the neck, and its two strings
    c.detail([sp(-0.1, 1.05), sp(-0.215, 0.99), sp(-0.15, 0.87), sp(0, 0.82), sp(0.15, 0.87), sp(0.215, 0.99), sp(0.1, 1.05), sp(0.085, 0.95), sp(0, 0.9), sp(-0.085, 0.95)], "#3A64D6", "sc-collar", 0.011, 1),
    c.detail([sp(0.02, 0.83), sp(0.15, 0.87), sp(0.215, 0.99), sp(0.1, 1.05), sp(0.085, 0.95), sp(0.02, 0.905)], SC_BLUE, "sc-collarsh", 0, 1),
    c.stroke([sp(-0.04, 0.9), sp(-0.052, 0.74)], 0.008, "sc-str0", "#E6EAF5"),
    c.stroke([sp(0.04, 0.9), sp(0.05, 0.76)], 0.008, "sc-str1", "#E6EAF5"),
  );
  for (const sd of [-1, 1]) {
    // the torn armholes
    const a = fp(c, sd * 1.02, 0.985);
    const b = fp(c, sd * 1.1, 0.9);
    out.push(c.detail([a, [a[0] + sd * 0.05, a[1] - 0.012], along(a, b, 0.45), [b[0] + sd * 0.045, b[1] + 0.02], b], sd > 0 ? SC_BLUE_D : SC_BLUE, `sc-torn${sd}`, 0.009, 0));
  }
  for (const k of ["armL", "armR"] as const) {
    // the web-shooter: a steel band with three cartridges
    out.push(flare(c, S[k].el, S[k].ha, 0.66, 0.93, 0.072, 0.064, "#C2CAD8", `sc-ws${k}`));
    for (const [i, t] of [0.73, 0.8, 0.87].entries()) out.push(c.stroke([[along(S[k].el, S[k].ha, t)[0] - 0.05, along(S[k].el, S[k].ha, t)[1]], [along(S[k].el, S[k].ha, t)[0] + 0.05, along(S[k].el, S[k].ha, t)[1]]], 0.007, `sc-wc${k}${i}`, "#6A7388"));
  }
  for (const k of ["legL", "legR"] as const) out.push(flare(c, S[k].knee, S[k].ankle, 0.66, 0.86, 0.088, 0.08, GREY, `sc-ank${k}`), c.detail(seg(along(S[k].knee, S[k].ankle, 0.7), along(S[k].knee, S[k].ankle, 0.83), 0.04, 0.038), "#59617A", `sc-ankp${k}`, 0.007));
  return out;
};
/** Spider-Man Noir's head: a black leather flying helmet and round goggles; the goggles' lids do the acting. */
const noirHead = (c: FigureCtx, x: X): React.ReactNode[] => {
  const H = c.H;
  const out = spHead(c, x, { base: NR, dk: NR_D, lite: "#7A8098", web: null, rim: 0, lens: NR, big: 0.01 }, "#565B70").slice(0, -2);
  out.push(
    c.stroke(H([[0, 0.52], [0, 0.37]]), 0.007, "nr-seam", "#4A4E60"),
    c.detail(H([[-0.196, 0.312], [0.196, 0.312], [0.194, 0.246], [-0.194, 0.246]]), "#4A3A2E", "nr-strap", 0.008, 0),
    c.stroke(H([[-0.16, 0.2], [-0.125, 0.05]]), 0.006, "nr-flapL", "#4A4E60"),
    c.stroke(H([[0.16, 0.2], [0.125, 0.05]]), 0.006, "nr-flapR", "#08090D"),
    c.detail(H([[-0.03, 0.292], [0.03, 0.292], [0.03, 0.264], [-0.03, 0.264]]), "#9AA0B2", "nr-bridge", 0.006, 0),
  );
  const mood = spMood(x);
  for (const s of [-1, 1] as const) {
    let top = 0.82;
    let bot = 1.2;
    let ang = 0;
    let size = 1;
    if (mood === "angry") {
      top = 0.22;
      ang = 22;
    } else if (mood === "sad") {
      top = 0.42;
      ang = -22;
    } else if (mood === "wide") {
      top = 1.2;
      size = 1.07;
    } else if (mood === "smirk" && s > 0) top = 0.28;
    if (x.expr === "happy" || x.expr === "laugh" || x.expr === "grin") {
      top = 1.2;
      bot = 0.2;
    } else if (x.expr === "scared") {
      top = 1.2;
      size = 1.1;
    } else if (x.expr === "suspicious") {
      top = s > 0 ? 0.25 : 0.5;
      bot = s > 0 ? 0.3 : 1.2;
      ang = 0;
    } else if (x.expr === "disgust") {
      top = 0.36;
      bot = 0.5;
      ang = 10;
    } else if (x.expr === "ooh") {
      top = 1.2;
      size = 1.05;
    } else if (x.expr === "pain") {
      top = 0.14;
      bot = 0.4;
      ang = -10;
    }
    const cx = s * 0.1;
    const cy = 0.278;
    const rx = 0.064 * size;
    const ry = 0.06 * size;
    const b = Math.min(bot, 1);
    top = -b + (Math.min(top, 1.2) + b) * (1 - 0.94 * x.L.blink);
    const th = (ang * Math.PI) / 180;
    let lit = ellipse(cx + 0.006 * x.L.gaze[0], cy + 0.005 * x.L.gaze[1], rx, ry, 22);
    lit = clipHalf(lit, [cx, cy + ry * top], [s * Math.sin(th), -Math.cos(th)]);
    lit = clipHalf(lit, [cx, cy - ry * bot], [0, 1]);
    out.push(c.shape(H(ellipse(cx, cy, 0.084, 0.08, 24)), "#9AA0B2", `nr-rim${s}`, { smoothing: 1, inkK: 0.6, boilAmp: 0.001 }), c.detail(H(ellipse(cx, cy, 0.066 * size, 0.062 * size, 22)), "#14161F", `nr-glass${s}`, 0, 1));
    if (lit.length > 2) out.push(c.detail(H(lit), "#E9EEF5", `nr-lit${s}`, 0, 0));
  }
  return out;
};
/** Spider-Man 2099's web cape: a short sheet of light web from the shoulders to mid-thigh, torn along the hem. */
const n9Cape = (c: FigureCtx, x: X): React.ReactNode[] => {
  const sp = c.S.sp;
  const bk = -0.2 * Math.sin((c.S.turn * Math.PI) / 180);
  const w = 0.16 * x.wind + 0.02 * x.L.sway + bk;
  const at = (u: number, t: number): Pt => {
    const p = sp(u, t);
    return [p[0] + w * (1 - t) * 0.9, p[1]];
  };
  const hem: Pt[] = [];
  for (let i = 0; i <= 8; i++) hem.push(at(0.44 - 0.11 * i, i % 2 ? -0.2 : -0.46 + 0.05 * Math.sin(i * 2.1)));
  const out: React.ReactNode[] = [c.shape([sp(-0.2, 0.99), sp(0.2, 0.99), at(0.4, 0.62), at(0.46, 0.2), ...hem, at(-0.46, 0.2), at(-0.4, 0.62)], "#8DB6F2", "n9-cape", { smoothing: 0 })];
  out.push(c.detail([at(0.2, 0.9), at(0.4, 0.62), at(0.46, 0.2), hem[0], hem[1], at(0.26, 0.2), at(0.24, 0.6)], "#4F78C8", "n9-capesh", 0, 0));
  for (const [i, u] of [-0.3, -0.1, 0.1, 0.3].entries()) out.push(c.stroke([sp(u * 0.5, 0.95), at(u, 0.4), at(u * 1.15, -0.15)], 0.006, `n9-capew${i}`, "#DCE9FF"));
  for (const [i, t] of [0.55, 0.15].entries()) out.push(c.stroke([at(-0.42, t), at(-0.2, t - 0.05), at(0, t - 0.07), at(0.2, t - 0.05), at(0.42, t)], 0.006, `n9-capec${i}`, "#DCE9FF"));
  return out;
};
/** Spider-Man 2099 (Miguel O'Hara): dark blue, the red skull-spider with long legs, fins on the forearms, talons. */
const n9Suit = (c: FigureCtx): React.ReactNode[] => {
  const S = c.S;
  const sp = S.sp;
  const out: React.ReactNode[] = [...physique(c, N9, "#05030C"), ...limbLight(c, N9, N9, N9, N9), ...depthPass(c, N9, N9, N9, N9, N9, "#05030C"), ...boots(c, N9)];
  const k = sp(0, 0.74);
  const LEGS: Pt[][] = [[[0.05, 0.8], [0.15, 0.9], [0.2, 1.0]], [[0.06, 0.76], [0.17, 0.8], [0.225, 0.7]], [[0.05, 0.7], [0.15, 0.6], [0.17, 0.44]], [[0.03, 0.66], [0.085, 0.5], [0.075, 0.3]]];
  for (const sd of [-1, 1]) LEGS.forEach((lg, i) => out.push(c.detail(brush(lg.map(([u, t]) => sp(sd * u, t)), 0.03), N9_RED, `n9-leg${i}${sd}`)));
  out.push(
    c.detail(ellipse(k[0], k[1] + 0.02, 0.062, 0.07, 14), N9_RED, "n9-skull", 0.008),
    c.detail([[k[0] - 0.04, k[1] - 0.03], [k[0] + 0.04, k[1] - 0.03], [k[0] + 0.026, k[1] - 0.09], [k[0], k[1] - 0.105], [k[0] - 0.026, k[1] - 0.09]], N9_RED, "n9-jaw", 0.008, 0),
    c.detail(ellipse(k[0] - 0.026, k[1] + 0.02, 0.016, 0.02, 8), N9_D, "n9-eyeL"),
    c.detail(ellipse(k[0] + 0.026, k[1] + 0.02, 0.016, 0.02, 8), N9_D, "n9-eyeR"),
  );
  for (const key of ["armL", "armR"] as const) {
    const A = S[key];
    const dx = A.ha[0] - A.el[0];
    const dy = A.ha[1] - A.el[1];
    const L = Math.hypot(dx, dy) || 1;
    let nx = -dy / L;
    let ny = dx / L;
    if ((along(A.el, A.ha, 0.5)[0] - S.hip[0]) * nx < 0) {
      nx = -nx;
      ny = -ny;
    }
    for (const [i, t] of [0.2, 0.42, 0.64].entries()) {
      const b0 = along(A.el, A.ha, t);
      const b1 = along(A.el, A.ha, t + 0.17);
      const tip = along(A.el, A.ha, t - 0.03);
      out.push(c.detail([[b0[0] + nx * 0.045, b0[1] + ny * 0.045], [tip[0] + nx * 0.135, tip[1] + ny * 0.135], [b1[0] + nx * 0.045, b1[1] + ny * 0.045]], "#2C3C9A", `n9-fin${key}${i}`, 0.009, 0));
    }
  }
  return out;
};
const spPanelW = (t: number) => (t >= 0.8 ? 1 : t >= 0.66 ? lerp(0.66, 1, (t - 0.66) / 0.14) : t >= 0.42 ? lerp(0.5, 0.66, (t - 0.42) / 0.24) : t >= 0.26 ? 0.5 : lerp(0.6, 0.5, (t - 0.17) / 0.09));
/** The classic red and blue suit, front view. */
const spClassic = (c: FigureCtx): React.ReactNode[] => {
  const S = c.S;
  const sp = S.sp;
  const R: Pt[] = [fp(c, 1.0, 0.93), fp(c, 1.0, 0.8), fp(c, 0.66, 0.66), fp(c, 0.5, 0.42), fp(c, 0.5, 0.26), fp(c, 0.6, 0.17)];
  const Lm: Pt[] = [fp(c, -0.6, 0.17), fp(c, -0.5, 0.26), fp(c, -0.5, 0.42), fp(c, -0.66, 0.66), fp(c, -1.0, 0.8), fp(c, -1.0, 0.93)];
  const out: React.ReactNode[] = [
    torsoShade(c, SP_BLUE, SP_BLUE_D),
    c.detail([fp(c, -0.5, 1.0), sp(-0.075, 1.05), sp(0.075, 1.05), fp(c, 0.5, 1.0), ...R, ...Lm], SP_RED, "sp-panel", 0.011, 1),
    c.detail([fp(c, 0.3, 1.0), fp(c, 0.5, 1.0), ...R, fp(c, 0.3, 0.17), fp(c, 0.27, 0.42), fp(c, 0.36, 0.66), fp(c, 0.62, 0.8)], SP_RED_D, "sp-panelsh", 0, 1),
    c.detail(band(c, 0.06, 0.17), SP_RED, "sp-belt", 0.011),
    ...physique(c, SP_RED, "#3A0A28").filter((n) => React.isValidElement(n) && !["ph-lit2", "ph-ser1-1", "ph-ser11", "ph-ser2-1", "ph-ser21"].includes(String(n.key))),
  ];
  // the web on the red: strands running down from the collar, scallops across them
  for (const [i, k] of [-0.68, -0.34, 0, 0.34, 0.68].entries()) out.push(c.stroke([0.99, 0.86, 0.7, 0.54, 0.38, 0.2].map((t) => fp(c, k * spPanelW(t) * (t > 0.95 ? 0.6 : 1), t)), SP_WEB_W, `sp-ws${i}`, SP_WEB));
  for (const [i, t] of [0.92, 0.8, 0.67, 0.54, 0.41, 0.28].entries()) {
    const w = spPanelW(t) * 0.97;
    const row: Pt[] = [];
    for (let j = -3; j <= 3; j++) {
      row.push(fp(c, (j / 3) * w, t));
      if (j < 3) row.push(fp(c, ((j + 0.5) / 3) * w, t - 0.026));
    }
    out.push(c.stroke(row.slice(0, 8), SP_WEB_W * 1.3, `sp-wa${i}`, SP_WEB), c.stroke(row.slice(5), SP_WEB_W * 1.3, `sp-wb${i}`, SP_WEB));
  }
  out.push(...limbLight(c, SP_BLUE, SP_RED, SP_RED, SP_RED), ...boots(c, SP_RED));
  for (const k of ["armL", "armR"] as const) out.push(...spWebLimb(c, S[k].sh, S[k].el, 0.075, 0.05, `sp-wu${k}`, SP_WEB, 3), ...spWebLimb(c, S[k].el, S[k].ha, 0.055, 0.038, `sp-wf${k}`, SP_WEB, 3));
  // the extra arms (behind the torso): web from where they leave the body
  S.extra.forEach((e, i) => {
    for (const [k, A] of [["L", e.L], ["R", e.R]] as const) {
      const out0: Pt = [A.sh[0] + (A.el[0] - A.sh[0]) * 0.45, A.sh[1] + (A.el[1] - A.sh[1]) * 0.45];
      out.push(...spWebLimb(c, out0, A.el, 0.062, 0.05, `sp-xu${i}${k}`, SP_WEB, 2), ...spWebLimb(c, A.el, A.ha, 0.055, 0.038, `sp-xf${i}${k}`, SP_WEB, 3));
    }
  });
  for (const k of ["legL", "legR"] as const) out.push(...spWebLimb(c, S[k].knee, S[k].ankle, 0.066, 0.042, `sp-wl${k}`, SP_WEB, 3));
  out.push(...spider(c, fp(c, 0, 0.745), 0.085, "#14101A", "sp-em"));
  return out;
};
/** A living tendril of the black suit: it grows from a point and writhes with the frame. */
const tendril = (root: Pt, deg: number, len: number, w: number, f: number, seed: number): Pt[] => {
  const n = 8;
  const Lp: Pt[] = [];
  const Rp: Pt[] = [];
  let p: Pt = root;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = (deg * Math.PI) / 180 + Math.sin(f * 0.24 + seed * 1.7 + t * 4.4) * 0.75 * t + Math.sin(f * 0.11 + seed) * 0.2;
    const r = w * (1 - t) ** 0.8 + 0.006 * (1 - t);
    Lp.push([p[0] - Math.sin(a) * r, p[1] + Math.cos(a) * r]);
    Rp.push([p[0] + Math.sin(a) * r, p[1] - Math.cos(a) * r]);
    p = [p[0] + (Math.cos(a) * len) / n, p[1] + (Math.sin(a) * len) / n];
  }
  return [...Lp, ...Rp.reverse().slice(1)]; // (it ends in a point)
};
/** The black suit, front view: the big white spider across the chest, white patches on the backs of the hands. */
const spBlack = (c: FigureCtx): React.ReactNode[] => {
  const S = c.S;
  const W = "#F4F6FF";
  const out: React.ReactNode[] = [...physique(c, SP_BLACK, "#05030C"), ...limbLight(c, SP_BLACK, SP_BLACK, SP_BLACK, SP_BLACK), ...boots(c, SP_BLACK)];
  out.push(c.detail([fp(c, 0, 0.9), fp(c, 0.2, 0.8), fp(c, 0.15, 0.66), fp(c, 0, 0.5), fp(c, -0.15, 0.66), fp(c, -0.2, 0.8)], W, "bk-body", 0, 1));
  const legs: [number, number][][] = [[[0.1, 0.84], [0.5, 0.93], [0.98, 0.86]], [[0.12, 0.78], [0.6, 0.78], [1.0, 0.66]], [[0.12, 0.7], [0.6, 0.6], [0.96, 0.42]], [[0.08, 0.62], [0.42, 0.46], [0.66, 0.26]]];
  for (const sd of [-1, 1]) legs.forEach((lg, i) => out.push(c.detail(brush(lg.map(([u, t]) => fp(c, sd * u, t)), 0.034), W, `bk-leg${i}${sd}`)));
  for (const k of ["armL", "armR"] as const) {
    const A = S[k];
    const m = (t: number): Pt => [A.ha[0] + (A.tip[0] - A.ha[0]) * t, A.ha[1] + (A.tip[1] - A.ha[1]) * t];
    out.push(c.detail(seg(m(0.05), m(0.8), 0.034, 0.03), W, `bk-hand${k}`, 0, 1));
  }
  // (no blue sheen: on a flat black card the glints read as marks on the suit)
  return out;
};
/** The silver Spider-Armor, front view: plates over the chest, shoulders, forearms and shins. x.wind 0..1 cracks it. */
const spArmor = (c: FigureCtx, x: X): React.ReactNode[] => {
  const S = c.S;
  const sp = S.sp;
  const hi = "#F4F7FF";
  const out: React.ReactNode[] = [
    ...physique(c, SP_STEEL, "#1A2040"),
    ...limbLight(c, SP_STEEL, SP_STEEL, SP_STEEL, SP_STEEL),
    c.detail([sp(-0.11, 1.05), sp(0.11, 1.05), sp(0.09, 0.965), sp(-0.09, 0.965)], SP_STEEL_D, "ar-col", 0.012, 1),
    ln(c, [fp(c, -0.98, 0.62), fp(c, -0.5, 0.56), fp(c, 0, 0.6), fp(c, 0.5, 0.56), fp(c, 0.98, 0.62)], 0.012, "ar-plate"),
    ...belt(c, SP_STEEL_D, "#4E5A78"),
    ...boots(c, SP_STEEL_D),
  ];
  for (const k of ["legL", "legR"] as const) {
    out.push(flare(c, S[k].knee, S[k].ankle, 0.14, 0.8, 0.098, 0.074, SP_STEEL, `ar-shin${k}`), kneeOf(c, k, SP_STEEL_D, 0.075, 0.08));
    out.push(streak(c, S[k].knee, S[k].ankle, 0.2, 0.7, 0.05, 0.02, hi, `ar-shl${k}`));
  }
  for (const k of ["armL", "armR"] as const) {
    const A = S[k];
    out.push(flare(c, A.el, A.ha, 0.1, 0.92, 0.086, 0.066, SP_STEEL, `ar-gaunt${k}`));
    out.push(c.detail(ellipse(A.el[0], A.el[1], 0.058, 0.058, 10), SP_STEEL_D, `ar-el${k}`, 0.011));
    out.push(c.detail(ellipse(A.sh[0], A.sh[1] + 0.01, 0.135, 0.11, 12), SP_STEEL, `ar-pad${k}`, 0.013));
    out.push(c.detail(ellipse(A.sh[0] - 0.04, A.sh[1] + 0.045, 0.05, 0.026, 8), hi, `ar-padhi${k}`));
    out.push(c.detail(ellipse(A.sh[0] + 0.045, A.sh[1] - 0.03, 0.06, 0.05, 8), SP_STEEL_D, `ar-padsh${k}`));
  }
  out.push(...spider(c, fp(c, 0, 0.75), 0.125, "#14101A", "ar-em"));
  // bullet dents and cracks, spreading from the chest
  const k = Math.max(0, Math.min(1, x.wind));
  if (k > 0) {
    const cracks: [number, number][][] = [
      [[0.34, 0.74], [0.5, 0.82], [0.62, 0.8], [0.8, 0.88]],
      [[0.34, 0.74], [0.2, 0.62], [0.26, 0.5], [0.1, 0.4]],
      [[0.34, 0.74], [0.5, 0.62], [0.74, 0.6], [0.86, 0.48]],
      [[-0.4, 0.5], [-0.2, 0.56], [-0.1, 0.7], [0.1, 0.72]],
      [[-0.4, 0.5], [-0.56, 0.4], [-0.5, 0.26], [-0.66, 0.2]],
      [[-0.4, 0.5], [-0.6, 0.62], [-0.56, 0.78], [-0.8, 0.86]],
      [[0.1, 0.4], [0.2, 0.3], [0.08, 0.22]],
      [[0.26, 0.5], [0.5, 0.4], [0.6, 0.26]],
    ];
    cracks.forEach((cr, i) => {
      const g = Math.max(0, Math.min(1, k * cracks.length * 0.8 - i * 0.7));
      if (g <= 0) return;
      const pts = cr.map(([u, t]) => fp(c, u, t));
      const cut = Math.max(2, Math.ceil(g * pts.length));
      out.push(c.detail(brush(pts.slice(0, cut), 0.014), "#14101A", `ar-crack${i}`));
    });
    for (const [i, [u, t]] of ([[0.34, 0.74], [-0.4, 0.5]] as [number, number][]).entries()) {
      if (k < 0.08 + i * 0.3) continue;
      const p = fp(c, u, t);
      out.push(c.detail(starburst(p[0], p[1], 0.022, 0.05, 7, `dent${i}`), "#14101A", `ar-dent${i}`));
    }
  }
  return out;
};
const SP_STARS: [number, number, number][] = [[-0.62, 0.5, 1], [0.5, 0.46, 0.7], [0.08, 0.4, 0.8], [-0.3, 0.3, 0.6], [0.56, 0.28, 1], [-0.7, 0.2, 0.7], [0.22, 0.16, 0.9], [-0.1, 0.08, 0.6], [0.7, 0.1, 0.6], [-0.42, 0.06, 0.8]];
const spStar = (c: FigureCtx, p: Pt, r: number, f: number, i: number, key: string): React.ReactNode => {
  const k = r * (0.72 + 0.28 * Math.sin(f * 0.28 + i * 2.1));
  return c.detail([[p[0], p[1] + k], [p[0] + k * 0.28, p[1] + k * 0.28], [p[0] + k, p[1]], [p[0] + k * 0.28, p[1] - k * 0.28], [p[0], p[1] - k], [p[0] - k * 0.28, p[1] - k * 0.28], [p[0] - k, p[1]], [p[0] - k * 0.28, p[1] + k * 0.28]], "#EAF6FF", key);
};
const limbStars = (c: FigureCtx, a: Pt, b: Pt, f: number, key: string, n: number): React.ReactNode[] =>
  Array.from({ length: n }, (_, i) => {
    const t = (i + 0.6) / (n + 0.4);
    const off = (i % 2 ? 1 : -1) * 0.03;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const L = Math.hypot(dx, dy) || 1;
    return spStar(c, [a[0] + dx * t - (dy / L) * off, a[1] + dy * t + (dx / L) * off], 0.017, f, i + key.length, `${key}${i}`);
  });
/** The Captain Universe suit, front view: white head, shoulders and chest with the web on them, a field of stars below. */
const spCosmic = (c: FigureCtx, x: X): React.ReactNode[] => {
  const S = c.S;
  const sp = S.sp;
  const web = SP_MASKS.cosmic.web!;
  const out: React.ReactNode[] = [
    ...physique(c, SP_NAVY, "#05030C").filter((n) => React.isValidElement(n) && String(n.key) !== "ph-lit1"),
    ...limbLight(c, SP_NAVY, SP_WHITE, SP_NAVY, SP_WHITE),
    c.detail([fp(c, -0.5, 1.0), sp(-0.075, 1.05), sp(0.075, 1.05), fp(c, 0.5, 1.0), fp(c, 1.0, 0.93), fp(c, 1.0, 0.74), fp(c, 0.6, 0.64), fp(c, 0.25, 0.59), fp(c, 0, 0.57), fp(c, -0.25, 0.59), fp(c, -0.6, 0.64), fp(c, -1.0, 0.74), fp(c, -1.0, 0.93)], SP_WHITE, "cs-yoke", 0.011, 1),
    c.detail([fp(c, 0.36, 1.0), fp(c, 0.5, 1.0), fp(c, 1.0, 0.93), fp(c, 1.0, 0.74), fp(c, 0.6, 0.64), fp(c, 0.36, 0.605), fp(c, 0.5, 0.78)], SP_MASKS.cosmic.dk, "cs-yokesh", 0, 1),
    ...boots(c, SP_WHITE),
  ];
  for (const [i, k] of [-0.66, -0.33, 0, 0.33, 0.66].entries()) out.push(c.stroke([0.99, 0.88, 0.76, 0.63].map((t) => fp(c, k * (t > 0.95 ? 0.6 : 1), t + (t < 0.7 ? Math.abs(k) * 0.07 : 0))), SP_WEB_W, `cs-ws${i}`, web));
  for (const [i, t] of [0.9, 0.78].entries()) {
    const row: Pt[] = [];
    for (let j = -3; j <= 3; j++) {
      row.push(fp(c, (j / 3) * 0.97, t));
      if (j < 3) row.push(fp(c, (j + 0.5) / 3, t - 0.026));
    }
    out.push(c.stroke(row.slice(0, 8), SP_WEB_W * 1.3, `cs-wa${i}`, web), c.stroke(row.slice(5), SP_WEB_W * 1.3, `cs-wb${i}`, web));
  }
  for (const k of ["armL", "armR"] as const) {
    const A = S[k];
    out.push(c.detail(ellipse(A.sh[0], A.sh[1] + 0.012, 0.1, 0.085, 10), SP_WHITE, `cs-cap${k}`, 0.011));
    out.push(...limbStars(c, A.sh, A.el, x.f, `cs-as${k}`, 2));
    out.push(flare(c, A.el, A.ha, 0.02, 0.12, 0.078, 0.072, SP_WHITE, `cs-cuff${k}`));
  }
  for (const k of ["legL", "legR"] as const) {
    out.push(...limbStars(c, S[k].hip, S[k].knee, x.f, `cs-ls${k}`, 3));
    out.push(flare(c, S[k].knee, S[k].ankle, 0.04, 0.16, 0.095, 0.088, SP_WHITE, `cs-bt${k}`));
  }
  SP_STARS.forEach(([u, t, r], i) => out.push(spStar(c, fp(c, u, t), 0.02 * r, x.f, i, `cs-st${i}`)));
  out.push(...spider(c, fp(c, 0, 0.79), 0.08, SP_NAVY, "cs-em"));
  return out;
};

// ---- an original cast (our own characters): Kite the rooftop glider, Dr. Vell, Gus the engineer
const KITE_FACE: HeroFace = { skin: "#C98C62", iris: "#E8A21E", brow: "#17131F", hair: "spike", hairColor: "#1C1A2C", hairLite: "#4E6CB0", hairDark: "#0A0912", jaw: 0.45, curl: false };
const VELL_FACE: HeroFace = { skin: "#EEC6A6", iris: "#3E9A6A", brow: "#7A2E1C", hair: "mane", hairColor: "#B04A2A", hairLite: "#F09A5A", hairDark: "#6A2414", jaw: 0.15, curl: false, age: 0.25 };
const GUS_FACE: HeroFace = { skin: "#8E5C40", iris: "#2A1A12", brow: "#140C0A", hair: "none", hairColor: "#140C0A", hairLite: "#4A3A36", jaw: 0.95, curl: false, beard: "#1E1412", age: 0.3 };
const K_TEAL = "#10A8A2";
const K_DEEP = "#0B6E78";
const K_ORANGE = "#F47B20";
const K_NAVY = "#1B2748";
const V_COAT = "#F4C534";
const V_COAT_SH = "#D49A1E";
const G_DENIM = "#3B62B0";
const G_DENIM_SH = "#2A478A";
const G_SHIRT = "#EFE6D2";
const closed = (pts: Pt[]): Pt[] => [...pts, pts[0]];
const NEW_CAST: Pick<Record<HeroWho, Def>, "kite" | "vell" | "gus"> = {
  // Kite: a rooftop courier who glides. Teal flight suit, orange scarf and gloves, goggles up on the forehead, a kite on the chest.
  kite: {
    h: 0.96,
    arms: [13, 13],
    stance: { legR: [9, 0], legL: [-9, 0] },
    look: { kind: "civ", torso: K_TEAL, arm: K_TEAL, fore: K_ORANGE, hand: K_ORANGE, leg: K_NAVY, shin: K_ORANGE, foot: K_ORANGE, skin: KITE_FACE.skin, hair: KITE_FACE.skin, hairStyle: "bald", build: 0.95, shade: "#0A3A5A", ...HEAD_FIT },
    gc: "#FFC85A",
    under: (c, x) => {
      // the scarf's two tails stream off his right shoulder; the wind lifts and lengthens them
      const n = c.S.neck;
      const t = x.f * 0.21;
      const w = Math.max(0, x.wind);
      const wv = (ph: number, a = 1) => Math.sin(t + ph) * 0.035 * a * (1 + 1.8 * w);
      const len = 0.42 + 0.3 * w;
      const drop = 0.34 * (1 - Math.min(1, w));
      const sw = x.L.sway * 0.03;
      return [
        c.shape(brush([[n[0] + 0.05, n[1] - 0.03], [n[0] + 0.2 + sw, n[1] - 0.02 - drop * 0.3 + wv(0)], [n[0] + 0.2 + len * 0.6 + sw, n[1] - 0.05 - drop * 0.7 + wv(1.1, 1.4)], [n[0] + 0.2 + len + sw, n[1] - 0.02 - drop + wv(2.3, 1.8)]], 0.1), K_ORANGE, "scarfA", { smoothing: 2 }),
        c.shape(brush([[n[0] + 0.05, n[1] - 0.06], [n[0] + 0.17 + sw, n[1] - 0.1 - drop * 0.4 + wv(1.7)], [n[0] + 0.15 + len * 0.5 + sw, n[1] - 0.17 - drop * 0.8 + wv(2.9, 1.4)], [n[0] + 0.12 + len * 0.86 + sw, n[1] - 0.2 - drop * 1.1 + wv(4.0, 1.8)]], 0.085), mixHex(K_ORANGE, "#7A1A10", 0.35), "scarfB", { smoothing: 2 }),
      ];
    },
    over: (c) => {
      const sp = c.S.sp;
      const e = fp(c, 0, 0.7);
      const kite: Pt[] = [[e[0], e[1] + 0.115], [e[0] + 0.075, e[1] + 0.02], [e[0], e[1] - 0.13], [e[0] - 0.075, e[1] + 0.02]];
      return [
        torsoShade(c, K_TEAL, "#0A2A5A"),
        ...physique(c, K_DEEP, "#0A2A5A").slice(0, 2),
        ...limbLight(c, K_NAVY, K_ORANGE, K_TEAL, K_ORANGE),
        // dark side panels, and a seam line down each
        ...[-1, 1].map((sd) => c.detail([fp(c, sd * 0.98, 0.84), fp(c, sd * 0.62, 0.8), fp(c, sd * 0.5, 0.2), fp(c, sd * 0.98, 0.2)], K_DEEP, `kt-side${sd}`, 0.008, 1)),
        // shoulder yoke in navy with an orange piping line
        c.detail([sp(-0.25, 0.93), sp(-0.08, 1.03), sp(0.08, 1.03), sp(0.25, 0.93), sp(0.12, 0.86), sp(0, 0.83), sp(-0.12, 0.86)], K_NAVY, "kt-yoke", 0.01, 1),
        c.stroke([sp(-0.24, 0.9), sp(-0.12, 0.84), sp(0, 0.81), sp(0.12, 0.84), sp(0.24, 0.9)], 0.011, "kt-pipe", K_ORANGE),
        // the kite: orange diamond, cream cross spars, a little tail
        c.detail(kite, K_ORANGE, "kt-kite", 0.012, 0),
        c.detail([kite[0], kite[1], kite[2]], mixHex(K_ORANGE, "#7A1A10", 0.3), "kt-kitesh", 0, 0),
        c.stroke([kite[0], kite[2]], 0.008, "kt-spar1", "#FFF1D0"),
        c.stroke([kite[3], kite[1]], 0.008, "kt-spar2", "#FFF1D0"),
        c.stroke([kite[2], [e[0] + 0.03, e[1] - 0.18], [e[0] - 0.02, e[1] - 0.22], [e[0] + 0.025, e[1] - 0.26]], 0.008, "kt-tail", "#FFF1D0"),
        // the scarf wrapped at the collar, a knot on his right
        c.detail([sp(-0.13, 1.06), sp(0.13, 1.06), sp(0.15, 0.97), sp(0, 0.93), sp(-0.15, 0.97)], K_ORANGE, "kt-wrap", 0.012, 2),
        c.stroke([sp(-0.1, 1.0), sp(0, 0.97), sp(0.1, 1.0)], 0.007, "kt-wrapf", mixHex(K_ORANGE, "#7A1A10", 0.4)),
        c.detail(ellipse(sp(0.13, 0.99)[0], sp(0.13, 0.99)[1], 0.038, 0.034, 10), mixHex(K_ORANGE, "#FFFFFF", 0.15), "kt-knot", 0.01),
        // harness: a strap across the chest to a pouch on the belt
        ...belt(c, K_NAVY, "#FFC85A"),
        c.detail([sp(0.09, 0.17), sp(0.17, 0.17), sp(0.17, 0.02), sp(0.09, 0.02)], "#8A4A1E", "kt-pouch", 0.01, 1),
        c.stroke([sp(0.1, 0.11), sp(0.16, 0.11)], 0.007, "kt-pouchf", "#FFC85A"),
        // knee pads, boots with a turned cuff, glove cuffs
        ...(["legL", "legR"] as const).map((k) => c.detail(ellipse(c.S[k].knee[0], c.S[k].knee[1], 0.062, 0.07, 10), "#FFC85A", `kt-kn${k}`, 0.011)),
        ...boots(c, K_ORANGE, "#FFF1D0"),
        ...cuffs(c, "#FFF1D0"),
      ];
    },
    top: (c, x) => {
      const lens = (sd: number) => ellipse(sd * 0.078, 0.418, 0.058, 0.042, 12);
      return [
        ...drawHeroFront(c, heroFace(KITE_FACE, { ...x, glow: 0 }, "#FFC85A", "#FFFFFF")),
        // flight goggles pushed up on the forehead
        c.detail(c.H([[-0.172, 0.43], [0.172, 0.43], [0.172, 0.395], [-0.172, 0.395]]), K_NAVY, "kt-strap", 0.008, 1),
        ...[-1, 1].flatMap((sd) => [
          c.detail(c.H(lens(sd)), "#2A3152", `kt-rim${sd}`, 0.012),
          c.detail(c.H(ellipse(sd * 0.078, 0.418, 0.042, 0.029, 12)), "#8FE3F2", `kt-lens${sd}`, 0.006),
          c.detail(c.H([[sd * 0.078 - 0.03, 0.432], [sd * 0.078 - 0.008, 0.438], [sd * 0.078 - 0.022, 0.41]]), "#FFFFFF", `kt-glint${sd}`, 0, 1),
        ]),
        c.detail(c.H([[-0.022, 0.428], [0.022, 0.428], [0.022, 0.408], [-0.022, 0.408]]), "#2A3152", "kt-bridge", 0.006, 1),
      ];
    },
  },
  // Dr. Mara Vell: runs the lab. Mustard lab coat over a teal roll-neck, round glasses, auburn hair, an ID badge.
  vell: {
    h: 0.94,
    arms: [8, 8],
    stance: { legR: [6, 1], legL: [-6, -1] },
    look: { kind: "civ", torso: V_COAT, arm: V_COAT, fore: V_COAT, hand: VELL_FACE.skin, leg: "#3A2A4E", shin: "#3A2A4E", foot: "#1E1626", skin: VELL_FACE.skin, hair: VELL_FACE.skin, hairStyle: "bald", build: 0.8, shade: "#7A4A1E", ...HEAD_FIT },
    gc: "#8FE3F2",
    over: (c) => {
      const sp = c.S.sp;
      return [
        torsoShade(c, V_COAT, "#7A3A1E"),
        // the roll-neck in the coat's V
        c.detail([sp(-0.1, 1.04), sp(0.1, 1.04), sp(0.035, 0.52), sp(-0.035, 0.52)], "#12908C", "vl-knit", 0.01, 0),
        c.detail([sp(-0.085, 1.07), sp(0.085, 1.07), sp(0.09, 0.98), sp(-0.09, 0.98)], "#17B0AA", "vl-roll", 0.01, 2),
        ...[0.9, 0.8, 0.7, 0.6].map((t, i) => c.stroke([sp(-0.06 * (t - 0.4) * 2, t), sp(0.06 * (t - 0.4) * 2, t)], 0.005, `vl-rib${i}`, "#0B6E6E")),
        // lapels, and the coat fronts hanging to mid-thigh
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.1, 1.05), sp(sd * 0.23, 0.97), sp(sd * 0.2, 0.84), sp(sd * 0.035, 0.52)], sd > 0 ? V_COAT_SH : mixHex(V_COAT, "#FFFFFF", 0.2), `vl-lapel${sd}`, 0.01, 0)),
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.035, 0.52), sp(sd * 0.212, 0.52), sp(sd * 0.225, 0.12), sp(sd * 0.25, -0.42), sp(sd * 0.014, -0.4), sp(sd * 0.006, 0.12)], sd > 0 ? V_COAT_SH : V_COAT, `vl-front${sd}`, 0.01, 1)),
        ...[0.42, 0.26, 0.1].map((t, i) => c.detail(ellipse(sp(-0.03, t)[0], sp(-0.03, t)[1], 0.012, 0.012, 6), "#7A3A1E", `vl-btn${i}`, 0.005)),
        // breast pocket with a pen and a pipette, the ID badge on a clip, hip pockets
        c.detail([sp(-0.19, 0.76), sp(-0.1, 0.76), sp(-0.1, 0.64), sp(-0.19, 0.64)], V_COAT_SH, "vl-pocket", 0.007, 0),
        c.stroke([sp(-0.165, 0.82), sp(-0.165, 0.71)], 0.012, "vl-pen1", "#D83A5A"),
        c.stroke([sp(-0.135, 0.8), sp(-0.135, 0.71)], 0.012, "vl-pen2", "#17B0AA"),
        c.detail([sp(0.09, 0.74), sp(0.19, 0.74), sp(0.19, 0.6), sp(0.09, 0.6)], "#F6F8FC", "vl-badge", 0.008, 0),
        c.detail([sp(0.105, 0.72), sp(0.14, 0.72), sp(0.14, 0.66), sp(0.105, 0.66)], "#C98C62", "vl-badgeph", 0.004, 0),
        c.stroke([sp(0.15, 0.71), sp(0.18, 0.71)], 0.006, "vl-badgel1", "#3A2A4E"),
        c.stroke([sp(0.15, 0.68), sp(0.175, 0.68)], 0.006, "vl-badgel2", "#3A2A4E"),
        c.stroke([sp(0.105, 0.63), sp(0.18, 0.63)], 0.006, "vl-badgel3", "#17B0AA"),
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.09, 0.04), sp(sd * 0.2, 0.04), sp(sd * 0.205, -0.1), sp(sd * 0.095, -0.1)], V_COAT_SH, `vl-hip${sd}`, 0.007, 0)),
        ...boots(c, "#1E1626", "#5A4A6E"),
      ];
    },
    top: (c, x) => [
      ...drawHeroFront(c, heroFace(VELL_FACE, { ...x, glow: 0 }, "#8FE3F2", "#FFFFFF")),
      // round glasses
      ...[-1, 1].flatMap((sd) => [
        c.detail(c.H(ellipse(sd * 0.086, 0.262, 0.062, 0.058, 14)), "rgba(190,236,255,0.22)", `vl-glass${sd}`, 0),
        c.stroke(c.H(closed(ellipse(sd * 0.086, 0.262, 0.062, 0.058, 14))), 0.012, `vl-rim${sd}`, "#3A2A4E"),
        c.stroke(c.H([[sd * 0.148, 0.268], [sd * 0.185, 0.285]]), 0.01, `vl-arm${sd}`, "#3A2A4E"),
      ]),
      c.stroke(c.H([[-0.026, 0.27], [0, 0.282], [0.026, 0.27]]), 0.01, "vl-bridge", "#3A2A4E"),
    ],
  },
  // Gus: the engineer who builds the gear. Big, bearded, denim overalls over a cream shirt with rolled sleeves, a green cap.
  gus: {
    h: 1.08,
    arms: [20, 20],
    stance: { legR: [11, 0], legL: [-11, 0] },
    look: { kind: "civ", torso: G_SHIRT, arm: G_SHIRT, fore: GUS_FACE.skin, hand: GUS_FACE.skin, leg: G_DENIM, shin: G_DENIM, foot: "#5A3A22", skin: GUS_FACE.skin, hair: GUS_FACE.skin, hairStyle: "bald", build: 1.27, shade: "#3A2A4A", ...HEAD_FIT },
    gc: "#FFC85A",
    over: (c) => {
      const sp = c.S.sp;
      return [
        torsoShade(c, G_SHIRT, "#5A4A6A"),
        ...limbLight(c, G_DENIM, G_DENIM, G_SHIRT, GUS_FACE.skin),
        // shirt placket and collar
        c.stroke([sp(0, 1.0), sp(0, 0.78)], 0.008, "gs-placket", "#B8AC94"),
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.02, 1.04), sp(sd * 0.14, 1.02), sp(sd * 0.08, 0.92)], "#FBF6EA", `gs-collar${sd}`, 0.009, 0)),
        // the bib, its straps and brass buttons, a chest pocket with a pencil and a ruler
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.2, 1.0), sp(sd * 0.13, 1.02), sp(sd * 0.1, 0.72), sp(sd * 0.17, 0.72)], G_DENIM_SH, `gs-strap${sd}`, 0.01, 0)),
        c.detail([sp(-0.19, 0.76), sp(0.19, 0.76), sp(0.215, 0.3), sp(0.2, 0.02), sp(-0.2, 0.02), sp(-0.215, 0.3)], G_DENIM, "gs-bib", 0.012, 1),
        c.detail([sp(0.08, 0.74), sp(0.185, 0.74), sp(0.21, 0.3), sp(0.195, 0.04), sp(0.1, 0.04), sp(0.12, 0.3)], G_DENIM_SH, "gs-bibsh", 0, 1),
        ...[-1, 1].map((sd) => c.detail(ellipse(sp(sd * 0.15, 0.72)[0], sp(sd * 0.15, 0.72)[1], 0.02, 0.02, 8), "#E8B23C", `gs-btn${sd}`, 0.007)),
        c.detail([sp(-0.09, 0.66), sp(0.09, 0.66), sp(0.085, 0.46), sp(-0.085, 0.46)], G_DENIM_SH, "gs-pocket", 0.008, 0),
        c.stroke([sp(-0.085, 0.63), sp(0.085, 0.63)], 0.005, "gs-stitch", "#E8B23C"),
        c.stroke([sp(-0.045, 0.73), sp(-0.045, 0.6)], 0.014, "gs-pencil", "#F4C534"),
        c.stroke([sp(0.03, 0.75), sp(0.03, 0.6)], 0.02, "gs-ruler", "#D8DCE6"),
        // waist seam, hip pockets, a rag hanging from the back pocket
        c.stroke([sp(-0.2, 0.2), sp(0.2, 0.2)], 0.006, "gs-waist", "#E8B23C"),
        ...[-1, 1].map((sd) => c.stroke([sp(sd * 0.2, 0.18), sp(sd * 0.12, 0.14), sp(sd * 0.1, 0.03)], 0.006, `gs-hip${sd}`, "#E8B23C")),
        c.detail([sp(0.2, 0.14), sp(0.27, 0.12), sp(0.285, -0.14), sp(0.24, -0.1), sp(0.21, -0.16)], "#D83A3A", "gs-rag", 0.009, 1),
        // turn-ups and work boots
        ...(["legL", "legR"] as const).map((k) => c.detail(seg([c.S[k].ankle[0], c.S[k].ankle[1] + 0.1], [c.S[k].ankle[0], c.S[k].ankle[1] + 0.02], 0.062, 0.066), "#6E8FD0", `gs-turn${k}`, 0.009, 0)),
        ...boots(c, "#5A3A22", "#8A5A32"),
      ];
    },
    top: (c, x) => [
      ...drawHeroFront(c, heroFace(GUS_FACE, { ...x, glow: 0 }, "#FFC85A", "#FFFFFF")),
      // the cap: crown, front panel, brim
      c.shape(c.H([[-0.178, 0.36], [-0.17, 0.45], [-0.11, 0.515], [0, 0.535], [0.11, 0.515], [0.17, 0.45], [0.178, 0.36]]), "#3E8E4E", "gs-cap", { smoothing: 2 }),
      c.detail(c.H([[-0.075, 0.37], [-0.07, 0.48], [0, 0.5], [0.07, 0.48], [0.075, 0.37]]), "#F4F0E2", "gs-capfront", 0.008, 2),
      c.detail(c.H([[-0.028, 0.445], [0.028, 0.445], [0, 0.4]]), "#D83A3A", "gs-capmark", 0.005, 0),
      c.shape(c.H([[-0.2, 0.372], [-0.15, 0.335], [0, 0.318], [0.15, 0.335], [0.2, 0.372], [0.12, 0.385], [0, 0.39], [-0.12, 0.385]]), "#2E6E3C", "gs-brim", { smoothing: 2 }),
    ],
  },
};

// ---- The supporting cast of the Spider-Man variants Short (December 24, 2026): people in ordinary clothes. Each is told apart at a
// glance by height, build, hair and one thing only he has. `civ` = a shirt under an open jacket, a waistcoat, or a long coat.
const PETER_FACE: HeroFace = { skin: "#F0C09A", iris: "#6A4A2A", brow: "#4A2E18", hair: "super", hairColor: "#6A4424", hairLite: "#A87A48", hairDark: "#3A2412", jaw: 0.45, curl: false };
const MAY_FACE: HeroFace = { skin: "#EFC8AE", iris: "#5A6A8A", brow: "#A8A8B4", hair: "super", hairColor: "#C8C8D2", hairLite: "#F4F4FA", hairDark: "#8A8A98", jaw: 0.12, curl: false, age: 0.85 };
const VULT_FACE: HeroFace = { skin: "#C6CCBE", iris: "#D8C84A", brow: "#5A6058", hair: "none", hairColor: "#C6CCBE", hairLite: "#E8ECE0", jaw: 0.1, curl: false, pointEars: true, age: 0.7 };
const GOB_FACE: HeroFace = { skin: "#7CBF4E", iris: "#F4D21E", brow: "#2A4A1A", hair: "none", hairColor: "#7CBF4E", hairLite: "#B4E48A", jaw: 0.15, curl: false, pointEars: true, age: 0.5, sclera: "#F8F0A0" };
const MIG_FACE: HeroFace = { skin: "#C98A5E", iris: "#5A3A22", brow: "#1A1210", hair: "spike", hairColor: "#1E1614", hairLite: "#5A4A48", hairDark: "#0A0606", jaw: 0.7, curl: false };
const STONE_FACE: HeroFace = { skin: "#E8BC9C", iris: "#5A6A7A", brow: "#8A8A94", hair: "slick", hairColor: "#9A9AA6", hairLite: "#DADAE4", hairDark: "#5A5A66", locks: 0.05, jaw: 0.95, curl: false, age: 0.6 };
const DELG_FACE: HeroFace = { skin: "#E2B090", iris: "#3A2A1E", brow: "#2A1E18", hair: "none", hairColor: "#E2B090", hairLite: "#F4D0B4", jaw: 0.3, curl: false, age: 0.3, beard: "#2A1E18", shades: "#1C2028" };
type CivOpt = { jk: string; shirt: string; legs: string; shoes: string; tie?: string; h?: number; build?: number; /** shirt sleeves: a waistcoat */ vest?: boolean; /** the jacket hangs to mid-thigh: a lab coat or an overcoat */ long?: boolean; skirt?: string; extra?: Layer; head?: Layer };
const civ = (f: HeroFace, o: CivOpt): Def => ({
  h: o.h ?? 1,
  arms: [9, 9],
  stance: { legR: [7, 1], legL: [-7, -1] },
  look: { kind: "civ", torso: o.jk, arm: o.vest ? o.shirt : o.jk, fore: o.vest ? o.shirt : o.jk, hand: f.skin, leg: o.legs, shin: o.legs, foot: o.shoes, skin: f.skin, hair: f.skin, hairStyle: "bald", build: o.build ?? 0.92, shade: "#2A2040", rich: true, ...(o.skirt ? { skirt: o.skirt } : {}), ...HEAD_FIT },
  under: (c) => {
    if (isSide(c) || !o.long) return [];
    const sp = c.S.sp;
    const r = coatKnee(c, 1);
    const l = coatKnee(c, -1);
    return [c.shape([sp(-0.2, 0.9), sp(0.2, 0.9), sp(0.236, 0.08), [r[0] + 0.16, r[1] + 0.04], [(r[0] + l[0]) / 2, (r[1] + l[1]) / 2], [l[0] - 0.16, l[1] + 0.04], sp(-0.236, 0.08)], mixHex(o.jk, "#2A2040", 0.3), "cv-back", { smoothing: 1 })];
  },
  over: (c, x) => {
    if (isSide(c)) return [];
    const sp = c.S.sp;
    return [
      torsoShade(c, o.jk, "#2A2040"),
      // what shows in the open front: the shirt down to the belt, the belt, and the trousers under it
      c.detail([sp(-0.1, 1.02), sp(0.1, 1.02), sp(0.075, 0.1), sp(-0.075, 0.1)], o.shirt, "cv-shirt", 0.01, 0),
      ...(o.tie ? [c.detail([sp(-0.022, 1.0), sp(0.022, 1.0), sp(0.028, 0.62), sp(0, 0.56), sp(-0.028, 0.62)], o.tie, "cv-tie", 0.008, 1)] : []),
      c.detail([sp(-0.2, 0.12), sp(0.2, 0.12), sp(0.2, 0.04), sp(-0.2, 0.04)], mixHex(o.legs, "#0A0818", 0.5), "cv-belt", 0.008, 1),
      // the two fronts of the ONE jacket (Connors' coat, which shipped): closed at the button, open below it, a rounded hem that
      // hangs past the belt; a coat's hem hangs to the knees and each side swings with its own knee. The owner on the first tries:
      // "like a block or a square with black line", then "cropped and unnatural".
      ...[-1, 1].flatMap((sd) => {
        const { hip } = c.S;
        const kn = coatKnee(c, sd);
        const hy = kn[1] + 0.03;
        const lo = o.vest ? -0.02 : -0.2;
        const hem: Pt[] = o.long
          ? [[kn[0] + sd * 0.16, hy + 0.01], [kn[0] + sd * 0.05, hy - 0.022], [hip[0] + (kn[0] - hip[0]) * 0.4 + sd * 0.012, hy - 0.01], sp(sd * 0.014, -0.02)]
          : [sp(sd * 0.25, lo + 0.07), sp(sd * 0.225, lo), sp(sd * 0.1, lo - 0.012), sp(sd * (o.vest ? 0.012 : 0.05), lo + (o.vest ? -0.07 : 0.03)), sp(sd * 0.022, 0.06)];
        const pts: Pt[] = [sp(sd * 0.03, 0.5), sp(sd * 0.2, 0.86), sp(sd * 0.222, 0.86), sp(sd * 0.214, 0.54), sp(sd * 0.222, 0.3), sp(sd * 0.238, 0.08), ...hem, sp(sd * 0.008, 0.3)];
        const end = hem[0];
        return [
          c.detail(pts, o.jk, `cv-front${sd}`, 0.01, 1),
          ...(sd > 0 ? [c.detail([sp(0.16, 0.5), sp(0.214, 0.5), sp(0.232, 0.08), [end[0] - 0.008, end[1] + 0.004], [end[0] - 0.09, end[1] - 0.012], sp(0.15, 0.08)] as Pt[], mixHex(o.jk, "#2A2040", 0.2), "cv-frontsh", 0, 1)] : []),
          c.stroke([sp(sd * 0.11, 0.08), [lerp(sp(sd * 0.11, 0.08)[0], end[0] - sd * 0.06, 0.5) + sd * 0.012, (sp(0, 0.08)[1] + end[1]) / 2], [end[0] - sd * 0.07, end[1] + 0.01]], 0.006, `cv-fold${sd}`, mixHex(o.jk, "#0A0818", 0.22)),
        ];
      }),
      ...[-1, 1].map((sd) => c.detail([sp(sd * 0.1, 1.03), sp(sd * 0.23, 0.96), sp(sd * 0.2, 0.86), sp(sd * 0.03, 0.5)], sd > 0 ? mixHex(o.jk, "#2A2040", 0.2) : mixHex(o.jk, "#FFFFFF", 0.1), `cv-lapel${sd}`, 0.008, 0)),
      ...[0.4, 0.26].map((t, i) => c.detail(ellipse(sp(-0.03, t)[0], sp(-0.03, t)[1], 0.01, 0.01, 6), mixHex(o.jk, "#0A0818", 0.35), `cv-btn${i}`, 0.004)),
      ...(o.extra ? o.extra(c, x) : []),
      ...boots(c, o.shoes, undefined, o.legs),
    ];
  },
  top: (c, x) => [...drawHeroFront(c, { ...heroFace(f, { ...x, glow: 0 }, "#A8DCFF", "#FFFFFF"), rich: true }), ...(o.head && !isSide(c) ? o.head(c, x) : [])],
});
/** Two fangs under the upper lip, shown whenever the mouth is open or the teeth are bared. */
const fangs: Layer = (c, x) => (x.expr === "grit" || x.expr === "shout" || x.expr === "grin" || x.expr === "pain" || x.expr === "laugh" ? [-1, 1].map((sd) => c.detail(c.H([[sd * 0.026, 0.088], [sd * 0.05, 0.088], [sd * 0.039, 0.046]]), "#F6F4F0", `fang${sd}`, 0.005)) : []);

// ---- the mountain Short's four in the richer look (December 27, 2026): the same heroes as `steve`, `thor`, `superman` and
// `hulk`, drawn the way `sentry2` is. The old cards are untouched, so the old Shorts still render the same.
const CAP_FACE: HeroFace = { skin: "#F0BE96", iris: "#3A7AD8", brow: "#132A66", hair: "none", hairColor: "#8A6A2A", hairLite: "#F0BE96", jaw: 1, cleft: true };
const THOR_FACE: HeroFace = { skin: "#E8B48C", iris: "#4A9AE8", brow: "#8E6420", hair: "mane", hairColor: "#DDAE48", hairLite: "#F8DE96", hairDark: "#94641E", jaw: 1.1, curl: false, beard: "#B8863A" };
const HULK_G = "#5FA83C";
const HULK_FACE: HeroFace = { skin: HULK_G, iris: "#D8F04A", brow: "#141C14", hair: "none", hairColor: "#18221A", hairLite: "#4A6A4A", hairDark: "#080C08", jaw: 1.6, curl: false };
const C2 = { blue: "#2F5FC4", dark: "#1B3A8C", leg: "#2A52AC", red: "#C8202A", redD: "#8A1220", white: "#F2F4FA", trim: "#7EA2F4" };
/** What a cowl hides of the face under it: the skin lines on the forehead and the bridge of the nose. */
const UNDER_COWL = new Set(["h-worry0", "h-worry1", "h-sweat", "h-sweathi", "h-knit-1", "h-knit1", "h-frown-1", "h-frown1", "h-bridge", "h-bridgehi", "h-crease-1", "h-crease1", "h-shine"]);
/** Captain America's shield, `r` across the flat of it; `sq` squeezes it sideways when it is turned away. */
const roundShield = (c: FigureCtx, [x, y]: Pt, r: number, sq: number, key: string): React.ReactNode[] => {
  const e = (k: number, dx = 0, dy = 0) => ellipse(x + dx, y + dy, r * k * sq, r * k, 28);
  const half = (k0: number, k1: number): Pt[] => [...Array.from({ length: 9 }, (_, i) => (-0.35 + (i / 8) * 1.05) * Math.PI - Math.PI / 2 + 0.6).map((a) => [x + Math.cos(a) * r * k0 * sq, y + Math.sin(a) * r * k0] as Pt), ...Array.from({ length: 9 }, (_, i) => (0.7 - (i / 8) * 1.05) * Math.PI - Math.PI / 2 + 0.6).map((a) => [x + Math.cos(a) * r * k1 * sq, y + Math.sin(a) * r * k1] as Pt)];
  return [
    c.shape(e(1), C2.red, `${key}a`, { smoothing: 1 }),
    c.detail(half(0.985, 0.8), C2.redD, `${key}ash`, 0, 1),
    c.detail(e(0.79), C2.white, `${key}b`, 0.008, 1),
    c.detail(half(0.77, 0.6), "#B4BED6", `${key}bsh`, 0, 1),
    c.detail(e(0.59), C2.red, `${key}c`, 0.008, 1),
    c.detail(half(0.575, 0.41), C2.redD, `${key}csh`, 0, 1),
    c.detail(e(0.4), C2.blue, `${key}d`, 0.008, 1),
    c.detail(star(0, 0, r * 0.38).map(([a, b]) => [x + a * sq, y + b] as Pt), C2.white, `${key}s`, 0.006),
    ln(c, Array.from({ length: 6 }, (_, i) => 1.75 + (i / 5) * 0.95).map((a) => [x + Math.cos(a) * r * 0.9 * sq, y + Math.sin(a) * r * 0.9] as Pt), 0.02, `${key}hi`, "#FFFFFF"),
    ln(c, Array.from({ length: 5 }, (_, i) => 1.9 + (i / 4) * 0.6).map((a) => [x + Math.cos(a) * r * 0.69 * sq, y + Math.sin(a) * r * 0.69] as Pt), 0.014, `${key}hi2`, "#FFFFFF"),
  ];
};
/** Thor's hammer in the hand, with weight: a bevelled block, a dark far side, a carved band, the strap off the end of the grip. */
const hammerRich = (c: FigureCtx, base: Pt, u: Pt): React.ReactNode[] => {
  const n: Pt = [-u[1], u[0]];
  const s = n[0] > 0 ? 1 : -1; // the far end of the block is the one toward +x
  const q = (a: number, b: number): Pt => [base[0] + u[0] * a + n[0] * b * s, base[1] + u[1] * a + n[1] * b * s];
  return [
    ln(c, smooth([q(-0.16, 0.012), q(-0.23, 0.045), q(-0.275, 0.0), q(-0.23, -0.04), q(-0.16, -0.012)], 2), 0.016, "hr-strap", "#4A2E18"),
    c.shape(seg(q(-0.15, 0), q(0.32, 0), 0.027), "#6A4426", "hr-grip", { smoothing: 0 }),
    ...[-0.1, -0.03, 0.04, 0.11, 0.18, 0.25].map((a, i) => c.detail([q(a, -0.027), q(a + 0.018, -0.027), q(a + 0.05, 0.027), q(a + 0.032, 0.027)], "#3A2414", `hr-w${i}`)),
    c.detail(seg(q(-0.17, 0), q(-0.13, 0), 0.036), "#C9D0E0", "hr-butt", 0.008, 1),
    c.shape([q(0.3, -0.2), q(0.33, -0.225), q(0.51, -0.225), q(0.54, -0.2), q(0.54, 0.2), q(0.51, 0.225), q(0.33, 0.225), q(0.3, 0.2)], "#AEB6C8", "hr-head", { smoothing: 0 }),
    c.detail([q(0.3, 0.06), q(0.54, 0.06), q(0.54, 0.2), q(0.51, 0.225), q(0.33, 0.225), q(0.3, 0.2)], "#6E7690", "hr-sh"),
    c.detail([q(0.3, 0.15), q(0.54, 0.15), q(0.54, 0.2), q(0.51, 0.225), q(0.33, 0.225), q(0.3, 0.2)], "#4C5370", "hr-deep"),
    c.detail([q(0.3, -0.2), q(0.33, -0.225), q(0.51, -0.225), q(0.54, -0.2), q(0.54, -0.165), q(0.3, -0.165)], "#DCE2EE", "hr-bev"),
    c.detail([q(0.395, -0.165), q(0.445, -0.165), q(0.445, 0.15), q(0.395, 0.15)], "#7E869E", "hr-band", 0.005),
    ...[-0.12, -0.055, 0.01, 0.075].map((b, i) => c.stroke([q(0.403, b), q(0.42, b + 0.03), q(0.437, b)], 0.006, `hr-r${i}`, "#3E4560")),
    ln(c, [q(0.515, -0.18), q(0.52, -0.05), q(0.515, 0.05)], 0.014, "hr-hi", "#FFFFFF"),
  ];
};
/** A hand closed round a bar: four fingers lying across it one above the other, the thumb over them. `u` is the way the bar runs, `p` the middle of the palm. */
const gripFist = (c: FigureCtx, p: Pt, u: Pt, col: string, key: string): React.ReactNode[] => {
  let n: Pt = [-u[1], u[0]];
  if (n[0] < 0) n = [-n[0], -n[1]];
  const q = (a: number, b: number): Pt => [p[0] + u[0] * a + n[0] * b, p[1] + u[1] * a + n[1] * b];
  const out: React.ReactNode[] = [c.detail([q(-0.078, -0.05), q(-0.07, 0.055), q(0.07, 0.055), q(0.078, -0.05), q(0, -0.068)], shadeOf(col, 0.3), `${key}pm`, 0.012, 1)];
  for (let i = 0; i < 4; i++) {
    const a = (i - 1.5) * 0.038;
    const w = [0.052, 0.06, 0.058, 0.046][i];
    out.push(c.detail(brush([q(a, -0.05), q(a, 0), q(a, w)], (t) => 0.036 + 0.004 * Math.sin(Math.PI * t), 1), col, `${key}f${i}`, 0.007, 1));
    out.push(c.detail(ellipse(q(a + 0.004, -0.02)[0], q(a + 0.004, -0.02)[1], 0.013, 0.007, 8), mixHex(col, "#FFFFFF", 0.4), `${key}k${i}`));
    out.push(ln(c, [q(a - 0.012, w * 0.5), q(a - 0.004, w * 0.9)], 0.007, `${key}s${i}`, shadeOf(col, 0.45)));
  }
  out.push(c.detail(brush([q(0.062, 0.04), q(0.035, 0.012), q(-0.012, 0.004)], (t) => 0.04 - 0.008 * t, 1), col, `${key}th`, 0.007, 1), c.detail(ellipse(q(0.02, 0.014)[0], q(0.02, 0.014)[1], 0.012, 0.007, 8), mixHex(col, "#FFFFFF", 0.4), `${key}thh`));
  return out;
};
/** From the wrist toward the fingers: the way the forearm points. */
const handDir = (A: { ha: Pt; tip: Pt }): Pt => {
  const l = Math.hypot(A.tip[0] - A.ha[0], A.tip[1] - A.ha[1]) || 1e-4;
  return [(A.tip[0] - A.ha[0]) / l, (A.tip[1] - A.ha[1]) / l];
};
/** A bare foot from the front or turned out: the boot's shape in skin, with toes on it. */
const bareFoot = (c: FigureCtx, k: "legL" | "legR", skin: string): React.ReactNode[] => {
  const G = c.S[k];
  const l = Math.hypot(G.knee[0] - G.ankle[0], G.knee[1] - G.ankle[1]) || 1;
  const d = footUp(c, k, [(G.knee[0] - G.ankle[0]) / l, (G.knee[1] - G.ankle[1]) / l]);
  const ty = k === "legR" ? c.S.toeR : c.S.toeL;
  const sg = ty < 0 ? -1 : 1;
  const m = Math.min(1, Math.abs(ty));
  const r = (a: number, b: number): Pt => [G.ankle[0] + d[1] * a * sg + d[0] * b, G.ankle[1] - d[0] * a * sg + d[1] * b];
  const toe = 0.15 + 0.17 * m;
  const heel = 0.105 - 0.02 * m;
  const out: React.ReactNode[] = [
    c.shape([r(-0.08, 0.09), r(0.08, 0.09), r(toe * 0.72, 0.03), r(toe, -0.04), r(toe - 0.006, -0.085), r(-heel, -0.085), r(-heel - 0.008, -0.03)], skin, `bf${k}`, { smoothing: 1 }),
    c.detail([r(0.05, 0.07), r(0.078, 0.084), r(toe * 0.72, 0.028), r(toe * 0.86, -0.004), r(toe * 0.5, 0.0), r(0.06, 0.03)], shadeOf(skin, 0.35), `bfsh${k}`, 0, 1),
    ln(c, [r(-0.05, 0.05), r(0.0, 0.03), r(0.05, 0.05)], 0.011, `bfank${k}`, shadeOf(skin, 0.5)),
  ];
  for (let i = 0; i < 4; i++) {
    const a = lerp(-heel * 0.35 + 0.1 * m, toe * 0.82, i / 3);
    out.push(c.detail(ellipse(r(a + 0.02, -0.058)[0], r(a + 0.02, -0.058)[1], i === 3 ? 0.036 : 0.029, i === 3 ? 0.034 : 0.027, 12), i > 1 ? shadeOf(skin, 0.1) : skin, `bft${k}${i}`, 0.009));
    out.push(c.detail(ellipse(r(a + 0.02, -0.058)[0], r(a + 0.02, -0.066)[1], 0.014, 0.01, 8), mixHex(skin, "#FFFFFF", 0.5), `bfn${k}${i}`));
  }
  return out;
};
/** `physique` without its round light on the chest (on a man it reads as a breast). */
const flat = (n: React.ReactNode[]) => n.filter((e) => String((e as React.ReactElement)?.key) !== "ph-lit1");
const cowl2 = (c: FigureCtx): React.ReactNode[] => {
  const M: Pt[] = [[-0.178, 0.4], [-0.18, 0.27], [-0.172, 0.16], [-0.152, 0.075], [-0.118, 0.045], [-0.11, 0.12], [-0.118, 0.172], [-0.078, 0.198], [-0.036, 0.206], [0, 0.178], [0.036, 0.206], [0.078, 0.198], [0.118, 0.172], [0.11, 0.12], [0.118, 0.045], [0.152, 0.075], [0.172, 0.16], [0.18, 0.27], [0.178, 0.4], [0.112, 0.492], [0, 0.516], [-0.112, 0.492]];
  const out: React.ReactNode[] = [
    c.shape(c.H(M), C2.blue, "c2-cowl", { smoothing: 1 }),
    c.detail(c.H([[0.05, 0.51], [0.112, 0.488], [0.176, 0.398], [0.178, 0.27], [0.17, 0.16], [0.151, 0.08], [0.12, 0.05], [0.112, 0.12], [0.12, 0.172], [0.1, 0.188], [0.142, 0.27], [0.138, 0.38]]), C2.dark, "c2-cowlsh", 0, 1),
    c.detail(c.H([[0.112, 0.485], [0.174, 0.398], [0.176, 0.27], [0.168, 0.16], [0.15, 0.085], [0.15, 0.17], [0.16, 0.27], [0.156, 0.38]]), "#122968", "c2-cowldp", 0, 1),
    ln(c, c.H([[0.166, 0.385], [0.172, 0.29], [0.164, 0.18]]), 0.007, "c2-cowlrim", "#A9C6FF"),
    c.detail(c.H([[-0.158, 0.39], [-0.12, 0.45], [-0.06, 0.485], [-0.075, 0.455], [-0.12, 0.4], [-0.14, 0.33]]), C2.trim, "c2-cowlhi", 0, 2),
    c.stroke(c.H(M.slice(4, 15)), 0.011, "c2-edge"),
  ];
  for (const s of [-1, 1]) {
    const hole: Pt[] = [[0.024, 0.258], [0.046, 0.29], [0.1, 0.302], [0.15, 0.288], [0.154, 0.256], [0.118, 0.228], [0.056, 0.224]];
    out.push(c.detail(c.H(s > 0 ? hole : mirX(hole)), mixHex(CAP_FACE.skin, "#5A1A30", 0.3), `c2-hole${s}`, 0.011, 1));
  }
  return out;
};
/** The Hulk's black hair: a rough mop with a jagged fringe, a green sheen on it. */
const hulkHair = (c: FigureCtx, x: X): React.ReactNode[] => {
  const w = 0.012 * x.L.sway + 0.02 * x.wind * Math.sin(x.f * 0.5);
  return [
    c.shape(c.H([[-0.158, 0.25], [-0.186, 0.31], [-0.204, 0.4], [-0.196, 0.485], [-0.15 + w, 0.552], [-0.07 + w, 0.59], [0.02 + w, 0.598], [0.105 + w, 0.578], [0.176 + w, 0.525], [0.206, 0.44], [0.198, 0.34], [0.158, 0.25], [0.15, 0.35], [0.122, 0.392], [0.112, 0.352], [0.082, 0.412], [0.05, 0.366], [0.026, 0.418], [-0.01, 0.362], [-0.036, 0.416], [-0.068, 0.37], [-0.09, 0.414], [-0.12, 0.358], [-0.15, 0.35]]), "#18221A", "h2-hair"),
    c.detail(c.H([[0.06, 0.588], [0.105, 0.576], [0.175, 0.523], [0.204, 0.44], [0.196, 0.34], [0.16, 0.262], [0.156, 0.36], [0.15, 0.45], [0.11, 0.52]]), "#060A07", "h2-hairsh", 0, 1),
    ...([[[-0.17, 0.42], [-0.15, 0.5], [-0.08, 0.565]], [[-0.1, 0.43], [-0.07, 0.51], [0.0, 0.575]], [[-0.03, 0.43], [0.01, 0.5], [0.07, 0.56]], [[0.05, 0.43], [0.09, 0.48], [0.13, 0.52]]] as Pt[][]).map((p, i) => ln(c, c.H(p), 0.013 - 0.002 * i, `h2-hs${i}`, i < 2 ? "#5E8A58" : "#2E4A32")),
  ];
};
/** Thor's helmet: a steel dome that leaves the face and the hair free, a band over the brow, a feathered wing on each side. */
const thorHelm = (c: FigureCtx): React.ReactNode[] => {
  const out: React.ReactNode[] = [];
  for (const s of [-1, 1]) {
    const m = (p: Pt[]): Pt[] => (s > 0 ? p : mirX(p));
    const lit = s < 0;
    // the wing: one outline, then five feathers in it, longest at the front
    out.push(c.shape(c.H(m([[0.175, 0.4], [0.215, 0.515], [0.236, 0.63], [0.262, 0.724], [0.296, 0.645], [0.318, 0.67], [0.334, 0.587], [0.36, 0.602], [0.36, 0.522], [0.382, 0.53], [0.366, 0.458], [0.3, 0.4], [0.22, 0.36]])), lit ? "#EEF2FA" : "#C2CCE0", `t2-wing${s}`));
    for (const [i, [a, b, e]] of ([[[0.215, 0.414], [0.25, 0.544], [0.262, 0.681]], [[0.245, 0.414], [0.286, 0.522], [0.302, 0.623]], [[0.27, 0.414], [0.318, 0.494], [0.34, 0.566]], [[0.29, 0.414], [0.338, 0.458], [0.36, 0.501]]] as Pt[][]).entries()) out.push(ln(c, c.H(m([a, b, e])), 0.009, `t2-wf${s}${i}`, lit ? "#8E9ABA" : "#6A7698"));
    out.push(c.detail(c.H(m([[0.18, 0.41], [0.22, 0.365], [0.3, 0.405], [0.364, 0.48], [0.3, 0.47], [0.225, 0.455]])), lit ? "#B4BED6" : "#8692B2", `t2-wsh${s}`, 0, 1));
  }
  out.push(
    c.shape(c.H([[-0.2, 0.345], [-0.212, 0.43], [-0.172, 0.525], [-0.09, 0.585], [0, 0.603], [0.09, 0.585], [0.172, 0.525], [0.212, 0.43], [0.2, 0.345], [0.12, 0.372], [0.04, 0.362], [0, 0.33], [-0.04, 0.362], [-0.12, 0.372]]), "#A8B2C8", "t2-helm", { smoothing: 1 }),
    c.detail(c.H([[0.05, 0.594], [0.12, 0.568], [0.19, 0.5], [0.208, 0.42], [0.196, 0.35], [0.12, 0.374], [0.13, 0.46]]), "#6C7692", "t2-helmsh", 0, 1),
    c.detail(c.H([[0.13, 0.56], [0.19, 0.498], [0.208, 0.42], [0.196, 0.35], [0.166, 0.362], [0.18, 0.44]]), "#4A526E", "t2-helmdp", 0, 1),
    c.detail(c.H([[-0.17, 0.46], [-0.13, 0.535], [-0.05, 0.578], [-0.07, 0.545], [-0.12, 0.49], [-0.14, 0.42]]), "#F2F6FF", "t2-helmhi", 0, 2),
    // the ridge over the crown and the band across the brow, with its three studs
    ln(c, c.H([[0, 0.6], [0.006, 0.5], [0, 0.4]]), 0.02, "t2-ridge", "#DCE4F2"),
    ln(c, c.H([[0.012, 0.59], [0.018, 0.5], [0.012, 0.41]]), 0.008, "t2-ridgesh", "#4A526E"),
    c.detail(c.H([[-0.204, 0.35], [-0.12, 0.378], [-0.04, 0.368], [0, 0.335], [0.04, 0.368], [0.12, 0.378], [0.204, 0.35], [0.204, 0.394], [0.12, 0.42], [0.036, 0.412], [0, 0.382], [-0.036, 0.412], [-0.12, 0.42], [-0.204, 0.394]]), "#D9B04A", "t2-band", 0.009, 0),
    c.detail(c.H([[0.04, 0.368], [0.12, 0.378], [0.204, 0.35], [0.204, 0.394], [0.12, 0.42], [0.06, 0.414]]), "#9A7420", "t2-bandsh"),
    ...[-1, 1].flatMap((s) => [c.detail(ellipse(c.H([[s * 0.196, 0.41]])[0][0], c.H([[s * 0.196, 0.41]])[0][1], 0.052, 0.052, 14), s < 0 ? "#DCE4F2" : "#98A4C0", `t2-hub${s}`, 0.011), c.detail(ellipse(c.H([[s * 0.196 + 0.006, 0.405]])[0][0], c.H([[s * 0.196 + 0.006, 0.405]])[0][1], 0.028, 0.028, 12), s < 0 ? "#98A4C0" : "#5E6A88", `t2-hubb${s}`)]),
  );
  return out;
};
const REED_FACE: HeroFace = { skin: "#E8B48E", iris: "#5A3A24", brow: "#2E1E16", hair: "super", hairColor: "#4A2E20", hairLite: "#8A5E40", hairDark: "#2A180F", jaw: 0.8, curl: false };
const MOUNTAIN_CAST: Pick<Record<HeroWho, Def>, "cap2" | "thor2" | "super2" | "hulk2" | "reed2"> = {
  // Captain America in the comic suit: cowl with the A and the wings, scale mail on the chest, stripes, red gloves and boots, the shield on his arm.
  cap2: {
    h: 1.0,
    arms: [14, 14],
    stance: { legR: [9, 1], legL: [-9, -1], toeR: 0.45, toeL: -0.45 },
    grip: ["fingL"],
    look: { kind: "civ", torso: C2.blue, arm: C2.blue, fore: C2.red, hand: C2.red, leg: C2.leg, shin: C2.red, foot: C2.red, skin: CAP_FACE.skin, hair: CAP_FACE.skin, hairStyle: "bald", build: 1.12, shade: "#101A4A", rich: true, fine: true, ...HEAD_FIT },
    gc: "#A8DCFF",
    over: (c) => {
      const sp = c.S.sp;
      const S = c.S;
      const e = sp(0, 0.75);
      const mail = mixHex(C2.blue, "#0A1440", 0.42);
      const out: React.ReactNode[] = [...flat(physique(c, C2.blue, "#0E1A4A")), ...limbLight(c, C2.leg, C2.red, C2.blue, C2.red), ...depthPass(c, C2.blue, C2.leg, C2.red, C2.blue, C2.red, "#141A4A")];
      // scale mail over the chest and shoulders: rows of small arcs, half a scale off each time
      for (const [r, t] of [0.9, 0.845, 0.79, 0.735, 0.68, 0.625].entries())
        for (let i = -4; i <= 4; i++) {
          const u = (i + (r % 2 ? 0.5 : 0)) / 4.7;
          if (Math.abs(u) > 0.88 || (Math.abs(u) < 0.42 && t < 0.86 && t > 0.64)) continue;
          out.push(c.stroke([fp(c, u - 0.09, t + 0.018), fp(c, u, t - 0.012), fp(c, u + 0.09, t + 0.018)], 0.0095, `c2-m${r}${i}`, u < -0.3 ? mixHex(C2.blue, "#FFFFFF", 0.42) : mail));
        }
      // the stripes, bent round the waist, their far side in shadow
      for (let i = 0; i < 7; i++) {
        const u0 = -0.96 + (i * 1.92) / 7;
        const u1 = u0 + 1.92 / 7;
        const far = i > 4;
        out.push(c.detail([fp(c, u0, 0.5), fp(c, u1, 0.5), fp(c, u1, 0.17), fp(c, u0, 0.17)], i % 2 ? (far ? "#AEB6CC" : C2.white) : far ? C2.redD : C2.red, `c2-st${i}`, 0.005));
      }
      out.push(ln(c, [fp(c, -0.96, 0.505), fp(c, 0, 0.49), fp(c, 0.96, 0.505)], 0.014, "c2-stl"));
      out.push(c.detail(star(e[0] + 0.008, e[1] - 0.01, 0.128), "#12245E", "c2-starsh"), c.detail(star(e[0], e[1], 0.122), C2.white, "c2-star", 0.012));
      out.push(c.detail([[e[0], e[1]], ...star(e[0], e[1], 0.118).slice(7, 10), [e[0], e[1] + 0.118]] as Pt[], "#BCC6DE", "c2-starfar"));
      out.push(c.detail([sp(-0.19, 0.18), sp(0.19, 0.18), sp(0.186, 0.075), sp(-0.186, 0.075)], "#6B4422", "c2-belt", 0.012, 1), c.detail([sp(0.09, 0.176), sp(0.188, 0.176), sp(0.184, 0.08), sp(0.09, 0.08)], "#40260F", "c2-beltsh", 0, 1), ln(c, [sp(-0.18, 0.168), sp(0, 0.172)], 0.008, "c2-belthi", "#B07E48"));
      for (const x of [-0.13, -0.075, 0.075, 0.13]) out.push(c.detail([sp(x - 0.021, 0.165), sp(x + 0.021, 0.165), sp(x + 0.021, 0.088), sp(x - 0.021, 0.088)], x > 0 ? "#52321A" : "#83562E", `c2-pouch${x}`, 0.007, 0));
      const b = sp(0, 0.127);
      out.push(c.detail(ellipse(b[0], b[1], 0.044, 0.044, 14), "#D8DEEC", "c2-buck", 0.01), c.detail(ellipse(b[0] + 0.008, b[1] - 0.008, 0.026, 0.026, 12), "#98A2BA", "c2-buck2"));
      out.push(...boots(c, C2.red));
      for (const k of ["legL", "legR"] as const) {
        out.push(flare(c, S[k].knee, S[k].ankle, -0.1, 0.15, 0.134, 0.108, C2.red, `c2-bc${k}`));
        out.push(c.detail(seg(along(S[k].knee, S[k].ankle, -0.09), along(S[k].knee, S[k].ankle, -0.04), 0.128, 0.123), "#EE6A70", `c2-bt${k}`), edgeStreak(c, along(S[k].knee, S[k].ankle, -0.08), along(S[k].knee, S[k].ankle, 0.14), 0, 1, 0.085, 0.036, C2.redD, `c2-bd${k}`));
        out.push(ln(c, [along(S[k].knee, S[k].ankle, 0.2), along(S[k].knee, S[k].ankle, 0.8)], 0.005, `c2-bs${k}`, "#5A0A18"));
      }
      for (const k of (["armL", "armR"] as const).filter((a) => !c.behind[a])) {
        out.push(flare(c, S[k].el, S[k].ha, -0.16, 0.24, 0.112, 0.084, C2.red, `c2-gc${k}`));
        out.push(c.detail(seg(along(S[k].el, S[k].ha, -0.15), along(S[k].el, S[k].ha, -0.09), 0.107, 0.103), "#EE6A70", `c2-gt${k}`), edgeStreak(c, along(S[k].el, S[k].ha, -0.13), along(S[k].el, S[k].ha, 0.22), 0, 1, 0.07, 0.03, C2.redD, `c2-gd${k}`));
        out.push(ln(c, [along(S[k].el, S[k].ha, 0.3), along(S[k].el, S[k].ha, 0.92)], 0.005, `c2-gs${k}`, "#5A0A18"));
      }
      return out;
    },
    top: (c, x) => {
      const nodes = drawHeroFront(c, { ...heroFace(CAP_FACE, { ...x, glow: 0 }, "#A8DCFF", "#FFFFFF"), rich: true, between: () => cowl2(c) }).filter((n) => !UNDER_COWL.has(String((n as React.ReactElement)?.key)));
      const nb = -HEAD_FIT.headLift - 0.03;
      const out: React.ReactNode[] = [
        ...nodes,
        // the cowl runs down the bridge of the nose
        c.detail(c.H([[-0.013, 0.305], [0.013, 0.305], [0.017, 0.25], [0.034, 0.206], [0, 0.178], [-0.034, 0.206], [-0.017, 0.25]]), C2.blue, "c2-nose", 0, 1),
        c.detail(c.H([[0.002, 0.3], [0.013, 0.3], [0.017, 0.25], [0.034, 0.206], [0.004, 0.184]]), C2.dark, "c2-nosesh", 0, 1),
        c.stroke(c.H([[-0.036, 0.206], [0, 0.178], [0.036, 0.206]]), 0.01, "c2-noseedge"),
        c.stroke(c.H([[-0.046, 0.355], [0, 0.468], [0.046, 0.355]]), 0.028, "c2-A", C2.white),
        c.stroke(c.H([[-0.028, 0.392], [0.028, 0.392]]), 0.02, "c2-A2", C2.white),
        // the neck of the suit
        c.detail(c.H([[-0.145, nb + 0.035], [-0.12, -0.03], [-0.06, -0.066], [0, -0.076], [0.06, -0.066], [0.12, -0.03], [0.145, nb + 0.035], [0.07, nb - 0.02], [0, nb - 0.034], [-0.07, nb - 0.02]]), C2.blue, "c2-col", 0.011, 1),
        c.detail(c.H([[0.03, -0.07], [0.06, -0.062], [0.118, -0.03], [0.14, nb + 0.032], [0.07, nb - 0.014], [0.05, nb]]), C2.dark, "c2-colsh", 0, 1),
      ];
      // the little wings, three feathers a side
      for (const s of [-1, 1]) {
        const w: Pt[] = [[0.172, 0.31], [0.19, 0.4], [0.226, 0.47], [0.226, 0.42], [0.258, 0.44], [0.25, 0.39], [0.276, 0.396], [0.248, 0.33], [0.2, 0.285]];
        out.push(c.detail(c.H(s > 0 ? w : mirX(w)), s > 0 ? "#C4CCE0" : C2.white, `c2-w${s}`, 0.011));
        out.push(c.stroke(c.H([[s * 0.192, 0.33], [s * 0.226, 0.42]]), 0.006, `c2-wl1${s}`, "#8A94B4"), c.stroke(c.H([[s * 0.21, 0.32], [s * 0.25, 0.39]]), 0.006, `c2-wl2${s}`, "#8A94B4"));
      }
      if (x.item) {
        const A = c.S.armL;
        const d = handDir(A);
        const n: Pt = [-d[1], d[0]];
        const R = 0.4;
        const by = 1 - Math.max(0, Math.min(1, x.hold ?? 0));
        const worn = along(A.el, A.ha, 0.6);
        const rim: Pt = [A.ha[0] + d[0] * (0.09 + R), A.ha[1] + d[1] * (0.09 + R)];
        out.push(...roundShield(c, along(worn, rim, by), R, 0.95, "c2-sh"));
        // carried by the rim: the four fingers come over the edge, the thumb stays behind it
        if (by > 0.6)
          for (let i = 0; i < 4; i++) {
            const b = (i - 1.5) * 0.041;
            const q = (a: number): Pt => [A.ha[0] + d[0] * a + n[0] * b, A.ha[1] + d[1] * a + n[1] * b];
            const l = [0.165, 0.185, 0.18, 0.16][i];
            out.push(c.detail(brush([q(0.055), q(0.12), q(l)], (t) => 0.04 - 0.006 * t, 1), "#E03A42", `c2-gf${i}`, 0.008, 1), c.detail(ellipse(q(0.1)[0] - 0.004, q(0.1)[1], 0.008, 0.012, 8), "#F9A0A0", `c2-gk${i}`), ln(c, [q(0.13), q(l - 0.004)], 0.008, `c2-gl${i}`, C2.redD));
          }
      }
      return out;
    },
  },
  // Thor: the same armour, cape, short hair, beard and scar; the hammer instead of the axe.
  thor2: {
    h: 1.09,
    arms: [18, 18],
    stance: { legR: [10, 2], legL: [-10, -2], toeR: 0.45, toeL: -0.45 },
    grip: ["fingR"],
    look: { kind: "civ", torso: "#2C3558", arm: "#6A76A0", fore: "#C89A3A", hand: THOR_FACE.skin, leg: "#262C4A", shin: "#5A4430", foot: "#4A3826", skin: THOR_FACE.skin, hair: THOR_FACE.skin, hairStyle: "bald", build: 1.2, shade: "#0E1030", rich: true, fine: true, ...HEAD_FIT },
    gc: "#A8DCFF",
    under: (c, x) => [...capeRich(c, x, "#C0202C", 1.1, "#6E1022"), ...maneBack(c, THOR_FACE.hairColor, THOR_FACE.hairDark!, x.L.sway, x.wind, x.f)],
    over: (c) => {
      const sp = c.S.sp;
      const S = c.S;
      const out: React.ReactNode[] = [torsoShade(c, "#2C3558", "#0E1030"), ...limbLight(c, "#262C4A", "#5A4430", "#6A76A0", "#C89A3A"), ...depthPass(c, "#2C3558", "#262C4A", "#5A4430", "#6A76A0", "#C89A3A", "#14122E")];
      // breastplate: two slabs, each with a lit top edge and a dark foot
      for (const s of [-1, 1]) {
        out.push(c.detail([fp(c, s * 0.88, 0.9), fp(c, s * 0.05, 0.935), fp(c, s * 0.05, 0.6), fp(c, s * 0.5, 0.575), fp(c, s * 0.84, 0.68)], s < 0 ? "#52609C" : "#3A4678", `t2-pl${s}`, 0.012, 1));
        out.push(c.detail([fp(c, s * 0.8, 0.7), fp(c, s * 0.05, 0.65), fp(c, s * 0.05, 0.605), fp(c, s * 0.5, 0.582), fp(c, s * 0.82, 0.68)], s < 0 ? "#38447A" : "#232C56", `t2-plsh${s}`, 0, 1));
        out.push(ln(c, [fp(c, s * 0.84, 0.885), fp(c, s * 0.45, 0.912), fp(c, s * 0.09, 0.915)], 0.009, `t2-plhi${s}`, s < 0 ? "#A6B4E6" : "#7886BE"));
      }
      for (const [i, t] of [0.54, 0.43, 0.32].entries()) {
        out.push(c.detail([fp(c, -0.8, t), fp(c, 0.8, t), fp(c, 0.78, t - 0.075), fp(c, 0, t - 0.11), fp(c, -0.78, t - 0.075)], "#46528A", `t2-b${i}`, 0.01, 1));
        out.push(c.detail([fp(c, 0.2, t - 0.004), fp(c, 0.79, t - 0.004), fp(c, 0.77, t - 0.074), fp(c, 0.12, t - 0.1)], "#2C366A", `t2-bsh${i}`, 0, 1));
        out.push(ln(c, [fp(c, -0.74, t - 0.012), fp(c, -0.1, t - 0.014)], 0.007, `t2-bhi${i}`, "#93A2DA"));
      }
      for (const [i, [u, t]] of ([[-0.5, 0.8], [0.5, 0.8], [-0.36, 0.655], [0.36, 0.655]] as Pt[]).entries()) {
        const p = fp(c, u, t);
        const r = i < 2 ? 0.044 : 0.034;
        out.push(c.detail(ellipse(p[0], p[1], r, r, 16), u < 0 ? "#D8DFEE" : "#AEB8D0", `t2-d${i}`, 0.011), c.detail(ellipse(p[0] + 0.007, p[1] - 0.007, r * 0.62, r * 0.62, 12), u < 0 ? "#A2ACC6" : "#7C88A8", `t2-dd${i}`), c.detail(ellipse(p[0] - 0.013, p[1] + 0.014, 0.009, 0.007, 8), "#FFFFFF", `t2-dh${i}`));
      }
      // the belt and its straps
      out.push(c.detail([sp(-0.2, 0.18), sp(0.2, 0.18), sp(0.195, 0.065), sp(-0.195, 0.065)], "#5E442C", "t2-belt", 0.012, 1), c.detail([sp(0.09, 0.176), sp(0.198, 0.176), sp(0.193, 0.07), sp(0.09, 0.07)], "#34241A", "t2-beltsh", 0, 1), ln(c, [sp(-0.19, 0.168), sp(-0.04, 0.172)], 0.008, "t2-belthi", "#A8804E"));
      for (const [i, dx] of [-0.145, -0.05, 0.05, 0.145].entries()) {
        out.push(c.detail([sp(dx - 0.042, 0.066), sp(dx + 0.042, 0.066), sp(dx + 0.04, -0.13), sp(dx, -0.175), sp(dx - 0.04, -0.13)], i > 1 ? "#3E2C1C" : "#5A4028", `t2-t${i}`, 0.01));
        out.push(ln(c, [sp(dx - 0.028, 0.045), sp(dx - 0.026, -0.11)], 0.006, `t2-th${i}`, i > 1 ? "#6A4E32" : "#9A7448"), c.detail(ellipse(sp(dx, -0.1)[0], sp(dx, -0.1)[1], 0.013, 0.013, 8), "#D9B04A", `t2-ts${i}`, 0.005));
      }
      const b = sp(0, 0.122);
      out.push(c.detail(ellipse(b[0], b[1], 0.062, 0.06, 16), "#F2C24A", "t2-buck", 0.012), c.detail(ellipse(b[0] + 0.008, b[1] - 0.008, 0.042, 0.04, 14), "#B4801E", "t2-buck2"), c.detail(ellipse(b[0] - 0.024, b[1] + 0.024, 0.012, 0.009, 8), "#FFFFFF", "t2-buckhi"));
      out.push(...boots(c, "#5A4430"));
      for (const k of ["legL", "legR"] as const) {
        out.push(flare(c, S[k].knee, S[k].ankle, 0.12, 0.26, 0.112, 0.1, "#C89A3A", `t2-bc${k}`));
        for (const [i, t] of [0.42, 0.56, 0.7].entries()) out.push(c.stroke(seg(along(S[k].knee, S[k].ankle, t), along(S[k].knee, S[k].ankle, t + 0.05), 0.072).filter((_, j) => j === 0 || j === 2), 0.012, `t2-lace${k}${i}`, "#2E2014"));
        out.push(c.detail(ellipse(S[k].knee[0], S[k].knee[1], 0.082, 0.092, 14), "#46528A", `t2-kn${k}`, 0.012), c.detail(ellipse(S[k].knee[0] + 0.02, S[k].knee[1] - 0.014, 0.054, 0.066, 12), "#2C366A", `t2-kn2${k}`), c.detail(ellipse(S[k].knee[0] - 0.034, S[k].knee[1] + 0.034, 0.02, 0.014, 8), "#A6B4E6", `t2-kh${k}`));
      }
      for (const k of (["armL", "armR"] as const).filter((a) => !c.behind[a])) {
        const A = S[k];
        // rings of mail down the upper arm, then the gold bracer with its two dark bands
        for (const [i, t] of [0.46, 0.58, 0.7, 0.82].entries()) out.push(c.stroke(seg(along(A.sh, A.el, t), along(A.sh, A.el, t + 0.01), 0.092).filter((_, j) => j === 0 || j === 3), 0.01, `t2-r${k}${i}`, "#3E4A76"));
        out.push(flare(c, A.el, A.ha, 0.02, 0.2, 0.1, 0.088, "#E4BC5A", `t2-br${k}`));
        for (const [i, t] of [0.4, 0.66].entries()) out.push(c.detail(seg(along(A.el, A.ha, t), along(A.el, A.ha, t + 0.07), 0.078), "#7A5A1E", `t2-bb${k}${i}`));
      }
      return out;
    },
    top: (c, x) => {
      const out: React.ReactNode[] = [];
      for (const k of (["armL", "armR"] as const).filter((a) => !c.behind[a])) {
        const A = c.S[k];
        const s = k === "armR" ? 1 : -1;
        const lit = s < 0;
        out.push(c.shape(ellipse(A.sh[0] + s * 0.02, A.sh[1] + 0.03, 0.165, 0.125, 18), lit ? "#52609C" : "#46528A", `t2-pd${k}`));
        out.push(c.detail(ellipse(A.sh[0] + s * 0.04, A.sh[1] - 0.024, 0.13, 0.076, 14), lit ? "#38447A" : "#262F5A", `t2-pd2${k}`, 0.01));
        out.push(ln(c, [[A.sh[0] - 0.1, A.sh[1] + 0.09], [A.sh[0] - 0.01, A.sh[1] + 0.128], [A.sh[0] + 0.08, A.sh[1] + 0.1]], 0.012, `t2-ph${k}`, lit ? "#B4C0EC" : "#7E8CC2"));
        out.push(c.detail(ellipse(A.sh[0] - s * 0.075, A.sh[1] + 0.05, 0.06, 0.06, 16), "#D8DFEE", `t2-cd${k}`, 0.012), c.detail(ellipse(A.sh[0] - s * 0.075 + 0.01, A.sh[1] + 0.04, 0.038, 0.038, 12), "#98A4C2", `t2-ce${k}`), c.detail(ellipse(A.sh[0] - s * 0.075 - 0.02, A.sh[1] + 0.07, 0.012, 0.009, 8), "#FFFFFF", `t2-cf${k}`));
      }
      out.push(...drawHeroFront(c, { ...heroFace(THOR_FACE, x, "#CFEBFF", "#FFFFFF"), rich: true }));
      out.push(c.stroke(c.H([[0.112, 0.362], [0.094, 0.318]]), 0.007, "t2-scar", "#B0584A"), c.stroke(c.H([[0.086, 0.226], [0.076, 0.196]]), 0.007, "t2-scar2", "#B0584A"));
      out.push(...thorHelm(c));
      out.push(...eyeLamps(c, burnK(x.glow), "#6AC4FF", "#FFFFFF", x.f));
      if (x.item) {
        const A = c.S.armR;
        const d = handDir(A);
        const a = ((x.hold ?? 24) * Math.PI) / 180;
        const u: Pt = [d[0] * Math.cos(a) - d[1] * Math.sin(a), d[0] * Math.sin(a) + d[1] * Math.cos(a)];
        const p: Pt = [A.ha[0] + d[0] * 0.085, A.ha[1] + d[1] * 0.085];
        out.push(...hammerRich(c, p, u), ...gripFist(c, p, u, THOR_FACE.skin, "t2-g"));
      }
      return out;
    },
  },
  // Superman: the same suit as `superman` with volume: lit and dark sides on the shield, the trunks, the belt and the boots, a cape with folds.
  super2: {
    h: 1.08,
    arms: [13, 13],
    stance: { legR: [9, 1], legL: [-9, -1], toeR: 0.45, toeL: -0.45 },
    look: { kind: "civ", torso: "#2458C8", arm: "#2458C8", fore: "#2458C8", hand: SUPER_FACE.skin, leg: "#2458C8", shin: "#D0202A", foot: "#D0202A", skin: SUPER_FACE.skin, hair: SUPER_FACE.skin, hairStyle: "bald", build: 1.17, shade: "#101A5A", rich: true, fine: true, ...HEAD_FIT },
    gc: "#FF3A2A",
    under: (c, x) => (x.item ? capeRich(c, x, "#D0202A", 1.08, "#7A0E22") : []),
    over: (c, x) => {
      const sp = c.S.sp;
      const S = c.S;
      const B = "#2458C8";
      const R = "#D0202A";
      const b = sp(0, 0.15);
      const at = ([x, y]: Pt) => sp(x * 0.215, 0.725 + y * 0.2);
      const out: React.ReactNode[] = [...flat(physique(c, B, "#0E1450")), ...limbLight(c, B, R, B, B), ...depthPass(c, B, B, R, B, B, "#1A1250"), ...boots(c, R)];
      for (const k of ["legL", "legR"] as const) {
        // the boot's top is cut in a V: the blue of the leg runs down into it, lit and shaded like the leg
        const G = S[k];
        const z = (t: number, w: number): Pt => {
          const a = along(G.knee, G.ankle, t);
          return [a[0] + w, a[1]];
        };
        out.push(c.detail([z(-0.16, -0.08), z(-0.16, 0.08), z(0.02, 0.092), z(0.2, 0), z(0.02, -0.092)], B, `s2-v${k}`));
        out.push(c.detail([z(-0.16, 0.036), z(-0.16, 0.08), z(0.02, 0.092), z(0.11, 0.046), z(0.03, 0.05)], "#15307E", `s2-vsh${k}`, 0, 1), ln(c, [z(-0.14, -0.056), z(0.0, -0.062)], 0.018, `s2-vhi${k}`, "#7EA6F6"), ln(c, [z(0.02, -0.094), z(0.2, 0), z(0.02, 0.094)], 0.02, `s2-vr${k}`, "#F0555E"), ln(c, [z(0.045, -0.098), z(0.228, 0), z(0.045, 0.098)], 0.009, `s2-vl${k}`));
        out.push(ln(c, [along(S[k].knee, S[k].ankle, 0.3), along(S[k].knee, S[k].ankle, 0.82)], 0.005, `s2-bs${k}`, "#6A0A1A"));
      }
      for (const k of ["armL", "armR"] as const) out.push(c.detail(seg(along(S[k].el, S[k].ha, 0.88), along(S[k].el, S[k].ha, 0.97), 0.069, 0.066), k === "armL" ? "#5A8AF0" : "#3A68D0", `s2-cf${k}`, 0.008, 1));
      out.push(
        c.detail([sp(-0.19, 0.14), sp(0.19, 0.14), sp(0.215, 0.03), sp(0.17, -0.07), sp(0.05, -0.165), sp(-0.05, -0.165), sp(-0.17, -0.07), sp(-0.215, 0.03)], R, "s2-tr", 0.012, 1),
        c.detail([sp(0.07, 0.12), sp(0.19, 0.12), sp(0.213, 0.03), sp(0.17, -0.068), sp(0.055, -0.155), sp(0.095, -0.03)], "#98142A", "s2-trsh", 0, 1),
        c.detail([sp(0.15, 0.1), sp(0.192, 0.1), sp(0.212, 0.03), sp(0.17, -0.066), sp(0.14, -0.08), sp(0.17, 0.02)], "#6A0C24", "s2-trdp", 0, 1),
        ln(c, [sp(-0.19, 0.03), sp(-0.15, -0.055), sp(-0.06, -0.135)], 0.009, "s2-trhi", "#F4747A"),
        c.detail([sp(-0.197, 0.2), sp(0.197, 0.2), sp(0.192, 0.1), sp(-0.192, 0.1)], "#F5C518", "s2-belt", 0.012, 1),
        c.detail([sp(0.09, 0.195), sp(0.195, 0.195), sp(0.19, 0.105), sp(0.09, 0.105)], "#C98A12", "s2-beltsh", 0, 1),
        ln(c, [sp(-0.185, 0.188), sp(-0.05, 0.192)], 0.008, "s2-belthi", "#FFF0A0"),
        c.detail(ellipse(b[0], b[1], 0.064, 0.052, 16), "#FFD94A", "s2-bk", 0.012),
        c.detail(ellipse(b[0] + 0.006, b[1] - 0.006, 0.04, 0.03, 14), "#C98A12", "s2-bk2", 0.005),
        c.detail(ellipse(b[0] - 0.03, b[1] + 0.022, 0.012, 0.008, 8), "#FFFFFF", "s2-bkhi"),
        ...capeYoke(c, R, "#98142A"),
        ...shield(c, at, R, "#F5C518", "s2-sh", x.flip),
        // the shield's far side in shadow, a light along its top edge
        c.detail(([[0.66, 0.99], [0.985, 0.56], [0, -0.985], [0.02, -0.78], [0.8, 0.54], [0.56, 0.86]] as Pt[]).map(at), "#8E1226", "s2-shfar"),
        ln(c, ([[-0.6, 0.93], [0.5, 0.93]] as Pt[]).map(at), 0.008, "s2-shhi", "#F78A8A"),
        c.detail(ellipse(sp(-0.2, 0.985)[0], sp(-0.2, 0.985)[1], 0.026, 0.026, 10), "#FFD94A", "s2-clL", 0.009),
        c.detail(ellipse(sp(0.2, 0.985)[0], sp(0.2, 0.985)[1], 0.026, 0.026, 10), "#C98A12", "s2-clR", 0.009),
      );
      return out;
    },
    top: (c, x) => [...drawHeroFront(c, { ...heroFace(SUPER_FACE, x, "#FF3A2A", "#FFE0D0"), rich: true }), ...eyeBurn(c, burnK(x.glow), "#FF2A1A", "#FFF0E6", x.f, false)],
  },
  // Mister Fantastic: the old Fantastic Four suit in the richer look, brown hair gone grey at the temples. (His arms are drawn longer by the pose: he stretches.)
  reed2: {
    h: 1.05,
    arms: [10, 10],
    stance: { legR: [8, 1], legL: [-8, -1], toeR: 0.45, toeL: -0.45 },
    look: { kind: "civ", torso: "#4A8AD8", arm: "#4A8AD8", fore: "#4A8AD8", hand: "#F0F2FA", leg: "#3A76C0", shin: "#F0F2FA", foot: "#F0F2FA", skin: REED_FACE.skin, hair: REED_FACE.skin, hairStyle: "bald", build: 0.98, shade: "#14205A", rich: true, fine: true, ...HEAD_FIT },
    over: (c) => {
      const sp = c.S.sp;
      const e = sp(0, 0.74);
      return [
        ...flat(physique(c, "#4A8AD8", "#1A2A5A")),
        ...limbLight(c, "#3A76C0", "#F0F2FA", "#4A8AD8", "#4A8AD8"),
        ...depthPass(c, "#4A8AD8", "#3A76C0", "#F0F2FA", "#4A8AD8", "#4A8AD8", "#1A2250"),
        ...[-1, 1].map((sd) => c.stroke([fp(c, sd * 0.86, 0.94), fp(c, sd * 0.8, 0.55), fp(c, sd * 0.84, 0.18)], 0.007, `r2-seam${sd}`, "#2A55A0")),
        c.detail(ellipse(e[0] + 0.01, e[1] - 0.012, 0.104, 0.104, 20), "#24488C", "r2-discsh"),
        c.detail(ellipse(e[0], e[1], 0.1, 0.1, 20), "#F4F4FA", "r2-disc", 0.012),
        c.stroke([[e[0] + 0.02, e[1] - 0.06], [e[0] + 0.02, e[1] + 0.06], [e[0] - 0.045, e[1] - 0.015], [e[0] + 0.05, e[1] - 0.015]], 0.022, "r2-4", "#2A5AB0"),
        ...belt(c, "#24407A"),
        ...boots(c, "#F0F2FA"),
        ...ffCollar(c),
      ];
    },
    top: (c, x) => [
      ...drawHeroFront(c, { ...heroFace(REED_FACE, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF"), rich: true }),
      ...[-1, 1].map((s) => c.detail(c.H([[s * 0.158, 0.27], [s * 0.186, 0.33], [s * 0.188, 0.4], [s * 0.168, 0.42], [s * 0.15, 0.34]]), s < 0 ? "#D8DCE8" : "#A8AEC2", `r2-grey${s}`, 0, 1)),
    ],
  },
  // The Hulk of the classic comics (Secret Wars, 1984): bare chest, torn purple trousers, bare feet. The gladiator's plate belongs to `hulk`.
  hulk2: {
    h: 1.3,
    arms: [28, 28],
    stance: { legR: [15, 1], legL: [-15, -1], toeR: 0.5, toeL: -0.5 },
    look: { kind: "civ", torso: HULK_G, arm: HULK_G, fore: HULK_G, hand: HULK_G, leg: "#5B3C96", shin: HULK_G, foot: HULK_G, skin: HULK_G, hair: HULK_G, hairStyle: "bald", build: 1.62, shade: "#0E2A1E", rich: true, fine: true, ...HEAD_FIT, headScale: 0.78, headLift: -0.03, handK: 1.42 },
    gc: "#B8FF6A",
    mood: "angry",
    over: (c) => {
      const sp = c.S.sp;
      const S = c.S;
      const P = "#5B3C96";
      const D = mixHex(HULK_G, "#0E2A1E", 0.55);
      const L = mixHex(HULK_G, "#F0FFB0", 0.42);
      const out: React.ReactNode[] = [...flat(physique(c, HULK_G, "#0E2A1E")), ...limbLight(c, P, HULK_G, HULK_G, HULK_G), ...depthPass(c, HULK_G, P, HULK_G, HULK_G, HULK_G, "#0C2420")];
      for (const s of [-1, 1]) {
        // the slab of the chest, the ribs' muscle under the arm, the blocks of the stomach
        out.push(ln(c, [fp(c, s * 0.05, 0.9), fp(c, s * 0.4, 0.925), fp(c, s * 0.82, 0.86)], 0.011, `h2-cl${s}`, D));
        for (const [i, t] of [0.56, 0.49, 0.42].entries()) out.push(c.detail([fp(c, s * 0.93, t + 0.02), fp(c, s * 0.68, t - 0.002), fp(c, s * 0.72, t - 0.03), fp(c, s * 0.92, t - 0.016)], s < 0 ? mixHex(HULK_G, "#0E2A1E", 0.3) : D, `h2-ser${s}${i}`, 0, 1));
        for (const [i, t] of [0.545, 0.445, 0.345].entries()) out.push(c.detail([fp(c, s * 0.08, t), fp(c, s * 0.42, t + 0.008), fp(c, s * 0.42, t - 0.02), fp(c, s * 0.1, t - 0.026)], s < 0 ? L : mixHex(HULK_G, "#F0FFB0", 0.16), `h2-ab${s}${i}`, 0, 1));
      }
      for (const k of (["armL", "armR"] as const).filter((a) => !c.behind[a])) {
        const A = S[k];
        const lit = k === "armL";
        // the biceps' line, two veins down the forearm
        out.push(ln(c, [along(A.sh, A.el, 0.42), [along(A.sh, A.el, 0.66)[0] + 0.045, along(A.sh, A.el, 0.66)[1]], along(A.sh, A.el, 0.88)], 0.011, `h2-bi${k}`, D));
        out.push(ln(c, [along(A.el, A.ha, 0.12), [along(A.el, A.ha, 0.36)[0] - 0.02, along(A.el, A.ha, 0.36)[1]], along(A.el, A.ha, 0.62), [along(A.el, A.ha, 0.82)[0] - 0.016, along(A.el, A.ha, 0.82)[1]]], 0.008, `h2-v${k}`, lit ? L : D));
      }
      for (const k of ["legL", "legR"] as const) {
        const G = S[k];
        const sq = (p: Pt, r: Pt) => {
          const l = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1;
          return [(p[1] - r[1]) / l, (r[0] - p[0]) / l] as Pt; // across the bone, toward +x when it hangs straight down
        };
        const ns = sq(G.knee, G.ankle);
        const nt = sq(G.hip, G.knee);
        const q = (t: number, w: number): Pt => {
          const a = along(G.knee, G.ankle, t);
          return [a[0] + ns[0] * w, a[1] + ns[1] * w];
        };
        const up = (t: number, w: number): Pt => [along(G.knee, G.hip, t)[0] + nt[0] * w, along(G.knee, G.hip, t)[1] + nt[1] * w];
        out.push(ln(c, [q(0.24, -0.03), q(0.44, 0.03), q(0.7, 0.012)], 0.009, `h2-calf${k}`, D));
        // the trouser leg, torn off under the knee in long points
        out.push(c.shape([up(0.3, -0.106), up(0.1, -0.118), q(0.06, -0.134), q(0.3, -0.134), q(0.16, -0.085), q(0.38, -0.035), q(0.14, 0.0), q(0.31, 0.055), q(0.13, 0.09), q(0.26, 0.136), q(0.04, 0.134), up(0.1, 0.118), up(0.3, 0.106)], P, `h2-hem${k}`));
        out.push(c.detail([q(-0.3, 0.05), q(0.0, 0.05), q(0.14, 0.066), q(0.13, 0.09), q(0.25, 0.132), q(0.04, 0.132), q(-0.2, 0.114)], "#3A2270", `h2-hemsh${k}`));
        out.push(ln(c, [q(-0.1, -0.1), q(-0.02, -0.03), q(-0.06, 0.06)], 0.009, `h2-kf${k}`, "#38206C"), ln(c, [q(-0.2, -0.11), q(0.08, -0.115)], 0.016, `h2-kh${k}`, "#9A7AD8"));
        out.push(...bareFoot(c, k, HULK_G));
      }
      out.push(
        c.detail([sp(-0.21, 0.21), sp(0.21, 0.21), sp(0.2, -0.08), sp(0.06, -0.17), sp(-0.06, -0.17), sp(-0.2, -0.08)], P, "h2-seat", 0.012, 1),
        c.detail([sp(0.07, 0.19), sp(0.205, 0.19), sp(0.196, -0.075), sp(0.055, -0.16), sp(0.1, 0.0)], "#3A2270", "h2-seatsh", 0, 1),
        c.detail([sp(-0.213, 0.225), sp(0.213, 0.225), sp(0.21, 0.14), sp(-0.21, 0.14)], "#4A2E84", "h2-waist", 0.012, 1),
        c.detail([sp(0.09, 0.22), sp(0.211, 0.22), sp(0.208, 0.145), sp(0.09, 0.145)], "#2A1658", "h2-waistsh", 0, 1),
        ln(c, [sp(-0.2, 0.212), sp(-0.03, 0.216)], 0.008, "h2-waisthi", "#9A7AD8"),
        ...[-0.13, -0.05, 0.05, 0.13].map((dx) => ln(c, [sp(dx, 0.13), sp(dx * 1.12, 0.05)], 0.007, `h2-pl${dx}`, "#2E1A60")),
        ln(c, [sp(0, 0.14), sp(0.006, -0.02), sp(-0.004, -0.15)], 0.007, "h2-fly", "#2E1A60"),
      );
      return out;
    },
    top: (c, x) => {
      const D = mixHex(HULK_G, "#0E2A1E", 0.5);
      const angry = x.mood === "angry" || x.expr === "grit" || x.expr === "shout";
      const y = angry ? -0.008 : x.expr === "scared" || x.mood === "wide" ? 0.014 : 0;
      return [
        // the neck runs out into the shoulders
        c.shape([c.S.sp(-0.4, 0.97), c.S.sp(-0.27, 1.05), c.S.sp(-0.15, 1.13), c.S.sp(0.15, 1.13), c.S.sp(0.27, 1.05), c.S.sp(0.4, 0.97), c.S.sp(0, 0.92)], HULK_G, "h2-trap", { smoothing: 1 }),
        c.detail([c.S.sp(0.02, 0.96), c.S.sp(0.22, 0.955), c.S.sp(0.39, 0.972), c.S.sp(0.27, 1.04), c.S.sp(0.15, 1.12), c.S.sp(0.08, 1.08)], D, "h2-trapsh", 0, 1),
        ...[-1, 1].map((s) => ln(c, [c.S.sp(s * 0.12, 1.1), c.S.sp(s * 0.1, 1.02), c.S.sp(s * 0.03, 0.955)], 0.013, `h2-nk${s}`, D)),
        ...drawHeroFront(c, { ...heroFace(HULK_FACE, x, "#B8FF6A", "#F4FFD0"), lift: -0.03, rich: true }).filter((n) => String((n as React.ReactElement)?.key) !== "h-shine"),
        ...hulkHair(c, x),
        // the heavy brow over the eyes, and the lines above it
        ...[-1, 1].map((s) => c.detail(c.H([[s * 0.012, 0.318 + y * 1.6], [s * 0.05, 0.352 + y], [s * 0.11, 0.362 + y], [s * 0.168, 0.342 + y], [s * 0.166, 0.312 + y], [s * 0.1, 0.318 + y], [s * 0.05, 0.31 + y]]), mixHex(HULK_G, s < 0 ? "#F0FFB0" : "#0E2A1E", s < 0 ? 0.12 : 0.28), `h2-ridge${s}`, 0, 1)),
        ...[-1, 1].map((s) => ln(c, c.H([[s * 0.008, 0.3 + y * 1.6], [s * 0.05, 0.306 + y], [s * 0.11, 0.315 + y], [s * 0.166, 0.306 + y]]), 0.017, `h2-brow${s}`, "#0F1A12")),
        ln(c, c.H([[-0.02, 0.352 + y], [0, 0.335 + y], [0.02, 0.352 + y]]), 0.008, "h2-knot", D),
        ln(c, c.H([[-0.152, 0.35 + y], [-0.1, 0.356 + y], [-0.045, 0.342 + y]]), 0.009, "h2-ridgehi", mixHex(HULK_G, "#F0FFB0", 0.4)),
        ...eyeBurn(c, burnK(x.glow), "#B8FF6A", "#FFFFFF", x.f, false),
      ];
    },
  },
};

// ---- the Superior Iron Man Short (December 28, 2026). His armour is living white metal: one smooth skin with a cool lavender shade, soft
// round lamps that are blue, and red once `glow` passes 0.7 (he is angry). `hold` 0..1 pours the faceplate shut from the temples.
const TONY_FACE: HeroFace = { skin: "#EDB890", iris: "#3E86C8", brow: "#1A1216", hair: "super", hairColor: "#1E161C", hairLite: "#54486A", hairDark: "#0C080C", jaw: 0.72, curl: false, goatee: "#1E151A" };
const SM = { w: "#E9ECF6", sh: "#9BA3C6", dp: "#535B86", jt: "#343A56", jd: "#1D2036", lite: "#FFFFFF", blue: "#5CC8FF", red: "#FF3A2E" };
/** A lamp set in a suit: a dark socket, the light, its hot heart and its glow (out for the "dark" drawing, like the eyes). */
const suitLamp = (c: FigureCtx, p: Pt, rx: number, ry: number, key: string, col: string, k = 1, deg = 0): React.ReactNode[] => {
  if (rx < 0.004) return [];
  const e = (m: number) => ell(p[0], p[1], rx * m, ry * m, deg, 18);
  const off = LAMPS.off;
  return [
    c.detail(e(1.24), SM.jt, `lp-r${key}`, 0.007),
    c.detail(e(1), off ? "#000000" : mixHex(col, "#10203A", 0.2 * (1 - k)), `lp-a${key}`),
    c.detail(e(0.7), off ? "#000000" : mixHex(col, "#FFFFFF", 0.42), `lp-b${key}`),
    c.detail(e(0.4), off ? "#000000" : mixHex(col, "#FFFFFF", 0.86), `lp-c${key}`),
    ...(off ? [] : [<Flare key={`lp-f${key}`} at={[p[0], p[1], 0.3]} size={5.2 * Math.max(rx, ry)} color={col} power={1.3} k={0.34 * k} />]),
  ];
};
/** What colour his lamps are: blue, through a flash of white, to red. */
const simCol = (x: X) => mixHex(SM.blue, SM.red, burnK(x.glow));
/** A plate's edge: a dark seam with a thin light just under it. */
const plate = (c: FigureCtx, pts: Pt[], key: string, w = 0.008): React.ReactNode[] => [
  ln(c, pts.map(([a, b]) => [a + 0.004, b - 0.009] as Pt), w * 0.8, `${key}-l`, SM.lite),
  ln(c, pts, w, `${key}-d`, SM.dp),
];
const simSuit = (c: FigureCtx, x: X): React.ReactNode[] => {
  const S = c.S;
  const sp = S.sp;
  const col = simCol(x);
  const out: React.ReactNode[] = [
    ...flat(physique(c, SM.w, "#3E4674")).filter((n) => !/ph-ab|ph-ser|ph-stern/.test(String((n as React.ReactElement)?.key))),
    ...limbLight(c, SM.w, SM.w, SM.w, SM.w),
    ...depthPass(c, SM.w, SM.w, SM.w, SM.w, SM.w, "#4A5284"),
    // (his boots' shade is the chrome's lavender, not the warm one leather gets)
    ...boots(c, SM.w).flat().map((n) => (React.isValidElement(n) && /^(bootsh|bcr|bank)/.test(String(n.key)) ? React.cloneElement(n as React.ReactElement<{ fill: string }>, { fill: SM.sh }) : n)),
  ];
  // the dark, bending part under the plates: the sides of the waist and the front of the hips
  for (const s of [-1, 1]) {
    out.push(c.detail([fp(c, s * 0.99, 0.56), fp(c, s * 0.7, 0.5), fp(c, s * 0.56, 0.34), fp(c, s * 0.62, 0.2), fp(c, s * 0.99, 0.2)], s < 0 ? SM.jt : SM.jd, `sm-side${s}`, 0.008, 1));
    for (const [i, t] of [0.46, 0.39, 0.32, 0.25].entries()) out.push(ln(c, [fp(c, s * 0.97, t + 0.012), fp(c, s * 0.8, t), fp(c, s * 0.64, t - 0.004)], 0.007, `sm-rib${s}${i}`, s < 0 ? "#6A7298" : "#4A5174"));
  }
  // the breastplate: one shell, its lower edge a wide V, a sheen poured over the near side and a dark band of sky across the far one
  out.push(
    ...plate(c, [fp(c, -0.96, 0.66), fp(c, -0.5, 0.585), fp(c, 0, 0.535), fp(c, 0.5, 0.585), fp(c, 0.96, 0.66)], "sm-br", 0.012),
    c.detail([fp(c, 0.3, 0.9), fp(c, 0.62, 0.88), fp(c, 0.72, 0.74), fp(c, 0.52, 0.645), fp(c, 0.4, 0.62), fp(c, 0.52, 0.74)], SM.sh, "sm-ref", 0, 2),
    c.detail([fp(c, -0.78, 0.86), fp(c, -0.4, 0.9), fp(c, -0.24, 0.84), fp(c, -0.44, 0.8), fp(c, -0.66, 0.7), fp(c, -0.82, 0.72)], SM.lite, "sm-sheen", 0, 2),
    // the stomach plate: a long shield between the dark sides, cut across twice
    ...plate(c, [fp(c, -0.5, 0.42), fp(c, 0, 0.395), fp(c, 0.5, 0.42)], "sm-st1", 0.007),
    ...plate(c, [fp(c, -0.52, 0.3), fp(c, 0, 0.275), fp(c, 0.52, 0.3)], "sm-st2", 0.007),
    c.detail([fp(c, 0.26, 0.54), fp(c, 0.46, 0.5), fp(c, 0.44, 0.24), fp(c, 0.3, 0.22)], SM.sh, "sm-stsh", 0, 1),
    // the hips: the trunk runs into the thighs; two seams meet low in the middle, a dark line closes the waist
    c.detail([fp(c, -0.62, 0.205), fp(c, 0, 0.18), fp(c, 0.62, 0.205), fp(c, 0.62, 0.178), fp(c, 0, 0.15), fp(c, -0.62, 0.178)], SM.jt, "sm-waist", 0, 1),
    ...[-1, 1].map((s) => ln(c, [fp(c, s * 0.97, 0.16), fp(c, s * 0.55, 0.05), sp(s * 0.03, -0.05)], 0.011, `sm-vee${s}`, SM.dp)),
    c.detail([sp(0.05, 0.135), sp(0.18, 0.15), sp(0.2, 0.09), sp(0.1, 0.0), sp(0.03, -0.03)], SM.sh, "sm-hipsh", 0, 1),
    c.detail([sp(-0.17, 0.135), sp(-0.08, 0.125), sp(-0.1, 0.075), sp(-0.16, 0.1)], SM.lite, "sm-hiphi", 0, 2),
    // chrome: a hard dark band where the breastplate turns under, and one down the far side
    c.detail([fp(c, -0.72, 0.66), fp(c, -0.4, 0.632), fp(c, -0.12, 0.612), fp(c, -0.4, 0.606), fp(c, -0.74, 0.634)], SM.dp, "sm-band1", 0, 2),
    c.detail([fp(c, 0.12, 0.612), fp(c, 0.4, 0.632), fp(c, 0.72, 0.68), fp(c, 0.74, 0.634), fp(c, 0.4, 0.6)], SM.dp, "sm-band2", 0, 2),
    c.detail([fp(c, 0.74, 0.86), fp(c, 0.84, 0.8), fp(c, 0.8, 0.7), fp(c, 0.7, 0.72), fp(c, 0.74, 0.79)], SM.dp, "sm-band3", 0, 2),
  );
  // the lamps: a big one in the chest, one on each thigh and shin
  const B = sp(0, 0.735);
  out.push(...suitLamp(c, B, 0.066, 0.066, "chest", col));
  for (const k of ["legL", "legR"] as const) {
    const G = S[k];
    const kn = G.knee;
    const th = along(G.hip, kn, 0.52);
    const shn = along(kn, G.ankle, 0.42);
    const deg = (Math.atan2(kn[0] - G.hip[0], G.hip[1] - kn[1]) * 180) / Math.PI;
    out.push(ln(c, [[kn[0] - 0.09, kn[1] + 0.09], [kn[0], kn[1] + 0.056], [kn[0] + 0.09, kn[1] + 0.09]], 0.009, `sm-ka${k}`, SM.dp));
    out.push(c.detail(ellipse(kn[0], kn[1], 0.068, 0.074, 16), SM.w, `sm-kn${k}`, 0.01), c.detail(ell(kn[0] + 0.022, kn[1] - 0.012, 0.038, 0.054, 0), SM.sh, `sm-kns${k}`), c.detail(ellipse(kn[0] - 0.026, kn[1] + 0.03, 0.017, 0.013, 8), SM.lite, `sm-knh${k}`));
    out.push(...suitLamp(c, th, 0.028, 0.05, `th${k}`, col, 0.75, deg));
    out.push(...suitLamp(c, shn, 0.022, 0.04, `sh${k}`, col, 0.7, deg));
    // the boot's seam
    out.push(ln(c, [[G.ankle[0] - 0.066, G.ankle[1] + 0.075], [G.ankle[0], G.ankle[1] + 0.05], [G.ankle[0] + 0.066, G.ankle[1] + 0.075]], 0.009, `sm-an${k}`, SM.dp));
  }
  for (const k of (["armL", "armR"] as const).filter((a) => !c.behind[a])) {
    const A = S[k];
    // the dark elbow, the forearm's shell and its lamp
    out.push(c.detail(ellipse(A.el[0], A.el[1], 0.068, 0.07, 18), SM.jt, `sm-elb${k}`, 0.008), c.detail(ellipse(A.el[0] - 0.012, A.el[1] + 0.012, 0.036, 0.034, 14), SM.dp, `sm-elc${k}`));
    out.push(streak(c, A.sh, A.el, 0.34, 0.78, -0.02, 0.02, SM.dp, `sm-upd${k}`));
    out.push(flare(c, A.el, A.ha, 0.14, 0.96, 0.084, 0.06, SM.w, `sm-fo${k}`));
    const n: Pt = [A.ha[1] - A.el[1], A.el[0] - A.ha[0]];
    const L = Math.hypot(n[0], n[1]) || 1;
    const sd = n[0] >= 0 ? 1 : -1;
    const at = (t: number, o: number): Pt => { const q = along(A.el, A.ha, t); return [q[0] + (sd * n[0] * o) / L, q[1] + (sd * n[1] * o) / L]; };
    out.push(c.detail([at(0.18, 0.074), at(0.92, 0.054), at(0.92, 0.02), at(0.5, 0.034), at(0.18, 0.04)], SM.sh, `sm-fosh${k}`, 0, 1));
    out.push(ln(c, [at(0.2, -0.056), at(0.5, -0.052), at(0.88, -0.04)], 0.013, `sm-fohi${k}`, SM.lite));
    out.push(...suitLamp(c, at(0.44, 0), 0.026, 0.046, `fo${k}`, col, 0.8, (Math.atan2(A.ha[0] - A.el[0], A.el[1] - A.ha[1]) * 180) / Math.PI));
  }
  return out;
};
/** The round shoulder shells, over the tops of the arms. */
const simShoulders = (c: FigureCtx, x: X): React.ReactNode[] => (["armL", "armR"] as const).filter((a) => !c.behind[a]).flatMap((k) => {
  const A = c.S[k];
  const s = k === "armR" ? 1 : -1;
  const p: Pt = [A.sh[0] + s * 0.012, A.sh[1] + 0.012];
  return [
    c.shape(ellipse(p[0], p[1], 0.13, 0.108, 22), SM.w, `sm-pd${k}`),
    c.detail(ell(p[0] + 0.042, p[1] - 0.03, 0.08, 0.074, 0, 18), SM.sh, `sm-pds${k}`),
    c.detail(ell(p[0] + 0.012, p[1] - 0.008, 0.074, 0.068, 0, 18), SM.w, `sm-pdm${k}`),
    ln(c, [[p[0] - 0.1, p[1] + 0.036], [p[0] - 0.056, p[1] + 0.084], [p[0] + 0.02, p[1] + 0.098]], 0.016, `sm-pdh${k}`, SM.lite),
    ln(c, [[p[0] - 0.112, p[1] - 0.042], [p[0] - 0.02, p[1] - 0.08], [p[0] + 0.1, p[1] - 0.05]], 0.011, `sm-pde${k}`, SM.dp),
    ...suitLamp(c, [p[0] + s * 0.012, p[1] - 0.004], 0.036, 0.036, `sd${k}`, simCol(x), 0.85),
  ];
});
/** Leaves the bare neck out: a suit's collar takes its place. */
const noNeck = (n: React.ReactNode) => !/^h-(neck|cord|collar)/.test(String((n as React.ReactElement)?.key));
/** The cowl round his face (open on top: his own hair shows), a disc on each temple, and the metal that pours over the face. */
const simHead = (c: FigureCtx, x: X): React.ReactNode[] => {
  const H = c.H;
  const nb = -HEAD_FIT.headLift - 0.03;
  const col = simCol(x);
  const shut = Math.max(0, Math.min(1, x.hold ?? 0));
  // his hair lies down as the metal comes over it
  const flatHair = (q: Pt[]): Pt[] => q.map(([a, b]) => [a * (1 - 0.12 * Math.min(1, shut * 2)), b > 0.5 ? 0.5 + (b - 0.5) * (1 - 0.62 * Math.min(1, shut * 2)) : b] as Pt);
  const out: React.ReactNode[] = [...drawHeroFront(c, { ...heroFace(TONY_FACE, { ...x, glow: 0 }, "#A8DCFF", "#FFFFFF"), rich: true }).filter(noNeck)];
  out.push(
    c.shape(H(flatHair([[-0.128, 0.4], [-0.158, 0.47], [-0.128, 0.55], [-0.07, 0.565], [-0.028, 0.606], [0.03, 0.59], [0.076, 0.602], [0.12, 0.556], [0.156, 0.5], [0.14, 0.41], [0.08, 0.402], [0.03, 0.424], [-0.03, 0.404], [-0.08, 0.416]])), TONY_FACE.hairColor, "sm-quiff", { smoothing: 1 }),
    c.detail(H(flatHair([[-0.126, 0.45], [-0.112, 0.526], [-0.05, 0.552], [-0.016, 0.584], [-0.026, 0.53], [-0.08, 0.5]])), TONY_FACE.hairLite, "sm-qhi", 0, 2),
    ...([[[-0.04, 0.41], [-0.03, 0.48], [0.01, 0.56]], [[0.03, 0.43], [0.05, 0.5], [0.07, 0.575]], [[0.09, 0.41], [0.108, 0.47], [0.112, 0.535]]] as Pt[][]).map((q, i) => ln(c, H(flatHair(q)), 0.007, `sm-ql${i}`, mixHex(TONY_FACE.hairColor, TONY_FACE.hairLite, 0.75))),
  );
  // the neck of the suit
  out.push(
    c.shape(H([[-0.112, 0.03], [0, -0.03], [0.112, 0.03], [0.142, nb + 0.03], [0.08, nb - 0.02], [0, nb - 0.036], [-0.08, nb - 0.02], [-0.142, nb + 0.03]]), SM.jt, "sm-neck", { smoothing: 1 }),
    ...[-0.05, -0.085].map((y, i) => ln(c, H([[-0.1, y + 0.02], [0, y - 0.01], [0.1, y + 0.02]]), 0.007, `sm-nk${i}`, "#5C6488")),
  );
  // the cowl: outside past the ears and under the jaw, inside along the cheek
  const O: Pt[] = [[0.118, 0.468], [0.176, 0.43], [0.206, 0.35], [0.21, 0.25], [0.194, 0.13], [0.156, 0.03], [0.09, -0.046], [0, -0.07]];
  const I: Pt[] = [[0, -0.022], [0.056, -0.012], [0.1, 0.018], [0.138, 0.076], [0.152, 0.15], [0.16, 0.24], [0.158, 0.33], [0.142, 0.39], [0.104, 0.42]];
  out.push(c.shape(H([...O, ...mirX(O).slice(1), ...mirX(I), ...I.slice(1)]), SM.w, "sm-cowl", { smoothing: 1 }));
  out.push(
    c.detail(H([[0.176, 0.428], [0.204, 0.35], [0.208, 0.25], [0.192, 0.13], [0.155, 0.032], [0.09, -0.043], [0.02, -0.064], [0.06, -0.03], [0.12, 0.02], [0.16, 0.09], [0.178, 0.17], [0.184, 0.27], [0.18, 0.36]]), SM.sh, "sm-cowlsh", 0, 1),
    ln(c, H([[-0.188, 0.36], [-0.194, 0.25], [-0.178, 0.14], [-0.142, 0.046]]), 0.012, "sm-cowlhi", SM.lite),
    ln(c, H(mirX(O)), 0.012, "sm-cowlL"),
    ln(c, H(O), 0.012, "sm-cowlR"),
    c.detail(H([[-0.176, 0.2], [-0.166, 0.13], [-0.13, 0.05], [-0.09, 0.0], [-0.13, 0.034], [-0.166, 0.1]]), SM.dp, "sm-cowlbd", 0, 2),
    // the shadow the cowl throws on the cheeks
    ln(c, H([[-0.15, 0.32], [-0.15, 0.2], [-0.136, 0.1], [-0.1, 0.034]]), 0.008, "sm-cst", mixHex(TONY_FACE.skin, "#6A1E38", 0.4)),
    // the points that run in over the cheekbones and the jaw's seam
    ...[-1, 1].flatMap((s) => [
      c.detail(H((s > 0 ? (q: Pt[]) => q : mirX)([[0.166, 0.262], [0.132, 0.2], [0.112, 0.152], [0.15, 0.15], [0.168, 0.2]])), s < 0 ? SM.w : SM.sh, `sm-ck${s}`, 0, 0),
      ln(c, H((s > 0 ? (q: Pt[]) => q : mirX)([[0.16, 0.268], [0.132, 0.2], [0.112, 0.152], [0.15, 0.148]])), 0.009, `sm-ckl${s}`),
      ln(c, H([[s * 0.15, 0.066], [s * 0.18, 0.09], [s * 0.2, 0.15]]), 0.006, `sm-jw${s}`, SM.dp),
    ]),
  );
  // the metal pours in from the temples: two tongues that meet down the middle, the brow and chin last
  if (shut > 0.01) {
    const e = shut * shut * (3 - 2 * shut);
    if (e > 0.985) {
      const F: Pt[] = [[0, 0.5], [0.09, 0.482], [0.15, 0.42], [0.166, 0.32], [0.162, 0.2], [0.142, 0.09], [0.1, 0.012], [0.045, -0.026], [0, -0.03]];
      out.push(c.shape(H([...F, ...mirX(F).slice(1, -1)]), SM.w, "sm-face", { smoothing: 1 }));
      out.push(c.shape(H([[-0.2, 0.36], [-0.186, 0.45], [-0.12, 0.53], [0, 0.556], [0.12, 0.53], [0.186, 0.45], [0.2, 0.36], [0.15, 0.4], [0.07, 0.44], [0, 0.448], [-0.07, 0.44], [-0.15, 0.4]]), SM.w, "sm-crown", { smoothing: 1 }));
      out.push(
        c.detail(H([[0.04, 0.548], [0.12, 0.526], [0.184, 0.448], [0.196, 0.366], [0.15, 0.402], [0.1, 0.43], [0.13, 0.47]]), SM.sh, "sm-crownsh", 0, 1),
        c.detail(H([[0.07, 0.42], [0.146, 0.4], [0.16, 0.32], [0.156, 0.2], [0.138, 0.094], [0.098, 0.016], [0.045, -0.02], [0.09, 0.06], [0.112, 0.16], [0.116, 0.26], [0.1, 0.34]]), SM.sh, "sm-facesh", 0, 1),
        c.detail(H([[-0.12, 0.47], [-0.06, 0.52], [0.0, 0.53], [-0.05, 0.49], [-0.1, 0.44]]), SM.lite, "sm-facehi", 0, 2),
        c.detail(H([[-0.126, 0.21], [-0.1, 0.22], [-0.086, 0.12], [-0.108, 0.1]]), SM.lite, "sm-facehi2", 0, 2),
        // the seams: from the eyes to the jaw, the mouth a thin line
        ...[-1, 1].map((s) => ln(c, H([[s * 0.13, 0.226], [s * 0.098, 0.15], [s * 0.082, 0.06], [s * 0.054, -0.016]]), 0.008, `sm-fs${s}`, SM.dp)),
        ln(c, H([[-0.052, 0.082], [0, 0.074], [0.052, 0.082]]), 0.01, "sm-fm", SM.dp),
        ln(c, H([[-0.2, 0.36], [-0.186, 0.45], [-0.12, 0.53], [0, 0.556], [0.12, 0.53], [0.186, 0.45], [0.2, 0.36]]), 0.013, "sm-crownl"),
        ln(c, H([[-0.168, 0.405], [-0.08, 0.44], [0, 0.35], [0.08, 0.44], [0.168, 0.405]]), 0.009, "sm-peak", SM.dp),
        c.detail(H([[0.05, 0.4], [0.1, 0.4], [0.13, 0.33], [0.06, 0.3], [0.02, 0.318]]), SM.sh, "sm-browsh", 0, 1),
        c.detail(H([[-0.148, 0.3], [-0.142, 0.18], [-0.12, 0.09], [-0.09, 0.03], [-0.104, 0.1], [-0.126, 0.2]]), SM.dp, "sm-fband", 0, 2),
      );
      // two eyes of light, slanted
      for (const s of [-1, 1]) {
        const E: Pt[] = [[0.026, 0.25], [0.07, 0.27], [0.132, 0.296], [0.128, 0.262], [0.088, 0.24], [0.04, 0.236]];
        const q = s > 0 ? E : mirX(E);
        out.push(c.detail(H(q), LAMPS.off ? "#000000" : col, `sm-ey${s}`, 0.009, 0), c.detail(H(q.map(([a, b]) => [s * 0.082 + (a - s * 0.082) * 0.66, 0.26 + (b - 0.26) * 0.55] as Pt)), LAMPS.off ? "#000000" : mixHex(col, "#FFFFFF", 0.8), `sm-eh${s}`, 0, 0));
        const at = H([[s * 0.082, 0.26]])[0];
        if (!LAMPS.off) out.push(<Flare key={`sm-ef${s}`} at={[at[0], at[1], 0.5]} size={0.3} color={col} power={1.2} k={0.4} />);
      }
    } else {
      // [height, half the head's width there, how late the metal gets there]
      const ROW: [number, number, number][] = [[0.558, 0.05, 0.5], [0.53, 0.12, 0.46], [0.47, 0.176, 0.38], [0.4, 0.19, 0.2], [0.34, 0.166, 0.06], [0.28, 0.164, 0], [0.22, 0.162, 0.08], [0.16, 0.154, 0.18], [0.1, 0.144, 0.3], [0.04, 0.114, 0.42], [-0.018, 0.056, 0.5]].map(([y, w, lag]) => [y, y > 0.38 && e < lag + 0.12 ? w * lerp(0.8, 1, Math.max(0, (e - lag) / 0.12)) : w, lag] as [number, number, number]);
      for (const s of [-1, 1]) {
        const m = (q: Pt[]) => (s > 0 ? q : mirX(q));
        const edge: Pt[] = ROW.map(([y, w, lag], i) => {
          const k = Math.max(0, Math.min(1, (e - lag) / 0.5));
          return [w * (1 - k) + 0.016 * Math.sin(i * 2.1 + s + x.f * 0.5) * Math.sin(Math.PI * k), y];
        });
        const back: Pt[] = ROW.map(([y, w, lag]) => [w + (e > lag ? 0.004 : 0), y] as Pt).reverse();
        out.push(c.detail(H(m([...edge, ...back])), s < 0 ? SM.w : mixHex(SM.w, SM.sh, 0.4), `sm-pour${s}`, 0, 1));
        const on = edge.filter((_, i) => e > ROW[i][2] + 0.015);
        if (on.length > 2) {
          out.push(ln(c, H(on.map(([a, b]) => [s * (a + 0.02), b] as Pt)), 0.016, `sm-pourhi${s}`, s < 0 ? SM.lite : SM.sh));
          out.push(ln(c, H(on.map(([a, b]) => [s * a, b] as Pt)), 0.014, `sm-pourl${s}`));
          const rim = ROW.filter(([y, , lag]) => y > 0.33 && e > lag + 0.1).map(([y, w]) => [s * (w + 0.004), y] as Pt);
          if (rim.length > 1) out.push(ln(c, H(rim), 0.013, `sm-pourr${s}`));
        }
      }
    }
  }
  for (const s of [-1, 1]) {
    const p = H([[s * 0.196, 0.31]])[0];
    out.push(c.detail(ellipse(p[0], p[1], 0.043, 0.05, 18), s < 0 ? SM.w : SM.sh, `sm-disc${s}`, 0.011), ...suitLamp(c, p, 0.02, 0.025, `tp${s}`, col, 0.7));
  }
  return out;
};

// Daredevil: a dark red suit, a cowl with two small horns that leaves the jaw bare, red lenses, his stick in a closed hand.
const DD = { r: "#C2202A", d: "#7E0F1E", dp: "#480812", hi: "#F0564E" };
const MATT_FACE: HeroFace = { skin: "#EDBC98", iris: "#8A8A92", brow: "#6A2E16", hair: "none", hairColor: "#8A3A1A", hairLite: "#EDBC98", jaw: 0.9, cleft: true };
const ddHead = (c: FigureCtx, x: X): React.ReactNode[] => {
  const H = c.H;
  const nb = -HEAD_FIT.headLift - 0.03;
  const out = drawHeroFront(c, { ...heroFace(MATT_FACE, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF"), rich: true }).filter((n) => !UNDER_COWL.has(String((n as React.ReactElement)?.key)) && !/h-ear/.test(String((n as React.ReactElement)?.key)));
  out.push(c.shape(H([[-0.112, 0.02], [0, -0.05], [0.112, 0.03], [0.142, nb + 0.03], [0.08, nb - 0.02], [0, nb - 0.036], [-0.08, nb - 0.02], [-0.142, nb + 0.03]]), DD.d, "dd-neck", { smoothing: 1 }));
  // the cowl: over the skull and the nose, down past the ears to the jaw's corner
  const C: Pt[] = [[0, 0.532], [0.1, 0.512], [0.17, 0.45], [0.192, 0.35], [0.19, 0.24], [0.176, 0.13], [0.154, 0.062], [0.138, 0.13], [0.108, 0.176], [0.062, 0.184], [0.036, 0.158], [0, 0.146]];
  out.push(c.shape(H([...C, ...mirX(C).slice(1, -1)]), DD.r, "dd-cowl", { smoothing: 1 }));
  out.push(
    c.detail(H([[0.08, 0.515], [0.168, 0.448], [0.189, 0.35], [0.187, 0.24], [0.174, 0.13], [0.156, 0.075], [0.146, 0.14], [0.15, 0.24], [0.146, 0.35], [0.12, 0.43]]), DD.d, "dd-cowlsh", 0, 1),
    c.detail(H([[-0.15, 0.38], [-0.126, 0.45], [-0.06, 0.498], [-0.02, 0.5], [-0.08, 0.46], [-0.12, 0.4], [-0.136, 0.32]]), DD.hi, "dd-cowlhi", 0, 2),
    ln(c, H([[0, 0.52], [0, 0.4], [0, 0.31]]), 0.009, "dd-ridge", DD.dp),
    c.detail(H([[0.008, 0.3], [0.03, 0.2], [0.034, 0.162], [0.004, 0.15], [0.01, 0.2]]), DD.d, "dd-nosesh", 0, 1),
    // two short horns, growing out of the brow
    ...[-1, 1].flatMap((s) => {
      const m = s > 0 ? (q: Pt[]) => q : mirX;
      return [c.detail(H(m([[0.052, 0.426], [0.062, 0.5], [0.086, 0.572], [0.1, 0.52], [0.112, 0.436], [0.084, 0.418]])), s < 0 ? DD.r : DD.d, `dd-horn${s}`, 0.012, 1), ln(c, H(m([[0.068, 0.44], [0.074, 0.5], [0.085, 0.55]])), 0.009, `dd-hornh${s}`, s < 0 ? DD.hi : DD.r)];
    }),
  );
  const m = spMood(x);
  const clear = x.item ? 0 : Math.max(0, Math.min(1, x.hold ?? 0)); // (with no stick in his hand, `hold` is how clear his lenses are)
  const cost = x.item ? 0 : Math.max(0, (x.hold ?? 0) - 1); // (... and over 1 the trial is over: each lens goes dark and shows what the next look costs)
  const br = m === "angry" ? -0.012 : m === "sad" ? 0.008 : m === "wide" ? 0.014 : 0;
  const op = m === "wide" ? 1.24 : x.expr === "pain" ? 0.4 : 1;
  for (const s of [-1, 1]) {
    const E: Pt[] = [[0.03, 0.244], [0.05, 0.272 + br], [0.1, 0.292], [0.146, 0.292 - br], [0.138, 0.256], [0.1, 0.234], [0.06, 0.23]].map(([a, b]) => [a, 0.256 + (b - 0.256) * op] as Pt);
    const q = s > 0 ? E : mirX(E);
    if (cost > 0.02) {
      const k = 0.35 + 0.65 * cost;
      const g = (p: Pt[]): Pt[] => H(p.map(([a, b]) => [s * 0.09 + a * 0.05 * k, 0.262 + b * 0.062 * k] as Pt)); // ($, never mirrored)
      const S: Pt[] = [[0.88, 0.62], [0.5, 0.9], [-0.05, 1], [-0.62, 0.86], [-0.92, 0.52], [-0.62, 0.18], [0, 0], [0.62, -0.18], [0.92, -0.52], [0.62, -0.86], [0.05, -1], [-0.5, -0.9], [-0.88, -0.62]];
      const bar: Pt[] = [[0, 1.42], [0, 0], [0, -1.42]];
      const gold = LAMPS.off ? "#000000" : "#FFD23E";
      out.push(c.detail(H(q), "#2A060E", `dd-ey${s}`, 0.012, 1), ln(c, g(bar), 0.046 * k, `dd-$bo${s}`, "#2A060E"), ln(c, g(S), 0.056 * k, `dd-$so${s}`, "#2A060E"), ln(c, g(bar), 0.02 * k, `dd-$b${s}`, gold), ln(c, g(S), 0.03 * k, `dd-$s${s}`, gold));
    } else if (clear > 0.02) {
      // his sight comes back: the red goes out of the lens and there is an eye behind it (his gaze moves it)
      const g = x.L.gaze ?? [0, 0];
      const e = H([[s * 0.088 + g[0] * 0.012, 0.262 + g[1] * 0.01]])[0];
      const o = H([[0, 0]])[0];
      const u = H([[0.1, 0]])[0][0] - o[0];
      out.push(c.detail(H(q), mixHex("#F2483A", "#F4F8FF", clear), `dd-ey${s}`, 0.012, 1));
      if (clear > 0.4 && x.L.blink < 0.6) out.push(c.detail(ellipse(e[0], e[1], u * 0.24, u * 0.27, 16), "#8A5A2E", `dd-ir${s}`, 0.008), c.detail(ellipse(e[0], e[1], u * 0.11, u * 0.13, 12), "#1A0E10", `dd-pu${s}`), c.detail(ellipse(e[0] - u * 0.08, e[1] + u * 0.1, u * 0.06, u * 0.06, 10), "#FFFFFF", `dd-gl${s}`));
    } else out.push(c.detail(H(q), "#F2483A", `dd-ey${s}`, 0.012, 1), c.detail(H(q.map(([a, b]) => [s * 0.074 + (a - s * 0.074) * 0.45, 0.27 + (b - 0.256) * 0.36] as Pt)), "#FFB49A", `dd-eh${s}`, 0, 1));
    out.push(ln(c, H((s > 0 ? (r: Pt[]) => r : mirX)([[0.016, 0.282 + br * 1.4], [0.06, 0.306 + br], [0.12, 0.322], [0.166, 0.318]])), 0.014, `dd-br${s}`, DD.dp));
  }
  return out;
};
const ddSuit = (c: FigureCtx): React.ReactNode[] => {
  const S = c.S;
  const sp = S.sp;
  const out: React.ReactNode[] = [...flat(physique(c, DD.r, DD.dp)), ...limbLight(c, DD.r, DD.d, DD.r, DD.d), ...depthPass(c, DD.r, DD.r, DD.d, DD.r, DD.d, DD.dp), ...boots(c, DD.d)];
  // two Ds, one stepped behind the other, drawn with a brush
  const D = (dx: number, dy: number, key: string, col: string, w: number) => {
    const q = (u: number, v: number) => sp(u * 0.115 + dx, 0.74 + dy + v * 0.105);
    return [ln(c, [q(-0.42, 0.9), q(-0.42, 0), q(-0.42, -0.9)], w, `${key}a`, col), ln(c, [q(-0.7, 0.86), q(0.1, 0.86), q(0.62, 0.4), q(0.66, -0.24), q(0.2, -0.78), q(-0.7, -0.86)], w, `${key}b`, col)];
  };
  out.push(...D(-0.032, 0.018, "dd-d1", DD.dp, 0.03), ...D(0.038, -0.018, "dd-d2", DD.dp, 0.03));
  out.push(
    c.detail([sp(-0.2, 0.17), sp(0.2, 0.17), sp(0.196, 0.07), sp(-0.196, 0.07)], DD.d, "dd-belt", 0.011, 1),
    c.detail([sp(-0.045, 0.176), sp(0.045, 0.176), sp(0.045, 0.064), sp(-0.045, 0.064)], "#5A5F70", "dd-buck", 0.009, 1),
    ln(c, [sp(-0.03, 0.158), sp(0.02, 0.158)], 0.007, "dd-buckhi", "#B8BED0"),
  );
  for (const k of ["legL", "legR"] as const) {
    out.push(flare(c, S[k].knee, S[k].ankle, 0.1, 0.2, 0.088, 0.082, DD.d, `dd-bt${k}`));
    out.push(c.detail(ellipse(S[k].knee[0], S[k].knee[1] + 0.016, 0.056, 0.05, 14), DD.d, `dd-kn${k}`, 0.008), ln(c, [[S[k].knee[0] - 0.034, S[k].knee[1] + 0.03], [S[k].knee[0] - 0.006, S[k].knee[1] + 0.046]], 0.008, `dd-knh${k}`, DD.hi));
  }
  // the holster on the thigh
  const h = along(S.legL.hip, S.legL.knee, 0.42);
  const h2 = along(S.legL.hip, S.legL.knee, 0.72);
  out.push(c.detail(seg([h[0] - 0.05, h[1]], [h2[0] - 0.05, h2[1]], 0.036), DD.dp, "dd-hol", 0.009, 1), c.detail(seg([along(S.legL.hip, S.legL.knee, 0.5)[0] - 0.085, along(S.legL.hip, S.legL.knee, 0.5)[1]], [along(S.legL.hip, S.legL.knee, 0.5)[0] + 0.09, along(S.legL.hip, S.legL.knee, 0.5)[1]], 0.014), DD.dp, "dd-strap", 0.006));
  for (const k of (["armL", "armR"] as const).filter((a) => !c.behind[a])) {
    const A = S[k];
    out.push(flare(c, A.el, A.ha, 0.2, 0.34, 0.086, 0.078, DD.d, `dd-cf${k}`));
    for (const [i, t] of [0.5, 0.64, 0.78].entries()) out.push(c.stroke(seg(along(A.el, A.ha, t), along(A.el, A.ha, t + 0.01), 0.058).filter((_, j) => j === 0 || j === 3), 0.008, `dd-w${k}${i}`, DD.dp));
  }
  return out;
};

// The suit everybody knows: red with gold upper arms, thighs and faceplate, a round white lamp. `hold` 1 = the faceplate is down.
const IC = { r: "#BE1E2A", d: "#7C0E1E", g: "#F0B43A", gd: "#A8701E", gh: "#FFE49A", hi: "#F2605A" };
const OLDTONY_FACE: HeroFace = { ...TONY_FACE, brow: "#2A1A16", hairColor: "#2E1E1A", hairLite: "#6A4E44", goatee: "#2A1A16" };
const icSuit = (c: FigureCtx, x?: X): React.ReactNode[] => {
  const dead = !!x && x.glow < 0; // (glow -1: switched off, eyes and chest)
  const S = c.S;
  const sp = S.sp;
  const lamp = "#C8F2FF";
  const out: React.ReactNode[] = [...flat(physique(c, IC.r, "#4A0814")).filter((n) => !/ph-ab|ph-ser/.test(String((n as React.ReactElement)?.key))), ...limbLight(c, IC.g, IC.r, IC.g, IC.r), ...depthPass(c, IC.r, IC.g, IC.r, IC.g, IC.r, "#5A1020"), ...boots(c, IC.r)];
  for (const s of [-1, 1]) {
    out.push(c.detail([fp(c, s * 0.98, 0.56), fp(c, s * 0.62, 0.5), fp(c, s * 0.5, 0.22), fp(c, s * 0.98, 0.2)], s < 0 ? IC.g : IC.gd, `ic-side${s}`, 0.01, 1));
    out.push(ln(c, [fp(c, s * 0.94, 0.42), fp(c, s * 0.58, 0.36)], 0.007, `ic-sl${s}`, IC.d));
  }
  out.push(
    ln(c, [fp(c, -0.96, 0.66), fp(c, -0.46, 0.575), fp(c, 0, 0.6), fp(c, 0.46, 0.575), fp(c, 0.96, 0.66)], 0.013, "ic-br", "#4A0814"),
    c.detail([fp(c, -0.8, 0.88), fp(c, -0.42, 0.9), fp(c, -0.3, 0.85), fp(c, -0.6, 0.78), fp(c, -0.84, 0.74)], IC.hi, "ic-hi", 0, 2),
    ln(c, [fp(c, -0.4, 0.42), fp(c, 0, 0.4), fp(c, 0.4, 0.42)], 0.008, "ic-st", "#4A0814"),
    c.detail([sp(-0.2, 0.18), sp(0.2, 0.18), sp(0.2, 0.07), sp(0.06, 0.0), sp(-0.06, 0.0), sp(-0.2, 0.07)], IC.r, "ic-hip", 0.011, 0),
    c.detail([sp(0.05, 0.174), sp(0.195, 0.174), sp(0.195, 0.074), sp(0.06, 0.008)], IC.d, "ic-hipsh"),
    ...(dead ? [c.detail(ellipse(sp(0, 0.75)[0], sp(0, 0.75)[1], 0.066, 0.066, 24), "#3E4A60", "ic-off", 0.012), c.detail(ellipse(sp(0, 0.75)[0] - 0.018, sp(0, 0.75)[1] + 0.02, 0.02, 0.014, 12), "#8A98B0", "ic-offh")] : suitLamp(c, sp(0, 0.75), 0.066, 0.066, "ic", lamp, 1)),
  );
  for (const k of ["legL", "legR"] as const) {
    const kn = S[k].knee;
    out.push(flare(c, kn, S[k].ankle, 0.1, 0.24, 0.1, 0.09, IC.r, `ic-bt${k}`), c.detail(ellipse(kn[0], kn[1], 0.07, 0.078, 16), IC.r, `ic-kn${k}`, 0.011), c.detail(ell(kn[0] + 0.024, kn[1] - 0.012, 0.038, 0.056, 0), IC.d, `ic-kns${k}`), c.detail(ellipse(kn[0] - 0.026, kn[1] + 0.032, 0.018, 0.013, 8), IC.hi, `ic-knh${k}`));
    out.push(ln(c, [[S[k].ankle[0] - 0.066, S[k].ankle[1] + 0.09], [S[k].ankle[0], S[k].ankle[1] + 0.062], [S[k].ankle[0] + 0.066, S[k].ankle[1] + 0.09]], 0.018, `ic-an${k}`, IC.g));
  }
  for (const k of (["armL", "armR"] as const).filter((a) => !c.behind[a])) {
    const A = S[k];
    out.push(flare(c, A.el, A.ha, 0.02, 0.92, 0.09, 0.064, IC.r, `ic-ga${k}`), c.detail(seg(along(A.el, A.ha, 0.74), along(A.el, A.ha, 0.9), 0.068, 0.064), IC.g, `ic-gb${k}`, 0.008), ln(c, [[along(A.el, A.ha, 0.12)[0] - 0.05, along(A.el, A.ha, 0.12)[1]], [along(A.el, A.ha, 0.66)[0] - 0.036, along(A.el, A.ha, 0.66)[1]]], 0.012, `ic-gh${k}`, IC.hi));
  }
  return out;
};
const icHead = (c: FigureCtx, x: X): React.ReactNode[] => {
  const H = c.H;
  const nb = -HEAD_FIT.headLift - 0.03;
  const shut = Math.max(0, Math.min(1, x.hold ?? 1));
  const out: React.ReactNode[] = shut < 0.98 ? [...drawHeroFront(c, { ...heroFace(OLDTONY_FACE, { ...x, glow: 0 }, "#A8DCFF", "#FFFFFF"), rich: true }).filter(noNeck)] : [c.shape(H([[0, 0], [0.09, 0.02], [0.15, 0.12], [0.166, 0.3], [0.12, 0.46], [0, 0.49], [-0.12, 0.46], [-0.166, 0.3], [-0.15, 0.12], [-0.09, 0.02]]), IC.gd, "ic-skull", { smoothing: 1 })];
  out.push(c.shape(H([[-0.112, 0.03], [0, -0.035], [0.112, 0.03], [0.14, nb + 0.03], [0.08, nb - 0.02], [0, nb - 0.036], [-0.08, nb - 0.02], [-0.14, nb + 0.03]]), IC.d, "ic-neck", { smoothing: 1 }));
  // the red helmet round the face
  const O: Pt[] = [[0, 0.56], [0.11, 0.538], [0.182, 0.462], [0.206, 0.35], [0.206, 0.22], [0.186, 0.1], [0.142, 0.006], [0.08, -0.05], [0, -0.066]];
  const I: Pt[] = [[0, -0.018], [0.058, -0.006], [0.104, 0.03], [0.136, 0.1], [0.146, 0.2], [0.146, 0.32], [0.12, 0.4], [0.06, 0.424], [0, 0.43]];
  out.push(c.shape(H([O[0], ...O, ...mirX(O).slice(1), O[0], I[I.length - 1], ...mirX(I), ...I.slice(1), I[I.length - 1]]), IC.r, "ic-helm", { smoothing: 1 }));
  out.push(
    c.detail(H([[0.07, 0.548], [0.11, 0.535], [0.18, 0.46], [0.203, 0.35], [0.203, 0.22], [0.183, 0.1], [0.14, 0.01], [0.08, -0.046], [0.12, 0.03], [0.156, 0.11], [0.168, 0.22], [0.168, 0.35], [0.14, 0.45]]), IC.d, "ic-helmsh", 0, 1),
    c.detail(H([[-0.166, 0.43], [-0.12, 0.5], [-0.05, 0.532], [-0.08, 0.49], [-0.13, 0.42]]), IC.hi, "ic-helmhi", 0, 2),
  );
  // the gold faceplate: shut, or folded up over the brow (`hold` slides it)
  const P: Pt[] = [[0, 0.436], [0.06, 0.43], [0.122, 0.404], [0.15, 0.32], [0.148, 0.2], [0.12, 0.12], [0.106, 0.034], [0.056, -0.012], [0, -0.022]];
  const sq = (q: Pt[]): Pt[] => q.map(([a, b]) => [a * (1 + 0.1 * (1 - shut)), lerp(0.49 + (b - 0.2) * 0.24, b, shut)] as Pt);
  out.push(c.shape(H(sq([...P, ...mirX(P).slice(1, -1)])), IC.g, "ic-plate", { smoothing: 1 }));
  if (shut <= 0.98) out.push(ln(c, H(sq([[-0.12, 0.27], [-0.03, 0.24]])), 0.014, "ic-slL", "#3A2208"), ln(c, H(sq([[0.12, 0.27], [0.03, 0.24]])), 0.014, "ic-slR", "#3A2208"), ln(c, H(sq([[-0.11, 0.38], [-0.06, 0.41], [0.02, 0.415]])), 0.01, "ic-slh", IC.gh));
  if (shut > 0.98) {
    out.push(
      c.detail(H([[0.06, 0.424], [0.12, 0.4], [0.147, 0.32], [0.145, 0.2], [0.117, 0.12], [0.103, 0.038], [0.056, -0.007], [0.076, 0.08], [0.084, 0.18], [0.1, 0.24], [0.1, 0.34]]), IC.gd, "ic-platesh", 0, 1),
      c.detail(H([[-0.116, 0.39], [-0.07, 0.416], [-0.02, 0.42], [-0.07, 0.376], [-0.108, 0.33]]), IC.gh, "ic-platehi", 0, 2),
      ln(c, H([[-0.05, 0.088], [0, 0.08], [0.05, 0.088]]), 0.011, "ic-mouth", "#5A3410"),
      ...[-1, 1].map((s) => ln(c, H([[s * 0.116, 0.21], [s * 0.09, 0.15], [s * 0.084, 0.06]]), 0.009, `ic-ps${s}`, "#7A4C14")),
    );
    for (const s of [-1, 1]) {
      const E: Pt[] = [[0.03, 0.236], [0.03, 0.262], [0.126, 0.288], [0.13, 0.256], [0.1, 0.236]];
      const q = s > 0 ? E : mirX(E);
      out.push(c.detail(H(q), LAMPS.off ? "#000000" : x.glow < 0 ? "#2A2230" : "#D8F6FF", `ic-ey${s}`, 0.012, 0));
      const at = H([[s * 0.08, 0.258]])[0];
      if (!LAMPS.off && x.glow >= 0) out.push(<Flare key={`ic-ef${s}`} at={[at[0], at[1], 0.5]} size={0.26} color="#A8ECFF" power={1.2} k={0.36} />);
    }
  }
  for (const s of [-1, 1]) {
    const p = H([[s * 0.2, 0.27]])[0];
    out.push(c.detail(ellipse(p[0], p[1], 0.04, 0.054, 16), s < 0 ? IC.r : IC.d, `ic-ear${s}`, 0.011), c.detail(ellipse(p[0], p[1], 0.02, 0.03, 12), IC.gd, `ic-ear2${s}`));
  }
  return out;
};
const PEPPER_FACE: HeroFace = { skin: "#F6CDB2", iris: "#4E9A7A", brow: "#A8481E", hair: "mane", hairColor: "#DE6A2A", hairLite: "#FFB070", hairDark: "#9A3A14", jaw: 0.1, curl: false };
const IRON_CAST: Pick<Record<HeroWho, Def>, "sim" | "daredevil" | "pepper" | "ironclassic"> = {
  sim: {
    h: 1.03,
    arms: [14, 14],
    stance: { legR: [9, 1], legL: [-9, -1], toeR: 0.45, toeL: -0.45 },
    look: { kind: "civ", torso: SM.w, arm: SM.w, fore: SM.w, hand: SM.w, leg: SM.w, shin: SM.w, foot: SM.w, skin: TONY_FACE.skin, hair: TONY_FACE.skin, hairStyle: "bald", build: 1.08, shade: "#6E769E", rich: true, fine: true, ...HEAD_FIT },
    gc: SM.blue,
    mood: "smirk",
    over: (c, x) => (isSide(c) ? [] : [...simSuit(c, x), ...simShoulders(c, x)]),
    top: (c, x) => (isSide(c) ? [] : simHead(c, x)),
  },
  daredevil: {
    h: 1.0,
    arms: [13, 13],
    stance: { legR: [9, 2], legL: [-9, -2], toeR: 0.45, toeL: -0.45 },
    grip: ["fingR"],
    look: { kind: "civ", torso: DD.r, arm: DD.r, fore: DD.d, hand: DD.d, leg: DD.r, shin: DD.d, foot: DD.d, skin: MATT_FACE.skin, hair: MATT_FACE.skin, hairStyle: "bald", build: 1.02, shade: DD.dp, rich: true, fine: true, ...HEAD_FIT },
    gc: "#F2483A",
    over: (c) => (isSide(c) ? [] : ddSuit(c)),
    top: (c, x) => {
      if (isSide(c)) return [];
      const out = ddHead(c, x);
      if (x.item) {
        // his stick, held in the middle; `hold` turns it off the forearm (degrees)
        const A = c.S.armR;
        const d = handDir(A);
        const a = ((x.hold ?? 70) * Math.PI) / 180;
        const u: Pt = [d[0] * Math.cos(a) - d[1] * Math.sin(a), d[0] * Math.sin(a) + d[1] * Math.cos(a)];
        const p: Pt = [A.ha[0] + d[0] * 0.08, A.ha[1] + d[1] * 0.08];
        const q = (t: number): Pt => [p[0] + u[0] * t, p[1] + u[1] * t];
        out.push(c.shape(seg(q(-0.34), q(0.34), 0.021), "#D8DCE8", "dd-stick"), c.detail(seg(q(-0.34), q(0.34), 0.006).map(([m, n]) => [m + 0.009, n - 0.006] as Pt), "#8A90A8", "dd-sticksh"), c.detail(seg(q(-0.1), q(0.1), 0.023), DD.d, "dd-stickg", 0.006), ...[-0.33, 0.33].map((t, i) => c.detail(seg(q(t - 0.02), q(t + 0.02), 0.025), "#5A5F70", `dd-stickc${i}`, 0.006)), ...gripFist(c, p, u, DD.d, "dd-g"));
      }
      return out;
    },
  },
  ironclassic: {
    h: 1.02,
    arms: [14, 14],
    stance: { legR: [9, 1], legL: [-9, -1], toeR: 0.45, toeL: -0.45 },
    look: { kind: "civ", torso: IC.r, arm: IC.g, fore: IC.r, hand: IC.r, leg: IC.g, shin: IC.r, foot: IC.r, skin: OLDTONY_FACE.skin, hair: OLDTONY_FACE.skin, hairStyle: "bald", build: 1.1, shade: "#4A0814", rich: true, fine: true, ...HEAD_FIT },
    gc: "#C8F2FF",
    over: (c, x) => (isSide(c) ? [] : [...icSuit(c, x), ...(["armL", "armR"] as const).filter((a) => !c.behind[a]).flatMap((k) => {
      const A = c.S[k];
      return [c.shape(ellipse(A.sh[0], A.sh[1] + 0.012, 0.138, 0.114, 20), IC.r, `ic-pd${k}`), c.detail(ell(A.sh[0] + 0.044, A.sh[1] - 0.024, 0.082, 0.074, 0, 18), IC.d, `ic-pds${k}`), c.detail(ell(A.sh[0] + 0.012, A.sh[1] + 0.004, 0.076, 0.066, 0, 18), IC.r, `ic-pdm${k}`), ln(c, [[A.sh[0] - 0.1, A.sh[1] + 0.04], [A.sh[0] - 0.05, A.sh[1] + 0.094], [A.sh[0] + 0.03, A.sh[1] + 0.102]], 0.016, `ic-pdh${k}`, IC.hi)];
    })]),
    top: (c, x) => (isSide(c) ? [] : icHead(c, x)),
  },
  // Pepper Potts: copper hair to the shoulders, a dark green suit jacket over a cream blouse.
  pepper: {
    ...civ(PEPPER_FACE, { jk: "#24584E", shirt: "#F4E8D4", legs: "#1E2A32", shoes: "#14161C", h: 0.93, build: 0.76 }),
    under: (c, x) => maneBack(c, PEPPER_FACE.hairColor, PEPPER_FACE.hairDark!, x.L.sway, x.wind, x.f),
    top: (c, x) => (isSide(c) ? [] : ladyFace(c, x, { ...PEPPER_FACE, rich: true }, "#C8485A", "#F2D27A").filter((n) => !/h-cheekup|h-bag/.test(String((n as React.ReactElement)?.key)) && (!/h-frown/.test(String((n as React.ReactElement)?.key)) || x.mood === "angry"))),
  },
};

// ---- the street people of the Superior Iron Man Short (December 28, 2026), after the owner turned the plain ones down: "the models
// look ... bad make them like the reference", then "look at last thor and sentry and spider and peter and miguel these are the neew ones".
// So: their proportions (HEAD_FIT, a neck that shows) and their depth (`depthPass`), bright clothes, and on every sleeve and leg one hard
// dark side and one bright streak.
// Each has a head of its own (`shape` bends the shared face), and `hold` is the app: 0 himself, 1 perfect, 1..2 the jaw runs like wet clay.
type FolkOpt = {
  top: string; legs: string; shoes: string; h: number; build: number;
  /** bare forearms: a short-sleeved shirt */ short?: boolean;
  skirt?: string;
  /** Head shape before the app: cheeks (wider low down), brow (wider at the top), long (taller), nose (bigger), chin (weaker), eyes (bigger; they stay big when he is perfect). */
  shape?: { cheeks?: number; brow?: number; long?: number; nose?: number; chin?: number; eyes?: number };
  headScale?: number;
  /** How long the neck is (0.1 like the rest of the cast). */ lift?: number;
  /** No hollow cheeks and no cords in the neck: women and children. */ soft?: boolean;
  /** What the app turns the face into; the hair changes halfway. */
  perfect?: Partial<HeroFace>;
  under?: Layer; wear?: Layer; hair?: Layer; hairAfter?: Layer; lips?: string;
};
const PERFECT: Partial<HeroFace> = { jaw: 1.25, cleft: true, age: 0, hair: "super", curl: false };
/** How far the app has got: `k` 0 himself .. 1 perfect, `m` 0..2 melting (at 2 the jaw hangs over his tie). */
const appK = (x: X) => { const h = x.hold ?? 0; const s = Math.max(0, Math.min(1, h)); return { k: s * s * (3 - 2 * s), m: Math.max(0, Math.min(2, h - 1)) }; };
const bell = (v: number, at: number, w: number) => Math.exp(-(((v - at) / w) ** 2));
const folkHead = (c: FigureCtx, x: X, o: FolkOpt): FigureCtx => {
  const s = o.shape ?? {};
  const { k, m } = appK(x);
  const j = (s.eyes ?? 0) > 0.5 ? 1 : 1 - k; // (a child keeps her own face: the app only does the grown-ups)
  return {
    ...c,
    H: (pts) => c.H(pts.map(([a, b]) => {
      let u = a * (1 + (o.perfect ? k : 0) * (0.13 * bell(b, 0.045, 0.06) + 0.05 * bell(b, 0.2, 0.05)) + j * ((s.cheeks ?? 0) * bell(b, 0.09, 0.13) + (s.brow ?? 0) * bell(b, 0.42, 0.14)));
      let v = b + j * ((s.long ?? 0) * (b - 0.2) + (s.chin ?? 0) * Math.max(0, 0.1 - ((s.chin ?? 0) > 0 ? Math.abs(b) : b))); // (a small chin goes up; the neck under it stays)
      const n = j * (s.nose ?? 0) * bell(b, 0.16, 0.05) * bell(a, 0, 0.045);
      u += a * n; v -= 0.05 * n;
      for (const sd of [-1, 1]) {
        const dx = a - sd * 0.088, dy = b - 0.262;
        const g = (s.eyes ?? 0.12) * bell(dx, 0, 0.07) * bell(dy, 0, 0.055);
        const child = (s.eyes ?? 0) > 0.5; // a child's eyes are round, not long
        u += dx * g * (child ? 0.25 : 1); v += dy * g * (child ? 1.5 : 1);
      }
      if (m > 0) {
        // the jaw slides off to one side and hangs in slow drips; the eyes stay where they are and watch it go
        const low = (Math.max(0, 0.17 - b) / 0.17) * Math.max(0, Math.min(1, (b + 0.11) / 0.1)); // (the neck stays)
        v -= m * low * (0.13 + 0.035 * Math.sin(a * 46 + x.f * 0.12));
        u += m * low * (0.07 + 0.02 * Math.sin(x.f * 0.1 + b * 20)) + a * m * low * 0.12;
      }
      return [u, v] as Pt;
    })),
  };
};
const folk = (f: HeroFace, o: FolkOpt): Def => ({
  h: o.h,
  mood: "smirk",
  arms: [13, 13],
  stance: { legR: [8, 0], legL: [-8, 0], toeR: 0.45, toeL: -0.45 },
  look: { kind: "civ", torso: o.top, arm: o.top, fore: o.short ? f.skin : o.top, hand: f.skin, leg: o.legs, shin: o.legs, foot: o.shoes, skin: f.skin, hair: f.skin, hairStyle: "bald", build: o.build, shade: "#3A1238", rich: true, fine: true, handK: 1.05, ...(o.skirt ? { skirt: o.skirt } : {}), ...HEAD_FIT, headScale: o.headScale ?? 0.88, headLift: o.lift ?? HEAD_FIT.headLift },
  under: o.under,
  over: (c, x) => {
    if (isSide(c)) return [];
    const S = c.S;
    const fo = o.short ? f.skin : o.top;
    const hard = (col: string) => mixHex(col, "#3A1238", 0.42);
    return [
      torsoShade(c, o.top, "#3A1238"),
      ...limbLight(c, o.legs, o.legs, o.top, fo),
      ...depthPass(c, o.top, o.legs, o.legs, o.top, fo, "#3A1238").filter((n) => /^dp-(core|neck|pit|hipsh|seam|collar)/.test(String((n as React.ReactElement)?.key))), // (cloth is matte)
      ...(["legL", "legR"] as const).flatMap((k) => [edgeStreak(c, S[k].hip, S[k].knee, 0.1, 1, 0.05, 0.05, hard(o.legs), `fk-th${k}`), edgeStreak(c, S[k].knee, S[k].ankle, 0, 0.92, 0.036, 0.042, hard(o.legs), `fk-sh${k}`)]),
      ...(["armL", "armR"] as const).filter((k) => !c.behind[k]).flatMap((k) => [
        edgeStreak(c, S[k].sh, S[k].el, 0.12, 1, 0.036, 0.042, hard(o.top), `fk-up${k}`),
        edgeStreak(c, S[k].el, S[k].ha, 0, 0.9, 0.026, 0.034, hard(fo), `fk-fo${k}`),
        ...(o.short ? [flare(c, S[k].sh, S[k].el, 0.62, 1.02, 0.088, 0.094, o.top, `fk-sl${k}`), edgeStreak(c, S[k].sh, S[k].el, 0.62, 1.02, 0.05, 0.05, hard(o.top), `fk-sls${k}`)] : [flare(c, S[k].el, S[k].ha, 0.84, 0.99, 0.066, 0.068, mixHex(o.top, "#FFFFFF", 0.14), `fk-cu${k}`)]),
      ]),
      ...(o.wear ? o.wear(c, x) : []),
      ...boots(c, o.shoes, undefined, o.legs),
    ];
  },
  top: (c, x) => {
    if (isSide(c)) return [];
    const { k } = appK(x);
    const q = folkHead(c, x, o);
    const after = k > 0.5 && !!o.perfect;
    const F: HeroFace = { ...f, ...(after ? { ...PERFECT, ...o.perfect } : {}), jaw: lerp(f.jaw ?? 0.4, o.perfect ? 1.25 : f.jaw ?? 0.4, k) };
    const face = o.lips ? ladyFace(q, x, { ...F, rich: true }, o.lips, "#F2D27A") : drawHeroFront(q, { ...heroFace(F, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF"), rich: true, lift: o.lift ?? HEAD_FIT.headLift });
    const plain = o.soft ? face.filter((n) => !/^h-(hollow|cord|cheek$|cheekup|bag|nl|chin$|sockx)/.test(String((n as React.ReactElement)?.key))) : face;
    // the perfect grin throws one star of light off a tooth
    const t = q.H([[-0.03, 0.094]])[0];
    const shine = after && x.expr === "grin" ? [c.detail(starburst(t[0], t[1], 0.012, 0.062, 4, "tooth"), "#FFFFFF", "fk-shine", 0.004)] : [];
    const { m } = appK(x);
    const drops = m < 0.7 ? [] : [0, 1, 2].map((i) => { // wax running off his chin
      const u = (x.f * 0.055 + i * 0.37) % 1;
      const [a, b] = q.H([[-0.045 + 0.05 * i, -0.028]])[0];
      return c.detail(ellipse(a, b + 0.015 - 0.34 * u * u, 0.018, 0.02 + 0.05 * u, 16), mixHex(f.skin, "#FFFFFF", 0.12), `fk-dr${i}`, 0.004);
    });
    const mouth = m < 0.2 ? plain : plain.filter((n) => String((n as React.ReactElement)?.key) !== "h-teethl"); // (the lower teeth stretched into a white fang)
    return [...drops, ...mouth, ...shine, ...((after ? o.hairAfter : o.hair)?.(q, x) ?? [])];
  },
});
/** A stomach that hangs over the belt, grown out of the shirt (no line across its top); `k` 1 full, 0 gone; `w` how wide it starts. */
const belly = (c: FigureCtx, col: string, k: number, key: string, w = 0.19): React.ReactNode[] => {
  if (k < 0.06) return [];
  const sp = c.S.sp;
  const r = w + 0.085 * k;
  const d = 0.02 - 0.09 * k;
  const R: Pt[] = [[w * 0.9, 0.72], [w + 0.012, 0.58], [r - 0.012, 0.42], [r, 0.27], [r * 0.9, 0.12], [r * 0.55, d + 0.012], [0, d]];
  const ring = [...R, ...mirX(R).slice(1)].map(([a, b]) => sp(a, b));
  return [
    c.detail(ring, col, `${key}-b`, 0, 2),
    c.detail([sp(w * 0.8, 0.6), sp(r - 0.014, 0.42), sp(r - 0.006, 0.27), sp(r * 0.88, 0.13), sp(r * 0.5, d + 0.02), sp(r * 0.2, d + 0.01), sp(r * 0.56, 0.2), sp(r * 0.6, 0.42)], mixHex(col, "#3A1238", 0.36), `${key}-bs`, 0, 2),
    c.detail([sp(-r * 0.82, 0.32), sp(-r * 0.7, 0.44), sp(-r * 0.5, 0.48), sp(-r * 0.62, 0.36)], mixHex(col, "#FFFFFF", 0.45), `${key}-bh`, 0, 2),
    ln(c, ring.slice(1, -1), 0.014, `${key}-bl`),
  ];
};
/** Two open fronts of one jacket with a hard shade, a rounded hem and lapels or a zip edge. */
const openFront = (c: FigureCtx, col: string, key: string, lo = -0.14, wide = 0.1): React.ReactNode[] => [-1, 1].flatMap((s) => {
  const sp = c.S.sp;
  const P: Pt[] = [sp(s * wide * 0.75, 1.02), sp(s * 0.2, 0.92), fp(c, s * 1.03, 0.8), fp(c, s * 1.04, 0.5), sp(s * 0.225, 0.2), sp(s * 0.25, lo + 0.05), sp(s * 0.2, lo), sp(s * (wide + 0.03), lo + 0.012), sp(s * wide, lo + 0.07), sp(s * wide, 0.5)];
  return [
    c.detail(P, col, `${key}f${s}`, 0.013, 1),
    c.detail(s > 0 ? [sp(0.17, 0.86), fp(c, 1.01, 0.8), fp(c, 1.02, 0.5), sp(0.22, 0.2), sp(0.24, lo + 0.05), sp(0.2, lo + 0.012), sp(0.17, 0.2), sp(0.16, 0.5)] : [sp(-wide - 0.012, 0.8), sp(-wide - 0.044, 0.8), sp(-wide - 0.04, lo + 0.07), sp(-wide - 0.012, lo + 0.08)], mixHex(col, s > 0 ? "#3A1238" : "#FFFFFF", s > 0 ? 0.42 : 0.26), `${key}s${s}`, 0, 1),
  ];
});
const roundHair = (c: FigureCtx, P: [number, number, number][], col: string, key: string): React.ReactNode[] => [
  ...P.map(([a, b, r], i) => c.shape(c.H(ellipse(a, b, r, r, 16)), col, `${key}${i}`)),
  ...P.map(([a, b, r], i) => c.detail(c.H(ellipse(a, b, r * 0.93, r * 0.93, 16)), col, `${key}m${i}`)),
  ...P.map(([a, b, r], i) => c.detail(c.H(ell(a + r * 0.3, b - r * 0.25, r * 0.5, r * 0.5, 0, 14)), mixHex(col, "#0A0414", 0.36), `${key}d${i}`)),
  ...P.map(([a, b, r], i) => c.detail(c.H(ell(a - r * 0.35, b + r * 0.4, r * 0.26, r * 0.15, 30, 10)), mixHex(col, "#FFFFFF", 0.34), `${key}h${i}`)),
];
/** Round glasses on the nose. */
const specs = (c: FigureCtx, col: string): React.ReactNode[] => [
  ...[-1, 1].flatMap((s) => [c.stroke(c.H([...ellipse(s * 0.088, 0.252, 0.062, 0.056, 22), [s * 0.088 + 0.062, 0.252]]), 0.014, `sp-r${s}`, col), c.detail(c.H([[s * 0.088 - 0.034, 0.27], [s * 0.088 - 0.01, 0.292], [s * 0.088 + 0.004, 0.288], [s * 0.088 - 0.028, 0.256]]), "#FFFFFF", `sp-g${s}`)]),
  c.stroke(c.H([[-0.028, 0.262], [0, 0.272], [0.028, 0.262]]), 0.013, "sp-n", col),
];
const WALT_FACE: HeroFace = { skin: "#EFB48C", iris: "#6A8A4A", brow: "#6A3E20", hair: "none", hairColor: "#8A5228", hairLite: "#D8935A", hairDark: "#54301A", jaw: 0.2, curl: false, age: 0.75 };
const GRAMP_FACE: HeroFace = { skin: "#F2BE9C", iris: "#4A7AA8", brow: "#F2F0EA", hair: "none", hairColor: "#F2F0EA", hairLite: "#FFFFFF", hairDark: "#B9B6C6", jaw: 0.2, curl: false, age: 1 };
const LUPE_FACE: HeroFace = { skin: "#B9764E", iris: "#5A3018", brow: "#24121A", hair: "none", hairColor: "#2E1626", hairLite: "#7A3E5A", hairDark: "#16080F", jaw: 0.1, curl: false };
const MIA_FACE: HeroFace = { skin: "#F4C29A", iris: "#4A8A3E", brow: "#4A2416", hair: "none", hairColor: "#5A2A18", hairLite: "#B0643A", hairDark: "#321408", jaw: 0.0, curl: false };
const DEZ_FACE: HeroFace = { skin: "#8E5636", iris: "#3A2012", brow: "#1A0E0C", hair: "none", hairColor: "#1A0E0C", hairLite: "#5A3A30", hairDark: "#0A0504", jaw: 0.5, curl: false, beard: "#1E100E" };
const NICK_FACE: HeroFace = { skin: "#F0B890", iris: "#3E7A9A", brow: "#8A5A1E", hair: "none", hairColor: "#D89A34", hairLite: "#FFDC82", hairDark: "#96601A", jaw: 0.05, curl: false };
const IRON_FOLK = {
  // the first customer: office shirt, loose tie, a belly, three hairs combed over
  walt: folk(WALT_FACE, {
    top: "#F0932E", legs: "#5A3F78", shoes: "#4A2418", h: 0.98, build: 0.98, short: true,
    lift: 0.06, shape: { cheeks: 0.24, brow: -0.06, nose: 0.6, chin: -0.2 }, perfect: { hairColor: "#8A5228", hairLite: "#E8A468", hairDark: "#54301A" },
    wear: (c, x) => {
      const sp = c.S.sp;
      const { k } = appK(x);
      const sw = x.L.sway * 0.01;
      return [
        c.detail([fp(c, -0.97, 0.46), fp(c, 0.97, 0.46), sp(0.198, 0.08), sp(-0.198, 0.08)], "#F0932E", "wl-hem"),
        ...[-1, 1].map((s) => ln(c, [fp(c, s, 0.5), fp(c, s, 0.3), sp(s * 0.2, 0.07)], 0.016, `wl-hl${s}`)),
        c.detail([sp(0.115, 0.52), fp(c, 0.95, 0.52), fp(c, 0.95, 0.42), sp(0.19, 0.08), sp(0.09, 0.08)], mixHex("#F0932E", "#3A1238", 0.42), "wl-hems"),
        ...belly(c, "#F0932E", 1 - k, "wl"),
        c.detail([sp(-0.2, 0.1), sp(0.2, 0.1), sp(0.2, 0.02), sp(-0.2, 0.02)], "#3A2030", "wl-belt", 0.011, 1),
        c.detail([sp(-0.035, 0.108), sp(0.035, 0.108), sp(0.035, 0.012), sp(-0.035, 0.012)], "#F4CE5A", "wl-bk", 0.009),
        c.detail([sp(-0.036, 0.94), sp(0.036, 0.94), sp(0.055 + sw, 0.36), sp(0.008 + sw, 0.26), sp(-0.044 + sw, 0.36)], "#1E8A86", "wl-tie", 0.012),
        ...[0.8, 0.64, 0.48].map((t, i) => c.detail([sp(-0.04, t), sp(0.044, t + 0.05), sp(0.046, t + 0.015), sp(-0.042, t - 0.035)], "#F4CE5A", `wl-ts${i}`)),
        ...[-1, 1].map((s) => c.detail([sp(s * 0.012, 0.98), sp(s * 0.1, 1.05), sp(s * 0.15, 0.93), sp(s * 0.07, 0.86)], "#FFB860", `wl-col${s}`, 0.011)),
      ];
    },
    hair: (c) => [
      ...[-1, 1].flatMap((s) => [c.shape(c.H([[s * 0.15, 0.24], [s * 0.196, 0.25], [s * 0.216, 0.34], [s * 0.18, 0.42], [s * 0.15, 0.35]]), WALT_FACE.hairColor, `wh-s${s}`, { smoothing: 1 })]),
      ...[0, 1, 2].map((i) => ln(c, c.H([[-0.15, 0.39 + i * 0.026], [-0.06, 0.478 + i * 0.014], [0.05, 0.482 + i * 0.01], [0.12, 0.43 + i * 0.02]]), 0.013, `wh-c${i}`, WALT_FACE.hairColor)),
    ],
  }),
  // grandpa: cardigan, vest, braces, round glasses, a moustache; `hold` gives him abs
  gramps: folk(GRAMP_FACE, {
    top: "#C8323C", legs: "#A8763E", shoes: "#5A3A8A", h: 0.88, build: 0.9,
    lift: 0.05, shape: { cheeks: 0.12, brow: 0.08, nose: 0.7, chin: -0.12 },
    wear: (c, x) => {
      const sp = c.S.sp;
      const { k } = appK(x);
      const skin = GRAMP_FACE.skin;
      const line = mixHex(skin, "#7A1E30", 0.55);
      const bare = k > 0.5;
      return [
        c.detail([sp(-0.13, 1.02), sp(0.13, 1.02), sp(0.15, 0.1), sp(-0.15, 0.1)], bare ? skin : "#FFF4DC", "gp-in", 0.01),
        ...(bare
          ? [
              c.detail([sp(0.05, 1.0), sp(0.13, 1.0), sp(0.15, 0.1), sp(0.07, 0.1), sp(0.09, 0.6)], mixHex(skin, "#C05A48", 0.3), "gp-absh", 0, 1),
              ...[-1, 1].map((s) => ln(c, [sp(s * 0.13, 0.76), sp(s * 0.095, 0.68), sp(s * 0.04, 0.665), sp(s * 0.004, 0.7)], 0.016, `gp-pec${s}`, line)),
              ...[-1, 1].map((s) => c.detail([sp(s * 0.02, 0.86), sp(s * 0.1, 0.88), sp(s * 0.085, 0.76), sp(s * 0.03, 0.74)], mixHex(skin, "#FFF4E4", s < 0 ? 0.5 : 0.2), `gp-ph${s}`, 0, 2)),
              ...[0.54, 0.41, 0.28].flatMap((t, i) => [-1, 1].flatMap((s) => [
                ln(c, [sp(s * 0.006, t), sp(s * 0.045, t - 0.016), sp(s * 0.086, t + 0.004)], 0.013, `gp-al${i}${s}`, line),
                c.detail([sp(s * 0.016, t + 0.1), sp(s * 0.07, t + 0.1), sp(s * 0.074, t + 0.03), sp(s * 0.016, t + 0.026)], mixHex(skin, "#FFF4E4", s < 0 ? 0.42 : 0.1), `gp-ah${i}${s}`, 0, 2),
              ])),
              ...[-1, 1].map((s) => ln(c, [sp(s * 0.09, 0.62), sp(s * 0.1, 0.4), sp(s * 0.075, 0.14)], 0.01, `gp-as${s}`, line)),
              ln(c, [sp(0, 0.86), sp(0, 0.14)], 0.014, "gp-mid", line),
            ]
          : [c.detail([sp(0.06, 1.0), sp(0.13, 1.0), sp(0.15, 0.1), sp(0.05, 0.1)], "#D8C4B4", "gp-insh")]),
        c.detail([sp(-0.2, 0.09), sp(0.2, 0.09), sp(0.2, 0.01), sp(-0.2, 0.01)], "#5A3420", "gp-belt", 0.011, 1),
        ...openFront(c, "#C8323C", "gp", -0.12, 0.13),
        ...(bare ? [] : belly(c, "#FFF4DC", 1 - k * 1.6, "gp", 0.12)),
        ...(bare ? [] : [0.62, 0.44].map((t, i) => c.detail(ellipse(sp(0.15, t)[0], sp(0.15, t)[1], 0.022, 0.022, 12), "#F4CE5A", `gp-bt${i}`, 0.008))),
      ];
    },
    hair: (c) => gramHair(c), hairAfter: (c) => gramHair(c),
  }),
  // the neighbour: a big round head of curls, a yellow coat, a red scarf
  lupe: folk(LUPE_FACE, {
    top: "#F6C02E", legs: "#7A2E5E", shoes: "#C8323C", h: 0.92, build: 0.82, lips: "#D8324A", soft: true, shape: { cheeks: 0.08, chin: 0.1 },
    under: (c) => roundHair({ ...c }, [[-0.2, 0.12, 0.13], [0.2, 0.12, 0.13], [-0.25, 0.3, 0.14], [0.25, 0.3, 0.14], [0, 0.3, 0.27]], LUPE_FACE.hairColor, "lu-b"),
    wear: (c) => {
      const sp = c.S.sp;
      return [
        c.detail([sp(-0.12, 1.02), sp(0.12, 1.02), sp(0.09, 0.0), sp(-0.09, 0.0)], "#7A2E5E", "lu-in", 0.01),
        ...openFront(c, "#F6C02E", "lu", -0.36, 0.07),
        ...[-1, 1].map((s) => c.detail([sp(s * 0.13, 0.2), sp(s * 0.205, 0.2), sp(s * 0.21, 0.02), sp(s * 0.13, 0.02)], s > 0 ? "#B87A2E" : "#FFD868", `lu-p${s}`, 0.01, 1)),
        c.detail([sp(-0.15, 1.05), sp(0, 0.95), sp(0.15, 1.05), sp(0.17, 0.95), sp(0.02, 0.83), sp(-0.17, 0.95)], "#D8324A", "lu-sc", 0.012, 1),
        c.detail([sp(0.02, 0.9), sp(0.1, 0.9), sp(0.13, 0.55), sp(0.04, 0.55)], "#D8324A", "lu-sct", 0.012),
        c.detail([sp(0.07, 0.88), sp(0.1, 0.88), sp(0.128, 0.57), sp(0.09, 0.57)], "#8E1838", "lu-scs"),
      ];
    },
    hair: (c) => roundHair(c, [[-0.17, 0.4, 0.075], [0.18, 0.4, 0.075], [-0.1, 0.47, 0.09], [0.11, 0.47, 0.09], [0, 0.5, 0.1]], LUPE_FACE.hairColor, "lu-h"),
  }),
  // the kid with the flower
  mia: folk(MIA_FACE, {
    top: "#F6D23E", legs: "#E0527E", shoes: "#5A3A8A", h: 0.62, build: 0.8, headScale: 1.05, short: true, lift: 0.0, soft: true, shape: { cheeks: 0.12, brow: 0.14, long: -0.14, nose: -0.6, chin: 0.3, eyes: 0.8 },
    under: (c) => [-1, 1].flatMap((s) => [c.shape(smooth(c.H([[s * 0.16, 0.36], [s * 0.29, 0.44], [s * 0.35, 0.3], [s * 0.31, 0.1], [s * 0.26, 0.02], [s * 0.24, 0.16], [s * 0.17, 0.26]]), 1), MIA_FACE.hairColor, `mi-p${s}`), ln(c, c.H([[s * 0.24, 0.36], [s * 0.3, 0.27], [s * 0.275, 0.1]]), 0.016, `mi-pl${s}`, s < 0 ? MIA_FACE.hairLite : MIA_FACE.hairDark!), c.detail(c.H(ellipse(s * 0.19, 0.35, 0.036, 0.036, 12)), "#E0527E", `mi-t${s}`, 0.01)]),
    wear: (c) => {
      const sp = c.S.sp;
      return [
        c.detail([sp(-0.13, 0.7), sp(0.13, 0.7), sp(0.19, 0.4), sp(0.2, 0.0), sp(-0.2, 0.0), sp(-0.19, 0.4)], "#E0527E", "mi-bib", 0.013, 1),
        c.detail([sp(0.07, 0.68), sp(0.125, 0.68), sp(0.185, 0.4), sp(0.195, 0.01), sp(0.09, 0.01)], "#9A2A5E", "mi-bibs", 0, 1),
        ...[-1, 1].flatMap((s) => [c.detail([sp(s * 0.07, 0.7), sp(s * 0.12, 0.7), sp(s * 0.17, 1.0), sp(s * 0.11, 1.02)], "#E0527E", `mi-st${s}`, 0.011), c.detail(ellipse(sp(s * 0.095, 0.66)[0], sp(s * 0.095, 0.66)[1], 0.022, 0.022, 10), "#FFF4DC", `mi-bt${s}`, 0.008)]),
        c.detail(star(sp(0, 0.4)[0], sp(0, 0.4)[1], 0.08), "#F6D23E", "mi-star", 0.01),
      ];
    },
    hair: (c) => {
      const O: Pt[] = [[-0.158, 0.25], [-0.196, 0.34], [-0.178, 0.47], [-0.1, 0.545], [0, 0.56], [0.1, 0.545], [0.178, 0.47], [0.196, 0.34], [0.158, 0.25], [0.14, 0.33], [0.08, 0.385], [0.03, 0.36], [-0.02, 0.4], [-0.08, 0.36], [-0.14, 0.34]];
      return [c.shape(c.H(O), MIA_FACE.hairColor, "mi-h", { smoothing: 1 }), c.detail(c.H([[0.06, 0.55], [0.17, 0.47], [0.19, 0.34], [0.158, 0.27], [0.142, 0.34], [0.09, 0.385], [0.11, 0.46]]), MIA_FACE.hairDark!, "mi-hs", 0, 1), c.detail(c.H([[-0.16, 0.42], [-0.1, 0.5], [-0.02, 0.525], [-0.08, 0.48], [-0.13, 0.4]]), MIA_FACE.hairLite, "mi-hh", 0, 2), ...[-0.11, -0.085, -0.06, 0.06, 0.085, 0.11].map((a, i) => c.detail(c.H(ellipse(a, 0.17 + (i % 2) * 0.016, 0.0065, 0.0065, 8)), "#C0683E", `mi-fr${i}`))];
    },
  }),
  // the two friends at the end: Dez (beanie, green bomber) and Nick (long face, big ears, rust jacket), who pressed yes
  dez: folk(DEZ_FACE, {
    top: "#2E9A5E", legs: "#3A2E5E", shoes: "#F0932E", h: 0.98, build: 1.02, shape: { cheeks: 0.12, brow: 0.08, nose: 0.5 },
    wear: (c) => {
      const sp = c.S.sp;
      return [
        c.detail([sp(-0.12, 1.02), sp(0.12, 1.02), sp(0.12, 0.05), sp(-0.12, 0.05)], "#F6C02E", "dz-in", 0.01),
        c.detail([sp(0.04, 1.0), sp(0.11, 1.0), sp(0.11, 0.06), sp(0.04, 0.06)], "#B87A2E", "dz-ins"),
        ...openFront(c, "#2E9A5E", "dz", -0.02, 0.09),
        c.detail([sp(-0.235, 0.06), sp(-0.09, 0.05), sp(-0.09, -0.04), sp(-0.23, -0.03)], "#F0732E", "dz-r1", 0.011),
        c.detail([sp(0.235, 0.06), sp(0.09, 0.05), sp(0.09, -0.04), sp(0.23, -0.03)], "#A83E1E", "dz-r2", 0.011),
        ...[-1, 1].map((s) => c.detail([sp(s * 0.075, 1.07), sp(s * 0.2, 0.98), sp(s * 0.17, 0.9), sp(s * 0.07, 0.95)], s > 0 ? "#A83E1E" : "#F0732E", `dz-c${s}`, 0.011)),
      ];
    },
    hair: (c) => [
      c.shape(c.H([[-0.178, 0.35], [-0.2, 0.46], [-0.14, 0.58], [0, 0.63], [0.14, 0.58], [0.2, 0.46], [0.178, 0.35]]), "#F0732E", "dz-bn", { smoothing: 1 }),
      c.detail(c.H([[0.05, 0.615], [0.14, 0.57], [0.194, 0.46], [0.176, 0.37], [0.1, 0.37], [0.12, 0.48]]), "#A83E1E", "dz-bns", 0, 1),
      c.detail(c.H([[-0.15, 0.48], [-0.1, 0.56], [-0.04, 0.59], [-0.09, 0.51], [-0.12, 0.45]]), "#FFA868", "dz-bnh", 0, 2),
      c.detail(c.H([[-0.194, 0.33], [0, 0.352], [0.194, 0.33], [0.2, 0.415], [0, 0.44], [-0.2, 0.415]]), "#FF9A4E", "dz-bf", 0.013, 1),
      ...[-0.14, -0.09, -0.04, 0.01, 0.06, 0.11, 0.155].map((a, i) => ln(c, c.H([[a, 0.35], [a * 1.02, 0.42]]), 0.007, `dz-bl${i}`, "#A83E1E")),
    ],
  }),
  nick: folk(NICK_FACE, {
    top: "#C8502E", legs: "#2E6A6E", shoes: "#F2E2C4", h: 1.03, build: 0.86,
    shape: { long: 0.14, cheeks: -0.14, brow: -0.06, nose: 0.55, chin: -0.2 }, perfect: { hairColor: "#D89A34", hairLite: "#FFDC82", hairDark: "#96601A" },
    wear: (c) => {
      const sp = c.S.sp;
      return [
        c.detail([sp(-0.12, 1.02), sp(0.12, 1.02), sp(0.12, 0.03), sp(-0.12, 0.03)], "#F2E2C4", "nk-in", 0.01),
        ...[0.86, 0.68, 0.5, 0.32].map((t, i) => c.detail([sp(-0.118, t), sp(0.118, t), sp(0.118, t - 0.07), sp(-0.118, t - 0.07)], "#2E9A8E", `nk-s${i}`)),
        ...openFront(c, "#C8502E", "nk", -0.08, 0.1),
        ...[-1, 1].flatMap((s) => [c.detail([sp(s * 0.075, 1.07), sp(s * 0.2, 0.98), sp(s * 0.18, 0.84), sp(s * 0.09, 0.86)], "#FFE2B0", `nk-c${s}`, 0.012, 1), c.detail([sp(s * 0.13, 0.66), sp(s * 0.2, 0.66), sp(s * 0.2, 0.52), sp(s * 0.13, 0.52)], s > 0 ? "#8A2E2E" : "#E07A4E", `nk-p${s}`, 0.009)]),
      ];
    },
    hair: (c) => {
      const O: Pt[] = [[-0.156, 0.24], [-0.21, 0.32], [-0.196, 0.4], [-0.236, 0.44], [-0.18, 0.49], [-0.19, 0.56], [-0.11, 0.55], [-0.06, 0.61], [0.0, 0.565], [0.07, 0.6], [0.11, 0.545], [0.18, 0.56], [0.18, 0.48], [0.23, 0.43], [0.19, 0.38], [0.2, 0.31], [0.156, 0.24], [0.144, 0.33], [0.09, 0.31], [0.06, 0.38], [0.01, 0.33], [-0.03, 0.39], [-0.08, 0.32], [-0.14, 0.34]];
      return [c.shape(c.H(O), NICK_FACE.hairColor, "nk-h"), c.detail(c.H([[0.06, 0.58], [0.1, 0.53], [0.17, 0.545], [0.17, 0.475], [0.215, 0.43], [0.18, 0.38], [0.19, 0.31], [0.158, 0.26], [0.146, 0.33], [0.1, 0.32], [0.12, 0.42]]), NICK_FACE.hairDark!, "nk-hs"), ...([[[-0.15, 0.4], [-0.14, 0.48], [-0.09, 0.53]], [[-0.05, 0.42], [-0.03, 0.5], [0.0, 0.55]], [[0.04, 0.43], [0.07, 0.5], [0.09, 0.53]]] as Pt[][]).map((q, i) => ln(c, c.H(q), 0.012, `nk-hl${i}`, NICK_FACE.hairLite))];
    },
  }),
} satisfies Partial<Record<HeroWho, Def>>;
/** Grandpa's white tufts, his moustache and his glasses. */
function gramHair(c: FigureCtx): React.ReactNode[] {
  const W = GRAMP_FACE.hairColor;
  return [
    ...[-1, 1].flatMap((s) => [c.shape(smooth(c.H([[s * 0.15, 0.22], [s * 0.22, 0.2], [s * 0.262, 0.28], [s * 0.245, 0.38], [s * 0.19, 0.43], [s * 0.152, 0.36]]), 1), W, `gp-t${s}`), c.detail(smooth(c.H([[s * 0.17, 0.225], [s * 0.216, 0.21], [s * 0.25, 0.28], [s * 0.2, 0.28]]), 1), GRAMP_FACE.hairDark!, `gp-ts${s}`)]),
    ...[-1, 1].map((s) => c.detail(smooth(c.H([[0, 0.138], [s * 0.05, 0.146], [s * 0.1, 0.12], [s * 0.128, 0.074], [s * 0.08, 0.084], [s * 0.03, 0.098], [0, 0.106]]), 1), s < 0 ? "#FFFFFF" : "#DAD6E2", `gp-m${s}`, 0.011)),
    ...specs(c, "#8A3A1E"),
  ];
}

// Doctor Doom, drawn again for the next fight (December 30, 2026): banded steel, a belted green tunic, a hood and cape held by two gold discs.
// The mask never moves, so he acts with the light in its eye slots ("i want them to glow", the owner on the 3D Doom), his head and his hands.
const DOOM = { g: "#2F9E4D", gd: "#1B6836", gp: "#0A3319", gl: "#7FE08C", s: "#B2BBD3", sd: "#6E789A", sp: "#363D5E", sl: "#F6F8FF", au: "#F2B632", ad: "#A8701E", al: "#FFEDB0", le: "#7A4E28", ld: "#46290F" };
const doomHead = (c: FigureCtx, x: X): React.ReactNode[] => {
  const H = c.H;
  const both = (f: (s: 1 | -1, m: (q: Pt[]) => Pt[]) => React.ReactNode[]) => ([-1, 1] as const).flatMap((s) => f(s, s > 0 ? (q) => q : mirX));
  const P: Pt[] = [[0, 0.5], [0.09, 0.488], [0.15, 0.43], [0.176, 0.33], [0.17, 0.2], [0.15, 0.1], [0.112, 0.02], [0.058, -0.03], [0, -0.042]];
  const out: React.ReactNode[] = [
    c.shape(H([...P, ...mirX(P).slice(1, -1)]), DOOM.s, "dm-mask", { smoothing: 1 }),
    // steel in hard planes: the far side dark, darker still at its edge, the near brow and cheek catching the light
    c.detail(H([[0.05, 0.494], [0.15, 0.43], [0.174, 0.33], [0.168, 0.2], [0.148, 0.1], [0.11, 0.022], [0.05, -0.03], [0.074, 0.05], [0.09, 0.14], [0.112, 0.22], [0.116, 0.34], [0.09, 0.43]]), DOOM.sd, "dm-far", 0, 1),
    c.detail(H([[0.12, 0.46], [0.15, 0.43], [0.174, 0.33], [0.168, 0.2], [0.148, 0.1], [0.112, 0.024], [0.134, 0.11], [0.15, 0.2], [0.154, 0.33]]), DOOM.sp, "dm-deep", 0, 1),
    c.detail(H([[-0.142, 0.216], [-0.13, 0.12], [-0.096, 0.036], [-0.07, 0.01], [-0.094, 0.082], [-0.112, 0.15], [-0.118, 0.212]]), DOOM.sl, "dm-cheekhi", 0, 1),
    // the hood's shadow on the forehead, a lit strip under it
    c.detail(H([[-0.17, 0.35], [-0.13, 0.45], [-0.06, 0.505], [0, 0.515], [0.06, 0.505], [0.13, 0.45], [0.17, 0.35], [0.146, 0.38], [0.108, 0.42], [0.05, 0.452], [0, 0.46], [-0.05, 0.452], [-0.108, 0.42], [-0.146, 0.38]]), DOOM.sp, "dm-hoodsh", 0, 1),
    c.detail(H([[-0.128, 0.376], [-0.092, 0.414], [-0.04, 0.438], [-0.02, 0.418], [-0.07, 0.392], [-0.104, 0.36]]), DOOM.sl, "dm-browhi", 0, 1),
    ln(c, H([[0, 0.456], [0, 0.34]]), 0.008, "dm-seam", DOOM.sp),
  ];
  out.push(...both((s, m) => [ln(c, H(m([[0.14, 0.214], [0.112, 0.15], [0.096, 0.07], [0.086, 0.006]])), 0.009, `dm-jaw${s}`, DOOM.sp)]));
  // the slots, and the light in them: the lids cut it, so it can glare, squint, widen and shut
  const e = x.expr;
  const md = spMood(x);
  const col = "#A6FF4E";
  out.push(...both((s, m) => {
    // [how far the upper lid is up, how far the lower one is down, how much the upper one slants to the nose]
    const [up, lo, an] = e === "happy" || e === "laugh" || e === "grin" ? [1, 0.02, 8] : e === "pain" ? [0.2, 0.36, -16] : e === "scared" ? [1.2, 1.2, -12] : e === "ooh" ? [1.1, 1.1, 0] : e === "suspicious" ? (s > 0 ? [0.16, 0.28, 6] : [0.5, 0.7, 10]) : e === "disgust" ? [0.2, 0.44, 15] : e === "shout" ? [0.62, 1.2, 24] : md === "angry" ? [0.36, 0.9, 25] : md === "sad" ? [0.34, 0.9, -20] : md === "wide" ? [1.2, 1.2, 0] : md === "smirk" ? (s > 0 ? [0.3, 0.4, 14] : [0.62, 0.6, 12]) : [0.36, 0.85, 17];
    const big = 1 + 0.1 * (md === "wide" || e === "scared" || e === "shout" ? 1 : 0) + 0.04 * x.L.browLift;
    const cx = s * 0.09 + 0.013 * x.L.gaze[0];
    const cy = 0.256 + 0.009 * x.L.gaze[1];
    const open = 1; // (he never blinks: in a shot of a second it reads as his lights going out)
    const eye = (k: number): Pt[] => {
      const a = (an * Math.PI) / 180;
      const ry = 0.034 * big * k;
      const q = clipHalf(ellipse(cx, cy, 0.05 * big * k, ry, 22), [cx, cy - ry * lo + ry * (up + lo) * open], [s * Math.sin(a), -Math.cos(a)]);
      return clipHalf(q, [cx, cy - ry * lo], [0, 1]);
    };
    const S: Pt[] = [[0.024, 0.226], [0.026, 0.28], [0.072, 0.302], [0.146, 0.318], [0.154, 0.264], [0.126, 0.22], [0.066, 0.208]];
    const n = [c.detail(H(m(S)), "#07060F", `dm-slot${s}`, 0.013, 0)];
    for (const [i, [k, f]] of ([[1, "#3E8A1E"], [0.86, col], [0.5, "#F6FFE0"]] as [number, string][]).entries()) {
      const q = eye(k);
      if (q.length > 2 && open > 0.12) n.push(c.detail(H(q), LAMPS.off ? "#000000" : f, `dm-eye${s}${i}`, 0, 0));
    }
    const at = H([[cx, cy]])[0];
    if (!LAMPS.off && open > 0.3) n.push(<Flare key={`dm-ef${s}`} at={[at[0], at[1], 0.5]} size={0.2 + 0.24 * Math.max(0, x.glow)} color={col} power={1.2} k={0.2 + 0.4 * Math.max(0, x.glow)} />);
    // the ridge over the slot
    n.push(c.detail(H(m([[0, 0.288], [0.024, 0.27], [0.074, 0.3], [0.15, 0.322], [0.172, 0.35], [0.148, 0.368], [0.074, 0.35], [0.022, 0.316], [0, 0.328]])), s < 0 ? DOOM.s : DOOM.sd, `dm-ridge${s}`, 0.011, 0));
    if (s < 0) n.push(ln(c, H([[-0.146, 0.356], [-0.074, 0.337], [-0.026, 0.306]]), 0.009, "dm-ridgehi", DOOM.sl));
    return n;
  }));
  // what the light of his eyes does to the steel round them
  const gl = Math.max(0, Math.min(1.3, x.glow));
  if (gl > 0.2) out.push(...both((s, m) => {
    const t = (k: number) => mixHex(s < 0 ? DOOM.s : DOOM.sd, "#A8FF5A", Math.min(0.85, k * gl));
    return [
      c.detail(H(m([[0.04, 0.2], [0.09, 0.202], [0.136, 0.212], [0.12, 0.176], [0.086, 0.158], [0.056, 0.17]])), t(0.5), `dm-spill${s}`, 0, 1),
      ln(c, H(m([[0.03, 0.217], [0.068, 0.2], [0.128, 0.212], [0.158, 0.256]])), 0.008, `dm-lip${s}`, t(0.9)),
      ln(c, H(m([[0.024, 0.222], [0.03, 0.18], [0.04, 0.162]])), 0.008, `dm-nl${s}`, t(0.8)),
    ];
  }));
  // the nose, one lit plane and one dark; the mouth slot and its bars
  out.push(
    c.detail(H([[-0.014, 0.304], [0.014, 0.304], [0.02, 0.24], [0.037, 0.166], [0, 0.146], [-0.037, 0.166], [-0.02, 0.24]]), DOOM.s, "dm-nose", 0.011, 0),
    c.detail(H([[0.002, 0.302], [0.014, 0.302], [0.02, 0.24], [0.035, 0.167], [0.002, 0.149]]), DOOM.sd, "dm-nosesh"),
    ln(c, H([[-0.008, 0.29], [-0.012, 0.24], [-0.02, 0.176]]), 0.009, "dm-nosehi", DOOM.sl),
    c.detail(H([[-0.082, 0.112], [0.082, 0.112], [0.074, 0.05], [0.04, 0.036], [-0.04, 0.036], [-0.074, 0.05]]), "#0B0A14", "dm-mouth", 0.013, 0),
    ...[-0.054, -0.027, 0, 0.027, 0.054].map((u) => ln(c, H([[u, 0.11], [u * 0.95, 0.04]]), 0.011, `dm-bar${u}`, u < 0.02 ? DOOM.s : DOOM.sd)),
  );
  for (const [i, [u, v]] of ([[0.118, 0.4], [0.05, 0.43], [0.142, 0.17], [0.118, 0.07], [0.038, -0.004]] as Pt[]).entries())
    out.push(...both((s) => { const p = H([[s * u, v]])[0]; return [c.detail(ellipse(p[0], p[1], 0.0095, 0.0095, 10), s < 0 ? DOOM.sd : DOOM.sp, `dm-rv${i}${s}`, 0.004), c.detail(ellipse(p[0] - 0.003, p[1] + 0.003, 0.0035, 0.0035, 8), DOOM.sl, `dm-rh${i}${s}`)]; }));
  // old blows on it
  for (const [i, q] of ([[[-0.12, 0.13], [-0.086, 0.085]], [[-0.1, 0.146], [-0.082, 0.122]], [[0.05, 0.4], [0.092, 0.372]], [[-0.07, 0.44], [-0.05, 0.4]]] as Pt[][]).entries()) out.push(ln(c, H(q), 0.005, `dm-scr${i}`, i === 2 ? DOOM.s : DOOM.sp));
  // the hood's rim comes over the edges of the mask and runs down to the shoulders
  const O: Pt[] = [[0.236, -0.16], [0.25, -0.02], [0.254, 0.14], [0.26, 0.3], [0.236, 0.462], [0.15, 0.592], [0, 0.654]];
  const I: Pt[] = [[0.104, -0.13], [0.132, -0.02], [0.156, 0.1], [0.172, 0.22], [0.172, 0.34], [0.136, 0.446], [0.068, 0.502], [0, 0.518]];
  out.push(
    c.shape(H([...O, ...mirX(O).slice(1), ...mirX([...I].reverse()), ...[...I].reverse().slice(1)]), DOOM.g, "dm-hood", { smoothing: 1 }),
    c.detail(H([[0.03, 0.638], [0.15, 0.586], [0.232, 0.46], [0.256, 0.3], [0.25, 0.14], [0.246, -0.02], [0.232, -0.154], [0.19, -0.146], [0.2, 0.0], [0.206, 0.16], [0.214, 0.3], [0.186, 0.44], [0.116, 0.54]]), DOOM.gd, "dm-hoodfar", 0, 1),
    c.detail(H([[-0.206, 0.44], [-0.15, 0.546], [-0.05, 0.618], [-0.08, 0.576], [-0.146, 0.5], [-0.186, 0.41]]), DOOM.gl, "dm-hoodhi", 0, 2),
    ln(c, H([[0.104, -0.13], [0.132, -0.02], [0.156, 0.1], [0.172, 0.22], [0.172, 0.34], [0.136, 0.446], [0.068, 0.502], [0, 0.518], [-0.068, 0.502], [-0.136, 0.446], [-0.172, 0.34], [-0.172, 0.22], [-0.156, 0.1], [-0.132, -0.02], [-0.104, -0.13]]), 0.017, "dm-hoodink"),
    ln(c, H([[-0.12, -0.12], [-0.15, -0.01], [-0.174, 0.11], [-0.19, 0.22], [-0.19, 0.346], [-0.152, 0.458], [-0.076, 0.52], [0, 0.538], [0.076, 0.52], [0.152, 0.458], [0.19, 0.346]]), 0.012, "dm-hoodrim", DOOM.ad),
    ln(c, H([[-0.226, 0.3], [-0.222, 0.14], [-0.2, -0.04]]), 0.009, "dm-hoodf1", DOOM.gd),
    ln(c, H([[-0.02, 0.63], [-0.012, 0.58], [0, 0.54]]), 0.009, "dm-hoodf2", DOOM.gd),
  );
  return out;
};
/** A steel limb: plates that overlap, each with a dark line, a lit lip and a dark far side. (`limb` ends the keys: see `worn`.) */
const plates = (c: FigureCtx, a: Pt, b: Pt, ts: number[], r: number, key: string, limb: string): React.ReactNode[] =>
  ts.flatMap((t, i) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const d: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const o = along(a, b, t);
    const q = (u: number, v: number): Pt => [o[0] + d[0] * v * L - d[1] * u * r, o[1] + d[1] * v * L + d[0] * u * r]; // u across (-1..1), v down the limb
    return [
      c.detail([q(-1, 0), q(-0.5, 0.03), q(0, 0.04), q(0.5, 0.03), q(1, 0), q(1, 0.12), q(0.5, 0.155), q(0, 0.168), q(-0.5, 0.155), q(-1, 0.12)], DOOM.s, `${key}p${i}${limb}`, 0.01, 1),
      edgeStreak(c, along(a, b, t + 0.03), along(a, b, t + 0.135), 0, 1, r * 0.62, r * 0.42, DOOM.sd, `${key}d${i}${limb}`),
      streak(c, along(a, b, t + 0.036), along(a, b, t + 0.13), 0, 1, r * 0.5, 0.017, DOOM.sl, `${key}h${i}${limb}`),
    ];
  });
const DOOM_CAST: Pick<Record<HeroWho, Def>, "doom2"> = {
  doom2: {
    h: 1.09,
    arms: [15, 15],
    stance: { legR: [9, 1], legL: [-9, -1], toeR: 0.45, toeL: -0.45 },
    look: { kind: "civ", torso: DOOM.g, arm: DOOM.s, fore: DOOM.s, hand: "#97A1BE", leg: DOOM.s, shin: DOOM.s, foot: "#97A1BE", skin: DOOM.s, hair: DOOM.s, hairStyle: "bald", build: 1.16, shade: "#1A2348", rich: true, fine: true, ...HEAD_FIT, handK: 1.12 },
    gc: "#A6FF4E",
    under: (c, x) => [
      ...capeRich(c, x, "#25803F", 1.14, DOOM.gp),
      c.shape(c.H([[-0.24, -0.14], [-0.25, 0.2], [-0.22, 0.46], [-0.12, 0.6], [0, 0.63], [0.12, 0.6], [0.22, 0.46], [0.25, 0.2], [0.24, -0.14], [0, -0.17]]), DOOM.gp, "dm-hoodin", { smoothing: 1 }),
    ],
    over: (c, x) => {
      if (isSide(c)) return [];
      const S = c.S;
      const sp = S.sp;
      // the skirt of the tunic hangs from the belt and is carried by the thighs
      const hem = (k: "legL" | "legR", t: number, off: number): Pt => {
        const [a, b] = [S[k].hip, S[k].knee];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const p = along(a, b, t);
        return [p[0] - ((b[1] - a[1]) / L) * off, p[1] + ((b[0] - a[0]) / L) * off];
      };
      const out: React.ReactNode[] = [
        // the tunic down to the belt, its far side in shadow, one lit fold on the near side
        c.detail([fp(c, -0.985, 0.5), fp(c, 0.985, 0.5), fp(c, 0.985, 0.3), sp(0.186, 0.17), sp(-0.186, 0.17), fp(c, -0.985, 0.3)], DOOM.g, "dm-waist"),
        c.detail([fp(c, 0.4, 0.95), fp(c, 0.96, 0.88), fp(c, 0.985, 0.6), fp(c, 0.985, 0.3), sp(0.186, 0.17), fp(c, 0.4, 0.2), fp(c, 0.28, 0.42), fp(c, 0.34, 0.66)], DOOM.gd, "dm-tfar", 0, 1),
        c.detail(brush([fp(c, -0.84, 0.8), fp(c, -0.74, 0.62), fp(c, -0.68, 0.42), fp(c, -0.74, 0.25)], (t) => 0.004 + 0.015 * Math.sin(Math.PI * t)), DOOM.gl, "dm-tlit"),
        ...limbLight(c, DOOM.s, DOOM.s, DOOM.s, DOOM.s),
        ...depthPass(c, DOOM.g, DOOM.s, DOOM.s, DOOM.s, DOOM.s, "#141C40").filter((n) => !/^dp-(rim|hot|seam|collar|hipsh|core)/.test(String((n as React.ReactElement)?.key))), // (the tunic is cloth)
        c.detail([fp(c, 0.96, 0.86), fp(c, 0.985, 0.6), fp(c, 0.985, 0.3), sp(0.186, 0.17), fp(c, 0.8, 0.2), fp(c, 0.7, 0.42), fp(c, 0.78, 0.66)], DOOM.gp, "dm-tdeep", 0, 1),
      ];
      for (const k of ["legL", "legR"] as const) {
        const L = S[k];
        out.push(...plates(c, L.hip, L.knee, [0.6, 0.74], 0.101, "dm-th", k), ...plates(c, L.knee, L.ankle, [0.16, 0.31], 0.079, "dm-sh", k));
        out.push(flare(c, L.knee, L.ankle, 0.5, 0.94, 0.098, 0.086, "#97A1BE", `dm-bt${k}`), edgeStreak(c, L.knee, L.ankle, 0.52, 0.93, 0.056, 0.036, DOOM.sd, `dm-bts${k}`), streak(c, L.knee, L.ankle, 0.54, 0.9, 0.05, 0.016, DOOM.sl, `dm-bth${k}`));
        out.push(c.detail(ellipse(L.knee[0], L.knee[1] + 0.006, 0.092, 0.1, 16), DOOM.s, `dm-kn${k}`, 0.012), c.detail(ellipse(L.knee[0] + 0.024, L.knee[1] - 0.012, 0.06, 0.07, 14), DOOM.sd, `dm-kns${k}`), c.detail(ellipse(L.knee[0] - 0.036, L.knee[1] + 0.044, 0.024, 0.016, 10), DOOM.sl, `dm-knh${k}`));
      }
      out.push(...boots(c, "#97A1BE"));
      const mid = (u: Pt, v: Pt, d: number): Pt => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2 + d];
      out.push(
        c.shape([sp(-0.195, 0.19), sp(0.195, 0.19), hem("legR", 0.12, 0.16), hem("legR", 0.6, 0.176), hem("legR", 0.64, 0.05), hem("legR", 0.56, -0.07), mid(hem("legR", 0.5, -0.1), hem("legL", 0.5, 0.1), 0.02), hem("legL", 0.56, 0.07), hem("legL", 0.64, -0.05), hem("legL", 0.6, -0.176), hem("legL", 0.12, -0.16)], DOOM.g, "dm-skirt", { smoothing: 1 }),
        c.detail([sp(0.09, 0.18), sp(0.193, 0.18), hem("legR", 0.12, 0.154), hem("legR", 0.59, 0.168), hem("legR", 0.625, 0.07), hem("legR", 0.3, 0.05)], DOOM.gd, "dm-skirtsh", 0, 1),
        c.detail([sp(-0.03, 0.12), sp(0.035, 0.12), hem("legR", 0.5, -0.07), mid(hem("legR", 0.5, -0.1), hem("legL", 0.5, 0.1), 0.03), hem("legL", 0.52, 0.09)], DOOM.gd, "dm-skirtmid", 0, 1),
        ln(c, [sp(-0.12, 0.1), hem("legL", 0.3, -0.05), hem("legL", 0.6, -0.04)], 0.012, "dm-sf1", DOOM.gd),
        ln(c, [sp(0.12, 0.1), hem("legR", 0.3, 0.02), hem("legR", 0.6, 0.02)], 0.012, "dm-sf2", DOOM.gp),
        c.detail(brush([sp(-0.176, 0.13), hem("legL", 0.2, -0.126), hem("legL", 0.52, -0.142)], (t) => 0.005 + 0.016 * Math.sin(Math.PI * t)), DOOM.gl, "dm-skhi"),
        // a border sewn along the hem, gold on dark green
        ln(c, [hem("legR", 0.535, 0.17), hem("legR", 0.57, 0.05), hem("legR", 0.49, -0.07), mid(hem("legR", 0.44, -0.1), hem("legL", 0.44, 0.1), 0.02), hem("legL", 0.49, 0.07), hem("legL", 0.57, -0.05), hem("legL", 0.535, -0.17)], 0.024, "dm-hemb", DOOM.gp),
        ln(c, [hem("legR", 0.535, 0.17), hem("legR", 0.57, 0.05), hem("legR", 0.49, -0.07), mid(hem("legR", 0.44, -0.1), hem("legL", 0.44, 0.1), 0.02), hem("legL", 0.49, 0.07), hem("legL", 0.57, -0.05), hem("legL", 0.535, -0.17)], 0.009, "dm-hemg", DOOM.au),
        // cloth folds: pulled up to the two discs, gathered at the belt
        ln(c, [fp(c, -0.5, 0.86), fp(c, -0.3, 0.7), fp(c, -0.34, 0.5)], 0.012, "dm-f1", DOOM.gd),
        ln(c, [fp(c, 0.42, 0.86), fp(c, 0.22, 0.68), fp(c, 0.26, 0.46)], 0.013, "dm-f2", DOOM.gd),
        ln(c, [fp(c, -0.04, 0.76), fp(c, -0.08, 0.56), fp(c, -0.02, 0.34)], 0.01, "dm-f3", DOOM.gd),
        ln(c, [fp(c, -0.6, 0.27), fp(c, -0.5, 0.4)], 0.011, "dm-f4", DOOM.gd),
        ln(c, [fp(c, 0.5, 0.27), fp(c, 0.42, 0.42)], 0.012, "dm-f5", DOOM.gp),
        // the belt
        c.detail([sp(-0.205, 0.215), sp(0.205, 0.215), sp(0.2, 0.085), sp(-0.2, 0.085)], DOOM.le, "dm-belt", 0.012, 1),
        c.detail([sp(0.09, 0.21), sp(0.202, 0.21), sp(0.197, 0.09), sp(0.09, 0.09)], DOOM.ld, "dm-beltsh", 0, 1),
        ln(c, [sp(-0.194, 0.2), sp(-0.06, 0.205)], 0.009, "dm-belthi", "#C08A52"),
        ...[-0.15, -0.105, 0.105, 0.15].map((u) => { const p = sp(u, 0.15); return c.detail(ellipse(p[0], p[1], 0.014, 0.014, 10), u < 0 ? DOOM.au : DOOM.ad, `dm-st${u}`, 0.005); }),
      );
      const b = sp(0, 0.15);
      out.push(c.detail(ellipse(b[0], b[1], 0.076, 0.074, 18), DOOM.au, "dm-bk", 0.012), c.detail(ellipse(b[0] + 0.007, b[1] - 0.007, 0.05, 0.048, 16), DOOM.ad, "dm-bk2", 0.005), c.detail(ellipse(b[0] + 0.004, b[1] - 0.004, 0.024, 0.024, 12), DOOM.au, "dm-bk3"), c.detail(ellipse(b[0] - 0.036, b[1] + 0.036, 0.014, 0.01, 8), "#FFFFFF", "dm-bkhi"));
      for (const k of (["armL", "armR"] as const).filter((a) => !c.behind[a])) {
        const A = S[k];
        out.push(...plates(c, A.sh, A.el, [0.42, 0.6, 0.78], 0.08, "dm-ua", k));
        // the gauntlet: a flared cuff with a lit lip, then two plates down to the wrist
        out.push(flare(c, A.el, A.ha, 0.12, 0.96, 0.1, 0.068, "#97A1BE", `dm-ga${k}`), edgeStreak(c, A.el, A.ha, 0.14, 0.94, 0.054, 0.036, DOOM.sd, `dm-gs${k}`), streak(c, A.el, A.ha, 0.2, 0.88, 0.046, 0.016, DOOM.sl, `dm-gh${k}`));
        out.push(...plates(c, A.el, A.ha, [0.1], 0.102, "dm-gl", k));
        for (const t of [0.5, 0.74]) out.push(c.stroke(seg(along(A.el, A.ha, t), along(A.el, A.ha, t + 0.01), 0.112 - 0.05 * t).filter((_, j) => j === 0 || j === 3), 0.009, `dm-gb${t}${k}`, DOOM.sp));
        // signs cut into the gauntlet: grey while he rests, and full of green light when he is about to use that hand
        const lit = Math.max(0, Math.min(1, (x.glow - 0.6) / 0.45)), rune = mixHex(DOOM.sp, "#C8FF8A", lit), mg = onLimb(A.el, A.ha, 0.62, 0);
        for (const [i, [p, q]] of ([[[0.3, -0.03], [0.44, 0.0]], [[0.44, 0.0], [0.3, 0.03]], [[0.56, -0.026], [0.68, 0.0]], [[0.68, 0.0], [0.56, 0.026]], [[0.78, -0.02], [0.78, 0.02]]] as Pt[][]).entries()) out.push(ln(c, [onLimb(A.el, A.ha, p[0], p[1]), onLimb(A.el, A.ha, q[0], q[1])], 0.009 + 0.004 * lit, `dm-ru${i}${k}`, rune));
        if (lit > 0.05 && !LAMPS.off) out.push(<Flare key={`dm-rf${k}`} at={[mg[0], mg[1], 0.4]} size={0.42} color="#A6FF4E" power={1.1} k={0.4 * lit} />);
        out.push(c.detail(ellipse(A.el[0], A.el[1], 0.078, 0.078, 16), DOOM.s, `dm-el${k}`, 0.011), c.detail(ellipse(A.el[0] + 0.02, A.el[1] - 0.014, 0.05, 0.05, 14), DOOM.sd, `dm-els${k}`), c.detail(ellipse(A.el[0] - 0.028, A.el[1] + 0.03, 0.018, 0.013, 8), DOOM.sl, `dm-elh${k}`));
      }
      // the cape lies over both shoulders and ends round the joint, so it stays put whatever the arm does
      for (const k of (["armL", "armR"] as const).filter((a) => !c.behind[a])) {
        const s = k === "armR" ? 1 : -1;
        const A = S[k].sh;
        const d = [S[k].el[0] - A[0], S[k].el[1] - A[1]];
        const g = 0.5 * Math.atan2(d[1] * 0.2 * s + d[0], d[0] * 0.2 * s - d[1]); // the cloth is pushed up with the arm, half as far as it goes
        const q = (u: number, v: number): Pt => [A[0] + s * u, A[1] + v];
        const qa = (u: number, v: number): Pt => [A[0] + s * u * Math.cos(g) - v * Math.sin(g), A[1] + s * u * Math.sin(g) + v * Math.cos(g)];
        const col = s < 0 ? "#2A8F46" : DOOM.gd;
        const fold = s < 0 ? DOOM.gd : DOOM.gp;
        out.push(
          c.detail(ellipse(A[0], A[1], 0.135, 0.135, 18), col, `dm-capb${k}`), // (the round end of the arm never shows under the cloth)
          c.detail([q(-0.12, 0.07), q(-0.02, 0.134), qa(0.1, 0.106), qa(0.172, 0.0), qa(0.178, -0.12), qa(0.08, -0.158), q(-0.03, -0.13), q(-0.12, -0.04)], col, `dm-cap${k}`, 0, 1),
          ln(c, [q(-0.06, 0.112), q(-0.02, 0.134), qa(0.1, 0.106), qa(0.172, 0.0), qa(0.178, -0.12), qa(0.08, -0.158), q(-0.03, -0.13)], 0.017, `dm-cai${k}`),
          c.detail([sp(s * 0.07, 1.05), q(-0.02, 0.13), q(0.02, 0.02), q(-0.02, -0.12), sp(s * 0.17, 0.82), sp(s * 0.1, 0.93)], col, `dm-ml${s}`, 0, 1),
          ln(c, [sp(s * 0.07, 1.05), q(-0.02, 0.134)], 0.016, `dm-mli${s}`),
          ln(c, [q(-0.02, -0.13), sp(s * 0.17, 0.82), sp(s * 0.1, 0.93)], 0.013, `dm-mlj${s}`),
          ln(c, [q(-0.02, 0.11), qa(0.05, 0.03), qa(0.1, -0.13)], 0.012, `dm-mf${k}`, fold),
          ln(c, [q(-0.08, 0.06), q(-0.03, -0.02), qa(0.01, -0.13)], 0.01, `dm-mg${k}`, fold),
          c.detail(brush([q(0.0, 0.116), qa(0.1, 0.08), qa(0.152, -0.01)], (t) => 0.004 + 0.015 * Math.sin(Math.PI * t)), s < 0 ? DOOM.gl : DOOM.g, `dm-mhi${k}`),
        );
      }
      return out;
    },
    top: (c, x) => {
      if (isSide(c)) return [];
      const sp = c.S.sp;
      const out: React.ReactNode[] = [];
      out.push(c.shape(c.H([[-0.12, 0.02], [0.12, 0.02], [0.15, -0.12], [0.08, -0.2], [0, -0.22], [-0.08, -0.2], [-0.15, -0.12]]), DOOM.gp, "dm-throat", { smoothing: 1 }));
      out.push(...doomHead(c, x));
      out.push(ln(c, [sp(-0.15, 0.9), sp(-0.06, 0.835), sp(0.06, 0.835), sp(0.15, 0.9)], 0.02, "dm-chain", DOOM.ad), ln(c, [sp(-0.14, 0.904), sp(-0.06, 0.842), sp(0.03, 0.838)], 0.009, "dm-chainhi", DOOM.al));
      for (const s of [-1, 1]) {
        const p = sp(s * 0.17, 0.925);
        out.push(c.detail(ellipse(p[0], p[1], 0.062, 0.062, 18), DOOM.au, `dm-dc${s}`, 0.012), c.detail(ellipse(p[0] + 0.006, p[1] - 0.006, 0.04, 0.04, 16), DOOM.ad, `dm-dd${s}`, 0.005), c.detail(ellipse(p[0] + 0.002, p[1] - 0.002, 0.018, 0.018, 12), DOOM.al, `dm-de${s}`), c.detail(ellipse(p[0] - 0.03, p[1] + 0.03, 0.012, 0.009, 8), "#FFFFFF", `dm-dh${s}`));
      }
      return out;
    },
  },
};

// ---- Spider-Man vs Doctor Doom (December 30, 2026): the classic suit as solid as the rest of the new cast, Peter in it with his mask off, and the wrong man:
// Flash Thompson, in the costume he made himself (`hold` 0 the mask is on .. 1 pushed up on his forehead) and in his own clothes.
/** Something that runs along a limb (t 0 at `a` .. 1 at `b`), `off` to its right. */
const onLimb = (a: Pt, b: Pt, t: number, off: number): Pt => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / L) * off, a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / L) * off]; };
/** A vein that crawls under a skin that is alive, and a light that runs down it (`k` 0..1 how awake it is). */
const vein = (c: FigureCtx, at: (t: number, off: number) => Pt, f: number, seed: number, k: number, key: string, amp = 0.014): React.ReactNode[] => {
  const q = (t: number): Pt => at(t, amp * (Math.sin(t * 9 + f * 0.17 + seed * 2.3) + 0.5 * Math.sin(t * 17 - f * 0.11 + seed)));
  const n = 7, line = Array.from({ length: n }, (_, i) => q(i / (n - 1)));
  const p = ((f * 0.03 + seed * 0.37) % 1.5) - 0.2, a = Math.max(0, p - 0.16), z = Math.min(1, p + 0.1);
  const out = [c.detail(brush(line, (t) => 0.003 + 0.009 * Math.sin(Math.PI * Math.min(1, t * 1.05))), "#6E61DC", `${key}v`)];
  if (z - a > 0.04 && k > 0.1) {
    const m = q((a + z) / 2);
    out.push(c.detail(brush([0, 0.33, 0.67, 1].map((u) => q(a + (z - a) * u)), (t) => 0.001 + 0.013 * k * Math.min(1, (z - a) / 0.2) * Math.sin(Math.PI * t)), mixHex("#6A5CE0", "#F3ECFF", k), `${key}p`));
    if (!LAMPS.off) out.push(<Flare key={`${key}f`} at={[m[0], m[1], 0.45]} size={0.2} color="#9C82FF" power={1.2} k={0.5 * k * Math.min(1, (z - a) / 0.2)} />);
  }
  return out;
};
const SP2_MASK: SpMask = { ...SP_MASKS.classic, web: "#3E0716", big: 1.17, rim: 0.03 };
const cut = (nodes: React.ReactNode[], out: RegExp) => nodes.filter((n) => !out.test(String((n as React.ReactElement)?.key)));
/** The V cut into the top of a boot: only the cut itself, so the thigh above it keeps its light. */
const vee = (c: FigureCtx, k: "legL" | "legR", leg: string): React.ReactNode[] => {
  const G = c.S[k];
  const L = Math.hypot(G.ankle[0] - G.knee[0], G.ankle[1] - G.knee[1]) || 1;
  const d: Pt = [(G.ankle[0] - G.knee[0]) / L, (G.ankle[1] - G.knee[1]) / L];
  const q = (a: number, b: number): Pt => [G.knee[0] + d[0] * a - d[1] * b, G.knee[1] + d[1] * a + d[0] * b];
  return [c.detail([q(-0.045, -0.07), q(-0.045, 0.074), q(0.0, 0.092), q(0.085, 0), q(0.0, -0.09)], leg, `ve${k}`, 0, 0), ln(c, [q(0.0, -0.094), q(0.085, 0), q(0.0, 0.094)], 0.012, `vel${k}`)];
};
const spRich = (c: FigureCtx): React.ReactNode[] => {
  if (isSide(c)) return [];
  const S = c.S;
  const sp = S.sp;
  const W = "#3E0716";
  const deep = "#6E0B22";
  return [
    ...cut(spClassic(c), /^sp-(em|w[ufl])/),
    ...cut(depthPass(c, SP_BLUE, SP_BLUE, SP_RED, SP_RED, SP_RED, "#1E0830"), /^dp-(neck|hot2|collar|hipsh|delt|elb)/),
    // the red panel is a form of its own: its far edge falls into shadow, its near edge takes the light, the chest throws a shadow on the stomach
    c.detail([fp(c, 0.3, 0.66), fp(c, 0.62, 0.66), fp(c, 0.98, 0.79), fp(c, 0.98, 0.86), fp(c, 0.66, 0.74), fp(c, 0.3, 0.7)], deep, "s2-pec", 0, 1),
    c.detail([fp(c, -0.62, 0.66), fp(c, -0.1, 0.64), fp(c, -0.1, 0.61), fp(c, -0.56, 0.6)], mixHex(SP_RED, deep, 0.6), "s2-pec2", 0, 1),
    c.detail(brush([fp(c, -0.92, 0.9), fp(c, -0.6, 0.93), fp(c, -0.3, 0.94)], (t) => 0.004 + 0.016 * Math.sin(Math.PI * t)), "#FF9A94", "s2-hot"),
    c.detail(brush([fp(c, -0.44, 0.56), fp(c, -0.41, 0.42), fp(c, -0.45, 0.28)], (t) => 0.003 + 0.013 * Math.sin(Math.PI * t)), "#FF8A86", "s2-hot2"),
    // gloves and boots: a cut edge where the red ends on the blue, a hard dark side, a bright streak
    ...(["legL", "legR"] as const).flatMap((k) => [...vee(c, k, SP_BLUE), edgeStreak(c, S[k].knee, S[k].ankle, 0.1, 0.94, 0.05, 0.036, deep, `s2-sh${k}`), streak(c, S[k].knee, S[k].ankle, 0.26, 0.86, 0.045, 0.016, "#FF8A86", `s2-sl${k}`), ...spWebLimb(c, along(S[k].knee, S[k].ankle, 0.1), S[k].ankle, 0.07, 0.046, `s2-wl${k}`, W, 4)]),
    ...(["armL", "armR"] as const).filter((k) => !c.behind[k]).flatMap((k) => [
      edgeStreak(c, S[k].sh, S[k].el, 0.14, 1, 0.044, 0.034, deep, `s2-ud${k}`),
      edgeStreak(c, S[k].el, S[k].ha, 0, 0.94, 0.036, 0.028, deep, `s2-fd${k}`),
      streak(c, S[k].sh, S[k].el, 0.2, 0.84, 0.052, 0.014, "#FF8A86", `s2-ul${k}`),
      streak(c, S[k].el, S[k].ha, 0.16, 0.84, 0.036, 0.012, "#FF8A86", `s2-fl${k}`),
      ...spWebLimb(c, S[k].sh, S[k].el, 0.076, 0.056, `s2-wu${k}`, W, 4),
      ...spWebLimb(c, S[k].el, S[k].ha, 0.058, 0.04, `s2-wf${k}`, W, 4),
    ]),
    // the muscle under the blue: ribs down the sides, two long ones on the thigh
    ...[-1, 1].flatMap((s) => [0.55, 0.45, 0.35].map((t, i) => c.detail(brush([fp(c, s * 0.97, t + 0.035), fp(c, s * 0.82, t + 0.01), fp(c, s * 0.7, t - 0.03)], (u) => 0.002 + 0.01 * Math.sin(Math.PI * u)), s < 0 ? "#6D90F4" : "#14226E", `s2-rib${i}${s}`))),
    ...(["legL", "legR"] as const).flatMap((k) => [
      c.detail(brush([onLimb(S[k].hip, S[k].knee, 0.2, -0.012), onLimb(S[k].hip, S[k].knee, 0.55, 0.012), onLimb(S[k].hip, S[k].knee, 0.86, -0.03)], (u) => 0.002 + 0.009 * Math.sin(Math.PI * u)), "#14226E", `s2-q${k}`),
      c.detail(brush([onLimb(S[k].hip, S[k].knee, 0.62, 0.034), onLimb(S[k].hip, S[k].knee, 0.8, 0.044), onLimb(S[k].hip, S[k].knee, 0.93, 0.02)], (u) => 0.002 + 0.008 * Math.sin(Math.PI * u)), "#8FACFF", `s2-ql${k}`),
    ]),
    // the web shooters: a steel band round each wrist and its nozzle
    ...(["armL", "armR"] as const).filter((k) => !c.behind[k]).flatMap((k) => { const A = S[k], n = onLimb(A.el, A.ha, 0.87, -0.012); return [
      flare(c, A.el, A.ha, 0.78, 0.93, 0.053, 0.051, "#8790AE", `s2-ws${k}`), edgeStreak(c, A.el, A.ha, 0.79, 0.92, 0.034, 0.02, "#4A5274", `s2-wsd${k}`), streak(c, A.el, A.ha, 0.8, 0.91, 0.03, 0.01, "#F2F5FF", `s2-wsl${k}`),
      c.detail(ellipse(n[0], n[1], 0.021, 0.021, 12), "#2A2F48", `s2-wn${k}`, 0.005), c.detail(ellipse(n[0] - 0.004, n[1] + 0.004, 0.009, 0.009, 10), "#E9F2FF", `s2-wo${k}`),
    ]; }),
    c.detail(band(c, 0.06, 0.17), SP_RED, "s2-belt", 0.012),
    c.detail([sp(0.07, 0.165), sp(0.2, 0.165), sp(0.196, 0.065), sp(0.07, 0.065)], deep, "s2-beltsh", 0, 1),
    ln(c, [sp(-0.19, 0.15), sp(-0.05, 0.152)], 0.011, "s2-belthi", "#FF9A94"),
    ...spider(c, fp(c, 0, 0.725), 0.155, "#120C16", "s2-em"),
  ];
};
/** His mask: the same web and lenses, with the light and the shadow of the new cast (a cool line down the far edge, a lit brow, a jaw). */
const spHeadRich = (c: FigureCtx, x: X, m: SpMask = SP2_MASK, neck = SP_RED): React.ReactNode[] => {
  const all = spHead(c, x, m, neck);
  const H = c.H;
  return [
    ...all.slice(0, 5),
    c.detail(H([[0.03, 0.03], [0.09, 0.05], [0.13, 0.1], [0.15, 0.17], [0.158, 0.1], [0.15, 0.06], [0.113, 0.018], [0.06, -0.006], [0.0, -0.012]]), m.dk, "s2-jaw", 0, 1),
    c.detail(brush(H([[0.1, 0.49], [0.155, 0.436], [0.183, 0.34], [0.182, 0.22], [0.168, 0.13]]), (t) => 0.002 + 0.008 * Math.sin(Math.PI * t)), "#FF9CB4", "s2-rim"),
    c.detail(H([[-0.142, 0.37], [-0.128, 0.42], [-0.09, 0.458], [-0.06, 0.462], [-0.1, 0.42], [-0.122, 0.37]]), "#FFC0BC", "s2-hi", 0, 2),
    ...all.slice(5),
    ...([-1, 1] as const).map((s) => c.detail(H(spLens(x, s, m.big * 0.62).map(([a, b]) => [a - 0.012, b + 0.012] as Pt)), "#FFFFFF", `s2-lh${s}`, 0, 1)),
  ];
};
/** The black suit in the new look (December 30, 2026): wet black that shows its form by a violet light on the near side and a cold one on the far side, the white spider
 * wrapped round the chest, white backs of the hands. `wind` 0..1.4 is how awake the suit is: eight tendrils grow out of it. */
const BK2 = { base: "#1F2140", dk: "#07070F", lit: "#4C4894", hot: "#B9B6F4", rim: "#8CB2FF", white: "#F4F6FF", wsh: "#A6AEDC" };
const BK2_MASK: SpMask = { base: BK2.base, dk: BK2.dk, lite: "#4C4894", web: null, rim: 0, lens: BK2.white, big: 1.34 };
const blackRich = (c: FigureCtx, x: X): React.ReactNode[] => {
  if (isSide(c)) return [];
  const S = c.S;
  const B = BK2;
  const k_ = Math.max(0, Math.min(1, x.wind)), slide = (i: number) => 0.09 * k_ * Math.sin(x.f * 0.2 + i * 1.9); // (the wet light on it slides about: it is never still)
  const legs: [number, number][][] = [[[0.1, 0.8], [0.3, 0.93], [0.62, 0.985], [1.0, 0.93]], [[0.14, 0.76], [0.44, 0.86], [0.74, 0.82], [1.02, 0.7]], [[0.16, 0.68], [0.5, 0.67], [0.78, 0.54], [1.02, 0.36]], [[0.12, 0.6], [0.4, 0.5], [0.56, 0.32], [0.72, 0.1]]];
  const wide = (t: number) => lerp(0.05, 0.012, t ** 0.75);
  return [
    // the form: a near side with a violet light on it, a far side that falls away, a cold edge
    c.detail([fp(c, 0.42, 0.97), fp(c, 0.98, 0.9), fp(c, 0.99, 0.6), fp(c, 0.98, 0.1), fp(c, 0.5, 0.1), fp(c, 0.56, 0.4), fp(c, 0.66, 0.66)], B.dk, "b2-core", 0, 2),
    c.detail([fp(c, -0.93, 0.86), fp(c, -0.6, 0.93), fp(c, -0.36, 0.86), fp(c, -0.6, 0.74), fp(c, -0.9, 0.72)], B.lit, "b2-lit", 0, 2),
    c.detail([fp(c, -0.96, 0.6), fp(c, -0.62, 0.57), fp(c, -0.6, 0.3), fp(c, -0.9, 0.16)], B.lit, "b2-lit2", 0, 2),
    ...boots(c, B.base, undefined, undefined, B.dk),
    c.detail(brush([fp(c, -0.9, 0.9), fp(c, -0.64, 0.955), fp(c, -0.38, 0.955)], (t) => 0.004 + 0.015 * Math.sin(Math.PI * t)), B.hot, "b2-hot"),
    c.detail(brush([fp(c, -0.9, 0.76), fp(c, -0.84, 0.6), fp(c, -0.76, 0.42)], (t) => 0.003 + 0.013 * Math.sin(Math.PI * t)), B.hot, "b2-hot2"),
    ln(c, [fp(c, 0.95, 0.86), fp(c, 0.96, 0.7), fp(c, 0.93, 0.5), fp(c, 0.93, 0.2)], 0.013, "b2-rim", B.rim),
    ...[-1, 1].flatMap((s) => [
      c.detail([fp(c, s * 0.95, 0.75), fp(c, s * 0.62, 0.637), fp(c, s * 0.22, 0.617), fp(c, s * 0.03, 0.662), fp(c, s * 0.03, 0.632), fp(c, s * 0.22, 0.572), fp(c, s * 0.62, 0.588)], B.dk, `b2-pec${s}`, 0, 1),
      ...[0.47, 0.36, 0.26].map((t, i) => ln(c, [fp(c, s * 0.48, t + 0.014), fp(c, s * 0.26, t), fp(c, s * 0.04, t + 0.008)], 0.009, `b2-ab${i}${s}`, B.dk)),
      ...(s < 0 ? [0.47, 0.36, 0.26].map((t, i) => ln(c, [fp(c, s * 0.44, t - 0.004), fp(c, s * 0.26, t - 0.018), fp(c, s * 0.08, t - 0.01)], 0.006, `b2-al${i}`, B.lit)) : []),
    ]),
    ...(["legL", "legR"] as const).flatMap((k) => {
      const G = S[k];
      return [
        edgeStreak(c, G.hip, G.knee, 0.1, 0.96, 0.05, 0.05, B.dk, `b2-td${k}`), edgeStreak(c, G.knee, G.ankle, 0.04, 0.96, 0.034, 0.042, B.dk, `b2-sd${k}`),
        edgeStreak(c, G.hip, G.knee, 0.18, 0.88, 0.085, 0.011, B.rim, `b2-tr${k}`), edgeStreak(c, G.knee, G.ankle, 0.16, 0.9, 0.05, 0.01, B.rim, `b2-sr${k}`),
        streak(c, G.hip, G.knee, 0.14, 0.92, 0.058, 0.052, B.lit, `b2-tl${k}`), streak(c, G.knee, G.ankle, 0.1, 0.92, 0.03, 0.04, B.lit, `b2-sl${k}`),
        streak(c, G.hip, G.knee, 0.3 + slide(1), 0.7 + slide(2), 0.078, 0.013, B.hot, `b2-th${k}`), streak(c, G.knee, G.ankle, 0.24 + slide(3), 0.66 + slide(4), 0.044, 0.011, B.hot, `b2-sh${k}`),
        ln(c, [[G.knee[0] - 0.052, G.knee[1] - 0.03], [G.knee[0], G.knee[1] - 0.052], [G.knee[0] + 0.05, G.knee[1] - 0.03]], 0.008, `b2-kn${k}`, B.dk),
      ];
    }),
    ...(["armL", "armR"] as const).filter((k) => !c.behind[k]).flatMap((k) => {
      const A = S[k];
      const m = (t: number, w = 0): Pt => { const L = Math.hypot(A.tip[0] - A.ha[0], A.tip[1] - A.ha[1]) || 1; return [A.ha[0] + (A.tip[0] - A.ha[0]) * t - ((A.tip[1] - A.ha[1]) / L) * w, A.ha[1] + (A.tip[1] - A.ha[1]) * t + ((A.tip[0] - A.ha[0]) / L) * w]; };
      return [
        edgeStreak(c, A.sh, A.el, 0.1, 1, 0.038, 0.04, B.dk, `b2-ud${k}`), edgeStreak(c, A.el, A.ha, 0, 0.94, 0.03, 0.034, B.dk, `b2-fd${k}`),
        edgeStreak(c, A.sh, A.el, 0.14, 0.88, 0.066, 0.01, B.rim, `b2-ur${k}`), edgeStreak(c, A.el, A.ha, 0.1, 0.86, 0.046, 0.009, B.rim, `b2-fr${k}`),
        streak(c, A.sh, A.el, 0.06, 0.92, 0.04, 0.044, B.lit, `b2-ul${k}`), streak(c, A.el, A.ha, 0.08, 0.92, 0.026, 0.034, B.lit, `b2-fl${k}`),
        streak(c, A.sh, A.el, 0.2 + slide(5), 0.66 + slide(6), 0.054, 0.012, B.hot, `b2-uh${k}`), streak(c, A.el, A.ha, 0.2 + slide(7), 0.7 + slide(8), 0.036, 0.01, B.hot, `b2-fh${k}`),
        c.detail([m(0.02, 0.026), m(0.42, 0.036), m(0.7, 0.024), m(0.7, -0.024), m(0.42, -0.036), m(0.02, -0.026)], B.white, `b2-ha${k}`, 0, 1),
      ];
    }),
    // ... and it is alive: veins crawl over him, and a light runs down each of them from the spider to his hands and feet
    ...[-1, 1].flatMap((s) => [
      ...vein(c, (t, o) => fp(c, s * (0.36 + 0.5 * t) + o * 4, 0.9 - 0.78 * t), x.f, 1 + s, k_, `b2-va${s}`),
      ...vein(c, (t, o) => fp(c, s * (0.2 + 0.24 * t) + o * 4, 0.56 - 0.44 * t), x.f, 4 + s, k_, `b2-vb${s}`),
    ]),
    ...(["legL", "legR"] as const).flatMap((k, i) => [
      ...vein(c, (t, o) => onLimb(S[k].hip, S[k].knee, 0.06 + 0.9 * t, 0.012 + o), x.f, 7 + i, k_, `b2-vt${k}`, 0.02), ...vein(c, (t, o) => onLimb(S[k].knee, S[k].ankle, 0.02 + 0.92 * t, o), x.f, 9 + i, k_, `b2-vs${k}`, 0.015),
    ]),
    ...(["armL", "armR"] as const).filter((k) => !c.behind[k]).flatMap((k, i) => [
      ...vein(c, (t, o) => onLimb(S[k].sh, S[k].el, 0.04 + 0.92 * t, o), x.f, 11 + i, k_, `b2-vu${k}`, 0.016), ...vein(c, (t, o) => onLimb(S[k].el, S[k].ha, 0.02 + 0.92 * t, o), x.f, 13 + i, k_, `b2-vf${k}`, 0.012),
    ]),
    // the spider: a long body down the chest, four legs a side that run round the ribs; its far half lies in the shade
    ...[-1, 1].flatMap((s) => legs.map((lg, i) => c.detail(brush(lg.map(([u, t], j) => fp(c, s * u, t + 0.02 * k_ * j * Math.sin(x.f * 0.21 + i + j * 0.9))), wide), s > 0 ? B.wsh : B.white, `b2-leg${i}${s}`))),
    c.detail([fp(c, 0, 0.93), fp(c, 0.12, 0.9), fp(c, 0.15, 0.85), fp(c, 0.24, 0.79), fp(c, 0.2, 0.72), fp(c, 0.3, 0.63), fp(c, 0.26, 0.5), fp(c, 0.12, 0.37), fp(c, 0, 0.3), fp(c, -0.12, 0.37), fp(c, -0.26, 0.5), fp(c, -0.3, 0.63), fp(c, -0.2, 0.72), fp(c, -0.24, 0.79), fp(c, -0.15, 0.85), fp(c, -0.12, 0.9)], B.white, "b2-body", 0, 1),
    k_ > 0.1 && !LAMPS.off ? <Flare key="b2-bf" at={[fp(c, 0, 0.66)[0], fp(c, 0, 0.66)[1], 0.5]} size={0.95} color="#8A6CFF" power={1.0} k={k_ * (0.26 + 0.12 * Math.sin(x.f * 0.21))} /> : null,
    c.detail([fp(c, 0.03, 0.925), fp(c, 0.12, 0.9), fp(c, 0.15, 0.85), fp(c, 0.24, 0.79), fp(c, 0.2, 0.72), fp(c, 0.3, 0.63), fp(c, 0.26, 0.5), fp(c, 0.12, 0.37), fp(c, 0, 0.3), fp(c, 0.12, 0.5), fp(c, 0.14, 0.63), fp(c, 0.07, 0.72), fp(c, 0.1, 0.79), fp(c, 0.06, 0.86)], B.wsh, "b2-bodysh", 0, 1),
  ];
};
/** The cold light down the far side of a mask, above the eye and below it (what is drawn after the lenses lies on top of them). */
const rimPast = (c: FigureCtx, color: string, key: string): React.ReactNode[] => [
  c.detail(brush(c.H([[0.085, 0.497], [0.135, 0.462], [0.168, 0.412], [0.178, 0.385]]), (t) => 0.002 + 0.01 * Math.sin(Math.PI * t)), color, `${key}a`),
  c.detail(brush(c.H([[0.184, 0.185], [0.172, 0.125], [0.15, 0.072]]), (t) => 0.002 + 0.008 * Math.sin(Math.PI * t)), color, `${key}b`),
];
/** His head in the black suit: no web, two torn white eyes, the light on the brow and down the far cheek. */
const blackHead = (c: FigureCtx, x: X): React.ReactNode[] => {
  const all = spHead(c, x, x.expr === "scared" ? { ...BK2_MASK, big: 1.2 } : BK2_MASK, BK2.base); // (wide open they stay inside his head)
  const H = c.H;
  const wake = Math.max(0, Math.min(1, x.wind));
  return [
    ...all.slice(0, 5),
    c.detail(H([[0.03, 0.03], [0.09, 0.05], [0.13, 0.1], [0.15, 0.17], [0.158, 0.1], [0.15, 0.06], [0.113, 0.018], [0.06, -0.006], [0.0, -0.012]]), BK2.dk, "b2-jaw", 0, 1),
    ...rimPast(c, BK2.rim, "b2-hrim"),
    c.detail(H([[-0.145, 0.37], [-0.13, 0.425], [-0.09, 0.466], [-0.05, 0.474], [-0.098, 0.424], [-0.122, 0.37]]), BK2.hot, "b2-hhi", 0, 2),
    c.detail(brush(H([[-0.15, 0.17], [-0.128, 0.09], [-0.09, 0.04]]), (t) => 0.002 + 0.009 * Math.sin(Math.PI * t)), BK2.lit, "b2-hlo"),
    ...vein(c, (t, o) => H([[0.02 + 0.1 * t + o, 0.47 - 0.13 * t]])[0], x.f, 21, wake, "b2-hv1", 0.008),
    ...vein(c, (t, o) => H([[-0.03 - 0.03 * t + o, 0.12 - 0.12 * t]])[0], x.f, 22, wake, "b2-hv2", 0.008),
    ...all.slice(5),
    ...(x.L.blink > 0.6 ? [] : ([-1, 1] as const).flatMap((s) => {
      const q = spLens(x, s, BK2_MASK.big), cy = q.reduce((a, p) => a + p[1], 0) / q.length, cx = q.reduce((a, p) => a + p[0], 0) / q.length;
      return [
        wake > 0.3 && !LAMPS.off ? <Flare key={`b2-ef${s}`} at={[H([[cx, cy]])[0][0], H([[cx, cy]])[0][1], 0.5]} size={0.34} color="#B9A8FF" power={1.0} k={0.2 * wake} /> : null,
      ];
    })),
  ];
};
/** Cosmic Spider-Man in the new look: white over the head, shoulders, gloves and boots, a piece of the night sky between them with a nebula in it, stars that breathe. */
const CS2 = { sky: "#1A1C66", deep: "#0A0A34", neb: "#4A35B8", neb2: "#2C6BD8", rim: "#8CC4FF", white: "#F4F6FF", wsh: "#A9B4E6", wdk: "#6F7CC4", web: "#8E9AD6", star: "#F2FAFF", gold: "#FFE7A0" };
const CS2_MASK: SpMask = { base: CS2.white, dk: CS2.wsh, lite: "#FFFFFF", web: CS2.web, rim: 0.03, lens: "#9FE4FF", big: 1.17 };
const cosmicRich = (c: FigureCtx, x: X): React.ReactNode[] => {
  if (isSide(c)) return [];
  const S = c.S;
  const sp = S.sp;
  const K = CS2;
  const yoke: Pt[] = [fp(c, -1.06, 1.0), sp(-0.12, 1.06), sp(-0.075, 1.07), sp(0.075, 1.07), sp(0.12, 1.06), fp(c, 1.06, 1.0), fp(c, 1.04, 0.93), fp(c, 1.02, 0.72), fp(c, 0.62, 0.66), fp(c, 0.3, 0.6), fp(c, 0, 0.5), fp(c, -0.3, 0.6), fp(c, -0.62, 0.66), fp(c, -1.02, 0.72), fp(c, -1.02, 0.93)];
  const stars: [number, number, number][] = [[-0.66, 0.5, 1], [0.6, 0.48, 0.8], [0.3, 0.42, 0.55], [-0.34, 0.38, 0.6], [0.02, 0.33, 1.25], [0.66, 0.26, 0.6], [-0.7, 0.22, 0.75], [-0.26, 0.15, 0.9], [0.38, 0.12, 0.75], [0.76, 0.08, 0.5], [-0.62, 0.05, 0.6]];
  return [
    // the sky: a nebula across the stomach, the far side falls into the dark, a cold edge
    c.detail([fp(c, -1.0, 0.62), fp(c, -0.2, 0.5), fp(c, 0.5, 0.52), fp(c, 0.2, 0.36), fp(c, -0.5, 0.26), fp(c, -1.0, 0.3)], K.neb, "c2-neb", 0, 2),
    c.detail([fp(c, -1.0, 0.5), fp(c, -0.5, 0.45), fp(c, 0.0, 0.43), fp(c, -0.4, 0.34), fp(c, -1.0, 0.36)], K.neb2, "c2-neb2", 0, 2),
    c.detail([fp(c, 0.62, 0.66), fp(c, 1.0, 0.72), fp(c, 0.99, 0.1), fp(c, 0.56, 0.1), fp(c, 0.66, 0.36)], K.deep, "c2-core", 0, 2),
    ln(c, [fp(c, 0.955, 0.68), fp(c, 0.93, 0.5), fp(c, 0.93, 0.2)], 0.013, "c2-rim", K.rim),
    c.detail(brush([fp(c, -0.9, 0.62), fp(c, -0.8, 0.42), fp(c, -0.84, 0.22)], (t) => 0.003 + 0.013 * Math.sin(Math.PI * t)), K.rim, "c2-lit"),
    ...[-1, 1].flatMap((s) => [0.43, 0.32, 0.22].map((t, i) => ln(c, [fp(c, s * 0.48, t + 0.014), fp(c, s * 0.26, t), fp(c, s * 0.04, t + 0.008)], 0.008, `c2-ab${i}${s}`, K.deep))),
    ...boots(c, K.white, undefined, undefined, K.wsh),
    // the white: a yoke with a point down the breastbone, shaded like a chest
    c.detail(yoke, K.white, "c2-yoke", 0.013, 1),
    c.detail([fp(c, 0.34, 1.0), fp(c, 0.5, 1.0), fp(c, 1.02, 0.93), fp(c, 1.02, 0.72), fp(c, 0.62, 0.66), fp(c, 0.3, 0.6), fp(c, 0.36, 0.7), fp(c, 0.56, 0.8)], K.wsh, "c2-yokesh", 0, 1),
    c.detail([fp(c, 0.8, 0.94), fp(c, 1.02, 0.9), fp(c, 1.02, 0.72), fp(c, 0.72, 0.68), fp(c, 0.84, 0.8)], K.wdk, "c2-yokesh2", 0, 1),
    c.detail([fp(c, -0.96, 0.75), fp(c, -0.62, 0.69), fp(c, -0.3, 0.64), fp(c, -0.04, 0.55), fp(c, -0.04, 0.52), fp(c, -0.3, 0.605), fp(c, -0.62, 0.665), fp(c, -0.96, 0.725)], K.wsh, "c2-pec", 0, 1),
    ...[-0.66, -0.33, 0, 0.33, 0.66].map((k, i) => c.stroke([0.99, 0.88, 0.76, 0.66 - 0.12 * (1 - Math.abs(k))].map((t) => fp(c, k * (t > 0.95 ? 0.6 : 1), t)), SP_WEB_W, `c2-ws${i}`, K.web)),
    ...[0.91, 0.8, 0.7].flatMap((t, i) => {
      const w = [0.97, 0.97, 0.7][i];
      const row: Pt[] = [];
      for (let j = -3; j <= 3; j++) { row.push(fp(c, (j / 3) * w, t)); if (j < 3) row.push(fp(c, ((j + 0.5) / 3) * w, t - 0.026)); }
      return [c.stroke(row.slice(0, 8), SP_WEB_W * 1.3, `c2-wa${i}`, K.web), c.stroke(row.slice(5), SP_WEB_W * 1.3, `c2-wb${i}`, K.web)];
    }),
    ...(["legL", "legR"] as const).flatMap((k) => {
      const G = S[k];
      return [
        c.detail(seg(along(G.hip, G.knee, 0.74), G.knee, 0.086, 0.084), K.sky, `c2-kp${k}`, 0, 0),
        streak(c, G.hip, G.knee, 0.14, 0.92, 0.03, 0.075, K.neb, `c2-tn${k}`), streak(c, G.hip, G.knee, 0.3, 0.74, 0.05, 0.03, K.neb2, `c2-tn2${k}`),
        edgeStreak(c, G.hip, G.knee, 0.1, 0.96, 0.056, 0.042, K.deep, `c2-td${k}`), edgeStreak(c, G.hip, G.knee, 0.18, 0.88, 0.085, 0.011, K.rim, `c2-tr${k}`),
        ...limbStars(c, G.hip, G.knee, x.f, `c2-ls${k}`, 3),
        ...vee(c, k, K.sky), edgeStreak(c, G.knee, G.ankle, 0.1, 0.94, 0.044, 0.04, K.wsh, `c2-sd${k}`), edgeStreak(c, G.knee, G.ankle, 0.16, 0.9, 0.058, 0.014, K.wdk, `c2-sdd${k}`),
        ...spWebLimb(c, along(G.knee, G.ankle, 0.1), G.ankle, 0.07, 0.046, `c2-wl${k}`, K.web, 4),
      ];
    }),
    ...(["armL", "armR"] as const).filter((k) => !c.behind[k]).flatMap((k) => {
      const A = S[k];
      return [
        edgeStreak(c, A.sh, A.el, -0.08, 0.5, 0.05, 0.05, K.wsh, `c2-capsh${k}`), edgeStreak(c, A.sh, A.el, -0.02, 0.5, 0.074, 0.018, K.wdk, `c2-capsd${k}`), ...spWebLimb(c, along(A.sh, A.el, -0.1), along(A.sh, A.el, 0.44), 0.08, 0.08, `c2-wc${k}`, K.web, 2),
        flare(c, A.sh, A.el, 0.42, 1.0, 0.079, 0.066, K.sky, `c2-slv${k}`), streak(c, A.sh, A.el, 0.46, 0.96, 0.02, 0.05, K.neb, `c2-un${k}`), edgeStreak(c, A.sh, A.el, 0.44, 1, 0.042, 0.034, K.deep, `c2-ud${k}`), edgeStreak(c, A.sh, A.el, 0.48, 0.94, 0.06, 0.01, K.rim, `c2-ur${k}`),
        ...limbStars(c, along(A.sh, A.el, 0.44), A.el, x.f, `c2-as${k}`, 2),
        flare(c, A.el, A.ha, 0.02, 0.13, 0.078, 0.072, K.white, `c2-cuff${k}`), edgeStreak(c, A.el, A.ha, 0.06, 0.94, 0.034, 0.034, K.wsh, `c2-fd${k}`), edgeStreak(c, A.el, A.ha, 0.14, 0.88, 0.046, 0.012, K.wdk, `c2-fdd${k}`),
        ...spWebLimb(c, along(A.el, A.ha, 0.12), A.ha, 0.058, 0.04, `c2-wf${k}`, K.web, 3),
      ];
    }),
    ...stars.map(([u, t, r], i) => spStar(c, fp(c, u, t), 0.026 * r, x.f, i, `c2-st${i}`)),
    ...spider(c, fp(c, 0, 0.765), 0.12, K.deep, "c2-em"),
  ];
};
const cosmicHead = (c: FigureCtx, x: X): React.ReactNode[] => {
  const all = spHead(c, x, CS2_MASK, CS2.white);
  const H = c.H;
  return [
    all[0],
    c.detail(H([[-0.05, 0.02], [0.0, 0.0], [0.088, 0.04], [0.096, -HEAD_FIT.headLift], [0.07, -HEAD_FIT.headLift - 0.03], [0.02, -HEAD_FIT.headLift - 0.038]]), CS2.wsh, "c2-necksh", 0, 1),
    ...all.slice(2, 5),
    c.detail(H([[0.03, 0.03], [0.09, 0.05], [0.13, 0.1], [0.15, 0.17], [0.158, 0.1], [0.15, 0.06], [0.113, 0.018], [0.06, -0.006], [0.0, -0.012]]), CS2.wdk, "c2-jaw", 0, 1),
    ...rimPast(c, CS2.rim, "c2-hrim"),
    ...all.slice(5),
    ...([-1, 1] as const).map((s) => c.detail(H(spLens(x, s, CS2_MASK.big * 0.62).map(([a, b]) => [a - 0.012, b + 0.012] as Pt)), "#FFFFFF", `c2-lh${s}`, 0, 1)),
  ];
};
const FT_FACE: HeroFace = { skin: "#F6C49C", iris: "#3E8AD0", brow: "#B27A22", hair: "none", hairColor: "#F2BE3E", hairLite: "#FFEA9A", hairDark: "#B07A1C", jaw: 1.0, cleft: true, curl: false };
const FT = { r: "#DE4634", rd: "#8C1A2A", b: "#4C7CE4", bd: "#24409C", w: "#4C0E1C" };
/** The costume Flash made: a red front sewn on a blue sweatshirt and hanging out, the web drawn on with a marker, a zip, a home-made spider, football socks and white trainers. */
const ftSuit = (c: FigureCtx): React.ReactNode[] => {
  if (isSide(c)) return [];
  const S = c.S;
  const sp = S.sp;
  const m = (pts: Pt[], key: string, w = 0.012) => c.stroke(pts, w, key, FT.w);
  return [
    torsoShade(c, FT.b, FT.bd),
    ...limbLight(c, FT.b, FT.r, FT.r, FT.r),
    ...cut(depthPass(c, FT.b, FT.b, FT.r, FT.r, FT.r, "#2A0A34"), /^dp-(rim|hot|neck|collar|hipsh|thr|shr|upr|for|delt)/),
    c.detail([fp(c, -0.66, 0.985), sp(-0.085, 1.045), sp(0.085, 1.045), fp(c, 0.66, 0.985), fp(c, 1.03, 0.9), fp(c, 1.02, 0.72), fp(c, 0.7, 0.58), fp(c, 0.64, 0.3), fp(c, 0.86, 0.04), fp(c, 0.3, -0.06), fp(c, -0.2, -0.02), fp(c, -0.84, -0.08), fp(c, -0.64, 0.3), fp(c, -0.7, 0.58), fp(c, -1.02, 0.72), fp(c, -1.03, 0.9)], FT.r, "ft-front", 0.013, 1),
    c.detail([fp(c, 0.36, 0.98), fp(c, 0.66, 0.975), fp(c, 1.02, 0.89), fp(c, 1.0, 0.73), fp(c, 0.68, 0.59), fp(c, 0.62, 0.3), fp(c, 0.83, 0.05), fp(c, 0.4, -0.04), fp(c, 0.3, 0.3), fp(c, 0.38, 0.62)], FT.rd, "ft-frontsh", 0, 1),
    c.detail(brush([fp(c, -0.52, 0.94), fp(c, -0.5, 0.6), fp(c, -0.46, 0.2)], (t) => 0.004 + 0.018 * Math.sin(Math.PI * t)), "#FF9A84", "ft-lit"),
    ...[-0.62, -0.3, 0.34, 0.66].map((u, i) => m([fp(c, u * 0.7, 0.98), fp(c, u, 0.8), fp(c, u * 0.82, 0.5), fp(c, u * 0.92, 0.06)], `ft-v${i}`)),
    ...[[0.86, 0.02], [0.52, -0.02], [0.34, 0.03], [0.14, -0.01]].map(([t, q], i) => m([-0.62, -0.46, -0.3, 0, 0.34, 0.5, 0.64].map((u, j) => fp(c, u * (t > 0.7 ? 1.3 : 1), t + (j % 2 ? -0.034 : 0) + q * u)), `ft-h${i}`)),
    ...spider(c, fp(c, 0.06, 0.69), 0.17, "#17121A", "ft-em"),
    ln(c, [sp(0, 1.04), sp(0.004, 0.9)], 0.02, "ft-zip", "#D8DCE8"),
    c.detail([sp(-0.014, 0.905), sp(0.02, 0.905), sp(0.02, 0.85), sp(-0.014, 0.85)], "#F4F6FF", "ft-zipp", 0.007, 0),
    ...(["armL", "armR"] as const).filter((k) => !c.behind[k]).flatMap((k) => [
      edgeStreak(c, S[k].sh, S[k].el, 0.14, 1, 0.044, 0.036, FT.rd, `ft-ud${k}`), edgeStreak(c, S[k].el, S[k].ha, 0, 0.86, 0.034, 0.032, FT.rd, `ft-fd${k}`),
      ...spWebLimb(c, S[k].sh, S[k].el, 0.074, 0.056, `ft-wu${k}`, FT.w, 2), ...spWebLimb(c, S[k].el, S[k].ha, 0.056, 0.044, `ft-wf${k}`, FT.w, 2),
      flare(c, S[k].el, S[k].ha, 0.84, 1.0, 0.07, 0.074, mixHex(FT.r, "#FFFFFF", 0.16), `ft-cu${k}`),
    ]),
    ...(["legL", "legR"] as const).flatMap((k) => [
      edgeStreak(c, S[k].knee, S[k].ankle, 0.06, 0.92, 0.046, 0.036, FT.rd, `ft-sd${k}`),
      flare(c, S[k].knee, S[k].ankle, -0.02, 0.14, 0.096, 0.09, "#F6F6FC", `ft-so${k}`), flare(c, S[k].knee, S[k].ankle, 0.04, 0.085, 0.095, 0.092, FT.b, `ft-sp${k}`),
      edgeStreak(c, S[k].hip, S[k].knee, 0.12, 0.96, 0.05, 0.044, FT.bd, `ft-td${k}`),
    ]),
    ...boots(c, "#F4F4FA"),
    ...(["legL", "legR"] as const).map((k) => c.detail(seg([S[k].ankle[0], S[k].ankle[1] + 0.075], [S[k].ankle[0], S[k].ankle[1] + 0.035], 0.07, 0.072), FT.r, `ft-st${k}`, 0, 0)),
  ];
};
/** Flash's home-made mask: `h` 0 it is on, 1 it is pushed up and sits on his forehead like a cap, web, lenses and all. */
const ftHead = (c: FigureCtx, x: X): React.ReactNode[] => {
  if (isSide(c)) return [];
  const h = Math.max(0, Math.min(1, x.hold ?? 0));
  const lo = lerp(-0.016, 0.345, h);
  const hi = lerp(0.522, 0.575, h);
  const q: FigureCtx = { ...c, H: (pts) => c.H(pts.map(([a, b]) => [a * (1 + 0.09 * h) + 0.012 * h, lo + 0.03 * h * a * 4 + ((b + 0.016) * (hi - lo)) / 0.538] as Pt)) };
  const mask: SpMask = { base: FT.r, dk: FT.rd, lite: "#FF9A84", web: FT.w, rim: 0.026, lens: "#F8FAFF", big: 1.2 };
  // (off his face the mask is a piece of cloth: its eyes stay open and do not blink with his)
  const lx: X = h <= 0.02 ? x : { ...x, ...(h > 0.5 ? { mood: "wide" as const, expr: undefined } : {}), L: { ...x.L, blink: 0 } };
  const cap = () => [
    ...cut(spHeadRich(q, lx, mask, FT_FACE.skin), h > 0.02 ? /^(sp-(neck|lens)|s2-(rim|lh))/ : /^(sp-lens|s2-(rim|lh))/),
    // (one hole came out bigger than the other)
    ...([-1, 1] as const).map((s) => q.detail(q.H(spLens(lx, s, s < 0 ? 1.36 : 1.06).map(([a, b]) => [a, b + (s < 0 ? 0.012 : -0.01)] as Pt)), "#F8FAFF", `ft-lens${s}`, 0.027, 1)),
  ];
  if (h <= 0.02) return [...cap(), ln(c, c.H([[-0.13, 0.02], [-0.07, -0.022], [0, -0.034], [0.07, -0.022], [0.13, 0.02]]), 0.02, "ft-hem", FT.rd)];
  const tuft = (a: number, w: number, d: number, i: number) => c.detail(c.H([[a - w, lo + 0.05], [a - w * 0.7, lo - d * 0.5], [a + w * 0.3, lo - d], [a + w * 0.5, lo - d * 0.4], [a + w, lo + 0.05]]), i % 2 ? FT_FACE.hairColor! : "#FFD968", `ft-tuft${i}`, 0.008, 1);
  return [
    ...cut(drawHeroFront(c, { ...heroFace({ ...FT_FACE, hair: "none" }, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF"), rich: true }), /^h-rim/), // (the thin rim light on the far cheek grows into a white strip when he looks over his shoulder)
    ...(h > 0.55 ? [tuft(-0.1, 0.05, 0.03, 0), tuft(-0.02, 0.055, 0.05, 1), tuft(0.07, 0.05, 0.034, 2), tuft(0.135, 0.035, 0.05, 3)] : []),
    ...cap(),
    // the rolled edge of the mask
    ln(q, q.H([[-0.176, 0.0], [-0.1, -0.02], [0, -0.028], [0.1, -0.02], [0.176, 0.0]]), 0.034, "ft-roll", FT.rd),
    ln(q, q.H([[-0.17, 0.008], [-0.1, -0.01], [0, -0.018], [0.08, -0.012]]), 0.013, "ft-rollhi", "#FF9A84"),
  ];
};
const TH = { o: "#EE8A34", l: "#FFB765", d: "#B4561C", k: "#5E240E" };
/** A field of rock: `at(u, v)` is a place on the body (u 0..1 from the lit side to the far one, v 0..1 downwards); every stone is a little off, and the cracks between them are the dark colour under it. */
const rocks = (c: FigureCtx, at: (u: number, v: number) => Pt, cols: number, rows: number, seed: number, key: string, gap = 0.1): React.ReactNode[] => {
  const h = (i: number, j: number, k: number) => { const v = Math.sin((seed + 1) * 12.9898 + i * 78.233 + j * 37.719 + k * 11.31) * 43758.5453; return v - Math.floor(v) - 0.5; };
  const node = (i: number, j: number): [number, number] => [(i + (i > 0 && i < cols ? 0.62 * h(i, j, 0) : 0)) / cols, (j + (j > 0 && j < rows ? 0.62 * h(i, j, 1) : 0)) / rows];
  const out: React.ReactNode[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const Q = [node(i, j), node(i + 1, j), node(i + 1, j + 1), node(i, j + 1)];
    const m: [number, number] = [(Q[0][0] + Q[1][0] + Q[2][0] + Q[3][0]) / 4, (Q[0][1] + Q[1][1] + Q[2][1] + Q[3][1]) / 4];
    const inn = (k: number) => Q.flatMap((a, n) => { const b = Q[(n + 1) % 4]; return [0.24, 0.76].map((t) => { const u = lerp(a[0], b[0], t), v = lerp(a[1], b[1], t); return at(lerp(u, m[0], k), lerp(v, m[1], k)); }); });
    const lit = m[0] < 0.36 ? TH.l : m[0] < 0.7 ? TH.o : TH.d;
    out.push(c.detail(inn(gap), lit === TH.l ? "#F59B45" : lit, `${i}_${j}${key}`, 0, 0));
    const P = inn(gap + 0.06);
    if (lit !== TH.d) out.push(ln(c, [P[6], P[7], P[0], P[1]], 0.011, `l${i}_${j}${key}`, lit === TH.l ? "#FFD9A0" : TH.l));
    else out.push(ln(c, [P[2], P[3], P[4], P[5]], 0.01, `l${i}_${j}${key}`, "#7E3410"));
  }
  return out;
};
const limbAt = (a: Pt, b: Pt, r0: number, r1: number) => (u: number, v: number): Pt => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let n: Pt = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
  if (n[0] > 0) n = [-n[0], -n[1]]; // (u 0 is the lit, left side)
  const w = (1 - 2 * u) * lerp(r0, r1, v);
  return [lerp(a[0], b[0], v) + n[0] * w, lerp(a[1], b[1], v) + n[1] * w];
};
/** One limb of flame: a strip round it whose edges lick outwards and back with the frame. */
const lick = (c: FigureCtx, a: Pt, b: Pt, r0: number, r1: number, f: number, seed: number, col: string, key: string, trail: Pt = [0, 0.1]): React.ReactNode => {
  const n = 9;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const N: Pt = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
  const side = (s: number) => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const k = (i % 2 ? 1.42 : 0.84) + 0.26 * Math.sin(f * 0.9 + i * 2.3 + seed * 1.7 + s);
    const r = lerp(r0, r1, t) * k;
    const e = i % 2 ? 1 : 0;
    return [lerp(a[0], b[0], t) + N[0] * r * s + trail[0] * e, lerp(a[1], b[1], t) + N[1] * r * s + trail[1] * e] as Pt;
  });
  return c.detail([...side(1), ...side(-1).reverse()], col, key, 0, 1); // (fire has no ink)
};
const SUE_FACE: HeroFace = { ...PEPPER_FACE, skin: "#F8D4BA", iris: "#3A86D8", brow: "#B07A2A", hairColor: "#F4C64E", hairLite: "#FFEBA6", hairDark: "#B8782A" };
const SPDOOM_CAST: Pick<Record<HeroWho, Def>, "black2" | "cosmic2" | "spidey2" | "peterspidey2" | "flashspidey" | "flasht" | "thing2" | "torch2" | "reed3" | "sue2"> = {
  // Reed and Sue beside them: the same suit, and no number on it.
  reed3: { ...MOUNTAIN_CAST.reed2, over: (c, x) => cut(MOUNTAIN_CAST.reed2.over!(c, x), /^r2-(disc|4)/) },
  sue2: {
    ...MOUNTAIN_CAST.reed2,
    h: 0.93,
    arms: [12, 12],
    look: { ...MOUNTAIN_CAST.reed2.look, build: 0.76, skin: SUE_FACE.skin, hair: SUE_FACE.skin },
    under: (c, x) => maneBack(c, SUE_FACE.hairColor, SUE_FACE.hairDark!, x.L.sway, x.wind, x.f),
    over: (c, x) => [ // (his suit without a man's chest and stomach drawn on it)
      ...cut(MOUNTAIN_CAST.reed2.over!(c, x), /^(r2-(disc|4)|ph-(stern|ab|ser|pec))/),
      ...(isSide(c) ? [] : [c.detail([fp(c, -0.7, 0.64), fp(c, -0.36, 0.575), fp(c, 0, 0.605), fp(c, 0.36, 0.575), fp(c, 0.7, 0.64), fp(c, 0.36, 0.55), fp(c, 0, 0.585), fp(c, -0.36, 0.55)], "#3567AE", "su-fold", 0, 1)]),
    ],
    top: (c, x) => (isSide(c) ? [] : cut(ladyFace(c, x, { ...SUE_FACE, rich: true }, "#C8485A", "#F4F4FA"), x.mood === "angry" ? /h-cheekup|h-bag/ : /h-cheekup|h-bag|h-frown/)),
  },
  // The Thing: stone all over, a heavy brow, blue trunks (no number on him).
  thing2: {
    h: 1.12,
    arms: [28, 28],
    mood: "angry",
    stance: { legR: [15, 0], legL: [-15, 0], toeR: 0.4, toeL: -0.4 },
    look: { kind: "civ", torso: TH.k, arm: TH.k, fore: TH.k, hand: TH.o, leg: "#2E62B4", shin: TH.k, foot: TH.d, skin: TH.o, hair: TH.o, hairStyle: "bald", build: 1.74, shade: "#4A1408", rich: true, handK: 1.7, ...HEAD_FIT, headScale: 0.76, headLift: -0.055 },
    over: (c) => {
      if (isSide(c)) return [];
      const S = c.S;
      return [
        ...rocks(c, (u, v) => fp(c, (2 * u - 1) * 0.98, 0.99 - 0.8 * v), 4, 5, 3, "tg-b"),
        c.detail(band(c, 0.0, 0.2), "#2E62B4", "tg-tr", 0.012), c.detail(band(c, 0.14, 0.215), "#17305E", "tg-belt", 0.01),
        ...limbLight(c, "#2E62B4", TH.k, TH.k, TH.k).slice(0, 4),
        ...(["legL", "legR"] as const).flatMap((k, i) => [edgeStreak(c, S[k].hip, S[k].knee, 0.1, 0.8, 0.05, 0.05, "#17305E", `tg-td${k}`), ...rocks(c, limbAt(along(S[k].hip, S[k].knee, 0.86), S[k].ankle, 0.152, 0.1), 3, 5, 11 + i, `tg-l${k}`)]),
        ...(["armL", "armR"] as const).flatMap((k, i) => [...rocks(c, limbAt(along(S[k].sh, S[k].el, -0.3), S[k].el, 0.17, 0.12), 3, 5, 21 + i, `tg-u${k}`), ...rocks(c, limbAt(S[k].el, S[k].ha, 0.124, 0.095), 3, 4, 31 + i, `tg-f${k}`)]),
        ...boots(c, TH.d),
      ];
    },
    top: (c, x) => {
      if (isSide(c)) return [];
      const H = c.H;
      return [
        ...cut(drawHeroFront(c, { ...heroFace({ skin: TH.o, iris: "#3A9AE8", brow: TH.k, hair: "none", hairColor: TH.o, hairLite: TH.l, jaw: 1.5, curl: false }, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF"), rich: true }), /^h-(brow|cheek)/),
        // the crown and the jaw are stones too; the brow is one heavy ledge
        ...rocks(c, (u, v) => H([[(2 * u - 1) * lerp(0.1, 0.178, Math.sqrt(v)), lerp(0.5, 0.355, v)]])[0], 4, 2, 41, "tg-h", 0.08),
        ...rocks(c, (u, v) => H([[-0.176 + 0.055 * u + 0.05 * v, 0.2 - 0.17 * v]])[0], 1, 3, 43, "tg-j"),
        ...rocks(c, (u, v) => H([[0.12 + 0.055 * u - 0.05 * v, 0.2 - 0.17 * v]])[0], 1, 3, 44, "tg-k"),
        // two ledges that meet over the nose, each with its own shadow under it (one band all the way across was a headband)
        ...([-1, 1] as const).flatMap((s) => {
          const d = x.mood === "angry" ? 0.022 : 0;
          const L = (y: number): [number, number][] => [[s * 0.168, 0.326 + y], [s * 0.128, 0.36 + y], [s * 0.062, 0.348 - 0.5 * d + y], [s * 0.012, 0.312 - d + y], [s * 0.014, 0.272 - d + y], [s * 0.062, 0.29 - 0.5 * d + y], [s * 0.12, 0.302 + y], [s * 0.162, 0.292 + y]];
          return [c.detail(H(L(-0.018)), TH.k, `tg-brk${s}`, 0, 0), c.detail(H(L(0)), s < 0 ? "#F59B45" : TH.o, `tg-br${s}`, 0.005, 0), ln(c, H([[s * 0.15, 0.332], [s * 0.118, 0.35], [s * 0.064, 0.338 - 0.5 * d]]), 0.011, `tg-brl${s}`, s < 0 ? "#FFD9A0" : TH.l)];
        }),
        ...rocks(c, (u, v) => H([[(2 * u - 1) * lerp(0.1, 0.15, v), lerp(-0.035, -0.2, v)]])[0], 3, 2, 47, "tg-nk", 0.07),
      ];
    },
  },
  // The Human Torch: a man of fire. The fire goes all the way round him and streams the way he does not fly (`wind`).
  torch2: {
    h: 0.97,
    arms: [20, 20],
    mood: "smirk",
    stance: { legR: [8, 0], legL: [-8, 0] },
    look: { kind: "civ", torso: "#FFC23A", arm: "#FFC23A", fore: "#FFD65A", hand: "#FFE88A", leg: "#FFB22E", shin: "#FFA024", foot: "#FF8A1A", skin: "#FFD65A", hair: "#FFD65A", hairStyle: "bald", build: 0.94, shade: "#E04A10", rich: true, ...HEAD_FIT },
    under: (c, x) => {
      const S = c.S;
      const w = Math.max(0, x.wind);
      const top = S.sp(0, 1.5);
      const L: [Pt, Pt, number, number][] = [[along(S.legL.hip, S.legR.hip, 0.5), along(S.legL.knee, S.legR.knee, 0.5), 0.2, 0.17], [top, S.sp(0, -0.12), 0.24, 0.27], [S.armL.sh, S.armL.ha, 0.12, 0.12], [S.armR.sh, S.armR.ha, 0.12, 0.12], [S.legL.hip, S.legL.ankle, 0.14, 0.13], [S.legR.hip, S.legR.ankle, 0.14, 0.13]];
      return [["#F0440E", 1.55, 0.2], ["#FF7A18", 1.2, 0.12], ["#FFB02A", 0.9, 0.06]].flatMap(([col, k, up], j) => L.map(([a, b, r0, r1], i) => lick(c, a, b, r0 * (k as number), r1 * (k as number), x.f, i * 3 + j, col as string, `to-${j}${i}`, [0, (up as number) * (1 + 1.6 * w)])));
    },
    over: (c, x) => {
      const S = c.S;
      return [
        ...limbLight(c, "#FFE27A", "#FFE27A", "#FFF2B0", "#FFF2B0"),
        c.detail([fp(c, 0.36, 0.95), fp(c, 0.95, 0.85), fp(c, 0.95, 0.3), fp(c, 0.4, 0.1), fp(c, 0.3, 0.5)], "#FF8A1A", "to-sh", 0, 1),
        c.detail([fp(c, -0.8, 0.86), fp(c, -0.3, 0.9), fp(c, -0.26, 0.6), fp(c, -0.7, 0.55)], "#FFF6C8", "to-hot", 0, 2),
        ...(["legL", "legR"] as const).map((k, i) => lick(c, along(S[k].hip, S[k].knee, 0.4), S[k].ankle, 0.05, 0.03, x.f, 40 + i, "#FFF0A8", `to-lg${k}`, [0, 0.05])),
      ];
    },
    top: (c, x) => {
      if (isSide(c)) return [];
      const H = c.H;
      const fl = (r: number, col: string, key: string, sd: number) => c.detail(H(Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (-0.12 + (1.24 * i) / 14); const k = r * (i % 2 ? 1.5 + 0.3 * Math.sin(x.f * 0.8 + i * 2 + sd) : 1); return [Math.cos(a) * 0.2 * k, 0.3 + Math.sin(a) * 0.24 * k] as Pt; })), col, key, 0, 1);
      return [
        fl(1.3, "#F0440E", "to-h0", 0), fl(1.12, "#FF7A18", "to-h1", 2), fl(0.98, "#FFB02A", "to-h2", 4),
        ...cut(drawHeroFront(c, { ...heroFace({ skin: "#FFD24E", iris: "#FFFFFF", sclera: "#FFFFFF", brow: "#D8420E", hair: "none", hairColor: "#FFD24E", hairLite: "#FFF2B0", jaw: 0.5, curl: false }, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF"), rich: true }), /^h-cord/),
      ];
    },
  },
  spidey2: {
    h: 0.98,
    arms: [12, 12],
    stance: { legR: [8, 1], legL: [-8, -1], toeR: 0.45, toeL: -0.45 },
    look: { kind: "civ", torso: SP_BLUE, arm: SP_RED, fore: SP_RED, hand: SP_RED, leg: SP_BLUE, shin: SP_RED, foot: SP_RED, skin: SP_RED, hair: SP_RED, hairStyle: "bald", build: 1.0, shade: "#1E0830", rich: true, ...HEAD_FIT },
    gc: "#F8FAFF",
    over: spRich,
    top: (c, x) => (isSide(c) ? spHeadSide(c, x, SP2_MASK, SP_RED) : spHeadRich(c, x)),
  },
  black2: {
    h: 0.99,
    arms: [12, 12],
    stance: { legR: [8, 1], legL: [-8, -1], toeR: 0.45, toeL: -0.45 },
    look: { kind: "civ", torso: BK2.base, arm: BK2.base, fore: BK2.base, hand: BK2.base, leg: BK2.base, shin: BK2.base, foot: BK2.base, skin: BK2.base, hair: BK2.base, hairStyle: "bald", build: 1.06, shade: "#07070F", rich: true, ...HEAD_FIT },
    gc: "#F8FAFF",
    under: (c, x) => {
      const k = Math.max(0, Math.min(1.4, x.wind));
      if (k < 0.03) return [];
      const sp = c.S.sp;
      const roots: [Pt, number, number, number][] = [[sp(-0.26, 0.9), 152, 0.75, 1], [sp(0.26, 0.9), 28, 0.8, 2], [sp(-0.2, 0.55), 188, 0.62, 3], [sp(0.2, 0.55), -8, 0.66, 4], [sp(-0.14, 1.0), 112, 0.7, 5], [sp(0.14, 1.0), 66, 0.72, 6], [sp(-0.17, 0.12), 215, 0.55, 7], [sp(0.17, 0.12), -35, 0.58, 8]];
      return roots.flatMap(([p, deg, len, sd]) => {
        const w = 0.06 * Math.min(1, k * 2), T = tendril(p, deg, len * k, w, x.f, sd);
        return [ // (its ink is a wider one under it, not an outline: an outline cut its point off square)
          c.detail(tendril(p, deg, len * k * 1.05, w + 0.02, x.f, sd), "#05050C", `b2-ti${sd}`),
          c.detail(T, BK2.base, `b2-t${sd}`),
          c.detail(brush(T.slice(1, 8), (t) => 0.003 + 0.012 * Math.sin(Math.PI * t)), BK2.lit, `b2-tl${sd}`),
          c.detail(brush(T.slice(2, 6), (t) => 0.001 + 0.006 * Math.sin(Math.PI * t)), BK2.hot, `b2-th${sd}`),
        ];
      }).concat(isSide(c) ? [] : ([["armL", "sh", "el", 0.06], ["armL", "el", "ha", 0.046], ["armR", "sh", "el", 0.06], ["armR", "el", "ha", 0.046], ["legL", "hip", "knee", 0.085], ["legL", "knee", "ankle", 0.055], ["legR", "hip", "knee", 0.085], ["legR", "knee", "ankle", 0.055]] as const).flatMap(([l, a, b, r], i) => {
        const J = c.S[l] as unknown as Record<string, Pt>, A = J[a], B = J[b];
        return ([[0.55, -1], [0.3, 1]] as const).flatMap(([t, s], j) => { // short licks of it, that come out of him and go back
          const sd = i * 2 + j, g = 0.5 + 0.5 * Math.sin(x.f * 0.19 + sd * 2.1), root = onLimb(A, B, t, s * r * 0.6), L = (0.16 + 0.24 * g) * Math.min(1, k);
          const deg = (Math.atan2(B[1] - A[1], B[0] - A[0]) * 180) / Math.PI + s * 152; // (they trail back up the limb, like cloth in a wind)
          return [c.detail(tendril(root, deg, L * 1.06, 0.044, x.f, sd + 20), "#05050C", `b2-wi${sd}`), c.detail(tendril(root, deg, L, 0.028, x.f, sd + 20), BK2.base, `b2-w${sd}`)];
        });
      }));
    },
    over: blackRich,
    top: (c, x) => (isSide(c) ? spHeadSide(c, x, BK2_MASK, BK2.base) : blackHead(c, x)),
  },
  cosmic2: {
    h: 1.0,
    arms: [12, 12],
    stance: { legR: [8, 1], legL: [-8, -1], toeR: 0.45, toeL: -0.45 },
    look: { kind: "civ", torso: CS2.sky, arm: CS2.white, fore: CS2.white, hand: CS2.white, leg: CS2.sky, shin: CS2.white, foot: CS2.white, skin: CS2.white, hair: CS2.white, hairStyle: "bald", build: 1.05, shade: "#1C1E5C", rich: true, ...HEAD_FIT },
    gc: "#9FE0FF",
    over: cosmicRich,
    top: (c, x) => (isSide(c) ? spHeadSide(c, x, CS2_MASK, CS2.white) : cosmicHead(c, x)),
  },
  peterspidey2: {
    h: 0.98,
    arms: [12, 12],
    stance: { legR: [8, 1], legL: [-8, -1], toeR: 0.45, toeL: -0.45 },
    look: { kind: "civ", torso: SP_BLUE, arm: SP_RED, fore: SP_RED, hand: SP_RED, leg: SP_BLUE, shin: SP_RED, foot: SP_RED, skin: PETER_FACE.skin, hair: PETER_FACE.skin, hairStyle: "bald", build: 1.0, shade: "#1E0830", rich: true, ...HEAD_FIT },
    over: (c) => (isSide(c) ? [] : [...spRich(c), c.detail([c.S.sp(-0.11, 0.985), c.S.sp(0.11, 0.985), c.S.sp(0.092, 1.075), c.S.sp(-0.092, 1.075)], SP_RED, "s2-collar", 0.011, 1), c.detail([c.S.sp(0.02, 0.99), c.S.sp(0.106, 0.99), c.S.sp(0.09, 1.07), c.S.sp(0.03, 1.07)], "#8C1226", "s2-collarsh", 0, 1)]),
    top: (c, x) => drawHeroFront(c, { ...heroFace(PETER_FACE, { ...x, glow: 0 }, "#A8DCFF", "#FFFFFF"), rich: true }),
  },
  flashspidey: {
    h: 1.02,
    arms: [14, 14],
    stance: { legR: [9, 1], legL: [-9, -1], toeR: 0.45, toeL: -0.45 },
    look: { kind: "civ", torso: FT.b, arm: FT.r, fore: FT.r, hand: FT_FACE.skin, leg: FT.b, shin: FT.r, foot: "#F4F4FA", skin: FT_FACE.skin, hair: FT_FACE.skin, hairStyle: "bald", build: 1.17, shade: "#2A0A34", rich: true, handK: 1.06, ...HEAD_FIT },
    over: ftSuit,
    top: ftHead,
  },
  flasht: (() => {
    const JK = "#B4242E";
    const d = folk(FT_FACE, {
      top: "#F4ECD8", legs: "#3E5694", shoes: "#F4F4FA", h: 1.05, build: 1.17, headScale: 0.84,
      hair: (c) => [
        c.shape(c.H([[-0.166, 0.235], [-0.186, 0.33], [-0.192, 0.42], [-0.214, 0.462], [-0.182, 0.5], [-0.186, 0.548], [-0.13, 0.545], [-0.09, 0.592], [-0.03, 0.572], [0.03, 0.598], [0.075, 0.566], [0.13, 0.566], [0.162, 0.52], [0.188, 0.46], [0.19, 0.36], [0.17, 0.235], [0.16, 0.31], [0.146, 0.372], [0.1, 0.402], [0.05, 0.388], [0.0, 0.42], [-0.05, 0.392], [-0.1, 0.41], [-0.146, 0.368], [-0.16, 0.31]]), FT_FACE.hairColor!, "fl-h", { smoothing: 1 }),
        c.detail(c.H([[0.075, 0.562], [0.128, 0.562], [0.158, 0.518], [0.185, 0.458], [0.187, 0.36], [0.168, 0.25], [0.158, 0.31], [0.146, 0.37], [0.1, 0.4], [0.112, 0.46], [0.088, 0.51]]), FT_FACE.hairDark!, "fl-hs", 0, 1),
        c.detail(c.H([[-0.172, 0.27], [-0.187, 0.36], [-0.178, 0.45], [-0.15, 0.43], [-0.15, 0.37], [-0.162, 0.32]]), "#D79C2C", "fl-hf", 0, 1),
        ...([[[-0.13, 0.42], [-0.15, 0.48], [-0.17, 0.532]], [[-0.07, 0.41], [-0.075, 0.5], [-0.088, 0.575]], [[0.0, 0.43], [0.01, 0.51], [0.026, 0.58]]] as Pt[][]).map((q, i) => c.detail(brush(c.H(q), (t) => 0.003 + 0.012 * Math.sin(Math.PI * t)), FT_FACE.hairLite!, `fl-hl${i}`)),
        ln(c, c.H([[0.06, 0.41], [0.08, 0.48], [0.115, 0.54]]), 0.009, "fl-hd", "#8A5A12"),
      ],
      wear: (c) => [
        c.detail([c.S.sp(-0.11, 1.02), c.S.sp(0.11, 1.02), c.S.sp(0.11, 0.06), c.S.sp(-0.11, 0.06)], "#FFFFFF", "fl-tee", 0, 0),
        c.detail([c.S.sp(0.03, 1.02), c.S.sp(0.11, 1.02), c.S.sp(0.11, 0.06), c.S.sp(0.05, 0.06)], "#C9CCE0", "fl-teesh", 0, 0),
        ...openFront(c, JK, "fl", -0.1, 0.1),
        // a team jacket: a striped hem and collar, press studs
        ...[-1, 1].flatMap((s) => [
          c.detail([c.S.sp(s * 0.115, -0.03), c.S.sp(s * 0.243, -0.015), c.S.sp(s * 0.238, -0.1), c.S.sp(s * 0.13, -0.115)], "#F4ECD8", `fl-hem${s}`, 0.01, 0),
          ln(c, [c.S.sp(s * 0.12, -0.072), c.S.sp(s * 0.24, -0.056)], 0.018, `fl-hems${s}`, JK),
          c.detail([c.S.sp(s * 0.07, 1.06), c.S.sp(s * 0.15, 1.0), c.S.sp(s * 0.12, 0.88), c.S.sp(s * 0.075, 0.94)], "#F4ECD8", `fl-col${s}`, 0.01, 0),
          ln(c, [c.S.sp(s * 0.11, 1.02), c.S.sp(s * 0.1, 0.91)], 0.014, `fl-cols${s}`, JK),
        ]),
        ...[0.7, 0.5, 0.3, 0.12].map((t, i) => { const p = c.S.sp(-0.132, t); return c.detail(ellipse(p[0], p[1], 0.014, 0.014, 10), "#F4ECD8", `fl-st${i}`, 0.005); }),
      ],
    });
    return d;
  })(),
};

// ---- "Which Spider-Man Could Beat Doctor Doom?": the three who are only in it for a feat. Our own designs.
/** A herald with a head and shoulders of fire (`hold` 1: it has gone out, and he smokes). */
const FL2 = { suit: "#F5A21E", deep: "#D9541A", belt: "#7A2A0E", lite: "#FFE27A", skin: "#F2B98A", shade: "#8A2A0A" };
/** The Silver Surfer, as bright as he is (0) or with the light gone out of him (1). */
const surferDef = (d: number): Def => {
  const m = (col: string) => mixHex(col, "#5E6478", 0.78 * d);
  const base = m("#C4CEE6"), lite = mixHex(m("#F6F9FF"), base, 0.7 * d), mid = m("#8E9CC8"), shade = m("#39457E"), rim = mixHex(m("#9FD0FF"), base, 0.8 * d);
  return {
    h: 1.03,
    arms: [12, 12],
    mood: "neutral",
    stance: { legR: [8, 1], legL: [-8, -1], toeR: 0.45, toeL: -0.45 },
    look: { kind: "civ", torso: base, arm: base, fore: base, hand: base, leg: base, shin: base, foot: base, skin: base, hair: base, hairStyle: "bald", build: 1.02, shade, rich: true, ...HEAD_FIT },
    gc: "#DCE8FF",
    over: (c) => {
      if (isSide(c)) return [];
      const S = c.S;
      return [
        torsoShade(c, base, shade), ...limbLight(c, lite, lite, lite, lite), ...flat(physique(c, base, shade)), ...depthPass(c, base, base, base, base, base, shade), ...boots(c, base, undefined, undefined, mid),
        // chrome: a hard white streak on what faces the light, the sky's blue down the far side
        c.detail(brush([fp(c, -0.9, 0.9), fp(c, -0.62, 0.955), fp(c, -0.34, 0.95)], (t) => 0.004 + 0.017 * Math.sin(Math.PI * t)), lite, "sv-hot"),
        c.detail(brush([fp(c, -0.88, 0.74), fp(c, -0.82, 0.56), fp(c, -0.74, 0.36)], (t) => 0.003 + 0.014 * Math.sin(Math.PI * t)), lite, "sv-hot2"),
        c.detail(brush([fp(c, -0.66, 0.8), fp(c, -0.42, 0.84), fp(c, -0.2, 0.82)], (t) => 0.003 + 0.012 * Math.sin(Math.PI * t)), lite, "sv-pec"),
        ln(c, [fp(c, 0.95, 0.86), fp(c, 0.96, 0.66), fp(c, 0.93, 0.46), fp(c, 0.93, 0.18)], 0.013, "sv-rim", rim),
        ...(["legL", "legR"] as const).flatMap((k) => [streak(c, S[k].hip, S[k].knee, 0.3, 0.72, 0.074, 0.013, lite, `sv-th${k}`), edgeStreak(c, S[k].hip, S[k].knee, 0.16, 0.9, 0.086, 0.011, rim, `sv-tr${k}`), edgeStreak(c, S[k].knee, S[k].ankle, 0.16, 0.9, 0.052, 0.01, rim, `sv-sr${k}`)]),
        ...(["armL", "armR"] as const).filter((k) => !c.behind[k]).flatMap((k) => [streak(c, S[k].sh, S[k].el, 0.2, 0.68, 0.052, 0.011, lite, `sv-uh${k}`), edgeStreak(c, S[k].sh, S[k].el, 0.14, 0.88, 0.066, 0.01, rim, `sv-ur${k}`), edgeStreak(c, S[k].el, S[k].ha, 0.1, 0.86, 0.046, 0.009, rim, `sv-fr${k}`)]),
      ];
    },
    top: (c, x) => {
      if (isSide(c)) return [];
      const H = c.H;
      return [
        ...cut(drawHeroFront(c, { ...heroFace({ skin: base, iris: lite, sclera: lite, brow: mid, hair: "none", hairColor: base, hairLite: lite, jaw: 0.7, curl: false }, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF"), rich: true }), /^h-cord/),
        c.detail(H([[-0.15, 0.4], [-0.125, 0.47], [-0.07, 0.52], [-0.02, 0.535], [-0.08, 0.475], [-0.118, 0.4]]), lite, "sv-skull", 0, 2),
        ...rimPast(c, rim, "sv-hrim"),
      ];
    },
  };
};
/** Galactus, as much of him as a picture holds: a helmet with two tall blades, eyes of light. `air`: how much of the sky is between us and him. */
const galDef = (air: number): Def => {
  const m = (col: string) => mixHex(col, "#A9CBF2", air);
  const P = m("#6A35B5"), PL = m("#9A6CF0"), PD = m("#3A1C78"), PDD = m("#22104E"), BL = m("#3E6CD8"), RIM = m("#D9C8FF"), SK = m("#B9A6DE"), EYE = mixHex("#F2FBFF", "#A9CBF2", air * 0.5);
  return {
    h: 1.2,
    arms: [16, 16],
    mood: "angry",
    stance: { legR: [9, 0], legL: [-9, 0] },
    look: { kind: "civ", torso: BL, arm: P, fore: BL, hand: P, leg: P, shin: BL, foot: P, skin: SK, hair: P, hairStyle: "bald", build: 1.5, shade: PDD, rich: true, ...HEAD_FIT, headScale: 0.98 },
    gc: "#D9C8FF",
    over: (c) => {
      if (isSide(c)) return [];
      return [
        torsoShade(c, BL, PDD), ...limbLight(c, PL, PL, PL, PL), ...boots(c, P, PL, undefined, PDD),
        // the collar: two slabs over the shoulders that meet in a point on the chest
        ...[-1, 1].flatMap((s) => [
          c.detail([fp(c, s * 1.12, 1.02), fp(c, s * 0.12, 1.05), fp(c, 0, 0.62), fp(c, s * 0.5, 0.74), fp(c, s * 1.08, 0.8)], s < 0 ? PL : P, `ga-col${s}`, 0.013, 1),
          c.detail([fp(c, s * 1.06, 0.84), fp(c, s * 0.5, 0.775), fp(c, 0, 0.655), fp(c, 0, 0.62), fp(c, s * 0.5, 0.74), fp(c, s * 1.08, 0.8)], s < 0 ? P : PD, `ga-colsh${s}`, 0, 1),
        ]),
        c.detail([fp(c, 0.5, 1.03), fp(c, 1.12, 1.02), fp(c, 1.08, 0.8), fp(c, 0.74, 0.76), fp(c, 0.8, 0.9)], PD, "ga-colfar", 0, 1),
        ln(c, [fp(c, -1.06, 0.99), fp(c, -0.6, 1.02), fp(c, -0.16, 1.03)], 0.012, "ga-colhi", RIM),
        ...[0.5, 0.36, 0.22].map((t, i) => c.detail([fp(c, -0.7, t), fp(c, 0.7, t), fp(c, 0.66, t - 0.08), fp(c, 0, t - 0.11), fp(c, -0.66, t - 0.08)], i % 2 ? P : PD, `ga-b${i}`, 0.01, 1)),
      ];
    },
    top: (c, x) => {
      if (isSide(c)) return [];
      const H = c.H;
      const out: React.ReactNode[] = [];
      for (const s of [-1, 1]) {
        const lit = s < 0;
        // the blades: one tall, one shorter outside it, out of a round boss at the temple
        out.push(c.shape(H([[s * 0.2, 0.36], [s * 0.275, 0.39], [s * 0.335, 0.62], [s * 0.372, 0.97], [s * 0.3, 1.0], [s * 0.262, 0.72], [s * 0.222, 0.52]]), lit ? PL : P, `ga-bl${s}`));
        out.push(c.detail(H([[s * 0.262, 0.72], [s * 0.3, 1.0], [s * 0.336, 0.985], [s * 0.3, 0.7], [s * 0.262, 0.5]]), lit ? P : PD, `ga-blsh${s}`, 0, 1));
        out.push(c.shape(H([[s * 0.25, 0.45], [s * 0.4, 0.49], [s * 0.462, 0.74], [s * 0.414, 0.76], [s * 0.372, 0.57], [s * 0.268, 0.53]]), lit ? P : PD, `ga-b2${s}`));
        out.push(ln(c, H([[s * 0.215, 0.4], [s * 0.245, 0.6], [s * 0.29, 0.94]]), 0.008, `ga-blhi${s}`, RIM));
      }
      out.push(...cut(drawHeroFront(c, { ...heroFace({ skin: SK, iris: EYE, sclera: EYE, brow: PDD, hair: "none", hairColor: P, hairLite: PL, jaw: 0.95, curl: false }, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF"), rich: true }), /^h-cord/));
      out.push(
        c.shape(H([[-0.205, 0.33], [-0.218, 0.43], [-0.178, 0.535], [-0.09, 0.595], [0, 0.615], [0.09, 0.595], [0.178, 0.535], [0.218, 0.43], [0.205, 0.33], [0.13, 0.362], [0.05, 0.348], [0, 0.3], [-0.05, 0.348], [-0.13, 0.362]]), P, "ga-helm", { smoothing: 1 }),
        c.detail(H([[0.05, 0.605], [0.12, 0.578], [0.192, 0.505], [0.214, 0.42], [0.2, 0.335], [0.13, 0.364], [0.135, 0.46]]), PD, "ga-helmsh", 0, 1),
        c.detail(H([[0.132, 0.565], [0.192, 0.5], [0.214, 0.42], [0.2, 0.335], [0.17, 0.35], [0.184, 0.44]]), PDD, "ga-helmdp", 0, 1),
        c.detail(H([[-0.172, 0.46], [-0.132, 0.54], [-0.05, 0.586], [-0.072, 0.552], [-0.122, 0.495], [-0.142, 0.42]]), PL, "ga-helmhi", 0, 2),
        c.detail(H([[0, 0.3], [0.05, 0.36], [0.036, 0.5], [0, 0.612], [-0.036, 0.5], [-0.05, 0.36]]), BL, "ga-crest", 0.01, 1),
        c.detail(H([[0, 0.3], [0.05, 0.36], [0.036, 0.5], [0, 0.612], [0.012, 0.48], [0.016, 0.37]]), PD, "ga-crestsh", 0, 1),
      );
      for (const s of [-1, 1]) {
        out.push(c.detail(H([[s * 0.205, 0.34], [s * 0.217, 0.2], [s * 0.19, 0.08], [s * 0.132, 0.0], [s * 0.122, 0.1], [s * 0.152, 0.2], [s * 0.152, 0.33]]), s < 0 ? P : PD, `ga-chk${s}`, 0.011, 1));
        const b0 = H([[s * 0.21, 0.4]])[0];
        out.push(c.detail(ellipse(b0[0], b0[1], 0.05, 0.05, 14), s < 0 ? PL : P, `ga-boss${s}`, 0.011));
      }
      out.push(...rimPast(c, RIM, "ga-hrim"));
      return out;
    },
  };
};
const VERSUS_CAST: Pick<Record<HeroWho, Def>, "firelord" | "surfer" | "surfer1" | "surfer2" | "surfer3" | "galactus" | "galactusfar"> = {
  surfer: surferDef(0),
  surfer1: surferDef(0.34),
  surfer2: surferDef(0.67),
  surfer3: surferDef(1),
  galactus: galDef(0),
  galactusfar: galDef(0.42),
  firelord: {
    h: 1.02,
    arms: [18, 18],
    mood: "angry",
    stance: { legR: [9, 0], legL: [-9, 0] },
    look: { kind: "civ", torso: FL2.suit, arm: FL2.suit, fore: FL2.deep, hand: FL2.deep, leg: FL2.suit, shin: FL2.deep, foot: FL2.deep, skin: FL2.skin, hair: FL2.skin, hairStyle: "bald", build: 1.06, shade: FL2.shade, rich: true, ...HEAD_FIT },
    gc: "#FFE9A0",
    under: (c, x) => {
      const g = 1 - (x.hold ?? 0);
      if (g <= 0.02) return [];
      const S = c.S;
      const w = Math.max(0, x.wind);
      const L: [Pt, Pt, number, number][] = [[S.sp(0, 1.42), S.sp(0, 0.9), 0.2, 0.3], [S.armL.sh, along(S.armL.sh, S.armL.el, 0.7), 0.13, 0.09], [S.armR.sh, along(S.armR.sh, S.armR.el, 0.7), 0.13, 0.09]];
      return [["#F0440E", 1.5, 0.2], ["#FF7A18", 1.16, 0.12], ["#FFB02A", 0.88, 0.06]].flatMap(([col, k, up], j) => L.map(([a, b, r0, r1], i) => lick(c, a, b, r0 * (k as number) * g, r1 * (k as number) * g, x.f, i * 3 + j, col as string, `fl2-${j}${i}`, [0, (up as number) * (1 + 1.6 * w) * g])));
    },
    over: (c) => {
      if (isSide(c)) return [];
      const S = c.S;
      return [
        torsoShade(c, FL2.suit, FL2.shade), ...limbLight(c, FL2.lite, "#FF9A4A", FL2.lite, "#FF9A4A"), ...flat(physique(c, FL2.suit, FL2.shade)), ...depthPass(c, FL2.suit, FL2.suit, FL2.deep, FL2.suit, FL2.deep, "#5A1408"), ...boots(c, FL2.deep, FL2.lite, undefined, "#9A3410"),
        // a yoke that comes to a point, a belt, cuffs
        c.detail([fp(c, -1.05, 1.0), fp(c, 1.05, 1.0), fp(c, 1.0, 0.8), fp(c, 0.42, 0.7), fp(c, 0, 0.56), fp(c, -0.42, 0.7), fp(c, -1.0, 0.8)], FL2.deep, "fl2-yoke", 0.012, 1),
        c.detail([fp(c, 0.4, 1.0), fp(c, 1.05, 1.0), fp(c, 1.0, 0.8), fp(c, 0.42, 0.7), fp(c, 0.5, 0.86)], "#9A3410", "fl2-yokesh", 0, 1),
        ln(c, [fp(c, -0.98, 0.97), fp(c, -0.55, 0.99), fp(c, -0.14, 0.99)], 0.011, "fl2-yokehi", FL2.lite),
        c.detail([fp(c, -1.0, 0.16), fp(c, 1.0, 0.16), fp(c, 1.0, 0.07), fp(c, -1.0, 0.07)], FL2.belt, "fl2-belt", 0.011, 1),
        c.detail(ellipse(fp(c, 0, 0.115)[0], fp(c, 0, 0.115)[1], 0.04, 0.034, 12), FL2.lite, "fl2-buckle", 0.009, 1),
        ...(["armL", "armR"] as const).filter((k) => !c.behind[k]).map((k) => flare(c, S[k].el, S[k].ha, 0.0, 0.14, 0.082, 0.074, FL2.lite, `fl2-cuff${k}`)),
      ];
    },
    top: (c, x) => {
      if (isSide(c)) return [];
      const g = 1 - (x.hold ?? 0);
      const H = c.H;
      const fl = (r: number, col: string, key: string, sd: number) => c.detail(H(Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (-0.12 + (1.24 * i) / 14); const k = r * (i % 2 ? 1.5 + 0.3 * Math.sin(x.f * 0.8 + i * 2 + sd) : 1); return [Math.cos(a) * 0.2 * k, 0.3 + Math.sin(a) * 0.24 * k] as Pt; })), col, key, 0, 1);
      return [
        ...(g > 0.02 ? [fl(1.36 * (0.55 + 0.45 * g), "#F0440E", "fl2-h0", 0), fl(1.16 * (0.55 + 0.45 * g), "#FF7A18", "fl2-h1", 2), fl(1.0 * (0.55 + 0.45 * g), "#FFB02A", "fl2-h2", 4)] : []),
        ...cut(drawHeroFront(c, { ...heroFace({ skin: FL2.skin, iris: g > 0.5 ? "#FFE27A" : "#8A5A2A", sclera: g > 0.5 ? "#FFF6C8" : "#FFFFFF", brow: "#7A2A0E", hair: "spike", hairColor: g > 0.5 ? "#FF8A1A" : "#5A3024", hairLite: g > 0.5 ? "#FFE27A" : "#8A5A44", hairDark: g > 0.5 ? "#D9541A" : "#2E1810", jaw: 0.85, curl: false }, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF"), rich: true }), /^h-cord/),
      ];
    },
  },
};

const DEFS: Record<HeroWho, Def> = {
  ...DOOM_CAST,
  ...SPDOOM_CAST,
  ...VERSUS_CAST,
  ...NEW_CAST,
  ...MOUNTAIN_CAST,
  ...IRON_CAST,
  ...IRON_FOLK,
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
  // Thor: the biggest man in the cast. Short blond hair and a trimmed beard, plate armour with scale sleeves,
  // silver cape discs, gold bracers, a long red cape, Stormbreaker.
  thor: {
    h: 1.09,
    arms: [20, 20],
    stance: { legR: [11, 2], legL: [-11, -2] },
    look: { kind: "civ", torso: "#2C3558", arm: "#6A76A0", fore: "#C89A3A", hand: "#E2AC84", leg: "#232842", shin: "#4A3826", foot: "#3A2C1C", skin: "#E2AC84", hair: "#E2AC84", hairStyle: "bald", build: 1.2 },
    gc: "#FFD84A",
    under: (c, x) => {
      const sp = c.S.sp;
      const sw = x.L.sway * 0.05;
      // a long cape that reaches the ankles and flares
      return [
        c.shape([sp(-0.36, 0.99), sp(0.36, 0.99), [0.66 + sw, 0.9], [0.86 + sw * 1.6, 0.1], [0.5 + sw, 0.0], [0.2 + sw, 0.09], [-0.1 + sw, 0.0], [-0.5 + sw, 0.07], [-0.84 + sw * 1.6, 0.0], [-0.66 + sw, 0.9]], "#C0202C", "cape", { smoothing: 2 }),
        c.detail([sp(0.2, 0.9), [0.64 + sw, 0.9], [0.84 + sw * 1.6, 0.12], [0.5 + sw, 0.03], [0.5, 0.6]], "#7E1226", "capesh", 0, 2),
        c.stroke([[-0.5 + sw, 0.9], [-0.6 + sw, 0.2]], 0.014, "capef1", "#7E1226"),
        c.stroke([[-0.3 + sw, 0.6], [-0.28 + sw, 0.14]], 0.014, "capef2", "#7E1226"),
      ];
    },
    over: (c) => {
      const sp = c.S.sp;
      const out: React.ReactNode[] = [
        torsoShade(c, "#2C3558"),
        // chest plate: two lit slabs with a seam, banded stomach plates
        c.detail([sp(-0.25, 0.9), sp(-0.02, 0.93), sp(-0.02, 0.6), sp(-0.2, 0.62)], "#46528A", "plL", 0.012, 1),
        c.detail([sp(0.25, 0.9), sp(0.02, 0.93), sp(0.02, 0.6), sp(0.2, 0.62)], "#343E6C", "plR", 0.012, 1),
        ...[0.52, 0.4, 0.28].map((t, i) => c.detail([sp(-0.17 + i * 0.008, t), sp(0.17 - i * 0.008, t), sp(0.16 - i * 0.008, t - 0.09), sp(0, t - 0.12), sp(-0.16 + i * 0.008, t - 0.09)], i % 2 ? "#343E6C" : "#3E4A7E", `band${i}`, 0.01, 1)),
        ...[[-0.12, 0.76], [0.12, 0.76]].map(([dx, t], i) => {
          const p = sp(dx, t);
          return c.detail(ellipse(p[0], p[1], 0.045, 0.045, 12), "#C9D0E0", `disc${i}`, 0.012);
        }),
        c.detail([sp(-0.11, 1.05), sp(0.11, 1.05), sp(0.15, 0.94), sp(0, 0.89), sp(-0.15, 0.94)], "#1E2440", "collar", 0.012, 1),
        ...belt(c, "#4A3826", "#F2C24A"),
        // tasset straps under the belt
        ...[-0.13, -0.045, 0.045, 0.13].map((dx, i) => c.detail([sp(dx - 0.038, 0.06), sp(dx + 0.038, 0.06), sp(dx + 0.036, -0.13), sp(dx, -0.17), sp(dx - 0.036, -0.13)], i % 2 ? "#3A2C1C" : "#4A3826", `tas${i}`, 0.01)),
        ...boots(c, "#4A3826", "#C89A3A"),
        ...(["legL", "legR"] as const).map((k) => c.detail(ellipse(c.S[k].knee[0], c.S[k].knee[1], 0.075, 0.085, 10), "#3E4A7E", `kn${k}`, 0.012)),
      ];
      for (const k of ["armL", "armR"] as const) {
        const A = c.S[k];
        const at = (t: number): Pt => [A.sh[0] + (A.el[0] - A.sh[0]) * t, A.sh[1] + (A.el[1] - A.sh[1]) * t];
        // scale-mail rings down the upper arm, a gold bracer with a dark band
        for (const t of [0.42, 0.62, 0.82]) out.push(c.stroke(seg(at(t), at(t + 0.01), 0.1).filter((_, i) => i === 0 || i === 3), 0.012, `ring${k}${t}`, "#3A4468"));
        const b0: Pt = [A.el[0] + (A.ha[0] - A.el[0]) * 0.5, A.el[1] + (A.ha[1] - A.el[1]) * 0.5];
        const b1: Pt = [A.el[0] + (A.ha[0] - A.el[0]) * 0.58, A.el[1] + (A.ha[1] - A.el[1]) * 0.58];
        out.push(c.detail(seg(b0, b1, 0.078), "#7A5A1E", `brb${k}`, 0, 0));
      }
      return out;
    },
    top: (c, x) => {
      const out: React.ReactNode[] = [];
      // layered shoulder plates with the silver cape discs
      for (const k of ["armL", "armR"] as const) {
        const A = c.S[k];
        const s = k === "armR" ? 1 : -1;
        out.push(c.shape(ellipse(A.sh[0] + s * 0.02, A.sh[1] + 0.03, 0.17, 0.13, 14), "#46528A", `pd${k}`));
        out.push(c.detail(ellipse(A.sh[0] + s * 0.05, A.sh[1] - 0.03, 0.13, 0.075, 12), "#2C3558", `pd2${k}`, 0.01));
        out.push(c.detail(ellipse(A.sh[0] - s * 0.07, A.sh[1] + 0.05, 0.062, 0.062, 12), "#D8DEEC", `cd${k}`, 0.012));
      }
      out.push(...man(c, x, { skin: "#E2AC84", iris: x.glow > 0.75 ? "#FFF6C0" : "#4A9AE8", sclera: x.glow > 0.75 ? "#FFE27A" : undefined, brow: "#8A6A30", hair: "crop", hairColor: "#C8A050", beard: "short", beardColor: "#A8843E", jaw: 0.8, scar: true }));
      if (x.item) out.push(...axe(c, c.S.armR.ha, c.S.armR.tip, x.glow, Math.round(x.L.pulse * 5)));
      return out;
    },
    side: {
      under: (c, x) => {
        // the cape hangs to the ankles, and streams out behind him when he moves
        const [hx, hy] = c.S.hip;
        const w = Math.max(0, x.wind);
        const sw = x.L.sway * 0.05;
        const a = tp(c, 0.55, 1.0);
        const b0 = tp(c, -0.05, 0.97);
        const tA: Pt = [hx - 0.46 - 1.0 * w + sw, lerp(hy - 1.12, hy + 0.62, w)];
        const tB: Pt = [hx - 0.1 - 0.72 * w + sw, lerp(hy - 1.16, hy + 0.02, w)];
        const m1: Pt = [lerp(b0[0], tA[0], 0.5) - 0.1 - 0.1 * w, lerp(b0[1], tA[1], 0.5) + 0.05 + 0.14 * w];
        const m2: Pt = [lerp(tB[0], hx, 0.55) - 0.02, lerp(tB[1], hy + 0.3, 0.55)];
        const notch: Pt = [lerp(tA[0], tB[0], 0.5) + 0.05, lerp(tA[1], tB[1], 0.5) + 0.08];
        const in1: Pt = [lerp(b0[0], tA[0], 0.6), lerp(b0[1], tA[1], 0.6) - 0.06];
        return [
          c.shape([a, b0, m1, tA, notch, tB, m2, tp(c, 0.2, 0.5)], "#C0202C", "s-cape", { smoothing: 2 }),
          c.detail([in1, [lerp(in1[0], tA[0], 0.8), lerp(in1[1], tA[1], 0.8) + 0.03], notch, tB, m2, tp(c, 0.1, 0.6)], "#7E1226", "s-capesh", 0, 2),
        ];
      },
      far: (c) => [...bootOf(c, "legL", dim("#4A3826"), dim("#C89A3A")), kneeOf(c, "legL", dim("#3E4A7E"), 0.075, 0.085)],
      over: (c) => {
        const sp = c.S.sp;
        const d = tp(c, 0.8, 0.76);
        const bk = tp(c, 0.9, 0.11);
        const [e0, e1] = c.edge(0);
        return [
          ...sideShade(c, "#2C3558"),
          c.detail([tp(c, 0.42, 0.93), tp(c, 1.03, 0.88), tp(c, 1.03, 0.6), tp(c, 0.38, 0.62)], "#46528A", "s-pl", 0.012, 1),
          ...[0.52, 0.4, 0.28].map((t, i) => c.detail(band(c, t - 0.1, t, 0.008), i % 2 ? "#343E6C" : "#3E4A7E", `s-band${i}`, 0.01)),
          c.detail(ellipse(d[0], d[1], 0.042, 0.046, 12), "#C9D0E0", "s-disc", 0.012),
          c.detail([tp(c, 0.05, 1.06), tp(c, 0.95, 1.05), tp(c, 1.02, 0.94), tp(c, 0.0, 0.95)], "#1E2440", "s-collar", 0.012, 1),
          c.detail([tp(c, 0.0, 0.06), tp(c, 0.5, 0.06), sp(e0 * 0.2, -0.2), sp(e0 - 0.02, -0.15)], "#3A2C1C", "s-tas2", 0.01),
          c.detail([tp(c, 0.5, 0.06), tp(c, 1.02, 0.06), sp(e1 + 0.02, -0.16), sp(e1 * 0.3, -0.2)], "#4A3826", "s-tas", 0.01),
          c.detail(band(c, 0.06, 0.16), "#4A3826", "s-belt", 0.012),
          c.detail(ellipse(bk[0], bk[1], 0.04, 0.05, 10), "#F2C24A", "s-buckle", 0.012),
          ...bootOf(c, "legR", "#4A3826", "#C89A3A"),
          kneeOf(c, "legR", "#3E4A7E", 0.075, 0.085),
        ];
      },
      top: (c, x) => [
        ...drawFaceSide(c, { skin: "#E2AC84", brow: "#8A6A30", iris: x.glow > 0.75 ? "#FFF6C0" : "#4A9AE8", sclera: x.glow > 0.75 ? "#FFE27A" : undefined, mood: x.mood, blink: x.L.blink, hair: "crop", hairColor: "#C8A050", beard: "short", beardColor: "#A8843E", scar: true }),
        ...(x.item ? axe(c, c.S.armR.ha, c.S.armR.tip, x.glow, Math.round(x.L.pulse * 5)) : []),
      ],
      last: (c) => {
        const A = c.S.armR;
        const at = (t: number): Pt => [A.sh[0] + (A.el[0] - A.sh[0]) * t, A.sh[1] + (A.el[1] - A.sh[1]) * t];
        const fo = (t: number): Pt => [A.el[0] + (A.ha[0] - A.el[0]) * t, A.el[1] + (A.ha[1] - A.el[1]) * t];
        return [
          ...[0.5, 0.7, 0.9].map((t) => c.stroke(seg(at(t), at(t + 0.01), 0.095).filter((_, i) => i === 0 || i === 3), 0.012, `s-ring${t}`, "#3A4468")),
          c.detail(seg(fo(0.5), fo(0.6), 0.072), "#7A5A1E", "s-brb", 0, 0),
          c.detail(ellipse(A.sh[0], A.sh[1] + 0.03, 0.155, 0.13, 14), "#46528A", "s-pd", 0.016),
          c.detail(ellipse(A.sh[0] + 0.025, A.sh[1] - 0.025, 0.105, 0.07, 12), "#2C3558", "s-pd2", 0.01),
          c.detail(ellipse(A.sh[0] - 0.05, A.sh[1] + 0.06, 0.05, 0.05, 12), "#D8DEEC", "s-cd", 0.012),
        ];
      },
    },
  },
  // Sam Wilson, Captain America: blue and white suit, red wings, goggles, the shield.
  sam: {
    h: 0.99,
    arms: [24, 12],
    stance: { legR: [9, 1], legL: [-7, -1] },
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
        const R = 0.47;
        out.push(c.shape(ellipse(h[0], h[1], R, R, 34), "#C8202A", "sh1"), c.detail(ellipse(h[0], h[1], R * 0.78, R * 0.78, 28), "#F0F2F8", "sh2", 0.01), c.detail(ellipse(h[0], h[1], R * 0.56, R * 0.56, 24), "#C8202A", "sh3", 0.01), c.detail(ellipse(h[0], h[1], R * 0.35, R * 0.35, 18), "#2F4FA8", "sh4", 0.01), c.detail(star(h[0], h[1], R * 0.29), "#F0F2F8", "sh5"));
        // a curved shine and a shaded lower edge, so it reads as a metal dish
        out.push(c.stroke(Array.from({ length: 7 }, (_, i) => [h[0] + Math.cos(2.0 + i * 0.16) * R * 0.89, h[1] + Math.sin(2.0 + i * 0.16) * R * 0.89] as Pt), 0.026, "shhi", "#FFFFFF"));
        out.push(c.stroke(Array.from({ length: 9 }, (_, i) => [h[0] + Math.cos(-1.5 + i * 0.16) * R * 0.92, h[1] + Math.sin(-1.5 + i * 0.16) * R * 0.92] as Pt), 0.03, "shsh", "#7E1226"));
      }
      return out;
    },
    side: {
      under: (c, x) => {
        // one wing swept back from the shoulder blades
        const at = tp(c, 0.15, 0.86);
        const f = x.L.sway * 0.05 + x.wind * 0.14;
        const put = (pts: Pt[]) => pts.map(([px, py]) => [at[0] + px, at[1] + py] as Pt);
        return [
          c.shape(put([[0.02, 0.0], [-0.3, 0.4 + f], [-1.0, 0.62 + f * 2], [-0.84, 0.3 + f], [-0.92, 0.05 + f], [-0.72, -0.05], [-0.75, -0.3], [-0.55, -0.28], [-0.52, -0.5], [-0.33, -0.42], [-0.1, -0.5]]), "#C8202A", "s-wing", { smoothing: 1 }),
          c.detail(put([[-1.0, 0.62 + f * 2], [-0.84, 0.3 + f], [-0.92, 0.05 + f], [-0.72, -0.05], [-0.75, -0.3], [-0.55, -0.28], [-0.52, -0.5], [-0.33, -0.42], [-0.48, -0.1], [-0.64, 0.2]]), "#F0F2F8", "s-wingw", 0.012, 1),
        ];
      },
      far: (c) => [...bootOf(c, "legL", dim("#C8202A"), dim("#F0F2F8")), cuffOf(c, "armL", dim("#C8202A"))],
      over: (c) => {
        const e = tp(c, 0.66, 0.78);
        return [
          ...sideShade(c, "#2F4FA8"),
          c.detail([tp(c, -0.03, 0.93), tp(c, 1.03, 0.74), tp(c, 1.03, 0.56), tp(c, -0.03, 0.77)], "#F0F2F8", "s-chev", 0.012),
          c.detail(star(e[0], e[1] + 0.09, 0.06), "#F0F2F8", "s-star", 0.01),
          ...[0.25, 0.55, 0.85].map((u) => c.detail([tp(c, u - 0.1, 0.4), tp(c, u + 0.1, 0.4), tp(c, u + 0.1, 0.18), tp(c, u - 0.1, 0.18)], "#C8202A", `s-st${u}`, 0.008)),
          c.detail(band(c, 0.06, 0.16), "#1E2A5A", "s-belt", 0.012),
          ...bootOf(c, "legR", "#C8202A", "#F0F2F8"),
        ];
      },
      top: (c, x) => [
        ...drawFaceSide(c, { skin: "#8A5A3C", brow: "#14101A", mood: x.mood, eye: false, ear: false, beard: "goatee", beardColor: "#14101A" }),
        ...cowlSide(c, "#2F4FA8"),
        c.stroke(c.H([[0.09, 0.26], [-0.18, 0.27]]), 0.02, "s-gogstrap", "#1E2A5A"),
        c.detail(c.H([[0.088, 0.294], [0.172, 0.3], [0.192, 0.258], [0.168, 0.22], [0.088, 0.222]]), "#FF5A4A", "s-gog", 0.014, 1),
        c.stroke(c.H([[0.1, 0.279], [0.15, 0.284]]), 0.009, "s-gogs", "#FFD0C8"),
      ],
      last: (c, x) => [cuffOf(c, "armR", "#C8202A"), ...(x.item ? shieldSide(c) : [])],
    },
  },
  // Steve Rogers: the classic suit and helmet.
  steve: {
    h: 1.0,
    arms: [13, 13],
    stance: { legR: [8, 0], legL: [-8, 0] },
    look: { kind: "civ", torso: "#2F5FC4", arm: "#2F5FC4", fore: "#C8202A", hand: "#C8202A", leg: "#2A52AC", shin: "#C8202A", foot: "#C8202A", skin: "#F0BE96", hair: "#F0BE96", hairStyle: "bald", build: 1.06 },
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
  // The Purple Man: purple skin, a dark purple suit, lavender shirt and a near-black tie. His eyes glow when he commands.
  purpleman: {
    h: 0.98,
    arms: [10, 10],
    stance: { legR: [7, 0], legL: [-7, 0] },
    look: { kind: "civ", torso: "#4A2272", arm: "#4A2272", fore: "#4A2272", hand: "#9C6CD2", leg: "#3C1A5E", shin: "#3C1A5E", foot: "#14081E", skin: "#9C6CD2", hair: "#9C6CD2", hairStyle: "bald", build: 0.92, ...HEAD_FIT },
    gc: "#E070FF",
    over: (c) => {
      const d = "#2E1048";
      return [
        torsoShade(c, "#4A2272"),
        c.detail([fp(c, -0.42, 1.0), fp(c, 0.42, 1.0), fp(c, 0.0, 0.5)], "#C9A8F0", "shirt", 0.01, 1),
        c.detail([fp(c, -0.07, 0.97), fp(c, 0.07, 0.97), fp(c, 0.1, 0.72), fp(c, 0, 0.6), fp(c, -0.1, 0.72)], "#1E0A30", "tie", 0.008, 1),
        c.detail([fp(c, -0.07, 0.97), fp(c, 0.07, 0.97), fp(c, 0.05, 0.92), fp(c, -0.05, 0.92)], "#1E0A30", "knot", 0.008),
        ln(c, [fp(c, -0.5, 1.0), fp(c, -0.3, 0.8), fp(c, -0.02, 0.42)], 0.012, "lapL", d),
        ln(c, [fp(c, 0.5, 1.0), fp(c, 0.3, 0.8), fp(c, 0.02, 0.42)], 0.012, "lapR", d),
        c.detail([fp(c, -0.5, 1.0), fp(c, -0.36, 0.86), fp(c, -0.44, 0.8), fp(c, -0.3, 0.7)], "#5E2E8E", "lapLl", 0, 1),
        ...[0.34, 0.2].map((t) => c.detail(ellipse(fp(c, 0.03, t)[0], fp(c, 0.03, t)[1], 0.018, 0.018, 8), "#C9A8F0", `btn${t}`, 0.006)),
        ...limbLight(c, "#3C1A5E", "#3C1A5E", "#4A2272", "#4A2272"),
        ...boots(c, "#14081E"),
      ];
    },
    top: (c, x) => [...drawHeroFront(c, heroFace(PURPLE_FACE, x, "#E070FF", "#FFE6FF")), ...eyeBurn(c, burnK(x.glow), "#C040FF", "#FFE6FF", x.f, false)],
  },
  // Wonder Man: red jacket open over a black shirt, black trousers, dark glasses, a gold W on the belt.
  wonderman: {
    h: 1.05,
    arms: [12, 12],
    stance: { legR: [9, 1], legL: [-9, -1] },
    look: { kind: "civ", torso: "#C8242E", arm: "#C8242E", fore: "#C8242E", hand: "#E8B48A", leg: "#1E1A26", shin: "#1E1A26", foot: "#0E0C12", skin: "#E8B48A", hair: "#E8B48A", hairStyle: "bald", build: 1.1, ...HEAD_FIT },
    gc: "#FF5A7A",
    over: (c) => {
      const sp = c.S.sp;
      const b = sp(0, 0.11);
      const d = "#8A1420";
      return [
        torsoShade(c, "#C8242E"),
        c.detail([fp(c, -0.36, 1.0), fp(c, 0.36, 1.0), fp(c, 0.3, 0.16), fp(c, -0.3, 0.16)], "#1C1822", "shirt", 0.01, 1),
        ...physique(c, "#2A2632").slice(2, 4),
        ln(c, [fp(c, -0.42, 1.0), fp(c, -0.3, 0.55), fp(c, -0.3, 0.16)], 0.014, "jkL", d),
        ln(c, [fp(c, 0.42, 1.0), fp(c, 0.3, 0.55), fp(c, 0.3, 0.16)], 0.014, "jkR", d),
        c.detail([fp(c, -0.42, 1.0), fp(c, -0.62, 0.86), fp(c, -0.36, 0.78)], "#E04450", "colL", 0.01, 1),
        c.detail([fp(c, 0.42, 1.0), fp(c, 0.62, 0.86), fp(c, 0.36, 0.78)], "#A81C28", "colR", 0.01, 1),
        ...limbLight(c, "#1E1A26", "#1E1A26", "#C8242E", "#C8242E"),
        ...boots(c, "#0E0C12"),
        ...belt(c, "#0E0C12"),
        c.detail(ellipse(b[0], b[1], 0.07, 0.055, 14), "#F2C230", "buckle", 0.012),
        ln(c, [[b[0] - 0.045, b[1] + 0.03], [b[0] - 0.025, b[1] - 0.03], [b[0], b[1] + 0.01], [b[0] + 0.025, b[1] - 0.03], [b[0] + 0.045, b[1] + 0.03]], 0.012, "W", "#8A5A0A"),
      ];
    },
    top: (c, x) => drawHeroFront(c, heroFace(WONDER_FACE, x, "#FF5A7A", "#FFFFFF")),
  },
  // Namor: bare chested, green scaled trunks, small wings at the ankles, slicked black hair and pointed ears.
  namor: {
    h: 1.05,
    arms: [12, 12],
    stance: { legR: [9, 1], legL: [-9, -1] },
    look: { kind: "civ", torso: "#E2B488", arm: "#E2B488", fore: "#E2B488", hand: "#E2B488", leg: "#E2B488", shin: "#E2B488", foot: "#D8A87C", skin: "#E2B488", hair: "#E2B488", hairStyle: "bald", build: 1.12, ...HEAD_FIT },
    gc: "#5AE0B0",
    over: (c) => {
      const sp = c.S.sp;
      const out: React.ReactNode[] = [
        ...physique(c, "#E2B488"),
        ...limbLight(c, "#E2B488", "#E2B488", "#E2B488", "#E2B488"),
        c.detail([sp(-0.2, 0.18), sp(0.2, 0.18), sp(0.215, 0.03), sp(0.17, -0.07), sp(0.05, -0.165), sp(-0.05, -0.165), sp(-0.17, -0.07), sp(-0.215, 0.03)], "#2E8A3E", "trunks", 0.012, 1),
        c.detail([sp(0.08, 0.16), sp(0.2, 0.16), sp(0.213, 0.03), sp(0.17, -0.068), sp(0.06, -0.155), sp(0.1, -0.03)], "#1E6A2C", "trunksh", 0, 1),
      ];
      for (const [i, [x, y]] of ([[-0.12, 0.1], [0, 0.1], [0.12, 0.1], [-0.06, 0.02], [0.06, 0.02], [0, -0.07]] as Pt[]).entries()) {
        const q = sp(x, y);
        out.push(ln(c, [[q[0] - 0.04, q[1] + 0.01], [q[0], q[1] - 0.025], [q[0] + 0.04, q[1] + 0.01]], 0.007, `sc${i}`, "#14501E"));
      }
      for (const k of ["legL", "legR"] as const) {
        const a = c.S[k].ankle;
        const sd = a[0] < 0 ? -1 : 1;
        const W = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [a[0] + sd * x, a[1] + y] as Pt);
        out.push(c.detail(W([[0.03, 0.03], [0.1, 0.12], [0.2, 0.2], [0.17, 0.1], [0.22, 0.09], [0.15, 0.03], [0.19, -0.0], [0.06, -0.02]]), "#F4F2EC", `wing${k}`, 0.01, 1));
        out.push(ln(c, W([[0.06, 0.02], [0.15, 0.1]]), 0.005, `wingl${k}`, "#9A98A0"));
      }
      return out;
    },
    top: (c, x) => drawHeroFront(c, heroFace(NAMOR_FACE, x, "#5AE0B0", "#FFFFFF")),
  },
  // Shang-Chi in the dragon-scale suit: crimson scales over the chest and arms, black side panels, shoulders and legs,
  // a high crimson collar edged in gold, spiky swept-up hair. The Ten Rings sit five to a forearm and burn blue with `glow`.
  shang: {
    h: 0.98,
    arms: [14, 14],
    stance: { legR: [10, 1], legL: [-10, -1] },
    look: { kind: "civ", torso: "#A8121E", arm: "#A8121E", fore: "#A8121E", hand: "#E6B48C", leg: "#16121A", shin: "#16121A", foot: "#0A080C", skin: "#E6B48C", hair: "#E6B48C", hairStyle: "bald", build: 1.02, ...HEAD_FIT },
    gc: "#5AD2FF",
    over: (c) => {
      const G = "#E2B23C";
      const BK = "#17121A";
      const SC = "#6E0A14";
      const out: React.ReactNode[] = [torsoShade(c, "#A8121E"), ...physique(c, "#7E0C16").slice(0, 2)];
      // the scales: overlapping rows of little arcs, offset every other row
      for (let r = 0; r < 8; r++) {
        const t = 0.16 + r * 0.1;
        const n = 6;
        for (let i = 0; i < n; i++) {
          const u0 = -0.62 + (i + (r % 2 ? 0.5 : 0)) * (1.24 / n);
          if (u0 > 0.66) continue;
          const q = fp(c, u0, t);
          const wd = 0.026;
          out.push(c.stroke([[q[0] - wd, q[1] + 0.012], [q[0] - wd * 0.6, q[1] - 0.008], [q[0], q[1] - 0.016], [q[0] + wd * 0.6, q[1] - 0.008], [q[0] + wd, q[1] + 0.012]], 0.007, `sc${r}-${i}`, SC));
        }
      }
      // black side panels and a black V from the collar
      for (const sd of [-1, 1]) {
        const P = (u: number, t: number) => fp(c, sd * u, t);
        out.push(c.detail([P(1.02, 0.06), P(0.66, 0.06), P(0.56, 0.42), P(0.68, 0.8), P(1.02, 0.94)], BK, `side${sd}`, 0.01, 1));
        out.push(ln(c, [P(0.66, 0.06), P(0.56, 0.42), P(0.68, 0.8), P(0.98, 0.94)], 0.01, `sideg${sd}`, G));
      }
      out.push(c.detail([fp(c, -0.36, 1.0), fp(c, 0.36, 1.0), fp(c, 0.0, 0.74)], BK, "vee", 0.01, 0));
      out.push(ln(c, [fp(c, -0.36, 1.0), fp(c, 0.0, 0.74), fp(c, 0.36, 1.0)], 0.012, "veeg", G));
      out.push(...limbLight(c, BK, BK, "#A8121E", "#A8121E"));
      // black shoulder guards with a gold rim
      if (!isSide(c))
        for (const k of ["armL", "armR"] as const) {
          const A = c.S[k];
          const dx = A.el[0] - A.sh[0], dy = A.el[1] - A.sh[1];
          const L = Math.hypot(dx, dy) || 1;
          const u: Pt = [dx / L, dy / L];
          const n: Pt = [-u[1], u[0]];
          const at = (k2: number, w: number): Pt => [A.sh[0] + dx * k2 + n[0] * w, A.sh[1] + dy * k2 + n[1] * w];
          out.push(c.detail([at(-0.12, -0.085), at(-0.12, 0.085), at(0.36, 0.1), at(0.42, 0), at(0.36, -0.1)], BK, `pad${k}`, 0.012, 1));
          out.push(ln(c, [at(0.36, 0.1), at(0.42, 0), at(0.36, -0.1)], 0.01, `padg${k}`, G));
        }
      out.push(...belt(c, BK, G));
      out.push(...boots(c, "#0A080C"));
      out.push(...cuffs(c, BK));
      return out;
    },
    top: (c, x) => {
      const out: React.ReactNode[] = [...drawHeroFront(c, heroFace(SHANG_FACE, { ...x, glow: 0 }, "#5AD2FF", "#FFFFFF"))];
      if (!isSide(c)) {
        // the high collar, open at the front
        const nb = -HEAD_FIT.headLift - 0.03;
        for (const sd of [-1, 1]) {
          const M = (pts: Pt[]): Pt[] => pts.map(([px, py]) => [px * sd, py] as Pt);
          out.push(c.detail(c.H(M([[0.16, nb + 0.03], [0.14, -0.035], [0.09, -0.028], [0.034, -0.05], [0.03, nb - 0.024]])), "#8E0E1A", `collar${sd}`, 0.012, 1));
          out.push(ln(c, c.H(M([[0.14, -0.035], [0.09, -0.028], [0.034, -0.05]])), 0.009, `collarg${sd}`, "#E2B23C"));
        }
      }
      if (isSide(c) || !x.item) return out;
      const g = Math.max(0, Math.min(1, x.glow));
      const col = mixHex("#B4BFD2", "#8AF0FF", g);
      for (const k of ["armL", "armR"] as const) {
        const A = c.S[k];
        const dx = A.ha[0] - A.el[0], dy = A.ha[1] - A.el[1];
        const L = Math.hypot(dx, dy) || 1;
        const u: Pt = [dx / L, dy / L];
        const n: Pt = [-u[1], u[0]];
        for (let i = 0; i < 5; i++) {
          const t = 0.2 + i * 0.15;
          const p: Pt = [A.el[0] + dx * t, A.el[1] + dy * t];
          const w = 0.074 - i * 0.004;
          const pts: Pt[] = [[p[0] - n[0] * w, p[1] - n[1] * w], [p[0] + u[0] * 0.014, p[1] + u[1] * 0.014], [p[0] + n[0] * w, p[1] + n[1] * w]];
          if (g > 0.2) out.push(c.stroke(pts, 0.03 + 0.03 * g, `rg${k}${i}`, mixHex("#1A6A9A", "#4AD8FF", g)));
          out.push(c.stroke(pts, 0.032, `rk${k}${i}`, "#08080E"));
          out.push(c.stroke(pts, 0.02, `rc${k}${i}`, col));
        }
      }
      return out;
    },
  },
  // Superman: blue suit, red cape, trunks and boots, the yellow shield with the red S. Heat vision at glow 1.
  superman: {
    h: 1.08,
    arms: [12, 12],
    stance: { legR: [9, 1], legL: [-9, -1] },
    look: { kind: "civ", torso: "#2458C8", arm: "#2458C8", fore: "#2458C8", hand: "#F0BE96", leg: "#2458C8", shin: "#D0202A", foot: "#D0202A", skin: "#F0BE96", hair: "#F0BE96", hairStyle: "bald", build: 1.17, ...HEAD_FIT },
    gc: "#FF3A2A",
    under: (c, x) => capeFlow(c, x, "#D0202A", 1.08, "#8E1226"),
    over: (c, x0) => {
      const sp = c.S.sp;
      const b = sp(0, 0.15);
      return [
        ...physique(c, "#2458C8"),
        ...limbLight(c, "#2458C8", "#D0202A", "#2458C8", "#2458C8"),
        ...boots(c, "#D0202A"),
        ...bootTop(c, "legL", "#2458C8"),
        ...bootTop(c, "legR", "#2458C8"),
        c.detail([sp(-0.19, 0.14), sp(0.19, 0.14), sp(0.215, 0.03), sp(0.17, -0.07), sp(0.05, -0.165), sp(-0.05, -0.165), sp(-0.17, -0.07), sp(-0.215, 0.03)], "#D0202A", "trunks", 0.012, 1),
        c.detail([sp(0.08, 0.12), sp(0.19, 0.12), sp(0.213, 0.03), sp(0.17, -0.068), sp(0.06, -0.155), sp(0.1, -0.03)], "#A01624", "trunksh", 0, 1),
        c.detail([sp(-0.195, 0.2), sp(0.195, 0.2), sp(0.19, 0.1), sp(-0.19, 0.1)], "#F5C518", "belt", 0.012, 1),
        c.detail([sp(0.09, 0.195), sp(0.193, 0.195), sp(0.188, 0.105), sp(0.09, 0.105)], "#D39A12", "beltsh", 0, 1),
        c.detail(ellipse(b[0], b[1], 0.062, 0.05, 14), "#F5C518", "buckle", 0.012),
        c.detail(ellipse(b[0], b[1], 0.036, 0.027, 12), "#D39A12", "buckle2", 0.006),
        ...capeYoke(c, "#D0202A", "#A01624"),
        ...shield(c, ([x, y]) => sp(x * 0.215, 0.725 + y * 0.2), "#D0202A", "#F5C518", "shield", x0.flip),
      ];
    },
    top: (c, x) => [...drawHeroFront(c, heroFace(SUPER_FACE, x, "#FF3A2A", "#FFE0D0")), ...eyeBurn(c, burnK(x.glow), "#FF2A1A", "#FFF0E6", x.f, false)],
    side: {
      under: (c, x) => capeSideFlow(c, x, "#D0202A", "#8E1226"),
      far: (c) => [...bootOf(c, "legL", dim("#D0202A")), ...bootTop(c, "legL", dim("#2458C8"))],
      over: (c) => {
        const b = tp(c, 0.9, 0.15);
        const [e0, e1] = c.edge(0);
        return [
          ...sideShade(c, "#2458C8"),
          ln(c, [tp(c, 0.55, 0.68), tp(c, 0.8, 0.615), tp(c, 1.0, 0.65)], 0.01, "s-pec", shadeOf("#2458C8", 0.52)),
          ln(c, [tp(c, 0.72, 0.56), tp(c, 0.7, 0.24)], 0.008, "s-abs", shadeOf("#2458C8", 0.52)),
          c.detail([tp(c, 0, 0.15), tp(c, 1, 0.15), c.S.sp(e1 + 0.02, 0.0), c.S.sp(0.03, -0.16), c.S.sp(e0 - 0.015, 0.0)], "#D0202A", "s-trunks", 0.012, 1),
          c.detail(band(c, 0.1, 0.2), "#F5C518", "s-belt", 0.012),
          c.detail(ellipse(b[0], b[1], 0.04, 0.05, 10), "#F5C518", "s-buckle", 0.012),
          ...shield(c, ([x, y]) => tp(c, 0.79 + x * 0.25, 0.725 + y * 0.2), "#D0202A", "#F5C518", "s-shield"),
          ...bootOf(c, "legR", "#D0202A"),
          ...bootTop(c, "legR", "#2458C8"),
        ];
      },
      top: (c, x) => [...drawHeroSide(c, { ...heroFace(SUPER_FACE, x, "#FF3A2A", "#FFE0D0"), between: () => trapSide(c, "#2458C8", "#D0202A") }), ...eyeBurn(c, burnK(x.glow), "#FF2A1A", "#FFF0E6", x.f, true)],
    },
  },
  // The Sentry: gold suit, blue cape, gloves, boots and belt with the S buckle, long blond hair. His eyes burn at glow 1.
  sentry: {
    h: 1.07,
    arms: [12, 12],
    stance: { legR: [9, 1], legL: [-9, -1] },
    look: { kind: "civ", torso: "#F2C230", arm: "#F2C230", fore: "#2448B0", hand: "#2448B0", leg: "#F2C230", shin: "#2448B0", foot: "#2448B0", skin: "#F0C09A", hair: "#F0C09A", hairStyle: "bald", build: 1.15, ...HEAD_FIT },
    gc: "#FFE27A",
    under: (c, x) => [...capeFlow(c, x, "#2448B0", 1.08, "#16286A"), ...maneBack(c, SENTRY_FACE.hairColor, SENTRY_FACE.hairDark!, x.L.sway)],
    over: (c) => {
      const sp = c.S.sp;
      const b = sp(0, 0.14);
      const S = c.S;
      return [
        ...physique(c, "#F2C230"),
        ...limbLight(c, "#F2C230", "#2448B0", "#F2C230", "#2448B0"),
        ...boots(c, "#2448B0"),
        flare(c, S.legL.knee, S.legL.ankle, 0.0, 0.16, 0.128, 0.105, "#3A64D8", "bcL"),
        flare(c, S.legR.knee, S.legR.ankle, 0.0, 0.16, 0.128, 0.105, "#3A64D8", "bcR"),
        flare(c, S.armL.el, S.armL.ha, 0.02, 0.26, 0.105, 0.082, "#3A64D8", "gcL"),
        flare(c, S.armR.el, S.armR.ha, 0.02, 0.26, 0.105, 0.082, "#3A64D8", "gcR"),
        c.detail([sp(-0.195, 0.21), sp(0.195, 0.21), sp(0.19, 0.08), sp(-0.19, 0.08)], "#2448B0", "belt", 0.012, 1),
        c.detail([sp(0.1, 0.205), sp(0.193, 0.205), sp(0.188, 0.085), sp(0.1, 0.085)], "#1A3484", "beltsh", 0, 1),
        c.detail(ellipse(b[0], b[1], 0.092, 0.092, 18), "#F5E08A", "buckle", 0.014),
        c.detail(ellipse(b[0], b[1], 0.07, 0.07, 16), "#F2C230", "buckle2", 0.006),
        c.detail(brush(S_PATH, sWide, 2).map(([x, y]) => [b[0] + x * 0.062, b[1] + (y - 0.1) * 0.062] as Pt), "#2448B0", "buckleS"),
        ...capeYoke(c, "#2448B0", "#1A3484"),
      ];
    },
    top: (c, x) => [...drawHeroFront(c, heroFace(SENTRY_FACE, x, "#FFE27A", "#FFF6C0")), ...eyeBurn(c, burnK(x.glow), "#FFC81E", "#FFFFFF", x.f, false)],
    side: {
      under: (c, x) => capeSideFlow(c, x, "#2448B0", "#16286A"),
      far: (c) => [...bootOf(c, "legL", dim("#2448B0")), flare(c, c.S.legL.knee, c.S.legL.ankle, 0.0, 0.16, 0.115, 0.1, dim("#3A64D8"), "bcL"), flare(c, c.S.armL.el, c.S.armL.ha, 0.02, 0.26, 0.1, 0.08, dim("#3A64D8"), "gcL")],
      over: (c) => {
        const b = tp(c, 0.88, 0.14);
        return [
          ...sideShade(c, "#F2C230"),
          ln(c, [tp(c, 0.55, 0.68), tp(c, 0.8, 0.615), tp(c, 1.0, 0.65)], 0.01, "s-pec", shadeOf("#F2C230", 0.52)),
          ln(c, [tp(c, 0.72, 0.56), tp(c, 0.7, 0.24)], 0.008, "s-abs", shadeOf("#F2C230", 0.52)),
          c.detail(band(c, 0.08, 0.2), "#2448B0", "s-belt", 0.012),
          c.detail(ellipse(b[0], b[1], 0.06, 0.075, 12), "#F5E08A", "s-buckle", 0.014),
          ...bootOf(c, "legR", "#2448B0"),
          flare(c, c.S.legR.knee, c.S.legR.ankle, 0.0, 0.16, 0.115, 0.1, "#3A64D8", "bcR"),
        ];
      },
      top: (c, x) => [...drawHeroSide(c, { ...heroFace(SENTRY_FACE, x, "#FFE27A", "#FFF6C0"), between: () => trapSide(c, "#F2C230", "#2448B0") }), ...eyeBurn(c, burnK(x.glow), "#FFC81E", "#FFFFFF", x.f, true)],
      last: (c) => [flare(c, c.S.armR.el, c.S.armR.ha, 0.02, 0.26, 0.1, 0.08, "#3A64D8", "gcR")],
    },
  },
  // The Sentry in the richer look (the owner, December 24, 2026): the same man and suit as `sentry`, with a deep tone and
  // a cool rim light on every form, hard lights, drawn hands, seams and trims, a cape with weight, hair that blows.
  // He can be turned (`pose.turn` 30 = three-quarter); mirror with `facing`.
  sentry2: {
    h: 1.07,
    arms: [14, 14],
    stance: { legR: [9, 1], legL: [-9, -1], toeR: 0.45, toeL: -0.45 },
    look: { kind: "civ", torso: "#F4C22E", arm: "#F4C22E", fore: "#2448B0", hand: "#2448B0", leg: "#F4C22E", shin: "#2448B0", foot: "#2448B0", skin: "#F0C09A", hair: "#F0C09A", hairStyle: "bald", build: 1.15, shade: "#8A2A20", rich: true, ...HEAD_FIT },
    gc: "#FFE27A",
    under: (c, x) => [...(x.item ? capeRich(c, x, "#2448B0", 1.08, "#121E58") : []), ...maneBack(c, SENTRY_FACE.hairColor, SENTRY_FACE.hairDark!, x.L.sway, x.wind, x.f)],
    over: (c) => {
      const sp = c.S.sp;
      const b = sp(0, 0.14);
      const S = c.S;
      const GOLD = "#F4C22E";
      const BLUE = "#2448B0";
      const trim = "#6E94F2";
      const out: React.ReactNode[] = [
        ...physique(c, GOLD, "#7A2A14"),
        ...limbLight(c, GOLD, BLUE, GOLD, BLUE),
        ...depthPass(c, GOLD, GOLD, BLUE, GOLD, BLUE, "#6A1E2A"),
        ...boots(c, BLUE),
      ];
      for (const k of ["legL", "legR"] as const) {
        // the boot's flared top: a lighter band, a notch at the front, a seam down the shin
        out.push(flare(c, S[k].knee, S[k].ankle, -0.07, 0.16, 0.132, 0.105, "#3A64D8", `bc${k}`));
        out.push(c.detail(seg([lerp(S[k].knee[0], S[k].ankle[0], -0.065), lerp(S[k].knee[1], S[k].ankle[1], -0.065)], [lerp(S[k].knee[0], S[k].ankle[0], -0.02), lerp(S[k].knee[1], S[k].ankle[1], -0.02)], 0.126, 0.122), trim, `bt${k}`));
        out.push(ln(c, [[lerp(S[k].knee[0], S[k].ankle[0], 0.2), lerp(S[k].knee[1], S[k].ankle[1], 0.2)], [lerp(S[k].knee[0], S[k].ankle[0], 0.78), lerp(S[k].knee[1], S[k].ankle[1], 0.78)]], 0.005, `bseam${k}`, "#16286A"));
      }
      for (const k of ["armL", "armR"] as const) {
        // the gauntlet: a flared cuff with a lighter rim and a seam
        out.push(flare(c, S[k].el, S[k].ha, -0.09, 0.26, 0.108, 0.082, "#3A64D8", `gc${k}`));
        out.push(c.detail(seg([lerp(S[k].el[0], S[k].ha[0], -0.08), lerp(S[k].el[1], S[k].ha[1], -0.08)], [lerp(S[k].el[0], S[k].ha[0], -0.03), lerp(S[k].el[1], S[k].ha[1], -0.03)], 0.102, 0.099), trim, `gt${k}`));
        out.push(ln(c, [[lerp(S[k].el[0], S[k].ha[0], 0.3), lerp(S[k].el[1], S[k].ha[1], 0.3)], [lerp(S[k].el[0], S[k].ha[0], 0.92), lerp(S[k].el[1], S[k].ha[1], 0.92)]], 0.005, `gseam${k}`, "#16286A"));
      }
      out.push(
        // the belt: two tones, a lit top edge, the buckle with its own light
        c.detail([sp(-0.195, 0.21), sp(0.195, 0.21), sp(0.19, 0.08), sp(-0.19, 0.08)], BLUE, "belt", 0.012, 1),
        c.detail([sp(0.1, 0.205), sp(0.193, 0.205), sp(0.188, 0.085), sp(0.1, 0.085)], "#1A3484", "beltsh", 0, 1),
        c.detail([sp(0.15, 0.2), sp(0.192, 0.2), sp(0.187, 0.09), sp(0.15, 0.09)], "#101E5A", "beltdeep", 0, 1),
        ln(c, [sp(-0.185, 0.195), sp(-0.09, 0.2), sp(0.0, 0.2)], 0.008, "belthi", trim),
        c.detail(ellipse(b[0], b[1], 0.092, 0.092, 18), "#F5E08A", "buckle", 0.014),
        c.detail(ellipse(b[0], b[1], 0.07, 0.07, 16), GOLD, "buckle2", 0.006),
        c.detail(ellipse(b[0] + 0.02, b[1] - 0.02, 0.05, 0.05, 12), "#D89A1E", "buckle3"),
        c.detail(brush(S_PATH, sWide, 2).map(([x, y]) => [b[0] + x * 0.062, b[1] + (y - 0.1) * 0.062] as Pt), BLUE, "buckleS"),
        c.detail(ellipse(b[0] - 0.045, b[1] + 0.045, 0.016, 0.011, 8), "#FFFFFF", "bucklehi"),
        ...capeYoke(c, BLUE, "#1A3484"),
        // the cape's clasps on the collar bones
        c.detail(ellipse(sp(-0.19, 0.985)[0], sp(-0.19, 0.985)[1], 0.03, 0.03, 10), "#F5E08A", "claspL", 0.01),
        c.detail(ellipse(sp(0.19, 0.985)[0], sp(0.19, 0.985)[1], 0.03, 0.03, 10), "#D89A1E", "claspR", 0.01),
      );
      return out;
    },
    top: (c, x) => [...drawHeroFront(c, { ...heroFace(SENTRY_FACE, x, "#FFE27A", "#FFF6C0"), rich: true }), ...eyeLamps(c, burnK(x.glow), "#FFC81E", "#FFFDF0", x.f)],
  },
  // Ares, god of war: black armour with a skull on the chest, bare arms, bracers, a crested helmet.
  ares: {
    h: 1.1,
    arms: [14, 14],
    stance: { legR: [10, 1], legL: [-10, -1] },
    look: { kind: "civ", torso: "#2C2E3E", arm: "#D9A27A", fore: "#4A4E66", hand: "#D9A27A", leg: "#24252F", shin: "#4A4E66", foot: "#1E1F28", skin: "#D9A27A", hair: "#D9A27A", hairStyle: "bald", build: 1.22 },
    over: (c) => {
      const sp = c.S.sp;
      const e = sp(0, 0.74);
      return [
        torsoShade(c, "#2C2E3E"),
        ...muscles(c, "#2C2E3E"),
        // the skull on the chest
        c.detail(ellipse(e[0], e[1] + 0.03, 0.105, 0.1, 14), "#D8DCE6", "skull", 0.012),
        c.detail([sp(-0.06, 0.69), sp(0.06, 0.69), sp(0.05, 0.585), sp(-0.05, 0.585)], "#D8DCE6", "skullJ", 0.012),
        ...[-1, 1].map((sd) => c.detail(ellipse(e[0] + sd * 0.042, e[1] + 0.035, 0.026, 0.03, 8), "#14101A", `skE${sd}`)),
        c.stroke([sp(0, 0.67), sp(0, 0.6)], 0.008, "skT", "#14101A"),
        ...[-0.13, -0.045, 0.045, 0.13].map((dx, i) => c.detail([sp(dx - 0.038, 0.06), sp(dx + 0.038, 0.06), sp(dx + 0.036, -0.13), sp(dx, -0.17), sp(dx - 0.036, -0.13)], i % 2 ? "#7A1620" : "#9A1E28", `tas${i}`, 0.01)),
        ...belt(c, "#5A4630", "#C9A040"),
        ...boots(c, "#4A4E66", "#6A6F8C"),
        ...cuffs(c, "#6A6F8C"),
      ];
    },
    top: (c, x) => [
      ...man(c, x, { skin: "#D9A27A", iris: "#5A3A1E", brow: "#14101A", hair: "none", beard: "stubble", beardColor: "#14101A", jaw: 1, scar: true, ears: false }),
      // helmet: a dome with a nose guard, cheek guards, a red crest
      c.detail(c.H([[-0.19, 0.3], [-0.195, 0.42], [-0.125, 0.515], [0, 0.545], [0.125, 0.515], [0.195, 0.42], [0.19, 0.3], [0.12, 0.345], [0.03, 0.335], [0.014, 0.25], [-0.014, 0.25], [-0.03, 0.335], [-0.12, 0.345]]), "#4A4E66", "helm", 0.014, 1),
      c.detail(c.H([[0.06, 0.53], [0.192, 0.42], [0.188, 0.31], [0.13, 0.345], [0.1, 0.43]]), "#34374A", "helmSh", 0, 1),
      ...[-1, 1].map((sd) => c.detail(c.H(sd > 0 ? [[0.19, 0.31], [0.195, 0.1], [0.14, 0.05], [0.152, 0.2], [0.15, 0.3]] : [[-0.15, 0.3], [-0.152, 0.2], [-0.14, 0.05], [-0.195, 0.1], [-0.19, 0.31]]), sd > 0 ? "#34374A" : "#4A4E66", `cheek${sd}`, 0.012, 1)),
      c.detail(c.H([[-0.03, 0.52], [-0.06, 0.63], [-0.02, 0.69], [0.04, 0.68], [0.07, 0.6], [0.035, 0.52]]), "#C0202C", "crest", 0.014, 1),
      c.stroke(c.H([[-0.1, 0.47], [-0.04, 0.51]]), 0.01, "helmHi", "#8A90B0"),
    ],
  },
  // The Hulk of World War Hulk: green, huge, torn purple trousers, a gladiator's shoulder plate and strap.
  hulk: {
    h: 1.3,
    arms: [26, 26],
    stance: { legR: [14, 0], legL: [-14, 0] },
    look: { kind: "civ", torso: "#5FA83C", arm: "#5FA83C", fore: "#5FA83C", hand: "#5FA83C", leg: "#5B3C96", shin: "#5FA83C", foot: "#5FA83C", skin: "#5FA83C", hair: "#5FA83C", hairStyle: "bald", build: 1.4 },
    gc: "#B8FF6A",
    mood: "angry",
    over: (c) => {
      const sp = c.S.sp;
      return [
        torsoShade(c, "#5FA83C"),
        ...muscles(c, "#5FA83C"),
        // the trousers: a waistband, the hem torn off above the knee
        c.detail([sp(-0.2, 0.2), sp(0.2, 0.2), sp(0.17, -0.1), sp(0, -0.17), sp(-0.17, -0.1)], "#5B3C96", "trunks", 0.012, 1),
        c.detail([sp(-0.2, 0.21), sp(0.2, 0.21), sp(0.195, 0.13), sp(-0.195, 0.13)], "#43297A", "waist", 0.012, 1),
        // the strap across the chest and the plate on the shoulder
        c.detail(seg(sp(0.27, 0.9), sp(-0.19, 0.24), 0.034), "#6A5238", "strap", 0.01),
        c.detail([sp(0.12, 1.05), sp(0.36, 1.06), sp(0.47, 0.93), sp(0.44, 0.8), sp(0.3, 0.76), sp(0.17, 0.86)], "#8A90A8", "plate", 0.014, 2),
        c.detail([sp(0.3, 1.04), sp(0.36, 1.05), sp(0.46, 0.93), sp(0.44, 0.81), sp(0.37, 0.8), sp(0.39, 0.93)], "#5E6480", "platesh", 0, 1),
        c.stroke([sp(0.17, 0.99), sp(0.27, 0.95), sp(0.33, 0.87)], 0.01, "platehi", "#C6CBE0"),
      ];
    },
    top: (c, x) => [
      ...man(c, x, { skin: "#5FA83C", iris: x.glow > 0.85 ? "#F4FFD0" : "#B8E84A", sclera: x.glow > 0.85 ? "#B8FF6A" : undefined, brow: "#16201A", hair: "crop", hairColor: "#16201A", jaw: 1, broadNose: true }),
      // the heavy brow
      c.detail(c.H([[-0.17, 0.345], [-0.09, 0.322], [0, 0.335], [0.09, 0.322], [0.17, 0.345], [0.165, 0.3], [0.08, 0.286], [0, 0.3], [-0.08, 0.286], [-0.165, 0.3]]), "#4C8C30", "ridge", 0.012, 1),
    ],
    side: {
      over: (c) => {
        const [e0, e1] = c.edge(0);
        return [
          ...sideShade(c, "#5FA83C"),
          c.detail([tp(c, 0, 0.21), tp(c, 1, 0.21), c.S.sp(e1 + 0.02, 0.0), c.S.sp(0.03, -0.16), c.S.sp(e0 - 0.015, 0.0)], "#5B3C96", "s-trunks", 0.012, 1),
          c.detail(band(c, 0.13, 0.21), "#43297A", "s-waist", 0.012),
          c.detail(seg(tp(c, 0.3, 0.98), tp(c, 0.95, 0.3), 0.034), "#6A5238", "s-strap", 0.01),
        ];
      },
      top: (c, x) => drawFaceSide(c, { skin: "#5FA83C", brow: "#16201A", iris: x.glow > 0.85 ? "#F4FFD0" : "#B8E84A", sclera: x.glow > 0.85 ? "#B8FF6A" : undefined, mood: x.mood, blink: x.L.blink, hair: "crop", hairColor: "#16201A" }),
      last: (c) => {
        // the shoulder plate sits over the near arm
        const A = c.S.armR;
        const s = A.sh;
        const d: Pt = [A.el[0] - s[0], A.el[1] - s[1]];
        const l = Math.hypot(d[0], d[1]) || 1;
        const u: Pt = [d[0] / l, d[1] / l];
        const n: Pt = [-u[1], u[0]];
        const q = (a: number, b: number): Pt => [s[0] + u[0] * a + n[0] * b, s[1] + u[1] * a + n[1] * b];
        return [
          c.detail([q(-0.1, -0.13), q(-0.12, 0.0), q(-0.1, 0.13), q(0.06, 0.15), q(0.17, 0.1), q(0.19, 0), q(0.17, -0.1), q(0.06, -0.15)], "#8A90A8", "s-plate", 0.014, 2),
          c.detail([q(0.06, -0.15), q(0.17, -0.1), q(0.19, 0), q(0.13, 0), q(0.08, -0.07)], "#5E6480", "s-platesh", 0, 1),
        ];
      },
    },
  },
  // Bruce Banner, just turned back: thin, bare-chested, the Hulk's torn trousers hanging off him.
  banner: {
    h: 0.9,
    arms: [8, 8],
    stance: { legR: [5, 0], legL: [-5, 0] },
    look: { kind: "civ", torso: "#E0AE88", arm: "#E0AE88", fore: "#E0AE88", hand: "#E0AE88", leg: "#5B3C96", shin: "#5B3C96", foot: "#E0AE88", skin: "#E0AE88", hair: "#E0AE88", hairStyle: "bald", build: 0.8 },
    mood: "sad",
    over: (c) => {
      const sp = c.S.sp;
      return [
        torsoShade(c, "#E0AE88"),
        c.detail([sp(-0.2, 0.2), sp(0.2, 0.2), sp(0.17, -0.1), sp(0, -0.17), sp(-0.17, -0.1)], "#5B3C96", "trunks", 0.012, 1),
        c.detail([sp(-0.215, 0.24), sp(0.215, 0.24), sp(0.2, 0.14), sp(-0.2, 0.14)], "#43297A", "waist", 0.012, 1),
        c.stroke([sp(-0.1, 0.62), sp(0, 0.58), sp(0.1, 0.62)], 0.01, "ribs", "#B98862"),
        c.stroke([sp(0.08, 0.86), sp(0.15, 0.8)], 0.012, "cut1", "#A4503C"),
        c.stroke([sp(-0.16, 0.5), sp(-0.1, 0.45)], 0.012, "cut2", "#A4503C"),
      ];
    },
    top: (c, x) => man(c, x, { skin: "#E0AE88", iris: "#5A3A1E", brow: "#2A1A14", hair: "part", hairColor: "#2E2018", beard: "stubble", beardColor: "#2A1A14", jaw: 0.3, tired: true }),
    side: {
      over: (c) => [...sideShade(c, "#E0AE88"), c.detail(band(c, 0.14, 0.24), "#43297A", "s-waist", 0.012)],
      top: (c, x) => drawFaceSide(c, { skin: "#E0AE88", brow: "#2A1A14", iris: "#5A3A1E", mood: x.mood, blink: x.L.blink, hair: "crop", hairColor: "#2E2018" }),
    },
  },
  // Doom's child: a small boy in a Latverian green tunic, big head and eyes (child proportions).
  kid: {
    h: 0.56,
    arms: [8, 8],
    stance: { legR: [5, 0], legL: [-5, 0] },
    look: { kind: "civ", torso: "#2E8A4E", arm: "#2E8A4E", fore: "#2E8A4E", hand: "#EDBE96", leg: "#3A3248", shin: "#3A3248", foot: "#2A2234", skin: "#EDBE96", hair: "#EDBE96", hairStyle: "bald", build: 0.74, headScale: 1.4 },
    mood: "neutral",
    over: (c) => {
      const sp = c.S.sp;
      return [
        torsoShade(c, "#2E8A4E"),
        c.detail([sp(-0.08, 1.0), sp(0.08, 1.0), sp(0, 0.86)], "#EDBE96", "collar", 0.01, 1),
        c.detail([sp(-0.22, 0.2), sp(0.22, 0.2), sp(0.21, 0.12), sp(-0.21, 0.12)], "#6A4A24", "belt", 0.01, 1),
        c.detail([sp(-0.035, 0.205), sp(0.035, 0.205), sp(0.035, 0.115), sp(-0.035, 0.115)], "#E0B84A", "buckle", 0.008, 0),
      ];
    },
    top: (c, x) => man(c, x, { skin: "#EDBE96", iris: "#3A7A3A", brow: "#3A2418", hair: "part", hairColor: "#3A2418", jaw: 0.1 }),
  },
  // Bob Reynolds, the power gone: the Sentry's suit dull and torn, no cape, no glow.
  bob: {
    h: 1.0,
    arms: [8, 8],
    stance: { legR: [5, 0], legL: [-5, 0] },
    look: { kind: "civ", torso: "#C9A636", arm: "#C9A636", fore: "#F0C09A", hand: "#F0C09A", leg: "#C9A636", shin: "#22408F", foot: "#22408F", skin: "#F0C09A", hair: "#F0C09A", hairStyle: "bald", build: 0.98 },
    mood: "sad",
    over: (c) => {
      const sp = c.S.sp;
      const b = sp(0, 0.13);
      return [
        torsoShade(c, "#C9A636"),
        ...boots(c, "#22408F", "#182E6A"),
        c.detail([sp(-0.19, 0.2), sp(0.19, 0.2), sp(0.185, 0.07), sp(-0.185, 0.07)], "#22408F", "belt", 0.012, 1),
        c.detail(ellipse(b[0], b[1], 0.08, 0.08, 14), "#BFA860", "buckle", 0.014),
        // tears in the suit
        c.detail([sp(0.06, 0.86), sp(0.2, 0.9), sp(0.16, 0.74), sp(0.1, 0.78)], "#F0C09A", "tear1", 0.01, 0),
        c.detail([sp(-0.2, 0.56), sp(-0.08, 0.6), sp(-0.12, 0.46)], "#F0C09A", "tear2", 0.01, 0),
        c.stroke([sp(-0.04, 0.9), sp(0.02, 0.8), sp(-0.03, 0.72)], 0.012, "rip", "#7A6420"),
      ];
    },
    top: (c, x) => man(c, x, { skin: "#F0C09A", iris: "#4A9AE8", brow: "#B08A2E", hair: "long", hairColor: "#DCC260", beard: "stubble", beardColor: "#B08A2E", jaw: 0.7, tired: true }),
    side: {
      far: (c) => bootOf(c, "legL", dim("#22408F"), dim("#182E6A")),
      over: (c) => [...sideShade(c, "#C9A636"), c.detail(band(c, 0.08, 0.2), "#22408F", "s-belt", 0.012), ...bootOf(c, "legR", "#22408F", "#182E6A")],
      top: (c, x) => drawFaceSide(c, { skin: "#F0C09A", brow: "#B08A2E", iris: "#4A9AE8", mood: x.mood, blink: x.L.blink, hair: "long", hairColor: "#DCC260", swing: 0 }),
    },
  },
  // Cyclops: blue suit, yellow trunks, belt and gloves, the visor.
  cyclops: {
    h: 0.97,
    arms: [9, 9],
    stance: { legR: [5, 1], legL: [-5, -1] },
    look: { kind: "civ", torso: "#2448B0", arm: "#2448B0", fore: "#F2C52E", hand: "#F2C52E", leg: "#2448B0", shin: "#F2C52E", foot: "#F2C52E", skin: "#E6B088", hair: "#E6B088", hairStyle: "bald", build: 0.92 },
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
        ...(x.glow > 0.9
          ? [
              c.detail(c.H([[-0.15, 0.283], [0.15, 0.283], [0.145, 0.236], [-0.145, 0.236]]), "#FFE8E0", "lenshot", 0, 1),
              c.detail(c.H(starburst(0, 0.26, 0.07, 0.17, 9, `cy${Math.round(x.L.pulse * 4)}`)), "#FF2A2A", "vflare", 0.012),
              c.detail(c.H(starburst(0, 0.26, 0.035, 0.09, 7, `cz${Math.round(x.L.pulse * 4)}`)), "#FFF0E8", "vflarehot"),
            ]
          : []),
      ];
    },
    side: {
      far: (c) => [...bootOf(c, "legL", dim("#F2C52E"), dim("#D8A81E")), cuffOf(c, "armL", dim("#D8A81E"))],
      over: (c) => {
        const b = tp(c, 0.86, 0.15);
        const [e0, e1] = c.edge(0);
        return [
          ...sideShade(c, "#2448B0"),
          c.detail([tp(c, 0, 0.15), tp(c, 1, 0.15), c.S.sp(e1 + 0.02, 0.0), c.S.sp(0.03, -0.16), c.S.sp(e0 - 0.015, 0.0)], "#F2C52E", "s-trunks", 0.012, 1),
          c.stroke([tp(c, 0.08, 0.94), tp(c, 0.95, 0.24)], 0.034, "s-strap", "#F2C52E"),
          c.detail(band(c, 0.1, 0.21), "#F2C52E", "s-belt", 0.012),
          c.detail(ellipse(b[0], b[1], 0.05, 0.058, 12), "#C8202A", "s-xb", 0.012),
          ...bootOf(c, "legR", "#F2C52E", "#D8A81E"),
        ];
      },
      top: (c, x) => {
        const g = 0.5 + 0.5 * x.glow;
        const hot = x.glow > 0.9;
        const LENS: Pt[] = [[0.085, 0.293], [0.198, 0.302], [0.214, 0.264], [0.198, 0.226], [0.085, 0.228]];
        return [
          ...drawFaceSide(c, { skin: "#E6B088", brow: "#5A3A1E", mood: x.mood, eye: false, ear: false }),
          ...cowlSide(c, "#2448B0"),
          c.detail(c.H([[-0.075, 0.3], [0.2, 0.32], [0.224, 0.265], [0.204, 0.21], [-0.075, 0.212]]), "#F2C52E", "s-visor", 0.016, 1),
          c.detail(c.H(LENS), hot ? "#FFE8E0" : mixHex("#B81A1A", "#FF5A3A", g), "s-lens", 0.012, 1),
          c.stroke(c.H([[0.1, 0.281], [0.17, 0.286]]), 0.008, "s-lensh", "#FFD0C8"),
          ...(hot
            ? [
                c.detail(c.H(starburst(VISOR_SIDE[0], VISOR_SIDE[1], 0.045, 0.12, 8, `cy${Math.round(x.L.pulse * 4)}`)), "#FF2A2A", "s-vflare", 0.012),
                c.detail(c.H(starburst(VISOR_SIDE[0], VISOR_SIDE[1], 0.022, 0.065, 7, `cz${Math.round(x.L.pulse * 4)}`)), "#FFF0E8", "s-vflarehot"),
              ]
            : []),
        ];
      },
      last: (c) => [cuffOf(c, "armR", "#D8A81E")],
    },
  },
  // Gambit: magenta chest plate, long brown coat, black cowl, a charged card.
  gambit: {
    h: 1.0,
    arms: [10, 42],
    stance: { legR: [12, -3], legL: [-3, 0] },
    mood: "smirk",
    look: { kind: "civ", torso: "#C82A8A", arm: "#6B4A2E", fore: "#6B4A2E", hand: "#1E2238", leg: "#1E2238", shin: "#8D94AE", foot: "#5A6284", skin: "#E2AC84", hair: "#E2AC84", hairStyle: "bald", build: 0.9 },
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
      out.push(c.shape(c.H(jawFit([[-0.19, 0.2], [-0.195, 0.33], [-0.15, 0.36], [-0.14, 0.2], [-0.12, 0.06], [-0.05, -0.02], [0.05, -0.02], [0.12, 0.06], [0.14, 0.2], [0.15, 0.36], [0.195, 0.33], [0.19, 0.2], [0.14, 0.02], [0.05, -0.06], [-0.05, -0.06], [-0.14, 0.02]])), "#1E2238", "hgear", { smoothing: 1 }));
      out.push(c.detail(c.H([[-0.2, 0.34], [-0.21, 0.5], [-0.12, 0.6], [0.02, 0.62], [0.15, 0.58], [0.21, 0.48], [0.2, 0.34], [0.13, 0.4], [0.05, 0.37], [-0.04, 0.41], [-0.13, 0.37]]), "#6A3A1E", "hairup", 0.016, 2));
      {
        // the bo staff, planted in the left hand
        const hL = c.S.armL.ha;
        out.push(c.shape(seg([hL[0] - 0.1, hL[1] - 0.95], [hL[0] + 0.14, hL[1] + 1.25], 0.022), "#C9D0E0", "staff", { smoothing: 0 }));
        out.push(c.detail(seg([hL[0] - 0.012, hL[1] - 0.1], [hL[0] + 0.012, hL[1] + 0.1], 0.03), "#5A6284", "staffgrip"));
      }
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
    h: 0.94,
    arms: [16, 8],
    stance: { legR: [3, 0], legL: [-10, 2] },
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
    side: {
      look: { skirt: undefined },
      under: (c, x) => {
        // the back of the dress trails behind her, so the legs are free to kick
        const sp = c.S.sp;
        const w = 0.06 + 0.32 * x.wind + x.L.sway * 0.03;
        return [c.shape([tp(c, 0, 0.2), tp(c, 0.6, 0.2), sp(0.02 - w * 0.6, -0.5), sp(-0.2 - w * 1.6, -0.74), sp(-0.34 - w * 1.3, -0.56), sp(-0.24 - w * 0.6, -0.2)], "#DADDF0", "s-tail", { smoothing: 1 })];
      },
      far: (c) => bootOf(c, "legL", dim("#F4F4FA"), dim("#C8CCE8")),
      over: (c) => [
        ...sideShade(c, "#C8CCE8"),
        c.detail([tp(c, 0.4, 0.2), tp(c, 1.02, 0.2), c.S.sp(c.edge(0)[1] + 0.03, -0.04), c.S.sp(0.06, -0.2)], "#F4F4FA", "s-flap", 0.012, 1),
        c.detail(band(c, 0.12, 0.22), "#F2B632", "s-belt", 0.012),
        ...bootOf(c, "legR", "#F4F4FA", "#C8CCE8"),
      ],
      top: (c, x) => [
        ...drawFaceSide(c, { skin: "#3558C0", brow: "#8A1420", iris: "#E88A1E", sclera: "#FFE23A", lips: "#1E2A7A", woman: true, mood: x.mood, blink: x.L.blink, hair: "slick", hairColor: "#C8202A", swing: x.wind }),
        c.detail(c.H(ellipse(0.168, 0.385, 0.016, 0.024, 8)), "#F2B632", "s-skull", 0.008),
      ],
    },
  },
  // Magneto: red helmet, purple cape.
  magneto: {
    h: 1.03,
    arms: [30, 30],
    stance: { legR: [4, 0], legL: [-4, 0] },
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
    h: 1.03,
    arms: [7, 7],
    stance: { legR: [4, 0], legL: [-4, 0] },
    look: { ...FOUR, skin: "#DCA47C", hair: "#DCA47C", hairStyle: "bald" },
    over: (c) => four(c),
    top: (c, x) => [...man(c, x, { skin: "#DCA47C", iris: "#4A3020", brow: "#2A1A14", hair: "part", hairColor: "#2E1E18", beard: "stubble", beardColor: "#2A1A14", age: 0.5, jaw: 0.3 }), c.detail(c.H([[-0.066, 0.1], [-0.02, 0.116], [0, 0.11], [0.02, 0.116], [0.066, 0.1], [0.07, 0.086], [0, 0.097], [-0.07, 0.086]]), "#2A1A14", "stache", 0, 1), ...[-1, 1].map((s) => c.detail(c.H([[s * 0.16, 0.27], [s * 0.185, 0.36], [s * 0.16, 0.4], [s * 0.15, 0.33]]), "#C8C8D4", `grey${s}`, 0, 1)), ...ffCollar(c)],
  },
  sue: {
    h: 0.93,
    arms: [12, 12],
    stance: { legR: [4, 0], legL: [-7, 1] },
    look: { ...FOUR, hair: "#F0D070", hairStyle: "long", build: 0.76 },
    over: (c) => four(c),
    top: (c, x) => [...face(c, x, "#F4CCAC", "#3A7AD8", "#D0506E", "#B8902A", { eyeK: 1.08 }), ...fringe(c, "#F0D070", "bangs")],
  },
  johnny: {
    h: 0.97,
    arms: [22, 22],
    stance: { legR: [9, 0], legL: [-9, 0] },
    look: { ...FOUR, skin: "#EDB78E", hair: "#EDB78E", hairStyle: "bald", build: 0.9 },
    gc: "#FF8A2A",
    under: (c, x) => {
      if (x.glow < 0.2) return [];
      const n = c.S.sp(0, 0.5);
      return [c.detail(starburst(n[0], n[1] + 0.3, 0.75 * x.glow, 1.25 * x.glow, 14, `fl${Math.round(x.L.pulse * 4)}`), "#FF8A2A", "flame", 0.014), c.detail(starburst(n[0], n[1] + 0.25, 0.6 * x.glow, 0.95 * x.glow, 12, `fi${Math.round(x.L.pulse * 4)}`), "#FFD84A", "flamein")];
    },
    over: (c) => four(c),
    mood: "smirk",
    top: (c, x) => [...man(c, x, { skin: "#EDB78E", iris: "#3A7AD8", brow: "#A8802A", hair: "spike", hairColor: "#E8C45A", jaw: 0.45, rim: "#FFB04A", rimK: x.glow > 0.2 ? 0.6 : 0 }), ...ffCollar(c)],
  },
  // The Thing: orange rock, heavy brow, blue trunks.
  thing: {
    h: 1.1,
    arms: [26, 26],
    stance: { legR: [14, 0], legL: [-14, 0] },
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
    h: 0.9,
    arms: [14, 6],
    stance: { legR: [11, -3], legL: [-3, 0] },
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
    side: {
      far: (c) => [...bootOf(c, "legL", dim("#1A1E2A"), dim("#3A4258")), kneeOf(c, "legL", dim("#3A4258"))],
      over: (c) => [
        c.detail(band(c, 0.3, 0.99, 0.014), "#5A7A46", "s-vest", 0.012),
        c.detail([tp(c, 0, 0.97), tp(c, 0.34, 0.99), tp(c, 0.4, 0.3), tp(c, 0, 0.3)], "#46623A", "s-vestsh", 0, 1),
        ...[0.68, 0.48].map((t) => c.detail([tp(c, 0.55, t), tp(c, 0.95, t), tp(c, 0.95, t - 0.11), tp(c, 0.55, t - 0.11)], "#3A5230", `s-pk${t}`, 0.008)),
        c.detail(band(c, 0.06, 0.16), "#1A1E2A", "s-belt", 0.012),
        ...bootOf(c, "legR", "#1A1E2A", "#3A4258"),
        kneeOf(c, "legR", "#3A4258"),
      ],
      top: (c, x) => drawFaceSide(c, { skin: "#F0C4A0", brow: "#A8802A", iris: "#5AAA5A", lips: "#C0606A", woman: true, mood: x.mood, blink: x.L.blink, hair: "long", hairColor: "#E8CC7A", swing: x.wind }),
    },
  },
  // Bucky Barnes: dark jacket, the black and gold metal arm.
  bucky: {
    h: 1.0,
    arms: [12, 8],
    stance: { legR: [7, 0], legL: [-9, 1] },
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
    h: 1.07,
    arms: [22, 22],
    stance: { legR: [12, 0], legL: [-12, 0] },
    look: { kind: "civ", torso: "#B8202C", arm: "#B8202C", fore: "#F0F2F8", hand: "#F0F2F8", leg: "#A01C28", shin: "#F0F2F8", foot: "#F0F2F8", skin: "#E0A888", hair: "#E0A888", hairStyle: "bald", build: 1.24 },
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

  // ---------------------------------------------------------------- Avengers: Doomsday, as the trailers show them
  // Steve Rogers back in the suit (the white star he rests his hand on in the teaser), holding Mjolnir (final trailer).
  cap: {
    h: 1.0,
    arms: [12, 12],
    stance: { legR: [9, 1], legL: [-9, -1] },
    look: { kind: "civ", torso: "#22346C", arm: "#22346C", fore: "#22346C", hand: "#6A4426", leg: "#1E2C5C", shin: "#1E2C5C", foot: "#4E321E", skin: "#F0BE96", hair: "#F0BE96", hairStyle: "bald", build: 1.1, ...HEAD_FIT },
    gc: "#A8DCFF",
    over: (c) => {
      const sp = c.S.sp;
      const e = sp(0, 0.74);
      return [
        ...physique(c, "#22346C"),
        ...limbLight(c, "#1E2C5C", "#1E2C5C", "#22346C", "#22346C"),
        // red and white stripes down the stomach, the white star on the chest
        ...[-0.15, -0.075, 0, 0.075, 0.15].map((dx, i) => c.detail([sp(dx - 0.0375, 0.5), sp(dx + 0.0375, 0.5), sp(dx + 0.0375, 0.2), sp(dx - 0.0375, 0.2)], i % 2 ? "#ECECF2" : "#B8202C", `st${i}`, 0.008)),
        c.stroke([sp(-0.19, 0.5), sp(0.19, 0.5)], 0.012, "stline", "#14101A"),
        c.detail(ellipse(e[0], e[1], 0.13, 0.13, 22), "#C8CCD8", "starring", 0.012),
        c.detail(star(e[0], e[1] + 0.004, 0.115), "#F4F4FA", "star", 0.012),
        // brown leather: belt, harness straps, gloves, boots
        ...belt(c, "#5A3A20", "#C9D0E0"),
        ...[-1, 1].map((sd) => c.stroke([sp(sd * 0.2, 0.98), sp(sd * 0.17, 0.62)], 0.022, `strap${sd}`, "#5A3A20")),
        ...boots(c, "#4E321E", "#3A2414"),
        ...cuffs(c, "#5A3A20"),
      ];
    },
    top: (c, x) => {
      const out: React.ReactNode[] = [...drawHeroFront(c, heroFace(STEVE_FACE, { ...x, glow: 0 }, "#A8DCFF", "#FFFFFF"))];
      if (!isSide(c)) {
        const nb = -HEAD_FIT.headLift - 0.03;
        out.push(c.detail(c.H([[-0.15, nb + 0.02], [-0.13, -0.03], [-0.06, -0.06], [0, -0.065], [0.06, -0.06], [0.13, -0.03], [0.15, nb + 0.02]]), "#22346C", "collar", 0.012, 1));
      }
      if (x.item && !isSide(c)) out.push(...hammer(c, c.S.armR.ha, c.S.armR.tip));
      return out;
    },
  },
  // Steve Rogers as the trailers show him: longer hair swept back, a light beard, dark civilian clothes, Mjolnir in his hand.
  steveciv: {
    h: 1.0,
    arms: [10, 10],
    stance: { legR: [8, 1], legL: [-8, -1] },
    look: { kind: "civ", torso: "#262A32", arm: "#262A32", fore: "#262A32", hand: "#F0BE96", leg: "#2E3A52", shin: "#2E3A52", foot: "#4A3220", skin: "#F0BE96", hair: "#F0BE96", hairStyle: "bald", build: 1.08, ...HEAD_FIT },
    gc: "#A8DCFF",
    over: (c) => {
      const sp = c.S.sp;
      return [
        torsoShade(c, "#262A32"),
        c.detail([sp(-0.12, 1.0), sp(0.12, 1.0), sp(0.1, 0.12), sp(-0.1, 0.12)], "#565B66", "shirt", 0.01, 1),
        c.detail([sp(0.03, 1.0), sp(0.12, 1.0), sp(0.1, 0.12), sp(0.03, 0.12)], "#43474F", "shirtsh", 0, 1),
        ...[0.92, 0.84, 0.76].map((t, i) => c.detail(ellipse(sp(0, t)[0], sp(0, t)[1], 0.01, 0.01, 6), "#5A606E", `btn${i}`)),
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.1, 1.02), sp(sd * 0.22, 0.94), sp(sd * 0.12, 0.72)], "#22262E", `lapel${sd}`, 0.01, 1)),
        c.detail([sp(-0.1, 0.12), sp(0.1, 0.12), sp(0.1, 0.05), sp(-0.1, 0.05)], "#4A3624", "belt", 0.008, 1),
        // the open jacket hangs down past the belt over his hips, so the trousers start under its hem (the base figure
        // paints its lower torso in the trouser colour)
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.1, 0.4), sp(sd * 0.205, 0.4), sp(sd * 0.215, 0.16), sp(sd * 0.225, -0.08), sp(sd * 0.1, -0.06)], sd > 0 ? shadeOf("#262A32", 0.3) : "#262A32", `jhem${sd}`, 0.01, 1)),
        ...[-1, 1].map((sd) => c.stroke([sp(sd * 0.1, 1.0), sp(sd * 0.1, -0.06)], 0.01, `edge${sd}`, "#14101A")),
        ...boots(c, "#5A3A22", undefined, "#2E3A52"),
      ];
    },
    top: (c, x) => [...drawHeroFront(c, heroFace(STEVE_FACE, { ...x, glow: 0 }, "#A8DCFF", "#FFFFFF")), ...(x.item && !isSide(c) ? hammer(c, c.S.armR.ha, c.S.armR.tip) : [])],
  },
  // Loki in his TVA jacket (the trailer): brown work jacket with the TVA patch, white shirt, dark tie, an ID card.
  loki: {
    h: 1.0,
    arms: [10, 10],
    stance: { legR: [7, 0], legL: [-7, 0] },
    look: { kind: "civ", torso: "#7A5A3E", arm: "#7A5A3E", fore: "#7A5A3E", hand: "#F0CFB8", leg: "#4E3C2C", shin: "#4E3C2C", foot: "#221A14", skin: "#F0CFB8", hair: "#F0CFB8", hairStyle: "bald", build: 0.94, ...HEAD_FIT },
    gc: "#6AFF8A",
    under: (c, x) => [...maneBack(c, LOKI_FACE.hairColor, LOKI_FACE.hairDark!, x.L.sway)],
    over: (c) => {
      const sp = c.S.sp;
      const JK = "#7A5A3E";
      const JD = "#5A4028";
      const pt = sp(-0.13, 0.76);
      return [
        torsoShade(c, JK),
        // white shirt and the dark tie in the open collar
        c.detail([sp(-0.1, 1.02), sp(0.1, 1.02), sp(0.05, 0.8), sp(-0.05, 0.8)], "#ECE8E2", "shirt", 0.01, 1),
        c.detail([sp(-0.025, 0.99), sp(0.025, 0.99), sp(0.03, 0.86), sp(0, 0.8), sp(-0.03, 0.86)], "#2A2226", "tie", 0.008, 1),
        // the jacket: a front placket, collar points, two chest pockets with flaps
        c.stroke([sp(0.02, 0.8), sp(0.02, 0.06)], 0.012, "placket", "#14101A"),
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.1, 1.04), sp(sd * 0.24, 0.98), sp(sd * 0.1, 0.84)], JD, `col${sd}`, 0.01, 1)),
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.07, 0.72), sp(sd * 0.2, 0.72), sp(sd * 0.2, 0.56), sp(sd * 0.07, 0.56)], JK, `pk${sd}`, 0.008, 1)),
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.065, 0.735), sp(sd * 0.205, 0.735), sp(sd * 0.2, 0.68), sp(sd * 0.07, 0.68)], JD, `flap${sd}`, 0.008, 1)),
        // the TVA patch: an amber badge with the three letters as bars
        c.detail(ellipse(pt[0], pt[1] + 0.07, 0.055, 0.032, 12), "#E09A2A", "patch", 0.008),
        ...[-0.022, 0, 0.022].map((dx, i) => c.stroke([[pt[0] + dx, pt[1] + 0.085], [pt[0] + dx, pt[1] + 0.055]], 0.008, `tva${i}`, "#3A2414")),
        // ID card on a lanyard
        c.stroke([sp(-0.06, 0.98), sp(0.1, 0.5), sp(0.16, 0.98)], 0.006, "lanyard", "#C8A23A"),
        c.detail([sp(0.04, 0.52), sp(0.17, 0.52), sp(0.17, 0.38), sp(0.04, 0.38)], "#F4F0E6", "id", 0.008, 0),
        c.detail([sp(0.055, 0.505), sp(0.1, 0.505), sp(0.1, 0.44), sp(0.055, 0.44)], "#C87A2A", "idph", 0, 0),
        c.stroke([sp(0.11, 0.49), sp(0.16, 0.49)], 0.006, "idl1", "#5A4A3A"),
        c.stroke([sp(0.11, 0.465), sp(0.155, 0.465)], 0.006, "idl2", "#5A4A3A"),
        c.stroke([sp(0.055, 0.41), sp(0.155, 0.41)], 0.006, "idl3", "#5A4A3A"),
        c.detail([sp(-0.2, 0.12), sp(0.2, 0.12), sp(0.2, 0.06), sp(-0.2, 0.06)], JD, "hem", 0.008, 1),
        ...boots(c, "#221A14", undefined, "#4E3C2C"),
        ...cuffs(c, JD),
      ];
    },
    top: (c, x) => [...drawHeroFront(c, heroFace(LOKI_FACE, { ...x, glow: 0 }, "#6AFF8A", "#FFFFFF"))],
  },
  // Loki as the last shot of Loki season 2 leaves him on the throne at the end of time: black and green leather with gold
  // trim, a long green cape, the golden horned helmet, his hair long and slicked back under it.
  lokigod: {
    h: 1.0,
    arms: [10, 10],
    stance: { legR: [7, 0], legL: [-7, 0] },
    look: { kind: "civ", torso: "#1C3424", arm: "#16191A", fore: "#1E3A28", hand: "#141416", leg: "#141618", shin: "#141618", foot: "#0C0C0E", skin: "#F0CFB8", hair: "#F0CFB8", hairStyle: "bald", build: 0.94, ...HEAD_FIT },
    gc: "#6AFF8A",
    under: (c, x) => [...capeFlow(c, x, "#1E5A30", 1.08, "#0E2A16"), ...maneBack(c, LOKI_FACE.hairColor, LOKI_FACE.hairDark!, x.L.sway)],
    over: (c) => {
      const sp = c.S.sp;
      const G = "#D4A830";
      const GD = "#8A6A18";
      const GR = "#2A6A3A";
      const BK = "#121416";
      const kR = c.S.legR.knee;
      const kL = c.S.legL.knee;
      const hip = c.S.hip;
      const b = sp(0, 0.16);
      return [
        torsoShade(c, "#1C3424"),
        // black leather over the green: a deep V of black down the chest, framed in gold
        c.detail([sp(-0.2, 1.0), sp(-0.07, 1.02), sp(0, 0.66), sp(0.07, 1.02), sp(0.2, 1.0), sp(0.2, 0.62), sp(0, 0.4), sp(-0.2, 0.62)], BK, "vest", 0.01, 1),
        c.detail([sp(-0.07, 1.02), sp(0.07, 1.02), sp(0, 0.66)], GR, "chestv", 0.008, 1),
        ln(c, [sp(-0.07, 1.02), sp(0, 0.66), sp(0.07, 1.02)], 0.016, "vgold", G),
        ln(c, [sp(-0.2, 0.62), sp(0, 0.4), sp(0.2, 0.62)], 0.014, "vlow", G),
        // gold studs down the leather
        ...[0.86, 0.72].flatMap((t, i) => [-1, 1].map((sd) => c.detail(ellipse(sp(sd * 0.13, t)[0], sp(sd * 0.13, t)[1], 0.014, 0.014, 8), G, `stud${i}${sd}`, 0.004))),
        // the belt and its buckle
        c.detail([sp(-0.2, 0.22), sp(0.2, 0.22), sp(0.198, 0.11), sp(-0.198, 0.11)], BK, "belt", 0.01, 1),
        c.detail([[b[0] - 0.055, b[1] + 0.045], [b[0] + 0.055, b[1] + 0.045], [b[0] + 0.04, b[1] - 0.045], [b[0] - 0.04, b[1] - 0.045]], G, "buckle", 0.008, 0),
        c.detail([[b[0] - 0.03, b[1] + 0.022], [b[0] + 0.03, b[1] + 0.022], [b[0] + 0.02, b[1] - 0.022], [b[0] - 0.02, b[1] - 0.022]], GD, "buckin", 0, 0),
        // the long coat skirt split down the middle, two green tails over the thighs edged in gold
        ...[-1, 1].map((sd) => {
          const k = sd > 0 ? kR : kL;
          return c.detail([sp(sd * 0.01, 0.11), sp(sd * 0.205, 0.11), [k[0] + sd * 0.12, k[1] - 0.06], [k[0] - sd * 0.02, k[1] - 0.1], [hip[0] + sd * 0.02, hip[1] - 0.12]], GR, `tail${sd}`, 0.01, 1);
        }),
        ...[-1, 1].map((sd) => {
          const k = sd > 0 ? kR : kL;
          return ln(c, [[k[0] + sd * 0.12, k[1] - 0.06], [k[0] - sd * 0.02, k[1] - 0.1]], 0.012, `tailg${sd}`, G);
        }),
        ...capeYoke(c, "#1E5A30", "#123A1E"),
        // gold pauldron edges on the shoulders
        ...[-1, 1].map((sd) => ln(c, [sp(sd * 0.14, 1.04), sp(sd * 0.25, 1.0), sp(sd * 0.29, 0.9)], 0.016, `paul${sd}`, G)),
        ...boots(c, "#0C0C0E", undefined, "#141618"),
        ...cuffs(c, G),
      ];
    },
    top: (c, x) => {
      const out: React.ReactNode[] = [...drawHeroFront(c, heroFace(LOKI_FACE, { ...x, glow: 0 }, "#6AFF8A", "#FFFFFF"))];
      if (isSide(c)) return out;
      const G = "#D4A830";
      const GS = "#9A7418";
      const GL = "#F4D870";
      // the horns first (behind the helmet's edge), sweeping up and out, the tips turning in
      for (const sd of [-1, 1]) {
        const M = (pts: Pt[]): Pt[] => pts.map(([px, py]) => [px * sd, py] as Pt);
        out.push(c.shape(c.H(M([[0.07, 0.55], [0.17, 0.52], [0.25, 0.6], [0.32, 0.74], [0.35, 0.9], [0.33, 1.06], [0.27, 1.18], [0.265, 1.05], [0.27, 0.92], [0.24, 0.78], [0.18, 0.68], [0.1, 0.62]])), G, `horn${sd}`, { smoothing: 1 }));
        out.push(c.detail(c.H(M([[0.17, 0.52], [0.25, 0.6], [0.32, 0.74], [0.35, 0.9], [0.33, 1.06], [0.27, 1.18], [0.3, 1.02], [0.3, 0.88], [0.26, 0.74], [0.19, 0.62]])), sd > 0 ? GS : mixHex(G, GS, 0.4), `hornsh${sd}`, 0, 1));
        out.push(c.stroke(c.H(M([[0.12, 0.6], [0.2, 0.68], [0.25, 0.8], [0.27, 0.94]])), 0.01, `hornhi${sd}`, GL));
      }
      // the helmet: a gold cap to a point between the brows, guards down over the temples
      out.push(c.shape(c.H([[-0.2, 0.33], [-0.214, 0.43], [-0.18, 0.52], [-0.1, 0.578], [0, 0.592], [0.1, 0.578], [0.18, 0.52], [0.214, 0.43], [0.2, 0.33], [0.16, 0.36], [0.07, 0.385], [0, 0.33], [-0.07, 0.385], [-0.16, 0.36]]), G, "helm", { smoothing: 0 }));
      out.push(c.detail(c.H([[0.1, 0.578], [0.18, 0.52], [0.214, 0.43], [0.2, 0.33], [0.16, 0.36], [0.175, 0.45], [0.14, 0.53]]), GS, "helmsh"));
      out.push(c.detail(c.H([[-0.03, 0.588], [0.03, 0.588], [0.014, 0.37], [0, 0.345], [-0.014, 0.37]]), GL, "ridge", 0.006));
      for (const sd of [-1, 1]) {
        const M = (pts: Pt[]): Pt[] => pts.map(([px, py]) => [px * sd, py] as Pt);
        out.push(c.shape(c.H(M([[0.2, 0.34], [0.16, 0.36], [0.165, 0.24], [0.15, 0.14], [0.19, 0.12], [0.215, 0.22]])), sd > 0 ? GS : G, `guard${sd}`, { smoothing: 0 }));
      }
      out.push(c.stroke(c.H([[-0.12, 0.52], [-0.05, 0.56]]), 0.012, "helmhi", GL));
      return out;
    },
  },
  // Ian McKellen's Magneto, the Doomsday suit: maroon tunic, a grey cape lined in burgundy, the comic-book helmet, an X buckle.
  magneto2: {
    h: 1.0,
    arms: [16, 16],
    stance: { legR: [10, 1], legL: [-10, -1] },
    look: { kind: "civ", torso: "#7A1A28", arm: "#7A1A28", fore: "#5A0E1C", hand: "#5A0E1C", leg: "#4E1220", shin: "#4E1220", foot: "#3A0A14", skin: "#EAC2A6", hair: "#EAC2A6", hairStyle: "bald", build: 0.95, ...HEAD_FIT },
    gc: "#C8A8FF",
    under: (c, x) => capeFlow(c, x, "#6E6E7A", 1.12, "#5A1222"),
    over: (c) => {
      const sp = c.S.sp;
      const b = sp(0, 0.13);
      return [
        torsoShade(c, "#7A1A28"),
        ...physique(c, "#5E1220").slice(0, 2),
        // a V of darker plates down the chest
        c.detail([sp(-0.2, 1.0), sp(0.2, 1.0), sp(0, 0.6)], "#5E1220", "vee", 0.01, 1),
        c.detail([sp(-0.2, 0.2), sp(0.2, 0.2), sp(0.195, 0.07), sp(-0.195, 0.07)], "#3A0A14", "belt", 0.01, 1),
        c.detail(ellipse(b[0], b[1], 0.07, 0.07, 16), "#C8CCD8", "buckle", 0.01),
        c.stroke([[b[0] - 0.04, b[1] + 0.04], [b[0] + 0.04, b[1] - 0.04]], 0.016, "x1", "#14101A"),
        c.stroke([[b[0] - 0.04, b[1] - 0.04], [b[0] + 0.04, b[1] + 0.04]], 0.016, "x2", "#14101A"),
        ...capeYoke(c, "#6E6E7A", "#4E4E5A"),
        ...boots(c, "#4A0A16", "#7A1A28"),
        ...cuffs(c, "#3A0A14"),
      ];
    },
    top: (c, x) => {
      const out: React.ReactNode[] = [...drawHeroFront(c, heroFace(MAG_FACE, { ...x, glow: 0 }, "#C8A8FF", "#FFFFFF"))];
      if (isSide(c)) return out;
      const RD = "#8E1C2C";
      const RS = "#5A0E1A";
      // the helmet: a dome down to a point between the brows, guards over the cheeks
      out.push(c.shape(c.H([[-0.205, 0.29], [-0.218, 0.41], [-0.186, 0.515], [-0.1, 0.582], [0, 0.598], [0.1, 0.582], [0.186, 0.515], [0.218, 0.41], [0.205, 0.29], [0.152, 0.302], [0.14, 0.34], [0.064, 0.352], [0, 0.306], [-0.064, 0.352], [-0.14, 0.34], [-0.152, 0.302]]), RD, "helm", { smoothing: 0 }));
      out.push(c.detail(c.H([[0.1, 0.582], [0.186, 0.515], [0.218, 0.41], [0.205, 0.29], [0.152, 0.302], [0.17, 0.42], [0.13, 0.52]]), RS, "helmsh"));
      out.push(c.detail(c.H([[-0.03, 0.594], [0.03, 0.594], [0.016, 0.36], [0, 0.33], [-0.016, 0.36]]), "#B8384A", "ridge", 0.008));
      for (const sd of [-1, 1]) {
        const M = (pts: Pt[]): Pt[] => pts.map(([px, py]) => [px * sd, py] as Pt);
        out.push(c.shape(c.H(M([[0.205, 0.3], [0.152, 0.302], [0.15, 0.2], [0.134, 0.1], [0.112, 0.04], [0.17, 0.03], [0.214, 0.12], [0.226, 0.22]])), sd > 0 ? RS : RD, `guard${sd}`, { smoothing: 0 }));
      }
      out.push(c.stroke(c.H([[-0.12, 0.52], [-0.05, 0.56]]), 0.012, "helmhi", "#D06070"));
      return out;
    },
  },
  // Steve's teenage son (the final trailer): a green hoodie, jeans, white sneakers.
  son: {
    h: 0.9,
    arms: [9, 9],
    stance: { legR: [7, 0], legL: [-7, 0] },
    look: { kind: "civ", torso: "#3E6A5A", arm: "#3E6A5A", fore: "#3E6A5A", hand: "#F0C4A0", leg: "#3A4A6A", shin: "#3A4A6A", foot: "#E6E6EA", skin: "#F0C4A0", hair: "#F0C4A0", hairStyle: "bald", build: 0.84, ...HEAD_FIT },
    over: (c) => {
      const sp = c.S.sp;
      const pk = sp(0, 0.3);
      return [
        torsoShade(c, "#3E6A5A"),
        c.detail([sp(-0.17, 1.02), sp(0.17, 1.02), sp(0.12, 0.9), sp(0, 0.86), sp(-0.12, 0.9)], "#33584A", "hood", 0.01, 1),
        ...[-1, 1].map((sd) => c.stroke([sp(sd * 0.05, 0.9), sp(sd * 0.055, 0.68)], 0.008, `cord${sd}`, "#E8E8EC")),
        c.detail([[pk[0] - 0.13, pk[1] + 0.09], [pk[0] + 0.13, pk[1] + 0.09], [pk[0] + 0.16, pk[1] - 0.06], [pk[0] - 0.16, pk[1] - 0.06]], "#36604F", "pocket", 0.008, 0),
        c.detail([sp(-0.19, 0.12), sp(0.19, 0.12), sp(0.19, 0.06), sp(-0.19, 0.06)], "#33584A", "rib", 0.008, 1),
        ...boots(c, "#E6E6EA", "#C8CCD4"),
      ];
    },
    top: (c, x) => [...drawHeroFront(c, heroFace(SON_FACE, { ...x, glow: 0 }, "#8AD8FF", "#FFFFFF"))],
  },
  // Professor X: bald, a dark suit, white shirt, dark tie (seated at the chess table).
  xavier: {
    h: 0.98,
    arms: [8, 8],
    stance: { legR: [6, 0], legL: [-6, 0] },
    look: { kind: "civ", torso: "#2E3038", arm: "#2E3038", fore: "#2E3038", hand: "#EDC6AA", leg: "#26282E", shin: "#26282E", foot: "#141218", skin: "#EDC6AA", hair: "#EDC6AA", hairStyle: "bald", build: 0.9, ...HEAD_FIT },
    gc: "#8AD8FF",
    over: (c) => {
      const sp = c.S.sp;
      return [
        torsoShade(c, "#2E3038"),
        c.detail([sp(-0.1, 1.02), sp(0.1, 1.02), sp(0.04, 0.66), sp(-0.04, 0.66)], "#F0EEEA", "shirt", 0.01, 1),
        c.detail([sp(-0.025, 0.99), sp(0.025, 0.99), sp(0.03, 0.74), sp(0, 0.68), sp(-0.03, 0.74)], "#3A1E2A", "tie", 0.008, 1),
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.1, 1.02), sp(sd * 0.22, 0.94), sp(sd * 0.05, 0.62)], "#24262C", `lapel${sd}`, 0.01, 1)),
        ...boots(c, "#141218"),
      ];
    },
    top: (c, x) => [...drawHeroFront(c, heroFace(XAV_FACE, { ...x, glow: 0 }, "#8AD8FF", "#FFFFFF"))],
  },
  // Batman: grey suit, the black bat across the chest, the yellow utility belt; a blue-black cowl with ears and white
  // lenses, finned gauntlets, boots and a long scalloped cape.
  batman: {
    h: 1.06,
    arms: [12, 12],
    stance: { legR: [9, 1], legL: [-9, -1] },
    look: { kind: "civ", torso: BAT_GREY, arm: BAT_GREY, fore: BAT_DARK, hand: BAT_DARK, leg: BAT_GREY, shin: BAT_DARK, foot: BAT_DARK, skin: BAT_FACE.skin, hair: BAT_FACE.skin, hairStyle: "bald", build: 1.15, shade: BAT_SHADE, ...HEAD_FIT },
    gc: "#F4F6FF",
    under: (c, x) => batCape(c, x, BAT_DARK, 1.2, mixHex(BAT_DARK, "#05030C", 0.55)),
    over: (c) => {
      const S = c.S;
      return [
        ...physique(c, BAT_GREY, BAT_SHADE),
        ...limbLight(c, BAT_GREY, BAT_DARK, BAT_GREY, BAT_DARK),
        ...boots(c, BAT_DARK),
        flare(c, S.legL.knee, S.legL.ankle, 0.04, 0.18, 0.11, 0.095, BAT_DARK, "bcL"),
        flare(c, S.legR.knee, S.legR.ankle, 0.04, 0.18, 0.11, 0.095, BAT_DARK, "bcR"),
        flare(c, S.armL.el, S.armL.ha, 0.0, 0.14, 0.09, 0.08, BAT_DARK, "gcL"),
        flare(c, S.armR.el, S.armR.ha, 0.0, 0.14, 0.09, 0.08, BAT_DARK, "gcR"),
        ...finsOf(c, "armL", BAT_DARK),
        ...finsOf(c, "armR", BAT_DARK),
        ...utilityBelt(c),
        c.detail(BAT_SIGN.map(([u, t]) => fp(c, u * 0.7, 0.76 + t * 0.21)), "#16141C", "batsign", 0.006),
        ...capeYoke(c, BAT_DARK, mixHex(BAT_DARK, "#05030C", 0.4)),
      ];
    },
    top: (c, x) => batHead(c, x),
    side: {
      under: (c, x) => capeSideFlow(c, x, BAT_DARK, mixHex(BAT_DARK, "#05030C", 0.5)),
      far: (c) => [...bootOf(c, "legL", mixHex(BAT_DARK, "#05030C", 0.35))],
      over: (c) => {
        const S = c.S;
        const yd = shadeOf(BAT_YEL, 0.32);
        const out: React.ReactNode[] = [
          // cold navy shade down the back, a strip of light on the chest
          c.detail([tp(c, 0, 0.95), tp(c, 0.32, 0.97), tp(c, 0.4, 0.5), tp(c, 0.32, 0.04), tp(c, 0, 0.04), tp(c, 0, 0.5)], mixHex(BAT_GREY, BAT_SHADE, 0.45), "s-tsh", 0, 1),
          c.detail([tp(c, 0.78, 0.88), tp(c, 0.96, 0.8), tp(c, 0.94, 0.62), tp(c, 0.76, 0.64)], mixHex(BAT_GREY, "#FFFFFF", 0.22), "s-tlit", 0, 1),
          ln(c, [tp(c, 0.55, 0.68), tp(c, 0.8, 0.615), tp(c, 1.0, 0.65)], 0.01, "s-pec", mixHex(BAT_GREY, BAT_SHADE, 0.6)),
          ln(c, [tp(c, 0.72, 0.56), tp(c, 0.7, 0.24)], 0.008, "s-abs", mixHex(BAT_GREY, BAT_SHADE, 0.6)),
          // the bat, seen from the side: the near wing across the chest
          c.detail(BAT_HALF.map(([u, t]) => tp(c, 1.0 - u * 0.5, 0.76 + t * 0.21)), "#16141C", "s-batsign", 0.006),
          c.detail(band(c, 0.09, 0.2), BAT_YEL, "s-ub", 0.012),
          ...[0.3, 0.52, 0.74].flatMap((u, i) => {
            const [px, py] = tp(c, u, 0.13);
            return [c.detail([[px - 0.024, py + 0.05], [px + 0.024, py + 0.05], [px + 0.026, py - 0.045], [px - 0.026, py - 0.045]], BAT_YEL, `s-pouch${i}`, 0.01, 1), c.stroke([[px - 0.02, py + 0.022], [px + 0.02, py + 0.022]], 0.008, `s-pouchfl${i}`, yd)];
          }),
          ...bootOf(c, "legR", BAT_DARK),
          flare(c, S.legR.knee, S.legR.ankle, 0.04, 0.18, 0.11, 0.095, BAT_DARK, "s-bcR"),
          flare(c, S.armR.el, S.armR.ha, 0.0, 0.14, 0.09, 0.08, BAT_DARK, "s-gcR"),
          ...finsSide(c, BAT_DARK),
        ];
        return out;
      },
      top: (c, x) => batHeadSide(c, x),
    },
  },
  // The Flash (Barry Allen): red suit and cowl with gold wings at the ears, white lenses, a white disc with a gold bolt,
  // a gold lightning belt, gold boots and lightning bands at the gloves. Lean: a runner, not a bruiser.
  flash: {
    h: 1.08,
    arms: [10, 10],
    stance: { legR: [7, 1], legL: [-7, -1] },
    look: { kind: "civ", torso: FL_RED, arm: FL_RED, fore: FL_RED, hand: FL_RED, leg: FL_RED, shin: FL_RED, foot: FL_GOLD, skin: FL_FACE.skin, hair: FL_FACE.skin, hairStyle: "bald", build: 1.02, shade: "#3A0818", ...HEAD_FIT },
    gc: "#FFE98A",
    over: (c) => flashSuit(c),
    top: (c, x) => flashHead(c, x),
    side: {
      far: (c) => [...bootOf(c, "legL", dim(FL_GOLD)), bootBolt(c, "legL", "s-btL", dim(FL_GOLD))],
      over: (c) => {
        const S = c.S;
        const d = tp(c, 0.82, 0.73);
        return [
          ...sideShade(c, FL_RED),
          ln(c, [tp(c, 0.55, 0.68), tp(c, 0.8, 0.615), tp(c, 1.0, 0.65)], 0.01, "s-pec", shadeOf(FL_RED, 0.5)),
          ln(c, [tp(c, 0.72, 0.56), tp(c, 0.7, 0.24)], 0.008, "s-abs", shadeOf(FL_RED, 0.5)),
          c.detail([tp(c, 0, 0.21), tp(c, 0.5, 0.15), tp(c, 1, 0.07), tp(c, 1, 0.0), tp(c, 0.5, 0.08), tp(c, 0, 0.14)], FL_GOLD, "s-belt", 0.011, 0),
          c.detail(ellipse(d[0], d[1], 0.05, 0.098, 14), "#FFFFFF", "s-disc", 0.013),
          c.detail(FL_BOLT.map(([x, y]) => [d[0] + x * 0.44, d[1] + y * 0.86] as Pt), FL_GOLD, "s-bolt", 0.008, 0),
          ...bootOf(c, "legR", FL_GOLD),
          bootBolt(c, "legR", "s-btR"),
        ];
      },
      top: (c, x) => flashHeadSide(c, x),
      last: (c) => {
        const A = c.S.armR;
        const up = (t: number): Pt => [A.el[0] + (A.ha[0] - A.el[0]) * t, A.el[1] + (A.ha[1] - A.el[1]) * t];
        return [boltBand(c, up(0.45), up(0.72), 0.074, "s-gcR")];
      },
    },
  },
  // The Joker: purple suit, green waistcoat, white shirt and orange tie, a flower in the buttonhole; chalk-white skin,
  // green hair swept back, a red grin from cheek to cheek.
  joker: {
    h: 1.04,
    arms: [10, 10],
    stance: { legR: [7, 1], legL: [-7, -1] },
    mood: "smirk",
    look: { kind: "civ", torso: JK_PURPLE, arm: JK_PURPLE, fore: JK_PURPLE, hand: JOKER_FACE.skin, leg: JK_TROUSER, shin: JK_TROUSER, foot: "#2A1E30", skin: JOKER_FACE.skin, hair: JOKER_FACE.skin, hairStyle: "bald", build: 0.88, ...HEAD_FIT },
    gc: "#8AFF6A",
    over: (c) => {
      const sp = c.S.sp;
      const W = "#F2F0E6";
      return [
        torsoShade(c, JK_PURPLE),
        // the green waistcoat, pointed at the bottom, buttoned down the front
        c.detail([sp(-0.15, 0.96), sp(0.15, 0.96), sp(0.14, 0.14), sp(0.07, 0.07), sp(0, 0.1), sp(-0.07, 0.07), sp(-0.14, 0.14)], JK_GREEN, "jk-vest", 0.01, 1),
        c.detail([sp(0.05, 0.96), sp(0.15, 0.96), sp(0.14, 0.14), sp(0.07, 0.07), sp(0.05, 0.09)], shadeOf(JK_GREEN, 0.3), "jk-vestsh", 0, 1),
        // white shirt and the orange tie in the waistcoat's V
        c.detail([sp(-0.08, 1.03), sp(0.08, 1.03), sp(0, 0.64)], W, "jk-shirt", 0.01, 0),
        c.detail([sp(-0.024, 1.0), sp(0.024, 1.0), sp(0.03, 0.8), sp(0, 0.72), sp(-0.03, 0.8)], "#F08A24", "jk-tie", 0.008, 1),
        ...[0.56, 0.44, 0.32, 0.2].map((t, i) => c.detail(ellipse(sp(0, t)[0], sp(0, t)[1], 0.012, 0.012, 8), "#1E5A22", `jk-btn${i}`)),
        // the open jacket: peaked lapels, the fronts hanging past the hips
        ...[-1, 1].flatMap((sd) => [
          c.detail([sp(sd * 0.08, 1.04), sp(sd * 0.25, 0.97), sp(sd * 0.2, 0.86), sp(sd * 0.24, 0.8), sp(sd * 0.15, 0.5)], JK_PURPLE_D, `jk-lapel${sd}`, 0.01, 0),
          c.detail([sp(sd * 0.14, 0.5), sp(sd * 0.21, 0.5), sp(sd * 0.22, 0.16), sp(sd * 0.24, -0.12), sp(sd * 0.12, -0.1), sp(sd * 0.13, 0.2)], sd > 0 ? shadeOf(JK_PURPLE, 0.3) : JK_PURPLE, `jk-front${sd}`, 0.01, 1),
          c.stroke([sp(sd * 0.15, 0.95), sp(sd * 0.14, 0.5), sp(sd * 0.13, 0.2), sp(sd * 0.12, -0.1)], 0.01, `jk-edge${sd}`, INKC),
        ]),
        ...lapelFlower(c, sp(-0.17, 0.8)),
        ...cuffs(c, W),
        ...boots(c, "#2A1E30", undefined, JK_TROUSER),
      ];
    },
    top: (c, x) => jokerHead(c, x),
  },
  // Bruce Wayne at a party: black dinner jacket with satin lapels, white shirt and studs, bow tie, a champagne flute.
  bruce: {
    h: 1.04,
    arms: [10, 10],
    stance: { legR: [7, 1], legL: [-7, -1] },
    look: { kind: "civ", torso: TUX, arm: TUX, fore: TUX, hand: BRUCE_FACE.skin, leg: TUX_TROUSER, shin: TUX_TROUSER, foot: "#0E0E14", skin: BRUCE_FACE.skin, hair: BRUCE_FACE.skin, hairStyle: "bald", build: 1.06, shade: "#05030C", ...HEAD_FIT },
    gc: "#A8DCFF",
    over: (c) => {
      const sp = c.S.sp;
      const W = "#F4F4F8";
      const sat = "#3C3C56";
      return [
        torsoShade(c, TUX, "#000000"),
        // the shirt front in the jacket's deep V, three studs, the bow tie
        c.detail([sp(-0.1, 1.03), sp(0.1, 1.03), sp(0.035, 0.42), sp(-0.035, 0.42)], W, "bw-shirt", 0.01, 0),
        c.detail([sp(0.025, 1.02), sp(0.09, 1.02), sp(0.03, 0.44), sp(0.012, 0.44)], "#D4D8E4", "bw-shirtsh", 0, 0),
        ...[0.86, 0.74, 0.62].map((t, i) => c.detail(ellipse(sp(0, t)[0], sp(0, t)[1], 0.009, 0.009, 6), INKC, `bw-stud${i}`)),
        ...[-1, 1].map((sd) => c.detail([sp(0, 0.99), sp(sd * 0.075, 1.02), sp(sd * 0.075, 0.955)], INKC, `bw-bow${sd}`)),
        c.detail(ellipse(sp(0, 0.988)[0], sp(0, 0.988)[1], 0.016, 0.018, 8), INKC, "bw-knot"),
        // satin lapels with a sheen, a white pocket square
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.1, 1.04), sp(sd * 0.24, 0.97), sp(sd * 0.21, 0.86), sp(sd * 0.04, 0.42)], sat, `bw-lapel${sd}`, 0.01, 0)),
        c.detail(brush([sp(-0.21, 0.94), sp(-0.12, 0.66)], 0.012), mixHex(sat, "#FFFFFF", 0.3), "bw-sheen"),
        c.detail([sp(-0.2, 0.7), sp(-0.12, 0.7), sp(-0.15, 0.755), sp(-0.17, 0.74)], W, "bw-pocket", 0.006, 0),
        // one button at the waist, the fronts parting below it over the hips
        c.detail(ellipse(sp(0, 0.4)[0], sp(0, 0.4)[1], 0.014, 0.014, 8), sat, "bw-btn", 0.006),
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.1, 0.4), sp(sd * 0.205, 0.4), sp(sd * 0.215, 0.16), sp(sd * 0.225, -0.08), sp(sd * 0.04, -0.06), sp(0, 0.38)], sd > 0 ? mixHex(TUX, "#000000", 0.3) : TUX, `bw-hem${sd}`, 0.01, 1)),
        ...cuffs(c, W),
        ...boots(c, "#0E0E14", undefined, TUX_TROUSER),
      ];
    },
    top: (c, x) => [...drawHeroFront(c, heroFace(BRUCE_FACE, { ...x, glow: 0 }, "#A8DCFF", "#FFFFFF")), ...(x.item && !isSide(c) ? flute(c) : [])],
  },
  // Bruce years later (our own take on The Dark Knight Rises' opening): a dark sweater over a shirt, greying, a cane.
  bruceold: {
    h: 1.04,
    arms: [10, 14],
    stance: { legR: [8, 1], legL: [-7, -1] },
    look: { kind: "civ", torso: "#454857", arm: "#454857", fore: "#454857", hand: BRUCE_FACE.skin, leg: "#2C2E38", shin: "#2C2E38", foot: "#1E1A18", skin: BRUCE_FACE.skin, hair: BRUCE_FACE.skin, hairStyle: "bald", build: 1.02, shade: "#10121C", ...HEAD_FIT },
    gc: "#A8DCFF",
    over: (c) => {
      const sp = c.S.sp;
      const SW = "#454857";
      return [
        torsoShade(c, SW, "#10121C"),
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.015, 1.045), sp(sd * 0.12, 1.035), sp(sd * 0.085, 0.95)], "#C8D4E4", `bo-col${sd}`, 0.008, 0)),
        c.detail(band(c, 0.03, 0.12), mixHex(SW, "#10121C", 0.25), "bo-rib", 0.008),
        ...[-0.12, -0.06, 0, 0.06, 0.12].map((dx, i) => c.stroke([sp(dx, 0.11), sp(dx, 0.04)], 0.005, `bo-ribl${i}`, mixHex(SW, "#10121C", 0.5))),
        ...cuffs(c, mixHex(SW, "#10121C", 0.25)),
        ...boots(c, "#1E1A18", undefined, "#2C2E38"),
      ];
    },
    under: (c, x) => (x.item && !isSide(c) ? cane(c) : []),
    top: (c, x) => drawHeroFront(c, heroFace(BRUCE_OLD_FACE, { ...x, glow: 0 }, "#A8DCFF", "#FFFFFF")),
  },
  // Dr. Curt Connors (Amazing Spider-Man): the one-armed biologist. Lab coat over a blue shirt, brown slacks, the
  // empty right sleeve pinned up, brown hair. The Lizard below wears the same coat, torn.
  connors: {
    h: 0.94,
    arms: [8, 8],
    stance: { legR: [5, 1], legL: [-5, -1] },
    look: { kind: "civ", torso: COAT, arm: COAT, fore: COAT, hand: "#E6B28C", leg: "#5A3A86", shin: "#5A3A86", foot: "#2A1E16", skin: "#E6B28C", hair: "#E6B28C", hairStyle: "bald", build: 0.8, shade: "#3A4A66", noArmR: true },
    // the back of the coat hangs behind his legs, so between them you see the coat, not the room
    under: (c) => {
      if (isSide(c)) return [];
      const sp = c.S.sp;
      const r = coatKnee(c, 1);
      const l = coatKnee(c, -1);
      return [c.shape([sp(-0.2, 0.9), sp(0.2, 0.9), sp(0.236, 0.08), [r[0] + 0.16, r[1] + 0.04], [(r[0] + l[0]) / 2, (r[1] + l[1]) / 2 + 0.0], [l[0] - 0.16, l[1] + 0.04], sp(-0.236, 0.08)], COAT_SH, "cn-back", { smoothing: 1 })];
    },
    over: (c) => {
      const sp = c.S.sp;
      if (isSide(c)) return [];
      const sh = sp(0.215, 0.92);
      return [
        torsoShade(c, COAT, "#3A4A66"),
        c.detail([sp(-0.09, 1.03), sp(0.09, 1.03), sp(0.03, 0.56), sp(-0.03, 0.56)], "#7FA8D8", "cn-shirt", 0.01, 0),
        // the two fronts of the one coat: buttoned to the waist, open below, each hem swinging with its knee
        ...[-1, 1].flatMap((sd) => {
          const { hip } = c.S;
          const kn = coatKnee(c, sd);
          const hy = kn[1] + 0.03;
          const pts: Pt[] = [sp(sd * 0.03, 0.54), sp(sd * 0.2, 0.86), sp(sd * 0.222, 0.86), sp(sd * 0.214, 0.54), sp(sd * 0.222, 0.3), sp(sd * 0.236, 0.08), [kn[0] + sd * 0.16, hy + 0.01], [kn[0] + sd * 0.05, hy - 0.022], [hip[0] + (kn[0] - hip[0]) * 0.4 + sd * 0.012, hy - 0.01], sp(sd * 0.014, -0.02), sp(sd * 0.004, 0.3)];
          const fold = (a: number): Pt[] => [sp(sd * a, 0.1), [lerp(hip[0], kn[0], 0.5) + sd * (a + 0.02), (sp(0, 0.1)[1] + hy) / 2], [kn[0] + sd * (a - 0.05), hy + 0.01]];
          return [
            c.detail(pts, COAT, `cn-front${sd}`, 0.01, 1),
            ...(sd > 0 ? [c.detail([sp(0.16, 0.5), sp(0.214, 0.5), sp(0.23, 0.08), [kn[0] + 0.155, hy + 0.012], [kn[0] + 0.07, hy - 0.01], [lerp(hip[0], kn[0], 0.5) + 0.1, (sp(0, 0.1)[1] + hy) / 2], sp(0.15, 0.1)] as Pt[], COAT_SH, "cn-frontsh", 0, 1)] : []),
            c.stroke(fold(0.11), 0.006, `cn-fold${sd}`, "#AEB6C4"),
          ];
        }),
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.09, 1.04), sp(sd * 0.23, 0.97), sp(sd * 0.2, 0.86), sp(sd * 0.03, 0.54)], sd > 0 ? COAT_SH : COAT, `cn-lapel${sd}`, 0.01, 0)),
        ...[0.44, 0.28, 0.12].map((t, i) => c.detail(ellipse(sp(-0.03, t)[0], sp(-0.03, t)[1], 0.01, 0.01, 6), "#B8C0CC", `cn-btn${i}`, 0.005)),
        c.stroke([sp(-0.19, 0.76), sp(-0.19, 0.645), sp(-0.1, 0.645), sp(-0.1, 0.76)], 0.006, "cn-pocket", "#A8B0BC"),
        c.stroke([sp(-0.16, 0.8), sp(-0.16, 0.71)], 0.012, "cn-pen", "#2A2A2A"),
        // the empty right sleeve, folded up and pinned at the shoulder
        c.shape([[sh[0] - 0.02, sh[1] + 0.04], [sh[0] + 0.1, sh[1] + 0.0], [sh[0] + 0.11, sh[1] - 0.2], [sh[0] + 0.03, sh[1] - 0.24], [sh[0] - 0.03, sh[1] - 0.1]], COAT_SH, "cn-sleeve", { smoothing: 2 }),
        c.stroke([[sh[0] + 0.02, sh[1] - 0.2], [sh[0] + 0.1, sh[1] - 0.18]], 0.01, "cn-fold", "#9AA4B4"),
        c.detail(ellipse(sh[0] + 0.06, sh[1] - 0.03, 0.012, 0.012, 6), "#C8CCD8", "cn-pin", 0.005),
        cuffOf(c, "armL", "#7FA8D8"),
      ];
    },
    top: (c, x) => man(c, x, { skin: "#E6B28C", iris: "#4A3A2A", brow: "#5A3A22", hair: "part", hairColor: "#6A4426", jaw: 0.5, age: 0.4 }),
  },
  // The Lizard (Curt Connors changed): green scales, a pale belly, the torn lab coat over purple slacks, a long tail,
  // a reptile head with yellow slit eyes. Both arms (the change grows the lost one back). Bigger than Connors.
  lizard: {
    h: 1.12,
    arms: [22, 30],
    stance: { legR: [16, 10], legL: [-16, -10] },
    look: { kind: "civ", torso: "#3E8A3A", arm: "#3E8A3A", fore: "#3E8A3A", hand: "#3E8A3A", leg: "#5A3A86", shin: "#5A3A86", foot: "#3E8A3A", skin: "#3E8A3A", hair: "#3E8A3A", hairStyle: "bald", build: 1.3, shade: "#1E3A1A", ownHead: true },
    under: (c, x) => {
      const sp = c.S.sp;
      // the coat's back: one piece from the shoulders to the knees behind him, torn along the hem
      const kneeY = (c.S.legR.knee[1] + c.S.legL.knee[1]) / 2 + 0.06;
      const hem: Pt[] = [];
      for (let i = 0; i <= 9; i++) {
        const u = 0.44 - (i * 0.88) / 9;
        hem.push([c.S.hip[0] + u, kneeY - (i % 2 ? 0.1 : 0) - 0.04 * Math.sin(i * 2.3)]);
      }
      const back: Pt[] = [sp(0.24, 1.0), sp(0.3, 0.7), sp(0.36, 0.2), [c.S.hip[0] + 0.44, kneeY + 0.05], ...hem, [c.S.hip[0] - 0.44, kneeY + 0.05], sp(-0.36, 0.2), sp(-0.3, 0.7), sp(-0.24, 1.0)];
      // the tail: out from behind the hips, down to the floor, the tip curling and swaying
      const h = c.S.hip;
      const g = Math.min(c.S.legR.ankle[1], c.S.legL.ankle[1]);
      const sw = 0.06 * Math.sin(x.f / 9);
      const top: Pt[] = [[h[0] + 0.05, h[1] + 0.05], [h[0] + 0.45, h[1] - 0.35], [h[0] + 0.85, g + 0.1], [h[0] + 1.15 + sw, g + 0.02], [h[0] + 1.32 + sw, g + 0.12 + sw]];
      const bot: Pt[] = [[h[0] + 1.28 + sw, g + 0.07], [h[0] + 1.1 + sw, g - 0.04], [h[0] + 0.75, g + 0.0], [h[0] + 0.3, h[1] - 0.5], [h[0] - 0.08, h[1] - 0.12]];
      return isSide(c)
        ? [c.shape([...top, ...bot], "#3E8A3A", "lz-tail", { smoothing: 2 })]
        : [
            c.shape(back, COAT_SH, "lz-coatback", { smoothing: 1 }),
            c.shape([...top, ...bot], "#3E8A3A", "lz-tail", { smoothing: 2 }),
            c.detail([[h[0] + 0.3, h[1] - 0.45], [h[0] + 0.75, g + 0.03], [h[0] + 1.1 + sw, g - 0.01], [h[0] + 0.8, g + 0.06], [h[0] + 0.42, h[1] - 0.3]], "#B8C860", "lz-tailbelly", 0, 2),
          ];
    },
    over: (c) => {
      const sp = c.S.sp;
      if (isSide(c)) return [];
      const kneeY = (c.S.legR.knee[1] + c.S.legL.knee[1]) / 2 + 0.06;
      const scales = [0.85, 0.72, 0.6, 0.48, 0.36].flatMap((t, i) => [-0.07, 0.07].map((u) => c.stroke([sp(u - 0.04, t), sp(u, t - 0.04), sp(u + 0.04, t)], 0.008, `lz-sc${i}${u}`, "#2A6A2A")));
      // one front panel each side: shoulder, lapel, down past the hips to the knee, a torn hem, open over the belly
      const panel = (sd: number): Pt[] => {
        const hx = c.S.hip[0];
        const pts: Pt[] = [sp(sd * 0.1, 1.05), sp(sd * 0.26, 1.0), sp(sd * 0.29, 0.6), sp(sd * 0.32, 0.1), [hx + sd * 0.4, kneeY + 0.04]];
        for (let i = 1; i <= 4; i++) pts.push([hx + sd * (0.4 - i * 0.07), kneeY - (i % 2 ? 0.09 : 0.0) - 0.03 * Math.sin(i * 1.7 + sd)]);
        pts.push([hx + sd * 0.12, kneeY + 0.02], sp(sd * 0.13, -0.05), sp(sd * 0.12, 0.3), sp(sd * 0.13, 0.62), sp(sd * 0.2, 0.86));
        return pts;
      };
      // the sleeves are gone: the coat is torn at each shoulder in a ragged edge over the top of the arm
      const shoulder = (sd: number): React.ReactNode => {
        const p0 = sp(sd * 0.2, 1.02);
        const tips: Pt[] = [[0.1, 0.02], [0.16, -0.06], [0.12, -0.09], [0.15, -0.16], [0.08, -0.13], [0.05, -0.2], [0.0, -0.12]];
        return c.shape([p0, ...tips.map(([u, v]) => [p0[0] + sd * u, p0[1] + v] as Pt), sp(sd * 0.18, 0.84)], sd > 0 ? COAT_SH : COAT, `lz-shoulder${sd}`, { smoothing: 1 });
      };
      return [
        torsoShade(c, "#3E8A3A", "#1E3A1A"),
        c.detail([sp(-0.11, 0.98), sp(0.11, 0.98), sp(0.12, 0.3), sp(0.08, 0.0), sp(-0.08, 0.0), sp(-0.12, 0.3)], "#B8C860", "lz-belly", 0.008, 1),
        ...[0.8, 0.62, 0.44, 0.26].map((t, i) => c.stroke([sp(-0.1, t), sp(0.1, t)], 0.007, `lz-band${i}`, "#8A9A40")),
        ...scales,
        c.detail([sp(-0.13, 0.14), sp(0.13, 0.14), sp(0.13, 0.04), sp(-0.13, 0.04)], "#5A3A86", "lz-waist", 0.008, 2),
        ...[-1, 1].map((sd) => c.shape(panel(sd), sd > 0 ? COAT_SH : COAT, `lz-coat${sd}`, { smoothing: 1 })),
        ...[-1, 1].map((sd) => c.stroke([sp(sd * 0.12, 1.02), sp(sd * 0.2, 0.86), sp(sd * 0.14, 0.62)], 0.01, `lz-lapel${sd}`, "#9AA4B4")),
        c.shape([sp(-0.16, 1.0), sp(-0.12, 1.1), sp(0, 1.13), sp(0.12, 1.1), sp(0.16, 1.0), sp(0.1, 1.04), sp(0, 1.06), sp(-0.1, 1.04)], COAT_SH, "lz-collar", { smoothing: 1 }),
        shoulder(1),
        shoulder(-1),
      ];
    },
    top: (c, x) => {
      const H = c.H;
      const blink = x.L.blink > 0.5;
      const ang = x.mood === "angry" || x.expr === "shout" || x.expr === "grit";
      const wide = x.mood === "wide";
      const sad = x.mood === "sad";
      const g = x.L.gaze;
      const open = Math.max(x.expr === "shout" ? 0.11 : x.expr === "laugh" ? 0.07 : x.expr === "grit" ? 0.0 : wide ? 0.04 : 0.0, x.talk * 0.075);
      const G = "#3E8A3A", GD = "#2A6A2A", BELLY = "#C8D070";
      const eye = (sd: number) => {
        const ry = blink ? 0.008 : wide ? 0.05 : ang ? 0.026 : 0.036;
        return [
          c.detail(H(ellipse(sd * 0.135, 0.37, 0.05, ry, 14)), "#F2D23A", `lz-eye${sd}`, 0.012),
          blink ? null : c.detail(H(ellipse(sd * 0.135 + g[0] * 0.01, 0.37 + g[1] * 0.006, wide ? 0.006 : 0.01, ry * 0.85, 8)), "#140C08", `lz-pupil${sd}`, 0),
          // the brow ridge: down and in when angry, up when shocked, sagging when sad
          c.stroke(H(ang ? [[sd * 0.07, 0.395], [sd * 0.2, 0.43]] : wide ? [[sd * 0.08, 0.44], [sd * 0.19, 0.44]] : sad ? [[sd * 0.08, 0.425], [sd * 0.2, 0.395]] : [[sd * 0.08, 0.415], [sd * 0.2, 0.425]]), 0.032, `lz-ridge${sd}`, GD),
        ];
      };
      const jaw = -0.16 - open; // where the lower jaw's tip hangs
      return [
        c.shape(H([[-0.14, -0.12], [0.14, -0.12], [0.16, 0.1], [-0.16, 0.1]]), G, "lz-neck", { smoothing: 1 }),
        // lower jaw (drops when he roars), its pale throat
        c.shape(H([[-0.15, 0.1], [-0.12, -0.02], [-0.07, jaw + 0.03], [0, jaw], [0.07, jaw + 0.03], [0.12, -0.02], [0.15, 0.1]]), G, "lz-jaw", { smoothing: 2 }),
        c.detail(H([[-0.1, 0.06], [-0.07, jaw + 0.05], [0, jaw + 0.025], [0.07, jaw + 0.05], [0.1, 0.06]]), BELLY, "lz-throat", 0, 1),
        open > 0.01 ? c.detail(H([[-0.11, 0.04], [0, 0.0 - open * 0.2], [0.11, 0.04], [0.07, jaw + 0.06], [0, jaw + 0.04], [-0.07, jaw + 0.06]]), "#5A1820", "lz-maw", 0.01, 1) : null,
        open > 0.01 ? c.detail(H([[-0.05, jaw + 0.1], [0.05, jaw + 0.1], [0.03, jaw + 0.06], [-0.03, jaw + 0.06]]), "#C0505A", "lz-tongue", 0, 1) : null,
        // the skull and the long muzzle coming at us, narrowing to the nose
        c.shape(H([[-0.22, 0.3], [-0.21, 0.42], [-0.13, 0.5], [0, 0.52], [0.13, 0.5], [0.21, 0.42], [0.22, 0.3], [0.17, 0.2], [0.12, 0.06], [0.1, -0.06 + open * 0.3], [0.05, -0.12 + open * 0.5], [0, -0.13 + open * 0.5], [-0.05, -0.12 + open * 0.5], [-0.1, -0.06 + open * 0.3], [-0.12, 0.06], [-0.17, 0.2]]), G, "lz-skull", { smoothing: 2 }),
        c.detail(H([[-0.045, 0.24], [0.045, 0.24], [0.06, 0.0], [0.03, -0.1 + open * 0.5], [-0.03, -0.1 + open * 0.5], [-0.06, 0.0]]), mixHex(G, "#FFFFFF", 0.14), "lz-bridge", 0, 1),
        ...[-1, 1].map((sd) => c.detail(H(ellipse(sd * 0.025, -0.08 + open * 0.5, 0.012, 0.008, 6)), "#14200E", `lz-nostril${sd}`, 0)),
        // teeth along both sides of the muzzle, more of them showing when it opens
        ...[-1, 1].flatMap((sd) => [0.06, 0.0, -0.06].map((v, k) => c.detail(H([[sd * (0.112 - k * 0.012), v + 0.012 + open * 0.2 * k], [sd * (0.1 - k * 0.012), v + 0.012 + open * 0.2 * k], [sd * (0.106 - k * 0.012), v - 0.025 + open * 0.2 * k]]), "#F4F0E0", `lz-tooth${sd}${k}`, 0.004))),
        ...eye(-1),
        ...eye(1),
        ...[[-0.1, 0.47], [0, 0.49], [0.1, 0.47], [-0.17, 0.3], [0.17, 0.3], [-0.08, 0.14], [0.08, 0.14]].map(([u, v], i) => c.detail(H(ellipse(u, v, 0.02, 0.013, 6)), GD, `lz-spot${i}`, 0)),
      ].filter(Boolean) as React.ReactNode[];
    },
  },
  // Morbius, the Living Vampire (his first look, 1971): chalk-white skin, black hair swept back, red eyes, a dark blue
  // bodysuit open in a deep V down the chest, a tall flared collar lined in red, fangs. Lean and tall.
  morbius: {
    h: 1.08,
    arms: [10, 10],
    stance: { legR: [7, 2], legL: [-7, -2] },
    look: { kind: "civ", torso: "#1E3FA0", arm: "#1E3FA0", fore: "#1E3FA0", hand: "#E6E2EA", leg: "#1E3FA0", shin: "#1E3FA0", foot: "#142A70", skin: "#E6E2EA", hair: "#E6E2EA", hairStyle: "bald", build: 0.8, shade: "#0E1A48" },
    gc: "#E0303A",
    over: (c) => {
      const sp = c.S.sp;
      if (isSide(c)) return [];
      return [
        torsoShade(c, "#1E3FA0", "#0E1A48"),
        // the deep V of bare chest, down to the belt
        c.detail([sp(-0.12, 1.02), sp(0.12, 1.02), sp(0.02, 0.3), sp(-0.02, 0.3)], "#E6E2EA", "mb-chest", 0.01, 0),
        c.stroke([sp(-0.05, 0.75), sp(0, 0.72), sp(0.05, 0.75)], 0.008, "mb-ribs", "#B8B0C4"),
        // the collar: tall, flared out behind the head, red inside
        ...[-1, 1].map((sd) => c.shape([sp(sd * 0.05, 1.04), sp(sd * 0.2, 1.0), [sp(sd * 0.36, 1.0)[0], sp(0, 1.0)[1] + 0.5], [sp(sd * 0.18, 1.0)[0], sp(0, 1.0)[1] + 0.42], sp(sd * 0.07, 1.12)], "#B01E2E", `mb-collar${sd}`, { smoothing: 1 })),
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.2, 1.0), [sp(sd * 0.36, 1.0)[0], sp(0, 1.0)[1] + 0.5], [sp(sd * 0.31, 1.0)[0], sp(0, 1.0)[1] + 0.45], sp(sd * 0.22, 0.98)], "#1E3FA0", `mb-collarout${sd}`, 0, 1)),
        c.detail([sp(-0.2, 0.2), sp(0.2, 0.2), sp(0.2, 0.12), sp(-0.2, 0.12)], "#B01E2E", "mb-belt", 0.008, 1),
        ...cuffs(c, "#B01E2E"),
      ];
    },
    top: (c, x) => [
      ...man(c, x, { skin: "#E6E2EA", iris: "#C0202A", brow: "#14101A", hair: "swept", hairColor: "#14101A", jaw: 0.35, age: 0.2 }),
      ...[-1, 1].map((sd) => c.detail(c.H([[sd * 0.028, 0.082], [sd * 0.05, 0.082], [sd * 0.039, 0.045]]), "#F6F4F0", `mb-fang${sd}`, 0.005)),
      // the bat nose: flattened, wide, nostrils turned up; hollow cheeks under the cheekbones
      c.detail(c.H([[-0.03, 0.17], [0.03, 0.17], [0.038, 0.148], [0, 0.14], [-0.038, 0.148]]), "#DAD4E2", "mb-nose", 0, 1),
      ...[-1, 1].map((sd) => c.stroke(c.H([[sd * 0.014, 0.152], [sd * 0.03, 0.156]]), 0.006, `mb-nostril${sd}`, "#8A7A90")),
      ...[-1, 1].map((sd) => c.stroke(c.H([[sd * 0.12, 0.2], [sd * 0.1, 0.12], [sd * 0.085, 0.07]]), 0.01, `mb-cheek${sd}`, "#B4ACC0")),
    ],
  },
  // A doctor: white coat to mid-thigh over a blue shirt and tie, a stethoscope round the neck, pens in the pocket.
  doctor: {
    h: 0.98,
    arms: [8, 8],
    stance: { legR: [6, 1], legL: [-6, -1] },
    look: { kind: "civ", torso: COAT, arm: COAT, fore: COAT, hand: DOC_FACE.skin, leg: "#3A3E4E", shin: "#3A3E4E", foot: "#1E1A18", skin: DOC_FACE.skin, hair: DOC_FACE.skin, hairStyle: "bald", build: 0.9, shade: "#3A4A66", ...HEAD_FIT },
    gc: "#A8DCFF",
    over: (c) => {
      const sp = c.S.sp;
      const tube = "#23252E";
      return [
        torsoShade(c, COAT, "#3A4A66"),
        // the shirt and tie in the coat's V
        c.detail([sp(-0.09, 1.03), sp(0.09, 1.03), sp(0.03, 0.56), sp(-0.03, 0.56)], "#9CC0E8", "dc-shirt", 0.01, 0),
        c.detail([sp(-0.022, 1.0), sp(0.022, 1.0), sp(0.028, 0.68), sp(0, 0.62), sp(-0.028, 0.68)], "#2A3A6A", "dc-tie", 0.008, 1),
        // lapels, and the coat fronts hanging past the hips to mid-thigh
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.09, 1.04), sp(sd * 0.23, 0.97), sp(sd * 0.2, 0.86), sp(sd * 0.03, 0.54)], sd > 0 ? COAT_SH : COAT, `dc-lapel${sd}`, 0.01, 0)),
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.03, 0.54), sp(sd * 0.212, 0.54), sp(sd * 0.225, 0.12), sp(sd * 0.245, -0.4), sp(sd * 0.012, -0.38), sp(sd * 0.004, 0.12)], sd > 0 ? COAT_SH : COAT, `dc-front${sd}`, 0.01, 1)),
        ...[0.44, 0.28, 0.12].map((t, i) => c.detail(ellipse(sp(-0.03, t)[0], sp(-0.03, t)[1], 0.01, 0.01, 6), "#B8C0CC", `dc-btn${i}`, 0.005)),
        // breast pocket with two pens, hip pockets
        c.detail([sp(-0.19, 0.76), sp(-0.1, 0.76), sp(-0.1, 0.64), sp(-0.19, 0.64)], COAT_SH, "dc-pocket", 0.007, 0),
        c.stroke([sp(-0.165, 0.81), sp(-0.165, 0.71)], 0.012, "dc-pen1", "#2A5AB8"),
        c.stroke([sp(-0.135, 0.8), sp(-0.135, 0.71)], 0.012, "dc-pen2", "#B82A2A"),
        ...[-1, 1].map((sd) => c.detail([sp(sd * 0.09, 0.04), sp(sd * 0.2, 0.04), sp(sd * 0.205, -0.1), sp(sd * 0.095, -0.1)], COAT_SH, `dc-hip${sd}`, 0.007, 0)),
        // the stethoscope: round the back of the neck, both tubes down the front, the chest piece
        c.stroke([sp(-0.11, 1.02), sp(-0.125, 0.86), sp(-0.105, 0.66)], 0.016, "dc-st1", tube),
        c.stroke([sp(0.11, 1.02), sp(0.125, 0.86), sp(0.1, 0.72)], 0.016, "dc-st2", tube),
        c.detail(ellipse(sp(-0.104, 0.63)[0], sp(-0.104, 0.63)[1], 0.03, 0.03, 12), "#C8CCD8", "dc-bell", 0.008),
        c.detail(ellipse(sp(0.1, 0.7)[0], sp(0.1, 0.7)[1], 0.014, 0.014, 8), "#C8CCD8", "dc-ear", 0.006),
        ...cuffs(c, "#9CC0E8"),
        ...boots(c, "#1E1A18", undefined, "#3A3E4E"),
      ];
    },
    top: (c, x) => drawHeroFront(c, heroFace(DOC_FACE, { ...x, glow: 0 }, "#A8DCFF", "#FFFFFF")),
  },
  // Party guests (our own). A: dark hair, a red evening gown, gold earrings.
  guestA: {
    h: 0.93,
    arms: [10, 12],
    stance: { legR: [5, 0], legL: [-5, 0] },
    look: { kind: "civ", torso: GUEST_A_FACE.skin, arm: GUEST_A_FACE.skin, fore: GUEST_A_FACE.skin, hand: GUEST_A_FACE.skin, leg: GUEST_A_FACE.skin, shin: GUEST_A_FACE.skin, foot: "#3A0A12", skin: GUEST_A_FACE.skin, hair: GUEST_A_FACE.skin, hairStyle: "bald", build: 0.74, shade: "#5A1A2A", ...HEAD_FIT },
    over: (c) => gown(c, "#B8182E", "ga-gown"),
    top: (c, x) => [...ladyFace(c, x, GUEST_A_FACE, "#C0182E", "#F2C230"), ...(x.item && !isSide(c) ? flute(c) : [])],
  },
  // B: an older man, white hair and beard, a white dinner jacket.
  guestB: {
    h: 1.0,
    arms: [10, 12],
    stance: { legR: [7, 1], legL: [-7, -1] },
    look: { kind: "civ", torso: "#ECE6DA", arm: "#ECE6DA", fore: "#ECE6DA", hand: GUEST_B_FACE.skin, leg: TUX_TROUSER, shin: TUX_TROUSER, foot: "#0E0E14", skin: GUEST_B_FACE.skin, hair: GUEST_B_FACE.skin, hairStyle: "bald", build: 1.1, shade: "#4A4458", ...HEAD_FIT },
    over: (c) => dinnerJacket(c, "#ECE6DA", "#D8D0C0", TUX_TROUSER),
    top: (c, x) => [...drawHeroFront(c, heroFace(GUEST_B_FACE, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF")), ...(x.item && !isSide(c) ? flute(c) : [])],
  },
  // C: blonde, an emerald gown, pearls.
  guestC: {
    h: 0.92,
    arms: [12, 10],
    stance: { legR: [4, 0], legL: [-6, 0] },
    look: { kind: "civ", torso: GUEST_C_FACE.skin, arm: GUEST_C_FACE.skin, fore: GUEST_C_FACE.skin, hand: GUEST_C_FACE.skin, leg: GUEST_C_FACE.skin, shin: GUEST_C_FACE.skin, foot: "#0E3A2A", skin: GUEST_C_FACE.skin, hair: GUEST_C_FACE.skin, hairStyle: "bald", build: 0.72, shade: "#1A3A3A", ...HEAD_FIT },
    over: (c) => [
      ...gown(c, "#14845A", "gc-gown"),
      ...[-0.09, -0.06, -0.03, 0, 0.03, 0.06, 0.09].map((u, i) => {
        const [px, py] = c.S.sp(u, 0.95 + 5.5 * u * u);
        return c.detail(ellipse(px, py, 0.014, 0.014, 8), "#F6F2EA", `gc-pearl${i}`, 0.005);
      }),
    ],
    top: (c, x) => [...ladyFace(c, x, GUEST_C_FACE, "#C83A4A", "#F6F2EA"), ...(x.item && !isSide(c) ? flute(c) : [])],
  },
  // D: a maroon velvet dinner jacket with black satin lapels.
  guestD: {
    h: 1.03,
    arms: [10, 12],
    stance: { legR: [8, 1], legL: [-7, -1] },
    look: { kind: "civ", torso: "#6A1A2A", arm: "#6A1A2A", fore: "#6A1A2A", hand: GUEST_D_FACE.skin, leg: TUX_TROUSER, shin: TUX_TROUSER, foot: "#0E0E14", skin: GUEST_D_FACE.skin, hair: GUEST_D_FACE.skin, hairStyle: "bald", build: 1.02, shade: "#1A0610", ...HEAD_FIT },
    over: (c) => dinnerJacket(c, "#6A1A2A", "#1A1418", TUX_TROUSER),
    top: (c, x) => [...drawHeroFront(c, heroFace(GUEST_D_FACE, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF")), ...(x.item && !isSide(c) ? flute(c) : [])],
  },
  // E: dark curls, a navy gown, silver earrings (background guest).
  guestE: {
    h: 0.95,
    arms: [10, 12],
    stance: { legR: [5, 0], legL: [-5, 0] },
    look: { kind: "civ", torso: GUEST_E_FACE.skin, arm: GUEST_E_FACE.skin, fore: GUEST_E_FACE.skin, hand: GUEST_E_FACE.skin, leg: GUEST_E_FACE.skin, shin: GUEST_E_FACE.skin, foot: "#10142A", skin: GUEST_E_FACE.skin, hair: GUEST_E_FACE.skin, hairStyle: "bald", build: 0.76, shade: "#1A1A3A", ...HEAD_FIT },
    over: (c) => gown(c, "#22306A", "ge-gown"),
    top: (c, x) => [...ladyFace(c, x, GUEST_E_FACE, "#8A2A3A", "#E8ECF4"), ...(x.item && !isSide(c) ? flute(c) : [])],
  },
  // F: grey slicked hair, a black dinner jacket (background guest).
  guestF: {
    h: 1.01,
    arms: [10, 12],
    stance: { legR: [7, 1], legL: [-7, -1] },
    look: { kind: "civ", torso: "#1E1E28", arm: "#1E1E28", fore: "#1E1E28", hand: GUEST_F_FACE.skin, leg: TUX_TROUSER, shin: TUX_TROUSER, foot: "#0E0E14", skin: GUEST_F_FACE.skin, hair: GUEST_F_FACE.skin, hairStyle: "bald", build: 0.98, shade: "#0A0A12", ...HEAD_FIT },
    over: (c) => dinnerJacket(c, "#1E1E28", "#0C0C12", TUX_TROUSER),
    top: (c, x) => [...drawHeroFront(c, heroFace(GUEST_F_FACE, { ...x, glow: 0 }, "#FFFFFF", "#FFFFFF")), ...(x.item && !isSide(c) ? flute(c) : [])],
  },
  // Spider-Man in the classic red and blue: webbed red mask, chest, arms and boots, blue sides and legs.
  spidey: {
    h: 0.97,
    arms: [10, 10],
    stance: { legR: [7, 1], legL: [-7, -1] },
    look: { kind: "civ", torso: SP_BLUE, arm: SP_RED, fore: SP_RED, hand: SP_RED, leg: SP_BLUE, shin: SP_RED, foot: SP_RED, skin: SP_RED, hair: SP_RED, hairStyle: "bald", build: 0.98, ...HEAD_FIT },
    gc: "#F8FAFF",
    over: (c) => spClassic(c),
    top: (c, x) => spHead(c, x, SP_MASKS.classic, SP_RED),
  },
  // The Scarlet Spider (Ben Reilly, Peter's clone): the red suit under a sleeveless blue hoodie.
  scarlet: {
    h: 0.98,
    arms: [10, 10],
    stance: { legR: [8, 1], legL: [-8, -1], toeR: 0.4, toeL: -0.4 },
    look: { kind: "civ", torso: SC_RED, arm: SC_RED, fore: SC_RED, hand: SC_RED, leg: SC_RED, shin: SC_RED, foot: SC_RED, skin: SC_RED, hair: SC_RED, hairStyle: "bald", build: 1.0, shade: "#4A0A20", rich: true, ...HEAD_FIT },
    gc: "#F8FAFF",
    under: (c) => (isSide(c) ? [] : [c.shape([c.S.sp(-0.21, 0.96), c.S.sp(-0.2, 1.1), c.S.sp(-0.1, 1.2), c.S.sp(0, 1.22), c.S.sp(0.1, 1.2), c.S.sp(0.2, 1.1), c.S.sp(0.21, 0.96)], SC_BLUE_D, "sc-hood", { smoothing: 1 })]),
    over: (c) => (isSide(c) ? [] : scarletSuit(c)),
    top: (c, x) => spHead(c, x, SC_MASK, SC_RED),
    side: { top: (c, x) => spHeadSide(c, x, SC_MASK, SC_RED) },
  },
  // Spider-Man Noir (Peter Parker in the Great Depression): his uncle's airman gear, all black, a long coat that hangs with the legs.
  noir: {
    h: 1.0,
    arms: [9, 9],
    stance: { legR: [7, 1], legL: [-7, -1], toeR: 0.4, toeL: -0.4 },
    look: { kind: "civ", torso: "#262833", arm: NR_COAT, fore: NR_COAT, hand: "#34374A", leg: "#555A70", shin: "#1A1B22", foot: "#1A1B22", skin: NR, hair: NR, hairStyle: "bald", build: 1.0, shade: "#05030C", rich: true, ...HEAD_FIT },
    gc: "#E9EEF5",
    under: (c, x) => {
      if (isSide(c)) return [];
      const sp = c.S.sp;
      const w = 0.1 * x.wind + 0.012 * x.L.sway;
      const R = legOn(c, 1);
      const G = legOn(c, -1);
      const hr = along(R.knee, R.ankle, 0.5);
      const hl = along(G.knee, G.ankle, 0.5);
      return [c.shape([sp(-0.22, 0.92), sp(0.22, 0.92), sp(0.26, 0.08), [R.knee[0] + 0.18 + w * 0.5, R.knee[1]], [hr[0] + 0.2 + w, hr[1]], [(hr[0] + hl[0]) / 2 + w, (hr[1] + hl[1]) / 2 + 0.02], [hl[0] - 0.2 + w, hl[1]], [G.knee[0] - 0.18 + w * 0.5, G.knee[1]], sp(-0.26, 0.08)], NR_D, "nr-back", { smoothing: 1 })];
    },
    over: (c, x) => {
      if (isSide(c)) return [];
      const sp = c.S.sp;
      const w = 0.1 * x.wind + 0.012 * x.L.sway;
      const out: React.ReactNode[] = [torsoShade(c, "#262833", "#05030C"), ...depthPass(c, "#262833", "#555A70", "#1A1B22", NR_COAT, NR_COAT, "#05030C"), ...boots(c, "#1A1B22")];
      out.push(c.detail([sp(-0.085, 1.05), sp(0.085, 1.05), sp(0.06, 0.93), sp(-0.06, 0.93)], "#565B70", "nr-neck", 0.01, 1));
      for (const [i, t] of [0.78, 0.62, 0.46, 0.3].entries()) for (const sd of [-1, 1]) out.push(c.detail(ellipse(sp(sd * 0.045, t)[0], sp(sd * 0.045, t)[1], 0.012, 0.012, 6), "#8E94A6", `nr-b${i}${sd}`, 0.005));
      out.push(c.detail(band(c, 0.06, 0.16), "#4A3A2E", "nr-belt", 0.01), c.detail([sp(-0.035, 0.175), sp(0.035, 0.175), sp(0.035, 0.045), sp(-0.035, 0.045)], "#9AA0B2", "nr-buckle", 0.008, 0));
      for (const sd of [-1, 1]) {
        // one front of the open coat: from the lapel to mid-shin, its hem swinging with that leg
        const leg = legOn(c, sd);
        const kn = leg.knee;
        const hm = along(kn, leg.ankle, 0.5);
        out.push(
          c.detail([sp(sd * 0.1, 1.03), sp(sd * 0.23, 0.96), sp(sd * 0.238, 0.5), sp(sd * 0.255, 0.08), [kn[0] + sd * 0.18 + w * 0.5, kn[1]], [hm[0] + sd * 0.19 + w, hm[1]], [hm[0] - sd * 0.02 + w, hm[1] - 0.02], [kn[0] - sd * 0.01 + w * 0.4, kn[1]], sp(sd * 0.105, 0.08), sp(sd * 0.085, 0.5)], sd > 0 ? mixHex(NR_COAT, "#05030C", 0.35) : NR_COAT, `nr-front${sd}`, 0.011, 1),
          c.stroke([sp(sd * 0.18, 0.1), [kn[0] + sd * 0.1 + w * 0.5, kn[1]], [hm[0] + sd * 0.1 + w, hm[1] + 0.01]], 0.006, `nr-fold${sd}`, sd > 0 ? "#08090D" : "#4A4E60"),
          // a light along the coat's open edge, so the black coat has a shape
          c.stroke([sp(sd * 0.088, 0.5), sp(sd * 0.106, 0.08), [kn[0] - sd * 0.006 + w * 0.4, kn[1]], [hm[0] - sd * 0.014 + w, hm[1] - 0.012]], 0.007, `nr-edge${sd}`, sd > 0 ? "#565B70" : "#8A90A8"),
          c.detail([sp(sd * 0.085, 1.05), sp(sd * 0.235, 0.98), sp(sd * 0.2, 0.84), sp(sd * 0.07, 0.6)], sd > 0 ? "#2C2F3E" : "#555A72", `nr-lapel${sd}`, 0.01, 0),
        );
      }
      return out;
    },
    top: (c, x) => noirHead(c, x),
  },
  // Spider-Man 2099 (Miguel O'Hara): dark blue and red, forearm fins, talons, a light web cape (`item` false takes it off).
  s2099: {
    h: 1.0,
    arms: [11, 11],
    stance: { legR: [8, 1], legL: [-8, -1], toeR: 0.4, toeL: -0.4 },
    look: { kind: "civ", torso: N9, arm: N9, fore: N9, hand: N9, leg: N9, shin: N9, foot: N9, skin: N9, hair: N9, hairStyle: "bald", build: 1.03, shade: "#05030C", rich: true, claws: "#EEF1F8", ...HEAD_FIT },
    gc: N9_RED,
    under: (c, x) => (x.item && !isSide(c) ? n9Cape(c, x) : []),
    over: (c) => (isSide(c) ? [] : n9Suit(c)),
    top: (c, x) => spHead(c, x, N9_MASK, N9),
    side: { top: (c, x) => spHeadSide(c, x, N9_MASK, N9) },
  },
  // The black suit (the alien one): all black, a big white spider, white eyes. `wind` 0..1 grows its living tendrils.
  // Ben Reilly once Peter let him be Spider-Man: the suit with the big spider across the chest (the costume of the day he died).
  benspidey: {
    h: 0.98,
    arms: [10, 10],
    stance: { legR: [8, 1], legL: [-8, -1] },
    look: { kind: "civ", torso: SP_BLUE, arm: SP_RED, fore: SP_BLUE, hand: SP_RED, leg: SP_BLUE, shin: SP_RED, foot: SP_RED, skin: SP_RED, hair: SP_RED, hairStyle: "bald", build: 1.0, rich: true, ...HEAD_FIT },
    gc: "#F8FAFF",
    over: (c) => (isSide(c) ? [] : [...spClassic(c), ...spider(c, c.S.sp(0, 0.66), 0.31, "#0E0C14", "bs-spider")]),
    top: (c, x) => spHead(c, x, SP_MASKS.classic, SP_RED),
  },
  // Peter Parker in the red and blue suit with his mask off (the day Ben died he was back in it): his own face, a red collar.
  peterspidey: {
    h: 0.97,
    arms: [10, 10],
    stance: { legR: [7, 1], legL: [-7, -1] },
    look: { kind: "civ", torso: SP_BLUE, arm: SP_RED, fore: SP_RED, hand: SP_RED, leg: SP_BLUE, shin: SP_RED, foot: SP_RED, skin: PETER_FACE.skin, hair: PETER_FACE.skin, hairStyle: "bald", build: 0.98, rich: true, ...HEAD_FIT },
    over: (c) => (isSide(c) ? [] : [...spClassic(c), c.detail([c.S.sp(-0.1, 1.0), c.S.sp(0.1, 1.0), c.S.sp(0.085, 1.075), c.S.sp(-0.085, 1.075)], SP_RED, "ps-collar", 0.008, 1)]),
    top: (c, x) => drawHeroFront(c, { ...heroFace(PETER_FACE, { ...x, glow: 0 }, "#A8DCFF", "#FFFFFF"), rich: true }),
  },
  // Peter Parker out of the suit: brown hair, a tan jacket over a white shirt, jeans.
  peter: civ(PETER_FACE, { jk: "#B08A56", shirt: "#F2EEE6", legs: "#3A4A78", shoes: "#5A3A22", build: 0.9 }),
  // Peter in the thirties, before the bite: shirt sleeves, a brown waistcoat, a flat cap.
  peternoir: civ(PETER_FACE, {
    jk: "#6A4A34", shirt: "#E6DCC8", legs: "#4A4640", shoes: "#2A1E18", vest: true, build: 0.84, h: 0.94,
    head: (c) => [c.shape(c.H([[-0.2, 0.4], [-0.17, 0.5], [-0.06, 0.56], [0.08, 0.56], [0.18, 0.5], [0.21, 0.4]]), "#5A5048", "pn-cap", { smoothing: 1 }), c.detail(c.H([[-0.24, 0.4], [0.2, 0.4], [0.16, 0.36], [-0.3, 0.35]]), "#3E3630", "pn-peak", 0.008, 1)],
  }),
  // Aunt May of the thirties: grey hair, a plum dress to the shins, a cream shawl collar. Short.
  may: civ(MAY_FACE, {
    jk: "#6A3A5A", shirt: "#E8DCC8", legs: "#CDAE98", shoes: "#2A1E22", skirt: "#6A3A5A", h: 0.86, build: 0.74,
    head: (c) => [c.shape(ellipse(c.H([[0, 0.56]])[0][0], c.H([[0, 0.56]])[0][1], 0.07, 0.055, 12), "#C8C8D2", "may-bun", { smoothing: 1 })],
  }),
  // The Vulture of the thirties: bald, grey skin, pointed ears, teeth, a long black coat. Tall and thin.
  vulture: civ(VULT_FACE, { jk: "#1E2026", shirt: "#3A3E48", legs: "#17181C", shoes: "#0E0E12", long: true, h: 1.07, build: 0.78, head: fangs }),
  // The Green Goblin: green skin, pointed ears, a purple cap with a tail, purple tunic, gloves and boots, a satchel strap.
  goblin: {
    h: 1.0,
    arms: [12, 12],
    stance: { legR: [10, 2], legL: [-10, -2] },
    look: { kind: "civ", torso: "#6A2E9A", arm: "#6FAE46", fore: "#6A2E9A", hand: "#6A2E9A", leg: "#6FAE46", shin: "#6A2E9A", foot: "#6A2E9A", skin: GOB_FACE.skin, hair: GOB_FACE.skin, hairStyle: "bald", build: 0.96, shade: "#1E0A30", rich: true, ...HEAD_FIT },
    over: (c) => {
      if (isSide(c)) return [];
      const sp = c.S.sp;
      return [
        torsoShade(c, "#6A2E9A", "#1E0A30"),
        c.detail([sp(-0.2, 0.2), sp(0.2, 0.2), sp(0.24, -0.02), sp(0.12, -0.1), sp(0, -0.02), sp(-0.12, -0.1), sp(-0.24, -0.02)], "#58248A", "gb-hem", 0.01, 0),
        c.stroke([sp(-0.19, 1.0), sp(0.16, 0.2)], 0.03, "gb-strap", "#8A5A2A"),
        c.detail([sp(0.1, 0.26), sp(0.27, 0.26), sp(0.28, 0.02), sp(0.11, 0.02)], "#A8702E", "gb-bag", 0.01, 1),
        ...boots(c, "#6A2E9A", "#58248A", "#6FAE46"),
      ];
    },
    top: (c, x) => [
      ...drawHeroFront(c, { ...heroFace(GOB_FACE, { ...x, glow: 0 }, "#F4D21E", "#FFFFFF"), rich: true }),
      ...(isSide(c) ? [] : [
        c.shape(c.H([[-0.2, 0.36], [-0.18, 0.47], [-0.09, 0.54], [0.02, 0.56], [0.12, 0.53], [0.19, 0.46], [0.2, 0.36], [0.1, 0.4], [0, 0.415], [-0.1, 0.4]]), "#6A2E9A", "gb-cap", { smoothing: 1 }),
        c.shape(c.H([[0.08, 0.53], [0.2, 0.6], [0.31, 0.56], [0.36, 0.46], [0.3, 0.5], [0.2, 0.5], [0.14, 0.47]]), "#58248A", "gb-tail", { smoothing: 1 }),
        ...fangs(c, x),
      ]),
    ],
  },
  // Miguel O'Hara, the geneticist: dark spiked hair, a white lab coat over a teal shirt. `miguel2` is the man who walks out of the
  // tank: the same, with fangs and a talon on every finger.
  miguel: civ(MIG_FACE, { jk: COAT, shirt: "#2A7A7A", legs: "#2E3440", shoes: "#16161A", long: true, build: 0.98 }),
  miguel2: { ...civ(MIG_FACE, { jk: COAT, shirt: "#2A7A7A", legs: "#2E3440", shoes: "#16161A", long: true, build: 0.98, head: fangs }), look: { ...civ(MIG_FACE, { jk: COAT, shirt: "#2A7A7A", legs: "#2E3440", shoes: "#16161A", long: true, build: 0.98 }).look, claws: "#F2F0E8" } },
  // Tyler Stone, who runs the company: grey hair swept back, a charcoal suit, an amber tie. Broad.
  stone: civ(STONE_FACE, { jk: "#34363E", shirt: "#E8E6E0", legs: "#34363E", shoes: "#141418", tie: "#D8902A", h: 1.03, build: 1.06 }),
  // Aaron Delgato, Miguel's supervisor: bald, a beard, dark glasses, a lab coat over a rust shirt. Short and heavy.
  delgato: civ(DELG_FACE, { jk: COAT, shirt: "#A8502E", legs: "#3A3A44", shoes: "#16161A", long: true, h: 0.92, build: 1.1 }),
  symbiote: {
    h: 0.97,
    arms: [10, 10],
    stance: { legR: [7, 1], legL: [-7, -1] },
    look: { kind: "civ", torso: SP_BLACK, arm: SP_BLACK, fore: SP_BLACK, hand: SP_BLACK, leg: SP_BLACK, shin: SP_BLACK, foot: SP_BLACK, skin: SP_BLACK, hair: SP_BLACK, hairStyle: "bald", build: 1.0, shade: "#05030C", ...HEAD_FIT },
    gc: "#F8FAFF",
    under: (c, x) => {
      const k = Math.max(0, Math.min(1.4, x.wind));
      if (k < 0.03) return [];
      const sp = c.S.sp;
      const roots: [Pt, number, number, number][] = [[sp(-0.26, 0.9), 152, 0.75, 1], [sp(0.26, 0.9), 28, 0.8, 2], [sp(-0.2, 0.55), 188, 0.62, 3], [sp(0.2, 0.55), -8, 0.66, 4], [sp(-0.14, 1.0), 112, 0.7, 5], [sp(0.14, 1.0), 66, 0.72, 6], [sp(-0.17, 0.12), 215, 0.55, 7], [sp(0.17, 0.12), -35, 0.58, 8]];
      return roots.map(([p, deg, len, sd]) => c.shape(tendril(p, deg, len * k, 0.06 * Math.min(1, k * 2), x.f, sd), SP_BLACK, `bk-t${sd}`, { smoothing: 1 }));
    },
    over: (c) => spBlack(c),
    top: (c, x) => spHead(c, x, SP_MASKS.black, SP_BLACK),
    side: {
      top: (c, x) => spHeadSide(c, x, SP_MASKS.black, SP_BLACK),
    },
  },
  // Bag-Man: a spare Fantastic Four suit and a paper bag over the head.
  bagman: {
    h: 0.97,
    arms: [8, 8],
    stance: { legR: [6, 1], legL: [-6, -1] },
    look: { ...FOUR, skin: SKIN, hair: SKIN, hairStyle: "bald", build: 0.92, ...HEAD_FIT },
    mood: "sad",
    over: (c) => four(c),
    top: (c, x) => [...bagHead(c, x), ...ffCollar(c)],
    side: {
      far: (c) => bootOf(c, "legL", dim("#1E3A6A"), dim("#F4F4FA")),
      over: (c) => {
        const d = tp(c, 0.8, 0.72);
        return [
          ...sideShade(c, "#4A8AD8"),
          c.detail(band(c, 0.955, 1.04), "#F4F4FA", "s-collar", 0.012),
          c.detail(ellipse(d[0], d[1], 0.055, 0.1, 14), "#F4F4FA", "s-disc", 0.014),
          c.stroke([[d[0] + 0.012, d[1] - 0.06], [d[0] + 0.012, d[1] + 0.06], [d[0] - 0.026, d[1] - 0.015], [d[0] + 0.03, d[1] - 0.015]], 0.02, "s-4", "#2A5AB0"),
          c.detail(band(c, 0.06, 0.16), "#1E3A6A", "s-belt", 0.012),
          ...bootOf(c, "legR", "#1E3A6A", "#F4F4FA"),
        ];
      },
      top: (c, x) => bagHeadSide(c, x),
      last: (c) => [c.detail(band(c, 0.965, 1.075), "#F4F4FA", "s-collar2", 0.012), cuffOf(c, "armR", "#F4F4FA")],
    },
  },
  // The silver Spider-Armor: heavy plates, a black spider on the chest. `wind` 0..1 dents and cracks it.
  spiderarmor: {
    h: 1.0,
    arms: [16, 16],
    stance: { legR: [9, 1], legL: [-9, -1] },
    look: { kind: "civ", torso: SP_STEEL, arm: SP_STEEL, fore: SP_STEEL, hand: "#4E5A78", leg: SP_STEEL, shin: SP_STEEL, foot: SP_STEEL_D, skin: SP_STEEL, hair: SP_STEEL, hairStyle: "bald", build: 1.14, shade: "#1A2040", ...HEAD_FIT },
    gc: "#F8FAFF",
    over: (c, x) => spArmor(c, x),
    top: (c, x) => spHead(c, x, SP_MASKS.armor, SP_STEEL_D),
  },
  // Cosmic Spider-Man in the Captain Universe suit: white head, shoulders, gloves and boots, a star field for the rest.
  cosmic: {
    h: 0.99,
    arms: [12, 12],
    stance: { legR: [8, 1], legL: [-8, -1] },
    look: { kind: "civ", torso: SP_NAVY, arm: SP_NAVY, fore: SP_WHITE, hand: SP_WHITE, leg: SP_NAVY, shin: SP_WHITE, foot: SP_WHITE, skin: SP_WHITE, hair: SP_WHITE, hairStyle: "bald", build: 1.02, shade: "#05030C", ...HEAD_FIT },
    gc: "#9FE0FF",
    over: (c, x) => spCosmic(c, x),
    top: (c, x) => spHead(c, x, SP_MASKS.cosmic, SP_WHITE),
    side: {
      far: (c) => bootOf(c, "legL", mixHex(SP_WHITE, "#3A4478", 0.4)),
      over: (c, x) => {
        const S = c.S;
        const out: React.ReactNode[] = [
          c.detail([tp(c, 0, 0.95), tp(c, 0.32, 0.97), tp(c, 0.4, 0.5), tp(c, 0.32, 0.04), tp(c, 0, 0.04), tp(c, 0, 0.5)], mixHex(SP_NAVY, "#05030C", 0.45), "s-tsh", 0, 1),
          c.detail(band(c, 0.68, 1.03), SP_WHITE, "s-yoke", 0.011),
          c.detail([tp(c, 0, 1.0), tp(c, 0.3, 1.0), tp(c, 0.36, 0.69), tp(c, 0, 0.69)], SP_MASKS.cosmic.dk, "s-yokesh", 0, 1),
          ...bootOf(c, "legR", SP_WHITE),
          flare(c, S.legR.knee, S.legR.ankle, 0.04, 0.16, 0.095, 0.088, SP_WHITE, "s-bt"),
          ...limbStars(c, S.legR.hip, S.legR.knee, x.f, "s-ls", 3),
        ];
        ([[0.5, 0.56, 1], [0.8, 0.44, 0.7], [0.3, 0.36, 0.8], [0.66, 0.24, 0.9], [0.4, 0.12, 0.7]] as [number, number, number][]).forEach(([u, t, r], i) => out.push(spStar(c, tp(c, u, t), 0.02 * r, x.f, i, `s-st${i}`)));
        return out;
      },
      top: (c, x) => spHeadSide(c, x, SP_MASKS.cosmic, SP_WHITE),
      last: (c, x) => {
        const A = c.S.armR;
        return [c.detail(ellipse(A.sh[0], A.sh[1] + 0.01, 0.1, 0.09, 10), SP_WHITE, "s-cap", 0.011), ...limbStars(c, A.sh, A.el, x.f, "s-as", 2), flare(c, A.el, A.ha, 0.02, 0.12, 0.078, 0.072, SP_WHITE, "s-cuff")];
      },
    },
  },
};

// in profile the richer Sentry wears the first one's side cut until his own is drawn
DEFS.sentry2.side = DEFS.sentry.side;

/** Front-view foot length under the ankle: just under the boot sole, so the rig's own foot never shows below it. */
const TOE_FRONT = 0.02;
/** Thighs that line up with the waist (front view), not wider than the hips. */
const LEG_W = 0.66;

const STILL: Life = { blink: 0, gaze: [0, 0], browLift: 0, tilt: 0, breath: 1, sway: 0, pulse: 0.5 } as Life;

/** An arm drawn in front of the body covers its own glove, bracer and light: those parts of the costume are drawn again on top of it. */
const worn = (p: FigureCtx["front"]) => (n: React.ReactNode) => React.isValidElement(n) && ((p.armR && /armR$/.test(String(n.key))) || (p.armL && /armL$/.test(String(n.key))));

/** Any member of the cast, standing at the origin, facing the camera. */
/** Which way his feet point: a little out, and round with his body and a bit with his head, so nobody looks one way and stands another. (A pose that names its toes keeps them.) */
const feet = (D: Def, pose?: Partial<Pose>): Partial<Pose> => {
  if (!pose || pose.toeR !== undefined || pose.toeL !== undefined) return {};
  const s = Math.sin((((pose.turn ?? 0) + 0.35 * (pose.headTurn ?? 0)) * Math.PI) / 180);
  const out = (D.stance?.toeR ?? 0.3) * (1 - Math.min(1, Math.abs(s) * 1.4));
  const k = (v: number) => Math.max(-1, Math.min(1, v));
  return { toeR: k(out + 2.1 * s), toeL: k(-out + 2.1 * s) };
};

export const Hero: React.FC<HeroProps> = ({ who, position = [0, 0, 0], scale = 1, facing = 1, armL: aL, armR: aR, lean = 0, head = 0, pose, mood, expr, glow = 0.5, glowColor, item = true, hold, wind = 0, wings = 1, gaze, blink, brow, talk = 0, mono, frame, fps = 30, ink, boil = 0, shadow = true, shadowColor, name = who }) => {
  const D = DEFS[who];
  const armL = aL ?? D.arms?.[0] ?? 8;
  const armR = aR ?? D.arms?.[1] ?? 8;
  const L0 = frame === undefined ? STILL : life(name, frame, fps);
  // acting on top of the idle life: a gaze target (mirrored with the card), extra blinks (eyes gone wide never blink by themselves), brow lifts
  const gz: [number, number] | null = gaze ? [Math.max(-2, Math.min(2, gaze[0] * facing + 0.12 * L0.gaze[0])), Math.max(-2.5, Math.min(2.5, gaze[1] + 0.1 * L0.gaze[1]))] : null;
  const L: Life = { ...L0, gaze: gz ?? L0.gaze, blink: Math.max(mood === "wide" ? 0 : L0.blink, blink ?? 0), browLift: (gz ? gz[1] * 0.25 : L0.browLift) + (brow ?? 0) };
  const x: X = { L, glow, gc: glowColor ?? D.gc ?? "#FFFFFF", item, mood: mood ?? D.mood ?? "neutral", wind, wings, expr, talk, f: frame ?? 0, hold, flip: facing };
  // seen in profile the character wears the side cut of the costume
  const prof = (pose?.view ?? 0) > 0.5 && D.side ? D.side : null;
  const Y = prof ?? D;
  const breathe = (L.breath - 1) * 90;
  const p0: Pose = { view: 0, lean, head: head + L.tilt * 0.7, armR: raise(armR + breathe, 1), armL: raise(armL + breathe, -1), legR: [6, 2], legL: [-6, -2], toeFront: TOE_FRONT, ...D.stance, ...feet(D, pose), ...(item && D.grip ? Object.fromEntries(D.grip.map((k) => [k, { c: 1, s: 0, t: 0 }])) : {}), ...pose };
  // a posed character keeps breathing and shifting its head too (never a frozen cut-out)
  const br = (a: [number, number] | undefined, sg: 1 | -1): [number, number] | undefined => (a ? [a[0] + sg * 0.92 * breathe, a[1] + sg * 1.12 * breathe] : a);
  const p: Pose = pose ? { ...p0, head: (pose.head ?? 0) + L.tilt * 0.7, armR: pose.armR ? br(pose.armR, 1) : p0.armR, armL: pose.armL ? br(pose.armL, -1) : p0.armL } : p0;
  return (
    <Figure
      pose={p}
      look={{ legW: LEG_W, ...(prof?.look ? { ...D.look, ...prof.look } : D.look) }}
      position={position}
      scale={scale * (D.h ?? 1)}
      facing={facing}
      ink={ink}
      boil={boil}
      shadow={shadow}
      shadowColor={shadowColor}
      name={name}
      mono={mono}
      mouth="flat"
      face={false}
      under={Y.under ? (c) => Y.under!(c, x) : undefined}
      over={Y.over ? (c) => Y.over!(c, x) : undefined}
      top={Y.top ? (c) => Y.top!(c, x) : undefined}
      far={prof?.far ? (c) => prof.far!(c, x) : undefined}
      last={prof?.last ? (c) => prof.last!(c, x) : !prof && D.look.rich && Y.over ? (c) => (c.front.armR || c.front.armL ? Y.over!(c, x).filter(worn(c.front)) : null) : undefined}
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

/** Stormbreaker on its own (ripped away, thrown, stuck in the ground). The grip is at the origin, the head points up, the blade toward +x. */
export const Stormbreaker: React.FC<{ position?: [number, number, number]; rotation?: number; scale?: number; boil?: number; glow?: number; seed?: number; tint?: string }> = ({ position = [0, 0, 0], rotation = 0, scale = 1, boil = 0, glow = 0, seed = 0, tint }) => (
  <group position={position} rotation={[0, 0, rotation]} scale={scale}>
    {axeParts([0, 0], [0, 1], glow, seed).map((a, i) => (
      <InkShape key={a.key} pts={a.smoothing ? smooth(a.pts, a.smoothing) : a.pts} fill={tint && a.key.startsWith("ax-z") ? tint : a.fill} ink={a.ink ? 0.026 : 0} inkZ={-0.02} z={0.001 + i * 0.0012} boil={boil} seed={a.key} />
    ))}
  </group>
);
/** How tall each character stands against scale 1 (for placing things at eye height: eyes are at 2.41 x scale x this). */
export const heroHeight = (who: HeroWho) => DEFS[who].h ?? 1;
/** What colour his hands are (for a hand drawn over the thing it holds). */
export const heroSkin = (who: HeroWho) => DEFS[who].look.hand;

/** Where a character's joints are for a pose, in the units of `position` at scale 1 (feet at the origin, before `facing`: mirror x for facing -1). `head(x, y)` places a head-space point. */
export const heroJoints = (who: HeroWho, pose: Partial<Pose>) => {
  const D = DEFS[who];
  const h = D.h ?? 1;
  const b = D.look.build ?? 1;
  const S = solve({ view: 0, legR: [6, 2], legL: [-6, -2], toeFront: TOE_FRONT, ...D.stance, ...pose, build: b, shoulders: 0.78 + 0.22 * ((b - 0.7) / 0.3) });
  const m = (q: Pt): Pt => [q[0] * h, q[1] * h];
  const arm = (A: typeof S.armR) => ({ sh: m(A.sh), el: m(A.el), ha: m(A.ha), tip: m(A.tip) });
  const leg = (G: typeof S.legR) => ({ hip: m(G.hip), knee: m(G.knee), ankle: m(G.ankle), toe: m(G.toe) });
  const hd = ((-S.lean - (pose.head ?? 0)) * Math.PI) / 180;
  const { hs, lift } = headFit(D.look);
  const head = (hx0: number, hy: number): Pt => {
    const hx = headYaw([hx0, hy], S.headTurn)[0];
    return m([S.neck[0] + hs * (hx * Math.cos(hd) - (hy + lift) * Math.sin(hd)), S.neck[1] + hs * (hx * Math.sin(hd) + (hy + lift) * Math.cos(hd))]);
  };
  return { h, armR: arm(S.armR), armL: arm(S.armL), legR: leg(S.legR), legL: leg(S.legL), neck: m(S.neck), hip: m(S.hip), chest: m(S.sp(S.view > 0.5 ? 0.06 : 0, 0.7)), head };
};
