import React, { useMemo } from "react";
import { AbsoluteFill } from "remotion";
import * as THREE from "three";
import { Witch } from "../characters/Witch";
import { ComicStage } from "../comic3d/ComicStage";
import { getFlatMaterial } from "../comic3d/materials";
import { spideyPalette } from "../comic3d/palette";

/** Look test: the three masked witches, and who is under each mask. */
export const WitchLook: React.FC = () => {
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const cols = ["#2F7A4E", "#6A3FB0", "#A8743A"];
  const who = ["wanda", "hela", "clea"] as const;
  return (
    <AbsoluteFill>
      <ComicStage palette={spideyPalette} camera={{ position: [0, 0, 26], lookAt: [0, 0, 0], fov: 22 }} fog={false} halftone={{ dotSize: 6, angle: 45, strength: 0.35 }} ambient={0.4}>
        <mesh geometry={plane} material={getFlatMaterial("#1E2A4A", 0.92)} position={[0, 2.5, -0.6]} scale={[30, 5.2, 1]} />
        <mesh geometry={plane} material={getFlatMaterial("#3A2A55", 0.92)} position={[0, -2.6, -0.6]} scale={[30, 5.2, 1]} />
        {who.map((w, i) => (
          <React.Fragment key={w}>
            <Witch name={`m${i}`} who={w} color={cols[i]} position={[(i - 1) * 2.0, 0.5, 0]} scale={1.15} shadow={false} glow={i === 1 ? 1 : 0.3} armL={i === 1 ? 60 : 8} armR={i === 1 ? 60 : 8} />
            <Witch name={`r${i}`} who={w} color={["#B8202C", "#1E5A3C", "#6A3FB0"][i]} reveal={1} position={[(i - 1) * 2.0, -4.7, 0]} scale={1.15} shadow={false} />
          </React.Fragment>
        ))}
      </ComicStage>
    </AbsoluteFill>
  );
};
