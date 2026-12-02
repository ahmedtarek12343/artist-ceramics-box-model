import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { mouthAt, MouthCue } from "../characters/rig";
import { CameraShot, ComicStage } from "../comic3d/ComicStage";
import { InkShape } from "../comic3d/InkShape";
import { Bolt3D, InkTube, V3 } from "../comic3d/InkTube";
import { Lightning } from "../comic3d/Lightning";
import { getFlatMaterial } from "../comic3d/materials";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { ShockLines, SweatDrop } from "../comic3d/overlays/ComicSymbols";
import { SpeechBubble } from "../comic3d/overlays/SpeechBubble";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { SplitPanel } from "../comic3d/overlays/SplitPanel";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { ComicPalette, INK, sentryDoomPalette } from "../comic3d/palette";
import { ellipse, mirror, Pt, smooth, starburst } from "../comic3d/shapes";
import { addShake, CALM, clamp01, gesture, lerp, LOOSE, onTwos, punchIn, shake, smooth01, spr, squashPop, srand } from "../comic3d/timing";
import timeline from "../data/timeline.json";
import noCues from "../../public/audio/vo_no.mouth.json";
import { BattleWorld, DOOM_Z, SENTRY_CHEST_Y, SENTRY_FLOAT, SENTRY_HEAD_Y, SENTRY_SCALE } from "./BattleWorld";
import { Burst, VoidCreep, VoidIris } from "./fx";

// ------------------------------------------------------------------ timing (all from the voiceover)
const FPS = timeline.fps;
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const clean = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");
/** Frame a word is spoken (for the few beats that have no named cue). */
const wf = (id: string, word: string, nth = 0) => {
  const hits = L[id].words.filter((w) => clean(w.w) === word);
  return Math.round((hits[nth] ?? L[id].words[0]).t * FPS);
};
const W = (id: string, a: number, b?: number) => L[id].words.slice(a, b);
/** Cue frames written by scripts/use_vo.py: every cut and acting beat hangs off these. */
const C = timeline.cues;
export const TOTAL_FRAMES = C.end;
export const HOOK_FRAMES = C.power;

const GREEN = "#7DFF5A";
// Doom seen from behind, standing on the terrace (over-the-shoulder shots), and where his raised hand ends up
const DOOM_BACK: [number, number, number] = [0.7, 0, 3.6];
const DOOM_HAND: [number, number, number] = [DOOM_BACK[0] + 1.03, 2.36, DOOM_BACK[2] + 0.03];

// A bulky helmeted war-god silhouette, drawn as one half so it can be torn down the middle.
const GOD_HALF: Pt[] = [
  [0, 2.6], [0.12, 3.2], [0.3, 2.7], [0.55, 2.5], [0.62, 2.0], [0.5, 1.6], [1.25, 1.5], [1.5, 0.9], [1.35, -0.2], [1.0, -0.3], [0.95, 0.4], [0.8, -0.6], [0.9, -2.2], [0.3, -2.3], [0.2, -1.0],
  [0, -1.1], [0.14, -0.6], [-0.08, -0.1], [0.12, 0.5], [-0.1, 1.0], [0.1, 1.6], [-0.06, 2.1],
];

