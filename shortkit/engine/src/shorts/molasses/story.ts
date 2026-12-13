// The Great Molasses Flood (Boston, 1919). Retention rules 1-10: frame 0 = the wave racing down the side street at
// the lens + "WHAT IS THIS WAVE?"; no recap (second 2-8 = "It was molasses" + the tank bursting); ~1.2 s shots; the
// last shot ends on the frame-0 composition so the loop runs straight into line 0.
// World (three.js, metres, y up): the tank (R 13.7, 15.2 m) at TANK in a yard by the harbour; Commercial Street runs
// along x at z -14..-2 under the elevated railway (EL_Z); the side street runs from the street mouth (z -2) along +z,
// 12 m wide, brick warehouses on both sides. The wave is a pure function of the "wave clock" tau (seconds after the
// burst) -> any frame renders alone. Pure math here (no three): framecheck + cast + scene all use it.
import WORDS from "./words.json";
import LINES from "./lines.json";
import { makeCues, clamp01, smooth } from "../../engine/cues";
import { V3, ShotBase, move, orbit, drone, follow, makeCamera, finishShots } from "../../engine/camera";
import { handheld } from "../../engine/handheld";

export const { cue: C, lineStart: L, lineEnd: LE, total: TOTAL } = makeCues(WORDS, LINES, 8);

// ---------------- places ----------------
export const TANK: V3 = [0, 0, -34];
export const TR = 13.7, TH = 15.2;
export const EL_Z = -8;                      // elevated railway centre line (along x), deck ~8 m up
export const STREET_W = 6;                   // side street half width (cobbles); sidewalks to 8.5
export const HARBOR_Z = -56;                 // wharf edge (water beyond)
export const FLOOD_Y = 0.85;                 // level of the molasses after the wave (the "after" state)

// ---------------- the wave ----------------
const V = 13;                                // m/s (35 mph = 15.6 m/s; a touch slower reads better on screen)
/** distance the wave front has travelled from the tank wall at tau */
export const frontAt = (tau: number) => V * tau * (1 - tau / 40);
/** distance of a ground point from the tank wall along the flow (null = inside a building block) */
export const flowDist = (x: number, z: number): number | null => {
  if (z < -2) return Math.hypot(x - TANK[0], z - TANK[2]) - TR;
  if (Math.abs(x) < STREET_W + 2.5) return Math.hypot(x - TANK[0], -2 - TANK[2]) - TR + (z + 2);
  return null;
};
/** flow direction at a ground point (unit xz) */
export const flowDir = (x: number, z: number): [number, number] => {
  if (z >= -2 && Math.abs(x) < STREET_W + 2.5) return [0, 1];
  const dx = x - TANK[0], dz = z - TANK[2], n = Math.hypot(dx, dz) || 1; return [dx / n, dz / n];
};
const n2 = (x: number, z: number, t: number) => Math.sin(x * 0.9 + t * 2.1) * Math.sin(z * 0.7 - t * 3.3) + 0.5 * Math.sin(x * 2.3 - z * 1.9 + t * 5.1);
/** wave surface at (x, z): height y, forward curl offset (along the flow), visible flag. tau: seconds after burst;
 *  "after" = the flood sheet hours later (flat, glossy, a few slow ripples). */
