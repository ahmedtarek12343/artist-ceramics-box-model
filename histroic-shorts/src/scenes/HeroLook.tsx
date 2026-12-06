import React from "react";
import { AbsoluteFill } from "remotion";
import { Hero, HeroWho } from "../characters/Hero";
import { CineStage } from "../comic3d/CineStage";
import { FLY, FRONT } from "./supermanPoses";

/** A look bench for the drawn heroes: each one from the front and in profile, whole and close. Not part of any video. */
export const HeroLook: React.FC<{ who?: HeroWho[]; mood?: string; close?: boolean; expr?: string; glow?: number; f?: number; wind?: number }> = ({ who = ["superman", "sentry"], mood = "neutral", close = false, expr, glow = 0.5, f = 40, wind = 0.3 }) => (
  <AbsoluteFill style={{ background: "#27304A" }}>
    <CineStage sky="#27304A" exposure={1} bloom={0.2} grain={0} vignette={0} camera={close ? { position: [0, 0, 7.4], lookAt: [0, 0, 0], fov: 30 } : { position: [0, 2.9, 14.2], lookAt: [0, 2.9, 0], fov: 30 }}>
      <ambientLight intensity={1} />
      {who.map((w, r) => {
        const y = close ? (r ? -3.85 : -1.75) : r ? -0.5 : 3.3;
        const dx = close ? 0.56 : 1.05;
        return (
          <group key={w}>
            <Hero who={w} position={[-dx, y, 0]} pose={FRONT.proud ?? FRONT.hover} mood={mood as never} expr={expr as never} glow={glow} frame={f} name={`${w}a`} shadow={false} wind={wind - 0.3} />
            <Hero who={w} position={[dx - (close ? 0.12 : 0), y, 0]} pose={{ ...FLY.hover, view: 1 }} mood={(mood === "neutral" ? "angry" : mood) as never} expr={expr as never} glow={glow} frame={f} name={`${w}b`} shadow={false} wind={wind} />
          </group>
        );
      })}
    </CineStage>
  </AbsoluteFill>
);
