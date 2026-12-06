import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { getFlatMaterial } from "./materials";
import { INK } from "./palette";
import { Pt } from "./shapes";
import { srand } from "./timing";

const ribbonGeometry = (pts: Pt[], width: number | ((t: number) => number), closed: boolean, boil: number, boilAmp: number, seed: string) => {
  const n = pts.length;
  const p = pts.map(([x, y], i) => [x + srand(`${seed}-${boil}-x${i}`) * boilAmp, y + srand(`${seed}-${boil}-y${i}`) * boilAmp] as Pt);
  const pos = new Float32Array(n * 2 * 3);
  for (let i = 0; i < n; i++) {
    const prev = p[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const next = p[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let tx = next[0] - prev[0];
    let ty = next[1] - prev[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const w = (typeof width === "function" ? width(n > 1 ? i / (n - 1) : 0) : width) / 2;
    pos.set([p[i][0] - ty * w, p[i][1] + tx * w, 0, p[i][0] + ty * w, p[i][1] - tx * w, 0], i * 6);
  }
  const idx: number[] = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = ((i + 1) % n) * 2;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
};

const useDisposable = <T extends THREE.BufferGeometry>(make: () => T, deps: React.DependencyList) => {
  const g = useMemo(make, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => g.dispose(), [g]);
  return g;
};

export type RibbonProps = {
  pts: Pt[];
  /** Line width in world units, or a function of 0..1 along the line for tapering. */
  width: number | ((t: number) => number);
  color?: string;
  closed?: boolean;
  /** Boil seed: pass boilStep(frame) so the line wobbles every 3 frames. */
  boil?: number;
  /** Wobble amplitude in world units (about 1-2 px on screen). */
  boilAmp?: number;
  shade?: number;
  z?: number;
  seed?: string;
};

/** A flat stroke (ink line, lightning core, speed streak) drawn as a ribbon in the card plane. */
export const Ribbon: React.FC<RibbonProps> = ({ pts, width, color = INK, closed = false, boil = 0, boilAmp = 0, shade = 1, z = 0, seed = "rib" }) => {
  const key = pts.map((p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`).join(";");
  const g = useDisposable(() => ribbonGeometry(pts, width, closed, boil, boilAmp, seed), [key, closed, boil, boilAmp, seed, typeof width === "number" ? width : "fn"]);
  return <mesh geometry={g} material={getFlatMaterial(color, shade)} position={[0, 0, z]} />;
};

export type InkShapeProps = {
  /** Outline points in the card plane (x right, y up), any winding. */
  pts: Pt[];
  fill: string;
  /** Ink outline width in world units. 0 = no outline. */
  ink?: number;
  inkColor?: string;
  /** Boil seed: pass boilStep(frame). */
  boil?: number;
  boilAmp?: number;
  /** 1 = clean flat colour, lower = halftone dots over this shape (use for drawn shadow shapes). */
  shade?: number;
  /** Layer offset toward the camera. Keep layers ~0.004 apart. */
  z?: number;
  /**
   * Where the outline sits relative to the fill. Default: just in front (each shape has its own outline).
   * Give a negative value to push it BEHIND the whole character: overlapping parts then share one
   * continuous outline, with no lines at the joints. The line is doubled so the visible half keeps its width.
   */
  inkZ?: number;
  seed?: string;
};

/** A filled 2D shape with a boiling ink outline: the building block of every character card. */
export const InkShape: React.FC<InkShapeProps> = ({ pts, fill, ink = 0.03, inkColor = INK, boil = 0, boilAmp = 0.006, shade = 1, z = 0, inkZ = 0.0015, seed = "ink" }) => {
  const key = pts.map((p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`).join(";");
  const fillGeo = useDisposable(() => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))), [key]);
  const lineGeo = useDisposable(() => (ink > 0 ? ribbonGeometry(pts, inkZ < 0 ? ink * 2 : ink, true, boil, boilAmp, seed) : new THREE.BufferGeometry()), [key, ink, boil, boilAmp, seed, inkZ < 0]);
  return (
    <group position={[0, 0, z]}>
      <mesh geometry={fillGeo} material={getFlatMaterial(fill, shade)} />
      {ink > 0 ? <mesh geometry={lineGeo} material={getFlatMaterial(inkColor, 1)} position={[0, 0, inkZ]} /> : null}
    </group>
  );
};

/** Small dark ellipse under a character's feet (lies on the ground, gets halftone dots). */
export const BlobShadow: React.FC<{ radius?: number; color?: string; shade?: number; y?: number; squash?: number }> = ({
  radius = 0.6,
  color = "#2C2850",
  shade = 0.35,
  y = 0.02,
  squash = 0.45,
}) => {
  const g = useDisposable(() => new THREE.CircleGeometry(1, 28), []);
  return <mesh geometry={g} material={getFlatMaterial(color, shade)} rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} scale={[radius, radius * squash, 1]} />;
};
