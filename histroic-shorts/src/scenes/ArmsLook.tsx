import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Fing, Pose } from "../characters/Figure";
import { Hero, HeroProps, HeroWho } from "../characters/Hero";
import { Casts, CineStage } from "../comic3d/CineStage";

// Look test for the six-arms cast: hands (relaxed, pointing, fists, open, gripping) and faces (talking, shouting,
// grinning, gasping, gritting). Frame n shows acting state n for all four; `zoom` frames the heads and hands.
const OPEN: Fing = { c: 0, s: 1, t: 0.9 };
const FIST: Fing = { c: 1, s: 0, t: 0 };
const POINT: Fing = { c: 1, s: 0, p: 1, t: 0.2 };
const GRIP: Fing = { c: 0.8, s: 0, t: 0.1 };
const SIX = (r1: [number, number], l1: [number, number], r2: [number, number], l2: [number, number], f?: Fing): Pose["extra"] => [
  { t: 0.66, w: 0.66, armR: r1, armL: l1, fingR: f, fingL: f },
  { t: 0.44, w: 0.6, armR: r2, armL: l2, fingR: f, fingL: f },
];
type St = Partial<HeroProps>;
const STATES: Record<HeroWho, St[]> = {} as Record<HeroWho, St[]>;
STATES.spidey = [
  { mood: "neutral", pose: { view: 0, armR: [14, 20], armL: [-14, -20], extra: SIX([38, -10], [-44, 14], [22, 48], [-18, -40]) } },
  { mood: "smirk", talk: 0.6, pose: { view: 0, armR: [70, 150], armL: [-20, -30], fingR: POINT, extra: SIX([60, 100], [-50, -80], [30, 50], [-30, -50]) } },
  { mood: "angry", expr: "shout", pose: { view: 0, armR: [60, 150], armL: [-60, -150], fingR: FIST, fingL: FIST, extra: SIX([110, 160], [-100, -150], [80, 130], [-70, -120], FIST) } },
  { mood: "smirk", expr: "laugh", pose: { view: 0, armR: [150, 172], armL: [-150, -172], fingR: OPEN, fingL: OPEN, extra: SIX([120, 150], [-120, -150], [80, 110], [-80, -110], OPEN) } },
  { mood: "wide", pose: { view: 0, armR: [40, 120], armL: [-40, -120], fingR: OPEN, fingL: OPEN, extra: SIX([110, 150], [-110, -150], [62, 82], [-62, -82], OPEN) } },
  { mood: "sad", pose: { view: 0, armR: [30, 100], armL: [-14, -20], fingR: GRIP, extra: SIX([30, 12], [-34, -16], [20, 8], [-22, -10]) } },
];
STATES.connors = [
  { mood: "neutral", pose: { view: 0, armL: [-12, -18] } },
  { mood: "smirk", talk: 0.7, pose: { view: 0, armL: [-60, -140], fingL: OPEN } },
  { mood: "angry", expr: "shout", pose: { view: 0, armL: [-90, -160], fingL: FIST } },
  { mood: "smirk", expr: "grin", pose: { view: 0, armL: [-50, -150], fingL: POINT } },
  { mood: "wide", pose: { view: 0, armL: [-60, -150], fingL: OPEN } },
  { mood: "sad", expr: "pain", pose: { view: 0, armL: [-140, -175], fingL: GRIP } },
];
STATES.lizard = [
  { mood: "neutral", pose: { view: 0, lean: 8, head: 10, armR: [40, 70], armL: [-40, -70], legR: [16, 10], legL: [-16, -10] } },
  { mood: "smirk", talk: 0.7, pose: { view: 0, lean: 6, armR: [70, 130], armL: [-40, -70], fingR: OPEN, legR: [16, 10], legL: [-16, -10] } },
  { mood: "angry", expr: "shout", pose: { view: 0, lean: 4, head: -6, armR: [100, 150], armL: [-100, -150], fingR: OPEN, fingL: OPEN, legR: [18, 10], legL: [-18, -10] } },
  { mood: "smirk", expr: "laugh", pose: { view: 0, lean: 6, armR: [40, 120], armL: [-40, -120], fingR: FIST, fingL: FIST, legR: [16, 10], legL: [-16, -10] } },
  { mood: "wide", pose: { view: 0, lean: 2, armR: [60, 140], armL: [-60, -140], fingR: OPEN, fingL: OPEN, legR: [16, 10], legL: [-16, -10] } },
  { mood: "angry", expr: "grit", pose: { view: 0, lean: 10, armR: [50, 110], armL: [-50, -110], fingR: { c: 0.6, s: 0.8 }, fingL: { c: 0.6, s: 0.8 }, legR: [20, 8], legL: [-20, -8] } },
];
STATES.morbius = [
  { mood: "neutral", pose: { view: 0, armR: [10, 14], armL: [-10, -14] } },
  { mood: "smirk", talk: 0.6, pose: { view: 0, armR: [55, 125], armL: [-45, -110], fingR: { c: 0.55, s: 0.9 }, fingL: { c: 0.55, s: 0.9 } } },
  { mood: "angry", expr: "shout", pose: { view: 0, armR: [80, 140], armL: [-80, -140], fingR: { c: 0.5, s: 1 }, fingL: { c: 0.5, s: 1 } } },
  { mood: "smirk", expr: "grin", pose: { view: 0, armR: [30, 60], armL: [-90, -150], fingL: POINT } },
  { mood: "wide", pose: { view: 0, armR: [40, 120], armL: [-40, -120], fingR: OPEN, fingL: OPEN } },
  { mood: "angry", expr: "grit", pose: { view: 0, armR: [20, 40], armL: [-20, -40], fingR: FIST, fingL: FIST } },
];
const CAST: [HeroWho, number][] = [["spidey", -2.7], ["connors", -0.9], ["lizard", 0.9], ["morbius", 2.7]];

export const ArmsLook: React.FC<{ zoom?: boolean }> = ({ zoom }) => {
  const F = useCurrentFrame();
  const k = F % 6;
  return (
    <AbsoluteFill style={{ background: "#2A3040" }}>
      <CineStage sky="#2A3040" look="lit" camera={zoom ? { position: [0, 2.3, 5.2], lookAt: [0, 2.05, 0], fov: 40 } : { position: [0, 1.6, 9], lookAt: [0, 1.5, 0], fov: 40 }}>
        {CAST.map(([who, x]) => (
          <Casts key={who}>
            <group position={[x, 0, 0]} scale={[1, 1, 0.25]}>
              <Hero who={who} frame={30} fps={30} shadow={false} name={who} {...STATES[who][k]} />
            </group>
          </Casts>
        ))}
      </CineStage>
    </AbsoluteFill>
  );
};
