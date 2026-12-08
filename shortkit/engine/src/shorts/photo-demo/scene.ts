// Photo-look demo: HDRI sky + image light, Poly Haven PBR ground / road, Blender-built Sherman, decimated Poly Haven
// trees, boulders, ferns; the same instanced 3D grass and the same flat cartoon cast.
import * as THREE from "three";
import { grass, tree, treeline, WIND, rnd } from "../../engine/realistic";
import { pbr, instance } from "../../engine/assets";
import { SHOTS, camAt, TANK, ROAD_Z } from "./story";

const lens = (() => { const out: [number, number, number][] = []; for (const s of SHOTS) for (let f = s.a; f < s.b; f += 3) out.push(camAt(s.id, f).pos); return out; })();
const nearLens = (x: number, z: number, r: number) => lens.some((p) => p[1] < 1.0 && Math.hypot(p[0] - x, p[2] - z) < r);
const plane = (w: number, d: number, m: THREE.Material, x = 0, z = 0, y = 0) => {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; return o;
};
export const build = (R: THREE.Group) => {
  R.add(plane(1200, 1200, pbr("grass_ground", { repeat: [400, 400], color: "#d4f2a0" })));
  R.add(plane(60, 40, pbr("leafy_grass", { repeat: [20, 13] }), 0, 12, 0.005));
  R.add(plane(1200, 7, pbr("gravel_road", { repeat: [300, 1.75] }), 0, ROAD_Z, 0.02));
  R.add(plane(30, 12, pbr("forrest_ground_01", { repeat: [8, 3] }), TANK[0], TANK[2], 0.012));
  R.add(instance("sherman", { x: TANK[0], z: TANK[2], ry: 0.35 }));
  for (const [x, z, h] of [[-14, 30, 13], [16, 42, 15], [-34, 52, 12], [34, 20, 11], [-60, 80, 14], [60, 70, 13], [-90, 110, 12], [100, 120, 14]])
    R.add(tree({ x, z, h, seed: Math.round(x + z), spread: 1.1 }));
  for (let i = 0; i < 18; i++) R.add(tree({ x: -180 + i * 22 + rnd(i, 3) * 8, z: 170 + rnd(i, 4) * 30, h: 12 + rnd(i, 5) * 5, seed: 50 + i }));
  R.add(treeline(320, 22));
  for (const [x, z, s] of [[-5, 26, 0.9], [8, 12, 0.6], [-9, 12, 0.5]]) R.add(instance("boulder_01", { x, z, s, ry: x }));
  R.add(instance("dead_tree_trunk", { x: 6, z: 27, s: 1, ry: 1.2 }));
  for (let i = 0; i < 14; i++) R.add(instance("fern_02", { x: -8 + (i * 37 % 17), z: 10 + (i * 53 % 14), s: 0.8 + (i % 3) * 0.2, ry: i }));
  R.add(grass({ x0: -40, x1: 40, z0: -30, z1: ROAD_Z - 4, count: 70000, height: 0.5, density: (x, z) => Math.max(0.15, 1 - Math.hypot(x, z - 14) / 45),
    avoid: (x, z) => nearLens(x, z, 0.45) || (Math.abs(x - TANK[0]) < 3.4 && Math.abs(z - TANK[2]) < 2.2) }));
  // far meadow: sparser, shorter clumps out to the tree line (the bare PBR ground read as mud)
  R.add(grass({ x0: -160, x1: 160, z0: -60, z1: 240, count: 140000, height: 0.42, seed: 9,
    avoid: (x, z) => (Math.abs(x) < 40 && z > -30 && z < ROAD_Z - 4) || Math.abs(z - ROAD_Z) < 4 }));
};
export const props = () => { WIND.uWind.value = 1; };
