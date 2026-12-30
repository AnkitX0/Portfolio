import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  type DirectionalLight,
  type Group,
  Line,
  LineBasicMaterial,
  type Mesh,
  MeshStandardMaterial,
  PMREMGenerator,
  Quaternion,
  Scene as ThreeScene,
  MeshBasicMaterial,
  Mesh as ThreeMesh,
  BoxGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  BackSide,
} from 'three';
import { regions } from '../../content';
import { smooth } from '../../scroll/timeline';
import { live, useStore } from '../../store';
import { frame, U } from '../frame';
import { OUTPUT } from '../glsl';
import { Stage } from '../Stage';
import { targets } from '../Pointer';
import { onSphere, seeded } from '../random';
import { R_RUIN, REGION_DIRS, regionAt } from '../worlds/motion';

/** Small studio of light cards so metal has something to reflect. No image files. */
function useMetalEnvironment() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const studio = new ThreeScene();
    const room = new ThreeMesh(
      new SphereGeometry(10, 16, 12),
      new MeshBasicMaterial({ color: '#0a0d16', side: BackSide }),
    );
    studio.add(room);
    const card = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      colour: string,
      power: number,
    ) => {
      const m = new ThreeMesh(
        new BoxGeometry(w, h, 0.1),
        new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(power) }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      studio.add(m);
    };
    card(6, 4, 4, 4, 4, '#fff1dc', 9);
    card(-7, 1, 2, 2, 7, '#5b8cff', 1.6);
    card(0, -7, 0, 9, 9, '#ff7a3a', 0.35);
    card(0, 7, -3, 8, 1.4, '#cfe0ff', 1.8);
    const pm = new PMREMGenerator(gl);
    const rt = pm.fromScene(studio, 0.03);
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.75;
    return () => {
      scene.environment = null;
      rt.dispose();
      pm.dispose();
      studio.traverse((o) => {
        if (o instanceof ThreeMesh) {
          o.geometry.dispose();
          (o.material as MeshBasicMaterial).dispose();
        }
      });
    };
  }, [gl, scene]);
}

const metal = (colour: string, roughness = 0.35, metalness = 0.9) =>
  new MeshStandardMaterial({ color: colour, roughness, metalness });
const lamp = (r: number, g: number, b: number) =>
  new MeshBasicMaterial({ color: new Color(r, g, b), toneMapped: true });

function useKit() {
  const kit = useMemo(
    () => ({
      steel: metal('#8b929c', 0.32),
      dark: metal('#22262e', 0.42),
      brass: metal('#c08a4a', 0.3),
      white: metal('#e8e6e1', 0.55, 0.12),
      grey: metal('#7d8188', 0.6, 0.25),
      orange: metal('#d9662a', 0.5, 0.2),
      visor: metal('#c98a2e', 0.08, 1),
      glass: metal('#05070b', 0.05, 0.6),
      panel: metal('#1b3b74', 0.25, 0.6),
      iris: lamp(0.5, 3.6, 3.2),
      thrust: lamp(0.5, 1.5, 3.2),
      red: lamp(3.2, 0.35, 0.25),
      amber: lamp(3.4, 1.5, 0.3),
    }),
    [],
  );
  useEffect(() => () => Object.values(kit).forEach((m) => m.dispose()), [kit]);
  return kit;
}
type Kit = ReturnType<typeof useKit>;

