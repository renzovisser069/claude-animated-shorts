// The cast of "The City That Couldn't Stop Dancing" as lit flat cards (same machinery as the bridge / emu shorts),
// with much more life: every dancer has its own tempo, hops with squash & stretch, spins (mirror flips + speed lines),
// sweats as exhaustion grows; reactions pop "!" / "?" / anger marks / tears on their words; expressions change per line.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxBurst, fxContact, fxShadow, fxPuff, fxNote, Outfit, Expr, FrontOpts, SideOpts, Prop, SKINS } from "./toon";
import { fxSweat, fxTears, fxAnger, fxExclaim, fxQuestion, fxSpeed, fxSpark, fxYawn } from "./fxplus";
import { FPS, SHOTS, clamp01, smooth, cue, lineStart, Scene, troffeaPos, hillY } from "./story";
import { SQ, STAGE, STAGE_H, FOUNTAIN, SIGN, TROFFEA_DOOR, BENCH, CHAPEL, V3 } from "./places";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool + meshes (as in the emu short) ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>(); private free: Entry[] = []; private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) { const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw }; this.reqs.push(r); return r; }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g)); e.tex.needsUpdate = true; this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
    if (this.free.length > 300) this.free.splice(0, this.free.length - 300);
  }
}
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216;
const cardGeo = (w: number, h: number, sole = 975) => { const g = new THREE.PlaneGeometry(w * SU, h * SU); g.translate(0, (sole - h / 2) * SU, 0); return g; };
export const GEO = { body: cardGeo(600, 1000), wide: cardGeo(1000, 1000) };
export type GeoName = keyof typeof GEO;
const CARD = new THREE.PlaneGeometry(1, 1);
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = GEO.body) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide })); this.mat.alphaToCoverage = false;
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK); parent.add(this.mesh);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }); this.mat.alphaToCoverage = false;
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat); this.mesh.visible = false; this.mesh.layers.set(NOINK); parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex; if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    } else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = { key: string; draw: (p: Pen) => void; x: number; y: number; z: number; scale?: number; mirror?: boolean; yaw?: number; geo?: GeoName; roll?: number;
  size?: [number, number, number]; sx?: number; sy?: number };
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun: THREE.Vector3 };
export type Stage = { places: Place[]; fx: FxPlace[] };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const tmp = new THREE.Vector3();
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
let LNAME: "day" | "golden" = "day";
const tier = (d: number): [number, number, number] =>
  d < 3.0 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : d < 40 ? [240, 400, 0.4] : [120, 200, 0.2];
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};
type View = { kind: "front" | "back" | "side"; mirror: boolean };
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number): View => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1, dl = Math.hypot(dx, dz) || 1;
  const c = (tx * dx + tz * dz) / (tl * dl);
  return { kind: c > 0.55 ? "front" : c < -0.55 ? "back" : "side", mirror: (dx * cam.right.x + dz * cam.right.z) < 0 };
};
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number) => {
  const f = Math.round(t * FPS);
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) { const k = f - s; if (k >= 0 && k < 4) return LID[k]; s += Math.round(15 + 54 * hh(i * 31 + n, 13)); }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

// ---------------- outfits (Strasbourg 1518, our own cast) ----------------
export const TROFFEA: Outfit = { jacket: "#2f6a4a", pants: "#4a3a30", boots: "#5a3b2a", dress: "#3f8a5a", hat: "coif", skin: "#ffe2c2" };
const TROFFEA_RED: Outfit = { ...TROFFEA, boots: "#d42a32" };
const WOMAN = [0, 1, 2, 3, 4].map((v): Outfit => ({ jacket: ["#8c3b4a", "#2f4f8a", "#8a6a2a", "#5a3d8a", "#4d6a2a"][v], pants: "#4a3a30", boots: "#4a3426",
  dress: ["#b5553f", "#3f6fb5", "#c9a24a", "#7b5ac9", "#5d7a3a"][v], hat: "coif", skin: SKINS[v % 4] }));
const MAN = [0, 1, 2, 3, 4, 5].map((v): Outfit => ({ jacket: ["#8c3b4a", "#3f6fb5", "#5d7a3a", "#b5653f", "#2f5f6a", "#7a5a3a"][v], pants: ["#3b3f52", "#5b4a3a"][v % 2],
  boots: "#4a3426", hat: "flatcap", cap: ["#2e2a36", "#8c2a35", "#2f4f6a", "#5a3b2a"][v % 4], hair: ["#f4f1ea", "#e8c45a", "#c0353a"][v % 3], skin: SKINS[(v + 2) % 4],
  moustache: v % 3 === 1 ? "#4a3426" : undefined }));
const DOCTOR = [0, 1, 2].map((v): Outfit => ({ jacket: "#26232b", pants: "#26232b", boots: "#1d1b22", dress: "#2b2731", hat: "flatcap", cap: "#1d1b22", hair: "#26232b",
  moustache: ["#8a8a8a", "#4a3426", "#cfcfcf"][v], skin: SKINS[v], build: v === 1 ? "stout" : "adult" }));
