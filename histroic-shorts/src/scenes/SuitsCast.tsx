import React from "react";
import { Hero, HeroWho } from "../characters/Hero";
import { CineStage } from "../comic3d/CineStage";

// Look checks for the Spider-Man suits Short. Not part of any video.
// sheet 1: the five suits next to Johnny Storm, then heads in different moods.
// sheet 2: profiles (Bag-Man walking, cosmic Spider-Man punching), the black suit's tendrils, the armor cracking.
export const SuitsCast: React.FC<{ sheet?: number }> = ({ sheet = 1 }) => (
  <CineStage camera={{ position: [0, 3.2, 13.5], lookAt: [0, 3.2, 0], fov: 50 }} sky="#2A3048" exposure={1.05} bloom={0.4}>
    <hemisphereLight args={["#C8D0F0", "#3A2A2A", 1.2]} />
    <directionalLight position={[-4, 8, 9]} intensity={2.2} color="#FFF0DC" />
    {sheet === 3 ? (
      <>
        {(["reed", "bagman", "johnny"] as HeroWho[]).map((who, i) => (
          <group key={who} position={[-2.3 + i * 2.3, 5.2, -i * 0.05]}>
            <Hero who={who} frame={40 + i * 7} fps={30} shadow={false} glow={0} />
          </group>
        ))}
        {([["neutral", undefined], ["smirk", undefined], ["angry", undefined], ["wide", undefined], ["sad", undefined], ["angry", "shout"]] as [string, string | undefined][]).map(([mood, expr], i) => (
          <group key={`m${i}`} position={[-2.35 + (i % 3) * 2.35, i < 3 ? -3.6 : -6.8, -0.6 - i * 0.01]}>
            <Hero who="bagman" name={`m${i}`} frame={52 + i * 5} fps={30} scale={1.75} shadow={false} mood={mood as never} expr={expr as never} gaze={i % 2 ? [1.1, 0.3] : [-0.8, -0.2]} />
          </group>
        ))}
      </>
    ) : sheet === 1 ? (
      <>
        {(["spidey", "symbiote", "bagman", "spiderarmor", "cosmic", "johnny"] as HeroWho[]).map((who, i) => (
          <group key={who} position={[-2.2 + (i % 3) * 2.2, i < 3 ? 6.0 : 2.4, -i * 0.05]}>
            <Hero who={who} frame={40 + i * 7} fps={30} shadow={false} glow={0} />
          </group>
        ))}
        {([["bagman", "sad"], ["spidey", "wide"], ["cosmic", "angry"]] as [HeroWho, string][]).map(([who, mood], i) => (
          <group key={`b${i}`} position={[-2.3 + i * 2.3, -5.0, -0.5 - i * 0.01]}>
            <Hero who={who} name={`b${i}`} frame={52 + i * 5} fps={30} scale={1.7} shadow={false} mood={mood as never} gaze={i === 0 ? [1.2, -0.6] : undefined} />
          </group>
        ))}
      </>
    ) : (
      <>
        {([
          ["bagman", { view: 1, lean: 8, head: 16, armR: [-22, 8], armL: [24, 40], legR: [24, 4], legL: [-20, -30] }, 0, 1],
          ["bagman", { view: 1, head: -6, armR: [-8, 20], armL: [10, 30], legR: [6, 2], legL: [-6, -8] }, 0, -1],
          ["cosmic", { view: 1, lean: 14, armR: [86, 90], armL: [-40, 40], legR: [36, 8], legL: [-30, -46] }, 0, 1],
          ["cosmic", { view: 1, armR: [10, 40], armL: [-14, 20], legR: [10, 2], legL: [-10, -14] }, 0, 1],
          ["hulk", { view: 1, lean: -10, armR: [-40, 30], armL: [50, 80], legR: [18, -4], legL: [-16, -30] }, 0, -1],
        ] as [HeroWho, object, number, number][]).map(([who, pose, wind, facing], i) => (
          <group key={i} position={[-2.8 + i * 1.4, 4.6, -i * 0.05]}>
            <Hero who={who} name={`s${i}`} frame={40 + i * 7} fps={30} shadow={false} wind={wind} facing={facing as 1 | -1} pose={pose as never} mood={who === "hulk" ? "wide" : undefined} />
          </group>
        ))}
        {([["symbiote", 0.5], ["symbiote", 1.1], ["spiderarmor", 0.45], ["spiderarmor", 1]] as [HeroWho, number][]).map(([who, wind], i) => (
          <group key={`b${i}`} position={[-2.7 + i * 1.8, -1.6, -0.5 - i * 0.01]}>
            <Hero who={who} name={`w${i}`} frame={52 + i * 5} fps={30} scale={1.2} shadow={false} wind={wind} mood={who === "symbiote" ? "wide" : "sad"} pose={who === "symbiote" ? { armR: [60, 100], armL: [-60, -100] } : undefined} />
          </group>
        ))}
      </>
    )}
  </CineStage>
);
