import React from "react";
import { brush } from "../characters/faceHero";
import { HeroWho, heroJoints } from "../characters/Hero";
import { Pt } from "../characters/motion";
import R from "../data/spidervsdoom.rock.json";
import { FIST, HOLD, noise, OPEN } from "./BridgeTakes";
import { Card, H, hip, joint, m_, Mark, OPENW, place, Poly, poseOf, show, SKY } from "./DoomTakes";
import { Part, poseKey, PP } from "./SpiderTakes";

// The card takes of "Which Spider-Man Could Beat Doctor Doom?". blender/doomspidey/vshots.py says when each beat falls (R.b), where the cuts are (R.cuts) and where the cards stand; who does
// what is here. Everything a take is made of is the last film's (DoomTakes.tsx).
const S: HeroWho = "spidey2";
const D: HeroWho = "doom2";
const BL: HeroWho = "black2";
const CO: HeroWho = "cosmic2";
const CUTS = R.cuts as unknown as Record<string, [number, number]>;
/** The card of the shot the frame is in (the last one that has begun). */
const pick = (F: number, list: [string, (F: number) => Card][]): React.ReactNode => show(F, (list.find(([n]) => F < CUTS[n][1]) ?? list[list.length - 1])[1](F));
/** A card moved so that this place of it lies on that place of the take: a fist on the thing it hits, whatever the body does. */
const pin = (c: Card, q: Pt, to: Pt): Card => ({ ...c, x: (c.x ?? 0) + to[0] - q[0], y: (c.y ?? 0) + to[1] - q[1] });

// ================================================================== the hook: his fist on Doom's force field
/** In from the upper left on a web, all of him behind one fist. */
const spideyH1 = (F: number): Card => {
  const j = noise(F * 1.9, 3);
  const f: PP = { turn: 26, headTurn: 4, lean: 6, head: -20 + 1.5 * j, hipY: hip(S, 0.8), fingR: FIST, fingL: FIST, legR: [74, -24], legL: [-14, -72] };
  const pose = poseKey(S, F, [
    [-6, H(S, f, [0.74 + 0.01 * j, 0.2], [-0.62, 0.42])],
    [24, H(S, { ...f, lean: 9 }, [0.7 + 0.01 * j, 0.18], [-0.62, 0.4])],
  ]);
  const c: Card = { w: S, rot: -46, pose, tr: [[0, { mood: "angry", brow: -1 }]], live: 0, wind: 0.8, k: 2 };
  return pin(c, joint(c, F, "armR", 0.95), [m_(R.hit[0], 0)[0], m_(0, R.hit[1])[1] + SKY]);
};
/** He does not even bend his knees: one open hand, and the field does the rest. */
const doomH1 = (F: number): Card => {
  const j = 0.008 * noise(F * 1.6, 2);
  const f: PP = { turn: 26, headTurn: 4, lean: -5, head: -9, legR: [18, 4], legL: [-14, -8], fingR: OPENW, fingL: FIST, handR: 150 };
  const pose = poseKey(D, F, [[-6, H(D, f, [0.5 + j, 0.42 + j], [-0.4, -0.5])], [24, H(D, { ...f, lean: -2, head: -5 }, [0.55 + j, 0.42 + j], [-0.42, -0.46])]]);
  return { w: D, face: -1, pose, tr: [[0, { mood: "angry", expr: "grin", gaze: [1.2, 0.7], brow: -0.8 }]], glow: 0.7, live: 0.4, wind: 0.95, k: 4 };
};

