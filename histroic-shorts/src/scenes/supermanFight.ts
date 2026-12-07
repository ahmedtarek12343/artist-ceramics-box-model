import { FaceMood } from "../characters/face";
import { HERO_EYE_SIDE, HeroExpr } from "../characters/faceHero";
import { mixPose, Pose } from "../characters/Figure";
import { heroJoints, HeroWho } from "../characters/Hero";
import { FLY } from "./supermanPoses";

// The fight in "Superman vs the Sentry": one piece of choreography on its own clock `t`.
// t = 0 is the first frame of the video (the two beams locked); the ending plays t = -89..0 and so runs straight
// back into the opening. Everything is drawn in profile on the plane z = 0; x is across, y is up, the ground is y = 0.

type Pt = [number, number];
type Ease = "io" | "out" | "in" | "snap" | "lin";
const EZ: Record<Ease, (x: number) => number> = {
  io: (x) => x * x * (3 - 2 * x),
  out: (x) => 1 - (1 - x) ** 3,
  in: (x) => x * x,
  snap: (x) => 1 - (1 - x) ** 5,
  lin: (x) => x,
};
const DEG = Math.PI / 180;
const rot = (q: Pt, deg: number): Pt => [q[0] * Math.cos(deg * DEG) - q[1] * Math.sin(deg * DEG), q[0] * Math.sin(deg * DEG) + q[1] * Math.cos(deg * DEG)];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const side = (p: Partial<Pose>): Pose => ({ view: 1, ...p, footR: p.footR ?? p.legR?.[1] ?? 0, footL: p.footL ?? p.legL?.[1] ?? 0 });

/** Fighting poses, in profile and facing +x. */
export const FIGHT = {
  /** Firing up at him: chin up, fists down and back, braced. */
  beamUp: side({ lean: -6, head: -36, armR: [14, 58], armL: [-42, 4], legR: [26, 2], legL: [-22, -46], footR: 40, footL: 60 }),
  /** The same, leaning into it: winning the push. */
  beamUpPush: side({ lean: 8, head: -46, armR: [-10, 56], armL: [-64, -26], legR: [36, -6], legL: [-30, -62], footR: 40, footL: 66 }),
  /** The same, bent back by the other beam. */
  beamUpBack: side({ lean: -22, head: -24, armR: [56, 118], armL: [-10, 50], legR: [40, 16], legL: [-4, -30], footR: 30, footL: 50 }),
  /** Firing down at him from above: bent over it, arms thrown back, legs trailing. */
  beamDown: side({ lean: 24, head: 22, armR: [-16, 34], armL: [-56, -26], legR: [2, -34], legL: [-24, -62], footR: 60, footL: 70 }),
  beamDownPush: side({ lean: 34, head: 14, armR: [-44, -6], armL: [-74, -50], legR: [-10, -52], legL: [-34, -78], footR: 66, footL: 74 }),
  beamDownBack: side({ lean: 8, head: 34, armR: [20, 80], armL: [-30, 20], legR: [30, -6], legL: [0, -40], footR: 50, footL: 60 }),
  /** A straight punch on the spot. */
  jab: side({ lean: 14, head: -8, armR: [90, 93], armL: [-46, 44], legR: [34, 4], legL: [-30, -58], footR: 40, footL: 64 }),
  /** The arm cocked for it. */
  cock: side({ lean: -8, head: -6, armR: [-36, 70], armL: [58, 118], legR: [30, 0], legL: [-22, -50], footR: 40, footL: 60 }),
  /** A swinging hook. */
  hook: side({ lean: 16, head: -4, armR: [84, 118], armL: [-58, 10], legR: [30, 2], legL: [-28, -56], footR: 40, footL: 62 }),
  /** An uppercut at the top of its swing. */
  upper: side({ lean: -8, head: -26, armR: [132, 172], armL: [-56, 14], legR: [18, -6], legL: [-22, -58], footR: 46, footL: 66 }),
  /** Both fists clasped overhead... */
  hammerUp: side({ lean: -14, head: 10, armR: [166, 188], armL: [152, 176], legR: [24, -44], legL: [-8, -64], footR: 60, footL: 70 }),
  /** ...and brought down. */
  hammerDown: side({ lean: 36, head: 8, armR: [46, 52], armL: [34, 42], legR: [-6, -52], legL: [-30, -84], footR: 66, footL: 76 }),
  /** Forearms up, taking it. */
  block: side({ lean: -8, head: 10, armR: [64, 166], armL: [48, 150], legR: [32, 0], legL: [-12, -50], footR: 40, footL: 60 }),
  /** Swaying back out of the way. */
  dodge: side({ lean: -36, head: 16, armR: [8, 62], armL: [-44, -4], legR: [46, 14], legL: [12, -26], footR: 30, footL: 50 }),
  /** A kick straight out. */
  kick: side({ lean: -24, head: 6, armR: [-54, 8], armL: [52, 112], legR: [96, 93], legL: [-8, -46], footR: 30, footL: 60 }),
  /** The knee up before it. */
  chamber: side({ lean: -6, head: 0, armR: [-30, 40], armL: [40, 110], legR: [84, -20], legL: [-8, -40], footR: 20, footL: 60 }),
  /** Down on the ground after a fall: one knee, one hand. */
  crouch: side({ lean: 30, head: -6, armR: [18, 26], armL: [-52, -14], legR: [76, -14], legL: [16, -88], footR: 0, footL: 80 }),
  /** Getting up from it, looking up. */
  rise: side({ lean: 14, head: -34, armR: [24, 70], armL: [-36, 6], legR: [50, -10], legL: [-6, -50], footR: 10, footL: 60 }),
  /** Knocked through the air head first on his back. */
  fall: side({ lean: -20, head: 20, armR: [100, 130], armL: [120, 150], legR: [70, 30], legL: [90, 54], footR: 20, footL: 20 }),
  /** A punch thrown across his own body in flight; two of these meet as a cross-counter. */
  cross: side({ lean: 0, head: -28, armR: [140, 150], armL: [-30, -52], legR: [8, -8], legL: [-12, -30], footR: 62, footL: 70 }),
  /** The same a moment after the other fist lands on his face. */
  crossHit: side({ lean: -4, head: 16, armR: [138, 146], armL: [-20, -40], legR: [16, -14], legL: [-8, -36], footR: 62, footL: 70 }),
};
const P = { ...FLY, ...FIGHT };
const mix = mixPose;

