// Does every shape of a take have real numbers, BETWEEN the frames too? (A fight is drawn six times a frame, so F is not whole: a blink looked up with [F] took the eyes away.)
//   node scripts/take_check.mjs <IronTakes|BridgeTakes|SpiderTakes> <take> <from> <to> [step 0.25]          exits 1 and names the shapes if one does not
import { build } from "esbuild";
import { createRequire } from "module";
import path from "path";
import { pathToFileURL } from "url";
const [file, take, a, b, st = "0.25"] = process.argv.slice(2);
const out = path.resolve("out/_take_check.cjs");
await build({ entryPoints: [`src/scenes/${file}.tsx`], bundle: true, format: "cjs", platform: "node", outfile: out, external: ["react", "react/jsx-runtime", "three", "remotion", "@remotion/*", "@react-three/*"], jsx: "automatic", logLevel: "error" });
const req = createRequire(pathToFileURL(out));
const React = req("react");
const id = (f) => f;
const hooks = { useMemo: (f) => f(), useCallback: id, useEffect() {}, useLayoutEffect() {}, useInsertionEffect() {}, useRef: (v) => ({ current: v }), useState: (v) => [typeof v === "function" ? v() : v, () => {}], useReducer: (r, v) => [v, () => {}], useContext: (c) => c._currentValue, useId: () => "x", useDebugValue() {} };
const R19 = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
const arm = () => { if (R19) R19.H = hooks; else React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher.current = hooks; };
arm();
const takes = Object.values(req(out)).find((v) => v && typeof v === "object" && typeof v[take] === "function");
console.error = () => {};
const walk = (e, at, hit) => {
  if (!e || typeof e !== "object") return;
  if (Array.isArray(e)) return e.forEach((x) => walk(x, at, hit));
  const { type, props } = e;
  if (!props) return;
  if (props.pts?.some((p) => !Number.isFinite(p[0] + p[1]))) hit.push(`${at}/${props.seed ?? props.k ?? e.key}`);
  if (typeof type === "function") { if (type.name === "InkShape") return; arm(); let r; try { r = type(props); } catch { return; } return walk(r, at, hit); }
  walk(props.children, at, hit);
};
let n = 0, bad = 0;
for (let F = +a; F < +b - 1e-6; F += +st) for (const P of takes[take](F)) { const hit = []; walk(P.el, P.id, hit); n++; if (hit.length && ++bad < 12) console.log(F.toFixed(2), hit.slice(0, 6).join("  ")); }
console.log(`${file} ${take} ${a}-${b}: ${n} drawings, ${bad} with a broken shape`);
process.exit(bad ? 1 : 0);
