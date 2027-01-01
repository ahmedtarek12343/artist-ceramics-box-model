import React from "react";
import { Fing } from "../characters/Figure";
import { HeroWho, heroJoints } from "../characters/Hero";
import { flop, lowest } from "../characters/flop";
import { Pt, squat } from "../characters/motion";
import R from "../data/spidervsdoom4.rock.json";
import { FIST, FLAT, noise, OPEN, palm, POINT } from "./BridgeTakes";
import { Card, H, hip, joint, Mark, OPENW, oval, place, Poly, poseOf, rot, show, SKY } from "./DoomTakes";
import { bump, key, Key, Part, poseKey, PP } from "./SpiderTakes";
import { Limb, Ooze } from "./VersusTakes";

// The card takes of "Which Spider-Man Could Beat Doctor Doom?", preview v4: the fight staged again (blender/doomspidey/wshots.py says when and where; what is in the air hangs by its hips on `way`).
// A man who is thrown is a pose that his body drags about (characters/flop.ts), and nobody ever sinks into a floor: the lowest joint of him rests on it.
const S: HeroWho = "spidey2", D: HeroWho = "doom2", BL: HeroWho = "black2", CO: HeroWho = "cosmic2", FI: HeroWho = "firelord", GA: HeroWho = "galactusfar";
const b = R.b as Record<string, number> & typeof R.b, U = R.u;
const CUTS = R.cuts as unknown as Record<string, [number, number]>;
const WAY = R.way as unknown as Record<string, { a: number; p: number[][] }>;
type Node = React.ReactNode;
const pick = (F: number, list: [string, (F: number) => Node][]): Node => (list.find(([n]) => F < CUTS[n][1]) ?? list[list.length - 1])[1](F);
const sh = (fn: (F: number) => Card) => (F: number): Node => show(F, fn(F));
/** Where the hips of a flying card are (metres). */
const way = (id: string, f: number): number[] => {
  const w = WAY[id], q = Math.max(0, Math.min(w.p.length - 1.001, f - w.a)), i = Math.floor(q);
  return w.p[i].map((v, k) => v + (w.p[i + 1][k] - v) * (q - i));
};
/** A place of the set (metres: x, height) in the take of a flying card, and back. */
const inT = (id: string, f: number, X: number, Z: number): Pt => { const p = way(id, f); return [(X - p[0]) / U, (Z - p[2]) / U + SKY]; };
const world = (id: string, f: number, q: Pt): Pt => { const p = way(id, f); return [p[0] + q[0] * U, p[2] + (q[1] - SKY) * U]; };
/** A place of the take in the card's own frame. */
const own = (c: { x?: number; y?: number; face?: 1 | -1; rot?: number }, t: Pt): Pt => {
  const p = rot([t[0] - (c.x ?? 0), t[1] - (c.y ?? 0)], [0, 0], -(c.rot ?? 0));
  return [(c.face ?? 1) * p[0], p[1]];
};
const hipsOf = (c: Card, F: number): Pt => heroJoints(c.w, poseOf(c, F)).hip;
const hung = (c: Card, F: number, x = 0, z = 0): Card => { const q = place({ ...c, x: 0, y: 0 }, hipsOf(c, F)); return { ...c, x: x / U - q[0], y: z / U + SKY - q[1] }; };
/** The leg that puts its sole on a place of the card's own frame (the knee goes toward +x). */
const sole = (who: HeroWho, p: PP, k: "legR" | "legL", to: Pt): PP => {
  const J = heroJoints(who, p)[k], a = Math.hypot(J.knee[0] - J.hip[0], J.knee[1] - J.hip[1]), c = Math.hypot(J.ankle[0] - J.knee[0], J.ankle[1] - J.knee[1]);
  const d0 = Math.hypot(to[0] - J.hip[0], to[1] - J.hip[1]), d = Math.min(d0 - 0.10, (a + c) * 0.995), u = Math.atan2(to[0] - J.hip[0], -(to[1] - J.hip[1]));
  const A = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - c * c) / (2 * a * d)))), C = Math.acos(Math.max(-1, Math.min(1, (c * c + d * d - a * a) / (2 * c * d)))), g = 180 / Math.PI;
  return { ...p, [k]: [(u + A) * g, (u - C) * g] };
};
type Fly = { face: 1 | -1; pose: (f: number) => PP; rot?: (f: number) => number; from?: number; loose?: (f: number) => number; /** 0..1: how much he stands or lies on the floor (the rest hangs on his way) */ floor?: (f: number) => number; tr: Card["tr"] } & Partial<Omit<Card, "rot" | "pose" | "face" | "tr">>;
/** Somebody whose hips go along `way[id]`: thrown, or jumping. */
const flying = (id: string, w: HeroWho, F: number, { face, pose, rot: turn = () => 0, from, loose, floor, tr, ...more }: Fly): Card => {
  const p = from === undefined ? pose(F) : flop({ id, who: w, from, pose, path: (f) => { const q = way(id, f); return [q[0], q[2]]; }, rot: turn, face, loose }, F);
  const c = hung({ w, face, rot: turn(F), pose: p, tr, live: 0, ...more }, F);
  if (!floor) return c;
  const y = inT(id, F, 0, 0)[1] - lowest(w, p, c.rot ?? 0, face), k = floor(F);
  return { ...c, y: Math.max(c.y ?? 0, y) * (1 - k) + y * k };
};
/** Somebody on the floor of his own card (y = 0), his hips over its middle, however he is turned. */
const floored = (c: Card, F: number): Card => { const q = place({ ...c, x: 0, y: 0 }, hipsOf(c, F)); return { ...c, x: (c.x ?? 0) - q[0], y: -lowest(c.w, poseOf(c, F), c.rot ?? 0, c.face ?? 1) }; };

const THWIP: Fing = { c: 0.55, s: 0.7, t: 0.9 };
const CLAWED: Fing = { c: 0.42, s: 0.8, t: 0.8 };
const FLICK: Fing = { c: 0.95, s: 0, p: 0.3, t: 0.1 };
const LIMP: Fing = { c: 0.45, s: 0.3, t: 0.5 };
/** On his seat, both legs out in front of him, side by side (never one knee up and one leg flat: it read as half a split). */
const SEAT: PP = { turn: 30, legR: [84, 66], legL: [74, 52], thighK: 0.86, footR: 88, footL: 84 };
/** On his back: both legs the same way, one a little more bent; one arm past his head, one beside him. */
const FLATOUT = (w: HeroWho, more: PP = {}, r: Pt = [0.10, 0.74], l: Pt = [-0.16, -0.70]): PP => H(w, { turn: 22, lean: 0, head: -4, legR: [20, -12], legL: [8, -10], fingR: LIMP, fingL: LIMP, ...more }, r, l);
/** Thrown backwards, seat first: arms and legs reach back for where he was. */
const BACKFIRST = (w: HeroWho, more: PP = {}): PP => H(w, { turn: 26, lean: 26, head: 16, legR: [88, 62], legL: [66, 40], thighK: 0.82, hipY: hip(w, 0.84), fingR: OPENW, fingL: OPENW, ...more }, [0.66, 0.16], [0.30, 0.42]);
/** Flat against something: arms and legs thrown wide. */
const SPREAD = (w: HeroWho, more: PP = {}): PP => H(w, { turn: 8, lean: -2, head: -10, legR: [34, 14], legL: [-32, -22], hipY: hip(w, 0.84), fingR: OPENW, fingL: OPENW, ...more }, [0.58, 0.42], [-0.60, 0.36]);

