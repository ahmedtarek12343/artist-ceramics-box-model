import React, { useMemo } from "react";
import { random } from "remotion";
import * as THREE from "three";
import { Joint } from "../characters/rig";
import { BlobShadow, InkShape, Ribbon } from "../comic3d/InkShape";
import { getFlatMaterial } from "../comic3d/materials";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { ComicPalette, INK, mixHex, RED_ACCENT, spideyPalette } from "../comic3d/palette";
import { ellipse, Pt, smooth, starburst } from "../comic3d/shapes";
import { ToonMesh } from "../comic3d/ToonMesh";

type V3 = [number, number, number];

/** Night version of the Spider-Man palette: deep blue, never near-black. */
export const nightPalette: ComicPalette = { ...spideyPalette, sky: "#27307E", skyGlow: "#5B6BD6", cloud: "#3A45A8", far: "#34409C", stone: "#7F8AD0", stoneDark: "#5A66B4", roof: "#2F8FB8", moon: "#F3F0C8", shadow: "#3A4590", dot: "#141A4A" };

const usePlane = () => useMemo(() => new THREE.PlaneGeometry(1, 1), []);

// ------------------------------------------------------------------ interiors

export type RoomProps = {
  w?: number;
  d?: number;
  h?: number;
  floor: string;
  line: string;
  wall: string;
  /** Darker band along the bottom of the back wall. */
  skirt?: string;
  sides?: boolean;
  boil?: number;
  children?: React.ReactNode;
};

/** A simple box room: floor with a grid at y = 0, back wall at z = -d/2. Everything else is dressing passed as children. */
export const Room: React.FC<RoomProps> = ({ w = 16, d = 8, h = 5, floor, line, wall, skirt, sides = true, boil = 0, children }) => {
  const plane = usePlane();
  const nz = Math.floor(d / 1.2);
  const nx = Math.floor(w / 1.2);
  return (
    <group>
      <ToonMesh shape="box" args={[w, 0.4, d]} color={floor} outlineWidth={0.04} boil={boil} position={[0, -0.2, 0]} />
      {Array.from({ length: nz }, (_, i) => -d / 2 + 0.6 + i * 1.2).map((z) => (
        <mesh key={`z${z}`} geometry={plane} material={getFlatMaterial(line, 0.6)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.011, z]} scale={[w, 0.06, 1]} />
      ))}
      {Array.from({ length: nx }, (_, i) => -w / 2 + 0.6 + i * 1.2).map((x) => (
        <mesh key={`x${x}`} geometry={plane} material={getFlatMaterial(line, 0.6)} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.011, 0]} scale={[0.06, d, 1]} />
      ))}
      <ToonMesh shape="box" args={[w, h, 0.3]} color={wall} outlineWidth={0.04} boil={boil} position={[0, h / 2, -d / 2 - 0.15]} />
      {skirt ? <mesh geometry={plane} material={getFlatMaterial(skirt, 0.8)} position={[0, 0.5, -d / 2 + 0.01]} scale={[w, 1.0, 1]} /> : null}
      {sides
        ? [-1, 1].map((s) => <ToonMesh key={s} shape="box" args={[0.3, h, d]} color={mixHex(wall, "#000000", 0.18)} outlineWidth={0.04} boil={boil} position={[s * (w / 2 + 0.15), h / 2, 0]} />)
        : null}
      {children}
    </group>
  );
};

/** A door on the back wall of a Room (give the wall's z). */
export const WallDoor: React.FC<{ x: number; z: number; color?: string; boil?: number }> = ({ x, z, color = "#7A5A3C", boil = 0 }) => (
  <group position={[x, 0, z]}>
    <ToonMesh shape="box" args={[1.5, 2.9, 0.12]} color={mixHex(color, "#000000", 0.3)} outlineWidth={0.035} boil={boil} position={[0, 1.45, 0.06]} />
    <ToonMesh shape="box" args={[1.2, 2.6, 0.1]} color={color} outlineWidth={0.03} boil={boil} position={[0, 1.32, 0.13]} />
    <ToonMesh shape="sphere" args={[0.07, 8, 6]} color="#FFE46A" outlineWidth={0.02} position={[0.42, 1.3, 0.22]} />
  </group>
);

