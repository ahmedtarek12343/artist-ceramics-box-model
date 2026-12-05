import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FaceMood } from "../characters/face";
import { mixPose, Pose } from "../characters/Figure";
import { Hero, HeroProps, heroJoints, HeroWho } from "../characters/Hero";
import { Strange } from "../characters/Strange";
import { Tony } from "../characters/Tony";
import { Casts, CineStage, Flare, Puff } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { Car, ROOF, roadY, WarZone, WarZoneProps } from "../comic3d/env/WarZone";
import { Ribbon } from "../comic3d/InkShape";
import { V3 } from "../comic3d/InkTube";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { CaptionBox } from "../comic3d/overlays/CaptionBox";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { addShake, boilStep, clamp01, lerp, onTwos, shake, smooth01, spr } from "../comic3d/timing";
import timeline from "../data/hulk.timeline.json";
import { keyed, track } from "./armyPoses";
import { Burst } from "./fx";
import { BRAWL, HF, HULK } from "./hulkPoses";
import { AirRing } from "./SupermanSentry";
import { FLY, FRONT } from "./supermanPoses";

// ------------------------------------------------------------------ timing (all from the voiceover)
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const W = (id: string, a = 0, b?: number) => L[id].words.slice(a, b);
const C = timeline.cues;
export const HULK_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const DEG = Math.PI / 180;
const SUN = "#FFD23C";
const GAMMA = "#9BF04A";
/** The Hulk is drawn bigger than everyone else. */
const HS = 1.14;

/** Camera on a circle round a point. */
const orb = (c: V3, deg: number, R: number, y: number, fov = 50, roll = 0): CameraShot => ({ position: [c[0] + Math.sin(deg * DEG) * R, y, c[2] + Math.cos(deg * DEG) * R], lookAt: c, fov, roll });
const rot = (q: [number, number], deg: number): [number, number] => [q[0] * Math.cos(deg * DEG) - q[1] * Math.sin(deg * DEG), q[0] * Math.sin(deg * DEG) + q[1] * Math.cos(deg * DEG)];

