import React from "react";
import { BlobShadow, InkShape, Ribbon } from "../comic3d/InkShape";
import { ellipse, mirror, Pt, rect, smooth } from "../comic3d/shapes";
import { boilStep } from "../comic3d/timing";
import { idle, Joint } from "./rig";
import { LEAN_BODY as B } from "./SpiderMan";

const SKIN = "#F2C29A";
const SKIN_SHADE = "#D9A078";
const star = (cx: number, cy: number, r: number, r2 = r * 0.42): Pt[] =>
  Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r2 : r;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as Pt;
  });

type Look = { suit: string; suitShade: string; upper: string; upperShade: string; lower: string; hand: string; leg: string; legShade: string; boot: string; belt: string; head: string; headShade: string; neck: string; bulk: number };
const LOOKS: Record<AvengerWho, Look> = {
  thor: { suit: "#3F466A", suitShade: "#2C3250", upper: SKIN, upperShade: SKIN_SHADE, lower: "#3F466A", hand: SKIN, leg: "#343A5A", legShade: "#262B46", boot: "#6B5334", belt: "#6B5334", head: SKIN, headShade: SKIN_SHADE, neck: SKIN_SHADE, bulk: 1.16 },
  cap: { suit: "#2F5FC4", suitShade: "#234A9C", upper: "#2F5FC4", upperShade: "#234A9C", lower: "#D63A3A", hand: "#D63A3A", leg: "#2F5FC4", legShade: "#234A9C", boot: "#D63A3A", belt: "#7A5A30", head: SKIN, headShade: SKIN_SHADE, neck: "#234A9C", bulk: 1.1 },
  panther: { suit: "#35305A", suitShade: "#231F40", upper: "#35305A", upperShade: "#231F40", lower: "#35305A", hand: "#35305A", leg: "#35305A", legShade: "#231F40", boot: "#231F40", belt: "#C9D2E0", head: "#35305A", headShade: "#231F40", neck: "#231F40", bulk: 1.04 },
};
const SILVER = "#D5DCEA";

// Thor
const CAPE = smooth([[-0.3, 1.98], [0.3, 1.98], [0.44, 1.3], [0.52, 0.3], [0.3, 0.2], [0.1, 0.3], [-0.12, 0.2], [-0.34, 0.3], [-0.52, 0.24], [-0.44, 1.3]], 2);
const CAPE_SHADE = smooth([[0.12, 1.9], [0.3, 1.96], [0.44, 1.3], [0.52, 0.3], [0.3, 0.2], [0.2, 0.26], [0.26, 1.2]], 2);
const HAIR_BACK = smooth([[-0.185, 0.3], [-0.165, 0.44], [0, 0.485], [0.165, 0.44], [0.185, 0.3], [0.2, 0.1], [0.185, -0.03], [0.12, -0.06], [0.1, 0.06], [-0.1, 0.06], [-0.12, -0.06], [-0.185, -0.03], [-0.2, 0.1]], 2);
const HAIR_TOP = smooth([[-0.166, 0.31], [-0.16, 0.37], [-0.1, 0.445], [0, 0.47], [0.1, 0.445], [0.16, 0.37], [0.166, 0.31], [0.145, 0.385], [0.075, 0.425], [0.005, 0.395], [-0.065, 0.425], [-0.145, 0.385]], 1);
const BEARD = smooth([[-0.15, 0.22], [-0.125, 0.12], [-0.065, 0.04], [0, 0.015], [0.065, 0.04], [0.125, 0.12], [0.15, 0.22], [0.1, 0.165], [0.05, 0.185], [0, 0.175], [-0.05, 0.185], [-0.1, 0.165]], 1);
// Captain America
const HELMET = smooth([[-0.162, 0.24], [-0.157, 0.34], [-0.1, 0.425], [0, 0.45], [0.1, 0.425], [0.157, 0.34], [0.162, 0.24], [0.14, 0.14], [0.118, 0.19], [0.1, 0.222], [0.03, 0.212], [0, 0.185], [-0.03, 0.212], [-0.1, 0.222], [-0.118, 0.19], [-0.14, 0.14]], 1);
const WING: Pt[] = [[0.15, 0.31], [0.215, 0.39], [0.195, 0.325], [0.215, 0.3], [0.19, 0.285], [0.2, 0.25], [0.155, 0.255]];
const STRIPES = [[-0.2, 1.57], [0.2, 1.57], [0.152, 1.44], [0.146, 1.37], [-0.146, 1.37], [-0.152, 1.44]] as Pt[];
// Black Panther
const EAR: Pt[] = [[0.08, 0.415], [0.135, 0.505], [0.152, 0.375]];
const LENS: Pt[] = smooth([[0.028, 0.25], [0.07, 0.29], [0.128, 0.285], [0.104, 0.24], [0.06, 0.226]], 1);

