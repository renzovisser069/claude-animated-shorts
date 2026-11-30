// Our own cartoon emus, kangaroo, crest emblem and small effects for "The War Australia Lost to Birds".
// Same drawing language as toon.ts: flat fills, painted crescent away from the light, plum ink, deadpan lidded eyes.
// Emu / kangaroo cards use an 800 x 1000 design canvas (soles at y = 975, card centre x = 400).
import { Pen, INK, mul, shade, mix } from "./toon";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const curve = (a: P2, k: P2, b: P2, n = 14): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]); }
  return out;
};
const rotPts = (pts: P2[], a: number, c: P2): P2[] =>
  pts.map(([x, y]) => [c[0] + (x - c[0]) * Math.cos(a) - (y - c[1]) * Math.sin(a), c[1] + (x - c[0]) * Math.sin(a) + (y - c[1]) * Math.cos(a)]);

export type EmuExpr = "neutral" | "smug" | "alert" | "shock" | "happy" | "chew" | "squint";
export type EmuOpts = {
  /** run / walk cycle phase 0..1 */
  phase?: number; mode?: "run" | "walk" | "stand" | "peck"; peck?: number; expr?: EmuExpr; blink?: number; chew?: number;
  light?: number; seed?: number; tall?: number; look?: number; back?: boolean;
};
const FEATHER = ["#5e4b3b", "#665140", "#57463a", "#6b5643"];
const NECK = "#8ea6bf", FACE = "#a9bfd6", BEAK = "#3d3631", LEG = "#8f877a", LEG_FAR = "#6c655b";
const DEF_LIGHT = rad(-120);

/** ragged feather body: ellipse with a shaggy lower fringe */
const bodyPts = (cx: number, cy: number, rx: number, ry: number, tilt: number, seed: number): P2[] => {
  const pts: P2[] = [], n = 64;
  for (let i = 0; i < n; i++) {
    const th = (i / n) * Math.PI * 2, s = Math.sin(th);
    let r = 1 + 0.03 * Math.sin(th * 3 + seed);
    if (s > 0.15) r += (i % 2 ? 0.1 : -0.02) * s * (0.8 + 0.4 * rnd(seed, i));
    pts.push([cx + rx * r * Math.cos(th), cy + ry * r * s]);
  }
  return rotPts(pts, rad(tilt), [cx, cy]);
};
const featherStreaks = (p: Pen, pts: P2[], cx: number, cy: number, rx: number, ry: number, seed: number, col: string) =>
  p.clip(pts, () => {
    for (let i = 0; i < 16; i++) {
      const x = cx + (rnd(seed, i + 40) * 2 - 1) * rx * 0.85, y = cy + (rnd(seed, i + 60) * 2 - 1) * ry * 0.7;
      p.stroke(curve([x, y], [x + 14, y + 26], [x + 6, y + 58], 6), 7, col);
    }
  });

/** emu eye on the pale face patch; s = size unit */
const emuEye = (p: Pen, kind: EmuExpr, x: number, y: number, s: number, lid: number) => {
  const w = 3.6 * s;
  if (lid >= 1 && kind !== "happy") { p.stroke([[x - 8 * s, y], [x + 8 * s, y]], w); return; }
  switch (kind) {
    case "alert": p.ell(x, y, 4.6 * s, 6 * s, INK, 0); break;
    case "shock": p.ell(x, y, 10 * s, 10 * s, "#ffffff", 2.4 * s); p.dot(x + 1.5 * s, y + 1 * s, 3 * s); break;
    case "happy": p.arc(x, y + 3 * s, 7.5 * s, 5.5 * s, 200, 340, w); break;
    case "smug": case "squint":
      p.ell(x, y, 7 * s, 2.6 * s, INK, 0, 0, 180); p.stroke([[x - 9 * s, y], [x + 9 * s, y]], w); break;
    default:
      if (lid > 0) { p.ell(x, y, 7 * s, 2.6 * s, INK, 0, 0, 180); p.stroke([[x - 9 * s, y], [x + 9 * s, y]], w); }
      else { p.ell(x, y - s, 7 * s, 6 * s, INK, 0, 0, 180); p.stroke([[x - 9 * s, y - s], [x + 9 * s, y - s]], w); }
  }
};
const hasOpenBeak = (e: EmuExpr, chew: number) => e === "shock" || (e === "chew" && chew > 0.5);