export const waveAt = (x: number, z: number, tau: number | "after"): { y: number; curl: number; on: boolean } => {
  const d = flowDist(x, z); if (d === null) return { y: -1, curl: 0, on: false };
  if (tau === "after") return { y: FLOOD_Y + 0.05 * n2(x * 0.5, z * 0.5, 0), curl: 0, on: true };
  if (tau < 0) return { y: -1, curl: 0, on: false };
  if (d < 0) return { y: Math.max(FLOOD_Y + 0.6, TH - 0.4 - 6 * tau), curl: 0, on: true };      // inside the tank: draining
  const D = frontAt(tau), s = D - d; if (s < 0) return { y: -0.7, curl: 0, on: false };
  const street = z >= -2 ? 1 : 0;
  const Hp = 7.6 * (0.72 + 0.28 * Math.exp(-D / 28)) * (street ? 1 : 0.85) * Math.min(1, 0.35 + tau * 1.6);
  const Lf = 1.6 + 0.12 * Hp;
  const rise = s < Lf ? Math.pow(smooth(s / Lf), 0.45) : 1;
  const tailK = 0.22, decay = s < Lf ? 1 : tailK + (1 - tailK) * Math.exp(-(s - Lf) / (9 + 0.4 * D));
  const edge = street ? 1 - 0.18 * (Math.abs(x) / (STREET_W + 2.5)) ** 2 : 1;                      // friction at the walls
  let y = Hp * rise * decay * edge + (0.18 + 0.05 * Hp) * n2(x, z, tau) * Math.min(1, s / 2);
  y = Math.max(y, Math.min(FLOOD_Y + 0.4, s * 0.3));
  const curl = Hp * 0.5 * Math.exp(-(((s - 0.9 * Lf) / (0.7 * Lf)) ** 2)) * clamp01(y / Hp) ** 3;
  return { y, curl, on: true };
};

// ---------------- the tank bursting + the El snapping ----------------
/** how far each of the 12 shell panels has swung out (0..1); street-facing panels (8, 9) blow out first */
export const panelOpen = (tau: number | "before" | "after", s: number) => {
  if (tau === "before") return 0;
  const w = [0, 0, 0, 0, 0, 0, 0.12, 0.55, 1, 1, 0.6, 0.15][s];
  const k = tau === "after" ? 1 : smooth(tau / 0.9);
  return w * k;
};
export const EL_SNAP_TAU = (Math.hypot(0, EL_Z - TANK[2]) - TR) / V;
/** the El span over the street mouth folds into a V: angle (rad) of each half */
export const elSag = (tau: number | "before" | "after") => (tau === "before" ? 0 : tau === "after" ? 0.42 : clamp01((tau - EL_SNAP_TAU) / 0.5) ** 1.5 * 0.42);

