import React from "react";
import { Fing } from "../characters/Figure";
import { LAMPS } from "../characters/faceHero";
import { HeroWho, heroHeight, heroJoints, heroSkin } from "../characters/Hero";
import { armAt, Pt, squat } from "../characters/motion";
import { Flare } from "../comic3d/CineStage";
import { InkShape, Ribbon } from "../comic3d/InkShape";
import R from "../data/superiorironman.rock.json";
import { mixHex } from "../comic3d/palette";
import { FIST, FLAT, HOLD, noise, OPEN, palm, POINT, put, slow, stepping } from "./BridgeTakes";
import { Actor, bump, faces as facesOf, handAt, key, Key, Part, poseKey, PP, reach, say } from "./SpiderTakes";

// The card takes of Superior Iron Man. blender/ironman/ishots.py says when each beat falls (R.b) and where the cards stand; who does what is here.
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
/** The whole pose with one hand on a place in the take. */
const onto = (a: Parameters<typeof reach>[0], p: PP, k: "armR" | "armL", to: Pt, short = 0.05): PP => ({ ...p, ...reach(a, p, k, to, short) });
/** Where a joint of a card is in the take. */
const spot = (who: HeroWho, p: PP, x: number, face: 1 | -1, k: "armR" | "armL", j: "sh" | "el" | "ha" | "tip"): Pt => {
  const q = heroJoints(who, p)[k][j];
  return [x + face * q[0], q[1]];
};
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
const oval = (x: number, y: number, rx: number, ry: number, n = 28): Pt[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 2 * Math.PI) * rx, y + Math.sin((i / n) * 2 * Math.PI) * ry] as Pt);
/** A limb between two places, round at both ends. */
const cap = (p: Pt, q: Pt, r0: number, r1: number, n = 8): Pt[] => {
  const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
  const arc = (c: Pt, r: number, a0: number): Pt[] => Array.from({ length: n + 1 }, (_, i) => [c[0] + Math.cos(a0 + (Math.PI * i) / n) * r, c[1] + Math.sin(a0 + (Math.PI * i) / n) * r] as Pt);
  return [...arc(q, r1, a - Math.PI / 2), ...arc(p, r0, a + Math.PI / 2)];
};

// ------------------------------------------------------------------ things in hands
/** A phone seen from its back (its screen is toward whoever holds it), its light leaking round the edge. It sits in a hand: `at` is the palm. */
const Phone: React.FC<{ at: Pt; deg?: number; k: string; col?: string; z?: number; on?: number }> = ({ at, deg = 0, k, col = "#3A2E48", z = 0.42, on = 1 }) => {
  const q = (p: Pt[]): Pt[] => p.map((v) => rot([at[0] + v[0], at[1] + v[1]], at, deg));
  return (
    <group position={[0, 0, z]}>
      <Poly pts={q(rbox(0, 0.13, 0.215, 0.385, 0.04))} fill={LAMPS.off ? "#000000" : on > 0.5 ? "#FFC9A0" : col} ink={0.014} k={`${k}o`} />
      <Poly pts={q(rbox(0.004, 0.128, 0.188, 0.358, 0.034))} fill={col} ink={0} z={0.004} k={`${k}b`} />
      <Poly pts={q([[-0.09, 0.3], [-0.02, 0.3], [-0.06, -0.04], [-0.09, -0.04]])} fill="#5E4C74" ink={0} z={0.006} k={`${k}h`} />
      <Poly pts={q(rbox(-0.045, 0.245, 0.07, 0.085, 0.02))} fill="#1C1626" ink={0} z={0.008} k={`${k}c`} />
      {[0.262, 0.226].map((y, i) => <Poly key={i} pts={q(oval(-0.045, y, 0.013, 0.013, 10))} fill="#8A9AC8" ink={0} z={0.01} k={`${k}l${i}`} />)}
    </group>
  );
};

/** The back of a hand closed round a thing and drawn over it: the palm from the wrist to the thing's near edge, four fingers across it that go round its far edge, the thumb up the other
 *  side of the near edge. `at` is the middle of the grip, `half` half the thing's width, `s` the way the fingers point; it all turns with the thing (`deg`). The card's own hand is under it: a fist. */
const Grip: React.FC<{ at: Pt; wrist: Pt; half: number; s: 1 | -1; deg?: number; skin: string; k: string; z?: number; size?: number; thumb?: boolean }> = ({ at, wrist, half, s, deg = 0, skin, k, z = 0.42, size = 1, thumb = true }) => {
  const q = (p: Pt[]): Pt[] => p.map(([x, y]) => rot([at[0] + x * size, at[1] + y * size], at, deg));
  const w0 = rot(wrist, at, -deg);
  const W: Pt = [(w0[0] - at[0]) / size, (w0[1] - at[1]) / size];
  const h = Math.max(half / size, 0.05);
  const m: Pt = [-s * h, 0.03];
  const l = Math.hypot(m[0] - W[0], m[1] - W[1]) || 1;
  const n: Pt = [-(m[1] - W[1]) / l, (m[0] - W[0]) / l]; // square to the wrist
  const up = n[1] >= 0 ? 1 : -1;
  const dark = mixHex(skin, "#5A1E30", 0.4);
  const ys = [0.108, 0.053, -0.002, -0.054];
  return (
    <group>
      {thumb ? <Poly pts={q(cap([-s * (h + 0.012), 0.0], [-s * (h - 0.004), 0.205], 0.043, 0.034))} fill={skin} ink={0.013} z={z - 0.012} k={`${k}-th`} /> : null}
      <Poly pts={q([[W[0] + n[0] * 0.062 * up, W[1] + n[1] * 0.062 * up], [-s * (h + 0.026), 0.118], [-s * (h - 0.034), 0.142], [-s * (h - 0.05), 0.03], [-s * (h - 0.034), -0.086], [-s * (h + 0.022), -0.078], [W[0] - n[0] * 0.062 * up, W[1] - n[1] * 0.062 * up]])} fill={skin} ink={0.013} z={z + 0.012} k={`${k}-pa`} />
      <Poly pts={q([[W[0] - n[0] * 0.02 * up, W[1] - n[1] * 0.02 * up], [-s * (h + 0.01), 0.0], [-s * (h - 0.03), -0.076], [-s * (h + 0.02), -0.068], [W[0] - n[0] * 0.056 * up, W[1] - n[1] * 0.056 * up]])} fill={dark} ink={0} z={z + 0.0125} k={`${k}-ps`} />
      {ys.map((y, i) => {
        const a: Pt = [-s * (h - 0.024), y];
        const e: Pt = [s * (h - [0.002, -0.006, 0.0, 0.02][i]), y + 0.012 - 0.008 * i];
        return (
          <React.Fragment key={i}>
            <Poly pts={q(cap(a, e, 0.0305, 0.0275 - 0.002 * (i === 3 ? 1 : 0)))} fill={skin} ink={0.012} z={z + 0.014 + 0.003 * (3 - i)} k={`${k}-f${i}`} />
            <Poly pts={q(cap([a[0] + s * 0.004, a[1] - 0.017], [e[0], e[1] - 0.015], 0.0105, 0.0095))} fill={dark} ink={0} z={z + 0.0145 + 0.003 * (3 - i)} k={`${k}-g${i}`} />
            <Poly pts={q(oval(a[0] + s * 0.012, a[1] + 0.009, 0.015, 0.009, 10))} fill={mixHex(skin, "#FFFFFF", 0.4)} ink={0} z={z + 0.015 + 0.003 * (3 - i)} k={`${k}-n${i}`} />
          </React.Fragment>
        );
      })}
    </group>
  );
};
/** A phone really held: the phone is whole and in front, his hand is behind it, and only his fingertips come round its edge: four on the far side, the thumb on the near one (the owner: "just tips appear"). `J` is the arm (heroJoints) in the take. */
const Held: React.FC<{ who: HeroWho; J: { ha: Pt; tip: Pt }; deg?: number; k: string; col?: string; z?: number; side?: 1 | -1 }> = ({ who, J, deg = 0, k, col, z = 0.42, side }) => {
  const s: 1 | -1 = side ?? (J.tip[0] >= J.ha[0] ? 1 : -1); // (`side`: which edge the four fingers are on, for a hand that travels: they never change edges)
  const u = 0.7 + 0.3 * heroHeight(who);
  const skin = heroSkin(who);
  const dark = mixHex(skin, "#5A1E30", 0.4);
  const at: Pt = [J.ha[0] + (J.tip[0] - J.ha[0]) * 0.72, J.ha[1] + (J.tip[1] - J.ha[1]) * 0.72];
  const q = (p: Pt[]): Pt[] => p.map(([x, y]) => rot([at[0] + x, at[1] + y], at, deg));
  const tip = (e: number, y: number, len: number, lift: number, r: number, key_: string) => ( // a fingertip that comes round the edge `e` and lies on the phone
    <React.Fragment key={key_}>
      <Poly pts={q(cap([e * 0.118, y], [e * (0.108 - len * u), y + lift], r * u, r * 0.92 * u))} fill={skin} ink={0.012} z={z + 0.014} k={`${k}-${key_}`} />
      <Poly pts={q(cap([e * 0.116, y - r * 0.55 * u], [e * (0.112 - len * u), y + lift - r * 0.52 * u], r * 0.36 * u, r * 0.3 * u))} fill={dark} ink={0} z={z + 0.0165} k={`${k}-${key_}s`} />
    </React.Fragment>
  );
  return (
    <>
      <Phone at={rot([at[0], at[1] - 0.05], at, deg)} deg={deg} k={k} col={col} z={z} />
      {[0.094, 0.04, -0.013, -0.062].map((y, i) => tip(s, y, [0.036, 0.044, 0.04, 0.028][i], 0.004, 0.0255, `t${i}`))}
      {tip(-s as 1 | -1, 0.055, 0.032, 0.034, 0.031, "th")}
    </>
  );
};

const SKIN = "#F2BE94";
const SKD = "#C27E5E";
const SKL = "#FFDDBE";
/** The hook and the loop: a phone as tall as the picture, one thumb on YES. `down` 0 above the button, 1 on it; `lit` how hard the light comes out from under it. */
const Thumb: React.FC<{ F: number; down: number; lit: number }> = ({ F, down, lit }) => {
  const D = -7;
  const C: Pt = [0, 0.72];
  const q = (p: Pt[]): Pt[] => p.map((v) => rot([v[0] + C[0], v[1] + C[1]], C, D));
  const By = -0.235;
  const press = 0.95 - 0.05 * down;
  const T = (x: number, y: number): Pt => [x + 0.055 * (1 - down), y + 0.075 * (1 - down)]; // the thumb, off the glass
  const smile = 0.5 + 0.5 * Math.sin(F * 0.4);
  const letters: Pt[][] = [
    [[-0.118, 0.034], [-0.09, 0.0], [-0.062, 0.034]], [[-0.09, 0.0], [-0.09, -0.036]], // Y
    [[0.024, 0.034], [-0.022, 0.034], [-0.022, -0.036], [0.024, -0.036]], [[-0.022, 0.0], [0.016, 0.0]], // E
    [[0.112, 0.03], [0.09, 0.037], [0.066, 0.03], [0.064, 0.012], [0.088, 0.001], [0.112, -0.01], [0.112, -0.03], [0.088, -0.038], [0.062, -0.03]], // S
  ];
  return (
    <group>
      {/* the hand behind it: the palm and the wrist going down out of the picture */}
      <Poly pts={q([[0.16, 0.2], [0.34, 0.12], [0.42, -0.1], [0.5, -0.5], [0.62, -1.2], [0.02, -1.2], [0.06, -0.62], [-0.12, -0.46], [-0.2, -0.2]])} fill={SKIN} ink={0.02} z={-0.05} k="th-palm" />
      <Poly pts={q([[0.3, -0.1], [0.4, -0.12], [0.48, -0.5], [0.6, -1.2], [0.4, -1.2], [0.34, -0.6]])} fill={SKD} ink={0} z={-0.045} k="th-palms" />
      {/* the phone */}
      <Poly pts={q(rbox(0, 0, 0.585, 1.13, 0.075))} fill="#2A2234" ink={0.022} k="th-body" />
      <Poly pts={q(rbox(-0.008, 0.006, 0.56, 1.105, 0.066))} fill="#5C4E74" ink={0} z={0.004} k="th-rim" />
      <Poly pts={q(rbox(0, 0, 0.53, 1.07, 0.052))} fill="#FF6E54" ink={0.008} z={0.008} k="th-scr" />
      <Poly pts={q([[-0.265, 0.46], [0.265, 0.5], [0.265, 0.2], [-0.265, -0.02]])} fill="#FF9068" ink={0} z={0.01} k="th-scr2" />
      <Poly pts={q(rbox(0, 0.47, 0.13, 0.034, 0.016))} fill="#2A2234" ink={0} z={0.012} k="th-cam" />
      {/* what it sells: a face, half of it already perfect */}
      <Poly pts={q(oval(0, 0.185, 0.212, 0.248))} fill="#FFF1D8" ink={0.011} z={0.013} k="th-disc" />
      <Poly pts={q([[-0.11, 0.31], [-0.117, 0.16], [-0.09, 0.07], [-0.04, 0.02], [0, 0.012], [0.04, 0.02], [0.09, 0.07], [0.117, 0.16], [0.11, 0.31], [0, 0.35]])} fill="#F0B48A" ink={0.011} z={0.016} k="th-face" />
      <Poly pts={q([[0.0, 0.34], [0.11, 0.31], [0.117, 0.16], [0.09, 0.07], [0.04, 0.02], [0.05, 0.1], [0.07, 0.2]])} fill="#D08A68" ink={0} z={0.018} k="th-faces" />
      <Poly pts={q([[-0.125, 0.24], [-0.135, 0.33], [-0.08, 0.395], [0.02, 0.41], [0.1, 0.385], [0.135, 0.32], [0.125, 0.24], [0.1, 0.3], [0.02, 0.325], [-0.08, 0.305]])} fill="#6A3E22" ink={0.01} z={0.02} k="th-hair" />
      {[-1, 1].map((s) => <Ribbon key={s} pts={q([[s * 0.028, 0.226], [s * 0.056, 0.242], [s * 0.09, 0.232]])} width={0.017} color="#3A2016" z={0.022} />)}
      {[-1, 1].map((s) => <Poly key={`e${s}`} pts={q(oval(s * 0.055, 0.192, 0.017, 0.013, 12))} fill="#2A1A20" ink={0} z={0.022} k={`th-e${s}`} />)}
      <Poly pts={q([[-0.055, 0.092], [0, 0.082], [0.062, 0.1], [0.045, 0.062], [0, 0.048], [-0.04, 0.064]])} fill="#FFFFFF" ink={0.008} z={0.022} k="th-teeth" />
      <Flare at={[...rot([0.05 + C[0], 0.082 + C[1]], C, D), 0.04] as [number, number, number]} size={0.13 + 0.05 * smile} color="#FFFFFF" power={1.1} k={0.75} />
      {/* YES */}
      <Poly pts={q(rbox(0, By - 0.016, 0.4 * press, 0.158 * press, 0.05))} fill="#A85A12" ink={0.012} z={0.024} k="th-bs" />
      <Poly pts={q(rbox(0, By + 0.012 * (1 - down), 0.4 * press, 0.15 * press, 0.05))} fill={lit > 0.1 && !LAMPS.off ? "#FFF2B8" : "#FFD23E"} ink={0.012} z={0.027} k="th-b" />
      {letters.map((l, i) => <Ribbon key={i} pts={q(l.map(([x, y]) => [(x - 0.012) * 1.12 * press - 0.045, By + 0.012 * (1 - down) + y * 1.05 * press] as Pt))} width={0.025} color="#5A2410" z={0.03} />)}
      {!LAMPS.off && lit > 0.02 ? (
        <>
          <Flare at={[...rot([0.06 + C[0], By + C[1]], C, D), 0.05] as [number, number, number]} size={0.5 + 0.5 * lit} color="#FFE08A" power={1.5} k={0.75 * lit} />
          {Array.from({ length: 9 }, (_, i) => {
            const a = 20 + i * 40 + 6 * Math.sin(F * 0.5 + i);
            const r0 = 0.19 + 0.05 * (1 - lit);
            const r1 = r0 + (0.16 + 0.1 * ((i * 7) % 3)) * lit;
            const c0: Pt = [0.05, By];
            const w = (r: number, d: number): Pt => [c0[0] + Math.cos(((a + d) * Math.PI) / 180) * r * 1.15, c0[1] + Math.sin(((a + d) * Math.PI) / 180) * r];
            return <Poly key={`r${i}`} pts={q([w(r0, -4), w(r1, 0), w(r0, 4)])} fill="#FFE68A" ink={0} z={0.032} k={`th-r${i}`} />;
          })}
        </>
      ) : null}
      {/* four fingertips round its far edge */}
      {[0.13, 0.0, -0.13, -0.255].map((y, i) => (
        <React.Fragment key={i}>
          <Poly pts={q(cap([-0.40, y - 0.02], [-0.253 + (i === 3 ? -0.02 : 0), y + 0.018], 0.062, 0.05 - (i === 3 ? 0.008 : 0)))} fill={SKIN} ink={0.016} z={0.036 + i * 0.004} k={`th-f${i}`} />
          <Poly pts={q(cap([-0.38, y - 0.048], [-0.262, y - 0.012], 0.024, 0.018))} fill={SKD} ink={0} z={0.038 + i * 0.004} k={`th-fs${i}`} />
        </React.Fragment>
      ))}
      {/* the thumb */}
      <Poly pts={q(cap(T(0.41, -0.68), T(0.315, -0.36), 0.15, 0.098))} fill={SKIN} ink={0.018} z={0.06} k="th-t0" />
      <Poly pts={q([[0.27, -0.72], [0.5, -0.66], [0.6, -1.2], [0.24, -1.2]])} fill={SKIN} ink={0} z={0.062} k="th-tw" />
      <Poly pts={q(cap(T(0.315, -0.36), T(0.115, By - 0.012), 0.09, 0.074 + 0.007 * down))} fill={SKIN} ink={0.018} z={0.064} k="th-t1" />
      <Poly pts={q(cap(T(0.38, -0.56), T(0.3, -0.36), 0.085, 0.07))} fill={SKIN} ink={0} z={0.068} k="th-tj" />
      <Poly pts={q([T(0.3, -0.8), T(0.255, -0.5), T(0.2, -0.36), T(0.09, By - 0.085), T(0.18, By - 0.09), T(0.29, -0.395), T(0.34, -0.52), T(0.38, -0.84)])} fill={SKD} ink={0} z={0.071} k="th-ts" />
      <Poly pts={q(oval(T(0.092, By + 0.012)[0], T(0.092, By + 0.012)[1], 0.04, 0.034, 18))} fill="#FFE6D2" ink={0.008} z={0.074} k="th-nail" />
      <Ribbon pts={q([T(0.29, -0.302), T(0.318, -0.322), T(0.33, -0.352)])} width={0.01} color={SKD} z={0.075} />
      <Ribbon pts={q([T(0.14, By + 0.05), T(0.24, -0.268)])} width={0.016} color={SKL} z={0.075} />
    </group>
  );
};

