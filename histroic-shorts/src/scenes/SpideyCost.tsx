import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { HeroSilhouette } from "../characters/HeroSilhouette";
import { SpiderMan, SpiderManProps } from "../characters/SpiderMan";
import { CameraShot, ComicStage } from "../comic3d/ComicStage";
import { CitySet } from "../comic3d/env/CitySet";
import { InkShape, Ribbon } from "../comic3d/InkShape";
import { getFlatMaterial } from "../comic3d/materials";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { CaptionBox } from "../comic3d/overlays/CaptionBox";
import { ShockLines, SweatDrop } from "../comic3d/overlays/ComicSymbols";
import { SpeechBubble } from "../comic3d/overlays/SpeechBubble";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { INK, mixHex, RED_ACCENT, spideyPalette } from "../comic3d/palette";
import { ellipse, starburst } from "../comic3d/shapes";
import { ToonMesh } from "../comic3d/ToonMesh";
import { addShake, boilStep, CALM, clamp01, lerp, LOOSE, onTwos, punchIn, shake, smooth01, spr, squashPop } from "../comic3d/timing";
import timeline from "../data/cost.timeline.json";
import { Armchair, BareTree, Bars, Bill, Elevator, FloorLamp, Glasses, Gravestone, Ground, House, nightPalette, NightSky, PoliceCar, Room, Runner, Spider, TVFrame, WallDoor } from "./costProps";

// ------------------------------------------------------------------ timing (all from the voiceover)
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
/** Cue frames written by scripts/use_vo.py --video cost: every cut, acting beat and sound hangs off these. */
const C = timeline.cues;
export const COST_TOTAL_FRAMES = C.end;

type V3 = [number, number, number];
type Dir = "left" | "right" | "up" | "down";
const S = 1.15; // Spider-Man's size in every shot
const P = spideyPalette;
const N = nightPalette;

type Pose = Partial<Record<"armL" | "armR" | "foreL" | "foreR" | "legL" | "legR" | "kneeL" | "kneeR" | "head" | "lean", number>>;
const REST: Required<Pose> = { armL: 6, armR: 6, foreL: 5, foreR: 5, legL: 4, legR: 4, kneeL: 0, kneeR: 0, head: 0, lean: 0 };
const mixPose = (a: Pose, b: Pose, t: number): Pose => Object.fromEntries((Object.keys(REST) as (keyof Pose)[]).map((k) => [k, lerp(a[k] ?? REST[k], b[k] ?? REST[k], t)]));

/** The seven lines of the bill. Only the ones already told are printed. */
const BILL_ITEMS = ["HIS UNCLE", null, null, null, null, null, null] as (string | null)[];

// ------------------------------------------------------------------ small 3D bits used by more than one shot

/** Rain streaks at many depths. */
const Rain: React.FC<{ frame: number; count?: number }> = ({ frame, count = 80 }) => {
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  return (
    <group>
      {Array.from({ length: count }, (_, i) => {
        const r = (k: string) => random(`rain-${k}-${i}`);
        const y = 8 - ((frame * (0.5 + 0.2 * r("s")) + r("y") * 9) % 9);
        return <mesh key={i} geometry={plane} material={getFlatMaterial("#BFD0FF", 1)} position={[(r("x") - 0.5) * 16 + y * 0.12, y, -7 + r("z") * 10]} rotation={[0, 0, -0.12]} scale={[0.025, 0.45 + 0.3 * r("l"), 1]} />;
      })}
    </group>
  );
};

/** The hallway where he let the thief go. */
const Hall: React.FC<{ boil: number; closed?: number; children?: React.ReactNode; cab?: React.ReactNode }> = ({ boil, closed = 0, children, cab }) => (
  <Room w={24} d={5} h={4.8} floor="#6F7FC8" line="#5665B0" wall="#E0BE84" skirt="#B0864C" sides={false} boil={boil}>
    <WallDoor x={-6.2} z={-2.5} boil={boil} />
    <WallDoor x={-2.4} z={-2.5} boil={boil} />
    <WallDoor x={1.6} z={-2.5} boil={boil} />
    <Elevator x={6.2} z={-2.5} closed={closed} boil={boil}>
      {cab}
    </Elevator>
    {children}
  </Room>
);

const THIEF = { color: "#232A6B", cap: "#F0C040", sack: "#8A93D8" };

