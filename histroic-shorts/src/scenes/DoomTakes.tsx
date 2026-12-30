import React from "react";
import { Fing } from "../characters/Figure";
import { HeroWho, heroHeight, heroJoints } from "../characters/Hero";
import { Pt, squat, STRIDE, walk, WALK_END } from "../characters/motion";
import { InkShape } from "../comic3d/InkShape";
import R from "../data/spidermandoom.rock.json";
import { FIST, FLAT, HOLD, noise, OPEN, palm, POINT, put, slow } from "./BridgeTakes";
import { Actor, bump, faces as facesOf, handAt, key, Part, poseKey, PP, say } from "./SpiderTakes";

// The card takes of "Why Doctor Doom Once Kidnapped the Wrong Spider-Man". blender/doomspidey/dshots.py says when each beat falls (R.b), where the cuts are (R.cuts) and where the cards stand; who does what is here.
// Card units, feet at 0. A hand is a PLACE: `H` measures it from its own shoulder in the hero's heights, `put` on the card itself.
const b = R.b;
const U = R.u;
type Track = Parameters<typeof facesOf>[1];
const faces = (F: number, tr: Track) => facesOf(F, tr, 26);  // (a shot is under a second: one blink in it, never three)
const TWO: Fing = { c: 0.9, s: 0.1, p: 1, t: 0.2 };
const S0: PP = { turn: 24, headTurn: 0, lean: 0, head: 0, legR: [9, 2], legL: [-9, -2], fingR: HOLD, fingL: HOLD };
const HR: Pt = [0.12, -0.78];
const HL: Pt = [-0.12, -0.78];
const H = (who: HeroWho, p: PP, r: Pt = HR, l: Pt = HL): PP => handAt(who, handAt(who, { ...S0, ...p }, "armR", r), "armL", l);
/** Nobody is ever quite still: his weight, his breath, his head. */
const live = (p: PP, F: number, k: number, n = 1): PP => ({ ...p, lean: (p.lean ?? 0) + 1.1 * n * slow(F, k), head: (p.head ?? 0) + 1.7 * n * slow(F * 1.3, k + 3), headTurn: (p.headTurn ?? 0) + 2.5 * n * slow(F * 0.8, k + 5) });
const rot = (p: Pt, c: Pt, deg: number): Pt => {
  const a = (deg * Math.PI) / 180;
  return [c[0] + (p[0] - c[0]) * Math.cos(a) - (p[1] - c[1]) * Math.sin(a), c[1] + (p[0] - c[0]) * Math.sin(a) + (p[1] - c[1]) * Math.cos(a)];
};
const Poly: React.FC<{ pts: Pt[]; fill: string; ink?: number; z?: number; k: string }> = ({ pts, fill, ink = 0.012, z = 0, k }) => <InkShape pts={pts} fill={fill} ink={ink} z={z} seed={k} />;
const rbox = (x: number, y: number, w: number, h: number, r: number, n = 5): Pt[] =>
  ([[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]] as const).flatMap(([sx, sy, a0]) => Array.from({ length: n }, (_, i) => {
    const a = ((a0 + (90 * i) / (n - 1)) * Math.PI) / 180;
    return [x + sx * (w / 2 - r) + Math.cos(a) * r, y + sy * (h / 2 - r) + Math.sin(a) * r] as Pt;
  }));
/** A closed line through these points without corners. */
const round = (p: Pt[], n = 5): Pt[] => p.flatMap((b1, i) => {
  const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], d = p[(i + 2) % p.length];
  return Array.from({ length: n }, (_, k) => { const t = k / n; return [0, 1].map((j) => 0.5 * (2 * b1[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b1[j] + 4 * c[j] - d[j]) * t * t + (3 * b1[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)) as Pt; });
});
const oval = (x: number, y: number, rx: number, ry: number, n = 28): Pt[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 2 * Math.PI) * rx, y + Math.sin((i / n) * 2 * Math.PI) * ry] as Pt);
/** A limb between two places, round at both ends. */
const cap = (p: Pt, q: Pt, r0: number, r1: number, n = 8): Pt[] => {
  const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
  const arc = (c: Pt, r: number, a0: number): Pt[] => Array.from({ length: n + 1 }, (_, i) => [c[0] + Math.cos(a0 + (Math.PI * i) / n) * r, c[1] + Math.sin(a0 + (Math.PI * i) / n) * r] as Pt);
  return [...arc(q, r1, a - Math.PI / 2), ...arc(p, r0, a + Math.PI / 2)];
};


// ------------------------------------------------------------------ one card, and where its hands are
type Card = { w: HeroWho; x?: number; y?: number; face?: 1 | -1; rot?: number; sq?: number; z?: number; pose: PP; tr: Track; wind?: number; glow?: number; hold?: number; talk?: number; live?: number; k?: number; shut?: number };
const CUTS = R.cuts as unknown as Record<string, [number, number]>;
const OPENW: Fing = { c: 0, s: 1, t: 1 };
const CLAW: Fing = { c: 0.42, s: 0.8, t: 0.8 };
const THUMB: Fing = { c: 1, s: 0, t: 1 };
/** A place given in metres, in the take. */
const m_ = (x: number, z: number): Pt => [x / U, z / U];
/** `hipY` for hips this many metres over the card's own ground. */
const hip = (w: HeroWho, z: number) => z / U / heroHeight(w);
const poseOf = (c: Card, F: number): PP => (c.live === 0 ? c.pose : live(c.pose, F, c.k ?? 3, c.live ?? 1));
/** A place of the card itself (heroJoints), in the take. */
const place = (c: Card, q: Pt): Pt => {
  const p = rot([(c.face ?? 1) * q[0], q[1]], [0, 0], c.rot ?? 0);
  return [(c.x ?? 0) + p[0], (c.y ?? 0) + p[1]];
};
const joint = (c: Card, F: number, k: "armR" | "armL", past = 0.6): Pt => {
  const A = heroJoints(c.w, poseOf(c, F))[k];
  return place(c, [A.ha[0] + (A.tip[0] - A.ha[0]) * past, A.ha[1] + (A.tip[1] - A.ha[1]) * past]);
};
const show = (F: number, c: Card, over?: React.ReactNode, under?: React.ReactNode): React.ReactNode => {
  const f = faces(F, c.tr);
  return (
    <>
      {under}
      <Actor who={c.w} F={F} x={c.x ?? 0} y={c.y ?? 0} z={c.z ?? 0} face={c.face} rot={c.rot} sq={c.sq} pose={poseOf(c, F)} {...f} blink={c.shut !== undefined ? Math.max(c.shut, f.blink) : f.blink} talk={c.talk ?? f.talk} wind={c.wind} glow={c.glow} hold={c.hold} />
      {over}
    </>
  );
};
/** The card of the shot the frame is in (the last one that has begun). */
const pick = (F: number, list: [string, (F: number) => React.ReactNode][]): React.ReactNode => (list.find(([n]) => F < CUTS[n][1]) ?? list[list.length - 1])[1](F);
/** The ends of the four fingers and the thumb (Figure.tsx draws them so): index first, the thumb last. */
const tips = (c: Card, F: number, k: "armR" | "armL"): Pt[] => {
  const p = poseOf(c, F);
  const { h, [k]: A } = heroJoints(c.w, p);
  const S = 1.3 * h * (c.w === "doom2" ? 1.08 : 1);
  const l = Math.hypot(A.tip[0] - A.ha[0], A.tip[1] - A.ha[1]) || 1;
  const u: Pt = [(A.tip[0] - A.ha[0]) / l, (A.tip[1] - A.ha[1]) / l];
  const th = k === "armR" ? -1 : 1;
  const fg = (k === "armR" ? p.fingR : p.fingL) ?? HOLD;
  const cu = fg.c ?? 0.3, sp = fg.s ?? 0.3, tu = fg.t ?? 0.5;
  const hp = (al: number, ac: number): Pt => [A.ha[0] + (u[0] * al - u[1] * ac) * S, A.ha[1] + (u[1] * al + u[0] * ac) * S];
  const dir = (deg: number): Pt => rot(u, [0, 0], deg);
  const out = [0.036, 0.012, -0.012, -0.036].map((kk, i) => {
    const len = [0.078, 0.086, 0.08, 0.064][i];
    const base = hp(0.104 + (i === 1 ? 0.006 : i === 3 ? -0.008 : 0), th * kk);
    const fan = sp * th * [14, 4, -7, -18][i] * (1 - 0.6 * cu);
    const d1 = dir(fan - th * 18 * cu), d2 = dir(fan - th * 48 * cu);
    const a = len * S * 0.52 * (1 - 0.42 * cu), e = len * S * 0.48 * (1 - 0.9 * cu);
    return [base[0] + d1[0] * a + d2[0] * e, base[1] + d1[1] * a + d2[1] * e] as Pt;
  });
  const mix = (a: number, b_: number, t: number) => a + (b_ - a) * t;
  const tb = hp(0.035, th * 0.05), ta = dir(th * mix(mix(30, 6, cu), 62, tu)), tc = dir(th * mix(mix(14, -40, cu), 40, tu));
  out.push([tb[0] + (ta[0] * 0.042 + tc[0] * 0.036) * S, tb[1] + (ta[1] * 0.042 + tc[1] * 0.036) * S]);
  return out.map((q) => place(c, q));
};
const SKY = 2.2 / U;
/** Snow that stays on somebody, or soot: lumps on places of the card. `on`: [joint space x, y of the head (heroJoints.head) or "chest"], size. */
const Blots: React.FC<{ c: Card; F: number; k: string; on: [number, number, number, number?][]; fill?: string; ink?: number; body?: [number, number, number][]; z?: number }> = ({ c, F, k, on, fill = "#F6F9FF", ink = 0.012, body = [], z = 0.34 }) => {
  const J = heroJoints(c.w, poseOf(c, F));
  const lump = (p: Pt, r: number, i: number, sy = 0.62) => (
    <React.Fragment key={i}>
      <Poly pts={Array.from({ length: 26 }, (_, j) => { const t = (j / 26) * 2 * Math.PI; const q = r * (1 + 0.07 * Math.sin(3 * t + i * 1.7) + 0.05 * Math.sin(5 * t + i)); return [p[0] + Math.cos(t) * q, p[1] + Math.sin(t) * q * sy] as Pt; })} fill={fill} ink={ink} z={z + i * 0.002} k={`${k}${i}`} />
      {ink ? <Poly pts={oval(p[0] - r * 0.1, p[1] - r * sy * 0.42, r * 0.72, r * sy * 0.34, 12)} fill="#B9C8EE" ink={0} z={z + i * 0.002 + 0.001} k={`${k}s${i}`} /> : null}
    </React.Fragment>
  );
  return (
    <>
      {on.map(([x, y, r, sy], i) => lump(place(c, J.head(x, y)), r, i, sy))}
      {body.map(([x, y, r], i) => lump(place(c, [J.chest[0] + x, J.chest[1] + y]), r, i + 10))}
    </>
  );
};
const SNOWY: [number, number, number, number?][] = [[-0.05, 0.53, 0.13], [0.1, 0.5, 0.085], [-0.15, 0.45, 0.07]];

