// Scenery of the demo: a meadow of real grass, one big tree, a country road with fence, crop fields, tree line.
import * as THREE from "three";
import { grass, tree, road, patch, fence, treeline, lawnTex, fieldTex, WIND, rnd } from "../../engine/realistic";
import { SHOTS, camAt, TREE, ROAD_Z } from "./story";

/** every lens position of the film (keep grass clumps out of the lens) */
const lens = (() => { const out: [number, number, number][] = []; for (const s of SHOTS) for (let f = s.a; f < s.b; f += 3) out.push(camAt(s.id, f).pos); return out; })();
const nearLens = (x: number, z: number, r: number) => lens.some((p) => p[1] < 1.0 && Math.hypot(p[0] - x, p[2] - z) < r);

export const build = (R: THREE.Group) => {
  R.add(patch(-900, 900, -900, 900, lawnTex(), 4));
  R.add(patch(-900, 900, 46, 900, fieldTex("gold", "#b9a04e", "#ad9446", "#9a8245"), 24, 0.01, true));
  R.add(road([-900, 0, ROAD_Z], [900, 0, ROAD_Z], 7));
  R.add(fence([-300, 0, ROAD_Z - 5], [300, 0, ROAD_Z - 5]), fence([-300, 0, ROAD_Z + 5], [300, 0, ROAD_Z + 5]));
  R.add(tree({ x: TREE[0], z: TREE[2], h: 13, seed: 3, spread: 1.15 }));
  for (let i = 0; i < 6; i++) R.add(tree({ x: -160 + i * 70 + rnd(i, 4) * 20, z: 95 + rnd(i, 5) * 40, h: 10 + rnd(i, 6) * 4, seed: 10 + i }));
  R.add(treeline(460, 16));
  // tall grass near the action, thinner far away; nothing on the road
  R.add(grass({ x0: -45, x1: 45, z0: -30, z1: ROAD_Z - 4, count: 70000, height: 0.5, density: (x, z) => Math.max(0.12, 1 - Math.hypot(x, z - 14) / 45),
    avoid: (x, z) => nearLens(x, z, 0.45) }));
  R.add(grass({ x0: -45, x1: 45, z0: ROAD_Z + 4, z1: ROAD_Z + 10, count: 8000, height: 0.4 }));
};
export const props = (id: number, f: number) => {
  const s = SHOTS[id - 1];
  WIND.uWind.value = s.gust !== undefined && f >= s.gust ? 1 + 2.2 * Math.min(1, (f - s.gust) / 20) : 1;
};