export type FKey = {
  t: number;
  pose: Pose;
  /** Where his belly is. */
  at?: Pt;
  /** Or: where his leading fist is. */
  fist?: Pt;
  /** Or: where his leading foot is. */
  foot?: Pt;
  /** Or: standing on the ground at this x. */
  ground?: number;
  /** The body's turn, degrees. */
  turn?: number;
  /** Flying fist first in this direction (degrees from +x): sets the turn and the way he faces. */
  fly?: number;
  face?: 1 | -1;
  /** Shapes the move INTO this key. */
  ease?: Ease;
  mood?: FaceMood;
  expr?: HeroExpr | null;
  glow?: number;
  /** He gets here so fast he leaves copies of himself behind. */
  ghost?: boolean;
};
type RKey = Required<Pick<FKey, "t" | "pose" | "at" | "turn" | "face" | "ease" | "mood" | "glow">> & { expr?: HeroExpr; ghost: boolean; lead: boolean };

/** The point a fighter is held by: just above the hips. */
const pinOf = (who: HeroWho, pose: Pose): Pt => {
  const J = heroJoints(who, pose);
  return [J.hip[0], J.hip[1] + 0.3 * J.h];
};
const resolve = (who: HeroWho, keys: FKey[]): RKey[] => {
  const out: RKey[] = [];
  let at: Pt = [0, 3];
  let turn = 0;
  let face: 1 | -1 = 1;
  let mood: FaceMood = "angry";
  let expr: HeroExpr | undefined;
  let glow = 0.5;
  for (const k of keys) {
    const lead = k.fly !== undefined;
    if (k.fly !== undefined) {
      face = Math.cos(k.fly * DEG) >= 0 ? 1 : -1;
      turn = k.fly - 90;
    }
    if (k.face) face = k.face;
    if (k.turn !== undefined) turn = k.turn;
    const J = heroJoints(who, k.pose);
    const pin = pinOf(who, k.pose);
    const rel = (q: Pt): Pt => rot([face * (q[0] - pin[0]), q[1] - pin[1]], turn);
    if (k.fist) {
      const r = rel(J.armR.tip);
      at = [k.fist[0] - r[0], k.fist[1] - r[1]];
    } else if (k.foot) {
      const r = rel(J.legR.toe);
      at = [k.foot[0] - r[0], k.foot[1] - r[1]];
    } else if (k.ground !== undefined) {
      at = [k.ground, pin[1] + 0.02];
    } else if (k.at) at = k.at;
    if (k.mood) mood = k.mood;
    if (k.expr !== undefined) expr = k.expr ?? undefined;
    if (k.glow !== undefined) glow = k.glow;
    out.push({ t: k.t, pose: k.pose, at, turn, face, ease: k.ease ?? "io", mood, expr, glow, ghost: !!k.ghost, lead });
  }
  return out;
};