// ================================================================== the street in the snow
const D: HeroWho = "doom2";
const K: HeroWho = "flashspidey"; // the wrong man
const S: HeroWho = "spidey2";
const PS: HeroWho = "peterspidey2";
const GO = b.smash - 6;
/** Doom over the street: one palm down at him, the cape standing out behind. */
const doomH1 = (F: number): Card => {
  const j = 0.012 * noise(F * 1.6, 2);
  const base: PP = { turn: 30, headTurn: 0, lean: 13, head: 9, legR: [34, -30], legL: [2, -44], fingR: OPENW, fingL: CLAW };
  const pose = poseKey(D, F, [
    [-6, H(D, { ...base, lean: 8 }, [0.5, -0.46], [-0.46, 0.02])], [0, H(D, base, [0.56 + j, -0.48 + j], [-0.5, 0.08])], [7, H(D, { ...base, lean: 8, head: 13, legR: [30, -34], legL: [4, -40] }, [0.52 + j, -0.48 - j], [-0.48, -0.04])],
    [GO - 13, H(D, { ...base, lean: 20, head: 5, legR: [26, -40], legL: [-8, -54] }, [0.65 + j, -0.42 + j], [-0.56, 0.2])], [GO - 4, H(D, { ...base, lean: 8, head: 13 }, [0.5 + j, -0.5 - j], [-0.48, -0.06])],
    [GO + 1, H(D, { ...base, lean: 25, head: 2, legR: [22, -46], legL: [-16, -62] }, [0.68, -0.38], [-0.56, 0.24]), "snap"], [GO + 6, H(D, { ...base, lean: 22, head: 3, legR: [24, -40], legL: [-12, -56] }, [0.66, -0.36], [-0.56, 0.2])],
    [b.land + 4, H(D, { ...base, lean: 6, head: 12, legR: [22, -18], legL: [-6, -28], fingR: OPEN }, [0.46, -0.2], [-0.42, -0.34])],
  ]);
  return { w: D, pose, tr: [[0, { mood: "angry", expr: "shout", gaze: [1.1, -0.95], brow: -1 }], [b.land + 20, { mood: "angry", gaze: [1.4, -0.9], brow: -0.6 }]], wind: 0.95, glow: 0.6, live: 0.5, k: 2 };
};
/** The man in the beam: arched over backwards by it, sliding, then thrown, folded up, on his seat. */
const fakeH1 = (F: number): Card => {
  const n = F < GO ? noise(F * 1.5, 2) : 0;
  const w = K;
  const f: PP = { turn: 28, fingR: OPENW, fingL: OPENW };
  const hit = (q: number): PP => H(w, { ...f, lean: -21 - 8 * q + 2.2 * n, head: -8 - 6 * q - 2.5 * n, legR: [46 + 8 * q, -14 - 4 * q], legL: [6 + 6 * q, -50 - 8 * q], hipY: undefined }, [0.58 + 0.03 * n, 0.16 + 0.12 * q - 0.05 * n], [-0.64 - 0.02 * n, 0.2 + 0.14 * q + 0.05 * n]);
  const hz = key(F, [[GO, 0.8], [b.smash - 1, 1.2, "out"], [b.smash + 3, 1.02], [b.land, 0.13, "in"], [b.land + 2, 0.24, "out"], [b.land + 5, 0.13, "in"]]);
  const held = (p: PP, r: Pt, l: Pt): PP => H(w, { ...f, hipY: undefined, ...p, lean: (p.lean ?? 0) + 2.2 * n, head: (p.head ?? 0) - 2.5 * n }, [r[0] + 0.03 * n, r[1] - 0.05 * n], [l[0] - 0.02 * n, l[1] + 0.05 * n]);
  let pose: PP;
  if (F < GO) pose = poseKey(w, F, [
    [-6, held({ lean: -15, head: -6, legR: [46, -14], legL: [6, -50] }, [0.58, 0.1], [-0.64, 0.12])],
    [1, held({ lean: -25, head: -14, legR: [50, -16], legL: [9, -54] }, [0.6, 0.3], [-0.64, 0.36]), "out"], // it hits
    [GO - 17, held({ lean: -4, head: 9, legR: [58, -4], legL: [0, -64] }, [0.74, -0.04], [-0.5, -0.32])], // heels in, chin down, shoulders against it
    [GO - 12, held({ lean: -7, head: 6, legR: [57, -6], legL: [2, -62] }, [0.72, 0.08], [-0.58, -0.14])],
    [GO - 7, held({ lean: -28, head: -16, legR: [70, 18], legL: [9, -56] }, [0.52, 0.5], [-0.66, 0.04]), "out"], // one heel goes
    [GO, hit(1)],
  ]);
  else {
    const J = heroJoints(w, hit(1)).legR.hip[1]; // (his hips where the push leaves them, then along their own curve)
    const y0 = J / heroHeight(w);
    const at = hip(w, hz);
    pose = {
      ...poseKey(w, F, [
        [GO, { ...hit(1), hipY: y0 }],
        [GO + 3, H(w, { ...f, lean: 30, head: 20, legR: [72, 40], legL: [54, 14], hipY: y0 }, [0.74, -0.02], [0.18, -0.34]), "snap"],
        [b.smash + 2, H(w, { ...f, lean: 36, head: 26, legR: [88, 62], legL: [70, 40], hipY: y0 }, [0.78, 0.1], [0.24, -0.1])],
        [b.land - 1, H(w, { ...f, lean: 8, head: 10, legR: [98, 74], legL: [82, 60], hipY: y0 }, [0.52, 0.42], [-0.3, 0.5])],
        [b.land + 1, H(w, { ...f, lean: -17, head: 18, legR: [94, 88], legL: [80, 64], hipY: y0 }, [0.52, -0.2], [-0.6, -0.12]), "in"],
        [b.land + 5, H(w, { ...f, lean: -9, head: 6, legR: [90, 84], legL: [84, 70], hipY: y0 }, [0.42, -0.4], [-0.5, -0.36])],
      ]),
      hipY: F < GO + 0.01 ? y0 : at,
    };
  }
  return { w, face: -1, pose, tr: [[0, { mood: "wide", expr: "scared", brow: 1 }], [GO - 18, { mood: "angry", expr: "grit", brow: -0.8 }], [GO - 8, { mood: "wide", expr: "scared", brow: 1 }], [GO, { mood: "wide", expr: "ooh", brow: 1 }], [b.land, { mood: "angry", expr: "pain", brow: 0 }]], live: 0, hold: 0, wind: 0.4, sq: 0.06 * bump(F, b.land + 1, 1, 5) };
};
/** His hand on the edge of the home-made mask, and it goes where the edge goes (`hold` as in Hero.tsx; `on` 0..1: from wherever the pose has the hand to the mask). */
const onRim = (w: HeroWho, pose: PP, hold: number, on: number): PP => {
  if (on <= 0) return pose;
  const J = heroJoints(w, pose);
  const g = J.head(0.225 + 0.02 * hold, 0.16 + 0.23 * hold);
  const to: Pt = [g[0] + 0.075 * J.h, g[1] - 0.05 * J.h];
  const p = { ...pose, handR: 180 + ((pose.handR ?? 180) - 180) * (1 - on) + 34 * on, armRFront: on > 0.6 };
  delete p.armR;
  delete p.armRK;
  return put(w, p, [J.armR.ha[0] + (to[0] - J.armR.ha[0]) * on, J.armR.ha[1] + (to[1] - J.armR.ha[1]) * on]);
};
/** In the snow: stunned; his hand finds the mask; up it goes, and he is somebody else. */
const SIT: PP = { turn: 6, legR: [138, 28], legL: [-72, -62], thighK: 0.8, hipY: 0.13 };
const fakeSit = (F: number): Card => {
  const w = K;
  const a = CUTS.h2[0];
  const l = b.lift;
  const daze = F < a + 20 ? Math.sin((F - a) * 0.42) * (1 - (F - a) / 22) : 0;
  const pose = poseKey(w, F, [
    [a - 2, H(w, { ...SIT, lean: -6, head: 10, fingR: OPEN, fingL: OPEN }, [0.42, -0.34], [-0.42, -0.62])],
    [a + 6, H(w, { ...SIT, lean: 3, head: -8, fingR: OPEN, fingL: OPEN }, [0.34, -0.48], [-0.4, -0.66])],
    [a + 15, H(w, { ...SIT, lean: -2, head: 9, fingR: OPEN, fingL: OPEN }, [0.36, -0.44], [-0.4, -0.66])],
    [l - 10, H(w, { ...SIT, lean: 0, head: 2, fingR: OPEN, fingL: OPEN }, [0.36, -0.36], [-0.4, -0.66])],
    [l - 1, H(w, { ...SIT, lean: -1, head: 3, fingR: HOLD, fingL: OPEN, handR: 196 }, [0.31, 0.16], [-0.4, -0.66])],
    [l + 5, H(w, { ...SIT, lean: -2, head: -6, fingR: HOLD, fingL: OPEN, handR: 200 }, [0.27, 0.56], [-0.4, -0.66]), "out"],
    [b.look - 2, H(w, { ...SIT, lean: -2, head: -3, fingR: HOLD, fingL: OPEN, handR: 200 }, [0.27, 0.54], [-0.4, -0.66])],
    [b.look + 4, H(w, { ...SIT, headTurn: -24, lean: 4, head: 2, fingR: HOLD, fingL: OPEN, handR: 200 }, [0.28, 0.5], [-0.38, -0.62]), "out"],
  ]);
  const hold = key(F, [[l - 1, 0], [l + 5, 1, "out"]]);
  return {
    w, pose: onRim(w, { ...pose, lean: (pose.lean ?? 0) + 4 * daze, head: (pose.head ?? 0) + 11 * daze }, hold, key(F, [[l - 9, 0], [l - 2, 1]])), hold,
    tr: [[0, { mood: "wide", brow: 1 }], [a + 12, { mood: "angry", brow: 0.2 }], [l - 6, { mood: "wide", brow: 0.8 }], [l + 1, { mood: "sad", expr: "pain", brow: 0.4 }], [l + 6, { mood: "wide", expr: "ooh", gaze: [0.1, 0], brow: 1 }], [b.look - 4, { mood: "wide", expr: "scared", gaze: [-0.6, 0.2], brow: 1 }], [b.look + 2, { mood: "wide", expr: "scared", gaze: [-1.5, 0.5], brow: 1 }]], k: 5,
  };
};
/** Behind him: boots first, then a look at what he has caught. */
const doomH2 = (F: number): Card => {
  const l = b.land + 20;
  const g = b.lift + 9;
  const pose = poseKey(D, F, [
    [l - 14, H(D, { turn: 22, lean: 4, head: 8, legR: [16, -12], legL: [-8, -22], fingR: OPEN, fingL: OPEN }, [0.48, -0.2], [-0.5, -0.16])],
    [l, H(D, { ...squat(0.14, 0.2, -0.2), turn: 20, lean: 8, head: 4, fingR: FIST, fingL: FIST }, [0.4, -0.44], [-0.42, -0.42]), "in"],
    [l + 9, H(D, { turn: 18, lean: -2, head: -4, fingR: FIST, fingL: FIST }, [0.3, -0.52], [-0.32, -0.52])],
    [g - 5, H(D, { turn: 22, lean: 3, head: 8, fingR: CLAW, fingL: FIST }, [0.46, -0.2], [-0.3, -0.54])],
    [g, H(D, { turn: 14, lean: -8, head: -9, fingR: OPENW, fingL: OPEN }, [0.5, -0.12], [-0.42, -0.34]), "back"],
    [g + 9, H(D, { turn: 18, lean: 7, head: 12, headTurn: 6, fingR: OPEN, fingL: OPEN }, [0.4, -0.46], [-0.4, -0.44])],
  ]);
  return { w: D, pose, tr: [[0, { mood: "angry", gaze: [0.8, -1], brow: -0.8 }], [g - 1, { mood: "wide", gaze: [0.9, -1], brow: 1 }], [g + 10, { mood: "angry", expr: "suspicious", gaze: [0.9, -1.1], brow: -0.2 }]], wind: key(F, [[l - 14, 1], [l, 0.8], [l + 12, 0.2]]), glow: 0.6, k: 7, sq: 0.05 * bump(F, l + 1, 2, 6) };
};
/** The mask pulled down again, fingers spread; and he says it to a snowman. */
const fakeBoo = (F: number): Card => {
  const w = K;
  const d = b.down;
  const o = b.boo + 4;
  const fr = o + 8;
  const shiver = F > fr + 2 ? noise(F * 2.1, 4) : 0;
  const pose = poseKey(w, F, [
    [CUTS.f3[0] - 2, H(w, { turn: 10, lean: -4, head: -4, fingR: HOLD, fingL: FIST, handR: 200 }, [0.27, 0.54], [-0.3, -0.46])],
    [d, H(w, { turn: 12, lean: -2, head: -6, fingR: HOLD, fingL: FIST, handR: 200 }, [0.27, 0.52], [-0.3, -0.46])],
    [d + 6, H(w, { turn: 16, lean: 2, head: 8, fingR: HOLD, fingL: FIST, handR: 196 }, [0.31, 0.12], [-0.3, -0.46])],
    [b.boo - 3, H(w, { ...squat(0.13, 0.22, -0.2), turn: 30, lean: 7, head: 6, fingR: CLAW, fingL: CLAW, handR: 170, handL: -170 }, [0.46, -0.04], [-0.4, -0.06])],
    [b.boo + 1, H(w, { ...squat(0.2, 0.24, -0.22), turn: 30, lean: -3, head: 2, fingR: FIST, fingL: FIST, handR: 170, handL: -170 }, [0.42, -0.1], [-0.42, -0.1])],
    [o, H(w, { turn: 34, lean: 14, head: -7, legR: [28, 6], legL: [-24, -14], fingR: OPENW, fingL: OPENW, handR: 160, handL: 200 }, [0.62, 0.34], [-0.2, 0.62]), "snap"],
    [fr - 1, H(w, { turn: 34, lean: 12, head: -5, legR: [28, 6], legL: [-24, -14], fingR: OPENW, fingL: OPENW, handR: 160, handL: 200 }, [0.62, 0.3], [-0.2, 0.6])],
    [fr + 3, H(w, { turn: 30, lean: 3, head: -2, legR: [18, 4], legL: [-16, -8], fingR: OPEN, fingL: OPEN, handR: 164, handL: 196 }, [0.5, 0.12], [-0.3, 0.42])],
    [fr + 11, H(w, { turn: 18, headTurn: -34, lean: 2, head: -4, legR: [12, -4], legL: [-10, 2], fingR: OPEN, fingL: OPEN, handR: 168, handL: -168 }, [0.42, 0.0], [-0.4, 0.06])],
  ]);
  const hold = key(F, [[d - 1, 1], [d + 6, 0]]);
  return { w, pose: onRim(w, { ...pose, lean: (pose.lean ?? 0) + 0.8 * shiver, legR: [(pose.legR?.[0] ?? 0) + 2 * shiver, (pose.legR?.[1] ?? 0) - 3 * shiver] }, hold, key(F, [[d + 6, 1], [d + 12, 0]])), hold, tr: [[0, { mood: "smirk", expr: "grin", gaze: [0.7, 0], brow: 0.5 }], [d + 6, { mood: "angry", brow: -0.7 }], [o - 1, { mood: "wide", brow: 1 }], [o + 4, { mood: "angry", brow: -0.4 }], [fr, { mood: "wide", brow: 1 }]], k: 4 };
};
/** ... and he comes down out of the top of the picture behind him. */
const doomF4 = (F: number): Card => {
  const r = b.rise;
  const pose = poseKey(D, F, [
    [r - 2, H(D, { turn: 14, lean: 0, head: 12, legR: [14, -8], legL: [-10, -18], fingR: OPEN, fingL: OPEN }, [0.44, -0.4], [-0.46, -0.36])],
    [r + 9, H(D, { turn: 18, lean: 5, head: 15, legR: [16, -8], legL: [-10, -20], fingR: CLAW, fingL: CLAW }, [0.52, -0.22], [-0.54, -0.14])],
    [CUTS.f4[1], H(D, { turn: 20, lean: 9, head: 17, legR: [18, -8], legL: [-12, -22], fingR: OPENW, fingL: CLAW }, [0.6, -0.12], [-0.58, 0.06])],
  ]);
  return { w: D, pose, tr: [[0, { mood: "angry", gaze: [0.8, -1.2], brow: -1 }]], wind: 0.9, glow: 0.7, k: 1 };
};

