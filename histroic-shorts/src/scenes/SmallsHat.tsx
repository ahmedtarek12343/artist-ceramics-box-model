import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Stick, StickProps } from "../characters/Stick";
import { CameraShot } from "../comic3d/ComicStage";
import { Casts, Glow, RealStage } from "../comic3d/RealStage";
import { boilStep, lerp, onTwos, smooth01, spr } from "../comic3d/timing";
import timeline from "../data/smalls.timeline.json";
import { Capitol, D1, D2, Daylight, Dock, Fort, Harbor, House, Planter, UnionShip, V3 } from "./smallsWorld";

const C = timeline.cues;
export const SMALLS_TOTAL_FRAMES = C.end;
const FIX: Record<string, string> = { eighteen: "", "sixty-two,": "1862," };
const WORDS = timeline.lines.flatMap((l) => l.words).map((w) => ({ t: w.t, w: FIX[w.w.toLowerCase()] ?? w.w }));

const SKIN = "#7A4A2E";
const PALE = "#F0C9A8";
const GREY = "#6A6E7A";

/** "The Hat That Stole a Warship": Robert Smalls and the Planter, May 1862. Flat stick characters in a lit 3D world. */
export const SmallsHat: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
  const { fps, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 5) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const pop = (t: number) => spr(F, fps, t, { damping: 10, stiffness: 170, mass: 0.6 });
  const bob = (i: number) => Math.sin(f2 * 0.12 + i * 1.7) * 0.025;
  const sway = (i: number) => Math.sin(f2 * 0.09 + i * 2.1) * 4;
  /** A stick character with idle life. */
  const P = (p: StickProps & { i?: number }) => {
    const i = p.i ?? 0;
    const at = p.position ?? [0, 0, 0];
    return <Stick boil={boil} armR={[14 + sway(i), 0.25]} armL={[14 - sway(i), 0.25]} {...p} position={[at[0], at[1] + bob(i), at[2]]} />;
  };
  const walk = (i: number): Pick<StickProps, "legR" | "legL" | "armR" | "armL"> => {
    const a = 26 * Math.sin(f2 * 0.5 + i * 2);
    return { legR: [a, 0], legL: [a, 0], armR: [-a * 0.8, 0.2], armL: [-a * 0.8, 0.2] };
  };
  const smalls = (p: StickProps = {}, coat = true, hat = true) => P({ skin: SKIN, top: coat ? "#24304F" : "#8A7A5A", buttons: coat, hat: hat ? "straw" : "none", name: "smalls", ...p });
  const captain = (p: StickProps = {}) => P({ skin: PALE, top: "#24304F", buttons: true, hat: "straw", stache: "#5A4030", hair: "#5A4030", name: "captain", i: 3, ...p });
  const officer = (i: number, p: StickProps = {}) => P({ skin: i % 2 ? "#E8B894" : PALE, top: GREY, hat: "cap", hatColor: "#7A7E8A", hair: "#3A2A1E", name: `off${i}`, i: i + 4, ...p });
  const hannah = (p: StickProps = {}) => P({ skin: "#8A5636", top: "#6B8F5E", hat: "bonnet", hatColor: "#EDE6D2", name: "hannah", i: 1, scale: 0.94, ...p });
  const kid = (i: number, p: StickProps = {}) => P({ skin: i ? "#8A5636" : SKIN, top: i ? "#C96A4A" : "#C9A24A", name: `kid${i}`, i: i + 8, scale: i ? 0.5 : 0.62, ...p });
  const sailor = (i: number, p: StickProps = {}) => P({ skin: i ? "#E8B894" : PALE, top: "#24448A", hat: "cap", hatColor: "#1E2A4A", hair: "#6A4A2A", name: `sailor${i}`, i: i + 11, ...p });

  const CAM = {
    deck: { position: [14.6, D1 + 2.0, 9.6], lookAt: [11.6, D1 + 1.7, 0.8], fov: 40, roll: -1 } as CameraShot,
    wheel: { position: [6.9, D2 + 2.55, 5.3], lookAt: [4.75, D2 + 2.3, 0], fov: 38, roll: 1.5 } as CameraShot,
    wheel2: { position: [5.6, D2 + 2.6, 7.4], lookAt: [3.9, D2 + 2.3, 0], fov: 42, roll: 1 } as CameraShot,
    wide: { position: [42, 6.4, 25], lookAt: [3, 9.2, 0], fov: 52, roll: -2 } as CameraShot,
  };
  const mixCam = (a: CameraShot, b: CameraShot, t: number): CameraShot => ({
    position: a.position.map((v, i) => lerp(v, b.position[i], t)) as V3,
    lookAt: a.lookAt.map((v, i) => lerp(v, b.lookAt[i], t)) as V3,
    fov: lerp(a.fov ?? 40, b.fov ?? 40, t),
    roll: lerp(a.roll ?? 0, b.roll ?? 0, t),
  });
  const stage = (cam: CameraShot, children: React.ReactNode, exposure = 1.5) => (
    <RealStage camera={cam} sky="#070B1E" exposure={exposure}>
      {children}
    </RealStage>
  );
  const WHEEL: V3 = [4.3, D2 + 0.12, 0.45];
  const DUSK = 0.5;

  // ------------------------------------------------------------ 1. the hat, then the stolen ship
  const hook = () => {
    if (F < C.stole) {
      const p = u(0, C.stole);
      return stage(
        { position: [lerp(5.4, 4.9, p), D2 + lerp(2.2, 2.0, p), lerp(4.6, 3.8, p)], lookAt: [3.45, D2 + 1.5, 0.9], fov: 34, roll: lerp(-2, 1, p) },
        <>
          <Harbor F={F} />
          <Planter F={F} hat3d smoke={0} />
        </>,
        1.7,
      );
    }
    const p = u(C.stole, C.who);
    return stage(
      { ...CAM.wide, position: [lerp(46, 40, p), lerp(5.2, 7.4, p), lerp(27, 24, p)] },
      <>
        <Harbor F={F} speed={3} />
        <Fort at={[-90, 0, -70]} s={1.4} />
        <Fort at={[-40, 0, -190]} s={1.2} />
        <Planter F={F}>
          <Casts>{smalls({ position: WHEEL, eyes: "sly", mouth: "smile", armR: [80, -0.35] })}</Casts>
        </Planter>
      </>,
    );
  };

  // ------------------------------------------------------------ 2. the captain and his hat
  const who = () => {
    if (F >= C.planter - 4 && F < C.everyone - 6) {
      const p = u(C.planter - 4, C.everyone - 6);
      return stage(
        { position: [lerp(1, -3, p), D1 + lerp(4.4, 3.4, p), lerp(22, 18, p)], lookAt: [-6.5, D1 + 2.6, 3], fov: 40, roll: -1.5 },
        <>
          <Harbor F={F} dawn={DUSK} />
          <Fort at={[-90, 0, -70]} s={1.4} />
          <Planter F={F} />
        </>,
      );
    }
    const sal = pop(C.everyone);
    const p = u(C.who, C.pilot);
    return stage(
      { ...CAM.deck, position: [lerp(15.2, 14.2, p), D1 + 2.0, lerp(10.4, 9.4, p)] },
      <>
        <Harbor F={F} dawn={DUSK} />
        <Fort at={[-60, 0, -120]} s={1.4} />
        <Planter F={F}>
          <Casts>
            {officer(0, { position: [9.9, D1 + 0.12, 0.5], armR: [14 + 126 * sal, 0.7 * sal + 0.2], eyes: sal > 0.5 ? "wide" : "neutral", look: [0.8, 0.2] })}
            {captain({ position: [12, D1 + 0.12, 1.3], armR: [42, -0.9], armL: [42, -0.9], eyes: "sly", mouth: "smile", scale: 1.05 })}
            {officer(1, { position: [13.9, D1 + 0.12, 0.3], armR: [14 + 126 * pop(C.everyone + 5), 0.8], look: [-0.8, 0.2] })}
          </Casts>
        </Planter>
      </>,
    );
  };

  // ------------------------------------------------------------ 3. the man at the wheel
  const pilot = () => {
    const z = u(C.enslaved - 6, C.enslaved + 10);
    const sly = F >= C.enslaved;
    return stage(
      mixCam(CAM.wheel2, { position: [5.9, D2 + 2.6, 5.0], lookAt: [4.45, D2 + 2.4, 0], fov: 36, roll: 2 }, z),
      <>
        <Harbor F={F} dawn={DUSK} />
        <Fort at={[-60, 0, -120]} s={1.4} />
        <Planter F={F}>
          <Casts>
            {captain({ position: [3.0, D2 + 0.12, 0.25], armR: [20, 0.3], armL: [20, 0.3], eyes: "shut", mouth: "smile", look: [0.4, 0] })}
            {smalls({ position: [4.75, D2 + 0.12, 0.5], armR: [80, -0.35], eyes: sly ? "sly" : "neutral", look: sly ? [-0.9, 0.6] : [0.5, 0], mouth: F >= C.watching ? "smile" : "flat", tilt: sly ? 6 : 0 }, false, false)}
          </Casts>
        </Planter>
      </>,
    );
  };

  // ------------------------------------------------------------ 4. the officers leave; coat, hat, boilers
  const night = () => {
    if (F < C.smalls) {
      const p = u(C.night, C.smalls);
      return stage(
        { ...CAM.deck, lookAt: [lerp(10.6, 13.4, p), D1 + 1.7, 0.8] },
        <>
          <Harbor F={F} />
          <Fort at={[-60, 0, -120]} s={1.4} />
          <Planter F={F} smoke={0}>
            <Casts>
              {captain({ position: [lerp(10.6, 19, p), D1 + 0.12, 1.3], ...walk(0), eyes: "shut", mouth: "open" })}
              {officer(0, { position: [lerp(8.8, 17, p), D1 + 0.12, 0.6], ...walk(1), eyes: "shut" })}
              {officer(1, { position: [lerp(7.2, 15.2, p), D1 + 0.12, 1.5], ...walk(2), eyes: "sly" })}
            </Casts>
          </Planter>
        </>,
      );
    }
    if (F < C.boilers - 4) {
      const coat = F >= C.coat;
      const hat = F >= C.hat2 - 3;
      const drop = spr(F, fps, C.hat2 - 3, { damping: 9, stiffness: 150, mass: 0.6 });
      return stage(
        { ...CAM.wheel, position: [6.9, D2 + 2.55, lerp(5.6, 5.0, u(C.smalls, C.boilers))] },
        <>
          <Harbor F={F} />
          <Planter F={F} smoke={0}>
            <Casts>{smalls({ position: WHEEL, stretch: 1 + 0.14 * hit(C.coat, 3) - 0.1 * hit(C.hat2, 3), eyes: hat ? "sly" : coat ? "angry" : "wide", mouth: hat ? "smile" : "flat", look: [0.4, hat ? 0 : 0.4], hatLift: [0, (1 - drop) * 2.2, (1 - drop) * 30], armR: [coat && !hat ? 150 : 80, -0.35], armL: [coat && !hat ? 150 : 12, 0.3] }, coat, hat)}</Casts>
          </Planter>
        </>,
      );
    }
    const p = u(C.boilers - 4, C.family);
    return stage(
      { ...CAM.wide, position: [lerp(40, 44, p), 6.4, 25] },
      <>
        <Harbor F={F} speed={lerp(0.5, 3, p)} />
        <Fort at={[-90, 0, -70]} s={1.4} />
        <Planter F={F} smoke={0.3 + 0.9 * pop(C.boilers)}>
          <Casts>{smalls({ position: WHEEL, eyes: "sly", armR: [80, -0.35] })}</Casts>
        </Planter>
      </>,
    );
  };

  // ------------------------------------------------------------ 5. the family at the wharf
  const family = () => {
    const arrive = u(C.family, C.wife - 14);
    const shipX = lerp(-52, -24.4, 1 - (1 - arrive) ** 2);
    const v = u(C.wife - 6, C.forts);
    const hop = (i: number, from: V3, toX: number): V3 => {
      const t = u(C.wife + i * 6, C.wife + 20 + i * 6);
      return [lerp(from[0], shipX + toX, t), from[1] + 1.6 * Math.sin(Math.PI * t), lerp(from[2], 1, t)];
    };
    const cheer = (i: number): Pick<StickProps, "armR" | "armL"> => ({ armR: [140 + 20 * Math.sin(f2 * 0.5 + i), 0.3], armL: [140 - 20 * Math.sin(f2 * 0.5 + i), 0.3] });
    return stage(
      { position: [lerp(3.5, -6, v), 4.9, 12.5], lookAt: [lerp(0.2, -10.5, v), 4.2, 0.6], fov: 44, roll: -1 },
      <>
        <Harbor F={F} speed={0.4} />
        <Fort at={[-70, 0, -150]} s={1.4} />
        <Dock at={[0, 0, 0]} />
        <group position={[shipX, 0, 0]}>
          <Planter F={F} smoke={0.5}>
            <Casts>{smalls({ position: [15.4, D1 + 0.12, 0.4], armR: [150 + 14 * Math.sin(f2 * 0.6), 0.3], eyes: "happy", mouth: "smile" })}</Casts>
          </Planter>
        </group>
        <Casts>
          {hannah({ position: hop(0, [-1.2, D1 + 0.12, 1.2], 13.6), ...cheer(0), eyes: "wide", mouth: "open", look: [-0.8, 0] })}
          {kid(0, { position: hop(1, [0.6, D1 + 0.12, 2.0], 12.4), ...cheer(1), eyes: "happy", mouth: "smile" })}
          {kid(1, { position: hop(2, [1.8, D1 + 0.12, 1.4], 11.4), ...cheer(2), eyes: "wide", mouth: "open" })}
        </Casts>
      </>,
    );
  };

  // ------------------------------------------------------------ 6. the forts
  const forts = () => {
    const p = u(C.forts, C.signal);
    const threat = u(C.blow - 8, C.blow + 6);
    return stage(
      { position: [lerp(27, 22, p), 3.2, 42], lookAt: [0, lerp(8, 10, p), -20], fov: 50, roll: 2 },
      <>
        <Harbor F={F} speed={2} />
        <Fort at={[0, 0, -46]} s={2.3} threat={threat} />
        <Fort at={[-130, 0, -160]} s={1.4} />
        <group position={[lerp(-14, 2, p), 0, 0]}>
          <Planter F={F} lit={0.5}>
            <Casts>{smalls({ position: WHEEL, eyes: "wide", armR: [80, -0.35] })}</Casts>
          </Planter>
        </group>
      </>,
      1.9,
    );
  };

  // ------------------------------------------------------------ 7. the signal, the telescope, the guard
  const signal = () => {
    if (F < C.dark) {
      const steam = Math.max(hit(C.secret, 7), hit(C.secret + 10, 7));
      const p = u(C.signal, C.dark);
      return stage(
        { position: [lerp(10.5, 9.2, p), D2 + 4.2, lerp(13.5, 12, p)], lookAt: [2.9, D2 + 3.5, 0], fov: 44, roll: -1.5 },
        <>
          <Harbor F={F} speed={2} />
          <Fort at={[-50, 0, -90]} s={2} />
          <Planter F={F} steam={steam} lit={0.5}>
            <Casts>{smalls({ position: WHEEL, eyes: "sly", mouth: "flat", lean: -2, armR: [steam > 0.15 ? 168 : 80, steam > 0.15 ? 0.1 : -0.35], armL: [40, -0.9], look: [0.3, 0.2] })}</Casts>
          </Planter>
        </>,
      );
    }
    if (F < C.sumter) {
      const p = u(C.dark, C.sumter);
      return (
        <>
          {stage(
            { position: [9 + Math.sin(F * 0.07) * 0.25, D2 + 2.9 + Math.cos(F * 0.09) * 0.12, 17], lookAt: [4.3, D2 + 2.7, 0], fov: lerp(24, 20, p), roll: 0 },
            <>
              <Harbor F={F} speed={2} />
              <Planter F={F} lamp={0.1} lit={0.25} smoke={0.6}>
                {smalls({ position: WHEEL, mono: "#0A0D18", monoKeepHat: true, armR: [80, -0.35], scarf: false })}
                <Glow at={[4.3, D2 + 3.25, 0.9]} size={2.6} color="#FFE6A0" k={0.35 + 0.25 * hit(C.only, 10)} />
              </Planter>
            </>,
            1.1,
          )}
          <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 44%, rgba(0,0,0,0) 0, rgba(0,0,0,0) 27%, rgba(0,0,0,0.97) 28.5%)" }} />
        </>
      );
    }
    const wave = pop(C.passed - 4);
    return stage(
      { position: [6.2, 22.4, -22.5], lookAt: [3.2, 21.7, -33], fov: 36, roll: 1.5 },
      <>
        <Harbor F={F} />
        <Fort at={[0, 0, -46]} s={2.3} />
        <Casts>{officer(0, { position: [3.2, 19.7, -33.4], stache: "#3A2A1E", eyes: wave > 0.5 ? "shut" : "sly", mouth: wave > 0.5 ? "open" : "flat", armR: [30 + 120 * wave + 16 * wave * Math.sin(f2 * 0.7), 0.3], armL: [20, 0.3], look: [0.5, -0.3], tilt: 5 * wave })}</Casts>
        <Glow at={[4.4, 19.7 + 2.0 + 1.2 * wave, -33.2]} size={3} color="#FFB45A" k={0.8} />
        <pointLight position={[4.4, 22.5, -32.6]} color="#FFB45A" intensity={30} distance={14} decay={1.6} />
      </>,
    );
  };

  // ------------------------------------------------------------ 8. the Union navy
  const unionCam: CameraShot = { position: [1.6, D1 + 3.3, 11.5], lookAt: [-9, D1 + 1.9, 0], fov: 46, roll: -1.5 };
  const union = (dawn: number, aim: number, calm: boolean, sheet: number) =>
    stage(
      { ...unionCam, position: [unionCam.position[0] + Math.sin(F * 0.02) * 0.3, unionCam.position[1], unionCam.position[2]] },
      <>
        <Harbor F={F} dawn={dawn} />
        <group position={[-44, 0, -40]} scale={0.9}>
          <Planter F={F} sheet={sheet} flagDown={sheet} />
        </group>
        <UnionShip F={F} aim={aim}>
          <Casts>
            {sailor(0, { position: [-5.4, D1 + 0.12, 1.5], armL: calm ? [150, 0.3] : [96, 0.1], armR: calm ? [150, 0.3] : [20, 0.3], eyes: calm ? "happy" : "wide", mouth: calm ? "smile" : "open", look: [-0.9, 0] })}
            {sailor(1, { position: [-7.1, D1 + 0.12, 2.2], scale: 0.95, lean: calm ? 0 : -10, armL: [calm ? 14 : 70, 0.3], eyes: calm ? "wide" : "angry", mouth: calm ? "open" : "grit", look: [-0.9, 0] })}
          </Casts>
          {!calm ? <Glow at={[-8.0, D1 + 1.5, 2.3]} size={1.6} color="#FF7A2A" k={aim} /> : null}
        </UnionShip>
      </>,
    );

  // ------------------------------------------------------------ 9. the flag comes down, the sheet goes up
  const sheet = () => {
    const down = u(C.sheet + 8, C.flag + 6);
    const up = u(C.white - 8, C.white + 22);
    const pull = F < C.white + 22 ? 12 * Math.sin(f2 * 0.8) : 0;
    const p = u(C.sheet, C.free);
    return stage(
      { position: [lerp(-10.5, -11.5, p), D1 + lerp(3.4, 4.6, p), 12.5], lookAt: [-15.0, D1 + lerp(2.6, 4.4, p), 0], fov: 46, roll: 1.5 },
      <>
        <Harbor F={F} dawn={lerp(0.55, 0.8, p)} speed={1.5} />
        <Planter F={F} flagDown={down} sheet={up} lit={0.4}>
          <Casts>
            {smalls({ position: [-15.3, D1 + 0.12, 0.9], armR: [150 + pull, 0.3], armL: [150 - pull, 0.3], eyes: up > 0.9 ? "happy" : "angry", mouth: up > 0.9 ? "smile" : "grit", look: [-0.3, 0.8] })}
            {hannah({ position: [-13.5, D1 + 0.12, 3.0], armL: [80 + 40 * (1 - up), 0.2], eyes: "wide", look: [-0.6, 0.6] })}
          </Casts>
        </Planter>
      </>,
    );
  };

  // ------------------------------------------------------------ 10. free
  const free = () => {
    if (F < C.free2 - 8) return union(0.85, 1 - u(C.silent - 4, C.silent + 12), F >= C.silent + 4, 1);
    const p = u(C.free2 - 8, C.after);
    const cheer = (i: number): Pick<StickProps, "armR" | "armL" | "stretch"> => ({ armR: [150 + 16 * Math.sin(f2 * 0.6 + i), 0.3], armL: [150 - 16 * Math.sin(f2 * 0.6 + i), 0.3], stretch: 1 + 0.05 * Math.sin(f2 * 0.6 + i) });
    return stage(
      { ...CAM.deck, position: [14.6, D1 + lerp(2.0, 3.2, p), lerp(9.6, 12, p)], lookAt: [11.6, D1 + lerp(1.7, 2.4, p), 0.8] },
      <>
        <Harbor F={F} dawn={1} />
        <Planter F={F} sheet={1} flagDown={1} lit={0.3}>
          <Casts>
            {hannah({ position: [10.4, D1 + 0.12, 0.7], ...cheer(0), eyes: "happy", mouth: "smile" })}
            {smalls({ position: [12.6, D1 + 0.12, 1.2], ...cheer(1), eyes: "happy", mouth: "open" })}
            {kid(0, { position: [11.5, D1 + 0.12, 2.3], ...cheer(2), eyes: "happy", mouth: "smile" })}
            {kid(1, { position: [13.8, D1 + 0.12, 2.0], ...cheer(3), eyes: "happy", mouth: "open" })}
          </Casts>
        </Planter>
      </>,
    );
  };

  // ------------------------------------------------------------ 11. the man under the hat
  const after = () => {
    if (F < C.house - 6) {
      const lift = pop(C.under - 2);
      return stage(
        { position: [13.9, D1 + 2.8, lerp(7.4, 6.6, u(C.after, C.house))], lookAt: [12.5, D1 + 2.6, 1.2], fov: 36, roll: 1 },
        <>
          <Harbor F={F} dawn={1} />
          <Planter F={F} sheet={1} flagDown={1} lit={0.3}>
            <Casts>{smalls({ position: [12.4, D1 + 0.12, 1.2], hatLift: [0.22 * lift, 0.34 * lift, -18 * lift], armR: [14 + 150 * lift, 0.5], eyes: "happy", mouth: "smile", tilt: -4 * lift })}</Casts>
          </Planter>
        </>,
      );
    }
    const suit: StickProps = { top: "#3A3A48", buttons: false };
    if (F < C.congress - 6) {
      const p = u(C.house - 6, C.congress - 6);
      return stage(
        { position: [lerp(3.4, 2.4, p), 3.0, lerp(18.5, 17, p)], lookAt: [0, lerp(3.6, 4.4, p), 0], fov: 46, roll: -1 },
        <>
          <Daylight />
          <House sold={pop(C.house)} />
          <Casts>
            {smalls({ ...suit, position: [-1.2, 0.05, 6.5], armR: [42, -0.9], armL: [42, -0.9], eyes: "happy", mouth: "smile" }, false, false)}
            {hannah({ position: [-3.2, 0.05, 6.0], eyes: "happy", mouth: "smile" })}
            {kid(0, { position: [1.0, 0.05, 6.8], armR: [150, 0.3], armL: [150, 0.3], eyes: "happy", mouth: "open" })}
          </Casts>
        </>,
        1.15,
      );
    }
    const p = u(C.congress - 6, C.endq);
    const wave = pop(C.congress);
    return stage(
      { position: [lerp(2.6, 1.8, p), 3.2, lerp(10.4, 9.4, p)], lookAt: [0, lerp(4.4, 5.4, p), -5], fov: 46, roll: 1.5 },
      <>
        <Daylight />
        <Capitol />
        <Casts>{smalls({ ...suit, position: [0, 0.6, 2.7], armR: [14 + 140 * wave + 12 * wave * Math.sin(f2 * 0.6), 0.3], eyes: "happy", mouth: "open" }, false, false)}</Casts>
      </>,
      1.15,
    );
  };

  // ------------------------------------------------------------ 12. the question
  const end = () => {
    const tip = pop(C.school - 4) - pop(C.school + 10);
    return stage(
      { ...CAM.wheel, position: [6.9, D2 + 2.55, lerp(5.6, 4.9, u(C.endq, C.end))] },
      <>
        <Harbor F={F} speed={2} />
        <Planter F={F}>
          <Casts>{smalls({ position: WHEEL, eyes: "sly", mouth: "smile", look: [0.5, 0], hatLift: [0.1 * tip, 0.3 * tip, -14 * tip], armR: [80 + 80 * tip, -0.35 + 0.8 * tip], tilt: 4 })}</Casts>
        </Planter>
      </>,
    );
  };

  const shots: { from: number; render: () => React.ReactNode }[] = [
    { from: 0, render: hook },
    { from: C.who, render: who },
    { from: C.pilot, render: pilot },
    { from: C.night, render: night },
    { from: C.family, render: family },
    { from: C.forts, render: forts },
    { from: C.signal, render: signal },
    { from: C.union, render: () => union(0.4, u(C.aimed - 10, C.aimed + 4), false, 0) },
    { from: C.sheet, render: sheet },
    { from: C.free, render: free },
    { from: C.after, render: after },
    { from: C.endq, render: end },
  ];
  let cur = shots[0];
  for (const s of shots) if (F >= s.from) cur = s;
  const now = F / fps;
  let word = "";
  for (const wd of WORDS) if (wd.t <= now + 0.02 && wd.w) word = wd.w;

  return (
    <AbsoluteFill style={{ background: "#05070F" }}>
      {cur.render()}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 90% 75% at 50% 46%, rgba(4,4,20,0) 55%, rgba(4,4,20,0.5) 100%)", mixBlendMode: "multiply", pointerEvents: "none" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: h * 0.68, textAlign: "center", fontFamily: "Arial Black, Arial, Helvetica, sans-serif", fontWeight: 900, fontSize: 86, color: "#FFFFFF", WebkitTextStroke: "14px #000000", paintOrder: "stroke fill", letterSpacing: -1 }}>{word.toLowerCase()}</div>
      {audio ? <Audio src={staticFile("audio/smalls/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
