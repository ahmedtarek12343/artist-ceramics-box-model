import React from "react";
import { HeroWho, heroJoints } from "../characters/Hero";
import { armAt, Pt, squat, STRIDE, walk } from "../characters/motion";
import R from "../data/thorsentry.rock.json";
import { Actor, bump, faces, key, Key, Part, poseKey, PP } from "./SpiderTakes";

// The card takes of Thor vs the Sentry. blender/bridge/bshots.py says where both men, the open hand and the hammer are on every frame
// (metres, thorsentry.rock.json) and when each beat falls: a hand on a fist, on the edge or on the hammer is put there on every frame.
// Everything here is in the card's own units, x the way he faces.
const b = R.b;
const U = R.u;
const S: HeroWho = "sentry2";
const T: HeroWho = "thor2";
export const FIST = { c: 1, s: 0, t: 0 };
export const OPEN = { c: 0.1, s: 0.7, t: 0.8 };
export const FLAT = { c: 0.05, s: 0.3, t: 0.7 };
export const HOLD = { c: 0.55, s: 0.25, t: 0.6 };
export const POINT = { c: 0.95, s: 0, p: 1, t: 0.1 };
export const noise = (F: number, k: number) => Math.sin(F * 1.73 + k) * 0.6 + Math.sin(F * 2.9 + 2 * k) * 0.4;
export const slow = (F: number, k: number) => Math.sin(F * 0.13 + k) * 0.6 + Math.sin(F * 0.21 + 2 * k) * 0.4;
/** A pose with its wrists on places of the card itself (not measured from the shoulder). */
export const put = (who: HeroWho, p: PP, r?: Pt, l?: Pt): PP => {
  const a = r ? { ...p, ...armAt(who, p, "armR", r) } : p;
  return l ? { ...a, ...armAt(who, a, "armL", l) } : a;
};
/** ... and with the middle of the right palm on a place. */
export const palm = (who: HeroWho, p: PP, to: Pt, k: "armR" | "armL" = "armR", past = 0.1): PP => {
  const sh = heroJoints(who, p)[k].sh;
  const d = Math.hypot(to[0] - sh[0], to[1] - sh[1]) || 1;
  return { ...p, ...armAt(who, p, k, [to[0] - ((to[0] - sh[0]) / d) * past, to[1] - ((to[1] - sh[1]) / d) * past]) };
};
/** A number of the rock file between two frames (the limbs are drawn several times a frame, for their blur). */
export const rd = (a: number[], F: number): number => {
  const i = Math.min(a.length - 1, Math.max(0, Math.floor(F)));
  return a[i] + (a[Math.min(a.length - 1, i + 1)] - a[i]) * (F - i);
};
/** The pose with its legs walking as far as he really goes (metres and "how much" from bshots.steps): nobody slides on still legs. */
export const stepping = (who: HeroWho, p: PP, d: number[], k: number[], F: number, h: number, most = 1): PP => {
  const w = rd(k, F) * most;
  if (w < 0.02) return p;
  const s = walk(who, rd(d, F) / U / (STRIDE * h) + 0.24, 1, 34);
  const mix = (a: [number, number] | undefined, c: [number, number] | undefined): [number, number] => [0, 1].map((i) => (a?.[i] ?? 0) + ((c?.[i] ?? 0) - (a?.[i] ?? 0)) * w) as [number, number];
  return { ...p, legR: mix(p.legR, s.legR), legL: mix(p.legL, s.legL) };
};
type Track = Parameters<typeof faces>[1];
const inn = (F: number, a: number, z: number) => F >= a && F < z;
const [HX, HY]: Pt = [R.hang[0] / U, R.hang[1] / U]; // the edge of the broken bridge, from the feet of the man who hangs there

// ================================================================== the Sentry
const CH = R.chest / U; // the hammer: this far up his body
const S0: PP = { turn: 26, headTurn: 0, lean: 0, head: 0, legR: [12, 3], legL: [-12, -3], fingR: HOLD, fingL: HOLD };
const REST: [Pt, Pt] = [[0.56, 1.32], [-0.5, 1.3]];

