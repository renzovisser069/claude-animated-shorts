// The whole outback as one three.js scene: sky, red dirt, the wheat field, the farm, the dam + windmill, gum trees,
// the road, the army truck and the Lewis guns, crates and the bullet pile, the crest plinth, and the cast.
// update(id, f, camera) poses everything for shot `id` at frame f (pure function of id + f).
import * as THREE from "three";
import { Batch, boxGeo, V, lam } from "./build";
import { cloudHD, ctex } from "./paint";
import { dirtHD, roadHD, wheatGround, wheatClump, tuft, boards, corrugated, bark, crateWood, damWater } from "./outback";
import { Pen } from "./toon";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, gunsAt, GEO, GeoName, GunPose } from "./cast";
import {
  FPS, SHOTS, camAt, ShotDef, V3, FIELD, HOUSE, ROAD_Z, TRUCK_PARK, DAM, GUN_DAM, MOUND, CREST, PILE, TEN, truckArriveX, chaseX, homeX, bump,
  firing, smooth,
} from "./story";

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const dustTex = () => ctex("dustPuff", 256, 256, (g) => {
  const p = new Pen(g);
  for (const [x, y, r, c] of [[90, 160, 60, "#d8a676"], [150, 130, 70, "#e3b88c"], [175, 170, 55, "#d09a68"], [120, 110, 50, "#ecc8a2"]] as const) p.ell(x, y, r, r * 0.85, c, 0);
});

/** flat ground quad at height y over x0..x1, z0..z1, uv = world metres / tile */
const ground = (x0: number, x1: number, z0: number, z1: number, y: number, tile: number) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([x0, z1, x1, z1, x1, z0, x0, z1, x1, z0, x0, z0].map((v) => v / tile), 2));
  return g;
};
const M4 = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V(sx, sy, sz));
const beamBetween = (a: THREE.Vector3, b: THREE.Vector3, th: number) => {
  const g = new THREE.BoxGeometry(th, a.distanceTo(b), th);
  return g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1)));
};
const rnd = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

/** every lens position of the film (to keep wheat / tufts out of the lens) */
const lensSpots = () => {
  const out: THREE.Vector3[] = [];
  for (const s of SHOTS) for (let f = s.a - 6; f < s.b + 6; f += 4) out.push(V(...camAt(s.id, Math.max(0, f)).pos));
  return out;
};

// ---------------- the Lewis gun ----------------
const makeGun = (iron: THREE.Material, wood: THREE.Material, legs = true) => {
  const g = new THREE.Group(), body = new THREE.Group();
  const cyl = (r0: number, r1: number, len: number, z: number, y: number, m: THREE.Material, seg = 14) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, seg), m); c.rotation.x = Math.PI / 2; c.position.set(0, y, z); return c;
  };
  body.add(cyl(0.075, 0.075, 0.72, 0.52, 0, iron));          // cooling shroud
  body.add(cyl(0.028, 0.028, 0.34, 1.04, 0, iron, 10));      // barrel tip
  body.add(cyl(0.045, 0.045, 0.06, 1.2, 0, iron, 10));       // flash hider
  const rec = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.5), iron); rec.position.set(0, -0.01, -0.06); body.add(rec);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 24), iron); drum.position.set(0, 0.1, -0.02); body.add(drum);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.09, 12), wood); hub.position.set(0, 0.11, -0.02); body.add(hub);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.46), wood); stock.position.set(0, -0.06, -0.52); stock.rotation.x = -0.18; body.add(stock);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.06), wood); grip.position.set(0, -0.12, -0.22); grip.rotation.x = 0.3; body.add(grip);
  body.position.y = 0.48;
  g.add(body);
  if (legs) for (const s of [-1, 1]) g.add(new THREE.Mesh(beamBetween(V(0, 0.46, 0.78), V(s * 0.26, 0, 0.92), 0.03), iron));
  g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  return { g, body };
};

