import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  ShaderMaterial,
  Sphere,
  Vector3,
  type Group,
} from 'three';
import { useStore, allVisited } from '../../store';
import { frame, U, type Baked } from '../frame';
import { NOISE, OUTPUT } from '../glsl';
import { onSphere, seeded } from '../random';

const huge = new Sphere(new Vector3(), 1e5);

/** Approximate star colours from cool red to hot blue. */
const TEMPS = ['#ffb27a', '#ffd0a3', '#ffe9d2', '#fff8f2', '#e4ecff', '#bcd2ff', '#a3c0ff'].map(
  (c) => new Color(c),
);

function starField(count: number) {
  const rnd = seeded(7);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const size = new Float32Array(count * 2);
  const pole = new Vector3(0.42, 0.86, -0.28).normalize();
  for (let i = 0; i < count; i++) {
    let v = new Vector3(...onSphere(rnd));
    // A third of the stars are pulled toward the galactic band.
    if (rnd() < 0.36) v = v.addScaledVector(pole, -v.dot(pole) * (0.72 + rnd() * 0.2)).normalize();
    v.multiplyScalar(150);
    v.toArray(pos, i * 3);
    const mag = Math.pow(rnd(), 7);
    TEMPS[Math.floor(rnd() * TEMPS.length)].toArray(col, i * 3);
    size[i * 2] = 0.75 + mag * 3.6;
    size[i * 2 + 1] = 0.2 + rnd() * 0.45 + mag * 1.9;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.setAttribute('aSize', new BufferAttribute(size, 2));
  g.boundingSphere = huge;
  return g;
}

const starMaterial = () =>
  new ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */ `
attribute vec2 aSize; attribute vec3 color; uniform float uTime, uDpr, uDoom; uniform vec2 uPointer;
varying vec3 vCol; varying float vBig;
void main(){
  vec4 c = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0);
  gl_Position = c;
  vec2 ndc = c.xy/c.w; float near = c.w > 0.0 ? smoothstep(0.34,0.0,distance(ndc,uPointer)) : 0.0;
  float tw = 0.82 + 0.18*sin(uTime*(0.6+aSize.x*0.5) + position.x*3.1 + position.y*1.7);
  vCol = mix(color, vec3(1.0,0.45,0.35), uDoom*0.45)*aSize.y*tw*(1.0+near*2.6);
  gl_PointSize = (aSize.x*(1.0+near*0.55)+0.6)*uDpr; vBig = smoothstep(2.0,4.0,aSize.x);
}`,
    fragmentShader: /* glsl */ `
varying vec3 vCol; varying float vBig;
void main(){ vec2 q = gl_PointCoord*2.0-1.0; float d = length(q);
  float a = exp(-d*d*3.4); a += vBig*0.35*exp(-abs(q.x)*9.0)*exp(-abs(q.y)*2.0) + vBig*0.35*exp(-abs(q.y)*9.0)*exp(-abs(q.x)*2.0);
  gl_FragColor = vec4(vCol*a*smoothstep(1.0,0.75,d),1.0);
  ${OUTPUT} }`,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });

/** Logarithmic spiral arms: warm crowded core, cool ragged edges. */
function spiralField(count: number) {
  const rnd = seeded(101);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const warm = new Color('#ffcf9a');
  const mid = new Color('#cfd6ff');
  const cool = new Color('#6f9dff');
  const pink = new Color('#ff6f91');
  const c = new Color();
  const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 0.9;
  for (let i = 0; i < count; i++) {
    const bulge = rnd() < 0.2;
    let r: number;
    let a: number;
    let y: number;
    if (bulge) {
      r = Math.pow(rnd(), 2) * 0.24;
      a = rnd() * Math.PI * 2;
      y = gauss() * 0.075 * (1 - r * 2);
    } else {
      r = 0.1 + Math.pow(rnd(), 0.75) * 0.9;
      const arm = Math.floor(rnd() * 2) * Math.PI + (rnd() < 0.25 ? Math.PI / 2 : 0);
      a = arm + Math.log(r / 0.1) * 2.35 + (gauss() * 0.36) / (0.45 + r);
      y = gauss() * 0.016;
    }
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = Math.sin(a) * r;
    c.copy(warm)
      .lerp(mid, Math.min(1, r * 2.2))
      .lerp(cool, Math.max(0, r - 0.35) * 1.3);
    if (!bulge && rnd() < 0.035) c.copy(pink);
    c.multiplyScalar(0.35 + rnd() * 0.8);
    c.toArray(col, i * 3);
    size[i] = 0.6 + Math.pow(rnd(), 5) * 2.2;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.setAttribute('aSize', new BufferAttribute(size, 1));
  g.boundingSphere = huge;
  return g;
}

const galaxyPoints = () =>
  new ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */ `
attribute float aSize; attribute vec3 color; varying vec3 vCol; uniform float uDpr, uHeight, uDoom;
void main(){ vec4 v = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*v;
  gl_PointSize = aSize*uDpr*uHeight/900.0*1.25; vCol = color*(1.0-uDoom*0.55); }`,
    fragmentShader: /* glsl */ `
varying vec3 vCol; void main(){ float d = length(gl_PointCoord*2.0-1.0);
  gl_FragColor = vec4(vCol*exp(-d*d*3.0)*0.22,1.0);
  ${OUTPUT} }`,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });

