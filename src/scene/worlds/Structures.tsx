/** Built things on Ruinworld, one silhouette per region, all instanced from three simple shapes. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Object3D,
  Quaternion,
  ShaderMaterial,
  Sphere,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
  type Group,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { projectSkills, skillGroups } from '../../content';
import { smooth } from '../../scroll/timeline';
import { useStore } from '../../store';
import { frame, U } from '../frame';
import { OUTPUT } from '../glsl';
import { seeded } from '../random';
import { Stage } from '../Stage';
import { R_RUIN, REGION_DIRS } from './motion';

type Shape = 'box' | 'tube' | 'dome';
interface Part {
  shape: Shape;
  region: number;
  /** Foot of the structure on the ground, tangent-plane coordinates. */
  foot: [number, number];
  yaw: number;
  at: [number, number, number];
  size: [number, number, number];
  colour: string;
  /** 0 none, 1 lit windows, 2 solid light. */
  light: number;
  lamp?: string;
  spin?: number;
}

function layout(): Part[] {
  const rnd = seeded(5150);
  const out: Part[] = [];
  const r = (a: number, b: number) => a + rnd() * (b - a);
  const add = (p: Partial<Part> & Pick<Part, 'region' | 'foot' | 'size'>) =>
    out.push({ shape: 'box', yaw: 0, at: [0, 0, 0], colour: '#8d9299', light: 0, ...p });

  // Citadel: a walled keep of pale spires.
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.283;
    const d = Math.sqrt(rnd()) * 0.1;
    const h = (0.15 * Math.pow(1 - d / 0.115, 1.6) + 0.018) * r(0.7, 1.15);
    const w = r(0.008, 0.017);
    const foot: [number, number] = [Math.cos(a) * d, Math.sin(a) * d];
    add({
      region: 0,
      foot,
      yaw: r(0, 3),
      size: [w, h, w * r(0.7, 1.2)],
      colour: '#aeb6c2',
      light: 1,
      lamp: '#ffd9a0',
    });
    if (h > 0.06)
      add({
        region: 0,
        shape: 'tube',
        foot,
        at: [0, h, 0],
        size: [w * 0.35, h * 0.35, w * 0.35],
        colour: '#c9d2de',
      });
  }
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 6.283;
    add({
      region: 0,
      foot: [Math.cos(a) * 0.135, Math.sin(a) * 0.135],
      yaw: -a + Math.PI / 2,
      size: [0.043, 0.013, 0.007],
      colour: '#8f98a5',
    });
    if (i % 3 === 0)
      add({
        region: 0,
        shape: 'tube',
        foot: [Math.cos(a) * 0.135, Math.sin(a) * 0.135],
        size: [0.013, 0.03, 0.013],
        colour: '#a4adba',
        light: 1,
        lamp: '#ffd9a0',
      });
  }

  // Forge: furnaces, stacks and glowing vents.
  for (let i = 0; i < 9; i++) {
    const foot: [number, number] = [r(-0.13, 0.13), r(-0.11, 0.11)];
    const s = r(0.022, 0.04);
    add({ region: 1, shape: 'dome', foot, size: [s, s * 0.9, s], colour: '#4c4441' });
    add({
      region: 1,
      shape: 'tube',
      foot,
      at: [0, s * 0.72, 0],
      size: [s * 0.5, s * 0.3, s * 0.5],
      colour: '#ff7a2a',
      light: 2,
      lamp: '#ff6a1c',
    });
    for (let k = 0; k < 2; k++) {
      const f: [number, number] = [foot[0] + r(-0.05, 0.05), foot[1] + r(-0.05, 0.05)];
      const h = r(0.05, 0.115);
      add({ region: 1, shape: 'tube', foot: f, size: [0.0095, h, 0.0095], colour: '#5b4f49' });
      add({
        region: 1,
        shape: 'tube',
        foot: f,
        at: [0, h, 0],
        size: [0.0078, 0.004, 0.0078],
        colour: '#ff9a4a',
        light: 2,
        lamp: '#ff7a24',
      });
    }
    add({
      region: 1,
      foot: [foot[0] + 0.03, foot[1]],
      yaw: r(0, 3),
      size: [0.045, 0.018, 0.02],
      colour: '#574c47',
      light: 1,
      lamp: '#ff9a50',
    });
  }

  // Arsenal: launch silos and dishes under the orbiting satellites.
  for (let i = 0; i < 7; i++) {
    for (let k = 0; k < 4; k++) {
      const foot: [number, number] = [(i - 3) * 0.036 + (k % 2) * 0.018, (k - 1.5) * 0.04];
      add({ region: 2, shape: 'tube', foot, size: [0.017, 0.016, 0.017], colour: '#5f7b7e' });
      add({
        region: 2,
        shape: 'tube',
        foot,
        at: [0, 0.016, 0],
        size: [0.0105, 0.0022, 0.0105],
        colour: '#37d6c5',
        light: 2,
        lamp: '#25b8a8',
      });
    }
  }
  for (const [x, z] of [
    [-0.16, 0.02],
    [0.16, -0.03],
    [0.02, 0.13],
  ] as [number, number][]) {
    add({ region: 2, shape: 'tube', foot: [x, z], size: [0.007, 0.085, 0.007], colour: '#9fb4b5' });
    add({
      region: 2,
      shape: 'dome',
      foot: [x, z],
      at: [0, 0.078, 0],
      size: [0.034, 0.012, 0.034],
      colour: '#5d7475',
      spin: 0.12,
    });
  }

  // Archive: a stepped vault inside rings of standing slabs.
  for (let k = 0; k < 5; k++)
    add({
      region: 3,
      foot: [0, 0],
      at: [0, k * 0.014, 0],
      yaw: 0.4,
      size: [0.1 - k * 0.018, 0.0145, 0.1 - k * 0.018],
      colour: '#b08a58',
      light: k > 2 ? 1 : 0,
      lamp: '#ffcf7a',
    });
  for (let ring = 0; ring < 3; ring++) {
    const n = 14 + ring * 8;
    for (let i = 0; i < n; i++) {
      if (rnd() < 0.16) continue;
      const a = (i / n) * 6.283 + ring;
      const d = 0.095 + ring * 0.034;
      add({
        region: 3,
        foot: [Math.cos(a) * d, Math.sin(a) * d],
        yaw: -a + Math.PI / 2,
        size: [0.012, r(0.022, 0.052), 0.0042],
        colour: '#c49b66',
      });
    }
  }

  // Frontier: open frames, slabs, cranes and floodlights. The busiest skyline on the planet.
  for (let b = 0; b < 11; b++) {
    const foot: [number, number] = [
      ((b % 4) - 1.5) * 0.062 + r(-0.012, 0.012),
      (Math.floor(b / 4) - 1) * 0.07 + r(-0.012, 0.012),
    ];
    const floors = 3 + Math.floor(r(0, 8));
    const w = r(0.026, 0.038);
    const yaw = r(-0.15, 0.15);
    for (const [cx, cz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      add({
        region: 4,
        foot,
        yaw,
        at: [(cx * w) / 2, 0, (cz * w) / 2],
        size: [0.0026, floors * 0.0125 + 0.012, 0.0026],
        colour: '#c8794f',
      });
    for (let f = 0; f < floors; f++) {
      const done = f < floors * 0.55;
      add({
        region: 4,
        foot,
        yaw,
        at: [0, f * 0.0125, 0],
        size: done ? [w, 0.0118, w] : [w * 1.08, 0.0022, w * 1.08],
        colour: done ? '#7b706a' : '#9a8d84',
        light: done ? 1 : 0,
        lamp: '#ffb45e',
      });
    }
    add({
      region: 4,
      foot,
      yaw,
      at: [0, floors * 0.0125 + 0.012, 0],
      size: [0.0036, 0.0036, 0.0036],
      colour: '#ff5a48',
      light: 2,
      lamp: '#ff3b2c',
    });
  }
  for (const [x, z, h, s] of [
    [-0.135, -0.02, 0.17, 0.16],
    [0.128, 0.05, 0.205, -0.12],
    [0.02, -0.125, 0.15, 0.1],
  ]) {
    const foot: [number, number] = [x, z];
    add({ region: 4, foot, size: [0.0052, h, 0.0052], colour: '#f0a63a' });
    add({
      region: 4,
      foot,
      at: [0.036, h - 0.004, 0],
      size: [0.115, 0.0034, 0.0042],
      colour: '#f0a63a',
      spin: s,
    });
    add({
      region: 4,
      foot,
      at: [-0.027, h - 0.012, 0],
      size: [0.013, 0.012, 0.009],
      colour: '#6d6a68',
      spin: s,
    });
    add({
      region: 4,
      foot,
      at: [0.077, h - 0.055, 0],
      size: [0.0011, 0.052, 0.0011],
      colour: '#c9c4bd',
      spin: s,
    });
    add({
      region: 4,
      foot,
      at: [0.077, h - 0.062, 0],
      size: [0.014, 0.007, 0.006],
      colour: '#a9633f',
      spin: s,
    });
    add({
      region: 4,
      foot,
      at: [0, h, 0],
      size: [0.0042, 0.0042, 0.0042],
      colour: '#ff5a48',
      light: 2,
      lamp: '#ff3b2c',
    });
  }
  for (let i = 0; i < 16; i++)
    add({
      region: 4,
      foot: [r(-0.17, 0.17), r(-0.15, 0.15)],
      yaw: r(0, 3),
      size: [r(0.01, 0.022), r(0.004, 0.011), 0.008],
      colour: ['#a8553c', '#4c6a72', '#8b8072'][i % 3],
      light: i % 2,
      lamp: '#ffb45e',
    });

  // Beacon: one tall light and a small harbour.
  add({ region: 5, shape: 'tube', foot: [0, 0], size: [0.034, 0.02, 0.034], colour: '#9aa9b5' });
  add({
    region: 5,
    shape: 'tube',
    foot: [0, 0],
    at: [0, 0.02, 0],
    size: [0.0165, 0.15, 0.0165],
    colour: '#dfe7ee',
    light: 1,
    lamp: '#bfe2ff',
  });
  add({
    region: 5,
    shape: 'tube',
    foot: [0, 0],
    at: [0, 0.166, 0],
    size: [0.022, 0.005, 0.022],
    colour: '#74828e',
  });
  add({
    region: 5,
    shape: 'dome',
    foot: [0, 0],
    at: [0, 0.171, 0],
    size: [0.0125, 0.02, 0.0125],
    colour: '#cfeaff',
    light: 2,
    lamp: '#9fd6ff',
  });
  for (let i = 0; i < 16; i++) {
    const a = rnd() * 6.283;
    const d = r(0.055, 0.12);
    add({
      region: 5,
      foot: [Math.cos(a) * d, Math.sin(a) * d],
      yaw: r(0, 3),
      size: [r(0.01, 0.019), r(0.007, 0.024), 0.011],
      colour: '#8fa0ac',
      light: 1,
      lamp: '#cfe8ff',
    });
  }
  return out;
}

const VERT = /* glsl */ `
attribute vec4 aFrameX, aFrameY; attribute vec3 aFrameZ, aAt, aSize, aColour, aLamp; attribute vec4 aInfo;
uniform float uP, uTime; uniform vec4 uQ;
varying vec3 vN, vC, vL, vLocal, vS; varying vec2 vI; varying float vRnd;
vec3 roty(vec3 v, float a){ float s = sin(a), c = cos(a); return vec3(c*v.x+s*v.z, v.y, c*v.z-s*v.x); }
vec3 qrot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz,v) + q.w*v); }
void main(){
  float grow = smoothstep(0.0,1.0,clamp((uP-0.572-aInfo.w*0.014)/0.022,0.0,1.0));
  float spin = aInfo.z*uTime;
  vec3 l = roty(aAt + position*aSize, spin); l.y *= grow;
  mat3 m = mat3(aFrameX.xyz, aFrameY.xyz, aFrameZ);
  vec3 up = aFrameY.xyz;
  vec3 w = up*aFrameY.w + m*l;
  vN = qrot(uQ, m*roty(normalize(normal/max(aSize,vec3(1e-4))), spin));
  vS = qrot(uQ, up); vC = aColour; vL = aLamp; vLocal = position*aSize; vI = aInfo.xy; vRnd = aFrameX.w;
  gl_Position = projectionMatrix*viewMatrix*vec4(qrot(uQ,w),1.0);
  if(grow < 0.001) gl_Position = vec4(2.0,2.0,2.0,1.0);
}`;

const FRAG = /* glsl */ `
precision highp float; uniform vec3 uSun; uniform float uTime, uDive;
varying vec3 vN, vC, vL, vLocal, vS; varying vec2 vI; varying float vRnd;
void main(){
  vec3 n = normalize(vN); float day = smoothstep(-0.08,0.2,dot(vS,uSun));
  float ao = 0.45 + 0.55*smoothstep(0.0,0.02,vLocal.y+vI.y*0.02);
  vec3 c = vC*(vec3(3.0,2.85,2.65)*max(dot(n,uSun),0.0)*day + vec3(0.055,0.062,0.08))*ao;
  if(vI.x > 1.5){
    float blink = vRnd > 0.5 && vL.r > 0.9 && vL.g < 0.1 ? 0.35+0.65*smoothstep(0.2,0.8,0.5+0.5*sin(uTime*2.2+vRnd*40.0)) : 1.0;
    c = vL*3.4*blink;
  } else if(vI.x > 0.5){
    vec2 g = vec2(vLocal.x+vLocal.z, vLocal.y)*vec2(250.0,230.0); vec2 id = floor(g), f = fract(g);
    float on = step(0.62, fract(sin(dot(id,vec2(12.99,78.23))+vRnd*91.0)*4375.5));
    float win = step(0.28,f.x)*step(f.x,0.72)*step(0.3,f.y)*step(f.y,0.75)*on*step(abs(dot(n,vS)),0.5);
    // Windows blur into an even glow when they are smaller than a pixel.
    float w = clamp(fwidth(g.y)*1.2,0.0,1.0); win = mix(win, 0.12, w);
    c += vL*win*mix(2.4,0.35,day);
  }
  gl_FragColor = vec4(c,1.0);
  ${OUTPUT} }`;

function shapeGeometry(shape: Shape): BufferGeometry {
  if (shape === 'box') return new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  if (shape === 'tube') return new CylinderGeometry(0.42, 0.5, 1, 14).translate(0, 0.5, 0);
  return new SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
}

/** Tangent frame at a point near a region centre. */
export function groundFrame(region: number, x: number, z: number, yaw: number) {
  const n = REGION_DIRS[region];
  const east = new Vector3(0, 1, 0).cross(n).normalize();
  const south = new Vector3().crossVectors(east, n).normalize();
  const up = n
    .clone()
    .multiplyScalar(R_RUIN)
    .addScaledVector(east, x)
    .addScaledVector(south, z)
    .normalize();
  const ax = east.clone().addScaledVector(up, -east.dot(up)).normalize().applyAxisAngle(up, yaw);
  const az = new Vector3().crossVectors(ax, up).normalize();
  return { ax, up, az };
}

function instanced(shape: Shape, parts: Part[]) {
  const base = shapeGeometry(shape);
  const g = new InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.getAttribute('position'));
  g.setAttribute('normal', base.getAttribute('normal'));
  const n = parts.length;
  const buf = (k: number) => new Float32Array(n * k);
  const a = {
    aFrameX: buf(4),
    aFrameY: buf(4),
    aFrameZ: buf(3),
    aAt: buf(3),
    aSize: buf(3),
    aColour: buf(3),
    aLamp: buf(3),
    aInfo: buf(4),
  };
  const c = new Color();
  parts.forEach((p, i) => {
    const f = groundFrame(p.region, p.foot[0], p.foot[1], p.yaw);
    a.aFrameX.set(
      [f.ax.x, f.ax.y, f.ax.z, (Math.sin(p.foot[0] * 913 + p.foot[1] * 377) + 1) / 2],
      i * 4,
    );
    a.aFrameY.set([f.up.x, f.up.y, f.up.z, R_RUIN * 0.9985], i * 4);
    a.aFrameZ.set([f.az.x, f.az.y, f.az.z], i * 3);
    a.aAt.set(p.at, i * 3);
    a.aSize.set(p.size, i * 3);
    c.set(p.colour).toArray(a.aColour, i * 3);
    c.set(p.lamp ?? '#000').toArray(a.aLamp, i * 3);
    a.aInfo.set([p.light, p.at[1] > 0.001 ? 1 : 0, p.spin ?? 0, p.region / 5], i * 4);
  });
  for (const [k, v] of Object.entries(a))
    g.setAttribute(k, new InstancedBufferAttribute(v, v.length / n));
  g.instanceCount = n;
  g.boundingSphere = new Sphere(new Vector3(), 1e5);
  return g;
}

