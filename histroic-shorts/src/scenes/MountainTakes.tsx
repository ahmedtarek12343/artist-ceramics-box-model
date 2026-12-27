import React from "react";
import { HeroWho, heroJoints } from "../characters/Hero";
import { armAt, Pt, shoulder, squat } from "../characters/motion";
import { Ribbon } from "../comic3d/InkShape";
import M from "../data/mountain.rock.json";
import T from "../data/mountain.timeline.json";
import { Actor, bump, faces, handAt, key, Part, poseKey, PP } from "./SpiderTakes";

// The card takes of the mountain Short. blender/mountain/mshots.py says where the rock is on every frame (M.zl, M.zr: its underside in card
// units) and when each beat falls (M.b, from the recording's words): a hand that is on the rock is put there on every frame.
const b = M.b;
const PALM = 0.115; // the middle of a flat hand is this far under the rock (measured on the drawn cards: the back of it just touches)
const FLAT = { c: 0.05, s: 0.35, t: 0.7 };
const FIST = { c: 1, s: 0, t: 0 };
const OPEN = { c: 0.1, s: 0.7, t: 0.8 };
const POINT = { c: 0.95, s: 0, p: 1, t: 0.1 };
const noise = (F: number, k: number) => Math.sin(F * 1.73 + k) * 0.6 + Math.sin(F * 2.9 + 2 * k) * 0.4;
const slow = (F: number, k: number) => Math.sin(F * 0.13 + k) * 0.6 + Math.sin(F * 0.21 + 2 * k) * 0.4;
const wrist = (who: HeroWho) => {
  const A = heroJoints(who, {}).armR;
  return Math.hypot(A.el[0] - A.sh[0], A.el[1] - A.sh[1]) + Math.hypot(A.ha[0] - A.el[0], A.ha[1] - A.el[1]);
};
/** The mouth of somebody who shouts while he works (nobody recorded it): open on some syllables, shut on others. */
const yell = (F: number, a: number, z: number) => (F < a || F > z ? 0 : 0.35 + 0.65 * Math.abs(Math.sin((F - a) * 0.52)) ** 0.7);

type Lift = { who: HeroWho; turn?: number; lean?: number; head?: number; headTurn?: number; spread?: number; palm?: number; least?: number; top?: number; feet?: Pt; hands?: "both" | "L" | "none" };
/** Under the rock: his hands flat on it, his knees as deep as it presses him (never his head through it), his arms nearly straight. */
const under = (o: Lift, Z: number): PP => {
  const J = heroJoints(o.who, {});
  const L = wrist(o.who);
  const palm = o.palm ?? PALM;
  const drop = Math.max(o.least ?? 0.02, J.armR.sh[1] + 0.93 * L + palm - Z, J.head(0, o.top ?? 0.62)[1] + 0.12 - Z);
  // (the deeper, the further apart his feet: braced, then a lunge, then down on the back knee; two knees never fold the same way)
  const t = Math.max(0, Math.min(1, (drop / J.h - 0.08) / 0.4));
  const wide = (x: number, to: number) => x + (to - x) * t * (2 - t);
  let pose: PP = { turn: o.turn ?? 20, lean: o.lean ?? 0, head: o.head ?? 0, headTurn: o.headTurn ?? -10, ...squat(drop / J.h, wide(o.feet?.[0] ?? 0.14, 0.46), wide(o.feet?.[1] ?? -0.16, -0.56)), fingR: FLAT, fingL: FLAT };
  for (const [k, sd] of [["armR", 1], ["armL", -1]] as const) {
    if (o.hands === "none" || (o.hands === "L" && k === "armR")) continue;
    const sh = shoulder(o.who, pose, k);
    const x = (o.spread ?? 0.34) * L * sd;
    const up = Math.min(Z - palm - sh[1], 1.08 * L); // (before it lands: as high as he can reach)
    const d = Math.hypot(x, up);
    const a = armAt(o.who, pose, k, [sh[0] + x, sh[1] + up], 0.22, sd * 0.9);
    const K = Math.max(1, d / (0.995 * L)); // (a hair longer than drawn when it is a stretch)
    const kk = `${k}K` as "armRK" | "armLK";
    pose = { ...pose, ...a, [kk]: a[kk]!.map((v) => v * K) as [number, number], [k === "armR" ? "handR" : "handL"]: sd * 97 };
  }
  return pose;
};
/** Part of the way from one pose to another (hands swing round their own shoulders). */
const part = (who: HeroWho, from: PP, to: PP, t: number): PP => (t <= 0 ? from : t >= 1 ? to : poseKey(who, t * 1000, [[0, from], [1000, to, "lin"]]));