// ---------------- the truck (forward = +x) ----------------
const makeTruck = (paint: THREE.Material, dark: THREE.Material, tyre: THREE.Material, hubM: THREE.Material, wood: THREE.Material, glass: THREE.Material, chrome: THREE.Material) => {
  const g = new THREE.Group(), body = new THREE.Group(), wheels: THREE.Mesh[] = [];
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material, p: THREE.Object3D = body) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); p.add(b); return b;
  };
  box(-2.6, 2.5, 0.55, 0.75, -0.55, 0.55, dark);              // chassis
  box(-2.6, 0.25, 0.95, 1.1, -1.0, 1.0, wood);                // tray floor
  for (const s of [-1, 1]) box(-2.6, 0.25, 1.1, 1.5, s * 1.0 - 0.04, s * 1.0 + 0.04, wood); // side boards
  box(-2.64, -2.56, 1.1, 1.5, -1.0, 1.0, wood);               // tailboard
  box(0.3, 1.5, 0.95, 2.25, -0.9, 0.9, paint);                 // cab
  box(0.28, 1.52, 2.25, 2.33, -0.95, 0.95, dark);              // cab roof
  for (const s of [-1, 1]) box(0.55, 1.3, 1.55, 2.05, s * 0.91 - 0.01, s * 0.91 + 0.01, glass); // side windows
  box(1.51, 1.52, 1.55, 2.05, -0.7, 0.7, glass);              // windscreen
  box(1.5, 2.55, 0.9, 1.55, -0.55, 0.55, paint);               // bonnet
  box(2.55, 2.62, 0.85, 1.5, -0.5, 0.5, chrome);               // grille
  for (const s of [-1, 1]) {
    box(1.4, 2.5, 0.82, 0.95, s * 0.6, s * 1.02, paint);       // front mudguard
    box(-2.3, -1.1, 0.95, 1.0, s * 1.0, s * 1.08, dark);       // rear mudguard lip
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 14), chrome); lamp.rotation.z = Math.PI / 2; lamp.position.set(2.5, 1.62, s * 0.62); body.add(lamp);
  }
  g.add(body);
  for (const [x, z] of [[1.9, 0.95], [1.9, -0.95], [-1.7, 0.95], [-1.7, -0.95]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 20), tyre); w.rotation.x = Math.PI / 2; w.position.set(x, 0.42, z);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 8), hubM); w.add(h);
    g.add(w); wheels.push(w);
  }
  g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  return { g, body, wheels };
};

