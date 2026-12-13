// The shared world machinery of every short: sky shader, camera-relative sun frozen per shot, two-tone light rig,
// fog, clouds, and drawing the cast (cards + effects) the short's stage() returns each frame. A short subclasses
// nothing: it passes build(root) for its scenery, props(id, f) to pose moving scenery, and stage(...) for its cast.
// Two looks: "toon" (bridge / emu / plague: ink lines on the world, storybook palette) and "real" (the reference
// countryside: no world ink, deeper blue sky, neutral shade, cumulus clouds).
import * as THREE from "three";
import { cloudHD, ctex } from "./paint";
import { LIGHTS, LOOK, LightPreset, WorldLook } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, GEO, GeoName, Stage, CamInfo } from "./cards";
import { clouds as realClouds, faceClouds, WIND } from "./realistic";
import type { Cam, ShotBase } from "./camera";
import { FPS } from "./cues";
import { hdri } from "./assets";

export type Look = "toon" | "real";
type C3 = [number, number, number];
/** the "real" look: the toon presets with a neutral shade (no lavender), brighter lit side, deeper sky */
const REAL: Record<"day" | "golden", Partial<LightPreset>> = {
  day: { az: 125, el: 42, lit: [1.42, 1.38, 1.26] as C3, shade: [0.42, 0.44, 0.5] as C3, lift: [0.03, 0.04, 0.06] as C3, lambert: 0.45, term: 0.25,
    fog: "#c9d9ea", fogNear: 60, fogFar: 700, charTint: [1, 0.97, 0.95] as C3 },
  golden: { az: 150, el: 12, shade: [0.3, 0.28, 0.36] as C3, fogNear: 60, fogFar: 600 },
};
const REAL_LOOK: Record<"day" | "golden", Partial<WorldLook>> = {
  day: { sky: { c: ["#d4e2ee", "#b7cfe8", "#86afe0", "#5b8fd6", "#3c72c8"], e: [0, 3, 9, 20, 45] }, sat: 1.12 },
  golden: { sat: 1.1 },
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});

export type WorldSpec<S extends ShotBase> = {
  look: Look;
  shots: S[];
  camAt: (id: number, f: number) => Cam;
  build: (root: THREE.Group) => void;
  props?: (id: number, f: number, cam: THREE.PerspectiveCamera) => void;
  stage: (id: number, t: number, f: number, cam: CamInfo) => Stage;
  /** photo look: HDRI sky + image-based light (light / bg = intensities, rot = yaw in radians) */
  env?: { hdri: string; light?: number; bg?: number; rot?: number; haze?: { color: THREE.ColorRepresentation; density: number } };
};

