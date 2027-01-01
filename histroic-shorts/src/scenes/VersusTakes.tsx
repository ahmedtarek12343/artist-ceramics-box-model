import React from "react";
import { brush } from "../characters/faceHero";
import { Fing } from "../characters/Figure";
import { HeroWho, heroHeight, heroJoints } from "../characters/Hero";
import { Pt, squat, STRIDE, walk, WALK_END } from "../characters/motion";
import R from "../data/spidervsdoom.rock.json";
import { FIST, FLAT, HOLD, noise, OPEN, palm, POINT } from "./BridgeTakes";
import { Blots, cap, Card, CLAW, H, hip, joint, m_, Mark, OPENW, oval, place, Poly, poseOf, rot, show, SKY } from "./DoomTakes";
import { bump, handAt, key, Key, Part, poseKey, PP, say } from "./SpiderTakes";

// The card takes of "Which Spider-Man Could Beat Doctor Doom?". blender/doomspidey/vshots.py says when each beat falls (R.b), where the cuts are (R.cuts) and where the cards stand (R.at); who does
// what is here. Everything a take is made of is the last film's (DoomTakes.tsx). A card that the shot carries (a path in vshots.py) stays at its own middle here; one that stands at -SKY has its ground at y = SKY.
const S: HeroWho = "spidey2";
const D: HeroWho = "doom2";
const BL: HeroWho = "black2";
const CO: HeroWho = "cosmic2";
const HK: HeroWho = "hulk2";
const FI: HeroWho = "firelord";
const b = R.b, c_ = R.c, U = R.u;
const CUTS = R.cuts as unknown as Record<string, [number, number]>;
const AT = R.at as unknown as Record<string, [number, number]>;
type Node = React.ReactNode;
/** The card of the shot the frame is in (the last one that has begun). */
const pick = (F: number, list: [string, (F: number) => Node][]): Node => (list.find(([n]) => F < CUTS[n][1]) ?? list[list.length - 1])[1](F);
const sh = (fn: (F: number) => Card) => (F: number): Node => show(F, fn(F));
/** A card moved so that this place of it lies on that place of the take: a fist on the thing it hits, whatever the body does. */
const pin = (c: Card, q: Pt, to: Pt): Card => ({ ...c, x: (c.x ?? 0) + to[0] - q[0], y: (c.y ?? 0) + to[1] - q[1] });
/** A place of the set (metres: x, height) in the take of a card, as it stands when its shot begins. */
const wp = (id: string, x: number, z: number): Pt => [(x - AT[id][0]) / U, (z - AT[id][1]) / U];
/** A place of the take in the card's own frame (what `palm` wants). */
const own = (c: { x?: number; y?: number; face?: 1 | -1; rot?: number }, t: Pt): Pt => {
  const p = rot([t[0] - (c.x ?? 0), t[1] - (c.y ?? 0)], [0, 0], -(c.rot ?? 0));
  return [(c.face ?? 1) * p[0], p[1]];
};
/** The card turned about a place of its own (its hips, mostly) that stays where it is. */
const spin = (c: Card, q: Pt, deg: number): Card => {
  const p0 = place(c, q), c1 = { ...c, rot: (c.rot ?? 0) + deg }, p1 = place(c1, q);
  return { ...c1, x: (c1.x ?? 0) + p0[0] - p1[0], y: (c1.y ?? 0) + p0[1] - p1[1] };
};
/** The same pose with its hips said out loud (where feet on the ground leave them): the key after it may then take them somewhere else. */
const G = (w: HeroWho, p: PP): PP => ({ ...p, hipY: heroJoints(w, p).hip[1] / heroHeight(w) });
const hipsOf = (c: Card, F: number): Pt => heroJoints(c.w, poseOf(c, F)).hip;
/** The jaw of a mask, where a blow lands. */
const jawOf = (c: Card, F: number, x = 0.15, y = 0.1): Pt => place(c, heroJoints(c.w, poseOf(c, F)).head(x, y));
const pair = (v: number[] | undefined, a: number, b_: number): [number, number] => [(v?.[0] ?? 0) + a, (v?.[1] ?? 0) + b_];
const CLAWED: Fing = { c: 0.42, s: 0.8, t: 0.8 };
const FLICK: Fing = { c: 0.95, s: 0, p: 0.3, t: 0.1 };

// ------------------------------------------------------------------ drawn things
/** A limb the suit grows for itself. It starts as a point too (a blunt start is a pipe stuck on him). */
const Limb: React.FC<{ pts: Pt[]; F: number; k: string; w?: number; z?: number; fill?: string; lit?: string }> = ({ pts, F, k, w = 0.17, z = -0.05, fill = "#22233F", lit = "#8E86E0" }) => {
  const P = pts.map(([x, y], i): Pt => [x + 0.03 * i * noise(F * 0.35, i + k.length * 3) * 0.3, y]);
  return (
    <>
      <Poly pts={brush(P, (t) => w * Math.min(1, 0.04 + 8 * t) * (1 - 0.92 * t ** 1.1) + 0.004, 3)} fill={fill} ink={0.016} z={z} k={`${k}b`} />
      <Poly pts={brush(P.map(([x, y]): Pt => [x - 0.16 * w, y + 0.2 * w]), (t) => 0.17 * w * Math.min(1, 0.04 + 6 * t) * (1 - 0.9 * t) + 0.002, 3)} fill={lit} ink={0} z={z + 0.004} k={`${k}h`} />
    </>
  );
};
/** A suit that runs over him: up from the hands and the feet, or down from the head (`down`). `p` 0..1. */
const Ooze: React.FC<{ c: Card; F: number; p: number; fill: string; k: string; down?: boolean }> = ({ c, F, p, fill, k, down }) => {
  if (p <= 0) return null;
  const J = heroJoints(c.w, poseOf(c, F)), h = J.h, P = (q: Pt) => place(c, q);
  const rv = <T,>(a: T[]): T[] => (down ? a : [...a].reverse());
  const arm = (A: typeof J.armR, n: string, z: number): [Pt[], number[], number, number, string, number] => [rv([A.sh, A.el, A.ha, A.tip]), rv([0.078, 0.066, 0.056, 0.05]), down ? 0.3 : 0, down ? 1 : 0.7, n, z];
  const leg = (L: typeof J.legR, n: string, z: number): [Pt[], number[], number, number, string, number] => [rv([L.hip, L.knee, L.ankle, L.toe]), rv([0.115, 0.092, 0.072, 0.06]), down ? 0.45 : 0, down ? 1 : 0.7, n, z];
  const strokes = [leg(J.legL, "ll", 0.3), leg(J.legR, "lr", 0.31), [rv([J.neck, J.chest, J.hip]), rv([0.13, 0.24, 0.18]), down ? 0.15 : 0.5, down ? 0.6 : 0.95, "to", 0.32] as [Pt[], number[], number, number, string, number], arm(J.armL, "al", 0.33), arm(J.armR, "ar", 0.36)];
  const hd = down ? 0 : Math.max(0, (p - 0.8) / 0.2); // (down: no disc over the head, it stood round his mask like a second head)
  return (
    <>
      {strokes.flatMap(([pts, r, p0, p1, n, z]) => {
        const m = pts.length - 1, u = Math.max(0, Math.min(1, (p - p0) / (p1 - p0))) * m, out: Node[] = [];
        for (let j = 0; j < m; j++) {
          const t = Math.min(1, u - j);
          if (t <= 0.03) break;
          const e: Pt = [pts[j][0] + (pts[j + 1][0] - pts[j][0]) * t, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * t];
          out.push(<Poly key={n + j} pts={cap(P(pts[j]), P(e), r[j] * h, (r[j] + (r[j + 1] - r[j]) * t) * h)} fill={fill} ink={0.012} z={z} k={`${k}${n}${j}`} />);
        }
        return out;
      })}
      {hd > 0.03 ? <Poly pts={oval(...P(J.head(0, down ? 0.62 - 0.32 * hd : -0.02 + 0.3 * hd)), 0.3 * h * (0.4 + 0.6 * hd), 0.33 * h * hd, 22)} fill={fill} ink={0.012} z={0.4} k={`${k}hd`} /> : null}
    </>
  );
};
/** A star with four points (somebody very far away, catching the sun). */
const Twinkle: React.FC<{ at: Pt; r: number; k: string; fat?: number }> = ({ at, r, k, fat = 1 }) =>
  r <= 0.01 ? null : <Poly pts={Array.from({ length: 16 }, (_, i): Pt => { const a = (i / 16) * 2 * Math.PI, q = i % 4 === 0 ? r : i % 2 === 0 ? r * 0.3 * fat : r * 0.1 * fat; return [at[0] + Math.cos(a) * q, at[1] + Math.sin(a) * q]; })} fill="#FFFFFF" ink={0} z={0.9} k={k} />;
/** The Surfer's board under somebody's feet, turned with him. */
const Board: React.FC<{ c: Card; k: string }> = ({ c, k }) => {
  // (a long pointed leaf seen a little from above, his boots in the middle of it: as a 9 cm slab seen from the side it was one pale line that nobody saw)
  const q = (p: Pt[]) => p.map((v) => place({ ...c, face: 1 }, v));
  const side = (s: number, dy: number): Pt[] => Array.from({ length: 13 }, (_, i) => [-1.7 + (3.5 * i) / 12, dy + s * 0.19 * Math.pow(Math.sin((Math.PI * i) / 12), 0.7)] as Pt);
  const leaf = (dy: number): Pt[] => [...side(1, dy), ...side(-1, dy).reverse().slice(1, -1)];
  return (
    <>
      <Poly pts={q(leaf(-0.09))} fill="#6F84AE" ink={0.016} z={-0.032} k={`${k}u`} />
      <Poly pts={q(leaf(-0.02))} fill="#DDE6F6" ink={0.012} z={-0.03} k={`${k}t`} />
      <Poly pts={q([[-1.1, 0.04], [1.2, 0.04], [1.26, 0.0], [-1.16, 0.0]])} fill="#FFFFFF" ink={0} z={-0.028} k={`${k}s`} />
    </>
  );
};

// ================================================================== the hook: his fist on Doom's force field, and three more
/** The hand that shoots: the two middle fingers on the palm, the others straight. */
const THWIP: Fing = { c: 0.55, s: 0.7, t: 0.9 };
/** A card moved so that his hips are there (metres, in the card's own plane), however he is turned. */
const hung = (c: Card, F: number, x: number, z: number): Card => pin(c, place(c, hipsOf(c, F)), [x / U, z / U + SKY]);
/** Over Doom's light on one line, legs up out of its way, and a web back at him; and another one. He never hangs still: the swing carries him the whole shot. */
const spideyH1 = (F: number): Card => {
  const j = noise(F * 0.31, 3);
  const f: PP = { turn: 26, headTurn: 4, hipY: hip(S, 0.8), fingL: FIST };
  const pose = poseKey(S, F, [
    [-8, H(S, { ...f, lean: 4, head: -16, legR: [70, -40], legL: [4, -70], fingR: FIST }, [0.3, -0.1], [-0.42, 0.62])],
    [-2, H(S, { ...f, lean: 12, head: -14, legR: [98, -66], legL: [26, -92], fingR: THWIP }, [0.76, 0.14], [-0.42, 0.62]), "out"],
    [5, H(S, { ...f, lean: 9, head: -12, legR: [104, -72], legL: [34, -98], fingR: THWIP }, [0.73, 0.17 + 0.02 * j], [-0.44, 0.61])],
    [10, H(S, { ...f, lean: -6, head: -6, legR: [84, -48], legL: [50, -84], fingR: FIST }, [0.3, 0.02], [-0.4, 0.62]), "io"], // pulls it in,
    [14, H(S, { ...f, lean: 14, head: -13, legR: [58, -20], legL: [66, -72], fingR: THWIP }, [0.76, 0.06], [-0.45, 0.6]), "back"], // and again, legs changing over like a man on a swing
    [27, H(S, { ...f, lean: 4, head: -10, legR: [40, -10], legL: [78, -60], fingR: FIST }, [0.62, 0.16], [-0.42, 0.62]), "io"],
  ]);
  const c: Card = { w: S, rot: key(F, [[-8, -44], [6, -30, "io"], [27, -8, "io"]]), pose, tr: [[0, { mood: "angry", brow: -1 }], [6, { mood: "wide", brow: 1, gaze: [0.6, -1] }], [11, { mood: "angry", brow: -1, gaze: [1.2, 0] }]], live: 0, wind: 0.9, k: 2 };
  return hung(c, F, key(F, [[-8, -0.62], [0, -0.46], [27, -0.20, "io"]]), key(F, [[-8, 1.92], [2, 1.70, "io"], [14, 1.68, "io"], [27, 1.66, "io"]]));
};
/** His hand burns a line through the street after him; when a web sticks to the air a foot from his face he only looks at it. */
const doomH1 = (F: number): Card => {
  const f: PP = { turn: 26, headTurn: 4, legR: [18, 4], legL: [-14, -8], fingR: OPENW, fingL: CLAWED, handR: 150 };
  const pose = poseKey(D, F, [
    [-8, H(D, { ...f, lean: -4, head: -6 }, [0.4, 0.1], [-0.4, -0.4])],
    [-4, H(D, { ...f, lean: 8, head: 3 }, [0.68, 0.0], [-0.52, -0.16]), "snap"],
    [5, H(D, { ...f, lean: 5, head: 0 }, [0.64, -0.02], [-0.54, -0.1])],
    [14, H(D, { ...f, lean: 8, head: 5 }, [0.60, -0.16], [-0.56, -0.06])],
    [19, H(D, { ...f, lean: -3, head: -5, headTurn: 10 }, [0.46, -0.04], [-0.46, -0.3]), "back"],
    [27, H(D, { ...f, lean: -1, head: -3 }, [0.44, -0.1], [-0.42, -0.44])],
  ]);
  return { w: D, face: -1, pose, tr: [[0, { mood: "angry", expr: "grin", gaze: [1.2, 0.5], brow: -1 }], [16, { mood: "smirk", gaze: [1.0, 0.4], brow: -0.1 }]], glow: key(F, [[-4, 1.2], [12, 1.1], [20, 0.75]]), live: 0.4, wind: key(F, [[-4, 1.3], [14, 1.1], [24, 0.7]]), k: 4 };
};
/** A stance for hitting something: feet apart, weight low. */
const stance = (w: HeroWho, drop: number, lean: number, head: number, r: Pt, l: Pt, more: PP = {}): PP => H(w, { ...squat(drop, 0.3, -0.26), turn: 26, fingR: FIST, fingL: FIST, lean, head, ...more }, r, l);
/** ... and with one fist on a place of the take (the other one drawn back, low beside him). */
const hitR = (w: HeroWho, c: Card, to: Pt, drop: number, lean: number, more: PP = {}): PP => palm(w, stance(w, drop, lean, -3, [0.6, 0.2], [-0.36, -0.28], more), own(c, to), "armR", 0.14);
/** The same with the other fist: his whole trunk comes round behind it (turn 26 to 62 brings that shoulder to the front), and the first one goes home. ("He punches with one arm.") */
const hitL = (w: HeroWho, c: Card, to: Pt, drop: number, lean: number, more: PP = {}): PP => palm(w, stance(w, drop, lean + 8, -5, [0.10, -0.40], [0.6, 0.2], { turn: 62, armLFront: true, ...more }), own(c, to), "armL", 0.14);
/** Three webs, from three places (the shot carries him: `hops`), and then all his weight on the last one: nothing. */
const spideyH2 = (F: number): Card => {
  const a = CUTS.h2[0], t = [b.jab, b.jab + 7, b.jab + 14];
  const g = (p: PP): PP => G(S, p);
  const tug = Math.sin(F * 1.5) * key(F, [[t[2] + 3, 0], [t[2] + 5, 1]]);
  const air: PP = { turn: 26, headTurn: 4, hipY: hip(S, 0.86), fingL: OPENW };
  const two = (p: PP): PP => { const f = heroJoints(S, p).armR.ha; return g(palm(S, { ...p, armLFront: true }, [f[0] - 0.16, f[1] - 0.06], "armL", 0)); }; // (both hands on the web)
  const pose = poseKey(S, F, [
    [a - 3, g(stance(S, 0.40, 18, 12, [0.34, -0.4], [-0.34, -0.42], { fingR: OPENW }))],
    [t[0] - 4, g(stance(S, 0.30, 0, 2, [0.2, -0.24], [-0.36, -0.3]))],
    [t[0] - 2, g(stance(S, 0.24, 14, -2, [0.76, 0.12], [-0.46, -0.2], { fingR: THWIP })), "snap"],
    [t[0] + 1, g(stance(S, 0.34, 16, 0, [0.72, 0.1], [-0.46, -0.24], { fingR: THWIP }))],
    [t[1] - 3, H(S, { ...air, lean: 4, head: -4, legR: [84, -58], legL: [30, -84], fingR: FIST }, [0.24, -0.02], [-0.6, 0.3]), "io"],
    [t[1] - 1, H(S, { ...air, turn: 58, lean: 16, head: -8, legR: [62, -30], legL: [-8, -62], fingR: FIST, fingL: THWIP, armLFront: true }, [0.12, -0.42], [0.76, 0.06]), "snap"], // (out of the other hand)
    [t[1] + 1, H(S, { ...air, turn: 52, lean: 12, head: -5, legR: [44, -34], legL: [-14, -40], fingR: FIST, fingL: THWIP, armLFront: true }, [0.16, -0.40], [0.72, 0.02])],
    [t[1] + 3, g(stance(S, 0.34, 10, 2, [0.3, -0.2], [-0.4, -0.2])), "io"],
    [t[2] - 2, g(stance(S, 0.18, 12, -6, [0.74, 0.22], [-0.44, -0.2], { fingR: THWIP })), "snap"],
    [t[2] + 1, g(stance(S, 0.18, 10, -5, [0.72, 0.22], [-0.44, -0.2], { fingR: FIST }))],
    [t[2] + 5, g(stance(S, 0.32, -20 + 2 * tug, 6, [0.66, 0.26 + 0.02 * tug], [-0.5, 0.02])), "io"], // he hangs his whole weight on it
    [t[2] + 9, two(stance(S, 0.30, -10, 2, [0.62, 0.22], [0, 0], { turn: 44 }))], // the other hand as well
    [t[2] + 13, two(stance(S, 0.38, -22 + 2 * tug, 10, [0.70, 0.40], [0, 0], { turn: 44 })), "io"], // and again, from the knees
    [t[2] + 17, two(stance(S, 0.34, -20 + 2 * tug, -10, [0.70, 0.38], [0, 0], { turn: 40, headTurn: -26 })), "io"], // he looks round at us
    [CUTS.u1[0] + 2, two(stance(S, 0.30, -18 + tug, -8, [0.70, 0.36], [0, 0], { turn: 40, headTurn: -26 }))],
  ]);
  return { w: S, y: SKY, pose, tr: [[0, { mood: "angry", brow: -1, gaze: [1.2, 0.2] }], [t[2] + 5, { mood: "wide", brow: 1, gaze: [1.1, 0.3] }]], live: 0, k: 2, wind: 0.5, sq: 0.05 * (bump(F, a + 2, 1, 5) + bump(F, t[1] + 2, 1, 4)) };
};
/** Doom does not look at him: he looks at his own glove. After the third one he looks up. */
const doomH2 = (F: number): Card => {
  const a = CUTS.h2[0], t3 = b.jab + 14;
  const rip: Fing = { c: 0.25 + 0.25 * Math.sin(F * 0.9), s: 0.6, t: 0.7 };
  const f: PP = { turn: 24, lean: -3, legR: [16, 4], legL: [-12, -6], fingL: FIST };
  const pose = poseKey(D, F, [
    [a - 2, H(D, { ...f, head: -4, fingR: OPENW, handR: 150 }, [0.52, 0.36], [-0.42, -0.48])],
    [a + 5, H(D, { ...f, head: 14, headTurn: -16, fingR: rip, handR: 165 }, [0.4, -0.12], [-0.38, -0.56]), "out"],
    [t3 + 2, H(D, { ...f, head: 15, headTurn: -16, fingR: rip, handR: 165 }, [0.4, -0.1], [-0.38, -0.56])],
    [t3 + 7, H(D, { ...f, lean: 2, head: 2, fingR: OPEN }, [0.4, -0.3], [-0.38, -0.56]), "back"],
    [t3 + 12, H(D, { ...f, lean: 0, head: -5, headTurn: -44, fingR: OPEN }, [0.40, -0.34], [-0.40, -0.52]), "io"], // (somebody is hanging on his field: he looks at us about it)
    [t3 + 17, H(D, { ...f, lean: -1, head: 5, headTurn: -44, fingR: { c: 0.5, s: 0.5, t: 0.5 } }, [0.42, -0.30], [-0.40, -0.50]), "io"],
    [t3 + 22, H(D, { ...f, lean: 6, head: 4, headTurn: -4, fingR: OPENW, handR: 160 }, [0.60, -0.04], [-0.42, -0.42]), "snap"],
    [CUTS.u1[0] + 2, H(D, { ...f, lean: 7, head: 4, headTurn: -4, fingR: OPENW, handR: 160 }, [0.62, 0.0], [-0.44, -0.40])],
  ]);
  return { w: D, face: -1, pose, tr: [[0, { mood: "neutral", gaze: [0.9, -0.7], brow: 0 }], [t3 + 3, { mood: "angry", expr: "suspicious", gaze: [1.2, 0.1], brow: -0.4 }], [t3 + 9, { mood: "neutral", gaze: [0.1, 0.1], brow: 0.5 }], [t3 + 20, { mood: "angry", gaze: [1.3, 0.1], brow: -1 }]], glow: 0.7, live: 0.5, wind: 0.5, k: 4 };
};

