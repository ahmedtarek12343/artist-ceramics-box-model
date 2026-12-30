import React from "react";
import { BlobShadow, InkShape, Ribbon } from "../comic3d/InkShape";
import { INK, mixHex } from "../comic3d/palette";
import { ellipse, Pt, smooth } from "../comic3d/shapes";

// A drawn figure built from a skeleton: every frame the limbs are re-drawn as tapered, muscled
// shapes between the joints, so a pose is a real drawing (side view, front view, anything between)
// and not a set of stiff parts rotating on pins. All parts share one outline.

const D = Math.PI / 180;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** A point `len` away from `p`, at `deg` from straight down (positive = toward +x). */
const reach = (p: Pt, deg: number, len: number): Pt => [p[0] + Math.sin(deg * D) * len, p[1] - Math.cos(deg * D) * len];
const rot = (p: Pt, deg: number): Pt => [p[0] * Math.cos(deg * D) - p[1] * Math.sin(deg * D), p[0] * Math.sin(deg * D) + p[1] * Math.cos(deg * D)];
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];

const sst = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/**
 * Three-quarter view. A point drawn at `x` on the FRONT of a rounded form (half-width W, half-depth Dp) after the form
 * turns `deg` toward +x: the middle of the form swings toward +x, the far side closes up against the far outline and
 * the near side opens. Points outside the form (hair, a cape) keep their distance from its edge.
 */
export const yawX = (x: number, W: number, Dp: number, deg: number): number => {
  if (!deg) return x;
  const ct = Math.cos(deg * D);
  const st = Math.sin(deg * D);
  const u = x / W;
  if (u < 0) return x * (0.5 + 0.5 * ct) + Dp * Math.sqrt(Math.max(0, 1 - u * u)) * st;
  const us = Math.sin(Math.atan2(W * ct, Dp * st)); // where the far outline is
  if (u <= us) return x * ct + Dp * Math.sqrt(1 - u * u) * st;
  return Math.hypot(W * ct, Dp * st) + (x - us * W) * 0.8;
};
/** The head's half-width and half-depth at a height in head space (chin 0, crown 0.5). */
const headForm = (y: number): [number, number] => [0.172 * Math.sqrt(Math.max(0.08, 1 - ((y - 0.26) / 0.27) ** 2)), 0.15 * sst(-0.1, 0.0, y) * (1 - 0.5 * sst(0.4, 0.58, y))];
/** A head-space point after the head turns `deg` toward +x. The nose and the mouth stand out from the face, so they swing further. */
export const headYaw = (p: Pt, deg: number): Pt => {
  if (!deg) return p;
  const [W, Dp] = headForm(p[1]);
  const out = 0.05 * Math.exp(-((p[0] / 0.04) ** 2) - ((p[1] - 0.165) / 0.06) ** 2) + 0.014 * Math.exp(-((p[0] / 0.07) ** 2) - ((p[1] - 0.085) / 0.04) ** 2);
  return [yawX(p[0], W, Dp, deg) + out * Math.sin(deg * D), p[1]];
};

/** A limb segment: tapered from r0 to r1 with a muscle belly, round at both ends. `side` shifts it (for shading). */
const limb = (a: Pt, b: Pt, r0: number, r1: number, belly = 0, side = 0, k = 1): Pt[] => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1e-4;
  const ux = dx / L;
  const uy = dy / L;
  const nx = -uy;
  const ny = ux;
  const N = 7;
  const r = (t: number) => (lerp(r0, r1, t) + belly * Math.sin(Math.PI * Math.min(1, t * 1.25)) ** 1.5) * k;
  const at = (t: number, s: number): Pt => {
    const rr = r(t);
    const off = side * lerp(r0, r1, t) + s * rr;
    return [a[0] + ux * L * t + nx * off, a[1] + uy * L * t + ny * off];
  };
  const out: Pt[] = [];
  for (let i = 0; i <= N; i++) out.push(at(i / N, 1));
  for (let i = 1; i < 5; i++) {
    const an = (i / 5) * Math.PI;
    const rr = r(1);
    const off = side * r1;
    out.push([b[0] + nx * (off + Math.cos(an) * rr) + ux * Math.sin(an) * rr, b[1] + ny * (off + Math.cos(an) * rr) + uy * Math.sin(an) * rr]);
  }
  for (let i = N; i >= 0; i--) out.push(at(i / N, -1));
  for (let i = 1; i < 5; i++) {
    const an = (i / 5) * Math.PI;
    const rr = r(0);
    const off = side * r0;
    out.push([a[0] + nx * (off - Math.cos(an) * rr) - ux * Math.sin(an) * rr, a[1] + ny * (off - Math.cos(an) * rr) - uy * Math.sin(an) * rr]);
  }
  return out;
};

/** A hand's fingers: c curl (0 straight .. 1 a fist), s spread (0 .. 1 fanned), p the index finger held straight (1 =
 *  pointing while the others curl), t thumb out (0 tucked .. 1 wide). Omit for a relaxed, half-curled hand. */
export type Fing = { c?: number; s?: number; p?: number; t?: number };
export const RELAXED: Fing = { c: 0.35, s: 0.12, p: 0, t: 0.35 };

export type Pose = {
  /** 0 = seen from the front, 1 = seen from the side (facing +x). */
  view?: number;
  /** Front view only: the whole body turned this many degrees toward +x (30 = three-quarter). Mirror with `facing`. */
  turn?: number;
  /** Extra turn of the head alone, in degrees, on top of `turn`. */
  headTurn?: number;
  /** Front view: where each foot points, -1 = toward -x, 0 = at the viewer, 1 = toward +x. Omit to follow `turn`. */
  toeR?: number;
  toeL?: number;
  /** The look's build, set by the rig (the turn needs the torso's real width). */
  build?: number;
  /** Spine tilt in degrees, positive = leaning toward +x. */
  lean?: number;
  /** Head tilt relative to the spine. */
  head?: number;
  /** Limb angles in degrees from straight down, positive toward +x. [upper, lower]. R is the near side. */
  armR?: [number, number];
  armL?: [number, number];
  /** How long the upper arm and the forearm are DRAWN (1, 1 by default): under 1 that part points a little at the viewer. An arm that
   *  reaches somewhere close shortens like this instead of sticking its elbow far out sideways (motion.ts, `armAt`). */
  armRK?: [number, number];
  armLK?: [number, number];
  legR?: [number, number];
  legL?: [number, number];
  /** Foot pitch: 0 flat, positive = toes down. */
  footR?: number;
  footL?: number;
  /** Hip height above the ground. Omit to stand the lowest foot on the ground. */
  hipY?: number;
  /** Shoulder width factor (set from the look's build). */
  shoulders?: number;
  /** Extra lift off the ground. */
  lift?: number;
  /** Thigh length factor: below 1 the thighs point at the viewer (sitting, seen from the front). */
  thighK?: number;
  /** Hand angle (degrees from straight down, like the limbs): bends the wrist, e.g. a hand laid over a shoulder. Omit to follow the forearm. */
  handR?: number;
  handL?: number;
  /** Fingers of each hand (see Fing). */
  fingR?: Fing;
  fingL?: Fing;
  /** Front-view foot length below the ankle (0.12 default). Short when the costume draws its own boots, so no shoe pokes out under the sole. */
  toeFront?: number;
  /** Front view: draw this arm over the body. Omit to decide from the pose (an arm that crosses the chest or face goes in front). */
  armRFront?: boolean;
  armLFront?: boolean;
  /** Extra pairs of arms (Spider-Man's six-arm story), each mounted at spine height `t` (0 hip .. 0.9 the real
   *  shoulders) and `w` of the shoulder width out. Front view only; they come out of the sides, behind the torso. */
  extra?: { t: number; w?: number; armR: [number, number]; armL: [number, number]; handR?: number; handL?: number; fingR?: Fing; fingL?: Fing }[];
};

