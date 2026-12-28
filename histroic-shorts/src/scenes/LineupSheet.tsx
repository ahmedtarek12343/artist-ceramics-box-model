import React from "react";
import { useCurrentFrame } from "remotion";
import { Hero, heroHeight, heroJoints, HeroProps } from "../characters/Hero";
import { CineStage } from "../comic3d/CineStage";

// Any drawings of the cast, one a frame, from a list given in --props: {"list":[{"who":"sim","kind":"head","hold":0.5}, ...]}.
// `kind`: "body" the whole figure, "half" the waist up, "head" the head. Not part of any video.
type Cell = Partial<HeroProps> & { who: HeroProps["who"]; kind?: "body" | "half" | "head" };
export const LineupSheet: React.FC<{ list: Cell[]; sky?: string }> = ({ list, sky = "#E9EEF6" }) => {
  const { kind = "body", ...s } = list[Math.min(list.length - 1, useCurrentFrame())];
  const eye = heroJoints(s.who, s.pose ?? {}).head(0, 0.26);
  const big = Math.max(1, heroHeight(s.who) / 1.09);
  const [at, span]: [[number, number], number] = kind === "body" ? [[0, 1.62 * big], 3.7 * big] : kind === "half" ? [[0, eye[1] - 0.62], 2.1] : [[eye[0], eye[1] - 0.06], 0.98];
  const fov = 12;
  return (
    <CineStage camera={{ position: [at[0], at[1], span / 2 / Math.tan((fov * Math.PI) / 360)], lookAt: [at[0], at[1], 0], fov }} sky={sky}>
      <hemisphereLight args={["#FFFFFF", "#B8B0C0", 1.3]} />
      <directionalLight position={[-4, 8, 9]} intensity={2.2} color="#FFF4E0" />
      <Hero shadow={false} blink={0} frame={7} fps={30} {...s} />
    </CineStage>
  );
};