// ================================================================== a1: both boots in his face, up to the top of the sign, and down it letter by letter
const rotA1 = (f: number) => key(f, [[b.kick, 0], [b.kick + 3, 16, "out"], [b.go + 6, -24, "io"], [b.sign, 6], [b.slip, 10], [b.o1, 46, "in"], [b.o2, -34], [b.m, -66], [b.land, -94], [b.land + 5, -80, "out"], [b.land + 9, -90, "in"]]);
const doomA1 = (F: number): Card => {
  const stands: PP = H(D, { ...squat(0.05, 0.16, -0.16), turn: 26, lean: 2, head: -6, fingR: OPENW, fingL: CLAWED, hipY: undefined }, [0.44, -0.02], [-0.40, -0.40]);
  const pose = (f: number) => poseKey(D, f, [
    [-3, stands], [1, { ...stands, head: -4, lean: 0 }],
    [b.kick + 1, H(D, { ...squat(0.03, 0.2, -0.2), turn: 26, lean: -16, head: -34, headTurn: -16, fingR: OPENW, fingL: OPENW }, [0.56, 0.10], [-0.42, 0.10]), "out"],
    [b.go, H(D, { turn: 26, lean: -24, head: -38, headTurn: -18, legR: [30, 8], legL: [-4, -20], hipY: hip(D, 0.84), fingR: OPENW, fingL: OPENW }, [0.62, 0.22], [-0.30, 0.50])],
    [b.go + 6, BACKFIRST(D)], [b.sign - 2, BACKFIRST(D, { lean: 18 })],
    [b.sign + 1, SPREAD(D), "snap"], [b.slip, SPREAD(D, { head: 12 })],
    [b.o1 - 1, H(D, { turn: 14, lean: 18, head: 18, legR: [30, 4], legL: [-10, -30], hipY: hip(D, 0.84), fingR: OPENW, fingL: OPENW }, [0.40, 0.55], [-0.50, 0.40])],
    [b.o1 + 2, SPREAD(D, { lean: -14, head: -22 }), "snap"], [b.o2 - 1, BACKFIRST(D, { lean: 30 })], [b.o2 + 2, SPREAD(D, { lean: 10, head: 20, legR: [50, 10] }), "snap"],
    [b.m, BACKFIRST(D, { lean: 14 })], [b.land - 1, BACKFIRST(D, { lean: 20 })], [b.land + 2, FLATOUT(D, { legR: [44, 10], legL: [30, 4], head: -18 }, [0.20, 0.66], [0.30, -0.50]), "snap"], [b.land + 10, FLATOUT(D)],
  ]);
  return flying("a1-doom", D, F, {
    face: -1, pose, rot: rotA1, from: b.kick, loose: (f) => key(f, [[b.kick, 0.3], [b.go, 1], [b.sign, 1], [b.sign + 1, 0.55], [b.slip, 0.8], [b.land, 1], [b.land + 10, 0.5]]),
    floor: (f) => (f < 1 ? 1 : f < b.go ? 1 - (f - 1) / (b.go - 1) : f > b.land + 8 ? 1 : 0),
    tr: [[0, { mood: "wide", gaze: [1.1, 0.8], brow: 1 }], [b.kick, { mood: "sad", expr: "pain", brow: 1 }], [b.go + 5, { mood: "wide", expr: "shout", brow: 1 }], [b.sign, { mood: "sad", expr: "pain", brow: 1 }], [b.o1 + 2, { mood: "wide", brow: 1 }], [b.o2, { mood: "sad", expr: "pain", brow: 1 }], [b.land - 5, { mood: "wide", expr: "ooh", brow: 1 }], [b.land, { mood: "sad", expr: "pain", brow: 1 }]],
    glow: key(F, [[0, 0.9], [b.kick + 2, 0.3], [b.sign, 0.1], [b.slip, 0.5], [b.land, 0.1]]), wind: key(F, [[0, 0.5], [b.go, 1.3], [b.sign, 0.4], [b.slip + 2, 1.2], [b.land, 0.9], [b.land + 8, 0.1]]), k: 4,
  });
};
const spideyA1 = (F: number): Card => {
  const id = "a1-spidey", L = b.lands;
  const turn = (f: number) => key(f, [[-4, 8], [b.kick, 4], [b.go - 1, 8], [L + 1, -360, "lin"]]); // (a man in the air turns at one speed: eased, half the turn fell in one frame and his head was a fan)
  const kick = (f: number): PP => {
    const p: PP = H(S, { turn: 26, lean: -46, head: 26, legR: [70, 66], legL: [104, 22], hipY: hip(S, 0.78), fingR: OPENW, fingL: FIST }, [0.42, 0.30], [-0.46, 0.56]);
    const c0 = hung({ w: S, face: 1, rot: turn(f), pose: p, tr: [], live: 0 }, f), d = doomA1(Math.max(f, 0)); // (the sole on his mask, wherever that is)
    const jaw = world("a1-doom", f, place(d, heroJoints(D, poseOf(d, f)).head(0.16, 0.16))), q = own(c0, inT(id, f, jaw[0], jaw[1]));
    return sole(S, p, "legR", q);
  };
  const ball: PP = H(S, { turn: 30, lean: 30, head: 30, legR: [126, -6], legL: [118, -12], hipY: hip(S, 0.7), fingR: FIST, fingL: FIST }, [0.44, -0.40], [0.10, -0.52]);
  const land = (drop: number, lean: number, head: number, r: Pt, l: Pt, more: PP = {}): PP => H(S, { ...squat(drop, 0.34, -0.34), turn: 18, lean, head, fingR: OPENW, fingL: OPENW, ...more }, r, l);
  const pose = poseKey(S, F, [
    [-3, kick(0)], [b.go, kick(Math.min(F, b.go))], [b.go + 6, ball, "io"], [L - 3, ball], [L + 1, land(0.30, 20, -4, [0.30, -0.55], [-0.62, 0.10]), "io"], [L + 3, land(0.52, 30, -10, [0.26, -0.72], [-0.60, 0.26]), "out"],
    [L + 6, land(0.50, 28, -14, [0.26, -0.72], [-0.60, 0.24])], [L + 13, land(0.20, 6, -22, [0.34, -0.42], [-0.44, -0.30], { fingR: FIST, fingL: FIST }), "io"], [b.o2, land(0.17, 2, -24, [0.34, -0.44], [-0.42, -0.34], { fingR: FIST, fingL: FIST })],
    [b.land - 1, land(0.16, 6, -12, [0.40, -0.30], [-0.42, -0.36], { fingR: OPEN, fingL: OPEN }), "io"], [b.land + 2, land(0.26, -8, 8, [0.30, 0.16], [-0.32, 0.10], { fingR: OPENW, fingL: OPENW }), "snap"], // (that looked like it hurt)
    [b.land + 11, land(0.18, -4, 2, [0.34, -0.04], [-0.34, -0.30], { fingR: OPEN, fingL: OPEN }), "io"],
  ]);
  return flying(id, S, F, { face: 1, pose: () => pose, rot: turn, floor: (f) => key(f, [[L - 2, 0], [L, 1]]), z: 0.3,
    tr: [[0, { mood: "angry", brow: -1, gaze: [1.2, -0.2] }], [L, { mood: "angry", brow: -1, gaze: [1, 0.6] }], [L + 12, { mood: "wide", brow: 0.8, gaze: [0.7, 1] }], [b.o2, { mood: "wide", brow: 1, gaze: [0.7, 0.4] }], [b.land, { mood: "sad", brow: 0.8, gaze: [0.9, -0.2] }]], wind: key(F, [[0, 1], [L, 0.3]]), k: 2, sq: 0.07 * bump(F, L + 2, 2, 6) });
};

