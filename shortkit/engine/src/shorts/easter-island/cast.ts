// Easter Island cast, v2 (more life): every card sways, glances and bobs (act()), expressions switch on words, crowds
// react (cheer, gasp, cry, eye-roll), the rope teams strain / squash / sweat and celebrate, everyone dances at the end.
import { Stage, CamInfo, beginStage, guy, fxAt, pop, sweat, q, hh, dance, Pose } from "../../engine/cards";
import { Outfit, Expr, Pen, INK } from "../../engine/toon";
import { fxSpark, fxTears } from "../../engine/fxplus";
import { SHOTS, camAt, C, L, height, ISL_Q, ELDER, VISIT, SCI, FRIDGE, FALLEN, CRITIC, PARO, walkAt, TEAMS, pullSide, AHU } from "./story";

const SKIN_ISL = ["#b9784a", "#a5683f", "#c98a5a", "#8f5a36"];
const ISL = (v: number, extra: Partial<Outfit> = {}): Outfit => ({ jacket: ["#c9a26b", "#a8743f", "#d8c08a", "#8a5a3a", "#b88a50"][v % 5], pants: ["#7a5232", "#5e3f26", "#8a6a45"][v % 3],
  boots: SKIN_ISL[(v + 1) % 4], hat: "hair", hair: "#1e1612", skin: SKIN_ISL[v % 4], ...extra });
const KIDO = (v: number): Outfit => ({ ...ISL(v + 2), build: "kid" });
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