const petal = (c: Pt, a: number, r: number, k: string, col: string, z: number) => <Poly key={k} pts={[rot([c[0] + r * 0.25, c[1]], c, a), rot([c[0] + r * 0.7, c[1] + r * 0.34], c, a), rot([c[0] + r * 1.15, c[1]], c, a), rot([c[0] + r * 0.7, c[1] - r * 0.34], c, a)]} fill={col} ink={0.009} z={z} k={k} />;
/** A flower with its stalk in a fist. `droop` 0..1: it hangs its head and one petal lets go. */
const Flower: React.FC<{ at: Pt; droop: number; fall: number }> = ({ at, droop, fall }) => {
  const top: Pt = [at[0] + 0.05 + 0.17 * droop, at[1] + 0.36 - 0.2 * droop];
  const mid: Pt = [at[0] + 0.02 + 0.05 * droop, at[1] + 0.22 + 0.24 * droop];
  const stem = (y0: number): Pt[] => [[at[0] - 0.01, at[1] - y0], ...Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    return [at[0] * (1 - t) * (1 - t) + 2 * mid[0] * t * (1 - t) + top[0] * t * t, at[1] * (1 - t) * (1 - t) + 2 * mid[1] * t * (1 - t) + top[1] * t * t] as Pt;
  })];
  const lost: Pt = [top[0] + 0.1 + 0.05 * Math.sin(fall * 0.5), top[1] - 0.1 - 0.0016 * fall * fall - 0.012 * fall];
  return (
    <group position={[0, 0, 0.44]}>
      <Ribbon pts={stem(0.14)} width={0.034} color="#0E0B14" />
      <Ribbon pts={stem(0.13)} width={0.018} color="#4EA84A" z={0.003} />
      <Poly pts={[[at[0] + 0.01, at[1] + 0.12], [at[0] - 0.1, at[1] + 0.2], [at[0] - 0.12, at[1] + 0.13], [at[0] - 0.05, at[1] + 0.09]]} fill="#6CC24A" ink={0.009} z={0.004} k="fl-leaf" />
      {[0, 1, 2, 3, 4, 5].filter((i) => !(fall > 0 && i === 5)).map((i) => petal(top, i * 60 + 12 - 70 * droop, 0.125, `fl-p${i}`, i % 2 ? "#FF7FA8" : "#FFA2C0", 0.006 + i * 0.002))}
      <Poly pts={oval(top[0], top[1], 0.05, 0.05, 16)} fill="#FFD23E" ink={0.009} z={0.022} k="fl-c" />
      {fall > 0 ? petal(lost, 40 + fall * 14, 0.125, "fl-lost", "#FF7FA8", 0.03) : null}
    </group>
  );
};

// ------------------------------------------------------------------ the street, noon and evening
const WALT0: PP = { turn: 14, head: 7, lean: 4 };
/** Walt: the light runs up his face and he is somebody else; he feels for it; he likes it. */
const walt = (F: number): Part => {
  const w: HeroWho = "walt";
  const k = key(F, [[b.snap - 6, 0], [b.snap - 3, 0.12], [b.snap + 3, 1, "back"]]);
  const j = bump(F, b.snap + 1, 2, 8);
  const sw = 0.13 * Math.sin(F * 0.42 + 0.6) * R.wk[Math.min(R.wk.length - 1, Math.max(0, Math.floor(F)))]; // his free arm swings while he walks
  const reads: PP = { turn: 24, lean: 4, head: 13, headTurn: -6, fingL: FIST };
  const pose = poseKey(w, F, [
    [b.snap - 4, H(w, reads, [0.15 + sw, -0.72 + 0.3 * Math.abs(sw)], [-0.03, -0.4])],
    [b.snap + 2, H(w, { turn: 8, head: -10, lean: -6, fingR: OPEN, fingL: FIST }, [0.5, -0.14], [-0.42, -0.14]), "out"],
    [b.snap + 10, H(w, { turn: -8, headTurn: -16, head: -3, lean: 1, fingR: OPEN, fingL: FIST }, [0.27, 0.05], [-0.4, 0.1])], // the phone is his mirror
    [b.land - 2, H(w, { turn: -10, headTurn: -18, head: 5, lean: 2, fingR: OPEN, fingL: FIST }, [0.26, 0.1], [-0.4, 0.13])],
    [b.land + 6, H(w, { turn: 16, headTurn: 16, head: -5, lean: -4, fingR: OPEN, fingL: FIST }, [0.3, -0.02], [-0.36, -0.2]), "out"],
    [b.pops - 2, H(w, { turn: 8, head: 0, lean: 0, fingR: OPEN, fingL: FIST }, [0.3, 0.02], [-0.4, -0.1])],
    [b.pops + 6, H(w, { turn: 10, head: -9, lean: -5, fingR: FIST, fingL: FIST }, [0.36, 0.52], [-0.36, 0.44]), "back"],
    [b.pops + 12, H(w, { turn: 10, head: 5, lean: 4, fingR: FIST, fingL: FIST }, [0.42, 0.18], [-0.4, 0.16])],
    [b.pops + 18, H(w, { turn: 14, head: -9, lean: -5, fingR: FIST, fingL: FIST }, [0.36, 0.55], [-0.36, 0.46]), "back"],
    [b.pops + 27, H(w, { turn: 22, headTurn: 12, head: -3, lean: 3, fingR: OPEN, fingL: FIST }, [0.44, 0.24], [-0.4, 0.1])],
  ]);
  const tr: Track = [
    [0, { mood: "sad", gaze: [-0.3, -1.4], brow: 0.2 }], [b.snap - 7, { mood: "wide", expr: "ooh", gaze: [-0.2, -1.3], brow: 0.8 }], [b.snap + 1, { mood: "wide", expr: "ooh", gaze: [0, 0], brow: 1 }], [b.snap + 7, { mood: "wide", expr: "happy", gaze: [-1.3, 0.1], brow: 0.9 }],
    [b.land - 6, { mood: "smirk", expr: "grin", gaze: [-1.2, 0.1], brow: 0.6 }], [b.land + 3, { mood: "wide", expr: "ooh", gaze: [1.5, 0.4], brow: 0.9 }], [b.pops - 4, { mood: "smirk", expr: "laugh", gaze: [0, 0], brow: 0.6 }], [b.pops + 6, { mood: "smirk", expr: "laugh", gaze: [0, 0.4], brow: 0.8 }],
  ];
  const deg = key(F, [[b.snap - 4, 9], [b.snap + 3, 16], [b.land - 2, 12], [b.land + 6, 14], [b.pops - 2, 10], [b.pops + 6, -9], [b.pops + 12, 6], [b.pops + 18, -8], [b.pops + 27, 8]]);
  const p = stepping(w, live(pose, F, 1), R.wd, R.wk, F, heroHeight(w));
  return {
    id: "walt",
    el: (
      <>
        <Actor who={w} F={F} x={0} pose={p} {...faces(F, tr)} sq={-0.05 * j} hold={k} wind={0.1 + 0.6 * bump(F, b.land, 1, 14)} />
        <Held who={w} J={heroJoints(w, p).armL} deg={deg} k="wl-ph" side={1} />
      </>
    ),
  };
};

/** Tony, coming down behind him; then the city is his to show. */
const tonyNoon = (F: number): Part => {
  const w: HeroWho = "sim";
  const L = b.land;
  const pose = poseKey(w, F, [
    [L - 6, H(w, { turn: 18, lean: -3, head: 6, legR: [20, -34], legL: [-10, -10], fingR: FLAT, fingL: FLAT }, [0.42, -0.5], [-0.42, -0.5])],
    [L + 1, H(w, { ...squat(0.13, 0.22, -0.24), turn: 18, lean: 9, head: 2, fingR: FIST, fingL: OPEN }, [0.34, -0.52], [-0.5, -0.36]), "in"],
    [L + 4, H(w, { ...squat(0.13, 0.22, -0.24), turn: 18, lean: 9, head: -4, fingR: FIST, fingL: OPEN }, [0.34, -0.52], [-0.5, -0.36])],
    [L + 13, H(w, { turn: 16, lean: -2, head: -5, fingR: HOLD, fingL: HOLD }, [0.2, -0.66], [-0.2, -0.7])],
    [b.pops - 3, H(w, { turn: 16, lean: -2, head: -4, fingR: HOLD }, [0.28, -0.56], [-0.16, -0.74])],
    [b.pops + 7, H(w, { turn: 20, lean: -4, head: -7, fingR: OPEN, fingL: HOLD }, [0.46, 0.44], [-0.2, -0.7]), "back"],
    [b.pops + 28, H(w, { turn: 24, lean: -3, head: -3, fingR: OPEN, fingL: HOLD }, [0.62, 0.22], [-0.2, -0.7])],
  ]);
  const tr: Track = [
    [0, { mood: "smirk", gaze: [-0.8, -0.8], brow: 0.2 }], [L + 3, { mood: "smirk", expr: "grin", gaze: [-1, -0.4], brow: 0.7 }], [b.pops - 6, { mood: "smirk", gaze: [0, 0], brow: -0.2 }], [b.pops + 5, { mood: "smirk", expr: "grin", gaze: [0.9, 0.3], brow: 0.9 }], [b.pops + 18, { mood: "smirk", expr: "suspicious", gaze: [0, 0], brow: 0.5, talk: 0.3 }],
  ];
  return { id: "tony", el: <Actor who={w} F={F} x={0} face={F >= R.cuts.g4[0] ? -1 : 1} pose={live(pose, F, 7)} {...faces(F, tr)} sq={0.05 * bump(F, L + 1, 2, 7)} hold={0} glow={0.5} /> }; // (in the wide he is on the other side of the rails)
};

/** Everybody on the hill: tired one moment, taller and thrilled the next, one after another down to the bay. */
const pops = (who: HeroWho, id: string, F: number, late: number, k: number, face: 1 | -1, best: PP): Part => {
  const t = b.pops + late;
  const pose = poseKey(who, F, [
    [t - 7, H(who, { turn: 12, lean: 7, head: 9 }, [0.14, -0.74], [-0.14, -0.74])],
    [t - 2, H(who, { ...squat(0.09, 0.12, -0.12), turn: 10, lean: 11, head: 14 }, [0.12, -0.68], [-0.14, -0.68])],
    [t + 4, best, "back"],
    [t + 11, { ...best, lean: (best.lean ?? 0) + 6, head: 7 }],
    [t + 17, H(who, { turn: -16, headTurn: -10, lean: 3, head: 5, fingR: OPEN, fingL: OPEN }, [0.4, -0.1 + 0.05 * k], [-0.4, 0.02]), "back"],
    [t + 26, { ...best, turn: 14, head: -9 }, "back"],
  ]);
  const up = bump(F, t + 5, 6, 7) + 0.45 * bump(F, t + 24, 5, 5);
  const tr: Track = [[0, { mood: "sad", gaze: [0, -0.9], brow: 0.1 }], [t - 2, { mood: "wide", expr: "ooh", gaze: [0, 0], brow: 0.9 }], [t + 5, { mood: "smirk", expr: "laugh", gaze: [0, 0.3], brow: 0.8 }], [t + 15, { mood: who === "mia" ? "wide" : "smirk", expr: who === "mia" ? "happy" : "grin", gaze: [k % 2 ? 1 : -1, 0], brow: 0.5 }]];
  return { id, el: <Actor who={who} F={F} x={0} y={0.3 * up} face={face} pose={live(pose, F, k)} {...faces(F, tr)} sq={0.06 * bump(F, t - 2, 4, 3) - 0.09 * bump(F, t + 3, 3, 8)} hold={F >= t + 1 ? 1 : 0} wind={0.2 + 0.7 * up} /> };
};