/** head in profile, facing +x, centred at (hx, hy), rotated by ang (rad, + = clockwise / nose down) */
const headSide = (p: Pen, hx: number, hy: number, ang: number, o: EmuOpts, seed: number) => {
  const expr = o.expr ?? "neutral", lid = o.blink ?? 0, open = hasOpenBeak(expr, o.chew ?? 0);
  const R = (pts: P2[]) => rotPts(pts, ang, [hx, hy]);
  const deg = (ang * 180) / Math.PI;
  // lower mandible (behind), upper bill, skull, face patch, eye
  const low = open ? R([[hx + 30, hy + 12], [hx + 84, hy + 28], [hx + 34, hy + 22]]) : R([[hx + 30, hy + 10], [hx + 84, hy + 12], [hx + 34, hy + 18]]);
  p.poly(low, shade(BEAK, 0.85), 6);
  p.poly(R([[hx + 26, hy - 8], [hx + 70, hy - 2], [hx + 92, hy + 8], [hx + 34, hy + 12]]), BEAK, 7);
  const skull = R(Array.from({ length: 36 }, (_, i) => { const t = (i / 36) * Math.PI * 2; return [hx + 50 * Math.cos(t), hy + 42 * Math.sin(t)] as P2; }));
  p.shadedFill(skull, FEATHER[seed % 4], mul(FEATHER[seed % 4], [0.72, 0.72, 0.8]), o.light ?? DEF_LIGHT, 50);
  const [fx, fy] = R([[hx + 14, hy + 6]])[0];
  p.ell(fx, fy, 30, 25, FACE, 0, 0, 360, deg);
  p.poly(skull, null, 10);
  // a few hair-like crown feathers
  for (let i = 0; i < 4; i++) { const [a, b] = R([[hx - 16 + i * 10, hy - 38], [hx - 26 + i * 10, hy - 54]]); p.stroke([a, b], 4, INK); }
  const [ex, ey] = R([[hx + 20, hy - 4]])[0];
  emuEye(p, expr, ex, ey, 2.2, lid);
};