// ================================================================== a2: he sits up, and the S comes down on his head
const doomA2 = (F: number): Card => {
  const a = CUTS.a2[0], t = b.bonk, e = CUTS.a2[1];
  const sit = (lean: number, head: number, r: Pt, l: Pt, more: PP = {}): PP => H(D, { ...SEAT, lean, head, fingR: FLAT, fingL: FLAT, ...more }, r, l);
  const pose = poseKey(D, F, [
    [a - 2, FLATOUT(D)], [a + 1, FLATOUT(D, { legR: [30, -4], legL: [20, -2] })], [a + 8, sit(10, 22, [0.30, -0.40], [-0.26, -0.56]), "io"], [t - 1, sit(4, 10, [0.28, -0.42], [-0.28, -0.58]), "io"],
    [t + 2, sit(20, 34, [0.44, -0.20], [-0.40, -0.40], { fingR: OPENW, fingL: OPENW }), "snap"], [t + 7, sit(8, 16, [0.28, -0.46], [-0.28, -0.58], { fingR: FIST, fingL: FIST }), "io"], [e + 2, sit(2, -2, [0.26, -0.50], [-0.28, -0.60], { fingR: FIST, fingL: FIST }), "io"],
  ]);
  return floored({ w: D, face: -1, rot: key(F, [[a, -88], [a + 8, -4, "io"], [a + 11, 0]]), pose, live: 0, k: 4, sq: 0.10 * bump(F, t + 1, 1, 5), glow: key(F, [[t + 4, 0.15], [t + 6, 1.5], [t + 7, 0.3], [t + 9, 1.3]]), wind: 0.15,
    tr: [[0, { mood: "sad", expr: "pain", brow: 1 }], [a + 7, { mood: "wide", brow: 0.5, gaze: [0.4, 0.4] }], [t, { mood: "sad", expr: "pain", brow: 1 }], [t + 4, { mood: "angry", brow: -1, gaze: [0.7, 0] }]] }, F);
};

// ================================================================== a3: up in the air in a ball of his own light, and one blast out of it
const doomA3 = (F: number): Card => {
  const t = b.burst, u = b.blast, e = CUTS.a3[1], id = "a3-doom";
  const air: PP = { turn: 24, hipY: hip(D, 0.86), legR: [20, -12], legL: [-10, -38], footR: 30, footL: 30 };
  const pose = poseKey(D, F, [
    [t - 3, H(D, { ...air, lean: 26, head: 20, legR: [70, -30], legL: [54, -44], fingR: FIST, fingL: FIST }, [0.26, -0.44], [-0.10, -0.50])],
    [t + 2, H(D, { ...air, lean: -12, head: -12, fingR: OPENW, fingL: OPENW }, [0.62, 0.20], [-0.64, 0.16]), "out"], [t + 6, H(D, { ...air, lean: -7, head: -5, fingR: CLAWED, fingL: CLAWED }, [0.58, 0.02], [-0.60, 0.02]), "io"],
    [u - 3, H(D, { ...air, lean: -12, head: 0, fingR: CLAWED, fingL: CLAWED }, [0.34, 0.06], [-0.60, 0.10]), "io"],
    [u, palm(D, H(D, { ...air, lean: 15, head: 4, legR: [6, -30], legL: [-26, -60], fingR: OPENW, fingL: CLAWED, handR: 150 }, [0.6, -0.1], [-0.56, 0.24]), own({ face: -1, y: SKY - 0.86 / U }, inT(id, u, -0.55, 0.75)), "armR", 0.02), "snap"],
    [e + 2, palm(D, H(D, { ...air, lean: 12, head: 5, legR: [8, -28], legL: [-22, -54], fingR: OPENW, fingL: CLAWED, handR: 150 }, [0.6, -0.1], [-0.56, 0.18]), own({ face: -1, y: SKY - 0.86 / U }, inT(id, u, -0.55, 0.75)), "armR", 0.02)],
  ]);
  return flying(id, D, F, { face: -1, pose: () => pose, glow: key(F, [[t - 2, 1.3], [u, 1.6], [e, 1.2]]), wind: key(F, [[t, 1.4], [u - 4, 0.8], [u, 1.3]]), k: 4, tr: [[0, { mood: "angry", brow: -1, gaze: [0.9, -0.3] }], [t, { mood: "angry", expr: "shout", brow: -1, gaze: [1.1, -0.5] }], [u + 9, { mood: "angry", expr: "grin", brow: -1, gaze: [1.1, -0.4] }]] });
};
const spideyA3 = (F: number): Card => {
  const a = CUTS.a3[0], t = b.burst, u = b.blast, e = CUTS.a3[1];
  const low = (drop: number, lean: number, head: number, r: Pt, l: Pt, more: PP = {}): PP => H(S, { ...squat(drop, 0.32, -0.32), turn: 30, lean, head, fingR: OPENW, fingL: OPENW, ...more }, r, l);
  const pose = (f: number) => poseKey(S, f, [
    [a - 3, low(0.12, 0, -6, [0.36, -0.24], [-0.36, -0.34])], [t + 1, low(0.24, -12, -12, [0.46, 0.30], [-0.10, 0.10]), "snap"], [t + 6, low(0.30, 14, -4, [0.34, 0.24], [0.16, 0.16], { armLFront: true })], [u - 1, low(0.32, 12, -12, [0.30, 0.22], [0.14, 0.14], { armLFront: true })],
    [u + 2, BACKFIRST(S, { lean: 34, head: 24, legR: [96, 74], legL: [80, 52] }), "snap"], [u + 9, BACKFIRST(S, { lean: 10, head: -6, legR: [80, 40], legL: [58, 24] })], [e + 3, BACKFIRST(S, { lean: -10, head: -14, legR: [70, 20], legL: [40, 6] })],
  ]);
  return flying("a3-spidey", S, F, { face: 1, pose, from: u - 1, loose: (f) => key(f, [[u - 1, 0], [u + 1, 1]]), rot: (f) => key(f, [[u, 0], [u + 3, 12, "out"], [e + 3, 62, "lin"]]), floor: (f) => (f < u ? 1 : 0), z: 0.3, wind: key(F, [[t, 0.3], [t + 1, 1.3]]), k: 2,
    tr: [[0, { mood: "wide", brow: 1, gaze: [1, 0.6] }], [t + 3, { mood: "angry", brow: -0.6, gaze: [1, 0.6] }], [u, { mood: "wide", brow: 1, gaze: [1, 0.2] }]] });
};

