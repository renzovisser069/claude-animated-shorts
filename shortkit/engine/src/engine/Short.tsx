// makeShort(): turns a short's definition into a Remotion component. Post chain per look:
//   toon: InkPass (world lines) -> lens blur pre + main -> bloom -> NEUTRAL tone map -> grade, MSAA 4
//   real: lens blur pre + main -> bloom -> NEUTRAL tone map -> grade (no world ink; characters carry drawn outlines)
// Every pixel-sized parameter is specified at 1080x1920 and scales with the output (stills at 0.5, final at 4/3).
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, getInputProps, useCurrentFrame, delayRender, continueRender } from "remotion";
import { waitAssets } from "./assets";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor, GradeParams } from "./grade";
import { N8AOPostPass } from "n8ao";
import type { V3, ShotBase } from "./camera";
import type { Look } from "./worldbase";

export type ShortDef = {
  look: Look;
  total: number;
  flashAt?: number;
  shots: ShotBase[];
  layersAt: (f: number) => { id: number; alpha: number }[];
  dofAt: (id: number, f: number) => { cInf: number; focus?: (f: number) => V3 };
  /** photo look upgrade: screen-space ambient occlusion (N8AO) in world metres; off when omitted */
  ao?: { radius: number; intensity: number; falloff?: number };
  /** per-scene colour grade: return a preset for this shot (e.g. GRADE_LOOKS.cold), else the light's default */
  gradeAt?: (id: number, f: number) => GradeParams | undefined;
  makeWorld: () => { root: THREE.Group; update: (id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) => THREE.Vector3 };
};
type PostToggles = { ao: boolean; ink: boolean; lens: boolean; pre: boolean; bloom: boolean; grade: boolean };
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass, setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();

export const makeShort = (def: ShortDef): React.FC => {
  const Inner: React.FC<{ id: number }> = ({ id }) => {
    const f = useCurrentFrame();
    const { camera, scene } = useThree();
    const world = useMemo(() => def.makeWorld(), []);
    const [hold] = useState(() => delayRender("assets"));
    const { invalidate } = useThree();
    const [, setLoaded] = useState(false);
    // late assets (HDRI, textures, GLBs): re-run this component (world.update assigns the env map etc.), redraw the
    // on-demand canvas, then release the frame. Without the re-run the first frame of every chunk lost the HDRI sky.
    useEffect(() => { waitAssets().then(() => { setLoaded(true); requestAnimationFrame(() => { invalidate(); requestAnimationFrame(() => { invalidate(); requestAnimationFrame(() => continueRender(hold)); }); }); }); }, [hold, invalidate]);
    const on = useMemo<PostToggles>(() => ({ ao: !!def.ao, ink: def.look === "toon", lens: true, pre: true, bloom: true, grade: true, ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) }), []);
    const fx = useMemo(() => ({
      ao: (() => { if (!def.ao) return null; const p = new N8AOPostPass(scene, camera, 1080, 1920); const c = p.configuration;
        c.aoRadius = def.ao.radius; c.intensity = def.ao.intensity; c.distanceFalloff = def.ao.falloff ?? 1; c.halfRes = true; c.depthAwareUpsampling = true;
        c.aoSamples = 16; c.denoiseSamples = 8; c.denoiseRadius = 12; c.gammaCorrection = false; c.transparencyAware = false; return p; })(),
      ink: new InkPass(scene, camera as THREE.PerspectiveCamera), lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }), bloom: makeBloom(),
      tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
    }), [camera, scene]);
    useEffect(() => () => fx.ink.dispose(), [fx]);
    const post = useMemo(() => {
      const list: React.ReactElement[] = [];
      if (on.ao && fx.ao) list.push(<primitive key="ao" object={fx.ao} dispose={null} />);
      if (on.ink) list.push(<primitive key="ink" object={fx.ink} dispose={null} />);
      if (on.lens && on.pre) list.push(<primitive key="pre" object={fx.lens.pre} dispose={null} />);
      if (on.lens) list.push(<primitive key="lens" object={fx.lens.main} dispose={null} />);
      if (on.bloom) list.push(<primitive key="bloom" object={fx.bloom} dispose={null} />);
      list.push(<primitive key="tone" object={fx.tone} dispose={null} />);
      if (on.grade) list.push(<primitive key="grade" object={fx.grade} dispose={null} />);
      return <EffectComposer multisampling={4}>{list}</EffectComposer>;
    }, [fx, on]);
    const cam = camera as THREE.PerspectiveCamera;
    const target = world.update(id, f, cam, scene);
    if (on.ink) noInkFallback(world.root);
    const d = def.dofAt(id, f);
    cam.getWorldDirection(fwd);
    if (d.focus) fpt.set(...d.focus(f)); else fpt.copy(target);
    fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd)); fx.lens.cInf = d.cInf;
    const gp = def.gradeAt?.(id, f);
    if (gp) { fx.grade.set(gp); (fx.grade as unknown as { _light?: string })._light = "custom"; fx.grade.amount = 1; } else gradeFor(fx.grade, def.shots[id - 1].light);
    return (<><primitive object={world.root} dispose={null} />{post}</>);
  };
  const dpr = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
  const View: React.FC<{ id: number; alpha: number }> = ({ id, alpha }) => (
    <AbsoluteFill style={{ opacity: alpha }}>
      <ThreeCanvas width={1080} height={1920} {...(dpr() ? { dpr: dpr() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
        camera={{ fov: 40, near: 0.1, far: 2000 }}>
        <Inner id={id} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
  const Comp: React.FC = () => {
    const f = useCurrentFrame();
    const flash = def.flashAt !== undefined && f >= def.flashAt && f < def.flashAt + 4 ? [1, 0.75, 0.45, 0.2][f - def.flashAt] : 0;
    return (
      <AbsoluteFill style={{ background: "#cfe3f2" }}>
        {def.layersAt(f).map((l, i) => <View key={i ? "over" : "base"} id={l.id} alpha={l.alpha} />)}
        {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
      </AbsoluteFill>
    );
  };
  return Comp;
};
