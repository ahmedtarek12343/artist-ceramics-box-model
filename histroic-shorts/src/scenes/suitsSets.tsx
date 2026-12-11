import React from "react";
import { random } from "remotion";
import * as THREE from "three";
import { Flare } from "../comic3d/CineStage";
import { V3 } from "../comic3d/InkTube";
import { LightBeam } from "./batSets";
import { rbox } from "./surviveSets";

// Sets and props for "Spider-Man's weirdest suits": Reed Richards' lab in the Baxter Building, a warehouse at night.

const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const glow = (hex: string, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });

// ================================================================== the lab
/** Where Spider-Man stands to be scanned (the middle of the pad). */
export const PAD_AT: V3 = [0, 0.12, 0];
export const MONITOR_AT: V3 = [1.75, 2.45, -2.84];
export const TUBE_AT: V3 = [-1.85, 0, -1.75];
export const FOUR_AT: V3 = [0, 4.55, -2.86];
/** The folding screen Peter hides behind (its middle panel), in the bag scene. */
export const FOLD_AT: V3 = [1.25, 0, -0.35];

const heart = (g: CanvasRenderingContext2D, x0: number, y0: number, w: number, amp: number, beats: number, color: string) => {
  g.strokeStyle = color;
  g.lineWidth = 7;
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(x0, y0);
  const step = w / beats;
  for (let i = 0; i < beats; i++) {
    const x = x0 + i * step;
    g.lineTo(x + step * 0.3, y0);
    g.lineTo(x + step * 0.4, y0 - amp * 0.25);
    g.lineTo(x + step * 0.5, y0 + amp * 0.35);
    g.lineTo(x + step * 0.6, y0 - amp);
    g.lineTo(x + step * 0.72, y0 + amp * 0.5);
    g.lineTo(x + step * 0.8, y0);
    g.lineTo(x + step, y0);
  }
  g.stroke();
};
/** The scan on Reed's monitor. alive false: one heartbeat, still analysing. alive true: two life signs, in red. */
const scanTex = (alive: boolean) =>
  canvasTex(700, 420, (g) => {
    g.fillStyle = alive ? "#2A0608" : "#04121E";
    g.fillRect(0, 0, 700, 420);
    g.strokeStyle = alive ? "rgba(255,80,70,0.18)" : "rgba(80,200,255,0.16)";
    g.lineWidth = 2;
    for (let x = 0; x <= 700; x += 50) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 420);
      g.stroke();
    }
    for (let y = 0; y <= 420; y += 50) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(700, y);
      g.stroke();
    }
    const main = alive ? "#FF4A3A" : "#5AD8FF";
    // the figure being scanned: head, body, arms, legs
    g.fillStyle = alive ? "#0A0A12" : "rgba(90,216,255,0.35)";
    g.strokeStyle = main;
    g.lineWidth = 6;
    g.beginPath();
    g.ellipse(120, 92, 34, 42, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(84, 150);
    g.lineTo(156, 150);
    g.lineTo(190, 268);
    g.lineTo(168, 276);
    g.lineTo(150, 214);
    g.lineTo(148, 300);
    g.lineTo(160, 396);
    g.lineTo(128, 396);
    g.lineTo(120, 316);
    g.lineTo(112, 396);
    g.lineTo(80, 396);
    g.lineTo(92, 300);
    g.lineTo(90, 214);
    g.lineTo(72, 276);
    g.lineTo(50, 268);
    g.closePath();
    g.fill();
    g.stroke();
    if (alive) {
      g.fillStyle = "#FFFFFF";
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(120 + s * 14, 90, 11, 6, s * 0.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.font = "bold 46px sans-serif";
    g.fillStyle = main;
    g.fillText(alive ? "LIFE SIGNS: 2" : "SCANNING...", 250, 76);
    heart(g, 250, 180, 410, 52, 3, main);
    if (alive) heart(g, 250, 320, 410, 60, 5, "#FFFFFF");
    else {
      g.strokeStyle = "rgba(90,216,255,0.4)";
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(250, 320);
      g.lineTo(660, 320);
      g.stroke();
    }
    g.font = "bold 28px sans-serif";
    g.fillStyle = alive ? "#FFB0A8" : "#9AE6FF";
    g.fillText("HOST", 250, 128);
    g.fillText("SUIT", 250, 266);
  });
let LB: ReturnType<typeof makeLabMats> | null = null;
const makeLabMats = () => {
  const tiles = canvasTex(256, 256, (g) => {
    g.fillStyle = "#59647C";
    g.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 2; i++) {
        const k = 0.94 + random(`lt${i}${j}`) * 0.1;
        g.fillStyle = `rgb(${Math.round(150 * k)}, ${Math.round(164 * k)}, ${Math.round(190 * k)})`;
        g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
      }
  });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  tiles.repeat.set(6, 5);
  const panels = canvasTex(512, 256, (g) => {
    g.fillStyle = "#3F4C68";
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = "#27304A";
    g.lineWidth = 5;
    for (let x = 0; x <= 512; x += 128) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(0, 128);
    g.lineTo(512, 128);
    g.stroke();
    g.fillStyle = "#4C5A7A";
    for (let i = 0; i < 4; i++) g.fillRect(i * 128 + 14, 16, 100, 8);
  });
  panels.wrapS = panels.wrapT = THREE.RepeatWrapping;
  panels.repeat.set(3, 2);
  const four = canvasTex(512, 512, (g) => {
    g.fillStyle = "#F4F6FF";
    g.beginPath();
    g.arc(256, 256, 250, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#2A5AB0";
    g.lineWidth = 34;
    g.beginPath();
    g.arc(256, 256, 214, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 50;
    g.lineJoin = "miter";
    g.beginPath();
    g.moveTo(300, 400);
    g.lineTo(300, 110);
    g.lineTo(140, 300);
    g.lineTo(372, 300);
    g.stroke();
  });
  return {
    floor: new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.28, metalness: 0.15 }),
    wall: new THREE.MeshStandardMaterial({ map: panels, roughness: 0.7 }),
    trim: new THREE.MeshStandardMaterial({ color: "#232B40", roughness: 0.5, metalness: 0.3 }),
    steel: new THREE.MeshStandardMaterial({ color: "#AEB8CC", roughness: 0.28, metalness: 0.85 }),
    dark: new THREE.MeshStandardMaterial({ color: "#1C2232", roughness: 0.45, metalness: 0.4 }),
    desk: new THREE.MeshStandardMaterial({ color: "#D8DEEA", roughness: 0.4 }),
    cyan: glow("#48D8FF", 1.9),
    red: glow("#FF3A2A", 2.1),
    four: new THREE.MeshBasicMaterial({ map: four, transparent: true, toneMapped: false }),
    scan: new THREE.MeshBasicMaterial({ map: scanTex(false), toneMapped: false }),
    scanAlive: new THREE.MeshBasicMaterial({ map: scanTex(true), toneMapped: false }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#BFE8FF", roughness: 0.05, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    glassHi: new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.35, depthWrite: false }),
    goo: new THREE.MeshStandardMaterial({ color: "#0C0E1C", roughness: 0.22, metalness: 0.35 }),
    eye: new THREE.MeshBasicMaterial({ color: "#F4F6FF", toneMapped: false, side: THREE.DoubleSide }),
    mouth: new THREE.MeshBasicMaterial({ color: "#0A0810", toneMapped: false, side: THREE.DoubleSide }),
    cloth: new THREE.MeshStandardMaterial({ color: "#E2DAC6", roughness: 0.95 }),
    wood: new THREE.MeshStandardMaterial({ color: "#6A4A32", roughness: 0.7 }),
    suit: new THREE.MeshStandardMaterial({ color: "#4A8AD8", roughness: 0.8 }),
    suitDk: new THREE.MeshStandardMaterial({ color: "#1E3A6A", roughness: 0.8 }),
    white: new THREE.MeshStandardMaterial({ color: "#F4F4FA", roughness: 0.7 }),
    btnA: glow("#FFD24A", 1.5),
    btnB: glow("#5AFF9A", 1.4),
  };
};
export const labMats = () => (LB ??= makeLabMats());
const SPHERE = new THREE.SphereGeometry(1, 28, 20);
const EYE_SHAPE = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, -0.12);
  s.quadraticCurveTo(-0.1, 0.42, 0.55, 0.36);
  s.quadraticCurveTo(0.3, -0.2, -0.5, -0.12);
  return new THREE.ShapeGeometry(s, 10);
})();

