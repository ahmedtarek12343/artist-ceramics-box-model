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
/** Sheet 3: the party guests, two of them laughing close up. Sheet 4: Batman with the cape held out like wings, old
 *  Bruce's cane hand close up. */
const Extra: React.FC<{ sheet: number }> = ({ sheet }) => (
  <CineStage camera={{ position: [0, 3.2, 13.5], lookAt: [0, 3.2, 0], fov: 50 }} sky="#1E2230" exposure={1.05} bloom={0.4}>
    <hemisphereLight args={["#C8D0F0", "#3A2A2A", 1.2]} />
    <directionalLight position={[-4, 8, 9]} intensity={2.2} color="#FFF0DC" />
    {sheet === 3 ? (
      <>
        {(["guestE", "guestA", "guestB", "bruce", "guestC", "guestD", "guestF"] as HeroWho[]).map((who, i) => (
          <group key={who} position={[-4.5 + i * 1.5, 4.2, -i * 0.05]}>
            <Hero who={who} frame={40 + i * 7} fps={30} shadow={false} mood={i % 2 ? "smirk" : "neutral"} expr={i === 1 || i === 4 ? "laugh" : i === 3 ? "grin" : undefined} pose={{ armR: [34, 118] }} />
          </group>
        ))}
        {(["guestA", "guestC", "guestB", "bruce"] as HeroWho[]).map((who, i) => (
          <group key={`b${i}`} position={[-3.3 + i * 2.2, -3.4, -0.5 - i * 0.01]}>
            <Hero who={who} name={`bust${i}`} frame={52 + i * 5} fps={30} scale={1.75} shadow={false} mood="smirk" expr="laugh" head={i % 2 ? 4 : -7} item={false} />
          </group>
        ))}
      </>
    ) : sheet === 5 ? (
      <>
        {([
          ["superman", { view: 1, armR: [10, 40], armL: [-14, 20], legR: [10, 2], legL: [-10, -14] }, 0],
          ["batman", { view: 1, armR: [10, 40], armL: [-14, 20], legR: [10, 2], legL: [-10, -14] }, 0.2],
          ["batman", { view: 1, lean: 6, armR: [50, 130], armL: [30, 120], legR: [18, 2], legL: [-16, -22] }, 0.2],
          ["batman", { view: 1, lean: -6, head: 0, armR: [-50, 60], armL: [40, 100], legR: [20, -5], legL: [-20, -30] }, 0.3],
          ["batman", { view: 1, lean: 16, head: -10, armR: [84, 88], armL: [-45, 35], legR: [40, 8], legL: [-32, -50], footL: 30 }, 0.6],
        ] as [HeroWho, object, number][]).map(([who, pose, wind], i) => (
          <group key={i} position={[-3.0 + i * 1.5, 4.2, -i * 0.05]}>
            <Hero who={who} name={`s${i}`} frame={40 + i * 7} fps={30} shadow={false} wind={wind} mood="angry" expr={i === 4 ? "grit" : undefined} pose={pose as never} />
          </group>
        ))}
        {(["neutral", "angry", "wide"] as const).map((mood, i) => (
          <group key={`b${i}`} position={[-3.0 + i * 3.0, -4.2, -0.5 - i * 0.01]}>
            <Hero who="batman" name={`sb${i}`} frame={52 + i * 5} fps={30} scale={2} shadow={false} mood={mood} expr={i === 1 ? "grit" : undefined} pose={{ view: 1 }} facing={i === 2 ? -1 : 1} />
          </group>
        ))}
      </>
    ) : (
      <>
        <group position={[-1.2, 5.6, 0]}>
          <Hero who="batman" frame={40} fps={30} shadow={false} wind={0.6} mood="angry" pose={{ armR: [112, 132], armL: [-112, -132] }} />
        </group>
        <group position={[3.0, 5.6, 0]}>
          <Hero who="batman" name="b2" frame={46} fps={30} shadow={false} wind={0.9} mood="angry" pose={{ armR: [80, 100], armL: [-80, -100] }} />
        </group>
        <group position={[-0.6, -3.2, -0.5]}>
          <Hero who="bruceold" name="bo" frame={52} fps={30} scale={2.2} shadow={false} mood="sad" />
        </group>
      </>
    )}
  </CineStage>
);
export const BatCast: React.FC<{ sheet?: number }> = ({ sheet = 1 }) => {
  if (sheet > 2) return <Extra sheet={sheet} />;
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
