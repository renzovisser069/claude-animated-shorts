// Sphinx cast (lively standard): French gunners, Napoleon, Norden with his sketchbook, al-Maqrizi, five farmers with
// offerings, Saim al-Dahr (furious, then on the face with a chisel), two experts. HUD words for the hook and the dates.
import { Stage, CamInfo, beginStage, fxAt, pop, sweat, q, hh } from "../../engine/cards";
import { Outfit, Expr, Pen, INK, fxBurst, fxPuff } from "../../engine/toon";
import { act, cheer, tears, sparks } from "../../engine/life";
import { SHOTS, camAt, C, L, MUZZLE, SOLDIERS, NORDEN, NAP, MAQ, FARMERS, SAIM, SAIM_UP, EXPERTS, FACE, ballAt } from "./story";

const FR = (v: number): Outfit => ({ jacket: "#26408a", pants: "#ece6d6", boots: "#1d1b22", hat: "shako", belt: "#f1efe6", buttons: "#e8c45a", skin: ["#f5c9a0", "#ecd0b6", "#ffe2c2"][v % 3], moustache: v % 2 ? "#4a3426" : undefined });
const NAPO: Outfit = { jacket: "#1f2a56", pants: "#f0ece0", boots: "#1d1b22", hat: "tophat", cap: "#151515", buttons: "#e8c45a", sash: "#c0353a", skin: "#f5d0a8", build: "stout" };
const NORD: Outfit = { jacket: "#2a4a6a", pants: "#d8d0bc", boots: "#2a1e1a", hat: "flatcap", cap: "#1d1b22", buttons: "#d9dde0", skin: "#ffe2c2", moustache: "#a8743f" };
const MAQO: Outfit = { jacket: "#e8dcc0", pants: "#cdbf9e", boots: "#7a5a3a", hat: "coif", cap: "#f4f1ea", moustache: "#8a8a86", skin: "#c99067" };
const FARM = (v: number): Outfit => ({ jacket: ["#e0d2b0", "#c9b28a", "#d8c8a0", "#b89a6a", "#e8dcc0"][v % 5], pants: "#a89070", boots: "#8a5a3a", hat: "coif", cap: ["#f4f1ea", "#e8dcc0", "#d8c8a0"][v % 3], skin: ["#c99067", "#b9784a", "#a5683f"][v % 3] });
const SAIMO: Outfit = { jacket: "#3a3446", pants: "#2e2a36", boots: "#2a1e1a", hat: "coif", cap: "#f4f1ea", moustache: "#1d1612", skin: "#b9784a" };
const EXP = [
  { jacket: "#3f6fb5", pants: "#3b3f52", boots: "#5a3b2a", hat: "cap", cap: "#c9a24a", skin: "#f5c9a0" } as Outfit,
  { jacket: "#e2753c", pants: "#2f3a5a", boots: "#3a2a1e", hat: "hair", hair: "#2a201a", skin: "#c99067" } as Outfit,
];