/** A wide grin of teeth (x -1..1): the white band of the smile, and the jagged line where the teeth meet. */
const smileY = (x: number) => 0.34 * x * x - 0.2;
const GRIN_BAND = (() => {
  const s = new THREE.Shape();
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const x = -1 + (2 * i) / N;
    const y = smileY(x) + 0.17 * (1 - x * x) + 0.015;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  for (let i = N; i >= 0; i--) {
    const x = -1 + (2 * i) / N;
    s.lineTo(x, smileY(x) - 0.17 * (1 - x * x) - 0.015);
  }
  return new THREE.ShapeGeometry(s);
})();
const GRIN_TEETH = (() => {
  const s = new THREE.Shape();
  const N = 22;
  const zig = (i: number) => {
    const x = -0.96 + (1.92 * i) / N;
    return [x, smileY(x) + (i % 2 ? 0.11 : -0.11) * (1 - x * x * 0.8)];
  };
  for (let i = 0; i <= N; i++) {
    const [x, y] = zig(i);
    if (i === 0) s.moveTo(x, y + 0.016);
    else s.lineTo(x, y + 0.016);
  }
  for (let i = N; i >= 0; i--) {
    const [x, y] = zig(i);
    s.lineTo(x, y - 0.016);
  }
  return new THREE.ShapeGeometry(s);
})();