export const SpideyCost: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const day = { palette: P, halftone: { dotSize: 6, angle: 45, strength: 0.35 }, keyLight: [-4, 7, 6] as V3 };
  const night = { palette: N, halftone: { dotSize: 6, angle: 45, strength: 0.42 }, keyLight: [-4, 7, 6] as V3, ambient: 0.3 };
  const inside = { palette: N, halftone: { dotSize: 6, angle: 45, strength: 0.36 }, keyLight: [-3, 8, 6] as V3, ambient: 0.34, fog: false as const };
  const SM = (p: Partial<SpiderManProps>, pal = P) => <SpiderMan frame={f2} fps={fps} scale={S} shadowColor={pal.shadow} {...p} />;
  const billItems = BILL_ITEMS.map((t, i) => (i === 0 && F < C.uncle ? null : t));

  // ============================================================ HOOK
  // A: frame 0 is one thing: his mask, huge. A spider comes down on a thread and bites.
  const h1 = () => {
    const crash = 1 - (1 - clamp01(F / 8)) ** 3;
    const drift = u(8, C.got);
    const jump = spr(F, fps, C.bit - 5, { damping: 12, stiffness: 200, mass: 0.5 });
    const down = u(6, C.bit - 8);
    const pop = spr(F, fps, C.bit, { damping: 8, stiffness: 260, mass: 0.5 });
    const cam: CameraShot = { position: [0.55, 2.55, lerp(1.22, 0.98, crash) - 0.1 * drift], lookAt: [0.5, 2.6, -1], fov: 36, roll: lerp(-4, -1.5, crash) };
    const spider: V3 = [lerp(1.0, 0.36, jump), lerp(lerp(3.5, 2.72, down), 2.34, jump), -0.9];
    return (
      <>
        <ComicStage {...day} camera={cam} flash={0.5 * hit(0, 3.5) + 0.45 * hit(C.bit, 4)} punch={punchIn(F, fps, C.bit, 0.06, 8)} shake={addShake(shake(F, 0, { amp: 10, dur: 8, seed: "h0" }), shake(F, C.bit, { amp: 10, dur: 8, seed: "h1" }))}>
          <CitySet palette={P} boil={boil} frame={F} />
          {SM({ position: [0, 0, -1], eyes: F >= C.bit ? "wide" : "neutral", eyePop: 1 + 0.22 * pop, head: lerp(0, 5, pop), squash: squashPop(F, fps, C.bit, 0.05) })}
          <Spider position={spider} scale={0.62} frame={F} thread={5} />
        </ComicStage>
        <ShockLines x={w * 0.29} y={h * 0.13} start={C.bit} size={200} color="#FFFFFF" />
      </>
    );
  };

  // B: what he got. Three stamps, one pose each.
  const h2 = () => {
    const p = u(C.got, C.andBill);
    const s1 = spr(f2, fps, C.strength - 2);
    const s2 = spr(f2, fps, C.speed - 2);
    const s3 = spr(f2, fps, C.sense);
    const FLEX: Pose = { armL: 88, armR: 88, foreL: 96, foreR: 96, legL: 10, legR: 10 };
    const DASH: Pose = { armL: 46, armR: 34, foreL: 70, foreR: -40, legL: 24, legR: 30, kneeL: -38, kneeR: 34, lean: -13 };
    const SENSE: Pose = { armL: 24, armR: 24, foreL: 22, foreR: 22, head: -5 };
    const pose = mixPose(mixPose(mixPose(REST, FLEX, s1), DASH, s2), SENSE, s3);
    const cam: CameraShot = { position: [lerp(-0.25, 0.25, p), 1.95, lerp(4.2, 3.9, p)], lookAt: [0, 1.62, -1], fov: 40, roll: -1 };
    return (
      <>
        <ComicStage {...day} camera={cam} flash={0.3 * (hit(C.strength) + hit(C.speed) + hit(C.danger))} punch={punchIn(F, fps, C.danger, 0.05, 8)}>
          <CitySet palette={P} boil={boil} frame={F} />
          {SM({ position: [0, 0, -1], ...pose, eyes: F >= C.sense ? "wide" : F >= C.speed - 2 ? "squint" : "happy", squash: squashPop(F, fps, C.strength - 2, 0.06) })}
        </ComicStage>
        <ActionWord text="STRENGTH" x={w * 0.21} y={h * 0.4} start={C.strength} size={150} rotate={-8} color={P.flash} shadow={RED_ACCENT} />
        <ActionWord text="SPEED" x={w * 0.79} y={h * 0.33} start={C.speed} size={160} rotate={7} color="#FFFFFF" shadow={RED_ACCENT} />
        <ActionWord text="DANGER SENSE" x={w * 0.79} y={h * 0.6} start={C.danger} size={104} rotate={-5} color={P.flash} shadow={RED_ACCENT} />
        <ShockLines x={w * 0.5} y={h * 0.1} start={C.danger} size={170} color="#FFFFFF" />
      </>
    );
  };

  // Template: Spider-Man on the left, the bill on the right. Used every time the bill comes back.
  const billShot = (o: { from: number; to: number; unroll?: number; shown?: number; eyes?: SpiderManProps["eyes"]; head?: number; big?: number; glowAmt?: number; children?: React.ReactNode; stage?: Partial<React.ComponentProps<typeof ComicStage>> }) => {
    const p = u(o.from, o.to);
    const big = o.big ?? 0;
    const cam: CameraShot = { position: [lerp(1.35, 1.2, p) - 0.25 * big, 2.38, lerp(2.7, 2.45, p) - 0.5 * big], lookAt: [1.25 - 0.3 * big, 2.25 + 0.2 * big, -1], fov: 38, roll: 1 };
    const W = lerp(430, 760, big);
    const row7 = W * 0.3 + W * 0.17 * 6.6; // centre of line seven, from the top of the paper
    return (
      <>
        <ComicStage {...day} camera={cam} {...o.stage}>
          <CitySet palette={P} boil={boil} frame={F} />
          {SM({ position: [0, 0, -1], eyes: o.eyes ?? "wide", head: o.head ?? -6, armL: 8, armR: 10 })}
        </ComicStage>
        <Bill x={w * lerp(0.69, 0.64, big)} y={lerp(h * 0.05, h * 0.46 - row7, big)} width={W} unroll={o.unroll ?? 1} items={billItems} shown={o.shown ?? 7} glow={6} glowAmt={o.glowAmt ?? 0} rotate={lerp(3, 1.5, big)} />
        {o.children}
      </>
    );
  };

  // C: "And a bill." It rolls out next to him.
  const h3 = () =>
    billShot({
      from: C.andBill,
      to: C.mask,
      unroll: 1 - (1 - clamp01((F - C.andBill - 3) / (C.bill + 12 - C.andBill - 3))) ** 2,
      eyes: F >= C.because + 8 ? "sad" : "wide",
      head: lerp(-7, 4, u(C.because, C.because + 16)),
      stage: { flash: 0.3 * hit(C.bill, 4), shake: shake(F, C.bill, { amp: 6, dur: 7, seed: "bill" }) },
      children: <SweatDrop x={w * 0.335} y={h * 0.24} start={C.bill + 3} size={70} />,
    });

  // D: "it takes something from him": the people behind him go, one at a time.
  const h4 = () => {
    const from = C.mask - 8;
    const p = u(from, C.thisIs);
    const sad = spr(f2, fps, C.takes - 2, CALM);
    const people: { x: number; color: string; at: number; variant: "plain" | "cape" }[] = [
      { x: -2.9, color: "#FFB36A", at: from + 22, variant: "plain" },
      { x: -1.7, color: "#FF8FB0", at: C.takes - 4, variant: "plain" },
      { x: -0.5, color: "#8FE0C8", at: C.something + 8, variant: "plain" },
    ];
    const cam: CameraShot = { position: [lerp(-0.5, 0.1, p), 2.4, lerp(4.4, 4.0, p)], lookAt: [-0.3, 2.1, -1], fov: 40, roll: -1 };
    return (
      <ComicStage {...day} camera={cam} flash={0.2 * hit(C.takes, 4)}>
        <CitySet palette={P} boil={boil} frame={F} />
        {people.map((q, i) => {
          const g = smooth01((F - q.at) / 14);
          if (g >= 1) return null;
          return <HeroSilhouette key={i} frame={f2} fps={fps} name={`p${i}`} variant={q.variant} position={[q.x - 0.6 * g, 0, -2.4 - 2.4 * g]} scale={1.12 * (1 - 0.45 * g)} color={mixHex(q.color, P.stone, g)} shadowColor={P.shadow} lean={-6 * g} />;
        })}
        {SM({ position: [1.1, 0, 0.5], eyes: F >= C.takes - 2 ? "sad" : "neutral", head: lerp(0, 9, sad), lean: lerp(0, 2, sad) })}
      </ComicStage>
    );
  };

  // E: the title.
  const h5 = () => {
    const p = u(C.thisIs, C.inOrder);
    const up = spr(f2, fps, C.cost - 2, CALM);
    const mid = Math.round(lerp(C.thisIs, C.cost, 0.6));
    const cam: CameraShot = { position: [lerp(-0.3, 0.1, p), 2.05, lerp(3.9, 3.6, p)], lookAt: [0, 1.85, -1], fov: 40, roll: 0 };
    return (
      <>
        <ComicStage {...day} camera={cam} flash={0.3 * hit(C.cost, 5)} punch={punchIn(F, fps, C.cost, 0.04, 10)}>
          <CitySet palette={P} boil={boil} frame={F} />
          {SM({ position: [-1.7, 0, -1], eyes: "sad", head: lerp(10, 2, up), armL: 5, armR: 5 })}
        </ComicStage>
        <div style={{ position: "absolute", left: w * 0.36, width: w * 0.64, top: 0, height: h }}>
          <Caption lines={["EVERYTHING BEING"]} start={C.thisIs + 10} y={0.3} size={104} rotate={-3} />
          <Caption lines={["*SPIDER-MAN*"]} start={mid} y={0.44} size={176} rotate={-3} highlight={RED_ACCENT} />
          <Caption lines={["*COST* PETER PARKER"]} start={C.cost} y={0.59} size={104} rotate={-3} highlight={P.flash} />
        </div>
      </>
    );
  };

  // F: "in order. Seven things." The lines print one by one.
  const h6 = () =>
    billShot({
      from: C.inOrder,
      to: C.andLast,
      shown: Math.max(0, Math.min(7, Math.floor(((F - C.inOrder - 2) / Math.max(1, C.seven - C.inOrder - 2)) * 7) + 1)),
      eyes: "neutral",
      stage: { flash: 0.3 * hit(C.seven, 4), punch: punchIn(F, fps, C.seven, 0.04, 8) },
      children: <ActionWord text="7" x={w * 0.895} y={h * 0.4} start={C.seven} size={270} rotate={6} color={P.flash} shadow={RED_ACCENT} />,
    });

  // G: the last line glows.
  const h7a = () =>
    billShot({
      from: C.andLast,
      to: C.handed,
      big: u(C.andLast + 2, C.andLast + 22),
      glowAmt: F >= C.worst ? 0.75 + 0.25 * Math.sin((F - C.worst) / 3) : 0.25 * u(C.andLast + 14, C.worst),
      eyes: "sad",
      head: 6,
      stage: { flash: 0.3 * hit(C.worst, 4), flashColor: RED_ACCENT, shake: shake(F, C.worst, { amp: 9, dur: 8, seed: "worst" }) },
    });

  // H: "He handed it over himself."
  const h7b = () => {
    const give = spr(f2, fps, C.handed - 2, CALM);
    const gone = u(C.himself + 8, C.himself + 24);
    const cam: CameraShot = { position: [0.5, 2.1, lerp(3.3, 3.05, u(C.handed, C.n1))], lookAt: [0.5, 1.95, -1], fov: 40, roll: -1 };
    return (
      <>
        <ComicStage {...day} camera={cam}>
          <CitySet palette={P} boil={boil} frame={F} />
          {SM({ position: [0, 0, -1], eyes: "sad", head: lerp(0, 9, give), armR: lerp(6, 80, give), foreR: lerp(5, 10, give), lean: 2 * give })}
        </ComicStage>
        <CaptionBox text="7" x={w * (0.7 + 0.5 * gone)} y={h * (0.33 - 0.05 * gone)} start={C.handed + 6} size={150} rotate={lerp(6, 24, gone)} fill={RED_ACCENT} color="#FFFFFF" />
      </>
    );
  };

  // ============================================================ NUMBER ONE: HIS UNCLE
  const ch1 = () => {
    const p = u(C.n1, C.atFirst);
    const cam: CameraShot = { position: [lerp(-2, 1.5, p), 3.6, 6], lookAt: [lerp(-1, 1, p), 4.6, -10], fov: 44, roll: 0 };
    return (
      <>
        <ComicStage {...night} camera={cam} flash={0.3 * hit(C.n1 + 3, 5)}>
          <CitySet palette={N} boil={boil} frame={F} />
        </ComicStage>
        <CaptionBox text="NUMBER" x={w * 0.25} y={h * 0.15} start={C.n1 + 3} size={64} rotate={-5} fill={N.flash} />
        <ActionWord text="1" x={w * 0.25} y={h * 0.44} start={C.n1 + 5} size={470} rotate={-5} color="#FFFFFF" shadow={RED_ACCENT} />
        <ActionWord text="HIS UNCLE" x={w * 0.27} y={h * 0.76} start={C.uncle - 2} size={150} rotate={-5} color={N.flash} shadow={RED_ACCENT} />
        <Bill x={w * 0.72} y={h * 0.05} width={430} items={billItems} glow={0} glowAmt={0.5 * hit(C.uncle, 10)} />
      </>
    );
  };

  // The TV studio stage.
  const studio = (star = 0) => (
    <Room w={20} d={9} h={8} floor="#5A52B8" line="#463EA0" wall="#3B36A8" skirt="#2E2A8A" sides={false} boil={boil}>
      {[-1, 1].map((s) => (
        <ToonMesh key={s} shape="box" args={[3.4, 8, 0.5]} color="#C8303C" outlineWidth={0.05} boil={boil} position={[s * 5.2, 4, -4.1]} />
      ))}
      <group position={[0, 0.013, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <InkShape pts={ellipse(0, 0, 2.3, 1.3, 30)} fill="#8F86E8" ink={0} seed="pool" />
      </group>
      {star > 0.02 ? (
        <group position={[0, 3.3, -4.3]} scale={star * 3.2} rotation={[0, 0, 0.3]}>
          <InkShape pts={starburst(0, 0, 0.45, 1, 5, "tvstar")} fill="#FFE46A" ink={0.03} seed="tvstar" />
        </group>
      ) : null}
    </Room>
  );

  // A: the powers are a way to make money.
  const a1 = () => {
    const p = u(C.atFirst, C.putOn);
    const up = spr(f2, fps, C.atFirst + 8, LOOSE);
    const cam: CameraShot = { position: [lerp(-1.4, -0.5, p), 1.35, 4.5], lookAt: [0, 1.95, 0], fov: 42, roll: -2 };
    return (
      <>
        <ComicStage {...inside} palette={P} camera={cam} flash={0.3 * hit(C.money, 4)} punch={punchIn(F, fps, C.money, 0.04, 8)}>
          {studio()}
          {Array.from({ length: 30 }, (_, i) => {
            const r = (k: string) => random(`cash-${k}-${i}`);
            const y = 7 - (((F - C.atFirst) * (0.07 + 0.05 * r("s")) + r("y") * 8) % 8);
            return (
              <group key={i} position={[(r("x") - 0.5) * 8, y, -3 + r("z") * 5]} rotation={[0, 0, Math.sin(F / 9 + i) * 0.7]}>
                <InkShape pts={[[-0.2, -0.1], [0.2, -0.1], [0.2, 0.1], [-0.2, 0.1]]} fill="#7FE08C" ink={0.02} seed="cash" />
                <InkShape pts={ellipse(0, 0, 0.055, 0.055, 10)} fill="#2FA24A" ink={0} z={0.002} />
              </group>
            );
          })}
          {SM({ position: [0, 0, 0], eyes: "happy", armL: lerp(6, 138, up), armR: lerp(6, 146, up), foreL: 18, foreR: 14, head: -3 })}
        </ComicStage>
        <ActionWord text="$" x={w * 0.8} y={h * 0.34} start={C.money} size={330} rotate={10} color="#7DFF5A" shadow={INK} />
        <ActionWord text="$" x={w * 0.2} y={h * 0.5} start={C.money + 4} size={210} rotate={-12} color="#7DFF5A" shadow={INK} />
      </>
    );
  };

  // B: on television. He becomes a star.
  const a2 = () => {
    const p = u(C.putOn, C.oneNight);
    const tv = spr(F, fps, C.putOn + 1, { damping: 13, stiffness: 160, mass: 0.6 });
    const wave = spr(f2, fps, C.television - 12, LOOSE);
    const star = spr(f2, fps, C.star - 2, { damping: 9, stiffness: 150, mass: 0.7 });
    const wig = Math.sin(f2 / 2.4) * 14 * wave * (1 - star);
    const MASK: Pose = { armL: 150, armR: 150, foreL: 105, foreR: 105 };
    const WAVE: Pose = { armL: 12, armR: 128 + wig, foreL: 8, foreR: 36 };
    const STAR: Pose = { armL: 140, armR: 140, foreL: 14, foreR: 14, legL: 12, legR: 12 };
    const pose = mixPose(mixPose(MASK, WAVE, wave), STAR, star);
    const bulbs = Array.from({ length: 12 }, (_, i) => C.television - 26 + i * 9);
    const cam: CameraShot = { position: [0.5, 2.0, lerp(4.9, 4.5, p)], lookAt: [0.5, 1.9, 0], fov: 40, roll: 0 };
    return (
      <>
        <ComicStage {...inside} palette={P} camera={cam} flash={0.35 * bulbs.reduce((a, t) => a + hit(t, 2.2), 0) + 0.3 * hit(C.star, 4)}>
          {studio(star)}
          {SM({ position: [0, 0, 0], eyes: "happy", ...pose, squash: squashPop(F, fps, C.star - 2, 0.06) })}
          {/* the audience and its camera flashes, close to the lens */}
          {Array.from({ length: 11 }, (_, i) => (
            <group key={i} position={[-3.1 + i * 0.68 + 0.2 * random(`hd-${i}`), 1.02 + 0.12 * random(`hy-${i}`), 3.3]}>
              <InkShape pts={ellipse(0, 0, 0.24, 0.27, 16)} fill="#232A6B" ink={0.02} seed={`hd${i}`} />
            </group>
          ))}
          {bulbs.map((t, i) =>
            F >= t && F < t + 4 ? (
              <group key={i} position={[-2.6 + 5.6 * random(`bx-${i}`), 1.32 + 0.25 * random(`by-${i}`), 3.35]} scale={0.34 - 0.05 * (F - t)}>
                <InkShape pts={starburst(0, 0, 0.35, 1, 8, `bulb${i}`)} fill="#FFFFFF" ink={0.05} seed={`bulb${i}`} />
              </group>
            ) : null,
          )}
        </ComicStage>
        <TVFrame land={tv} />
        <ActionWord text="A STAR!" x={w * 0.6} y={h * 0.27} start={C.star} size={150} rotate={7} color={P.flash} shadow={RED_ACCENT} />
      </>
    );
  };

  // The hallway. `tx` is where the thief is (null = not in the corridor).
  const hallThief = (tx: number | null, z = -1.3, run = 1) => (tx === null ? null : <Runner position={[tx, 0, z]} phase={tx * 2.3} run={run} {...THIEF} shadowColor="#5665B0" name="thief" />);
  const SP_HALL: V3 = [0.3, 0, 0.9];

  // C: a thief runs right past him. A guard shouts.
  const b1 = () => {
    const p = u(C.oneNight, C.could);
    const tx = -8.4 + (F - (C.thief - 14)) * 0.2; // passes him on "past"
    const look = smooth01((tx + 3) / 6);
    const cam: CameraShot = { position: [lerp(-0.5, 0.7, p), 1.9, 5.4], lookAt: [lerp(-0.7, 1.0, p), 1.65, 0], fov: 40, roll: 0 };
    return (
      <>
        <ComicStage {...inside} camera={cam} flash={0.25 * hit(C.stop, 4)}>
          <Hall boil={boil}>{hallThief(tx > -9 && tx < 9 ? tx : null)}</Hall>
          {SM({ position: SP_HALL, eyes: F >= C.past + 6 ? "squint" : "neutral", head: lerp(7, -8, look), lean: 2, armL: 9, armR: 9 }, N)}
        </ComicStage>
        <SpeechBubble lines={["STOP HIM!"]} x={w * 0.19} y={h * 0.3} tailTo={[w * 0.01, h * 0.44]} start={C.stop - 3} size={84} variant="shout" />
      </>
    );
  };

  // D: he could have. One hand.
  const b2 = () => {
    const p = u(C.could, C.let);
    const up = spr(f2, fps, C.could + 22, CALM);
    const cam: CameraShot = { position: [lerp(0.95, 0.8, p), 2.5, lerp(3.7, 3.4, p)], lookAt: [0.75, 2.3, 0.9], fov: 36, roll: 1 };
    return (
      <>
        <ComicStage {...inside} camera={cam} flash={0.25 * hit(C.hand, 4)} punch={punchIn(F, fps, C.hand, 0.04, 8)}>
          <Hall boil={boil} />
          {SM({ position: SP_HALL, eyes: "squint", head: lerp(0, -7, up), armR: lerp(6, 58, up), foreR: lerp(5, 108, up), armL: 8 }, N)}
        </ComicStage>
        <ActionWord text="ONE HAND." x={w * 0.74} y={h * 0.3} start={C.hand - 4} size={130} rotate={5} color="#FFFFFF" shadow={RED_ACCENT} />
      </>
    );
  };

  // E: he lets him go. The lift doors close.
  const b3 = () => {
    const p = u(C.let, C.daysLater);
    const arrive = C.let + 16;
    const tx = lerp(3.2, 6.2, clamp01((F - C.let) / 16));
    const tz = lerp(-1.3, -2.2, smooth01((F - C.let - 6) / 10));
    const closed = u(arrive + 6, C.notMy);
    const shrug = spr(f2, fps, C.notMy - 2, { damping: 10, stiffness: 150, mass: 0.7 });
    const cam: CameraShot = { position: [lerp(1.8, 2.1, p), 2.0, lerp(6.4, 6.0, p)], lookAt: [2.6, 1.6, -1], fov: 40, roll: 0 };
    return (
      <>
        <ComicStage {...inside} camera={cam}>
          <Hall boil={boil} closed={closed} cab={F >= arrive ? <Runner position={[0, 0, 0]} facing={-1} run={0} {...THIEF} name="thief" /> : null}>
            {F < arrive ? hallThief(tx, tz) : null}
          </Hall>
          {SM({ position: SP_HALL, eyes: "squint", head: lerp(-6, 7, shrug), armL: lerp(8, 16, shrug), armR: lerp(8, 16, shrug), foreL: lerp(5, 86, shrug), foreR: lerp(5, 86, shrug) }, N)}
        </ComicStage>
        <SpeechBubble lines={["NOT MY", "PROBLEM."]} x={w * 0.4} y={h * 0.2} tailTo={[w * 0.27, h * 0.33]} start={C.notMy - 1} size={76} />
      </>
    );
  };

  // The street outside the house.
  const street = (cam: CameraShot, broken: boolean) => {
    const lit = Math.floor(F / 7) % 2;
    return (
      <ComicStage {...night} camera={cam} flash={0.22} flashColor={lit ? "#6A9BFF" : "#FF6A5A"} fog={[20, 70]}>
        <NightSky palette={N} boil={boil} moon={[-10, 12]} />
        <Ground color="#3C7A8C" line="#2F6274" />
        <ToonMesh shape="box" args={[90, 0.06, 5.5]} color="#5A66B4" outlineWidth={0} position={[0, 0.03, 1.2]} />
        <House position={[2.2, 0, -7]} palette={N} broken={broken} boil={boil} />
        <BareTree position={[-6.5, 0, -8.5]} scale={1.6} />
        <BareTree position={[9.5, 0, -10]} scale={1.4} />
        <PoliceCar position={[-3.7, 0, -1.6]} rotation={[0, 0.3, 0]} lit={lit} boil={boil} />
        <PoliceCar position={[6.4, 0, -3.0]} rotation={[0, -0.45, 0]} lit={1 - lit} boil={boil} />
        {/* Peter, coming home: only ever a shape */}
        <Runner position={[-2.3, 0, 2.2]} run={0} lean={-2} color="#1C2260" name="peter" shadowColor={N.shadow} />
      </ComicStage>
    );
  };
  const c1a = () => {
    const p = u(C.daysLater, C.burglar);
    return street({ position: [lerp(-1.8, -0.9, p), 1.9, lerp(7.6, 7.0, p)], lookAt: [0.7, 2.0, -4], fov: 40, roll: 0 }, true);
  };
  const c1b = () => {
    const p = u(C.burglar, C.ben);
    return street({ position: [lerp(1.0, 1.5, p), 1.75, lerp(0.9, -0.4, p)], lookAt: [1.5, 1.6, -5], fov: 40, roll: -2 }, true);
  };

  // F: the empty chair.
  const c2 = () => {
    const p = u(C.ben, C.hunted);
    const lit = Math.floor(F / 7) % 2;
    const cam: CameraShot = { position: [lerp(-0.7, 0.1, p), 1.75, lerp(4.7, 3.5, p)], lookAt: [0.4, 1.15, -0.8], fov: 40, roll: 0 };
    return (
      <ComicStage {...inside} camera={cam} ambient={0.3}>
        <Room w={12} d={6} h={5.4} floor="#8A6A4A" line="#6E5238" wall="#3F8F9C" skirt="#2F7482" boil={boil}>
          <group position={[-3.3, 2.7, -2.98]}>
            <InkShape pts={[[-1.05, -0.95], [1.05, -0.95], [1.05, 0.95], [-1.05, 0.95]]} fill={INK} ink={0} />
            <InkShape pts={[[-0.92, -0.82], [0.92, -0.82], [0.92, 0.82], [-0.92, 0.82]]} fill={lit ? "#5A7BE0" : "#C85A6A"} ink={0} z={0.004} />
            <Ribbon pts={[[0, -0.82], [0, 0.82]]} width={0.07} z={0.008} />
            <Ribbon pts={[[-0.92, 0], [0.92, 0]]} width={0.07} z={0.008} />
          </group>
          <group position={[2.4, 2.5, -2.97]}>
            <InkShape pts={ellipse(0, 0, 1.7, 1.9, 30)} fill="#63B4BC" ink={0} seed="glow" />
          </group>
          <group position={[0.2, 3.5, -2.96]} rotation={[0, 0, 0.1]}>
            <InkShape pts={[[-0.6, -0.42], [0.6, -0.42], [0.6, 0.42], [-0.6, 0.42]]} fill="#E9D48A" ink={0.04} seed="frame" />
            <InkShape pts={[[-0.45, -0.28], [0.45, -0.28], [0.45, 0.28], [-0.45, 0.28]]} fill="#F6EFD8" ink={0.02} z={0.004} seed="photo" />
          </group>
          <group position={[0.4, 0.013, -0.2]} rotation={[-Math.PI / 2, 0, 0]}>
            <InkShape pts={ellipse(0, 0, 2.6, 1.3, 30)} fill="#B8503C" ink={0.04} shade={0.9} seed="rug" />
          </group>
          <Armchair position={[0.4, 0, -0.8]} rotation={[0, -0.18, 0]} boil={boil} />
          <Glasses position={[0.42, 0.98, -0.42]} rotation={[-0.35, -0.18, 0.2]} scale={1.25} />
          <FloorLamp position={[2.4, 0, -1.7]} boil={boil} />
        </Room>
      </ComicStage>
    );
  };

  // G: the hunt.
  const d1 = () => {
    const q = clamp01((F - C.hunted) / (C.cornered - C.hunted));
    const e = (1 - Math.cos(Math.PI * q)) / 2;
    const pos: V3 = [lerp(-3.4, 2.8, e), 2.6 + 1.9 * (2 * e - 1) ** 2, lerp(-2.5, 0, e)];
    const tilt = (lerp(-40, 34, e) * Math.PI) / 180;
    const anchor = [0.4 - pos[0], 15 - pos[1]];
    const hand: [number, number] = [0.53 * S, 2.87 * S];
    const ca = Math.cos(-tilt);
    const sa = Math.sin(-tilt);
    const far: [number, number] = [anchor[0] * ca - anchor[1] * sa, anchor[0] * sa + anchor[1] * ca];
    const cam: CameraShot = { position: [lerp(-1.6, 1.3, e), 3.6, 4.4], lookAt: [pos[0] * 0.85 + 0.1, pos[1] + 1.5, -1], fov: 42, roll: lerp(-5, 4, e) };
    return (
      <>
        <ComicStage {...night} camera={cam}>
          <CitySet palette={N} boil={boil} frame={F} />
          <group position={pos} rotation={[0, 0, tilt]}>
            <Ribbon pts={[hand, far]} width={0.035} color="#FFFFFF" z={-0.02} />
            <SpiderMan frame={F} fps={fps} scale={S} shadow={false} eyes="angry" armR={165} foreR={4} armL={55} foreL={25} legL={28} legR={-28} kneeL={60} kneeR={34} />
          </group>
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.45} seed={f2} color="#FFFFFF" inner={470} count={22} thickness={1.2} opacity={0.3} />
      </>
    );
  };

  // The warehouse.
  const warehouse = (children?: React.ReactNode) => (
    <Room w={18} d={9} h={7.5} floor="#4E5AA6" line="#3F4A90" wall="#34409C" skirt="#2A347A" sides={false} boil={boil}>
      {(
        [
          [-5.6, 0.65, -3.3, 1.3],
          [-4.3, 0.5, -3.5, 1.0],
          [-5.3, 1.75, -3.35, 0.9],
          [5.9, 0.7, -3.3, 1.4],
          [4.5, 0.5, -3.6, 1.0],
        ] as number[][]
      ).map(([x, y, z, s], i) => (
        <ToonMesh key={i} shape="box" args={[s, s, s]} color={i % 2 ? "#8F6238" : "#A9743C"} outlineWidth={0.045} boil={boil} position={[x, y, z]} rotation={[0, 0.2 * (i - 2), 0]} />
      ))}
      {/* a shaft of light from a high window */}
      <group position={[0, 0, -4.4]}>
        <InkShape pts={[[1.3, 6.4], [2.7, 6.4], [3.4, 0], [-1.2, 0]]} fill="#5F74DC" ink={0} seed="shaft" />
        <InkShape pts={[[1.2, 5.4], [2.8, 5.4], [2.8, 6.6], [1.2, 6.6]]} fill="#DCE4FF" ink={0.05} z={0.01} seed="win" />
      </group>
      <group position={[1.1, 0.013, -0.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <InkShape pts={ellipse(0, 0, 2.3, 1.15, 30)} fill="#C9D4FF" ink={0} seed="lpool" />
      </group>
      {children}
    </Room>
  );
  const SP_WH: V3 = [-2.6, 0, 0];

  // H: cornered, and pulled into the light.
  const d2 = () => {
    const p = u(C.cornered, C.same);
    const web = F >= C.cornered + 18;
    const pull = spr(F, fps, C.pulled, { damping: 14, stiffness: 110, mass: 0.8 });
    const lit = u(C.pulled + 6, C.light);
    const tx = lerp(4.5, 1.15, pull);
    const hand: [number, number] = [SP_WH[0] + 1.5, 2.05];
    const chest: [number, number] = [tx - 0.15, 1.65];
    const cam: CameraShot = { position: [lerp(-0.5, 0.3, p), 2.1, lerp(7.1, 6.3, p)], lookAt: [0.5, 1.7, 0], fov: 40, roll: 0 };
    return (
      <ComicStage {...inside} camera={cam} flash={0.25 * hit(C.light, 4)}>
        {warehouse(
          <>
          <Runner position={[tx, 0, -0.2]} facing={-1} run={0.25} phase={1.2 + tx * 2} lean={-10 - 12 * pull * (1 - lit)} color={mixHex("#1C2260", "#3A48B4", lit)} cap={mixHex("#6A5E3A", THIEF.cap, lit)} sack={mixHex("#34409C", THIEF.sack, lit)} shadowColor="#3F4A90" name="thief" />
          {web ? (
            <group position={[0, 0, 0.03]}>
              <Ribbon pts={[hand, [(hand[0] + chest[0]) / 2, (hand[1] + chest[1]) / 2 - 0.25 * (1 - pull)], chest]} width={0.035} color="#FFFFFF" />
            </group>
          ) : null}
          </>,
        )}
        {SM({ position: SP_WH, eyes: "angry", armR: lerp(6, 84, spr(f2, fps, C.cornered + 12)), foreR: 6, armL: 14, lean: lerp(-4, 5, pull) }, N)}
      </ComicStage>
    );
  };

  // The memory of the hallway (drawn in sepia): the thief runs past, in slow motion.
  const M0 = C.sameWord - 2;
  const memory = () => {
    const q = clamp01((F - M0) / (C.born - M0));
    const tx = lerp(-4.4, 4.8, q);
    const cam: CameraShot = { position: [lerp(-0.4, 0.6, q), 1.9, 5.2], lookAt: [lerp(-0.4, 0.8, q), 1.7, 0], fov: 40, roll: 0 };
    return (
      <ComicStage {...inside} camera={cam} style={{ filter: "sepia(0.75) saturate(1.5) hue-rotate(-18deg) contrast(1.05)" }}>
        <Hall boil={boil}>{hallThief(tx)}</Hall>
        {SM({ position: SP_HALL, eyes: "squint", head: lerp(7, -8, smooth01((tx + 3) / 6)), lean: 2, armL: 9, armR: 9 }, N)}
      </ComicStage>
    );
  };

  // I: "It was the same thief." His eyes, and the memory beside them.
  const d3 = () => {
    const pop = spr(F, fps, C.sameWord, { damping: 8, stiffness: 260, mass: 0.5 });
    const inset = spr(F, fps, M0, { damping: 11, stiffness: 180, mass: 0.6 });
    const k = 0.46;
    const cam: CameraShot = { position: [-1.95, 2.55, lerp(2.2, 2.0, u(C.same, C.theOne))], lookAt: [-2.0, 2.6, 0], fov: 36, roll: 2 };
    return (
      <>
        <ComicStage {...inside} camera={cam} flash={0.5 * hit(C.sameWord, 4)} punch={punchIn(F, fps, C.sameWord, 0.06, 8)} shake={shake(F, C.sameWord, { amp: 12, dur: 9, seed: "same" })}>
          {warehouse()}
          {SM({ position: SP_WH, eyes: F >= C.sameWord ? "wide" : "angry", eyePop: 1 + 0.25 * pop, head: lerp(0, 4, pop), squash: squashPop(F, fps, C.sameWord, 0.05) }, N)}
        </ComicStage>
        <ShockLines x={w * 0.24} y={h * 0.11} start={C.sameWord} size={190} color="#FFFFFF" />
        {F >= M0 ? (
          <div style={{ position: "absolute", left: w * 0.49, top: h * 0.16, width: w * k, height: h * k, transform: `rotate(3deg) scale(${inset})`, border: "12px solid #FFFFFF", boxShadow: `0 0 0 7px ${INK}, 16px 16px 0 ${INK}`, overflow: "hidden" }}>
            <div style={{ position: "relative", width: w, height: h, transform: `scale(${k})`, transformOrigin: "0 0" }}>{memory()}</div>
          </div>
        ) : null}
      </>
    );
  };

  // J: "The one he let walk away." The memory fills the frame.
  const d4 = () => (
    <>
      {memory()}
      <AbsoluteFill style={{ pointerEvents: "none", border: "18px solid #FFFFFF", boxShadow: `inset 0 0 0 7px ${INK}` }} />
    </>
  );

  // K: the night Spider-Man was born. Rain on the roof.
  const e1 = () => {
    const p = u(C.born, C.notSpider);
    const up = spr(f2, fps, C.bornWord - 2, CALM);
    const cam: CameraShot = { position: [lerp(-2.0, -1.1, p), lerp(1.2, 1.6, p), lerp(4.2, 3.7, p)], lookAt: [0.4, 2.15, -1], fov: 42, roll: -2 };
    return (
      <ComicStage {...night} camera={cam} flash={0.45 * hit(C.bornWord, 5)} flashColor="#DCE4FF">
        <CitySet palette={N} boil={boil} frame={F} />
        <Rain frame={F} />
        {SM({ position: [0, 0, -1], eyes: "sad", head: lerp(12, 3, up), armL: 5, armR: 5 }, N)}
      </ComicStage>
    );
  };

  // L: not from a spider. From guilt. (The same framing as the first frame of the video.)
  const e2 = () => {
    const p = u(C.notSpider, C.great);
    const g = spr(F, fps, C.guilt, { damping: 8, stiffness: 260, mass: 0.5 });
    const down = u(C.notSpider, C.notSpider + 16);
    const off = u(C.guilt - 4, C.guilt + 4);
    const cam: CameraShot = { position: [0.55, 2.55, lerp(1.5, 1.2, p)], lookAt: [0.5, 2.6, -1], fov: 36, roll: -1.5 };
    return (
      <>
        <ComicStage {...night} camera={cam} flash={0.5 * hit(C.guilt, 4)} flashColor={RED_ACCENT} punch={punchIn(F, fps, C.guilt, 0.06, 10)} shake={shake(F, C.guilt, { amp: 12, dur: 9, seed: "guilt" })}>
          <CitySet palette={N} boil={boil} frame={F} />
          <Rain frame={F} />
          {SM({ position: [0, 0, -1], eyes: F >= C.guilt ? "angry" : "sad", eyePop: 1 + 0.15 * g, head: lerp(8, 0, g) }, N)}
          {off < 1 ? <Spider position={[1.0 + 1.6 * off, lerp(3.5, 2.72, down) + 1.2 * off, -0.9]} scale={0.62} frame={F} thread={5} /> : null}
        </ComicStage>
        <ActionWord text="GUILT" x={w * 0.72} y={h * 0.42} start={C.guilt} size={330} rotate={-6} color={RED_ACCENT} stroke={INK} shadow="#FFFFFF" />
      </>
    );
  };

  // The graveyard.
  const SP_GRAVE: V3 = [-0.9, 0, -0.6];
  const graveyard = () => (
    <>
      <NightSky palette={N} boil={boil} moon={[8, 11]} />
      <Ground color="#3C7A8C" line="#2F6274" />
      <Gravestone position={[1.5, 0, -0.8]} scale={1.25} boil={boil} flowers />
      {(
        [
          [-4.2, -5.5, 0.95],
          [-1.4, -7.5, 0.9],
          [4.0, -6.5, 0.95],
          [7.0, -8.5, 0.9],
          [-7.2, -9, 0.9],
          [-3.6, -2.2, 1.0],
        ] as number[][]
      ).map(([x, z, s], i) => (
        <Gravestone key={i} position={[x, 0, z]} scale={s} color="#7F8AD0" boil={boil} />
      ))}
      <BareTree position={[5.0, 0, -3.6]} scale={1.6} />
      <Rain frame={F} count={50} />
    </>
  );

  // M: "With great power comes great responsibility."
  const f1 = () => {
    const p = u(C.great, C.sentence);
    const cam: CameraShot = { position: [lerp(-0.7, 0.2, p), lerp(1.5, 1.8, p), lerp(6.1, 5.1, p)], lookAt: [0.4, 1.55, -0.8], fov: 40, roll: 0 };
    return (
      <>
        <ComicStage {...night} camera={cam} fog={[20, 70]}>
          {graveyard()}
          {SM({ position: SP_GRAVE, eyes: "sad", head: -9, lean: -2, armL: 5, armR: 5 }, N)}
        </ComicStage>
        <CaptionBox text="BEN PARKER" x={w * 0.8} y={h * 0.42} start={C.great + 14} size={50} rotate={3} fill={N.paper} />
      </>
    );
  };

  // N: a sentence. The bars come down; the first line of the bill is paid.
  const f2s = (bill: boolean) => {
    const p = u(C.sentence, C.end);
    const drop = clamp01((F - (C.sentence - 3)) / 16);
    const paid = spr(F, fps, C.ever + 6, { damping: 11, stiffness: 200, mass: 0.6 });
    const cam: CameraShot = { position: [-0.3, 2.55, lerp(1.6, 1.25, p)], lookAt: [-0.35, 2.6, -0.6], fov: 36, roll: 1 };
    return (
      <>
        <ComicStage {...night} camera={cam} fog={[20, 70]} flash={0.3 * hit(C.sentence, 4)} shake={addShake(shake(F, C.sentence + 8, { amp: 8, dur: 8, seed: "bars" }), shake(F, C.ever + 8, { amp: 8, dur: 7, seed: "paid" }))}>
          {graveyard()}
          {SM({ position: SP_GRAVE, eyes: "sad", head: lerp(-4, 5, u(C.sentence, C.serving)) }, N)}
        </ComicStage>
        <Bars drop={drop} />
        {!bill ? <ActionWord text="A SENTENCE" x={w * 0.72} y={h * 0.4} start={C.sentence} size={150} rotate={-5} color="#FFFFFF" shadow={RED_ACCENT} /> : null}
        {bill ? (
          <>
            <Bill x={w * 0.73} y={h * 0.04} width={480} unroll={1 - (1 - clamp01((F - C.serving) / 14)) ** 2} items={billItems} paid={F >= C.ever + 6 ? { 0: paid } : {}} />
            <CaptionBox text="6 MORE TO GO" x={w * 0.4} y={h * 0.82} start={C.ever + 30} size={84} rotate={-5} fill={N.flash} />
          </>
        ) : null}
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: h1 },
    { from: C.got, render: h2 },
    { from: C.andBill, push: "up", render: h3 },
    { from: C.mask - 8, render: h4 },
    { from: C.thisIs, push: "left", render: h5 },
    { from: C.inOrder, render: h6 },
    { from: C.andLast, render: h7a },
    { from: C.handed, render: h7b },
    { from: C.n1, push: "left", render: ch1 },
    { from: C.atFirst, push: "left", render: a1 },
    { from: C.putOn, render: a2 },
    { from: C.oneNight, push: "left", render: b1 },
    { from: C.could, render: b2 },
    { from: C.let, render: b3 },
    { from: C.daysLater, push: "left", render: c1a },
    { from: C.burglar, render: c1b },
    { from: C.ben, push: "up", render: c2 },
    { from: C.hunted, push: "left", render: d1 },
    { from: C.cornered, render: d2 },
    { from: C.same, render: d3 },
    { from: C.theOne, render: d4 },
    { from: C.born, push: "left", render: e1 },
    { from: C.notSpider, render: e2 },
    { from: C.great, push: "left", render: f1 },
    { from: C.sentence - 3, render: () => f2s(false) },
    { from: C.serving, render: () => f2s(true) },
  ];
  const PUSH = 10;
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const vec = (d: Dir): [number, number] => (d === "left" ? [-1, 0] : d === "right" ? [1, 0] : d === "up" ? [0, -1] : [0, 1]);
  const GUT = 26;

  // captions follow the spoken words, except where the picture already carries the words (the title, the chapter card)
  const fr = (t: number) => Math.round(t * fps);
  const capWords = (id: string, a = -1, b = 1e9) => L[id].words.filter((x) => fr(x.t) >= a && fr(x.t) < b);
  const caps: { words: Line["words"]; end: number }[] = [
    { words: capWords("hook1"), end: fr(L.hook1.end) + 8 },
    { words: capWords("hook2", -1, C.thisIs), end: C.thisIs },
    { words: capWords("hook2", C.inOrder), end: fr(L.hook2.end) + 8 },
    { words: capWords("hook3"), end: fr(L.hook3.end) + 8 },
    ...["n1a", "n1b", "n1c", "n1d", "n1e", "n1f"].map((id) => ({ words: capWords(id), end: fr(L[id].end) + 10 })),
  ];
  const EMPH = ["bill.", "bill", "seven", "worst", "himself", "money", "star", "thief", "stop", "hand", "problem", "police", "dead", "same", "guilt", "responsibility", "sentence"];

  return (
    <AbsoluteFill style={{ background: "#FFFFFF" }}>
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
      {/* which line of the bill we are on: stays up for the whole chapter */}
      <CaptionBox text="1 OF 7  ·  HIS UNCLE" x={w * 0.14} y={h * 0.09} start={C.atFirst + PUSH} end={C.serving} size={42} rotate={-3} fill={P.flash} />
      {caps.map((c, i) => (c.words.length ? <WordCaptions key={i} words={c.words} end={c.end} emphasis={EMPH} maxWords={4} y={0.875} size={84} rotate={-1.5} highlight={P.flash} /> : null))}
      {audio ? <Audio src={staticFile("audio/cost/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
