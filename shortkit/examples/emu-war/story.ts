// Timeline of "The War Australia Lost to Birds": shots timed to the voice words (~/emu-short/voice/words.json, frame =
// word start x 30), the places in the one outback world, and the camera grammar of the bridge short: cuts on big jumps,
// smootherstep glides 18-40 f, every hold creeps (push-in), flip kicks on impacts, no hand-held float.
export const FPS = 30;
export const TOTAL = 2054;
export const D0 = 0; // ground height (m); build.ts still imports it
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- places ----------------
export const GUN1: V3 = [0, 0, 0];               // the field gun (points +z over the wheat)
export const HOUSE: V3 = [-30, 0, 150];          // farmhouse, verandah faces -z
export const ROAD_Z = -25;                       // dirt road along x
export const TRUCK_PARK = 6;                     // parked truck x (centre)
export const DAM: V3 = [153, 0, 46];             // dam (pond) centre
export const GUN_DAM: V3 = [149.6, 0, 19];
export const MOUND: V3 = [90, 0, 40];            // termite mound of the lookout
export const CREST: V3 = [-150, 0, -80];         // the crest plinth
export const PILE: V3 = [4, 0, -5];              // the spent-ammo pile
export const TEN: V3 = [30, 0, -10];             // ten bullets per emu
export const FIELD = { x0: -48, x1: 48, z0: 12, z1: 132 };

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 115, light: "day" },       // hook: soldiers + gun vs. a flock
  { id: 2, a: 115, b: 188, light: "day" },     // the flock stares; "The birds won."
  { id: 3, a: 188, b: 250, light: "day", sunAz: 120 }, // farm aerial
  { id: 4, a: 250, b: 322, light: "day" },     // veterans in the wheat
  { id: 5, a: 322, b: 378, light: "day" },     // twenty thousand emus
  { id: 6, a: 378, b: 412, light: "day" },     // eating it
  { id: 7, a: 412, b: 565, light: "day" },     // the army arrives
  { id: 8, a: 565, b: 632, light: "day" },     // day one: out of range
  { id: 9, a: 632, b: 688, light: "day" },     // the guns fire
  { id: 10, a: 688, b: 783, light: "day" },    // the flock splits (aerial)
  { id: 11, a: 783, b: 888, light: "day" },    // ambush at the dam
  { id: 12, a: 888, b: 936, light: "day" },    // the jam
  { id: 13, a: 936, b: 1006, light: "day" },   // gun bolted onto a truck
  { id: 14, a: 1006, b: 1122, light: "day" },  // the chase
  { id: 15, a: 1122, b: 1232, light: "golden" }, // the army goes home
  { id: 16, a: 1232, b: 1292, light: "day" },  // not a single soldier hurt
  { id: 17, a: 1292, b: 1362, light: "day" },  // neither were the emus
  { id: 18, a: 1362, b: 1456, light: "day" },  // built for a bunched-up enemy
  { id: 19, a: 1456, b: 1590, light: "day" },  // fly + frying pan
  { id: 20, a: 1590, b: 1694, light: "day" },  // the lookout
  { id: 21, a: 1694, b: 1790, light: "day" },  // the army came back
  { id: 22, a: 1790, b: 1870, light: "day" },  // ten thousand bullets
  { id: 23, a: 1870, b: 1929, light: "day" },  // ten per emu
  { id: 24, a: 1929, b: TOTAL, light: "day" }, // the crest
];
/** crossfades (frames) at place / time changes; a white 4-frame flash after the hook */
export const XFADE: Record<number, number> = { 11: 8, 15: 10, 16: 8, 19: 8, 20: 8, 21: 8, 24: 10 };
export const FLASH_AT = 188;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- story motion ----------------
/** army truck arriving (shot 7): x of the truck centre */
export const truckArriveX = (f: number) => TRUCK_PARK - 46 * (1 - easeOut((f - 412) / 36));
/** chase (shot 14): truck speed 9 m/s from x = -30 at f 1006 */
export const chaseX = (f: number) => -30 + 9 * ((f - 1006) / FPS);
/** going home (shot 15): the truck drives away down the road toward -x (into the low sun) */
export const homeX = (f: number) => -30 - 4.5 * ((f - 1122) / FPS);
/** truck body bounce on the bush track: [lift m, pitch rad, roll rad] */
export const bump = (f: number, k = 1): V3 => {
  const t = f / FPS;
  const y = 0.06 * Math.abs(Math.sin(t * 7.3)) + 0.05 * Math.abs(Math.sin(t * 11.9 + 1.3)) + 0.12 * Math.max(0, Math.sin(t * 2.9 + 0.7)) ** 8;
  return [y * k, 0.035 * k * Math.sin(t * 6.1), 0.03 * k * Math.sin(t * 8.7 + 0.4)];
};
/** gun fire frames: one shot every 3 frames inside the windows */
export const FIRE: [number, number][] = [[664, 687], [888, 898], [1700, 1789], [1040, 1060]];
export const firing = (f: number) => FIRE.some(([a, b]) => f >= a && f <= b && (f - a) % 3 === 0);
export const JAM = 898;
export const HITS = [952, 966]; // the major's hammer blows ("bolted")
export const SWAT = 1532;      // the frying pan swing

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mixC = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mixC(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

const [hx, , hz] = HOUSE, [dx, , dz] = GUN_DAM, [mx, , mz] = MOUND, [cx, , cz] = CREST, [px, , pz] = PILE, [tx, , tz] = TEN;
const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: (f) => dolly([2.6, 1.3, 5.5], [-0.2, 0.75, -0.5], pushK(f, 0, 0.0025), { fov: 42 }) },
    { f: 66, dur: 34, s: (f) => dolly([1.5, 0.95, 3.2], [-0.2, 0.6, -0.4], pushK(f, 66, 0.003), { fov: 40, roll: 0.035 }) }, // "machine guns"
  ],
  2: [
    { f: 115, s: (f) => dolly([0.3, 1.55, 22.5], [0, 1.45, 32], pushK(f, 115, 0.003), { fov: 38 }) },
    { f: 155, cut: true, s: (f) => dolly([0.35, 1.62, 25.1], [0.1, 1.68, 28.2], pushK(f, 155, 0.002, 0.006, 30), { fov: 34, roll: -0.04 }) },
  ],
  3: [{ f: 188, s: (f) => zoom([8, 17, 100], [-27, 2, 148], 42, pushK(f, 188, 0.0022)) }],
  4: [
    { f: 250, s: (f) => dolly([-1.4, 1.65, 63.6], [-2.6, 1.45, 70.4], pushK(f, 250, 0.0025), { fov: 40 }) },
    { f: 290, dur: 26, s: (f) => dolly([-2.0, 1.7, 65.6], [-2.7, 1.55, 70.4], pushK(f, 290, 0.002), { fov: 38, roll: 0.035 }) },
  ],
  5: [{ f: 322, s: (f) => dolly([1.5, 1.05, 96], [0, 2.2, 160], pushK(f, 322, 0.0015, 0.005, 30), { fov: 46 }) }],
  6: [{ f: 378, s: (f) => dolly([3.0, 1.15, 100.6], [0.2, 0.75, 106.2], pushK(f, 378, 0.003), { fov: 40, roll: 0.03 }) }],
  7: [
    { f: 412, s: (f) => zoom([22, 2.4, -38], [2, 1.6, -26], 44, pushK(f, 412, 0.0018)) },
    { f: 443, cut: true, s: (f) => dolly([4.4, 1.72, -32.9], [4.1, 1.62, -29.5], pushK(f, 443, 0.002, 0.006, 22), { fov: 36 }) },
    { f: 466, dur: 26, s: (f) => dolly([2.45, 1.8, -37.6], [2.45, 1.3, -29.3], pushK(f, 466, 0.002), { fov: 40, roll: -0.035 }) },
    { f: 497, cut: true, s: (f) => dolly([-2.3, 1.05, -32.3], [-2.4, 0.42, -29.6], pushK(f, 497, 0.003), { fov: 38 }) },
    { f: 526, cut: true, s: (f) => dolly([-3.2, 1.5, -35.4], [-6.2, 1.5, -29.2], pushK(f, 526, 0.0025, 0.006, 30), { fov: 42, roll: 0.04 }) },
  ],
  8: [{ f: 565, s: (f) => zoom([1.6, 1.6, -3.2], [-0.5, 1.0, 60], 30, pushK(f, 565, 0.0025)) }],
  9: [
    { f: 632, s: (f) => dolly([2.4, 0.8, 1.3], [0.05, 0.55, 1.0], pushK(f, 632, 0.0025), { fov: 38 }) },
    { f: 664, cut: true, s: (f) => dolly([-1.6, 0.9, 2.6], [-0.1, 0.6, 0.0], pushK(f, 664, 0.003), { fov: 40, roll: 0.04 }) }, // "fired"
  ],
  10: [{ f: 688, s: (f) => dolly([0, 17, 68], [0, 0, 95], pushK(f, 688, 0.0012), { fov: 46 }) }],
  11: [
    { f: 779, s: (f) => dolly([dx - 0.9, 1.6, dz - 5.8], [dx + 0.6, 1.1, dz + 10], pushK(f, 779, 0.002), { fov: 42 }) },
    { f: 845, dur: 30, s: (f) => dolly([dx - 0.8, 1.5, dz - 5.0], [dx + 0.6, 1.1, dz + 10], pushK(f, 845, 0.002, 0.005, 30), { fov: 38, roll: -0.035 }) }, // "ambush"
  ],
  12: [{ f: 888, s: (f) => dolly([dx - 1.6, 0.9, dz + 2.6], [dx - 0.1, 0.6, dz], pushK(f, 888, 0.003), { fov: 40 }) }],
  13: [
    { f: 936, s: (f) => dolly([TRUCK_PARK + 4.2, 1.9, -33.5], [TRUCK_PARK + 0.5, 1.6, -25], pushK(f, 936, 0.0025), { fov: 40 }) },
    { f: 978, dur: 24, s: (f) => dolly([TRUCK_PARK + 1.0, 2.2, -32.8], [TRUCK_PARK - 0.6, 1.8, -25], pushK(f, 978, 0.002), { fov: 40, roll: 0.035 }) }, // "onto a truck"
  ],
  14: [
    { f: 1006, s: (f) => { const x = chaseX(f); return { pos: [x - 3, 2.1, -37], look: [x + 4, 1.5, -24], fov: 46 }; } },
    { f: 1067, cut: true, s: (f) => { const x = chaseX(f); return { pos: [x + 1.6, 2.7, -30.6], look: [x - 0.6, 2.0, -25.2], fov: 38, roll: -0.04 }; } }, // "bumpy"
  ],
  15: [{ f: 1117, s: (f) => zoom([-14, 1.8, -30.5], [-60, 2.2, -24], 40, pushK(f, 1117, 0.0016)) }],
  16: [{ f: 1228, s: (f) => dolly([TRUCK_PARK + 0.4, 1.7, -36], [TRUCK_PARK + 0.4, 1.35, -29.1], pushK(f, 1228, 0.0025), { fov: 44 }) }],
  17: [
    { f: 1292, s: (f) => dolly([-4.6, 1.6, 78.6], [-5, 1.45, 85], pushK(f, 1292, 0.0025), { fov: 38 }) },
    { f: 1316, dur: 24, s: (f) => dolly([-5.2, 1.65, 80.4], [-5.2, 1.6, 85], pushK(f, 1316, 0.002), { fov: 36, roll: -0.04 }) }, // "most of the emus"
  ],
  18: [
    { f: 1362, s: (f) => zoom([0.4, 2.1, 14.5], [0, 1.1, 38], 28, pushK(f, 1362, 0.002)) },
    { f: 1430, dur: 22, s: (f) => zoom([0.4, 2.1, 14.5], [0, 1.1, 38], 21, pushK(f, 1430, 0.002, 0.006, 24), { roll: 0.035 }) }, // "bunched up"
  ],
  19: [
    { f: 1452, s: (f) => dolly([hx + 0.6, 1.95, hz - 9.8], [hx, 1.85, hz - 5.4], pushK(f, 1452, 0.0025), { fov: 40 }) },
    { f: 1520, dur: 20, s: (f) => dolly([hx + 0.3, 1.95, hz - 8.9], [hx, 1.9, hz - 5.4], pushK(f, 1520, 0.002), { fov: 38, roll: 0.04 }) },
  ],
  20: [
    { f: 1586, s: (f) => dolly([mx - 3.2, 0.9, mz - 7.0], [mx, 2.9, mz], pushK(f, 1586, 0.0025), { fov: 42 }) },
    { f: 1647, cut: true, s: (f) => dolly([mx + 9, 5.5, mz - 13], [mx - 1, 0.8, mz + 1], pushK(f, 1647, 0.0018), { fov: 44, roll: 0.03 }) }, // "rest of the flock"
  ],
  21: [
    { f: 1690, s: (f) => dolly([4.5, 1.3, -4.5], [0, 0.8, 0], pushK(f, 1690, 0.0025), { fov: 40 }) },
    { f: 1746, cut: true, s: (f) => dolly([-3.6, 1.4, -4.6], [-0.6, 0.9, -0.5], pushK(f, 1746, 0.0025), { fov: 42, roll: -0.035 }) }, // "by December"
  ],
  22: [
    { f: 1790, s: (f) => dolly([px + 5.5, 1.3, pz - 7.5], [px, 0.9, pz], pushK(f, 1790, 0.002), { fov: 42 }) },
    { f: 1797, dur: 40, s: (f) => dolly([px + 7.5, 5.2, pz - 9.5], [px, 1.2, pz], pushK(f, 1837, 0.0015), { fov: 44 }) }, // crane up on "ten thousand"
  ],
  23: [
    { f: 1870, s: (f) => dolly([tx + 0.2, 1.3, tz - 3.8], [tx + 0.15, 1.0, tz], pushK(f, 1870, 0.002), { fov: 40 }) },
    { f: 1898, dur: 18, s: (f) => dolly([tx + 0.1, 1.4, tz - 3.1], [tx + 0.05, 1.25, tz], pushK(f, 1898, 0.002, 0.006, 26), { fov: 38, roll: -0.04 }) }, // "per emu"
  ],
  24: [
    { f: 1924, s: (f) => dolly([cx, 2.1, cz - 8.6], [cx, 2.1, cz], pushK(f, 1924, 0.002), { fov: 44 }) },
    { f: 2009, dur: 24, s: (f) => dolly([cx - 1.2, 1.85, cz - 7.4], [cx - 1.8, 1.6, cz], pushK(f, 2009, 0.0025), { fov: 42, roll: 0.035 }) }, // "machine gun is not"
  ],
};

