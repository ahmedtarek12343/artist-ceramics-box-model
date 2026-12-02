import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { mouthAt, MouthCue } from "../characters/rig";
import { CameraShot, ComicStage } from "../comic3d/ComicStage";
import { InkShape } from "../comic3d/InkShape";
import { Lightning } from "../comic3d/Lightning";
import { getFlatMaterial } from "../comic3d/materials";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { AngerVein, ShockLines, SweatDrop } from "../comic3d/overlays/ComicSymbols";
import { PanelSlide } from "../comic3d/overlays/PanelSlide";
import { SpeechBubble } from "../comic3d/overlays/SpeechBubble";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { SplitPanel } from "../comic3d/overlays/SplitPanel";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { ComicPalette, INK, sentryDoomPalette } from "../comic3d/palette";
import { ellipse, mirror, Pt, smooth, starburst } from "../comic3d/shapes";
import { addShake, CALM, clamp01, gesture, lerp, LOOSE, onTwos, punchIn, shake, smooth01, spr, squashPop } from "../comic3d/timing";
import timeline from "../data/timeline.json";
import noCues from "../../public/audio/vo_no.mouth.json";
import { BattleWorld, DOOM_Z, SENTRY_CHEST_Y, SENTRY_HEAD_Y } from "./BattleWorld";

// ------------------------------------------------------------------ timing (all from the voiceover)
const FPS = timeline.fps;
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const clean = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");
/** Frame a word is spoken. */
const wf = (id: string, word: string, nth = 0) => {
  const hits = L[id].words.filter((w) => clean(w.w) === word);
  return Math.round((hits[nth] ?? L[id].words[0]).t * FPS);
};
const startOf = (id: string) => Math.round(L[id].start * FPS);
const W = (id: string, a: number, b?: number) => L[id].words.slice(a, b);

export const T = {
  shot2: wf("hook", "sentry") + 9,
  shot3: wf("hook", "punch") - 8,
  power: startOf("power") - 3,
  million: wf("power", "million"),
  powerB: wf("power", "he") - 2,
  ripped: wf("power", "ripped"),
  plan: startOf("plan") - 2,
  planB: wf("plan", "he") - 2,
  inside: wf("plan", "inside"),
  void: startOf("void") - 2,
  head: wf("void", "head"),
  voidB: wf("void", "the") - 3,
  voidWord: wf("void", "void"),
  spell: startOf("spell") - 2,
  need: wf("spell", "need"),
  no: startOf("no") - 1,
  awake: startOf("awake") - 6,
  gone: wf("awake", "gone"),
  awakeB: wf("awake", "but") - 2,
  awakeWord: wf("awake", "awake"),
  awakeC: wf("awake", "and"),
  not: wf("awake", "not"),
  question: startOf("question") - 2,
  doomWord: wf("question", "doom"),
  voidQ: wf("question", "void"),
  end: Math.round(L.question.end * FPS) + 2,
};
export const TOTAL_FRAMES = T.end;
export const HOOK_FRAMES = T.power;