const SKILLS = skillGroups.flatMap((g, group) => g.skills.map((name) => ({ name, group })));

function satelliteGeometry() {
  const tint = (g: BufferGeometry, hex: string) => {
    const c = new Color(hex);
    const n = g.getAttribute('position').count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    g.setAttribute('color', new BufferAttribute(col, 3));
    return g;
  };
  return mergeGeometries([
    tint(new BoxGeometry(1, 0.8, 0.8), '#d9dde0'),
    tint(new BoxGeometry(1.7, 0.05, 0.75).translate(1.55, 0, 0), '#27477d'),
    tint(new BoxGeometry(1.7, 0.05, 0.75).translate(-1.55, 0, 0), '#27477d'),
    tint(new CylinderGeometry(0.42, 0.12, 0.3, 12).translate(0, 0.55, 0), '#e9d9b0'),
  ])!;
}

/** One satellite per skill. Choosing a skill in the panel lights its satellite and its peers. */
function Satellites() {
  const ref = useRef<InstancedMesh>(null);
  const geo = useMemo(satelliteGeometry, []);
  const tools = useMemo(
    () => ({ o: new Object3D(), m: new Matrix4(), c: new Color(), q: new Quaternion() }),
    [],
  );
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const { o, c } = tools;
    const { skill } = useStore.getState();
    const peers = skill
      ? new Set(
          Object.values(projectSkills)
            .filter((s) => s.includes(skill))
            .flat(),
        )
      : null;
    const f = groundFrame(2, 0, 0, 0);
    const show = smooth(frame.p, 0.585, 0.61);
    SKILLS.forEach((s, i) => {
      const inGroup = skillGroups[s.group].skills;
      const k = inGroup.indexOf(s.name) / inGroup.length;
      const rad = 0.13 + s.group * 0.05;
      const a = k * Math.PI * 2 + frame.time * (0.2 - s.group * 0.024) * (s.group % 2 ? -1 : 1);
      const alt = 0.12 + s.group * 0.022 + Math.sin(a * 2 + s.group) * 0.012;
      o.position
        .copy(f.up)
        .multiplyScalar(R_RUIN + alt)
        .addScaledVector(f.ax, Math.cos(a) * rad)
        .addScaledVector(f.az, Math.sin(a) * rad);
      o.up.copy(f.up);
      o.lookAt(0, 0, 0);
      o.rotateZ(a);
      const chosen = s.name === skill;
      o.scale.setScalar(0.0056 * show * (chosen ? 1.9 : 1));
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      if (chosen) c.setRGB(1.6, 9, 8);
      else if (peers?.has(s.name)) c.setRGB(1, 2.4, 2.2);
      else c.setRGB(1, 1, 1).multiplyScalar(skill ? 0.35 : 1);
      mesh.setColorAt(i, c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geo, undefined, SKILLS.length]} frustumCulled={false}>
      <meshStandardMaterial vertexColors metalness={0.55} roughness={0.38} />
    </instancedMesh>
  );
}

