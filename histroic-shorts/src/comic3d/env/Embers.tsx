import React, { useMemo } from "react";
import { random } from "remotion";
import * as THREE from "three";
import { getFlatMaterial } from "../materials";

export type EmbersProps = {
  /** Raw frame and fps (embers drift smoothly). */
  frame: number;
  fps: number;
  count?: number;
  color?: string;
  /** Box they float in: [width, height, depth], centred on x and z, starting at y = 0. */
  area?: [number, number, number];
  center?: [number, number];
  size?: number;
  seed?: string;
};

/** Sparks drifting up through the scene at different depths: a cheap, strong depth cue when the camera moves. */
export const Embers: React.FC<EmbersProps> = ({ frame, fps, count = 40, color = "#B6FF5C", area = [9, 9, 11], center = [0, 1.2], size = 0.05, seed = "ember" }) => {
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const t = frame / fps;
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const r = (k: string) => random(`${seed}-${k}-${i}`);
        const speed = 0.35 + r("s") * 0.6;
        const y = (r("y") * area[1] + t * speed) % area[1];
        const x = center[0] + (r("x") - 0.5) * area[0] + Math.sin(t * (0.6 + r("w")) + i) * 0.18;
        const z = center[1] + (r("z") - 0.5) * area[2];
        const s = size * (0.6 + r("k") * 0.9) * (0.5 + 0.5 * Math.sin((y / area[1]) * Math.PI)); // fade in and out by shrinking
        return <mesh key={i} geometry={plane} material={getFlatMaterial(i % 5 === 0 ? "#FFFFD8" : color, 1)} position={[x, y, z]} rotation={[0, 0, Math.PI / 4]} scale={[s, s, 1]} />;
      })}
    </>
  );
};
