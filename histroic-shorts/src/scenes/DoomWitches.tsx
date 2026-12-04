import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Doom, DoomProps } from "../characters/Doom";
import { Strange } from "../characters/Strange";
import { Witch, WitchProps, WitchWho } from "../characters/Witch";
import { CameraShot, ComicStage } from "../comic3d/ComicStage";
import { CastleSet } from "../comic3d/env/CastleSet";
import { SunRig } from "../comic3d/env/CentralCity";
import { Embers } from "../comic3d/env/Embers";
import { InkShape, Ribbon } from "../comic3d/InkShape";
import { Bolt3D, InkTube, V3 } from "../comic3d/InkTube";
import { getFlatMaterial } from "../comic3d/materials";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { comicCastlePalette, ComicPalette, INK, mixHex, RED_ACCENT } from "../comic3d/palette";
import { ellipse, Pt, smooth, starburst } from "../comic3d/shapes";
import { ToonMesh } from "../comic3d/ToonMesh";
import { addShake, boilStep, clamp01, lerp, onTwos, punchIn, shake, smooth01, spr } from "../comic3d/timing";
import { prop, PropName } from "../comic3d/props";
import voice from "../data/witches.audio.json";
import physics from "../data/witches.physics.json";
import timeline from "../data/witches.timeline.json";
import { Burst } from "./fx";

// ------------------------------------------------------------------ timing (all from the voiceover)
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const W = (id: string, a = 0, b?: number) => L[id].words.slice(a, b);
const C = timeline.cues;
export const WITCHES_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const DEG = Math.PI / 180;
const WS = 1.02;
const GREEN = "#7DFF5A";
const ROBE: Record<WitchWho, string> = { wanda: "#B8202C", hela: "#1E5A3C", clea: "#6A3FB0" };
const MAG: Record<WitchWho, string> = { wanda: "#FF3350", hela: "#3CFF8A", clea: "#C07CFF" };
const WHO: WitchWho[] = ["wanda", "hela", "clea"];
/** Where the three stand together: Hela at the back in the middle, so her antlers frame the other two. */
const XW = [-0.98, 0, 0.98];
const ZW = [0.7, -0.7, 0.7];

/** Latveria at night, moonlit and green-lit, never dark. */
export const witchPalette: ComicPalette = { ...comicCastlePalette, sky: "#2A3AA8", skyGlow: "#6A5CE8", cloud: "#4A40B8", far: "#3E3AA0", stone: "#A8A0E0", stoneDark: "#7C74C4", roof: "#1F8A62", window: "#B6FF5C", shadow: "#4A44A0", dot: "#161250", flash: "#D8FFB0" };
const P = witchPalette;
/** The Dark Dimension. */
const darkPalette: ComicPalette = { ...P, sky: "#3A0F7A", skyGlow: "#E04CFF", cloud: "#7A2CC8", far: "#5A1CA0", stone: "#B48CFF", stoneDark: "#7A4CD0", shadow: "#4A1E90", dot: "#22085A", flash: "#F0C0FF" };
/** Wundagore, under the rubble. */
const rubblePalette: ComicPalette = { ...P, sky: "#34308C", skyGlow: "#C8506A", cloud: "#5A3A9A", far: "#4A3C94", stone: "#A6A2C8", stoneDark: "#77739E", shadow: "#46427C" };

const shaftCache = new Map<string, THREE.MeshBasicMaterial>();
/** Additive, see-through material for light shafts (one per colour, opacity set each frame). */
const shaftMat = (color: string, opacity: number) => {
  let m = shaftCache.get(color);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    shaftCache.set(color, m);
  }
  m.opacity = opacity;
  return m;
};

const orb = (c: V3, deg: number, R: number, y: number, lookY: number, fov = 40, roll = 0): CameraShot => ({ position: [c[0] + Math.sin(deg * DEG) * R, y, c[2] + Math.cos(deg * DEG) * R], lookAt: [c[0], lookY, c[2]], fov, roll });

const TRI_A: Pt[] = [0, 1, 2].map((i) => [Math.sin((i * 2 * Math.PI) / 3) * 0.78, Math.cos((i * 2 * Math.PI) / 3) * 0.78] as Pt);
const TRI_B: Pt[] = TRI_A.map(([x, y]) => [-x, -y] as Pt);
/** A magic circle drawn on the floor. */
const Sigil: React.FC<{ at: [number, number]; size?: number; color: string; spin?: number; k?: number; y?: number }> = ({ at, size = 1, color, spin = 0, k = 1, y = 0.04 }) =>
  k <= 0.02 ? null : (
    <group position={[at[0], y, at[1]]} rotation={[-Math.PI / 2, 0, spin]} scale={size * k}>
      <Ribbon pts={ellipse(0, 0, 1, 1, 32)} closed width={0.075} color={color} seed="sg1" />
      <Ribbon pts={ellipse(0, 0, 0.78, 0.78, 28)} closed width={0.03} color={color} seed="sg2" />
      <Ribbon pts={TRI_A} closed width={0.035} color={color} seed="sg3" />
      <Ribbon pts={TRI_B} closed width={0.035} color={color} seed="sg4" />
    </group>
  );

/** Wisps of magic spiralling up from the floor, in real depth. */
const Wisps: React.FC<{ at: [number, number]; n?: number; R?: number; h?: number; grow: number; color: string; spin?: number; y?: number; r?: number }> = ({ at, n = 6, R = 1.3, h = 3.2, grow, color, spin = 0, y = 0, r = 0.07 }) =>
  grow <= 0.04 ? null : (
    <>
      {Array.from({ length: n }, (_, i) => {
        const a0 = (i / n) * Math.PI * 2 + spin;
        const pts: V3[] = Array.from({ length: 11 }, (_, k) => {
          const t = (k / 10) * grow;
          const a = a0 + t * 2.4;
          const rr = R * (1 - 0.4 * t);
          return [at[0] + Math.cos(a) * rr, y + t * h, at[1] + Math.sin(a) * rr] as V3;
        });
        return <InkTube key={i} pts={pts} radius={(t) => r * (1 - t) + 0.012} color={color} outlineWidth={0.025} />;
      })}
    </>
  );

/** Magic crackling round a point, in front of and behind the card. */
const Crackle: React.FC<{ seed: number | string; at: V3; r?: number; n?: number; color: string }> = ({ seed, at, r = 0.6, n = 3, color }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const a = random(`wc-a-${seed}-${i}`) * Math.PI * 2;
      const b = a + 0.7 + random(`wc-b-${seed}-${i}`) * 1.2;
      const z = (random(`wc-z-${seed}-${i}`) - 0.5) * 0.9;
      return <Bolt3D key={i} seed={`${seed}-${i}`} from={[at[0] + Math.cos(a) * r * 0.5, at[1] + Math.sin(a) * r * 0.6, at[2] + z]} to={[at[0] + Math.cos(b) * r, at[1] + Math.sin(b) * r, at[2] - z * 0.8]} color={color} radius={0.026} segments={6} jag={0.16} outlineWidth={0.013} />;
    })}
  </>
);


