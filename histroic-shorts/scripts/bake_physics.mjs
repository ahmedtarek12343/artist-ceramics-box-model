// Bake rigid-body physics with Rapier so every render is identical: the scenes play the baked frames back.
// usage: node scripts/bake_physics.mjs      (re-run after the voice timing changes; it reads the cue frames)
// Writes src/data/witches.physics.json: { name: { n, frames, kinds: [...], scale: [...], t: [[x,y,z,qx,qy,qz,qw]*n per frame] } }
import RAPIER from "@dimforge/rapier3d-compat";
import fs from "node:fs";

await RAPIER.init();
const props = JSON.parse(fs.readFileSync("src/data/assets/props.json", "utf8"));
const C = JSON.parse(fs.readFileSync("src/data/witches.timeline.json", "utf8")).cues;
let seed = 11;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const r3 = (v) => Math.round(v * 1000) / 1000;
const out = {};

const world0 = () => {
  const w = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  w.timestep = 1 / 60;
  w.createCollider(RAPIER.ColliderDesc.cuboid(30, 0.5, 30).setTranslation(0, -0.5, 0).setFriction(0.9));
  return w;
};
const hull = (name, s) => RAPIER.ColliderDesc.convexHull(new Float32Array(props[name].hull.map((v) => v * s)));
const snap = (bodies) => bodies.flatMap((b) => { const p = b.translation(); const q = b.rotation(); return [r3(p.x), r3(p.y), r3(p.z), r3(q.x), r3(q.y), r3(q.z), r3(q.w)]; });
const step = (w, n = 2) => { for (let i = 0; i < n; i++) w.step(); };

// ---- the rubble on Wanda: boulders dropped into a heap, left to settle, then lifted by Doom
{
  const w = world0();
  // what they pile up on: Wanda lying on the ground (a low box)
  w.createCollider(RAPIER.ColliderDesc.cuboid(1.3, 0.1, 0.4).setTranslation(0.1, 0.1, 0.3));
  // the hollow she is buried in: unseen walls hold the heap together until Doom lifts it
  const walls = [[0.1, 1, -0.5, 1.9, 1, 0.1], [0.1, 1, 1.25, 1.9, 1, 0.1], [-1.75, 1, 0.4, 0.1, 1, 0.9], [1.95, 1, 0.4, 0.1, 1, 0.9]].map(([x, y, z, hx, hy, hz]) => w.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(0.2)));
  const N = 16; const kinds = []; const scale = []; const bodies = [];
  for (let i = 0; i < N; i++) {
    const k = i % 8; const s = 0.34 + rnd() * 0.34;
    const b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0.1 + (rnd() - 0.5) * 2.6, 1.2 + i * 0.75, 0.4 + (rnd() - 0.5) * 0.9).setRotation({ x: rnd() - 0.5, y: rnd() - 0.5, z: rnd() - 0.5, w: 1 }).setLinearDamping(0.2).setAngularDamping(0.6));
    w.createCollider(hull(`rock${k}`, s).setDensity(2).setFriction(0.8).setRestitution(0.05), b);
    kinds.push(k); scale.push(r3(s)); bodies.push(b);
  }
  for (let i = 0; i < 300; i++) w.step();   // settle before the shot starts
  const frames = C.your - C.scene + 12; const lift = C.lifts - C.scene; const t = [];
  for (let f = 0; f < frames; f++) {
    if (f === lift) walls.forEach((c) => w.removeCollider(c, true));
    if (f === lift) bodies.forEach((b, i) => { b.setGravityScale(-0.16 - (i % 4) * 0.05, true); b.setLinearDamping(1.1); b.setAngularDamping(0.5); b.applyImpulse({ x: (rnd() - 0.5) * 3 * b.mass(), y: (2.5 + rnd() * 2.5) * b.mass(), z: (rnd() - 0.65) * 2.5 * b.mass() }, true); b.applyTorqueImpulse({ x: (rnd() - 0.5) * b.mass(), y: (rnd() - 0.5) * b.mass(), z: (rnd() - 0.5) * b.mass() }, true); });
    if (f > lift + 34) bodies.forEach((b) => { b.setGravityScale(0, true); b.setLinearDamping(2.2); });   // they hang in the air
    t.push(snap(bodies)); step(w);
  }
  out.rubble = { n: N, frames, kinds, scale, t };
}

// ---- a burst of shards that fly out, hit the floor and skid (re-used for every mask and every big hit)
{
  const w = world0();
  const N = 18; const kinds = []; const scale = []; const bodies = [];
  for (let i = 0; i < N; i++) {
    const k = i % 4; const s = 0.1 + rnd() * 0.1;
    const a = rnd() * Math.PI * 2; const sp = 2 + rnd() * 3.5;
    const b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation((rnd() - 0.5) * 0.3, 2.2 + (rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.3).setLinvel(Math.cos(a) * sp, 2.5 + rnd() * 4, Math.sin(a) * sp * 0.8 + 1.2).setAngvel({ x: (rnd() - 0.5) * 20, y: (rnd() - 0.5) * 20, z: (rnd() - 0.5) * 20 }).setCcdEnabled(true));
    w.createCollider(hull(`shard${k}`, s).setDensity(3).setFriction(0.7).setRestitution(0.45), b);
    kinds.push(k); scale.push(r3(s)); bodies.push(b);
  }
  const frames = 50; const t = [];
  for (let f = 0; f < frames; f++) { t.push(snap(bodies)); step(w); }
  out.shards = { n: N, frames, kinds, scale, t };
}

// ---- a shock wave throwing loose rocks outward along the floor
{
  const w = world0();
  const N = 14; const kinds = []; const scale = []; const bodies = [];
  for (let i = 0; i < N; i++) {
    const k = i % 8; const s = 0.14 + rnd() * 0.16; const a = (i / N) * Math.PI * 2 + rnd() * 0.3; const R = 1.6 + rnd() * 0.8; const sp = 3 + rnd() * 4;
    const b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(Math.cos(a) * R, 0.3, Math.sin(a) * R).setLinvel(Math.cos(a) * sp, 3 + rnd() * 3.5, Math.sin(a) * sp).setAngvel({ x: (rnd() - 0.5) * 14, y: (rnd() - 0.5) * 14, z: (rnd() - 0.5) * 14 }));
    w.createCollider(hull(`rock${k}`, s).setDensity(2).setFriction(0.8).setRestitution(0.3), b);
    kinds.push(k); scale.push(r3(s)); bodies.push(b);
  }
  const frames = 46; const t = [];
  for (let f = 0; f < frames; f++) { t.push(snap(bodies)); step(w); }
  out.blast = { n: N, frames, kinds, scale, t };
}

fs.writeFileSync("src/data/witches.physics.json", JSON.stringify(out));
for (const [k, v] of Object.entries(out)) console.log(k, v.n, "bodies x", v.frames, "frames; last y of body 0:", v.t.at(-1)[1]);