// ================================================================== a4: down the face of a tower; somebody else falls in the glass beside him
const fallA4 = (F: number): { pose: PP; rot: number } => {
  const a = CUTS.a4[0], t = b.thwip, e = CUTS.a4[1];
  const sw = 7 * Math.sin((F - a) * 0.28);
  const fl: PP = { turn: 24, hipY: hip(S, 0.78), fingR: OPENW, fingL: OPENW };
  const turn = (f: number) => key(f, [[a - 3, 66], [a + 14, 40, "io"], [t - 8, 30, "io"], [t, 8, "io"], [e + 3, -14, "io"]]);
  const pose = (f: number) => {
    const p = poseKey(S, f, [
      [a - 3, H(S, { ...fl, lean: 6, head: -10, legR: [74, 20], legL: [44, 4] }, [0.56, 0.20], [0.10, 0.62])], [a + 12, H(S, { ...fl, lean: 12, head: 6, legR: [52, 8], legL: [70, 34] }, [0.34, 0.50], [0.34, 0.40])], [t - 14, H(S, { ...fl, lean: 4, head: -16, legR: [70, 16], legL: [46, 0] }, [0.58, 0.10], [0.04, 0.60])],
      [t - 5, H(S, { ...fl, lean: 4, head: -10, legR: [62, -20], legL: [20, -50], fingR: FIST }, [0.22, 0.20], [-0.36, -0.1]), "io"],
      [t, H(S, { ...fl, lean: -4, head: -18, legR: [40, -30], legL: [-4, -52], fingR: THWIP }, [0.40, 0.70], [-0.5, -0.2]), "snap"], [e + 3, H(S, { ...fl, lean: -8, head: -18, legR: [30, -34], legL: [-14, -56], fingR: FIST }, [0.38, 0.72], [-0.5, -0.24])],
    ]);
    if (f < t - 3) return p;
    const c = hung({ w: S, face: 1, rot: turn(f), pose: p, tr: [], live: 0 }, f); // (the arm lies on the line of its web)
    return palm(S, p, own(c, inT("a4-spidey", f, 2.4, way("a4-spidey", t)[2] + 6.0)), "armR", 2.0);
  };
  const r = (f: number) => turn(f) + (f < t - 6 ? 0.5 * sw : 0);
  return { rot: r(F), pose: flop({ id: "a4", who: S, from: a - 3, pose, rot: r, face: 1, path: (f) => { const q = way("a4-spidey", f); return [q[0], q[2]]; }, loose: (f) => key(f, [[t - 9, 1], [t - 3, 0]]) }, F) };
};
const spideyA4 = (F: number): Card => {
  const q = fallA4(F), t = b.thwip, B = b.black, C = b.cosmic;
  const look: Pt = [-1.0, 0.1];
  return hung({ w: S, face: 1, rot: q.rot, pose: { ...q.pose, headTurn: key(F, [[B - 4, 0], [B + 3, -34, "io"], [t - 10, -34], [t - 5, 0]]) }, live: 0, wind: 1.3, k: 2, tr: [[0, { mood: "wide", brow: 1, gaze: [0, 0.6] }], [B - 2, { mood: "neutral", brow: 0.6, gaze: look }], [C + 2, { mood: "wide", brow: 1, gaze: look }], [t - 5, { mood: "angry", brow: -1, gaze: [0.6, 1] }]] }, F);
};
/** The one in the glass: himself, then the black suit, then the cosmic one. */
const mirrorA4 = (F: number): Card => {
  const q = fallA4(F), w = F < b.black ? S : F < b.cosmic ? BL : CO;
  return hung({ w, face: 1, rot: q.rot, pose: q.pose, live: 0, wind: 1.3, glow: w === CO ? 1 : undefined, k: 2, tr: [[0, { mood: "wide", brow: 1, gaze: [0, 0.6] }], [b.black, { mood: "angry", expr: w === BL ? "grin" : undefined, brow: -1, gaze: [1.0, -0.2] }]] }, F);
};

// ================================================================== a5: over his fire, into his chest, and he goes through a wall
const rotFire = (f: number) => key(f, [[b.beat, 0], [b.beat + 3, -10, "out"], [b.wall, -30, "lin"], [CUTS.a5[1], -92, "lin"]]);
const fireA5 = (F: number): Card => {
  const a = CUTS.a5[0], f0 = b.fire, k = b.beat, w = b.wall;
  const air: PP = { turn: 24, hipY: hip(FI, 0.8), legR: [18, -20], legL: [-12, -44], footR: 30, footL: 30, fingL: CLAWED };
  const shoots = (f: number): PP => palm(FI, H(FI, { ...air, lean: 14, head: 6, fingR: OPENW, handR: 150 }, [0.62, -0.1], [-0.5, 0.1]), own({ face: -1, y: SKY - 0.8 / U }, inT("a5-fire", f, -0.72, 0.60)), "armR", 0.02);
  const pose = (f: number) => poseKey(FI, f, [
    [a - 2, H(FI, { ...air, lean: -10, head: -2, fingR: CLAWED }, [0.20, 0.50], [-0.5, 0.0])], [f0 - 2, H(FI, { ...air, lean: -14, head: -2, fingR: CLAWED }, [0.10, 0.52], [-0.52, 0.1])], [f0, shoots(f0), "snap"], [f0 + 12, shoots(f0 + 12)],
    [k - 4, H(FI, { ...air, lean: -6, head: -24, fingR: OPENW }, [0.50, 0.20], [-0.5, 0.2]), "io"], [k, H(FI, { ...air, lean: -6, head: -16, fingR: OPENW }, [0.56, 0.16], [-0.5, 0.3])],
    [k + 3, BACKFIRST(FI, { lean: 36, head: 30, hipY: hip(FI, 0.8) }), "snap"], [w - 1, BACKFIRST(FI, { lean: 20, hipY: hip(FI, 0.8) })], [w + 3, SPREAD(FI, { lean: 16, head: 24, hipY: hip(FI, 0.8) }), "snap"], [CUTS.a5[1] + 2, FLATOUT(FI, { hipY: hip(FI, 0.8), legR: [60, 20], legL: [40, 10] })],
  ]);
  return flying("a5-fire", FI, F, { face: -1, pose, rot: rotFire, from: k, loose: (f) => key(f, [[k, 0.2], [k + 2, 1]]), wind: 1.2, k: 6, tr: [[0, { mood: "angry", expr: "shout", gaze: [1.2, -0.2], brow: -1 }], [k - 5, { mood: "wide", gaze: [1, 1], brow: 1 }], [k, { mood: "sad", expr: "pain", brow: 1 }], [k + 6, { mood: "wide", expr: "ooh", brow: 1 }], [w, { mood: "sad", expr: "pain", brow: 1 }]] });
};
const spideyA5 = (F: number): Card => {
  const a = CUTS.a5[0], l = b.leap, k = b.beat, id = "a5-spidey";
  const gr = (drop: number, lean: number, head: number, r: Pt, n: Pt, more: PP = {}): PP => H(S, { ...squat(drop, 0.34, -0.32), turn: 28, lean, head, fingR: OPENW, fingL: OPENW, ...more }, r, n);
  const turn = (f: number) => key(f, [[l, 0], [l + 8, -24, "io"], [k, 14, "io"], [k + 4, 18], [k + 14, 0, "io"]]);
  const kick = (f: number): PP => {
    const p: PP = H(S, { turn: 26, lean: -34, head: 20, legR: [72, 70], legL: [100, 10], hipY: hip(S, 0.78), fingR: FIST, fingL: OPENW }, [0.34, 0.30], [-0.56, 0.30]);
    const c0 = hung({ w: S, face: 1, rot: turn(f), pose: p, tr: [], live: 0 }, f), d = fireA5(f), q = world("a5-fire", f, place(d, heroJoints(FI, poseOf(d, f)).chest));
    return sole(S, p, "legR", own(c0, inT(id, f, q[0] - 0.08, q[1])));
  };
  const pose = poseKey(S, F, [
    [a - 2, gr(0.16, 4, -4, [0.40, -0.20], [-0.40, -0.30])], [l - 6, gr(0.22, 4, -8, [0.44, -0.02], [-0.44, -0.20])], [l - 1, gr(0.46, 26, -14, [0.20, -0.62], [-0.50, -0.20]), "io"],
    [l + 3, H(S, { turn: 28, lean: 10, head: -10, legR: [30, -30], legL: [-24, -50], hipY: hip(S, 0.8), fingR: OPENW, fingL: OPENW }, [0.46, 0.55], [-0.40, 0.50]), "out"],
    [l + 10, H(S, { turn: 28, lean: 24, head: 0, legR: [112, 6], legL: [96, -20], hipY: hip(S, 0.74), fingR: FIST, fingL: OPENW }, [0.44, 0.0], [-0.56, 0.20]), "io"],
    [k - 1, kick(Math.min(F, k)), "io"], [k + 3, kick(Math.min(Math.max(F, k), k + 3))], [k + 7, H(S, { turn: 26, lean: -14, head: 8, legR: [70, 8], legL: [60, -20], hipY: hip(S, 0.78), fingR: OPENW, fingL: OPENW }, [0.50, 0.24], [-0.50, 0.40]), "io"],
    [k + 14, gr(0.44, 22, -10, [0.24, -0.62], [-0.56, 0.16]), "io"], [k + 21, gr(0.24, 6, -10, [0.36, -0.30], [-0.40, -0.30], { fingR: FIST, fingL: FIST }), "io"], [CUTS.a5[1] + 2, gr(0.22, 4, -8, [0.34, -0.34], [-0.38, -0.36], { fingR: FIST, fingL: FIST })],
  ]);
  return flying(id, S, F, { face: 1, pose: () => pose, rot: turn, floor: (f) => key(f, [[l, 1], [l + 2, 0], [k + 12, 0], [k + 14, 1]]), z: 0.3, wind: 0.7, k: 2, sq: 0.06 * bump(F, k + 15, 2, 6), tr: [[0, { mood: "angry", brow: -1, gaze: [1.1, 0.5] }], [l - 6, { mood: "wide", brow: 1, gaze: [1.1, 0.4] }], [l + 3, { mood: "angry", brow: -1, gaze: [1, -0.4] }], [b.wall, { mood: "wide", brow: 0.6, gaze: [0.9, 0.2] }]] });
};