export const HulkSentry: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const domeMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFD98A").multiplyScalar(1.0), transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), []);
  const coreMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFF6D8").multiplyScalar(1.5), transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), []);
  /** What the storm light points at. */
  const aim = useMemo(() => new THREE.Object3D(), []);
  const boil = boilStep(F);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const impactAt = (t: number) => F >= t && F < t + 2;
  // Manhattan at night, burning: cool moonlight from the front left, fire behind.
  const stage = { sky: "#060A18", fog: [46, 230] as [number, number], fogColor: "#241824", exposure: 1.05, bloom: 0.62, bloomRadius: 0.7, shadowTint: "#20306E" };
  const CAP_Y = 0.76;
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) => <Hero who={who} frame={f2} fps={fps} boil={boil} shadow={false} name={who} {...p} />;
  const zone = (o: Partial<WarZoneProps> = {}) => <WarZone frame={F} ship {...o} />;
  /** A ring of dust thrown out along the road by a blow. */
  const dustRing = (start: number, size: number, life = 34, cx = 0, cz = 0.4) => {
    const q = (F - start) / life;
    if (q < 0 || q > 1) return null;
    const e = 1 - (1 - q) ** 2.4;
    return Array.from({ length: 30 }, (_, i) => {
      const a = (i / 30) * Math.PI * 2 + random(`dr-a-${start}-${i}`) * 0.3;
      const r = size * e * (0.82 + 0.3 * random(`dr-r-${start}-${i}`));
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r * 0.8;
      return <Puff key={`${start}-${i}`} at={[x, roadY(x, z) + 0.25 + e * (0.5 + 0.9 * random(`dr-y-${start}-${i}`)), z]} size={(1.1 + 1.6 * random(`dr-s-${start}-${i}`)) * (0.5 + e)} color={i % 3 ? "#8A8078" : "#5E5650"} k={0.5 * (1 - q) ** 1.3} />;
    });
  };
  const words = (id: string, end: number, emphasis: string[], size = 124, maxWords = 3, from = 0) => <WordCaptions words={W(id, from)} end={end} emphasis={emphasis} y={CAP_Y} highlight={GAMMA} size={size} maxWords={maxWords} />;

  // ============================================================ HOOK
  // What happens in World War Hulk #5: the Sentry arrives blazing and pins the Hulk under a storm of power;
  // the Hulk walks into it and hits him; they beat each other until there is nothing left in either.
  // A: frame 0 is the Hulk bent double in the storm, the Sentry pouring it at him. On "fought" the punch lands.
  const tHit = C.fought; // the haymaker lands
  const cutB = C.neither;
  const SX = 1.6; // where the Sentry hovers
  const JC = heroJoints("hulk", BRAWL.cross);
  const JS = heroJoints("sentry", BRAWL.blast);
  // the Sentry hovers with his jaw at the height of the Hulk's straight arm
  const SY = JC.armR.tip[1] * HS - JS.head(0, 0.16)[1];
  const jaw: V3 = [SX - JS.head(0.1, 0.16)[0], JC.armR.tip[1] * HS, 0];
  const hitX = jaw[0] - JC.armR.tip[0] * HS; // where the Hulk stands when it lands
  const hookA = () => {
    const p = u(0, cutB);
    const storm = F < tHit ? 1 : 0;
    const gust = 0.85 + 0.15 * Math.sin(F * 1.3);
    // the Hulk: four heavy steps into the gale, the fist cocked on the last one
    const step = Math.floor(Math.max(0, f2) / 8);
    const sp8 = smooth01(((Math.max(0, f2) % 8) + 1) / 6);
    const walk: Pose = F < tHit - 8 ? mixPose(step % 2 ? BRAWL.braceB : BRAWL.braceA, step % 2 ? BRAWL.braceA : BRAWL.braceB, sp8) : BRAWL.braceA;
    const hPose: Pose = F < tHit - 8 ? walk : keyed(F, [[tHit - 8, walk], [tHit - 3, HULK.wind, "io"], [tHit, BRAWL.cross, "snap"], [tHit + 7, BRAWL.cross], [tHit + 15, BRAWL.roar, "io"]]);
    const hx = track(F, [[0, hitX - 1.75], [tHit - 8, hitX - 0.5], [tHit - 3, hitX - 0.42], [tHit, hitX, "snap"]]);
    // the Sentry: holds the storm, then is knocked spinning out of the air and down the road
    const fly = F - tHit;
    const sPose: Pose = keyed(F, [[0, BRAWL.blast], [tHit - 1, BRAWL.blast], [tHit + 1, BRAWL.rocked, "snap"], [tHit + 5, FLY.recoil, "io"]]);
    const sx = SX + (fly > 0 ? 1.9 * (1 - Math.exp(-fly / 7)) : 0.04 * Math.sin(F * 0.5));
    const sFall = fly > 0 ? Math.min(1, fly / 11) ** 2 : 0;
    const sy = lerp(SY + 0.07 * Math.sin(F * 0.3), 0.45, sFall) + (fly > 0 ? 0.9 * Math.sin(Math.PI * Math.min(1, fly / 11)) : 0);
    const spin = fly > 0 ? Math.min(100, fly * 13) : 0;
    const land = tHit + 11;
    const R = lerp(11.2, 10.2, p);
    const cam = orb([lerp(0.0, 1.0, u(tHit - 2, tHit + 12)), 2.55, 0], lerp(-10, 6, p), R, lerp(1.0, 1.6, p), 50, lerp(-3, 2, p));
    const src: V3 = [SX - 1.05, SY + 2.0, 0.1];
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: R, blur: 10, k: 1.4, far: 0.34 }} flash={0.55 * hit(tHit, 5)} flashColor="#EFFFD0" impact={impactAt(tHit)} shake={addShake(shake(F, tHit, { amp: 22, dur: 13, seed: "hit" }), shake(F, land, { amp: 12, dur: 10, seed: "land" }), storm ? [(random(`st-x-${F}`) - 0.5) * 6, (random(`st-y-${F}`) - 0.5) * 4] : [0, 0])}>
          {zone({ fill: 1 - 0.25 * storm })}
          {/* the storm lights the whole street from where he hangs, and throws the Hulk's shadow down the road */}
          <primitive object={aim} position={[hx, 1.6, 0]} />
          <spotLight position={src} target={aim} color="#FFE2A0" intensity={storm ? 420 * gust : 0} angle={0.95} penumbra={0.6} distance={60} decay={1.6} castShadow={!!storm} shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} />
          <pointLight position={[src[0], src[1], 1.2]} color="#FFD98A" intensity={storm ? 22 * gust : 120 * hit(tHit, 6)} distance={40} decay={1.7} />
          <Casts key="hulk">
            <group position={[hx, roadY(hx, 0), 0.05]}>{HR("hulk", { pose: hPose, scale: HS, mood: "angry", glow: 0.5 })}</group>
          </Casts>
          <Casts key="sentry">
            <group position={[sx, sy, 0]} rotation={[0, 0, -spin * DEG]}>
              {HR("sentry", { pose: sPose, facing: -1, glow: storm ? 1 : 0.5, wind: storm ? 0.45 + 0.1 * Math.sin(f2 * 0.7) : 0.2, mood: storm ? "angry" : "wide" })}
            </group>
          </Casts>
          {storm ? (
            <>
              <Flare at={src} size={1.5 * gust} color="#FFE9B0" power={5} k={0.7} />
              <Flare at={[src[0] - 1.2, src[1], -0.6]} size={7} color="#FFC84A" power={0.8} k={0.22 * gust} />
              {/* streaks of light tearing past him, and the grit they carry */}
              {Array.from({ length: 26 }, (_, i) => {
                const r = (k: string) => random(`sk-${k}-${i}`);
                const q = (r("t") + F * (0.07 + 0.05 * r("v"))) % 1;
                const y0 = src[1] + (r("y") - 0.5) * 0.6;
                const y1 = 0.3 + r("y") * 5.2;
                const x0 = src[0] - 0.4 - q * 6.5;
                const len = 0.5 + 1.1 * r("l");
                const yy = (x: number) => lerp(y0, y1, clamp01((src[0] - x) / 6.5) ** 0.8);
                return <Ribbon key={i} pts={[[x0, yy(x0)], [x0 - len, yy(x0 - len)]]} width={(t) => (0.02 + 0.05 * r("w")) * Math.sin(Math.PI * t)} color={i % 3 ? "#FFE9A8" : "#FFFFFF"} z={-0.5 + r("z") * 1.4} seed={`sk${i}`} />;
              })}
              {Array.from({ length: 12 }, (_, i) => {
                const r = (k: string) => random(`sg-${k}-${i}`);
                const q = (r("t") + F * 0.05) % 1;
                return <Puff key={i} at={[src[0] - 1 - q * 7, 0.3 + r("y") * 1.6 + q * 0.6, -1 + r("z") * 2.6]} size={1 + 2.2 * q} color="#9A8A70" k={0.32 * Math.sin(Math.PI * q)} />;
              })}
            </>
          ) : null}
          <Burst frame={f2} fps={fps} start={tHit} at={[jaw[0], jaw[1], 0.3]} size={1.2} color={GAMMA} life={12} />
          <AirRing frame={F} start={tHit} at={[jaw[0], jaw[1], -0.2]} size={5.5} life={18} color={GAMMA} />
          {dustRing(tHit + 1, 9)}
          {dustRing(land, 5, 28, sx, 0)}
        </CineStage>
        <SpeedLines cx={storm ? 0.74 : 0.6} cy={0.36} seed={f2} color={storm ? "#FFF3C8" : "#FFFFFF"} inner={storm ? 300 : 470} count={storm ? 30 : 20} thickness={1.4} opacity={storm ? 0.3 + 0.08 * Math.sin(F) : 0.6 * hit(tHit, 6)} />
        {F < tHit - 1 ? <Caption lines={["THE HULK", "*VS THE SENTRY*"]} start={-12} end={tHit - 1} y={CAP_Y} size={124} highlight={GAMMA} /> : words("hook", cutB, ["fought"], 124, 2, 5)}
      </>
    );
  };

  // B: toe to toe, trading blows that get slower each time. On "standing" both go down on their knees together.
  const hookB = () => {
    const p = u(cutB, C.beaten);
    const tD = C.standing - 3;
    const b1 = cutB + 4; // the Sentry lands one
    const b2 = cutB + 12; // the Hulk answers
    const b3 = cutB + 21; // the Sentry, with less
    const b4 = tD - 5; // the Hulk, with almost nothing
    const hPose: Pose = keyed(F, [[cutB, BRAWL.guard], [b1 - 1, BRAWL.guard], [b1 + 1, BRAWL.rocked, "snap"], [b2 - 4, HULK.wind, "io"], [b2, BRAWL.jab, "snap"], [b2 + 4, BRAWL.jab], [b3 - 1, BRAWL.guard, "io"], [b3 + 2, mixPose(BRAWL.guard, BRAWL.rocked, 0.6), "snap"], [b4 - 3, BRAWL.guard, "io"], [b4 + 2, BRAWL.weak, "io"], [tD, BRAWL.weak], [tD + 7, BRAWL.knees, "in"], [tD + 20, BRAWL.slump, "io"]]);
    const sPose: Pose = keyed(F, [[cutB, HULK.wind], [b1, BRAWL.jabUp, "snap"], [b1 + 4, BRAWL.jabUp], [b2 - 1, BRAWL.guard, "io"], [b2 + 1, BRAWL.rocked, "snap"], [b3 - 5, BRAWL.guard, "io"], [b3, mixPose(BRAWL.jabUp, BRAWL.weak, 0.5), "io"], [b4 + 1, BRAWL.guard, "io"], [b4 + 3, mixPose(BRAWL.guard, BRAWL.rocked, 0.4), "snap"], [tD, BRAWL.weak, "io"], [tD + 7, BRAWL.knees, "in"], [tD + 20, BRAWL.slump, "io"]]);
    const hx = -1.02 + track(F, [[b1, 0], [b1 + 2, -0.16, "snap"], [b2, 0.1, "io"], [b3 + 2, 0, "io"], [tD, 0.1], [tD + 20, 0.3, "io"]]);
    const sx = 0.98 + track(F, [[cutB, 0], [b1, -0.12, "snap"], [b2 + 2, 0.16, "snap"], [b3, -0.06, "io"], [tD, 0], [tD + 20, -0.3, "io"]]);
    const fade = u(cutB, tD);
    const R = lerp(8.4, 7.4, p);
    const cam = orb([0, lerp(2.5, 1.9, u(tD - 4, tD + 14)), 0], lerp(8, -6, p), R, lerp(1.5, 1.2, p), 50, lerp(2, -2, p));
    const pop = (t: number, at: V3, size: number, color: string) => <Burst frame={f2} fps={fps} start={t} at={at} size={size} color={color} life={8} />;
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: R, blur: 12, k: 1.6, far: 0.4 }} flash={0.4 * hit(cutB, 5) + 0.22 * hit(b1, 3) + 0.22 * hit(b2, 3)} flashColor="#FFF0C8" shake={addShake(shake(F, b1, { amp: 12, dur: 7, seed: "b1" }), shake(F, b2, { amp: 14, dur: 7, seed: "b2" }), shake(F, b3, { amp: 6, dur: 6, seed: "b3" }), shake(F, tD + 7, { amp: 10, dur: 9, seed: "kn" }))}>
          {zone()}
          <pointLight position={[0.6, 3, 1.4]} color="#FFD98A" intensity={26 * (1 - fade)} distance={30} decay={1.7} />
          <Casts key="hulk">
            <group position={[hx, roadY(hx, 0), 0.05]}>{HR("hulk", { pose: hPose, scale: HS, mood: F >= tD ? "sad" : "angry", glow: 0.4 })}</group>
          </Casts>
          <Casts key="sentry">
            <group position={[sx, roadY(sx, 0), 0]}>{HR("sentry", { pose: sPose, facing: -1, glow: 0.8 * (1 - fade), mood: F >= tD ? "sad" : "angry" })}</group>
          </Casts>
          {pop(b1, [-0.5, 3.45, 0.3], 0.6, SUN)}
          {pop(b2, [0.75, 2.75, 0.3], 0.7, GAMMA)}
          {pop(b3, [-0.45, 3.3, 0.3], 0.32, SUN)}
          {dustRing(tD + 7, 3.2, 26, 0, 0.2)}
        </CineStage>
        {words("hook", C.beaten, ["neither", "standing"], 124, 2, 5)}
      </>
    );
  };

  // ============================================================ "In World War Hulk, the Hulk had already beaten Iron Man, Mister Fantastic and Doctor Strange"
  // One shot: he stands in the road and each of them comes at him on his name and is put away with one blow.
  const beatenShot = () => {
    const p = u(C.beaten, C.arena);
    const pull = u(C.already - 10, C.iron - 6);
    const HB = 1.2;
    const hPose: Pose = keyed(F, [[C.beaten, HF.proud], [C.world - 4, HF.proud], [C.world + 4, HF.roar, "back"], [C.already - 8, HF.roar], [C.already + 2, HF.proud, "io"], [C.iron - 7, HF.windL, "io"], [C.iron, HF.backL, "snap"], [C.iron + 7, HF.backL], [C.mister - 8, HF.windR, "io"], [C.mister, HF.slamR, "snap"], [C.mister + 12, HF.slamR], [C.doctor - 9, HF.windUp, "io"], [C.doctor, HF.upR, "snap"], [C.doctor + 10, HF.upR], [C.arena + 4, HF.proud, "io"]]);
    const cam: CameraShot = { position: [lerp(0.9, -0.5, p), lerp(0.9, 1.3, pull), lerp(7.4, 12.6, pull)], lookAt: [0, lerp(3.3, 3.2, pull), 0], fov: 50, roll: lerp(-3, 2, p) };
    // Iron Man dives in from the upper left and is backhanded into the towers
    const fi = F - C.iron;
    const inI = smooth01((F - (C.iron - 16)) / 15) ** 2;
    const awayI = fi > 0 ? 1 - Math.exp(-fi / 7) : 0;
    const iAt: V3 = fi <= 0 ? [lerp(-5.0, -1.95, inI), lerp(7.4, 4.3, inI), 0.3] : [-1.95 - 7 * awayI, 4.3 + 6 * awayI, 0.3 - 16 * awayI];
    // Mister Fantastic comes in along the ground from the right and is flattened
    const fm = F - C.mister;
    const inM = smooth01((F - (C.mister - 15)) / 13);
    const flat = fm >= 0 ? 1 - 0.82 * Math.min(1, fm / 2) + (fm > 2 ? 0.05 * Math.sin(fm * 0.9) * Math.exp(-fm / 14) : 0) : 1;
    const mx = lerp(4.6, 1.95, inM);
    // Doctor Strange floats down behind his shields and is knocked into the sky
    const fd = F - C.doctor;
    const inD = smooth01((F - (C.doctor - 20)) / 17);
    const awayD = fd > 0 ? 1 - Math.exp(-fd / 8) : 0;
    const dAt: V3 = fd <= 0 ? [lerp(3.4, 1.35, inD), lerp(8.6, 5.5, inD), 0.3] : [1.35 + 3.4 * awayD, 5.5 + 9 * awayD, 0.3 - 10 * awayD];
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.hypot(cam.position[0], cam.position[2]), blur: 10, k: 1.5, far: 0.34 }} flash={0.2 * hit(C.iron, 3) + 0.2 * hit(C.mister, 3) + 0.2 * hit(C.doctor, 3)} flashColor="#EFFFD0" shake={addShake(shake(F, C.world + 3, { amp: 8, dur: 12, seed: "roar" }), shake(F, C.iron, { amp: 14, dur: 8, seed: "i" }), shake(F, C.mister, { amp: 18, dur: 10, seed: "m" }), shake(F, C.doctor, { amp: 14, dur: 8, seed: "d" }))}>
          {zone()}
          <Casts key="hulk">
            <group position={[0, roadY(0, 0), 0]}>{HR("hulk", { pose: hPose, scale: HB, mood: "angry", glow: 0.5 })}</group>
          </Casts>
          {F >= C.iron - 16 && fi < 26 ? (
            <Casts key="iron">
              <group position={iAt} rotation={[0, 0, fi <= 0 ? -0.75 : -0.75 - fi * 0.55]} scale={fi > 0 ? 1 - 0.5 * awayI : 1}>
                <group position={[0, -1.4, 0]}>
                  <Tony armor helmet={1} armR={fi <= 0 ? 118 : 60} armL={fi <= 0 ? 30 : 100} glow={fi <= 0 ? 1 : 0.2} frame={f2} fps={fps} boil={boil} shadow={false} name="iron" />
                </group>
              </group>
            </Casts>
          ) : null}
          {fi > 9 && fi < 30 ? <Flare at={[-9, 10.5, -15]} size={5 * hit(C.iron + 9, 6)} color="#FFB060" power={5} k={0.9} /> : null}
          {F >= C.mister - 15 ? (
            <Casts key="reed">
              <group position={[mx, roadY(mx, 0.3), 0.3]} scale={[1 + (1 - flat) * 0.75, flat, 1]}>
                {HR("reed", { armL: fm < 0 ? 96 : 20, armR: fm < 0 ? 30 : 60, mood: fm < 0 ? "angry" : "wide" })}
              </group>
            </Casts>
          ) : null}
          {F >= C.doctor - 20 && fd < 30 ? (
            <Casts key="strange">
              <group position={dAt} rotation={[0, 0, fd <= 0 ? 0.12 : 0.12 + fd * 0.4]} scale={fd > 0 ? 1 - 0.55 * awayD : 1}>
                <group position={[0, -1.4, 0]}>
                  <Strange armL={fd <= 0 ? 96 : 150} armR={fd <= 0 ? 70 : 140} glow={fd <= 0 ? 1 : 0} wind={0.4 * Math.sin(F * 0.3)} spin={f2} boil={boil} shadow={false} />
                </group>
              </group>
            </Casts>
          ) : null}
          <Burst frame={f2} fps={fps} start={C.iron} at={[-2.0, 4.5, 0.5]} size={0.8} color={GAMMA} life={9} />
          <Burst frame={f2} fps={fps} start={C.mister} at={[1.95, 0.7, 0.6]} size={1.0} color={GAMMA} life={10} />
          <Burst frame={f2} fps={fps} start={C.doctor} at={[1.3, 5.9, 0.5]} size={0.9} color="#FFB03C" life={9} />
          {dustRing(C.mister + 1, 6, 28, 1.9, 0.3)}
        </CineStage>
        <CaptionBox text="WORLD WAR HULK" x={w * 0.5} y={h * 0.13} start={C.world - 2} end={C.already + 6} size={78} fill={GAMMA} />
        {words("beaten", C.arena, ["world", "war", "hulk", "iron", "man", "mister", "fantastic", "doctor", "strange"], 112, 3)}
      </>
    );
  };

  // ============================================================ "He turned Madison Square Garden into his arena"
  // The camera travels down the avenue to the Garden: his stone ship hangs over it, and on "arena" he is on the roof.
  const arenaShot = () => {
    const p = u(C.arena, C.call);
    const e = p * p * (3 - 2 * p);
    const k = spr(F, fps, C.arenaWord - 4, { damping: 11, stiffness: 150, mass: 0.7 });
    const lit = u(C.garden - 4, C.garden + 10);
    const cam: CameraShot = { position: [lerp(1.6, -1.4, e), lerp(2.2, 13, e), lerp(7, -40, e)], lookAt: [0, lerp(9, 21, e), -92], fov: 50, roll: lerp(3, -2, p) };
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: 92 + cam.position[2], blur: 6, k: 1.0, far: 0.2 }} flash={0.25 * hit(C.arenaWord, 5)} flashColor="#D8FFC0" shake={shake(F, C.arenaWord, { amp: 14, dur: 14, seed: "ar" })}>
          {zone({ arena: Math.max(0.35 * lit, 0.6 * k) })}
          {k > 0.02 ? (
            <group position={[0, 16.4, -90]} scale={2.5 * k}>
              {HR("hulk", { pose: keyed(F, [[C.arenaWord - 4, HF.proud], [C.arenaWord + 4, HF.roar, "back"]]), mood: "angry", glow: 0.6 })}
            </group>
          ) : null}
          <Flare at={[0, 21, -95]} size={26} color="#8CFF5A" power={1.2} k={0.22 * hit(C.arenaWord, 9)} />
        </CineStage>
        {words("arena", C.call, ["garden", "arena"], 112, 3)}
      </>
    );
  };

  // ============================================================ "So they called the one man they were afraid to call"
  // A rooftop above the burning avenue. He stands with his head down until the call comes; on "afraid" his eyes light and he goes.
  const callShot = () => {
    const p = u(C.call, C.suns);
    const wake = spr(F, fps, C.afraid - 2, { damping: 12, stiffness: 150, mass: 0.7 });
    const go = smooth01((F - (C.afraid + 9)) / (C.suns + 8 - (C.afraid + 9))) ** 2;
    const at: V3 = [ROOF[0] - 0.6, ROOF[1] + 0.14 + 0.18 * wake + 5 * go, ROOF[2] + 1];
    const eye = at[1] + 2.42 * 1.07;
    const cam: CameraShot = { position: [ROOF[0] + lerp(3.8, 2.6, p), ROOF[1] + lerp(1.5, 1.9, p), ROOF[2] + lerp(8.8, 7.4, p)], lookAt: [at[0] - 0.2, ROOF[1] + 2.9 + 1.2 * go, at[2]], fov: 48, roll: lerp(-2, 2, p) };
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.hypot(cam.position[0] - at[0], cam.position[2] - at[2]), blur: 12, k: 1.6, far: 0.5 }} flash={0.25 * hit(C.afraid, 5)} flashColor="#FFE9B0" shake={shake(F, C.afraid, { amp: 8, dur: 10, seed: "wk" })}>
          {zone({ embers: false, fill: 1.7, moonPower: 2.6 })}
          <pointLight position={[ROOF[0] + 3, ROOF[1] + 7, ROOF[2] + 7]} color="#8FA8FF" intensity={150} distance={46} decay={1.6} />
          <pointLight position={[at[0], eye, at[2] + 1.4]} color="#FFD98A" intensity={46 * wake} distance={30} decay={1.7} />
          <Casts>
            <group position={at}>{HR("sentry", { pose: mixPose(FRONT.hover, FRONT.rise, wake), head: lerp(13, -4, wake), mood: wake > 0.5 ? "angry" : "sad", glow: lerp(0.25, 1, wake) })}</group>
          </Casts>
          <Flare at={[at[0], at[1] + 1.8, at[2] - 0.4]} size={2 + 2 * wake + 4 * go} color="#FFD23C" power={1.2} k={0.16 * wake} />
        </CineStage>
        <ActionWord text="RRRING!" x={w * 0.3} y={h * 0.17} start={C.called - 3} duration={22} size={130} rotate={8} color="#FFFFFF" shadow="#C8202A" />
        {words("call", C.suns, ["called", "afraid"], 112, 3)}
      </>
    );
  };

  // ============================================================ "The Sentry hit him with the power of a million exploding suns"
  // A: the Hulk looks up as the light comes down on him. B: from high above, the light swallows the block.
  const sunsA = () => {
    const p = u(C.suns, C.hit);
    const cam: CameraShot = { position: [lerp(-1.0, -0.5, p), 1.1, lerp(6.6, 5.8, p)], lookAt: [0, lerp(3.4, 3.9, p), 0], fov: 50, roll: lerp(3, 0, p) };
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: 6.2, blur: 11, k: 1.6, far: 0.4 }} exposure={1.05 + 0.25 * p} shake={[(random(`sa-x-${F}`) - 0.5) * 10 * p, (random(`sa-y-${F}`) - 0.5) * 10 * p]}>
          {zone()}
          <pointLight position={[1.2, lerp(16, 7.5, p), 2]} color="#FFE2A0" intensity={lerp(20, 520, p * p)} distance={60} decay={1.6} />
          <Casts>
            <group position={[0, roadY(0, 0), 0]}>{HR("hulk", { pose: mixPose(HF.proud, HF.lookUp, u(C.suns, C.suns + 8)), scale: 1.2, mood: "angry", glow: 0.5 })}</group>
          </Casts>
          <Flare at={[1.6, lerp(20, 9, p), -3]} size={lerp(3, 16, p)} color="#FFE9B0" power={3.5} k={0.85} />
          <Flare at={[1.6, lerp(20, 9, p), -3]} size={lerp(10, 44, p)} color="#FFC84A" power={0.8} k={0.5} />
        </CineStage>
        <SpeedLines cx={0.62} cy={0.1} seed={f2} color="#FFF3C8" inner={260} count={24} thickness={1.4} opacity={0.5 * p} />
        {words("suns", C.back, ["hit"], 124, 3)}
      </>
    );
  };
  const sunsB = () => {
    const q = u(C.hit, C.back);
    const f = F - C.hit;
    const grow = 1 - Math.exp(-f / 15);
    const pulse = hit(C.million, 9) + 1.3 * hit(C.exploding, 10);
    const r = 2 + 12 * grow + 2.5 * pulse;
    const fade = 1 - 0.55 * u(C.sunsWord, C.back + 6);
    const cam: CameraShot = { position: [lerp(10, 5, q), lerp(27, 38, q), lerp(30, 40, q)], lookAt: [0, lerp(4, 2, q), -6], fov: 50, roll: lerp(-3, 2, q) };
    const arc = (seed: string, t0: number, dir: [number, number], dist: number, hgt: number, color: string) => {
      const t = clamp01((F - t0) / 34);
      if (t <= 0) return null;
      const x = dir[0] * (5 + dist * (1 - (1 - t) ** 2));
      const z = dir[1] * (5 + dist * (1 - (1 - t) ** 2));
      return <Car key={seed} at={[x, 0.4 + hgt * Math.sin(Math.PI * Math.min(1, t * 1.1)), z]} rot={[t * 7, t * 4, t * 5]} color={color} />;
    };
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: 52, blur: 0 }} bloom={0.55 + 0.1 * pulse} flash={0.3 * hit(C.hit, 5) + 0.16 * hit(C.exploding, 6)} flashColor="#FFE9B0" shake={addShake(shake(F, C.hit, { amp: 26, dur: 16, seed: "sh" }), shake(F, C.million, { amp: 12, dur: 10, seed: "sm" }), shake(F, C.exploding, { amp: 24, dur: 16, seed: "se" }))}>
          {zone({ fill: 1.2 })}
          <pointLight position={[0, 9, 0]} color="#FFD98A" intensity={700 * fade * (0.6 + 0.4 * grow + 0.5 * pulse)} distance={150} decay={1.5} />
          {/* the light itself: a shell with a hot heart */}
          <mesh position={[0, 0, 0]} scale={r} material={domeMat}>
            <sphereGeometry args={[1, 40, 24]} />
          </mesh>
          <mesh position={[0, 0, 0]} scale={r * 0.55} material={coreMat}>
            <sphereGeometry args={[1, 32, 20]} />
          </mesh>
          <Flare at={[0, 3, 0]} size={r * 2.3} color="#FFC84A" power={0.8} k={0.3 * fade} />
          {/* what it throws out: sparks, and the cars that were parked on the block */}
          {Array.from({ length: 44 }, (_, i) => {
            const a = random(`sp-a-${i}`) * Math.PI * 2;
            const t0 = i % 2 ? C.exploding : C.hit;
            const t = clamp01((F - t0 - random(`sp-d-${i}`) * 6) / 40);
            if (t <= 0 || t >= 1) return null;
            const d = (10 + 34 * random(`sp-r-${i}`)) * (1 - (1 - t) ** 2.2);
            return <Flare key={i} at={[Math.cos(a) * d, 1 + (8 + 22 * random(`sp-h-${i}`)) * Math.sin(Math.PI * t), Math.sin(a) * d]} size={0.7 + 0.9 * random(`sp-s-${i}`)} color="#FFE2A0" power={5} k={1 - t} />;
          })}
          {arc("c1", C.hit, [-0.75, 0.66], 20, 9, "#D9A21C")}
          {arc("c2", C.hit + 3, [0.8, 0.6], 24, 12, "#3A4A6A")}
          {arc("c3", C.exploding, [0.2, 0.98], 22, 14, "#8A2A24")}
          {arc("c4", C.exploding + 2, [-0.9, -0.44], 18, 10, "#D9A21C")}
          {dustRing(C.hit + 1, 30, 46, 0, 0)}
          {dustRing(C.exploding + 1, 38, 46, 0, 0)}
        </CineStage>
        {words("suns", C.back, ["million", "exploding", "suns"], 124, 3)}
      </>
    );
  };

  // ============================================================ "The Hulk hit back. The ground under New York started to break"
  // A: he has the Sentry by the ankle and brings him over his head into the road. B: down the avenue, the road splits.
  const SLAM_X = -0.9;
  const backA = () => {
    const p = u(C.back, C.ground);
    // the direction of the arms, degrees from straight ahead: back over the shoulder, then down in front
    const th = track(F, [[C.back, 118], [C.hitBack - 7, 152, "io"], [C.hitBack, -22, "in"], [C.ground, -24]]);
    const a = th + 90;
    const lean = track(F, [[C.back, -6], [C.hitBack - 7, -16, "io"], [C.hitBack, 34, "in"]]);
    const pose: Pose = { view: 1, lean, head: -lean * 0.4, armR: [a, a], armL: [a - 8, a - 4], legR: [40, -4], legL: [-34, -52], footR: 0, footL: 28 };
    const J = heroJoints("hulk", pose);
    const gy = roadY(SLAM_X, 0);
    const hand: V3 = [SLAM_X + J.armR.tip[0] * HS, gy + J.armR.tip[1] * HS, 0];
    const far: V3 = [hand[0] + 2.7 * Math.cos(th * DEG), hand[1] + 2.7 * Math.sin(th * DEG), 0];
    const done = F >= C.hitBack;
    const glow = 1 - 0.5 * u(C.back, C.hitBack);
    const cam = orb([track(F, [[C.back, -1.7], [C.hitBack - 5, -1.7], [C.hitBack + 3, 0.7, "io"]]), track(F, [[C.back, 3.7], [C.hitBack - 5, 3.7], [C.hitBack + 3, 2.4, "io"]]), 0], lerp(12, -5, p), lerp(12.6, 10.8, p), lerp(1.2, 1.7, p), 50, lerp(3, -2, p));
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: 11.5, blur: 10, k: 1.4, far: 0.34 }} exposure={1.05 + 0.15 * (1 - u(C.back, C.back + 16))} flash={0.6 * hit(C.hitBack, 5)} flashColor="#EFFFD0" impact={impactAt(C.hitBack)} shake={shake(F, C.hitBack, { amp: 26, dur: 16, seed: "slam" })}>
          {zone()}
          <pointLight position={[1.5, 5, 1.5]} color="#FFD98A" intensity={90 * (1 - u(C.back, C.back + 22)) + 120 * hit(C.hitBack, 6)} distance={50} decay={1.6} />
          <Casts key="hulk">
            <group position={[SLAM_X, gy, 0.05]}>{HR("hulk", { pose, scale: HS, mood: "angry", glow: 0.6 })}</group>
          </Casts>
          <Casts key="sentry">
            <group position={hand} rotation={[0, 0, (th - 90) * DEG]}>
              {HR("sentry", { pose: done ? FLY.recoil : mixPose(FLY.recoil, FLY.hover, 0.5), facing: 1, glow, wind: done ? 0 : 0.6, mood: "wide" })}
            </group>
          </Casts>
          <Burst frame={f2} fps={fps} start={C.hitBack} at={[far[0], 0.7, 0.4]} size={1.5} color={GAMMA} life={13} />
          {dustRing(C.hitBack + 1, 11, 34, far[0], 0)}
        </CineStage>
        <SpeedLines cx={0.62} cy={0.6} seed={f2} color="#FFFFFF" inner={420} count={22} thickness={1.4} opacity={0.7 * hit(C.hitBack, 6)} />
        <ActionWord text="KRAKOOM!" x={w * 0.5} y={h * 0.15} start={C.hitBack} duration={14} size={170} rotate={-6} color={GAMMA} />
        {words("back", C.swing, ["back"], 124, 3)}
      </>
    );
  };
  const backB = () => {
    const q = u(C.ground, C.swing);
    const quake = track(F, [[C.ground, 0.04], [C.brk, 0.62, "io"], [C.swing, 1, "out"]]);
    const rumble = 5 + 9 * u(C.ground, C.brk) + 16 * hit(C.brk, 9);
    const cam: CameraShot = { position: [lerp(-2.6, 1.2, q), lerp(3.0, 7.5, q), lerp(11.5, -9, q * q)], lookAt: [0, lerp(1.6, 4.5, q), lerp(-30, -62, q)], fov: 50, roll: lerp(-2, 3, q) };
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: 26, blur: 5, k: 1.0, far: 0.2 }} flash={0.2 * hit(C.brk, 5)} flashColor="#FFD0A0" shake={[(random(`qk-x-${F}`) - 0.5) * rumble, (random(`qk-y-${F}`) - 0.5) * rumble]}>
          {zone({ quake })}
          <Casts key="hulk">
            <group position={[SLAM_X, roadY(SLAM_X, 0), 0.05]}>{HR("hulk", { pose: keyed(F, [[C.ground, BRAWL.cross], [C.ground + 10, HULK.stagger, "io"], [C.brk, BRAWL.guard, "io"]]), scale: HS, mood: "angry", glow: 0.4 })}</group>
          </Casts>
          {/* dust blown up out of the cracks as they open */}
          {Array.from({ length: 22 }, (_, i) => {
            const z = -2 - (i / 22) * 62;
            const open = clamp01((quake * 1.15 - (i + 1) / 22) * 6);
            if (open <= 0) return null;
            const life = clamp01((F - C.ground) / 60);
            return <Puff key={i} at={[1.4 * Math.sin(i * 1.7), 0.8 + 2.4 * open + life * 2, z]} size={2.4 + 3 * open} color="#6E645C" k={0.3 * open * (1 - 0.5 * life)} />;
          })}
          {dustRing(C.brk + 2, 9, 40, -12, -24)}
          {dustRing(C.brk + 5, 8, 40, 12, -16)}
        </CineStage>
        {words("back", C.swing, ["ground", "break"], 124, 3)}
      </>
    );
  };

  // ============================================================ "They kept swinging until the power ran out"
  // Four blows in close-up, each slower and weaker than the last; then the fists stop coming.
  const swingShot = () => {
    const T = [C.swing + 6, C.swinging, C.swinging + 12, C.swinging + 24];
    const hx = -1.12;
    const sx = 1.08;
    const shrink = lerp(1, 0.86, u(C.out, C.two));
    const hPose: Pose = keyed(F, [[C.swing, BRAWL.guard], [T[0] + 1, BRAWL.rocked, "snap"], [T[1] - 4, HULK.wind, "io"], [T[1], BRAWL.jab, "snap"], [T[1] + 4, BRAWL.jab], [T[2] - 1, BRAWL.guard, "io"], [T[2] + 1, mixPose(BRAWL.guard, BRAWL.rocked, 0.7), "snap"], [T[3] - 5, mixPose(BRAWL.guard, HULK.wind, 0.6), "io"], [T[3], mixPose(BRAWL.jab, BRAWL.weak, 0.5), "io"], [C.ran, BRAWL.weak, "io"], [C.out + 6, HULK.stagger, "io"]]);
    const sPose: Pose = keyed(F, [[C.swing, HULK.wind], [T[0], BRAWL.jabUp, "snap"], [T[0] + 4, BRAWL.jabUp], [T[1] - 1, BRAWL.guard, "io"], [T[1] + 1, BRAWL.rocked, "snap"], [T[2] - 5, mixPose(BRAWL.guard, HULK.wind, 0.6), "io"], [T[2], mixPose(BRAWL.jabUp, BRAWL.weak, 0.4), "io"], [T[3] - 1, BRAWL.guard, "io"], [T[3] + 1, mixPose(BRAWL.guard, BRAWL.rocked, 0.5), "snap"], [C.ran - 4, mixPose(BRAWL.guard, HULK.wind, 0.4), "io"], [C.ran + 3, BRAWL.weak, "io"], [C.out + 8, HULK.stagger, "io"]]);
    const power = 1 - u(C.swing, C.ran + 4);
    const seg = F < T[1] - 6 ? 0 : F < T[2] - 6 ? 1 : F < T[3] - 6 ? 2 : F < C.ran - 3 ? 3 : 4;
    const lp = u(C.swing, C.two);
    const cam =
      seg === 0 ? orb([hx + 0.3, 3.45, 0], 15, 5.0, 3.2, 46, 4) : seg === 1 ? orb([sx - 0.25, 2.72, 0], -15, 4.6, 2.5, 46, -4) : seg === 2 ? orb([hx + 0.3, 3.45, 0], 10, 4.3, 3.3, 46, -3) : seg === 3 ? orb([sx - 0.25, 2.72, 0], -10, 3.9, 2.6, 46, 3) : orb([0, 2.6, 0], lerp(4, -4, lp), lerp(8.6, 7.6, u(C.ran - 3, C.two)), 1.6, 50, 0);
    const str = [1, 0.85, 0.55, 0.35];
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.hypot(cam.position[0] - (seg % 2 ? sx : hx), cam.position[2]), blur: 12, k: 1.7, far: 0.5 }} exposure={1.05 - 0.12 * (1 - power)} flash={T.reduce((s0, t, i) => s0 + 0.2 * str[i] * hit(t, 3), 0)} flashColor="#FFF0C8" shake={addShake(shake(F, T[0], { amp: 16, dur: 7, seed: "w0" }), shake(F, T[1], { amp: 16, dur: 7, seed: "w1" }), shake(F, T[2], { amp: 9, dur: 6, seed: "w2" }), shake(F, T[3], { amp: 6, dur: 6, seed: "w3" }))}>
          {zone({ fire: 0.5 + 0.5 * power })}
          <pointLight position={[0.6, 3, 1.4]} color="#FFD98A" intensity={30 * power} distance={30} decay={1.7} />
          <Casts key="hulk">
            <group position={[hx, roadY(hx, 0), 0.05]}>{HR("hulk", { pose: hPose, scale: HS * shrink, mood: power > 0.2 ? "angry" : "sad", glow: 0.3 + 0.3 * power })}</group>
          </Casts>
          <Casts key="sentry">
            <group position={[sx, roadY(sx, 0), 0]}>{HR("sentry", { pose: sPose, facing: -1, glow: 0.85 * power, mood: power > 0.2 ? "angry" : "sad" })}</group>
          </Casts>
          {T.map((t, i) => (
            <Burst key={i} frame={f2} fps={fps} start={t} at={i % 2 ? [0.72, 2.75, 0.3] : [-0.5, 3.45, 0.3]} size={0.75 * str[i]} color={i % 2 ? GAMMA : SUN} life={8} />
          ))}
        </CineStage>
        {words("swing", C.two, ["swinging", "out"], 124, 3)}
      </>
    );
  };

  // ============================================================ "Two tired men. Bruce Banner. Bob Reynolds. So who won?"
  const BX = -1.25;
  const RX = 1.25;
  const men = (o: { fire?: number } = {}) => {
    const breath = (ph: number) => mixPose(BRAWL.knees, BRAWL.slump, 0.25 + 0.2 * Math.sin(F * 0.13 + ph));
    const wisp = 1 - u(C.two, C.bruce);
    return (
      <>
        {zone({ fire: o.fire ?? 0.45, moonPower: 2.3, embers: false })}
        <Casts key="banner">
          <group position={[BX, roadY(BX, 0), 0.05]}>{HR("banner", { pose: breath(0), mood: "sad", glow: 0 })}</group>
        </Casts>
        <Casts key="bob">
          <group position={[RX, roadY(RX, 0), 0]}>{HR("bob", { pose: breath(2), facing: -1, mood: "sad", glow: 0 })}</group>
        </Casts>
        {/* the last of the power leaving them */}
        {wisp > 0.02
          ? Array.from({ length: 14 }, (_, i) => {
              const q = ((F - C.two) * 0.03 + i / 14) % 1;
              const left = i % 2 === 0;
              return <Flare key={i} at={[(left ? BX : RX) + 0.5 * Math.sin(i * 2.1 + q * 4), 0.8 + q * 3.6, 0.3]} size={0.25 + 0.3 * (1 - q)} color={left ? "#8CFF5A" : "#FFD23C"} power={2.4} k={0.5 * wisp * (1 - q)} />;
            })
          : null}
      </>
    );
  };
  const endA = () => {
    const p = u(C.two, C.bruce);
    const cam = orb([0, 1.5, 0], lerp(-7, 3, p), lerp(8.8, 7.8, p), lerp(1.5, 1.3, p), 50, lerp(2, -1, p));
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: 8.4, blur: 11, k: 1.6, far: 0.45 }} exposure={0.98}>
          {men()}
        </CineStage>
        <WordCaptions words={W("end", 0, 3)} end={C.bruce - 2} emphasis={["tired"]} y={CAP_Y} highlight={GAMMA} />
      </>
    );
  };
  const face = (who: "banner" | "bob", x: number, t0: number, t1: number, name: string, from: number, to: number, sd: 1 | -1) => {
    const p = u(t0, t1);
    const hh = who === "banner" ? 0.9 : 1.0;
    const gy = roadY(x, 0) - 0.95;
    const eye = gy + 2.42 * hh;
    const cam: CameraShot = { position: [x + sd * lerp(0.9, 0.5, p), eye + 0.1, lerp(3.5, 3.1, p)], lookAt: [x, eye - 0.1, 0], fov: 40, roll: sd * lerp(3, 1, p) };
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: cam.position[2], blur: 15, k: 2.0, far: 0.8 }} exposure={0.98}>
          {zone({ fire: 0.45, moonPower: 2.3, embers: false })}
          <group position={[x, gy, 0]}>{HR(who, { pose: { view: 0, armR: [10, 4], armL: [-10, -4] }, head: sd * 4 + 2 * Math.sin(F * 0.12), mood: "sad", glow: 0 })}</group>
        </CineStage>
        <WordCaptions words={W("end", from, to)} end={t1} emphasis={name.toLowerCase().split(" ")} y={CAP_Y} highlight={who === "banner" ? GAMMA : SUN} />
      </>
    );
  };
  const endD = () => {
    const q = u(C.so, C.end);
    const e = 1 - (1 - q) ** 2;
    const cam: CameraShot = { position: [lerp(0.2, 1.2, e), lerp(2.2, 8, e), lerp(9.5, 15.5, e)], lookAt: [0, lerp(1.4, 1.2, e), lerp(0, -5, e)], fov: 50, roll: lerp(-1, 2, q) };
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.hypot(cam.position[1], cam.position[2]), blur: 6, k: 1.0, far: 0.25 }} exposure={0.98} shake={shake(F, C.won, { amp: 8, dur: 10, seed: "won" })}>
          {men({ fire: 0.6 })}
        </CineStage>
        <Caption lines={["SO *WHO WON?*"]} start={C.so} end={C.end + 2} y={CAP_Y} size={150} highlight={GAMMA} />
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hookA },
    { from: cutB, render: hookB },
    { from: C.beaten, push: "left", render: beatenShot },
    { from: C.arena, push: "up", render: arenaShot },
    { from: C.call, push: "left", render: callShot },
    { from: C.suns, push: "up", render: sunsA },
    { from: C.hit, render: sunsB },
    { from: C.back, push: "left", render: backA },
    { from: C.ground, render: backB },
    { from: C.swing, push: "up", render: swingShot },
    { from: C.two, push: "left", render: endA },
    { from: C.bruce - 2, render: () => face("banner", BX, C.bruce - 2, C.bob - 2, "BRUCE BANNER", 3, 5, 1) },
    { from: C.bob - 2, render: () => face("bob", RX, C.bob - 2, C.so, "BOB REYNOLDS", 5, 7, -1) },
    { from: C.so, render: endD },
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
      {audio ? <Audio src={staticFile("audio/hulk/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
