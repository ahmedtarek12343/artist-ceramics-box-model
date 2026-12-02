import React from "react";
import { random } from "remotion";
import { InkShape, Ribbon } from "../comic3d/InkShape";
import { RED_ACCENT } from "../comic3d/palette";
import { ellipse, Pt, rect, smooth } from "../comic3d/shapes";
import { ToonMesh } from "../comic3d/ToonMesh";

export type TrackerPhoneProps = {
  /** Sample frame (on twos). */
  frame: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  /** What the screen shows. */
  mode: "locked" | "credits" | "map" | "space";
  /** 0..1 the tracked dot is on screen (pops in). */
  dot?: number;
  /** space mode: 0..1 how far the dot has flown from Earth toward the far corner. */
  fly?: number;
  boil?: number;
};

const W = 0.86;
const H = 1.66;

/** A phone with a tracker app on it: locked teaser, rolling credits, a city map with a blip, or the blip lost in space. */
export const TrackerPhone: React.FC<TrackerPhoneProps> = ({ frame, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, mode, dot = 1, fly = 0, boil = 0 }) => {
  const pulse = (frame % 16) / 16;
  const blip = (x: number, y: number, z: number, big = 1) => (
    <group position={[x, y, z]} scale={Math.max(0.001, dot)}>
      {[0, 0.5].map((o) => {
        const u = (pulse + o) % 1;
        return <Ribbon key={o} pts={ellipse(0, 0, 0.05 + 0.2 * u, 0.05 + 0.2 * u, 22)} closed width={0.016 * (1 - u) + 0.003} color={RED_ACCENT} z={0.001} />;
      })}
      <InkShape pts={ellipse(0, 0, 0.05 * big, 0.05 * big, 16)} fill={RED_ACCENT} ink={0.016} z={0.002} boil={boil} seed="blip" />
    </group>
  );
  const screen = (fill: string) => <InkShape pts={rect(-W / 2, -H / 2, W / 2, H / 2)} fill={fill} ink={0.02} seed="scr" />;
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <ToonMesh shape="box" args={[1.0, 1.9, 0.09]} color="#2A2752" outlineWidth={0.035} boil={boil} />
      <group position={[0, 0, 0.05]}>
        {mode === "locked" ? (
          <>
            {screen("#3B4FD0")}
            {[-0.5, -0.17, 0.17, 0.5].map((y) => (
              <Ribbon key={y} pts={[[-W / 2 + 0.03, y], [W / 2 - 0.03, y]]} width={0.012} color="#5C70F0" z={0.001} />
            ))}
            {[-0.2, 0.2].map((x) => (
              <Ribbon key={x} pts={[[x, -H / 2 + 0.03], [x, H / 2 - 0.03]]} width={0.012} color="#5C70F0" z={0.001} />
            ))}
            {blip(0.05, 0.1, 0.002, 1.2)}
          </>
        ) : null}
        {mode === "credits" ? (
          <>
            {screen("#22206A")}
            {Array.from({ length: 12 }, (_, i) => {
              const y = ((i * 0.2 + frame * 0.018) % 2.0) - 1.0;
              if (Math.abs(y) > H / 2 - 0.08) return null;
              const wd = 0.18 + 0.4 * random(`cr-${i}`);
              return <Ribbon key={i} pts={[[-wd / 2, y], [wd / 2, y]]} width={i % 4 === 0 ? 0.05 : 0.028} color={i % 4 === 0 ? "#FFE46A" : "#E8E4FF"} z={0.001} />;
            })}
          </>
        ) : null}
        {mode === "map" ? (
          <>
            {screen("#EFE6C6")}
            <InkShape pts={smooth([[0.2, -H / 2 + 0.02], [W / 2 - 0.02, -H / 2 + 0.02], [W / 2 - 0.02, H / 2 - 0.02], [0.3, H / 2 - 0.02], [0.22, 0.3], [0.32, -0.2]], 1)} fill="#6FB8E8" ink={0} z={0.001} />
            <InkShape pts={rect(-0.32, 0.25, -0.08, 0.62)} fill="#7FCC6A" ink={0} z={0.001} />
            {[-0.62, -0.38, -0.14, 0.1, 0.34, 0.58].map((y) => (
              <Ribbon key={y} pts={[[-W / 2 + 0.02, y], [0.22, y + 0.05]]} width={0.022} color="#FFFFFF" z={0.0015} />
            ))}
            {[-0.34, -0.2, -0.06, 0.08].map((x) => (
              <Ribbon key={x} pts={[[x, -H / 2 + 0.02], [x + 0.06, H / 2 - 0.02]]} width={0.022} color="#FFFFFF" z={0.0015} />
            ))}
            {blip(-0.12, -0.02, 0.002, 1.1)}
          </>
        ) : null}
        {mode === "space" ? (
          <>
            {screen("#2A2A9A")}
            {Array.from({ length: 26 }, (_, i) => (
              <InkShape key={i} pts={ellipse((random(`sx-${i}`) - 0.5) * (W - 0.1), (random(`sy-${i}`) - 0.5) * (H - 0.1), 0.008 + 0.01 * random(`sr-${i}`), 0.008 + 0.01 * random(`sr-${i}`), 6)} fill="#FFFFFF" ink={0} z={0.001} />
            ))}
            {/* Earth, small, bottom-left */}
            <group position={[-0.22, -0.52, 0.0015]}>
              <InkShape pts={ellipse(0, 0, 0.17, 0.17, 26)} fill="#4FA8F0" ink={0.018} seed="earth" boil={boil} />
              <InkShape pts={smooth([[-0.1, 0.02], [-0.02, 0.1], [0.06, 0.04], [0.0, -0.04], [-0.07, -0.06]], 2)} fill="#6FD06A" ink={0} z={0.001} />
              <InkShape pts={smooth([[0.04, -0.06], [0.11, -0.02], [0.09, -0.1]], 1)} fill="#6FD06A" ink={0} z={0.001} />
            </group>
            {/* dashed trail from Earth to the blip */}
            {Array.from({ length: 9 }, (_, i) => {
              const u = (i + 0.5) / 9;
              if (u > fly) return null;
              const a: Pt = [-0.22 + (0.48 * u), -0.52 + (1.08 * u)];
              const b: Pt = [-0.22 + 0.48 * (u + 0.05), -0.52 + 1.08 * (u + 0.05)];
              return <Ribbon key={i} pts={[a, b]} width={0.018} color="#FF8A8A" z={0.002} />;
            })}
            {blip(-0.22 + 0.48 * fly, -0.52 + 1.08 * fly, 0.003, 1.2)}
          </>
        ) : null}
      </group>
    </group>
  );
};

