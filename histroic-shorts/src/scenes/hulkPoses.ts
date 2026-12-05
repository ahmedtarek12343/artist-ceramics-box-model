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
