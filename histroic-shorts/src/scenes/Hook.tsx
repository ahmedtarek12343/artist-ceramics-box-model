import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Doom } from "../characters/Doom";
import { Sentry } from "../characters/Sentry";
import { VoidShadow } from "../characters/VoidShadow";
import { ComicStage } from "../comic3d/ComicStage";
import { CastleSet } from "../comic3d/env/CastleSet";
import { InkShape } from "../comic3d/InkShape";
import { Lightning } from "../comic3d/Lightning";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { AngerVein, ShockLines } from "../comic3d/overlays/ComicSymbols";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { SplitPanel } from "../comic3d/overlays/SplitPanel";
import { ComicPalette, sentryDoomPalette } from "../comic3d/palette";
import { Pt, starburst } from "../comic3d/shapes";
import { addShake, boilStep, gesture, lerp, onTwos, punchIn, shake, smooth01, spr, squashPop, srand, LOOSE } from "../comic3d/timing";

export const HOOK_FRAMES = 120;
const SHOT2 = 44; // whip-pan cut to Doom
const SHOT3 = 86; // split-panel face-off

const SENTRY_SCALE = 1.5;
const SENTRY_FLOAT = 1.6;
const SENTRY_POS: [number, number, number] = [0, 0, -1.5];
const SENTRY_HEAD: [number, number, number] = [0, SENTRY_SCALE * (SENTRY_FLOAT + 2.05), -1.5];
const SENTRY_CHEST: [number, number, number] = [0, SENTRY_SCALE * (SENTRY_FLOAT + 1.35), -1.5];

/** Gold power aura + crackling lightning around the Sentry (animated on twos). */
const PowerStorm: React.FC<{ f2: number; palette: ComicPalette; power: number }> = ({ f2, palette, power }) => {
  const bolts = 7;
  return (
    <group position={SENTRY_CHEST}>
      <group position={[0, 0, -0.12]} scale={power}>
        <InkShape pts={starburst(0, 0.1, 0.95, 1.5, 11, `aura-${f2}`)} fill={palette.heroA} ink={0.07} shade={0.82} boil={boilStep(f2)} seed="aura" />
        <InkShape pts={starburst(0, 0.1, 0.6, 1.0, 9, `aura2-${f2}`)} fill="#FFF3B0" ink={0} z={0.01} />
      </group>
      {Array.from({ length: bolts }, (_, i) => {
        // each bolt lives for 4 frames, staggered, so the storm crackles instead of flickering uniformly
        const life = Math.floor((f2 + i * 2) / 4);
        const a = (i / bolts) * Math.PI * 2 + srand(`ba-${i}-${life}`) * 0.5;
        const r = (2.2 + Math.abs(srand(`br-${i}-${life}`)) * 2.2) * power;
        const from: Pt = [Math.cos(a) * 0.75, 0.1 + Math.sin(a) * 0.95];
        const to: Pt = [Math.cos(a) * r * 0.8, 0.1 + Math.sin(a) * r];
        // only bolts pointing down may pass in front of the body, so nothing ever crosses the face
        return <Lightning key={i} from={from} to={to} seed={`bolt-${i}-${life}`} color={palette.heroA} width={0.1} z={Math.sin(a) < -0.35 ? 0.12 : -0.06} />;
      })}
    </group>
  );
};

type WorldProps = { frame: number; palette: ComicPalette; doom: "silhouette" | "front" | "none"; sentry?: boolean; doomPose?: { arm: number; fore: number; magic: number; glow: number; squash: [number, number] } };