export type Fighter = {
  who: HeroWho;
  /** The belly, in the world. */
  at: Pt;
  /** Where to put the figure's group, and its turn. */
  pos: Pt;
  turn: number;
  face: 1 | -1;
  pose: Pose;
  mood: FaceMood;
  expr?: HeroExpr;
  glow: number;
  ghost: boolean;
  /** World points on him. */
  eye: Pt;
  chest: Pt;
  headAt: Pt;
};
const sample = (who: HeroWho, K: RKey[], t: number): Fighter => {
  let i = 0;
  while (i < K.length - 2 && t >= K[i + 1].t) i++;
  const a = K[i];
  const b = K[i + 1];
  const x = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
  const done = t >= b.t;
  const e = EZ[b.ease](x);
  const at: Pt = [lerp(a.at[0], b.at[0], e), lerp(a.at[1], b.at[1], e)];
  // a dash takes the way it faces and its turn from where it is going
  const face = done || b.lead ? b.face : a.face;
  const turn = b.lead && a.face !== b.face ? b.turn : lerp(a.turn, b.turn, b.lead ? EZ.snap(x) : e);
  const pose = mix(a.pose, b.pose, b.lead ? EZ.snap(x) : e);
  const J = heroJoints(who, pose);
  const pin = pinOf(who, pose);
  const w = (q: Pt): Pt => {
    const r = rot([face * (q[0] - pin[0]), q[1] - pin[1]], turn);
    return [at[0] + r[0], at[1] + r[1]];
  };
  const o = rot([-face * pin[0], -pin[1]], turn);
  const cur = done ? b : a;
  return { who, at, pos: [at[0] + o[0], at[1] + o[1]], turn, face, pose, mood: cur.mood, expr: cur.expr, glow: lerp(a.glow, b.glow, x), ghost: b.ghost && !done && x > 0.05, eye: w(J.head(HERO_EYE_SIDE[0], HERO_EYE_SIDE[1])), chest: w(J.chest), headAt: w(J.head(0.04, 0.24)) };
};

// ------------------------------------------------------------------ the choreography
/** Where each hovers while the beams are locked: Superman low on the left, the Sentry high on the right. */
const SB: Pt = [-1.55, 2.7];
const NB: Pt = [1.55, 6.7];
/** The last clash: both fly in fist first and their fists meet here, then they push against each other. */
export const MEET: Pt = [0.15, 5.4];
const MS: Pt = [MEET[0] - 0.05, MEET[1]];
const MN: Pt = [MEET[0] + 0.05, MEET[1]];