const GREEN = "#7DFF5A";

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

  // ============================================================ HOOK
  const hook1 = () => {
    const strike = (t: number) => (F >= t ? Math.exp(-(F - t) / 3.5) : 0);
    const flash = Math.max(strike(0) * 0.8, strike(24));
    const p = u(0, T.shot2);
    const wo = whipOut(T.shot2);
    const cam: CameraShot = { position: [lerp(0.9, 0.7, p), 0.45, lerp(6.3, 5.4, p)], lookAt: [lerp(0, 9, wo * wo), lerp(4.15, 4.3, p), -1.5], fov: 46, roll: lerp(-3, -1, p) };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={flash} punch={punchIn(F, fps, 24, 0.1, 10)} shake={addShake(shake(F, 0, { amp: 14, dur: 10, seed: "k1" }), shake(F, 24, { amp: 20, dur: 12, seed: "k2" }))} whipBlur={wo * 60}>
          <BattleWorld
            frame={F}
            palette={palette}
            sentry={{ storm: 1, expression: "angry", glow: 1, armL: 62, armR: 62, foreL: -34, foreR: -34, head: -4, wind: lerp(0.9, 0.5, spr(f2, fps, 0, LOOSE)) }}
            doom={{ mode: "silhouette", armR: 150, foreR: -18, armL: 10, magic: 0.85 }}
            voids={[{ rise: lerp(0.9, 1, spr(f2, fps, 0, LOOSE)) }]}
          />
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.34} seed={f2} color={palette.flash} inner={760} count={22} thickness={1.4} opacity={0.35 + 0.5 * flash} />
        <ActionWord text="KRA-KOOM!" x={w * 0.5} y={h * 0.075} start={-6} duration={T.shot2 - 12} size={150} rotate={-7} color={palette.flash} />
        <ShockLines x={w * 0.5} y={h * 0.3} start={24} size={300} color={palette.flash} from={-150} to={-30} />
        <Caption lines={["DOOM BEATS", "*THE SENTRY*"]} start={-12} y={0.71} highlight={palette.flash} />
      </>
    );
  };

  const doomCam = (t0: number, t1: number, wi: number): CameraShot => {
    const p = u(t0, t1);
    return { position: [lerp(-1.3, -1.0, p) - wi * 6, lerp(0.7, 0.85, p), lerp(-1.9, -1.3, p)], lookAt: [-0.4 - wi * 6, 1.75, DOOM_Z], fov: 40, roll: 3 };
  };

  const hook2 = () => {
    const g = onTwos(F - T.shot2);
    const raise = gesture(g, fps, 2, { hold: 60, settle: false });
    const magic = spr(g, fps, 10, { damping: 8, stiffness: 160, mass: 0.7 });
    const wi = whipIn(T.shot2);
    return (
      <>
        <ComicStage {...stage} camera={doomCam(T.shot2, T.shot3, wi)} keyLight={[-5, 6, -4]} flash={magic * 0.18 * (0.7 + 0.3 * Math.sin(f2))} punch={punchIn(F, fps, T.shot2 + 10, 0.08, 20)} shake={shake(F, T.shot2 + 10, { amp: 10, dur: 9, seed: "k3" })} whipBlur={wi * 60}>
          <BattleWorld frame={F} palette={palette} doom={{ mode: "front", armR: 8 + 107 * raise, foreR: 6 + 30 * spr(g, fps, 5), armL: 10, magic, eyeGlow: 0.55 + 0.45 * magic, squash: squashPop(g, fps, 6, 0.06) }} />
        </ComicStage>
        {F >= T.shot2 + 10 ? <SpeedLines cx={0.68} cy={0.3} seed={f2} color={GREEN} inner={700} count={24} thickness={1.5} opacity={0.7} /> : null}
        <ActionWord text="ZZRAKK!" x={w * 0.36} y={h * 0.1} start={T.shot2 + 10} size={150} rotate={9} color="#B6FF5C" shadow={palette.accent} />
        <Caption lines={["WITHOUT A", "*SINGLE PUNCH*"]} start={T.shot2 + 4} y={0.71} />
      </>
    );
  };

  const sentryFaceCam = (p: number): CameraShot => ({ position: [0.5, SENTRY_HEAD_Y - 0.9, lerp(3.6, 3.1, p)], lookAt: [0, SENTRY_HEAD_Y - 0.05, -1.5], fov: 34, roll: -4 });
  const doomFaceCam = (p: number): CameraShot => ({ position: [-0.5, 1.35, lerp(0.2, 0.55, p)], lookAt: [0, 2.05, DOOM_Z], fov: 34, roll: 4 });

  const hook3 = () => {
    const p = u(T.shot3, T.power);
    return (
      <>
        <SplitPanel
          start={T.shot3}
          topShift={-h * 0.22}
          bottomShift={h * 0.24}
          top={
            <>
              <ComicStage {...stage} camera={sentryFaceCam(p)} flash={0.25} shake={shake(F, T.shot3 + 6, { amp: 12, dur: 10, seed: "k4" })}>
                <BattleWorld frame={F} palette={palette} sentry={{ storm: 1, expression: "angry", glow: 1, armL: 62, armR: 62, foreL: -34, foreR: -34, wind: 0.5 }} voids={[{}]} />
              </ComicStage>
              <SpeedLines cx={0.5} cy={0.5} seed={f2} color={palette.flash} inner={470} count={30} opacity={0.8} />
            </>
          }
          bottom={
            <>
              <ComicStage {...stage} camera={doomFaceCam(p)} keyLight={[-5, 6, -4]} flash={0.12}>
                <BattleWorld frame={F} palette={palette} doom={{ mode: "front", eyeGlow: 0.7 + 0.3 * Math.sin(f2 / 3) }} />
              </ComicStage>
              <SpeedLines cx={0.5} cy={0.5} seed={f2 + 1} color={GREEN} inner={470} count={30} opacity={0.7} />
            </>
          }
        />
        <AngerVein x={w * 0.74} y={h * 0.14} start={T.shot3 + 8} size={80} />
        <Caption lines={["WITHOUT A", "*SINGLE PUNCH*"]} start={T.shot3 + 5} y={0.5} size={118} rotate={-12.5} />
      </>
    );
  };

  // ============================================================ POWER
  const powerA = () => {
    const p = u(T.power, T.powerB);
    const flex = gesture(f2, fps, wf("power", "sentry") - 2, { hold: 200, settle: false });
    const sun = spr(f2, fps, T.million - 2, { damping: 9, stiffness: 150, mass: 0.8 });
    const th = (lerp(-18, 12, p) * Math.PI) / 180;
    const R = lerp(7.6, 6.4, p);
    const cam: CameraShot = { position: [Math.sin(th) * R, 0.55, -1.5 + Math.cos(th) * R], lookAt: [0, 4.5, -1.5], fov: 46, roll: lerp(2, -2, p) };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.15 + 0.5 * (F >= T.million ? Math.exp(-(F - T.million) / 5) : 0)} punch={punchIn(F, fps, T.million, 0.12, 14)} shake={shake(F, T.million, { amp: 16, dur: 11, seed: "mil" })}>
          <BattleWorld frame={F} palette={palette} sentry={{ storm: 1, expression: "smug", glow: 1, armL: lerp(40, 98, flex), armR: lerp(40, 98, flex), foreL: lerp(-20, 92, flex), foreR: lerp(-20, 92, flex), head: -3, wind: 0.5, squash: squashPop(f2, fps, T.million, 0.08) }}>
            <group position={[0, SENTRY_CHEST_Y + 0.4, -2.7]} scale={Math.max(0.001, sun)}>
              <InkShape pts={starburst(0, 0, 3.3, 4.6, 16, `sun-${Math.floor(F / 4)}`)} fill={palette.heroA} ink={0.1} shade={0.85} seed="sunray" />
              <InkShape pts={ellipse(0, 0, 2.9, 2.9, 36)} fill="#FFE46A" ink={0.1} z={0.02} seed="sun" />
              <InkShape pts={ellipse(0, 0, 2.2, 2.2, 30)} fill="#FFF6C4" ink={0} z={0.03} />
            </group>
          </BattleWorld>
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.33} seed={f2} color={palette.flash} inner={800} count={20} thickness={1.3} opacity={0.3 + 0.5 * sun} />
        <ActionWord text="x1,000,000" x={w * 0.5} y={h * 0.085} start={T.million} size={150} rotate={-5} color={palette.flash} />
        <WordCaptions words={W("power", 0, 10)} end={T.powerB} emphasis={["million", "exploding", "suns"]} highlight={palette.flash} />
      </>
    );
  };

  const powerB = () => {
    const p = u(T.powerB, T.plan);
    const rip = gesture(f2, fps, T.ripped - 5, { hold: 200, settle: false });
    const apart = spr(f2, fps, T.ripped - 1, { damping: 10, stiffness: 140, mass: 0.8 });
    const cam: CameraShot = { position: [0.5, 2.4, lerp(7.2, 6.6, p)], lookAt: [0, 4.9, -1.5], fov: 58, roll: -3 };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.2} punch={punchIn(F, fps, T.ripped, 0.14, 12)} shake={shake(F, T.ripped, { amp: 22, dur: 12, seed: "rip" })}>
          <BattleWorld frame={F} palette={palette} sentry={{ storm: 0.45, expression: "angry", glow: 1, armL: lerp(55, 104, rip), armR: lerp(55, 104, rip), foreL: lerp(70, -6, rip), foreR: lerp(70, -6, rip), wind: 0.6, squash: squashPop(f2, fps, T.ripped, 0.1), shadow: false }}>
            <mesh material={getFlatMaterial(palette.accent, 0.7)} position={[0, 5, -2.5]} scale={[40, 40, 1]}>
              <planeGeometry args={[1, 1]} />
            </mesh>
            {[-1, 1].map((s) => (
              <group key={s} position={[s * (0.02 + 0.95 * apart), SENTRY_CHEST_Y + 0.9 - 0.3 * apart, -2.0]} rotation={[0, 0, (-s * 15 * apart * Math.PI) / 180]} scale={1.35}>
                <InkShape pts={s === 1 ? GOD_HALF : mirror(GOD_HALF)} fill={INK} ink={0} />
              </group>
            ))}
            <group position={[0, SENTRY_CHEST_Y + 0.2, -2.2]} scale={Math.max(0.001, apart)}>
              <InkShape pts={starburst(0, 0, 2.2, 4.6, 14, `rip-${f2}`)} fill="#FFFFFF" ink={0} />
            </group>
          </BattleWorld>
        </ComicStage>
        {F >= T.ripped ? <SpeedLines cx={0.5} cy={0.36} seed={f2} color="#FFFFFF" inner={720} count={26} thickness={1.4} opacity={0.75} /> : null}
        <ActionWord text="RRRIP!" x={w * 0.5} y={h * 0.1} start={T.ripped} size={190} rotate={-6} color="#FFFFFF" shadow={INK} />
        <WordCaptions words={W("power", 10)} end={T.plan} emphasis={["ripped", "half"]} highlight={palette.flash} />
      </>
    );
  };

  // ============================================================ PLAN
  const planA = () => {
    const wi = whipIn(T.plan);
    const g = gesture(f2, fps, T.plan + 3, { hold: 200, settle: false });
    const wag = Math.sin(f2 * 0.9) * 13 * g;
    return (
      <>
        <ComicStage {...stage} camera={doomCam(T.plan, T.planB, wi)} keyLight={[-5, 6, -4]} whipBlur={wi * 60}>
          <BattleWorld frame={F} palette={palette} doom={{ mode: "front", armR: 8 + 70 * g, foreR: 6 + 95 * g + wag, armL: 10, head: Math.sin(f2 * 0.9 + 1) * 5 * g, eyeGlow: 0.6 }} />
        </ComicStage>
        <WordCaptions words={W("plan", 0, 5)} end={T.planB} emphasis={["doesn't"]} />
      </>
    );
  };

  const planB = () => {
    const p = u(T.planB, T.void);
    const g = gesture(f2, fps, wf("plan", "what") - 3, { hold: 200, settle: false });
    const flare = spr(f2, fps, T.inside - 1);
    const cam: CameraShot = { position: [-0.45, 1.5, lerp(0.15, 0.6, p)], lookAt: [0.05, 2.08, DOOM_Z], fov: 36, roll: 5 };
    return (
      <>
        <ComicStage {...stage} camera={cam} keyLight={[-5, 6, -4]} flash={0.14 * flare} punch={punchIn(F, fps, T.inside, 0.12, 16)} shake={shake(F, T.inside, { amp: 9, dur: 9, seed: "ins" })}>
          <BattleWorld frame={F} palette={palette} doom={{ mode: "front", armR: 8 + 120 * g, foreR: 6 + 156 * spr(f2, fps, wf("plan", "what")), armL: 10, head: -4 * g, eyeGlow: 0.5 + 0.5 * flare }} />
        </ComicStage>
        {F >= T.inside ? <SpeedLines cx={0.5} cy={0.4} seed={f2} color={GREEN} inner={640} count={26} thickness={1.4} opacity={0.65} /> : null}
        <WordCaptions words={W("plan", 5)} end={T.void} emphasis={["inside"]} />
      </>
    );
  };

  // ============================================================ THE VOID
  const voidA = () => {
    const p = u(T.void, T.voidB);
    const g = gesture(f2, fps, wf("void", "worst") - 3, { hold: 200, settle: false });
    const cam: CameraShot = { position: [lerp(-0.9, 0.4, p), 3.5, lerp(3.9, 3.1, p)], lookAt: [0, SENTRY_HEAD_Y - 0.55, -1.5], fov: 40, roll: lerp(3, 7, p) };
    return (
      <>
        <ComicStage {...stage} camera={cam} ambient={0.16} punch={punchIn(F, fps, T.head, 0.08, 12)}>
          <BattleWorld
            frame={F}
            palette={palette}
            sentry={{ storm: lerp(0.6, 0.12, p), expression: F < T.head ? "sad" : "shocked", glow: 0, armL: lerp(12, 140, g), armR: lerp(12, 140, g), foreL: lerp(8, 92, g), foreR: lerp(8, 92, g), head: 7 * g, lean: Math.sin(f2 / 9) * 2, wind: 0.2, squash: squashPop(f2, fps, T.head, 0.09) }}
            voids={[{ rise: lerp(0.15, 0.6, p) }]}
          />
        </ComicStage>
        <SweatDrop x={w * 0.7} y={h * 0.2} start={wf("void", "enemy")} size={64} />
        <ShockLines x={w * 0.5} y={h * 0.2} start={T.head} size={280} color="#FFFFFF" from={-150} to={-30} />
        <WordCaptions words={W("void", 0, 9)} end={T.voidB} emphasis={["worst", "enemy", "head"]} />
      </>
    );
  };

  const voidB = () => {
    const p = u(T.voidB, T.spell);
    const rise = spr(f2, fps, T.voidB + 1, { damping: 10, stiffness: 110, mass: 0.9 });
    const cam: CameraShot = { position: [0.5, 0.4, lerp(7.0, 6.3, p)], lookAt: [0, lerp(4.0, 6.0, rise), -2.5], fov: 50, roll: -4 };
    return (
      <>
        <ComicStage {...stage} camera={cam} ambient={0.14} punch={punchIn(F, fps, T.voidWord, 0.14, 14)} shake={shake(F, T.voidWord, { amp: 24, dur: 13, seed: "void" })}>
          <BattleWorld frame={F} palette={palette} sentry={{ storm: 0.12, expression: "shocked", glow: 0, armL: 70, armR: 70, foreL: -20, foreR: -20, head: -8, wind: -0.3, squash: squashPop(f2, fps, T.voidB + 2, 0.1) }} voids={[{ position: [0, 1.4, -3.8], scale: 2.5, rise: 0.55 + 0.5 * rise }]} />
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.3} seed={f2} color={palette.accent} inner={780} count={24} thickness={1.6} opacity={0.75} />
        <ActionWord text="THE VOID" x={w * 0.5} y={h * 0.72} start={T.voidWord - 2} size={230} rotate={-5} color={palette.accent} shadow={INK} stroke="#FFFFFF" />
      </>
    );
  };

  // ============================================================ ONE SPELL
  const spell = () => {
    const wi = whipIn(T.spell);
    const g = onTwos(F - T.spell);
    const raise = gesture(g, fps, 3, { hold: 200, settle: false });
    const magic = spr(f2, fps, wf("spell", "spell") - 2, { damping: 8, stiffness: 160, mass: 0.7 });
    const fire = F >= T.need - 2;
    return (
      <>
        <ComicStage {...stage} camera={doomCam(T.spell, T.no, wi)} keyLight={[-5, 6, -4]} flash={magic * 0.16 + (fire ? 0.3 * Math.exp(-(F - T.need + 2) / 4) : 0)} punch={punchIn(F, fps, T.need - 2, 0.1, 14)} shake={shake(F, T.need - 2, { amp: 16, dur: 11, seed: "need" })} whipBlur={wi * 60}>
          <BattleWorld frame={F} palette={palette} doom={{ mode: "front", armR: 8 + 107 * raise, foreR: 6 + 30 * spr(g, fps, 6), armL: 10, head: 3 * Math.sin(f2 / 4), magic, eyeGlow: clamp01(0.3 + amp * 1.6), squash: squashPop(f2, fps, T.need - 2, 0.06) }}>
            {fire ? (
              <group position={[0, 0, DOOM_Z - 0.25]} rotation={[0, Math.PI, 0]}>
                <Lightning from={[1.05, 2.35]} to={[5.2, 3.9]} seed={`spell-${f2}`} color={GREEN} width={0.16} segments={8} branches={2} />
              </group>
            ) : null}
          </BattleWorld>
        </ComicStage>
        {F >= T.spell + 12 ? <SpeedLines cx={0.68} cy={0.3} seed={f2} color={GREEN} inner={720} count={22} thickness={1.4} opacity={0.6} /> : null}
        <SpeechBubble lines={["ONE SPELL IS", "ALL I NEED."]} x={w * 0.4} y={h * 0.115} tailTo={[w * 0.37, h * 0.3]} start={T.spell + 3} size={88} />
        <ActionWord text="ZZRAKK!" x={w * 0.62} y={h * 0.7} start={T.need - 2} size={170} rotate={-8} color="#B6FF5C" shadow={palette.accent} />
      </>
    );
  };

  // ============================================================ "NO!" (on ones)
  const no = () => {
    const swallow = spr(F, fps, T.no + 13, { damping: 13, stiffness: 120, mass: 0.9 });
    const hit = F - T.no;
    const cam: CameraShot = { position: [0.6, 3.1, lerp(4.4, 3.9, u(T.no, T.awake))], lookAt: [0, SENTRY_HEAD_Y - 0.75, -1.5], fov: 42, roll: 6 };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.6 * Math.exp(-hit / 3)} punch={punchIn(F, fps, T.no, 0.14, 8)} shake={addShake(shake(F, T.no, { amp: 26, dur: 12, seed: "no1" }), shake(F, T.no + 13, { amp: 14, dur: 10, seed: "no2" }))}>
          <BattleWorld
            frame={F}
            palette={palette}
            ones
            sentry={{ storm: 0.3 * (1 - swallow), expression: "shocked", mouth: mouthAt(noCues as MouthCue[], F, fps, Math.round(L.no.start * FPS)), glow: 0, armL: 112, armR: 112, foreL: -25, foreR: -25, head: -10, lean: -6, wind: -0.8, squash: squashPop(F, fps, T.no, 0.16) }}
            voids={[{ rise: 1, scale: 2.3 }, { position: [0, lerp(-3.5, 1.3, swallow), -1.2], scale: 1.3, rise: 1, tendrils: 5 }]}
          >
            {hit < 10 ? (
              <group position={[0, 0, -1.32]}>
                <Lightning from={[4.2, SENTRY_CHEST_Y + 2.8]} to={[0.15, SENTRY_CHEST_Y + 0.1]} seed={`hit-${F}`} color={GREEN} width={0.2} segments={8} branches={2} />
                <InkShape pts={starburst(0.1, SENTRY_CHEST_Y - 0.2, 0.3, 0.7, 10, `imp-${F}`)} fill={GREEN} ink={0.05} z={0.02} seed="imp" />
              </group>
            ) : null}
          </BattleWorld>
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.36} seed={F} color={GREEN} inner={760} count={26} thickness={1.6} opacity={0.75} />
        <ActionWord text="KRAK!" x={w * 0.27} y={h * 0.6} start={T.no} size={190} rotate={-10} color="#B6FF5C" shadow={palette.accent} />
        <SpeechBubble lines={["NO—!"]} x={w * 0.72} y={h * 0.11} tailTo={[w * 0.56, h * 0.27]} start={T.no + 1} size={120} variant="shout" />
      </>
    );
  };

  // ============================================================ THE VOID IS AWAKE
  const awakeA = () => {
    const p = u(T.awake, T.awakeB);
    const open = spr(f2, fps, T.gone, CALM);
    const cam: CameraShot = { position: [lerp(-0.7, 0.2, p), 0.9, lerp(6.0, 5.2, p)], lookAt: [0, 3.9, -1.6], fov: 44, roll: -2 };
    return (
      <>
        <ComicStage {...stage} camera={cam} ambient={0.13}>
          <BattleWorld frame={F} palette={palette} voids={[{ position: [0, 0.4, -1.6], scale: lerp(1.6, 1.75, open), rise: 1, eyeColor: open > 0.5 ? palette.accent : "#4A1020" }]} />
        </ComicStage>
        <WordCaptions words={W("awake", 0, 4)} end={T.awakeB} emphasis={["gone"]} />
      </>
    );
  };

  const awakeB = () => {
    const p = u(T.awakeB, T.awakeC);
    const flare = spr(f2, fps, T.awakeWord - 1, { damping: 9, stiffness: 150, mass: 0.8 });
    const cam: CameraShot = { position: [0.7, 0.45, 6.3], lookAt: [0, lerp(3.8, 5.6, p), -2.6], fov: 48, roll: 3 };
    return (
      <>
        <ComicStage {...stage} camera={cam} ambient={0.13} punch={punchIn(F, fps, T.awakeWord, 0.12, 12)} shake={shake(F, T.awakeWord, { amp: 20, dur: 12, seed: "awk" })}>
          <BattleWorld frame={F} palette={palette} doom={{ mode: "silhouette", position: [0.5, -0.7, 3.5], inkColor: palette.heroB, armR: 10, armL: 10, magic: 0, lean: -5 * flare }} voids={[{ position: [0, 1.0, -2.6], scale: 2.7, rise: lerp(0.9, 1.05, flare) }]} />
        </ComicStage>
        {F >= T.awakeWord ? <SpeedLines cx={0.5} cy={0.3} seed={f2} color={palette.accent} inner={780} count={24} thickness={1.6} opacity={0.75} /> : null}
        <WordCaptions words={W("awake", 4, 10)} end={T.awakeC} emphasis={["void", "awake"]} />
      </>
    );
  };

  const awakeC = () => {
    const p = u(T.awakeC, T.question);
    const g = gesture(f2, fps, T.not - 4, { hold: 200, settle: false });
    const cam: CameraShot = { position: [0.9, 1.3, lerp(-0.5, -1.1, p)], lookAt: [0.1, 1.95, DOOM_Z], fov: 38, roll: -5 };
    return (
      <>
        <ComicStage {...stage} camera={cam} keyLight={[-5, 6, -4]} ambient={0.15} punch={punchIn(F, fps, T.not, 0.1, 12)} shake={shake(F, T.not, { amp: 14, dur: 10, seed: "not" })}>
          <BattleWorld frame={F} palette={palette} doom={{ mode: "front", armR: 8 + 48 * g, foreR: 6 + 74 * g, armL: 8 + 30 * g, foreL: 6 + 50 * g, head: -6 * g, lean: 7 * g, wind: 0.25 + 0.5 * g, eyeGlow: 0.6 - 0.3 * g + 0.12 * Math.sin(f2), squash: squashPop(f2, fps, T.not, 0.09) }} />
        </ComicStage>
        <SweatDrop x={w * 0.64} y={h * 0.24} start={wf("awake", "it")} size={66} />
        <ShockLines x={w * 0.47} y={h * 0.25} start={T.not} size={300} color="#FFFFFF" from={-150} to={-30} />
        <WordCaptions words={W("awake", 10)} end={T.question} emphasis={["not", "orders"]} />
      </>
    );
  };

  // ============================================================ THE QUESTION
  const question = () => {
    const p = u(T.question, T.end);
    const voidCam: CameraShot = { position: [0, 7.4, lerp(3.4, 2.7, p)], lookAt: [0, 9.0, -3.8], fov: 32, roll: -4 };
    return (
      <>
        <SplitPanel
          start={T.question}
          topShift={-h * 0.24}
          bottomShift={h * 0.24}
          top={
            <>
              <ComicStage {...stage} camera={doomFaceCam(p)} keyLight={[-5, 6, -4]} flash={0.12} punch={punchIn(F, fps, T.doomWord, 0.12, 10)}>
                <BattleWorld frame={F} palette={palette} doom={{ mode: "front", eyeGlow: 0.7 + 0.3 * Math.sin(f2 / 3) }} />
              </ComicStage>
              <SpeedLines cx={0.5} cy={0.5} seed={f2 + 1} color={GREEN} inner={470} count={30} opacity={0.7} />
            </>
          }
          bottom={
            <>
              <ComicStage {...stage} camera={voidCam} ambient={0.13} punch={punchIn(F, fps, T.voidQ, 0.14, 10)} shake={shake(F, T.voidQ, { amp: 14, dur: 10, seed: "vq" })}>
                <BattleWorld frame={F} palette={palette} voids={[{}]} />
              </ComicStage>
              <SpeedLines cx={0.5} cy={0.5} seed={f2} color={palette.accent} inner={470} count={30} opacity={0.8} />
            </>
          }
        />
        <Caption lines={["WHO REALLY", "*WINS?*"]} start={wf("question", "who") - 2} end={T.doomWord - 1} y={0.5} size={124} rotate={-12.5} highlight={palette.flash} />
        <Caption lines={["*DOOM*…", "OR THE *VOID*?"]} start={T.doomWord - 1} y={0.5} size={124} rotate={-12.5} />
      </>
    );
  };

  const shots: { from: number; slide?: "left" | "right"; render: () => React.ReactNode }[] = [
    { from: 0, render: hook1 },
    { from: T.shot2, render: hook2 },
    { from: T.shot3, render: hook3 },
    { from: T.power, slide: "right", render: powerA },
    { from: T.powerB, slide: "right", render: powerB },
    { from: T.plan, render: planA },
    { from: T.planB, render: planB },
    { from: T.void, slide: "left", render: voidA },
    { from: T.voidB, render: voidB },
    { from: T.spell, render: spell },
    { from: T.no, render: no },
    { from: T.awake, slide: "right", render: awakeA },
    { from: T.awakeB, render: awakeB },
    { from: T.awakeC, render: awakeC },
    { from: T.question, render: question },
  ];

  return (
    <AbsoluteFill style={{ background: palette.sky }}>
      {shots.map((s, i) => {
        const next = shots[i + 1];
        const to = next ? next.from + (next.slide ? 9 : 0) : T.end + 30;
        if (F < s.from || F >= to) return null;
        return s.slide ? (
          <PanelSlide key={i} start={s.from} from={s.slide}>
            {s.render()}
          </PanelSlide>
        ) : (
          <AbsoluteFill key={i}>{s.render()}</AbsoluteFill>
        );
      })}
      {audio ? <Audio src={staticFile("audio/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