const beamMaterial = () =>
  new ShaderMaterial({
    uniforms: { ...U, uI: { value: 0 } },
    vertexShader: `varying vec3 vP, vN, vV; void main(){ vP = position; vec4 v = modelViewMatrix*vec4(position,1.0); vV = -v.xyz; vN = normalMatrix*normal; gl_Position = projectionMatrix*v; }`,
    fragmentShader: /* glsl */ `
varying vec3 vP, vN, vV; uniform float uI, uTime;
void main(){ float h = clamp(vP.y,0.0,1.0); float f = pow(abs(dot(normalize(vN),normalize(vV))),2.4);
  float pulse = 0.88 + 0.12*sin(uTime*1.4 - h*9.0);
  gl_FragColor = vec4(vec3(0.42,0.78,1.15)*f*pow(1.0-h,1.5)*uI*pulse,1.0);
  ${OUTPUT} }`,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });

export function Structures() {
  const planet = useRef<Group>(null);
  const beam = useRef<Group>(null);
  const s = useMemo(() => {
    const parts = layout();
    const f = groundFrame(5, 0, 0, 0);
    return {
      geos: (['box', 'tube', 'dome'] as Shape[]).map((k) =>
        instanced(
          k,
          parts.filter((p) => p.shape === k),
        ),
      ),
      mat: new ShaderMaterial({
        uniforms: { ...U, uQ: U.uRuinQ },
        vertexShader: VERT,
        fragmentShader: FRAG,
      }),
      beam: beamMaterial(),
      cone: new CylinderGeometry(0.15, 0.007, 1, 40, 1, true).translate(0, 0.5, 0),
      foot: f.up.clone().multiplyScalar(R_RUIN + 0.18),
      beamQ: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), f.up),
    };
  }, []);
  useEffect(
    () => () => {
      s.geos.forEach((g) => g.dispose());
      s.mat.dispose();
      s.beam.dispose();
      s.cone.dispose();
    },
    [s],
  );
  useFrame(() => {
    planet.current?.quaternion.copy(U.uRuinQ.value);
    const st = useStore.getState();
    const fired = smooth(frame.p, 0.925, 0.975);
    const near = st.focus === 5 || st.open === 'contact' ? 0.5 : 0;
    const want = Math.max(fired * 2.1, near * smooth(frame.p, 0.6, 0.63));
    s.beam.uniforms.uI.value += (want - s.beam.uniforms.uI.value) * Math.min(1, frame.dt * 5);
    beam.current?.scale.set(1 + fired * 1.2, 0.9 + fired * 5.5, 1 + fired * 1.2);
  });
  return (
    <Stage from={0.57} to={2}>
      {s.geos.map((g, i) => (
        <mesh key={i} geometry={g} material={s.mat} frustumCulled={false} />
      ))}
      <group ref={planet}>
        <Satellites />
        <group ref={beam} position={s.foot} quaternion={s.beamQ}>
          <mesh geometry={s.cone} material={s.beam} renderOrder={5} frustumCulled={false} />
        </group>
      </group>
    </Stage>
  );
}