/** Lift doors on the back wall. `closed` 0..1 slides the two panels shut. */
export const Elevator: React.FC<{ x: number; z: number; closed: number; boil?: number; children?: React.ReactNode }> = ({ x, z, closed, boil = 0, children }) => {
  const plane = usePlane();
  const gap = 0.52 * (1 - closed);
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={plane} material={getFlatMaterial("#E9D48A", 1)} position={[0, 1.5, 0.012]} scale={[2.1, 3.0, 1]} />
      <mesh geometry={plane} material={getFlatMaterial("#C9AE5C", 0.7)} position={[0, 0.5, 0.014]} scale={[2.1, 1.0, 1]} />
      <group position={[0, 0, 0.05]}>{children}</group>
      {[-1, 1].map((s) => (
        <ToonMesh key={s} shape="box" args={[1.05, 3.0, 0.07]} color="#AEB6D8" outlineWidth={0.03} boil={boil} position={[s * (0.525 + gap * 2), 1.5, 0.16]} />
      ))}
      {/* frame on top of the doors, so the open panels slide behind it */}
      {[-1, 1].map((s) => (
        <ToonMesh key={`f${s}`} shape="box" args={[1.2, 3.4, 0.3]} color="#4A4674" outlineWidth={0.035} boil={boil} position={[s * 1.68, 1.7, 0.2]} />
      ))}
      <ToonMesh shape="box" args={[4.56, 0.5, 0.3]} color="#4A4674" outlineWidth={0.035} boil={boil} position={[0, 3.3, 0.2]} />
      <mesh geometry={plane} material={getFlatMaterial(closed > 0.95 ? "#FFE46A" : "#7DFF5A", 1)} position={[0, 3.3, 0.36]} scale={[0.5, 0.2, 1]} />
    </group>
  );
};

export const Armchair: React.FC<{ position?: V3; rotation?: V3; color?: string; boil?: number }> = ({ position, rotation, color = "#C46A3C", boil = 0 }) => {
  const dark = mixHex(color, "#000000", 0.25);
  return (
    <group position={position} rotation={rotation}>
      <ToonMesh shape="box" args={[1.5, 0.5, 1.2]} color={dark} outlineWidth={0.04} boil={boil} position={[0, 0.35, 0]} />
      <ToonMesh shape="box" args={[1.1, 0.22, 1.0]} color={mixHex(color, "#FFFFFF", 0.18)} outlineWidth={0.03} boil={boil} position={[0, 0.7, 0.08]} />
      <ToonMesh shape="box" args={[1.5, 1.5, 0.34]} color={color} outlineWidth={0.04} boil={boil} position={[0, 1.2, -0.5]} />
      {[-1, 1].map((s) => (
        <ToonMesh key={s} shape="box" args={[0.3, 0.95, 1.2]} color={color} outlineWidth={0.04} boil={boil} position={[s * 0.82, 0.62, 0]} />
      ))}
    </group>
  );
};

/** A pair of round glasses as a small flat card. */
export const Glasses: React.FC<{ position?: V3; rotation?: V3; scale?: number }> = ({ position, rotation, scale = 1 }) => (
  <group position={position} rotation={rotation} scale={scale}>
    {[-0.15, 0.15].map((x) => (
      <React.Fragment key={x}>
        <InkShape pts={ellipse(x, 0, 0.115, 0.1, 18)} fill="#DCEBFF" ink={0.03} seed={`gl${x}`} />
      </React.Fragment>
    ))}
    <Ribbon pts={[[-0.04, 0.02], [0.04, 0.02]]} width={0.03} z={0.002} />
    <Ribbon pts={[[-0.26, 0.02], [-0.38, 0.08]]} width={0.03} z={0.002} />
    <Ribbon pts={[[0.26, 0.02], [0.38, 0.08]]} width={0.03} z={0.002} />
  </group>
);

