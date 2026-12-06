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
/** The last blow: both fly along one line and each fist lands on the other's face. */
const XC: Pt = [0.15, 6.7];
const XA = 50;
const crossOff = (() => {
  // from his own head to his own fist, as he flies up the line
  const J = heroJoints("superman", FIGHT.cross);
  const h = J.head(0.1, 0.17);
  return rot([J.armR.tip[0] - h[0], J.armR.tip[1] - h[1]], XA - 90);
})();
const xS: Pt = [XC[0] + crossOff[0] / 2, XC[1] + crossOff[1] / 2];
const xN: Pt = [XC[0] - crossOff[0] / 2, XC[1] - crossOff[1] / 2];
const xd: Pt = [Math.cos(XA * DEG), Math.sin(XA * DEG)];

const SUPER: FKey[] = [
  // ---- the ending: "So who wins?"
  { t: -89, pose: P.hover, at: [-1.7, 4.3], face: 1, mood: "angry", glow: 0.5 },
  { t: -85, pose: P.cock, at: [-1.85, 4.25], expr: "grit" },
  { t: -79, pose: P.jab, fist: [0.2, 5.5], ease: "in", expr: "shout" }, // blocked
  { t: -77, pose: P.jab, fist: [0.2, 5.5] },
  { t: -76, pose: mix(P.jab, P.fall, 0.5), at: [-0.95, 5.0], ease: "snap", expr: "pain" }, // kicked
  { t: -71, pose: P.fall, at: [-1.6, 3.3], turn: 34, ease: "out" },
  { t: -68, pose: P.cock, at: [-1.55, 3.2], turn: 0, expr: "grit" },
  { t: -64, pose: P.upper, fist: [0.5, 5.8], turn: -8, ease: "in", expr: "shout" }, // lands
  { t: -61, pose: P.upper, at: [0.2, 4.6], turn: -4, ease: "out" },
  // "Honestly..."
  { t: -46, pose: P.hover, at: SB, turn: 0, expr: null },
  { t: -30, pose: mix(P.hover, P.beamUp, 0.3), at: [SB[0], SB[1] + 0.08], glow: 0.5 },
  { t: -19, pose: mix(P.hover, P.beamUpBack, 0.6), at: [SB[0] - 0.08, SB[1] - 0.05], glow: 0.97, expr: "grit" }, // the eyes light
  // "...it's not even close": both fire, the beams lock. t = 0 is frame 0 of the video.
  { t: -16, pose: P.beamUp, at: SB, ease: "snap", glow: 1, expr: "shout" },
  { t: 0, pose: P.beamUp, at: SB },
  { t: 6, pose: P.beamUpPush, at: [SB[0] + 0.14, SB[1] + 0.16] },
  { t: 11, pose: P.beamUpBack, at: [SB[0] - 0.2, SB[1] - 0.22], expr: "grit" },
  // he breaks off, goes under the beam and comes up beneath him
  { t: 14, pose: P.punch, at: [0.0, 1.95], fly: -12, ease: "in", glow: 0.6, ghost: true },
  { t: 19, pose: P.upper, fist: [1.14, 7.34], fly: 80, turn: -8, ease: "in", expr: "shout", glow: 0.5 }, // "versus": lands
  { t: 23, pose: P.hover, at: [1.0, 6.75], turn: 0, face: 1, ease: "out", expr: "grit" },
  { t: 26, pose: P.wind, at: [1.05, 6.7], face: -1, turn: 0 },
  { t: 30, pose: P.punch, fist: [0.28, 9.35], fly: 108, ease: "in", expr: "shout" }, // hits nothing
  { t: 34, pose: mix(P.punch, P.hover, 0.5), at: [0.78, 7.85], turn: 10, face: -1, mood: "wide", expr: null },
  { t: 37, pose: P.hover, at: [0.78, 7.8], turn: 0, face: -1 },
  { t: 38, pose: P.hammerDown, at: [0.74, 7.5], turn: 30, face: -1, ease: "snap", expr: "pain", mood: "angry" }, // "Sentry": hammered
  { t: 44, pose: P.fall, at: [0.3, 1.5], turn: 150, face: -1, ease: "in" },
  { t: 45, pose: P.crouch, ground: 0.3, turn: 0, face: 1, ease: "snap" },
  { t: 51, pose: P.rise, ground: 0.3, expr: "grit" },
  { t: 54, pose: P.rise, ground: 0.3 },
  { t: 57, pose: P.dodge, at: [-1.7, 1.9], ease: "out", ghost: true }, // "Somebody's": gone when the fist arrives
  { t: 59, pose: P.cock, at: [-1.6, 2.0] },
  { t: 62, pose: P.jab, fist: [0.3, 2.74], ease: "in", expr: "shout" }, // lands
  { t: 65, pose: P.cock, at: [-0.5, 2.6], ease: "out", expr: "grit" },
  { t: 70, pose: P.jab, fist: [1.22, 5.28], ease: "in", expr: "shout" }, // blocked
  { t: 74, pose: P.jab, fist: [1.22, 5.28], expr: "grit" },
  { t: 76, pose: P.dodge, at: [-0.4, 4.65], ease: "snap", mood: "wide", expr: null }, // sways under the hook
  { t: 78, pose: mix(P.dodge, P.crouch, 0.5), at: [-0.3, 4.4], mood: "angry", expr: "grit" },
  { t: 80, pose: P.upper, fist: [1.2, 6.2], ease: "in", expr: "shout" }, // lands
  { t: 82, pose: P.upper, at: [0.75, 5.0], ease: "out" },
  { t: 86, pose: P.wind, at: [-0.75, 8.2], face: 1, turn: 0, ease: "out", ghost: true, expr: "grit" }, // behind him in a blink
  { t: 88, pose: P.wind, at: [-0.72, 8.2] },
  { t: 89, pose: P.fall, at: [-0.85, 8.0], ease: "snap", expr: "pain" }, // kicked
  { t: 93, pose: P.fall, at: [-1.3, 5.1], turn: 44, ease: "out" },
  { t: 96, pose: P.block, at: [-1.3, 4.9], turn: 0, ease: "snap", expr: "grit" },
  { t: 98, pose: P.block, at: [-1.38, 4.8], glow: 0.9 },
  { t: 99, pose: P.beamUp, at: [-1.35, 4.8], ease: "snap", glow: 1, expr: "shout" }, // heat vision, point blank
  { t: 105, pose: P.beamUpPush, at: [-1.25, 4.9] },
  { t: 108, pose: P.wind, at: [-1.4, 4.75], turn: XA - 90, glow: 0.6, expr: "grit" },
  // "...has to lose": the cross-counter
  { t: 113, pose: P.cross, fist: xS, fly: XA, ease: "in", expr: "shout" },
  { t: 114, pose: P.crossHit, fist: [xS[0] - 0.02, xS[1] - 0.02], turn: XA - 90, expr: "pain", ease: "snap" },
  { t: 126, pose: P.crossHit, fist: [xS[0] - 0.24 * xd[0], xS[1] - 0.24 * xd[1]], turn: XA - 96, ease: "out" },
];

