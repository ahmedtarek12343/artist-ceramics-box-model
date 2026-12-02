import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { SpiderMan, SPIDEY_HEAD_Y } from "../characters/SpiderMan";
import { ComicStage } from "../comic3d/ComicStage";
import { CitySet } from "../comic3d/env/CitySet";
import { spideyPalette } from "../comic3d/palette";
import { boilStep, onTwos } from "../comic3d/timing";

/** Look test for the Spider-Man card on the rooftop set (not part of any video). */
export const SpideyTest: React.FC<{ close?: boolean; symbiote?: number }> = ({ close = false, symbiote = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cam = close ? { position: [0.35, 2.3, 1.4] as [number, number, number], lookAt: [0, SPIDEY_HEAD_Y * 1.15 - 0.15, -1] as [number, number, number], fov: 40, roll: -3 } : { position: [1.2, 1.5, 5.6] as [number, number, number], lookAt: [0, 1.55, -1] as [number, number, number], fov: 42, roll: 0 };
  return (
    <AbsoluteFill>
      <ComicStage palette={spideyPalette} camera={cam} keyLight={[-4, 7, 6]} halftone={{ dotSize: 8, angle: 45, strength: 0.5 }}>
        <CitySet palette={spideyPalette} boil={boilStep(frame)} frame={frame} />
        <SpiderMan frame={onTwos(frame)} fps={fps} position={[0, 0, -1]} scale={1.15} eyes="neutral" armR={150} foreR={-40} armL={20} legL={6} legR={8} symbiote={symbiote} shadowColor={spideyPalette.shadow} />
      </ComicStage>
    </AbsoluteFill>
  );
};
