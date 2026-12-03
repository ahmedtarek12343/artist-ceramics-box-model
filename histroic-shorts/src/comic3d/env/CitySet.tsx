import React, { useMemo } from "react";
import { random } from "remotion";
import * as THREE from "three";
import { InkShape } from "../InkShape";
import { getFlatMaterial } from "../materials";
import { ComicPalette } from "../palette";
import { ellipse, Pt, smooth, starburst } from "../shapes";
import { ToonMesh } from "../ToonMesh";

const cloud = (w: number, h: number, seed: string): Pt[] =>
  smooth([[-w / 2, 0], ...Array.from({ length: 6 }, (_, i) => [(i / 5 - 0.5) * w, h * (0.4 + 0.6 * Math.sin((i / 5) * Math.PI)) * (0.7 + 0.3 * random(`${seed}-${i}`))] as Pt), [w / 2, 0]], 2);

export type CitySetProps = {
  palette: ComicPalette;
  boil?: number;
  outline?: number;
  frame?: number;
  /** Show a far-off castle with a green storm on the horizon (0..1 = how lit the storm is). */
  doomHorizon?: number;
  /** Leave out the chimney near the front edge, for shots where the camera circles the roof. */
  clearFront?: boolean;
};

/**
 * A New York rooftop at sunset: tiled roof with a ledge, water tower, vents, and a skyline of
 * buildings at many depths behind it. Roof floor is y = 0, centre at the origin; the skyline is toward -z.
 */
