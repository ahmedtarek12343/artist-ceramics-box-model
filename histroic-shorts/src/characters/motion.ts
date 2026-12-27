import { B, Pose } from "./Figure";
import { HeroWho, heroJoints } from "./Hero";

/**
 * How a hero card MOVES (the owner, December 25, 2026: "natural and smooth so no twisting no overlapping no snapping").
 * The cards looked broken for three reasons, and each has its answer here:
 *
 *  1. Poses were blended by joint ANGLES, so between two poses a hand cut straight through the body and an elbow
 *     flipped sides. Now a pose says where the HAND is (`armAt`), and between two places the hand swings round its own
 *     shoulder, the outside way (`swing`).
 *  2. An arm's two parts never changed length, so a hand near its own body threw the elbow far out sideways ("this 90
 *     deg arm twist"). Now the arm is drawn shorter, as if the elbow pointed a little at the viewer (`armRK`, `armLK`).
 *  3. A walk slid. Now a foot on the ground goes back exactly as far as the card goes forward (`walk`), the card is
 *     turned the way it walks, and the phase comes from the distance walked, never from the clock.
 *
 * Everything is in the card's own space (x toward +x before `facing` mirrors it, y up, feet at 0).
 */
export type Pt = [number, number];
type PP = Partial<Pose>;
type Arm = "armR" | "armL";

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** A direction as the rig's angle: degrees from straight down, positive toward +x. */
const ang = (x: number, y: number) => (Math.atan2(x, -y) * 180) / Math.PI;

/**
 * The pose values that put an arm's WRIST on `to`. The elbow goes down and out (down and back in side view); both ways
 * it could bend are weighed, so it never snaps from one to the other; and it stands out by `out` of the arm's length at
 * most: what is left over is taken up by drawing the arm shorter. `elbow` (-1 .. 1) says which way along x it would rather go.
 */
export const armAt = (who: HeroWho, pose: PP, k: Arm, to: Pt, out = 0.2, elbow?: number): PP => {
  const J = heroJoints(who, { ...pose, [k]: undefined, [`${k}K`]: undefined })[k]; // the arm at its full length
  const a = Math.hypot(J.el[0] - J.sh[0], J.el[1] - J.sh[1]);
  const b = Math.hypot(J.ha[0] - J.el[0], J.ha[1] - J.el[1]);
  const L = a + b;
  const vx = to[0] - J.sh[0];
  const vy = to[1] - J.sh[1];
  const d0 = Math.hypot(vx, vy) || 1e-6;
  const ux = vx / d0;
  const uy = vy / d0;
  const d = clamp(d0, L * 0.3, L * 0.995);
  const m = (a * a - b * b + d * d) / (2 * d);
  const full = Math.sqrt(Math.max(0, a * a - m * m)); // how far the elbow would stand out with nothing shortened
  const h = full <= out * L ? full : out * L + (full - out * L) * 0.2;
  const side = (pose.view ?? 0) > 0.5;
  const px = elbow ?? (side ? -0.8 : k === "armR" ? 0.7 : -0.7); // which way the elbow would rather go, along x
  const w = 1 / (1 + Math.exp((-(-uy * px - ux) * full) / (L * 0.04))); // (-uy, ux) is the way one of the two elbows goes
  const ex = ux * d * (a / L) - uy * h * (2 * w - 1);
  const ey = uy * d * (a / L) + ux * h * (2 * w - 1);
  const hx = ux * d - ex;
  const hy = uy * d - ey;
  return { [k]: [ang(ex, ey), ang(hx, hy)], [`${k}K`]: [Math.hypot(ex, ey) / a, Math.hypot(hx, hy) / b] } as PP;
};

/** Where an arm's shoulder is in a pose (hands are keyed from it). */
export const shoulder = (who: HeroWho, pose: PP, k: Arm): Pt => heroJoints(who, pose)[k].sh;

/**
 * A hand between two places, both measured from its own shoulder: it swings ROUND the shoulder, as an arm does. `sd` is 1
 * for the arm on the +x side (armR seen from the front, either arm in side view), -1 for the other. It goes the outside
 * way unless the way across the body is much the shorter, so a hand never cuts through its own head or chest.
 */
export const swing = (sd: 1 | -1, a: Pt, b: Pt, t: number): Pt => {
  const A = Math.atan2(a[1], a[0] * sd);
  let dA = Math.atan2(b[1], b[0] * sd) - A; // 0 is straight out from the body, pi is across it: this way never crosses pi
  const across = dA > 0 ? dA - 2 * Math.PI : dA + 2 * Math.PI;
  if (Math.abs(across) * 1.6 < Math.abs(dA)) dA = across;
  // on a long way round, the hand comes in toward the shoulder in the middle: the elbow bends, the arm is never swung stiff
  const r = lerp(Math.hypot(a[0], a[1]), Math.hypot(b[0], b[1]), t) * (1 - 0.42 * Math.sin(Math.PI * t) * Math.min(1, Math.abs(dA) / 1.6));
  return [Math.cos(A + dA * t) * r * sd, Math.sin(A + dA * t) * r];
};