export const SentryVsDoom: React.FC<{ palette?: ComicPalette; audio?: boolean }> = ({ palette = sentryDoomPalette, audio = true }) => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const halftone = { dotSize: 8, angle: 45, strength: 0.55 };
  const stage = { palette, halftone };
  const amp = timeline.amp[Math.min(timeline.amp.length - 1, f2)] ?? 0;
  const whipIn = (t: number) => 1 - smooth01((F - t) / 5);
  const whipOut = (t: number) => smooth01((F - (t - 5)) / 5);

  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  /** A lightning fork in the sky for a few frames after t (re-drawn once, so it flickers). */
  const sky = (...ts: number[]) => {
    const t = ts.find((x) => F >= x && F < x + 6);
    return t === undefined ? undefined : `${t}-${Math.floor((F - t) / 3)}`;
  };
  /** Two-frame impact frame on the very biggest hits. */
  const impactAt = (t: number) => F >= t && F < t + 2;
  const sentryChest = (float: number) => SENTRY_SCALE * (float + 1.35);
  const sentryIdle = { storm: 1, expression: "angry" as const, glow: 1, armL: 62, armR: 62, foreL: -34, foreR: -34, head: -4 };

  // ============================================================ HOOK
  // A: the approved frame-0 image, now with a crash zoom
  const hookA = () => {
    const flash = Math.max(hit(0, 3.5) * 0.8, hit(C.hBeats - 15, 3.5) * 0.7);
    const crash = 1 - (1 - clamp01(F / 9)) ** 3;
    const drift = u(9, C.hBeats);
    const cam: CameraShot = { position: [lerp(1.0, 0.75, crash), 0.45, lerp(7.3, 5.7, crash) - 0.35 * drift], lookAt: [0, lerp(4.0, 4.25, crash), -1.5], fov: 46, roll: lerp(-5, -1, crash) };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={flash} shake={addShake(shake(F, 0, { amp: 16, dur: 10, seed: "k1" }), shake(F, C.hBeats - 15, { amp: 12, dur: 9, seed: "k2" }))}>
          <BattleWorld frame={F} palette={palette} skyStrike={sky(0, C.hBeats - 15)} sentry={{ ...sentryIdle, wind: lerp(0.9, 0.5, spr(f2, fps, 0, LOOSE)) }} doom={{ mode: "silhouette", armR: 150, foreR: -18, armL: 10, magic: 0.6 + 0.4 * spr(f2, fps, 6) }} voids={[{ rise: lerp(0.9, 1, spr(f2, fps, 0, LOOSE)) }]} />
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.34} seed={f2} color={palette.flash} inner={760} count={22} thickness={1.4} opacity={0.35 + 0.5 * flash} />
        <ActionWord text="KRA-KOOM!" x={w * 0.5} y={h * 0.075} start={-6} duration={C.hBeats - 8} size={150} rotate={-7} color={palette.flash} />
        <Caption lines={["DOOM BEATS", "*THE SENTRY*"]} start={-12} y={0.71} highlight={palette.flash} />
      </>
    );
  };

  // B (on ones): the bolt lands on "beats", the lightning dies, the Sentry drops out of the sky
  const hookB = () => {
    const fallAt = C.hSentry - 2;
    const land = fallAt + 12;
    const q = clamp01((F - fallAt) / 12);
    const float = SENTRY_FLOAT * (1 - q * q) + (F < fallAt ? 0.18 * Math.sin(clamp01((F - C.hBeats) / 8) * Math.PI) : 0);
    const down = F >= land;
    const sq = down ? squashPop(F, fps, land, 0.22) : squashPop(F, fps, C.hBeats, 0.16);
    const lookY = lerp(sentryChest(float) * 0.9 + 0.5, 2.1, q);
    const cam: CameraShot = { position: [0.9, lerp(1.1, 0.7, q), lerp(5.3, 4.5, u(C.hBeats, C.hWithout))], lookAt: [0, lookY, -1.5], fov: 46, roll: lerp(5, 2, q) };
    const voidLash = spr(F, fps, land, { damping: 9, stiffness: 150, mass: 0.8 });
    return (
      <>
        <ComicStage
          {...stage}
          camera={cam}
          flash={0.75 * hit(C.hBeats, 3)}
          flashColor={GREEN}
          impact={impactAt(C.hBeats)}
          punch={punchIn(F, fps, C.hBeats, 0.12, 6)}
          shake={addShake(shake(F, C.hBeats, { amp: 26, dur: 12, seed: "hb1" }), shake(F, land, { amp: 20, dur: 11, seed: "hb2" }))}
        >
          <BattleWorld
            frame={F}
            palette={palette}
            ones
            sentry={{
              float,
              storm: hit(C.hBeats, 3),
              expression: F > land + 5 ? "sad" : "shocked",
              glow: 0,
              armL: lerp(112, 22, q),
              armR: lerp(112, 22, q),
              foreL: lerp(-25, 14, q),
              foreR: lerp(-25, 14, q),
              head: lerp(-12, 20, q),
              lean: lerp(-8, 15, q),
              wind: lerp(-0.8, 0.3, q),
              squash: sq,
            }}
            doom={{ mode: "silhouette", position: [-0.15, lerp(-1.62, -3.4, u(C.hBeats + 4, C.hBeats + 12)), 3.3], armR: 150, foreR: -18, armL: 10, magic: 1 - u(C.hBeats + 3, C.hBeats + 10) }}
            voids={[{ rise: 1, scale: lerp(2.1, 2.45, u(C.hBeats, C.hWithout)), lash: voidLash }]}
          >
            {F < C.hBeats + 9 ? (
              <group position={[0, 0, -1.32]}>
                <Lightning from={[0.6, 0.4]} to={[0.12, sentryChest(float)]} seed={`hk-${F}`} color={GREEN} width={0.2} segments={8} branches={2} />
              </group>
            ) : null}
            <Burst frame={F} fps={fps} start={C.hBeats} at={[0.1, sentryChest(SENTRY_FLOAT) - 0.2, -1.3]} size={0.8} color={GREEN} life={10} />
            <Burst frame={F} fps={fps} start={land} at={[0, 0.3, -1.3]} size={1.5} color="#D9D6F2" core="#FFFFFF" life={14} squashY={0.4} />
          </BattleWorld>
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.4} seed={F} color={down ? palette.accent : GREEN} inner={780} count={24} thickness={1.6} opacity={down ? 0.55 : 0.8} />
        <ActionWord text="KRAK!" x={w * 0.28} y={h * 0.13} start={C.hBeats} duration={12} size={180} rotate={-10} color="#B6FF5C" shadow={palette.accent} />
        <ActionWord text="THUD!" x={w * 0.7} y={h * 0.2} start={land} size={150} rotate={8} color="#FFFFFF" shadow={INK} />
        <Caption lines={["DOOM BEATS", "*THE SENTRY*"]} start={-12} y={0.8} highlight={palette.flash} />
      </>
    );
  };

  const doomCam = (t0: number, t1: number, wi: number): CameraShot => {
    const p = u(t0, t1);
    return { position: [lerp(-1.3, -1.0, p) - wi * 6, lerp(0.7, 0.85, p), lerp(-1.9, -1.3, p)], lookAt: [-0.4 - wi * 6, 1.75, DOOM_Z], fov: 40, roll: 3 };
  };
  const sentryFaceCam = (p: number): CameraShot => ({ position: [0.5, SENTRY_HEAD_Y - 0.9, lerp(3.6, 3.1, p)], lookAt: [0, SENTRY_HEAD_Y - 0.05, -1.5], fov: 34, roll: -4 });
  const doomFaceCam = (p: number): CameraShot => ({ position: [-0.5, 1.35, lerp(0.2, 0.55, p)], lookAt: [0, 2.05, DOOM_Z], fov: 34, roll: 4 });

  // C1: whip to Doom, who calmly lowers his hand
  const hookC1 = () => {
    const wi = whipIn(C.hWithout);
    const lower = spr(f2, fps, C.hWithout + 7, CALM);
    return (
      <>
        <ComicStage {...stage} camera={doomCam(C.hWithout, C.hSingle, wi)} keyLight={[-5, 6, -4]} flash={0.14 * (1 - lower)} flashColor={GREEN} whipBlur={wi * 60}>
          <BattleWorld frame={F} palette={palette} doom={{ mode: "front", armR: 8 + 107 * (1 - lower), foreR: 6 + 30 * (1 - lower), armL: 10, magic: 1 - lower, eyeGlow: 0.9 - 0.3 * lower, wind: 0.25 + 0.6 * hit(C.hWithout, 8) }} />
        </ComicStage>
        <Caption lines={["WITHOUT A", "*SINGLE PUNCH*"]} start={C.hWithout + 3} y={0.71} />
      </>
    );
  };

  // C2: punch in on the mask, "0 PUNCHES" stamps on the word
  const hookC2 = () => {
    const p = u(C.hSingle, C.power);
    const stamp = spr(f2, fps, C.hPunch - 1);
    return (
      <>
        <ComicStage {...stage} camera={doomFaceCam(p)} keyLight={[-5, 6, -4]} flash={0.2 * hit(C.hPunch, 5)} flashColor={GREEN} punch={punchIn(F, fps, C.hSingle, 0.1, 8) * punchIn(F, fps, C.hPunch, 0.1, 14)} shake={shake(F, C.hPunch, { amp: 16, dur: 11, seed: "hp" })}>
          <BattleWorld frame={F} palette={palette} doom={{ mode: "front", head: 6 * stamp, eyeGlow: 0.6 + 0.4 * stamp, squash: squashPop(f2, fps, C.hPunch, 0.05) }} />
        </ComicStage>
        {F >= C.hPunch ? <SpeedLines cx={0.5} cy={0.42} seed={f2} color={GREEN} inner={640} count={26} thickness={1.4} opacity={0.65} /> : null}
        <ActionWord text="0 PUNCHES" x={w * 0.5} y={h * 0.115} start={C.hPunch - 1} size={175} rotate={-6} color={palette.accent} shadow={INK} stroke="#FFFFFF" />
        <Caption lines={["WITHOUT A", "*SINGLE PUNCH*"]} start={C.hWithout + 3} y={0.71} />
      </>
    );
  };

  // ============================================================ POWER
  // After the hook the pace calms down: one clear event per beat, one continuous camera move per scene.
  const sun = (scale: number, seedStep: number) => (
    <group position={[0, SENTRY_CHEST_Y + 0.4, -2.7]} scale={Math.max(0.001, scale)}>
      <InkShape pts={starburst(0, 0, 3.3, 4.6, 16, `sun-${seedStep}`)} fill={palette.heroA} ink={0.1} shade={0.85} seed="sunray" />
      <InkShape pts={ellipse(0, 0, 2.9, 2.9, 36)} fill="#FFE46A" ink={0.1} z={0.02} seed="sun" />
      <InkShape pts={ellipse(0, 0, 2.2, 2.2, 30)} fill="#FFF6C4" ink={0} z={0.03} />
    </group>
  );

  // A: one slow orbit. He flies in, flexes on "power", the sun bursts on "million", one explosion on "suns".
  const powerA = () => {
    const p = u(C.power, C.exploding);
    const fly = spr(f2, fps, C.pSentry - 5, { damping: 13, stiffness: 110, mass: 0.9 });
    const float = lerp(-5.5, SENTRY_FLOAT, fly);
    const flex = gesture(f2, fps, C.pPower - 4, { hold: 200, settle: false });
    const sunS = spr(f2, fps, C.million - 2, { damping: 12, stiffness: 120, mass: 0.9 });
    const th = (lerp(-26, 4, p) * Math.PI) / 180;
    const R = lerp(7.8, 6.6, p);
    const crane = u(C.power, C.pPower + 10);
    const cam: CameraShot = { position: [Math.sin(th) * R, lerp(3.2, 0.55, crane), -1.5 + Math.cos(th) * R], lookAt: [0, lerp(2.4, 4.5, crane), -1.5], fov: 46, roll: lerp(2, -2, p) };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={Math.max(0.1, 0.3 * hit(C.pPower, 5), 0.4 * hit(C.million, 6))} punch={punchIn(F, fps, C.million, 0.08, 12)} shake={shake(F, C.million, { amp: 10, dur: 10, seed: "mil" })}>
          <BattleWorld
            frame={F}
            palette={palette}
            skyStrike={sky(C.pPower, C.million)}
            sentry={{ float, storm: fly * 0.8, expression: "smug", glow: 1, armL: lerp(150, 40, fly) + 58 * flex, armR: lerp(150, 40, fly) + 58 * flex, foreL: lerp(10, -20, fly) + 112 * flex, foreR: lerp(10, -20, fly) + 112 * flex, head: -3, wind: lerp(-1, 0.5, fly), squash: squashPop(f2, fps, C.million, 0.07) }}
          >
            {sun(sunS, Math.floor(F / 6))}
          </BattleWorld>
        </ComicStage>
        <ActionWord text="x1,000,000" x={w * 0.5} y={h * 0.085} start={C.million} size={150} rotate={-5} color={palette.flash} />
        <WordCaptions words={W("power", 0, 8)} end={C.exploding} emphasis={["power", "million"]} highlight={palette.flash} />
      </>
    );
  };

  // A2: tighter low angle on "exploding", one explosion there and a bigger one on "suns"
  const powerA2 = () => {
    const p = u(C.exploding, C.powerB);
    const th = (lerp(26, 8, p) * Math.PI) / 180;
    const R = lerp(6.4, 5.6, p);
    const cam: CameraShot = { position: [Math.sin(th) * R, 0.45, -1.5 + Math.cos(th) * R], lookAt: [0, 4.6, -1.5], fov: 46, roll: -4 };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={Math.max(0.12, 0.4 * hit(C.exploding, 5), 0.5 * hit(C.suns, 6))} punch={punchIn(F, fps, C.suns, 0.08, 10)} shake={addShake(shake(F, C.exploding, { amp: 10, dur: 9, seed: "e1" }), shake(F, C.suns, { amp: 14, dur: 11, seed: "e3" }))}>
          <BattleWorld frame={F} palette={palette} sentry={{ storm: 0.9, expression: "angry", glow: 1, armL: 98, armR: 98, foreL: 92, foreR: 92, head: -3, wind: 0.5, squash: squashPop(f2, fps, C.suns, 0.08) }}>
            {sun(1.12, Math.floor(F / 6))}
            <Burst frame={f2} fps={fps} start={C.exploding} at={[1.6, 5.9, -1.2]} size={1.0} color={palette.accent} core={palette.flash} />
            <Burst frame={f2} fps={fps} start={C.suns} at={[-1.3, 3.6, -1.2]} size={1.4} color={palette.accent} core="#FFFFFF" life={18} />
          </BattleWorld>
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.33} seed={f2} color={palette.flash} inner={820} count={18} thickness={1.3} opacity={0.45} />
        <ActionWord text="BOOM!" x={w * 0.3} y={h * 0.14} start={C.suns} size={180} rotate={-9} color={palette.flash} />
        <WordCaptions words={W("power", 8, 10)} end={C.powerB} emphasis={["exploding", "suns"]} highlight={palette.flash} />
      </>
    );
  };

  // B: the rip on "ripped"; the halves drift apart and fall away on "half"
  const powerB = () => {
    const p = u(C.powerB, C.plan);
    const rip = gesture(f2, fps, C.ripped - 5, { hold: 200, settle: false });
    const apart = spr(f2, fps, C.ripped - 1, { damping: 12, stiffness: 130, mass: 0.8 });
    const drift = u(C.ripped, C.half) * 0.5 + 0.5 * spr(f2, fps, C.avenger - 1, { damping: 10, stiffness: 160, mass: 0.7 });
    const dq = clamp01((F - C.half) / 18);
    const relax = spr(f2, fps, C.half + 2, CALM);
    const cam: CameraShot = { position: [0.5, 2.4, lerp(7.2, 6.5, p)], lookAt: [0, 4.9, -1.5], fov: 58, roll: -3 };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.2} punch={punchIn(F, fps, C.ripped, 0.1, 10)} shake={addShake(shake(F, C.ripped, { amp: 16, dur: 11, seed: "rip" }), shake(F, C.avenger, { amp: 8, dur: 8, seed: "rip2" }))}>
          <BattleWorld
            frame={F}
            palette={palette}
            sentry={{ storm: 0.3, expression: relax > 0.5 ? "smug" : "angry", glow: 1, armL: lerp(lerp(55, 104, rip), 26, relax), armR: lerp(lerp(55, 104, rip), 26, relax), foreL: lerp(lerp(70, -6, rip), 10, relax), foreR: lerp(lerp(70, -6, rip), 10, relax), wind: 0.6, squash: squashPop(f2, fps, C.ripped, 0.08), shadow: false }}
          >
            <mesh material={getFlatMaterial(palette.accent, 0.7)} position={[0, 5, -2.5]} scale={[40, 40, 1]}>
              <planeGeometry args={[1, 1]} />
            </mesh>
            {[-1, 1].map((s) => (
              <group key={s} position={[s * (0.02 + 0.95 * apart + 0.4 * drift + 0.6 * dq), SENTRY_CHEST_Y + 0.9 - 0.3 * apart - 9 * dq * dq, -2.0]} rotation={[0, 0, (-s * (15 * apart + 6 * drift + 50 * dq) * Math.PI) / 180]} scale={1.35}>
                <InkShape pts={s === 1 ? GOD_HALF : mirror(GOD_HALF)} fill={INK} ink={0} />
              </group>
            ))}
            <group position={[0, SENTRY_CHEST_Y + 0.2, -2.2]} scale={Math.max(0.001, apart)}>
              <InkShape pts={starburst(0, 0, 2.2, 4.6, 14, `rip-${Math.floor(F / 4)}`)} fill="#FFFFFF" ink={0} />
            </group>
          </BattleWorld>
        </ComicStage>
        <ActionWord text="RRRIP!" x={w * 0.5} y={h * 0.1} start={C.ripped} size={190} rotate={-6} color="#FFFFFF" shadow={INK} />
        <WordCaptions words={W("power", 10)} end={C.plan} emphasis={["ripped", "half"]} highlight={palette.flash} />
      </>
    );
  };

  // ============================================================ PLAN
  // A: Doom, low angle, slow push. He wags a hand on "doesn't".
  const planA = () => {
    const g = gesture(f2, fps, C.doesnt - 4, { hold: 200, settle: false });
    const wag = Math.sin(f2 * 0.9) * 13 * g;
    return (
      <>
        <ComicStage {...stage} camera={{ position: [lerp(-3.0, -1.1, u(C.plan, C.planB)), lerp(3.0, 0.9, u(C.plan, C.planB)), lerp(-2.6, -1.4, u(C.plan, C.planB))], lookAt: [-0.2, lerp(1.5, 1.75, u(C.plan, C.planB)), DOOM_Z], fov: 40, roll: 3 }} keyLight={[-5, 6, -4]} flash={0.4 * hit(C.plDoom, 5)} flashColor="#FFFFFF" punch={punchIn(F, fps, C.plHim, 0.08, 10)} shake={shake(F, C.plDoom, { amp: 8, dur: 8, seed: "pd" })}>
          <BattleWorld frame={F} palette={palette} skyStrike={sky(C.plDoom)} doom={{ mode: "front", armR: 8 + 70 * g, foreR: 6 + 95 * g + wag, armL: 10, head: Math.sin(f2 * 0.9 + 1) * 5 * g, eyeGlow: 0.6 + 0.4 * hit(C.plHim, 10), wind: 0.25 + 0.8 * hit(C.plDoom, 9) }} />
        </ComicStage>
        <WordCaptions words={W("plan", 0, 5)} end={C.planB} emphasis={["doesn't"]} />
      </>
    );
  };

  // B: a slow push in on the mask; the eyes flare on "inside"
  const planB = () => {
    const p = u(C.planB, C.void);
    const flare = spr(f2, fps, C.inside - 1, CALM);
    const cam: CameraShot = { position: [lerp(-1.0, -0.2, p), 1.5, lerp(0.0, 0.7, p)], lookAt: [0.05, 2.08, DOOM_Z], fov: 36, roll: 5 };
    return (
      <>
        <ComicStage {...stage} camera={cam} keyLight={[-5, 6, -4]} flash={0.14 * flare} flashColor={GREEN} punch={punchIn(F, fps, C.inside, 0.07, 16)}>
          <BattleWorld frame={F} palette={palette} doom={{ mode: "front", armL: 10, head: -4 * flare, eyeGlow: 0.5 + 0.5 * flare }} />
        </ComicStage>
        {F >= C.inside ? <SpeedLines cx={0.5} cy={0.4} seed={f2} color={GREEN} inner={700} count={18} thickness={1.2} opacity={0.4 * flare} /> : null}
        <WordCaptions words={W("plan", 5)} end={C.void} emphasis={["inside"]} />
      </>
    );
  };

  // ============================================================ THE VOID
  // A: one slow push in on the Sentry. He clutches his head on "worst"; the shadow creeps up behind him.
  const voidA = () => {
    const p = u(C.void, C.voidB);
    const g = gesture(f2, fps, C.worst - 4, { hold: 200, settle: false });
    const close = F >= C.vInside - 2;
    const q = u(C.vInside - 2, C.voidB);
    const cam: CameraShot = close
      ? { position: [lerp(0.6, 0.2, q), SENTRY_HEAD_Y - 1.1, lerp(3.0, 2.5, q)], lookAt: [0, SENTRY_HEAD_Y - 0.3, -1.5], fov: 38, roll: lerp(7, 10, q) }
      : { position: [lerp(-2.0, 0.2, u(C.void, C.vInside - 2)), lerp(2.6, 3.5, u(C.void, C.vInside - 2)), lerp(4.6, 3.6, u(C.void, C.vInside - 2))], lookAt: [0, SENTRY_HEAD_Y - 0.9, -1.5], fov: 44, roll: lerp(2, 5, p) };
    const lash = spr(f2, fps, C.enemy - 1) * (1 - spr(f2, fps, C.enemy + 9, CALM));
    return (
      <>
        <ComicStage {...stage} camera={cam} ambient={0.16} punch={punchIn(F, fps, C.head, 0.06, 12)} shake={shake(F, C.head, { amp: 8, dur: 9, seed: "hd" })}>
          <BattleWorld
            frame={F}
            palette={palette}
            sentry={{ storm: lerp(0.45, 0, u(C.void, C.lives)), expression: F < C.head ? "sad" : "shocked", glow: 0, armL: lerp(12, 140, g), armR: lerp(12, 140, g), foreL: lerp(8, 92, g), foreR: lerp(8, 92, g), head: 7 * g, lean: Math.sin(f2 / 9) * 2, wind: 0.2, squash: squashPop(f2, fps, C.head, 0.08) }}
            voids={[{ rise: lerp(0.15, 0.75, p), lash: Math.max(lash, 0.25 * p) }]}
          />
        </ComicStage>
        <SweatDrop x={w * 0.7} y={h * 0.2} start={C.enemy} size={64} />
        <ShockLines x={w * 0.5} y={h * 0.17} start={C.head} size={280} color="#FFFFFF" from={-150} to={-30} />
        <WordCaptions words={W("void", 0, 9)} end={C.voidB} emphasis={["worst", "enemy", "head"]} />
      </>
    );
  };

  // B: it rises on "The Void"
  const voidB = () => {
    const p = u(C.voidB, C.spell);
    const rise = spr(f2, fps, C.voidB + 1, { damping: 12, stiffness: 100, mass: 0.9 });
    const cam: CameraShot = { position: [lerp(1.6, 0.3, p), 0.4, lerp(7.0, 6.3, p)], lookAt: [0, lerp(4.0, 6.0, rise), -2.5], fov: 50, roll: -4 };
    return (
      <>
        <ComicStage {...stage} camera={cam} ambient={0.14} impact={impactAt(C.voidWord)} flash={0.25 * hit(C.voidWord, 6)} flashColor={palette.accent} punch={punchIn(F, fps, C.voidWord, 0.1, 14)} shake={shake(F, C.voidWord, { amp: 16, dur: 12, seed: "void" })}>
          <BattleWorld frame={F} palette={palette} skyStrike={sky(C.voidWord)} sentry={{ storm: 0, expression: "shocked", glow: 0, armL: 70, armR: 70, foreL: -20, foreR: -20, head: -8, wind: -0.3 }} voids={[{ position: [0, 1.4, -3.8], scale: 2.5, rise: 0.75 + 0.3 * rise, lash: 0.5 * rise }]} />
        </ComicStage>
        <ActionWord text="THE VOID" x={w * 0.5} y={h * 0.72} start={C.voidWord - 2} size={230} rotate={-5} color={palette.accent} shadow={INK} stroke="#FFFFFF" />
      </>
    );
  };

  // ============================================================ ONE SPELL
  const spell = () => {
    const g = onTwos(F - C.spell);
    const raise = gesture(g, fps, 6, { hold: 200, settle: false });
    const magic = spr(f2, fps, C.spellWord - 2, { damping: 10, stiffness: 140, mass: 0.8 });
    const fire = F >= C.need - 2;
    return (
      <>
        <ComicStage {...stage} camera={{ position: [lerp(-2.1, -0.8, u(C.spell, C.travel)), lerp(1.3, 0.8, u(C.spell, C.travel)), lerp(-1.6, -1.3, u(C.spell, C.travel))], lookAt: [-0.4, 1.75, DOOM_Z], fov: 40, roll: 3 }} keyLight={[-5, 6, -4]} flash={magic * 0.12 + 0.3 * hit(C.need - 2, 5)} flashColor={GREEN} punch={punchIn(F, fps, C.need - 2, 0.08, 14)} shake={shake(F, C.need - 2, { amp: 12, dur: 10, seed: "need" })}>
          <BattleWorld frame={F} palette={palette} doom={{ mode: "front", armR: 8 + 107 * raise, foreR: 6 + 30 * spr(g, fps, 9), armL: 10, head: 3 * Math.sin(f2 / 4), magic, eyeGlow: clamp01(0.3 + amp * 1.6) }}>
            {fire ? (
              <group position={[0, 0, DOOM_Z - 0.25]} rotation={[0, Math.PI, 0]}>
                <Lightning from={[1.05, 2.35]} to={[5.2, 3.9]} seed={`spell-${f2}`} color={GREEN} width={0.16} segments={8} branches={2} />
              </group>
            ) : null}
          </BattleWorld>
        </ComicStage>
        <SpeechBubble lines={["ONE SPELL IS", "ALL I NEED."]} x={w * 0.4} y={h * 0.115} tailTo={[w * 0.37, h * 0.3]} start={C.spell + 8} size={88} />
        <ActionWord text="ZZRAKK!" x={w * 0.62} y={h * 0.7} start={C.need - 2} size={170} rotate={-8} color="#B6FF5C" shadow={palette.accent} />
      </>
    );
  };

  // ============================================================ THE SPELL LANDS
  // travel: wide shot so you SEE Doom's bolt cross the terrace toward the Sentry
  const travel = () => {
    const p = u(C.travel, C.no);
    const prog = clamp01((F - C.travel - 2) / Math.max(1, C.no - C.travel - 3));
    const e = 1 - (1 - prog) ** 2;
    const tip: [number, number, number] = [lerp(DOOM_HAND[0], 0.05, e), lerp(DOOM_HAND[1], SENTRY_CHEST_Y, e), lerp(DOOM_HAND[2], -1.4, e)];
    const cam: CameraShot = { position: [lerp(2.1, 1.7, p), lerp(3.1, 2.8, p), lerp(7.3, 6.9, p)], lookAt: [0, 3.3, -1.5], fov: 46, roll: -3 };
    return (
      <>
        <ComicStage {...stage} camera={cam} ambient={0.17} flash={0.25} flashColor={GREEN}>
          <BattleWorld
            frame={F}
            palette={palette}
            sentry={{ storm: 0, expression: "shocked", glow: 0, armL: 70, armR: 70, foreL: -20, foreR: -20, head: -8, wind: -0.3, squash: squashPop(f2, fps, C.travel + 3, 0.08) }}
            doom={{ mode: "silhouette", position: DOOM_BACK, shadow: true, inkColor: palette.heroB, armR: 150, foreR: -18, armL: 10, magic: 1 }}
            voids={[{ position: [0, 1.4, -3.8], scale: 2.5, rise: 1.05, lash: 0.5 }]}
          >
            {prog > 0.02 ? (
              <>
                <Bolt3D from={DOOM_HAND} to={tip} seed={`tr-${f2}`} radius={0.1} />
                <group position={tip}>
                  <InkShape pts={starburst(0, 0, 0.25, 0.55, 9, `trt-${f2}`)} fill="#FFFFD8" ink={0.05} seed="trt" />
                </group>
              </>
            ) : null}
          </BattleWorld>
        </ComicStage>
        <ShockLines x={w * 0.42} y={h * 0.17} start={C.travel + 3} size={220} color="#FFFFFF" from={-150} to={-30} />
      </>
    );
  };

  // "NO!": the bolt hits (on ones), then the darkness visibly takes him: his colours drain,
  // his eyes burn red, red lightning crackles, and the Void erupts out of him.
  const no = () => {
    const turning = F >= C.turn;
    const corr = clamp01((f2 - C.turn) / Math.max(4, C.erupt - C.turn - 2));
    const droop = spr(f2, fps, C.turn, CALM);
    const erupt = spr(f2, fps, C.erupt, { damping: 14, stiffness: 90, mass: 1 });
    const wrap = smooth01((f2 - C.turn) / Math.max(4, C.erupt - C.turn));       // tendrils coiling up his body
    const shatter = 1 - (1 - clamp01((f2 - C.turn) / 13)) ** 2;                  // his gold light breaking away
    const rumble: [number, number] = turning ? [srand(`rum-x-${F}`) * 7 * corr, srand(`rum-y-${F}`) * 7 * corr] : [0, 0];
    const chestY = SENTRY_CHEST_Y;
    const cam: CameraShot = { position: [lerp(0.6, 0.2, corr), 3.1, lerp(4.5, 3.9, u(C.no, C.turn)) - 0.9 * corr], lookAt: [0, SENTRY_HEAD_Y - 0.75, -1.5], fov: 42, roll: lerp(6, 15, corr) };
    return (
      <>
        <ComicStage
          {...stage}
          camera={cam}
          ambient={lerp(0.2, 0.12, corr)}
          flash={Math.max(0.5 * hit(C.no, 3), 0.35 * hit(C.erupt, 6))}
          flashColor={turning ? palette.accent : GREEN}
          impact={impactAt(C.no) || impactAt(C.erupt)}
          punch={punchIn(F, fps, C.no, 0.12, 8) * punchIn(F, fps, C.erupt, 0.08, 12)}
          shake={addShake(shake(F, C.no, { amp: 20, dur: 12, seed: "no1" }), shake(F, C.erupt, { amp: 18, dur: 11, seed: "no2" }), rumble)}
          halftone={{ ...halftone, misregistration: 9 * corr, strength: 0.55 + 0.25 * corr }}
        >
          <BattleWorld
            frame={F}
            palette={palette}
            ones={F < C.no + 12}
            sentry={{
              storm: 0.75 * corr * (1 - erupt),
              stormColor: palette.accent,
              corrupt: corr,
              expression: !turning ? "shocked" : corr > 0.6 ? "angry" : "sad",
              mouth: turning ? undefined : mouthAt(noCues as MouthCue[], F, fps, C.noAudio),
              glow: 0,
              armL: lerp(112, 34, droop),
              armR: lerp(112, 34, droop),
              foreL: lerp(-25, 12, droop),
              foreR: lerp(-25, 12, droop),
              head: lerp(-10, 14, droop),
              lean: lerp(-6, 0, droop),
              wind: lerp(-0.8, 0.4, droop),
              squash: squashPop(F, fps, C.no, 0.16),
            }}
            voids={[
              { rise: 1, scale: 2.3, lash: 0.3 + 0.7 * corr },
              { position: [0, lerp(-3.9, 1.3, erupt), -1.2], scale: 1.3, rise: 1, tendrils: 5, lash: erupt },
            ]}
          >
            {F - C.no < 10 ? (
              <group position={[0, 0, -1.32]}>
                <Lightning from={[0.6, 0.4]} to={[0.15, SENTRY_CHEST_Y + 0.1]} seed={`hit-${F}`} color={GREEN} width={0.2} segments={8} branches={2} />
              </group>
            ) : null}
            <Burst frame={F} fps={fps} start={C.no} at={[0.1, SENTRY_CHEST_Y - 0.2, -1.3]} size={0.75} color={GREEN} life={10} />
            {/* shadow tendrils coil up and around him (real 3D: they pass in front of and behind his card) */}
            {turning && wrap > 0.06
              ? [0, 1, 2, 3].map((i) => {
                  const pts: V3[] = Array.from({ length: 16 }, (_, j) => {
                    const uu = (j / 15) * wrap;
                    const th = (i * Math.PI) / 2 + uu * 1.7 * Math.PI * 2 + f2 * 0.07;
                    const rr = lerp(1.25, 0.62, uu);
                    return [Math.cos(th) * rr, lerp(SENTRY_SCALE * (SENTRY_FLOAT - 0.1), SENTRY_HEAD_Y - 0.55, uu), -1.5 + Math.sin(th) * rr * 0.55];
                  });
                  return <InkTube key={`wrap${i}`} pts={pts} radius={(t) => 0.13 * (1 - t) + 0.035} color="#07050F" outlineColor="#6A3FD0" outlineWidth={0.04} />;
                })
              : null}
            {/* his gold light shatters outward */}
            {turning && shatter < 0.98
              ? Array.from({ length: 14 }, (_, i) => {
                  const a = (i / 14) * Math.PI * 2 + srand(`shard-a-${i}`) * 0.35;
                  const d = 0.5 + 3.6 * shatter * (0.65 + 0.35 * Math.abs(srand(`shard-d-${i}`)));
                  return (
                    <group key={`shard${i}`} position={[Math.cos(a) * d, chestY + Math.sin(a) * d * 1.15, -1.28]} rotation={[0, 0, a + shatter * 4]} scale={(1 - shatter) * (0.8 + 0.5 * Math.abs(srand(`shard-s-${i}`)))}>
                      <InkShape pts={[[-0.2, -0.12], [0.26, 0], [-0.14, 0.15]]} fill={i % 3 === 0 ? "#FFF3B0" : palette.heroA} ink={0.04} seed={`shard${i}`} />
                    </group>
                  );
                })
              : null}
            <Burst frame={f2} fps={fps} start={C.erupt} at={[0, chestY - 0.4, -1.1]} size={2.6} color="#6A3FD0" core="#07050F" life={14} spikes={13} />
          </BattleWorld>
        </ComicStage>
        {turning ? <SpeedLines cx={0.5} cy={0.36} seed={f2} color={palette.accent} inner={720} count={22} thickness={1.5} opacity={0.6 * corr} /> : null}
        <ActionWord text="KRAK!" x={w * 0.27} y={h * 0.6} start={C.no} duration={18} size={190} rotate={-10} color="#B6FF5C" shadow={palette.accent} />
        <SpeechBubble lines={["NO—!"]} x={w * 0.72} y={h * 0.11} tailTo={[w * 0.56, h * 0.27]} start={C.no + 1} end={C.turn + 6} size={120} variant="shout" />
      </>
    );
  };

  // ============================================================ THE VOID IS AWAKE
  // A: his cape flutters down; the eyes open on "gone"
  const awakeA = () => {
    const p = u(C.awake, C.awakeB);
    const open = spr(f2, fps, C.gone - 1, CALM);
    const cq = clamp01((f2 - (C.hero - 4)) / 34);
    const cam: CameraShot = { position: [lerp(-2.4, 1.0, p), lerp(1.6, 0.9, p), lerp(5.8, 5.0, p)], lookAt: [0, 3.7, -1.6], fov: 46, roll: -2 };
    return (
      <>
        <ComicStage {...stage} camera={cam} ambient={0.13} flash={0.25 * hit(C.gone, 6)} flashColor={palette.accent} punch={punchIn(F, fps, C.gone, 0.07, 12)}>
          <BattleWorld frame={F} palette={palette} voids={[{ position: [0, 0.4, -1.6], scale: lerp(1.6, 1.75, open), rise: 1, lash: 0.5 * open }]}>
            {cq > 0 && cq < 1 ? (
              <group position={[Math.sin(cq * 7) * 0.6 + 0.9, lerp(8.5, 0.5, cq), -0.9]} rotation={[0, 0, Math.sin(cq * 6) * 0.8]}>
                <InkShape pts={smooth([[-0.5, 0.5], [0.45, 0.6], [0.6, -0.1], [0.2, -0.55], [-0.1, -0.2], [-0.55, -0.5]], 2)} fill="#1F3FA8" ink={0.04} seed="scrap" />
              </group>
            ) : null}
          </BattleWorld>
        </ComicStage>
        <WordCaptions words={W("awake", 0, 4)} end={C.awakeB} emphasis={["gone"]} />
      </>
    );
  };

  // B: over Doom's shoulder, a slow tilt up the Void; it flares on "awake"
  const awakeB = () => {
    const p = u(C.awakeB, C.awakeC);
    const flare = spr(f2, fps, C.awakeWord - 1, { damping: 11, stiffness: 130, mass: 0.8 });
    const cam: CameraShot = { position: [lerp(1.7, 0.5, p), 0.45, 6.3], lookAt: [0, lerp(3.6, 5.6, p), -2.6], fov: 48, roll: 3 };
    return (
      <>
        <ComicStage {...stage} camera={cam} ambient={0.13} flash={0.25 * hit(C.awakeWord, 6)} flashColor={palette.accent} punch={punchIn(F, fps, C.awakeWord, 0.08, 12)} shake={shake(F, C.awakeWord, { amp: 12, dur: 11, seed: "awk" })}>
          <BattleWorld frame={F} palette={palette} skyStrike={sky(C.awakeWord)} doom={{ mode: "silhouette", position: [0.5, -0.7, 3.5], inkColor: palette.heroB, armR: 10, armL: 10, magic: 0, lean: -5 * flare }} voids={[{ position: [0, 1.0, -2.6], scale: 2.7, rise: lerp(0.9, 1.05, flare), lash: Math.max(flare, spr(f2, fps, C.aVoid - 1) * (1 - spr(f2, fps, C.aVoid + 8, CALM))) }]} />
        </ComicStage>
        <WordCaptions words={W("awake", 4, 10)} end={C.awakeC} emphasis={["void", "awake"]} />
      </>
    );
  };

  // C: Doom commands it on "it" ... and a tendril swats him on "not"
  const awakeC = () => {
    const p = u(C.awakeC, C.question);
    const order = gesture(f2, fps, C.it - 5, { hold: 200, settle: false });
    const smack = spr(f2, fps, C.nott - 1, { damping: 10, stiffness: 170, mass: 0.7 });
    const creep = spr(f2, fps, C.orders - 2, { damping: 16, stiffness: 60, mass: 1 });
    const cam: CameraShot = { position: [lerp(1.7, 0.6, p), 1.3, lerp(-0.4, -1.2, p)], lookAt: [0.1, 1.95, DOOM_Z], fov: 38, roll: lerp(-3, -7, smack) };
    return (
      <>
        <ComicStage {...stage} camera={cam} keyLight={[-5, 6, -4]} ambient={0.15} impact={impactAt(C.nott)} flash={0.12 * order * (1 - smack)} flashColor={GREEN} punch={punchIn(F, fps, C.nott, 0.08, 10)} shake={shake(F, C.nott, { amp: 18, dur: 12, seed: "not" })}>
          <BattleWorld
            frame={F}
            palette={palette}
            doom={{ mode: "front", armR: 8 + 100 * order * (1 - smack) + 50 * smack, foreR: 6 + 20 * order * (1 - smack) + 74 * smack, armL: 8 + 34 * smack, foreL: 6 + 52 * smack, head: -7 * smack, lean: 9 * smack, magic: 0.8 * order * (1 - smack), wind: 0.25 + 0.7 * smack, eyeGlow: 0.9 * order * (1 - smack) + 0.3 + 0.1 * Math.sin(f2), squash: squashPop(f2, fps, C.nott, 0.12) }}
          />
        </ComicStage>
        <VoidCreep progress={creep} swipe={clamp01((F - (C.nott - 3)) / 9)} seed={Math.floor(F / 6)} />
        <ActionWord text="WHAM!" x={w * 0.3} y={h * 0.12} start={C.nott} size={190} rotate={-9} color="#FFFFFF" shadow={palette.accent} />
        <SweatDrop x={w * 0.66} y={h * 0.26} start={C.orders} size={66} />
        <WordCaptions words={W("awake", 10)} end={C.question} emphasis={["not", "orders"]} />
      </>
    );
  };

  // ============================================================ THE QUESTION
  // clash: Doom blasts the Void; the hit lands on "wins"
  const clash = () => {
    const p = u(C.question, C.split);
    const face: [number, number, number] = [0.05, 8.7, -1.35];
    const cam: CameraShot = { position: [lerp(2.2, 1.6, p), lerp(2.9, 2.5, p), lerp(7.3, 6.9, p)], lookAt: [0, lerp(5.0, 5.6, p), -2.0], fov: 52, roll: lerp(5, 2, p) };
    return (
      <>
        <ComicStage {...stage} camera={cam} ambient={0.15} impact={impactAt(C.wins)} flash={Math.max(0.15, 0.35 * hit(C.who, 5), 0.55 * hit(C.wins, 6))} flashColor={GREEN} punch={punchIn(F, fps, C.wins, 0.1, 8)} shake={addShake(shake(F, C.who, { amp: 9, dur: 8, seed: "c1" }), shake(F, C.wins, { amp: 18, dur: 12, seed: "c2" }))}>
          <BattleWorld frame={F} palette={palette} skyStrike={sky(C.wins)} doom={{ mode: "silhouette", position: DOOM_BACK, shadow: true, inkColor: palette.heroB, armR: 150, foreR: -18, armL: 10, magic: 1 }} voids={[{ position: [0, 1.0, -2.6], scale: 2.7, rise: 1.03, lash: 0.5 + 0.3 * Math.sin(f2 / 4) }]}>
            <Bolt3D from={DOOM_HAND} to={face} seed={`cl-${Math.floor(F / 4)}`} radius={0.13} segments={11} />
            <Burst frame={f2} fps={fps} start={C.question + 2} at={face} size={1.0} color={GREEN} life={C.who - C.question} />
            <Burst frame={f2} fps={fps} start={C.who} at={face} size={1.4} color={GREEN} life={C.wins - C.who + 2} />
            <Burst frame={f2} fps={fps} start={C.wins} at={face} size={2.2} color={palette.accent} core="#FFFFFF" life={C.split - C.wins + 14} spikes={13} />
          </BattleWorld>
        </ComicStage>
        <WordCaptions words={W("question", 0, 4)} end={C.split} emphasis={["wins"]} highlight={palette.flash} />
      </>
    );
  };

  const split = () => {
    const p = u(C.split, C.end);
    const voidCam: CameraShot = { position: [0, 7.4, lerp(3.4, 2.7, p)], lookAt: [0, 9.0, -3.8], fov: 32, roll: -4 };
    const orAt = wf("question", "or") - 2;
    return (
      <>
        <SplitPanel
          start={C.split}
          topShift={-h * 0.24}
          bottomShift={h * 0.24}
          top={
            <>
              <ComicStage {...stage} camera={doomFaceCam(p)} keyLight={[-5, 6, -4]} flash={0.12 + 0.25 * hit(C.doomWord, 6)} flashColor={GREEN} punch={punchIn(F, fps, C.doomWord, 0.1, 10)}>
                <BattleWorld frame={F} palette={palette} doom={{ mode: "front", eyeGlow: 0.7 + 0.3 * Math.sin(f2 / 3) }} />
              </ComicStage>
              <SpeedLines cx={0.5} cy={0.5} seed={Math.floor(F / 4)} color={GREEN} inner={520} count={22} opacity={0.45} />
            </>
          }
          bottom={
            <>
              <ComicStage {...stage} camera={voidCam} ambient={0.13} flash={0.25 * hit(C.voidQ, 6)} flashColor={palette.accent} punch={punchIn(F, fps, C.voidQ, 0.12, 10)} shake={shake(F, C.voidQ, { amp: 12, dur: 10, seed: "vq" })}>
                <BattleWorld frame={F} palette={palette} voids={[{ lash: spr(f2, fps, C.voidQ - 1) }]} />
              </ComicStage>
              <SpeedLines cx={0.5} cy={0.5} seed={Math.floor(F / 4)} color={palette.accent} inner={520} count={22} opacity={0.5} />
            </>
          }
        />
        <Caption lines={["*DOOM*…"]} start={C.doomWord - 2} end={orAt} y={0.5} size={150} rotate={-12.5} highlight="#B6FF5C" />
        <Caption lines={["*DOOM*…", "OR THE *VOID*?"]} start={orAt} y={0.5} size={124} rotate={-12.5} />
      </>
    );
  };

  // `push`: the old panel slides out as the new one slides in (smooth, eased, no overshoot).
  // No `push` = a straight cut, used only for a change of angle inside the same moment.
  type Dir = "left" | "right" | "up" | "down";
  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hookA },
    { from: C.hBeats, render: hookB },
    { from: C.hWithout, render: hookC1 },
    { from: C.hSingle, render: hookC2 },
    { from: C.power, push: "left", render: powerA },
    { from: C.exploding, render: powerA2 },
    { from: C.powerB, push: "left", render: powerB },
    { from: C.plan, push: "up", render: planA },
    { from: C.planB, render: planB },
    { from: C.void, push: "left", render: voidA },
    { from: C.voidB, render: voidB },
    { from: C.spell, push: "right", render: spell },
    { from: C.travel, render: travel },
    { from: C.no, render: no },
    { from: C.awake, render: awakeA },
    { from: C.awakeB, render: awakeB },
    { from: C.awakeC, push: "right", render: awakeC },
    { from: C.question, push: "left", render: clash },
    { from: C.split, render: split },
  ];
  const PUSH = 10;
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const vec = (d: Dir): [number, number] => (d === "left" ? [-1, 0] : d === "right" ? [1, 0] : d === "up" ? [0, -1] : [0, 1]);
  const GUT = 26; // white gutter between the two panels, px

  return (
    <AbsoluteFill style={{ background: "#FFFFFF" }}>
      {shots.map((s, i) => {
        const next = shots[i + 1];
        const to = next ? next.from + (next.push ? PUSH : 0) : C.end + 30;
        if (F < s.from || F >= to) return null;
        let tx = 0;
        let ty = 0;
        if (s.push && F < s.from + PUSH) {
          // incoming panel: starts one frame-width away, on the side it comes from
          const e = 1 - ease((F - s.from) / PUSH);
          const [dx, dy] = vec(s.push);
          tx = -dx * e * (w + GUT);
          ty = -dy * e * (h + GUT);
        } else if (next?.push && F >= next.from) {
          // outgoing panel: pushed out the other side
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
      {/* the Void swallows the screen at the end of the takeover, then opens onto the next shot */}
      <VoidIris cover={((F - C.erupt - 3) / Math.max(3, C.awake - C.erupt - 3)) ** 2 * (F > C.erupt + 3 ? 1 : 0)} reveal={F >= C.awake ? 1 - (1 - clamp01((F - C.awake) / 11)) ** 2 : 0} cx={0.5} cy={0.5} rx={0.5} ry={0.3} seed={Math.floor(F / 2)} />
      {audio ? <Audio src={staticFile("audio/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