/** Grandpa and the app: one finger, very slowly. Then the buttons go. */
const gran = (F: number): Part => {
  const w: HeroWho = "gramps";
  if (F < R.cuts.p1[0] - 20) return pops(w, "gran", F, 13, 5, -1, H(w, { turn: 8, lean: -4, head: -8, fingR: FIST, fingL: FIST }, [0.34, 0.6], [-0.34, 0.6]));
  const base: PP = { ...S0, turn: -15, head: -4, lean: 3, headTurn: -8, fingL: FIST, fingR: POINT };
  const holds = (p: PP): PP => handAt(w, p, "armL", [0.02, -0.42]);
  const G = spot(w, holds(base), 0, 1, "armL", "tip"); // the phone in his left hand
  const taps = (p: PP, to: Pt): PP => holds(onto({ who: w, x: 0, face: 1 }, holds(p), "armR", to, 0));
  const far = taps({ ...base, handR: -195 }, [0.5, 1.9]);
  const near = taps({ ...base, head: 6, lean: 6, handR: -86 }, [G[0] + 0.28, G[1] + 0.19]); // (from the side: the hand is seen, only the fingertip goes in behind the phone)
  const off = taps({ ...base, head: 5, lean: 5, handR: -84 }, [G[0] + 0.315, G[1] + 0.2]); // (further out the arm is drawn behind the jacket)
  const A = b.abs;
  const pose = poseKey(w, F, F < R.cuts.p2[0] ? [
    [b.poke - 14, far], [b.poke - 4, taps({ ...base, handR: -130 }, [G[0] + 0.56, G[1] + 0.5]), "lin"], [b.poke + 1, near, "snap"], [b.poke + 5, near], [b.poke + 9, off, "out"],
  ] : [
    [R.cuts.p2[0], H(w, { turn: 0, head: 5, lean: 4, fingR: OPEN, fingL: FIST }, [0.44, -0.4], [-0.44, -0.4])],
    [A - 7, H(w, { turn: 4, head: 2, lean: 2, fingR: OPEN, fingL: FIST }, [0.5, -0.32], [-0.5, -0.34]), "out"], // (the phone stays in his left hand: it was gone after the cut)
    [A - 1, H(w, { turn: 2, head: 8, lean: 5, fingR: OPEN, fingL: FIST }, [0.42, -0.46], [-0.42, -0.46])],
    [A + 3, H(w, { turn: 0, head: -10, lean: -9, fingR: OPEN, fingL: FIST }, [0.62, -0.2], [-0.62, -0.18]), "snap"],
    [A + 10, H(w, { turn: 2, head: 16, lean: 2, fingR: OPEN, fingL: FIST }, [0.5, -0.4], [-0.5, -0.4])],
    [A + 16, H(w, { turn: 2, head: 14, lean: 1, fingR: OPEN, fingL: FIST }, [0.48, -0.42], [-0.48, -0.42])],
    [A + 23, H(w, { turn: 8, head: -6, lean: -6, fingR: FIST, fingL: FIST }, [0.42, 0.42], [-0.42, 0.4]), "back"],
    [A + 32, H(w, { turn: -10, head: 4, lean: 3, fingR: FIST, fingL: FIST }, [0.36, 0.5], [-0.46, 0.34])],
  ]);
  const tr: Track = [
    [b.poke - 14, { mood: "neutral", expr: "suspicious", gaze: [-0.5, -1.4], brow: -0.2 }], [b.poke - 5, { mood: "neutral", expr: "grit", gaze: [-0.4, -1.4], brow: 0.5 }], [b.poke + 2, { mood: "wide", gaze: [-0.4, -1.3], brow: 0.8 }],
    [A - 6, { mood: "wide", expr: "scared", gaze: [0, -1.5], brow: 0.9 }], [A + 2, { mood: "wide", expr: "ooh", gaze: [0, 0], brow: 1 }], [A + 8, { mood: "wide", expr: "ooh", gaze: [0, -1.6], brow: 1 }], [A + 17, { mood: "smirk", expr: "laugh", gaze: [0, 0], brow: 0.8 }],
  ];
  const n = F - A;
  return {
    id: "gran",
    el: (
      <>
        <Actor who={w} F={F} x={0} pose={live(pose, F, 3)} {...faces(F, tr)} hold={n >= 0 ? 1 : 0} sq={0.05 * bump(F, A - 2, 5, 2) - 0.07 * bump(F, A + 2, 2, 8)} wind={0.1 + 0.8 * bump(F, A + 1, 2, 10)} />
        <Held who={w} J={heroJoints(w, live(pose, F, 3)).armL} deg={F < R.cuts.p2[0] ? 8 : key(F, [[A + 12, 14], [A + 23, -10]])} side={F < R.cuts.p2[0] ? undefined : -1} k="gp-ph" />
        {F >= A && n < 26 ? [0, 1, 2, 3].map((i) => {
          const s = i % 2 ? 1 : -1;
          const p: Pt = [0.08 * s + s * (0.05 + 0.028 * i) * n, 1.35 - 0.15 * i + (0.075 + 0.012 * i) * n - 0.0055 * n * n];
          return <group key={i} position={[0, 0, 0.5]}><Poly pts={oval(p[0], p[1], 0.05 * Math.max(0.25, Math.abs(Math.cos(n * 0.5 + i))), 0.05, 16)} fill="#FFD23E" ink={0.011} k={`gp-bt${i}`} /></group>;
        }) : null}
      </>
    ),
  };
};

/** The neighbour walks by with her shopping, and does not any more. */
const lupe2 = (F: number): Part => {
  const w: HeroWho = "lupe";
  const D = b.drop;
  const pose = poseKey(w, F, [
    [D - 10, H(w, { turn: 26, lean: 3, fingR: FIST, legR: [16, 2], legL: [-14, -10] }, [0.3, -0.62], [-0.16, -0.72])],
    [D - 2, H(w, { turn: 20, headTurn: 8, lean: -2, fingR: FIST }, [0.32, -0.6], [-0.2, -0.7])],
    [D + 3, H(w, { turn: 12, lean: -8, head: -6, fingR: OPEN, fingL: OPEN }, [0.42, -0.14], [-0.46, -0.1]), "out"],
    [D + 14, H(w, { turn: 12, lean: -5, head: -2, fingR: OPEN, fingL: OPEN }, [0.4, -0.06], [-0.34, 0.02])],
  ]);
  const tr: Track = [[0, { mood: "neutral", gaze: [1, 0], brow: 0 }], [D - 5, { mood: "wide", gaze: [1.5, -0.3], brow: 0.7 }], [D + 2, { mood: "wide", expr: "ooh", gaze: [1.5, -0.6], brow: 1 }], [D + 11, { mood: "smirk", expr: "grin", gaze: [1.5, -0.7], brow: 0.8 }]];
  const n = Math.max(0, F - D + 2); // (it goes on the frame her fingers start to open)
  const h = spot(w, poseKey(w, D - 2, [[D - 2, H(w, { turn: 20, headTurn: 8, lean: -2, fingR: FIST }, [0.32, -0.6], [-0.2, -0.7])]]), 0, 1, "armR", "tip");
  const hill = (x: number) => 0.149 * x; // (the pavement climbs to the right)
  const y = Math.max(hill(h[0]), h[1] - 0.62 - 0.013 * n * n);
  const flat = Math.min(1, Math.max(0, (n - 8) / 4));
  const bag: Pt[] = [[h[0] - 0.2 - 0.05 * flat, y], [h[0] + 0.2 + 0.05 * flat, y], [h[0] + 0.22, y + 0.46 * (1 - 0.35 * flat)], [h[0] - 0.22, y + 0.46 * (1 - 0.35 * flat)]];
  return {
    id: "lupe2",
    el: (
      <>
        <Actor who={w} F={F} x={0} pose={live(pose, F, 9)} {...faces(F, tr)} wind={0.2 + 0.4 * bump(F, D + 2, 3, 9)} />
        <group position={[0, 0, 0.46]}>
          {n < 1 ? <Ribbon pts={[[h[0] - 0.1, y + 0.46], [h[0] - 0.05, h[1] - 0.04], [h[0] + 0.05, h[1] - 0.04], [h[0] + 0.1, y + 0.46]]} width={0.022} color="#5A3A20" z={-0.02} /> : null}
          {[0, 1, 2, 3].map((i) => {
            const m = Math.max(0, n - 8);
            const s = [-1.5, 0.35, -0.5, -2.3][i];
            const o: Pt = m ? [h[0] + s * (0.12 + 0.05 * m), hill(h[0] + s * (0.12 + 0.05 * m)) + 0.075 + Math.abs(Math.sin(m * 0.42 + i)) * 0.42 * Math.exp(-m * 0.1) + 0.1 * Math.exp(-m)] : [h[0] + [-0.11, 0.1, 0.0, 0.04][i], y + [0.46, 0.47, 0.5, 0.44][i]];
            return <React.Fragment key={i}><Poly pts={oval(o[0], o[1], 0.078, 0.078, 18)} fill="#FF8A1E" ink={0.011} z={m ? 0.02 + i * 0.004 : -0.01 + i * 0.001} k={`lu-o${i}`} /><Poly pts={oval(o[0] - 0.024, o[1] + 0.028, 0.02, 0.014, 10)} fill="#FFC070" ink={0} z={m ? 0.022 + i * 0.004 : -0.0095 + i * 0.001} k={`lu-oh${i}`} /></React.Fragment>;
          })}
          <Poly pts={bag} fill="#C08A4E" ink={0.014} k="lu-bag" />
          <Poly pts={[[bag[1][0] - 0.13, y], bag[1], bag[2], [bag[2][0] - 0.11, bag[2][1]]]} fill="#8A5A30" ink={0} z={0.003} k="lu-bags" />
        </group>
        {n < 1 ? <Grip at={h} wrist={spot(w, live(pose, F, 9), 0, 1, "armR", "ha")} half={0.02} s={1} deg={-90} skin={heroSkin(w)} k="lu-gr" z={0.48} size={0.9} thumb={false} /> : null}
      </>
    ),
  };
};

/** Evening: every phone on the street goes off in every hand at once, and every head goes down. */
const buzzed = (who: HeroWho, id: string, F: number, late: number, k: number, face: 1 | -1): Part => {
  const t = b.buzz + late;
  const shake = F >= b.buzz && F < b.buzz + 9 ? 0.022 * noise(F * 2.2, k) : 0;
  const up = (p: PP): PP => H(who, { ...p, fingR: FIST }, [0.36 + shake, -0.36 + shake], [-0.15, -0.74]);
  const pose = poseKey(who, F, [
    [b.buzz - 3, H(who, { turn: 14, lean: -3, head: -6, fingR: FIST }, [0.3, -0.62], [-0.16, -0.74])],
    [t + 3, up({ turn: 14, lean: 1, head: 4 }), "out"], [t + 9, up({ turn: 14, lean: 7, head: 13 })], [t + 15, H(who, { turn: 14, lean: -7, head: -4, fingR: FIST, fingL: OPEN }, [0.42, -0.3], [-0.42, -0.2]), "back"],
  ]);
  const tr: Track = [[0, { mood: "smirk", expr: "grin", gaze: [0, 0.3], brow: 0.5 }], [t + 2, { mood: "wide", gaze: [0.9, -1], brow: 0.6 }], [t + 8, { mood: "neutral", expr: "suspicious", gaze: [0.8, -1.5], brow: -0.3 }], [t + 14, { mood: "wide", expr: "ooh", gaze: [0.8, -1.3], brow: 1 }]];
  const live_ = live(pose, F, k);
  const J = heroJoints(who, live_).armR;
  return {
    id,
    el: (
      <group scale={[face, 1, 1]}>
        <Actor who={who} F={F} x={0} pose={live_} {...faces(F, tr)} hold={1} />
        <Held who={who} J={J} deg={-8 + 60 * shake} k={`${id}-ph`} col={["#3A2E48", "#8A2E4A", "#2E5E6A", "#6A4A1E"][k % 4]} />
      </group>
    ),
  };
};

/** Walt's jaw goes: it slides, he goes after it with both hands, and a white hand comes in for the money. */
const waltGold = (F: number): Part => {
  if (F < R.cuts.b2[1]) return buzzed("walt", "walt", F, 1, 0, 1);
  const w: HeroWho = "walt";
  const m = b.melt;
  const k = key(F, [[m, 1], [m + 8, 2.5, "in"], [m + 12, 2.2, "out"], [m + 28, 3]]);
  const pose = poseKey(w, F, [
    [m - 2, H(w, { turn: 6, lean: -2, head: -2, fingR: OPEN, fingL: OPEN }, [0.42, -0.42], [-0.3, -0.5])],
    [m + 6, H(w, { turn: 4, lean: 2, head: 7, fingR: OPEN, fingL: OPEN }, [0.46, -0.26], [-0.46, -0.18]), "out"], // (his hands stay low: the white one comes in over them)
    [m + 13, H(w, { turn: 2, lean: 4, head: 9, fingR: OPEN, fingL: OPEN }, [0.4, -0.46], [-0.5, -0.1])],
    [b.palm + 2, H(w, { turn: 2, lean: 3, head: 7, fingR: OPEN, fingL: OPEN }, [0.4, -0.48], [-0.5, -0.06])],
    [b.palm + 10, H(w, { turn: 16, headTurn: 10, lean: -5, head: 3, fingR: OPEN, fingL: OPEN }, [0.36, -0.52], [-0.5, 0.02])],
  ]);
  const tr: Track = [[0, { mood: "wide", expr: "ooh", gaze: [0, -1], brow: 0.8 }], [m + 5, { mood: "wide", expr: "scared", gaze: [0.6, -1.4], brow: 1 }], [m + 15, { mood: "wide", expr: "scared", gaze: [0, 0], brow: 1 }], [b.palm + 6, { mood: "sad", expr: "scared", gaze: [1.5, -0.7], brow: 1 }]];
  return { id: "walt", el: <Actor who={w} F={F} x={0} pose={live(pose, F, 2, 1.5)} {...faces(F, tr)} hold={k} /> };
};
const palmIn = (F: number): Part => {
  const w: HeroWho = "sim";
  const B0: PP = { ...S0, turn: 34, lean: 2, fingR: OPEN, handR: 96 };
  const beg = 0.03 * Math.sin(Math.max(0, F - b.palm - 8) * 0.9) * Math.min(1, Math.max(0, F - b.palm - 8) / 3);
  const out = palm(w, B0, [0.93, 1.99 + beg], "armR", 0.12);
  const pose = poseKey(w, F, [[b.palm - 8, H(w, { turn: 34, fingR: HOLD }, [0.1, -0.5])], [b.palm + 4, out, "back"], [b.last, out]]);
  return { id: "palm", el: <Actor who={w} F={F} x={0} face={-1} pose={pose} mood="smirk" expr="grin" brow={0.7} gaze={[1.2, 0]} hold={0} glow={0.5} /> };
};

