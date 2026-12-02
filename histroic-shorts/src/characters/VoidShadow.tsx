import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { InkShape, Ribbon } from "../comic3d/InkShape";
import { InkTube, V3 } from "../comic3d/InkTube";
import { getFlatMaterial, makeHullGeometry, makeOutlineMaterial } from "../comic3d/materials";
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
  /** Front-to-back thickness of the body relative to its width (keep it thin if a card stands close in front). */
  depth?: number;
  name?: string;
};

// body profile: radius at each height (a hunched, hooded mass)
const PROFILE: Pt[] = [[0.02, 0], [0.95, 0.02], [1.32, 1.2], [1.12, 2.5], [0.72, 3.3], [0.44, 3.9], [0.02, 4.15]];

/**
 * The Void: a towering living shadow. Unlike the hero cards it is a real 3D shape (a lathe body and
 * tube tendrils reaching out in every direction) so the camera can move around it. Base at the origin.
 */
export const VoidShadow: React.FC<VoidShadowProps> = ({ frame, fps, position = [0, 0, 0], scale = 1, rise = 1, color = "#07050F", rim = "#6A3FD0", eyeColor = RED_ACCENT, tendrils = 7, lash = 0, depth = 0.38, name = "void" }) => {
  const t = frame / fps;
  const step = Math.floor(frame / 4); // the mass re-shapes every 4 frames
  const body = useMemo(() => new THREE.LatheGeometry(smooth(PROFILE, 2, false).map(([r, y]) => new THREE.Vector2(Math.max(0.01, r), y)), 40), []);
  const hull = useMemo(() => makeHullGeometry(body), [body]);
  const outline = useMemo(() => makeOutlineMaterial(rim), [rim]);
  useEffect(() => () => { body.dispose(); hull.dispose(); }, [body, hull]);
  useEffect(() => () => outline.dispose(), [outline]);
  outline.uniforms.uWidth.value = 0.075 * scale;
  outline.uniforms.uBoil.value = Math.floor(frame / 3);
  const wob = 1 + srand(`${name}-w-${step}`) * 0.025;
  const r = Math.max(0.05, rise);
  return (
    <group position={position} scale={scale}>
      <group scale={[wob * 0.82, r, depth]}>
        <mesh geometry={body} material={getFlatMaterial(color, 1)} />
        <mesh geometry={hull} material={outline} />
      </group>
      {Array.from({ length: tendrils }, (_, i) => {
        // spread around the body; low ones lean forward/back, so they separate in depth as the camera moves
        const az = (i / tendrils) * Math.PI * 2 + 0.4;
        const side = Math.cos(az) >= 0 ? 1 : -1;
        const fwd = Math.sin(az);
        const baseY = (0.9 + (i % 4) * 0.72) * r;
        const len = (1.5 + 0.5 * Math.abs(srand(`${name}-len-${i}`))) * r * (1 + lash * 0.9);
        const ph = t * 2.2 + i * 1.7 + lash * 2.4;
        const pts: V3[] = Array.from({ length: 9 }, (_, j) => {
          const u = j / 8;
          return [side * (0.7 + u * len), baseY + Math.sin(ph + u * 3.2) * (0.32 + lash * 0.5) * u + u * 0.7 * (i % 2 === 0 ? 1 : -0.4), (fwd > 0 ? fwd * (depth * 0.9 + u * 0.3) : fwd * (depth * 0.9 + u * len * 0.55)) + Math.cos(ph * 0.7 + u * 2.5) * 0.1 * u];
        });
        return <InkTube key={i} pts={pts} radius={(u) => 0.2 * (1 - u) + 0.025} color={color} outlineColor={rim} outlineWidth={0.06 * scale} radial={6} />;
      })}
      <group position={[0, 0, depth + 0.04]}>
        {[-1, 1].map((s) => (
          <InkShape key={s} pts={[[0.14 * s, 3.3 * r], [0.5 * s, 3.52 * r], [0.46 * s, 3.3 * r], [0.2 * s, 3.2 * r]]} fill={eyeColor} ink={0} />
        ))}
        <Ribbon pts={Array.from({ length: 9 }, (_, i) => [-0.4 + i * 0.1, 2.95 * r + (i % 2 === 0 ? 0.05 : -0.05)] as Pt)} width={0.035} color={eyeColor} />
      </group>
    </group>
  );
};
