import React from "react";
import { Ribbon } from "./InkShape";
import { INK } from "./palette";
import { bolt, Pt } from "./shapes";
import { random } from "remotion";

export type LightningProps = {
  from: Pt;
  to: Pt;
  /** Change this to re-draw the bolt (pass onTwos(frame) for crackle). */
  seed: string | number;
  color?: string;
  coreColor?: string;
  /** Width of the coloured stroke in world units. */
  width?: number;
  segments?: number;
  /** Zig-zag amount as a fraction of the bolt length. */
  jag?: number;
  branches?: number;
  z?: number;
};

/** A comic lightning bolt in the card plane: ink outline, flat colour, white-hot core, optional forks. */
export const Lightning: React.FC<LightningProps> = ({ from, to, seed, color = "#FFC81E", coreColor = "#FFFBE0", width = 0.09, segments = 7, jag = 0.12, branches = 1, z = 0 }) => {
  const main = bolt(from, to, segments, jag, `${seed}-m`);
  const taper = (w: number) => (t: number) => w * (1 - 0.65 * t);
  const forks = Array.from({ length: branches }, (_, b) => {
    const i = 1 + Math.floor(random(`${seed}-f${b}`) * (segments - 2));
    const a = main[i];
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const side = random(`${seed}-s${b}`) > 0.5 ? 1 : -1;
    const end: Pt = [a[0] + dx * 0.3 - dy * 0.35 * side, a[1] + dy * 0.3 + dx * 0.35 * side];
    return bolt(a, end, 4, 0.16, `${seed}-b${b}`);
  });
  return (
    <group position={[0, 0, z]}>
      {[main, ...forks].map((pts, i) => {
        const w = i === 0 ? width : width * 0.55;
        return (
          <group key={i}>
            <Ribbon pts={pts} width={taper(w * 2.3)} color={INK} z={0} />
            <Ribbon pts={pts} width={taper(w * 1.25)} color={color} z={0.003} />
            <Ribbon pts={pts} width={taper(w * 0.45)} color={coreColor} z={0.006} />
          </group>
        );
      })}
    </group>
  );
};
