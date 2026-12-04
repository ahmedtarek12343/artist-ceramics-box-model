import React, { useMemo } from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Doom, DoomProps } from "../characters/Doom";
import { drawFace, life } from "../characters/face";
import { Figure, FigureCtx, Look } from "../characters/Figure";
import { Tony, TonyProps } from "../characters/Tony";
import { CameraShot, ComicStage } from "../comic3d/ComicStage";
import { CastleSet } from "../comic3d/env/CastleSet";
import { SunRig } from "../comic3d/env/CentralCity";
import { Embers } from "../comic3d/env/Embers";
import { V3 } from "../comic3d/InkTube";
import { getFlatMaterial } from "../comic3d/materials";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { ComicPalette, INK, mixHex, RED_ACCENT } from "../comic3d/palette";
import { prop } from "../comic3d/props";
import { ToonMesh } from "../comic3d/ToonMesh";
import { addShake, boilStep, clamp01, lerp, onTwos, punchIn, shake, smooth01, spr } from "../comic3d/timing";
import voice from "../data/tony.audio.json";
import timeline from "../data/tony.timeline.json";
import { witchPalette } from "./DoomWitches";
import { Burst } from "./fx";

// "Is Doctor Doom really Tony Stark?" - every cut, gesture and sound comes from the voiceover cues.
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const W = (id: string, a = 0, b?: number) => L[id].words.slice(a, b);
const C = timeline.cues;
export const TONY_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const GREEN = "#7DFF5A";
const ARC = "#9AF0FF";
const GOLD = "#FFC83C";
const P = witchPalette;
/** Stark's side of the story: warm reds and gold. */
const starkPalette: ComicPalette = { ...P, sky: "#5A1030", skyGlow: "#FF8A3C", cloud: "#8A2038", far: "#6A1834", stone: "#E8B49C", stoneDark: "#B8705E", roof: "#C8202A", window: "#FFE08A", shadow: "#5A2044", dot: "#3A0A1C", flash: "#FFE6B0" };
/** A page from the comics: yellowed paper. */
const pagePalette: ComicPalette = { ...P, sky: "#D8A83C", skyGlow: "#FFF0B0", cloud: "#E8C460", far: "#C89A3A", stone: "#F2E2B4", stoneDark: "#CDAE6C", roof: "#2FA24A", shadow: "#8A6A30", dot: "#5A3A10", flash: "#FFFFFF" };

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

const BOSS: Look = { kind: "civ", torso: "#2C3A5C", arm: "#2C3A5C", fore: "#2C3A5C", hand: "#E6B690", leg: "#3A3A48", shin: "#3A3A48", foot: "#1E1A24", skin: "#E6B690", hair: "#6A5A4A", hairStyle: "short", build: 0.88 };