// ================================================================== "sounds unfair": one open hand, and he is on his back in the snow
const doomU1 = (F: number): Card => {
  const p = b.palm, a = CUTS.u1[0];
  const f: PP = { turn: 24, legR: [18, 4], legL: [-14, -8], handR: 150 };
  const pose = poseKey(D, F, [
    [a - 3, H(D, { ...f, lean: 0, head: 2, fingR: OPEN, fingL: FIST }, [0.36, -0.2], [-0.38, -0.56])],
    [a + 2, H(D, { ...f, lean: -8, head: -4, fingR: OPENW, fingL: CLAWED }, [0.50, 0.10], [-0.44, -0.34]), "out"],
    [p, H(D, { ...f, lean: -9, head: -5, fingR: CLAWED, fingL: CLAWED }, [0.46, 0.12], [-0.46, -0.3])],
    [p + 2, H(D, { ...f, lean: 9, head: 4, fingR: OPENW, fingL: CLAWED }, [0.70, 0.12], [-0.6, -0.08]), "snap"],
    [CUTS.u2[0] + 2, H(D, { ...f, lean: 6, head: 5, fingR: OPENW, fingL: CLAWED }, [0.68, 0.1], [-0.58, -0.12])],
  ]);
  return { w: D, face: -1, pose, tr: [[0, { mood: "angry", expr: "suspicious", gaze: [1.2, 0.1], brow: -0.4 }], [p, { mood: "angry", expr: "grin", gaze: [1.3, 0.1], brow: -1 }]], glow: key(F, [[a - 2, 0.75], [p + 1, 1.0], [p + 3, 1.3]]), live: 0, wind: key(F, [[a, 0.5], [p, 0.9], [p + 3, 1.4]]), k: 4 };
};
/** He sees the hand come up; then it has him, and he goes. */
const spideyU1 = (F: number): Card => {
  const p = b.palm, hf = p + 2, e = CUTS.u2[0] + 2;
  const f: PP = { turn: 26, fingR: OPENW, fingL: OPENW };
  const pose = poseKey(S, F, [
    [CUTS.u1[0] - 2, G(S, stance(S, 0.08, 4, -5, [0.5, 0.04], [-0.3, -0.42], { fingR: OPEN }))],
    [p, G(S, stance(S, 0.1, -4, -8, [0.42, 0.0], [-0.34, -0.2]))],
    [hf, H(S, { ...f, lean: -7, head: 0, legR: [40, -14], legL: [4, -44], hipY: hip(S, 0.76) }, [0.58, 0.18], [-0.62, 0.22]), "snap"], // (leaning back 22 his head was outside the picture for two frames)
    [hf + 5, H(S, { ...f, lean: 28, head: 18, legR: [74, 40], legL: [56, 16], hipY: hip(S, 0.8) }, [0.74, 0.0], [0.2, -0.32]), "out"],
    [e, H(S, { ...f, lean: 34, head: 24, legR: [88, 60], legL: [70, 40], hipY: hip(S, 0.8) }, [0.78, 0.1], [0.24, -0.1])],
  ]);
  const c: Card = { w: S, y: SKY, pose, tr: [[0, { mood: "wide", brow: 1, gaze: [1.2, 0.2] }], [hf, { mood: "sad", brow: 0.6 }]], live: 0, k: 2, wind: 0.5 };
  return spin(c, hipsOf(c, F), key(F, [[hf, 0], [e, 46, "out"]]));
};
/** Out of the air on to his back, through the snow with his legs in the air, and up on to his seat: angry now. */
const spideyU2 = (F: number): Card => {
  const s = b.slide, up = s + 8, sat = up + 8, e = CUTS.u3[0] + 2; // (he sits up over eight frames: in five he was gone for one of them)
  const kick = F > s ? Math.sin((F - s) * 1.1) * key(F, [[s, 1], [up, 0.2]]) : 0;
  const shake = F > up + 4 ? 8 * Math.sin((F - up) * 1.5) * key(F, [[up + 4, 0], [up + 7, 1], [up + 14, 0]]) : 0;
  const f: PP = { turn: 20, fingR: OPENW, fingL: OPENW, hipY: hip(S, 0.2) };
  const p0 = poseKey(S, F, [
    [s - 5, H(S, { ...f, lean: 30, head: 22, legR: [88, 60], legL: [70, 40] }, [0.78, 0.1], [0.24, -0.1])],
    [s, H(S, { ...f, lean: -4, head: -14, legR: [104, 50], legL: [84, 30] }, [0.5, 0.5], [-0.4, 0.5]), "in"],
    [s + 5, H(S, { ...f, lean: -8, head: -6, legR: [96, 70], legL: [76, 44] }, [0.3, 0.66], [-0.5, 0.56])],
    [up, H(S, { ...f, lean: -6, head: 0, legR: [98, 78], legL: [86, 66] }, [0.2, 0.6], [-0.5, 0.5])],
    [sat, H(S, { ...f, lean: 16, head: 8, legR: [98, 80], legL: [84, 62], fingR: OPEN, fingL: OPEN }, [0.34, -0.5], [-0.3, -0.56]), "io"],
    [e, H(S, { ...f, lean: 10, head: -2, headTurn: 8, legR: [98, 80], legL: [84, 62], fingR: FIST, fingL: OPEN }, [0.36, -0.46], [-0.3, -0.56])],
  ]);
  const pose: PP = { ...p0, legR: pair(p0.legR, 10 * kick, 16 * kick), legL: pair(p0.legL, -8 * kick, -12 * kick), headTurn: (p0.headTurn ?? 0) + shake };
  const c: Card = { w: S, y: SKY, pose, tr: [[0, { mood: "wide", brow: 1 }], [s, { mood: "sad", brow: 0.4 }], [up + 2, { mood: "angry", brow: -0.8, gaze: [1.2, 0.2] }]], shut: F >= s && F < s + 4 ? 1 : 0, live: 0, k: 2, sq: 0.07 * bump(F, s + 1, 1, 5) };
  return spin(c, hipsOf(c, F), key(F, [[s - 5, 60], [s, 88], [up, 86], [sat, 4, "io"]]));
};
/** But which Spider-Man? The red one shrugs, the black one shows what he has, the third one does not need to. */
const redU3 = (F: number): Card => {
  const a = CUTS.u3[0];
  const pose = poseKey(S, F, [
    [a - 2, H(S, { turn: 8, lean: 0, head: 2 }, [0.14, -0.76], [-0.14, -0.76])],
    [a + 5, H(S, { turn: 8, lean: -2, head: -4, fingR: OPEN, fingL: OPEN }, [0.46, -0.36], [-0.46, -0.36]), "back"],
    [a + 10, H(S, { turn: 8, lean: -1, head: -2, fingR: OPEN, fingL: OPEN }, [0.44, -0.4], [-0.44, -0.4])],
    [a + 15, H(S, { turn: 12, headTurn: 16, lean: 2, head: 0 }, [0.2, -0.72], [-0.16, -0.74])],
  ]);
  return { w: S, pose, tr: [[0, { mood: "neutral", brow: 0.3 }], [a + 4, { mood: "wide", brow: 1 }], [a + 12, { mood: "neutral", gaze: [1.4, 0], brow: 0 }]], k: 3 };
};
const blackU3 = (F: number): Card => {
  const a = CUTS.u3[0] + 11;
  const legs: PP = { legR: [14, 2], legL: [-14, -2] };
  const pose = poseKey(BL, F, [
    [a - 2, H(BL, { turn: 4, lean: 2, head: 6, fingR: FIST, fingL: FIST }, [0.2, -0.7], [-0.2, -0.7])],
    [a + 6, H(BL, { turn: 4, lean: -3, head: -6, fingR: FIST, fingL: FIST, ...legs }, [0.44, 0.1], [-0.44, 0.1]), "back"],
    [a + 14, H(BL, { turn: 4, lean: -2, head: -4, fingR: FIST, fingL: FIST, ...legs }, [0.42, 0.14], [-0.42, 0.14])],
    [a + 20, H(BL, { turn: 10, headTurn: 16, lean: 0, head: 0, fingR: FIST, fingL: FIST, ...legs }, [0.3, -0.5], [-0.3, -0.5])],
  ]);
  return { w: BL, pose, tr: [[0, { mood: "angry", brow: -1 }], [a + 16, { mood: "angry", gaze: [1.4, 0.3], brow: -0.6 }]], wind: 1.2, k: 5 };
};
const cosmicU3 = (F: number): Card => {
  const a = CUTS.u3[0] + 24;
  const f: PP = { turn: 0, legR: [6, 4], legL: [-6, -4], footR: 30, footL: 30, fingR: FIST, fingL: FIST };
  const pose = poseKey(CO, F, [
    [a - 2, H(CO, { ...f, lean: 0, head: 4 }, [0.06, -0.58], [-0.06, -0.58])],
    [a + 8, H(CO, { ...f, lean: 2, head: 10, headTurn: -14 }, [0.06, -0.58], [-0.06, -0.58])],
  ]);
  return { w: CO, y: SKY + 0.5 + 0.06 * Math.sin(F * 0.25), pose, tr: [[0, { mood: "neutral", brow: 0 }], [a + 6, { mood: "smirk", gaze: [-1.2, -0.6], brow: 0.2 }]], glow: 1, wind: 0.6, k: 7 };
};

// ================================================================== he can't get through Doom's force field
/** Five more, as fast as he can; then he leans on it. */
const spideyF1 = (F: number): Card => {
  const a = CUTS.f1[0], h0 = b.hammer, e = h0 + 24;
  const to = (i: number): Pt => wp("f1-spidey", R.ham[i][0], R.ham[i][1]);
  const c0: Card = { w: S, pose: {}, tr: [[0, { mood: "angry", brow: -1, gaze: [1.2, 0.2] }], [e + 5, { mood: "sad", brow: 0.5, gaze: [1, -0.4] }]], live: 0, k: 2, wind: 0.3 };
  const keys: Key<PP>[] = [[a - 2, stance(S, 0.12, 4, 0, [0.28, -0.32], [-0.34, -0.26])]];
  for (let i = 0; i < 5; i++) {
    const p = (i % 2 ? hitL : hitR)(S, c0, to(i), i % 2 ? 0.02 : 0.12, 13 + 2 * (i % 3));
    if (i) keys.push([h0 + 6 * i - 3, stance(S, 0.14, 4, 0, i % 2 ? [0.36, -0.10] : [0.14, -0.36], i % 2 ? [-0.40, -0.16] : [0.10, -0.12], { turn: 44 })]);
    keys.push([h0 + 6 * i, p, "in"], [h0 + 6 * i + 1, p]);
  }
  const pant = Math.sin((F - h0) * 0.78);
  const leanOn = palm(S, stance(S, 0.14, 20 + 2 * pant, 14 + 3 * pant, [0.6, 0.2], [-0.2, -0.62], { fingR: FLAT, fingL: OPEN }), own(c0, wp("f1-spidey", R.leanw[0], R.leanw[1])), "armR", 0.1);
  keys.push([e + 7, leanOn, "io"], [CUTS.f2[0] + 2, leanOn]);
  return { ...c0, pose: poseKey(S, F, keys) };
};
/** Inside it: he watches, the way you watch a fly on a window. Then one finger comes up. */
const doomF1 = (F: number): Card => {
  const a = CUTS.f1[0], e = b.hammer + 24;
  const tilt = Math.sin((F - a) * 0.21);
  const f: PP = { turn: 22, lean: -2, legR: [16, 4], legL: [-12, -6], fingL: FIST };
  const pose = poseKey(D, F, [
    [a - 2, H(D, { ...f, head: 2 + 4 * tilt, headTurn: 6 * tilt, fingR: OPEN }, [0.38, -0.36], [-0.38, -0.56])],
    [e + 2, H(D, { ...f, head: 2 + 4 * tilt, headTurn: 6 * tilt, fingR: OPEN }, [0.38, -0.36], [-0.38, -0.56])],
    [e + 9, H(D, { ...f, lean: 0, head: 2, fingR: POINT }, [0.36, 0.1], [-0.38, -0.54]), "back"],
  ]);
  return { w: D, face: -1, pose, tr: [[0, { mood: "neutral", gaze: [1.2, 0], brow: 0.3 }], [e + 4, { mood: "smirk", gaze: [1.2, 0], brow: -0.2 }]], glow: 0.7, live: 0.4, wind: 0.4, k: 4 };
};
/** One finger against the inside of it, where he leans: and it throws him. */
const doomF2 = (F: number): Card => {
  const k = b.flick;
  const at = own({ face: -1 }, wp("f2-doom", R.lean[0], R.lean[1]));
  const f: PP = { turn: 22, legR: [16, 4], legL: [-12, -6], fingL: FIST };
  const reach = (past: number, more: PP): PP => palm(D, H(D, { ...f, lean: 6, head: 2, ...more }, [0.6, 0.1], [-0.38, -0.54]), at, "armR", past);
  const pose = poseKey(D, F, [
    [CUTS.f2[0] - 2, H(D, { ...f, lean: 0, head: 2, fingR: POINT }, [0.36, 0.1], [-0.38, -0.54])],
    [k - 4, reach(0.2, { fingR: FLICK })],
    [k - 1, reach(0.22, { fingR: FLICK })],
    [k, reach(0.14, { fingR: POINT }), "snap"],
    [k + 5, reach(0.16, { fingR: POINT })],
    [k + 14, H(D, { ...f, lean: -2, head: -4, fingR: OPEN }, [0.34, -0.4], [-0.38, -0.54])],
  ]);
  return { w: D, face: -1, pose, tr: [[0, { mood: "neutral", gaze: [1.2, 0], brow: 0 }], [k + 3, { mood: "smirk", gaze: [1.3, 0.8], brow: 0.4 }], [k + 12, { mood: "neutral", expr: "suspicious", gaze: [1.0, 0.4], brow: -0.2 }]], glow: 0.7, live: 0.3, wind: 0.4, k: 4 };
};
const spideyF2 = (F: number): Card => {
  const k = b.flick, e = k + 7;
  const c0: Card = { w: S, y: SKY, pose: {}, tr: [[0, { mood: "sad", brow: 0.5, gaze: [1, -0.4] }], [k - 3, { mood: "wide", brow: 1, gaze: [1.2, 0.4] }]], live: 0, k: 2, wind: 0.4 };
  const pant = Math.sin((F - b.hammer) * 0.78);
  const leanOn = (hd: number): PP => G(S, palm(S, stance(S, 0.14, 20 + 2 * pant, hd + 3 * pant, [0.6, 0.2], [-0.2, -0.62], { fingR: FLAT, fingL: OPEN }), own(c0, wp("f2-spidey", R.lean[0], R.lean[1])), "armR", 0.1));
  const fl: PP = { turn: 26, fingR: OPENW, fingL: OPENW };
  const pose = poseKey(S, F, [
    [CUTS.f2[0] - 2, leanOn(14)],
    [k - 5, leanOn(14)],
    [k - 2, leanOn(-4)],
    [k + 1, H(S, { ...fl, lean: -24, head: -12, legR: [46, -14], legL: [6, -50], hipY: hip(S, 0.76) }, [0.56, 0.3], [-0.62, 0.26]), "snap"],
    [e, H(S, { ...fl, lean: 26, head: 18, legR: [76, 42], legL: [56, 16], hipY: hip(S, 0.8) }, [0.74, 0.0], [0.2, -0.32]), "out"],
  ]);
  const c: Card = { ...c0, pose };
  return spin(c, hipsOf(c, F), key(F, [[k + 1, 0], [k + 10, 62, "out"]]));
};