// ================================================================== by day: the two of them
const FL: HeroWho = "flasht";
const P: HeroWho = "peter";
const Ball: React.FC<{ at: Pt; r?: number; k: string; z?: number }> = ({ at, r = 0.095, k, z = 0.46 }) => (
  <>
    <Poly pts={oval(at[0], at[1], r, r, 18)} fill="#FBFCFF" ink={0.013} z={z} k={k} />
    <Poly pts={oval(at[0] - r * 0.12, at[1] - r * 0.4, r * 0.72, r * 0.42, 14)} fill="#B9C8EE" ink={0} z={z + 0.002} k={`${k}s`} />
  </>
);
const flashDay = (F: number): Card => {
  const w = FL;
  const a = CUTS.f1[0];
  const t = b.throw;
  const ha = Math.sin(F * 1.15) * (F < t - 10 ? 1 : key(F, [[t + 5, 0], [t + 10, 1]]));
  const pose = poseKey(w, F, [
    [a - 2, H(w, { turn: 6, lean: -2, head: -3, fingR: HOLD, fingL: HOLD }, [0.3, -0.5], [-0.34, -0.34])],
    [a + 7, H(w, { turn: 8, lean: -8, head: -10, fingR: OPEN, fingL: HOLD }, [0.44, -0.3], [-0.36, -0.26])],
    [t - 9, H(w, { turn: 26, lean: 1, head: 1, fingR: HOLD, fingL: HOLD }, [0.42, -0.42], [-0.4, -0.2])],
    [t - 4, H(w, { turn: 30, lean: -15, head: 6, legR: [34, -16], legL: [-14, -16], fingR: OPEN, fingL: HOLD }, [0.66, 0.12], [-0.62, 0.42])],
    [t - 1.4, H(w, { turn: 32, lean: 2, head: 0, legR: [32, 4], legL: [-20, -18], fingR: OPEN, fingL: HOLD, armLFront: true }, [0.6, -0.12], [-0.14, 0.8]), "in"],
    [t, H(w, { turn: 38, lean: 19, head: -6, legR: [30, 6], legL: [-26, -20], fingR: OPEN, fingL: OPEN, armLFront: true }, [0.4, -0.44], [0.76, 0.3]), "lin"],
    [t + 4, H(w, { turn: 40, lean: 24, head: -9, legR: [32, 4], legL: [-26, -26], fingR: OPEN, fingL: OPEN, armLFront: true }, [0.3, -0.56], [0.66, -0.3]), "out"],
    [t + 12, H(w, { turn: 24, lean: -5, head: -8, fingR: OPEN, fingL: OPEN, armLFront: true }, [0.34, -0.5], [0.02, -0.62])],
  ]);
  return { w, pose: { ...pose, lean: (pose.lean ?? 0) + 1.3 * ha, head: (pose.head ?? 0) - 2 * ha }, sq: 0.008 * ha, tr: [[0, { mood: "smirk", expr: "laugh", gaze: [0, 0], brow: 0.8 }], [t - 11, { mood: "smirk", expr: "grin", gaze: [1.3, 0], brow: -0.3 }], [t - 3, { mood: "angry", expr: "grit", gaze: [1.4, 0], brow: -0.7 }], [t + 2, { mood: "smirk", expr: "ooh", gaze: [1.4, 0], brow: 0.9 }], [t + 7, { mood: "smirk", expr: "laugh", gaze: [1.3, 0], brow: 0.9 }]], k: 6, live: 0.6, wind: 0.1 };
};
const flashF1 = (F: number) => {
  const c = flashDay(F);
  const t = b.throw;
  const q = F <= t ? joint(c, F, "armL", 0.95) : ((): Pt => {
    const p = joint(flashDay(t), t, "armL", 0.95);
    const n = F - t;
    return [p[0] + 0.62 * n, p[1] + 0.05 * n - 0.012 * n * n];
  })();
  return show(F, c, F < t + 7 ? <Ball at={q} k="sb" r={0.105} /> : null);
};
/** Behind Peter, holding his stomach (as far as his own hands go). */
const flashF2 = (F: number) => {
  const w = FL;
  const s = b.splat;
  const ha = Math.sin(F * 1.2);
  const pose = poseKey(w, F, [
    [s - 9, H(w, { turn: 34, lean: 16, head: -6, legR: [30, 4], legL: [-24, -20], fingR: OPEN, fingL: OPEN }, [0.3, -0.5], [0.6, -0.2])],
    [s + 2, H(w, { turn: 26, lean: 0, head: -2, fingR: OPEN, fingL: OPEN }, [0.4, -0.3], [-0.4, -0.3])],
    [s + 9, H(w, { turn: 24, lean: -8, head: -10, fingR: POINT, fingL: OPEN }, [0.82, -0.02], [-0.34, -0.44]), "back"],
    [s + 24, H(w, { turn: 24, lean: 9, head: 4, fingR: POINT, fingL: OPEN }, [0.8, -0.1], [-0.3, -0.5])],
  ]);
  return show(F, { w, pose: { ...pose, lean: (pose.lean ?? 0) + 2 * ha, head: (pose.head ?? 0) - 3 * ha }, tr: [[0, { mood: "smirk", expr: "ooh", gaze: [1.3, 0], brow: 0.9 }], [s + 1, { mood: "smirk", expr: "laugh", gaze: [1.2, 0], brow: 0.9 }]], k: 6 });
};
const Book: React.FC<{ at: Pt; deg: number; fill: string; k: string; z: number }> = ({ at, deg, fill, k, z }) => {
  const q = (p: Pt[]) => p.map(([x, y]) => rot([at[0] + x, at[1] + y], at, deg));
  return (
    <>
      <Poly pts={q(rbox(0, 0, 0.36, 0.46, 0.02))} fill={fill} ink={0.014} z={z} k={k} />
      <Poly pts={q([[0.13, -0.215], [0.17, -0.215], [0.17, 0.215], [0.13, 0.215]])} fill="#F6EED8" ink={0} z={z + 0.002} k={`${k}p`} />
      <Poly pts={q([[-0.18, -0.215], [-0.135, -0.215], [-0.135, 0.215], [-0.18, 0.215]])} fill="#2A1E30" ink={0} z={z + 0.002} k={`${k}b`} />
      <Poly pts={q(rbox(-0.01, 0.08, 0.17, 0.07, 0.01))} fill="#FFE9B0" ink={0} z={z + 0.003} k={`${k}t`} />
    </>
  );
};
/** On his way to school, and then with a head full of snow. */
const peterF2 = (F: number): Card => {
  const w = P;
  const s = b.splat;
  const x = key(F, [[s - 11, -0.62], [s, 0, "lin"], [s + 5, 0.16, "out"]]);
  const go = walk(w, WALK_END + (x - 0.0) / (STRIDE * heroHeight(w)), key(F, [[s - 11, 1], [s, 1], [s + 4, 0]]), 32);
  const books = (p: PP): PP => ({ ...put(w, p, undefined, [-0.24, 1.36]), fingL: FIST });
  const pose = F < s ? { ...books(go), head: 5 } : poseKey(w, F, [
    [s, { ...books(go), head: 5 }],
    [s + 3, H(w, { turn: 32, lean: 15, head: 20, legR: [26, 4], legL: [-18, -22], fingR: OPENW, fingL: OPENW }, [0.52, 0.0], [-0.44, 0.02]), "snap"],
    [s + 8, H(w, { turn: 24, lean: 8, head: 15, fingR: OPEN, fingL: OPEN }, [0.42, -0.3], [-0.42, -0.3])],
    [s + 15, H(w, { turn: 6, headTurn: 0, lean: 0, head: 3, fingR: HOLD, fingL: HOLD }, [0.16, -0.72], [-0.18, -0.72])],
    [s + 25, H(w, { turn: 4, headTurn: 0, lean: 0, head: -2, fingR: HOLD, fingL: HOLD }, [0.15, -0.74], [-0.16, -0.74])],
  ]);
  return { w, x, pose, tr: [[0, { mood: "neutral", gaze: [1.1, 0.1], brow: 0.2 }], [s, { mood: "sad", expr: "pain", gaze: [1, -0.6], brow: 0.3 }], [s + 9, { mood: "neutral", gaze: [0.2, -0.6], brow: 0 }], [s + 16, { mood: "neutral", gaze: [0, 0], brow: -0.1 }]], shut: F > s && F < s + 7 ? 1 : 0, k: 8, live: F < s ? 0 : 0.6 };
};
const peterF2El = (F: number) => {
  const c = peterF2(F);
  const s = b.splat;
  const g = (F0: number) => { const A = joint(peterF2(F0), F0, "armL", 0.7); return A; };
  const n = Math.max(0, F - s - 1);
  const p = g(Math.min(F, s + 1));
  const drop = (vx: number, vy: number, i: number): Pt => [p[0] + 0.04 * i + vx * n, Math.max(0.12, p[1] - 0.05 + vy * n - 0.022 * n * n)];
  return show(F, c, (
    <>
      <Book at={n ? drop(0.05, 0.07, 1) : [p[0] + 0.08, p[1] - 0.03]} deg={n ? 8 - 13 * n : 8} fill="#2E8C8A" k="bk1" z={0.4} />
      <Book at={n ? drop(-0.035, 0.1, 0) : [p[0], p[1] - 0.06]} deg={n ? 3 + 10 * n : 3} fill="#C8462E" k="bk2" z={0.42} />
      {F < s ? <Ball at={[(F - s) * 0.62 - 0.24, 2.62 + 0.03 * (s - F)]} r={0.11} k="in" /> : null}
      {F >= s ? <Blots c={c} F={F} k="sn" on={[[-0.21, 0.34, 0.13, 0.9], [-0.16, 0.46, 0.12], [-0.03, 0.52, 0.1], [-0.2, 0.21, 0.07]]} /> : null}
    </>
  ));
};

// ================================================================== what everybody sees
const startled = (w: HeroWho, F: number, late: number, k: number, face: 1 | -1, calm: PP, jump: PP, then: PP, gaze: [number, number]): React.ReactNode => {
  const o = b.on + late;
  const pose = poseKey(w, F, [[o - 8, calm], [o, calm], [o + 4, jump, "back"], [o + 12, jump], [o + 20, then]]);
  return show(F, { w, face, pose, tr: [[0, { mood: "smirk", expr: "happy", gaze, brow: 0.4 }], [o, { mood: "wide", expr: "ooh", gaze, brow: 1 }], [o + 16, { mood: "wide", expr: "scared", gaze, brow: 0.8 }]], k, sq: -0.03 * bump(F, o + 3, 3, 6) });
};
/** Doom's broadcast: up out of his collar, the finger, the hand that will close; then a step aside, and look who I have. */
const doomT = (F: number): Card => {
  const o = b.on;
  const p = b.point;
  const a = b.aside;
  const sp = say(F, c_.surrender, c_.finished + 14);
  const pose = poseKey(D, F, [
    [o - 4, H(D, { turn: 0, lean: 0, head: 16, fingR: FIST, fingL: FIST }, [0.3, -0.5], [-0.3, -0.5])],
    [o + 6, H(D, { turn: 0, lean: 0, head: 12, fingR: FIST, fingL: FIST }, [0.3, -0.5], [-0.3, -0.5])],
    [o + 15, H(D, { turn: 4, lean: 2, head: -5, fingR: FIST, fingL: FIST }, [0.34, -0.46], [-0.34, -0.46]), "back"],
    [c_.every + 2, H(D, { turn: 6, lean: 3, head: 0, fingR: CLAW, fingL: FIST, handR: 164 }, [0.46, -0.06], [-0.34, -0.46])],
    [p - 4, H(D, { turn: 0, lean: -4, head: -4, fingR: POINT, fingL: FIST, handR: 172 }, [0.4, 0.14], [-0.34, -0.46])],
    [p + 1, H(D, { turn: 6, lean: 8, head: 5, fingR: POINT, fingL: FIST, handR: 118 }, [0.56, -0.1], [-0.36, -0.44]), "snap"],
    [a - 4, H(D, { turn: 4, lean: 6, head: 7, fingR: POINT, fingL: FIST, handR: 112 }, [0.54, -0.14], [-0.36, -0.44])],
    [a + 6, H(D, { turn: 30, lean: -4, head: -2, fingR: OPEN, fingL: FIST }, [0.72, 0.02], [-0.34, -0.46]), "back"],
    [a + 22, H(D, { turn: 30, lean: -3, head: 0, fingR: OPEN, fingL: FIST }, [0.74, 0.0], [-0.34, -0.46])],
  ]);
  return { w: D, x: key(F, [[a - 2, 0], [a + 13, m_(-0.62, 0)[0]]]), pose: { ...pose, head: (pose.head ?? 0) + 4 * sp.beat, lean: (pose.lean ?? 0) + 1.5 * sp.open }, tr: [[0, { mood: "angry", gaze: [0, 0], brow: -0.8 }], [c_.every, { mood: "angry", expr: "shout", gaze: [0, 0], brow: -1 }], [a, { mood: "angry", gaze: [0.6, 0], brow: -0.5 }], [a + 10, { mood: "angry", gaze: [1.4, 0.1], brow: -0.8 }]], glow: 0.55 + 0.15 * sp.open, k: 2, live: 0.8 };
};
/** The wrong man behind glass: both hands on it, one after the other; then he gives up and slides down it. */
const fakeTube = (F: number): Card => {
  const w = K;
  const quit = c_.watching + 16;
  const beat = (o: number) => Math.max(0, Math.sin(((F + o) / 9) * 2 * Math.PI));
  const r = beat(0), l = beat(4.5);
  const pound = H(w, { turn: 0, headTurn: 0, lean: 3 * (r - l), head: 4 * (l - r), fingR: FLAT, fingL: FLAT, handR: 178, handL: -178 }, [0.32, 0.16 + 0.24 * r], [-0.32, 0.16 + 0.24 * l]);
  const slump = H(w, { ...squat(0.36, 0.16, -0.02), turn: 0, lean: 0, head: 16, fingR: FLAT, fingL: FLAT, handR: 178, handL: -178 }, [0.34, 0.3], [-0.34, 0.26]);
  const pose = F < quit ? pound : poseKey(w, F, [[quit, pound], [quit + 14, slump, "in"]]);
  return { w, pose, tr: [[0, { mood: "wide", brow: 1 }], [quit - 6, { mood: "sad", brow: 0.6 }]], hold: 0, k: 9, live: 0.5 };
};
/** ... and later, when somebody looks at him, he waves. */
const fakeWave = (F: number): React.ReactNode => {
  const w = K;
  const v = b.wave;
  const s = Math.sin((F - v) * 0.78);
  const pose = poseKey(w, F, [
    [v - 8, H(w, { turn: 0, lean: 0, head: 6, fingR: HOLD, fingL: HOLD }, [0.16, -0.7], [-0.16, -0.7])],
    [v + 1, H(w, { turn: 0, lean: 4, head: -7, fingR: OPENW, fingL: HOLD, handR: 180 }, [0.42, 0.44], [-0.18, -0.68]), "back"],
    [v + 30, H(w, { turn: 0, lean: 4, head: -7, fingR: OPENW, fingL: HOLD, handR: 180 }, [0.42, 0.44], [-0.18, -0.68])],
  ]);
  const on = F > v ? s : 0;
  return show(F, { w, pose: { ...handAt(w, pose, "armR", F > v ? [0.42 + 0.1 * on, 0.44 - 0.02 * Math.abs(on)] : [0.42, 0.44]), ...(F <= v ? pose : { handR: 180 - 16 * on }), head: (pose.head ?? 0) + 3 * on }, hold: 0, tr: [[0, { mood: "smirk", brow: 0.4 }], [v, { mood: "wide", brow: 1 }]], k: 9, live: 0.5 });
};