// ---------------- shots ----------------
/** w: the wave clock over the shot: [tau0, tau1] (linear), "before" (tank intact, leaking), "after" (flood sheet) */
export type W = [number, number] | "before" | "after";
export type Shot = ShotBase & { w: W; look?: "punch" | "warm" | "sepia" | "dusk" | "cold" | "gloom" };
const day = "day" as const, gold = "golden" as const;
// frame-0 composition (the loop's last frame matches it): low in the side street, looking back at the wave + the El
const HOOK: [V3, V3] = [[1.6, 1.25, 42], [-0.6, 3.2, 0]];
const HOOK_T: [number, number] = [2.15, 3.05];
const PRE: Omit<Shot, "id" | "b">[] = [
  // L0 "This wave killed twenty-one people." - the wave already racing at us, people running
  { a: 0, light: day, scene: "street", w: HOOK_T, look: "punch", rig: move(HOOK[0], HOOK[1], [1.3, 1.35, 39], [-0.4, 3.6, 0], 42, 38), dof: { cInf: 0 } },
  { a: C("killed"), light: day, scene: "street", w: [3.05, 3.5], look: "punch", punch: 1, rig: move([-2.6, 0.9, 34], [0.5, 3.6, 18], [-2.4, 0.95, 33.4], [0.5, 3.9, 18], 46, 42), dof: { cInf: 0 } },
  // L1 "It wasn't water. It was molasses." - macro on the glossy crest, then the splash in front of the lens
  { a: L(1), light: day, scene: "street", w: [3.5, 3.9], look: "punch", whipIn: 1, rig: move([5.2, 3.0, 37], [0, 4.4, 24], [4.8, 3.2, 39], [0, 4.6, 27], 38, 34), dof: { cInf: 0 } },
  { a: C("molasses"), light: day, scene: "street", w: [3.9, 4.3], look: "punch", punch: 1, rig: move([2.5, 0.8, 37], [0, 3, 26], [2.4, 0.85, 38.5], [0, 3.2, 27], 50, 46), dof: { cInf: 0 } },
  // L2 "Boston, 1919. A giant tank burst." - the quiet harbour street before (drone), people under the tank, BURST
  { a: L(2), light: day, scene: "drone", w: "before", look: "warm", rig: drone([52, 34, 40], [38, 30, 22], [26, 24, 10], [18, 20, 4], [0, 8, -30], [0, 9, -34], 44, 42), dof: { cInf: 0 } },
  { a: C("giant"), light: day, scene: "yard", w: "before", look: "warm", rig: move([5.5, 1.4, -10.5], [2.0, 3.4, -20], [5.0, 1.3, -11.5], [0.8, 5.6, -21], 52, 56), dof: { cInf: 0 },
    subjects: () => [[3.2, 1.5, -15.8]] },
  { a: C("burst"), light: day, scene: "yard", w: [0, 0.75], look: "punch", punch: 1, rig: move([-14, 3.4, -1.2], [0, 7, -30], [-13, 3.6, -0.6], [0, 6.5, -29], 50, 48), dof: { cInf: 0 } },
  // L3 "Two million gallons, faster than you can run." - through the El columns, then the chase in the side street
  { a: L(3), light: day, scene: "yard", w: [0.75, 1.35], look: "punch", whipIn: 1, rig: move([-6, 2.4, 6], [0, 2.5, -14], [-5, 2.2, 5], [0, 2.8, -12], 52, 48), dof: { cInf: 0 } },
  { a: C("faster"), light: day, scene: "street", w: [1.6, 2.5], look: "punch", punch: 1, rig: follow((f) => RUNNERS(f)[1], [-6.2, 1.4, 3.2], [0.4, 1.2, -2.4], 50, 0, [-5.8, 1.6, 4.6]), dof: { cInf: 0 },
    subjects: (f: number) => [RUNNERS(f)[1]].map((p) => [p[0], 1.3, p[2]] as V3) },
  // L4 "A wall of syrup, twenty-five feet high." - worm's eye, a man for scale, whip up to the crest
  { a: L(4), light: day, scene: "street", w: [2.4, 2.8], look: "punch", rig: move([2.2, 0.35, 24], [-0.5, 4.2, 12], [2.0, 0.35, 25.5], [-0.5, 5.2, 12], 56, 60), dof: { cInf: 0 } },
  { a: C("high"), light: day, scene: "street", w: [2.8, 3.1], look: "punch", whipIn: 1, rig: move([4.8, 5.5, 26], [0, 6.0, 14], [4.6, 6.2, 27], [0, 6.2, 16], 42, 38), dof: { cInf: 0 } },
  // L5 "It snapped the steel of the railway above." - under the El as the wave hits, then the V-snap
  { a: L(5), light: day, scene: "yard", w: [0.55, 0.95], look: "punch", whipIn: 1, rig: move([4.5, 1.6, 1.5], [0, 7, -8], [4.2, 1.7, 0.8], [0, 7.4, -8], 54, 50), dof: { cInf: 0 } },
  { a: C("snapped"), light: day, scene: "yard", w: [0.95, 1.55], look: "punch", punch: 1, rig: move([12, 8.4, 2], [0, 7.4, -8], [11, 8.0, 1.6], [0, 6.8, -8], 46, 42), dof: { cInf: 0 } },
  // L6 "And the worst part? That tank always leaked." - flashback: the tank the day before, dripping seams
  { a: L(6), light: day, scene: "yard", w: "before", look: "sepia", rig: move([4, 1.6, -6], [0, 7, -22], [3.2, 1.8, -10], [0, 8, -22], 44, 40), dof: { cInf: 0 } },
  { a: C("leaked"), light: day, scene: "yard", w: "before", look: "sepia", punch: 1, rig: move([2.2, 3.2, -17.4], [0.4, 4.6, -20.4], [2.0, 3.0, -17.6], [0.4, 3.8, -20.4], 36, 32), dof: { cInf: 0 } },
  // L7 "So the owners painted it brown, to hide the leaks." - the owners in top hats, the painter on his ladder
  { a: L(7), light: day, scene: "yard", w: "before", look: "sepia", whipIn: 1, rig: move([-6.5, 1.7, -13.2], [-3, 1.7, -17.6], [-6.0, 1.7, -13.6], [-3, 1.8, -17.6], 46, 42), dof: { cInf: 10, focus: () => OWNERS[0] },
    subjects: () => OWNERS },
  { a: C("brown"), light: day, scene: "yard", w: "before", look: "sepia", punch: 1, rig: move([-0.2, 3.4, -14.6], [-1.4, 3.6, -18.8], [-0.3, 3.5, -15.0], [-1.4, 3.6, -18.8], 42, 38), dof: { cInf: 0 },
    subjects: () => [PAINTER] },
  // L8 "Neighbors even took the drips home as free syrup." - buckets at the seams, a kid licking his finger
  { a: L(8), light: day, scene: "yard", w: "before", look: "sepia", whipIn: 1, rig: move([7.2, 1.5, -12], [4.6, 1.3, -17.6], [6.6, 1.5, -12.6], [4.6, 1.3, -17.6], 46, 44), dof: { cInf: 0 },
    subjects: () => [NEIGHBORS[0], NEIGHBORS[3]].map((p) => [p[0], 1.2, p[2]] as V3) },
  { a: C("free"), light: day, scene: "yard", w: "before", look: "sepia", punch: 1, rig: move([6.2, 1.2, -13.6], [5.0, 1.0, -17.2], [6.1, 1.2, -13.9], [5.0, 1.0, -17.2], 40, 36), dof: { cInf: 8, focus: () => KID },
    subjects: () => [KID] },
  // L9 "Then the cold set it like glue." - hours later, dusk: the street a brown sheet, people stuck in it
  { a: L(9), light: day, scene: "after", w: "after", look: "gloom", rig: move([3.5, 3.4, 30], [0, 1.2, 12], [3.0, 3.0, 27], [0, 1.2, 10], 46, 44), dof: { cInf: 0 },
    subjects: () => STUCK.slice(0, 2).map((p) => [p[0], 1.0, p[2]] as V3) },
  { a: C("glue"), light: day, scene: "after", w: "after", look: "gloom", punch: 1, rig: move([-1.0, 1.35, 16.6], [-1.6, 1.0, 13.2], [-1.1, 1.3, 16.0], [-1.6, 1.0, 13.2], 40, 36), dof: { cInf: 8, focus: () => [STUCK[0][0], 1.0, STUCK[0][2]] },
    subjects: () => [[STUCK[0][0], 1.0, STUCK[0][2]]] },
  // L10 "It took four days just to find everyone." - rescuers with lanterns wading, then high over the wreck
  { a: L(10), light: day, scene: "after", w: "after", look: "gloom", rig: move([4.2, 2.8, 3.6], [2.6, 0.7, -5.5], [3.8, 2.7, 2.0], [2.6, 0.7, -5.5], 48, 44), dof: { cInf: 0 },
    subjects: () => [RESCUERS[1], RESCUERS[4]].map((p) => [p[0], 1.2, p[2]] as V3) },
  { a: C("everyone"), light: day, scene: "drone-after", w: "after", look: "gloom", rig: drone([30, 26, 26], [22, 30, 10], [14, 33, -2], [8, 34, -10], [0, 2, -22], [0, 0, -30], 46, 44), dof: { cInf: 0 } },
  // L11 "And the harbor stayed brown until summer." - the wharf, brown water, a dock worker
  { a: L(11), light: day, scene: "harbor", w: "after", look: "cold", whipIn: 1, rig: move([22, 2.2, -47], [8, 0.4, -75], [21, 2.6, -48.5], [6, 0.3, -78], 46, 44), dof: { cInf: 0 },
    subjects: () => [[DOCKER[0], 1.4, DOCKER[2]]] },
  { a: C("summer"), light: day, scene: "harbor", w: "after", look: "cold", rig: move([18, 4, -54], [0, 0, -90], [16, 9, -55], [-6, 0, -95], 44, 46), dof: { cInf: 0 } },
  // L12 "So if Boston ever smells sweet, remember:" - the street today-calm, a man sniffs the air ... the wave again
  { a: L(12), light: day, scene: "street", w: "before", look: "warm", rig: move([2.2, 1.6, 30], [0.6, 1.6, 25.6], [2.0, 1.6, 29.2], [0.6, 1.65, 25.6], 44, 40), dof: { cInf: 10, focus: () => SNIFFER },
    subjects: () => [SNIFFER] },
  { a: C("remember"), light: day, scene: "street", w: [1.25, HOOK_T[0]], look: "punch", whipIn: 1, rig: move([2.6, 1.15, 45], [-0.9, 3.0, 0], HOOK[0], HOOK[1], 44, 42), dof: { cInf: 0 } },
];