// ================================================================== so he puts on the black suit
/** Down in the snow. It comes up his arms and his legs; he looks at his hand; and then it is not him looking. */
const spideyB1 = (F: number): Node => {
  const o = b.ooze, ey = b.eyes, sw = o + 14;
  const w = F < sw ? S : BL;
  const sit: PP = { turn: 14, legR: [98, 78], legL: [84, 60], hipY: hip(S, 0.16) };
  const pose = poseKey(w, F, [
    [CUTS.b1[0] - 2, H(w, { ...sit, lean: 20, head: 24, fingR: OPEN, fingL: OPEN }, [0.3, -0.56], [-0.3, -0.6])],
    [o + 2, H(w, { ...sit, lean: 16, head: 20, fingR: OPEN, fingL: OPEN }, [0.3, -0.56], [-0.3, -0.6])],
    [o + 8, H(w, { ...sit, lean: 6, head: 14, fingR: OPENW, fingL: OPEN }, [0.48, -0.1], [-0.3, -0.6]), "back"],
    [sw, H(w, { ...sit, lean: 4, head: 10, fingR: OPENW, fingL: OPEN }, [0.48, -0.06], [-0.3, -0.6])],
    [ey, G(w, stance(w, 0.34, 16, 6, [0.36, -0.42], [-0.36, -0.4], { turn: 20 })), "io"],
    [CUTS.bk[0] + 1, G(w, stance(w, 0.06, 6, -4, [0.34, -0.46], [-0.36, -0.44], { turn: 20 })), "out"],
  ]);
  const c: Card = { w, pose, tr: [[0, { mood: "sad", brow: 0.4, gaze: [0.6, -0.8] }], [o + 6, { mood: "wide", brow: 1, gaze: [1, -0.2] }], [ey, { mood: "angry", brow: -1, gaze: [1.3, 0.1] }]], shut: key(F, [[sw - 1, 0], [sw, 1], [ey - 1, 1], [ey + 1, 0]]), live: 0.4, wind: F < sw ? 0.2 : 1.2, k: 2 };
  return show(F, c, F < sw ? <Ooze c={c} F={F} p={key(F, [[o, 0], [sw, 1, "lin"]])} fill="#1F2140" k="bz" /> : null);
};
/** From beside the lens, all of him behind one fist: and this time the field is glass. */
/** Two fists on one spot, one over the other. */
const both = (p: PP, r: Pt): PP => { const q = H(BL, p, r), f = heroJoints(BL, q).armR.ha; return palm(BL, { ...q, armLFront: true }, [f[0] - 0.03, f[1] + 0.13], "armL", 0); };
const blackBK = (F: number): Card => {
  const a = CUTS.bk[0], s = b.smash;
  const j = noise(F * 1.9, 3);
  const fly: PP = { turn: 26, headTurn: 4, lean: 8, head: -20 + 1.5 * j, hipY: hip(BL, 0.8), fingR: FIST, fingL: FIST, legR: [74, -24], legL: [-14, -72] };
  const pose = poseKey(BL, F, [
    [a - 3, H(BL, { ...fly, lean: -6 }, [0.10, 0.72], [-0.02, 0.76])], // both fists over his head
    [s - 3, H(BL, { ...fly, lean: -4 }, [0.18, 0.74], [0.10, 0.76])],
    [s, both({ ...fly, turn: 52, lean: 12 }, [0.72, 0.20]), "in"], // and down together
    [s + 2, both({ ...fly, turn: 52, lean: 13 }, [0.72, 0.17])],
    [s + 7, G(BL, stance(BL, 0.32, 16, 2, [0.4, -0.4], [-0.4, -0.36], { turn: 24 })), "io"],
    [CUTS.k1[0] + 2, G(BL, stance(BL, 0.12, 8, -4, [0.4, -0.3], [-0.38, -0.36], { turn: 24 }))],
  ]);
  const land = key(F, [[s + 1, 0], [s + 7, 1]]);
  const c: Card = { w: BL, rot: -46 * (1 - land), pose, tr: [[0, { mood: "angry", brow: -1 }]], live: 0, wind: 1.3, k: 2, sq: 0.06 * bump(F, s + 7, 1, 5) };
  const hit = wp("bk-black", R.smash[0], R.smash[1]), app = key(F, [[a - 2, 1], [s, 0, "in"]]);
  const p = pin(c, joint(c, F, "armR", 0.95), [hit[0] - 1.5 * app, hit[1] + 0.95 * app]);
  return { ...p, x: p.x! + (-0.5 / U - p.x!) * land, y: p.y! + (SKY - p.y!) * land };
};
const doomBK = (F: number): Card => {
  const s = b.smash;
  const f: PP = { turn: 24, fingL: FIST };
  const pose = poseKey(D, F, [
    [CUTS.bk[0] - 2, H(D, { ...f, lean: -2, head: -4, legR: [16, 4], legL: [-12, -6], fingR: OPEN }, [0.36, -0.4], [-0.38, -0.54])],
    [s - 2, H(D, { ...f, lean: -3, head: -6, legR: [16, 4], legL: [-12, -6], fingR: OPEN }, [0.38, -0.36], [-0.38, -0.54])],
    [s + 2, H(D, { ...f, lean: -16, head: -10, legR: [30, 8], legL: [2, -20], fingR: OPENW, fingL: OPENW, handR: 150 }, [0.56, 0.3], [-0.54, -0.14]), "snap"],
    [CUTS.k1[0] + 2, H(D, { ...f, lean: -9, head: -4, legR: [24, 6], legL: [-4, -14], fingR: OPENW, fingL: OPEN }, [0.5, 0.06], [-0.46, -0.3])],
  ]);
  return { w: D, face: -1, x: key(F, [[s, 0], [s + 6, 0.3, "out"]]), pose, tr: [[0, { mood: "smirk", gaze: [1.2, 0.5], brow: 0.2 }], [s, { mood: "wide", expr: "scared", gaze: [1.2, 0.2], brow: 1 }]], glow: 0.7, live: 0.3, wind: key(F, [[s, 0.5], [s + 3, 1.2]]), k: 4 };
};