export const CitySet: React.FC<CitySetProps> = ({ palette: p, boil = 0, outline = 0.05, frame = 0, doomHorizon, clearFront = false }) => {
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const towers = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const r = (k: string) => random(`city-${k}-${i}`);
        const z = -9 - r("z") * 26;
        const x = (r("x") - 0.5) * 34;
        const w = 2.2 + r("w") * 2.6;
        const top = -6 + r("h") * 16 + (Math.abs(x) < 3 ? -3 : 0); // keep the centre a little lower, so the sun shows
        return { x, z, w, top, d: 2.4 + r("d") * 2, col: i % 3 };
      }),
    [],
  );
  const cols = [p.far, p.stoneDark, "#3B2F9A"];
  return (
    <group>
      {/* sky: violet up top, orange at the horizon, a big sun and pink clouds */}
      <mesh geometry={plane} material={getFlatMaterial(p.sky, 0.9)} position={[0, 26, -50]} scale={[200, 60, 1]} />
      <mesh geometry={plane} material={getFlatMaterial("#B24A9C", 0.95)} position={[0, 4.5, -49.8]} scale={[200, 12, 1]} />
      <mesh geometry={plane} material={getFlatMaterial(p.skyGlow, 1)} position={[0, -8, -49.6]} scale={[200, 18, 1]} />
      <group position={[2.5, 3.2, -48]}>
        <InkShape pts={ellipse(0, 0, 6.2, 6.2, 44)} fill={p.moon} ink={0.2} boil={boil} boilAmp={0.04} seed="sun" />
        <InkShape pts={ellipse(0, 0, 4.8, 4.8, 36)} fill="#FFF6D0" ink={0} z={0.02} />
      </group>
      {[
        [-13, 15, -44, 16, 3],
        [10, 19, -45, 20, 3.6],
        [-3, 23, -46, 14, 2.6],
      ].map(([x, y, z, w, h], i) => (
        <group key={i} position={[x, y, z]}>
          <InkShape pts={cloud(w, h, `cl${i}`)} fill={p.cloud} ink={0.16} boil={boil} boilAmp={0.03} shade={0.85} seed={`cl${i}`} />
        </group>
      ))}
      {doomHorizon !== undefined ? (
        <group position={[-7.5, -1.5, -42]}>
          <group position={[0, 7, -0.5]} scale={0.6 + 0.6 * doomHorizon}>
            <InkShape pts={starburst(0, 0, 5, 9, 14, `dh-${Math.floor(frame / 4)}`)} fill="#7DFF5A" ink={0.14} seed="dh" />
            <InkShape pts={starburst(0, 0, 3, 5.5, 11, `dh2-${Math.floor(frame / 4)}`)} fill="#E8FFC0" ink={0} z={0.02} />
          </group>
          <ToonMesh shape="box" args={[9, 9, 4]} color="#2A2470" outlineWidth={outline * 3} boil={boil} position={[0, 0, 0]} />
          {[-3.6, 0, 3.6].map((x, i) => (
            <group key={x} position={[x, 0, 0.2]}>
              <ToonMesh shape="cylinder" args={[1.5, 1.7, i === 1 ? 17 : 12, 8]} color="#2A2470" outlineWidth={outline * 3} boil={boil} position={[0, i === 1 ? 6 : 3.5, 0]} />
              <ToonMesh shape="cone" args={[2.1, 4.5, 8]} color="#1F6E5A" outlineWidth={outline * 3} boil={boil} position={[0, i === 1 ? 16.7 : 11.7, 0]} />
            </group>
          ))}
        </group>
      ) : null}
      {/* skyline: boxes at many depths with lit windows */}
      {towers.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]}>
          <ToonMesh shape="box" args={[t.w, 40, t.d]} color={cols[t.col]} outlineWidth={outline * (1 + -t.z / 14)} boil={boil} position={[0, t.top - 20, 0]} />
          {Array.from({ length: 5 }, (_, k) =>
            random(`win-${i}-${k}`) > 0.35 ? (
              <mesh key={k} geometry={plane} material={getFlatMaterial(p.window, 1)} position={[(random(`wx-${i}-${k}`) - 0.5) * (t.w - 0.9), t.top - 1.2 - k * 1.5, t.d / 2 + 0.03]} scale={[0.55, 0.75, 1]} />
            ) : null,
          )}
        </group>
      ))}
      {/* the rooftop */}
      <ToonMesh shape="box" args={[16, 0.6, 12]} color={p.stone} outlineWidth={outline} boil={boil} position={[0, -0.3, 0.5]} />
      {Array.from({ length: 9 }, (_, i) => -4.6 + i * 1.3).map((z) => (
        <mesh key={`gz${z}`} geometry={plane} material={getFlatMaterial(p.stoneDark, 0.6)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.011, z]} scale={[16, 0.07, 1]} />
      ))}
      {Array.from({ length: 13 }, (_, i) => -7.8 + i * 1.3).map((x) => (
        <mesh key={`gx${x}`} geometry={plane} material={getFlatMaterial(p.stoneDark, 0.6)} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.011, 0.5]} scale={[0.07, 12, 1]} />
      ))}
      <ToonMesh shape="box" args={[16, 0.55, 0.5]} color={p.stoneDark} outlineWidth={outline} boil={boil} position={[0, 0.27, -5.2]} />
      {/* water tower, vent and a chimney near the centre line so they stay in the narrow frame */}
      <group position={[-2.3, 0, -3.6]}>
        {[-0.55, 0.55].map((x) => [-0.4, 0.4].map((z) => <ToonMesh key={`${x}${z}`} shape="box" args={[0.12, 1.5, 0.12]} color={p.stoneDark} outlineWidth={outline * 0.7} boil={boil} position={[x, 0.75, z]} />))}
        <ToonMesh shape="cylinder" args={[0.85, 0.85, 1.5, 10]} color="#C46A3C" outlineWidth={outline} boil={boil} position={[0, 2.25, 0]} />
        <ToonMesh shape="cone" args={[1.0, 0.8, 10]} color={p.roof} outlineWidth={outline} boil={boil} position={[0, 3.4, 0]} />
      </group>
      <ToonMesh shape="box" args={[1.3, 0.9, 1.0]} color={p.stoneDark} outlineWidth={outline} boil={boil} position={[2.3, 0.45, -3.4]} />
      <ToonMesh shape="cylinder" args={[0.3, 0.3, 0.5, 8]} color={p.roof} outlineWidth={outline * 0.8} boil={boil} position={[2.3, 1.15, -3.4]} />
      {clearFront ? null : <ToonMesh shape="box" args={[0.7, 1.9, 0.7]} color="#C46A3C" outlineWidth={outline} boil={boil} position={[1.7, 0.95, 4.2]} />}
    </group>
  );
};

