import React, { useMemo } from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Doom, DoomProps } from "../characters/Doom";
import { Avenger } from "../characters/Avenger";
import { Figure, Look } from "../characters/Figure";
import { HeroSilhouette } from "../characters/HeroSilhouette";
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
const CYCLOPS: Look = { kind: "civ", torso: "#2A5AC8", arm: "#2A5AC8", fore: "#E8C02A", hand: "#E8C02A", leg: "#2A5AC8", shin: "#E8C02A", foot: "#E8C02A", skin: "#E8B58C", hair: "#5A3A1E", hairStyle: "short", build: 0.95 };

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

  const DM = (p: Partial<DoomProps> = {}) => <Doom frame={f2} fps={fps} shadowColor={P.shadow} eyeGlow={0.5 + 0.4 * beat} wind={Math.sin(f2 * 0.07) * 0.5} {...p} position={[p.position?.[0] ?? 0, (p.position?.[1] ?? 0) + bob(0), p.position?.[2] ?? 0]} />;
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
  /** A Sentinel: a giant robot built from toon blocks, so it turns in real 3D as the camera moves. */
  const sentinel = (at: V3, s: number, eye: string, key: string | number, step = 0, armUp = 0) => {
    const body = "#7A4CC8", dark = "#4A2C8C", pink = "#C84CA0";
    const sw = Math.sin(step) * 0.25;
    const eyeM = getFlatMaterial(eye, 1);
    return (
      <group key={key} position={[at[0], at[1] + Math.abs(Math.sin(step)) * 0.12 * s, at[2]]} scale={s}>
        {[-1, 1].map((sx) => (
          <group key={sx} position={[sx * 0.55, 1.6, 0]} rotation={[sx * sw, 0, 0]}>
            <ToonMesh shape="box" args={[0.6, 1.7, 0.7]} color={dark} outlineWidth={0.05} position={[0, -0.75, 0]} />
            <ToonMesh shape="box" args={[0.75, 0.5, 1.0]} color={pink} outlineWidth={0.05} position={[0, -1.4, 0.12]} />
          </group>
        ))}
        <ToonMesh shape="box" args={[1.7, 0.6, 0.9]} color={dark} outlineWidth={0.05} position={[0, 1.9, 0]} />
        <ToonMesh shape="box" args={[2.2, 1.9, 1.1]} color={body} outlineWidth={0.06} position={[0, 3.1, 0]} />
        <ToonMesh shape="cylinder" args={[0.42, 0.42, 0.12, 14]} color={pink} outlineWidth={0.04} position={[0, 3.3, 0.58]} rotation={[Math.PI / 2, 0, 0]} />
        <mesh geometry={plane} material={eyeM} position={[0, 3.3, 0.66]} scale={[0.42, 0.42, 1]} />
        {[-1, 1].map((sx) => (
          <group key={`a${sx}`} position={[sx * 1.5, 3.85, 0]} rotation={[sx > 0 ? -armUp : -sx * sw * 0.8, 0, sx * 0.12]}>
            <ToonMesh shape="sphere" args={[0.5, 10, 8]} color={pink} outlineWidth={0.05} />
            <ToonMesh shape="box" args={[0.55, 1.9, 0.6]} color={body} outlineWidth={0.05} position={[0, -1.1, 0]} />
            <ToonMesh shape="box" args={[0.7, 0.6, 0.75]} color={dark} outlineWidth={0.05} position={[0, -2.2, 0]} />
          </group>
        ))}
        <ToonMesh shape="box" args={[0.95, 1.0, 0.9]} color={body} outlineWidth={0.05} position={[0, 4.6, 0]} />
        <ToonMesh shape="box" args={[1.1, 0.35, 1.0]} color={dark} outlineWidth={0.04} position={[0, 5.05, 0]} />
        {[-1, 1].map((sx) => <mesh key={`e${sx}`} geometry={plane} material={eyeM} position={[sx * 0.22, 4.68, 0.46]} scale={[0.26, 0.11, 1]} />)}
        <ToonMesh shape="box" args={[0.5, 0.12, 0.1]} color={dark} outlineWidth={0.02} position={[0, 4.3, 0.46]} />
      </group>
    );
  };
  /** An open battlefield under a heavy sky: ground, sun, embers. */
  const field = (pal: ComicPalette, ember: string, sun = "#FFE2C8") => (
    <>
      <SunRig from={[-6, 9, 6]} color={sun} intensity={1.15} sky={mixHex(pal.skyGlow, "#6C7CF0", 0.4)} bounce={mixHex(ember, pal.stone, 0.5)} fill={0.35} rim={ember} rimFrom={[6, 5, -8]} rimIntensity={1.0} target={[0, 0, -2]} />
      <ToonMesh shape="box" args={[80, 0.4, 80]} color={pal.stone} outlineWidth={0} position={[0, -0.2, -20]} />
      {Array.from({ length: 9 }, (_, i) => <ToonMesh key={i} shape="box" args={[80, 0.02, 0.07]} color={pal.stoneDark} outlineWidth={0} position={[0, 0.012, 4 - i * 3.2]} />)}
      {Array.from({ length: 9 }, (_, i) => <ToonMesh key={`v${i}`} shape="box" args={[0.07, 0.02, 60]} color={pal.stoneDark} outlineWidth={0} position={[-12.8 + i * 3.2, 0.012, -14]} />)}
      {[-9, -4.5, 5, 9.5].map((x, i) => <ToonMesh key={`r${x}`} geometry={prop("column")} color={pal.stoneDark} outlineWidth={0.05} boil={boil} position={[x * 1.3, 0, -9 - (i % 2) * 3]} scale={[1.2, 0.5 + (i % 3) * 0.25, 1.2]} rotation={[0, 0, (i % 2 ? 0.12 : -0.1)]} />)}
      {shafts(mixHex(ember, "#FFFFFF", 0.5), [-3, 7, -6])}
      <Embers frame={F} fps={fps} count={36} color={ember} area={[12, 7, 12]} center={[0, -3]} size={0.07} seed="fe" />
    </>
  );
  const HS = (color: string, at: V3, variant: "cape" | "wings" | "horns" | "plain", name: string, s = 0.9, lean = 0) => <HeroSilhouette key={name} frame={f2} fps={fps} position={at} scale={s} color={color} variant={variant} lean={lean} shadowColor={P.shadow} name={name} />;

  // ============================================================ HOOK: Doom ... is not alone
  const hook = () => {
    const p = u(0, C.first);
    const k = F >= C.alone - 8 ? spr(F, fps, C.alone - 8, { damping: 16, stiffness: 60, mass: 1 }) : 0;
    const cam: CameraShot = { position: [lerp(-0.3, 0.4, p), lerp(1.9, 1.3, k), lerp(4.4, 8.6, k)], lookAt: [0, lerp(2.0, 3.0, k), lerp(0, -2, k)], fov: 52, roll: lerp(-2.5, 1, p) };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[18, 80]} camera={cam} flash={0.5 * hit(0, 4) + 0.6 * hit(C.alone, 5) + 0.7 * hit(C.doomed, 5)} flashColor={GREEN} impact={impactAt(C.doomed)} punch={punchIn(F, fps, C.doomed, 0.06, 9)} shake={addShake(shake(F, 0, { amp: 9, dur: 8, seed: "h0" }), shake(F, C.alone, { amp: 10, dur: 14, seed: "h1" }), shake(F, C.doomed, { amp: 13, dur: 10, seed: "h2" }))}>
          {field(warPalette, GREEN)}
          {[-5.2, 0, 5.2].map((x, i) => sentinel([x, lerp(-9, 0, clamp01(k * 1.15 - i * 0.08)), -7 - (i === 1 ? 2.5 : 0)], 1.25, GREEN, i, f2 * 0.12 + i))}
          {WHO.map((who, i) => (k > 0.05 ? WT(who, [[-1.9, 1.9, 0][i] * 1.0, lerp(-3.2, 0, clamp01(k * 1.3 - 0.15)), [-0.6, -0.6, -1.6][i]], { glow: 0.5 + 0.4 * beat, glowColor: GREEN }) : null))}
          {glowLight([0, 2.4, 1.2], GREEN, 0.6 + 0.4 * hit(C.doomed, 8), 7)}
          {DM({ eyeGlow: 0.6 + 0.4 * beat, armL: 20 + 50 * k, armR: 20 + 50 * k, magic: hit(C.doomed, 12) })}
        </ComicStage>
        <Caption lines={["DOOM IS NOT", "*COMING ALONE*"]} start={2} end={C.and_ + 6} y={CAP_Y} size={118} highlight={GREEN} />
        {F >= C.and_ + 6 ? <WordCaptions words={W("hook", 7)} end={C.first} emphasis={["avengers", "doomed"]} y={CAP_Y} highlight={GREEN} /> : null}
      </>
    );
  };

  // ============================================================ 1: an army of Sentinels
  const sent = () => {
    const p = u(C.first, C.second);
    const turn = u(C.now, C.him + 6);
    const eye = F >= C.him ? GREEN : "#FF4A3C";
    const cam: CameraShot = { position: [lerp(-3.2, 2.2, p), lerp(0.9, 1.6, p), lerp(7.5, 6.2, p)], lookAt: [0, lerp(3.4, 2.6, turn), -4], fov: 54, roll: lerp(-3, 2, p) };
    return (
      <>
        <ComicStage {...stageOf(sentPalette)} fog={[16, 70]} camera={cam} flash={0.6 * hit(C.sentinels, 5) + 0.5 * hit(C.hunt, 4) + 0.8 * hit(C.him, 5)} flashColor={F >= C.him ? GREEN : "#FF4A3C"} impact={impactAt(C.him)} shake={addShake(shake(F, C.sentinels, { amp: 12, dur: 12, seed: "s1" }), shake(F, C.him, { amp: 12, dur: 10, seed: "s2" }), [0, Math.abs(Math.sin(f2 * 0.24)) > 0.96 ? 5 : 0])} punch={punchIn(F, fps, C.him, 0.05, 8)}>
          {field(sentPalette, eye, "#FFD8E8")}
          {Array.from({ length: 7 }, (_, i) => sentinel([[-4.2, 4.2, 0, -8.5, 8.5, -4.4, 4.4][i], 0, [-5, -5, -9.5, -11, -11, -16, -16][i] + p * 2.2], 1.2, eye, i, f2 * 0.12 + i * 1.3, i === 2 ? 1.4 * hit(C.hunt, 18) : 0))}
          {F >= C.robots && F < C.now + 6 ? HS("#2A5AC8", [0.75, 0, 0.6], "plain", "cyc", 0.8, -6 - 10 * hit(C.hunt, 10)) : null}
          {F >= C.robots && F < C.now + 6 ? HS("#E8C02A", [-0.75, 0, 0.9], "cape", "storm", 0.78, 6) : null}
          {F >= C.now ? DM({ position: [0, lerp(-4, 0, spr(F, fps, C.now, { damping: 15, stiffness: 90, mass: 0.8 })), 1.2], eyeGlow: 1, armR: 30 + 90 * turn, armL: 20, magic: turn }) : null}
          {glowLight([0, 2.5, 2.4], GREEN, turn, 7)}
        </ComicStage>
        {tag("NO. 1 · SENTINELS", w * 0.5, h * 0.14, C.sentinels - 2, 62, RED_ACCENT, C.second)}
        {tag("X-MEN HUNTERS", w * 0.5, h * 0.21, C.hunt, 50, "#FF4A3C", C.now)}
        <WordCaptions words={W("sent")} end={C.second} emphasis={["army", "sentinels", "hunt", "x-men", "him"]} y={CAP_Y} highlight={F >= C.now ? GREEN : "#FF6A5A"} />
      </>
    );
  };

  // ============================================================ 2: the three witches, one is the Scarlet Witch
  const witch = () => {
    const p = u(C.second, C.thor);
    const z = u(C.one, C.scarlet);
    const off = 1 - (1 - clamp01((F - (C.scarlet - 4)) / 9)) ** 2;
    const cam: CameraShot = { position: [lerp(0.6, -1.3, z), lerp(1.7, 2.1, z), lerp(6.9, 4.9, z) - 0.3 * p], lookAt: [lerp(0, -1.05, z), lerp(1.6, 1.75, z), 0.6 * z], fov: 50, roll: lerp(2, -2, p) };
    return (
      <>
        <ComicStage {...stageOf(P)} camera={cam} flash={0.4 * hit(C.second, 4) + 0.5 * hit(C.witches, 4) + 0.9 * hit(C.scarlet - 2, 5)} flashColor={F >= C.scarlet - 3 ? "#FF3350" : GREEN} impact={impactAt(C.scarlet - 2)} shake={shake(F, C.scarlet - 2, { amp: 13, dur: 10, seed: "sw" })} punch={punchIn(F, fps, C.scarlet - 2, 0.06, 8)}>
          {castle(P, F >= C.scarlet - 2 ? "#FF3350" : GREEN)}
          {DM({ position: [0, 0, -1.9], scale: 1.15, eyeGlow: 0.7, armL: 30, armR: 30 })}
          {WHO.map((who, i) => WT(who, [[-1.05, 1.05, 0][i], 0, [0.7, 0.7, -0.3][i]], who === "wanda" ? { reveal: off, glow: 0.5 + 0.5 * off, glowColor: off > 0.5 ? "#FF3350" : GREEN, armL: 8 + 40 * off, armR: 8 + 40 * off, mood: "angry" } : { glow: 0.5 + 0.3 * beat, glowColor: GREEN }))}
          {glowLight([-1.05, 2.0, 1.8], "#FF3350", off, 6)}
          <Burst frame={f2} fps={fps} start={C.scarlet - 3} at={[-1.05, 2.0, -0.2]} size={0.75} color="#FF3350" />
        </ComicStage>
        {tag("NO. 2 · THE WITCHES", w * 0.5, h * 0.14, C.three, 60, RED_ACCENT, C.scarlet - 4)}
        {tag("SCARLET WITCH", w * 0.5, h * 0.14, C.scarlet - 2, 68, "#FF3350", C.thor)}
        <WordCaptions words={W("witch")} end={C.thor} emphasis={["three", "witches", "scarlet", "witch"]} y={CAP_Y} highlight={F >= C.one ? "#FF5A6E" : GREEN} />
      </>
    );
  };

  // ============================================================ Thor attacks Doom ... it does not go to plan
  const thor = () => {
    const p = u(C.thor, C.how);
    const leap = u(C.attacks - 4, C.doomT);
    const back = F >= C.andT + 4 ? spr(F, fps, C.andT + 4, { damping: 14, stiffness: 70, mass: 0.9 }) : 0;
    const fall = F >= C.plan - 8 ? spr(F, fps, C.plan - 8, { damping: 13, stiffness: 90, mass: 0.8 }) : 0;
    const tx = lerp(lerp(-1.9, -0.8, leap), -1.1, back);
    const ty = Math.sin(leap * Math.PI) * 0.9 * (1 - back) + Math.sin(back * Math.PI) * 1.2 * (1 - fall);
    const cam: CameraShot = { position: [lerp(-1.4, 0.8, p), lerp(1.2, 1.8, p), lerp(8.8, 8.0, p)], lookAt: [lerp(-0.5, -0.3, p), 1.7, 0], fov: 50, roll: lerp(-3, 2, p) };
    return (
      <>
        <ComicStage {...stageOf(stormPalette)} fog={[18, 80]} camera={cam} flash={0.6 * hit(C.thor + 3, 5) + 0.9 * hit(C.doomT, 5) + 0.7 * hit(C.plan, 5)} flashColor={F >= C.andT ? GREEN : YELLOW} impact={impactAt(C.doomT)} shake={addShake(shake(F, C.doomT, { amp: 16, dur: 12, seed: "t1" }), shake(F, C.plan, { amp: 12, dur: 10, seed: "t2" }))} punch={punchIn(F, fps, C.doomT, 0.07, 9)}>
          {field(stormPalette, F >= C.andT ? GREEN : YELLOW, "#E8ECFF")}
          {sentinel([5.5, 0, -9], 1.2, GREEN, "bg1", f2 * 0.1)}
          {sentinel([-6, 0, -12], 1.2, GREEN, "bg2", f2 * 0.1 + 2)}
          {glowLight([tx, 2.2, 1.2], YELLOW, (1 - back) * (0.6 + 0.4 * beat), 6)}
          {glowLight([0.9, 2.2, 1.2], GREEN, 0.4 + 0.6 * back, 7)}
          {DM({ position: [1.0, 0, 0], eyeGlow: 1, armR: 20 + 80 * u(C.attacks, C.doomT), armL: 20, magic: 0.4 + 0.6 * hit(C.doomT, 16), lean: -4 * hit(C.doomT, 8) })}
          <group position={[tx, ty, 0.1]} rotation={[0, 0, lerp(0, 1.0, fall) - 0.25 * Math.sin(leap * Math.PI) * (1 - back)]}>
            <Avenger frame={f2} fps={fps} who="thor" armR={lerp(40, 150, leap) * (1 - fall)} foreR={30} armL={20 + 30 * back} shadowColor={P.shadow} name="thor" />
          </group>
          {F >= C.thor + 3 && F < C.andT + 6 ? <group position={[0, 0, 0.3]}><Lightning from={[tx + 0.5, ty + 2.6]} to={F >= C.doomT - 2 ? [0.7, 2.0] : [tx + 1.2, ty + 4.5]} seed={`th${f2}`} color={YELLOW} width={0.13} branches={2} /></group> : null}
          <Burst frame={f2} fps={fps} start={C.doomT - 1} at={[0.5, 2.0, 0.3]} size={0.6} color={GREEN} />
          <Burst frame={f2} fps={fps} start={C.plan - 2} at={[-2.0, 0.5, 0.3]} size={0.5} color={YELLOW} squashY={0.5} />
        </ComicStage>
        {tag("THOR", w * 0.3, h * 0.15, C.thor + 4, 70, YELLOW, C.andT)}
        <WordCaptions words={W("thor")} end={C.how} emphasis={["thor", "attacks", "doom", "not", "plan"]} y={CAP_Y} highlight={F >= C.andT ? GREEN : YELLOW} />
      </>
    );
  };

  // ============================================================ so how do the Avengers stop him?
  const how = () => {
    const p = u(C.how, C.teams);
    const cam: CameraShot = { position: [lerp(-0.5, 0.4, p), lerp(1.4, 1.7, p), lerp(8.6, 7.8, p)], lookAt: [0, lerp(2.6, 3.0, p), -2], fov: 52, roll: lerp(1.5, -1.5, p) };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[18, 80]} camera={cam} flash={0.4 * hit(C.how, 4) + 0.5 * hit(C.stop, 4)} flashColor={GREEN} punch={punchIn(F, fps, C.stop, 0.05, 8)}>
          {field(warPalette, GREEN)}
          {[-5.2, 5.2].map((x, i) => sentinel([x, 0, -8], 1.25, GREEN, i, f2 * 0.12 + i))}
          {DM({ position: [0, 0.3, -3.2], scale: 2.2, eyeGlow: 1, armL: 50, armR: 50, magic: 0.8, shadow: false })}
          {glowLight([0, 4, -1.6], GREEN, 0.9, 10)}
          {[["#1E2A6A", -1.8, "plain"], ["#3A2A6A", -0.6, "cape"], ["#1E3A5A", 0.6, "wings"], ["#2A2A5A", 1.8, "horns"]].map(([c, x, v], i) => HS(c as string, [x as number, 0, 2.6 + (i % 2) * 0.4], v as "plain", `bk${i}`, 0.8))}
        </ComicStage>
        {[0, 1].map((i) => <ActionWord key={i} text="?" x={w * [0.2, 0.8][i]} y={h * 0.2} start={C.stop - 4 + i * 4} size={170} rotate={[-10, 10][i]} color="#FFFFFF" shadow={RED_ACCENT} />)}
        <WordCaptions words={W("how")} end={C.teams} emphasis={["avengers", "stop"]} y={CAP_Y} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ three teams have to fight as one
  const TEAMS: { at: number; x: number; name: string; col: string[]; tag: string }[] = [
    { at: C.avengers, x: -1.75, name: "AVENGERS", col: ["#C8202A", "#2A4AB8", "#E8C02A"], tag: "#FF5A4A" },
    { at: C.xmen, x: 0, name: "X-MEN", col: ["#E8C02A", "#2A5AC8", "#E8C02A"], tag: "#FFD84A" },
    { at: C.four, x: 1.75, name: "FANTASTIC FOUR", col: ["#3A8AD8", "#F4F4FF", "#3A8AD8"], tag: "#7AC8FF" },
  ];
  const teams = () => {
    const p = u(C.teams, C.but);
    const cam: CameraShot = { position: [lerp(-0.8, 0.6, p), lerp(3.4, 2.0, p), lerp(11.6, 10.4, p)], lookAt: [0, 1.5, 0], fov: 50, roll: lerp(-2, 1.5, p) };
    return (
      <>
        <ComicStage {...stageOf(heroPalette)} fog={[20, 90]} camera={cam} flash={0.4 * hit(C.teams, 4) + TEAMS.reduce((a, t) => a + 0.5 * hit(t.at + 3, 4), 0)} flashColor="#FFFFFF" shake={TEAMS.reduce<[number, number]>((a, t, i) => addShake(a, shake(F, t.at + 3, { amp: 8, dur: 7, seed: `tm${i}` })), [0, 0])}>
          {field(heroPalette, GOLD, "#FFF2DC")}
          {TEAMS.map((t, ti) => {
            const a = F >= t.at ? spr(F, fps, t.at, { damping: 12, stiffness: 150, mass: 0.6 }) : F < C.asOne ? -1 : 0;
            return [0, 1, 2].map((j) => {
              const pre = a < 0; // before the roll-call: everyone waits as dark shapes
              const y = pre ? 0 : lerp(-0.6, 0, a) + (a > 0 ? 0 : 0);
              return HS(pre || a === 0 ? "#3A3460" : t.col[j], [t.x + (j - 1) * 0.5, y, (j === 1 ? 0.5 : 0) - Math.abs(t.x) * 0.25], (["plain", "cape", "wings"] as const)[(j + ti) % 3], `tm${ti}${j}`, 0.78 * (pre || a === 0 ? 1 : 0.9 + 0.1 * a));
            });
          })}
        </ComicStage>
        {TEAMS.map((t, i) => tag(t.name, w * [0.2, 0.5, 0.8][i], h * [0.33, 0.25, 0.33][i], t.at + 2, i === 2 ? 46 : 62, t.tag, C.but))}
        <WordCaptions words={W("teams")} end={C.but} emphasis={["three", "one", "avengers", "x-men", "fantastic", "four"]} y={CAP_Y} highlight={GOLD} />
      </>
    );
  };

  // ============================================================ but in the trailer ... they're fighting each other
  const fight = () => {
    const p = u(C.but, C.even);
    const clash = F >= C.fighting - 5 ? spr(F, fps, C.fighting - 5, { damping: 11, stiffness: 160, mass: 0.6 }) : 0;
    const cam: CameraShot = { position: [lerp(0.8, -0.6, p), lerp(1.7, 1.4, p), lerp(8.4, 7.2, p)], lookAt: [0, 1.6, 0], fov: 50, roll: lerp(3, -3, p) };
    return (
      <>
        <ComicStage {...stageOf(heroPalette)} fog={[20, 90]} camera={cam} flash={0.9 * hit(C.fighting, 5) + 0.5 * hit(C.other, 4)} flashColor="#FF4A3C" impact={impactAt(C.fighting)} shake={addShake(shake(F, C.fighting, { amp: 16, dur: 12, seed: "f1" }), shake(F, C.other, { amp: 9, dur: 8, seed: "f2" }))} punch={punchIn(F, fps, C.fighting, 0.07, 9)}>
          {field(heroPalette, "#FF4A3C", "#FFF2DC")}
          <group position={[lerp(-2.6, -1.25, clash), 0, 0]}>
            <Avenger frame={f2} fps={fps} who="cap" armR={30 + 80 * clash} foreR={60} armL={20} lean={8 * clash} shadowColor={P.shadow} name="cap" />
          </group>
          <group position={[lerp(2.6, 1.25, clash), 0, 0]} scale={[-1, 1, 1]}>
            <Figure pose={{ view: 0, lean: 6 * clash, armR: [30 + 60 * clash, 20 + 70 * clash], armL: [-12, -8], legR: [10, 4], legL: [-10, -4] }} look={CYCLOPS} boil={boil} shadowColor={P.shadow} name="cyclops" face={false} top={(c) => [c.detail(c.H([[-0.16, 0.29], [0.16, 0.29], [0.16, 0.225], [-0.16, 0.225]]), "#E8C02A", "visor", 0.016), c.detail(c.H([[-0.13, 0.275], [0.13, 0.275], [0.13, 0.24], [-0.13, 0.24]]), "#FF2A2A", "lens"), c.stroke(c.H([[-0.045, 0.09], [0.045, 0.085]]), 0.014, "mouth")]} />
          </group>
          {F >= C.fighting - 2 ? <Bolt3D seed={`op${f2}`} from={[1.15, 2.33, 0.15]} to={[-0.75, 1.95, 0.15]} color="#FF2A2A" radius={0.11} segments={5} jag={0.03} /> : null}
          {glowLight([0, 2, 1.2], "#FF4A3C", hit(C.fighting, 14), 7)}
          <Burst frame={f2} fps={fps} start={C.fighting - 1} at={[-0.7, 1.95, 0.3]} size={0.5} color="#FF4A3C" />
        </ComicStage>
        {tag("IN THE TRAILER", w * 0.5, h * 0.14, C.but + 8, 56, RED_ACCENT, C.even)}
        <ActionWord text="VS" x={w * 0.5} y={h * 0.27} start={C.fighting} size={200} rotate={-6} color="#FFD84A" shadow={RED_ACCENT} />
        <WordCaptions words={W("fight")} end={C.even} emphasis={["trailer", "fighting", "each", "other"]} y={CAP_Y} highlight="#FF6A5A" />
      </>
    );
  };

  // ============================================================ even Thor says it: we're going to need a miracle
  const miracle = () => {
    const p = u(C.even, C.so);
    const cam: CameraShot = { position: [lerp(0.6, -0.3, p), lerp(1.75, 1.9, p), lerp(4.6, 3.6, p)], lookAt: [0, lerp(1.8, 1.95, p), 0], fov: 46, roll: lerp(2, -1.5, p) };
    return (
      <>
        <ComicStage {...stageOf(stormPalette)} fog={[18, 80]} camera={cam} flash={0.4 * hit(C.even, 4) + 0.6 * hit(C.were, 5) + 0.6 * hit(C.miracle, 5)} flashColor={YELLOW} punch={punchIn(F, fps, C.miracle, 0.05, 8)} shake={shake(F, C.miracle, { amp: 8, dur: 8, seed: "mr" })}>
          {field(stormPalette, YELLOW, "#E8ECFF")}
          {sentinel([4.5, 0, -9], 1.2, GREEN, "m1", f2 * 0.1)}
          {sentinel([-5, 0, -11], 1.2, GREEN, "m2", f2 * 0.1 + 2)}
          {glowLight([0, 2.2, 1.4], YELLOW, 0.4 + 0.4 * beat, 6)}
          <Avenger frame={f2} fps={fps} who="thor" armR={14} armL={14} head={-4} lean={-2} puzzled={0.5} shadowColor={P.shadow} name="thor2" />
          {F % 9 < 4 ? <group position={[0, 0, -0.4]}><Lightning from={[-1.6 + (f2 % 5) * 0.7, 5.5]} to={[-0.9 + (f2 % 4) * 0.6, 2.9]} seed={`mz${f2}`} color={YELLOW} width={0.09} branches={1} /></group> : null}
        </ComicStage>
        {tag("THOR", w * 0.5, h * 0.14, C.even + 6, 66, YELLOW, C.were - 2)}
        <Caption lines={["“WE'RE GOING TO", "NEED *A MIRACLE*”"]} start={C.were} y={CAP_Y} size={104} highlight={YELLOW} />
        {F < C.were ? <WordCaptions words={W("miracle", 0, 4)} end={C.were} emphasis={["thor"]} y={CAP_Y} highlight={YELLOW} /> : null}
      </>
    );
  };

  // ============================================================ so ... are they doomed?
  const endShot = () => {
    const p = u(C.so, C.end);
    const cam: CameraShot = { position: [lerp(0.4, -0.3, p), lerp(1.3, 1.5, p), lerp(9.2, 8.2, p)], lookAt: [0, lerp(2.7, 3.0, p), -2], fov: 52, roll: lerp(1.5, -1, p) };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[18, 80]} camera={cam} flash={0.4 * hit(C.so, 4) + 0.7 * hit(C.doomedEnd, 5)} flashColor={GREEN} impact={impactAt(C.doomedEnd)} punch={punchIn(F, fps, C.doomedEnd, 0.06, 9)} shake={shake(F, C.doomedEnd, { amp: 12, dur: 10, seed: "en" })}>
          {field(warPalette, GREEN)}
          {[-5.2, 0, 5.2].map((x, i) => sentinel([x, 0, -7 - (i === 1 ? 2.5 : 0)], 1.25, GREEN, i, f2 * 0.12 + i))}
          {WHO.map((who, i) => WT(who, [[-1.9, 1.9, 0][i], 0, [-0.6, -0.6, -1.6][i]], { glow: 0.5 + 0.4 * beat, glowColor: GREEN }))}
          {glowLight([0, 2.4, 1.2], GREEN, 0.7 + 0.3 * hit(C.doomedEnd, 8), 7)}
          {DM({ eyeGlow: 1, armL: 60, armR: 60, magic: 0.6 + 0.4 * hit(C.doomedEnd, 10) })}
          {[["#1E2A6A", -1.75, "plain"], ["#3A2A6A", -1.05, "cape"], ["#1E3A5A", 1.05, "wings"], ["#2A2A5A", 1.75, "horns"]].map(([c, x, v], i) => HS(c as string, [x as number, 0, 3.4 + (i % 2) * 0.4], v as "plain", `eb${i}`, 0.6))}
        </ComicStage>
        <Caption lines={["ARE THEY", "*DOOMED?*"]} start={C.so + 2} y={0.76} size={132} highlight={GREEN} />
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hook },
    { from: C.first, push: "up", render: sent },
    { from: C.second, push: "left", render: witch },
    { from: C.thor, push: "left", render: thor },
    { from: C.how, render: how },
    { from: C.teams, push: "up", render: teams },
    { from: C.but, render: fight },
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