// ================================================================== Doom knocks him out, and the suit gets up without him
/** Flat on his back (the card turned about its feet does the lying). */
const laid = (w: HeroWho): PP => H(w, { turn: 16, lean: 0, head: -4, legR: [10, 4], legL: [-4, -2], hipY: hip(w, 0.78), fingR: OPEN, fingL: OPEN }, [0.5, 0.1], [-0.5, 0.16]);
const blackK1 = (F: number): Card => {
  const a = CUTS.k1[0], ct = b.catch, bl = b.blast, fl = b.flat;
  const st = (drop: number, lean: number, head: number, r: Pt, l: Pt, more: PP = {}): PP => G(BL, stance(BL, drop, lean, head, r, l, { turn: 24, ...more }));
  const j = F > ct - 1 && F < bl ? noise(F * 2.3, 5) : 0;
  const pose = poseKey(BL, F, [
    [a - 2, st(0.12, 8, -4, [0.4, -0.3], [-0.38, -0.36])],
    [ct - 4, st(0.24, 20, -4, [0.24, -0.1], [-0.5, -0.1], { fingR: CLAWED })], // he goes for him
    [ct - 1, st(0.1, 14, -8, [0.72, 0.2], [-0.5, 0.0], { fingR: CLAWED }), "snap"],
    [ct + 3, H(BL, { turn: 24, lean: -4 + 3 * j, head: 12 + 3 * j, legR: [26 + 4 * j, -30], legL: [-8, -36 + 4 * j], hipY: hip(BL, 0.84), fingR: OPENW, fingL: OPENW }, [0.56, -0.2 + 0.03 * j], [-0.56, -0.2]), "io"], // and it has him by the feet
    [bl - 1, H(BL, { turn: 24, lean: -6 + 3 * j, head: 16 + 3 * j, legR: [30 + 4 * j, -34], legL: [-10, -40], hipY: hip(BL, 0.84), fingR: OPENW, fingL: OPENW }, [0.6, -0.1 + 0.03 * j], [-0.6, -0.1])],
    [bl + 2, H(BL, { turn: 24, lean: -20, head: -26, legR: [20, -24], legL: [-18, -30], hipY: hip(BL, 0.84), fingR: OPENW, fingL: OPENW }, [0.6, 0.42], [-0.6, 0.42]), "snap"],
    [fl, laid(BL), "in"],
  ]);
  const t = key(F, [[bl + 1, 0], [fl, 1, "in"]]);
  const up = key(F, [[ct - 1, 0], [bl - 1, 0.16, "io"], [bl + 3, 1.25, "out"], [fl, 0.2, "in"]]);
  return { w: BL, x: key(F, [[a - 2, -0.42], [ct - 1, 0, "io"], [bl + 1, 0], [fl, 1.55, "lin"]]), y: SKY + up, rot: 85 * t, pose, tr: [[0, { mood: "angry", brow: -1, gaze: [1.2, 0.1] }], [ct, { mood: "wide", brow: 1, gaze: [0.4, -1] }], [bl, { mood: "sad", brow: 0.6 }]], shut: key(F, [[fl - 1, 0], [fl + 1, 1]]), live: 0, wind: key(F, [[bl, 1.3], [fl + 2, 0.15]]), k: 2, sq: 0.06 * bump(F, fl + 1, 1, 5) };
};
/** He writes it on the ground under him with one hand, and lifts the hand. */
const doomK1 = (F: number): Card => {
  const a = CUTS.k1[0], ct = b.catch, bl = b.blast, fl = b.flat;
  const f: PP = { turn: 24, legR: [22, 6], legL: [-6, -14], handR: 150 };
  const j = F > ct - 2 && F < bl ? noise(F * 2.1, 2) : 0;
  const pose = poseKey(D, F, [
    [a - 2, H(D, { ...f, lean: -9, head: -4, fingR: OPENW, fingL: OPEN }, [0.5, 0.06], [-0.46, -0.3])],
    [ct - 4, H(D, { ...f, lean: 9, head: 6, fingR: OPENW, fingL: CLAWED }, [0.66, -0.22], [-0.56, 0.0]), "snap"], // down on him
    [ct + 3, H(D, { ...f, lean: 6, head: 4, fingR: CLAWED, fingL: CLAWED }, [0.62, -0.16 + 0.02 * j], [-0.56, -0.06])],
    [bl - 2, H(D, { ...f, lean: 8, head: 6, fingR: CLAWED, fingL: CLAWED }, [0.58, -0.30], [-0.5, -0.2]), "io"],
    [bl + 1, H(D, { ...f, lean: -9, head: -9, fingR: FIST, fingL: CLAWED }, [0.52, 0.52], [-0.56, -0.24]), "snap"], // and up
    [bl + 6, H(D, { ...f, lean: -7, head: -6, fingR: FIST, fingL: CLAWED }, [0.50, 0.46], [-0.54, -0.28])],
    [fl + 4, H(D, { ...f, lean: 0, head: 6, fingR: OPEN, fingL: FIST }, [0.38, -0.36], [-0.4, -0.5]), "io"],
  ]);
  return { w: D, face: -1, pose, tr: [[0, { mood: "wide", expr: "scared", gaze: [1.2, 0.2], brow: 1 }], [ct - 5, { mood: "angry", gaze: [1.2, -0.3], brow: -1 }], [bl, { mood: "angry", expr: "shout", gaze: [1.2, 0.5], brow: -1 }], [bl + 6, { mood: "smirk", gaze: [1.1, -0.5], brow: -0.3 }]], glow: key(F, [[a, 0.7], [ct - 4, 1.1], [bl + 1, 1.35], [bl + 8, 0.8]]), live: 0, wind: key(F, [[a, 0.5], [ct, 0.9], [bl + 1, 1.5], [fl + 3, 0.6]]), k: 4 };
};
/** Out cold. Then something of the suit lifts its head. */
const blackK2 = (F: number): Node => {
  const a = CUTS.k2[0], e = CUTS.k3[0];
  const tw = bump(F, a + 13, 2, 5);
  const c: Card = { w: BL, y: 0.2, rot: 85, pose: { ...laid(BL), fingR: { c: 0.1 + 0.8 * tw, s: 0.5, t: 0.6 } }, tr: [[0, { mood: "neutral" }]], shut: 1, live: 0, wind: key(F, [[a, 0.1], [e, 1.0]]), k: 2 };
  const J = heroJoints(BL, poseOf(c, F)), bk = place(c, J.chest);
  const g = key(F, [[a + 8, 0], [e, 1]]);
  return show(F, c, g > 0.03 ? <Limb k="k2a" F={F} w={0.13} z={0.4} pts={[bk, [bk[0] - 0.1, bk[1] + 0.5 * g], [bk[0] + 0.35 * g, bk[1] + 0.8 * g], [bk[0] + 0.62 * g, bk[1] + 0.36 * g]]} /> : null);
};
/** He walks off across the front, on real steps, dusting his glove. */
const doomK2 = (F: number): Card => {
  const d = key(F, [[CUTS.k2[0] - 2, 0], [CUTS.k3[0] + 2, 0.9 / U, "lin"]]);
  const rip: Fing = { c: 0.3 + 0.25 * Math.sin(F * 0.9), s: 0.5, t: 0.6 };
  const pose = handAt(D, { ...walk(D, WALK_END + d / (STRIDE * heroHeight(D)), 1, 32), head: 8, fingR: rip }, "armR", [0.34, -0.08]);
  return { w: D, pose, tr: [[0, { mood: "smirk", gaze: [0.8, -0.6], brow: 0 }], [CUTS.k2[0] + 12, { mood: "neutral", gaze: [1.3, 0], brow: -0.3 }]], glow: 0.7, live: 0, wind: 0.9, k: 4 };
};
const limp = (lean: number, head: number, r: Pt, more: PP = {}): PP => H(BL, { ...squat(0.06, 0.1, -0.1), turn: 14, lean, head, headTurn: -12, fingR: OPEN, fingL: OPEN, ...more }, r, [-0.1, -0.76]);
/** The suit stands him up like a plank, by two limbs of its own. He is still asleep in there. */
const blackK3 = (F: number): Node => {
  const r0 = b.rise, e = r0 + 12;
  const up = key(F, [[r0, 0], [e, 1, "io"]]);
  const pose = poseKey(BL, F, [[r0 + 2, laid(BL)], [e + 3, G(BL, limp(6, 30, [0.1, -0.76])), "io"]]);
  const sway = 3 * Math.sin((F - e) * 0.5) * key(F, [[e, 0], [e + 3, 1]]);
  const c: Card = { w: BL, y: 0.2 * (1 - up), rot: 85 * (1 - up) + sway, pose, tr: [[0, { mood: "neutral" }]], shut: 1, live: 0, wind: 1.2, k: 2 };
  const J = heroJoints(BL, poseOf(c, F)), bk = place(c, [J.chest[0] - 0.04, J.chest[1] + 0.1]);
  const g = (x: number, bend: number, k: string) => <Limb key={k} k={k} F={F} pts={[bk, [bk[0] + 0.4 * (x - bk[0]), bk[1] + bend], [bk[0] + 0.85 * (x - bk[0]), bk[1] * 0.5 + bend * 0.4], [x, 0.0]]} />;
  return show(F, c, null, <>{g(-0.8, 0.2 + 0.9 * up, "k3a")}{g(-0.35, 0.15 + 0.5 * up, "k3b")}</>);
};
/** He has not seen it. */
const doomK3 = (F: number): Card => {
  const a = CUTS.k3[0];
  const rip: Fing = { c: 0.3 + 0.25 * Math.sin(F * 0.9), s: 0.5, t: 0.6 };
  const pose = poseKey(D, F, [
    [a - 2, H(D, { turn: 12, lean: 0, head: 8, fingR: rip, fingL: FIST }, [0.3, -0.12], [-0.3, -0.56])],
    [a + 8, H(D, { turn: 12, lean: -2, head: 6, fingR: rip, fingL: FIST }, [0.3, -0.1], [-0.3, -0.56])],
    [a + 14, H(D, { turn: 14, lean: -3, head: -5, headTurn: 10, fingR: FIST, fingL: FIST }, [0.26, -0.4], [-0.3, -0.56]), "io"],
  ]);
  return { w: D, pose, tr: [[0, { mood: "smirk", gaze: [0.6, -0.7], brow: 0 }], [a + 10, { mood: "smirk", gaze: [1.2, 0.2], brow: -0.4 }]], glow: 0.75, live: 0.5, wind: 0.6, k: 4 };
};
/** "You are asleep", says the finger. The fist answers. */
const doomK4 = (F: number): Card => {
  const a = CUTS.k4[0], s = b.swing;
  const tilt = Math.sin((F - a) * 0.5);
  const legs: PP = { legR: [16, 4], legL: [-12, -6] };
  const pose = poseKey(D, F, [
    [a - 2, G(D, H(D, { turn: 22, lean: 2, head: -2 + 3 * tilt, headTurn: 6, ...legs, fingR: OPEN, fingL: FIST }, [0.34, -0.2], [-0.38, -0.54]))],
    [s - 2, G(D, H(D, { turn: 22, lean: 4, head: 0, headTurn: 4, ...legs, fingR: POINT, fingL: FIST }, [0.46, 0.06], [-0.38, -0.54]))],
    [s, G(D, H(D, { turn: 22, lean: 4, head: 0, headTurn: 4, ...legs, fingR: POINT, fingL: FIST }, [0.46, 0.06], [-0.38, -0.54]))], // (still talking when it lands)
    [s + 2, G(D, H(D, { turn: 22, headTurn: -6, lean: -17, head: -27, legR: [34, 8], legL: [4, -22], fingR: OPENW, fingL: OPENW, handR: 60, handL: -150 }, [0.6, -0.42], [-0.62, 0.16])), "snap"],
    [s + 10, H(D, { turn: 22, headTurn: -6, lean: -24, head: -30, legR: [64, 24], legL: [34, -8], hipY: hip(D, 0.92), fingR: OPENW, fingL: OPENW }, [0.66, -0.2], [-0.6, 0.3]), "out"],
  ]);
  const t = key(F, [[s + 3, 0], [s + 13, 1, "lin"]]); // (the fist is seen in his face for two frames before he goes)
  return { w: D, face: -1, x: R.b2[1] / U + 3.4 * t, y: 0.9 * Math.sin(Math.PI * Math.min(1, t * 0.8)), rot: -34 * Math.min(1, t * 2), pose, tr: [[0, { mood: "neutral", expr: "suspicious", gaze: [1.2, 0.2], brow: 0.6 }], [s, { mood: "wide", expr: "ooh", gaze: [1.2, -0.4], brow: 1 }]], glow: 0.7, live: 0, wind: key(F, [[s, 0.6], [s + 2, 1.3]]), k: 5 };
};
const K4X = -0.76 / U; // (far out of an arm's reach: the suit's own arm is longer)
/** The fist the suit makes when his arm is too short: out of his glove, across the street, as big as a head by the time it lands. */
const LongFist: React.FC<{ from: Pt; to: Pt; p: number; F: number }> = ({ from, to, p, F }) => {
  if (p <= 0.02) return null;
  const e: Pt = [from[0] + (to[0] - from[0]) * p, from[1] + (to[1] - from[1]) * p];
  const n = 7, sag = 0.16 * Math.sin(Math.PI * Math.min(1, p)) + 0.05;
  const L = Array.from({ length: n }, (_, i): Pt => { const t = i / (n - 1); return [from[0] + (e[0] - from[0]) * t, from[1] + (e[1] - from[1]) * t + sag * Math.sin(Math.PI * t) + 0.03 * Math.sin(F * 1.1 + i * 1.7) * Math.sin(Math.PI * t)]; });
  const a = Math.atan2(e[1] - L[n - 2][1], e[0] - L[n - 2][0]), k = 0.7 + 0.75 * p;
  const q = (x: number, y: number): Pt => [e[0] + k * (x * Math.cos(a) - y * Math.sin(a)), e[1] + k * (x * Math.sin(a) + y * Math.cos(a))];
  const w = (t: number) => 0.075 + 0.05 * t * t + 0.012 * Math.sin(t * 14 - F * 0.9);
  const off = (d: number): Pt[] => L.map(([x, y], i): Pt => [x - Math.sin(a) * d * w(i / (n - 1)), y + Math.cos(a) * d * w(i / (n - 1))]);
  return (
    <>
      <Poly pts={brush(L, w, 3)} fill="#1F2140" ink={0.016} z={1.02} k="lfa" />
      <Poly pts={brush(off(0.45), (t) => 0.004 + 0.018 * Math.sin(Math.PI * t), 3)} fill="#8E86E0" ink={0} z={1.024} k="lfl" />
      <Poly pts={brush(off(-0.2), (t) => 0.002 + 0.009 * Math.sin(Math.PI * t), 3)} fill="#6E61DC" ink={0} z={1.024} k="lfv" />
      <Poly pts={[q(-0.26, -0.12), q(-0.27, 0.12), q(-0.12, 0.23), q(0.06, 0.24), q(0.12, 0.17), q(0.16, 0.1), q(0.12, 0.05), q(0.17, 0.0), q(0.12, -0.05), q(0.15, -0.11), q(0.10, -0.17), q(-0.08, -0.23)]} fill="#1F2140" ink={0.018} z={1.03} k="lff" />
      <Poly pts={[q(-0.2, 0.1), q(-0.1, 0.18), q(0.04, 0.19), q(0.06, 0.15), q(-0.08, 0.13)]} fill="#8E86E0" ink={0} z={1.034} k="lfh" />
      {[0.11, 0.0, -0.1].map((y, i) => <Poly key={i} pts={brush([q(-0.02, y - 0.05), q(0.05, y - 0.052), q(0.13, y - 0.05)], () => 0.009, 1)} fill="#07070F" ink={0} z={1.035} k={`lfk${i}`} />)}
      <Poly pts={oval(...q(-0.12, 0.0), 0.075 * k, 0.095 * k, 16)} fill="#F2F0FF" ink={0} z={1.034} k="lfw" />
    </>
  );
};
const blackK4 = (F: number): Card => {
  const a = CUTS.k4[0], s = b.swing;
  const pose = poseKey(BL, F, [
    [a - 2, limp(6, 30, [0.1, -0.76])],
    [s - 6, limp(-8, 34, [0.16, -0.26], { fingR: FIST })], // the suit lifts his arm for him and draws it back
    [s - 3, limp(14, 30, [0.76, 0.2], { fingR: FIST }), "snap"],
    [s + 3, limp(16, 34, [0.74, 0.2], { fingR: FIST })],
    [s + 12, limp(8, 34, [0.2, -0.7]), "io"],
  ]);
  const c: Card = { w: BL, x: K4X, pose, tr: [[0, { mood: "neutral" }]], shut: 1, live: 0, wind: 1.2, k: 3 };
  return c;
};
const fightK4 = (F: number): Node => {
  const d = doomK4(F), c = blackK4(F);
  const J = heroJoints(BL, poseOf(c, F));
  const bk = place(c, [J.chest[0] - 0.04, J.chest[1] + 0.1]);
  const wrist = place(c, J.armR.ha), el = place(c, J.armR.el), x0 = K4X;
  const g = (x: number, up: number, k: string, z = -0.05) => <Limb key={k} k={k} F={F} z={z} pts={[bk, [bk[0] + 0.42 * (x - bk[0]), bk[1] + up], [bk[0] + 0.86 * (x - bk[0]), bk[1] + 0.45 * up], [x - 0.05, 0.9], [x, 0.0]]} />;
  return (
    <>
      {show(F, d)}
      {g(x0 - 0.9, 1.35, "l1")}{g(x0 - 0.45, 0.8, "l2", -0.04)}
      {show(F, { ...c, z: 0.6 })}
      <LongFist F={F} from={joint(c, F, "armR", 0.4)} to={jawOf(doomK4(b.swing), b.swing, 0.36, 0.1)} p={key(F, [[b.swing - 5, 0], [b.swing, 1, "in"], [b.swing + 4, 1.12], [b.swing + 13, 0, "io"]])} />
      <Limb k="arm" F={F} w={0.075} z={1.02} pts={[[bk[0] + 0.1, bk[1] + 0.3], [el[0] - 0.12, el[1] + 0.34], [el[0] + 0.06, el[1] + 0.2], [el[0] + 0.12, el[1] - 0.09], [wrist[0] - 0.08, wrist[1] + 0.13], [wrist[0] + 0.0, wrist[1] - 0.1]]} />
    </>
  );
};

// ================================================================== that suit hates loud noise
const SIT: PP = { turn: 6, legR: [146, 22], legL: [-106, -74], thighK: 0.8, hipY: 0.15 }; // (both feet on the ground: measured with out/_pose.mjs)
/** Backwards through the air into a parked car: and its alarm goes off. */
const doomL1 = (F: number): Card => {
  const cr = b.crash;
  const daze = F > cr ? Math.sin((F - cr) * 0.9) * key(F, [[cr, 1], [cr + 14, 0.15]]) : 0;
  const pose = poseKey(D, F, [
    [cr - 3, H(D, { turn: 22, lean: -24, head: -30, legR: [64, 24], legL: [34, -8], hipY: hip(D, 0.92), fingR: OPENW, fingL: OPENW }, [0.66, -0.2], [-0.6, 0.3])],
    [cr, H(D, { ...SIT, lean: -8, head: -22, fingR: OPENW, fingL: OPENW }, [0.5, 0.1], [-0.5, 0.0]), "in"],
    [cr + 4, H(D, { ...SIT, lean: 4, head: 22, fingR: OPEN, fingL: OPEN }, [0.42, -0.34], [-0.42, -0.62]), "out"],
    [cr + 12, H(D, { ...SIT, lean: 0, head: 12, fingR: OPEN, fingL: OPEN }, [0.42, -0.34], [-0.42, -0.62])],
  ]);
  const t = key(F, [[cr - 1, 0], [cr, 1]]);
  return { w: D, face: -1, y: SKY, rot: -50 * (1 - t) - 6 * t, pose: { ...pose, headTurn: 10 * daze }, tr: [[0, { mood: "wide", expr: "ooh", brow: 1 }], [cr, { mood: "sad", expr: "pain", brow: 0.4 }], [cr + 8, { mood: "neutral", expr: "suspicious", gaze: [0.4 * daze, -0.4], brow: 0.5 }]], glow: key(F, [[cr, 0.7], [cr + 2, 0.15], [cr + 5, 0.6], [cr + 8, 0.25], [cr + 12, 0.6]]), live: 0, wind: key(F, [[cr, 1.3], [cr + 5, 0.3]]), k: 5, sq: 0.08 * bump(F, cr + 1, 1, 5) };
};
/** The alarm: five frames on, five off. 1 as the lamps come on, then down. */
const pulse = (F: number): number => { const p = (((F - R.on) % 10) + 10) % 10; return p < 5 ? 1 - p / 5 : 0; };
/** It cannot stand the noise: it bends him away from the car and holds its hands up against it; and every blast takes it by the knees. */
const blackL2 = (F: number): Node => {
  const a = CUTS.l2[0], p = pulse(F);
  const dn = key(F, [[a + 7, 0], [a + 13, 1, "io"]]);
  const pose = H(BL, { ...squat(0.2 + 0.05 * p + 0.2 * dn, 0.16, -0.34), turn: 20, lean: -12 - 6 * p - 5 * dn, head: 26 + 6 * p, headTurn: -14, fingR: CLAWED, fingL: CLAWED, handR: 150 }, [0.5 + 0.04 * p, 0.28 + 0.06 * p], [-0.5, -0.1 + 0.1 * p]);
  const c: Card = { w: BL, pose, tr: [[0, { mood: "sad", brow: 0.8 }]], shut: 0.55 + 0.45 * p, live: 0, wind: 0.1, k: 3 };
  const s2 = place(c, heroJoints(BL, poseOf(c, F)).armR.sh), L = 1.5 * (1 - 0.8 * p) * (1 - 0.6 * dn);
  return show(F, c, null, <Limb k="l2a" F={F} w={0.12} pts={[s2, [s2[0] + 0.3 * L, s2[1] + 0.5], [s2[0] + 0.7 * L, s2[1] + 0.6 - 0.3 * p], [s2[0] + L, s2[1] + 0.2]]} />);
};
/** On his seat against the grille. He looks at the lamp that is shouting in his ear, and at the suit, and has it. */
const doomY1 = (F: number): Card => {
  const a = CUTS.y1[0], i = b.idea;
  const sit = (lean: number, head: number, headTurn: number, r: Pt, more: PP = {}): PP => H(D, { ...SIT, lean, head, headTurn, fingR: OPEN, fingL: OPEN, ...more }, r, [-0.42, -0.62]);
  const pose = poseKey(D, F, [
    [a - 2, sit(0, 12, 0, [0.42, -0.34])],
    [a + 4, sit(-2, 10, -14, [0.42, -0.34])],
    [a + 9, sit(2, 4, 10, [0.42, -0.34])],
    [i, sit(3, 0, 8, [0.42, -0.3])],
    [i + 6, sit(5, -8, 8, [0.42, -0.22], { fingR: FIST }), "back"],
  ]);
  return { w: D, face: -1, rot: -6, pose, tr: [[0, { mood: "neutral", expr: "suspicious", gaze: [-0.9, -0.6], brow: 0.5 }], [a + 7, { mood: "neutral", gaze: [1.2, 0.1], brow: 0.2 }], [i, { mood: "wide", gaze: [1.2, 0.1], brow: 1 }], [i + 5, { mood: "smirk", gaze: [1.2, 0.1], brow: -0.7 }]], glow: key(F, [[a, 0.5], [i - 1, 0.6], [i + 1, 1.1]]), live: 0.3, wind: 0.3, k: 5 };
};
/** Up on his feet, and one long breath in. */
const doomY2 = (F: number): Card => {
  const a = CUTS.y2[0], br = b.breath, e = CUTS.y3[0];
  const t = key(F, [[br, 0], [e, 1, "io"]]);
  const pose = poseKey(D, F, [
    [a - 2, stance(D, 0.34, 12, 8, [0.36, -0.44], [-0.36, -0.46], { turn: 22, fingR: OPEN, fingL: OPEN })],
    [br, H(D, { turn: 22, lean: 2, head: 0, legR: [16, 4], legL: [-12, -6], fingR: OPEN, fingL: OPEN }, [0.34, -0.52], [-0.34, -0.54]), "io"],
    [e, H(D, { turn: 22, lean: -11, head: -16, legR: [20, 4], legL: [-14, -8], fingR: OPENW, fingL: OPENW }, [0.5, -0.08], [-0.54, -0.04]), "io"],
  ]);
  return { w: D, face: -1, pose, tr: [[0, { mood: "smirk", gaze: [1.2, 0.1], brow: -0.6 }], [br + 12, { mood: "angry", gaze: [1.2, 0.3], brow: -1 }]], glow: 0.7 + 0.4 * t, live: 0, wind: 0.4 + 0.8 * t, k: 5 };
};
/** ... while the suit comes for him, one dragged step, still flinching. */
const blackY2 = (F: number): Node => {
  const a = CUTS.y2[0], e = CUTS.y3[0], p = pulse(F);
  const d = key(F, [[a - 2, 0], [e + 2, 0.75, "lin"]]);
  const pose = handAt(BL, { ...walk(BL, WALK_END + d / (STRIDE * heroHeight(BL)), 0.7, 26), lean: 14 - 6 * p, head: 28 + 5 * p, headTurn: -12, fingR: CLAWED, fingL: OPEN }, "armR", [0.62 - 0.06 * p, -0.2]); // (the claw gropes for his chest: at shoulder height it lay over Doom's mask, seen over the suit's shoulder)
  return show(F, { w: BL, x: d, pose, tr: [[0, { mood: "sad", brow: 0.8 }]], shut: 0.6 + 0.4 * p, live: 0, wind: 0.15, k: 3 });
};
/** "DOOM!" */
const doomY3 = (F: number): Card => {
  const a = CUTS.y3[0], y = b.yell;
  const j = F >= y && F < y + 10 ? noise(F * 2.3, 5) : 0;
  const pose = poseKey(D, F, [
    [a - 2, H(D, { turn: 22, lean: -11, head: -16, legR: [20, 4], legL: [-14, -8], fingR: OPENW, fingL: OPENW }, [0.5, -0.08], [-0.54, -0.04])],
    [y - 2, H(D, { turn: 22, lean: -14, head: -20, legR: [20, 4], legL: [-14, -8], fingR: CLAW, fingL: CLAW }, [0.46, 0.06], [-0.52, 0.1])],
    [y, H(D, { ...squat(0.14, 0.34, -0.3), turn: 22, lean: 17, head: 0, fingR: CLAW, fingL: CLAW }, [0.5, -0.3], [-0.6, -0.2]), "snap"],
    [y + 10, H(D, { ...squat(0.16, 0.34, -0.3), turn: 22, lean: 19, head: 2, fingR: CLAW, fingL: CLAW }, [0.5, -0.34], [-0.62, -0.24])],
    [CUTS.y4[0] + 2, H(D, { turn: 22, lean: 4, head: -4, legR: [18, 4], legL: [-14, -6], fingR: OPEN, fingL: OPEN }, [0.4, -0.44], [-0.4, -0.5]), "io"],
  ]);
  return { w: D, face: -1, pose: { ...pose, lean: (pose.lean ?? 0) + 1.5 * j, head: (pose.head ?? 0) + 2 * j }, tr: [[0, { mood: "angry", gaze: [1.2, 0.3], brow: -1 }], [y, { mood: "angry", expr: "shout", gaze: [1.2, 0], brow: -1 }], [y + 11, { mood: "smirk", gaze: [1.2, 0.1], brow: -0.5 }]], talk: F >= y && F < y + 10 ? 1 : 0, glow: key(F, [[y - 1, 1.1], [y, 1.5], [y + 10, 1.3], [y + 14, 0.8]]), live: 0, wind: key(F, [[y - 1, 1.2], [y + 1, 1.5], [y + 12, 0.7]]), k: 5 };
};
/** It lets go of him all at once: six pieces of it, gone to the left, and a man in red in the air, wide awake. */
const spideyY4 = (F: number): Node => {
  const a = CUTS.y4[0], o = b.off, e = CUTS.c1[0];
  const w = F < o ? BL : S;
  const fl = Math.sin((F - o) * 0.9);
  const f: PP = { turn: 24, fingR: OPENW, fingL: OPENW, hipY: hip(S, 0.8) };
  const pose = poseKey(w, F, [
    [a - 2, H(w, { ...f, lean: 10, head: 26, legR: [30, 10], legL: [6, -10] }, [0.3, -0.5], [-0.2, -0.6])],
    [o, H(w, { ...f, lean: -18, head: -14, legR: [50, -10], legL: [10, -44] }, [0.6, 0.24], [-0.6, 0.3]), "snap"],
    [o + 6, H(w, { ...f, lean: 24, head: 16, legR: [74, 36], legL: [50, 10] }, [0.7, 0.1 + 0.1 * fl], [-0.24, 0.34 - 0.1 * fl]), "out"],
    [e + 2, H(w, { ...f, lean: 16, head: 6, legR: [60 + 14 * fl, 50], legL: [40 - 14 * fl, 20] }, [0.6, 0.2 + 0.14 * fl], [-0.3, 0.3 - 0.14 * fl])],
  ]);
  const c: Card = { w, x: key(F, [[o, 0], [e, -0.5, "out"]]), y: SKY + key(F, [[a - 2, 0.75], [o + 4, 1.15, "out"], [e + 2, 0.5, "in"]]), rot: key(F, [[o, 0], [o + 5, 22, "out"]]), pose, tr: [[0, { mood: "neutral" }], [o, { mood: "wide", brow: 1 }]], shut: F < o ? 1 : 0, live: 0, wind: F < o ? 0.3 : 0.6, k: 2 };
  const J = heroJoints(c.w, poseOf(c, F));
  const strips = [J.head(0, 0.3), J.chest, J.armR.el, J.armL.el, J.legR.knee, J.legL.knee].map((q, i) => {
    const t = (F - o - i * 0.6) / 7;
    if (t <= 0 || t >= 1) return null;
    const s = place(c, q), p0: Pt = [s[0] - 3.4 * t ** 1.4, s[1] + (i - 2.5) * 0.22 * t + 0.5 * t], len = 1.1 * (1 - 0.5 * t);
    return <Limb key={i} k={`y4${i}`} F={F} w={0.2 * (1 - 0.7 * t)} z={0.5} pts={[p0, [p0[0] - 0.35 * len, p0[1] + 0.12], [p0[0] - 0.7 * len, p0[1] - 0.06], [p0[0] - len, p0[1] + 0.1]]} />;
  });
  return show(F, c, <>{strips}</>);
};

