// Strasbourg, July 1518, as one three.js scene: sky, cobbled square ringed by half-timbered houses, Troffea's lane,
// the red-sandstone cathedral, the wooden stage with bunting, a fountain, barrels and carts, the decree board, and the
// shrine hill with its chapel. update(id, f, camera) poses everything for shot `id` at frame f (pure function of id+f).
import * as THREE from "three";
import { Batch, boxGeo, V, lam, house, setSight, Ray, quad, tri } from "./build";
import { cloudHD, ctex, cobbleHD, grassHD, planksHD, beamHD, stoneHD, roofHD } from "./paint";
import { Pen } from "./toon";
import { fxNoMusic } from "./fxplus";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, GEO, GeoName } from "./cast";
import { FPS, SHOTS, camAt, ShotDef } from "./story";
import { SQ, STAGE, STAGE_H, FOUNTAIN, SIGN, TROFFEA_DOOR, CATHEDRAL, HILL, HILL_H, CHAPEL } from "./places";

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
/** cathedral west front: red sandstone courses, a rose window, three pointed portals, tracery */
const cathedralTex = () => ctex("cathedralFront", 1024, 1536, (g) => {
  g.fillStyle = "#c97a62"; g.fillRect(0, 0, 1024, 1536);
  for (let y = 0; y < 1536; y += 24) { g.fillStyle = y % 48 ? "rgba(120,50,40,0.10)" : "rgba(255,220,200,0.06)"; g.fillRect(0, y, 1024, 12); }
  g.strokeStyle = "rgba(90,40,35,0.55)"; g.lineWidth = 6;
  for (let x = 60; x < 1024; x += 150) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1536); g.stroke(); }
  // rose window
  g.fillStyle = "#3a4a86"; g.beginPath(); g.arc(512, 560, 210, 0, 7); g.fill();
  g.strokeStyle = "#e6b9a0"; g.lineWidth = 14; g.beginPath(); g.arc(512, 560, 210, 0, 7); g.stroke();
  for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; g.lineWidth = 8; g.beginPath(); g.moveTo(512, 560); g.lineTo(512 + Math.cos(a) * 210, 560 + Math.sin(a) * 210); g.stroke(); }
  g.fillStyle = "#e9b85a"; g.beginPath(); g.arc(512, 560, 46, 0, 7); g.fill();
  // portals + upper lancets
  const arch = (cx: number, w: number, y0: number, y1: number, fill: string) => {
    g.fillStyle = fill; g.beginPath(); g.moveTo(cx - w, y1); g.lineTo(cx - w, y0 + w); g.quadraticCurveTo(cx - w, y0, cx, y0 - w * 0.6);
    g.quadraticCurveTo(cx + w, y0, cx + w, y0 + w); g.lineTo(cx + w, y1); g.closePath(); g.fill(); g.strokeStyle = "#f0c4ac"; g.lineWidth = 8; g.stroke();
  };
  arch(512, 120, 1120, 1536, "#3b2a33"); arch(220, 80, 1220, 1536, "#3b2a33"); arch(804, 80, 1220, 1536, "#3b2a33");
  for (const cx of [150, 290, 734, 874]) arch(cx, 40, 420, 820, "#3a4a86");
  for (const cx of [380, 512, 644]) arch(cx, 40, 880, 1040, "#3a4a86");
});
/** guild / council banner: two colour fields + a white bend (Strasbourg's own arms are red bend on white; ours is a plain look-alike-free pennant) */
const pennantCols = ["#d23b3b", "#f3d35a", "#3f6fb5", "#f7f1e1", "#2f8a4f", "#c96a2c"];
const signTex = () => ctex("noMusicBoard", 400, 400, (g) => fxNoMusic(new Pen(g)));

