// Photo-real assets for the "photo" world look: HDRI sky + light, PBR materials (Poly Haven CC0 photo textures) and
// GLB set pieces (Poly Haven models decimated by Blender, or built in Blender: pipeline/blender/*.py).
// Everything loads async; Short.tsx holds the frame (delayRender) until waitAssets() resolves.
import * as THREE from "three";
import { staticFile } from "remotion";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const PENDING: Promise<unknown>[] = [];
const track = <T>(p: Promise<T>) => { PENDING.push(p.catch((e) => console.warn("asset failed", String(e?.message ?? e), e?.target?.src ?? ""))); return p; };
/** resolves once every asset requested so far (and any requested while waiting) has loaded */
export const waitAssets = async () => { let n = -1; while (n !== PENDING.length) { n = PENDING.length; await Promise.all(PENDING); } };

const il = new THREE.ImageLoader();
const imgCache = new Map<string, Promise<HTMLImageElement>>();
const img = (url: string) => { let p = imgCache.get(url); if (!p) { p = il.loadAsync(url); imgCache.set(url, p); } return p; };
/** a texture of its own (repeat per material) whose image arrives from the shared image cache */
const tex = (url: string, srgb: boolean, rx: number, ry: number) => {
  const t = new THREE.Texture(); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.repeat.set(rx, ry);
  track(img(url).then((im) => { t.image = im; t.needsUpdate = true; }));
  return t;
};

/** a tracked texture (waitAssets waits for it) */
export const loadTex = (url: string, srgb: boolean) => tex(url, srgb, 1, 1);

export type PbrOpts = { repeat?: [number, number]; color?: THREE.ColorRepresentation; rough?: number; metal?: number; normal?: number; ao?: boolean };
/** MeshStandardMaterial from ph/tex/<name>/{diff,nor,rough,ao}.jpg; repeat = tiles across the mesh UVs */
export const pbr = (name: string, o: PbrOpts = {}) => {
  const [rx, ry] = o.repeat ?? [1, 1], base = staticFile(`ph/tex/${name}/`);
  const mk = (k: string, srgb: boolean) => tex(base + k + ".jpg", srgb, rx, ry);
  const m = new THREE.MeshStandardMaterial({ map: mk("diff", true), normalMap: mk("nor", false), roughnessMap: mk("rough", false), roughness: o.rough ?? 1, metalness: o.metal ?? 0,
    color: o.color ?? "#ffffff", envMapIntensity: 1 });
  if (o.ao) m.aoMap = mk("ao", false);
  m.normalScale.set(o.normal ?? 1, o.normal ?? 1);
  return m;
};

/** equirect HDRI from ph/hdri/<name>.hdr (scene background + environment light). The holder's tex stays null until the
 *  file has loaded: a placeholder texture would be PMREM-converted at 1x1 and break the env-map shader. */
const hdrCache = new Map<string, { tex: THREE.Texture | null }>();
export const hdri = (name: string) => {
  let h = hdrCache.get(name);
  if (!h) {
    const holder: { tex: THREE.Texture | null } = { tex: null }; h = holder; hdrCache.set(name, holder);
    track(new RGBELoader().loadAsync(staticFile(`ph/hdri/${name}.hdr`)).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; holder.tex = t; }));
  }
  return h;
};

/** GLB set pieces: set/<name>.glb (written by the Blender scripts) */
const gl = new GLTFLoader();
const models = new Map<string, Promise<THREE.Group>>();
const model = (name: string) => {
  let p = models.get(name);
  if (!p) { p = track(gl.loadAsync(staticFile(`set/${name}.glb`)).then((g) => g.scene)); models.set(name, p); }
  return p;
};
export type InstOpts = { x: number; z: number; y?: number; s?: number; ry?: number; shadow?: boolean; tint?: THREE.ColorRepresentation };
/** a placeholder group now; the model clone is added as soon as it has loaded (before the first frame renders) */
export const instance = (name: string, o: InstOpts) => {
  const g = new THREE.Group(); g.position.set(o.x, o.y ?? 0, o.z); g.rotation.y = o.ry ?? 0; g.scale.setScalar(o.s ?? 1);
  track(model(name).then((base) => {
    const c = base.clone(true);
    c.traverse((m) => {
      const mesh = m as THREE.Mesh; if (!mesh.isMesh) return;
      mesh.castShadow = o.shadow ?? true; mesh.receiveShadow = true;
      if (o.tint) { const mat = (mesh.material as THREE.MeshStandardMaterial).clone(); mat.color.multiply(new THREE.Color(o.tint)); mesh.material = mat; }
    });
    g.add(c);
  }));
  return g;
};