/** The suit, off him and alive: a glossy black mass with white eyes, throwing itself at the glass. `slam` 0..1 presses it flat toward +z.
 *  `grin` 0..1 opens a mouth full of teeth under the eyes and sharpens them. */
export const Goo: React.FC<{ at: V3; frame: number; r?: number; slam?: number; look?: [number, number]; grin?: number }> = ({ at, frame, r = 0.4, slam = 0, look = [0, 0], grin = 0 }) => {
  const M = labMats();
  const w = (a: number, b: number) => Math.sin(frame * a + b);
  return (
    <group position={at}>
      <mesh geometry={SPHERE} material={M.goo} scale={[r * (1.05 + 0.1 * w(0.31, 0) + 0.35 * slam), r * (1.15 + 0.12 * w(0.27, 2) + 0.1 * slam), r * (0.95 + 0.08 * w(0.36, 4) - 0.45 * slam)]} castShadow />
      {/* a lower mass it rises out of, and arms that reach and feel along the glass */}
      <mesh geometry={SPHERE} material={M.goo} position={[0.04 * w(0.2, 1), -r * 0.95, 0]} scale={[r * 1.15, r * 0.6, r * 1.0]} />
      {[0, 1, 2, 3, 4].map((i) => {
        const a = ((-10 + i * 50) * Math.PI) / 180 + 0.3 * w(0.13, i * 2); // out to the sides and the back: never across its own eyes
        const len = r * (0.9 + 0.5 * w(0.24, i * 1.7) + 0.5 * slam);
        const up = 0.5 * w(0.19, i * 3.1) + (i % 2 ? 0.7 : -0.2);
        return (
          <group key={i} rotation={[0, a, 0]}>
            <group rotation={[0, 0, up]}>
              <mesh geometry={SPHERE} material={M.goo} position={[len * 0.55, 0, 0]} scale={[len * 0.6, r * 0.2, r * 0.2]} />
              <mesh geometry={SPHERE} material={M.goo} position={[len * 1.1, 0, 0]} scale={r * 0.17} />
            </group>
          </group>
        );
      })}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={EYE_SHAPE} material={M.eye} position={[s * r * (0.4 + 0.06 * grin) + look[0] * r * 0.12, r * (0.3 + 0.1 * grin) + look[1] * r * 0.1, r * (0.97 - 0.42 * slam)]} rotation={[0, s * 0.35, s * 0.22 * grin]} scale={[s * r * (0.62 + 0.22 * grin), r * 0.62 * (1 + 0.5 * slam + 0.25 * grin), 1]} />
      ))}
      {grin > 0.02 ? (
        <group position={[look[0] * r * 0.06, -r * 0.22, r * (0.99 - 0.42 * slam)]} scale={[r * 0.82 * (0.4 + 0.6 * grin), r * 0.82 * grin, 1]}>
          <mesh geometry={GRIN_BAND} material={M.eye} />
          <mesh geometry={GRIN_TEETH} material={M.mouth} position={[0, 0, 0.004]} />
        </group>
      ) : null}
    </group>
  );
};

