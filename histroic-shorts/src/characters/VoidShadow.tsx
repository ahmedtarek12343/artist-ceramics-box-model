import React from "react";
import { InkShape, Ribbon } from "../comic3d/InkShape";
import { RED_ACCENT } from "../comic3d/palette";
import { Pt, smooth } from "../comic3d/shapes";
import { srand } from "../comic3d/timing";

export type VoidShadowProps = {
  /** Sample time: pass onTwos(frame). */
  frame: number;
  fps: number;
  position?: [number, number, number];
  scale?: number;
  /** 0..1 how far the shadow has risen / unfurled. */
  rise?: number;
  color?: string;
  /** Rim-light outline colour so the shadow reads against a dark sky. */
  rim?: string;
  eyeColor?: string;
  tendrils?: number;
  /** 0..1 tendril lash: they whip outward and grow (use a spring on an impact word). */
  lash?: number;
  name?: string;
};

/** The Void: a towering living shadow with burning eyes and writhing tendrils. Base at the origin. */
export const VoidShadow: React.FC<VoidShadowProps> = ({ frame, fps, position = [0, 0, 0], scale = 1, rise = 1, color = "#07050F", rim = "#6A3FD0", eyeColor = RED_ACCENT, tendrils = 7, lash = 0, name = "void" }) => {
  const t = frame / fps;
  const step = Math.floor(frame / 4); // the mass re-shapes every 4 frames
  const wob = (i: number, a: number) => srand(`${name}-w-${i}-${step}`) * a;
  const body: Pt[] = smooth(
    [[-0.95, 0], [-1.35 + wob(1, 0.1), 1.2], [-1.15 + wob(2, 0.12), 2.5], [-0.7 + wob(3, 0.1), 3.3], [-0.42, 3.9 + wob(4, 0.08)], [0, 4.15 + wob(5, 0.06)], [0.42, 3.9 + wob(6, 0.08)], [0.7 + wob(7, 0.1), 3.3], [1.15 + wob(8, 0.12), 2.5], [1.35 + wob(9, 0.1), 1.2], [0.95, 0]].map(
      ([x, y]) => [x, y * rise] as Pt,
    ),
    2,
  );
  return (
    <group position={position} scale={scale}>
      {Array.from({ length: tendrils }, (_, i) => {
        const side = i % 2 === 0 ? 1 : -1;
        const k = Math.floor(i / 2);
        const baseY = (1.0 + k * 0.75) * rise;
        const len = (1.5 + 0.5 * Math.abs(srand(`${name}-len-${i}`))) * rise * (1 + lash * 0.9);
        const ph = t * 2.2 + i * 1.7 + lash * 2.4;
        const pts: Pt[] = smooth(
          Array.from({ length: 6 }, (_, j) => {
            const u = j / 5;
            return [side * (1.0 + u * len), baseY + Math.sin(ph + u * 3.2) * (0.32 + lash * 0.5) * u + u * 0.7 * (k % 2 === 0 ? 1 : -0.4)] as Pt;
          }),
          2,
          false,
        );
        return (
          <group key={i}>
            <Ribbon pts={pts} width={(u) => 0.34 * (1 - u) + 0.17} color={rim} z={-0.008} />
            <Ribbon pts={pts} width={(u) => 0.34 * (1 - u) + 0.03} color={color} z={-0.004} />
          </group>
        );
      })}
      <InkShape pts={body} fill={color} ink={0.07} inkColor={rim} boil={Math.floor(frame / 3)} seed={`${name}-rim`} />
      {[-1, 1].map((s) => (
        <InkShape
          key={s}
          pts={[[0.14 * s, 3.3 * rise], [0.5 * s, 3.52 * rise], [0.46 * s, 3.3 * rise], [0.2 * s, 3.2 * rise]]}
          fill={eyeColor}
          ink={0}
          z={0.004}
        />
      ))}
      <Ribbon
        pts={Array.from({ length: 9 }, (_, i) => [-0.4 + i * 0.1, 2.95 * rise + (i % 2 === 0 ? 0.05 : -0.05)] as Pt)}
        width={0.035}
        color={eyeColor}
        z={0.004}
      />
    </group>
  );
};