export type Look = {
  kind: "flash" | "reverse" | "civ";
  torso: string;
  arm: string;
  fore: string;
  hand: string;
  leg: string;
  shin: string;
  foot: string;
  trim?: string;
  skin: string;
  hair?: string;
  hairStyle?: "short" | "long" | "bun" | "bald";
  /** 1 = heroic build, lower = slimmer. */
  build?: number;
  /** Thigh width against the default (1). Below 1 the legs line up with the waist instead of bulging past it (front view). */
  legW?: number;
  skirt?: string;
  /** Head size against the rig's own (1). Below 1 = taller, more heroic proportions. */
  headScale?: number;
  /** Lifts the head off the shoulders, in head units: a neck that shows. */
  headLift?: number;
  /** true = the rig draws no head at all (front or profile): the costume's `top` layer draws the whole head and neck. */
  ownHead?: boolean;
  /** No right arm (Curt Connors): the rig skips it; the costume draws the pinned sleeve. */
  noArmR?: boolean;
  /** The colour the rig mixes into its drawn shadows (default a warm plum). Very dark costumes need a dark one, or their shadows turn maroon. */
  shade?: string;
  /** The richer look (December 24, 2026): a second shadow tone, a cool rim light and highlights on every limb, drawn hands. */
  rich?: boolean;
  /** A colour: every finger ends in a talon of it (Spider-Man 2099). Needs `rich`. */
  claws?: string;
  /** The line's wobble is as small as the piece it goes round: fingers, toes and rings on a shield stay round. */
  fine?: boolean;
  /** The hands' size against everybody else's (the Hulk). */
  handK?: number;
};

/** Head-space scale and lift for a look: `H` in the figure, `head()` in heroJoints. */
export const headFit = (look: Look) => ({ hs: (look.kind === "civ" ? 1.3 : 1.2) * (look.headScale ?? 1), lift: look.headLift ?? 0 });

const SKIN = "#F0B48A";
export const LOOKS: Record<string, Look> = {
  flash: { kind: "flash", torso: "#D8262B", arm: "#D8262B", fore: "#D8262B", hand: "#D8262B", leg: "#D8262B", shin: "#FFCB2E", foot: "#FFCB2E", trim: "#FFCB2E", skin: SKIN, build: 1 },
  reverse: { kind: "reverse", torso: "#F5C518", arm: "#F5C518", fore: "#F5C518", hand: "#F5C518", leg: "#F5C518", shin: "#C8202A", foot: "#C8202A", trim: "#C8202A", skin: "#E8A47C", build: 1 },
  man: { kind: "civ", torso: "#3F7FD0", arm: "#3F7FD0", fore: "#E9A77C", hand: "#E9A77C", leg: "#39406B", shin: "#39406B", foot: "#2A2338", skin: "#E9A77C", hair: "#3A2418", hairStyle: "short", build: 0.82 },
  woman: { kind: "civ", torso: "#E8508A", arm: "#E8508A", fore: "#C98A62", hand: "#C98A62", leg: "#2F3A6E", shin: "#2F3A6E", foot: "#F2F2F2", skin: "#C98A62", hair: "#1E1620", hairStyle: "long", build: 0.72 },
  elder: { kind: "civ", torso: "#6FA86A", arm: "#6FA86A", fore: "#6FA86A", hand: "#F2C6A4", leg: "#7A6A58", shin: "#7A6A58", foot: "#3A2A22", skin: "#F2C6A4", hair: "#E4E4EA", hairStyle: "bald", build: 0.86 },
  kid: { kind: "civ", torso: "#FF9A2E", arm: "#FF9A2E", fore: "#8A5A3C", hand: "#8A5A3C", leg: "#3C8C8C", shin: "#8A5A3C", foot: "#F2F2F2", skin: "#8A5A3C", hair: "#14101A", hairStyle: "bun", build: 0.7 },
  worker: { kind: "civ", torso: "#F2F2F2", arm: "#F2F2F2", fore: "#F2F2F2", hand: "#D99A70", leg: "#4A4A58", shin: "#4A4A58", foot: "#1E1A24", skin: "#D99A70", hair: "#B8632A", hairStyle: "short", build: 0.9 },
};

export type Eyes = "neutral" | "angry" | "wide" | "happy" | "shut";
export type Mouth = "flat" | "smirk" | "open" | "grit" | "frown";

export type FigureProps = {
  pose: Pose;
  look?: Look;
  position?: [number, number, number];
  scale?: number;
  /** +1 faces right, -1 mirrored. */
  facing?: 1 | -1;
  eyes?: Eyes;
  mouth?: Mouth;
  /** false = the rig draws no eyes, brows, nose or mouth in the front view: the costume draws its own face (see face.tsx). */
  face?: boolean;
  /** 0..1 turns the whole figure to grey stone. */
  stone?: number;
  /** One flat colour, no details: after-images. */
  mono?: string;
  ink?: number;
  boil?: number;
  shadow?: boolean;
  shadowColor?: string;
  name?: string;
  /** Costume drawn behind the body (cloaks, long hair, hoods). */
  under?: (c: FigureCtx) => React.ReactNode;
  /** Costume drawn over the torso and legs, under the head and the near arm (robes, belts). */
  over?: (c: FigureCtx) => React.ReactNode;
  /** Costume drawn over the head (masks, crowns, beards). */
  top?: (c: FigureCtx) => React.ReactNode;
  /** Costume on the far limbs, drawn before the torso (side view: the far boot and glove). */
  far?: (c: FigureCtx) => React.ReactNode;
  /** Costume drawn over everything, the near arm included (near glove, shoulder plate). */
  last?: (c: FigureCtx) => React.ReactNode;
};

/** What a costume layer gets: the solved skeleton and the figure's own drawing tools, so it shares the body's line and layering. */
export type FigureCtx = {
  S: ReturnType<typeof solve>;
  /** Head-space points (x across, y up from the neck) to figure space. */
  H: (pts: Pt[]) => Pt[];
  shape: (pts: Pt[], fill: string, key: string, opts?: { line?: boolean; smoothing?: number; inkK?: number; boilAmp?: number }) => React.ReactNode;
  detail: (pts: Pt[], fill: string, key: string, line?: number, smoothing?: number) => React.ReactNode;
  stroke: (pts: Pt[], width: number, key: string, color?: string) => React.ReactNode;
  dark: (c: string, k?: number) => string;
  lite: (c: string, k?: number) => string;
  /** The torso's outline at spine height t (0 hip .. 1 shoulders): [x of the back / left edge, x of the front / right edge], for `S.sp`. */
  edge: (t: number) => [number, number];
  /** The arms drawn BEHIND the body in this pose: what a costume draws over an arm (cuffs, a glove's edge) is left out for them. */
  behind: { armR: boolean; armL: boolean };
  /** The arms drawn IN FRONT of the body in this pose, asked for or because they cross it: they cover what the costume drew over them. */
  front: { armR: boolean; armL: boolean };
};