// ================================================================== at home
const c_ = R.c;
const SEAT: PP = { turn: 14, legR: [50, 3], legL: [-42, -3], thighK: 0.3, hipY: hip(PS, 0.5) }; // (sunk into it: his thighs come at us, his knees are as high as the cushion)
const KNEES: Pt = [0, 0.13]; // the bowl on his lap, from his hips
const peterHome = (F: number): Card => {
  const w = PS;
  const st = b.stop, dr = b.drop, ch = b.chest, cl = b.click, fa = b.fall;
  const bowl: Pt = [-0.16, -0.52]; // his left hand round the bowl's edge
  const s = (p: PP, r: Pt, l: Pt = bowl) => H(w, { ...SEAT, fingR: HOLD, fingL: HOLD, ...p }, r, l);
  const pose = F < CUTS.l1[0]
    ? poseKey(w, F, [
      [c_.couch - 2, s({ lean: -6, head: 3 }, [0.26, -0.54])],
      [st - 26, s({ lean: -6, head: 3 }, [0.26, -0.54])],
      [st - 21, s({ lean: -8, head: -7, fingR: OPEN }, [0.36, -0.12]), "out"], // up it goes
      [st - 12, s({ lean: -8, head: -9, fingR: OPEN }, [0.38, -0.2])], // and he has it
      [st - 5, s({ lean: -5, head: 2 }, [0.27, -0.5])],
      [st + 2, s({ lean: -4, head: 1, fingR: { c: 0.7, s: 0.1, t: 0.6 }, handR: 150 }, [0.34, -0.26])],
      [st + 9, s({ lean: 3, head: -2, fingR: { c: 0.7, s: 0.1, t: 0.6 }, handR: 150 }, [0.35, -0.24])],
      [dr, s({ lean: 4, head: -3, fingR: { c: 0.7, s: 0.1, t: 0.6 }, handR: 150 }, [0.35, -0.24])],
      [dr + 2, s({ lean: 4, head: -3, fingR: OPEN, handR: 140 }, [0.36, -0.24])],
      [ch - 2, s({ lean: 3, head: 2, headTurn: 4, fingR: OPEN }, [0.34, -0.34])],
      [ch + 5, s({ lean: 6, head: 21, headTurn: -8, fingR: OPEN }, [0.4, -0.4]), "io"], // the spider on his own chest
      [ch + 8, s({ lean: 6, head: 20, headTurn: -8, fingR: OPEN }, [0.4, -0.4])],
      [ch + 16, s({ lean: -3, head: -3, headTurn: 8, fingR: OPEN }, [0.46, -0.3]), "io"], // and on the television: the head comes up on a curve, it was a snap
    ])
    : poseKey(w, F, [
      [CUTS.l1[0] - 1, s({ lean: -2, head: 0, headTurn: 6 }, [0.4, -0.38])],
      [cl - 5, s({ lean: 2, head: 1, headTurn: 8, fingR: HOLD }, [0.44, -0.24])],
      [cl - 1, s({ lean: 6, head: 0, headTurn: 8, fingR: TWO }, [0.78, -0.12]), "out"],
      [cl + 3, s({ lean: 5, head: 0, headTurn: 8, fingR: TWO }, [0.77, -0.1])],
      [cl + 13, s({ lean: -9, head: -8, fingR: OPEN, fingL: OPEN }, [0.72, -0.02], [-0.72, -0.04])], // both arms along the back of the couch
      [fa, s({ lean: -9, head: -8, fingR: OPEN, fingL: OPEN }, [0.72, -0.02], [-0.72, -0.04])],
      [fa + 8, s({ lean: -7, head: 2, headTurn: 4, fingR: OPEN, fingL: OPEN }, [0.7, -0.08], [-0.7, -0.1])],
      [fa + 15, s({ lean: -7, head: -5, fingR: OPEN, fingL: OPEN }, [0.68, -0.12], [-0.68, -0.14])],
      [CUTS.l2[1] + 1, s({ lean: 1, head: 15, fingR: HOLD, fingL: HOLD }, [0.5, -0.4], [-0.5, -0.42])], // all right, all right
    ]);
  const chew = F < st ? 0.34 * Math.abs(Math.sin(F * 0.52)) : 0;
  const open = F >= st - 19 && F < st - 11 ? 0.9 : F >= st && F < ch ? 0.42 : 0;
  return {
    w, face: -1, pose, talk: Math.max(chew, open), shut: F > cl + 12 && F < fa - 5 ? key(F, [[cl + 12, 0], [cl + 16, 1], [fa - 9, 1], [fa - 5, 0]]) : F > CUTS.l2[1] - 8 ? 0.5 : 0,
    tr: [
      [0, { mood: "smirk", gaze: [0.9, -0.1], brow: 0.3 }], [st - 21, { mood: "smirk", expr: "ooh", gaze: [0.3, 1.2], brow: 0.8 }], [st - 10, { mood: "smirk", expr: "happy", gaze: [0.9, -0.2], brow: 0.3 }], [st, { mood: "wide", gaze: [1.3, -0.3], brow: 0.8 }], [st + 9, { mood: "wide", expr: "ooh", gaze: [1.4, -0.3], brow: 1 }],
      [ch + 3, { mood: "neutral", expr: "suspicious", gaze: [0.1, -1.5], brow: 0.4 }], [ch + 10, { mood: "wide", gaze: [1.4, -0.2], brow: 1 }], [cl - 3, { mood: "neutral", gaze: [1.4, -0.3], brow: -0.3 }], [cl + 6, { mood: "smirk", expr: "happy", gaze: [0, 0], brow: 0.6 }],
      [fa - 5, { mood: "smirk", gaze: [1.3, -0.3], brow: 0.4 }], [fa + 2, { mood: "neutral", gaze: [1.3, -0.4], brow: 0.1 }], [fa + 9, { mood: "neutral", expr: "disgust", gaze: [0.2, 1.5], brow: -0.2 }], [fa + 16, { mood: "sad", expr: "disgust", gaze: [0, -0.9], brow: -0.3 }],
    ], k: 4, live: 0.7,
  };
};
const Bowl: React.FC<{ at: Pt }> = ({ at }) => (
  <group position={[0, 0, 0.62]}>
    {Array.from({ length: 15 }, (_, i) => {
      const x = at[0] + (((i * 7) % 15) / 14 - 0.5) * 0.44, y = at[1] + 0.1 + 0.055 * Math.sin(i * 2.4) + 0.05 * (1 - Math.abs(((i * 7) % 15) / 14 - 0.5) * 2);
      return <Poly key={i} pts={oval(x, y, 0.047, 0.042, 9).map(([u, v], j) => [u + 0.01 * Math.sin(j * 3 + i), v + 0.01 * Math.cos(j * 2 + i)] as Pt)} fill={i % 3 ? "#FFF6D6" : "#F4D88A"} ink={0.009} z={i * 0.0005} k={`pc${i}`} />;
    })}
    <Poly pts={[[at[0] - 0.27, at[1] + 0.09], [at[0] + 0.27, at[1] + 0.09], [at[0] + 0.19, at[1] - 0.13], [at[0] - 0.19, at[1] - 0.13]]} fill="#E23A2E" ink={0.015} z={0.02} k="bowl" />
    {[-0.17, -0.03, 0.11].map((x, i) => <Poly key={i} pts={[[at[0] + x, at[1] + 0.085], [at[0] + x + 0.07, at[1] + 0.085], [at[0] + x * 0.72 + 0.05, at[1] - 0.125], [at[0] + x * 0.72, at[1] - 0.125]]} fill="#FFF3DC" ink={0} z={0.022} k={`bs${i}`} />)}
  </group>
);
const homeEl = (F: number) => {
  const c = peterHome(F);
  const J = heroJoints(c.w, poseOf(c, F));
  const at = place(c, [J.hip[0] + KNEES[0], J.hip[1] + KNEES[1]]);
  // one kernel, up and into his mouth
  const t0 = b.stop - 21, t1 = b.stop - 12;
  let fly: React.ReactNode = null;
  if (F > t0 && F < t1) {
    const u = (F - t0) / (t1 - t0);
    const p = joint(peterHome(t0), t0, "armR", 1), q = place(peterHome(t1), heroJoints(PS, poseOf(peterHome(t1), t1)).head(0.03, 0.09));
    fly = <Poly pts={oval(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u + 1.7 * u * (1 - u), 0.05, 0.045, 9)} fill="#FFF6D6" ink={0.01} z={0.7} k="fly" />;
  }
  return show(F, c, <><Bowl at={at} />{fly}</>);
};
/** The mask on the cushion beside him looks at us; a red glove takes it. */
const maskEl = (F: number) => {
  const g = b.grab + 3;
  const w = PS;
  const rest: Pt = [0.02, 0.34];
  const up = key(F, [[g + 2, 0], [g + 13, 1, "in"]]);
  const at: Pt = [rest[0] - 0.5 * up, rest[1] + 0.95 * up];
  const deg = 9 + 26 * up + 3 * bump(F, g, 1, 6);
  const x = m_(-0.6, 0)[0];
  const y = m_(0, -0.6)[1];
  const hand = key<Pt>(F, [[g - 9, [-0.52, 0.98]], [g, [-0.09, 0.47], "io"], [g + 2, [-0.09, 0.46]]]);
  const to: Pt = F <= g + 2 ? hand : [at[0] - 0.11, at[1] + 0.12];
  const base: PP = { ...S0, turn: 24, lean: 10 - 12 * up, head: 6, legR: [50, 3], legL: [-42, -3], thighK: 0.3, hipY: hip(w, 0.5), fingR: F < g - 1 ? OPEN : FIST };
  const pose = palm(w, base, [to[0] - x, to[1] - y], "armR", 0.08);
  const q = (p: Pt[]) => p.map(([u, v]) => rot([at[0] + u, at[1] + v], at, deg));
  const lens = (s: 1 | -1, r: number): Pt[] => q([[s * (0.045 - r), -0.075 - r], [s * (0.05 - r), 0.0 + r], [s * (0.13 + r * 0.4), 0.085 + r], [s * (0.2 + r), 0.075 + r], [s * (0.195 + r), 0.0], [s * (0.13), -0.07 - r]].map((v) => v as Pt)).map((v) => v);
  const RED = "#DE2430", DK = "#8E1026";
  return (
    <>
      <Actor who={w} F={F} x={x} y={y} pose={pose} mood="neutral" z={0.1} />
      <Poly pts={q(round([[-0.235, 0.1], [-0.2, 0.23], [-0.1, 0.305], [0.03, 0.315], [0.15, 0.27], [0.23, 0.15], [0.245, 0.02], [0.2, -0.13], [0.15, -0.25], [0.21, -0.33], [0.05, -0.31], [-0.08, -0.35], [-0.19, -0.29], [-0.15, -0.2], [-0.225, -0.05]]))} fill={RED} ink={0.017} z={-0.02} k="mk" />
      <Poly pts={q(round([[0.13, 0.27], [0.22, 0.15], [0.235, 0.02], [0.19, -0.13], [0.14, -0.25], [0.2, -0.32], [0.09, -0.31], [0.1, -0.12], [0.14, 0.06]]))} fill={DK} ink={0} z={-0.018} k="mks" />
      {[-70, -40, -12, 16, 44, 72].map((a, i) => {
        const e: Pt = [0.27 * Math.sin((a * Math.PI) / 180), 0.02 + 0.29 * Math.cos((a * Math.PI) / 180)];
        return <Poly key={i} pts={q(cap([0.005, 0.0], [e[0] * 0.95, e[1] * 0.95], 0.004, 0.0035))} fill="#3A0A18" ink={0} z={-0.017} k={`mw${i}`} />;
      })}
      {[0.12, 0.2].map((r, j) => [-70, -40, -12, 16, 44].map((a, i) => {
        const e = (d: number): Pt => [r * Math.sin((d * Math.PI) / 180), 0.02 + r * 1.05 * Math.cos((d * Math.PI) / 180)];
        return <Poly key={`${j}${i}`} pts={q(cap(e(a), e(a + 28), 0.0035, 0.0035))} fill="#3A0A18" ink={0} z={-0.0165} k={`mv${j}${i}`} />;
      }))}
      {([1, -1] as const).map((s) => (
        <React.Fragment key={s}>
          <Poly pts={lens(s, 0.016)} fill="#150C18" ink={0} z={-0.014} k={`mlo${s}`} />
          <Poly pts={lens(s, 0)} fill="#F4F8FF" ink={0} z={-0.012} k={`mli${s}`} />
          <Poly pts={q([[s * 0.06, -0.06], [s * 0.125, -0.058], [s * 0.18, -0.01], [s * 0.1, -0.03]])} fill="#B4C4EC" ink={0} z={-0.01} k={`mls${s}`} />
        </React.Fragment>
      ))}
    </>
  );
};