/** The armour, shut; the lights; and then the mask runs off his face like water. */
const tonyGold = (F: number): Part => {
  const w: HeroWho = "sim";
  const L = b.lamps;
  const pose = poseKey(w, F, [
    [b.up, H(w, { turn: -16, lean: 0, head: 9, fingR: OPEN, fingL: OPEN }, [0.17, -0.74], [-0.17, -0.74])],
    [b.up + 9, H(w, { turn: -14, lean: 0, head: 8, fingR: FIST, fingL: HOLD }, [0.3, -0.56], [-0.17, -0.74])],
    [b.up + 17, H(w, { turn: -10, lean: 1, head: 4, fingR: FIST, fingL: FIST }, [0.24, -0.66], [-0.26, -0.62])],
    [L - 5, H(w, { turn: -4, lean: 2, head: 6, fingR: FIST, fingL: FIST }, [0.22, -0.66], [-0.22, -0.68])],
    [L + 3, H(w, { turn: 6, lean: -4, head: -5, legR: [15, 2], legL: [-15, -2], fingR: FIST, fingL: FIST }, [0.4, -0.5], [-0.4, -0.52]), "out"],
    [b.pour - 4, H(w, { turn: 4, lean: 0, head: 0, fingR: HOLD, fingL: HOLD }, [0.3, -0.56], [-0.3, -0.58])],
    [b.smirk + 4, H(w, { turn: 10, headTurn: -4, lean: -2, head: -5 }, [0.26, -0.6], [-0.26, -0.6])],
    [b.flower, H(w, { turn: 16, headTurn: -8, lean: -3, head: -8 }, [0.26, -0.6], [-0.24, -0.62])],
  ]);
  const shut = key(F, [[b.pour, 1], [b.pour + 15, 0]]);
  const tr: Track = [[0, { mood: "neutral", gaze: [0, 0], brow: 0 }], [b.pour + 2, { mood: "neutral", gaze: [0, 0], brow: -0.3 }], [b.smirk + 3, { mood: "smirk", gaze: [0.4, 0], brow: 0.6 }], [b.smirk + 12, { mood: "smirk", expr: "grin", gaze: [0, 0], brow: 0.9 }]];
  const n = F - b.pour;
  return {
    id: "tony",
    el: (
      <>
        <Actor who={w} F={F} x={0} pose={live(pose, F, 4, 0.6)} {...faces(F, tr)} hold={shut} glow={F < L ? 0.1 : 0.55} sq={-0.025 * bump(F, L + 1, 3, 9)} />
        {!LAMPS.off && F >= L - 1 && F < L + 16 ? <Flare at={[heroJoints(w, pose).chest[0], 1.9, 0.5]} size={0.6 + 0.12 * (F - L)} color="#8AD0FF" power={1.5} k={0.8 * Math.max(0, 1 - (F - L) / 16)} /> : null}
        {n > 3 && n < 30 ? [0, 1, 2, 3, 4].map((i) => {
          const t = n - 4 - i * 2;
          if (t < 0) return null;
          const p: Pt = [[-0.2, 0.17, -0.1, 0.22, 0.05][i] * (1 + 0.02 * t), 2.42 - 0.02 * t - 0.0036 * t * t];
          return p[1] < 1.95 ? null : <group key={i} position={[0, 0, 0.5]}><Poly pts={[[p[0], p[1] + 0.07], [p[0] + 0.024, p[1]], [p[0], p[1] - 0.026], [p[0] - 0.024, p[1]]]} fill="#EEF2FF" ink={0.009} k={`sm-dr${i}`} /></group>;
        }) : null}
      </>
    ),
  };
};

/** A kid gives him a flower. He looks at it like a parking ticket. */
const kid = (F: number): Part => {
  const T: HeroWho = "sim";
  const M: HeroWho = "mia";
  const f0 = b.flower;
  const W = b.wilt;
  const tp = poseKey(T, F, [[f0 - 4, H(T, { turn: 22, lean: 0, head: 3 }, [0.16, -0.72], [-0.2, -0.7])], [f0 + 9, H(T, { turn: 28, lean: 6, head: 13 }, [0.18, -0.68], [-0.24, -0.66])], [W - 3, H(T, { turn: 28, lean: 5, head: 11 }, [0.18, -0.68], [-0.24, -0.66])], [W + 6, H(T, { turn: 14, headTurn: -34, lean: -4, head: -6 }, [0.2, -0.7], [-0.24, -0.66])]]);
  const up = H(M, { turn: 30, lean: 2, head: -12, fingR: FIST }, [0.62, 0.36], [-0.16, -0.72]);
  const mp = poseKey(M, F, [[f0 - 6, H(M, { turn: 28, lean: 0, head: -6, fingR: FIST }, [0.46, -0.24], [-0.16, -0.74])], [f0 + 6, up, "back"], [W - 1, { ...up, lean: 5, head: -14 }], [W + 9, H(M, { turn: 26, lean: 3, head: 6, fingR: FIST }, [0.52, -0.02], [-0.14, -0.74])]]);
  const hop = 0.07 * Math.abs(Math.sin((F - f0) * 0.5)) * (F < W ? 1 : 0);
  const mx = -0.68;
  const hand = heroJoints(M, mp).armR;
  const at: Pt = [mx + (hand.ha[0] + hand.tip[0]) / 2, (hand.ha[1] + hand.tip[1]) / 2 + hop];
  return {
    id: "kid",
    el: (
      <>
        <Actor who={T} F={F} x={0.72} z={-0.3} face={-1} pose={live(tp, F, 5, 0.6)} {...faces(F, [[0, { mood: "smirk", gaze: [1.1, -0.4], brow: 0.2 }], [f0 + 7, { mood: "neutral", expr: "suspicious", gaze: [1.2, -1.4], brow: 0.7 }], [f0 + 14, { mood: "neutral", expr: "disgust", gaze: [1.2, -1.4], brow: 0.9 }], [W + 3, { mood: "neutral", gaze: [-1.4, 0.2], brow: 0.3 }]])} hold={0} glow={0.5} />
        <Actor who={M} F={F} x={mx} y={hop} pose={live(mp, F, 6)} {...faces(F, [[0, { mood: "smirk", expr: "laugh", gaze: [0.9, 1.1], brow: 0.8 }], [f0 + 10, { mood: "wide", expr: "happy", gaze: [0.9, 1.2], brow: 1 }], [W, { mood: "wide", gaze: [0.9, 1.3], brow: 0.7 }], [W + 4, { mood: "sad", gaze: [0.7, 0.2], brow: 1 }]])} wind={0.25} />
        <Flower at={at} droop={key(F, [[W - 1, 0], [W + 7, 1]])} fall={Math.max(0, F - W - 1)} />
        <Grip at={at} wrist={[mx + hand.ha[0], hand.ha[1] + hop]} half={0.02} s={1} deg={-6} skin={heroSkin(M)} k="mi-fl" z={0.47} size={0.76} thumb={false} />
      </>
    ),
  };
};
const gran2 = (F: number): Part => {
  const w: HeroWho = "gramps";
  const t = b.belly;
  const pose = poseKey(w, F, [
    [t - 4, H(w, { turn: 2, lean: -5, head: -4, fingR: FIST, fingL: FIST }, [0.4, 0.42], [-0.4, 0.42])],
    [t + 2, H(w, { turn: 0, lean: 6, head: 12, fingR: OPEN, fingL: FIST }, [0.52, -0.2], [-0.52, -0.2]), "out"], [t + 9, H(w, { turn: 0, lean: 4, head: 15, fingR: OPEN, fingL: FIST }, [0.42, -0.42], [-0.42, -0.42])],
  ]);
  return { id: "gran2", el: <><Actor who={w} F={F} x={0} pose={live(pose, F, 3)} {...faces(F, [[0, { mood: "smirk", expr: "laugh", gaze: [0, 0], brow: 0.8 }], [t, { mood: "wide", expr: "ooh", gaze: [0, -1.5], brow: 1 }], [t + 6, { mood: "sad", expr: "scared", gaze: [0, 0], brow: 1 }]])} hold={F >= t ? 0 : 1} sq={0.09 * bump(F, t + 1, 1, 6) - 0.05 * bump(F, t + 5, 2, 5)} /><Held who={w} J={heroJoints(w, live(pose, F, 3)).armL} deg={key(F, [[t - 2, -10], [t + 6, 14]])} side={-1} k="g2-ph" /></> };
};

// ------------------------------------------------------------------ the field
const evilAt = (F: number, t: number, soft: number, tr: { hurt: Track[0][1]; bad: Track[0][1]; worse: Track[0][1]; well: Track[0][1]; after: Track[0][1] }) =>
  faces(F, [[0, tr.hurt], [t, tr.bad], [t + 13, tr.worse], [soft, { mood: "wide", expr: "ooh", gaze: [0, 0.4], brow: 1 }], [soft + 8, tr.well], [soft + 20, tr.after]]);
const capt = (F: number): Part => {
  const w: HeroWho = "cap2";
  const t = b.turn;
  const s = b.soft - 3;
  const pose = poseKey(w, F, [
    [t - 8, H(w, { turn: 8, lean: 4, head: 15, fingR: OPEN }, [0.36, -0.2], [-0.4, -0.5])], [t + 4, H(w, { turn: 4, lean: 6, head: 13, fingR: FIST }, [0.32, -0.42], [-0.36, -0.55])],
    [t + 11, H(w, { turn: 0, lean: -2, head: -4, fingR: FIST }, [0.3, -0.58], [-0.32, -0.6]), "back"], [b.evil + 8, H(w, { turn: 6, lean: 5, head: 5, legR: [15, 2], legL: [-15, -2], fingR: FIST }, [0.42, -0.44], [-0.36, -0.55])],
    [b.evil + 17, H(w, { turn: 2, headTurn: 14, lean: -3, head: -6, legR: [15, 2], legL: [-15, -2], fingR: FIST }, [0.4, 0.12], [-0.42, -0.3]), "back"],
    [s, H(w, { turn: 6, lean: 5, head: 4, legR: [15, 2], legL: [-15, -2], fingR: FIST }, [0.42, -0.44], [-0.36, -0.55])], [s + 6, H(w, { turn: 2, lean: -7, head: -9, fingR: OPEN }, [0.5, -0.2], [-0.42, -0.45]), "out"], [s + 18, H(w, { turn: 6, lean: 1, head: 6, fingR: OPEN }, [0.34, -0.4], [-0.24, -0.66])],
  ]);
  return { id: "cap", el: <Actor who={w} F={F} x={0} pose={live(pose, F, 1)} {...evilAt(F, t + 4, s, { hurt: { mood: "sad", expr: "pain", gaze: [0, -0.8], brow: 0.8 }, bad: { mood: "angry", expr: "grit", gaze: [0, 0], brow: -0.8 }, worse: { mood: "angry", expr: "grin", gaze: [0, 0], brow: -1 }, well: { mood: "wide", gaze: [0.9, -0.3], brow: 0.7 }, after: { mood: "sad", gaze: [0.4, -1.3], brow: 1 } })} glow={0} wind={0.4} /> };
};
const thor = (F: number): Part => {
  const w: HeroWho = "thor2";
  const s = b.soft + 1;
  const hands = R.cuts.f4[0] - 4;
  const look = (d: number): PP => H(w, { turn: -4, headTurn: -6 + 2 * d, lean: 3, head: -9 + d, fingR: FIST, fingL: OPEN }, [0.24, -0.64], [-0.36, -0.26 - 0.015 * d]);
  const pose = poseKey(w, F, [
    [b.evil - 6, H(w, { turn: -4, lean: 2, head: 8, fingR: FIST, fingL: FIST }, [0.3, -0.6], [-0.3, -0.62])], [b.evil + 3, H(w, { turn: -2, lean: -5, head: -7, legR: [17, 2], legL: [-17, -2], fingR: FIST, fingL: FIST }, [0.44, 0.24], [-0.46, -0.42]), "back"],
    [b.evil + 9, H(w, { turn: -6, lean: -9, head: -8, legR: [20, 2], legL: [-17, -4], fingR: FIST, fingL: FIST }, [0.26, 0.6], [-0.36, -0.52]), "out"], [b.evil + 14, H(w, { turn: 10, lean: 11, head: 9, legR: [24, 4], legL: [-19, -5], fingR: FIST, fingL: FIST }, [0.52, -0.3], [-0.34, -0.5]), "in"],
    [b.evil + 18, H(w, { turn: 10, lean: 8, head: 5, legR: [24, 4], legL: [-19, -5], fingR: FIST, fingL: FIST }, [0.5, -0.24], [-0.36, -0.5])], [b.evil + 27, H(w, { turn: -6, lean: -8, head: -10, legR: [19, 2], legL: [-17, -3], fingR: FIST, fingL: FIST }, [0.28, 0.58], [-0.38, -0.5]), "out"],
    [s - 5, H(w, { turn: 6, lean: 8, head: 4, legR: [22, 3], legL: [-18, -4], fingR: FIST, fingL: FIST }, [0.52, -0.06], [-0.36, -0.5]), "in"], [s, H(w, { turn: 2, lean: 3, head: 0, legR: [20, 2], legL: [-17, -3], fingR: FIST, fingL: FIST }, [0.48, 0.0], [-0.36, -0.5])], [s + 7, H(w, { turn: 2, lean: -9, head: -11, fingR: FIST, fingL: OPEN }, [0.44, -0.3], [-0.52, -0.2]), "out"], [hands, look(0)],
    [b.hands + 10, look(2)], [b.hands + 17, look(-3)], [b.hands + 24, H(w, { turn: 10, headTurn: 18, lean: 1, head: 2, fingR: FIST, fingL: OPEN }, [0.22, -0.66], [-0.34, -0.4])],
  ]);
  const face = F < hands
    ? evilAt(F, b.evil - 4, s, { hurt: { mood: "angry", gaze: [0, 0], brow: -0.5 }, bad: { mood: "angry", expr: "shout", gaze: [0, 0], brow: -1 }, worse: { mood: "angry", expr: "grin", gaze: [0, 0], brow: -1 }, well: { mood: "wide", gaze: [0, 0], brow: 0.8 }, after: { mood: "sad", gaze: [0, -1], brow: 0.8 } })
    : faces(F, [[hands, { mood: "sad", gaze: [-1.2, -1.3], brow: 0.9 }], [b.hands + 7, { mood: "sad", expr: "pain", gaze: [-1.2, -1.4], brow: 1 }], [b.hands + 16, { mood: "sad", expr: "scared", gaze: [1.5, -0.2], brow: 1 }]]);
  return { id: "thor", el: <Actor who={w} F={F} x={0} pose={live(pose, F, 2)} {...face} glow={0} wind={0.45 + 0.3 * bump(F, b.evil, 2, 16)} /> };
};
const ddField = (F: number): Part => {
  const w: HeroWho = "daredevil";
  const s = b.soft + 5;
  const pose = poseKey(w, F, [
    [b.evil - 4, H(w, { turn: -10, lean: 4, head: 9, fingR: FIST }, [0.3, -0.56], [-0.2, -0.7])], [b.evil + 7, H(w, { turn: -8, lean: 7, head: 3, legR: [17, 2], legL: [-15, -2], fingR: FIST, fingL: FIST }, [0.42, 0.1], [-0.42, -0.4]), "back"],
    ...[14, 19, 24].flatMap((d): [number, PP][] => [[b.evil + d, H(w, { turn: -8, lean: 5, head: 5, legR: [17, 2], legL: [-15, -2], fingR: FIST, fingL: OPEN }, [0.4, -0.2], [-0.32, -0.36])], [b.evil + d + 2.5, H(w, { turn: -8, lean: 7, head: 2, legR: [17, 2], legL: [-15, -2], fingR: FIST, fingL: OPEN }, [0.42, 0.0], [-0.34, -0.3])]]),
    [s, H(w, { turn: -8, lean: 6, head: 2, legR: [17, 2], legL: [-15, -2], fingR: FIST, fingL: FIST }, [0.42, 0.06], [-0.42, -0.4])],
    [s + 7, H(w, { turn: 0, lean: -8, head: -8, fingR: FIST, fingL: OPEN }, [0.46, -0.3], [-0.46, -0.16]), "out"], [s + 20, H(w, { turn: -6, lean: 3, head: 10, fingR: FIST, fingL: OPEN }, [0.24, -0.66], [-0.34, -0.2])], [b.hands + 12, H(w, { turn: -12, headTurn: -12, lean: 1, head: 4, fingR: FIST, fingL: OPEN }, [0.2, -0.68], [-0.3, -0.36])],
  ]);
  return { id: "dd", el: <Actor who={w} F={F} x={0} pose={live(pose, F, 5)} {...evilAt(F, b.evil - 2, s, { hurt: { mood: "angry", brow: -0.4 }, bad: { mood: "angry", expr: "grit", brow: -1 }, worse: { mood: "angry", expr: "grin", brow: -1 }, well: { mood: "wide", expr: "ooh", brow: 0.8 }, after: { mood: "sad", brow: 1 } })} blink={0} glow={0} /> };
};
const fingerUp = (): PP => H("sim", { turn: -4, headTurn: 2, head: -3, lean: -3, fingR: POINT, fingL: OPEN }, [0.35, 0.48], [-0.34, -0.34]); // (the field ends on it and the roof begins on it: only the world changes)
/** One finger. He does not look up from his nails. */
const optout = (F: number): Part => {
  const w: HeroWho = "sim";
  const t = b.split;
  const nails: Pt = [-0.37, -0.26];
  const pose = poseKey(w, F, [
    [t - 9, H(w, { turn: -8, headTurn: -14, head: 8, lean: -3, fingR: HOLD, fingL: OPEN }, [0.2, -0.66], nails)], [t - 2, H(w, { turn: -8, headTurn: -16, head: 9, lean: -4, fingR: POINT, fingL: OPEN }, [0.36, 0.5], nails), "back"],
    [t + 8, H(w, { turn: -8, headTurn: -16, head: 11, lean: -4, fingR: POINT, fingL: OPEN }, [0.37, 0.47], [-0.36, -0.22])], [R.cuts.f5[1] - 2, fingerUp()],
  ]);
  const tip = heroJoints(w, pose).armR.tip;
  return { id: "tony", el: <><Actor who={w} F={F} x={0} face={-1} pose={live(pose, F, 6, 0.7)} {...faces(F, [[0, { mood: "neutral", gaze: [-0.9, -1.4], brow: 0.2 }], [t + 3, { mood: "neutral", expr: "ooh", gaze: [-0.9, -1.3], brow: 0.5 }], [t + 7, { mood: "smirk", gaze: [-0.9, -1.3], brow: 0.8 }], [t + 11, { mood: "smirk", expr: "grin", gaze: [0, 0], brow: 0.6 }]])} hold={0} glow={0.5} />{!LAMPS.off && F > t + 6 ? <Flare at={[-(tip[0] - 0.03), tip[1] + 0.12, 0.5]} size={0.5 * Math.min(1, (F - t - 6) / 6)} color="#FFB45A" power={1.6} k={0.95} /> : null}</> };
};

