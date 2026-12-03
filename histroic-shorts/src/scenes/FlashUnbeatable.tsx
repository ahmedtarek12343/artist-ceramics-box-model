import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Flash, FlashProps, flashRun } from "../characters/Flash";
import { HeroSilhouette } from "../characters/HeroSilhouette";
import { CameraShot, ComicStage } from "../comic3d/ComicStage";
import { CitySet } from "../comic3d/env/CitySet";
import { InkShape, Ribbon } from "../comic3d/InkShape";
import { InkTube, V3 } from "../comic3d/InkTube";
import { Lightning } from "../comic3d/Lightning";
import { getFlatMaterial } from "../comic3d/materials";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { CaptionBox } from "../comic3d/overlays/CaptionBox";
import { ShockLines, SweatDrop } from "../comic3d/overlays/ComicSymbols";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { ComicPalette, INK, mixHex, RED_ACCENT, spideyPalette } from "../comic3d/palette";
import { ellipse, starburst } from "../comic3d/shapes";
import { ToonMesh } from "../comic3d/ToonMesh";
import { addShake, boilStep, CALM, clamp01, lerp, onTwos, punchIn, shake, smooth01, spr, squashPop } from "../comic3d/timing";
import timeline from "../data/flash.timeline.json";
import { Burst } from "./fx";

// ------------------------------------------------------------------ timing (all from the voiceover)
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const W = (id: string, a = 0, b?: number) => L[id].words.slice(a, b);
const C = timeline.cues;
export const FLASH_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const S = 1.15;
const YELLOW = "#FFD23C";
/** Central City at golden hour. */
export const flashPalette: ComicPalette = { ...spideyPalette, sky: "#2B4FB8", skyGlow: "#FFB04D", cloud: "#FF8F6A", far: "#4660C8", stone: "#A9B4E0", stoneDark: "#7682C4", roof: "#F2C230", shadow: "#4A56A6", dot: "#162060", flash: YELLOW };
/** The same city after time has been broken. */
const brokenPalette: ComicPalette = { ...flashPalette, sky: "#5A1430", skyGlow: "#E0252B", cloud: "#8A1E3C", far: "#6E1C3C", stone: "#B07A90", stoneDark: "#7E4A64", roof: "#3A1428", window: "#FF5A4A", moon: "#FF8A6A", shadow: "#4A1E3A", dot: "#2A0A1A" };
const mixPalette = (a: ComicPalette, b: ComicPalette, t: number) => Object.fromEntries(Object.keys(a).map((k) => [k, mixHex(a[k as keyof ComicPalette], b[k as keyof ComicPalette], t)])) as ComicPalette;
const P = flashPalette;

/** Speed-force lightning crackling around a figure (in its card plane). */
const Crackle: React.FC<{ seed: number; at: [number, number]; r?: number; n?: number; color?: string }> = ({ seed, at, r = 1, n = 3, color = YELLOW }) => (
  <group position={[0, 0, 0.05]}>
    {Array.from({ length: n }, (_, i) => {
      const a = random(`cr-a-${seed}-${i}`) * Math.PI * 2;
      const b = a + 0.5 + random(`cr-b-${seed}-${i}`) * 0.9;
      return <Lightning key={i} seed={`${seed}-${i}`} from={[at[0] + Math.cos(a) * r * 0.55, at[1] + Math.sin(a) * r * 0.7]} to={[at[0] + Math.cos(b) * r, at[1] + Math.sin(b) * r * 1.15]} color={color} width={0.045} segments={5} jag={0.2} branches={0} />;
    })}
  </group>
);