// ================================================================== down the chimney
/** Over the roofs (his hips are the middle): off the web, a swan dive over the moon, and in, head first. */
const swing1 = (F: number): Card => {
  const w = S;
  const a = CUTS.s1[0];
  const go = a + 12; // he lets the web go
  const d = b.dive;
  const f: PP = { turn: 26, hipY: 0 };
  const pose = poseKey(w, F, [
    [a - 2, H(w, { ...f, lean: -4, head: 8, legR: [26, -30], legL: [2, -46], fingR: FIST, fingL: OPEN }, [0.14, 0.82], [-0.56, -0.22])],
    [a + 7, H(w, { ...f, lean: -8, head: 4, legR: [58, 20], legL: [30, -8], fingR: FIST, fingL: OPEN }, [0.14, 0.82], [-0.6, -0.12])],
    [go, H(w, { ...f, lean: -10, head: -2, legR: [64, 30], legL: [40, 6], fingR: OPEN, fingL: OPEN }, [0.24, 0.8], [-0.62, 0.0])],
    [go + 7, H(w, { ...f, lean: -7, head: -12, legR: [8, 2], legL: [-6, -10], fingR: OPENW, fingL: OPENW }, [0.72, 0.3], [-0.72, 0.3]), "out"],
    [d - 5, H(w, { ...f, lean: -3, head: -14, legR: [5, 1], legL: [-4, -6], fingR: OPENW, fingL: OPENW }, [0.68, 0.38], [-0.7, 0.34])],
    [d, H(w, { ...f, turn: 8, lean: 0, head: -4, legR: [3, 1], legL: [-3, -2], fingR: FLAT, fingL: FLAT }, [0.12, 0.83], [-0.12, 0.83])],
  ]);
  return { w, y: SKY, rot: key(F, [[a, -33], [go, -14], [go + 6, -40], [d - 5, -112], [d + 1, -180, "out"]]), pose, tr: [[0, { mood: "wide", brow: 0.6 }], [go + 4, { mood: "smirk", brow: 0.8 }], [d - 4, { mood: "angry", brow: -0.4 }]], live: 0, wind: 0.8 };
};
const swing1El = (F: number) => {
  const c = swing1(F);
  const a = CUTS.s1[0];
  const h = joint(c, F, "armR", 0.4);
  const way = R.way.s1 as unknown as { a: number; p: [number, number, number][] };
  const at = (f: number) => way.p[Math.max(0, Math.min(way.p.length - 1, Math.floor(f) - way.a))];
  const gone = Math.max(0, F - (a + 12));
  const p = at(F);
  const top: Pt = [(0.55 - p[0]) / U, (9.4 - p[2]) / U + SKY];
  const e: Pt = gone ? [h[0] + (top[0] - h[0]) * Math.min(1, 0.05 + 0.16 * gone), h[1] + (top[1] - h[1]) * Math.min(1, 0.05 + 0.16 * gone)] : h;
  return show(F, c, null, F < a + 18 ? <Poly pts={cap(e, top, 0.016, 0.012)} fill="#F4F8FF" ink={0.006} z={-0.05} k="wb" /> : null);
};
const Sooty: React.FC<{ c: Card; F: number; k: string; n?: number }> = ({ c, F, k, n = 1 }) => (
  <Blots c={c} F={F} k={k} fill="#6E1420" ink={0} on={([[-0.05, 0.4, 0.05], [0.09, 0.1, 0.04], [0.02, 0.47, 0.045]] as [number, number, number][]).slice(0, Math.round(3 * n))} body={[[-0.15, 0.1, 0.06], [0.05, -0.3, 0.055]]} />
);
const santa = (F: number): Card => {
  const w = S;
  const o = b.out;
  const t = b.tada;
  const pose = poseKey(w, F, [
    [o - 5, H(w, { turn: 0, lean: 0, head: -6, legR: [10, -4], legL: [-10, 4], fingR: OPENW, fingL: OPENW }, [0.34, 0.68], [-0.34, 0.68])],
    [o - 1, H(w, { turn: 0, lean: 0, head: 0, legR: [14, 0], legL: [-14, 0], fingR: OPENW, fingL: OPENW }, [0.44, 0.56], [-0.44, 0.56])],
    [o + 1, H(w, { ...squat(0.36, 0.26, -0.24), turn: 14, lean: 14, head: 16, fingR: OPENW, fingL: OPENW }, [0.52, -0.42], [-0.54, -0.36]), "in"],
    [o + 5, H(w, { turn: 10, lean: 4, head: 2, legR: [30, -20], legL: [-20, -30], fingR: OPEN, fingL: OPEN }, [0.56, 0.12], [-0.56, 0.12])],
    [o + 8, H(w, { ...squat(0.2, 0.24, -0.22), turn: 8, lean: 8, head: 8, fingR: OPEN, fingL: OPEN }, [0.44, -0.42], [-0.44, -0.42]), "in"],
    [t + 1, H(w, { turn: 0, lean: -5, head: -7, legR: [15, 3], legL: [-15, -3], fingR: OPENW, fingL: OPENW }, [0.68, 0.32], [-0.68, 0.32]), "back"],
    [t + 9, H(w, { turn: 0, lean: -4, head: -9, legR: [15, 3], legL: [-15, -3], fingR: OPENW, fingL: OPENW }, [0.7, 0.26], [-0.7, 0.26])],
    [t + 14, H(w, { turn: 8, lean: 5, head: 6, legR: [13, 3], legL: [-13, -3], fingR: OPEN, fingL: OPEN }, [0.56, 0.06], [-0.6, 0.12])],
  ]);
  return { w, pose, tr: [[0, { mood: "wide", brow: 1 }], [o + 1, { mood: "angry", brow: 0 }], [t - 2, { mood: "smirk", brow: 0.9 }], [t + 10, { mood: "wide", brow: 0.9 }]], k: 3, live: F < t ? 0 : 0.6, sq: 0.11 * bump(F, o + 1, 1, 6) + 0.05 * bump(F, o + 9, 1, 5) };
};
/** He was talking to his camera. */
const doomO1 = (F: number): Card => {
  const t = b.turn;
  const pose = poseKey(D, F, [
    [CUTS.o1[0] - 2, H(D, { turn: 10, lean: 6, head: 4, fingR: FIST, fingL: CLAW, handL: -164 }, [0.34, -0.46], [-0.46, -0.04])],
    [t - 1, H(D, { turn: 10, lean: 6, head: 3, fingR: FIST, fingL: CLAW, handL: -164 }, [0.34, -0.46], [-0.46, -0.06])],
    [t + 3, H(D, { turn: 4, headTurn: -30, lean: 1, head: 0, fingR: OPEN, fingL: OPEN }, [0.36, -0.44], [-0.42, -0.24]), "snap"], // his head goes round first
    [t + 9, H(D, { turn: -24, headTurn: -4, lean: -9, head: -7, fingR: OPENW, fingL: OPENW }, [0.5, -0.12], [-0.52, -0.06]), "back"], // and then the rest of him
    [CUTS.o1[1], H(D, { turn: -26, headTurn: -4, lean: 5, head: 5, fingR: OPEN, fingL: OPEN }, [0.42, -0.36], [-0.46, -0.3])],
  ]);
  return { w: D, pose, tr: [[0, { mood: "angry", expr: "shout", gaze: [0.4, 0], brow: -1 }], [t + 1, { mood: "neutral", gaze: [-1.5, 0], brow: 0.3 }], [t + 6, { mood: "wide", gaze: [-1.5, -0.2], brow: 1 }], [t + 15, { mood: "angry", expr: "suspicious", gaze: [-1.5, -0.2], brow: 0.3 }]], glow: 0.55, wind: 0.2 + 0.7 * bump(F, t + 6, 4, 12), k: 2, live: 0.6 };
};
/** "How'd you get OUT?" Both hands ask it. Behind him somebody waves. */
const doomO2 = (F: number): Card => {
  const a = CUTS.o2[0];
  const o = c_.get + 5;
  const sp = say(F, c_.how - 2, o + 6);
  const pose = poseKey(D, F, [
    [a - 2, H(D, { turn: -24, headTurn: -2, lean: 5, head: 4, fingR: OPEN, fingL: POINT }, [0.36, -0.44], [-0.54, -0.1])],
    [a + 5, H(D, { turn: -22, headTurn: -4, lean: -5, head: -5, fingR: OPENW, fingL: POINT }, [0.52, -0.16], [-0.66, 0.02]), "back"],
    [o - 5, H(D, { turn: -20, headTurn: -4, lean: 4, head: 6, fingR: OPENW, fingL: OPENW }, [0.5, -0.28], [-0.5, -0.24])],
    [o, H(D, { turn: -16, headTurn: -6, lean: -7, head: -8, fingR: OPENW, fingL: OPENW }, [0.62, 0.0], [-0.62, 0.02]), "back"],
    [CUTS.o2[1], H(D, { turn: -16, headTurn: -6, lean: -3, head: -2, fingR: OPENW, fingL: OPENW }, [0.56, -0.12], [-0.56, -0.1])],
  ]);
  return { w: D, pose: { ...pose, head: (pose.head ?? 0) + 4 * sp.beat }, tr: [[0, { mood: "angry", expr: "suspicious", gaze: [-1.5, -0.1], brow: 0.2 }], [o - 3, { mood: "wide", gaze: [-1.5, -0.1], brow: 1 }]], glow: 0.55 + 0.15 * sp.open, k: 5, live: 0.7 };
};