type Mats = Record<string, THREE.Material>;
export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Record<GeoName, Actor[]> = { body: [], emu: [], crest: [] };
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private guns: { g: THREE.Group; body: THREE.Group }[] = [];
  private truck: { g: THREE.Group; body: THREE.Group; wheels: THREE.Mesh[] };
  private truckGun: { g: THREE.Group; body: THREE.Group };
  private fan = new THREE.Group();
  private ten: THREE.Mesh[] = [];
  private pile!: THREE.InstancedMesh;
  private dust: { m: THREE.Mesh; mat: THREE.MeshLambertMaterial; k: number }[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor() {
    const R = this.root, M: Mats = {};
    // ---- sky + light ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 110 + (i % 4) * 34, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const spots = lensSpots();
    const nearLens = (x: number, z: number, r: number) => spots.some((p) => p.y < 4 && Math.hypot(p.x - x, p.z - z) < r);

    // ---- materials ----
    const tex = (t: THREE.Texture) => { t.anisotropy = 16; t.needsUpdate = true; return t; };
    M.dirt = lam("dirt", () => ({ map: tex(dirtHD()) }));
    M.road = lam("road", () => ({ map: tex(roadHD()) }));
    M.wheat = lam("wheatG", () => ({ map: tex(wheatGround()) }));
    M.boards = lam("boards", () => ({ map: boards("weatherboard", "#efe6cf", "#a99a80") }));
    M.verandah = lam("verandah", () => ({ map: boards("deck", "#a77c54", "#5e4330") }));
    M.iron = lam("corr", () => ({ map: corrugated() }));
    M.bark = lam("bark", () => ({ map: bark() }));
    M.crate = lam("crate", () => ({ map: crateWood() }));
    M.leaf = lam("leafA", () => ({ color: "#7e9560" }));
    M.leaf2 = lam("leafB", () => ({ color: "#6a8452" }));
    M.bush = lam("saltbush", () => ({ color: "#8fa07a" }));
    M.stone = lam("stone", () => ({ color: "#d9c9a6" }));
    M.post = lam("post", () => ({ color: "#8a6a4a" }));
    M.hill = lam("hill", () => ({ color: "#b07a4e" }));
    M.hill2 = lam("hill2", () => ({ color: "#9a8a5c" }));
    M.mound = lam("mound", () => ({ color: "#c0703c" }));
    M.mud = lam("mud", () => ({ color: "#9b6a44" }));
    M.water = lam("water", () => ({ map: damWater() }));
    M.brick = lam("chimney", () => ({ color: "#a8553a" }));
    M.dark = lam("doorDark", () => ({ color: "#4a3a3a" }));
    M.glassH = lam("glassH", () => ({ color: "#5e6f9a" }));
    M.tank = lam("tank", () => ({ map: corrugated() }));
    const phong = (c: string, s = "#8a8a8a", sh = 50) => twoTone(new THREE.MeshPhongMaterial({ color: c, specular: s, shininess: sh }), 0.15);
    M.gunIron = phong("#3b3f48"); M.gunWood = lam("gunWood", () => ({ color: "#8a5a34" }));
    M.brass = phong("#d9a63c", "#fff0b0", 60); M.copper = phong("#b8693a", "#ffd0a0", 60);
    M.paint = lam("truckPaint", () => ({ color: "#6b7a46" })); M.truckDark = lam("truckDark", () => ({ color: "#3a3d33" }));
    M.tyre = lam("tyre", () => ({ color: "#2a282e" })); M.hub = lam("hub", () => ({ color: "#b5402f" }));
    M.glass = lam("glassT", () => ({ color: "#3e4a66" })); M.chrome = phong("#c7ccd2", "#ffffff", 80);
    M.trayWood = lam("trayWood", () => ({ color: "#9a7048" }));

    // ---- ground, road, field ----
    const b = new Batch();
    b.add(ground(-1100, 1100, -1100, 1100, 0, 6), M.dirt);
    b.add(ground(-1100, 1100, ROAD_Z - 3, ROAD_Z + 3, 0.012, 6), M.road);
    b.add(ground(FIELD.x0, FIELD.x1, FIELD.z0, FIELD.z1, 0.02, 8), M.wheat);
    // distant ridges (fogged): low long ellipsoids all round
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.2, d = 480 + rnd(i, 1) * 260, w = 160 + rnd(i, 2) * 160, h = 18 + rnd(i, 3) * 34;
      const g = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      b.add(g, i % 2 ? M.hill : M.hill2, M4(Math.cos(a) * d, -2, Math.sin(a) * d, a, w, h, w * 0.45));
    }
    // fence along the near edge and the sides of the field
    const fenceRun = (x0: number, z0: number, x1: number, z1: number) => {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 3);
      for (let k = 0; k <= n; k++) { const u = k / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u; if (!nearLens(x, z, 1.2)) b.add(boxGeo(V(x - 0.06, 0, z - 0.06), V(x + 0.06, 1.15, z + 0.06)), M.post); }
      for (const y of [0.45, 0.75, 1.05]) b.add(beamBetween(V(x0, y, z0), V(x1, y, z1), 0.018), M.gunIron);
    };
    fenceRun(FIELD.x0, FIELD.z0 - 1, FIELD.x1, FIELD.z0 - 1);
    fenceRun(FIELD.x0 - 1, FIELD.z0 - 1, FIELD.x0 - 1, FIELD.z1);
    fenceRun(FIELD.x1 + 1, FIELD.z0 - 1, FIELD.x1 + 1, FIELD.z1);

    // ---- gum trees + saltbush ----
    const gum = (x: number, z: number, h: number, seed: number) => {
      if (nearLens(x, z, 4)) return;
      const tr = new THREE.CylinderGeometry(0.22 * h / 10, 0.45 * h / 10, h * 0.62, 10);
      b.add(tr, M.bark, M4(x, h * 0.31, z));
      for (let k = 0; k < 3; k++) {
        const a = seed + k * 2.1, bx = x + Math.cos(a) * h * 0.18, bz = z + Math.sin(a) * h * 0.18;
        b.add(beamBetween(V(x, h * (0.45 + 0.08 * k), z), V(bx, h * 0.78, bz), 0.16 * h / 10), M.bark);
        for (let c = 0; c < 2; c++) {
          const r = h * (0.13 + 0.05 * rnd(seed * 7 + k, c)), cx = bx + (rnd(seed, k * 3 + c) - 0.5) * h * 0.15, cz = bz + (rnd(seed, k * 5 + c) - 0.5) * h * 0.15;
          b.add(new THREE.IcosahedronGeometry(1, 1), (k + c) % 2 ? M.leaf : M.leaf2, M4(cx, h * (0.8 + 0.08 * c), cz, a, r * 1.2, r * 0.72, r));
        }
      }
    };
    const saltbush = (x: number, z: number, s: number, seed: number) => {
      if (nearLens(x, z, 1.5)) return;
      for (let c = 0; c < 3; c++) b.add(new THREE.IcosahedronGeometry(1, 1), M.bush, M4(x + (rnd(seed, c) - 0.5) * s, s * 0.35, z + (rnd(seed, c + 4) - 0.5) * s, seed, s * 0.6, s * 0.42, s * 0.55));
    };
    const TREES: [number, number, number][] = [
      [-48, 162, 13], [-14, 170, 11], [-55, 138, 12], [-60, 175, 10], [6, 178, 12],               // farm
      [-70, -44, 12], [32, -46, 11], [-104, -10, 13], [74, -6, 12], [120, -40, 11], [-30, -58, 12], [60, 150, 12], [70, 110, 10],
      [140, 66, 12], [172, 36, 11], [168, 78, 13], [128, 40, 10], [180, 58, 9],                     // dam
      [-160, -66, 12], [-138, -64, 11], [-170, -84, 10], [-128, -86, 12], [-152, -58, 13],          // crest
      [102, 52, 11], [76, 58, 12], [104, 22, 10],                                                    // mound
      [-90, 60, 12], [-100, 110, 11], [-120, 20, 12], [210, 10, 12], [230, 90, 11], [-200, 150, 12], [150, 200, 13], [-30, 260, 12], [40, 300, 13],
    ];
    TREES.forEach(([x, z, h], i) => gum(x, z, h, i + 1));
    for (let i = 0; i < 140; i++) {
      const cs: V3[] = [[0, 0, -10], [DAM[0], 0, DAM[2] - 10], [MOUND[0], 0, MOUND[2]], [CREST[0], 0, CREST[2]], [0, 0, ROAD_Z], [-30, 0, 140]];
      const c = cs[i % cs.length], a = rnd(i, 7) * Math.PI * 2, r = 6 + rnd(i, 8) * 40, x = c[0] + Math.cos(a) * r, z = c[2] + Math.sin(a) * r;
      const inField = x > FIELD.x0 - 2 && x < FIELD.x1 + 2 && z > FIELD.z0 - 2 && z < FIELD.z1 + 2;
      if (!inField && Math.abs(z - ROAD_Z) > 4.5) saltbush(x, z, 0.8 + rnd(i, 9) * 0.9, i);
    }
    // ambush cover in front of the dam gun
    for (const [ox, oz, s] of [[-2.6, 3.4, 0.9], [-1.2, 3.9, 0.7], [2.2, 3.6, 0.9], [3.6, 3.0, 0.8]] as const) {
      for (let c = 0; c < 3; c++) b.add(new THREE.IcosahedronGeometry(1, 1), M.bush, M4(GUN_DAM[0] + ox + (rnd(c, ox) - 0.5) * s, s * 0.35, GUN_DAM[2] + oz + (rnd(c, oz) - 0.5) * s, c, s * 0.6, s * 0.45, s * 0.55));
    }

    // ---- the farmhouse (verandah faces -z) ----
    {
      const [hx, , hz] = HOUSE, x0 = hx - 6, x1 = hx + 6, zf = hz - 2, zb = hz + 6, y0 = 0.45, ye = 3.4;
      b.add(boxGeo(V(x0, y0, zf), V(x1, ye, zb), 2), M.boards);
      for (const [px, pz] of [[x0, zf], [x1, zf], [x0, zb], [x1, zb], [hx, zf], [hx, zb]]) b.add(boxGeo(V(px - 0.12, 0, pz - 0.12), V(px + 0.12, y0, pz + 0.12)), M.post);
      // gable roof along x
      const zr = (zf + zb) / 2, yr = 5.2, o = 0.5;
      const slope = (za: number, ya: number, zz: number) => {
        const g = new THREE.BufferGeometry(), a = [x0 - o, ya, za], c = [x1 + o, ya, za], d = [x1 + o, yr, zz], e = [x0 - o, yr, zz];
        g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...c, ...d, ...a, ...d, ...e], 3));
        g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 6.5, 0, 6.5, 1.6, 0, 0, 6.5, 1.6, 0, 1.6], 2));
        g.computeVertexNormals(); return g;
      };
      b.add(slope(zf - o, ye - 0.2, zr), M.iron); b.add(slope(zb + o, ye - 0.2, zr), M.iron);
      for (const xx of [x0, x1]) {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute([xx, ye, zf, xx, ye, zb, xx, yr - 0.05, zr], 3));
        g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 4, 0, 2, 1], 2)); g.computeVertexNormals();
        if (xx === x1) { const p = g.attributes.position.array as Float32Array; [p[3], p[4], p[5], p[0], p[1], p[2]] = [p[0], p[1], p[2], p[3], p[4], p[5]]; g.computeVertexNormals(); }
        b.add(g, M.boards);
      }
      b.add(boxGeo(V(hx + 3.5, 3.0, hz + 2), V(hx + 4.3, 6.4, hz + 2.8)), M.brick);
      // verandah: deck, posts, skillion roof
      b.add(boxGeo(V(x0 - 0.3, 0.33, zf - 3.6), V(x1 + 0.3, y0, zf), 2), M.verandah);
      for (const px of [x0 - 0.1, hx - 3.0, hx + 3.0, x1 + 0.1]) b.add(boxGeo(V(px - 0.07, y0, zf - 3.5), V(px + 0.07, 2.75, zf - 3.36)), M.post);
      const vr = new THREE.BufferGeometry(), A = [x0 - 0.4, 3.25, zf], B2 = [x1 + 0.4, 3.25, zf], C = [x1 + 0.4, 2.75, zf - 3.8], D = [x0 - 0.4, 2.75, zf - 3.8];
      vr.setAttribute("position", new THREE.Float32BufferAttribute([...D, ...C, ...B2, ...D, ...B2, ...A], 3));
      vr.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 6.6, 0, 6.6, 1.9, 0, 0, 6.6, 1.9, 0, 1.9], 2)); vr.computeVertexNormals();
      b.add(vr, M.iron);
      // door, windows
      b.add(boxGeo(V(hx - 0.5, y0, zf - 0.05), V(hx + 0.5, y0 + 2.1, zf)), M.dark);
      for (const wx of [hx - 3.6, hx + 3.6]) { b.add(boxGeo(V(wx - 0.75, 1.3, zf - 0.06), V(wx + 0.75, 2.6, zf)), M.post); b.add(boxGeo(V(wx - 0.6, 1.42, zf - 0.08), V(wx + 0.6, 2.48, zf - 0.02)), M.glassH); }
      // water tank on a stand
      const tank = new THREE.CylinderGeometry(1.4, 1.4, 2.4, 24);
      b.add(tank, M.tank, M4(x1 + 2.2, 1.0 + 1.2, zf + 1.2));
      b.add(new THREE.ConeGeometry(1.5, 0.4, 24), M.iron, M4(x1 + 2.2, 3.6, zf + 1.2));
      b.add(boxGeo(V(x1 + 0.9, 0, zf - 0.1), V(x1 + 3.5, 1.0, zf + 2.5)), M.post);
    }
    // ---- the dam + windmill ----
    {
      const [dx, , dz] = DAM;
      const mud = new THREE.RingGeometry(11.5, 15.5, 48); mud.rotateX(-Math.PI / 2);
      b.add(mud, M.mud, M4(dx, 0.015, dz));
      const wat = new THREE.CircleGeometry(11.7, 48); wat.rotateX(-Math.PI / 2);
      b.add(wat, M.water, M4(dx, 0.03, dz));
      const wx = dx + 12, wz = dz + 10, top = 9;
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add(beamBetween(V(wx + sx * 1.3, 0, wz + sz * 1.3), V(wx + sx * 0.3, top, wz + sz * 0.3), 0.09), M.gunIron);
      for (let k = 1; k < 4; k++) {
        const y = (top * k) / 4, w = 1.3 - (1.0 * k) / 4;
        for (const [a, c] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) b.add(beamBetween(V(wx + a[0] * w, y, wz + a[1] * w), V(wx + c[0] * w, y, wz + c[1] * w), 0.06), M.gunIron);
      }
      b.add(boxGeo(V(wx - 0.4, top, wz - 0.4), V(wx + 0.4, top + 0.5, wz + 0.4)), M.gunIron);
      b.add(boxGeo(V(wx - 0.05, top + 0.1, wz + 0.4), V(wx + 0.05, top + 0.9, wz + 2.6)), M.iron);
      for (let k = 0; k < 18; k++) {
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.7, 0.03), M.iron);
        const a = (k / 18) * Math.PI * 2; bl.position.set(Math.sin(a) * 1.05, Math.cos(a) * 1.05, 0); bl.rotation.z = -a; this.fan.add(bl);
      }
      const hubm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 12), M.gunIron); hubm.rotation.x = Math.PI / 2; this.fan.add(hubm);
      this.fan.position.set(wx, top + 0.3, wz - 0.55); this.fan.traverse((o) => { o.castShadow = true; }); R.add(this.fan);
      b.add(boxGeo(V(wx - 3, 0, wz - 4.5), V(wx + 1, 0.55, wz - 3.7)), M.iron); // trough
    }
    // ---- termite mound, crest plinth ----
    {
      const [mx, , mz] = MOUND;
      b.add(new THREE.CylinderGeometry(0.4, 1.5, 1.55, 14, 3), M.mound, M4(mx, 0.775, mz));
      for (let k = 0; k < 5; k++) b.add(new THREE.IcosahedronGeometry(1, 0), M.mound, M4(mx + (rnd(k, 1) - 0.5) * 1.6, 0.3 + rnd(k, 2) * 0.6, mz + (rnd(k, 3) - 0.5) * 1.6, k, 0.45, 0.6, 0.45));
      const [cx, , cz] = CREST;
      b.add(boxGeo(V(cx - 2.1, 0, cz - 0.75), V(cx + 2.1, 0.8, cz + 0.75), 1), M.stone);
      b.add(boxGeo(V(cx - 2.25, 0.8, cz - 0.85), V(cx + 2.25, 0.95, cz + 0.85), 1), M.stone);
      b.add(boxGeo(V(cx - 2.4, 0, cz - 1.0), V(cx + 2.4, 0.12, cz + 1.0), 1), M.stone);
    }
    // ---- crates: the army's stack, the field crates, the ten-bullet crate; the pile of spent cartridges ----
    {
      const crate = (x: number, y: number, z: number, ry = 0) => b.add(boxGeo(V(-0.4, 0, -0.25), V(0.4, 0.5, 0.25), 0), M.crate, M4(x, y, z, ry));
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 4 - (i === 2 ? 1 : 0); k++) crate(-6.6 + i * 0.84, k * 0.5, -29.6 + j * 0.54, (rnd(i * 9 + j, k) - 0.5) * 0.08);
      
      crate(TEN[0] + 0.45, 0, TEN[2] + 0.1, 0);
      const [px, , pz] = PILE;
      for (let i = 0; i < 10; i++) crate(px - 3.2 + rnd(i, 3) * 6.4, 0, pz + 1.6 + rnd(i, 4) * 1.4, rnd(i, 5) * 3);
      // the pile: ~5000 instanced cartridges in a cone
      const cart = new THREE.CylinderGeometry(0.03, 0.03, 0.16, 6); cart.rotateX(Math.PI / 2);
      const N = 5000, im = new THREE.InstancedMesh(cart, M.brass, N), q = new THREE.Quaternion(), e = new THREE.Euler();
      for (let i = 0; i < N; i++) {
        const a = rnd(i, 11) * Math.PI * 2, r = Math.sqrt(rnd(i, 12)) * 2.4, h = 1.7 * (1 - r / 2.4) * (0.8 + 0.2 * rnd(i, 13));
        e.set(rnd(i, 14) * 6, rnd(i, 15) * 6, rnd(i, 16) * 6); q.setFromEuler(e);
        im.setMatrixAt(i, this.m4.compose(V(px + Math.cos(a) * r, h * rnd(i, 17) ** 0.25, pz + Math.sin(a) * r), q, V(1, 1, 1)));
      }
      im.castShadow = true; im.receiveShadow = true; R.add(im); this.pile = im;
      // the ten bullets: brass case + copper tip, standing in a row on the crate
      for (let i = 0; i < 10; i++) {
        const gb = new THREE.Group();
        const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 12), M.brass); c1.position.y = 0.06;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 12), M.copper); c2.position.y = 0.15;
        gb.add(c1, c2); gb.position.set(TEN[0] + 0.12 + i * 0.065, 0.5, TEN[2] + 0.02); gb.traverse((o) => { o.castShadow = true; });
        this.ten.push(gb as unknown as THREE.Mesh); R.add(gb);
      }
    }
    b.build(R);

    // ---- wheat clumps + dry tufts (instanced alpha cards, lit like the ground, no ink) ----
    const crossCard = (w: number, h: number) => {
      const p1 = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), p2 = p1.clone().rotateY(Math.PI / 2);
      const g = new THREE.BufferGeometry();
      const pos = [...(p1.toNonIndexed().attributes.position.array as Float32Array), ...(p2.toNonIndexed().attributes.position.array as Float32Array)];
      const uv = [...(p1.toNonIndexed().attributes.uv.array as Float32Array), ...(p2.toNonIndexed().attributes.uv.array as Float32Array)];
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(Array(pos.length / 3).fill([0, 1, 0]).flat(), 3));
      return g;
    };
    const cardMat = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return twoTone(new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.45, side: THREE.DoubleSide })); };
    {
      const pts: number[] = [];
      for (let i = 0; i < 60000 && pts.length < 3 * 26000; i++) {
        const x = FIELD.x0 + 0.4 + rnd(i, 31) * (FIELD.x1 - FIELD.x0 - 0.8), z = FIELD.z0 + 0.4 + rnd(i, 32) * (FIELD.z1 - FIELD.z0 - 0.8);
        if (nearLens(x, z, 2.4)) continue;
        // denser close to where the lens looks, thinner far away (the ground texture carries the far field)
        const near = spots.some((p) => p.y < 4 && Math.hypot(p.x - x, p.z - z) < 30);
        if (!near && rnd(i, 33) > 0.25) continue;
        pts.push(x, z, rnd(i, 34));
      }
      const n = pts.length / 3, im = new THREE.InstancedMesh(crossCard(0.75, 0.92), cardMat(wheatClump()), n), q = new THREE.Quaternion();
      for (let i = 0; i < n; i++) {
        q.setFromAxisAngle(V(0, 1, 0), pts[i * 3 + 2] * Math.PI);
        const s = 0.85 + 0.3 * rnd(i, 35);
        im.setMatrixAt(i, this.m4.compose(V(pts[i * 3], 0, pts[i * 3 + 1]), q, V(s, s, s)));
      }
      im.receiveShadow = true; im.layers.set(NOINK); im.frustumCulled = false; R.add(im);
    }
    {
      const pts: number[] = [];
      const cs: [number, number, number][] = [[0, -6, 22], [DAM[0], DAM[2] - 12, 30], [MOUND[0], MOUND[2], 22], [CREST[0], CREST[2] - 4, 16], [10, ROAD_Z, 40], [-30, 140, 18], [TEN[0], TEN[2], 8], [-34, ROAD_Z - 8, 22]];
      for (let i = 0; i < 9000; i++) {
        const c = cs[i % cs.length], a = rnd(i, 41) * Math.PI * 2, r = Math.sqrt(rnd(i, 42)) * c[2], x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r;
        const inField = x > FIELD.x0 - 1 && x < FIELD.x1 + 1 && z > FIELD.z0 - 1.5 && z < FIELD.z1 + 1;
        if (inField || Math.abs(z - ROAD_Z) < 3.2 || nearLens(x, z, 1.6) || Math.hypot(x - DAM[0], z - DAM[2]) < 15.5) continue;
        if (Math.hypot(x - CREST[0], z - CREST[2]) < 2.6 || Math.hypot(x - MOUND[0], z - MOUND[2]) < 1.6) continue;
        pts.push(x, z, rnd(i, 43));
      }
      const n = pts.length / 3, im = new THREE.InstancedMesh(crossCard(0.6, 0.32), cardMat(tuft()), n), q = new THREE.Quaternion();
      for (let i = 0; i < n; i++) {
        q.setFromAxisAngle(V(0, 1, 0), pts[i * 3 + 2] * Math.PI);
        const s = 0.7 + 0.7 * rnd(i, 44);
        im.setMatrixAt(i, this.m4.compose(V(pts[i * 3], 0, pts[i * 3 + 1]), q, V(s, s, s)));
      }
      im.receiveShadow = true; im.layers.set(NOINK); im.frustumCulled = false; R.add(im);
    }

    // ---- guns + truck ----
    for (let i = 0; i < 2; i++) { const g = makeGun(M.gunIron, M.gunWood); g.g.visible = false; this.guns.push(g); R.add(g.g); }
    this.truck = makeTruck(M.paint, M.truckDark, M.tyre, M.hub, M.trayWood, M.glass, M.chrome);
    R.add(this.truck.g);
    this.truckGun = makeGun(M.gunIron, M.gunWood, false);
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.45, 10), M.gunIron); mount.position.set(0, 0.24, 0); mount.castShadow = true;
    this.truckGun.g.add(mount);
    this.truckGun.g.position.set(-0.6, 1.1, 0); this.truckGun.g.rotation.y = Math.PI; // points -z (toward the near verge)
    this.truck.body.add(this.truckGun.g);
    // road dust behind the moving truck
    const dt = dustTex();
    for (let k = 0; k < 10; k++) {
      const mat = new THREE.MeshBasicMaterial({ map: dt, transparent: true, depthWrite: false, color: new THREE.Color(0.95, 0.9, 0.85) }) as unknown as THREE.MeshLambertMaterial;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.layers.set(NOINK); m.visible = false;
      this.dust.push({ m, mat, k: k / 10 }); R.add(m);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(geo: GeoName, i: number) { const l = this.actors[geo]; while (l.length <= i) l.push(new Actor(this.root, GEO[geo])); return l[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  private poseGun(g: { g: THREE.Group; body: THREE.Group }, p: GunPose | undefined) {
    g.g.visible = !!p;
    if (!p) return;
    g.g.position.set(...p.pos); g.g.rotation.set(0, p.yaw, 0);
    g.body.rotation.x = p.pitch ?? 0;
    g.body.position.z = -(p.recoil ?? 0);
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.1; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar * 1.6;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i];
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4];
    }
    // ---- props ----
    this.fan.rotation.z = -t * 2.2;
    const guns = gunsAt(id, f);
    this.guns.forEach((g, i) => this.poseGun(g, guns[i]));
    this.poseTruck(id, f);
    this.pile.visible = id >= 21; this.pile.scale.setScalar(id === 21 ? 0.35 + 0.25 * smooth((f - 1694) / 96) : 1); this.pile.position.set(PILE[0] * (1 - this.pile.scale.x), 0, PILE[2] * (1 - this.pile.scale.x));
    this.ten.forEach((m, i) => { const on = id !== 23 || f >= 1880 + i * 2; m.visible = on; m.scale.setScalar(on && id === 23 ? Math.min(1, (f - 1880 - i * 2 + 1) / 3) : 1); });
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, f, { pos: cam.position, right, sun: sunDir });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const count: Record<GeoName, number> = { body: 0, emu: 0, crest: 0 };
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1, geo = p.geo ?? "body";
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 2.5 * sc2))) continue;
      const a = this.actor(geo, count[geo]++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (const geo of Object.keys(this.actors) as GeoName[]) for (let i = count[geo]; i < this.actors[geo].length; i++) this.actors[geo][i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const ef = this.fx(fi++);
      ef.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      ef.use(!!p.soft);
      ef.mesh.visible = true;
      ef.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) ef.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { ef.mesh.quaternion.copy(cam.quaternion); ef.mesh.rotateZ(p.rot ?? 0); }
      ef.mesh.scale.set(p.w, p.h, 1);
      fused.push(ef);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const ef of fused) ef.bind();
    // road dust follows the truck when it drives
    const driving = id === 14 || id === 15 || (id === 7 && f < 450);
    for (const d of this.dust) {
      d.m.visible = driving;
      if (!driving) continue;
      const u = (t * 0.9 + d.k) % 1, back = this.truck.g.rotation.y ? 1 : -1, sz = 1.2 + u * 3.5;
      const vx = id === 7 ? 0.3 : 1;
      d.m.position.set(this.truck.g.position.x + back * (2.8 + u * 7 * vx), 0.5 + u * 1.6, ROAD_Z + (d.k - 0.5) * 2.2 + u * 0.8);
      d.m.scale.set(sz, sz, 1); d.m.quaternion.copy(cam.quaternion);
      d.mat.opacity = 0.75 * (1 - u) ** 1.3;
    }
    return focus;
  }

  private poseTruck(id: number, f: number) {
    const T = this.truck;
    let x = TRUCK_PARK, yaw = 0, b: V3 = [0, 0, 0], gun = true, dist = 0;
    if (id <= 7) { gun = false; if (id === 7) { x = truckArriveX(f); dist = x; } }
    else if (id < 13) gun = false;
    else if (id === 13) gun = f >= 946;
    else if (id === 14) { x = chaseX(f); b = bump(f); dist = x; }
    else if (id === 15) { x = homeX(f); yaw = Math.PI; b = bump(f, 0.6); dist = -x; }
    T.g.position.set(x, 0, ROAD_Z); T.g.rotation.set(0, yaw, 0);
    T.body.position.y = b[0]; T.body.rotation.set(b[2], 0, b[1]);
    for (const w of T.wheels) w.rotation.y = dist / 0.42;
    this.truckGun.g.visible = gun;
    // the truck gun swings about on the bumps (shot 14) and recoils when it fires
    this.truckGun.g.rotation.y = Math.PI + (id === 14 ? 0.25 * Math.sin(f * 0.37) + 0.15 * Math.sin(f * 0.91) : 0);
    this.truckGun.body.rotation.x = id === 14 ? 0.12 * Math.sin(f * 0.53) : 0;
    this.truckGun.body.position.z = id === 14 && firing(f) ? -0.04 : 0;
    void smooth;
  }
}