/** Unresolved starlight and dust lanes under the particles. kind 0 spiral, 1 edge-on, 2 elliptical. */
const galaxyHaze = (kind: number) =>
  new ShaderMaterial({
    defines: { KIND: kind },
    uniforms: U,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv*2.0-1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
precision highp float; precision highp int; varying vec2 vUv; uniform float uDoom;
${NOISE}
void main(){ vec2 q = vUv; float r = length(q); vec3 c = vec3(0.0);
#if KIND == 0
  float a = atan(q.y,q.x) - log(max(r,0.02)/0.1)*2.35;
  float n = fbm(vec3(q*5.0,2.0),5);
  float arm = pow(0.5+0.5*cos(a*2.0 + n*1.6),1.7);
  float dust = pow(0.5+0.5*cos(a*2.0 + 1.0 + n*2.2),7.0)*smoothstep(0.07,0.24,r);
  float disc = exp(-r*3.7)*smoothstep(1.0,0.6,r);
  c = mix(vec3(0.62,0.40,0.25),vec3(0.17,0.27,0.62),smoothstep(0.06,0.6,r))*disc*(0.30+arm*1.35)*(0.75+n);
  c *= 1.0-dust*0.82;
  c += vec3(1.5,1.02,0.62)*exp(-r*r*150.0)*1.1 + vec3(0.8,0.5,0.28)*exp(-r*14.0)*0.6;
#elif KIND == 1
  float n = fbm(vec3(q.x*7.0,q.y*30.0,5.0),5);
  float disc = exp(-abs(q.x)*3.0)*exp(-pow(abs(q.y)*(20.0+abs(q.x)*14.0),1.25))*smoothstep(1.0,0.7,abs(q.x));
  float bulge = exp(-length(q*vec2(1.0,1.65))*13.0);
  c = vec3(0.60,0.52,0.56)*disc*1.2 + vec3(1.05,0.72,0.46)*bulge*1.5;
  float lane = exp(-pow((q.y + 0.006 + n*0.016)*62.0,2.0))*smoothstep(0.75,0.1,abs(q.x));
  c *= 1.0-lane*0.88;
#else
  float e = length(q*vec2(1.0,1.36));
  c = vec3(0.60,0.46,0.36)*(exp(-e*5.5)*0.30 + exp(-e*e*120.0)*0.65)*smoothstep(1.0,0.5,r);
#endif
  gl_FragColor = vec4(c*(1.0-uDoom*0.5),1.0);
  ${OUTPUT} }`,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });

/** The easter egg: a lensed ring that opens once every region has been visited. */
const wormholeMaterial = () =>
  new ShaderMaterial({
    uniforms: { ...U, uOpen: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv*2.0-1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
precision highp float; precision highp int; varying vec2 vUv; uniform float uTime, uOpen;
${NOISE}
void main(){ vec2 q = vUv/max(uOpen,0.001); float r = length(q), a = atan(q.y,q.x);
  float sw = a + 2.6*log(max(r,0.02)) - uTime*0.22;
  float n = fbm(vec3(cos(sw)*2.0,sin(sw)*2.0,r*3.0 - uTime*0.10),5);
  float ring = exp(-pow((r-0.46)*17.0,2.0));
  float inside = smoothstep(0.46,0.40,r), depth = fbm(vec3(cos(sw)*1.4,sin(sw)*1.4,1.2/(r+0.12)+uTime*0.25),5);
  vec3 c = ring*vec3(0.42,0.95,1.05)*(0.75+n*2.0);
  c += inside*mix(vec3(0.02,0.16,0.20),vec3(0.75,0.34,0.12),smoothstep(-0.1,0.35,depth))*(0.35+r*1.5);
  c += exp(-max(r-0.46,0.0)*7.5)*(1.0-inside)*(0.35+n)*vec3(0.10,0.40,0.46);
  float al = smoothstep(1.0,0.72,r);
  gl_FragColor = vec4(c*al*uOpen, inside*uOpen);
  ${OUTPUT} }`,
    transparent: true,
    premultipliedAlpha: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });

export function Sky({ baked }: { baked: Baked }) {
  const spiral = useRef<Group>(null);
  const spin = useRef<Group>(null);
  const hole = useRef<Group>(null);

  const s = useMemo(
    () => ({
      stars: starField(baked.tier.stars),
      starMat: starMaterial(),
      arms: spiralField(baked.tier.galaxy),
      armMat: galaxyPoints(),
      haze: [galaxyHaze(0), galaxyHaze(1), galaxyHaze(2)],
      hole: wormholeMaterial(),
      dome: new ShaderMaterial({
        uniforms: { ...U, uSky: { value: baked.sky } },
        side: BackSide,
        depthWrite: false,
        depthTest: false,
        vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 c = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0); gl_Position = c; }`,
        fragmentShader: /* glsl */ `
uniform samplerCube uSky; uniform float uDoom; uniform vec3 uSun; varying vec3 vDir;
void main(){ vec3 d = normalize(vDir); vec3 c = textureCube(uSky,d).rgb; c *= c;
  float l = dot(c,vec3(0.3,0.5,0.2));
  c = mix(c, vec3(l*3.2+0.0085,l*0.66+0.0012,l*0.52+0.0014), uDoom*0.85);
  gl_FragColor = vec4(c*1.25,1.0);
  ${OUTPUT} }`,
      }),
    }),
    [baked],
  );

  useEffect(
    () => () => {
      s.stars.dispose();
      s.arms.dispose();
      [s.starMat, s.armMat, s.hole, s.dome, ...s.haze].forEach((m) => m.dispose());
    },
    [s],
  );

  useFrame(({ camera }) => {
    if (spin.current) spin.current.rotation.y = -frame.time * 0.006;
    const open = s.hole.uniforms.uOpen;
    const goal = allVisited(useStore.getState().visited) ? 1 : 0;
    open.value += (goal - open.value) * Math.min(1, frame.dt * 0.9);
    if (hole.current) {
      hole.current.visible = open.value > 0.003;
      hole.current.quaternion.copy(camera.quaternion);
      // Sits in clear sky on both wide and tall screens.
      hole.current.position.set(-24.5 + frame.portrait * 21.1, 7.2 - frame.portrait * 4.5, -48);
      hole.current.scale.setScalar(1 - frame.portrait * 0.35);
    }
  });

  const tall = (landscape: [number, number, number], portrait: [number, number, number]) =>
    innerWidth / innerHeight < 0.9 ? portrait : landscape;

  return (
    <>
      <mesh material={s.dome} frustumCulled={false} renderOrder={-10}>
        <sphereGeometry args={[60, 32, 16]} />
      </mesh>
      <points geometry={s.stars} material={s.starMat} frustumCulled={false} renderOrder={-9} />
      <group
        ref={spiral}
        position={tall([-17, 13.5, -72], [7, 21, -80])}
        rotation={[0.98, 0.1, 0.42]}
        scale={12}
      >
        <group ref={spin}>
          <points geometry={s.arms} material={s.armMat} renderOrder={-7} />
          <mesh material={s.haze[0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-8}>
            <planeGeometry args={[2.1, 2.1]} />
          </mesh>
        </group>
      </group>
      <mesh
        material={s.haze[1]}
        position={tall([33, -4, -78], [-8, -19, -84])}
        rotation={[0, 0, -0.42]}
        scale={5.2}
        renderOrder={-8}
      >
        <planeGeometry args={[2, 2]} />
      </mesh>
      <mesh
        material={s.haze[2]}
        position={tall([32, 17, -86], [-9, 13, -90])}
        rotation={[0, 0, 0.6]}
        scale={6}
        renderOrder={-8}
      >
        <planeGeometry args={[2, 2]} />
      </mesh>
      <group ref={hole} visible={false}>
        <mesh material={s.hole} scale={5.6} renderOrder={-6}>
          <planeGeometry args={[2, 2]} />
        </mesh>
      </group>
    </>
  );
}
