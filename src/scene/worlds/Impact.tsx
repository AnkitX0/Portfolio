/**
 * Everything violent: tidal dust, contact flash, shockwave, dust cloud, instanced rock and the
 * molten core. All positions are functions of progress; only slow drift uses the clock.
 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  ShaderMaterial,
  Sphere,
  Vector3,
  type Group,
} from 'three';
import { range, smooth } from '../../scroll/timeline';
import { frame, U, type Baked } from '../frame';
import { NOISE, OUTPUT, ROTATE } from '../glsl';
import { onSphere, seeded } from '../random';
import { Stage } from '../Stage';
import { R_RUIN } from './motion';

const huge = new Sphere(new Vector3(), 1e5);

function dustField(count: number) {
  const rnd = seeded(303);
  const dir = new Float32Array(count * 3);
  const r = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    dir.set(onSphere(rnd), i * 3);
    r.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(dir, 3));
  g.setAttribute('aRand', new BufferAttribute(r, 4));
  g.boundingSphere = huge;
  return g;
}

/** Half the grains bridge the gap before impact; all of them join the blast and the disc. */
const dustMaterial = () =>
  new ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */ `
attribute vec4 aRand; uniform float uP, uTime, uDpr, uHeight; uniform vec3 uKernel, uEmber, uAxis;
varying vec3 vCol; varying float vA;
vec3 roty(vec3 v, float a){ float s = sin(a), c = cos(a); return vec3(c*v.x+s*v.z, v.y, c*v.z-s*v.x); }
void main(){
  vec3 d = position; float side = aRand.x < 0.5 ? 1.0 : -1.0;
  vec3 from = side > 0.0 ? uKernel : uEmber, to = side > 0.0 ? uEmber : uKernel;
  vec3 ax = normalize(to-from); float gap = length(to-from);
  // Tidal stream: lifts off the facing side, arcs across, thickens as the worlds close in.
  float u = fract(aRand.y + uTime*0.012*(0.5+aRand.z) + uP*1.6);
  vec3 perp = normalize(cross(ax, vec3(0.12,1.0,0.31))); vec3 perp2 = cross(ax,perp);
  float ang = aRand.w*6.2831 + u*1.8*side;
  float wide2 = pow(abs(u*2.0-1.0),1.6);
  float rr = pow(aRand.z,0.8)*(0.10+0.80*wide2) + 0.05;
  vec3 tide = from + ax*mix(0.80, gap-0.80, u) + (perp*cos(ang) + perp2*sin(ang))*rr;
  vec3 wob = vec3(sin(u*9.0+d.x*5.0+aRand.w*3.0), sin(u*7.0+d.y*6.0+1.7), sin(u*8.0+d.z*5.0+4.1));
  tide += wob*0.13*(0.4+aRand.z) + d*0.10;
  float tideOn = smoothstep(0.13,0.27,uP);
  // Blast: a hot shell that slows, flattens and winds into a disc, then settles on Ruinworld.
  float b = clamp((uP-0.322)/0.16,0.0,1.0); float be = 1.0-pow(1.0-b,2.8);
  vec3 bd = normalize(d*vec3(1.0,0.62,1.0));
  float reach = 0.7 + (0.8 + 5.4*pow(aRand.y,1.8))*be;
  vec3 blast = bd*reach;
  float s = smoothstep(0.40,0.565,uP);
  float rad = mix(1.55,3.7,pow(aRand.y,1.5));
  float turn = -2.6*(1.0-s)*(1.0-s) + uTime*0.03*s/rad;
  vec3 disc = roty(vec3(normalize(d.xz+0.0001)*rad, d.y*0.10*rad).xzy, turn);
  disc = mix(disc, normalize(disc + vec3(0.0,d.y*0.8,0.0))*1.27, smoothstep(0.45+aRand.z*0.09,0.56,uP)*step(0.36,aRand.w));
  vec3 q = mix(tide, blast, smoothstep(0.322,0.336,uP));
  q = mix(q, disc, smoothstep(0.42,0.52,uP));
  vec4 v = viewMatrix*vec4(q,1.0); gl_Position = projectionMatrix*v;
  float heat = smoothstep(0.31,0.335,uP)*(1.0-smoothstep(0.40,0.56,uP));
  vec3 cool = side > 0.0 ? vec3(0.34,0.62,0.95) : vec3(1.0,0.50,0.24);
  vCol = mix(cool, mix(vec3(1.0,0.30,0.08),vec3(1.0,0.72,0.40),aRand.z), max(heat, smoothstep(0.24,0.32,uP)*0.55));
  float life = smoothstep(0.0,0.12,u)*smoothstep(1.0,0.88,u);
  float before = tideOn*life*(1.0-smoothstep(0.322,0.336,uP));
  float after = smoothstep(0.322,0.336,uP)*mix(1.0,0.5,b)*(1.0-smoothstep(0.52,0.60,uP)*0.86);
  vA = (before*0.26 + after*0.20)*smoothstep(0.35,1.4,-v.z);
  gl_PointSize = clamp((0.012+0.034*aRand.z*aRand.z)*(1.0+heat*0.8)*uHeight*uDpr*1.6/-v.z, 1.0, 13.0*uDpr);
}`,
    fragmentShader: /* glsl */ `
varying vec3 vCol; varying float vA; void main(){ float d = length(gl_PointCoord*2.0-1.0);
  gl_FragColor = vec4(vCol*vA*smoothstep(1.0,0.0,d)*0.62,1.0);
  ${OUTPUT} }`,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });

