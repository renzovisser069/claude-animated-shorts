// Camera grammar shared by every short. A shot = { a, b (frames), rig(f, u) -> framing, flags }. Rigs: move (eased
// A -> B over the whole shot), orbit, follow (offset from a moving subject), drone (bezier fly-through, the "realistic"
// look's signature: long continuous flights low over the grass, up over the road). Transitions: hard cut, whip pan
// (fast yaw + motion blur over 5 frames each side), crossfade where the light changes. Punch: crash-zoom settle on the
// cut + a flip-sign kick (decays over 7 f) for impact words.
import { clamp01, easeOut, glide } from "./cues";
export type V3 = [number, number, number];
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
export type Rig = (f: number, u: number) => Partial<Cam> & { pos: V3; look: V3 };
export type Light = "day" | "golden";
export type ShotBase = { id: number; a: number; b: number; light: Light; scene: string; rig: Rig; dof: { cInf: number; focus?: (f: number) => V3 };
  sunAz?: number; sunEl?: number; whipIn?: number; punch?: number;
  /** who must be in frame (world points, usually heads / bodies): checked by pipeline/render/framecheck.sh without rendering */
  subjects?: (f: number) => V3[]; [k: string]: unknown };

export const lerp3 = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const move = (pA: V3, lA: V3, pB: V3, lB: V3, fovA = 40, fovB = fovA, rollA = 0, rollB = rollA): Rig => (_f, u) => {
  const k = glide(u * 0.85 + 0.15 * u * u);
  return { pos: lerp3(pA, pB, k), look: lerp3(lA, lB, k), fov: fovA + (fovB - fovA) * k, roll: rollA + (rollB - rollA) * k };
};
/** orbit round c (radius r, height y, from angle a0 to a1 degrees; 0 = camera on the -z side) */
export const orbit = (c: V3, r: number, y: number, a0: number, a1: number, lookY: number, fov = 40, roll = 0): Rig => (_f, u) => {
  const a = ((a0 + (a1 - a0) * glide(u)) * Math.PI) / 180;
  return { pos: [c[0] + Math.sin(a) * r, y, c[2] - Math.cos(a) * r], look: [c[0], lookY, c[2]], fov, roll };
};
/** follow a moving subject at an offset (optionally easing to a second offset) */
export const follow = (subject: (f: number) => V3, off: V3, lookOff: V3, fov = 40, roll = 0, offB?: V3): Rig => (f, u) => {
  const p = subject(f), o = offB ? lerp3(off, offB, glide(u)) : off;
  return { pos: add(p, o), look: add(p, lookOff), fov, roll };
};
/** drone flight: cubic bezier through 4 camera points, the look point eased from lA to lB (no stops, no holds) */
export const drone = (p0: V3, p1: V3, p2: V3, p3: V3, lA: V3, lB: V3, fovA = 44, fovB = fovA, bank = 0): Rig => (_f, u) => {
  const s = u * 0.9 + 0.1 * glide(u), r = 1 - s;
  const pos = [0, 1, 2].map((i) => r * r * r * p0[i] + 3 * r * r * s * p1[i] + 3 * r * s * s * p2[i] + s * s * s * p3[i]) as V3;
  return { pos, look: lerp3(lA, lB, glide(u)), fov: fovA + (fovB - fovA) * glide(u), roll: bank * Math.sin(Math.PI * u) };
};

const WHIP = 5;
export const makeCamera = <S extends ShotBase>(SHOTS: S[]) => {
  const kicks: [number, number][] = SHOTS.filter((s) => s.punch).map((s) => [s.a, 0.9]);
  const kickAt = (f: number) => { let a = 0; for (const [f0, g] of kicks) { const n = f - f0; if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; } return a; };
  const whipAt = (s: S, f: number) => {
    const next = SHOTS[s.id];
    if (next?.whipIn && f >= s.b - WHIP && f < s.b) return ((f - (s.b - WHIP) + 1) / WHIP) ** 2;
    if (s.whipIn && f >= s.a && f < s.a + WHIP) return -(((s.a + WHIP - f) / WHIP) ** 2);
    return 0;
  };
  const camAt = (id: number, f: number): Cam => {
    const s = SHOTS[id - 1], u = clamp01((f - s.a) / Math.max(1, s.b - s.a));
    let c: Cam = { fov: 40, roll: 0, ...s.rig(f, u) };
    if (s.punch && f >= s.a && f < s.a + 8) c = { ...c, fov: c.fov * (1.18 - 0.18 * easeOut((f - s.a) / 8)) };
    const w = whipAt(s, f);
    if (w) {
      const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], yaw = 0.9 * w, cs = Math.cos(yaw), sn = Math.sin(yaw);
      c = { ...c, look: [c.pos[0] + d[0] * cs - d[2] * sn, c.look[1], c.pos[2] + d[0] * sn + d[2] * cs], roll: c.roll + 0.12 * w };
    }
    const a = kickAt(f);
    if (!a) return c;
    const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
    const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1, m = (4 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
    return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.006 };
  };
  const dofAt = (id: number, f: number) => { const s = SHOTS[id - 1], w = Math.abs(whipAt(s, f)); return { cInf: s.dof.cInf + 22 * w, focus: s.dof.focus }; };
  const XFADE: Record<number, number> = {};
  SHOTS.forEach((s, i) => { if (i && s.light !== SHOTS[i - 1].light && s.scene !== SHOTS[i - 1].scene) XFADE[s.id] = 8; });
  const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
  const layersAt = (f: number): { id: number; alpha: number }[] => {
    for (const s of SHOTS) { const x = XFADE[s.id]; if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }]; }
    return [{ id: shotAt(f).id, alpha: 1 }];
  };
  return { camAt, dofAt, layersAt, shotAt, kickAt };
};
/** pre-shots (no id / b) -> shots: each runs to the next one's start, the last to `total` */
export const finishShots = <P extends Omit<ShotBase, "id" | "b">>(pre: P[], total: number) =>
  pre.map((p, i) => ({ ...p, id: i + 1, b: i + 1 < pre.length ? pre[i + 1].a : total })) as (P & { id: number; b: number })[];
