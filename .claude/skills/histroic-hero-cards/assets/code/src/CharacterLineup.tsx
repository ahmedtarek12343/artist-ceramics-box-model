import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Hero, HeroWho } from "./characters/Hero";
import { Casts, CineStage } from "./comic3d/CineStage";
import { boilStep, onTwos } from "./comic3d/timing";

/**
 * A model sheet: a row of hero cards on a floor, lit like the videos.
 * Register it in Root.tsx as a 1920x1080 composition and render a still to check a new character:
 *   npx remotion still src/index.ts CharacterLineup out/lineup.png --frame=10
 */
export const CharacterLineup: React.FC<{ who?: HeroWho[] }> = ({ who = ["purpleman", "wonderman", "namor", "superman", "sentry"] }) => {
  const F = useCurrentFrame();
  const { fps } = useVideoConfig();
  const gap = 2.2;
  const x0 = (-(who.length - 1) * gap) / 2;
  return (
    <AbsoluteFill style={{ background: "#14101E" }}>
      <CineStage sky="#1A1426" camera={{ position: [0, 1.8, 11], lookAt: [0, 1.6, 0], fov: 40 }} exposure={1} bloom={0.4}>
        <hemisphereLight args={["#6A7AAE", "#2A2430", 0.9]} />
        <directionalLight position={[5, 9, 8]} intensity={3} color="#FFF2E0" castShadow shadow-mapSize={[2048, 2048]}>
          <orthographicCamera attach="shadow-camera" args={[-12, 12, 12, -12, 1, 60]} />
        </directionalLight>
        <directionalLight position={[-7, 5, -8]} intensity={2} color="#8A9AFF" />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[40, 20]} />
          <meshStandardMaterial color="#3A3646" roughness={0.9} />
        </mesh>
        {who.map((w, i) => (
          <Casts key={w}>
            <group position={[x0 + i * gap, 0, 0]}>
              <Hero who={w} frame={onTwos(F)} fps={fps} boil={boilStep(F)} shadow={false} name={w} />
            </group>
          </Casts>
        ))}
      </CineStage>
    </AbsoluteFill>
  );
};