/** On his back, a hammer on his chest: what he tries, one thing after another. */
const lying = (F: number): { pose: PP; face: ReturnType<typeof faces>; glow: number } => {
  // how hard he is pushing, 0 to 1
  const w = key(F, [
    [0, 1], [15, 1], [19, 0.35], [26, 1, "snap"], [b.leave + 2, 1], [b.ham + 10, 0.8], [b.chest - 4, 1], [b.chest + 6, 1], [b.chest + 11, 0], // (he lets go)
    [b.push - 5, 0], [b.push, 1, "snap"], [b.push + 14, 0.85], [b.million, 1], [b.worthy - 4, 1], [b.worthy + 4, 0.1], [b.worthy + 10, 0.1], [b.worthy + 16, 1, "snap"], [b.sit - 3, 0.8], [b.likes, 0], [b.end + 4, 0], [b.last - 26, 0.3], [b.last - 22, 1, "snap"], [b.last, 1],
  ]);
  const j = bump(F, b.set, 1, 9); // it lands on him
  const s = noise(F, 1) * w;
  const base: PP = {
    turn: 0, headTurn: 0, lean: 0.8 * s + 1.4 * slow(F, 2) * (1 - w), head: key(F, [[0, -3], [b.catch, -3], [b.suns, 6], [b.push, -4], [b.likes, 0], [b.end, 5]]) + 2.2 * s,
    legR: [13 + 9 * w + 22 * j, 2 - 16 * w - 30 * j], legL: [-12 - 12 * w - 20 * j, -2 + 20 * w + 26 * j], fingR: HOLD, fingL: HOLD, armRFront: true, armLFront: true,
  };
  const on: [Pt, Pt] = [[0.31, CH + 0.03 + 0.012 * s], [-0.31, CH - 0.05 - 0.012 * s]]; // his hands go in under its two edges
  const IN = { handR: -72, handL: 72 };
  const flop: [Pt, Pt] = [[0.86, 1.72], [-0.88, 1.6]];
  const tick = Math.max(0, Math.sin((F - b.likes - 4) * 0.62)); // pat, pat, pat
  const one = key(F, [[b.finger, 0], [b.finger + 9, 1, "back"], [b.finger + 13, 0.2], [b.finger + 19, 1, "back"]]);
  const at = (p: [Pt, Pt], f: Partial<PP> = {}): PP => put(S, { ...base, ...f }, p[0], p[1]);
  let pose: PP;
  if (F < b.catch) pose = poseKey(S, F, [[b.chest + 6, at(on, IN)], [b.chest + 13, at(flop, { fingR: OPEN, fingL: OPEN }), "back"]]);
  else if (F < b.suns) {
    // down flat, the breath out of him; he gets up on his elbows; and then it is put on him
    const out: PP = at([[1.02, 2.12], [-1.0, 1.98]], { fingR: OPEN, fingL: OPEN, head: -8, legR: [30, 4], legL: [-26, 0] });
    const half: PP = at([[0.8, 1.55], [-0.82, 1.5]], { head: 9, headTurn: 10, legR: [20, -14], legL: [-16, 6] });
    const hit: PP = at([[0.98, 1.95], [-0.96, 1.9]], { fingR: OPEN, fingL: OPEN, head: -6, legR: [34, -20], legL: [-32, 14] });
    pose = poseKey(S, F, [[b.flat, out], [b.flat + 5, { ...out, head: 2 }, "out"], [b.flat + 14, half], [b.set - 1, half], [b.set + 3, hit, "snap"], [b.set + 12, at(flop)]]);
  } else if (F < b.worthy) pose = poseKey(S, F, [[b.suns, at(flop)], [b.suns + 7, at([[0.62, 1.62], [-0.6, 1.6]])], [b.suns + 12, at(on, IN), "back"]]);
  else if (F < b.likes) pose = poseKey(S, F, [[b.worthy + 2, at(on, IN)], [b.worthy + 8, at([[0.66, 1.55], [-0.62, 1.56]], { fingR: OPEN, fingL: OPEN })], [b.worthy + 14, at([[0.30, CH + 0.08], [-0.30, CH + 0.04]], IN), "snap"], [b.likes, at(on, IN)]]);
  else {
    const pat: PP = at([[0.6, 1.42], [-0.29 - 0.12 * tick, CH + 0.02 + 0.03 * tick]], { handL: 72, fingL: FLAT, fingR: HOLD, headTurn: -8 });
    const fing: PP = at([[0.40 - 0.09 * one, CH + 0.02], [-0.66, 1.45]], { handR: -80, fingR: POINT, headTurn: 6 });
    const give: PP = at(flop, { fingR: OPEN, fingL: OPEN });
    pose = poseKey(S, F, [[b.likes, at([[0.6, 1.5], [-0.6, 1.42]])], [b.likes + 5, pat], [b.finger - 4, pat], [b.finger + 3, fing], [b.finger + 21, fing], [b.finger + 27, give, "back"], [b.end + 4, give], [b.last - 28, give], [b.last - 22, at(on, IN), "snap"], [b.last, at(on, IN)]]);
  }
  const track: Track = [
    [0, { mood: "angry", expr: "shout", gaze: [0, -1], brow: -1, talk: 0.8 }], [17, { mood: "angry", expr: "pain", gaze: [0, -1.2], brow: -0.3 }], [25, { mood: "angry", expr: "grit", gaze: [0, -1.3], brow: -1 }], [b.ham + 6, { mood: "angry", expr: "shout", gaze: [0, -1.2], brow: -1, talk: 1 }],
    [b.chest + 8, { mood: "sad", expr: "ooh", gaze: [0, 0.6], brow: 0.7 }], [b.flat, { mood: "wide", expr: "pain", gaze: [0, 0.8], brow: 0.9 }], [b.flat + 12, { mood: "angry", expr: "suspicious", gaze: [0.8, -0.8], brow: -0.4 }], [b.set - 5, { mood: "wide", expr: "ooh", gaze: [0.5, -1], brow: 1 }], [b.set + 1, { mood: "wide", expr: "shout", gaze: [0, -1.2], brow: 0.9, talk: 1 }],
    [b.suns, { mood: "wide", gaze: [0, -1.5], brow: 0.6 }], [b.suns + 7, { mood: "smirk", expr: "grin", gaze: [0, -1.3], brow: 0.6 }], [b.push - 2, { mood: "angry", expr: "grit", gaze: [0, -1.3], brow: -0.8 }], [b.push + 9, { mood: "wide", expr: "ooh", gaze: [0, -1.4], brow: 1 }], [b.million - 7, { mood: "angry", expr: "grit", gaze: [0, -1.3], brow: -1 }],
    [b.million, { mood: "angry", expr: "shout", gaze: [0, -1], brow: -1, talk: 1 }], [b.bridge, { mood: "angry", expr: "grit", gaze: [0, -1.3], brow: -1 }], [b.moves + 5, { mood: "angry", expr: "shout", gaze: [0, -1], brow: -1, talk: 1 }],
    [b.worthy, { mood: "sad", expr: "pain", gaze: [0, -1.3], brow: 0.5 }], [b.worthy + 9, { mood: "angry", expr: "suspicious", gaze: [0, -1.5], brow: -0.4 }], [b.worthy + 15, { mood: "angry", expr: "grit", gaze: [0, -1.3], brow: -1 }],
    [b.likes, { mood: "smirk", expr: "happy", gaze: [0, -1.3], brow: 0.8 }], [b.likes + 13, { mood: "smirk", expr: "grin", gaze: [0, -1.4], brow: 0.9, talk: 0.3 }], [b.finger + 1, { mood: "smirk", expr: "happy", gaze: [0, -1.4], brow: 0.5 }], [b.finger + 17, { mood: "sad", gaze: [0, -1.4], brow: 0.7 }], [b.finger + 25, { mood: "angry", expr: "disgust", gaze: [1, 0.4], brow: -0.4 }],
    [b.end + 5, { mood: "sad", expr: "suspicious", gaze: [0, 0.9], brow: 0.3 }], [b.last - 27, { mood: "angry", expr: "grit", gaze: [0, -1.2], brow: -1 }], [b.last - 12, { mood: "angry", expr: "shout", gaze: [0, -1], brow: -1, talk: 0.8 }],
  ];
  return { pose, face: faces(F, track), glow: key(F, [[b.million - 6, 0], [b.million + 4, 0.7], [b.hop, 0.7], [b.worthy, 0]]) };
};

