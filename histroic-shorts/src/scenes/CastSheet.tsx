import React from "react";
import { Hero, HeroWho, Mjolnir } from "../characters/Hero";
import { ComicStage } from "../comic3d/ComicStage";
import { SunRig } from "../comic3d/env/CentralCity";
import { witchPalette } from "./DoomWitches";
import { Doom } from "../characters/Doom";
import { Pose } from "../characters/Figure";
import { CY, MYS, SAM, THOR, YEL } from "./armyPoses";

const ROWS: HeroWho[][] = [["doom", "sentinel", "thor", "steve"], ["sam", "yelena", "bucky", "guardian"], ["cyclops", "gambit", "mystique", "magneto"], ["reed", "sue", "johnny", "thing"]];
const HEADS: HeroWho[][] = [["thor", "steve", "sam"], ["cyclops", "gambit", "magneto"], ["reed", "johnny", "bucky"], ["guardian", "thing", "doom"]];
const PAL = { ...witchPalette, sky: "#DCE2F4", skyGlow: "#FFFFFF", cloud: "#DCE2F4", far: "#DCE2F4" };
/** Every cast member side by side: a look check, not part of any video. `heads` shows the men's heads close up. */
export const CastSheet: React.FC<{ heads?: boolean }> = ({ heads = false }) => (
  <ComicStage palette={PAL} halftone={{ dotSize: 7, angle: 45, strength: 0.2 }} keyLight={[-6, 9, 5]} keyIntensity={0} ambient={0.12} fog={[40, 90]} camera={{ position: [0, 5.3, heads ? 14 : 18.5], lookAt: [0, 5.3, 0], fov: 50 }}>
    <SunRig from={[-6, 8, 6]} color="#FFF4E6" intensity={1.15} sky="#B8C4FF" bounce="#C8D0E8" fill={0.4} rim="#FFFFFF" rimFrom={[6, 5, -8]} rimIntensity={0.6} target={[0, 5, 0]} />
    {heads
      ? HEADS.flatMap((row, r) => row.map((who, i) => <Hero key={who} who={who} frame={40 + i * 7 + r * 13} fps={30} position={[-2.35 + i * 2.35, 9.5 - r * 2.85 - 7.3 * (1 - r * 0.012), r * 0.4]} scale={3 * (1 - r * 0.028)} shadow={false} />))
      : ROWS.flatMap((row, r) => row.map((who, i) => <Hero key={who} who={who} frame={40 + i * 7 + r * 13} fps={30} position={[-3.3 + i * 2.2, 8.4 - r * 2.95, 0]} scale={who === "sentinel" ? 0.95 : 0.93} armR={who === "thor" ? 70 : who === "gambit" ? 60 : who === "doom" ? 50 : 10} armL={who === "sam" ? 40 : 10} glow={who === "johnny" || who === "doom" ? 0.9 : 0.6} shadow={false} />))}
    {heads ? null : <Mjolnir position={[3.9, 8.6, 0.1]} scale={0.9} />}
  </ComicStage>
);

const POSES: [HeroWho, Record<string, Pose>][] = [["cyclops", CY], ["sam", SAM], ["yelena", YEL], ["mystique", MYS], ["thor", THOR]];
/** Every fight pose in profile, plus Doom and two front-view heroes: a look check for the side view, the arm layering and the boots. */
export const PoseSheet: React.FC<{ part?: number }> = ({ part = 0 }) => (
  <ComicStage palette={PAL} halftone={{ dotSize: 7, angle: 45, strength: 0.2 }} keyLight={[-6, 9, 5]} keyIntensity={0} ambient={0.12} fog={[40, 90]} camera={{ position: [0, 5.3, 18.5], lookAt: [0, 5.3, 0], fov: 50 }}>
    <SunRig from={[-6, 8, 6]} color="#FFF4E6" intensity={1.15} sky="#B8C4FF" bounce="#C8D0E8" fill={0.4} rim="#FFFFFF" rimFrom={[6, 5, -8]} rimIntensity={0.6} target={[0, 5, 0]} />
    {part === 0
      ? POSES.slice(0, 4).flatMap(([who, set], r) => Object.entries(set).map(([k, pose], i) => <Hero key={who + k} who={who} frame={40 + i * 7} fps={30} position={[-3.4 + i * 2.25, 10.2 - r * 3.25, 0]} scale={0.95} pose={pose} glow={k === "fire" ? 1 : 0.5} mood={k === "kick" || k === "punch" || k === "fire" ? "angry" : k === "block" || k === "flinch" ? "wide" : "neutral"} wind={i * 0.3} shadow={false} />))
      : [
          ...Object.entries(THOR).map(([k, pose], i) => <Hero key={k} who="thor" frame={40 + i * 7} fps={30} position={[-3.3 + (i % 4) * 2.3, 10.3 - Math.floor(i / 4) * 3.5, 0]} scale={0.86} pose={pose} item={i < 5} mood={i > 3 ? "wide" : "angry"} wind={[0.2, 0.7, 1, 0.9, 0.9, 0.6, 0.3, 0.1, 0, 0][i]} shadow={false} />),
          <Doom key="doom" frame={40} fps={30} position={[-2.6, 0.3, 0]} scale={1.05} armL={150} foreL={10} />,
          <Hero key="cyf" who="cyclops" frame={40} fps={30} position={[-0.4, 0.3, 0]} scale={0.95} shadow={false} />,
          <Hero key="thf" who="thor" frame={40} fps={30} position={[1.5, 0.3, 0]} scale={0.95} shadow={false} />,
          <Hero key="myf" who="mystique" frame={40} fps={30} position={[3.4, 0.3, 0]} scale={0.95} shadow={false} pose={{ legL: [-70, -60], legR: [6, 0] }} />,
        ]}
  </ComicStage>
);
