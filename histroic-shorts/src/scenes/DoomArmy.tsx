import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Doom, DoomProps } from "../characters/Doom";
import { AXE_EDGE, AXE_HEAD, Hero, heroHeight, heroJoints, HeroProps, HeroWho, SHIELD_SIDE, Stormbreaker, VISOR_SIDE } from "../characters/Hero";
import { Pose } from "../characters/Figure";
import { raise, Witch, WitchProps, WitchWho } from "../characters/Witch";
import { CameraShot, ComicStage } from "../comic3d/ComicStage";
import { CastleSet } from "../comic3d/env/CastleSet";
import { SunRig } from "../comic3d/env/CentralCity";
import { Embers } from "../comic3d/env/Embers";
import { Bolt3D, V3 } from "../comic3d/InkTube";
import { Lightning } from "../comic3d/Lightning";
import { InkShape } from "../comic3d/InkShape";
import { getFlatMaterial } from "../comic3d/materials";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { SplitPanel } from "../comic3d/overlays/SplitPanel";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { ComicPalette, INK, mixHex, RED_ACCENT } from "../comic3d/palette";
import { prop, PropName } from "../comic3d/props";
import { ellipse, Pt, starburst } from "../comic3d/shapes";
import { ToonMesh } from "../comic3d/ToonMesh";
import { addShake, boilStep, clamp01, lerp, onTwos, punchIn, shake, smooth01, spr } from "../comic3d/timing";
import voice from "../data/army.audio.json";
import timeline from "../data/army.timeline.json";
import { CY, keyed, MYS, SAM, THOR, track, YEL } from "./armyPoses";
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

const hazeGeo = (() => {
  const g = new THREE.PlaneGeometry(1, 1);
  // bright at the bottom edge, fading to nothing at the top
  g.setAttribute("color", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1], 3));
  return g;
})();
const hazeCache = new Map<string, THREE.MeshBasicMaterial>();
const hazeMat = (color: string, opacity: number) => {
  const key = `${color}|${opacity}`;
  let m = hazeCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    hazeCache.set(key, m);
  }
  return m;
};
/** A flat-bottomed comic cloud. */
const cloudPts = (cw: number, ch: number, seed: number): Pt[] =>
  Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2;
    const lump = 1 + 0.2 * Math.abs(Math.sin(a * 3.5 + seed * 1.7));
    const y = Math.sin(a);
    return [Math.cos(a) * cw * 0.5 * lump, (y < 0 ? y * 0.3 : y * lump) * ch * 0.5] as Pt;
  });
const ROCKS: [number, number, number, number][] = [[-2.9, -1.9, 0.7, 0], [2.7, -2.3, 0.9, 1], [-1.3, -3.7, 0.5, 2], [1.6, -4.5, 0.6, 3], [-4.6, -3.2, 1.2, 4], [4.8, -3.5, 1.3, 5], [0.4, -6.9, 0.8, 6], [-2.3, -8.2, 1.1, 7], [2.5, -9.2, 1.0, 0]];