type Sim = { n: number; frames: number; kinds: number[]; scale: number[]; t: number[][] };
const SIMS = physics as unknown as Record<"rubble" | "shards" | "blast", Sim>;
/** Rigid bodies played back from a Rapier simulation baked by scripts/bake_physics.mjs (Blender-made shapes). */
const Baked: React.FC<{ sim: Sim; frame: number; kind: "rock" | "shard"; at?: V3; colors: string[]; outline?: number; hideAfter?: boolean; boil?: number; size?: number }> = ({ sim, frame, kind, at = [0, 0, 0], colors, outline = 0.035, hideAfter = true, boil = 0, size = 1 }) => {
  if (frame < 0 || (hideAfter && frame >= sim.frames)) return null;
  const row = sim.t[Math.min(sim.frames - 1, Math.floor(frame))];
  return (
    <group position={at}>
      {Array.from({ length: sim.n }, (_, i) => (
        <group key={i} position={[row[i * 7], row[i * 7 + 1], row[i * 7 + 2]]} quaternion={[row[i * 7 + 3], row[i * 7 + 4], row[i * 7 + 5], row[i * 7 + 6]]}>
          <ToonMesh geometry={prop(`${kind}${sim.kinds[i]}` as PropName)} color={colors[i % colors.length]} outlineWidth={outline} boil={boil} scale={sim.scale[i] * size} />
        </group>
      ))}
    </group>
  );
};

/** Rings of magic turning round a figure in real depth, with sparks riding them. */
const Halo: React.FC<{ at: V3; R?: number; color: string; spin: number; k?: number; n?: number }> = ({ at, R = 1.1, color, spin, k = 1, n = 3 }) => {
  if (k <= 0.03) return null;
  const ring = (tilt: number, sp: number, a: number): V3 => {
    const x = Math.cos(a) * R * k;
    const z0 = Math.sin(a) * R * k;
    const y = Math.sin(tilt) * z0;
    const z = Math.cos(tilt) * z0;
    return [at[0] + x * Math.cos(sp) + z * Math.sin(sp), at[1] + y, at[2] - x * Math.sin(sp) + z * Math.cos(sp)];
  };
  return (
    <>
      {[0.28, -0.34].map((tilt, j) => {
        const sp = spin * (j ? -0.7 : 1) + j * 1.3;
        return (
          <React.Fragment key={j}>
            <InkTube pts={Array.from({ length: 29 }, (_, i) => ring(tilt, sp, (i / 28) * Math.PI * 2))} radius={0.022} color={color} outlineWidth={0.012} />
            {Array.from({ length: n }, (_, i) => (
              <ToonMesh key={i} shape="sphere" args={[0.075, 10, 8]} color="#FFFFFF" outlineWidth={0.03} outlineColor={color} position={ring(tilt, sp, (i / n) * Math.PI * 2 + spin * 2.2)} />
            ))}
          </React.Fragment>
        );
      })}
    </>
  );
};

/** A shock wave rolling out across the floor. */
const Shock: React.FC<{ frame: number; start: number; at: [number, number]; size?: number; color: string; life?: number }> = ({ frame, start, at, size = 4, color, life = 16 }) => {
  const q = (frame - start) / life;
  if (q < 0 || q > 1) return null;
  const e = (1 - (1 - q) ** 3) * size + 0.2;
  return <InkTube pts={Array.from({ length: 33 }, (_, i) => [at[0] + Math.cos((i / 32) * Math.PI * 2) * e, 0.12, at[1] + Math.sin((i / 32) * Math.PI * 2) * e] as V3)} radius={0.12 * (1 - q) + 0.01} color={color} outlineWidth={0.03} />;
};

