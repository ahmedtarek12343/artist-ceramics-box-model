# Recipes: worked hero card examples

Copied from `assets/code/src/characters/Hero.tsx`. Each one is a complete `DEFS` entry.

## Face constants

```ts
const PURPLE_FACE: HeroFace = { skin: "#9C6CD2", iris: "#F2B8FF", brow: "#24103A", hair: "super", hairColor: "#24103A", hairLite: "#5A3A8A", hairDark: "#140820", jaw: 0.4, curl: false };
const WONDER_FACE: HeroFace = { skin: "#E8B48A", iris: "#3A2A1A", brow: "#17121A", hair: "super", hairColor: "#17121A", hairLite: "#4A4258", hairDark: "#0A080E", jaw: 0.8, curl: false, shades: "#101018" };
const NAMOR_FACE: HeroFace = { skin: "#E2B488", iris: "#2A8A6A", brow: "#0E0C14", hair: "super", hairColor: "#0E0C14", hairLite: "#3A3A5A", hairDark: "#060508", jaw: 0.9, curl: false, pointEars: true };
const SUPER_FACE: HeroFace = { skin: "#F0BE96", iris: "#3A7AD8", brow: "#16121E", hair: "super", hairColor: "#17142A", hairLite: "#3D4FA6", hairDark: "#0C0A16", jaw: 1, cleft: true };
const SENTRY_FACE: HeroFace = { skin: "#F0C09A", iris: "#4A9AE8", brow: "#B08A2E", hair: "mane", hairColor: "#F7DF7E", hairLite: "#FFF6CC", hairDark: "#CFA23C", jaw: 0.5 };
```

`HEAD_FIT = { headScale: 0.82, headLift: 0.1, ownHead: true }` gives the heroic head size and a visible neck.

`heroFace(face, x, burn, core)` fills in mood, expression, blinks, gaze and hair sway from `x`, and turns the eyes to `burn`/`core` colours when `glow` > 0.8.

## Civilian suit: Purple Man (shirt V, tie, lapels, buttons)

```ts
  // The Purple Man: purple skin, a dark purple suit, lavender shirt and a near-black tie. His eyes glow when he commands.
  purpleman: {
    h: 0.98,
    arms: [10, 10],
    stance: { legR: [7, 0], legL: [-7, 0] },
    look: { kind: "civ", torso: "#4A2272", arm: "#4A2272", fore: "#4A2272", hand: "#9C6CD2", leg: "#3C1A5E", shin: "#3C1A5E", foot: "#14081E", skin: "#9C6CD2", hair: "#9C6CD2", hairStyle: "bald", build: 0.92, ...HEAD_FIT },
    gc: "#E070FF",
    over: (c) => {
      const d = "#2E1048";
      return [
        torsoShade(c, "#4A2272"),
        c.detail([fp(c, -0.42, 1.0), fp(c, 0.42, 1.0), fp(c, 0.0, 0.5)], "#C9A8F0", "shirt", 0.01, 1),
        c.detail([fp(c, -0.07, 0.97), fp(c, 0.07, 0.97), fp(c, 0.1, 0.72), fp(c, 0, 0.6), fp(c, -0.1, 0.72)], "#1E0A30", "tie", 0.008, 1),
        c.detail([fp(c, -0.07, 0.97), fp(c, 0.07, 0.97), fp(c, 0.05, 0.92), fp(c, -0.05, 0.92)], "#1E0A30", "knot", 0.008),
        ln(c, [fp(c, -0.5, 1.0), fp(c, -0.3, 0.8), fp(c, -0.02, 0.42)], 0.012, "lapL", d),
        ln(c, [fp(c, 0.5, 1.0), fp(c, 0.3, 0.8), fp(c, 0.02, 0.42)], 0.012, "lapR", d),
        c.detail([fp(c, -0.5, 1.0), fp(c, -0.36, 0.86), fp(c, -0.44, 0.8), fp(c, -0.3, 0.7)], "#5E2E8E", "lapLl", 0, 1),
        ...[0.34, 0.2].map((t) => c.detail(ellipse(fp(c, 0.03, t)[0], fp(c, 0.03, t)[1], 0.018, 0.018, 8), "#C9A8F0", `btn${t}`, 0.006)),
        ...limbLight(c, "#3C1A5E", "#3C1A5E", "#4A2272", "#4A2272"),
        ...boots(c, "#14081E"),
      ];
    },
    top: (c, x) => [...drawHeroFront(c, heroFace(PURPLE_FACE, x, "#E070FF", "#FFE6FF")), ...eyeBurn(c, burnK(x.glow), "#C040FF", "#FFE6FF", x.f, false)],
  },
```