export const FloorLamp: React.FC<{ position?: V3; boil?: number }> = ({ position, boil = 0 }) => (
  <group position={position}>
    <ToonMesh shape="cylinder" args={[0.28, 0.32, 0.08, 10]} color="#4A4674" outlineWidth={0.03} position={[0, 0.04, 0]} />
    <ToonMesh shape="cylinder" args={[0.04, 0.04, 2.5, 6]} color="#4A4674" outlineWidth={0.025} position={[0, 1.3, 0]} />
    <ToonMesh shape="cylinder" args={[0.24, 0.5, 0.6, 12]} color="#FFE9A8" outlineWidth={0.035} boil={boil} position={[0, 2.75, 0]} />
  </group>
);

// ------------------------------------------------------------------ exteriors

/** Night sky backdrop with a moon and a far row of buildings. */
export const NightSky: React.FC<{ palette: ComicPalette; boil?: number; moon?: [number, number]; skyline?: boolean }> = ({ palette: p, boil = 0, moon = [7, 10], skyline = true }) => {
  const plane = usePlane();
  const far = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => {
        const r = (k: string) => random(`nsky-${k}-${i}`);
        return { x: -38 + i * 5 + r("x") * 2, w: 3 + r("w") * 2.5, h: 5 + r("h") * 9, z: -34 - r("z") * 8 };
      }),
    [],
  );
  return (
    <group>
      <mesh geometry={plane} material={getFlatMaterial(p.sky, 0.9)} position={[0, 22, -50]} scale={[240, 70, 1]} />
      <mesh geometry={plane} material={getFlatMaterial(p.skyGlow, 0.95)} position={[0, -3, -49.8]} scale={[240, 16, 1]} />
      <group position={[moon[0], moon[1], -48]}>
        <InkShape pts={ellipse(0, 0, 4.2, 4.2, 36)} fill={p.moon} ink={0.18} boil={boil} boilAmp={0.03} seed="moon" />
        <InkShape pts={ellipse(0.5, 0.4, 3.0, 3.0, 28)} fill="#FFFBE0" ink={0} z={0.02} />
      </group>
      {skyline
        ? far.map((t, i) => (
            <group key={i} position={[t.x, 0, t.z]}>
              <ToonMesh shape="box" args={[t.w, t.h, 3]} color={i % 2 ? p.far : p.stoneDark} outlineWidth={0.14} boil={boil} position={[0, t.h / 2 - 1, 0]} />
              {Array.from({ length: 4 }, (_, k) =>
                random(`nwin-${i}-${k}`) > 0.4 ? <mesh key={k} geometry={plane} material={getFlatMaterial(p.window, 1)} position={[(random(`nwx-${i}-${k}`) - 0.5) * (t.w - 1), t.h - 2.2 - k * 1.6, 1.53]} scale={[0.5, 0.7, 1]} /> : null,
              )}
            </group>
          ))
        : null}
    </group>
  );
};

/** Flat ground with a grid (a lawn, a street). */
export const Ground: React.FC<{ color: string; line: string; boil?: number }> = ({ color, line }) => {
  const plane = usePlane();
  return (
    <group>
      <ToonMesh shape="box" args={[90, 0.4, 60]} color={color} outlineWidth={0} position={[0, -0.2, -10]} />
      {Array.from({ length: 16 }, (_, i) => -22 + i * 2).map((z) => (
        <mesh key={z} geometry={plane} material={getFlatMaterial(line, 0.6)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.011, z]} scale={[90, 0.07, 1]} />
      ))}
    </group>
  );
};

