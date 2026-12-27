import React from "react";
import { useCurrentFrame } from "remotion";
import { Fing, Pose } from "../characters/Figure";
import { Hero, heroHeight, heroJoints, HeroWho } from "../characters/Hero";
import { CineStage } from "../comic3d/CineStage";

// The Sentry's character sheet in the richer look (December 24, 2026). Not part of any video: every frame of this
// composition is one drawing of the sheet (a body, a head, a hand, a foot), rendered as an image sequence and laid
// out with labels by scripts/sheet.py. The list is exported so the script reads the same names.
type Shot = { id: string; kind: "body" | "head" | "hand" | "feet"; pose?: Partial<Pose>; mood?: string; expr?: string; wind?: number; gaze?: [number, number]; facing?: 1 | -1; /** false = without the cape, so the legs read */ cape?: boolean; /** the card to draw: "sentry" is the one from the Sentry Short, for comparison */ who?: "sentry" | "sentry2" };
const Q = 38; // three-quarter: the body turned this many degrees
const hand = (id: string, f: Fing, arm: [number, number] = [38, 128]): Shot => ({ id, kind: "hand", pose: { armR: arm, fingR: f, armRFront: false } });
export const SHOTS: Shot[] = [
  { id: "body-old", kind: "body", who: "sentry" },
  { id: "body-front", kind: "body" },
  { id: "body-quarter", kind: "body", pose: { turn: Q } },
  { id: "body-action", kind: "body", pose: { turn: Q, lean: 4, armR: [62, 150], fingR: { c: 1, t: 0 }, armL: [-24, -52], fingL: { c: 1, t: 0 }, legR: [20, 4], legL: [-14, -4] }, mood: "angry", expr: "grit", wind: 0.8 },
  // the six that were asked for
  { id: "neutral", kind: "head" },
  { id: "happy", kind: "head", expr: "happy" },
  { id: "angry", kind: "head", mood: "angry" },
  { id: "scared", kind: "head", expr: "scared" },
  { id: "sad", kind: "head", mood: "sad" },
  { id: "suspicious", kind: "head", expr: "suspicious" },
  // more
  { id: "smirk", kind: "head", mood: "smirk" },
  { id: "shocked", kind: "head", mood: "wide" },
  { id: "shout", kind: "head", expr: "shout" },
  { id: "laugh", kind: "head", expr: "laugh" },
  { id: "disgust", kind: "head", expr: "disgust" },
  { id: "ooh", kind: "head", expr: "ooh" },
  { id: "grit", kind: "head", expr: "grit" },
  { id: "pain", kind: "head", expr: "pain" },
  { id: "grin", kind: "head", expr: "grin" },
  // the same head turned
  { id: "q-neutral", kind: "head", pose: { turn: Q } },
  { id: "q-happy", kind: "head", pose: { turn: Q }, expr: "happy" },
  { id: "q-angry", kind: "head", pose: { turn: Q }, mood: "angry" },
  { id: "q-scared", kind: "head", pose: { turn: Q }, expr: "scared" },
  { id: "q-sad", kind: "head", pose: { turn: Q }, mood: "sad" },
  { id: "q-suspicious", kind: "head", pose: { turn: Q }, expr: "suspicious" },
  // the hair in the wind
  { id: "wind-0", kind: "head", pose: { turn: Q }, wind: 0 },
  { id: "wind-1", kind: "head", pose: { turn: Q }, wind: 0.5 },
  { id: "wind-2", kind: "head", pose: { turn: Q }, wind: 1, mood: "angry" },
  // hands
  hand("hand-open", { c: 0, s: 1, t: 1 }),
  hand("hand-relaxed", { c: 0.35, s: 0.12, t: 0.35 }),
  hand("hand-point", { c: 1, p: 1, s: 0, t: 0.2 }),
  hand("hand-grip", { c: 0.62, s: 0.2, t: 0.7 }),
  hand("hand-fist", { c: 1, s: 0, t: 0 }),
  // feet
  { id: "feet-front", kind: "feet", cape: false, pose: { toeR: 0, toeL: 0 } },
  { id: "feet-out", kind: "feet", cape: false },
  { id: "feet-quarter", kind: "feet", cape: false, pose: { turn: Q } },
  { id: "feet-step", kind: "feet", cape: false, pose: { legR: [14, 4], legL: [-8, -12], toeR: 1, toeL: -0.25 } },
  // the pose for the look still on a Blender set (the first one; takes for a set are now drawn in CardTake.tsx): standing his ground, the wind in his cape
  { id: "set-pose", kind: "body", pose: { turn: 30, lean: 2, armR: [30, 62], fingR: { c: 1, t: 0 }, armL: [-20, -30], fingL: { c: 0.5, s: 0.2, t: 0.5 }, legR: [14, 2], legL: [-12, -2] }, mood: "angry", wind: 0.45 },
];

/** The card a redrawn hero had before: his "before" drawing on the sheet. Anybody else stands beside our classic Spider-Man. */
const BEFORE: Partial<Record<HeroWho, HeroWho>> = { cap2: "steve", thor2: "thor", super2: "superman", hulk2: "hulk" };
/** `pass`: "color" = the card alone on black with no lens effects, "matte" = its mask in white; the two make a cut-out for a Blender set. */
export const SentrySheet: React.FC<{ pass?: "color" | "matte"; /** another character on the same sheet; his "before" drawing is then our classic Spider-Man, to tell him apart from */ who?: HeroWho }> = ({ pass, who: w }) => {
  const s = SHOTS[Math.min(SHOTS.length - 1, useCurrentFrame())];
  const who: HeroWho = w ? (s.who ? (BEFORE[w] ?? "spidey") : w) : ((s.who ?? "sentry2") as HeroWho);
  const J = heroJoints(who, s.pose ?? {});
  // what the camera looks at and how much of him it takes in (world units up the frame)
  const eye = J.head(0, 0.26);
  const [at, span]: [[number, number], number] =
    s.kind === "body" ? [[0, 1.62], 3.7] : s.kind === "head" ? [[eye[0], eye[1] - 0.06], 0.98] : s.kind === "hand" ? [[(J.armR.ha[0] + J.armR.tip[0]) / 2, (J.armR.ha[1] + J.armR.tip[1]) / 2 + 0.02], 0.5] : [[0, 0.4], 1.25];
  // a giant (the Hulk) is taken in from further back, so his head stays in the picture
  const big = s.kind === "body" ? Math.max(1, heroHeight(who) / 1.09) : 1;
  const fov = 12;
  const dist = (span * big) / 2 / Math.tan((fov * Math.PI) / 360);
  return (
    <CineStage camera={{ position: [at[0], at[1] * big, dist], lookAt: [at[0], at[1] * big, 0], fov }} {...(pass ? { sky: "#000000", exposure: 1, bloom: 0, vignette: 0, grain: 0, matte: pass === "matte" } : { sky: "#E9EEF6", exposure: 1.05, bloom: 0.15 })}>
      <hemisphereLight args={["#FFFFFF", "#B8B0C0", 1.3]} />
      <directionalLight position={[-4, 8, 9]} intensity={2.2} color="#FFF4E0" />
      <Hero who={who} shadow={false} glow={0} frame={s.wind ? 7 : undefined} fps={30} blink={0} pose={s.pose} mood={s.mood as never} expr={s.expr as never} wind={s.wind ?? 0} facing={s.facing ?? 1} item={s.cape !== false} />
    </CineStage>
  );
};