## Jacket over a shirt, glasses, belt emblem: Wonder Man

```ts
  // Wonder Man: red jacket open over a black shirt, black trousers, dark glasses, a gold W on the belt.
  wonderman: {
    h: 1.05,
    arms: [12, 12],
    stance: { legR: [9, 1], legL: [-9, -1] },
    look: { kind: "civ", torso: "#C8242E", arm: "#C8242E", fore: "#C8242E", hand: "#E8B48A", leg: "#1E1A26", shin: "#1E1A26", foot: "#0E0C12", skin: "#E8B48A", hair: "#E8B48A", hairStyle: "bald", build: 1.1, ...HEAD_FIT },
    gc: "#FF5A7A",
    over: (c) => {
      const sp = c.S.sp;
      const b = sp(0, 0.11);
      const d = "#8A1420";
      return [
        torsoShade(c, "#C8242E"),
        c.detail([fp(c, -0.36, 1.0), fp(c, 0.36, 1.0), fp(c, 0.3, 0.16), fp(c, -0.3, 0.16)], "#1C1822", "shirt", 0.01, 1),
        ...physique(c, "#2A2632").slice(2, 4),
        ln(c, [fp(c, -0.42, 1.0), fp(c, -0.3, 0.55), fp(c, -0.3, 0.16)], 0.014, "jkL", d),
        ln(c, [fp(c, 0.42, 1.0), fp(c, 0.3, 0.55), fp(c, 0.3, 0.16)], 0.014, "jkR", d),
        c.detail([fp(c, -0.42, 1.0), fp(c, -0.62, 0.86), fp(c, -0.36, 0.78)], "#E04450", "colL", 0.01, 1),
        c.detail([fp(c, 0.42, 1.0), fp(c, 0.62, 0.86), fp(c, 0.36, 0.78)], "#A81C28", "colR", 0.01, 1),
        ...limbLight(c, "#1E1A26", "#1E1A26", "#C8242E", "#C8242E"),
        ...boots(c, "#0E0C12"),
        ...belt(c, "#0E0C12"),
        c.detail(ellipse(b[0], b[1], 0.07, 0.055, 14), "#F2C230", "buckle", 0.012),
        ln(c, [[b[0] - 0.045, b[1] + 0.03], [b[0] - 0.025, b[1] - 0.03], [b[0], b[1] + 0.01], [b[0] + 0.025, b[1] - 0.03], [b[0] + 0.045, b[1] + 0.03]], 0.012, "W", "#8A5A0A"),
      ];
    },
    top: (c, x) => drawHeroFront(c, heroFace(WONDER_FACE, x, "#FF5A7A", "#FFFFFF")),
  },
```

## Bare-chested with trunks and ankle wings: Namor