function rockField(count: number) {
  const rnd = seeded(707);
  const base = new IcosahedronGeometry(1, 1);
  const p = base.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k =
      0.78 +
      0.3 * Math.sin(x * 5.1 + y * 3.3) * Math.sin(z * 4.7 + y * 2.1) +
      0.12 * Math.sin(x * 11 + z * 9);
    p.setXYZ(i, x * k * 1.25, y * k * 0.8, z * k);
  }
  base.computeVertexNormals();
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', p);
  g.setAttribute('normal', base.getAttribute('normal'));
  const dir = new Float32Array(count * 3);
  const r = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    dir.set(onSphere(rnd), i * 3);
    r.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  }
  g.setAttribute('aDir', new InstancedBufferAttribute(dir, 3));
  g.setAttribute('aRand', new InstancedBufferAttribute(r, 4));
  g.instanceCount = count;
  g.boundingSphere = huge;
  return g;
}

/** Fine debris: blasted out, wound into a disc, then a thin permanent belt around Ruinworld. */
const rockMaterial = () =>
  new ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */ `
attribute vec3 aDir; attribute vec4 aRand; uniform float uP, uTime, uDive; varying vec3 vN, vW; varying float vHeat;
${ROTATE}
vec3 roty(vec3 v, float a){ float s = sin(a), c = cos(a); return vec3(c*v.x+s*v.z, v.y, c*v.z-s*v.x); }
void main(){
  float b = clamp((uP-0.326)/0.17,0.0,1.0), be = 1.0-pow(1.0-b,2.5);
  vec3 bd = normalize(aDir*vec3(1.0,0.8,1.0) + (aRand.w>0.9 ? vec3(0,0,1.4) : vec3(0.0)));
  vec3 blast = bd*(0.55 + (1.2+6.5*aRand.y*aRand.y)*be);
  bool belt = aRand.w < 0.42;
  float rad = belt ? mix(1.72,2.20,aRand.y) : 1.0;
  float s = smoothstep(0.41+aRand.x*0.03,0.55+aRand.x*0.02,uP);
  vec3 flat3 = vec3(normalize(aDir.xz+0.0001)*rad, (aRand.z-0.5)*0.10);
  vec3 ring = roty(flat3.xzy, uTime*0.045/pow(rad,1.5));
  ring = qrot(qaxis(normalize(vec3(1.0,0.0,0.45)),0.36), ring);
  vec3 goal = belt ? ring : aDir*1.12;
  vec3 c = roty(mix(blast,goal,s), -2.1*s*(1.0-s)*1.7);
  float size = (0.006+0.030*pow(aRand.z,5.0))*smoothstep(0.326,0.345,uP);
  size *= belt ? mix(1.0,0.62,s) : 1.0-smoothstep(0.92,1.0,s);
  size *= 1.0-uDive;
  vec4 q = qaxis(normalize(aRand.xyz-0.5), aRand.x*6.0 + be*9.0 + uTime*0.35*(aRand.y-0.3));
  vec3 w = c + qrot(q, position)*size; vN = qrot(q,normal); vW = w;
  vHeat = smoothstep(0.326,0.34,uP)*(1.0-smoothstep(0.40+aRand.x*0.05,0.53+aRand.x*0.05,uP));
  gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0);
}`,
    fragmentShader: /* glsl */ `
precision highp float; uniform vec3 uSun; uniform float uP; varying vec3 vN, vW; varying float vHeat;
void main(){ vec3 n = normalize(vN);
  float b = dot(vW,uSun), m = length(vW-uSun*b);
  float shadow = (uP>0.55 && b<0.0) ? smoothstep(1.20,1.30,m) : 1.0;
  vec3 c = vec3(0.105,0.086,0.076)*(max(dot(n,uSun),0.0)*3.0*shadow+0.02);
  c += vHeat*vec3(3.2,0.8,0.14)*(0.35+0.65*max(dot(n,-normalize(vW)),0.0));
  gl_FragColor = vec4(c,1.0);
  ${OUTPUT} }`,
  });