/** A small family house. `broken` opens the door and cracks a window. */
export const House: React.FC<{ position?: V3; palette: ComicPalette; broken?: boolean; boil?: number }> = ({ position, palette: p, broken = false, boil = 0 }) => {
  const plane = usePlane();
  const win = (x: number, crack: boolean) => (
    <group position={[x, 1.75, 2.02]}>
      <mesh geometry={plane} material={getFlatMaterial(INK, 1)} scale={[1.22, 1.22, 1]} />
      <mesh geometry={plane} material={getFlatMaterial(p.window, 1)} position={[0, 0, 0.005]} scale={[1.05, 1.05, 1]} />
      <mesh geometry={plane} material={getFlatMaterial(INK, 1)} position={[0, 0, 0.01]} scale={[0.06, 1.05, 1]} />
      <mesh geometry={plane} material={getFlatMaterial(INK, 1)} position={[0, 0, 0.01]} scale={[1.05, 0.06, 1]} />
      {crack ? <InkShape pts={starburst(0.1, -0.05, 0.14, 0.44, 9, "crack")} fill="#1C2260" ink={0.03} z={0.015} seed="crack" /> : null}
    </group>
  );
  return (
    <group position={position}>
      <ToonMesh shape="box" args={[6, 3.2, 4]} color="#9A8FD8" outlineWidth={0.05} boil={boil} position={[0, 1.6, 0]} />
      <ToonMesh shape="cone" args={[4.9, 2.4, 4]} color="#C4503C" outlineWidth={0.06} boil={boil} position={[0, 4.4, 0]} rotation={[0, Math.PI / 4, 0]} />
      <ToonMesh shape="box" args={[0.7, 1.6, 0.7]} color="#8A4A3A" outlineWidth={0.04} boil={boil} position={[1.6, 4.6, -0.4]} />
      {win(-1.9, broken)}
      {win(1.9, false)}
      {/* door: open and dark when broken into */}
      <mesh geometry={plane} material={getFlatMaterial(INK, 1)} position={[0, 1.1, 2.02]} scale={[1.3, 2.3, 1]} />
      <mesh geometry={plane} material={getFlatMaterial(broken ? "#1C2260" : "#7A4A2E", broken ? 0.8 : 1)} position={[0, 1.08, 2.025]} scale={[1.12, 2.15, 1]} />
      {broken ? (
        <group position={[0.56, 0, 2.03]} rotation={[0, -1.1, 0]}>
          <ToonMesh shape="box" args={[1.12, 2.15, 0.08]} color="#7A4A2E" outlineWidth={0.035} boil={boil} position={[0.56, 1.08, 0]} />
        </group>
      ) : null}
      <ToonMesh shape="box" args={[2.2, 0.25, 0.9]} color="#B0A4E6" outlineWidth={0.04} boil={boil} position={[0, 0.12, 2.45]} />
    </group>
  );
};

/** A police car. `lit` chooses which light is on (0 red, 1 blue). */
export const PoliceCar: React.FC<{ position?: V3; rotation?: V3; lit?: number; boil?: number }> = ({ position, rotation, lit = 0, boil = 0 }) => {
  const plane = usePlane();
  return (
    <group position={position} rotation={rotation}>
      <ToonMesh shape="box" args={[3.2, 0.62, 1.4]} color="#F2F2F8" outlineWidth={0.045} boil={boil} position={[0, 0.62, 0]} />
      <ToonMesh shape="box" args={[1.7, 0.56, 1.28]} color="#2A3A9C" outlineWidth={0.045} boil={boil} position={[-0.1, 1.2, 0]} />
      <mesh geometry={plane} material={getFlatMaterial("#BFE4FF", 1)} position={[-0.1, 1.22, 0.645]} scale={[1.4, 0.36, 1]} />
      <mesh geometry={plane} material={getFlatMaterial("#2A3A9C", 1)} position={[0, 0.62, 0.705]} scale={[3.2, 0.2, 1]} />
      {[-1.0, 1.0].map((x) =>
        [-0.66, 0.66].map((z) => <ToonMesh key={`${x}${z}`} shape="cylinder" args={[0.32, 0.32, 0.2, 12]} color="#1C2260" outlineWidth={0.03} position={[x, 0.32, z]} rotation={[Math.PI / 2, 0, 0]} />),
      )}
      <ToonMesh shape="box" args={[0.34, 0.2, 0.4]} color={lit === 0 ? "#FF5A4A" : "#7A2A3A"} outlineWidth={0.03} position={[-0.3, 1.58, 0]} />
      <ToonMesh shape="box" args={[0.34, 0.2, 0.4]} color={lit === 1 ? "#5A9BFF" : "#2A347A"} outlineWidth={0.03} position={[0.1, 1.58, 0]} />
    </group>
  );
};