export type LabProps = {
  frame: number;
  /** The scanning ring's height over the pad, 0 (down) .. 1 (top). */
  scan?: number;
  /** 0 = scanning in blue, 1 = the alarm: red light, two life signs on the monitor. */
  alarm?: number;
  /** Anything in the containment tube? 0 none .. 1 the suit, locked in. */
  goo?: number;
  gooSlam?: number;
  gooLook?: [number, number];
  /** How high the goo sits in the tube (it drops in from the top), how big it is, and its grin (0..1). */
  gooY?: number;
  gooR?: number;
  gooGrin?: number;
  /** The folding screen stands in the room (the bag scene). */
  fold?: boolean;
  /** The scanner (pad, pylons, ring) is in the room. */
  scanner?: boolean;
};
/** Reed Richards' lab: steel-blue walls with the 4 over them, a scanner pad and ring, the monitor over a console, a
 *  containment tube. The cast stands along x between -2 and 2, the camera looks at it from +z. */
export const Lab: React.FC<LabProps> = ({ frame, scan = 0, alarm = 0, goo = 0, gooSlam = 0, gooLook, gooY = 1.25, gooR = 0.36, gooGrin = 0, fold = false, scanner = true }) => {
  const M = labMats();
  const strip = alarm > 0.5 ? M.red : M.cyan;
  const pulse = 0.75 + 0.25 * Math.sin(frame * 0.5);
  const ringY = 0.35 + 2.85 * scan;
  return (
    <>
      <hemisphereLight args={["#DCE8FF", "#3A4256", 0.85]} />
      <directionalLight position={[-6, 9, 7]} intensity={1.9} color="#FFF6EA" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03}>
        <orthographicCamera attach="shadow-camera" args={[-7, 7, 7, -7, 1, 30]} />
      </directionalLight>
      <pointLight position={[0, 3.4, 1.2]} color={alarm > 0.5 ? "#FF5A4A" : "#8AE0FF"} intensity={alarm > 0.5 ? 22 * pulse : 12} distance={10} decay={1.5} />
      <mesh position={[0, -0.05, 0]} geometry={rbox(13, 0.1, 9, 0.02)} material={M.floor} receiveShadow />
      <mesh position={[0, 3.2, -3.0]} geometry={rbox(13, 6.6, 0.2, 0.02)} material={M.wall} receiveShadow />
      <mesh position={[0, 0.2, -2.88]} geometry={rbox(13, 0.4, 0.08, 0.01)} material={M.trim} />
      {[-1, 1].map((sd) => (
        <React.Fragment key={sd}>
          <mesh position={[sd * 5.2, 3.2, 0]} geometry={rbox(0.2, 6.6, 9, 0.02)} material={M.wall} receiveShadow />
          <mesh position={[sd * 3.55, 2.9, -2.86]} geometry={rbox(0.12, 4.6, 0.05, 0.02)} material={strip} />
        </React.Fragment>
      ))}
      {/* the 4 over the room */}
      <mesh position={FOUR_AT} material={M.four}>
        <circleGeometry args={[0.95, 48]} />
      </mesh>
      <mesh position={[FOUR_AT[0], FOUR_AT[1], FOUR_AT[2] - 0.03]} material={M.trim}>
        <circleGeometry args={[1.08, 48]} />
      </mesh>
      {/* the monitor and its console */}
      <mesh position={[MONITOR_AT[0], MONITOR_AT[1], MONITOR_AT[2] - 0.02]} geometry={rbox(2.0, 1.28, 0.12, 0.04)} material={M.dark} castShadow />
      <mesh position={[MONITOR_AT[0], MONITOR_AT[1], MONITOR_AT[2] + 0.05]} material={alarm > 0.5 ? M.scanAlive : M.scan}>
        <planeGeometry args={[1.82, 1.09]} />
      </mesh>
      <Flare at={[MONITOR_AT[0], MONITOR_AT[1], MONITOR_AT[2] + 0.4]} size={2.6} color={alarm > 0.5 ? "#FF6A5A" : "#7ADCFF"} power={0.9} k={0.28 * (alarm > 0.5 ? pulse : 1)} />
      <group position={[MONITOR_AT[0], 0, -2.35]}>
        <mesh position={[0, 0.5, 0]} geometry={rbox(2.1, 1.0, 0.75, 0.04)} material={M.desk} castShadow receiveShadow />
        <mesh position={[0, 1.04, 0.05]} rotation={[-0.35, 0, 0]} geometry={rbox(2.0, 0.08, 0.7, 0.02)} material={M.dark} castShadow />
        {[-0.7, -0.42, -0.14, 0.14, 0.42, 0.7].map((x, i) => (
          <mesh key={i} position={[x, 1.1 + (i % 2) * 0.05, 0.08 - (i % 2) * 0.16]} rotation={[-0.35, 0, 0]} geometry={rbox(0.12, 0.04, 0.12, 0.01)} material={(Math.floor(frame / 9) + i) % 3 === 0 ? M.btnA : i % 2 ? M.btnB : M.cyan} />
        ))}
      </group>
      {/* the scanner: a pad on the floor, two pylons, the ring that runs up and down */}
      {scanner ? (
        <>
          <mesh position={[0, 0.06, 0]} material={M.steel} castShadow receiveShadow>
            <cylinderGeometry args={[0.95, 1.05, 0.12, 40]} />
          </mesh>
          <mesh position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]} material={strip}>
            <ringGeometry args={[0.78, 0.86, 48]} />
          </mesh>
          {[-1, 1].map((sd) => (
            <group key={sd} position={[sd * 1.16, 0, -0.55]}>
              <mesh position={[0, 1.75, 0]} geometry={rbox(0.16, 3.5, 0.16, 0.03)} material={M.steel} castShadow />
              <mesh position={[-sd * 0.085, 1.75, 0]} geometry={rbox(0.02, 3.2, 0.06, 0.005)} material={strip} />
            </group>
          ))}
          <mesh position={[0, ringY, -0.1]} rotation={[Math.PI / 2, 0, 0]} material={strip}>
            <torusGeometry args={[1.12, 0.04, 8, 56]} />
          </mesh>
          <Flare at={[0, ringY, 0.9]} size={2.4} color={alarm > 0.5 ? "#FF5A4A" : "#6ADCFF"} power={1.1} k={0.32} />
        </>
      ) : null}
      {/* the containment tube */}
      <group position={TUBE_AT}>
        <mesh position={[0, 0.2, 0]} material={M.steel} castShadow receiveShadow>
          <cylinderGeometry args={[0.66, 0.72, 0.4, 32]} />
        </mesh>
        <mesh position={[0, 2.95, 0]} material={M.steel} castShadow>
          <cylinderGeometry args={[0.7, 0.62, 0.34, 32]} />
        </mesh>
        <mesh position={[0, 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]} material={goo > 0.5 ? M.red : M.cyan}>
          <ringGeometry args={[0.5, 0.57, 40]} />
        </mesh>
        {goo > 0 ? <Goo at={[0, gooY, 0]} frame={frame} r={gooR * Math.min(1, goo)} slam={gooSlam} look={gooLook} grin={gooGrin} /> : null}
        <mesh position={[0, 1.6, 0]} material={M.glass} renderOrder={5}>
          <cylinderGeometry args={[0.58, 0.58, 2.4, 36, 1, true]} />
        </mesh>
        <mesh position={[-0.3, 1.7, 0.5]} rotation={[0, -0.5, 0]} material={M.glassHi} renderOrder={6}>
          <planeGeometry args={[0.07, 1.9]} />
        </mesh>
      </group>
      {/* the folding screen: three cloth panels in wooden frames */}
      {fold ? (
        <group position={FOLD_AT}>
          {[-1, 0, 1].map((i) => (
            <group key={i} position={[i * 0.9, 0, i === 0 ? 0 : 0.16]} rotation={[0, -i * 0.36, 0]}>
              <mesh position={[0, 1.5, 0]} geometry={rbox(0.94, 2.9, 0.05, 0.02)} material={M.cloth} castShadow receiveShadow />
              {[-1, 1].map((sd) => (
                <mesh key={sd} position={[sd * 0.46, 1.5, 0]} geometry={rbox(0.06, 3.0, 0.08, 0.02)} material={M.wood} castShadow />
              ))}
              <mesh position={[0, 2.97, 0]} geometry={rbox(0.98, 0.07, 0.08, 0.02)} material={M.wood} />
              <mesh position={[0, 0.06, 0]} geometry={rbox(0.98, 0.07, 0.08, 0.02)} material={M.wood} />
            </group>
          ))}
        </group>
      ) : null}
    </>
  );
};

