import React from "react";
import { Hero, HeroWho } from "../characters/Hero";
import { CineStage } from "../comic3d/CineStage";

// Look checks for the Batman Short. Not part of any video.
// sheet 1: Batman next to two known heroes, then his head close in three moods.
// sheet 2: the Joker and both Bruces next to Batman, then the Joker grinning and laughing, and Bruce.
type Bust = { who: HeroWho; mood: string; expr?: string; x: number };
const SHEETS: { row: [HeroWho, number][]; busts: Bust[] }[] = [
  {
    row: [["superman", -2.2], ["batman", 0], ["cap", 2.2]],
    busts: [{ who: "batman", mood: "neutral", x: -2.3 }, { who: "batman", mood: "angry", expr: "grit", x: 0 }, { who: "batman", mood: "wide", x: 2.3 }],
  },
  {
    row: [["batman", -2.6], ["joker", -0.87], ["bruce", 0.87], ["bruceold", 2.6]],
    busts: [{ who: "joker", mood: "smirk", x: -2.3 }, { who: "joker", mood: "smirk", expr: "shout", x: 0 }, { who: "bruce", mood: "smirk", x: 2.3 }],
  },
];
export const BatCast: React.FC<{ sheet?: number }> = ({ sheet = 1 }) => {
  const S = SHEETS[sheet - 1];
  return (
    <CineStage camera={{ position: [0, 3.2, 13.5], lookAt: [0, 3.2, 0], fov: 50 }} sky="#1E2230" exposure={1.05} bloom={0.4}>
      <hemisphereLight args={["#C8D0F0", "#3A2A2A", 1.2]} />
      <directionalLight position={[-4, 8, 9]} intensity={2.2} color="#FFF0DC" />
      {S.row.map(([who, x], i) => (
        <group key={who} position={[x, 4.2, -i * 0.05]}>
          <Hero who={who} frame={40 + i * 7} fps={30} shadow={false} wind={who === "batman" ? 0.15 : 0} armR={who === "bruce" ? 40 : undefined} pose={who === "bruce" ? { armR: [40, 128], armRFront: true } : undefined} />
        </group>
      ))}
      {S.busts.map((b, i) => (
        <group key={i} position={[b.x, -4.2, -0.5 - i * 0.01]}>
          <Hero who={b.who} name={`bust${i}`} frame={52 + i * 5} fps={30} scale={2} shadow={false} mood={b.mood as never} expr={b.expr as never} head={i === 1 ? 6 : 0} item={false} />
        </group>
      ))}
    </CineStage>
  );
};