/** side view, facing screen-right */
export const emuSide = (p: Pen, o: EmuOpts) => {
  const { phase = 0, mode = "stand", peck = 0, seed = 1, light = DEF_LIGHT, tall = 0 } = o;
  const two = Math.PI * 2, run = mode === "run", walk = mode === "walk";
  const bob = run ? 16 * Math.cos(2 * two * phase) : walk ? 6 * Math.cos(2 * two * phase) : 0;
  const lift = tall * 40; // lookout: stretched up
  const bx = 380, by = 548 + bob - lift * 0.4, rx = 172, ry = 122;
  const tilt = run ? -14 : -6 - 8 * peck;
  const hip: P2 = [bx + 18, by + 70], sole = 968, legLen = sole - hip[1];
  // ---- legs (two-bone, the "knee" = ankle joint points backward) ----
  const S = run ? 330 : walk ? 190 : 0, liftH = run ? 150 : 70;
  const footAt = (ph: number): { x: number; h: number } => {
    if (!S) return { x: ph ? -26 : 22, h: 0 };
    const c = (((phase + ph) % 1) + 1) % 1;
    if (c < 0.5) return { x: S / 2 - S * (c / 0.5), h: 0 };
    const s = (c - 0.5) / 0.5;
    return { x: -S / 2 + S * s - (S / Math.PI) * Math.sin(two * s), h: liftH * Math.sin(Math.PI * s) };
  };
  const leg = (ph: number, near: boolean) => {
    const f = footAt(ph), ank: P2 = [hip[0] + f.x, sole - f.h];
    const d = Math.hypot(ank[0] - hip[0], ank[1] - hip[1]), L = legLen * 1.02;
    const bend = Math.sqrt(Math.max(0, (L / 2) ** 2 - (d / 2) ** 2));
    const mid = lerp2(hip, ank, 0.5), nx = -(ank[1] - hip[1]) / (d || 1), ny = (ank[0] - hip[0]) / (d || 1);
    const knee: P2 = [mid[0] - Math.abs(nx) * bend - 8, mid[1] + ny * bend * 0.2];
    const col = near ? LEG : LEG_FAR;
    p.line([[hip[0] + (near ? 0 : -14), hip[1]], knee, ank], col, 15);
    // three toes
    const toe = f.h > 4 ? rad(30) : 0;
    for (const [dx, dy] of [[46, 4], [38, 14], [28, -4]] as const) {
      const c = Math.cos(toe), s = Math.sin(toe);
      p.line([ank, [ank[0] + dx * c - dy * s, ank[1] + dx * s + dy * c]], col, 9);
    }
  };
  leg(0.5, false);
  // ---- neck + head ----
  const base: P2 = [bx + 120, by - 70];
  let head: P2, ctrl: P2, ang = 0;
  if (mode === "peck" || peck > 0) {
    const k = mode === "peck" ? peck : peck;
    head = lerp2([bx + 190, 175 - lift], [bx + 290, 870], k);
    ctrl = lerp2([bx + 170, 330], [bx + 260, 520], k);
    ang = rad(80 * k);
  } else if (run) { head = [bx + 250, 230]; ctrl = [bx + 200, 330]; ang = rad(8); }
  else { head = [bx + 188 + (o.look ?? 0) * 10, 172 - lift]; ctrl = [bx + 168, 320 - lift * 0.5]; }
  const neck = curve(base, ctrl, head, 16);
  p.line(neck, FEATHER[seed % 4], 58);
  p.line(neck.slice(7), NECK, 40, false);
  // ---- body ----
  const bp = bodyPts(bx, by, rx, ry, tilt, seed);
  p.shadedFill(bp, FEATHER[seed % 4], mul(FEATHER[seed % 4], [0.66, 0.66, 0.76]), light, rx, 0.4);
  featherStreaks(p, bp, bx, by, rx, ry, seed, mix(FEATHER[seed % 4], "#c9b496", 0.35));
  p.inkRing(bp, 10, Math.PI / 2, 0.45);
  // neck root over the body edge
  p.line(neck.slice(0, 5), FEATHER[seed % 4], 58, false);
  headSide(p, head[0], head[1], ang, o, seed);
  leg(0, true);
};

/** front view (facing the lens) */
export const emuFront = (p: Pen, o: EmuOpts) => {
  const { phase = 0, mode = "stand", seed = 1, light = DEF_LIGHT, tall = 0 } = o;
  const two = Math.PI * 2, run = mode === "run" || mode === "walk";
  const bob = mode === "run" ? 14 * Math.cos(2 * two * phase) : mode === "walk" ? 5 * Math.cos(2 * two * phase) : 0;
  const lift = tall * 40, bx = 400, by = 545 + bob - lift * 0.4, rx = 150, ry = 128, sole = 968;
  // legs
  const liftH = mode === "run" ? 120 : 50;
  for (const [side, ph] of [[-1, 0], [1, 0.5]] as const) {
    const up = run ? Math.max(0, Math.sin(two * (phase + ph))) * liftH : 0;
    const hx = bx + side * 34, fx = bx + side * 42, fy = sole - up;
    p.line([[hx, by + 80], [fx + side * 8, (by + 80 + fy) / 2 - up * 0.1], [fx, fy]], LEG, 15);
    for (const a of [-40, 0, 40]) p.line([[fx, fy], [fx + Math.sin(rad(a)) * 30, fy + 8]], LEG, 9);
  }
  // neck
  const hx = bx + (o.look ?? 0) * 8, hy = 190 - lift;
  const neck = curve([bx, by - 80], [bx + 6, (by - 80 + hy) / 2], [hx, hy], 12);
  p.line(neck, FEATHER[seed % 4], 62);
  p.line(neck.slice(6), NECK, 44, false);
  // body
  const bp = bodyPts(bx, by, rx, ry, 0, seed);
  p.shadedFill(bp, FEATHER[seed % 4], mul(FEATHER[seed % 4], [0.66, 0.66, 0.76]), light, rx, 0.4);
  featherStreaks(p, bp, bx, by, rx, ry, seed, mix(FEATHER[seed % 4], "#c9b496", 0.35));
  p.inkRing(bp, 10, Math.PI / 2, 0.45);
  p.line(neck.slice(0, 4), FEATHER[seed % 4], 62, false);
  // head
  const expr = o.expr ?? "neutral", lid = o.blink ?? 0, open = hasOpenBeak(expr, o.chew ?? 0);
  const skull: P2[] = Array.from({ length: 36 }, (_, i) => { const t = (i / 36) * Math.PI * 2; return [hx + 50 * Math.cos(t), hy + 46 * Math.sin(t)] as P2; });
  p.shadedFill(skull, FEATHER[seed % 4], mul(FEATHER[seed % 4], [0.72, 0.72, 0.8]), light, 50);
  if (!o.back) p.ell(hx, hy + 8, 36, 30, FACE, 0);
  p.poly(skull, null, 10);
  for (let i = 0; i < 4; i++) p.stroke([[hx - 14 + i * 9, hy - 42], [hx - 18 + i * 11, hy - 60]], 4, INK);
  if (o.back) return;
  for (const s of [-1, 1]) emuEye(p, expr, hx + s * 20, hy - 2, 2.0, lid);
  // broad flat bill seen head-on: a pale horn wedge with two nostril dots (open = dark gap under it)
  const bill = "#8a7b6c";
  if (open) p.ell(hx, hy + 36, 18, 11, "#3b2a2a", 6);
  p.poly([[hx - 26, hy + 18], [hx + 26, hy + 18], [hx + 14, hy + 34], [hx - 14, hy + 34]], bill, 6);
  p.dot(hx - 7, hy + 24, 3.2); p.dot(hx + 7, hy + 24, 3.2);
};