const COUNCIL: Outfit = { jacket: "#8c2a35", pants: "#3b2a30", boots: "#2a1e1a", dress: "#8c2a35", hat: "flatcap", cap: "#1d1b22", hair: "#f4f1ea", buttons: "#e8c45a",
  sash: "#e8c45a", moustache: "#4a3020", build: "stout", skin: "#f5c9a0" };
const PIPER: Outfit = { jacket: "#d9a441", pants: "#3b3f52", boots: "#4a3426", hat: "flatcap", cap: "#b5332f", hair: "#f4f1ea", skin: "#ecd0b6" };
const DRUMMER: Outfit = { jacket: "#3f6fb5", pants: "#5b4a3a", boots: "#4a3426", hat: "flatcap", cap: "#2e2a36", hair: "#e8c45a", skin: "#c99067", moustache: "#2a201a" };
const PRO = [0, 1].map((v): Outfit => (v ? { jacket: "#f0c02c", pants: "#3b3f52", boots: "#e2453c", hat: "flatcap", cap: "#e2453c", hair: "#2f8a4f", skin: "#f5c9a0" }
  : { jacket: "#e2453c", pants: "#4a3a30", boots: "#f0c02c", dress: "#e2453c", hat: "coif", skin: "#ecd0b6" }));
const townie = (i: number): [Outfit, string] => (i % 2 ? [WOMAN[i % 5], `w${i % 5}`] : [MAN[i % 6], `m${i % 6}`]);

// ---------------- drawing one person ----------------
type Pose = { mode: FrontOpts["mode"]; expr: Expr; prop?: Prop; phase?: number; look?: number; tilt?: number; headTilt?: number; wave?: number; lift?: number };
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h, tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c, w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x, y: y + 0.022, z, w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};
/** a person at (x, y, z) facing (dx, dz). hop lifts the card (squash on landing), spin flips it like a turn. */
const guy = (out: Stage, cam: CamInfo, t: number, i: number, o: Outfit, okey: string, x: number, y: number, z: number, dx: number, dz: number, pose: Pose,
  extra: { hop?: number; squash?: number; spin?: boolean; shadow?: boolean; scale?: number; lean?: number } = {}) => {
  const view = viewOf(cam, x, z, dx, dz), sc = extra.scale ?? 1;
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / sc;
  const [w, h, k] = tier(d);
  // spinning: the card turns side-on (squeezed) and flips its mirror every half turn
  const side = view.kind === "side" && pose.mode !== "dance" && pose.mode !== "sit" && pose.mode !== "fall";
  let mirror = side && view.mirror;
  const blink = lidAt(t, i), light = light2D(cam, mirror), seed = (i % 7) + 1;
  const fo: FrontOpts = { mode: pose.mode, expr: pose.expr, prop: pose.prop ?? null, phase: pose.phase ?? 0, look: pose.look ?? 0, tilt: pose.tilt ?? 0,
    headTilt: pose.headTilt ?? 0, wave: pose.wave, lift: pose.lift ?? 60, blink, light, seed, back: view.kind === "back" };
  const so: SideOpts = { mode: pose.mode === "stroll" ? "march" : "stand", phase: pose.phase ?? 0, expr: pose.expr, blink, light, seed, stride: 0.8, stomp: 0.6 };
  const key = side ? `S|${okey}|${fkey(so)}` : `F|${okey}|${fkey(fo)}`;
  let sx = 1, sy = 1;
  if (extra.squash) { sy = 1 - 0.12 * extra.squash; sx = 1 + 0.1 * extra.squash; }
  if (extra.hop) { sy *= 1 + 0.06 * extra.hop; sx *= 1 - 0.04 * extra.hop; }
  if (extra.spin) { const turn = (t * 2.2 + hh(i, 40)) % 1; sx *= Math.max(0.25, Math.abs(Math.cos(turn * Math.PI * 2))); mirror = turn % 1 > 0.25 && turn < 0.75; }
  out.places.push({ key, x, y: y + (extra.hop ?? 0) * 0.32, z, scale: sc, mirror, size: [w, h, k], geo: "body", sx, sy, roll: extra.lean ?? 0,
    draw: (p) => (side ? bodySide(p, o, so) : bodyFront(p, o, fo)) });
  if (extra.shadow !== false) blob(out, x, y, z, (pose.mode === "sit" ? 1.2 : 1) * sc * (1 - 0.3 * (extra.hop ?? 0)), 1 - 0.4 * (extra.hop ?? 0));
};
/** dancer motion: own tempo, hop + squash, optional spin; energy 0..1 (exhausted dancers barely lift) */
const dance = (t: number, i: number, energy = 1) => {
  const hz = 1.4 + 0.9 * hh(i, 30), ph = (t * hz + hh(i, 31)) % 1, s = Math.sin(ph * Math.PI * 2);
  const hop = energy * Math.max(0, Math.sin(ph * Math.PI * 4)) * (0.6 + 0.4 * hh(i, 32));
  const land = energy * Math.max(0, -Math.sin(ph * Math.PI * 4)) ** 3;
  return { phase: q(ph, 24), hop, squash: land, tilt: 6 * energy * s, spin: hh(i, 33) > 0.82 && energy > 0.6 };
};
const fxAt = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, p: V3, w: number, h: number, rot = 0, soft = false) =>
  out.fx.push({ key, cw, ch, draw, x: p[0], y: p[1], z: p[2], w, h, rot, soft });