export const DoomTony: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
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
  const TS = (p: Partial<TonyProps> = {}) => <Tony frame={f2} fps={fps} boil={boil} shadowColor={P.shadow} scale={0.88} {...p} position={[p.position?.[0] ?? 0, (p.position?.[1] ?? 0) + bob(1), p.position?.[2] ?? 0]} armL={(p.armL ?? 8) + sway(1)} armR={(p.armR ?? 8) - sway(1)} />;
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
  /** Marvel's boss: a man in a cap and glasses at a microphone (a generic cartoon, not a likeness). */
  const boss = (mood: "neutral" | "smirk" = "neutral", armR = 8) => {
    const Lf = life("boss", f2, fps);
    const top = (c: FigureCtx) => [
      ...drawFace(c, { skin: BOSS.skin, iris: "#4A6A8A", lips: "#B87862", brow: "#5A4A3A", blink: Lf.blink, gaze: Lf.gaze, browLift: Lf.browLift, mood, open: 0.25 * amp }),
      ...[-1, 1].map((s) => c.stroke(c.H([[s * 0.03, 0.255], [s * 0.04, 0.3], [s * 0.125, 0.3], [s * 0.135, 0.25], [s * 0.12, 0.21], [s * 0.045, 0.21], [s * 0.03, 0.255]]), 0.012, `gl${s}`)),
      c.stroke(c.H([[-0.03, 0.262], [0.03, 0.262]]), 0.01, "glb"),
      c.shape(c.H([[-0.19, 0.36], [-0.17, 0.47], [-0.09, 0.545], [0, 0.565], [0.09, 0.545], [0.17, 0.47], [0.19, 0.36], [0, 0.39]]), "#1E2238", "cap", { smoothing: 2 }),
      c.shape(c.H([[-0.2, 0.37], [0, 0.4], [0.2, 0.37], [0.24, 0.33], [0, 0.345], [-0.24, 0.33]]), "#14182A", "brim", { smoothing: 1 }),
    ];
    const over = (c: FigureCtx) => [c.detail([c.S.sp(-0.07, 1.02), c.S.sp(0.07, 1.02), c.S.sp(0, 0.6)], "#F4F0E8", "shirt", 0.012)];
    return <Figure pose={{ view: 0, head: Lf.tilt * 0.7, armR: [8 + armR * 0.92, 4 + armR * 1.12], armL: [-10, -6], legR: [5, 2], legL: [-5, -2] }} look={BOSS} position={[0, bob(2), 0]} boil={boil} shadowColor={P.shadow} name="boss" face={false} over={over} top={top} />;
  };
  const mic = (
    <group position={[0.42, 0, 0.55]}>
      <ToonMesh shape="cylinder" args={[0.025, 0.025, 1.75, 8]} color="#3A3A4A" outlineWidth={0.02} position={[0, 0.875, 0]} />
      <ToonMesh shape="cylinder" args={[0.2, 0.24, 0.05, 12]} color="#3A3A4A" outlineWidth={0.02} position={[0, 0.03, 0]} />
      <ToonMesh shape="sphere" args={[0.085, 10, 8]} color="#8D94AE" outlineWidth={0.022} position={[-0.05, 1.8, 0]} />
    </group>
  );

  // ============================================================ HOOK: Doom ... and Tony rises beside him
  const hook = () => {
    const p = u(0, C.marvel);
    const rise = spr(F, fps, C.tony - 5, { damping: 14, stiffness: 90, mass: 0.8 });
    const two = u(C.doom + 4, C.tony + 4);
    const cam: CameraShot = { position: [lerp(-0.9, 0.15, two), lerp(2.0, 1.75, two), lerp(4.6, 6.7, two) - 0.4 * p], lookAt: [lerp(-0.95, 0, two), lerp(2.0, 1.6, two), 0], fov: 50, roll: lerp(-3, 0, two) };
    return (
      <>
        <ComicStage {...stageOf(P)} camera={cam} flash={0.5 * hit(0, 4) + 0.5 * hit(C.tony, 4)} flashColor={F >= C.tony ? ARC : GREEN} punch={punchIn(F, fps, C.tony, 0.05, 8)} shake={addShake(shake(F, 0, { amp: 9, dur: 8, seed: "h0" }), shake(F, C.tony, { amp: 8, dur: 8, seed: "h1" }))}>
          {castle()}
          {glowLight([0.95, 1.6, 1.2], ARC, 0.5 * rise, 5)}
          {DM({ position: [-0.95, 0, 0], eyeGlow: 0.6 + 0.4 * beat, armR: 8 + 20 * hit(C.doom, 10) })}
          {F >= C.tony - 5 ? TS({ position: [0.95, lerp(-3.2, 0, rise), 0], glow: 0.6 + 0.4 * hit(C.tony, 8), mood: "smirk" }) : null}
          <Burst frame={f2} fps={fps} start={C.tony - 1} at={[0.95, 1.6, 0.2]} size={1.0} color={ARC} />
        </ComicStage>
        <ActionWord text="?" x={w * 0.5} y={h * 0.2} start={C.tony + 2} size={230} rotate={-6} color="#FFFFFF" shadow={RED_ACCENT} />
        <Caption lines={["IS DOOM", "*TONY STARK?*"]} start={2} y={CAP_Y} size={122} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ Marvel just answered ... and it makes it worse
  const worse = () => {
    const p = u(C.marvel, C.same);
    const k = u(C.worse - 6, C.worse + 8);
    const cam: CameraShot = { position: [lerp(0.5, -0.75, k), lerp(1.8, 2.15, k), lerp(6.6, 3.9, k) - 0.3 * p], lookAt: [lerp(0, -0.95, k), lerp(1.65, 2.1, k), 0], fov: 50, roll: lerp(1.5, -3, k) };
    return (
      <>
        <ComicStage {...stageOf(P)} camera={cam} flash={0.4 * hit(C.answered, 4) + 0.7 * hit(C.worse, 5)} flashColor={GREEN} impact={impactAt(C.worse)} shake={shake(F, C.worse, { amp: 12, dur: 10, seed: "ws" })} punch={punchIn(F, fps, C.worse, 0.06, 8)}>
          {castle()}
          {glowLight([-0.95, 2.2, 1.0], GREEN, k, 5)}
          {DM({ position: [-0.95, 0, 0], eyeGlow: lerp(0.5, 1, k), magic: 0.8 * k, armR: 8 + 60 * k })}
          {TS({ position: [0.95, 0, 0], glow: 0.5, mood: F >= C.worse ? "wide" : "neutral" })}
        </ComicStage>
        {tag("MARVEL ANSWERED", w * 0.5, h * 0.17, C.answered, 60, RED_ACCENT, C.same)}
        <WordCaptions words={W("worse")} end={C.same} emphasis={["answered", "worse"]} y={CAP_Y} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ same face: the mask drops onto Tony
  const face = () => {
    const p = u(C.same, C.comics);
    const m = F >= C.both - 4 ? spr(F, fps, C.both - 4, { damping: 13, stiffness: 150, mass: 0.7 }) : 0;
    const cam: CameraShot = { position: [lerp(0.5, -0.25, p), 1.95, lerp(4.1, 3.2, p)], lookAt: [0, 1.95, 0], fov: 44, roll: lerp(2, -1.5, p) };
    return (
      <>
        <ComicStage {...stageOf(starkPalette)} camera={cam} flash={0.4 * hit(C.same, 4) + 0.8 * hit(C.both, 5)} flashColor={F >= C.both ? GREEN : GOLD} impact={impactAt(C.both)} shake={shake(F, C.both, { amp: 12, dur: 9, seed: "bt" })} punch={punchIn(F, fps, C.both, 0.06, 8)}>
          {castle(starkPalette, F >= C.both ? GREEN : GOLD, "#FFE8D0")}
          {glowLight([0, 2.2, 1.3], F >= C.both ? GREEN : ARC, 0.6, 5)}
          {TS({ glow: 0.6, mood: F >= C.robert ? "smirk" : "neutral", doomMask: m, armR: 8 + 30 * u(C.robert, C.robert + 8) })}
        </ComicStage>
        {tag("ROBERT DOWNEY JR.", w * 0.5, h * 0.16, C.robert, 62, GOLD, C.comics)}
        <WordCaptions words={W("face")} end={C.comics} emphasis={["same", "face", "both"]} y={CAP_Y} highlight={GOLD} />
      </>
    );
  };

  // ============================================================ in the comics, Doom once became Iron Man
  const comics = () => {
    const p = u(C.comics, C.asked);
    const on = F >= C.iron - 1;
    const cam: CameraShot = { position: [lerp(-1.2, 0.6, p), lerp(1.3, 1.7, p), lerp(6.4, 5.4, p)], lookAt: [0, 1.6, 0], fov: 50, roll: lerp(-2, 1.5, p) };
    return (
      <>
        <ComicStage {...stageOf(pagePalette)} halftone={{ dotSize: 9, angle: 45, strength: 0.42 }} camera={cam} flash={0.9 * hit(C.iron - 1, 5)} flashColor="#FFFFFF" impact={impactAt(C.iron - 1)} shake={shake(F, C.iron - 1, { amp: 13, dur: 10, seed: "ir" })} punch={punchIn(F, fps, C.iron - 1, 0.06, 8)}>
          {castle(pagePalette, GOLD, "#FFF6DC")}
          {on ? TS({ armor: true, helmet: 1, cape: "#1E7A3A", glow: 0.7 + 0.3 * hit(C.iron, 8), armL: 30, armR: 30 + 50 * spr(F, fps, C.iron, { damping: 12, stiffness: 120, mass: 0.7 }), name: "infamous" }) : DM({ armR: 8 + 70 * u(C.once, C.iron), magic: u(C.once, C.iron), eyeGlow: 1 })}
          <Burst frame={f2} fps={fps} start={C.iron - 2} at={[0, 1.5, -0.4]} size={0.8} color={GOLD} life={9} />
        </ComicStage>
        {tag("IN THE COMICS", w * 0.5, h * 0.15, C.comics + 6, 58, RED_ACCENT, C.iron - 2)}
        {tag("INFAMOUS IRON MAN · 2016", w * 0.5, h * 0.15, C.iron + 3, 52, RED_ACCENT, C.asked)}
        <WordCaptions words={W("comics")} end={C.asked} emphasis={["doom", "iron", "man"]} y={CAP_Y} highlight={GOLD} />
      </>
    );
  };

  // ============================================================ Marvel's boss was asked directly
  const asked = () => {
    const p = u(C.asked, C.answer);
    const cam: CameraShot = { position: [lerp(-0.8, 0.3, p), lerp(1.9, 2.05, p), lerp(6.0, 4.3, p)], lookAt: [0, lerp(1.7, 2.0, p), 0], fov: 48, roll: lerp(-1.5, 1, p) };
    return (
      <>
        <ComicStage {...stageOf(P)} camera={cam} flash={0.4 * hit(C.asked, 4) + 0.4 * hit(C.directly, 4)} flashColor="#FFFFFF" punch={punchIn(F, fps, C.directly, 0.04, 8)}>
          {castle(P, "#DCE6FF")}
          {boss("neutral", 10 * hit(C.directly, 10))}
          {mic}
        </ComicStage>
        {tag("MARVEL'S BOSS", w * 0.5, h * 0.16, C.asked + 8, 62, RED_ACCENT, C.answer)}
        {[0, 1, 2].map((i) => (
          <ActionWord key={i} text="?" x={w * [0.18, 0.82, 0.3][i]} y={h * [0.3, 0.27, 0.44][i]} start={C.directly - 4 + i * 4} size={150} rotate={[-12, 10, -4][i]} color="#FFFFFF" shadow={RED_ACCENT} />
        ))}
        <WordCaptions words={W("asked")} end={C.answer} emphasis={["boss", "directly"]} y={CAP_Y} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ "No."
  const answerA = () => {
    const p = u(C.answer, C.victor);
    const cam: CameraShot = { position: [lerp(0.3, 0, p), 2.3, lerp(4.6, 4.0, p)], lookAt: [0, 2.3, 0], fov: 44, roll: 0 };
    return (
      <>
        <ComicStage {...stageOf(P)} camera={cam} flash={0.9 * hit(C.no, 5)} flashColor="#FFFFFF" impact={impactAt(C.no)} shake={shake(F, C.no, { amp: 16, dur: 11, seed: "no" })} punch={punchIn(F, fps, C.no, 0.08, 9)}>
          {castle(P, "#DCE6FF")}
          {boss(F >= C.no ? "smirk" : "neutral", 40 * hit(C.no, 14))}
          {mic}
        </ComicStage>
        <ActionWord text="NO." x={w * 0.5} y={h * 0.6} start={C.no} size={330} rotate={-7} color="#FFFFFF" shadow={RED_ACCENT} />
        <WordCaptions words={W("answer", 0, 2)} end={C.no} emphasis={["answer"]} y={CAP_Y} highlight={GREEN} />
      </>
    );
  };
  const answerB = () => {
    const p = u(C.victor - 3, C.closed);
    const cam: CameraShot = { position: [lerp(-0.5, 0.3, p), lerp(0.7, 0.95, p), lerp(4.6, 4.0, p)], lookAt: [0, lerp(1.9, 2.05, p), 0], fov: 52, roll: lerp(3, 0, p) };
    return (
      <>
        <ComicStage {...stageOf(P)} camera={cam} flash={0.8 * hit(C.victor, 5)} flashColor={GREEN} shake={shake(F, C.victor, { amp: 12, dur: 10, seed: "vc" })} punch={punchIn(F, fps, C.victor, 0.06, 8)}>
          {castle()}
          {glowLight([0, 2.4, 1.2], GREEN, 0.8, 6)}
          {DM({ eyeGlow: 1, magic: 0.9, armL: 40, armR: 60 + 30 * hit(C.victor, 10) })}
          <Burst frame={f2} fps={fps} start={C.victor - 1} at={[0, 2.0, -0.3]} size={1.6} color={GREEN} />
        </ComicStage>
        {tag("VICTOR VON DOOM", w * 0.5, h * 0.15, C.victor, 66, GREEN, C.closed)}
        <WordCaptions words={W("answer", 3)} end={C.closed} emphasis={["victor", "von", "doom"]} y={CAP_Y} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ case closed? not even close
  const closed = () => {
    const p = u(C.closed, C.never);
    const tw = F >= C.notEven - 3 ? spr(F, fps, C.notEven - 3, { damping: 14, stiffness: 110, mass: 0.8 }) : 0;
    const cam: CameraShot = { position: [lerp(-0.4, 0.5, tw), 1.75, lerp(5.6, 6.6, tw) - 0.3 * p], lookAt: [lerp(-0.2, 0.1, tw), 1.65, 0], fov: 50, roll: lerp(-2, 2, tw) };
    return (
      <>
        <ComicStage {...stageOf(P)} camera={cam} flash={0.4 * hit(C.closed + 4, 4) + 0.7 * hit(C.notEven, 5)} flashColor={F >= C.notEven ? ARC : GREEN} shake={addShake(shake(F, C.closed + 4, { amp: 9, dur: 7, seed: "cc" }), shake(F, C.notEven, { amp: 12, dur: 10, seed: "ne" }))} punch={punchIn(F, fps, C.notEven, 0.05, 8)}>
          {castle()}
          {DM({ position: [lerp(0, -0.95, tw), 0, 0], eyeGlow: 0.7, armL: 20, armR: 20 })}
          {tw > 0.01 ? TS({ position: [lerp(3.4, 0.95, tw), 0, 0], glow: 0.7, mood: "smirk", armR: 8 + 40 * tw }) : null}
          {glowLight([0.95, 1.6, 1.2], ARC, 0.5 * tw, 5)}
        </ComicStage>
        {F < C.notEven - 2 ? <ActionWord text="CASE CLOSED" x={w * 0.5} y={h * 0.3} start={C.closed + 4} size={150} rotate={-10} color={RED_ACCENT} stroke="#FFFFFF" shadow={INK} /> : null}
        <WordCaptions words={W("closed")} end={C.never} emphasis={["closed", "not", "close"]} y={CAP_Y} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ he never said Tony isn't a variant of Doom
  const never = () => {
    const p = u(C.never, C.hero);
    const v = F >= C.variant - 3 ? spr(F, fps, C.variant - 3, { damping: 11, stiffness: 140, mass: 0.7 }) : 0;
    const flick = v > 0 ? 0.62 + 0.3 * Math.sin(f2 * 1.9) * (1 - u(C.variant + 6, C.hero)) : 0;
    const cam: CameraShot = { position: [lerp(-0.6, 0.9, p), lerp(1.85, 2.1, p), lerp(6.4, 4.4, p)], lookAt: [lerp(0, 0.95, p), lerp(1.65, 2.05, p), 0], fov: 50, roll: lerp(-1.5, 2.5, p) };
    return (
      <>
        <ComicStage {...stageOf(P)} camera={cam} flash={0.4 * hit(C.isnt, 4) + 0.8 * hit(C.variant, 5)} flashColor={GREEN} impact={impactAt(C.variant)} shake={shake(F, C.variant, { amp: 13, dur: 10, seed: "vr" })} punch={punchIn(F, fps, C.variant, 0.06, 8)}>
          {castle()}
          {glowLight([0.95, 2.2, 1.2], GREEN, 0.8 * v, 5)}
          {DM({ position: [-0.95, 0, 0], eyeGlow: 0.6 + 0.4 * v, armR: 8 + 70 * v, magic: v })}
          {TS({ position: [0.95, 0, 0], glow: 0.6, glowColor: v > 0.5 ? GREEN : ARC, mood: v > 0.3 ? "wide" : "neutral", doomMask: flick })}
        </ComicStage>
        {tag("TONY = DOOM VARIANT?", w * 0.5, h * 0.16, C.variant, 58, GREEN, C.hero)}
        <WordCaptions words={W("never")} end={C.hero} emphasis={["never", "tony", "variant", "doom"]} y={CAP_Y} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ the hero who saved the universe ... a copy of the man about to end it
  const copy = () => {
    const p = u(C.hero, C.who);
    const snap = hit(C.saved, 12);
    const k = u(C.copy - 4, C.man + 6);
    const loom = F >= C.man - 6 ? spr(F, fps, C.man - 6, { damping: 16, stiffness: 70, mass: 1 }) : 0;
    const cam: CameraShot = { position: [lerp(0.5, -0.2, p), lerp(1.9, 1.5, k), lerp(5.2, 7.6, k)], lookAt: [0, lerp(1.8, 2.3, k), lerp(0, -1.2, k)], fov: 50, roll: lerp(2, -2, p) };
    const pal = k > 0.5 ? P : starkPalette;
    return (
      <>
        <ComicStage {...stageOf(pal)} camera={cam} flash={0.8 * hit(C.saved, 5) + 0.5 * hit(C.copy, 4) + 0.9 * hit(C.endIt, 5)} flashColor={F >= C.copy ? GREEN : GOLD} impact={impactAt(C.endIt)} shake={addShake(shake(F, C.saved, { amp: 12, dur: 9, seed: "sv" }), shake(F, C.endIt, { amp: 15, dur: 12, seed: "ei" }))} punch={punchIn(F, fps, C.endIt, 0.06, 9)}>
          {castle(pal, k > 0.5 ? GREEN : GOLD, k > 0.5 ? "#E2EAFF" : "#FFE8D0")}
          {glowLight([0.5, 2.6, 1.0], GOLD, snap, 6)}
          {loom > 0.01 ? DM({ position: [0, lerp(-5, 0.2, loom), -2.6], scale: 2.1, eyeGlow: 1, armL: 50 * loom, armR: 50 * loom, magic: loom, shadow: false }) : null}
          {glowLight([0, 4.2, -1.2], GREEN, loom, 9)}
          {F >= C.copy - 2 ? [1, 2, 3].map((i) => {
            const q = clamp01((F - (C.copy - 2) - i * 3) / 14);
            return q > 0 && q < 1 ? <Tony key={i} position={[lerp(0, [-1.1, 1.1, 0][i - 1], q), 0.02, -0.15 * i]} scale={1 + 0.25 * q} armor mono={mixHex(GREEN, P.sky, 0.25 + 0.6 * q)} shadow={false} armR={100} name={`cp${i}`} /> : null;
          }) : null}
          {TS({ armor: true, helmet: 0, glow: 0.6 + 0.4 * snap, glowColor: snap > 0.3 ? GOLD : ARC, armR: 8 + 115 * u(C.hero + 6, C.saved), armL: 14, mood: F >= C.copy ? "wide" : "angry" })}
          <Burst frame={f2} fps={fps} start={C.saved} at={[0.8, 2.55, -0.3]} size={0.75} color={GOLD} />
        </ComicStage>
        <WordCaptions words={W("copy", 0, 6)} end={C.copy - 6} emphasis={["hero", "saved", "universe"]} y={CAP_Y} highlight={GOLD} />
        {F >= C.copy - 6 ? <WordCaptions words={W("copy", 6)} end={C.who} emphasis={["copy", "end"]} y={CAP_Y} highlight={GREEN} /> : null}
      </>
    );
  };

  // ============================================================ who came first?
  const endShot = () => {
    const p = u(C.who, C.end);
    const cam: CameraShot = { position: [lerp(0.4, -0.2, p), 1.75, lerp(6.9, 5.9, p)], lookAt: [0, 1.7, 0], fov: 50, roll: lerp(1.5, -1, p) };
    return (
      <>
        <ComicStage {...stageOf(P)} camera={cam} flash={0.4 * hit(C.who, 4) + 0.5 * hit(C.first, 4)} flashColor={GREEN} punch={punchIn(F, fps, C.first, 0.05, 8)} shake={shake(F, C.first, { amp: 8, dur: 8, seed: "fs" })}>
          {castle()}
          {glowLight([0.95, 1.6, 1.2], ARC, 0.5, 5)}
          {DM({ position: [-0.95, 0, 0], eyeGlow: 0.6 + 0.4 * beat, armR: 20 })}
          {TS({ position: [0.95, 0, 0], glow: 0.7, mood: "smirk" })}
        </ComicStage>
        {[0, 1].map((i) => (
          <ActionWord key={i} text="?" x={w * [0.22, 0.78][i]} y={h * 0.17} start={C.first - 6 + i * 4} size={180} rotate={[-10, 10][i]} color="#FFFFFF" shadow={RED_ACCENT} />
        ))}
        <Caption lines={["WHO CAME", "*FIRST?*"]} start={C.who + 2} y={0.76} size={124} highlight={GREEN} />
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hook },
    { from: C.marvel, render: worse },
    { from: C.same, push: "left", render: face },
    { from: C.comics, push: "up", render: comics },
    { from: C.asked, push: "left", render: asked },
    { from: C.answer, render: answerA },
    { from: C.victor - 3, render: answerB },
    { from: C.closed, render: closed },
    { from: C.never, render: never },
    { from: C.hero, push: "left", render: copy },
    { from: C.who, push: "up", render: endShot },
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
      {audio ? <Audio src={staticFile("audio/tony/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