// ================================================================== so Spidey goes cosmic
/** Up out of the snow, looking at his empty hands: and the stars run down over him. */
const spideyC1 = (F: number): Node => {
  const a = CUTS.c1[0], s = b.stars, sw = s + 8, e = CUTS.hk1[0];
  const w = F < sw ? S : CO;
  const pose = poseKey(w, F, [
    [a - 2, G(w, stance(w, 0.36, 14, 10, [0.3, -0.5], [-0.3, -0.5], { turn: 10, fingR: OPEN, fingL: OPEN }))],
    [a + 5, G(w, H(w, { turn: 8, lean: 2, head: 16, fingR: OPENW, fingL: OPENW }, [0.36, -0.24], [-0.36, -0.24])), "io"],
    [s + 2, G(w, H(w, { turn: 8, lean: 0, head: 14, fingR: OPENW, fingL: OPENW }, [0.38, -0.2], [-0.38, -0.2]))],
    [sw + 5, G(w, H(w, { turn: 4, lean: -2, head: -6, footR: 30, footL: 30, fingR: FIST, fingL: FIST }, [0.2, -0.6], [-0.2, -0.6])), "io"],
  ]);
  const c: Card = { w, y: SKY + key(F, [[sw, 0], [e + 2, 0.75, "io"]]), pose, tr: [[0, { mood: "sad", brow: 0.5, gaze: [0, -0.8] }], [a + 4, { mood: "wide", brow: 1, gaze: [0, -0.8] }], [sw + 3, { mood: "smirk", brow: 0, gaze: [0.4, 0.3] }]], glow: F < sw ? 0 : 1, live: 0.5, wind: 0.6, k: 2 };
  return show(F, c, F < sw ? <Ooze c={c} F={F} p={key(F, [[s, 0], [sw, 1, "lin"]])} fill="#1A1C66" k="cz" down /> : null);
};

// ================================================================== so who wins
const HOVER = SKY + 3.0;
const cosmicZ1 = (F: number): Card => {
  const a = CUTS.z1[0], e = CUTS.z2[0], j = F > a + 7 ? noise(F * 2.2, 4) : 0;
  const f: PP = { turn: 24, headTurn: 4, legR: [10, 6], legL: [-8, -2], footR: 30, footL: 30 };
  const pose = poseKey(CO, F, [
    [a - 2, H(CO, { ...f, lean: 0, head: -2, fingR: OPEN, fingL: FIST }, [0.2, -0.56], [-0.2, -0.58])],
    [a + 5, H(CO, { ...f, lean: -8, head: -4, fingR: CLAWED, fingL: FIST }, [0.34, -0.06], [-0.42, -0.3]), "io"],
    [a + 7, H(CO, { ...f, lean: 13, head: 0, fingR: OPENW, fingL: FIST, legR: [34, -16], legL: [-14, -30], handR: 120 }, [0.62, 0.20], [-0.56, -0.12]), "snap"],
    [a + 14, H(CO, { ...f, lean: 7 + j, head: 3 + 2 * j, fingR: OPENW, fingL: CLAWED, legR: [30, -20], legL: [-20, -34], handR: 120 }, [0.56 + 0.015 * j, 0.18], [-0.58, 0.0])], // it pushes him back,
    [e + 2, H(CO, { ...f, lean: 17 + j, head: -4 + 2 * j, fingR: OPENW, fingL: CLAWED, legR: [48, -40], legL: [-24, -44], handR: 120 }, [0.62 + 0.015 * j, 0.20], [-0.6, 0.12]), "io"], // and he leans into it
  ]);
  return { w: CO, x: key(F, [[a + 7, 0], [a + 14, -0.10, "io"], [e + 2, 0.06, "io"]]), y: HOVER + 0.05 * Math.sin(F * 0.3) + 0.012 * j, pose, tr: [[0, { mood: "angry", gaze: [1.2, 0.2], brow: -0.6 }], [a + 9, { mood: "wide", gaze: [1.2, 0.2], brow: 0.4 }], [a + 16, { mood: "angry", gaze: [1.2, 0.2], brow: -1 }]], glow: 1, live: 0, wind: key(F, [[a, 0.6], [a + 8, 1.3]]), k: 2 };
};
const doomZ1 = (F: number): Card => {
  const a = CUTS.z1[0], e = CUTS.z2[0], j = F > a + 7 ? noise(F * 2.2, 9) : 0;
  const cl: Fing = { c: 0.3 + 0.2 * Math.sin(F * 0.8), s: 0.8, t: 0.8 };
  const f: PP = { turn: 24, headTurn: 4, legR: [10, 6], legL: [-8, -2], footR: 30, footL: 30, handR: 150 };
  const pose = poseKey(D, F, [
    [a - 2, H(D, { ...f, lean: -2, head: 0, fingR: cl, fingL: cl }, [0.40, -0.2], [-0.42, -0.3])],
    [a + 5, H(D, { ...f, lean: -9, head: -5, fingR: CLAWED, fingL: cl }, [0.46, 0.14], [-0.52, 0.0]), "io"],
    [a + 7, H(D, { ...f, lean: 9, head: 3, fingR: OPENW, fingL: CLAWED }, [0.68, -0.16], [-0.6, 0.08]), "snap"],
    [a + 14, H(D, { ...f, lean: 11 + j, head: 4 + j, fingR: OPENW, fingL: CLAWED }, [0.70 + 0.015 * j, -0.16], [-0.6, 0.16])],
    [e + 2, H(D, { ...f, lean: 4 + j, head: -2 + j, fingR: OPENW, fingL: CLAWED, legR: [26, -14], legL: [-14, -20] }, [0.65 + 0.015 * j, -0.15], [-0.58, 0.06]), "io"],
  ]);
  return { w: D, face: -1, y: HOVER + 0.10 + 0.05 * Math.sin(F * 0.3 + 2) + 0.012 * j, pose, tr: [[0, { mood: "smirk", expr: "grin", gaze: [1.2, 0], brow: -0.4 }], [a + 8, { mood: "angry", expr: "shout", gaze: [1.2, 0], brow: -1 }]], glow: 1.3 + 0.15 * Math.sin(F * 0.7), live: 0, wind: key(F, [[a, 0.9], [a + 8, 1.5]]), k: 4 };
};
/** The last picture: Cosmic Spider-Man and a Doom full of stolen light, in from both sides, fist on fist. */
const flyerZ = (w: HeroWho, F: number, side: 1 | -1): Card => {
  const j = noise(F * 1.9, side + 3), m = b.meet;
  const f: PP = { turn: 26, headTurn: 4, lean: 6, head: -19 + 1.5 * j, hipY: hip(w, 0.8), fingR: FIST, fingL: w === D ? CLAWED : FIST, legR: [70, -20], legL: w === CO ? [-20, -44] : [-14, -70] };
  const c: Card = { w, face: side, rot: side > 0 ? -34 : 24, pose: H(w, f, w === D ? [0.7 + 0.01 * j, -0.2] : [0.72 + 0.01 * j, 0.16], w === D ? [-0.55, 0.3] : [-0.6, -0.1]), tr: [[0, { mood: "angry", expr: w === D ? "shout" : undefined, gaze: [1.3, 0], brow: -1 }]], live: 0, wind: 1, glow: 1, k: 2 };
  const p = pin(c, joint(c, F, "armR", 0.98), [m_(R.meet[0], 0)[0], m_(0, R.meet[1])[1] + SKY]);
  return { ...p, x: p.x! - side * key(F, [[CUTS.z2[0], 1.3], [m, 0, "in"]]) + (F > m ? 0.015 * noise(F * 2.9, side + 7) : 0) };
};

