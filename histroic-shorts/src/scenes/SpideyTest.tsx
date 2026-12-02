import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Avenger } from "../characters/Avenger";
import { SpiderMan } from "../characters/SpiderMan";
import { ComicStage } from "../comic3d/ComicStage";
import { CitySet } from "../comic3d/env/CitySet";
import { spideyPalette } from "../comic3d/palette";
import { boilStep, onTwos } from "../comic3d/timing";

/** Look test for the Spider-Man card on the rooftop set (not part of any video). */
export const SpideyTest: React.FC<{ close?: boolean; symbiote?: number; avengers?: boolean }> = ({ close = false, symbiote = 0, avengers = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cam = close
    ? { position: [0.25, 1.75, 1.45] as [number, number, number], lookAt: [0, 2.4, -1] as [number, number, number], fov: 40, roll: 0 }
    : { position: [0.4, 1.6, 5.2] as [number, number, number], lookAt: [0, 1.62, -1] as [number, number, number], fov: 42, roll: 0 };
  return (
    <AbsoluteFill>
      <ComicStage palette={spideyPalette} camera={cam} keyLight={[-4, 7, 6]} halftone={{ dotSize: 7, angle: 45, strength: 0.35 }}>
        <CitySet palette={spideyPalette} boil={boilStep(frame)} frame={frame} />
        {avengers ? (
          <>
            <Avenger frame={onTwos(frame)} fps={fps} who="thor" position={[-0.95, 0, -1]} scale={1.15} shadowColor={spideyPalette.shadow} />
            <Avenger frame={onTwos(frame)} fps={fps} who="cap" position={[0, 0, -1]} scale={1.15} shadowColor={spideyPalette.shadow} />
            <Avenger frame={onTwos(frame)} fps={fps} who="panther" position={[0.95, 0, -1]} scale={1.15} shadowColor={spideyPalette.shadow} />
          </>
        ) : (
          <SpiderMan frame={onTwos(frame)} fps={fps} position={[0, 0, -1]} scale={1.15} eyes="neutral" symbiote={symbiote} shadowColor={spideyPalette.shadow} />
        )}
      </ComicStage>
    </AbsoluteFill>
  );
};
