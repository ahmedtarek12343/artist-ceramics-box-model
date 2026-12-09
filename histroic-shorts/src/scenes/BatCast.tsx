import React from "react";
import { Hero, HeroWho } from "../characters/Hero";
import { CineStage } from "../comic3d/CineStage";

// A look check for the Batman Short: Batman next to two known heroes, then his head close in three moods. Not part of any video.
const ROW: [HeroWho, number][] = [["superman", -2.2], ["batman", 0], ["cap", 2.2]];
const BUSTS: [string, string | undefined, number][] = [["neutral", undefined, -2.3], ["angry", "grit", 0], ["wide", undefined, 2.3]];
export const BatCast: React.FC = () => (
  <CineStage camera={{ position: [0, 3.2, 13.5], lookAt: [0, 3.2, 0], fov: 50 }} sky="#1E2230" exposure={1.05} bloom={0.4}>
    <hemisphereLight args={["#C8D0F0", "#3A2A2A", 1.2]} />
    <directionalLight position={[-4, 8, 9]} intensity={2.2} color="#FFF0DC" />
    {ROW.map(([who, x], i) => (
      <group key={who} position={[x, 4.2, 0]}>
        <Hero who={who} frame={40 + i * 7} fps={30} shadow={false} wind={who === "batman" ? 0.15 : 0} />
      </group>
    ))}
    {BUSTS.map(([mood, expr, x], i) => (
      <group key={mood} position={[x, -4.2, -0.5 - i * 0.01]}>
        <Hero who="batman" name={`bat${i}`} frame={52 + i * 5} fps={30} scale={2} shadow={false} mood={mood as never} expr={expr as never} head={i === 1 ? 6 : 0} />
      </group>
    ))}
  </CineStage>
);