// ================================================================== the regular one beat up a guy who worked for Galactus (by day, somewhere else)
const SPX = -0.74, FIX = 0.9;
/** Which way the staff points (0 is to the right, 180 at Spider-Man): up behind his shoulder, over the top and down where a head was. */
const staffDeg = (F: number): number => key(F, [[CUTS.r1[0] - 2, 62], [b.staff - 4, 80], [b.staff, 180, "in"], [b.staff + 3, 185, "out"], [b.staff + 7, 181], [CUTS.r2[0] + 2, 138, "io"]]);
const staffEnds = (g: Pt, deg: number): [Pt, Pt] => { const a = (deg * Math.PI) / 180, u: Pt = [Math.cos(a), Math.sin(a)]; return [[g[0] - 0.5 * u[0], g[1] - 0.5 * u[1]], [g[0] + 1.9 * u[0], g[1] + 1.9 * u[1]]]; };
/** Firelord's staff: behind his fist, so the fist is closed on it; a flame on its end while he is burning. */
const Staff: React.FC<{ g: Pt; deg: number; F: number; lit?: number }> = ({ g, deg, F, lit = 1 }) => {
  const [p, q] = staffEnds(g, deg), fl = 0.2 + 0.03 * noise(F * 2.1, 4);
  return (
    <>
      <Poly pts={cap(p, q, 0.045, 0.045)} fill="#F2B63A" ink={0.014} z={-0.03} k="stf" />
      {lit > 0.08 ? <Poly pts={oval(q[0], q[1] + 0.06, fl * lit, fl * 1.5 * lit, 14)} fill="#FF7A1E" ink={0} z={-0.02} k="stfa" /> : null}
      {lit > 0.08 ? <Poly pts={oval(q[0], q[1] + 0.03, fl * 0.55 * lit, fl * 0.85 * lit, 12)} fill="#FFE07A" ink={0} z={-0.015} k="stfb" /> : null}
    </>
  );
};
const fireR1 = (F: number): Card => {
  const s = b.staff;
  const f: PP = { turn: 22, fingR: FIST, fingL: FIST };
  const pose = poseKey(FI, F, [
    [CUTS.r1[0] - 2, H(FI, { ...f, lean: -6, head: -4, legR: [18, 4], legL: [-12, -6] }, [0.2, 0.56], [-0.4, -0.3])],
    [s - 4, H(FI, { ...f, lean: -12, head: -6, legR: [14, 4], legL: [-16, -8] }, [0.14, 0.62], [-0.44, -0.2])],
    [s, H(FI, { ...f, lean: 16, head: 4, legR: [30, 4], legL: [-18, -24] }, [0.6, 0.24], [-0.5, -0.36]), "in"],
    [s + 3, H(FI, { ...f, lean: 20, head: 8, legR: [32, 4], legL: [-18, -26] }, [0.62, 0.18], [-0.5, -0.3]), "out"],
    [s + 7, H(FI, { ...f, lean: 18, head: 6, legR: [32, 4], legL: [-18, -26] }, [0.6, 0.2], [-0.5, -0.3])],
    [CUTS.r2[0] + 2, H(FI, { ...f, lean: 6, head: -2, legR: [26, 4], legL: [-16, -18] }, [0.4, 0.5], [-0.46, -0.34]), "io"],
  ]);
  return { w: FI, face: -1, x: FIX, pose, tr: [[0, { mood: "angry", expr: "shout", gaze: [1.2, -0.2], brow: -1 }], [s + 3, { mood: "wide", gaze: [1.2, -0.5], brow: 1 }]], live: 0, wind: 1, k: 6 };
};
// (as functions: nothing of the other takes files may be used while this file loads; the two import each other)
const DUCK = (): PP => stance(S, 0.62, 10, 4, [0.3, -0.44], [-0.36, -0.36]), COIL = (): PP => stance(S, 0.22, -5, -3, [0.14, -0.36], [-0.36, -0.28]);
/** He is not there when it comes down. */
const spideyR1 = (F: number): Card => {
  const s = b.staff;
  const pose = poseKey(S, F, [
    [CUTS.r1[0] - 2, stance(S, 0.08, 2, -6, [0.36, -0.1], [-0.34, -0.2])],
    [s - 5, stance(S, 0.1, -4, -8, [0.34, -0.06], [-0.36, -0.16])],
    [s - 2, DUCK(), "snap"],
    [s + 8, DUCK()],
    [CUTS.r2[0] + 2, COIL(), "io"],
  ]);
  const back = key(F, [[s - 5, 0], [s - 2, 1, "snap"], [s + 8, 1], [CUTS.r2[0], 0, "io"]]); // down AND back: his head is clear of the arm that holds the staff
  return { w: S, x: SPX - 0.3 * back, pose, tr: [[0, { mood: "angry", brow: -0.6, gaze: [1.2, 0.3] }], [s - 4, { mood: "wide", brow: 1, gaze: [1.2, 0.6] }], [s + 4, { mood: "angry", brow: -1, gaze: [1.2, 0.2] }]], live: 0, k: 2, wind: 0.4 };
};
const featR1 = (F: number): Node => { const f = fireR1(F); return <>{show(F, f, null, <Staff g={joint(f, F, "armR", 0.5)} deg={staffDeg(F)} F={F} />)}{show(F, { ...spideyR1(F), z: 0.6 })}</>; };
/** Three on the jaw, each one a step further in. His fire goes out, and he goes over backwards like a plank. */
const fireR2 = (F: number): Card => {
  const t = [b.beatup, b.beatup + 8, b.beatup + 16], g = b.gone;
  const f: PP = { turn: 22 };
  const hitp = (i: number): PP => H(FI, { ...f, lean: -10 - 5 * i, head: -20 - 6 * i, headTurn: -8, legR: [26 + 4 * i, 6], legL: [-4, -16 - 4 * i], fingR: OPENW, fingL: OPENW }, [0.5, -0.2 + 0.1 * i], [-0.56, 0.0 + 0.12 * i]);
  const rec = (i: number): PP => H(FI, { ...f, lean: -4 - 2 * i, head: -4, legR: [20, 4], legL: [-10, -8], fingR: OPEN, fingL: OPEN }, [0.42, -0.3], [-0.46, -0.3]);
  const fold: PP = H(FI, { ...f, ...squat(0.12, 0.24, -0.16), lean: 19, head: 12, fingR: OPENW, fingL: OPENW }, [0.36, -0.52], [-0.10, -0.60]); // the one in the ribs doubles him over
  const up: PP = H(FI, { ...f, lean: 6, head: -2, legR: [26, 4], legL: [-16, -18], fingR: FIST, fingL: FIST }, [0.4, 0.5], [-0.46, -0.34]); // the staff up for a second go
  const pose = poseKey(FI, F, [
    [CUTS.r2[0] - 2, H(FI, { ...f, lean: 9, head: 0, legR: [26, 4], legL: [-16, -18], fingR: FIST, fingL: FIST }, [0.46, 0.4], [-0.46, -0.34])],
    [CUTS.r2[0] + 2, up], [t[0], up],
    [t[0] + 2, hitp(0), "snap"], [t[0] + 6, rec(0)], [t[1], rec(0)],
    [t[1] + 2, fold, "snap"], [t[2] - 3, fold], [t[2], H(FI, { ...f, lean: 12, head: 2, legR: [26, 4], legL: [-10, -20], fingR: OPEN, fingL: OPEN }, [0.28, -0.46], [-0.30, -0.50])],
    [t[2] + 2, hitp(2), "snap"],
    [g, H(FI, { ...f, lean: -8, head: -14, legR: [8, 2], legL: [-6, -2], fingR: OPEN, fingL: OPEN }, [0.3, -0.6], [-0.3, -0.6]), "io"],
  ]);
  const x = FIX + key(F, [[t[0], 0], [t[0] + 3, 0.1, "out"], [t[1], 0.1], [t[1] + 2, 0.40, "out"], [t[2], 0.46], [t[2] + 4, 0.66, "out"]]);
  const fall = key(F, [[g, 0], [g + 7, 1, "in"]]);
  return { w: FI, face: -1, x, y: 0.16 * fall, rot: -82 * fall, pose, tr: [[0, { mood: "wide", gaze: [1.2, -0.5], brow: 1 }], [t[0], { mood: "sad", expr: "pain", brow: 0.6 }], [t[1], { mood: "wide", expr: "ooh", brow: 1 }], [t[2], { mood: "sad", expr: "pain", brow: 1 }]], shut: key(F, [[t[2] + 2, 0], [t[2] + 4, 1]]), hold: key(F, [[t[2] + 1, 0], [g + 3, 1]]), live: 0, wind: key(F, [[t[2], 1], [g, 0.2]]), k: 6, sq: 0.06 * bump(F, g + 8, 1, 5) };
};
const spideyR2 = (F: number): Card => {
  const t = [b.beatup, b.beatup + 8, b.beatup + 16], g = b.gone;
  const xs = (f: number) => key(f, [[t[0] - 4, SPX], [t[0], -0.45, "out"], [t[1] - 3, -0.45], [t[1], -0.33, "out"], [t[2] - 3, -0.33], [t[2], -0.06, "out"]]);
  const at = (f: number): Card => ({ w: S, x: xs(f), pose: {}, tr: [[0, { mood: "angry" }]], live: 0 });
  const jaw = (i: number): Pt => { // the jaw; the ribs, with the other fist; and up under the chin
    const f = fireR2(t[i]);
    if (i !== 1) return jawOf(f, t[i], 0.15, i ? 0.0 : 0.12);
    const q = place(f, heroJoints(FI, poseOf(f, t[i])).chest);
    return [q[0] - 0.20, q[1] - 0.12];
  };
  const pose = poseKey(S, F, [
    [b.staff + 8, DUCK()],
    [CUTS.r2[0] + 2, COIL(), "io"],
    [t[0], hitR(S, at(t[0]), jaw(0), 0.1, 14), "snap"], [t[0] + 2, hitR(S, at(t[0]), jaw(0), 0.1, 15)],
    [t[1] - 3, stance(S, 0.18, 0, 0, [0.38, -0.06], [-0.44, -0.12], { turn: 20 })], // the other fist drawn back
    [t[1], hitL(S, at(t[1]), jaw(1), 0.12, 14), "snap"], [t[1] + 2, hitL(S, at(t[1]), jaw(1), 0.12, 16)],
    [t[2] - 4, stance(S, 0.44, 8, 4, [0.10, -0.60], [-0.20, -0.20], { turn: 34 })], // the big one: down into his knees first
    [t[2], hitR(S, at(t[2]), jaw(2), -0.02, 10), "snap"], [t[2] + 3, G(S, stance(S, -0.02, 2, -14, [0.52, 0.56], [-0.40, -0.34]))], // and right through
    [g + 4, stance(S, 0.06, 2, 12, [0.4, -0.02], [-0.2, -0.7], { fingR: OPEN, fingL: OPEN }), "io"], // he looks at his own hand
    [g + 9, stance(S, 0.06, 2, 12, [0.4, 0.0], [-0.2, -0.7], { fingL: OPEN })],
    [CUTS.r3[0] + 2, stance(S, 0.04, 0, -8, [0.36, -0.06], [-0.2, -0.7], { fingL: OPEN }), "io"],
  ]);
  return { w: S, x: xs(F), pose, tr: [[0, { mood: "angry", brow: -1, gaze: [1.2, 0.2] }], [g + 2, { mood: "wide", brow: 1, gaze: [0.9, -0.5] }], [g + 11, { mood: "wide", brow: 1, gaze: [0.6, 0.9] }]], live: 0, k: 2, wind: 0.4 };
};
const featR2 = (F: number): Node => {
  const f = fireR2(F), t0 = b.beatup, d0 = staffDeg(t0);
  const g0 = joint(fireR2(t0), t0, "armR", 0.5), drop = key(F, [[t0, 0], [t0 + 7, 1, "in"]]); // the staff: in his hand until the first one lands, then it falls where it was
  const g: Pt = F < t0 ? joint(f, F, "armR", 0.5) : [g0[0] - 0.3 * drop, g0[1] + (0.05 - g0[1]) * drop];
  return <>{show(F, f, null, <Staff g={g} deg={F < t0 ? staffDeg(F) : d0 + (180 - d0) * drop + 8 * bump(F, t0 + 8, 1, 4)} F={F} lit={1 - key(F, [[t0 + 4, 0], [t0 + 12, 1]])} />)}{show(F, { ...spideyR2(F), z: 0.6 })}</>;
};
/** He looks at his fist. Then he sees who the guy worked for. He starts to point, and thinks better of it. */
const spideyR3 = (F: number): Card => {
  const a = CUTS.r3[0], l = b.looks;
  const dn = squat(0.1, 0.1, -0.1);
  const pose = poseKey(S, F, [
    [a - 2, H(S, { turn: 4, lean: 2, head: 14, fingR: FIST, fingL: OPEN }, [0.36, -0.06], [-0.16, -0.72])],
    [l - 1, H(S, { turn: 4, lean: 2, head: 12, fingR: OPEN, fingL: OPEN }, [0.38, -0.04], [-0.16, -0.72])],
    [l + 6, H(S, { turn: 2, lean: -3, head: -28, fingR: OPEN, fingL: OPEN }, [0.34, -0.2], [-0.16, -0.72]), "io"],
    [l + 11, H(S, { ...dn, turn: 2, lean: -4, head: -30, fingR: OPEN, fingL: OPEN }, [0.18, -0.72], [-0.16, -0.74]), "io"],
    [l + 15, H(S, { ...dn, turn: 2, lean: -4, head: -30, fingR: POINT, fingL: OPEN }, [0.4, 0.34], [-0.16, -0.74]), "back"],
    [CUTS.f1[0] + 2, H(S, { ...squat(0.12, 0.1, -0.1), turn: 2, lean: -3, head: -28, fingR: OPEN, fingL: OPEN }, [0.24, -0.6], [-0.16, -0.74]), "io"],
  ]);
  return { w: S, pose, tr: [[0, { mood: "wide", brow: 1, gaze: [0.6, -0.6] }], [l, { mood: "wide", brow: 1, gaze: [0.2, 1] }]], live: 0.3, k: 2 };
};
const fireR3 = (F: number): Card => {
  const tw = bump(F, b.looks + 9, 3, 6);
  return { w: FI, face: -1, y: 0.16, rot: -82, pose: H(FI, { turn: 22, lean: -8, head: -14, legR: [8, 2], legL: [-6, -2], fingR: OPEN, fingL: OPEN }, [0.3 + 0.1 * tw, -0.6 + 0.5 * tw], [-0.3, -0.6]), tr: [[0, { mood: "sad" }]], shut: 1, hold: 1, live: 0, wind: 0.1, k: 6 };
};
const GA: HeroWho = "galactusfar";
/** Galactus (the card is made eighty times a man in the shot list): he looks down the street, and then down at him. */
const galR3 = (F: number): Card => {
  const l = b.looks;
  const pose = poseKey(GA, F, [
    [l - 2, H(GA, { turn: 4, lean: 0, head: -2, fingR: FIST, fingL: FIST }, [0.2, -0.66], [-0.2, -0.66])],
    [l + 9, H(GA, { turn: 4, lean: 2, head: 15, fingR: FIST, fingL: FIST }, [0.2, -0.66], [-0.2, -0.66]), "io"],
    [CUTS.f1[0] + 2, H(GA, { turn: 4, lean: 3, head: 17, fingR: FIST, fingL: FIST }, [0.36, -0.3], [-0.2, -0.66]), "io"],
  ]);
  return { w: GA, pose, tr: [[0, { mood: "neutral", brow: -0.4 }], [l + 6, { mood: "angry", gaze: [0, -1], brow: -1 }]], live: 0, k: 8 };
};

// ================================================================== last time, one punch put the Hulk in orbit
const HX = 1.23, CX = -0.41;
/** One fist up over him, and down. It never gets there. */
const hulkHK1 = (F: number): Card => {
  const a = CUTS.hk1[0], u = b.upper, e = CUTS.hk2[0];
  const f: PP = { turn: 22, fingR: FIST, fingL: FIST };
  const pose = poseKey(HK, F, [
    [a - 2, G(HK, H(HK, { ...f, ...squat(0.1, 0.3, -0.3), lean: 6, head: 4 }, [0.4, -0.2], [-0.44, -0.24]))],
    [a + 10, G(HK, H(HK, { ...f, ...squat(0.06, 0.3, -0.3), lean: -14, head: -8 }, [0.12, 0.8], [-0.52, -0.1])), "io"],
    [u - 5, G(HK, H(HK, { ...f, ...squat(0.04, 0.3, -0.3), lean: -17, head: -10 }, [0.1, 0.84], [-0.56, -0.02]))],
    [u - 1, G(HK, H(HK, { ...f, ...squat(0.2, 0.34, -0.3), lean: 16, head: 8 }, [0.62, 0.3], [-0.6, -0.06])), "in"],
    [u + 1, H(HK, { turn: 22, lean: -18, head: -34, legR: [14, 26], legL: [-8, 14], hipY: hip(HK, 1.05), fingR: OPENW, fingL: OPENW }, [0.56, -0.2], [-0.56, -0.24]), "snap"],
    [e + 2, H(HK, { turn: 22, lean: -22, head: -36, legR: [10, 34], legL: [-10, 20], hipY: hip(HK, 1.05), fingR: OPENW, fingL: OPENW }, [0.5, -0.5], [-0.5, -0.5])],
  ]);
  const up = key(F, [[u, 0], [e + 2, 1, "lin"]]);
  return { w: HK, face: -1, x: HX + 0.4 * up, y: SKY + 8.5 * up, rot: -14 * up, pose, tr: [[0, { mood: "angry", expr: "shout", gaze: [1, -0.6], brow: -1 }], [u, { mood: "wide", expr: "ooh", brow: 1 }]], talk: F < u - 5 ? 0.8 : 0, live: 0, k: 7 };
};
const HIPS: Pt = [-0.07, -0.56], HIPR: Pt = [0.07, -0.56];
/** A hand on his hip. He does not even look up until it is nearly on him; then one, from the knees. */
const cosmicHK1 = (F: number): Card => {
  const a = CUTS.hk1[0], u = b.upper, e = CUTS.hk2[0];
  const f: PP = { turn: 14, fingL: FIST };
  const air: PP = { legR: [10, 8], legL: [-8, 2], footR: 30, footL: 30, hipY: hip(CO, 0.78) };
  const keys: Key<PP>[] = [
    [a - 2, G(CO, H(CO, { ...f, lean: 0, head: 6, fingR: OPEN }, [0.14, -0.74], HIPS))],
    [u - 4, G(CO, H(CO, { ...f, lean: 0, head: -12, fingR: OPEN }, [0.14, -0.74], HIPS)), "io"],
    [u - 2, G(CO, H(CO, { ...f, ...squat(0.16, 0.14, -0.14), lean: 6, head: -14, fingR: FIST }, [0.22, -0.4], HIPS))],
    [u, H(CO, { ...f, ...air, lean: 5, head: -22, fingR: FIST }, [0.6, 0.3], HIPS), "snap"],
    [u + 4, H(CO, { ...f, ...air, lean: 4, head: -26, fingR: FIST }, [0.42, 0.8], HIPS), "out"],
    [e + 2, H(CO, { ...f, ...air, lean: 0, head: -28, fingR: FIST }, [0.4, 0.76], HIPS)],
  ];
  const c0: Card = { w: CO, x: CX, y: SKY, pose: poseKey(CO, F, keys), tr: [[0, { mood: "neutral", gaze: [0.2, -0.3], brow: 0 }], [u - 4, { mood: "neutral", gaze: [0.9, 1], brow: 0.4 }], [u, { mood: "angry", gaze: [0.9, 1], brow: -1 }], [u + 6, { mood: "smirk", gaze: [0.6, 1], brow: 0 }]], glow: 1, live: 0, wind: 0.6, k: 2 };
  // up with the blow: the fist is on his chin as it lands, and he stays up there
  const chin = jawOf(hulkHK1(u - 1), u - 1, 0.12, 0.04), fist = joint({ ...c0, pose: poseKey(CO, u, keys) }, u, "armR", 0.95);
  const w = key(F, [[u - 2, 0], [u, 1, "in"]]), rise = key(F, [[u, 0], [u + 4, 0.7, "out"], [e + 2, 0.55]]);
  return { ...c0, x: CX + w * (chin[0] - fist[0]), y: SKY + w * Math.max(0, chin[1] - fist[1]) + rise };
};
const featHK1 = (F: number): Node => <>{show(F, hulkHK1(F))}{show(F, { ...cosmicHK1(F), z: 0.6 })}</>;
/** Up, over and over, until he is a point of light. */
const hulkHK2 = (F: number): Node => {
  const a = CUTS.hk2[0], e = CUTS.hk3[0];
  const c0: Card = { w: HK, face: -1, pose: H(HK, { turn: 22, lean: -22, head: -36, legR: [10, 34], legL: [-10, 20], hipY: hip(HK, 1.05), fingR: OPENW, fingL: OPENW }, [0.5, -0.5], [-0.5, -0.5]), tr: [[0, { mood: "wide", expr: "ooh", brow: 1 }]], live: 0, k: 7 };
  const hp = hipsOf(c0, F), at = place(c0, hp);
  // (from the third frame before the cut on he IS the star)
  const star = <Twinkle at={[0, SKY]} r={key(F, [[e - 5, 0], [e - 2, 6.2, "out"], [e + 1, 5]])} k="tw" fat={1.35} />;
  return F >= e - 3 ? <>{star}</> : show(F, spin({ ...c0, x: -at[0], y: SKY - at[1] }, hp, -14 - 28 * (F - a)), star);
};
const cosmicHK2 = (F: number): Card => {
  const a = CUTS.hk2[0];
  const f: PP = { turn: 14, fingL: FIST, legR: [8, 6], legL: [-6, 2], footR: 30, footL: 30, hipY: hip(CO, 0.78) };
  const pose = poseKey(CO, F, [
    [a - 2, H(CO, { ...f, lean: 4, head: -26, fingR: FIST }, [0.4, 0.76], HIPS)],
    [a + 8, H(CO, { ...f, lean: 0, head: -30, fingR: OPEN }, [0.3, -0.5], HIPS), "io"],
    [a + 14, H(CO, { ...f, lean: -2, head: -32, fingR: OPEN }, [0.16, -0.72], HIPS)],
  ]);
  return { w: CO, y: SKY + key(F, [[a, 0.9], [a + 14, 0.35, "io"]]), pose, tr: [[0, { mood: "smirk", gaze: [0.5, 1], brow: 0 }]], glow: 1, live: 0, wind: 0.6, k: 2 };
};
/** In orbit: he comes to a stop the wrong way up, and looks about for the street. */
const hulkHK3 = (F: number): Card => {
  const a = CUTS.hk3[0], o = b.orbit;
  const look = Math.sin((F - o) * 0.32);
  const f: PP = { hipY: hip(HK, 1.05) };
  const pose = poseKey(HK, F, [
    [a - 2, H(HK, { ...f, turn: 10, lean: -10, head: -20, legR: [10, 30], legL: [-10, 16], fingR: OPENW, fingL: OPENW }, [0.5, -0.5], [-0.5, -0.5])],
    [o + 3, H(HK, { ...f, turn: 6, lean: 0, head: 4, legR: [14, 20], legL: [-12, 26], fingR: OPEN, fingL: OPEN }, [0.4, -0.4], [-0.4, -0.4]), "io"],
    [o + 9, H(HK, { ...f, turn: 6, lean: 0, head: 0, legR: [16, 24], legL: [-14, 30], fingR: OPENW, fingL: OPENW }, [0.56, -0.06], [-0.56, -0.02]), "back"],
  ]);
  const c0: Card = { w: HK, pose: { ...pose, headTurn: F > o ? 16 * look : 0 }, tr: [[0, { mood: "wide", expr: "ooh", brow: 1 }], [o + 2, { mood: "neutral", expr: "suspicious", gaze: [look, 0], brow: 0.8 }], [o + 9, { mood: "sad", brow: 1, gaze: [0, 0] }]], live: 0, k: 7 };
  const hp = hipsOf(c0, F);
  const y = SKY + key(F, [[a - 2, -7], [o, 0, "out"]]) + 0.012 * Math.max(0, F - o);
  return spin({ ...c0, x: -hp[0], y: y - hp[1] }, hp, key(F, [[a - 2, -200], [o, 150, "out"], [CUTS.fn1[0] + 2, 196, "lin"]]));
};

