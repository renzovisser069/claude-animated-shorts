// Camera-only helper (no canvas imports: story.ts files load it in node for framecheck).
import type { Cam } from "./camera";
/** wrap makeCamera().camAt: light handheld drift on every shot whose scene name does not contain "drone" */
export const handheld = (camAt: (id: number, f: number) => Cam, shots: { scene: string }[], k = 0.035) => (id: number, f: number): Cam => {
  const c = camAt(id, f); if (shots[id - 1].scene.includes("drone")) return c;
  return { ...c, pos: [c.pos[0] + k * Math.sin(f * 0.21 + id), c.pos[1] + 0.7 * k * Math.sin(f * 0.17 + 2 * id), c.pos[2] + k * Math.sin(f * 0.13 + 3 * id)],
    look: [c.look[0] + 0.05 * Math.sin(f * 0.11 + 1.7 * id), c.look[1] + 0.035 * Math.sin(f * 0.15 + id), c.look[2]] };
};
