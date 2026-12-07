import React from "react";
import { Doom } from "../characters/Doom";
import { Hero, HeroWho } from "../characters/Hero";
import { CineStage } from "../comic3d/CineStage";

// A look check for "Who might not survive Avengers: Doomsday?": the trailer looks side by side, lit like the video.
const ROW1: [HeroWho, number][] = [["steveciv", -2.5], ["cap", -0.85], ["loki", 0.85], ["magneto2", 2.5]];
export const SurviveCast: React.FC<{ heads?: boolean }> = ({ heads = false }) => (
  <CineStage camera={heads ? { position: [0, 2.75, 5.6], lookAt: [0, 2.55, 0], fov: 46 } : { position: [0, 3.2, 13.5], lookAt: [0, 3.2, 0], fov: 50 }} sky="#2A2E3A" exposure={1.05} bloom={0.4}>
    <hemisphereLight args={["#C8D0F0", "#3A2A2A", 1.2]} />
    <directionalLight position={[-4, 8, 9]} intensity={2.2} color="#FFF0DC" />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
      <planeGeometry args={[40, 40]} />
      <meshStandardMaterial color="#4A4652" />
    </mesh>
    {ROW1.map(([who, x], i) => (
      <group key={who} position={[x * 1.05, heads ? 0.4 : 3.4, 0]}>
        <Hero who={who} frame={40 + i * 7} fps={30} scale={1.0} shadow={false} armR={who === "cap" ? 40 : undefined} />
      </group>
    ))}
    <group position={[-1.6, heads ? -3.3 : -0.3, 0]}>
      <Hero who="xavier" frame={60} fps={30} scale={1.0} shadow={false} />
    </group>
    <group position={[1.4, heads ? -3.3 : -0.3, 0]}>
      <Doom frame={60} fps={30} scale={1.0} eyeGlow={0.9} shadow={false} />
    </group>
  </CineStage>
);