// ================================================================== a6: who he worked for
const fireA6 = (F: number): Card => {
  const a = CUTS.a6[0], l = b.looks, e = CUTS.a6[1];
  const pose = poseKey(FI, F, [
    [a - 2, FLATOUT(FI, { legR: [34, 2], legL: [22, 0] })], [a + 5, FLATOUT(FI)], [l + 2, FLATOUT(FI, { head: 16 })], [l + 10, FLATOUT(FI, { lean: 14, head: 30, fingR: OPEN }, [0.50, 0.30]), "io"], [l + 14, FLATOUT(FI, { lean: 14, head: 30, fingR: OPENW }, [0.44, 0.44])], [l + 18, FLATOUT(FI, { lean: 14, head: 30, fingR: OPENW }, [0.54, 0.20])], [e + 2, FLATOUT(FI, { lean: 2, head: -8 }, [0.30, 0.56]), "io"],
  ]);
  return floored({ w: FI, face: -1, rot: -88, pose, live: 0, wind: 0.1, k: 6, tr: [[0, { mood: "sad", expr: "pain", brow: 1 }], [l, { mood: "sad", gaze: [0, 1], brow: 1 }]] }, F);
};
const galA6 = (F: number): Card => {
  const l = b.looks;
  const pose = poseKey(GA, F, [
    [l - 2, H(GA, { turn: 4, lean: 0, head: -2, fingR: FIST, fingL: FIST }, [0.2, -0.66], [-0.2, -0.66])],
    [l + 9, H(GA, { turn: 4, lean: 2, head: 15, fingR: FIST, fingL: FIST }, [0.2, -0.66], [-0.2, -0.66]), "io"],
    [CUTS.a6[1] + 2, H(GA, { turn: 4, lean: 3, head: 17, fingR: FIST, fingL: FIST }, [0.3, -0.5], [-0.2, -0.66]), "io"],
  ]);
  return { w: GA, pose, tr: [[0, { mood: "neutral", brow: -0.4 }], [l + 6, { mood: "angry", gaze: [0, -1], brow: -1 }]], live: 0, k: 8 };
};

