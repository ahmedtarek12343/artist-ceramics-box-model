import React from "react";
import { Hero, HeroWho } from "../characters/Hero";
import { CineStage } from "../comic3d/CineStage";

// Look check for the original cast (Kite, Dr. Vell, Gus). Not part of any video.
// top: the three standing, Kite again with the wind in his scarf; bottom: heads in different moods.
const MOODS: [HeroWho, string, string | undefined][] = [["kite", "wide", undefined], ["kite", "smirk", "grin"], ["vell", "angry", undefined], ["vell", "sad", undefined], ["gus", "smirk", "laugh"], ["gus", "wide", "shout"]];
export const NewCast: React.FC = () => (
  <CineStage camera={{ position: [0, 3.2, 13.5], lookAt: [0, 3.2, 0], fov: 50 }} sky="#DCE6F4" exposure={1.05} bloom={0.3}>
    <hemisphereLight args={["#FFFFFF", "#B8B0C0", 1.3]} />
    <directionalLight position={[-4, 8, 9]} intensity={2.2} color="#FFF4E0" />
    {(["kite", "vell", "gus"] as HeroWho[]).map((who, i) => (
      <group key={who} position={[-2.4 + i * 2.3, 5.4, -i * 0.05]}>
        <Hero who={who} frame={40 + i * 7} fps={30} shadow={false} glow={0} />
      </group>
    ))}
    <group position={[-1.5, 1.6, -0.3]}>
      <Hero who="kite" name="kw" frame={61} fps={30} shadow={false} wind={1} mood="angry" expr="grit" pose={{ lean: 6, armR: [70, 120], armL: [-40, -20], legR: [16, -6], legL: [-14, 4] }} />
    </group>
    <group position={[1.4, 1.6, -0.35]}>
      <Hero who="vell" name="vp" frame={50} fps={30} shadow={false} mood="smirk" pose={{ armR: [40, 150], armL: [-8, -10] }} />
    </group>
    {MOODS.map(([who, mood, expr], i) => (
      <group key={`m${i}`} position={[-2.35 + (i % 3) * 2.35, i < 3 ? -3.4 : -6.6, -0.6 - i * 0.01]}>
        <Hero who={who} name={`m${i}`} frame={52 + i * 5} fps={30} scale={1.75} shadow={false} mood={mood as never} expr={expr as never} gaze={i % 2 ? [1.1, 0.3] : [-0.8, -0.2]} />
      </group>
    ))}
  </CineStage>
);