export const Gravestone: React.FC<{ position?: V3; scale?: number; color?: string; boil?: number; flowers?: boolean }> = ({ position, scale = 1, color = "#B4BCE6", boil = 0, flowers = false }) => {
  const plane = usePlane();
  return (
    <group position={position} scale={scale}>
      <ToonMesh shape="box" args={[1.5, 0.2, 0.6]} color={mixHex(color, "#000000", 0.2)} outlineWidth={0.04} boil={boil} position={[0, 0.1, 0]} />
      <ToonMesh shape="box" args={[1.1, 1.2, 0.3]} color={color} outlineWidth={0.045} boil={boil} position={[0, 0.8, 0]} />
      <ToonMesh shape="cylinder" args={[0.55, 0.55, 0.3, 18]} color={color} outlineWidth={0.045} boil={boil} position={[0, 1.4, 0]} rotation={[Math.PI / 2, 0, 0]} />
      {[1.3, 1.05, 0.8].map((y, i) => (
        <mesh key={y} geometry={plane} material={getFlatMaterial(mixHex(color, "#000000", 0.45), 1)} position={[0, y, 0.156]} scale={[0.7 - i * 0.12, 0.07, 1]} />
      ))}
      {flowers
        ? [-0.3, 0, 0.3].map((x, i) => (
            <group key={x} position={[x, 0.2, 0.42]}>
              <ToonMesh shape="cylinder" args={[0.02, 0.02, 0.4, 5]} color="#2FA24A" outlineWidth={0.015} position={[0, 0.2, 0]} rotation={[0, 0, (i - 1) * 0.25]} />
              <ToonMesh shape="sphere" args={[0.11, 8, 6]} color={i === 1 ? "#FFFFFF" : RED_ACCENT} outlineWidth={0.025} position={[(1 - i) * 0.06, 0.44, 0]} />
            </group>
          ))
        : null}
    </group>
  );
};

export const BareTree: React.FC<{ position?: V3; scale?: number; color?: string }> = ({ position, scale = 1, color = "#2A2F7A" }) => (
  <group position={position} scale={scale}>
    <ToonMesh shape="cylinder" args={[0.16, 0.28, 3.4, 7]} color={color} outlineWidth={0.05} position={[0, 1.7, 0]} />
    {[
      [0.55, 3.3, 0.8, 1.9],
      [-0.6, 3.0, -0.9, 1.7],
      [0.2, 3.9, 0.3, 1.5],
      [-0.25, 3.7, -0.4, 1.2],
    ].map(([x, y, r, l], i) => (
      <ToonMesh key={i} shape="cylinder" args={[0.05, 0.1, l, 5]} color={color} outlineWidth={0.04} position={[x, y, 0]} rotation={[0, 0, -r]} />
    ))}
  </group>
);

// ------------------------------------------------------------------ small cards

/** A spider on its thread (flat card). The thread runs up from the body. */
export const Spider: React.FC<{ position?: V3; scale?: number; thread?: number; color?: string; frame?: number }> = ({ position, scale = 1, thread = 6, color = INK, frame = 0 }) => {
  const k = Math.sin(frame / 3) * 0.02;
  return (
    <group position={position} scale={scale}>
      <Ribbon pts={[[0, 0.1], [0, thread]]} width={0.012} color="#FFFFFF" z={-0.002} />
      {[-1, 1].map((s) =>
        [0, 1, 2, 3].map((i) => (
          <Ribbon key={`${s}${i}`} pts={smooth([[s * 0.04, 0.02 - i * 0.03], [s * (0.16 + i * 0.012), 0.12 - i * 0.07 + k * (i % 2 ? 1 : -1)], [s * (0.24 - i * 0.01), -0.02 - i * 0.09]], 1, false)} width={0.018} color={color} z={0.001} />
        )),
      )}
      <InkShape pts={ellipse(0, -0.06, 0.085, 0.11, 14)} fill={color} ink={0} z={0.002} />
      <InkShape pts={ellipse(0, 0.06, 0.055, 0.055, 12)} fill={color} ink={0} z={0.002} />
      <InkShape pts={[[0, -0.02], [0.03, -0.07], [0, -0.13], [-0.03, -0.07]]} fill={RED_ACCENT} ink={0} z={0.003} />
    </group>
  );
};

