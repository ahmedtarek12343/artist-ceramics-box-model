import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { getToonMaterial, makeHullGeometry, makeOutlineMaterial } from "./materials";
import { INK } from "./palette";

export type ToonMeshProps = {
  /** Either pass a ready geometry, or a primitive `shape` + `args`. */
  geometry?: THREE.BufferGeometry;
  shape?: "box" | "cylinder" | "cone" | "sphere";
  args?: number[];
  color: string;
  /** Ink outline thickness in world units (so nearer objects get visibly thicker lines). 0 = none. */
  outlineWidth?: number;
  outlineColor?: string;
  /** Boil seed: pass boilStep(frame) so outlines wobble every 3 frames. */
  boil?: number;
  /** Wobble strength as a fraction of the outline width. */
  boilAmp?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number] | number;
};

const build = (shape: ToonMeshProps["shape"], a: number[]) => {
  switch (shape) {
    case "cylinder":
      return new THREE.CylinderGeometry(a[0] ?? 1, a[1] ?? 1, a[2] ?? 1, a[3] ?? 10);
    case "cone":
      return new THREE.ConeGeometry(a[0] ?? 1, a[1] ?? 1, a[2] ?? 8);
    case "sphere":
      return new THREE.SphereGeometry(a[0] ?? 1, a[1] ?? 12, a[2] ?? 8);
    default:
      return new THREE.BoxGeometry(a[0] ?? 1, a[1] ?? 1, a[2] ?? 1);
  }
};

/**
 * A cel-shaded 3D object: MeshToonMaterial (hard 3-step gradient) plus an inverted-hull ink outline.
 */
export const ToonMesh: React.FC<ToonMeshProps> = ({
  geometry,
  shape = "box",
  args = [],
  color,
  outlineWidth = 0.05,
  outlineColor = INK,
  boil = 0,
  boilAmp = 0.25,
  position,
  rotation,
  scale,
}) => {
  const argKey = args.join(",");
  const geo = useMemo(() => geometry ?? build(shape, args), [geometry, shape, argKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const hull = useMemo(() => makeHullGeometry(geo), [geo]);
  const outline = useMemo(() => makeOutlineMaterial(outlineColor), [outlineColor]);
  useEffect(
    () => () => {
      if (!geometry) geo.dispose();
      hull.dispose();
      outline.dispose();
    },
    [geo, hull, outline, geometry],
  );
  outline.uniforms.uWidth.value = outlineWidth;
  outline.uniforms.uBoil.value = boil;
  outline.uniforms.uBoilAmp.value = boilAmp;
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={geo} material={getToonMaterial(color)} />
      {outlineWidth > 0 ? <mesh geometry={hull} material={outline} /> : null}
    </group>
  );
};