const SENTRY: FKey[] = [
  // ---- the ending
  { t: -89, pose: P.hover, at: [1.7, 5.2], face: -1, mood: "angry", glow: 0.6 },
  { t: -85, pose: P.cock, at: [1.8, 5.25], expr: "grit" },
  { t: -80, pose: P.block, at: [0.78, 4.95], ease: "in" },
  { t: -78, pose: P.chamber, at: [0.78, 5.1] },
  { t: -76, pose: P.kick, foot: [-0.62, 5.3], ease: "in", expr: "shout" }, // "wins": lands
  { t: -73, pose: P.kick, foot: [-0.62, 5.3] },
  { t: -68, pose: P.hover, at: [0.6, 4.9], expr: "grin" },
  { t: -65, pose: P.hover, at: [0.6, 4.9], mood: "wide", expr: null },
  { t: -64, pose: P.recoil, at: [0.66, 5.0], turn: -20, ease: "snap", expr: "pain", mood: "angry" }, // uppercut
  { t: -57, pose: P.recoil, at: [1.7, 7.35], turn: -56, ease: "out" },
  { t: -48, pose: P.hover, at: NB, turn: 0, expr: null },
  { t: -40, pose: P.hover, at: [NB[0], NB[1] + 0.1], expr: "grin" },
  { t: -30, pose: mix(P.hover, P.beamDown, 0.3), at: NB, glow: 0.6 },
  { t: -19, pose: mix(P.hover, P.beamDownBack, 0.6), at: [NB[0] + 0.08, NB[1] + 0.06], glow: 0.97, expr: "grit" },
  { t: -16, pose: P.beamDown, at: NB, ease: "snap", glow: 1, expr: "shout" },
  { t: 0, pose: P.beamDown, at: NB },
  { t: 6, pose: P.beamDownBack, at: [NB[0] + 0.14, NB[1] + 0.16], expr: "grit" },
  { t: 11, pose: P.beamDownPush, at: [NB[0] - 0.16, NB[1] - 0.18], expr: "shout" },
  { t: 17, pose: P.beamDownPush, at: [NB[0] - 0.1, NB[1] - 0.1] },
  { t: 18, pose: P.beamDown, at: [NB[0] - 0.06, NB[1] - 0.1], mood: "wide", expr: null, glow: 0.6 },
  { t: 19, pose: P.recoil, at: [1.5, 6.75], turn: -26, ease: "snap", expr: "pain", mood: "angry" }, // uppercut
  { t: 25, pose: P.recoil, at: [0.45, 8.15], turn: -64, ease: "out" },
  { t: 28, pose: P.hover, at: [0.34, 8.3], turn: 0, expr: "grit" },
  { t: 31, pose: P.punch, at: [1.85, 7.5], fly: -30, ease: "in", ghost: true }, // gone
  { t: 34, pose: P.hammerUp, at: [1.45, 9.3], face: -1, turn: 0, ease: "out", expr: "shout" },
  { t: 36, pose: P.hammerUp, at: [1.45, 9.35] },
  { t: 38, pose: P.hammerDown, fist: [0.62, 8.72], ease: "in" }, // "Sentry": the hammer
  { t: 42, pose: P.hammerDown, fist: [0.6, 8.6], expr: "grit" },
  { t: 47, pose: P.wind, at: [0.95, 8.4], turn: 60 },
  { t: 57, pose: P.punch, fist: [0.42, 0.22], fly: -97, turn: 173, ease: "in", expr: "shout" }, // "Somebody's": hits the ground
  { t: 59, pose: P.punch, fist: [0.42, 0.22], turn: 173, mood: "wide", expr: null },
  { t: 61, pose: P.hover, at: [0.6, 1.72], turn: 0, face: -1 },
  { t: 62, pose: P.recoil, at: [0.66, 1.8], turn: -24, ease: "snap", expr: "pain", mood: "angry" }, // punched
  { t: 67, pose: P.recoil, at: [1.8, 4.3], turn: -70, ease: "out" },
  { t: 69, pose: P.block, at: [1.75, 4.7], turn: 0, ease: "snap", expr: "grit" },
  { t: 73, pose: P.cock, at: [1.78, 4.72] },
  { t: 76, pose: P.hook, fist: [0.42, 5.75], ease: "in", expr: "shout" }, // misses
  { t: 79, pose: P.hook, fist: [0.4, 5.72], mood: "wide", expr: null },
  { t: 80, pose: P.recoil, at: [1.5, 5.3], turn: -20, ease: "snap", expr: "pain", mood: "angry" }, // uppercut
  { t: 85, pose: P.recoil, at: [0.9, 8.0], turn: -50, ease: "out" },
  { t: 87, pose: P.chamber, at: [0.85, 8.5], turn: 0, expr: "grit" },
  { t: 89, pose: P.kick, foot: [-0.5, 8.45], ease: "in", expr: "shout" }, // lands
  { t: 92, pose: P.wind, at: [0.9, 8.7] },
  { t: 97, pose: P.punch, fist: [-0.76, 5.56], fly: -140, turn: 130, ease: "in" }, // blocked
  { t: 98, pose: P.punch, fist: [-0.76, 5.56], turn: 130, mood: "wide", expr: null },
  { t: 100, pose: P.block, at: [0.75, 6.85], turn: 0, face: -1, ease: "snap", mood: "angry", expr: "grit" }, // driven back by the heat
  { t: 105, pose: P.block, at: [1.6, 8.35], ease: "out" },
  { t: 108, pose: P.wind, at: [1.72, 8.5], turn: 110, expr: "shout", glow: 1 },
  { t: 113, pose: P.cross, fist: xN, fly: XA + 180, face: 1, ease: "in" },
  { t: 114, pose: P.crossHit, fist: [xN[0] + 0.02, xN[1] + 0.02], turn: XA + 90, face: 1, expr: "pain", ease: "snap" },
  { t: 126, pose: P.crossHit, fist: [xN[0] + 0.24 * xd[0], xN[1] + 0.24 * xd[1]], turn: XA + 84, face: 1, ease: "out" },
];

