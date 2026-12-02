import React, { useMemo } from "react";
import * as THREE from "three";
import { InkShape } from "../InkShape";
import { getFlatMaterial } from "../materials";
import { ComicPalette } from "../palette";
import { ellipse, Pt, smooth } from "../shapes";
import { srand } from "../timing";
import { ToonMesh } from "../ToonMesh";

const cloudPts = (w: number, h: number, seed: string): Pt[] => {
  const top: Pt[] = Array.from({ length: 7 }, (_, i) => {
    const u = i / 6;
    return [(u - 0.5) * w, h * (0.35 + 0.65 * Math.sin(u * Math.PI)) * (0.75 + 0.25 * Math.abs(srand(`${seed}-${i}`))) * (i % 2 === 0 ? 1 : 0.72)] as Pt;
  });
  return smooth([[-w / 2, 0], ...top, [w / 2, 0]], 2);
};

export type CastleSetProps = {
  palette: ComicPalette;
  /** Boil seed for the outlines: pass boilStep(frame). */
  boil?: number;
  /** Base outline width in world units (far objects are scaled down from this). */
  outline?: number;
  /** Colour of the hanging banners (the red accent by default). */
  bannerColor?: string;
};

/**
 * Castle battlements at night: a stone terrace with a crenellated parapet, two towers, distant
 * mountains, a moon and storm clouds on one side (-z), and the castle keep wall on the other (+z).
 * Terrace floor is y = 0, centre at the origin.
 */
export const CastleSet: React.FC<CastleSetProps> = ({ palette: p, boil = 0, outline = 0.05, bannerColor }) => {
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const banner = bannerColor ?? p.accent;
  const merlons = Array.from({ length: 11 }, (_, i) => -7.5 + i * 1.5);
  return (
    <group>
      {/* sky backdrop + horizon glow + moon + clouds (flat cards, light halftone) */}
      <mesh geometry={plane} material={getFlatMaterial(p.sky, 0.78)} position={[0, 10, -46]} scale={[180, 100, 1]} />
      <mesh geometry={plane} material={getFlatMaterial(p.skyGlow, 0.9)} position={[0, -2, -45.5]} scale={[180, 16, 1]} />
      <group position={[-6.5, 17, -40]}>
        <InkShape pts={ellipse(0, 0, 4.2, 4.2, 40)} fill={p.moon} ink={0.16} boil={boil} boilAmp={0.03} seed="moon" />
        <InkShape pts={ellipse(1.2, 0.8, 0.9, 0.9, 16)} fill="#D8D4A4" ink={0} z={0.01} shade={0.8} />
        <InkShape pts={ellipse(-1.4, -1.2, 0.6, 0.6, 14)} fill="#D8D4A4" ink={0} z={0.01} shade={0.8} />
      </group>
      {[
        [-11, 19, -36, 15, 3.2],
        [9, 22, -37, 18, 3.8],
        [2, 13, -34, 12, 2.4],
        [-4, 26, -38, 16, 3.4],
      ].map(([x, y, z, w, h], i) => (
        <group key={i} position={[x, y, z]}>
          <InkShape pts={cloudPts(w, h, `cloud${i}`)} fill={p.cloud} ink={0.14} boil={boil} boilAmp={0.03} shade={0.6} seed={`cloud${i}`} />
        </group>
      ))}
      {/* distant mountains */}
      <ToonMesh shape="cone" args={[8, 17, 6]} color={p.far} outlineWidth={outline * 2.2} boil={boil} position={[-10, 2, -24]} rotation={[0, 0.4, 0]} />
      <ToonMesh shape="cone" args={[10, 21, 6]} color={p.far} outlineWidth={outline * 2.2} boil={boil} position={[3, 3.5, -29]} rotation={[0, 0.9, 0]} />
      <ToonMesh shape="cone" args={[7, 14, 6]} color={p.far} outlineWidth={outline * 2.2} boil={boil} position={[12, 0.5, -22]} rotation={[0, 0.2, 0]} />
      {/* towers beyond the parapet */}
      {[-1, 1].map((s) => (
        <group key={s} position={[5.6 * s, 0, -8]}>
          <ToonMesh shape="cylinder" args={[1.5, 1.7, 16, 10]} color={p.stone} outlineWidth={outline * 1.4} boil={boil} position={[0, 0, 0]} />
          <ToonMesh shape="cylinder" args={[1.9, 1.5, 0.9, 10]} color={p.stoneDark} outlineWidth={outline * 1.4} boil={boil} position={[0, 8.4, 0]} />
          <ToonMesh shape="cone" args={[2.0, 4.2, 10]} color={p.roof} outlineWidth={outline * 1.4} boil={boil} position={[0, 10.9, 0]} />
          <mesh geometry={plane} material={getFlatMaterial(p.window, 1)} position={[-0.3 * s, 5.2, 1.62]} scale={[0.55, 1.3, 1]} />
          <mesh geometry={plane} material={getFlatMaterial(p.window, 1)} position={[0.2 * s, 2.2, 1.68]} scale={[0.55, 1.3, 1]} />
          <ToonMesh shape="box" args={[1.0, 3.4, 0.1]} color={banner} outlineWidth={outline} boil={boil} position={[-0.9 * s, 6.3, 1.5]} rotation={[0, 0.35 * s, 0]} />
        </group>
      ))}
      {/* terrace floor + crenellated parapet */}
      <ToonMesh shape="box" args={[18, 0.6, 13]} color={p.stone} outlineWidth={outline} boil={boil} position={[0, -0.3, 1.5]} />
      <ToonMesh shape="box" args={[18, 0.9, 0.6]} color={p.stoneDark} outlineWidth={outline} boil={boil} position={[0, 0.45, -4.6]} />
      {merlons.map((x) => (
        <ToonMesh key={x} shape="box" args={[0.75, 0.6, 0.6]} color={p.stone} outlineWidth={outline} boil={boil} position={[x, 1.2, -4.6]} />
      ))}
      {/* flagstone seams on the floor */}
      {[-3, 0, 3].map((z) => (
        <mesh key={z} geometry={plane} material={getFlatMaterial(p.stoneDark, 0.6)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.011, z]} scale={[18, 0.07, 1]} />
      ))}
      {/* the keep (behind the +z side of the terrace) */}
      <ToonMesh shape="box" args={[18, 16, 1]} color={p.stone} outlineWidth={outline} boil={boil} position={[0, 8, 8.4]} />
      <ToonMesh shape="box" args={[3.2, 4.4, 0.5]} color={p.stoneDark} outlineWidth={outline} boil={boil} position={[0, 2.2, 7.85]} />
      <mesh geometry={plane} material={getFlatMaterial("#0B0A12", 1)} position={[0, 1.9, 7.58]} scale={[2.3, 3.6, 1]} rotation={[0, Math.PI, 0]} />
      {[-5.2, -2.9, 2.9, 5.2].map((x, i) => (
        <group key={x}>
          <mesh geometry={plane} material={getFlatMaterial(p.window, 1)} position={[x, 4.6, 7.88]} scale={[0.8, 2.6, 1]} rotation={[0, Math.PI, 0]} />
          {i % 3 === 0 ? <ToonMesh shape="box" args={[1.1, 3.6, 0.1]} color={banner} outlineWidth={outline} boil={boil} position={[x * 0.78, 8.2, 7.8]} /> : null}
        </group>
      ))}
    </group>
  );
};