export const DoomWitches: React.FC<{ audio?: boolean; thumb?: string }> = ({ audio = true, thumb }) => {
  const liveFrame = useCurrentFrame();
  /** `thumb` freezes the finale (masks back on, Doom above them) and swaps the captions for the thumbnail text. */
  const F = thumb ? C.control + 16 : liveFrame;
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const sphere = useMemo(() => new THREE.SphereGeometry(1, 16, 12), []);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const impactAt = (t: number) => F >= t && F < t + 2;
  const beat = (voice.onset as number[])[Math.min(F, voice.onset.length - 1)] ?? 0;
  const amp = (timeline.amp as number[])[Math.min(F, timeline.amp.length - 1)] ?? 0;
  const stageOf = (pal: ComicPalette) => ({ palette: pal, halftone: { dotSize: 7, angle: 45, strength: 0.3 }, keyLight: [-6, 9, 5] as V3, keyIntensity: 0, ambient: 0.12, fog: [14, 70] as [number, number] });
  const stage = stageOf(P);
  const CAP_Y = 0.77;
  const bob = (i: number) => Math.sin(f2 * 0.11 + i * 1.7) * 0.018;
  const sway = (i: number) => Math.sin(f2 * 0.09 + i * 2.1) * 2.5;
  /** A witch card with idle life. `at` is the floor position. */
  const WT = (who: WitchWho, at: V3, p: Partial<WitchProps> = {}) => {
    const i = WHO.indexOf(who);
    return <Witch key={who} who={who} color={ROBE[who]} scale={WS} boil={boil} shadowColor={P.shadow} name={who} frame={f2} fps={fps} {...p} position={[at[0], at[1] + bob(i), at[2]]} armL={(p.armL ?? 8) + sway(i)} armR={(p.armR ?? 8) - sway(i)} />;
  };
  const DM = (p: Partial<DoomProps> = {}) => <Doom frame={f2} fps={fps} shadowColor={P.shadow} {...p} />;
  /** 0..1 as the mask comes off at frame t. */
  const off = (t: number) => 1 - (1 - clamp01((F - t) / 9)) ** 2;
  const glowOrb = (at: V3, r: number, color: string, seed: string) =>
    r <= 0.01 ? null : (
      <group position={at}>
        <InkShape pts={starburst(0, 0, r * 1.25, r * 2.1, 9, `${seed}-${f2}`)} fill={color} ink={0} z={-0.02} />
        <mesh geometry={sphere} material={getFlatMaterial("#FFFFFF", 1)} scale={r * 0.8} />
      </group>
    );
  /** A label with no box: slanted letters on a brush stroke of magic. */
  const tag = (text: string, x: number, y: number, start: number, size: number, color: string, end = 1e9) => {
    if (F < start || F >= end) return null;
    const a = spr(F, fps, start, { damping: 13, stiffness: 220, mass: 0.5 });
    const wpx = text.length * size * 0.56;
    return (
      <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) scale(${0.6 + 0.4 * a}) rotate(-4deg)`, opacity: Math.min(1, a * 2), whiteSpace: "nowrap" }}>
        <div style={{ position: "absolute", left: "50%", top: "86%", width: wpx * a, height: size * 0.2, transform: "translateX(-50%) skewX(-30deg)", background: `linear-gradient(90deg, transparent, ${color} 18%, ${color} 70%, transparent)`, borderRadius: size }} />
        <div style={{ position: "absolute", left: "50%", top: "108%", width: wpx * 0.55 * a, height: size * 0.08, transform: "translateX(-30%) skewX(-30deg)", background: `linear-gradient(90deg, transparent, #FFFFFF 30%, transparent)`, borderRadius: size }} />
        <span style={{ position: "relative", fontFamily: COMIC_FONT, fontSize: size * 1.15, lineHeight: 1, color: "#FFFFFF", WebkitTextStroke: `${Math.round(size * 0.13)}px ${INK}`, paintOrder: "stroke fill", letterSpacing: 3, textShadow: `${size * 0.06}px ${size * 0.08}px 0 ${color}` }}>{text}</span>
      </div>
    );
  };
  /** Magic lights the set for real: a coloured point light at the source. */
  const glowLight = (at: V3, color: string, k = 1, reach = 7) => (k <= 0.02 ? null : <pointLight position={at} color={color} intensity={6.5 * k} distance={reach} decay={1.4} />);
  /** Shafts of light slanting down through the air (behind the cast). */
  const shafts = (color: string, from: V3 = [-2.6, 6.5, -3.4], k = 1) =>
    [0, 1, 2].map((i) => (
      <mesh key={i} geometry={plane} material={shaftMat(color, (0.05 - i * 0.011) * k * (0.85 + 0.15 * Math.sin(F * 0.05 + i * 2)))} position={[from[0] + i * 1.9, from[1], from[2] - i * 0.5]} rotation={[0, 0, 0.42]} scale={[1.5 - i * 0.25, 17, 1]} />
    ));
  const castle = (pal: ComicPalette = P, ember = GREEN) => (
    <>
      <SunRig from={[-6, 8, 5]} color="#E2EAFF" intensity={1.12} sky="#6C7CF0" bounce="#3FB870" fill={0.3} rim={ember} rimFrom={[6, 5, -8]} rimIntensity={1.0} target={[0, 0, 0]} />
      {[-2.1, 2.1].map((x, i) => (
        <pointLight key={x} position={[x, 1.7, -3.1]} color="#C8FF6A" intensity={4.5 + 1.5 * Math.sin(f2 * 0.6 + i * 2)} distance={7} decay={1.4} />
      ))}
      {shafts(mixHex(ember, "#DCE6FF", 0.55))}
      <CastleSet palette={pal} boil={boil} frame={F} bannerColor="#1F8A62" />
      {/* Blender-made dressing: a gothic arcade beyond the parapet and columns on the terrace */}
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
      <Embers frame={F} fps={fps} count={30} color={ember} area={[8, 6, 9]} center={[0, 0]} size={0.06} seed="we" />
    </>
  );

  // ============================================================ HOOK: three masked witches rise from below
  const hook = () => {
    const p = u(0, C.one);
    const rise = (i: number) => spr(F, fps, -7 + [5, 0, 10][i], { damping: 15, stiffness: 70, mass: 0.9 });
    const pulse = 0.5 + 0.45 * hit(C.witches, 7) + 0.4 * beat;
    const cam: CameraShot = { position: [lerp(-0.35, 0.3, p), lerp(1.25, 1.75, p), lerp(6.9, 6.3, p)], lookAt: [0, lerp(1.2, 1.65, p), 0], fov: 50, roll: lerp(-2, 0, p) };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.5 * hit(0, 4) + 0.3 * hit(C.witches, 4)} flashColor={GREEN} punch={punchIn(F, fps, C.witches, 0.04, 8)} shake={shake(F, 0, { amp: 9, dur: 8, seed: "h0" })}>
          {castle()}
          {WHO.map((who, i) => {
            const r = rise(i);
            return (
              <React.Fragment key={who}>
                <Sigil at={[XW[i], ZW[i]]} size={0.85} color={GREEN} spin={F * 0.03 * (i === 1 ? -1 : 1)} />
                {glowLight([XW[i], 0.5, ZW[i] + 0.9], GREEN, 0.3 + 0.4 * pulse, 5)}
                <Wisps at={[XW[i], ZW[i]]} n={4} R={0.75} h={2.6} grow={clamp01(r * 1.4) * (1 - 0.75 * u(30, 60))} color={GREEN} spin={F * 0.07 + i} r={0.045} />
                {WT(who, [XW[i], lerp(-1.75, 0, r), ZW[i]], { glow: pulse, glowColor: GREEN, shadow: r > 0.9 })}
              </React.Fragment>
            );
          })}
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.4} seed={f2} color={GREEN} inner={700} count={18} thickness={1.2} opacity={0.5 * hit(0, 8)} />
        {WHO.map((_, i) => (
          <ActionWord key={i} text="?" x={w * [0.2, 0.5, 0.8][i]} y={h * [0.21, 0.13, 0.21][i]} start={C.three + i * 4} size={170} rotate={[-10, 0, 10][i]} color="#FFFFFF" shadow={RED_ACCENT} />
        ))}
        <Caption lines={["DOOM'S 3 WITCHES", "*WHO ARE THEY?*"]} start={-12} y={0.76} size={112} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ one witch, and the mask comes off
  const reveal = (who: WitchWho, from: number, to: number, at: number, no: string, name: string, words: ReturnType<typeof W>, wide = false, emphasis: string[] = []) => () => {
    const p = u(from, to);
    const o = off(at - 2);
    const charge = u(at - 26, at - 2);
    const after = spr(F, fps, at + 2, { damping: 12, stiffness: 150, mass: 0.6 });
    const col = MAG[who];
    const cam = orb([0, 0, 0.3], lerp(-26, 20, p), lerp(wide ? 5.9 : 5.2, wide ? 5.4 : 4.6, p), lerp(1.6, 2.0, p), wide ? 2.15 : 2.0, 40, lerp(-1.5, 1, p));
    const arm = lerp(10, 62, after);
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.85 * hit(at - 1, 4)} flashColor={col} impact={impactAt(at - 1)} shake={shake(F, at - 1, { amp: 12, dur: 9, seed: who })} punch={punchIn(F, fps, at - 1, 0.06, 8)}>
          {castle(P, o > 0.5 ? col : GREEN)}
          <Sigil at={[0, 0.3]} size={1.25} color={o > 0.5 ? col : GREEN} spin={F * 0.035} k={0.7 + 0.3 * after} />
          <Wisps at={[0, 0.3]} n={4} R={1.5} h={1.7} grow={after} color={col} spin={F * 0.06} r={0.05} />
          {o > 0.5 ? <Crackle seed={f2} at={[-0.72, 1.5, 0.3]} color={col} /> : null}
          {o > 0.5 ? <Crackle seed={f2 + 9} at={[0.72, 1.5, 0.3]} color={col} /> : null}
          <Burst frame={f2} fps={fps} start={at - 1} at={[0, 2.1, 0.1]} size={1.1} color={col} />
          {glowLight([0, 1.0, 1.6], o > 0.5 ? col : GREEN, o > 0.5 ? 0.6 + 0.4 * after + 0.8 * hit(at - 1, 5) : 0.25 + 0.5 * charge)}
          <Halo at={[0, 1.2, 0.3]} R={1.15} color={col} spin={F * 0.09} k={after} />
          <Shock frame={F} start={at - 1} at={[0, 0.3]} size={5} color={col} />
          <Baked sim={SIMS.shards} frame={F - (at - 1)} kind="shard" at={[0, 0, 0.5]} colors={[col, "#8D94AE", "#FFFFFF"]} outline={0.025} size={0.7} />
          {WT(who, [0, 0, 0.3], { reveal: o, glow: o > 0.5 ? 0.75 + 0.25 * beat : 0.35 + 0.65 * charge, glowColor: o > 0.5 ? col : GREEN, armL: arm, armR: arm })}
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.36} seed={f2} color={col} inner={640} count={20} thickness={1.3} opacity={0.6 * hit(at - 1, 7)} />
        {tag(no, w * 0.24, h * 0.12, from + 8, 92, GREEN, at - 2)}
        {tag(name, w * 0.5, h * 0.115, at, name.length > 8 ? 96 : 130, col)}
        <WordCaptions words={words} end={to} emphasis={emphasis} y={CAP_Y} highlight={col} />
      </>
    );
  };

  // ============================================================ the VisionQuest scene
  const mountain = (pal: ComicPalette) => (
    <>
      <SunRig from={[6, 8, 4]} color="#F0E6FF" intensity={1.12} sky="#7C6CF0" bounce="#D05A70" fill={0.3} rim={GREEN} rimFrom={[7, 4, -6]} rimIntensity={1.0} target={[0, 0, 0]} />
      {shafts("#E8DCFF", [1.6, 6.5, -4.2])}
      <mesh geometry={plane} material={getFlatMaterial(pal.sky, 0.78)} position={[0, 10, -46]} scale={[180, 100, 1]} />
      <mesh geometry={plane} material={getFlatMaterial(pal.skyGlow, 0.9)} position={[0, -1, -45.5]} scale={[180, 18, 1]} />
      <group position={[5.5, 15, -40]}>
        <InkShape pts={ellipse(0, 0, 3.4, 3.4, 36)} fill={pal.moon} ink={0.14} seed="moon2" />
      </group>
      <ToonMesh shape="cone" args={[11, 24, 6]} color={pal.far} outlineWidth={0.11} boil={boil} position={[-7, 6, -26]} rotation={[0, 0.5, 0]} />
      <ToonMesh shape="cone" args={[9, 17, 6]} color={pal.far} outlineWidth={0.11} boil={boil} position={[8, 3, -22]} rotation={[0, 0.2, 0]} />
      <ToonMesh shape="cone" args={[7, 12, 6]} color={pal.stoneDark} outlineWidth={0.09} boil={boil} position={[1, 1.5, -15]} rotation={[0, 0.9, 0]} />
      <ToonMesh shape="box" args={[44, 0.6, 34]} color={pal.stone} outlineWidth={0.05} boil={boil} position={[0, -0.3, -6]} />
      {/* broken walls and slabs of the fallen fortress */}
      {(
        [
          [-4.2, 1.6, -4.5, 2.2, 3.4, 0.8, 0.2, 0.12],
          [4.6, 1.1, -5.5, 3.0, 2.4, 0.9, -0.3, -0.1],
          [-2.4, 0.5, -7.5, 4.0, 1.2, 1.0, 0.5, 0.05],
          [3.4, 0.4, -2.6, 1.6, 0.9, 1.2, 0.8, 0.2],
          [-4.6, 0.35, -0.8, 1.4, 0.8, 1.0, -0.4, -0.15],
          [0.6, 2.4, -9.5, 1.4, 5.0, 1.4, 0.1, 0.06],
        ] as number[][]
      ).map(([x, y, z, sx, sy, sz, ry, rz], i) => (
        <ToonMesh key={i} shape="box" args={[sx, sy, sz]} color={i % 2 ? pal.stoneDark : pal.stone} outlineWidth={0.05} boil={boil} position={[x, y, z]} rotation={[0, ry, rz]} />
      ))}
      <Embers frame={F} fps={fps} count={26} color="#FF5A6A" area={[8, 5, 8]} center={[0, 0]} size={0.055} seed="rub" />
    </>
  );
  const sceneA = () => {
    const p = u(C.scene, C.your);
    const enter = spr(F, fps, C.scene + 10, { damping: 16, stiffness: 90, mass: 0.8 });
    const raise = spr(F, fps, C.lifts - 3, { damping: 11, stiffness: 130, mass: 0.6 });
    const lift = 1 - (1 - clamp01((F - C.lifts) / 30)) ** 3;
    const up = u(C.off, C.off + 20);
    const cam = orb([0.3, 0, 0], lerp(20, -12, p), lerp(8.0, 7.2, p), lerp(1.3, 2.7, p), lerp(1.1, 2.2, p), 50, lerp(2, -1, p));
    const pal = rubblePalette;
    return (
      <>
        <ComicStage {...stageOf(pal)} camera={cam} flash={0.6 * hit(C.lifts, 5)} flashColor={GREEN} shake={addShake(shake(F, C.lifts, { amp: 14, dur: 16, seed: "lift" }), shake(F, C.scene + 12, { amp: 4, dur: 30, seed: "rumble" }))} punch={punchIn(F, fps, C.lifts, 0.05, 8)}>
          {mountain(pal)}
          {/* Wanda, pinned under the rubble, then rising */}
          <group position={[lerp(-1.2, -0.8, up), 0.3 * (1 - up) + 0.5 * Math.sin(up * Math.PI), 0.3]} rotation={[0, 0, (-Math.PI / 2) * (1 - up)]}>
            <group>{WT("wanda", [0, 0, 0], { reveal: 1, shadow: false, glow: 0.4 + 0.6 * up, armL: 8 + 40 * up, armR: 8 + 40 * up })}</group>
          </group>
          <Shock frame={F} start={C.lifts} at={[0.1, 0.3]} size={6} color={GREEN} />
          {glowLight([0.1, 0.8, 1.4], MAG.wanda, 0.5 * (1 - lift) + 0.6 * up)}
          {glowLight([1.9, 3.2, 0.2], GREEN, raise, 9)}
          <Halo at={[-0.8, 1.6, 0.3]} R={1.0} color={MAG.wanda} spin={F * 0.09} k={up} />
          <Sigil at={[-0.8, 0.3]} size={1.3} color={MAG.wanda} spin={F * 0.03} k={up} />
          {lift < 0.5 ? <Crackle seed={f2} at={[0.1, 0.9, 0.9]} r={1.0} n={4} color={MAG.wanda} /> : null}
          <Baked sim={SIMS.rubble} frame={F - C.scene} kind="rock" colors={[pal.stone, pal.stoneDark, "#C4C0E0"]} outline={0.045} hideAfter={false} boil={boil} />
          {lift > 0.05
            ? [1, 5, 9, 13].map((i) => {
                const row = SIMS.rubble.t[Math.min(SIMS.rubble.frames - 1, F - C.scene)];
                return <Bolt3D key={i} seed={`${f2}-rk${i}`} from={[2.15, 3.0, -0.9]} to={[row[i * 7], row[i * 7 + 1], row[i * 7 + 2]]} color={GREEN} radius={0.03} segments={7} jag={0.08} outlineWidth={0.014} />;
              })
            : null}
          <group position={[lerp(6, 1.4, enter), 0, -1.0]}>{DM({ scale: 1.25, armR: 12 + 118 * raise, foreR: 6 + 20 * raise, armL: 10, magic: raise, eyeGlow: 0.6 + 0.4 * raise, wind: 0.4 * (1 - enter) + 0.3 * hit(C.lifts, 9), name: "doomA" })}</group>
        </ComicStage>
        {tag("VISIONQUEST END SCENE", w * 0.5, h * 0.105, C.scene + 10, 62, MAG.wanda, C.lifts - 2)}
        <ActionWord text="LIFT!" x={w * 0.3} y={h * 0.2} start={C.lifts + 1} duration={30} size={150} rotate={-8} color={GREEN} shadow={INK} stroke="#FFFFFF" />
        <WordCaptions words={W("scene", 0, 10)} end={C.your} emphasis={["doom", "mountain", "wanda"]} y={CAP_Y} highlight={GREEN} />
      </>
    );
  };
  const sceneB = () => {
    const p = u(C.your, C.two);
    const grab = spr(F, fps, C.mine - 2, { damping: 9, stiffness: 200, mass: 0.5 });
    const pal = rubblePalette;
    const hand: V3 = [0.95, 2.95, 0.15];
    const cam: CameraShot = { position: [lerp(-0.9, -0.3, p), lerp(0.9, 1.1, p), lerp(4.3, 3.7, p)], lookAt: [0.3, 2.2, 0], fov: 46, roll: lerp(-4, -1, p) };
    return (
      <>
        <ComicStage {...stageOf(pal)} camera={cam} flash={0.8 * hit(C.mine, 5)} flashColor={GREEN} impact={impactAt(C.mine)} shake={shake(F, C.mine, { amp: 16, dur: 11, seed: "mine" })} punch={punchIn(F, fps, C.mine, 0.07, 9)}>
          {mountain(pal)}
          {/* her power streaming into his hand */}
          {[0, 1, 2].map((i) => (
            <Bolt3D key={i} seed={`${f2}-st${i}`} from={[1.7 + i * 0.35, 0.1 + i * 0.3, 2.8]} to={hand} color={MAG.wanda} radius={0.045 - i * 0.008} segments={9} jag={0.035} outlineWidth={0.02} />
          ))}
          {glowLight([hand[0] + 0.2, hand[1], hand[2] + 1.0], MAG.wanda, 0.7 + 0.5 * grab, 8)}
          {glowLight([-2.5, 1.2, 1.5], GREEN, 0.35, 8)}
          <Halo at={hand} R={0.55} color={MAG.wanda} spin={F * 0.14} k={0.6 + 0.4 * grab} n={2} />
          {glowOrb([hand[0], hand[1], hand[2] + 0.2], 0.2 + 0.16 * grab + 0.03 * Math.sin(F * 0.5), MAG.wanda, "pw")}
          {DM({ scale: 1.3, armR: 128, foreR: 24, armL: 14, magic: 0.5, eyeGlow: clamp01(0.45 + amp * 1.2 + 0.4 * grab), head: -3, wind: 0.5 + 0.3 * hit(C.mine, 8), name: "doomB" })}
        </ComicStage>
        <SpeedLines cx={0.6} cy={0.3} seed={f2} color={MAG.wanda} inner={620} count={20} thickness={1.3} opacity={0.25 + 0.55 * hit(C.mine, 7)} />
        <WordCaptions words={W("scene", 10)} end={C.two} emphasis={["power", "mine"]} y={CAP_Y} highlight={GREEN} size={118} />
      </>
    );
  };

  // ============================================================ Hela
  const helaB = () => {
    const p = u(C.doom2, C.and2);
    const fire = u(C.hell - 2, C.hell + 22);
    const raise = spr(F, fps, C.hell - 3, { damping: 11, stiffness: 140, mass: 0.6 });
    const cam = orb([0, 0, 0], lerp(18, -12, p), lerp(6.6, 5.4, p), lerp(2.8, 1.2, p), lerp(1.8, 2.2, p), 44, lerp(2, -2, p));
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.7 * hit(C.hell, 5)} flashColor={MAG.hela} impact={impactAt(C.hell)} shake={shake(F, C.hell, { amp: 13, dur: 12, seed: "hell" })} punch={punchIn(F, fps, C.hell, 0.05, 8)}>
          {castle(P, MAG.hela)}
          <Sigil at={[0, 0]} size={2.6} color={MAG.hela} spin={-F * 0.03} k={fire} />
          <Shock frame={F} start={C.hell} at={[0, 0]} size={6} color={MAG.hela} />
          {glowLight([0, 0.6, 1.6], MAG.hela, 0.3 + fire, 10)}
          {glowLight([0, 3.5, -2.5], MAG.hela, fire * 0.8, 10)}
          <Baked sim={SIMS.blast} frame={F - C.hell} kind="rock" colors={[P.stone, P.stoneDark, MAG.hela]} />
          <Wisps at={[0, -0.6]} n={8} R={2.7} h={4.6} grow={fire} color={MAG.hela} spin={F * 0.05} r={0.06} />
          {DM({ scale: 1.3, armR: 10 + 85 * raise, armL: 10 + 85 * raise, foreR: 30 * raise, foreL: 30 * raise, magic: raise, eyeGlow: clamp01(0.5 + amp * 1.2), wind: 0.3 + 0.4 * hit(C.hell, 9), name: "doomH" })}
        </ComicStage>
        {tag("HELL ANSWERS TO DOOM", w * 0.5, h * 0.11, C.hell + 2, 70, MAG.hela)}
        <WordCaptions words={W("hela", 3, 9)} end={C.and2} emphasis={["hell", "him"]} y={CAP_Y} highlight={MAG.hela} />
      </>
    );
  };
  // Hela's dead soldiers: where each one climbs out of the floor, and when.
  const MINIONS = useMemo(
    () =>
      (
        [
          [-1.5, -0.5, 0], [1.5, -0.5, 3], [-2.6, 0.5, 6], [2.6, 0.5, 8], [-0.9, -1.9, 5], [0.9, -1.9, 9],
          [-2.4, -1.7, 11], [2.4, -1.7, 13], [0, -3.0, 12], [-3.6, -0.9, 15], [3.6, -0.9, 16], [-1.6, -3.3, 17], [1.6, -3.3, 18],
        ] as number[][]
      ).map(([x, z, at], i) => ({ x, z, at, s: 0.8 + random(`mn-s-${i}`) * 0.25, sword: i % 2 === 0, flip: x > 0 ? -1 : 1 })),
    [],
  );
  const BODY = smooth([[-0.5, 0], [-0.3, 0.12], [-0.1, 0.0], [0.12, 0.13], [0.34, 0.0], [0.52, 0.1], [0.46, 0.9], [0.56, 1.42], [0.3, 1.62], [-0.3, 1.62], [-0.56, 1.42], [-0.46, 0.9]], 2);
  const SKULL = smooth([[-0.2, 1.62], [-0.25, 1.9], [-0.17, 2.12], [0, 2.2], [0.17, 2.12], [0.25, 1.9], [0.2, 1.62], [0.1, 1.5], [-0.1, 1.5]], 2);
  const minion = (m: (typeof MINIONS)[number], i: number, start: number) => {
    const g = spr(F, fps, start + m.at, { damping: 13, stiffness: 120, mass: 0.6 });
    if (g < 0.02) return null;
    const eye = 0.75 + 0.25 * Math.sin(f2 * 0.5 + i * 2.3);
    const lurch = Math.sin(f2 * 0.16 + i * 1.9) * 0.05;
    const arm = lerp(-20, 35, g) + Math.sin(f2 * 0.2 + i) * 6;
    return (
      <group key={i} position={[m.x, lerp(-2.4, 0, g) * m.s, m.z]} rotation={[0, 0, lurch]} scale={[m.s * m.flip, m.s, m.s]}>
        {/* sword arm */}
        <group position={[0.42, 1.4, -0.01]} rotation={[0, 0, (-arm * Math.PI) / 180]}>
          <InkShape pts={[[-0.08, 0.05], [0.08, 0.05], [0.1, -0.7], [-0.06, -0.7]]} fill="#1E4A3C" ink={0.03} seed={`ma${i}`} boil={boil} />
          {m.sword ? <InkShape pts={[[-0.03, -0.62], [0.05, -0.62], [0.42, -1.75], [0.3, -1.7]]} fill="#0E1F1A" ink={0.03} z={-0.004} seed={`ms${i}`} /> : null}
          {m.sword ? <InkShape pts={[[0.01, -0.7], [0.03, -0.7], [0.36, -1.66], [0.33, -1.64]]} fill={MAG.hela} ink={0} z={0.002} /> : null}
        </group>
        <InkShape pts={BODY} fill="#16382E" ink={0.035} z={0.004} seed={`mb${i}`} boil={boil} />
        <InkShape pts={smooth([[0.1, 0.1], [0.5, 0.1], [0.45, 0.9], [0.54, 1.4], [0.3, 1.58], [0.22, 1.0]], 1)} fill="#0E241E" ink={0} z={0.006} />
        {[-0.22, 0, 0.22].map((x) => (
          <Ribbon key={x} pts={[[x - 0.12, 1.05 + Math.abs(x) * 0.3], [x, 1.0 + Math.abs(x) * 0.3], [x + 0.12, 1.05 + Math.abs(x) * 0.3]]} width={0.022} color="#3E8A6A" z={0.008} seed={`mr${i}${x}`} />
        ))}
        <InkShape pts={SKULL} fill="#C9D6C2" ink={0.03} z={0.01} seed={`mh${i}`} boil={boil} />
        <InkShape pts={smooth([[-0.27, 1.92], [-0.2, 2.16], [0, 2.26], [0.2, 2.16], [0.27, 1.92], [0.12, 2.0], [0, 1.96], [-0.12, 2.0]], 1)} fill="#12241E" ink={0.03} z={0.012} seed={`mk${i}`} />
        {[-1, 1].map((sd) => (
          <InkShape key={sd} pts={[[sd * 0.2, 2.12], [sd * 0.5, 2.5], [sd * 0.3, 2.04]]} fill="#12241E" ink={0.028} z={0.011} seed={`mhn${i}${sd}`} />
        ))}
        {[-1, 1].map((sd) => (
          <React.Fragment key={sd}>
            <InkShape pts={ellipse(sd * 0.095, 1.84, 0.075, 0.07, 10)} fill="#0A1410" ink={0} z={0.014} />
            <InkShape pts={starburst(sd * 0.095, 1.84, 0.05 * eye, 0.11 * eye, 7, `me${i}${sd}${f2}`)} fill={MAG.hela} ink={0} z={0.016} />
            <InkShape pts={ellipse(sd * 0.095, 1.84, 0.028, 0.028, 8)} fill="#FFFFFF" ink={0} z={0.018} />
          </React.Fragment>
        ))}
        <InkShape pts={[[-0.1, 1.62], [-0.07, 1.72], [-0.03, 1.63], [0, 1.72], [0.03, 1.63], [0.07, 1.72], [0.1, 1.62], [0.08, 1.54], [-0.08, 1.54]]} fill="#0A1410" ink={0} z={0.014} />
      </group>
    );
  };
  const helaC = () => {
    const p = u(C.and2, C.three_);
    const raise = spr(F, fps, C.controls - 3, { damping: 11, stiffness: 140, mass: 0.6 });
    const cam = orb([0, 0, -0.6], lerp(-22, 16, p), lerp(4.8, 6.0, p), lerp(1.4, 3.2, p), lerp(1.9, 1.6, p), 50, lerp(-2, 1.5, p));
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.7 * hit(C.underworld, 5)} flashColor={MAG.hela} shake={addShake(shake(F, C.controls, { amp: 8, dur: 16, seed: "sp" }), shake(F, C.underworld, { amp: 15, dur: 12, seed: "uw" }))} punch={punchIn(F, fps, C.underworld, 0.05, 8)}>
          {castle(P, MAG.hela)}
          <Sigil at={[0, 0]} size={3.4} color={MAG.hela} spin={F * 0.025} k={raise} />
          <Shock frame={F} start={C.underworld} at={[0, 0]} size={7} color={MAG.hela} />
          {glowLight([0, 0.8, 1.5], MAG.hela, 0.4 + 0.7 * raise, 10)}
          {glowLight([0, 3.2, -2.2], MAG.hela, 0.7 * raise, 10)}
          <Halo at={[0, 1.6, 0]} R={1.25} color={MAG.hela} spin={F * 0.09} k={raise} />
          {raise > 0.05
            ? [0, 1, 2, 3, 4].map((i) => {
                const a = (i / 5) * Math.PI * 2 + F * 0.05;
                return (
                  <group key={i} position={[Math.cos(a) * 2.3, lerp(-0.5, 2.9 + 0.5 * Math.sin(i * 2.1), raise) + 0.12 * Math.sin(F * 0.12 + i), -Math.abs(Math.sin(a)) * 1.8 - 0.5]} rotation={[0, Math.PI / 2 - a + 0.4 * Math.sin(F * 0.08 + i), 0]}>
                    <ToonMesh geometry={prop("skull")} color="#D5E0C8" outlineWidth={0.03} scale={0.24} />
                    {[-1, 1].map((s) => (
                      <mesh key={s} geometry={sphere} material={getFlatMaterial(MAG.hela, 1)} position={[s * 0.09, 0.03, 0.16]} scale={0.045} />
                    ))}
                  </group>
                );
              })
            : null}
          {MINIONS.map((m, i) => (
            <React.Fragment key={i}>
              <Sigil at={[m.x, m.z]} size={0.6} color={MAG.hela} spin={F * 0.04 + i} k={clamp01((F - (C.controls - 6 + m.at)) / 6)} />
              {minion(m, i, C.controls - 4)}
            </React.Fragment>
          ))}
          <Crackle seed={f2} at={[-0.9, 2.2, 0]} color={MAG.hela} />
          <Crackle seed={f2 + 5} at={[0.9, 2.2, 0]} color={MAG.hela} />
          {WT("hela", [0, 0, 0], { reveal: 1, glow: 1, armL: 20 + 95 * raise, armR: 20 + 95 * raise })}
        </ComicStage>
        {tag("ARMY OF THE DEAD", w * 0.5, h * 0.105, C.underworld, 62, MAG.hela)}
        <WordCaptions words={W("hela", 9)} end={C.three_} emphasis={["underworld"]} y={CAP_Y} highlight={MAG.hela} />
      </>
    );
  };

  // ============================================================ Clea and the Dark Dimension
  const BLOBS = useMemo(
    () =>
      Array.from({ length: 20 }, (_, i) => {
        const r = (k: string) => random(`bl-${k}-${i}`);
        const side = i % 2 ? 1 : -1;
        return { x: side * (1.6 + r("x") * 7), y: -1 + r("y") * 10, z: -3 - r("z") * 22, s: 0.3 + r("s") * 1.3, c: ["#FF4FA0", "#35E0C8", "#FFB03C", "#8A5CFF"][i % 4], ph: r("p") * 6 };
      }),
    [],
  );
  const cleaB = () => {
    const p = u(C.sorc, C.threeW);
    const pal = darkPalette;
    const col = MAG.clea;
    const cast = spr(F, fps, C.dark - 3, { damping: 11, stiffness: 140, mass: 0.6 });
    const open = spr(F, fps, C.doctor - 2, { damping: 12, stiffness: 120, mass: 0.7 });
    const step = spr(F, fps, C.doctor + 8, { damping: 14, stiffness: 110, mass: 0.7 });
    const PC: V3 = [1.35, 1.75, -0.9];
    const cam = orb([0.5, 0, 0], lerp(-20, 16, p), lerp(6.4, 5.6, p), lerp(2.6, 1.6, p), 1.8, 46, lerp(-2, 1, p));
    return (
      <>
        <ComicStage {...stageOf(pal)} camera={cam} flash={0.6 * hit(C.dark, 5) + 0.6 * hit(C.doctor, 5)} flashColor={F >= C.doctor ? "#FFB03C" : col} shake={shake(F, C.doctor, { amp: 9, dur: 9, seed: "portal" })} punch={punchIn(F, fps, C.dark, 0.05, 8)}>
          <SunRig from={[-6, 8, 5]} color="#FFD8F6" intensity={1.1} sky="#B06CF0" bounce="#2FC8B4" fill={0.34} rim="#FF4FA0" rimFrom={[6, 4, -9]} rimIntensity={1.0} target={[0, 0, 0]} />
          {shafts("#FF9AE0", [-3.0, 6.5, -3.6])}
          {glowLight([-0.4, 0.8, 1.6], col, 0.3 + 0.6 * cast)}
          {glowLight([PC[0], PC[1], PC[2] + 1.2], "#FFB03C", open * 1.1, 8)}
          <mesh geometry={plane} material={getFlatMaterial(pal.sky, 0.78)} position={[0, 10, -46]} scale={[180, 100, 1]} />
          <mesh geometry={plane} material={getFlatMaterial(pal.skyGlow, 0.9)} position={[0, 2, -45.5]} scale={[180, 14, 1]} />
          {BLOBS.map((b, i) => (
            <ToonMesh key={i} shape="sphere" args={[b.s, 14, 10]} color={b.c} outlineWidth={0.03 + b.s * 0.03} boil={boil} position={[b.x, b.y + Math.sin(F * 0.03 + b.ph) * 0.4, b.z]} />
          ))}
          {[0, 1, 2, 3].map((i) => {
            const pts: V3[] = Array.from({ length: 12 }, (_, k) => {
              const t = k / 11;
              return [(i % 2 ? 1 : -1) * (3 + i * 1.5 + Math.sin(t * 5 + i + F * 0.02) * 1.6), -2 + t * 14, -8 - i * 4 + Math.cos(t * 4 + i) * 2] as V3;
            });
            return <InkTube key={i} pts={pts} radius={(t) => 0.35 * (1 - t) + 0.05} color={["#35E0C8", "#FF4FA0", "#FFB03C", "#8A5CFF"][i]} outlineWidth={0.06} />;
          })}
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <ToonMesh key={`fr${i}`} geometry={prop(`rock${i}` as PropName)} color={i % 2 ? pal.stone : pal.stoneDark} outlineWidth={0.045} boil={boil} position={[(i % 2 ? 1 : -1) * (2.4 + i * 0.5), 0.5 + i * 0.9 + 0.3 * Math.sin(F * 0.04 + i), -2.5 - i * 1.3]} rotation={[F * 0.01 + i, F * 0.013 * (i % 2 ? 1 : -1), i]} scale={0.5 + (i % 3) * 0.25} />
          ))}
          {/* the floating rock she stands on */}
          <ToonMesh shape="cylinder" args={[2.9, 1.7, 1.0, 9]} color={pal.stone} outlineWidth={0.05} boil={boil} position={[0.5, -0.5, -0.2]} />
          <ToonMesh shape="cone" args={[1.7, 2.6, 9]} color={pal.stoneDark} outlineWidth={0.05} boil={boil} position={[0.5, -2.3, -0.2]} rotation={[Math.PI, 0, 0]} />
          <Sigil at={[-0.4, 0.2]} size={1.2} color={col} spin={F * 0.035} k={cast} />
          <Halo at={[-0.4, 1.5, 0.2]} R={1.1} color={col} spin={F * 0.09} k={cast} />
          <Baked sim={SIMS.shards} frame={F - (C.doctor - 1)} kind="shard" at={[PC[0], -0.3, PC[2] + 0.4]} colors={["#FFB03C", "#FFF0B0"]} outline={0.025} size={0.7} />
          <Wisps at={[-0.4, 0.2]} n={4} R={1.4} h={1.6} grow={cast} color={col} spin={F * 0.06} r={0.05} />
          {/* the portal, and who walks out of it */}
          {open > 0.03 ? (
            <group position={PC}>
              <InkShape pts={ellipse(0, 0, 1.25 * open, 1.5 * open, 30)} fill="#2A2F7A" ink={0} z={-0.03} />
              <InkShape pts={ellipse(0, 0.1, 0.8 * open, 1.0 * open, 24)} fill="#4A56C0" ink={0} z={-0.02} />
              {Array.from({ length: 34 }, (_, i) => {
                const a = (i / 34) * Math.PI * 2 + F * 0.16;
                const rr = 1 + 0.07 * Math.sin(i * 7 + F * 0.4);
                const len = 0.18 + 0.2 * random(`pk-${i}-${f2}`);
                return (
                  <mesh key={i} geometry={plane} material={getFlatMaterial(i % 3 ? "#FFB03C" : "#FFF0B0", 1)} position={[Math.cos(a) * 1.3 * open * rr, Math.sin(a) * 1.55 * open * rr, 0.02]} rotation={[0, 0, a + Math.PI / 2 - 0.5]} scale={[len, 0.055, 1]} />
                );
              })}
              <Ribbon pts={ellipse(0, 0, 1.28 * open, 1.53 * open, 30)} closed width={0.07} color="#FFB03C" seed={`pr-${f2}`} boil={f2} boilAmp={0.02} />
            </group>
          ) : null}
          {step > 0.03 ? (
            <group position={[PC[0] - 0.05, 0, PC[2] + 0.05 + 0.5 * step]} scale={0.86 + 0.14 * step}>
              <Strange scale={0.9} armL={10 + 8 * step} armR={12 + 62 * step} glow={step} spin={f2} wind={0.5 * (1 - step) + 0.3 * Math.sin(f2 * 0.1)} boil={boil} shadowColor={pal.shadow} />
            </group>
          ) : null}
          {WT("clea", [-0.4, 0, 0.2], { reveal: 1, glow: 0.5 + 0.5 * cast, armL: 12 + 50 * cast, armR: 12 + 70 * cast + 20 * open })}
          <Embers frame={F} fps={fps} count={30} color="#FF9AE0" area={[8, 6, 9]} center={[0, 0]} size={0.06} seed="dd" />
        </ComicStage>
        {tag("THE DARK DIMENSION", w * 0.5, h * 0.105, C.dark, 72, "#FF4FA0", C.doctor - 2)}
        {tag("DR. STRANGE'S PARTNER", w * 0.5, h * 0.105, C.doctor + 6, 64, "#FFB03C")}
        <WordCaptions words={W("clea", 3)} end={C.threeW} emphasis={["dark", "dimension", "strange's", "partner"]} y={CAP_Y} highlight={col} />
      </>
    );
  };

  // ============================================================ three witches, one master
  const threeShot = () => {
    const p = u(C.threeW, C.so);
    const tilt = u(C.all - 6, C.all + 20);
    const lit = [C.kinds - 2, C.kinds + 7, C.magic + 2].map((t) => spr(F, fps, t, { damping: 11, stiffness: 160, mass: 0.5 }));
    const rise = spr(F, fps, C.all - 4, { damping: 17, stiffness: 55, mass: 1 });
    const ctrl = clamp01((F - (C.control - 3)) / 8);
    const snap = 1 - (1 - ctrl) ** 2;
    const cam: CameraShot = { position: [lerp(-0.5, 0.35, p), lerp(1.7, 1.25, tilt), lerp(6.6, 6.75, tilt)], lookAt: [0, lerp(1.75, 3.5, tilt), 0], fov: lerp(50, 62, tilt), roll: lerp(-1.5, 1, p) };
    const DOOMPOS: V3 = [0, lerp(-11, -0.9, rise), -5.2];
    const DS = 4.3;
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.3 * hit(C.kinds - 2, 4) + 0.3 * hit(C.kinds + 7, 4) + 0.3 * hit(C.magic + 2, 4) + 0.9 * hit(C.control, 5)} flashColor={F >= C.control - 1 ? GREEN : "#FFFFFF"} impact={impactAt(C.control)} shake={addShake(shake(F, C.all, { amp: 6, dur: 26, seed: "rise" }), shake(F, C.control, { amp: 18, dur: 12, seed: "ctrl" }))} punch={punchIn(F, fps, C.control, 0.06, 9)}>
          {castle()}
          <Shock frame={F} start={C.control} at={[0, 0]} size={8} color={GREEN} />
          {WHO.map((who, i) => glowLight([XW[i], 0.6, ZW[i] + 0.9], mixHex(MAG[who], GREEN, snap), lit[i] * 0.7, 5))}
          {glowLight([0, 4.5, -4], GREEN, rise * 0.8 + snap, 14)}
          {thumb ? null : <Baked sim={SIMS.blast} frame={F - C.control} kind="rock" at={[0, 0, -1.4]} size={0.7} colors={[P.stone, P.stoneDark, GREEN]} />}
          {thumb ? null : <Baked sim={SIMS.shards} frame={F - C.control} kind="shard" at={[0, 0.2, 1.2]} colors={[GREEN, "#8D94AE"]} outline={0.025} size={0.7} />}
          {rise > 0.01 ? <group position={DOOMPOS}>{DM({ scale: DS, armR: 70, armL: 70, foreR: 40, foreL: 40, eyeGlow: 1, magic: snap, wind: 0.4, shadow: false, name: "doomBig" })}</group> : null}
          {WHO.map((who, i) => {
            const col = mixHex(MAG[who], GREEN, snap);
            const head: V3 = [XW[i], 2.75, ZW[i]];
            return (
              <React.Fragment key={who}>
                <Sigil at={[XW[i], ZW[i]]} size={0.85} color={col} spin={F * 0.03 * (i === 1 ? -1 : 1)} k={lit[i]} />
                <Halo at={[XW[i], 1.45, ZW[i]]} R={0.8} color={col} spin={F * 0.1 + i * 2} k={lit[i]} n={2} />
                {snap > 0.05 ? <Bolt3D seed={`${f2}-str${i}`} from={[[-2.5, 0, 2.5][i], DOOMPOS[1] + [8.6, 7.6, 8.6][i], -5.0]} to={head} color={GREEN} radius={0.035} segments={8} jag={0.03} outlineWidth={0.015} /> : null}
                {WT(who, [XW[i], 0, ZW[i]], { reveal: 1 - snap, glow: Math.max(lit[i], snap), glowColor: col, armL: 8 + 46 * lit[i] * (1 - snap), armR: 8 + 46 * lit[i] * (1 - snap) })}
              </React.Fragment>
            );
          })}
        </ComicStage>
        {thumb ? (
          <>
            {thumb.split("|").map((line, i) => (
              // first word on the left, second on the right, the last one big in the centre: all in the gap between Doom's mask and the witches
              <ActionWord key={i} text={line} x={w * [0.2, 0.8, 0.5][i % 3]} y={h * [0.415, 0.415, 0.465][i % 3]} start={-40} size={[150, 150, 190][i % 3]} rotate={[-9, 9, -3][i % 3]} color={i === 2 ? GREEN : "#FFFFFF"} shadow={INK} stroke={i === 2 ? "#FFFFFF" : undefined} />
            ))}          </>
        ) : (
          <>
            <SpeedLines cx={0.5} cy={0.3} seed={f2} color={GREEN} inner={700} count={20} thickness={1.3} opacity={0.65 * hit(C.control, 8)} />
            <ActionWord text="CONTROL" x={w * 0.5} y={h * 0.36} start={C.control} size={150} rotate={-5} color={GREEN} shadow={INK} stroke="#FFFFFF" />
            <WordCaptions words={W("three")} end={C.so} emphasis={["three", "magic", "doom's", "control"]} y={CAP_Y} highlight={GREEN} />
          </>
        )}
      </>
    );
  };

  // ============================================================ the question
  const endShot = () => {
    const p = u(C.so, C.end);
    const pulse = 0.55 + 0.45 * beat + 0.4 * hit(C.masks, 6);
    const cam: CameraShot = { position: [lerp(0.4, -0.2, p), lerp(1.7, 1.85, p), lerp(6.9, 5.7, p)], lookAt: [0, lerp(1.7, 1.95, p), 0], fov: 50, roll: lerp(1.5, -1, p) };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.4 * hit(C.so, 4) + 0.5 * hit(C.masks, 4)} flashColor={GREEN} punch={punchIn(F, fps, C.masks, 0.05, 8)} shake={shake(F, C.masks, { amp: 8, dur: 8, seed: "mk" })}>
          {castle()}
          {WHO.map((who, i) => (
            <React.Fragment key={who}>
              <Sigil at={[XW[i], ZW[i]]} size={0.85} color={GREEN} spin={F * 0.03 * (i === 1 ? -1 : 1)} />
              {glowLight([XW[i], 0.5, ZW[i] + 0.9], GREEN, 0.3 + 0.4 * clamp01(pulse), 5)}
              {WT(who, [XW[i], 0, ZW[i]], { glow: clamp01(pulse), glowColor: GREEN })}
            </React.Fragment>
          ))}
        </ComicStage>
        {WHO.map((_, i) => (
          <ActionWord key={i} text="?" x={w * [0.2, 0.5, 0.8][i]} y={h * [0.2, 0.12, 0.2][i]} start={C.masks - 8 + i * 4} size={170} rotate={[-10, 0, 10][i]} color="#FFFFFF" shadow={RED_ACCENT} />
        ))}
        <Caption lines={["WHO'S UNDER", "*THE MASKS?*"]} start={C.so + 2} y={0.76} size={118} highlight={GREEN} />
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hook },
    { from: C.one, push: "up", render: reveal("wanda", C.one, C.scene, C.scarlet, "NO. 1", "SCARLET WITCH", W("wanda"), false, ["confirmed", "scarlet", "witch"]) },
    { from: C.scene, push: "left", render: sceneA },
    { from: C.your, render: sceneB },
    { from: C.two, push: "left", render: reveal("hela", C.two, C.doom2, C.hela, "NO. 2", "HELA", W("hela", 0, 3), true, ["hela"]) },
    { from: C.doom2, render: helaB },
    { from: C.and2, render: helaC },
    { from: C.three_, push: "left", render: reveal("clea", C.three_, C.sorc, C.clea, "NO. 3", "CLEA", W("clea", 0, 3), false, ["clea"]) },
    { from: C.sorc, render: cleaB },
    { from: C.threeW, push: "up", render: threeShot },
    { from: C.so, render: endShot },
  ];
  const PUSH = 10;
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const vec = (d: Dir): [number, number] => (d === "left" ? [-1, 0] : d === "right" ? [1, 0] : d === "up" ? [0, -1] : [0, 1]);
  const GUT = 26;

  return (
    <AbsoluteFill style={{ background: "#FFFFFF", fontFamily: COMIC_FONT }}>
      {thumb ? <AbsoluteFill>{threeShot()}</AbsoluteFill> : null}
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
      {/* the grade: a soft key from the upper left and darker corners, so the frame has depth */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 55% at 28% 22%, rgba(255,250,235,0.26), rgba(255,250,235,0) 70%)", mixBlendMode: "soft-light", pointerEvents: "none" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 85% 75% at 50% 46%, rgba(10,6,40,0) 52%, rgba(10,6,40,0.5) 100%)", mixBlendMode: "multiply", pointerEvents: "none" }} />
      {audio && !thumb ? <Audio src={staticFile("audio/witches/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
