import { Pose } from "../characters/Figure";

// Key poses for "Superman vs the Sentry", in profile and facing +x (mirror with `facing={-1}`).
// Angles are from straight down, positive = forward. A flying figure is the same pose with its group turned.

/** A profile pose. */
const side = (p: Partial<Pose>): Pose => ({ view: 1, ...p, footR: p.footR ?? p.legR?.[1] ?? 0, footL: p.footL ?? p.legL?.[1] ?? 0 });

export const FLY = {
  /** Flying fist first: the lead arm straight ahead of the head, legs trailing, toes pointed. */
  punch: side({ lean: 0, head: -42, armR: [171, 177], armL: [-26, -38], legR: [8, -6], legL: [-10, -26], footR: 62, footL: 70 }),
  /** The same, the arm drawn back for the blow. */
  wind: side({ lean: -4, head: -36, armR: [60, 150], armL: [150, 168], legR: [26, -30], legL: [-6, -44], footR: 50, footL: 66 }),
  /** Fist on fist, pushing: elbow a little bent, body bunched behind it. */
  press: side({ lean: 3, head: -40, armR: [169, 178], armL: [-40, -70], legR: [30, -38], legL: [-4, -52], footR: 50, footL: 66 }),
  /** Thrown back by the blast: arms and legs forward of the body. */
  recoil: side({ lean: -14, head: 14, armR: [70, 110], armL: [96, 132], legR: [52, 20], legL: [70, 40], footR: 20, footL: 20 }),
  /** Hovering upright, fists low, ready. */
  hover: side({ lean: 4, head: -4, armR: [24, 70], armL: [-16, 30], legR: [10, -8], legL: [-8, -30], footR: 46, footL: 58 }),
};

/** Front view. */
export const FRONT = {
  hover: { view: 0, armR: [16, 8], armL: [-16, -8], legR: [5, 2], legL: [-7, -6] } as Pose,
  /** Fists on hips. */
  proud: { view: 0, armR: [42, -34], armL: [-42, 34], legR: [9, 2], legL: [-9, -2] } as Pose,
  /** Arms thrown wide, chest out. */
  wide: { view: 0, lean: 0, head: -6, armR: [96, 112], armL: [-96, -112], legR: [8, 2], legL: [-10, -8] } as Pose,
  /** Both arms straight up, holding something huge. */
  lift: { view: 0, armR: [164, 174], armL: [-164, -174], legR: [12, 4], legL: [-12, -4] } as Pose,
  /** The same with the elbows bent: the bottom of the press. */
  liftLow: { view: 0, armR: [128, 190], armL: [-128, -190], legR: [16, 2], legL: [-16, -2] } as Pose,
  /** Arms a little out from the sides, palms open: power gathering. */
  rise: { view: 0, head: -4, armR: [38, 30], armL: [-38, -30], legR: [6, 2], legL: [-8, -6] } as Pose,
  /** Both arms up and bent, fists by the head: a flex. */
  flex: { view: 0, head: -5, armR: [82, 168], armL: [-82, -168], legR: [9, 2], legL: [-10, -6] } as Pose,
  /** Holding a body across overhead, one hand at each end. */
  grip: { view: 0, head: -8, armR: [138, 164], armL: [-138, -164], legR: [8, 2], legL: [-9, -6] } as Pose,
  /** The same, hands pulled in before the tear. */
  gripIn: { view: 0, head: -10, armR: [150, 176], armL: [-150, -176], legR: [10, 0], legL: [-11, -8] } as Pose,
  /** Arms ripped wide apart. */
  tear: { view: 0, head: -4, armR: [108, 118], armL: [-108, -118], legR: [10, 2], legL: [-12, -6] } as Pose,
  /** Curled in on himself. */
  cower: { view: 0, lean: 0, head: 14, armR: [40, 150], armL: [-40, -150], legR: [10, -4], legL: [-10, 4] } as Pose,
};