const limb = (len: number, w0: number, w1: number): Pt[] => smooth([[-w0, 0.02], [w0, 0.02], [w1, -len], [-w1, -len]], 2);
const THIGH = limb(0.56, 0.13, 0.1);
const SHIN = limb(0.56, 0.1, 0.07);
const FOOT: Pt[] = smooth([[-0.07, -0.5], [0.2, -0.52], [0.22, -0.6], [-0.07, -0.6]], 1);
const UPPER = limb(0.44, 0.1, 0.08);
const FORE = limb(0.44, 0.08, 0.06);
const TORSO_SIDE: Pt[] = smooth([[-0.2, 1.1], [0.2, 1.1], [0.26, 1.6], [0.2, 1.98], [-0.18, 1.98], [-0.26, 1.6]], 2);
const CAP_TOP: Pt[] = smooth([[-0.2, 2.28], [-0.17, 2.44], [0.05, 2.5], [0.2, 2.4], [0.36, 2.32], [0.36, 2.27]], 1);

export type RunnerProps = {
  frame?: number;
  position?: V3;
  scale?: number;
  /** +1 faces right, -1 faces left. */
  facing?: 1 | -1;
  /** Run cycle angle in radians (drive it from the distance covered). */
  phase?: number;
  /** 0 standing .. 1 full sprint. */
  run?: number;
  lean?: number;
  color?: string;
  /** Flat cap colour (omit for no cap). */
  cap?: string;
  /** A sack carried over the shoulder. */
  sack?: string;
  ink?: number;
  inkColor?: string;
  shadowColor?: string;
  name?: string;
};