const pop = (out: Stage, f: number, at: number, kind: "!" | "?" | "anger", p: V3, size = 0.5) => {
  const n = f - at; if (n < 0 || n > 30) return;
  const k = q(Math.min(1, n / 8), 30), fade = n > 24 ? 1 - (n - 24) / 6 : 1;
  p = [p[0], p[1] - 0.15, p[2]];
  if (fade <= 0) return;
  if (kind === "!") fxAt(out, `ex${k}`, 160, 300, (pn) => fxExclaim(pn, k), p, size * 0.55 * fade, size * fade);
  else if (kind === "?") fxAt(out, `qm${k}`, 200, 300, (pn) => fxQuestion(pn, k), p, size * 0.65 * fade, size * fade);
  else { const kk = q(0.5 + 0.5 * Math.sin(n * 0.9), 10); fxAt(out, `ang${kk}`, 240, 240, (pn) => fxAnger(pn, kk), p, size * 0.7, size * 0.7); }
};
const sweat = (out: Stage, t: number, i: number, x: number, y: number, z: number, cam: CamInfo) => {
  const u = q(((t * 1.3 + hh(i, 50)) % 1), 15), side = hh(i, 51) > 0.5 ? 1 : -1;
  fxAt(out, `sw${u}`, 200, 260, (p) => fxSweat(p, u), [x + cam.right.x * 0.3 * side, y + 2.0 - 0.15 * u, z + cam.right.z * 0.3 * side], 0.14, 0.18);
};
const notes = (out: Stage, t: number, i: number, x: number, y: number, z: number, cam: CamInfo, n = 3) => {
  for (let k = 0; k < n; k++) {
    const age = ((t * 0.8 + k / n + hh(i, 60)) % 1), pop2 = Math.min(1, age * 6) * (age > 0.8 ? (1 - age) / 0.2 : 1), kind = (k + i) % 2;
    if (pop2 < 0.05) continue;
    const sd = 0.3 + 0.6 * age;
    out.fx.push({ key: `note${kind}`, cw: 220, ch: 260, draw: (p) => fxNote(p, kind), x: x + cam.right.x * sd, y: y + 1.8 + 1.2 * age, z: z + cam.right.z * sd, w: 0.24 * pop2, h: 0.28 * pop2, rot: 0.3 * Math.sin(age * 6 + k) });
  }
};

// ---------------- crowds ----------------
/** dancers packed into a disc (the square). n dancers, centre (cx, cz), radius r; keep-out discs */
const crowd = (out: Stage, cam: CamInfo, t: number, n: number, cx: number, cz: number, r: number, energy: number, exprs: Expr[], keep: [number, number, number][] = [], first = 100) => {
  for (let j = 0; j < n; j++) {
    const i = first + j, a = hh(i, 1) * Math.PI * 2, rr = Math.sqrt(hh(i, 2)) * r, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
    if (keep.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr)) continue;
    if (cam.pos.distanceTo(tmp.set(x, 1, z)) < 3.0) continue;
    const [o, k] = townie(i), m = dance(t, i, energy * (0.7 + 0.3 * hh(i, 3)));
    guy(out, cam, t, i, o, k, x, 0, z, Math.cos(hh(i, 4) * 6.28), Math.sin(hh(i, 4) * 6.28), { mode: "dance", expr: exprs[i % exprs.length], phase: m.phase, tilt: m.tilt },
      { hop: m.hop, squash: m.squash, spin: m.spin });
    if (energy < 0.6 && i % 3 === 0 && cam.pos.distanceTo(tmp.set(x, 1, z)) < 14) sweat(out, t, i, x, 0, z, cam);
  }
};

// ---------------- scenes ----------------
const LANE_Z0 = TROFFEA_DOOR[2];
const stageTop = STAGE[1] + STAGE_H;