// ---------------- kangaroo (crest supporter), side view facing right ----------------
export const kangaroo = (p: Pen, light = DEF_LIGHT, blink = 0) => {
  const fur = "#c98a4a", belly = "#ecc79c", dark = mul(fur, [0.66, 0.64, 0.74]);
  // tail
  p.poly([...curve([330, 760], [180, 880], [60, 960], 12), ...curve([80, 975], [200, 930], [350, 830], 12)], fur, 10);
  // far leg + foot
  p.poly([[370, 760], [330, 960], [470, 975], [470, 950], [400, 930], [430, 780]], dark, 10);
  // body (upright bean)
  const body: P2[] = Array.from({ length: 48 }, (_, i) => { const t = (i / 48) * Math.PI * 2; return [400 + 120 * Math.cos(t) * (1 + 0.25 * Math.sin(t)), 600 + 230 * Math.sin(t)] as P2; });
  const bodyR = rotPts(body, rad(12), [400, 600]);
  p.shadedFill(bodyR, fur, dark, light, 150);
  p.clip(bodyR, () => p.ell(470, 640, 70, 170, belly, 0, 0, 360, 12));
  p.inkRing(bodyR, 10, Math.PI / 2, 0.45);
  // near thigh + foot
  p.ell(400, 780, 110, 80, fur, 10, 0, 360, -20);
  p.poly([[380, 840], [400, 965], [560, 975], [560, 948], [450, 930], [450, 840]], fur, 10);
  // arms
  p.line([[500, 470], [560, 540], [590, 520]], fur, 22);
  // head
  const hx = 470, hy = 300;
  for (const dx of [-30, 0]) p.poly([[hx + dx - 10, hy - 30], [hx + dx - 30, hy - 130], [hx + dx + 14, hy - 40]], fur, 9);
  const skull: P2[] = Array.from({ length: 40 }, (_, i) => { const t = (i / 40) * Math.PI * 2; return [hx + 60 * Math.cos(t) * (Math.cos(t) > 0 ? 1.7 : 1), hy + 48 * Math.sin(t)] as P2; });
  p.shadedFill(skull, fur, dark, light, 60);
  p.inkRing(skull, 10, Math.PI / 2, 0.45);
  p.dot(hx + 98, hy - 6, 10);
  if (blink >= 1) p.stroke([[hx + 12, hy - 12], [hx + 34, hy - 12]], 8);
  else { p.ell(hx + 24, hy - 12, 13, 11, INK, 0, 0, 180); p.stroke([[hx + 8, hy - 12], [hx + 40, hy - 12]], 8); }
};