/** A side-view figure in one flat colour with a real run cycle: the thief, a bystander, anyone we never show a face for. */
export const Runner: React.FC<RunnerProps> = ({ position = [0, 0, 0], scale = 1, facing = 1, phase = 0, run = 1, lean, color = "#232A6B", cap, sack, ink = 0.03, inkColor = INK, shadowColor, name = "runner" }) => {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const BACK = -0.01;
  const part = (zAbs: number, key: string) => ({ ink, inkColor, inkZ: BACK - zAbs, seed: `${name}-${key}` });
  const leg = (sign: number, z: number, key: string) => {
    const hip = run * 42 * s * sign + (1 - run) * 3 * sign;
    const knee = run * (18 + 62 * Math.max(0, -c * sign));
    return (
      <Joint at={[0, 1.14]} rot={hip} z={z}>
        <InkShape pts={THIGH} fill={color} {...part(z, `${key}t`)} />
        <Joint at={[0, -0.54]} rot={-knee} z={0.001}>
          <InkShape pts={SHIN} fill={color} {...part(z + 0.001, `${key}s`)} />
          <InkShape pts={FOOT} fill={color} {...part(z + 0.001, `${key}f`)} />
        </Joint>
      </Joint>
    );
  };
  const arm = (sign: number, z: number, key: string) => {
    const sh = run * -48 * s * sign + (1 - run) * 4 * sign;
    return (
      <Joint at={[0, 1.9]} rot={sh} z={z}>
        <InkShape pts={UPPER} fill={color} {...part(z, `${key}u`)} />
        <Joint at={[0, -0.42]} rot={run * 78 + (1 - run) * 8} z={0.001}>
          <InkShape pts={FORE} fill={color} {...part(z + 0.001, `${key}f`)} />
        </Joint>
      </Joint>
    );
  };
  const bob = run * 0.07 * Math.abs(c);
  return (
    <group position={position} scale={scale}>
      <BlobShadow radius={0.55} color={shadowColor} />
      <group position={[0, bob, 0]} scale={[facing, 1, 1]}>
        <group position={[0, 1.14, 0]} rotation={[0, 0, (-(lean ?? run * 14) * Math.PI) / 180]}>
          <group position={[0, -1.14, 0]}>
            {arm(-1, -0.004, "ab")}
            {leg(-1, -0.002, "lb")}
            {sack ? <InkShape pts={smooth([[-0.62, 1.2], [-0.3, 1.1], [-0.12, 1.5], [-0.2, 1.9], [-0.5, 1.95], [-0.72, 1.6]], 2)} fill={sack} ink={ink} inkColor={inkColor} z={-0.003} seed={`${name}-sack`} /> : null}
            <InkShape pts={TORSO_SIDE} fill={color} z={0} {...part(0, "torso")} />
            <InkShape pts={ellipse(0.03, 2.22, 0.19, 0.22, 18)} fill={color} z={0.002} {...part(0.002, "head")} />
            {cap ? <InkShape pts={CAP_TOP} fill={cap} ink={ink} inkColor={inkColor} z={0.004} seed={`${name}-cap`} /> : null}
            {leg(1, 0.004, "lf")}
            {arm(1, 0.006, "af")}
          </group>
        </group>
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ 2D overlays

export type BillProps = {
  /** Centre x and top y in px. */
  x: number;
  y: number;
  width?: number;
  /** 0..1: how much of the paper has rolled out. */
  unroll?: number;
  /** One entry per line: text, or null for a line that is still hidden. */
  items: (string | null)[];
  /** How many lines are printed so far (lines after this are not drawn yet). */
  shown?: number;
  /** Lines stamped PAID (0-based), each with a 0..1 stamp progress. */
  paid?: Record<number, number>;
  /** Line that glows red (0-based), and how strongly (0..1). */
  glow?: number;
  glowAmt?: number;
  rotate?: number;
  title?: string;
};

/** The running bill: a paper receipt with seven numbered lines. The device that counts the video down. */
export const Bill: React.FC<BillProps> = ({ x, y, width = 520, unroll = 1, items, shown = items.length, paid = {}, glow = -1, glowAmt = 0, rotate = 3, title = "THE BILL" }) => {
  const W = width;
  const head = W * 0.3;
  const row = W * 0.17;
  const H = head + row * items.length + W * 0.12;
  const vis = Math.max(W * 0.1, H * unroll);
  const teeth = 13;
  const tw = W / teeth;
  let d = `M0,0 L${W},0 L${W},${vis}`;
  for (let i = teeth - 1; i >= 0; i--) d += ` L${i * tw + tw / 2},${vis + tw * 0.55} L${i * tw},${vis}`;
  d += " Z";
  const clip = `billclip-${Math.round(x)}-${Math.round(y)}-${Math.round(W)}`;
  return (
    <div style={{ position: "absolute", left: x - W / 2, top: y, width: W, height: vis + 40, transform: `rotate(${rotate}deg)`, transformOrigin: "50% 0%" }}>
      <svg width={W + 40} height={vis + 60} viewBox={`-10 -10 ${W + 40} ${vis + 60}`} style={{ position: "absolute", left: -10, top: -10, overflow: "visible" }}>
        <defs>
          <clipPath id={clip}>
            <path d={d} />
          </clipPath>
        </defs>
        <path d={d} transform="translate(12,12)" fill={INK} />
        <path d={d} fill="#FFF8E6" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
        <g clipPath={`url(#${clip})`} fontFamily={COMIC_FONT}>
          <text x={W / 2} y={head * 0.52} textAnchor="middle" fontSize={W * 0.15} fill={INK} letterSpacing={W * 0.006}>
            {title}
          </text>
          <text x={W / 2} y={head * 0.82} textAnchor="middle" fontSize={W * 0.058} fill="#8A8470" letterSpacing={W * 0.004}>
            FOR BEING SPIDER-MAN
          </text>
          <line x1={W * 0.07} x2={W * 0.93} y1={head * 0.94} y2={head * 0.94} stroke={INK} strokeWidth={5} strokeDasharray="14 9" />
          {items.map((it, i) => {
            if (i >= shown) return null;
            const cy = head + row * (i + 0.6);
            const g = i === glow ? glowAmt : 0;
            const p = paid[i] ?? 0;
            return (
              <g key={i}>
                {g > 0 ? <rect x={W * 0.04} y={cy - row * 0.46} width={W * 0.92} height={row * 0.9} fill={RED_ACCENT} opacity={0.2 + 0.65 * g} /> : null}
                <text x={W * 0.09} y={cy + row * 0.22} fontSize={row * 0.66} fill={g > 0.5 ? "#FFFFFF" : RED_ACCENT}>
                  {i + 1}
                </text>
                {it ? (
                  <text x={W * 0.22} y={cy + row * 0.2} fontSize={row * 0.56} fill={INK} letterSpacing={W * 0.004}>
                    {it}
                  </text>
                ) : (
                  <>
                    <rect x={W * 0.22} y={cy - row * 0.22} width={W * (0.4 + 0.12 * random(`bill-${i}`))} height={row * 0.44} fill={g > 0.5 ? "#FFFFFF" : "#CFC8B4"} />
                    <text x={W * 0.86} y={cy + row * 0.2} textAnchor="middle" fontSize={row * 0.56} fill={g > 0.5 ? "#FFFFFF" : "#8A8470"}>
                      ?
                    </text>
                  </>
                )}
                {p > 0 ? (
                  <g transform={`translate(${W * 0.79},${cy}) rotate(-9) scale(${2.2 - 1.2 * Math.min(1, p)})`} opacity={Math.min(1, p * 2)}>
                    <rect x={-W * 0.15} y={-row * 0.34} width={W * 0.3} height={row * 0.68} fill="none" stroke={RED_ACCENT} strokeWidth={7} />
                    <text x={0} y={row * 0.2} textAnchor="middle" fontSize={row * 0.54} fill={RED_ACCENT}>
                      PAID
                    </text>
                  </g>
                ) : null}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
};

/** An old television frame around the whole picture, with a LIVE tag. `land` 0..1 pops it in. */
export const TVFrame: React.FC<{ land?: number; live?: boolean }> = ({ land = 1, live = true }) => {
  const wood = "#8A4A2E";
  const s = 1.25 - 0.25 * Math.min(1, land);
  return (
    <div style={{ position: "absolute", inset: 0, transform: `scale(${s})`, pointerEvents: "none" }}>
      {/* screen hole: a rounded window whose huge shadow is the cabinet */}
      <div style={{ position: "absolute", left: "4.5%", top: "7%", width: "74%", height: "86%", borderRadius: "9% / 14%", boxShadow: `0 0 0 9px ${INK}, 0 0 0 34px #3A2A1E, 0 0 0 43px ${INK}, 0 0 0 2000px ${wood}` }} />
      <div style={{ position: "absolute", left: "4.5%", top: "7%", width: "74%", height: "86%", borderRadius: "9% / 14%", background: "repeating-linear-gradient(0deg, rgba(11,10,18,0.10) 0px, rgba(11,10,18,0.10) 3px, transparent 3px, transparent 9px)" }} />
      {/* control panel on the right */}
      {[0.24, 0.46].map((t) => (
        <div key={t} style={{ position: "absolute", left: "85.5%", top: `${t * 100}%`, width: "8.5%", aspectRatio: "1", borderRadius: "50%", background: "#F2E3B0", border: `8px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}` }}>
          <div style={{ position: "absolute", left: "44%", top: "8%", width: "12%", height: "42%", background: INK }} />
        </div>
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} style={{ position: "absolute", left: "84.5%", top: `${72 + i * 3.6}%`, width: "10.5%", height: "1.4%", background: INK, borderRadius: 6 }} />
      ))}
      {live ? (
        <div style={{ position: "absolute", left: "63%", top: "11.5%", background: RED_ACCENT, color: "#FFFFFF", fontFamily: COMIC_FONT, fontSize: 54, letterSpacing: 4, padding: "2px 22px", border: `6px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, transform: "rotate(-4deg)" }}>● LIVE</div>
      ) : null}
    </div>
  );
};

/** Prison-bar shadows dropping over the picture. `drop` 0..1. */
export const Bars: React.FC<{ drop: number; count?: number; color?: string }> = ({ drop, count = 8, color = "rgba(11,10,18,0.78)" }) => (
  <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
    {Array.from({ length: count }, (_, i) => {
      const p = Math.max(0, Math.min(1, drop * 1.5 - (i / count) * 0.5));
      const e = 1 - (1 - p) ** 3;
      return <div key={i} style={{ position: "absolute", left: `${((i + 0.5) / count) * 100}%`, top: 0, width: "2.6%", height: `${e * 100}%`, marginLeft: "-1.3%", background: color }} />;
    })}
  </div>
);