/** The whole 3D world of the hook. Each shot renders it with its own camera. */
const HookWorld: React.FC<WorldProps> = ({ frame, palette, doom, sentry = true, doomPose }) => {
  const { fps } = useVideoConfig();
  const f2 = onTwos(frame); // characters + effects on twos
  const boil = boilStep(frame);
  const wind = lerp(0.9, 0.5, spr(f2, fps, 0, LOOSE)); // cape starts flung out and settles (follow-through)
  return (
    <>
      <CastleSet palette={palette} boil={boil} />
      {sentry ? (
        <>
          <VoidShadow frame={f2} fps={fps} position={[0, 2.2, -3.8]} scale={2.1} rise={lerp(0.9, 1, spr(f2, fps, 0, LOOSE))} />
          <PowerStorm f2={f2} palette={palette} power={1} />
          <Sentry
            frame={f2}
            fps={fps}
            position={SENTRY_POS}
            scale={SENTRY_SCALE}
            float={SENTRY_FLOAT}
            expression="angry"
            glow={1}
            armL={62}
            armR={62}
            foreL={-34}
            foreR={-34}
            head={-4}
            wind={wind}
            shadowColor={palette.shadow}
          />
        </>
      ) : null}
      {doom === "silhouette" ? (
        <Doom frame={f2} fps={fps} position={[-0.15, -1.62, 3.3]} silhouette shadow={false} armR={150} foreR={-18} armL={10} magic={0.85} ink={0.05} wind={0.3} />
      ) : doom === "front" ? (
        <group position={[0, 0, 2.6]} rotation={[0, Math.PI, 0]}>
          <Doom
            frame={f2}
            fps={fps}
            armR={8 + (doomPose?.arm ?? 0)}
            foreR={6 + (doomPose?.fore ?? 0)}
            armL={10}
            magic={doomPose?.magic ?? 0}
            eyeGlow={doomPose?.glow ?? 0.6}
            squash={doomPose?.squash}
            wind={0.25}
            shadowColor={palette.shadow}
          />
        </group>
      ) : null}
    </>
  );
};