// ================================================================== "Finally."
const doomFN1 = (F: number): Card => {
  const a = CUTS.fn1[0], fl = b.flare;
  const pose = poseKey(D, F, [
    [a - 2, H(D, { turn: 16, lean: 4, head: -4, fingR: OPEN, fingL: FIST }, [0.34, -0.5], [-0.36, -0.54])],
    [fl, H(D, { turn: 16, lean: 2, head: -10, fingR: OPEN, fingL: FIST }, [0.34, -0.5], [-0.36, -0.54]), "io"],
    [fl + 6, H(D, { turn: 16, lean: -2, head: -15, fingR: OPENW, fingL: FIST }, [0.36, -0.44], [-0.36, -0.54]), "back"],
  ]);
  return { w: D, face: -1, pose, tr: [[0, { mood: "neutral", expr: "suspicious", gaze: [1.1, 0.7], brow: -0.4 }], [fl, { mood: "wide", gaze: [1.1, 0.8], brow: 1 }], [fl + 7, { mood: "smirk", expr: "grin", gaze: [1.1, 0.8], brow: -0.5 }]], glow: key(F, [[fl - 1, 0.6], [fl + 2, 1.3, "out"]]), live: 0.4, wind: key(F, [[fl, 0.4], [fl + 4, 1]]), k: 5 };
};
const doomFN2 = (F: number): Card => {
  const a = CUTS.fn2[0], sp = say(F, c_.fin, c_.fin + 15);
  const pose = poseKey(D, F, [
    [a - 2, H(D, { turn: 16, lean: -2, head: -15, fingR: OPENW, fingL: FIST }, [0.36, -0.44], [-0.36, -0.54])],
    [a + 7, H(D, { turn: 16, lean: -6, head: -16, fingR: OPENW, fingL: OPENW }, [0.56, -0.06], [-0.56, -0.02]), "back"],
    [a + 15, H(D, { turn: 16, lean: -5, head: -12, fingR: OPENW, fingL: OPENW }, [0.54, -0.1], [-0.54, -0.06])],
    [CUTS.s1[0] + 2, H(D, { turn: 16, lean: -2, head: -8, fingR: CLAW, fingL: CLAW }, [0.5, -0.16], [-0.5, -0.12]), "io"],
  ]);
  return { w: D, face: -1, pose: { ...pose, head: (pose.head ?? 0) + 4 * sp.beat, lean: (pose.lean ?? 0) + 1.5 * sp.open }, tr: [[0, { mood: "smirk", expr: "grin", gaze: [1.1, 0.8], brow: -0.5 }]], talk: sp.open, glow: 1.1 + 0.2 * sp.open, live: 0.3, wind: 1.1, k: 5 };
};

// ================================================================== he has stolen cosmic power before: from the Silver Surfer, and from Galactus
/** In the tube, fists on the glass, until the light over him comes on. */
const surferS1 = (F: number): Card => {
  const on = c_.stole + 6, weak = on + 12, e = CUTS.s2[0] + 2;
  const amp = key(F, [[on - 1, 1], [on + 2, 0]]);
  const beat = (o: number) => Math.max(0, Math.sin(((F + o) / 9) * 2 * Math.PI)) * amp;
  const r = beat(0), l = beat(4.5), dn = key(F, [[weak, 0], [e, 1, "io"]]);
  const w: HeroWho = F < weak ? "surfer" : "surfer1";
  const fg = amp > 0.5 ? FIST : FLAT;
  const pose = H(w, { ...squat(0.1 * dn, 0.1, -0.1), turn: 0, lean: 3 * (r - l), head: key(F, [[on - 1, 0], [on + 3, -18, "out"], [weak, -14], [e, 6, "io"]]) + 4 * (l - r), fingR: fg, fingL: fg, handR: 178, handL: -178 }, [0.32, 0.16 + 0.24 * r - 0.2 * dn], [-0.32, 0.16 + 0.24 * l - 0.26 * dn]);
  return { w, pose, tr: [[0, { mood: "angry", expr: "shout", brow: -1 }], [on, { mood: "wide", gaze: [0, 1], brow: 1 }], [weak, { mood: "sad", expr: "pain", gaze: [0, 0.4], brow: 0.8 }]], live: 0, k: 9 };
};
const surferS2 = (F: number): Card => {
  const a = CUTS.s2[0];
  const w: HeroWho = F < a + 8 ? "surfer1" : F < a + 18 ? "surfer2" : "surfer3";
  const dn = key(F, [[a - 2, 0], [a + 22, 1, "io"]]);
  const pose = H(w, { ...squat(0.1 + 0.34 * dn, 0.14, -0.06), turn: 0, lean: -3 * dn, head: -6 - 26 * dn, fingR: FLAT, fingL: FLAT, handR: 178 - 110 * dn, handL: -178 + 110 * dn }, [0.32, -0.04 - 0.3 * dn], [-0.32, -0.1 - 0.34 * dn]);
  return { w, pose, tr: [[0, { mood: "sad", expr: "pain", brow: 0.8 }]], shut: key(F, [[a + 16, 0], [a + 22, 1]]), live: 0, k: 9 };
};
/** Both hands up into what comes out of the tube: it is his now. */
const doomS2 = (F: number): Card => {
  const a = CUTS.s2[0], e = CUTS.s3[0];
  const t = key(F, [[a - 2, 0], [e, 1, "lin"]]);
  const j = noise(F * 1.7, 6), laugh = F > a + 14 ? Math.sin((F - a) * 1.25) : 0;
  const pose = poseKey(D, F, [
    [a - 3, H(D, { turn: 22, lean: 2, head: -8, legR: [16, 4], legL: [-12, -6], fingR: OPENW, fingL: OPENW }, [0.55, 0.5], [-0.3, 0.55])],
    [a + 12, H(D, { turn: 22, lean: -5, head: -14, legR: [18, 4], legL: [-14, -8], fingR: CLAW, fingL: CLAW }, [0.54, 0.52], [-0.32, 0.56]), "io"],
    [a + 20, H(D, { turn: 22, lean: -9, head: -19, legR: [20, 4], legL: [-14, -8], fingR: FIST, fingL: FIST }, [0.5, 0.5], [-0.34, 0.54]), "io"],
    [e + 2, H(D, { turn: 22, lean: -10, head: -20, legR: [20, 4], legL: [-14, -8], fingR: FIST, fingL: FIST }, [0.5, 0.5], [-0.34, 0.54])],
  ]);
  return { w: D, pose: { ...pose, lean: (pose.lean ?? 0) + 0.8 * j + 1.6 * laugh, head: (pose.head ?? 0) + 1.5 * laugh }, tr: [[0, { mood: "angry", expr: "grit", gaze: [1, 0.8], brow: -1 }], [a + 10, { mood: "smirk", expr: "grin", gaze: [1, 0.8], brow: -0.6 }], [a + 18, { mood: "smirk", expr: "laugh", gaze: [0.6, 1], brow: -0.3 }]], glow: 0.6 + 0.7 * t, live: 0, wind: 0.5 + 0.8 * t, k: 5 };
};
/** ... and off on the man's own board, which he cannot ride. */
const doomS3 = (F: number): Node => {
  const a = CUTS.s3[0];
  const wob = Math.sin((F - a) * 0.42 + 1), slip = bump(F, a + 16, 4, 6), sw = Math.sin((F - a) * 0.45);
  const pose = H(D, { ...squat(0.22 + 0.06 * slip, 0.32, -0.3), turn: 30, lean: 6 * wob - 12 * slip, head: -4 - 6 * slip, fingR: OPENW, fingL: OPENW }, [0.55, 0.1 + 0.28 * sw + 0.3 * slip], [-0.55, 0.1 - 0.28 * sw + 0.34 * slip]);
  const c: Card = { w: D, y: SKY, rot: 9 * wob - 14 * slip, pose, tr: [[0, { mood: "wide", expr: "ooh", gaze: [1, -0.3], brow: 1 }], [a + 8, { mood: "smirk", expr: "grin", gaze: [1.2, 0], brow: -0.4 }], [a + 14, { mood: "wide", expr: "scared", gaze: [0.6, -0.8], brow: 1 }], [a + 22, { mood: "smirk", expr: "grin", gaze: [1.2, 0.2], brow: -0.5 }]], glow: 1.2, live: 0, wind: 1.4, k: 5 };
  return show(F, c, null, <Board c={c} k="brd" />);
};
/** A small man on a board, with one hand up at Galactus: and it is coming out of Galactus. */
const doomS4c = (F: number): Card => {
  const a = CUTS.s4[0], e = CUTS.x1[0];
  const t = key(F, [[a - 2, 0], [e, 1, "lin"]]), laugh = F > a + 16 ? Math.sin((F - a) * 1.25) : 0;
  const pose = poseKey(D, F, [
    [a - 3, H(D, { ...squat(0.12, 0.3, -0.26), turn: 26, lean: 4, head: -16, fingR: OPENW, fingL: FIST, handR: 150 }, [0.5, 0.62], [-0.4, -0.3])],
    [a + 14, H(D, { ...squat(0.08, 0.3, -0.26), turn: 26, lean: 0, head: -20, fingR: CLAW, fingL: FIST, handR: 150 }, [0.52, 0.64], [-0.44, -0.2]), "io"],
    [e + 2, H(D, { ...squat(0.04, 0.3, -0.26), turn: 26, lean: -5, head: -24, fingR: FIST, fingL: CLAW }, [0.48, 0.66], [-0.5, 0.2]), "io"],
  ]);
  return { w: D, y: SKY + 0.08 * Math.sin(F * 0.3), rot: 3 * Math.sin(F * 0.21), pose: { ...pose, lean: (pose.lean ?? 0) + 1.6 * laugh }, tr: [[0, { mood: "angry", expr: "grit", gaze: [1, 1], brow: -1 }], [a + 12, { mood: "smirk", expr: "grin", gaze: [1, 1], brow: -0.5 }], [a + 20, { mood: "smirk", expr: "laugh", gaze: [1, 1], brow: -0.3 }]], glow: 0.8 + 0.6 * t, live: 0, wind: 1.1, k: 5 };
};
const doomS4 = (F: number): Node => { const c = doomS4c(F); return show(F, c, null, <Board c={c} k="brd4" />); };
/** He glares down at the little thing; then he feels it going, and has nothing to say. */
const galS4 = (F: number): Card => {
  const a = CUTS.s4[0], e = CUTS.x1[0];
  const pose = poseKey(GA, F, [
    [a - 2, H(GA, { turn: 6, lean: 2, head: 16, headTurn: -10, fingR: FIST, fingL: FIST }, [0.3, -0.4], [-0.2, -0.66])],
    [a + 11, H(GA, { turn: 6, lean: 3, head: 18, headTurn: -10, fingR: POINT, fingL: FIST }, [0.44, -0.14], [-0.2, -0.66]), "io"],
    [a + 15, H(GA, { turn: 6, lean: -4, head: 8, headTurn: -8, fingR: OPENW, fingL: OPENW }, [0.4, -0.24], [-0.3, -0.5]), "back"],
    [e + 2, H(GA, { turn: 6, lean: 6, head: 26, headTurn: -6, fingR: OPEN, fingL: OPEN }, [0.24, -0.66], [-0.22, -0.68]), "io"],
  ]);
  return { w: GA, pose, tr: [[0, { mood: "angry", gaze: [-0.8, -0.8], brow: -1 }], [a + 12, { mood: "wide", gaze: [-0.8, -0.8], brow: 1 }], [a + 20, { mood: "sad", gaze: [-0.4, -0.9], brow: 0.8 }]], shut: key(F, [[a + 22, 0], [e, 0.6]]), live: 0, k: 8 };
};

