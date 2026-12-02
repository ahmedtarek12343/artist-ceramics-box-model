import React, { useEffect, useMemo } from "react";
import { random } from "remotion";
import * as THREE from "three";
import { getFlatMaterial, makeOutlineMaterial } from "./materials";
import { INK } from "./palette";

export type V3 = [number, number, number];

/** A tube along a polyline whose radius changes along its length (tendrils, 3D lightning, ropes). */
export const taperedTube = (pts: V3[], radius: (t: number) => number, radial = 6) => {
  const n = pts.length;
  const P = pts.map((p) => new THREE.Vector3(...p));
  const pos: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const T = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    T.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize();
    N.crossVectors(T, Math.abs(T.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : up).normalize();
    B.crossVectors(T, N).normalize();
    const r = Math.max(0.001, radius(n > 1 ? i / (n - 1) : 0));
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      pos.push(P[i].x + (Math.cos(a) * N.x + Math.sin(a) * B.x) * r, P[i].y + (Math.cos(a) * N.y + Math.sin(a) * B.y) * r, P[i].z + (Math.cos(a) * N.z + Math.sin(a) * B.z) * r);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      idx.push(a, a + radial, b, b, a + radial, b + radial);
    }
  }
  // end caps
  const c0 = pos.length / 3;
  pos.push(P[0].x, P[0].y, P[0].z, P[n - 1].x, P[n - 1].y, P[n - 1].z);
  for (let j = 0; j < radial; j++) {
    idx.push(c0, j, (j + 1) % radial);
    idx.push(c0 + 1, (n - 1) * radial + ((j + 1) % radial), (n - 1) * radial + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

export type InkTubeProps = {
  pts: V3[];
  /** Radius in world units, or a function of 0..1 along the tube. */
  radius: number | ((t: number) => number);
  color: string;
  /** 1 = clean flat colour, lower = halftone dots. */
  shade?: number;
  outlineWidth?: number;
  outlineColor?: string;
  boil?: number;
  radial?: number;
};

/** A real 3D tube with a flat colour and an inverted-hull ink outline. Rebuilt whenever its points change. */
export const InkTube: React.FC<InkTubeProps> = ({ pts, radius, color, shade = 1, outlineWidth = 0.04, outlineColor = INK, boil = 0, radial = 6 }) => {
  const key = pts.map((p) => p.map((v) => v.toFixed(3)).join(",")).join(";");
  const geo = useMemo(() => taperedTube(pts, typeof radius === "function" ? radius : () => radius, radial), [key, radial, typeof radius === "number" ? radius : "fn"]); // eslint-disable-line react-hooks/exhaustive-deps
  const outline = useMemo(() => makeOutlineMaterial(outlineColor), [outlineColor]);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => () => outline.dispose(), [outline]);
  outline.uniforms.uWidth.value = outlineWidth;
  outline.uniforms.uBoil.value = boil;
  return (
    <>
      <mesh geometry={geo} material={getFlatMaterial(color, shade)} />
      {outlineWidth > 0 ? <mesh geometry={geo} material={outline} /> : null}
    </>
  );
};

export type Bolt3DProps = {
  from: V3;
  to: V3;
  /** Change to redraw the bolt (pass onTwos(frame) for crackle). */
  seed: string | number;
  color?: string;
  radius?: number;
  segments?: number;
  /** Zig-zag amount as a fraction of the bolt length. */
  jag?: number;
  outlineWidth?: number;
};

/** A lightning bolt that really travels through the 3D world (jagged tapered tube with an ink outline). */
export const Bolt3D: React.FC<Bolt3DProps> = ({ from, to, seed, color = "#7DFF5A", radius = 0.09, segments = 9, jag = 0.07, outlineWidth = 0.035 }) => {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const pts: V3[] = Array.from({ length: segments + 1 }, (_, i) => {
    const t = i / segments;
    const k = i === 0 || i === segments ? 0 : jag * len;
    const r = (a: string) => (random(`${seed}-${a}-${i}`) - 0.5) * 2 * k;
    return [from[0] + (to[0] - from[0]) * t + r("x"), from[1] + (to[1] - from[1]) * t + r("y"), from[2] + (to[2] - from[2]) * t + r("z") * 0.5];
  });
  return <InkTube pts={pts} radius={(t) => radius * (1 - 0.45 * t)} color={color} outlineWidth={outlineWidth} radial={5} />;
};
