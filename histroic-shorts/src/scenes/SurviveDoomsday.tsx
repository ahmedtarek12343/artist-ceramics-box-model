import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Doom, DoomProps } from "../characters/Doom";
import { Pose } from "../characters/Figure";
import { Hero, HeroProps, heroJoints, HeroWho } from "../characters/Hero";
import { Casts, CineStage, Flare, Puff } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { Bolt3D, V3 } from "../comic3d/InkTube";
import { Caption } from "../comic3d/overlays/Caption";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { addShake, boilStep, lerp, onTwos, punchIn, shake, smooth01 } from "../comic3d/timing";
import timeline from "../data/survive.timeline.json";
import { track } from "./armyPoses";
import { Impact } from "./fightFx";

// "Who might not survive Avengers: Doomsday?": the formula of the witches Short (one hook, three names, a recap,
// a question), in the cinematic 3D look. Steve, Loki and Magneto wear their trailer looks.
const C = timeline.cues;
export const SURVIVE_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const GREEN = "#7DFF5A";
const hot = (col: string, k: number) => new THREE.Color(col).multiplyScalar(k);
const add3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const camOf = (pos: V3, la: V3, roll = 0, fov = 50): CameraShot => ({ position: pos, lookAt: la, fov, roll });

// ================================================================== Doom's hall in Latveria
const STONE = new THREE.MeshStandardMaterial({ color: "#3A3A44", roughness: 0.82 });
const STONE_D = new THREE.MeshStandardMaterial({ color: "#26262E", roughness: 0.9 });
const FLOOR = new THREE.MeshStandardMaterial({ color: "#2A2A32", roughness: 0.32, metalness: 0.25 });
const BANNER = new THREE.MeshStandardMaterial({ color: "#1E5A2A", roughness: 0.9, side: THREE.DoubleSide });
const IRON = new THREE.MeshStandardMaterial({ color: "#6A6E7A", roughness: 0.45, metalness: 0.8 });
const PILLAR_GEO = new THREE.CylinderGeometry(0.55, 0.62, 14, 16);
const BOWL_GEO = new THREE.CylinderGeometry(0.42, 0.22, 0.32, 16);
const DAIS_Z = -2.6;
const DAIS_H = 2.5;

/** A brazier of green fire: an iron bowl on a stand, a flickering flame, and the light it throws. */
const Brazier: React.FC<{ at: V3; frame: number; k?: number; seed: string }> = ({ at, frame, k = 1, seed }) => {
  const fl = 0.8 + 0.2 * Math.sin(frame * 0.9 + random(seed) * 9) + 0.08 * Math.sin(frame * 2.3);
  return (
    <group position={at}>
      <mesh position={[0, 0.55, 0]} material={IRON}>
        <cylinderGeometry args={[0.06, 0.1, 1.1, 8]} />
      </mesh>
      <mesh position={[0, 1.2, 0]} geometry={BOWL_GEO} material={IRON} castShadow />
      <Flare at={[0, 1.55, 0]} size={1.1 * fl * k} color={GREEN} power={2.2} k={0.85} />
      <Flare at={[0, 1.42, 0]} size={0.5 * fl * k} color="#E8FFD8" power={2.5} k={0.9} />
      <pointLight position={[0, 1.8, 0]} color={GREEN} intensity={9 * fl * k} distance={9} decay={1.6} />
    </group>
  );
};