// ================================================================== the fight
/** Five fingers, five lights. */
const doomG1 = (F: number): Card => {
  const t = b.tip;
  const pose = poseKey(D, F, [
    [CUTS.g1[0] - 2, H(D, { turn: 8, lean: -2, head: 3, headTurn: 6, fingR: FIST, fingL: FIST, handR: 178 }, [0.36, -0.12], [-0.34, -0.46])],
    [t, H(D, { turn: 8, lean: -3, head: 5, headTurn: 10, fingR: { c: 0.3, s: 0.6, t: 0.8 }, fingL: FIST, handR: 178 }, [0.4, 0.16], [-0.34, -0.46]), "back"],
    [t + 12, H(D, { turn: 8, lean: -3, head: 6, headTurn: 10, fingR: OPENW, fingL: FIST, handR: 178 }, [0.41, 0.2], [-0.34, -0.46])],
    [CUTS.g1[1] - 2, H(D, { turn: 10, lean: 3, head: 7, headTurn: 2, fingR: OPENW, fingL: FIST, handR: 176 }, [0.43, 0.18], [-0.34, -0.46])],
  ]);
  return { w: D, pose, tr: [[0, { mood: "angry", gaze: [1.0, 0.4], brow: -0.4 }], [t + 13, { mood: "angry", expr: "grin", gaze: [0.2, 0], brow: -1 }]], glow: 0.6, k: 3, live: 0.5 };
};
const sweepA = (F: number) => key(F, [[CUTS.g2[0], 11], [CUTS.g2[0] + 5, 10], [CUTS.g2[0] + 13, 0.5], [CUTS.g2[1] - 4, 0.5], [CUTS.g2[1] + 2, 3]]);
const doomG2 = (F: number): Card => {
  const a = (sweepA(F) * Math.PI) / 180;
  const g = CUTS.g2[0];
  const kick = 0.02 * noise(F * 1.8, 1);
  const pose = H(D, { turn: 30, lean: 5 + 5 * bump(F, g + 1, 2, 10), head: -2, legR: [22, 5], legL: [-20, -10], fingR: OPENW, fingL: FIST, handR: 90 + (sweepA(F)) }, [0.8 * Math.cos(a) + kick, 0.8 * Math.sin(a) - kick], [-0.42, -0.36]);
  return { w: D, pose, tr: [[0, { mood: "angry", expr: "shout", gaze: [1.4, 0], brow: -1 }]], glow: 0.6, wind: 0.7, k: 6, live: 0.6 };
};
/** Under them, bent over backwards ... */
const spideyG2 = (F: number): Card => {
  const w = S;
  const g = CUTS.g2[0];
  const f: PP = { turn: 30, fingR: OPENW, fingL: OPENW };
  const pose = poseKey(w, F, [
    [g - 2, H(w, { ...f, ...squat(0.1, 0.18, -0.2), lean: 6, head: -2 }, [0.42, -0.3], [-0.4, -0.34])],
    [g + 2, H(w, { ...f, ...squat(0.12, 0.2, -0.2), lean: -4, head: -4 }, [0.46, -0.1], [-0.44, -0.14])],
    [g + 9, H(w, { ...f, legR: [68, -20], legL: [42, -58], lean: -70, head: 12 }, [0.64, -0.1], [-0.46, -0.52]), "io"], // (nothing over his face: one hand to the man who shoots, one down behind him)
    [g + 18, H(w, { ...f, legR: [71, -20], legL: [44, -60], lean: -75, head: 16 }, [0.66, -0.02], [-0.42, -0.56])],
    [g + 24, H(w, { ...f, ...squat(0.24, 0.24, -0.22), lean: -14, head: -4 }, [0.5, -0.1], [-0.52, -0.2])],
  ]);
  return { w, face: -1, pose, tr: [[0, { mood: "angry", brow: -0.4 }], [g + 3, { mood: "wide", brow: 1 }]], live: 0, wind: 0.5, k: 2 };
};
/** ... and flat through the middle of them. */
const spideyG3 = (F: number): Card => {
  const w = S;
  const g = CUTS.g3[0];
  const j = b.jump;
  const f: PP = { turn: 26, fingR: OPEN, fingL: OPEN };
  const pose = poseKey(w, F, [
    [g - 2, H(w, { ...f, lean: 6, head: -8, legR: [16, 2], legL: [-14, -34], hipY: hip(w, 0.86) }, [0.4, 0.5], [-0.3, 0.6])],
    [g + 3, H(w, { ...f, lean: 4, head: -8, legR: [10, 0], legL: [-14, -30], hipY: hip(w, 1.32) }, [0.34, 0.74], [-0.2, 0.76]), "out"],
    [j - 1, H(w, { ...f, lean: 4, head: -8, legR: [12, -6], legL: [-10, -20], hipY: hip(w, 1.47) }, [0.18, 0.82], [-0.14, 0.82]), "lin"],
    [j + 5, H(w, { ...f, lean: 6, head: -6, legR: [14, -10], legL: [-8, -24], hipY: hip(w, 1.44) }, [0.3, 0.74], [-0.3, 0.7])],
    [CUTS.g3[1] - 1, H(w, { ...f, lean: 10, head: -4, legR: [56, -20], legL: [34, -40], hipY: hip(w, 1.1) }, [0.6, 0.1], [-0.5, 0.2]), "in"],
  ]);
  return { w, face: -1, x: key(F, [[g, 0.5], [CUTS.g3[1], -0.32, "lin"]]), pose, tr: [[0, { mood: "wide", brow: 1 }]], live: 0, wind: 0.9 };
};
const spideyG3El = (F: number) => {
  const c = spideyG3(F);
  const g = CUTS.g3[0];
  const y = (c.pose.hipY ?? 1) * heroHeight(c.w);
  const r = key(F, [[g, 44], [g + 4, 82, "io"], [b.jump + 6, 102], [CUTS.g3[1], 58]]); // head to the left (he is mirrored: forward), flat in the air
  return (
    <group position={[c.x ?? 0, y, 0]} rotation={[0, 0, (r * Math.PI) / 180]}>
      <group position={[-(c.x ?? 0), -y, 0]}>{show(F, c)}</group>
    </group>
  );
};
/** The handle, all the way over. */
const doomP1 = (F: number): Card => {
  const l = b.lever;
  const a = key(F, [[l - 4, 0.3], [l, -0.95], [l + 3, -0.85]]);
  const top: Pt = m_(-1.92 + 0.42 * Math.sin(a) - R.pull[0], 0.82 + 0.42 * Math.cos(a));
  const k = key(F, [[l - 4, 0], [l, 1]]);
  const base: PP = { turn: 26, lean: -4 + 17 * k, head: 2 - 3 * k, legR: [16 + 8 * k, 4], legL: [-14 - 6 * k, -4 - 8 * k], fingR: FIST, fingL: CLAW };
  const p0 = H(D, base, [0.4, -0.3], [-0.44, 0.06 + 0.2 * k]);
  return { w: D, face: -1, pose: palm(D, p0, [-top[0], top[1]], "armR", 0.09), tr: [[0, { mood: "angry", expr: "grin", gaze: [-0.9, 0.1], brow: -1 }], [l, { mood: "angry", expr: "shout", gaze: [-1.2, -0.2], brow: -1 }]], glow: 0.6, live: 0, wind: 0.3 + 0.5 * k };
};
/** No floor. A moment to think about it. Then down, and one hand up. */
const spideyP2 = (F: number): Card => {
  const w = S;
  const p = b.plates;
  const wb = b.web;
  const f: PP = { turn: 12, fingR: OPENW, fingL: OPENW };
  const ped = F < p + 9 ? Math.sin(F * 1.5) : 0;
  const y = key(F, [[p + 6, 0], [p + 8, 0.06], [wb + 1, m_(0, -1.35)[1], "in"], [wb + 4, m_(0, -1.52)[1], "out"], [CUTS.p3[0], m_(0, 0.55)[1]]]);
  const pose = poseKey(w, F, [
    [p - 2, H(w, { ...f, lean: 2, head: 4 }, [0.42, -0.36], [-0.42, -0.36])],
    [p + 4, H(w, { ...f, lean: 0, head: 22, legR: [18, 2], legL: [-18, -2] }, [0.62, -0.04], [-0.62, -0.04]), "back"], // he looks down
    [p + 8, H(w, { ...f, lean: 0, head: -4, legR: [22, 4], legL: [-22, -4] }, [0.66, 0.16], [-0.66, 0.16])], // he looks at us
    [wb - 3, H(w, { ...f, lean: -3, head: -10, legR: [34, 6], legL: [-26, -30] }, [0.5, 0.6], [-0.56, 0.5]), "in"],
    [wb, H(w, { ...f, lean: -6, head: -16, legR: [20, -6], legL: [-16, -34], fingR: TWO }, [0.12, 0.83], [-0.56, 0.12]), "out"],
    [wb + 4, H(w, { ...f, lean: -4, head: -14, legR: [10, -4], legL: [-10, -20], fingR: FIST }, [0.08, 0.82], [-0.5, -0.1])],
    [CUTS.p3[0], H(w, { ...f, lean: 6, head: -4, legR: [44, -40], legL: [20, -56], fingR: FIST }, [0.06, 0.8], [-0.48, 0.1])],
  ]);
  return { w, y: y + SKY, pose: { ...pose, legR: [(pose.legR?.[0] ?? 0) + 16 * ped, (pose.legR?.[1] ?? 0) - 20 * ped], legL: [(pose.legL?.[0] ?? 0) + 16 * ped, (pose.legL?.[1] ?? 0) - 20 * ped] }, tr: [[0, { mood: "wide", brow: 1 }], [p + 8, { mood: "wide", brow: 0.4 }], [wb + 5, { mood: "angry", brow: -0.5 }]], live: 0, wind: 0.8 };
};
/** Round on the web, both feet first; and Doom under them. Both on one card, so the soles are really on his chest. */
const HOOK: Pt = m_(0.42 + 0.46, 3.45);
const DOOMX = m_(-1.3 + 0.46, 0)[0];
const hitAt = (): Pt => {
  const J = heroJoints(D, poseOf(doomP3(b.kick), b.kick));
  return [DOOMX + J.chest[0] + 0.24, J.chest[1] - 0.02];
};
const doomP3 = (F: number): Card => {
  const k = b.kick;
  const fly = key(F, [[k + 2, 0], [k + 5, 0.55, "in"], [k + 9, 1.6, "lin"]]);
  const pose = poseKey(D, F, [
    [k - 13, H(D, { turn: 26, lean: 5, head: 5, fingR: OPEN, fingL: CLAW }, [0.44, -0.4], [-0.42, -0.4])], // he looks into the hole
    [k - 8, H(D, { turn: 28, lean: 6, head: 6, fingR: OPEN, fingL: CLAW }, [0.44, -0.38], [-0.42, -0.4])],
    [k - 2, H(D, { turn: 26, lean: -6, head: -7, fingR: OPENW, fingL: OPENW }, [0.56, -0.02], [-0.5, -0.02])], // and up
    [k, H(D, { turn: 24, lean: -5, head: 2, legR: [18, 2], legL: [-18, -14], fingR: OPENW, fingL: OPENW }, [0.54, -0.04], [-0.54, 0.04]), "lin"],
    [k + 2, H(D, { turn: 24, lean: 6, head: 26, legR: [38, 4], legL: [8, -20], fingR: OPENW, fingL: OPENW }, [0.72, -0.14], [0.02, -0.7]), "out"], // round the feet
    [k + 7, H(D, { turn: 26, lean: 12, head: 18, legR: [74, 44], legL: [48, 16], fingR: OPENW, fingL: OPENW }, [0.76, 0.06], [0.1, -0.5])],
  ]);
  return { w: D, x: DOOMX - fly, y: 0.3 * Math.min(1, fly), pose, tr: [[0, { mood: "angry", expr: "grin", gaze: [1, -1.2], brow: -0.7 }], [k - 4, { mood: "wide", gaze: [1.4, 0.8], brow: 1 }], [k, { mood: "wide", gaze: [0.8, -1], brow: 1 }]], glow: 0.6, live: 0, wind: key(F, [[k - 3, 0.2], [k + 2, 1]]) };
};
const spideyP3 = (F: number): Card => {
  const w = S;
  const k = b.kick;
  const th = key(F, [[CUTS.p3[0], 38], [k, -20, "lin"], [k + 3, -19], [k + 9, 12]]);
  const f: PP = { turn: 24, hipY: 0, fingR: FIST, fingL: FIST };
  const pose = poseKey(w, F, [
    [CUTS.p3[0] - 1, H(w, { ...f, lean: 0, head: 6, legR: [40, -40], legL: [10, -60] }, [0.1, 0.8], [-0.02, 0.72])],
    [k - 5, H(w, { ...f, lean: 4, head: 14, legR: [96, 10], legL: [80, -10] }, [0.1, 0.8], [-0.02, 0.72])], // knees up to his chest
    [k, H(w, { ...f, lean: -10, head: 16, legR: [71, 73], legL: [62, 68], footR: -40, footL: -40 }, [0.14, 0.82], [0.02, 0.76]), "in"],
    [k + 3, H(w, { ...f, lean: -8, head: 14, legR: [76, 60], legL: [68, 52], footR: -40, footL: -40 }, [0.14, 0.81], [0.02, 0.75])],
    [k + 9, H(w, { ...f, lean: -4, head: 4, legR: [50, -10], legL: [26, -40] }, [0.12, 0.8], [0.0, 0.72])],
  ]);
  const L = 1.5 / U;
  const hands = (t: number): Pt => [HOOK[0] + L * Math.sin((t * Math.PI) / 180), HOOK[1] - L * Math.cos((t * Math.PI) / 180)];
  const c: Card = { w, face: -1, rot: th, pose, tr: [[0, { mood: "angry", brow: -1 }]], live: 0, wind: 0.8 };
  const J = heroJoints(w, pose);
  const hq = place(c, J.armR.ha);
  const p = hands(th);
  c.x = p[0] - hq[0];
  c.y = p[1] - hq[1];
  return c;
};
const spideyP3At = (F: number): Card => { // (moved so that his soles meet the chest exactly on the beat)
  const k = b.kick;
  const at = spideyP3(k);
  const J = heroJoints(at.w, at.pose);
  const sole = place(at, [J.legR.ankle[0] + 0.07, J.legR.ankle[1] - 0.03]);
  const to = hitAt();
  const g = key(F, [[CUTS.p3[0], 0.3], [k, 1], [k + 9, 1]]);
  const c = spideyP3(F);
  return { ...c, x: (c.x ?? 0) + (to[0] - sole[0]) * g, y: (c.y ?? 0) + (to[1] - sole[1]) * g };
};
/** Up on one knee's worth of dignity, and a light in the whole of his hand. */
const doomN1 = (F: number): Card => {
  const p = b.palm;
  const a = CUTS.n1[0];
  const pose = poseKey(D, F, [
    [a - 2, H(D, { ...squat(0.26, 0.28, -0.26), turn: 28, lean: 12, head: 10, fingR: FIST, fingL: OPEN }, [0.4, -0.46], [-0.5, -0.3])],
    [p - 2, H(D, { ...squat(0.18, 0.28, -0.26), turn: 28, lean: -4, head: 2, fingR: FIST, fingL: FIST, handR: 150 }, [0.34, -0.12], [-0.46, -0.3])],
    [p + 1, H(D, { ...squat(0.1, 0.3, -0.26), turn: 28, lean: 11, head: -5, fingR: OPENW, fingL: FIST, handR: 132 }, [0.7, 0.04], [-0.5, -0.2]), "snap"],
    [CUTS.n1[1] + 1, H(D, { ...squat(0.08, 0.3, -0.26), turn: 28, lean: 13, head: -6, fingR: OPENW, fingL: FIST, handR: 132 }, [0.73, 0.06], [-0.5, -0.16])],
  ]);
  return { w: D, pose, tr: [[0, { mood: "angry", expr: "grit", gaze: [1.3, 0], brow: -1 }], [p, { mood: "angry", expr: "shout", gaze: [1.4, 0], brow: -1 }]], glow: 0.6, live: 0.4, wind: key(F, [[p - 1, 0.1], [p + 3, 0.9]]), k: 4 };
};
/** He sees nothing: one arm out in front of it, one behind him for something to hold on to. */
const spideyN2 = (F: number): Card => {
  const w = S;
  const a = CUTS.n2[0];
  const pose = poseKey(w, F, [
    [a - 2, H(w, { turn: 30, lean: 2, head: 0, legR: [20, 4], legL: [-18, -6], fingR: OPEN, fingL: OPEN }, [0.5, -0.1], [-0.44, -0.3])],
    [a + 3, H(w, { turn: 18, headTurn: -30, lean: -15, head: -10, legR: [12, -6], legL: [-26, -10], fingR: OPENW, fingL: OPENW }, [0.62, 0.24], [-0.6, -0.1]), "out"],
    [a + 9, H(w, { turn: 14, headTurn: -26, lean: -4, head: 6, legR: [22, 2], legL: [-10, -24], fingR: OPENW, fingL: OPENW }, [0.6, 0.12], [-0.66, 0.02])],
    [a + 17, H(w, { turn: 18, headTurn: -20, lean: -12, head: -4, legR: [14, -4], legL: [-24, -10], fingR: OPENW, fingL: OPENW }, [0.64, 0.2], [-0.62, -0.12])],
  ]);
  return { w, face: -1, x: key(F, [[a, -0.1], [a + 16, 0.22]]), pose, tr: [[0, { mood: "wide", brow: 1 }], [a + 2, { mood: "angry", expr: "pain", brow: -1 }]], live: 0.6, wind: 0.6, k: 3, shut: 0.45 };
};
/** All of it, with both hands. */
const doomN3 = (F: number): Card => {
  const t = b.beam;
  const j = F > t ? 0.012 * noise(F * 1.7, 5) : 0;
  const pose = poseKey(D, F, [
    [CUTS.n3[0] - 2, H(D, { ...squat(0.1, 0.24, -0.26), turn: 30, lean: -10, head: 4, fingR: OPENW, fingL: OPENW, handR: 100, handL: 100 }, [0.3, -0.14], [0.1, -0.34])],
    [t, H(D, { ...squat(0.08, 0.3, -0.3), turn: 32, lean: 13, head: -5, fingR: OPENW, fingL: OPENW, handR: 92, handL: 92 }, [0.76 + j, 0.02 + j], [0.64, -0.06]), "snap"],
    [CUTS.n3[1], H(D, { ...squat(0.1, 0.32, -0.32), turn: 32, lean: 17, head: -7, fingR: OPENW, fingL: OPENW, handR: 92, handL: 92 }, [0.78 + j, 0.02 - j], [0.66, -0.06])],
  ]);
  return { w: D, pose, tr: [[0, { mood: "angry", expr: "shout", gaze: [1.4, 0], brow: -1 }]], glow: 0.65, wind: 0.95, live: 0.4, k: 7 };
};
/** Behind a sheet of steel, heels in, going backwards all the same. */
const spideyN3 = (F: number): Card => {
  const w = S;
  const a = CUTS.n3[0];
  const t = b.beam + 2;
  const j = F > t ? noise(F * 1.9, 3) : 0;
  const f: PP = { turn: 32, fingR: OPENW, fingL: OPENW, handR: 172, handL: 172 };
  const pose = poseKey(w, F, [
    [a - 1, H(w, { ...f, ...squat(0.05, 0.24, -0.24), lean: 2, head: 0 }, [0.52, -0.02], [0.3, -0.2])],
    [t, H(w, { ...f, legR: [30, 4], legL: [-26, -16], lean: 8, head: 4 }, [0.54, 0.0], [0.32, -0.18])],
    [t + 4, H(w, { ...f, legR: [36, 8], legL: [-32, -24], lean: 14, head: 0 }, [0.44, 0.0], [0.3, -0.16]), "out"],
    [CUTS.n3[1] + 1, H(w, { ...f, ...squat(0.12, 0.34, -0.34), lean: 17, head: 8 }, [0.4, 0.0], [0.28, -0.16])],
  ]);
  return { w, face: -1, x: key(F, [[t, 0], [CUTS.n3[1], 0.2]]), pose: { ...pose, lean: (pose.lean ?? 0) + 1.2 * j }, tr: [[0, { mood: "wide", brow: 1 }], [t + 2, { mood: "angry", brow: -1 }]], live: 0, wind: 0.7, k: 2 };
};