// body lengths (the figure is about 2.75 tall at scale 1)
export const B = { thigh: 0.6, shin: 0.6, spine: 0.84, neck: 0.1, upper: 0.42, fore: 0.4 };

// torso outline profiles: [height along the spine 0..1, half-width]
const FRONT: [number, number][] = [[0, 0.175], [0.12, 0.17], [0.3, 0.15], [0.52, 0.2], [0.76, 0.285], [0.9, 0.3], [0.985, 0.2], [1.06, 0.075]];
const SIDE_F: [number, number][] = [[0, 0.12], [0.12, 0.12], [0.3, 0.105], [0.52, 0.16], [0.76, 0.225], [0.9, 0.19], [0.985, 0.11], [1.06, 0.07]];
const SIDE_B: [number, number][] = [[0, 0.15], [0.12, 0.15], [0.3, 0.1], [0.52, 0.14], [0.76, 0.175], [0.9, 0.17], [0.985, 0.12], [1.06, 0.075]];

/** Joint positions for a pose (before `facing` and `position`). */
export const solve = (pose: Pose) => {
  const view = pose.view ?? 1;
  const lean = pose.lean ?? 0;
  const legR = pose.legR ?? [4, 2];
  const legL = pose.legL ?? [-4, -2];
  const turn = view > 0.5 ? 0 : (pose.turn ?? 0);
  const ct = Math.cos(turn * D);
  const bld = pose.build ?? 1;
  const hw = lerp(0.105, 0.02, view) * ct;
  const sw = lerp(0.27, 0.035, view) * (pose.shoulders ?? 1) * ct;
  // the torso's half-width and half-depth at a height along the spine
  const form = (t: number): [number, number] => {
    const at = (arr: [number, number][]) => {
      let i = 0;
      while (i < arr.length - 2 && arr[i + 1][0] < t) i++;
      const k = Math.min(1, Math.max(0, (t - arr[i][0]) / (arr[i + 1][0] - arr[i][0])));
      const bb = (j: number) => (j < 3 ? lerp(1, bld, 0.5) : bld);
      return lerp(arr[i][1] * bb(i), arr[i + 1][1] * bb(i + 1), k);
    };
    return [at(FRONT), (at(SIDE_F) + at(SIDE_B)) / 2];
  };
  const legPts = (hipOff: number, [t, s]: [number, number], pitch: number) => {
    const hip: Pt = [hipOff, 0];
    const knee = reach(hip, t, B.thigh * (pose.thighK ?? 1));
    const ankle = reach(knee, s, B.shin);
    // the foot points forward in side view and down-ish toward the viewer from the front
    const dir = lerp(8 * Math.sign(hipOff || 1), s + 90 - pitch, view);
    const toe = reach(ankle, dir, lerp(pose.toeFront ?? 0.12, 0.2, view));
    return { hip, knee, ankle, toe };
  };
  const R = legPts(hw, legR, pose.footR ?? 0);
  const Lg = legPts(-hw, legL, pose.footL ?? 0);
  const low = Math.min(R.ankle[1], R.toe[1], Lg.ankle[1], Lg.toe[1]) - 0.075;
  const hipY = (pose.hipY ?? -low) + (pose.lift ?? 0);
  const up = (p: Pt): Pt => [p[0], p[1] + hipY];
  const hip: Pt = [0, hipY];
  // a point on the FRONT of the torso (costume, outline): under a turn it swings round the spine
  const sp = (x: number, t: number): Pt => add(hip, rot([turn ? yawX(x, ...form(t), turn) : x, t * B.spine], -lean));
  // a point on the spine's own plane (joints): it does not swing
  const axis = (x: number, t: number): Pt => add(hip, rot([x, t * B.spine], -lean));
  const armPts = (off: number, [u, f]: [number, number], hand?: number, t = 0.9, k: [number, number] = [1, 1]) => {
    const sh = axis(off, t);
    const el = reach(sh, u, B.upper * k[0]);
    const ha = reach(el, f, B.fore * k[1]);
    return { sh, el, ha, tip: reach(ha, hand ?? f, 0.13) };
  };
  return {
    view,
    turn,
    headTurn: view > 0.5 ? 0 : turn + (pose.headTurn ?? 0),
    toeR: pose.toeR ?? Math.sin(turn * D) * 1.5,
    toeL: pose.toeL ?? Math.sin(turn * D) * 1.5,
    lean,
    hip,
    sp,
    neck: axis(lerp(0, 0.02, view), 1.04),
    legR: { hip: up(R.hip), knee: up(R.knee), ankle: up(R.ankle), toe: up(R.toe) },
    legL: { hip: up(Lg.hip), knee: up(Lg.knee), ankle: up(Lg.ankle), toe: up(Lg.toe) },
    armR: armPts(sw, pose.armR ?? [lerp(12, 0, view), lerp(6, 14, view)], pose.handR, 0.9, pose.armRK),
    armL: armPts(-sw, pose.armL ?? [lerp(-12, 0, view), lerp(-6, 14, view)], pose.handL, 0.9, pose.armLK),
    extra: (pose.extra ?? []).map((e) => ({ R: armPts(sw * (e.w ?? 0.62), e.armR, e.handR, e.t), L: armPts(-sw * (e.w ?? 0.62), e.armL, e.handL, e.t) })),
  };
};

const BOLT: Pt[] = [[0.03, 0.1], [-0.065, -0.012], [-0.012, -0.012], [-0.04, -0.1], [0.065, 0.022], [0.01, 0.022]];
const WING: Pt[] = [[0, -0.035], [0.035, 0.03], [0.02, 0.05], [0.1, 0.1], [0.06, 0.11], [0.2, 0.2], [0.05, 0.16], [0.07, 0.14], [-0.02, 0.09], [0, 0.07], [-0.045, 0.01]];