```ts
  // Namor: bare chested, green scaled trunks, small wings at the ankles, slicked black hair and pointed ears.
  namor: {
    h: 1.05,
    arms: [12, 12],
    stance: { legR: [9, 1], legL: [-9, -1] },
    look: { kind: "civ", torso: "#E2B488", arm: "#E2B488", fore: "#E2B488", hand: "#E2B488", leg: "#E2B488", shin: "#E2B488", foot: "#D8A87C", skin: "#E2B488", hair: "#E2B488", hairStyle: "bald", build: 1.12, ...HEAD_FIT },
    gc: "#5AE0B0",
    over: (c) => {
      const sp = c.S.sp;
      const out: React.ReactNode[] = [
        ...physique(c, "#E2B488"),
        ...limbLight(c, "#E2B488", "#E2B488", "#E2B488", "#E2B488"),
        c.detail([sp(-0.2, 0.18), sp(0.2, 0.18), sp(0.215, 0.03), sp(0.17, -0.07), sp(0.05, -0.165), sp(-0.05, -0.165), sp(-0.17, -0.07), sp(-0.215, 0.03)], "#2E8A3E", "trunks", 0.012, 1),
        c.detail([sp(0.08, 0.16), sp(0.2, 0.16), sp(0.213, 0.03), sp(0.17, -0.068), sp(0.06, -0.155), sp(0.1, -0.03)], "#1E6A2C", "trunksh", 0, 1),
      ];
      for (const [i, [x, y]] of ([[-0.12, 0.1], [0, 0.1], [0.12, 0.1], [-0.06, 0.02], [0.06, 0.02], [0, -0.07]] as Pt[]).entries()) {
        const q = sp(x, y);
        out.push(ln(c, [[q[0] - 0.04, q[1] + 0.01], [q[0], q[1] - 0.025], [q[0] + 0.04, q[1] + 0.01]], 0.007, `sc${i}`, "#14501E"));
      }
      for (const k of ["legL", "legR"] as const) {
        const a = c.S[k].ankle;
        const sd = a[0] < 0 ? -1 : 1;
        const W = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [a[0] + sd * x, a[1] + y] as Pt);
        out.push(c.detail(W([[0.03, 0.03], [0.1, 0.12], [0.2, 0.2], [0.17, 0.1], [0.22, 0.09], [0.15, 0.03], [0.19, -0.0], [0.06, -0.02]]), "#F4F2EC", `wing${k}`, 0.01, 1));
        out.push(ln(c, W([[0.06, 0.02], [0.15, 0.1]]), 0.005, `wingl${k}`, "#9A98A0"));
      }
      return out;
    },
    top: (c, x) => drawHeroFront(c, heroFace(NAMOR_FACE, x, "#5AE0B0", "#FFFFFF")),
  },
```

## Full hero with cape, emblem and profile view: Superman