export const DoomArmy: React.FC<{ audio?: boolean; thumb?: string; thumbShot?: "catch" | "army" | "loom" }> = ({ audio = true, thumb, thumbShot = "catch" }) => {
  const liveFrame = useCurrentFrame();
  /** `thumb` makes a still for the thumbnail with that text ("LINE|LINE"). `thumbShot` picks the picture: "catch" = Doom holds Stormbreaker in one hand, "army" = Doom in front of his army, "loom" = Doom alone, huge, behind a row of Sentinels. */
  const F = thumb ? C.doomT + 7 : liveFrame;
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const skyline = useMemo(
    () =>
      Array.from({ length: 15 }, (_, i) => {
        const r = (k: string) => random(`sk-${k}-${i}`);
        return { x: (i - 7) * 3.3 + (r("x") - 0.5) * 1.6, z: -30 - r("z") * 12, w: 2.2 + r("w") * 2.2, top: 2.5 + r("h") * 8.5, tilt: (r("t") - 0.5) * 0.16, cut: r("c") };
      }),
    [],
  );
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const impactAt = (t: number) => F >= t && F < t + 2;
  const beat = (voice.onset as number[])[Math.min(F, voice.onset.length - 1)] ?? 0;
  const stageOf = (pal: ComicPalette) => ({ palette: pal, halftone: { dotSize: 7, angle: 45, strength: 0.3 }, keyLight: [-6, 9, 5] as V3, keyIntensity: 0, ambient: 0.12, fog: [14, 70] as [number, number] });
  const CAP_Y = 0.77;
  const bob = (i: number) => Math.sin(f2 * 0.11 + i * 1.7) * 0.018;
  const sway = (i: number) => Math.sin(f2 * 0.09 + i * 2.1) * 2.5;
  /** Frame of the i-th word of a line. */
  const wf = (id: string, i: number) => Math.round(L[id].words[i].t * fps);
  const up = (t: number, d = 14, k = 70) => (F >= t ? spr(F, fps, t, { damping: d, stiffness: k, mass: 1 }) : 0);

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
  const lines = (t: number, cx: number, cy: number, color = "#FFFFFF", inner = 400, len = 12) => (F >= t && F < t + len ? <SpeedLines cx={cx} cy={cy} seed={f2} color={color} opacity={Math.min(1, 1.3 * hit(t, len * 0.45))} inner={inner} /> : null);
  const thumbText = (xs: number[], ys: number[], sizes: number[], rot: number[]) =>
    (thumb ?? "").split("|").map((line, i) => (
      <ActionWord key={i} text={line} x={w * xs[i % 2]} y={h * ys[i % 2]} start={-40} size={sizes[i % 2]} rotate={rot[i % 2]} color={i % 2 ? GREEN : "#FFFFFF"} shadow={INK} stroke={i % 2 ? "#FFFFFF" : undefined} />
    ));
  const WT = (who: WitchWho, at: V3, p: Partial<WitchProps> = {}) => {
    const i = WHO.indexOf(who);
    return <Witch key={who} who={who} color={ROBE[who]} scale={1.02} boil={boil} shadowColor={P.shadow} name={who} frame={f2} fps={fps} {...p} position={[at[0], at[1] + bob(i), at[2]]} armL={(p.armL ?? 8) + sway(i)} armR={(p.armR ?? 8) - sway(i)} />;
  };
  /** Any cast member, alive (blinks, breathing, eye darts) and animated on twos. */
  const HR = (who: HeroWho, at: V3, p: Partial<HeroProps> = {}, key?: string) => <Hero key={key ?? who} who={who} frame={f2} fps={fps} boil={boil} shadowColor={P.shadow} name={key ?? who} {...p} position={at} />;
  /** Doctor Doom: the channel's own Doom card. */
  const DS = 1.18;
  const DM = (p: Partial<DoomProps> = {}, at: V3 = [0, 0, 0]) => <Doom key="doom" frame={f2} fps={fps} name="doom" shadowColor={P.shadow} scale={DS} eyeGlow={0.65 + 0.35 * beat} wind={Math.sin(f2 * 0.07) * 0.5} armL={14 + sway(0)} armR={14 - sway(0)} head={Math.sin(f2 * 0.05) * 2} {...p} position={at} />;
  /** Where Doom's hand is for an arm pose (side 1 = his +x arm, the one with the magic). `along` runs from the elbow to the fingertips (0.3 = palm). */
  const doomHand = (at: V3, side: 1 | -1, arm: number, fore: number, along = 0.3, s = DS): V3 => {
    const a = (arm * Math.PI) / 180;
    const b = ((arm + fore) * Math.PI) / 180;
    return [at[0] + s * side * (0.48 + 0.35 * Math.sin(a) + along * Math.sin(b)), at[1] + s * (1.72 - 0.35 * Math.cos(a) - along * Math.cos(b)), at[2] + 0.06];
  };
  /** Where a point in the world sits on screen for a camera (x right, y up). */
  const screenPt = (cam: CameraShot, q: V3): [number, number] => {
    const pos = new THREE.Vector3(...(cam.position as V3));
    const fw = new THREE.Vector3(...(cam.lookAt as V3)).sub(pos).normalize();
    const rt = new THREE.Vector3().crossVectors(fw, new THREE.Vector3(0, 1, 0)).normalize();
    const upv = new THREE.Vector3().crossVectors(rt, fw);
    const d = new THREE.Vector3(...q).sub(pos);
    return [d.dot(rt) / d.dot(fw), d.dot(upv) / d.dot(fw)];
  };
  /** How steeply b sits above a on screen, in degrees: what a character at a has to look up by to face b. */
  const aimUp = (cam: CameraShot, a: V3, b: V3) => {
    const A = screenPt(cam, a);
    const B = screenPt(cam, b);
    return (Math.atan2(B[1] - A[1], Math.abs(B[0] - A[0])) * 180) / Math.PI;
  };
  /** A fighter in profile is never frozen: the pose breathes. */
  const alive = (pz: Pose, i: number): Pose => ({ ...pz, lean: (pz.lean ?? 0) + Math.sin(f2 * 0.21 + i * 1.9) * 0.8, armR: pz.armR ? [pz.armR[0] + Math.sin(f2 * 0.17 + i) * 1.2, pz.armR[1] + Math.sin(f2 * 0.23 + i * 2) * 1.6] : undefined });
  /** A Sentinel: the same drawn figure as everyone else, three times the size. */
  const SN = (at: V3, key: string, p: Partial<HeroProps> = {}) => HR("sentinel", at, { scale: 3.2, glow: 0.6 + 0.4 * beat, armL: 10 + sway(1), armR: 10 - sway(2), ...p }, key);
  /** A straight energy blast between two points in the world: ink edge, colour, white-hot core. Always turned to the camera. */
  const beam = (from: V3, to: V3, cam: V3, wd: number, color: string, key: string, core = "#FFF0E8") => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const d = b.clone().sub(a);
    const len = d.length();
    d.normalize();
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const view = new THREE.Vector3(...cam).sub(mid).normalize();
    const y = new THREE.Vector3().crossVectors(view, d).normalize();
    const z = new THREE.Vector3().crossVectors(d, y).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, y, z));
    const layer = (wl: number, col: string, off: number, i: number) => <mesh key={`${key}${i}`} geometry={plane} material={getFlatMaterial(col)} position={[mid.x + z.x * off, mid.y + z.y * off, mid.z + z.z * off]} quaternion={q} scale={[len, wl, 1]} />;
    return [layer(wd + 0.1, INK, 0, 0), layer(wd, color, 0.02, 1), layer(wd * 0.42, core, 0.04, 2)];
  };
  /** Rocks thrown up from a point, falling back. */
  const debris = (t0: number, at: V3, n: number, seed: number, color: string, power = 1, size = 1, back = false) => {
    const tau = (F - t0) / fps;
    if (tau <= 0 || tau > 1.6) return null;
    return Array.from({ length: n }, (_, j) => {
      const r = (k: string) => random(`db-${seed}-${j}-${k}`);
      const y = at[1] + (5 + r("y") * 5) * power * tau - 11 * tau * tau;
      if (y < -0.3) return null;
      return <ToonMesh key={`db${seed}-${j}`} geometry={prop(`rock${(seed + j) % 8}` as PropName)} color={color} outlineWidth={0.03} boil={boil} position={[at[0] + (r("x") - 0.5) * 5 * power * tau, y, at[2] + (back ? -r("z") * 2.5 : (r("z") - 0.3) * 2) * tau]} rotation={[tau * 5 + j, tau * 3, tau * 4]} scale={(0.14 + r("s") * 0.2) * size} />;
    });
  };
  type SetOpts = { sunAt?: V3; sunColor?: string; sunR?: number; fg?: number; ruins?: boolean };
  /** The battlefield: a heavy sky with a huge sun, a broken skyline, ruins, rubble, ground haze, embers. */
  const battle = (pal: ComicPalette, ember: string, sun = "#FFE2C8", o: SetOpts = {}) => {
    const sunC = o.sunColor ?? mixHex(pal.skyGlow, "#FFFFFF", 0.35);
    const sunAt = o.sunAt ?? ([0, 9.5, -58] as V3);
    const R = o.sunR ?? 8.5;
    const stone2 = mixHex(pal.stoneDark, pal.shadow, 0.4);
    return (
      <>
        <SunRig from={[-6, 9, 6]} color={sun} intensity={1.18} sky={mixHex(pal.skyGlow, "#6C7CF0", 0.4)} bounce={mixHex(ember, pal.stone, 0.5)} fill={0.34} rim={ember} rimFrom={[6, 5, -8]} rimIntensity={1.25} target={[0, 0, -2]} />
        <mesh geometry={plane} material={getFlatMaterial(mixHex(pal.sky, pal.skyGlow, 0.5), 0.9)} position={[0, 2.5, -63]} scale={[280, 15, 1]} />
        <mesh geometry={plane} material={getFlatMaterial(mixHex(pal.sky, pal.skyGlow, 0.22), 0.95)} position={[0, 15, -63.5]} scale={[280, 12, 1]} />
        <group position={sunAt}>
          <group rotation={[0, 0, F * 0.0025]}>
            <InkShape pts={starburst(0, 0, R * 1.3, R * 2.3, 18, "sunray")} fill={mixHex(pal.sky, sunC, 0.2)} ink={0} seed="sunray" />
          </group>
          <InkShape pts={ellipse(0, 0, R, R, 44)} fill={sunC} ink={0.22} boil={boil} boilAmp={0.04} seed="sun" z={0.1} />
          <InkShape pts={ellipse(0, 0, R * 0.76, R * 0.76, 36)} fill={mixHex(sunC, "#FFFFFF", 0.55)} ink={0} z={0.2} />
        </group>
        {[[-15, 17, 15, 3.4], [13, 21, 19, 4], [-2, 26, 13, 2.8], [22, 12, 12, 2.6]].map(([x, y, cw, ch], i) => (
          <group key={`cl${i}`} position={[x + Math.sin(F * 0.004 + i) * 0.6, y, -56 + i * 0.3]}>
            <InkShape pts={cloudPts(cw, ch, i)} fill={pal.cloud} ink={0.16} boil={boil} boilAmp={0.03} shade={0.85} seed={`bcl${i}`} />
          </group>
        ))}
        {skyline.map((t, i) => {
          const col = i % 2 ? pal.far : mixHex(pal.far, pal.stoneDark, 0.4);
          return (
            <group key={`sk${i}`} position={[t.x, 0, t.z]} rotation={[0, 0, t.tilt]}>
              <ToonMesh shape="box" args={[t.w, 30, 3]} color={col} outlineWidth={0.14} boil={boil} position={[0, t.top - 15, 0]} />
              <ToonMesh shape="box" args={[t.w * 0.45, 2.4, 3]} color={col} outlineWidth={0.14} boil={boil} position={[(t.cut - 0.5) * t.w * 0.5, t.top + 1.0, 0]} />
              {[0, 1, 2].map((k) => (random(`skw-${i}-${k}`) > 0.4 ? <mesh key={k} geometry={plane} material={getFlatMaterial(mixHex(ember, "#FFFFFF", 0.3), 1)} position={[(random(`skx-${i}-${k}`) - 0.5) * (t.w - 0.9), t.top - 1.2 - k * 1.6, 1.53]} scale={[0.5, 0.7, 1]} /> : null))}
            </group>
          );
        })}
        <ToonMesh shape="box" args={[90, 0.4, 90]} color={pal.stone} outlineWidth={0} position={[0, -0.2, -22]} />
        {Array.from({ length: 9 }, (_, i) => <ToonMesh key={i} shape="box" args={[80, 0.02, 0.07]} color={pal.stoneDark} outlineWidth={0} position={[0, 0.012, 4 - i * 3.2]} />)}
        {Array.from({ length: 9 }, (_, i) => <ToonMesh key={`v${i}`} shape="box" args={[0.07, 0.02, 60]} color={pal.stoneDark} outlineWidth={0} position={[-12.8 + i * 3.2, 0.012, -14]} />)}
        {o.ruins === false ? null : (
          <>
            <ToonMesh geometry={prop("arch")} color={pal.stoneDark} outlineWidth={0.06} boil={boil} position={[-8.4, 0, -14]} rotation={[0, 0.35, 0]} scale={1.35} />
            <ToonMesh geometry={prop("arch")} color={stone2} outlineWidth={0.06} boil={boil} position={[8.8, 0, -16]} rotation={[0, -0.4, 0.05]} scale={1.5} />
            <ToonMesh geometry={prop("column")} color={pal.stone} outlineWidth={0.05} boil={boil} position={[-4.0, 0, -4.4]} rotation={[0, 0, 0.1]} scale={1.0} />
            <ToonMesh geometry={prop("column")} color={pal.stone} outlineWidth={0.05} boil={boil} position={[4.2, 0, -5.6]} rotation={[0.06, 0, -0.07]} scale={[1.1, 0.8, 1.1]} />
            <ToonMesh geometry={prop("column")} color={pal.stoneDark} outlineWidth={0.05} boil={boil} position={[3.0, 0.32, -2.9]} rotation={[0, 0.5, 1.5]} scale={0.7} />
          </>
        )}
        {ROCKS.map(([x, z, s, g], i) => (
          <ToonMesh key={`rk${i}`} geometry={prop(`rock${g}` as PropName)} color={i % 2 ? pal.stoneDark : stone2} outlineWidth={0.045} boil={boil} position={[x, 0, z]} rotation={[0, i * 1.3, 0]} scale={s} />
        ))}
        {o.fg !== undefined ? [-1, 1].map((sd) => <ToonMesh key={`fg${sd}`} geometry={prop(sd > 0 ? "rock3" : "rock6")} color={mixHex(pal.shadow, "#0A0620", 0.45)} outlineWidth={0.03} boil={boil} position={[sd * 1.0, -0.05, o.fg!]} rotation={[0, sd, 0]} scale={0.5} />) : null}
        <mesh geometry={hazeGeo} material={hazeMat(mixHex(ember, pal.skyGlow, 0.5), 0.2)} position={[0, 1.3, -4.9]} scale={[70, 2.8, 1]} />
        <mesh geometry={hazeGeo} material={hazeMat(mixHex(ember, pal.skyGlow, 0.6), 0.26)} position={[0, 2.6, -17]} scale={[120, 5.6, 1]} />
        {shafts(mixHex(ember, "#FFFFFF", 0.5), [-3, 7, -6])}
        <Embers frame={F} fps={fps} count={40} color={ember} area={[12, 7, 12]} center={[0, -3]} size={0.07} seed="fe" />
      </>
    );
  };
  /** A glowing crack of magic on the ground. */
  const groundGlow = (at: V3, s: number, color: string) => (s <= 0.02 ? null : <mesh geometry={plane} material={getFlatMaterial(color, 0.55)} position={[at[0], 0.03, at[2]]} rotation={[-Math.PI / 2, 0, Math.PI / 4]} scale={[s, s, 1]} />);

  // ============================================================ HOOK, in three shots
  const HSENT: [number, number][] = [[-3.4, -7], [3.4, -7], [0, -11.5], [-7.6, -16], [7.6, -16]];
  const tNot = wf("hook", 3);
  const tMight = wf("hook", 9);
  const cutB = C.and_ + 2;
  const cutC = C.doomed - 7;
  const coven = (t: number | null) => {
    const fly = (d: number) => (t === null ? 1 : spr(F, fps, t + d, { damping: 13, stiffness: 120, mass: 0.7 }));
    return (
      <>
        {WT("hela", [0, lerp(9, 2.3, fly(10)), -1.4], { glow: 0.7 + 0.3 * beat, glowColor: GREEN, armL: 40, armR: 40 })}
        {WT("wanda", [lerp(-6.5, -1.65, fly(0)), 0.3 * (1 - fly(0)), -0.5], { glow: 0.5 + 0.4 * beat, glowColor: GREEN, armL: 8 + 30 * (1 - fly(0)), armR: 8 })}
        {WT("clea", [lerp(6.5, 1.65, fly(5)), 0.3 * (1 - fly(5)), -0.5], { glow: 0.5 + 0.4 * beat, glowColor: GREEN, armR: 8 + 30 * (1 - fly(5)), armL: 8 })}
      </>
    );
  };
  // A: Doom's mask fills the frame, the camera crashes back: Sentinels behind him, the witches fly in, he throws his arms wide.
  const hookA = () => {
    const k = spr(F, fps, 3, { damping: 17, stiffness: 150, mass: 0.8 });
    const p = u(0, cutB);
    const ant = smooth01((F - (C.alone - 9)) / 5) * (1 - smooth01((F - (C.alone - 4)) / 3));
    const wide = up(C.alone - 3, 10, 190);
    const cam: CameraShot = { position: [lerp(0.12, -0.4, k) + 0.6 * p, lerp(2.5, 1.2, k), lerp(2.45, 9.7, k) - 0.8 * p], lookAt: [0, lerp(2.5, 3.3, k), lerp(0, -2, k)], fov: 52, roll: lerp(-5, 1.5, k) + 1.5 * p };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.6 * hit(0, 5) + 0.45 * hit(tNot, 4) + 0.85 * hit(C.alone, 6)} flashColor={GREEN} punch={punchIn(F, fps, C.alone, 0.06, 9)} shake={addShake(shake(F, 3, { amp: 12, dur: 9, seed: "h0" }), shake(F, C.alone, { amp: 14, dur: 12, seed: "h1" }))}>
          {battle(warPalette, GREEN, "#E2EAFF", { sunColor: "#B8FF9A" })}
          {HSENT.map(([x, z], i) => SN([x, 0, z], `s${i}`, { glow: 0.5 + 0.5 * wide + 0.3 * hit(tNot, 6), armR: 10 + 135 * clamp01(wide * 1.2 - i * 0.08), armL: 10 }))}
          {coven(10)}
          {glowLight([0, 2.4, 1.6], GREEN, 0.7 + 0.5 * hit(C.alone, 8), 7)}
          {DM({ eyeGlow: 1, armL: 12 - 6 * ant + 92 * wide, armR: 12 - 6 * ant + 92 * wide, foreL: 6 + 22 * wide, foreR: 6 + 22 * wide, magic: 0.25 + 0.9 * wide, head: lerp(-4, 0, u(0, 20)), squash: [1 + 0.03 * ant, 1 - 0.04 * ant] })}
        </ComicStage>
        {lines(C.alone, 0.5, 0.45, "#FFFFFF", 430)}
        <Caption lines={["DOOM IS NOT", "*COMING ALONE*"]} start={-12} end={cutB} y={CAP_Y} size={118} highlight={GREEN} />
      </>
    );
  };
  // The second thumbnail: Doom, arms wide, in front of everything he brings with him.
  const thumbArmy = () => {
    const cam: CameraShot = { position: [-0.4, 0.85, 6.2], lookAt: [0, 2.72, -1.6], fov: 52, roll: -4 };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam}>
          {battle(warPalette, GREEN, "#E2EAFF", { sunColor: "#B8FF9A" })}
          {HSENT.map(([x, z], i) => SN([x, 0, z], `s${i}`, { glow: 1, armR: i % 2 ? 145 : 10, armL: i % 2 ? 10 : 145 }))}
          {WT("hela", [0, 3.7, -3.4], { glow: 1, glowColor: GREEN, armL: 40, armR: 40 })}
          {WT("wanda", [-1.95, 1.7, -2.2], { glow: 0.9, glowColor: GREEN, armL: 30, armR: 8 })}
          {WT("clea", [1.95, 1.7, -2.2], { glow: 0.9, glowColor: GREEN, armL: 8, armR: 30 })}
          {glowLight([0, 2.4, 1.6], GREEN, 1.15, 7)}
          {DM({ eyeGlow: 1, armL: 104, armR: 104, foreL: 28, foreR: 28, magic: 1.15, head: 0 })}
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.47} seed={5} color="#FFFFFF" opacity={0.45} inner={560} />
        {thumbText([0.4, 0.56], [0.735, 0.835], [200, 260], [-6, -3])}
      </>
    );
  };
  // The third thumbnail, a poster: a row of Sentinels marches at the camera and Doom, alone, looms behind them.
  const thumbLoom = () => {
    const cam: CameraShot = { position: [0, 2.0, 17], lookAt: [0, 7.0, -2], fov: 52, roll: -3 };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[40, 120]} camera={cam}>
          {battle(warPalette, GREEN, "#E2EAFF", { sunColor: "#B8FF9A" })}
          {DM({ eyeGlow: 1, scale: DS * 10.8, armL: 16, armR: 16, head: 0, magic: 0, wind: 0.4 }, [0, -8, -12])}
          {SN([-3.1, 0, -2.6], "s0", { glow: 1, armL: 26, armR: 8 })}
          {SN([3.1, 0, -2.6], "s1", { glow: 1, armR: 26, armL: 8 })}
          {SN([0, 0, 0], "s2", { glow: 1, armR: 14, armL: 14 })}
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.19} seed={7} color="#FFFFFF" opacity={0.35} inner={620} />
        {thumbText([0.4, 0.56], [0.8, 0.89], [180, 230], [-6, -3])}
      </>
    );
  };
  const hookWords = () => <WordCaptions words={W("hook", 6)} end={C.first} emphasis={["avengers", "doomed"]} y={CAP_Y} highlight={GREEN} />;
  // B: the Avengers, lit green by what is coming, brace.
  const hookB = () => {
    const p = u(cutB, cutC);
    const brace = up(tMight - 3, 11, 180);
    const cam: CameraShot = { position: [lerp(0.6, -0.4, p), lerp(1.7, 1.95, p), lerp(7.7, 6.5, p)], lookAt: [0, lerp(1.9, 2.15, p), 0.4], fov: 50, roll: lerp(3.5, -2.5, p) };
    const guard = (sd: 1 | -1, k: number): [number, number] => [sd * (12 + 16 * k), sd * lerp(6, 62, k)];
    const scared = brace > 0.5 ? "wide" : "angry";
    return (
      <>
        <ComicStage {...stageOf(heroPalette)} fog={[24, 90]} camera={cam} flash={0.5 * hit(cutB, 4) + 0.6 * hit(tMight, 5)} flashColor={GREEN} punch={punchIn(F, fps, tMight, 0.05, 10)} shake={shake(F, tMight, { amp: 9, dur: 9, seed: "hb" })}>
          {battle(heroPalette, GREEN, "#FFF2DC", { sunColor: "#FFE9B0", sunAt: [3, 10, -58] })}
          {glowLight([0, 2.6, 4.2], GREEN, 0.55 + 0.45 * Math.abs(Math.sin(F * 0.45)), 9)}
          {HR("yelena", [-0.5, 0, -0.5], { mood: "wide", lean: -3 * brace })}
          {HR("bucky", [0.55, 0, -0.55], { mood: "angry", armL: 12 + 30 * brace })}
          {HR("thor", [-0.98, 0, 0.3], { scale: 0.96, mood: scared, armR: 20 + 8 * brace, armL: 20 + 14 * brace, glow: 0.4 + 0.6 * brace, lean: -3 * brace })}
          {HR("sam", [1.02, 0, 0.3], { armL: 24 + 30 * brace, armR: 12, lean: 3 * brace })}
          {HR("steve", [0, 0, 1.3], { mood: scared, pose: { lean: -2 * brace, armR: guard(1, brace), armL: guard(-1, brace), legR: [8 + 6 * brace, 0], legL: [-8 - 6 * brace, 0] } })}
        </ComicStage>
        {hookWords()}
      </>
    );
  };
  // C: back on Doom, low: he winds up and throws a blast at the camera on "doomed".
  const hookC = () => {
    const p = u(cutC, C.first);
    const wind = smooth01((F - cutC) / 6);
    const fire = up(C.doomed - 1, 10, 230);
    const grow = u(C.doomed, C.first);
    const armR = lerp(14, 30, wind) + 62 * fire;
    const foreR = lerp(6, 100, wind) * (1 - fire) + 8 * fire;
    const hand = doomHand([0, 0, 0], 1, armR, foreR, 0.4);
    const cam: CameraShot = { position: [lerp(-0.7, 0.2, p), 0.8, lerp(6.1, 5.3, p)], lookAt: [0.15, 2.6, 0], fov: 52, roll: lerp(-5, 3, p) };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.5 * hit(cutC, 4) + 1.0 * hit(C.doomed, 7)} flashColor={GREEN} impact={impactAt(C.doomed)} punch={punchIn(F, fps, C.doomed, 0.08, 12)} shake={shake(F, C.doomed, { amp: 16, dur: 13, seed: "hc" })}>
          {battle(warPalette, GREEN, "#E2EAFF", { sunColor: "#B8FF9A" })}
          {HSENT.map(([x, z], i) => SN([x, 0, z], `s${i}`, { glow: 1, armR: 145, armL: 10 }))}
          {coven(null)}
          {glowLight([hand[0], hand[1], 1.6], GREEN, 0.6 + 0.8 * fire, 8)}
          {DM({ eyeGlow: 1, armL: 22, armR, foreR, magic: 0.5 * wind + 0.8 * fire + 0.7 * grow, lean: 3 * wind - 6 * fire, head: -3 })}
          <Burst frame={f2} fps={fps} start={C.doomed} at={[hand[0] + 0.25, hand[1], 0.6]} size={0.8} color={GREEN} core="#F0FFD8" life={14} />
        </ComicStage>
        {lines(C.doomed, 0.62, 0.5, "#FFFFFF", 380, 14)}
        {hookWords()}
      </>
    );
  };

  // ============================================================ 1: Doom raises an army of Sentinels out of the ground
  const SENT_AT: [number, number][] = [[-3.3, -5], [3.3, -5], [0, -9.5], [-6.4, -12], [6.4, -12]];
  const sentCap = (hl: string) => <WordCaptions words={W("sent")} end={C.second} emphasis={["army", "sentinels", "hunt", "x-men", "him"]} y={CAP_Y} highlight={hl} />;
  const sentA = () => {
    const p = u(C.first, C.robots);
    const dig = u(C.first + 2, C.first + 10); // his hand goes down to the earth
    const lift = up(C.army - 9, 13, 110); // and pulls the army up
    const tR = (i: number) => C.army - 8 + i * 5;
    const armR = lerp(14, 40, dig) + 112 * lift;
    const foreR = lerp(6, -24, dig) * (1 - lift) + 14 * lift;
    const dAt: V3 = [0, 0, 1.4];
    const hand = doomHand(dAt, 1, armR, foreR, 0.4);
    const cam: CameraShot = { position: [lerp(-1.2, 0.7, p), lerp(1.1, 0.8, p), lerp(8.6, 7.5, p)], lookAt: [0, lerp(1.9, 3.8, p), -3], fov: 54, roll: lerp(-3, 2, p) };
    return (
      <>
        <ComicStage {...stageOf(sentPalette)} fog={[22, 80]} camera={cam} flash={0.5 * hit(C.army - 8, 5) + 0.7 * hit(C.sentinels, 5)} flashColor={GREEN} shake={addShake(shake(F, C.army - 8, { amp: 9, dur: 34, seed: "s0" }), shake(F, C.sentinels, { amp: 13, dur: 12, seed: "s1" }))} punch={punchIn(F, fps, C.sentinels, 0.05, 8)}>
          {battle(sentPalette, GREEN, "#FFD8E8", { sunColor: "#FFC0DC" })}
          {SENT_AT.map(([x, z], i) => SN([x, lerp(-9.8, 0, up(tR(i), 15, 55)), z], `s${i}`, { glow: 0.4 + 0.6 * up(tR(i) + 10, 14, 90) }))}
          {SENT_AT.map(([x, z], i) => (
            <React.Fragment key={`g${i}`}>
              {groundGlow([x, 0, z + 0.4], 4.2 * clamp01(1.4 * up(tR(i) - 4, 14, 90)) * (1 - 0.7 * u(tR(i) + 14, tR(i) + 34)), GREEN)}
              {debris(tR(i) + 1, [x, 0.2, z + 1.4], 5, i * 5, sentPalette.stoneDark, 1.5)}
            </React.Fragment>
          ))}
          {groundGlow([hand[0], 0, 1.7], 1.9 * dig * (1 - 0.6 * lift) * (0.85 + 0.15 * Math.sin(F * 0.5)), GREEN)}
          {glowLight([hand[0], Math.max(0.6, hand[1]), 2.3], GREEN, 0.5 + 0.5 * dig, 8)}
          {DM({ eyeGlow: 1, armL: 18 + 14 * lift, armR, foreR, magic: 0.5 + 0.5 * dig + 0.4 * lift, lean: -5 * dig * (1 - lift) + 4 * lift, head: 4 * dig * (1 - lift) - 4 * lift }, dAt)}
        </ComicStage>
        {tag("NO. 1 · SENTINELS", w * 0.5, h * 0.14, C.sentinels - 2, 64, RED_ACCENT)}
        {sentCap(GREEN)}
      </>
    );
  };
  // Cyclops fights back: he squares up to the Sentinel, rears back, and the optic blast leaves the front of his visor and hits it in the chest.
  const sentB = () => {
    const p = u(C.robots, C.now);
    const tFire = wf("sent", 6) - 2;
    const tEnd = C.now - 3;
    const fire = F >= tFire && F < tEnd;
    const camPos: V3 = [lerp(-1.7, -1.0, p), lerp(1.25, 1.5, p), lerp(7.9, 7.2, p)];
    const cam: CameraShot = { position: camPos, lookAt: [0.15, lerp(3.0, 3.3, p), -1], fov: 54, roll: lerp(3, -2, p) };
    const sAt: V3 = [1.9, 0, -3.7];
    const tgt: V3 = [1.85, 5.35, -3.5];
    // he steps in, plants his feet, and the recoil slides him back
    const cx = track(F, [[C.robots, -1.5], [C.robots + 9, -0.85, "out"], [tFire, -0.85], [tFire + 5, -1.0, "out"], [C.now, -1.04]]);
    const cz = 1.9;
    const base = keyed(F, [[C.robots, CY.ready], [tFire - 9, CY.ready], [tFire - 3, CY.wind, "out"], [tFire + 1, CY.fireUp, "snap"], [tEnd, CY.fireUp], [tEnd + 4, CY.ready, "io"]]);
    // his head follows the line from the visor to the Sentinel's chest (he tucks his chin for the wind-up)
    const up0 = aimUp(cam, [cx + 0.25, 2.3, cz], tgt);
    const aim = track(F, [[C.robots, 0.75], [tFire - 9, 0.75], [tFire - 3, 0.15, "out"], [tFire + 1, 1, "snap"]]);
    const pose: Pose = { ...base, head: lerp(base.head ?? 0, -up0 - (base.lean ?? 0), aim) };
    const J = heroJoints("cyclops", pose);
    const e = J.head(VISOR_SIDE[0], VISOR_SIDE[1]);
    const eye: V3 = [cx + e[0], e[1], cz + 0.1];
    const reach = u(C.robots, tFire);
    const rec = hit(tFire, 16);
    const strobe = f2 % 4 < 2 ? 1 : 0.72;
    const spark = tFire + 6 * Math.floor((F - tFire) / 6);
    const sp = screenPt(cam, eye);
    return (
      <>
        <ComicStage {...stageOf(sentPalette)} fog={[22, 80]} camera={cam} flash={0.4 * hit(C.robots, 4) + 0.8 * hit(tFire, 6) + 0.4 * hit(C.hunt, 4)} flashColor="#FF4A3C" shake={addShake(shake(F, tFire, { amp: 16, dur: 12, seed: "sb" }), fire ? [Math.sin(F * 2.1) * 2.5, 0] : [0, 0])} punch={punchIn(F, fps, tFire, 0.06, 9)}>
          {battle(sentPalette, GREEN, "#FFD8E8", { sunColor: "#FFC0DC" })}
          {SN([-5.4, 0, -11], "b0")}
          {SN([6.4, 0, -12], "b1")}
          {SN(sAt, "hunter", { armL: lerp(20, 78, reach) - 50 * rec, armR: 16 + 40 * rec, lean: -5 * reach + 13 * rec, head: 6 * reach - 10 * rec, glow: fire ? strobe : 1 })}
          {HR("cyclops", [cx, 0, cz], { glow: fire ? 1 : 0.5 + 0.4 * u(tFire - 9, tFire - 2), mood: "angry", pose: fire ? pose : alive(pose, 2) })}
          {fire ? beam(eye, tgt, camPos, 0.2 * strobe, "#FF2A2A", "op") : null}
          {glowLight([cx + 0.5, 2.6, cz + 0.8], "#FF4A3C", fire ? 0.9 : 0.5 * u(tFire - 9, tFire - 2), 6)}
          {glowLight([tgt[0] - 0.3, tgt[1], tgt[2] + 1.2], "#FF4A3C", fire ? 0.6 + 0.4 * strobe : 0, 9)}
          {fire ? <Burst frame={f2} fps={fps} start={spark} at={[tgt[0], tgt[1], tgt[2] + 0.25]} size={0.85} color="#FF4A3C" core="#FFE8D8" life={7} /> : null}
          {debris(tFire, [tgt[0], tgt[1] - 0.4, tgt[2] + 0.6], 6, 41, "#6A2E7E", 1.2)}
          {debris(tFire + 2, [cx - 0.5, 0.1, cz - 0.3], 4, 43, sentPalette.stoneDark, 0.5, 0.35, true)}
        </ComicStage>
        {lines(tFire, 0.5 + sp[0] * 0.98 * (h / w), 0.5 - sp[1] * 0.98, "#FFFFFF", 300, 10)}
        <ActionWord text="ZZRAKK!" x={w * 0.4} y={h * 0.3} start={tFire} duration={20} size={132} rotate={-12} color="#FF4A3C" shadow={INK} />
        {tag("NO. 1 · SENTINELS", w * 0.5, h * 0.14, 0, 64, RED_ACCENT)}
        {tag("BUILT TO HUNT MUTANTS", w * 0.5, h * 0.205, C.robots + 6, 44, "#FF4A3C")}
        {sentCap("#FF6A5A")}
      </>
    );
  };
  const sentC = () => {
    const p = u(C.now, C.second);
    const sal = up(C.him - 4, 12, 130);
    const cam: CameraShot = { position: [lerp(0.5, -0.2, p), lerp(1.0, 1.15, p), lerp(8.6, 7.3, p)], lookAt: [0, lerp(2.8, 3.1, p), -3], fov: 54, roll: lerp(-2, 1.5, p) };
    return (
      <>
        <ComicStage {...stageOf(sentPalette)} fog={[22, 80]} camera={cam} flash={0.5 * hit(C.now, 4) + 0.8 * hit(C.him, 5)} flashColor={GREEN} shake={shake(F, C.him, { amp: 12, dur: 10, seed: "sc" })} punch={punchIn(F, fps, C.him, 0.05, 8)}>
          {battle(sentPalette, GREEN, "#FFD8E8", { sunColor: "#FFC0DC" })}
          {SENT_AT.map(([x, z], i) => SN([x, 0, z], `s${i}`, { armR: 10 + 150 * clamp01(sal - i * 0.06), glow: 0.6 + 0.4 * sal }))}
          {glowLight([0, 2.5, 2.6], GREEN, 0.5 + 0.5 * sal, 7)}
          {DM({ eyeGlow: 1, armR: 26 + 112 * sal, foreR: 8 + 10 * sal, armL: 22, head: 3, magic: 0.9 * sal }, [0, 0, 1.4])}
        </ComicStage>
        {lines(C.him, 0.5, 0.42, "#FFFFFF", 430)}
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
        <ComicStage {...stageOf(P)} camera={cam} flash={0.4 * hit(C.second, 4) + 0.5 * hit(C.witches, 4) + 0.9 * hit(C.scarlet - 2, 5)} flashColor={F >= C.scarlet - 3 ? "#FF3350" : GREEN} shake={shake(F, C.scarlet - 2, { amp: 13, dur: 10, seed: "sw" })} punch={punchIn(F, fps, C.scarlet - 2, 0.06, 8)}>
          {castle(P, F >= C.scarlet - 2 ? "#FF3350" : GREEN)}
          {WT("hela", [0, 2.3, -1.4], { glow: 0.6 + 0.3 * beat, glowColor: GREEN, armL: 36, armR: 36 })}
          {DM({ eyeGlow: 0.85, armL: 24 + 30 * up(C.three - 3, 12, 150), armR: 24 + 30 * up(C.three - 3, 12, 150), foreL: 20, foreR: 20, magic: 0.5 * up(C.three - 3, 12, 150) }, [0, 0, -0.25])}
          {WT("clea", [1.5, 0, 0.35], { glow: 0.5 + 0.3 * beat, glowColor: GREEN })}
          {WT("wanda", [-1.5, 0, 0.35], { reveal: off, glow: 0.5 + 0.5 * off, glowColor: off > 0.5 ? "#FF3350" : GREEN, armL: 8 + 40 * off, armR: 8 + 40 * off, mood: "angry" })}
          {glowLight([-1.5, 2.0, 1.8], "#FF3350", off, 6)}
          <Burst frame={f2} fps={fps} start={C.scarlet - 3} at={[-1.5, 2.0, -0.1]} size={0.5} color="#FF3350" />
        </ComicStage>
        {lines(C.scarlet - 2, 0.5, 0.42, "#FFFFFF", 420, 10)}
        {tag("NO. 2 · THE WITCHES", w * 0.5, h * 0.14, C.three, 60, RED_ACCENT, C.scarlet - 4)}
        {tag("SCARLET WITCH", w * 0.5, h * 0.14, C.scarlet - 2, 68, "#FF3350")}
        <WordCaptions words={W("witch")} end={C.thor} emphasis={["three", "witches", "scarlet", "witch"]} y={CAP_Y} highlight={F >= C.one ? "#FF5A6E" : GREEN} />
      </>
    );
  };

  // ============================================================ Thor vs Doom, in three shots
  const tHit = C.doomT;
  const tRip = C.andT;
  const tBlast = wf("thor", 8);
  const tLand = C.plan;
  const tCutB = C.attacks - 5;
  const thorCap = (hl: string) => <WordCaptions words={W("thor")} end={C.how} emphasis={["thor", "attacks", "doom", "not", "plan"]} y={CAP_Y} highlight={hl} />;
  const stormSet = (ember: string) => (
    <>
      {battle(stormPalette, ember, "#E8ECFF", { sunColor: "#DCE6FF", sunAt: [-7, 15, -58], sunR: 4 })}
      {SN([5.8, 0, -10], "bg1")}
      {SN([-6.2, 0, -12], "bg2")}
    </>
  );
  // A: Thor comes down out of the storm, lands, and lifts Stormbreaker into the lightning.
  const thorA = () => {
    const t0 = C.thor;
    const tL = t0 + 4;
    const p = u(t0, tCutB);
    const drop = clamp01((F - t0) / 4);
    const sq = hit(tL, 5);
    const rise = up(tL + 8, 12, 170);
    const armR = raise(lerp(28, 166, rise), 1);
    const J = heroJoints("thor", { armR });
    const ux = (J.armR.tip[0] - J.armR.ha[0]) / 0.13 / J.h;
    const uy = (J.armR.tip[1] - J.armR.ha[1]) / 0.13 / J.h;
    const head: [number, number] = [J.armR.ha[0] + ux * AXE_HEAD * J.h, J.armR.ha[1] + uy * AXE_HEAD * J.h];
    const cam: CameraShot = { position: [lerp(0.75, -0.3, p), 0.72, lerp(6.7, 5.9, p)], lookAt: [0, lerp(2.3, 2.6, p), 0], fov: 52, roll: lerp(-5, 3, p) };
    return (
      <>
        <ComicStage {...stageOf(stormPalette)} fog={[24, 90]} camera={cam} flash={0.95 * hit(tL, 6) + 0.6 * hit(tL + 12, 5)} flashColor={YELLOW} shake={shake(F, tL, { amp: 18, dur: 13, seed: "ta" })} punch={punchIn(F, fps, tL + 12, 0.05, 9)}>
          {stormSet(YELLOW)}
          {F < tL + 5 ? <group position={[0, 0, -0.4]}><Lightning from={[0.4, 13]} to={[0, 0.3]} seed={`tl${f2}`} color={YELLOW} width={0.36} branches={3} /></group> : null}
          {debris(tL, [0, 0.2, -0.7], 10, 3, stormPalette.stoneDark, 1.2, 0.55, true)}
          {groundGlow([0, 0, 0.2], 3.4 * hit(tL, 14), YELLOW)}
          <Burst frame={f2} fps={fps} start={tL} at={[0, 0.4, -0.2]} size={1.5} color={YELLOW} squashY={0.45} life={12} />
          {glowLight([0.5, 3.3, 1.6], YELLOW, 0.5 + 0.5 * rise + 0.3 * beat, 7)}
          {HR("thor", [0, lerp(9, 0, drop * drop), 0.1], { glow: 0.35 + 0.65 * rise, mood: "angry", shadow: drop >= 1, pose: { lean: 3 * sq - 2 * rise, armR, armL: raise(lerp(44, 24, rise), -1), legR: [11 + 28 * sq, 2 - 30 * sq], legL: [-11 - 28 * sq, -2 + 30 * sq] } })}
          {rise > 0.7 && F % 5 < 3 ? <group position={[0, 0, 0.3]}><Lightning from={[head[0] - 1.2 + (f2 % 3) * 1.1, 9]} to={head} seed={`tz${f2}`} color={YELLOW} width={0.13} branches={2} /></group> : null}
        </ComicStage>
        {lines(tL, 0.5, 0.6, "#FFFFFF", 420, 10)}
        <ActionWord text="KRAKOOM!" x={w * 0.5} y={h * 0.2} start={tL} duration={24} size={128} rotate={-7} color={YELLOW} shadow={RED_ACCENT} />
        {thorCap(YELLOW)}
      </>
    );
  };
  // B: he coils, leaps and brings the axe down - Doom catches the blade in one hand. C: Doom throws the axe away and blasts him off his feet.
  const dAt: V3 = [0.95, 0, 0];
  const thorShot = (part: 1 | 2) => () => {
    // Doom's catching arm
    const reach = up(tHit - 5, 11, 280);
    const flick = up(tRip, 11, 240);
    const windB = smooth01((F - (tBlast - 8)) / 6);
    const blast = up(tBlast - 1, 10, 260);
    const lower = u(tLand - 2, C.how);
    let dArm = lerp(14, 150, reach);
    let dFore = lerp(6, 10, reach);
    if (F >= tRip) {
      dArm = lerp(150, 116, flick);
      dFore = lerp(10, 34, flick);
    }
    if (F >= tBlast - 8) {
      dArm = lerp(116, 62, windB) + 28 * blast - 36 * lower;
      dFore = lerp(34, 96, windB) * (1 - blast) + 2 * blast + 10 * lower;
    }
    const palm = doomHand(dAt, -1, 150, 10, 0.42);
    const blastHand = doomHand(dAt, -1, dArm, dFore, 0.5);
    // the blade sits in Doom's palm; Thor's hands are pinned to the haft
    const TH = heroHeight("thor");
    const rot0 = 70 - 180;
    const ra = (rot0 * Math.PI) / 180;
    const grip0: [number, number] = [palm[0] - TH * (AXE_EDGE * Math.cos(ra) - AXE_HEAD * Math.sin(ra)), palm[1] - TH * (AXE_EDGE * Math.sin(ra) + AXE_HEAD * Math.cos(ra))];
    const pin = (pz: Pose): [number, number] => {
      const j = heroJoints("thor", pz);
      return [grip0[0] - j.armR.ha[0], grip0[1] - j.armR.ha[1]];
    };
    const Pc = pin(THOR.hold);
    const tJump = C.attacks;
    const tFly = tRip + 2;
    const tDown = tFly + 8;
    const xC = -2.3;
    const xL = -1.55;
    let pose: Pose;
    let tp: [number, number];
    let mood: "angry" | "wide" | "sad" = "angry";
    let item = true;
    let glow = 1;
    if (F < tHit) {
      // anticipation, push-off, the top of the arc, the blow
      pose = keyed(F, [[tCutB, THOR.crouch], [tJump - 1, { ...THOR.crouch, lean: 40 }], [tJump + 3, THOR.launch, "out"], [tJump + 7, THOR.apex, "io"], [tHit, THOR.hold, "in"]]);
      const lp = clamp01((F - tJump) / (tHit - tJump));
      tp = [lerp(xC, Pc[0], lp ** 0.85), Pc[1] * (1 - (1 - lp) ** 2) + Math.sin(lp * Math.PI) * 0.4];
    } else if (F < tFly) {
      // caught: the stop throws his legs forward, then he hangs there and strains
      pose = keyed(F, [[tHit, THOR.hold2], [tHit + 4, THOR.swing, "out"], [tRip - 1, THOR.hold2, "io"], [tFly, { ...THOR.hold2, lean: 36 }, "out"]]);
      pose = { ...pose, legL: [pose.legL![0] + 5 * Math.sin(F * 0.9), pose.legL![1]] };
      const j = Math.sin(F * 2.1) * 0.014;
      const q = pin(pose);
      tp = [q[0] + j, q[1] - j * 0.5];
      mood = "wide";
      item = false;
      glow = 0.9;
    } else if (F < tBlast) {
      // the axe is gone: he drops, lands in a crouch and comes up with empty hands
      pose = keyed(F, [[tFly, { ...THOR.hold2, lean: 36 }], [tFly + 4, THOR.fall, "out"], [tDown, THOR.land, "in"], [tDown + 3, { ...THOR.land, lean: 26 }, "out"], [tDown + 9, THOR.stand, "back"]]);
      const fall = clamp01((F - tFly) / (tDown - tFly));
      const from = pin({ ...THOR.hold2, lean: 36 });
      tp = [lerp(from[0], xL, fall), from[1] * (1 - fall * fall)];
      mood = "wide";
      item = false;
      glow = 0.3;
    } else {
      // the blast folds him in half and carries him back; he skids and ends on one knee
      pose = keyed(F, [[tBlast, THOR.stand], [tBlast + 2, THOR.blasted, "snap"], [tLand - 5, THOR.blasted], [tLand - 1, THOR.skid, "in"], [tLand + 5, THOR.kneel, "out"]]);
      const fly = clamp01((F - tBlast) / (tLand - 2 - tBlast));
      tp = [track(F, [[tBlast, xL], [tLand - 2, -2.1, "out"], [tLand + 6, -2.26, "out"]]), F < tLand - 2 ? Math.sin(fly * Math.PI) * 0.8 : 0];
      mood = F < tLand ? "wide" : "sad";
      item = false;
      glow = 0.2;
    }
    const full: Pose = { ...pose, lift: tp[1] / TH };
    const TJ = heroJoints("thor", full);
    const wind = track(F, [[tCutB, 0.15], [tJump, 0.3], [tJump + 5, 1, "out"], [tHit, 1], [tHit + 4, 0.2, "out"], [tRip, 0.55], [tFly + 4, 0.9], [tDown, 0.75], [tDown + 6, 0.1, "out"], [tBlast, 0.1], [tBlast + 3, 0], [tLand + 4, 0.25]]);
    // the axe once it has left his hands
    const T = 0.8;
    const tau = (F - tFly) / fps;
    const stuck: V3 = [-0.4, 0.9, -3.0];
    const tStuck = tFly + Math.round(T * fps);
    let axe: { at: V3; rot: number; glow: number } | null = null;
    if (F >= tHit && F < tFly) axe = { at: [grip0[0], grip0[1], 0.02], rot: rot0 + Math.sin(F * 2.3) * 1.2 - 14 * flick, glow: 0.9 };
    else if (F >= tFly && tau < T) axe = { at: [lerp(grip0[0], stuck[0], tau / T), grip0[1] + ((stuck[1] - grip0[1]) / T + 15 * T) * tau - 15 * tau * tau, lerp(0.02, stuck[2], tau / T)], rot: rot0 - 14 - 1100 * tau, glow: 0.5 * (1 - tau / T) };
    else if (F >= tFly) axe = { at: stuck, rot: 166, glow: 0 };
    const held = F >= tHit && F < tRip;
    const creep = u(tHit + 1, tRip - 1);
    const beamOn = F >= tBlast && F < tBlast + 9;
    const chest: V3 = [tp[0] + TJ.chest[0], TJ.chest[1], 0.14];
    const axeHead: [number, number] = [tp[0] + TJ.armR.ha[0] + ((TJ.armR.tip[0] - TJ.armR.ha[0]) / 0.13) * AXE_HEAD, TJ.armR.ha[1] + ((TJ.armR.tip[1] - TJ.armR.ha[1]) / 0.13) * AXE_HEAD];
    const kHit = thumb ? 1 : up(tHit, 14, 170);
    const q = u(tRip, tBlast + 5);
    const camPos: V3 = part === 1 ? [lerp(-1.0, -0.4, kHit), lerp(1.4, 2.5, kHit), lerp(9.7, 6.9, kHit)] : [lerp(-0.1, -1.0, q), lerp(2.2, 1.45, q), lerp(7.0, 9.6, q)];
    const cam: CameraShot = part === 1 ? { position: camPos, lookAt: [lerp(-0.85, -0.38, kHit), lerp(1.75, 3.0, kHit), 0], fov: 50, roll: lerp(-2, -7, kHit) } : { position: camPos, lookAt: [lerp(-0.15, -0.95, q), lerp(2.75, 1.95, q), 0], fov: 50, roll: lerp(4, -2, q) };
    if (thumb) {
      // the thumbnail: both faces whole, the caught axe in the middle
      cam.position = [0.0, 2.45, 7.5];
      cam.lookAt = [0.02, 2.7, 0];
      cam.roll = -6;
    }
    const green = F >= tHit;
    return (
      <>
        <ComicStage
          {...stageOf(stormPalette)}
          fog={[24, 90]}
          camera={cam}
          flash={0.95 * hit(tHit, 5) + 0.4 * hit(tRip, 4) + 0.85 * hit(tBlast, 6) + 0.4 * hit(tLand, 4)}
          flashColor={green ? GREEN : YELLOW}
          impact={impactAt(tHit)}
          shake={addShake(shake(F, tJump, { amp: 7, dur: 6, seed: "t0" }), shake(F, tHit, { amp: 18, dur: 12, seed: "t1" }), shake(F, tBlast, { amp: 17, dur: 12, seed: "t2" }), shake(F, tStuck, { amp: 8, dur: 7, seed: "t3" }), shake(F, tLand - 2, { amp: 11, dur: 9, seed: "t4" }), held ? [Math.sin(F * 2.3) * 2.5, 0] : [0, 0])}
          punch={punchIn(F, fps, tHit, 0.05, 9) * punchIn(F, fps, tBlast, 0.05, 8)}
        >
          {stormSet(green ? GREEN : YELLOW)}
          {glowLight([tp[0] + 0.6, tp[1] + 2.6, 1.3], YELLOW, green ? 0.25 : 0.7 + 0.3 * beat, 6)}
          {glowLight([0.2, 2.6, 1.3], GREEN, green ? 0.75 + 0.3 * hit(tBlast, 10) : 0.25, 7)}
          {DM({ eyeGlow: green ? 1 : 0.75, armL: dArm, foreL: dFore, armR: 14 + 8 * flick, head: F < tRip ? 7 * reach : -5 * blast, lean: -2.5 * hit(tHit, 7) + 4 * blast * (1 - lower), magic: 0.15 }, dAt)}
          {axe ? <Stormbreaker position={axe.at} rotation={(axe.rot * Math.PI) / 180} scale={TH} boil={boil} glow={axe.glow} seed={f2} /> : null}
          {HR("thor", [tp[0], 0, 0.1], { glow, mood, item, wind, shadow: tp[1] < 0.5, pose: full })}
          {F >= tJump - 2 && F < tHit ? <group position={[0, 0, -0.3]}><Lightning from={[axeHead[0] - 0.9 + (f2 % 5) * 0.35, 9.5]} to={axeHead} seed={`th${f2}`} color={YELLOW} width={0.12} branches={2} /></group> : null}
          {held ? <group position={[0, 0, 0.3]}><Lightning from={[palm[0], palm[1]]} to={[lerp(palm[0], grip0[0], creep), lerp(palm[1], grip0[1], creep) + 0.1]} seed={`dg${f2}`} color={GREEN} coreColor="#F0FFD8" width={0.075} branches={1} /></group> : null}
          <Burst frame={f2} fps={fps} start={tJump} at={[xC + 0.1, 0.2, -0.1]} size={0.6} color="#DCE6FF" squashY={0.4} life={7} />
          {debris(tJump, [xC, 0.15, -0.5], 5, 71, stormPalette.stoneDark, 0.6, 0.4, true)}
          <Burst frame={f2} fps={fps} start={tHit} at={[palm[0] - 0.05, palm[1] + 0.05, -0.15]} size={0.6} color={GREEN} core="#F0FFD8" life={6} />
          <Burst frame={f2} fps={fps} start={tDown} at={[xL, 0.2, -0.2]} size={0.45} color="#DCE6FF" squashY={0.4} life={7} />
          {F >= tBlast - 8 && F < tBlast + 12 ? <Burst frame={f2} fps={fps} start={tBlast - 8 + 4 * Math.floor((F - (tBlast - 8)) / 4)} at={[blastHand[0], blastHand[1], 0.3]} size={0.26 + 0.3 * blast} color={GREEN} core="#F0FFD8" life={5} /> : null}
          {beamOn ? beam([blastHand[0] - 0.1, blastHand[1], 0.12], chest, camPos, 0.24 * (f2 % 4 < 2 ? 1 : 0.75), GREEN, "gb", "#F0FFD8") : null}
          <Burst frame={f2} fps={fps} start={tBlast} at={[chest[0], chest[1], 0.5]} size={0.7} color={GREEN} core="#F0FFD8" life={10} />
          <Burst frame={f2} fps={fps} start={tStuck} at={[stuck[0], 0.3, stuck[2] + 0.2]} size={0.5} color="#DCE6FF" squashY={0.5} life={8} />
          <Burst frame={f2} fps={fps} start={tLand - 2} at={[-1.9, 0.25, -0.2]} size={0.55} color="#DCE6FF" squashY={0.45} life={8} />
          {debris(tLand - 2, [-1.8, 0.2, -0.6], 5, 77, stormPalette.stoneDark, 0.7, 0.4, true)}
        </ComicStage>
        {thumb ? (
          <>
            <SpeedLines cx={0.52} cy={0.36} seed={3} color="#FFFFFF" opacity={0.5} inner={520} />
            {thumbText([0.3, 0.44], [0.655, 0.755], [210, 250], [-7, -4])}
          </>
        ) : (
          <>
        {part === 1 ? lines(tJump + 2, 0.56, 0.42, "#FFFFFF", 330, 8) : null}
        {part === 1 ? lines(tHit, 0.54, 0.4, "#FFFFFF", 300, 12) : null}
        {part === 1 ? <ActionWord text="KLANG!" x={w * 0.36} y={h * 0.24} start={tHit} duration={9} size={130} rotate={-10} color={GREEN} shadow={INK} /> : null}
        {part === 1 ? tag("ONE HAND", w * 0.5, h * 0.14, tHit + 4, 70, GREEN) : null}
        {part === 2 ? lines(tBlast, 0.4, 0.5, "#FFFFFF", 320, 10) : null}
        {part === 2 ? <ActionWord text="FZAAAK!" x={w * 0.5} y={h * 0.2} start={tBlast} duration={16} size={140} rotate={6} color={GREEN} shadow={INK} /> : null}
        {thorCap(green ? GREEN : YELLOW)}
          </>
        )}
      </>
    );
  };

  // ============================================================ so how do the Avengers stop him?
  const how = () => {
    const p = u(C.how, C.teams);
    const cam: CameraShot = { position: [lerp(-0.4, 0.3, p), lerp(1.5, 1.7, p), lerp(8.8, 8.0, p)], lookAt: [0, lerp(2.7, 3.0, p), -1], fov: 52, roll: lerp(1.5, -1.5, p) };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.4 * hit(C.how, 4) + 0.5 * hit(C.stop, 4)} flashColor={GREEN} punch={punchIn(F, fps, C.stop, 0.05, 8)}>
          {battle(warPalette, GREEN, "#E2EAFF", { sunColor: "#B8FF9A", ruins: false })}
          {DM({ eyeGlow: 1, armL: 54, armR: 54, foreL: 20, foreR: 20, magic: 0.7, scale: 2.7, shadow: false }, [0, 0.1, -4.2])}
          {glowLight([0, 4.6, -1.8], GREEN, 0.9, 10)}
          {HR("thor", [-1.05, 0, 2.5], { scale: 0.84, mood: "sad", item: false, armR: 16 })}
          {HR("sam", [1.05, 0, 2.5], { scale: 0.84, armL: 34 })}
          {HR("steve", [0, 0, 3.0], { scale: 0.84, mood: "angry" })}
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
    const cam: CameraShot = { position: [lerp(-0.45, 0.45, q), lerp(1.55, 1.8, q), lerp(7.7, 7.0, q)], lookAt: [0, 2.2, 0.4], fov: 50, roll: lerp(-2, 2, q) };
    return (
      <>
        <ComicStage {...stageOf(heroPalette)} fog={[24, 90]} camera={cam} flash={0.7 * hit(from, 4) + (from === C.teams ? 0.7 * hit(C.asOne, 5) : 0)} flashColor="#FFFFFF" shake={shake(F, from, { amp: 9, dur: 8, seed: `l${from}` })} punch={punchIn(F, fps, from === C.teams ? C.asOne : from, 0.05, 8)}>
          {battle(heroPalette, hl, "#FFF2DC", { sunColor: mixHex("#FFF6E0", hl, 0.5), sunAt: [0, 7.5, -58], sunR: 10 })}
          {[...ms].sort((a, b) => a.z - b.z).map((m, i) => {
            const a = spr(F, fps, from + i, { damping: 12, stiffness: 190, mass: 0.5 });
            return HR(m.who, [m.x, lerp(-0.45, 0, a), m.z], { scale: (m.s ?? 1) * (0.92 + 0.08 * a), pose: m.lift ? { lift: m.lift + Math.sin(f2 * 0.12 + i) * 0.05 } : undefined, shadow: !m.lift, ...m.p });
          })}
        </ComicStage>
        {lines(from, 0.5, 0.42, "#FFFFFF", 480, 8)}
        {label ? tag(label, w * 0.5, h * 0.13, from + 1, 78, hl) : null}
        {sub ? tag(sub, w * 0.5, h * 0.195, from + 5, 42, "#8AD8A0") : null}
        <WordCaptions words={W("teams")} end={C.but} emphasis={["three", "one", "avengers", "x-men", "fantastic", "four"]} y={CAP_Y} highlight={hl} />
      </>
    );
  };
  const leaders = lineup([{ who: "steve", x: 0, z: 1.5 }, { who: "cyclops", x: -1.0, z: 0.6 }, { who: "reed", x: 1.0, z: 0.6 }, { who: "thor", x: -0.55, z: -0.5 }, { who: "yelena", x: 0.55, z: -0.5, s: 1.04 }], C.teams, C.avengers, GOLD, null);
  const avengers = lineup([{ who: "steve", x: 0, z: 1.5 }, { who: "thor", x: -1.02, z: 0.6, p: { armR: 34, glow: 0.8 } }, { who: "yelena", x: 1.0, z: 0.6 }, { who: "bucky", x: -0.52, z: -0.5, s: 1.06 }, { who: "guardian", x: 0.56, z: -0.5 }, { who: "sam", x: 0, z: -1.3, lift: 1.55, p: { armL: 30, armR: 20 } }], C.avengers, C.xmen, "#FF5A4A", "AVENGERS", "+ THE NEW AVENGERS");
  const xmen = lineup([{ who: "cyclops", x: 0, z: 1.5, p: { glow: 0.85 } }, { who: "gambit", x: -1.0, z: 0.6, p: { armR: 55, glow: 0.9 } }, { who: "mystique", x: 1.0, z: 0.6 }, { who: "magneto", x: 0, z: -1.2, lift: 1.5, p: { armL: 40, armR: 40 } }], C.xmen, C.four, "#FFD84A", "X-MEN");
  const four = lineup([{ who: "reed", x: 0, z: 1.5 }, { who: "sue", x: -1.0, z: 0.6 }, { who: "johnny", x: 1.02, z: 0.5, lift: 0.5, p: { glow: 1, armR: 30 } }, { who: "thing", x: 0, z: -0.7, s: 1.2 }], C.four, C.but, "#7AC8FF", "FANTASTIC FOUR");

  // ============================================================ but in the trailer ... they're fighting each other
  const tSplit = C.fighting - 4;
  const fight = () => {
    const p = u(C.but, C.even);
    const tFire = wf("fight", 3) - 2;
    const tShove = C.other - 2;
    const fire = F >= tFire && F < tShove + 2;
    const split = F >= tSplit;
    // Sam (left) against Cyclops (right), face to face: the blast, the block, the walk into it, the shove
    const samPose = keyed(F, [[C.but, SAM.ready], [tFire - 8, SAM.ready], [tFire - 4, SAM.flinch, "out"], [tFire, SAM.block, "snap"], [tShove - 4, SAM.block], [tShove - 1, { ...SAM.block, lean: 2 }, "out"], [tShove + 2, SAM.shove, "snap"]]);
    const sx = track(F, [[C.but, -2.7], [C.but + 7, -1.2, "out"], [tFire, -1.2], [tFire + 4, -1.4, "out"], [tShove - 2, -1.12], [tShove + 3, -0.6, "snap"]]);
    const cyPose = keyed(F, [[C.but, CY.ready], [tFire - 8, CY.ready], [tFire - 3, CY.wind, "out"], [tFire + 1, CY.fire, "snap"], [tShove + 1, CY.fire], [tShove + 5, CY.stagger, "out"]]);
    const cx = track(F, [[C.but, 2.7], [C.but + 7, 1.24, "out"], [tFire, 1.24], [tFire + 4, 1.38, "out"], [tShove + 1, 1.38], [tShove + 7, 1.62, "out"]]);
    const push = fire ? Math.sin(F * 1.9) * 0.012 : 0;
    const SJ = heroJoints("sam", samPose);
    const CJ = heroJoints("cyclops", cyPose);
    const e = CJ.head(VISOR_SIDE[0], VISOR_SIDE[1]);
    const eye: V3 = [cx - e[0], e[1], 0.1];
    const shield: V3 = [sx + push + SJ.armR.ha[0] + (SHIELD_SIDE.ahead + SHIELD_SIDE.rx) * SJ.h, SJ.armR.ha[1], 0.16];
    const strobe = f2 % 4 < 2 ? 1 : 0.72;
    const spark = tFire + 5 * Math.floor((F - tFire) / 5);
    const duelA = (camPos: V3, look: V3, roll: number) => (
      <ComicStage {...stageOf(heroPalette)} fog={[24, 90]} camera={{ position: camPos, lookAt: look, fov: 50, roll }} flash={0.8 * hit(tFire, 5) + 0.6 * hit(tShove + 2, 4)} flashColor="#FF4A3C" shake={addShake(shake(F, tFire, { amp: 14, dur: 12, seed: "f1" }), shake(F, tShove + 2, { amp: 12, dur: 9, seed: "f2" }), fire ? [Math.sin(F * 2.1) * 2, 0] : [0, 0])} punch={punchIn(F, fps, tFire, 0.05, 9)}>
          {battle(heroPalette, "#FF4A3C", "#FFF2DC", { sunColor: "#FFE9B0", sunAt: [-4, 9, -58] })}
          {HR("sam", [sx + push, 0, 0], { mood: F >= tFire - 6 && F < tFire ? "wide" : "angry", wind: fire ? 0.5 + 0.3 * Math.sin(F * 0.8) : 0.1, pose: fire ? samPose : alive(samPose, 0) })}
          {HR("cyclops", [cx, 0, 0], { facing: -1, glow: fire ? 1 : 0.5 + 0.4 * u(tFire - 8, tFire - 2), mood: F > tShove + 2 ? "wide" : "angry", pose: fire ? cyPose : alive(cyPose, 1) })}
          {fire ? beam(eye, shield, camPos, 0.17 * strobe, "#FF2A2A", "fb") : null}
          {glowLight([shield[0] + 0.3, 2.3, 1.2], "#FF4A3C", fire ? 0.7 + 0.3 * beat : 0, 7)}
          {fire ? <Burst frame={f2} fps={fps} start={spark} at={[shield[0] + 0.04, shield[1], 0.4]} size={0.3} color="#FFD84A" life={6} /> : null}
          <Burst frame={f2} fps={fps} start={tShove + 2} at={[lerp(shield[0], cx, 0.5), 2.1, 0.4]} size={0.36} color="#FFD84A" life={6} />
          {debris(tFire, [sx - 0.3, 0.1, -0.3], 4, 91, heroPalette.stoneDark, 0.5, 0.35, true)}
      </ComicStage>
    );
    // the second fight: Yelena (left) against Mystique (right) - a punch that misses, a kick that lands on her guard
    const tP = C.fighting;
    const tK = wf("fight", 6);
    const yPose = keyed(F, [[tSplit, YEL.guard], [tP - 3, YEL.wind, "out"], [tP, YEL.punch, "snap"], [tP + 4, YEL.punch], [tP + 8, YEL.guard, "io"], [tK - 2, YEL.guard], [tK + 1, YEL.block, "snap"]]);
    const mPose = keyed(F, [[tSplit, MYS.guard], [tP - 1, MYS.guard], [tP + 1, MYS.dodge, "snap"], [tP + 5, MYS.dodge], [tK - 4, MYS.chamber, "out"], [tK, MYS.kick, "snap"], [tK + 7, MYS.kick], [C.even + 6, MYS.chamber, "io"]]);
    const YH = heroHeight("yelena");
    // the distances come from the poses, so the fist and the boot really arrive
    const yxP = -0.62;
    const mxD = yxP + heroJoints("yelena", YEL.punch).armR.tip[0] + heroJoints("mystique", MYS.dodge).armR.ha[0] + 0.08;
    const mxK = mxD - 0.1;
    const toe = heroJoints("mystique", MYS.kick).legR.toe;
    const yxB = mxK - toe[0] - heroJoints("yelena", YEL.block).armR.ha[0] + 0.04;
    const yx = track(F, [[tSplit, yxP - 0.42], [tP - 3, yxP - 0.36], [tP, yxP, "snap"], [tP + 4, yxP], [tP + 8, yxB + 0.02], [tK, yxB], [tK + 5, yxB - 0.3, "out"], [C.even + 6, yxB - 0.36]]);
    const mx = track(F, [[tSplit, mxD + 0.3], [tP - 1, mxD + 0.06], [tP + 1, mxD, "snap"], [tK - 4, mxD], [tK, mxK, "snap"]]);
    const yWind = track(F, [[tSplit, 0], [tP - 1, 0], [tP + 1, 0.7, "out"], [tP + 6, 0.1], [tK, 0], [tK + 2, -0.4, "out"], [tK + 8, 0.1]]);
    const mWind = track(F, [[tSplit, 0], [tP, 0], [tP + 2, -0.35, "out"], [tP + 7, 0.05], [tK - 3, 0.1], [tK + 1, 0.8, "out"], [tK + 8, 0.25]]);
    const fist: V3 = [yxP + heroJoints("yelena", YEL.punch).armR.tip[0], heroJoints("yelena", YEL.punch).armR.tip[1], 0.3];
    const duelB = () => (
      <ComicStage {...stageOf(stormPalette)} fog={[24, 90]} camera={{ position: [0.1, 1.75, 7.3], lookAt: [(yx + mx) * 0.25, 1.6, 0], fov: 50, roll: -3 }} flash={0.5 * hit(tP, 4) + 0.75 * hit(tK, 5)} flashColor="#FFD84A" shake={addShake(shake(F, tP, { amp: 7, dur: 7, seed: "f3" }), shake(F, tK, { amp: 13, dur: 10, seed: "f4" }))}>
        {battle(stormPalette, "#FFD84A", "#E8ECFF", { sunColor: "#DCE6FF", sunAt: [5, 9, -58], sunR: 6 })}
        {HR("yelena", [yx, 0, 0], { mood: F >= tK ? "wide" : "angry", wind: yWind, pose: F >= tK + 1 ? alive(yPose, 3) : yPose })}
        {HR("mystique", [mx, 0, 0.05], { facing: -1, mood: "angry", wind: mWind, pose: mPose })}
        <Burst frame={f2} fps={fps} start={tP} at={fist} size={0.26} color="#FFFFFF" life={6} />
        <Burst frame={f2} fps={fps} start={tK} at={[mxK - toe[0], toe[1], 0.3]} size={0.3} color="#FFD84A" life={6} />
        {debris(tK + 1, [yxB - 0.2, 0.1, -0.3], 4, 93, stormPalette.stoneDark, 0.5, 0.3, true)}
      </ComicStage>
    );
    const full = () => duelA([lerp(0.5, 0.1, p), lerp(1.75, 1.65, p), lerp(8.0, 7.4, p)], [0, 1.9, 0], lerp(3, -1, p));
    const after = u(tShove, tShove + 6);
    return (
      <>
        {split ? (
          <>
            {F < tSplit + 9 ? full() : null}
            <SplitPanel start={tSplit} leftY={0.52} rightY={0.38} topShift={-h * 0.24} bottomShift={h * 0.165} background="transparent" top={duelA([0.05 + 0.4 * after, 2.0, 6.5], [0.05 + 0.4 * after, 2.05, 0], 2)} bottom={duelB()} />
          </>
        ) : (
          full()
        )}
        {split ? null : lines(tFire, 0.5, 0.42, "#FFFFFF", 380, 9)}
        {tag("IN THE TRAILER", w * 0.5, split ? h * 0.065 : h * 0.13, C.but + 6, split ? 46 : 60, RED_ACCENT)}
        <ActionWord text="VS" x={w * 0.5} y={h * 0.45} start={tSplit + 3} size={170} rotate={-6} color="#FFD84A" shadow={RED_ACCENT} />
        <WordCaptions words={W("fight")} end={C.even} emphasis={["trailer", "fighting", "each", "other"]} y={CAP_Y} highlight="#FF6A5A" />
      </>
    );
  };

  // ============================================================ even Thor says it: we're going to need a miracle
  const miracle = () => {
    const p = u(C.even, C.so);
    const look = up(C.miracle - 3, 13, 120);
    const cam: CameraShot = { position: [lerp(0.5, -0.25, p), lerp(2.3, 2.45, p), lerp(4.0, 3.1, p)], lookAt: [0, lerp(2.35, 2.5, p), 0], fov: 46, roll: lerp(2.5, -1.5, p) };
    return (
      <>
        <ComicStage {...stageOf(stormPalette)} fog={[24, 90]} camera={cam} flash={0.4 * hit(C.even, 4) + 0.6 * hit(C.were, 5) + 0.6 * hit(C.miracle, 5)} flashColor={YELLOW} punch={punchIn(F, fps, C.miracle, 0.05, 8)} shake={shake(F, C.miracle, { amp: 8, dur: 8, seed: "mr" })}>
          {stormSet(YELLOW)}
          {glowLight([-0.6, 2.8, 1.4], YELLOW, 0.3 + 0.3 * beat, 6)}
          {glowLight([1.2, 2.6, 1.0], GREEN, 0.35, 6)}
          {HR("thor", [0, 0, 0], { mood: F >= C.were ? "sad" : "neutral", armR: 14 + 20 * look, armL: 14 + 20 * look, head: lerp(5, 5 - 8 * look, clamp01((F - C.even) / 10)) + 3.5 * Math.sin((F - C.were) * 0.55) * hit(C.were, 14), lean: -1 + 2.5 * hit(C.were, 10) - 1.5 * look, glow: 0.3, item: false })}
          {F % 11 < 3 ? <group position={[0, 0, -3.5]}><Lightning from={[-2.6 + (f2 % 5) * 1.1, 9]} to={[-1.8 + (f2 % 4) * 1.0, 3.6]} seed={`mz${f2}`} color={YELLOW} width={0.12} branches={1} /></group> : null}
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
    const big = up(C.doomedEnd - 2, 10, 200);
    const cam: CameraShot = { position: [lerp(0.4, -0.3, p), 1.3, lerp(10.0, 8.9, p)], lookAt: [0, lerp(3.1, 3.4, p), -2], fov: 52, roll: lerp(1.5, -1, p) };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.4 * hit(C.so, 4) + 0.8 * hit(C.doomedEnd, 5)} flashColor={GREEN} punch={punchIn(F, fps, C.doomedEnd, 0.06, 9)} shake={shake(F, C.doomedEnd, { amp: 12, dur: 10, seed: "en" })}>
          {battle(warPalette, GREEN, "#E2EAFF", { sunColor: "#B8FF9A" })}
          {HSENT.map(([x, z], i) => SN([x, 0, z], `s${i}`, { armR: 10 + 140 * clamp01(big * 1.2 - i * 0.08), glow: 0.6 + 0.4 * big }))}
          {coven(null)}
          {glowLight([0, 2.4, 1.6], GREEN, 0.7 + 0.4 * hit(C.doomedEnd, 8), 7)}
          {DM({ eyeGlow: 1, armL: 40 + 60 * big, armR: 40 + 60 * big, foreL: 16, foreR: 16, magic: 0.4 + 0.9 * big })}
        </ComicStage>
        {lines(C.doomedEnd, 0.5, 0.45, "#FFFFFF", 430)}
        <Caption lines={["ARE THEY", "*DOOMED?*"]} start={C.so + 2} y={0.76} size={132} highlight={GREEN} />
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hookA },
    { from: cutB, render: hookB },
    { from: cutC, render: hookC },
    { from: C.first, push: "up", render: sentA },
    { from: C.robots, render: sentB },
    { from: C.now, render: sentC },
    { from: C.second, push: "left", render: witch },
    { from: C.thor, push: "left", render: thorA },
    { from: tCutB, render: thorShot(1) },
    { from: tRip, render: thorShot(2) },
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
      {thumb ? <AbsoluteFill>{(thumbShot === "army" ? thumbArmy : thumbShot === "loom" ? thumbLoom : thorShot(1))()}</AbsoluteFill> : null}
      {(thumb ? [] : shots).map((s, i) => {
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
      {audio && !thumb ? <Audio src={staticFile("audio/army/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