// ---------------- people ----------------
/** runners fleeing up the side street (ahead of the wave): position at frame f (depends on the shot's wave clock) */
export const RUNNERS = (f: number): V3[] => {
  const tau = tauAt(f) ?? 0, D = frontAt(tau); const zf = -2 + D - (Math.hypot(0, 32) - TR);
  return [0, 1, 2, 3, 4, 5].map((i) => [[-3.2, 1.8, -0.6, 3.6, -4.6, 2.4][i], 0, zf + 4.5 + i * 2.2 + 0.5 * Math.sin(i * 7)] as V3);
};
export const OWNERS: V3[] = [[-3.0, 1.6, -17.4], [-1.6, 1.6, -18.0]];
export const PAINTER: V3 = [-1.4, 4.2, -18.6];     // on a ladder against the tank
export const NEIGHBORS: V3[] = [[3.4, 0, -17.6], [5.2, 0, -17.2], [6.8, 0, -16.4], [4.4, 0, -16.2]];
export const KID: V3 = [5.0, 0.95, -17.2];
export const STUCK: V3[] = [[-1.6, 0, 13.2], [1.8, 0, 16.4], [-3.2, 0, 19.4], [3.0, 0, 9.6]];
export const RESCUERS: V3[] = [[1.6, 0, -3.2], [3.6, 0, -4.4], [-0.6, 0, -5.6], [5.2, 0, -7.2], [2.0, 0, -8.6]];
export const DOCKER: V3 = [18.5, 0, -54.8];
export const SNIFFER: V3 = [0.6, 1.6, 25.6];

export const SHOTS = finishShots(PRE, TOTAL) as Shot[];
const CAM = makeCamera(SHOTS);
export const { dofAt, layersAt, shotAt } = CAM;
export const camAt = handheld(CAM.camAt, SHOTS);
/** the wave clock at frame f: number (seconds after the burst), null = before (tank intact), "after" = flood sheet */
export function tauAt(f: number): number | null { const r = stateAt(f); return typeof r === "number" ? r : null; }
export function stateAt(f: number): number | "before" | "after" { return stateOf(shotAt(f).id, f); }
/** the world state for shot id at frame f (per shot: a crossfade shows each layer in its own state) */
export function stateOf(id: number, f: number): number | "before" | "after" {
  const s = SHOTS[id - 1], u = clamp01((f - s.a) / Math.max(1, s.b - s.a));
  if (s.w === "before" || s.w === "after") return s.w;
  return s.w[0] + (s.w[1] - s.w[0]) * u;
}
void orbit;