```ts
  // Superman: blue suit, red cape, trunks and boots, the yellow shield with the red S. Heat vision at glow 1.
  superman: {
    h: 1.08,
    arms: [12, 12],
    stance: { legR: [9, 1], legL: [-9, -1] },
    look: { kind: "civ", torso: "#2458C8", arm: "#2458C8", fore: "#2458C8", hand: "#F0BE96", leg: "#2458C8", shin: "#D0202A", foot: "#D0202A", skin: "#F0BE96", hair: "#F0BE96", hairStyle: "bald", build: 1.17, ...HEAD_FIT },
    gc: "#FF3A2A",
    under: (c, x) => capeFlow(c, x, "#D0202A", 1.08, "#8E1226"),
    over: (c) => {
      const sp = c.S.sp;
      const b = sp(0, 0.15);
      return [
        ...physique(c, "#2458C8"),
        ...limbLight(c, "#2458C8", "#D0202A", "#2458C8", "#2458C8"),
        ...boots(c, "#D0202A"),
        ...bootTop(c, "legL", "#2458C8"),
        ...bootTop(c, "legR", "#2458C8"),
        c.detail([sp(-0.19, 0.14), sp(0.19, 0.14), sp(0.215, 0.03), sp(0.17, -0.07), sp(0.05, -0.165), sp(-0.05, -0.165), sp(-0.17, -0.07), sp(-0.215, 0.03)], "#D0202A", "trunks", 0.012, 1),
        c.detail([sp(0.08, 0.12), sp(0.19, 0.12), sp(0.213, 0.03), sp(0.17, -0.068), sp(0.06, -0.155), sp(0.1, -0.03)], "#A01624", "trunksh", 0, 1),
        c.detail([sp(-0.195, 0.2), sp(0.195, 0.2), sp(0.19, 0.1), sp(-0.19, 0.1)], "#F5C518", "belt", 0.012, 1),
        c.detail([sp(0.09, 0.195), sp(0.193, 0.195), sp(0.188, 0.105), sp(0.09, 0.105)], "#D39A12", "beltsh", 0, 1),
        c.detail(ellipse(b[0], b[1], 0.062, 0.05, 14), "#F5C518", "buckle", 0.012),
        c.detail(ellipse(b[0], b[1], 0.036, 0.027, 12), "#D39A12", "buckle2", 0.006),
        ...capeYoke(c, "#D0202A", "#A01624"),
        ...shield(c, ([x, y]) => sp(x * 0.215, 0.725 + y * 0.2), "#D0202A", "#F5C518", "shield"),
      ];
    },
    top: (c, x) => [...drawHeroFront(c, heroFace(SUPER_FACE, x, "#FF3A2A", "#FFE0D0")), ...eyeBurn(c, burnK(x.glow), "#FF2A1A", "#FFF0E6", x.f, false)],
    side: {
      under: (c, x) => capeSideFlow(c, x, "#D0202A", "#8E1226"),
      far: (c) => [...bootOf(c, "legL", dim("#D0202A")), ...bootTop(c, "legL", dim("#2458C8"))],
      over: (c) => {
        const b = tp(c, 0.9, 0.15);
        const [e0, e1] = c.edge(0);
        return [
          ...sideShade(c, "#2458C8"),
          ln(c, [tp(c, 0.55, 0.68), tp(c, 0.8, 0.615), tp(c, 1.0, 0.65)], 0.01, "s-pec", shadeOf("#2458C8", 0.52)),
          ln(c, [tp(c, 0.72, 0.56), tp(c, 0.7, 0.24)], 0.008, "s-abs", shadeOf("#2458C8", 0.52)),
          c.detail([tp(c, 0, 0.15), tp(c, 1, 0.15), c.S.sp(e1 + 0.02, 0.0), c.S.sp(0.03, -0.16), c.S.sp(e0 - 0.015, 0.0)], "#D0202A", "s-trunks", 0.012, 1),
          c.detail(band(c, 0.1, 0.2), "#F5C518", "s-belt", 0.012),
          c.detail(ellipse(b[0], b[1], 0.04, 0.05, 10), "#F5C518", "s-buckle", 0.012),
          ...shield(c, ([x, y]) => tp(c, 0.79 + x * 0.25, 0.725 + y * 0.2), "#D0202A", "#F5C518", "s-shield"),
          ...bootOf(c, "legR", "#D0202A"),
          ...bootTop(c, "legR", "#2458C8"),
        ];
      },
      top: (c, x) => [...drawHeroSide(c, { ...heroFace(SUPER_FACE, x, "#FF3A2A", "#FFE0D0"), between: () => trapSide(c, "#2458C8", "#D0202A") }), ...eyeBurn(c, burnK(x.glow), "#FF2A1A", "#FFF0E6", x.f, true)],
    },
  },
```

## Long hair and cape: the Sentry