export const stage = (id: number, t: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] }, s = SHOTS[id - 1], sc: Scene = s.scene;
  LNAME = s.light; SUN.copy(cam.sun).normalize();
  const keepStage: [number, number, number][] = [[STAGE[0], STAGE[2], 6.2], [FOUNTAIN[0], FOUNTAIN[2], 4.2]];
  switch (sc) {
    case "hook": {   // the packed square, everyone dancing like mad
      crowd(out, cam, t, 220, 0, -4, SQ - 6, 1, ["manic", "laugh", "terrified", "manic", "exhausted"], keepStage);
      const fT = cue("stop");
      if (f >= fT - 2) pop(out, f, fT - 2, "!", [0.4, 2.7, -14], 0.7);
      guy(out, cam, t, 1, TROFFEA, "tr", 0.2, 0, -14.2, 0, -1, { mode: "dance", expr: f < fT - 2 ? "manic" : "terrified", ...(() => { const m = dance(t, 1, 1); return { phase: m.phase, tilt: m.tilt }; })() },
        { ...dance(t, 1, 1), spin: false });
      break;
    }
    case "doctor": { // the doctors' cure: point up, then burst into dancing
      const fM = cue("More");
      const [x, z] = [FOUNTAIN[0] + 4, FOUNTAIN[2] + 3.5];
      if (f < fM - 2) guy(out, cam, t, 20, DOCTOR[1], "dr1", x, 0, z, 0.3, -1, { mode: "stand", expr: "proud", prop: "point" });
      else { const m = dance(t, 20, 1); guy(out, cam, t, 20, DOCTOR[1], "dr1", x, 0, z, 0.3, -1, { mode: "dance", expr: "manic", phase: m.phase, tilt: m.tilt }, { hop: m.hop, squash: m.squash }); }
      pop(out, f, fM - 2, "!", [x + 0.2, 2.75, z], 0.6);
      crowd(out, cam, t, 40, x + 2, z + 9, 8, 1, ["laugh", "manic", "grin"], [[x, z, 1.5]], 200);
      if (f >= fM) for (let k = 0; k < 5; k++) { const kk = q(((t * 2 + k / 5) % 1), 12); fxAt(out, `spk${kk}`, 200, 200, (p) => fxSpark(p, kk), [x + (hh(k, 70) - 0.5) * 2.4, 1.2 + hh(k, 71) * 1.6, z - 0.4], 0.35, 0.35); }
      break;
    }
    case "lane": {   // Troffea's lane: steps out, starts to dance alone
      const [x, , z] = troffeaPos(t), fD = cue("dance", 0), dancing = f >= fD;
      const m = dance(t, 1, dancing ? Math.min(1, (t - fD / FPS) * 0.6 + 0.35) : 0);
      const expr: Expr = f < cue("steps") ? "neutral" : !dancing ? "smile" : f < fD + 20 ? "smile_closed" : "manic";
      guy(out, cam, t, 1, TROFFEA, "tr", x, 0, z, dancing ? 0.2 : 1, dancing ? 1 : 0.1,
        dancing ? { mode: "dance", expr, phase: m.phase, tilt: m.tilt } : { mode: f < cue("steps") ? "stand" : "stroll", expr, phase: q((t * 1.6) % 1, 24) }, dancing ? { hop: m.hop, squash: m.squash } : {});
      break;
    }
    case "feet": {   // "No music. No reason." — low on her feet, then her eerie face
      const [x, , z] = troffeaPos(t), m = dance(t, 1, 1);
      guy(out, cam, t, 1, TROFFEA, "tr", x, 0, z, 0.2, 1, { mode: "dance", expr: f < cue("keeps") ? "manic" : "exhausted", phase: m.phase, tilt: m.tilt, headTilt: 8 * Math.sin(t * 2) }, { hop: m.hop, squash: m.squash });
      for (let k = 0; k < 3; k++) { const u = q(((t * 2.5 + k / 3) % 1), 15); fxAt(out, `puff${u}`, 300, 300, (p) => fxPuff(p, u), [x + (k - 1) * 0.3, 0.15, z - 0.2], 0.6, 0.6, 0, true); }
      break;
    }
    case "neighbours": { // they stare, then laugh and point
      const [x, , z] = troffeaPos(t), m = dance(t, 1, 1), fL = cue("laugh", 0);
      guy(out, cam, t, 1, TROFFEA, "tr", x, 0, z, 0.2, 1, { mode: "dance", expr: "manic", phase: m.phase, tilt: m.tilt }, { hop: m.hop, squash: m.squash });
      const N: [number, number, number, number][] = [[4.6, z - 3, -1, 0], [4.5, z + 2.5, -1, 0], [-4.7, z + 4.5, 1, 0], [3.8, z + 6.5, -1, 0], [-4.3, z - 5, 1, 0]];
      N.forEach(([nx, nz, ndx], k) => {
        const i = 30 + k, [o, ok] = townie(i), laughing = f >= fL - 2 && k % 2 === 0;
        const expr: Expr = f < cue("stare") ? "neutral" : !laughing ? (k % 2 ? "shock" : "nervous") : "laugh";
        guy(out, cam, t, i, o, ok, nx, 0, nz, ndx, 0, { mode: "stand", expr, prop: laughing && k === 0 ? "point" : null, headTilt: laughing ? 6 * Math.sin(t * 14 + k) : 0 }, { hop: laughing ? 0.15 * Math.abs(Math.sin(t * 9 + k)) : 0 });
        if (!laughing && f >= cue("stare")) pop(out, f, cue("stare") + k * 3, "?", [nx, 2.6, nz], 0.45);
      });
      break;
    }
    case "days": {   // dancing on through days and nights, ever more exhausted
      const [x, , z] = [-1.6, 0, LANE_Z0 + 5], m = dance(t, 1, 0.55);
      guy(out, cam, t, 1, TROFFEA, "tr", x, 0, z, 0.2, 1, { mode: "dance", expr: "exhausted", phase: m.phase, tilt: m.tilt * 1.6, headTilt: -10 }, { hop: m.hop, squash: m.squash, lean: 0.05 * Math.sin(t * 2) });
      sweat(out, t, 1, x, 0, z, cam); sweat(out, t + 0.4, 2, x, 0, z, cam);
      break;
    }
    case "week": {   // 34 people dancing behind her in the lane
      const [x, , z] = [-1.6, 0, LANE_Z0 + 5], m = dance(t, 1, 0.8);
      guy(out, cam, t, 1, TROFFEA, "tr", x, 0, z, 0.2, 1, { mode: "dance", expr: "manic", phase: m.phase, tilt: m.tilt }, { hop: m.hop, squash: m.squash });
      for (let j = 0; j < 34; j++) {
        const i = 300 + j, xx = -3.8 + (j % 4) * 2.4 + (hh(i) - 0.5) * 0.8, zz = z - 2 - Math.floor(j / 4) * 2.2 - hh(i, 2) * 0.6, [o, ok] = townie(i), mm = dance(t, i, 1);
        guy(out, cam, t, i, o, ok, xx, 0, zz, 0.1, 1, { mode: "dance", expr: (["manic", "laugh", "terrified", "grin"] as Expr[])[j % 4], phase: mm.phase, tilt: mm.tilt }, { hop: mm.hop, squash: mm.squash, spin: mm.spin });
      }
      break;
    }
    case "month": crowd(out, cam, t, 400, 0, 0, SQ - 2, 0.9, ["manic", "exhausted", "laugh", "terrified", "manic"], [[FOUNTAIN[0], FOUNTAIN[2], 4.2]], 400); break;
    case "diagnosis": { // three doctors; the middle one raises the flask, "hot blood!"
      const fH = cue("hot", 0), base: V3 = [FOUNTAIN[0] + 4, 0, FOUNTAIN[2] + 3.5];
      for (let k = 0; k < 3; k++) {
        const x = base[0] + (k - 1) * 1.25, z = base[2] + (k === 1 ? -0.3 : 0.2), mid = k === 1;
        const expr: Expr = mid ? (f < fH - 2 ? "stern" : "angry") : f < fH - 2 ? "stern" : "shock";
        guy(out, cam, t, 20 + k, DOCTOR[k], `dr${k}`, x, 0, z, 0, -1, { mode: "stand", expr, prop: mid ? "flask" : null, headTilt: mid && f >= fH ? 6 * Math.sin(t * 20) : 0 },
          { hop: mid && f >= fH ? 0.2 * Math.abs(Math.sin(t * 12)) : 0 });
      }
      pop(out, f, fH - 2, "!", [base[0] - 0.1, 2.9, base[2] - 0.3], 0.7);
      if (f >= fH) for (let k = 0; k < 6; k++) { const u = q(((t * 1.5 + k / 6) % 1), 12); fxAt(out, `burst${u}`, 500, 500, (p) => fxBurst(p, u, "#ff8a4a"), [base[0] - 0.05 + (k - 2.5) * 0.12, 2.65 + u * 0.4, base[2] - 0.6], 0.35, 0.35); }
      crowd(out, cam, t, 30, base[0] + 1, base[2] + 10, 7, 0.8, ["exhausted", "manic"], [], 260);
      break;
    }
    case "cure": {   // the doctors dance it out themselves
      const base: V3 = [FOUNTAIN[0] + 4, 0, FOUNTAIN[2] + 3.5];
      for (let k = 0; k < 3; k++) {
        const m = dance(t, 20 + k, 1);
        guy(out, cam, t, 20 + k, DOCTOR[k], `dr${k}`, base[0] + (k - 1) * 1.4, 0, base[2], 0, -1, { mode: "dance", expr: (["grin", "manic", "laugh"] as Expr[])[k], prop: k === 1 ? null : null, phase: m.phase, tilt: m.tilt },
          { hop: m.hop, squash: m.squash, spin: k === 2 });
      }
      crowd(out, cam, t, 40, base[0] + 1, base[2] + 9, 8, 1, ["laugh", "manic", "grin"], [], 260);
      break;
    }
    case "council": { // the councillor reads the decree with a scroll; carpenters + stage build behind
      const fB = cue("stage", 0), fBand = cue("band", 0);
      guy(out, cam, t, 40, COUNCIL, "cn", STAGE[0] + 3.2, 0, STAGE[2] - 6.2, -0.2, -1, { mode: "stand", expr: f < fBand ? "proud" : "grin", prop: "scroll", headTilt: 4 * Math.sin(t * 3) });
      for (let k = 0; k < 2; k++) {
        const th = (t * 2.2 + k * 0.5) % 1, kk = th < 0.35 ? 0 : th < 0.45 ? 1 : 1 - (th - 0.45) / 0.55;
        guy(out, cam, t, 41 + k, MAN[3 + k], `m${3 + k}`, STAGE[0] + (k ? 2.6 : -2.8), 0, STAGE[2] - 2.9, 0, -1, { mode: "stand", expr: "stern", prop: ["hammer", q(kk, 20)] });
        if (f > fB && th > 0.35 && th < 0.45) fxAt(out, `burst${q((th - 0.35) * 10, 10)}`, 500, 500, (p) => fxBurst(p, q((th - 0.35) * 10, 10)), [STAGE[0] + (k ? 2.2 : -2.4), 0.9, STAGE[2] - 3.1], 0.5, 0.5);
      }
      if (f >= fBand) {
        const u = smooth((f - fBand) / 30);
        guy(out, cam, t, 50, PIPER, "pp", STAGE[0] - 8 + 4.5 * u, 0, STAGE[2] - 4.5, 1, -0.3, { mode: "stroll", expr: "grin", prop: "pipe", phase: q((t * 1.8) % 1, 24) });
        guy(out, cam, t, 51, DRUMMER, "dm", STAGE[0] - 9.5 + 4.5 * u, 0, STAGE[2] - 3.8, 1, -0.3, { mode: "stroll", expr: "grin", prop: "drum", phase: q((t * 1.8) % 1, 24) });
      }
      crowd(out, cam, t, 40, 0, -12, 14, 0.7, ["exhausted", "manic", "terrified"], [[STAGE[0] + 3.2, STAGE[2] - 6.2, 2]], 420);
      break;
    }
    case "band": {   // pipers, drummers, pro dancers on the stage; the square goes wild
      const y = stageTop, fD = cue("Drummers", 0), fP = cue("professional", 0);
      guy(out, cam, t, 50, PIPER, "pp", STAGE[0] - 2.6, y, STAGE[2] + 0.6, 0, -1, { mode: "stand", expr: "grin", prop: "pipe", headTilt: 8 * Math.sin(t * 7) }, { hop: 0.12 * Math.abs(Math.sin(t * 7)) });
      notes(out, t, 50, STAGE[0] - 2.6, y, STAGE[2] + 0.6, cam, 4);
      const ph = q((t * 2.1) % 1, 24);
      guy(out, cam, t, 51, DRUMMER, "dm", STAGE[0] + 2.6, y, STAGE[2] + 0.8, 0, -1, { mode: "stand", expr: f < fD ? "grin" : "manic", prop: "drum", phase: ph }, { squash: Math.max(0, Math.sin(ph * Math.PI * 4)) * 0.5 });
      for (let k = 0; k < 2; k++) {
        const m = dance(t, 60 + k, 1);
        guy(out, cam, t, 60 + k, PRO[k], `pro${k}`, STAGE[0] + (k ? 0.9 : -0.9), y, STAGE[2] - 0.6, 0, -1, { mode: "dance", expr: "grin", phase: m.phase, tilt: m.tilt }, { hop: m.hop * 1.3, squash: m.squash, spin: f >= fP && (k === 0 || f % 40 < 20) });
        if (f >= fP) { const u = q((t * 2) % 1, 12); fxAt(out, `spd${u}`, 600, 600, (p) => fxSpeed(p, u), [STAGE[0] + (k ? 0.9 : -0.9), y + 1.1, STAGE[2] - 0.7], 1.6, 1.6, 0, true); }
      }
      crowd(out, cam, t, 160, 0, -10, 20, 1, ["manic", "laugh", "grin", "terrified"], [[STAGE[0], STAGE[2], 6.2], [FOUNTAIN[0], FOUNTAIN[2], 4.2]], 600);
      break;
    }
    case "free": {   // "Luckily, the music was free!" councillor laughing, crowd cheering, sparks
      guy(out, cam, t, 40, COUNCIL, "cn", STAGE[0] + 3.2, 0, STAGE[2] - 6.2, -0.2, -1, { mode: "stand", expr: "laugh", prop: "fists", headTilt: 8 * Math.sin(t * 12) }, { hop: 0.25 * Math.abs(Math.sin(t * 8)) });
      for (let k = 0; k < 8; k++) { const kk = q(((t * 1.7 + k / 8) % 1), 12); fxAt(out, `spk${kk}`, 200, 200, (p) => fxSpark(p, kk), [STAGE[0] + 3.2 + (hh(k, 80) - 0.5) * 3, 1 + hh(k, 81) * 2.4, STAGE[2] - 6.8], 0.35, 0.35); }
      crowd(out, cam, t, 60, 0, -14, 12, 1, ["laugh", "grin", "manic"], [[STAGE[0] + 3.2, STAGE[2] - 6.2, 2]], 700);
      break;
    }
    case "worse": {  // exhausted dancers collapse; sweat everywhere; more keep coming
      for (let j = 0; j < 12; j++) {
        const i = 800 + j, x = -6 + (j % 4) * 3.6 + (hh(i) - 0.5), z = -14 + Math.floor(j / 4) * 3.4, [o, ok] = townie(i);
        if (j % 3 === 0) guy(out, cam, t, i, o, ok, x, 0, z, 0, -1, { mode: "fall", expr: "dazed", tilt: (hh(i, 3) - 0.5) * 60 });
        else { const m = dance(t, i, 0.3); guy(out, cam, t, i, o, ok, x, 0, z, 0, -1, { mode: "dance", expr: j % 2 ? "exhausted" : "cry", phase: m.phase, tilt: m.tilt * 2, headTilt: -14 }, { hop: m.hop, squash: m.squash }); sweat(out, t, i, x, 0, z, cam); }
      }
      crowd(out, cam, t, 80, 0, 4, 18, 0.5, ["exhausted", "cry", "manic"], [[STAGE[0], STAGE[2], 6.2]], 820);
      break;
    }
    case "panic": {  // more join; the council panics, bans music; the board goes up, the band stops
      const fP = cue("panicked", 0), fB = cue("banned", 0);
      const expr: Expr = f < fP - 2 ? "nervous" : f < fB - 2 ? "terrified" : "angry";
      guy(out, cam, t, 40, COUNCIL, "cn", SIGN[0] - 1.5, 0, SIGN[2] - 1.2, 0.3, -1, { mode: "stand", expr, prop: f < fB - 2 ? "fists" : "point", headTilt: f >= fP ? 8 * Math.sin(t * 18) : 0 },
        { hop: f >= fP && f < fB ? 0.3 * Math.abs(Math.sin(t * 10)) : 0 });
      pop(out, f, fP - 2, "!", [SIGN[0] - 1.5, 2.9, SIGN[2] - 1.2], 0.75);
      if (f >= fB - 2) pop(out, f, fB - 2, "anger", [SIGN[0] - 1.1, 2.8, SIGN[2] - 1.3], 0.6);
      guy(out, cam, t, 51, DRUMMER, "dm", SIGN[0] - 4.2, 0, SIGN[2] + 1.2, 0, -1, { mode: "stand", expr: f < fB ? "grin" : "shock", prop: f < fB ? "drum" : null, phase: q((t * 2) % 1, 24) });
      guy(out, cam, t, 50, PIPER, "pp", SIGN[0] - 6.0, 0, SIGN[2] + 1.6, 0, -1, { mode: "stand", expr: f < fB ? "grin" : "cry", prop: f < fB ? "pipe" : null });
      for (let j = 0; j < 10; j++) { // newcomers running in to join
        const i = 900 + j, u = ((t * 0.5 + hh(i)) % 1), x = -20 + 26 * u, z = -4 - j * 1.1, [o, ok] = townie(i), m = dance(t, i, 1);
        guy(out, cam, t, i, o, ok, x, 0, z, 1, 0, { mode: "dance", expr: "manic", phase: m.phase, tilt: m.tilt }, { hop: m.hop, squash: m.squash });
      }
      crowd(out, cam, t, 60, -2, 10, 14, 0.9, ["manic", "terrified"], [], 920);
      break;
    }
    case "stress": { // a sad, hungry, frightened town: people slumped by empty barrels
      const P: [number, number, Expr, FrontOpts["mode"]][] = [[-3, -20, "cry", "sit"], [-1.4, -21.5, "exhausted", "sit"], [0.6, -19.8, "nervous", "stand"], [2.3, -21, "pained", "sit"], [-4.4, -22.5, "terrified", "stand"]];
      P.forEach(([x, z, e, md], k) => { const i = 1000 + k, [o, ok] = townie(i); guy(out, cam, t, i, o, ok, x, 0, z, 0, -1, { mode: md, expr: e, headTilt: -8 }); });
      { const u = q((t * 0.6) % 1, 15); fxAt(out, `tear${u}`, 160, 300, (p) => fxTears(p, u), [-3.15, 1.1, -20.3], 0.14, 0.26); }
      break;
    }
    case "yawn": {   // one yawn spreads along the bench, person to person
      const f0 = cue("spreading", 0), step = Math.max(6, Math.round((cue("room", 0) - f0) / 5));
      for (let k = 0; k < 6; k++) {
        const i = 1100 + k, [o, ok] = townie(i), at = f0 + k * step, yawning = f >= at && f < at + 22;
        guy(out, cam, t, i, o, ok, BENCH[0], 0, BENCH[2] - 1 + k * 1.05, 1, 0, { mode: "sit", expr: yawning ? "yawn" : f >= at + 22 ? "exhausted" : "neutral", headTilt: yawning ? -12 : 0 });
        if (yawning) { const kk = q((f - at) / 22, 20); fxAt(out, `yawn${kk}`, 260, 200, (p) => fxYawn(p, kk), [BENCH[0] + 0.3, 2.0, BENCH[2] - 1 + k * 1.05], 0.6, 0.46, 0, true); }
      }
      break;
    }
    case "shrine": { // golden: the dancers walk up the hill to the chapel; red shoes are handed out
      for (let j = 0; j < 14; j++) {
        const i = 1200 + j, u = clamp01(0.15 + 0.06 * j + 0.08 * (t - lineStart(17) / FPS)), z = CHAPEL[2] - 6 - 52 * (1 - u) - j * 0.4, x = CHAPEL[0] + 1.2 * Math.sin(j * 1.7 + z * 0.1);
        const [o, ok] = townie(i);
        guy(out, cam, t, i, o, ok, x, hillY(x, z), z, 0, 1, { mode: "stroll", expr: j % 3 ? "exhausted" : "relief", phase: q((t * 1.1 + hh(i)) % 1, 24) });
      }
      break;
    }
    case "shoes": {  // Troffea receives the red shoes at the chapel door, in tears of relief
      const fS = cue("shoes", 0), x = CHAPEL[0] - 0.3, z = CHAPEL[2] - 5.2;
      guy(out, cam, t, 1, f < fS + 10 ? TROFFEA : TROFFEA_RED, "tr" + (f < fS + 10 ? "" : "r"), x, hillY(x, z), z, 0, -1, { mode: "stand", expr: f < fS ? "cry" : "relief", prop: f >= fS - 4 && f < fS + 30 ? "shoes" : null, headTilt: -6 });
      if (f < fS + 20) { const u = q((t * 0.7) % 1, 15); fxAt(out, `tear${u}`, 160, 300, (p) => fxTears(p, u), [x - 0.12, hillY(x, z) + 1.95, z - 0.1], 0.13, 0.24); }
      if (f >= fS && f < fS + 20) for (let k = 0; k < 6; k++) { const kk = q((f - fS) / 20, 20); fxAt(out, `spk${kk}`, 200, 200, (p) => fxSpark(p, kk, "#ffd0d0"), [x + Math.cos(k) * 0.5, hillY(x, z) + 1.3 + Math.sin(k) * 0.4, z - 0.2], 0.3, 0.3); }
      break;
    }
    case "stopped": { // she sits down; still at last
      const x = CHAPEL[0] - 0.3, z = CHAPEL[2] - 5.2, fS = cue("stopped", 0);
      guy(out, cam, t, 1, TROFFEA_RED, "trr", x, hillY(x, z), z, 0, -1, f < fS ? { mode: "dance", expr: "exhausted", ...(() => { const m = dance(t, 1, 0.15); return { phase: m.phase, tilt: m.tilt }; })() } : { mode: "sit", expr: "relief" });
      break;
    }
    case "finale": { // back in the square: the band, everyone dancing for joy, one last hop
      const y = stageTop;
      guy(out, cam, t, 50, PIPER, "pp", STAGE[0] - 2.6, y, STAGE[2] + 0.6, 0, -1, { mode: "stand", expr: "grin", prop: "pipe", headTilt: 8 * Math.sin(t * 7) }, { hop: 0.12 * Math.abs(Math.sin(t * 7)) });
      guy(out, cam, t, 51, DRUMMER, "dm", STAGE[0] + 2.6, y, STAGE[2] + 0.8, 0, -1, { mode: "stand", expr: "manic", prop: "drum", phase: q((t * 2.1) % 1, 24) });
      notes(out, t, 50, STAGE[0] - 2.6, y, STAGE[2] + 0.6, cam, 4);
      const m = dance(t, 1, 1);
      guy(out, cam, t, 1, TROFFEA_RED, "trr", STAGE[0], y, STAGE[2] - 0.8, 0, -1, { mode: "dance", expr: "laugh", phase: m.phase, tilt: m.tilt }, { hop: m.hop, squash: m.squash });
      crowd(out, cam, t, 160, 0, -10, 20, 1, ["laugh", "grin", "manic"], [[STAGE[0], STAGE[2], 6.2], [FOUNTAIN[0], FOUNTAIN[2], 4.2]], 1300);
      break;
    }
  }
  return out;
};
void bodySide;