// ================================================================== a7: nothing gets through. One finger, and he is in the water tank
const doomA7 = (F: number): Card => {
  const a = CUTS.a7[0], r = b.ring, k = b.flick, id = "a7-doom";
  const air: PP = { turn: 24, hipY: hip(D, 0.86), legR: [12, -12], legL: [-10, -36], footR: 30, footL: 30 };
  const bored = (head: number, headTurn: number, fg: Fing = OPEN): PP => H(D, { ...air, lean: -3, head, headTurn, fingR: fg, fingL: FIST, handR: 165 }, [0.34, 0.02], [-0.16, -0.50]);
  const pose = poseKey(D, F, [
    [a - 2, bored(16, -8)], [r - 1, bored(14, -8)], [r + 3, bored(8, -6), "io"], [r + 9, bored(15, -8), "io"], [b.stuck, bored(12, -6)], [b.stuck + 8, bored(-10, 4), "io"], // (he looks at his nails; then at what is on his field)
    [k - 8, H(D, { ...air, lean: -3, head: -6, fingR: FLICK, fingL: FIST, handR: 120 }, [0.40, 0.10], [-0.16, -0.50]), "io"], [k - 2, H(D, { ...air, lean: -6, head: -6, fingR: FIST, fingL: FIST, handR: 120 }, [0.34, 0.12], [-0.16, -0.50])],
    [k, H(D, { ...air, lean: 2, head: -2, fingR: POINT, fingL: FIST, handR: 100 }, [0.58, 0.06], [-0.18, -0.50]), "snap"], [k + 9, H(D, { ...air, lean: 0, head: -4, fingR: POINT, fingL: FIST, handR: 100 }, [0.52, 0.04], [-0.18, -0.50])], [CUTS.a7[1] + 2, bored(8, -6), "io"],
  ]);
  return flying(id, D, F, { face: -1, pose: () => pose, glow: key(F, [[r, 0.8], [r + 2, 1.3], [r + 10, 0.8], [k, 1.5], [k + 8, 0.9]]), wind: 0.5, k: 4, tr: [[0, { mood: "neutral", expr: "suspicious", gaze: [0.5, -1], brow: 0 }], [b.stuck + 5, { mood: "smirk", gaze: [1.1, 0.4], brow: 0.2 }], [k, { mood: "smirk", expr: "grin", gaze: [1.1, 0.2], brow: -0.4 }]] });
};
const rotA7 = (f: number) => key(f, [[b.dive, -6], [b.ring, 6, "io"], [b.ring + 3, 10], [b.ring + 9, 0, "io"], [b.flick, 4], [b.flick + 3, 30, "out"], [b.tank, 12, "lin"], [b.tank + 5, 2, "out"]]);
const spideyA7 = (F: number): Card => {
  const a = CUTS.a7[0], r = b.ring, s = b.stuck, k = b.flick, id = "a7-spidey", e = CUTS.a7[1];
  const at = (f: number, q: Pt): Pt => own(hung({ w: S, face: 1, rot: rotA7(f), pose: { hipY: hip(S, 0.78) }, tr: [], live: 0 }, f), q);
  const kick = (f: number, give: number): PP => sole(S, H(S, { turn: 26, lean: -30 + 20 * give, head: 18, legR: [60, 56], legL: [100, 10], hipY: hip(S, 0.78), fingR: FIST, fingL: OPENW }, [0.36, 0.30], [-0.54, 0.36]), "legR", at(f, inT(id, f, R.feet[0], R.feet[2])));
  /** Flat on the field like a bug on a windscreen: both palms and a cheek on it, legs hanging. */
  const bug = (f: number, slip: number): PP => H(S, { turn: 34, lean: 24, head: 2, headTurn: 14, legR: [98 - 74 * slip, -8 - 32 * slip], legL: [14 - 18 * slip, -40 - 12 * slip], hipY: hip(S, 0.78), fingR: OPENW, fingL: OPENW, handR: 168, handL: 168, armLFront: true }, [0.64, 0.04 + 0.10 * slip], [0.58, 0.30 + 0.12 * slip]);
  const j = 3 * noise(F * 1.6, 2);
  /** Seat first in the hole he made: knees by his ears, arms and legs stick out of the tank. */
  const plug = (give: number): PP => H(S, { turn: 24, lean: 20 + 12 * give, head: 26 - 34 * give, legR: [112 + 12 * give, 84 - 30 * give], legL: [92 + 14 * give, 58 - 26 * give], thighK: 0.82, hipY: hip(S, 0.78), fingR: OPENW, fingL: OPENW }, [0.56, 0.40 + 0.10 * give], [-0.40, 0.52]);
  const pose = (f: number) => poseKey(S, f, [
    [a - 2, kick(r, 0)], [r, kick(Math.min(f, r), 0)], [r + 3, { ...kick(Math.min(f, r + 3), 1), head: 30 }, "out"], [r + 5, { ...bug(f, 0), lean: 6, head: -20 }, "io"], [r + 10, bug(f, 0), "io"], [s, bug(f, 0)], [s + 8, { ...bug(f, 0.5), headTurn: -24 }, "io"], [k - 8, { ...bug(f, 0.8), headTurn: -24, head: -6 }], [k - 1, bug(f, 1), "io"],
    [k + 2, BACKFIRST(S, { lean: 36, head: 30, legR: [100, 80], legL: [84, 60] }), "snap"], [b.tank - 1, BACKFIRST(S, { lean: 16 })], [b.tank + 2, plug(0), "snap"], [b.tank + 5, plug(1), "io"], [e + 2, plug(0.6), "io"],
  ]);
  return flying(id, S, F, { face: 1, pose, rot: (f) => rotA7(f) + (f > r && f < r + 6 ? j : 0), from: k - 1, loose: (f) => key(f, [[k - 1, 0], [k + 1, 1]]), z: 0.3, wind: key(F, [[r, 1], [r + 5, 0.3], [k, 1.2]]), k: 2,
    tr: [[0, { mood: "angry", brow: -1, gaze: [1.1, -0.6] }], [r, { mood: "sad", brow: 1, gaze: [1, 0] }], [r + 9, { mood: "wide", brow: 1, gaze: [0.8, 0] }], [s + 6, { mood: "neutral", brow: 0.5, gaze: [-0.2, 0] }], [k - 3, { mood: "wide", brow: 1, gaze: [1, 0.2] }], [b.tank, { mood: "sad", brow: 1 }]] });
};

// ================================================================== c1: still in the tank. Something black comes up his hands and his feet
/** Seat first in the hole: knees by his ears, arms and legs out of the tank. */
const inHole = (w: HeroWho, more: PP = {}, r: Pt = [0.56, 0.46], l: Pt = [-0.40, 0.52]): PP => H(w, { turn: 24, lean: 28, head: 2, legR: [120, 66], legL: [102, 42], thighK: 0.82, hipY: hip(w, 0.78), fingR: OPENW, fingL: OPENW, ...more }, r, l);
const blackC1 = (F: number): Node => {
  const a = CUTS.c1[0], o = b.ooze, v = b.wake, j = b.jump, id = "c1-spidey", sw = v - 3, w = F < sw ? S : BL;
  const q = 2.5 * noise(F * 1.4, 4) * key(F, [[o + 2, 0], [o + 8, 1], [sw, 1], [v, 0]]);
  const pose = poseKey(w, F, [
    [a - 2, inHole(w, { head: -4, fingR: LIMP, fingL: LIMP }, [0.50, 0.10], [-0.42, 0.10])], [o - 2, inHole(w, { head: 12, fingR: LIMP, fingL: LIMP }, [0.50, 0.12], [-0.42, 0.12])],
    [o + 4, inHole(w, { head: 20, lean: 30 + q }, [0.58, 0.36], [-0.44, 0.30]), "snap"], [o + 13, inHole(w, { head: -8 + q, headTurn: -18, lean: 26 - q }, [0.62, 0.50], [-0.52, 0.46]), "io"], [sw, inHole(w, { head: -26, lean: 20 }, [0.56, 0.62], [-0.50, 0.60]), "io"],
    [v, inHole(w, { head: 22, lean: 32, fingR: CLAWED, fingL: CLAWED }, [0.50, -0.10], [-0.58, 0.04]), "snap"], [j - 4, inHole(w, { head: 20, lean: 38, legR: [126, 20], legL: [112, 6], fingR: CLAWED, fingL: CLAWED }, [0.52, -0.24], [-0.60, -0.10]), "io"],
    [j + 1, H(w, { turn: 12, lean: 24, head: -6, legR: [96, -6], legL: [84, -28], hipY: hip(w, 0.78), fingR: CLAWED, fingL: CLAWED }, [0.60, 0.20], [-0.64, 0.24]), "out"],
    [j + 7, H(w, { turn: 8, lean: 10, head: -4, legR: [52, -30], legL: [-34, -70], hipY: hip(w, 0.78), fingR: CLAWED, fingL: CLAWED }, [0.66, 0.52], [-0.68, 0.50]), "io"],
  ]);
  const c = flying(id, w, F, { face: 1, rot: (f) => key(f, [[a, 2], [o + 4, -4, "io"], [v, 4, "snap"], [j, 8, "io"], [j + 8, -8, "io"]]), pose: () => pose, wind: F < sw ? 0.2 : key(F, [[sw, 0.2], [v + 1, 1.4]]), k: 2, shut: F < sw ? 0 : key(F, [[v - 1, 1], [v + 1, 0]]),
    tr: [[0, { mood: "sad", brow: 1, gaze: [0.2, -0.6] }], [o + 3, { mood: "wide", brow: 1, gaze: [1, 0.4] }], [o + 12, { mood: "wide", brow: 1, gaze: [-1, 0.2] }], [v, { mood: "angry", brow: -1, gaze: [0.9, -0.3] }]] });
  const J = heroJoints(w, poseOf(c, F)), bk = place(c, [J.chest[0] - 0.05, J.chest[1] + 0.05]), g = key(F, [[v - 1, 0], [v + 4, 1, "out"], [j, 1], [j + 4, 0, "io"]]);
  const rim: [number, number][] = [[-2.86, 3.98], [-2.72, 2.96], [-1.72, 4.06], [-1.86, 2.90]];  // (the suit has its own hands: on the edge of the hole)
  return show(F, c, F < sw ? <Ooze c={c} F={F} p={key(F, [[o, 0], [sw - 1, 1, "lin"]])} fill="#1F2140" k="c1" /> : null,
    g > 0.03 ? <>{rim.map(([X, Z], i) => { const e = inT(id, F, X, Z), to: Pt = [bk[0] + (e[0] - bk[0]) * g, bk[1] + (e[1] - bk[1]) * g]; return <Limb key={i} k={`c1l${i}`} F={F} w={0.12} pts={[bk, [(bk[0] + to[0]) / 2, (bk[1] + to[1]) / 2 + (i % 2 ? -0.12 : 0.18)], to]} />; })}</> : null);
};