// ================================================================== the Fantastic Four
const thingU1 = (F: number): Card => {
  const w: HeroWho = "thing2";
  const d = b.door;
  const step = Math.sin(((F - d) / 11) * Math.PI);
  const pose = poseKey(w, F, [
    [d - 1, H(w, { turn: 4, lean: 6, head: 2, fingR: FIST, fingL: FIST }, [0.52, 0.12], [-0.46, -0.3])], // the fist the door met
    [d + 7, H(w, { turn: 6, lean: 6, head: 3, fingR: FIST, fingL: FIST }, [0.56, -0.06], [-0.5, -0.24])],
    [d + 14, H(w, { turn: 0, lean: 0, head: 0, fingR: FIST, fingL: FIST }, [0.44, -0.36], [-0.46, -0.34])],
    [d + 22, H(w, { turn: 0, lean: 0, head: 5, legR: [15, 3], legL: [-15, -3], fingR: FIST, fingL: FIST }, [0.46, -0.28], [-0.46, -0.28]), "back"],
  ]);
  const on = key(F, [[d + 14, 1], [d + 19, 0]]);
  return { w, y: 0.05 * Math.abs(step) * on, pose: { ...pose, lean: (pose.lean ?? 0) + 5 * step * on, legR: [(pose.legR?.[0] ?? 12) + 10 * Math.max(0, step) * on, -24 * Math.max(0, step) * on], legL: [(pose.legL?.[0] ?? -12) - 10 * Math.max(0, -step) * on, 24 * Math.max(0, -step) * on] }, tr: [[0, { mood: "angry", expr: "shout", gaze: [-0.5, -0.1], brow: -1 }], [d + 13, { mood: "angry", expr: "grin", gaze: [-1.1, -0.1], brow: -0.6 }]], k: 3, live: 0.4, sq: 0.03 * bump(F, d + 11, 1, 5) };
};
/** He comes in burning, both hands first. */
const torchU2 = (F: number): Card => {
  const w: HeroWho = "torch2";
  const t = b.torch;
  const j = F > t + 2 ? 0.012 * noise(F * 1.8, 4) : 0;
  const f: PP = { turn: 32, fingR: OPENW, fingL: OPENW, hipY: hip(w, 0.86), handR: 92, handL: 92 };
  const pose = poseKey(w, F, [
    [t - 5, H(w, { ...f, lean: 40, head: -22, legR: [-30, -58], legL: [-46, -74] }, [0.5, 0.2], [-0.4, 0.06])],
    [t + 2, H(w, { ...f, lean: 30, head: -18, legR: [-18, -54], legL: [-36, -72] }, [0.76 + j, 0.02 + j], [0.62, -0.08]), "out"],
    [CUTS.u2[1] + 2, H(w, { ...f, lean: 27, head: -15, legR: [-14, -50], legL: [-32, -70] }, [0.78 + j, 0.02 - j], [0.64, -0.08])],
  ]);
  return { w, face: -1, pose, tr: [[0, { mood: "angry", expr: "shout", gaze: [1.4, 0], brow: -1 }], [t + 11, { mood: "angry", expr: "grin", gaze: [1.4, 0], brow: -0.8 }]], wind: 1, live: 0.5, k: 5, glow: 0.4 };
};
const doomU2 = (F: number): Card => {
  const t = b.torch + 4;
  const j = 0.012 * noise(F * 1.7, 5);
  const back = F > t ? noise(F * 1.5, 2) : 0;
  const pose = poseKey(D, F, [
    [CUTS.u2[0] - 6, H(D, { ...squat(0.08, 0.32, -0.32), turn: 32, lean: 14, head: -6, fingR: OPENW, fingL: OPENW, handR: 92, handL: 92 }, [0.77 + j, 0.02 + j], [0.65, -0.06])],
    [t, H(D, { ...squat(0.08, 0.32, -0.32), turn: 32, lean: 12, head: -8, fingR: OPENW, fingL: OPENW, handR: 92, handL: 92 }, [0.77 + j, 0.03 + j], [0.65, -0.05])],
    [t + 5, H(D, { ...squat(0.14, 0.36, -0.34), turn: 32, lean: 2, head: -10, fingR: OPENW, fingL: OPENW, handR: 92, handL: 92 }, [0.66 + j, 0.04 + j], [0.54, -0.04]), "out"],
    [CUTS.u2[1] + 2, H(D, { ...squat(0.18, 0.36, -0.34), turn: 32, lean: -3, head: -8, fingR: OPENW, fingL: OPENW, handR: 92, handL: 92 }, [0.62 + j, 0.05 + j], [0.5, -0.03])],
  ]);
  return { w: D, x: key(F, [[t, 0], [CUTS.u2[1], -0.16]]), pose: { ...pose, lean: (pose.lean ?? 0) + back }, tr: [[0, { mood: "angry", expr: "shout", gaze: [1.4, 0], brow: -1 }], [t + 1, { mood: "wide", gaze: [1.4, 0.2], brow: 1 }], [t + 9, { mood: "angry", expr: "grit", gaze: [1.4, 0.2], brow: -0.8 }]], glow: 0.65, wind: 0.95, live: 0, k: 7 };
};
/** Four of them, side by side: they do not have to do anything. */
const four: Record<string, (F: number) => React.ReactNode> = {
  thing: (F) => {
    const a = CUTS.u3[0];
    const pose = poseKey("thing2", F, [[a - 3, H("thing2", { turn: -14, lean: 0, head: 3, legR: [14, 3], legL: [-14, -3], fingR: FIST, fingL: FIST }, [0.42, -0.36], [-0.44, -0.34])], [a + 5, H("thing2", { turn: -14, lean: 3, head: 5, legR: [14, 3], legL: [-14, -3], fingR: FIST, fingL: FIST }, [0.44, -0.2], [-0.46, -0.16]), "back"], [a + 14, H("thing2", { turn: -14, lean: -3, head: -2, legR: [14, 3], legL: [-14, -3], fingR: FIST, fingL: FIST }, [0.44, -0.34], [-0.46, -0.3])], [a + 22, H("thing2", { turn: -14, lean: 2, head: 4, legR: [14, 3], legL: [-14, -3], fingR: FIST, fingL: FIST }, [0.45, -0.24], [-0.47, -0.2])]]);
    return show(F, { w: "thing2", pose, tr: [[0, { mood: "angry", expr: "grin", gaze: [-1.2, 0], brow: -0.7 }], [a + 12, { mood: "angry", expr: "suspicious", gaze: [-1.2, 0.2], brow: 0.3 }]], k: 1 });
  },
  reed: (F) => {
    const a = CUTS.u3[0];
    const w: HeroWho = "reed3";
    const s = key(F, [[a + 1, 0], [a + 9, 1, "back"]]);
    const base = poseKey(w, F, [[a - 3, H(w, { turn: -18, lean: 0, head: 0, fingL: HOLD }, [0.16, -0.7], [-0.3, -0.5])], [a + 9, H(w, { turn: -20, lean: -3, head: 1, fingL: POINT }, [0.18, -0.68], [-0.8, 0.02])]]);
    const q = F > a + 9 ? Math.exp((a + 9 - F) / 10) * Math.sin((F - a - 9) * 0.85) : 0; // (rubber: it goes on swinging when it is out)
    const pose: PP = s > 0.02 ? { ...base, armL: [-94 + 6 * q, -88 - 10 * q], armLK: [1 + 0.75 * s, 1 + 0.85 * s + 0.12 * q], head: (base.head ?? 0) + 3 * q, lean: (base.lean ?? 0) - 2 * q } : base; // (he can)
    return show(F, { w, pose: F < a + 5 ? base : pose, tr: [[0, { mood: "neutral", gaze: [-1.3, 0], brow: 0 }], [a + 4, { mood: "angry", expr: "suspicious", gaze: [-1.3, 0], brow: -0.4 }]], k: 6, live: F < a + 5 ? 1 : 0 });
  },
  sue: (F) => {
    const a = CUTS.u3[0];
    const w: HeroWho = "sue2";
    const pose = poseKey(w, F, [[a - 3, H(w, { turn: -16, lean: 0, head: 2 }, [0.26, -0.5], [-0.2, -0.66])], [a + 11, H(w, { turn: -18, lean: 0, head: -3, fingL: OPENW, fingR: HOLD, handL: -176 }, [0.26, -0.48], [-0.44, 0.1]), "back"], [a + 22, H(w, { turn: -13, lean: 3, head: 4, fingL: OPENW, fingR: HOLD, handL: -170 }, [0.3, -0.46], [-0.5, 0.0])]]);
    return show(F, { w, pose, tr: [[0, { mood: "neutral", gaze: [-1.3, 0], brow: 0.2 }], [a + 8, { mood: "smirk", gaze: [-1.3, 0], brow: -0.2 }]], k: 8, wind: 0.25 });
  },
  torch: (F) => {
    if (F < CUTS.u2[1]) return show(F, torchU2(F));
    const w: HeroWho = "torch2";
    const a = CUTS.u3[0];
    const pose = poseKey(w, F, [[a - 3, H(w, { turn: -20, lean: -6, head: 4, legR: [10, -26], legL: [-14, -44], fingR: FIST, fingL: FIST }, [0.44, -0.4], [-0.46, -0.3])], [a + 14, H(w, { turn: -20, lean: -2, head: 3, legR: [12, -30], legL: [-12, -48], fingR: FIST, fingL: OPENW }, [0.44, -0.38], [-0.52, 0.0])]]);
    return show(F, { w, pose, tr: [[0, { mood: "angry", expr: "grin", gaze: [-1.3, 0], brow: -0.6 }]], k: 5, wind: 0.7, glow: 0.4 });
  },
};
/** One, two, three, four. No. */
const doomU4 = (F: number): Card => {
  const a = CUTS.u4[0];
  const g = b.go;
  const pose = poseKey(D, F, [
    [a - 2, H(D, { turn: 24, lean: 6, head: 2, fingR: OPENW, fingL: OPEN }, [0.5, -0.2], [-0.4, -0.4])],
    [a + 3, H(D, { turn: 18, lean: -3, head: -2, fingR: OPEN, fingL: OPEN }, [0.36, -0.42], [-0.36, -0.42])],
    [g, H(D, { ...squat(0.1, 0.1, -0.1), turn: 6, lean: 0, head: 3, fingR: FIST, fingL: FIST }, [0.26, -0.6], [-0.26, -0.6])],
    [g + 4, H(D, { turn: 4, lean: 0, head: -8, legR: [4, -2], legL: [-4, -6], fingR: FIST, fingL: FIST }, [0.22, -0.72], [-0.22, -0.72]), "out"],
    [g + 25, H(D, { turn: 4, lean: 0, head: -10, legR: [4, -4], legL: [-4, -8], fingR: FIST, fingL: FIST }, [0.2, -0.74], [-0.2, -0.74])],
  ]);
  return { w: D, pose, tr: [[0, { mood: "wide", gaze: [0.8, 0], brow: 0.8 }], [a + 2, { mood: "wide", gaze: [1.4, 0], brow: 1 }], [a + 4, { mood: "neutral", expr: "suspicious", gaze: [0, 0], brow: 0.2 }], [g + 2, { mood: "angry", gaze: [0, 1], brow: -0.4 }]], glow: 0.55, wind: key(F, [[g - 1, 0.1], [g + 4, 1]]), k: 4, live: 0.4 };
};
const spideyU4 = (F: number): Card => {
  const w = S;
  const g = b.go;
  const pose = poseKey(w, F, [
    [g - 6, H(w, { ...squat(0.12, 0.2, -0.2), turn: 22, lean: 6, head: 4, fingR: FIST, fingL: FIST }, [0.4, -0.2], [-0.4, -0.24])],
    [g + 2, H(w, { turn: 20, lean: 0, head: -8, fingR: OPEN, fingL: OPEN }, [0.36, -0.4], [-0.36, -0.42])],
    [g + 10, H(w, { turn: 12, lean: -5, head: -20, fingR: HOLD, fingL: HOLD }, [0.2, -0.68], [-0.2, -0.68])],
    [g + 16, H(w, { turn: 8, lean: -3, head: -12, fingR: OPENW, fingL: OPENW }, [0.56, -0.26], [-0.56, -0.26]), "back"],
    [g + 26, H(w, { turn: 8, lean: -2, head: -8, fingR: OPENW, fingL: OPENW }, [0.54, -0.32], [-0.54, -0.32])],
  ]);
  return { w, face: -1, pose, tr: [[0, { mood: "angry", brow: -0.4 }], [g, { mood: "wide", brow: 1 }], [g + 14, { mood: "smirk", brow: 0.9 }]], k: 6 };
};

