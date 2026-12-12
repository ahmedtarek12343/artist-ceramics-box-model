import React from "react";
import { Hero, HeroWho } from "../characters/Hero";
import { Pose } from "../characters/Figure";
import { CineStage } from "../comic3d/CineStage";

// Look check for the Flash card (front and profile) next to Superman. Not part of any video.
// top: both standing; middle: both running side on; bottom: the Flash's head in different moods, front and side.
const RUN: Pose = { view: 1, lean: 18, head: -8, armR: [-58, 42], armL: [62, 128], legR: [50, 4], legL: [-34, -92], footL: 30 };
const RUN2: Pose = { view: 1, lean: 14, head: -6, armR: [56, 124], armL: [-52, 36], legR: [-30, -84], legL: [46, 6], footR: 30 };
const MOODS: [string, string | undefined, boolean][] = [["neutral", undefined, false], ["smirk", "grin", false], ["angry", "grit", false], ["wide", "shout", false], ["smirk", undefined, true], ["angry", "grit", true]];
export const RaceCast: React.FC<{ sheet?: number }> = ({ sheet = 1 }) => (
  <CineStage camera={{ position: [0, 3.2, 13.5], lookAt: [0, 3.2, 0], fov: 50 }} sky="#DCE6F4" exposure={1.05} bloom={0.3}>
    <hemisphereLight args={["#FFFFFF", "#B8B0C0", 1.3]} />
    <directionalLight position={[-4, 8, 9]} intensity={2.2} color="#FFF4E0" />
    {sheet === 1 ? (
      <>
        {(["flash", "superman"] as HeroWho[]).map((who, i) => (
          <group key={who} position={[-1.6 + i * 3.2, 5.2, -i * 0.05]}>
            <Hero who={who} frame={40 + i * 7} fps={30} scale={1.3} shadow={false} glow={0} mood={i ? "neutral" : "smirk"} />
          </group>
        ))}
        <group position={[-1.7, -1.9, -0.3]}>
          <Hero who="flash" name="fr" frame={61} fps={30} scale={1.3} shadow={false} mood="smirk" expr="grin" pose={RUN} wind={1} />
        </group>
        <group position={[1.6, -1.9, -0.35]}>
          <Hero who="superman" name="sr" frame={50} fps={30} scale={1.3} shadow={false} mood="angry" expr="grit" pose={RUN2} wind={1} />
        </group>
      </>
    ) : sheet === 2 ? (
      <>
        <group position={[-1.7, 3.5, 0]}>
          <Hero who="flash" name="a" frame={40} fps={30} scale={1.9} shadow={false} mood="smirk" />
        </group>
        <group position={[1.6, 3.5, 0]}>
          <Hero who="flash" name="b" frame={47} fps={30} scale={1.9} shadow={false} mood="smirk" expr="grin" pose={RUN} wind={1} />
        </group>
        <group position={[-1.7, -2.9, 0]}>
          <Hero who="flash" name="c" frame={52} fps={30} scale={1.9} shadow={false} mood="neutral" pose={{ view: 1, armR: [10, 40], armL: [-14, 20], legR: [10, 2], legL: [-10, -14] }} />
        </group>
        <group position={[1.7, -2.9, 0]}>
          <Hero who="flash" name="d" frame={58} fps={30} scale={1.9} shadow={false} mood="wide" expr="shout" pose={{ armR: [60, 150], armL: [-30, -40] }} />
        </group>
      </>
    ) : (
      <>
        {MOODS.map(([mood, expr, side], i) => (
          <group key={`m${i}`} position={[-2.3 + (i % 3) * 2.3, i < 3 ? 2.7 : -4.7, -i * 0.01]}>
            <Hero who="flash" name={`m${i}`} frame={52 + i * 5} fps={30} scale={2.1} shadow={false} mood={mood as never} expr={expr as never} pose={side ? { view: 1 } : undefined} gaze={i % 2 ? [1.1, 0.3] : [-0.8, -0.2]} />
          </group>
        ))}
      </>
    )}
  </CineStage>
);
