// Easter Island cast: islanders (our own: earth-tone wraps, dark hair), the elder, two 18th-century visitors, two 2012
// scientists, eighteen pullers in three rope teams, a fridge-walker, the critic. Same flat cartoon cards as always.
import { Stage, CamInfo, beginStage, guy, fxAt, pop, sweat, q, hh } from "../../engine/cards";
import { Outfit, Expr, Pen, INK } from "../../engine/toon";
import { fxSpark } from "../../engine/fxplus";
import { SHOTS, camAt, C, L, height, ISL_Q, ELDER, VISIT, SCI, FRIDGE, FALLEN, CRITIC, PARO, walkAt, TEAMS, pullSide, AHU } from "./story";
import type { V3 } from "../../engine/camera";

const SKIN_ISL = ["#b9784a", "#a5683f", "#c98a5a", "#8f5a36"];
const ISL = (v: number, extra: Partial<Outfit> = {}): Outfit => ({ jacket: ["#c9a26b", "#a8743f", "#d8c08a", "#8a5a3a", "#b88a50"][v % 5], pants: ["#7a5232", "#5e3f26", "#8a6a45"][v % 3],
  boots: SKIN_ISL[(v + 1) % 4], hat: "hair", hair: "#1e1612", skin: SKIN_ISL[v % 4], ...extra });
const ELD: Outfit = ISL(3, { hair: "#e8e4dc", moustache: "#e8e4dc", jacket: "#7a5232" });
const VIS = [
  { jacket: "#2a3f6a", pants: "#e8e0cc", boots: "#1d1b22", hat: "tophat", cap: "#1d1b22", moustache: "#5a3b2a", buttons: "#e8c45a" } as Outfit,
  { jacket: "#7a2a2a", pants: "#3b2f2a", boots: "#1d1b22", hat: "tophat", cap: "#2a2420", skin: "#f5c9a0" } as Outfit,
];
const SCIO = [
  { jacket: "#3f6fb5", pants: "#3b3f52", boots: "#5a3b2a", hat: "cap", cap: "#c9a24a", skin: "#f5c9a0" } as Outfit,
  { jacket: "#e2753c", pants: "#2f3a5a", boots: "#3a2a1e", hat: "cap", cap: "#2e2a36", skin: "#ecd0b6", moustache: "#4a3426" } as Outfit,
];
const CRIT: Outfit = { jacket: "#7a5a3a", pants: "#4a3a30", boots: "#2a1e1a", hat: "hair", hair: "#c9c4bc", moustache: "#c9c4bc", skin: "#f5c9a0", build: "stout" };

const hud = (p: Pen, text: string, k: number) => {
  const g = p.g, s = 0.6 + 0.4 * k; g.save(); g.translate(512, 130); g.scale(s, s); g.globalAlpha = Math.min(1, k * 1.4);
  g.font = "900 110px Inter, Arial Black, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = 22; g.strokeStyle = INK; g.strokeText(text, 0, 0); g.fillStyle = "#fff4d6"; g.fillText(text, 0, 0); g.restore();
};
const hudAt = (out: Stage, id: number, f: number, key: string, text: string, k: number, d = 2.2) => {
  const c = camAt(id, f), dir = c.look.map((v, i) => v - c.pos[i]), n = Math.hypot(...dir);
  fxAt(out, `${key}${q(k, 10)}`, 1024, 260, (p) => hud(p, text, k), [c.pos[0] + dir[0] / n * d, c.pos[1] + dir[1] / n * d + 0.42, c.pos[2] + dir[2] / n * d], 1.2, 0.3);
};