export const Hook: React.FC<{ palette?: ComicPalette }> = ({ palette = sentryDoomPalette }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const f2 = onTwos(frame);

  // ---- shot 1: the Sentry + the Void, low hero angle, slow push-in, lightning strikes at 0 and 22
  const strike = (t: number) => (frame >= t ? Math.exp(-(frame - t) / 3.5) : 0);
  const flash1 = Math.max(strike(0) * 0.8, strike(22));
  const push1 = smooth01(frame / SHOT2);
  const whipOut = smooth01((frame - (SHOT2 - 5)) / 5);
  const cam1 = {
    position: [lerp(0.9, 0.7, push1), 0.45, lerp(6.3, 5.4, push1)] as [number, number, number],
    lookAt: [lerp(0, 9, whipOut * whipOut), lerp(4.15, 4.3, push1), -1.5] as [number, number, number],
    fov: 46,
    roll: lerp(-3, -1, push1),
  };

  // ---- shot 2: Doom, low hero angle close-up; hand raise = anticipation -> spring -> hold
  const g = frame - SHOT2;
  const raise = gesture(onTwos(g), fps, 4, { anticipation: 4, hold: 60, settle: false });
  const magic = spr(onTwos(g), fps, 12, { damping: 8, stiffness: 160, mass: 0.7 });
  const whipIn = 1 - smooth01(g / 5);
  const push2 = smooth01(g / (SHOT3 - SHOT2));
  const cam2 = {
    position: [lerp(-1.3, -1.0, push2) - whipIn * 6, lerp(0.7, 0.85, push2), lerp(-1.9, -1.3, push2)] as [number, number, number],
    lookAt: [-0.4 - whipIn * 6, 1.75, 2.6] as [number, number, number],
    fov: 40,
    roll: 3,
  };
  const doomPose = { arm: 107 * raise, fore: 30 * spr(onTwos(g), fps, 7) /* forearm lags the upper arm */, magic, glow: 0.55 + 0.45 * magic, squash: squashPop(onTwos(g), fps, 8, 0.06) };

  // ---- shot 3: diagonal split-panel face-off
  const h = frame - SHOT3;
  const push3 = smooth01(h / (HOOK_FRAMES - SHOT3));
  const camS = { position: [0.5, SENTRY_HEAD[1] - 0.9, lerp(3.6, 3.1, push3)] as [number, number, number], lookAt: [0, SENTRY_HEAD[1] - 0.05, -1.5] as [number, number, number], fov: 34, roll: -4 };
  const camD = { position: [-0.5, 1.35, lerp(0.2, 0.55, push3)] as [number, number, number], lookAt: [0, 2.05, 2.6] as [number, number, number], fov: 34, roll: 4 };

  const halftone = { dotSize: 8, angle: 45, strength: 0.55 };
  return (
    <AbsoluteFill style={{ background: palette.sky }}>
      {frame < SHOT2 ? (
        <>
        <ComicStage
          palette={palette}
          camera={cam1}
          flash={flash1}
          halftone={halftone}
          punch={punchIn(frame, fps, 22, 0.1, 10)}
          shake={addShake(shake(frame, 0, { amp: 14, dur: 10, seed: "k1" }), shake(frame, 22, { amp: 20, dur: 12, seed: "k2" }))}
          whipBlur={whipOut * 60}
        >
          <HookWorld frame={frame} palette={palette} doom="silhouette" />
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.34} seed={f2} color={palette.flash} inner={760} count={22} thickness={1.4} opacity={0.35 + 0.5 * flash1} />
        <ActionWord text="KRA-KOOM!" x={width * 0.5} y={height * 0.075} start={-6} duration={34} size={150} rotate={-7} color={palette.flash} />
        <ShockLines x={width * 0.5} y={height * 0.3} start={22} size={300} color={palette.flash} from={-150} to={-30} />
        </>
      ) : null}

      {frame >= SHOT2 && frame < SHOT3 ? (
        <>
        <ComicStage palette={palette} camera={cam2} halftone={halftone} keyLight={[-5, 6, -4]} flash={magic * 0.18 * (0.7 + 0.3 * Math.sin(f2))} punch={punchIn(frame, fps, SHOT2 + 12, 0.08, 20)} shake={shake(frame, SHOT2 + 12, { amp: 10, dur: 9, seed: "k3" })} whipBlur={whipIn * 60}>
          <HookWorld frame={frame} palette={palette} doom="front" sentry={false} doomPose={doomPose} />
        </ComicStage>
        {g >= 12 ? <SpeedLines cx={0.68} cy={0.3} seed={f2} color="#7DFF5A" inner={700} count={24} thickness={1.5} opacity={0.7} /> : null}
        <ActionWord text="ZZRAKK!" x={width * 0.36} y={height * 0.1} start={SHOT2 + 12} size={150} rotate={9} color="#B6FF5C" shadow={palette.accent} />
        </>
      ) : null}

      {frame >= SHOT3 ? (
        <>
        <SplitPanel
          start={SHOT3}
          topShift={-height * 0.22}
          bottomShift={height * 0.24}
          top={
            <>
              <ComicStage palette={palette} camera={camS} halftone={halftone} flash={0.25} shake={shake(frame, SHOT3 + 6, { amp: 12, dur: 10, seed: "k4" })}>
                <HookWorld frame={frame} palette={palette} doom="none" />
              </ComicStage>
              <SpeedLines cx={0.5} cy={0.5} seed={f2} color={palette.flash} inner={470} count={30} opacity={0.8} />
            </>
          }
          bottom={
            <>
              <ComicStage palette={palette} camera={camD} halftone={halftone} keyLight={[-5, 6, -4]} flash={0.12}>
                <HookWorld frame={frame} palette={palette} doom="front" sentry={false} doomPose={{ arm: 0, fore: 0, magic: 0, glow: 0.7 + 0.3 * Math.sin(f2 / 3), squash: [1, 1] }} />
              </ComicStage>
              <SpeedLines cx={0.5} cy={0.5} seed={f2 + 1} color="#7DFF5A" inner={470} count={30} opacity={0.7} />
            </>
          }
        />
        <AngerVein x={width * 0.74} y={height * 0.14} start={SHOT3 + 10} size={80} />
        </>
      ) : null}

      {/* the twist is on screen from frame 0 */}
      <Caption lines={["DOOM BEATS", "*THE SENTRY*"]} start={-12} end={SHOT2} y={0.71} highlight={palette.flash} />
      <Caption lines={["WITHOUT A", "*SINGLE PUNCH*"]} start={SHOT2 + 2} end={SHOT3} y={0.71} />
      <Caption lines={["WITHOUT A", "*SINGLE PUNCH*"]} start={SHOT3 + 6} y={0.5} size={118} rotate={-12.5} />
    </AbsoluteFill>
  );
};