const SUPER: FKey[] = [
  // ---- the ending: "So who wins?"
  { t: -89, pose: P.hover, at: [-1.6, 4.4], face: 1, mood: "angry", glow: 0.5 },
  { t: -82, pose: P.block, at: [-1.2, 4.7], expr: "grit" },
  { t: -77, pose: P.block, at: [-0.95, 4.95] },
  { t: -76, pose: mix(P.block, P.fall, 0.6), at: [-1.0, 4.95], ease: "snap", expr: "pain" }, // "wins": kicked
  { t: -71, pose: P.fall, at: [-1.6, 3.3], turn: 34, ease: "out" },
  { t: -68, pose: P.cock, at: [-1.55, 3.2], turn: 0, expr: "grit" },
  { t: -64, pose: P.upper, fist: [0.5, 5.8], turn: -8, ease: "in", expr: "shout" }, // lands
  { t: -59, pose: P.upper, at: [0.15, 4.5], turn: -4, ease: "out" },
  // "Honestly..."
  { t: -46, pose: P.hover, at: SB, turn: 0, expr: null },
  { t: -30, pose: mix(P.hover, P.beamUp, 0.3), at: [SB[0], SB[1] + 0.08], glow: 0.5 },
  { t: -19, pose: mix(P.hover, P.beamUpBack, 0.6), at: [SB[0] - 0.08, SB[1] - 0.05], glow: 0.97, expr: "grit" }, // the eyes light
  // "...it's not even close": both fire, the beams lock. t = 0 is frame 0 of the video.
  { t: -16, pose: P.beamUp, at: SB, ease: "snap", glow: 1, expr: "shout" },
  { t: 0, pose: P.beamUp, at: SB },
  { t: 9, pose: P.beamUpPush, at: [SB[0] + 0.14, SB[1] + 0.16] },
  { t: 18, pose: P.beamUpBack, at: [SB[0] - 0.2, SB[1] - 0.22], expr: "grit" },
  { t: 27, pose: P.beamUp, at: SB, expr: "shout" },
  // the beams burst apart
  { t: 28, pose: P.beamUpBack, at: [SB[0] - 0.12, SB[1] - 0.1], ease: "snap", glow: 0.6, expr: "grit" },
  { t: 33, pose: mix(P.hover, P.beamUpBack, 0.4), at: [SB[0] - 0.3, SB[1] - 0.1], ease: "out", glow: 0.5 },
  // "Sentry": he pulls back... and lands one, the fist driving through after the hit
  { t: 37, pose: P.hover, at: [-1.3, 4.45] },
  { t: 43, pose: P.cock, at: [-1.75, 4.25], turn: -8, ease: "out", expr: "grit" },
  { t: 47, pose: P.jab, fist: [0.86, 5.62], turn: 4, ease: "in", expr: "shout" },
  { t: 49, pose: P.jab, fist: [0.9, 5.63], turn: 4, ease: "lin" }, // the hit holds for a beat
  { t: 53, pose: P.jab, fist: [1.12, 5.6], turn: 8, ease: "out" }, // ...and follows through
  { t: 61, pose: P.hover, at: [-0.6, 4.9], turn: 0, expr: "grit" },
  { t: 66, pose: P.hover, at: [-0.6, 4.9], mood: "wide", expr: null },
  // ...and takes one back
  { t: 67, pose: P.recoil, at: [-0.66, 4.95], turn: 20, ease: "snap", expr: "pain", mood: "angry" },
  { t: 69, pose: P.recoil, at: [-0.7, 4.94], turn: 23, ease: "lin" },
  { t: 77, pose: P.recoil, at: [-1.6, 4.5], turn: 36, ease: "out" },
  { t: 88, pose: P.hover, at: [-1.45, 4.6], turn: 0, expr: "grit" },
  { t: 100, pose: P.hover, at: [-1.5, 4.8], glow: 0.6 },
  // "...has to lose": both draw back and fly in fist first; the fists meet and they push
  { t: 107, pose: P.wind, at: [-2.05, 5.05], turn: -90, glow: 1, expr: "grit" },
  { t: 113, pose: P.punch, fist: MS, fly: 0, ease: "in", expr: "shout" },
  { t: 115, pose: P.press, fist: MS, ease: "lin" },
  { t: 119, pose: P.press, fist: [MS[0] + 0.14, MS[1] + 0.02], expr: "grit" },
  { t: 124, pose: P.press, fist: [MS[0] - 0.1, MS[1] - 0.02], expr: "shout" },
  { t: 129, pose: P.press, fist: [MS[0] + 0.05, MS[1]] },
  { t: 136, pose: P.press, fist: [MS[0] + 0.02, MS[1]] },
];