export const stage = (id: number, t: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] }, s = SHOTS[id - 1];
  beginStage(s.light, cam.sun);
  const near = (x: number, z: number, r = 60) => Math.hypot(cam.pos.x - x, cam.pos.z - z) < r;
  const to = (x: number, z: number): [number, number] => [cam.pos.x - x, cam.pos.z - z];
  const at = (x: number, z: number) => height(x, z);

  // Paro's scale figure
  if (near(PARO[0], PARO[2], 40)) guy(out, cam, t, 1, ISL(0), "isl0", PARO[0] + 1.4, 0, PARO[2] + 3.4, ...to(PARO[0] + 1.4, PARO[2] + 3.4), { mode: "stand", expr: f >= C("80") ? "shock" : "neutral", look: -1 });
  // the quarry: three puzzled islanders round the lying statue, the elder
  if (near(-8, -78, 30)) {
    ISL_Q.forEach((p, i) => {
      const cue = [C("wheels"), C("cranes"), C("animals")][i];
      guy(out, cam, t, 2 + i, ISL(i + 1), `isl${i + 1}`, p[0], 0, p[2], ...to(p[0], p[2]), { mode: "stand", expr: f >= cue ? "nervous" : "neutral", prop: f >= cue ? "point" : null, headTilt: f >= cue ? 8 : 0 });
      pop(out, f, cue, "?", [p[0], 2.3, p[2]], 0.5);
    });
    const talk = f >= L(4);
    guy(out, cam, t, 6, ELD, "elder", ELDER[0], 0, ELDER[2], ...to(ELDER[0], ELDER[2]), { mode: "sit", expr: talk ? "smile_closed" : "neutral", wave: talk ? Math.sin(t * 3) : undefined });
  }
  // the visitors laugh
  if (near(AHU.x, AHU.z - 8, 20)) VISIT.forEach((p, i) => guy(out, cam, t, 8 + i, VIS[i], `vis${i}`, p[0], at(p[0], p[2]), p[2], ...to(p[0], p[2]),
    { mode: "stand", expr: "laugh", prop: i ? "pipe" : "point" }, { hop: 0.2 * Math.max(0, Math.sin(t * 9 + i)) }));
  // the walk: scientists, eighteen pullers
  const w = walkAt(f);
  if (near(w.x, w.z, 45)) {
    if (f >= L(7) && f < L(9)) SCI.forEach((p, i) => guy(out, cam, t, 10 + i, SCIO[i], `sci${i}`, p[0], 0, p[2], ...to(p[0], p[2]), { mode: "stand", expr: i ? "grin" : "proud", prop: i ? "scroll" : "point" }));
    if (f >= C("ropes") && f < L(13) || f >= L(15) && f < L(16) || f >= L(17)) {
      const side = pullSide(f), cheer = f >= C("friends");
      TEAMS.forEach(([ax, az], ti) => {
        const len = Math.hypot(ax, az), ux = ax / len, uz = az / len;
        for (let k = 0; k < 6; k++) {
          const d = 0.55 * len + 0.9 + k * 0.85, x = w.x + ux * d + (k % 2 ? 0.25 : -0.25) * uz, z = w.z + uz * d - (k % 2 ? 0.25 : -0.25) * ux;
          const pulling = ti === 2 ? 0.5 : (ti === 0 ? side < 0 : side > 0) ? 1 : 0.2;
          const i = 20 + ti * 6 + k, expr: Expr = cheer ? "laugh" : pulling > 0.8 ? "pained" : k % 3 ? "stern" : "nervous";
          guy(out, cam, t, i, ISL(i), `isl${i % 9}`, x, 0, z, -ux, -uz, cheer ? { mode: "stand", expr, wave: Math.sin(t * 8 + k) } : { mode: "stroll", expr, prop: "fists", phase: q((t * 1.2 + hh(i, 2)) % 1, 24) },
            { lean: cheer ? 0 : (ti === 0 ? 0.1 : ti === 1 ? -0.1 : 0) * pulling, hop: cheer ? 0.3 * Math.max(0, Math.sin(t * 7 + k)) : 0 });
        }
      });
    }
    if (f >= L(11) && f < L(12)) hudAt(out, id, f, "h100", "100 m · 40 min", Math.min(1, (f - C("meters")) / 8), 2.4);
    if (f >= L(15) && f < L(16)) hudAt(out, id, f, "h300", "≈ 300 m / hour", Math.min(1, (f - L(15) - 6) / 8), 2.4);
    if (f >= C("walked") && f < L(6)) for (let k = 0; k < 4; k++) { const kk = q(((t * 1.5 + k / 4) % 1), 12); fxAt(out, `spk${kk}`, 200, 200, (p) => fxSpark(p, kk), [w.x + (hh(k, 5) - 0.5) * 2.2, 1.5 + hh(k, 6) * 2, w.z + 0.6], 0.3, 0.3); }
  }
  // the fridge walker
  if (near(FRIDGE[0], FRIDGE[2], 14)) { const tt2 = Math.max(0, f - C("fridge")) / 30; guy(out, cam, t, 50, ISL(2, { hat: "cap", cap: "#e2453c", jacket: "#3f9a5a" }), "fridge",
    FRIDGE[0] - 0.75, 0, FRIDGE[2] + 0.35 * tt2, ...to(FRIDGE[0] - 0.75, FRIDGE[2]), { mode: "stand", expr: "pained", prop: "fists" }, { lean: 0.08 * Math.sin(tt2 * Math.PI * 2 * 0.9) }); sweat(out, t, 3, FRIDGE[0] - 0.75, 0, FRIDGE[2] + 0.35 * tt2, cam); }
  // the fallen statues: sad islanders
  if (near(0, 70, 25)) FALLEN.forEach(([x, z], i) => { const px = x + (i ? 1.6 : -1.6), pz = z - 1.2; guy(out, cam, t, 52 + i, ISL(i + 6), `isl${(i + 6) % 9}`, px, 0, pz, ...to(px, pz), { mode: "stand", expr: "cry", headTilt: -6 }); });
  // the critic
  if (near(CRITIC[0], CRITIC[2], 12) && f >= L(16) && f < L(17)) { guy(out, cam, t, 56, CRIT, "critic", CRITIC[0], 0, CRITIC[2], ...to(CRITIC[0], CRITIC[2]), { mode: "stand", expr: "stern", prop: "fists" }); pop(out, f, C("stunt"), "anger", [CRITIC[0] + 0.3, 2.3, CRITIC[2]], 0.5); }
  return out;
};