const glowMaterial = (r: number, g: number, b: number) =>
  new ShaderMaterial({
    uniforms: { uC: { value: new Vector3(r, g, b) }, uI: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv*2.0-1.0; vec4 c = modelViewMatrix*vec4(0,0,0,1); float s = length(modelMatrix[0].xyz); gl_Position = projectionMatrix*(c + vec4(position.xy*s,0,0)); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 uC; uniform float uI; void main(){ float r = length(vUv);
      gl_FragColor = vec4(uC*uI*(exp(-r*r*60.0)*4.0 + exp(-r*7.0))*smoothstep(1.0,0.4,r),1.0); ${OUTPUT} }`,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });

/* ------------------------------------------------------------------ Glitch */

/**
 * Resting spots in screen space, chosen to stay clear of text in every scene.
 * [x, y] with -1..1 from left/bottom to right/top.
 */
const SPOTS: Record<string, { wide: [number, number][]; tall: [number, number][] }> = {
  cover: {
    wide: [
      [0.12, 0.02],
      [-0.14, -0.06],
      [0.84, 0.3],
    ],
    tall: [
      [0.6, 0.5],
      [-0.62, -0.5],
    ],
  },
  incursion: {
    wide: [
      [0.72, 0.62],
      [-0.74, 0.6],
    ],
    tall: [
      [0.68, 0.56],
      [-0.7, 0.2],
    ],
  },
  impact: { wide: [[0.86, 0.64]], tall: [[0.66, 0.72]] },
  forging: {
    wide: [
      [0.8, 0.56],
      [-0.78, 0.6],
    ],
    tall: [
      [0.7, 0.66],
      [-0.7, 0.66],
    ],
  },
  explore: {
    wide: [
      [-0.1, 0.5],
      [0.89, -0.1],
      [0.86, -0.56],
      [-0.06, -0.62],
    ],
    tall: [
      [-0.68, 0.72],
      [0.68, 0.02],
      [-0.7, 0.0],
    ],
  },
  finale: {
    wide: [
      [-0.02, 0.6],
      [0.84, -0.42],
    ],
    tall: [[0.72, 0.1]],
  },
  dive: {
    wide: [
      [-0.78, 0.5],
      [-0.3, 0.6],
      [-0.82, 0.05],
    ],
    tall: [
      [-0.66, 0.68],
      [0.62, 0.7],
    ],
  },
};

function Glitch({ kit }: { kit: Kit }) {
  const root = useRef<Group>(null);
  const eye = useRef<Group>(null);
  const lids = useRef<Group>(null);
  const antenna = useRef<Mesh>(null);
  const camera = useThree((s) => s.camera);
  const s = useMemo(() => {
    const beam = new BufferGeometry();
    beam.setAttribute('position', new BufferAttribute(new Float32Array(6), 3));
    return {
      rnd: seeded(77),
      spot: [0.12, 0.02] as [number, number],
      x: 0.3,
      y: 0.1,
      wait: 1,
      key: '',
      spin: 0,
      poke: 0,
      blink: 0,
      look: new Quaternion(),
      want: new Quaternion(),
      v: new Vector3(),
      ray: new Vector3(),
      aim: new Vector3(),
      up: new Vector3(),
      sleep: 0,
      point: 0,
      beam: new Line(
        beam,
        new LineBasicMaterial({
          color: '#37d6c5',
          transparent: true,
          opacity: 0,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      ),
      iris: kit.iris.clone(),
      glow: glowMaterial(0.12, 0.8, 0.72),
    };
  }, [kit]);
  useEffect(
    () => () => {
      s.beam.geometry.dispose();
      (s.beam.material as LineBasicMaterial).dispose();
      s.iris.dispose();
      s.glow.dispose();
      targets.glitch.radius = 0;
    },
    [s],
  );

  useFrame(() => {
    const g = root.current;
    if (!g || !eye.current || !lids.current) return;
    const { dt, time } = frame;
    const st = useStore.getState();
    const tall = frame.portrait > 0.5;
    const key = st.open ? 'dive' : st.scene;
    const spots = SPOTS[key][tall ? 'tall' : 'wide'];
    const idle = (performance.now() - live.lastInput) / 1000;
    const asleep = idle > 25 && !live.freeze;
    s.sleep += ((asleep ? 1 : 0) - s.sleep) * Math.min(1, dt * 2);

    // Pick a spot, ease to it, rest one to three seconds, repeat.
    if (key !== s.key) {
      s.key = key;
      s.wait = 0;
    }
    const arrived = Math.hypot(s.spot[0] - s.x, s.spot[1] - s.y) < 0.02;
    if (s.wait <= 0 || !spots.includes(s.spot)) {
      s.spot = spots[live.freeze ? 0 : Math.floor(s.rnd() * spots.length)];
      s.wait = 1 + s.rnd() * 2;
    } else if (arrived && !asleep) s.wait -= dt;
    const pace = 1 - Math.exp(-(live.freeze ? 60 : 1.15) * dt);
    s.x += (s.spot[0] - s.x) * pace;
    s.y += (s.spot[1] - s.y) * pace;

    // Held at a fixed distance from the lens, so it never collides with the planet.
    const dist = 3.2 + (0.42 - 3.2) * U.uDive.value;
    const size = dist * (tall ? 0.019 : 0.025);
    s.ray
      .set(s.x, s.y + Math.sin(time * 0.9) * 0.012 - s.sleep * 0.03, 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize();
    g.position.copy(camera.position).addScaledVector(s.ray, dist);
    g.scale.setScalar(size);
    targets.glitch.position.copy(g.position);
    targets.glitch.radius = size * 1.5;

    // What to look at: an unopened region, or the cursor.
    let point = 0;
    s.aim.set(
      live.pointer.active ? live.pointer.x : s.x * 0.2,
      live.pointer.active ? live.pointer.y : s.y - 0.3,
      0.5,
    );
    s.aim
      .unproject(camera)
      .sub(camera.position)
      .normalize()
      .multiplyScalar(dist * 0.55)
      .add(camera.position);
    if (st.scene === 'explore' && !st.open && !asleep) {
      let best = -1;
      let bestZ = 0.25;
      regions.forEach((r, i) => {
        if (st.visited.includes(r.id)) return;
        s.v.copy(REGION_DIRS[i]).applyQuaternion(U.uRuinQ.value);
        const facing = s.v.z + (i === st.focus ? 1 : 0);
        if (facing > bestZ) {
          bestZ = facing;
          best = i;
        }
      });
      if (best >= 0 && idle > 2.5 && !live.freeze) {
        s.aim
          .copy(REGION_DIRS[best])
          .applyQuaternion(U.uRuinQ.value)
          .multiplyScalar(R_RUIN * 1.02);
        point = 1;
      }
    }
    s.point += (point - s.point) * Math.min(1, dt * 3);
    const line = s.beam.geometry.getAttribute('position') as BufferAttribute;
    line.setXYZ(0, g.position.x, g.position.y, g.position.z);
    line.setXYZ(1, s.aim.x, s.aim.y, s.aim.z);
    line.needsUpdate = true;
    (s.beam.material as LineBasicMaterial).opacity =
      s.point * point * (0.3 + 0.15 * Math.sin(time * 4));
    s.beam.visible = s.point * point > 0.02;

    if (targets.glitch.poke !== s.poke) {
      s.poke = targets.glitch.poke;
      s.spin = Math.PI * 4;
    }
    s.spin *= Math.exp(-2.1 * dt);
    if (s.spin < 0.002) s.spin = 0;

    // Object3D.lookAt points +Z at the target for non-cameras, which is where the lens sits.
    s.look.copy(g.quaternion);
    g.up.copy(s.up.set(0, 1, 0).applyQuaternion(camera.quaternion));
    // Pointing outranks looking: it stays half turned to the visitor so the lens is visible.
    s.v.copy(s.aim);
    if (point) s.v.sub(g.position).normalize().addScaledVector(s.ray, -1.15).add(g.position);
    g.lookAt(s.v);
    s.want.copy(g.quaternion);
    g.quaternion.copy(s.look).slerp(s.want, 1 - Math.exp(-5 * dt));
    eye.current.rotation.set(s.sleep * 0.4, s.spin, Math.sin(time * 0.7) * 0.06);

    s.blink = time % 5.2 < 0.13 && !live.freeze ? 1 : 0;
    const shut = Math.max(s.sleep, s.blink);
    lids.current.children[0].rotation.x = -1.35 + shut * 1.35;
    lids.current.children[1].rotation.x = 1.35 - shut * 1.35;
    s.iris.color.setRGB(0.5, 3.6, 3.2).multiplyScalar(1 - s.sleep * 0.9);
    s.glow.uniforms.uI.value = (0.5 + s.point * 0.3) * (1 - s.sleep * 0.85);
    if (antenna.current) antenna.current.visible = time % 1.6 < 0.8;
  });

  return (
    <>
      <primitive object={s.beam} frustumCulled={false} />
      <group ref={root}>
        <group ref={eye}>
          <mesh material={kit.steel}>
            <sphereGeometry args={[1, 40, 28]} />
          </mesh>
          {[-0.42, 0.42].map((y) => (
            <mesh key={y} material={kit.dark} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.915, 0.03, 8, 48]} />
            </mesh>
          ))}
          <mesh material={kit.dark} position={[0, 0, 0.72]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.66, 0.74, 0.42, 40]} />
          </mesh>
          <mesh material={kit.brass} position={[0, 0, 0.93]}>
            <torusGeometry args={[0.62, 0.055, 12, 48]} />
          </mesh>
          <mesh material={kit.glass} position={[0, 0, 0.8]} scale={[1, 1, 0.55]}>
            <sphereGeometry args={[0.56, 32, 20]} />
          </mesh>
          <mesh material={s.iris} position={[0, 0, 1.12]}>
            <torusGeometry args={[0.25, 0.042, 10, 40]} />
          </mesh>
          <mesh material={s.iris} position={[0, 0, 1.125]}>
            <circleGeometry args={[0.085, 20]} />
          </mesh>
          <group ref={lids} position={[0, 0, 0.8]}>
            {[0, 1].map((i) => (
              <mesh key={i} material={kit.steel}>
                <sphereGeometry
                  args={[0.6, 28, 12, 0, Math.PI * 2, i ? Math.PI / 2 : 0, Math.PI / 2]}
                />
              </mesh>
            ))}
          </group>
          {[-1, 1].map((x) => (
            <group key={x} position={[x * 1.12, 0, -0.1]}>
              <mesh material={kit.dark} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.2, 0.2, 0.34, 20]} />
              </mesh>
              <mesh
                material={kit.steel}
                position={[x * 0.24, 0, -0.1]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <capsuleGeometry args={[0.19, 0.62, 6, 18]} />
              </mesh>
              <mesh material={kit.thrust} position={[x * 0.24, 0, -0.6]}>
                <sphereGeometry args={[0.13, 14, 10]} />
              </mesh>
            </group>
          ))}
          <mesh material={kit.steel} position={[0.2, 1.25, -0.15]} rotation={[0, 0, -0.12]}>
            <cylinderGeometry args={[0.018, 0.035, 0.72, 8]} />
          </mesh>
          <mesh ref={antenna} material={kit.red} position={[0.245, 1.63, -0.15]}>
            <sphereGeometry args={[0.07, 12, 10]} />
          </mesh>
          <mesh material={kit.brass} position={[0, -1.02, 0.1]}>
            <cylinderGeometry args={[0.3, 0.16, 0.26, 24]} />
          </mesh>
          <mesh material={s.glow} position={[0, 0, 1.15]} scale={1.7} renderOrder={8}>
            <planeGeometry args={[2, 2]} />
          </mesh>
        </group>
      </group>
    </>
  );
}

/* ------------------------------------------------------------ Repair drones */

/** Seeded points that lie on a seam between two regions. */
function seamPoints(count: number, seed: number) {
  const rnd = seeded(seed);
  const out: Vector3[] = [];
  const v = new Vector3();
  for (let i = 0; i < 40000 && out.length < count; i++) {
    v.set(...onSphere(rnd));
    if (regionAt(v).seam < 0.012) out.push(v.clone());
  }
  return out;
}

function RepairDrone({ kit, seed }: { kit: Kit; seed: number }) {
  const root = useRef<Group>(null);
  const arm = useRef<Group>(null);
  const spark = useRef<Group>(null);
  const s = useMemo(() => {
    const spots = seamPoints(40, seed);
    const n = 26;
    const g = new BufferGeometry();
    const r = new Float32Array(n * 3);
    const rnd = seeded(seed + 9);
    for (let i = 0; i < r.length; i++) r[i] = rnd();
    g.setAttribute('position', new BufferAttribute(r, 3));
    return {
      spots,
      rnd: seeded(seed + 1),
      from: spots[0],
      to: spots[1],
      t: 1,
      wait: 2,
      span: 1,
      dir: new Vector3(),
      ahead: new Vector3(),
      glow: glowMaterial(0.9, 1.3, 2.0),
      sparks: g,
      sparkMat: new ShaderMaterial({
        uniforms: { uTime: U.uTime, uDpr: U.uDpr, uI: { value: 0 } },
        vertexShader: `uniform float uTime, uDpr, uI; varying float vL; void main(){ float t = fract(uTime*(1.4+position.x) + position.y*7.0); vL = 1.0-t;
          vec3 d = normalize(vec3(position.x-0.5, 0.35+position.z*0.8, position.y-0.5)); vec3 p = d*t*2.6 - vec3(0.0,t*t*1.6,0.0);
          gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); gl_PointSize = (1.0+vL*1.6)*uDpr*uI; }`,
        fragmentShader: `varying float vL; uniform float uI; void main(){ gl_FragColor = vec4(vec3(3.5,2.0,0.8)*vL*uI*smoothstep(1.0,0.2,length(gl_PointCoord*2.0-1.0)),1.0); ${OUTPUT} }`,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    };
  }, [seed]);
  useEffect(
    () => () => {
      s.glow.dispose();
      s.sparks.dispose();
      s.sparkMat.dispose();
    },
    [s],
  );

  useFrame(() => {
    const g = root.current;
    if (!g || !arm.current || !spark.current) return;
    const dt = live.freeze ? 0 : frame.dt;
    if (s.t < 1) s.t = Math.min(1, s.t + dt / s.span);
    else if ((s.wait -= dt) <= 0) {
      s.from = s.to;
      // Prefer a spot that faces the visitor, so there is usually something to watch.
      s.to = s.spots[Math.floor(s.rnd() * s.spots.length)];
      for (let k = 0; k < 6; k++) {
        if (s.dir.copy(s.to).applyQuaternion(U.uRuinQ.value).z > 0.3) break;
        s.to = s.spots[Math.floor(s.rnd() * s.spots.length)];
      }
      s.span = 1.6 + s.from.angleTo(s.to) * 2.2;
      s.t = 0;
      s.wait = 1 + s.rnd() * 2;
    }
    const e = s.t * s.t * (3 - 2 * s.t);
    s.dir.copy(s.from).lerp(s.to, e).normalize();
    const alt = 0.045 + Math.sin(Math.PI * e) * 0.1 + Math.sin(frame.time * 2 + seed) * 0.002;
    g.position.copy(s.dir).multiplyScalar(R_RUIN + alt);
    g.up.copy(s.dir);
    s.ahead
      .copy(s.to)
      .multiplyScalar(R_RUIN + alt)
      .applyQuaternion(U.uRuinQ.value);
    if (s.t < 0.97) g.lookAt(s.ahead);
    else {
      g.quaternion.setFromUnitVectors(s.ahead.set(0, 1, 0), s.dir);
      g.rotateY(frame.time * 0.15);
    }
    const show = smooth(frame.p, 0.565, 0.6);
    g.scale.setScalar(0.017 * show);
    const welding = s.t >= 1 ? 1 : 0;
    const flicker = 0.72 + 0.28 * Math.sin(frame.time * 23 + seed) * Math.sin(frame.time * 37);
    s.glow.uniforms.uI.value = welding * flicker;
    s.sparkMat.uniforms.uI.value = welding;
    spark.current.visible = welding > 0;
    arm.current.rotation.x = welding ? 0.1 : 0.9;
  });

  return (
    <group ref={root}>
      <mesh material={kit.orange}>
        <cylinderGeometry args={[0.75, 0.95, 0.5, 6]} />
      </mesh>
      <mesh material={kit.dark} position={[0, 0.32, 0]}>
        <cylinderGeometry args={[0.45, 0.6, 0.2, 6]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const a = (i * Math.PI) / 2 + 0.78;
        return (
          <group key={i} position={[Math.cos(a) * 1.35, 0.05, Math.sin(a) * 1.35]}>
            <mesh
              material={kit.dark}
              rotation={[0, -a, Math.PI / 2]}
              position={[-Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4]}
            >
              <cylinderGeometry args={[0.08, 0.08, 0.9, 8]} />
            </mesh>
            <mesh material={kit.steel} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.34, 0.07, 8, 20]} />
            </mesh>
            <mesh material={kit.thrust} position={[0, -0.05, 0]}>
              <sphereGeometry args={[0.13, 10, 8]} />
            </mesh>
          </group>
        );
      })}
      <mesh material={kit.amber} position={[0, 0.52, 0]}>
        <sphereGeometry args={[0.13, 10, 8]} />
      </mesh>
      <group ref={arm}>
        <mesh material={kit.steel} position={[0, -1.1, 0]}>
          <cylinderGeometry args={[0.07, 0.1, 1.7, 8]} />
        </mesh>
        <group ref={spark} position={[0, -2.3, 0]}>
          <mesh material={s.glow} scale={3.4} renderOrder={7}>
            <planeGeometry args={[2, 2]} />
          </mesh>
          <points geometry={s.sparks} material={s.sparkMat} frustumCulled={false} renderOrder={7} />
        </group>
      </group>
    </group>
  );
}

/* --------------------------------------------------------------- Astronaut */

function Astronaut({ kit }: { kit: Kit }) {
  const module = useRef<Group>(null);
  const body = useRef<Group>(null);
  const arm = useRef<Group>(null);
  const s = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(25 * 3), 3));
    return {
      tether: new Line(
        g,
        new LineBasicMaterial({ color: '#b9b2a6', transparent: true, opacity: 0.75 }),
      ),
      a: new Vector3(),
      b: new Vector3(),
      c: new Vector3(),
      wave: 0,
    };
  }, []);
  useEffect(
    () => () => {
      s.tether.geometry.dispose();
      (s.tether.material as LineBasicMaterial).dispose();
      targets.astronaut.radius = 0;
    },
    [s],
  );
  useFrame(() => {
    if (!module.current || !body.current || !arm.current) return;
    const t = frame.time;
    const k = frame.portrait;
    const show = smooth(frame.p, 0.585, 0.615) * (1 - U.uDive.value);
    // Clear of the caption column on wide screens and of the planet on tall ones.
    s.a.set(1.52 - k * 0.32, 1.28 + k * 0.52, 0.2 + k * 0.2);
    module.current.position.copy(s.a);
    module.current.rotation.set(0.35 + Math.sin(t * 0.05) * 0.1, t * 0.03 + 0.6, 0.25);
    module.current.scale.setScalar(0.052 * show + 1e-5);
    body.current.position.set(
      s.a.x - 0.3 - Math.sin(t * 0.16) * 0.05,
      s.a.y + 0.12 + Math.sin(t * 0.21) * 0.045,
      s.a.z + 0.25 + Math.cos(t * 0.13) * 0.04,
    );
    body.current.rotation.set(
      Math.sin(t * 0.17) * 0.25,
      0.35 + Math.sin(t * 0.11) * 0.5,
      0.25 + Math.sin(t * 0.13) * 0.3,
    );
    body.current.scale.setScalar(0.05 * show + 1e-5);
    const since = (performance.now() - targets.astronaut.poke) / 1000;
    s.wave +=
      ((targets.astronaut.poke && since < 2.2 ? 1 : 0) - s.wave) * Math.min(1, frame.dt * 7);
    arm.current.rotation.z = 0.7 + s.wave * (1.9 + Math.sin(t * 9) * 0.38);
    targets.astronaut.position.copy(body.current.position);
    targets.astronaut.radius = show > 0.9 ? 0.12 : 0;

    s.b.copy(body.current.position);
    s.c.lerpVectors(s.a, s.b, 0.5);
    s.c.y -= 0.1 + Math.sin(t * 0.3) * 0.02;
    const pos = s.tether.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < 25; i++) {
      const u = i / 24;
      const w = 1 - u;
      pos.setXYZ(
        i,
        w * w * s.a.x + 2 * w * u * s.c.x + u * u * s.b.x,
        w * w * s.a.y + 2 * w * u * s.c.y + u * u * s.b.y,
        w * w * s.a.z + 2 * w * u * s.c.z + u * u * s.b.z,
      );
    }
    pos.needsUpdate = true;
    s.tether.visible = show > 0.5;
  });

  const limb = (x: number, y: number, r: number, l: number, tilt: number) => (
    <mesh material={kit.white} position={[x, y, 0]} rotation={[0, 0, tilt]}>
      <capsuleGeometry args={[r, l, 6, 14]} />
    </mesh>
  );
  return (
    <>
      <primitive object={s.tether} frustumCulled={false} />
      <group ref={module}>
        <mesh material={kit.steel} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.62, 0.62, 1.9, 24]} />
        </mesh>
        <mesh material={kit.brass} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.65, 0.65, 0.5, 24]} />
        </mesh>
        <mesh material={kit.dark} position={[1.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.32, 0.5, 0.3, 20]} />
        </mesh>
        {[-1, 1].map((z) => (
          <group key={z} position={[0, 0, z * 2.1]}>
            <mesh material={kit.panel}>
              <boxGeometry args={[1.15, 0.05, 2.3]} />
            </mesh>
            <mesh material={kit.steel} position={[0, 0, -z * 1.3]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 0.8, 8]} />
            </mesh>
          </group>
        ))}
        <mesh material={kit.amber} position={[-1, 0.3, 0]}>
          <sphereGeometry args={[0.1, 10, 8]} />
        </mesh>
      </group>
      <group ref={body}>
        <mesh material={kit.white} scale={[1, 1, 0.8]}>
          <capsuleGeometry args={[0.52, 0.55, 8, 20]} />
        </mesh>
        <mesh material={kit.grey} position={[0, 0.12, -0.52]}>
          <boxGeometry args={[0.82, 1.05, 0.42]} />
        </mesh>
        <mesh material={kit.orange} position={[0, 0.05, 0.42]}>
          <boxGeometry args={[0.42, 0.26, 0.12]} />
        </mesh>
        <mesh material={kit.white} position={[0, 1.02, 0]}>
          <sphereGeometry args={[0.47, 28, 20]} />
        </mesh>
        <mesh material={kit.visor} position={[0, 1.03, 0.15]} scale={[0.86, 0.74, 0.86]}>
          <sphereGeometry args={[0.45, 28, 20]} />
        </mesh>
        <group position={[-0.55, 0.42, 0]} rotation={[0, 0, -0.55]}>
          {limb(0, -0.42, 0.19, 0.62, 0)}
          <mesh material={kit.grey} position={[0, -0.95, 0]}>
            <sphereGeometry args={[0.2, 14, 10]} />
          </mesh>
        </group>
        <group ref={arm} position={[0.55, 0.42, 0]}>
          {limb(0, -0.42, 0.19, 0.62, 0)}
          <mesh material={kit.grey} position={[0, -0.95, 0]}>
            <sphereGeometry args={[0.2, 14, 10]} />
          </mesh>
        </group>
        {[-1, 1].map((x) => (
          <group key={x} position={[x * 0.27, -0.62, 0]} rotation={[x * 0.18 + 0.15, 0, x * 0.14]}>
            {limb(0, -0.45, 0.23, 0.7, 0)}
            <mesh material={kit.grey} position={[0, -1.05, 0.08]} scale={[1, 0.8, 1.4]}>
              <sphereGeometry args={[0.24, 14, 10]} />
            </mesh>
          </group>
        ))}
      </group>
    </>
  );
}

export function Companions() {
  const kit = useKit();
  const sun = useRef<DirectionalLight>(null);
  const planet = useRef<Group>(null);
  useMetalEnvironment();
  useFrame(() => {
    sun.current?.position.copy(U.uSun.value).multiplyScalar(20);
    planet.current?.quaternion.copy(U.uRuinQ.value);
  });
  return (
    <>
      <directionalLight ref={sun} intensity={3} color="#fff3e2" />
      <Glitch kit={kit} />
      <Stage from={0.56} to={2}>
        <group ref={planet}>
          <RepairDrone kit={kit} seed={21} />
          <RepairDrone kit={kit} seed={64} />
        </group>
        <Astronaut kit={kit} />
      </Stage>
    </>
  );
}