const SENTRY: FKey[] = [
  // ---- the ending
  { t: -89, pose: P.hover, at: [1.7, 5.3], face: -1, mood: "angry", glow: 0.6 },
  { t: -84, pose: P.chamber, at: [1.8, 5.4], expr: "grit" },
  { t: -76, pose: P.kick, foot: [-0.62, 5.3], ease: "in", expr: "shout" }, // "wins": lands
  { t: -72, pose: P.kick, foot: [-0.62, 5.3] },
  { t: -67, pose: P.hover, at: [0.6, 4.9], expr: "grin" },
  { t: -65, pose: P.hover, at: [0.6, 4.9], mood: "wide", expr: null },
  { t: -64, pose: P.recoil, at: [0.66, 5.0], turn: -20, ease: "snap", expr: "pain", mood: "angry" }, // uppercut
  { t: -56, pose: P.recoil, at: [1.7, 7.35], turn: -56, ease: "out" },
  { t: -47, pose: P.hover, at: NB, turn: 0, expr: null },
  { t: -40, pose: P.hover, at: [NB[0], NB[1] + 0.1], expr: "grin" },
  { t: -30, pose: mix(P.hover, P.beamDown, 0.3), at: NB, glow: 0.6 },
  { t: -19, pose: mix(P.hover, P.beamDownBack, 0.6), at: [NB[0] + 0.08, NB[1] + 0.06], glow: 0.97, expr: "grit" },
  { t: -16, pose: P.beamDown, at: NB, ease: "snap", glow: 1, expr: "shout" },
  { t: 0, pose: P.beamDown, at: NB },
  { t: 9, pose: P.beamDownBack, at: [NB[0] + 0.14, NB[1] + 0.16], expr: "grit" },
  { t: 18, pose: P.beamDownPush, at: [NB[0] - 0.16, NB[1] - 0.18], expr: "shout" },
  { t: 27, pose: P.beamDown, at: NB },
  { t: 28, pose: P.beamDownBack, at: [NB[0] + 0.12, NB[1] + 0.1], ease: "snap", glow: 0.6, expr: "grit" },
  { t: 33, pose: mix(P.hover, P.beamDownBack, 0.4), at: [NB[0] + 0.25, NB[1] + 0.1], ease: "out" },
  { t: 42, pose: P.hover, at: [1.15, 4.6], mood: "angry" },
  { t: 46, pose: P.hover, at: [1.12, 4.6], mood: "wide", expr: null },
  { t: 47, pose: P.recoil, at: [1.18, 4.66], turn: -20, ease: "snap", expr: "pain", mood: "angry" }, // punched
  { t: 49, pose: P.recoil, at: [1.22, 4.67], turn: -23, ease: "lin" },
  { t: 57, pose: P.recoil, at: [1.85, 5.3], turn: -36, ease: "out" },
  // he pulls back... and hits back
  { t: 62, pose: P.cock, at: [1.9, 5.3], turn: 8, ease: "out", expr: "grit" },
  { t: 67, pose: P.jab, fist: [-0.34, 5.92], turn: -4, ease: "in", expr: "shout" },
  { t: 69, pose: P.jab, fist: [-0.38, 5.93], turn: -4, ease: "lin" },
  { t: 73, pose: P.jab, fist: [-0.6, 5.9], turn: -8, ease: "out" },
  { t: 84, pose: P.hover, at: [1.3, 5.6], turn: 0, expr: "grin" },
  { t: 100, pose: P.hover, at: [1.8, 5.7], expr: null },
  { t: 107, pose: P.wind, at: [2.35, 5.75], turn: 90, face: -1, glow: 1, expr: "grit" },
  { t: 113, pose: P.punch, fist: MN, fly: 180, ease: "in", expr: "shout" },
  { t: 115, pose: P.press, fist: MN, ease: "lin" },
  { t: 119, pose: P.press, fist: [MN[0] + 0.14, MN[1] + 0.02], expr: "pain" },
  { t: 124, pose: P.press, fist: [MN[0] - 0.1, MN[1] - 0.02], expr: "shout" },
  { t: 129, pose: P.press, fist: [MN[0] + 0.05, MN[1]], expr: "grit" },
  { t: 136, pose: P.press, fist: [MN[0] + 0.02, MN[1]] },
];

const RS = resolve("superman", SUPER);
const RN = resolve("sentry", SENTRY);
export const fighters = (t: number): { S: Fighter; N: Fighter } => ({ S: sample("superman", RS, t), N: sample("sentry", RN, t) });

/** Blows that land: where, how big, and what kind. */
export type Hit = { t: number; at: Pt; kind: "hit" | "block" | "ground" | "big" | "meet"; size: number };
export const HITS: Hit[] = [
  { t: -76, at: [-0.64, 5.32], kind: "hit", size: 0.9 },
  { t: -64, at: [0.52, 5.84], kind: "hit", size: 1.0 },
  { t: 47, at: [0.88, 5.64], kind: "hit", size: 1.0 },
  { t: 67, at: [-0.36, 5.94], kind: "hit", size: 1.0 },
  { t: 113, at: MEET, kind: "big", size: 1.3 },
];

/** The two beams locked on each other: when they are firing and where along the line between the eyes they meet. */
export const LOCK = { from: -16, to: 28, reach: 3 };
export const lockAt = (t: number) => {
  const k = t <= 0 ? 0.5 : t <= 9 ? 0.5 + 0.13 * EZ.io(t / 9) : t <= 18 ? 0.63 - 0.3 * EZ.io((t - 9) / 9) : 0.33 + 0.17 * EZ.io((t - 18) / 9);
  return k + 0.012 * Math.sin(t * 2.3) + 0.008 * Math.sin(t * 3.7 + 1);
};
/** After the lock breaks the Sentry's beam rakes after Superman along the ground. */
export const CHASE = { from: 0, to: 0 };
/** The camera follows the two of them: what it looks at and how far back it sits. */
export const fightCam = (t: number) => {
  let x = 0;
  let y = 0;
  let R = 0;
  let wsum = 0;
  for (let k = -6; k <= 6; k++) {
    const { S, N } = fighters(t + k);
    const w = 7 - Math.abs(k);
    x += w * (S.at[0] + N.at[0]) * 0.5;
    y += w * (S.at[1] + N.at[1]) * 0.5;
    R += w * Math.max(9.2, Math.min(16.5, 6.5 + 0.95 * Math.hypot(S.at[0] - N.at[0], S.at[1] - N.at[1])));
    wsum += w;
  }
  return { x: (0.45 * x) / wsum, y: y / wsum, R: R / wsum };
};