export class WorldBase<S extends ShotBase> {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Record<GeoName, Actor[]> = { body: [], animal: [], wide: [] };
  private fxs: Fx[] = [];
  private hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
  private sun = new THREE.DirectionalLight("#fff0d6", 2.6);
  private skyMat: THREE.ShaderMaterial; private sky: THREE.Mesh;
  private fog = new THREE.Fog("#bccbec", 25, 420); private haze = new THREE.FogExp2("#c8ccd0", 0.004);
  private sunDisc: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private toonClouds: THREE.Mesh[] = []; private toonCloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private real: Record<"day" | "golden", THREE.Group> | null = null;
  private env: { tex: THREE.Texture | null } | null = null;
  private frustum = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(private spec: WorldSpec<S>) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el)); c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunDisc.frustumCulled = false; this.sunDisc.layers.set(NOINK); R.add(this.sunDisc);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    R.add(this.hemi, this.sun, this.sun.target);
    this.toonCloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    if (spec.env) this.env = hdri(spec.env.hdri);
    if (spec.look === "real" && !spec.env) {
      this.real = { day: realClouds(11, false, 1), golden: realClouds(11, true, 1) };
      R.add(this.real.day, this.real.golden);
    } else if (!spec.env) for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60, w = 130 + (i % 4) * 30;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.toonCloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      m.position.set(Math.cos(a) * d, 110 + (i % 4) * 34, Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.layers.set(NOINK); this.toonClouds.push(m); R.add(m);
    }
    spec.build(R);
  }
  private preset(light: "day" | "golden"): LightPreset { return this.spec.look === "real" ? { ...LIGHTS[light], ...REAL[light] } as LightPreset : LIGHTS[light]; }
  private worldLook(light: "day" | "golden"): WorldLook { return this.spec.look === "real" ? { ...LOOK[light], ...REAL_LOOK[light] } as WorldLook : LOOK[light]; }
  private shotSun(id: number, s: S, L: LightPreset) {
    let v = this.sunCache.get(id); if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = this.spec.camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1; fx += x / n; fz += z / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize(); this.sunCache.set(id, v); return v;
  }
  private actor(geo: GeoName, i: number) { const l = this.actors[geo]; while (l.length <= i) l.push(new Actor(this.root, GEO[geo])); return l[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = this.spec.shots[id - 1], L = this.preset(s.light), K = this.worldLook(s.light);
    const c = this.spec.camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.1; cam.far = 2000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);
    const focus = new THREE.Vector3(...c.look), dist = cam.position.distanceTo(focus), sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 110); if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 260); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera; sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 560; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad; CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms; K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg)); su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar * 1.4; scene.fog = this.fog; scene.background = null; scene.environment = null;
    if (this.env?.tex) { const E = this.spec.env!; scene.background = this.env.tex; scene.environment = this.env.tex; scene.backgroundIntensity = E.bg ?? 1; scene.environmentIntensity = E.light ?? 1;
      scene.backgroundRotation.set(0, E.rot ?? 0, 0); scene.environmentRotation.set(0, E.rot ?? 0, 0); this.sky.visible = false;
      // atmospheric haze matched to the HDRI horizon (exp2: thin near the lens, thick on the far streets / hills)
      if (E.haze) { this.haze.color.set(E.haze.color); this.haze.density = E.haze.density; scene.fog = this.haze; } }
    this.sunDisc.visible = s.light === "golden";
    if (this.sunDisc.visible) { this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900); this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7))); }
    if (this.real) { this.real.day.visible = s.light === "day"; this.real.golden.visible = s.light === "golden"; faceClouds(this.real[s.light], cam); }
    for (let i = 0; i < this.toonClouds.length; i++) { const m = this.toonClouds[i]; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.toonCloudMaps[s.light][i % 4]; }
    WIND.uTime.value = t;
    this.spec.props?.(id, f, cam);
    // ---- cast + effects ----
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const st = this.spec.stage(id, t, f, { pos: cam.position, right, sun: sunDir });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const count: Record<GeoName, number> = { body: 0, animal: 0, wide: 0 }, used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1, geo = p.geo ?? "body";
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 2.6 * sc2))) continue;
      const a = this.actor(geo, count[geo]++), [w, h, kk] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, kk, p.draw); a.mesh.visible = true; a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      const sx = (p.sx ?? 1) * sc2, sy = (p.sy ?? 1) * sc2; a.mesh.scale.set(p.mirror ? -sx : sx, sy, sc2);
      a.mesh.castShadow = L.actorShadow || this.spec.look === "real"; used.push(a);
    }
    for (const geo of Object.keys(this.actors) as GeoName[]) for (let i = count[geo]; i < this.actors[geo].length; i++) this.actors[geo][i].mesh.visible = false;
    let fi = 0; const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const ef = this.fx(fi++); ef.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw); ef.use(!!p.soft); ef.mesh.visible = true; ef.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) ef.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0); else { ef.mesh.quaternion.copy(cam.quaternion); ef.mesh.rotateZ(p.rot ?? 0); }
      ef.mesh.scale.set(p.w, p.h, 1); fused.push(ef);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush(); for (const a of used) a.bind(); for (const ef of fused) ef.bind();
    return focus;
  }
}
