// Extra cartoon effects for the dancing-plague short: sweat drops, tears, anger mark, "!" and "?" pops, speed lines,
// dust stars, yawn "z" puffs, a crossed-out music pictogram (no text), red shoes. Canvas drawings via Pen (toon.ts).
import { Pen, INK } from "./toon";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;

/** sweat drop on a 200 x 260 canvas, t in 0..1 slides it down a little */
export const fxSweat = (p: Pen, t: number) => {
  const y = 60 + 70 * t;
  p.poly([[100, y - 50], [132, y + 18], [126, y + 40], [100, y + 52], [74, y + 40], [68, y + 18]], "#9fd4ff", 9);
  p.ell(90, y + 18, 8, 14, "#e8f6ff", 0);
};
/** stream of tears (both eyes are on the head; this is one side), 160 x 300, t animates the drips */
export const fxTears = (p: Pen, t: number) => {
  p.line([[80, 20], [72, 120 + 30 * Math.sin(t * 6)]], "#8fd0ff", 22);
  for (let i = 0; i < 3; i++) { const y = 140 + ((t * 300 + i * 70) % 150); p.ell(70 + (i % 2) * 14, y, 10, 14, "#8fd0ff", 6); }
};
/** anger mark (four bent strokes), 240 x 240, k = pulse 0..1 */
export const fxAnger = (p: Pen, k: number) => {
  const s = 0.85 + 0.25 * k, c = 120;
  for (let i = 0; i < 4; i++) {
    const a = rad(45 + i * 90), x = c + Math.cos(a) * 46 * s, y = c + Math.sin(a) * 46 * s;
    const pts: P2[] = [[x - Math.cos(a + 1.2) * 40 * s, y - Math.sin(a + 1.2) * 40 * s], [x, y], [x - Math.cos(a - 1.2) * 40 * s, y - Math.sin(a - 1.2) * 40 * s]];
    p.line(pts, "#e2363c", 22 * s);
  }
};
/** "!" pop, 160 x 300, k = 0..1 grows in */
export const fxExclaim = (p: Pen, k: number, col = "#ffd23e") => {
  const s = Math.min(1, k * 1.6) * (1 + 0.15 * Math.sin(k * 12) * (1 - k));
  p.poly([[80 - 26 * s, 30], [80 + 26 * s, 30], [80 + 14 * s, 30 + 170 * s], [80 - 14 * s, 30 + 170 * s]], col, 12);
  p.ell(80, 30 + 215 * s, 22 * s, 22 * s, col, 12);
};
/** "?" pop, 200 x 300 */
export const fxQuestion = (p: Pen, k: number) => {
  const s = Math.min(1, k * 1.6);
  p.arc(100, 90, 56 * s, 56 * s, 180, 400, 34 * s, INK);
  p.arc(100, 90, 56 * s, 56 * s, 180, 400, 20 * s, "#7fd0ff");
  p.line([[124, 140], [100, 170], [100, 196]].map(([x, y]) => [100 + (x - 100) * s, 30 + (y - 30) * s] as P2), "#7fd0ff", 20 * s);
  p.ell(100, 30 + 210 * s, 16 * s, 16 * s, "#7fd0ff", 10);
};
/** speed lines around a spinning dancer, 600 x 600, t rotates them */
export const fxSpeed = (p: Pen, t: number) => {
  for (let i = 0; i < 9; i++) {
    const a = rad(i * 40 + t * 360), r0 = 210, r1 = 285;
    p.stroke([[300 + Math.cos(a) * r0, 300 + Math.sin(a) * r0 * 0.5], [300 + Math.cos(a + 0.35) * r1, 300 + Math.sin(a + 0.35) * r1 * 0.5]], 9, "rgba(255,255,255,0.9)");
  }
};
/** star sparkle (dance energy), 200 x 200 */
export const fxSpark = (p: Pen, k: number, col = "#fff2a8") => {
  const s = Math.sin(Math.PI * Math.min(1, k)), r = 90 * s, q = 22 * s;
  p.poly([[100, 100 - r], [100 + q, 100 - q], [100 + r, 100], [100 + q, 100 + q], [100, 100 + r], [100 - q, 100 + q], [100 - r, 100], [100 - q, 100 - q]], col, 7);
};
/** yawn puff "zz" drawn as soft cloud with an open curl, 260 x 200 */
export const fxYawn = (p: Pen, k: number) => {
  const s = Math.min(1, k * 1.4), a = 1 - Math.max(0, k - 0.7) / 0.3;
  for (const [x, y, r] of [[90, 120, 46], [140, 96, 56], [190, 120, 42]] as const) p.ell(x, y, r * s, r * 0.8 * s, `rgba(238,240,250,${(0.9 * a).toFixed(3)})`, 0);
  p.arc(140, 100, 24 * s, 18 * s, 200, 520, 6, `rgba(120,130,170,${(0.8 * a).toFixed(3)})`);
};
/** no-music pictogram: a note in a red crossed circle, 400 x 400 (no text) */
export const fxNoMusic = (p: Pen) => {
  p.ell(200, 200, 180, 180, "#fbf6ea", 14);
  p.ell(160, 260, 52, 38, "#1f2a44", 10, 0, 360, -20);
  p.stroke([[206, 248], [206, 90]], 18);
  p.poly([[206, 90], [270, 120], [270, 160], [206, 130]], "#1f2a44", 10);
  p.arc(200, 200, 180, 180, 0, 360, 30, "#d42a32");
  p.stroke([[73, 73], [327, 327]], 30, "#d42a32");
};