// ================================================================== except he tried it on Spider-Man once, and the machine blew up in his face
/** In the same tube, fists on his hips. He looks it over, and knocks on the glass. */
const cosmicX1 = (F: number): Card => {
  const a = CUTS.x1[0], t = b.tap;
  const st = (head: number, headTurn: number, r: Pt, more: PP = {}): PP => H(CO, { turn: 4, lean: 0, head, headTurn, fingR: FIST, fingL: FIST, ...more }, r, HIPS);
  const kn: PP = { turn: 6, lean: 3, fingR: POINT };
  const pose = poseKey(CO, F, [
    [a - 2, st(0, -16, HIPR)],
    [a + 7, st(-4, 16, HIPR), "io"],
    [a + 13, st(-16, 0, HIPR), "io"],
    [t - 2, st(2, 12, [0.4, 0.16], kn), "io"],
    [t, st(2, 14, [0.52, 0.16], kn), "snap"], [t + 2, st(2, 12, [0.42, 0.16], kn)],
    [t + 6, st(2, 14, [0.52, 0.16], kn), "snap"], [t + 8, st(4, 16, [0.42, 0.16], kn)],
    [CUTS.x2[0] + 2, st(6, 18, [0.4, 0.12], kn)],
  ]);
  return { w: CO, pose, tr: [[0, { mood: "neutral", gaze: [-1, 0.2], brow: 0.3 }], [a + 6, { mood: "neutral", gaze: [1, 0.2], brow: 0.3 }], [a + 12, { mood: "neutral", gaze: [0, 1], brow: 0.5 }], [t - 2, { mood: "smirk", gaze: [1.1, 0.1], brow: 0.2 }]], glow: 1, live: 0.3, wind: 0.5, k: 2 };
};
/** At the lever: a look back over his shoulder at what he has caught, and down it goes. */
const doomX2 = (F: number): Card => {
  const a = CUTS.x2[0], l = b.pull;
  const ang = key(F, [[l - 4, 0.3], [l, -0.95], [l + 3, -0.85]]);
  const top: Pt = [(R.lever[0] + R.lever[2] * Math.sin(ang) - AT["x2-doom"][0]) / U, (R.lever[1] + R.lever[2] * Math.cos(ang)) / U];
  const k = key(F, [[l - 4, 0], [l, 1]]);
  const rip: Fing = { c: 0.3 + 0.3 * Math.sin(F * 0.9), s: 0.6, t: 0.7 };
  const base: PP = { turn: 26, lean: -4 + 17 * k, head: 2 - 3 * k, legR: [16 + 8 * k, 4], legL: [-14 - 6 * k, -4 - 8 * k], fingR: F < l - 5 ? rip : FIST, fingL: CLAW, headTurn: key(F, [[a + 3, 0], [a + 8, -22, "io"], [l - 7, -22], [l - 4, 0, "io"], [l + 4, 0], [l + 9, -24, "io"]]) };
  const hover = key(F, [[a - 2, 0.34], [l - 5, 0.3], [l - 4, 0]]);
  return { w: D, face: -1, pose: palm(D, H(D, base, [0.4, -0.3], [-0.44, 0.06 + 0.2 * k]), [-top[0], top[1] + hover], "armR", 0.09), tr: [[0, { mood: "smirk", expr: "grin", gaze: [1, -0.5], brow: -0.4 }], [a + 5, { mood: "smirk", expr: "grin", gaze: [-1.2, 0.2], brow: -0.6 }], [l - 5, { mood: "angry", gaze: [1, -0.5], brow: -1 }], [l + 6, { mood: "smirk", expr: "grin", gaze: [-1.2, 0.2], brow: -0.3 }]], glow: key(F, [[l, 0.7], [l + 8, 1.1]]), live: 0, wind: key(F, [[l - 1, 0.4], [l + 2, 1]]), k: 5 };
};
/** Glass that gives: straight splinters out of one spot, forks off them, and short pieces of rings from one to the next. */
const CRACK: { d: number; pts: Pt[]; w: number }[] = (() => {
  const r = (n: number) => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
  const N = 10, out: { d: number; pts: Pt[]; w: number }[] = [], on: Pt[][] = [];
  const rad = [0, 0.1, 0.24, 0.42, 0.66, 0.98];
  for (let i = 0; i < N; i++) {
    const g = ((i + 0.6 * (r(i) - 0.5)) / N) * 2 * Math.PI, m = Math.cos(g) < -0.3 && Math.sin(g) > 0.2 ? 3 : 4 + Math.round(r(i + 40)); // (short toward his face)
    on[i] = rad.slice(0, m + 1).map((q, k): Pt => { const a = g + (k ? (r(i * 9 + k) - 0.5) * 0.34 : 0); return [q * Math.cos(a), q * Math.sin(a)]; });
    for (let k = 0; k < m; k++) out.push({ d: rad[k], pts: [on[i][k], on[i][k + 1]], w: 0.0125 - 0.0022 * k });
    const f = on[i][m - 1], a = Math.atan2(f[1], f[0]) + (r(i + 70) > 0.5 ? 0.55 : -0.55);
    out.push({ d: rad[m - 1], pts: [f, [f[0] + 0.2 * Math.cos(a), f[1] + 0.2 * Math.sin(a)]], w: 0.006 });
  }
  for (let i = 0; i < N; i++) for (const k of [1, 2, 3]) {
    const p = on[i][k], q = on[(i + 1) % N][k];
    if (p && q && r(i * 5 + k * 31) > 0.25 * k - 0.1) out.push({ d: rad[k] + 0.05, pts: [p, q], w: 0.0065 });
  }
  return out;
})();
/** The glass goes, as far as `g` (0..1). */
const Cracks: React.FC<{ o: Pt; g: number }> = ({ o, g }) => (
  <>
    {CRACK.map(({ d, pts: [p, q], w }, i) => {
      const f = Math.min(1, (g * 1.1 - d) / 0.12);
      return f > 0.05 ? <Poly key={i} pts={brush([[o[0] + p[0], o[1] + p[1]], [o[0] + p[0] + (q[0] - p[0]) * f, o[1] + p[1] + (q[1] - p[1]) * f]], (t) => w * (1 - 0.45 * t), 0)} fill="#F4FAFF" ink={0} z={0.8} k={`ck${i}`} /> : null;
    })}
  </>
);
/** It is pulling at him, and he watches the glass give instead. He shrugs. */
const cosmicW1 = (F: number): Node => {
  const a = CUTS.w1[0], cr = b.crack;
  const st = (lean: number, head: number, headTurn: number, r: Pt, l: Pt, fg: Fing): PP => H(CO, { turn: 4, lean, head, headTurn, fingR: fg, fingL: fg }, r, l);
  const pose = poseKey(CO, F, [
    [a - 2, st(0, -18, 0, HIPR, HIPS, FIST)],
    [cr - 1, st(0, -16, 0, HIPR, HIPS, FIST)],
    [cr + 3, st(2, -2, 14, HIPR, HIPS, FIST), "io"],
    [cr + 8, st(-2, -6, 6, [0.44, -0.38], [-0.44, -0.38], OPEN), "back"],
    [CUTS.w2[0] + 2, st(-1, -4, 6, [0.42, -0.42], [-0.42, -0.42], OPEN)],
  ]);
  const c: Card = { w: CO, pose, tr: [[0, { mood: "neutral", gaze: [0, 1], brow: 0.2 }], [cr + 1, { mood: "neutral", expr: "suspicious", gaze: [1.1, 0.3], brow: 0.5 }], [cr + 7, { mood: "smirk", gaze: [0.6, 0.2], brow: 0.6 }]], glow: 1, live: 0.3, wind: 0.7, k: 2 };
  return show(F, c, <Cracks o={[0.48, 2.2]} g={key(F, [[cr - 1, 0], [cr, 0.3], [cr + 3, 0.45, "out"], [cr + 5, 0.75, "in"], [cr + 9, 1, "out"]])} />);
};
/** Both hands in it again: he sees the glass, and then he is on the other side of the room. */
const doomW2 = (F: number): Card => {
  const a = CUTS.w2[0], bg = b.bang;
  const f: PP = { turn: 22, hipY: hip(D, 0.86) };
  const pose = poseKey(D, F, [
    [a - 3, H(D, { ...f, lean: -8, head: -18, legR: [20, 4], legL: [-14, -8], fingR: FIST, fingL: FIST }, [0.5, 0.5], [-0.34, 0.54])],
    [bg - 1, H(D, { ...f, lean: 2, head: 2, legR: [20, 4], legL: [-14, -8], fingR: OPENW, fingL: OPENW }, [0.52, 0.44], [-0.36, 0.46]), "io"],
    [bg + 2, H(D, { ...f, lean: 30, head: 20, legR: [72, 40], legL: [54, 14], fingR: OPENW, fingL: OPENW }, [0.7, 0.1], [-0.3, 0.5]), "snap"],
    [bg + 9, H(D, { ...f, lean: 20, head: 10, legR: [98, 74], legL: [82, 60], fingR: OPENW, fingL: OPENW }, [0.66, 0.2], [-0.5, 0.4])],
    [bg + 14, H(D, { ...f, lean: 0, head: -6, legR: [16, 6], legL: [-4, -4], fingR: OPEN, fingL: OPEN }, [0.5, 0.0], [-0.5, 0.1]), "in"],
  ]);
  const fall = key(F, [[bg, 0], [bg + 3, 0.6, "out"], [bg + 9, 1, "lin"]]);
  return { w: D, x: 1.54 * fall, y: SKY + 0.2 * fall, rot: 85 * fall, pose, tr: [[0, { mood: "smirk", expr: "laugh", gaze: [1, 0.8], brow: -0.3 }], [bg - 3, { mood: "wide", gaze: [1.1, 0.4], brow: 1 }], [bg, { mood: "sad", expr: "pain", brow: 1 }]], glow: key(F, [[bg - 1, 1.3], [bg + 1, 0.2], [bg + 4, 0.7], [bg + 7, 0.15], [bg + 12, 0.5]]), live: 0, wind: key(F, [[bg, 1], [bg + 2, 1.5], [bg + 12, 0.2]]), k: 5, sq: 0.07 * bump(F, bg + 10, 1, 5) };
};
/** He sits up, black with soot, his eyes going on and off. A piece of the machine comes down beside him. */
const doomW3c = (F: number): Card => {
  const a = CUTS.w3[0], cl = b.clank;
  const cough = bump(F, a + 7, 2, 4);
  const sit = (lean: number, head: number, headTurn: number, r: Pt, l: Pt, fg: Fing = OPEN): PP => H(D, { ...SIT, lean, head, headTurn, fingR: fg, fingL: OPEN }, r, l);
  const pose = poseKey(D, F, [
    [a - 2, sit(-16, -10, 0, [0.5, 0.0], [-0.5, 0.1])],
    [a + 5, sit(4, 12, 0, [0.42, -0.34], [-0.42, -0.62]), "back"],
    [cl - 1, sit(2, 8, 0, [0.42, -0.34], [-0.42, -0.62])],
    [cl, sit(2, 8, 0, [0.42, -0.34], [-0.42, -0.62])],
    [cl + 2, sit(7, 30, 0, [0.44, -0.28], [-0.42, -0.6], OPENW), "snap"], // on his head: it goes down with it
    [cl + 7, sit(0, -8, 12, [0.42, -0.2], [-0.42, -0.62]), "io"], // ... and he looks where it went
    [CUTS.z1[0] + 2, sit(-2, 10, 14, [0.42, -0.3], [-0.42, -0.62]), "io"],
  ]);
  return { w: D, rot: key(F, [[a - 2, 34], [a + 5, 0, "back"]]), pose: { ...pose, head: (pose.head ?? 0) + 8 * cough }, tr: [[0, { mood: "sad", expr: "pain", brow: 0.8 }], [a + 6, { mood: "neutral", expr: "suspicious", gaze: [0, -0.3], brow: 0.6 }], [cl, { mood: "sad", expr: "pain", brow: 1 }], [cl + 5, { mood: "angry", gaze: [1, -0.5], brow: -1 }]], glow: key(F, [[a, 0.2], [a + 3, 0.8], [a + 5, 0.1], [a + 8, 0.7], [a + 10, 0.3], [cl, 0.6], [cl + 1, 1.0], [cl + 5, 0.5]]), live: 0, wind: 0.15, k: 5 };
};
const doomW3 = (F: number): Node => {
  const c = doomW3c(F), cl = b.clank;
  const top = jawOf(doomW3c(cl), cl, 0, 0.56); // the top of his hood: that is where it lands
  const py = key(F, [[cl - 5, 5.4], [cl, top[1] + 0.085, "in"], [cl + 3, top[1] + 0.6, "out"], [cl + 9, 0.09, "in"]]), pa = (key(F, [[cl - 5, 50], [cl, 6, "lin"], [cl + 9, -200, "lin"]]) * Math.PI) / 180;
  const px = top[0] + key(F, [[cl, 0], [cl + 9, 1.7, "lin"]]), u: Pt = [0.5 * Math.cos(pa), 0.5 * Math.sin(pa)];
  return show(F, c,
    <>
      <Blots c={c} F={F} k="soot" fill="#1B1820" ink={0} on={[[-0.05, 0.4, 0.07], [0.09, 0.1, 0.06], [0.02, 0.5, 0.06], [-0.12, 0.2, 0.05]]} body={[[-0.15, 0.1, 0.08], [0.05, -0.3, 0.075], [0.16, -0.05, 0.06]]} />
      <Poly pts={cap([px - u[0], py - u[1]], [px + u[0], py + u[1]], 0.085, 0.085)} fill="#5A6270" ink={0.014} z={0.5} k="pipe" />
      <Poly pts={cap([px - 0.8 * u[0], py - 0.8 * u[1] + 0.03], [px + 0.8 * u[0], py + 0.8 * u[1] + 0.03], 0.022, 0.022)} fill="#9AA6B8" ink={0} z={0.51} k="pipeh" />
    </>);
};

// ================================================================== the takes: each part is the card of the shot the frame is in
const one = (id: string, el: Node): Part => ({ id, el });
export const VERSUS_TAKES: Record<string, (F: number) => Part[]> = {
  vsnow: (F) => [
    one("spidey", pick(F, [["h1", sh(spideyH1)], ["h2", sh(spideyH2)], ["u1", sh(spideyU1)], ["u2", sh(spideyU2)], ["u3", sh(redU3)], ["f1", sh(spideyF1)], ["f2", sh(spideyF2)], ["b1", spideyB1], ["y4", spideyY4], ["c1", spideyC1]])),
    one("doom", pick(F, [["h1", sh(doomH1)], ["h2", sh(doomH2)], ["u1", sh(doomU1)], ["f1", sh(doomF1)], ["f2", sh(doomF2)], ["bk", sh(doomBK)], ["k1", sh(doomK1)], ["k2", sh(doomK2)], ["k3", sh(doomK3)], ["l1", sh(doomL1)], ["y1", sh(doomY1)], ["y2", sh(doomY2)], ["y3", sh(doomY3)], ["fn1", sh(doomFN1)], ["fn2", sh(doomFN2)], ["z1", sh(doomZ1)], ["z2", sh((f) => flyerZ(D, f, -1))]])),
    one("black", pick(F, [["u3", sh(blackU3)], ["bk", sh(blackBK)], ["k1", sh(blackK1)], ["k2", blackK2], ["k3", blackK3], ["l2", blackL2], ["y2", blackY2]])),
    one("cosmic", pick(F, [["u3", sh(cosmicU3)], ["z1", sh(cosmicZ1)], ["z2", sh((f) => flyerZ(CO, f, 1))]])),
    one("fight", fightK4(F)),
  ],
  vday: (F) => [
    one("feat", pick(F, [["r1", featR1], ["r2", featR2]])),
    one("spidey", show(F, spideyR3(F))),
    one("fire", show(F, fireR3(F))),
    one("galactus", show(F, galR3(F))),
    one("smash", featHK1(F)),
    one("hulk", hulkHK2(F)),
    one("cosmic", show(F, cosmicHK2(F))),
  ],
  vlair: (F) => [
    one("surfer", pick(F, [["s1", sh(surferS1)], ["s2", sh(surferS2)]])),
    one("doom", pick(F, [["s2", sh(doomS2)], ["x2", sh(doomX2)], ["w2", sh(doomW2)], ["w3", doomW3]])),
    one("cosmic", pick(F, [["x1", sh(cosmicX1)], ["w1", cosmicW1]])),
  ],
  vfar: (F) => [one("hulk", show(F, hulkHK3(F))), one("galactus", show(F, galS4(F))), one("doom", doomS4(F))],
  vroof: (F) => [one("doom", doomS3(F))],
};

// ------------------------------------------------------------------ where lights leave a hand or land (scripts/doom_marks.mjs, vset.fx)
const span = (n: string): [number, number] => [CUTS[n][0] - 8, CUTS[n][1] + 8];
const palmOf = (fn: (f: number) => Card, k: "armR" | "armL") => (f: number): Pt => joint(fn(f), f, k, 0.62);
export const MARKS: Record<string, Mark> = {
  h1w: [...span("h1"), (f) => joint(spideyH1(f), f, "armL", 0.5)],
  h1r: [...span("h1"), (f) => joint(spideyH1(f), f, "armR", 0.12)],
  h1p: [...span("h1"), palmOf(doomH1, "armR")],
  h2r: [...span("h2"), (f) => joint(spideyH2(f), f, "armR", 0.12)],
  h2l: [...span("h2"), (f) => joint(spideyH2(f), f, "armL", 0.12)],
  z1c: [...span("z1"), palmOf(cosmicZ1, "armR")],
  z1d: [...span("z1"), palmOf(doomZ1, "armR")],
  u1p: [...span("u1"), palmOf(doomU1, "armR")],
  u1c: [...span("u1"), (f) => { const c = spideyU1(f); return place(c, heroJoints(c.w, poseOf(c, f)).chest); }],
  r1s: [...span("r1"), (f) => staffEnds(joint(fireR1(f), f, "armR", 0.5), staffDeg(f))[1]],
  k1p: [...span("k1"), palmOf(doomK1, "armR")],
  s2r: [...span("s2"), palmOf(doomS2, "armR")],
  s2l: [...span("s2"), palmOf(doomS2, "armL")],
  s4r: [...span("s4"), palmOf(doomS4c, "armR")],
  s4g: [...span("s4"), (f) => { const c = galS4(f); return place(c, heroJoints(c.w, poseOf(c, f)).head(-0.18, 0.42)); }], // the foot of his horn
  w2r: [...span("w2"), palmOf(doomW2, "armR")],
  w2l: [...span("w2"), palmOf(doomW2, "armL")],
};
/** For measuring a contact from a script (out/_peek.mjs): the cards of the shots where two of them touch. */
export { Limb, Ooze };
export const PEEK = { blackK1, doomK1, blackK4, doomK4, blackBK, doomBK, spideyR2, fireR2, cosmicHK1, hulkHK1, spideyR1, fireR1, doomL1, joint, jawOf, staffDeg };