// ------------------------------------------------------------------ the hotel's roof
const tipping = (F: number): Part => {
  const w: HeroWho = "sim";
  const t = b.tip;
  const a = R.cuts.r1[0];
  const hold_: PP = { turn: 22, lean: -1, head: 4, fingR: OPEN, handR: 96 };
  const pose = poseKey(w, F, [
    [a + 1, fingerUp()], [t - 3, H(w, { ...hold_, lean: -3, head: 1 }, [0.44, 0.07])], [t + 4, H(w, { ...hold_, handR: 40, lean: 3, head: 9 }, [0.5, -0.06]), "out"], [t + 8, H(w, { ...hold_, handR: 30, lean: 2, head: 9 }, [0.5, -0.1])],
    ...[0, 1, 2, 3].map((i): [number, PP] => [t + 12 + 3 * i, H(w, { turn: 20, headTurn: -6, lean: -3, head: i % 2 ? -5 : 1, fingR: OPEN, handR: i % 2 ? 158 : 196 }, [i % 2 ? 0.5 : 0.36, 0.36])]), // (bye-bye: 180 is fingers straight up, 0 hangs)
  ]);
  const tip = heroJoints(w, pose).armR.tip;
  return {
    id: "tony",
    el: (
      <>
        <Actor who={w} F={F} x={0} face={-1} pose={live(pose, F, 6, 0.7)} {...faces(F, [[0, { mood: "smirk", expr: "grin", gaze: [0, 0], brow: 0.6 }], [a + 3, { mood: "smirk", gaze: [1.2, -0.5], brow: 0.3 }], [t - 4, { mood: "smirk", expr: "grin", gaze: [0, 0], brow: 0.9 }], [t + 3, { mood: "smirk", expr: "ooh", gaze: [1.2, -1.2], brow: 0.8 }], [t + 11, { mood: "smirk", expr: "grin", gaze: [0.6, -0.8], brow: 0.9 }], [t + 18, { mood: "smirk", expr: "laugh", gaze: [0.6, -0.8], brow: 0.6 }]])} hold={0} glow={0.5} />
        {!LAMPS.off && F < t ? <Flare at={[-(tip[0] - 0.03), tip[1] + 0.12, 0.5]} size={0.5 + 0.05 * Math.sin(F)} color="#FFB45A" power={1.6} k={0.95} /> : null}
      </>
    ),
  };
};
const DDx = -0.95;
const TX = 0.82;
const handDir = (A: { el: Pt; ha: Pt; tip: Pt }): Pt => {
  const l = Math.hypot(A.tip[0] - A.ha[0], A.tip[1] - A.ha[1]) || 1;
  return [(A.tip[0] - A.ha[0]) / l, (A.tip[1] - A.ha[1]) / l];
};
/** His stick with its far end on a place and lying along `deg` (0 is straight at the other man): the pose, and the turn of the stick in his hand. */
const stickTo = (p: PP, end: Pt, deg: number): { pose: PP; hold: number } => {
  const u: Pt = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  let pose = p;
  let d: Pt = [1, 0];
  for (let i = 0; i < 5; i++) {
    pose = { ...pose, ...armAt("daredevil", pose, "armR", [end[0] - u[0] * 0.34 - d[0] * 0.08, end[1] - u[1] * 0.34 - d[1] * 0.08]) };
    d = handDir(heroJoints("daredevil", pose).armR);
  }
  return { pose, hold: deg - (Math.atan2(d[1], d[0]) * 180) / Math.PI };
};
const falls = (F: number): Part => {
  const w: HeroWho = "daredevil";
  const g = b.floor;
  const cut = R.cuts.d2[0];
  const fly: PP = { turn: 32, fingR: FIST, fingL: FIST };
  const tuck: PP = H(w, { ...fly, lean: 30, head: 16, legR: [112, -22], legL: [84, -40] }, [0.5, -0.16], [0.02, -0.5]); // one turn over himself, knees in
  const pose = poseKey(w, F, [
    [b.fall - 3, H(w, { ...fly, lean: 12, head: -8, legR: [46, -30], legL: [-22, -50], fingL: OPEN }, [0.42, 0.6], [-0.62, 0.12])],
    [b.fall + 2, tuck], [g - 6, tuck],
    [g - 2, H(w, { ...fly, lean: 6, head: -14, legR: [34, 12], legL: [-26, -20], fingL: OPEN }, [0.3, 0.66], [-0.62, 0.26]), "out"],
    [g + 1, H(w, { ...squat(0.25, 0.34, -0.3), ...fly, lean: 24, head: -14 }, [0.52, -0.34], [-0.62, 0.02]), "in"],
    [g + 4, H(w, { ...squat(0.23, 0.34, -0.3), ...fly, lean: 21, head: -18 }, [0.5, -0.3], [-0.6, 0.06])],
    [cut + 1, put(w, { ...S0, ...fly, lean: -8, head: -4, legR: [20, 0], legL: [-20, -10] }, [-0.04, 2.84], [-0.52, 1.62]), "out"],
  ]);
  const spin = key(F, [[b.fall - 3, 385], [g - 2, 0, "lin"]]);
  return {
    id: "falls",
    el: (
      <group position={[0, 1.7, 0]} rotation={[0, 0, (spin * Math.PI) / 180]}>
        <group position={[0, -1.7, 0]}>
          <Actor who={w} F={F} x={0} pose={pose} {...faces(F, [[0, { mood: "angry", expr: "shout", brow: -1 }], [g + 1, { mood: "angry", expr: "grit", brow: -1 }], [cut - 3, { mood: "angry", expr: "shout", brow: -1 }]])} blink={0} glow={0} hold={key(F, [[g + 2, 62], [cut + 1, 96]])} sq={0.09 * bump(F, g + 1, 2, 6) - 0.05 * bump(F, g - 2, 3, 2)} />
        </group>
      </group>
    ),
  };
};
/** Tony, waiting for it. */
const bored = (F: number): Part => {
  const w: HeroWho = "sim";
  const g = b.floor;
  const pose = poseKey(w, F, [[b.fall, H(w, { turn: 22, lean: -3, head: 12, fingR: OPEN, handR: 20 }, [0.36, -0.3], [-0.2, -0.7])], [b.fall + 7, H(w, { turn: 14, headTurn: -20, lean: -6, head: -10, fingR: HOLD, handR: -10 }, [0.4, -0.12], [-0.24, -0.68]), "out"], [g - 2, H(w, { turn: 22, headTurn: 6, lean: 1, head: 13, fingR: OPEN, handR: 26 }, [0.38, -0.16], [-0.2, -0.7])], [g + 7, H(w, { turn: 18, headTurn: -30, lean: -2, head: 2, fingR: OPEN }, [0.33, -0.34], [-0.2, -0.7])]]);
  return { id: "bored", el: <Actor who={w} F={F} x={0.2} pose={live(pose, F, 3, 0.7)} {...faces(F, [[0, { mood: "neutral", gaze: [1, -1.4], brow: 0.2 }], [b.fall + 4, { mood: "neutral", expr: "suspicious", gaze: [-1.2, 1.4], brow: 0.8 }], [b.fall + 11, { mood: "neutral", expr: "disgust", gaze: [1, -1.4], brow: -0.2 }], [g + 2, { mood: "neutral", expr: "suspicious", gaze: [-1.5, 0], brow: 0.8 }]])} hold={0} glow={0.5} /> };
};
/** Daredevil's stick when nobody he knows is holding it (the same drawing as the one in his hand, Hero.tsx). */
const Stick: React.FC<{ c: Pt; deg: number }> = ({ c, deg }) => {
  const a = (deg * Math.PI) / 180;
  const bar = (l: number, w: number, dx = 0, dy = 0): Pt[] => ([[-l, -w], [l, -w], [l, w], [-l, w]] as Pt[]).map(([p, q]) => [c[0] + dx + p * Math.cos(a) - q * Math.sin(a), c[1] + dy + p * Math.sin(a) + q * Math.cos(a)]);
  return (
    <>
      <Poly k="st" pts={bar(0.34, 0.021)} fill="#D8DCE8" ink={0.02} z={0.5} />
      <Poly k="sts" pts={bar(0.34, 0.006, 0.009, -0.006)} fill="#8A90A8" ink={0} z={0.51} />
      <Poly k="stg" pts={bar(0.1, 0.023)} fill="#8E1420" ink={0.006} z={0.52} />
    </>
  );
};
/** One take: the stick comes over, one hand has it, and he has not looked. Then two fingers on the forehead; and, later, a snap of them. */
const duel = (F: number): Part => {
  const D: HeroWho = "daredevil";
  const T: HeroWho = "sim";
  const s = b.swing;
  const c = b.catch;
  const t = b.touch;
  const k = b.kick;
  const y = b.yank;
  const E: Pt = [0.2, 2.36]; // where the stick is caught
  const drag = key(F, [[y - 1, 0], [y + 3, 1, "out"], [y + 9, 1.05]]); // the stick is torn out of his hands, and he comes after it
  const pull = F > c && F < y ? 0.03 * noise(F * 0.9, 2) * Math.min(1, (F - c) / 6) : 0;
  const give = F >= c ? bump(F, c + 1, 1, 9) : 0;
  const end: Pt = F < y ? [E[0] + 0.02 * give + pull, E[1] - 0.05 * give + 0.4 * pull] : key<Pt>(F, [[y, E], [y + 2, [0.2, 2.8], "in"], [y + 4, [0.44, 3.02], "out"], [y + 9, [0.4, 2.9]]]); // Tony's fist: up, and over his shoulder
  const jolt = 0.07 * bump(F, k, 1, 7); // what the kick moves him
  // his forearm, up in front of his face: what the kick lands on
  const guard: PP = H(T, { turn: 28, headTurn: -16, lean: -1, head: 4, fingR: FIST, fingL: HOLD }, [0.4, 0.36], [-0.2, -0.7]);
  const GJ = heroJoints(T, guard).armR;
  const block: Pt = [TX + jolt - (GJ.el[0] * 0.35 + GJ.ha[0] * 0.65), GJ.el[1] * 0.35 + GJ.ha[1] * 0.65];
  let up = 0;
  let dd: PP;
  let hold = 70;
  let x = DDx;
  let tony: PP;
  const calm: PP = H(T, { turn: 26, lean: -2, head: 3, fingR: HOLD }, [0.18, -0.68], [-0.2, -0.7]);
  let touchAt: Pt | null = null;
  if (F < R.cuts.d2[1]) {
    const fight: PP = { ...S0, turn: 32, fingR: FIST, fingL: FIST };
    const back = put(D, { ...fight, lean: -8, head: -4, legR: [30, 6], legL: [-26, -30] }, [-0.04, 2.84], [-0.5, 1.62]);
    const past = put(D, { ...fight, lean: 24, head: -12, legR: [36, -2], legL: [-34, -22] }, [0.98, 1.72], [-0.6, 1.9]); // the stick has gone by his nose
    // the kick: the thigh is turned until the shin lies on the forearm
    const kickAt = (a: number): PP => put(D, { ...fight, lean: -27, head: 20, legR: [a, a - 6], legL: [-7, -4], turn: 36 }, [0.04, 2.52], [-0.95, 1.86]);
    let th = 90;
    for (let i = 0; i < 24; i++) th += (block[1] - heroJoints(D, kickAt(th)).legR.ankle[1]) * 14;
    const kick = kickAt(th);
    const KA = heroJoints(D, kick).legR.ankle;
    const chamber = put(D, { ...fight, lean: -14, head: 8, legR: [84, -30], legL: [-9, -6], turn: 16 }, [0.4, 2.16], [-0.66, 1.86]);
    const high = put(D, { ...fight, lean: -15, head: -2, legR: [34, -34], legL: [-6, -46] }, [-0.02, 2.92], [-0.3, 2.86]); // both hands over his head, off the ground
    const hit = stickTo({ ...put(D, { ...fight, lean: 15, head: -3, legR: [29, 3], legL: [-26, -10] }, undefined, [-0.62, 1.55]) }, [end[0] - DDx, end[1]], 16);
    x = key(F, [[s - 6, DDx - 0.62], [s + 1, DDx + 0.02, "out"], [k - 5, DDx + 0.06], [k, block[0] - KA[0], "in"], [k + 2, block[0] - KA[0]], [k + 6, DDx - 0.26, "out"], [c, DDx, "in"], [c + 40, DDx]]) + 0.34 * drag;
    up = 0.3 * bump(F, c - 3, 4, 3);
    dd = F <= c
      ? poseKey(D, F, [[s - 6, back], [s - 2, { ...back, lean: -14 }], [s + 2, past, "in"], [k - 4, chamber, "lin"], [k, kick, "in"], [k + 2, kick], [k + 5, high, "out"], [c - 3, { ...high, lean: -19 }], [c, hit.pose, "in"]])
      : hit.pose;
    hold = F < c ? key(F, [[s - 2, 96], [s + 2, 40, "in"], [k, 60], [k + 5, 100], [c - 3, 104], [c, hit.hold, "in"]]) : hit.hold;
    // both hands on it, heels in, pulling with all he has
    if (F > c + 3 && F < y) {
      const q = Math.min(1, (F - c - 3) / 4);
      const heave = bump(F, c + 8, 2, 3) + bump(F, c + 12, 2, 3);
      const u: Pt = [Math.cos(0.28), Math.sin(0.28)];
      const grip: Pt = [end[0] - x - 0.6 * u[0], end[1] - 0.6 * u[1]];
      const l0 = heroJoints(D, dd).armL.ha;
      dd = put(D, { ...dd, lean: 15 - 26 * q - 5 * heave, head: -3 + 6 * q + 7 * heave, legR: [29 + 9 * q, 3 + 17 * q], legL: [-26 + 12 * q, -10 - 32 * q] }, undefined, [l0[0] + (grip[0] - 0.1 - l0[0]) * q, l0[1] + (grip[1] - 0.06 - l0[1]) * q - 0.5 * Math.sin(Math.PI * q)]);
    }
    if (F > c && F < y) {
      const again = stickTo(dd, [end[0] - x, end[1]], 16);
      dd = again.pose;
      hold = again.hold;
    }
    // ... and it is gone, and he falls after it with his hands open
    if (F >= y) dd = poseKey(D, F, [[y - 1, put(D, { ...fight, lean: -4, head: 2, legR: [36, 18], legL: [-14, -40] }, [0.6, 2.2], [0.2, 1.98])], [y + 3, put(D, { ...fight, lean: 22, head: -20, legR: [38, -2], legL: [-32, -26], fingR: OPEN, fingL: OPEN }, [0.92, 2.34], [0.62, 1.66]), "out"], [y + 9, put(D, { ...fight, lean: 17, head: -8, legR: [36, 0], legL: [-30, -22], fingR: OPEN, fingL: OPEN }, [0.8, 1.72], [0.42, 1.4])]]);
    // one hand is enough: he looks at the nails of the other
    const nails = key(F, [[c + 3, 0], [c + 8, 1], [y - 4, 1], [y, 0, "in"]]);
    const idle = handAt(T, { ...calm, headTurn: -20 - 14 * nails + 22 * drag, head: 4 + 5 * nails - 5 * drag, lean: -2 - 5 * drag, fingR: F < c + 1 || F > y + 3 ? OPEN : FIST, fingL: nails > 0.3 ? OPEN : HOLD }, "armL", [-0.2 - 0.17 * nails, -0.7 + 0.45 * nails]);
    const got = onto({ who: T, x: TX, face: -1 }, idle, "armR", end, 0.1);
    const away = H(T, { ...S0, turn: 22, headTurn: -8, lean: -23, head: -12, fingR: OPEN, fingL: OPEN }, [0.16, -0.66], [-0.3, -0.62]);
    tony = F >= c ? got : poseKey(T, F, [[s - 4, { ...calm, headTurn: -12, head: 9 }], [s + 1, away, "out"], [s + 3, away], [k - 1, guard, "out"], [k + 1, { ...guard, lean: -4 }], [k + 3, guard], [c - 3, H(T, { ...calm, turn: 27, headTurn: -18, head: 6, fingR: OPEN }, [0.37, 0.2], [-0.2, -0.7])], [c, got, "out"]]);
  } else if (F < R.cuts.d3[1]) {
    const shiver = F > t ? 0.016 * noise(F * 1.9, 3) * Math.min(1, (F - t) / 4) : 0;
    const lift = key(F, [[t - 1, 0], [t + 5, 1, "back"]]); // his hands come up by themselves
    const dazed: PP = H(D, { turn: 28, lean: key(F, [[t - 6, 14], [t - 1, 5], [t + 3, -4, "out"], [t + 20, 0]]), head: key(F, [[t - 6, 6], [t - 1, 2], [t + 3, -8, "out"], [t + 20, -3]]) + 40 * shiver, fingR: OPEN, fingL: OPEN }, [0.3 + 0.12 * lift + shiver, -0.5 + 0.36 * lift - shiver], [-0.34 - 0.08 * lift - shiver, -0.46 + 0.4 * lift + shiver]);
    dd = dazed;
    const J = heroJoints(D, { ...dazed, lean: 1, head: 0 });
    const brow = J.head(0.075, 0.41);
    touchAt = [x + brow[0], brow[1]];
    const TX3 = 0.5;
    const far = onto({ who: T, x: TX3, face: -1 }, { ...S0, turn: 30, lean: 2, head: 2, fingR: TWO }, "armR", [touchAt[0] + 0.4, touchAt[1] - 0.12], 0.17);
    const on = onto({ who: T, x: TX3, face: -1 }, { ...S0, turn: 32, lean: 6, head: 3, fingR: TWO }, "armR", touchAt, 0.17);
    tony = poseKey(T, F, [[t - 8, far], [t, on, "in"], [t + 40, on]]);
  } else {
    const q = b.click;
    x = DDx;
    dd = poseKey(D, F, [[q - 4, H(D, { turn: 22, lean: -4, head: -5, fingR: OPEN, fingL: OPEN }, [0.42, -0.06], [-0.42, -0.1])], [q + 3, H(D, { turn: 10, lean: -7, head: -3, fingR: OPEN, fingL: OPEN }, [0.4, -0.2], [-0.5, 0.0]), "out"], [q + 12, H(D, { turn: -12, headTurn: -16, lean: 5, head: 5, fingR: OPEN, fingL: OPEN }, [0.3, -0.26], [-0.74, 0.02])]]);
    tony = poseKey(T, F, [[q - 5, H(T, { turn: 24, lean: -2, head: 0, fingR: { c: 0.5, s: 0, p: 1, t: 0 } }, [0.36, 0.3], [-0.2, -0.7])], [q, H(T, { turn: 24, lean: -2, head: -3, fingR: { c: 1, s: 0, p: 0.2, t: 1 } }, [0.38, 0.22], [-0.2, -0.7]), "snap"], [q + 12, H(T, { turn: 20, lean: -3, head: -4, fingR: HOLD }, [0.3, -0.2], [-0.2, -0.7])]]);
  }
  const d3 = F >= R.cuts.d3[0] && F < R.cuts.d3[1];
  // in Tony's fist by its end; then let go, and over his shoulder end over end
  const go = y + 3;
  const inFist = (f: number): { c: Pt; deg: number } => {
    const h: Pt = key<Pt>(f, [[y, E], [y + 2, [0.2, 2.8], "in"], [y + 4, [0.44, 3.02], "out"]]);
    const deg = key(f, [[y, 16], [y + 2, 58, "in"], [go, 116]]);
    return { c: [h[0] - 0.3 * Math.cos((deg * Math.PI) / 180), h[1] - 0.3 * Math.sin((deg * Math.PI) / 180)], deg };
  };
  const at0 = inFist(go);
  const stick = F <= go ? inFist(F) : { c: [at0.c[0] + 0.3 * (F - go), at0.c[1] + 0.24 * (F - go) - 0.03 * (F - go) ** 2] as Pt, deg: at0.deg - 52 * (F - go) };
  const late = F >= R.cuts.d4[0];
  const clear = d3 ? key(F, [[t + 4, 0], [t + 22, 0.5]]) : key(F, [[b.click + 1, 1], [b.click + 4, 0]]);
  const ddFace = faces(F, [[0, { mood: "angry", expr: "shout", brow: -1 }], [s + 3, { mood: "angry", expr: "grit", brow: -1 }], [k - 2, { mood: "angry", expr: "shout", brow: -1 }], [k + 1, { mood: "wide", expr: "pain", brow: 0.5 }], [k + 5, { mood: "angry", expr: "shout", brow: -1 }], [c, { mood: "wide", expr: "ooh", brow: 1 }], [c + 4, { mood: "angry", expr: "grit", brow: -0.8 }], [c + 10, { mood: "wide", expr: "pain", brow: 0.6 }], [y, { mood: "wide", expr: "ooh", brow: 1 }], [R.cuts.d3[0], { mood: "angry", expr: "grit", brow: -0.5 }], [t, { mood: "wide", expr: "ooh", brow: 1 }], [t + 12, { mood: "wide", expr: "scared", brow: 1 }], [R.cuts.d4[0], { mood: "wide", expr: "laugh", gaze: [0.6, 0.6], brow: 0.8 }], [b.click + 2, { mood: "wide", expr: "scared", brow: 1 }]]);
  const tyFace = faces(F, [[0, { mood: "neutral", gaze: [-1.2, -0.6], brow: 0.2 }], [s, { mood: "neutral", expr: "suspicious", gaze: [1.2, 0.5], brow: 0.8 }], [k - 2, { mood: "smirk", gaze: [-1.2, -0.2], brow: 0.2 }], [c - 3, { mood: "neutral", gaze: [-1.2, -0.5], brow: 0.1 }], [c + 1, { mood: "neutral", expr: "suspicious", gaze: [1.2, 0.1], brow: 0.7 }], [c + 5, { mood: "smirk", gaze: [-1.1, -1.3], brow: 0.8 }], [c + 9, { mood: "smirk", expr: "ooh", gaze: [-1.1, -1.3], brow: 0.4 }], [y - 2, { mood: "smirk", expr: "grin", gaze: [1.3, 0], brow: 0.5 }], [R.cuts.d3[0], { mood: "smirk", gaze: [1.2, 0.2], brow: 0.3 }], [t + 6, { mood: "smirk", expr: "grin", gaze: [1.2, 0.2], brow: 0.9 }], [R.cuts.d4[0], { mood: "neutral", expr: "suspicious", gaze: [1.2, 0], brow: 0.6 }], [b.click + 3, { mood: "smirk", expr: "grin", gaze: [0, 0], brow: 0.9 }]]);
  return {
    id: "duel",
    el: (
      <>
        <Actor who={D} F={F} x={x} y={up} pose={F < R.cuts.d2[1] ? dd : live(dd, F, 4)} {...ddFace} blink={0} glow={0} item={F < y} hold={F < R.cuts.d2[1] ? hold : clear} />
        {F >= y && F < R.cuts.d2[1] + 1 ? <Stick c={stick.c} deg={stick.deg} /> : null}
        <Actor who={T} F={F} x={d3 ? 0.5 : TX + jolt} z={0.32} face={-1} pose={d3 || (F >= c && !late) ? tony : live(tony, F, 9, 0.5)} {...tyFace} hold={0} glow={0.5 + 0.2 * bump(F, k, 1, 6) + 0.2 * bump(F, c, 1, 8)} />
        {!LAMPS.off && F >= k - 0.5 && F < k + 5 ? <Flare at={[block[0], block[1], 0.8]} size={0.5 * (1 - (F - k) / 6)} color="#BFE4FF" power={1.7} k={0.9} /> : null}
        {touchAt && !LAMPS.off && F >= t - 1 ? <Flare at={[touchAt[0] + 0.02, touchAt[1], 0.8]} size={0.42 + 0.3 * bump(F, t + 2, 3, 8) + 0.03 * Math.sin(F * 1.3)} color="#9AD8FF" power={1.7} k={0.9} /> : null}
      </>
    ),
  };
};
/** The red goes out of the lenses, and there it all is. */
const sees = (F: number): Part => {
  const w: HeroWho = "daredevil";
  const t = b.clear;
  const pose = poseKey(w, F, [[t - 6, H(w, { turn: 14, lean: -2, head: 4, fingR: OPEN, fingL: OPEN }, [0.3, -0.3], [-0.3, -0.3])], [t + 1, H(w, { turn: 10, lean: 2, head: 11, fingR: OPEN, fingL: OPEN }, [0.31, -0.14], [-0.31, -0.15])], [t + 6, H(w, { turn: 8, lean: 2, head: 9, fingR: OPEN, fingL: OPEN }, [0.3, -0.1], [-0.31, -0.11])], [t + 13, H(w, { turn: 16, lean: -6, head: -9, fingR: OPEN, fingL: OPEN }, [0.42, 0.08], [-0.42, 0.05]), "back"]]);
  return { id: "sees", el: <Actor who={w} F={F} x={0} pose={live(pose, F, 4)} {...faces(F, [[0, { mood: "wide", expr: "ooh", gaze: [0, 0], brow: 1 }], [t - 1, { mood: "wide", expr: "ooh", gaze: [0.6, -1.4], brow: 1 }], [t + 7, { mood: "wide", expr: "laugh", gaze: [0.4, 0.9], brow: 1 }]])} blink={bump(F, t - 2, 2, 3)} glow={0} item={false} hold={key(F, [[t - 7, 0.35], [t + 1, 1]])} /> };
};
/** He looks at a watch he is not wearing. */
const watch = (F: number): Part => {
  const w: HeroWho = "sim";
  const t = b.watch;
  const wrist: Pt = [0.36, -0.14];
  const tap = F > t + 4 && F < t + 11 ? noise(F * 1.4, 3) : 0;
  const pose = poseKey(w, F, [[t - 8, H(w, { turn: 16, lean: -2, head: 0, fingR: FIST }, [0.24, -0.62], [-0.2, -0.7])], [t, H(w, { turn: 14, lean: 0, head: 11, fingR: FIST, handR: 150 }, wrist, [-0.2, -0.7]), "back"], [t + 7, H(w, { turn: 14, lean: -2, head: 5, fingR: FIST, handR: 150 }, [0.38 + 0.03 * tap, 0.12 + 0.03 * tap], [-0.2, -0.7])], [t + 11, H(w, { turn: 14, lean: 1, head: 13, fingR: FIST, handR: 150 }, [0.36, -0.12], [-0.2, -0.7])], [t + 15, H(w, { turn: 10, headTurn: -8, lean: -3, head: -3, fingR: FIST, handR: 150 }, [0.38, -0.18], [-0.34, -0.5])]]);
  return { id: "watch", el: <Actor who={w} F={F} x={0} pose={live(pose, F, 5, 0.5)} {...faces(F, [[0, { mood: "neutral", gaze: [-1.2, 0], brow: 0.4 }], [t - 2, { mood: "neutral", expr: "ooh", gaze: [1.1, -1], brow: 0.8 }], [t + 7, { mood: "smirk", expr: "suspicious", gaze: [1.1, -1], brow: 0.5 }], [t + 13, { mood: "smirk", expr: "grin", gaze: [-0.6, 0], brow: 0.9, talk: 0.3 }]])} hold={0} glow={0.5} /> };
};