const quadVert = `varying vec2 vUv; void main(){ vUv = uv*2.0-1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;

const flashMaterial = () =>
  new ShaderMaterial({
    uniforms: { ...U, uI: { value: 0 } },
    vertexShader: quadVert,
    fragmentShader: /* glsl */ `
precision highp float; precision highp int; varying vec2 vUv; uniform float uI, uP;
${NOISE}
void main(){ vec2 q = vUv; float r = length(q), a = atan(q.y,q.x);
  float rays = 0.5 + 0.9*noise(vec3(cos(a)*3.2,sin(a)*3.2,uP*26.0)) + 0.5*noise(vec3(cos(a)*9.0,sin(a)*9.0,uP*40.0));
  float core = exp(-r*r*150.0)*3.4, glow = exp(-r*9.0)*0.85*rays + exp(-r*3.6)*0.10*rays;
  float streak = exp(-abs(q.y)*120.0)*exp(-abs(q.x)*3.4)*0.75;
  vec3 c = vec3(1.0,0.96,0.90)*core + vec3(1.0,0.50,0.20)*glow + vec3(0.55,0.75,1.0)*streak;
  gl_FragColor = vec4(c*uI*smoothstep(1.0,0.6,r),1.0);
  ${OUTPUT} }`,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });

const ringMaterial = () =>
  new ShaderMaterial({
    uniforms: { ...U, uT: { value: 0 }, uSoft: { value: 1.5 } },
    vertexShader: quadVert,
    fragmentShader: /* glsl */ `
precision highp float; precision highp int; varying vec2 vUv; uniform float uT, uSoft;
${NOISE}
void main(){ float r = length(vUv), a = atan(vUv.y,vUv.x);
  float n = fbm(vec3(cos(a)*3.0,sin(a)*3.0,r*5.0),5);
  float edge = 0.86 + n*0.035; float d = r-edge;
  float front = exp(-abs(d)*(d>0.0?150.0:36.0));
  float wake = smoothstep(0.30,0.86,r)*step(d,0.0)*(0.10+0.55*pow(max(n+0.25,0.0),1.5));
  vec3 c = mix(vec3(1.0,0.34,0.10),vec3(1.0,0.90,0.78),front)*(front*2.4+wake);
  float k = uSoft*pow(1.0-uT,1.3)*smoothstep(0.0,0.05,uT);
  gl_FragColor = vec4(c*k,1.0);
  ${OUTPUT} }`,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });

const coreMaterial = () =>
  new ShaderMaterial({
    uniforms: { ...U, uI: { value: 1 } },
    vertexShader: `varying vec3 vP, vN, vW; void main(){ vP = position; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*position); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `
precision highp float; precision highp int; varying vec3 vP, vN, vW; uniform float uTime, uI;
${NOISE}
void main(){ vec3 p = vP*2.6; float w = fbm(p + uTime*0.03,4);
  float n = fbm(p*1.7 + w*2.4 - uTime*0.02,6); float crust = smoothstep(-0.10,0.26,n);
  float f = pow(1.0-abs(dot(normalize(vN),normalize(cameraPosition-vW))),2.0);
  vec3 c = mix(vec3(3.2,1.05,0.20), vec3(0.42,0.060,0.018), crust) + vec3(2.2,1.6,0.7)*smoothstep(0.0,-0.35,n);
  gl_FragColor = vec4((c + vec3(1.6,0.4,0.08)*f)*uI,1.0);
  ${OUTPUT} }`,
  });

