import React from "react";
import { BlobShadow, InkShape, Ribbon } from "../comic3d/InkShape";
import { INK, mixHex } from "../comic3d/palette";
import { ellipse, Pt, smooth } from "../comic3d/shapes";
import { Joint } from "./rig";

export type WitchWho = "wanda" | "hela" | "clea";
export type WitchProps = {
  position?: [number, number, number];
  scale?: number;
  /** Robe colour. */
  color?: string;
  /** Who is under the mask. */
  who?: WitchWho;
  /** 0 = masked and hooded, 1 = mask gone, face shown. */
  reveal?: number;
  /** Arm raise in degrees (0 hangs, 90 straight out, 150 up). */
  armL?: number;
  armR?: number;
  /** 0..1 glow in the eye sockets and hands. */
  glow?: number;
  glowColor?: string;
  ink?: number;
  boil?: number;
  shadow?: boolean;
  shadowColor?: string;
  name?: string;
};

const mir = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [-x, y] as Pt).reverse();
const ROBE = smooth([[-0.74, 0.07], [-0.5, -0.03], [-0.26, 0.06], [-0.02, -0.03], [0.24, 0.06], [0.5, -0.03], [0.76, 0.08], [0.5, 0.95], [0.33, 1.6], [0.31, 2.05], [0.13, 2.2], [-0.13, 2.2], [-0.31, 2.05], [-0.33, 1.6], [-0.5, 0.95]], 2);
const MANTLE = smooth([[-0.48, 1.98], [-0.28, 2.22], [0.28, 2.22], [0.48, 1.98], [0.42, 1.76], [0.2, 1.66], [0, 1.58], [-0.2, 1.66], [-0.42, 1.76]], 2);
const SASH: Pt[] = [[-0.3, 2.02], [-0.12, 2.14], [0.46, 0.95], [0.5, 0.5], [0.33, 0.44]];
const SLEEVE = smooth([[-0.1, 0.04], [0.1, 0.04], [0.14, -0.4], [0.2, -0.86], [-0.16, -0.86], [-0.12, -0.4]], 2);
/** A hand hanging from the wrist: palm, closed fingers and a thumb. Shared with the other cards. */
export const HAND = smooth([[-0.075, -0.84], [0.075, -0.84], [0.1, -0.95], [0.095, -1.07], [0.05, -1.13], [-0.03, -1.13], [-0.08, -1.07], [-0.09, -0.99], [-0.15, -1.0], [-0.17, -0.95], [-0.1, -0.9]], 1);
const HOOD = smooth([[-0.33, 2.1], [-0.38, 2.5], [-0.24, 2.86], [0, 2.96], [0.24, 2.86], [0.38, 2.5], [0.33, 2.1], [0, 2.02]], 2);
const HOOD_IN = smooth([[-0.23, 2.16], [-0.26, 2.5], [-0.16, 2.76], [0, 2.82], [0.16, 2.76], [0.26, 2.5], [0.23, 2.16], [0, 2.08]], 2);
const MASK = smooth([[-0.175, 2.3], [-0.185, 2.56], [-0.11, 2.74], [0, 2.78], [0.11, 2.74], [0.185, 2.56], [0.175, 2.3], [0.1, 2.14], [0, 2.1], [-0.1, 2.14]], 2);
const JAW: Pt[] = [[-0.165, 2.4], [-0.03, 2.36], [0, 2.44], [0.03, 2.36], [0.165, 2.4], [0.16, 2.28], [0.095, 2.15], [0, 2.115], [-0.095, 2.15], [-0.16, 2.28]];
const SOCKET: Pt[] = [[0.035, 2.5], [0.06, 2.58], [0.16, 2.6], [0.168, 2.5], [0.12, 2.44], [0.06, 2.45]];
const FACE = smooth([[-0.16, 2.42], [-0.165, 2.58], [-0.1, 2.73], [0, 2.77], [0.1, 2.73], [0.165, 2.58], [0.16, 2.42], [0.09, 2.2], [0, 2.14], [-0.09, 2.2]], 2);