const WHO: Record<string, Lift & { face: 1 | -1; k: number }> = {
  hulk: { who: "hulk2", face: 1, turn: 10, spread: 0.44, palm: 0.19, least: 0.22, feet: [0.26, -0.26], k: 1 },
  thor: { who: "thor2", face: 1, turn: 22, top: 0.66, k: 2 },
  super: { who: "super2", face: -1, turn: 22, k: 3 },
  cap: { who: "cap2", face: 1, turn: 18, spread: 0.3, k: 4 },
  spidey: { who: "spidey", face: -1, turn: 24, spread: 0.36, k: 5 },
};
type Track = Parameters<typeof faces>[1];
const STR: Track[number][1] = { mood: "angry", expr: "grit", brow: -0.5 };
/** What each face does through the hold, beat by beat (gaze: x toward the way he faces, y up). */
const LOOKS: Record<string, Track> = {
  hulk: [
    [0, { mood: "angry", expr: "shout", gaze: [0, 1.4], brow: -0.6 }], [b.post + 5, { ...STR, gaze: [0.4, 0.4] }], [b.slip + 4, { mood: "angry", expr: "pain", gaze: [-1.3, -0.8], brow: -0.3 }], [b.share + 3, { mood: "angry", expr: "shout", gaze: [0, 0.6], brow: -1, talk: 0.8 }],
    [b.share + 32, { mood: "angry", expr: "disgust", gaze: [-1.6, -0.5], brow: -1 }], [b.tons, { ...STR, gaze: [0.6, 0.2] }], [b.hangs, { mood: "wide", expr: "grit", gaze: [0.8, 1.3], brow: 0.4 }], [b.web[1], { ...STR, gaze: [1, 1] }], [b.snap, { mood: "angry", expr: "shout", gaze: [0, 0.9], brow: -1, talk: 1 }], [b.snap + 18, { mood: "angry", expr: "pain", gaze: [0, -0.4], brow: -0.8 }],
    [b.thor + 14, { mood: "angry", expr: "suspicious", gaze: [-1.5, 0], brow: -0.4 }], [b.reach + 6, { mood: "angry", expr: "shout", gaze: [-1.6, 0], brow: -1, talk: 1 }], [b.back + 8, { mood: "angry", expr: "disgust", gaze: [-1.6, 0], brow: -0.9 }], [b.go + 2, { mood: "wide", expr: "shout", gaze: [-1.6, -0.2], brow: 0.8 }], [b.step + 4, { mood: "angry", expr: "pain", gaze: [-0.6, 0.2], brow: -0.6 }], [b.hit + 2, { mood: "wide", expr: "ooh", gaze: [-0.4, 1.4], brow: 1 }],
  ],
  thor: [
    [0, { mood: "wide", expr: "shout", gaze: [0, 1.5], brow: 0.4 }], [b.post + 5, { ...STR, gaze: [0.8, 0.3] }], [b.slip + 4, { mood: "wide", expr: "pain", gaze: [1.4, -0.9], brow: 0.8 }], [b.ram + 12, { ...STR, gaze: [1.2, -0.6] }], [b.share + 3, { mood: "sad", expr: "pain", gaze: [0, 0.8], brow: 0.5 }], [b.share + 36, { mood: "angry", expr: "suspicious", gaze: [-0.8, -1], brow: -0.7 }],
    [b.tons, { ...STR, gaze: [0.8, 0.2] }], [b.snap, { mood: "angry", expr: "shout", gaze: [0, 1], brow: -0.8, talk: 1 }], [b.snap + 20, { mood: "sad", expr: "pain", gaze: [0, 0], brow: 0.3 }], [b.thor + 7, { mood: "smirk", gaze: [1.2, -1.6], brow: 0.8 }], [b.thor + 19, { mood: "smirk", expr: "grin", gaze: [1.3, -1.5], brow: 1 }], [b.reach + 2, { mood: "smirk", expr: "grin", gaze: [1.4, -1.6], brow: 0.8 }],
    [b.reach + 14, { mood: "wide", expr: "ooh", gaze: [0.4, 1.6], brow: 1 }], [b.back + 5, { mood: "sad", expr: "grit", gaze: [1.5, 0.1], brow: 0.7 }], [b.go - 5, { mood: "smirk", expr: "grin", gaze: [0.8, -1], brow: 0.6 }],
  ],
  super: [
    [0, { mood: "angry", expr: "grit", gaze: [0, 1.6], brow: -0.2 }], [b.post + 5, { ...STR, gaze: [0.6, 0.6] }], [b.slip + 4, { mood: "wide", gaze: [1.4, -0.6], brow: 0.9 }], [b.shoots + 6, { mood: "wide", expr: "ooh", gaze: [0.6, -0.8], brow: 1 }], [b.share + 3, { mood: "sad", expr: "pain", gaze: [0, 0.8], brow: 0.4 }], [b.share + 22, { mood: "angry", expr: "suspicious", gaze: [1.5, -0.5], brow: -0.4 }], [b.tons, { mood: "neutral", expr: "grit", gaze: [0.9, -0.2], brow: 0.3 }],
    [b.hangs, { mood: "wide", gaze: [1.2, 1], brow: 0.8 }], [b.snap, { mood: "wide", expr: "shout", gaze: [0, 1.4], brow: 0.6, talk: 0.8 }], [b.snap + 18, { ...STR, gaze: [0.4, 0] }], [b.reach + 8, { mood: "wide", expr: "shout", gaze: [1.6, 0], brow: 0.8, talk: 0.9 }], [b.back + 9, { mood: "angry", expr: "suspicious", gaze: [1.6, 0], brow: -0.8 }], [b.back + 21, { mood: "wide", expr: "ooh", gaze: [1.5, -1.4], brow: 0.8 }], [b.back + 33, { mood: "sad", expr: "grit", gaze: [0.6, 1.4], brow: 0.5 }], [b.go + 3, { mood: "wide", expr: "scared", gaze: [1.6, 0], brow: 1 }], [b.step + 5, { mood: "sad", expr: "pain", gaze: [1, 0.4], brow: 0.4 }], [b.hit + 3, { mood: "wide", expr: "ooh", gaze: [1, 1.5], brow: 1 }],
  ],
  cap: [[0, { mood: "wide", expr: "shout", gaze: [0, 1.6], brow: 0.6 }], [b.post + 5, { mood: "angry", expr: "grit", gaze: [0.6, 0.6], brow: -0.5 }], [b.slip - 11, { mood: "sad", expr: "pain", gaze: [0, 1.4], brow: 0.7 }], [b.slip + 3, { mood: "wide", expr: "shout", gaze: [0.4, 1], brow: 0.9 }], [b.slip + 17, { mood: "sad", expr: "scared", gaze: [0.8, 1.5], brow: 0.9, talk: 0.4 }]],
  spidey: [[0, { mood: "wide" }], [b.post + 5, { mood: "angry" }], [b.slip + 4, { mood: "wide" }], [b.share + 10, { mood: "sad" }], [b.tons + 10, { mood: "angry" }], [b.stretch + 6, { mood: "sad" }], [b.stretch + 28, { mood: "wide" }], [b.snap + 16, { mood: "sad" }], [b.reach + 8, { mood: "wide" }], [b.back + 8, { mood: "angry" }], [b.go + 4, { mood: "wide" }]],
};
/** Every time the rock gives way: a jolt through everybody under it. */
const JOLTS = [b.post, b.slip + 4, b.shoots + 4, b.share + 4, b.snap + 4, b.go + 6];
const jolt = (F: number) => Math.max(...JOLTS.map((f) => bump(F, f + 1, 2, 10)));

