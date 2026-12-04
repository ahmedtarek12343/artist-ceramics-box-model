import { mixPose, Pose } from "../characters/Figure";

// Drawn key poses for the fights in "Doom's army", all in profile and facing +x (mirror with `facing={-1}`).
// Angles are from straight down, positive = forward. A fight is played pose to pose: see `keyed`.

/** A profile pose. A foot lies flat on the ground unless its pitch is given. */
const side = (p: Partial<Pose>): Pose => ({ view: 1, ...p, footR: p.footR ?? p.legR?.[1] ?? 0, footL: p.footL ?? p.legL?.[1] ?? 0 });

export const CY = {
  ready: side({ lean: 5, head: -4, armR: [-16, 24], armL: [8, 46], legR: [22, -2], legL: [-18, -20] }),
  /** Rears back before the blast. */
  wind: side({ lean: -10, head: 10, armR: [34, 96], armL: [44, 108], legR: [28, 4], legL: [-14, -34] }),
  /** Leans into the blast, fists thrown back. */
  fire: side({ lean: 16, head: -4, armR: [-50, -14], armL: [-30, 8], legR: [40, 2], legL: [-24, -34] }),
  /** The same, aimed up at something huge: braced, head thrown back. */
  fireUp: side({ lean: -6, head: -34, armR: [-46, -10], armL: [-28, 10], legR: [38, 2], legL: [-26, -36] }),
  /** Knocked off balance. */
  stagger: side({ lean: -16, head: 12, armR: [60, 118], armL: [80, 140], legR: [4, -14], legL: [-30, -14] }),
};

export const SAM = {
  ready: side({ lean: 6, head: 0, armR: [40, 95], armL: [-10, 40], legR: [24, 0], legL: [-20, -22] }),
  /** Ducks back as he sees it coming. */
  flinch: side({ lean: -6, head: 6, armR: [30, 120], armL: [-24, 30], legR: [14, -4], legL: [-24, -16] }),
  /** Braced behind the shield. */
  block: side({ lean: 14, head: 4, armR: [78, 100], armL: [64, 104], legR: [42, 4], legL: [-26, -34] }),
  /** Drives the shield forward. */
  shove: side({ lean: 26, head: -4, armR: [88, 92], armL: [-34, 6], legR: [52, 10], legL: [-36, -44] }),
};

export const YEL = {
  guard: side({ lean: 8, head: 0, armR: [50, 130], armL: [62, 138], legR: [26, 0], legL: [-18, -26] }),
  /** Fist pulled back to the ribs. */
  wind: side({ lean: -5, head: 2, armR: [-28, 96], armL: [70, 130], legR: [18, 2], legL: [-22, -32] }),
  punch: side({ lean: 22, head: -6, armR: [86, 90], armL: [8, 122], legR: [44, 6], legL: [-26, -36] }),
  /** Both forearms up, driven back. */
  block: side({ lean: -12, head: 8, armR: [72, 166], armL: [84, 172], legR: [8, -10], legL: [-30, -30] }),
};

export const MYS = {
  guard: side({ lean: 6, head: 0, armR: [44, 124], armL: [56, 132], legR: [22, 0], legL: [-18, -24] }),
  /** Leans out of the way, forearm up. */
  dodge: side({ lean: -22, head: 10, armR: [72, 152], armL: [20, 100], legR: [14, -6], legL: [-26, -6] }),
  /** Knee up, ready to kick. */
  chamber: side({ lean: -10, head: 6, armR: [30, 110], armL: [-20, 60], legR: [96, -24], legL: [-4, -4], footR: 30 }),
  kick: side({ lean: -30, head: 16, armR: [-44, -12], armL: [40, 110], legR: [112, 104], legL: [-2, -2], footR: 14 }),
};

