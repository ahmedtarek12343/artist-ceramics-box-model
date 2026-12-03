import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { Figure, LOOKS, Pose, sprint } from "../characters/Figure";
import { ComicStage } from "../comic3d/ComicStage";
import { getFlatMaterial } from "../comic3d/materials";
import { spideyPalette } from "../comic3d/palette";

const FRONT: Pose = { view: 0, armR: [14, 4], armL: [-14, -4], legR: [7, 3], legL: [-7, -3] };
const HERO: Pose = { view: 0, armR: [38, -30], armL: [-38, 30], legR: [12, 4], legL: [-12, -4] };

/** Look test for the redrawn cast. `loop` animates the sprint (for a short clip). */
export const FlashLook: React.FC<{ loop?: boolean }> = ({ loop = false }) => {
  const F = useCurrentFrame();
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const band = (y: number, hgt: number, color: string) => <mesh geometry={plane} material={getFlatMaterial(color, 0.92)} position={[0, y, -0.6]} scale={[30, hgt, 1]} />;
  const ph = (i: number) => (loop ? F * 0.62 : 0) + (i * Math.PI * 2) / 8;
  return (
    <AbsoluteFill>
      <ComicStage palette={spideyPalette} camera={{ position: [0, 0, 40], lookAt: [0, 0, 0], fov: 22 }} fog={false} halftone={{ dotSize: 6, angle: 45, strength: 0.35 }} ambient={0.4}>
        {band(5.1, 5.2, "#2B4FB8")}
        {band(0.1, 4.8, "#FFD98A")}
        {band(-5.0, 5.4, "#9FE0C8")}
        {/* sprint cycle */}
        {[0, 2, 4, 6].map((k, i) => (
          <Figure key={k} name={`r${k}`} pose={sprint(ph(k))} position={[-3.15 + i * 2.1, 3.1, 0]} scale={1.15} shadow={false} eyes="angry" mouth="grit" />
        ))}
        {/* front views */}
        <Figure name="f1" pose={HERO} position={[-2.6, -2.05, 0]} scale={1.5} shadow={false} eyes="angry" mouth="smirk" />
        <Figure name="f2" pose={FRONT} look={LOOKS.reverse} position={[0, -2.05, 0]} scale={1.5} shadow={false} eyes="angry" mouth="grit" />
        <Figure name="f3" pose={FRONT} position={[2.6, -2.05, 0]} scale={1.5} shadow={false} eyes="wide" mouth="open" stone={1} look={LOOKS.reverse} />
        {/* people */}
        <Figure name="p1" pose={sprint(ph(1), 0.8, 14)} look={LOOKS.man} position={[-3.3, -7.3, 0]} scale={1.05} shadow={false} eyes="wide" mouth="open" />
        <Figure name="p2" pose={sprint(ph(5), 0.8, 14)} look={LOOKS.woman} position={[-1.4, -7.3, 0]} scale={1.0} shadow={false} eyes="wide" mouth="open" />
        <Figure name="p3" pose={FRONT} look={LOOKS.elder} position={[0.5, -7.3, 0]} scale={1.05} shadow={false} mouth="frown" />
        <Figure name="p4" pose={FRONT} look={LOOKS.kid} position={[2.0, -7.3, 0]} scale={0.8} shadow={false} eyes="wide" mouth="open" />
        <Figure name="p5" pose={FRONT} look={LOOKS.woman} position={[3.5, -7.3, 0]} scale={1.0} shadow={false} mouth="smirk" />
      </ComicStage>
    </AbsoluteFill>
  );
};