// ================================================================== who says he did it
const flashR1 = (F: number): Card => {
  const w = FL;
  const a = CUTS.r1[0];
  const p = b.proud;
  const sp = say(F, a, c_.did);
  const hips = (q: PP) => put(w, { ...q, fingR: FIST, fingL: FIST, handR: -30, handL: 30 }, [0.37, 1.46], [-0.37, 1.46]);
  const pose = poseKey(w, F, [
    [a - 2, H(w, { turn: 14, lean: -2, head: -2, fingR: FIST, fingL: FIST }, [0.5, 0.1], [-0.4, -0.3])],
    [a + 7, H(w, { turn: 26, lean: 13, head: -4, legR: [26, 6], legL: [-20, -10], fingR: FIST, fingL: FIST }, [0.84, 0.04], [-0.44, -0.3]), "snap"], // the punch he never threw
    [a + 12, H(w, { turn: 24, lean: 9, head: -4, legR: [24, 6], legL: [-20, -10], fingR: FIST, fingL: FIST }, [0.78, 0.04], [-0.44, -0.3])],
    [p + 4, hips({ turn: 4, lean: -7, head: -7, legR: [12, 2], legL: [-12, -2] }), "io"], // the hero of the story: Spider-Man stands like this at the end
    [p + 10, hips({ turn: 4, lean: -5, head: -4, legR: [12, 2], legL: [-12, -2] })],
    [CUTS.r1[1], hips({ turn: 2, lean: -9, head: -14, legR: [12, 2], legL: [-12, -2] })], // and the chin goes up
  ]);
  return { w, pose: { ...pose, head: (pose.head ?? 0) + 3 * sp.beat }, talk: F < p + 9 ? sp.open : 0, tr: [[0, { mood: "smirk", expr: "shout", gaze: [0.4, 0], brow: 0.5 }], [p, { mood: "smirk", expr: "grin", gaze: [0, 0], brow: 0.8 }]], k: 3 };
};
const flashR2 = (F: number): Card => {
  const w = FL;
  const pose = H(w, { turn: 0, lean: -5, head: -8, fingR: FIST, fingL: FIST }, [0.36, 0.62 + 0.05 * Math.sin(F * 0.7)], [-0.36, 0.62 + 0.05 * Math.sin(F * 0.7 + 1)]);
  return { w, pose, tr: [[0, { mood: "smirk", expr: "laugh", gaze: [0, 0.4], brow: 0.8 }]], k: 3 };
};
const fan = (w: HeroWho, face: 1 | -1, late: number, k: number, up: PP) => (F: number): React.ReactNode => {
  const a = CUTS.r1[0] + late;
  const p = b.proud + late;
  const bob = F > p + 3 ? Math.abs(Math.sin((F - p) * 0.42)) : 0;
  const listen = H(w, { turn: 26, lean: 3, head: -2, fingR: OPEN, fingL: HOLD }, [0.3, -0.42], [-0.2, -0.68]);
  const pose = poseKey(w, F, [[a - 6, listen], [a + 5, H(w, { turn: 24, lean: -5, head: -5, fingR: OPEN, fingL: OPEN }, [0.42, -0.14], [-0.4, -0.3]), "back"], [p, H(w, { turn: 26, lean: 2, head: -1, fingR: OPEN, fingL: OPEN }, [0.34, -0.36], [-0.3, -0.5])], [p + 7, up, "back"]]);
  return show(F, { w, face, y: 0.07 * bob, pose, tr: [[0, { mood: "wide", expr: "ooh", gaze: [1.2, 0.2], brow: 0.9 }], [p + 2, { mood: "smirk", expr: "laugh", gaze: [1.2, 0.3], brow: 0.8 }]], k });
};
/** He knows better, and he says nothing. */
const peterR2 = (F: number): Card => {
  const w = P;
  const s = b.sigh;
  const pose = poseKey(w, F, [
    [CUTS.r2[0] - 2, H(w, { turn: -6, headTurn: -14, lean: 0, head: 0 }, [0.15, -0.74], [-0.15, -0.74])],
    [s, H(w, { turn: 0, headTurn: 0, lean: 0, head: -3 }, [0.16, -0.72], [-0.16, -0.72])],
    [s + 7, H(w, { turn: 2, headTurn: 0, lean: 1, head: 6 }, [0.13, -0.77], [-0.13, -0.77])],
    [CUTS.r2[1], H(w, { turn: 2, headTurn: 0, lean: 1, head: 3 }, [0.14, -0.76], [-0.14, -0.76])],
  ]);
  return { w, pose, shut: key(F, [[s, 0], [s + 4, 1], [s + 9, 1], [s + 13, 0.35]]), tr: [[0, { mood: "neutral", expr: "suspicious", gaze: [-1.3, 0.1], brow: 0.2 }], [s - 1, { mood: "neutral", gaze: [0, 0], brow: 0 }], [s + 8, { mood: "sad", gaze: [0, 0], brow: 0.1 }]], k: 2, live: 0.5 };
};

// ================================================================== on the chimney
const winner = (F: number): Card => {
  const w = S;
  const a = CUTS.e1[0];
  const r = c_.ran;
  const e = CUTS.e2[0];
  const n = b.last;
  const hips = (p: PP) => put(w, { ...p, fingR: FIST, fingL: FIST, handR: -30, handL: 30 }, [0.33, 1.36], [-0.33, 1.36]);
  const pose = poseKey(w, F, [
    [a - 2, H(w, { turn: 22, lean: -3, head: -12, legR: [12, 2], legL: [-10, -4] }, [0.2, -0.62], [-0.2, -0.64])],
    [r - 5, H(w, { turn: 24, lean: -4, head: -14, legR: [12, 2], legL: [-10, -4] }, [0.24, -0.56], [-0.2, -0.64])],
    [r + 1, H(w, { turn: 28, lean: 2, head: -13, legR: [14, 3], legL: [-12, -6], fingR: POINT, handR: 130 }, [0.66, 0.42], [-0.22, -0.6]), "back"], // look at him go
    [r + 11, H(w, { turn: 28, lean: 1, head: -12, legR: [14, 3], legL: [-12, -6], fingR: POINT, handR: 130 }, [0.66, 0.44], [-0.22, -0.6])],
    [e - 4, H(w, { turn: 10, lean: -1, head: 0, legR: [12, 2], legL: [-12, -2], fingR: OPEN }, [0.42, -0.3], [-0.3, -0.5])],
    [e + 6, hips({ ...S0, turn: 4, lean: -4, head: -6, legR: [13, 2], legL: [-13, -2] }), "back"], // the winner
    [e + 11, hips({ ...S0, turn: 8, lean: -9, head: -15, legR: [13, 2], legL: [-13, -2] })], // chest out, chin up
    [n - 13, hips({ ...S0, turn: 0, headTurn: 8, lean: -1, head: 5, legR: [13, 2], legL: [-13, -2] })], // and a nod: yes, him
    [n - 6, hips({ ...S0, turn: -12, headTurn: -14, lean: -5, head: -16, legR: [13, 2], legL: [-13, -2] })], // there is something green up there
  ]);
  return { w, pose, tr: [[0, { mood: "wide", brow: 0.6 }], [r - 2, { mood: "smirk", brow: 0.9 }], [e - 9, { mood: "smirk", brow: 0.7 }], [n - 9, { mood: "wide", brow: 1 }]], k: 5, live: 0.6, wind: 0.2 };
};
const doomE1 = (F: number): Card => ({ w: D, rot: -52, pose: H(D, { turn: 26, lean: 0, head: -20, legR: [6, -4], legL: [-6, -10], fingR: FIST, fingL: FIST }, [0.16, -0.74], [-0.2, -0.72]), tr: [[0, { mood: "angry", gaze: [1, 0] }]], glow: 0.4, wind: 1, k: 2 });

const one = (id: string, el: React.ReactNode): Part => ({ id, el });
export const DOOM_TAKES: Record<string, (F: number) => Part[]> = {
  dsnow: (F) => [
    one("doom", pick(F, [["h1", (f) => show(f, doomH1(f))], ["h3", (f) => show(f, doomH2(f))], ["f4", (f) => show(f, doomF4(f))]])),
    one("fake", pick(F, [["h1", (f) => show(f, fakeH1(f))], ["h3", (f) => { const c = fakeSit(f); return show(f, c, f < b.lift - 2 ? <Blots c={c} F={f} k="sn" on={SNOWY} body={[[-0.3, 0.26, 0.1], [0.3, 0.24, 0.08]]} /> : <Blots c={c} F={f} k="sn" on={[]} body={[[-0.3, 0.26, 0.1], [0.3, 0.24, 0.08]]} />); }], ["f4", (f) => show(f, fakeBoo(f))]])),
  ],
  dday: (F) => [
    one("flash", pick(F, [["f1", flashF1], ["f2", flashF2], ["r1", (f) => show(f, flashR1(f))], ["r2", (f) => show(f, flashR2(f))]])),
    one("peter", pick(F, [["f2", peterF2El], ["r2", (f) => { const c = peterR2(f); return show(f, c, <Blots c={c} F={f} k="so" fill="#A9826E" ink={0} on={[[-0.085, 0.13, 0.034, 0.6], [0.05, 0.395, 0.03, 0.55]]} />); }]])),
    one("lupe", fan("lupe", 1, 3, 1, H("lupe", { turn: 22, lean: -4, head: -7, fingR: OPEN, fingL: OPEN }, [0.36, 0.46], [-0.34, 0.5]))(F)),
    one("dez", fan("dez", -1, 5, 2, H("dez", { turn: 22, lean: -5, head: -5, fingR: FIST, fingL: FIST }, [0.46, 0.4], [-0.46, 0.2]))(F)),
    one("mia", fan("mia", -1, 0, 3, H("mia", { turn: 24, lean: -3, head: -8, fingR: FIST, fingL: FIST }, [0.36, 0.66], [-0.36, 0.66]))(F)),
  ],
  dshop: (F) => [
    one("lupe", startled("lupe", F, 5, 1, 1, H("lupe", { turn: 26, lean: 2, head: 0, fingR: HOLD }, [0.24, -0.6], [-0.2, -0.66]), H("lupe", { turn: 28, lean: -9, head: -5, fingR: OPENW, fingL: OPENW }, [0.44, 0.02], [-0.42, -0.14]), H("lupe", { turn: 30, lean: 2, head: -3, fingR: POINT, fingL: OPEN }, [0.7, 0.26], [-0.34, -0.42]), [1.3, 0.3])),
    one("dez", startled("dez", F, 8, 2, -1, H("dez", { turn: 26, lean: 0, head: 2 }, [0.2, -0.66], [-0.2, -0.66]), H("dez", { turn: 26, lean: -8, head: -6, fingR: OPENW, fingL: OPENW }, [0.48, -0.1], [-0.46, -0.16]), H("dez", { turn: 28, lean: 4, head: -4, fingR: OPEN, fingL: OPEN }, [0.4, -0.38], [-0.34, -0.46]), [1.3, 0.3])),
    one("walt", startled("walt", F, 2, 3, -1, H("walt", { turn: 24, lean: 0, head: 3 }, [0.2, -0.66], [-0.2, -0.66]), H("walt", { turn: 26, lean: -10, head: -7, fingR: OPENW, fingL: OPENW }, [0.5, 0.0], [-0.44, -0.2]), H("walt", { turn: 26, lean: -4, head: -5, fingR: OPEN, fingL: OPEN }, [0.42, -0.3], [-0.36, -0.44]), [1.3, 0.4])),
  ],
  dhome: (F) => [one("peter", homeEl(F)), one("mask", maskEl(F))],
  droof: (F) => [
    one("spidey", pick(F, [["s1", swing1El], ["e2", (f) => { const c = winner(f); return show(f, c, <Sooty c={c} F={f} k="so" />); }]])),
    one("doom", show(F, doomE1(F))),
  ],
  dlair: (F) => [
    one("doom", pick(F, [["t3", (f) => show(f, doomT(f))], ["o1", (f) => show(f, doomO1(f))], ["o2", (f) => show(f, doomO2(f))], ["g1", (f) => show(f, doomG1(f))], ["g2", (f) => show(f, doomG2(f))], ["p1", (f) => show(f, doomP1(f))], ["n1", (f) => show(f, doomN1(f))], ["n3", (f) => show(f, doomN3(f))], ["u2", (f) => show(f, doomU2(f))], ["u4", (f) => show(f, doomU4(f))]])),
    one("fake", F < c_.howout ? show(F, fakeTube(F)) : fakeWave(F)),
    one("spidey", pick(F, ([["s2", santa], ["g2", spideyG2], ["g3", spideyG3], ["p2", spideyP2], ["n2", spideyN2], ["n3", spideyN3], ["u4", spideyU4]] as [string, (f: number) => Card][]).map(([n, fn]) => [n, (f: number) => (n === "g3" ? spideyG3El(f) : ((c: Card) => show(f, c, <Sooty c={c} F={f} k="so" />))(fn(f)))]))),
    one("kick", <>{show(F, doomP3(F))}{show(F, { ...spideyP3At(F), z: 0.6 })}</>),
    one("thing", F < CUTS.u1[1] ? show(F, thingU1(F)) : four.thing(F)),
    one("torch", four.torch(F)),
    one("reed", four.reed(F)),
    one("sue", four.sue(F)),
  ],
};

// ------------------------------------------------------------------ where lights leave a hand or land (scripts/doom_marks.mjs, dset.fx)
const chest = (c: Card, F: number, dx = 0, dy = 0): Pt => { const J = heroJoints(c.w, poseOf(c, F)); return place(c, [J.chest[0] + dx, J.chest[1] + dy]); };
const both = (c: Card, F: number, past = 0.9): Pt => { const p = joint(c, F, "armR", past), q = joint(c, F, "armL", past); return [Math.max(p[0], q[0]) * 0.5 + Math.min(p[0], q[0]) * 0.5, (p[1] + q[1]) / 2]; };
const span = (n: string): [number, number] => [CUTS[n][0] - 8, CUTS[n][1] + 8];
type Mark = [number, number, (f: number) => Pt];
const boots = (n: string, fn: (f: number) => Card): Record<string, Mark> => Object.fromEntries((["legR", "legL"] as const).map((k) => [`${n}${k}`, [...span(n), (f: number) => { const c = fn(f); const L = heroJoints(c.w, poseOf(c, f))[k]; return place(c, [L.ankle[0] * 0.65 + L.toe[0] * 0.35, L.ankle[1] * 0.4 + L.toe[1] * 0.6]); }] as Mark]));
export const MARKS: Record<string, Mark> = {
  ...boots("h1", doomH1), ...boots("h2", doomH2), ...boots("f4", doomF4), ...boots("u4", doomU4),
  h1p: [...span("h1"), (f) => joint(doomH1(f), f, "armR", 0.8)],
  h1c: [...span("h1"), (f) => chest(fakeH1(f), f, 0.1, 0.02)],
  ...Object.fromEntries([0, 1, 2, 3, 4].flatMap((i) => [[`g1t${i}`, [...span("g1"), (f: number) => tips(doomG1(f), f, "armR")[(i + 4) % 5]] as Mark], [`g2t${i}`, [...span("g2"), (f: number) => tips(doomG2(f), f, "armR")[i]] as Mark]])),
  g2h: [...span("g2"), (f) => { const c = spideyG2(f); const J = heroJoints(c.w, poseOf(c, f)); const P = [J.head(0, 0.52), J.head(0.2, 0.4), J.head(-0.2, 0.4), J.armR.tip, J.armL.tip].map((q) => place(c, q)); return P.reduce((m, q) => (q[1] > m[1] ? q : m)); }],
  g2s: [...span("g2"), (f) => { const c = doomG2(f); return place(c, heroJoints(c.w, poseOf(c, f)).armR.sh); }],
  p2h: [...span("p2"), (f) => joint(spideyP2(f), f, "armR", 0.5)],
  p3h: [...span("p3"), (f) => joint(spideyP3At(f), f, "armR", 0.5)],
  l1h: [...span("l1"), (f) => joint(peterHome(f), f, "armR", 0.4)],
  n1p: [...span("n1"), (f) => joint(doomN1(f), f, "armR", 0.62)],
  n3p: [...span("n3"), (f) => both(doomN3(f), f)],
  n3s: [...span("n3"), (f) => both(spideyN3(f), f, 0.6)],
  u2p: [...span("u2"), (f) => both(doomU2(f), f)],
  u2h: [...span("u2"), (f) => both(torchU2(f), f)],
};
// (for the next film of these two)
export { Blots, both, cap, chest, CLAW, H, hip, joint, live, m_, onRim, OPENW, oval, place, Poly, poseOf, rbox, rot, round, S0, show, SKY, THUMB, tips, TWO };
export type { Card, Mark };
