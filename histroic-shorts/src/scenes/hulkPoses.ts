import { Pose } from "../characters/Figure";

// Key poses for "The Hulk vs the Sentry", in profile and facing +x (mirror with `facing={-1}`).
// Angles are from straight down, positive = forward.

const side = (p: Partial<Pose>): Pose => ({ view: 1, ...p, footR: p.footR ?? 0, footL: p.footL ?? 0 });

export const HULK = {
  /** The punch thrown up and forward, the whole body behind it. */
  upper: side({ lean: 10, head: -18, armR: [138, 146], armL: [-50, -100], legR: [42, -6], legL: [-30, -58], footL: 30 }),
  /** Fist on fist, pushing up into it. */
  press: side({ lean: 13, head: -22, armR: [134, 150], armL: [-58, -106], legR: [48, -8], legL: [-36, -64], footL: 34 }),
  /** Driven back on his heels. */
  recoil: side({ lean: -10, head: 8, armR: [44, 104], armL: [-10, 60], legR: [34, 6], legL: [-16, -44], footL: 20 }),
  /** The fist cocked right back for the next one. */
  wind: side({ lean: -4, head: -12, armR: [-84, 58], armL: [60, 118], legR: [30, -14], legL: [-28, -40], footL: 24 }),
  /** Still up, only just: bent over, arms hanging. */
  stagger: side({ lean: 20, head: 18, armR: [16, 26], armL: [-4, 12], legR: [18, -8], legL: [-14, -30], footL: 16 }),
  /** Down on one knee, a fist on the ground. */
  kneel: side({ lean: 28, head: 26, armR: [14, 4], armL: [34, 22], legR: [86, -4], legL: [-2, -92], footL: 62 }),
  /** Laid out flat (the group is turned a quarter turn): arms thrown ahead. */
  prone: side({ lean: 0, head: -14, armR: [156, 172], armL: [128, 160], legR: [5, 0], legL: [-5, -8], footR: 70, footL: 70 }),
};

/** Poses either fighter can use (profile, facing +x). */
export const BRAWL = {
  /** Walking into a gale: bent double, a forearm over the face. Two steps of it. */
  braceA: side({ lean: 36, head: 12, armR: [112, 196], armL: [-34, -12], legR: [52, 10], legL: [-36, -56], footL: 34 }),
  braceB: side({ lean: 32, head: 10, armR: [108, 192], armL: [-20, 4], legR: [-22, -48], legL: [50, 8], footR: 34 }),
  /** The haymaker, landed: the arm straight through the target. */
  cross: side({ lean: 24, head: -6, armR: [97, 95], armL: [-62, -112], legR: [46, 4], legL: [-38, -60], footL: 34 }),
  /** Head back, chest out, both arms wide: a roar. */
  roar: side({ lean: -12, head: -26, armR: [58, 128], armL: [-70, 30], legR: [26, 0], legL: [-24, -30], footL: 14 }),
  /** Hovering, both palms out, pouring power forward. */
  blast: side({ lean: -3, head: 2, armR: [93, 90], armL: [84, 80], legR: [8, -6], legL: [-6, -26], footR: 40, footL: 54 }),
  /** Fists up, barely: a tired guard. */
  guard: side({ lean: 10, head: 10, armR: [30, 112], armL: [10, 100], legR: [14, -4], legL: [-12, -26], footL: 10 }),
  /** A straight punch at head height. */
  jab: side({ lean: 15, head: -4, armR: [93, 91], armL: [-30, -100], legR: [26, 0], legL: [-22, -42], footL: 22 }),
  /** The same thrown upward at a taller man. */
  jabUp: side({ lean: 12, head: -14, armR: [116, 116], armL: [-30, -100], legR: [26, 0], legL: [-22, -42], footL: 22 }),
  /** Caught on the jaw: head and chest thrown back. */
  rocked: side({ lean: -15, head: -26, armR: [20, 62], armL: [-32, 8], legR: [22, 8], legL: [-8, -30] }),
  /** A punch with nothing left in it. */
  weak: side({ lean: 21, head: 15, armR: [72, 62], armL: [-10, 0], legR: [20, -4], legL: [-16, -32], footL: 14 }),
  /** Both knees down, hanging forward. */
  knees: side({ lean: 30, head: 30, armR: [10, 4], armL: [22, 12], legR: [42, -92], legL: [32, -96], footR: 64, footL: 64 }),
  /** The same, folded right over. */
  slump: side({ lean: 52, head: 40, armR: [4, 0], armL: [14, 8], legR: [48, -94], legL: [38, -98], footR: 64, footL: 64 }),
};

/** The Hulk seen from the front. Angles from straight down, positive toward +x (his right arm is on +x). */
export const HF = {
  proud: { view: 0, armR: [44, -28], armL: [-44, 28], legR: [14, 0], legL: [-14, 0] } as Pose,
  /** Fists up by the head, chest out: a roar. */
  roar: { view: 0, head: -5, armR: [84, 166], armL: [-84, -166], legR: [16, 0], legL: [-16, 0] } as Pose,
  /** Looking up at something coming down on him. */
  lookUp: { view: 0, head: 0, armR: [26, 18], armL: [-26, -18], legR: [15, 0], legL: [-15, 0] } as Pose,
  /** The left arm drawn across the chest, and the backhand it becomes. */
  windL: { view: 0, head: 6, armL: [34, 78], armR: [30, 12], legR: [14, 0], legL: [-14, 0], armLFront: true } as Pose,
  backL: { view: 0, head: -6, armL: [-116, -108], armR: [40, 20], legR: [16, 0], legL: [-18, 0] } as Pose,
  /** The right fist high over the head, and brought down beside him. */
  windR: { view: 0, head: -6, armR: [166, 176], armL: [-34, -20], legR: [14, 0], legL: [-14, 0] } as Pose,
  slamR: { view: 0, head: 8, armR: [50, 38], armL: [-56, -30], legR: [18, 0], legL: [-16, 0] } as Pose,
  /** The right fist low, and thrown straight up. */
  windUp: { view: 0, head: 4, armR: [22, 74], armL: [-40, -20], legR: [16, 0], legL: [-14, 0] } as Pose,
  upR: { view: 0, head: -8, armR: [152, 166], armL: [-62, -40], legR: [14, 0], legL: [-16, 0] } as Pose,
};