const hold = (F: number): Part[] =>
  Object.entries(WHO).map(([id, w]) => {
    const stone = (M.stone as Record<string, number>)[id] ?? 0;
    const left = id === "hulk" || id === "thor" || id === "cap";
    const Z = (left ? M.zl[F] : M.zr[F]) - stone;
    const J = jolt(F);
    // (nobody stands still under it: he shakes, he shifts his weight, his head comes up on every push)
    const push = 0.5 + 0.5 * Math.sin(F * 0.19 + w.k * 1.3);
    let o: Lift = { ...w, lean: 1.8 * slow(F, w.k) + 0.6 * noise(F, w.k) + 6 * J, head: 5 - 8 * push + 1.0 * noise(F, w.k + 3) + 9 * J, headTurn: -10 + 5 * slow(F, w.k + 5) };
    let pose = under(o, Z);
    let extra: React.ReactNode = null;
    if (id === "cap" && F >= b.slip - 14) {
      const fail = key(F, [[b.slip - 14, 0], [b.slip, 1, "in"]]);
      const on = under({ ...o, lean: 1.4 * noise(F, 4) + 7 * fail, head: 4 + 9 * fail }, Z);
      const kneel: PP = { turn: 30, headTurn: -8, lean: 20, head: 10, legR: [80, -2], legL: [14, -84], fingR: FLAT, fingL: FIST };
      const down = { ...handAt("cap2", handAt("cap2", kneel, "armR", [0.42, -0.42]), "armL", [-0.34, -0.56]), handR: 60, handL: -20 };
      const up = under({ ...o, lean: 7, head: 13 }, M.zl[b.slip] - stone);
      // his hands slide off, he drops on one knee, one hand on it, and looks up at the others
      pose = F < b.slip ? on : poseKey("cap2", F, [[b.slip, up], [b.slip + 9, { ...down, lean: 26, head: 18 }, "io"], [b.slip + 16, { ...down, lean: 17, head: 2 }, "back"], [b.slip + 26, { ...down, lean: 13, head: -9, headTurn: 8 }]]);
    }
    if (id === "thor" && F >= b.thor && F < b.step) {
      // one hand wants the hammer; the rock comes down; it goes back up. And then he lets go with both
      const look = key(F, [[b.thor + 6, 0], [b.thor + 16, 1], [b.back, 1], [b.back + 8, 0], [b.back + 17, 0], [b.back + 23, 1], [b.back + 32, 1], [b.back + 39, 0]]);
      o = { ...o, head: (o.head ?? 0) + 7 * look, headTurn: (o.headTurn ?? 0) + 22 * look };
      const both = under(o, Z);
      const low = { ...handAt("thor2", { ...both, lean: (o.lean ?? 0) + 9 }, "armR", [0.36, -0.74]), handR: 20, fingR: F < b.reach + 9 ? OPEN : { c: 0.7, s: 0.1, t: 0.4 } };
      pose = part("thor2", both, low, key(F, [[b.reach, 0], [b.reach + 11, 1], [b.back - 5, 1], [b.back + 3, 0, "snap"]]));
      if (F >= b.go) {
        const drop = { ...handAt("thor2", handAt("thor2", { turn: 32, headTurn: 6, lean: 17, head: -6, ...squat(0.42, 0.3, -0.3), fingR: FIST, fingL: FIST }, "armR", [0.3, -0.7]), "armL", [-0.44, -0.5]) };
        const run = { ...handAt("thor2", handAt("thor2", { turn: 34, headTurn: 0, lean: 30, head: -14, legR: [52, -8], legL: [-24, -52], fingR: FIST, fingL: FIST }, "armR", [0.34, -0.66]), "armL", [-0.5, -0.38]) };
        pose = poseKey("thor2", F, [[b.go, both], [b.go + 7, drop], [b.step, run]]);
      }
    }
    if (id === "spidey" && F >= b.hangs - 2 && F < b.snap + 8) {
      // he hangs on with one hand; the other comes down, aims at the crack, and shoots three times
      const both = under(o, Z);
      const ready = { ...handAt("spidey", both, "armR", [0.34, -0.42]), handR: 10, fingR: FIST };
      const aimed = { ...handAt("spidey", { ...both, headTurn: 14, head: -8 }, "armR", [0.5, 0.68 + 0.05 * bump(F, b.web[0], 2, 5) + 0.05 * bump(F, b.web[1], 2, 5)]), handR: 60, fingR: { c: 0.55, s: 0.7, t: 0.9 } };
      const t1 = key(F, [[b.hangs + 6, 0], [b.hangs + 17, 1]]);
      const t2 = key(F, [[b.web[0] - 13, 0], [b.web[0] - 4, 1, "back"]]);
      const t3 = key(F, [[b.stretch + 2, 0], [b.stretch + 14, 1]]);
      pose = part("spidey", F < b.web[0] - 13 ? part("spidey", both, ready, t1) : part("spidey", ready, aimed, Math.min(1, t2)), both, t3);
      const tip = heroJoints("spidey", pose).armR.tip;
      const s = b.web.findIndex((f) => F >= f - 3 && F < f + 5);
      if (s >= 0) {
        const to: Pt = [(0.66 - 0.16) / 0.61 + [0.05, -0.2, 0.25][s], Z + 0.02]; // (face -1: +x of the pose is toward the crack)
        const u = Math.min(1, (F - b.web[s] + 3) / 3);
        extra = <Ribbon pts={[[-tip[0], tip[1]], [-(tip[0] + (to[0] - tip[0]) * u), tip[1] + (to[1] - tip[1]) * u]]} width={0.026} color="#F2F5FF" z={0.07} seed="mweb" />;
      }
    }
    const f = faces(F, LOOKS[id]);
    return { id, el: <><Actor who={w.who} F={F} x={0} face={w.face} pose={pose} {...f} sq={0.045 * J} item={id === "super"} wind={key(F, [[0, 0.5], [b.post + 4, 0.7], [b.post + 26, 0.12], [b.snap, 0.12], [b.snap + 5, 0.7], [b.snap + 30, 0.12]])} />{extra}</> };
  });