const Hall: React.FC<{ frame: number; flash?: number; fire?: number }> = ({ frame, flash = 0, fire = 1 }) => {
  const dust = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ x: (random(`hd-x${i}`) - 0.5) * 9, y: random(`hd-y${i}`) * 7, z: 3 - random(`hd-z${i}`) * 12, s: 0.03 + random(`hd-s${i}`) * 0.05 })), []);
  return (
    <>
      <hemisphereLight args={["#5A6A9A", "#1A1016", 0.55 + 1.6 * flash]} />
      {/* moonlight through the window behind Doom, and a cold key from the front */}
      <directionalLight position={[2, 9, -14]} intensity={2.4} color="#9AB4FF" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-12, 12, 12, -12, 1, 50]} />
      </directionalLight>
      <directionalLight position={[-5, 6, 10]} intensity={0.9 + 2.2 * flash} color="#C8D0FF" />
      {/* floor, dais, back wall with the tall window and Doom's banners */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={FLOOR}>
        <planeGeometry args={[30, 40]} />
      </mesh>
      {[0, 1].map((i) => (
        <mesh key={`st${i}`} position={[0, DAIS_H * (0.5 - i * 0.25), DAIS_Z + 0.3 * i]} receiveShadow castShadow material={i ? STONE_D : STONE}>
          <boxGeometry args={[5.4 - i * 0.0, DAIS_H * (1 - i * 0.5), 3.2 + i * 0.6]} />
        </mesh>
      ))}
      <mesh position={[0, 7, -9]} receiveShadow material={STONE_D}>
        <boxGeometry args={[30, 14, 0.6]} />
      </mesh>
      {/* the window: a pointed arch of stormy night with the moon */}
      <mesh position={[0, 6.4, -8.66]}>
        <planeGeometry args={[3.2, 7.6]} />
        <meshBasicMaterial color={hot("#3A4E8A", 0.9 + 2.5 * flash)} toneMapped={false} />
      </mesh>
      <mesh position={[0, 10.2, -8.65]} rotation={[0, 0, Math.PI / 4]}>
        <planeGeometry args={[2.26, 2.26]} />
        <meshBasicMaterial color={hot("#3A4E8A", 0.9 + 2.5 * flash)} toneMapped={false} />
      </mesh>
      <Flare at={[0.7, 8.3, -8.5]} size={1.6} color="#DDE6FF" power={1.6} k={0.8} />
      {[-1, 1].map((sd) => (
        <group key={`bn${sd}`} position={[sd * 3.4, 7.2, -8.6]}>
          <mesh material={BANNER} position={[0, 0, 0]}>
            <planeGeometry args={[1.8, 8.4]} />
          </mesh>
          <mesh position={[0, 1.8, 0.02]}>
            <circleGeometry args={[0.45, 24]} />
            <meshStandardMaterial color="#9AA0AE" roughness={0.4} metalness={0.7} />
          </mesh>
        </group>
      ))}
      {/* two rows of pillars */}
      {[-1, 1].flatMap((sd) =>
        [-6.5, -2.5, 1.5, 5.5].map((z, i) => (
          <mesh key={`p${sd}${i}`} position={[sd * 4.6, 7, z]} geometry={PILLAR_GEO} material={STONE} castShadow receiveShadow />
        )),
      )}
      {[-1, 1].flatMap((sd) => [-4.5, -0.5].map((z, i) => <Brazier key={`br${sd}${i}`} at={[sd * 3.3, 0, z]} frame={frame} k={fire} seed={`br${sd}${i}`} />))}
      {dust.map((d, i) => (
        <Flare key={`d${i}`} at={[d.x + Math.sin(frame * 0.02 + i) * 0.2, (d.y + frame * 0.004 * (1 + (i % 3))) % 7, d.z]} size={d.s} color="#B8FFB0" power={1.4} k={0.6} />
      ))}
    </>
  );
};

/** Green fire round the three on the floor: a ring of flame. */
const FireRing: React.FC<{ c: V3; r: number; k: number; frame: number }> = ({ c, r, k, frame }) => {
  if (k <= 0.01) return null;
  const n = 26;
  return (
    <group>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const fl = 0.75 + 0.25 * Math.sin(frame * 1.3 + i * 2.1);
        return <Flare key={i} at={[c[0] + Math.cos(a) * r, 0.2 + 0.1 * fl, c[2] + Math.sin(a) * r * 0.75]} size={0.42 * Math.min(1.4, k) * fl} color={GREEN} power={1.7} k={0.75} />;
      })}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[c[0], 0.02, c[2]]} scale={[1, 0.75, 1]}>
        <ringGeometry args={[r - 0.08, r + 0.08, 64]} />
        <meshBasicMaterial color={hot(GREEN, 1.3 * Math.min(1.3, k))} toneMapped={false} transparent opacity={Math.min(1, k)} />
      </mesh>
      <pointLight position={[c[0], 0.6, c[2] + 0.8]} color={GREEN} intensity={11 * k} distance={6} decay={1.5} />
    </group>
  );
};