// ================================================================== c2: both his fists, and there is no field any more. One blow back, and he goes through the skylight
/** Two fists on one spot, one over the other. */
const both = (w: HeroWho, p: PP, r: Pt): PP => { const q = H(w, p, r), f = heroJoints(w, q).armR.ha; return palm(w, { ...q, armLFront: true }, [f[0] - 0.03, f[1] + 0.13], "armL", 0); };
const blackC2 = (F: number): Card => {
  const a = CUTS.c2[0], s = b.smash, p = b.punch, k = b.sky, id = "c2-spidey";
  const fly: PP = { turn: 30, hipY: hip(BL, 0.8), fingR: FIST, fingL: FIST, legR: [70, -24], legL: [-10, -66] };
  const pose = (f: number) => poseKey(BL, f, [
    [a - 2, H(BL, { ...fly, lean: -14, head: -6 }, [0.14, 0.72], [0.02, 0.76])], [s - 4, H(BL, { ...fly, lean: -16, head: -2 }, [0.10, 0.74], [-0.02, 0.76])],
    [s, both(BL, { ...fly, turn: 48, lean: 24, head: 4 }, [0.66, -0.10]), "in"], [s + 2, both(BL, { ...fly, turn: 48, lean: 28, head: 4 }, [0.66, -0.16])],
    [s + 6, H(BL, { ...fly, lean: 10, head: -8, legR: [84, -10], legL: [20, -50], fingR: CLAWED, fingL: CLAWED }, [0.62, 0.12], [-0.40, 0.40]), "io"], [p - 1, H(BL, { ...fly, lean: 12, head: -8, legR: [88, -6], legL: [30, -44], fingR: CLAWED, fingL: CLAWED }, [0.66, 0.16], [-0.30, 0.46])],
    [p + 2, BACKFIRST(BL, { lean: 36, head: 28 }), "snap"], [k - 1, BACKFIRST(BL, { lean: 14, head: 4 })], [k + 2, BACKFIRST(BL, { lean: 30, head: 26, legR: [110, 80], legL: [96, 60] }, ), "snap"], [k + 8, BACKFIRST(BL, { lean: 34, head: 24, legR: [118, 92], legL: [104, 74] })],
  ]);
  return flying(id, BL, F, { face: 1, pose, from: p - 1, loose: (f) => key(f, [[p - 1, 0], [p + 1, 1]]), rot: (f) => key(f, [[a, -30], [s, 4, "in"], [s + 5, -8, "io"], [p, -4], [p + 3, 22, "out"], [k, 40, "lin"], [k + 6, 8, "lin"]]), z: 0.3, wind: key(F, [[a, 1.4], [p, 1.3], [k, 0.5]]), k: 2,
    tr: [[0, { mood: "angry", brow: -1, gaze: [1.1, -0.5] }], [p, { mood: "wide", brow: 1, gaze: [1, 0.3] }], [k, { mood: "sad", brow: 1 }]], shut: key(F, [[k, 0], [k + 1, 1]]) });
};
const doomC2 = (F: number): Card => {
  const a = CUTS.c2[0], s = b.smash, p = b.punch, k = b.sky, e = CUTS.c2[1], id = "c2-doom", L = k + 13;
  const air: PP = { turn: 24, hipY: hip(D, 0.86), legR: [14, -14], legL: [-10, -36], footR: 30, footL: 30 };
  const hits = (give: number): PP => palm(D, H(D, { ...air, lean: 14 - 4 * give, head: 4, legR: [6, -30], legL: [-24, -58], fingR: OPENW, fingL: CLAWED, handR: 150 }, [0.6, 0.1], [-0.56, 0.24]), own({ face: -1, y: SKY - 0.86 / U }, inT(id, p, -0.78, 2.16)), "armR", 0.02);
  const stands = (head: number, r: Pt, l: Pt, more: PP = {}): PP => H(D, { ...squat(0.04, 0.17, -0.17), turn: 24, lean: -3, head, fingR: FIST, fingL: FIST, ...more, hipY: undefined }, r, l);
  const pose = poseKey(D, F, [
    [a - 2, H(D, { ...air, lean: -3, head: 8, fingR: OPEN, fingL: FIST, handR: 165 }, [0.34, 0.02], [-0.16, -0.50])], [s - 3, H(D, { ...air, lean: -4, head: -16, fingR: OPEN, fingL: FIST }, [0.34, -0.06], [-0.18, -0.50]), "io"],
    [s + 2, H(D, { ...air, lean: -18, head: -16, legR: [34, 4], legL: [6, -24], fingR: OPENW, fingL: OPENW }, [0.58, 0.28], [-0.58, 0.10]), "snap"], [s + 6, H(D, { ...air, lean: -10, head: -2, fingR: CLAWED, fingL: CLAWED }, [0.24, 0.20], [-0.58, 0.06]), "io"], [p - 2, H(D, { ...air, lean: -14, head: 2, fingR: CLAWED, fingL: CLAWED }, [0.20, 0.16], [-0.58, 0.10])],
    [p, hits(0), "snap"], [k + 1, hits(1)], [L, stands(8, [0.46, -0.30], [-0.40, -0.48], { ...squat(0.14, 0.2, -0.2) }), "io"], [e + 2, stands(0, [0.30, -0.44], [-0.32, -0.52])],
  ]);
  return flying(id, D, F, { face: -1, pose: () => pose, floor: (f) => key(f, [[L - 2, 0], [L, 1]]), glow: key(F, [[a, 0.9], [s, 0.5], [s + 5, 1.4], [p, 1.7], [k + 2, 1.2], [L, 0.8]]), wind: key(F, [[a, 0.5], [s + 1, 1.4], [p, 1.3], [L, 0.9], [e, 0.3]]), k: 4,
    tr: [[0, { mood: "smirk", gaze: [0.9, 0.2], brow: 0.2 }], [s - 4, { mood: "wide", gaze: [1, 1], brow: 1 }], [s, { mood: "wide", expr: "scared", gaze: [1.1, 0.3], brow: 1 }], [s + 6, { mood: "angry", gaze: [1.1, 0.1], brow: -1 }], [p, { mood: "angry", expr: "shout", gaze: [1.1, 0], brow: -1 }], [k + 3, { mood: "smirk", gaze: [1, -0.9], brow: -0.3 }], [L + 3, { mood: "smirk", expr: "grin", gaze: [0.9, -0.5], brow: 0 }]] });
};