// ================================================================== the black suit: he is out cold, and it hits all the same
/** A limb the suit grows for itself: out of his back, up over a knee and down into the snow. It starts as a point too (a blunt start is a pipe stuck on him). */
const Limb: React.FC<{ pts: Pt[]; F: number; k: string; w?: number; z?: number }> = ({ pts, F, k, w = 0.17, z = -0.05 }) => {
  const P = pts.map(([x, y], i): Pt => [x + 0.03 * i * noise(F * 0.35, i + k.length * 3) * 0.3, y]);
  return (
    <>
      <Poly pts={brush(P, (t) => w * Math.min(1, 0.04 + 8 * t) * (1 - 0.92 * t ** 1.1) + 0.004, 3)} fill="#22233F" ink={0.016} z={z} k={`${k}b`} />
      <Poly pts={brush(P.map(([x, y]): Pt => [x - 0.16 * w, y + 0.2 * w]), (t) => 0.17 * w * Math.min(1, 0.04 + 6 * t) * (1 - 0.9 * t) + 0.002, 3)} fill="#8E86E0" ink={0} z={z + 0.004} k={`${k}h`} />
    </>
  );
};
/** Asleep (and one more limb holds Doom's other arm): the head has rolled on to his shoulder, one arm hangs, the feet hang. The other arm is not his idea. */
const blackB2 = (F: number): Card => {
  const j = noise(F * 0.5, 2);
  const f: PP = { turn: 18, headTurn: -14, lean: 9, head: -34 + 2 * j, hipY: hip(BL, 1.03), legR: [16, -26], legL: [-4, -34], footR: 30, footL: 30, fingR: FIST, fingL: HOLD };
  return { w: BL, x: R.b2[0] / R.u, pose: H(BL, f, [0.78, 0.2], [0.02, -0.8]), tr: [[0, { mood: "neutral" }]], shut: 1, live: 0, k: 3 };
};
/** The jaw of the mask, where the blow lands. */
const jawOf = (c: Card, F: number, x = 0.15, y = 0.1): Pt => place(c, heroJoints(c.w, poseOf(c, F)).head(x, y));
const doomB2 = (F: number): Card => {
  const f: PP = { turn: 22, headTurn: -6, lean: -17, head: -27, legR: [34, 8], legL: [4, -22], fingR: OPENW, fingL: OPENW, handR: 60, handL: -150 };
  return { w: D, face: -1, x: R.b2[1] / R.u, pose: H(D, f, [0.6, -0.42], [-0.62, 0.16]), tr: [[0, { mood: "wide", expr: "ooh", gaze: [1.2, -0.4], brow: 1 }]], glow: 0.7, live: 0, wind: 0.8, k: 5 };
};
const fightB2 = (F: number): React.ReactNode => {
  const d = doomB2(F);
  const b0 = blackB2(F);
  const c = pin(b0, joint(b0, F, "armR", 0.72), jawOf(d, F, 0.155, 0.1));
  const J = heroJoints(BL, poseOf(c, F));
  const back = place(c, [J.chest[0] - 0.04, J.chest[1] + 0.1]);
  const wrist = place(c, J.armR.ha), el = place(c, J.armR.el);
  const his = joint(d, F, "armL", 0.0);
  const g = (x: number, up: number, k: string, z = -0.05) => <Limb key={k} k={k} F={F} z={z} pts={[back, [back[0] + 0.42 * (x - back[0]), back[1] + up], [back[0] + 0.86 * (x - back[0]), back[1] + 0.45 * up], [x + (x > back[0] ? 0.05 : -0.05), 0.9], [x, 0.0]]} />;
  return (
    <>
      {show(F, d)}
      {g(back[0] - 0.72, 1.35, "l1")}{g(back[0] - 0.3, 0.8, "l2", -0.04)}
      {show(F, { ...c, z: 0.6 })}
      <Limb k="l3" F={F} w={0.13} z={0.3} pts={[[back[0] - 0.04, back[1] - 0.05], [back[0] + 0.55, back[1] + 1.25], [his[0] - 0.42, his[1] + 1.2], [his[0] + 0.16, his[1] + 0.34], [his[0] - 0.12, his[1] + 0.02], [his[0] + 0.13, his[1] - 0.1]]} />
      <Limb k="arm" F={F} w={0.075} z={1.02} pts={[[back[0] + 0.1, back[1] + 0.3], [el[0] - 0.12, el[1] + 0.34], [el[0] + 0.06, el[1] + 0.2], [el[0] + 0.12, el[1] - 0.09], [wrist[0] - 0.08, wrist[1] + 0.13], [wrist[0] + 0.0, wrist[1] - 0.1]]} />
    </>
  );
};

// ================================================================== the last picture: Cosmic Spider-Man and a Doom full of stolen light, fist on fist
const flyer = (w: HeroWho, F: number, side: 1 | -1): Card => {
  const j = noise(F * 1.9, side + 3);
  const f: PP = { turn: 26, headTurn: 4, lean: 6, head: -19 + 1.5 * j, hipY: hip(w, 0.8), fingR: FIST, fingL: w === D ? CLAWED : FIST, legR: [70, -20], legL: w === CO ? [-20, -44] : [-14, -70] };
  const c: Card = { w, face: side, rot: side > 0 ? -34 : 24, pose: H(w, f, w === D ? [0.7 + 0.01 * j, -0.2] : [0.72 + 0.01 * j, 0.16], w === D ? [-0.55, 0.3] : [-0.6, -0.1]), tr: [[0, { mood: "angry", expr: w === D ? "shout" : undefined, gaze: [1.3, 0], brow: -1 }]], live: 0, wind: 1, glow: 1, k: 2 };
  return pin(c, joint(c, F, "armR", 0.98), [m_(R.meet[0], 0)[0], m_(0, R.meet[1])[1] + SKY]);
};
const CLAWED = { c: 0.42, s: 0.8, t: 0.8 };

const one = (id: string, el: React.ReactNode): Part => ({ id, el });
export const VERSUS_TAKES: Record<string, (F: number) => Part[]> = {
  vsnow: (F) => [
    one("spidey", pick(F, [["h1", spideyH1]])),
    one("doom", pick(F, [["h1", doomH1], ["e1", (f) => flyer(D, f, -1)]])),
    one("fight", F >= CUTS.b2[0] - 8 && F < CUTS.b2[1] + 8 ? fightB2(F) : null),
    one("cosmic", show(F, flyer(CO, F, 1))),
  ],
};

// ------------------------------------------------------------------ where lights leave a hand or land (scripts/doom_marks.mjs, dset.fx)
const span = (n: string): [number, number] => [CUTS[n][0] - 8, CUTS[n][1] + 8];
export const MARKS: Record<string, Mark> = {
  h1p: [...span("h1"), (f) => joint(doomH1(f), f, "armR", 0.62)],
  h1w: [...span("h1"), (f) => joint(spideyH1(f), f, "armL", 0.5)],
};
void OPEN;
