// Life helpers (house standard since easter-island v2: "more movement, more expressions, more people").
// act(): guy() + idle life (head sway, glances, breathing bob, small lean) unless the caller sets them.
// cheer(): jump-and-squash for crowds; tears(): falling tears; sparks(): sparkle burst; handheld(): camera drift.
import { Stage, CamInfo, guy, fxAt, q, hh, Pose } from "./cards";
import { Outfit } from "./toon";
import { fxSpark, fxTears } from "./fxplus";
import type { Cam, V3 } from "./camera";

export type Extra = { hop?: number; squash?: number; spin?: boolean; shadow?: boolean; scale?: number; lean?: number };
export const act = (out: Stage, cam: CamInfo, t: number, i: number, o: Outfit, key: string, x: number, y: number, z: number, dx: number, dz: number, pose: Pose, ex: Extra = {}, energy = 1) => {
  const glance = Math.round(Math.sin(t * 0.9 + hh(i, 7) * 6) * 1.2);
  guy(out, cam, t, i, o, key, x, y, z, dx, dz, { look: glance, headTilt: 5 * energy * Math.sin(t * 2.3 + i), ...pose },
    { hop: 0.05 * energy * Math.abs(Math.sin(t * 3.1 + i)), lean: 0.035 * energy * Math.sin(t * 1.7 + i), ...ex });
};
export const cheer = (t: number, i: number) => ({ hop: 0.45 * Math.max(0, Math.sin(t * 8 + i)), squash: 0.5 * Math.max(0, -Math.sin(t * 8 + i)) });
export const tears = (out: Stage, t: number, x: number, y: number, z: number, i: number) => {
  const u = q(((t * 1.6 + hh(i, 60)) % 1), 15); fxAt(out, `tr${u}`, 200, 260, (p) => fxTears(p, u), [x, y + 1.72, z], 0.32, 0.42);
};
export const sparks = (out: Stage, t: number, c: V3, n: number, spread: number, size = 0.3) => {
  for (let k = 0; k < n; k++) { const kk = q(((t * 1.5 + k / n) % 1), 12); fxAt(out, `spk${kk}`, 200, 200, (p) => fxSpark(p, kk), [c[0] + (hh(k, 5) - 0.5) * spread, c[1] + hh(k, 6) * spread * 0.8, c[2]], size, size); }
};
/** wrap makeCamera().camAt: light handheld drift on every shot whose scene name does not contain "drone" */
export const handheld = (camAt: (id: number, f: number) => Cam, shots: { scene: string }[], k = 0.035) => (id: number, f: number): Cam => {
  const c = camAt(id, f); if (shots[id - 1].scene.includes("drone")) return c;
  return { ...c, pos: [c.pos[0] + k * Math.sin(f * 0.21 + id), c.pos[1] + 0.7 * k * Math.sin(f * 0.17 + 2 * id), c.pos[2] + k * Math.sin(f * 0.13 + 3 * id)],
    look: [c.look[0] + 0.05 * Math.sin(f * 0.11 + 1.7 * id), c.look[1] + 0.035 * Math.sin(f * 0.15 + id), c.look[2]] };
};