// ------------------------------------------------------------------ outside: five men look up, and it comes
const outside = (F0: number): Part[] => {
  const again = F0 > b.end; // (the last picture: they watch him hold it up there; the first one goes on from it)
  const F = again ? 0 : F0;
  return Object.entries(WHO).map(([id, w]) => {
    const who = w.who;
    const k = w.k;
    const st = heroJoints(who, {}).h;
    const see: PP = { turn: 16 + 3 * k, headTurn: 0, lean: -4, head: -15, legR: [12, 3], legL: [-11, -3], fingR: OPEN, fingL: OPEN };
    const a: [Pt, Pt] = [[[0.32, -0.62], [-0.46, -0.52]], [[0.5, -0.2], [-0.3, -0.68]], [[0.34, -0.66], [-0.36, -0.62]], [[0.42, 0.34], [-0.4, -0.55]], [[0.55, -0.35], [-0.55, -0.35]]][k - 1] as [Pt, Pt];
    const p0 = handAt(who, handAt(who, see, "armR", a[0]), "armL", a[1]);
    const flinch = handAt(who, handAt(who, { ...see, lean: 5, head: -8, ...squat(0.2, 0.2, -0.22) }, "armR", [0.5, 0.3]), "armL", [-0.5, 0.25]);
    const up = under({ ...w, lean: 0.8 * noise(F, k), head: -10 }, 3.35);
    const d = 2 * ((k * 2) % 5); // (not all at once)
    const crush = under({ ...w, lean: 5, head: 6 }, 3.05);
    const pose = again
      ? poseKey(who, F0, [[b.sky, { ...p0, head: -11 }], [b.last, { ...p0, lean: -6 + slow(F0, k), head: -16 }]])
      : poseKey(who, F, [[0, p0], [7 + d, { ...p0, lean: -7, head: -18 }], [16 + d, flinch], [27 + d, up, "back"], [b.land - 1, up], [b.land + 3, crush, "out"]]);
    const fc = again
      ? { mood: "wide" as const, expr: (id === "hulk" ? "grit" : "ooh") as "grit" | "ooh", gaze: [0, 1.7] as [number, number], brow: 0.9 }
      : faces(F, [[0, { mood: "wide", expr: id === "hulk" ? "grit" : "ooh", gaze: [0, 1.7], brow: 1 }], [15 + d, { mood: "wide", expr: id === "hulk" ? "shout" : "scared", gaze: [0, 1.6], brow: 0.8 }], [27 + d, { mood: "angry", expr: id === "cap" ? "scared" : "grit", gaze: [0, 1.5], brow: -0.4 }]]);
    return { id, el: <Actor who={who} F={F0} x={0} face={w.face} pose={pose} {...fc} item={id === "super"} wind={key(F0, [[0, 0.35], [b.land - 10, 1], [b.last, 0.5]])} sq={again ? 0 : 0.06 * bump(F, b.land + 2, 3, 8) * (st > 0 ? 1 : 0)} /> };
  });
};

// ------------------------------------------------------------------ Captain America and his shield; then with nothing to do
const captain = (F: number): Part[] => {
  const who: HeroWho = "cap2";
  const free = F >= b.wedge + 3; // (the shield is a real one in the set from here on)
  const kneel: PP = { turn: 6, headTurn: -16, lean: -6, head: 4, legR: [58, -40], legL: [-34, -50], fingL: FIST, fingR: FIST };
  const k0 = handAt(who, handAt(who, kneel, "armL", [-0.3, -0.62]), "armR", [0.4, -0.5]);
  const wind = handAt(who, handAt(who, { turn: 10, headTurn: -18, lean: 9, head: 2, ...squat(0.34, 0.26, -0.3), fingL: FIST, fingR: FIST }, "armL", [-0.12, -0.7]), "armR", [0.5, -0.3]);
  const ram = handAt(who, handAt(who, { turn: -10, headTurn: -14, lean: -13, head: -4, legR: [26, 8], legL: [-30, -4], fingL: FIST, fingR: FIST }, "armL", [-0.68, 0.2]), "armR", [0.52, -0.24]);
  const stand: PP = { turn: 8, headTurn: -14, lean: -3, head: -2, legR: [12, 2], legL: [-12, -2], fingL: OPEN, fingR: OPEN };
  // two hands dusted off each other, out in front of his belt
  const clap = Math.abs(Math.sin((F - b.wedge - 12) * 0.5));
  const dust = handAt(who, handAt(who, stand, "armR", [0.24 + 0.08 * clap, -0.42]), "armL", [-0.24 - 0.08 * clap, -0.36]);
  const hips = handAt(who, handAt(who, { ...stand, lean: -5, head: -6, fingL: FIST, fingR: FIST }, "armR", [0.42, -0.52]), "armL", [-0.42, -0.52]);
  const what = handAt(who, handAt(who, { ...stand, lean: 7, head: 8, headTurn: -22 }, "armR", [0.4, -0.36]), "armL", [-0.5, 0.05]);
  const duck = handAt(who, handAt(who, { turn: 24, headTurn: 0, lean: 17, head: 17, ...squat(0.42, 0.24, -0.28), fingL: OPEN, fingR: OPEN }, "armR", [0.34, 0.34]), "armL", [-0.4, 0.42]);
  const peek = handAt(who, handAt(who, { turn: 26, headTurn: 16, lean: 11, head: 2, ...squat(0.3, 0.24, -0.26), fingL: OPEN, fingR: OPEN }, "armR", [0.5, -0.1]), "armL", [-0.46, 0.1]);
  const shrug = handAt(who, handAt(who, { turn: 14, headTurn: 14, lean: 2, head: 7, legR: [13, 2], legL: [-13, -2], fingL: OPEN, fingR: OPEN }, "armR", [0.62, -0.2]), "armL", [-0.62, -0.2]);
  const help = handAt(who, handAt(who, { turn: 20, headTurn: 18, lean: 6, head: 0, legR: [18, 6], legL: [-15, -8], fingL: OPEN, fingR: OPEN }, "armR", [0.62, 0.3]), "armL", [-0.44, -0.4]);
  const thumb = handAt(who, handAt(who, { ...shrug, head: 3, lean: -2 }, "armR", [0.46, -0.06]), "armL", [-0.36, -0.62]);
  const pose = poseKey(who, F, [
    [b.ram, k0], [b.ram + 7, { ...k0, head: -4, lean: -2 }], [b.ram + 19, wind], [b.ram + 25, { ...wind, lean: 12 }], [b.wedge - 1, ram, "in"], [b.wedge + 3, ram],
    [b.wedge + 12, dust], [b.wedge + 28, dust], [b.wedge + 37, hips, "back"], [b.shoots - 9, hips], [b.shoots - 2, what], [b.shoots + 1, what],
    [b.shoots + 6, duck, "snap"], [b.shoots + 26, { ...duck, head: 12 }], [b.shoots + 36, peek], [b.share, peek], [b.share + 11, help, "back"], [b.share + 30, { ...help, lean: 9 }], [b.share + 48, help], [b.share + 57, shrug, "back"], [b.tons - 6, thumb],
  ]);
  const face = faces(F, [
    [0, { mood: "angry", expr: "grit", gaze: [-1.4, 0.6], brow: -0.6 }], [b.ram + 24, { mood: "angry", expr: "shout", gaze: [-1.5, 1], brow: -1, talk: 1 }], [b.wedge + 7, { mood: "smirk", expr: "grin", gaze: [-1.2, 0.4], brow: 0.5 }], [b.wedge + 34, { mood: "smirk", expr: "happy", gaze: [0, 0.2], brow: 0.8 }],
    [b.shoots - 7, { mood: "wide", gaze: [-1.6, 0.4], brow: 0.9 }], [b.shoots + 2, { mood: "wide", expr: "scared", gaze: [0.8, 0.8], brow: 1 }], [b.shoots + 16, { mood: "sad", expr: "pain", gaze: [0, -0.8], brow: 0.8 }], [b.shoots + 34, { mood: "wide", expr: "ooh", gaze: [1.2, -1.2], brow: 0.9 }],
    [b.share + 8, { mood: "sad", expr: "scared", gaze: [1.4, 0.4], brow: 0.9, talk: 0.6 }], [b.share + 52, { mood: "sad", expr: "grit", gaze: [0, 0], brow: 0.9 }], [b.tons - 9, { mood: "smirk", expr: "grin", gaze: [0.3, 0], brow: 0.8 }],
  ]);
  return [{ id: "cap", el: <Actor who={who} F={F} x={0} pose={pose} {...face} item={!free} hold={0} sq={0.05 * bump(F, b.shoots + 6, 3, 8) - 0.03 * bump(F, b.wedge, 3, 6)} /> }];
};