// ---------------- crest emblem (our own cartoon, no text) on a 1000 x 1000 canvas ----------------
export const crest = (p: Pen) => {
  const shield: P2[] = [[250, 230], [750, 230], [750, 560], ...curve([750, 560], [700, 760], [500, 850], 10), ...curve([500, 850], [300, 760], [250, 560], 10)];
  p.poly(shield, "#f4ead2", 14);
  const cols = ["#c8372d", "#2f5fa8", "#e8c34a", "#3e8a4f", "#7b4fa0", "#d9772f"];
  p.clip(shield, () => {
    for (let i = 0; i < 6; i++) {
      const x = 250 + (i % 3) * 167, y = 230 + Math.floor(i / 3) * 310;
      p.poly([[x, y], [x + 167, y], [x + 167, y + 310], [x, y + 310]], cols[i], 0);
      // a simple badge mark per panel
      const cx = x + 83, cy = y + 150;
      if (i % 3 === 0) p.ell(cx, cy, 40, 40, "#f4ead2", 8);
      else if (i % 3 === 1) p.poly([[cx, cy - 50], [cx + 45, cy + 35], [cx - 45, cy + 35]], "#f4ead2", 8);
      else p.poly([[cx - 40, cy - 40], [cx + 40, cy - 40], [cx + 40, cy + 40], [cx - 40, cy + 40]], "#f4ead2", 8);
    }
  });
  p.poly(shield, null, 16);
  // seven-pointed star above
  const star: P2[] = [];
  for (let i = 0; i < 14; i++) { const a = rad(-90 + i * (360 / 14)), r = i % 2 ? 42 : 95; star.push([500 + r * Math.cos(a), 120 + r * Math.sin(a)]); }
  p.poly(star, "#f2c53d", 10);
  // wattle sprigs below
  for (const s of [-1, 1]) {
    p.stroke(curve([500, 900], [500 + s * 160, 930], [500 + s * 300, 860], 10), 12, "#4f7a3a");
    for (let i = 0; i < 9; i++) p.ell(500 + s * (60 + i * 28), 905 - i * 4 + (i % 2) * 22, 18, 18, "#f6d23c", 5);
  }
};

// ---------------- small effects ----------------
/** fly on a 200 x 200 canvas; t = wing beat */
export const fxFly = (p: Pen, t: number) => {
  const a = Math.sin(t * Math.PI * 2) * 0.5;
  for (const s of [-1, 1]) p.ell(100 + s * 26, 76, 30, 16, "rgba(215,235,255,0.9)", 4, 0, 360, s * (30 + 30 * a));
  p.ell(100, 100, 26, 20, "#1f1b22", 5);
  p.ell(122, 92, 12, 12, "#7a2230", 4);
  for (const k of [0, 1, 2]) p.arc(52 - k * 12, 120, 10 + k * 6, 14 + k * 6, 120, 240, 4);
};
/** spent brass casing on a 120 x 60 canvas */
export const fxCasing = (p: Pen) => { p.poly([[10, 18], [100, 18], [110, 30], [100, 42], [10, 42]], "#d9a63c", 6); p.stroke([[20, 24], [90, 24]], 4, "#f5d78a"); };
/** grey smoke puff (jam) on a 300 x 300 canvas; t in 0..1 */
export const fxSmoke = (p: Pen, t: number) => {
  for (let i = 0; i < 6; i++) {
    const a = rad(200 + i * 30), d = 30 + 80 * t, r = (40 + 16 * (i % 2)) * (0.6 + 0.6 * t);
    p.ell(150 + d * Math.cos(a), 190 + d * 0.8 * Math.sin(a) - 60 * t, r, r * 0.85, mix("#6f6a72", "#c8c4cc", t), 8);
  }
};
/** wheat stalk sprig (cut wheat in a beak) on a 200 x 120 canvas */
export const fxWheat = (p: Pen) => {
  p.stroke([[10, 90], [170, 40]], 6, "#c9a03e");
  for (let i = 0; i < 6; i++) p.ell(120 + i * 10, 45 - i * 3 + (i % 2 ? 8 : -8), 12, 7, "#e7c35a", 4, 0, 360, -20);
};