export type CinemaSetProps = { frame: number; boil?: number; outline?: number };

/** A small cinema: a tall glowing screen with rolling credits, red curtains and two rows of seats. Screen faces +z. */
export const CinemaSet: React.FC<CinemaSetProps> = ({ frame, boil = 0, outline = 0.05 }) => {
  const SW = 1.55;
  const SH = 2.2;
  const CY = 3.5;
  return (
    <group>
      <group position={[0, 6, -7]}>
        <InkShape pts={rect(-30, -14, 30, 14)} fill="#7A48D0" ink={0} shade={0.85} />
      </group>
      <ToonMesh shape="box" args={[30, 0.6, 22]} color="#8C5AD8" outlineWidth={outline} boil={boil} position={[0, -0.3, 0]} />
      <ToonMesh shape="box" args={[SW * 2 + 0.4, SH * 2 + 0.4, 0.25]} color="#F2EEDC" outlineWidth={outline} boil={boil} position={[0, CY, -6.2]} />
      <group position={[0, CY, -6.05]}>
        <InkShape pts={rect(-SW, -SH, SW, SH)} fill="#2B2A8C" ink={0.05} seed="cine" />
        {Array.from({ length: 14 }, (_, i) => {
          const y = ((i * 0.36 + frame * 0.04) % (SH * 2 + 0.4)) - SH - 0.2;
          if (Math.abs(y) > SH - 0.15) return null;
          const big = i % 4 === 0;
          const wd = big ? 1.5 + 0.7 * random(`cw-${i}`) : 0.7 + 1.1 * random(`cw-${i}`);
          return <Ribbon key={i} pts={[[-wd / 2, y], [wd / 2, y]]} width={big ? 0.17 : 0.09} color={big ? "#FFE46A" : "#E8E4FF"} z={0.002} />;
        })}
      </group>
      {[-1, 1].map((s) => (
        <ToonMesh key={s} shape="box" args={[1.3, 12, 0.5]} color="#D8324A" outlineWidth={outline} boil={boil} position={[2.75 * s, 5.5, -5.9]} />
      ))}
      <ToonMesh shape="box" args={[8, 1.1, 0.6]} color="#B02A44" outlineWidth={outline} boil={boil} position={[0, 6.6, -5.8]} />
      {[-2.6, -0.6].map((z, r) =>
        [-1.6, -0.55, 0.5, 1.55].map((x, k) => (
          <group key={`${z}${x}`} position={[x + (r ? 0.5 : 0), 0, z]}>
            <ToonMesh shape="box" args={[0.86, 1.1, 0.16]} color={r ? "#D8324A" : "#B02A44"} outlineWidth={outline} boil={boil} position={[0, 0.75, 0]} />
            {(k + r) % 2 === 0 ? (
              <group position={[0, 1.5, 0.02]}>
                <InkShape pts={ellipse(0, 0, 0.22, 0.26, 16)} fill={["#3F7BF0", "#F2B632", "#35B86B", "#E86AA8"][(k + r * 2) % 4]} ink={0.03} boil={boil} seed={`aud${k}${r}`} />
              </group>
            ) : null}
          </group>
        )),
      )}
    </group>
  );
};