// ------------------------------------------------------------------ Spider-Man under the machine, long ago
const press = (F: number): Part[] => {
  const Z = M.zp[F];
  const a = b.press;
  const go = b.pressend - 24; // he comes up with it
  const u = key(F, [[go, 0], [go + 12, 1]]);
  const w = WHO.spidey;
  const pose = under({ ...w, face: 1, turn: 24, lean: 15 - 11 * u + 1.2 * noise(F, 5), head: 14 - 20 * u + 3 * bump(F, a + 14, 5, 9) + noise(F, 2), headTurn: -6, spread: 0.42, feet: [0.26, -0.3] } as Lift, Z);
  return [{ id: "spidey", el: <Actor who="spidey" F={F} x={0} pose={pose} {...faces(F, [[a, { mood: "sad" }], [a + 17, { mood: "wide" }], [go - 6, { mood: "angry" }]])} sq={0.05 * bump(F, go - 1, 6, 6)} /> }];
};

// ------------------------------------------------------------------ Thor: he winds up and swings the hammer into the rock
const thor = (F: number): Part[] => {
  const who: HeroWho = "thor2";
  const h = b.hit;
  const L = wrist(who);
  const low: PP = { turn: 34, headTurn: -4, lean: 14, head: -8, ...squat(0.3, 0.26, -0.32), fingL: FIST };
  const come = handAt(who, handAt(who, { ...low, lean: 20 }, "armR", [0.2, -0.76]), "armL", [-0.44, -0.3]);
  const wind = handAt(who, handAt(who, low, "armR", [-0.24, -0.72]), "armL", [-0.46, 0.12]);
  const tall: PP = { turn: 22, headTurn: 0, lean: 3, head: -9, legR: [24, 8], legL: [-24, -10], fingL: FIST };
  const strike = handAt(who, handAt(who, tall, "armR", [(0.62 * L) / 1.09, (0.56 * L) / 1.09]), "armL", [-0.56, -0.4]);
  const back = handAt(who, handAt(who, { ...tall, lean: -11, head: -13, ...squat(0.14, 0.28, -0.32) }, "armR", [0.66, 0.06]), "armL", [-0.6, -0.1]);
  const awe = handAt(who, handAt(who, { ...tall, lean: -6, head: -15 }, "armR", [0.44, -0.52]), "armL", [-0.44, -0.5]);
  const pose = poseKey(who, F, [[b.step, come], [h - 13, come], [h - 7, wind, "back"], [h - 5, { ...wind, lean: 16 }], [h, strike, "in"], [h + 4, strike], [h + 11, back, "back"], [h + 22, awe]]);
  const A = heroJoints(who, pose).armR;
  const fore = (Math.atan2(A.tip[1] - A.ha[1], A.tip[0] - A.ha[0]) * 180) / Math.PI;
  const ham = key(F, [[b.step, -66], [h - 13, -70], [h - 7, -170], [h - 5, -178], [h - 2, -60, "in"], [h, 52, "lin"], [h + 4, 52], [h + 11, 74, "back"], [h + 22, -40]]);
  const face = faces(F, [[0, { mood: "smirk", expr: "grin", gaze: [0.8, -0.4], brow: 0.3 }], [h - 11, { mood: "angry", expr: "grit", gaze: [1.2, 1], brow: -0.8 }], [h - 4, { mood: "angry", expr: "shout", gaze: [1.4, 1.2], brow: -1, talk: 1 }], [h + 10, { mood: "wide", expr: "ooh", gaze: [1.1, 1.6], brow: 1 }]]);
  return [{ id: "thor", el: <Actor who={who} F={F} x={0} pose={pose} {...face} hold={ham - fore} sq={-0.03 * bump(F, h, 4, 8)} wind={key(F, [[b.step, 0.6], [h - 7, 0.3], [h, 1], [h + 18, 0.5]])} /> }];
};

