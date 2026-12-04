import React, { useMemo } from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Hero, HeroProps, HeroWho, Mjolnir } from "../characters/Hero";
import { Witch, WitchProps, WitchWho } from "../characters/Witch";
import { CameraShot, ComicStage } from "../comic3d/ComicStage";
import { CastleSet } from "../comic3d/env/CastleSet";
import { SunRig } from "../comic3d/env/CentralCity";
import { Embers } from "../comic3d/env/Embers";
import { Bolt3D, V3 } from "../comic3d/InkTube";
import { Lightning } from "../comic3d/Lightning";
import { getFlatMaterial } from "../comic3d/materials";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { ComicPalette, INK, mixHex, RED_ACCENT } from "../comic3d/palette";
import { prop } from "../comic3d/props";
import { ToonMesh } from "../comic3d/ToonMesh";
import { addShake, boilStep, clamp01, lerp, onTwos, punchIn, shake, smooth01, spr } from "../comic3d/timing";
import voice from "../data/army.audio.json";
import timeline from "../data/army.timeline.json";
import { witchPalette } from "./DoomWitches";
import { Burst } from "./fx";

// "Who is on Doom's side - and are the Avengers doomed?" - every cut, gesture and sound comes from the voiceover cues.
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const W = (id: string, a = 0, b?: number) => L[id].words.slice(a, b);
const C = timeline.cues;
export const ARMY_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const GREEN = "#7DFF5A";
const GOLD = "#FFC83C";
const P = witchPalette;
const YELLOW = "#FFD84A";
const ROBE: Record<WitchWho, string> = { wanda: "#B8202C", hela: "#1E5A3C", clea: "#6A3FB0" };
const WHO: WitchWho[] = ["wanda", "clea", "hela"];
/** Doom's army at dusk: green fire under a bruised sky. */
const warPalette: ComicPalette = { ...P, sky: "#2A2470", skyGlow: "#5AC88A", cloud: "#3A3490", far: "#34307C", stone: "#9C98D0", stoneDark: "#6C68AC", shadow: "#3E3A8C", dot: "#141040" };
/** The Sentinels: hot magenta sky. */
const sentPalette: ComicPalette = { ...P, sky: "#7A1E6A", skyGlow: "#FF7AB0", cloud: "#9A2E84", far: "#6A1A5C", stone: "#D8A4D0", stoneDark: "#A86CA4", shadow: "#5A2A6A", dot: "#3A0A34", flash: "#FFD0E0" };
/** Thor's storm. */
const stormPalette: ComicPalette = { ...P, sky: "#1E2A6A", skyGlow: "#8AA8FF", cloud: "#2E3A8A", far: "#263070", stone: "#A8B4E0", stoneDark: "#7480B8", shadow: "#34407C", dot: "#101840", flash: "#FFF6C0" };
/** The heroes: warm daylight. */
const heroPalette: ComicPalette = { ...P, sky: "#3A7AD8", skyGlow: "#FFD89A", cloud: "#6A9AE8", far: "#4A82D0", stone: "#F0DCB4", stoneDark: "#C8A878", shadow: "#6A5A8A", dot: "#3A2A50", flash: "#FFFFFF" };
const shaftCache = new Map<string, THREE.MeshBasicMaterial>();
const shaftMat = (color: string, opacity: number) => {
  let m = shaftCache.get(color);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    shaftCache.set(color, m);
  }
  m.opacity = opacity;
  return m;
};