// ================================================================== c3: he is pleased with himself. What stands up behind him is asleep
const doomC3 = (F: number): Node => {
  const a = CUTS.c3[0], d = b.drip, e = CUTS.c3[1];
  const st = (lean: number, head: number, headTurn: number, r: Pt, l: Pt, more: PP = {}): PP => H(D, { ...squat(0.03, 0.17, -0.17), turn: 14, lean, head, headTurn, fingR: FIST, fingL: FIST, ...more, hipY: undefined }, r, l);
  const pose = poseKey(D, F, [
    [a - 2, st(-2, -8, 0, [0.38, -0.46], [-0.38, -0.46])], [a + 7, st(-7, -18, 0, [0.38, -0.46], [-0.38, -0.46]), "io"], [d - 2, st(-6, -15, 4, [0.38, -0.46], [-0.38, -0.46])],
    [d + 4, st(0, 4, -18, [0.34, -0.50], [-0.36, -0.50], { fingL: OPEN }), "snap"], [d + 11, st(0, 6, -20, [0.34, -0.50], [-0.36, -0.50], { fingL: OPEN })], [d + 17, st(4, -2, -30, [0.40, -0.40], [-0.46, -0.38], { fingR: OPENW, fingL: OPENW }), "io"], [e + 2, st(6, -4, -32, [0.42, -0.36], [-0.48, -0.34], { fingR: OPENW, fingL: OPENW })],
  ]);
  const c = floored({ w: D, face: 1, pose, live: 0.4, k: 4, glow: key(F, [[a, 0.9], [d + 14, 0.9], [d + 17, 1.4]]), wind: 0.4, tr: [[0, { mood: "smirk", expr: "grin", gaze: [0.2, 0.6], brow: 0.2 }], [d, { mood: "neutral", expr: "suspicious", gaze: [-1, -0.8], brow: 0.4 }], [d + 14, { mood: "wide", gaze: [-1.2, 0.3], brow: 1 }]] }, F);
  // a drop of it, on his shoulder
  const J = heroJoints(D, poseOf(c, F)), sh_ = place(c, [J.armL.sh[0], J.armL.sh[1] + 0.07]), t = Math.min(1, (F - d + 7) / 7), fell = F >= d;
  const at: Pt = [sh_[0], sh_[1] + 1.5 * (1 - t * t)], w = key(F, [[d, 0.06], [d + 2, 0.15, "out"], [d + 20, 0.13]]), run = key(F, [[d + 4, 0], [d + 20, 0.30]]);
  return show(F, c, F > d - 8 ? <>{fell ? <><Poly pts={oval(at[0], at[1], w, 0.055, 18)} fill="#1F2140" ink={0.014} z={1.2} k="c3s" /><Poly pts={oval(at[0] - 0.05, at[1] - run / 2, 0.032, 0.04 + run / 2, 16)} fill="#1F2140" ink={0.012} z={1.19} k="c3r" /><Poly pts={oval(at[0] + 0.02, at[1] + 0.02, w * 0.4, 0.014, 12)} fill="#8E86E0" ink={0} z={1.21} k="c3h" /></>
    : <Poly pts={oval(at[0], at[1], 0.045, 0.10, 16)} fill="#1F2140" ink={0.014} z={1.2} k="c3d" />}</> : null);
};
const blackC3 = (F: number): Node => {
  const r = b.rise, u = b.up, id = "c3-spidey";
  const sway = key(F, [[r, 0], [u, 1]]) * 4 * Math.sin((F - r) * 0.22);
  const hang = (f: number): PP => H(BL, { turn: 14, lean: 10, head: 34, headTurn: -10, legR: [16 + 3 * Math.sin(f * 0.25), -10], legL: [4 + 3 * Math.sin(f * 0.25 + 1), -22], footR: -50, footL: -55, hipY: hip(BL, 0.86), fingR: LIMP, fingL: LIMP }, [0.20, -0.72], [-0.20, -0.74]);
  const c = flying(id, BL, F, { face: 1, pose: hang, rot: (f) => -6 + 0 * f + sway, from: r, loose: () => 0.5, shut: 1, wind: 1.1, k: 3, tr: [[0, { mood: "neutral" }]] });
  const J = heroJoints(BL, poseOf(c, F)), bk = place(c, [J.chest[0], J.chest[1] + 0.06]);
  const rim: [number, number][] = [[-2.95, 0.34], [-2.55, 0.30], [-1.35, 0.30], [-0.98, 0.34]];
  return show(F, c, null, <>{rim.map(([X, Z], i) => {
    const s = i < 2 ? -1 : 1, g = key(F, [[r - 3 + 2 * i, 0], [r + 5 + 2 * i, 1, "io"]]), e = inT(id, F, X, Z), root = inT(id, F, -1.95 + 0.25 * s, -0.3), from: Pt = [root[0] + (bk[0] - root[0]) * g, Math.max(bk[1], root[1])];
    const up_ = key(F, [[r - 3 + 2 * i, 0], [r + 3 + 2 * i, 1.3, "out"], [u, 0.5 + 0.25 * (i % 3 === 0 ? 1 : 0), "io"]]);
    return g <= 0.02 ? null : <Limb key={i} k={`c3l${i}`} F={F} w={0.15} pts={[from, [from[0] + 0.45 * (e[0] - from[0]), Math.max(from[1], e[1]) + up_ * 0.7], [from[0] + 0.88 * (e[0] - from[0]), e[1] + 0.35 * (Math.max(from[1], e[1]) - e[1]) + up_ * 0.5], e]} />;
  })}</>);
};

const one = (id: string, el: Node): Part => ({ id, el });
export const FIGHT_TAKES: Record<string, (F: number) => Part[]> = {
  wtop: (F) => [one("doom", pick(F, [["a1", sh(doomA1)], ["a2", sh(doomA2)], ["a3", sh(doomA3)], ["a7", sh(doomA7)], ...(CUTS.c3 ? ([["c2", sh(doomC2)], ["c3", doomC3]] as [string, (F: number) => Node][]) : [])])),
    one("spidey", pick(F, [["a1", sh(spideyA1)], ["a3", sh(spideyA3)], ["a7", sh(spideyA7)], ...(CUTS.c3 ? ([["c1", blackC1], ["c2", sh(blackC2)], ["c3", blackC3]] as [string, (F: number) => Node][]) : [])]))],
  wdrop: (F) => [one("spidey", show(F, spideyA4(F))), one("mirror", show(F, mirrorA4(F)))],
  wsite: (F) => [one("fire", pick(F, [["a5", sh(fireA5)], ["a6", sh(fireA6)]])), one("spidey", show(F, spideyA5(F))), one("galactus", show(F, galA6(F)))],
};

const span = (n: string): [number, number] => [CUTS[n][0] - 5, CUTS[n][1] + 6];
const chestOf = (fn: (f: number) => Card) => (f: number): Pt => { const c = fn(f); return place(c, heroJoints(c.w, poseOf(c, f)).chest); };
export const MARKS: Record<string, Mark> = {
  a1w: [...span("a1"), (f) => joint(spideyA1(f), f, "armL", 0.3)],
  ...Object.fromEntries(([["a2", doomA2], ["a3", doomA3]] as const).flatMap(([n, fn]) => ([["t", 0.60], ["n", 0]] as const).map(([k, y]) => [n + k, [...span(n), (f: number) => { const c = fn(f); return place(c, heroJoints(c.w, poseOf(c, f)).head(0, y)); }]]))) as Record<string, Mark>,
  a3p: [...span("a3"), (f) => joint(doomA3(f), f, "armR", 0.62)],
  a3c: [...span("a3"), chestOf(spideyA3)],
  a4h: [...span("a4"), (f) => joint(spideyA4(f), f, "armR", 0.12)],
  a5s: [...span("a5"), (f) => joint(fireA5(f), f, "armR", 0.62)],
  ...(CUTS.c3 ? { c2p: [...span("c2"), (f: number) => joint(doomC2(f), f, "armR", 0.62)], c2c: [...span("c2"), chestOf(blackC2)] } as Record<string, Mark> : {}),
  a7f: [...span("a7"), (f) => joint(doomA7(f), f, "armR", 0.9)],
};