const sentry = (F: number): Part[] => {
  if (F < b.catch || F >= b.flat) {
    const l = lying(F);
    const j = bump(F, b.set + 1, 2, 7) + 0.7 * bump(F, b.flat + 1, 2, 6);
    return [{ id: "sen", el: <Actor who={S} F={F} x={0} y={0.66} rot={90} pose={l.pose} {...l.face} glow={l.glow} sq={0.03 * j} wind={0.12 + 0.5 * bump(F, b.flat, 1, 12) + 0.5 * bump(F, b.set, 1, 10) + 0.6 * l.glow} /> }];
  }
  let pose: PP;
  let rot = 0;
  let y = 0;
  const fx = rd(R.fx, F) / U - rd(R.sx, F) / U; // the open hand on the fist
  const fz = rd(R.fz, F) / U;
  const calm: PP = put(S, { ...S0, turn: 24, lean: -2, head: -3 }, [0.60, 1.42], [-0.54, 1.36]);
  if (F < b.look + 60 && F < b.sky) {
    const up = put(S, { ...calm, headTurn: 4, lean: -3, head: -12 }, [0.60, 1.42], [-0.54, 1.36]); // he watches him come down
    const see = put(S, { ...S0, turn: 28, lean: 0, head: 2 }, [0.58, 1.40], [-0.54, 1.34]);
    // the first one: his head goes back out of its way, and his hands never leave his sides
    const sway = put(S, { ...S0, turn: 14, lean: -24, head: -6, legR: [17, 5], legL: [-13, -4] }, [0.52, 1.36], [-0.66, 1.30]);
    const back = put(S, { ...S0, turn: 28, lean: 2, head: 1 }, [0.58, 1.40], [-0.54, 1.34]);
    const grab = palm(S, { ...S0, turn: 30, lean: -1.5 - 3 * bump(F, b.hit + 1, 1, 11), head: 1, legR: [16, 4], legL: [-15, -5], fingR: F < b.hit + 4 ? OPEN : HOLD }, [fx, fz]);
    const heldP = palm(S, { ...S0, turn: key(F, [[b.throw, 30], [b.rel - 5, 14], [b.rel, 42, "in"]]), lean: key(F, [[b.look, -1], [b.throw, 0], [b.rel - 5, -17], [b.rel, 18, "in"]]), head: key(F, [[b.look, 2], [b.look + 6, 7]]), legR: key(F, [[b.throw, [16, 4]], [b.rel - 5, [34, 0]], [b.rel, [32, 6], "in"]]), legL: key(F, [[b.throw, [-15, -5]], [b.rel - 5, [-30, -30]], [b.rel, [-24, -14], "in"]]), fingR: F < b.rel ? HOLD : OPEN }, [fx, fz]);
    const thrown = put(S, { ...S0, turn: 44, lean: 24, head: -6, legR: [32, 4], legL: [-24, -16], fingR: OPEN }, [1.30, 2.62], [-0.96, 1.66]);
    const L2 = (p: PP) => put(S, p, undefined, [-0.62, 1.4]);
    pose = F < b.hit
      ? poseKey(S, F, [[b.land, up], [b.go + 4, see], [b.miss - 7, see], [b.miss - 1, sway, "out"], [b.miss + 3, sway], [b.miss + 12, back], [b.hit - 8, back], [b.hit - 1, L2(grab), "out"]])
      : F < b.rel ? L2(F < b.throw ? grab : heldP) : poseKey(S, F, [[b.rel, L2(heldP)], [b.rel + 6, thrown, "out"], [b.rel + 12, thrown], [b.rel + 26, see]]);
  } else if (F < b.rain) {
    // it comes down the bridge at him, nearer and nearer; at the last one he puts a hand up over his eyes
    const st = put(S, { ...S0, turn: 14, lean: -2, head: -6 }, [0.62, 1.36], [-0.62, 1.32]);
    const lk = put(S, { ...S0, turn: 14, lean: -4, head: -14 }, [0.66, 1.42], [-0.62, 1.32]);
    const over = put(S, { ...S0, turn: 14, lean: 3, head: 5, fingR: FLAT, handR: 262 }, [0.56, 2.86], [-0.66, 1.4]);
    pose = poseKey(S, F, [[b.sky, st], [b.bolts[1], lk], [b.bolts[3], lk], [b.bolts[4] + 1, over, "snap"], [b.rain, over]]);
  } else if (F < b.quits) {
    // like a man with no umbrella
    const p = walk(S, (rd(R.sx, F) - R.sx[b.fade - 2]) / U / (STRIDE * 1.07) + 0.24, 1, 34);
    const k = Math.max(bump(F, b.palm[0], 2, 7), bump(F, b.palm[1], 2, 7));
    const sw = 0.13 * Math.sin((rd(R.sx, F) / U / (STRIDE * 1.07)) * 2 * Math.PI);
    pose = palm(S, { ...put(S, p, undefined, [-0.62 + sw, 1.36]), armLFront: undefined, lean: 5 + 2 * k, head: key(F, [[b.rain, 7], [b.palm[0] + 12, 3], [b.palm[1] - 6, -4]]) + 3 * k, headTurn: key(F, [[b.rain, 0], [b.palm[0] + 12, -8]]), fingR: FLAT, handR: 262, armRFront: undefined }, [0.62, 3.02 - 0.05 * k]);
  } else {
    // he throws one punch; it goes over Thor's back; his feet are gone
    const come = put(S, { ...S0, turn: 32, lean: 6, head: 2, fingR: FIST, fingL: FIST }, [0.72, 1.72], [-0.56, 1.44]);
    const wind = put(S, { ...S0, turn: 8, lean: -15, head: 6, legR: [24, 6], legL: [-20, -16], fingR: FIST, fingL: FIST }, [0.72, 1.86], [-1.02, 2.42]);
    const jab = put(S, { ...S0, turn: 46, lean: 21, head: -8, legR: [34, 2], legL: [-24, -18], fingR: FIST, fingL: FIST, armLFront: true }, [0.62, 1.42], [1.30, 2.42]);
    // (the fist goes up and over his own head, never across his face)
    const over = put(S, { ...S0, turn: 26, lean: 3, head: -4, legR: [30, 4], legL: [-22, -17], fingR: FIST, fingL: FIST }, [0.80, 1.56], [-0.30, 3.12]);
    const oops = put(S, { ...S0, turn: 48, lean: 27, head: -2, legR: [36, 4], legL: [-18, -16], fingR: OPEN, fingL: FIST, armLFront: true }, [0.72, 1.50], [1.36, 1.92]);
    const fly = put(S, { ...S0, turn: 18, lean: -10, head: 14, legR: [62, 34], legL: [34, 2], fingR: OPEN, fingL: OPEN }, [1.08, 2.46], [-0.96, 2.60]);
    const land = put(S, { ...S0, turn: 0, lean: 0, head: -8, legR: [30, 4], legL: [-26, 0], fingR: OPEN, fingL: OPEN }, [1.02, 2.12], [-1.0, 1.98]);
    pose = poseKey(S, F, [[b.duel, come], [b.jab - 7, wind], [b.jab - 5, { ...wind, lean: -17 }], [b.jab - 2, over, "in"], [b.jab, jab, "lin"], [b.sweep, oops, "out"], [b.sweep + 8, fly], [b.flat, land]]);
    if (F < b.sweep) pose = stepping(S, pose, R.sd, R.sk, F, 1.07, key(F, [[b.jab - 9, 1], [b.jab - 3, 0.35]]));
    // his feet go up past his head, he hangs there a moment, and comes down flat
    rot = key(F, [[b.sweep, 0], [b.sweep + 9, 58, "out"], [b.flat, 90, "in"]]);
    y = key(F, [[b.sweep, 0], [b.sweep + 8, 0.72, "out"], [b.flat, 0.66, "in"]]);
  }
  const f = faces(F, [
    [0, { mood: "smirk", gaze: [0.6, 1.6], brow: 0.6 }], [b.go, { mood: "smirk", gaze: [1.4, 0.2], brow: 0.3 }], [b.miss - 4, { mood: "smirk", gaze: [1.4, 0], brow: 0.9 }], [b.hit - 8, { mood: "neutral", gaze: [1.4, 0], brow: 0 }], [b.hit + 3, { mood: "angry", gaze: [1.2, -0.1], brow: -0.5 }], [b.look + 5, { mood: "angry", gaze: [1.2, -0.1], brow: -1 }], [b.throw + 2, { mood: "angry", expr: "grin", gaze: [1.4, 0], brow: -0.6 }],
    [b.rel - 2, { mood: "angry", expr: "shout", gaze: [1.4, 0.2], brow: -1, talk: 0.9 }], [b.rel + 10, { mood: "smirk", expr: "grin", gaze: [1.4, 0.4], brow: 0.5 }], [b.sky, { mood: "neutral", gaze: [0.4, 1.3], brow: 0.5 }], [b.bolts[2], { mood: "wide", expr: "ooh", gaze: [0.3, 1.6], brow: 0.8 }], [b.bolts[4], { mood: "sad", expr: "pain", gaze: [0, 0.6], brow: 0.2 }],
    [b.rain + 6, { mood: "neutral", expr: "suspicious", gaze: [0.4, 1.5], brow: 0.3 }], [b.palm[0] + 5, { mood: "smirk", gaze: [0.8, 1.2], brow: 0.5 }], [b.palm[0] + 14, { mood: "smirk", expr: "happy", gaze: [1.4, 0.1], brow: 0.4 }], [b.palm[1] + 3, { mood: "smirk", expr: "grin", gaze: [1.5, 0], brow: 0.8 }],
    [b.quits, { mood: "angry", expr: "grin", gaze: [1.4, 0], brow: -0.4 }], [b.jab - 6, { mood: "angry", expr: "shout", gaze: [1.4, 0], brow: -1, talk: 0.8 }], [b.jab + 3, { mood: "wide", expr: "ooh", gaze: [1.3, -1.2], brow: 0.9 }], [b.sweep + 1, { mood: "wide", expr: "scared", gaze: [0.6, 1.4], brow: 1 }],
  ]);
  const wind = key(F, [[b.catch, 0.35], [b.land - 1, 0.35], [b.land + 1, 0.9], [b.land + 14, 0.3], [b.miss, 0.55], [b.hit - 1, 0.3], [b.hit + 1, 1, "snap"], [b.hit + 12, 0.6], [b.throw, 0.6], [b.rel, 0.9], [b.rel + 14, 0.3], [b.bolts[3], 0.4], [b.bolts[4], 1], [b.rain + 12, 0.7], [b.fade, 0.5], [b.jab, 0.8], [b.flat, 0.9]]);
  return [{ id: "sen", el: <Actor who={S} F={F} x={0} y={y} rot={rot} pose={pose} {...f} wind={wind} glow={key(F, [[b.look + 2, 0], [b.look + 2.1, 0.7], [b.look + 7, 1, "out"], [b.rel + 10, 1], [b.rel + 20, 0], [b.jab - 9, 0], [b.jab - 3, 0.95], [b.sweep, 0.95], [b.sweep + 5, 0]])} sq={0.04 * bump(F, b.bolts[4] + 1, 2, 8) + 0.02 * bump(F, b.hit + 1, 2, 7)} /> }];
};