// ------------------------------------------------------------------ Pepper's workshop
const PIV: Pt = [1.18, 1.56];
const pepper = (F: number): Part => {
  const w: HeroWho = "pepper";
  const v = b.lever;
  const a = key(F, [[v - 12, 126], [v - 9, 131], [v - 6, 126], [v - 3, 134], [v, 128], [v + 5, 206, "in"], [v + 8, 199], [v + 12, 204]]);
  const at = (r: number): Pt => [PIV[0] + Math.cos((a * Math.PI) / 180) * r, PIV[1] + Math.sin((a * Math.PI) / 180) * r];
  const pullK = key(F, [[v - 2, 0], [v + 6, 1, "in"]]);
  let pose: PP;
  if (F < R.cuts.l3[0] - 4) {
    const base: PP = { ...S0, turn: 32, lean: key(F, [[v - 12, 9], [v - 9, 1], [v - 6, 8], [v - 3, -1], [v, 7], [v + 5, -12, "in"], [v + 12, 3], [v + 20, -3]]), head: key(F, [[v - 12, -4], [v - 9, 6], [v - 6, -4], [v - 3, 8], [v, -5], [v + 5, 10, "in"], [v + 12, 2], [v + 20, -10]]), legR: [17, 2], legL: [-17, -4 - 8 * pullK], fingR: FIST, fingL: FIST };
    const on = palm(w, palm(w, base, at(0.62), "armR", 0.1), at(0.46), "armL", 0.1);
    pose = on;
  } else {
    const n = R.cuts.l3[0];
    pose = poseKey(w, F, [[n - 2, H(w, { turn: 18, lean: 1, head: -2, fingR: OPEN, fingL: OPEN }, [0.4, -0.3], [-0.36, -0.36])], [n + 6, H(w, { turn: 16, lean: -3, head: -5, fingR: FLAT, fingL: FLAT }, [0.25, 0.04], [-0.27, 0.04]), "out"], [n + 16, H(w, { turn: 16, lean: 2, head: 4, fingR: FLAT, fingL: FLAT }, [0.24, 0.02], [-0.26, 0.02])]]);
  }
  const tr: Track = [[0, { mood: "angry", expr: "grit", gaze: [1.1, 0.5], brow: -0.4 }], [v + 1, { mood: "angry", expr: "shout", gaze: [1.1, 0], brow: -0.8 }], [v + 9, { mood: "wide", expr: "ooh", gaze: [1.4, 0.5], brow: 0.9 }], [v + 19, { mood: "wide", gaze: [1.4, 0.3], brow: 1 }], [R.cuts.l3[0], { mood: "wide", expr: "ooh", gaze: [1.4, 0.1], brow: 1 }], [R.cuts.l3[0] + 8, { mood: "sad", expr: "happy", gaze: [1.4, 0.1], brow: 1 }]];
  const p0 = at(0.0);
  const p1 = at(0.66);
  return {
    id: "pepper",
    el: (
      <>
        <group position={[0, 0, -0.12]}>
          <Poly pts={cap(p0, p1, 0.036, 0.028)} fill="#9AA0AC" ink={0.013} k="lv-bar" />
          <Poly pts={cap(at(0.3), at(0.7), 0.045, 0.045)} fill="#D8382E" ink={0.013} z={0.004} k="lv-grip" />
          <Poly pts={oval(PIV[0], PIV[1], 0.13, 0.13, 26)} fill="#6A6E7C" ink={0.015} z={0.008} k="lv-hub" />
          <Poly pts={oval(PIV[0] - 0.015, PIV[1] + 0.018, 0.07, 0.07, 20)} fill="#E8A83A" ink={0.009} z={0.012} k="lv-hub2" />
        </group>
        <Actor who={w} F={F} x={0} pose={live(pose, F, 2, F < R.cuts.l3[0] - 4 ? 0 : 1)} {...faces(F, tr)} wind={0.15 + 0.95 * bump(F, v + 7, 3, 16)} />
      </>
    ),
  };
};
/** The old suit wakes up, and he is nice. Then he is a file somebody deleted. */
const nice = (F: number): Part => {
  const w: HeroWho = "ironclassic";
  const e = b.eyes;
  const h = b.hi;
  const X = b.dead;
  const off: PP = H(w, { turn: 2, lean: 5, head: 24, headTurn: 0, fingR: HOLD, fingL: HOLD }, [0.12, -0.76], [-0.12, -0.78]);
  const wv = Math.sin(Math.min(F, X) * 0.62);
  const w1: Pt = [0.42 + 0.075 * wv, 0.52 - 0.02 * Math.abs(wv)];
  const waving = (p: PP): PP => H(w, { ...p, fingR: OPEN, fingL: HOLD }, w1, [-0.16, -0.74]);
  const pose = F < X
    ? poseKey(w, F, [[e - 1, off], [e + 5, H(w, { turn: 4, lean: -4, head: -7, fingR: OPEN, fingL: OPEN }, [0.3, -0.56], [-0.3, -0.58]), "back"], [h + 1, H(w, { turn: 4, lean: 0, head: 2, fingR: OPEN }, [0.34, -0.4], [-0.16, -0.72])], [h + 7, waving({ turn: 4, lean: -2, head: -4 }), "back"], [b.usb, waving({ turn: -10, headTurn: -6, lean: -1, head: 2 })], [X, waving({ turn: -12, headTurn: -10, lean: -1, head: 0 })]])
    : poseKey(w, F, [[X, waving({ turn: -12, headTurn: -10, lean: -1, head: 0 })], [b.slump, waving({ turn: -10, headTurn: -8, lean: 0, head: 3 })], [b.slump + 8, { ...off, lean: 9, head: 27 }, "in"]]);
  const plate = F < X ? key(F, [[h - 1, 1], [h + 6, 0]]) : key(F, [[X, 0], [X + 3, 1, "in"]]);
  const lit = F >= e && F < X ? 0.3 : F >= X && F < X + 3 && F % 2 < 1 ? 0.3 : -1;
  return { id: "nice", el: <Actor who={w} F={F} x={0} pose={F < e || F >= X ? pose : live(pose, F, 6)} {...faces(F, [[0, { mood: "neutral", gaze: [0, 0] }], [h + 3, { mood: "smirk", expr: "happy", gaze: [-0.8, 0], brow: 0.8 }], [h + 14, { mood: "smirk", expr: "laugh", gaze: [-0.9, 0], brow: 0.9 }], [b.usb + 8, { mood: "smirk", expr: "happy", gaze: [-1.3, 0], brow: 0.9 }], [X - 2, { mood: "wide", gaze: [-0.4, -0.8], brow: 0.8 }]])} hold={plate} glow={lit} sq={-0.02 * bump(F, e + 4, 3, 8)} /> };
};
const chrome = (F: number): Part => {
  const w: HeroWho = "sim";
  const s = b.stop;
  const cut = R.cuts.l5[0];
  const still_ = poseKey(w, F, [[s - 3, H(w, { turn: 32, lean: 2, head: 2 }, [0.16, -0.7], [-0.2, -0.7])], [cut + 6, H(w, { turn: 30, lean: 5, head: 5 }, [0.16, -0.68], [-0.2, -0.7])], [cut + 14, H(w, { turn: 28, lean: 3, head: -4, fingR: FIST }, [0.36, -0.1], [-0.2, -0.7])], [b.wrong, H(w, { turn: 28, lean: 4, head: -3, fingR: FIST }, [0.4, -0.06], [-0.2, -0.7])], [b.slump + 9, H(w, { turn: 26, lean: -2, head: -5 }, [0.18, -0.68], [-0.2, -0.7])]]);
  const pose = stepping(w, still_, R.cd, R.ck, F, 1.03);
  const J = heroJoints(w, pose).armR;
  const show = F >= cut + 8 && F < b.dead - 2;
  const p: Pt = [(J.ha[0] + J.tip[0]) / 2, (J.ha[1] + J.tip[1]) / 2];
  return {
    id: "chrome",
    el: (
      <>
        <Actor who={w} F={F} x={0} pose={F < s ? pose : live(pose, F, 3, 0.6)} {...faces(F, [[0, { mood: "neutral", gaze: [1.2, 0], brow: -0.2 }], [s, { mood: "smirk", gaze: [1.2, 0], brow: 0.4 }], [cut + 5, { mood: "neutral", expr: "disgust", gaze: [1.2, 0], brow: 0.7 }], [cut + 13, { mood: "smirk", expr: "grin", gaze: [0, 0], brow: 0.8 }], [b.slump, { mood: "smirk", gaze: [1.2, -0.6], brow: 0.7 }]])} hold={0} glow={0.5} />
        {show ? <group position={[0, 0, 0.45]}><Poly pts={[[p[0] - 0.035, p[1] + 0.03], [p[0] + 0.035, p[1] + 0.03], [p[0] + 0.035, p[1] + 0.16], [p[0] - 0.035, p[1] + 0.16]]} fill="#2A2E3C" ink={0.01} k="ub-s" /><Poly pts={[[p[0] - 0.022, p[1] + 0.16], [p[0] + 0.022, p[1] + 0.16], [p[0] + 0.022, p[1] + 0.225], [p[0] - 0.022, p[1] + 0.225]]} fill="#D8DCE6" ink={0.009} k="ub-t" /></group> : null}
      </>
    ),
  };
};
/** The stick: the wrong way up, like every time; over; in. */
const Usb: React.FC<{ F: number }> = ({ F }) => {
  const Y = 0.69;
  const w = b.wrong;
  const x = key(F, [[w - 6, 0.36], [w, 0.02, "in"], [w + 2, 0.06], [w + 3, 0.022], [b.flip, 0.3, "out"], [b.plug - 5, 0.3], [b.plug, -0.055, "in"], [b.plug + 2, -0.045]]); // where the tip of its plug is
  const over = key(F, [[b.flip - 2, -1], [b.flip + 4, 1]]);
  const hum = F >= b.plug ? 0.004 * noise(F * 2, 1) : 0;
  const s = (p: Pt[]): Pt[] => p.map(([u, v]) => [x + u + hum, Y + v] as Pt);
  const flat = Math.max(0.16, Math.abs(over));
  const white = "#F2F4FC";
  const shade = "#A2AAC8";
  const lampOn = !LAMPS.off;
  return (
    <group>
      {/* the old suit's side: red plate, gold edge, the socket let into it */}
      <Poly pts={[[-1.6, -0.6], [-0.09, -0.6], [-0.03, 0.2], [-0.03, 1.12], [-0.1, 1.9], [-1.6, 1.9]]} fill="#C8202E" ink={0.024} k="us-red" />
      <Poly pts={[[-0.34, -0.6], [-0.12, -0.6], [-0.06, 0.2], [-0.06, 1.12], [-0.13, 1.9], [-0.34, 1.9], [-0.27, 1.1], [-0.27, 0.2]]} fill="#7E0F22" ink={0} z={0.003} k="us-redsh" />
      <Poly pts={[[-1.6, 1.36], [-0.5, 1.2], [-0.42, 1.24], [-1.6, 1.44]]} fill="#F06A60" ink={0} z={0.004} k="us-hi" />
      <Ribbon pts={[[-1.2, 0.98], [-0.62, 0.9], [-0.44, 0.7], [-0.62, 0.46], [-1.2, 0.36]]} width={0.018} color="#4A0814" z={0.005} />
      <Poly pts={[[-0.13, -0.6], [-0.06, -0.6], [0.0, 0.2], [0.0, 0.52], [-0.05, 0.52], [-0.05, 0.2]]} fill="#E8A83A" ink={0.012} z={0.006} k="us-g1" />
      <Poly pts={[[-0.05, 0.86], [0.0, 0.86], [0.0, 1.12], [-0.07, 1.9], [-0.13, 1.9], [-0.05, 1.12]]} fill="#E8A83A" ink={0.012} z={0.006} k="us-g2" />
      <Poly pts={rbox(-0.075, Y, 0.17, 0.3, 0.03)} fill="#5A6074" ink={0.014} z={0.008} k="us-sock" />
      <Poly pts={rbox(-0.095, Y + 0.012, 0.12, 0.25, 0.024)} fill="#8C94AA" ink={0} z={0.01} k="us-sockh" />
      <Poly pts={[[-0.13, Y - 0.066], [0.012, Y - 0.066], [0.012, Y + 0.066], [-0.13, Y + 0.066]]} fill="#141019" ink={0.01} z={0.014} k="us-hole" />
      <Poly pts={[[-0.12, Y - 0.052], [0.006, Y - 0.052], [0.006, Y - 0.014], [-0.12, Y - 0.014]]} fill="#4AB4FF" ink={0} z={0.016} k="us-tongue" />
      {[1.45, 0.02].map((y, i) => <Poly key={i} pts={oval(-0.28, y, 0.04, 0.04, 14)} fill="#E8A83A" ink={0.01} z={0.01} k={`us-riv${i}`} />)}
      <Poly pts={oval(-0.42, 1.36, 0.16, 0.16, 44)} fill={lampOn && F < b.plug ? "#D8F6FF" : "#5E7C98"} ink={0.018} z={0.01} k="us-lamp" />
      {lampOn && F < b.plug + 3 ? <Flare at={[-0.42, 1.36, 0.05]} size={0.8} color="#8AE0FF" power={1.3} k={0.7} /> : null}
      {/* the plug and the stick */}
      <Poly pts={s([[0, -0.056 * flat], [0.17, -0.056 * flat], [0.17, 0.056 * flat], [0, 0.056 * flat]])} fill="#D8DCE6" ink={0.011} z={F >= b.plug - 2 ? 0.012 : 0.03} k="us-plug" />
      <Poly pts={s([[0.004, 0.008 * over], [0.16, 0.008 * over], [0.16, 0.044 * over], [0.004, 0.044 * over]])} fill="#2A66C8" ink={0} z={F >= b.plug - 2 ? 0.013 : 0.032} k="us-ptong" />
      <Poly pts={s(rbox(0.36, 0, 0.4, 0.2 * (0.55 + 0.45 * flat), 0.03))} fill="#2A2E3C" ink={0.014} z={0.034} k="us-stick" />
      <Poly pts={s([[0.18, 0.05 * flat], [0.54, 0.05 * flat], [0.54, 0.08 * flat], [0.18, 0.08 * flat]])} fill="#5A6280" ink={0} z={0.036} k="us-stickh" />
      <Poly pts={s(oval(0.235, -0.01, 0.018, 0.018, 12))} fill={lampOn ? "#FF4A3A" : "#000000"} ink={0.007} z={0.038} k="us-led" />
      {/* the white hand: a finger over it, the thumb under it, the rest folded behind */}
      {[[0.72, -0.22], [0.75, -0.36]].map(([u, v], i) => <Poly key={i} pts={s(cap([u + 0.4, v - 0.05], [u - 0.16 + 0.04 * i, v + 0.05], 0.1, 0.07))} fill={i ? shade : "#D4DAEE"} ink={0.015} z={0.024 - i * 0.003} k={`us-ff${i}`} />)}
      <Poly pts={s([[0.62, 0.36], [1.5, 0.5], [1.5, -0.6], [0.72, -0.44], [0.6, -0.1]])} fill={white} ink={0.018} z={0.04} k="us-back" />
      <Poly pts={s([[0.66, -0.06], [1.5, -0.1], [1.5, -0.6], [0.72, -0.44]])} fill={shade} ink={0} z={0.043} k="us-backs" />
      <Poly pts={s(cap([0.72, 0.24], [0.53, 0.18], 0.1, 0.082))} fill={white} ink={0.016} z={0.046} k="us-i0" />
      <Poly pts={s(cap([0.53, 0.18], [0.35, 0.108], 0.076, 0.062))} fill={white} ink={0.016} z={0.05} k="us-i1" />
      <Ribbon pts={s([[0.5, 0.232], [0.37, 0.15]])} width={0.018} color="#FFFFFF" z={0.054} />
      <Poly pts={s([[0.6, 0.1], [0.5, 0.11], [0.36, 0.058], [0.35, 0.046], [0.42, 0.05], [0.58, 0.09]])} fill={shade} ink={0} z={0.055} k="us-i1s" />
      <Poly pts={s(cap([0.74, -0.2], [0.54, -0.17], 0.105, 0.08))} fill={white} ink={0.016} z={0.058} k="us-t0" />
      <Poly pts={s(cap([0.54, -0.17], [0.37, -0.108], 0.076, 0.064))} fill={white} ink={0.016} z={0.062} k="us-t1" />
      <Poly pts={s([[0.76, -0.29], [0.55, -0.236], [0.37, -0.165], [0.36, -0.135], [0.5, -0.18], [0.72, -0.225]])} fill={shade} ink={0} z={0.066} k="us-t1s" />
      <Ribbon pts={s([[0.66, 0.32], [0.72, 0.1], [0.7, -0.12], [0.76, -0.4]])} width={0.012} color="#5E6690" z={0.0445} />
      <Poly pts={s([[1.06, 0.43], [1.2, 0.47], [1.2, -0.52], [1.06, -0.5]])} fill="#2A3658" ink={0.013} z={0.0455} k="us-cuff" />
      <Poly pts={s([[1.09, 0.4], [1.12, 0.41], [1.12, 0.0], [1.09, 0.0]])} fill="#6A7AB0" ink={0} z={0.0465} k="us-cuffh" />
      <Poly pts={s(oval(0.88, 0.14, 0.062, 0.062, 36))} fill={lampOn ? "#7CC8FF" : "#000000"} ink={0.013} z={0.068} k="us-hl" />
    </group>
  );
};

