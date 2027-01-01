import { Pose } from "./Figure";
import { HeroWho, heroJoints } from "./Hero";

/**
 * How a body is THROWN (the owner, January 1, 2027: "the animation of characters when they are hit or they fall on the ground or something, it doesn't look good").
 * A hit man was one stiff drawing that was slid and turned, or limbs that went from pose to pose all on the same frame. Here each of the eight parts of his limbs hangs on a spring from where the
 * pose wants it, and the body they hang on drags them: thrown to the right they trail to the left, when he strikes something they swing on, and a shin follows its thigh a few frames later.
 * The path of his hips and how he is turned are given; the same frame always gives the same pose (it is counted from `from` on, a quarter of a frame at a time).
 */
type PP = Partial<Pose>;
type V2 = [number, number];
const PARTS = [["legR", 0], ["legR", 1], ["legL", 0], ["legL", 1], ["armR", 0], ["armR", 1], ["armL", 0], ["armL", 1]] as const;
const STIFF = [0.17, 0.10, 0.15, 0.085, 0.13, 0.09, 0.115, 0.08]; // (no two the same: two legs that swing together are one leg)
const DT = 0.25, DEG = Math.PI / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** What a joint lets a limb do: a knee never bends the other way, a thigh never goes through the belly. */
const limits = (a: number[]) => {
  for (const i of [0, 2]) { a[i] = clamp(a[i], -42, 122); a[i + 1] = clamp(a[i + 1], a[i] - 135, a[i] - 2); }
  a[4] = clamp(a[4], -75, 200); a[6] = clamp(a[6], -200, 75);
  for (const i of [4, 6]) a[i + 1] = clamp(a[i + 1], a[i] - 120, a[i] + 120);
};
export type Flop = {
  id: string; who: HeroWho; from: number;
  /** what he is trying to do on a frame (its arms already solved, as `poseKey` leaves them) */
  pose: (f: number) => PP;
  /** where his hips are, in metres (right, up), and how he is turned (degrees against the clock, before the mirror) */
  path: (f: number) => V2; rot: (f: number) => number; face: 1 | -1;
  /** 1: a rag; 0: he holds every limb himself. */
  loose?: (f: number) => number;
};
const memo = new Map<string, { a: number[]; v: number[] }[]>();
export const flop = (o: Flop, F: number): PP => {
  const base = o.pose(F);
  if (F <= o.from) return base;
  const wish = (f: number) => { const p = o.pose(f); return PARTS.map(([k, i]) => (p[k] ?? [0, 0])[i]); };
  const S = memo.get(o.id) ?? [{ a: wish(o.from), v: PARTS.map(() => 0) }];
  memo.set(o.id, S);
  const need = Math.ceil((F - o.from) / DT) + 1;
  while (S.length <= need) {
    const s = S[S.length - 1], f = o.from + (S.length - 1) * DT, w = clamp(o.loose?.(f) ?? 1, 0, 1);
    const [p0, p1, p2] = [o.path(f - 1), o.path(f), o.path(f + 1)];
    const vel: V2 = [(p2[0] - p0[0]) / 2, (p2[1] - p0[1]) / 2], acc: V2 = [p2[0] - 2 * p1[0] + p0[0], p2[1] - 2 * p1[1] + p0[1]];
    const r = -o.rot(f) * DEG, own = ([x, y]: V2): V2 => [o.face * (x * Math.cos(r) - y * Math.sin(r)), x * Math.sin(r) + y * Math.cos(r)]; // the picture's directions in the card's own
    // (what the air does, what the body's own jerk does, and what the ground wants: 0.011 m a frame each frame)
    const pull = own([-vel[0] * 0.16 - clamp(acc[0], -0.2, 0.2) * 1.5, -vel[1] * 0.16 - clamp(acc[1], -0.2, 0.2) * 1.5 - 0.010]);
    const want = wish(f), a = [...s.a], v = [...s.v];
    PARTS.forEach((_, i) => {
      const t = want[i] + 360 * Math.round((a[i] - want[i]) / 360), low = i % 2 === 1;
      const k = STIFF[i] * (1 + 4 * (1 - w)), c = 2 * Math.sqrt(k) * (0.42 + 0.58 * (1 - w));
      const push = (pull[0] * Math.cos(a[i] * DEG) + pull[1] * Math.sin(a[i] * DEG)) * (low ? 190 : 130) * w;
      v[i] += (k * (t - a[i]) - c * v[i] + push) * DT;
      a[i] += v[i] * DT;
    });
    const b = [...a];
    limits(a);
    a.forEach((x, i) => { if (x !== b[i]) v[i] *= 0.3; });
    S.push({ a, v });
  }
  const q = (F - o.from) / DT, i = Math.floor(q), t = q - i;
  const at = PARTS.map((_, j) => S[i].a[j] + (S[i + 1].a[j] - S[i].a[j]) * t);
  return { ...base, legR: [at[0], at[1]], legL: [at[2], at[3]], armR: [at[4], at[5]], armL: [at[6], at[7]] };
};
/** The lowest place of a body (card units, before anything moves it): what the floor is put under. `r`: how thick he is there. */
export const lowest = (who: HeroWho, p: PP, rot: number, face: 1 | -1): number => {
  const J = heroJoints(who, p), h = J.h, a = rot * DEG;
  const P: [V2, number][] = [[J.head(0, 0.28), 0.25], [J.chest, 0.16], [J.hip, 0.13], [J.legR.knee, 0.07], [J.legL.knee, 0.07], [J.legR.ankle, 0.06], [J.legL.ankle, 0.06], [J.legR.toe, 0.03], [J.legL.toe, 0.03], [J.armR.el, 0.05], [J.armL.el, 0.05], [J.armR.tip, 0.02], [J.armL.tip, 0.02]];
  return Math.min(...P.map(([[x, y], r]) => face * x * Math.sin(a) + y * Math.cos(a) - r * h));
};