const RS = resolve("superman", SUPER);
const RN = resolve("sentry", SENTRY);
export const fighters = (t: number): { S: Fighter; N: Fighter } => ({ S: sample("superman", RS, t), N: sample("sentry", RN, t) });

/** Blows that land: where, how big, and what kind. */
export type Hit = { t: number; at: Pt; kind: "hit" | "block" | "ground" | "big" | "meet"; size: number };
export const HITS: Hit[] = [
  { t: -79, at: [0.24, 5.52], kind: "block", size: 0.5 },
  { t: -76, at: [-0.64, 5.32], kind: "hit", size: 0.9 },
  { t: -64, at: [0.52, 5.84], kind: "hit", size: 1.0 },
  { t: 19, at: [1.16, 7.38], kind: "hit", size: 1.0 },
  { t: 38, at: [0.62, 8.7], kind: "hit", size: 1.1 },
  { t: 44, at: [0.3, 0.2], kind: "ground", size: 1.2 },
  { t: 57, at: [0.42, 0.2], kind: "ground", size: 1.3 },
  { t: 62, at: [0.34, 2.76], kind: "hit", size: 0.95 },
  { t: 70, at: [1.25, 5.3], kind: "block", size: 0.55 },
  { t: 80, at: [1.22, 6.24], kind: "hit", size: 0.95 },
  { t: 89, at: [-0.52, 8.45], kind: "hit", size: 0.95 },
  { t: 97, at: [-0.78, 5.56], kind: "block", size: 0.6 },
  { t: 113, at: XC, kind: "big", size: 1.5 },
];

/** The two beams locked on each other: when they are firing and where along the line between the eyes they meet. */
export const LOCK = { from: -16, to: 11, reach: 3 };
export const lockAt = (t: number) => {
  const k = t <= 0 ? 0.5 : t <= 6 ? 0.5 + 0.13 * EZ.io(t / 6) : 0.63 - 0.36 * EZ.in((t - 6) / 5);
  return k + 0.012 * Math.sin(t * 2.3) + 0.008 * Math.sin(t * 3.7 + 1);
};
/** After the lock breaks the Sentry's beam rakes after Superman along the ground. */
export const CHASE = { from: 11, to: 17 };
/** Superman's heat vision, point blank into the Sentry's guard. */
export const HEATV = { from: 99, to: 106 };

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
