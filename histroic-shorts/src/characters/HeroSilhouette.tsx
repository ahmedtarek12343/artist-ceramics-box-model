import React from "react";
import { BlobShadow, InkShape } from "../comic3d/InkShape";
import { ellipse, mirror, Pt, smooth } from "../comic3d/shapes";
import { boilStep } from "../comic3d/timing";
import { idle } from "./rig";

// normal hero proportions, drawn as one flat shape per part
const BODY = smooth([[-0.46, 1.93], [-0.2, 2.02], [0.2, 2.02], [0.46, 1.93], [0.38, 1.55], [0.27, 1.2], [0.27, 0.6], [0.2, 0], [0.04, 0], [0.02, 1.02], [-0.02, 1.02], [-0.04, 0], [-0.2, 0], [-0.27, 0.6], [-0.27, 1.2], [-0.38, 1.55]], 2);
const ARM = smooth([[0.36, 1.98], [0.56, 1.9], [0.6, 1.4], [0.56, 1.0], [0.44, 1.0], [0.44, 1.5]], 2);
const CAPE = smooth([[-0.44, 1.98], [0.44, 1.98], [0.7, 0.2], [0, 0.34], [-0.7, 0.2]], 2);
const WING: Pt[] = smooth([[0.14, 2.42], [0.34, 2.62], [0.22, 2.3]], 1);
const HORN: Pt[] = smooth([[0.1, 2.48], [0.2, 2.72], [0.02, 2.5]], 1);

export type HeroSilhouetteProps = {
  frame: number;
  fps: number;
  position?: [number, number, number];
  scale?: number;
  color?: string;
  /** Different outlines so a group reads as different people. */
  variant?: "cape" | "wings" | "horns" | "plain";
  lean?: number;
  ink?: number;
  shadowColor?: string;
  name?: string;
};

/** A generic hero as a flat single-colour figure (nobody in particular): for crowds, line-ups and "the others". */
export const HeroSilhouette: React.FC<HeroSilhouetteProps> = ({ frame, fps, position = [0, 0, 0], scale = 1, color = "#3B3F8C", variant = "plain", lean = 0, ink = 0.04, shadowColor, name = "hero" }) => {
  const id = idle(name, frame, fps);
  const boil = boilStep(frame);
  const sh = (s: string) => ({ ink, boil, seed: `${name}-${s}` });
  return (
    <group position={position} scale={scale}>
      <BlobShadow radius={0.6} color={shadowColor} />
      <group rotation={[0, 0, (lean * Math.PI) / 180]} scale={[1, id.breath, 1]}>
        {variant === "cape" ? <InkShape pts={CAPE} fill={color} z={-0.01} {...sh("cape")} /> : null}
        <InkShape pts={ARM} fill={color} z={0} {...sh("al")} />
        <InkShape pts={mirror(ARM)} fill={color} z={0} {...sh("ar")} />
        <InkShape pts={BODY} fill={color} z={0.004} {...sh("body")} />
        <group position={[0, 2.0, 0]} rotation={[0, 0, (id.tilt * Math.PI) / 180]}>
          <group position={[0, -2.0, 0]}>
          {variant === "wings" ? [WING, mirror(WING)].map((p, i) => <InkShape key={i} pts={p} fill={color} z={0.006} {...sh(`w${i}`)} />) : null}
          {variant === "horns" ? [HORN, mirror(HORN)].map((p, i) => <InkShape key={i} pts={p} fill={color} z={0.006} {...sh(`h${i}`)} />) : null}
          <InkShape pts={ellipse(0, 2.24, 0.19, 0.23, 20)} fill={color} z={0.008} {...sh("head")} />
          </group>
        </group>
      </group>
    </group>
  );
};