/** impact kicks: [time s, gain] */
const KICKS: [number, number][] = [
  [JAM / FPS, 1.2], [HITS[0] / FPS, 0.6], [HITS[1] / FPS, 0.6], [SWAT / FPS, 0.8], [664 / FPS, 0.5], [688 / FPS, 0.4],
  [1079 / FPS, 0.6], [1092 / FPS, 0.5],
];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  let c = run(CAMS[id], f);
  // the chase close-up rides with the bouncing truck, a little damped
  if (id === 14 && f >= 1067) { const b = bump(f, 0.6); c = { ...c, pos: add(c.pos, [0, b[0], 0]), look: add(c.look, [0, b[0] * 0.7, 0]), roll: c.roll + b[2] * 0.5 }; }
  const a = kickAt(f / FPS);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 8, focus: () => [-0.2, 1.2, -0.8] },          // hook: the gun + gunner sharp, flock soft
  { f: 66, dur: 34, cInf: 12, focus: () => [-0.2, 1.0, -0.9] },
  { f: 115, cInf: 12, focus: () => [0, 1.6, 29.5] },        // flock MS: front row eyes
  { f: 155, cInf: 15, focus: () => [0.1, 1.7, 27.6] },      // emu CU
  { f: 188, cInf: 0 },                                       // aerial
  { f: 250, cInf: 12, focus: () => [-2.6, 1.6, 70.4] },     // veterans
  { f: 322, cInf: 0 },                                       // the flood of emus
  { f: 378, cInf: 13, focus: () => [0.4, 0.6, 105.6] },     // eating CU
  { f: 412, cInf: 0 },                                       // truck arrives
  { f: 443, cInf: 13, focus: () => [4.1, 1.7, -29.5] },     // Meredith MS
  { f: 466, dur: 26, cInf: 10, focus: () => [2.4, 1.6, -29.3] },
  { f: 497, cInf: 14 },                                      // the guns CU (look)
  { f: 526, cInf: 8 },                                       // crates
  { f: 565, cInf: 0 },                                       // day one (telephoto, all readable)
  { f: 632, cInf: 13, focus: () => [0.05, 0.6, 0.7] },      // gun CU
  { f: 688, cInf: 0 },                                       // aerial split
  { f: 783, cInf: 7, focus: () => [dx + 1, 1.2, dz + 14] }, // ambush: emus sharp, bushes soft
  { f: 888, cInf: 14 },                                      // jam CU
  { f: 936, cInf: 6 },                                       // truck + major
  { f: 1006, cInf: 0 },                                      // chase wide
  { f: 1067, cInf: 10, focus: (f) => [chaseX(f) - 0.2, 2.0, -24.6] }, // gunner CU
  { f: 1122, cInf: 5 },                                      // golden home
  { f: 1232, cInf: 11, focus: () => [TRUCK_PARK + 0.4, 1.6, -29.1] }, // soldiers MS
  { f: 1292, cInf: 12, focus: () => [-5, 1.6, 84] },        // smug emus
  { f: 1362, cInf: 0 },                                      // telephoto cluster
  { f: 1456, cInf: 10, focus: () => [hx, 1.9, hz - 4.3] },  // fly + pan
  { f: 1590, cInf: 9 },                                      // lookout (look)
  { f: 1647, cInf: 0 },
  { f: 1694, cInf: 12, focus: () => [0, 0.7, 0.8] },
  { f: 1746, cInf: 11, focus: () => [-1.55, 1.6, -1.7] },  // the major        // firing again
  { f: 1790, cInf: 0 },                                      // the pile
  { f: 1870, cInf: 12, focus: () => [tx - 0.1, 1.2, tz + 0.3] },  // ten per emu
  { f: 1929, cInf: 7 },                                      // crest (look)
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
