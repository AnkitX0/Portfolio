import { Canvas, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { PerformanceMonitor } from '@react-three/drei';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import { useEffect, useMemo, useState } from 'react';
import {
  ACESFilmicToneMapping,
  HalfFloatType,
  NoToneMapping,
  WebGLRenderTarget,
  type Data3DTexture,
  type WebGLCubeRenderTarget,
} from 'three';
import { live, useStore } from '../store';
import { Companions } from './characters/Companions';
import { Director } from './Director';
import { U, type Baked } from './frame';
import { Pointer, targets } from './Pointer';
import { detectTier, TIERS } from './quality';
import { Sky } from './sky/Sky';
import { bakeCube, bakeNoise, cloudBody, planetJobs, planets, skyBody } from './worlds/bake';
import { fracture, type Fractured } from './worlds/fracture';
import { Impact } from './worlds/Impact';
import { Structures } from './worlds/Structures';
import { Worlds } from './worlds/Worlds';

/** Runs one small bake per frame so the page stays responsive while the scene prepares. */
function useBaked(): Baked | null {
  const gl = useThree((s) => s.gl);
  const [baked, setBaked] = useState<Baked | null>(null);
  useEffect(() => {
    const tier = TIERS[detectTier(gl.getContext())];
    const noise = bakeNoise(gl);
    U.uNoise.value = noise.texture as unknown as Data3DTexture;
    const pieces: Fractured[] = [];
    const cutUp = (count: number, detail: number, seed: number) => () => {
      pieces.push(fracture(count, detail, seed));
      return null;
    };
    const jobs: (() => WebGLCubeRenderTarget | null)[] = [
      cutUp(60, tier.shardDetail, 11),
      cutUp(60, tier.shardDetail, 29),
      cutUp(102, tier.ruinDetail, 47),
      () => bakeCube(gl, tier.skyFace, skyBody),
      () => bakeCube(gl, tier.cloudFace, cloudBody),
      ...planetJobs(gl, tier.planetFace, planets.kernel),
      ...planetJobs(gl, tier.planetFace, planets.ember),
      ...planetJobs(gl, tier.ruinFace, planets.ruin),
    ];
    const made: WebGLCubeRenderTarget[] = [];
    let next = 0;
    let raf = 0;
    const step = () => {
      const job = jobs[next++];
      if (job) {
        const t = job();
        if (t) made.push(t);
        raf = requestAnimationFrame(step);
        return;
      }
      const [sky, cloud, ka, kb, ea, eb, ra, rb] = made.map((d) => d.texture);
      U.uCloud.value = cloud;
      const [kernel, ember, ruin] = pieces;
      setBaked({
        tier,
        sky,
        cloud,
        kernel: [ka, kb],
        ember: [ea, eb],
        ruin: [ra, rb],
        shards: { kernel, ember, ruin },
      });
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      made.forEach((d) => d.dispose());
      noise.dispose();
    };
  }, [gl]);
  return baked;
}

function Post({ msaa }: { msaa: number }) {
  return (
    <EffectComposer multisampling={msaa} enableNormalPass={false}>
      <Bloom
        mipmapBlur
        luminanceThreshold={1}
        luminanceSmoothing={0.25}
        intensity={0.5}
        radius={0.68}
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.28} darkness={0.62} />
      <Noise
        premultiply
        blendFunction={live.freeze ? BlendFunction.SKIP : BlendFunction.ADD}
        opacity={0.22}
      />
    </EffectComposer>
  );
}

function World() {
  const baked = useBaked();
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const setDpr = useThree((s) => s.setDpr);
  const [post, setPost] = useState(true);
  const usePost = !!baked && baked.tier.post && post;
  const cap = useMemo(() => Math.min(devicePixelRatio || 1, baked?.tier.dpr ?? 1), [baked]);

  useEffect(() => {
    gl.toneMapping = usePost ? NoToneMapping : ACESFilmicToneMapping;
  }, [gl, usePost]);

  useEffect(() => {
    if (!baked) return;
    setDpr(cap);
    document.documentElement.dataset.quality = baked.tier.name;
    // Compile every shader now, including ones first seen at the impact, so scrolling never stalls.
    // Programs depend on the output target, so compile against one like the composer's.
    let mounted = true;
    const reveal = () => mounted && useStore.getState().set({ ready: true });
    const target = usePost ? new WebGLRenderTarget(4, 4, { type: HalfFloatType }) : null;
    const raf = requestAnimationFrame(() => {
      gl.setRenderTarget(target);
      const compiled = gl.compileAsync(scene, camera);
      gl.setRenderTarget(null);
      target?.dispose();
      void compiled.then(reveal, reveal);
    });
    return () => {
      mounted = false;
      cancelAnimationFrame(raf);
    };
    // Only the first tier decision matters; later quality changes must not hide the scene again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baked]);

  if (!baked) return null;
  return (
    <>
      <PerformanceMonitor
        flipflops={3}
        bounds={() => [40, 57]}
        onChange={({ factor }) => {
          if (live.freeze) return;
          setDpr(Math.max(0.75, Math.round(cap * (0.6 + 0.4 * factor) * 20) / 20));
          if (factor < 0.15) setPost(false);
        }}
        factor={1}
      >
        <Director />
        <Sky baked={baked} />
        <Worlds baked={baked} />
        <Impact baked={baked} />
        <Structures />
        <Companions />
        <Pointer />
        {usePost && <Post msaa={baked.tier.msaa} />}
      </PerformanceMonitor>
    </>
  );
}

export default function Scene() {
  return (
    <Canvas
      className="scene"
      aria-hidden="true"
      dpr={1}
      camera={{ fov: 35, near: 0.05, far: 400, position: [0, 0, 15] }}
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false }}
      onCreated={({ gl, camera }) => {
        gl.setClearColor('#05060A');
        // Lets the QA scripts read renderer statistics; absent for visitors.
        if (new URLSearchParams(location.search).has('qa'))
          Object.assign(window, { __gl: gl, __camera: camera, __targets: targets });
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          // An intentional unmount also loses the context; ignore that case.
          if (!gl.domElement.isConnected) return;
          e.preventDefault();
          useStore.getState().set({ view: 'plain', plainReason: 'context-lost', open: null });
        });
      }}
    >
      <World />
    </Canvas>
  );
}