```ts
  // The Sentry: gold suit, blue cape, gloves, boots and belt with the S buckle, long blond hair. His eyes burn at glow 1.
  sentry: {
    h: 1.07,
    arms: [12, 12],
    stance: { legR: [9, 1], legL: [-9, -1] },
    look: { kind: "civ", torso: "#F2C230", arm: "#F2C230", fore: "#2448B0", hand: "#2448B0", leg: "#F2C230", shin: "#2448B0", foot: "#2448B0", skin: "#F0C09A", hair: "#F0C09A", hairStyle: "bald", build: 1.15, ...HEAD_FIT },
    gc: "#FFE27A",
    under: (c, x) => [...capeFlow(c, x, "#2448B0", 1.08, "#16286A"), ...maneBack(c, SENTRY_FACE.hairColor, SENTRY_FACE.hairDark!, x.L.sway)],
    over: (c) => {
      const sp = c.S.sp;
      const b = sp(0, 0.14);
      const S = c.S;
      return [
        ...physique(c, "#F2C230"),
        ...limbLight(c, "#F2C230", "#2448B0", "#F2C230", "#2448B0"),
        ...boots(c, "#2448B0"),
        flare(c, S.legL.knee, S.legL.ankle, 0.0, 0.16, 0.128, 0.105, "#3A64D8", "bcL"),
        flare(c, S.legR.knee, S.legR.ankle, 0.0, 0.16, 0.128, 0.105, "#3A64D8", "bcR"),
        flare(c, S.armL.el, S.armL.ha, 0.02, 0.26, 0.105, 0.082, "#3A64D8", "gcL"),
        flare(c, S.armR.el, S.armR.ha, 0.02, 0.26, 0.105, 0.082, "#3A64D8", "gcR"),
        c.detail([sp(-0.195, 0.21), sp(0.195, 0.21), sp(0.19, 0.08), sp(-0.19, 0.08)], "#2448B0", "belt", 0.012, 1),
        c.detail([sp(0.1, 0.205), sp(0.193, 0.205), sp(0.188, 0.085), sp(0.1, 0.085)], "#1A3484", "beltsh", 0, 1),
        c.detail(ellipse(b[0], b[1], 0.092, 0.092, 18), "#F5E08A", "buckle", 0.014),
        c.detail(ellipse(b[0], b[1], 0.07, 0.07, 16), "#F2C230", "buckle2", 0.006),
        c.detail(brush(S_PATH, sWide, 2).map(([x, y]) => [b[0] + x * 0.062, b[1] + (y - 0.1) * 0.062] as Pt), "#2448B0", "buckleS"),
        ...capeYoke(c, "#2448B0", "#1A3484"),
      ];
    },
    top: (c, x) => [...drawHeroFront(c, heroFace(SENTRY_FACE, x, "#FFE27A", "#FFF6C0")), ...eyeBurn(c, burnK(x.glow), "#FFC81E", "#FFFFFF", x.f, false)],
    side: {
      under: (c, x) => capeSideFlow(c, x, "#2448B0", "#16286A"),
      far: (c) => [...bootOf(c, "legL", dim("#2448B0")), flare(c, c.S.legL.knee, c.S.legL.ankle, 0.0, 0.16, 0.115, 0.1, dim("#3A64D8"), "bcL"), flare(c, c.S.armL.el, c.S.armL.ha, 0.02, 0.26, 0.1, 0.08, dim("#3A64D8"), "gcL")],
      over: (c) => {
        const b = tp(c, 0.88, 0.14);
        return [
          ...sideShade(c, "#F2C230"),
          ln(c, [tp(c, 0.55, 0.68), tp(c, 0.8, 0.615), tp(c, 1.0, 0.65)], 0.01, "s-pec", shadeOf("#F2C230", 0.52)),
          ln(c, [tp(c, 0.72, 0.56), tp(c, 0.7, 0.24)], 0.008, "s-abs", shadeOf("#F2C230", 0.52)),
          c.detail(band(c, 0.08, 0.2), "#2448B0", "s-belt", 0.012),
          c.detail(ellipse(b[0], b[1], 0.06, 0.075, 12), "#F5E08A", "s-buckle", 0.014),
          ...bootOf(c, "legR", "#2448B0"),
          flare(c, c.S.legR.knee, c.S.legR.ankle, 0.0, 0.16, 0.115, 0.1, "#3A64D8", "bcR"),
        ];
      },
      top: (c, x) => [...drawHeroSide(c, { ...heroFace(SENTRY_FACE, x, "#FFE27A", "#FFF6C0"), between: () => trapSide(c, "#F2C230", "#2448B0") }), ...eyeBurn(c, burnK(x.glow), "#FFC81E", "#FFFFFF", x.f, true)],
      last: (c) => [flare(c, c.S.armR.el, c.S.armR.ha, 0.02, 0.26, 0.1, 0.08, "#3A64D8", "gcR")],
    },
  },
```

## Costume helpers available in Hero.tsx

`cowl`, `man`, `mask`, `fringe`, `isSide`, `bootOf`, `boots`, `cuffOf`, `cuffs`, `tp`, `sideShade`, `capeSide`, `eyeFlare`, `shieldSide`, `muscles`, `beard`, `torsoShade`, `belt`, `four`, `hammer`, `axe`, `fp`, `physique`, `streak`, `limbLight`, `bootTop`, `flare`, `capeYoke`, `shield`, `trapSide`, `capeFlow`, `capeSideFlow`

Most take `(c, color, ...)` and return an array of shapes to spread into `over` or `under`. Read the one-line comment above each in `Hero.tsx`.