// ------------------------------------------------------------------ the end of Doomsday
const DZ = -0.72;
const NK = 0.7;
const twoFriends = (F: number): Part => {
  const D: HeroWho = "dez";
  const K: HeroWho = "nick";
  const t0 = R.cuts.e1[0];
  const h = b.hush;
  const tug = b.tug;
  const jr = 0.05 * Math.max(0, Math.sin((F - tug) * 0.9)) * (F >= tug && F < tug + 18 ? 1 : 0);
  // Nick: he explains it with his whole arm; he never looks round; and then he does
  const beat = (k: number) => Math.sin(F * 0.42 + k);
  const talkT = say(F, t0 - 6, h + 4);
  const facing: 1 | -1 = -1;
  const nick = poseKey(K, F, [
    [t0 - 4, H(K, { turn: 30, lean: 4, head: 2, fingR: OPEN }, [0.42, -0.22 + 0.05 * beat(0)], [-0.2, -0.56])], [t0 + 9, H(K, { turn: 30, lean: 7, head: -4, fingR: POINT }, [0.5, 0.02 + 0.05 * beat(1)], [-0.2, -0.56]), "back"], [t0 + 20, H(K, { turn: 28, lean: 0, head: 5, fingR: OPEN }, [0.38, -0.2], [-0.22, -0.5])],
    [R.cuts.e2[0] - 2, H(K, { turn: 30, lean: -3, head: 4, fingR: HOLD }, [0.16, -0.6], [-0.24, -0.5])], [R.cuts.e2[0] + 12, H(K, { turn: 30, lean: -2, head: 2, fingR: HOLD }, [0.16, -0.6], [-0.24, -0.5])], [h, H(K, { turn: 30, lean: 4, head: 0, fingR: OPEN }, [0.42, -0.1 + 0.05 * beat(2)], [-0.2, -0.56])], [tug + 8, H(K, { turn: 28, lean: -2 + 14 * jr, head: 3, fingR: OPEN }, [0.36, -0.3], [-0.2, -0.56])],
    [b.turns, H(K, { turn: 16, lean: 0, head: 5, fingR: HOLD }, [0.24, -0.56], [-0.22, -0.54])], [b.jaw + 1, H(K, { turn: 0, lean: -3, head: -3, fingR: HOLD }, [0.2, -0.64], [-0.3, -0.42]), "out"], [R.cuts.e5[1], H(K, { turn: -2, lean: 0, head: 0, fingR: HOLD }, [0.2, -0.64], [-0.29, -0.44])],
  ]);
  const face = faces(F, [[0, { mood: "smirk", expr: "happy", gaze: [1.1, 0], brow: 0.6 }], [t0 + 10, { mood: "angry", gaze: [1.1, 0], brow: 0.3 }], [t0 + 21, { mood: "smirk", expr: "laugh", gaze: [1.1, 0.4], brow: 0.8 }], [h - 6, { mood: "smirk", gaze: [1.1, 0], brow: 0.6 }], [tug + 9, { mood: "neutral", expr: "suspicious", gaze: [1.2, -0.3], brow: 0.5 }], [b.turns - 1, { mood: "neutral", gaze: [0.4, -0.2], brow: 0.4 }], [b.jaw - 1, { mood: "smirk", expr: "grin", gaze: [0, 0], brow: 0.5 }], [b.jaw + 22, { mood: "smirk", expr: "grin", gaze: [0, -1.2], brow: 0.5 }]]);
  const nk = F < b.turns ? live(nick, F, 3, 1.3) : live(nick, F, 3, 0.35);
  // Dez: not having it; then he sees who is under the lamp
  const eb = spot(K, nk, NK, facing, "armR", "el");
  const wr = spot(K, nk, NK, facing, "armR", "ha");
  const elbow: Pt = [eb[0] * 0.55 + wr[0] * 0.45, eb[1] * 0.55 + wr[1] * 0.45]; // the middle of his sleeve
  const dBase = poseKey(D, F, [
    [t0 - 4, H(D, { turn: 30, lean: -4, head: 3, fingR: HOLD }, [0.16, -0.7], [-0.3, -0.5])], [t0 + 12, H(D, { turn: 30, lean: -6, head: -5, fingR: OPEN, fingL: OPEN }, [0.26, -0.56], [-0.46, -0.1]), "back"], [t0 + 24, H(D, { turn: 28, lean: 4, head: 4, fingR: HOLD, fingL: POINT }, [0.2, -0.64], [-0.42, 0.14])],
    [h - 8, H(D, { turn: 26, lean: 0, head: 2 }, [0.2, -0.66], [-0.2, -0.68])], [h + 3, H(D, { turn: 10, headTurn: -18, lean: -4, head: -4, fingR: OPEN }, [0.26, -0.56], [-0.26, -0.6]), "out"], [tug + 2, H(D, { turn: 18, headTurn: -26, lean: -3, head: 0, fingR: HOLD }, [0.3, -0.4], [-0.22, -0.66])], [N_, H(D, { turn: 26, headTurn: 4, lean: -8, head: -3, fingR: HOLD }, [0.3, -0.4], [-0.3, -0.5])],
  ]);
  const held = key(F, [[h + 3, 0], [tug, 1], [b.turns + 1, 1], [b.turns + 7, 0]]);
  let dz = live(dBase, F, 6);
  if (held > 0) {
    const sh = spot(D, dz, DZ, 1, "armR", "ha");
    const to: Pt = [elbow[0] - 0.02 - jr, elbow[1] - 0.02 - 0.4 * jr];
    dz = onto({ who: D, x: DZ }, { ...dz, fingR: held > 0.9 ? FIST : HOLD }, "armR", [sh[0] + (to[0] - sh[0]) * held, sh[1] + (to[1] - sh[1]) * held], 0.1 * held);
  }
  const dFace = faces(F, [[0, { mood: "neutral", expr: "suspicious", gaze: [1.2, 0], brow: 0.4 }], [t0 + 11, { mood: "angry", expr: "shout", gaze: [1.2, 0.2], brow: -0.4, talk: 0.6 }], [t0 + 24, { mood: "smirk", gaze: [1.2, 0], brow: 0.7 }], [h, { mood: "wide", gaze: [-1.4, 0.2], brow: 0.9 }], [tug - 2, { mood: "wide", expr: "scared", gaze: [-1.5, 0.2], brow: 1 }], [b.turns + 2, { mood: "wide", expr: "scared", gaze: [1.3, 0.2], brow: 1 }]]);
  const J = heroJoints(K, nk).armL;
  const inTake = (p: Pt): Pt => [NK - p[0], p[1]];
  return {
    id: "two",
    el: (
      <>
        <Actor who={D} F={F} x={DZ} z={held > 0.3 ? 0.4 : 0} pose={dz} {...dFace} wind={0.1} />
        <Actor who={K} F={F} x={NK} z={0} face={facing} pose={nk} {...face} talk={F < h + 4 ? Math.max(face.talk ?? 0, talkT.open) : face.talk} hold={F >= b.jaw ? 1 : 0} sq={-0.03 * bump(F, b.jaw + 1, 2, 7)} />
        <Held who={K} J={{ ha: inTake(J.ha), tip: inTake(J.tip) }} deg={7} k="nk-ph" />
      </>
    ),
  };
};
const N_ = b.last;
/** Under the lamp: he has been there the whole time. */
const lampTony = (F: number): Part => {
  const w: HeroWho = "sim";
  const l = b.look;
  const pose = poseKey(w, F, [[l - 26, H(w, { turn: -18, headTurn: -10, lean: 0, head: 4 }, [0.2, -0.7], [-0.2, -0.7])], [l - 10, H(w, { turn: -16, headTurn: -10, lean: -1, head: 7 }, [0.2, -0.7], [-0.2, -0.7])], [l + 6, H(w, { turn: 4, headTurn: 8, lean: 0, head: -2 }, [0.2, -0.7], [-0.2, -0.7])], [l + 16, H(w, { turn: 8, headTurn: 6, lean: 2, head: 3 }, [0.2, -0.7], [-0.2, -0.7])]]);
  return { id: "tony", el: <Actor who={w} F={F} x={0} pose={live(pose, F, 2, 0.4)} {...faces(F, [[0, { mood: "neutral", gaze: [-1.2, 0], brow: 0 }], [l, { mood: "neutral", gaze: [0.8, 0], brow: -0.2 }], [l + 8, { mood: "smirk", gaze: [0.7, 0], brow: 0.4 }]])} hold={key(F, [[l - 30, 0.0], [l, 0.0]])} glow={0.6} /> };
};