/** A spare Fantastic Four suit, folded: blue with the white collar and a strip of the dark belt showing. */
export const SuitBundle: React.FC<{ at: V3; rot?: V3; s?: number }> = ({ at, rot = [0, 0, 0], s = 1 }) => {
  const M = labMats();
  return (
    <group position={at} rotation={rot} scale={s}>
      <mesh geometry={rbox(0.56, 0.16, 0.42, 0.05)} material={M.suit} castShadow />
      <mesh position={[0, 0.085, 0.12]} geometry={rbox(0.3, 0.03, 0.1, 0.012)} material={M.white} />
      <mesh position={[0, 0.085, -0.1]} geometry={rbox(0.57, 0.02, 0.08, 0.008)} material={M.suitDk} />
      <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.four}>
        <circleGeometry args={[0.085, 20]} />
      </mesh>
    </group>
  );
};

let BAGM: { paper: THREE.MeshStandardMaterial; face: THREE.MeshStandardMaterial } | null = null;
const bagMats = () =>
  (BAGM ??= {
    paper: new THREE.MeshStandardMaterial({ color: "#C89A5C", roughness: 0.95 }),
    face: new THREE.MeshStandardMaterial({
      roughness: 0.95,
      map: canvasTex(256, 330, (g) => {
        g.fillStyle = "#C89A5C";
        g.fillRect(0, 0, 256, 330);
        g.fillStyle = "#2C1C12";
        for (const s of [-1, 1]) {
          g.beginPath();
          g.ellipse(128 + s * 52, 150, 30, 26, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.strokeStyle = "#8E6534";
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(10, 34);
        g.lineTo(246, 30);
        g.moveTo(40, 250);
        g.lineTo(90, 270);
        g.lineTo(150, 252);
        g.stroke();
      }),
    }),
  });
/** The paper bag, in the hand: mouth down, two eye holes already cut. */
export const PaperBag: React.FC<{ at: V3; rot?: V3; s?: number }> = ({ at, rot = [0, 0, 0], s = 1 }) => {
  const M = bagMats();
  return (
    <group position={at} rotation={rot} scale={s}>
      <mesh geometry={rbox(0.46, 0.6, 0.3, 0.012)} material={M.paper} castShadow />
      <mesh position={[0, 0, 0.152]} material={M.face}>
        <planeGeometry args={[0.44, 0.58]} />
      </mesh>
    </group>
  );
};

// ================================================================== the warehouse
let WH: ReturnType<typeof makeWareMats> | null = null;
const makeWareMats = () => {
  const brick = canvasTex(512, 256, (g) => {
    g.fillStyle = "#2A2024";
    g.fillRect(0, 0, 512, 256);
    for (let j = 0; j < 8; j++)
      for (let i = -1; i < 8; i++) {
        const k = 0.8 + random(`bk${i}${j}`) * 0.4;
        g.fillStyle = `rgb(${Math.round(112 * k)}, ${Math.round(62 * k)}, ${Math.round(56 * k)})`;
        g.fillRect(i * 64 + (j % 2) * 32 + 3, j * 32 + 3, 58, 26);
      }
  });
  brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
  brick.repeat.set(5, 4);
  const planks = canvasTex(256, 256, (g) => {
    g.fillStyle = "#8A6238";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#4A3018";
    g.lineWidth = 6;
    for (let y = 0; y <= 256; y += 64) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y);
      g.stroke();
    }
    g.lineWidth = 16;
    g.strokeRect(8, 8, 240, 240);
    g.beginPath();
    g.moveTo(8, 8);
    g.lineTo(248, 248);
    g.stroke();
  });
  return {
    floor: new THREE.MeshStandardMaterial({ color: "#4C4C56", roughness: 0.75 }),
    brick: new THREE.MeshStandardMaterial({ map: brick, roughness: 0.9 }),
    crate: new THREE.MeshStandardMaterial({ map: planks, roughness: 0.8 }),
    drum: new THREE.MeshStandardMaterial({ color: "#3A5A6A", roughness: 0.5, metalness: 0.5 }),
    iron: new THREE.MeshStandardMaterial({ color: "#22242C", roughness: 0.5, metalness: 0.6 }),
    bulb: glow("#FFE2A0", 2.4),
    moon: glow("#6A8AD8", 0.9),
  };
};
export const wareMats = () => (WH ??= makeWareMats());
export const LAMP_AT: V3 = [0.2, 5.0, 0.2];
/** A warehouse at night: brick wall, crates and drums, one hanging lamp. `flash` lights it from the left (gunfire off screen). */
export const Warehouse: React.FC<{ frame: number; flash?: number }> = ({ frame, flash = 0 }) => {
  const M = wareMats();
  const sway = 0.03 * Math.sin(frame * 0.05);
  return (
    <>
      <hemisphereLight args={["#6A7AB8", "#1A1418", 0.55]} />
      <directionalLight position={[5, 7, 8]} intensity={0.7} color="#8AA0E0" />
      <spotLight position={LAMP_AT} angle={0.62} penumbra={0.6} intensity={150} distance={14} decay={1.6} color="#FFD9A0" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} target-position={[0, 0, 0.2]} />
      <pointLight position={[-6, 2.2, 2.5]} color="#FFB060" intensity={90 * flash} distance={16} decay={1.5} />
      <mesh position={[0, -0.05, 0]} geometry={rbox(16, 0.1, 11, 0.02)} material={M.floor} receiveShadow />
      <mesh position={[0, 3.6, -2.9]} geometry={rbox(16, 7.4, 0.3, 0.02)} material={M.brick} receiveShadow />
      {/* a high window with the night in it */}
      <mesh position={[-1.9, 4.5, -2.72]} geometry={rbox(1.7, 1.2, 0.08, 0.02)} material={M.iron} />
      <mesh position={[-1.9, 4.5, -2.67]} material={M.moon}>
        <planeGeometry args={[1.5, 1.0]} />
      </mesh>
      {[-0.375, 0, 0.375].map((x) => (
        <mesh key={x} position={[-1.9 + x, 4.5, -2.65]} geometry={rbox(0.04, 1.0, 0.03, 0.005)} material={M.iron} />
      ))}
      {/* crates and drums along the wall */}
      {(
        [
          [-2.55, 0.55, -1.7, 1.1, 0.1],
          [-1.5, 0.45, -1.95, 0.9, -0.15],
          [-2.3, 1.5, -1.8, 0.8, 0.3],
          [2.5, 0.6, -1.8, 1.2, -0.2],
        ] as number[][]
      ).map(([x, y, z, s, ry], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0, ry, 0]} geometry={rbox(s, s, s, 0.02)} material={M.crate} castShadow receiveShadow />
      ))}
      {[[1.45, -2.1], [3.35, -1.2]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.55, z]} material={M.drum} castShadow receiveShadow>
          <cylinderGeometry args={[0.38, 0.38, 1.1, 20]} />
        </mesh>
      ))}
      {/* the lamp */}
      <group position={[LAMP_AT[0], LAMP_AT[1], LAMP_AT[2]]} rotation={[0, 0, sway]}>
        <mesh position={[0, 1.2, 0]} material={M.iron}>
          <cylinderGeometry args={[0.015, 0.015, 2.4, 5]} />
        </mesh>
        <mesh position={[0, 0.06, 0]} material={M.iron}>
          <coneGeometry args={[0.42, 0.3, 20, 1, true]} />
        </mesh>
        <mesh position={[0, -0.06, 0]} geometry={SPHERE} material={M.bulb} scale={0.1} />
      </group>
      <LightBeam from={[LAMP_AT[0], LAMP_AT[1] - 0.1, LAMP_AT[2]]} to={[LAMP_AT[0], 0, LAMP_AT[2]]} r0={0.3} r1={3.0} color="#FFE2B0" k={0.22} />
      <Flare at={[LAMP_AT[0], LAMP_AT[1] - 0.06, LAMP_AT[2] + 0.2]} size={1.6} color="#FFE2A0" power={1.4} k={0.6} />
    </>
  );
};