export const FlashUnbeatable: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const impactAt = (t: number) => F >= t && F < t + 2;
  const stage = { palette: P, halftone: { dotSize: 7, angle: 45, strength: 0.35 }, keyLight: [-4, 7, 6] as V3 };
  const CAP_Y = 0.75;
  const FL = (p: Partial<FlashProps>) => <Flash frame={f2} fps={fps} scale={S} shadowColor={P.shadow} {...p} />;
  const RV = (p: Partial<FlashProps>) => <Flash frame={f2} fps={fps} scale={S} variant="reverse" shadowColor={P.shadow} name="reverse" {...p} />;
  const city = (pal: ComicPalette = P) => <CitySet palette={pal} boil={boil} frame={F} />;

  // ============================================================ HOOK
  // A: frame 0 is his face, huge, with lightning.
  const hookA = () => {
    const crash = 1 - (1 - clamp01(F / 8)) ** 3;
    const drift = u(8, C.already);
    const pop = spr(F, fps, C.flash - 1, { damping: 8, stiffness: 260, mass: 0.5 });
    const cam: CameraShot = { position: [0.08, 2.32, lerp(1.0, 0.6, crash) - 0.1 * drift], lookAt: [0, 2.42, -1], fov: 36, roll: lerp(-5, -1.5, crash) };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.6 * hit(0, 3.5) + 0.3 * hit(C.flash, 4)} punch={punchIn(F, fps, C.flash, 0.06, 8)} shake={addShake(shake(F, 0, { amp: 12, dur: 8, seed: "h0" }), shake(F, C.flash, { amp: 8, dur: 7, seed: "h1" }))}>
          {city()}
          <group position={[0, 0, -1.02]}>
            <Crackle seed={f2} at={[0, 2.6]} r={0.62} n={4} />
          </group>
          {FL({ position: [0, 0, -1], eyes: "angry", mouth: "smirk", eyePop: 1 + 0.12 * pop, head: lerp(-3, 2, pop) })}
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.34} seed={f2} color={P.flash} inner={620} count={22} thickness={1.4} opacity={0.35 + 0.4 * hit(0, 5)} />
        <Caption lines={["YOU CAN'T BEAT", "*THE FLASH*"]} start={-12} y={0.73} size={128} highlight={P.flash} />
      </>
    );
  };

  // B: the Reverse-Flash is still throwing the punch. The Flash is already standing in front of us.
  const hookB = () => {
    const p = u(C.already, C.city);
    const arrive = spr(F, fps, C.already + 2, { damping: 13, stiffness: 190, mass: 0.6 });
    const fall = F >= C.moved ? clamp01((F - C.moved) / 14) : 0;
    const cam: CameraShot = { position: [lerp(0.3, 0.05, p), 2.3, lerp(5.3, 5.0, p)], lookAt: [0.1, 2.15, 0], fov: 40, roll: -2 };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.35 * hit(C.won, 4) + 0.5 * hit(C.moved, 4)} impact={impactAt(C.moved)} shake={shake(F, C.moved, { amp: 14, dur: 10, seed: "mv" })} punch={punchIn(F, fps, C.won, 0.05, 8)}>
          {city()}
          {/* where the Flash was a moment ago: an after-image */}
          {fall < 0.2 ? <Flash frame={0} fps={fps} scale={S} position={[-0.55, 0, -2.4]} mono="#FFE98A" shadow={false} name="ghost" armL={20} armR={20} /> : null}
          <group position={[0.55 + 2.2 * fall, 3.2 * fall - 2.6 * fall * fall + 0.0, -2.4 - 2 * fall]} rotation={[0, 0, -fall * 2.6]}>{RV({ eyes: fall > 0 ? "wide" : "angry", mouth: fall > 0 ? "open" : "grit", armL: 96, foreL: 4, armR: 30, foreR: 70, legL: 14, legR: 12, kneeR: -24, lean: 10, shadow: fall === 0 })}</group>
          <Burst frame={f2} fps={fps} start={C.moved} at={[0.5, 2.1, -2.3]} size={0.9} color={YELLOW} />
          <group position={[lerp(-3.2, -0.3, arrive), 0, 1.5]}>
            {FL({ eyes: "happy", mouth: "smirk", armR: 12, armL: 10, head: -4, lean: lerp(-14, 0, arrive) })}
            {arrive < 0.98 ? <Crackle seed={f2} at={[0, 2.3]} r={0.8} /> : null}
          </group>
        </ComicStage>
        <ActionWord text="TOO SLOW" x={w * 0.64} y={h * 0.3} start={C.moved} size={150} rotate={7} color="#FFFFFF" shadow={RED_ACCENT} />
        <WordCaptions words={W("hook", 5)} end={C.city} emphasis={["won", "moved"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ THE BOMB
  // The frozen explosion over the city, shared by the next two shots.
  const bomb = (grow: number) => (
    <group position={[0.4, 9.5, -30]} scale={7.5 * (0.82 + 0.18 * grow)}>
      <InkShape pts={starburst(0, 0, 0.8, 1.35, 16, "bomb-a")} fill="#FF7A2A" ink={0.05} seed="bomb-a" />
      <InkShape pts={starburst(0, 0, 0.55, 1.0, 13, "bomb-b")} fill={YELLOW} ink={0} z={0.02} />
      <InkShape pts={ellipse(0, 0, 0.42, 0.42, 26)} fill="#FFFBE0" ink={0} z={0.04} />
    </group>
  );
  /** The Flash as a streak of light through the streets below (3D path). */
  const streakPath = (t: number): V3 => [2.2 * Math.sin(t * 2.3) + 0.8 * Math.sin(t * 5.1), 0.9 + 0.5 * Math.sin(t * 3.7), -5 + 2.2 * Math.cos(t * 1.7)];

  // A: he empties the city before the bomb finishes exploding.
  const cityA = () => {
    const p = u(C.city, C.people);
    const run = F >= C.emptied - 4;
    const t0 = (F - C.emptied) * 0.085;
    const saved = Math.round(500000 * clamp01((F - C.emptied) / (C.exploding + 6 - C.emptied)) ** 1.6);
    const cam: CameraShot = { position: [lerp(-0.6, 0.4, p), lerp(3.2, 2.7, p), lerp(7.2, 6.4, p)], lookAt: [0.1, 3.9, -18], fov: 44, roll: -1 };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.4 * hit(C.bomb, 6)} flashColor="#FFB04D">
          {city()}
          {bomb(u(C.city, C.walls))}
          {run ? (
            <>
              <InkTube pts={Array.from({ length: 22 }, (_, i) => streakPath(t0 - i * 0.045))} radius={(t) => 0.2 * (1 - t) + 0.02} color={YELLOW} outlineColor={RED_ACCENT} outlineWidth={0.05} />
              <group position={streakPath(t0)}>
                <InkShape pts={starburst(0, 0, 0.3, 0.7, 8, `hd-${f2}`)} fill="#FFFFFF" ink={0.03} seed="hd" />
              </group>
            </>
          ) : null}
        </ComicStage>
        <CaptionBox text="THE BOMB: FROZEN" x={w * 0.5} y={h * 0.16} start={C.bomb} size={56} rotate={-3} fill="#FFFFFF" />
        <CaptionBox text={`SAVED: ${saved.toLocaleString("en-US")}`} x={w * 0.5} y={h * 0.5} start={C.emptied} size={84} rotate={-3} fill={P.flash} />
        <WordCaptions words={W("city")} end={C.people} emphasis={["city", "nuclear", "bomb"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // B: carried out one by one.
  const cityB = () => {
    const p = u(C.people, C.walls);
    const ph = F * 1.25;
    const lift = Math.floor((F - C.people) / 7); // a new person every few frames
    const hues = ["#FFB36A", "#FF8FB0", "#8FE0C8", "#A8C4FF", "#E0B8FF", "#FFE98A"];
    const row = Math.max(0, Math.min(14, Math.floor((F - C.people - 4) / 6)));
    const cam: CameraShot = { position: [lerp(-0.2, 0.2, p), 2.3, lerp(4.5, 4.1, p)], lookAt: [0, 2.2, -1], fov: 40, roll: 1 };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.3 * hit(C.million, 4)} punch={punchIn(F, fps, C.million, 0.05, 8)}>
          {city()}
          {bomb(u(C.city, C.walls))}
          {Array.from({ length: row }, (_, i) => {
            const side = i % 2 ? 1 : -1;
            const k = Math.floor(i / 2);
            const q = spr(f2, fps, C.people + 4 + i * 6, { damping: 9, stiffness: 200, mass: 0.5 });
            return <HeroSilhouette key={i} frame={f2} fps={fps} name={`sv${i}`} position={[side * (1.0 + 0.42 * (k % 3)), 0, -3.4 + 0.75 * Math.floor(k / 3) - 0.3 * (k % 3)]} scale={0.8 * q} color={hues[i % hues.length]} shadowColor={P.shadow} />;
          })}
          <group position={[0, 0.07 * Math.abs(Math.cos(ph)), -1]}>
            <group position={[0, 3.08 * S + 0.1, 0.01]} rotation={[0, 0, Math.PI / 2]} scale={0.62}>
              <HeroSilhouette frame={f2} fps={fps} name="carry" position={[0, -1.1, 0]} color={hues[Math.abs(lift) % hues.length]} shadowColor={P.shadow} ink={0.05} />
            </group>
            <Flash frame={F} fps={fps} scale={S} shadowColor={P.shadow} eyes="angry" mouth="grit" {...flashRun(ph)} armL={150} armR={150} foreL={8} foreR={8} />
            <Crackle seed={f2} at={[0, 1.5]} r={0.95} />
          </group>
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.42} seed={f2} color="#FFFFFF" inner={560} count={24} thickness={1.2} opacity={0.4} />
        <CaptionBox text="SAVED: 500,000" x={w * 0.5} y={h * 0.6} start={C.million - 2} size={84} rotate={-3} fill={P.flash} />
        <WordCaptions words={W("people")} end={C.walls} emphasis={["million", "one"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ THROUGH WALLS, AND THROUGH YOU
  /** A vibrating Flash: the figure plus two flat copies shaking either side of it. */
  const vibrating = (pos: V3, amt: number, props: Partial<FlashProps>) => {
    const j = (k: number) => (random(`vib-${F}-${k}`) - 0.5) * 0.14 * amt;
    return (
      <group position={pos}>
        <Flash frame={F} fps={fps} scale={S} position={[-0.09 * amt + j(1), j(2) * 0.3, -0.02]} mono={YELLOW} shadow={false} name="v1" {...props} />
        <Flash frame={F} fps={fps} scale={S} position={[0.09 * amt + j(3), j(4) * 0.3, -0.01]} mono="#FF7A5A" shadow={false} name="v2" {...props} />
        <Flash frame={F} fps={fps} scale={S} position={[j(5) * 0.4, 0, 0]} shadowColor={P.shadow} {...props} />
      </group>
    );
  };
  const wallShot = () => {
    const p = u(C.walls, C.andYou);
    const go = clamp01((F - C.vibrate) / (C.wallsWord + 8 - C.vibrate));
    const z = lerp(-2.6, 1.6, smooth01(go));
    const inWall = Math.abs(z - -0.4) < 0.5 ? 1 : 0;
    const cam: CameraShot = { position: [lerp(0.5, -0.1, p), 2.2, lerp(6.0, 5.6, p)], lookAt: [0, 2.0, 0], fov: 40, roll: 2 };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.3 * inWall}>
          {city()}
          {/* a brick wall across the roof */}
          <ToonMesh shape="box" args={[5.2, 3.7, 0.5]} color="#C4553C" outlineWidth={0.05} boil={boil} position={[0, 1.85, -0.4]} />
          {Array.from({ length: 8 }, (_, i) => (
            <mesh key={i} geometry={plane} material={getFlatMaterial("#8A3628", 1)} position={[0, 0.42 + i * 0.45, -0.145]} scale={[5.2, 0.045, 1]} />
          ))}
          {Array.from({ length: 40 }, (_, i) => (
            <mesh key={`v${i}`} geometry={plane} material={getFlatMaterial("#8A3628", 1)} position={[-2.4 + (i % 8) * 0.68 + (Math.floor(i / 8) % 2) * 0.34, 0.2 + Math.floor(i / 8) * 0.9 + (i % 2) * 0.45, -0.144]} scale={[0.045, 0.45, 1]} />
          ))}
          {go > 0.3 && go < 0.95 ? (
            <group position={[0, 1.8, -0.13]}>
              <Ribbon pts={ellipse(0, 0, 0.75 + 0.25 * Math.sin(F), 1.45, 22)} closed width={0.05} color={YELLOW} boil={f2} boilAmp={0.03} />
              <Ribbon pts={ellipse(0, 0, 0.5 + 0.2 * Math.cos(F), 1.1, 20)} closed width={0.035} color="#FFFFFF" boil={f2 + 1} boilAmp={0.03} />
            </group>
          ) : null}
          {vibrating([0, 0, z], go < 1 ? 1 : 1 - clamp01((F - C.wallsWord - 8) / 6), { eyes: "angry", mouth: "smirk", armL: 14, armR: 14, ...(go < 1 ? flashRun(F * 0.9, 0.5) : {}) })}
        </ComicStage>
        <ActionWord text="VVVVVV" x={w * 0.5} y={h * 0.11} start={C.vibrate} duration={C.andYou - C.vibrate - 6} size={130} rotate={-6} color={P.flash} shadow={RED_ACCENT} />
        <WordCaptions words={W("walls", 0, 5)} end={C.andYou} emphasis={["vibrate", "walls"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };
  const throughYou = () => {
    const go = clamp01((F - C.andYou - 2) / (C.you + 4 - C.andYou - 2));
    const z = lerp(-4.2, 2.6, smooth01(go));
    const passed = z > -1;
    const shock = spr(F, fps, C.you - 4, { damping: 8, stiffness: 240, mass: 0.5 });
    const cam: CameraShot = { position: [0.25, 2.3, 5.0], lookAt: [0.1, 2.15, 0], fov: 40, roll: -2 };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.4 * hit(C.you - 4, 4)} shake={shake(F, C.you - 4, { amp: 10, dur: 8, seed: "you" })}>
          {city()}
          {!passed ? vibrating([0.4, 0, z], 1, { eyes: "angry", mouth: "smirk", ...flashRun(F * 0.9, 0.5) }) : null}
          <group position={[0.4 + (passed ? (random(`shv-${F}`) - 0.5) * 0.06 * (1 - clamp01((F - C.you) / 10)) : 0), 0, -1]}>
            {RV({ eyes: passed ? "wide" : "angry", eyePop: 1 + 0.2 * shock, mouth: passed ? "open" : "grit", armL: lerp(20, 62, shock), armR: lerp(20, 62, shock), foreL: lerp(60, 80, shock), foreR: lerp(60, 80, shock), squash: squashPop(F, fps, C.you - 4, 0.07) })}
            {passed && F < C.you + 8 ? (
              <group position={[0, 1.85 * S, 0.06]}>
                <InkShape pts={starburst(0, 0, 0.22, 0.5, 9, `hole-${f2}`)} fill={YELLOW} ink={0.03} seed="hole" />
              </group>
            ) : null}
          </group>
          {passed ? vibrating([lerp(0.1, -0.5, clamp01((z + 1) / 2)), 0, Math.min(z, 1.8)], 1 - clamp01((F - C.you) / 8), { eyes: "happy", mouth: "smirk", armL: 12, armR: 12 }) : null}
        </ComicStage>
        <ShockLines x={w * 0.66} y={h * 0.3} start={C.you - 4} size={220} color="#FFFFFF" />
        <WordCaptions words={W("walls", 5)} end={C.steal} emphasis={["you"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ STEALING SPEED
  const RV_HOME: V3 = [0.5, 0, -1.6];
  const stealShot = () => {
    const p = u(C.steal, C.punch);
    const drain = u(C.stealWord + 2, C.frozen);
    const stone = u(C.speed + 4, C.frozen + 4);
    // his run winds down as the speed leaves him
    let ph = 0;
    for (let i = C.steal; i <= F; i++) ph += 1.15 * (1 - smooth01((i - C.stealWord - 2) / (C.frozen - C.stealWord - 2)));
    const reach = spr(f2, fps, C.stealWord - 3, CALM);
    const cam: CameraShot = { position: [lerp(0.1, -0.2, p), 2.3, lerp(5.2, 4.8, p)], lookAt: [0.1, 2.1, 0], fov: 40, roll: 2 };
    const hand: [number, number] = [0.2, 2.15];
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.3 * hit(C.stealWord, 5) + 0.35 * hit(C.statue, 4)} punch={punchIn(F, fps, C.statue, 0.06, 8)} shake={shake(F, C.statue, { amp: 10, dur: 8, seed: "st" })}>
          {city()}
          <group position={[RV_HOME[0], 0.06 * Math.abs(Math.cos(ph)) * (1 - stone), RV_HOME[2]]}>
            <Flash frame={stone > 0.9 ? 0 : F} fps={fps} scale={S} variant="reverse" name="reverse" shadowColor={P.shadow} stone={stone} eyes={drain > 0.3 ? "wide" : "angry"} mouth={drain > 0.3 ? "open" : "grit"} {...flashRun(ph, 1)} />
          </group>
          {drain > 0.02 && drain < 1 ? (
            <group position={[0, 0, 0.4]}>
              {[0, 1, 2].map((i) => (
                <Lightning key={i} seed={`${f2}-${i}`} from={[RV_HOME[0] - 0.1, 1.6 + i * 0.45]} to={hand} color={i === 1 ? "#FF5A4A" : YELLOW} width={0.07} segments={7} jag={0.16} branches={1} />
              ))}
            </group>
          ) : null}
          <group position={[-0.75, 0, 0.6]}>
            {FL({ eyes: "angry", mouth: "smirk", armR: lerp(8, 62, reach), foreR: lerp(5, 30, reach), armL: 10, head: -3 })}
            {drain > 0.02 ? <Crackle seed={f2} at={[0, 1.9]} r={1.0} n={2 + Math.round(3 * drain)} /> : null}
          </group>
        </ComicStage>
        <CaptionBox text="FROZEN" x={w * 0.66} y={h * 0.2} start={C.statue} size={110} rotate={5} fill="#FFFFFF" />
        <WordCaptions words={W("steal")} end={C.punch} emphasis={["steal", "speed", "frozen", "statue"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ THE PUNCH
  // A: the run-up, straight at the camera.
  const runUp = () => {
    const q = clamp01((F - C.punch) / (C.punchWord - C.punch));
    const z = lerp(-16, -0.2, q * q);
    const ph = F * 1.5;
    const cam: CameraShot = { position: [0.1, 1.5, 4.6], lookAt: [0, 2.0 + 0.2 * q, -2], fov: 42, roll: lerp(-4, 3, q) };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.25 + 0.2 * hit(C.light, 4)} flashColor={YELLOW} shake={[(random(`ru-x-${F}`) - 0.5) * 8 * q, (random(`ru-y-${F}`) - 0.5) * 8 * q]}>
          {city()}
          <InkTube pts={Array.from({ length: 10 }, (_, i) => [0.25 * Math.sin(i * 1.3 + F), 1.5 + 0.2 * Math.cos(i * 2.1 + F * 0.7), z - 0.3 - i * 1.6] as V3)} radius={(t) => 0.5 * (1 - t) + 0.02} color={YELLOW} outlineColor={RED_ACCENT} outlineWidth={0.08} />
          <group position={[0, 0.08 * Math.abs(Math.cos(ph)), z]}>
            <Flash frame={F} fps={fps} scale={S} shadow={false} eyes="angry" mouth="grit" {...flashRun(ph)} lean={0} />
            <Crackle seed={f2} at={[0, 1.6]} r={1.2} n={5} />
          </group>
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.45} seed={f2} color="#FFFFFF" inner={lerp(300, 620, q)} count={30} thickness={1.5} opacity={0.55} />
        <CaptionBox text="NEAR LIGHT SPEED" x={w * 0.5} y={h * 0.16} start={C.light - 2} size={70} rotate={-3} fill={P.flash} />
        <WordCaptions words={W("punch", 0, 8)} end={C.punchWord} emphasis={["light", "speed"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };
  // B: the hit. The statue leaves the city like a star.
  const hitShot = () => {
    const wind = clamp01((F - C.punchWord) / (C.lands - C.punchWord));
    const fly = F >= C.lands ? clamp01((F - C.lands) / 22) : 0;
    const e = 1 - (1 - fly) ** 2.4;
    const rv: V3 = [RV_HOME[0] + 2.2 * e, 15 * e, RV_HOME[2] - 26 * e];
    const follow = spr(F, fps, C.lands, { damping: 12, stiffness: 220, mass: 0.5 });
    const cam: CameraShot = { position: [-0.1, lerp(2.0, 1.5, e), lerp(5.0, 5.4, e)], lookAt: [0.15, lerp(2.1, 3.7, e), -1], fov: 42, roll: -3 };
    const star = spr(F, fps, C.lands + 20, { damping: 7, stiffness: 220, mass: 0.5 });
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.9 * hit(C.lands, 5)} impact={impactAt(C.lands)} shake={shake(F, C.lands, { amp: 26, dur: 14, seed: "ln" })} punch={punchIn(F, fps, C.lands, 0.1, 6)}>
          {city()}
          {fly < 1 ? (
            <>
              {fly > 0.02 ? <InkTube pts={[rv, [RV_HOME[0] + 2.2 * e * 0.6, 15 * e * 0.6 + 1.5, RV_HOME[2] - 26 * e * 0.6] as V3, [RV_HOME[0], 2, RV_HOME[2]] as V3]} radius={(t) => 0.22 * (1 - t) + 0.02} color="#FFFFFF" outlineColor={YELLOW} outlineWidth={0.06} /> : null}
              <group position={rv} rotation={[0, 0, -e * 7]}>
                <Flash frame={0} fps={fps} scale={S} variant="reverse" name="reverse" stone={1} eyes="wide" mouth="open" shadow={fly === 0} shadowColor={P.shadow} {...flashRun(1.2, 1)} />
              </group>
            </>
          ) : null}
          {star > 0.01 ? (
            <group position={[RV_HOME[0] + 2.2, 15, RV_HOME[2] - 26]} scale={2.4 * star * (1 + 0.15 * Math.sin(F / 2))}>
              <InkShape pts={starburst(0, 0, 0.18, 1, 4, "twinkle")} fill="#FFFFFF" ink={0.06} seed="tw" />
            </group>
          ) : null}
          <Burst frame={f2} fps={fps} start={C.lands} at={[0.3, 2.0, -1.2]} size={2.4} color={YELLOW} life={16} />
          <group position={[lerp(-2.8, -0.45, wind * wind), 0, -0.9]}>
            {FL({ eyes: "angry", mouth: follow > 0.1 ? "open" : "grit", armR: lerp(lerp(30, -30, wind), 96, follow), foreR: lerp(lerp(80, 120, wind), 4, follow), armL: lerp(30, 50, follow), foreL: 80, lean: lerp(lerp(-10, 14, wind), -16, follow), legL: 16, legR: 22, kneeL: -20, kneeR: 10 })}
            {fly < 0.6 ? <Crackle seed={f2} at={[0.3, 1.9]} r={1.2} n={4} /> : null}
          </group>
        </ComicStage>
        <ActionWord text="KRAKOOM!" x={w * 0.5} y={h * 0.27} start={C.lands} duration={20} size={210} rotate={-7} color={P.flash} shadow={RED_ACCENT} />
        <WordCaptions words={W("punch", 8)} end={C.time} emphasis={["punch", "star"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ TIME
  const timeShot = () => {
    const p = u(C.time, C.cons);
    const rew = clamp01((F - C.runs) / (C.again - 8 - C.runs));
    const up = smooth01(rew);
    const dodge = spr(F, fps, C.again - 4, { damping: 10, stiffness: 200, mass: 0.5 });
    const cam: CameraShot = { position: [lerp(0.2, -0.1, p), 2.1, lerp(5.6, 5.1, p)], lookAt: [0, lerp(1.2, 1.9, up), -0.6], fov: 40, roll: -1 };
    const rewinding = F >= C.runs && rew < 1;
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.3 * hit(C.lose, 4) + (rewinding ? 0.25 : 0)} flashColor={rewinding ? "#9FD0FF" : undefined} shake={shake(F, C.lose, { amp: 10, dur: 8, seed: "ls" })} style={rewinding ? { filter: "saturate(0.7) hue-rotate(-12deg)" } : undefined}>
          {city()}
          {/* the Flash: flat on his back, then pulled upright as time runs backward */}
          <group position={[lerp(-0.2, -0.55 - 0.5 * dodge, up), lerp(0.28, 0, up), -0.4]} rotation={[0, 0, lerp(Math.PI / 2, 0, up) - 0.2 * dodge]}>
            {FL({ eyes: up < 0.6 ? "shut" : dodge > 0.3 ? "happy" : "angry", mouth: up < 0.6 ? "frown" : "smirk", armL: lerp(70, 10, up), armR: lerp(40, 10, up), foreL: 20, foreR: 20, legL: lerp(14, 4, up), legR: lerp(8, 4, up), shadow: up > 0.8 })}
            {rewinding ? <Crackle seed={f2} at={[0, 1.5]} r={1.3} n={5} color="#9FD0FF" /> : null}
          </group>
          {/* the Reverse-Flash: gloating, then throwing the same punch again, and missing */}
          <group position={[0.75, 0, -1.2]}>{RV({ eyes: dodge > 0.3 ? "wide" : "happy", mouth: dodge > 0.3 ? "open" : "smirk", armL: lerp(lerp(150, 30, up), 98, dodge), foreL: lerp(lerp(20, 80, up), 4, dodge), armR: lerp(150, 30, up), foreR: lerp(20, 70, up), lean: 8 * dodge })}</group>
        </ComicStage>
        {F < C.runs ? <ActionWord text="K.O." x={w * 0.3} y={h * 0.3} start={C.lose} duration={C.runs - C.lose - 4} size={170} rotate={-8} color="#FFFFFF" shadow={RED_ACCENT} /> : null}
        {rewinding ? (
          <>
            {/* tape-rewind bars */}
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} style={{ position: "absolute", left: 0, right: 0, top: ((random(`bar-${f2}-${i}`) * 1.1 - 0.05) * h) | 0, height: 10 + 26 * random(`bh-${f2}-${i}`), background: "rgba(255,255,255,0.55)", transform: `translateX(${(random(`bx-${f2}-${i}`) - 0.5) * 60}px)` }} />
            ))}
            <svg width={300} height={300} viewBox="-150 -150 300 300" style={{ position: "absolute", left: w * 0.72 - 150, top: h * 0.3 - 150 }}>
              <circle r={120} fill="#FFFFFF" stroke={INK} strokeWidth={14} />
              {Array.from({ length: 12 }, (_, i) => (
                <line key={i} x1={0} y1={-98} x2={0} y2={-112} stroke={INK} strokeWidth={8} transform={`rotate(${i * 30})`} />
              ))}
              <line x1={0} y1={0} x2={0} y2={-84} stroke={INK} strokeWidth={12} strokeLinecap="round" transform={`rotate(${-(F - C.runs) * 34})`} />
              <line x1={0} y1={0} x2={0} y2={-56} stroke={RED_ACCENT} strokeWidth={14} strokeLinecap="round" transform={`rotate(${-(F - C.runs) * 5})`} />
              <circle r={10} fill={INK} />
            </svg>
          </>
        ) : null}
        <CaptionBox text="◀◀ REWIND" x={w * 0.34} y={h * 0.17} start={C.runs} end={C.again - 8} size={84} rotate={-4} fill={RED_ACCENT} color="#FFFFFF" />
        <ActionWord text="MISS!" x={w * 0.68} y={h * 0.26} start={C.again - 2} size={150} rotate={8} color={P.flash} shadow={RED_ACCENT} />
        <WordCaptions words={W("time")} end={C.cons} emphasis={["lose", "time", "again"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ THE QUESTION
  const consShot = () => {
    const t = u(C.cons + 4, C.consequences + 4);
    const pal = mixPalette(P, brokenPalette, t);
    const turn = spr(f2, fps, C.consequences - 6, CALM);
    const p = u(C.cons, C.end);
    const cam: CameraShot = { position: [lerp(0.3, 0.1, p), 2.3, lerp(2.6, 1.7, p)], lookAt: [0.05, 2.45, -1], fov: 38, roll: lerp(0, -4, t) };
    return (
      <>
        <ComicStage palette={pal} halftone={{ dotSize: 7, angle: 45, strength: lerp(0.35, 0.6, t), misregistration: 3 * t }} keyLight={[-4, 7, 6]} camera={cam} flash={0.5 * hit(C.consequences, 5)} flashColor={RED_ACCENT} shake={shake(F, C.consequences, { amp: 12, dur: 10, seed: "cq" })}>
          {city(pal)}
          {t > 0.2 ? (
            <group position={[0, 0, -20]}>
              {[-6, 5, 1].map((x, i) => (
                <Lightning key={i} seed={`${f2}-c${i}`} from={[x, 22]} to={[x + (i - 1) * 2, 3]} color={RED_ACCENT} width={0.35} segments={8} jag={0.14} branches={2} />
              ))}
            </group>
          ) : null}
          {FL({ position: [0, 0, -1], eyes: turn > 0.4 ? "wide" : "happy", eyePop: 1 + 0.15 * turn, mouth: turn > 0.4 ? "open" : "smirk", head: lerp(0, 6, turn) })}
        </ComicStage>
        <ShockLines x={w * 0.5} y={h * 0.1} start={C.consequences - 4} size={230} color="#FFFFFF" />
        <WordCaptions words={W("end")} end={C.end + 30} emphasis={["consequences"]} maxWords={3} y={CAP_Y} highlight={RED_ACCENT} />
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hookA },
    { from: C.already, render: hookB },
    { from: C.city, push: "left", render: cityA },
    { from: C.people, render: cityB },
    { from: C.walls, push: "left", render: wallShot },
    { from: C.andYou, render: throughYou },
    { from: C.steal, push: "left", render: stealShot },
    { from: C.punch, push: "up", render: runUp },
    { from: C.punchWord, render: hitShot },
    { from: C.time, push: "left", render: timeShot },
    { from: C.cons, render: consShot },
  ];
  const PUSH = 10;
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const vec = (d: Dir): [number, number] => (d === "left" ? [-1, 0] : d === "right" ? [1, 0] : d === "up" ? [0, -1] : [0, 1]);
  const GUT = 26;

  return (
    <AbsoluteFill style={{ background: "#FFFFFF", fontFamily: COMIC_FONT }}>
      {shots.map((s, i) => {
        const next = shots[i + 1];
        const to = next ? next.from + (next.push ? PUSH : 0) : C.end + 30;
        if (F < s.from || F >= to) return null;
        let tx = 0;
        let ty = 0;
        if (s.push && F < s.from + PUSH) {
          const e = 1 - ease((F - s.from) / PUSH);
          const [dx, dy] = vec(s.push);
          tx = -dx * e * (w + GUT);
          ty = -dy * e * (h + GUT);
        } else if (next?.push && F >= next.from) {
          const e = ease((F - next.from) / PUSH);
          const [dx, dy] = vec(next.push);
          tx = dx * e * (w + GUT);
          ty = dy * e * (h + GUT);
        }
        return (
          <AbsoluteFill key={i} style={{ transform: tx || ty ? `translate(${tx}px, ${ty}px)` : undefined, overflow: "hidden" }}>
            {s.render()}
          </AbsoluteFill>
        );
      })}
      {audio ? <Audio src={staticFile("audio/flash/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