export type AvengerWho = "thor" | "cap" | "panther";
export type AvengerProps = {
  frame: number;
  fps: number;
  who: AvengerWho;
  position?: [number, number, number];
  scale?: number;
  /** Shoulder / elbow angles in degrees. 0 = arm hanging down, positive = raised outward. */
  armL?: number;
  armR?: number;
  foreL?: number;
  foreR?: number;
  head?: number;
  lean?: number;
  /** 0..1 puzzled: one brow up, mouth pulled to the side (masked heroes just tilt). */
  puzzled?: number;
  ink?: number;
  shadowColor?: string;
  name?: string;
};

/** Thor, Captain America or Black Panther as a rigged card in the same lean flat style as Spider-Man. Feet at the origin. */
export const Avenger: React.FC<AvengerProps> = ({ frame, fps, who, position = [0, 0, 0], scale = 1, armL = 7, armR = 7, foreL = 6, foreR = 6, head = 0, lean = 0, puzzled = 0, ink = 0.013, shadowColor, name = who }) => {
  const id = idle(name, frame, fps);
  const boil = boilStep(frame);
  const L = LOOKS[who];
  const P = 0.0008;
  const BACK = -0.016;
  const body = (zAbs: number, key: string) => ({ ink, inkZ: BACK - zAbs, boil, boilAmp: 0.003, seed: `${name}-${key}` });
  const line = (pts: Pt[], color: string, width = 0.008, z = 0.0016) => <Ribbon pts={pts} width={width} color={color} z={z} />;
  const blink = id.blink > 0.5;

  const arm = (side: 1 | -1, shoulder: number, elbow: number) => (
    <Joint at={[0.272 * side, 1.905]} rot={shoulder * side} z={0.02} scale={[side, 1]}>
      <InkShape pts={B.UPPER} fill={L.upper} {...body(0.02, `ua${side}`)} />
      <InkShape pts={B.UPPER_SHADE} fill={L.upperShade} shade={0.75} ink={0} z={P} />
      {who === "thor" ? <InkShape pts={ellipse(0.008, -0.02, 0.07, 0.075, 14)} fill={SILVER} ink={0.008} z={P * 2} seed={`${name}-pd${side}`} /> : null}
      <Joint at={[0, -0.41]} rot={elbow} z={0.004}>
        {who === "thor" && side === 1 ? (
          // the hammer hangs from his right hand
          <group position={[0.01, 0, -0.002]}>
            <InkShape pts={rect(-0.017, -0.78, 0.017, -0.4)} fill="#7A5A30" {...body(0.022, "hh")} />
            <InkShape pts={smooth(rect(-0.13, -0.95, 0.13, -0.76), 1)} fill="#AEB6C6" {...body(0.022, "hm")} />
            <InkShape pts={rect(0.03, -0.945, 0.125, -0.765)} fill="#8088A0" shade={0.75} ink={0} z={P} />
          </group>
        ) : null}
        <InkShape pts={B.LOWER} fill={L.lower} {...body(0.024, `la${side}`)} />
        {who === "panther" ? line([[-0.04, -0.2], [0.05, -0.18]], SILVER, 0.007) : null}
        <InkShape pts={B.THUMB} fill={L.hand} {...body(0.024, `tb${side}`)} />
        <InkShape pts={B.HAND} fill={L.hand} z={0.0004} {...body(0.0244, `hd${side}`)} />
        {line([[-0.029, -0.375], [0.033, -0.375]], "#14101A", 0.006)}
        {who === "cap" && side === -1 ? (
          // the shield, on his left arm
          <group position={[0.02, -0.26, 0.012]}>
            <InkShape pts={ellipse(0, 0, 0.3, 0.3, 30)} fill="#D63A3A" ink={0.014} boil={boil} boilAmp={0.003} seed={`${name}-sh`} />
            <InkShape pts={ellipse(0, 0, 0.235, 0.235, 26)} fill="#F4F1E6" ink={0} z={P} />
            <InkShape pts={ellipse(0, 0, 0.17, 0.17, 22)} fill="#D63A3A" ink={0} z={P * 2} />
            <InkShape pts={ellipse(0, 0, 0.108, 0.108, 18)} fill="#2F5FC4" ink={0} z={P * 3} />
            <InkShape pts={star(0, 0, 0.095)} fill="#F4F1E6" ink={0} z={P * 4} />
          </group>
        ) : null}
      </Joint>
    </Joint>
  );
  const leg = (side: 1 | -1) => (
    <Joint at={[0.086 * side, 1.24]} rot={4 * side} z={0.002} scale={[side, 1]}>
      <InkShape pts={B.THIGH} fill={L.leg} {...body(0.002, `th${side}`)} />
      <InkShape pts={B.THIGH_SHADE} fill={L.legShade} shade={0.75} ink={0} z={P} />
      <Joint at={[0, -0.56]} z={0.004}>
        <InkShape pts={B.SHIN} fill={L.leg} {...body(0.006, `sh${side}`)} />
        <InkShape pts={B.BOOT} fill={L.boot} ink={0} z={P} />
        {line([[-0.057, -0.24], [0.07, -0.22]], "#14101A", 0.007)}
      </Joint>
    </Joint>
  );

  const face = () => {
    if (who === "panther")
      return (
        <>
          {[EAR, mirror(EAR)].map((p, i) => (
            <InkShape key={i} pts={p} fill={L.head} z={-0.002} {...body(0.028, `ear${i}`)} />
          ))}
          {[LENS, mirror(LENS)].map((p, i) => (
            <group key={i} position={[0, blink ? 0.12 : 0, 0.002]} scale={[1, blink ? 0.5 : 1, 1]}>
              <InkShape pts={p} fill="#FFFFFF" ink={0.006} seed={`${name}-ln${i}`} />
            </group>
          ))}
          {line([[0, 0.34], [0, 0.44]], SILVER, 0.007)}
          {line(smooth([[-0.1, 0.36], [0, 0.325], [0.1, 0.36]], 1, false), SILVER, 0.006)}
          {[-1, 1].map((s) => (
            <React.Fragment key={s}>{line([[0.05 * s, 0.09], [0.115 * s, 0.2]], SILVER, 0.006)}</React.Fragment>
          ))}
          {line([[-0.03, 0.12], [0.03, 0.12]], SILVER, 0.005)}
        </>
      );
    const brow = "#7A5416";
    // comic eyes: a solid black wedge under a heavy brow, with a small light fleck. No white ovals.
    const EYE: Pt[] = [[-0.03, 0.004], [-0.008, 0.016], [0.026, 0.012], [0.03, 0.002], [0.006, -0.011], [-0.02, -0.007]];
    const eyes = (
      <>
        {[-1, 1].map((s) => (
          <group key={s} position={[0.066 * s, 0.258, 0.003]} scale={[s * 1.15, blink ? 0.25 : 1.15, 1]}>
            <InkShape pts={EYE} fill="#14101A" ink={0} />
            {blink ? null : <InkShape pts={ellipse(-0.006, 0.004, 0.006, 0.005, 8)} fill="#FFFFFF" ink={0} z={0.001} />}
          </group>
        ))}
      </>
    );
    const brows = (color: string, width: number) => (
      <>
        {line([[-0.108, 0.292 + 0.022 * puzzled], [-0.06, 0.3 + 0.018 * puzzled], [-0.026, 0.284]], color, width, 0.004)}
        {line([[0.026, 0.284], [0.06, 0.298 - 0.008 * puzzled], [0.108, 0.29 - 0.008 * puzzled]], color, width, 0.004)}
      </>
    );
    const cheeks = (
      <>
        {[-1, 1].map((s) => (
          <React.Fragment key={s}>{line([[0.118 * s, 0.215], [0.1 * s, 0.16]], "#14101A", 0.006, 0.004)}</React.Fragment>
        ))}
      </>
    );
    const mouth = line(smooth([[-0.04, 0.112 + 0.004 * puzzled], [0, 0.106], [0.044, 0.114 - 0.014 * puzzled]], 1, false), "#14101A", 0.009, 0.004);
    if (who === "thor")
      return (
        <>
          <InkShape pts={BEARD} fill="#D9AE45" ink={0} z={P * 2} />
          <InkShape pts={HAIR_TOP} fill="#F2CF5A" ink={0.008} z={P * 3} seed={`${name}-ht`} />
          {eyes}
          {brows(brow, 0.02)}
          {line([[0.004, 0.25], [0.016, 0.205], [-0.004, 0.198]], "#14101A", 0.007, 0.004)}
          {mouth}
        </>
      );
    return (
      <>
        <InkShape pts={HELMET} fill="#2F5FC4" ink={0.008} z={P * 2} seed={`${name}-hl`} />
        {[WING, mirror(WING)].map((p, i) => (
          <InkShape key={i} pts={p} fill="#F4F1E6" ink={0.008} z={P * 3} seed={`${name}-wg${i}`} />
        ))}
        {line([[-0.034, 0.335], [0, 0.415], [0.034, 0.335]], "#F4F1E6", 0.014, 0.004)}
        {line([[-0.02, 0.362], [0.02, 0.362]], "#F4F1E6", 0.012, 0.004)}
        {[-1, 1].map((s) => (
          <InkShape key={s} pts={smooth([[0.022 * s, 0.258], [0.062 * s, 0.288], [0.114 * s, 0.268], [0.066 * s, 0.232]], 1)} fill={SKIN} ink={0.006} z={0.0025} seed={`${name}-eh${s}`} />
        ))}
        {eyes}
        {line([[0.004, 0.205], [0.014, 0.172], [-0.004, 0.166]], "#14101A", 0.007, 0.004)}
        {cheeks}
        {mouth}
      </>
    );
  };

  return (
    <group position={position} scale={scale}>
      <BlobShadow radius={0.55} color={shadowColor} />
      <group rotation={[0, 0, (lean * Math.PI) / 180]} scale={[L.bulk, id.breath, 1]}>
        {who === "thor" ? (
          <>
            <InkShape pts={CAPE} fill="#D63A3A" z={-0.01} {...body(-0.01, "cape")} />
            <InkShape pts={CAPE_SHADE} fill="#A82A30" shade={0.75} ink={0} z={-0.01 + P} />
          </>
        ) : null}
        {leg(-1)}
        {leg(1)}
        <InkShape pts={B.TORSO} fill={L.suit} z={0.008} {...body(0.008, "torso")} />
        <InkShape pts={B.SIDE_SHADE} fill={L.suitShade} shade={0.75} ink={0} z={0.008 + P} />
        {who === "panther" ? <Ribbon pts={[[-0.148, 1.365], [0.148, 1.365]]} width={0.014} color={SILVER} z={0.008 + P * 2} /> : <InkShape pts={B.BELT} fill={L.belt} ink={0} z={0.008 + P} />}
        <group position={[0, 0, 0.008 + P * 2]}>
          {who === "thor" ? (
            <>
              {[[0.115, 1.86], [0.09, 1.66], [0.07, 1.48]].map(([x, y]) =>
                [-1, 1].map((s) => <InkShape key={`${x}${s}`} pts={ellipse(x * s, y, 0.04, 0.04, 12)} fill={SILVER} ink={0.007} seed={`${name}-d${x}${s}`} />),
              )}
              {line([[0, 2.0], [0, 1.4]], "#2C3250", 0.008, 0.0005)}
            </>
          ) : null}
          {who === "cap" ? (
            <>
              <InkShape pts={STRIPES} fill="#F4F1E6" ink={0} />
              {[-0.125, -0.042, 0.042, 0.125].map((x) => (
                <InkShape key={x} pts={rect(x - 0.021, 1.372, x + 0.021, 1.565)} fill="#D63A3A" ink={0} z={P} />
              ))}
              {line([[-0.2, 1.57], [0.2, 1.57]], "#14101A", 0.007, P * 2)}
              <InkShape pts={star(0, 1.79, 0.1)} fill="#F4F1E6" ink={0.007} z={P} seed={`${name}-star`} />
            </>
          ) : null}
          {who === "panther" ? (
            <>
              {Array.from({ length: 7 }, (_, i) => {
                const u = i / 6 - 0.5;
                const x = u * 0.4;
                const y = 1.86 + Math.abs(u) * 0.22;
                return <InkShape key={i} pts={[[x - 0.026, y + 0.03], [x + 0.026, y + 0.03], [x, y - 0.045]]} fill={SILVER} ink={0.005} seed={`${name}-nk${i}`} />;
              })}
              {line(smooth([[-0.2, 1.74], [0, 1.66], [0.2, 1.74]], 1, false), "#A070FF", 0.008)}
              {line(smooth([[-0.14, 1.58], [0, 1.52], [0.14, 1.58]], 1, false), "#A070FF", 0.008)}
            </>
          ) : null}
        </group>
        {arm(-1, armL, foreL)}
        {arm(1, armR, foreR)}
        <Joint at={[0, 2.05]} rot={head + id.tilt} z={0.03}>
          {who === "thor" ? <InkShape pts={HAIR_BACK} fill="#E0B84A" z={-0.014} {...body(0.016, "hairb")} /> : null}
          <InkShape pts={B.NECK} fill={L.neck} z={-0.012} {...body(0.018, "neck")} />
          <InkShape pts={B.HEAD} fill={L.head} ink={ink} boil={boil} boilAmp={0.003} seed={`${name}-head`} />
          <InkShape pts={B.HEAD_SHADE} fill={L.headShade} shade={0.75} ink={0} z={P} />
          <group position={[0, 0, P]}>{face()}</group>
        </Joint>
      </group>
    </group>
  );
};
