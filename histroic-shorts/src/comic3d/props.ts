import * as THREE from "three";
import data from "../data/assets/props.json";

// Props modelled in Blender (scripts/blender/make_assets.py) and exported as flat triangle lists.
// They are built into geometries synchronously, so nothing has to load while a frame renders.
const raw = data as unknown as Record<string, { p: number[]; hull: number[] }>;
const cache = new Map<string, THREE.BufferGeometry>();

export type PropName = "rock0" | "rock1" | "rock2" | "rock3" | "rock4" | "rock5" | "rock6" | "rock7" | "shard0" | "shard1" | "shard2" | "shard3" | "arch" | "column" | "skull";

/** The geometry of a Blender-made prop, hard-faceted for the toon shader. */
export const prop = (name: PropName): THREE.BufferGeometry => {
  let g = cache.get(name);
  if (!g) {
    g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(raw[name].p, 3));
    g.computeVertexNormals();
    cache.set(name, g);
  }
  return g;
};