export const SurviveDoomsday: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const stage = { sky: "#05060C", exposure: 1.05, bloom: 0.7, bloomRadius: 0.7 };
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) => <Hero who={who} frame={f2} fps={fps} boil={boil} shadow={false} name={who} {...p} />;
  /** A hero card standing in the set (casts a real shadow). */
  const man = (who: HeroWho, at: V3, p: Partial<HeroProps> & { sc?: number } = {}) => {
    const { sc = 1, ...rest } = p;
    return (
      <Casts key={`${who}-${rest.name ?? ""}`}>
        <group position={at} scale={sc}>
          {HR(who, rest)}
        </group>
      </Casts>
    );
  };
  // the witches' Doom (the drawn Doom card), lit by the set
  const DS = 1.6;
  const DM = (p: Partial<DoomProps> = {}, at: V3 = [0, 0, 0]) => {
    const eg = p.eyeGlow ?? 0.85;
    const fl = 0.85 + 0.15 * Math.sin(F * 0.8);
    return (
      <React.Fragment key="doom">
        <Casts>
          <Doom frame={f2} fps={fps} name="doom" scale={DS} eyeGlow={eg} wind={Math.sin(f2 * 0.07) * 0.5} shadow={false} {...p} position={at} />
        </Casts>
        {[-1, 1].map((sd) => (
          <Flare key={`de${sd}`} at={[at[0] + sd * 0.09 * DS, at[1] + 2.11 * DS, at[2] + 0.2]} size={0.28 * DS * fl} color={GREEN} power={4} k={0.85 * eg} />
        ))}
      </React.Fragment>
    );
  };
  /** Where Doom's hand is (side -1 = his left, on screen left). */
  const dHand = (at: V3, sd: 1 | -1, arm: number, fore: number, along = 0.5): V3 => {
    const a = (arm * Math.PI) / 180;
    const b = ((arm + fore) * Math.PI) / 180;
    return [at[0] + DS * sd * (0.48 + 0.35 * Math.sin(a) + along * Math.sin(b)), at[1] + DS * (1.72 - 0.35 * Math.cos(a) - along * Math.cos(b)), at[2] + 0.06];
  };

  // ============================================================ THE HOOK: Doom, then the three who might not make it
  const tSv = C.survive;
  const tAv = C.avengers;
  const tDd = C.doomsday;
  const D0: V3 = [0, DAIS_H, DAIS_Z];
  const ROW_Z = 1.6;
  const THREE_AT: [HeroWho, V3][] = [
    ["steveciv", [-1.25, 0, ROW_Z]],
    ["loki", [0, 0, ROW_Z + 0.35]],
    ["magneto2", [1.25, 0, ROW_Z]],
  ];
  const hook = () => {
    // Doom: one hand up full of green fire, then both arms up on "Doomsday"
    const armR = track(F, [[0, 118], [tDd - 4, 118], [tDd, 162, "out"]]);
    const foreR = track(F, [[0, 26], [tDd - 4, 26], [tDd, 8, "out"]]);
    const armL = track(F, [[0, 18], [tDd - 4, 22], [tDd, 158, "out"]]);
    const foreL = track(F, [[0, 12], [tDd - 4, 12], [tDd, 8, "out"]]);
    const handR = dHand(D0, 1, armR, foreR, 0.62);
    const handL = dHand(D0, -1, armL, foreL, 0.62);
    // the camera: close on Doom, then pulled back over the three on "survive"
    const pull = u(tSv - 2, tSv + 16);
    const P0: V3 = [0.5, DAIS_H + 2.11 * DS - 0.3, 1.9];
    const L0: V3 = [0.4, DAIS_H + 2.11 * DS - 1.0, DAIS_Z];
    const P1: V3 = [0, 3.0, 10.5];
    const L1: V3 = [0, 3.68, -0.5];
    let pos = mix3(add3(P0, [0, 0, -0.35 * u(0, tSv)]), P1, pull);
    pos = add3(pos, [0, 0.9 * Math.sin(Math.PI * pull), 0]);
    pos = add3(pos, [0.25 * u(tSv + 16, C.steve), -0.1 * u(tSv + 16, C.steve), -0.5 * u(tSv + 16, C.steve)]);
    const la = mix3(L0, L1, pull);
    const ring = u(tAv - 1, tAv + 5) * (1 + 0.6 * hit(tAv, 5));
    const flash = 0.3 * hit(0, 6) + 0.25 * hit(tAv, 5) + 0.45 * hit(tDd, 6);
    const moods: Record<string, Partial<HeroProps>> = {
      steveciv: { mood: "angry", facing: -1, armR: 34, armL: 12, expr: F >= tDd && F < tDd + 14 ? "grit" : undefined },
      loki: { mood: F >= tAv ? "wide" : "neutral", armR: 12, armL: 12 },
      magneto2: { mood: "angry", armR: 22 + 28 * u(tDd, tDd + 8), armL: 22 + 28 * u(tDd, tDd + 8), wind: 0.3 + 0.5 * hit(tDd, 8) },
    };
    return (
      <>
        <CineStage {...stage} camera={camOf(pos, la, lerp(-3, 1.5, pull))} fog={[14, 40]} fogColor="#0A0E14" lens={{ focus: Math.hypot(pos[0] - la[0], pos[1] - la[1], pos[2] - la[2]) * (pull > 0.5 ? 0.82 : 1), blur: 4, k: 1.1, far: 0.12 }} flash={0.06 * hit(0, 3) + 0.1 * hit(tDd, 4)} flashColor="#E8FFE0" punch={punchIn(F, fps, 0, 0.05, 10) * punchIn(F, fps, tDd, 0.06, 10)} shake={addShake(addShake(shake(F, 0, { amp: 12, dur: 10, seed: "h0" }), shake(F, tAv, { amp: 6, dur: 8, seed: "h1" })), shake(F, tDd, { amp: 20, dur: 12, seed: "h2" }))}>
          <Hall frame={F} flash={flash} fire={1 + 0.8 * hit(tDd, 8)} />
          {DM({ armR, foreR, armL, foreL, eyeGlow: 0.85 + 0.15 * hit(0, 8) + 0.15 * hit(tDd, 8), magic: 0.85 + 0.15 * Math.sin(F * 0.6), wind: 0.3 + 0.7 * hit(tDd, 10) }, D0)}
          <Flare at={handR} size={1.0 + 0.25 * Math.sin(F * 1.1) + 1.2 * hit(tDd, 8)} color={GREEN} power={2.4} k={0.8} />
          <pointLight position={add3(handR, [0, 0, 0.8])} color={GREEN} intensity={14 + 30 * hit(tDd, 8)} distance={8} decay={1.5} />
          {F >= tDd ? <Flare at={handL} size={1.0 + 1.2 * hit(tDd, 8)} color={GREEN} power={2.4} k={0.8} /> : null}
          {THREE_AT.map(([who, at]) => man(who, at, { ...moods[who], glow: 0.4, frame: f2 }))}
          <FireRing c={[0, 0, ROW_Z + 0.1]} r={2.3} k={ring} frame={F} />
          {/* on "Doomsday": green lightning from both hands up into the dark */}
          {F >= tDd && F < tDd + 9 ? <Bolt3D from={handR} to={add3(handR, [1.6, 6, -2])} seed={`ddR-${f2}`} color={GREEN} radius={0.08} jag={0.1} /> : null}
          {F >= tDd && F < tDd + 9 ? <Bolt3D from={handL} to={add3(handL, [-1.6, 6, -2])} seed={`ddL-${f2}`} color={GREEN} radius={0.08} jag={0.1} /> : null}
          <Impact frame={f2} start={tDd} at={add3(handR, [0, 0.1, 0.2])} size={0.6} color="#D8FFC8" hot={GREEN} life={10} rays={12} sparks={10} />
          <Impact frame={f2} start={tDd} at={add3(handL, [0, 0.1, 0.2])} size={0.6} color="#D8FFC8" hot={GREEN} life={10} rays={12} sparks={10} />
          {[0, 1, 2].map((i) => (
            <Puff key={`sm${i}`} at={[-2.2 + i * 2.2 + Math.sin(F * 0.03 + i) * 0.3, 0.4, ROW_Z - 1.4]} size={2.4} color="#1A2A1E" k={0.35 * ring} />
          ))}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.38} seed={f2} color="#E8FFE0" inner={440} count={20} thickness={1.3} opacity={0.6 * hit(tDd, 7)} />
        <Caption lines={["WHO MIGHT NOT", "*SURVIVE*", "*DOOMSDAY?*"]} start={-12} end={C.steve + 8} y={0.5} size={104} highlight={GREEN} />
      </>
    );
  };

  const rest = () => <AbsoluteFill style={{ background: "#000" }} />;
  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hook },
    { from: C.steve, push: "left", render: rest },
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
      {audio ? <Audio src={staticFile("audio/survive/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