// ------------------------------------------------------------------ a half each
const half = (F: number): Part[] => {
  const gr = key(F, [[b.grow, 0], [b.grow + 8, 1, "out"]]);
  const load = key(F, [[b.grow - 9, 0], [b.grow, 1]]) - gr;
  const jl = bump(F, b.l1 + 1, 2, 12);
  const jr = bump(F, b.r1 + 1, 2, 12) + 0.9 * bump(F, b.think + 19, 2, 10); // (it lands on him; and near the end it slips)
  const calm = F >= b.think ? 1 : 0; // (at the end he hardly shakes)
  const push = 0.5 + 0.5 * Math.sin(F * 0.17);
  const K = 1 + 0.12 * (F < b.grow ? 0 : gr); // the angrier, the bigger
  const hulk = under({ ...WHO.hulk, lean: 7 * load + (1.5 - calm) * slow(F, 1) + (0.6 - 0.5 * calm) * noise(F, 1) + 6 * jl, head: 11 * load - 9 * gr * (1 - calm) - 6 * push * (1 - calm) + 8 * jl - 14 * bump(F, b.poke + 2, 2, 9), headTurn: F >= b.think ? 14 : F >= b.poke + 6 && F < b.war ? 12 : -8, spread: 0.55, least: 0.12 }, M.zl[F] / K);
  const weak = key(F, [[b.dark, 0], [b.out + 10, 0.6], [b.think, 0.7], [b.drop, 1]]);
  const o: Lift = { ...WHO.super, lean: 1.4 * slow(F, 3) + (0.5 + 1.3 * weak) * noise(F, 3) + 5 * jr + 6 * weak, head: 3 + 9 * weak - 7 * push * (1 - weak) + 8 * jr, headTurn: F >= b.think ? 8 : -6 };
  let sup = under(o, F <= b.drop ? M.zr[F] : M.zr[b.drop]);
  let rot = 0;
  if (F > b.drop) {
    const who: HeroWho = "super2";
    // his arms give; he throws himself out from under it; and he sits there
    const buckle = handAt(who, handAt(who, { turn: 28, headTurn: 0, lean: 22, head: 14, ...squat(0.56, 0.46, -0.56), fingR: OPEN, fingL: OPEN }, "armR", [0.42, 0.34]), "armL", [-0.4, 0.4]);
    const leap = handAt(who, handAt(who, { turn: 34, headTurn: -6, lean: 40, head: -14, legR: [38, -30], legL: [-34, -62], fingR: OPEN, fingL: OPEN }, "armR", [0.62, 0.3]), "armL", [0.1, 0.62]);
    const sit = { ...handAt(who, handAt(who, { turn: 30, headTurn: -6, lean: 12, head: 12, legR: [80, -4], legL: [16, -84], fingR: FLAT, fingL: FIST }, "armR", [0.42, -0.4]), "armL", [-0.36, -0.52]), handR: 60 };
    const wry = handAt(who, handAt(who, { turn: 20, headTurn: 12, lean: -2, head: -5, legR: [12, 3], legL: [-12, -3], fingR: OPEN, fingL: FIST }, "armR", [0.3, -0.24]), "armL", [-0.36, -0.62]);
    // (a hand brushes the dust off the other arm, out in front of his belt)
    const br = 0.07 * Math.sin((F - b.end) * 0.55);
    const brush = handAt(who, handAt(who, { ...wry, head: 5, lean: 2 }, "armR", [0.12 + br, -0.46]), "armL", [-0.3, -0.5]);
    sup = poseKey(who, F, [[b.drop, sup], [b.drop + 5, buckle, "in"], [b.drop + 10, leap, "out"], [b.drop + 17, { ...sit, lean: 24, head: 20 }, "out"], [b.drop + 26, sit], [b.end - 6, { ...sit, lean: 8, head: -2, headTurn: 10 }], [b.end + 8, brush], [b.end + 20, brush], [b.sky - 4, wry, "back"]]);
    rot = -5 * bump(F, b.drop + 10, 5, 7);
  }
  return [
    { id: "hulk", el: <group scale={[K, K, 1]}><Actor who="hulk2" F={F} x={0} pose={hulk} sq={0.05 * load + 0.04 * jl} {...faces(F, [
      [0, { mood: "wide", expr: "grit", gaze: [0, 1.5], brow: 0.5 }], [b.l1 + 2, { mood: "angry", expr: "shout", gaze: [0, 0.8], brow: -1, talk: 1 }], [b.l1 + 19, { mood: "angry", expr: "grin", gaze: [0, 0.2], brow: -0.4 }], [b.dark, { ...STR, gaze: [1, 0.2] }], [b.poke + 4, { mood: "wide", gaze: [0.8, -0.4], brow: 0.6 }], [b.poke + 10, { mood: "angry", expr: "grit", gaze: [1.3, -0.6], brow: -1 }],
      [b.grow, { mood: "angry", expr: "shout", gaze: [0.6, 0.4], brow: -1, talk: 1 }], [b.grow + 27, { mood: "angry", expr: "grit", gaze: [0.8, -0.8], brow: -1 }], [b.think, { mood: "angry", expr: "suspicious", gaze: [1.5, 0], brow: -0.2 }], [b.think + 21, { mood: "smirk", expr: "grin", gaze: [1.5, -0.3], brow: 0.4 }], [b.drop + 3, { mood: "wide", gaze: [1.6, -0.6], brow: 0.8 }], [b.floor + 14, { mood: "smirk", expr: "grin", gaze: [1.4, -0.8], brow: 0.3 }],
    ])} /></group> },
    { id: "super", el: <Actor who="super2" F={F} x={0} face={-1} rot={rot} pose={sup} wind={key(F, [[b.r1 - 8, 0.4], [b.r1, 1], [b.r1 + 16, 0.12], [b.drop, 0.1], [b.drop + 9, 1], [b.drop + 26, 0.15]])} sq={0.05 * jr + 0.06 * bump(F, b.drop + 17, 3, 8)} {...faces(F, [
      [0, { mood: "wide", expr: "grit", gaze: [0, 1.6], brow: 0.5 }], [b.r1 + 2, { mood: "angry", expr: "shout", gaze: [0, 1], brow: -0.8, talk: 1 }], [b.r1 + 18, { ...STR, gaze: [0, 0.4] }], [b.dark + 8, { mood: "sad", expr: "pain", gaze: [0, 1.5], brow: 0.5 }], [b.sun + 8, { mood: "wide", gaze: [-1.2, 1.2], brow: 0.8 }], [b.out + 2, { mood: "sad", expr: "scared", gaze: [0.8, 0.8], brow: 0.9 }], [b.out + 15, { mood: "sad", expr: "pain", gaze: [0, 0.4], brow: 0.5 }],
      [b.think + 10, { mood: "sad", expr: "grit", gaze: [1.4, 0], brow: 0.6 }], [b.think + 18, { mood: "wide", expr: "shout", gaze: [0, 1.6], brow: 1, talk: 1 }], [b.think + 27, { mood: "sad", expr: "pain", gaze: [0, 1.4], brow: 0.8 }], [b.drop, { mood: "wide", expr: "scared", gaze: [0, 1.6], brow: 1 }], [b.drop + 19, { mood: "sad", expr: "pain", gaze: [0, -1], brow: 0.5 }], [b.end - 12, { mood: "sad", gaze: [1.2, 0.9], brow: 0.6 }], [b.end + 6, { mood: "neutral", gaze: [0, -1], brow: 0 }], [b.sky - 11, { mood: "smirk", expr: "grin", gaze: [0, 0.6], brow: 0.5 }],
    ])} /> },
  ];
};