export const Figure: React.FC<FigureProps> = ({ pose, look = LOOKS.flash, position = [0, 0, 0], scale = 1, facing = 1, eyes = "neutral", mouth = "flat", face = true, stone = 0, mono, ink = 0.026, boil = 0, shadow = true, shadowColor, name = "fig", under, over, top, far, last }) => {
  const S = solve({ ...pose, shoulders: lerp(0.78, 1, ((look.build ?? 1) - 0.7) / 0.3), build: look.build ?? 1 });
  const view = S.view;
  const side = view > 0.5;
  const b = look.build ?? 1;
  const tone = (c: string) => (mono ? mono : stone > 0 ? mixHex(c, mixHex("#9AA0B4", c, 0.08), stone) : c);
  const dark = (c: string, k = 0.26) => (mono ? mono : mixHex(tone(c), look.shade ?? "#7A1038", k * 0.9));
  const lite = (c: string, k = 0.22) => (mono ? mono : mixHex(tone(c), "#FFFFFF", k));
  let layer = 0;
  // every fill gets its own thin layer; every outline sits behind ALL fills, so the body has one contour
  let onBody = 0; // the layer an arm in front of the body starts on: its outline is drawn on the body, not behind it
  const shape = (pts: Pt[], fill: string, key: string, opts: { line?: boolean; smoothing?: number; inkK?: number; boilAmp?: number } = {}) => {
    layer += 1;
    const z = layer * 0.0016;
    const on = /(up|de)$/.test(key) ? 0 : onBody; // (the upper arm runs into the shoulder with no line)
    const p = opts.smoothing ? smooth(pts, opts.smoothing) : pts;
    return <InkShape key={key} pts={p} fill={mono ?? fill} ink={opts.line === false ? 0 : ink * (opts.inkK ?? 1) * (on ? 0.45 : 1)} inkColor={mono ? mono : INK} inkZ={on ? on * 0.0016 - 0.0008 - z : -0.02 - z} z={z} boil={boil} boilAmp={opts.boilAmp} seed={`${name}-${key}`} />;
  };
  const wobble = (pts: Pt[]) => {
    if (!look.fine) return undefined;
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    return Math.min(0.0035, 0.012 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)));
  };
  const detail = (pts: Pt[], fill: string, key: string, line = 0, smoothing = 0) => {
    layer += 1;
    return mono ? null : <InkShape key={key} pts={smoothing ? smooth(pts, smoothing) : pts} fill={fill} ink={line} z={layer * 0.0016} inkZ={0.0006} boil={boil} boilAmp={wobble(pts)} seed={`${name}-${key}`} />;
  };
  const stroke = (pts: Pt[], width: number, key: string, color = INK) => {
    layer += 1;
    return mono ? null : <Ribbon key={key} pts={pts} width={(t) => width * (0.35 + 0.65 * Math.sin(Math.PI * t))} color={color} z={layer * 0.0016} boil={boil} boilAmp={0.004} seed={`${name}-${key}`} />;
  };

  const legParts = (L: typeof S.legR, key: string, far: boolean) => {
    const c = (x: string) => (far && side ? dark(x, 0.34) : tone(x));
    const footDir: Pt = [L.toe[0] - L.ankle[0], L.toe[1] - L.ankle[1]];
    const heel: Pt = [L.ankle[0] - footDir[0] * 0.3, L.ankle[1] - footDir[1] * 0.3 - 0.02];
    const calfSide = side ? -1 : 0;
    const lw = lerp(look.legW ?? 1, 1, view);
    return [
      shape(limb(heel, L.toe, 0.07, 0.05), c(look.foot), `${key}ft`),
      shape(limb(L.hip, L.knee, 0.135 * b * lw, 0.085 * b * lerp(lw, 1, 0.3), 0.022 * b), c(look.leg), `${key}th`),
      shape(limb(L.knee, L.ankle, 0.088 * b * lerp(lw, 1, 0.45), 0.052, 0.03 * b, calfSide * 0.12), c(look.shin), `${key}sh`),
      far && side ? null : detail(limb(L.hip, L.knee, 0.06 * b * lw, 0.04 * b * lw, 0.01, side ? -0.55 : 0.5), dark(look.leg), `${key}ths`),
      far && side ? null : detail(limb(L.knee, L.ankle, 0.04 * b, 0.02, 0.012, side ? -0.6 : 0.5), dark(look.shin), `${key}shs`),
      look.kind !== "civ" && !mono ? detail(limb(reach(L.knee, 0, 0), add(L.knee, [(L.ankle[0] - L.knee[0]) * 0.16, (L.ankle[1] - L.knee[1]) * 0.16]), 0.09 * b, 0.086 * b, 0, calfSide * 0.1), c(look.leg), `${key}cuff`) : null,
    ];
  };
  const armParts = (A: typeof S.armR, key: string, far: boolean, th = key === "aR" ? -1 : 1, fg: Fing = RELAXED) => {
    if (key === "aR" && look.noArmR) return [];
    const c = (x: string) => (far && side ? dark(x, 0.34) : tone(x));
    // a drawn hand: a palm, four fingers in two joints each and a thumb on the body side, pointing where the forearm
    // points. The fingers curl (shortening toward a row of knuckles: a fist), fan out, and the index can stay straight.
    const hl = Math.hypot(A.tip[0] - A.ha[0], A.tip[1] - A.ha[1]) || 1;
    const hu: Pt = [(A.tip[0] - A.ha[0]) / hl, (A.tip[1] - A.ha[1]) / hl];
    // cartoon hands: a third bigger than life, so fingers read on a phone
    const HS = 1.3 * (look.handK ?? 1);
    const hp = (along: number, across: number): Pt => [A.ha[0] + (hu[0] * along - hu[1] * across) * HS, A.ha[1] + (hu[1] * along + hu[0] * across) * HS];
    const dirAt = (deg: number): Pt => {
      const r = (deg * Math.PI) / 180;
      return [hu[0] * Math.cos(r) - hu[1] * Math.sin(r), hu[0] * Math.sin(r) + hu[1] * Math.cos(r)];
    };
    const cu = Math.max(0, Math.min(1, fg.c ?? RELAXED.c!));
    const sp = Math.max(0, Math.min(1, fg.s ?? RELAXED.s!));
    const pt = Math.max(0, Math.min(1, fg.p ?? 0));
    const tu = Math.max(0, Math.min(1, fg.t ?? RELAXED.t!));
    const palm: Pt[] = [hp(-0.02, -th * 0.042), hp(0.05, -th * 0.054), hp(0.112, -th * 0.05), hp(0.122, -th * 0.024), hp(0.124, th * 0.004), hp(0.118, th * 0.04), hp(0.1, th * 0.056), hp(0.04, th * 0.058), hp(-0.02, th * 0.042)];
    const fingers: Pt[][] = [];
    const bones: [Pt, Pt, Pt][] = [];
    const knuckles: Pt[] = [];
    [0.036, 0.012, -0.012, -0.036].forEach((k, i) => {
      const len = [0.078, 0.086, 0.08, 0.064][i];
      const ci = i === 0 ? cu * (1 - pt) : cu;
      const base = hp(0.104 + (i === 1 ? 0.006 : i === 3 ? -0.008 : 0), th * k);
      const fan = sp * th * [14, 4, -7, -18][i] * (1 - 0.6 * ci);
      const d1 = dirAt(fan - th * 18 * ci);
      const m: Pt = [base[0] + d1[0] * len * HS * 0.52 * (1 - 0.42 * ci), base[1] + d1[1] * len * HS * 0.52 * (1 - 0.42 * ci)];
      const d2 = dirAt(fan - th * 48 * ci);
      const e: Pt = [m[0] + d2[0] * len * HS * 0.48 * (1 - 0.9 * ci), m[1] + d2[1] * len * HS * 0.48 * (1 - 0.9 * ci)];
      fingers.push(limb(base, m, 0.0125 * HS, 0.0115 * HS), limb(m, e, 0.0115 * HS, 0.0098 * HS));
      knuckles.push(m);
      bones.push([base, m, e]);
    });
    // the thumb: from the heel of the palm, out to the side, or folded across the fingers in a fist
    const tb = hp(0.035, th * 0.05);
    const ta = dirAt(th * lerp(lerp(30, 6, cu), 62, tu));
    const tm: Pt = [tb[0] + ta[0] * 0.042 * HS, tb[1] + ta[1] * 0.042 * HS];
    const tc = dirAt(th * lerp(lerp(14, -40, cu), 40, tu));
    const te: Pt = [tm[0] + tc[0] * 0.036 * HS, tm[1] + tc[1] * 0.036 * HS];
    const fist = cu > 0.55;
    const handParts = [
      shape(palm, c(look.hand), `${key}ha`, { smoothing: 1 }),
      // rich look: a finer, steadier outline round the fingers (the card's own ink and its wobble are as wide as a finger)
      ...fingers.map((f, i) => shape(f, c(look.hand), `${key}f${i}`, look.rich ? { inkK: 0.6, boilAmp: 0.0012 } : {})),
      shape(limb(tb, tm, 0.016 * HS, 0.013 * HS), c(look.hand), `${key}t0`, look.rich ? { inkK: 0.6, boilAmp: 0.0012 } : {}),
      shape(limb(tm, te, 0.013 * HS, 0.011 * HS), c(look.hand), `${key}t1`, look.rich ? { inkK: 0.6, boilAmp: 0.0012 } : {}),
      // knuckle creases on a closed hand
      ...(fist && !mono ? knuckles.slice(0, 3).map((q, i) => stroke([q, [(q[0] + knuckles[i + 1][0]) / 2, (q[1] + knuckles[i + 1][1]) / 2]], 0.006, `${key}kn${i}`, dark(look.hand, 0.5))) : []),
    ];
    if (look.rich && !mono) {
      const hc = c(look.hand);
      const bare = look.hand === look.skin;
      // the shade side of the palm (away from the light), a light on each knuckle
      handParts.push(detail([hp(-0.01, 0.03), hp(0.05, 0.042), hp(0.098, 0.04), hp(0.1, 0.054), hp(0.04, 0.057), hp(-0.015, 0.041)], dark(hc, 0.3), `${key}hsh`, 0, 1));
      [0.036, 0.012, -0.012, -0.036].forEach((k, i) => handParts.push(detail(ellipse(hp(0.098, th * k)[0], hp(0.098, th * k)[1], 0.0075 * HS, 0.0055 * HS, 10), lite(hc, 0.3), `${key}kd${i}`)));
      // three seams fanning from the wrist to the knuckles (the tendons on a bare hand)
      [-0.022, 0.002, 0.024].forEach((k, i) => handParts.push(stroke([hp(0.03, k * 0.5), hp(0.086, k * 1.2)], 0.004, `${key}sm${i}`, dark(hc, bare ? 0.25 : 0.4))));
      // one thin line down each finger on the side of the next one, so four fingers read as four; a light along the top of each
      bones.forEach(([b0, m, e], i) => {
        const dx = e[0] - b0[0];
        const dy = e[1] - b0[1];
        const l = Math.hypot(dx, dy) || 1;
        const n: Pt = [(dy / l) * th, (-dx / l) * th];
        const off = (q: Pt, k: number): Pt => [q[0] + n[0] * k * HS, q[1] + n[1] * k * HS];
        if (i < 3) handParts.push(<Ribbon key={`${key}fl${i}`} pts={[off(b0, 0.012), off(m, 0.0115), off(e, 0.009)]} width={0.0045} color={INK} z={(layer += 1) * 0.0016} />);
        if (look.claws) {
          // a talon: a small spike off the fingertip, along the finger's last bone
          const ex = e[0] - m[0];
          const ey = e[1] - m[1];
          const el = Math.hypot(ex, ey) || 1;
          handParts.push(detail([[e[0] - (ey / el) * 0.008 * HS, e[1] + (ex / el) * 0.008 * HS], [e[0] + (ex / el) * 0.034 * HS, e[1] + (ey / el) * 0.034 * HS], [e[0] + (ey / el) * 0.008 * HS, e[1] - (ex / el) * 0.008 * HS]], look.claws, `${key}cl${i}`));
        }
        if (cu < 0.7) handParts.push(<Ribbon key={`${key}fh${i}`} pts={[off(b0, -0.004), off(m, -0.004)]} width={0.004} color={lite(hc, 0.32)} z={(layer += 1) * 0.0016} />);
      });
    }
    return [
      shape(limb(A.sh, A.el, 0.098 * b, 0.066 * b, 0.022 * b), c(look.arm), `${key}up`),
      shape(limb(A.el, A.ha, 0.07 * b, 0.048, 0.018 * b), c(look.fore), `${key}fo`),
      ...handParts,
      shape(ellipse(A.sh[0], A.sh[1], 0.1 * b, 0.1 * b, 14), c(look.arm), `${key}de`),
      far && side ? null : detail(limb(A.sh, A.el, 0.045 * b, 0.03 * b, 0.008, -0.5), dark(look.arm), `${key}ups`),
      far && side ? null : detail(limb(A.el, A.ha, 0.03 * b, 0.02, 0.006, -0.55), dark(look.fore), `${key}fos`),
      look.kind !== "civ" && look.trim ? detail(limb(add(A.el, [(A.ha[0] - A.el[0]) * 0.62, (A.ha[1] - A.el[1]) * 0.62]), add(A.el, [(A.ha[0] - A.el[0]) * 0.74, (A.ha[1] - A.el[1]) * 0.74]), 0.058, 0.055), c(look.trim), `${key}cuf`) : null,
    ];
  };

  // ---- torso
  const prof = (arr: [number, number][], i: number) => arr[i][1];
  const right = FRONT.map(([t], i) => S.sp(lerp(prof(FRONT, i), prof(SIDE_F, i), view) * (i < 3 ? lerp(1, b, 0.5) : b), t));
  const left = FRONT.map(([t], i) => S.sp(-lerp(prof(FRONT, i), prof(SIDE_B, i), view) * (i < 3 ? lerp(1, b, 0.5) : b), t));
  const crotch = S.sp(lerp(0, -0.02, view), -0.13);
  const torsoPts = smooth([...right, ...left.reverse(), crotch], 2);
  const chest = S.sp(lerp(0, 0.1, view), 0.7);
  const chestW = lerp(1, 0.62, view);
  const place = (pts: Pt[], at: Pt, sx: number, sy: number, deg: number) => pts.map(([x, y]) => add(at, rot([x * sx, y * sy], deg)));
  const waistA = S.sp(lerp(-0.165, -0.11, view), 0.2);
  const waistB = S.sp(lerp(0.165, 0.115, view), 0.2);
  const beltV = S.sp(lerp(0, 0.06, view), 0.09);

  // ---- head
  const hd = -S.lean + (pose.head ?? 0) * -1;
  const { hs, lift: hl } = headFit(look);
  const H = (pts: Pt[]) =>
    pts.map((p0) => {
      const p = headYaw(p0, S.headTurn);
      return add(S.neck, rot([p[0] * hs, (p[1] + hl) * hs], hd));
    });
  // costume behind the body is drawn first, so it takes the lowest layers (the head is built next)
  const edge = (t: number): [number, number] => {
    const at = (arr: [number, number][]) => {
      let i = 0;
      while (i < arr.length - 2 && arr[i + 1][0] < t) i++;
      const k = Math.min(1, Math.max(0, (t - arr[i][0]) / (arr[i + 1][0] - arr[i][0])));
      const bb = (j: number) => (j < 3 ? lerp(1, b, 0.5) : b);
      return lerp(arr[i][1] * bb(i), arr[i + 1][1] * bb(i + 1), k);
    };
    const f = at(FRONT);
    return [-lerp(f, at(SIDE_B), view), lerp(f, at(SIDE_F), view)];
  };
  // front view: both arms sit behind the torso, unless the arm crosses the chest or the face
  const crosses = (A: typeof S.armR) => {
    const loc = (q: Pt): [number, number] => {
      const r = rot([q[0] - S.hip[0], q[1] - S.hip[1]], S.lean);
      return [r[0], r[1] / B.spine];
    };
    const mid: Pt = [(A.el[0] + A.ha[0]) / 2, (A.el[1] + A.ha[1]) / 2];
    // (a hand that has gone right past the body to its other side: the arm went across it, so it is in front, never hidden behind the belly)
    const [hx, ht] = loc(A.ha);
    if (hx * loc(A.sh)[0] < -0.03 && ht > -0.12 && ht < 1.8) return true;
    return [A.ha, A.tip, mid].some((q) => {
      const [x, t] = loc(q);
      return Math.abs(x) < 0.2 * b && t > -0.12 && t < 1.8;
    });
  };
  const inFront = (draw: () => React.ReactNode) => {
    onBody = look.rich && !side ? layer + 1 : 0;
    const a = draw();
    onBody = 0;
    return a;
  };
  const frontR = side || (pose.armRFront ?? crosses(S.armR));
  const frontL = !side && (pose.armLFront ?? crosses(S.armL));
  const ctx: FigureCtx = { S, H, shape, detail, stroke, dark, lite, edge, behind: { armR: !frontR && pose.armRFront === false, armL: !frontL && pose.armLFront === false }, front: { armR: frontR, armL: frontL } };
  const underNodes = under ? under(ctx) : null;
  const isHero = look.kind !== "civ";
  const cowl = tone(isHero ? look.torso : look.skin);
  const skin = tone(look.skin);
  const lens = look.kind === "reverse" ? "#E0202A" : "#FFFFFF";
  const head: React.ReactNode[] = [];
  if (look.ownHead) {
    // the costume draws the head
  } else if (side) {
    // profile, facing +x
    head.push(shape(H([[-0.1, -0.04], [0.085, -0.04], [0.075, 0.08], [-0.085, 0.1]]), cowl, "neck", { smoothing: 1 }));
    head.push(shape(H([[-0.1, 0.04], [-0.165, 0.16], [-0.175, 0.3], [-0.13, 0.41], [-0.03, 0.47], [0.07, 0.455], [0.145, 0.4], [0.175, 0.31], [0.182, 0.27], [0.2, 0.235], [0.245, 0.185], [0.21, 0.165], [0.212, 0.135], [0.2, 0.115], [0.205, 0.095], [0.185, 0.045], [0.13, 0.005], [0.05, 0.01]]), cowl, "skull", { smoothing: 2 }));
    if (isHero) {
      head.push(detail(H([[0.115, 0.215], [0.19, 0.238], [0.245, 0.185], [0.21, 0.165], [0.212, 0.135], [0.2, 0.115], [0.205, 0.095], [0.185, 0.045], [0.13, 0.008], [0.075, 0.03], [0.07, 0.11]]), skin, "face", 0.014, 1));
      head.push(detail(H([[0.075, 0.03], [0.13, 0.008], [0.185, 0.045], [0.14, 0.05], [0.09, 0.09]]), dark(look.skin, 0.2), "jawsh", 0, 1));
      head.push(detail(H([[-0.1, 0.05], [-0.165, 0.16], [-0.175, 0.3], [-0.13, 0.41], [-0.07, 0.445], [-0.11, 0.33], [-0.1, 0.18], [-0.04, 0.04]]), dark(look.torso), "cowlsh", 0, 2));
      head.push(detail(H(eyes === "wide" ? [[0.085, 0.225], [0.1, 0.305], [0.17, 0.3], [0.178, 0.245], [0.13, 0.222]] : eyes === "shut" ? [[0.09, 0.25], [0.17, 0.262], [0.17, 0.25], [0.09, 0.238]] : [[0.078, 0.238], [0.118, 0.275], [0.176, 0.292], [0.18, 0.25], [0.13, 0.228]]), lens, "eye", 0.02, 1));
      head.push(stroke(H([[0.07, 0.275], [0.12, 0.305], [0.185, 0.305]]), 0.022, "brow"));
      head.push(detail(H(place(WING, [-0.03, 0.26], -1, 1, -18)), tone(look.trim ?? "#FFCB2E"), "wing", 0.018));
      head.push(detail(H(ellipse(-0.03, 0.25, 0.045, 0.05, 12)), tone(look.trim ?? "#FFCB2E"), "ear", 0.016));
    } else if (face) {
      head.push(detail(H([[-0.02, 0.22], [0.0, 0.265], [0.03, 0.24], [0.02, 0.2]]), dark(look.skin, 0.25), "earc", 0, 1));
      if (look.hairStyle !== "bald") head.push(detail(H(look.hairStyle === "long" ? [[-0.12, -0.12], [-0.21, 0.1], [-0.2, 0.32], [-0.13, 0.44], [-0.02, 0.495], [0.09, 0.47], [0.17, 0.39], [0.17, 0.31], [0.08, 0.36], [0.0, 0.33], [-0.03, 0.2], [-0.03, 0.02]] : [[-0.13, 0.12], [-0.185, 0.2], [-0.185, 0.32], [-0.13, 0.43], [-0.02, 0.49], [0.09, 0.47], [0.17, 0.39], [0.175, 0.31], [0.09, 0.36], [0.0, 0.34], [-0.04, 0.26], [-0.06, 0.15]]), tone(look.hair ?? "#222"), "hair", 0.02, 2));
      else head.push(detail(H([[-0.13, 0.1], [-0.18, 0.2], [-0.17, 0.3], [-0.1, 0.3], [-0.06, 0.18]]), tone(look.hair ?? "#DDD"), "hair", 0.016, 2));
      if (look.hairStyle === "bun") head.push(detail(H(ellipse(-0.12, 0.48, 0.085, 0.08, 14)), tone(look.hair ?? "#222"), "bun", 0.02));
      head.push(detail(H(eyes === "shut" ? [[0.1, 0.25], [0.15, 0.25], [0.15, 0.24], [0.1, 0.24]] : ellipse(0.125, 0.25, 0.02, eyes === "wide" ? 0.034 : 0.026, 10)), INK, "eye"));
      head.push(stroke(H([[0.085, 0.305], [0.125, 0.32], [0.165, 0.3]]), 0.02, "brow"));
    }
    if (face) head.push(mouth === "open" ? detail(H([[0.13, 0.1], [0.203, 0.125], [0.2, 0.07], [0.15, 0.055]]), "#5A1420", "mouth", 0.014, 1) : stroke(H(mouth === "frown" ? [[0.135, 0.085], [0.17, 0.105], [0.203, 0.1]] : [[0.135, 0.105], [0.17, 0.098], [0.205, 0.108]]), 0.02, "mouth"));
  } else {
    // front
    const mir = (pts: Pt[]) => pts.map(([x, y]) => [-x, y] as Pt).reverse();
    head.push(shape(H([[-0.1, -0.06], [0.1, -0.06], [0.09, 0.1], [-0.09, 0.1]]), cowl, "neck", { smoothing: 1 }));
    const HEADF: Pt[] = [[-0.172, 0.27], [-0.165, 0.37], [-0.105, 0.455], [0, 0.48], [0.105, 0.455], [0.165, 0.37], [0.172, 0.27], [0.16, 0.15], [0.118, 0.05], [0.058, -0.004], [0, -0.014], [-0.058, -0.004], [-0.118, 0.05], [-0.16, 0.15]];
    if (isHero) {
      head.push(detail(H(place(WING, [0.165, 0.27], 1, 1, 0)), tone(look.trim ?? "#FFCB2E"), "wingR", 0.02));
      head.push(detail(H(place(WING, [-0.165, 0.27], -1, 1, 0)), tone(look.trim ?? "#FFCB2E"), "wingL", 0.02));
    }
    if (!isHero && look.hairStyle === "long") head.push(shape(H([[-0.21, -0.12], [-0.23, 0.3], [-0.14, 0.47], [0, 0.52], [0.14, 0.47], [0.23, 0.3], [0.21, -0.12], [0.1, -0.06], [-0.1, -0.06]]), tone(look.hair ?? "#222"), "hairback", { smoothing: 2 }));
    head.push(shape(H(HEADF), cowl, "skull", { smoothing: 2 }));
    if (isHero) {
      head.push(detail(H([[0.07, 0.465], [0.16, 0.37], [0.168, 0.27], [0.155, 0.15], [0.115, 0.06], [0.06, 0.012], [0.105, 0.12], [0.125, 0.27], [0.11, 0.39]]), dark(look.torso), "cowlsh", 0, 2));
      head.push(detail(H([[-0.11, 0.4], [-0.06, 0.445], [-0.03, 0.43], [-0.09, 0.37]]), lite(look.torso, 0.35), "cowlhi", 0, 2));
      // the open lower face
      head.push(detail(H([[-0.108, 0.168], [-0.055, 0.155], [-0.02, 0.178], [0, 0.205], [0.02, 0.178], [0.055, 0.155], [0.108, 0.168], [0.108, 0.105], [0.08, 0.042], [0.038, 0.006], [0, -0.002], [-0.038, 0.006], [-0.08, 0.042], [-0.108, 0.105]]), skin, "face", 0.016, 2));
      head.push(detail(H([[0.066, 0.158], [0.104, 0.166], [0.104, 0.105], [0.077, 0.046], [0.04, 0.012], [0.062, 0.065], [0.078, 0.12]]), dark(look.skin, 0.16), "facesh", 0, 1));
      // a small nose: one short line
      head.push(stroke(H([[0.012, 0.15], [0.02, 0.128], [0.004, 0.122]]), 0.012, "nose"));
      const E = -0.052; // the lenses sit across the middle of the head, not up on the forehead
      const eye = (): Pt[] =>
        (eyes === "wide"
          ? [[0.03, 0.262], [0.042, 0.35], [0.132, 0.362], [0.152, 0.296], [0.104, 0.254]]
          : eyes === "happy"
            ? [[0.03, 0.276], [0.066, 0.326], [0.138, 0.334], [0.148, 0.302], [0.092, 0.286]]
            : eyes === "shut"
              ? [[0.032, 0.288], [0.146, 0.302], [0.146, 0.29], [0.032, 0.276]]
              : eyes === "angry"
                ? [[0.026, 0.266], [0.05, 0.3], [0.144, 0.346], [0.156, 0.296], [0.104, 0.256]]
                : [[0.03, 0.264], [0.044, 0.326], [0.138, 0.348], [0.154, 0.294], [0.104, 0.254]]
        ).map(([x, y]) => [x * 1.06, y + E] as Pt);
      head.push(detail(H(eye()), lens, "eyeR", 0.022, 2));
      head.push(detail(H(mir(eye())), lens, "eyeL", 0.022, 2));
      if (eyes === "angry") {
        head.push(stroke(H([[0.014, 0.236], [0.07, 0.275], [0.165, 0.318]]), 0.022, "browR"));
        head.push(stroke(H([[-0.014, 0.236], [-0.07, 0.275], [-0.165, 0.318]]), 0.022, "browL"));
      }
    } else {
      head.push(detail(H([[0.07, 0.465], [0.16, 0.37], [0.168, 0.27], [0.155, 0.15], [0.115, 0.06], [0.06, 0.012], [0.105, 0.12], [0.125, 0.27], [0.11, 0.39]]), dark(look.skin, 0.16), "facesh", 0, 2));
      if (look.hairStyle !== "bald") head.push(detail(H([[-0.178, 0.25], [-0.185, 0.38], [-0.11, 0.48], [0, 0.51], [0.11, 0.48], [0.185, 0.38], [0.178, 0.25], [0.14, 0.34], [0.06, 0.4], [-0.04, 0.36], [-0.13, 0.37]]), tone(look.hair ?? "#222"), "hair", 0.02, 2));
      else head.push(detail(H([[-0.17, 0.2], [-0.19, 0.3], [-0.15, 0.36], [-0.14, 0.25]]), tone(look.hair ?? "#DDD"), "hairL", 0.014, 1), detail(H([[0.17, 0.2], [0.19, 0.3], [0.15, 0.36], [0.14, 0.25]]), tone(look.hair ?? "#DDD"), "hairR", 0.014, 1));
      if (look.hairStyle === "bun") head.push(detail(H(ellipse(0, 0.56, 0.09, 0.08, 14)), tone(look.hair ?? "#222"), "bun", 0.02));
      if (face) for (const sx of [-1, 1]) {
        head.push(detail(H(eyes === "shut" ? [[sx * 0.05, 0.25], [sx * 0.11, 0.25], [sx * 0.11, 0.238], [sx * 0.05, 0.238]] : ellipse(sx * 0.078, 0.25, 0.022, eyes === "wide" ? 0.036 : 0.028, 10)), INK, `eye${sx}`));
        head.push(stroke(H([[sx * 0.035, eyes === "angry" ? 0.29 : 0.315], [sx * 0.08, 0.325], [sx * 0.125, eyes === "wide" ? 0.34 : 0.31]]), 0.02, `brow${sx}`));
      }
      if (face) head.push(detail(H([[0, 0.2], [0.026, 0.145], [0.002, 0.14]]), dark(look.skin, 0.28), "nose"));
    }
    const m: Record<Mouth, Pt[]> = {
      flat: [[-0.05, 0.085], [0, 0.082], [0.05, 0.085]],
      smirk: [[-0.058, 0.088], [-0.02, 0.078], [0.03, 0.084], [0.06, 0.102], [0.07, 0.118]],
      frown: [[-0.05, 0.07], [0, 0.088], [0.05, 0.07]],
      open: [],
      grit: [],
    };
    if (!face) { /* the costume draws the mouth */ }
    else if (mouth === "open") head.push(detail(H([[-0.05, 0.1], [0.05, 0.1], [0.04, 0.04], [0, 0.028], [-0.04, 0.04]]), "#5A1420", "mouth", 0.016, 1), detail(H([[-0.035, 0.098], [0.035, 0.098], [0.03, 0.085], [-0.03, 0.085]]), "#FFFFFF", "teeth"));
    else if (mouth === "grit") head.push(detail(H([[-0.06, 0.105], [0.06, 0.105], [0.052, 0.06], [-0.052, 0.06]]), "#FFFFFF", "mouth", 0.018, 1), stroke(H([[-0.055, 0.083], [0.055, 0.083]]), 0.012, "teethline"));
    else head.push(stroke(H(m[mouth]), 0.022, "mouth"));

  }

  return (
    <group position={position} scale={scale}>
      {shadow ? <BlobShadow radius={0.6} color={shadowColor} /> : null}
      <group scale={[facing, 1, 1]}>
        {underNodes}
        {side ? armParts(S.armL, "aL", true, 1, pose.fingL) : null}
        {legParts(S.legL, "lL", true)}
        {side ? null : legParts(S.legR, "lR", false)}
        {!side && !frontL ? armParts(S.armL, "aL", true, 1, pose.fingL) : null}
        {!side && !frontR ? armParts(S.armR, "aR", false, -1, pose.fingR) : null}
        {side ? null : S.extra.flatMap((e, i) => [...armParts(e.L, `x${i}L`, false, 1, pose.extra?.[i]?.fingL), ...armParts(e.R, `x${i}R`, false, -1, pose.extra?.[i]?.fingR)])}
        {far ? far(ctx) : null}
        {look.skirt ? shape([S.sp(-0.2, 0.22), S.sp(0.2, 0.22), S.sp(0.3, -0.42), S.sp(-0.3, -0.42)], tone(look.skirt), "skirt", { smoothing: 1 }) : null}
        {shape(torsoPts, tone(look.torso), "torso")}
        {/* drawn shadow down one side of the chest, a highlight on the other */}
        {detail([S.sp(lerp(0.3, 0.19, view) * b, 0.9), S.sp(lerp(0.285, 0.225, view) * b, 0.76), S.sp(lerp(0.2, 0.16, view) * b, 0.52), S.sp(lerp(0.15, 0.105, view), 0.3), S.sp(lerp(0.17, 0.12, view), 0.02), S.sp(lerp(0.07, 0.03, view), 0.02), S.sp(lerp(0.08, 0.04, view), 0.3), S.sp(lerp(0.12, 0.08, view) * b, 0.55), S.sp(lerp(0.19, 0.14, view) * b, 0.78)], dark(look.torso), "torsosh", 0, 2)}
        {isHero ? detail([S.sp(lerp(-0.2, -0.1, view), 0.84), S.sp(lerp(-0.12, -0.05, view), 0.9), S.sp(lerp(-0.1, -0.04, view), 0.8), S.sp(lerp(-0.2, -0.1, view), 0.7)], lite(look.torso, 0.3), "torsohi", 0, 2) : null}
        {isHero ? stroke([S.sp(lerp(-0.2, -0.02, view), 0.6), S.sp(lerp(-0.09, 0.06, view), 0.555), S.sp(lerp(0, 0.12, view), 0.585), S.sp(lerp(0.09, 0.17, view), 0.555), S.sp(lerp(0.2, 0.2, view), 0.6)], 0.018, "pecs") : null}
        {isHero ? stroke([S.sp(lerp(0, 0.1, view), 0.52), S.sp(lerp(0, 0.09, view), 0.26)], 0.012, "abs") : null}
        {/* belt: a lightning line round the waist */}
        {isHero && look.trim ? detail([waistA, S.sp(lerp(-0.08, -0.04, view), 0.15), beltV, S.sp(lerp(0.08, 0.09, view), 0.15), waistB, S.sp(lerp(0.16, 0.115, view), 0.14), S.sp(lerp(0.08, 0.09, view), 0.09), S.sp(lerp(0, 0.06, view), 0.03), S.sp(lerp(-0.08, -0.04, view), 0.09), S.sp(lerp(-0.16, -0.11, view), 0.14)], tone(look.trim), "belt", 0.012) : null}
        {!isHero ? detail([...right.slice(0, 3), ...left.slice(-3), crotch], tone(look.leg), "pants", 0, 1) : null}
        {/* chest emblem */}
        {isHero ? detail(place(ellipse(0, 0, 0.115, 0.115, 20), chest, chestW, 1, -S.lean), look.kind === "reverse" ? "#14101A" : "#FFFFFF", "disc", 0.02) : null}
        {isHero ? detail(place(BOLT, chest, chestW * 1.05, 1.05, -S.lean), look.kind === "reverse" ? "#E0202A" : "#FFCB2E", "bolt", 0.012) : null}
        {side ? legParts(S.legR, "lR", false) : null}
        {over ? over(ctx) : null}
        {head}
        {top ? top(ctx) : null}
        {frontL ? inFront(() => armParts(S.armL, "aL", true, 1, pose.fingL)) : null}
        {frontR ? inFront(() => armParts(S.armR, "aR", false, -1, pose.fingR)) : null}
        {last ? last(ctx) : null}
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ run cycle (side view)
// Keyed like a drawn sprint: contact, down, push-off, toe-off, kick-back, pass, knee drive, reach.
const KEYS: { thigh: number; shin: number; foot: number }[] = [
  { thigh: 38, shin: 14, foot: -18 },
  { thigh: 14, shin: -22, foot: 0 },
  { thigh: -22, shin: -44, foot: 22 },
  { thigh: -36, shin: -70, foot: 55 },
  { thigh: -14, shin: -128, foot: 60 },
  { thigh: 34, shin: -100, foot: 40 },
  { thigh: 64, shin: -24, foot: 10 },
  { thigh: 56, shin: 22, foot: -14 },
];
const cyc = (ph: number, f: (k: (typeof KEYS)[number]) => number) => {
  const n = KEYS.length;
  const x = (((ph / (Math.PI * 2)) % 1) + 1) % 1 * n;
  const i = Math.floor(x);
  const t = x - i;
  const p = (j: number) => f(KEYS[(((i + j) % n) + n) % n]);
  const [a, b, c, d] = [p(-1), p(0), p(1), p(2)];
  // Catmull-Rom through the keys
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
};

/** A full sprint pose for a cycle angle in radians. `amount` 0 = standing, 1 = flat out. */
export const sprint = (ph: number, amount = 1, lean = 24): Pose => {
  const leg = (p: number): [number, number] => [cyc(p, (k) => k.thigh) * amount + 3 * (1 - amount), cyc(p, (k) => k.shin) * amount];
  const arm = (p: number): [number, number] => {
    const u = -Math.cos(p - 0.6) * 58 * amount;
    return [u, u + lerp(14, 92, amount) + 16 * amount * Math.cos(p - 0.6)];
  };
  return {
    view: 1,
    lean: lean * amount,
    head: -lean * 0.55 * amount,
    legR: leg(ph),
    legL: leg(ph + Math.PI),
    footR: cyc(ph, (k) => k.foot) * amount,
    footL: cyc(ph + Math.PI, (k) => k.foot) * amount,
    armR: arm(ph + Math.PI),
    armL: arm(ph),
    lift: 0.1 * amount * Math.abs(Math.sin(ph + 0.5)) ** 2,
  };
};

/** Blend two poses (same view). */
export const mixPose = (a: Pose, b: Pose, t: number): Pose => {
  const m = (x: number | undefined, y: number | undefined) => lerp(x ?? 0, y ?? 0, t);
  const m2 = (x?: [number, number], y?: [number, number]): [number, number] | undefined => (x && y ? [lerp(x[0], y[0], t), lerp(x[1], y[1], t)] : (y ?? x));
  return { view: lerp(a.view ?? 1, b.view ?? 1, t), lean: m(a.lean, b.lean), head: m(a.head, b.head), armR: m2(a.armR, b.armR), armL: m2(a.armL, b.armL), legR: m2(a.legR, b.legR), legL: m2(a.legL, b.legL), footR: m(a.footR, b.footR), footL: m(a.footL, b.footL), lift: m(a.lift, b.lift), thighK: lerp(a.thighK ?? 1, b.thighK ?? 1, t), ...(a.handR !== undefined || b.handR !== undefined ? { handR: lerp(a.handR ?? a.armR?.[1] ?? 0, b.handR ?? b.armR?.[1] ?? 0, t) } : {}), ...(a.handL !== undefined || b.handL !== undefined ? { handL: lerp(a.handL ?? a.armL?.[1] ?? 0, b.handL ?? b.armL?.[1] ?? 0, t) } : {}) };
};