// Thor's arms are written unwrapped (-290 is the same direction as 70) so the swing turns the right way round.
export const THOR = {
  /** Coiled, the axe dragging behind. */
  crouch: side({ lean: 34, head: -28, armR: [-40, -25], armL: [-25, -5], legR: [62, -38], legL: [30, -72] }),
  /** Pushing off. */
  launch: side({ lean: 24, head: -18, armR: [-100, -110], armL: [-88, -100], legR: [10, 14], legL: [-26, -40], footR: 44, footL: 52 }),
  /** Top of the leap, the axe wound up behind his head. */
  apex: side({ lean: 6, head: -2, armR: [-152, -162], armL: [-142, -154], legR: [74, -40], legL: [-18, -100], footR: -10, footL: 40 }),
  /** The axe is caught: he hangs from the haft, legs trailing. */
  hold: side({ lean: 30, head: -14, armR: [-280, -290], armL: [-271, -283], legR: [-4, -62], legL: [-38, -84], footR: 50, footL: 60 }),
  /** The same pose with wrapped angles, to blend onward from. */
  hold2: side({ lean: 30, head: -14, armR: [80, 70], armL: [89, 77], legR: [-4, -62], legL: [-38, -84], footR: 50, footL: 60 }),
  /** The sudden stop throws his legs forward under him. */
  swing: side({ lean: 20, head: -8, armR: [84, 74], armL: [93, 81], legR: [30, -24], legL: [-2, -48], footR: 30, footL: 40 }),
  /** Empty-handed, dropping. */
  fall: side({ lean: 4, head: -22, armR: [112, 150], armL: [96, 132], legR: [30, -30], legL: [-6, -50], footR: 20, footL: 30 }),
  land: side({ lean: 20, head: -24, armR: [24, 64], armL: [-30, 14], legR: [58, -30], legL: [20, -70] }),
  /** On his feet, hands open. */
  stand: side({ lean: 3, head: -10, armR: [34, 88], armL: [-12, 40], legR: [20, 0], legL: [-16, -20] }),
  /** Hit in the chest: folded round the blast. */
  blasted: side({ lean: -38, head: 30, armR: [70, 95], armL: [84, 110], legR: [60, 40], legL: [78, 60], footR: 0, footL: 0 }),
  /** Hits the ground on his back foot, skidding. */
  skid: side({ lean: -16, head: 18, armR: [40, 80], armL: [-30, 20], legR: [44, 16], legL: [-8, -40] }),
  /** Down on one knee. */
  kneel: side({ lean: 26, head: 24, armR: [50, 62], armL: [6, 14], legR: [84, 6], legL: [-2, -93], footL: 90 }),
};

export type Ease = "io" | "out" | "in" | "back" | "snap";
const EZ: Record<Ease, (x: number) => number> = {
  io: (x) => x * x * (3 - 2 * x),
  out: (x) => 1 - (1 - x) ** 3,
  in: (x) => x * x,
  /** Overshoots, then settles. */
  back: (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2,
  /** Almost all of the move in the first third. */
  snap: (x) => 1 - (1 - x) ** 5,
};
export type PoseKey = [frame: number, pose: Pose, ease?: Ease];
/** Pose-to-pose animation: the pose at frame f. A key's ease shapes the move INTO that key. */
export const keyed = (f: number, keys: PoseKey[]): Pose => {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, p0] = keys[i];
    const [t1, p1, e] = keys[i + 1];
    if (f < t1) return mixPose(p0, p1, EZ[e ?? "io"]((f - t0) / (t1 - t0)));
  }
  return keys[keys.length - 1][1];
};
export type NumKey = [frame: number, value: number, ease?: Ease];
/** The same for one number (a position, a lift). */
export const track = (f: number, keys: NumKey[]): number => {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i];
    const [t1, v1, e] = keys[i + 1];
    if (f < t1) return v0 + (v1 - v0) * EZ[e ?? "io"]((f - t0) / (t1 - t0));
  }
  return keys[keys.length - 1][1];
};