const HS = 1.42;
const headT = { position: [0, 2.12 * (1 - HS), 0] as [number, number, number], scale: [HS * 1.13, HS * 0.81, 1] as [number, number, number] };
const LOOK: Record<WitchWho, { skin: string; hair: string; eye: string }> = {
  wanda: { skin: "#F2C2A0", hair: "#9A3A22", eye: "#FF2A3C" },
  hela: { skin: "#E8E4DC", hair: "#14101A", eye: "#3CFF8A" },
  clea: { skin: "#F4D2BC", hair: "#F1ECDD", eye: "#B06CFF" },
};

/** One of Doom's masked witches: a hooded robe with an iron mask, and the face that is under it. */
export const Witch: React.FC<WitchProps> = ({ position = [0, 0, 0], scale = 1, color = "#2F7A4E", who = "wanda", reveal = 0, armL = 8, armR = 8, glow = 0, glowColor, ink = 0.03, boil = 0, shadow = true, shadowColor, name = "witch" }) => {
  const L = LOOK[who];
  const gc = glowColor ?? L.eye;
  const dark = mixHex(color, "#120A20", 0.45);
  const lite = mixHex(color, "#FFFFFF", 0.25);
  const iron = "#8D94AE";
  const ironDark = "#555C7C";
  const off = Math.min(1, Math.max(0, reveal));
  let n = 0;
  const z = () => (n += 1) * 0.002;
  const body = (pts: Pt[], fill: string, key: string) => <InkShape key={key} pts={pts} fill={fill} ink={ink} inkZ={-0.03 - n * 0.002} z={z()} boil={boil} seed={`${name}-${key}`} />;
  const det = (pts: Pt[], fill: string, key: string, line = 0) => <InkShape key={key} pts={pts} fill={fill} ink={line} z={z()} boil={boil} seed={`${name}-${key}`} />;
  const line = (pts: Pt[], w: number, key: string, c = INK) => <Ribbon key={key} pts={pts} width={w} color={c} z={z()} boil={boil} boilAmp={0.004} seed={`${name}-${key}`} />;
  const sleeve = (sign: number, deg: number, key: string) => (
    <Joint key={key} at={[sign * 0.36, 2.0]} rot={sign * deg} z={z()}>
      <InkShape pts={SLEEVE} fill={color} ink={ink} boil={boil} seed={`${name}-${key}`} />
      <InkShape pts={[[-0.12, -0.4], [-0.02, -0.4], [0.0, -0.86], [-0.16, -0.86]]} fill={dark} ink={0} z={0.002} />
      <InkShape pts={[[-0.15, -0.8], [0.19, -0.8], [0.2, -0.86], [-0.16, -0.86]]} fill={lite} ink={0} z={0.003} />
      {glow > 0.05 ? <InkShape pts={ellipse(0, -1.0, 0.2 * glow, 0.2 * glow, 14)} fill={gc} ink={0} z={-0.003} /> : null}
      <group scale={[sign, 1, 1]}>
      <InkShape pts={HAND} fill={off >= 0.5 ? L.skin : iron} ink={ink * 0.8} z={-0.001} boil={boil} seed={`${name}-${key}h`} />
      <Ribbon pts={[[-0.02, -1.01], [-0.02, -1.12]]} width={0.012} z={0.0005} />
      <Ribbon pts={[[0.035, -1.01], [0.035, -1.12]]} width={0.012} z={0.0005} />
      </group>
    </Joint>
  );
  const hairBack: Record<WitchWho, Pt[]> = {
    wanda: smooth([[-0.3, 1.75], [-0.27, 2.5], [-0.17, 2.8], [0, 2.86], [0.17, 2.8], [0.27, 2.5], [0.3, 1.75], [0.12, 1.9], [-0.12, 1.9]], 2),
    hela: smooth([[-0.24, 1.8], [-0.22, 2.5], [-0.15, 2.78], [0, 2.84], [0.15, 2.78], [0.22, 2.5], [0.24, 1.8], [0, 1.95]], 2),
    clea: smooth([[-0.27, 1.95], [-0.25, 2.5], [-0.17, 2.82], [0, 2.88], [0.17, 2.82], [0.25, 2.5], [0.27, 1.95], [0.1, 2.05], [-0.1, 2.05]], 2),
  };
  const fringe: Record<WitchWho, Pt[]> = {
    wanda: smooth([[-0.175, 2.5], [-0.15, 2.72], [0, 2.8], [0.15, 2.72], [0.175, 2.5], [0.1, 2.66], [0, 2.62], [-0.1, 2.66]], 1),
    hela: smooth([[-0.17, 2.56], [-0.14, 2.74], [0, 2.8], [0.14, 2.74], [0.17, 2.56], [0, 2.7]], 1),
    clea: smooth([[-0.175, 2.46], [-0.15, 2.73], [0, 2.81], [0.15, 2.73], [0.175, 2.46], [0.08, 2.7], [-0.04, 2.6]], 1),
  };
  return (
    <group position={position} scale={scale}>
      {shadow ? <BlobShadow radius={0.75} color={shadowColor} /> : null}
      {/* hood (masked) or hair and headdress (revealed) behind the head */}
      <group {...headT}>
      {off < 0.5 ? body(HOOD, dark, "hood") : body(hairBack[who], L.hair, "hairback")}
      {off >= 0.5 && who === "hela"
        ? [-1, 1].flatMap((s) =>
            ([[0.1, 2.72, 0.5, 2.95, 0.42, 3.5, 0.07], [0.17, 2.64, 0.72, 2.72, 0.8, 3.22, 0.065], [0.2, 2.54, 0.8, 2.48, 1.02, 2.86, 0.055]] as number[][]).map(([bx, by, cx, cy, tx, ty, w], i) => {
              const up: Pt[] = [];
              const dn: Pt[] = [];
              for (let k = 0; k <= 8; k++) {
                const u = k / 8;
                const x = (1 - u) * (1 - u) * bx + 2 * u * (1 - u) * cx + u * u * tx;
                const y = (1 - u) * (1 - u) * by + 2 * u * (1 - u) * cy + u * u * ty;
                const dx = 2 * (1 - u) * (cx - bx) + 2 * u * (tx - cx);
                const dy = 2 * (1 - u) * (cy - by) + 2 * u * (ty - cy);
                const l = Math.hypot(dx, dy) || 1;
                const h = w * (1 - u) + 0.004;
                up.push([s * (x - (dy / l) * h), y + (dx / l) * h]);
                dn.push([s * (x + (dy / l) * h), y - (dx / l) * h]);
              }
              return body([...up, ...dn.reverse()], "#14101A", `antler${s}${i}`);
            }),
          )
        : null}
      </group>
      {sleeve(-1, armL, "sl")}
      {body(ROBE, color, "robe")}
      {det(smooth([[0.26, 0.07], [0.5, -0.01], [0.72, 0.09], [0.48, 0.95], [0.32, 1.6], [0.2, 1.5], [0.3, 0.9]], 1), dark, "robesh")}
      {det(smooth([[-0.5, 0.0], [-0.3, 0.05], [-0.17, 1.45], [-0.24, 1.45]], 1), dark, "fold")}
      {line([[-0.02, 0.02], [0.03, 0.7], [0.0, 1.3]], 0.016, "fl1")}
      {line([[0.25, 0.08], [0.2, 0.6]], 0.014, "fl2")}
      {line([[-0.27, 0.08], [-0.24, 0.5]], 0.014, "fl3")}
      {det(SASH, mixHex(color, "#C8A064", 0.6), "sash", ink * 0.6)}
      {line([[-0.7, 0.2], [-0.5, 0.1], [-0.26, 0.19], [-0.02, 0.1], [0.24, 0.19], [0.5, 0.1], [0.72, 0.21]], 0.035, "hem", lite)}
      {body(MANTLE, dark, "mantle")}
      {sleeve(1, armR, "sr")}
      <group {...headT}>
      {/* the hood's shadowed opening, then the face */}
      {off < 0.5 ? det(HOOD_IN, "#0C0814", "hoodin") : null}
      {det(FACE, L.skin, "face", ink * 0.7)}
      {det(smooth([[0.08, 2.72], [0.16, 2.58], [0.155, 2.42], [0.088, 2.21], [0.03, 2.16], [0.09, 2.34], [0.11, 2.56]], 1), mixHex(L.skin, "#7A1038", 0.2), "facesh")}
      {off >= 0.5 ? det(fringe[who], L.hair, "fringe", ink * 0.6) : null}
      {[-1, 1].map((s) => det(ellipse(s * 0.075, 2.5, 0.034, 0.026, 12), "#FFFFFF", `ew${s}`, ink * 0.5))}
      {[-1, 1].map((s) => det(ellipse(s * 0.075, 2.5, 0.017, 0.022, 10), glow > 0.3 ? gc : L.eye, `ei${s}`))}
      {[-1, 1].map((s) => line([[s * 0.03, 2.55], [s * 0.08, 2.57], [s * 0.13, 2.545]], 0.022, `brow${s}`, who === "clea" ? "#B9B2A0" : INK))}
      {who === "hela" ? [-1, 1].map((s) => det([[s * 0.03, 2.5], [s * 0.08, 2.54], [s * 0.15, 2.5], [s * 0.1, 2.44]], "#14101A", `mk${s}`)) : null}
      {who === "hela" ? [-1, 1].map((s) => det(ellipse(s * 0.078, 2.495, 0.02, 0.018, 10), L.eye, `mke${s}`)) : null}
      {line([[0.01, 2.44], [0.02, 2.39], [0.0, 2.38]], 0.012, "nose")}
      {det(smooth([[-0.05, 2.3], [0, 2.315], [0.05, 2.3], [0, 2.275]], 1), who === "hela" ? "#3A2A44" : "#B8323E", "lips", ink * 0.3)}
      {off >= 0.5 && who === "wanda" ? det([[-0.17, 2.6], [-0.2, 2.86], [-0.1, 2.72], [0, 2.9], [0.1, 2.72], [0.2, 2.86], [0.17, 2.6], [0.06, 2.64], [0, 2.56], [-0.06, 2.64]], "#C8202A", "crown", ink * 0.8) : null}
      {/* the iron mask: lifts up and away as it comes off */}
      {off < 1 ? (
        <group position={[0.5 * off, 1.1 * off * off + 0.3 * off, 0.05]} rotation={[0, 0, -off * 1.1]} scale={1 - 0.25 * off}>
          <group position={[0, 0, n * 0.002]}>
            <InkShape pts={MASK} fill={iron} ink={ink} boil={boil} seed={`${name}-mask`} />
            <InkShape pts={smooth([[0.06, 2.75], [0.17, 2.56], [0.165, 2.32], [0.1, 2.16], [0.04, 2.13], [0.1, 2.3], [0.115, 2.56]], 1)} fill={ironDark} ink={0} z={0.002} />
            <InkShape pts={JAW} fill={ironDark} ink={ink * 0.5} z={0.004} />
            <InkShape pts={SOCKET} fill="#0C0814" ink={ink * 0.6} z={0.006} />
            <InkShape pts={mir(SOCKET)} fill="#0C0814" ink={ink * 0.6} z={0.006} />
            {glow > 0.05 ? [-1, 1].map((s) => <InkShape key={s} pts={ellipse(s * 0.1, 2.52, 0.03 * glow + 0.012, 0.022 * glow + 0.01, 10)} fill={gc} ink={0} z={0.008} />) : null}
            <InkShape pts={ellipse(0, 2.66, 0.05, 0.05, 14)} fill={ironDark} ink={ink * 0.5} z={0.006} />
            <InkShape pts={ellipse(0, 2.66, 0.024, 0.024, 10)} fill={iron} ink={ink * 0.4} z={0.008} />
            <Ribbon pts={[[0, 2.6], [0, 2.44]]} width={0.014} z={0.008} />
            {[-0.1, -0.05, 0.05, 0.1].flatMap((x) => [2.2, 2.26, 2.32].map((y) => <InkShape key={`${x}${y}`} pts={ellipse(x * (y > 2.25 ? 1.2 : 0.8), y, 0.008, 0.008, 6)} fill="#20243A" ink={0} z={0.009} />))}
            <InkShape pts={smooth([[-0.13, 2.68], [-0.09, 2.73], [-0.06, 2.71], [-0.11, 2.64]], 1)} fill="#C9CEE0" ink={0} z={0.006} />
          </group>
        </group>
      ) : null}
      </group>
    </group>
  );
};