const thumbNoon = (F: number): Part => ({ id: "thumb", el: <Thumb F={F} down={1} lit={key(F, [[0, 0.85], [2, 1], [15, 0.62]])} /> });
const thumbNight = (F: number): Part => ({ id: "thumb", el: <Thumb F={F} down={key(F, [[b.press - 9, 0], [b.press - 5, -0.25], [b.press, 1, "in"]])} lit={key(F, [[b.press, 0], [b.press + 3, 1, "out"], [b.last, 0.85]])} /> });

const crowd = (F: number): Part[] => [
  pops("lupe", "lupe", F, 0, 1, 1, H("lupe", { turn: 8, lean: -5, head: -7, fingR: OPEN, fingL: OPEN }, [0.34, 0.56], [-0.34, 0.5])),
  pops("mia", "mia", F, 3, 2, -1, H("mia", { turn: 8, lean: -3, head: -6, fingR: FIST, fingL: FIST }, [0.36, 0.7], [-0.36, 0.7])),
  pops("dez", "dez", F, 6, 3, -1, H("dez", { turn: 10, lean: -5, head: -5, fingR: FIST, fingL: FIST }, [0.46, 0.22], [-0.46, 0.22])),
  pops("nick", "nick", F, 10, 4, 1, H("nick", { turn: 8, lean: -4, head: -7, fingR: OPEN, fingL: FIST }, [0.36, 0.66], [-0.4, 0.16])),
];
export const IRON_TAKES: Record<string, (F: number) => Part[]> = {
  noon: (F) => [walt(F), tonyNoon(F), ...crowd(F), gran(F), lupe2(F), thumbNoon(F)],
  gold: (F) => [waltGold(F), buzzed("lupe", "lupe", F, 0, 1, 1), buzzed("dez", "dez", F, 3, 2, -1), buzzed("mia", "mia", F, 2, 3, 1), buzzed("nick", "nick", F, 4, 4, 1), buzzed("gramps", "gran", F, 6, 5, -1), palmIn(F), tonyGold(F), kid(F), gran2(F)],
  field: (F) => [capt(F), thor(F), ddField(F), optout(F)],
  roof: (F) => [tipping(F), falls(F), bored(F), duel(F), sees(F), watch(F)],
  works: (F) => [pepper(F), nice(F), chrome(F), { id: "usb", el: <Usb F={F} /> }],
  night: (F) => [twoFriends(F), lampTony(F), thumbNight(F)],
};