export const DoomArmy: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const impactAt = (t: number) => F >= t && F < t + 2;
  const beat = (voice.onset as number[])[Math.min(F, voice.onset.length - 1)] ?? 0;
  const amp = (timeline.amp as number[])[Math.min(F, timeline.amp.length - 1)] ?? 0;
  const stageOf = (pal: ComicPalette) => ({ palette: pal, halftone: { dotSize: 7, angle: 45, strength: 0.3 }, keyLight: [-6, 9, 5] as V3, keyIntensity: 0, ambient: 0.12, fog: [14, 70] as [number, number] });
  const CAP_Y = 0.77;
  const bob = (i: number) => Math.sin(f2 * 0.11 + i * 1.7) * 0.018;
  const sway = (i: number) => Math.sin(f2 * 0.09 + i * 2.1) * 2.5;

  const glowLight = (at: V3, color: string, k = 1, reach = 7) => (k <= 0.02 ? null : <pointLight position={at} color={color} intensity={6.5 * k} distance={reach} decay={1.4} />);
  const shafts = (color: string, from: V3 = [-2.6, 6.5, -3.4], k = 1) =>
    [0, 1, 2].map((i) => (
      <mesh key={i} geometry={plane} material={shaftMat(color, (0.05 - i * 0.011) * k * (0.85 + 0.15 * Math.sin(F * 0.05 + i * 2)))} position={[from[0] + i * 1.9, from[1], from[2] - i * 0.5]} rotation={[0, 0, 0.42]} scale={[1.5 - i * 0.25, 17, 1]} />
    ));
  const castle = (pal: ComicPalette = P, ember = GREEN, sun = "#E2EAFF") => (
    <>
      <SunRig from={[-6, 8, 5]} color={sun} intensity={1.12} sky={mixHex(pal.skyGlow, "#6C7CF0", 0.5)} bounce={mixHex(ember, "#3FB870", 0.5)} fill={0.3} rim={ember} rimFrom={[6, 5, -8]} rimIntensity={1.0} target={[0, 0, 0]} />
      {[-2.1, 2.1].map((x, i) => (
        <pointLight key={x} position={[x, 1.7, -3.1]} color={mixHex(ember, "#FFFFFF", 0.3)} intensity={4.5 + 1.5 * Math.sin(f2 * 0.6 + i * 2)} distance={7} decay={1.4} />
      ))}
      {shafts(mixHex(ember, "#DCE6FF", 0.55))}
      <CastleSet palette={pal} boil={boil} frame={F} bannerColor={pal.roof} />
      {[-3.3, 0, 3.3].map((x) => (
        <group key={x} position={[x, 0.2, -5.9]}>
          <mesh geometry={plane} material={getFlatMaterial(mixHex(ember, pal.sky, 0.62), 0.9)} position={[0, 3.3, -0.1]} scale={[3.0, 6.6, 1]} />
          <ToonMesh geometry={prop("arch")} color={pal.stoneDark} outlineWidth={0.05} boil={boil} scale={1.45} />
        </group>
      ))}
      {[-1.65, 1.65].map((x) => (
        <ToonMesh key={x} geometry={prop("column")} color={pal.stone} outlineWidth={0.045} boil={boil} position={[x, 0.2, -5.7]} scale={[1.1, 1.25, 1.1]} />
      ))}
      {[-3.1, 3.1].map((x) => (
        <ToonMesh key={`c${x}`} geometry={prop("column")} color={pal.stone} outlineWidth={0.045} boil={boil} position={[x, 0, -2.4]} scale={0.8} />
      ))}
      <Embers frame={F} fps={fps} count={30} color={ember} area={[8, 6, 9]} center={[0, 0]} size={0.06} seed="te" />
    </>
  );
  /** A label with no box: slanted letters on a brush stroke. */
  const tag = (text: string, x: number, y: number, start: number, size: number, color: string, end = 1e9) => {
    if (F < start || F >= end) return null;
    const a = spr(F, fps, start, { damping: 13, stiffness: 220, mass: 0.5 });
    const wpx = text.length * size * 0.56;
    return (
      <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) scale(${0.6 + 0.4 * a}) rotate(-4deg)`, opacity: Math.min(1, a * 2), whiteSpace: "nowrap" }}>
        <div style={{ position: "absolute", left: "50%", top: "86%", width: wpx * a, height: size * 0.2, transform: "translateX(-50%) skewX(-30deg)", background: `linear-gradient(90deg, transparent, ${color} 18%, ${color} 70%, transparent)`, borderRadius: size }} />
        <span style={{ position: "relative", fontFamily: COMIC_FONT, fontSize: size * 1.15, lineHeight: 1, color: "#FFFFFF", WebkitTextStroke: `${Math.round(size * 0.13)}px ${INK}`, paintOrder: "stroke fill", letterSpacing: 3 }}>{text}</span>
      </div>
    );
  };
  const WT = (who: WitchWho, at: V3, p: Partial<WitchProps> = {}) => {
    const i = WHO.indexOf(who);
    return <Witch key={who} who={who} color={ROBE[who]} scale={1.02} boil={boil} shadowColor={P.shadow} name={who} frame={f2} fps={fps} {...p} position={[at[0], at[1] + bob(i), at[2]]} armL={(p.armL ?? 8) + sway(i)} armR={(p.armR ?? 8) - sway(i)} />;
  };
  /** Any cast member, alive (blinks, breathing, eye darts) and animated on twos. */
  const HR = (who: HeroWho, at: V3, p: Partial<HeroProps> = {}, key?: string) => <Hero key={key ?? who} who={who} frame={f2} fps={fps} boil={boil} shadowColor={P.shadow} name={key ?? who} {...p} position={at} />;
  const DM = (p: Partial<HeroProps> = {}, at: V3 = [0, 0, 0]) => HR("doom", [at[0], at[1] + bob(0), at[2]], { scale: 1.08, glow: 0.5 + 0.4 * beat, armL: 14 + sway(0), armR: 14 - sway(0), head: Math.sin(f2 * 0.05) * 2, ...p });
  /** A Sentinel: the same drawn figure as everyone else, three times the size. */
  const SN = (at: V3, key: string, p: Partial<HeroProps> = {}) => HR("sentinel", at, { scale: 3.2, glow: 0.6 + 0.4 * beat, armL: 10 + sway(1), armR: 10 - sway(2), ...p }, key);
  /** An open battlefield under a heavy sky: ground, sun, embers. */
  const field = (pal: ComicPalette, ember: string, sun = "#FFE2C8") => (
    <>
      <SunRig from={[-6, 9, 6]} color={sun} intensity={1.15} sky={mixHex(pal.skyGlow, "#6C7CF0", 0.4)} bounce={mixHex(ember, pal.stone, 0.5)} fill={0.35} rim={ember} rimFrom={[6, 5, -8]} rimIntensity={1.0} target={[0, 0, -2]} />
      <ToonMesh shape="box" args={[80, 0.4, 80]} color={pal.stone} outlineWidth={0} position={[0, -0.2, -20]} />
      {Array.from({ length: 9 }, (_, i) => <ToonMesh key={i} shape="box" args={[80, 0.02, 0.07]} color={pal.stoneDark} outlineWidth={0} position={[0, 0.012, 4 - i * 3.2]} />)}
      {Array.from({ length: 9 }, (_, i) => <ToonMesh key={`v${i}`} shape="box" args={[0.07, 0.02, 60]} color={pal.stoneDark} outlineWidth={0} position={[-12.8 + i * 3.2, 0.012, -14]} />)}
      {shafts(mixHex(ember, "#FFFFFF", 0.5), [-3, 7, -6])}
      <Embers frame={F} fps={fps} count={36} color={ember} area={[12, 7, 12]} center={[0, -3]} size={0.07} seed="fe" />
    </>
  );
  /** A glowing crack of magic on the ground. */
  const groundGlow = (at: V3, s: number, color: string) => (s <= 0.02 ? null : <mesh geometry={plane} material={getFlatMaterial(color, 0.55)} position={[at[0], 0.03, at[2]]} rotation={[-Math.PI / 2, 0, Math.PI / 4]} scale={[s, s, 1]} />);
  const up = (t: number, d = 14, k = 70) => (F >= t ? spr(F, fps, t, { damping: d, stiffness: k, mass: 1 }) : 0);

  // ============================================================ HOOK: Doom ... is not coming alone
  const hook = () => {
    const p = u(0, C.first);
    const k = up(C.alone - 8, 16, 60);
    const cam: CameraShot = { position: [lerp(-0.25, 0.3, p), lerp(2.15, 1.5, k), lerp(3.4, 9.4, k)], lookAt: [0, lerp(2.3, 3.3, k), lerp(0, -2, k)], fov: 52, roll: lerp(-2.5, 1, p) };
    const wy = lerp(-3.4, 0, clamp01(k * 1.3 - 0.1));
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.5 * hit(0, 4) + 0.6 * hit(C.alone, 5) + 0.7 * hit(C.doomed, 5)} flashColor={GREEN} impact={impactAt(C.doomed)} punch={punchIn(F, fps, C.doomed, 0.06, 9)} shake={addShake(shake(F, 0, { amp: 9, dur: 8, seed: "h0" }), shake(F, C.alone, { amp: 10, dur: 14, seed: "h1" }), shake(F, C.doomed, { amp: 13, dur: 10, seed: "h2" }))}>
          {field(warPalette, GREEN)}
          {k > 0.02 ? [[-3.5, -7], [3.5, -7], [0, -11.5]].map(([x, z], i) => SN([x, lerp(-9.6, 0, clamp01(k * 1.2 - i * 0.1)), z], `s${i}`, { armR: 10 + (i === 1 ? 120 * hit(C.doomed, 20) : 0) })) : null}
          {k > 0.05 ? WT("hela", [0, lerp(-3.4, 2.2, clamp01(k * 1.3 - 0.2)), -1.4], { glow: 0.7 + 0.3 * beat, glowColor: GREEN, armL: 40, armR: 40 }) : null}
          {k > 0.05 ? WT("wanda", [-1.6, wy, -0.5], { glow: 0.5 + 0.4 * beat, glowColor: GREEN }) : null}
          {k > 0.05 ? WT("clea", [1.6, wy, -0.5], { glow: 0.5 + 0.4 * beat, glowColor: GREEN }) : null}
          {glowLight([0, 2.4, 1.4], GREEN, 0.6 + 0.4 * hit(C.doomed, 8), 7)}
          {DM({ glow: 0.7 + 0.3 * beat + 0.3 * hit(C.doomed, 12), armL: 14 + 30 * k, armR: 14 + 30 * k + 70 * hit(C.doomed, 16), head: lerp(-5, 0, u(0, 30)) })}
        </ComicStage>
        <Caption lines={["DOOM IS NOT", "*COMING ALONE*"]} start={2} end={C.and_ + 6} y={CAP_Y} size={118} highlight={GREEN} />
        {F >= C.and_ + 6 ? <WordCaptions words={W("hook", 7)} end={C.first} emphasis={["avengers", "doomed"]} y={CAP_Y} highlight={GREEN} /> : null}
      </>
    );
  };

  // ============================================================ 1: Doom raises an army of Sentinels out of the ground
  const SENT_AT: [number, number][] = [[-3.3, -5], [3.3, -5], [0, -9.5], [-6.4, -12], [6.4, -12]];
  const sentCap = (hl: string) => <WordCaptions words={W("sent")} end={C.second} emphasis={["army", "sentinels", "hunt", "x-men", "him"]} y={CAP_Y} highlight={hl} />;
  const sentA = () => {
    const p = u(C.first, C.robots);
    const cam: CameraShot = { position: [lerp(-1.2, 0.7, p), lerp(1.0, 0.8, p), lerp(8.4, 7.4, p)], lookAt: [0, lerp(2.0, 3.7, p), -3], fov: 54, roll: lerp(-3, 2, p) };
    const g = up(C.first + 4, 14, 90);
    return (
      <>
        <ComicStage {...stageOf(sentPalette)} fog={[22, 80]} camera={cam} flash={0.5 * hit(C.army, 5) + 0.7 * hit(C.sentinels, 5)} flashColor={GREEN} impact={impactAt(C.sentinels)} shake={addShake(shake(F, C.army, { amp: 9, dur: 30, seed: "s0" }), shake(F, C.sentinels, { amp: 13, dur: 12, seed: "s1" }))} punch={punchIn(F, fps, C.sentinels, 0.05, 8)}>
          {field(sentPalette, GREEN, "#FFD8E8")}
          {SENT_AT.map(([x, z], i) => SN([x, lerp(-9.8, 0, up(C.army - 6 + i * 5, 15, 55)), z], `s${i}`))}
          {groundGlow([0.5, 0, 1.6], 2.6 * g * (0.85 + 0.15 * Math.sin(F * 0.5)), GREEN)}
          {glowLight([0.4, 0.7, 2.2], GREEN, g, 8)}
          {DM({ glow: 1, armR: -4, armL: 30 + 30 * g, lean: 9 * g, pose: { legR: [22, -30], legL: [-16, 10] } }, [0, 0, 1.4])}
        </ComicStage>
        {tag("NO. 1 · SENTINELS", w * 0.5, h * 0.14, C.sentinels - 2, 64, RED_ACCENT)}
        {sentCap(GREEN)}
      </>
    );
  };
  const sentB = () => {
    const p = u(C.robots, C.now);
    const fire = F >= C.hunt - 2;
    const cam: CameraShot = { position: [lerp(-1.7, -0.7, p), lerp(1.2, 1.5, p), lerp(7.6, 6.9, p)], lookAt: [0.15, lerp(3.0, 3.4, p), -1], fov: 54, roll: lerp(2.5, -2, p) };
    return (
      <>
        <ComicStage {...stageOf(sentPalette)} fog={[22, 80]} camera={cam} flash={0.5 * hit(C.robots, 4) + 0.9 * hit(C.hunt - 2, 5)} flashColor="#FF4A3C" impact={impactAt(C.hunt - 2)} shake={addShake(shake(F, C.hunt - 2, { amp: 15, dur: 12, seed: "sb" }), [0, Math.abs(Math.sin(f2 * 0.24)) > 0.96 ? 5 : 0])} punch={punchIn(F, fps, C.hunt - 2, 0.06, 8)}>
          {field(sentPalette, GREEN, "#FFD8E8")}
          {SN([-5, 0, -10], "b0")}
          {SN([5.4, 0, -11], "b1")}
          {SN([1.15, 0, -3.2], "hunter", { armL: 62 + 14 * Math.sin(f2 * 0.2) - 40 * hit(C.hunt, 14), armR: 20, lean: -5 + 9 * hit(C.hunt, 12), glow: 1 })}
          {HR("cyclops", [-0.85, 0, 1.6], { glow: fire ? 1 : 0.4, lean: fire ? -5 : 0, pose: { armL: [-80, 160], legR: [10, 4], legL: [-12, -4] }, armR: 16 })}
          {fire ? <Bolt3D seed={`op${f2}`} from={[-0.8, 2.42, 1.7]} to={[1.05, 5.9, -3.0]} color="#FF2A2A" radius={0.13} segments={6} jag={0.04} /> : null}
          {glowLight([-0.6, 2.6, 2.2], "#FF4A3C", fire ? 0.9 : 0, 6)}
          {glowLight([1.0, 5.6, -2.2], "#FF4A3C", hit(C.hunt - 2, 14), 9)}
          <Burst frame={f2} fps={fps} start={C.hunt - 2} at={[1.05, 5.9, -2.9]} size={0.95} color="#FF4A3C" />
        </ComicStage>
        {tag("NO. 1 · SENTINELS", w * 0.5, h * 0.14, 0, 64, RED_ACCENT)}
        {tag("BUILT TO HUNT MUTANTS", w * 0.5, h * 0.205, C.robots + 6, 44, "#FF4A3C")}
        {sentCap("#FF6A5A")}
      </>
    );
  };
  const sentC = () => {
    const p = u(C.now, C.second);
    const sal = up(C.him - 4, 12, 130);
    const cam: CameraShot = { position: [lerp(0.5, -0.2, p), 1.2, lerp(8.6, 7.6, p)], lookAt: [0, lerp(2.8, 3.2, p), -3], fov: 54, roll: lerp(-2, 1.5, p) };
    return (
      <>
        <ComicStage {...stageOf(sentPalette)} fog={[22, 80]} camera={cam} flash={0.5 * hit(C.now, 4) + 0.8 * hit(C.him, 5)} flashColor={GREEN} impact={impactAt(C.him)} shake={shake(F, C.him, { amp: 12, dur: 10, seed: "sc" })} punch={punchIn(F, fps, C.him, 0.05, 8)}>
          {field(sentPalette, GREEN, "#FFD8E8")}
          {SENT_AT.map(([x, z], i) => SN([x, 0, z], `s${i}`, { armR: 10 + 150 * clamp01(sal - i * 0.06), glow: 0.6 + 0.4 * sal }))}
          {glowLight([0, 2.5, 2.6], GREEN, 0.5 + 0.5 * sal, 7)}
          {DM({ glow: 1, armR: 30 + 110 * sal, armL: 24, head: 3 }, [0, 0, 1.4])}
        </ComicStage>
        {tag("NO. 1 · SENTINELS", w * 0.5, h * 0.14, 0, 64, RED_ACCENT)}
        {sentCap(GREEN)}
      </>
    );
  };

  // ============================================================ 2: the three witches, one is the Scarlet Witch
  const witch = () => {
    const p = u(C.second, C.thor);
    const z = u(C.one, C.scarlet);
    const off = 1 - (1 - clamp01((F - (C.scarlet - 4)) / 9)) ** 2;
    const cam: CameraShot = { position: [lerp(0.5, -1.35, z), lerp(1.9, 2.1, z), lerp(7.5, 4.5, z) - 0.3 * p], lookAt: [lerp(0, -1.45, z), lerp(2.1, 1.85, z), 0.35 * z], fov: 50, roll: lerp(2, -2, p) };
    return (
      <>
        <ComicStage {...stageOf(P)} camera={cam} flash={0.4 * hit(C.second, 4) + 0.5 * hit(C.witches, 4) + 0.9 * hit(C.scarlet - 2, 5)} flashColor={F >= C.scarlet - 3 ? "#FF3350" : GREEN} impact={impactAt(C.scarlet - 2)} shake={shake(F, C.scarlet - 2, { amp: 13, dur: 10, seed: "sw" })} punch={punchIn(F, fps, C.scarlet - 2, 0.06, 8)}>
          {castle(P, F >= C.scarlet - 2 ? "#FF3350" : GREEN)}
          {WT("hela", [0, 2.15, -1.4], { glow: 0.6 + 0.3 * beat, glowColor: GREEN, armL: 36, armR: 36 })}
          {DM({ glow: 0.8, armL: 24, armR: 24, scale: 1.1 }, [0, 0, -0.25])}
          {WT("clea", [1.45, 0, 0.35], { glow: 0.5 + 0.3 * beat, glowColor: GREEN })}
          {WT("wanda", [-1.45, 0, 0.35], { reveal: off, glow: 0.5 + 0.5 * off, glowColor: off > 0.5 ? "#FF3350" : GREEN, armL: 8 + 40 * off, armR: 8 + 40 * off, mood: "angry" })}
          {glowLight([-1.45, 2.0, 1.8], "#FF3350", off, 6)}
          <Burst frame={f2} fps={fps} start={C.scarlet - 3} at={[-1.45, 2.0, -0.1]} size={0.5} color="#FF3350" />
        </ComicStage>
        {tag("NO. 2 · THE WITCHES", w * 0.5, h * 0.14, C.three, 60, RED_ACCENT, C.scarlet - 4)}
        {tag("SCARLET WITCH", w * 0.5, h * 0.14, C.scarlet - 2, 68, "#FF3350")}
        <WordCaptions words={W("witch")} end={C.thor} emphasis={["three", "witches", "scarlet", "witch"]} y={CAP_Y} highlight={F >= C.one ? "#FF5A6E" : GREEN} />
      </>
    );
  };

  // ============================================================ Thor swings Mjolnir ... Doom catches it with one bare hand
  const thor = () => {
    const p = u(C.thor, C.how);
    const leap = u(C.attacks - 8, C.doomT);
    const caught = F >= C.doomT;
    const fl = up(C.plan - 12, 15, 90);
    const held = caught && fl < 0.04;
    const strain = held ? Math.sin(F * 1.9) * 0.018 : 0;
    const tx = lerp(lerp(-2.0, -1.6, leap), -1.72, fl) + strain;
    const ty = Math.sin(leap * Math.PI) * 0.55 + Math.sin(Math.min(1, fl) * Math.PI) * 0.35;
    const reach = u(C.attacks - 2, C.doomT - 1);
    const zoom = u(C.attacks, C.doomT + 8);
    const cam: CameraShot = { position: [lerp(-0.8, -0.1, p), lerp(1.3, 1.75, p), lerp(8.9, 7.7, zoom)], lookAt: [lerp(-0.4, -0.25, p), 1.95, 0], fov: 50, roll: lerp(-3, 2, p) };
    return (
      <>
        <ComicStage {...stageOf(stormPalette)} fog={[24, 90]} camera={cam} flash={0.6 * hit(C.thor + 3, 5) + 0.95 * hit(C.doomT, 5) + 0.7 * hit(C.plan - 8, 5)} flashColor={caught ? GREEN : YELLOW} impact={impactAt(C.doomT)} shake={addShake(shake(F, C.doomT, { amp: 17, dur: 12, seed: "t1" }), shake(F, C.plan - 8, { amp: 13, dur: 10, seed: "t2" }), held ? [Math.sin(F * 2.3) * 2.5, 0] : [0, 0])} punch={punchIn(F, fps, C.doomT, 0.07, 9)}>
          {field(stormPalette, caught ? GREEN : YELLOW, "#E8ECFF")}
          {SN([5.6, 0, -10], "bg1")}
          {SN([-6, 0, -12], "bg2")}
          {glowLight([tx + 0.6, 2.6, 1.2], YELLOW, caught ? 0.25 : 0.6 + 0.4 * beat, 6)}
          {glowLight([0.4, 2.3, 1.2], GREEN, caught ? 0.7 + 0.3 * hit(C.plan - 8, 10) : 0.2, 7)}
          {DM({ glow: caught ? 1 : 0.7, armL: lerp(14, 90, reach), armR: 14 + 20 * fl, lean: -4 * hit(C.doomT, 8) + 5 * fl, head: caught ? -6 : 0, scale: 1.08 }, [1.38, 0, 0])}
          {HR("thor", [tx, ty, 0.1], { armR: lerp(lerp(165, 86, leap), 24, fl), armL: 20 + 30 * leap - 20 * fl, lean: lerp(lerp(-6, 10, leap), -22, fl), mood: fl > 0.04 ? "sad" : caught ? "wide" : "angry", item: fl < 0.04, pose: fl > 0.04 ? { legR: [26, -18], legL: [-4, 24] } : { legR: [lerp(6, 24, leap), 2], legL: [lerp(-6, -22, leap), -6] } })}
          {fl >= 0.04 ? <Mjolnir position={[0.16, 2.3, 0.2]} rotation={1.15} scale={1.05} boil={boil} /> : null}
          {F >= C.thor + 3 && !caught ? <group position={[0, 0, -0.3]}><Lightning from={[tx - 0.6 + (f2 % 5) * 0.5, 7]} to={[tx + 0.6, ty + 3.2]} seed={`th${f2}`} color={YELLOW} width={0.12} branches={2} /></group> : null}
          {held && F % 4 < 3 ? <group position={[0, 0, 0.35]}><Lightning from={[0.2, 2.3]} to={[tx + 0.3, ty + 2.0]} seed={`dg${f2}`} color={GREEN} width={0.07} branches={1} /></group> : null}
          <Burst frame={f2} fps={fps} start={C.doomT} at={[0.12, 2.3, 0.4]} size={0.55} color={GREEN} />
          <Burst frame={f2} fps={fps} start={C.plan - 10} at={[-0.9, 2.0, 0.4]} size={0.6} color={GREEN} />
        </ComicStage>
        {tag("THOR", w * 0.27, h * 0.15, C.thor + 4, 70, YELLOW, C.doomT)}
        {tag("ONE HAND", w * 0.62, h * 0.2, C.doomT + 4, 62, GREEN, C.plan - 10)}
        <WordCaptions words={W("thor")} end={C.how} emphasis={["thor", "attacks", "doom", "not", "plan"]} y={CAP_Y} highlight={caught ? GREEN : YELLOW} />
      </>
    );
  };

  // ============================================================ so how do the Avengers stop him?
  const how = () => {
    const p = u(C.how, C.teams);
    const cam: CameraShot = { position: [lerp(-0.4, 0.3, p), lerp(1.5, 1.7, p), lerp(8.6, 7.9, p)], lookAt: [0, lerp(2.6, 2.9, p), -1], fov: 52, roll: lerp(1.5, -1.5, p) };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.4 * hit(C.how, 4) + 0.5 * hit(C.stop, 4)} flashColor={GREEN} punch={punchIn(F, fps, C.stop, 0.05, 8)}>
          {field(warPalette, GREEN)}
          {DM({ glow: 1, armL: 50, armR: 50, scale: 2.4, shadow: false }, [0, 0.2, -3.6])}
          {glowLight([0, 4.4, -1.6], GREEN, 0.9, 10)}
          {HR("thor", [-1.02, 0, 2.5], { scale: 0.84, mood: "angry", armR: 24 })}
          {HR("sam", [1.02, 0, 2.5], { scale: 0.84, armL: 30 })}
          {HR("steve", [0, 0, 3.0], { scale: 0.84, armL: 14, armR: 14 })}
        </ComicStage>
        {[0, 1].map((i) => <ActionWord key={i} text="?" x={w * [0.16, 0.84][i]} y={h * 0.16} start={C.stop - 4 + i * 4} size={170} rotate={[-10, 10][i]} color="#FFFFFF" shadow={RED_ACCENT} />)}
        <WordCaptions words={W("how")} end={C.teams} emphasis={["avengers", "stop"]} y={CAP_Y} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ three teams have to fight as one: each team up close
  type Member = { who: HeroWho; x: number; z: number; lift?: number; s?: number; p?: Partial<HeroProps> };
  const lineup = (ms: Member[], from: number, to: number, hl: string, label: string | null, sub?: string) => () => {
    const q = u(from, to);
    const cam: CameraShot = { position: [lerp(-0.45, 0.45, q), lerp(1.6, 1.8, q), lerp(7.5, 6.9, q)], lookAt: [0, 2.15, 0.4], fov: 50, roll: lerp(-2, 2, q) };
    return (
      <>
        <ComicStage {...stageOf(heroPalette)} fog={[24, 90]} camera={cam} flash={0.7 * hit(from, 4) + (from === C.teams ? 0.7 * hit(C.asOne, 5) : 0)} flashColor="#FFFFFF" shake={shake(F, from, { amp: 9, dur: 8, seed: `l${from}` })} punch={punchIn(F, fps, from === C.teams ? C.asOne : from, 0.05, 8)}>
          {field(heroPalette, hl, "#FFF2DC")}
          {[...ms].sort((a, b) => a.z - b.z).map((m, i) => {
            const a = spr(F, fps, from + i, { damping: 12, stiffness: 190, mass: 0.5 });
            return HR(m.who, [m.x, lerp(-0.45, 0, a), m.z], { scale: (m.s ?? 1) * (0.92 + 0.08 * a), pose: m.lift ? { lift: m.lift + Math.sin(f2 * 0.12 + i) * 0.05 } : undefined, shadow: !m.lift, ...m.p });
          })}
        </ComicStage>
        {label ? tag(label, w * 0.5, h * 0.13, from + 1, 78, hl) : null}
        {sub ? tag(sub, w * 0.5, h * 0.195, from + 5, 42, "#8AD8A0") : null}
        <WordCaptions words={W("teams")} end={C.but} emphasis={["three", "one", "avengers", "x-men", "fantastic", "four"]} y={CAP_Y} highlight={hl} />
      </>
    );
  };
  const leaders = lineup([{ who: "steve", x: 0, z: 1.5 }, { who: "cyclops", x: -1.0, z: 0.6 }, { who: "reed", x: 1.0, z: 0.6 }, { who: "thor", x: -0.52, z: -0.5, s: 1.06 }, { who: "yelena", x: 0.52, z: -0.5, s: 1.04 }], C.teams, C.avengers, GOLD, null);
  const avengers = lineup([{ who: "steve", x: 0, z: 1.5 }, { who: "thor", x: -1.0, z: 0.6, p: { armR: 30 } }, { who: "yelena", x: 1.0, z: 0.6 }, { who: "bucky", x: -0.52, z: -0.5, s: 1.06 }, { who: "guardian", x: 0.52, z: -0.5, s: 1.06 }, { who: "sam", x: 0, z: -1.3, lift: 1.55, p: { armL: 30, armR: 20 } }], C.avengers, C.xmen, "#FF5A4A", "AVENGERS", "+ THE NEW AVENGERS");
  const xmen = lineup([{ who: "cyclops", x: 0, z: 1.5, p: { glow: 0.9 } }, { who: "gambit", x: -1.0, z: 0.6, p: { armR: 55, glow: 0.9 } }, { who: "mystique", x: 1.0, z: 0.6 }, { who: "magneto", x: 0, z: -1.2, lift: 1.5, p: { armL: 40, armR: 40 } }], C.xmen, C.four, "#FFD84A", "X-MEN");
  const four = lineup([{ who: "reed", x: 0, z: 1.5 }, { who: "sue", x: -1.0, z: 0.6 }, { who: "johnny", x: 1.02, z: 0.5, lift: 0.5, p: { glow: 1, armR: 30 } }, { who: "thing", x: 0, z: -0.6, s: 1.34, p: { armL: 26, armR: 26 } }], C.four, C.but, "#7AC8FF", "FANTASTIC FOUR");

  // ============================================================ but in the trailer ... they're fighting each other
  const fight = () => {
    const p = u(C.but, C.even);
    const inn = up(C.but + 2, 13, 150);
    const fire = F >= C.fighting - 2;
    const push = up(C.other - 2, 13, 120);
    const sx = lerp(-2.7, -1.38, inn) + 0.4 * push;
    const cx = lerp(2.7, 1.3, inn) + 0.1 * push;
    const sh: V3 = [sx + 1.1, 2.14, 0.15];
    const cam: CameraShot = { position: [lerp(0.5, -0.3, p), lerp(1.75, 1.6, p), lerp(7.2, 6.5, p)], lookAt: [0, 1.95, 0], fov: 50, roll: lerp(3, -3, p) };
    return (
      <>
        <ComicStage {...stageOf(heroPalette)} fog={[24, 90]} camera={cam} flash={0.9 * hit(C.fighting - 2, 5) + 0.5 * hit(C.other, 4)} flashColor="#FF4A3C" impact={impactAt(C.fighting - 2)} shake={addShake(shake(F, C.fighting - 2, { amp: 16, dur: 12, seed: "f1" }), shake(F, C.other, { amp: 9, dur: 8, seed: "f2" }), fire ? [Math.sin(F * 2.1) * 2, 0] : [0, 0])} punch={punchIn(F, fps, C.fighting - 2, 0.07, 9)}>
          {field(heroPalette, "#FF4A3C", "#FFF2DC")}
          {HR("sam", [sx, 0, 0], { facing: -1, armL: lerp(26, 86, up(C.fighting - 8, 12, 200)), armR: 30, lean: fire ? 6 - 10 * push : 0, pose: { legR: [20, -6], legL: [-18, 8] } })}
          {HR("cyclops", [cx, 0, 0], { glow: fire ? 1 : 0.5, lean: fire ? 4 : 0, pose: { armR: [80, -160], legR: [12, 4], legL: [-14, -4] }, armL: 16 })}
          {fire ? <Bolt3D seed={`op${f2}`} from={[cx - 0.14, 2.42, 0.15]} to={sh} color="#FF2A2A" radius={0.11} segments={5} jag={0.03} /> : null}
          {glowLight([sh[0] + 0.2, 2.2, 1.2], "#FF4A3C", fire ? 0.7 + 0.3 * beat : 0, 7)}
          {fire && F % 3 === 0 ? <Burst frame={f2} fps={fps} start={F - 2} at={[sh[0] + 0.12, sh[1], 0.35]} size={0.22} color="#FFD84A" /> : null}
          <Burst frame={f2} fps={fps} start={C.fighting - 2} at={[sh[0] + 0.1, sh[1], 0.3]} size={0.32} color="#FF4A3C" />
        </ComicStage>
        {tag("IN THE TRAILER", w * 0.5, h * 0.13, C.but + 6, 60, RED_ACCENT)}
        <ActionWord text="VS" x={w * 0.5} y={h * 0.25} start={C.fighting - 2} size={190} rotate={-6} color="#FFD84A" shadow={RED_ACCENT} />
        <WordCaptions words={W("fight")} end={C.even} emphasis={["trailer", "fighting", "each", "other"]} y={CAP_Y} highlight="#FF6A5A" />
      </>
    );
  };

  // ============================================================ even Thor says it: we're going to need a miracle
  const miracle = () => {
    const p = u(C.even, C.so);
    const cam: CameraShot = { position: [lerp(0.45, -0.25, p), lerp(2.2, 2.3, p), lerp(3.7, 2.95, p)], lookAt: [0, lerp(2.2, 2.3, p), 0], fov: 46, roll: lerp(2, -1.5, p) };
    return (
      <>
        <ComicStage {...stageOf(stormPalette)} fog={[24, 90]} camera={cam} flash={0.4 * hit(C.even, 4) + 0.6 * hit(C.were, 5) + 0.6 * hit(C.miracle, 5)} flashColor={YELLOW} punch={punchIn(F, fps, C.miracle, 0.05, 8)} shake={shake(F, C.miracle, { amp: 8, dur: 8, seed: "mr" })}>
          {field(stormPalette, YELLOW, "#E8ECFF")}
          {SN([4.6, 0, -9], "m1")}
          {SN([-6.6, 0, -12], "m2")}
          {glowLight([-0.6, 2.6, 1.4], YELLOW, 0.3 + 0.3 * beat, 6)}
          {HR("thor", [0, 0, 0], { mood: F >= C.were ? "sad" : "neutral", armR: 12, armL: 12, head: lerp(4, -3, p), lean: -1 })}
          {F % 11 < 3 ? <group position={[0, 0, -3.5]}><Lightning from={[-2.6 + (f2 % 5) * 1.1, 8]} to={[-1.8 + (f2 % 4) * 1.0, 3.4]} seed={`mz${f2}`} color={YELLOW} width={0.12} branches={1} /></group> : null}
        </ComicStage>
        {tag("THOR", w * 0.5, h * 0.13, C.even + 6, 66, YELLOW, C.were - 2)}
        <Caption lines={["“WE'RE GOING TO", "NEED *A MIRACLE*”"]} start={C.were} y={CAP_Y} size={104} highlight={YELLOW} />
        {F < C.were ? <WordCaptions words={W("miracle", 0, 4)} end={C.were} emphasis={["thor"]} y={CAP_Y} highlight={YELLOW} /> : null}
      </>
    );
  };

  // ============================================================ so ... are they doomed?
  const endShot = () => {
    const p = u(C.so, C.end);
    const cam: CameraShot = { position: [lerp(0.4, -0.3, p), 1.5, lerp(9.8, 8.8, p)], lookAt: [0, lerp(3.1, 3.4, p), -2], fov: 52, roll: lerp(1.5, -1, p) };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.4 * hit(C.so, 4) + 0.7 * hit(C.doomedEnd, 5)} flashColor={GREEN} impact={impactAt(C.doomedEnd)} punch={punchIn(F, fps, C.doomedEnd, 0.06, 9)} shake={shake(F, C.doomedEnd, { amp: 12, dur: 10, seed: "en" })}>
          {field(warPalette, GREEN)}
          {[[-3.5, -7], [3.5, -7], [0, -11.5]].map(([x, z], i) => SN([x, 0, z], `s${i}`, { armR: 10 + 140 * hit(C.doomedEnd, 30) }))}
          {WT("hela", [0, 2.2, -1.4], { glow: 0.7 + 0.3 * beat, glowColor: GREEN, armL: 40, armR: 40 })}
          {WT("wanda", [-1.6, 0, -0.5], { glow: 0.5 + 0.4 * beat, glowColor: GREEN })}
          {WT("clea", [1.6, 0, -0.5], { glow: 0.5 + 0.4 * beat, glowColor: GREEN })}
          {glowLight([0, 2.4, 1.4], GREEN, 0.7 + 0.3 * hit(C.doomedEnd, 8), 7)}
          {DM({ glow: 1, armL: 44, armR: 44 + 70 * hit(C.doomedEnd, 14) })}
        </ComicStage>
        <Caption lines={["ARE THEY", "*DOOMED?*"]} start={C.so + 2} y={0.76} size={132} highlight={GREEN} />
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hook },
    { from: C.first, push: "up", render: sentA },
    { from: C.robots, render: sentB },
    { from: C.now, render: sentC },
    { from: C.second, push: "left", render: witch },
    { from: C.thor, push: "left", render: thor },
    { from: C.how, render: how },
    { from: C.teams, push: "up", render: leaders },
    { from: C.avengers, render: avengers },
    { from: C.xmen, render: xmen },
    { from: C.four, render: four },
    { from: C.but, push: "left", render: fight },
    { from: C.even, push: "left", render: miracle },
    { from: C.so, push: "up", render: endShot },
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
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 55% at 28% 22%, rgba(255,250,235,0.26), rgba(255,250,235,0) 70%)", mixBlendMode: "soft-light", pointerEvents: "none" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 85% 75% at 50% 46%, rgba(10,6,40,0) 52%, rgba(10,6,40,0.5) 100%)", mixBlendMode: "multiply", pointerEvents: "none" }} />
      {audio ? <Audio src={staticFile("audio/army/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