type Extra = { hop?: number; squash?: number; spin?: boolean; shadow?: boolean; scale?: number; lean?: number };
/** guy() + idle life: head sway, glances, a breathing bob and a little lean, unless the caller sets them */
const act = (out: Stage, cam: CamInfo, t: number, i: number, o: Outfit, key: string, x: number, y: number, z: number, dx: number, dz: number, pose: Pose, ex: Extra = {}, energy = 1) => {
  const glance = Math.round(Math.sin(t * 0.9 + hh(i, 7) * 6) * 1.2);
  guy(out, cam, t, i, o, key, x, y, z, dx, dz,
    { look: glance, headTilt: 5 * energy * Math.sin(t * 2.3 + i), ...pose },
    { hop: 0.05 * energy * Math.abs(Math.sin(t * 3.1 + i)), lean: 0.035 * energy * Math.sin(t * 1.7 + i), ...ex });
};
const cheer = (t: number, i: number) => ({ hop: 0.45 * Math.max(0, Math.sin(t * 8 + i)), squash: 0.5 * Math.max(0, -Math.sin(t * 8 + i)) });
const tears = (out: Stage, t: number, x: number, y: number, z: number, i: number) => {
  const u = q(((t * 1.6 + hh(i, 60)) % 1), 15); fxAt(out, `tr${u}`, 200, 260, (p) => fxTears(p, u), [x, y + 1.72, z], 0.32, 0.42);
};
const sparks = (out: Stage, t: number, c: [number, number, number], n: number, spread: number, size = 0.3) => {
  for (let k = 0; k < n; k++) { const kk = q(((t * 1.5 + k / n) % 1), 12); fxAt(out, `spk${kk}`, 200, 200, (p) => fxSpark(p, kk), [c[0] + (hh(k, 5) - 0.5) * spread, c[1] + hh(k, 6) * spread * 0.8, c[2]], size, size); }
};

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

  // ---- L0: islanders cheering in front of the ahu ----
  if (f < L(6) && near(AHU.x, AHU.z, 45)) for (let k = 0; k < 9; k++) {
    const x = AHU.x - 9 + k * 2.2 + (hh(k, 1) - 0.5), z = AHU.z - 7.5 - (k % 2) * 1.4, y = at(x, z), i = 100 + k;
    const e: Expr = f >= C("statues") ? (k % 3 ? "laugh" : "grin") : k % 2 ? "proud" : "smile";
    act(out, cam, t, i, ISL(k), `isl${k % 9}`, x, y, z, ...to(x, z), { mode: "stand", expr: e, wave: f >= C("statues") && k % 2 ? Math.sin(t * 9 + k) : undefined },
      f >= C("statues") ? cheer(t, k) : {}, 1.4);
  }
  // ---- L1: gawkers at Paro ----
  if (near(PARO[0], PARO[2], 40)) [[1.4, 3.4], [3.2, 4.4], [-1.6, 4.0], [-3.2, 5.0]].forEach(([ox, oz], k) => {
    const x = PARO[0] + ox, z = PARO[2] + oz, wow = f >= C("80");
    act(out, cam, t, 1 + k, ISL(k + 4), `isl${(k + 4) % 9}`, x, 0, z, ...(k ? [ -ox, -oz] as [number, number] : to(x, z)),
      { mode: "stand", expr: wow ? (k % 2 ? "shock" : "terrified") : f >= C("moved") ? "nervous" : "neutral", look: -1, headTilt: wow ? -10 : 4 * Math.sin(t * 2 + k) },
      wow ? { hop: 0.3 * Math.max(0, Math.sin(t * 10 + k)), lean: -0.1 } : {});
    if (k < 2) pop(out, f, C("80") + 3 + k * 4, "!", [x, 2.4, z], 0.5);
  });
  // ---- L2 + L4: quarry ----
  if (near(-8, -78, 30)) {
    ISL_Q.forEach((p, i) => {
      const cue = [C("wheels"), C("cranes"), C("animals")][i], on = f >= cue;
      act(out, cam, t, 6 + i, ISL(i + 1), `isl${i + 1}`, p[0], 0, p[2], ...to(p[0], p[2]),
        { mode: "stand", expr: on ? (i === 2 ? "terrified" : "nervous") : "neutral", prop: on ? (i === 1 ? "fists" : "point") : null, headTilt: on ? 10 * Math.sin(t * 5 + i) : undefined },
        on ? { hop: 0.12 * Math.abs(Math.sin(t * 6 + i)) } : {}, 1.3);
      pop(out, f, cue, "?", [p[0], 2.35, p[2]], 0.55);
      if (on && i === 2) sweat(out, t, i, p[0], 0, p[2], cam);
    });
    const talk = f >= L(4), big = f >= C("simple");
    act(out, cam, t, 10, ELD, "elder", ELDER[0], 0, ELDER[2], ...to(ELDER[0], ELDER[2]),
      { mode: "sit", expr: big ? "grin" : talk ? "smile_closed" : "neutral", wave: talk ? Math.sin(t * (big ? 6 : 3)) : undefined, headTilt: talk ? 8 * Math.sin(t * 2.6) : 0 }, {}, 1.2);
    if (big) sparks(out, t, [ELDER[0] + 0.4, 1.6, ELDER[2] + 0.2], 3, 0.8, 0.2);
    // kids listening, wide-eyed
    [[-1.6, 1.4], [1.5, 1.6], [-0.5, 2.3], [0.9, 2.5]].forEach(([ox, oz], k) => {
      const x = ELDER[0] + ox, z = ELDER[2] + oz;
      act(out, cam, t, 11 + k, KIDO(k), `kid${k}`, x, 0, z, -ox, -oz, { mode: "sit", expr: big ? (k % 2 ? "shock" : "grin") : "smile", headTilt: 6 * Math.sin(t * 2 + k) }, big ? { hop: 0.15 * Math.max(0, Math.sin(t * 9 + k)) } : {}, 1.2);
    });
  }
  // ---- L6: the visitors laugh; islanders annoyed behind them ----
  if (f >= L(6) && f < L(7) && near(AHU.x, AHU.z - 8, 20)) {
    VISIT.forEach((p, i) => act(out, cam, t, 20 + i, VIS[i], `vis${i}`, p[0], at(p[0], p[2]), p[2], ...to(p[0], p[2]),
      { mode: "stand", expr: f >= C("myth") ? "laugh" : "grin", prop: i ? "pipe" : "point", headTilt: 14 * Math.sin(t * 9 + i) }, { hop: 0.35 * Math.max(0, Math.sin(t * 9 + i)), lean: 0.12 * Math.sin(t * 9 + i) }));
    [[27.6, 90.6], [21.8, 90.9]].forEach(([x, z], k) => { act(out, cam, t, 22 + k, ISL(k + 2), `isl${k + 2}`, x, at(x, z), z, ...to(x, z), { mode: "stand", expr: k ? "angry" : "stern", prop: "fists" }, {}, 1.2);
      pop(out, f, C("myth") + k * 5, "anger", [x, at(x, z) + 2.3, z], 0.45); });
  }
  // ---- the walk ----
  const w = walkAt(f);
  if (near(w.x, w.z, 45)) {
    if (f >= L(7) && f < L(9)) {
      SCI.forEach((p, i) => act(out, cam, t, 30 + i, SCIO[i], `sci${i}`, p[0], 0, p[2], ...to(p[0], p[2]),
        { mode: "stand", expr: f >= C("copy") ? "laugh" : i ? "grin" : "proud", prop: i ? "scroll" : "point" }, f >= C("copy") && f < L(8) ? cheer(t, i) : {}, 1.3));
      if (f >= L(8)) [[-1.0, 1.3], [1.1, 1.2]].forEach(([ox, oz], k) => act(out, cam, t, 32 + k, ISL(k + 5), `isl${(k + 5) % 9}`, ox, 0, oz, ...to(ox, oz),
        { mode: "stand", expr: "pained", prop: ["hammer", q(Math.abs(Math.sin(t * 9 + k)), 6)] }, { squash: 0.4 * Math.max(0, -Math.sin(t * 18 + k)) }));
      if (f >= C("copy") && f < L(8)) sparks(out, t, [0, 1.4, 0.8], 5, 2.2, 0.3);
    }
    if (f >= C("ropes") && f < L(13) || f >= L(15) && f < L(16) || f >= L(17)) {
      const side = pullSide(f), party = f >= C("friends"), win = f >= C("minutes") && f < L(12), fast = f >= L(15) && f < L(16);
      TEAMS.forEach(([ax, az], ti) => {
        const len = Math.hypot(ax, az), ux = ax / len, uz = az / len;
        for (let k = 0; k < 6; k++) {
          const d = 0.55 * len + 0.9 + k * 0.85, x = w.x + ux * d + (k % 2 ? 0.25 : -0.25) * uz, z = w.z + uz * d - (k % 2 ? 0.25 : -0.25) * ux;
          const pull = ti === 2 ? 0.5 : (ti === 0 ? side < 0 : side > 0) ? 1 : 0.15, i = 40 + ti * 6 + k;
          if (party || win) { const dn = dance(t, i, 1);
            act(out, cam, t, i, ISL(i), `isl${i % 9}`, x, 0, z, ...to(x, z), { mode: party ? "dance" : "stand", phase: dn.phase, expr: k % 3 ? "laugh" : "grin", wave: party ? undefined : Math.sin(t * 8 + k), tilt: dn.tilt },
              { hop: dn.hop * 0.8, squash: dn.squash, spin: party && dn.spin }, 1.5);
            continue; }
          const expr: Expr = pull > 0.8 ? (k % 2 ? "pained" : "angry") : fast ? "manic" : k % 3 ? "stern" : "nervous";
          act(out, cam, t, i, ISL(i), `isl${i % 9}`, x, 0, z, -ux, -uz,
            { mode: "stroll", expr, prop: "fists", phase: q((t * (fast ? 3 : 1.3) + hh(i, 2)) % 1, 24), headTilt: pull > 0.8 ? -8 : 3 * Math.sin(t * 3 + k) },
            { lean: (ti === 0 ? 0.2 : ti === 1 ? -0.2 : 0) * pull, squash: pull > 0.8 ? 0.35 * Math.abs(Math.sin(t * 4 + k)) : 0, hop: fast ? 0.15 * Math.abs(Math.sin(t * 12 + k)) : 0 });
          if (pull > 0.8 && k % 2 === 0 && f < L(12)) sweat(out, t, i, x, 0, z, cam);
        }
      });
      if (party) sparks(out, t, [w.x, 2.4, w.z + 1.2], 6, 4, 0.35);
    }
    if (f >= L(11) && f < L(12)) hudAt(out, id, f, "h100", "100 m · 40 min", Math.min(1, (f - C("meters")) / 8), 2.4);
    if (f >= L(15) && f < L(16)) hudAt(out, id, f, "h300", "≈ 300 m / hour", Math.min(1, (f - L(15) - 6) / 8), 2.4);
    if (f >= C("walked") && f < L(6)) sparks(out, t, [w.x, 1.5, w.z + 0.6], 5, 2.4, 0.32);
  }
  // ---- the fridge ----
  if (near(FRIDGE[0], FRIDGE[2], 14)) { const tt2 = Math.max(0, f - C("fridge")) / 30, z = FRIDGE[2] + 0.35 * tt2;
    act(out, cam, t, 60, ISL(2, { hat: "cap", cap: "#e2453c", jacket: "#3f9a5a" }), "fridge", FRIDGE[0] - 0.75, 0, z, ...to(FRIDGE[0] - 0.75, z),
      { mode: "stand", expr: f >= C("kitchen") ? "manic" : "pained", prop: "fists", headTilt: 10 * Math.sin(tt2 * 5.6) }, { lean: 0.12 * Math.sin(tt2 * Math.PI * 2 * 0.9), hop: 0.08 * Math.abs(Math.sin(tt2 * 5.6)) });
    sweat(out, t, 3, FRIDGE[0] - 0.75, 0, z, cam); sweat(out, t + 0.4, 4, FRIDGE[0] - 0.75, 0, z, cam); }
  // ---- the fallen statues: crying islanders ----
  if (near(0, 70, 25)) FALLEN.forEach(([x, z], i) => { const px = x + (i ? 1.6 : -1.6), pz = z - 1.2;
    act(out, cam, t, 62 + i, ISL(i + 6), `isl${(i + 6) % 9}`, px, 0, pz, ...to(px, pz), { mode: "stand", expr: "cry", headTilt: -10 + 4 * Math.sin(t * 6) }, { hop: 0.06 * Math.abs(Math.sin(t * 7 + i)) }, 0.6);
    tears(out, t, px, 0, pz + 0.05, i); });
  // ---- the critic + eye-rolling islanders ----
  if (near(CRITIC[0], CRITIC[2], 12) && f >= L(16) && f < L(17)) {
    const mad = f >= C("stunt");
    act(out, cam, t, 70, CRIT, "critic", CRITIC[0], 0, CRITIC[2], ...to(CRITIC[0], CRITIC[2]), { mode: "stand", expr: mad ? "angry" : "stern", prop: mad ? "point" : "fists", headTilt: mad ? 12 * Math.sin(t * 10) : -6 },
      mad ? { hop: 0.2 * Math.max(0, Math.sin(t * 11)) } : {});
    pop(out, f, C("stunt"), "anger", [CRITIC[0] + 0.3, 2.3, CRITIC[2]], 0.55);
    [[-1.6, 1.4], [1.7, 1.2]].forEach(([ox, oz], k) => { const x = CRITIC[0] + ox, z = CRITIC[2] + oz;
      act(out, cam, t, 71 + k, ISL(k + 3), `isl${k + 3}`, x, 0, z, ...to(x, z), { mode: "stand", expr: k ? "exhausted" : "yawn", look: k ? 1 : -1 }, {}, 0.8);
      pop(out, f, C("stunt") + 6 + k * 6, "?", [x, 2.3, z], 0.4); });
  }
  return out;
};