const sightLines = (): Ray[] => {
  const out: Ray[] = [];
  for (const s of SHOTS) for (let f = s.a - 8; f < s.b + 8; f += 2) {
    const c = camAt(s.id, Math.max(0, f)), o = V(...c.pos), look = V(...c.look);
    const fw = look.clone().sub(o), len = Math.min(fw.length() * 0.7, 14); // only what stands right in front of the lens, never the subject itself
    fw.normalize();
    const rt = fw.clone().cross(V(0, 1, 0)).normalize(), up = rt.clone().cross(fw);
    const ty = Math.tan((c.fov * Math.PI) / 360), tx = ty * (9 / 16);
    for (const [sx, sy] of [[0, 0], [-0.6, 0], [0.6, 0], [0, 0.6], [0, -0.4]])
      out.push({ o, d: fw.clone().addScaledVector(rt, sx * tx).addScaledVector(up, sy * ty), len, core: sx === 0 && sy === 0 });
  }
  return out;
};
const flatQuad = (x0: number, x1: number, z0: number, z1: number, y: number, tile: number) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([x0, z1, x1, z1, x1, z0, x0, z1, x1, z0, x0, z0].map((v) => v / tile), 2));
  return g;
};
const M4 = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V(sx, sy, sz));
const rnd = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Record<GeoName, Actor[]> = { body: [], wide: [] };
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private bunting: THREE.InstancedMesh;
  private buntingBase: { a: THREE.Vector3; b: THREE.Vector3; n: number }[] = [];
  private stageGrp = new THREE.Group();
  private board = new THREE.Group();
  private water: THREE.Mesh;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor() {
    const R = this.root;
    // ---- sky + light (same rig as the bridge / emu shorts) ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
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
    // ---- materials ----
    const tex = (t: THREE.Texture) => { t.anisotropy = 16; t.needsUpdate = true; return t; };
    const cob = lam("cobble", () => ({ map: tex(cobbleHD()) })), grassM = lam("grass", () => ({ map: tex(grassHD()) }));
    const plank = lam("plank", () => ({ map: tex(planksHD()) })), beamM = lam("beam", () => ({ map: tex(beamHD()) }));
    const stoneM = lam("stone", () => ({ map: stoneHD("plagueStone", ["#d8c7a8", "#cdbb9b", "#e2d3b5", "#c4b08e"], "#9c8a6c") }));
    const sand = lam("sandstone", () => ({ color: "#c47862" })), sandDark = lam("sandstoneDark", () => ({ color: "#a85f4c" }));
    const front = lam("cathedralFront", () => ({ map: cathedralTex() }));
    const roofM = lam("chapelRoof", () => ({ map: roofHD("#a85a48"), side: THREE.DoubleSide }));
    const wood = lam("barrelWood", () => ({ color: "#9a6a40" })), iron = twoTone(new THREE.MeshPhongMaterial({ color: "#3d414c", specular: "#8a8a8a", shininess: 40 }), 0.15);
    const waterM = lam("fountainWater", () => ({ color: "#5fb2d6" })), leaf = lam("leafTown", () => ({ color: "#5f9a4a" })), leaf2 = lam("leafTown2", () => ({ color: "#4f8a42" }));
    const plaster = lam("chapelWall", () => ({ color: "#efe3c8" }));
    const b = new Batch();
    // ground: cobbles in town, meadow outside
    b.add(flatQuad(-160, 160, -160, 160, 0, 3), cob);
    for (const [x0, x1, z0, z1] of [[-1100, -160, -1100, 1100], [160, 1100, -1100, 1100], [-160, 160, 160, 1100], [-160, 160, -1100, -160]] as const) b.add(flatQuad(x0, x1, z0, z1, 0, 6), grassM);
    // ---- the shrine hill + chapel (far west) ----
    {
      const [hx, , hz] = HILL;
      b.add(new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), grassM, M4(hx, -0.5, hz, 0, 95, HILL_H + 0.5, 95));
      const [cx, cy, cz] = CHAPEL;
      b.add(boxGeo(V(cx - 2.2, cy - 2, cz - 3), V(cx + 2.2, cy + 3.6, cz + 3), 2), plaster);
      b.add(tri(V(cx - 2.2, cy + 3.6, cz - 3), V(cx + 2.2, cy + 3.6, cz - 3), V(cx, cy + 5.8, cz - 3)), plaster);
      b.add(tri(V(cx + 2.2, cy + 3.6, cz + 3), V(cx - 2.2, cy + 3.6, cz + 3), V(cx, cy + 5.8, cz + 3)), plaster);
      for (const s of [-1, 1]) b.add(quad(V(cx + s * 2.6, cy + 3.3, cz + (s < 0 ? 3.4 : -3.4)), V(cx + s * 2.6, cy + 3.3, cz + (s < 0 ? -3.4 : 3.4)), V(cx, cy + 5.9, cz + (s < 0 ? -3.4 : 3.4)), V(cx, cy + 5.9, cz + (s < 0 ? 3.4 : -3.4)), 2, 1), roofM);
      b.add(boxGeo(V(cx - 0.8, cy - 2, cz - 3.05), V(cx + 0.8, cy + 1.6, cz - 3.0)), lam("doorDark", () => ({ color: "#4a3a3a" })));
      b.add(boxGeo(V(cx - 0.12, cy + 5.6, cz - 3.1), V(cx + 0.12, cy + 7.2, cz - 2.9)), beamM);
      b.add(boxGeo(V(cx - 0.6, cy + 6.6, cz - 3.1), V(cx + 0.6, cy + 6.84, cz - 2.9)), beamM);
      for (let i = 0; i < 14; i++) { // trees on the hillside
        const a = (i / 14) * Math.PI * 2 + 0.3, r = 22 + rnd(i, 1) * 50, x = hx + Math.cos(a) * r, z = hz + Math.sin(a) * r;
        const y = HILL_H * Math.sqrt(Math.max(0, 1 - (r / 95) ** 2)) - 0.5, h = 7 + rnd(i, 2) * 4;
        if (z < hz - 10 && Math.abs(x - hx) < 18) continue; // keep the path in front of the chapel clear
        b.add(new THREE.CylinderGeometry(0.25, 0.4, h * 0.5, 8), beamM, M4(x, y + h * 0.25, z));
        b.add(new THREE.IcosahedronGeometry(1, 1), i % 2 ? leaf : leaf2, M4(x, y + h * 0.72, z, a, h * 0.34, h * 0.3, h * 0.34));
      }
    }
    // ---- the cathedral (west front faces -z) ----
    {
      const [cx, , cz] = CATHEDRAL, w = 34, h = 42, d = 70;
      b.add(boxGeo(V(cx - w / 2, 0, cz), V(cx + w / 2, h, cz + d), 4), sand);
      b.add(quad(V(cx - w / 2, 0, cz - 0.05), V(cx + w / 2, 0, cz - 0.05), V(cx + w / 2, h, cz - 0.05), V(cx - w / 2, h, cz - 0.05)), front);
      // nave roof
      b.add(quad(V(cx - w / 2 - 0.5, h, cz), V(cx - w / 2 - 0.5, h, cz + d), V(cx, h + 14, cz + d), V(cx, h + 14, cz), 6, 4), lam("roofCath", () => ({ map: roofHD("#8f97a8", true), side: THREE.DoubleSide })));
      b.add(quad(V(cx + w / 2 + 0.5, h, cz + d), V(cx + w / 2 + 0.5, h, cz), V(cx, h + 14, cz), V(cx, h + 14, cz + d), 6, 4), lam("roofCath", () => ({ map: roofHD("#8f97a8", true), side: THREE.DoubleSide })));
      // the single north tower + octagon + spire (Strasbourg's one-spire silhouette), buttresses
      const tx = cx - w / 2 + 7;
      b.add(boxGeo(V(tx - 7, h, cz - 0.5), V(tx + 7, h + 24, cz + 12), 4), sand);
      b.add(new THREE.CylinderGeometry(5.2, 5.6, 16, 8), sandDark, M4(tx, h + 24 + 8, cz + 5.7, Math.PI / 8));
      b.add(new THREE.ConeGeometry(5.0, 42, 8), sand, M4(tx, h + 40 + 21, cz + 5.7, Math.PI / 8));
      for (let k = 0; k < 4; k++) b.add(new THREE.ConeGeometry(1.0, 8, 6), sandDark, M4(tx + (k % 2 ? 6 : -6), h + 28, cz + 5.7 + (k < 2 ? -5 : 5)));
      for (const bx of [-w / 2, -w / 6, w / 6, w / 2]) b.add(boxGeo(V(cx + bx - 1.2, 0, cz - 2.2), V(cx + bx + 1.2, h * 0.9, cz)), sandDark);
    }
    // ---- houses round the square (fronts face the square) + along Troffea's lane ----
    setSight(sightLines());
    const rowAlong = (x0: number, x1: number, z: number, yaw: number, seed: number, across = false) => {
      let x = x0, k = 0;
      while (x < x1) {
        const w = [7, 8, 9][Math.floor(rnd(seed + k, 3) * 3)], h = [8.4, 9.8, 11.2][Math.floor(rnd(seed + k, 4) * 3)];
        const c = x + w / 2;
        if (across) house(b, z, c, yaw, w, 8, h, Math.floor(rnd(seed + k, 5) * 8)); else house(b, c, z, yaw, w, 8, h, Math.floor(rnd(seed + k, 5) * 8));
        x += w + 0.2; k++;
      }
    };
    rowAlong(-60, 60, SQ + 4, Math.PI, 11);              // north side, facing -z
    rowAlong(-60, -5.5, -SQ - 4, 0, 23); rowAlong(5.5, 60, -SQ - 4, 0, 37); // south side, gap for the lane
    rowAlong(-SQ + 2, SQ - 2, -SQ - 4, Math.PI / 2, 41, true);  // west side (x = -SQ - 4), facing +x
    rowAlong(-SQ + 2, SQ - 2, SQ + 4, -Math.PI / 2, 53, true);  // east side, facing -x
    for (let z = -SQ - 12; z > -120; z -= 8.6) {                 // the lane: west row faces +x, east row faces -x
      house(b, -9.5, z, Math.PI / 2, 8.4, 8, [8.4, 9.8, 11.2][Math.floor(rnd(z, 6) * 3)], Math.floor(rnd(z, 7) * 8));
      house(b, 9.5, z, -Math.PI / 2, 8.4, 8, [8.4, 9.8, 11.2][Math.floor(rnd(z, 8) * 3)], Math.floor(rnd(z, 9) * 8));
    }
    // ---- fountain ----
    {
      const [fx, , fz] = FOUNTAIN;
      b.add(new THREE.CylinderGeometry(3.2, 3.4, 0.8, 24), stoneM, M4(fx, 0.4, fz));
      b.add(new THREE.CylinderGeometry(0.45, 0.6, 2.6, 12), stoneM, M4(fx, 1.3, fz));
      b.add(new THREE.CylinderGeometry(1.1, 0.5, 0.4, 16), stoneM, M4(fx, 2.6, fz));
    }
    this.water = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.95, 0.05, 24), waterM);
    this.water.position.set(FOUNTAIN[0], 0.72, FOUNTAIN[2]); this.water.receiveShadow = true; R.add(this.water);
    // ---- barrels, carts, crates round the edge of the square ----
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2, r = SQ - 3 - rnd(i, 11) * 3, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < 7 && z < 0) continue; // keep the lane mouth free
      b.add(new THREE.CylinderGeometry(0.42, 0.36, 0.95, 14), wood, M4(x, 0.475, z));
      b.add(new THREE.TorusGeometry(0.43, 0.03, 6, 18).rotateX(Math.PI / 2), iron, M4(x, 0.75, z));
      b.add(new THREE.TorusGeometry(0.43, 0.03, 6, 18).rotateX(Math.PI / 2), iron, M4(x, 0.2, z));
    }
    for (const [x, z, yaw] of [[24, -22, 0.6], [-26, 20, -0.4], [22, 24, 2.2]] as const) {
      b.add(boxGeo(V(-1.2, 0.5, -0.7), V(1.2, 0.85, 0.7), 1), plank, M4(x, 0, z, yaw));
      for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 14).rotateX(Math.PI / 2), wood, M4(x + Math.sin(yaw) * s * 0.75, 0.5, z + Math.cos(yaw) * s * 0.75, yaw));
      b.add(boxGeo(V(1.2, 0.6, -0.05), V(2.6, 0.7, 0.05)), beamM, M4(x, 0, z, yaw));
    }
    b.build(R);
    // ---- the stage (its own group: hidden until the council builds it) ----
    {
      const sb = new Batch(), [sx, , sz] = STAGE;
      sb.add(boxGeo(V(sx - 4.5, 0, sz - 2.5), V(sx + 4.5, STAGE_H, sz + 2.5), 1.5), plank);
      for (const [ox, oz] of [[-4.4, -2.4], [4.4, -2.4], [-4.4, 2.4], [4.4, 2.4]]) sb.add(boxGeo(V(sx + ox - 0.12, 0, sz + oz - 0.12), V(sx + ox + 0.12, 4.2, sz + oz + 0.12)), beamM);
      for (let k = 0; k < 3; k++) sb.add(boxGeo(V(sx - 1, 0, sz - 2.5 - 0.35 * (k + 1)), V(sx + 1, STAGE_H - 0.3 * (k + 1), sz - 2.5 - 0.35 * k)), plank);
      sb.add(boxGeo(V(sx - 4.6, STAGE_H, sz + 2.4), V(sx + 4.6, 3.2, sz + 2.5)), lam("stageBack", () => ({ color: "#b5332f" })));
      sb.build(this.stageGrp);
      R.add(this.stageGrp);
    }
    // bunting: from the stage posts to the houses, and across the lane
    const pen = new THREE.BufferGeometry();
    pen.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.22, 0, 0, 0.22, 0, -0.5, 0], 3)); pen.computeVertexNormals();
    const lines: [THREE.Vector3, THREE.Vector3][] = [
      [V(STAGE[0] - 4.4, 4.2, STAGE[2] - 2.4), V(-SQ, 7.5, -10)], [V(STAGE[0] + 4.4, 4.2, STAGE[2] - 2.4), V(SQ, 7.5, -10)],
      [V(STAGE[0] - 4.4, 4.2, STAGE[2] + 2.4), V(-SQ, 7.5, SQ)], [V(STAGE[0] + 4.4, 4.2, STAGE[2] + 2.4), V(SQ, 7.5, SQ)],
      [V(-5.3, 6.5, -48), V(5.3, 6.5, -48)], [V(-5.3, 6.8, -70), V(5.3, 6.8, -70)], [V(-5.3, 6.2, -88), V(5.3, 6.2, -88)],
    ];
    let nTot = 0;
    for (const [a, c] of lines) { const n = Math.max(6, Math.round(a.distanceTo(c) / 0.9)); this.buntingBase.push({ a, b: c, n }); nTot += n; }
    this.bunting = new THREE.InstancedMesh(pen, lam("pennant", () => ({ side: THREE.DoubleSide })), nTot);
    let k = 0;
    for (const bl of this.buntingBase) for (let i = 0; i < bl.n; i++) this.bunting.setColorAt(k++, new THREE.Color(pennantCols[k % pennantCols.length]));
    this.bunting.castShadow = true; this.bunting.frustumCulled = false; R.add(this.bunting);
    // decree board: unlit painted face, posts
    {
      const [bx, , bz] = SIGN;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: signTex(), alphaTest: 0.5, color: 0xe8e8e8 }));
      face.layers.set(NOINK); face.position.set(bx, 2.0, bz - 0.04); face.rotation.y = Math.PI;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.42, 0.06), beamM); back.position.set(bx, 2.0, bz);
      this.board.add(face, back);
      for (const s of [-1, 1]) { const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.8, 0.12), beamM); p2.position.set(bx + s * 0.5, 1.4, bz + 0.07); this.board.add(p2); }
      this.board.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
      R.add(this.board);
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

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.1; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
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
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar * 1.4;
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
    // ---- props per shot ----
    this.stageGrp.visible = s.stage ?? false;
    this.stageGrp.scale.y = s.stageBuild ? Math.max(0.02, Math.min(1, (f - s.stageBuild) / 30)) : 1;
    this.board.visible = s.board !== undefined && f >= s.board;
    this.board.scale.setScalar(s.board !== undefined ? Math.min(1, 0.6 + 0.4 * Math.min(1, (f - s.board) / 5)) : 1);
    let k = 0;
    const q = new THREE.Quaternion(), one = V(1, 1, 1);
    for (const bl of this.buntingBase) for (let i = 0; i < bl.n; i++) {
      const u = (i + 0.5) / bl.n, p = bl.a.clone().lerp(bl.b, u); p.y -= 1.2 * 4 * u * (1 - u) * (bl.a.distanceTo(bl.b) / 30);
      const sway = 0.25 * Math.sin(t * 3 + i * 0.7);
      q.setFromEuler(new THREE.Euler(sway, Math.atan2(bl.b.x - bl.a.x, bl.b.z - bl.a.z) + Math.PI / 2, 0));
      this.bunting.setMatrixAt(k++, this.m4.compose(p, q, one));
    }
    this.bunting.instanceMatrix.needsUpdate = true;
    this.bunting.visible = s.bunting ?? false;
    this.water.position.y = 0.72 + 0.01 * Math.sin(t * 4);
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, f, { pos: cam.position, right, sun: sunDir });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const count: Record<GeoName, number> = { body: 0, wide: 0 };
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1, geo = p.geo ?? "body";
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 2.6 * sc2))) continue;
      const a = this.actor(geo, count[geo]++);
      const [w, h, kk] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, kk, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      const sx = (p.sx ?? 1) * sc2, sy = (p.sy ?? 1) * sc2;
      a.mesh.scale.set(p.mirror ? -sx : sx, sy, sc2);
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
    return focus;
  }
}
void beamHD; void STAGE_H; void HILL_H;