export function Impact({ baked }: { baked: Baked }) {
  const flash = useRef<Group>(null);
  const ring = useRef<Group>(null);
  const cores = useRef<Group>(null);
  const ruinCore = useRef<Group>(null);
  const m = useMemo(
    () => ({
      dust: dustField(baked.tier.dust),
      dustMat: dustMaterial(),
      rocks: rockField(baked.tier.rocks),
      rockMat: rockMaterial(),
      flash: flashMaterial(),
      ring: ringMaterial(),
      core: coreMaterial(),
      ruinCore: coreMaterial(),
    }),
    [baked],
  );
  useEffect(() => () => Object.values(m).forEach((x) => x.dispose()), [m]);

  // Without the HDR pass, additive light clips early, so weaker devices get gentler light.
  const soft = baked.tier.post ? 1 : 0.24;
  useFrame(({ camera }) => {
    const p = frame.p;
    if (flash.current) {
      // Builds from first contact, peaks once, and decays smoothly. Never strobes.
      const rise = Math.pow(smooth(p, 0.286, 0.345), 2.2);
      const i = rise * (1 - smooth(p, 0.346, 0.41));
      m.flash.uniforms.uI.value = i * soft;
      flash.current.visible = i > 0.002;
      const k = 1.2 + 7.5 * smooth(p, 0.3, 0.36);
      flash.current.scale.setScalar(k);
      flash.current.position.copy(U.uKernel.value).lerp(U.uEmber.value, 0.51);
      flash.current.quaternion.copy(camera.quaternion);
    }
    if (ring.current) {
      const t = range(p, 0.336, 0.45);
      ring.current.visible = t > 0 && t < 1;
      m.ring.uniforms.uT.value = t;
      m.ring.uniforms.uSoft.value = 1.5 * soft;
      ring.current.scale.setScalar(0.4 + 8.5 * (1 - Math.pow(1 - t, 2)));
    }
    if (cores.current) {
      cores.current.visible = p > 0.295 && p < 0.4;
      const s = 0.66 * (1 - smooth(p, 0.345, 0.395));
      m.core.uniforms.uI.value = 0.7 + 0.5 * smooth(p, 0.31, 0.35);
      cores.current.children[0].position.copy(U.uKernel.value);
      cores.current.children[1].position.copy(U.uEmber.value);
      cores.current.children.forEach((c) => c.scale.setScalar(Math.max(0.0001, s)));
    }
    if (ruinCore.current) {
      ruinCore.current.visible = p > 0.4 && p < 0.6;
      const s = R_RUIN * (0.12 + 0.6 * smooth(p, 0.4, 0.5)) * smooth(p, 0.4, 0.42);
      ruinCore.current.scale.setScalar(Math.max(0.0001, s));
      m.ruinCore.uniforms.uI.value = 0.75;
    }
  });

  return (
    <>
      <Stage from={0.13} to={0.66}>
        <points geometry={m.dust} material={m.dustMat} frustumCulled={false} renderOrder={4} />
      </Stage>
      <Stage from={0.32} to={2}>
        <mesh geometry={m.rocks} material={m.rockMat} frustumCulled={false} />
      </Stage>
      <group ref={cores}>
        <mesh material={m.core}>
          <sphereGeometry args={[1, 48, 32]} />
        </mesh>
        <mesh material={m.core}>
          <sphereGeometry args={[1, 48, 32]} />
        </mesh>
      </group>
      <group ref={ruinCore}>
        <mesh material={m.ruinCore}>
          <sphereGeometry args={[1, 64, 48]} />
        </mesh>
      </group>
      <group ref={ring} rotation={[-1.18, 0.3, 0]}>
        <mesh material={m.ring} renderOrder={5}>
          <planeGeometry args={[2, 2]} />
        </mesh>
      </group>
      <group ref={flash}>
        <mesh material={m.flash} renderOrder={6}>
          <planeGeometry args={[2, 2]} />
        </mesh>
      </group>
    </>
  );
}