/** Spider-Man flicks a pebble at the Hulk's head, is pleased with it, and then is not. */
const poke = (F: number): Part[] => {
  const who: HeroWho = "spidey";
  const p = b.poke;
  const st: PP = { turn: 26, headTurn: 6, lean: 0, head: -8, legR: [14, 3], legL: [-12, -4], fingR: FIST, fingL: { c: 0.5, s: 0.2, t: 0.4 } };
  const aim = handAt(who, handAt(who, { ...st, lean: -8 }, "armR", [0.2, 0.42]), "armL", [-0.44, -0.4]);
  const throw_ = handAt(who, handAt(who, { ...st, lean: 9, head: -4, legR: [22, 6], fingR: OPEN }, "armR", [0.72, 0.3]), "armL", [-0.5, -0.5]);
  const proud = handAt(who, handAt(who, { ...st, lean: -4, head: 3 }, "armR", [0.42, -0.5]), "armL", [-0.42, -0.5]);
  const sorry = handAt(who, handAt(who, { ...st, turn: 10, lean: -13, head: -10, ...squat(0.14, 0.26, -0.3), fingR: OPEN, fingL: OPEN }, "armR", [0.52, 0.22]), "armL", [-0.5, 0.2]);
  const pose = poseKey(who, F, [[p - 14, aim], [p - 6, { ...aim, lean: -11 }], [p - 2, throw_, "in"], [p + 4, throw_], [p + 11, proud, "back"], [b.grow - 1, proud], [b.grow + 6, sorry, "snap"], [b.grow + 23, { ...sorry, lean: -16 }]]);
  const t = (F - p + 4) / 5; // the pebble, out of his hand on to the Hulk's forehead, and off it
  const from: Pt = [-0.95, 2.15];
  const to: Pt = [-1.32, 2.42];
  const pb: Pt = t < 1 ? [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + 0.14 * Math.sin(Math.PI * t)] : [to[0] + 0.07 * (t - 1) * 5 * 0.6, to[1] + 0.2 * (t - 1) * 2 - 0.16 * (t - 1) ** 2 * 3];
  return [{ id: "spidey", el: <><Actor who={who} F={F} x={0} face={-1} pose={pose} sq={0.04 * bump(F, b.grow + 6, 3, 8)} {...faces(F, [[p - 14, { mood: "angry" }], [p + 3, { mood: "wide" }], [p + 9, { mood: "neutral" }], [b.grow + 2, { mood: "wide" }]])} />{t > 0 && pb[1] > 0.1 ? <Ribbon pts={[[pb[0] - 0.045, pb[1]], [pb[0], pb[1] + 0.025], [pb[0] + 0.045, pb[1]]]} width={0.09} color="#8A7A6C" z={0.08} seed="peb" /> : null}</> }];
};

/** Thor and Captain America see the first one go. */
const watch = (F: number): Part[] => {
  const d = b.drop;
  const t: PP = { turn: 26, headTurn: 14, lean: 2, head: -3, legR: [13, 3], legL: [-12, -3], fingR: FIST, fingL: FIST };
  const th = poseKey("thor2", F, [[d - 9, handAt("thor2", handAt("thor2", t, "armR", [0.3, -0.7]), "armL", [-0.36, -0.66])], [d + 2, handAt("thor2", handAt("thor2", { ...t, lean: 9 }, "armR", [0.4, -0.6]), "armL", [-0.5, -0.2])], [d + 14, handAt("thor2", handAt("thor2", { ...t, lean: -10, head: -8, fingL: OPEN }, "armR", [0.3, -0.7]), "armL", [-0.5, 0.24]), "snap"], [d + 34, handAt("thor2", handAt("thor2", { ...t, lean: 0, head: 5 }, "armR", [0.3, -0.7]), "armL", [-0.4, -0.6])]]);
  const cp = poseKey("cap2", F, [[d - 9, handAt("cap2", handAt("cap2", t, "armR", [0.4, -0.5]), "armL", [-0.4, -0.52])], [d + 4, handAt("cap2", handAt("cap2", { ...t, lean: 10, fingR: OPEN }, "armR", [0.66, 0.1]), "armL", [-0.44, -0.46])], [d + 14, handAt("cap2", handAt("cap2", { ...t, lean: -13, head: -6, fingR: OPEN, fingL: OPEN }, "armR", [0.44, 0.4]), "armL", [-0.5, 0.3]), "snap"], [d + 36, handAt("cap2", handAt("cap2", { ...t, lean: 3, head: 6 }, "armR", [0.4, -0.5]), "armL", [-0.4, -0.52])]]);
  const f = faces(F, [[0, { mood: "wide", gaze: [1.4, 0.2], brow: 0.5 }], [d + 1, { mood: "wide", expr: "shout", gaze: [1.4, 0.2], brow: 0.9 }], [d + 13, { mood: "wide", expr: "scared", gaze: [1.3, -0.4], brow: 1 }], [d + 32, { mood: "sad", expr: "ooh", gaze: [1.2, -0.6], brow: 0.7 }]]);
  return [
    { id: "thor", el: <Actor who="thor2" F={F} x={0} pose={th} {...f} wind={0.5 * bump(F, d + 16, 3, 20)} /> },
    { id: "cap", el: <Actor who="cap2" F={F} x={0} face={-1} pose={cp} {...f} item={false} /> },
  ];
};

// ------------------------------------------------------------------ Superman in the sun, a mountain on one hand
const sky = (F: number): Part[] => {
  const who: HeroWho = "super2";
  const s = slow(F, 2);
  const fly: PP = { turn: 26, headTurn: -8, lean: 5 + 2 * s, head: 1 + 2 * s, legR: [8 + 3 * s, -10], legL: [-10, -34 - 4 * s], footR: 40, footL: 50, fingR: FLAT, fingL: FIST };
  const sh = shoulder(who, fly, "armR");
  const up: PP = { ...armAt(who, fly, "armR", [sh[0] + 0.1, 1.9 / 0.61 - PALM], 0.2, 0.9), handR: 97 };
  const hip = handAt(who, { ...fly, ...up }, "armL", [-0.4, -0.52]);
  const wave = handAt(who, { ...fly, ...up, fingL: { c: 0.9, s: 0.1, t: 1 } }, "armL", [-0.52, 0.06]);
  const pose = F < b.dark ? poseKey(who, F, [[b.day, hip], [b.day + 9, hip], [b.day + 18, wave, "back"]]) : hip;
  return [{ id: "super", el: <Actor who={who} F={F} x={0} pose={pose} wind={0.8} {...faces(F, [[0, { mood: "smirk", expr: "happy", gaze: [0, 0.2], brow: 0.4 }], [b.day + 13, { mood: "smirk", expr: "grin", gaze: [0.2, 0.1], brow: 0.9 }], [b.end, { mood: "smirk", expr: "grin", gaze: [0, -1], brow: 0.4 }]])} /> }];
};