// ================================================================== Thor
const T0: PP = { turn: 26, headTurn: 0, lean: 0, head: -2, legR: [14, 4], legL: [-14, -4], fingR: FIST, fingL: FIST };
/** The handle's own angle whatever the forearm does: -90 the head hangs, 90 it is up. */
const hang = (pose: PP, deg: number) => {
  const A = heroJoints(T, pose).armR;
  return deg - (Math.atan2(A.tip[1] - A.ha[1], A.tip[0] - A.ha[0]) * 180) / Math.PI;
};
/** Pleased with himself: hands on his hips. (Arms marked "in front" lose their armour, so none is.) */
const hips = (p: PP): PP => put(T, { ...p, fingR: FIST, fingL: FIST }, [0.60, 1.46], [-0.60, 1.44]);

const thor = (F: number): Part[] => {
  let pose: PP = T0;
  let face: 1 | -1 = -1;
  let rot = 0;
  let x = 0;
  let y = 0;
  let item = false;
  let ham = -90;
  let wind = 0.25;
  let tr: Track;
  let glow = 0;
  if (F < b.catch || F >= b.end + 6) {
    // he strolls off
    const d = (0.033 * (F < b.catch ? F : F - b.last)) / U / (STRIDE * 1.09);
    const w = walk(T, d, 1, 36);
    const back = key(F, [[b.leave + 2, 0], [b.leave + 9, 1], [b.ham + 2, 1], [b.ham + 10, 0]]);
    const sw = 0.16 * Math.sin(d * 2 * Math.PI);
    pose = put(T, { ...w, armRFront: undefined, armLFront: undefined, headTurn: -46 * back, head: -3 - 4 * back, lean: 1, fingR: HOLD, fingL: HOLD }, [0.60 + sw - 0.02 * back, 1.40 + 0.42 * back], [-0.50 + sw, 1.38]);
    wind = 0.4;
    tr = [[0, { mood: "smirk", gaze: [0.8, 0], brow: 0.2 }], [b.leave + 1, { mood: "smirk", expr: "grin", gaze: [-1.4, -0.6], brow: 0.8 }], [b.ham + 6, { mood: "smirk", expr: "happy", gaze: [0.6, 0.2], brow: 0.5 }], [b.last - 40, { mood: "smirk", gaze: [0.8, 0], brow: 0.3 }], [b.last - 21, { mood: "smirk", expr: "grin", gaze: [0.8, 0], brow: 0.6 }]];
  } else if (F < b.grab) {
    // out of the sky, the hammer down beside him, and a fist
    const drop = put(T, { ...T0, turn: 24, lean: 8, head: 6, legR: [52, -46], legL: [-14, -62] }, [0.72, 3.0], [-0.86, 2.5]);
    const low: PP = { turn: 34, headTurn: -6, lean: 24, head: -14, ...squat(0.44, 0.34, -0.40), fingR: FIST, fingL: FIST };
    const plant = put(T, low, [0.78, 0.66], [-0.86, 1.5]);
    const tall = put(T, { ...T0, turn: 28, lean: 3, head: 2 }, [0.62, 1.40], [-0.56, 1.36]);
    const charge = put(T, { ...T0, turn: 32, lean: 19, head: -8 }, [0.74, 1.72], [-0.62, 1.48]);
    const cocked = put(T, { ...T0, turn: 20, lean: 12, head: -4 }, [0.80, 2.06], [-0.74, 1.66]);
    // the first is a straight one with the far arm, a hand short of his nose
    const jab = put(T, { ...T0, turn: 42, lean: 17, head: -8, legR: [30, 4], legL: [-26, -16] }, [1.62, 2.44], [-0.80, 1.66]);
    // the second is loaded on the back leg and comes round from behind him with the near one
    const load = put(T, { ...T0, turn: 4, lean: -17, head: 8, legR: [26, 4], legL: [-20, -20] }, [0.82, 1.92], [-1.06, 2.26]);
    const fx = (rd(R.tx, F) - rd(R.fx, F)) / U;
    const fz = rd(R.fz, F) / U;
    const tug = key(F, [[b.hit + 7, 0], [b.hit + 11, 0.7, "out"], [b.hit + 14, 0.2], [b.face + 3, 0.2], [b.face + 6, 1, "out"], [b.face + 8, 0.4], [b.throw, 1, "out"], [b.rel - 5, -0.6], [b.rel, 1.5, "in"]]);
    const stop = put(T, { ...T0, turn: 46, lean: 19 - 15 * tug, head: -8 + 11 * tug, headTurn: 0, legR: [32, 4], legL: [-28, -20], armLFront: true }, [0.70, 1.50]);
    const held = palm(T, stop, [fx + 0.02, fz], "armL", 0.12);
    if (F < b.hit) {
      pose = poseKey(T, F, [[b.land - 3, drop], [b.land, plant, "in"], [b.land + 4, { ...plant, lean: 28 }, "out"], [b.go, { ...plant, lean: 25 }], [b.go + 8, charge], [b.miss - 9, cocked], [b.miss, jab, "in"], [b.miss + 3, jab], [b.cock, load], [b.cock + 3, { ...load, lean: -19 }], [b.hit, held, "in"]]);
      pose = stepping(T, pose, R.td, R.tk, F, 1.09, key(F, [[b.go, 0], [b.go + 6, 1], [b.miss - 7, 1], [b.miss - 1, 0], [b.miss + 4, 0], [b.miss + 7, 0.8], [b.cock, 0]]));
      if (F > b.hit - 1.01) pose = palm(T, pose, [fx + 0.02, fz], "armL", 0.12);
      item = F < b.land + 9;
      ham = key(F, [[b.catch, 74], [b.land - 3, 60], [b.land, -90, "in"]]);
      rot = key(F, [[b.catch, -14], [b.land - 3, -10], [b.land, 0]]);
      wind = key(F, [[b.catch, 1], [b.land, 1], [b.go, 0.3], [b.hit, 0.8]]);
    } else if (F < b.rel) {
      pose = held;
      wind = key(F, [[b.hit, 0.8], [b.hit + 12, 0.2]]);
    } else {
      // blown backwards, through one, through two, and along the deck on his back
      const kick = Math.max(bump(F, b.p1 + 1, 2, 7), bump(F, b.p2 + 1, 2, 7));
      const f1 = put(T, { turn: 34, headTurn: 0, lean: -10, head: 18, legR: [74, 40], legL: [46, 22], fingR: OPEN, fingL: OPEN }, [1.06, 2.46], [-0.86, 2.78]);
      const f2 = put(T, { turn: 34, headTurn: 0, lean: -16 - 8 * kick, head: 10 - 26 * kick, legR: [66 + 22 * kick, 24 + 40 * kick], legL: [30 + 24 * kick, -4 + 30 * kick], fingR: OPEN, fingL: OPEN }, [1.10, 2.1 + 0.3 * kick], [-0.92, 2.5 + 0.3 * kick]);
      const sl = put(T, { turn: 30, headTurn: 0, lean: -4 + 2 * noise(F, 2), head: 14 + 3 * noise(F, 5), legR: [46 + 5 * noise(F, 3), 8], legL: [20 + 5 * noise(F, 6), -16], fingR: OPEN, fingL: OPEN }, [0.98 + 0.14 * Math.sin(F * 0.75), 2.45 + 0.22 * Math.cos(F * 0.75)], [-0.44, 3.0]);
      const over = put(T, { turn: 20, headTurn: 0, lean: -4, head: 6, legR: [34, 0], legL: [12, -20], fingR: OPEN, fingL: OPEN }, [1.05, 2.3], [HX, HY]); // (his feet are off the end; one hand has the lip)
      // (over the second pillar he comes round to face the other way: the drawing is swapped on the one frame he is seen square on, both halves alike)
      const mid = put(T, { turn: 0, headTurn: 0, lean: 0, head: 0, legR: [34, 6], legL: [-34, -6], fingR: OPEN, fingL: OPEN }, [0.96, 2.5], [-0.96, 2.5]);
      if (F >= b.p2 + 6) face = 1;
      pose = poseKey(T, F, [[b.rel, held], [b.rel + 6, f1, "out"], [b.p1, f2], [b.p2, f2], [b.p2 + 6, mid], [b.down + 1, sl], [b.edge - 2, sl], [b.grab, over]]);
      rot = key(F, [[b.rel, 0], [b.rel + 6, -34], [b.p1, -48], [b.p2, -66], [b.down, -259, "lin"], [b.edge - 5, -259], [b.grab, -290, "in"]]);
      const H = key(F, [[b.rel, 1.4], [b.p2, 1.4], [b.down, 0.60, "in"], [b.edge, 0.60], [b.grab, 0.135, "in"]]); // (he turns about his hips)
      const a = (rot * Math.PI) / 180;
      x = 1.4 * Math.sin(a);
      y = H - 1.4 * Math.cos(a);
      wind = key(F, [[b.rel, 0.3], [b.rel + 4, 1], [b.p2 + 6, 1], [b.down - 1, 0], [b.edge, 0], [b.grab, 0.8]]);
    }
    tr = [
      [0, { mood: "angry", expr: "shout", gaze: [1, -1], brow: -1, talk: 1 }], [b.go, { mood: "angry", expr: "grit", gaze: [1.4, 0], brow: -0.9 }], [b.miss - 3, { mood: "angry", expr: "shout", gaze: [1.4, 0], brow: -1, talk: 0.8 }], [b.miss + 5, { mood: "angry", expr: "grit", gaze: [1.4, 0], brow: -1 }], [b.hit - 6, { mood: "angry", expr: "shout", gaze: [1.4, 0], brow: -1, talk: 1 }], [b.hit + 5, { mood: "wide", expr: "ooh", gaze: [1.4, -0.3], brow: 0.8 }],
      [b.face - 3, { mood: "wide", gaze: [1.5, 0.3], brow: 1 }], [b.throw - 3, { mood: "sad", expr: "scared", gaze: [1.4, 0.4], brow: 0.9 }], [b.rel, { mood: "wide", expr: "shout", gaze: [1.2, 0], brow: 1, talk: 1 }], [b.p1 + 1, { mood: "sad", expr: "pain", gaze: [0, 0], brow: 0.6 }], [b.p2 - 3, { mood: "wide", expr: "scared", gaze: [0.6, 0.6], brow: 1 }], [b.p2 + 1, { mood: "sad", expr: "pain", gaze: [0, 0], brow: 0.6 }], [b.down + 3, { mood: "wide", expr: "shout", gaze: [0, 1.2], brow: 1, talk: 1 }],
    ];
  } else if (F < b.rain) {
    // by one hand from the edge; the hammer comes; and it pulls him up over it
    face = 1;
    const e: Pt = [HX, HY];
    // he swings down round the hand that has the edge, past the plumb line and back
    const th = (t: number): number => 70 * Math.cos(0.196 * t) * Math.exp(-0.1 * t) * (1 - key(F, [[b.got - 6, 0], [b.got, 1]]));
    rot = F < b.got ? th(F - b.grab) : 0;
    const a = (rot * Math.PI) / 180;
    x = e[0] - (e[0] * Math.cos(a) - e[1] * Math.sin(a)) - (F < b.hung ? 0.64 / U : 0); // (his path waits where he went over: bshots.thor)
    y = e[1] - (e[0] * Math.sin(a) + e[1] * Math.cos(a)) - (F < b.hung ? HY : 0);
    const sw = F < b.got ? 0.4 * (th(F - b.grab - 4) - th(F - b.grab)) : 0;
    const hangP = (r: Pt, f = OPEN): PP => put(T, palm(T, { turn: 6, headTurn: -8, lean: -4 + 0.4 * sw, head: -8, legR: [10 + sw, -4 + 1.6 * sw], legL: [-6 + 0.8 * sw, -20 + 1.4 * sw], fingR: f, fingL: { c: 0.8, s: 0.1, t: 0.4 } }, e, "armL", 0.05), r);
    const call: Pt = [R.call[0] / U, R.call[1] / U];
    const pull = put(T, { turn: 10, headTurn: -14, lean: -6, head: -10, legR: [8, -14], legL: [-8, -30], fingR: FIST, fingL: OPEN }, [0.36, 3.12], [-0.7, 1.5]);
    const tuck = put(T, { turn: 14, headTurn: -20, lean: 4, head: 0, legR: [58, -34], legL: [16, -56], fingR: FIST, fingL: OPEN }, [0.52, 3.02], [-0.92, 2.0]);
    const reach = put(T, { turn: 16, headTurn: -24, lean: 2, head: 2, legR: [30, -8], legL: [-14, -22], fingR: FIST, fingL: OPEN }, [0.80, 2.4], [-0.96, 1.9]);
    const crouch = put(T, { turn: 16, headTurn: -24, lean: -10, head: 2, ...squat(0.3, 0.3, -0.3), fingR: FIST, fingL: FIST }, [0.86, 1.5], [-0.78, 1.1]);
    const sky = put(T, { turn: 12, headTurn: -16, lean: -4, head: -9, legR: [17, 3], legL: [-17, -3], fingR: FIST, fingL: FIST }, [0.42, 3.08], [-0.62, 1.42]);
    pose = poseKey(T, F, [[b.grab, hangP([1.05, 2.3])], [b.grab + 14, hangP([0.90, 1.7])], [b.up, hangP([0.82, 1.5])], [b.got - 2, hangP(call)], [b.got, hangP(call)], [b.got + 4, hangP([call[0] + 0.05, call[1] + 0.16], FIST), "out"], [b.got + 14, pull], [b.got + 24, tuck], [b.top, reach], [b.top + 4, crouch, "out"], [b.top + 6, crouch], [b.sky, sky], [b.rain, sky]]);
    item = F >= b.got;
    ham = key(F, [[b.got, 60], [b.got + 6, 92, "out"], [b.got + 24, 86], [b.top + 4, 18], [b.top + 6, 18], [b.sky, 90]]);
    glow = key(F, [[b.sky - 3, 0], [b.sky + 1, 1]]);
    wind = key(F, [[b.grab, 1], [b.grab + 12, 0.3], [b.got, 0.4], [b.got + 8, 1], [b.top, 0.9], [b.top + 8, 0.6], [b.sky, 1]]);
    tr = [[0, { mood: "wide", expr: "scared", gaze: [-0.6, 1.4], brow: 1 }], [b.grab + 1, { mood: "angry", expr: "grit", gaze: [-1, 1.2], brow: -0.6 }], [b.up, { mood: "angry", expr: "grin", gaze: [-1.2, 0.8], brow: -0.7 }], [b.got, { mood: "angry", expr: "shout", gaze: [-0.4, 1.2], brow: -1, talk: 0.8 }], [b.top + 2, { mood: "angry", expr: "grit", gaze: [-1.5, 0], brow: -1 }], [b.sky - 4, { mood: "angry", expr: "shout", gaze: [-1, 0.6], brow: -1, talk: 1 }]];
  } else if (F < b.duel) {
    // his face falls; he goes to swing again; and thinks better of it
    const aim = put(T, { ...T0, turn: 30, lean: 7, head: 0 }, [1.02, 2.62], [-0.72, 1.62]);
    const sag = put(T, { ...T0, turn: 30, lean: -5, head: 4 }, [0.78, 1.62], [-0.52, 1.36]);
    const raise = put(T, { ...T0, turn: 18, lean: -10, head: 2, legR: [22, 4], legL: [-22, -10] }, [0.62, 3.02], [-0.86, 1.84]);
    const think = put(T, { ...T0, turn: 24, lean: 2, head: 8 }, [0.80, 1.80], [-0.54, 1.34]);
    pose = poseKey(T, F, [[b.fade - 2, aim], [b.fade + 3, aim], [b.fade + 11, sag], [b.quits - 8, sag], [b.quits - 2, raise], [b.quits, raise], [b.duel - 1, think]]);
    item = true;
    ham = key(F, [[b.fade, 46], [b.fade + 3, 40], [b.fade + 11, -62], [b.quits - 8, -66], [b.quits - 2, 96], [b.quits, 96], [b.duel, 14]]);
    tr = [[0, { mood: "angry", expr: "shout", gaze: [1.4, 0], brow: -1, talk: 1 }], [b.fade + 1, { mood: "wide", expr: "ooh", gaze: [1.4, 0], brow: 0.8 }], [b.fade + 10, { mood: "sad", expr: "ooh", gaze: [1.4, 0], brow: 0.9 }], [b.quits - 7, { mood: "angry", expr: "grit", gaze: [1.4, 0.2], brow: -1 }], [b.quits, { mood: "neutral", gaze: [1.2, 1.0], brow: 0.5 }], [b.quits + 4, { mood: "smirk", gaze: [1.4, -1.3], brow: 0.7 }]];
    wind = 0.35;
  } else if (F < b.sit - 20) {
    const g: Pt = [(rd(R.tx, F) - rd(R.gx, F)) / U, rd(R.gz, F) / U];
    const come = put(T, { ...T0, turn: 30, lean: 6, head: 3 }, [0.50, 1.36], [-0.62, 1.44]);
    const duck = put(T, { turn: 36, headTurn: 0, lean: 60, head: -30, ...squat(0.60, 0.46, -0.6), fingR: FIST, fingL: OPEN }, [0.92, 0.62], [-0.30, 1.76]);
    const set = put(T, { ...T0, turn: 32, lean: 12, head: -2, ...squat(0.16, 0.26, -0.28), fingR: FIST, fingL: FIST }, [0.62, 1.30], [-0.70, 1.52]);
    // the foot goes out behind his ankle, and comes back with it
    const hook = put(T, { turn: 34, headTurn: 0, lean: 34, head: -22, legR: [66, 54], legL: [-6, -86], fingR: FIST, fingL: OPEN }, [0.80, 0.86], [-0.80, 1.60]);
    const swept = put(T, { turn: 30, headTurn: 0, lean: 24, head: -12, legR: [44, 18], legL: [-14, -58], fingR: FIST, fingL: OPEN }, [0.72, 0.98], [-0.86, 1.72]);
    const rise = put(T, { ...T0, turn: 30, lean: 4, head: 8 }, [0.66, 1.56], [-0.62, 1.44]);
    const up = palm(T, put(T, { ...T0, turn: 30, lean: 0, head: 6, legR: [16, 4], legL: [-15, -5] }, undefined, [-0.66, 1.5]), g, "armR", 0.09);
    const lay = palm(T, put(T, { turn: 34, headTurn: 0, lean: 27, head: 6, ...squat(0.2, 0.26, -0.32), fingR: FIST, fingL: OPEN }, undefined, [-0.78, 1.52]), g, "armR", 0.09);
    const off = put(T, { ...T0, turn: 28, lean: -3, head: 8, fingR: OPEN, fingL: OPEN }, [0.86, 1.86], [-0.66, 1.6]);
    const stand = { ...T0, turn: 26, lean: -2, head: 6 };
    const shield = put(T, { ...T0, turn: 26, lean: -9, head: 3, legR: [20, 2], legL: [-22, -10], fingR: FLAT, fingL: OPEN }, [0.56, 2.86], [-0.86, 1.8]);
    const jump = put(T, { ...T0, turn: 20, lean: 5, head: 10, legR: [34, -44], legL: [-14, -66], fingR: OPEN, fingL: OPEN }, [1.0, 2.1], [-1.0, 2.2]);
    const caught = put(T, { ...T0, turn: 20, lean: 7, head: 6, ...squat(0.18, 0.28, -0.3), fingR: OPEN, fingL: OPEN }, [0.94, 1.78], [-0.94, 1.7]);
    pose = F < b.suns
      ? poseKey(T, F, [[b.duel, come], [b.jab - 7, set], [b.jab, duck], [b.jab + 2, duck], [b.sweep, hook], [b.sweep + 6, swept, "out"], [b.flat + 3, rise], [b.lift + 5, up], [b.lift + 8, up], [b.set, lay, "in"], [b.off - 1, lay], [b.off + 6, off, "back"]])
      : F < b.million ? hips(stand) : poseKey(T, F, [[b.million, hips(stand)], [b.million + 7, shield, "out"], [b.burst, shield], [b.burst + 5, { ...shield, lean: -13 }], [b.bridge, shield], [b.hop - 9, caught], [b.hop - 5, { ...caught, ...squat(0.3, 0.28, -0.3) }], [b.hop - 1, jump, "out"], [b.hop + 4, jump], [b.hop + 8, { ...caught, ...squat(0.28, 0.28, -0.3) }, "in"], [b.hop + 18, hips(stand)]]);
    pose = stepping(T, pose, R.td, R.tk, F, 1.09, key(F, [[b.flat, 0], [b.flat + 4, 0.8], [b.set - 6, 0.8], [b.set, 0], [b.off + 1, 0], [b.off + 5, 0.8], [b.million - 6, 0.8], [b.million, 0]]));
    if (inn(F, b.lift - 4, b.off)) pose = palm(T, pose, g, "armR", 0.09); // (his fist is on the handle every frame he carries it)
    item = F < b.lift - 4;
    ham = key(F, [[b.duel, -76], [b.jab, -20], [b.sweep, -10], [b.flat + 2, -70], [b.lift - 4, -84]]);
    wind = key(F, [[b.duel, 0.3], [b.jab, 0.7], [b.flat, 0.4], [b.million, 0.3], [b.million + 5, 1], [b.bridge, 0.9], [b.hop, 0.8], [b.worthy, 0.3]]);
    y = 0;
    tr = [
      [0, { mood: "smirk", gaze: [1.4, -0.6], brow: 0.5 }], [b.jab - 2, { mood: "wide", expr: "grit", gaze: [1, 0.8], brow: -0.4 }], [b.sweep - 3, { mood: "smirk", expr: "grin", gaze: [1.2, -1], brow: -0.4 }], [b.flat, { mood: "smirk", gaze: [1.2, -1.2], brow: 0.5 }], [b.set + 1, { mood: "smirk", expr: "grin", gaze: [1.2, -1.3], brow: 0.8 }],
      [b.million + 2, { mood: "wide", expr: "grit", gaze: [1.4, -0.6], brow: 0.4 }], [b.burst + 4, { mood: "wide", expr: "ooh", gaze: [1.2, 0.8], brow: 1 }], [b.moves, { mood: "wide", expr: "scared", gaze: [-1, -1.4], brow: 1 }], [b.hop - 5, { mood: "wide", expr: "shout", gaze: [-0.6, -1.5], brow: 1, talk: 0.8 }], [b.hop + 9, { mood: "smirk", expr: "ooh", gaze: [-0.4, -1.4], brow: 0.8 }],
    ];
  } else {
    // he stands over the man on the floor and explains it (sitting, his cape hid the seat: he looked like a man with tiny legs)
    const st: PP = { turn: 16, headTurn: 0, lean: 2, head: 2, legR: [13, 3], legL: [-12, -3], fingR: HOLD, fingL: HOLD };
    const kn = put(T, st, [0.62, 1.42], [-0.60, 1.40]);
    const thumb = put(T, { ...st, lean: 5, head: 5, fingR: { c: 0.95, s: 0, t: 1 } }, [1.06, 1.98], [-0.62, 1.42]);
    const me = put(T, { ...st, lean: -4, head: -4, headTurn: -6, fingR: OPEN, fingL: OPEN }, [0.98, 1.66], [-0.96, 1.62]);
    const shrug = put(T, { ...st, lean: 0, head: 9, fingR: OPEN, fingL: OPEN }, [1.04, 1.98], [-1.02, 1.98]);
    pose = poseKey(T, F, [[b.sit - 3, kn], [b.sit + 7, thumb, "back"], [b.sit + 24, { ...thumb, lean: 9 }], [b.word - 7, thumb], [b.word + 3, me, "back"], [b.likes, me], [b.finger + 4, kn], [b.finger + 13, { ...kn, lean: 12, head: 8 }], [b.him - 3, { ...kn, lean: 12, head: 8 }], [b.him + 5, shrug, "back"], [b.end + 3, shrug]]);
    tr = [[0, { mood: "smirk", gaze: [1.2, -0.8], brow: 0.5, talk: 0.4 }], [b.sit + 12, { mood: "neutral", gaze: [0.4, 0], brow: 0.7, talk: 0.5 }], [b.word - 2, { mood: "smirk", expr: "grin", gaze: [0, 0], brow: 0.9 }], [b.word + 9, { mood: "smirk", expr: "happy", gaze: [0, 0.2], brow: 0.6 }], [b.finger, { mood: "neutral", gaze: [1.3, -1], brow: 0.3 }], [b.finger + 14, { mood: "wide", gaze: [1.3, -1.1], brow: 0.8 }], [b.him + 1, { mood: "smirk", expr: "suspicious", gaze: [0.6, 0], brow: 0.9 }]];
    wind = 0.2;
  }
  const talking = faces(F, tr);
  return [{ id: "thor", el: <Actor who={T} F={F} x={x} y={y} face={face} rot={rot} pose={pose} {...talking} item={item} hold={hang(pose, ham)} glow={glow} wind={wind} sq={0.07 * bump(F, b.land + 2, 2, 7) + 0.05 * bump(F, b.top + 1, 2, 7) + 0.05 * bump(F, b.hop + 9, 2, 6)} /> }];
};

const bridge = (F: number): Part[] => [...sentry(F), ...thor(F)];
export const BRIDGE_TAKES: Record<string, (F: number) => Part[]> = { bridge };