const word = (p: Pen, text: string, k: number, col = "#fff4d6") => {
  const g = p.g, s = 0.55 + 0.45 * k; g.save(); g.translate(512, 150); g.scale(s, s); g.globalAlpha = Math.min(1, k * 1.5);
  g.font = "900 150px Inter, Arial Black, sans-serif"; const fs = Math.min(150, (150 * 880) / g.measureText(text).width);
  g.font = `900 ${fs.toFixed(0)}px Inter, Arial Black, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = 26 * fs / 150; g.strokeStyle = INK; g.strokeText(text, 0, 0); g.fillStyle = col; g.fillText(text, 0, 0); g.restore();
};
/** a word card in front of the lens: follows the real camera direction, sized to 80 % of the frame width, k clamped */
const hudAt = (out: Stage, id: number, f: number, key: string, text: string, k0: number, oy = 0.4, col?: string) => {
  const k = Math.max(0, Math.min(1, k0)); if (k <= 0) return;
  const c = camAt(id, f), dir = c.look.map((v, i) => v - c.pos[i]), n = Math.hypot(...dir), d = 2.2;
  const fw = 2 * d * Math.tan((c.fov * Math.PI) / 360) * (9 / 16), w = 0.8 * fw, fh = fw * 16 / 9;
  fxAt(out, `${key}${q(k, 10)}`, 1024, 300, (p) => word(p, text, k, col), [c.pos[0] + dir[0] / n * d, c.pos[1] + dir[1] / n * d + oy * fh / 1.6, c.pos[2] + dir[2] / n * d], w, w * 0.293);
};
/** Norden's sketch: the Sphinx head without a nose, ink on paper */
const sketch = (p: Pen) => {
  const g = p.g; g.fillStyle = "#f1e6c8"; g.fillRect(0, 0, 512, 400); g.strokeStyle = "#5a4630"; g.lineWidth = 6; g.strokeRect(8, 8, 496, 384);
  g.lineWidth = 5; g.beginPath(); g.moveTo(150, 360); g.lineTo(170, 120); g.lineTo(256, 70); g.lineTo(342, 120); g.lineTo(362, 360); g.stroke();
  g.beginPath(); g.moveTo(200, 170); g.lineTo(312, 170); g.moveTo(215, 200); g.lineTo(245, 200); g.moveTo(268, 200); g.lineTo(298, 200); g.moveTo(230, 285); g.lineTo(282, 285); g.stroke();
  g.strokeStyle = "#c8231f"; g.lineWidth = 7; g.beginPath(); g.arc(256, 240, 26, 0, 7); g.stroke();   // the missing nose, circled
  g.fillStyle = "#5a4630"; g.font = "italic 34px Georgia, serif"; g.fillText("Norden, 1737", 300, 385);
};

export const stage = (id: number, t: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] }, s = SHOTS[id - 1];
  beginStage(s.light, cam.sun);
  const near = (x: number, z: number, r = 40) => Math.hypot(cam.pos.x - x, cam.pos.z - z) < r;
  const to = (x: number, z: number): [number, number] => [cam.pos.x - x, cam.pos.z - z];

  // ---- the hook: muzzle flash + smoke at frame 0 (and again at the loop end), the ball, "MYTH?" ----
  const fire = (f0: number) => { const n = f - f0; if (n >= 0 && n < 12) { const u = q(n / 12, 12);
    fxAt(out, `burst${u}`, 500, 500, (p) => fxBurst(p, u, "#ffb84a"), [MUZZLE[0], MUZZLE[1] + 0.1, MUZZLE[2] - 0.4], 2.4, 2.4);
    for (let k = 0; k < 3; k++) fxAt(out, `puff${u}`, 300, 300, (p) => fxPuff(p, u), [MUZZLE[0] + (k - 1) * 0.5, MUZZLE[1] + 0.3 + 0.3 * k, MUZZLE[2] - 0.6], 2.2, 2.2, 0, true); } };
  fire(-2); fire(C("boom") - 28); fire(s.a === SHOTS[SHOTS.length - 1].a ? SHOTS[SHOTS.length - 1].b - 3 : 1e9);
  if (f < L(1)) hudAt(out, id, f, "myth", "MYTH?", Math.min(1, Math.max(0, (f - 14) / 8)), 0.55, "#ffd23e");
  const b = ballAt(f); if (b && f < L(1)) sparks(out, t, b, 2, 0.6, 0.25);
  // impact at the nose ("Boom") and the chisel chips
  const hit = (f0: number, size: number) => { const n = f - f0; if (n >= 0 && n < 14) { const u = q(n / 14, 12);
    fxAt(out, `burst${u}`, 500, 500, (p) => fxBurst(p, u, "#ffd27a"), [FACE[0], FACE[1], FACE[2] + 0.8], size, size);
    fxAt(out, `puff${u}`, 300, 300, (p) => fxPuff(p, u), [FACE[0], FACE[1] - 0.6, FACE[2] + 1.0], size * 0.8, size * 0.8, 0, true); } };
  hit(C("boom"), 5); if (f >= C("chisel") && f < L(12)) for (let k = 0; k < 3; k++) hit(C("chisel") + k * 7, 1.6);

  // ---- French gunners at the cannon ----
  if (near(MUZZLE[0], MUZZLE[2], 30) && (f < L(3) || f >= L(14))) SOLDIERS.forEach((p, i) => {
    const boom = f >= C("boom") - 28 && f < L(3);
    act(out, cam, t, 1 + i, FR(i), `fr${i}`, p[0], 0, p[2], ...to(p[0], p[2]),
      { mode: "stand", expr: boom ? (i ? "laugh" : "grin") : f < L(1) ? "shock" : "proud", prop: i === 0 ? "point" : i === 1 ? "fists" : null, look: -1 },
      boom ? cheer(t, i) : f < 20 ? { hop: 0.3 * Math.max(0, Math.sin(t * 12 + i)), lean: -0.12 } : {}, 1.3);
  });
  // ---- Napoleon (confused, then sad) ----
  if (near(NAP[0], NAP[2], 14) && (f >= L(6) && f < L(7) || f >= L(13) && f < L(14))) {
    const sad = f >= L(13);
    act(out, cam, t, 10, NAPO, "nap", NAP[0], 0, NAP[2], ...to(NAP[0], NAP[2]), { mode: "stand", expr: sad ? (f >= C("blamed") ? "cry" : "exhausted") : "dazed", prop: sad ? null : "point", headTilt: sad ? -10 : 12 * Math.sin(t * 3) }, {}, sad ? 0.6 : 1.2);
    if (!sad) { pop(out, f, L(6) + 4, "?", [NAP[0], 2.45, NAP[2]], 0.55); hudAt(out, id, f, "miles", "10 MILES AWAY", Math.min(1, (f - C("miles")) / 6), 0.5); }
    else { hudAt(out, id, f, "y200", "200 YEARS", Math.min(1, (f - C("blamed")) / 6), 0.5); if (f >= C("blamed")) tears(out, t, NAP[0], 0, NAP[2] + 0.05, 1); }
  }
  // ---- Norden + his sketch ----
  if (f >= L(4) && f < L(5) && near(NORDEN[0], NORDEN[2], 20)) {
    act(out, cam, t, 12, NORD, "nord", NORDEN[0], 0, NORDEN[2], ...to(NORDEN[0], NORDEN[2]), { mode: "sit", expr: f >= C("drew") ? "proud" : "smile", prop: "scroll", look: 1 }, {}, 1.1);
    hudAt(out, id, f, "y1737", "1737", Math.min(1, (f - L(4) - 4) / 6), 0.62);
    if (f >= C("drew")) { const c = camAt(id, f), dir = c.look.map((v, i) => v - c.pos[i]), n = Math.hypot(...dir), k = Math.min(1, (f - C("drew")) / 6);
      fxAt(out, `sketch${q(k, 6)}`, 512, 400, sketch, [c.pos[0] + dir[0] / n * 1.6 - dir[2] / n * 0.2, c.pos[1] + dir[1] / n * 1.6 + 0.1, c.pos[2] + dir[2] / n * 1.6 + dir[0] / n * 0.2], 0.34 * k, 0.27 * k, -0.06); }
  }
  if (f >= L(5) && f < L(6)) hudAt(out, id, f, "y60", f >= C("gone") ? "ALREADY GONE" : "1737 → 1798", 1, 0.5, f >= C("gone") ? "#ff6a5a" : undefined);
  if (f >= L(3) && f < L(4)) hudAt(out, id, f, "rew", "◀◀ REWIND", 1, 0.55);
  // ---- al-Maqrizi ----
  if (f >= L(8) && f < L(9) && near(MAQ[0], MAQ[2], 12)) act(out, cam, t, 14, MAQO, "maq", MAQ[0], 0, MAQ[2], ...to(MAQ[0], MAQ[2]), { mode: "sit", expr: f >= C("wrote") ? "proud" : "neutral", prop: "scroll", headTilt: 6 * Math.sin(t * 4) }, {}, 1.0);
  // ---- 1378: farmers + Saim al-Dahr ----
  if (f >= L(9) && f < L(12)) {
    if (near(0, 36, 25)) FARMERS.forEach((p, i) => {
      const scared = f >= L(10);
      act(out, cam, t, 20 + i, FARM(i), `farm${i}`, p[0], 0, p[2], ...to(p[0], p[2]),
        { mode: scared ? "stand" : "sit", expr: scared ? (i % 2 ? "terrified" : "shock") : i % 2 ? "smile_closed" : "relief", wave: scared ? undefined : Math.sin(t * 2.5 + i), look: scared ? 1 : 0 },
        scared ? { lean: -0.1, hop: 0.12 * Math.abs(Math.sin(t * 9 + i)) } : { lean: 0.08 * Math.sin(t * 2 + i) }, 1.1);
      if (scared && i < 3) pop(out, f, L(10) + 6 + i * 4, "!", [p[0], 2.2, p[2]], 0.45);
    });
    if (f < L(9) + 30) hudAt(out, id, f, "y1378", "1378", Math.min(1, (f - L(9) - 2) / 6), 0.6);
    if (f < L(11)) { if (near(SAIM[0], SAIM[2], 25)) { const mad = f >= C("furious");
      act(out, cam, t, 30, SAIMO, "saim", SAIM[0], 0, SAIM[2], ...to(SAIM[0], SAIM[2]), { mode: "stand", expr: "angry", prop: mad ? "fists" : "point", headTilt: mad ? 14 * Math.sin(t * 12) : 4 },
        mad ? { hop: 0.35 * Math.max(0, Math.sin(t * 11)), squash: 0.4 * Math.max(0, -Math.sin(t * 11)) } : {}, 1.4);
      pop(out, f, L(10) + 3, "anger", [SAIM[0] + 0.3, 2.3, SAIM[2]], 0.55); if (mad) pop(out, f, C("furious") + 2, "anger", [SAIM[0] - 0.3, 2.5, SAIM[2]], 0.6); } }
    else { const hamm = q(Math.abs(Math.sin(t * 10)), 6);
      act(out, cam, t, 30, SAIMO, "saim", SAIM_UP[0], SAIM_UP[1], SAIM_UP[2], -1, 0.2, { mode: "stand", expr: f >= C("chisel") ? "manic" : "angry", prop: ["hammer", hamm] }, { squash: 0.3 * Math.max(0, -Math.sin(t * 20)), shadow: false }, 1.2);
      sweat(out, t, 30, SAIM_UP[0], SAIM_UP[1], SAIM_UP[2], cam); }
  }
  // ---- experts ----
  if (f >= L(12) && f < L(13) && near(0, 34, 15)) EXPERTS.forEach((p, i) => act(out, cam, t, 40 + i, EXP[i], `exp${i}`, p[0], 0, p[2], ...to(p[0], p[2]),
    { mode: "stand", expr: i ? "grin" : "proud", prop: i ? "scroll" : "point", look: -1 }, {}, 1.1));
  if (f >= C("marks") && f < L(13)) hudAt(out, id, f, "marks", "CHISEL ✓  CANNON ✗", Math.min(1, (f - C("marks")) / 6), 0.55);
  void hh; void ([] as Expr[]);
  return out;
};