export type CastChairsProps = {
  palette: ComicPalette;
  boil?: number;
  outline?: number;
  /** How many chairs in the row, and which one (0-based) is the empty mystery chair. */
  count?: number;
  mystery?: number;
  /** 0..1 spotlight on the mystery chair. */
  spot?: number;
};

/** A studio stage with a row of director's chairs receding into depth; one is marked as the mystery chair. */
export const CastChairs: React.FC<CastChairsProps> = ({ palette: p, boil = 0, outline = 0.045, count = 6, mystery = 0, spot = 0 }) => {
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const backs = ["#2E5FD8", "#2FA24A", "#C46A3C", "#8C3FD0", "#D8A82E", "#2E9FD8"];
  return (
    <group>
      <mesh geometry={plane} material={getFlatMaterial("#2A2470", 0.8)} position={[0, 8, -16]} scale={[60, 30, 1]} />
      <mesh geometry={plane} material={getFlatMaterial("#3B36A8", 0.92)} position={[0, 1, -15.8]} scale={[60, 6, 1]} />
      <ToonMesh shape="box" args={[30, 0.6, 26]} color="#5A52B8" outlineWidth={outline} boil={boil} position={[0, -0.3, -4]} />
      {Array.from({ length: 12 }, (_, i) => -14 + i * 1.6).map((z) => (
        <mesh key={z} geometry={plane} material={getFlatMaterial("#463EA0", 0.6)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.011, z]} scale={[30, 0.07, 1]} />
      ))}
      {Array.from({ length: count }, (_, i) => {
        const isM = i === mystery;
        const x = (i - mystery) * 0.95;
        const z = -(i - mystery) * 1.55;
        const back = isM ? p.accent : backs[i % backs.length];
        return (
          <group key={i} position={[x, 0, z]} rotation={[0, -0.25, 0]}>
            {[-0.36, 0.36].map((lx) => [-0.26, 0.26].map((lz) => <ToonMesh key={`${lx}${lz}`} shape="box" args={[0.07, 1.0, 0.07]} color="#3A2A1E" outlineWidth={outline * 0.6} boil={boil} position={[lx, 0.5, lz]} />))}
            <ToonMesh shape="box" args={[0.86, 0.09, 0.66]} color={back} outlineWidth={outline} boil={boil} position={[0, 1.0, 0]} />
            {[-0.4, 0.4].map((lx) => (
              <ToonMesh key={lx} shape="box" args={[0.07, 0.75, 0.07]} color="#3A2A1E" outlineWidth={outline * 0.6} boil={boil} position={[lx, 1.4, -0.3]} />
            ))}
            <ToonMesh shape="box" args={[0.86, 0.42, 0.06]} color={back} outlineWidth={outline} boil={boil} position={[0, 1.6, -0.3]} />
            {/* the name strip on the back (blank bars: nobody's real name is shown) */}
            <mesh geometry={plane} material={getFlatMaterial(isM ? "#FFFFFF" : "#F2EEDC", 1)} position={[0, 1.6, -0.265]} scale={[isM ? 0.3 : 0.62, isM ? 0.3 : 0.12, 1]} />
            {isM && spot > 0.02 ? (
              <mesh geometry={plane} material={getFlatMaterial("#FFF6C4", 1)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.013, 0]} scale={[2.2 * spot, 2.0 * spot, 1]} />
            ) : null}
          </group>
        );
      })}
    </group>
  );
};