/** Both feet on the ground, `R` and `L` along x from their own hips, and the hips `drop` lower than standing (in heights): both knees go toward +x. */
export const squat = (drop: number, R = 0.1, L = -0.1): PP => {
  const leg = (ax: number): [number, number] => {
    const ay = drop - (B.thigh + B.shin) * 0.985;
    const d0 = Math.hypot(ax, ay);
    const d = clamp(d0, 0.3, (B.thigh + B.shin) * 0.999);
    const h = Math.sqrt(Math.max(0, B.thigh * B.thigh - (d * d) / 4));
    const ex = ((ax / d0) * d) / 2 - (ay / d0) * h;
    const ey = ((ay / d0) * d) / 2 + (ax / d0) * h;
    return [ang(ex, ey), ang((ax / d0) * d - ex, (ay / d0) * d - ey)];
  };
  return { legR: leg(R), legL: leg(L) };
};

const STAND = 0.09; // standing: the leading foot this far ahead of its hip, the other as far behind
/** A walk's stride (one cycle, two steps) in the rig's own units: multiply by the hero's height for the take's. */
export const STRIDE = 1.5;
/** The phase a walk must END on (and start from), so the feet are where a standing card has them. */
export const WALK_END = 0.3 - STAND / STRIDE;

/**
 * A walk toward +x (`facing` mirrors it): the whole pose at phase p. The card stays in FRONT view, turned `turn` degrees
 * the way it goes (its costume is only drawn from the front; the turn puts the body sideways and points the feet), and a
 * foot on the ground goes back exactly as far as the card goes forward. `w` is 1 walking and 0 standing, for the first and
 * last steps. Give the card's x as start + distance, and p = WALK_END - (distance left) / (STRIDE * height) coming to a
 * stop, or WALK_END + (distance gone) / (STRIDE * height) setting off.
 */
export const walk = (who: HeroWho, p: number, w = 1, turn = 30): PP => {
  const foot = (off: number, st: number): Pt => {
    const c = (((p + off) % 1) + 1) % 1;
    if (c < 0.6) return [lerp(st, STRIDE * 0.3 * (1 - 2 * (c / 0.6)), w), 0]; // on the ground
    const s = (c - 0.6) / 0.4; // in the air
    return [lerp(st, STRIDE * 0.3 * (-1 + 2 * s * s * (3 - 2 * s)), w), 0.16 * Math.sin(Math.PI * s) * w];
  };
  const drop = (B.thigh + B.shin) * 0.992 - (0.03 + 0.075 * (0.5 + 0.5 * Math.cos(4 * Math.PI * p))) * w; // hips over the ankles
  const leg = ([ax, y]: Pt): [number, number] => {
    const ay = y - drop;
    const d0 = Math.hypot(ax, ay);
    const d = clamp(d0, 0.3, (B.thigh + B.shin) * 0.999);
    const ux = ax / d0;
    const uy = ay / d0;
    const h = Math.sqrt(Math.max(0, B.thigh * B.thigh - (d * d) / 4));
    const ex = (ux * d) / 2 - uy * h; // the knee goes forward
    const ey = (uy * d) / 2 + ux * h;
    return [ang(ex, ey), ang(ux * d - ex, uy * d - ey)];
  };
  // (turned toward +x, the arm on the +x side is the far one: it passes BEHIND the body and the near one in front, so the two hands
  // never meet over the hips)
  const base: PP = { view: 0, turn, lean: 4 * w, head: -2 * w, legR: leg(foot(0, STAND)), legL: leg(foot(0.5, -STAND)), armRFront: false, armLFront: true };
  const h = heroJoints(who, {}).h;
  const at = (k: Arm, sgn: number) => {
    const a = (sgn * 22 * Math.cos(2 * Math.PI * (p - 0.04)) * w * Math.PI) / 180; // an arm is back when its own leg is forward
    const sh = shoulder(who, base, k);
    const rest = k === "armR" ? 0.1 : -0.1;
    return armAt(who, base, k, [sh[0] + (Math.sin(a) * 0.72 + rest) * h, sh[1] + (-Math.cos(a) * 0.78 + Math.max(0, Math.sin(a)) * 0.1) * h], 0.2, -0.8);
  };
  return { ...base, ...at("armR", -1), ...at("armL", 1) };
};
