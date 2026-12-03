import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Buddy, BuddyProps, FaceName, FACES, LOOKS } from "../characters/Buddy";
import { ComicStage } from "../comic3d/ComicStage";
import { getFlatMaterial } from "../comic3d/materials";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { INK, spideyPalette } from "../comic3d/palette";

/** Look test for the big-head cast: one expression per cell. */
export const BuddySheet: React.FC = () => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const COLW = 2.15;
  const ROWH = 2.95;
  const VH = 2 * 40 * Math.tan((11 * Math.PI) / 180);
  const VW = (VH * w) / h;
  const cells: { face: FaceName; look: keyof typeof LOOKS; pose?: Partial<BuddyProps>; label: string }[] = [
    { face: "happy", look: "peter", label: "HAPPY", pose: { armR: 150, foreR: 20, armL: 20 } },
    { face: "sad", look: "peter", label: "SAD", pose: { head: 8, armL: 4, armR: 4 } },
    { face: "crying", look: "peterSuit", label: "CRYING", pose: { head: -6, armL: 30, foreL: 120, armR: 30, foreR: 120 } },
    { face: "angry", look: "peterSuit", label: "ANGRY", pose: { armL: 30, foreL: -60, armR: 30, foreR: -60, lean: 0 } },
    { face: "shocked", look: "peter", label: "SHOCKED", pose: { armL: 60, foreL: 70, armR: 60, foreR: 70, squash: [0.94, 1.06] } },
    { face: "guilty", look: "peterSuit", label: "GUILTY", pose: { head: 10, armR: 25, foreR: 130 } },
    { face: "happy", look: "spidey", label: "HAPPY", pose: { armR: 150, foreR: 20 } },
    { face: "sad", look: "spidey", label: "SAD", pose: { head: 8 } },
    { face: "crying", look: "spidey", label: "CRYING", pose: { head: -6, armL: 30, foreL: 120, armR: 30, foreR: 120 } },
    { face: "angry", look: "spidey", label: "ANGRY", pose: { armL: 30, foreL: -60, armR: 30, foreR: -60 } },
    { face: "shocked", look: "spidey", label: "SHOCKED", pose: { armL: 60, foreL: 70, armR: 60, foreR: 70, squash: [0.94, 1.06] } },
    { face: "smug", look: "spidey", label: "SMUG", pose: { armL: 35, foreL: 95, armR: 35, foreR: 95 } },
    { face: "happy", look: "may", label: "AUNT MAY" },
    { face: "smug", look: "ben", label: "UNCLE BEN", pose: { armR: 140, foreR: 30 } },
    { face: "scared", look: "thief", label: "THE THIEF", pose: { armL: 50, foreL: 80, armR: 50, foreR: 80 } },
  ];
  const ROWS = 5;
  const pos = (i: number): [number, number] => [((i % 3) - 1) * COLW, ((ROWS - 1) / 2 - Math.floor(i / 3)) * ROWH];
  const tints = ["#FFD98A", "#9FE0C8", "#FFB0A0", "#A8C4FF", "#E0B8FF"];
  return (
    <AbsoluteFill>
      <ComicStage palette={spideyPalette} camera={{ position: [0, 0, 40], lookAt: [0, 0, 0], fov: 22 }} fog={false} halftone={{ dotSize: 6, angle: 45, strength: 0.35 }} ambient={0.4}>
        {cells.map((c, i) => {
          const [x, y] = pos(i);
          return (
            <group key={i}>
              <mesh geometry={plane} material={getFlatMaterial(tints[(i + Math.floor(i / 3)) % tints.length], 0.92)} position={[x, y, -0.5]} scale={[COLW, ROWH, 1]} />
              <Buddy frame={F} fps={fps} name={`c${i}`} position={[x, y - 1.25, 0]} look={LOOKS[c.look]} face={FACES[c.face]} shadow={false} {...c.pose} />
            </group>
          );
        })}
      </ComicStage>
      {cells.map((c, i) => {
        const [x, y] = pos(i);
        return (
          <div key={i} style={{ position: "absolute", left: (0.5 + x / VW) * w, top: (0.5 - (y - 1.33) / VH) * h, transform: "translate(-50%,-50%)", fontFamily: COMIC_FONT, fontSize: 40, color: "#FFFFFF", WebkitTextStroke: `9px ${INK}`, paintOrder: "stroke fill", letterSpacing: 2, whiteSpace: "nowrap" }}>
            {c.label}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