// ------------------------------------------------------------------ Secret Wars: the Hulk under all of it, and Mister Fantastic
const wars = (F: number): Part[] => {
  const Z = M.zl[F];
  const h = b.heave;
  const go = key(F, [[h - 8, 0], [h, 1]]) - key(F, [[h, 0], [h + 7, 1, "out"]]);
  const up = key(F, [[h, 0], [h + 8, 1]]);
  const j = bump(F, b.sink + 5, 2, 12);
  const push = 0.5 + 0.5 * Math.sin(F * 0.15);
  const hulk = under({ ...WHO.hulk, lean: 1.2 * slow(F, 1) + 0.8 * noise(F, 1) + 8 * go + 6 * j, head: 6 - 8 * push + noise(F, 2) + 10 * go - 9 * up + 9 * j, headTurn: F >= b.ins - 6 ? -18 : -4, spread: 0.6, least: 0.1 }, Z);
  // he stretches: the arm runs out along the cave to the Hulk's face, and the finger wags
  const R: HeroWho = "reed2";
  const st: PP = { turn: 26, headTurn: 6, lean: 4 + slow(F, 7), head: -4 + 2 * slow(F, 3), ...squat(0.2, 0.2, -0.24), fingL: FIST, fingR: POINT };
  const reach = key(F, [[b.reed + 3, 0], [b.reed + 15, 1, "back"], [h - 2, 1], [h + 8, 0, "out"]]);
  const wag = 0.1 * Math.sin((F - b.reed) * 0.62) * reach;
  const home = handAt(R, handAt(R, st, "armR", F < b.reed - 12 ? [0.3, -0.62] : [0.4, -0.18]), "armL", [-0.42, -0.5]);
  const sh = shoulder(R, st, "armR");
  const A = heroJoints(R, home).armR;
  const L = wrist(R);
  // (where his hand is, from where it is at home to just short of the Hulk's nose)
  const to: Pt = [A.ha[0] + (1.42 - A.ha[0]) * reach, A.ha[1] + (2.52 - A.ha[1]) * reach + wag];
  const v: Pt = [to[0] - sh[0], to[1] - sh[1]];
  const d = Math.hypot(v[0], v[1]);
  const deg = (Math.atan2(v[0], -v[1]) * 180) / Math.PI;
  const long: PP = reach > 0.02 ? { ...home, armR: [deg - 5 * reach, deg + 5 * reach], armRK: [(d / L) * 1.0, (d / L) * 1.0], handR: deg - 6 + 70 * wag, armRFront: true } : home;
  const talk = yell(F, b.reed + 8, h - 6);
  const low: PP = { turn: 24, headTurn: -6, lean: 9, head: -13, ...squat(0.3, 0.24, -0.26), fingR: OPEN, fingL: OPEN };
  return [
    { id: "hulk", el: <Actor who="hulk2" F={F} x={0} pose={hulk} sq={0.05 * go + 0.05 * j} {...faces(F, [
      [0, { mood: "angry", expr: "grit", gaze: [0, 0.8], brow: -0.7 }], [b.war + 38, { mood: "angry", expr: "pain", gaze: [0, 1.3], brow: -0.5 }], [b.sink + 2, { mood: "wide", expr: "pain", gaze: [0, -0.8], brow: 0.5 }], [b.sink + 20, { ...STR, gaze: [0, 0.5] }], [b.reed + 17, { mood: "wide", gaze: [-1.5, 0], brow: 0.5 }], [b.ins + 2, { mood: "angry", expr: "disgust", gaze: [-1.6, 0], brow: -1 }], [b.ins + 14, { mood: "angry", expr: "grit", gaze: [-1.5, 0.1], brow: -1 }],
      [h - 1, { mood: "angry", expr: "shout", gaze: [-0.6, 0.4], brow: -1, talk: 1 }],
    ])} /> },
    { id: "reed", el: <Actor who={R} F={F} x={0} pose={long} {...faces(F, [[0, { mood: "neutral", gaze: [1, 0.6], brow: 0.2 }], [b.reed, { mood: "smirk", expr: "suspicious", gaze: [1.4, 0.4], brow: 0.5, talk }], [b.reed + 24, { mood: "angry", gaze: [1.5, 0.4], brow: -0.3, talk }], [b.ins + 6, { mood: "smirk", gaze: [1.4, 0.3], brow: 0.8, talk }], [h + 8, { mood: "smirk", expr: "grin", gaze: [0.2, 0], brow: 0.6 }]])} /> },
    { id: "cap", el: <Actor who="cap2" F={F} x={0} face={-1} item={false} pose={poseKey("cap2", F, [[b.war, handAt("cap2", handAt("cap2", low, "armR", [0.5, 0.2]), "armL", [-0.44, -0.3])], [b.war + 34, handAt("cap2", handAt("cap2", { ...low, head: -6 }, "armR", [0.56, 0.06]), "armL", [-0.4, -0.4])]])} {...faces(F, [[0, { mood: "wide", expr: "ooh", gaze: [1, 1.2], brow: 0.9 }], [b.war + 16, { mood: "sad", expr: "scared", gaze: [1.2, 0.6], brow: 0.8 }]])} /> },
    { id: "spidey", el: <Actor who="spidey" F={F} x={0} pose={poseKey("spidey", F, [[b.war, handAt("spidey", handAt("spidey", low, "armR", [0.4, -0.44]), "armL", [-0.5, 0.2])], [b.war + 30, handAt("spidey", handAt("spidey", { ...low, lean: 14 }, "armR", [0.44, -0.3]), "armL", [-0.52, 0.1])]])} mood="wide" /> },
  ];
};

export const MOUNTAIN_TAKES: Record<string, (F: number) => Part[]> = { mout: outside, mhold: hold, mcap: captain, mpress: press, mthor: thor, mhalf: half, mpoke: poke, mwatch: watch, msky: sky, mwar: wars };
if (T.cues.out !== b.last) throw new Error("mountain.rock.json is not from this recording: run blender/mountain/mshots.py");
